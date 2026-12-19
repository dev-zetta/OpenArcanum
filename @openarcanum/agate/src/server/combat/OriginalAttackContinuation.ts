// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'

/** Only fields explicitly written to the local426500 scratch by4294F0.
 * All other native bytes remain unavailable, not synthetic zero padding.
 * This record is constructor input for the genuine path owner, not permission
 * or a mutable native result buffer. Property order follows the actual ASM. */
export interface OriginalAttackContinuationPathInitializers {
  readonly field00: 0
  readonly fieldE0: 0
  readonly fieldE4: 0
  readonly fieldD4: 0
  readonly fieldD8: 0
  readonly fieldD0: 0
}
export interface OriginalAttackContinuationHost {
  guard<T>(body: () => T): T
  assertionFailed(address: '004294F0', line: 0x1a5b | 0x1a5c, expression: string): void
  sourceActive(id: OriginalCombatObjectId): number //45D790, deliberately queried twice for Critters
  intField(id: OriginalCombatObjectId, field: 0x13 | 0x14 | 0xdb | 0x14f): number
  isDead(id: OriginalCombatObjectId): number //45D8D0; only reached for target PC/NPC
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  /** Actual4ADE00 out-handle. Its integer cost/return is ignored by4294F0;
   * do not replace this with a caller clear-LOS boolean or target heuristic. */
  obstruction(
    source: OriginalCombatObjectId,
    to: OriginalCombatLocation,
  ): Readonly<{ blockerId: OriginalCombatObjectId }>
  /** Actual426500. It may write its private working path; this caller observes
   * only native truthiness. The target LOCATION is captured before4ADE00. */
  probePath(
    source: OriginalCombatObjectId,
    to: OriginalCombatLocation,
    initial: OriginalAttackContinuationPathInitializers,
    mode: 1,
  ): number
}
const apply = Reflect.apply,
  descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
const pathInitializers: OriginalAttackContinuationPathInitializers = freeze({
  field00: 0,
  fieldE0: 0,
  fieldE4: 0,
  fieldD4: 0,
  fieldD8: 0,
  fieldD0: 0,
})
function fail(detail: string): never {
  throw Object.assign(new Error('Original Attack continuation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_CONTINUATION',
  })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      base = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      base &&
      own(base, 'value') &&
      base.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      apply(promiseThen, value, [undefined, () => {}])
  }
  fail('native query/effect must complete synchronously without a thenable')
}
function signed(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native result required')
  return value
}
function bits(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function identity(value: unknown): asserts value is OriginalCombatObjectId {
  scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('retained object identity required')
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native own-DATA out record required')
  if (isPromise(value)) scalar(value)
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('native out field must be own DATA')
  return d.value
}
function location(value: unknown): OriginalCombatLocation {
  return freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function assertion(host: OriginalAttackContinuationHost, line: 0x1a5b | 0x1a5c, expression: string): void {
  const result = host.assertionFailed('004294F0', line, expression)
  scalar(result)
  if (result !== undefined) fail('native assertion must return no result')
}
/** Literal4294F0 control flow. Generic hosts, strings and path initializers
 * supply no Source/Reference/actor/draft/Common/terrain/attack authority. */
export function canContinueOriginalAttack(
  sourceId: OriginalCombatObjectId,
  targetId: OriginalCombatObjectId,
  host: OriginalAttackContinuationHost,
): 0 | 1 {
  return host.guard(() => {
    identity(sourceId)
    identity(targetId)
    if (sourceId === null) assertion(host, 0x1a5b, 'sourceObj != OBJ_HANDLE_NULL')
    if (targetId === null) assertion(host, 0x1a5c, 'targetObj != OBJ_HANDLE_NULL')
    if (sourceId === null || targetId === null) return 0
    if (signed(host.sourceActive(sourceId)) === 0) return 0
    if ((bits(host.intField(targetId, 0x13)) & 3) !== 0) return 0
    const sourceType = bits(host.intField(sourceId, 0x14f))
    if ((sourceType === 15 || sourceType === 16) && signed(host.sourceActive(sourceId)) === 0) return 0
    const targetType = bits(host.intField(targetId, 0x14f))
    if ((targetType === 15 || targetType === 16) && signed(host.isDead(targetId)) !== 0) return 0
    if ((bits(host.intField(sourceId, 0x14)) & 4) !== 0 && (bits(host.intField(sourceId, 0xdb)) & 0x400) === 0) return 0
    const at = location(host.location(targetId)),
      blocker = data(host.obstruction(sourceId, at), 'blockerId')
    identity(blocker)
    if (blocker !== null && blocker !== targetId && signed(host.probePath(sourceId, at, pathInitializers, 1)) === 0)
      return 0
    return 1
  })
}
