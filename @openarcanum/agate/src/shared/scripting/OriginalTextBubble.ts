// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric model of004D5FE0/6160/6210/6350/6410/5EB0/67F0.
 * This owns no actors, clock, text renderer, font, audience or publication.
 * Inputs are already acquired scalar facts; effects are ordered intentions.
 * In particular, timestamp is the native presentation clock's uint32 value,
 * never an implicit conversion from Script clock2 or wall time. */
export interface OriginalTextBubbleObject {
  readonly low: number
  readonly high: number
}
export interface OriginalTextBubbleRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface OriginalTextBubblePose {
  /** Native LOCATION halves: low=x, high=y. */
  readonly location: OriginalTextBubbleObject
  readonly offset: readonly [number, number]
}
export interface OriginalTextBubbleView {
  readonly projection: 'isometric'
  /** Signed64 camera origins from the actual view owner. */
  readonly origin: readonly [bigint, bigint]
  readonly bounds: OriginalTextBubbleRect
}
export interface OriginalTextBubbleSlot {
  readonly flags: number
  readonly object: OriginalTextBubbleObject
  readonly timestamp: number
  readonly durationMs: number
  /** Measured renderer rectangle; placement uses width/height only. */
  readonly content: OriginalTextBubbleRect
  readonly position: number
}
export interface OriginalTextBubbleState {
  readonly defaultDurationMs: number
  readonly slots: readonly OriginalTextBubbleSlot[]
}
export type OriginalTextBubbleEffect =
  | { readonly kind: 'invalidate'; readonly rect: OriginalTextBubbleRect }
  | {
      readonly kind: 'invalidateUnion'
      readonly before: OriginalTextBubbleRect
      readonly after: OriginalTextBubbleRect
    }
  | { readonly kind: 'objectFlag'; readonly object: OriginalTextBubbleObject; readonly mask: 8; readonly set: boolean }
  /** The selected buffer is filled/laid out between old clear and new flag.
   * The caller supplies measured content; this is no rendering capability. */
  | { readonly kind: 'content'; readonly index: number }
export interface OriginalTextBubbleTransition {
  readonly state: OriginalTextBubbleState
  readonly effects: readonly OriginalTextBubbleEffect[]
  readonly index: number | null
}
export const ORIGINAL_TEXT_BUBBLE_RGB: readonly (readonly [number, number, number])[] = Object.freeze([
  Object.freeze([255, 255, 255] as const),
  Object.freeze([255, 0, 0] as const),
  Object.freeze([0, 255, 0] as const),
  Object.freeze([0, 0, 255] as const),
])
/** Original PE005B8EC0: row=yCell*3+xCell, not viewport-relative thirds. */
export const ORIGINAL_TEXT_BUBBLE_PLACEMENT: readonly (readonly number[])[] = Object.freeze(
  [
    [0, 7, 6, 5, 4, 1, 2, 3],
    [0, 1, 7, 2, 6, 3, 5, 4],
    [0, 1, 2, 3, 4, 7, 6, 5],
    [7, 6, 5, 0, 4, 1, 3, 2],
    [0, 1, 2, 3, 4, 5, 6, 7],
    [1, 2, 3, 0, 4, 7, 5, 6],
    [7, 6, 5, 4, 3, 2, 1, 0],
    [4, 3, 5, 2, 6, 1, 7, 0],
    [1, 2, 3, 4, 5, 6, 7, 0],
  ].map(row => Object.freeze(row)),
)
function invalid(detail: string): never {
  throw Object.assign(new Error('Original text bubble: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_TEXT_BUBBLE' })
}
function integer(value: number, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || value < minimum || value > maximum) invalid('native integer outside its word range')
  return value
}
const signed = (value: number) => integer(value, -0x80000000, 0x7fffffff)
const word = (value: number) => integer(value, 0, 0xffffffff)
function object(value: OriginalTextBubbleObject): OriginalTextBubbleObject {
  return Object.freeze({ low: word(value.low), high: word(value.high) })
}
function rect(value: OriginalTextBubbleRect): OriginalTextBubbleRect {
  return Object.freeze({
    x: signed(value.x),
    y: signed(value.y),
    width: signed(value.width),
    height: signed(value.height),
  })
}
const zeroRect = Object.freeze({ x: 0, y: 0, width: 0, height: 0 })
const nullObject = Object.freeze({ low: 0, high: 0 })
const sameObject = (a: OriginalTextBubbleObject, b: OriginalTextBubbleObject) => a.low === b.low && a.high === b.high
function slotsOf(state: OriginalTextBubbleState): OriginalTextBubbleSlot[] {
  if (state.slots.length !== 8) invalid('exactly eight native slots required')
  return [...state.slots]
}
function changed(state: OriginalTextBubbleState, slots: OriginalTextBubbleSlot[]): OriginalTextBubbleState {
  return Object.freeze({ defaultDurationMs: state.defaultDurationMs, slots: Object.freeze(slots) })
}
function result(
  state: OriginalTextBubbleState,
  effects: OriginalTextBubbleEffect[],
  index: number | null,
): OriginalTextBubbleTransition {
  return Object.freeze({ state, effects: Object.freeze(effects), index })
}
function flag(effects: OriginalTextBubbleEffect[], actor: OriginalTextBubbleObject, set: boolean): void {
  effects.push(Object.freeze({ kind: 'objectFlag', object: actor, mask: 8, set }))
}
function invalidate(effects: OriginalTextBubbleEffect[], area: OriginalTextBubbleRect): void {
  effects.push(Object.freeze({ kind: 'invalidate', rect: area }))
}
/** Initial registered setting is6; native4D67F0 multiplies by1000. */
export function createOriginalTextBubbleState(settingSeconds = 6): OriginalTextBubbleState {
  signed(settingSeconds)
  const slots = Array.from({ length: 8 }, () =>
    Object.freeze({ flags: 0, object: nullObject, timestamp: 0, durationMs: 0, content: zeroRect, position: 0 }),
  )
  return Object.freeze({ defaultDurationMs: Math.imul(settingSeconds, 1000), slots: Object.freeze(slots) })
}
/** Exact0052DFC0 saturation, including uint32 wraparound. */
export function originalTextBubbleElapsed(prior: number, now: number): number {
  return Math.min((word(now) - word(prior)) >>> 0, 0x7fffffff)
}
/** Known mode0 of004B8680 only. Offset LEA wraps32 BEFORE sign extension;
 * the projected64 sum wraps64 BEFORE the native signed32 bounds check. */
