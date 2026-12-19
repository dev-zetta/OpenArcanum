// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalNearTraversal } from '../authority/OriginalFollowerPolicy'
export type OriginalTalkSourceType = 'Pc' | 'Npc'
export type OriginalTalkTilePosition = readonly [number, number]
export class OriginalDialogueRangeError extends Error {
  readonly code = 'INVALID_DIALOGUE_RANGE'
  constructor(message: string) {
    super(`Original dialogue range: ${message}`)
    this.name = 'OriginalDialogueRangeError'
  }
}
function position(value: unknown): asserts value is OriginalTalkTilePosition {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every(coordinate => Number.isSafeInteger(coordinate) && coordinate >= 0 && coordinate <= 0xffffffff)
  ) {
    throw new OriginalDialogueRangeError('Expected an unsigned original tile pair')
  }
}
/** Supplied EXE location_dist0x4B96F0 returns max(abs(axis deltas)). Runtime
 * coordinates transpose the original axes, which preserves this distance. */
export function originalTalkDistance(from: OriginalTalkTilePosition, to: OriginalTalkTilePosition): number {
  position(from)
  position(to)
  return Math.max(Math.abs(from[0] - to[0]), Math.abs(from[1] - to[1]))
}
/** Original AG_TALK state4 at0x5A81D0 invokes0x42AE10, which compares distance
 * strictly below ai_max_dialog_distance0x4AFBB0. Its player_is_pc_obj0x40DA20
 * test selects5 for source PC type15,10 otherwise. This supported source scope
 * accepts only PC/NPC critters. The predicate does not test movement or LOS;
 * the authority separately validates speaker availability and world identity. */
export function originalTalkInRange(
  sourceType: OriginalTalkSourceType,
  from: OriginalTalkTilePosition,
  to: OriginalTalkTilePosition,
): boolean {
  if (sourceType !== 'Pc' && sourceType !== 'Npc')
    throw new OriginalDialogueRangeError('Unsupported original Talk source type')
  return originalTalkDistance(from, to) < (sourceType === 'Pc' ? 5 : 10)
}

/** Talk's initially distant branch captures Near range1 (5A81D0 row6,
 * 44DD80→42BEA0); 425130 uses inclusive tile distance, then425840's typed
 * floor/first-Wall predicate. Probe only the actual reached pose: planning
 * endpoints must never speculatively execute portal permission/Unlock. */
export function originalTalkApproachInRange(
  from: OriginalTalkTilePosition,
  to: OriginalTalkTilePosition,
  probe: () => OriginalNearTraversal,
): boolean {
  if (originalTalkDistance(from, to) > 1) return false
  if (typeof probe !== 'function')
    throw new OriginalDialogueRangeError('Original Talk approach requires native Near geometry')
  const value = probe()
  if (
    !value ||
    typeof value.targetBlocked !== 'boolean' ||
    !Number.isSafeInteger(value.cost) ||
    value.cost < 0 ||
    typeof value.blockerPresent !== 'boolean' ||
    !Number.isSafeInteger(value.blockerType) ||
    value.blockerType < -1 ||
    value.blockerType > 17
  ) {
    throw new OriginalDialogueRangeError('Original Talk approach returned unsupported native Near geometry')
  }
  return !value.targetBlocked && !((value.cost !== 0 || value.blockerPresent) && value.blockerType === 0)
}
