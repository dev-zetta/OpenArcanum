// SPDX-License-Identifier: GPL-3.0-or-later
/** Literal4305D0 and43F7F0 control. Ports own Source, maintained placement,
 * artwork, render state, camera, hooks and transactions; this grants none. */
import { types } from 'node:util'
import { originalAttackStandingWord } from './OriginalAttackCleanup'
import { originalLocomotionReachedCenter, type OriginalDirection } from '../../shared/ai/OriginalLocomotion'
export interface OriginalMoveUpdatePoint {
  readonly low: number
  readonly high: number
}
export interface OriginalMoveUpdateOffset {
  readonly x: number
  readonly y: number
}
export interface OriginalAttackMoveUpdateHost<Trap extends object, Query extends object> {
  guard<T>(body: () => T): T
  actorPresent(): boolean
  assertionFailed(line: 0x2fec | 0x3042, expression: string): void
  abortMissingFloatingGoal(code: 1): never
  isPc(): number //40D9F0, including the otherwise unused initial call
  slotFlags(): number
  setSlotFlags(flags: number): void
  location(): OriginalMoveUpdatePoint
  currentAid(): number
  animation(aid: number): number
  pathByte(index: number): number
  pathIndex(): number
  pathCount(): number
  setPathIndex(index: number): void
  pathFlags(): number
  setPathFlags(flags: number): void
  pathFrom(): OriginalMoveUpdatePoint | null
  legacyNetworkFlags(): number
  distance(from: OriginalMoveUpdatePoint, to: OriginalMoveUpdatePoint): bigint //4B96F0
  logDesyncDistance(distance: bigint, at: OriginalMoveUpdatePoint): void
  logDesyncPath(index: number, from: OriginalMoveUpdatePoint): void
  pathLocationAt(index: number): OriginalMoveUpdatePoint //437C50 and packed output
  logDesyncInterrupt(at: OriginalMoveUpdatePoint): void
  concealed(): number
  setAnimation(aid: number, animation: number): number
  setFrame(aid: number, frame: 0): number
  setDirection(aid: number, direction: number): number
  setCurrentAid(aid: number): void //43EB30, distinct from43F7F0's direct store
  teleport(at: OriginalMoveUpdatePoint): void //4EDF20(...,0,0,0)
  interrupt(priority: 2 | 6): void
  selectMove(aid: number, run: true): number //42EDC0; its effort result is discarded here
  actorSpellFlags(): number
  floatingGoalHeight(): number | null //44E5F0 goal44, then its frame+78
  setVerticalOffset(value: number): void //005DE6E4, actual presentation owner
  advanceArtFrame(): void //complete43F7F0 owner, not an AID increment shortcut
  offsetX(): number
  offsetY(): number
  invisible(): number //45F730
  clipFramesPerSecond(aid: number): number | null //5030B0 success/failure, reached even before frame3/8
  artFrame(aid: number): number
  footstepSound(kind: 7): number //4F0ED0
  playFootstep(sound: number, mode: 1): void //41B930
  reachedCenter(direction: number, offset: OriginalMoveUpdateOffset): number //42EF60
  extraTarget(): OriginalMoveUpdatePoint | null
  setExtraTarget(at: OriginalMoveUpdatePoint | null): void
  adjacent(at: OriginalMoveUpdatePoint, direction: number): OriginalMoveUpdatePoint | null
  queryLocation(at: OriginalMoveUpdatePoint, mask: 0x20000): Query
  handles(query: Query): readonly Trap[]
  cleanupQuery(query: Query): void
  invokeTrapUse(trap: Trap, event: 1): void //41980: first query handle only
  actorCritterFlags2(): number
  slipperyTerrain(at: OriginalMoveUpdatePoint): number //4D71C0
  effectiveDexterity(): number //4B0490 stat1
  random(minimum: 1, maximum: 20): number //4CEF00
  previousAid(): number //actual current frame+50
  resetScreenOffset(x: 0, y: 0): void //430490
  fall(): void //435A90
  stackDepth(): number
  currentFatigue(): number
  requestEffort(effort: 1 | 2): number //4B7790
  normalizeLocation(
    at: OriginalMoveUpdatePoint,
    offset: OriginalMoveUpdateOffset,
  ): Readonly<{ changed: 0 | 1; location: OriginalMoveUpdatePoint; offset: OriginalMoveUpdateOffset }> //4B9420
  setLocation(at: OriginalMoveUpdatePoint, offset: OriginalMoveUpdateOffset): void //43E770
  replicateMove(aid: number, at: OriginalMoveUpdatePoint, index: number, flags: number): void //5295F0
  cameraCoordinates(at: OriginalMoveUpdatePoint): Readonly<{ x: bigint; y: bigint }> //4B8940
  cameraHorizontalLimit(): number
  cameraVerticalLimit(): number
  panCamera(at: OriginalMoveUpdatePoint): void //4B8CE0, potentially twice
  stopMotion(): number //430FC0
  clipLookupFailed(aid: number): void
  setPauseTime(milliseconds: number): void //CFC
  pauseTime(): number
  actorType(): number
  frameInterval(): number //42EE90 writes CF8[1] == CFC
  setFrameInterval(milliseconds: number): void
}
/**430FC0. Frame+90 is a separate signed counter; it is not the saved AID
 * at frame+50. The host owns fatigue writes and active-turn accounting. */
