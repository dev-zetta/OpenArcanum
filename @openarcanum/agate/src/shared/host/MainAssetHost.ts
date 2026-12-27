// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import StreamZip from 'node-stream-zip'
import { OamodArchiveReader, type OamodIndexedRecord } from '../modules/OamodArchive'
import type { ModOverlaySpec } from '../modules/ModuleManifest'
import {
  SPARSE_OVERRIDE_DOMAINS,
  applySparseOverridePatch,
  type SparseOverrideDomain,
} from '../modules/DatabaseOverrideMerger'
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
const OVERLAY_SKIP_SEGMENTS = new Set(['.git', '.fbcache', 'exports', 'node_modules'])

interface MountedModOverlay {
  readonly id: string
  readonly kind: 'dir' | 'oamod'
  readonly path: string
  readonly realPath: string
  readonly reader: OamodArchiveReader | null
}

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
  private modOverlays: MountedModOverlay[] = []
  private readonly sectorTombstoneCache = new Map<string, ReadonlySet<string>>()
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

  /** Invalidates cached loose-directory snapshots and in-memory archive bytes after editor writes. */
  invalidateLooseCache(): void {
    this.lastRootScanAt = 0
    this.rootMtimeMs = -1
    this.archiveByteCache.clear()
    this.archiveByteCacheBytes = 0
    this.sectorTombstoneCache.clear()
  }

  /**
   * Mounts prioritized mod overlays (`dir` workspaces or packed `.oamod` archives)
   * above the immutable base `configuredRoot`. Later entries in `overlays` win over earlier ones.
   */
  async setModOverlays(overlays: readonly ModOverlaySpec[]): Promise<void> {
    if (this.disposed) throw new Error('Asset host has been disposed')
    const nextMounted: MountedModOverlay[] = []
    try {
      for (const spec of overlays) {
        const resolved = path.resolve(spec.path)
        if (!fs.existsSync(resolved)) continue
        const lstat = await fs.promises.lstat(resolved)
        if (lstat.isSymbolicLink()) {
          throw new Error(`Refusing symlinked mod overlay: ${spec.path}`)
        }
        const real = await fs.promises.realpath(resolved)
        if (spec.kind === 'dir') {
          if (!lstat.isDirectory()) continue
          nextMounted.push({ id: spec.id, kind: 'dir', path: resolved, realPath: real, reader: null })
        } else if (spec.kind === 'oamod') {
          if (!lstat.isFile()) continue
          const reader = OamodArchiveReader.openSync(real)
          nextMounted.push({ id: spec.id, kind: 'oamod', path: resolved, realPath: real, reader })
        }
      }
    } catch (err) {
      for (const m of nextMounted) m.reader?.close()
      throw err
    }

    const prev = this.modOverlays
    this.modOverlays = nextMounted
    for (const old of prev) {
      try {
        old.reader?.close()
      } catch {
        /* ignore */
      }
    }
    this.invalidateLooseCache()
    this.fbCache?.clearMemory()
  }

  getModOverlays(): readonly ModOverlaySpec[] {
    return this.modOverlays.map(m => ({ id: m.id, kind: m.kind, path: m.path }))
  }

  invalidateOverlayPaths(_overlayId?: string, relPaths?: readonly string[]): void {
    if (!relPaths || relPaths.length === 0) {
      this.invalidateLooseCache()
      return
    }
    for (const raw of relPaths) {
      const v = this.resolveVirtualPath(raw)
      if (v) {
        const hit = this.archiveByteCache.get(v)
        if (hit) {
          this.archiveByteCacheBytes -= hit.byteLength
          this.archiveByteCache.delete(v)
        }
      }
    }
    this.sectorTombstoneCache.clear()
  }

  private resolveConfinedOverlayDiskPath(
    overlay: MountedModOverlay,
    virtual: string,
    expectedKind: 'file' | 'dir' | 'any',
  ): string | null {
    if (overlay.kind !== 'dir') return null
    if (virtual) {
      const firstSeg = virtual.split('/')[0] ?? ''
      if (OVERLAY_SKIP_SEGMENTS.has(firstSeg)) return null
    }
    const candidate = virtual ? path.resolve(overlay.realPath, ...virtual.split('/')) : overlay.realPath
    if (!isContained(overlay.realPath, candidate)) return null
    let realCandidate: string
    try {
      realCandidate = fs.realpathSync(candidate)
    } catch {
      return null
    }
    if (!isContained(overlay.realPath, realCandidate)) return null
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

  private readOverlayVirtualSync(overlay: MountedModOverlay, virtual: string): Uint8Array | null {
    if (!virtual) return null
    if (overlay.kind === 'dir') {
      const diskFile = this.resolveConfinedOverlayDiskPath(overlay, virtual, 'file')
      if (!diskFile) return null
      const st = fs.statSync(diskFile)
      if (st.size > MAX_READ_BYTES) throw new Error('Mod overlay asset exceeds read bound')
      const buf = fs.readFileSync(diskFile)
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    }
    if (overlay.reader) {
      const rec = overlay.reader.getRecord(virtual)
      if (!rec) return null
      if (rec.unpackedBytes > MAX_READ_BYTES) throw new Error('Mod .oamod asset exceeds read bound')
      const bytes = overlay.reader.readRecordBytesSync(rec.index)
      return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }
    return null
  }

  private getSectorTombstones(sectorPrefix: string): ReadonlySet<string> {
    const cached = this.sectorTombstoneCache.get(sectorPrefix)
    if (cached) return cached
    const deleted = new Set<string>()
    const tombVirtual = `${sectorPrefix}/_deletions.json`
    for (const overlay of this.modOverlays) {
      try {
        const raw = this.readOverlayVirtualSync(overlay, tombVirtual)
        if (!raw) continue
        const parsed = JSON.parse(Buffer.from(raw).toString('utf8')) as { deleted?: unknown[] }
        if (Array.isArray(parsed.deleted)) {
          for (const item of parsed.deleted) {
            if (typeof item === 'string' && item.trim()) {
              deleted.add(item.trim().replaceAll('\\', '/').replace(/^\/+/, ''))
            }
          }
        }
      } catch {
        /* ignore malformed tombstones */
      }
    }
    this.sectorTombstoneCache.set(sectorPrefix, deleted)
    return deleted
  }

  private isTombstonedStockEntity(virtual: string): boolean {
    if (this.modOverlays.length === 0) return false
    const m = virtual.match(/^([^/]+\/Sector\/\d+\/\d+)\/([^/]+\/[^/]+\.json)$/i)
    if (!m) return false
    const [, sectorPrefix, relEntity] = m
    if (!sectorPrefix || !relEntity || relEntity.toLowerCase().endsWith('_deletions.json')) return false
    const tombstones = this.getSectorTombstones(sectorPrefix)
    return tombstones.has(relEntity)
  }

  private resolveSparsePrototypePatchChain(virtual: string): readonly Record<string, unknown>[] {
    if (this.modOverlays.length === 0) return []
    const m = virtual.match(/^Prototypes\/([^/]+\/[^/]+\.json)$/i)
    if (!m) return []
    const patchVirtual = `db-overrides/prototypes/${m[1]}`
    const patches: Record<string, unknown>[] = []
    for (const overlay of this.modOverlays) {
      try {
        const bytes = this.readOverlayVirtualSync(overlay, patchVirtual)
        if (!bytes) continue
        const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          patches.push(parsed as Record<string, unknown>)
        }
      } catch {
        /* skip invalid patch */
      }
    }
    return patches
  }

  async readMergedSparseDomain(domain: SparseOverrideDomain): Promise<ReadonlyMap<string, Record<string, unknown>>> {
    const merged = new Map<string, Record<string, unknown>>()
    if (!SPARSE_OVERRIDE_DOMAINS.includes(domain)) return merged
    const MAX_SPARSE_FILE_BYTES = 4 * 1024 * 1024
    const MAX_SPARSE_DEPTH = 6
    const MAX_SPARSE_FILES = 10000
    const prefix = `db-overrides/${domain}/`
    for (const overlay of this.modOverlays) {
      if (overlay.kind === 'dir') {
        const absDir = this.resolveConfinedOverlayDiskPath(overlay, `db-overrides/${domain}`, 'dir')
        if (!absDir) continue
        let seenFiles = 0
        const walk = (dir: string, depth: number) => {
          if (depth > MAX_SPARSE_DEPTH || seenFiles >= MAX_SPARSE_FILES) return
          for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            if (seenFiles >= MAX_SPARSE_FILES) break
            if (ent.isSymbolicLink() || ent.name.includes('.tmp.')) continue
            const full = path.join(dir, ent.name)
            if (ent.isDirectory()) walk(full, depth + 1)
            else if (ent.isFile() && ent.name.toLowerCase().endsWith('.json')) {
              seenFiles += 1
              try {
                const st = fs.statSync(full)
                if (!st.isFile() || st.size > MAX_SPARSE_FILE_BYTES) continue
                const rel = path
                  .relative(absDir, full)
                  .replaceAll('\\', '/')
                  .replace(/\.json$/i, '')
                const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as unknown
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
                const next = applySparseOverridePatch(merged.get(rel) ?? null, parsed as Record<string, unknown>)
                if (next === null) merged.delete(rel)
                else merged.set(rel, next)
              } catch {
                /* skip corrupt or invalid sparse patch */
              }
            }
          }
        }
        walk(absDir, 0)
      } else if (overlay.reader) {
        for (const rec of overlay.reader.searchPrefix(prefix, { extension: '.json', limit: MAX_SPARSE_FILES })) {
          if (rec.unpackedBytes > MAX_SPARSE_FILE_BYTES) continue
          try {
            const rel = rec.path.slice(prefix.length).replace(/\.json$/i, '')
            const bytes = overlay.reader.readRecordBytesSync(rec.index)
            const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as unknown
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
            const next = applySparseOverridePatch(merged.get(rel) ?? null, parsed as Record<string, unknown>)
            if (next === null) merged.delete(rel)
            else merged.set(rel, next)
          } catch {
            /* skip corrupt or invalid sparse patch */
          }
        }
      }
    }
    return merged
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

  private resolveShippedDataRuleFile(virtual: string): string | null {
    const m = /^rules\/([a-z0-9_-]+\.json)$/i.exec(virtual)
    if (!m) return null
    const fileName = m[1]!
    const seeds = [this.configuredRoot, process.cwd()]
    if (typeof __dirname === 'string' && __dirname) seeds.push(__dirname)
    for (const seed of seeds) {
      let cursor = path.resolve(seed)
      for (let depth = 0; depth <= 6; depth++) {
        const rulesRoot = path.join(cursor, 'data', 'rules')
        const candidate = path.join(rulesRoot, fileName)
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            const realRoot = fs.realpathSync(rulesRoot)
            const realFile = fs.realpathSync(candidate)
            if (isContained(realRoot, realFile)) return realFile
          }
        } catch {
          /* ignore */
        }
        const parent = path.dirname(cursor)
        if (parent === cursor) break
        cursor = parent
      }
    }
    return null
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
    for (let i = this.modOverlays.length - 1; i >= 0; i--) {
      const ov = this.modOverlays[i]!
      if (ov.kind === 'dir') {
        if (this.resolveConfinedOverlayDiskPath(ov, virtual, 'any') !== null) return true
      } else if (ov.reader) {
        if (virtual && ov.reader.has(virtual)) return true
        const listing = ov.reader.listDirectory(virtual)
        if (listing.files.length > 0 || listing.dirs.length > 0) return true
      }
    }
    if (this.resolveSparsePrototypePatchChain(virtual).length > 0) return true
    if (virtual && this.isTombstonedStockEntity(virtual)) return false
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
    if (virtual && this.resolveShippedDataRuleFile(virtual) !== null) return true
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
    // 1. Check active mod overlays (highest priority first)
    for (const virtual of virtuals) {
      for (let i = this.modOverlays.length - 1; i >= 0; i--) {
        const bytes = this.readOverlayVirtualSync(this.modOverlays[i]!, virtual)
        if (bytes) return bytes
      }
    }

    const readBaseBytes = async (virtual: string): Promise<Uint8Array | null> => {
      if (this.isTombstonedStockEntity(virtual)) return null
      const file = this.resolveConfinedDiskPath(virtual, 'file')
      if (file) {
        const stat = await fs.promises.stat(file)
        if (!stat.isFile() || stat.size > MAX_READ_BYTES) {
          throw new Error('Local asset exceeds read bound')
        }
        const bytes = await fs.promises.readFile(file)
        return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      }
      await this.initialize()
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
      if (!found || found instanceof Map) {
        const shippedRule = this.resolveShippedDataRuleFile(virtual)
        if (shippedRule) {
          const st = await fs.promises.stat(shippedRule)
          if (st.isFile() && st.size <= MAX_READ_BYTES) {
            const bytes = await fs.promises.readFile(shippedRule)
            return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
          }
        }
        return null
      }
      if (found.entry.size > MAX_READ_BYTES) throw new Error('Archive asset exceeds read bound')
      const archive = this.archives[found.zipId]
      if (!archive) return null
      const bytes = archive.entryDataSync(found.entry)
      const view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      this.setCachedArchiveBytes(virtual, view)
      return view
    }

    for (const virtual of virtuals) {
      const patches = this.resolveSparsePrototypePatchChain(virtual)
      const baseBytes = await readBaseBytes(virtual)
      if (patches.length > 0) {
        let current: Record<string, unknown> | null = baseBytes
          ? (JSON.parse(Buffer.from(baseBytes).toString('utf8')) as Record<string, unknown>)
          : null
        for (const patch of patches) {
          current = applySparseOverridePatch(current, patch)
        }
        if (!current) continue
        return Buffer.from(JSON.stringify(current), 'utf8')
      }
      if (baseBytes) return baseBytes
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
      if (this.modOverlays.length > 0) {
        fallbackIndices.push(i)
        continue
      }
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
      for (const m of matches) {
        if (!this.isTombstonedStockEntity(m.path)) found.set(m.lowerPath, m.path)
      }
    }
    for (const overlay of this.modOverlays) {
      if (overlay.kind === 'oamod' && overlay.reader) {
        const matches = overlay.reader.searchPrefix(virtual, { extension: ext || undefined, limit: maxOut })
        for (const m of matches) found.set(m.lowerPath, m.path)
      } else if (overlay.kind === 'dir') {
        const startDir = this.resolveConfinedOverlayDiskPath(overlay, virtual, 'dir')
        if (startDir) {
          const walk = (dir: string) => {
            for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
              if (ent.isSymbolicLink() || OVERLAY_SKIP_SEGMENTS.has(ent.name) || ent.name.includes('.tmp.')) continue
              const full = path.join(dir, ent.name)
              if (ent.isDirectory()) walk(full)
              else if (ent.isFile()) {
                const rel = path.relative(overlay.realPath, full).replaceAll('\\', '/')
                if (!ext || rel.toLowerCase().endsWith(ext)) found.set(rel.toLowerCase(), rel)
              }
            }
          }
          walk(startDir)
        }
        if ('prototypes/'.startsWith(virtual.toLowerCase()) || virtual.toLowerCase().startsWith('prototypes')) {
          const sub = virtual.replace(/^Prototypes\/?/i, '')
          const ovProtoDir = this.resolveConfinedOverlayDiskPath(
            overlay,
            sub ? `db-overrides/prototypes/${sub}` : 'db-overrides/prototypes',
            'dir',
          )
          if (ovProtoDir) {
            const baseOvDir = path.join(overlay.realPath, 'db-overrides', 'prototypes')
            const walkProto = (dir: string) => {
              for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
                if (ent.isSymbolicLink() || ent.name.includes('.tmp.')) continue
                const full = path.join(dir, ent.name)
                if (ent.isDirectory()) walkProto(full)
                else if (ent.isFile() && ent.name.toLowerCase().endsWith('.json')) {
                  const rel = `Prototypes/${path.relative(baseOvDir, full).replaceAll('\\', '/')}`
                  if (!ext || rel.toLowerCase().endsWith(ext)) found.set(rel.toLowerCase(), rel)
                }
              }
            }
            walkProto(ovProtoDir)
          }
        }
      }
    }
    return [...found.values()].sort().slice(0, maxOut)
  }

  /** Loads a Sector via the runtime FlatBuffers binary cache (zero-parse O(1) tile/roof seeks on re-read). */
  async loadCachedSectorFlatBuffer(rawSectorJsonPath: unknown): Promise<SectorFlatBufferView | null> {
    if (this.disposed || !this.fbCache) return null
    const virtual = this.resolveVirtualPath(rawSectorJsonPath)
    if (!virtual) return null
    for (let i = this.modOverlays.length - 1; i >= 0; i--) {
      const ovBytes = this.readOverlayVirtualSync(this.modOverlays[i]!, virtual)
      if (ovBytes) return this.fbCache.loadSector(ovBytes)
    }
    this.lastRootScanAt = 0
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
    for (let i = this.modOverlays.length - 1; i >= 0; i--) {
      const ovBytes = this.readOverlayVirtualSync(this.modOverlays[i]!, virtual)
      if (ovBytes) return this.fbCache.loadAtlasStage(ovBytes)
    }
    this.lastRootScanAt = 0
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
    for (let i = this.modOverlays.length - 1; i >= 0; i--) {
      const ovBytes = this.readOverlayVirtualSync(this.modOverlays[i]!, virtual)
      if (ovBytes) return this.fbCache.loadKeyValueBank(ovBytes)
    }
    this.lastRootScanAt = 0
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
          if (!this.isTombstonedStockEntity(childVirtual) && this.resolveConfinedDiskPath(childVirtual, 'file'))
            files.set(entry.name, childVirtual)
        } else if (entry.isSymbolicLink()) {
          if (this.resolveConfinedDiskPath(childVirtual, 'dir')) dirs.set(entry.name, childVirtual)
          else if (!this.isTombstonedStockEntity(childVirtual) && this.resolveConfinedDiskPath(childVirtual, 'file'))
            files.set(entry.name, childVirtual)
        }
      }
    }
    for (const [name, fullVirtual] of [...files.entries()]) {
      if (name.toLowerCase() === '_deletions.json' || this.isTombstonedStockEntity(fullVirtual)) {
        files.delete(name)
      }
    }
    for (const overlay of this.modOverlays) {
      if (overlay.kind === 'oamod' && overlay.reader) {
        const listed = overlay.reader.listDirectory(virtual)
        for (const f of listed.files) {
          const base = f.slice(f.lastIndexOf('/') + 1)
          if (base.toLowerCase() !== '_deletions.json') files.set(base, `${prefix}${base}`)
        }
        for (const d of listed.dirs) {
          const base = d.slice(d.lastIndexOf('/') + 1)
          if (!OVERLAY_SKIP_SEGMENTS.has(base)) dirs.set(base, `${prefix}${base}`)
        }
      } else if (overlay.kind === 'dir') {
        const ovDir = this.resolveConfinedOverlayDiskPath(overlay, virtual, 'dir')
        if (!ovDir) continue
        let ovEntries: fs.Dirent[]
        try {
          ovEntries = await fs.promises.readdir(ovDir, { withFileTypes: true })
        } catch {
          ovEntries = []
        }
        for (const entry of ovEntries) {
          if (
            entry.name === '.' ||
            entry.name === '..' ||
            entry.name.toLowerCase() === '_deletions.json' ||
            OVERLAY_SKIP_SEGMENTS.has(entry.name) ||
            entry.name.includes('.tmp.')
          )
            continue
          const childVirtual = `${prefix}${entry.name}`
          if (entry.isDirectory() && this.resolveConfinedOverlayDiskPath(overlay, childVirtual, 'dir')) {
            dirs.set(entry.name, childVirtual)
          } else if (entry.isFile() && this.resolveConfinedOverlayDiskPath(overlay, childVirtual, 'file')) {
            files.set(entry.name, childVirtual)
          }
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
    for (const overlay of this.modOverlays) {
      try {
        overlay.reader?.close()
      } catch {
        /* ignore */
      }
    }
    this.modOverlays = []
    this.sectorTombstoneCache.clear()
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
