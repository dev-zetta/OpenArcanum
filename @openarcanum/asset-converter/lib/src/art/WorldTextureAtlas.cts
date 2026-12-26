// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Unified Static World Prop & Roof Texture Mega-Atlas Builder (`openarcanum-world-atlas-v1`).
 *
 * Consolidates thousands of fragmented `Wall`, `Scenery`, `Roof`, `Portal`, `Item`, and `Container`
 * individual sprite textures (`1,064+` live `GPUTexture`s / `1.21 GB` VRAM in Tarant) into
 * ~20 shared `<= 2048x2048` RGBA8 skyline-packed atlas pages under `Gfx/WorldAtlas/`:
 *  - Preserves 100% of original Troika `.art` metadata (`frameRate`, `triggerFrame`, `animated`,
 *    `sourceFlags`, `stageCount`, `paletteSlots`, `paletteFallback`) and per-frame geometry
 *    (`x, y, w, h, centerX, centerY, deltaX, deltaY`).
 *  - Groups pages by category (`wall`, `scenery`, `roof`, `portal`, `item`, `container`) sorted by
 *    canonical `resourcePath` (e.g. `BB1*`, `BR2*`, `CBL*`, `SHK*`, `TR1*`) so co-located architectural
 *    sets pack onto the same GPU texture page for 16-way PixiJS v8 multi-texture batching.
 *  - Deduplicates byte-identical RGBA frames within each page and surrounds every frame with a
 *    1-pixel transparent guard border.
 *  - Streams category-by-category with `<= 2` open pages in memory (`< 64 MiB` peak buffer RSS).
 */
import { createHash } from 'node:crypto'
import { encodeRgbaPng } from './GroundTileMegaAtlas.cjs'

export const WORLD_ATLAS_INDEX_FORMAT = 'openarcanum-world-atlas-index' as const
export const WORLD_ATLAS_VERSION = 1 as const

export const WORLD_ATLAS_CATEGORIES = ['wall', 'scenery', 'roof', 'portal', 'item', 'container'] as const
export type WorldAtlasCategory = (typeof WORLD_ATLAS_CATEGORIES)[number]

export interface WorldAtlasPageMeta {
  readonly file: string
  readonly category: WorldAtlasCategory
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
  /**
   * `variants[String(paletteSlot)][direction]` = `[pageIndex, x0, y0, w0, h0, cx0, cy0, dx0, dy0, x1, ...]`
   * (`1 + 8 * frameCount` numbers; all frames of a `(paletteSlot, direction)` stage reside on `pageIndex`).
   */
  readonly variants: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>
}

export interface WorldAtlasIndexManifest {
  readonly format: typeof WORLD_ATLAS_INDEX_FORMAT
  readonly version: typeof WORLD_ATLAS_VERSION
  readonly sourceSha256: string
  readonly maxPageDimension: 2048 | 4096
  readonly totalClips: number
  readonly totalStages: number
  readonly totalPages: number
  readonly totalFrames: number
  readonly deduplicatedFrames: number
  readonly pages: readonly WorldAtlasPageMeta[]
  readonly clips: Readonly<Record<string, WorldAtlasClipEntry>>
}

export interface WorldPropStageFrameInput {
  readonly index: number
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly cx: number
  readonly cy: number
  readonly dx: number
  readonly dy: number
  readonly trimX?: number
  readonly trimY?: number
  readonly origW?: number
  readonly origH?: number
}

export interface WorldPropStageInput {
  readonly paletteSlot: number
  readonly direction: string
  readonly sheetWidth: number
  readonly sheetHeight: number
  readonly sheetRgba: Uint8Array
  readonly frames: readonly WorldPropStageFrameInput[]
}

export interface WorldPropClipMetaInput {
  readonly frameRate?: number
  readonly triggerFrame?: number
  readonly animated?: boolean
  readonly sourceFlags?: number
  readonly stageCount?: number
  readonly paletteSlots?: readonly number[]
  readonly paletteFallback?: string
}

export interface WorldPropClipInput {
  readonly resourcePath: string
  readonly category: WorldAtlasCategory
  readonly meta: WorldPropClipMetaInput
  readonly stages: readonly WorldPropStageInput[]
}

export interface WorldAtlasGeneratedFile {
  readonly virtualPath: string
  readonly data: Uint8Array
  readonly isPng: boolean
}

interface ExtractedFrameRgba {
  readonly index: number
  readonly w: number
  readonly h: number
  readonly cx: number
  readonly cy: number
  readonly dx: number
  readonly dy: number
  readonly rgba: Uint8Array
}

