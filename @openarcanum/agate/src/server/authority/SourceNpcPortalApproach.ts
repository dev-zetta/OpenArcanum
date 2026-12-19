// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatLocation } from '../combat/OriginalCombatContext'

function integer(value: number, maximum: number): number {
  if (!Number.isInteger(value) || value < 0 || value > maximum)
    throw Object.assign(new Error('Source NPC Portal approach: bounded unsigned value required'), {
      code: 'UNSUPPORTED_SOURCE_NPC_PORTAL_APPROACH',
    })
  return value
}

/** Server-owned NPC tasks request endpoint omission independently of a local
 * input controller. Their path adapter still verifies the complete final edge. */
export function sourceNpcPortalTaskFlags(flags: number): number {
  return (integer(flags, 0xffffffff) | 0x4000) >>> 0
}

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
/** The ordinary native solver has already checked every accepted edge. Omit
 * its destination only when this exposed batch actually reaches it. A full
 * eight-step intermediate batch must retain all eight steps. This arithmetic
 * grants no actor, target, query or movement authority. */
export function sourceNpcPortalApproachCount(
  from: OriginalCombatLocation,
  target: OriginalCombatLocation,
  count: number,
  directions: readonly number[],
): number {
  integer(count, 8)
  if (count === 0) return 0
  let low = integer(from.low, 0x7fffffff),
    high = integer(from.high, 0x7fffffff)
  const targetLow = integer(target.low, 0x7fffffff),
    targetHigh = integer(target.high, 0x7fffffff)
  for (let index = 0; index < count; index++) {
    const direction = integer(directions[index]!, 7),
      vector = vectors[direction]!
    low = integer(low + vector[0], 0x7fffffff)
    high = integer(high + vector[1], 0x7fffffff)
  }
  return low === targetLow && high === targetHigh ? count - 1 : count
}
