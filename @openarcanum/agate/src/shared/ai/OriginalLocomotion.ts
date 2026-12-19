// SPDX-License-Identifier: GPL-3.0-or-later
import { originalCurrentAidAnimationChange, withOriginalCritterAidRotation } from '../entity/OriginalCurrentAid'
/** Reviewed ordinary-critter movement: original 42e9b0/42ee90/437990,
 * object_inc_current_aid and 4305d0/4b9420. Source clip deltas remain private
 * content. This module neither chooses a route nor changes an ECS instance. */
export type OriginalMovementMode = 'walk' | 'run'
export type OriginalDirection = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type OriginalPoint = readonly [number, number]
export const ORIGINAL_LOCOMOTION_GAME_TIME_SCALE = 8
export const ORIGINAL_ART_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const
export interface OriginalLocomotionClip {
  readonly rawFps: number
  readonly motions: readonly (readonly OriginalPoint[])[]
}
export interface OriginalLocomotionProfile {
  readonly semantics: 'reviewed-ordinary-critter-v1'
  /** Optional observed unarmed Stand identity from the verified source actor.
   * This permits read-only pose projection, never a native word setter. */
  readonly standingAid?: number
  /** Original ART body bits24..26: Human0,Dwarf1,Gnome/Halfling2,HalfOgre3,Elf4.
   * This is not the gameplay race stat. */
  readonly bodyType: 0 | 1 | 2 | 3 | 4
  /** Reviewed effective STAT_SPEED, after source effects and its 1..100 clamp. */
  readonly speed: number
  readonly clips: { readonly walk: OriginalLocomotionClip; readonly run: OriginalLocomotionClip }
}
export interface OriginalLocomotionState {
  readonly version: 1
  readonly mode: OriginalMovementMode | null
  readonly direction: OriginalDirection
  readonly frame: number
  readonly dueGameMs: number | null
  readonly screenOffset: OriginalPoint
  /** Native path flag2: logical tile changed; keep moving to its center before
   * advancing the path. Normalizing again during this phase is incorrect. */
  readonly awaitingCenter: boolean
  readonly segmentTarget: OriginalPoint | null
}
export interface OriginalSourcePose {
  readonly knockdown?: { readonly frame: number; readonly weapon: 0; readonly animation: 'FallDown' | 'GetUp' }
  readonly attack?: {
    readonly frame: number
    readonly weapon: 1 | 2
    readonly animation: 'Stand' | 'Attack' | 'AttackLow'
  }
  /** Captured stationary combat Stand; never a movement/interpolation grant. */
  readonly stand?: { readonly frame: number; readonly weapon: 1 }
  readonly stunned?: { readonly frame: number; readonly weapon: 1 }
  readonly death?: {
    readonly frame: number
    readonly weapon: 0
    readonly animation: 'FallDown' | 'Decapitation' | 'BlownOut' | 'SeveredLeg'
    readonly corpse?: true
    readonly destroyed?: true
  }
  readonly screenOffset: OriginalPoint
  readonly direction: OriginalDirection
  readonly animation: null | {
    readonly mode: OriginalMovementMode | 'vault'
    readonly frame: number
    readonly frameDurationMs: number
    readonly elapsedFrameMs: number
  }
}
export interface OriginalLocomotionAdvance {
  readonly advanced: boolean
  readonly state: OriginalLocomotionState
  readonly location: OriginalPoint
  readonly transitions: readonly { readonly from: OriginalPoint; readonly to: OriginalPoint }[]
  readonly segmentCompleted: boolean
}
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
const i32 = (value: unknown): value is number => integer(value) && value >= -2147483648 && value <= 2147483647
const mode = (value: unknown): value is OriginalMovementMode => value === 'walk' || value === 'run'
const direction = (value: unknown): value is OriginalDirection => integer(value) && value >= 0 && value <= 7
const point = (value: unknown): value is OriginalPoint => Array.isArray(value) && value.length === 2 && value.every(i32)
const location = (value: unknown): value is OriginalPoint => point(value) && value.every(coordinate => coordinate >= 0)
const same = (a: OriginalPoint, b: OriginalPoint) => a[0] === b[0] && a[1] === b[1]
function invalid(detail: string): never {
  throw new Error(`Invalid original locomotion ${detail}`)
}
function record(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key))
  )
}
function time(value: number): void {
  if (!integer(value) || value < 0) invalid('game clock')
}
function clone(state: OriginalLocomotionState): OriginalLocomotionState {
  return {
    ...state,
    screenOffset: [...state.screenOffset],
    segmentTarget: state.segmentTarget ? [...state.segmentTarget] : null,
  }
}
export function validateOriginalLocomotionProfile(value: unknown): OriginalLocomotionProfile {
  if (
    !record(value, [
      'semantics',
      'bodyType',
      'speed',
      'clips',
      ...(value && typeof value === 'object' && Object.hasOwn(value, 'standingAid') ? ['standingAid'] : []),
    ]) ||
    value.semantics !== 'reviewed-ordinary-critter-v1' ||
    !integer(value.bodyType) ||
    value.bodyType < 0 ||
    value.bodyType > 4 ||
    !integer(value.speed) ||
    value.speed < 1 ||
    value.speed > 100 ||
    !record(value.clips, ['walk', 'run'])
  )
    invalid('reviewed profile')
  const clips = {} as { walk: OriginalLocomotionClip; run: OriginalLocomotionClip }
  for (const gait of ['walk', 'run'] as const) {
    const clip = value.clips[gait]
    if (
      !record(clip, ['rawFps', 'motions']) ||
      !integer(clip.rawFps) ||
      clip.rawFps < 1 ||
      clip.rawFps > 0xffffffff ||
      !Array.isArray(clip.motions) ||
      clip.motions.length !== 8
    )
      invalid('source clip')
    let frameCount = 0
    const motions = clip.motions.map(frames => {
      if (
        !Array.isArray(frames) ||
        frames.length < 1 ||
        frames.length > 32 ||
        frames.some(frame => !point(frame)) ||
        (frameCount && frames.length !== frameCount)
      )
        invalid('source frame motions')
      frameCount = frames.length
      return Object.freeze(frames.map(frame => Object.freeze([...frame]) as OriginalPoint))
    })
    clips[gait] = Object.freeze({ rawFps: clip.rawFps, motions: Object.freeze(motions) })
  }
  if (Object.hasOwn(value, 'standingAid')) {
    originalLocomotionFrameAid(value.standingAid as number, null, 0, 0)
    if ((((value.standingAid as number) >>> 24) & 7) !== value.bodyType) invalid('source art/body mismatch')
  }
  return Object.freeze({
    semantics: value.semantics,
    bodyType: value.bodyType as OriginalLocomotionProfile['bodyType'],
    speed: value.speed,
    clips: Object.freeze(clips),
    ...(Object.hasOwn(value, 'standingAid') ? { standingAid: value.standingAid as number } : {}),
  })
}
/** Pure Critter2 Stand/Walk/Run identity, preserving source body, gender,
 * armor, shield and palette. The actual owner must admit the clip/frame.
 * A scalar projection confers no physical animation or Source actor role. */
