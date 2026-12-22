// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyTacticalSpellEffect,
  computeOracleBackstab,
  evaluateFatigueUnconsciousness,
  rollOracleCritHitEffect,
  rollOracleCritMissEffect,
} from '../../../app/lib/gui-bridge/actions/oracle-combat-mechanics.ts'

describe('Oracle Advanced Combat & Tactical Spell Mechanics', () => {
  it('computes Backstab multiplier and auto-crit for Prowling melee blade attacks', () => {
    const noProwl = computeOracleBackstab({
      prowling: false,
      isMeleeWeapon: true,
      isDaggerOrSword: true,
      backstabRanks: 5,
      backstabTraining: 'master',
    })
    assert.equal(noProwl.triggered, false)
    assert.equal(noProwl.damageMultiplier, 1)

    const masterBs = computeOracleBackstab({
      prowling: true,
      isMeleeWeapon: true,
      isDaggerOrSword: true,
      backstabRanks: 5,
      backstabTraining: 'master',
    })
    assert.equal(masterBs.triggered, true)
    assert.equal(masterBs.damageMultiplier, 3)
    assert.equal(masterBs.guaranteedCrit, true)
  })

  it('rolls deterministic Critical Hit and Critical Miss table outcomes', () => {
    assert.equal(rollOracleCritHitEffect(10).kind, 'knockdown')
    assert.equal(rollOracleCritHitEffect(35).kind, 'stun')
    assert.equal(rollOracleCritHitEffect(60).kind, 'armor-sunder')
    assert.equal(rollOracleCritHitEffect(90).kind, 'cripple')

    assert.equal(rollOracleCritMissEffect(10).kind, 'slip-prone')
    assert.equal(rollOracleCritMissEffect(45).kind, 'self-hit')
    assert.equal(rollOracleCritMissEffect(70).kind, 'weapon-wear')
    assert.equal(rollOracleCritMissEffect(95).kind, 'fumble')
  })

  it('enforces Fatigue = 0 Unconsciousness and hysteresis recovery above 5', () => {
    assert.equal(evaluateFatigueUnconsciousness(0, false), true)
    assert.equal(evaluateFatigueUnconsciousness(3, true), true)
    assert.equal(evaluateFatigueUnconsciousness(6, true), false)
    assert.equal(evaluateFatigueUnconsciousness(4, false), false)
  })

  it('classifies tactical & persistent Arcanum spells accurately', () => {
    assert.equal(classifyTacticalSpellEffect('Wall of Fire')?.kind, 'wall-hazard')
    assert.equal(classifyTacticalSpellEffect('Entangle')?.kind, 'entangle')
    assert.equal(classifyTacticalSpellEffect('Dominate Will')?.kind, 'charm')
    assert.equal(classifyTacticalSpellEffect('Invisibility')?.kind, 'invisibility')
    assert.equal(classifyTacticalSpellEffect('Tempus Fugit')?.kind, 'haste')
    assert.equal(classifyTacticalSpellEffect('Reflective Shield')?.kind, 'reflective-shield')
    assert.equal(classifyTacticalSpellEffect('Resurrect')?.kind, 'resurrect')
  })
})
