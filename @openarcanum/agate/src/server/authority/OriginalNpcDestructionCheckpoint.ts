// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
/** Direct43CCA0 lifetime state, independent of HP, Dying and corpse24. */
export interface OriginalNpcDestructionCheckpoint {
  readonly version: 1
  readonly profile: 'original-source-npc-destruction-v1'
  readonly actors: readonly Readonly<{ actorId: string; destroyedAtMs: number }>[]
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC destruction checkpoint: ' + detail), {
    code: 'INVALID_ORIGINAL_NPC_DESTRUCTION_CHECKPOINT',
  })
}
function data(value: unknown, names: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary own DATA required')
  const keys = Reflect.ownKeys(value)
  if (keys.length !== names.length || keys.some(key => typeof key !== 'string' || !names.includes(key)))
    fail('exact fields required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of names) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value') || !d.enumerable) fail('enumerable own DATA required')
    result[key] = d.value
  }
  return result
}
export function readOriginalNpcDestructionCheckpoint(value: unknown): OriginalNpcDestructionCheckpoint | null {
  if (value === null) return null
  const row = data(value, ['version', 'profile', 'actors'])
  if (
    row.version !== 1 ||
    row.profile !== 'original-source-npc-destruction-v1' ||
    !Array.isArray(row.actors) ||
    types.isProxy(row.actors) ||
    Object.getPrototypeOf(row.actors) !== Array.prototype
  )
    fail('supported profile and dense actors required')
  const length = Object.getOwnPropertyDescriptor(row.actors, 'length')?.value
  if (!Number.isInteger(length) || length < 0 || length > 128 || Reflect.ownKeys(row.actors).length !== length + 1)
    fail('bounded dense actors required')
  const actors: { actorId: string; destroyedAtMs: number }[] = [],
    ids = new Set<string>()
  for (let i = 0; i < length; i++) {
    const cell = Object.getOwnPropertyDescriptor(row.actors, String(i))
    if (!cell || !Object.hasOwn(cell, 'value') || !cell.enumerable) fail('own actor entry required')
    const entry = data(cell.value, ['actorId', 'destroyedAtMs']),
      id = entry.actorId,
      clock = entry.destroyedAtMs
    if (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id) || ids.has(id))
      fail('unique bounded actor identity required')
    if (typeof clock !== 'number' || !Number.isSafeInteger(clock) || clock < 0)
      fail('bounded destruction clock required')
    ids.add(id)
    actors.push(Object.freeze({ actorId: id, destroyedAtMs: clock }))
  }
  return Object.freeze({ version: 1, profile: 'original-source-npc-destruction-v1', actors: Object.freeze(actors) })
}
