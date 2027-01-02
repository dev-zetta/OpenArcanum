// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { canonicalJsonStringify } from '../modules/DatabaseOverrideMerger'
import {
  buildSafeSpriteThumbnailUrl,
  humanizeArcanumLightName,
  humanizeArcanumRoofName,
  humanizeArcanumTileName,
  humanizeFallbackResourceName,
  isSafeCatalogResourcePath,
  resolveCritterFallbackThumbnail,
} from '../editor/EditorCatalogHumanizer'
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
  readonly code?: string
  readonly subtitle?: string
  readonly biome?: string
  readonly category: EditorCatalogCategory
  readonly subType?: string
  readonly path: string
  readonly prototypeId?: number
  readonly resourcePath?: string
  readonly thumbnailUrl?: string
  readonly thumbnailViewBox?: string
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
  private descriptionCachePromise: Promise<ReadonlyMap<string, string>> | null = null
  private readonly protoIndexCache = new Map<string, Promise<readonly EditorCatalogEntry[]>>()
  private readonly tileRoofLightCache = new Map<EditorCatalogCategory, Promise<readonly EditorCatalogEntry[]>>()
  private readonly stageViewBoxCache = new Map<string, string | null>()

  constructor(dataPath: string, assetHost?: MainAssetHost | null) {
    this.currentRootDir = path.resolve(dataPath)
    this.assetHost = assetHost ?? null
  }

  invalidateCatalogCache(): void {
    this.descriptionCachePromise = null
    this.protoIndexCache.clear()
    this.tileRoofLightCache.clear()
    this.stageViewBoxCache.clear()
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
    this.invalidateCatalogCache()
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
      if (bytes) {
        return JSON.parse(Buffer.from(bytes).toString('utf8')) as T
      }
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
    if (/^(Prototypes|db-overrides|Gfx|rules)\//i.test(normalized)) {
      this.invalidateCatalogCache()
    }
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
    if (/^(Prototypes|db-overrides|Gfx|rules)\//i.test(normalized)) {
      this.invalidateCatalogCache()
    }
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
    this.invalidateCatalogCache()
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

  private getDescriptionTable(): Promise<ReadonlyMap<string, string>> {
    if (this.descriptionCachePromise) return this.descriptionCachePromise
    this.descriptionCachePromise = (async () => {
      const map = new Map<string, string>([
        ['15220', 'Reaper Arachnid Mk.II'],
        ['15221', 'Dreadnought Automaton Mk.II'],
        ['28490', 'Reaper Arachnid Mk.II'],
        ['28491', 'Dreadnought Automaton Mk.II'],
      ])
      try {
        const raw = await this.readJson<Record<string, unknown>>('rules/Description.json')
        if (raw && typeof raw === 'object') {
          const entries =
            raw.entries && typeof raw.entries === 'object' && !Array.isArray(raw.entries)
              ? (raw.entries as Record<string, unknown>)
              : raw
          for (const [k, v] of Object.entries(entries)) {
            if (typeof v === 'string' && v.trim()) {
              map.set(k, v.trim())
            } else if (v && typeof v === 'object' && typeof (v as { text?: unknown }).text === 'string') {
              const txt = ((v as { text: string }).text ?? '').trim()
              if (txt) map.set(k, txt)
            }
          }
        }
      } catch {
        /* optional in minimal unit fixtures without rules/Description.json */
      }
      return map
    })()
    return this.descriptionCachePromise
  }

  private async searchCatalogFiles(prefix: string, ext: string, maxSearch = 8000): Promise<readonly string[]> {
    const merged = new Map<string, string>()
    if (this.assetHost) {
      const fromHost = await this.assetHost.searchAssets(prefix, { extension: ext, limit: maxSearch })
      for (const p of fromHost) {
        merged.set(p.toLowerCase(), p)
      }
    }
    const absPrefix = path.join(this.rootDir, prefix)
    if (fs.existsSync(absPrefix)) {
      const walk = async (dir: string): Promise<void> => {
        const entries = await fs.promises.readdir(dir, { withFileTypes: true })
        for (const ent of entries) {
          if (merged.size >= maxSearch) return
          if (ent.isSymbolicLink()) continue
          const full = path.join(dir, ent.name)
          if (ent.isDirectory()) {
            await walk(full)
          } else if (ent.isFile() && (!ext || ent.name.toLowerCase().endsWith(ext.toLowerCase()))) {
            const rel = path.relative(this.rootDir, full).replaceAll('\\', '/')
            merged.set(rel.toLowerCase(), rel)
          }
        }
      }
      await walk(absPrefix)
    }
    return [...merged.values()]
  }

  private cacheStageViewBox(key: string, value: string | null): void {
    if (!this.stageViewBoxCache.has(key) && this.stageViewBoxCache.size >= 2048) {
      const oldest = this.stageViewBoxCache.keys().next().value
      if (oldest !== undefined) this.stageViewBoxCache.delete(oldest)
    }
    this.stageViewBoxCache.set(key, value)
  }

  private async resolveStageViewBox(stageRelPath: string, preferRoofCenter = false): Promise<string | undefined> {
    const cacheKey = `${stageRelPath}|${preferRoofCenter ? '8' : '0'}`
    if (this.stageViewBoxCache.has(cacheKey)) {
      return this.stageViewBoxCache.get(cacheKey) ?? undefined
    }
    try {
      const stageDoc = await this.readJson<{
        frames?: Record<string, { frame?: { x?: number; y?: number; w?: number; h?: number } }>
        meta?: { size?: { w?: number; h?: number } }
      }>(stageRelPath)
      const framesObj = stageDoc?.frames
      const sheetW = Number(stageDoc?.meta?.size?.w ?? 0)
      const sheetH = Number(stageDoc?.meta?.size?.h ?? 0)
      if (framesObj && Number.isInteger(sheetW) && Number.isInteger(sheetH) && sheetW > 0 && sheetH > 0) {
        const keys = Object.keys(framesObj)
        const targetKey =
          (preferRoofCenter ? keys.find(k => k.endsWith('/8')) : undefined) ??
          keys.find(k => k.endsWith('/0')) ??
          keys[0]
        const rect = targetKey ? framesObj[targetKey]?.frame : undefined
        const fx = Number(rect?.x ?? -1)
        const fy = Number(rect?.y ?? -1)
        const fw = Number(rect?.w ?? 0)
        const fh = Number(rect?.h ?? 0)
        if (
          Number.isInteger(fx) &&
          Number.isInteger(fy) &&
          Number.isInteger(fw) &&
          Number.isInteger(fh) &&
          fx >= 0 &&
          fy >= 0 &&
          fw >= 1 &&
          fh >= 1 &&
          fx + fw <= sheetW &&
          fy + fh <= sheetH &&
          (sheetW > fw * 1.25 || sheetH > fh * 1.25)
        ) {
          const box = `xywh(${fx}px ${fy}px ${fw}px ${fh}px)`
          this.cacheStageViewBox(cacheKey, box)
          return box
        }
      }
    } catch {
      /* single-frame or missing Stage.json renders full Sprite.png */
    }
    this.cacheStageViewBox(cacheKey, null)
    return undefined
  }

  private async attachStageViewBoxes(entries: readonly EditorCatalogEntry[]): Promise<readonly EditorCatalogEntry[]> {
    const out: EditorCatalogEntry[] = new Array(entries.length)
    const batchSize = 24
    for (let start = 0; start < entries.length; start += batchSize) {
      const slice = entries.slice(start, start + batchSize)
      const resolved = await Promise.all(
        slice.map(async entry => {
          if (!entry.thumbnailUrl || entry.thumbnailViewBox || !entry.thumbnailUrl.endsWith('/Sprite.png')) {
            return entry
          }
          const stageRelPath = entry.thumbnailUrl.replace(/^asset:\/\//i, '').replace(/\/Sprite\.png$/i, '/Stage.json')
          const box = await this.resolveStageViewBox(stageRelPath, entry.category === 'roofs')
          return box ? { ...entry, thumbnailViewBox: box } : entry
        }),
      )
      for (let j = 0; j < resolved.length; j++) {
        out[start + j] = resolved[j]!
      }
    }
    return out
  }

  private getIndexedPrototypesForSubType(
    category: EditorCatalogCategory,
    subType: string,
  ): Promise<readonly EditorCatalogEntry[]> {
    const cacheKey = `${category}:${subType}`
    const cached = this.protoIndexCache.get(cacheKey)
    if (cached) return cached

    const buildPromise = (async (): Promise<readonly EditorCatalogEntry[]> => {
      const descriptions = await this.getDescriptionTable()
      const files = await this.searchCatalogFiles(`Prototypes/${subType}/`, '.json', 6000)
      const built: EditorCatalogEntry[] = []

      for (const file of files) {
        const base = path.posix.basename(file, '.json')
        const protoId = Number.parseInt(base, 10)
        const numericId = Number.isFinite(protoId) ? protoId : undefined
        let displayName = ''
        let resourcePath: string | undefined
        let thumbnailUrl: string | undefined
        let subtitle = `${subType} #${base}`

        try {
          const doc = await this.readJson<Record<string, unknown>>(file)
          if (doc && typeof doc === 'object') {
            const baseComp = doc.Base as { descIndex?: number; nameIndex?: number } | undefined
            if (typeof baseComp?.descIndex === 'number') {
              displayName = descriptions.get(String(baseComp.descIndex)) ?? ''
            }
            if (!displayName && typeof baseComp?.nameIndex === 'number') {
              displayName = descriptions.get(String(baseComp.nameIndex)) ?? ''
            }
            const visClasses = (doc.Visual as { classes?: Record<string, unknown> } | undefined)?.classes
            const curClass = (visClasses?.current ?? visClasses?.normal) as
              | {
                  type?: string
                  name?: string
                  armor?: string
                  shield?: string
                  weapon?: string
                  animation?: string
                  resourcePath?: string
                  race?: string
                  gender?: string
                }
              | undefined
            if (isSafeCatalogResourcePath(curClass?.resourcePath)) {
              resourcePath = curClass.resourcePath.trim()
              thumbnailUrl = buildSafeSpriteThumbnailUrl(resourcePath)
            } else if (subType === 'Npc') {
              const stats = (doc.Critter as { stats?: { race?: string; gender?: string; level?: number } } | undefined)
                ?.stats
              const monsterName =
                curClass?.type === 'Monster' &&
                typeof curClass.name === 'string' &&
                /^[A-Za-z0-9_-]+$/.test(curClass.name)
                  ? curClass.name
                  : null
              if (monsterName) {
                const mArm = typeof curClass?.armor === 'string' && /^[A-Za-z0-9_-]+$/.test(curClass.armor) ? curClass.armor : 'Underwear'
                const mShd = typeof curClass?.shield === 'string' && /^[A-Za-z0-9_-]+$/.test(curClass.shield) ? curClass.shield : 'None'
                const mWep = typeof curClass?.weapon === 'string' && /^[A-Za-z0-9_-]+$/.test(curClass.weapon) ? curClass.weapon : 'Unarmed'
                resourcePath = `Monster/${monsterName}/${mArm}/${mShd}/${mWep}/Stand`
                if (/Mk2$/i.test(monsterName)) {
                  thumbnailUrl = `asset://Gfx/2D/Monster/${monsterName}/${mArm}/${mShd}/${mWep}/Stand/0/SouthEast/Sprite.png`
                  subtitle = `Mechanical Construct${stats?.level ? ` · Lv${stats.level}` : ''} · #${base}`
                } else {
                  const race = curClass?.race ?? stats?.race
                  const gender = curClass?.gender ?? stats?.gender
                  thumbnailUrl = resolveCritterFallbackThumbnail(race, gender)
                  if (race) {
                    subtitle = `${race}${gender ? ` ${gender}` : ''}${stats?.level ? ` · Lv${stats.level}` : ''} · #${base}`
                  }
                }
              } else {
                const race = curClass?.race ?? stats?.race
                const gender = curClass?.gender ?? stats?.gender
                thumbnailUrl = resolveCritterFallbackThumbnail(race, gender)
                if (race) {
                  subtitle = `${race}${gender ? ` ${gender}` : ''}${stats?.level ? ` · Lv${stats.level}` : ''} · #${base}`
                }
              }
            }
          }
        } catch {
          /* retain clean fallback title if a prototype JSON is malformed */
        }

        const fallbackTitle = humanizeFallbackResourceName(resourcePath, subType, numericId)
        const finalName =
          displayName && displayName.toLowerCase() !== subType.toLowerCase() ? displayName : fallbackTitle

        built.push({
          id: `${subType}:${base}`,
          name: finalName,
          code: `#${base}`,
          subtitle,
          category,
          subType,
          path: file,
          prototypeId: numericId,
          ...(resourcePath ? { resourcePath } : {}),
          ...(thumbnailUrl ? { thumbnailUrl } : {}),
        })
      }

      built.sort((a, b) => a.name.localeCompare(b.name) || (a.prototypeId ?? 0) - (b.prototypeId ?? 0))
      return built
    })()

    const tracked = buildPromise.catch(err => {
      this.protoIndexCache.delete(cacheKey)
      throw err
    })
    this.protoIndexCache.set(cacheKey, tracked)
    return tracked
  }

  private getIndexedVisualFolderCatalog(
    category: 'tiles' | 'roofs' | 'lights',
  ): Promise<readonly EditorCatalogEntry[]> {
    const cached = this.tileRoofLightCache.get(category)
    if (cached) return cached

    const buildPromise = (async (): Promise<readonly EditorCatalogEntry[]> => {
      const stockItems: EditorCatalogEntry[] = []
      const customItems: EditorCatalogEntry[] = []
      const seen = new Set<string>()

      const folders: ReadonlyArray<{ readonly folder: string; readonly isFacade?: boolean }> =
        category === 'tiles'
          ? [{ folder: 'tile' }, { folder: 'facade', isFacade: true }]
          : category === 'roofs'
            ? [{ folder: 'roof' }]
            : [{ folder: 'light' }]

      for (const spec of folders) {
        const files = await this.searchCatalogFiles(`Gfx/2D/Original/${spec.folder}/`, '.json', 12000)
        const pattern = new RegExp(`^Gfx/2D/(Original/${spec.folder}/([^/]+))/`, 'i')
        for (const file of files) {
          const match = file.match(pattern)
          if (!match) continue
          const resourcePath = match[1]!
          const rawCode = match[2]!
          if (!isSafeCatalogResourcePath(resourcePath)) continue
          const lower = resourcePath.toLowerCase()
          if (seen.has(lower)) continue
          seen.add(lower)

          const humanized =
            category === 'tiles'
              ? humanizeArcanumTileName(rawCode, spec.isFacade === true)
              : category === 'roofs'
                ? humanizeArcanumRoofName(rawCode)
                : humanizeArcanumLightName(rawCode)

          stockItems.push({
            id: resourcePath,
            name: humanized.title,
            code: humanized.code,
            subtitle: humanized.subtitle,
            ...(humanized.biome ? { biome: humanized.biome } : {}),
            category,
            ...(spec.isFacade ? { subType: 'Facade' } : {}),
            path: file,
            resourcePath,
            thumbnailUrl: buildSafeSpriteThumbnailUrl(resourcePath),
          })
        }
      }

      for (const spec of folders) {
        const customFiles = await this.searchCatalogFiles(`Gfx/2D/Custom/${spec.folder}/`, '.json', 1000)
        const customPattern = new RegExp(`^Gfx/2D/(Custom/${spec.folder}/([^/]+))/`, 'i')
        for (const file of customFiles) {
          const match = file.match(customPattern)
          if (!match) continue
          const resourcePath = match[1]!
          const rawCode = match[2]!
          if (!isSafeCatalogResourcePath(resourcePath)) continue
          const lower = resourcePath.toLowerCase()
          if (seen.has(lower)) continue
          seen.add(lower)
          customItems.push({
            id: resourcePath,
            name: `${humanizeFallbackResourceName(resourcePath, spec.folder)} (Mod)`,
            code: rawCode,
            subtitle: `Custom Mod · ${rawCode}`,
            ...(category === 'tiles' ? { biome: spec.isFacade ? 'facade' : 'stone' } : {}),
            category,
            path: file,
            resourcePath,
            thumbnailUrl: buildSafeSpriteThumbnailUrl(resourcePath),
          })
        }
      }

      customItems.sort((a, b) => a.name.localeCompare(b.name) || (a.code ?? '').localeCompare(b.code ?? ''))
      stockItems.sort((a, b) => a.name.localeCompare(b.name) || (a.code ?? '').localeCompare(b.code ?? ''))
      return [...customItems, ...stockItems]
    })()

    const tracked = buildPromise.catch(err => {
      this.tileRoofLightCache.delete(category)
      throw err
    })
    this.tileRoofLightCache.set(category, tracked)
    return tracked
  }

  async listCatalog(category: EditorCatalogCategory, query = '', limit = 200): Promise<readonly EditorCatalogEntry[]> {
    const q = query.trim().toLowerCase()
    const rawTokens = q ? q.split(/\s+/).filter(Boolean) : []
    let requiredBiome: string | null = null
    let requiredSubType: string | null = null
    const tokens: string[] = []
    for (const tok of rawTokens) {
      if (tok.startsWith('biome:') && tok.length > 6) {
        requiredBiome = tok.slice(6)
      } else if (tok.startsWith('subtype:') && tok.length > 8) {
        requiredSubType = tok.slice(8)
      } else {
        tokens.push(tok)
      }
    }
    const cap = Math.max(1, Math.min(limit, 1000))
    const results: EditorCatalogEntry[] = []

    const matchesQuery = (entry: EditorCatalogEntry): boolean => {
      if (requiredBiome !== null && (entry.biome ?? '').toLowerCase() !== requiredBiome) return false
      if (requiredSubType !== null && (entry.subType ?? '').toLowerCase() !== requiredSubType) return false
      if (tokens.length === 0) return true
      const hay = [
        entry.name,
        entry.code ?? '',
        entry.subtitle ?? '',
        entry.biome ?? '',
        entry.id,
        entry.subType ?? '',
        entry.resourcePath ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return tokens.every(tok => hay.includes(tok))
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
        const indexed = await this.getIndexedPrototypesForSubType(category, subType)
        for (const entry of indexed) {
          if (matchesQuery(entry)) {
            results.push(entry)
            if (results.length >= cap) break
          }
        }
        if (results.length >= cap) break
      }
      return this.attachStageViewBoxes(results)
    }

    if (category === 'tiles' || category === 'roofs' || category === 'lights') {
      const indexed = await this.getIndexedVisualFolderCatalog(category)
      for (const entry of indexed) {
        if (matchesQuery(entry)) {
          results.push(entry)
          if (results.length >= cap) break
        }
      }
      return this.attachStageViewBoxes(results)
    }

    if (category === 'scripts') {
      const files = await this.searchCatalogFiles('scripts/src/', '.ts', cap * 6)
      for (const file of files) {
        const base = path.posix.basename(file, '.ts')
        const entry: EditorCatalogEntry = {
          id: base,
          name: base,
          code: `${base}.ts`,
          subtitle: 'TypeScript Trigger Script',
          category: 'scripts',
          path: file,
        }
        if (matchesQuery(entry)) {
          results.push(entry)
          if (results.length >= cap) break
        }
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
