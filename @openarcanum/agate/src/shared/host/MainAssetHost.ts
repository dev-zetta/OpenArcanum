// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import StreamZip from 'node-stream-zip'
import { OamodArchiveReader, type OamodIndexedRecord } from '../modules/OamodArchive'
import { AssetWorkerPool, type AssetWorkerReadJob } from './AssetWorkerPool'
import {
  RuntimeFlatBufferCache,
  type AtlasStageFlatBufferView,
  type KeyValueBankFlatBufferView,
  type SectorFlatBufferView,
} from '../cache/RuntimeFlatBufferCache'

const MAX_PATH_LENGTH = 2048
const MAX_CANDIDATES = 16
const MAX_READ_BYTES = 64 * 1024 * 1024
const DEFAULT_ARCHIVE_BYTE_CACHE_LIMIT = 96 * 1024 * 1024
const MAX_CACHED_ARCHIVE_ENTRY_BYTES = 4 * 1024 * 1024
const ROOT_SCAN_TTL_MS = 1000

interface ArchiveEntry {
  zipId: number
  entry: StreamZip.ZipEntry
}
interface ArchiveDirectory extends Map<string, ArchiveEntry | ArchiveDirectory> {}

export interface AssetDirectoryListing {
  readonly files: readonly string[]
  readonly dirs: readonly string[]
}

function isContained(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate)
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
}

/** Confined read-only local asset and ZIP-archive host for the Electron main
 * process. Every request stays inside the configured dataPath and never allows
 * symlink escapes, traversal, or writes. */
export class MainAssetHost {
  private readonly configuredRoot: string
  private readonly fbCache: RuntimeFlatBufferCache | null
  private oamodArchives: OamodArchiveReader[] = []
  private archives: StreamZip[] = []
  private archiveEntries: ArchiveDirectory | null = null
  private initPromise: Promise<void> | null = null
  private disposed = false
  private cachedRealRoot: string | null = null
  private lastRootScanAt = 0
  private rootMtimeMs = -1
  private looseTopExact = new Set<string>()
  private looseTopLower = new Set<string>()
  private readonly archiveByteCache = new Map<string, Uint8Array>()
  private archiveByteCacheBytes = 0
  private readonly maxArchiveByteCacheBytes: number
  private readonly workerPool: AssetWorkerPool | null

  constructor(
    dataPath: string,
    options?: {
      readonly cacheDirectory?: string
      readonly maxCacheMemoryBytes?: number
      readonly maxCacheDiskBytes?: number
      readonly maxArchiveByteCacheBytes?: number
      readonly workerCount?: number
      readonly enableWorkerPool?: boolean
    },
  ) {
    this.configuredRoot = path.resolve(dataPath)
    this.maxArchiveByteCacheBytes = options?.maxArchiveByteCacheBytes ?? DEFAULT_ARCHIVE_BYTE_CACHE_LIMIT
    this.workerPool = options?.enableWorkerPool === false ? null : new AssetWorkerPool(options?.workerCount)
    const cacheDir = options?.cacheDirectory ?? path.join(this.configuredRoot, '.fbcache')
    this.fbCache = new RuntimeFlatBufferCache({
      cacheDirectory: cacheDir,
      maxMemoryBytes: options?.maxCacheMemoryBytes,
      maxDiskBytes: options?.maxCacheDiskBytes,
    })
  }

  get flatBufferCache(): RuntimeFlatBufferCache | null {
    return this.fbCache
  }

  private refreshRootSnapshot(): string | null {
    const now = Date.now()
    if (this.cachedRealRoot && now - this.lastRootScanAt < ROOT_SCAN_TTL_MS) {
      return this.cachedRealRoot
    }
    try {
      const stat = fs.statSync(this.configuredRoot)
      if (!stat.isDirectory()) {
        this.cachedRealRoot = null
        this.looseTopExact.clear()
        this.looseTopLower.clear()
        return null
      }
      if (!this.cachedRealRoot || stat.mtimeMs !== this.rootMtimeMs) {
        const real = fs.realpathSync(this.configuredRoot)
        const names = fs.readdirSync(real)
        this.cachedRealRoot = real
        this.rootMtimeMs = stat.mtimeMs
        this.looseTopExact = new Set(names)
        this.looseTopLower = new Set(names.map(n => n.toLowerCase()))
      }
      this.lastRootScanAt = now
      return this.cachedRealRoot
    } catch {
      this.cachedRealRoot = null
      this.looseTopExact.clear()
      this.looseTopLower.clear()
      return null
    }
  }

