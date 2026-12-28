// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Runtime-Only FlatBuffers Binary Cache (`RuntimeFlatBufferCache`)
 *
 * Modders always author & distribute clean JSON schemas inside `.oamod` archives
 * or loose mod directories (`Sector.json`, `Stage.json`, `Prototypes/*.json`,
 * `Map.json`, `rules/*.json`).
 *
 * At runtime—on first read or whenever the content SHA-256 changes—this cache
 * compiles hot JSON documents into standard **FlatBuffers wire-format** binary
 * files (`cache/<kind>-<sha256>.fb`) and maps them with zero-parse `DataView`
 * readers:
 *   1. Zero `JSON.parse` allocation spikes on subsequent reads / map transitions.
 *   2. Direct `O(1)` struct seeking (e.g. `readTile(tx, ty)`, `readRoof(rx, ry)`,
 *      `readFrameByIndex(i)`) and `O(log N)` binary search over sorted key
 *      tables (`findByKey(id)`) directly inside the `Uint8Array` buffer!
 *   3. Strictly disposable & content-addressed: embeds `file_identifier`,
 *      `schemaVersion`, and 32-byte `sourceSha256`. Any modder edit changes the
 *      source hash and automatically compiles a fresh `.fb` cache entry; LRU
 *      eviction caps total disk cache usage.
 */

export const FB_CACHE_SCHEMA_VERSION = 2 as const
export const FB_SECTOR_IDENTIFIER = 'OASC' // OpenArcanum Sector Cache
export const FB_STAGE_IDENTIFIER = 'OAST' // OpenArcanum Atlas Stage Cache
export const FB_KV_BANK_IDENTIFIER = 'OAKV' // OpenArcanum Sorted Key-Value Table (Prototypes / Entities / Rules)

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

/**
 * Minimal, spec-compliant FlatBuffers wire-format builder & reader in pure TS
 * (standard FlatBuffers root uoffset32 + 4-byte file_identifier + vtable/table/
 * vector/string layout, zero external npm dependencies or native addons).
 */
export class FlatBufferReader {
  readonly bytes: Uint8Array
  readonly view: DataView

  constructor(bytes: Uint8Array) {
    if (bytes.byteLength < 12) throw new Error('FlatBuffer too small')
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }

  fileIdentifier(): string {
    return String.fromCharCode(this.bytes[4]!, this.bytes[5]!, this.bytes[6]!, this.bytes[7]!)
  }

  rootTableOffset(): number {
    const off = this.view.getUint32(0, true)
    if (off < 4 || off + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer root table offset out of bounds')
    }
    return off
  }

  /** Resolves a field's absolute offset inside `tablePos` via its FlatBuffers vtable, or 0 if absent. */
  fieldOffset(tablePos: number, fieldSlot: number): number {
    if (tablePos < 0 || tablePos + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer tablePos out of bounds')
    }
    const vtableRel = this.view.getInt32(tablePos, true)
    const vtablePos = tablePos - vtableRel
    if (vtablePos < 0 || vtablePos + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer vtablePos out of bounds')
    }
    const vtableLen = this.view.getUint16(vtablePos, true)
    if (vtableLen < 4 || vtablePos + vtableLen > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer vtableLen out of bounds')
    }
    const slotByte = 4 + fieldSlot * 2
    if (slotByte + 2 > vtableLen) return 0
    const rel = this.view.getUint16(vtablePos + slotByte, true)
    if (rel === 0) return 0
    const outPos = tablePos + rel
    if (outPos < 0 || outPos > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer field offset out of bounds')
    }
    return outPos
  }

  readUint8Field(tablePos: number, slot: number, fallback = 0): number {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return fallback
    if (off + 1 > this.bytes.byteLength) throw new RangeError('FlatBuffer uint8 field out of bounds')
    return this.view.getUint8(off)
  }

  readUint16Field(tablePos: number, slot: number, fallback = 0): number {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return fallback
    if (off + 2 > this.bytes.byteLength) throw new RangeError('FlatBuffer uint16 field out of bounds')
    return this.view.getUint16(off, true)
  }

  readInt32Field(tablePos: number, slot: number, fallback = 0): number {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return fallback
    if (off + 4 > this.bytes.byteLength) throw new RangeError('FlatBuffer int32 field out of bounds')
    return this.view.getInt32(off, true)
  }

  readUint32Field(tablePos: number, slot: number, fallback = 0): number {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return fallback
    if (off + 4 > this.bytes.byteLength) throw new RangeError('FlatBuffer uint32 field out of bounds')
    return this.view.getUint32(off, true)
  }

  readFloat64Field(tablePos: number, slot: number, fallback = 0): number {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return fallback
    if (off + 8 > this.bytes.byteLength) throw new RangeError('FlatBuffer float64 field out of bounds')
    return this.view.getFloat64(off, true)
  }

  readStringField(tablePos: number, slot: number, fallback = ''): string {
    const off = this.fieldOffset(tablePos, slot)
    return off === 0 ? fallback : this.readStringAt(off)
  }

