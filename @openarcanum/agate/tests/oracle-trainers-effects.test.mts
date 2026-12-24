// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveNpcTrainerCatalog,
  selectBestTrainableSkill,
} from '../../../app/lib/gui-bridge/actions/oracle-skill-trainers.ts'
import {
  aggregateActiveEffectModifiers,
  resolveOracleConsumableEffect,
} from '../../../app/lib/gui-bridge/actions/oracle-timed-effects.ts'

describe('Oracle NPC Skill Trainers & Timed Consumable / Maintained Spell Effects (Arcanum 1.0.7.4)', () => {
  it('routes Apprentice (100g, rank>=1) and Expert (500g, rank>=3) skill training by NPC specialist role', () => {
    const ristezze = resolveNpcTrainerCatalog('Ristezze')
    assert.equal(ristezze.maxTier, 'apprentice')
    assert.ok(ristezze.skills.includes('haggle'))

    const docRoberts = resolveNpcTrainerCatalog('Doc Roberts')
    assert.equal(docRoberts.maxTier, 'expert')
    assert.ok(docRoberts.skills.includes('heal'))

    const canTrainApprentice = selectBestTrainableSkill({
      npcName: 'Ristezze',
      heroGold: 400,
      skills: { haggle: { ranks: 1, training: 'none' } },
    })
    assert.equal(canTrainApprentice.eligible, true)
    assert.equal(canTrainApprentice.skillId, 'haggle')
    assert.equal(canTrainApprentice.targetTier, 'apprentice')
    assert.equal(canTrainApprentice.fee, 100)

    const blockedByRank = selectBestTrainableSkill({
      npcName: 'Doc Roberts',
      heroGold: 800,
      skills: { heal: { ranks: 2, training: 'apprentice' } },
    })
    assert.equal(blockedByRank.eligible, false)
    assert.match(blockedByRank.reason ?? '', /3 rank/)
  })

  it('scales Tech salves down on high Magickal Aptitude and Magick potions down on high Tech Aptitude', () => {
    const salveTechHero = resolveOracleConsumableEffect('Healing Salve', -60)
    const salveMageHero = resolveOracleConsumableEffect('Healing Salve', 80)
    assert.equal(salveTechHero.hpRestore, 20)
    assert.ok(salveMageHero.hpRestore < salveTechHero.hpRestore)

    const potionMageHero = resolveOracleConsumableEffect('Greater Healing Potion', 70)
    const potionTechHero = resolveOracleConsumableEffect('Greater Healing Potion', -80)
    assert.equal(potionMageHero.hpRestore, 48)
    assert.ok(potionTechHero.hpRestore < potionMageHero.hpRestore)
  })

  it('aggregates timed therapeutics (Revitalizer, Muscle Maker, Wine) and stacked maintained spells (Strength of Earth)', () => {
    const rev = resolveOracleConsumableEffect('Revitalizer', 0)
    assert.ok(rev.timedBuff)
    const agg = aggregateActiveEffectModifiers(
      [
        {
          ...rev.timedBuff!,
          id: 'buff-1',
          expiresAtMs: 50000,
        },
      ],
      ['Strength of Earth', 'Strength of Earth', 'Shield of Protection'],
      10000,
    )
    // Revitalizer (+2 ST) + 2x Strength of Earth (+8 ST) = +10 ST
    assert.equal(agg.statDeltas.strength, 10)
    assert.equal(agg.statDeltas.dexterity, 2)
    assert.equal(agg.acBonus, 10)
    assert.equal(agg.drBonus, 20)
  })
})
