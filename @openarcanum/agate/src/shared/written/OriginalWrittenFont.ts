// SPDX-License-Identifier: GPL-3.0-or-later
import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'

export interface OriginalWrittenGlyphMetrics {
  readonly width: number
  readonly height: number
  readonly advance: number
}
export interface OriginalWrittenFontMetrics {
  glyph(byte: number): OriginalWrittenGlyphMetrics
}
export interface OriginalWrittenFont extends OriginalWrittenFontMetrics {
  readonly id: number
  readonly sourceHash: string
}
export interface OriginalWrittenLine {
  readonly start: number
  readonly count: number
  readonly width: number
}
export interface OriginalWrittenMeasurement {
  readonly height: number
  readonly lineHeight: number
  readonly failed: boolean
  readonly lines: readonly OriginalWrittenLine[]
}
const freeze = Object.freeze
const fontPixels = new WeakMap<OriginalWrittenFont, DecodedArt>()
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original written font: ' + detail)
}
const decoder = new TextDecoder('windows-1252'),
  encoding = new Map<string, number>()
for (let byte = 0; byte < 256; byte++) encoding.set(decoder.decode(Uint8Array.of(byte)), byte)
/** Source strings use one UTF16 code unit per original Windows1252 byte. */
export function originalWrittenBytes(text: string): readonly number[] {
  check(typeof text === 'string' && text.length <= 20000 && !text.includes('\0'), 'bounded NUL-free text required')
  return freeze(
    Array.from(text, character => {
      const byte = encoding.get(character)
      check(byte !== undefined, 'character is outside original Windows1252')
      return byte
    }),
  )
}
/**535D10/502C40: unsigned byte-31; negative frame chooses the LAST frame,
 * oversized positive frame chooses0. TAB adds20 to advance. Hotspot.x is
 * advance; it is not interchangeable with the frame's pixel width. */
export function createOriginalWrittenFont(
  raw: Uint8Array,
  source: Readonly<{ id: number; sourceEntry: string; sha256: string }>,
): OriginalWrittenFont {
  check(
    Number.isInteger(source.id) &&
      source.id >= 0 &&
      source.id <= 8191 &&
      typeof source.sourceEntry === 'string' &&
      /^[a-f0-9]{64}$/.test(source.sha256),
    'declared font source required',
  )
  check(raw instanceof Uint8Array && raw.length > 0 && raw.length <= 4 * 1024 * 1024, 'bounded font bytes required')
  const art = parseArt(raw, source.sourceEntry)
  check(
    art.sha256 === source.sha256 &&
      art.storedRotations === 1 &&
      art.frames.length > 0 &&
      art.frames.length <= 512 &&
      art.palettes.some(p => p.slot === 0),
    'font identity/frame profile differs',
  )
  const frames = art.frames.map(frame => {
    check(
      frame.width > 0 &&
        frame.width <= 2048 &&
        frame.height > 0 &&
        frame.height <= 2048 &&
        Number.isInteger(frame.hotspot.x),
      'unsupported glyph dimensions',
    )
    return freeze({ width: frame.width, height: frame.height, advance: frame.hotspot.x })
  })
  const font = freeze({
    id: source.id,
    sourceHash: art.sha256,
    glyph(byte: number) {
      check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'unsigned character byte required')
      const index = byte - 31,
        frame = frames[index < 0 ? frames.length - 1 : index >= frames.length ? 0 : index]!
      return byte === 9 ? freeze({ ...frame, advance: frame.advance + 20 }) : frame
    },
  })
  fontPixels.set(font, art)
  return font
}
/**535C40/535390, bounded-width, unscaled/no-shadow Written font profile.
 * A space saves width before itself; a hyphen saves width after itself. The
 * break byte is consumed. Empty/trailing-LF lines still occupy a line height.
 * Native failure on an unbreakable overwide word returns measurement height0. */
function wrapOriginalWritten(bytes: readonly number[], font: OriginalWrittenFontMetrics, width: number) {
  check(Number.isInteger(width) && width > 0 && width <= 8192, 'bounded positive wrap width required')
  const lines: OriginalWrittenLine[] = []
  let start = 0
  while (true) {
    let count = 0,
      pixels = 0,
      breakpoint = -1,
      breakWidth = 0
    while (start + count < bytes.length) {
      const byte = bytes[start + count]!
      if (byte === 10) break
      const glyph = font.glyph(byte)
      check(Number.isInteger(glyph.width) && Number.isInteger(glyph.advance), 'integer glyph metrics required')
      if (byte === 32) {
        breakpoint = count
        breakWidth = pixels
      }
      if (pixels + (start + count + 1 === bytes.length ? glyph.width : glyph.advance) > width) {
        if (breakpoint < 0) return freeze({ failed: true, lines: freeze(lines) })
        count = breakpoint
        pixels = breakWidth
        break
      }
      pixels += glyph.advance
      if (byte === 45) {
        breakpoint = count
        breakWidth = pixels
      }
      count++
    }
    lines.push(freeze({ start, count, width: pixels }))
    if (start + count >= bytes.length) break
    start += count + 1
  }
  return freeze({ failed: false, lines: freeze(lines) })
}

/**535390 rejects the whole measurement on a later wrap failure. Drawing535570
 * still retains successfully drawn prefix rows; keep those outcomes separate. */