export function originalLocomotionFrameAid(
  standingAid: number,
  gait: OriginalMovementMode | null,
  facing: OriginalDirection,
  frame: number,
): number {
  if (
    !integer(standingAid) ||
    standingAid < 0 ||
    standingAid > 0xffffffff ||
    standingAid >>> 28 !== 2 ||
    (standingAid & (15 | (31 << 6) | (31 << 14))) !== 0 ||
    (gait !== null && !mode(gait)) ||
    !direction(facing) ||
    !integer(frame) ||
    frame < 0 ||
    frame > 31 ||
    (gait === null && frame !== 0)
  )
    invalid('source art/frame')
  const changed = originalCurrentAidAnimationChange(standingAid, gait === 'walk' ? 1 : gait === 'run' ? 6 : 0).aid
  return ((withOriginalCritterAidRotation(changed, facing) & ~(31 << 14)) | (frame << 14)) >>> 0
}
export function originalLocomotionCurrentAid(
  state: OriginalLocomotionState,
  nowGameMs: number,
  profile: OriginalLocomotionProfile,
): number | null {
  validateOriginalLocomotionState(state, nowGameMs, profile)
  return profile.standingAid === undefined
    ? null
    : originalLocomotionFrameAid(profile.standingAid, state.mode, state.direction, state.frame)
}
/** 437990's >8 branch uses speed/30, not (speed-8)/22. Raw clip FPS is
 * provenance; ordinary Walk/Run use these source tables and signed truncation. */
