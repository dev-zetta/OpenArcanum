// SPDX-License-Identifier: GPL-3.0-or-later
import {
  findOriginalGreedyPath,
  type OriginalGreedyPathHost,
  type OriginalGreedyPathRequest,
  type OriginalPathPoint,
} from './OriginalGreedyPath'

/** Native path+24 is an INPUT distance here, then a greedy partial-count
 * output. It must not be initialized like the ordinary 41F3C0 dispatcher. */
export interface OriginalRetreatPathRequest extends OriginalGreedyPathRequest {
  readonly retreatDistance: number
}
export interface OriginalRetreatPathHost {
  readonly greedy: OriginalGreedyPathHost
  /**4B90D0's output LOCATION, including the last valid point on failure.
   * Its success result is deliberately ignored by the original caller. */
  advanceInDirection(from: OriginalPathPoint, direction: number, distance: number): OriginalPathPoint
}
export interface OriginalRetreatPathResult {
  readonly count: number
  readonly partialCount: number
  readonly writtenDirections: readonly number[]
  /**41F6C0 overwrites both the destination and flags in its caller's packet. */
  readonly target: OriginalPathPoint
  readonly flags: number
}
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Original retreat path: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_RETREAT_PATH' })
}
function uint(value: unknown): number {
  check(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'DWORD required')
  return value
}
function point(value: OriginalPathPoint): OriginalPathPoint {
  check(
    Array.isArray(value) && value.length === 2 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 0x7fffffff),
    'native low/high map point required',
  )
  return Object.freeze([value[0], value[1]])
}

/** Actual41F6C0. No weighted search, ordinary destination gates or eight-step
 * cap. Repeated greedy calls overwrite a shared buffer, without truncating
 * previous bytes; only count/partialCount describes its accepted prefix.
 * Numeric output alone authorizes no actor, queued action or physical move. */
export function findOriginalRetreatPath(
  input: OriginalRetreatPathRequest,
  host: OriginalRetreatPathHost,
): OriginalRetreatPathResult {
  const from = point(input.from),
    threat = point(input.target),
    actor = Object.freeze({ low: uint(input.actor.low), high: uint(input.actor.high) }),
    maximum = uint(input.maximumSteps),
    requested = input.retreatDistance
  check((actor.low !== 0 || actor.high !== 0) && maximum <= 4096, 'actual mover and bounded native buffer required')
  check(
    Number.isInteger(requested) && requested >= -0x80000000 && requested <= 0x7fffffff,
    'signed32 retreat distance required',
  )
  let flags = uint(input.flags),
    target = threat,
    partialCount = requested
  check((flags & 0x800) !== 0, 'retreat solver flag required')
  flags = (flags & ~0x800) >>> 0
  const written: number[] = [],
    result = (count: number): OriginalRetreatPathResult =>
      Object.freeze({ count, partialCount, writtenDirections: Object.freeze([...written]), target, flags }),
    distance = Math.max(Math.abs(from[0] - threat[0]), Math.abs(from[1] - threat[1]))
  // The early exits retain the cleared800 bit and the caller's input+24.
  if (requested <= distance || distance > 0x7ffffffe) return result(0)
  const toward = host.greedy.directionToward(from, threat)
  check(Number.isInteger(toward) && toward >= 0 && toward < 8, 'native direction0..7 required')
  let bestCount = 0,
    bestTarget: OriginalPathPoint | null = null,
    count = 0
  const greedy = () => {
    const next = findOriginalGreedyPath({ actor, from, target, flags, maximumSteps: maximum }, host.greedy)
    if (next.partialCountWrite !== null) partialCount = next.partialCountWrite
    for (let i = 0; i < next.writtenDirections.length; i++) written[i] = next.writtenDirections[i]!
    return next.count
  }
  for (const offset of [4, 5, 3, 6, 2, 7, 1, 0]) {
    target = point(host.advanceInDirection(from, (toward + offset) % 8, (requested - distance) | 0))
    count = greedy()
    if (count !== 0) break
    if (bestCount < partialCount) {
      bestCount = partialCount
      bestTarget = target
    }
  }
  flags = (flags | 0x800) >>> 0
  if (count === 0 && bestCount > 0) {
    check(bestTarget, 'actual best partial destination required')
    target = bestTarget
    count = greedy()
  }
  return result(count)
}