  indirect(pos: number): number {
    if (pos < 0 || pos + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer uoffset position out of bounds')
    }
    const target = pos + this.view.getUint32(pos, true)
    if (target < 0 || target > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer indirect target out of bounds')
    }
    return target
  }

  vectorLength(vecFieldPos: number): number {
    const vecPos = this.indirect(vecFieldPos)
    if (vecPos + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer vector length out of bounds')
    }
    return this.view.getUint32(vecPos, true)
  }

  vectorDataStart(vecFieldPos: number): number {
    const start = this.indirect(vecFieldPos) + 4
    if (start > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer vector start out of bounds')
    }
    return start
  }

  readStringAt(uoffsetPos: number): string {
    const strPos = this.indirect(uoffsetPos)
    if (strPos + 4 > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer string header out of bounds')
    }
    const len = this.view.getUint32(strPos, true)
    if (strPos + 4 + len > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer string body out of bounds')
    }
    return textDecoder.decode(this.bytes.subarray(strPos + 4, strPos + 4 + len))
  }

  readByteVectorField(tablePos: number, slot: number): Uint8Array | null {
    const off = this.fieldOffset(tablePos, slot)
    if (off === 0) return null
    const len = this.vectorLength(off)
    const start = this.vectorDataStart(off)
    if (start + len > this.bytes.byteLength) {
      throw new RangeError('FlatBuffer byte vector out of bounds')
    }
    return this.bytes.subarray(start, start + len)
  }
}

/** Forward-layout FlatBuffers wire writer producing standard root+identifier+vtable+table+vector buffers. */
export class FlatBufferArena {
  #buf: Uint8Array
  #view: DataView
  #pos = 0

  constructor(initialBytes = 4096) {
    this.#buf = new Uint8Array(initialBytes)
    this.#view = new DataView(this.#buf.buffer)
  }

  get position(): number {
    return this.#pos
  }