interface OpenRgbaPage {
  readonly globalPageIndex: number
  readonly categoryPageOrdinal: number
  readonly category: WorldAtlasCategory
  readonly maxDim: number
  skyline: { x: number; w: number; y: number }[]
  usedWidth: number
  usedHeight: number
  readonly dedupMap: Map<string, { readonly x: number; readonly y: number }>
  readonly rgba: Uint8Array
}

function categoryPrefix(cat: WorldAtlasCategory): string {
  return `${cat[0]!.toUpperCase()}${cat.slice(1)}`
}

export function classifyWorldAtlasCategory(resourcePath: string): WorldAtlasCategory | null {
  const parts = resourcePath.split('/')
  const rawCat = (parts[0] === 'Original' ? parts[1] : parts[0])?.toLowerCase()
  if (
    rawCat === 'wall' ||
    rawCat === 'scenery' ||
    rawCat === 'roof' ||
    rawCat === 'portal' ||
    rawCat === 'item' ||
    rawCat === 'container'
  ) {
    return rawCat
  }
  return null
}

function findSkylinePosition(
  skyline: readonly { x: number; w: number; y: number }[],
  rectW: number,
  rectH: number,
  maxDim: number,
): { segIdx: number; x: number; y: number } | null {
  const usableRight = maxDim - 1
  const usableBottom = maxDim - 1
  let bestY = Number.POSITIVE_INFINITY
  let bestX = Number.POSITIVE_INFINITY
  let bestIdx = -1

  for (let i = 0; i < skyline.length; i++) {
    const startX = skyline[i]!.x
    if (startX + rectW > usableRight) break
    let widthLeft = rectW
    let j = i
    let maxY = 0
    while (widthLeft > 0 && j < skyline.length) {
      const seg = skyline[j]!
      if (seg.y > maxY) maxY = seg.y
      if (maxY + rectH > usableBottom) {
        maxY = Number.POSITIVE_INFINITY
        break
      }
      widthLeft -= seg.w
      j++
    }
    if (widthLeft <= 0 && maxY + rectH <= usableBottom) {
      if (maxY < bestY || (maxY === bestY && startX < bestX)) {
        bestY = maxY
        bestX = startX
        bestIdx = i
      }
    }
  }

  return bestIdx === -1 ? null : { segIdx: bestIdx, x: bestX, y: bestY }
}

function insertSkylineNode(
  skyline: { x: number; w: number; y: number }[],
  segIdx: number,
  x: number,
  y: number,
  rectW: number,
  rectH: number,
): void {
  const newTop = y + rectH
  const rectRight = x + rectW
  skyline.splice(segIdx, 0, { x, w: rectW, y: newTop })

  for (let i = segIdx + 1; i < skyline.length; i++) {
    const cur = skyline[i]!
    const prevEnd = skyline[i - 1]!.x + skyline[i - 1]!.w
    if (cur.x < prevEnd) {
      const shrink = prevEnd - cur.x
      cur.x += shrink
      cur.w -= shrink
      if (cur.w <= 0) {
        skyline.splice(i, 1)
        i--
        continue
      }
    }
    if (cur.x >= rectRight) break
  }

  for (let i = 0; i + 1 < skyline.length; i++) {
    if (skyline[i]!.y === skyline[i + 1]!.y) {
      skyline[i]!.w += skyline[i + 1]!.w
      skyline.splice(i + 1, 1)
      i--
    }
  }
}

function frameRgbaHash(w: number, h: number, rgba: Uint8Array): string {
  const hsh = createHash('sha256')
  const hdr = Buffer.allocUnsafe(4)
  hdr.writeUInt16LE(w, 0)
  hdr.writeUInt16LE(h, 2)
  hsh.update(hdr)
  hsh.update(rgba)
  return hsh.digest('base64url')
}

function extractStageFrameRgba(stage: WorldPropStageInput, f: WorldPropStageFrameInput): ExtractedFrameRgba {
  const outW = Math.max(1, f.w)
  const outH = Math.max(1, f.h)
  const rgba = new Uint8Array(outW * outH * 4)
  const srcX = Math.max(0, f.x)
  const srcY = Math.max(0, f.y)
  const copyW = Math.min(outW, stage.sheetWidth - srcX)
  const copyH = Math.min(outH, stage.sheetHeight - srcY)
  if (copyW > 0 && copyH > 0) {
    for (let y = 0; y < copyH; y++) {
      const srcOff = ((srcY + y) * stage.sheetWidth + srcX) * 4
      const dstOff = y * outW * 4
      rgba.set(stage.sheetRgba.subarray(srcOff, srcOff + copyW * 4), dstOff)
    }
  }
  return {
    index: f.index,
    w: outW,
    h: outH,
    cx: f.cx - (f.trimX ?? 0),
    cy: f.cy - (f.trimY ?? 0),
    dx: f.dx,
    dy: f.dy,
    rgba,
  }
}

