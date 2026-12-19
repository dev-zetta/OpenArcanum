// SPDX-License-Identifier: GPL-3.0-or-later
export interface OriginalProjectileArtReading {
  readonly aid: number
  /** Native502780 leaves the ART number unchanged and reports a range error.
   * Rotation still runs afterwards. This is diagnostic DATA, not a fault. */
  readonly numberRangeExceeded: boolean
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original projectile ART: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_ART' })
}
function nativeWord(value: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native32 ART word required')
  return value >>> 0
}
/** Pure4B6B10 with the reached502700/502710/502780/502930 operations.
 * No ART-file validation, frame change, object write or Source authority.
 * A full502930 family1 rotation is unreachable here:502780 maps that family
 * to zero first. Type6 bypasses502780 and its rotation setter is a no-op. */
export function orientOriginalProjectileArt(input: number, direction: number): OriginalProjectileArtReading {
  const original = nativeWord(input),
    type = original >>> 28
  if (
    typeof direction !== 'number' ||
    !Number.isInteger(direction) ||
    direction < -0x80000000 ||
    direction > 0x7fffffff
  )
    fail('signed32 direction required')
  if (type === 6) return Object.freeze({ aid: original, numberRangeExceeded: false })
  if (type === 0 || type === 1 || type === 2 || type === 12)
    return Object.freeze({ aid: 0, numberRangeExceeded: false })

  const shift = type === 13 ? 20 : type === 5 ? 16 : 19,
    limit = type === 13 ? 256 : type === 5 ? 4096 : 512,
    mask = (limit - 1) << shift,
    number = (original >>> shift) & (limit - 1),
    increment = (direction + ((direction >> 31) & 7)) >> 3,
    next = number + increment,
    numberRangeExceeded = next < 0 || next >= limit
  let aid = numberRangeExceeded ? original : ((original & ~mask) | (next << shift)) >>> 0
  //502930 no-op families and the family9 bit0 sentinel. The earlier number
  //write, including a range diagnostic, is preserved even on these branches.
  if (type === 5 || type === 8 || type === 10 || type === 11 || (type === 9 && (aid & 1) !== 0))
    return Object.freeze({ aid, numberRangeExceeded })

  //Native signed remainder, followed by setter clamp (negative->7, >=8->0).
  const remainder = direction % 8,
    rotation = remainder < 0 ? 7 : remainder,
    rotationShift = type === 9 || type === 14 ? 9 : 11,
    rotationMask = 7 << rotationShift
  aid = ((aid & ~rotationMask) | (rotation << rotationShift)) >>> 0
  if (type === 3) {
    //502D30/502DB0 select these low fields from the rotation pair. Neither
    //operation touches the animation-frame bits. No family1 table is reached.
    const reflected = rotation >> 1 === 1 || rotation >> 1 === 3 ? 1 : 0
    aid = ((aid & ~15) | reflected) >>> 0
    aid = ((aid & ~0x30) | (reflected << 4)) >>> 0
  }
  return Object.freeze({ aid, numberRangeExceeded })
}
