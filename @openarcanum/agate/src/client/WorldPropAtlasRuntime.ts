// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Unified Static World Prop & Roof Texture Mega-Atlas Runtime Loader (`openarcanum-world-atlas-v1`).
 *
 * Eliminates thousands of individual `Meta.json` + `findDirs` + `Stage.json` + `Sprite.png` reads
 * and `1,000+` fragmented `GPUTexture`s across `Wall`, `Scenery`, `Roof`, `Portal`, `Item`, and
 * `Container` entities by:
 *  1. Resolving static world clips in `O(1)` from a single cached `Gfx/WorldAtlas/Index.json`.
 *  2. Lazily uploading only the `<= 2048x2048` shared `PIXI.ImageSource` atlas pages referenced
 *     by the active map, enabling 16-way PixiJS v8 multi-texture draw-call batching across
 *     depth-sorted walls, props, doors, items, containers, and roofs.
 *  3. Preserving 100% of original Troika `.art` metadata validation (`sourceFlags`, `stageCount`,
 *     `paletteSlots`, `paletteFallback`, `rawId` rotation/mirror hotspot offsets, `AlphaHitArea`
 *     pixel hit-testing, and `NativeWallOcclusion` / `NativeRoofOcclusion` / `NativeWading` filters)
 *     plus live WorldEd Studio mod override invalidation.
 */
import type * as Pixi from 'pixi.js'
import type AssetLoader from '../shared/assets/AssetLoader'
import { assertConstructedAssetLoader } from '../shared/assets/AssetLoader'
import type { VisualClass } from '../shared/entity/components/Visual'
import type { FrameData, SpritesheetData } from './isometric/GeometryTypes'
import Spritesheet from './isometric/Spritesheet'
import PIXI from './libs/PIXI'

export interface WorldAtlasPageMeta {
  readonly file: string
  readonly category: string
  readonly width: number
  readonly height: number
}

export interface WorldAtlasClipEntry {
  readonly fps: number
  readonly triggerFrame?: number
  readonly animated: boolean
  readonly sourceFlags?: number
  readonly stageCount?: 1 | 8
  readonly paletteSlots?: readonly number[]
  readonly paletteFallback?: 'zero'
  readonly variants: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>
}

export interface WorldAtlasIndexManifest {
  readonly format: 'openarcanum-world-atlas-index'
  readonly version: 1
  readonly pages: readonly WorldAtlasPageMeta[]
  readonly clips: Readonly<Record<string, WorldAtlasClipEntry>>
}

export interface LoadedWorldAtlasClip {
  readonly resolvedPath: string
  readonly variant: number
  readonly singleSourceRotation: boolean
  readonly metadata: {
    readonly frameRate: number
    readonly triggerFrame?: number
    readonly animated: boolean
    readonly imageExtension: 'png'
    readonly paletteSlots?: readonly number[]
    readonly stageCount?: 1 | 8
    readonly sourceFlags?: number
    readonly paletteFallback?: 'zero'
  }
  readonly stages: Record<string, { name: string; spritesheet: Spritesheet }>
}

interface ParsedWorldAtlasIndex {
  readonly manifest: WorldAtlasIndexManifest
  readonly canonicalByLower: ReadonlyMap<string, string>
}

interface LoaderWorldAtlasState {
  indexPromise: Promise<ParsedWorldAtlasIndex | null> | null
  readonly pageSources: Map<number, Pixi.TextureSource>
  readonly pageTextureSources: Map<number, Promise<Pixi.TextureSource>>
  readonly clipStagesCache: Map<string, LoadedWorldAtlasClip>
}

const loaderStates = new WeakMap<AssetLoader, LoaderWorldAtlasState>()
const activeLoaderRefs = new Set<WeakRef<AssetLoader>>()
const modOverriddenWorldPropPaths = new Set<string>()

function normalizeWorldPropPath(resourcePath: string): string {
  return resourcePath.trim().replaceAll('\\', '/').replace(/^\/+/, '').toLowerCase()
}

function purgeLoadedClipFromCaches(loader: AssetLoader | undefined, clip: LoadedWorldAtlasClip): void {
  for (const stage of Object.values(clip.stages)) {
    for (const [frameKey, tex] of Object.entries(stage.spritesheet.textures)) {
      if (PIXI.Cache.has(frameKey)) {
        PIXI.Cache.remove(frameKey)
      }
      if (!tex.destroyed) tex.destroy(false)
    }
  }
  if (loader?.loadedAssets instanceof Map) {
    const prefix = `${normalizeWorldPropPath(clip.resolvedPath)}/`
    for (const key of [...loader.loadedAssets.keys()]) {
      if (normalizeWorldPropPath(key).startsWith(prefix)) {
        loader.loadedAssets.delete(key)
      }
    }
  }
}

