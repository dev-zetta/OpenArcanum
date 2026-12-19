// SPDX-License-Identifier: GPL-3.0-or-later
/** Byte-backed435A90/42E4B0/42E460/42E590/42CC80 and knockdown worn hooks.
 * Numeric kernels only: the caller must own the actual actor, selected event,
 * worn effects, CurrentAid, physical pose and common scheduler allocation. */
import { types } from 'node:util'

type Actor = string | null
interface Guard {
  guard<T>(body: () => T): T
}
export interface OriginalKnockdownRequestHost extends Guard {
  currentAid(actor: string): number
  artAnimation(aid: number): number
  dead(actor: string): boolean
  interrupt(actor: string, priority: 5): number
  /** Whole44D4E0, including initialization and its separate constructor
   * arbitration. The earlier priority5 request is not that arbitration. */
  initialize(actor: string, goal: 62): number
  register(): number
}
export interface OriginalGetUpRequestHost extends Guard {
  canStart(actor: string, cost: 0): number //4348E0
  currentAid(actor: string): number
  artAnimation(aid: number): number
  initialize(actor: string, goal: 63): number //full44D4E0
  withAnimation(aid: number, animation: 8): number //503E50
  setAnimationOperand(aid: number): void //initialized DATA+48
  register(): number //44D520
}
export interface OriginalKnockdownWornHost extends Guard {
  objectType(actor: string): number
  worn(actor: string, slot: number): Actor
  itemEffect(item: string, wearer: string, other: Actor, mask: 0x8000000 | 0x80000): void
}
export interface OriginalKnockdownAnimationHost extends Guard {
  assertion(line: 0x2939 | 0x2926 | 0x2959 | 0x2979 | 0x2481): void
  debugBreak(): void
  nullAnimationWarning(): void
  currentAid(actor: string): number
  setAnimation(aid: number, animation: 7 | 8): number
  setFrame(aid: number, frame: 0): number
  setCurrentAid(actor: string, aid: number): void
  setFrameAid(aid: number): void
  clip(aid: number): Readonly<{ framesPerSecond: number; frameCount: number; actionFrame: number }> | null
  failedClip(aid: number, animation: 7 | 8): void
  setFrameInterval(milliseconds: number): void
  slotFlags(): number
  setSlotFlags(flags: number): void
  canAct(actor: string): boolean
  unconscious(actor: string): boolean
  turnBased(): boolean
  activeTurnActor(): Actor
  debitAction(actor: string, cost: 5): number
  spellFlags(actor: string): number
  objectType(actor: string): number
  critterFlags(actor: string): number
  critterFlags2(actor: string): number
  artAnimation(aid: number): number
  artFrame(aid: number): number
  lastFrameQuery(aid: number): void
  incrementCurrentAid(actor: string): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original knockdown: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_KNOCKDOWN' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 result required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'DWORD result required',
  )
  return value >>> 0
}
function actor(value: unknown): asserts value is Actor {
  check(
    value === null || (typeof value === 'string' && value.length > 0 && value.length <= 2048),
    'bounded actor identity required',
  )
}
function boolean(value: unknown): boolean {
  check(typeof value === 'boolean', 'synchronous boolean required')
  return value
}
function call(host: object, key: string, args: unknown[] = []): any {
  check(host && typeof host === 'object' && !types.isProxy(host), 'ordinary native host required')
  const d = Object.getOwnPropertyDescriptor(host, key)
  check(
    d &&
      Object.hasOwn(d, 'value') &&
      typeof d.value === 'function' &&
      !types.isProxy(d.value) &&
      !types.isAsyncFunction(d.value),
    'reached synchronous own native port required: ' + key,
  )
  const value = Reflect.apply(d.value, host, args)
  check(!types.isPromise(value), 'synchronous native result required: ' + key)
  return value
}
function write(host: object, key: string, args: unknown[] = []): void {
  check(call(host, key, args) === undefined, 'void native result required: ' + key)
}
function guarded<T>(host: object, body: () => T): T {
  let entered = false,
    finished = false,
    expected: T | undefined
  const result = call(host, 'guard', [
    () => {
      check(!entered, 'native guard replay')
      entered = true
      const value = body()
      expected = value
      finished = true
      return value
    },
  ])
  check(entered && finished, 'native guard must execute synchronously')
  check(result === expected, 'native guard changed its result')
  return result
}
function clipField(clip: unknown, key: string): number {
  check(clip && typeof clip === 'object' && !types.isProxy(clip), 'actual immutable clip DATA required')
  const d = Object.getOwnPropertyDescriptor(clip, key)
  check(d && Object.hasOwn(d, 'value'), 'own clip DATA required')
  return word(d.value)
}
function interval(host: object, clip: unknown): void {
  const fps = clipField(clip, 'framesPerSecond')
  check(fps !== 0, 'original frame interval DIV would fault')
  write(host, 'setFrameInterval', [Math.trunc(1000 / fps)])
}
/**435A90: an already prone or dead actor returns before any interruption. */
export function requestOriginalKnockdown(host: OriginalKnockdownRequestHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) return 0
    if (
      signed(call(host, 'artAnimation', [word(call(host, 'currentAid', [id]))])) === 7 ||
      boolean(call(host, 'dead', [id]))
    )
      return 0
    if (signed(call(host, 'interrupt', [id, 5])) === 0 || signed(call(host, 'initialize', [id, 62])) === 0) return 0
    return signed(call(host, 'register')) === 0 ? 0 : 1
  })
}
/**434DE0, reached by45E610 only after FT changes from below1 to positive.
 * The existing word must still be FallDown7; this is a new63 constructor,
 * not a retained62 loop or a forced standing-word assignment. */
