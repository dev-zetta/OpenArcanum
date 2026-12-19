// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
export interface OriginalNpcReactionRow {
  readonly id: string
  readonly critterFlags: number
  readonly combatFocusId: string | null
  readonly fleeingFromId: string | null
}
export interface OriginalNpcReactionState {
  readonly version: 1
  readonly actors: readonly OriginalNpcReactionRow[]
}
const known = new WeakSet<object>(),
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC reaction state: ' + detail), {
    code: 'INVALID_ORIGINAL_NPC_REACTION_STATE',
  })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function data(v: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    v && typeof v === 'object' && !types.isProxy(v) && [null, Object.prototype].includes(Object.getPrototypeOf(v)),
    'ordinary DATA record required',
  )
  check(Reflect.ownKeys(v).length === names.length, 'exact state fields required')
  const result = Object.create(null)
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(v, name)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA field required')
    result[name] = d.value
  }
  return result
}
function identity(v: unknown, nullable = false): string | null {
  if (nullable && v === null) return null
  check(
    typeof v === 'string' && v.length > 0 && v.length <= 4096 && !/[\x00-\x1f\x7f]/.test(v),
    'stable identity required',
  )
  return v
}
export function readOriginalNpcReactionState(input: unknown): OriginalNpcReactionState {
  const root = data(input, ['version', 'actors'])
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
    actors: OriginalNpcReactionRow[] = []
  let chars = 0
  for (let i = 0; i < rows.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rows, String(i))
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own actor DATA required')
    const row = data(d.value, ['id', 'critterFlags', 'combatFocusId', 'fleeingFromId']),
      id = identity(row.id)!,
      combatFocusId = identity(row.combatFocusId, true),
      fleeingFromId = identity(row.fleeingFromId, true)
    check(!ids.has(id), 'duplicate actor')
    ids.add(id)
    check(
      typeof row.critterFlags === 'number' &&
        Number.isInteger(row.critterFlags) &&
        row.critterFlags >= 0 &&
        row.critterFlags <= 0xffffffff,
      'DWORD flags required',
    )
    chars += id.length + (combatFocusId?.length ?? 0) + (fleeingFromId?.length ?? 0)
    check(chars <= 4 * 1024 * 1024, 'identity budget exceeded')
    actors.push(freeze({ id, critterFlags: row.critterFlags, combatFocusId, fleeingFromId }))
  }
  const result: OriginalNpcReactionState = freeze({ version: 1, actors: freeze(actors) })
  known.add(result)
  return result
}
export function createOriginalNpcReactionState(
  actors: readonly OriginalNpcReactionRow[] = [],
): OriginalNpcReactionState {
  return readOriginalNpcReactionState({ version: 1, actors })
}
export function readOriginalNpcReactionActor(input: OriginalNpcReactionState, id: string): OriginalNpcReactionRow {
  const state = known.has(input) ? input : readOriginalNpcReactionState(input)
  identity(id)
  const row = state.actors.find(row => row.id === id)
  check(row, 'actor is not enrolled')
  return row
}
/** DATA-only copy; the defining World must authenticate each operation. */
export function updateOriginalNpcReactionActor(
  input: OriginalNpcReactionState,
  id: string,
  patch: Partial<Omit<OriginalNpcReactionRow, 'id'>>,
): OriginalNpcReactionState {
  const state = known.has(input) ? input : readOriginalNpcReactionState(input),
    before = readOriginalNpcReactionActor(state, id)
  check(
    patch &&
      typeof patch === 'object' &&
      !types.isProxy(patch) &&
      [null, Object.prototype].includes(Object.getPrototypeOf(patch)),
    'own patch required',
  )
  const after = { ...before }
  for (const key of Reflect.ownKeys(patch)) {
    check(key === 'critterFlags' || key === 'combatFocusId' || key === 'fleeingFromId', 'known reaction field required')
    const d = Object.getOwnPropertyDescriptor(patch, key)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own patch DATA required')
    ;(after as any)[key] = d.value
  }
  return readOriginalNpcReactionState({ version: 1, actors: state.actors.map(row => (row === before ? after : row)) })
}

/** Initial Source DATA is provided only by the defining World. Inserting a
 * row confers no actor, script, Social, Resource or Native mutation role. */
export function ensureOriginalNpcReactionActor(
  input: OriginalNpcReactionState,
  seed: OriginalNpcReactionRow,
): OriginalNpcReactionState {
  const state = known.has(input) ? input : readOriginalNpcReactionState(input),
    checked = readOriginalNpcReactionState({ version: 1, actors: [seed] }).actors[0]!
  const existing = state.actors.find(row => row.id === checked.id)
  return existing ? state : readOriginalNpcReactionState({ version: 1, actors: [...state.actors, checked] })
}
/** Same stored shape: mandatory seeds retain order; extra rows must belong
 * to the independently captured actual Source domain. */
export function validateOriginalNpcReactionEnrollment(
  state: OriginalNpcReactionState,
  mandatory: readonly OriginalNpcReactionRow[],
  sourceSeeds: ReadonlyMap<string, OriginalNpcReactionRow>,
  nativeCombatActors: ReadonlySet<string>,
  focusOnlyActors: ReadonlySet<string> = new Set(),
  stunActors: ReadonlySet<string> = new Set(),
): void {
  const checked = known.has(state) ? state : readOriginalNpcReactionState(state)
  check(checked.actors.length >= mandatory.length, 'mandatory reaction actors missing')
  for (let i = 0; i < checked.actors.length; i++) {
    // A paired Native actor keeps DA in AuthorityOriginalAttackNative. Its
    // optional row stores references only; this unused word stays at Source.
    const row = checked.actors[i]!,
      seed = i < mandatory.length ? mandatory[i] : sourceSeeds.get(row.id),
      mask = focusOnlyActors.has(row.id)
        ? 0
        : nativeCombatActors.has(row.id)
          ? 0x44010 | (stunActors.has(row.id) ? 0x20 : 0)
          : 0x4010
    check(
      seed &&
        seed.id === row.id &&
        ((row.critterFlags ^ seed.critterFlags) & ~mask) === 0 &&
        (row.critterFlags & 0x4010) !== 0x4010,
      'reaction actor domain or flags differ',
    )
  }
}
