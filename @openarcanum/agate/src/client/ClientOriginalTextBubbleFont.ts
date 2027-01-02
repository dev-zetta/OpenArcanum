// SPDX-License-Identifier: GPL-3.0-or-later
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { BufferImageSource, Rectangle, Texture } from 'pixi.js'
import { ORIGINAL_TEXT_BUBBLE_RGB, type OriginalTextBubbleRect } from '../shared/scripting/OriginalTextBubble'

import { ORIGINAL_TEXT_BUBBLE_FONT229_SHA256 } from '../shared/render/OriginalFloatingSpeech'
export { ORIGINAL_TEXT_BUBBLE_FONT229_SHA256 } from '../shared/render/OriginalFloatingSpeech'
export interface OriginalTextBubbleRaster {
  readonly pixels: Uint8Array
  readonly content: OriginalTextBubbleRect
}
export interface OriginalTextBubbleBitmapFont {
  readonly sourceHash: string
  rasterize(text: string, style: number): OriginalTextBubbleRaster
  dispose(): void
}
interface Glyph {
  width: number
  height: number
  advance: number
  indices: Uint8Array
}
interface FontData {
  disposed: boolean
  glyphs: Glyph[] | null
  palette: Uint32Array | null
  utf8Rasterize?: ((text: string, style: number) => OriginalTextBubbleRaster) | null
}
const fonts = new WeakMap<OriginalTextBubbleBitmapFont, FontData>()
const invalid = (why: string): never => {
  throw new Error('Original text-bubble font: ' + why)
}
/** Explicit RGBA8 projection of 52C7C0's unsigned integer product table.
 * Other native display channel widths/formats are not admitted by this owner. */
const product = (a: number, b: number) => Math.floor((a * b) / 255)

/** Canonical ART intake for an explicitly declared ASCII bitmap font. It uses
 * native frame=byte-31 and frame.hotspot.x as advance; it supplies no Unicode
 * shaping, CSS fallback or Source authority. Mod font hashes are explicit. */
export function createOriginalTextBubbleAsciiFont(
  raw: Uint8Array,
  source: Readonly<{ sourceEntry: string; sourceHash: string }>,
): OriginalTextBubbleBitmapFont {
  if (
    !(raw instanceof Uint8Array) ||
    raw.byteLength > 4 * 1024 * 1024 ||
    !source ||
    typeof source.sourceEntry !== 'string' ||
    !source.sourceEntry ||
    source.sourceEntry.length > 1024 ||
    !/^[0-9a-f]{64}$/.test(source.sourceHash)
  )
    return invalid('bounded declared source required')
  const art = parseArt(raw, source.sourceEntry)
  if (
    art.sha256 !== source.sourceHash ||
    art.storedRotations !== 1 ||
    art.header.framesPerRotation < 96 ||
    art.header.framesPerRotation > 512 ||
    !art.palettes.some(value => value.slot === 0)
  )
    return invalid('source hash or ASCII frame profile differs')
  const palette = art.palettes.find(value => value.slot === 0)!,
    glyphs: Glyph[] = []
  for (let code = 32; code <= 126; code++) {
    const frame = art.frames[code - 31]!
    if (
      !frame ||
      frame.rotation !== 0 ||
      frame.width < 1 ||
      frame.width > 200 ||
      frame.height < 1 ||
      frame.height > 200 ||
      frame.hotspot.x < 1 ||
      frame.hotspot.x > 200
    )
      return invalid('glyph dimensions or advance are unsupported')
    glyphs[code] = {
      width: frame.width,
      height: frame.height,
      advance: frame.hotspot.x,
      indices: Uint8Array.from(frame.indices),
    }
  }
  const data: FontData = { disposed: false, glyphs, palette: Uint32Array.from(palette.words) }
  const font: OriginalTextBubbleBitmapFont = Object.freeze({
    sourceHash: art.sha256,
    rasterize(text: string, style: number) {
      return rasterize(data, text, style)
    },
    dispose() {
      if (!data.disposed) {
        data.disposed = true
        data.glyphs = null
        data.palette = null
      }
    },
  })
  fonts.set(font, data)
  return font
}
export function createOriginalTextBubbleFont229(raw: Uint8Array): OriginalTextBubbleBitmapFont {
  return createOriginalTextBubbleAsciiFont(raw, {
    sourceEntry: 'art/interface/flare12font.art',
    sourceHash: ORIGINAL_TEXT_BUBBLE_FONT229_SHA256,
  })
}

