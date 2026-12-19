// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOriginalNpcMotionIdleCheckpoint,
  readOriginalNpcMotionQueuedCheckpoint,
  type OriginalNpcMotionIdleCheckpoint,
  type OriginalNpcMotionQueuedCheckpoint,
} from './AuthorityOriginalNpcMotion'
import { readOriginalNpcRunSharedSnapshot, type OriginalNpcRunSharedSnapshot } from './AuthorityOriginalNpcRunQueue'
import {
  captureOriginalNpcPlanningBudget,
  restoreOriginalNpcPlanningBudget,
  type OriginalNpcPlanningBudgetImage,
} from './AuthorityOriginalNpcPlanningBudget'

/** Numeric/JSON decode only: no Source actor, lifetime, runtime key or service
 * is minted. The actual World must join the COMPLETE declared roster and Core. */
export type OriginalNpcMovementRunSnapshot = Omit<OriginalNpcRunSharedSnapshot, 'budget'>
export interface OriginalNpcMovementActorSnapshot {
  readonly sourcePath: string
  readonly motion: OriginalNpcMotionIdleCheckpoint | OriginalNpcMotionQueuedCheckpoint
  readonly run: OriginalNpcMovementRunSnapshot | null
}
export interface OriginalNpcMovementSnapshot {
  readonly version: 1
  readonly profile: 'source-npc-movement-registry-v1'
  readonly budget: OriginalNpcPlanningBudgetImage
  readonly actors: readonly OriginalNpcMovementActorSnapshot[]
  readonly externalOrder: readonly string[]
}
const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  prototype = Object.getPrototypeOf,
  isProxy = types.isProxy
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original NPC movement checkpoint: ' + detail)
}
function record(input: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    input && typeof input === 'object' && !isProxy(input) && [Object.prototype, null].includes(prototype(input)),
    'plain own DATA required',
  )
  check(keys(input).length === names.length, 'exact own DATA fields required')
  const out: Record<string, unknown> = { __proto__: null } as any
  for (const name of names) {
    const d = own(input, name)
    check(d && Object.hasOwn(d, 'value'), 'own DATA field required')
    out[name] = d.value
  }
  return out
}
const runKeys = [
  'version',
  'profile',
  'actorId',
  'policy',
  'state',
  'localGeneration',
  'pump',
  'partial',
  'cell',
] as const
function sourcePath(input: unknown): string {
  check(
    typeof input === 'string' &&
      input.length > 0 &&
      input.length <= 1024 &&
      input.trim() === input &&
      !/[\x00-\x1f\x7f]/.test(input),
    'bounded Source path required',
  )
  return input
}
/** Reconstruct the existing strict Queue image with the ONE shared budget.
 * Copied DTOs remain facts; only the genuine Queue/World restore grants work. */
export function npcMovementRunImage(
  run: OriginalNpcMovementRunSnapshot | null,
  budget: OriginalNpcPlanningBudgetImage,
): OriginalNpcRunSharedSnapshot | null {
  if (run === null) return null
  check(run && typeof run === 'object' && !isProxy(run), 'saved Run own DATA required')
  const extra = own(run, 'pickupTarget') !== undefined
  const data = record(run, extra ? [...runKeys, 'pickupTarget'] : runKeys)
  return readOriginalNpcRunSharedSnapshot({ ...data, budget })
}
export function readOriginalNpcMovementSnapshot(input: unknown): OriginalNpcMovementSnapshot {
  const group = record(input, ['version', 'profile', 'budget', 'actors', 'externalOrder'])
  check(
    group.version === 1 && group.profile === 'source-npc-movement-registry-v1',
    'movement registry profile required',
  )
  // Existing pure budget parser preserves signed relative age and exact fresh
  // initialization/count/elapsed semantics, without calling a clock or owner.
  const budget = captureOriginalNpcPlanningBudget(restoreOriginalNpcPlanningBudget(group.budget, 0), 0),
    list = group.actors
  check(Array.isArray(list) && !isProxy(list) && prototype(list) === Array.prototype, 'dense movement roster required')
  const n = own(list, 'length')?.value
  check(
    Number.isSafeInteger(n) && n >= 1 && n <= 128 && keys(list).length === n + 1,
    'bounded dense movement roster required',
  )
  const actors: OriginalNpcMovementActorSnapshot[] = []
  let previous = ''
  for (let i = 0; i < n; i++) {
    const entry = own(list, String(i))
    check(entry && Object.hasOwn(entry, 'value'), 'movement roster hole/accessor refused')
    const d = record(entry.value, ['sourcePath', 'motion', 'run']),
      id = sourcePath(d.sourcePath)
    check(previous < id, 'unique sorted Source roster required')
    previous = id
    const motion =
      d.run === null ? readOriginalNpcMotionIdleCheckpoint(d.motion) : readOriginalNpcMotionQueuedCheckpoint(d.motion)
    check(motion.sourcePath === id, 'Motion actor differs from movement row')
    let run: OriginalNpcMovementRunSnapshot | null = null
    if (d.run !== null) {
      const full = npcMovementRunImage(d.run as OriginalNpcMovementRunSnapshot, budget)!
      check(full.actorId === id, 'Queue actor differs from movement row')
      const { budget: _budget, ...withoutBudget } = full
      run = freeze(withoutBudget)
    }
    actors.push(freeze({ sourcePath: id, motion, run }))
  }
  const order = group.externalOrder
  check(
    Array.isArray(order) && !isProxy(order) && prototype(order) === Array.prototype,
    'dense external cleanup order required',
  )
  const count = own(order, 'length')?.value
  check(
    Number.isSafeInteger(count) && count >= 0 && count <= 128 && keys(order).length === count + 1,
    'bounded external cleanup order required',
  )
  const externalOrder: string[] = [],
    expected = new Set(actors.filter(row => row.run?.state.process?.origin === 'external').map(row => row.sourcePath))
  for (let i = 0; i < count; i++) {
    const field = own(order, String(i))
    check(field && Object.hasOwn(field, 'value'), 'external order hole/accessor refused')
    const id = sourcePath(field.value)
    check(expected.delete(id), 'foreign or duplicate external cleanup actor')
    externalOrder.push(id)
  }
  check(expected.size === 0, 'external cleanup actor missing from order')
  return freeze({
    version: 1,
    profile: 'source-npc-movement-registry-v1',
    budget,
    actors: freeze(actors),
    externalOrder: freeze(externalOrder),
  })
}
