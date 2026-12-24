// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateArmorSizeCompatibility,
  evaluateWeaponMinStrength,
  matchesAmmoInventoryLabel,
  resolveActorBodySize,
} from '../../../app/lib/gui-bridge/actions/oracle-equipment-rules.ts'

describe('Oracle Equipment Size, Minimum Strength & Ammo Rules (Arcanum 1.0.7.4)', () => {
  it('enforces Small / Medium / Large body size compatibility for armor', () => {
    assert.equal(resolveActorBodySize('halfling'), 'small')
    assert.equal(resolveActorBodySize('human'), 'medium')
    assert.equal(resolveActorBodySize('half-ogre'), 'large')

    assert.equal(evaluateArmorSizeCompatibility('halfling', 'Large Plate Mail').compatible, false)
    assert.equal(evaluateArmorSizeCompatibility('half-ogre', 'Small Leather Armor').compatible, false)
    assert.equal(evaluateArmorSizeCompatibility('halfling', 'Small Leather Armor').compatible, true)
    assert.equal(evaluateArmorSizeCompatibility('halfling', 'Smoking Jacket').compatible, true)
  })

  it('computes -5% to-hit penalty per point below weapon Minimum Strength (MS)', () => {
    const weakHero = evaluateWeaponMinStrength(6, 'Great Sword')
    assert.equal(weakHero.meetsRequirement, false)
    assert.equal(weakHero.minStrength, 12)
    assert.equal(weakHero.deficit, 6)
    assert.equal(weakHero.toHitPenaltyPct, 30)

    const strongHero = evaluateWeaponMinStrength(14, 'Great Sword')
    assert.equal(strongHero.meetsRequirement, true)
    assert.equal(strongHero.toHitPenaltyPct, 0)
  })

  it('matches all four Arcanum ammo classes (Bullets, Arrows, Charges, Fuel)', () => {
    assert.equal(matchesAmmoInventoryLabel('bullet', 'Bullets'), true)
    assert.equal(matchesAmmoInventoryLabel('arrow', 'Arrows'), true)
    assert.equal(matchesAmmoInventoryLabel('charge', 'Electrical Charges'), true)
    assert.equal(matchesAmmoInventoryLabel('fuel', 'Fuel'), true)
    assert.equal(matchesAmmoInventoryLabel('charge', 'Bullets'), false)
  })
})
