// SPDX-License-Identifier: GPL-3.0-or-later
import { authorityInterestRegions, AUTHORITY_INTEREST_PROFILE } from './AuthorityInterestRegions'
import type { OriginalSpellLocation } from './OriginalSpellAdmission'

export interface AuthorityDialogueVicinity {
  readonly profile: typeof AUTHORITY_INTEREST_PROFILE
  readonly first: OriginalSpellLocation
  readonly last: OriginalSpellLocation
  /** Inclusive, nonoverlapping strips in high/low order. Each retains the
   * existing Source query's21x21 admission limit. */
  readonly strips: readonly Readonly<{ first: OriginalSpellLocation; last: OriginalSpellLocation }>[]
}
function fail(detail: string): never {
  throw Object.assign(new Error('Authority dialogue vicinity: ' + detail), {
    code: 'UNSUPPORTED_AUTHORITY_DIALOGUE_VICINITY',
  })
}
const integer = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 0x7fffffff
/** Server-owned approved-interest policy, shared by local and remote play.
 * Retail440FF0 uses a TIG window; this backend instead uses the existing
 * authoritative1280x900 interest region around the actual controlled PC.
 * Tile-anchor extrema use the inverse of Location.worldToScreen, then round
 * inward to the inclusive integer enclosure. No camera/window input is accepted.
 * This pure projection grants neither map coverage nor query/actor ownership. */
export function authorityDialogueVicinity(
  mapId: string,
  at: OriginalSpellLocation,
  size: Readonly<{ width: number; height: number }>,
): AuthorityDialogueVicinity {
  if (
    !at ||
    !integer(at.low) ||
    !integer(at.high) ||
    !size ||
    !integer(size.width) ||
    !integer(size.height) ||
    size.width < 1 ||
    size.height < 1
  )
    fail('finite Source map dimensions and LOCATION required')
  const maxLow = size.height * 64 - 1,
    maxHigh = size.width * 64 - 1
  if (!integer(maxLow) || !integer(maxHigh) || at.low > maxLow || at.high > maxHigh)
    fail('subject must be inside its Source map')
  const region = authorityInterestRegions(mapId, [
    { actorId: 'controlled-dialogue-player', mapId, location: [at.high, at.low] },
  ])[0]!
  const { x: left, y: top, width, height } = region,
    right = left + width,
    bottom = top + height,
    low = (x: number, y: number) => (y - x / 2) / 40,
    high = (x: number, y: number) => (y + x / 2) / 40,
    clamp = (n: number, max: number) => Math.max(0, Math.min(max, n)),
    first = Object.freeze({
      low: clamp(Math.ceil(low(right, top)), maxLow),
      high: clamp(Math.ceil(high(left, top)), maxHigh),
    }),
    last = Object.freeze({
      low: clamp(Math.floor(low(left, bottom)), maxLow),
      high: clamp(Math.floor(high(right, bottom)), maxHigh),
    }),
    strips: { first: OriginalSpellLocation; last: OriginalSpellLocation }[] = []
  if (first.low > last.low || first.high > last.high) fail('inverted interest enclosure')
  if (first.low !== last.low && first.high !== last.high) {
    for (let high = first.high; high <= last.high; high++)
      for (let low = first.low; low <= last.low; low += 21)
        strips.push(
          Object.freeze({
            first: Object.freeze({ high, low }),
            last: Object.freeze({ high, low: Math.min(last.low, low + 20) }),
          }),
        )
  }
  return Object.freeze({ profile: AUTHORITY_INTEREST_PROFILE, first, last, strips: Object.freeze(strips) })
}
