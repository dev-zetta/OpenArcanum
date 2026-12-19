// SPDX-License-Identifier: GPL-3.0-or-later
/** Original EXE 004BF390/004BF640/004BF7B0/004BFAA0 establish the row
 * iteration, Gold pair, ordered item pairs and separate buy list. Fixed bytes
 * in EXE SHA256 a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99
 * establish strtok delimiters ':' (005B67C8), ',' (005B504C), and ASCII space
 * (005A0A98), plus the buy marker ALL (005B6810). 00589CAD/00589C22 perform
 * decimal-prefix atoi with 32-bit wrapping; 0058B7A8 uppercases the buy marker.
 * This bounded ASCII reader accepts already decoded MES rows, in native MES
 * iteration order. It does not define MES brace/comment/encoding semantics.
 *
 * Private installed-DAT census found both MES members only in arcanum2.dat:
 * InvenSource.mes SHA256 7097a3d7f1994d6434086af8cab4a1d8c4f007e5918024409a3c796bb864d4c1;
 * InvenSourceBuy.mes SHA256 8a79a9314ad6ed7f8b3132bc7e84cf70c83b710cf4617665016f0c148e63e7ac.
 * The older retained InvenSource.mes SHA256 b66b9cd9640c5dff2b4018dfb5a5d8fc6e5c8f71b62f0a9dcfaeb4430ecfda17
 * differs as a file, while selected row5 has the same bytes. These are research
 * provenance references, not source admission performed by this parser. The
 * caller must bind installed VFS precedence, exact MES bytes, prototypes and
 * their resolved handles before admitting parsed content to a runtime.
 */

export interface OriginalInventorySourceMesRow {
  readonly id: number
  /** Exact ASCII MES value; do not trim or normalize whitespace. */
  readonly text: string
}
export interface OriginalInventorySourceParseOptions {
  readonly sourceEntry: string
  /** Original 00468610 checks basic-prototype range, not source availability. */
  readonly validateBasicPrototype: (prototype: number) => boolean
  /** Original 004685A0 resolution followed by 004E5470 handle validation. */
  readonly validateResolvedPrototype: (prototype: number) => boolean
}
export interface OriginalInventorySourceRecipe {
  readonly id: number
  readonly sourceEntry: string
  readonly name: string
  /** Native signed INT32 values; neither reordered nor clamped. */
  readonly gold: Readonly<{ minimum: number; maximum: number }>
  /** Each entry requires its own generation roll, including duplicates and100. */
  readonly entries: readonly Readonly<{ index: number; chance: number; prototype: number }>[]
}
export interface OriginalInventorySourceBuyList {
  readonly id: number
  readonly sourceEntry: string
  readonly all: boolean
  readonly prototypes: readonly number[]
}
export const ORIGINAL_INVENTORY_SOURCE_LIMITS = Object.freeze({ rowBytes: 1999, nameBytes: 69, entries: 300 })
export class OriginalInventorySourceError extends Error {
  readonly code = 'ORIGINAL_INVENTORY_SOURCE_INVALID'
  constructor(
    detail: string,
    readonly context: Readonly<{ sourceEntry: string; rowId?: number; entryIndex?: number }>,
  ) {
    super(
      `Original inventory source ${context.sourceEntry}${context.rowId === undefined ? '' : ` row${context.rowId}`}: ${detail}`,
    )
    this.name = 'OriginalInventorySourceError'
  }
}
type Options = OriginalInventorySourceParseOptions
function fail(detail: string, options: Pick<Options, 'sourceEntry'>, rowId?: number, entryIndex?: number): never {
  throw new OriginalInventorySourceError(detail, Object.freeze({ sourceEntry: options.sourceEntry, rowId, entryIndex }))
}
function optionsSnapshot(options: Options): Options {
  if (
    !options ||
    typeof options !== 'object' ||
    typeof options.sourceEntry !== 'string' ||
    !options.sourceEntry ||
    options.sourceEntry.length > 1024 ||
    /[\x00-\x1f\x7f]/.test(options.sourceEntry) ||
    typeof options.validateBasicPrototype !== 'function' ||
    typeof options.validateResolvedPrototype !== 'function'
  ) {
    return fail('A source entry and both synchronous prototype validators are required', { sourceEntry: '<unknown>' })
  }
  return {
    sourceEntry: options.sourceEntry,
    validateBasicPrototype: options.validateBasicPrototype,
    validateResolvedPrototype: options.validateResolvedPrototype,
  }
}
function rowSnapshot(row: OriginalInventorySourceMesRow, options: Options): OriginalInventorySourceMesRow {
  if (
    !row ||
    typeof row !== 'object' ||
    Array.isArray(row) ||
    !Number.isSafeInteger(row.id) ||
    row.id < 1 ||
    row.id > 2147483647 ||
    typeof row.text !== 'string'
  ) {
    return fail('Expected a positive INT32 MES identity and exact row text', options)
  }
  const { id, text } = row
  if (text.length > ORIGINAL_INVENTORY_SOURCE_LIMITS.rowBytes) fail('Row exceeds1999 bytes', options, id)
  if (/[\x00\x80-\uffff]/.test(text)) fail('Row is outside the bounded NUL-free ASCII source profile', options, id)
  return { id, text }
}
/** CRT strtok skips only the currently supplied delimiter and consumes exactly
 * one delimiter after a returned token. Switching ',' and ' ' is significant. */
