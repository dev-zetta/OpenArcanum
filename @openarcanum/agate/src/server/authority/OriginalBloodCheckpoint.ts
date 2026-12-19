// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { BloodBirthDeclaration } from './AuthorityBloodBirths'
import type { ScriptCorpseDecayEvent } from '../../shared/scripting/ScriptApi'

/** A real45EBE0 request, separate from the animation's lifetime. Multiple
 * requests retain their original insertion order and are consumed one at a time. */
export interface OriginalBloodDecayCheckpoint {
  readonly dueMs: number
  readonly scheduledAtSeconds: number
}
export function readOriginalBloodDecays(input: unknown): readonly OriginalBloodDecayCheckpoint[] {
  let previous = 0
  return Object.freeze(
    array(input, 4096).map(raw => {
      const v = fields(raw, ['dueMs', 'scheduledAtSeconds']),
        dueMs = integer(v.dueMs, 172800000, Number.MAX_SAFE_INTEGER),
        scheduledAtSeconds = integer(v.scheduledAtSeconds, -0x80000000, 0x7fffffff)
      check(dueMs >= previous, 'blood decay requests must retain deadline order')
      previous = dueMs
      return Object.freeze({ dueMs, scheduledAtSeconds })
    }),
  )
}
/** A consistency check only. Callers supply a genuine committed or prepared
 * Script queue and calendar; this DATA never grants event dispatch authority. */
export function validateOriginalBloodDecayQueue(
  rows: readonly Readonly<{ id: string; decays: readonly OriginalBloodDecayCheckpoint[] }>[],
  events: readonly Readonly<{ dueMs: number; event: Readonly<ScriptCorpseDecayEvent> }>[],
  secondsAtElapsed: (clockMs: number) => number,
): void {
  const pending = new Map<string, number>(),
    ids = new Set<string>()
  const key = (id: string, dueMs: number, seconds: number) => JSON.stringify([id, dueMs, seconds])
  for (const row of rows) {
    check(typeof row.id === 'string' && !ids.has(row.id), 'unique blood timer owner required')
    ids.add(row.id)
    for (const d of readOriginalBloodDecays(row.decays)) {
      check(secondsAtElapsed(d.dueMs - 172800000) === d.scheduledAtSeconds, 'blood decay clock/calendar differs')
      const k = key(row.id, d.dueMs, d.scheduledAtSeconds)
      pending.set(k, (pending.get(k) ?? 0) + 1)
    }
  }
  for (const { dueMs, event } of events) {
    check(
      event.kind === 'original-corpse-decay' &&
        event.nativeType === 24 &&
        event.holderId !== null &&
        ids.has(event.holderId),
      'blood timer has no actual lifecycle owner',
    )
    const k = key(event.holderId, dueMs, event.scheduledAtSeconds),
      count = pending.get(k) ?? 0
    check(count > 0, 'unexpected or changed blood decay event')
    if (count === 1) pending.delete(k)
    else pending.set(k, count - 1)
  }
  check(pending.size === 0, 'missing blood decay event')
}

/** Saved body DATA. The actual birth owner must reacquire allocations,
 * validate source/terrain/ART and join References before installing it. */
export interface OriginalBloodBodyCheckpoint {
  readonly declaration: BloodBirthDeclaration
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly baseFlags: readonly string[]
  readonly currentAid: number
}
export interface OriginalBloodBodiesCheckpoint {
  readonly version: 1
  readonly contentIdentity: string
  readonly nextSequence: number
  readonly identityFloor: number
  readonly bodies: readonly OriginalBloodBodyCheckpoint[]
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original blood checkpoint: ' + detail), { code: 'INVALID_ORIGINAL_BLOOD_CHECKPOINT' })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function fields(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary own DATA required',
  )
  check(Reflect.ownKeys(value).length === names.length, 'exact body fields required')
  const out: Record<string, unknown> = {}
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(value, name)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA field required: ' + name)
    out[name] = d.value
  }
  return out
}
function integer(value: unknown, min: number, max: number): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max,
    'bounded integer required',
  )
  return value
}
function text(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded identity required',
  )
  return value
}
function array(value: unknown, max: number): unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= max &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense array required',
  )
  const out: unknown[] = []
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'array own DATA required')
    out.push(d.value)
  }
  return out
}
function pair(value: unknown, signed = false): readonly [number, number] {
  const a = array(value, 2)
  check(a.length === 2, 'coordinate pair required')
  return Object.freeze([
    integer(a[0], signed ? -0x80000000 : 0, 0x7fffffff),
    integer(a[1], signed ? -0x80000000 : 0, 0x7fffffff),
  ])
}
export function readOriginalBloodBodiesCheckpoint(input: unknown): OriginalBloodBodiesCheckpoint {
  const v = fields(input, ['version', 'contentIdentity', 'nextSequence', 'identityFloor', 'bodies']),
    identity = text(v.contentIdentity)
  check(v.version === 1 && /^[a-f0-9]{64}$/.test(identity), 'version/content identity differs')
  const next = integer(v.nextSequence, 1, 4097),
    floor = integer(v.identityFloor, next, 4097),
    bodies: OriginalBloodBodyCheckpoint[] = []
  let previous = 0
  for (const raw of array(v.bodies, 4096)) {
    const b = fields(raw, ['declaration', 'location', 'offset', 'baseFlags', 'currentAid']),
      d = fields(b.declaration, [
        'id',
        'sequence',
        'contentIdentity',
        'basicPrototypeId',
        'prototypeId',
        'mapId',
        'location',
      ]),
      sequence = integer(d.sequence, 1, next - 1),
      id = text(d.id)
    check(
      sequence > previous &&
        id === 'authority:blood:' + sequence &&
        d.contentIdentity === identity &&
        d.basicPrototypeId === 4028 &&
        d.prototypeId === 4048,
      'blood birth identity/recipe differs',
    )
    previous = sequence
    const location = pair(b.location),
      birthLocation = pair(d.location),
      offset = pair(b.offset, true),
      flags = array(b.baseFlags, 64).map(text)
    check(
      location[0] === birthLocation[0] && location[1] === birthLocation[1],
      'blood cannot change its logical birth tile',
    )
    check(new Set(flags).size === flags.length, 'duplicate blood flag')
    const aid = integer(b.currentAid, 0, 0xffffffff)
    check(aid >>> 28 === 4, 'blood requires Scenery ART')
    bodies.push(
      Object.freeze({
        declaration: Object.freeze({
          id,
          sequence,
          contentIdentity: identity,
          basicPrototypeId: 4028,
          prototypeId: 4048,
          mapId: text(d.mapId),
          location: birthLocation,
        }),
        location,
        offset,
        baseFlags: Object.freeze(flags),
        currentAid: aid,
      }),
    )
  }
  return Object.freeze({
    version: 1,
    contentIdentity: identity,
    nextSequence: next,
    identityFloor: floor,
    bodies: Object.freeze(bodies),
  })
}