export function originalLocomotionFrameDurationMs(
  profile: OriginalLocomotionProfile,
  gait: OriginalMovementMode,
): number {
  if (!mode(gait)) invalid('gait')
  const extra = profile.bodyType === 1 || profile.bodyType === 2 ? 4 : 0
  const low = (gait === 'walk' ? 6 : 8) + extra,
    mid = (gait === 'walk' ? 17 : 20) + extra,
    high = 30 + extra
  const fps =
    profile.speed === 8
      ? mid
      : profile.speed < 8
        ? low + Math.trunc(((mid - low) * profile.speed) / 8)
        : profile.speed < 30
          ? mid + Math.trunc(((high - mid) * profile.speed) / 30)
          : high
  return Math.min(800, Math.max(30, Math.trunc(1000 / fps)))
}
export function createOriginalLocomotionState(
  facing: OriginalDirection = 3,
  screenOffset: OriginalPoint = [0, 0],
): OriginalLocomotionState {
  if (!direction(facing) || !point(screenOffset)) invalid('initial pose')
  return {
    version: 1,
    mode: null,
    direction: facing,
    frame: 0,
    dueGameMs: null,
    screenOffset: [...screenOffset],
    awaitingCenter: false,
    segmentTarget: null,
  }
}
export function validateOriginalLocomotionState(
  value: unknown,
  clockGameMs: number,
  profile: OriginalLocomotionProfile,
): OriginalLocomotionState {
  time(clockGameMs)
  if (
    !record(value, [
      'version',
      'mode',
      'direction',
      'frame',
      'dueGameMs',
      'screenOffset',
      'awaitingCenter',
      'segmentTarget',
    ]) ||
    value.version !== 1 ||
    (value.mode !== null && !mode(value.mode)) ||
    !direction(value.direction) ||
    !integer(value.frame) ||
    value.frame < 0 ||
    !point(value.screenOffset) ||
    typeof value.awaitingCenter !== 'boolean' ||
    (value.segmentTarget !== null && !location(value.segmentTarget))
  )
    invalid('saved state')
  if (value.mode === null) {
    if (value.frame !== 0 || value.dueGameMs !== null || value.awaitingCenter || value.segmentTarget !== null)
      invalid('idle state')
  } else {
    const gait = value.mode as OriginalMovementMode
    const interval = originalLocomotionFrameDurationMs(profile, gait) * ORIGINAL_LOCOMOTION_GAME_TIME_SCALE
    if (
      !integer(value.dueGameMs) ||
      value.dueGameMs < 0 ||
      value.dueGameMs > clockGameMs + interval ||
      value.frame >= profile.clips[gait].motions[value.direction]!.length ||
      (value.awaitingCenter && value.segmentTarget === null)
    )
      invalid('moving state')
  }
  return clone(value as unknown as OriginalLocomotionState)
}
/** Begin/rebegin a source path child. Its first update has native delay0, so
 * frame0→1 motion is due now. Continuing straight across centers retains both
 * the animation phase and the actual sub-tile overshoot. */
export function startOriginalLocomotion(
  state: OriginalLocomotionState,
  gait: OriginalMovementMode,
  facing: OriginalDirection,
  nowGameMs: number,
  profile: OriginalLocomotionProfile,
  segmentTarget: OriginalPoint,
): OriginalLocomotionState {
  validateOriginalLocomotionState(state, nowGameMs, profile)
  if (!mode(gait) || !direction(facing) || !location(segmentTarget)) invalid('path segment')
  const unchanged =
    state.mode === gait && state.direction === facing && state.segmentTarget && same(state.segmentTarget, segmentTarget)
  if (unchanged) return clone(state)
  if (
    state.awaitingCenter &&
    (state.mode !== gait ||
      state.direction !== facing ||
      !state.segmentTarget ||
      !same(state.segmentTarget, segmentTarget))
  )
    invalid('turn before path center')
  const changedGait = state.mode !== gait,
    changedDirection = state.mode !== null && state.direction !== facing
  if (changedDirection && state.segmentTarget !== null) invalid('turn before path segment completion')
  return {
    ...state,
    mode: gait,
    direction: facing,
    frame: changedGait ? 0 : state.frame,
    dueGameMs: changedGait ? nowGameMs : state.dueGameMs!,
    screenOffset: changedDirection ? [0, 0] : [...state.screenOffset],
    awaitingCenter: false,
    segmentTarget: [...segmentTarget],
  }
}
/** Interruptions keep the last accepted offset. A normal path-end callback uses
 * finishOriginalLocomotion to restore its source center and Stand/frame0. */
export function stopOriginalLocomotion(state: OriginalLocomotionState): OriginalLocomotionState {
  return { ...createOriginalLocomotionState(state.direction, state.screenOffset) }
}
export function finishOriginalLocomotion(state: OriginalLocomotionState): OriginalLocomotionState {
  return createOriginalLocomotionState(state.direction)
}
/** Exact original 42ef60 directional center predicate. The caller must also
 * know that a tile crossing occurred (awaitingCenter), not merely test offset0. */
