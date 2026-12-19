// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'

interface OriginalAttackApproachBase {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  /** Native assertion reporting and debug break, in their original order. */
  assertionFailed(address: '00424D90' | '00425130' | '004296D0' | '00429AD0', line: number, expression: string): void
}
export interface OriginalAttackAtTargetLocationHost extends OriginalAttackApproachBase {
  targetLocation(): OriginalCombatLocation // recovered selector5 LOCATION
  location(id: OriginalCombatObjectId): OriginalCombatLocation //406DA0 LOCATION2
}
export interface OriginalAttackNearTargetHost extends OriginalAttackApproachBase {
  targetId(): OriginalCombatObjectId
  rangeData(): number // current native frame+40h; signed32
  location(id: OriginalCombatObjectId): OriginalCombatLocation //406DA0 LOCATION2
  distance(from: OriginalCombatLocation, to: OriginalCombatLocation): bigint //4B96F0, signed64 result
  rotation(from: OriginalCombatLocation, to: OriginalCombatLocation, target: OriginalCombatObjectId): number //4B8D50
  /**425840 includes genuine target NoBlock save/set/restore, terrain and
   * traversal. This port is not a distance-only or caller clear-ray verdict. */
  collision(
    source: OriginalCombatObjectId,
    from: OriginalCombatLocation,
    to: OriginalCombatLocation,
    rotation: number,
  ): number
}
export interface OriginalAttackApproachSoundHost extends OriginalAttackApproachBase {
  soundId(): number // current native frame+98h
  playSound(id: number, repeat: 1, source: OriginalCombatObjectId): unknown //41B930
  stackDepth(): number // native slot+30h, freshly read at each loop test
  setFrameSound(index: number, id: -1): unknown // slot+D0h+178h*index
}
export interface OriginalAttackUsesRangedWeaponHost extends OriginalAttackApproachBase {
  selectWeapon(source: OriginalCombatObjectId): OriginalCombatObjectId //4B23B0
  weaponRange(weapon: OriginalCombatObjectId, source: OriginalCombatObjectId): number //465E30
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack approach: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_APPROACH',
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
  fail('native port must complete synchronously with a scalar result')
}
function signed(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native operand required')
  return value
}
function bits(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function object(value: unknown): OriginalCombatObjectId {
  scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native retained object identity required')
  return value as OriginalCombatObjectId
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native own-DATA record required')
  if (isPromise(value)) scalar(value)
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('native field must be own DATA')
  return d.value
}
function location(value: unknown): OriginalCombatLocation {
  return freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function distance(value: unknown): bigint {
  scalar(value)
  if (typeof value !== 'bigint' || value < -0x8000000000000000n || value > 0x7fffffffffffffffn)
    fail('signed64 native distance required')
  return value
}
function assertion(
  host: OriginalAttackApproachBase,
  address: Parameters<OriginalAttackApproachBase['assertionFailed']>[0],
  line: number,
  expression: string,
): void {
  const result = host.assertionFailed(address, line, expression)
  scalar(result)
  if (result !== undefined) fail('native assertion must return no result')
}
function depth(host: OriginalAttackApproachSoundHost): number {
  const value = signed(host.stackDepth())
  if (value < -1 || value > 7) fail('native eight-frame stack depth required')
  return value
}

/**424D90 reads recovered selector5 before asserting the source, then compares
 * both packed LOCATION halves. Obj.h field2 is LOCATION, not an art word. */
export function originalAttackAtTargetLocation(host: OriginalAttackAtTargetLocationHost): 0 | 1 {
  return host.guard(() => {
    const target = location(host.targetLocation()),
      source = object(host.sourceId())
    if (source === null) {
      assertion(host, '00424D90', 0xcf9, 'obj != OBJ_HANDLE_NULL')
      return 0
    }
    const current = location(host.location(source))
    return current.low === target.low && current.high === target.high ? 1 : 0
  })
}
/**425130. The first target/source LOCATION pair belongs only to distance.
 * On the near branch the source and target are read again, in reverse order,
 * before the exact object-aware direction and425840 collision query. */
export function originalAttackNearTarget(host: OriginalAttackNearTargetHost): 0 | 1 {
  return host.guard(() => {
    const source = object(host.sourceId()),
      target = object(host.targetId()),
      range = signed(host.rangeData())
    if (source === null) assertion(host, '00425130', 0xdcc, 'sourceObj != OBJ_HANDLE_NULL')
    if (target === null) assertion(host, '00425130', 0xdcd, 'targetObj != OBJ_HANDLE_NULL')
    if (source === null || target === null) return 0
    const to = location(host.location(target)),
      from = location(host.location(source))
    if (distance(host.distance(from, to)) > BigInt(range)) return 0
    const currentFrom = location(host.location(source)),
      currentTo = location(host.location(target)),
      rotation = bits(host.rotation(currentFrom, currentTo, target))
    return signed(host.collision(source, currentFrom, currentTo, rotation)) === 0 ? 1 : 0
  })
}
/**4296D0. A real sound0 is not the native -1 sentinel. Reset every reached
 * ancestor sound only after the actual synchronous sound operation returns. */
export function originalAttackApproachSound(host: OriginalAttackApproachSoundHost): 1 {
  return host.guard(() => {
    const source = object(host.sourceId())
    if (source === null) {
      assertion(host, '004296D0', 0x1aaa, 'selfObj != OBJ_HANDLE_NULL')
      return 1
    }
    const id = signed(host.soundId())
    if (id !== -1) {
      scalar(host.playSound(id, 1, source))
      if (depth(host) >= 0) {
        let index = 0
        do {
          scalar(host.setFrameSound(index, -1))
          index++
        } while (index <= depth(host))
      }
    }
    return 1
  })
}
/**429AD0 chooses native61 versus80 from the actual selected weapon range. */
export function originalAttackUsesRangedWeapon(host: OriginalAttackUsesRangedWeaponHost): 0 | 1 {
  return host.guard(() => {
    const source = object(host.sourceId())
    if (source === null) {
      assertion(host, '00429AD0', 0x1b60, 'sourceObj != OBJ_HANDLE_NULL')
      return 0
    }
    const weapon = object(host.selectWeapon(source))
    return weapon !== null && signed(host.weaponRange(weapon, source)) > 1 ? 1 : 0
  })
}
