// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'

export interface DialogueSourceLocation {
  /** Byte offset of the opening brace, relative to the supplied byte view. */
  readonly offset: number
  readonly line: number
  readonly column: number
}
export type OriginalDialogueFields = readonly [string, string, string, string, string, string, string]
interface DialogueRecord {
  readonly id: number
  readonly text: string
  /** Original signed target; interpret only when the dialogue runtime selects it. */
  readonly target: number
  readonly effects: string
  readonly rawFields: OriginalDialogueFields
  readonly source: DialogueSourceLocation
}
export interface OriginalNpcDialogueRecord extends DialogueRecord {
  readonly kind: 'npc'
  readonly iq: 0
  readonly femaleText: string
  /** The fifth NPC field is speech metadata, not a PC condition expression. */
  readonly speechIdText: string
}
export interface OriginalPcDialogueRecord extends DialogueRecord {
  readonly kind: 'pc'
  /** Positive: IQ >= value; negative: IQ <= abs(value). */
  readonly iq: number
  /** Native Female=0, Male=1; blank or explicit -1 means either. */
  readonly gender: 0 | 1 | null
  readonly conditions: string
}
export type OriginalDialogueRecord = OriginalNpcDialogueRecord | OriginalPcDialogueRecord
export type DialogueTextEncoding =
  | 'windows-1252'
  | 'windows-1250'
  | 'windows-1251'
  | 'windows-1253'
  | 'windows-1257'
  | 'utf-8'

export interface OriginalDialogue {
  readonly format: 'openarcanum-original-dialogue'
  readonly version: 1
  readonly id: number
  readonly sourceEntry: string
  readonly sourceProfile: string
  readonly sha256: string
  readonly encoding: DialogueTextEncoding
  /** Original loader sorts by numeric ID. Physical positions remain in source. */
  readonly records: readonly OriginalDialogueRecord[]
}
export interface OriginalDialogueOptions {
  readonly sourceEntry: string
  /** Explicit compatibility profile, not inferred from the file's friendly name. */
  readonly sourceProfile: string
  readonly expectedSha256?: string
  readonly encoding?: DialogueTextEncoding
}
export type OriginalDialogueTarget =
  | { readonly kind: 'dialogue-line'; readonly line: number }
  | { readonly kind: 'close' }
  | { readonly kind: 'script-entry'; readonly entryLine: number }
export type OriginalDialogueErrorCode =
  | 'INVALID_SOURCE'
  | 'HASH_MISMATCH'
  | 'LIMIT_EXCEEDED'
  | 'MALFORMED_FIELD'
  | 'INCOMPLETE_RECORD'
  | 'INVALID_INTEGER'
  | 'INVALID_GENDER'
  | 'DUPLICATE_ID'
export class OriginalDialogueError extends Error {
  constructor(
    readonly code: OriginalDialogueErrorCode,
    message: string,
    readonly sourceEntry: string,
    readonly source: DialogueSourceLocation,
    readonly recordId?: number,
    readonly fieldIndex?: number,
  ) {
    super(`Original DLG ${sourceEntry}:${source.line}:${source.column}: ${message}`)
    this.name = 'OriginalDialogueError'
  }
}
export const ORIGINAL_DIALOGUE_LIMITS = Object.freeze({
  maxFileBytes: 16 * 1024 * 1024,
  maxFieldBytes: 999,
  maxRecords: 100000,
})
const maximumInteger = 0x7fffffff
const dialogueDecoders = new Map<DialogueTextEncoding, TextDecoder>([
  ['windows-1252', new TextDecoder('windows-1252')],
])
function decodeDialogueBytes(bytes: Uint8Array, encoding: DialogueTextEncoding): string {
  let dec = dialogueDecoders.get(encoding)
  if (!dec) {
    dec = new TextDecoder(encoding)
    dialogueDecoders.set(encoding, dec)
  }
  const text = dec.decode(bytes)
  return encoding === 'utf-8' && text.startsWith('\uFEFF') ? text.slice(1) : text
}
const initialLocation: DialogueSourceLocation = Object.freeze({ offset: 0, line: 1, column: 1 })
const plainRecord = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

/** The signed target is distinct from effects such as JO/UW, which may replace
 * its continuation. This helper does not execute or validate external SCR lines. */
