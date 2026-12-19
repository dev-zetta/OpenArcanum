import { htmlSafe, type SafeString } from '@ember/template'
import type { GuiManager, GuiSprite } from '../types/widgets'
import { getCachedImageElement, preloadImageUrl } from './ui-sprite-cache'

export interface BitmapTextOptions {
  readonly color?: string
  readonly hoverColor?: string
  readonly align?: 'left' | 'center' | 'right'
  readonly letterSpacing?: number
  readonly className?: string
  readonly shadow?: boolean
}

interface FontLuminanceMask {
  readonly width: number
  readonly height: number
  readonly lum: Uint8Array
  readonly tightAdvance: Map<number, number>
}

const MAX_STRIP_CACHE = 128
const stripDataUrlCache = new Map<string, string>()
const fontMaskCache = new Map<string, FontLuminanceMask>()
const fontMaskPending = new Map<string, Promise<FontLuminanceMask | null>>()
const pendingColorRequests = new Map<string, Map<string, string>>()
const cssClassUrlCache = new Map<string, string | null>()
let sharedTintCanvas: HTMLCanvasElement | null = null
let sharedTintCtx: CanvasRenderingContext2D | null = null

export function escapeBitmapHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function parseHexColor(hex: string): readonly [number, number, number] {
  const clean = hex.trim().replace(/^#/, '')
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0]! + clean[0]!, 16)
    const g = Number.parseInt(clean[1]! + clean[1]!, 16)
    const b = Number.parseInt(clean[2]! + clean[2]!, 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b]
  }
  if (clean.length >= 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16)
    const g = Number.parseInt(clean.slice(2, 4), 16)
    const b = Number.parseInt(clean.slice(4, 6), 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b]
  }
  return [255, 255, 255]
}

