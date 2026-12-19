// SPDX-License-Identifier: GPL-3.0-or-later
export type OriginalEncumbranceLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6

// Exact file-backed table005B306C, read by0045F960 and consumed by0045F790.
const PERCENTAGES = Object.freeze([15, 30, 45, 60, 75, 90, 100] as const)
const signed32 = (value: number): boolean => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff

/** Arithmetic branch of0045F790 after its genuine PC/NPC selection. This does
 * not establish an actor, effective weight/capacity, or permission to Run.
 * IMUL at0045F7E9 wraps BEFORE signed division by100; equality advances bands.
 * Physical bounds and source/stat/ownership authentication belong to the host. */
export function originalEncumbranceLevel(weight: number, capacity: number): OriginalEncumbranceLevel {
  if (!signed32(weight) || !signed32(capacity)) {
    throw Object.assign(new Error('Original encumbrance: signed32 carrying inputs required'), {
      code: 'UNSUPPORTED_ORIGINAL_ENCUMBRANCE',
    })
  }
  for (let index = 0; index < PERCENTAGES.length; index++) {
    const threshold = Math.trunc(Math.imul(capacity, PERCENTAGES[index]!) / 100)
    if (weight < threshold) return index as OriginalEncumbranceLevel
  }
  return 6
}
