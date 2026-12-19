// SPDX-License-Identifier: GPL-3.0-or-later
import { exactKeys, integer, validPosition, type Position } from './AuthorityTypes'
import type { OriginalLocomotionState } from '../../shared/ai/OriginalLocomotion'

/** Retail DLG SO writes the persistent NPC bit in the social draft, then makes
 * this one scheduling request. SC changes only the bit and emits no request. */
export interface OriginalFollowerOrder {
  readonly id: string
  readonly kind: 'spread-out'
  readonly leaderId: string | null
}
export type OriginalMovementMode = 'walk' | 'run'
export type OriginalFollowerOutcome =
  'none' | 'queued' | 'reused' | 'schedule-failed' | 'path-failed' | 'completed' | 'cancelled'
export interface OriginalFollowerRequest {
  requestId: number
  leaderId: string | null
  eligibleAtMs: number
}
export interface OriginalFollowerGoal {
  kind: 'follow' | 'spread-out'
  leaderId: string
  requestId: number | null
  phase: 'initialize' | 'separate' | 'approach' | 'near-wait'
  nearRange: 2 | 5 | null
  target: Position | null
  requestedMode: OriginalMovementMode
  retryAtMs: number
  searchOffset: number
  recheckNear: boolean
  path: Position[] | null
  pathIndex: number
  pathLeader: Position | null
  steering: { from: Position; to: Position; direction: number } | null
}
export interface OriginalFollowerState {
  nextRequestId: number
  pending: OriginalFollowerRequest | null
  active: OriginalFollowerGoal | null
  lastOutcome: OriginalFollowerOutcome
  locomotion?: OriginalLocomotionState
}
/** Original animation event delay100 is multiplied by eight; initial goal
 * registration's delay5 is already in game time and is not scaled again. */
export const ORIGINAL_FOLLOW_RETRY_GAME_MS = 800
export const ORIGINAL_FOLLOW_INITIAL_GAME_MS = 5
export const originalFollowerDistance = (a: Position, b: Position): number =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))
export const originalFollowerNearRange = (spread: boolean): 2 | 5 => (spread ? 5 : 2)
export const originalFollowerActivationRange = (spread: boolean): 4 | 7 => (spread ? 7 : 4)
export function originalFollowerMode(distance: number, nearRange: 2 | 5): OriginalMovementMode {
  return distance <= nearRange + 2 ? 'walk' : 'run'
}

/** Native rotation quantizes with strict 2:1 comparisons, not rounded atan2.
 * Coordinates here are runtime coordinates; original source axes are already
 * transposed by the importer. Native identical-location rotation5 maps south. */
export function originalFollowerDirection(from: Position, to: Position): Position {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    x = Math.abs(dx),
    y = Math.abs(dy)
  if (x === 0 && y === 0) return [0, 1]
  if (x > 2 * y) return [Math.sign(dx), 0]
  if (y > 2 * x) return [0, Math.sign(dy)]
  return [Math.sign(dx), Math.sign(dy)]
}
export function originalFollowerSeparationTarget(leader: Position, follower: Position, nearRange: 2 | 5): Position {
  const direction = originalFollowerDirection(leader, follower),
    steps = nearRange + 1
  return [leader[0] + direction[0] * steps, leader[1] + direction[1] * steps]
}
/** Native ART rotation0..7 expressed against runtime-transposed coordinates. */
export function originalFollowerRotation(direction: Position): number {
  const directions: readonly Position[] = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
  ]
  const result = directions.findIndex(row => row[0] === direction[0] && row[1] === direction[1])
  if (result < 0) invalid('native direction')
  return result
}
export interface OriginalNearTraversal {
  targetBlocked: boolean
  cost: number
  blockerPresent: boolean
  blockerType: number
}
/** Source425130/425840 intentionally does not treat non-wall blockers as a
 * failed Near test. The caller supplies the original single-edge traversal
 * probe; ordinary movement still enforces full collision and reservations. */
export function originalFollowerNear(distance: number, nearRange: 2 | 5, probe: OriginalNearTraversal): boolean {
  return (
    distance <= nearRange &&
    !probe.targetBlocked &&
    !((probe.cost !== 0 || probe.blockerPresent) && probe.blockerType === 0)
  )
}
export function createOriginalFollowerState(): OriginalFollowerState {
  return { nextRequestId: 1, pending: null, active: null, lastOutcome: 'none' }
}
export function cancelOriginalFollowerState(value: OriginalFollowerState): OriginalFollowerState {
  return {
    ...structuredClone(value),
    pending: null,
    active: null,
    lastOutcome: value.pending || value.active ? 'cancelled' : value.lastOutcome,
  }
}
export function createOriginalFollowerGoal(
  kind: OriginalFollowerGoal['kind'],
  leaderId: string,
  requestId: number | null = null,
): OriginalFollowerGoal {
  return {
    kind,
    leaderId,
    requestId,
    phase: 'initialize',
    nearRange: null,
    target: null,
    requestedMode: 'walk',
    retryAtMs: 0,
    searchOffset: 0,
    recheckNear: false,
    path: null,
    pathIndex: 0,
    pathLeader: null,
    steering: null,
  }
}
/** Compatible child reuse consumes SO without creating a fresh separation.
 * An accepted pending/active SO is itself reused. Native RunNear is retained;
 * a compatible MoveNear is retained at distance<=7. */
