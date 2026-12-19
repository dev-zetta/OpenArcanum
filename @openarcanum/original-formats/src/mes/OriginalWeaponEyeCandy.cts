// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'

/**421B63..95 configures start1/fields5/step10/capacity750.512 groups is
 * this intake's bound, not an inferred native allocation limit. */
export const ORIGINAL_WEAPON_EYE_CANDY_LAYOUT = Object.freeze({
  start: 1,
  fields: 5,
  step: 10,
  initialCapacity: 750,
  maximumGroups: 512,
})
export interface OriginalWeaponEyeCandyEntry {
  readonly id: number
  readonly row: number
  readonly basicPrototypeId: number
  readonly componentIndex: number
  /** Null retains the absent-record initializer; empty is a present MES row. */
  readonly text: string | null
}
export interface OriginalWeaponEyeCandyIndex {
  readonly profile: 'original-weapon-eye-candy-index-v1'
  readonly sha256: string
  readonly byteLength: number
  readonly loadedGroups: number
  readonly stoppedAtRow: number
  readonly entries: readonly OriginalWeaponEyeCandyEntry[]
  readonly unaddressedRows: readonly Readonly<{ row: number; text: string }>[]
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original WeaponEyeCandy: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_WEAPON_EYE_CANDY',
  })
}
export function originalWeaponEyeCandyAddress(
  basicPrototypeId: number,
  componentIndex: number,
): Readonly<{ id: number; row: number }> {
  const group = basicPrototypeId - 6029
  if (!Number.isSafeInteger(basicPrototypeId) || group < 0 || group >= ORIGINAL_WEAPON_EYE_CANDY_LAYOUT.maximumGroups)
    fail('basic prototype outside bounded weapon table')
  if (!Number.isSafeInteger(componentIndex) || componentIndex < 0 || componentIndex >= 5) fail('component outside0..4')
  return Object.freeze({ id: group * 5 + componentIndex, row: group * 10 + 1 + componentIndex })
}
const byteLength = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!.get!,
  copy = Uint8Array.prototype.set
export function parseOriginalWeaponEyeCandy(input: Uint8Array): OriginalWeaponEyeCandyIndex {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(copy, bytes, [input])
  const rows = parseOriginalMes(bytes)
  let loadedGroups = 0
  while (rows.has(1 + loadedGroups * 10)) {
    if (loadedGroups === ORIGINAL_WEAPON_EYE_CANDY_LAYOUT.maximumGroups) fail('contiguous prefix exceeds512 groups')
    loadedGroups++
  }
  const entries: OriginalWeaponEyeCandyEntry[] = [],
    addressed = new Set<number>()
  for (let group = 0; group < loadedGroups; group++)
    for (let componentIndex = 0; componentIndex < 5; componentIndex++) {
      const basicPrototypeId = 6029 + group,
        address = originalWeaponEyeCandyAddress(basicPrototypeId, componentIndex)
      addressed.add(address.row)
      entries.push(Object.freeze({ ...address, basicPrototypeId, componentIndex, text: rows.get(address.row) ?? null }))
    }
  return Object.freeze({
    profile: 'original-weapon-eye-candy-index-v1',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: length,
    loadedGroups,
    stoppedAtRow: 1 + loadedGroups * 10,
    entries: Object.freeze(entries),
    unaddressedRows: Object.freeze(
      [...rows]
        .filter(([row]) => !addressed.has(row))
        .sort(([a], [b]) => a - b)
        .map(([row, text]) => Object.freeze({ row, text })),
    ),
  })
}

/** The speed-only projectile component of004CDDF0. Native defaults DWORD+14h
 * to0; Proj Speed uses its ASCII decimal-prefix atoi, with UINT32 wrapping.
 * Other AnimFX command combinations need their full cursor/resource parser. */
export function originalWeaponProjectileSpeed(text: string | null): number {
  if (text === null) return 0
  if (typeof text !== 'string' || text.length > ORIGINAL_MES_LIMITS.sourceBytes || /[\x00\x80-\uffff]/.test(text))
    fail('bounded ASCII projectile speed row required')
  const input = text.replace(/^[ \t\r\n\v\f]+/, '')
  if (input === '') return 0
  if (!input.startsWith('Proj Speed:')) fail('projectile speed component requires its full AnimFX command parser')
  const value = input.slice('Proj Speed:'.length).replace(/^[ \t\r\n\v\f]+/, ''),
    negative = value[0] === '-',
    start = value[0] === '-' || value[0] === '+' ? 1 : 0
  let result = 0
  for (let i = start; i < value.length; i++) {
    const digit = value.charCodeAt(i) - 48
    if (digit < 0 || digit > 9) break
    result = (Math.imul(result, 10) + digit) | 0
  }
  return (negative ? -result : result) >>> 0
}
