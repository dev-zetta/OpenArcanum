// SPDX-License-Identifier: GPL-3.0-or-later
import {
  ORIGINAL_WRITTEN_SUBTYPES,
  type OriginalWrittenDocument,
  type OriginalWrittenTextKind,
} from './WrittenDocument'
import {
  WRITTEN_BACKGROUNDS,
  WRITTEN_COLUMNS,
  WRITTEN_TELEGRAM_ELEMENTS,
  WRITTEN_TELEGRAM_FOOTER,
} from './WrittenStyle'
import {
  writtenArray as array,
  writtenCheck as check,
  writtenData as data,
  writtenInteger as integer,
  writtenText as text,
} from './WrittenData'
import type { OriginalWrittenParagraph, OriginalWrittenRect, OriginalNewspaperElement } from './NewspaperDocument'
const freeze = Object.freeze
function rectangle(value: unknown, expected: OriginalWrittenRect): OriginalWrittenRect {
  const r = data(value, ['x', 'y', 'width', 'height'])
  check(
    Object.keys(r).every(k => r[k] === expected[k as keyof OriginalWrittenRect]),
    'native text geometry differs',
  )
  return expected
}
/** Detached owner-private text and fixed native geometry. No URLs, asset paths,
 * authoritative fields, functions or caller-selected drawing modes cross here. */
export function readPrivateWrittenDocument(value: unknown): OriginalWrittenDocument {
  const d = data(value, [
    'profile',
    'kind',
    'subtype',
    'startLine',
    'background',
    'paragraphs',
    'separator',
    'columns',
    'elements',
    'footer',
  ])
  check(
    d.profile === 'original-written-reading-v1' &&
      typeof d.kind === 'string' &&
      Object.hasOwn(ORIGINAL_WRITTEN_SUBTYPES, d.kind),
    'unknown written mode',
  )
  const kind = d.kind as OriginalWrittenTextKind,
    startLine = integer(d.startLine),
    subtype = ORIGINAL_WRITTEN_SUBTYPES[kind]
  check(d.subtype === subtype && d.background === WRITTEN_BACKGROUNDS[kind], 'written mode identity differs')
  const paragraph = (v: unknown): OriginalWrittenParagraph => {
    const p = data(v, ['rowId', 'font', 'alignment', 'text'])
    check(p.alignment === 'left' || p.alignment === 'center', 'invalid text alignment')
    return freeze({
      rowId: integer(p.rowId),
      font: integer(p.font, 0, 8191),
      alignment: p.alignment,
      text: text(p.text),
    })
  }
  const paragraphs = array(d.paragraphs, 10).map(paragraph),
    formatted = kind === 'book' || kind === 'plaque'
  check(!paragraphs.some((p, i) => p.rowId !== ((startLine + i) | 0)), 'nonconsecutive text rows')
  check(!formatted || !paragraphs.length || startLine < ((startLine + 10) | 0), 'signed paragraph range differs')
  if (!formatted)
    check(
      paragraphs.every(p => p.font === (kind === 'note' ? 497 : 480) && p.alignment === 'left'),
      'literal mode font differs',
    )
  const separator = text(d.separator)
  check(kind === 'telegram' || separator === (kind === 'note' ? '\n' : ''), 'text separator differs')
  const columns = array(d.columns, 2).map((v, i) => {
    const expected = WRITTEN_COLUMNS[kind][i]
    check(expected, 'extra native text column')
    return rectangle(v, expected)
  })
  check(columns.length === WRITTEN_COLUMNS[kind].length, 'missing native text column')
  const elements = array(d.elements, 11).map((v, i): OriginalNewspaperElement => {
    const e = data(v, ['rowId', 'font', 'alignment', 'x', 'y', 'text']),
      spec = WRITTEN_TELEGRAM_ELEMENTS[i]
    check(
      kind === 'telegram' &&
        spec &&
        e.font === spec[0] &&
        e.rowId === spec[1] &&
        e.x === spec[2] &&
        e.y === spec[3] &&
        e.alignment === (spec[4] === 1 ? 'center' : 'left'),
      'telegram masthead differs',
    )
    return freeze({
      rowId: spec[1],
      font: spec[0],
      alignment: spec[4] === 1 ? 'center' : 'left',
      x: spec[2],
      y: spec[3],
      text: text(e.text),
    })
  })
  check(elements.length === (kind === 'telegram' ? 11 : 0), 'written masthead count differs')
  let footer: OriginalWrittenDocument['footer'] = null
  if (kind === 'telegram') {
    const f = data(d.footer, ['paragraph', 'rect']),
      p = paragraph(f.paragraph)
    check(p.rowId === 1011 && p.font === 481 && p.alignment === 'left', 'telegram disclaimer differs')
    footer = freeze({ paragraph: p, rect: rectangle(f.rect, WRITTEN_TELEGRAM_FOOTER) })
  } else check(d.footer === null, 'unexpected written footer')
  return freeze({
    profile: d.profile,
    kind,
    subtype,
    startLine,
    background: WRITTEN_BACKGROUNDS[kind],
    paragraphs: freeze(paragraphs),
    separator,
    columns: freeze(columns),
    elements: freeze(elements),
    footer,
  })
}
