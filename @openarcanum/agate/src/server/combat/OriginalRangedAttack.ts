// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'

/** Supplied-original 4B39B0/24F0/2870/2F60/65A0/6680. This host is a port
 * contract, never a Source, ownership, allocation or Script capability. The
 * real adapter must bind every reached operation to the SAME prepared draft. */
export interface OriginalCombatRandomHost {
  guard<T>(action: () => T): T
  /** Actual4CEF00, including its behavior for degenerate damage ranges. */
  random(minimum: number, maximum: number): number
}
export interface OriginalCombatScriptRequest {
  readonly triggererId: OriginalCombatObjectId
  readonly attacheeId: OriginalCombatObjectId
  readonly extraObjectId: OriginalCombatObjectId
  readonly attachmentPoint: 7 | 8 | 26 | 34 | 35
  readonly extraData: 0
}
export interface OriginalProjectileStart {
  readonly sourceId: OriginalCombatObjectId
  readonly projectileId: string
  readonly missileAid: number
  /** Native5B57FC[projectileIndex], forwarded twice without reinterpretation. */
  readonly argument4: number
  readonly argument5: number
  readonly targetId: OriginalCombatObjectId
  readonly targetLocation: OriginalCombatLocation
  readonly weaponId: OriginalCombatObjectId
}
export interface OriginalProjectileStep {
  readonly attackerId: OriginalCombatObjectId
  readonly targetId: OriginalCombatObjectId
  readonly targetLocation: OriginalCombatLocation
  readonly projectileId: string
  readonly travelled: number
  readonly previousLocation: OriginalCombatLocation
  readonly originalTargetId: OriginalCombatObjectId
}
export interface OriginalRangedAttackHost extends OriginalCombatRandomHost {
  objectType(id: OriginalCombatObjectId): string
  currentAid(id: OriginalCombatObjectId): number
  aidRotation(aid: number): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  weaponMissileAid(id: string): number
  weaponFlags(id: string): number
  makeSceneryAid(): number
  skillLevel(id: OriginalCombatObjectId, skill: number): number
  trainingLevel(id: OriginalCombatObjectId, skill: number): number
  /** Actual4B96F0 signed64 result; do not substitute Manhattan distance. */
  distance(from: OriginalCombatLocation, to: OriginalCombatLocation): bigint
  locationInRange(from: OriginalCombatLocation, rotation: number, range: number): OriginalCombatLocation
  /** Actual4A2BA0; net active/lock generation belongs to the real owner. */
  processingAllowed(): boolean
  multiplayerFlags(): number
  createProjectile(basicPrototype: 5028, location: OriginalCombatLocation): string | null
  projectileFlags(id: string): number
  projectileDamageFlags(id: string): number
  projectileWeapon(id: string): OriginalCombatObjectId
  projectileHitLocation(id: string): number
  setProjectileFlags(id: string, value: number): void
  setProjectileDamageFlags(id: string, value: number): void
  setProjectileWeapon(id: string, value: OriginalCombatObjectId): void
  setProjectileHitLocation(id: string, value: number): void
  setBlitFlags(id: string, value: number): void
  critterFlags(id: OriginalCombatObjectId): number
  critterFlags2(id: OriginalCombatObjectId): number
  spellFlags(id: OriginalCombatObjectId): number
  setCritterFlags2(id: OriginalCombatObjectId, value: number): void
  startProjectile(request: Readonly<OriginalProjectileStart>): void
  setProjectileScale(id: string, value: number): void
  traversalRotation(from: OriginalCombatLocation, to: OriginalCombatLocation): number
  /** Actual43FDC0 with flags0Dh; return its actual selected blocker. */
  projectileTraversal(id: string, location: OriginalCombatLocation, rotation: number, flags: 13): OriginalCombatObjectId
  /** Actual4407C0 native list. The host owns allocation/fault cleanup; native
   * iteration reads each next pointer AFTER the reached per-entry providers. */
  openCritters(location: OriginalCombatLocation, typeMask: 0x18000): object
  firstCritter(list: object): object | null
  critterObject(node: object): string
  nextCritter(node: object): object | null
  closeCritters(list: object): void
  isDead(id: string): boolean
  /** Actual2210 initialization. Preserve genuine unwritten fields; no defaults
   * inferred from generic IDs or caller DTOs. */
  initializeImpact(attackerId: OriginalCombatObjectId, targetId: string): OriginalCombatContext
  weaponSkill(id: OriginalCombatObjectId): number
  /** Complete2690 removal/return/boomerang semantics, BEFORE impact callbacks. */
  retireProjectile(
    projectileId: string,
    attackerId: OriginalCombatObjectId,
    originalTargetId: OriginalCombatObjectId,
    impact: OriginalCombatContext | null,
    final: true,
  ): void
  weaponRange(weaponId: OriginalCombatObjectId, attackerId: OriginalCombatObjectId): number
  throwingRange(weaponId: OriginalCombatObjectId, attackerId: OriginalCombatObjectId): number
  invokeScript(request: Readonly<OriginalCombatScriptRequest>): unknown
  weaponDamage(
    weaponId: OriginalCombatObjectId,
    attackerId: OriginalCombatObjectId,
    channel: number,
    skill: number,
    scaleMask: number,
  ): Readonly<{ minimum: number; maximum: number }>
  applyDamage(context: OriginalCombatContext): void
  itemSound(
    weaponId: OriginalCombatObjectId,
    attackerId: OriginalCombatObjectId,
    targetId: OriginalCombatObjectId,
    event: 4 | 5 | 6,
  ): number
  critterSound(targetId: OriginalCombatObjectId, event: 0): number
  playSound(sound: number, volume: 1, id: OriginalCombatObjectId): void
  processTargetAi(targetId: string): void
  processTaunts(context: OriginalCombatContext): void
  notifyAttacksLocation(
    attackerId: OriginalCombatObjectId,
    weaponId: OriginalCombatObjectId,
    location: OriginalCombatLocation,
  ): void
  hitFx(context: OriginalCombatContext): number
}
/** Release and allocation ports only. Impact/damage dispatch is supplied
 * separately so a genuine adapter need not invent unrelated providers. */
