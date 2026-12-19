// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

export const ORIGINAL_MES_LIMITS = Object.freeze({ sourceBytes: 4 * 1024 * 1024, rows: 100000, fieldBytes: 1999 })
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const set = Uint8Array.prototype.set
const decoder = new TextDecoder('windows-1252')

function fail(detail: string): never {
  throw Object.assign(new Error(`Original MES: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_MES' })
}

/** Bounded intake of the well-formed subset of the original MES field lexer.
 * Exact 004D4A60/004D4B50/004D4CA0 scan to the next '{', take bytes through the
 * first '}', and pair numeric/text fields. Outside bytes have no comment or
 * asterisk syntax: braces in apparent comments still begin fields.
 *
 * This admission rejects NUL, nested/incomplete/overlong fields, non-decimal or
 * out-of-range IDs and duplicate IDs. It does not reproduce native warnings,
 * truncation, atoi error recovery or ambiguous duplicate lookup. The returned
 * detached address table grants no source identity, VFS or execution authority;
 * callers retain and hash the complete original supplier separately. */
export function parseOriginalMes(input: Uint8Array): ReadonlyMap<number, string> {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(set, bytes, [input])
  if (bytes.includes(0)) fail('NUL in source')
  let offset = 0
  const field = (): string | null => {
    while (offset < length && bytes[offset] !== 0x7b) offset++
    if (offset === length) return null
    const start = ++offset
    while (offset < length && bytes[offset] !== 0x7d) {
      if (bytes[offset] === 0x7b) fail('nested field opener')
      if (offset - start >= ORIGINAL_MES_LIMITS.fieldBytes) fail('field exceeds1999bytes')
      offset++
    }
    if (offset === length) fail('incomplete field')
    const value = decoder.decode(bytes.subarray(start, offset))
    offset++
    return value
  }
  const rows = new Map<number, string>()
  while (true) {
    const token = field()
    if (token === null) return rows
    if (!/^\d{1,10}$/.test(token)) fail('decimal ID required')
    const id = Number(token)
    if (id > 0x7fffffff) fail('ID exceeds signed32')
    if (rows.has(id)) fail('duplicate ID')
    const text = field()
    if (text === null) fail('missing text field')
    if (rows.size >= ORIGINAL_MES_LIMITS.rows) fail('row limit')
    rows.set(id, text)
  }
}

/** MES004D4920 opens rt; archive53CF50 sets bit8 and53C3B0 converts CRLF
 * to LF, retaining a bare CR (and pushing its following byte back). Apply this
 * before the bounded field lexer. Keep parseOriginalMes as the raw-byte API:
 * other callers may own a different stream and must not be silently changed. */
export function parseOriginalMesTextMode(input: Uint8Array): ReadonlyMap<number, string> {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(set, bytes, [input])
  let end = 0
  for (let at = 0; at < length; at++) {
    if (bytes[at] === 13 && bytes[at + 1] === 10) continue
    bytes[end++] = bytes[at]!
  }
  return parseOriginalMes(bytes.subarray(0, end))
}
