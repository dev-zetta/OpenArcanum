// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'
import { randomOriginalHitLocation, type OriginalCombatRandomHost } from './OriginalRangedAttack'

/** The local 4C7090/4440E0 construction followed by 4C7160. These values
 * describe one invocation; they are neither Source handles nor permissions. */
export interface OriginalAttackSkillRequest {
  readonly userId: OriginalCombatObjectId
  readonly targetId: OriginalCombatObjectId
  readonly weaponId: OriginalCombatObjectId
  readonly targetLocation: OriginalCombatLocation | undefined
  readonly skill: number
  readonly hitLocation: number
  readonly flags: number
  readonly difficulty: 0 | -30
}
export interface OriginalAttackSkillResult {
  readonly nativeReturn: number
  readonly flags: number
}

/** Ordered original 4B3170. Every reached port must belong to one genuine
 * attack step and ScriptDraft in the eventual authority adapter. In particular,
 * false is a normal native result, not permission to rewind a preceding RNG
 * draw. This pure driver admits no weapon, target, common slot or damage write. */
export interface OriginalAttackResolutionHost extends OriginalCombatRandomHost {
  objectType(id: OriginalCombatObjectId): string
  sceneryLinkedObject(id: string): OriginalCombatObjectId
  /** Actual45F3A0(new target, old scenery), before replacing both target cells. */
  redirectSceneryTarget(targetId: string, sceneryId: string): unknown
  consumeAmmo(weaponId: OriginalCombatObjectId, actorId: OriginalCombatObjectId, count: 1, destroyAll: false): boolean
  itemSound(
    weaponId: OriginalCombatObjectId,
    actorId: OriginalCombatObjectId,
    targetId: OriginalCombatObjectId,
    event: 2 | 3,
  ): number
  playSound(sound: number, volume: 1, objectId: OriginalCombatObjectId): unknown
  /** Native83E0 is reached for every non-NPC type, not merely the player. */
  handleInsufficientAmmo(actorId: OriginalCombatObjectId, targetId: OriginalCombatObjectId): unknown
  handleNpcInsufficientAmmo(actorId: OriginalCombatObjectId): unknown
  weaponMissileAid(id: OriginalCombatObjectId): number
  weaponLoudness(id: OriginalCombatObjectId): number
  notifyAttackLoudness(
    actorId: OriginalCombatObjectId,
    targetId: OriginalCombatObjectId,
    loudness: number,
    redirected: boolean,
  ): unknown
  /** Actual461700 item/owner aptitude malfunction chance, not skill critical chance. */
  itemAptitudeCriticalFailureChance(weaponId: string, actorId: OriginalCombatObjectId): number
  /** Actual ADE00 output object; its numeric distance return is ignored here. */
  rangedBlocker(actorId: OriginalCombatObjectId, target: OriginalCombatLocation): OriginalCombatObjectId
  /** Actual461620 target/item aptitude interference; independent of hit-skill RNG. */
  itemTargetInterferenceChance(
    weaponId: string,
    actorId: OriginalCombatObjectId,
    targetId: OriginalCombatObjectId,
  ): number
  /** Original Obj.h field60: item magic/tech complexity. This is not item HP. */
  itemMagicTechComplexity(id: string): number
  invokeAttackSkill(request: Readonly<OriginalAttackSkillRequest>): OriginalAttackSkillResult
  /** Full initialized Dodge1 invocation: only the user object is installed. */
  invokeDodge(userId: string): OriginalAttackSkillResult
  showDodge(userId: string): unknown
  trainingLevel(id: string, skill: 1): number
  useFate(playerId: string, kind: 2 | 3): number
  /** Complete6410 may change target/flags; do not replace it with a miss. */
  processCriticalMiss(context: OriginalCombatContext): unknown
  processMelee(context: OriginalCombatContext): unknown
  processRanged(context: OriginalCombatContext): unknown
  /** Actual377C0(context, attacker, attacker, 1), after dispatch. */
  notifyAttackEffects(
    context: OriginalCombatContext,
    actorId: OriginalCombatObjectId,
    attacheeId: OriginalCombatObjectId,
    phase: 1,
  ): unknown
  processTaunts(context: OriginalCombatContext): unknown
  hitFx(context: OriginalCombatContext): number
}

const AIM = 1,
  HIT = 2,
  CRITICAL = 4,
  SPECIAL_CONTEXT = 0x100,
  RANGED = 0x200
const CRITICAL_DODGE_CHANCE = Object.freeze([0, 10, 50, 100])
const NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  apply = Reflect.apply,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  isPromise = types.isPromise,
  isProxy = types.isProxy
