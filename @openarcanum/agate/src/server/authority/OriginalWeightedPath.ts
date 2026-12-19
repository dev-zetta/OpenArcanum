// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import type { OriginalPathPoint, OriginalGreedyPathRequest } from './OriginalGreedyPath'

export interface OriginalWeightedPathRequest extends OriginalGreedyPathRequest {
  /** Native local54 is not initialized before a flag1 destination bypass.
   * Supply actual scratch only when known; an indeterminate read is refused. */
  readonly initialSoftPenalty?: number
  /** Host work limit: exhaustion throws, rather than reporting a native no-path result. */
  readonly maximumExpansions?: number
}
export interface OriginalWeightedPathHost {
  /** The adapter owns the native NPC type, one-second reset, count/time limits
   * and timestamp capture. finish accounts elapsed time only where41F9F0 does;
   * its early distance/budget returns deliberately do not call it. */
  beginSearch(actor: OriginalObjectHandle): Readonly<{ admitted: boolean; finish?: () => void }>
  collisionFlags(pathFlags: number): number
  /** Native4B8FF0 includes real map bounds. null is its zero return. */
  adjacent(from: OriginalPathPoint, direction: number): OriginalPathPoint | null
  terrainBlocked(location: OriginalPathPoint, ignoreTerrain: boolean): number
  collision(
    actor: OriginalObjectHandle,
    from: OriginalPathPoint,
    direction: number,
    flags: number,
  ): Readonly<{
    status: number
    blocker: OriginalObjectHandle
    classification: number
    softPenalty: number
  }>
  restrictionObject(location: OriginalPathPoint): OriginalObjectHandle
  objectRestricts(actor: OriginalObjectHandle, object: OriginalObjectHandle): number
  specialRestriction(location: OriginalPathPoint): OriginalObjectHandle
  lightValue(location: OriginalPathPoint): number
}
export interface OriginalWeightedPathResult {
  readonly count: number
  /** Unlike greedy failure, fallback writes directions only after finding a
   * predecessor chain whose length fits the original direction buffer. */
  readonly writtenDirections: readonly number[]
  readonly expansions: number
}
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error('Original weighted path: ' + message)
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
const vectors = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
] as const
const result = (count: number, writtenDirections: readonly number[], expansions: number): OriginalWeightedPathResult =>
  Object.freeze({ count, writtenDirections: Object.freeze([...writtenDirections]), expansions })
const column = (index: number) => index % 64,
  row = (index: number) => Math.trunc(index / 64)
// Native4200C0: all eight adjacent directions have heuristic cost10.
const heuristic = (from: number, to: number) =>
  10 * Math.max(Math.abs(column(from) - column(to)), Math.abs(row(from) - row(to)))
// Native420110, including its otherwise unused equal-index result5.
function direction(from: number, to: number): number {
  const x = column(to) - column(from),
    y = row(to) - row(from)
  return y < 0 ? (x < 0 ? 0 : x > 0 ? 6 : 7) : y > 0 ? (x < 0 ? 2 : x > 0 ? 4 : 3) : x < 0 ? 1 : 5
}

/** Ordinary64x64 fallback0041F9F0, including ordered full-grid open selection,
 * reopening cheaper closed nodes, turn costs, native soft costs and signed
 * closed markers. Evidence: run-motor-targeted-analysis-attempt1/exports/
 *0041F9F0 C/ASM/raw PE and run-solver-helpers-targeted-analysis-attempt1.
 * This numeric kernel grants no Source actor, world query or movement authority.
 * Its outer41F3C0 dispatcher still owns destination gates and eight-step batches.
 */
