// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type {
  OriginalNewspaperDocument,
  OriginalWrittenParagraph,
  OriginalWrittenRect,
  OriginalNewspaperElement,
} from './NewspaperDocument'
const freeze = Object.freeze
function fail(): never {
  throw new Error('Invalid private newspaper document')
}
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail()
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) fail()
    result[key] = d.value
  }
  return result
}
function number(value: unknown, low = -0x80000000, high = 0x7fffffff): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < low || value > high) fail()
  return value
}
function array(value: unknown, maximum: number): unknown[] {
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) fail()
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!Number.isInteger(length) || length < 0 || length > maximum || Reflect.ownKeys(value).length !== length + 1)
    fail()
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail()
    result.push(d.value)
  }
  return result
}
/** Exact, bounded and detached owner-private text. It cannot carry HTML,
 * asset paths, authoritative item fields or callbacks into the renderer. */
export function readPrivateNewspaperDocument(value: unknown): OriginalNewspaperDocument {
  const d = object(value, [
    'profile',
    'articleId',
    'edition',
    'elements',
    'headline',
    'paragraphs',
    'headlineRect',
    'columns',
    'filler',
  ])
  if (d.profile !== 'original-newspaper-reading-v1' || (d.edition !== 'tarantian' && d.edition !== 'vendigroth')) fail()
  const articleId = number(d.articleId),
    edition = d.edition
  let budget = 1024 * 1024
  const text = (v: unknown): string => {
    if (typeof v !== 'string' || v.includes('\0') || (budget -= v.length) < 0) fail()
    return v
  }
  const paragraph = (v: unknown): OriginalWrittenParagraph => {
    const r = object(v, ['rowId', 'font', 'alignment', 'text'])
    if (r.alignment !== 'left' && r.alignment !== 'center') fail()
    return freeze({ rowId: number(r.rowId), font: number(r.font), alignment: r.alignment, text: text(r.text) })
  }
  const rect = (v: unknown): OriginalWrittenRect => {
    const r = object(v, ['x', 'y', 'width', 'height'])
    return freeze({
      x: number(r.x, 0, 10000),
      y: number(r.y, 0, 10000),
      width: number(r.width, 1, 10000),
      height: number(r.height, 1, 10000),
    })
  }
  const headline = d.headline === null ? null : paragraph(d.headline),
    paragraphs = array(d.paragraphs, 9).map(paragraph)
  if ((headline && headline.rowId !== articleId) || paragraphs.some((r, i) => r.rowId !== ((articleId + i + 1) | 0)))
    fail()
  const elements = array(d.elements, 6).map((v): OriginalNewspaperElement => {
    const r = object(v, ['rowId', 'font', 'alignment', 'x', 'y', 'text'])
    if (r.alignment !== 'left' && r.alignment !== 'center' && r.alignment !== 'right') fail()
    return freeze({
      rowId: number(r.rowId),
      font: number(r.font),
      alignment: r.alignment,
      x: number(r.x, 0, 10000),
      y: number(r.y, 0, 10000),
      text: text(r.text),
    })
  })
  if (elements.length !== 6) fail()
  const columns = array(d.columns, 4).map(rect)
  if (columns.length !== 4) fail()
  const f = object(d.filler, ['count', 'startRowId', 'repeatFrom', 'rows']),
    count = number(f.count, 0, 990),
    startRowId = number(f.startRowId),
    rows = array(f.rows, 1000).map(paragraph),
    repeatFrom = f.repeatFrom === null ? null : number(f.repeatFrom, 0, rows.length - 1)
  if (
    (!paragraphs.length && (rows.length || repeatFrom !== null)) ||
    (rows.length && rows[0]!.rowId !== startRowId) ||
    new Set(rows.map(r => r.rowId)).size !== rows.length
  )
    fail()
  const next = (row: number) => (((row + 1) | 0) >= count + 10 ? 10 : (row + 1) | 0)
  if (
    rows.some((r, i) => i > 0 && r.rowId !== next(rows[i - 1]!.rowId)) ||
    (repeatFrom !== null && (!rows.length || next(rows.at(-1)!.rowId) !== rows[repeatFrom]!.rowId))
  )
    fail()
  return freeze({
    profile: d.profile,
    articleId,
    edition,
    elements: freeze(elements),
    headline,
    paragraphs: freeze(paragraphs),
    headlineRect: rect(d.headlineRect),
    columns: freeze(columns),
    filler: freeze({ count, startRowId, repeatFrom, rows: freeze(rows) }),
  })
}
