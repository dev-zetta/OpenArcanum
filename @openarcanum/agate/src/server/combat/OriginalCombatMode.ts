// SPDX-License-Identifier: GPL-3.0-or-later
/** Pure native4B3D50/4B3F50/4B3F80,465020 and41C4D0 control flow.
 * Host ports own every object, actual current/candidate word, selected music
 * channel, transport, UI, AID/Ground write and rollback. No Source/Attack,
 * equipment, music or state-writing permission is minted by this module. */
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalAttackArtInfo } from './OriginalAttackAnimation'

export type OriginalCombatModeIntField = 1 | 0x14 | 0x5f | 0xda | 0xdb | 0x14f
export type OriginalCombatNativeIdentity = readonly [number, number, number, number, number, number]
export interface OriginalCombatModeReadHost {
  guard<T>(body: () => T): T
  intField(actor: OriginalCombatObjectId, field: OriginalCombatModeIntField): number //406CA0
}
export interface OriginalCombatModeMusicHost extends OriginalCombatModeReadHost {
  combatMusicActive(): number //DAT5D55D8
  musicChannelActive(channel: 0 | 1): number //5D1A98 +channel*1CF4
  musicChannelPosition(channel: 0 | 1): number //same row+4, reached only if active
  setMusicResume(channel: 0 | 1, position: number): unknown //5D1A30[channel]
  selectMusicList(list: 25): unknown //41BAC0
  setCombatMusicActive(active: 1): unknown
  random(minimum: 1, maximum: 6): number //4CEF00
  /** Real41C3D0("sound\music\combat_%d.mp3",0) and41C450
   * ("sound\music\combatmusic.wav",0). A host must implement the actual
   * channel/assets, not return a success constant or emit before commit. */
  startCombatTrack(track: number, zero: 0): number
  setCombatTrackHandle(handle: number): unknown //5D1A4C
  startCombatLoop(zero: 0): number
  setCombatLoopHandle(handle: number): unknown //5D1A48
}
export interface OriginalCombatModeAidHost extends OriginalCombatModeReadHost {
  equippedItem(actor: OriginalCombatObjectId, slot: 1004 | 1005): OriginalCombatObjectId //4649C0
  itemAidWeapon(fragment: number): number //5044F0: actual ITEM_USE_AID_FRAGMENT5F
  setArtWeapon(aid: number, weapon: number): number //504100
  setArtShield(aid: number, shield: 0 | 1): number //504180
  reportInvalidItemArt(): unknown //4FEB70, native fallback weapon1 follows
}
export interface OriginalCombatModeHost extends OriginalCombatModeMusicHost, OriginalCombatModeAidHost {
  setIntField(actor: OriginalCombatObjectId, field: 0xda, value: number): unknown //406D40
  isLocalPc(actor: OriginalCombatObjectId): number //40D9F0
  isDead(actor: OriginalCombatObjectId): number //45D8D0
  canAct(actor: OriginalCombatObjectId): number //45D790
  hasLegacyAuthority(): number //4A2BA0, actual execution/network gate
  legacyNetworkFlags(): number //62AC6C, reread at both native tests
  nativeObjectIdentity(actor: OriginalCombatObjectId): OriginalCombatNativeIdentity //407EF0
  /** 5295F0: actual native opcode13h,24-byte object identity,old mode,28h
   * packet. Native leaves padding words uninitialized. Their actual transport
   * representation belongs to the host, not a fabricated modern packet. */
  replicateCombatToggle(identity: OriginalCombatNativeIdentity, oldMode: 0 | 1, opcode: 0x13, bytes: 0x28): unknown
  turnBasedMode(): number //4B6C80, compared EXACTLY to1
  artAnimation(aid: number): number //503E20
  setArtAnimation(aid: number, animation: 0): number //503E50
  beforeLocalTurnStart(): unknown //40FED0
  localTurnStart(): number //4B71E0
  notifyLocalTurnStart(): unknown //5FC1E4 function pointer
  localTurnActorEnabled(): number //5FC22C
  stageLocalTurnActor(actor: OriginalCombatObjectId): unknown //4B6E70
  unlockAiTarget(actor: OriginalCombatObjectId): unknown //4AFC70
  notifyLocalTurnEnd(): unknown //5FC1E8 function pointer
  finishLocalTurnEnd(): unknown //4B7330
  stopCombatMusic(actor: OriginalCombatObjectId): unknown //41C5A0, separate actual owner
  stage43D0E0(actor: OriginalCombatObjectId, mask: 0x200): unknown
  artInfo(aid: number): OriginalAttackArtInfo //5030B0
  artFrame(aid: number): number //502B50
  setArtFrame(aid: number, frame: 0): number //502C40
  installAid(actor: OriginalCombatObjectId, aid: number): unknown //43EB30, full AID/Ground effects
  notifyLocalCombatMode(enabled: 0 | 1): unknown //5FC1E0 function pointer
  refreshLocalCombat(actor: OriginalCombatObjectId): unknown //4AA580
  startFidget(actor: OriginalCombatObjectId): unknown //435BD0
  isFidgeting(actor: OriginalCombatObjectId): number //4234F0
  stopFidget(actor: OriginalCombatObjectId, priority: 3, first: 0, second: 0): unknown //424070
  notifyCombatEffect(actor: OriginalCombatObjectId, kind: 0xdf): unknown //456E60
  reportCombatArtFailure(aid: number): unknown //4FEB70
}
const get = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  isArray = Array.isArray,
  isInteger = Number.isInteger,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  apply = Reflect.apply,
  freeze = Object.freeze,
  getPrototype = Object.getPrototypeOf,
  ordinaryPrototype = Object.prototype,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original combat mode: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_COMBAT_MODE' })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  // Promise.then performs constructor/species lookups. Consume only the
  // ordinary, descriptor-proven intrinsic cohort; never dispatch a supplier
  // merely to reject an asynchronous native port.
  if (!isProxy(value) && isPromise(value) && getPrototype(value) === promisePrototype) {
    const constructor = get(value, 'constructor'),
      base = get(promisePrototype, 'constructor'),
      selected = get(NativePromise, species)
    if (
      (!constructor || (hasOwn(constructor, 'value') && constructor.value === NativePromise)) &&
      base &&
      hasOwn(base, 'value') &&
      base.value === NativePromise &&
      selected &&
      hasOwn(selected, 'get') &&
      selected.get === speciesGetter
    )
      void apply(then, value, [undefined, () => {}])
  }
  fail('native port must finish synchronously with a scalar result')
}
function i32(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('native signed32 result required')
  return value
}
function u32(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native32 bit pattern required')
  return value >>> 0
}
function object(value: unknown): OriginalCombatObjectId {
  scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('actual native object identity required')
  return value as OriginalCombatObjectId
}
function field(
  host: OriginalCombatModeReadHost,
  actor: OriginalCombatObjectId,
  key: OriginalCombatModeIntField,
): number {
  return key === 0x14f ? i32(host.intField(actor, key)) : u32(host.intField(actor, key))
}
function critter(type: number): boolean {
  return type === 15 || type === 16
}
function mode(actor: OriginalCombatObjectId, host: OriginalCombatModeReadHost): 0 | 1 {
  return critter(field(host, actor, 0x14f)) ? (((field(host, actor, 0xda) >>> 18) & 1) as 0 | 1) : 0
}
function identity(value: OriginalCombatNativeIdentity): OriginalCombatNativeIdentity {
  if (!isArray(value) || isProxy(value) || value.length !== 6) fail('native24-byte object identity required')
  const words: number[] = []
  for (let index = 0; index < 6; index++) {
    const d = get(value, String(index))
    if (!d || !hasOwn(d, 'value')) fail('native identity must be own DWORD DATA')
    words[index] = u32(d.value)
  }
  return freeze(words) as unknown as OriginalCombatNativeIdentity
}
function artCount(value: OriginalAttackArtInfo): Readonly<{ status: number; frameCount?: number }> {
  scalarInfo(value)
  const d = get(value, 'status')
  if (!d || !hasOwn(d, 'value')) fail('native ART status unavailable')
  const status = i32(d.value)
  if (status !== 0) return { status }
  const count = get(value, 'frameCount')
  if (!count || !hasOwn(count, 'value')) fail('native ART frame count unavailable')
  return { status, frameCount: i32(count.value) }
}
function scalarInfo(value: unknown): void {
  if (isPromise(value)) {
    scalar(value)
    return
  }
  if (
    !value ||
    typeof value !== 'object' ||
    isProxy(value) ||
    (getPrototype(value) !== ordinaryPrototype && getPrototype(value) !== null)
  )
    fail('native ART out buffer required')
}
function music(actor: OriginalCombatObjectId, host: OriginalCombatModeMusicHost): void {
  if (u32(host.combatMusicActive()) !== 0 || actor === null) return
  if (field(host, actor, 0x14f) !== 16) return
  for (let channel = 0; channel < 2; channel++) {
    const slot = channel as 0 | 1,
      position = u32(host.musicChannelActive(slot)) === 0 ? 0 : u32(host.musicChannelPosition(slot))
    scalar(host.setMusicResume(slot, position))
  }
  scalar(host.selectMusicList(25))
  scalar(host.setCombatMusicActive(1))
  const track = i32(host.random(1, 6))
  if (track < 1 || track > 6) fail('native combat music RNG result outside1..6')
  const trackHandle = u32(host.startCombatTrack(track, 0))
  scalar(host.setCombatTrackHandle(trackHandle))
  const loopHandle = u32(host.startCombatLoop(0))
  scalar(host.setCombatLoopHandle(loopHandle))
}
function refresh(actor: OriginalCombatObjectId, host: OriginalCombatModeAidHost): number {
  let weapon = 0,
    shield: 0 | 1 = 0
  if (mode(actor, host) !== 0) {
    const held = object(host.equippedItem(actor, 1004))
    if (held === null) weapon = 1
    else {
      weapon = i32(host.itemAidWeapon(field(host, held, 0x5f)))
      if (weapon === 0) {
        scalar(host.reportInvalidItemArt())
        weapon = 1
      }
    }
    const worn = object(host.equippedItem(actor, 1005))
    if (worn !== null && field(host, worn, 0x14f) === 7) shield = 1
  }
  const aid = field(host, actor, 1),
    armed = u32(host.setArtWeapon(aid, weapon))
  return u32(host.setArtShield(armed, shield))
}
function toggle(actor: OriginalCombatObjectId, host: OriginalCombatModeHost): void {
  let concealed = false
  const local = i32(host.isLocalPc(actor)),
    oldMode = mode(actor, host),
    type = field(host, actor, 0x14f)
  // A dead Critter bypasses this entire outer guard block in the original.
  if (!critter(type) || i32(host.isDead(actor)) === 0) {
    if (field(host, actor, 0x14) & 0x10000) return
    if (critter(type)) {
      const guardFlags = field(host, actor, 0xda)
      if (guardFlags & 0x40) return
      if (oldMode === 0) {
        if (i32(host.canAct(actor)) === 0) return
      } else if (guardFlags & 0x20) return
    }
  }
  if (i32(host.hasLegacyAuthority()) === 0) {
    if ((u32(host.legacyNetworkFlags()) & 2) !== 0 || local !== 0) {
      const id = identity(host.nativeObjectIdentity(actor))
      scalar(host.replicateCombatToggle(id, oldMode, 0x13, 0x28))
    }
    if ((u32(host.legacyNetworkFlags()) & 2) === 0) return
  }
  const turn = i32(host.turnBasedMode())
  let aid = field(host, actor, 1)
  if (i32(host.artAnimation(aid)) === 5) {
    concealed = true
    if (local === 0 && i32(host.isDead(actor)) === 0) return
  }
  const oldDA = field(host, actor, 0xda),
    oldDB = field(host, actor, 0xdb)
  if (oldMode === 0) {
    scalar(host.setIntField(actor, 0xda, (oldDA | 0x40000) >>> 0))
    aid = u32(host.setArtWeapon(aid, 1))
    if (local !== 0 && turn === 1) {
      scalar(host.beforeLocalTurnStart())
      if (i32(host.localTurnStart()) === 0) return
      scalar(host.notifyLocalTurnStart())
      if (i32(host.localTurnActorEnabled()) !== 0) scalar(host.stageLocalTurnActor(actor))
    }
    music(actor, host)
  } else {
    scalar(host.setIntField(actor, 0xda, (oldDA & ~0x40000) >>> 0))
    scalar(host.unlockAiTarget(actor))
    const animation = i32(host.artAnimation(aid))
    if (animation === 20 || animation === 21) aid = u32(host.setArtAnimation(aid, 0))
    aid = u32(host.setArtWeapon(aid, 0))
    aid = u32(host.setArtShield(aid, 0))
    if (local !== 0) {
      if (turn === 1) {
        scalar(host.notifyLocalTurnEnd())
        scalar(host.finishLocalTurnEnd())
      }
      scalar(host.stopCombatMusic(actor))
    }
    if ((field(host, actor, 0x14) & 1) !== 0 && i32(host.isLocalPc(actor)) === 0) scalar(host.stage43D0E0(actor, 0x200))
  }
  const metadata = artCount(host.artInfo(aid))
  if (metadata.status !== 0) {
    scalar(host.reportCombatArtFailure(aid))
    scalar(host.setIntField(actor, 0xda, oldDA))
    return
  }
  if (i32(host.artFrame(aid)) >= metadata.frameCount!) aid = u32(host.setArtFrame(aid, 0))
  scalar(host.installAid(actor, aid))
  aid = refresh(actor, host)
  scalar(host.installAid(actor, aid))
  if (oldMode === 0) {
    if (local !== 0) {
      scalar(host.notifyLocalCombatMode(1))
      scalar(host.refreshLocalCombat(actor))
    }
    if (!concealed && turn !== 1) scalar(host.startFidget(actor))
  } else {
    if (local !== 0) scalar(host.notifyLocalCombatMode(0))
    if (!concealed && i32(host.isFidgeting(actor)) !== 0) scalar(host.stopFidget(actor, 3, 0, 0))
  }
  if (oldDB & 0x20) scalar(host.notifyCombatEffect(actor, 0xdf))
}
/**4B3D50, fresh type and DA bit18 only. */
export function readOriginalCombatMode(actor: OriginalCombatObjectId, host: OriginalCombatModeReadHost): 0 | 1 {
  return host.guard(() => {
    object(actor)
    return mode(actor, host)
  })
}
/**4B3F50: do not replace this with an unconditional DA write or cached mode. */
export function enterOriginalCombatMode(actor: OriginalCombatObjectId, host: OriginalCombatModeHost): void {
  host.guard(() => {
    object(actor)
    if (mode(actor, host) === 0) toggle(actor, host)
  })
}
/**4B3F20: reread current mode, then use the same complete toggle on exit. */
export function leaveOriginalCombatMode(actor: OriginalCombatObjectId, host: OriginalCombatModeHost): void {
  host.guard(() => {
    object(actor)
    if (mode(actor, host) !== 0) toggle(actor, host)
  })
}
/**4B3F80. Normal early/failure returns preserve all earlier host effects. */
export function toggleOriginalCombatMode(actor: OriginalCombatObjectId, host: OriginalCombatModeHost): void {
  host.guard(() => {
    object(actor)
    toggle(actor, host)
  })
}
/**465020: actual current mode, fresh dense native worn slots and item AID. */
export function refreshOriginalCombatModeAid(actor: OriginalCombatObjectId, host: OriginalCombatModeAidHost): number {
  return host.guard(() => {
    object(actor)
    return refresh(actor, host)
  })
}
/**41C4D0: exact two-channel save, list25, active1, RNG, mp3 and wav ordering. */
export function startOriginalCombatMusic(actor: OriginalCombatObjectId, host: OriginalCombatModeMusicHost): void {
  host.guard(() => {
    object(actor)
    music(actor, host)
  })
}

/**5044F0: only native Item ART fragments carry the equipment weapon selector.
 * This is word arithmetic; it grants no equipped-item or mutation authority. */
export function originalItemCombatWeapon(fragment: number): number {
  const aid = u32(fragment)
  return aid >>> 28 === 6 ? (aid >>> 6) & 15 : 0
}
/**504180 over the actual0/1 shield domain emitted by465020. Non-critter ART
 * is unchanged before consuming the shield argument, as in the original.
 * Out-of-domain diagnostics require their separate native logging backend. */
export function withOriginalCombatShield(currentAid: number, shield: 0 | 1): number {
  const aid = u32(currentAid),
    type = aid >>> 28
  if (type !== 2 && type !== 12 && type !== 13) return aid
  if (shield !== 0 && shield !== 1) fail('shield selector requires its native0/1 combat domain')
  return ((aid & 0xfff7ffff) | (shield << 19)) >>> 0
}