export function requestOriginalGetUp(host: OriginalGetUpRequestHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null || signed(call(host, 'canStart', [id, 0])) === 0) return 0
    const aid = word(call(host, 'currentAid', [id]))
    if (signed(call(host, 'artAnimation', [aid])) !== 7 || signed(call(host, 'initialize', [id, 63])) === 0) return 0
    write(host, 'setAnimationOperand', [word(call(host, 'withAnimation', [aid, 8]))])
    return signed(call(host, 'register')) === 0 ? 0 : 1
  })
}
/**4CBBF0 then4CBE00. Even a self-hit performs two distinct ordered scans.
 * Mutating an earlier item may change later queries; never cache worn slots. */
export function runOriginalKnockdownWornHooks(host: OriginalKnockdownWornHost, attacker: Actor, victim: Actor): void {
  guarded(host, () => {
    actor(attacker)
    actor(victim)
    for (const [wearer, other, mask] of [
      [victim, attacker, 0x8000000],
      [attacker, victim, 0x80000],
    ] as const) {
      if (wearer === null) continue
      const type = signed(call(host, 'objectType', [wearer]))
      if (type !== 15 && type !== 16) continue
      for (let slot = 1000; slot <= 1008; slot++) {
        const item = call(host, 'worn', [wearer, slot])
        actor(item)
        if (item !== null) write(host, 'itemEffect', [item, wearer, other, mask])
      }
    }
  })
}
/**42E4B0 writes current/frame AID before looking up the clip. A missing clip
 * still sets100ms, sets running and succeeds; do not copy Stun's false branch. */
export function beginOriginalKnockdownAnimation(host: OriginalKnockdownAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      write(host, 'assertion', [0x2939])
      write(host, 'debugBreak')
      return 0
    }
    const aid = word(
      call(host, 'setFrame', [word(call(host, 'setAnimation', [word(call(host, 'currentAid', [id])), 7])), 0]),
    )
    write(host, 'setCurrentAid', [id, aid])
    write(host, 'setFrameAid', [aid])
    const clip = call(host, 'clip', [aid])
    if (clip === null) {
      write(host, 'failedClip', [aid, 7])
      write(host, 'setFrameInterval', [100])
    } else interval(host, clip)
    write(host, 'setSlotFlags', [(word(call(host, 'slotFlags')) | 0x10) >>> 0])
    return 1
  })
}
/**42E460 checks unconsciousness, not death or current AID. */
export function originalKnockdownConscious(host: OriginalKnockdownAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      write(host, 'assertion', [0x2926])
      write(host, 'debugBreak')
      return 0
    }
    return boolean(call(host, 'unconscious', [id])) ? 0 : 1
  })
}
/**42E590: can-act, turn actor and AP5 gates are lazy. Clip lookup precedes
 * the AID writes, and the missing-clip assertion resumes the native branch. */
export function beginOriginalGetUpAnimation(host: OriginalKnockdownAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      write(host, 'assertion', [0x2959])
      write(host, 'debugBreak')
      return 0
    }
    if (!boolean(call(host, 'canAct', [id]))) return 0
    if (boolean(call(host, 'turnBased'))) {
      const active = call(host, 'activeTurnActor')
      actor(active)
      if (active !== id || signed(call(host, 'debitAction', [id, 5])) === 0) return 0
    }
    const aid = word(
      call(host, 'setFrame', [word(call(host, 'setAnimation', [word(call(host, 'currentAid', [id])), 8])), 0]),
    )
    const clip = call(host, 'clip', [aid])
    if (clip === null) {
      write(host, 'failedClip', [aid, 8])
      write(host, 'setFrameInterval', [100])
      write(host, 'assertion', [0x2979])
      write(host, 'debugBreak')
    } else interval(host, clip)
    write(host, 'setCurrentAid', [id, aid])
    write(host, 'setFrameAid', [aid])
    write(host, 'setSlotFlags', [(word(call(host, 'slotFlags')) | 0x10) >>> 0])
    return 1
  })
}
/**42CC80, shared ordinary animation update. Running clears only at the
 * missing/last frame branches, not at the earlier status gates. */
export function updateOriginalKnockdownAnimation(host: OriginalKnockdownAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      write(host, 'assertion', [0x2481])
      write(host, 'debugBreak')
      write(host, 'nullAnimationWarning')
      return 0
    }
    if (word(call(host, 'spellFlags', [id])) & 0x10000) return 0
    const type = signed(call(host, 'objectType', [id]))
    if (type === 15 || type === 16) {
      const animation = signed(call(host, 'artAnimation', [word(call(host, 'currentAid', [id]))])),
        flags = word(call(host, 'critterFlags', [id]))
      if ((flags & 0x60) !== 0 && (animation < 17 || animation > 19) && animation !== 7 && animation !== 11) return 0
      if (animation === 14 && (word(call(host, 'critterFlags2', [id])) & 4) !== 0) return 1
    }
    const aid = word(call(host, 'currentAid', [id])),
      clip = call(host, 'clip', [aid])
    if (clip === null) {
      write(host, 'setSlotFlags', [(word(call(host, 'slotFlags')) & ~0x10) >>> 0])
      return 0
    }
    const frame = signed(call(host, 'artFrame', [aid]))
    if (frame === ((clipField(clip, 'frameCount') - 1) | 0)) {
      write(host, 'lastFrameQuery', [aid])
      write(host, 'setSlotFlags', [(word(call(host, 'slotFlags')) & ~0x10) >>> 0])
      return 0
    }
    if (frame === ((clipField(clip, 'actionFrame') - 1) | 0))
      write(host, 'setSlotFlags', [(word(call(host, 'slotFlags')) | 4) >>> 0])
    write(host, 'incrementCurrentAid', [id])
    return 1
  })
}
