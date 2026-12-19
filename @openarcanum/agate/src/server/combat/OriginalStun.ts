// SPDX-License-Identifier: GPL-3.0-or-later
/** Byte-backed4357B0/42DF40/42E070/426F60/42B250 arithmetic and call order.
 * These ports grant no actor, slot, CurrentAid, flag or scheduler authority.
 * The authoritative World must join its actual player animation owners before
 * admitting goal57. A numeric duration/result cannot stand in for that join. */
import { types } from 'node:util'

type Actor = string | null
interface Guard {
  guard<T>(body: () => T): T
}
export interface OriginalStunRequestHost extends Guard {
  active(actor: string): boolean
  interrupt(actor: string, priority: 4): number
  initialize(actor: string, goal: 57): number
  activateCombat(actor: string): void
  endTurn(actor: string): void
  constitution(actor: string): number
  setCycles(cycles: number): void
  register(): number
}
export interface OriginalStunAnimationHost extends Guard {
  assertion(): void
  debugBreak(): void
  currentAid(actor: string): number
  setAnimation(aid: number, animation: 23): number
  setFrame(aid: number, frame: 0): number
  setCurrentAid(actor: string, aid: number): void
  spellFlags(actor: string): number
  objectType(actor: string): number
  critterFlags(actor: string): number
  artAnimation(aid: number): number
  artFrame(aid: number): number
  /** One actual5030B0 lookup. Numeric DATA only; null is a real lookup failure. */
  clip(aid: number): Readonly<{ framesPerSecond: number; frameCount: number; actionFrame: number }> | null
  setFrameInterval(milliseconds: number): void
  slotFlags(): number
  setSlotFlags(flags: number): void
  failedClip(aid: number): void
  /** Original502700 query at the last frame; its return is discarded. */
  lastFrameQuery(aid: number): void
  incrementCurrentAid(actor: string): void
}
export interface OriginalStunCycleHost extends Guard {
  assertion(): void
  debugBreak(): void
  multiplayerFlags(): number
  turnBased(): boolean
  cycles(): number
  setCycles(value: number): void
  critterFlags(actor: string): number
  setCritterFlags(actor: string, value: number): void
}
export interface OriginalStunCleanupHost extends Guard {
  mapClearing(): boolean
  multiplayerFlags(): number
  assertion(): void
  debugBreak(): void
  slotFlags(): number
  objectType(actor: string): number
  currentAid(actor: string): number
  concealed(actor: string): boolean
  setIdleAnimation(aid: number, animation: 0 | 5): number
  setFrame(aid: number, frame: 0): number
  setCurrentAid(actor: string, aid: number): void
  resetScreenOffset(actor: string, x: 0, y: 0): void
  critterFlags(actor: string): number
  setCritterFlags(actor: string, value: number): void
  notifyRemote(actor: string, aid: number): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original stun: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_STUN' })
}
function actor(value: Actor): void {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048))
    fail('bounded original actor identity required')
}
function signed(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed32 result required')
  return value
}
function word(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('DWORD result required')
  return value >>> 0
}
function boolean(value: boolean): boolean {
  if (typeof value !== 'boolean') fail('synchronous boolean required')
  return value
}
function field(clip: object, key: string): number {
  if (types.isProxy(clip)) fail('passive clip DATA required')
  const d = Object.getOwnPropertyDescriptor(clip, key)
  if (!d || !Object.hasOwn(d, 'value')) fail('clip own DATA required')
  return word(d.value)
}
function stoppedByStatus(h: OriginalStunAnimationHost, id: string, aid?: number): boolean {
  if (word(h.spellFlags(id)) & 0x10000) return true
  const type = signed(h.objectType(id))
  if ((type === 15 || type === 16) && word(h.critterFlags(id)) & 0x40) {
    const animation = signed(h.artAnimation(aid === undefined ? word(h.currentAid(id)) : aid))
    return animation < 17 || animation > 19
  }
  return false
}
/**4357B0: active, priority4 interruption, initialization, combat/turn changes,
 * current CN, signed32 cycle arithmetic and actual registration, in that order. */
export function requestOriginalStun(h: OriginalStunRequestHost, id: Actor): 0 | 1 {
  return h.guard(() => {
    actor(id)
    if (id === null || !boolean(h.active(id)) || signed(h.interrupt(id, 4)) === 0 || signed(h.initialize(id, 57)) === 0)
      return 0
    h.activateCombat(id)
    h.endTurn(id)
    h.setCycles(Math.trunc(((20 - signed(h.constitution(id))) | 0) / 2) | 0)
    return signed(h.register()) === 0 ? 0 : 1
  })
}
/**42DF40: the FIRST AID write precedes Stoned/Paralyzed checks. A genuine
 * missing clip sets100ms and returns0 WITHOUT setting the running bit. */