export type OriginalProjectileCreationHost = Pick<
  OriginalRangedAttackHost,
  | 'guard'
  | 'createProjectile'
  | 'setProjectileDamageFlags'
  | 'setProjectileHitLocation'
  | 'setProjectileWeapon'
  | 'objectType'
  | 'weaponFlags'
  | 'setBlitFlags'
  | 'critterFlags2'
  | 'setCritterFlags2'
  | 'setProjectileFlags'
  | 'startProjectile'
>
export type OriginalRangedReleaseHost = OriginalProjectileCreationHost &
  Pick<
    OriginalRangedAttackHost,
    | 'random'
    | 'weaponMissileAid'
    | 'makeSceneryAid'
    | 'currentAid'
    | 'location'
    | 'skillLevel'
    | 'distance'
    | 'locationInRange'
    | 'processingAllowed'
    | 'multiplayerFlags'
    | 'aidRotation'
    | 'trainingLevel'
  >
function invalid(message: string): never {
  throw Object.assign(new Error('Original ranged attack: ' + message), { code: 'UNSUPPORTED_OPERATION' })
}
function i32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid('signed32 field required')
  return value
}
function u32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid('native32 bit pattern required')
  return value >>> 0
}
function identity(value: unknown): asserts value is OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    invalid('retained identity required')
}
function point(value: OriginalCombatLocation | undefined): OriginalCombatLocation {
  if (!value || typeof value !== 'object') invalid('selected native location is unavailable')
  return { low: u32(value.low), high: u32(value.high) }
}
function samePoint(a: OriginalCombatLocation, b: OriginalCombatLocation): boolean {
  return a.low === b.low && a.high === b.high
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') invalid('boolean native result required')
  return value
}
function kind(host: Pick<OriginalRangedAttackHost, 'objectType'>, id: OriginalCombatObjectId): string {
  identity(id)
  const value = host.objectType(id)
  if (typeof value !== 'string') invalid('object type required')
  return value
}
function distance(
  host: Pick<OriginalRangedAttackHost, 'distance'>,
  a: OriginalCombatLocation,
  b: OriginalCombatLocation,
): bigint {
  const value = host.distance(a, b)
  if (typeof value !== 'bigint' || value < -0x8000000000000000n || value > 0x7fffffffffffffffn)
    invalid('signed64 distance required')
  return value
}
function random(host: OriginalCombatRandomHost, minimum: number, maximum: number): number {
  return i32(host.random(minimum, maximum))
}
const NativePromise = Promise,
  nativePromisePrototype = Promise.prototype,
  nativePromiseThen = Promise.prototype.then,
  promiseSpecies = Symbol.species,
  promiseSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  own = Object.hasOwn,
  apply = Reflect.apply,
  isPromise = types.isPromise,
  isProxy = types.isProxy
