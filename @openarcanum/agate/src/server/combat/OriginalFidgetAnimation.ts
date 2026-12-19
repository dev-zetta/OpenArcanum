// SPDX-License-Identifier: GPL-3.0-or-later
/** Supplied42CA90/42CDF0/42CF40/4298D0, used by the original goal2.
 * These are control/arithmetic ports. The defining actor owner supplies each
 * actual frame, object, ART and transaction; numeric values grant no writes. */
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'

export interface OriginalFidgetArtInfo {
  readonly status: number
  readonly fps?: number
  readonly actionFrame?: number
  readonly frameCount?: number
}
export interface OriginalFidgetAnimationHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  /** Resolved operand8, not literal animation8. Native D08 permits -1. */
  animationArgument(): number
  slotFlags(): number
  setSlotFlags(value: number): unknown
  setFrameIntervalMs(value: number): unknown
  partyAnchor(): OriginalCombatObjectId //40DA50
  distance(source: OriginalCombatObjectId, target: OriginalCombatObjectId): bigint //441AE0 signed64
  intField(source: OriginalCombatObjectId, field: 1 | 0x14 | 0xda | 0xdb | 0x14f): number
  setArtFrame(aid: number, frame: 0): number //502C40
  /**503E20: critter animation query, called even though its result is unused. */
  critterAnimation(aid: number): number
  installAid(source: OriginalCombatObjectId, aid: number): unknown //43EB30
  artInfo(aid: number): OriginalFidgetArtInfo //5030B0
  artFrame(aid: number): number //502B50
  advanceArtFrame(source: OriginalCombatObjectId): unknown //43F7F0
  /**502700 is the ART type query. At the final frame it does NOT reset ART. */
  artType(aid: number): number
  voice(source: OriginalCombatObjectId, kind: 3): number //4F0ED0
  playVoice(sound: number, enabled: 1, source: OriginalCombatObjectId): unknown //41B930
  inCombatMode(source: OriginalCombatObjectId): number //4B3D50
  assertion(address: '0042CDF0' | '0042CF40' | '004298D0', line: number, role: 'object' | 'source'): unknown
  debugBreak(): unknown
  reportNullGoal(): unknown
  reportArtFailure(aid: number): unknown
}
export type OriginalFidgetBeginHost = Pick<
  OriginalFidgetAnimationHost,
  | 'guard'
  | 'sourceId'
  | 'animationArgument'
  | 'slotFlags'
  | 'setSlotFlags'
  | 'setFrameIntervalMs'
  | 'partyAnchor'
  | 'distance'
  | 'intField'
  | 'setArtFrame'
  | 'critterAnimation'
  | 'installAid'
  | 'artInfo'
  | 'assertion'
  | 'debugBreak'
  | 'reportNullGoal'
  | 'reportArtFailure'
>
export type OriginalFidgetUpdateHost = Pick<
  OriginalFidgetAnimationHost,
  | 'guard'
  | 'sourceId'
  | 'slotFlags'
  | 'setSlotFlags'
  | 'intField'
  | 'artInfo'
  | 'artFrame'
  | 'advanceArtFrame'
  | 'artType'
  | 'voice'
  | 'playVoice'
  | 'assertion'
  | 'debugBreak'
  | 'reportNullGoal'
>
export type OriginalFidgetContinuationHost = Pick<
  OriginalFidgetAnimationHost,
  'guard' | 'sourceId' | 'inCombatMode' | 'intField' | 'partyAnchor' | 'distance' | 'assertion' | 'debugBreak'
>

const own = Object.getOwnPropertyDescriptor,
  proto = Object.getPrototypeOf,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  apply = Reflect.apply,
  then = Promise.prototype.then,
  promisePrototype = Promise.prototype,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original fidget animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_FIDGET_ANIMATION',
  })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  // Do not inspect/execute foreign thenables or Proxy traps while rejecting an
  // asynchronous port. Consume only a descriptor-proven ordinary Promise.
  if (!isProxy(value) && isPromise(value) && proto(value) === promisePrototype) {
    const c = own(value, 'constructor'),
      base = own(promisePrototype, 'constructor'),
      s = own(NativePromise, species)
    if (
      (!c || (Object.hasOwn(c, 'value') && c.value === NativePromise)) &&
      base &&
      Object.hasOwn(base, 'value') &&
      base.value === NativePromise &&
      s &&
      Object.hasOwn(s, 'get') &&
      s.get === speciesGetter
    )
      void apply(then, value, [undefined, () => {}])
  }
  fail('native port must finish synchronously with a scalar result')
}
function integer(value: unknown, min: number, max: number): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    fail('bounded native32 operand required')
  return value
}
const word = (v: unknown) => integer(v, -0x80000000, 0xffffffff) >>> 0,
  signed = (v: unknown) => integer(v, -0x80000000, 0x7fffffff)
