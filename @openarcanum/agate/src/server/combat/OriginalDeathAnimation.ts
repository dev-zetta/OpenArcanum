// SPDX-License-Identifier: GPL-3.0-or-later
/** Original goal31 callbacks. Actor, CurrentAid, blood births, flags and
 * destruction remain capabilities of the actual authoritative transaction. */
import { types } from 'node:util'

type Actor = string | null
interface Guard {
  guard<T>(body: () => T): T
}
interface Assertions {
  assertion(reason: 'null-actor' | 'non-critter' | 'forced-art-missing'): void
  debugBreak(): void
}
export interface OriginalDeathArtHost extends Guard, Assertions {
  requestedAnimation(): number // current frame+78
  controlledPc(): Actor // 40DA50
  pcFlags(pc: Actor): number // fieldFD, read even though its result is ignored
  forceNormalDeath(): number // fresh005DE6A4
  leaveCombatMode(actor: string): void // full4B3F20
  currentAid(actor: string): number
  setAnimation(aid: number, animation: number): number
  setFrame(aid: number, frame: number): number
  /**502220 returns ZERO when the ART exists. This is not5030B0's clip read. */
  artMissing(aid: number): number
  missingDeathArt(requestedAnimation: number): void
  failedSelection(): void
  setCurrentAid(actor: string, aid: number): void
  setFrameAid(aid: number): void // current frame+48
}
export interface OriginalDeathAnimationHost extends Guard, Assertions {
  nullGoalWarning(): void
  objectType(actor: string): number
  currentAid(actor: string): number
  artAnimation(aid: number): number
  artFrame(aid: number): number
  operandAid(): number // recovered native slot+D08, FFFFFFFF sentinel
  setFrame(aid: number, frame: number): number
  actorSound(actor: string, selector: 1 | 2): number
  playSound(sound: number, volume: 1, actor: string): number
  setCurrentAid(actor: string, aid: number): void
  clip(aid: number): Readonly<{ framesPerSecond: number; frameCount: number; actionFrame: number }> | null
  failedClip(aid: number): void
  setFrameInterval(milliseconds: number): void
  slotFlags(): number
  setSlotFlags(flags: number): void
  lastFrameQuery(aid: number): void
  incrementCurrentAid(actor: string): void
}
export interface OriginalDeathEffectsHost extends Guard, Assertions {
  location(actor: string): Readonly<{ low: number; high: number }>
  terrainBlocked(location: Readonly<{ low: number; high: number }>, ignoreOrdinaryTerrain: 0): number // full4D7110
  applyBloodEffect(actor: string): void // full432D90, including actual birth/goal0/timer24
}
export interface OriginalDeathFinishHost extends Guard, Assertions {
  slotFlags(): number
  isDead(actor: string): number
  applyObjectFlags(actor: string, mask: 0x404): void
  multiplayerFlags(): number
  isControlledPc(actor: string): number
  notifyLocalPcDeath(): void // full460520
  triggerVictimWornDeathEffects(killer: null, victim: string): void // full4CBC60
}
export interface OriginalDeathCleanupHost extends Guard, Assertions {
  slotFlags(): number
  mapClearing(): number
  currentAid(actor: Actor): number
  clip(aid: number): Readonly<{ frameCount: number }> | null
  artFrame(aid: number): number
  setFrame(aid: number, frame: number): number
  setCurrentAid(actor: Actor, aid: number): void
  location(actor: Actor): Readonly<{ low: number; high: number }>
  terrainBlocked(location: Readonly<{ low: number; high: number }>, ignoreOrdinaryTerrain: 0): number
  destroyActor(actor: Actor): void // full43CCA0, including Destroy2 veto
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original death animation: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_DEATH_ANIMATION',
  })
}
function sync<T>(value: T): T {
  if (value && (typeof value === 'object' || typeof value === 'function') && types.isProxy(value))
    fail('passive native result required')
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('native operations must finish synchronously')
  }
  return value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD result required')
  return value >>> 0
}
function actor(id: Actor): void {
  if (id !== null && (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id)))
    fail('bounded actor identity required')
}
function field(data: object, key: string): number {
  if (!data || typeof data !== 'object' || types.isProxy(data)) fail('passive native DATA required')
  const d = Object.getOwnPropertyDescriptor(data, key)
  if (!d || !Object.hasOwn(d, 'value')) fail('native own DATA required')
  return word(d.value)
}
function location(data: Readonly<{ low: number; high: number }>): Readonly<{ low: number; high: number }> {
  return Object.freeze({ low: field(data, 'low'), high: field(data, 'high') })
}
function guarded<T>(host: Guard, body: () => T): T {
  let entered = false,
    finished = false
  const result = sync(
    host.guard(() => {
      if (entered) fail('transaction guard replay')
      entered = true
      const result = body()
      finished = true
      return result
    }),
  )
  if (!entered || !finished) fail('actual synchronous transaction guard required')
  return result
}
function assertion(host: Assertions, reason: Parameters<Assertions['assertion']>[0]): void {
  sync(host.assertion(reason))
  sync(host.debugBreak())
}

