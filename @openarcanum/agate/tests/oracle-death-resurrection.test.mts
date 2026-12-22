// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { evaluatePlayerDeathMode } from '../../../app/lib/gui-bridge/actions/oracle-death-rules.ts'

describe('Oracle Death & Co-op Resurrection Flow (Arcanum 1.0.7.4)', () => {
  it('returns alive when hero has positive HP and alive=true', () => {
    const res = evaluatePlayerDeathMode({
      selfActorId: 'player-1',
      heroAlive: true,
      heroHp: 24,
      partyActors: [],
    })
    assert.equal(res.mode, 'alive')
    assert.equal(res.isDead, false)
  })

  it('triggers solo-game-over when solo hero dies with no other living human players', () => {
    const res = evaluatePlayerDeathMode({
      selfActorId: 'player-1',
      heroAlive: false,
      heroHp: 0,
      partyActors: [{ actorId: 'player-1', displayName: 'Merwin', alive: false, hp: 0, isHuman: true }],
    })
    assert.equal(res.mode, 'solo-game-over')
    assert.equal(res.livingOtherPlayers.length, 0)
    assert.equal(res.totalHumanPlayers, 1)
  })

  it('triggers coop-awaiting-resurrection when another connected human player is still alive', () => {
    const res = evaluatePlayerDeathMode({
      selfActorId: 'player-1',
      heroAlive: false,
      heroHp: 0,
      partyActors: [
        { actorId: 'player-1', displayName: 'Merwin', alive: false, hp: 0, isHuman: true },
        { actorId: 'player-2', displayName: 'Gar', alive: true, hp: 32, isHuman: true },
        { actorId: 'npc-virgil', displayName: 'Virgil', alive: true, hp: 28, isHuman: false },
      ],
    })
    assert.equal(res.mode, 'coop-awaiting-resurrection')
    assert.equal(res.livingOtherPlayers.length, 1)
    assert.equal(res.livingOtherPlayers[0]?.displayName, 'Gar')
    assert.equal(res.totalHumanPlayers, 2)
  })

  it('triggers solo-game-over (party wipe) when ALL human players in co-op are dead', () => {
    const res = evaluatePlayerDeathMode({
      selfActorId: 'player-1',
      heroAlive: false,
      heroHp: 0,
      partyActors: [
        { actorId: 'player-1', displayName: 'Merwin', alive: false, hp: 0, isHuman: true },
        { actorId: 'player-2', displayName: 'Gar', alive: false, hp: 0, isHuman: true },
      ],
    })
    assert.equal(res.mode, 'solo-game-over')
    assert.equal(res.livingOtherPlayers.length, 0)
    assert.equal(res.totalHumanPlayers, 2)
  })
})