export interface OriginalAttackMoveCostHost {
  guard<T>(body: () => T): T
  actorPresent(): boolean
  assertionFailed(line: 0x31d1, expression: string): void
  stackDepth(): number
  slotFlags(): number
  setSlotFlags(flags: number): void
  currentFatigue(): number
  currentAid(): number
  setWalkAnimation(aid: number, animation: 1): number
  setCurrentAid(aid: number): void
  usesRunningFatigue(): number //4B3D50, including its critter-type gate
  counter(): number //actual current native frame+90
  setCounter(value: number): void
  critterFlags(): number //DA
  critterFlags2(): number //DB
  fatigueDamage(): number //45D550
  setFatigueDamage(value: number): number //45D5A0
  spendEffort(cost: 1 | 2): number //4B7CD0, distinct from4B7790
  setVerticalOffset(value: 0): void
  interrupt(priority: 6): void
}
/**430F20. Native slot14 is path ownership, not the callback row/state.
 * The discarded Stand/frame0 calculation has no actor setter in the binary. */
export interface OriginalAttackMoveCleanupHost {
  guard<T>(body: () => T): T
  actorPresent(): boolean
  assertionFailed(line: 0x31b1, expression: string): void
  reportAnimationStatistics(): void //444EEE0, returns after diagnostics
  slotFlags(): number
  processingMode(): number
  currentAid(): number
  pathOwnerDepth(): number
  stackDepth(): number
  pathFlags(): number
  setPathFlags(flags: number): void
}
export interface OriginalAttackFrameAdvanceHost<Rect extends object> {
  guard<T>(body: () => T): T
  actorFlags(): number
  captureRectangle(flags: 7): Rect //43DFD0
  currentAid(): number
  nextArtFrame(aid: number): number //502BC0
  storeCurrentAid(aid: number): void //406D40 field1, NOT43EB30
  frameMotion(aid: number): OriginalMoveUpdateOffset | null //5031C0, null means lookup failure
  offsetX(): number
  offsetY(): number
  moveOffset(offset: OriginalMoveUpdateOffset): void //4423E0, maintained equal-order semantics
  renderFlags(): number //transient obj_f_render_flags147
  setRenderFlags(flags: number): void
  unionRectangles(before: Rect, after: Rect): Rect //52DBB0
  invalidateRectangle(rect: Rect): void //actual005E2EB4 callback
}
const get = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  apply = Reflect.apply,
  prototype = Object.getPrototypeOf,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  speciesGetter = get(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original move update: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MOVE_UPDATE' })
}
function sync(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = get(value, 'constructor'),
      b = get(promisePrototype, 'constructor'),
      s = get(NativePromise, Symbol.species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      b &&
      own(b, 'value') &&
      b.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      void apply(promiseThen, value, [undefined, () => {}])
  }
  fail('synchronous declared result required')
}
function data(value: unknown, key: string): unknown {
  if (isPromise(value)) sync(value)
  if (!value || typeof value !== 'object' || isProxy(value)) fail('own DATA record required')
  const d = get(value, key)
  if (!d || !own(d, 'value')) fail('own DATA field required: ' + key)
  return d.value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 required')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD required')
  return value >>> 0
}
function int64(value: unknown, unsigned = false): bigint {
  sync(value)
  if (
    typeof value !== 'bigint' ||
    value < (unsigned ? 0n : -(1n << 63n)) ||
    value > (unsigned ? (1n << 64n) - 1n : (1n << 63n) - 1n)
  )
    fail('native64 result required')
  return value
}
function point(value: unknown): OriginalMoveUpdatePoint {
  return Object.freeze({ low: word(data(value, 'low')), high: word(data(value, 'high')) })
}
function offset(value: unknown): OriginalMoveUpdateOffset {
  return Object.freeze({ x: signed(data(value, 'x')), y: signed(data(value, 'y')) })
}
function object<T extends object>(value: unknown): T {
  if (isPromise(value)) sync(value)
  if (!value || typeof value !== 'object' || isProxy(value)) fail('opaque identity required')
  return value as T
}
function call<H extends object>(h: H, key: keyof H, args: readonly unknown[] = []): unknown {
  const fn = data(h, key as string)
  if (typeof fn !== 'function') fail('own DATA service required: ' + String(key))
  return apply(fn, h, args)
}
function write<H extends object>(h: H, key: keyof H, args: readonly unknown[] = []): void {
  const v = call(h, key, args)
  sync(v)
  if (v !== undefined) fail('write must return no result: ' + String(key))
}
function byte<A extends object, Q extends object>(h: OriginalAttackMoveUpdateHost<A, Q>, index: number): number {
  const n = signed(call(h, 'pathByte', [index]))
  if (n < -128 || n > 127) fail('signed path byte required')
  return n
}
function same(a: OriginalMoveUpdatePoint, b: OriginalMoveUpdatePoint): boolean {
  return a.low === b.low && a.high === b.high
}
function nullablePoint(v: unknown): OriginalMoveUpdatePoint | null {
  return v === null ? null : point(v)
}
function callbackResult(value: unknown): 0 | 1 {
  sync(value)
  if (value !== 0 && value !== 1) fail('guard callback result required')
  return value
}
/**502BC0 ->502C40 for critter families2/12/13. The defining byte-backed content
 * owner supplies the frame count; this function grants no ART or actor write. */
