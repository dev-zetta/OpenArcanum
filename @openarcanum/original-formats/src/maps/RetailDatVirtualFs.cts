// SPDX-License-Identifier: GPL-3.0-or-later
import { open, readdir, readFile, realpath, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { inflateSync } from 'node:zlib'
import { parseOriginalDatFooter } from './OriginalDatFooter.cjs'
import {
  ORIGINAL_DAT_DIRECTORY_MAX_BYTES,
  originalDatPath,
  parseOriginalDatDirectory,
  type OriginalDatMember,
} from './OriginalDatDirectory.cjs'

export const RETAIL_DAT_ORDER = Object.freeze([
  'arcanum1.dat',
  'arcanum2.dat',
  'arcanum3.dat',
  'arcanum4.dat',
  'tig.dat',
  'modules/arcanum.dat',
  'modules/arcanum.patch0',
] as const)

export interface RetailVirtualEntry {
  readonly normalizedPath: string
  readonly displayPath: string
  readonly source: 'dat' | 'loose'
  readonly archiveName?: string
  readonly offset?: number
  readonly compressedSize?: number
  readonly uncompressedSize: number
  readonly compressed?: boolean
  readonly diskPath?: string
}

export interface RetailDatFsOptions {
  readonly maxCacheBytes?: number
  readonly maxEntryBytes?: number
}

const DEFAULT_MAX_CACHE_BYTES = 32 * 1024 * 1024
const DEFAULT_MAX_ENTRY_BYTES = 32 * 1024 * 1024

export function normalizeRetailVirtualPath(raw: string): string {
  const cleaned = raw.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/').trim()
  if (!cleaned || cleaned.includes('\0')) throw new Error('Invalid retail virtual path')
  for (const part of cleaned.split('/')) {
    if (!part || part === '.' || part === '..') throw new Error(`Traversal refused in retail virtual path: ${raw}`)
  }
  return cleaned.toLowerCase()
}

/**
 * Read-only streaming virtual filesystem mounting the 6 Arcanum 1.0.7.4 DAT
 * archives + loose directory overlays in original engine precedence order,
 * with a bounded LRU cache so memory stays well within 512 MiB limits.
 */
export class RetailDatVirtualFs {
  readonly sourceRoot: string
  readonly #entries = new Map<string, RetailVirtualEntry>()
  readonly #archivePaths = new Map<string, string>()
  readonly #handles = new Map<string, FileHandle>()
  readonly #cache = new Map<string, Buffer>()
  readonly #maxCacheBytes: number
  readonly #maxEntryBytes: number
  #cacheBytes = 0
  #closed = false

  private constructor(sourceRoot: string, options?: RetailDatFsOptions) {
    this.sourceRoot = sourceRoot
    this.#maxCacheBytes = Math.max(1024 * 1024, options?.maxCacheBytes ?? DEFAULT_MAX_CACHE_BYTES)
    this.#maxEntryBytes = Math.max(1024 * 1024, options?.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES)
  }

  static async open(sourceDirectory: string, options?: RetailDatFsOptions): Promise<RetailDatVirtualFs> {
    const root = await realpath(sourceDirectory)
    const st = await stat(root)
    if (!st.isDirectory()) throw new Error(`Retail source is not a directory: ${sourceDirectory}`)
    const vfs = new RetailDatVirtualFs(root, options)
    await vfs.#indexAll()
    return vfs
  }

  get entryCount(): number {
    return this.#entries.size
  }

  get cacheBytes(): number {
    return this.#cacheBytes
  }

  get archiveNames(): readonly string[] {
    return [...this.#archivePaths.keys()]
  }

  has(virtualPath: string): boolean {
    try {
      return this.#entries.has(normalizeRetailVirtualPath(virtualPath))
    } catch {
      return false
    }
  }

  getEntry(virtualPath: string): RetailVirtualEntry | undefined {
    return this.#entries.get(normalizeRetailVirtualPath(virtualPath))
  }

  list(prefix = ''): readonly RetailVirtualEntry[] {
    const trimmed = prefix.replace(/[\\/]+$/, '')
    const norm = trimmed ? `${normalizeRetailVirtualPath(trimmed)}/` : ''
    const out: RetailVirtualEntry[] = []
    for (const entry of this.#entries.values()) {
      if (!norm || entry.normalizedPath.startsWith(norm)) out.push(entry)
    }
    return out.sort((a, b) => a.normalizedPath.localeCompare(b.normalizedPath))
  }

  async readBytes(virtualPath: string): Promise<Buffer> {
    if (this.#closed) throw new Error('RetailDatVirtualFs is closed')
    const norm = normalizeRetailVirtualPath(virtualPath)
    const cached = this.#cache.get(norm)
    if (cached) {
      // Refresh LRU recency
      this.#cache.delete(norm)
      this.#cache.set(norm, cached)
      return cached
    }
    const entry = this.#entries.get(norm)
    if (!entry) throw Object.assign(new Error(`Retail resource not found: ${virtualPath}`), { code: 'ENOENT' })
    if (entry.uncompressedSize > this.#maxEntryBytes) {
      throw new Error(`Retail resource exceeds maximum entry size (${entry.uncompressedSize} bytes): ${virtualPath}`)
    }

    let bytes: Buffer
    if (entry.source === 'loose' && entry.diskPath) {
      bytes = await readFile(entry.diskPath)
    } else if (
      entry.source === 'dat' &&
      entry.archiveName &&
      entry.offset !== undefined &&
      entry.compressedSize !== undefined
    ) {
      const handle = await this.#openArchiveHandle(entry.archiveName)
      const raw = Buffer.allocUnsafe(entry.compressedSize)
      const readRes = await handle.read(raw, 0, entry.compressedSize, entry.offset)
      if (readRes.bytesRead !== entry.compressedSize) {
        throw new Error(`Short read from ${entry.archiveName} for ${virtualPath}`)
      }
      bytes = entry.compressed ? inflateSync(raw, { maxOutputLength: this.#maxEntryBytes }) : raw
    } else {
      throw new Error(`Malformed retail index entry for ${virtualPath}`)
    }

    this.#putCache(norm, bytes)
    return bytes
  }

  async readText(virtualPath: string): Promise<string> {
    return (await this.readBytes(virtualPath)).toString('latin1')
  }

  #putCache(key: string, value: Buffer): void {
    if (value.byteLength > this.#maxCacheBytes) return
    const existing = this.#cache.get(key)
    if (existing) {
      this.#cacheBytes -= existing.byteLength
      this.#cache.delete(key)
    }
    while (this.#cacheBytes + value.byteLength > this.#maxCacheBytes && this.#cache.size > 0) {
      const oldestKey = this.#cache.keys().next().value as string | undefined
      if (!oldestKey) break
      const oldest = this.#cache.get(oldestKey)!
      this.#cacheBytes -= oldest.byteLength
      this.#cache.delete(oldestKey)
    }
    this.#cache.set(key, value)
    this.#cacheBytes += value.byteLength
  }

  async #openArchiveHandle(archiveName: string): Promise<FileHandle> {
    let handle = this.#handles.get(archiveName)
    if (!handle) {
      const diskPath = this.#archivePaths.get(archiveName)
      if (!diskPath) throw new Error(`Archive not indexed: ${archiveName}`)
      handle = await open(diskPath, 'r')
      this.#handles.set(archiveName, handle)
    }
    return handle
  }

  async #resolveCaseInsensitive(relPath: string): Promise<string | null> {
    let current = this.sourceRoot
    for (const segment of relPath.split('/')) {
      let entries
      try {
        entries = await readdir(current)
      } catch {
        return null
      }
      const match = entries.find(e => e.toLowerCase() === segment.toLowerCase())
      if (!match) return null
      current = path.join(current, match)
    }
    return current
  }

  async #discoverArchiveOrder(): Promise<string[]> {
    const ordered: string[] = ['arcanum1.dat', 'arcanum2.dat', 'arcanum3.dat', 'arcanum4.dat']

    // Discover UAP / community extension DATs (arcanum5.dat, arcanum6.dat, ...) in numeric order
    try {
      const rootEntries = await readdir(this.sourceRoot)
      const extraDats: Array<{ num: number; name: string }> = []
      for (const name of rootEntries) {
        const match = /^arcanum(\d+)\.dat$/i.exec(name)
        if (!match) continue
        const num = Number.parseInt(match[1]!, 10)
        if (Number.isSafeInteger(num) && num >= 5) extraDats.push({ num, name })
      }
      extraDats.sort((a, b) => a.num - b.num || a.name.localeCompare(b.name))
      for (const extra of extraDats) ordered.push(extra.name)
    } catch {
      // Ignore unreadable root (handled during open/stat)
    }

    ordered.push('tig.dat', 'modules/arcanum.dat', 'modules/arcanum.patch0')

    // Discover additional module patches (modules/arcanum.patch1, patch2, ...) in numeric order
    const modulesDir = await this.#resolveCaseInsensitive('modules')
    if (modulesDir) {
      try {
        const modEntries = await readdir(modulesDir)
        const extraPatches: Array<{ num: number; name: string }> = []
        for (const name of modEntries) {
          const match = /^arcanum\.patch(\d+)$/i.exec(name)
          if (!match) continue
          const num = Number.parseInt(match[1]!, 10)
          if (Number.isSafeInteger(num) && num >= 1) extraPatches.push({ num, name })
        }
        extraPatches.sort((a, b) => a.num - b.num || a.name.localeCompare(b.name))
        for (const patch of extraPatches) ordered.push(`modules/${patch.name}`)
      } catch {
        // Ignore unreadable modules directory
      }
    }

    return ordered
  }

  async #indexAll(): Promise<void> {
    // 1. Index pinned retail + discovered UAP/community DAT archives in precedence order (later overrides earlier)
    const archiveOrder = await this.#discoverArchiveOrder()
    for (const relArchive of archiveOrder) {
      const fullPath = await this.#resolveCaseInsensitive(relArchive)
      if (!fullPath) continue
      let fileStat
      try {
        fileStat = await stat(fullPath)
      } catch {
        continue
      }
      if (!fileStat.isFile()) continue
      const displayArchive = path.relative(this.sourceRoot, fullPath).replace(/\\/g, '/')
      this.#archivePaths.set(displayArchive, fullPath)
      const fh = await open(fullPath, 'r')
      try {
        const footerBuf = Buffer.allocUnsafe(24)
        await fh.read(footerBuf, 0, 24, fileStat.size - 24)
        const footer = parseOriginalDatFooter(footerBuf, fileStat.size, displayArchive)
        const dirLen = fileStat.size - footer.directoryTableOffset - (footer.variant === 'DAT1' ? 28 : 12)
        if (dirLen < 8 || dirLen > ORIGINAL_DAT_DIRECTORY_MAX_BYTES) {
          throw new Error(`DAT directory out of bounds in ${displayArchive}`)
        }
        const dirBuf = Buffer.allocUnsafe(dirLen)
        await fh.read(dirBuf, 0, dirLen, footer.directoryTableOffset)
        const members: readonly OriginalDatMember[] = parseOriginalDatDirectory(dirBuf, footer)
        for (const member of members) {
          const displayPath = originalDatPath(member.path)
          let norm: string
          try {
            norm = normalizeRetailVirtualPath(displayPath)
          } catch {
            continue
          }
          this.#entries.set(norm, {
            normalizedPath: norm,
            displayPath,
            source: 'dat',
            archiveName: displayArchive,
            offset: member.dataOffset,
            compressedSize: member.packedByteLength,
            uncompressedSize: member.byteLength,
            compressed: member.storage === 'zlib',
          })
        }
      } finally {
        await fh.close()
      }
    }

    // 2. Index loose override trees (data/, modules/Arcanum/) in original precedence order
    for (const looseSubdir of ['data', 'modules/Arcanum']) {
      const looseRoot = path.join(this.sourceRoot, looseSubdir)
      try {
        const st = await stat(looseRoot)
        if (!st.isDirectory()) continue
      } catch {
        continue
      }
      await this.#walkLoose(looseRoot, '')
    }
  }

  async #walkLoose(dir: string, relPrefix: string): Promise<void> {
    const items = await readdir(dir, { withFileTypes: true })
    for (const item of items) {
      const full = path.join(dir, item.name)
      const rel = relPrefix ? `${relPrefix}/${item.name}` : item.name
      if (item.isDirectory()) {
        await this.#walkLoose(full, rel)
      } else if (item.isFile()) {
        const st = await stat(full)
        let norm: string
        try {
          norm = normalizeRetailVirtualPath(rel)
        } catch {
          continue
        }
        this.#entries.set(norm, {
          normalizedPath: norm,
          displayPath: rel,
          source: 'loose',
          uncompressedSize: st.size,
          diskPath: full,
        })
      }
    }
  }

  async close(): Promise<void> {
    this.#closed = true
    this.#cache.clear()
    this.#cacheBytes = 0
    for (const handle of this.#handles.values()) {
      await handle.close().catch(() => {})
    }
    this.#handles.clear()
  }
}
