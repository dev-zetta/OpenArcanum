// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

/**
 * OpenArcanum Seekable & Searchable Module Archive (.oamod v1)
 *
 * Designed for:
 *  1. Modding-friendly distribution: standard ZIP-compatible local & central
 *     directory entries (so any standard archive tool like 7-Zip / Archive
 *     Manager / unzip can inspect or unpack an .oamod file immediately) PLUS
 *     an embedded 64-byte aligned binary search & seek footer (`OAMD` v1) at
 *     the tail (stored cleanly inside a dedicated `__index__.bin` entry).
 *  2. Fast O(1) Seeking (`pread`): pre-compressed payloads (.png, .mp3, .ogg,
 *     .wav) are stored uncompressed (`STORE`) on 64-byte boundaries for direct
 *     OS page-cache slice reads with zero inflation overhead; text payloads
 *     (.json, .ts, .cjs) support fast Zstd or Deflate compression.
 *  3. Fast O(1) Exact Lookup & O(log N) Prefix / Extension Searching:
 *     - Open-addressed 64-bit FNV-1a hash table in the binary index for O(1)
 *       exact virtual-path lookup without allocating JS strings for every entry.
 *     - Lexicographically sorted binary path table for O(log N) binary-search
 *       range queries by directory prefix (e.g. `maps/tarant/sectors/` or
 *       `Prototypes/Weapon/`) in microseconds.
 */

export const OAMOD_INDEX_ENTRY_NAME = '__index__.bin' as const
export const OAMOD_INDEX_MAGIC = 0x444d414f // 'OAMD' little-endian
export const OAMOD_INDEX_VERSION = 1 as const
export const OAMOD_ALIGNMENT = 64

export type OamodCompression = 'store' | 'deflate' | 'zstd'
export type OamodTextCompression = 'store' | 'deflate' | 'zstd'

const COMP_CODE_STORE = 0
const COMP_CODE_DEFLATE = 8
const COMP_CODE_ZSTD = 93

const STORE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp3',
  '.ogg',
  '.flac',
  '.wav',
  '.mp4',
  '.webm',
  '.fb',
  '.bin',
])

export interface OamodWriteEntry {
  readonly path: string
  readonly data: Uint8Array
  readonly compression?: OamodCompression
}

export type OamodEntryInput = OamodWriteEntry

export interface OamodIndexedRecord {
  readonly index: number
  readonly path: string
  readonly lowerPath: string
  readonly pathHash64: bigint
  readonly dataOffset: number
  readonly packedBytes: number
  readonly unpackedBytes: number
  readonly compression: OamodCompression
  readonly crc32: number
  readonly sha256: string
}

export interface OamodBuildOptions {
  /** Default compression for compressible text/JSON/script files. Defaults to 'deflate' for universal 7-Zip/unzip compatibility; 'zstd' uses Node 24 native zstd (ZIP method 93). */
  readonly defaultTextCompression?: 'deflate' | 'zstd' | 'store'
}

export function normalizeOamodPath(raw: string): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 1024) {
    throw new Error('Invalid .oamod entry path length')
  }
  if (/[\x00-\x1f\x7f]/.test(raw)) {
    throw new Error('Control characters forbidden in .oamod path')
  }
  const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  if (!normalized || normalized.includes(':')) {
    throw new Error(`Invalid .oamod path: ${raw}`)
  }
  const parts = normalized.split('/')
  for (const part of parts) {
    if (!part || part === '.' || part === '..') {
      throw new Error(`Path traversal or empty segment forbidden in .oamod path: ${raw}`)
    }
  }
  return parts.join('/')
}

/** Deterministic 64-bit FNV-1a hash over UTF-8 bytes of a normalized path. */
export function hashOamodPath64(normalizedPath: string): bigint {
  const bytes = Buffer.from(normalizedPath, 'utf8')
  let hash = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  const mask = 0xffffffffffffffffn
  for (let i = 0; i < bytes.length; i++) {
    hash ^= BigInt(bytes[i]!)
    hash = (hash * prime) & mask
  }
  return hash
}

function chooseCompression(
  entryPath: string,
  size: number,
  explicit: OamodCompression | undefined,
  defaultText: OamodCompression,
): OamodCompression {
  if (explicit) return explicit
  if (size < 96) return 'store'
  const ext = path.posix.extname(entryPath).toLowerCase()
  if (STORE_EXTENSIONS.has(ext)) return 'store'
  return defaultText
}

