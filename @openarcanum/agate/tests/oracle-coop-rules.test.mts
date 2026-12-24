// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  canControlFollower,
  computeSharedPartyXp,
  isShopOpenAtHour,
  isSpellAllowedOnHumanPlayer,
} from '../../../app/lib/gui-bridge/actions/oracle-coop-rules.ts'

describe('Oracle Co-op Party XP, PvP Restrictions & Shopkeeper Schedules (Arcanum 1.0.7.4)', () => {
  it('blocks Charm / Dominate Will on human players while allowing Heal / Resurrect / Harm', () => {
    assert.equal(isSpellAllowedOnHumanPlayer('Dominate Will').allowed, false)
    assert.equal(isSpellAllowedOnHumanPlayer('Charm').allowed, false)
    assert.equal(isSpellAllowedOnHumanPlayer('Resurrect').allowed, true)
    assert.equal(isSpellAllowedOnHumanPlayer('Major Healing').allowed, true)
  })

  it('enforces owner-only follower control', () => {
    assert.equal(canControlFollower('player-1', 'player-1'), true)
    assert.equal(canControlFollower('player-2', 'player-1'), false)
    assert.equal(canControlFollower('player-1', null), true)
  })

  it('enforces 06:00-20:00 merchant hours while keeping innkeepers and gypsy wise women open 24h', () => {
    assert.equal(isShopOpenAtHour(10, 'Tarant Blacksmith').open, true)
    assert.equal(isShopOpenAtHour(23, 'Tarant Blacksmith').open, false)
    assert.equal(isShopOpenAtHour(23, 'Shrouded Hills Innkeeper').open, true)
    assert.equal(isShopOpenAtHour(2, 'Wise Woman').open, true)
  })

  it('shares proximity XP cleanly across living co-op human teammates', () => {
    assert.equal(computeSharedPartyXp(100, 1), 100)
    assert.equal(computeSharedPartyXp(100, 2), 90)
    assert.equal(computeSharedPartyXp(100, 4), 70)
  })
})