  hasLooseTopSegmentCaseInsensitive(segment: string): boolean {
    if (!segment) return false
    if (!this.refreshRootSnapshot()) return false
    return this.looseTopLower.has(segment.toLowerCase())
  }

  private getCachedArchiveBytes(virtual: string): Uint8Array | null {
    const hit = this.archiveByteCache.get(virtual)
    if (!hit) return null
    // Refresh LRU order
    this.archiveByteCache.delete(virtual)
    this.archiveByteCache.set(virtual, hit)
    return hit
  }

  private setCachedArchiveBytes(virtual: string, bytes: Uint8Array): void {
    if (
      this.disposed ||
      this.maxArchiveByteCacheBytes <= 0 ||
      bytes.byteLength === 0 ||
      bytes.byteLength > MAX_CACHED_ARCHIVE_ENTRY_BYTES ||
      bytes.byteLength > this.maxArchiveByteCacheBytes
    ) {
      return
    }
    const existing = this.archiveByteCache.get(virtual)
    if (existing) {
      this.archiveByteCacheBytes -= existing.byteLength
      this.archiveByteCache.delete(virtual)
    }
    while (
      this.archiveByteCache.size > 0 &&
      this.archiveByteCacheBytes + bytes.byteLength > this.maxArchiveByteCacheBytes
    ) {
      const oldestKey = this.archiveByteCache.keys().next().value
      if (oldestKey === undefined) break
      const oldest = this.archiveByteCache.get(oldestKey)
      this.archiveByteCache.delete(oldestKey)
      if (oldest) this.archiveByteCacheBytes -= oldest.byteLength
    }
    this.archiveByteCache.set(virtual, bytes)
    this.archiveByteCacheBytes += bytes.byteLength
  }

  private realRoot(): string | null {
    return this.refreshRootSnapshot()
  }

  /** Converts a caller-supplied path into a normalized virtual path strictly
   * inside configuredRoot. Returns null if empty, malformed, or outside root. */
  resolveVirtualPath(raw: unknown): string | null {
    if (typeof raw !== 'string' || raw.length > MAX_PATH_LENGTH || /[\x00-\x1f\x7f]/.test(raw)) return null
    if (!raw || raw === '.') return ''
    const normalizedInput = raw.replaceAll('\\', '/')
    let relative: string
    if (path.isAbsolute(raw)) {
      const resolved = path.resolve(raw)
      if (isContained(this.configuredRoot, resolved)) {
        relative = path.relative(this.configuredRoot, resolved).replaceAll(path.sep, '/')
      } else {
        const rootReal = this.realRoot()
        if (!rootReal || !isContained(rootReal, resolved)) return null
        relative = path.relative(rootReal, resolved).replaceAll(path.sep, '/')
      }
    } else {
      if (normalizedInput.includes(':')) return null
      relative = normalizedInput
    }
    const trimmed = relative.replace(/^\/+/, '').replace(/\/+$/, '')
    if (!trimmed) return ''
    const parts = trimmed.split('/')
    if (parts.some(part => !part || part === '.' || part === '..')) return null
    return parts.join('/')
  }

  private resolveConfinedDiskPath(virtual: string, expectedKind: 'file' | 'dir' | 'any'): string | null {
    const rootReal = this.realRoot()
    if (!rootReal) return null
    if (virtual) {
      const slash = virtual.indexOf('/')
      const firstSeg = slash === -1 ? virtual : virtual.slice(0, slash)
      if (!this.looseTopExact.has(firstSeg)) return null
    }
    const candidate = virtual ? path.resolve(rootReal, ...virtual.split('/')) : rootReal
    if (!isContained(rootReal, candidate)) return null
    let realCandidate: string
    try {
      realCandidate = fs.realpathSync(candidate)
    } catch {
      return null
    }
    if (!isContained(rootReal, realCandidate)) return null
    let stat: fs.Stats
    try {
      stat = fs.statSync(realCandidate)
    } catch {
      return null
    }
    if (expectedKind === 'file' && !stat.isFile()) return null
    if (expectedKind === 'dir' && !stat.isDirectory()) return null
    return realCandidate
  }

