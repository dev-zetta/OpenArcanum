// SPDX-License-Identifier: GPL-3.0-or-later
/** Ports of supplied429960/432700/432990/432CF0/4B2210/4B2810/4B2650.
 * Pure control/arithmetic only. The host owns every native object, selected
 * animation slot and reached operation; none of these values is Source authority. */
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'

export type OriginalAttackIntField = 1 | 0x13 | 0x14 | 0x70 | 0x7e | 0xda | 0x118 | 0x14f
export interface OriginalAttackArtInfo {
  readonly status: number
  /** Out-buffer fields are consumed only where native code reads them. A
   * failed native query does not fabricate a value for an unwritten field. */
  readonly fps?: number
  readonly actionFrame?: number
  readonly frameCount?: number
}
export interface OriginalAttackAnimationHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  animationArgument(): number
  frameTargetId(): OriginalCombatObjectId
  slotFlags(): number
  setSlotFlags(value: number): unknown
  frameIntervalMs(): number
  setFrameIntervalMs(value: number): unknown
  /** Native42EE90(source,&slot.cf8,mode), including any actual CF8/CFC writes.
   * This kernel neither supplies a guessed cf8 value nor skips this call. */
  adjustTiming(source: OriginalCombatObjectId, mode: 0 | 1): unknown
  intField(object: OriginalCombatObjectId, field: OriginalAttackIntField): number
  location(object: OriginalCombatObjectId): OriginalCombatLocation
  selectWeapon(source: OriginalCombatObjectId): OriginalCombatObjectId //4B23B0
  equippedWeapon(source: OriginalCombatObjectId, slot: 1004): OriginalCombatObjectId //4649C0
  weaponRange(weapon: OriginalCombatObjectId, source: OriginalCombatObjectId): number //465E30
  distance(from: OriginalCombatLocation, to: OriginalCombatLocation): bigint //4B96F0 signed64
  obstruction(
    source: OriginalCombatObjectId,
    to: OriginalCombatLocation,
  ): Readonly<{ value: number; objectId: OriginalCombatObjectId }> //4ADE00
  attackCost(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number //4B7C30
  debitActionPoints(source: OriginalCombatObjectId, cost: number): number //4B7CD0
  resetGoalState(state: 6): unknown //44E2C0
  artInfo(aid: number): OriginalAttackArtInfo //5030B0
  artFrame(aid: number): number //502B50
  setArtFrame(aid: number, frame: number): number //502C40
  artWeapon(aid: number): number //5040D0 critter weapon selector, not animation
  setArtRotation(aid: number, rotation: number): number //502930
  installAid(source: OriginalCombatObjectId, aid: number): unknown //43EB30
  advanceArtFrame(source: OriginalCombatObjectId): unknown //43F7F0
  finishArt(aid: number): unknown //502700
  weaponSpeed(weapon: OriginalCombatObjectId, source: OriginalCombatObjectId): number //465CF0
  weaponAmmoType(weapon: OriginalCombatObjectId): number //465CA0
  ammoQuantity(source: OriginalCombatObjectId, type: number): number //465820
  combatMode(): number //4B6D70
  repeatAdmission(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number //4294F0
  rotationTo(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number //441B20
  has40D9F0(source: OriginalCombatObjectId): number
  stage43D280(source: OriginalCombatObjectId, mask: 0x200): unknown
  random(minimum: 1, maximum: 4): number
  voice(source: OriginalCombatObjectId, kind: 4): number //4F0ED0
  playVoice(sound: number, enabled: 1, source: OriginalCombatObjectId): unknown //41B930
  notify4CBD40(source: OriginalCombatObjectId, target: OriginalCombatObjectId): unknown
  stage4377C0(first: null, source: OriginalCombatObjectId, object: OriginalCombatObjectId, last: 0): unknown
  reportArtFailure(phase: 'begin' | 'update', aid: number): unknown
  assertion(address: '00429960' | '00432700' | '00432990', line: number, role: 'source' | 'target' | 'object'): unknown
  debugBreak(): unknown
  weaponSkill(weapon: OriginalCombatObjectId): number //465D80
  query45F9D0(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number
  query4AF260(target: OriginalCombatObjectId, source: OriginalCombatObjectId): number
  query4AF470(target: OriginalCombatObjectId, source: OriginalCombatObjectId, zero: 0): number
  process4B2690(
    projectile: OriginalCombatObjectId,
    attacker: OriginalCombatObjectId,
    originalTarget: OriginalCombatObjectId,
    context: OriginalCombatContext | null,
    zero: 0,
  ): unknown
}
/** Only the operations reached by432700; callers do not supply dummy update,
 * projectile or damage providers to start an animation. */
export type OriginalAttackBeginHost = Pick<
  OriginalAttackAnimationHost,
  | 'guard'
  | 'sourceId'
  | 'animationArgument'
  | 'frameTargetId'
  | 'intField'
  | 'attackCost'
  | 'debitActionPoints'
  | 'resetGoalState'
  | 'installAid'
  | 'setArtFrame'
  | 'artInfo'
  | 'setFrameIntervalMs'
  | 'adjustTiming'
  | 'equippedWeapon'
  | 'weaponSpeed'
  | 'frameIntervalMs'
  | 'has40D9F0'
  | 'stage43D280'
  | 'slotFlags'
  | 'setSlotFlags'
  | 'random'
  | 'voice'
  | 'playVoice'
  | 'notify4CBD40'
  | 'stage4377C0'
  | 'reportArtFailure'
  | 'assertion'
  | 'debugBreak'
>
type OriginalAttackTimingHost = Pick<
  OriginalAttackAnimationHost,
  'setFrameIntervalMs' | 'adjustTiming' | 'equippedWeapon' | 'weaponSpeed' | 'frameIntervalMs' | 'reportArtFailure'
>
export type OriginalAttackRepeatHost = Pick<
  OriginalAttackAnimationHost,
  'guard' | 'equippedWeapon' | 'weaponAmmoType' | 'ammoQuantity' | 'intField'
>
/** Only432990 operations, including its lazy repeat and dirty-timing branches.
 * Starting/updating animation never requires dummy projectile/damage ports. */
export type OriginalAttackUpdateHost = Pick<
  OriginalAttackAnimationHost,
  | 'guard'
  | 'sourceId'
  | 'intField'
  | 'artInfo'
  | 'slotFlags'
  | 'setSlotFlags'
  | 'artFrame'
  | 'finishArt'
  | 'frameTargetId'
  | 'combatMode'
  | 'artWeapon'
  | 'equippedWeapon'
  | 'weaponAmmoType'
  | 'ammoQuantity'
  | 'repeatAdmission'
  | 'setArtFrame'
  | 'setArtRotation'
  | 'installAid'
  | 'advanceArtFrame'
  | 'rotationTo'
  | 'frameIntervalMs'
  | 'setFrameIntervalMs'
  | 'adjustTiming'
  | 'weaponSpeed'
  | 'reportArtFailure'
  | 'assertion'
  | 'debugBreak'
>
export interface OriginalAttackEquipmentNotificationHost {
  guard<T>(body: () => T): T
  objectType(source: OriginalCombatObjectId): number
  setTriggerSource(source: OriginalCombatObjectId): unknown
  equippedItem(source: OriginalCombatObjectId, slot: number): OriginalCombatObjectId
  /** Complete4CB800/4CB830 operation. Its shared trigger-source clear belongs
   * to this callee, including native sentinel/network refusals. */
  notifyItem(
    item: OriginalCombatObjectId,
    source: OriginalCombatObjectId,
    target: OriginalCombatObjectId,
    mask: 0x400000,
  ): unknown
}
/**4CBD40 iterates every worn slot, including shields and non-weapon items.
 * With no worn items the original trigger-source pair remains set. */
export function notifyOriginalAttackEquipment(
  source: OriginalCombatObjectId,
  target: OriginalCombatObjectId,
  host: OriginalAttackEquipmentNotificationHost,
): void {
  scalar(
    host.guard(() => {
      object(source)
      object(target)
      const type = i32(host.objectType(source))
      if (type !== 15 && type !== 16) return
      scalar(host.setTriggerSource(source))
      for (let slot = 1000; slot < 1009; slot++) {
        const item = object(host.equippedItem(source, slot))
        if (item !== null) scalar(host.notifyItem(item, source, target, 0x400000))
      }
    }),
  )
}
const own = Object.getOwnPropertyDescriptor,
  proto = Object.getPrototypeOf,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  then = Promise.prototype.then,
  apply = Reflect.apply,
  imul = Math.imul
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_ANIMATION',
  })
}
function scalar(value: unknown): void {
  if (isPromise(value)) {
    void apply(then, value, [undefined, () => {}])
    fail('native port must finish synchronously')
  }
  if (value !== null && (typeof value === 'object' || typeof value === 'function'))
    fail('native ignored result must be scalar')
}
function i32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('native signed32 operand required')
  return value
}
function u32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native32 bit pattern required')
  return value >>> 0
}
function object(value: unknown): OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as OriginalCombatObjectId
}
function point(value: OriginalCombatLocation): OriginalCombatLocation {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native location required')
  const low = own(value, 'low'),
    high = own(value, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value'))
    fail('location halves must be own DATA')
  return { low: u32(low.value), high: u32(high.value) }
}
function info(value: OriginalAttackArtInfo): OriginalAttackArtInfo {
  if (!value || typeof value !== 'object' || isProxy(value) || ![Object.prototype, null].includes(proto(value)))
    fail('native ART out buffer required')
  return value
}
function artField(value: OriginalAttackArtInfo, key: 'status' | 'fps' | 'actionFrame' | 'frameCount'): number {
  const d = own(value, key)
  if (!d || !Object.hasOwn(d, 'value')) fail('native ART field unavailable: ' + key)
  return key === 'fps' ? u32(d.value) : i32(d.value)
}
const critter = (type: number) => type === 15 || type === 16
function flags(host: Pick<OriginalAttackAnimationHost, 'slotFlags'>): number {
  return u32(host.slotFlags())
}
function writeFlags(host: Pick<OriginalAttackAnimationHost, 'setSlotFlags'>, value: number): void {
  scalar(host.setSlotFlags(value >>> 0))
}
function field(
  host: Pick<OriginalAttackAnimationHost, 'intField'>,
  id: OriginalCombatObjectId,
  key: OriginalAttackIntField,
): number {
  const value = host.intField(id, key)
  return key === 1 || key === 0x13 || key === 0x14 || key === 0x70 || key === 0xda || key === 0x118
    ? u32(value)
    : i32(value)
}
function assertion(
  host: Pick<OriginalAttackAnimationHost, 'assertion' | 'debugBreak'>,
  address: '00429960' | '00432700' | '00432990',
  line: number,
  role: 'source' | 'target' | 'object',
): void {
  scalar(host.assertion(address, line, role))
  scalar(host.debugBreak())
}
function timing(
  host: OriginalAttackTimingHost,
  source: OriginalCombatObjectId,
  aid: number,
  phase: 'begin' | 'update',
  mode: 0 | 1,
  value: OriginalAttackArtInfo,
): void {
  let interval: number
  if (artField(value, 'status') === 0) {
    const fps = artField(value, 'fps')
    if (fps === 0) fail('native ART division by zero')
    interval = Math.floor(1000 / fps) | 0
  } else {
    scalar(host.reportArtFailure(phase, aid))
    interval = 100
  }
  scalar(host.setFrameIntervalMs(interval))
  scalar(host.adjustTiming(source, mode))
  const weapon = object(host.equippedWeapon(source, 1004)),
    speed = i32(host.weaponSpeed(weapon, source))
  interval = (i32(host.frameIntervalMs()) - imul((speed - 10) | 0, 10)) | 0
  scalar(host.setFrameIntervalMs(interval < 30 ? 30 : interval > 800 ? 800 : interval))
}
/**429960: target object flags, exact selected range and native obstruction. */
export function admitOriginalAttackRange(
  source: OriginalCombatObjectId,
  target: OriginalCombatObjectId,
  host: Pick<
    OriginalAttackAnimationHost,
    | 'guard'
    | 'intField'
    | 'location'
    | 'selectWeapon'
    | 'weaponRange'
    | 'distance'
    | 'obstruction'
    | 'assertion'
    | 'debugBreak'
  >,
): 0 | 1 {
  return host.guard(() => {
    object(source)
    object(target)
    if (source === null) assertion(host, '00429960', 0x1b25, 'source')
    if (target === null) assertion(host, '00429960', 0x1b26, 'target')
    if (source === null || target === null) return 0
    if (field(host, target, 0x13) & 3) return 0
    const from = point(host.location(source)),
      to = point(host.location(target)),
      weapon = object(host.selectWeapon(source))
    const range = weapon === null ? 1 : Math.max(1, i32(host.weaponRange(weapon, source))),
      distance = host.distance(from, to)
    if (typeof distance !== 'bigint' || distance < -0x8000000000000000n || distance > 0x7fffffffffffffffn)
      fail('native signed64 distance required')
    if (distance > BigInt(range)) return 0
    const obstruction = host.obstruction(source, to)
    if (!obstruction || typeof obstruction !== 'object' || isProxy(obstruction))
      fail('native obstruction result required')
    const value = own(obstruction, 'value'),
      hit = own(obstruction, 'objectId')
    if (!value || !hit || !Object.hasOwn(value, 'value') || !Object.hasOwn(hit, 'value'))
      fail('native obstruction DATA required')
    return i32(value.value) < 26 && (object(hit.value) === null || hit.value === target) ? 1 : 0
  })
}
/**432CF0 checks literal actor cached quantity before weapon consumption. */
export function canRepeatOriginalAttack(source: OriginalCombatObjectId, host: OriginalAttackRepeatHost): 0 | 1 {
  return host.guard(() => {
    object(source)
    const weapon = object(host.equippedWeapon(source, 1004))
    if (weapon !== null) {
      const type = i32(host.weaponAmmoType(weapon))
      if (type !== 10000) {
        const quantity = i32(host.ammoQuantity(source, type)),
          amount = field(host, weapon, 0x7e)
        if (quantity < amount) return 0
      }
    }
    return 1
  })
}
/**432700. The captured animation argument remains the ART-info operand even
 * when a fresh sentinel reread causes current AID/frame0 installation. */
export function beginOriginalAttackAnimation(host: OriginalAttackBeginHost): 0 | 1 {
  return host.guard(() => {
    const source = object(host.sourceId()),
      aid = u32(host.animationArgument()),
      target = object(host.frameTargetId())
    if (source === null) assertion(host, '00432700', 0x36a1, 'source')
    if (target === null) assertion(host, '00432700', 0x36a2, 'target')
    if (source === null || target === null) return 0
    if (field(host, source, 0x14) & 0x10000) return 0
    const type = field(host, source, 0x14f)
    if (critter(type) && field(host, source, 0xda) & 0x60) return 0
    const cost = i32(host.attackCost(source, target))
    if (i32(host.debitActionPoints(source, cost)) === 0) {
      scalar(host.resetGoalState(6))
      return 0
    }
    if (u32(host.animationArgument()) === 0xffffffff) {
      const current = field(host, source, 1)
      scalar(host.installAid(source, u32(host.setArtFrame(current, 0))))
    } else scalar(host.installAid(source, aid))
    const metadata = info(host.artInfo(aid))
    timing(host, source, aid, 'begin', 0, metadata)
    if (field(host, source, 0x14) & 1 && i32(host.has40D9F0(source)) === 0) scalar(host.stage43D280(source, 0x200))
    writeFlags(host, flags(host) | 0x10)
    if (critter(type) && i32(host.random(1, 4)) === 1) {
      const voice = u32(host.voice(source, 4))
      scalar(host.playVoice(voice, 1, source))
    }
    scalar(host.notify4CBD40(source, target))
    scalar(host.stage4377C0(null, source, source, 0))
    if (artField(metadata, 'actionFrame') <= 0) writeFlags(host, flags(host) | 4)
    return 1
  })
}
/**432990. Preserves the old AID metadata operand after ordinary increment,
 * special frame rewind/rotation, lazy repeat checks, and reached bit80 only. */
export function updateOriginalAttackAnimation(host: OriginalAttackUpdateHost): 0 | 1 {
  return host.guard(() => {
    const source = object(host.sourceId())
    if (source === null) {
      assertion(host, '00432990', 0x3709, 'object')
      return 0
    }
    if (field(host, source, 0x14) & 0x10000) return 0
    const type = field(host, source, 0x14f)
    if (critter(type) && field(host, source, 0xda) & 0x60) return 0
    let aid = field(host, source, 1)
    const metadata = info(host.artInfo(aid))
    if (artField(metadata, 'status') !== 0) {
      writeFlags(host, flags(host) & ~0x10)
      return 0
    }
    const frame = i32(host.artFrame(aid)),
      frameCount = artField(metadata, 'frameCount')
    if (frame === ((frameCount - 1) | 0)) {
      scalar(host.finishArt(aid))
      writeFlags(host, flags(host) & ~0x10)
      return 0
    }
    const actionFrame = artField(metadata, 'actionFrame')
    if (frame === ((actionFrame - 1) | 0)) writeFlags(host, flags(host) | 4)
    const target = object(host.frameTargetId()),
      mode = i32(host.combatMode())
    let repeated = false
    if (mode === 0 && critter(type)) {
      const weapon = i32(host.artWeapon(aid)),
        window =
          weapon === 6 || weapon === 10 ? frame === ((actionFrame + 2) | 0) : weapon === 8 && frame === actionFrame
      if (
        window &&
        canRepeatOriginalAttack(source, host) !== 0 &&
        (type === 15 || (field(host, source, 0x118) & 0x10000000) === 0) &&
        i32(host.repeatAdmission(source, target)) !== 0
      ) {
        aid = u32(host.setArtFrame(aid, (frame - 3) | 0))
        const rotation = i32(host.rotationTo(source, target))
        aid = u32(host.setArtRotation(aid, rotation))
        scalar(host.installAid(source, aid))
        writeFlags(host, flags(host) & ~0xc)
        repeated = true
      }
    }
    if (!repeated) scalar(host.advanceArtFrame(source))
    if (flags(host) & 0x80) {
      const refreshed = info(host.artInfo(aid))
      timing(host, source, aid, 'update', 1, refreshed)
      writeFlags(host, flags(host) & ~0x80)
    }
    return 1
  })
}
/**4B2210 known writes only. Unwritten location/difficulty/opaque words retain
 * their actual before image; no zero, experience or Source-role inference. */
export type OriginalCombatContextHost = Pick<
  OriginalAttackAnimationHost,
  | 'guard'
  | 'intField'
  | 'selectWeapon'
  | 'weaponSkill'
  | 'query45F9D0'
  | 'query4AF260'
  | 'query4AF470'
  | 'location'
  | 'weaponRange'
>
/** Only cells2210 leaves unwritten are input; no fictitious zeroed context. */
export function initializeOriginalCombatContext(
  before: Pick<OriginalCombatContext, 'targetLocation' | 'difficulty' | 'uninterpreted'>,
  source: OriginalCombatObjectId,
  target: OriginalCombatObjectId,
  host: OriginalCombatContextHost,
): OriginalCombatContext {
  return host.guard<OriginalCombatContext>(() => {
    object(source)
    object(target)
    let type: number | undefined, weapon: OriginalCombatObjectId
    if (source === null) weapon = null
    else {
      type = field(host, source, 0x14f)
      weapon = critter(type) ? object(host.selectWeapon(source)) : source
    }
    const skill = i32(host.weaponSkill(weapon))
    let bits = 0
    if (
      source !== null &&
      type !== undefined &&
      critter(type) &&
      target !== null &&
      (field(host, target, 0x14f) === 15 || field(host, target, 0x14f) === 16) &&
      skill === 2 &&
      i32(host.query45F9D0(source, target)) !== 0
    ) {
      bits |= 0x4000
      if (i32(host.query4AF260(target, source)) !== 0 && i32(host.query4AF470(target, source, 0)) !== 0) bits |= 0x8000
    }
    const location = target === null ? before.targetLocation : point(host.location(target))
    if (skill === 3 || i32(host.weaponRange(weapon, source)) > 1) bits |= 0x200
    return {
      ...before,
      flags: bits >>> 0,
      attackerId: source,
      weaponId: weapon,
      skill,
      targetId: target,
      originalTargetId: target,
      field30Id: source,
      targetLocation: location,
      hitLocation: 0,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0,
      totalDamage: 0,
    }
  })
}
/**4B2810 loudness: loud bit1 wins over silent bit2; otherwise normal1. */
export function originalWeaponLoudness(value: OriginalCombatObjectId, host: OriginalAttackAnimationHost): 0 | 1 | 2 {
  return host.guard(() => {
    object(value)
    if (value !== null && field(host, value, 0x14f) === 5) {
      const bits = field(host, value, 0x70)
      if (bits & 1) return 2
      if (bits & 2) return 0
    }
    return 1
  })
}
/**4B2650 supplies context.originalTargetId or nativeNULL and final literal0. */
export function cleanupOriginalCombatProjectile(
  projectile: OriginalCombatObjectId,
  attacker: OriginalCombatObjectId,
  context: OriginalCombatContext | null,
  host: OriginalAttackAnimationHost,
): void {
  host.guard(() => {
    object(projectile)
    object(attacker)
    const original = context === null ? null : object(context.originalTargetId)
    scalar(host.process4B2690(projectile, attacker, original, context, 0))
  })
}