export interface Utf8TextBubbleFontOptions {
  readonly fontFamily?: string
  readonly fontSizePx?: number
  readonly lineHeightPx?: number
}

/** Pan-European UTF-8 Canvas2D rasterizer implementing OriginalTextBubbleBitmapFont.
 * Renders arbitrary Unicode (Latin-Ext, Greek, Cyrillic, etc.) into the same
 * 200x200 RGBA8 buffer with centered word-wrap, 1px drop shadow, and native
 * ORIGINAL_TEXT_BUBBLE_RGB palette colors. */
export function createUtf8TextBubbleFont(options: Utf8TextBubbleFontOptions = {}): OriginalTextBubbleBitmapFont {
  const fontFamily = options.fontFamily ?? '"OA Sans", "Noto Sans", system-ui, sans-serif'
  const fontSizePx = Math.max(8, Math.min(24, Math.round(options.fontSizePx ?? 12)))
  const lineHeightPx = Math.max(fontSizePx + 1, Math.min(32, Math.round(options.lineHeightPx ?? fontSizePx + 2)))
  const fontSpec = `600 ${fontSizePx}px ${fontFamily}`

  const canvas =
    typeof document !== 'undefined'
      ? document.createElement('canvas')
      : typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(200, 200)
        : null
  if (canvas) {
    canvas.width = 200
    canvas.height = 200
  }
  const ctx = canvas ? (canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null) : null

  const utf8Rasterize = (text: string, style: number): OriginalTextBubbleRaster => {
    if (
      typeof text !== 'string' ||
      text.length < 1 ||
      text.length > 4096 ||
      !Number.isInteger(style) ||
      style < 0 ||
      style > 3
    ) {
      return invalid('text or style is unsupported')
    }
    const maxWidth = 196
    const measure = (segment: string): number =>
      ctx ? ctx.measureText(segment).width : segment.length * Math.round(fontSizePx * 0.56)

    if (ctx) {
      ctx.font = fontSpec
      ctx.textBaseline = 'top'
      ctx.textAlign = 'left'
    }

    const lines: string[] = []
    for (const rawLine of text.split('\n')) {
      const words = rawLine.split(/\s+/).filter(Boolean)
      if (words.length === 0) {
        lines.push('')
        continue
      }
      let current = ''
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word
        if (!current || measure(candidate) <= maxWidth) {
          current = candidate
        } else {
          lines.push(current)
          current = word
        }
      }
      if (current) lines.push(current)
    }

    const visibleLines = lines.slice(0, Math.max(1, Math.floor(198 / lineHeightPx)))
    const rgb = ORIGINAL_TEXT_BUBBLE_RGB[style] ?? [255, 255, 255]
    let minX = 200
    let maxW = 0
    let maxY = 0

    if (ctx) {
      ctx.clearRect(0, 0, 200, 200)
      ctx.font = fontSpec
      ctx.textBaseline = 'top'
      ctx.textAlign = 'left'
      for (let i = 0; i < visibleLines.length; i++) {
        const lineText = visibleLines[i]!
        const lineW = Math.min(198, Math.ceil(measure(lineText)))
        const left = Math.max(1, Math.trunc((200 - lineW) / 2))
        const top = i * lineHeightPx
        minX = Math.min(minX, left)
        maxW = Math.max(maxW, lineW)
        maxY = top + lineHeightPx
        ctx.fillStyle = 'rgb(10, 10, 10)'
        ctx.fillText(lineText, left + 1, top + 1, 198)
        ctx.fillStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
        ctx.fillText(lineText, left, top, 198)
      }
      const img = ctx.getImageData(0, 0, 200, 200)
      return Object.freeze({
        pixels: new Uint8Array(img.data.buffer.slice(0)),
        content: Object.freeze({
          x: minX < 200 ? minX : 0,
          y: 0,
          width: Math.min(200, maxW + 2),
          height: Math.min(200, maxY + 2),
        }),
      })
    }

    // Headless fallback when no Canvas2D is present (e.g. Node unit tests)
    for (let i = 0; i < visibleLines.length; i++) {
      const lineW = Math.min(198, Math.ceil(measure(visibleLines[i]!)))
      const left = Math.max(1, Math.trunc((200 - lineW) / 2))
      minX = Math.min(minX, left)
      maxW = Math.max(maxW, lineW)
      maxY = (i + 1) * lineHeightPx
    }
    return Object.freeze({
      pixels: new Uint8Array(200 * 200 * 4),
      content: Object.freeze({
        x: minX < 200 ? minX : 0,
        y: 0,
        width: Math.min(200, maxW + 2),
        height: Math.min(200, maxY + 2),
      }),
    })
  }

  const data: FontData = { disposed: false, glyphs: null, palette: null, utf8Rasterize }
  const font: OriginalTextBubbleBitmapFont = Object.freeze({
    sourceHash: '0'.repeat(64),
    rasterize(text: string, style: number) {
      return rasterize(data, text, style)
    },
    dispose() {
      if (!data.disposed) {
        data.disposed = true
        data.utf8Rasterize = null
      }
    },
  })
  fonts.set(font, data)
  return font
}
function rasterize(data: FontData, text: string, style: number): OriginalTextBubbleRaster {
  if (data.disposed) return invalid('font retired')
  if (data.utf8Rasterize) return data.utf8Rasterize(text, style)
  if (!data.glyphs || !data.palette) return invalid('font retired')
  if (
    typeof text !== 'string' ||
    text.length < 1 ||
    text.length > 4096 ||
    !Number.isInteger(style) ||
    style < 0 ||
    style > 3
  )
    return invalid('text or style is unsupported')
  const codes: number[] = []
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code !== 10 && (code < 32 || code > 126)) return invalid('only printable ASCII and LF are admitted')
    codes.push(code)
  }
  const glyphs = data.glyphs,
    palette = data.palette,
    lineHeight = glyphs[32]!.height
  // 535C40: last byte tests pixel width, intermediate bytes test advance;
  // spaces save width before themselves, hyphens save it after themselves.
  const line = (start: number) => {
    let count = 0,
      width = 0,
      breakpoint = -1,
      breakWidth = 0
    while (start + count < codes.length) {
      const code = codes[start + count]!
      if (code === 10) return { count, width }
      const glyph = glyphs[code]!
      if (code === 32) {
        breakpoint = count
        breakWidth = width
      }
      if (width + (start + count + 1 === codes.length ? glyph.width : glyph.advance) > 200) {
        if (breakpoint < 0) return invalid('unbreakable native line has no admitted dirty rectangle')
        return { count: breakpoint, width: breakWidth }
      }
      width += glyph.advance
      if (code === 45) {
        breakpoint = count
        breakWidth = width
      }
      count++
    }
    return { count, width }
  }
  const rgb = new Uint32Array(200 * 200)
  rgb.fill(0xff0000) // 4D5B80/5200F0: native clear AND color key are red.
  let minimumX = 200,
    maximumWidth = 0,
    maximumY = 0
  for (let pass = 1; pass >= 0; pass--) {
    const color = pass ? [10, 10, 10] : ORIGINAL_TEXT_BUBBLE_RGB[style]!
    let start = 0,
      top = 0
    while (200 - top >= lineHeight) {
      const part = line(start),
        centered = Math.trunc((200 - part.width) / 2)
      minimumX = Math.min(minimumX, centered)
      maximumWidth = Math.max(maximumWidth, part.width)
      let left = centered + pass
      for (let index = start; index < Math.min(codes.length, start + part.count + 1); index++) {
        const code = codes[index]!
        if (code === 10) continue
        const glyph = glyphs[code]!
        for (let y = 0; y < glyph.height; y++)
          for (let x = 0; x < glyph.width; x++) {
            const value = glyph.indices[y * glyph.width + x]!,
              dx = left + x,
              dy = top + pass + y
            if (!value || dx < 0 || dy < 0 || dx >= 200 || dy >= 200) continue
            const word = palette[value]!
            rgb[dy * 200 + dx] =
              product((word >>> 16) & 255, color[0]!) * 65536 +
              product((word >>> 8) & 255, color[1]!) * 256 +
              product(word & 255, color[2]!)
          }
        left += glyph.advance
      }
      top += lineHeight
      maximumY = top
      if (start + part.count >= codes.length) break
      start += part.count + 1
    }
  }
  const pixels = new Uint8Array(200 * 200 * 4)
  for (let index = 0; index < rgb.length; index++) {
    const value = rgb[index]!
    // Convert final keyed pixels after both passes: a foreground key-colored
    // write can erase a shadow. Source index0 alone is not the final alpha rule.
    if (value === 0xff0000) continue
    const at = index * 4
    pixels[at] = value >>> 16
    pixels[at + 1] = value >>> 8
    pixels[at + 2] = value
    pixels[at + 3] = 255
  }
  return Object.freeze({
    pixels,
    content: Object.freeze({ x: minimumX, y: 0, width: maximumWidth + 1, height: maximumY + 2 }),
  })
}