  private findInArchives(virtual: string): ArchiveEntry | ArchiveDirectory | null {
    if (!this.archiveEntries) return null
    if (!virtual) return this.archiveEntries
    const parts = virtual.split('/')
    let current: ArchiveDirectory = this.archiveEntries
    for (let i = 0; i < parts.length; i++) {
      const item = current.get(parts[i]!)
      if (!item) return null
      if (i + 1 === parts.length) return item
      if (!(item instanceof Map)) return null
      current = item
    }
    return null
  }

  async initialize(): Promise<void> {
    if (this.disposed) throw new Error('Asset host has been disposed')
    if (this.archiveEntries) return
    if (this.initPromise) return this.initPromise
    this.initPromise = this.openArchives().finally(() => {
      this.initPromise = null
    })
    return this.initPromise
  }

  private async openArchives(): Promise<void> {
    const entries: ArchiveDirectory = new Map()
    const openedZips: StreamZip[] = []
    const openedOamods: OamodArchiveReader[] = []
    const archivesDir = this.resolveConfinedDiskPath('archives', 'dir')
    if (!archivesDir) {
      this.archiveEntries = entries
      return
    }
    let names: string[]
    try {
      names = (await fs.promises.readdir(archivesDir, { withFileTypes: true }))
        .filter(entry => {
          if (!entry.isFile()) return false
          const lower = entry.name.toLowerCase()
          return lower.endsWith('.zip') || lower.endsWith('.oamod')
        })
        .map(entry => entry.name)
        .sort()
    } catch {
      this.archiveEntries = entries
      return
    }
    try {
      for (const name of names) {
        const archiveFile = this.resolveConfinedDiskPath(`archives/${name}`, 'file')
        if (!archiveFile) continue
        if (name.toLowerCase().endsWith('.oamod')) {
          try {
            const oamod = OamodArchiveReader.openSync(archiveFile)
            if (this.disposed) {
              oamod.close()
              throw new Error('Asset host disposed during initialization')
            }
            openedOamods.push(oamod)
            continue
          } catch {
            // Standard ZIP .oamod without OAMD fast-seek trailer falls back cleanly to StreamZip below.
          }
        }
        const zipId = openedZips.length
        const zip = await this.openZip(archiveFile, zipId, entries)
        if (this.disposed) {
          zip.close()
          throw new Error('Asset host disposed during initialization')
        }
        openedZips.push(zip)
      }
      this.oamodArchives = openedOamods
      this.archives = openedZips
      this.archiveEntries = entries
    } catch (error) {
      for (const oamod of openedOamods) {
        try {
          oamod.close()
        } catch {
          /* ignore */
        }
      }
      for (const zip of openedZips) {
        try {
          zip.close()
        } catch {
          /* ignore */
        }
      }
      throw error
    }
  }

