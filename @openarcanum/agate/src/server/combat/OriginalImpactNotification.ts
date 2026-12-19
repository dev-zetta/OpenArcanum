// SPDX-License-Identifier: GPL-3.0-or-later
/** Native4A9650 dispatch,4A9AD0 PC response,4A9B80 follower propagation and
 *4A9E10 alarms. Ports own Source identity, state, AI, Script and transactions.
 * This module grants no world access. NPC target/witness effects retain their
 * separate defining owners; they are never silently converted to success. */
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
type Id = OriginalCombatObjectId
export interface OriginalImpactNotificationHost {
  guard<T>(body: () => T): T
  intField(actor: Id, field: 0x13 | 0x16 | 0xda | 0xdb | 0x118 | 0x14f): number
  setNpcFlags(actor: Id, value: number): void
  isDead(actor: Id): boolean
  isSleeping(actor: Id): boolean //45D870; distinct from fatigue-based45D800
  wake(actor: Id): void //4AD0B0
  multiplayerFlags(): number
  leader(actor: Id): Id //45DE00: direct NPC_LEADER, NULL for non-NPC
  pcLeader(actor: Id): Id //45DDA0: follow leaders until PC, NULL for PC itself
  isResting(actor: Id): boolean //45EDE0: CRITTER_FLAGS bit0
  stopPartyResting(actor: Id): void //45EE30
  followers(actor: Id): readonly string[] //4411C0: copied fieldF1, stored order
  notifyFollower(witness: Id, source: Id, target: Id, attackerSide: 0 | 1, quiet: 0 | 1, fromLeader: 0 | 1): void //4A9C00
  notifyNpcFromObject(target: Id, source: Id): void //4AABE0(mode1)
  /** The remaining4A9650 NPC-target tail: facing, focus, hostility/reaction,
   * leader injury responses and AI state. A host must implement or refuse it. */
  notifyNpcTarget(target: Id, source: Id, sourceType: number, quiet: 0 | 1): void
  notifyPcCallback(target: Id): void //optional5F848C(target,NULL)
  isCombatMode(actor: Id): boolean //4B3D50
  enterCombat(actor: Id): void //4B3F50
  localTurnActorEnabled(): boolean //4B6D70; reached only on entering combat
  stageLocalTurnActor(actor: Id): void //4B6E70
  hasHeader8ZeroGoal(actor: Id): boolean //423300, native slot order
  isFirstGoalRootIdle(actor: Id): boolean //423470
  autoAttack(actor: Id): boolean //4B8230: actual local config/legacy authority
  hasGoal19(actor: Id): boolean //44E830(type19,depth0)
  startAutoAttack(target: Id, source: Id): void //434AE0
  distance(first: Id, second: Id): number //441AE0/4B96F0, integer tile distance
  nearbyNpcs(center: Id, radius: number): readonly string[] //4AE4E0/440B40, mask10000
  notifyNearbyNpc(witness: Id, source: Id, target: Id, loudness: 0 | 1 | 2): void //4A9F10
}
/** Protected PE5B50C0: native quiet/normal/loud square radii. */
export const ORIGINAL_IMPACT_ALERT_RADII = Object.freeze([2, 8, 15] as const)
function fail(detail: string): never {
  throw Object.assign(new Error('Original impact notification: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_IMPACT_NOTIFICATION',
  })
}
const own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function call(
  h: OriginalImpactNotificationHost,
  name: keyof OriginalImpactNotificationHost,
  args: unknown[] = [],
): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('ordinary native ports required')
  const d = own(h, name)
  if (
    !d ||
    !has(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous native port required: ' + name)
  const value = apply(d.value, h, args)
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(then, value, [undefined, () => {}])
    }
    fail('synchronous native result required: ' + name)
  }
  return value
}
function write(
  h: OriginalImpactNotificationHost,
  name: keyof OriginalImpactNotificationHost,
  args: unknown[] = [],
): void {
  if (call(h, name, args) !== undefined) fail('void native mutation required: ' + name)
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native integer word required')
  return value >>> 0
}
function predicate(value: unknown): boolean {
  if (typeof value !== 'boolean') fail('native predicate required')
  return value
}
function id(value: unknown): Id {
  if (value !== null && (typeof value !== 'string' || value.length === 0 || value.length > 1024))
    fail('native object identity required')
  return value as Id
}
function ids(value: unknown): readonly string[] {
  if (!Array.isArray(value) || types.isProxy(value)) fail('copied native object list required')
  const length = own(value, 'length')
  if (!length || !has(length, 'value') || !Number.isInteger(length.value) || length.value < 0 || length.value > 100000)
    fail('bounded native object list required')
  const result: string[] = []
  for (let i = 0; i < length.value; i++) {
    const row = own(value, String(i))
    if (!row || !has(row, 'value')) fail('native list requires dense own DATA')
    const selected = id(row.value)
    if (selected === null) fail('NULL native list member requires its object reader')
    Object.defineProperty(result, i, { value: selected, enumerable: true, configurable: true, writable: true })
  }
  return Object.freeze(result)
}
function run(h: OriginalImpactNotificationHost, body: () => void): void {
  let invoked = false,
    complete = false
  const result = call(h, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      body()
      complete = true
    },
  ])
  if (!invoked || !complete || result !== undefined) fail('actual synchronous native guard required')
}
function followers(h: OriginalImpactNotificationHost, source: Id, target: Id, attackerSide: 0 | 1, quiet: 0 | 1): void {
  if (source === target) return
  const copied = ids(call(h, 'followers', [source]))
  for (let i = 0; i < copied.length; i++)
    write(h, 'notifyFollower', [copied[i]!, source, target, attackerSide, quiet, 0])
}
function pc(h: OriginalImpactNotificationHost, target: Id, source: Id): void {
  if (target === source) return
  write(h, 'notifyPcCallback', [target])
  if (!predicate(call(h, 'isCombatMode', [target]))) {
    write(h, 'enterCombat', [target])
    if (predicate(call(h, 'localTurnActorEnabled'))) write(h, 'stageLocalTurnActor', [source])
  }
  if (predicate(call(h, 'hasHeader8ZeroGoal', [target])) && !predicate(call(h, 'isFirstGoalRootIdle', [target]))) return
  if (predicate(call(h, 'autoAttack', [target])) && !predicate(call(h, 'hasGoal19', [target])))
    write(h, 'startAutoAttack', [target, source])
}
function nearby(h: OriginalImpactNotificationHost, target: Id, source: Id, loudness: 0 | 1 | 2): void {
  const distance = call(h, 'distance', [source, target])
  if (typeof distance !== 'number' || !Number.isInteger(distance) || distance < 0 || distance > 0x7fffffff)
    fail('native tile distance required')
  const radius = ORIGINAL_IMPACT_ALERT_RADII[loudness]
  if (distance < ORIGINAL_IMPACT_ALERT_RADII[2] * 2) {
    const copied = ids(call(h, 'nearbyNpcs', [source, radius]))
    for (let i = 0; i < copied.length; i++) write(h, 'notifyNearbyNpc', [copied[i]!, source, target, loudness])
  }
  if (distance > 1) {
    const copied = ids(call(h, 'nearbyNpcs', [target, radius]))
    for (let i = 0; i < copied.length; i++) write(h, 'notifyNearbyNpc', [copied[i]!, source, target, loudness])
  }
}
export function notifyOriginalPcCombatImpact(h: OriginalImpactNotificationHost, target: Id, source: Id): void {
  run(h, () => pc(h, id(target), id(source)))
}
export function propagateOriginalImpactFollowers(
  h: OriginalImpactNotificationHost,
  source: Id,
  target: Id,
  attackerSide: 0 | 1,
  quiet: 0 | 1,
): void {
  run(h, () => {
    if ((attackerSide !== 0 && attackerSide !== 1) || (quiet !== 0 && quiet !== 1))
      fail('native propagation bits required')
    followers(h, id(source), id(target), attackerSide, quiet)
  })
}
export function alertOriginalNearbyNpcs(
  h: OriginalImpactNotificationHost,
  target: Id,
  source: Id,
  loudness: 0 | 1 | 2,
): void {
  run(h, () => {
    if (loudness !== 0 && loudness !== 1 && loudness !== 2) fail('native loudness index0..2 required')
    nearby(h, id(target), id(source), loudness)
  })
}
export function notifyOriginalCombatImpact(
  h: OriginalImpactNotificationHost,
  source: Id,
  target: Id,
  loudness: 0 | 1 | 2,
  flags: number,
): void {
  run(h, () => {
    source = id(source)
    target = id(target)
    flags = word(flags)
    if (source === null || target === null) return
    if (loudness !== 0 && loudness !== 1 && loudness !== 2) fail('native loudness index0..2 required')
    const targetType = word(call(h, 'intField', [target, 0x14f])),
      targetCritter = targetType === 15 || targetType === 16
    if (targetCritter) {
      if ((word(call(h, 'intField', [target, 0xdb])) & 0x200) !== 0 || predicate(call(h, 'isDead', [target]))) return
      if (predicate(call(h, 'isSleeping', [target]))) write(h, 'wake', [target])
    }
    if (
      (word(call(h, 'intField', [target, 0x13])) & 0x400102) !== 0 ||
      word(call(h, 'intField', [target, 0x16])) === 0x1a3f ||
      targetType === 0 ||
      source === target
    )
      return
    const network = word(call(h, 'multiplayerFlags'))
    if ((network & 1) !== 0 && (network & 2) === 0) return
    const sourceType = word(call(h, 'intField', [source, 0x14f]))
    if (sourceType !== 15 && sourceType !== 16) {
      if (targetType === 16) write(h, 'notifyNpcFromObject', [target, source])
      return
    }
    if ((flags & 4) !== 0) {
      const leader = id(call(h, 'leader', [source]))
      if (leader !== null) write(h, 'notifyFollower', [source, leader, target, 1, 0, 1])
      return
    }
    const quiet = (flags & 1) as 0 | 1
    if ((flags & 2) === 0) followers(h, source, target, 1, quiet)
    if (!targetCritter) return
    const leader = id(call(h, 'pcLeader', [target])) ?? target
    if (predicate(call(h, 'isResting', [leader]))) write(h, 'stopPartyResting', [leader])
    if (targetType === 16)
      write(h, 'setNpcFlags', [target, (word(call(h, 'intField', [target, 0x118])) & 0xfffff7ff) >>> 0])
    if ((flags & 2) === 0) {
      if (targetType === 15) pc(h, target, source)
      followers(h, target, source, 0, quiet)
      if (quiet === 0) nearby(h, target, source, loudness)
    }
    if (targetType === 16) write(h, 'notifyNpcTarget', [target, source, sourceType, quiet])
  })
}
