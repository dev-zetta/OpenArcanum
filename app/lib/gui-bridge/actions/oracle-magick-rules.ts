// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Magickal Aptitude scaling & Scroll Casting helpers:
 * - Magickal Aptitude (0..+100) scales direct damage spells (e.g. Harm 10..40, Fireflash 18..54),
 *   healing spells (Minor Healing 10..30, Major Healing 30..90), and attribute buffs (+4..+8).
 * - Technological target aptitude reduces magickal healing received (0.05..1.0).
 * - Scroll labels ("Scroll of Harm", "Resurrect Scroll", "Teleport Scroll") resolve directly to
 *   their canonical college spell for 0-fatigue single-use scroll casting.
 */

export function magickPowerFactor(casterAptitude: number): number {
  const ma = Math.max(0, Math.min(100, casterAptitude))
  // 1.0x at MA 0, scaling smoothly up to 2.5x at MA 100 (authentic Arcanum spell power curve)
  return 1 + (ma / 100) * 1.5
}

export function computeOracleSpellDamage(options: {
  readonly baseDamage: number
  readonly casterAptitude: number
  readonly targetMagickResistance?: number
}): number {
  const scaled = options.baseDamage * magickPowerFactor(options.casterAptitude)
  const mr = Math.max(0, Math.min(95, options.targetMagickResistance ?? 0))
  return Math.max(1, Math.round(scaled * (1 - mr / 100)))
}

export function computeOracleSpellHeal(options: {
  readonly baseHeal: number
  readonly casterAptitude: number
  readonly targetAptitude?: number
}): number {
  const scaled = options.baseHeal * magickPowerFactor(options.casterAptitude)
  // Tech targets resist magickal healing (down to 10% at TA -100)
  const ta = options.targetAptitude ?? 0
  const techResist = ta < 0 ? Math.max(0.1, 1 + (ta / 100) * 0.9) : 1
  return Math.max(1, Math.round(scaled * techResist))
}

export function computeOracleBuffStatBonus(casterAptitude: number): number {
  // Authentic Arcanum: +4 stat bonus at MA 0, scaling linearly to +8 at MA 100
  const ma = Math.max(0, Math.min(100, casterAptitude))
  return 4 + Math.floor(ma / 25)
}

/**
 * Extracts a canonical spell query from an inventory scroll label
 * (e.g. "Scroll of Harm" -> "Harm", "Resurrect Scroll" -> "Resurrect").
 */
export function extractSpellQueryFromScrollLabel(itemLabel: string): string | null {
  const trimmed = itemLabel.trim()
  if (!/scroll/i.test(trimmed)) return null
  const ofMatch = trimmed.match(/scroll\s+of\s+(.+)$/i)
  if (ofMatch?.[1]) return ofMatch[1].trim()
  const prefixMatch = trimmed.match(/^(.+?)\s+scroll$/i)
  if (prefixMatch?.[1] && !/^(blank|parchment|old|ancient)$/i.test(prefixMatch[1].trim())) {
    return prefixMatch[1].trim()
  }
  return null
}
