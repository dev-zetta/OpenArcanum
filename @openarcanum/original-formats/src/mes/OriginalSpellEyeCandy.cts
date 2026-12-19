// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'

/** Exact0044EF50 configures initial capacity1344, six fields and MES step10.
 * 004CDB30 starts both the first row and loaded count at0. 004CDCD0 then
 * REPLACES capacity with six times the contiguous count of present base rows;
 * 004CDD30 initializes every field in those groups, including absent rows.
 * The224-group ceiling below is this modern bounded intake's policy, not a
 * native hard limit. The installed supplier stops at2230:1338 loaded entries. */
export const ORIGINAL_SPELL_EYE_CANDY_LAYOUT = Object.freeze({
  initialCapacity: 1344,
  fields: 6,
  step: 10,
  maximumGroups: 224,
})
export interface OriginalSpellEyeCandyAddress {
  readonly id: number
  readonly row: number
}
export interface OriginalSpellEyeCandyEntry extends OriginalSpellEyeCandyAddress {
  readonly spellId: number
  readonly componentIndex: number
  /** Null is an absent MES record initialized by004CE2A0; an empty string is
   * a present record passed to004CDDF0. Neither grants a playable effect. */
  readonly text: string | null
}
export interface OriginalSpellEyeCandy {
  readonly profile: 'original-spell-eye-candy-index-v1'
  readonly sha256: string
  readonly byteLength: number
  readonly loadedGroups: number
  readonly stoppedAtRow: number
  /** Runtime ID is the array index, as in004CE300's24-byte entry lookup. */
  readonly entries: readonly OriginalSpellEyeCandyEntry[]
  /** Includes unused columns6..9 and records beyond the first missing base.
   * These records are retained for diagnostics and have no runtime entry. */
  readonly unaddressedRows: readonly Readonly<{ row: number; text: string }>[]
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original SpellEyeCandy: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_SPELL_EYE_CANDY' })
}
/** Data address only. A valid address is not proof that the loader visited it:
 * callers must also require catalog.entries[id] with its exact row. */
export function originalSpellEyeCandyAddress(spellId: number, componentIndex: number): OriginalSpellEyeCandyAddress {
  if (!Number.isSafeInteger(spellId) || spellId < 0 || spellId >= ORIGINAL_SPELL_EYE_CANDY_LAYOUT.maximumGroups)
    fail('spell ID outside0..223')
  if (
    !Number.isSafeInteger(componentIndex) ||
    componentIndex < 0 ||
    componentIndex >= ORIGINAL_SPELL_EYE_CANDY_LAYOUT.fields
  )
    fail('component index outside0..5')
  return Object.freeze({
    id: spellId * ORIGINAL_SPELL_EYE_CANDY_LAYOUT.fields + componentIndex,
    row: spellId * ORIGINAL_SPELL_EYE_CANDY_LAYOUT.step + componentIndex,
  })
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const set = Uint8Array.prototype.set

/** Complete detached MES byte identity plus native loaded-prefix addressing.
 * Raw text is not interpreted as ART, sound, flags or execution authority.
 * 004CE2A0 clears selected fields of a native24-byte entry; no invented zero
 * struct, uninitialized field or current global is exposed by this index. */
export function parseOriginalSpellEyeCandy(input: Uint8Array): OriginalSpellEyeCandy {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(set, bytes, [input])
  const messages = parseOriginalMes(bytes)
  let loadedGroups = 0
  while (messages.has(loadedGroups * ORIGINAL_SPELL_EYE_CANDY_LAYOUT.step)) {
    if (loadedGroups === ORIGINAL_SPELL_EYE_CANDY_LAYOUT.maximumGroups) fail('contiguous groups exceed224')
    loadedGroups++
  }
  const entries: OriginalSpellEyeCandyEntry[] = [],
    addressed = new Set<number>()
  for (let spellId = 0; spellId < loadedGroups; spellId++) {
    for (let componentIndex = 0; componentIndex < ORIGINAL_SPELL_EYE_CANDY_LAYOUT.fields; componentIndex++) {
      const address = originalSpellEyeCandyAddress(spellId, componentIndex)
      addressed.add(address.row)
      entries.push(Object.freeze({ ...address, spellId, componentIndex, text: messages.get(address.row) ?? null }))
    }
  }
  const unaddressedRows = [...messages]
    .filter(([row]) => !addressed.has(row))
    .sort(([left], [right]) => left - right)
    .map(([row, text]) => Object.freeze({ row, text }))
  return Object.freeze({
    profile: 'original-spell-eye-candy-index-v1',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: length,
    loadedGroups,
    stoppedAtRow: loadedGroups * ORIGINAL_SPELL_EYE_CANDY_LAYOUT.step,
    entries: Object.freeze(entries),
    unaddressedRows: Object.freeze(unaddressedRows),
  })
}