/**
 * Marks a static world prop/roof `resourcePath` as customized by WorldEd Studio or an active mod
 * overlay so subsequent `Sprite.load` calls bypass `Gfx/WorldAtlas/` and load the loose override.
 */
export function invalidateWorldPropAtlasOverride(resourcePath: string, loader?: AssetLoader): void {
  const lower = normalizeWorldPropPath(resourcePath)
  if (!lower) return
  modOverriddenWorldPropPaths.add(lower)

  const purgeLoader = (target: AssetLoader): void => {
    const state = loaderStates.get(target)
    if (state) {
      for (const [cacheKey, clip] of [...state.clipStagesCache.entries()]) {
        if (cacheKey.startsWith(`${lower}#`)) {
          state.clipStagesCache.delete(cacheKey)
          purgeLoadedClipFromCaches(target, clip)
        }
      }
    }
    if (target.loadedAssets instanceof Map) {
      const prefix = `${lower}/`
      for (const key of [...target.loadedAssets.keys()]) {
        if (normalizeWorldPropPath(key).startsWith(prefix)) {
          target.loadedAssets.delete(key)
        }
      }
    }
  }

  if (loader) purgeLoader(loader)
  for (const ref of [...activeLoaderRefs]) {
    const candidate = ref.deref()
    if (!candidate) {
      activeLoaderRefs.delete(ref)
      continue
    }
    if (candidate !== loader) purgeLoader(candidate)
  }
}

export function clearWorldPropAtlasOverrides(): void {
  modOverriddenWorldPropPaths.clear()
}

function getLoaderState(loader: AssetLoader): LoaderWorldAtlasState {
  let state = loaderStates.get(loader)
  if (!state) {
    state = {
      indexPromise: null,
      pageSources: new Map(),
      pageTextureSources: new Map(),
      clipStagesCache: new Map(),
    }
    loaderStates.set(loader, state)
    activeLoaderRefs.add(new WeakRef(loader))
  }
  return state
}

function dataRootPrefix(): string {
  const agate = (globalThis as { AGate?: { getDataPath?: (sub: string) => string } }).AGate
  if (agate && typeof agate.getDataPath === 'function') {
    return agate.getDataPath('Gfx/WorldAtlas')
  }
  return 'Gfx/WorldAtlas'
}

function toLoaderRelPath(virtualFromGfxWorldAtlas: string): string {
  const prefix = dataRootPrefix()
  const sub = virtualFromGfxWorldAtlas.replace(/^Gfx\/WorldAtlas\/?/i, '')
  return sub ? `${prefix}/${sub}` : prefix
}

async function loadWorldAtlasIndex(loader: AssetLoader): Promise<ParsedWorldAtlasIndex | null> {
  const state = getLoaderState(loader)
  if (!state.indexPromise) {
    const indexPath = toLoaderRelPath('Gfx/WorldAtlas/Index.json')
    state.indexPromise = (loader.loadJsonFile(indexPath) as Promise<WorldAtlasIndexManifest | null>).then(
      doc => {
        if (!doc || doc.format !== 'openarcanum-world-atlas-index' || !doc.clips || !Array.isArray(doc.pages)) {
          return null
        }
        const canonicalByLower = new Map<string, string>()
        for (const key of Object.keys(doc.clips)) {
          canonicalByLower.set(normalizeWorldPropPath(key), key)
        }
        return { manifest: doc, canonicalByLower }
      },
      () => {
        // Clear promise on read failure so transient I/O errors do not poison future lookups
        state.indexPromise = null
        return null
      },
    )
  }
  return state.indexPromise
}

async function loadPageTextureSource(
  loader: AssetLoader,
  pageIndex: number,
  pageMeta: WorldAtlasPageMeta,
): Promise<Pixi.TextureSource> {
  const state = getLoaderState(loader)
  const existing = state.pageSources.get(pageIndex)
  if (existing && !existing.destroyed) {
    return existing
  }
  if (existing?.destroyed) {
    state.pageSources.delete(pageIndex)
    state.pageTextureSources.delete(pageIndex)
  }

  let pending = state.pageTextureSources.get(pageIndex)
  if (!pending) {
    const relPath = toLoaderRelPath(`Gfx/WorldAtlas/${pageMeta.file}`)
    pending = (async () => {
      const image = (await loader.createAndLoadImage(relPath)) as ImageBitmap | HTMLImageElement
      const source = new PIXI.ImageSource({
        resource: image,
        scaleMode: 'nearest',
        autoGarbageCollect: true,
      })
      state.pageSources.set(pageIndex, source)
      return source
    })().catch(err => {
      state.pageTextureSources.delete(pageIndex)
      throw err
    })
    state.pageTextureSources.set(pageIndex, pending)
  }
  return pending
}

