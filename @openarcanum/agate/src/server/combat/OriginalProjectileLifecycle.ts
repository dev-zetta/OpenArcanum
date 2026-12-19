// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalProjectileStart } from './OriginalRangedAttack'
import type { OriginalActorGoalHeader } from '../authority/OriginalActorGoalSlots'

/** Actual header at5A9DD0, selected by5B03D0[36]. The first DWORD is its
 * seven-state count, not its goal ID. This DATA grants no goal permission. */
export const ORIGINAL_PROJECTILE_GOAL_HEADER: OriginalActorGoalHeader = Object.freeze({
  goal: 36,
  priority: 5,
  header8: 0,
  aliases: Object.freeze([-1, -1, -1]) as readonly [number, number, number],
})

/** Numeric/native call ordering only. A frame token, object ID or these ports
 * grant no allocation, goal-slot, reference, Source or transaction authority.
 * The real owner must bind every reached port to the same guarded draft. */
export interface OriginalProjectileStartupHost<Frame extends object> {
  guard<T>(body: () => T): T
  interrupt(projectileId: string, priority: 4, secondary: 0, forced: 1): number
  /** Actual44D4E0/44D3B0; initialize sparse words then arbitrate at the
   * actual goal header priority. Saved notifications are captured on submission. */
  initializeGoal(projectileId: string, goal: 36): Frame | null
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  /** Actual4B6A00, including its original x87 geometry. */
  trajectoryDirection(from: OriginalCombatLocation, to: OriginalCombatLocation): number
  orientMissileAid(aid: number, direction: number): number //4B6B10
  setCurrentAid(projectileId: string, aid: number): void //4EDCE0
  currentAid(id: OriginalCombatObjectId): number
  aidRotation(aid: number): number
  /** One local DATA patch: offsets10h/20h target,28h source,30h location,
   *90h missile AID. Other words retain their real initialized/unknown values. */
  writeGoalOperands(frame: Frame, request: Readonly<OriginalProjectileStart>): void
  objectType(id: string): number
  weaponBasicPrototype(id: string): number //49B290
  /** Actual5DE610 MES row's DWORD+14h, not a guessed delay or animation ID. */
  weaponProjectileValue(key: number): number | null
  setGoalWeaponValue(frame: Frame, value: number): void //frame+98h
  /**44D520 writes the three-DWORD AnimID output at this original address.
   * It is NOT the goal36 header pointer (which is5A9DD0). */
  submitGoal(frame: Frame, animIdOutput: 0x5a1908): number
}
export interface OriginalProjectileRetirementHost {
  guard<T>(body: () => T): T
  multiplayerFlags(): number
  projectileFlags(id: string): number
  projectileWeapon(id: string): OriginalCombatObjectId
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  setProjectileFlags(id: string, value: number): void
  /** Actual4EDF20: zero screen offsets, no camera pan. */
  moveDroppedWeapon(id: OriginalCombatObjectId, at: OriginalCombatLocation, x: 0, y: 0, pan: 0): void
  clearObjectFlags(id: OriginalCombatObjectId, mask: 2): void //4EFEE0/43D280, Off
  destroyProjectile(id: string): void //43CCA0
  critterFlags2(id: OriginalCombatObjectId): number
  setCritterFlags2(id: OriginalCombatObjectId, value: number): void
  /**435A00 redirects the EXISTING compatible goal36, never allocates a second
   * projectile. Zero means it could not find that goal; ordinary cleanup follows. */
  redirectReturn(id: string, at: OriginalCombatLocation, originalTargetId: OriginalCombatObjectId): number
  notifyReturnedWeapon(attackerId: OriginalCombatObjectId, originalTargetId: OriginalCombatObjectId): void //4A9AD0
  weaponLoudness(weaponId: OriginalCombatObjectId): number //4B2810
  notifyImpact(
    attackerId: OriginalCombatObjectId,
    targetId: OriginalCombatObjectId,
    loudness: number,
    intercepted: 0 | 1,
  ): void //4A9650
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original projectile lifecycle: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    fail('signed32 value required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff)
    fail('native32 value required')
  return v >>> 0
}
function identity(v: unknown): asserts v is OriginalCombatObjectId {
  if (v !== null && (typeof v !== 'string' || !v || v.length > 2048 || /[\x00-\x1f\x7f]/.test(v)))
    fail('retained object identity required')
}
function location(v: OriginalCombatLocation): OriginalCombatLocation {
  if (!v || typeof v !== 'object') fail('native location required')
  return Object.freeze({ low: word(v.low), high: word(v.high) })
}
const promiseThen = Promise.prototype.then,
  promisePrototype = Promise.prototype,
  promiseSpecies = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  NativePromise = Promise,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  apply = Reflect.apply,
  own = Object.hasOwn
function mutation(v: unknown): void {
  if (v === undefined) return
  // Reject without dispatching unknown thenables/Proxies. Only the unchanged
  // native Promise shape can safely have its rejection observed here.
  if (v && typeof v === 'object' && !types.isProxy(v) && types.isPromise(v) && prototype(v) === promisePrototype) {
    const c = descriptor(v, 'constructor'),
      b = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, promiseSpecies)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      b &&
      own(b, 'value') &&
      b.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      apply(promiseThen, v, [undefined, () => {}])
  }
  fail('mutation must finish synchronously without a result')
}
/** Actual4A2BA0;410060's window processing mode is a DIFFERENT gate. */
export function originalRangedProcessingAllowed(multiplayerFlags: number, activeThreads: number): boolean {
  return (word(multiplayerFlags) & 1) === 0 || signed(activeThreads) > 0
}
/**504290(0,0,0,0,0). Native constructor succeeds and writes this Scenery AID. */
export function originalDefaultRangedSceneryAid(): number {
  return 0x40000000
}