function synchronous(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === nativePromisePrototype) {
    const field = descriptor(value, 'constructor'),
      base = descriptor(nativePromisePrototype, 'constructor'),
      species = descriptor(NativePromise, promiseSpecies)
    if (
      (!field || (own(field, 'value') && field.value === NativePromise)) &&
      base &&
      own(base, 'value') &&
      base.value === NativePromise &&
      species &&
      own(species, 'get') &&
      species.get === promiseSpeciesGetter
    )
      apply(nativePromiseThen, value, [undefined, () => {}])
  }
  invalid('native effects must complete synchronously with a scalar result')
}
function mutation(value: unknown): void {
  synchronous(value)
  if (value !== undefined) invalid('mutation must return no result')
}
function script(
  host: OriginalRangedAttackHost,
  triggererId: OriginalCombatObjectId,
  attacheeId: OriginalCombatObjectId,
  extraObjectId: OriginalCombatObjectId,
  attachmentPoint: OriginalCombatScriptRequest['attachmentPoint'],
): void {
  synchronous(
    host.invokeScript(Object.freeze({ triggererId, attacheeId, extraObjectId, attachmentPoint, extraData: 0 })),
  )
}
/** Native65A0. Its caller3170 invokes this BEFORE ammunition debit. */
export function randomOriginalHitLocation(host: OriginalCombatRandomHost): number {
  return host.guard(() => {
    const value = random(host, 1, 100)
    return value <= 70 ? 0 : value <= 85 ? 3 : value <= 95 ? 2 : 1
  })
}
/** Native24F0. Allocation refusal is a normal native return, not an invented
 * refund. The release's ammunition/hit work has already occurred. */
export function createOriginalCombatProjectile(
  host: OriginalProjectileCreationHost,
  context: OriginalCombatContext,
  location: OriginalCombatLocation,
  argument4: number,
  argument5: number,
  missileAid: number,
): void {
  host.guard(() => {
    const created = host.createProjectile(5028, point(location))
    identity(created)
    if (created === null) return
    mutation(host.setProjectileDamageFlags(created, u32(context.damageFlags)))
    mutation(
      host.setProjectileHitLocation(
        created,
        i32((u32(context.flags) & 0x100) === 0 ? context.hitLocation : context.damage[0]),
      ),
    )
    const weapon = context.weaponId
    identity(weapon)
    mutation(host.setProjectileWeapon(created, weapon))
    if (weapon !== null && kind(host, weapon) === 'Weapon') {
      const flags = u32(host.weaponFlags(weapon))
      if (flags & 0x20) mutation(host.setBlitFlags(created, 0x10))
      if (flags & 0x40) {
        const previous = u32(host.critterFlags2(context.attackerId))
        mutation(host.setCritterFlags2(context.attackerId, (previous | 4) >>> 0))
        context.flags = (u32(context.flags) | 0x1000) >>> 0
      }
    }
    mutation(host.setProjectileFlags(created, u32(context.flags)))
    mutation(
      host.startProjectile(
        Object.freeze({
          sourceId: context.attackerId,
          projectileId: created,
          missileAid: u32(missileAid),
          argument4: i32(argument4),
          argument5: i32(argument5),
          targetId: context.targetId,
          targetLocation: point(context.targetLocation),
          weaponId: context.weaponId,
        }),
      ),
    )
  })
}
/** Native39B0, AFTER3170 has debited one use and decided hit/Dodge/critical.
 * Bow expert fanout creates a second projectile, never another ammunition debit. */
