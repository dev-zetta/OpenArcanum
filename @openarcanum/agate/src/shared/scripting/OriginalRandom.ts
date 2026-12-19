// SPDX-License-Identifier: GPL-3.0-or-later
/** Reviewed original 004CEF00/004CEF50 arithmetic. The 15-bit sample is important:
 * requested intervals wider than 32768 do not produce a uniform full-range draw.
 * This pure helper never owns a process-global seed or mutates its input. */
export type ScriptRandomProfile = 'xorshift32-v1' | 'original-lcg15-v1'
export interface OriginalRandomResult {
  readonly seed: number
  readonly value: number
}
export class OriginalRandomError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_RANDOM'
  constructor(detail: string) {
    super(`Original random: ${detail}`)
    this.name = 'OriginalRandomError'
  }
}
export function originalRandomBetween(seed: number, first: number, last: number): OriginalRandomResult {
  if (
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    ![first, last].every(value => Number.isSafeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)
  )
    throw new OriginalRandomError('expected uint32 seed and signed32 bounds')
  if (first === last) return Object.freeze({ seed, value: first })
  const lower = Math.min(first, last),
    interval = Math.abs(last - first) + 1
  // The source uses signed32 subtraction/increment/division. Overflowing source
  // intervals are intentionally outside this reviewed arithmetic profile.
  if (interval > 0x7fffffff) throw new OriginalRandomError('signed32 interval overflow')
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Object.freeze({ seed: next, value: lower + (((next >>> 8) & 0x7fff) % interval) })
}
