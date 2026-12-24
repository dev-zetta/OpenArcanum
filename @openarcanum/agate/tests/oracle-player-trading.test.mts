// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PlayerTradeLedger, type TradeableActorState } from '../src/shared/character/PlayerTradeSession.ts'

function makeActor(id: string, name: string, gold: number, itemName: string): TradeableActorState {
  return {
    actorId: id,
    name,
    alive: true,
    hitPoints: 24,
    gold,
    inventory: [
      {
        id: `${id}-item-1`,
        name: itemName,
        category: 'weapon',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 10,
        baseValue: 80,
        identified: true,
      },
    ],
  }
}

describe('Authoritative Multiplayer Player-to-Player Trade Ledger', () => {
  it('resets BOTH ready locks whenever either player modifies an offer (anti-scam protection)', () => {
    const ledger = new PlayerTradeLedger()
    const p1 = makeActor('p1', 'Merwin', 400, 'Fine Rapier')
    const p2 = makeActor('p2', 'Gar', 250, 'Healing Salve')

    const prop = ledger.proposeTrade(p1, p2)
    assert.equal(prop.ok, true)

    ledger.updateOffer(p1, { gold: 100, itemIds: ['p1-item-1'] })
    const r1 = ledger.setReady('p1', true, p1, p2)
    assert.equal(r1.settled, false)
    assert.equal(r1.session?.initiator.ready, true)

    // Partner changes offer -> p1's ready lock MUST reset to false!
    const changed = ledger.updateOffer(p2, { gold: 25 })
    assert.equal(changed.ok, true)
    assert.equal(changed.session?.initiator.ready, false)
    assert.equal(changed.session?.partner.ready, false)
  })

  it('atomically swaps gold and inventory items once both players lock ready', () => {
    const ledger = new PlayerTradeLedger()
    const p1 = makeActor('p1', 'Merwin', 400, 'Fine Rapier')
    const p2 = makeActor('p2', 'Gar', 250, 'Arcane Ring')

    ledger.proposeTrade(p1, p2)
    ledger.updateOffer(p1, { gold: 100, itemIds: ['p1-item-1'] })
    ledger.updateOffer(p2, { gold: 20, itemIds: ['p2-item-1'] })

    ledger.setReady('p1', true, p1, p2)
    const settled = ledger.setReady('p2', true, p1, p2)
    assert.equal(settled.ok, true)
    assert.equal(settled.settled, true)

    assert.equal(p1.gold, 320) // 400 - 100 + 20
    assert.equal(p2.gold, 330) // 250 - 20 + 100
    assert.deepEqual(
      p1.inventory.map(i => i.name),
      ['Arcane Ring'],
    )
    assert.deepEqual(
      p2.inventory.map(i => i.name),
      ['Fine Rapier'],
    )
    assert.equal(ledger.activeTradeForActor('p1'), null)
  })

  it('fails closed with zero partial mutation if an offered item is removed before settlement', () => {
    const ledger = new PlayerTradeLedger()
    const p1 = makeActor('p1', 'Merwin', 400, 'Fine Rapier')
    const p2 = makeActor('p2', 'Gar', 250, 'Arcane Ring')

    ledger.proposeTrade(p1, p2)
    ledger.updateOffer(p1, { gold: 50, itemIds: ['p1-item-1'] })
    ledger.setReady('p1', true, p1, p2)

    // Simulate item dropped/spent right before p2 confirms
    p1.inventory = []
    const res = ledger.setReady('p2', true, p1, p2)
    assert.equal(res.ok, false)
    assert.equal(res.settled, false)
    assert.equal(p1.gold, 400)
    assert.equal(p2.gold, 250)
  })

  it('supports partial stack-quantity splitting and merges stacks cleanly on the recipient', () => {
    const ledger = new PlayerTradeLedger()
    const p1: TradeableActorState = {
      actorId: 'p1',
      name: 'Jayna',
      alive: true,
      hitPoints: 28,
      gold: 100,
      inventory: [
        {
          id: 'salve-stack',
          name: 'Healing Salve',
          category: 'supply',
          quantity: 5,
          condition: 100,
          maxCondition: 100,
          weight: 4,
          baseValue: 20,
          identified: true,
        },
      ],
    }
    const p2: TradeableActorState = {
      actorId: 'p2',
      name: 'Magnus',
      alive: true,
      hitPoints: 34,
      gold: 150,
      inventory: [
        {
          id: 'existing-salves',
          name: 'Healing Salve',
          category: 'supply',
          quantity: 2,
          condition: 100,
          maxCondition: 100,
          weight: 4,
          baseValue: 20,
          identified: true,
        },
      ],
    }

    ledger.proposeTrade(p1, p2)
    const offer = ledger.updateOffer(p1, { setItemQuantity: { itemId: 'salve-stack', quantity: 3 } })
    assert.equal(offer.ok, true)
    assert.deepEqual(offer.session?.initiator.itemLabels, ['Healing Salve x3'])
    assert.equal(offer.session?.initiator.totalWeight, 12)

    ledger.setReady('p1', true, p1, p2)
    const settled = ledger.setReady('p2', true, p1, p2)
    assert.equal(settled.ok, true)
    assert.equal(settled.settled, true)
    assert.equal(p1.inventory[0]?.quantity, 2)
    assert.equal(p2.inventory.length, 1)
    assert.equal(p2.inventory[0]?.quantity, 5)
  })

  it('rejects settlement with zero partial mutation if recipient carry capacity would be exceeded', () => {
    const ledger = new PlayerTradeLedger()
    const p1 = makeActor('p1', 'Sogg', 100, 'Dwarven Machined Platemail')
    p1.inventory[0]!.weight = 900
    const p2 = makeActor('p2', 'Halfling Thief', 300, 'Lockpicks')
    p2.maxCarryWeight = 500

    ledger.proposeTrade(p1, p2)
    ledger.updateOffer(p1, { itemIds: ['p1-item-1'] })
    ledger.updateOffer(p2, { gold: 200 })

    ledger.setReady('p1', true, p1, p2)
    const res = ledger.setReady('p2', true, p1, p2)
    assert.equal(res.ok, false)
    assert.equal(res.settled, false)
    assert.match(res.error ?? '', /cannot carry/i)
    assert.equal(p1.gold, 100)
    assert.equal(p2.gold, 300)
    assert.equal(p1.inventory.length, 1)
    assert.equal(p2.inventory.length, 1)
  })
})