function tokenizer(text: string): (delimiter: string) => string | null {
  let cursor = 0
  return delimiter => {
    while (cursor < text.length && text[cursor] === delimiter) cursor++
    if (cursor === text.length) return null
    const start = cursor
    while (cursor < text.length && text[cursor] !== delimiter) cursor++
    const token = text.slice(start, cursor)
    if (cursor < text.length) cursor++
    return token
  }
}
function originalAtoi(text: string): number {
  let cursor = 0,
    value = 0
  while (cursor < text.length && /[\t\n\v\f\r ]/.test(text[cursor])) cursor++
  const negative = text[cursor] === '-'
  if (negative || text[cursor] === '+') cursor++
  for (; cursor < text.length; cursor++) {
    const digit = text.charCodeAt(cursor) - 48
    if (digit < 0 || digit > 9) break
    value = (Math.imul(value, 10) + digit) | 0
  }
  return negative ? -value | 0 : value
}
function synchronousTrue(value: unknown): value is true {
  // Invalid asynchronous validators still reject synchronously below. Observe
  // their eventual rejection so it cannot escape as an unrelated later fault.
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    void Promise.resolve()
      .then(() => value)
      .catch(() => {})
  }
  return value === true
}
function validatePrototype(prototype: number, options: Options, rowId: number, entryIndex: number): void {
  if (!synchronousTrue(options.validateBasicPrototype(prototype)))
    fail(`Invalid basic prototype${prototype}`, options, rowId, entryIndex)
  if (!synchronousTrue(options.validateResolvedPrototype(prototype)))
    fail(`Cannot resolve a valid prototype handle for${prototype}`, options, rowId, entryIndex)
}
function parseRecipe(row: OriginalInventorySourceMesRow, options: Options): OriginalInventorySourceRecipe {
  const next = tokenizer(row.text),
    name = next(':')
  if (name === null) fail('Row has no name token', options, row.id)
  if (name.length > ORIGINAL_INVENTORY_SOURCE_LIMITS.nameBytes) fail('Name exceeds69 bytes', options, row.id)
  let token = next(','),
    minimum = 0,
    maximum = 0,
    firstPair = true
  const entries: { index: number; chance: number; prototype: number }[] = []
  while (token !== null) {
    if (entries.length >= ORIGINAL_INVENTORY_SOURCE_LIMITS.entries)
      fail('Row exceeds300 item entries', options, row.id, entries.length)
    const first = originalAtoi(token),
      secondToken = next(' ')
    if (secondToken === null) fail('Incomplete numeric pair', options, row.id, entries.length)
    const second = originalAtoi(secondToken)
    if (firstPair) {
      minimum = first
      maximum = second
      firstPair = false
    } else {
      validatePrototype(second, options, row.id, entries.length)
      entries.push(Object.freeze({ index: entries.length, chance: first, prototype: second }))
    }
    token = next(',')
  }
  return Object.freeze({
    id: row.id,
    sourceEntry: options.sourceEntry,
    name,
    gold: Object.freeze({ minimum, maximum }),
    entries: Object.freeze(entries),
  })
}
/** No chance/range normalization or prototype deduplication is performed. */
export function parseOriginalInventorySourceRow(
  row: OriginalInventorySourceMesRow,
  options: Options,
): OriginalInventorySourceRecipe {
  const capturedOptions = optionsSnapshot(options)
  return parseRecipe(rowSnapshot(row, capturedOptions), capturedOptions)
}
/** 004BF390 requires at least one set; 004BF640 requires identities1..N in MES
 * iteration order. The caller supplies that order; this reader never sorts. */
export function parseOriginalInventorySourceRows(
  rows: readonly OriginalInventorySourceMesRow[],
  options: Options,
): readonly OriginalInventorySourceRecipe[] {
  const capturedOptions = optionsSnapshot(options)
  if (!Array.isArray(rows) || rows.length === 0) fail('Expected at least one source set', capturedOptions)
  const capturedRows = Array.from(rows, row => rowSnapshot(row, capturedOptions))
  for (const [index, row] of capturedRows.entries())
    if (row.id !== index + 1)
      fail('Source set identities must be continuous from1 in MES order', capturedOptions, row.id)
  return Object.freeze(capturedRows.map(row => parseRecipe(row, capturedOptions)))
}
/** Buy eligibility is separate from recipe generation. ALL as the first token
 * ends parsing immediately; otherwise every ordered prototype is validated. */
export function parseOriginalInventorySourceBuyRow(
  row: OriginalInventorySourceMesRow,
  options: Options,
): OriginalInventorySourceBuyList {
  const capturedOptions = optionsSnapshot(options),
    capturedRow = rowSnapshot(row, capturedOptions),
    next = tokenizer(capturedRow.text)
  let token = next(' ')
  const all = token !== null && token.replace(/[a-z]/g, character => character.toUpperCase()) === 'ALL'
  const prototypes: number[] = []
  if (!all)
    while (token !== null) {
      if (prototypes.length >= ORIGINAL_INVENTORY_SOURCE_LIMITS.entries)
        fail('Buy row exceeds300 prototype entries', capturedOptions, capturedRow.id, prototypes.length)
      const prototype = originalAtoi(token)
      validatePrototype(prototype, capturedOptions, capturedRow.id, prototypes.length)
      prototypes.push(prototype)
      token = next(' ')
    }
  return Object.freeze({
    id: capturedRow.id,
    sourceEntry: capturedOptions.sourceEntry,
    all,
    prototypes: Object.freeze(prototypes),
  })
}
