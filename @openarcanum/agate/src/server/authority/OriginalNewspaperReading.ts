// SPDX-License-Identifier: GPL-3.0-or-later
/** Text and native layout metadata only. A document grants no item ownership,
 * Use permission or script/default-action execution. Retail text stays local. */
import type {
  OriginalWrittenParagraph,
  OriginalNewspaperElement,
  OriginalWrittenRect,
  OriginalNewspaperEdition,
  OriginalNewspaperDocument,
} from '../../shared/written/NewspaperDocument'
export type {
  OriginalWrittenParagraph,
  OriginalNewspaperElement,
  OriginalWrittenRect,
  OriginalNewspaperEdition,
  OriginalNewspaperDocument,
} from '../../shared/written/NewspaperDocument'
const freeze = Object.freeze
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original newspaper reading: ' + detail)
}
function signed(value: number): number {
  check(Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff, 'signed32 article identity required')
  return value
}
const whitespace = /[\t\n\v\f\r ]/
/**56C9F0: atoi reads the font independently from the cursor, which skips only
 * leading digits, one style character and at most one whitespace character.
 * Preserve original newlines, tabs, CR and padding for the eventual renderer. */
export function originalWrittenParagraph(rowId: number, value: string): OriginalWrittenParagraph {
  signed(rowId)
  check(typeof value === 'string' && !value.includes('\0'), 'NUL-free text required')
  const prefix = /^[\t\n\v\f\r ]*[+-]?\d+/.exec(value)?.[0],
    font = prefix === undefined ? 0 : Number(prefix)
  check(
    Number.isInteger(font) && font >= -0x80000000 && font <= 0x7fffffff,
    'font atoi overflow is outside the verified profile',
  )
  let at = 0
  while (at < value.length && value.charCodeAt(at) >= 48 && value.charCodeAt(at) <= 57) at++
  const alignment = value[at] === 'c' || value[at] === 'C' ? 'center' : 'left'
  if (at < value.length) at++
  if (at < value.length && whitespace.test(value[at]!)) at++
  return freeze({ rowId, font, alignment, text: value.slice(at) })
}
// Executable tables005CA638/005CA6B0/005CA728; coordinates are original UI
// metadata, not a claim that a browser has reproduced TIG font measurement.
const headlineRect = freeze({ x: 186, y: 97, width: 255, height: 90 })
const columns: readonly OriginalWrittenRect[] = freeze([
  freeze({ x: 188, y: 196, width: 120, height: 175 }),
  freeze({ x: 328, y: 196, width: 120, height: 175 }),
  freeze({ x: 460, y: 103, width: 120, height: 270 }),
  freeze({ x: 592, y: 103, width: 120, height: 270 }),
])
type ElementSpec = readonly [
  font: number,
  rowId: number,
  x: number,
  y: number,
  alignment: OriginalNewspaperElement['alignment'],
]
const common: readonly ElementSpec[] = [
  [485, 0, 216, 44, 'center'],
  [485, 0, 689, 44, 'center'],
  [482, 2, 194, 76, 'left'],
  [482, 2, 712, 76, 'right'],
]
/**56C050 text selection, with a bounded filler cycle in place of the native
 * draw-until-columns-full loop. Keep all MES lookups private to admitted content. */
export function readOriginalNewspaper(
  records: ReadonlyMap<number, string>,
  articleId: number,
  edition: OriginalNewspaperEdition,
): OriginalNewspaperDocument {
  signed(articleId)
  check(edition === 'tarantian' || edition === 'vendigroth', 'known edition required')
  const specs: readonly ElementSpec[] = [
    common[0]!,
    edition === 'vendigroth' ? [815, 4, 453, 41, 'center'] : [484, 1, 453, 41, 'center'],
    common[1]!,
    common[2]!,
    [482, edition === 'vendigroth' ? 5 : 3, 449, 76, 'center'],
    common[3]!,
  ]
  const elements = freeze(
    specs.map(([font, rowId, x, y, alignment]) =>
      freeze({ rowId, font, x, y, alignment, text: records.get(rowId) ?? '' }),
    ),
  )
  const paragraph = (row: number) => (records.has(row) ? originalWrittenParagraph(row, records.get(row)!) : null)
  const headline = paragraph(articleId),
    paragraphs: OriginalWrittenParagraph[] = []
  // Native DWORD addition and signed comparison are retained, including unusual
  // signed article IDs. A gap ends the article even if later rows exist.
  const limit = (articleId + 10) | 0
  let row = (articleId + 1) | 0
  for (;;) {
    const part = paragraph(row)
    if (!part) break
    paragraphs.push(part)
    row = (row + 1) | 0
    if (row >= limit || paragraphs.length === 9) break
  }
  //56BAA0 calls4D4550: require the exact first key10, then count through999.
  //56C050 uses that count as a contiguous upper bound, not the maximum key and
  // not modulo. Preserve sparse quirks, including the missing-first-key case.
  let count = 0
  if (records.has(10)) for (const key of records.keys()) if (key >= 10 && key <= 999) count++
  let startRowId = (Math.trunc(articleId / 10) + 10) | 0
  if (startRowId >= count + 10) startRowId = 10
  const filler: OriginalWrittenParagraph[] = []
  let repeatFrom: number | null = null
  if (paragraphs.length) {
    row = startRowId
    const seen = new Map<number, number>()
    // A signed article may select a row below10 before joining the normal
    // cycle. Stop on a repeated key or a gap; never unroll an infinite filler.
    for (;;) {
      const previous = seen.get(row)
      if (previous !== undefined) {
        repeatFrom = previous
        break
      }
      const part = paragraph(row)
      if (!part) break
      seen.set(row, filler.length)
      filler.push(part)
      row = (row + 1) | 0
      if (row >= count + 10) row = 10
    }
  }
  return freeze({
    profile: 'original-newspaper-reading-v1',
    articleId,
    edition,
    elements,
    headline,
    paragraphs: freeze(paragraphs),
    headlineRect,
    columns,
    filler: freeze({ count, startRowId, repeatFrom, rows: freeze(filler) }),
  })
}
