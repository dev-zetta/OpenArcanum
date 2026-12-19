// SPDX-License-Identifier: GPL-3.0-or-later
import {
  assertOriginalWrittenAssets,
  type OriginalWrittenAssets,
  type WrittenBitmap,
} from '../shared/written/OriginalWrittenAssets'
import { readWrittenPresentationDocument, type WrittenPresentationDocument } from '../shared/written/WrittenImage'
import { layoutOriginalWritten, type OriginalWrittenLayout } from '../shared/written/OriginalWrittenLayout'
import { measureOriginalWritten, rasterizeOriginalWrittenText } from '../shared/written/OriginalWrittenFont'
import { WRITTEN_BITMAP } from '../shared/written/WrittenStyle'
import type { OriginalWrittenRect } from '../shared/written/NewspaperDocument'

export interface WrittenPages {
  readonly document: WrittenPresentationDocument
  readonly count: number
  spread(index: number): Readonly<{ bitmap: WrittenBitmap; text: string }>
}
/** Original bitmap composition. Pagination stays local presentation; requesting
 * another spread never invokes a Use hook or writes authoritative script state. */
export function prepareWrittenPages(assets: OriginalWrittenAssets, value: unknown): WrittenPages {
  assertOriginalWrittenAssets(assets)
  const document = readWrittenPresentationDocument(value)
  assets.validateDocument(document)
  if (document.kind === 'image')
    return Object.freeze({
      document,
      count: 1,
      spread(index: number) {
        if (index !== 0) throw Error('Written image has one page')
        assertOriginalWrittenAssets(assets)
        return Object.freeze({ bitmap: assets.image(document.imageId), text: 'Illustration' })
      },
    })
  const layout: OriginalWrittenLayout = layoutOriginalWritten(document, id => assets.font(id)),
    count = document.kind === 'book' ? Math.max(1, layout.columns.length / 2) : 1
  return Object.freeze({
    document,
    count,
    spread(index: number) {
      if (!Number.isInteger(index) || index < 0 || index >= count) throw Error('Written spread is outside the document')
      assertOriginalWrittenAssets(assets)
      const bitmap = assets.background(document.background),
        text: string[] = []
      const blit = (source: WrittenBitmap, left: number, top: number) => {
        for (let y = Math.max(0, -top); y < Math.min(source.height, bitmap.height - top); y++)
          for (let x = Math.max(0, -left); x < Math.min(source.width, bitmap.width - left); x++) {
            const from = (y * source.width + x) * 4
            if (source.pixels[from + 3] === 0) continue
            const to = ((top + y) * bitmap.width + left + x) * 4
            bitmap.pixels.set(source.pixels.subarray(from, from + 4), to)
          }
      }
      const draw = (body: string, fontId: number, alignment: 'left' | 'center', rect: OriginalWrittenRect) => {
        const raster = rasterizeOriginalWrittenText(
          body,
          assets.font(fontId),
          rect.width,
          rect.height,
          alignment,
          document.kind === 'plaque' ? 'white' : 'black',
        )
        blit(raster, rect.x - WRITTEN_BITMAP.x, rect.y - WRITTEN_BITMAP.y)
        if (body) text.push(body)
      }
      for (const element of document.elements) {
        const font = assets.font(element.font),
          measurement = measureOriginalWritten(element.text, font, WRITTEN_BITMAP.width)
        const width = Math.max(
          1,
          Math.min(WRITTEN_BITMAP.width, measurement.lines.reduce((n, line) => Math.max(n, line.width), 0) + 1),
        )
        const x = element.alignment === 'center' ? element.x - Math.trunc(width / 2) : element.x
        draw(element.text, element.font, 'left', {
          x,
          y: element.y,
          width,
          height: Math.min(WRITTEN_BITMAP.height, Math.max(1, measurement.height)),
        })
      }
      if (document.footer)
        draw(
          document.footer.paragraph.text,
          document.footer.paragraph.font,
          document.footer.paragraph.alignment,
          document.footer.rect,
        )
      for (const column of layout.columns.slice(
        document.kind === 'book' ? index * 2 : 0,
        document.kind === 'book' ? index * 2 + 2 : 1,
      ))
        for (const fragment of column.fragments) draw(fragment.text, fragment.font, fragment.alignment, fragment.rect)
      return Object.freeze({ bitmap, text: text.join('\n') })
    },
  })
}
export function writtenBitmapUrl(bitmap: WrittenBitmap): string {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Written reader canvas is unavailable')
  const image = ctx.createImageData(bitmap.width, bitmap.height)
  image.data.set(bitmap.pixels)
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
