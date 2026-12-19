// SPDX-License-Identifier: GPL-3.0-or-later
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'

/** Captured immutable source flags. Holding this profile does not authorize
 * item access, transfer, destruction, equipment or a merchant operation. The
 * ownership service separately admits its source provenance and identities. */
export interface OriginalItemIdentificationProfile {
  readonly profile: 'source-item-identification-v1'
  readonly sourceFlags: readonly string[]
  readonly sourceWord: number
  readonly initiallyIdentified: boolean
}
const names = Object.freeze([...projectOriginalFlags('ITEM_FLAGS', 0x7fffff)])
const bits = new Map(names.map((name, index) => [name, 2 ** index]))
const captured = new WeakSet<OriginalItemIdentificationProfile>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item identification: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_ITEM_IDENTIFICATION',
  })
}
function profile(value: OriginalItemIdentificationProfile): void {
  if (!captured.has(value)) fail('uncaptured source profile')
}

/** Source permission is supplied by the caller's separately reviewed object
 * record. Preserve every original name and its order; only Identified/bit0 is
 * mutable. Unknown bits/names must gain a separate explicit format contract. */
export function captureOriginalItemIdentification(sourceFlags: readonly string[]): OriginalItemIdentificationProfile {
  if (names.length !== 23 || names[0] !== 'Identified') fail('original ITEM_FLAGS schema changed')
  if (!Array.isArray(sourceFlags) || sourceFlags.length > names.length) fail('invalid source flags')
  const seen = new Set<string>()
  const baseline: string[] = []
  let word = 0
  for (const name of sourceFlags) {
    if (typeof name !== 'string' || !bits.has(name) || seen.has(name) || baseline.length >= names.length)
      fail('unknown or duplicate source flag')
    seen.add(name)
    baseline.push(name)
    word |= bits.get(name)!
  }
  const result: OriginalItemIdentificationProfile = Object.freeze({
    profile: 'source-item-identification-v1',
    sourceFlags: Object.freeze(baseline),
    sourceWord: word >>> 0,
    initiallyIdentified: seen.has('Identified'),
  })
  captured.add(result)
  return result
}

/** Checkpoint rewind may remove an identification added during this world;
 * it can never clear an Identified bit present in the immutable source. The
 * ownership service, rather than this pure helper, enforces live OR-only writes. */
export function originalItemIdentificationFlags(
  value: OriginalItemIdentificationProfile,
  identified: boolean,
): readonly string[] {
  profile(value)
  if (typeof identified !== 'boolean' || (value.initiallyIdentified && !identified)) fail('invalid identified state')
  return identified && !value.initiallyIdentified
    ? Object.freeze([...value.sourceFlags, 'Identified'])
    : value.sourceFlags
}

/** Numeric original ITEM_FLAGS value for source-facing barter queries. */
export function originalItemIdentificationWord(value: OriginalItemIdentificationProfile, identified: boolean): number {
  originalItemIdentificationFlags(value, identified)
  return (value.sourceWord | (identified ? 1 : 0)) >>> 0
}

/** Validate before replacing mutable flags with the immutable baseline in an
 * ownership/source identity comparison. Never hide an externally changed bit
 * by merely filtering Identified out of the live component. No writes occur. */
export function validateOriginalItemIdentification(
  value: OriginalItemIdentificationProfile,
  actualFlags: Iterable<string>,
  identified: boolean,
): void {
  const expected = originalItemIdentificationFlags(value, identified)
  if (!actualFlags || typeof actualFlags[Symbol.iterator] !== 'function') fail('flags are not iterable')
  let index = 0
  for (const name of actualFlags) {
    if (index >= expected.length || typeof name !== 'string' || name !== expected[index])
      fail('physical flags differ from ownership state')
    index++
  }
  if (index !== expected.length) fail('physical flags differ from ownership state')
}
