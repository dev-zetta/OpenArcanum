// SPDX-License-Identifier: GPL-3.0-or-later
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import type { OriginalNewspaperDocument } from '../shared/written/NewspaperDocument'
export const ORIGINAL_NEWSPAPER_GLYPH_FONT_SHA256 = '830eba270cd8e6dfc00da1754750b82b4f0c075d12ed437ee666402892d089ee'
export interface NewspaperGlyphImage {
  readonly rowId: number
  readonly src: string
  readonly width: number
  readonly height: number
}
export interface NewspaperGlyphRaster {
  readonly rowId: number
  readonly pixels: Uint8ClampedArray
  readonly width: number
  readonly height: number
}
const glyphRows = (doc: OriginalNewspaperDocument) =>
  [...(doc.headline ? [doc.headline] : []), ...doc.paragraphs, ...doc.filler.rows].filter(row => row.font === 488)
/**535D10 uses byte-31, so digit6 selects frame23, not frame6/54.
 *56C800's black font tint makes nonzero mask pixels black; index0 stays clear. */
export function rasterizeNewspaperGlyphs(
  raw: Uint8Array,
  doc: OriginalNewspaperDocument,
): readonly NewspaperGlyphRaster[] {
  const art = parseArt(raw, 'art/interface/NewsIconsFont.ART')
  if (art.sha256 !== ORIGINAL_NEWSPAPER_GLYPH_FONT_SHA256 || art.storedRotations !== 1)
    throw new Error('Newspaper glyph font differs from the declared original profile')
  return Object.freeze(
    glyphRows(doc).map(row => {
      if (!/^[0-6]$/.test(row.text)) throw new Error('Newspaper illustration needs its original digit glyph')
      const frame = art.frames[row.text.charCodeAt(0) - 31]
      if (!frame || frame.width < 1 || frame.width > 200 || frame.height < 1 || frame.height > 200)
        throw new Error('Invalid newspaper glyph frame')
      const pixels = new Uint8ClampedArray(frame.width * frame.height * 4)
      for (let i = 0; i < frame.indices.length; i++) if (frame.indices[i] !== 0) pixels[i * 4 + 3] = 255
      return Object.freeze({ rowId: row.rowId, width: frame.width, height: frame.height, pixels })
    }),
  )
}
function image(raster: NewspaperGlyphRaster): string {
  const canvas = document.createElement('canvas')
  canvas.width = raster.width
  canvas.height = raster.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Newspaper illustration canvas is unavailable')
  const data = ctx.createImageData(raster.width, raster.height)
  data.data.set(raster.pixels)
  ctx.putImageData(data, 0, 0)
  return canvas.toDataURL('image/png')
}
/** Local, fixed-path, byte-checked content only. No network-supplied image URL
 * or retail asset is embedded in redistributable source. */
export async function loadClientNewspaperGlyphs(
  loader: { loadFile(path: string): Promise<unknown> },
  doc: OriginalNewspaperDocument,
): Promise<readonly NewspaperGlyphImage[]> {
  if (!glyphRows(doc).length) return Object.freeze([])
  const raw = await loader.loadFile('source/newspapers/NewsIconsFont.ART')
  if (!(raw instanceof Uint8Array) || raw.length > 1024 * 1024)
    throw new Error('Missing original newspaper illustration font')
  return Object.freeze(
    rasterizeNewspaperGlyphs(raw, doc).map(raster =>
      Object.freeze({ rowId: raster.rowId, width: raster.width, height: raster.height, src: image(raster) }),
    ),
  )
}
