// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMesTextMode } from '@openarcanum/original-formats/mes/OriginalMes'
import { readOriginalWritten } from './OriginalWrittenReading'
import type { OriginalWrittenDocument, OriginalWrittenTextKind } from '../../shared/written/WrittenDocument'

export interface OriginalWrittenSource {
  readonly sourceEntry: string
  readonly path: string
  readonly sha256: string
}
export interface OriginalWrittenContent {
  readonly identity: string
  readonly sources: Readonly<Record<OriginalWrittenTextKind, OriginalWrittenSource>>
  read(kind: OriginalWrittenTextKind, startLine: number): OriginalWrittenDocument
}
const captures = new WeakSet<object>(),
  kinds = ['book', 'note', 'telegram', 'plaque'] as const
const entries = Object.freeze({
  book: 'mes/gamebook.mes',
  note: 'mes/gamenote.mes',
  telegram: 'mes/gametelegram.mes',
  plaque: 'mes/gameplaque.mes',
})
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original written content: ' + detail)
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
    const field = Object.getOwnPropertyDescriptor(value, key)
    check(field && Object.hasOwn(field, 'value') && field.enumerable, 'own DATA field required')
    result[key] = field.value
  }
  return result
}
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
export function assertOriginalWrittenContent(value: OriginalWrittenContent): void {
  check(captures.has(value), 'uncaptured content')
}
/** Immutable byte-backed source catalog with native archive rt projection.
 * It supplies text, not bitmap assets, UI permission, item
 * ownership or Use dispatch. Preserve that distinction at runtime integration. */
export async function loadOriginalWrittenContent(
  input: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalWrittenContent | null> {
  if (input === null || input === undefined) return null
  const d = data(input, ['format', 'version', 'profile', 'sources']),
    supplied = data(d.sources, kinds)
  check(
    d.format === 'openarcanum-original-written-content' && d.version === 1 && d.profile === 'source-arcanum-written-v1',
    'incompatible source declaration',
  )
  // Capture every reference before awaiting a supplier. Caller edits during an
  // asynchronous read cannot change which next catalog gets admitted.
  const sources = Object.fromEntries(
    kinds.map(kind => {
      const r = data(supplied[kind], ['sourceEntry', 'path', 'sha256'])
      check(
        r.sourceEntry === entries[kind] &&
          typeof r.sha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(r.sha256) &&
          typeof r.path === 'string' &&
          r.path.length > 0 &&
          r.path.length <= 1024 &&
          r.path.trim() === r.path &&
          !/[\\:\x00-\x1f\x7f]/.test(r.path) &&
          r.path.split('/').every(part => part && part !== '.' && part !== '..'),
        'invalid source reference',
      )
      return [kind, Object.freeze({ ...r }) as unknown as OriginalWrittenSource]
    }),
  ) as Record<OriginalWrittenTextKind, OriginalWrittenSource>
  const records = new Map<OriginalWrittenTextKind, ReadonlyMap<number, string>>()
  for (const kind of kinds) {
    const ref = sources[kind],
      supplied = await reader.readBytes(ref.path)
    check(
      supplied instanceof Uint8Array && supplied.length > 0 && supplied.length <= 1024 * 1024,
      'missing or oversized MES source',
    )
    const bytes = Buffer.from(supplied)
    check(hash(bytes) === ref.sha256, 'changed MES source')
    const rows = parseOriginalMesTextMode(bytes)
    check(rows.size > 0, 'empty MES source')
    records.set(kind, rows)
  }
  const content: OriginalWrittenContent = Object.freeze({
    identity: hash(
      JSON.stringify([
        d.format,
        d.version,
        d.profile,
        'native-archive-text-mode-v1',
        kinds.map(kind => [kind, sources[kind]]),
      ]),
    ),
    sources: Object.freeze(sources),
    read(kind: OriginalWrittenTextKind, startLine: number) {
      const rows = records.get(kind)
      check(rows, 'unsupported text kind')
      return readOriginalWritten(rows, kind, startLine)
    },
  })
  captures.add(content)
  return content
}
