// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeFollowerEarnedPoints,
  computeOracleFollowerProgression,
  resolveFollowerSkillSubstitution,
  shouldFollowerAttack,
  shouldFollowerHeal,
} from '../../../app/lib/gui-bridge/actions/oracle-follower-progression.ts'

describe('Oracle Follower Leveling, Auto-Level Schemes & AI Orders (Arcanum 1.0.7.4)', () => {
  it('awards 1 CP per level plus +1 bonus CP on every 5th level', () => {
    assert.equal(computeFollowerEarnedPoints(1, 1), 0)
    assert.equal(computeFollowerEarnedPoints(1, 4), 3)
    assert.equal(computeFollowerEarnedPoints(1, 5), 5) // lv2(+1), lv3(+1), lv4(+1), lv5(+2)
    assert.equal(computeFollowerEarnedPoints(1, 10), 11)
  })

  it('auto-levels Virgil along White Necromantic + Melee/Dodge scheme and upgrades healing tier', () => {
    const lv1 = computeOracleFollowerProgression({
      name: 'Virgil',
      baseLevel: 1,
      heroLevel: 1,
      baseAttributes: { strength: 8, dexterity: 9, constitution: 8, willpower: 9 },
    })
    assert.equal(lv1.level, 1)
    assert.equal(lv1.healSpellName, 'Minor Healing')
    assert.equal(lv1.healAmount, 8)

    const lv8 = computeOracleFollowerProgression({
      name: 'Virgil',
      baseLevel: 1,
      heroLevel: 8,
      baseAttributes: { strength: 8, dexterity: 9, constitution: 8, willpower: 9 },
    })
    assert.equal(lv8.level, 8)
    assert.equal(lv8.spentPoints, 8)
    assert.ok((lv8.skills.melee ?? 0) >= 1)
    assert.ok(lv8.unlockedSpells.includes('Halt Poison'))
    assert.ok(lv8.unlockedSpells.includes('Major Healing'))
    assert.equal(lv8.healSpellName, 'Major Healing')
    assert.ok(lv8.healAmount >= 24)
    assert.equal(lv8.curesPoison, true)
    assert.ok(lv8.meleeDamageBonus > lv1.meleeDamageBonus)
  })

  it('auto-levels Sogg Mead Mug along Heavy Melee STR/CON scheme without healing spells', () => {
    const soggLv10 = computeOracleFollowerProgression({
      name: 'Sogg Mead Mug',
      baseLevel: 2,
      heroLevel: 10,
      baseAttributes: { strength: 13, dexterity: 9, constitution: 12 },
    })
    assert.ok((soggLv10.attributes.strength ?? 0) >= 15)
    assert.ok((soggLv10.skills.melee ?? 0) >= 2)
    assert.equal(soggLv10.healSpellName, null)
    assert.equal(soggLv10.healAmount, 0)
  })

  it('enforces authentic Follow, Back Off (heal-only), and Wait AI orders', () => {
    assert.equal(shouldFollowerAttack('follow'), true)
    assert.equal(shouldFollowerHeal('follow'), true)

    assert.equal(shouldFollowerAttack('back-off'), false)
    assert.equal(shouldFollowerHeal('back-off'), true)

    assert.equal(shouldFollowerAttack('wait'), false)
    assert.equal(shouldFollowerHeal('wait'), false)
  })

  it('delegates pick_locks / heal to a higher-ranked active follower (skipping waiting followers)', () => {
    const delegated = resolveFollowerSkillSubstitution({
      skillKey: 'pick_locks',
      heroRanks: 0,
      heroLevel: 8,
      followers: [{ name: 'Virgil', order: 'follow', baseLevel: 1 }],
    })
    assert.equal(delegated.delegated, true)
    assert.equal(delegated.followerName, 'Virgil')
    assert.ok(delegated.effectiveRanks >= 1)

    const waiting = resolveFollowerSkillSubstitution({
      skillKey: 'pick_locks',
      heroRanks: 0,
      heroLevel: 8,
      followers: [{ name: 'Virgil', order: 'wait', baseLevel: 1 }],
    })
    assert.equal(waiting.delegated, false)
  })
})
