// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMesTextMode } from '@openarcanum/original-formats/mes/OriginalMes'
import type { OriginalCalendarContent } from './OriginalCalendar'
import {
  readOriginalNewspaper,
  type OriginalNewspaperDocument,
  type OriginalNewspaperEdition,
} from './OriginalNewspaperReading'

export interface OriginalNewspaperContent {
  readonly identity: string
  readonly calendarIdentity: string
  readonly source: Readonly<{ sourceEntry: 'mes/gamenewspaper.mes'; path: string; sha256: string }>
  readonly genericArticles: readonly number[]
  headline(articleId: number): string
  /** Read-only content. Callers still need independent held-item Use admission. */
  read(articleId: number, edition?: OriginalNewspaperEdition): OriginalNewspaperDocument
}
const captures = new WeakSet<object>()
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original newspapers: ' + detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own DATA required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA field required')
    result[key] = d.value
  }
  return result
}
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
/** Native56C9F0 skips digits, one style character, then at most one space.
 * Native56CCA0 replaces LF with spaces, preserving CR and remaining padding. */
export function originalNewspaperHeadline(value: string): string {
  let at = 0
  while (at < value.length && value.charCodeAt(at) >= 48 && value.charCodeAt(at) <= 57) at++
  if (at < value.length) at++
  if (at < value.length && /[\t\n\v\f\r ]/.test(value[at]!)) at++
  return value.slice(at).replaceAll('\n', ' ')
}
function rows(bytes: Uint8Array): ReadonlyMap<number, string> {
  const result = parseOriginalMesTextMode(bytes)
  check(result.size > 0, 'empty MES')
  return result
}
export function assertOriginalNewspaperContent(value: OriginalNewspaperContent): void {
  check(captures.has(value), 'unminted newspaper content')
}
export async function loadOriginalNewspaperContent(
  input: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  calendar: OriginalCalendarContent,
): Promise<OriginalNewspaperContent | null> {
  if (input === null || input === undefined) return null
  const d = data(input, ['format', 'version', 'profile', 'calendarIdentity', 'source']),
    source = data(d.source, ['sourceEntry', 'path', 'sha256'])
  check(
    d.format === 'openarcanum-original-newspapers' &&
      d.version === 1 &&
      d.profile === 'source-arcanum-newspapers-v1' &&
      d.calendarIdentity === calendar.identity,
    'incompatible declaration/calendar',
  )
  check(
    source.sourceEntry === 'mes/gamenewspaper.mes' &&
      typeof source.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(source.sha256) &&
      typeof source.path === 'string' &&
      source.path.length > 0 &&
      source.path.length <= 1024 &&
      source.path.trim() === source.path &&
      !/[\\:\x00-\x1f\x7f]/.test(source.path) &&
      source.path.split('/').every(p => p && p !== '.' && p !== '..'),
    'invalid source reference',
  )
  const supplied = await reader.readBytes(source.path)
  check(
    supplied instanceof Uint8Array && supplied.length > 0 && supplied.length <= 1024 * 1024,
    'missing or oversized MES source',
  )
  const bytes = Buffer.from(supplied)
  check(hash(bytes) === source.sha256, 'changed MES source')
  const records = rows(bytes),
    headline = (id: number) => {
      check(Number.isInteger(id) && id >= -0x80000000 && id <= 0x7fffffff, 'signed article identity required')
      return originalNewspaperHeadline(records.get(id) ?? '')
    },
    genericArticles = [5000]
  // Native4BF330 probes5010 first and stops at the first empty decoded title;
  //5000 remains a possible result even when it has no text of its own.
  for (let id = 5010; headline(id) !== ''; id += 10) {
    check(genericArticles.length <= records.size, 'generic scan exhausted source bounds')
    genericArticles.push(id)
  }
  const capturedSource = Object.freeze({ ...source }) as OriginalNewspaperContent['source']
  const read = (id: number, edition: OriginalNewspaperEdition = 'tarantian') =>
    readOriginalNewspaper(records, id, edition)
  const content: OriginalNewspaperContent = Object.freeze({
    identity: hash(
      JSON.stringify([
        d.format,
        d.version,
        d.profile,
        'native-archive-text-mode-v1',
        d.calendarIdentity,
        capturedSource,
        hash(bytes),
        genericArticles,
      ]),
    ),
    calendarIdentity: calendar.identity,
    source: capturedSource,
    genericArticles: Object.freeze(genericArticles),
    headline,
    read,
  })
  captures.add(content)
  return content
}