function compressionToZipMethod(comp: OamodCompression): number {
  switch (comp) {
    case 'store':
      return COMP_CODE_STORE
    case 'deflate':
      return COMP_CODE_DEFLATE
    case 'zstd':
      return COMP_CODE_ZSTD
  }
}

function zipMethodToCompression(method: number): OamodCompression {
  switch (method) {
    case COMP_CODE_STORE:
      return 'store'
    case COMP_CODE_DEFLATE:
      return 'deflate'
    case COMP_CODE_ZSTD:
      return 'zstd'
    default:
      throw new Error(`Unsupported .oamod compression method code: ${method}`)
  }
}

function nextPowerOfTwo(n: number): number {
  let p = 16
  while (p < n) p <<= 1
  return p
}

/**
 * Serializes the embedded `__index__.bin` directory for O(1) hash lookup and
 * O(log N) binary-search prefix queries without scanning ZIP headers.
 *
 * Binary layout (little-endian):
 *   Header (32 bytes):
 *     0..3   u32  magic = 0x444D414F ('OAMD')
 *     4..5   u16  version = 1
 *     6..7   u16  reserved = 0
 *     8..11  u32  entryCount (N)
 *     12..15 u32  hashSlotCount (M, power of two >= 2*N)
 *     16..19 u32  recordsOffset
 *     20..23 u32  hashTableOffset
 *     24..27 u32  stringPoolOffset
 *     28..31 u32  stringPoolBytes
 *   Records (N * 72 bytes, sorted by lowerPath):
 *     0..7   u64  lowerPathHash64
 *     8..15  u64  dataOffset (exact file byte offset of raw payload slice!)
 *     16..19 u32  packedBytes
 *     20..23 u32  unpackedBytes
 *     24..27 u32  crc32
 *     28..29 u16  zipMethod (0=store, 8=deflate, 93=zstd)
 *     30..31 u16  pathByteLength
 *     32..35 u32  pathStringOffset (into stringPool; stores displayPath + lowerPath)
 *     36..67 u8[32] sha256 raw digest
 *     68..71 u32  reserved = 0
 *   HashTable (M * 12 bytes, open-addressed linear probing on lowerPathHash64):
 *     0..7   u64  keyHash64
 *     8..11  i32  recordIndex (-1 = empty slot)
 *   StringPool:
 *     UTF-8 displayPath bytes (lowerPath is derived ASCII/UTF-8 lowercase)
 */
function encodeBinaryIndex(
  records: readonly {
    path: string
    lowerPath: string
    hash64: bigint
    dataOffset: number
    packedBytes: number
    unpackedBytes: number
    crc: number
    method: number
    sha256Buf: Buffer
  }[],
): Buffer {
  const count = records.length
  const slotCount = nextPowerOfTwo(Math.max(16, count * 2))
  const slotMask = slotCount - 1

  const pathBuffers = records.map(r => Buffer.from(r.path, 'utf8'))
  let poolBytes = 0
  const pathOffsets: number[] = []
  for (const b of pathBuffers) {
    pathOffsets.push(poolBytes)
    poolBytes += b.length
  }

  const headerBytes = 32
  const recordsBytes = count * 72
  const hashBytes = slotCount * 12
  const recordsOffset = headerBytes
  const hashTableOffset = recordsOffset + recordsBytes
  const stringPoolOffset = hashTableOffset + hashBytes
  const totalBytes = stringPoolOffset + poolBytes

  const buf = Buffer.alloc(totalBytes)
  buf.writeUInt32LE(OAMOD_INDEX_MAGIC, 0)
  buf.writeUInt16LE(OAMOD_INDEX_VERSION, 4)
  buf.writeUInt16LE(0, 6)
  buf.writeUInt32LE(count, 8)
  buf.writeUInt32LE(slotCount, 12)
  buf.writeUInt32LE(recordsOffset, 16)
  buf.writeUInt32LE(hashTableOffset, 20)
  buf.writeUInt32LE(stringPoolOffset, 24)
  buf.writeUInt32LE(poolBytes, 28)

  // Initialize hash slots to -1
  for (let s = 0; s < slotCount; s++) {
    buf.writeInt32LE(-1, hashTableOffset + s * 12 + 8)
  }

  for (let i = 0; i < count; i++) {
    const rec = records[i]!
    const pathBuf = pathBuffers[i]!
    const pOff = pathOffsets[i]!
    const rOff = recordsOffset + i * 72

    buf.writeBigUInt64LE(rec.hash64, rOff)
    buf.writeBigUInt64LE(BigInt(rec.dataOffset), rOff + 8)
    buf.writeUInt32LE(rec.packedBytes >>> 0, rOff + 16)
    buf.writeUInt32LE(rec.unpackedBytes >>> 0, rOff + 20)
    buf.writeUInt32LE(rec.crc >>> 0, rOff + 24)
    buf.writeUInt16LE(rec.method, rOff + 28)
    buf.writeUInt16LE(pathBuf.length, rOff + 30)
    buf.writeUInt32LE(pOff, rOff + 32)
    rec.sha256Buf.copy(buf, rOff + 36, 0, 32)
    buf.writeUInt32LE(0, rOff + 68)

    pathBuf.copy(buf, stringPoolOffset + pOff)

    let slot = Number(rec.hash64 & BigInt(slotMask))
    while (buf.readInt32LE(hashTableOffset + slot * 12 + 8) !== -1) {
      slot = (slot + 1) & slotMask
    }
    buf.writeBigUInt64LE(rec.hash64, hashTableOffset + slot * 12)
    buf.writeInt32LE(i, hashTableOffset + slot * 12 + 8)
  }

  return buf
}

