// SPDX-License-Identifier: GPL-3.0-or-later
import {
  foldOriginalResourceEffects,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'
/** Arithmetic over authenticated source terms. This is no actor/stat grant. */
export interface OriginalSourceAptitudeTerms {
  readonly profile: 'original-source-aptitude-terms-v1'
  readonly magicPoints: number
  readonly technologyPoints: number
  readonly race: number
  readonly background: 0
  readonly effects: readonly OriginalResourceEffect[]
}
const signed = (v: number) => {
  if (!Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    throw Error('Original Source aptitude requires signed32')
  return v
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
/**4B0490/4B0740: effective23 before22, then LOCATION/sector adjustment,
 * then effect16 and final -100..100. Native bounds are PE-backed constants;
 * race-specific upper-bound cases do not change16/22/23. */
export function evaluateOriginalSourceAptitude(
  terms: OriginalSourceAptitudeTerms,
  sectorAdjustment: () => number,
): number {
  if (
    terms.profile !== 'original-source-aptitude-terms-v1' ||
    terms.background !== 0 ||
    !Number.isInteger(terms.race) ||
    terms.race < 0 ||
    terms.race > 10
  )
    throw Error('Original Source aptitude terms unavailable')
  const technology = clamp(foldOriginalResourceEffects(signed(terms.technologyPoints), 23, terms.effects), 0, 210),
    magic = clamp(foldOriginalResourceEffects(signed(terms.magicPoints), 22, terms.effects), 0, 210),
    base = (Math.trunc((magic * 50 - technology * 55) / 10) + signed(sectorAdjustment())) | 0
  return clamp(foldOriginalResourceEffects(base, 16, terms.effects), -100, 100)
}