export function findOriginalWeightedPath(
  request: OriginalWeightedPathRequest,
  host: OriginalWeightedPathHost,
): OriginalWeightedPathResult {
  const from = point(request.from),
    target = point(request.target),
    actor = handle(request.actor),
    flags = uint(request.flags),
    maximum = request.maximumSteps,
    limit = request.maximumExpansions ?? 16384
  check(Number.isInteger(maximum) && maximum >= 0 && maximum <= 4096, 'bounded native direction buffer required')
  check(Number.isInteger(limit) && limit >= 1 && limit <= 65536, 'bounded host expansion limit required')
  let softPenalty = request.initialSoftPenalty === undefined ? undefined : signed(request.initialSoftPenalty)
  const budget = host.beginSearch(actor)
  check(
    budget &&
      typeof budget.admitted === 'boolean' &&
      (budget.finish === undefined || typeof budget.finish === 'function'),
    'native budget admission required',
  )
  if (!budget.admitted) return result(0, [], 0)
  const collisionFlags = uint(host.collisionFlags(flags)),
    dx = Math.abs(from[0] - target[0]),
    dy = Math.abs(from[1] - target[1])
  // This strict31 bound differs from the greedy core's inclusive32 bound.
  if (dx > 31 || dy > 31) return result(0, [], 0)
  const left = Math.min(from[0], target[0]) - Math.trunc((64 - dx) / 2),
    top = Math.min(from[1], target[1]) - Math.trunc((64 - dy) / 2),
    index = (p: OriginalPathPoint) => (p[1] - top) * 64 + p[0] - left,
    start = index(from),
    destination = index(target),
    costs = new Int32Array(4096),
    parents = new Int32Array(4096)
  costs[start] = 1
  parents[start] = -1
  let expansions = 0
  const finish = (count: number, written: readonly number[]) => {
    budget.finish?.()
    return result(count, written, expansions)
  }
  for (;;) {
    let current = -1,
      best = 0
    for (let cell = 0; cell < 4096; cell++)
      if (costs[cell]! > 0) {
        const score = costs[cell]! + heuristic(cell, destination)
        // Native prunes by signed IDIV then unsigned comparison, not path length.
        if (Math.trunc(score / 10) >>> 0 > maximum) costs[cell] = -32768
        else if (current === -1 || score < best) {
          current = cell
          best = score
        }
      }
    if (current === -1) return finish(0, [])
    check(++expansions <= limit, 'host expansion limit exceeded')
    if (current === destination) {
      let count = 0,
        cursor = current
      while (parents[cursor] !== -1) {
        check(++count <= 4096, 'invalid native predecessor chain')
        cursor = parents[cursor]!
      }
      if (count > maximum) return finish(0, [])
      const written = new Array<number>(count)
      cursor = destination
      for (let at = count - 1; at >= 0; at--) {
        const previous = parents[cursor]!
        written[at] = direction(previous, cursor)
        cursor = previous
      }
      return finish((count - ((flags & 1) !== 0 ? 1 : 0)) >>> 0, written)
    }
    const location = Object.freeze([column(current) + left, row(current) + top]) as OriginalPathPoint
    for (let nextDirection = 0; nextDirection < 8; nextDirection++) {
      const supplied = host.adjacent(location, nextDirection)
      if (supplied === null) continue
      const next = point(supplied),
        x = next[0] - left,
        y = next[1] - top
      const vector = vectors[nextDirection]!
      check(
        next[0] === location[0] + vector[0] && next[1] === location[1] + vector[1],
        'native adjacent direction geometry required',
      )
      if (x < 0 || x >= 64 || y < 0 || y >= 64) continue
      const neighbor = index(next)
      if (costs[neighbor] === -32768) continue
      if ((flags & 0x40) !== 0) softPenalty = 0
      else if (!same(next, target) || (flags & 1) === 0) {
        if ((flags & 8) === 0 && signed(host.terrainBlocked(next, false)) !== 0) {
          costs[neighbor] = -32768
          continue
        }
        const collision = host.collision(actor, location, nextDirection, collisionFlags),
          status = signed(collision.status),
          blocker = handle(collision.blocker)
        softPenalty = signed(collision.softPenalty)
        if (status !== 0 || nonnull(blocker)) {
          // Only cardinal blockers outside classifications0/1 permanently
          // close a cell. Other refused edges can be tried from another side.
          if ((nextDirection & 1) !== 0 && nonnull(blocker)) {
            const classification = uint(collision.classification)
            if (classification !== 0 && classification !== 1) costs[neighbor] = -32768
          }
          continue
        }
      }
      let step = 10
      const restricted = handle(host.restrictionObject(next))
      if (nonnull(restricted) && signed(host.objectRestricts(actor, restricted)) !== 0) step = 90
      check(softPenalty !== undefined, 'indeterminate native soft-penalty scratch read')
      if (softPenalty !== 0) step += 50
      if ((flags & 0x400) !== 0 && nonnull(handle(host.specialRestriction(next)))) step += 80
      if ((flags & 0x200) !== 0) {
        const before = host.lightValue(location),
          after = host.lightValue(next)
        check(
          Number.isInteger(before) &&
            before >= 0 &&
            before <= 255 &&
            Number.isInteger(after) &&
            after >= 0 &&
            after <= 255,
          'native light bytes required',
        )
        if (after - before > 20) step += 40
        else if (before - after > 20) step -= 6
      }
      let cost = costs[current]! + step
      if (parents[current] !== -1 && direction(parents[current]!, current) !== nextDirection) cost++
      const previous = costs[neighbor]!
      if (previous === 0 || cost < Math.abs(previous)) {
        costs[neighbor] = cost
        parents[neighbor] = current
      }
    }
    costs[current] = -costs[current]!
  }
}
