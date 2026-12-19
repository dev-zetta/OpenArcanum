// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'

/** Literal supplied-original Attack callbacks. Generic host records and IDs
 * grant no Source, animation slot, weapon, script or resource authority. Every
 * reached provider/effect must be bound to the same actual prepared draft. */
export type OriginalAttackCallbackField = 1 | 0x13 | 0x14 | 0x70 | 0xda | 0xdb | 0x14f
export type OriginalAttackGoalRecord = object
export interface OriginalAttackMoveBlocker {
  readonly nativeReturn: number
  readonly sourceId: OriginalCombatObjectId
  readonly blockerId: OriginalCombatObjectId
}
export interface OriginalAttackCallbacksHost {
  guard<T>(action: () => T): T
  /** Exact current Run parameters D00/D08, selected by the actual goal row. */
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  intField(id: OriginalCombatObjectId, field: OriginalAttackCallbackField): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  isDead(id: OriginalCombatObjectId): number //45D8D0
  isBusted(id: OriginalCombatObjectId): number //43F630
  /** Actual4294F0, including its native side effects, not a guessed predicate. */
  queryContinuation(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number
  turnBased(): number
  endTurn(id: OriginalCombatObjectId): void
  /** Native assertions log via4FEB70 and call4EEE0 before the native false
   * return. The real diagnostic owner decides whether that call throws. */
  assertionFailed(
    address: '00434B00' | '0042B9C0' | '00429760' | '0042A930' | '00432D50',
    line: number,
    expression: string,
  ): void
  activateCombat(id: OriginalCombatObjectId): void //4B3F50
  isPc(id: OriginalCombatObjectId): number //40DA20, not raw object type
  pcLeader(id: OriginalCombatObjectId): OriginalCombatObjectId //45DDA0
  combatMode(id: OriginalCombatObjectId): number //4B3D50
  autoAttack(id: OriginalCombatObjectId): number //4B8230
  equippedWeapon(id: OriginalCombatObjectId, slot: 1004): OriginalCombatObjectId //4649C0
  selectedCombatWeapon(id: OriginalCombatObjectId): OriginalCombatObjectId //4B23B0
  weaponRange(weapon: OriginalCombatObjectId, actor: OriginalCombatObjectId): number //465E30
  artAnimation(aid: number): number //503E20
  artSize(aid: number): number //503F60
  setArtAnimation(aid: number, animation: 14 | 20 | 21): number //503E50
  setArtFrame(aid: number, frame: 0): number //502C40
  artExists(aid: number): number //502220:0 is success
  installAid(id: OriginalCombatObjectId, aid: number): void //43EB30
  /** Write selected actual current frame *(Run.BF8)+48h AFTER AID install. */
  writeFrameAnimationAid(aid: number): void
  artType(aid: number): number //502700
  artNumber(aid: number): number //502710
  artSpecies(aid: number): number //503F20
  artWeapon(aid: number): number //5040D0
  debugMissingArtHeader(aid: number, type: number): void
  debugMissingArtNumber(number: number, animation: number): void
  debugMissingArtSpecies(weapon: number, species: number): void
  slotFlags(): number
  setSlotFlags(value: number): void
  /** Exact nativeCE0 word; no invented caller path or route. */
  setPathWordCE0(value: 0): void
  checkRemove(weapon: string): number //466DA0:0 is permitted
  remove(weapon: string): void //466E00, complete reached native semantics
  throwGoal(actor: OriginalCombatObjectId, weapon: string, target: OriginalCombatLocation): number //434F80
  attackCost(actor: OriginalCombatObjectId, target: OriginalCombatObjectId): number //4B7C30
  canStart(actor: OriginalCombatObjectId, cost: number): number //4348E0
  /** Actual44D500 out-record. Null preserves its normal native failure; an
   * object is only an opaque prepared record, not a public goal capability. */
  prepareGoal(actor: OriginalCombatObjectId, goal: 18): OriginalAttackGoalRecord | null
  setGoalTarget(goal: OriginalAttackGoalRecord, target: OriginalCombatObjectId): void
  goalConflicts(actor: OriginalCombatObjectId, goal: OriginalAttackGoalRecord): number //44E6F0
  /** Native436720 source in/out plus actual blocker out. */
  moveBlocker(source: OriginalCombatObjectId): Readonly<OriginalAttackMoveBlocker>
  pleaseMove(blocker: OriginalCombatObjectId, source: OriginalCombatObjectId): void //4363E0
  canInterrupt(actor: OriginalCombatObjectId, priority: 3, arg3: 0, arg4: 0): number //424070
  setGoalSound(goal: OriginalAttackGoalRecord, sound: number): void //goal+98h
  addGoal(goal: OriginalAttackGoalRecord): number //44D520, writes actual published slot triple
  /** Legacy port name:4364D0 resolves same-tile crowding; it does not clear a goal. */
  clearActorGoal(actor: OriginalCombatObjectId): void
  multiplayerFlags(): number
  fatigueCurrent(actor: OriginalCombatObjectId): number //45D700
  alwaysRun(actor: OriginalCombatObjectId): number //4304C0
  /** Read actual last-published5A1908/0C/10 at this reached point and invoke
   * 436AB0. A caller DTO cannot name or grant a shared slot. */
  enableLastGoalRunning(): void
}
function fail(message: string): never {
  throw Object.assign(new Error('Original Attack callbacks: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_CALLBACK',
  })
}
function i32(value: unknown): number {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native result required')
  return value
}
function u32(value: unknown): number {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native32 bit pattern required')
  return value >>> 0
}
function object(value: unknown): asserts value is OriginalCombatObjectId {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('retained identity required')
}
const nativeDescriptor = Object.getOwnPropertyDescriptor,
  nativeOwn = Object.hasOwn,
  nativePrototype = Object.getPrototypeOf,
  nativeApply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  nativePromisePrototype = Promise.prototype,
  nativeThen = Promise.prototype.then,
  nativeSpecies = Symbol.species,
  nativeSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && nativePrototype(value) === nativePromisePrototype) {
    const constructor = nativeDescriptor(value, 'constructor'),
      base = nativeDescriptor(nativePromisePrototype, 'constructor'),
      species = nativeDescriptor(NativePromise, nativeSpecies)
    if (
      (!constructor || (nativeOwn(constructor, 'value') && constructor.value === NativePromise)) &&
      base &&
      nativeOwn(base, 'value') &&
      base.value === NativePromise &&
      species &&
      nativeOwn(species, 'get') &&
      species.get === nativeSpeciesGetter
    )
      nativeApply(nativeThen, value, [undefined, () => {}])
  }
  fail('native effects must complete synchronously with a scalar result')
}
function effect(value: unknown): void {
  scalar(value)
  if (value !== undefined) fail('native mutation must return no result')
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native own-DATA output required')
  if (isPromise(value)) scalar(value)
  const selected = nativeDescriptor(value, key)
  if (!selected || !nativeOwn(selected, 'value')) fail('native output field must be own DATA')
  return selected.value
}
function point(value: OriginalCombatLocation): OriginalCombatLocation {
  return { low: u32(data(value, 'low')), high: u32(data(value, 'high')) }
}
function field(
  host: Pick<OriginalAttackCallbacksHost, 'intField'>,
  id: OriginalCombatObjectId,
  key: OriginalAttackCallbackField,
): number {
  return u32(host.intField(id, key))
}
function source(host: Pick<OriginalAttackCallbacksHost, 'sourceId'>): OriginalCombatObjectId {
  const id = host.sourceId()
  object(id)
  return id
}
function target(host: Pick<OriginalAttackCallbacksHost, 'targetId'>): OriginalCombatObjectId {
  const id = host.targetId()
  object(id)
  return id
}
function assertion(
  host: Pick<OriginalAttackCallbacksHost, 'assertionFailed'>,
  address: Parameters<OriginalAttackCallbacksHost['assertionFailed']>[0],
  line: number,
  expression: string,
): void {
  effect(host.assertionFailed(address, line, expression))
}
/**429450: table operand0 is already selected by the genuine interpreter. */
export function originalAttackTargetAlive(
  host: Pick<OriginalAttackCallbacksHost, 'guard' | 'sourceId' | 'intField' | 'isDead'>,
): number {
  return host.guard(() => {
    const id = source(host)
    if (id === null) return 0
    const type = field(host, id, 0x14f)
    return (type === 15 || type === 16) && i32(host.isDead(id)) !== 0 ? 0 : 1
  })
}
/**4294A0 preserves the underlying native return value, not just its truthiness. */
export function originalAttackContinuation(
  host: Pick<
    OriginalAttackCallbacksHost,
    'guard' | 'sourceId' | 'targetId' | 'queryContinuation' | 'turnBased' | 'endTurn'
  >,
): number {
  return host.guard(() => {
    const from = source(host),
      to = target(host),
      result = i32(host.queryContinuation(from, to))
    if (result === 0 && i32(host.turnBased()) !== 0) effect(host.endTurn(from))
    return result
  })
}
/**42B9C0: exact target posture/size and source weapon dispatch. Bow does not
 * select an invented AID; the actual Source AID is transformed and checked. */
