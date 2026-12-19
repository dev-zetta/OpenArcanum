// SPDX-License-Identifier: GPL-3.0-or-later
import { foldOriginalResourceEffects, type OriginalResourceEffect } from './OriginalCritterResources'

export type OriginalTechnicalDiscipline = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
/** IDs retain native category4 order, independently of manual prototype IDs. */
export const originalTechnicalDisciplines = Object.freeze([
  'anatomical',
  'chemistry',
  'electrical',
  'explosives',
  'gunsmithing',
  'mechanical',
  'smithing',
  'therapeutics',
] as const)
const baseExpertise = Object.freeze([0, 10, 20, 35, 50, 65, 80, 100]) //005B5144
const minimumIntelligence = Object.freeze([0, 5, 8, 11, 13, 15, 17, 19]) //005B5164

/**4B00B0: first read learned degree (4AFE60: fieldDF[17+discipline]), then
 * current effective INT4. Reduce degree until its INT requirement is met;
 * finally fold category4 effects with ignoreInnate=false, without a new clamp.
 * Ports must read the admitted actor and ordered effects in one transaction.
 * This helper grants neither a degree-purchase nor a Source-stat capability. */
export function originalTechnicalExpertise(
  discipline: OriginalTechnicalDiscipline,
  readDegree: (discipline: OriginalTechnicalDiscipline) => number,
  readIntelligence: () => number,
  readEffects: () => readonly OriginalResourceEffect[],
): number {
  if (!Number.isInteger(discipline) || discipline < 0 || discipline > 7)
    throw Object.assign(new Error('Original expertise requires discipline0..7'), { code: 'UNSUPPORTED_OPERATION' })
  let degree = readDegree(discipline)
  if (!Number.isInteger(degree) || degree < 0 || degree > 7)
    throw Object.assign(new Error('Original expertise requires learned degree0..7'), { code: 'UNSUPPORTED_OPERATION' })
  const intelligence = readIntelligence()
  if (!Number.isInteger(intelligence) || intelligence < 1 || intelligence > 0x7fffffff)
    throw Object.assign(new Error('Original expertise requires current effective Intelligence'), {
      code: 'UNSUPPORTED_OPERATION',
    })
  while (intelligence < minimumIntelligence[degree]!) degree--
  return foldOriginalResourceEffects(baseExpertise[degree]!, discipline, readEffects())
}