export function originalAttackNextCritterFrame(aid: number, frameCount: number): number {
  const value = word(aid),
    count = signed(frameCount)
  if (![2, 12, 13].includes(value >>> 28) || count < 1 || count > 32)
    fail('family2/12/13 and actual1..32 frame count required')
  const next = ((value >>> 14) & 31) + 1,
    frame = next >= count ? 0 : next
  return ((value & 0xfff83fff) | (frame << 14)) >>> 0
}
/**42EF60 uses an unsigned direction switch and signed offsets. Keep the
 * shared directional predicate as the single implementation of its octants. */
export function originalAttackReachedCenter(direction: number, input: OriginalMoveUpdateOffset): 0 | 1 {
  const d = word(direction)
  if (d > 7) return 0
  const at = offset(input)
  return originalLocomotionReachedCenter({ direction: d as OriginalDirection, screenOffset: [at.x, at.y] }) ? 1 : 0
}
/** Literal430F20, including NULL assertion/statistics before slot flags,
 * the processing-mode gate and current/parent path ownership comparisons.
 * The original computes an art word but calls no CURRENT_AID/offset writer. */
export function originalAttackCleanupMovement(h: OriginalAttackMoveCleanupHost): 0 | 1 {
  return callbackResult(
    call(h, 'guard', [
      () => {
        const present = call(h, 'actorPresent')
        sync(present)
        if (typeof present !== 'boolean') fail('boolean actor presence required')
        if (!present) {
          write(h, 'assertionFailed', [0x31b1, 'obj != OBJ_HANDLE_NULL'])
          write(h, 'reportAnimationStatistics')
        }
        if (word(call(h, 'slotFlags')) & 0x8000) return 0
        if (signed(call(h, 'processingMode')) !== 0 || !present) return 0
        void originalAttackStandingWord(word(call(h, 'currentAid')), 0)
        const owner = signed(call(h, 'pathOwnerDepth')),
          depth = signed(call(h, 'stackDepth'))
        if (owner === depth) write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) | 1) >>> 0])
        if (owner === ((depth - 1) | 0)) write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) | 1) >>> 0])
        return 1
      },
    ]),
  )
}
/** Literal430FC0, including signed INC overflow, the fresh frame+90 read,
 * DA/DB threshold adjustment, fatigue refusal and the later effort refusal.
 * No actor/AP fact is inferred from the original action-mode number. */
