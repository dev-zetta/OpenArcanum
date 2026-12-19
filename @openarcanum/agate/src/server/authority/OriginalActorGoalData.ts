// SPDX-License-Identifier: GPL-3.0-or-later
/** Original44D3B0 initialization DATA only. No slot, actor admission,
 * interruption, registration, object notification or scheduler permission. */
import { types } from 'node:util'
import type { OriginalActorGoalHandle } from './OriginalActorGoalSlots'
import { readOriginalAttackGoalState, type OriginalAttackGoalFrame } from './OriginalAttackGoalRun'
export interface OriginalInitializedActorGoalData {
  readonly nativeByteLength: 376
  readonly goalType: number
  readonly self: OriginalActorGoalHandle
  /** Only DWORDs actually written by44D3B0. Omitted stack words are unknown,
   * not zero. Never serialize this as a complete native 376-byte image. */
  readonly knownWords: Readonly<Record<number, number | undefined>>
}
const initialized = new WeakSet<object>()
const movementTargets = new WeakSet<object>()
function fail(detail: string): never {
  throw Object.assign(new Error('Original actor goal initialization: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_GOAL_DATA',
  })
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    fail('native DWORD required')
  return value
}
/** Private initialized DATA identity only; no actor or registration authority. */
export function readOriginalInitializedActorGoalData(
  data: OriginalInitializedActorGoalData,
): OriginalInitializedActorGoalData {
  if (!data || typeof data !== 'object' || !initialized.has(data)) fail('actual initialized goal DATA required')
  return data
}
export function initializeOriginalActorGoalData(
  self: OriginalActorGoalHandle,
  goalType: number,
): OriginalInitializedActorGoalData {
  if (
    self === null ||
    typeof self !== 'object' ||
    types.isProxy(self) ||
    (Object.getPrototypeOf(self) !== Object.prototype && Object.getPrototypeOf(self) !== null) ||
    Reflect.ownKeys(self).length !== 2
  )
    fail('own numeric actor handle required')
  const low = Object.getOwnPropertyDescriptor(self, 'low'),
    high = Object.getOwnPropertyDescriptor(self, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value')) fail('handle DATA required')
  const actor = Object.freeze({ low: word(low.value), high: word(high.value) })
  if (typeof goalType !== 'number' || !Number.isInteger(goalType) || goalType < 0 || goalType > 0x56)
    fail('native goal0..86 required')
  const known: Record<number, number> = Object.create(null)
  known[0] = goalType
  known[2] = actor.low
  known[3] = actor.high
  known[4] = 0
  for (const index of [0x10, 0x12, 0x14, 0x16, 0x18, 0x1a, 0x2a]) known[index] = 0xffffffff
  for (let index = 5; index <= 15; index++) known[index] = 0
  for (let index = 0x1c; index <= 0x28; index += 2) known[index] = 0
  const value = Object.freeze({
    nativeByteLength: 376 as const,
    goalType,
    self: actor,
    knownWords: Object.freeze(known),
  })
  initialized.add(value)
  return value
}

function handle(value: OriginalActorGoalHandle): OriginalActorGoalHandle {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== 2
  )
    fail('own numeric actor handle required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value')) fail('handle DATA required')
  return Object.freeze({ low: word(low.value), high: word(high.value) })
}
function patch(
  data: OriginalInitializedActorGoalData,
  words: Readonly<Record<number, number>>,
): OriginalInitializedActorGoalData {
  if (!initialized.has(data) || data.goalType !== 36) fail('actual initialized projectile goal36 DATA required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, ...words }) })
  initialized.add(value)
  return value
}
/**435870's local operand writes only. Handles and these DATA grant no actor,
 * notification, registration or scheduler permission; the Payload owns those. */
export function patchOriginalProjectileGoalOperands(
  data: OriginalInitializedActorGoalData,
  source: OriginalActorGoalHandle,
  target: OriginalActorGoalHandle,
  location: Readonly<{ low: number; high: number }>,
  missileAid: number,
): OriginalInitializedActorGoalData {
  const a = handle(source),
    b = handle(target),
    at = handle(location)
  return patch(data, {
    4: b.low,
    5: b.high,
    8: b.low,
    9: b.high,
    10: a.low,
    11: a.high,
    12: at.low,
    13: at.high,
    36: word(missileAid),
  })
}
export function patchOriginalProjectileGoalWeaponValue(
  data: OriginalInitializedActorGoalData,
  value: number,
): OriginalInitializedActorGoalData {
  return patch(data, { 38: word(value) })
}
/**4357B0's initialized frame+98 counter only. Registration/actor authority is
 * deliberately absent; the genuine World must supply current Constitution. */
export function patchOriginalStunGoalCycles(
  data: OriginalInitializedActorGoalData,
  cycles: number,
): OriginalInitializedActorGoalData {
  readOriginalInitializedActorGoalData(data)
  if (data.goalType !== 57 || !Number.isInteger(cycles) || cycles < -0x80000000 || cycles > 0x7fffffff)
    fail('actual initialized stun57 and signed32 cycles required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 38: cycles >>> 0 }) })
  initialized.add(value)
  return value
}

/**432D90 writes the newly allocated blood CURRENT_AID to goal0 DATA+48,
 * DWORD18 after44D4E0. This local DATA grants no object or scheduler authority. */
export function patchOriginalBloodGoalArt(
  data: OriginalInitializedActorGoalData,
  aid: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 0) fail('actual initialized blood goal0 DATA required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 18: word(aid) }) })
  initialized.add(value)
  return value
}
/**434DE0 writes GetUp's requested AID to initialized DATA+48. */
export function patchOriginalGetUpGoalArt(
  data: OriginalInitializedActorGoalData,
  aid: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 63) fail('actual initialized GetUp63 DATA required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 18: word(aid) }) })
  initialized.add(value)
  return value
}

/**435080 writes the death animation to initialized DATA+78, DWORD30.
 * Unknown stack words stay absent. This supplies no actor/registration grant. */
export function patchOriginalDeathGoalAnimation(
  data: OriginalInitializedActorGoalData,
  animation: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 31) fail('actual initialized death31 DATA required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 30: word(animation) }) })
  initialized.add(value)
  return value
}

/**434B00 writes its actual target to DWORD4/5 after44D500 returns. This is
 * still local initialized DATA, with every uninitialized word left absent. */
export function patchOriginalAttackGoalTarget(
  data: OriginalInitializedActorGoalData,
  target: OriginalActorGoalHandle,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 18) fail('actual initialized Attack18 DATA required')
  const selected = handle(target),
    value = Object.freeze({
      ...data,
      knownWords: Object.freeze({ ...data.knownWords, 4: selected.low, 5: selected.high }),
    })
  initialized.add(value)
  return value
}
/**434B00 writes the signed sound operand to native goal+0x98, DWORD38. */
export function patchOriginalAttackGoalSound(
  data: OriginalInitializedActorGoalData,
  sound: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 18) fail('actual initialized Attack18 DATA required')
  if (typeof sound !== 'number' || !Number.isInteger(sound) || sound < -0x80000000 || sound > 0x7fffffff)
    fail('signed sound operand required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 38: sound >>> 0 }) })
  initialized.add(value)
  return value
}
/**434980's target write follows the actual25 constructor/interruption. */
export function patchOriginalFleeGoalTarget(
  data: OriginalInitializedActorGoalData,
  target: OriginalActorGoalHandle,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 25) fail('actual initialized flee25 DATA required')
  const selected = handle(target),
    value = Object.freeze({
      ...data,
      knownWords: Object.freeze({ ...data.knownWords, 4: selected.low, 5: selected.high }),
    })
  initialized.add(value)
  return value
}
/** The authoritative UseObject request supplies selector1 in initialized38
 * DATA. This is an engine request boundary, not a claimed retail UI caller. */
