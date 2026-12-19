// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalAttackGoalState, type OriginalAttackGoalState } from './OriginalAttackGoalRun'

/** A retained defender may have popped its last frame, or have been freed
 * logically while its original event still owes the post-interrupt callback.
 * These are numeric states only; the World/codec must authenticate the actual
 * common cell, selected event, initial operands and runtime allocation leases. */
export type OriginalNpcAttackLifecycle = 'framed' | 'cancelling' | 'post-interrupt'
export function readOriginalNpcAttackLifecycle(input: OriginalAttackGoalState): OriginalNpcAttackLifecycle {
  const state = readOriginalAttackGoalState(input),
    process = state.process
  if (state.frames.length) {
    if (state.active && (state.flags & 1) !== 0 && (state.frames[0]!.goal === 18 || state.frames[0]!.goal === 19))
      return 'framed'
  } else if (state.active) {
    // The shared VM parser requires the exact last-pop control, flags1|2,
    // callback count and cancel/reverse/finish continuation in this case.
    return 'cancelling'
  } else if (
    state.flags === 0 &&
    process?.phase === 'post-interrupt' &&
    process.origin === 'event' &&
    process.reverseChecked &&
    process.cleanupIndex === -1 &&
    process.callbacks > 0
  ) {
    return 'post-interrupt'
  }
  throw Object.assign(new Error('Original defender attack: invalid retained lifecycle'), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_ATTACK',
  })
}