export type OriginalAttackSelectionHost = Pick<
  OriginalAttackCallbacksHost,
  | 'guard'
  | 'sourceId'
  | 'targetId'
  | 'assertionFailed'
  | 'activateCombat'
  | 'isPc'
  | 'pcLeader'
  | 'isDead'
  | 'intField'
  | 'artAnimation'
  | 'equippedWeapon'
  | 'artSize'
  | 'combatMode'
  | 'setArtFrame'
  | 'setArtAnimation'
  | 'artExists'
  | 'installAid'
  | 'writeFrameAnimationAid'
  | 'debugMissingArtHeader'
  | 'artType'
  | 'debugMissingArtNumber'
  | 'artNumber'
  | 'debugMissingArtSpecies'
  | 'artSpecies'
  | 'artWeapon'
>
export function selectOriginalAttackAid(host: OriginalAttackSelectionHost): number {
  return host.guard(() => {
    const from = source(host),
      to = target(host)
    if (from === null) assertion(host, '0042B9C0', 0x214d, 'sourceObj != OBJ_HANDLE_NULL')
    if (to === null) assertion(host, '0042B9C0', 0x214e, 'targetObj != OBJ_HANDLE_NULL')
    if (from === null || to === null) return 0
    effect(host.activateCombat(from))
    if (i32(host.isPc(to)) !== 0) effect(host.activateCombat(to))
    else {
      const leader = host.pcLeader(to)
      object(leader)
      if (leader !== null && i32(host.isDead(leader)) === 0) effect(host.activateCombat(leader))
    }
    const targetAid = field(host, to, 1),
      animation = i32(host.artAnimation(targetAid)),
      flags = field(host, to, 0x13),
      weapon = host.equippedWeapon(from, 1004)
    object(weapon)
    let selected: 14 | 20 | 21
    if (weapon !== null && (field(host, weapon, 0x70) & 0x40) !== 0) selected = 14
    else if (
      (flags & 0x80) !== 0 ||
      animation === 7 ||
      animation === 8 ||
      animation === 9 ||
      animation === 10 ||
      animation === 11
    )
      selected = 21
    else selected = i32(host.artSize(targetAid)) === 0 ? 21 : 20
    if (i32(host.combatMode(from)) === 0) return 0
    const aid = u32(host.setArtFrame(u32(host.setArtAnimation(field(host, from, 1), selected)), 0))
    if (i32(host.artExists(aid)) === 0) {
      effect(host.installAid(from, aid))
      effect(host.writeFrameAnimationAid(aid))
      return 1
    }
    i32(host.artExists(aid)) // native repeats the actual existence query on failure
    effect(host.debugMissingArtHeader(aid, i32(host.artType(aid))))
    const missingAnimation = i32(host.artAnimation(aid)),
      number = i32(host.artNumber(aid))
    effect(host.debugMissingArtNumber(number, missingAnimation))
    const species = i32(host.artSpecies(aid)),
      kind = i32(host.artWeapon(aid))
    effect(host.debugMissingArtSpecies(kind, species))
    return 0
  })
}
/**429760: no automatic attack policy is inferred from a raw Pc type. */
export function originalAttackAutoRepeat(
  host: Pick<
    OriginalAttackCallbacksHost,
    | 'guard'
    | 'sourceId'
    | 'targetId'
    | 'assertionFailed'
    | 'combatMode'
    | 'isPc'
    | 'autoAttack'
    | 'intField'
    | 'isDead'
    | 'isBusted'
    | 'slotFlags'
    | 'turnBased'
    | 'setPathWordCE0'
    | 'setSlotFlags'
  >,
): number {
  return host.guard(() => {
    const from = source(host),
      to = target(host)
    if (from === null) assertion(host, '00429760', 0x1ac6, 'sourceObj != OBJ_HANDLE_NULL')
    if (to === null) assertion(host, '00429760', 0x1ac7, 'targetObj != OBJ_HANDLE_NULL')
    if (from === null || to === null) return 0
    if (i32(host.combatMode(from)) === 0 || i32(host.isPc(from)) === 0 || i32(host.autoAttack(from)) === 0) return 0
    if (
      (field(host, to, 0x13) & 3) !== 0 ||
      i32(host.isDead(to)) !== 0 ||
      i32(host.isBusted(to)) !== 0 ||
      (u32(host.slotFlags()) & 0x800) !== 0
    )
      return 0
    if (
      i32(host.turnBased()) !== 0 ||
      (field(host, from, 0xda) & 0x10000000) !== 0 ||
      (field(host, from, 0xdb) & 4) !== 0
    )
      return 0
    effect(host.setPathWordCE0(0))
    effect(host.setSlotFlags((u32(host.slotFlags()) & 0xfffff7c3) >>> 0))
    return 1
  })
}
/**42A930: selected4B23B0/465E30 remain actual owner queries. */
export function originalAttackIsRanged(
  host: Pick<
    OriginalAttackCallbacksHost,
    'guard' | 'sourceId' | 'assertionFailed' | 'intField' | 'selectedCombatWeapon' | 'weaponRange'
  >,
): number {
  return host.guard(() => {
    const from = source(host)
    if (from === null) {
      assertion(host, '0042A930', 0x1e48, 'sourceObj != OBJ_HANDLE_NULL')
      return 0
    }
    if (field(host, from, 0x13) & 3) return 0
    const weapon = host.selectedCombatWeapon(from)
    object(weapon)
    return i32(host.weaponRange(weapon, from)) > 1 ? 1 : 0
  })
}
/**432D50 has no hidden release, damage, AID or scheduling mutation. */
export function originalAttackFinish(
  host: Pick<OriginalAttackCallbacksHost, 'guard' | 'sourceId' | 'assertionFailed'>,
): number {
  return host.guard(() => {
    if (source(host) === null) {
      assertion(host, '00432D50', 0x3794, 'obj != OBJ_HANDLE_NULL')
      return 0
    }
    return 1
  })
}
/**434B00: full Attack18 request, including native default-throw diversion and
 * exact failed-start cleanup. The real goal owner mints/admits every record. */
