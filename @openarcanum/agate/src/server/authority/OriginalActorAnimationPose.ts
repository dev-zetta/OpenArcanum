// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Offsets are canonical animation state. Omission means the immutable Source
 * enrollment's offset, not an assumed zero or the current live pose. */
export interface OriginalActorAnimationWord {
  readonly actorId: string
  readonly contentIdentity: string
  readonly currentAid: number
  readonly revision: number
  readonly screenOffset?: readonly [number, number]
  readonly hitStartedAtMs?: number
}
function fail(): never {
  throw Object.assign(new Error('Original actor animation: invalid saved pose DATA'), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_ANIMATION',
  })
}
function own(input: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || types.isProxy(input) || Array.isArray(input)) fail()
  const proto = Object.getPrototypeOf(input)
  if (proto !== null && proto !== Object.prototype) fail()
  const names = Reflect.ownKeys(input)
  if (names.length !== keys.length || names.some(k => typeof k !== 'string' || !keys.includes(k))) fail()
  const out: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(input, key)
    if (!d || !Object.hasOwn(d, 'value')) fail()
    out[key] = d.value
  }
  return out
}
export function copyOriginalActorScreenOffset(input: unknown): readonly [number, number] {
  if (
    !Array.isArray(input) ||
    types.isProxy(input) ||
    Object.getPrototypeOf(input) !== Array.prototype ||
    Reflect.ownKeys(input).length !== 3
  )
    fail()
  const values: number[] = []
  for (let i = 0; i < 2; i++) {
    const d = Object.getOwnPropertyDescriptor(input, String(i)),
      v = d && Object.hasOwn(d, 'value') ? d.value : undefined
    if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff) fail()
    values.push(v)
  }
  return Object.freeze([values[0]!, values[1]!] as const)
}
export function readOriginalActorAnimationWord(input: unknown): OriginalActorAnimationWord {
  if (!input || typeof input !== 'object' || types.isProxy(input)) fail()
  const offset = Object.hasOwn(input, 'screenOffset'),
    hit = Object.hasOwn(input, 'hitStartedAtMs')
  const row = own(input, [
    'actorId',
    'contentIdentity',
    'currentAid',
    'revision',
    ...(offset ? ['screenOffset'] : []),
    ...(hit ? ['hitStartedAtMs'] : []),
  ])
  if (
    typeof row.actorId !== 'string' ||
    !row.actorId ||
    row.actorId.length > 2048 ||
    typeof row.contentIdentity !== 'string' ||
    !row.contentIdentity ||
    row.contentIdentity.length > 2048
  )
    fail()
  if (
    typeof row.currentAid !== 'number' ||
    !Number.isInteger(row.currentAid) ||
    row.currentAid < 0 ||
    row.currentAid > 0xffffffff ||
    typeof row.revision !== 'number' ||
    !Number.isSafeInteger(row.revision) ||
    row.revision < 0
  )
    fail()
  const hitStartedAtMs = row.hitStartedAtMs
  if (hit && (typeof hitStartedAtMs !== 'number' || !Number.isSafeInteger(hitStartedAtMs) || hitStartedAtMs < 0)) fail()
  return Object.freeze({
    actorId: row.actorId,
    contentIdentity: row.contentIdentity,
    currentAid: row.currentAid,
    revision: row.revision,
    ...(offset ? { screenOffset: copyOriginalActorScreenOffset(row.screenOffset) } : {}),
    ...(typeof hitStartedAtMs === 'number' ? { hitStartedAtMs } : {}),
  })
}
/** Read-only checkpoint DATA for placement planning. Full restore still requires
 * the genuine World generation, content/actor leases and scheduler join. */
export function readOriginalActorAnimationCheckpointWords(input: unknown): readonly OriginalActorAnimationWord[] {
  if (!input || typeof input !== 'object' || types.isProxy(input)) fail()
  const profile = Object.getOwnPropertyDescriptor(input, 'profile')
  if (!profile || !Object.hasOwn(profile, 'value')) fail()
  const shared = profile.value === 'original-actor-animation-shared-v1',
    row = own(
      input,
      shared
        ? ['version', 'profile', 'actors', 'cells']
        : ['version', 'profile', 'clockNative', 'pumpRemainder', 'nextSlot', 'nextSerial', 'actors', 'slots'],
    )
  if (row.version !== 1 || (!shared && row.profile !== 'original-actor-animation-v1')) fail()
  const actors = row.actors
  if (
    !Array.isArray(actors) ||
    types.isProxy(actors) ||
    Object.getPrototypeOf(actors) !== Array.prototype ||
    actors.length > 216 ||
    Reflect.ownKeys(actors).length !== actors.length + 1
  )
    fail()
  const out: OriginalActorAnimationWord[] = [],
    ids = new Set<string>()
  for (let i = 0; i < actors.length; i++) {
    const d = Object.getOwnPropertyDescriptor(actors, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail()
    const word = readOriginalActorAnimationWord(d.value)
    if (ids.has(word.actorId)) fail()
    ids.add(word.actorId)
    out.push(word)
  }
  return Object.freeze(out)
}
/** Read only active-subject DATA for cross-owner restore checks. Full native
 * queue/scheduler decoding remains the defining animation owner's job. */
export function readOriginalActorAnimationCheckpointActiveSubjects(input: unknown): ReadonlySet<string> {
  readOriginalActorAnimationCheckpointWords(input)
  const shared = Object.getOwnPropertyDescriptor(input, 'profile')!.value === 'original-actor-animation-shared-v1',
    slots = Object.getOwnPropertyDescriptor(input, shared ? 'cells' : 'slots')!.value
  if (
    !Array.isArray(slots) ||
    types.isProxy(slots) ||
    Object.getPrototypeOf(slots) !== Array.prototype ||
    slots.length > 216 ||
    Reflect.ownKeys(slots).length !== slots.length + 1
  )
    fail()
  const ids = new Set<string>()
  for (let i = 0; i < slots.length; i++) {
    const d = Object.getOwnPropertyDescriptor(slots, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail()
    const cell = own(
        d.value,
        shared
          ? ['slot', 'generation', 'allocationSerial', 'localGeneration', 'state', 'pump']
          : ['slot', 'generation', 'serial', 'state', 'pump'],
      ),
      state = own(cell.state, [
        'actorId',
        'active',
        'flags',
        'currentState',
        'frames',
        'path',
        'extraTarget',
        'frameIntervalMs',
        'dueAnimationMs',
        'process',
      ])
    if (typeof state.actorId !== 'string' || !state.actorId || typeof state.active !== 'boolean') fail()
    if (state.active || state.process !== null) ids.add(state.actorId)
  }
  return ids
}
