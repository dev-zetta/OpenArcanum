// SPDX-License-Identifier: GPL-3.0-or-later
/** Quest4C4E60 adds signed DWORDs before stat-base setter4B0980 clamps
 * stat19. The actual world owns the value and the direct follower list. */
export function originalQuestAlignment(
  before: number,
  adjustment: number,
): Readonly<{
  requested: number
  alignment: number
  followerFlags: number
  followerCritterFlags2: number
}> {
  if (
    !Number.isInteger(before) ||
    before < -1000 ||
    before > 1000 ||
    !Number.isInteger(adjustment) ||
    adjustment < -0x80000000 ||
    adjustment > 0x7fffffff
  ) {
    throw Object.assign(new Error('Original quest alignment requires bounded stat19 and signed32 adjustment'), {
      code: 'UNSUPPORTED_ORIGINAL_CAMPAIGN',
    })
  }
  const requested = (before + adjustment) | 0,
    alignment = Math.max(-1000, Math.min(1000, requested))
  return Object.freeze({
    requested,
    alignment,
    followerFlags: alignment === before ? 0 : 0x10000,
    followerCritterFlags2: alignment === before ? 0 : alignment < before ? 0x04000000 : 0x02000000,
  })
}