export function processOriginalRangedRelease(host: OriginalRangedAttackHost, context: OriginalCombatContext): void {
  processOriginalRangedReleaseWithImpact(host, context, value => processOriginalRangedImpact(host, value))
}
/** Same39B0 path with explicit reached impact dispatch. Neither this port
 * contract nor the callback grants Source membership or birth authority. */
export function processOriginalRangedReleaseWithImpact(
  host: OriginalRangedReleaseHost,
  context: OriginalCombatContext,
  impact: (context: OriginalCombatContext) => void,
): void {
  host.guard(() => {
    let boomerang = 0,
      missileAid = 0xffffffff
    if ((u32(context.flags) & 0x100) === 0 && context.weaponId !== null) {
      if (kind(host, context.weaponId) === 'Weapon') {
        missileAid = u32(host.weaponMissileAid(context.weaponId))
        boomerang = u32(host.weaponFlags(context.weaponId)) & 0x40
      }
    } else missileAid = u32(host.makeSceneryAid())
    if (missileAid === 0xffffffff && i32(context.skill) === 3) missileAid = u32(host.currentAid(context.weaponId))
    if (missileAid === 0xffffffff) {
      mutation(impact(context))
      return
    }
    const origin = point(host.location(context.attackerId))
    if (i32(context.skill) === 3 && boomerang === 0 && (u32(context.flags) & 2) === 0) {
      let scatter = (Math.trunc(((20 - i32(host.skillLevel(context.attackerId, 3))) | 0) / 5) + 1) | 0
      const target = point(context.targetLocation),
        maximum = distance(host, origin, target)
      if (maximum < BigInt(scatter)) scatter = Number(BigInt.asIntN(32, maximum))
      context.targetLocation = point(host.locationInRange(target, random(host, 0, 7), scatter))
      context.targetId = null
      context.flags = (u32(context.flags) | 0x20) >>> 0
    }
    if (!bool(host.processingAllowed()) && (u32(host.multiplayerFlags()) & 2) === 0) return
    // Native reads the actor's AID and decodes its rotation even though the
    // result is unused. Preserve both actual reached callbacks.
    i32(host.aidRotation(u32(host.currentAid(context.attackerId))))
    let count = 1
    if (i32(context.skill) === 0 && i32(host.trainingLevel(context.attackerId, 0)) >= 2) count = 2
    for (let index = 0; index < count; index++)
      createOriginalCombatProjectile(host, context, origin, index === 0 ? 0 : 10, index === 0 ? 0 : 10, missileAid)
  })
}
/** Native6680. Damage channels and RNG calls remain ordered, including zero
 * ranges; poison immunity skips only its roll, after the actual range provider. */
export type OriginalWeaponDamageRollHost = Pick<
  OriginalRangedAttackHost,
  'guard' | 'objectType' | 'critterFlags' | 'critterFlags2' | 'spellFlags' | 'weaponDamage' | 'random' | 'skillLevel'
