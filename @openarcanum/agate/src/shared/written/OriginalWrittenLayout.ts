// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalWrittenParagraph, OriginalWrittenRect } from './NewspaperDocument'
import type { OriginalWrittenDocument } from './WrittenDocument'
import { measureOriginalWritten, type OriginalWrittenFontMetrics } from './OriginalWrittenFont'

export interface OriginalWrittenCursor {
  readonly paragraph: number
  readonly byte: number
}
export interface OriginalWrittenFragment {
  readonly rowId: number
  readonly font: number
  readonly alignment: OriginalWrittenParagraph['alignment']
  readonly text: string
  readonly rect: OriginalWrittenRect
}
export interface OriginalWrittenColumn {
  readonly index: number
  readonly start: OriginalWrittenCursor
  readonly next: OriginalWrittenCursor
  readonly fragments: readonly OriginalWrittenFragment[]
}
export interface OriginalWrittenLayout {
  readonly columns: readonly OriginalWrittenColumn[]
  readonly capped: boolean
}
const freeze = Object.freeze
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original written layout: ' + detail)
}

/**56C800: if the paragraph does not fit, temporarily terminate at each SPACE
 * or LF and measure the prefix. The last fitting separator is consumed. This
 * differs from the glyph wrapper's hyphen break and must remain a separate pass. */
export function fitOriginalWrittenParagraph(text: string, font: OriginalWrittenFontMetrics, rect: OriginalWrittenRect) {
  check(Number.isInteger(rect.height) && rect.height >= 0 && rect.height <= 8192, 'bounded remaining height required')
  const measurement = measureOriginalWritten(text, font, rect.width)
  if (measurement.height <= rect.height)
    return freeze({ complete: true, consumed: text.length, text, height: measurement.height })
  let consumed = 0
  for (let index = 0; index < text.length; index++) {
    if (text[index] !== ' ' && text[index] !== '\n') continue
    if (measureOriginalWritten(text.slice(0, index), font, rect.width).height > rect.height) break
    consumed = index + 1
  }
  return freeze({ complete: false, consumed, text: text.slice(0, consumed), height: rect.height })
}

/**56CB60/56CAA0/56BFC0. Page columns retain both row and BYTE continuation;
 * books advance two columns per spread, with the native100-column ceiling.
 * This produces deterministic drawing intentions, not UI or authority effects.
 * The future bitmap presenter must clip each fragment to its actual rectangle. */
export function layoutOriginalWritten(
  document: OriginalWrittenDocument,
  getFont: (id: number) => OriginalWrittenFontMetrics,
): OriginalWrittenLayout {
  check(
    document.profile === 'original-written-reading-v1' && document.paragraphs.length <= 10,
    'bounded original document required',
  )
  const columns: OriginalWrittenColumn[] = [],
    book = document.kind === 'book'
  if (document.kind === 'note' || document.kind === 'telegram') {
    const rect = document.columns[0]
    check(rect, 'literal body rectangle required')
    const text = document.paragraphs.map(row => row.text + document.separator).join('')
    //56C750 uses the fixed body font, without paragraph formatting or paging.
    const font = document.kind === 'note' ? 497 : 480
    measureOriginalWritten(text, getFont(font), rect.width)
    return freeze({
      columns: freeze([
        freeze({
          index: 0,
          start: freeze({ paragraph: 0, byte: 0 }),
          next: freeze({ paragraph: document.paragraphs.length, byte: 0 }),
          fragments: freeze([freeze({ rowId: document.startLine, font, alignment: 'left' as const, text, rect })]),
        }),
      ]),
      capped: false,
    })
  }
  check(book || document.kind === 'plaque', 'formatted text mode required')
  check(document.columns.length === (book ? 2 : 1), 'native column geometry required')
  let paragraph = 0,
    byte = 0
  for (let index = 0; index < (book ? 100 : 1); index++) {
    const start = freeze({ paragraph, byte }),
      geometry = document.columns[index % document.columns.length]!,
      fragments: OriginalWrittenFragment[] = []
    let y = geometry.y,
      height = geometry.height
    while (paragraph < document.paragraphs.length) {
      const row = document.paragraphs[paragraph]!,
        rect = freeze({ ...geometry, y, height })
      const fit = fitOriginalWrittenParagraph(row.text.slice(byte), getFont(row.font), rect)
      if (fit.complete || fit.consumed > 0)
        fragments.push(freeze({ rowId: row.rowId, font: row.font, alignment: row.alignment, text: fit.text, rect }))
      if (!fit.complete) {
        byte += fit.consumed
        break
      }
      y += fit.height
      height -= fit.height
      paragraph++
      byte = 0
    }
    columns.push(freeze({ index, start, next: freeze({ paragraph, byte }), fragments: freeze(fragments) }))
    // The original draws both book columns even if its left page ends the text.
    if (paragraph === document.paragraphs.length && (!book || index % 2 === 1)) break
  }
  return freeze({ columns: freeze(columns), capped: book && paragraph < document.paragraphs.length })
}