export function originalTextBubbleAnchor(
  pose: OriginalTextBubblePose,
  view: OriginalTextBubbleView,
): readonly [number, number] | null {
  if (view.projection !== 'isometric' || view.origin.length !== 2)
    invalid('only the authenticated isometric projection is modeled')
  for (const value of view.origin)
    if (typeof value !== 'bigint' || value < -(1n << 63n) || value >= 1n << 63n)
      invalid('signed64 view origin required')
  const low = BigInt(word(pose.location.low)),
    high = BigInt(word(pose.location.high)),
    x = BigInt.asIntN(64, (high - low - 1n) * 40n + view.origin[0] + BigInt((signed(pose.offset[0]) + 40) | 0)),
    y = BigInt.asIntN(64, (low + high) * 20n + view.origin[1] + BigInt((signed(pose.offset[1]) + 20) | 0))
  if (x < -0x80000000n || x > 0x7fffffffn || y < -0x80000000n || y > 0x7fffffffn) return null
  return Object.freeze([Number(x), Number(y)] as const)
}
function positioned(x: number, y: number, width: number, height: number, position: number): OriginalTextBubbleRect {
  const halfWidth = Math.trunc(width / 2),
    halfHeight = Math.trunc(height / 2)
  switch (position) {
    case 0:
      return rect({ x: (x - halfWidth) | 0, y: (y - height - 100) | 0, width, height })
    case 1:
      return rect({ x: (x + 40) | 0, y: (y - halfHeight - 55) | 0, width, height })
    case 2:
      return rect({ x: (x + 80) | 0, y: (y - halfHeight) | 0, width, height })
    case 3:
      return rect({ x: (x + 40) | 0, y: (y + halfHeight + 20) | 0, width, height })
    case 4:
      return rect({ x: (x - halfWidth) | 0, y: (y + 10) | 0, width, height })
    case 5:
      return rect({ x: (x - width - 40) | 0, y: (y + halfHeight + 20) | 0, width, height })
    case 6:
      return rect({ x: (x - width - 80) | 0, y: (y - halfHeight) | 0, width, height })
    case 7:
      return rect({ x: (x - width - 40) | 0, y: (y - halfHeight - 55) | 0, width, height })
    default:
      return invalid('placement must be -1 or0..7')
  }
}
export function originalTextBubblePlacement(
  content: OriginalTextBubbleRect,
  position: number,
  pose: OriginalTextBubblePose,
  view: OriginalTextBubbleView,
): Readonly<{ position: number; rect: OriginalTextBubbleRect }> {
  const measured = rect(content),
    bounds = rect(view.bounds)
  integer(position, -1, 7)
  const anchor = originalTextBubbleAnchor(pose, view)
  if (anchor === null) return Object.freeze({ position, rect: zeroRect })
  const [x, y] = anchor
  if (position === -1) {
    position = 0
    const xCell = x < 380 ? 0 : x < 420 ? 1 : 2,
      yCell = y < 190 ? 0 : y < 290 ? 1 : 2
    for (const alternative of ORIGINAL_TEXT_BUBBLE_PLACEMENT[yCell * 3 + xCell]!) {
      const candidate = positioned(x, y, measured.width, measured.height, alternative)
      if (
        candidate.x >= bounds.x &&
        candidate.y >= bounds.y &&
        ((candidate.x + candidate.width) | 0) <= ((bounds.x + bounds.width) | 0) &&
        ((candidate.y + candidate.height) | 0) <= ((bounds.y + bounds.height) | 0)
      ) {
        position = alternative
        break
      }
    }
  }
  return Object.freeze({ position, rect: positioned(x, y, measured.width, measured.height, position) })
}
/** Sameactor wins immediately; otherwise highest free, then asymmetric oldest
 * replacement. The initial victim CAN be permanent, even if every slot is. */