function object(value: unknown): OriginalCombatObjectId {
  scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as OriginalCombatObjectId
}
function distance(value: unknown): bigint {
  scalar(value)
  if (typeof value !== 'bigint' || value < -(1n << 63n) || value >= 1n << 63n) fail('native signed64 distance required')
  return value
}
function artField(value: OriginalFidgetArtInfo, key: keyof OriginalFidgetArtInfo): number {
  if (!value || typeof value !== 'object' || isProxy(value) || ![Object.prototype, null].includes(proto(value)))
    fail('native ART out buffer required')
  const d = own(value, key)
  if (!d || !Object.hasOwn(d, 'value')) fail('unavailable ART field: ' + key)
  return key === 'fps' ? word(d.value) : signed(d.value)
}
function guarded<T>(host: Pick<OriginalFidgetAnimationHost, 'guard'>, body: () => T): T {
  let invoked = false,
    result: T | undefined
  const returned = host.guard(() => {
    if (invoked) fail('native guard replay')
    invoked = true
    result = body()
    return result
  })
  scalar(returned)
  if (!invoked || returned !== result) fail('native guard did not return its synchronous body')
  return result as T
}
function nullSource(
  host: Pick<OriginalFidgetAnimationHost, 'assertion' | 'debugBreak'>,
  address: '0042CDF0' | '0042CF40' | '004298D0',
  line: number,
  role: 'object' | 'source',
): void {
  scalar(host.assertion(address, line, role))
  scalar(host.debugBreak())
}
/**42CA90 reads only the animation-active bit, never an actor or ART provider. */
export function needsOriginalFidgetAnimation(host: Pick<OriginalFidgetAnimationHost, 'guard' | 'slotFlags'>): 0 | 1 {
  return guarded(host, () => ((~word(host.slotFlags()) >>> 4) & 1) as 0 | 1)
}
/**42CDF0: only start close to the actual party anchor; -1 resets the CURRENT
 * ART frame. No attack weapon-speed adjustment or guessed idle delay applies. */
export function beginOriginalFidgetAnimation(host: OriginalFidgetBeginHost): 0 | 1 {
  return guarded(host, () => {
    const source = object(host.sourceId())
    if (source === null) {
      nullSource(host, '0042CDF0', 0x24c8, 'object')
      scalar(host.reportNullGoal())
      return 0
    }
    if (distance(host.distance(source, object(host.partyAnchor()))) >= 31n) return 0
    let aid = word(host.animationArgument())
    if (aid === 0xffffffff) aid = word(host.setArtFrame(word(host.intField(source, 1)), 0))
    if (word(host.intField(source, 0x14)) & 0x10000) return 0
    const type = signed(host.intField(source, 0x14f))
    if (type === 15 || type === 16) {
      scalar(host.critterAnimation(aid))
      if (word(host.intField(source, 0xda)) & 0x60) return 0
    }
    scalar(host.installAid(source, aid))
    const info = host.artInfo(aid)
    let interval: number
    if (artField(info, 'status') === 0) {
      const fps = artField(info, 'fps')
      if (fps === 0) fail('native ART division by zero')
      interval = Math.floor(1000 / fps)
    } else {
      scalar(host.reportArtFailure(aid))
      interval = 100
    }
    scalar(host.setFrameIntervalMs(interval))
    scalar(host.setSlotFlags(((word(host.slotFlags()) & 0xfffffff3) | 0x10) >>> 0))
    return 1
  })
}
/**42CF40: voice3 at frame1, action marker at actionFrame-1, then the actual
 * owner advances43F7F0. Final frame queries ART type and clears10 only. */
export function updateOriginalFidgetAnimation(host: OriginalFidgetUpdateHost): 0 | 1 {
  return guarded(host, () => {
    const source = object(host.sourceId())
    if (source === null) {
      nullSource(host, '0042CF40', 0x250a, 'object')
      scalar(host.reportNullGoal())
      return 0
    }
    if (word(host.intField(source, 0x14)) & 0x10000) return 0
    const type = signed(host.intField(source, 0x14f))
    if ((type === 15 || type === 16) && word(host.intField(source, 0xda)) & 0x60) return 0
    const aid = word(host.intField(source, 1)),
      info = host.artInfo(aid)
    if (artField(info, 'status') !== 0) {
      scalar(host.setSlotFlags((word(host.slotFlags()) & 0xffffffef) >>> 0))
      return 0
    }
    const frame = signed(host.artFrame(aid))
    if (frame === 1) scalar(host.playVoice(signed(host.voice(source, 3)), 1, source))
    if (frame !== ((artField(info, 'frameCount') - 1) | 0)) {
      if (frame === ((artField(info, 'actionFrame') - 1) | 0))
        scalar(host.setSlotFlags((word(host.slotFlags()) | 4) >>> 0))
      scalar(host.advanceArtFrame(source))
      return 1
    }
    scalar(host.artType(aid))
    scalar(host.setSlotFlags((word(host.slotFlags()) & 0xffffffef) >>> 0))
    return 0
  })
}
/**4298D0: combat takes precedence; otherwise flagDB.2 requires distance<30.
 * This differs deliberately from the begin callback's inclusive distance30. */
export function continueOriginalFidgetAnimation(host: OriginalFidgetContinuationHost): 0 | 1 {
  return guarded(host, () => {
    const source = object(host.sourceId())
    if (source === null) {
      nullSource(host, '004298D0', 0x1b06, 'source')
      return 0
    }
    if (signed(host.inCombatMode(source)) !== 0) return 1
    if ((word(host.intField(source, 0xdb)) & 2) === 0) return 0
    return distance(host.distance(source, object(host.partyAnchor()))) < 30n ? 1 : 0
  })
}