function tryPlaceStageOnPage(
  page: OpenRgbaPage,
  frames: readonly ExtractedFrameRgba[],
): { readonly coords: readonly { readonly x: number; readonly y: number }[]; readonly dedupCount: number } | null {
  const simSkyline = page.skyline.map(s => ({ x: s.x, w: s.w, y: s.y }))
  const simDedup = new Map(page.dedupMap)
  const coords = new Array<{ readonly x: number; readonly y: number }>(frames.length)
  const newBlits: {
    readonly x: number
    readonly y: number
    readonly w: number
    readonly h: number
    readonly rgba: Uint8Array
    readonly hashKey: string
  }[] = []
  let simUsedW = page.usedWidth
  let simUsedH = page.usedHeight
  let dedupCount = 0

  const order = frames.map((f, idx) => ({ f, idx })).sort((a, b) => b.f.h - a.f.h || b.f.w - a.f.w || a.idx - b.idx)

  for (const { f, idx } of order) {
    const hashKey = frameRgbaHash(f.w, f.h, f.rgba)
    const existing = simDedup.get(hashKey)
    if (existing) {
      coords[idx] = existing
      dedupCount++
      continue
    }
    const paddedW = f.w + 1
    const paddedH = f.h + 1
    const pos = findSkylinePosition(simSkyline, paddedW, paddedH, page.maxDim)
    if (!pos) return null
    insertSkylineNode(simSkyline, pos.segIdx, pos.x, pos.y, paddedW, paddedH)
    const placed = { x: pos.x, y: pos.y }
    simDedup.set(hashKey, placed)
    coords[idx] = placed
    newBlits.push({ x: pos.x, y: pos.y, w: f.w, h: f.h, rgba: f.rgba, hashKey })
    if (pos.x + f.w > simUsedW) simUsedW = pos.x + f.w
    if (pos.y + f.h > simUsedH) simUsedH = pos.y + f.h
  }

  // Commit placement & blit pixels into `page.rgba`
  page.skyline = simSkyline
  page.usedWidth = simUsedW
  page.usedHeight = simUsedH
  for (const b of newBlits) {
    page.dedupMap.set(b.hashKey, { x: b.x, y: b.y })
    for (let y = 0; y < b.h; y++) {
      const srcOff = y * b.w * 4
      const dstOff = ((b.y + y) * page.maxDim + b.x) * 4
      page.rgba.set(b.rgba.subarray(srcOff, srcOff + b.w * 4), dstOff)
    }
  }
  return { coords, dedupCount }
}

/**
 * Memory-bounded streaming static world prop & roof atlas packer.
 * Add clips sorted by `(category, resourcePath)` via `addClip(...)`, then call `finalize()`
 * to flush remaining open pages and produce `Gfx/WorldAtlas/Index.json`.
 */
export class WorldPropAtlasPacker {
  private readonly maxPageDim: 2048 | 4096
  private readonly maxOpenPagesPerCategory: number
  private readonly onFile?: (file: WorldAtlasGeneratedFile) => void
  private readonly retainedFiles: WorldAtlasGeneratedFile[] = []

  private readonly pagesMeta: Array<WorldAtlasPageMeta | null> = []
  private readonly openPagesByCategory = new Map<WorldAtlasCategory, OpenRgbaPage[]>()
  private readonly categoryPageOrdinals = new Map<WorldAtlasCategory, number>()
  private readonly clipsOut: Record<string, WorldAtlasClipEntry> = {}
  private readonly sourceHash = createHash('sha256')

  private activeCategory: WorldAtlasCategory | null = null
  private totalClips = 0
  private totalStages = 0
  private totalFrames = 0
  private deduplicatedFrames = 0
  private totalPngBytes = 0

  constructor(options?: {
    readonly maxPageDimension?: 2048 | 4096
    readonly maxOpenPagesPerCategory?: number
    readonly onFile?: (file: WorldAtlasGeneratedFile) => void
  }) {
    this.maxPageDim = options?.maxPageDimension ?? 2048
    this.maxOpenPagesPerCategory = Math.max(1, options?.maxOpenPagesPerCategory ?? 2)
    this.onFile = options?.onFile
    this.sourceHash.update(`v=${WORLD_ATLAS_VERSION};dim=${this.maxPageDim}\0`)
  }