function resolveSpriteSourceUrl(sprite: GuiSprite, fontKey: string): string | null {
  if (sprite.url) return sprite.url
  if (typeof document === 'undefined') return null
  const normalizedKey = fontKey.toLowerCase()
  const cached = cssClassUrlCache.get(normalizedKey)
  if (cached) return cached
  const className = sprite.className
  if (!className) return null
  const probe = document.createElement('span')
  probe.className = className
  probe.style.display = 'none'
  document.body.appendChild(probe)
  const bg = window.getComputedStyle(probe).backgroundImage || ''
  probe.remove()
  const match = /^url\(["']?(.+?)["']?\)$/.exec(bg.trim())
  const extracted = match?.[1] ?? null
  if (extracted) cssClassUrlCache.set(normalizedKey, extracted)
  return extracted
}

function cacheSetBounded(key: string, value: string): void {
  if (stripDataUrlCache.has(key)) {
    stripDataUrlCache.delete(key)
  } else if (stripDataUrlCache.size >= MAX_STRIP_CACHE) {
    const oldest = stripDataUrlCache.keys().next().value
    if (oldest !== undefined) stripDataUrlCache.delete(oldest)
  }
  stripDataUrlCache.set(key, value)
}

function upgradeDomBitmapNodes(cacheKey: string, dataUrl: string): void {
  if (typeof document === 'undefined') return
  const nodes = document.querySelectorAll<HTMLElement>(`.oa-bmp-text[data-bmp-key="${CSS.escape(cacheKey)}"]`)
  for (const node of nodes) {
    node.style.setProperty('--oa-bmp-url', `url("${dataUrl}")`)
    node.classList.add('is-ready')
  }
  const hoverNodes = document.querySelectorAll<HTMLElement>(
    `.oa-bmp-text[data-bmp-hover-key="${CSS.escape(cacheKey)}"]`,
  )
  for (const node of hoverNodes) {
    node.style.setProperty('--oa-bmp-hover-url', `url("${dataUrl}")`)
  }
}

function ensureTintCanvas(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null
  if (!sharedTintCanvas) {
    sharedTintCanvas = document.createElement('canvas')
    sharedTintCtx = sharedTintCanvas.getContext('2d', { willReadFrequently: true })
  }
  if (!sharedTintCtx) return null
  if (sharedTintCanvas.width !== width || sharedTintCanvas.height !== height) {
    sharedTintCanvas.width = width
    sharedTintCanvas.height = height
  }
  return sharedTintCtx
}

function extractMaskFromImage(img: HTMLImageElement): FontLuminanceMask | null {
  const width = img.naturalWidth || img.width
  const height = img.naturalHeight || img.height
  if (width <= 0 || height <= 0) return null
  const ctx = ensureTintCanvas(width, height)
  if (!ctx) return null
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0)
  const src = ctx.getImageData(0, 0, width, height).data
  const lum = new Uint8Array(width * height)
  for (let p = 0, i = 0; i < src.length; p++, i += 4) {
    const a = src[i + 3]!
    if (a === 0) continue
    const r = src[i]!
    const g = src[i + 1]!
    const b = src[i + 2]!
    // Strip Troika red delimiter marker at x=0 frame 0
    if (r > 220 && g < 24 && b < 24) continue
    const l = Math.round((r + g + b) / 3)
    if (l > 8) lum[p] = l
  }
  return { width, height, lum, tightAdvance: new Map() }
}

function measureGlyphAdvance(
  mask: FontLuminanceMask | null,
  frameIndex: number,
  left: number,
  top: number,
  width: number,
  height: number,
  code: number,
): number {
  if (!mask || code === 32 || width <= 3) return width
  const cached = mask.tightAdvance.get(frameIndex)
  if (cached !== undefined) return cached
  const x0 = Math.max(0, left)
  const x1 = Math.min(mask.width, left + width)
  const y0 = Math.max(0, top)
  const y1 = Math.min(mask.height, top + height)
  let maxRelX = -1
  for (let y = y0; y < y1; y++) {
    const rowOff = y * mask.width
    for (let x = x1 - 1; x >= x0; x--) {
      if (mask.lum[rowOff + x]! > 16) {
        const rel = x - x0
        if (rel > maxRelX) maxRelX = rel
        break
      }
    }
  }
  const advance = maxRelX >= 0 ? Math.max(3, Math.min(width, maxRelX + 2)) : width
  mask.tightAdvance.set(frameIndex, advance)
  return advance
}

function synthesizeStripSync(mask: FontLuminanceMask, cacheKey: string, normalizedColor: string): string | null {
  const ctx = ensureTintCanvas(mask.width, mask.height)
  if (!ctx || !sharedTintCanvas) return null
  const imageData = ctx.createImageData(mask.width, mask.height)
  const dst = imageData.data
  const lumArr = mask.lum
  const [tr, tg, tb] = parseHexColor(normalizedColor)
  for (let p = 0, i = 0; p < lumArr.length; p++, i += 4) {
    const lum = lumArr[p]!
    if (lum === 0) continue
    dst[i] = Math.round((lum * tr) / 255)
    dst[i + 1] = Math.round((lum * tg) / 255)
    dst[i + 2] = Math.round((lum * tb) / 255)
    dst[i + 3] = Math.min(255, Math.round(lum * 1.18))
  }
  ctx.putImageData(imageData, 0, 0)
  const url = sharedTintCanvas.toDataURL('image/png')
  cacheSetBounded(cacheKey, url)
  return url
}

export function ensureBitmapFontStrip(
  mgr: GuiManager | null | undefined,
  fontKey: string,
  color = '#ffffff',
): string | null {
  const sprite = mgr?.getSprite(fontKey)
  if (!sprite || sprite.getFrameCount() < 96) return null
  const normalizedFont = fontKey.toLowerCase()
  const normalizedColor = color.trim().toLowerCase() || '#ffffff'
  const cacheKey = `${normalizedFont}:${normalizedColor}`
  const cached = stripDataUrlCache.get(cacheKey)
  if (cached) {
    // Refresh LRU order
    stripDataUrlCache.delete(cacheKey)
    stripDataUrlCache.set(cacheKey, cached)
    return cached
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null

  let mask = fontMaskCache.get(normalizedFont) ?? null
  const srcUrl = resolveSpriteSourceUrl(sprite, fontKey)
  if (!mask && srcUrl) {
    const predecoded = getCachedImageElement(srcUrl)
    if (predecoded && predecoded.complete && (predecoded.naturalWidth || predecoded.width) > 0) {
      mask = extractMaskFromImage(predecoded)
      if (mask) fontMaskCache.set(normalizedFont, mask)
    }
  }

  if (mask) {
    return synthesizeStripSync(mask, cacheKey, normalizedColor)
  }

  if (!srcUrl) return null
  let colorQueue = pendingColorRequests.get(normalizedFont)
  if (!colorQueue) {
    colorQueue = new Map()
    pendingColorRequests.set(normalizedFont, colorQueue)
  }
  colorQueue.set(cacheKey, normalizedColor)

  if (!fontMaskPending.has(normalizedFont)) {
    const job = preloadImageUrl(srcUrl, true)
      .then(img => {
        if (!img) return null
        const extracted = extractMaskFromImage(img)
        if (!extracted) return null
        fontMaskCache.set(normalizedFont, extracted)
        const queued = pendingColorRequests.get(normalizedFont)
        pendingColorRequests.delete(normalizedFont)
        if (queued) {
          for (const [cKey, cHex] of queued) {
            const url = stripDataUrlCache.get(cKey) ?? synthesizeStripSync(extracted, cKey, cHex)
            if (url) upgradeDomBitmapNodes(cKey, url)
          }
        }
        return extracted
      })
      .finally(() => {
        fontMaskPending.delete(normalizedFont)
      })
    fontMaskPending.set(normalizedFont, job)
  }

  return stripDataUrlCache.get(cacheKey) ?? null
}

export function preloadStandardBitmapFonts(mgr: GuiManager | null | undefined): void {
  if (!mgr || typeof mgr.getSprite !== 'function') return
  const pairs: ReadonlyArray<readonly [string, string]> = [
    ['rollerfont', '#ffffff'],
    ['morph15font', '#ffffff'],
    ['morph15font', '#f4d258'],
    ['morph15font', '#332010'],
    ['morph15font', '#d82b1d'],
    ['morph15font', '#8a8680'],
    ['casablancaantique30font', '#a41d14'],
    ['casablancaantique30font', '#f2321b'],
    ['cloister18font', '#ffffff'],
    ['latinxcn30font', '#ffffff'],
    ['arialb12font', '#ffffff'],
    ['arial10font', '#ffffff'],
  ]
  for (const [font, color] of pairs) {
    ensureBitmapFontStrip(mgr, font, color)
  }
}

export function renderBitmapTextHtml(
  mgr: GuiManager | null | undefined,
  fontKey: string,
  text: string,
  opts: BitmapTextOptions = {},
): string {
  const safeLabel = escapeBitmapHtml(text)
  const sprite = mgr?.getSprite(fontKey)
  const extraClass = opts.className ? ` ${escapeBitmapHtml(opts.className)}` : ''
  if (!sprite || sprite.getFrameCount() < 96 || !text) {
    return `<span class="oa-bmp-fallback${extraClass}">${safeLabel}</span>`
  }

  const normalizedColor = (opts.color ?? '#ffffff').trim().toLowerCase()
  const cacheKey = `${fontKey.toLowerCase()}:${normalizedColor}`
  const readyUrl = ensureBitmapFontStrip(mgr, fontKey, normalizedColor)
  const hoverColor = opts.hoverColor?.trim().toLowerCase()
  const hoverKey = hoverColor ? `${fontKey.toLowerCase()}:${hoverColor}` : ''
  const readyHoverUrl = hoverColor ? ensureBitmapFontStrip(mgr, fontKey, hoverColor) : null

  const mask = fontMaskCache.get(fontKey.toLowerCase()) ?? null
  const spacing = opts.letterSpacing ?? 0
  let glyphs = ''
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code === 10) {
      glyphs += '<br>'
      continue
    }
    const frameIndex = code >= 32 && code <= 255 ? code - 31 : 1
    const resolvedIndex = sprite.hasFrame(frameIndex) ? frameIndex : 1
    const fr = sprite.getFrame(resolvedIndex)
    const advW = measureGlyphAdvance(mask, resolvedIndex, fr.left, fr.top, fr.width, fr.height, code)
    const mr = spacing !== 0 && i + 1 < text.length ? `margin-right:${spacing}px;` : ''
    glyphs += `<i class="oa-bmp-ch" style="width:${advW}px;height:${fr.height}px;background-position:-${fr.left}px -${fr.top}px;${mr}"></i>`
  }

  const alignClass = opts.align ? ` is-${opts.align}` : ''
  const shadowClass = opts.shadow !== false ? ' has-shadow' : ''
  const readyClass = readyUrl ? ' is-ready' : ''
  const styleParts: string[] = []
  if (readyUrl) styleParts.push(`--oa-bmp-url:url('${readyUrl}')`)
  if (readyHoverUrl) styleParts.push(`--oa-bmp-hover-url:url('${readyHoverUrl}')`)
  const hoverAttr = hoverKey ? ` data-bmp-hover-key="${escapeBitmapHtml(hoverKey)}"` : ''

  return `<span class="oa-bmp-text${alignClass}${shadowClass}${readyClass}${extraClass}" data-bmp-key="${escapeBitmapHtml(cacheKey)}"${hoverAttr} aria-label="${safeLabel}" style="${styleParts.join(';')}">${glyphs}<span class="oa-bmp-sr">${safeLabel}</span></span>`
}

export function renderBitmapTextSafe(
  mgr: GuiManager | null | undefined,
  fontKey: string,
  text: string,
  opts: BitmapTextOptions = {},
): SafeString {
  return htmlSafe(renderBitmapTextHtml(mgr, fontKey, text, opts))
}