export function patchOriginalUseObjectGoalTarget(
  data: OriginalInitializedActorGoalData,
  target: OriginalActorGoalHandle,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 38) fail('actual initialized UseObject38 DATA required')
  const selected = handle(target),
    value = Object.freeze({
      ...data,
      knownWords: Object.freeze({ ...data.knownWords, 4: selected.low, 5: selected.high }),
    })
  initialized.add(value)
  return value
}

/**433440 stores the requested direction at DATA+78 after44D4E0. */
export function patchOriginalTurnGoalDirection(
  data: OriginalInitializedActorGoalData,
  direction: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 53) fail('actual initialized turn53 DATA required')
  if (!Number.isInteger(direction) || direction < 0 || direction > 7) fail('turn direction0..7 required')
  const value = Object.freeze({ ...data, knownWords: Object.freeze({ ...data.knownWords, 30: direction }) })
  initialized.add(value)
  return value
}

/**4341C0/433C80 supply the LOCATION after construction. Walk7 additionally
 * writes its signed frame40 operand; Run4 preserves the initialized sentinel.
 * These are initialized bytes only, not a movement or registration grant. */
export function patchOriginalMovementGoalRequest(
  data: OriginalInitializedActorGoalData,
  location: OriginalActorGoalHandle,
  value?: number,
): OriginalInitializedActorGoalData {
  const current = readOriginalInitializedActorGoalData(data),
    to = handle(location)
  if (current.goalType !== 4 && current.goalType !== 7) fail('actual initialized movement4/7 DATA required')
  if (
    current.goalType === 7
      ? typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff
      : value !== undefined
  )
    fail('Walk7 signed frame40 or untouched Run4 operand required')
  const words = {
    ...current.knownWords,
    12: to.low,
    13: to.high,
    ...(current.goalType === 7 ? { 16: value! >>> 0 } : {}),
  }
  const patched = Object.freeze({ ...current, knownWords: Object.freeze(words) })
  initialized.add(patched)
  movementTargets.add(patched)
  return patched
}

