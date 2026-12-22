// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTurnBasedInitiativeQueue,
  classifyNpcCombatProfile,
  computeFleeStepTile,
  evaluateOracleProwlDetection,
  shouldNpcFlee,
} from '../../../app/lib/gui-bridge/actions/oracle-npc-ai.ts'

describe('Oracle NPC & Follower AI Parity (docs/AI.md / 0x4AB460 / Goal 25)', () => {
  it('evaluates Hearing-before-Sight Prowling detection with light level and training', () => {
    // Running next to an enemy with 0 Prowling triggers Hearing first
    const heard = evaluateOracleProwlDetection({
      prowling: true,
      prowlRanks: 0,
      prowlTraining: 'none',
      distanceTiles: 4,
      observerPerception: 8,
      worldHour: 23,
      running: true,
    })
    assert.equal(heard.detected, true)
    assert.equal(heard.reason, 'heard')

    // Walking at night with 3 ranks + Apprentice stays hidden at 4.5 tiles
    const hiddenNight = evaluateOracleProwlDetection({
      prowling: true,
      prowlRanks: 3,
      prowlTraining: 'apprentice',
      distanceTiles: 4.5,
      observerPerception: 8,
      worldHour: 23,
      running: false,
    })
    assert.equal(hiddenNight.detected, false)
    assert.equal(hiddenNight.reason, 'hidden')

    // Master Prowling remains hidden even at 1.5 tiles in midday
    const masterStealth = evaluateOracleProwlDetection({
      prowling: true,
      prowlRanks: 5,
      prowlTraining: 'master',
      distanceTiles: 1.5,
      observerPerception: 10,
      worldHour: 12,
      running: false,
    })
    assert.equal(masterStealth.detected, false)
  })

  it('classifies ranged archers, gunners, casters, fast beasts, and fearless undead', () => {
    const archer = classifyNpcCombatProfile('Kite Bow Guard')
    assert.equal(archer.role, 'archer')
    assert.equal(archer.projectileKind, 'arrow')
    assert.ok(archer.attackRange >= 8)

    const gunner = classifyNpcCombatProfile('Tarant Sharpshooter')
    assert.equal(gunner.role, 'gunner')
    assert.equal(gunner.projectileKind, 'bullet')

    const mage = classifyNpcCombatProfile('Dark Elf Shaman')
    assert.equal(mage.role, 'caster')
    assert.equal(mage.projectileKind, 'fireball')

    const wolf = classifyNpcCombatProfile('Ailing Wolf')
    assert.equal(wolf.role, 'melee')
    assert.equal(wolf.fearless, false)
    assert.ok(wolf.speed >= 12)

    const zombie = classifyNpcCombatProfile('Rotting Zombie')
    assert.equal(zombie.fearless, true)
    assert.ok(zombie.speed <= 8)
  })

  it('triggers Goal 25 fleeing at <=20% HP for living NPCs but never for fearless undead', () => {
    assert.equal(shouldNpcFlee({ hp: 3, maxHp: 20, fearless: false }), true)
    assert.equal(shouldNpcFlee({ hp: 10, maxHp: 20, fearless: false }), false)
    assert.equal(shouldNpcFlee({ hp: 1, maxHp: 20, fearless: true }), false)

    const fleeTo = computeFleeStepTile([10, 10], [8, 10], 2)
    assert.deepEqual(fleeTo, [12, 10])
  })

  it('orders Turn-Based participants by Speed descending (interleaving followers and enemies)', () => {
    const queue = buildTurnBasedInitiativeQueue([
      { id: 'e-zombie', name: 'Rotting Zombie', kind: 'enemy', speed: 7, distance: 2 },
      { id: 'f-virgil', name: 'Virgil', kind: 'follower', speed: 11, distance: 1 },
      { id: 'e-wolf', name: 'Ailing Wolf', kind: 'enemy', speed: 13, distance: 2 },
      { id: 'f-raven', name: 'Raven', kind: 'follower', speed: 14, distance: 3 },
    ])
    assert.deepEqual(
      queue.map(p => p.name),
      ['Raven', 'Ailing Wolf', 'Virgil', 'Rotting Zombie'],
    )
  })
})