>
export function rollOriginalWeaponDamage(host: OriginalWeaponDamageRollHost, context: OriginalCombatContext): void {
  host.guard(() => {
    if (u32(context.flags) & 0x100) return
    let flags = 0,
      flags2 = 0,
      spells = 0
    if (kind(host, context.targetId) === 'Pc' || kind(host, context.targetId) === 'Npc') {
      flags = u32(host.critterFlags(context.targetId))
      flags2 = u32(host.critterFlags2(context.targetId))
      spells = u32(host.spellFlags(context.targetId))
    }
    for (let channel = 0; channel < 5; channel++) {
      const range = host.weaponDamage(
          context.weaponId,
          context.attackerId,
          channel,
          i32(context.skill),
          u32(context.flags) & 0x20000,
        ),
        minimum = i32(range.minimum),
        maximum = i32(range.maximum)
      let value: number
      if (channel === 1 && ((flags & 0x20000004) !== 0 || (spells & 0x10000) !== 0)) value = 0
      else {
        value = random(host, minimum, maximum)
        if (channel === 4) {
          if ((flags2 & 8) !== 0 && value > 0) value = value << 2
          if ((flags & 0x80000000) !== 0 && value > 0) value = Math.trunc(value / 4) | 0
        } else if (channel === 0) {
          if (u32(context.flags) & 0x8000)
            value = (value + Math.imul(i32(host.skillLevel(context.attackerId, 4)), 5)) | 0
          else if (u32(context.flags) & 0x4000) value = (value + i32(host.skillLevel(context.attackerId, 4))) | 0
        }
      }
      context.damage[channel] = value
    }
    const actorSpells = u32(host.spellFlags(context.attackerId))
    if (context.weaponId === null) {
      if (actorSpells & 8) context.damage[0] = (i32(context.damage[0]) + 5) | 0
      else if (actorSpells & 0x10) context.damage[3] = (i32(context.damage[3]) + 15) | 0
      else if (actorSpells & 0x20) context.damage[4] = (i32(context.damage[4]) + 15) | 0
      else if (actorSpells & 0x80000000) context.damage[0] = (i32(context.damage[0]) + 2) | 0
    }
  })
}
/** Native2F60. These hooks do not gate native execution by their scalar return. */
export function processOriginalRangedImpact(host: OriginalRangedAttackHost, context: OriginalCombatContext): void {
  host.guard(() => {
    if (u32(context.flags) & 2) {
      if (context.weaponId !== null) {
        script(host, context.attackerId, context.weaponId, context.targetId, 7)
        if ((u32(context.flags) & 4) !== 0 && kind(host, context.weaponId) === 'Weapon')
          script(host, context.attackerId, context.weaponId, context.targetId, 34)
      }
      if (context.attackerId !== null && context.targetId !== null)
        script(host, context.targetId, context.attackerId, null, 26)
      rollOriginalWeaponDamage(host, context)
      mutation(host.applyDamage(context))
      let sound: number
      if ((u32(context.flags) & 4) === 0)
        sound = i32(host.itemSound(context.weaponId, context.attackerId, context.targetId, 4))
      else {
        sound = i32(host.critterSound(context.targetId, 0))
        mutation(host.playSound(sound, 1, context.targetId))
        sound = i32(host.itemSound(context.weaponId, context.attackerId, context.targetId, 6))
      }
      mutation(host.playSound(sound, 1, context.attackerId))
      return
    }
    const sound = i32(host.itemSound(context.weaponId, context.attackerId, context.targetId, 5))
    mutation(host.playSound(sound, 1, context.attackerId))
    if (context.targetId !== null && kind(host, context.targetId) === 'Npc')
      mutation(host.processTargetAi(context.targetId))
    if (context.weaponId !== null) {
      script(host, context.attackerId, context.weaponId, context.targetId, 8)
      if ((u32(context.flags) & 4) !== 0 && kind(host, context.weaponId) === 'Weapon')
        script(host, context.attackerId, context.weaponId, context.targetId, 35)
    }
  })
}
function signedScale(total: bigint, remaining: bigint): number {
  if (total < 1n || remaining < 1n || remaining >= total) return 50
  const gap = BigInt.asIntN(64, total - BigInt.asIntN(64, remaining * 2n)),
    quotient = BigInt.asIntN(32, BigInt.asIntN(64, gap * 150n) / total)
  return Number(BigInt.asIntN(32, gap > 0n ? 200n - quotient : 200n + quotient))
}
/** Native2870, one real projectile tile-crossing callback. The persistent
 * target-tile flags write must NOT replace this invocation's captured flags. */