/**42BC10. The repeated override and existence reads are intentional. A forced
 * missing ART asserts and returns without the ordinary failed-selection log. */
export function selectOriginalDeathArt(host: OriginalDeathArtHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      assertion(host, 'null-actor')
      sync(host.failedSelection())
      return 0
    }
    let animation = word(host.requestedAnimation()) | 0
    const pc = sync(host.controlledPc())
    actor(pc)
    word(host.pcFlags(pc))
    if (word(host.forceNormalDeath()) !== 0) animation = 7
    sync(host.leaveCombatMode(id))
    let aid = word(host.setFrame(word(host.setAnimation(word(host.currentAid(id)), animation)), 0))
    if (signed(host.artMissing(aid)) !== 0) {
      if (word(host.forceNormalDeath()) !== 0) {
        assertion(host, 'forced-art-missing')
        return 0
      }
      aid = word(host.setAnimation(aid, 18))
      sync(host.missingDeathArt(animation))
    }
    if (signed(host.artMissing(aid)) !== 0) {
      sync(host.failedSelection())
      return 0
    }
    sync(host.setCurrentAid(id, aid))
    sync(host.setFrameAid(aid))
    return 1
  })
}
/**42D570: an already advanced death does not restart. A genuine missing clip
 * uses100ms and STILL sets running16/returns1. Sound precedes the AID write. */
export function beginOriginalDeathAnimation(host: OriginalDeathAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      assertion(host, 'null-actor')
      sync(host.nullGoalWarning())
      return 0
    }
    const type = signed(host.objectType(id))
    if (type !== 15 && type !== 16) {
      assertion(host, 'non-critter')
      return 0
    }
    const current = word(host.currentAid(id)),
      animation = signed(host.artAnimation(current))
    if ((animation === 7 || (animation >= 17 && animation <= 19)) && signed(host.artFrame(current)) > 0) return 0
    let aid = word(host.operandAid())
    if (aid === 0xffffffff) aid = word(host.setFrame(word(host.currentAid(id)), 0))
    const selector = signed(host.artAnimation(aid)) === 7 ? 1 : 2
    const sound = word(host.actorSound(id, selector))
    signed(host.playSound(sound, 1, id))
    sync(host.setCurrentAid(id, aid))
    const clip = sync(host.clip(aid))
    if (clip === null) {
      sync(host.failedClip(aid))
      sync(host.setFrameInterval(100))
    } else {
      const fps = field(clip, 'framesPerSecond')
      if (fps === 0) fail('native frame interval DIV would fault')
      sync(host.setFrameInterval(Math.trunc(1000 / fps)))
    }
    sync(host.setSlotFlags((word(host.slotFlags()) | 0x10) >>> 0))
    return 1
  })
}
/**42D6F0 has no Stoned/Paralyzed gate. Terminal frame clears running without
 * advancement; a nonterminal action frame marks4 before43F7F0. */