export interface OamodArchiveReceipt {
  readonly archivePath: string
  readonly entryCount: number
  readonly byteLength: number
  readonly sha256: string
}

/**
 * Streaming, bounded-memory `.oamod` archive writer.
 * Compresses/aligns and flushes each entry directly to disk as it is added,
 * keeping peak RAM constant even when packing tens of thousands of converted
 * retail prototypes, scripts, dialogues, sectors, or PNG8 sprite atlases.
 */
export class OamodArchiveWriter {
  readonly #outputPath: string
  readonly #tmpPath: string
  readonly #defaultText: OamodCompression
  readonly #seen = new Set<string>()
  readonly #centralChunks: Buffer[] = []
  readonly #indexRecords: Array<Parameters<typeof encodeBinaryIndex>[0][number]> = []
  readonly #archiveHash = createHash('sha256')
  #fd: number | null
  #offset = 0
  #closed = false

  private constructor(outputPath: string, tmpPath: string, fd: number, defaultText: OamodCompression) {
    this.#outputPath = outputPath
    this.#tmpPath = tmpPath
    this.#fd = fd
    this.#defaultText = defaultText
  }

  static async open(outputPath: string, options?: OamodBuildOptions): Promise<OamodArchiveWriter> {
    const resolvedOut = path.resolve(outputPath)
    await fs.promises.mkdir(path.dirname(resolvedOut), { recursive: true })
    const tmpPath = `${resolvedOut}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`
    const fd = fs.openSync(tmpPath, 'w', 0o644)
    return new OamodArchiveWriter(resolvedOut, tmpPath, fd, options?.defaultTextCompression ?? 'deflate')
  }

  get entryCount(): number {
    return this.#indexRecords.length
  }