export function selectOriginalTextBubbleSlot(state: OriginalTextBubbleState, actor: OriginalTextBubbleObject): number {
  const key = object(actor),
    slots = slotsOf(state)
  let free = -1,
    victim = -1
  for (let index = 0; index < 8; index++) {
    const slot = slots[index]!
    if (slot.flags & 1) {
      if (sameObject(slot.object, key)) return index
      if (victim === -1 || (!(slot.flags & 2) && word(slot.timestamp) < word(slots[victim]!.timestamp))) victim = index
    } else free = index
  }
  return free === -1 ? victim : free
}
function matching(slots: readonly OriginalTextBubbleSlot[], actor: OriginalTextBubbleObject): number {
  return slots.findIndex(slot => !!(slot.flags & 1) && sameObject(slot.object, actor))
}
function placeSlot(
  slot: OriginalTextBubbleSlot,
  pose: OriginalTextBubblePose,
  view: OriginalTextBubbleView,
): Readonly<{ slot: OriginalTextBubbleSlot; rect: OriginalTextBubbleRect }> {
  const placed = originalTextBubblePlacement(slot.content, slot.position, pose, view)
  return Object.freeze({ slot: Object.freeze({ ...slot, position: placed.position }), rect: placed.rect })
}
function clearSlot(
  slots: OriginalTextBubbleSlot[],
  index: number,
  pose: OriginalTextBubblePose,
  view: OriginalTextBubbleView,
  effects: OriginalTextBubbleEffect[],
): void {
  const placed = placeSlot(slots[index]!, pose, view)
  invalidate(effects, placed.rect)
  flag(effects, placed.slot.object, false)
  // Native leaves timestamp, duration, content and placement stale.
  slots[index] = Object.freeze({ ...placed.slot, flags: 0, object: nullObject })
}
/** Measured content is supplied by the genuine renderer. For a different
 * selected victim, replacedPose must be that actor's actual current pose. */