export function beginOriginalStunAnimation(h: OriginalStunAnimationHost, id: Actor): 0 | 1 {
  return h.guard(() => {
    actor(id)
    if (id === null) {
      h.assertion()
      h.debugBreak()
      return 0
    }
    const aid = word(h.setFrame(word(h.setAnimation(word(h.currentAid(id)), 23)), 0))
    h.setCurrentAid(id, aid)
    if (stoppedByStatus(h, id, aid)) return 0
    h.setCurrentAid(id, aid)
    const clip = h.clip(aid)
    if (clip === null) {
      h.failedClip(aid)
      h.setFrameInterval(100)
      return 0
    }
    const fps = field(clip, 'framesPerSecond')
    if (fps === 0) fail('original frame interval DIV would fault')
    h.setFrameInterval(Math.trunc(1000 / fps))
    h.setSlotFlags((word(h.slotFlags()) | 0x10) >>> 0)
    return 1
  })
}
/**42E070: terminal frame clears running without incrementing. Action-frame
 * marking occurs only on a nonterminal frame, before43F7F0 advancement. */
export function updateOriginalStunAnimation(h: OriginalStunAnimationHost, id: Actor): 0 | 1 {
  return h.guard(() => {
    actor(id)
    if (id === null) {
      h.assertion()
      h.debugBreak()
      return 0
    }
    if (stoppedByStatus(h, id)) return 0
    const aid = word(h.currentAid(id)),
      clip = h.clip(aid)
    if (clip === null) {
      h.setSlotFlags((word(h.slotFlags()) & ~0x10) >>> 0)
      return 0
    }
    const frame = signed(h.artFrame(aid))
    if (frame === ((field(clip, 'frameCount') - 1) | 0)) {
      h.lastFrameQuery(aid)
      h.setSlotFlags((word(h.slotFlags()) & ~0x10) >>> 0)
      return 0
    }
    if (frame === ((field(clip, 'actionFrame') - 1) | 0)) h.setSlotFlags((word(h.slotFlags()) | 4) >>> 0)
    h.incrementCurrentAid(id)
    return 1
  })
}
/**426F60: duration counts completed animation cycles, never elapsed ms. */
export function finishOriginalStunCycle(h: OriginalStunCycleHost, id: Actor): 0 | 1 {
  return h.guard(() => {
    actor(id)
    if (id === null) {
      h.assertion()
      h.debugBreak()
      return 0
    }
    const network = word(h.multiplayerFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) return 0
    if (!boolean(h.turnBased())) h.setCycles((signed(h.cycles()) - 1) | 0)
    if (signed(h.cycles()) >= 1) return 0
    const flags = word(h.critterFlags(id))
    if (flags & 0x20) h.setCritterFlags(id, (flags & ~0x20) >>> 0)
    return 1
  })
}
/**42B250: preserve the repeated map-teardown/network queries and exact interruption
 * flag8000 gate. Standing AID/offset and stun-flag writes belong to the host. */
export function cleanupOriginalStunAnimation(h: OriginalStunCleanupHost, id: Actor): 0 | 1 {
  return h.guard(() => {
    actor(id)
    if (boolean(h.mapClearing())) return 1
    let network = word(h.multiplayerFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) return 1
    if (id === null) {
      h.assertion()
      h.debugBreak()
    }
    if (word(h.slotFlags()) & 0x8000 || boolean(h.mapClearing()) || id === null) return 0
    const type = signed(h.objectType(id))
    let aid = word(h.currentAid(id))
    if (type === 15 || type === 16) {
      const animation = boolean(h.concealed(id)) ? 5 : 0
      aid = word(h.setFrame(word(h.setIdleAnimation(aid, animation)), 0))
      h.setCurrentAid(id, aid)
      h.resetScreenOffset(id, 0, 0)
      network = word(h.multiplayerFlags())
      if ((network & 1) === 0 || (network & 2) !== 0) {
        const flags = word(h.critterFlags(id))
        if (flags & 0x20) h.setCritterFlags(id, (flags & ~0x20) >>> 0)
      }
    }
    network = word(h.multiplayerFlags())
    if ((network & 3) === 3) h.notifyRemote(id, aid)
    return 1
  })
}
/** Whole512-byte original table at005AC7D0. DATA only, not an actor grant. */
export const ORIGINAL_STUN_GOAL_TABLE = Object.freeze({
  id: 57 as const,
  header: Object.freeze([7, 1, 0, 1, 0, -1, -1, -1]),
  rows: Object.freeze(
    [
      [0x42ca90, 0, -1, -1, 2, 0, 3, 0],
      [0x42e070, 0, -1, -1, 7, 0, 0x10000000, -2],
      [0x426f10, 0, -1, -1, 4, 0, 0x4000003f, 0],
      [0x426e80, 0, -1, -1, 5, 0, 0x40000036, 0],
      [0x42df40, 0, 8, -1, 6, 0, 0x10000000, 0],
      [0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0],
      [0x426f60, 0, -1, -1, 5, 0, 0x90000000, 0],
      ...[...Array(7)].map(() => [0, 0, 0, 0, 0, 0, 0, 0]),
      [0x42b250, 0, -1, 1, 0, 0, 0, 0],
    ].map(row => Object.freeze(row)),
  ),
})
