// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ArcanumBotBrain,
  classifyArcanumEntity,
  type ArcanumBotObservation,
} from '../../../scripts/playtest/arcanum-bot-brain.mts'
import { parseStrategicGoalJson } from '../../../app/lib/gui-bridge/actions/local-llm-bot-advisor.ts'

function baseObs(overrides: Partial<ArcanumBotObservation> = {}): ArcanumBotObservation {
  return {
    nowMs: 1000,
    mapId: 'Arcanum1-024-fixed',
    activeWindow: 'none',
    heroTile: [100, 100],
    hp: 24,
    maxHp: 24,
    fatigue: 30,
    maxFatigue: 30,
    gold: 400,
    unspentPoints: 0,
    knownSpells: [],
    inventory: [{ id: 'salve-1', label: 'Healing Salve', type: 'consumable' }],
    activeDialogue: null,
    openLoot: null,
    openBarter: false,
    entities: [],
    errorCount: 0,
    failedRequestCount: 0,
    ...overrides,
  }
}

describe('Autonomous ArcanumBotBrain (Reactive BT + Utility AI + QA Anomaly Detection)', () => {
  it('prioritizes healing when wounded below 55% HP', () => {
    const brain = new ArcanumBotBrain()
    const res = brain.decide(baseObs({ hp: 10, maxHp: 24 }))
    assert.equal(res.action.kind, 'use-item')
    assert.equal(res.action.itemLabel, 'Healing Salve')
  })

  it('prefers casting offensive spells over melee when Fatigue is high', () => {
    const brain = new ArcanumBotBrain()
    const wolf = {
      id: 'wolf-1',
      name: 'Ailing Wolf',
      type: 'Npc',
      tile: [105, 100] as const,
      distance: 5,
      dead: false,
      category: classifyArcanumEntity({ id: 'wolf-1', name: 'Ailing Wolf', type: 'Npc', dead: false }),
    }
    const res = brain.decide(baseObs({ knownSpells: ['Harm'], entities: [wolf] }))
    assert.equal(res.action.kind, 'cast-spell')
    assert.equal(res.action.spellName, 'Harm')
  })

  it('detects stuck movement and emits automatic unstuck detour', () => {
    const brain = new ArcanumBotBrain()
    const r1 = brain.decide(baseObs({ heroTile: [100, 100] }))
    assert.equal(r1.action.kind, 'walk-delta')
    // Hero didn't move after walk-delta -> stagnant tick 1
    brain.decide(baseObs({ heroTile: [100, 100] }))
    // Still didn't move -> stagnant tick 2 -> logs 'stuck' anomaly + triggers Unstuck:Detour
    const r3 = brain.decide(baseObs({ heroTile: [100, 100] }))
    assert.equal(r3.activeLeaf, 'Unstuck:Detour')
    assert.ok(brain.anomalies.some(a => a.kind === 'stuck'))
  })

  it('detects dialogue loops and empty dead-end dialogues', () => {
    const brain = new ArcanumBotBrain()
    const emptyRes = brain.decide(
      baseObs({ activeDialogue: { npcName: 'Broken NPC', npcText: '...', options: [] } }),
    )
    assert.equal(emptyRes.action.kind, 'close-window')
    assert.ok(brain.anomalies.some(a => a.kind === 'empty_dialogue'))

    const loopObs = baseObs({
      activeDialogue: {
        npcName: 'Looping NPC',
        npcText: 'Hello again!',
        options: [
          { index: 0, text: 'Repeat' },
          { index: 1, text: 'Goodbye' },
        ],
      },
    })
    for (let i = 0; i < 4; i++) brain.decide(loopObs)
    assert.ok(brain.anomalies.some(a => a.kind === 'dialogue_loop'))
  })

  it('parses structured Local LLM strategic goal JSON cleanly', () => {
    const parsed = parseStrategicGoalJson(
      'Sure! {"goal":"talk_to_npc","targetName":"Virgil","reason":"Advance main quest"}',
      5000,
    )
    assert.ok(parsed)
    assert.equal(parsed.goal, 'talk_to_npc')
    assert.equal(parsed.targetName, 'Virgil')
    assert.equal(parsed.source, 'local-llm')
    assert.equal(parseStrategicGoalJson('{"goal":"invalid_goal"}'), null)
  })
})