  private openZip(file: string, zipId: number, rootEntries: ArchiveDirectory): Promise<StreamZip> {
    return new Promise<StreamZip>((resolve, reject) => {
      const zip = new StreamZip({ file, storeEntries: false, skipEntryNameValidation: true })
      zip.on('entry', entry => {
        if (entry.isDirectory) return
        const parts = entry.name.split('/').filter(Boolean)
        if (!parts.length || parts.some(part => part === '.' || part === '..')) return
        let parent = rootEntries
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i]!
          if (i + 1 === parts.length) {
            parent.set(part, { zipId, entry })
          } else {
            let child = parent.get(part)
            if (!(child instanceof Map)) {
              child = new Map()
              parent.set(part, child)
            }
            parent = child
          }
        }
      })
      zip.on('error', reject)
      zip.on('ready', () => resolve(zip))
    })
  }

  async exists(rawPath: unknown): Promise<boolean> {
    if (this.disposed) return false
    const virtual = this.resolveVirtualPath(rawPath)
    if (virtual === null) return false
    if (this.resolveConfinedDiskPath(virtual, 'any') !== null) return true
    await this.initialize()
    // Later .oamod archives override earlier ones (matching deterministic load order)
    for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
      const oamod = this.oamodArchives[i]!
      if (virtual && oamod.has(virtual)) return true
      const listing = oamod.listDirectory(virtual)
      if (listing.files.length > 0 || listing.dirs.length > 0) return true
    }
    if (this.findInArchives(virtual) !== null) return true
    return false
  }

  async readFile(rawInput: unknown): Promise<Uint8Array | null> {
    if (this.disposed) return null
    const candidates = Array.isArray(rawInput) ? rawInput : [rawInput]
    if (candidates.length === 0 || candidates.length > MAX_CANDIDATES) {
      throw new Error('Invalid asset read request')
    }
    const virtuals: string[] = []
    for (const candidate of candidates) {
      const virtual = this.resolveVirtualPath(candidate)
      if (virtual === null || !virtual) continue
      virtuals.push(virtual)
    }
    for (const virtual of virtuals) {
      const file = this.resolveConfinedDiskPath(virtual, 'file')
      if (!file) continue
      const stat = await fs.promises.stat(file)
      if (!stat.isFile() || stat.size > MAX_READ_BYTES) {
        throw new Error('Local asset exceeds read bound')
      }
      const bytes = await fs.promises.readFile(file)
      return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }
    await this.initialize()
    for (const virtual of virtuals) {
      const cached = this.getCachedArchiveBytes(virtual)
      if (cached) return cached
      for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
        const oamod = this.oamodArchives[i]!
        const rec = oamod.getRecord(virtual)
        if (!rec) continue
        if (rec.unpackedBytes > MAX_READ_BYTES) throw new Error('Archive asset exceeds read bound')
        const bytes = oamod.readRecordBytesSync(rec.index)
        const view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        this.setCachedArchiveBytes(virtual, view)
        return view
      }
      const found = this.findInArchives(virtual)
      if (!found || found instanceof Map) continue
      if (found.entry.size > MAX_READ_BYTES) throw new Error('Archive asset exceeds read bound')
      const archive = this.archives[found.zipId]
      if (!archive) continue
      const bytes = archive.entryDataSync(found.entry)
      const view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      this.setCachedArchiveBytes(virtual, view)
      return view
    }
    return null
  }

  /**
   * Batch-reads multiple virtual paths in one call. Cache hits return
   * immediately; large uncached .oamod / loose batches (>= 8 items) are fanned
   * out across the multi-worker decode pool with zero-copy ArrayBuffer transfers.
   */
  async readFiles(rawPaths: readonly string[]): Promise<readonly (Uint8Array | null)[]> {
    if (this.disposed || rawPaths.length === 0) return rawPaths.map(() => null)
    await this.initialize()
    const out: (Uint8Array | null)[] = new Array(rawPaths.length).fill(null)
    const workerJobs: AssetWorkerReadJob[] = []
    const workerVirtuals = new Map<number, string>()
    const fallbackIndices: number[] = []

    for (let i = 0; i < rawPaths.length; i++) {
      const virtual = this.resolveVirtualPath(rawPaths[i])
      if (!virtual) continue
      const loose = this.resolveConfinedDiskPath(virtual, 'file')
      if (loose) {
        if (this.workerPool) {
          workerJobs.push({ kind: 'loose', slot: i, filePath: loose, maxBytes: MAX_READ_BYTES })
          workerVirtuals.set(i, virtual)
        } else {
          fallbackIndices.push(i)
        }
        continue
      }
      const cached = this.getCachedArchiveBytes(virtual)
      if (cached) {
        out[i] = cached
        continue
      }
      let matchedOamod = false
      for (let a = this.oamodArchives.length - 1; a >= 0; a--) {
        const oamod = this.oamodArchives[a]!
        const rec = oamod.getRecord(virtual)
        if (!rec) continue
        if (rec.unpackedBytes > MAX_READ_BYTES) throw new Error('Archive asset exceeds read bound')
        if (this.workerPool) {
          workerJobs.push({
            kind: 'oamod',
            slot: i,
            archivePath: oamod.archivePath,
            dataOffset: rec.dataOffset,
            packedBytes: rec.packedBytes,
            compression: rec.compression,
          })
          workerVirtuals.set(i, virtual)
        } else {
          fallbackIndices.push(i)
        }
        matchedOamod = true
        break
      }
      if (!matchedOamod) {
        fallbackIndices.push(i)
      }
    }

    if (workerJobs.length >= 8 && this.workerPool) {
      const batchResult = await this.workerPool.readBatch(workerJobs)
      if (batchResult) {
        for (const [slot, bytes] of batchResult) {
          out[slot] = bytes
          const virtual = workerVirtuals.get(slot)
          if (bytes && virtual) this.setCachedArchiveBytes(virtual, bytes)
        }
      } else {
        for (const job of workerJobs) fallbackIndices.push(job.slot)
      }
    } else if (workerJobs.length > 0) {
      for (const job of workerJobs) fallbackIndices.push(job.slot)
    }

    if (fallbackIndices.length > 0) {
      const fallbackBytes = await Promise.all(fallbackIndices.map(idx => this.readFile(rawPaths[idx])))
      for (let i = 0; i < fallbackIndices.length; i++) {
        out[fallbackIndices[i]!] = fallbackBytes[i] ?? null
      }
    }
    return out
  }

  /** Direct O(1) sub-range byte seek for streaming STORE entries in .oamod or loose disk files. */
  async readFileRange(rawPath: unknown, offset: number, length: number): Promise<Uint8Array | null> {
    if (this.disposed) return null
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > MAX_READ_BYTES
    ) {
      throw new RangeError('Invalid byte seek range')
    }
    const virtual = this.resolveVirtualPath(rawPath)
    if (!virtual) return null
    const loose = this.resolveConfinedDiskPath(virtual, 'file')
    if (loose) {
      const fd = await fs.promises.open(loose, 'r')
      try {
        const st = await fd.stat()
        if (offset + length > st.size) throw new RangeError('Seek range exceeds loose file size')
        const buf = Buffer.allocUnsafe(length)
        const res = await fd.read(buf, 0, length, offset)
        if (res.bytesRead !== length) throw new Error('Short range read on loose asset')
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
      } finally {
        await fd.close()
      }
    }
    await this.initialize()
    for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
      const oamod = this.oamodArchives[i]!
      const rec = oamod.getRecord(virtual)
      if (!rec) continue
      const slice = oamod.readRecordBytesSync(rec.index, { offset, length })
      return new Uint8Array(slice.buffer, slice.byteOffset, slice.byteLength)
    }
    return null
  }

  /** Fast O(log N + K) prefix & extension search across mounted .oamod archives + loose overrides. */
  async searchAssets(
    prefix = '',
    options?: { readonly extension?: string; readonly limit?: number },
  ): Promise<readonly string[]> {
    if (this.disposed) return []
    const virtual = this.resolveVirtualPath(prefix)
    if (virtual === null) return []
    await this.initialize()
    const ext = options?.extension?.toLowerCase() ?? ''
    const maxOut = options?.limit ?? 10000
    const found = new Map<string, string>()

    for (const oamod of this.oamodArchives) {
      const matches: readonly OamodIndexedRecord[] = oamod.searchPrefix(virtual, {
        extension: ext || undefined,
        limit: maxOut,
      })
      for (const m of matches) found.set(m.lowerPath, m.path)
    }
    return [...found.values()].sort().slice(0, maxOut)
  }

  /** Loads a Sector via the runtime FlatBuffers binary cache (zero-parse O(1) tile/roof seeks on re-read). */
  async loadCachedSectorFlatBuffer(rawSectorJsonPath: unknown): Promise<SectorFlatBufferView | null> {
    if (this.disposed || !this.fbCache) return null
    const virtual = this.resolveVirtualPath(rawSectorJsonPath)
    if (!virtual) return null
    const loose = this.resolveConfinedDiskPath(virtual, 'file')
    if (loose) {
      const bytes = await fs.promises.readFile(loose)
      return this.fbCache.loadSector(bytes)
    }
    await this.initialize()
    for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
      const rec = this.oamodArchives[i]!.getRecord(virtual)
      if (!rec) continue
      const bytes = this.oamodArchives[i]!.readRecordBytesSync(rec.index)
      return this.fbCache.loadSector(bytes, rec.sha256)
    }
    const fallbackBytes = await this.readFile(virtual)
    return fallbackBytes ? this.fbCache.loadSector(fallbackBytes) : null
  }

  /** Loads an Atlas Stage.json via the runtime FlatBuffers binary cache. */
  async loadCachedAtlasStageFlatBuffer(rawStageJsonPath: unknown): Promise<AtlasStageFlatBufferView | null> {
    if (this.disposed || !this.fbCache) return null
    const virtual = this.resolveVirtualPath(rawStageJsonPath)
    if (!virtual) return null
    const loose = this.resolveConfinedDiskPath(virtual, 'file')
    if (loose) {
      const bytes = await fs.promises.readFile(loose)
      return this.fbCache.loadAtlasStage(bytes)
    }
    await this.initialize()
    for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
      const rec = this.oamodArchives[i]!.getRecord(virtual)
      if (!rec) continue
      const bytes = this.oamodArchives[i]!.readRecordBytesSync(rec.index)
      return this.fbCache.loadAtlasStage(bytes, rec.sha256)
    }
    const fallbackBytes = await this.readFile(virtual)
    return fallbackBytes ? this.fbCache.loadAtlasStage(fallbackBytes) : null
  }

  /** Loads a sorted Key-Value Bank (Prototypes / Entities / Rules) via the runtime FlatBuffers cache for O(log N) binary search. */
  async loadCachedKeyValueBankFlatBuffer(rawJsonPath: unknown): Promise<KeyValueBankFlatBufferView | null> {
    if (this.disposed || !this.fbCache) return null
    const virtual = this.resolveVirtualPath(rawJsonPath)
    if (!virtual) return null
    const loose = this.resolveConfinedDiskPath(virtual, 'file')
    if (loose) {
      const bytes = await fs.promises.readFile(loose)
      return this.fbCache.loadKeyValueBank(bytes)
    }
    await this.initialize()
    for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
      const rec = this.oamodArchives[i]!.getRecord(virtual)
      if (!rec) continue
      const bytes = this.oamodArchives[i]!.readRecordBytesSync(rec.index)
      return this.fbCache.loadKeyValueBank(bytes, rec.sha256)
    }
    const fallbackBytes = await this.readFile(virtual)
    return fallbackBytes ? this.fbCache.loadKeyValueBank(fallbackBytes) : null
  }

  async listEntries(rawDir: unknown): Promise<AssetDirectoryListing> {
    if (this.disposed) return { files: [], dirs: [] }
    const virtual = this.resolveVirtualPath(rawDir)
    if (virtual === null) return { files: [], dirs: [] }
    await this.initialize()
    const files = new Map<string, string>()
    const dirs = new Map<string, string>()
    const prefix = virtual ? `${virtual}/` : ''
    const archiveNode = this.findInArchives(virtual)
    if (archiveNode instanceof Map) {
      for (const [name, entry] of archiveNode) {
        if (entry instanceof Map) dirs.set(name, `${prefix}${name}`)
        else files.set(name, `${prefix}${name}`)
      }
    }
    for (const oamod of this.oamodArchives) {
      const listed = oamod.listDirectory(virtual)
      for (const f of listed.files) {
        const base = f.slice(f.lastIndexOf('/') + 1)
        files.set(base, `${prefix}${base}`)
      }
      for (const d of listed.dirs) {
        const base = d.slice(d.lastIndexOf('/') + 1)
        dirs.set(base, `${prefix}${base}`)
      }
    }
    const diskDir = this.resolveConfinedDiskPath(virtual, 'dir')
    if (diskDir) {
      let diskEntries: fs.Dirent[]
      try {
        diskEntries = await fs.promises.readdir(diskDir, { withFileTypes: true })
      } catch {
        diskEntries = []
      }
      for (const entry of diskEntries) {
        if (entry.name === '.' || entry.name === '..') continue
        const childVirtual = `${prefix}${entry.name}`
        if (entry.isDirectory()) {
          if (this.resolveConfinedDiskPath(childVirtual, 'dir')) dirs.set(entry.name, childVirtual)
        } else if (entry.isFile()) {
          if (this.resolveConfinedDiskPath(childVirtual, 'file')) files.set(entry.name, childVirtual)
        } else if (entry.isSymbolicLink()) {
          if (this.resolveConfinedDiskPath(childVirtual, 'dir')) dirs.set(entry.name, childVirtual)
          else if (this.resolveConfinedDiskPath(childVirtual, 'file')) files.set(entry.name, childVirtual)
        }
      }
    }
    const sortEntries = (map: Map<string, string>) =>
      [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, value]) => value)
    return { files: sortEntries(files), dirs: sortEntries(dirs) }
  }

  dispose(): void {
    this.disposed = true
    this.workerPool?.dispose()
    for (const oamod of this.oamodArchives) {
      try {
        oamod.close()
      } catch {
        /* ignore */
      }
    }
    for (const zip of this.archives) {
      try {
        zip.close()
      } catch {
        /* ignore */
      }
    }
    this.oamodArchives = []
    this.archives = []
    this.archiveEntries = null
    this.archiveByteCache.clear()
    this.archiveByteCacheBytes = 0
    this.cachedRealRoot = null
    this.looseTopExact.clear()
    this.looseTopLower.clear()
    this.fbCache?.clearMemory()
  }
}