export function originalAttackContinueMovement(h: OriginalAttackMoveCostHost): 0 | 1 {
  return callbackResult(
    call(h, 'guard', [
      () => {
        const present = call(h, 'actorPresent')
        sync(present)
        if (typeof present !== 'boolean') fail('boolean actor presence required')
        if (!present) {
          write(h, 'assertionFailed', [0x31d1, 'obj != OBJ_HANDLE_NULL'])
          return 0
        }
        let cost: 1 | 2 = 2
        if (signed(call(h, 'stackDepth')) > 0 && (word(call(h, 'slotFlags')) & 0x40) !== 0) {
          if (signed(call(h, 'currentFatigue')) < 1) {
            const aid = word(call(h, 'currentAid')),
              walk = word(call(h, 'setWalkAnimation', [aid, 1]))
            write(h, 'setCurrentAid', [walk])
            write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) & 0xffffffbf) >>> 0])
          } else {
            if (signed(call(h, 'usesRunningFatigue')) !== 0) {
              write(h, 'setCounter', [(signed(call(h, 'counter')) + 1) | 0])
              const flags = word(call(h, 'critterFlags')),
                flags2 = word(call(h, 'critterFlags2'))
              let threshold = (flags & 0x80000000) !== 0 ? 20 : 5
              if (flags2 & 8) {
                threshold >>= 2
                if (threshold === 0) threshold = 1
              }
              if (threshold <= signed(call(h, 'counter'))) {
                write(h, 'setCounter', [0])
                if (signed(call(h, 'setFatigueDamage', [(signed(call(h, 'fatigueDamage')) + 1) | 0])) === 0) return 0
              }
            }
            cost = 1
          }
        }
        if (signed(call(h, 'spendEffort', [cost])) === 0) {
          write(h, 'setVerticalOffset', [0])
          write(h, 'interrupt', [6])
          return 0
        }
        return 1
      },
    ]),
  )
}
function firstTrap<A extends object, Q extends object>(
  h: OriginalAttackMoveUpdateHost<A, Q>,
  at: OriginalMoveUpdatePoint,
): boolean {
  const q = object<Q>(call(h, 'queryLocation', [at, 0x20000]))
  let trapped = false,
    failed = false,
    fault: unknown
  try {
    const rows = call(h, 'handles', [q])
    if (isPromise(rows)) sync(rows)
    if (!Array.isArray(rows) || isProxy(rows) || prototype(rows) !== Array.prototype)
      fail('ordinary query list required')
    const n = data(rows, 'length')
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 100000 || Reflect.ownKeys(rows).length !== n + 1)
      fail('bounded dense query list required')
    for (let i = 0; i < n; i++) object(data(rows, String(i)))
    if (n) {
      write(h, 'invokeTrapUse', [object<A>(data(rows, '0')), 1])
      write(h, 'setPathIndex', [signed(call(h, 'pathCount'))])
      write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) | 8) >>> 0])
      trapped = true
    }
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    write(h, 'cleanupQuery', [q])
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Move-update query and cleanup failed')
    throw error
  }
  if (failed) throw fault
  return trapped
}
/**43F7F0. Rectangle, direct store, offset, render-bit and invalidation calls
 * remain explicit. Failure must roll back all earlier writes in host.guard. */
