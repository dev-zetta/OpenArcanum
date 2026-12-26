// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { canonicalJsonStringify } from '../modules/DatabaseOverrideMerger'
import { writeOamodArchive, type OamodArchiveReceipt, type OamodTextCompression } from '../modules/OamodArchive'
import type { MainAssetHost } from './MainAssetHost'

export type EditorCatalogCategory =
  | 'tiles'
  | 'walls'
  | 'roofs'
  | 'scenery'
  | 'portals'
  | 'containers'
  | 'items'
  | 'critters'
  | 'traps'
  | 'lights'
  | 'scripts'

export interface EditorCatalogEntry {
  readonly id: string
  readonly name: string
  readonly category: EditorCatalogCategory
  readonly subType?: string
  readonly path: string
  readonly prototypeId?: number
  readonly resourcePath?: string
}

export interface EditorWriteJsonResult {
  readonly written: boolean
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}

export interface EditorDeleteResult {
  readonly deleted: boolean
  readonly path: string
}

export interface EditorCreateMapOptions {
  readonly mapId: string
  readonly width: number
  readonly height: number
  readonly baseTile?: {
    readonly resourcePath: string
    readonly name: string
    readonly outdoor?: boolean
  }
}

export interface EditorCreateMapResult {
  readonly mapId: string
  readonly width: number
  readonly height: number
  readonly sectorsWritten: number
  readonly mapJsonPath: string
}

export interface EditorExportOamodResult {
  readonly outPath: string
  readonly entryCount: number
  readonly totalBytes: number
  readonly receipt: OamodArchiveReceipt
}

const FORBIDDEN_TOP_SEGMENTS = new Set(['archives', '.fbcache', '.git', 'node_modules'])
const MAX_MAP_SECTORS = 32

function normalizeRelPath(raw: string): string {
  if (typeof raw !== 'string') throw new Error('Editor path must be a string')
  const trimmed = raw.trim().replaceAll('\\', '/')
  if (!trimmed || trimmed.includes('\0')) throw new Error('Invalid editor path')
  if (trimmed.startsWith('/') || /^[A-Za-z]:/.test(trimmed)) {
    throw new Error('Editor path must be relative to the module root')
  }
  const parts = trimmed.split('/').filter(Boolean)
  if (parts.length === 0) throw new Error('Empty editor path')
  for (const part of parts) {
    if (part === '.' || part === '..') throw new Error(`Path traversal rejected: ${raw}`)
  }
  if (FORBIDDEN_TOP_SEGMENTS.has(parts[0]!.toLowerCase())) {
    throw new Error(`Writes to reserved directory "${parts[0]}" are forbidden`)
  }
  return parts.join('/')
}

function isContained(root: string, candidate: string): boolean {
  const rel = path.relative(root, candidate)
  return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel))
}

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function defaultTileSpec(base?: EditorCreateMapOptions['baseTile']) {
  return {
    type: 'Tile',
    artIdentityVersion: 1,
    resourcePath: base?.resourcePath ?? 'Original/tile/drtBlk8a',
    name: base?.name ?? 'drtBlk8a',
    stage: 'North',
    frame: 0,
    palette: 0,
    variant: 0,
    flipped: false,
    outdoor: base?.outdoor ?? true,
    blocked: false,
  }
}

/**
 * Confined persistence host for OpenArcanum's in-game WorldEd mode.
 * Writes idempotent atomic loose-file overrides inside the module root
 * (never mutating base `.oamod` archives) and exports loose edits into
 * standalone `.oamod` packages via `OamodArchiveWriter`.
 */
export class EditorFileHost {
  private currentRootDir: string
  private readonly assetHost: MainAssetHost | null

  constructor(dataPath: string, assetHost?: MainAssetHost | null) {
    this.currentRootDir = path.resolve(dataPath)
    this.assetHost = assetHost ?? null
  }

  get rootDir(): string {
    return this.currentRootDir
  }

  /** Switches the confined write target to the active writable Studio mod workspace. */
  setTargetRoot(newDataPath: string): void {
    const resolved = path.resolve(newDataPath)
    if (fs.existsSync(resolved) && fs.lstatSync(resolved).isSymbolicLink()) {
      throw new Error(`Refusing symlinked editor target root: ${newDataPath}`)
    }
    this.currentRootDir = resolved
  }