function invalid(message: string): never {
  throw Object.assign(new Error('Original attack resolution: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_RESOLUTION',
  })
}
function sync<T>(value: T): T {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    // Only drain an ordinary intrinsic Promise with known DATA constructor and
    // species. A subclass/proxy/unknown thenable receives no callback dispatch.
    if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
      const ownConstructor = descriptor(value, 'constructor'),
        base = descriptor(promisePrototype, 'constructor'),
        species = descriptor(NativePromise, Symbol.species)
      if (
        (!ownConstructor || ('value' in ownConstructor && ownConstructor.value === NativePromise)) &&
        base &&
        'value' in base &&
        base.value === NativePromise &&
        species &&
        species.get === speciesGetter
      )
        apply(promiseThen, value, [undefined, () => undefined])
    }
    invalid('native operations must finish synchronously with a primitive result')
  }
  return value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid('signed32 result required')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid('DWORD result required')
  return value >>> 0
}
function identity(value: unknown): asserts value is OriginalCombatObjectId {
  sync(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    invalid('bounded stable object identity required')
}
function type(host: OriginalAttackResolutionHost, id: OriginalCombatObjectId): string {
  identity(id)
  const value = sync(host.objectType(id))
  if (typeof value !== 'string' || !value || value.length > 64) invalid('original object type required')
  return value
}
function location(value: OriginalCombatLocation | undefined): OriginalCombatLocation {
  if (!value || typeof value !== 'object') invalid('native target location is unavailable')
  return { low: word(value.low), high: word(value.high) }
}
function random(host: OriginalAttackResolutionHost): number {
  const value = signed(host.random(1, 100))
  if (value < 1 || value > 100) invalid('native uniform draw is outside its requested range')
  return value
}
function skillResult(value: OriginalAttackSkillResult): OriginalAttackSkillResult {
  if (isPromise(value)) sync(value)
  if (
    !value ||
    typeof value !== 'object' ||
    isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    invalid('initialized native skill DATA result required')
  const keys = Reflect.ownKeys(value),
    result = Object.getOwnPropertyDescriptor(value, 'nativeReturn'),
    flags = Object.getOwnPropertyDescriptor(value, 'flags')
  if (
    keys.length !== 2 ||
    keys.some(key => key !== 'nativeReturn' && key !== 'flags') ||
    !result ||
    !flags ||
    !('value' in result) ||
    !('value' in flags)
  )
    invalid('native skill result requires its two own DATA cells')
  return { nativeReturn: signed(result.value), flags: word(flags.value) }
}
function sound(host: OriginalAttackResolutionHost, context: OriginalCombatContext, event: 2 | 3): void {
  const selected = signed(host.itemSound(context.weaponId, context.attackerId, context.targetId, event))
  sync(host.playSound(selected, 1, context.attackerId))
}

/** The source body's exact normal/critical skill subgraph. A non-critter target
 * is hit without invoking either skill. Unsupported native invocation returns
 * terminate 3170 before Fate, critical-miss, dispatch and post-attack effects. */
function attackAndDodge(
  host: OriginalAttackResolutionHost,
  context: OriginalCombatContext,
  sceneryRedirected: boolean,
): boolean {
  if (context.targetId !== null) {
    const targetType = type(host, context.targetId)
    if (targetType !== 'Pc' && targetType !== 'Npc') {
      context.flags = (word(context.flags) | HIT) >>> 0
      return true
    }
  }
  const flags = word(context.flags),
    skillFlags = ((flags & AIM ? 8 : 0) | (flags & 0x8000) | (flags & 0x20000 ? 0x10000 : 0)) >>> 0
  const result = skillResult(
    host.invokeAttackSkill(
      Object.freeze({
        userId: context.attackerId,
        targetId: context.targetId,
        weaponId: context.weaponId,
        targetLocation: context.targetLocation && location(context.targetLocation),
        skill: signed(context.skill),
        hitLocation: signed(context.hitLocation),
        flags: skillFlags,
        difficulty: sceneryRedirected ? -30 : 0,
      }),
    ),
  )
  if (result.nativeReturn === 0) return false
  if (result.flags & 1) context.flags = (word(context.flags) | HIT) >>> 0
  if (result.flags & 0x10) context.flags = (word(context.flags) | CRITICAL) >>> 0
  if (context.targetId !== null && word(context.flags) & HIT) {
    const dodge = skillResult(host.invokeDodge(context.targetId))
    if (dodge.nativeReturn === 0) return false
    if (dodge.flags & 1) {
      sync(host.showDodge(context.targetId))
      context.flags = (word(context.flags) & ~(HIT | CRITICAL)) >>> 0
      if (dodge.flags & 0x10) {
        const training = signed(host.trainingLevel(context.targetId, 1))
        if (training < 0 || training >= CRITICAL_DODGE_CHANCE.length) invalid('unknown original Dodge training level')
        // The fresh roll still occurs for the untrained zero-probability row.
        if (random(host) <= CRITICAL_DODGE_CHANCE[training]!) context.flags = (word(context.flags) | CRITICAL) >>> 0
      }
    }
  }
  return true
}

export function resolveOriginalAttack(host: OriginalAttackResolutionHost, context: OriginalCombatContext): number {
  return host.guard(() => {
    let sceneryRedirected = false
    identity(context.targetId)
    if (context.targetId !== null && type(host, context.targetId) === 'Scenery') {
      const linked = sync(host.sceneryLinkedObject(context.targetId))
      identity(linked)
      if (linked !== null) {
        sync(host.redirectSceneryTarget(linked, context.targetId))
        context.targetId = linked
        context.originalTargetId = linked
        sceneryRedirected = true
      }
    }
    if (signed(context.hitLocation) === 0) context.hitLocation = randomOriginalHitLocation(host)
    else context.flags = (word(context.flags) | AIM) >>> 0

    const consumed = sync(host.consumeAmmo(context.weaponId, context.attackerId, 1, false))
    if (typeof consumed !== 'boolean') invalid('native ammunition result must be boolean')
    if (!consumed) {
      context.flags = (word(context.flags) | 0x400) >>> 0
      sound(host, context, 3)
      if (type(host, context.attackerId) === 'Npc') sync(host.handleNpcInsufficientAmmo(context.attackerId))
      else sync(host.handleInsufficientAmmo(context.attackerId, context.targetId))
      return 0
    }
    sound(host, context, 2)

    let immediateTail = true
    if (word(context.flags) & RANGED) {
      if (signed(context.skill) === 3 || word(host.weaponMissileAid(context.weaponId)) !== 0xffffffff)
        immediateTail = false
    }
    if (context.targetId !== context.originalTargetId) context.flags = (word(context.flags) | 0x800) >>> 0
    if (immediateTail && context.targetId !== null) {
      const loudness = signed(host.weaponLoudness(context.weaponId))
      sync(
        host.notifyAttackLoudness(context.attackerId, context.targetId, loudness, Boolean(word(context.flags) & 0x800)),
      )
    }

    const failureChance =
      context.weaponId === null || signed(context.skill) === 3
        ? 0
        : signed(host.itemAptitudeCriticalFailureChance(context.weaponId, context.attackerId))
    if (failureChance >= random(host)) context.flags = (word(context.flags) | CRITICAL) >>> 0
    else if (word(context.flags) & SPECIAL_CONTEXT) context.flags = (word(context.flags) | HIT) >>> 0
    else {
      if (word(context.flags) & RANGED) {
        const blocker = sync(host.rangedBlocker(context.attackerId, location(context.targetLocation)))
        identity(blocker)
        if (blocker !== null) context.targetId = blocker
      }
      const interferenceChance =
        context.weaponId === null || signed(context.skill) === 3
          ? 0
          : signed(host.itemTargetInterferenceChance(context.weaponId, context.attackerId, context.targetId))
      if (interferenceChance < random(host)) {
        if (!attackAndDodge(host, context, sceneryRedirected)) return 0
      } else if (
        signed(context.skill) === 2 &&
        context.weaponId !== null &&
        signed(host.itemMagicTechComplexity(context.weaponId)) > 0
      ) {
        context.flags = (word(context.flags) | 0x20000) >>> 0
        if (!attackAndDodge(host, context, sceneryRedirected)) return 0
      }
    }

    // An attacking PC owns this choice even when its Fate attempt returns0;
    // only a non-PC attacker reaches a defending PC's opposing Fate branch.
    if (context.attackerId !== null && type(host, context.attackerId) === 'Pc') {
      if (signed(host.useFate(context.attackerId, 2)) !== 0)
        context.flags = (word(context.flags) | HIT | CRITICAL) >>> 0
    } else if (context.targetId !== null && type(host, context.targetId) === 'Pc') {
      if (signed(host.useFate(context.targetId, 3)) !== 0)
        context.flags = ((word(context.flags) & ~HIT) | CRITICAL) >>> 0
    }
    if (!(word(context.flags) & HIT) && word(context.flags) & CRITICAL) sync(host.processCriticalMiss(context))
    if (word(context.flags) & RANGED) sync(host.processRanged(context))
    else sync(host.processMelee(context))
    sync(host.notifyAttackEffects(context, context.attackerId, context.attackerId, 1))
    if (!immediateTail) return 0
    sync(host.processTaunts(context))
    return signed(host.hitFx(context))
  })
}