export function updateOriginalDeathAnimation(host: OriginalDeathAnimationHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      assertion(host, 'null-actor')
      sync(host.nullGoalWarning())
      return 0
    }
    const aid = word(host.currentAid(id)),
      clip = sync(host.clip(aid))
    if (clip === null) {
      sync(host.setSlotFlags((word(host.slotFlags()) & ~0x10) >>> 0))
      return 0
    }
    const frame = signed(host.artFrame(aid))
    if (frame === ((field(clip, 'frameCount') - 1) | 0)) {
      sync(host.lastFrameQuery(aid))
      sync(host.setSlotFlags((word(host.slotFlags()) & ~0x10) >>> 0))
      return 0
    }
    if (frame === ((field(clip, 'actionFrame') - 1) | 0)) sync(host.setSlotFlags((word(host.slotFlags()) | 4) >>> 0))
    sync(host.incrementCurrentAid(id))
    return 1
  })
}
/**42FED0: full blood birth is called only on a terrain-admitted tile. */
export function applyOriginalDeathEffects(host: OriginalDeathEffectsHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      assertion(host, 'null-actor')
      return 0
    }
    if (signed(host.terrainBlocked(location(sync(host.location(id))), 0)) === 0) sync(host.applyBloodEffect(id))
    return 1
  })
}
/**42FF40: slot200 bypasses this whole tail; otherwise dead actors gain404.
 * Only the offline controlled-PC path invokes460520. NULL killer is exact. */
export function finishOriginalDeathAnimation(host: OriginalDeathFinishHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) {
      assertion(host, 'null-actor')
      return 0
    }
    if ((word(host.slotFlags()) & 0x200) === 0 && signed(host.isDead(id)) !== 0) {
      sync(host.applyObjectFlags(id, 0x404))
      if ((word(host.multiplayerFlags()) & 1) === 0 && signed(host.isControlledPc(id)) !== 0)
        sync(host.notifyLocalPcDeath())
      sync(host.triggerVictimWornDeathEffects(null, id))
    }
    return 1
  })
}
/**42FFE0: interrupted8000 or map clearing skips clip access. A present clip
 * lands on its terminal frame, then blocked terrain requests full destruction.
 * The native null assertion itself does not return; later host reads retain
 * that NULL operand rather than substituting the controlled PC. */
export function cleanupOriginalDeathAnimation(host: OriginalDeathCleanupHost, id: Actor): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) assertion(host, 'null-actor')
    if ((word(host.slotFlags()) & 0x8000) !== 0 || signed(host.mapClearing()) !== 0) return 0
    let aid = word(host.currentAid(id))
    const clip = sync(host.clip(aid))
    if (clip === null) return 0
    const last = (field(clip, 'frameCount') - 1) | 0
    if (signed(host.artFrame(aid)) !== last) {
      aid = word(host.setFrame(aid, last))
      sync(host.setCurrentAid(id, aid))
    }
    if (signed(host.terrainBlocked(location(sync(host.location(id))), 0)) !== 0) sync(host.destroyActor(id))
    return 1
  })
}
/** Actual pointer005B044C ->005A93D0, complete512-byte goal31 table. DATA only. */
export const ORIGINAL_DEATH_GOAL_TABLE = Object.freeze({
  id: 31 as const,
  header: Object.freeze([9, 5, 0, 1, 0, -1, -1, -1]),
  rows: Object.freeze(
    [
      [0x42ca90, 0, -1, -1, 2, 0, 3, 0],
      [0x42d6f0, 0, -1, -1, 7, 0, 0x10000000, -2],
      [0x426f10, 0, -1, -1, 4, 0, 7, 0],
      [0x426e80, 0, -1, -1, 5, 0, 5, 0],
      [0x42bc10, 0, -1, -1, 7, 0, 6, 0],
      [0x42d570, 0, 8, -1, 7, 0, 0x10000000, 0],
      [0x42fed0, 0, -1, -1, 8, 0, 9, 0],
      [0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0],
      [0x42ff40, 0, -1, -1, 0x90000000, 0, 0x90000000, 0],
      ...[...Array(5)].map(() => [0, 0, 0, 0, 0, 0, 0, 0]),
      [0x42ffe0, 0, -1, 1, 0, 0, 0, 0],
    ].map(row => Object.freeze(row)),
  ),
})