export function originalAttackAdvanceArtFrame<R extends object>(h: OriginalAttackFrameAdvanceHost<R>): void {
  write(h, 'guard', [
    () => {
      if (word(call(h, 'actorFlags')) & 1) return
      const before = object<R>(call(h, 'captureRectangle', [7])),
        aid = word(call(h, 'currentAid')),
        next = word(call(h, 'nextArtFrame', [aid]))
      if (aid === next) return
      write(h, 'storeCurrentAid', [next])
      const motion = call(h, 'frameMotion', [next])
      if (motion !== null) {
        const delta = offset(motion)
        if (delta.x || delta.y) {
          const x = signed(call(h, 'offsetX')),
            y = signed(call(h, 'offsetY'))
          write(h, 'moveOffset', [Object.freeze({ x: (x + delta.x) | 0, y: (y + delta.y) | 0 })])
        }
      }
      write(h, 'setRenderFlags', [(word(call(h, 'renderFlags')) & 0xf7ffffff) >>> 0])
      const after = object<R>(call(h, 'captureRectangle', [7])),
        area = object<R>(call(h, 'unionRectangles', [before, after]))
      write(h, 'invalidateRectangle', [area])
    },
  ])
}
export function originalAttackUpdateMove<A extends object, Q extends object>(
  h: OriginalAttackMoveUpdateHost<A, Q>,
): 0 | 1 {
  return callbackResult(
    call(h, 'guard', [
      () => {
        const present = call(h, 'actorPresent')
        sync(present)
        if (typeof present !== 'boolean') fail('boolean actor presence required')
        if (!present) {
          write(h, 'assertionFailed', [0x2fec, 'obj != OBJ_HANDLE_NULL'])
          return 0
        }
        signed(call(h, 'isPc'))
        const run = (word(call(h, 'slotFlags')) & 0x40) !== 0
        write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) | 0x100000) >>> 0])
        const initial = point(call(h, 'location'))
        let aid = word(call(h, 'currentAid'))
        if (signed(call(h, 'animation', [aid])) === 0) return 0
        const direction = byte(h, signed(call(h, 'pathIndex')))
        write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) | 0x10) >>> 0])
        if ((word(call(h, 'legacyNetworkFlags')) & 1) !== 0 && (word(call(h, 'legacyNetworkFlags')) & 2) !== 0) {
          const from = nullablePoint(call(h, 'pathFrom'))
          if (from !== null && signed(call(h, 'pathIndex')) > 0) {
            const distance = int64(call(h, 'distance', [from, initial]), true)
            if (BigInt.asUintN(64, BigInt((signed(call(h, 'pathIndex')) + 1) | 0)) < distance) {
              write(h, 'logDesyncDistance', [distance, initial])
              write(h, 'logDesyncPath', [signed(call(h, 'pathIndex')), point(call(h, 'pathFrom'))])
              const repaired = point(call(h, 'pathLocationAt', [signed(call(h, 'pathIndex'))]))
              write(h, 'logDesyncInterrupt', [repaired])
              aid = word(call(h, 'currentAid'))
              aid = word(call(h, 'setAnimation', [aid, signed(call(h, 'concealed')) === 0 ? 0 : 5]))
              aid = word(call(h, 'setFrame', [aid, 0]))
              write(h, 'setCurrentAid', [aid])
              write(h, 'teleport', [repaired])
              write(h, 'interrupt', [2])
              return 0
            }
          }
        }
        if (run && signed(call(h, 'animation', [aid])) !== 6) aid = word(call(h, 'selectMove', [aid, true]))
        const spell = word(call(h, 'actorSpellFlags')),
          floating = (spell & 2) !== 0
        let floatingHeight = 0
        if (floating) {
          const height = call(h, 'floatingGoalHeight')
          if (height === null) {
            write(h, 'assertionFailed', [0x3042, 'floating goal44 must exist'])
            call(h, 'abortMissingFloatingGoal', [1])
            fail('missing floating goal abort returned')
          }
          floatingHeight = signed(height)
          write(h, 'setVerticalOffset', [(-2 * floatingHeight + 15) | 0])
        }
        let at = initial
        write(h, 'advanceArtFrame')
        let x = signed(call(h, 'offsetX')),
          y = signed(call(h, 'offsetY'))
        if (signed(call(h, 'invisible')) === 0) {
          const animation = signed(call(h, 'animation', [aid]))
          if (animation === 1 || animation === 6) {
            const clip = call(h, 'clipFramesPerSecond', [aid])
            sync(clip)
            if (clip !== null) {
              word(clip)
              const frame = signed(call(h, 'artFrame', [aid]))
              if (frame === 3 || frame === 8) write(h, 'playFootstep', [signed(call(h, 'footstepSound', [7])), 1])
            }
          }
        }
        if (word(call(h, 'pathFlags')) & 2) {
          if (signed(call(h, 'reachedCenter', [direction, Object.freeze({ x, y })])) !== 0) {
            const extra = nullablePoint(call(h, 'extraTarget'))
            if (extra === null || same(extra, at)) {
              write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) & ~2) >>> 0])
              write(h, 'setPathIndex', [(signed(call(h, 'pathIndex')) + 1) | 0])
              const next = byte(h, signed(call(h, 'pathIndex')))
              if ((next & 1) === 0) {
                const neighbor = nullablePoint(call(h, 'adjacent', [initial, next]))
                if (neighbor === null) write(h, 'setPathIndex', [(signed(call(h, 'pathCount')) + 1) | 0])
                else write(h, 'setExtraTarget', [neighbor])
              } else write(h, 'setExtraTarget', [null])
              // Native resets only a stack Y, not the actor offset, at this point.
              y = floating ? (-2 * floatingHeight + 15) | 0 : 0
              const air = spell & 6
              if (air === 0) firstTrap(h, at)
              let slipped = false
              if (
                ((word(call(h, 'legacyNetworkFlags')) & 1) === 0 || (word(call(h, 'legacyNetworkFlags')) & 2) !== 0) &&
                air === 0 &&
                (word(call(h, 'actorCritterFlags2')) & 0x1000) === 0 &&
                signed(call(h, 'slipperyTerrain', [at])) !== 0
              ) {
                const dx = signed(call(h, 'effectiveDexterity'))
                if (dx < 20) {
                  const roll = signed(call(h, 'random', [1, 20]))
                  if (roll < 1 || roll > 20) fail('LCG1..20 result required')
                  if (((dx + 6) | 0) < roll) {
                    slipped = true
                    write(h, 'setPathIndex', [signed(call(h, 'pathCount'))])
                  }
                }
              }
              if (signed(call(h, 'pathIndex')) >= signed(call(h, 'pathCount'))) {
                aid = word(call(h, 'setAnimation', [aid, signed(call(h, 'animation', [word(call(h, 'previousAid'))]))]))
                aid = word(call(h, 'setFrame', [aid, 0]))
                write(h, 'setCurrentAid', [aid])
                write(h, 'resetScreenOffset', [0, 0])
                write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) & ~0x30) >>> 0])
                write(h, 'setVerticalOffset', [0])
                if (slipped) write(h, 'fall')
                return 0
              }
              const index = signed(call(h, 'pathIndex')),
                nextDirection = byte(h, index)
              if (nextDirection !== byte(h, (index - 1) | 0)) {
                write(h, 'resetScreenOffset', [0, 0])
                aid = word(call(h, 'setDirection', [aid, nextDirection]))
                write(h, 'setCurrentAid', [aid])
              }
              const flags = word(call(h, 'slotFlags'))
              write(h, 'setSlotFlags', [(flags & ~0x10) >>> 0])
              let effort: 1 | 2 = 2
              if (signed(call(h, 'stackDepth')) > 0 && (flags & 0x40) !== 0 && signed(call(h, 'currentFatigue')) > 0)
                effort = 1
              if (signed(call(h, 'requestEffort', [effort])) === 0) {
                write(h, 'interrupt', [6])
                return 0
              }
            } else write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) & ~2) >>> 0])
          }
        } else {
          const normalized = call(h, 'normalizeLocation', [at, Object.freeze({ x, y })]),
            changed = data(normalized, 'changed')
          sync(changed)
          if (changed !== 0 && changed !== 1) fail('normalization result required')
          if (changed) {
            at = point(data(normalized, 'location'))
            const moved = offset(data(normalized, 'offset'))
            x = moved.x
            y = moved.y
            if (floating) y = (y - 15 + 2 * floatingHeight) | 0
            write(h, 'setLocation', [at, Object.freeze({ x, y })])
            write(h, 'setPathFlags', [(word(call(h, 'pathFlags')) | 2) >>> 0])
            if ((word(call(h, 'legacyNetworkFlags')) & 1) !== 0 && (word(call(h, 'legacyNetworkFlags')) & 2) !== 0)
              write(h, 'replicateMove', [aid, at, signed(call(h, 'pathIndex')), word(call(h, 'pathFlags'))])
            if ((word(call(h, 'slotFlags')) & 0x80000) !== 0 && signed(call(h, 'isPc')) !== 0 && !same(initial, at)) {
              const p = call(h, 'cameraCoordinates', [at]),
                cx = int64(data(p, 'x')),
                cy = int64(data(p, 'y')),
                horizontal = call(h, 'cameraHorizontalLimit')
              sync(horizontal)
              if (typeof horizontal !== 'number' || !Number.isFinite(horizontal)) fail('camera double limits required')
              if (Number(cx) > horizontal || Number(BigInt.asIntN(64, -cx)) > horizontal) write(h, 'panCamera', [at])
              const vertical = call(h, 'cameraVerticalLimit')
              sync(vertical)
              if (typeof vertical !== 'number' || !Number.isFinite(vertical)) fail('camera double limits required')
              if (Number(cy) > vertical || Number(BigInt.asIntN(64, -cy)) > vertical) write(h, 'panCamera', [at])
            }
            if (signed(call(h, 'stopMotion')) === 0) return 0
          }
        }
        write(h, 'setVerticalOffset', [0])
        if (word(call(h, 'slotFlags')) & 0x80) {
          const raw = call(h, 'clipFramesPerSecond', [aid])
          sync(raw)
          let pause: number
          if (raw === null) {
            write(h, 'clipLookupFailed', [aid])
            pause = 100
          } else {
            const fps = word(raw)
            if (fps === 0) fail('native FPS division by zero')
            pause = Math.trunc(1000 / fps)
          }
          write(h, 'setPauseTime', [pause])
          const type = signed(call(h, 'actorType'))
          if (type === 15 || type === 16) write(h, 'setFrameInterval', [word(call(h, 'frameInterval'))])
          if (spell & 0x80000) write(h, 'setPauseTime', [(word(call(h, 'pauseTime')) << 1) >>> 0])
          write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) & ~0x80) >>> 0])
        }
        return 1
      },
    ]),
  )
}
