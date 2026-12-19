// SPDX-License-Identifier: GPL-3.0-or-later
export interface OriginalNumberRange {
  readonly minimum: number
  readonly maximum: number
  /** Offset immediately after the first delimiter; null if none was found. */
  readonly cursor: number | null
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original number range: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE' })
}
const whitespace = /[ \t\n\r\v\f]/
function decimalPrefix(text: string): number {
  const match = /^[ \t\n\r\v\f]*([+-]?)([0-9]*)/.exec(text)!
  if (match[2] === '') return 0
  const value = BigInt(match[2]) * (match[1] === '-' ? -1n : 1n)
  if (value < -2147483648n || value > 2147483647n) fail('decimal prefix exceeds signed32')
  return Number(value)
}

/** Admitted ASCII port of exact00531AB0, reached by00532550. The first
 * delimiter is isolated before the FIRST hyphen is split, even when that
 * hyphen looks like a numeric sign: '-5' means0..5, and '5--2' means5..-2.
 * Both sides use ASCII decimal-prefix atoi behavior; missing digits yield0.
 * The original restores both temporarily overwritten bytes. This immutable
 * port leaves caller text untouched and returns its next cursor explicitly.
 *
 * The1999-character bound, reviewed ASCII subset and signed32 rejection are
 * modern admission rules. Locale-specific CRT classification/overflow and
 * non-ASCII input are unsupported. This function does not sample or reorder
 * ranges; exact004CEF00 returns equal endpoints without entering its RNG. */
export function parseOriginalNumberRange(text: string, cursor = 0, delimiter = ','): OriginalNumberRange {
  if (typeof text !== 'string' || text.length > 1999 || /[^\x09-\x0d\x20-\x7e]/.test(text))
    fail('bounded reviewed ASCII text required')
  if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > text.length) fail('cursor outside text')
  if (typeof delimiter !== 'string' || delimiter.length !== 1 || /[^\x09-\x0d\x20-\x7e]/.test(delimiter))
    fail('one reviewed ASCII delimiter required')
  let start = cursor
  while (start < text.length && whitespace.test(text[start])) start++
  const end = text.indexOf(delimiter, start),
    token = text.slice(start, end === -1 ? text.length : end)
  const hyphen = token.indexOf('-')
  const minimum = decimalPrefix(hyphen === -1 ? token : token.slice(0, hyphen))
  const maximum = hyphen === -1 ? minimum : decimalPrefix(token.slice(hyphen + 1))
  return Object.freeze({ minimum, maximum, cursor: end === -1 ? null : end + 1 })
}