export type OriginalAttackRequestPreparation =
  | Readonly<{ kind: 'completed'; value: number }>
  | Readonly<{
      kind: 'interrupt'
      attacker: OriginalCombatObjectId
      current: OriginalCombatObjectId
      goal: OriginalAttackGoalRecord
      sound: number
    }>
/**434B00 up to its424070 call. This inert numeric continuation lets the
 * genuine owner close its Source read before executing old-goal cleanup. */
export type OriginalAttackRequestPreparationHost = Pick<
  OriginalAttackCallbacksHost,
  | 'guard'
  | 'equippedWeapon'
  | 'intField'
  | 'checkRemove'
  | 'remove'
  | 'throwGoal'
  | 'location'
  | 'assertionFailed'
  | 'attackCost'
  | 'canStart'
  | 'prepareGoal'
  | 'setGoalTarget'
  | 'goalConflicts'
  | 'moveBlocker'
  | 'pleaseMove'
  | 'clearActorGoal'
>
export function prepareOriginalAttackGoalRequest(
  host: OriginalAttackRequestPreparationHost,
  attacker: OriginalCombatObjectId,
  victim: OriginalCombatObjectId,
  sound: number,
): OriginalAttackRequestPreparation {
  return host.guard(() => {
    const done = (value: number): OriginalAttackRequestPreparation => Object.freeze({ kind: 'completed', value })
    object(attacker)
    object(victim)
    if (attacker === victim) {
      assertion(host, '00434B00', 0x3d40, 'attackerObj != targetObj')
      return done(0)
    }
    const weapon = host.equippedWeapon(attacker, 1004)
    object(weapon)
    if (
      weapon !== null &&
      field(host, weapon, 0x14f) === 5 &&
      (field(host, weapon, 0x70) & 0x200) !== 0 &&
      i32(host.checkRemove(weapon)) === 0
    ) {
      effect(host.remove(weapon))
      return done(i32(host.throwGoal(attacker, weapon, point(host.location(victim)))))
    }
    const cost = i32(host.attackCost(attacker, victim))
    if (i32(host.canStart(attacker, cost)) === 0) return done(0)
    const spells = field(host, attacker, 0x14),
      flags2 = field(host, attacker, 0xdb)
    if ((spells & 4) === 0 || (flags2 & 0x400) !== 0) {
      const goal = host.prepareGoal(attacker, 18)
      if (goal !== null) {
        if (typeof goal !== 'object' || isProxy(goal)) fail('actual prepared goal record required')
        if (isPromise(goal)) scalar(goal)
        effect(host.setGoalTarget(goal, victim))
        if (i32(host.goalConflicts(attacker, goal)) === 0) {
          const result = host.moveBlocker(attacker),
            blocked = i32(data(result, 'nativeReturn')),
            current = data(result, 'sourceId'),
            blocker = data(result, 'blockerId')
          object(current)
          object(blocker)
          if (blocked !== 0) {
            effect(host.pleaseMove(blocker, current))
            return done(0)
          }
          return Object.freeze({ kind: 'interrupt', attacker, current, goal, sound })
        }
      }
    }
    effect(host.clearActorGoal(attacker))
    return done(0)
  })
}

