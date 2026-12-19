// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Saved object identities, never native pointers or pooled Entity objects.
 * This DATA model grants no World, actor, ScriptDraft or mutation authority. */
export interface OriginalNpcImpactMemoryRow {
  readonly id: string
  readonly lastAttackerId: string | null
  readonly hostileIds: readonly (string | null)[]
}
export interface OriginalNpcImpactMemory {
  readonly version: 1
  readonly actors: readonly OriginalNpcImpactMemoryRow[]
}
const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  prototype = Object.getPrototypeOf,
  known = new WeakSet<object>()
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC impact memory: ' + detail), {
    code: 'INVALID_ORIGINAL_NPC_IMPACT_MEMORY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function record(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && [Object.prototype, null].includes(prototype(value)),
    'ordinary own DATA record required',
  )
  check(keys(value).length === names.length, 'exact memory fields required')
  const result: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const d = own(value, name)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'memory accessor or missing field refused: ' + name)
    result[name] = d.value
  }
  return result
}
function list(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && prototype(value) === Array.prototype,
    'ordinary memory array required',
  )
  const d = own(value, 'length')
  check(
    d && Object.hasOwn(d, 'value') && Number.isInteger(d.value) && d.value >= 0 && d.value <= maximum,
    'bounded memory array required',
  )
  check(keys(value).length === d.value + 1, 'dense memory array without extra fields required')
  const result: unknown[] = []
  for (let i = 0; i < d.value; i++) {
    const entry = own(value, String(i))
    check(entry && Object.hasOwn(entry, 'value') && entry.enumerable, 'memory array accessor or hole refused')
    result.push(entry.value)
  }
  return result
}
function identity(value: unknown, remaining: { chars: number }, nullable = false): string | null {
  if (nullable && value === null) return null
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded stable object identity required',
  )
  remaining.chars -= value.length
  check(remaining.chars >= 0, 'memory identity budget exceeded')
  return value
}
/** Imported DATA stays detached and deeply immutable. Preserve row/list order,
 * null slots and duplicate original hostility entries; the native append
 * policy itself prevents adding a duplicate, rather than repairing imports. */
export function readOriginalNpcImpactMemory(input: unknown): OriginalNpcImpactMemory {
  const root = record(input, ['version', 'actors'])
  check(root.version === 1, 'memory version1 required')
  const ids = new Set<string>(),
    budget = { chars: 4 * 1024 * 1024 },
    actors = list(root.actors, 1024).map(value => {
      const row = record(value, ['id', 'lastAttackerId', 'hostileIds']),
        id = identity(row.id, budget)!
      check(!ids.has(id), 'duplicate NPC memory actor')
      ids.add(id)
      return freeze({
        id,
        lastAttackerId: identity(row.lastAttackerId, budget, true),
        hostileIds: freeze(list(row.hostileIds, 4096).map(id => identity(id, budget, true))),
      })
    }),
    result: OriginalNpcImpactMemory = freeze({ version: 1, actors: freeze(actors) })
  known.add(result)
  return result
}
export function createOriginalNpcImpactMemory(
  actors: readonly OriginalNpcImpactMemoryRow[] = [],
): OriginalNpcImpactMemory {
  return readOriginalNpcImpactMemory({ version: 1, actors })
}
function memory(input: OriginalNpcImpactMemory): OriginalNpcImpactMemory {
  return input && typeof input === 'object' && known.has(input) ? input : readOriginalNpcImpactMemory(input)
}
export function readOriginalNpcImpactMemoryActor(
  input: OriginalNpcImpactMemory,
  id: string,
): OriginalNpcImpactMemoryRow {
  const state = memory(input)
  identity(id, { chars: 4096 })
  const row = state.actors.find(row => row.id === id)
  check(row, 'NPC has no enrolled impact memory')
  return row
}
function replace(
  state: OriginalNpcImpactMemory,
  before: OriginalNpcImpactMemoryRow,
  after: OriginalNpcImpactMemoryRow,
): OriginalNpcImpactMemory {
  const actors = state.actors.map(row => (row === before ? freeze(after) : row))
  let characters = 0
  for (const row of actors) {
    characters += row.id.length + (row.lastAttackerId?.length ?? 0)
    for (const id of row.hostileIds) characters += id?.length ?? 0
  }
  check(characters <= 4 * 1024 * 1024, 'memory identity budget exceeded')
  const next: OriginalNpcImpactMemory = freeze({ version: 1, actors: freeze(actors) })
  known.add(next)
  return next
}
/**406F20 on field11C. The World must authenticate the active impact and the
 * actual attacker before staging this copy in its common transaction. */
export function writeOriginalNpcLastAttacker(
  input: OriginalNpcImpactMemory,
  id: string,
  attackerId: string | null,
): OriginalNpcImpactMemory {
  const state = memory(input),
    before = readOriginalNpcImpactMemoryActor(state, id)
  identity(attackerId, { chars: 4096 }, true)
  return before.lastAttackerId === attackerId
    ? state
    : replace(state, before, { ...before, lastAttackerId: attackerId })
}
/**4077B0/130 appends at the existing native count. A skipped duplicate must
 * have been handled by4AF930 before reaching this setter; never sort/dedup. */
export function appendOriginalNpcHostility(
  input: OriginalNpcImpactMemory,
  id: string,
  index: number,
  subjectId: string,
): OriginalNpcImpactMemory {
  const state = memory(input),
    before = readOriginalNpcImpactMemoryActor(state, id)
  identity(subjectId, { chars: 4096 })
  check(
    Number.isInteger(index) && index === before.hostileIds.length && index < 4096,
    'hostility append requires the exact native count',
  )
  check(!before.hostileIds.includes(subjectId), 'duplicate hostility must be suppressed before append')
  return replace(state, before, { ...before, hostileIds: freeze([...before.hostileIds, subjectId]) })
}
