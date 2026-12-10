// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import StreamZip from 'node-stream-zip'

const MAX_PATH_LENGTH = 2048
const MAX_CANDIDATES = 16
const MAX_READ_BYTES = 64 * 1024 * 1024

interface ArchiveEntry {
  zipId: number
  entry: StreamZip.ZipEntry
}
interface ArchiveDirectory extends Map<string, ArchiveEntry | ArchiveDirectory> {}

export interface AssetDirectoryListing {
  readonly files: readonly string[]
  readonly dirs: readonly string[]
}

export interface RetailVirtualFsLike {
  has(virtualPath: string): boolean
  readBytes(virtualPath: string): Promise<Buffer>
  list(prefix?: string): readonly { readonly normalizedPath: string }[]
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
  private archives: StreamZip[] = []
  private archiveEntries: ArchiveDirectory | null = null
  private retailFallback: RetailVirtualFsLike | null = null
  private initPromise: Promise<void> | null = null
  private disposed = false

  constructor(dataPath: string, options?: { readonly retailFallback?: RetailVirtualFsLike | null }) {
    this.configuredRoot = path.resolve(dataPath)
    this.retailFallback = options?.retailFallback ?? null
  }

  setRetailFallback(fallback: RetailVirtualFsLike | null): void {
    this.retailFallback = fallback
  }

  private realRoot(): string | null {
    if (!fs.existsSync(this.configuredRoot)) return null
    try {
      const stat = fs.statSync(this.configuredRoot)
      if (!stat.isDirectory()) return null
      return fs.realpathSync(this.configuredRoot)
    } catch { return null }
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
    const candidate = virtual ? path.resolve(rootReal, ...virtual.split('/')) : rootReal
    if (!isContained(rootReal, candidate)) return null
    let realCandidate: string
    try { realCandidate = fs.realpathSync(candidate) } catch { return null }
    if (!isContained(rootReal, realCandidate)) return null
    let stat: fs.Stats
    try { stat = fs.statSync(realCandidate) } catch { return null }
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
    this.initPromise = this.openArchives().finally(() => { this.initPromise = null })
    return this.initPromise
  }

  private async openArchives(): Promise<void> {
    const entries: ArchiveDirectory = new Map()
    const opened: StreamZip[] = []
    const archivesDir = this.resolveConfinedDiskPath('archives', 'dir')
    if (!archivesDir) {
      this.archiveEntries = entries
      return
    }
    let names: string[]
    try {
      names = (await fs.promises.readdir(archivesDir, { withFileTypes: true }))
        .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.zip'))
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
        const zipId = opened.length
        const zip = await this.openZip(archiveFile, zipId, entries)
        if (this.disposed) {
          zip.close()
          throw new Error('Asset host disposed during initialization')
        }
        opened.push(zip)
      }
      this.archives = opened
      this.archiveEntries = entries
    } catch (error) {
      for (const zip of opened) { try { zip.close() } catch { /* ignore */ } }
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
    if (this.findInArchives(virtual) !== null) return true
    if (this.retailFallback && virtual) {
      if (this.retailFallback.has(virtual)) return true
      if (this.retailFallback.list(virtual).length > 0) return true
    }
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
      const found = this.findInArchives(virtual)
      if (!found || found instanceof Map) continue
      if (found.entry.size > MAX_READ_BYTES) throw new Error('Archive asset exceeds read bound')
      const archive = this.archives[found.zipId]
      if (!archive) continue
      const bytes = archive.entryDataSync(found.entry)
      return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }
    if (this.retailFallback) {
      for (const virtual of virtuals) {
        if (!this.retailFallback.has(virtual)) continue
        const bytes = await this.retailFallback.readBytes(virtual).catch(() => null)
        if (!bytes) continue
        if (bytes.byteLength > MAX_READ_BYTES) throw new Error('Retail archive asset exceeds read bound')
        return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      }
    }
    return null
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
    const diskDir = this.resolveConfinedDiskPath(virtual, 'dir')
    if (diskDir) {
      let diskEntries: fs.Dirent[]
      try { diskEntries = await fs.promises.readdir(diskDir, { withFileTypes: true }) }
      catch { diskEntries = [] }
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
    if (this.retailFallback) {
      const lowerPrefix = prefix.toLowerCase()
      for (const item of this.retailFallback.list(virtual)) {
        const entry = item.normalizedPath
        const rest = lowerPrefix && entry.startsWith(lowerPrefix) ? entry.slice(lowerPrefix.length) : entry
        if (!rest) continue
        const slash = rest.indexOf('/')
        if (slash === -1) {
          if (!files.has(rest)) files.set(rest, `${prefix}${rest}`)
        } else {
          const dirName = rest.slice(0, slash)
          if (dirName && !dirs.has(dirName)) dirs.set(dirName, `${prefix}${dirName}`)
        }
      }
    }
    const sortEntries = (map: Map<string, string>) =>
      [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, value]) => value)
    return { files: sortEntries(files), dirs: sortEntries(dirs) }
  }

  dispose(): void {
    this.disposed = true
    for (const zip of this.archives) {
      try { zip.close() } catch { /* ignore */ }
    }
    this.archives = []
    this.archiveEntries = null
    this.retailFallback = null
  }
}