/** Own one real 200x200 upload buffer. The eventual eight-slot controller owns
 * these leases and must dispose them on its renderer/session/map retirement. */
export function createOriginalTextBubbleBitmapBuffer(font: OriginalTextBubbleBitmapFont) {
  const data = fonts.get(font)
  if (!data || data.disposed) return invalid('genuine live bitmap font required')
  const source = new BufferImageSource({
    resource: new Uint8Array(200 * 200 * 4),
    width: 200,
    height: 200,
    resolution: 1,
    format: 'rgba8unorm',
    alphaMode: 'no-premultiply-alpha',
    scaleMode: 'nearest',
  })
  const texture = new Texture({ source, frame: new Rectangle(0, 0, 200, 200), orig: new Rectangle(0, 0, 200, 200) })
  let disposed = false,
    writing = false,
    content: OriginalTextBubbleRect | null = null
  const dispose = () => {
    if (!disposed) {
      disposed = true
      content = null
      texture.destroy(true)
    }
  }
  return Object.freeze({
    texture,
    get content() {
      return content
    },
    get disposed() {
      return disposed
    },
    dispose,
    write(text: string, style: number): OriginalTextBubbleRect {
      if (disposed || texture.destroyed || source.destroyed) return invalid('buffer retired')
      if (writing) return invalid('reentrant buffer write is unsupported')
      // Validate/rasterize before entering the active write so invalid text keeps
      // the prior completed image and content exactly intact.
      const result = rasterize(data, text, style)
      writing = true
      try {
        source.resource = result.pixels
        content = result.content
        source.update()
        if (disposed || texture.destroyed || source.destroyed) return invalid('buffer superseded during upload')
        if (source.resource !== result.pixels || content !== result.content)
          return invalid('buffer content changed during upload')
        return result.content
      } catch (error) {
        try {
          dispose()
        } catch (cleanup) {
          throw new AggregateError([error, cleanup], 'Original text-bubble buffer cleanup failed')
        }
        throw error
      } finally {
        writing = false
      }
    },
  })
}