function validatePaletteSlot(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3) {
    throw new Error(`Invalid sprite palette slot: ${String(value)}`)
  }
  return value
}

function selectWorldClipPalette(
  visual: VisualClass,
  clip: WorldAtlasClipEntry,
  onlyZero: boolean,
  allowFallback: boolean,
): number {
  const explicit = visual.palette === undefined ? undefined : validatePaletteSlot(visual.palette)
  const slots = clip.paletteSlots
  if (slots !== undefined) {
    if (!Array.isArray(slots) || !slots.length || slots.length > 4) {
      throw new Error('Invalid sprite paletteSlots declaration')
    }
    const present = new Set(Array.from(slots, validatePaletteSlot))
    if (present.size !== slots.length) throw new Error('Duplicate sprite paletteSlots declaration')
  }
  const fallback = clip.paletteFallback
  if (fallback !== undefined) {
    if (fallback !== 'zero') throw new Error('Invalid sprite paletteFallback declaration')
    if (slots === undefined || !slots.includes(0)) {
      throw new Error('Sprite paletteFallback requires declared palette slot 0')
    }
  }
  if (onlyZero) {
    if (explicit !== undefined && explicit !== 0) throw new Error('This sprite supports only palette slot 0')
    if (slots !== undefined && !slots.includes(0)) throw new Error('Sprite palette slot 0 is absent from paletteSlots')
    return 0
  }
  if (slots === undefined) {
    if (explicit !== undefined && explicit !== 0) {
      throw new Error(`Sprite palette slot ${explicit} requires declared paletteSlots`)
    }
    return 0
  }
  const hint = visual.variant === undefined ? 0 : validatePaletteSlot(visual.variant)
  const selected = explicit ?? hint
  if (!slots.includes(selected)) {
    if (fallback === 'zero' && allowFallback) return 0
    throw new Error(`Sprite palette slot ${selected} is absent from paletteSlots`)
  }
  return selected
}

function isGenuineAssetLoader(loader: AssetLoader): boolean {
  try {
    assertConstructedAssetLoader(loader)
    return (
      typeof loader.loadJsonFile === 'function' &&
      typeof loader.createAndLoadImage === 'function' &&
      loader.loadedAssets instanceof Map
    )
  } catch {
    return false
  }
}

/**
 * Attempts to resolve and load a static `Wall`, `Scenery`, `Roof`, `Portal`, `Item`, or `Container`
 * clip from `Gfx/WorldAtlas/Index.json`. Returns `null` when `Index.json` is absent, when the clip
 * is not present in the retail mega-atlas, or when customized by an active WorldEd mod override.
 */
export function tryLoadUnifiedWorldAtlasClip(
  loader: AssetLoader,
  gfxPath: string,
  visual: VisualClass,
  originalResource: boolean,
  isRoof: boolean,
): Promise<LoadedWorldAtlasClip | null> | null {
  if (!isGenuineAssetLoader(loader)) return null
  const normalizedPath = normalizeWorldPropPath(gfxPath)
  if (!normalizedPath || modOverriddenWorldPropPaths.has(normalizedPath)) return null
  return loadUnifiedWorldAtlasClipInternal(loader, gfxPath, normalizedPath, visual, originalResource, isRoof)
}