export function originalLocomotionReachedCenter(
  state: Pick<OriginalLocomotionState, 'direction' | 'screenOffset'>,
): boolean {
  const [x, y] = state.screenOffset
  switch (state.direction) {
    case 0:
      return y <= 0
    case 1:
      return y <= 0 && x >= 0
    case 2:
      return x >= 0
    case 3:
      return y >= 0 && x >= 0
    case 4:
      return y >= 0
    case 5:
      return y >= 0 && x <= 0
    case 6:
      return x <= 0
    case 7:
      return y <= 0 && x <= 0
  }
}
export function originalLocomotionPose(
  state: OriginalLocomotionState,
  nowGameMs: number,
  profile: OriginalLocomotionProfile,
): OriginalSourcePose {
  validateOriginalLocomotionState(state, nowGameMs, profile)
  if (state.mode === null) return { screenOffset: [...state.screenOffset], direction: state.direction, animation: null }
  const frameDurationMs = originalLocomotionFrameDurationMs(profile, state.mode)
  const startGameMs = state.dueGameMs! - frameDurationMs * ORIGINAL_LOCOMOTION_GAME_TIME_SCALE
  const elapsedFrameMs = Math.min(
    frameDurationMs - 1,
    Math.max(0, Math.floor((nowGameMs - startGameMs) / ORIGINAL_LOCOMOTION_GAME_TIME_SCALE)),
  )
  return {
    screenOffset: [...state.screenOffset],
    direction: state.direction,
    animation: { mode: state.mode, frame: state.frame, frameDurationMs, elapsedFrameMs },
  }
}
/** Advance exactly one due native frame as an uncommitted candidate. Collision
 * is decided by the server using every returned crossing before applying any
 * tile/sector/brain writes. Center passage and logical crossing are separate. */
export function advanceOriginalLocomotionFrame(
  state: OriginalLocomotionState,
  currentLocation: OriginalPoint,
  nowGameMs: number,
  profile: OriginalLocomotionProfile,
): OriginalLocomotionAdvance {
  validateOriginalLocomotionState(state, nowGameMs, profile)
  if (!location(currentLocation)) invalid('logical location')
  if (state.mode === null || state.dueGameMs! > nowGameMs || state.segmentTarget === null)
    return {
      advanced: false,
      state: clone(state),
      location: [...currentLocation],
      transitions: [],
      segmentCompleted: false,
    }
  const clip = profile.clips[state.mode].motions[state.direction]!,
    frame = (state.frame + 1) % clip.length,
    motion = clip[frame]!
  let screenOffset: OriginalPoint = [state.screenOffset[0] + motion[0], state.screenOffset[1] + motion[1]]
  if (!point(screenOffset)) invalid('source motion overflow')
  let nextLocation: OriginalPoint = [...currentLocation],
    awaitingCenter = state.awaitingCenter,
    segmentCompleted = false
  let segmentTarget: OriginalPoint | null = state.segmentTarget
  const transitions: { from: OriginalPoint; to: OriginalPoint }[] = []
  if (awaitingCenter) {
    if (originalLocomotionReachedCenter({ direction: state.direction, screenOffset })) {
      // Even source rotations can cross just one axis of their diagonal. The
      // native callback clears flag2 at center in either case, but advances the
      // path only at extra_target_tile. A partial crossing normalizes again on
      // the next frame, retaining its offset and expected segment target.
      awaitingCenter = false
      if (state.direction % 2 !== 0 || same(currentLocation, segmentTarget)) {
        segmentTarget = null
        segmentCompleted = true
      }
    }
  } else {
    // Runtime x/y transpose the original packed location axes. Signed >>1 in
    // location_at is floor(offsetX/2), including odd negative screen offsets.
    const halfX = Math.floor(screenOffset[0] / 2)
    const dx = Math.floor((20 + screenOffset[1] + halfX) / 40),
      dy = Math.floor((20 + screenOffset[1] - halfX) / 40)
    if (dx || dy) {
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) invalid('unreviewed multi-tile frame motion')
      nextLocation = [currentLocation[0] + dx, currentLocation[1] + dy]
      if (!location(nextLocation)) invalid('out-of-bounds source crossing')
      screenOffset = [screenOffset[0] - 40 * (dx - dy), screenOffset[1] - 20 * (dx + dy)]
      transitions.push({ from: [...currentLocation], to: [...nextLocation] })
      awaitingCenter = true
    }
  }
  const dueGameMs =
    state.dueGameMs! + originalLocomotionFrameDurationMs(profile, state.mode) * ORIGINAL_LOCOMOTION_GAME_TIME_SCALE
  if (!integer(dueGameMs)) invalid('frame deadline overflow')
  return {
    advanced: true,
    state: {
      ...state,
      frame,
      dueGameMs,
      screenOffset,
      awaitingCenter,
      segmentTarget: segmentTarget ? [...segmentTarget] : null,
    },
    location: nextLocation,
    transitions,
    segmentCompleted,
  }
}
