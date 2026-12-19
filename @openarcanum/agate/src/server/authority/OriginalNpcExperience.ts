// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

export interface OriginalNpcExperienceRow {
  readonly id: string
  readonly experiencePool: number
}
export interface OriginalNpcExperienceState {
  readonly version: 1
  readonly actors: readonly OriginalNpcExperienceRow[]
}
const known = new WeakSet<object>(),
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC experience: ' + detail), { code: 'INVALID_ORIGINAL_NPC_EXPERIENCE' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed32 required',
  )
  return value
}
function identity(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value),
    'stable actor identity required',
  )
  return value
}
function record(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value !== null &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [null, Object.prototype].includes(Object.getPrototypeOf(value)),
    'ordinary DATA record required',
  )
  check(Reflect.ownKeys(value).length === names.length, 'exact DATA fields required')
  const result = Object.create(null)
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(value, name)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA field required')
    result[name] = d.value
  }
  return result
}
/** 4B4390: two separate signed IMUL/IDIV operations, then a signed pool cap.
 * Negative/overflowed damage can increase the pool. Do not infer it from HP,
 * clamp it to its initial seed, or collapse the two divisions into one ratio. */
export function planOriginalNpcExperienceCredit(
  experiencePool: number,
  damage: number,
  maxHitPoints: number,
  experienceWorth: number,
) {
  const pool = signed(experiencePool)
  if (pool <= 0)
    return freeze({ writeRequired: false as const, before: pool, after: pool, damagePercent: 0, credit: 0 })
  signed(damage)
  signed(experienceWorth)
  check(signed(maxHitPoints) > 0, 'positive maximum HP required')
  const damagePercent = Math.trunc(Math.imul(damage, 100) / maxHitPoints),
    credit = Math.min(pool, Math.trunc(Math.imul(damagePercent, experienceWorth) / 100))
  return freeze({ writeRequired: true as const, before: pool, after: (pool - credit) | 0, damagePercent, credit })
}
export function readOriginalNpcExperienceState(input: unknown): OriginalNpcExperienceState {
  const root = record(input, ['version', 'actors'])
  check(root.version === 1, 'version1 required')
  const rows = root.actors
  check(
    Array.isArray(rows) &&
      !types.isProxy(rows) &&
      Object.getPrototypeOf(rows) === Array.prototype &&
      rows.length <= 1024 &&
      Reflect.ownKeys(rows).length === rows.length + 1,
    'bounded dense actors required',
  )
  const ids = new Set<string>(),
    actors: OriginalNpcExperienceRow[] = []
  let characters = 0
  for (let index = 0; index < rows.length; index++) {
    const d = Object.getOwnPropertyDescriptor(rows, String(index))
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own actor DATA required')
    const row = record(d.value, ['id', 'experiencePool']),
      id = identity(row.id)
    check(!ids.has(id), 'duplicate actor')
    ids.add(id)
    characters += id.length
    check(characters <= 4 * 1024 * 1024, 'identity budget exceeded')
    actors.push(freeze({ id, experiencePool: signed(row.experiencePool) }))
  }
  const result: OriginalNpcExperienceState = freeze({ version: 1, actors: freeze(actors) })
  known.add(result)
  return result
}
export function createOriginalNpcExperienceState(
  actors: readonly OriginalNpcExperienceRow[] = [],
): OriginalNpcExperienceState {
  return readOriginalNpcExperienceState({ version: 1, actors })
}
export function readOriginalNpcExperienceActor(
  input: OriginalNpcExperienceState,
  id: string,
): OriginalNpcExperienceRow {
  const state = known.has(input) ? input : readOriginalNpcExperienceState(input)
  identity(id)
  const row = state.actors.find(row => row.id === id)
  check(row, 'actor is not enrolled')
  return row
}
/** Detached DATA transformation. Only its defining World can publish this. */
export function updateOriginalNpcExperiencePool(
  input: OriginalNpcExperienceState,
  id: string,
  experiencePool: number,
): OriginalNpcExperienceState {
  const state = known.has(input) ? input : readOriginalNpcExperienceState(input),
    before = readOriginalNpcExperienceActor(state, id)
  return readOriginalNpcExperienceState({
    version: 1,
    actors: state.actors.map(row => (row === before ? { id, experiencePool: signed(experiencePool) } : row)),
  })
}