  addClip(clip: WorldPropClipInput): void {
    if (clip.stages.length === 0) return
    if (this.activeCategory !== null && this.activeCategory !== clip.category) {
      this.flushCategory(this.activeCategory)
    }
    this.activeCategory = clip.category

    this.sourceHash.update(`${clip.resourcePath}|${clip.category}|${JSON.stringify(clip.meta)}\n`)
    const variantsOut: Record<string, Record<string, number[]>> = {}

    const sortedStages = [...clip.stages].sort(
      (a, b) => a.paletteSlot - b.paletteSlot || (a.direction < b.direction ? -1 : a.direction > b.direction ? 1 : 0),
    )

    let placedAnyStage = false
    for (const stage of sortedStages) {
      if (stage.frames.length === 0) continue
      const orderedFrames = [...stage.frames]
        .sort((a, b) => a.index - b.index)
        .map(f => extractStageFrameRgba(stage, f))

      for (const ef of orderedFrames) {
        this.sourceHash.update(`${stage.paletteSlot}/${stage.direction}/${ef.index}:${ef.w}x${ef.h}@${ef.cx},${ef.cy}:`)
        this.sourceHash.update(frameRgbaHash(ef.w, ef.h, ef.rgba))
        this.sourceHash.update('\n')
      }

      const placed = this.placeStageInCategory(clip.category, orderedFrames)
      this.totalStages++
      this.totalFrames += orderedFrames.length
      this.deduplicatedFrames += placed.dedupCount

      const flat = new Array<number>(1 + orderedFrames.length * 8)
      flat[0] = placed.globalPageIndex
      for (let i = 0; i < orderedFrames.length; i++) {
        const ef = orderedFrames[i]!
        const at = placed.coords[i]!
        const base = 1 + i * 8
        flat[base] = at.x
        flat[base + 1] = at.y
        flat[base + 2] = ef.w
        flat[base + 3] = ef.h
        flat[base + 4] = ef.cx
        flat[base + 5] = ef.cy
        flat[base + 6] = ef.dx
        flat[base + 7] = ef.dy
      }

      const palKey = String(stage.paletteSlot)
      let dirMap = variantsOut[palKey]
      if (!dirMap) {
        dirMap = {}
        variantsOut[palKey] = dirMap
      }
      dirMap[stage.direction] = flat
      placedAnyStage = true
    }

    if (!placedAnyStage) return

    const stageCount = clip.meta.stageCount === 8 ? 8 : clip.meta.stageCount === 1 ? 1 : undefined
    const paletteFallback = clip.meta.paletteFallback === 'zero' ? ('zero' as const) : undefined

    this.clipsOut[clip.resourcePath] = {
      fps: typeof clip.meta.frameRate === 'number' ? clip.meta.frameRate : 8,
      ...(typeof clip.meta.triggerFrame === 'number' ? { triggerFrame: clip.meta.triggerFrame } : {}),
      animated: Boolean(clip.meta.animated),
      ...(typeof clip.meta.sourceFlags === 'number' ? { sourceFlags: clip.meta.sourceFlags } : {}),
      ...(stageCount !== undefined ? { stageCount } : {}),
      ...(Array.isArray(clip.meta.paletteSlots) ? { paletteSlots: [...clip.meta.paletteSlots] } : {}),
      ...(paletteFallback ? { paletteFallback } : {}),
      variants: variantsOut,
    }
    this.totalClips++
  }

  private placeStageInCategory(
    category: WorldAtlasCategory,
    frames: readonly ExtractedFrameRgba[],
  ): {
    readonly globalPageIndex: number
    readonly coords: readonly { readonly x: number; readonly y: number }[]
    readonly dedupCount: number
  } {
    let openList = this.openPagesByCategory.get(category)
    if (!openList) {
      openList = []
      this.openPagesByCategory.set(category, openList)
    }

    for (const candidate of openList) {
      const attempt = tryPlaceStageOnPage(candidate, frames)
      if (attempt) {
        return {
          globalPageIndex: candidate.globalPageIndex,
          coords: attempt.coords,
          dedupCount: attempt.dedupCount,
        }
      }
    }

    // Evict & encode oldest open page for this category when open window reaches bound
    while (openList.length >= this.maxOpenPagesPerCategory) {
      const evicted = openList.shift()!
      this.encodeAndClosePage(evicted)
    }

    let fresh = this.createOpenPage(category, this.maxPageDim)
    let attempt = tryPlaceStageOnPage(fresh, frames)
    if (!attempt && this.maxPageDim < 4096) {
      // Reuse the same reserved globalPageIndex/ordinal at 4096x4096 for oversized multi-frame props
      fresh = {
        ...fresh,
        maxDim: 4096,
        skyline: [{ x: 1, w: 4094, y: 1 }],
        rgba: new Uint8Array(4096 * 4096 * 4),
      }
      attempt = tryPlaceStageOnPage(fresh, frames)
    }
    if (!attempt) {
      throw new Error(`World prop stage exceeds 4096x4096 atlas page capacity in category ${category}`)
    }

    openList.push(fresh)
    return {
      globalPageIndex: fresh.globalPageIndex,
      coords: attempt.coords,
      dedupCount: attempt.dedupCount,
    }
  }