export function decodeDialogueTarget(target: number): OriginalDialogueTarget {
  if (!Number.isSafeInteger(target) || target < -maximumInteger || target > maximumInteger) {
    throw new RangeError('Original DLG target must be a signed 32-bit integer with a representable absolute value')
  }
  return Object.freeze(
    target > 0
      ? { kind: 'dialogue-line', line: target }
      : target < 0
        ? { kind: 'script-entry', entryLine: -target }
        : { kind: 'close' },
  )
}

/** Sequential seven-field DLG reader, based on original dialog_parse_field /
 * dialog_parse_entry (0x417C20 / 0x417860). Braces in // comments are ignored only
 * outside fields. Multiline field bytes and expression/macro text stay intact.
 * Unlike native atoi's partial coercion, numeric fields must be whole integers;
 * malformed source is rejected explicitly, never repaired or silently skipped.
 * No expressions, macro expansion, speech selection or game effects run here. */
export function parseOriginalDialogue(input: Uint8Array, options: OriginalDialogueOptions): OriginalDialogue {
  const sourceEntry =
    plainRecord(options) && typeof options.sourceEntry === 'string' ? options.sourceEntry : '<unknown>'
  const fail = (
    code: OriginalDialogueErrorCode,
    message: string,
    location = initialLocation,
    recordId?: number,
    fieldIndex?: number,
  ): never => {
    throw new OriginalDialogueError(code, message, sourceEntry, location, recordId, fieldIndex)
  }
  const validEncodings = new Set<string>([
    'windows-1252',
    'windows-1250',
    'windows-1251',
    'windows-1253',
    'windows-1257',
    'utf-8',
  ])
  if (
    !plainRecord(options) ||
    !Object.hasOwn(options, 'sourceEntry') ||
    !Object.hasOwn(options, 'sourceProfile') ||
    Reflect.ownKeys(options).some(
      key => !['sourceEntry', 'sourceProfile', 'expectedSha256', 'encoding'].includes(String(key)),
    ) ||
    typeof options.sourceEntry !== 'string' ||
    !options.sourceEntry.length ||
    options.sourceEntry.length > 1024 ||
    options.sourceEntry !== options.sourceEntry.trim() ||
    /[\x00-\x1f\x7f]/.test(options.sourceEntry) ||
    typeof options.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(options.sourceProfile) ||
    (options.expectedSha256 !== undefined &&
      (typeof options.expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(options.expectedSha256))) ||
    (options.encoding !== undefined && (typeof options.encoding !== 'string' || !validEncodings.has(options.encoding)))
  ) {
    return fail('INVALID_SOURCE', 'Declare a relative DLG entry, source profile and optional lowercase SHA-256')
  }
  const normalizedEntry = sourceEntry.replaceAll('\\', '/')
  const parts = normalizedEntry.split('/')
  const filename = parts.at(-1)!.match(/^(\d{5})(?:\D[^/]*)?\.dlg$/i)
  if (!filename || /^[A-Za-z]:/.test(normalizedEntry) || parts.some(part => !part || part === '.' || part === '..')) {
    return fail('INVALID_SOURCE', 'DLG entry requires a relative path and five-digit filename identity')
  }
  if (!(input instanceof Uint8Array)) return fail('INVALID_SOURCE', 'DLG input must be bytes')
  if (input.byteLength > ORIGINAL_DIALOGUE_LIMITS.maxFileBytes)
    return fail('LIMIT_EXCEEDED', 'DLG input exceeds the byte limit')
  // Snapshot a possibly mutable/subarray input before hashing and decoding it.
  const bytes = Buffer.from(input)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (options.expectedSha256 !== undefined && options.expectedSha256 !== sha256)
    return fail('HASH_MISMATCH', 'DLG bytes differ from their declared source hash')
  const resolvedEncoding: DialogueTextEncoding = options.encoding ?? 'windows-1252'
  const text = decodeDialogueBytes(bytes, resolvedEncoding)
  let offset = 0,
    line = 1,
    column = 1
  const location = (): DialogueSourceLocation => Object.freeze({ offset, line, column })
  const advance = (): void => {
    if (text[offset++] === '\n') {
      line++
      column = 1
    } else column++
  }
  const skipOutside = (): void => {
    while (offset < text.length) {
      if (/\s/.test(text[offset]!)) {
        advance()
        continue
      }
      if (text[offset] === '/' && text[offset + 1] === '/') {
        while (offset < text.length && text[offset] !== '\n') advance()
        continue
      }
      break
    }
  }
  interface Field {
    value: string
    source: DialogueSourceLocation
  }
  const readField = (fieldIndex: number, recordId?: number): Field => {
    skipOutside()
    const source = location()
    if (offset >= text.length)
      return fail('INCOMPLETE_RECORD', 'Expected seven brace-delimited fields', source, recordId, fieldIndex)
    if (text[offset] !== '{')
      return fail('MALFORMED_FIELD', 'Expected an opening brace outside comments', source, recordId, fieldIndex)
    advance()
    const start = offset
    while (offset < text.length && text[offset] !== '}') {
      if (text[offset] === '{')
        return fail('MALFORMED_FIELD', 'Nested braces are not DLG field escapes', location(), recordId, fieldIndex)
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text[offset]!))
        return fail('MALFORMED_FIELD', 'Control byte inside a DLG field', location(), recordId, fieldIndex)
      if (offset - start >= ORIGINAL_DIALOGUE_LIMITS.maxFieldBytes)
        return fail('LIMIT_EXCEEDED', 'DLG field exceeds the original 999-byte buffer', source, recordId, fieldIndex)
      advance()
    }
    if (offset >= text.length) return fail('MALFORMED_FIELD', 'Unterminated DLG field', source, recordId, fieldIndex)
    const value = text.slice(start, offset)
    advance()
    return { value, source }
  }
  const integer = (field: Field, fieldIndex: number, recordId?: number, blank = false, signed = true): number => {
    const value = field.value.trim()
    if (blank && value === '') return 0
    if (!(signed ? /^[+-]?\d+$/ : /^\+?\d+$/).test(value))
      return fail('INVALID_INTEGER', 'Expected a whole decimal integer', field.source, recordId, fieldIndex)
    const number = Number(value)
    if (!Number.isSafeInteger(number) || number < (signed ? -maximumInteger : 0) || number > maximumInteger) {
      return fail('INVALID_INTEGER', 'Integer exceeds the supported original range', field.source, recordId, fieldIndex)
    }
    return number === 0 ? 0 : number
  }
  const records: OriginalDialogueRecord[] = [],
    ids = new Set<number>()
  while (true) {
    skipOutside()
    if (offset >= text.length) break
    if (records.length >= ORIGINAL_DIALOGUE_LIMITS.maxRecords)
      return fail('LIMIT_EXCEEDED', 'DLG record count exceeds the import limit', location())
    const first = readField(0),
      id = integer(first, 0, undefined, false, false)
    if (ids.has(id)) return fail('DUPLICATE_ID', 'Duplicate original dialogue record ID', first.source, id, 0)
    const fields = [first, ...Array.from({ length: 6 }, (_, index) => readField(index + 1, id))]
    const rawFields = Object.freeze(fields.map(field => field.value)) as OriginalDialogueFields
    // Native IQ0 must be represented by a genuinely empty field, not literal0.
    const iq = rawFields[3] === '' ? 0 : integer(fields[3]!, 3, id)
    if (rawFields[3] !== '' && iq === 0)
      return fail('INVALID_INTEGER', 'NPC IQ must be empty; PC IQ must be nonzero', fields[3]!.source, id, 3)
    const target = integer(fields[5]!, 5, id, true)
    const common = { id, text: rawFields[1], target, effects: rawFields[6], rawFields, source: first.source }
    if (iq === 0) {
      records.push(
        Object.freeze({ ...common, kind: 'npc', iq: 0, femaleText: rawFields[2], speechIdText: rawFields[4] }),
      )
    } else {
      let gender: 0 | 1 | null = null
      if (rawFields[2].trim() !== '') {
        const value = integer(fields[2]!, 2, id)
        if (value !== -1 && value !== 0 && value !== 1)
          return fail(
            'INVALID_GENDER',
            'PC gender must be Female0, Male1 or either(-1/blank)',
            fields[2]!.source,
            id,
            2,
          )
        gender = value === -1 ? null : value
      }
      records.push(Object.freeze({ ...common, kind: 'pc', iq, gender, conditions: rawFields[4] }))
    }
    ids.add(id)
  }
  return Object.freeze({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: Number(filename[1]),
    sourceEntry,
    sourceProfile: options.sourceProfile,
    sha256,
    encoding: resolvedEncoding,
    records: Object.freeze(records.sort((left, right) => left.id - right.id)),
  })
}