  #writeChunk(chunk: Buffer): void {
    if (this.#fd === null) throw new Error('OamodArchiveWriter is closed')
    fs.writeSync(this.#fd, chunk, 0, chunk.length, this.#offset)
    this.#archiveHash.update(chunk)
    this.#offset += chunk.length
  }

  #appendRawEntry(
    entryPath: string,
    lowerPath: string,
    rawData: Buffer,
    comp: OamodCompression,
    recordInSearchIndex: boolean,
  ): void {
    const nameBuf = Buffer.from(entryPath, 'utf8')
    const method = compressionToZipMethod(comp)
    let packed: Buffer
    if (comp === 'store') {
      packed = rawData
    } else if (comp === 'deflate') {
      packed = zlib.deflateRawSync(rawData, { level: 6 })
    } else {
      packed = zlib.zstdCompressSync(rawData)
    }
    const entryCrc = zlib.crc32(rawData) >>> 0
    const sha256Buf = createHash('sha256').update(rawData).digest()

    const baseHeaderLen = 30 + nameBuf.length
    let extraBuf: Buffer = Buffer.alloc(0)
    if (comp === 'store') {
      const unalignedDataStart = this.#offset + baseHeaderLen
      const remainder = unalignedDataStart % OAMOD_ALIGNMENT
      if (remainder !== 0) {
        let padNeeded = OAMOD_ALIGNMENT - remainder
        if (padNeeded < 4) padNeeded += OAMOD_ALIGNMENT
        extraBuf = Buffer.alloc(padNeeded)
        extraBuf.writeUInt16LE(0xcafe, 0)
        extraBuf.writeUInt16LE(padNeeded - 4, 2)
      }
    }

    const localHeaderOffset = this.#offset
    const localHeader = Buffer.alloc(baseHeaderLen + extraBuf.length)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0x0800, 6)
    localHeader.writeUInt16LE(method, 8)
    localHeader.writeUInt16LE(0, 10)
    localHeader.writeUInt16LE(0, 12)
    localHeader.writeUInt32LE(entryCrc, 14)
    localHeader.writeUInt32LE(packed.length >>> 0, 18)
    localHeader.writeUInt32LE(rawData.length >>> 0, 22)
    localHeader.writeUInt16LE(nameBuf.length, 26)
    localHeader.writeUInt16LE(extraBuf.length, 28)
    nameBuf.copy(localHeader, 30)
    if (extraBuf.length > 0) extraBuf.copy(localHeader, 30 + nameBuf.length)

    this.#writeChunk(localHeader)
    const dataOffset = this.#offset
    this.#writeChunk(packed)

