// SPDX-License-Identifier: GPL-3.0-or-later
// Exact arithmetic from the verified a07f9ac1 executable: stat16 (004B0740 /
// 004B0490), item power (004614A0 / 00461540), SCR91 (004496F8).
const i32 = (value: number): number => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw new Error('Expected a signed 32-bit magick/technology value')
  return value
}
const trunc = (value: number): number => Math.trunc(value) || 0
const clamp = (value: number, minimum: number, maximum: number): number => Math.max(minimum, Math.min(maximum, value))

/** Supply EFFECTIVE stat22/23, after their own effects/clamps. This function
 * does not guess missing spell/race/sector state or apply arbitrary effects. */
export function originalMagicTechAptitude(
  magicPoints: number,
  technologyPoints: number,
  sectorAdjustment: number,
): number {
  if (
    !Number.isInteger(magicPoints) ||
    magicPoints < 0 ||
    magicPoints > 210 ||
    !Number.isInteger(technologyPoints) ||
    technologyPoints < 0 ||
    technologyPoints > 210
  )
    throw new Error('Expected effective original magick/technology points')
  return clamp((trunc((magicPoints * 50 - technologyPoints * 55) / 10) + i32(sectorAdjustment)) | 0, -100, 100)
}

/** Native item power uses signed addition and truncates toward zero before
 * clamping to the interval between zero and the item's complexity. A null
 * aptitude means an attested NONCRITTER, not an unknown critter. */
export function originalItemEffectivePower(complexity: number, aptitude: number | null): number {
  i32(complexity)
  if (aptitude === null) return complexity
  i32(aptitude)
  const power = trunc(((complexity + aptitude) | 0) / 2)
  return complexity < 0 ? clamp(power, complexity, 0) : clamp(power, 0, complexity)
}

export function originalItemEffectiveness(complexity: number, aptitude: number | null): number {
  i32(complexity)
  if (complexity === 0) return 100
  return trunc(Math.imul(originalItemEffectivePower(complexity, aptitude), 100) / complexity)
}

/** SCR91 uses IMUL/ADD followed by signed division. Its +50 rounding term is
 * literal even for negative/overflowed values; floating multiplication would
 * silently change original script behavior at signed32 boundaries. */
export function originalAdjustedItemPower(value: number, effectiveness: number): number {
  return trunc(((Math.imul(i32(value), i32(effectiveness)) + 50) | 0) / 100)
}
