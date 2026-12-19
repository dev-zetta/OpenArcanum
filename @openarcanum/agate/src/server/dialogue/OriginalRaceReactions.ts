// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'

/** Private converted balance content; no retail table is embedded in this SDK.
 * Rows are NPC race0..10, columns are PC race0..7, as in4C0D00. */
export interface OriginalRaceReactionsDocument {
  readonly format: 'openarcanum-original-race-reactions'
  readonly version: 1
  readonly sourceProfile: string
  readonly source: {
    readonly executableSha256: string
    readonly virtualAddress: string
    readonly byteLength: 352
    readonly sha256: string
  }
  readonly adjustments: readonly (readonly number[])[]
}
export interface OriginalRaceReactions {
  readonly profile: 'original-race-reactions-v1'
  readonly identity: string
}
const tables = new WeakMap<object, readonly (readonly number[])[]>(),
  tableGet = WeakMap.prototype.get,
  tableSet = WeakMap.prototype.set,
  apply = Reflect.apply
function fail(detail: string): never {
  throw new Error('Original race reactions: ' + detail)
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => {
      const d = Object.getOwnPropertyDescriptor(value, key)
      return d && Object.hasOwn(d, 'value')
    })
  )
}
function array(value: unknown, length: number): unknown[] {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length !== length ||
    Reflect.ownKeys(value).length !== length + 1
  )
    fail('exact dense table DATA required')
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail('dense table DATA required')
    result.push(d.value)
  }
  return result
}
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export function readOriginalRaceReactions(input: unknown): OriginalRaceReactions {
  if (
    !exact(input, ['format', 'version', 'sourceProfile', 'source', 'adjustments']) ||
    input.format !== 'openarcanum-original-race-reactions' ||
    input.version !== 1 ||
    typeof input.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(input.sourceProfile) ||
    !exact(input.source, ['executableSha256', 'virtualAddress', 'byteLength', 'sha256']) ||
    !sha(input.source.executableSha256) ||
    !sha(input.source.sha256) ||
    typeof input.source.virtualAddress !== 'string' ||
    !/^[0-9A-F]{8}$/.test(input.source.virtualAddress) ||
    input.source.byteLength !== 352
  )
    fail('identified original table required')
  const bytes = Buffer.alloc(352),
    rows = array(input.adjustments, 11).map((row, npc) =>
      Object.freeze(
        array(row, 8).map((value, pc) => {
          if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
            fail('signed DWORD adjustment required')
          bytes.writeInt32LE(value, (npc * 8 + pc) * 4)
          return value
        }),
      ),
    )
  if (createHash('sha256').update(bytes).digest('hex') !== input.source.sha256)
    fail('table bytes differ from declared source hash')
  const table: OriginalRaceReactions = Object.freeze({
    profile: 'original-race-reactions-v1',
    identity: createHash('sha256')
      .update(input.sourceProfile)
      .update(input.source.executableSha256)
      .update(input.source.virtualAddress)
      .update(bytes)
      .digest('hex'),
  })
  apply(tableSet, tables, [table, Object.freeze(rows)])
  return table
}
/** Immutable content only, never actor admission, a mutable reaction ledger or
 * permission to write flags. Copies and missing/range-invalid races fault. */
export function originalRaceReactionAdjustment(table: OriginalRaceReactions, npcRace: number, pcRace: number): number {
  const rows = apply(tableGet, tables, [table]) as readonly (readonly number[])[] | undefined
  if (
    !rows ||
    !Number.isInteger(npcRace) ||
    npcRace < 0 ||
    npcRace > 10 ||
    !Number.isInteger(pcRace) ||
    pcRace < 0 ||
    pcRace > 7
  )
    fail('genuine table and bounded NPC/PC race identities required')
  return rows[npcRace]![pcRace]!
}