    if (recordInSearchIndex) {
      this.#indexRecords.push({
        path: entryPath,
        lowerPath,
        hash64: hashOamodPath64(lowerPath),
        dataOffset,
        packedBytes: packed.length,
        unpackedBytes: rawData.length,
        crc: entryCrc,
        method,
        sha256Buf,
      })
    }

    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0, 14)
    central.writeUInt32LE(entryCrc, 16)
    central.writeUInt32LE(packed.length >>> 0, 20)
    central.writeUInt32LE(rawData.length >>> 0, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(localHeaderOffset >>> 0, 42)
    nameBuf.copy(central, 46)
    this.#centralChunks.push(central)
  }

  addEntry(entry: OamodWriteEntry): void {
    if (this.#closed || this.#fd === null) throw new Error('OamodArchiveWriter is closed')
    const normPath = normalizeOamodPath(entry.path)
    if (normPath.toLowerCase() === OAMOD_INDEX_ENTRY_NAME) {
      throw new Error(`Reserved .oamod entry name: ${OAMOD_INDEX_ENTRY_NAME}`)
    }
    const lowerPath = normPath.toLowerCase()
    if (this.#seen.has(lowerPath)) {
      throw new Error(`Duplicate case-insensitive path in .oamod archive: ${normPath}`)
    }
    this.#seen.add(lowerPath)
    const rawData = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data.buffer, entry.data.byteOffset, entry.data.byteLength)
    const comp = chooseCompression(normPath, rawData.length, entry.compression, this.#defaultText)
    this.#appendRawEntry(normPath, lowerPath, rawData, comp, true)
  }

  async finalize(): Promise<OamodArchiveReceipt> {
    if (this.#closed || this.#fd === null) throw new Error('OamodArchiveWriter already finalized or aborted')
    this.#closed = true
    try {
      const sortedIndex = [...this.#indexRecords].sort((a, b) =>
        a.lowerPath < b.lowerPath ? -1 : a.lowerPath > b.lowerPath ? 1 : 0,
      )
      const indexBytes = encodeBinaryIndex(sortedIndex)
      this.#appendRawEntry(OAMOD_INDEX_ENTRY_NAME, OAMOD_INDEX_ENTRY_NAME, indexBytes, 'store', false)
      const indexDataLength = indexBytes.length
      const indexDataOffset = this.#offset - indexDataLength

      const centralStart = this.#offset
      for (const c of this.#centralChunks) this.#writeChunk(c)
      const centralLength = this.#offset - centralStart

      const comment = Buffer.alloc(16)
      comment.writeUInt32LE(OAMOD_INDEX_MAGIC, 0)
      comment.writeBigUInt64LE(BigInt(indexDataOffset), 4)
      comment.writeUInt32LE(indexDataLength >>> 0, 12)

      const totalZipEntries = this.#centralChunks.length
      const eocd = Buffer.alloc(22 + comment.length)
      eocd.writeUInt32LE(0x06054b50, 0)
      eocd.writeUInt16LE(0, 4)
      eocd.writeUInt16LE(0, 6)
      eocd.writeUInt16LE(Math.min(0xffff, totalZipEntries), 8)
      eocd.writeUInt16LE(Math.min(0xffff, totalZipEntries), 10)
      eocd.writeUInt32LE(centralLength >>> 0, 12)
      eocd.writeUInt32LE(centralStart >>> 0, 16)
      eocd.writeUInt16LE(comment.length, 20)
      comment.copy(eocd, 22)
      this.#writeChunk(eocd)

      fs.closeSync(this.#fd)
      this.#fd = null
      await fs.promises.rename(this.#tmpPath, this.#outputPath)
      return Object.freeze({
        archivePath: this.#outputPath,
        entryCount: sortedIndex.length,
        byteLength: this.#offset,
        sha256: this.#archiveHash.digest('hex'),
      })
    } catch (err) {
      await this.abort()
      throw err
    }
  }

  async abort(): Promise<void> {
    this.#closed = true
    if (this.#fd !== null) {
      try {
        fs.closeSync(this.#fd)
      } catch {
        /* ignore */
      }
      this.#fd = null
    }
    await fs.promises.rm(this.#tmpPath, { force: true }).catch(() => {})
  }
}

/**
 * Builds and writes an aligned, indexed `.oamod` archive atomically to disk.
 * Pre-compressed payloads (`STORE`) have their exact data payload aligned to
 * 64-byte boundaries via a ZIP extra padding field so `pread` hits clean cache lines.
 */
export async function writeOamodArchive(
  outputPath: string,
  entries: readonly OamodWriteEntry[],
  options?: OamodBuildOptions,
): Promise<OamodArchiveReceipt> {
  const prepared = new Map<string, OamodWriteEntry & { lowerPath: string }>()
  for (const item of entries) {
    const normPath = normalizeOamodPath(item.path)
    const lowerPath = normPath.toLowerCase()
    if (prepared.has(lowerPath)) {
      throw new Error(`Duplicate case-insensitive path in .oamod archive: ${normPath}`)
    }
    prepared.set(lowerPath, { ...item, path: normPath, lowerPath })
  }
  const sorted = [...prepared.values()].sort((a, b) =>
    a.lowerPath < b.lowerPath ? -1 : a.lowerPath > b.lowerPath ? 1 : 0,
  )
  const writer = await OamodArchiveWriter.open(outputPath, options)
  try {
    for (const entry of sorted) writer.addEntry(entry)
    return await writer.finalize()
  } catch (err) {
    await writer.abort()
    throw err
  }
}

/**
 * High-performance random-access `.oamod` reader backed by the embedded binary
 * index (`__index__.bin`) and `fs.read` (`pread` at explicit byte offsets):
 *  - Startup reads only the 38-byte EOCD tail + the compact `__index__.bin` buffer.
 *  - Exact lookups (`has`, `getRecord`, `readBytes`) run in **O(1)** via the
 *    in-buffer 64-bit FNV-1a open-addressed hash table (zero per-entry JS objects!).
 *  - Prefix & directory searches (`searchPrefix`, `listDirectory`) run in
 *    **O(log N + K)** via binary search directly over the sorted binary table.
 */
export class OamodArchiveReader {
  readonly archivePath: string
  readonly #fd: number
  readonly #fileSize: number
  readonly #indexBuf: Buffer
  readonly #entryCount: number
  readonly #hashSlotCount: number
  readonly #recordsOffset: number
  readonly #hashTableOffset: number
  readonly #stringPoolOffset: number
  #closed = false

  private constructor(archivePath: string, fd: number, fileSize: number, indexBuf: Buffer) {
    if (indexBuf.length < 32 || indexBuf.readUInt32LE(0) !== OAMOD_INDEX_MAGIC) {
      throw new Error(`Invalid .oamod binary index magic in ${archivePath}`)
    }
    const version = indexBuf.readUInt16LE(4)
    if (version !== OAMOD_INDEX_VERSION) {
      throw new Error(`Unsupported .oamod index version ${version} in ${archivePath}`)
    }
    this.archivePath = archivePath
    this.#fd = fd
    this.#fileSize = fileSize
    this.#indexBuf = indexBuf
    this.#entryCount = indexBuf.readUInt32LE(8)
    this.#hashSlotCount = indexBuf.readUInt32LE(12)
    this.#recordsOffset = indexBuf.readUInt32LE(16)
    this.#hashTableOffset = indexBuf.readUInt32LE(20)
    this.#stringPoolOffset = indexBuf.readUInt32LE(24)
    const poolBytes = indexBuf.readUInt32LE(28)
    if (this.#stringPoolOffset + poolBytes > indexBuf.length) {
      throw new Error(`Truncated .oamod binary index in ${archivePath}`)
    }
  }

  static openSync(filePath: string): OamodArchiveReader {
    const resolved = fs.realpathSync(filePath)
    const fd = fs.openSync(resolved, 'r')
    try {
      const stat = fs.fstatSync(fd)
      if (!stat.isFile() || stat.size < 38) {
        throw new Error(`Not a valid .oamod archive file: ${filePath}`)
      }
      const tailLen = Math.min(stat.size, 512)
      const tail = Buffer.allocUnsafe(tailLen)
      const readTail = fs.readSync(fd, tail, 0, tailLen, stat.size - tailLen)
      if (readTail !== tailLen) throw new Error(`Short tail read on ${filePath}`)

      // Locate EOCD with 16-byte 'OAMD' comment trailer
      let eocdPos = -1
      for (let i = tailLen - 38; i >= 0; i--) {
        if (
          tail.readUInt32LE(i) === 0x06054b50 &&
          tail.readUInt16LE(i + 20) === 16 &&
          tail.readUInt32LE(i + 22) === OAMOD_INDEX_MAGIC
        ) {
          eocdPos = i
          break
        }
      }
      if (eocdPos < 0) {
        throw new Error(`Missing .oamod fast-seek index trailer in ${filePath}`)
      }
      const indexOffset = Number(tail.readBigUInt64LE(eocdPos + 26))
      const indexBytes = tail.readUInt32LE(eocdPos + 34)
      if (indexOffset < 0 || indexBytes < 32 || indexBytes > 64 * 1024 * 1024 || indexOffset + indexBytes > stat.size) {
        throw new Error(`Out-of-bounds .oamod index pointer in ${filePath}`)
      }
      const indexBuf = Buffer.allocUnsafe(indexBytes)
      const bytesRead = fs.readSync(fd, indexBuf, 0, indexBytes, indexOffset)
      if (bytesRead !== indexBytes) throw new Error(`Short index read on ${filePath}`)
      return new OamodArchiveReader(resolved, fd, stat.size, indexBuf)
    } catch (err) {
      try {
        fs.closeSync(fd)
      } catch {
        /* ignore */
      }
      throw err
    }
  }

  static async open(filePath: string): Promise<OamodArchiveReader> {
    return OamodArchiveReader.openSync(filePath)
  }

  get entryCount(): number {
    return this.#entryCount
  }

  get indexByteLength(): number {
    return this.#indexBuf.byteLength
  }

  #readPathAt(recordIndex: number): string {
    const rOff = this.#recordsOffset + recordIndex * 72
    const pathLen = this.#indexBuf.readUInt16LE(rOff + 30)
    const pOff = this.#stringPoolOffset + this.#indexBuf.readUInt32LE(rOff + 32)
    return this.#indexBuf.toString('utf8', pOff, pOff + pathLen)
  }

  #decodeRecord(recordIndex: number): OamodIndexedRecord {
    const rOff = this.#recordsOffset + recordIndex * 72
    const displayPath = this.#readPathAt(recordIndex)
    const hash64 = this.#indexBuf.readBigUInt64LE(rOff)
    const dataOffset = Number(this.#indexBuf.readBigUInt64LE(rOff + 8))
    const packedBytes = this.#indexBuf.readUInt32LE(rOff + 16)
    const unpackedBytes = this.#indexBuf.readUInt32LE(rOff + 20)
    const crc = this.#indexBuf.readUInt32LE(rOff + 24)
    const method = this.#indexBuf.readUInt16LE(rOff + 28)
    const sha256 = this.#indexBuf.subarray(rOff + 36, rOff + 68).toString('hex')
    return Object.freeze({
      index: recordIndex,
      path: displayPath,
      lowerPath: displayPath.toLowerCase(),
      pathHash64: hash64,
      dataOffset,
      packedBytes,
      unpackedBytes,
      compression: zipMethodToCompression(method),
      crc32: crc,
      sha256,
    })
  }

  /** O(1) exact lookup by virtual path (case-insensitive). Returns record index or -1. */
  findRecordIndex(virtualPath: string): number {
    let norm: string
    try {
      norm = normalizeOamodPath(virtualPath).toLowerCase()
    } catch {
      return -1
    }
    const targetHash = hashOamodPath64(norm)
    const mask = this.#hashSlotCount - 1
    let slot = Number(targetHash & BigInt(mask))
    for (let probes = 0; probes < this.#hashSlotCount; probes++) {
      const hOff = this.#hashTableOffset + slot * 12
      const recIdx = this.#indexBuf.readInt32LE(hOff + 8)
      if (recIdx === -1) return -1
      if (this.#indexBuf.readBigUInt64LE(hOff) === targetHash) {
        if (this.#readPathAt(recIdx).toLowerCase() === norm) return recIdx
      }
      slot = (slot + 1) & mask
    }
    return -1
  }

  has(virtualPath: string): boolean {
    return this.findRecordIndex(virtualPath) !== -1
  }

  getRecord(virtualPath: string): OamodIndexedRecord | null {
    const idx = this.findRecordIndex(virtualPath)
    return idx >= 0 ? this.#decodeRecord(idx) : null
  }

  getRecordByIndex(recordIndex: number): OamodIndexedRecord {
    if (!Number.isSafeInteger(recordIndex) || recordIndex < 0 || recordIndex >= this.#entryCount) {
      throw new RangeError(`Record index out of range: ${recordIndex}`)
    }
    return this.#decodeRecord(recordIndex)
  }

  /**
   * O(log N + K) binary-search prefix scan over the sorted binary record table.
   * Ideal for fast directory enumeration and extension/category queries.
   */
  searchPrefix(
    prefix = '',
    options?: { readonly extension?: string; readonly limit?: number },
  ): readonly OamodIndexedRecord[] {
    const clean = prefix.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
    const lowerPrefix = clean ? `${normalizeOamodPath(clean).toLowerCase()}/` : ''
    const extFilter = options?.extension ? options.extension.toLowerCase() : ''
    const maxOut = options?.limit ?? Infinity

    // Binary search for lower bound of lowerPrefix
    let lo = 0
    let hi = this.#entryCount
    if (lowerPrefix) {
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        const midLower = this.#readPathAt(mid).toLowerCase()
        if (midLower < lowerPrefix) lo = mid + 1
        else hi = mid
      }
    }

    const out: OamodIndexedRecord[] = []
    for (let i = lo; i < this.#entryCount && out.length < maxOut; i++) {
      const display = this.#readPathAt(i)
      const lower = display.toLowerCase()
      if (lowerPrefix && !lower.startsWith(lowerPrefix)) break
      if (extFilter && !lower.endsWith(extFilter)) continue
      out.push(this.#decodeRecord(i))
    }
    return Object.freeze(out)
  }

  /** Immediate children listing (`files` and `dirs`) in O(log N + K) via binary search. */
  listDirectory(virtualDir = ''): { readonly files: readonly string[]; readonly dirs: readonly string[] } {
    const clean = virtualDir.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
    const norm = clean ? normalizeOamodPath(clean) : ''
    const lowerPrefix = norm ? `${norm.toLowerCase()}/` : ''

    let lo = 0
    let hi = this.#entryCount
    if (lowerPrefix) {
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        const midLower = this.#readPathAt(mid).toLowerCase()
        if (midLower < lowerPrefix) lo = mid + 1
        else hi = mid
      }
    }

    const files = new Map<string, string>()
    const dirs = new Map<string, string>()
    for (let i = lo; i < this.#entryCount; i++) {
      const display = this.#readPathAt(i)
      const lower = display.toLowerCase()
      if (lowerPrefix && !lower.startsWith(lowerPrefix)) break
      const restDisplay = lowerPrefix ? display.slice(lowerPrefix.length) : display
      const restLower = lowerPrefix ? lower.slice(lowerPrefix.length) : lower
      if (!restLower) continue
      const slash = restLower.indexOf('/')
      if (slash === -1) {
        if (!files.has(restLower)) files.set(restLower, display)
      } else {
        const dirKey = restLower.slice(0, slash)
        if (dirKey && !dirs.has(dirKey)) {
          const dirDisplay = display.slice(0, lowerPrefix.length + slash)
          dirs.set(dirKey, dirDisplay)
        }
        // Jump ahead past remaining descendants of `${lowerPrefix}${dirKey}/` ONLY
        // (preserving sibling directories whose names share `dirKey` as a prefix, e.g. `North` vs `NorthEast`!)
        const nextPrefix = `${lowerPrefix}${dirKey}/\uffff`
        let subLo = i + 1
        let subHi = this.#entryCount
        while (subLo < subHi) {
          const mid = (subLo + subHi) >>> 1
          if (this.#readPathAt(mid).toLowerCase() < nextPrefix) subLo = mid + 1
          else subHi = mid
        }
        i = subLo - 1
      }
    }
    return Object.freeze({
      files: Object.freeze([...files.values()]),
      dirs: Object.freeze([...dirs.values()]),
    })
  }

  /**
   * Direct O(1) `pread` slice read at the indexed byte offset, supporting
   * sub-range byte seeking (`byteOffset` + `byteLength`) on uncompressed STORE
   * entries (e.g. streaming audio or partial binary tables) and full decompression
   * on Deflate / Zstd entries.
   */
  readBytesSync(virtualPath: string, range?: { readonly offset: number; readonly length: number }): Buffer {
    if (this.#closed) throw new Error('OamodArchiveReader is closed')
    const idx = this.findRecordIndex(virtualPath)
    if (idx < 0) throw Object.assign(new Error(`Entry not found in .oamod: ${virtualPath}`), { code: 'ENOENT' })
    return this.readRecordBytesSync(idx, range)
  }

  readRecordBytesSync(recordIndex: number, range?: { readonly offset: number; readonly length: number }): Buffer {
    if (this.#closed) throw new Error('OamodArchiveReader is closed')
    const rOff = this.#recordsOffset + recordIndex * 72
    const dataOffset = Number(this.#indexBuf.readBigUInt64LE(rOff + 8))
    const packedBytes = this.#indexBuf.readUInt32LE(rOff + 16)
    const unpackedBytes = this.#indexBuf.readUInt32LE(rOff + 20)
    const method = this.#indexBuf.readUInt16LE(rOff + 28)

    if (dataOffset < 0 || dataOffset + packedBytes > this.#fileSize) {
      throw new Error(`Corrupt .oamod entry range at record ${recordIndex}`)
    }

    if (range) {
      if (
        !Number.isSafeInteger(range.offset) ||
        range.offset < 0 ||
        !Number.isSafeInteger(range.length) ||
        range.length < 0 ||
        range.offset + range.length > unpackedBytes
      ) {
        throw new RangeError('Requested byte seek range exceeds entry size')
      }
      if (method === COMP_CODE_STORE) {
        if (range.length === 0) return Buffer.alloc(0)
        const slice = Buffer.allocUnsafe(range.length)
        const n = fs.readSync(this.#fd, slice, 0, range.length, dataOffset + range.offset)
        if (n !== range.length) throw new Error('Short pread range on .oamod STORE entry')
        return slice
      }
    }

    if (packedBytes === 0) return Buffer.alloc(0)
    const raw = Buffer.allocUnsafe(packedBytes)
    const n = fs.readSync(this.#fd, raw, 0, packedBytes, dataOffset)
    if (n !== packedBytes) throw new Error('Short pread on .oamod entry')

    let unpacked: Buffer
    if (method === COMP_CODE_STORE) {
      unpacked = raw
    } else if (method === COMP_CODE_DEFLATE) {
      unpacked = zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, unpackedBytes) })
    } else if (method === COMP_CODE_ZSTD) {
      unpacked = zlib.zstdDecompressSync(raw, { maxOutputLength: Math.max(1, unpackedBytes) })
    } else {
      throw new Error(`Unsupported .oamod compression method ${method}`)
    }
    if (unpacked.length !== unpackedBytes) {
      throw new Error(`Size mismatch inflating .oamod record ${recordIndex}`)
    }
    return range ? unpacked.subarray(range.offset, range.offset + range.length) : unpacked
  }

  async readBytes(virtualPath: string, range?: { readonly offset: number; readonly length: number }): Promise<Buffer> {
    return this.readBytesSync(virtualPath, range)
  }

  close(): void {
    if (this.#closed) return
    this.#closed = true
    try {
      fs.closeSync(this.#fd)
    } catch {
      /* ignore */
    }
  }
}