export function originalFollowerReusesSpread(
  state: OriginalFollowerState,
  distance: number,
  leaderId: string | null,
): boolean {
  if (state.pending?.leaderId === leaderId) return true
  const goal = state.active
  return (
    !!goal &&
    goal.leaderId === leaderId &&
    (goal.kind === 'spread-out' || (goal.phase === 'approach' && (goal.requestedMode === 'run' || distance <= 7)))
  )
}
function invalid(detail: string): never {
  throw new Error(`Invalid original follower state: ${detail}`)
}
const validId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
/** Validate saved scheduling separately from the persistent social flag. SC
 * may clear that flag while a child still carries a captured spread range. */
export function validateOriginalFollowerState(value: unknown, clockMs: number): OriginalFollowerState {
  if (
    !integer(clockMs) ||
    clockMs < 0 ||
    !value ||
    typeof value !== 'object' ||
    !exactKeys(value, [
      'nextRequestId',
      'pending',
      'active',
      'lastOutcome',
      ...(Object.hasOwn(value, 'locomotion') ? ['locomotion'] : []),
    ]) ||
    !integer(value.nextRequestId) ||
    value.nextRequestId < 1 ||
    !['none', 'queued', 'reused', 'schedule-failed', 'path-failed', 'completed', 'cancelled'].includes(
      value.lastOutcome as string,
    )
  )
    invalid('envelope')
  const nextRequestId = value.nextRequestId as number
  const requestId = (id: unknown) => integer(id) && id >= 1 && id < nextRequestId
  if (value.pending !== null) {
    const request = value.pending
    if (
      !exactKeys(request, ['requestId', 'leaderId', 'eligibleAtMs']) ||
      !requestId(request.requestId) ||
      (request.leaderId !== null && !validId(request.leaderId)) ||
      !integer(request.eligibleAtMs) ||
      request.eligibleAtMs < 0 ||
      request.eligibleAtMs > clockMs + 600000 + ORIGINAL_FOLLOW_INITIAL_GAME_MS
    )
      invalid('pending request')
  }
  if (value.active !== null) {
    const goal = value.active
    if (
      !exactKeys(goal, [
        'kind',
        'leaderId',
        'requestId',
        'phase',
        'nearRange',
        'target',
        'requestedMode',
        'retryAtMs',
        'searchOffset',
        'recheckNear',
        'path',
        'pathIndex',
        'pathLeader',
        'steering',
      ]) ||
      !['follow', 'spread-out'].includes(goal.kind as string) ||
      !validId(goal.leaderId) ||
      (goal.kind === 'follow' ? goal.requestId !== null : !requestId(goal.requestId)) ||
      !['initialize', 'separate', 'approach', 'near-wait'].includes(goal.phase as string) ||
      (goal.phase === 'initialize' ? goal.nearRange !== null : goal.nearRange !== 2 && goal.nearRange !== 5) ||
      (goal.phase === 'separate' ? goal.kind !== 'spread-out' || !validPosition(goal.target) : goal.target !== null) ||
      !['walk', 'run'].includes(goal.requestedMode as string) ||
      !integer(goal.retryAtMs) ||
      goal.retryAtMs < 0 ||
      (goal.phase === 'near-wait'
        ? goal.retryAtMs > clockMs + ORIGINAL_FOLLOW_RETRY_GAME_MS
        : goal.phase === 'initialize'
          ? goal.retryAtMs > clockMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS
          : goal.retryAtMs !== 0) ||
      typeof goal.recheckNear !== 'boolean' ||
      (goal.recheckNear && (goal.phase !== 'approach' || goal.path !== null)) ||
      !integer(goal.searchOffset) ||
      goal.searchOffset < 0 ||
      goal.searchOffset > 120 ||
      !integer(goal.pathIndex) ||
      goal.pathIndex < 0
    )
      invalid('active goal')
    if (goal.path !== null) {
      if (
        !['separate', 'approach'].includes(goal.phase as string) ||
        !Array.isArray(goal.path) ||
        goal.path.length < 2 ||
        goal.path.length > 128 ||
        !goal.path.every(validPosition) ||
        goal.pathIndex >= goal.path.length - 1 ||
        !validPosition(goal.pathLeader) ||
        goal.path.some(
          (point, index) => index > 0 && originalFollowerDistance(point, (goal.path as Position[])[index - 1]) !== 1,
        )
      )
        invalid('active child path')
      const end = goal.path[goal.path.length - 1] as Position
      if (
        goal.phase === 'separate'
          ? end.some((coordinate, axis) => coordinate !== (goal.target as Position)[axis])
          : originalFollowerDistance(end, goal.pathLeader as Position) < 1 ||
            originalFollowerDistance(end, goal.pathLeader as Position) > (goal.nearRange as number)
      )
        invalid('child path does not reach its captured goal')
      if (goal.steering !== null) {
        const steering = goal.steering
        if (
          !exactKeys(steering, ['from', 'to', 'direction']) ||
          !validPosition(steering.from) ||
          !validPosition(steering.to) ||
          !integer(steering.direction) ||
          steering.direction < 0 ||
          steering.direction > 7 ||
          steering.from.some(
            (coordinate, axis) => coordinate !== (goal.path as Position[])[goal.pathIndex as number][axis],
          ) ||
          steering.to.some(
            (coordinate, axis) => coordinate !== (goal.path as Position[])[(goal.pathIndex as number) + 1][axis],
          ) ||
          originalFollowerRotation(originalFollowerDirection(steering.from, steering.to)) !== steering.direction
        )
          invalid('active steering')
      }
    } else if (goal.pathIndex !== 0 || goal.pathLeader !== null || goal.steering !== null)
      invalid('orphaned child path')
    if (value.pending !== null) invalid('simultaneous pending and active goal')
  }
  return structuredClone(value) as unknown as OriginalFollowerState
}
