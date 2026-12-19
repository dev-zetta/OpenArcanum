// SPDX-License-Identifier: GPL-3.0-or-later
import { originalWrittenParagraph } from './OriginalNewspaperReading'
import {
  ORIGINAL_WRITTEN_SUBTYPES,
  type OriginalWrittenDocument,
  type OriginalWrittenTextKind,
} from '../../shared/written/WrittenDocument'
import type { OriginalNewspaperElement, OriginalWrittenParagraph } from '../../shared/written/NewspaperDocument'
import {
  WRITTEN_BACKGROUNDS as backgrounds,
  WRITTEN_COLUMNS as columns,
  WRITTEN_TELEGRAM_ELEMENTS as telegramElements,
  WRITTEN_TELEGRAM_FOOTER,
} from '../../shared/written/WrittenStyle'

const freeze = Object.freeze
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original written reading: ' + detail)
}

/**56BCC0/56CB60: ten consecutive rows from start, ending at the first gap.
 * Books/plaques parse formatting; notes/telegrams retain literal digits and
 * append their separator after EVERY present row, including the last/empty row.
 * Formatted readers also retain the native signed start+10 bound. */
export function readOriginalWritten(
  records: ReadonlyMap<number, string>,
  kind: OriginalWrittenTextKind,
  startLine: number,
): OriginalWrittenDocument {
  check(
    Object.hasOwn(ORIGINAL_WRITTEN_SUBTYPES, kind),
    'known text mode required; image4 and schematic5 are different operations',
  )
  check(
    Number.isInteger(startLine) && startLine >= -0x80000000 && startLine <= 0x7fffffff,
    'signed32 start line required',
  )
  const formatted = kind === 'book' || kind === 'plaque',
    limit = (startLine + 10) | 0
  const paragraphs: OriginalWrittenParagraph[] = []
  for (let index = 0; index < 10; index++) {
    const rowId = (startLine + index) | 0
    if ((formatted && rowId >= limit) || !records.has(rowId)) break
    const value = records.get(rowId)!
    check(
      typeof value === 'string' && !value.includes('\0') && value.length <= 1999,
      'bounded NUL-free native MES field required',
    )
    paragraphs.push(
      formatted
        ? originalWrittenParagraph(rowId, value)
        : freeze({ rowId, text: value, font: kind === 'note' ? 497 : 480, alignment: 'left' }),
    )
  }
  const elements: OriginalNewspaperElement[] =
    kind === 'telegram'
      ? telegramElements.map(([font, rowId, x, y, alignment]) =>
          freeze({ font, rowId, x, y, alignment: alignment === 1 ? 'center' : 'left', text: records.get(rowId) ?? '' }),
        )
      : []
  const footer =
    kind === 'telegram'
      ? freeze({
          paragraph: freeze({ rowId: 1011, font: 481, alignment: 'left' as const, text: records.get(1011) ?? '' }),
          rect: WRITTEN_TELEGRAM_FOOTER,
        })
      : null
  return freeze({
    profile: 'original-written-reading-v1',
    kind,
    subtype: ORIGINAL_WRITTEN_SUBTYPES[kind],
    startLine,
    background: backgrounds[kind],
    paragraphs: freeze(paragraphs),
    separator: kind === 'note' ? '\n' : kind === 'telegram' ? (records.get(1012) ?? '') : '',
    columns: columns[kind],
    elements: freeze(elements),
    footer,
  })
}
