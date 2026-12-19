// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'
/** Literal42C0F0. Providers are the current selected callback's capabilities;
 * identifiers and numeric artwork grant no Source or mutation permission. */
export interface OriginalAttackFaceTargetHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  assertionFailed(line: 0x2280 | 0x2281 | 0x22b0 | 0x22b1, expression: string): void
  intField(id: OriginalCombatObjectId, field: 1 | 0x14 | 0x14f | 0xda): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  direction(source: OriginalCombatLocation, target: OriginalCombatLocation): number
  withRotation(aid: number, direction: number): number
  /** Native502220: zero means file exists, independent of current frame. */
  artExists(aid: number): number
  installAid(id: OriginalCombatObjectId, aid: number): void
  /** Actual current-frame+48. Distinct from frame90 and previous-word50. */
  storeFrameAid(aid: number): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original face target: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function scalar(value: unknown): void {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    if (
      !types.isProxy(value) &&
      types.isPromise(value) &&
      Object.getPrototypeOf(value) === Promise.prototype &&
      !Object.hasOwn(value, 'constructor')
    )
      void Promise.prototype.then.call(value, undefined, () => {})
    fail('synchronous scalar result required')
  }
}
function integer(value: unknown, low: number, high: number): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < low || value > high)
    fail('native integer required')
  return value
}
function word(value: unknown): number {
  return integer(value, -0x80000000, 0xffffffff) >>> 0
}
function effect(value: unknown): void {
  scalar(value)
  if (value !== undefined) fail('native effect must return void')
}
function identity(value: OriginalCombatObjectId): OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('retained object identity required')
  return value
}
function point(value: OriginalCombatLocation): OriginalCombatLocation {
  if (!value || typeof value !== 'object' || types.isProxy(value) || types.isPromise(value))
    fail('packed LOCATION data required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value'))
    fail('packed LOCATION data required')
  return { low: word(low.value), high: word(high.value) }
}
function faceTarget(host: OriginalAttackFaceTargetHost, flee: boolean): 0 | 1 {
  return host.guard(() => {
    const source = identity(host.sourceId()),
      target = identity(host.targetId())
    if (source === null) effect(host.assertionFailed(flee ? 0x22b0 : 0x2280, 'sourceObj != OBJ_HANDLE_NULL'))
    if (target === null) effect(host.assertionFailed(flee ? 0x22b1 : 0x2281, 'targetObj != OBJ_HANDLE_NULL'))
    if (source === null || target === null) return 0
    if ((word(host.intField(source, 0x14)) & 0x10000) !== 0) return 0
    const type = word(host.intField(source, 0x14f))
    if ((type === 15 || type === 16) && (word(host.intField(source, 0xda)) & 0x60) !== 0) return 0
    //42C240 reads source then target;42C0F0 reads target then source.
    const first = point(host.location(flee ? source : target)),
      second = point(host.location(flee ? target : source)),
      direction = integer(host.direction(flee ? first : second, flee ? second : first), -0x80000000, 0x7fffffff),
      aid = word(host.withRotation(word(host.intField(source, 1)), direction))
    if (integer(host.artExists(aid), -0x80000000, 0x7fffffff) === 0) {
      effect(host.installAid(source, aid))
      effect(host.storeFrameAid(aid))
    }
    return 1
  })
}
export function originalAttackFaceTarget(host: OriginalAttackFaceTargetHost): 0 | 1 {
  return faceTarget(host, false)
}
/** Literal42C240, preserving its different LOCATION and assertion order. */
export function originalAttackFaceFleeTarget(host: OriginalAttackFaceTargetHost): 0 | 1 {
  return faceTarget(host, true)
}