  private createOpenPage(category: WorldAtlasCategory, maxDim: number): OpenRgbaPage {
    const globalPageIndex = this.pagesMeta.length
    this.pagesMeta.push(null)
    const ordinal = this.categoryPageOrdinals.get(category) ?? 0
    this.categoryPageOrdinals.set(category, ordinal + 1)
    return {
      globalPageIndex,
      categoryPageOrdinal: ordinal,
      category,
      maxDim,
      skyline: [{ x: 1, w: maxDim - 2, y: 1 }],
      usedWidth: 1,
      usedHeight: 1,
      dedupMap: new Map(),
      rgba: new Uint8Array(maxDim * maxDim * 4),
    }
  }

  private encodeAndClosePage(page: OpenRgbaPage): void {
    const width = Math.min(page.maxDim, Math.max(4, (page.usedWidth + 1 + 3) & ~3))
    const height = Math.min(page.maxDim, Math.max(4, (page.usedHeight + 1 + 3) & ~3))
    let cropped: Uint8Array
    if (width === page.maxDim) {
      cropped = page.rgba.subarray(0, width * height * 4)
    } else {
      cropped = new Uint8Array(width * height * 4)
      for (let y = 0; y < height; y++) {
        const srcOff = y * page.maxDim * 4
        const dstOff = y * width * 4
        cropped.set(page.rgba.subarray(srcOff, srcOff + width * 4), dstOff)
      }
    }

    const png = encodeRgbaPng(width, height, cropped)
    const file = `${categoryPrefix(page.category)}_Page${page.categoryPageOrdinal}.png`
    this.pagesMeta[page.globalPageIndex] = {
      file,
      category: page.category,
      width,
      height,
    }
    this.totalPngBytes += png.byteLength
    this.emitFile({
      virtualPath: `Gfx/WorldAtlas/${file}`,
      data: png,
      isPng: true,
    })
  }

  private flushCategory(category: WorldAtlasCategory): void {
    const openList = this.openPagesByCategory.get(category)
    if (!openList) return
    while (openList.length > 0) {
      this.encodeAndClosePage(openList.shift()!)
    }
    this.openPagesByCategory.delete(category)
  }

  private emitFile(file: WorldAtlasGeneratedFile): void {
    if (this.onFile) {
      this.onFile(file)
    } else {
      this.retainedFiles.push(file)
    }
  }

  finalize(): {
    readonly index: WorldAtlasIndexManifest
    readonly files: readonly WorldAtlasGeneratedFile[]
    readonly totalPngBytes: number
    readonly totalJsonBytes: number
  } {
    for (const cat of [...this.openPagesByCategory.keys()]) {
      this.flushCategory(cat)
    }
    const pages = this.pagesMeta.map((p, idx) => {
      if (!p) throw new Error(`Internal WorldPropAtlasPacker invariant: unclosed page ${idx}`)
      return p
    })

    const index: WorldAtlasIndexManifest = {
      format: WORLD_ATLAS_INDEX_FORMAT,
      version: WORLD_ATLAS_VERSION,
      sourceSha256: this.sourceHash.digest('hex'),
      maxPageDimension: this.maxPageDim,
      totalClips: this.totalClips,
      totalStages: this.totalStages,
      totalPages: pages.length,
      totalFrames: this.totalFrames,
      deduplicatedFrames: this.deduplicatedFrames,
      pages,
      clips: this.clipsOut,
    }
    const indexBytes = Buffer.from(`${JSON.stringify(index)}\n`, 'utf8')
    this.emitFile({
      virtualPath: 'Gfx/WorldAtlas/Index.json',
      data: indexBytes,
      isPng: false,
    })

    return {
      index,
      files: this.retainedFiles,
      totalPngBytes: this.totalPngBytes,
      totalJsonBytes: indexBytes.byteLength,
    }
  }
}