  private resolveConfinedTarget(relPath: string): { normalized: string; absolute: string } {
    const normalized = normalizeRelPath(relPath)
    const absolute = path.resolve(this.rootDir, normalized)
    if (!isContained(this.rootDir, absolute)) {
      throw new Error(`Editor target escapes module root: ${relPath}`)
    }
    // Verify no existing ancestor inside rootDir is a symlink escaping rootDir
    let cursor = path.dirname(absolute)
    const realRoot = fs.existsSync(this.rootDir) ? fs.realpathSync(this.rootDir) : this.rootDir
    while (isContained(this.rootDir, cursor) && cursor !== this.rootDir) {
      if (fs.existsSync(cursor)) {
        const realCursor = fs.realpathSync(cursor)
        if (!isContained(realRoot, realCursor)) {
          throw new Error(`Symlink escape detected in editor target: ${relPath}`)
        }
        break
      }
      cursor = path.dirname(cursor)
    }
    if (fs.existsSync(absolute)) {
      const lstat = fs.lstatSync(absolute)
      if (lstat.isSymbolicLink()) {
        throw new Error(`Refusing to write through symlink: ${relPath}`)
      }
    }
    return { normalized, absolute }
  }

  async readJson<T = unknown>(relPath: string): Promise<T | null> {
    const normalized = normalizeRelPath(relPath)
    if (this.assetHost) {
      const bytes = await this.assetHost.readFile(normalized)
      if (!bytes) return null
      return JSON.parse(Buffer.from(bytes).toString('utf8')) as T
    }
    const { absolute } = this.resolveConfinedTarget(normalized)
    if (!fs.existsSync(absolute)) return null
    const raw = await fs.promises.readFile(absolute, 'utf8')
    return JSON.parse(raw) as T
  }

  async writeJsonAtomic(relPath: string, data: unknown): Promise<EditorWriteJsonResult> {
    const { normalized, absolute } = this.resolveConfinedTarget(relPath)
    const serialized = canonicalJsonStringify(data)
    const bytes = Buffer.from(serialized, 'utf8')
    const digest = sha256Hex(bytes)

    if (fs.existsSync(absolute)) {
      const existing = await fs.promises.readFile(absolute)
      if (existing.length === bytes.length && sha256Hex(existing) === digest) {
        return { written: false, path: normalized, bytes: bytes.length, sha256: digest }
      }
    }

    await fs.promises.mkdir(path.dirname(absolute), { recursive: true })
    const tmpPath = `${absolute}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`
    try {
      await fs.promises.writeFile(tmpPath, bytes)
      await fs.promises.rename(tmpPath, absolute)
    } catch (err) {
      await fs.promises.rm(tmpPath, { force: true }).catch(() => {})
      throw err
    }

    this.assetHost?.invalidateLooseCache()
    return { written: true, path: normalized, bytes: bytes.length, sha256: digest }
  }

  async readText(relPath: string): Promise<string | null> {
    const normalized = normalizeRelPath(relPath)
    if (this.assetHost) {
      const bytes = await this.assetHost.readFile(normalized)
      if (!bytes) return null
      return Buffer.from(bytes).toString('utf8')
    }
    const { absolute } = this.resolveConfinedTarget(normalized)
    if (!fs.existsSync(absolute)) return null
    return fs.promises.readFile(absolute, 'utf8')
  }

  async writeTextAtomic(relPath: string, content: string): Promise<EditorWriteJsonResult> {
    const { normalized, absolute } = this.resolveConfinedTarget(relPath)
    const normalizedText = content.endsWith('\n') ? content : `${content}\n`
    const bytes = Buffer.from(normalizedText, 'utf8')
    const digest = sha256Hex(bytes)

    if (fs.existsSync(absolute)) {
      const existing = await fs.promises.readFile(absolute)
      if (existing.length === bytes.length && sha256Hex(existing) === digest) {
        return { written: false, path: normalized, bytes: bytes.length, sha256: digest }
      }
    }

    await fs.promises.mkdir(path.dirname(absolute), { recursive: true })
    const tmpPath = `${absolute}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`
    try {
      await fs.promises.writeFile(tmpPath, bytes)
      await fs.promises.rename(tmpPath, absolute)
    } catch (err) {
      await fs.promises.rm(tmpPath, { force: true }).catch(() => {})
      throw err
    }

    this.assetHost?.invalidateLooseCache()
    return { written: true, path: normalized, bytes: bytes.length, sha256: digest }
  }

  /**
   * Deletes a loose mod entity file if present in the active mod workspace, and
   * optionally records a `_deletions.json` tombstone so a stock archive entity
   * stays hidden non-destructively without mutating `arcanum-maps.oamod`.
   */
  async deleteSectorEntity(relPath: string, recordTombstone = true): Promise<EditorDeleteResult> {
    const del = await this.deleteLooseFile(relPath)
    if (recordTombstone) {
      const m = del.path.match(/^([^/]+\/Sector\/\d+\/\d+)\/([^/]+\/[^/]+\.json)$/i)
      if (m && m[1] && m[2]) {
        const tombPath = `${m[1]}/_deletions.json`
        const { absolute } = this.resolveConfinedTarget(tombPath)
        let existingList: string[] = []
        if (fs.existsSync(absolute)) {
          try {
            const parsed = JSON.parse(await fs.promises.readFile(absolute, 'utf8')) as { deleted?: unknown[] }
            if (Array.isArray(parsed.deleted)) {
              existingList = parsed.deleted.filter((x): x is string => typeof x === 'string')
            }
          } catch {
            existingList = []
          }
        }
        if (!existingList.includes(m[2])) {
          const next = [...new Set([...existingList, m[2]])].sort()
          await this.writeJsonAtomic(tombPath, { deleted: next })
        }
      }
    }
    return del
  }