/**435870. Arguments4/5 are forwarded by24F0 but never read by this body.
 * Submission failure does NOT undo earlier ART changes; the caller owns undo. */
export function startOriginalCombatProjectile<Frame extends object>(
  host: OriginalProjectileStartupHost<Frame>,
  request: Readonly<OriginalProjectileStart>,
): 0 | 1 {
  return host.guard(() => {
    identity(request.projectileId)
    if (request.projectileId === null) return 0
    if (signed(host.interrupt(request.projectileId, 4, 0, 1)) === 0) return 0
    const frame = host.initializeGoal(request.projectileId, 36)
    if (frame === null) return 0
    if (!frame || typeof frame !== 'object' || types.isProxy(frame)) fail('actual initialized goal frame required')
    const origin = location(host.location(request.sourceId)),
      direction = signed(host.trajectoryDirection(origin, location(request.targetLocation))),
      aid = word(host.orientMissileAid(word(request.missileAid), direction))
    mutation(host.setCurrentAid(request.projectileId, aid))
    signed(host.aidRotation(word(host.currentAid(request.sourceId)))) //native unused read
    mutation(host.writeGoalOperands(frame, request))
    let weaponValue = 0
    identity(request.weaponId)
    if (request.weaponId !== null && signed(host.objectType(request.weaponId)) === 5) {
      const key = (Math.imul(signed(host.weaponBasicPrototype(request.weaponId)), 5) - 0x75bf) | 0,
        value = host.weaponProjectileValue(key)
      if (value !== null) weaponValue = word(value)
    }
    mutation(host.setGoalWeaponValue(frame, weaponValue))
    return signed(host.submitGoal(frame, 0x5a1908)) === 0 ? 0 : 1
  })
}
/**4B2690. Drop/boomerang bookkeeping precedes impact AI notification. Return
 * redirection failure loops through the LIVE gate/flags once more; no synthetic
 * allocation failure, new projectile or invented ammunition refund is used. */
export function retireOriginalCombatProjectile(
  host: OriginalProjectileRetirementHost,
  projectileId: string,
  attackerId: OriginalCombatObjectId,
  originalTargetId: OriginalCombatObjectId,
  impact: OriginalCombatContext | null,
  allowReturn: boolean,
): void {
  host.guard(() => {
    for (;;) {
      const network = word(host.multiplayerFlags())
      if ((network & 1) !== 0 && (network & 2) === 0) return
      identity(projectileId)
      const flags = word(host.projectileFlags(projectileId))
      if (flags & 0x40) {
        const weapon = host.projectileWeapon(projectileId)
        identity(weapon)
        mutation(host.moveDroppedWeapon(weapon, location(host.location(projectileId)), 0, 0, 0))
        mutation(host.clearObjectFlags(weapon, 2))
        mutation(host.destroyProjectile(projectileId))
      } else if ((flags & 0x1000) === 0) mutation(host.destroyProjectile(projectileId))
      else if (!allowReturn || (flags & 0x2000) !== 0) {
        mutation(host.setCritterFlags2(attackerId, (word(host.critterFlags2(attackerId)) & ~4) >>> 0))
        mutation(host.destroyProjectile(projectileId))
        mutation(host.notifyReturnedWeapon(attackerId, originalTargetId))
      } else {
        mutation(host.setProjectileFlags(projectileId, (flags | 0x2000) >>> 0))
        if (signed(host.redirectReturn(projectileId, location(host.location(attackerId)), originalTargetId)) === 0) {
          allowReturn = true
          continue
        }
      }
      // Read the actual context AFTER callbacks. Native does not snapshot it
      // before retirement, and4B2810 itself can precede later context reads.
      if (impact !== null && impact.targetId !== null) {
        const loudness = signed(host.weaponLoudness(impact.weaponId))
        identity(impact.targetId)
        identity(impact.attackerId)
        mutation(
          host.notifyImpact(impact.attackerId, impact.targetId, loudness, (word(impact.flags) & 0x800) !== 0 ? 1 : 0),
        )
      }
      return
    }
  })
}
