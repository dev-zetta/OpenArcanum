// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

export type OriginalPathPoint = readonly [number, number]
export interface OriginalGreedyPathRequest {
  readonly actor: OriginalObjectHandle
  readonly from: OriginalPathPoint
  readonly target: OriginalPathPoint
  readonly flags: number
  readonly maximumSteps: number
}
/** The native query adapters own world identity, ordered ground queries and
 * current-state fences. These numeric ports grant no object or path permission.
 * Keep each query separate: skipped queries must not read their providers. */
export interface OriginalGreedyPathHost {
  directionToward(from: OriginalPathPoint, target: OriginalPathPoint): number
  adjacent(from: OriginalPathPoint, direction: number): OriginalPathPoint
  collisionFlags(pathFlags: number): number
  terrainBlocked(location: OriginalPathPoint, ignoreTerrain: boolean): number
  /** 43FD70 returns status OR blocker-handle presence as blocked. Its caller's
   * output is 43FDC0/43FE00's soft penalty, not their blocker classification. */
  collision(
    actor: OriginalObjectHandle,
    from: OriginalPathPoint,
    direction: number,
    flags: number,
  ): Readonly<{ blocked: number; softPenalty: number }>
  restrictionObject(location: OriginalPathPoint): OriginalObjectHandle
  objectRestricts(actor: OriginalObjectHandle, object: OriginalObjectHandle): number
  specialRestriction(location: OriginalPathPoint): OriginalObjectHandle
}
export interface OriginalGreedyPathResult {
  /** Exact native unsigned return, including the empty flag1 underflow. The
   * outer planner must apply its own entry gates before accepting a route. */
  readonly count: number
  /** null means no native write to path+24; zero is an actual write. */
  readonly partialCountWrite: number | null
  /** Includes the direction written BEFORE a rejected tile's checks. Only
   * count/partialCountWrite defines the accepted prefix. */
  readonly writtenDirections: readonly number[]
}
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error('Original greedy path: ' + message)
}
function uint(value: number): number {
  check(Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'unsigned native word required')
  return value
}
function signed(value: number): number {
  check(Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff, 'signed native query result required')
  return value
}
function point(value: OriginalPathPoint): OriginalPathPoint {
  check(
    Array.isArray(value) &&
      value.length === 2 &&
      value.every(part => Number.isInteger(part) && part >= 0 && part <= 0x7fffffff),
    'ordinary nonnegative map coordinates required',
  )
  return Object.freeze([value[0], value[1]])
}
function handle(value: OriginalObjectHandle): OriginalObjectHandle {
  return Object.freeze({ low: uint(value.low), high: uint(value.high) })
}
const nonnull = (value: OriginalObjectHandle) => value.low !== 0 || value.high !== 0
const same = (a: OriginalPathPoint, b: OriginalPathPoint) => a[0] === b[0] && a[1] === b[1]
const result = (
  count: number,
  partialCountWrite: number | null,
  writtenDirections: number[],
): OriginalGreedyPathResult =>
  Object.freeze({ count, partialCountWrite, writtenDirections: Object.freeze(writtenDirections) })

/** Ordinary-map translation of 0041F840, checked against full C/ASM/raw PE.
 * This is the greedy core only, not 41F3C0's fallback/budget/route publication.
 * Native parameter6 is bounded here to the maximum 4096-cell planner buffer;
 * the recovered run caller exposes at most eight directions per route batch.
 * Evidence: run-motor-targeted-analysis-attempt1/exports/0041F840.* (private).
 */
export function findOriginalGreedyPath(
  request: OriginalGreedyPathRequest,
  host: OriginalGreedyPathHost,
): OriginalGreedyPathResult {
  const from = point(request.from),
    target = point(request.target),
    flags = uint(request.flags),
    maximum = request.maximumSteps,
    actor = handle(request.actor)
  check(Number.isInteger(maximum) && maximum >= 0 && maximum <= 4096, 'bounded native direction buffer required')
  const written: number[] = []
  // Native accepts exactly32; the fallback core has a different strict bound.
  if (Math.max(Math.abs(from[0] - target[0]), Math.abs(from[1] - target[1])) > 32) return result(0, null, written)
  const collisionFlags = uint(host.collisionFlags(flags))
  let current = from,
    count = 0
  while (count < maximum && !same(current, target)) {
    const direction = host.directionToward(current, target)
    check(Number.isInteger(direction) && direction >= 0 && direction < 8, 'native direction0..7 required')
    written.push(direction)
    const next = point(host.adjacent(current, direction))
    if ((flags & 0x40) === 0 && !(same(next, target) && (flags & 1) !== 0)) {
      if ((flags & 8) === 0 && signed(host.terrainBlocked(next, (flags & 8) !== 0)) !== 0) break
      const collision = host.collision(actor, current, direction, collisionFlags)
      if (signed(collision.blocked) !== 0 || signed(collision.softPenalty) !== 0) break
      const restricted = handle(host.restrictionObject(next))
      if (nonnull(restricted) && signed(host.objectRestricts(actor, restricted)) !== 0) break
      if ((flags & 0x400) !== 0 && nonnull(handle(host.specialRestriction(next)))) break
    }
    count++
    current = next
  }
  if (same(current, target)) return result((count - ((flags & 1) !== 0 ? 1 : 0)) >>> 0, null, written)
  return result(0, count, written)
}