  async deleteLooseFile(relPath: string): Promise<EditorDeleteResult> {
    const { normalized, absolute } = this.resolveConfinedTarget(relPath)
    if (!fs.existsSync(absolute)) {
      return { deleted: false, path: normalized }
    }
    const stat = await fs.promises.lstat(absolute)
    if (!stat.isFile()) {
      throw new Error(`Refusing to delete non-file path: ${normalized}`)
    }
    await fs.promises.unlink(absolute)
    this.assetHost?.invalidateLooseCache()
    return { deleted: true, path: normalized }
  }

  async listMaps(): Promise<readonly string[]> {
    const maps = new Set<string>()
    const manifest = await this.readJson<{ maps?: unknown[] }>('module.json').catch(() => null)
    if (manifest && Array.isArray(manifest.maps)) {
      for (const entry of manifest.maps) {
        if (typeof entry === 'string' && entry.trim()) maps.add(entry.trim())
      }
    }
    if (fs.existsSync(this.rootDir)) {
      const entries = await fs.promises.readdir(this.rootDir, { withFileTypes: true })
      for (const ent of entries) {
        if (!ent.isDirectory() || FORBIDDEN_TOP_SEGMENTS.has(ent.name.toLowerCase())) continue
        if (fs.existsSync(path.join(this.rootDir, ent.name, 'Map.json'))) {
          maps.add(ent.name)
        }
      }
    }
    return [...maps].sort((a, b) => a.localeCompare(b))
  }

  async createMap(options: EditorCreateMapOptions): Promise<EditorCreateMapResult> {
    const mapId = options.mapId.trim()
    if (!mapId || !/^[A-Za-z0-9 _.-]+$/.test(mapId) || mapId === '.' || mapId === '..') {
      throw new Error(`Invalid map name: "${options.mapId}"`)
    }
    const width = Math.floor(options.width)
    const height = Math.floor(options.height)
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 1 ||
      height < 1 ||
      width > MAX_MAP_SECTORS ||
      height > MAX_MAP_SECTORS
    ) {
      throw new Error(`Map dimensions must be between 1x1 and ${MAX_MAP_SECTORS}x${MAX_MAP_SECTORS} sectors`)
    }

    const startX = Math.floor((width * 64) / 2)
    const startY = Math.floor((height * 64) / 2)
    const mapDoc = {
      width,
      height,
      startLocation: [startX, startY],
      loadedSectorRegion: { x: 0, y: 0, width, height },
      nonSpatialEntities: [],
    }
    const mapJsonPath = `${mapId}/Map.json`
    await this.writeJsonAtomic(mapJsonPath, mapDoc)