  #ensure(extra: number): void {
    if (this.#pos + extra <= this.#buf.byteLength) return
    let next = this.#buf.byteLength * 2
    while (next < this.#pos + extra) next *= 2
    const grown = new Uint8Array(next)
    grown.set(this.#buf)
    this.#buf = grown
    this.#view = new DataView(this.#buf.buffer)
  }

  align(alignment: number): number {
    const rem = this.#pos % alignment
    if (rem !== 0) {
      const pad = alignment - rem
      this.#ensure(pad)
      this.#pos += pad
    }
    return this.#pos
  }

  reserve(bytes: number, alignment = 4): number {
    this.align(alignment)
    const at = this.#pos
    this.#ensure(bytes)
    this.#pos += bytes
    return at
  }

  writeHeader(fileIdentifier: string): void {
    if (this.#pos !== 0 || fileIdentifier.length !== 4) throw new Error('Invalid FlatBuffer header state')
    const at = this.reserve(8, 4)
    // Root table uoffset32 at 0 patched later
    for (let i = 0; i < 4; i++) this.#buf[at + 4 + i] = fileIdentifier.charCodeAt(i) & 0xff
  }

  patchRootTable(tablePos: number): void {
    this.#view.setUint32(0, tablePos, true)
  }

  patchUOffset(fromPos: number, targetPos: number): void {
    this.#view.setUint32(fromPos, targetPos - fromPos, true)
  }

  writeBytesVector(data: Uint8Array, elementAlignment = 1): number {
    this.align(Math.max(4, elementAlignment))
    const vecPos = this.reserve(4 + data.byteLength, 4)
    this.#view.setUint32(vecPos, data.byteLength, true)
    this.#buf.set(data, vecPos + 4)
    this.align(4)
    return vecPos
  }

  writeStructVector(
    count: number,
    structSize: number,
    writer: (view: DataView, byteOffset: number, index: number) => void,
  ): number {
    const vecPos = this.reserve(4 + count * structSize, 4)
    this.#view.setUint32(vecPos, count, true)
    const start = vecPos + 4
    for (let i = 0; i < count; i++) {
      writer(this.#view, start + i * structSize, i)
    }
    this.align(4)
    return vecPos
  }

  writeString(str: string): number {
    const utf8 = textEncoder.encode(str)
    const strPos = this.reserve(4 + utf8.byteLength + 1, 4)
    this.#view.setUint32(strPos, utf8.byteLength, true)
    this.#buf.set(utf8, strPos + 4)
    this.#buf[strPos + 4 + utf8.byteLength] = 0
    this.align(4)
    return strPos
  }

  writeStringVector(strings: readonly string[]): number {
    const vecPos = this.reserve(4 + strings.length * 4, 4)
    this.#view.setUint32(vecPos, strings.length, true)
    for (let i = 0; i < strings.length; i++) {
      const sPos = this.writeString(strings[i]!)
      this.patchUOffset(vecPos + 4 + i * 4, sPos)
    }
    return vecPos
  }

  /** Writes a vtable immediately followed by its table body and returns `tablePos`. */
  writeTable(fieldSizes: readonly number[]): {
    readonly tablePos: number
    readonly fieldOffsets: readonly number[]
    readonly view: DataView
  } {
    const vtableBytes = 4 + fieldSizes.length * 2
    let bodyBytes = 4 // leading int32 soffset to vtable
    const relOffsets: number[] = []
    for (const sz of fieldSizes) {
      if (sz === 0) {
        relOffsets.push(0)
        continue
      }
      const align = Math.min(8, sz)
      const rem = bodyBytes % align
      if (rem !== 0) bodyBytes += align - rem
      relOffsets.push(bodyBytes)
      bodyBytes += sz
    }
    const vtablePos = this.reserve(vtableBytes, 2)
    this.align(4)
    const tablePos = this.reserve(bodyBytes, 4)

    this.#view.setUint16(vtablePos, vtableBytes, true)
    this.#view.setUint16(vtablePos + 2, bodyBytes, true)
    for (let i = 0; i < relOffsets.length; i++) {
      this.#view.setUint16(vtablePos + 4 + i * 2, relOffsets[i]!, true)
    }
    this.#view.setInt32(tablePos, tablePos - vtablePos, true)
    return {
      tablePos,
      fieldOffsets: relOffsets.map(r => (r === 0 ? 0 : tablePos + r)),
      view: this.#view,
    }
  }

  finish(): Uint8Array {
    this.align(4)
    return this.#buf.subarray(0, this.#pos)
  }
}

// ============================================================================
// 1. SectorCache FlatBuffer (O(1) tile / walkability / roof seek)
// ============================================================================

export interface SectorTileStructView {
  readonly blocked: boolean
  readonly outdoor: boolean
  readonly flipped: boolean
  readonly isFacade: boolean
  readonly isBlackYall: boolean
  readonly palette: number
  readonly frame: number
  readonly originalArtId: number
  readonly resourcePath: string
}

export class SectorFlatBufferView {
  readonly #fb: FlatBufferReader
  readonly #root: number
  readonly #tilesDataStart: number
  readonly #tileCount: number
  readonly #blockBitmask: Uint8Array
  readonly #roofDataStart: number
  readonly #roofCount: number
  readonly #stringVecField: number
  readonly #stringCache = new Map<number, string>()

  constructor(bytes: Uint8Array) {
    const fb = new FlatBufferReader(bytes)
    if (fb.fileIdentifier() !== FB_SECTOR_IDENTIFIER) {
      throw new Error(`Expected ${FB_SECTOR_IDENTIFIER} FlatBuffer identifier`)
    }
    const root = fb.rootTableOffset()
    const version = fb.readUint16Field(root, 0)
    if (version !== FB_CACHE_SCHEMA_VERSION) {
      throw new Error(`Sector FlatBuffer schema mismatch: ${version}`)
    }
    this.#fb = fb
    this.#root = root
    const tilesField = fb.fieldOffset(root, 2)
    this.#tileCount = tilesField ? fb.vectorLength(tilesField) : 0
    this.#tilesDataStart = tilesField ? fb.vectorDataStart(tilesField) : 0
    this.#blockBitmask = fb.readByteVectorField(root, 3) ?? new Uint8Array(512)
    const roofsField = fb.fieldOffset(root, 4)
    this.#roofCount = roofsField ? fb.vectorLength(roofsField) : 0
    this.#roofDataStart = roofsField ? fb.vectorDataStart(roofsField) : 0
    this.#stringVecField = fb.fieldOffset(root, 5)
  }

  get rawBytes(): Uint8Array {
    return this.#fb.bytes
  }

  get sourceSha256(): string {
    const digest = this.#fb.readByteVectorField(this.#root, 1)
    if (!digest) return ''
    let hex = ''
    for (let i = 0; i < digest.length; i++) {
      hex += digest[i]!.toString(16).padStart(2, '0')
    }
    return hex
  }

  get tileCount(): number {
    return this.#tileCount
  }

  /** Instant O(1) bitmask walkability lookup (zero object allocations). */
  isTileBlocked(tx: number, ty: number): boolean {
    if (tx < 0 || tx >= 64 || ty < 0 || ty >= 64) return true
    const idx = ty * 64 + tx
    return ((this.#blockBitmask[idx >>> 3] ?? 0) & (1 << (idx & 7))) !== 0
  }

  #getString(poolIndex: number): string {
    if (poolIndex === 0xffff) return ''
    let s = this.#stringCache.get(poolIndex)
    if (s !== undefined) return s
    if (!this.#stringVecField) return ''
    const start = this.#fb.vectorDataStart(this.#stringVecField)
    s = this.#fb.readStringAt(start + poolIndex * 4)
    this.#stringCache.set(poolIndex, s)
    return s
  }

  /** O(1) 12-byte struct seek into the 64x64 transposed runtime tile grid. */
  readTile(tx: number, ty: number): SectorTileStructView | null {
    if (tx < 0 || tx >= 64 || ty < 0 || ty >= 64) return null
    const idx = ty * 64 + tx
    if (idx >= this.#tileCount) return null
    const off = this.#tilesDataStart + idx * 12
    const flags = this.#fb.view.getUint8(off)
    if ((flags & 0x80) === 0) return null // absent tile
    const palette = this.#fb.view.getUint8(off + 1)
    const strIdx = this.#fb.view.getUint16(off + 2, true)
    const artId = this.#fb.view.getUint32(off + 4, true)
    const frame = this.#fb.view.getUint16(off + 8, true)
    return {
      blocked: (flags & 1) !== 0,
      outdoor: (flags & 2) !== 0,
      flipped: (flags & 4) !== 0,
      isFacade: (flags & 8) !== 0,
      isBlackYall: (flags & 16) !== 0,
      palette,
      frame,
      originalArtId: artId,
      resourcePath: this.#getString(strIdx),
    }
  }

  /**
   * Zero-allocation fast scan over all present tiles in the 64x64 sector (`ty * 64 + tx`),
   * used by the GPU instanced sector floor mesh builder to skip allocating 4,096 objects.
   */
  forEachPresentTile(
    visitor: (
      tx: number,
      ty: number,
      resourcePath: string,
      frame: number,
      flags: number,
      palette: number,
      originalArtId: number,
    ) => void,
  ): void {
    const count = Math.min(4096, this.#tileCount)
    const view = this.#fb.view
    const base = this.#tilesDataStart
    for (let idx = 0; idx < count; idx++) {
      const off = base + idx * 12
      const flags = view.getUint8(off)
      if ((flags & 0x80) === 0) continue
      const tx = idx & 63
      const ty = idx >>> 6
      const palette = view.getUint8(off + 1)
      const strIdx = view.getUint16(off + 2, true)
      const artId = view.getUint32(off + 4, true)
      const frame = view.getUint16(off + 8, true)
      visitor(tx, ty, this.#getString(strIdx), frame, flags, palette, artId)
    }
  }

  /** O(1) 8-byte struct seek into the 16x16 transposed roof grid. */
  readRoof(
    rx: number,
    ry: number,
  ): { readonly rawId: number; readonly piece: number; readonly fill: boolean; readonly fade: boolean } | null {
    if (rx < 0 || rx >= 16 || ry < 0 || ry >= 16) return null
    const idx = ry * 16 + rx
    if (idx >= this.#roofCount) return null
    const off = this.#roofDataStart + idx * 8
    const flags = this.#fb.view.getUint8(off)
    if ((flags & 0x80) === 0) return null
    const piece = this.#fb.view.getUint8(off + 1)
    const rawId = this.#fb.view.getUint32(off + 4, true)
    return {
      rawId,
      piece,
      fill: (flags & 1) !== 0,
      fade: (flags & 2) !== 0,
    }
  }
}

export function compileSectorFlatBuffer(
  sectorJson: {
    readonly tiles?: readonly (readonly Record<string, unknown>[] | null | undefined)[]
    readonly roofs?: readonly (readonly Record<string, unknown>[] | null | undefined)[]
    readonly roof?: readonly (readonly Record<string, unknown>[] | null | undefined)[]
  },
  sourceSha256Hex: string,
): Uint8Array {
  const shaBytes = Buffer.from(sourceSha256Hex, 'hex')
  if (shaBytes.length !== 32) throw new Error('Expected 32-byte SHA-256 hex digest')

  const stringIndex = new Map<string, number>()
  const strings: string[] = []
  const intern = (value: unknown): number => {
    if (typeof value !== 'string' || !value) return 0xffff
    const found = stringIndex.get(value)
    if (found !== undefined) return found
    if (strings.length >= 0xfffe) return 0xffff
    const id = strings.length
    strings.push(value)
    stringIndex.set(value, id)
    return id
  }

  const blockMask = new Uint8Array(512)
  const tileStructs: { flags: number; palette: number; strIdx: number; artId: number; frame: number }[] = new Array(
    4096,
  )
  const srcTiles = sectorJson.tiles ?? []
  // Pre-transpose [tx][ty] -> runtime (ty * 64 + tx) so runtime reads need zero transposition!
  for (let ty = 0; ty < 64; ty++) {
    for (let tx = 0; tx < 64; tx++) {
      const idx = ty * 64 + tx
      const cell = srcTiles[tx]?.[ty] as Record<string, unknown> | null | undefined
      if (!cell) {
        blockMask[idx >>> 3]! |= 1 << (idx & 7)
        tileStructs[idx] = { flags: 0, palette: 0, strIdx: 0xffff, artId: 0, frame: 0 }
        continue
      }
      const blocked = Boolean(cell.blocked)
      const outdoor = Boolean(cell.outdoor)
      const flipped = Boolean(cell.flipped)
      const isFacade = cell.type === 'Facade'
      const endCat = (cell.end as { category?: unknown } | null | undefined)?.category
      const isBlackYall = cell.type === 'Tile' && endCat === 'BlackYall'
      if (blocked) blockMask[idx >>> 3]! |= 1 << (idx & 7)
      const flags =
        0x80 | (blocked ? 1 : 0) | (outdoor ? 2 : 0) | (flipped ? 4 : 0) | (isFacade ? 8 : 0) | (isBlackYall ? 16 : 0)
      const nestedResPath = (cell.resource as { resourcePath?: unknown } | null | undefined)?.resourcePath
      const resource =
        typeof cell.resourcePath === 'string' && cell.resourcePath.length > 0
          ? cell.resourcePath
          : typeof cell.resource === 'string' && cell.resource.length > 0
            ? cell.resource
            : typeof nestedResPath === 'string' && nestedResPath.length > 0
              ? nestedResPath
              : typeof cell.type === 'string'
                ? cell.type
                : ''
      const artId = typeof cell.originalArtId === 'number' ? cell.originalArtId >>> 0 : 0
      const frame =
        typeof cell.frame === 'number' && Number.isInteger(cell.frame) && cell.frame >= 0 ? cell.frame & 0xffff : 0
      const palette =
        typeof cell.palette === 'number' && Number.isInteger(cell.palette) && cell.palette >= 0
          ? cell.palette & 0xff
          : typeof cell.variant === 'number' && Number.isInteger(cell.variant) && cell.variant >= 0
            ? cell.variant & 0xff
            : 0
      tileStructs[idx] = { flags, palette, strIdx: intern(resource), artId, frame }
    }
  }

  const srcRoofs = sectorJson.roofs ?? sectorJson.roof ?? []
  const hasRoofGrid = Array.isArray(srcRoofs) && srcRoofs.some(Array.isArray)
  const roofStructs: { flags: number; piece: number; rawId: number }[] = new Array(256)
  for (let ry = 0; ry < 16; ry++) {
    for (let rx = 0; rx < 16; rx++) {
      const idx = ry * 16 + rx
      const cell = hasRoofGrid ? (srcRoofs[rx] as readonly Record<string, unknown>[] | null | undefined)?.[ry] : null
      if (!cell) {
        roofStructs[idx] = { flags: 0, piece: 0, rawId: 0xffffffff }
        continue
      }
      const fill = Boolean(cell.fill)
      const fade = Boolean(cell.fade)
      const piece = typeof cell.piece === 'number' ? cell.piece & 0xff : 0
      const rawId = typeof cell.rawId === 'number' ? cell.rawId >>> 0 : 0
      roofStructs[idx] = { flags: 0x80 | (fill ? 1 : 0) | (fade ? 2 : 0), piece, rawId }
    }
  }

  const arena = new FlatBufferArena(80 * 1024)
  arena.writeHeader(FB_SECTOR_IDENTIFIER)
  // Slots: 0:version(u16), 1:sha256(uoff), 2:tiles(uoff), 3:blockMask(uoff), 4:roofs(uoff), 5:strings(uoff)
  const root = arena.writeTable([2, 4, 4, 4, 4, 4])
  root.view.setUint16(root.fieldOffsets[0]!, FB_CACHE_SCHEMA_VERSION, true)
  arena.patchRootTable(root.tablePos)

  const shaPos = arena.writeBytesVector(shaBytes)
  arena.patchUOffset(root.fieldOffsets[1]!, shaPos)

  const tilesPos = arena.writeStructVector(4096, 12, (v, off, i) => {
    const t = tileStructs[i]!
    v.setUint8(off, t.flags)
    v.setUint8(off + 1, t.palette)
    v.setUint16(off + 2, t.strIdx, true)
    v.setUint32(off + 4, t.artId, true)
    v.setUint16(off + 8, t.frame, true)
    v.setUint16(off + 10, 0, true)
  })
  arena.patchUOffset(root.fieldOffsets[2]!, tilesPos)

  const maskPos = arena.writeBytesVector(blockMask)
  arena.patchUOffset(root.fieldOffsets[3]!, maskPos)

  const roofsPos = arena.writeStructVector(256, 8, (v, off, i) => {
    const r = roofStructs[i]!
    v.setUint8(off, r.flags)
    v.setUint8(off + 1, r.piece)
    v.setUint16(off + 2, 0, true)
    v.setUint32(off + 4, r.rawId, true)
  })
  arena.patchUOffset(root.fieldOffsets[4]!, roofsPos)

  const strPos = arena.writeStringVector(strings)
  arena.patchUOffset(root.fieldOffsets[5]!, strPos)

  return arena.finish()
}

// ============================================================================
// 2. AtlasStageCache FlatBuffer (O(1) sprite frame rect/hotspot/delta seek)
// ============================================================================

export interface AtlasFrameStruct {
  readonly key: string
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly centerX: number
  readonly centerY: number
  readonly deltaX: number
  readonly deltaY: number
}

export class AtlasStageFlatBufferView {
  readonly #fb: FlatBufferReader
  readonly #root: number
  readonly #framesStart: number
  readonly #frameCount: number
  readonly #keysVecField: number

  constructor(bytes: Uint8Array) {
    const fb = new FlatBufferReader(bytes)
    if (fb.fileIdentifier() !== FB_STAGE_IDENTIFIER) {
      throw new Error(`Expected ${FB_STAGE_IDENTIFIER} FlatBuffer identifier`)
    }
    const root = fb.rootTableOffset()
    if (fb.readUint16Field(root, 0) !== FB_CACHE_SCHEMA_VERSION) {
      throw new Error('AtlasStage FlatBuffer schema mismatch')
    }
    this.#fb = fb
    this.#root = root
    const framesField = fb.fieldOffset(root, 4)
    this.#frameCount = framesField ? fb.vectorLength(framesField) : 0
    this.#framesStart = framesField ? fb.vectorDataStart(framesField) : 0
    this.#keysVecField = fb.fieldOffset(root, 5)
  }

  get width(): number {
    return this.#fb.readUint16Field(this.#root, 2)
  }

  get height(): number {
    return this.#fb.readUint16Field(this.#root, 3)
  }

  get frameCount(): number {
    return this.#frameCount
  }

  readFrame(index: number): AtlasFrameStruct | null {
    if (index < 0 || index >= this.#frameCount) return null
    const off = this.#framesStart + index * 16
    const v = this.#fb.view
    const keyStart = this.#fb.vectorDataStart(this.#keysVecField)
    return {
      key: this.#fb.readStringAt(keyStart + index * 4),
      x: v.getUint16(off, true),
      y: v.getUint16(off + 2, true),
      w: v.getUint16(off + 4, true),
      h: v.getUint16(off + 6, true),
      centerX: v.getInt16(off + 8, true),
      centerY: v.getInt16(off + 10, true),
      deltaX: v.getInt16(off + 12, true),
      deltaY: v.getInt16(off + 14, true),
    }
  }
}

export function compileAtlasStageFlatBuffer(
  stageJson: {
    readonly frames: Readonly<
      Record<
        string,
        {
          readonly frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
          readonly center?: { readonly x: number; readonly y: number }
          readonly delta?: { readonly x: number; readonly y: number }
        }
      >
    >
    readonly meta?: { readonly size?: { readonly w: number; readonly h: number } }
  },
  sourceSha256Hex: string,
): Uint8Array {
  const shaBytes = Buffer.from(sourceSha256Hex, 'hex')
  const entries = Object.entries(stageJson.frames)
  const keys = entries.map(([k]) => k)

  const arena = new FlatBufferArena(4096 + entries.length * 64)
  arena.writeHeader(FB_STAGE_IDENTIFIER)
  // Slots: 0:version(u16), 1:sha256(uoff), 2:width(u16), 3:height(u16), 4:frames(uoff), 5:keys(uoff)
  const root = arena.writeTable([2, 4, 2, 2, 4, 4])
  root.view.setUint16(root.fieldOffsets[0]!, FB_CACHE_SCHEMA_VERSION, true)
  root.view.setUint16(root.fieldOffsets[2]!, stageJson.meta?.size?.w ?? 0, true)
  root.view.setUint16(root.fieldOffsets[3]!, stageJson.meta?.size?.h ?? 0, true)
  arena.patchRootTable(root.tablePos)

  const shaPos = arena.writeBytesVector(shaBytes)
  arena.patchUOffset(root.fieldOffsets[1]!, shaPos)

  const framesPos = arena.writeStructVector(entries.length, 16, (v, off, i) => {
    const f = entries[i]![1]
    v.setUint16(off, f.frame.x, true)
    v.setUint16(off + 2, f.frame.y, true)
    v.setUint16(off + 4, f.frame.w, true)
    v.setUint16(off + 6, f.frame.h, true)
    v.setInt16(off + 8, f.center?.x ?? 0, true)
    v.setInt16(off + 10, f.center?.y ?? 0, true)
    v.setInt16(off + 12, f.delta?.x ?? 0, true)
    v.setInt16(off + 14, f.delta?.y ?? 0, true)
  })
  arena.patchUOffset(root.fieldOffsets[4]!, framesPos)

  const keysPos = arena.writeStringVector(keys)
  arena.patchUOffset(root.fieldOffsets[5]!, keysPos)
  return arena.finish()
}

// ============================================================================
// 3. Sorted Key-Value Table FlatBuffer (O(log N) binary search for Prototypes,
//    Map Entities, Spells, Schematics, and Rule Banks)
// ============================================================================

export class KeyValueBankFlatBufferView {
  readonly #fb: FlatBufferReader
  readonly #root: number
  readonly #count: number
  readonly #keysField: number
  readonly #valuesField: number

  constructor(bytes: Uint8Array) {
    const fb = new FlatBufferReader(bytes)
    if (fb.fileIdentifier() !== FB_KV_BANK_IDENTIFIER) {
      throw new Error(`Expected ${FB_KV_BANK_IDENTIFIER} FlatBuffer identifier`)
    }
    const root = fb.rootTableOffset()
    if (fb.readUint16Field(root, 0) !== FB_CACHE_SCHEMA_VERSION) {
      throw new Error('KeyValueBank FlatBuffer schema mismatch')
    }
    this.#fb = fb
    this.#root = root
    this.#keysField = fb.fieldOffset(root, 2)
    this.#valuesField = fb.fieldOffset(root, 3)
    this.#count = this.#keysField ? fb.vectorLength(this.#keysField) : 0
  }

  get count(): number {
    return this.#count
  }

  keyAt(index: number): string {
    const start = this.#fb.vectorDataStart(this.#keysField)
    return this.#fb.readStringAt(start + index * 4)
  }

  rawJsonAt(index: number): string {
    const start = this.#fb.vectorDataStart(this.#valuesField)
    return this.#fb.readStringAt(start + index * 4)
  }

  /**
   * O(log N) binary search directly inside the FlatBuffer string vector!
   * Only parses the single matched record instead of deserializing all 1,427
   * prototypes or 7,400+ map entities at once.
   */
  find<T = unknown>(key: string): T | null {
    let lo = 0
    let hi = this.#count - 1
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1
      const midKey = this.keyAt(mid)
      if (midKey === key) return JSON.parse(this.rawJsonAt(mid)) as T
      if (midKey < key) lo = mid + 1
      else hi = mid - 1
    }
    return null
  }
}

export function compileKeyValueBankFlatBuffer(
  records: Readonly<Record<string, unknown>> | ReadonlyMap<string, unknown>,
  sourceSha256Hex: string,
): Uint8Array {
  const shaBytes = Buffer.from(sourceSha256Hex, 'hex')
  const pairs: [string, string][] = []
  const iter = records instanceof Map ? records.entries() : Object.entries(records)
  for (const [k, v] of iter) {
    pairs.push([String(k), typeof v === 'string' ? v : JSON.stringify(v)])
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  const arena = new FlatBufferArena(4096 + pairs.length * 128)
  arena.writeHeader(FB_KV_BANK_IDENTIFIER)
  const root = arena.writeTable([2, 4, 4, 4])
  root.view.setUint16(root.fieldOffsets[0]!, FB_CACHE_SCHEMA_VERSION, true)
  arena.patchRootTable(root.tablePos)

  const shaPos = arena.writeBytesVector(shaBytes)
  arena.patchUOffset(root.fieldOffsets[1]!, shaPos)
  const keysPos = arena.writeStringVector(pairs.map(p => p[0]))
  arena.patchUOffset(root.fieldOffsets[2]!, keysPos)
  const valsPos = arena.writeStringVector(pairs.map(p => p[1]))
  arena.patchUOffset(root.fieldOffsets[3]!, valsPos)

  return arena.finish()
}

// ============================================================================
// 4. Content-Addressed Disk + Memory FlatBuffers Cache Manager
// ============================================================================

export interface RuntimeFlatBufferCacheOptions {
  readonly cacheDirectory: string
  readonly maxMemoryBytes?: number
  readonly maxDiskBytes?: number
}

const DEFAULT_MAX_MEMORY_BYTES = 32 * 1024 * 1024
const DEFAULT_MAX_DISK_BYTES = 256 * 1024 * 1024

export class RuntimeFlatBufferCache {
  readonly cacheDirectory: string
  readonly #maxMemoryBytes: number
  readonly #maxDiskBytes: number
  readonly #mem = new Map<string, Uint8Array>()
  #memBytes = 0
  #hits = 0
  #misses = 0

  constructor(options: RuntimeFlatBufferCacheOptions) {
    this.cacheDirectory = path.resolve(options.cacheDirectory)
    this.#maxMemoryBytes = Math.max(1024 * 1024, options.maxMemoryBytes ?? DEFAULT_MAX_MEMORY_BYTES)
    this.#maxDiskBytes = Math.max(4 * 1024 * 1024, options.maxDiskBytes ?? DEFAULT_MAX_DISK_BYTES)
  }

  get stats(): {
    readonly hits: number
    readonly misses: number
    readonly memoryBytes: number
    readonly entriesInMemory: number
  } {
    return Object.freeze({
      hits: this.#hits,
      misses: this.#misses,
      memoryBytes: this.#memBytes,
      entriesInMemory: this.#mem.size,
    })
  }

  static sha256Hex(data: Uint8Array | string): string {
    return createHash('sha256').update(data).digest('hex')
  }

  #cacheKey(kind: 'sector' | 'stage' | 'kv', sha256Hex: string): string {
    if (!/^[a-f0-9]{64}$/.test(sha256Hex)) throw new Error('Invalid source SHA-256 digest')
    return `${kind}-v${FB_CACHE_SCHEMA_VERSION}-${sha256Hex}`
  }

  #diskPath(key: string): string {
    return path.join(this.cacheDirectory, `${key}.fb`)
  }

  #rememberMemory(key: string, buf: Uint8Array): void {
    if (buf.byteLength > this.#maxMemoryBytes) return
    const prev = this.#mem.get(key)
    if (prev) {
      this.#memBytes -= prev.byteLength
      this.#mem.delete(key)
    }
    while (this.#memBytes + buf.byteLength > this.#maxMemoryBytes && this.#mem.size > 0) {
      const oldest = this.#mem.keys().next().value as string | undefined
      if (!oldest) break
      const oldBuf = this.#mem.get(oldest)!
      this.#memBytes -= oldBuf.byteLength
      this.#mem.delete(oldest)
    }
    this.#mem.set(key, buf)
    this.#memBytes += buf.byteLength
  }

  #readOrCompile(
    kind: 'sector' | 'stage' | 'kv',
    expectedIdentifier: string,
    sourceBytes: Uint8Array,
    knownSha256Hex: string | undefined,
    compiler: (sha256Hex: string) => Uint8Array,
  ): Uint8Array {
    const sha =
      knownSha256Hex && /^[a-f0-9]{64}$/.test(knownSha256Hex)
        ? knownSha256Hex
        : RuntimeFlatBufferCache.sha256Hex(sourceBytes)
    const key = this.#cacheKey(kind, sha)

    const inMem = this.#mem.get(key)
    if (inMem) {
      this.#mem.delete(key)
      this.#mem.set(key, inMem)
      this.#hits++
      return inMem
    }

    const diskFile = this.#diskPath(key)
    try {
      if (fs.existsSync(diskFile)) {
        const diskBytes = fs.readFileSync(diskFile)
        const view = new Uint8Array(diskBytes.buffer, diskBytes.byteOffset, diskBytes.byteLength)
        const reader = new FlatBufferReader(view)
        if (
          reader.fileIdentifier() === expectedIdentifier &&
          reader.readUint16Field(reader.rootTableOffset(), 0) === FB_CACHE_SCHEMA_VERSION
        ) {
          this.#rememberMemory(key, view)
          this.#hits++
          return view
        }
      }
    } catch {
      // Corrupt or unreadable cache entry falls back cleanly to recompilation.
    }

    this.#misses++
    const compiled = compiler(sha)
    this.#writeDiskAtomically(diskFile, compiled)
    this.#rememberMemory(key, compiled)
    return compiled
  }

  #writeDiskAtomically(diskFile: string, bytes: Uint8Array): void {
    try {
      fs.mkdirSync(this.cacheDirectory, { recursive: true })
      this.#evictDiskIfNeeded(bytes.byteLength)
      const tmp = `${diskFile}.${process.pid}.${Date.now()}.tmp`
      fs.writeFileSync(tmp, bytes, { mode: 0o600 })
      fs.renameSync(tmp, diskFile)
    } catch {
      // Read-only filesystems still work seamlessly using the in-memory FlatBuffer.
    }
  }

  #evictDiskIfNeeded(incomingBytes: number): void {
    const entries = fs
      .readdirSync(this.cacheDirectory, { withFileTypes: true })
      .filter(e => e.isFile() && e.name.endsWith('.fb'))
    let total = 0
    const stats: { file: string; size: number; mtimeMs: number }[] = []
    for (const entry of entries) {
      const full = path.join(this.cacheDirectory, entry.name)
      try {
        const st = fs.statSync(full)
        total += st.size
        stats.push({ file: full, size: st.size, mtimeMs: st.mtimeMs })
      } catch {
        /* ignore */
      }
    }
    if (total + incomingBytes <= this.#maxDiskBytes) return
    stats.sort((a, b) => a.mtimeMs - b.mtimeMs)
    for (const item of stats) {
      if (total + incomingBytes <= this.#maxDiskBytes) break
      try {
        fs.unlinkSync(item.file)
        total -= item.size
      } catch {
        /* ignore */
      }
    }
  }

  loadSector(sourceJsonBytes: Uint8Array, knownSha256Hex?: string): SectorFlatBufferView {
    const buf = this.#readOrCompile('sector', FB_SECTOR_IDENTIFIER, sourceJsonBytes, knownSha256Hex, sha => {
      const parsed = JSON.parse(Buffer.from(sourceJsonBytes).toString('utf8')) as Parameters<
        typeof compileSectorFlatBuffer
      >[0]
      return compileSectorFlatBuffer(parsed, sha)
    })
    return new SectorFlatBufferView(buf)
  }

  loadAtlasStage(sourceJsonBytes: Uint8Array, knownSha256Hex?: string): AtlasStageFlatBufferView {
    const buf = this.#readOrCompile('stage', FB_STAGE_IDENTIFIER, sourceJsonBytes, knownSha256Hex, sha => {
      const parsed = JSON.parse(Buffer.from(sourceJsonBytes).toString('utf8')) as Parameters<
        typeof compileAtlasStageFlatBuffer
      >[0]
      return compileAtlasStageFlatBuffer(parsed, sha)
    })
    return new AtlasStageFlatBufferView(buf)
  }

  loadKeyValueBank(sourceJsonBytes: Uint8Array, knownSha256Hex?: string): KeyValueBankFlatBufferView {
    const buf = this.#readOrCompile('kv', FB_KV_BANK_IDENTIFIER, sourceJsonBytes, knownSha256Hex, sha => {
      const parsed = JSON.parse(Buffer.from(sourceJsonBytes).toString('utf8')) as Record<string, unknown>
      return compileKeyValueBankFlatBuffer(parsed, sha)
    })
    return new KeyValueBankFlatBufferView(buf)
  }

  clearMemory(): void {
    this.#mem.clear()
    this.#memBytes = 0
  }
}
