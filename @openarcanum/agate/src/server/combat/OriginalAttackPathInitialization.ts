// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalRunPath, OriginalRunNativePoint } from '../authority/OriginalQueuedRun'

function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Original attack path initialization: ' + detail), {
      code: 'UNSUPPORTED_ORIGINAL_ATTACK_PATH_INITIALIZATION',
    })
}
/**426320's admitted numeric bank. This computes no route and grants no slot,
 * Source or actor permission. The defining caller owns the actual path buffer. */
export function initializeOriginalAttackPath(
  path: Pick<OriginalRunPath, 'capacity' | 'maximumSteps' | 'maximumLimit'>,
  from: OriginalRunNativePoint,
  target: OriginalRunNativePoint,
): number {
  const capacity = path.capacity
  check(Number.isInteger(capacity) && capacity > 0 && capacity <= 4096, 'bounded actual path capacity required')
  for (const p of [from, target])
    check(
      Number.isInteger(p.low) &&
        Number.isInteger(p.high) &&
        p.low >= 0 &&
        p.high >= 0 &&
        p.low <= 0xffffffff &&
        p.high <= 0xffffffff,
      'native LOCATION required',
    )
  let maximum = path.maximumSteps,
    limit = path.maximumLimit
  check(
    Number.isInteger(maximum) &&
      maximum >= 0 &&
      maximum <= capacity &&
      Number.isInteger(limit) &&
      limit >= 0 &&
      limit <= capacity,
    'admitted nonnegative maximum fields required',
  )
  const estimate = () => {
    const value = Math.max(Math.abs(from.low - target.low), Math.abs(from.high - target.high)) * 4 + 5
    check(
      Number.isSafeInteger(value) && value <= 0x7fffffff,
      'reached overflowing native estimate requires its diagnostic branch',
    )
    return value
  }
  if (maximum === 0) {
    maximum = estimate()
    if (limit > capacity) limit = capacity
  } else {
    maximum += 5
    if (limit < maximum) {
      if (limit < 1) {
        limit = Math.min(capacity, estimate())
        if (limit < maximum) {
          if (limit < 1) limit = capacity
          else maximum = limit
        }
      } else maximum = limit
    }
  }
  path.maximumSteps = Math.min(capacity, maximum)
  path.maximumLimit = limit
  return path.maximumSteps
}