    const tile = defaultTileSpec(options.baseTile)
    const emptyRoofs = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null))
    const tileGrid = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({ ...tile })))
    const sectorDoc = { tiles: tileGrid, roofs: emptyRoofs, lights: [] }

    let sectorsWritten = 0
    for (let sx = 0; sx < width; sx++) {
      for (let sy = 0; sy < height; sy++) {
        await this.writeJsonAtomic(`${mapId}/Sector/${sx}/${sy}/Sector.json`, sectorDoc)
        sectorsWritten++
      }
    }

    const manifest = (await this.readJson<Record<string, unknown>>('module.json').catch(() => null)) ?? {
      format: 'openarcanum-module',
      version: 1,
      id: 'openarcanum:custom',
      name: 'OpenArcanum Custom Module',
      semver: '0.1.0',
      maps: [],
    }
    const existingMaps = Array.isArray(manifest.maps)
      ? manifest.maps.filter((m): m is string => typeof m === 'string')
      : []
    if (!existingMaps.includes(mapId)) {
      manifest.maps = [...existingMaps, mapId]
      await this.writeJsonAtomic('module.json', manifest)
    }

    return { mapId, width, height, sectorsWritten, mapJsonPath }
  }

  async listCatalog(category: EditorCatalogCategory, query = '', limit = 200): Promise<readonly EditorCatalogEntry[]> {
    const q = query.trim().toLowerCase()
    const cap = Math.max(1, Math.min(limit, 1000))
    const results: EditorCatalogEntry[] = []

    const pushIfMatches = (entry: EditorCatalogEntry) => {
      if (results.length >= cap) return
      if (
        !q ||
        entry.name.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        (entry.subType && entry.subType.toLowerCase().includes(q)) ||
        (entry.resourcePath && entry.resourcePath.toLowerCase().includes(q))
      ) {
        results.push(entry)
      }
    }

    const search = async (prefix: string, ext: string): Promise<readonly string[]> => {
      if (this.assetHost) {
        return this.assetHost.searchAssets(prefix, { extension: ext, limit: cap * 4 })
      }
      const absPrefix = path.join(this.rootDir, prefix)
      if (!fs.existsSync(absPrefix)) return []
      const out: string[] = []
      const walk = (dir: string) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name)
          if (ent.isDirectory()) walk(full)
          else if (!ext || ent.name.toLowerCase().endsWith(ext.toLowerCase())) {
            out.push(path.relative(this.rootDir, full).replaceAll('\\', '/'))
          }
        }
      }
      walk(absPrefix)
      return out
    }

    const protoTypes: Record<string, readonly string[]> = {
      walls: ['Wall'],
      scenery: ['Scenery'],
      portals: ['Portal'],
      containers: ['Container'],
      critters: ['Npc'],
      traps: ['Trap'],
      items: ['Weapon', 'Armor', 'Ammo', 'Food', 'Gold', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'],
    }

    if (category in protoTypes) {
      for (const subType of protoTypes[category]!) {
        const files = await search(`Prototypes/${subType}/`, '.json')
        for (const file of files) {
          const base = path.posix.basename(file, '.json')
          const protoId = Number.parseInt(base, 10)
          pushIfMatches({
            id: `${subType}:${base}`,
            name: `${subType} #${base}`,
            category,
            subType,
            path: file,
            prototypeId: Number.isFinite(protoId) ? protoId : undefined,
          })
          if (results.length >= cap) break
        }
        if (results.length >= cap) break
      }
      return results
    }

    if (category === 'tiles' || category === 'roofs' || category === 'lights') {
      const folder = category === 'tiles' ? 'tile' : category === 'roofs' ? 'roof' : 'light'
      const files = await search(`Gfx/2D/Original/${folder}/`, '.json')
      const seen = new Set<string>()
      for (const file of files) {
        // e.g. Gfx/2D/Original/tile/bg1bg21a/Meta.json -> Original/tile/bg1bg21a
        const match = file.match(new RegExp(`^Gfx/2D/(Original/${folder}/([^/]+))/`, 'i'))
        if (!match) continue
        const resourcePath = match[1]!
        const name = match[2]!
        if (seen.has(resourcePath.toLowerCase())) continue
        seen.add(resourcePath.toLowerCase())
        pushIfMatches({
          id: resourcePath,
          name,
          category,
          path: file,
          resourcePath,
        })
        if (results.length >= cap) break
      }
      return results
    }

    if (category === 'scripts') {
      const files = await search('scripts/src/', '.ts')
      for (const file of files) {
        const base = path.posix.basename(file, '.ts')
        pushIfMatches({
          id: base,
          name: base,
          category: 'scripts',
          path: file,
        })
        if (results.length >= cap) break
      }
      return results
    }

    return results
  }

  async exportOamod(
    outFileName: string,
    options?: { readonly compression?: OamodTextCompression },
  ): Promise<EditorExportOamodResult> {
    const cleanName = outFileName.trim().replace(/\.oamod$/i, '')
    if (!cleanName || !/^[A-Za-z0-9._-]+$/.test(cleanName)) {
      throw new Error(`Invalid .oamod filename: "${outFileName}"`)
    }
    const exportsDir = path.join(this.rootDir, 'exports')
    await fs.promises.mkdir(exportsDir, { recursive: true })
    const outPath = path.join(exportsDir, `${cleanName}.oamod`)
    if (!isContained(this.rootDir, outPath)) {
      throw new Error('Export path escapes module root')
    }

    const entries: Array<{ path: string; data: Uint8Array }> = []
    const walk = async (dir: string) => {
      const items = await fs.promises.readdir(dir, { withFileTypes: true })
      for (const item of items) {
        const abs = path.join(dir, item.name)
        const rel = path.relative(this.rootDir, abs).replaceAll('\\', '/')
        const top = rel.split('/')[0]?.toLowerCase() ?? ''
        if (FORBIDDEN_TOP_SEGMENTS.has(top) || top === 'exports') continue
        if (item.isSymbolicLink()) continue
        if (item.isDirectory()) {
          await walk(abs)
        } else if (item.isFile() && !item.name.includes('.tmp.')) {
          const data = await fs.promises.readFile(abs)
          entries.push({ path: rel, data })
        }
      }
    }
    await walk(this.rootDir)

    const receipt = await writeOamodArchive(outPath, entries, {
      defaultTextCompression: options?.compression ?? 'zstd',
    })
    return {
      outPath,
      entryCount: receipt.entryCount,
      totalBytes: receipt.byteLength,
      receipt,
    }
  }
}