/**4352C0 writes target+10, item+20, skill+68 and adjustment+90 after
 *44D4E0 succeeds. Other initialized values and unknown padding stay intact. */
export function patchOriginalItemUseGoalOperands(
  data: OriginalInitializedActorGoalData,
  item: OriginalActorGoalHandle,
  target: OriginalActorGoalHandle,
  skill: number,
  adjustment: number,
): OriginalInitializedActorGoalData {
  if (readOriginalInitializedActorGoalData(data).goalType !== 40) fail('actual initialized item-use40 DATA required')
  const tool = handle(item),
    selected = handle(target)
  if (
    ![skill, adjustment].every(v => typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff)
  )
    fail('signed item-use operands required')
  //4352C0 writes target+10 and item+20. The independent+18 operand is
  //the movement blocker, not the tool later read by428E10.
  const value = Object.freeze({
    ...data,
    knownWords: Object.freeze({
      ...data.knownWords,
      4: selected.low,
      5: selected.high,
      8: tool.low,
      9: tool.high,
      26: skill >>> 0,
      36: adjustment >>> 0,
    }),
  })
  initialized.add(value)
  return value
}

/**4246E0's40-DWORD copy from current frame+10 into initialized DATA+10,
 * followed by its48 artwork and28 parent writes. This is numeric DATA only:
 * Reference recovery, slot allocation and Source writers remain host-owned. */