export function showOriginalTextBubble(
  state: OriginalTextBubbleState,
  input: Readonly<{
    object: OriginalTextBubbleObject
    now: number
    content: OriginalTextBubbleRect
    pose: OriginalTextBubblePose
    replacedPose?: OriginalTextBubblePose
  }>,
  view: OriginalTextBubbleView,
): OriginalTextBubbleTransition {
  const actor = object(input.object),
    now = word(input.now),
    content = rect(input.content),
    slots = slotsOf(state),
    index = selectOriginalTextBubbleSlot(state, actor),
    effects: OriginalTextBubbleEffect[] = [],
    old = slots[index]!
  if (old.flags & 1) {
    const pose = sameObject(old.object, actor) ? input.pose : input.replacedPose
    if (!pose) invalid('replaced actor current pose required')
    clearSlot(slots, index, pose, view, effects)
  }
  effects.push(Object.freeze({ kind: 'content', index }))
  const slot = Object.freeze({
    flags: 1,
    object: actor,
    timestamp: now,
    durationMs: signed(state.defaultDurationMs),
    content,
    position: -1,
  })
  flag(effects, actor, true)
  const placed = placeSlot(slot, input.pose, view)
  slots[index] = placed.slot
  invalidate(effects, placed.rect)
  return result(changed(state, slots), effects, index)
}
export function setOriginalTextBubbleDuration(
  state: OriginalTextBubbleState,
  actor: OriginalTextBubbleObject,
  seconds: number,
  now: number,
): OriginalTextBubbleTransition {
  const slots = slotsOf(state),
    index = matching(slots, object(actor)),
    effects: OriginalTextBubbleEffect[] = []
  if (index === -1) return result(state, effects, null)
  signed(seconds)
  const slot = slots[index]!
  slots[index] =
    seconds === -2
      ? Object.freeze({ ...slot, flags: slot.flags | 2 })
      : Object.freeze({
          ...slot,
          flags: slot.flags & ~2,
          timestamp: word(now),
          durationMs: seconds < 0 ? signed(state.defaultDurationMs) : Math.imul(seconds, 1000),
        })
  return result(changed(state, slots), effects, index)
}
/** Native setting callback bug is preserved: newdefault seconds*1000,
 * existing nonpermanent duration seconds*1000000, timestamps unchanged. */
export function configureOriginalTextBubbleDuration(
  state: OriginalTextBubbleState,
  seconds: number,
): OriginalTextBubbleTransition {
  signed(seconds)
  const slots = slotsOf(state).map(slot =>
    slot.flags & 1 && !(slot.flags & 2) ? Object.freeze({ ...slot, durationMs: Math.imul(seconds, 1000000) }) : slot,
  )
  return result(Object.freeze({ defaultDurationMs: Math.imul(seconds, 1000), slots: Object.freeze(slots) }), [], null)
}
export function clearOriginalTextBubble(
  state: OriginalTextBubbleState,
  actor: OriginalTextBubbleObject,
  pose: OriginalTextBubblePose | null,
  view: OriginalTextBubbleView,
): OriginalTextBubbleTransition {
  const key = object(actor),
    slots = slotsOf(state),
    index = matching(slots, key),
    effects: OriginalTextBubbleEffect[] = []
  if (index === -1) {
    flag(effects, key, false)
    return result(state, effects, null)
  }
  if (!pose) invalid('active actor current pose required')
  clearSlot(slots, index, pose, view, effects)
  return result(changed(state, slots), effects, index)
}
export function expireOriginalTextBubbles(
  state: OriginalTextBubbleState,
  now: number,
  poses: readonly (OriginalTextBubblePose | null)[],
  view: OriginalTextBubbleView,
): OriginalTextBubbleTransition {
  word(now)
  const slots = slotsOf(state),
    effects: OriginalTextBubbleEffect[] = []
  for (let index = 0; index < 8; index++) {
    const slot = slots[index]!
    if (
      slot.flags & 1 &&
      !(slot.flags & 2) &&
      originalTextBubbleElapsed(slot.timestamp, now) > signed(slot.durationMs)
    ) {
      const pose = poses[index]
      if (!pose) invalid('expired actor current pose required')
      const placed = placeSlot(slot, pose, view)
      slots[index] = placed.slot
      invalidate(effects, placed.rect) //4D5EB0 invalidates, then4D6350 repeats it.
      clearSlot(slots, index, pose, view, effects)
    }
  }
  return result(changed(state, slots), effects, null)
}
export function moveOriginalTextBubble(
  state: OriginalTextBubbleState,
  actor: OriginalTextBubbleObject,
  currentPose: OriginalTextBubblePose,
  futurePose: OriginalTextBubblePose,
  view: OriginalTextBubbleView,
): OriginalTextBubbleTransition {
  const slots = slotsOf(state),
    index = matching(slots, object(actor)),
    effects: OriginalTextBubbleEffect[] = []
  if (index === -1) return result(state, effects, null)
  const before = placeSlot(slots[index]!, currentPose, view),
    after = placeSlot(before.slot, futurePose, view)
  slots[index] = after.slot
  //52DBB0 union implementation is not part of this closed numeric model.
  effects.push(Object.freeze({ kind: 'invalidateUnion', before: before.rect, after: after.rect }))
  return result(changed(state, slots), effects, index)
}
