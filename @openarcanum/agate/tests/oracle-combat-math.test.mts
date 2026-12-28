// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeOracleAttackResolution,
  computeOraclePlayerDefense,
  computeOracleSpellResolution,
  oracleArmorClassDifficulty,
  oracleCriticalHitChance,
  oracleCriticalMissChance,
  oracleDodgeEffectiveness,
  oracleItemEffectivenessPercent,
  oracleMeleeDamageRange,
  oracleMeleeEffectiveness,
  oracleResistedDamage,
  oracleStrengthDamageBonus,
} from '../../../app/lib/gui-bridge/actions/oracle-combat-math.ts'

test('Oracle Arcanum.exe 0x4C6333 melee & dodge effectiveness parity', () => {
  // DX 10 caps skill at 11; 5 * 4 + 25 = 45
  assert.equal(oracleMeleeEffectiveness(4, 10, 8), 45)
  // IN >= 20 grants +10 bonus
  assert.equal(oracleMeleeEffectiveness(4, 10, 20), 55)
  // Dodge uses 2 * min(skill, MAX_SKILL[DX]) (0x4C6333 LEA ESI,[EAX+EAX])
  assert.equal(oracleDodgeEffectiveness(8, 10, 8), 16)
  assert.equal(oracleDodgeEffectiveness(15, 10, 20), 32) // capped at 11 => 22 + 10
  assert.equal(oracleCriticalHitChance(60), 3)
  assert.equal(oracleCriticalMissChance(45), 7)
  assert.equal(oracleArmorClassDifficulty(60, 20), 6)
})

test('Oracle Arcanum.exe 0x465F70 Strength damage bonus & 0x4B6860 resistance parity', () => {
  assert.equal(oracleStrengthDamageBonus(8), -1)
  assert.equal(oracleStrengthDamageBonus(10), 0)
  assert.equal(oracleStrengthDamageBonus(14), 4)
  assert.equal(oracleStrengthDamageBonus(20), 20) // doubled at ST 20
  assert.deepEqual(oracleMeleeDamageRange(4, 10, 4, false), [8, 14])
  assert.deepEqual(oracleMeleeDamageRange(4, 10, 40, false), [30, 30]) // capped at 3x baseMax
  assert.equal(oracleResistedDamage(20, 50, false), 10)
  assert.equal(oracleResistedDamage(20, 40, true), 14) // fatigue uses 3/4 DR = 30%
})

test('Oracle Arcanum.exe Magick/Tech aptitude interference parity', () => {
  // Neutral aptitude (0) unlocks 50% of complexity 100 item; +100 MA unlocks 100%
  assert.equal(oracleItemEffectivenessPercent(100, 0), 50)
  assert.equal(oracleItemEffectivenessPercent(100, 100), 100)

  // High-magick character firing a tech firearm suffers high tech-backfire critical miss
  const backfire = computeOracleAttackResolution({
    baseMinDamage: 8,
    baseMaxDamage: 15,
    baseFatigueDamage: 2,
    isRanged: true,
    isTechWeapon: true,
    isUnarmed: false,
    isMagickalWeapon: false,
    attackerSkillRanks: 10,
    attackerStrength: 8,
    attackerDexterity: 10,
    attackerIntelligence: 8,
    attackerAptitude: 90,
    targetArmorClass: 0,
    targetNormalResistance: 0,
    targetDodgeRanks: 0,
    targetDexterity: 8,
    calledShotZone: 'none',
    roll0to99: 50, // inside tech malfunction window (72% malfunction)
  })
  assert.equal(backfire.hit, false)
  assert.equal(backfire.criticalTier, 'critical-miss')
  assert.equal(backfire.techBackfire, true)

  // High-tech character casting spell suffers technological fizzle
  const fizzle = computeOracleSpellResolution({
    baseDamage: 24,
    casterAptitude: -90,
    targetMagicResistance: 0,
    roll0to99: 10,
  })
  assert.equal(fizzle.fizzled, true)
  assert.equal(fizzle.finalDamage, 0)

  // Player Dodge, Armor Class (0x43D880), & Armor DR
  const dodged = computeOraclePlayerDefense(10, 20, 10, 12, 8, 5)
  assert.equal(dodged.dodged, true)
  assert.equal(dodged.finalDamage, 0)
  const mitigated = computeOraclePlayerDefense(10, 40, 0, 8, 8, 50)
  assert.equal(mitigated.dodged, false)
  assert.equal(mitigated.finalDamage, 6)

  // Wearing high Armor Class (AC 70) with 0 Dodge ranks deflects inaccurate enemy attacks (enemyEff=60 -> toHit=39%)
  const acDeflected = computeOraclePlayerDefense(12, 40, 0, 10, 8, 50, {
    playerArmorClass: 70,
    enemyAttackEffectiveness: 60,
  })
  assert.equal(acDeflected.dodged, true)
  assert.equal(acDeflected.outcome, 'missed-ac')
  assert.equal(acDeflected.toHitChance, 39)
  assert.equal(acDeflected.finalDamage, 0)
})