export function initializeOriginalPortalGoalFromFrame(
  self: OriginalActorGoalHandle,
  goal: 70 | 71,
  source: OriginalAttackGoalFrame,
  currentAid: number,
): OriginalInitializedActorGoalData {
  if (goal !== 70 && goal !== 71) fail('Portal opening70 or closing71 required')
  // The ordinary state reader refuses getters, proxies and unbounded records
  // before the copy reads any operand from the supplied frame.
  const frame = readOriginalAttackGoalState({
    profile: 'original-attack-goals-v1',
    actorId: 'numeric-portal-copy',
    active: true,
    flags: 1,
    currentState: 0,
    frames: [source],
    frameIntervalMs: 0,
    dueNative: 0,
    process: null,
  }).frames[0]!
  if (!frame.nativeWords) fail('actual initialized current-frame DATA required')
  const before = initializeOriginalActorGoalData(self, goal),
    known: Record<number, number | undefined> = { ...before.knownWords }
  // Every byte in the original range is copied. Delete initialized target
  // values too when their corresponding source word is unknown.
  for (let index = 4; index < 44; index++) {
    if (Object.hasOwn(frame.nativeWords, index)) known[index] = word(frame.nativeWords[index])
    else delete known[index]
  }
  const signedWord = (value: number) => {
      if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('native operand word required')
      return value >>> 0
    },
    pair = (index: number, value: OriginalActorGoalHandle | null) => {
      known[index] = value?.low ?? 0
      known[index + 1] = value?.high ?? 0
    }
  pair(4, frame.target)
  pair(6, frame.block)
  pair(8, frame.scratch)
  pair(10, frame.parent)
  if (frame.targetTile) pair(12, frame.targetTile)
  known[16] = signedWord(frame.rangeData)
  known[20] = signedWord(frame.previousWord)
  if (frame.turnDirection !== undefined) known[30] = word(frame.turnDirection)
  known[34] = signedWord(frame.hitLocation)
  known[36] = signedWord(frame.word)
  known[38] = signedWord(frame.soundId)
  known[18] = word(currentAid)
  pair(10, frame.self)
  const value = Object.freeze({ ...before, knownWords: Object.freeze(known) })
  initialized.add(value)
  return value
}

/** Semantic frame fields actually initialized by44D3B0, before44D730 copies
 * its record into the slot. Native frame90 is ZERO; frame50/frame40 are -1.
 * This projection grants neither a Source actor nor a registration capability. */
export function createOriginalAttackRequestFrame(data: OriginalInitializedActorGoalData): OriginalAttackGoalFrame {
  const current = readOriginalInitializedActorGoalData(data)
  if (
    current.goalType !== 2 &&
    current.goalType !== 4 &&
    current.goalType !== 7 &&
    current.goalType !== 18 &&
    current.goalType !== 25 &&
    current.goalType !== 38 &&
    current.goalType !== 40 &&
    current.goalType !== 53 &&
    current.goalType !== 62 &&
    current.goalType !== 63 &&
    current.goalType !== 70 &&
    current.goalType !== 71
  )
    fail(
      'initialized idle2, movement4/7, Attack18, flee25, Use38, item-use40, turn53, knockdown62/GetUp63 or Portal70/71 DATA required',
    )
  const pair = (index: number) =>
      Object.freeze({ low: word(current.knownWords[index]), high: word(current.knownWords[index + 1]) }),
    optional = (index: number) => {
      const value = pair(index)
      return value.low === 0 && value.high === 0 ? null : value
    }
  const nativeWords: Record<number, number> = Object.create(null)
  for (let index = 4; index < 44; index++)
    if (Object.hasOwn(current.knownWords, index)) nativeWords[index] = word(current.knownWords[index])
  return {
    goal: current.goalType,
    self: pair(2),
    target: pair(4),
    block: optional(6),
    scratch: optional(8),
    parent: optional(10),
    nativeWords: Object.freeze(nativeWords),
    word: word(current.knownWords[0x24]),
    previousWord: word(current.knownWords[0x14]) | 0,
    rangeData: word(current.knownWords[0x10]) | 0,
    hitLocation: word(current.knownWords[0x22]) | 0,
    soundId: word(current.knownWords[0x26]) | 0,
    ...(current.goalType === 2 || current.goalType === 63 || current.goalType === 70 || current.goalType === 71
      ? { animationAid: word(current.knownWords[0x12]) }
      : {}),
    ...(current.goalType === 70 || current.goalType === 71
      ? { targetTile: pair(12), turnDirection: word(current.knownWords[30]) }
      : movementTargets.has(current)
        ? { targetTile: pair(12) }
        : {}),
    ...(current.goalType === 53 ? { turnDirection: word(current.knownWords[30]) } : {}),
  }
}