export function processOriginalProjectileStep(
  host: OriginalRangedAttackHost,
  request: Readonly<OriginalProjectileStep>,
): number {
  return host.guard(() => {
    const projectile = request.projectileId
    identity(projectile)
    if (projectile === null) invalid('projectile required')
    let flags = u32(host.projectileFlags(projectile)),
      damageFlags = u32(host.projectileDamageFlags(projectile))
    const weapon = host.projectileWeapon(projectile)
    identity(weapon)
    let current = point(host.location(projectile)),
      hitLocation = i32(host.projectileHitLocation(projectile)),
      normalDamage = 0,
      weaponType = weapon === null ? '' : kind(host, weapon)
    if (weaponType !== 'Weapon') {
      const total = distance(host, point(host.location(request.attackerId)), point(request.targetLocation))
      // Native skips the second distance provider entirely when total<=0.
      const scale = total < 1n ? 50 : signedScale(total, distance(host, current, point(request.targetLocation)))
      mutation(host.setProjectileScale(projectile, scale))
    }
    if (samePoint(current, point(request.targetLocation))) {
      if (request.targetId === null || (flags & 0x2000) !== 0) {
        mutation(host.retireProjectile(projectile, request.attackerId, request.originalTargetId, null, true))
        if (weapon === null) return 0
        script(host, request.attackerId, weapon, request.targetId, 7)
        if ((flags & 4) !== 0 && weaponType === 'Weapon') script(host, request.attackerId, weapon, request.targetId, 34)
        mutation(host.notifyAttacksLocation(request.attackerId, weapon, current))
        return 0
      }
      mutation(host.setProjectileFlags(projectile, ((flags & ~2) | 0x820) >>> 0))
    }
    if (flags & 0x2000) return 0
    let blocker: OriginalCombatObjectId = null
    if ((flags & 2) !== 0) {
      if (request.targetId !== null && samePoint(point(host.location(request.targetId)), current)) {
        blocker = request.targetId
        if (flags & 0x100) {
          normalDamage = hitLocation
          hitLocation = 0
        }
      }
    } else {
      if (flags & 0x20) {
        const rotation = i32(host.traversalRotation(current, point(request.previousLocation)))
        blocker = host.projectileTraversal(projectile, current, rotation, 13)
        identity(blocker)
      }
      if (blocker === null) {
        const list = host.openCritters(current, 0x18000)
        let node = host.firstCritter(list)
        while (node !== null) {
          const actor = host.critterObject(node)
          identity(actor)
          if (actor === null) invalid('native list actor required')
          if (
            !bool(host.isDead(actor)) &&
            actor !== request.targetId &&
            actor !== request.attackerId &&
            random(host, 1, 3) === 1
          ) {
            blocker = actor
            break
          }
          node = host.nextCritter(node)
        }
        mutation(host.closeCritters(list))
      }
      if (blocker !== null) {
        damageFlags = 0
        normalDamage = (flags & 0x100) !== 0 ? hitLocation : 0
        hitLocation = 0
        flags = ((flags & ~4) | 0x802) >>> 0
      }
    }
    if (blocker !== null) {
      const impact = host.initializeImpact(request.attackerId, blocker)
      if (request.targetId !== null) impact.originalTargetId = request.targetId
      impact.flags = (flags | 0x40200) >>> 0
      impact.damageFlags = damageFlags
      impact.damage[0] = normalDamage
      impact.hitLocation = hitLocation
      impact.weaponId = weapon
      impact.skill = i32(host.weaponSkill(weapon))
      impact.flags = (u32(impact.flags) & ~0xc000) >>> 0
      mutation(host.retireProjectile(projectile, request.attackerId, request.targetId, impact, true))
      processOriginalRangedImpact(host, impact)
      mutation(host.processTaunts(impact))
      mutation(host.notifyAttacksLocation(request.attackerId, weapon, point(host.location(blocker))))
      return i32(host.hitFx(impact))
    }
    const maximum =
      (flags & 0x100) !== 0
        ? 20
        : (flags & 0x40) !== 0
          ? i32(host.throwingRange(weapon, request.attackerId))
          : i32(host.weaponRange(weapon, request.attackerId))
    if (i32(request.travelled) <= maximum) return 0
    if (projectile !== null) current = point(host.location(projectile))
    mutation(host.retireProjectile(projectile, request.attackerId, request.targetId, null, true))
    if (weapon === null) return 0
    script(host, request.attackerId, weapon, request.targetId, 8)
    if ((flags & 4) !== 0 && weaponType === 'Weapon') script(host, request.attackerId, weapon, request.targetId, 35)
    mutation(host.notifyAttacksLocation(request.attackerId, weapon, current))
    return 0
  })
}