/** Resume immediately after the actual424070 result, with fresh Source ports.
 * The opaque prepared goal still requires its genuine defining owner. */
export type OriginalAttackRequestCompletionHost = Pick<
  OriginalAttackCallbacksHost,
  | 'guard'
  | 'intField'
  | 'setGoalSound'
  | 'addGoal'
  | 'multiplayerFlags'
  | 'fatigueCurrent'
  | 'enableLastGoalRunning'
  | 'alwaysRun'
  | 'clearActorGoal'
>
export function completeOriginalAttackGoalRequest(
  host: OriginalAttackRequestCompletionHost,
  preparation: Extract<OriginalAttackRequestPreparation, { kind: 'interrupt' }>,
  interrupted: number,
): number {
  return host.guard(() => {
    if (!preparation || typeof preparation !== 'object' || isProxy(preparation))
      fail('ordinary request continuation required')
    const keys = ['kind', 'attacker', 'current', 'goal', 'sound']
    if (
      Reflect.ownKeys(preparation).length !== keys.length ||
      keys.some(k => !Object.hasOwn(Object.getOwnPropertyDescriptor(preparation, k) ?? {}, 'value')) ||
      preparation.kind !== 'interrupt'
    )
      fail('request continuation DATA required')
    const { attacker, current, goal, sound } = preparation
    object(attacker)
    object(current)
    if (!goal || typeof goal !== 'object' || isProxy(goal) || isPromise(goal))
      fail('actual prepared goal record required')
    if (i32(interrupted) !== 0 && (field(host, current, 0xdb) & 4) === 0) {
      effect(host.setGoalSound(goal, i32(sound)))
      if (i32(host.addGoal(goal)) !== 0) {
        if (field(host, attacker, 0x14f) === 16) {
          if ((u32(host.multiplayerFlags()) & 1) === 0 && i32(host.fatigueCurrent(attacker)) > 8)
            effect(host.enableLastGoalRunning())
        } else if (i32(host.alwaysRun(attacker)) !== 0) effect(host.enableLastGoalRunning())
        return 1
      }
    }
    effect(host.clearActorGoal(attacker))
    return 0
  })
}

export function requestOriginalAttackGoal(
  host: OriginalAttackCallbacksHost,
  attacker: OriginalCombatObjectId,
  victim: OriginalCombatObjectId,
  sound: number,
): number {
  return host.guard(() => {
    const preparation = prepareOriginalAttackGoalRequest(host, attacker, victim, sound)
    return preparation.kind === 'completed'
      ? preparation.value
      : completeOriginalAttackGoalRequest(host, preparation, i32(host.canInterrupt(attacker, 3, 0, 0)))
  })
}