export function measureOriginalWritten(
  text: string,
  font: OriginalWrittenFontMetrics,
  width: number,
): OriginalWrittenMeasurement {
  const bytes = originalWrittenBytes(text),
    lineHeight = font.glyph(bytes[0] ?? 0).height
  check(Number.isInteger(lineHeight) && lineHeight > 0 && lineHeight <= 2048, 'glyph line height required')
  const wrapped = wrapOriginalWritten(bytes, font, width)
  return freeze({
    height: wrapped.failed ? 0 : lineHeight * wrapped.lines.length,
    lineHeight,
    failed: wrapped.failed,
    lines: wrapped.failed ? freeze([]) : wrapped.lines,
  })
}

/** Unscaled RGBA8 glyph-mask projection from a genuine captured bitmap font.
 * This owns no canvas/GPU, background, page navigation or game/UI authority.
 * Black is the ordinary Written tint; plaque mode6 selects white. Pixel index0
 * stays clear. The caller owns the returned pixels and the font retains none. */
export function rasterizeOriginalWrittenText(
  text: string,
  font: OriginalWrittenFont,
  width: number,
  height: number,
  alignment: 'left' | 'center',
  tint: 'black' | 'white',
) {
  const art = fontPixels.get(font)
  check(
    art &&
      Number.isInteger(width) &&
      width > 0 &&
      Number.isInteger(height) &&
      height >= 0 &&
      width * height <= 1024 * 1024 &&
      (alignment === 'left' || alignment === 'center') &&
      (tint === 'black' || tint === 'white'),
    'genuine font and bounded bitmap projection required',
  )
  const bytes = originalWrittenBytes(text),
    wrapped = wrapOriginalWritten(bytes, font, width),
    pixels = new Uint8ClampedArray(width * height * 4),
    palette = art.palettes.find(p => p.slot === 0)!.words
  //535570 uses SPACE height for drawing, independently of535390's first-byte
  // measurement. Only complete rows enter535850's glyph loop.
  const rowHeight = font.glyph(32).height
  for (const [lineIndex, line] of wrapped.lines.entries()) {
    const top = lineIndex * rowHeight
    if (top + rowHeight > height) break
    let left = alignment === 'center' ? Math.trunc((width - line.width) / 2) : 0
    for (let at = line.start; at < Math.min(bytes.length, line.start + line.count + 1); at++) {
      const byte = bytes[at]!
      if (byte === 10) continue
      //535850 skips the TAB blit while retaining535D10's native advance.
      if (byte === 9) {
        left += font.glyph(byte).advance
        continue
      }
      const frameIndex = byte - 31,
        frame = art.frames[frameIndex < 0 ? art.frames.length - 1 : frameIndex >= art.frames.length ? 0 : frameIndex]!
      for (let y = 0; y < Math.min(frame.height, height - top); y++)
        for (let x = Math.max(0, -left); x < Math.min(frame.width, width - left); x++) {
          const index = frame.indices[y * frame.width + x]!
          if (index === 0) continue
          const word = tint === 'white' ? palette[index]! : 0,
            output = ((top + y) * width + left + x) * 4
          pixels[output] = (word >>> 16) & 255
          pixels[output + 1] = (word >>> 8) & 255
          pixels[output + 2] = word & 255
          pixels[output + 3] = 255
        }
      left += font.glyph(byte).advance
    }
  }
  return freeze({ width, height, pixels })
}

/** UTF-8 line-wrapping measurement for localized written documents (books,
 * notes, newspapers, telegrams) without the legacy Windows-1252 byte ceiling. */
export function measureUtf8WrittenText(
  text: string,
  width: number,
  options?: Readonly<{ charWidthPx?: number; lineHeightPx?: number }>,
): OriginalWrittenMeasurement {
  check(typeof text === 'string' && text.length <= 20000 && !text.includes('\0'), 'bounded NUL-free text required')
  check(Number.isInteger(width) && width > 0 && width <= 8192, 'bounded positive wrap width required')
  const charWidth = Math.max(4, Math.round(options?.charWidthPx ?? 7))
  const lineHeight = Math.max(8, Math.round(options?.lineHeightPx ?? 14))
  const lines: OriginalWrittenLine[] = []
  let start = 0
  while (start < text.length) {
    let count = 0
    let pixels = 0
    let breakpoint = -1
    let breakWidth = 0
    while (start + count < text.length) {
      const ch = text[start + count]!
      if (ch === '\n') break
      const adv = ch === '\t' ? charWidth * 3 : charWidth
      if (ch === ' ') {
        breakpoint = count
        breakWidth = pixels
      }
      if (pixels + adv > width) {
        if (breakpoint >= 0) {
          count = breakpoint
          pixels = breakWidth
        } else if (count === 0) {
          count = 1
          pixels = adv
        }
        break
      }
      pixels += adv
      if (ch === '-') {
        breakpoint = count + 1
        breakWidth = pixels
      }
      count++
    }
    lines.push(freeze({ start, count, width: pixels }))
    start += count
    if (text[start] === '\n' || text[start] === ' ') start++
  }
  if (lines.length === 0) lines.push(freeze({ start: 0, count: 0, width: 0 }))
  return freeze({
    height: lines.length * lineHeight,
    lineHeight,
    failed: false,
    lines: freeze(lines),
  })
}
