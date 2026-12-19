// SPDX-License-Identifier: GPL-3.0-or-later
/** The admitted Source PC stacks, shared by live ownership and checkpoint DATA
 * validation. Numeric support for another goal does not enroll that goal here. */
export function isOriginalPcActionStack(
  kind: 'attack' | 'item-use' | 'knockdown' | 'pc-turn' | 'pc-move',
  frames: readonly { readonly goal: number }[],
): boolean {
  if (kind === 'pc-move') {
    if (frames.length < 1 || frames.length > 4 || (frames[0]!.goal !== 4 && frames[0]!.goal !== 7)) return false
    if (frames.length === 1) return true
    //50000006 PUSHES failure6; it never replaces the initialized root.
    if (frames[1]!.goal === 53 || frames[1]!.goal === 6) return frames.length === 2
    if (frames[1]!.goal !== 5) return false
    if (frames.length === 2) return true
    if (frames[2]!.goal === 14) return frames.length === 3 || frames[3]!.goal === 11 || frames[3]!.goal === 12
    return frames.length === 3 && (frames[2]!.goal === 6 || frames[2]!.goal === 11 || frames[2]!.goal === 12)
  }
  if (kind === 'pc-turn') return frames.length === 1 && frames[0]!.goal === 53
  if (kind === 'knockdown') return frames.length === 1 && (frames[0]!.goal === 62 || frames[0]!.goal === 63)
  if (kind === 'attack' && frames.length === 1) return frames[0]!.goal === 18 || frames[0]!.goal === 19
  const prefix = kind === 'attack' ? [18, 79, 61] : [40, 8, 61]
  if (frames.length < 1 || frames.length > 5) return false
  if (frames.length >= 4 && frames[3]!.goal === 14)
    return (
      frames.slice(0, 3).every((frame, index) => frame.goal === prefix[index]) &&
      (frames.length === 4 || frames[4]!.goal === 11 || frames[4]!.goal === 12)
    )
  if (frames.length > 4) return false
  return frames.every(
    (frame, index) =>
      (kind === 'attack' && index === frames.length - 1 && frame.goal === 6) ||
      (index === 3 && (frame.goal === 11 || frame.goal === 12)) ||
      frame.goal === prefix[index],
  )
}