async function loadUnifiedWorldAtlasClipInternal(
  loader: AssetLoader,
  gfxPath: string,
  normalizedPath: string,
  visual: VisualClass,
  originalResource: boolean,
  isRoof: boolean,
): Promise<LoadedWorldAtlasClip | null> {
  const parsed = await loadWorldAtlasIndex(loader)
  if (!parsed) return null

  const canonicalKey = parsed.manifest.clips[gfxPath] ? gfxPath : parsed.canonicalByLower.get(normalizedPath)
  if (!canonicalKey) {
    const g = globalThis as {
      __oaFallbackTelemetry?: {
        actorAtlasFallbacks: number
        actorAtlasRecent: string[]
        missingWorldPropClips: number
        missingWorldPropRecent: string[]
        heuristicItemIconFallbacks: number
        heuristicItemIconRecent: string[]
      }
    }
    const t = (g.__oaFallbackTelemetry ??= {
      actorAtlasFallbacks: 0,
      actorAtlasRecent: [],
      missingWorldPropClips: 0,
      missingWorldPropRecent: [],
      heuristicItemIconFallbacks: 0,
      heuristicItemIconRecent: [],
    })
    t.missingWorldPropClips++
    if (t.missingWorldPropRecent.length < 32 && !t.missingWorldPropRecent.includes(gfxPath)) {
      t.missingWorldPropRecent.push(gfxPath)
    }
    return null
  }
  const clip = parsed.manifest.clips[canonicalKey]
  if (!clip) return null

  // Enforce identical metadata invariants to Sprite.ts lines 920-936
  if (clip.stageCount !== undefined && clip.stageCount !== 1 && clip.stageCount !== 8) {
    throw new Error('Invalid sprite stageCount declaration')
  }
  if (
    clip.sourceFlags !== undefined &&
    (!Number.isInteger(clip.sourceFlags) || clip.sourceFlags < 0 || clip.sourceFlags > 0x3f)
  ) {
    throw new Error('Invalid sprite sourceFlags declaration')
  }
  if (
    clip.stageCount !== undefined &&
    clip.sourceFlags !== undefined &&
    clip.stageCount !== (clip.sourceFlags & 1 ? 1 : 8)
  ) {
    throw new Error('Sprite stageCount disagrees with sourceFlags')
  }
  if (originalResource) {
    if (clip.sourceFlags === undefined) throw new Error('Resolved original artwork requires valid sourceFlags')
    if (clip.paletteSlots === undefined) throw new Error('Resolved original artwork requires declared paletteSlots')
  }

  const singleSourceRotation =
    clip.stageCount === 1 ||
    (clip.stageCount === undefined && clip.sourceFlags !== undefined && (clip.sourceFlags & 1) !== 0)
  const variant = selectWorldClipPalette(visual, clip, isRoof && !originalResource, !originalResource)

  const dirRecords = clip.variants[String(variant)]
  if (!dirRecords) return null

  const state = getLoaderState(loader)
  const clipCacheKey = `${normalizedPath}#pal${variant}`
  const cached = state.clipStagesCache.get(clipCacheKey)
  if (cached) {
    const stillValid = Object.values(cached.stages).every(
      st => !st.spritesheet.baseTexture.destroyed && Object.values(st.spritesheet.textures).every(t => !t.destroyed),
    )
    if (stillValid) return cached
    state.clipStagesCache.delete(clipCacheKey)
  }

  const dirEntries = Object.entries(dirRecords)
  if (dirEntries.length === 0) return null

  const neededPages = new Set<number>()
  for (const [, flat] of dirEntries) {
    if (flat.length >= 9) neededPages.add(flat[0]!)
  }

  const pageSources = new Map<number, Pixi.TextureSource>()
  await Promise.all(
    [...neededPages].map(async pageIdx => {
      const pageMeta = parsed.manifest.pages[pageIdx]
      if (!pageMeta) throw new Error(`Missing world atlas page metadata: page ${pageIdx}`)
      const src = await loadPageTextureSource(loader, pageIdx, pageMeta)
      pageSources.set(pageIdx, src)
    }),
  )

  const stages: Record<string, { name: string; spritesheet: Spritesheet }> = {}
  for (const [direction, flat] of dirEntries) {
    if (flat.length < 9) continue
    const pageIdx = flat[0]!
    const pageMeta = parsed.manifest.pages[pageIdx]!
    const baseTexture = pageSources.get(pageIdx)!
    const frameCount = Math.floor((flat.length - 1) / 8)
    const framesRecord: Record<string, FrameData> = {}

    for (let f = 0; f < frameCount; f++) {
      const base = 1 + f * 8
      const x = flat[base]!
      const y = flat[base + 1]!
      const w = flat[base + 2]!
      const h = flat[base + 3]!
      const cx = flat[base + 4]!
      const cy = flat[base + 5]!
      const dx = flat[base + 6]!
      const dy = flat[base + 7]!

      framesRecord[`${gfxPath}/${variant}/${direction}/${f}`] = {
        frame: { x, y, w, h },
        center: { x: cx, y: cy },
        delta: { x: dx, y: dy },
        sourceSize: { w, h },
        trimmed: false,
        rotated: false,
      }
    }

    const stageData: SpritesheetData = {
      frames: framesRecord,
      meta: {
        image: pageMeta.file,
        size: { w: pageMeta.width, h: pageMeta.height },
        scale: '1',
      },
    }

    const spritesheet = new Spritesheet(baseTexture, stageData)
    stages[direction] = { name: direction, spritesheet }
  }

  const loaded: LoadedWorldAtlasClip = {
    resolvedPath: canonicalKey,
    variant,
    singleSourceRotation,
    metadata: {
      frameRate: clip.fps,
      ...(clip.triggerFrame !== undefined ? { triggerFrame: clip.triggerFrame } : {}),
      animated: clip.animated,
      imageExtension: 'png',
      ...(clip.paletteSlots ? { paletteSlots: clip.paletteSlots } : {}),
      ...(clip.stageCount !== undefined ? { stageCount: clip.stageCount } : {}),
      ...(clip.sourceFlags !== undefined ? { sourceFlags: clip.sourceFlags } : {}),
      ...(clip.paletteFallback ? { paletteFallback: clip.paletteFallback } : {}),
    },
    stages,
  }

  state.clipStagesCache.set(clipCacheKey, loaded)
  return loaded
}
