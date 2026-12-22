// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computeOracleGamblingBonus,
  computeOracleHagglePricing,
  computeOracleMaxFollowers,
  computeOracleNpcReaction,
  resolveOracleReactionBand,
} from '../../../app/lib/gui-bridge/actions/oracle-social-economy.ts'

describe('Oracle Social & Economy Rules Parity (Arcanum 1.0.7.4)', () => {
  it('computes initial NPC Reaction from Beauty, Smoking Jacket formal attire (+20), and alignment affinity', () => {
    const smokingJacketHero = computeOracleNpcReaction({
      beauty: 10,
      wearingFormalAttire: true,
      pcAlignment: 30,
      npcAlignment: 25,
    })
    assert.equal(smokingJacketHero.beautyModifier, 8)
    assert.equal(smokingJacketHero.formalAttireBonus, 20)
    assert.equal(smokingJacketHero.alignmentDelta, 10)
    assert.equal(smokingJacketHero.reaction, 88)
    assert.equal(smokingJacketHero.band, 'Friendly')

    const clashedEvilHero = computeOracleNpcReaction({
      beauty: 6,
      wearingFormalAttire: false,
      pcAlignment: -40,
      npcAlignment: 30,
    })
    assert.equal(clashedEvilHero.reaction, 27) // 50 - 8 - 15
    assert.equal(clashedEvilHero.band, 'Suspicious')
    assert.equal(resolveOracleReactionBand(15), 'Hate')
    assert.equal(resolveOracleReactionBand(97), 'Love')

    const halfOrcRival = computeOracleNpcReaction({
      beauty: 8,
      wearingFormalAttire: false,
      pcAlignment: 0,
      npcAlignment: 0,
      pcRace: 'half-orc',
      reputationDelta: -5,
    })
    assert.equal(halfOrcRival.racialDelta, -10)
    assert.equal(halfOrcRival.reputationDelta, -5)
    assert.equal(halfOrcRival.reaction, 35) // 50 - 10 - 5

    const fateForcedLove = computeOracleNpcReaction({
      beauty: 6,
      wearingFormalAttire: false,
      pcAlignment: -40,
      npcAlignment: 30,
      forceGoodReaction: true,
    })
    assert.equal(fateForcedLove.fateBoostApplied, true)
    assert.ok(fateForcedLove.reaction >= 85)
    assert.equal(fateForcedLove.band, 'Friendly')
  })

  it('scales Haggle buy/sell multipliers with ranks, training tier, and merchant reaction', () => {
    const noviceCold = computeOracleHagglePricing({
      haggleRanks: 0,
      haggleTraining: 'none',
      merchantReaction: 30,
    })
    const masterFriendly = computeOracleHagglePricing({
      haggleRanks: 5,
      haggleTraining: 'master',
      merchantReaction: 85,
    })
    assert.ok(masterFriendly.buyMultiplier < noviceCold.buyMultiplier)
    assert.ok(masterFriendly.sellMultiplier > noviceCold.sellMultiplier)
    assert.equal(masterFriendly.merchantAcceptsAnyItem, true)
    assert.equal(masterFriendly.refusesService, false)

    const hatedNovice = computeOracleHagglePricing({
      haggleRanks: 0,
      haggleTraining: 'none',
      merchantReaction: 10,
    })
    assert.equal(hatedNovice.refusesService, true)
  })

  it('enforces authentic Persuasion Max Followers (floor(CH/4) + Expert +1, Master ignores alignment clash)', () => {
    assert.deepEqual(computeOracleMaxFollowers(8, 'none'), { maxFollowers: 2, ignoresAlignmentClash: false })
    assert.deepEqual(computeOracleMaxFollowers(12, 'expert'), { maxFollowers: 4, ignoresAlignmentClash: false })
    assert.deepEqual(computeOracleMaxFollowers(20, 'master'), { maxFollowers: 6, ignoresAlignmentClash: true })
  })

  it('applies Gambling training payout multipliers and item wager eligibility', () => {
    const apprentice = computeOracleGamblingBonus(50, 'apprentice')
    assert.equal(apprentice.payoutMultiplier, 1.0)
    assert.equal(apprentice.bonusRollReduction, 6)
    assert.equal(apprentice.eligibleForItemPrize, false)

    const master = computeOracleGamblingBonus(50, 'master')
    assert.equal(master.payoutMultiplier, 1.5)
    assert.equal(master.eligibleForItemPrize, true)
  })
})
