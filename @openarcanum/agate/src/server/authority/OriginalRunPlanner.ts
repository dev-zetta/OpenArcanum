// SPDX-License-Identifier: GPL-3.0-or-later
import {
  findOriginalGreedyPath,
  type OriginalGreedyPathHost,
  type OriginalGreedyPathRequest,
} from './OriginalGreedyPath'
import { findOriginalWeightedPath, type OriginalWeightedPathHost } from './OriginalWeightedPath'
import {
  findOriginalRetreatPath,
  type OriginalRetreatPathRequest,
  type OriginalRetreatPathHost,
} from './OriginalRetreatPath'

export interface OriginalRunPlannerHost {
  readonly greedy: OriginalGreedyPathHost
  readonly weighted: OriginalWeightedPathHost
  /** Native target query mask1800c, in loaded-link order. Read Base.flags
   * before type; NoBlock400 skips type/life, dead critters do not block.
   * This must be a current-world query, not the motor's edge collision. */
  destinationBlocked(target: readonly [number, number]): number
  /** Required only by the separate native800 solver. */
  advanceInDirection?: OriginalRetreatPathHost['advanceInDirection']
}
export interface OriginalRunPlannerResult {
  /**41F3C0 caps the exposed batch to8 without truncating written bytes. */
  readonly count: number
  /** Path+24 is cleared before the equal-location/destination gates. Greedy
   * failure can replace it; weighted success/failure does not clear it. */
  readonly partialCount: number
  /** Writes over the existing native buffer, including a rejected greedy
   * direction and bytes beyond the exposed eight-step batch. */
  readonly writtenDirections: readonly number[]
  /** Present only for native800: its packet destination/flags are outputs. */
  readonly target?: readonly [number, number]
  readonly flags?: number
}
export interface OriginalRunPlannerPrefix {
  readonly request: OriginalGreedyPathRequest
  readonly path: OriginalRunPlannerResult
  /** False includes native entry-gate refusal and greedy-only termination. */
  readonly needsWeighted: boolean
}
function check(value: unknown, message: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Original run planner: ' + message), { code: 'UNSUPPORTED_ORIGINAL_RUN_PLANNER' })
}
function uint(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'unsigned native word required',
  )
  return value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'synchronous signed native result required',
  )
  return value
}
function point(value: readonly [number, number]): readonly [number, number] {
  check(
    Array.isArray(value) && value.length === 2 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 0x7fffffff),
    'native low/high map coordinates required',
  )
  return Object.freeze([value[0], value[1]])
}
/** Ordinary41F3C0 dispatcher, using the actual recovered greedy and weighted
 * kernels. Fast/straight/special1000 profiles require different native solvers
 * and are refused here. This arithmetic grants no Source/query authority. */
export function findOriginalRunPathPrefix(
  input: OriginalGreedyPathRequest,
  host: Pick<OriginalRunPlannerHost, 'greedy' | 'destinationBlocked'>,
): OriginalRunPlannerPrefix {
  const from = point(input.from),
    target = point(input.target),
    flags = uint(input.flags),
    maximum = uint(input.maximumSteps),
    actor = Object.freeze({ low: uint(input.actor.low), high: uint(input.actor.high) })
  check((actor.low !== 0 || actor.high !== 0) && maximum <= 4096, 'nonnull mover and bounded direction buffer required')
  check((flags & ~0x67f) === 0, 'ordinary flags required; another native solver profile was reached')
  const request: OriginalGreedyPathRequest = Object.freeze({ actor, from, target, flags, maximumSteps: maximum }),
    written: number[] = []
  let partialCount = 0
  const result = (count: number, needsWeighted = false): OriginalRunPlannerPrefix =>
    Object.freeze({
      request,
      path: Object.freeze({
        count: Math.min(uint(count), 8),
        partialCount,
        writtenDirections: Object.freeze([...written]),
      }),
      needsWeighted,
    })
  if (from[0] === target[0] && from[1] === target[1]) return result(0)
  if ((flags & 0x41) === 0) {
    if ((flags & 8) === 0 && signed(host.greedy.terrainBlocked(target, false)) !== 0) return result(0)
    if (signed(host.destinationBlocked(target)) !== 0) return result(0)
  }
  let count = 0
  if ((flags & 0x200) === 0) {
    const greedy = findOriginalGreedyPath(request, host.greedy)
    count = greedy.count
    if (greedy.partialCountWrite !== null) partialCount = greedy.partialCountWrite
    for (let index = 0; index < greedy.writtenDirections.length; index++)
      written[index] = greedy.writtenDirections[index]!
  }
  return result(count, count === 0 && (flags & 0x20) === 0)
}
/** Exact dispatcher continuation: the prefix above owns all original entry
 * gates and greedy writes; only this branch can reach the weighted clock. */
export function findOriginalRunPath(
  input: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  host: OriginalRunPlannerHost,
): OriginalRunPlannerResult {
  if ((uint(input.flags) & 0x800) !== 0) {
    check(
      'retreatDistance' in input && typeof host.advanceInDirection === 'function',
      'native800 needs its input distance and LOCATION projection',
    )
    return findOriginalRetreatPath(input, {
      greedy: host.greedy,
      advanceInDirection: (from, direction, distance) => host.advanceInDirection!(from, direction, distance),
    })
  }
  const prefix = findOriginalRunPathPrefix(input, host)
  if (!prefix.needsWeighted) return prefix.path
  const weighted = findOriginalWeightedPath(prefix.request, host.weighted),
    written = [...prefix.path.writtenDirections]
  for (let index = 0; index < weighted.writtenDirections.length; index++)
    written[index] = weighted.writtenDirections[index]!
  return Object.freeze({
    count: Math.min(uint(weighted.count), 8),
    partialCount: prefix.path.partialCount,
    writtenDirections: Object.freeze(written),
  })
}
