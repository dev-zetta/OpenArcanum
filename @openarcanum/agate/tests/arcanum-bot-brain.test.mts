// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ArcanumBotBrain,
  classifyArcanumEntity,
  type ArcanumBotObservation,
} from '../../../scripts/playtest/arcanum-bot-brain.mts'
import { ArcanumBotNavGrid } from '../../../scripts/playtest/bot-nav-grid.mts'
import {
  LocalLlmBotAdvisor,
  parseDialogueChoiceJson,
  parseStrategicGoalJson,
} from '../../../app/lib/gui-bridge/actions/local-llm-bot-advisor.ts'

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
    assert.equal(parseStrategicGoalJson('{"goal":"barter","targetName":"Ristezze","reason":"Sell loot"}')?.goal, 'barter')
    assert.equal(parseStrategicGoalJson('{"goal":"invalid_goal"}'), null)
  })

  it('parses Local LLM dialogue choice JSON and rejects out-of-range indices', () => {
    const choice = parseDialogueChoiceJson('{"index":2,"reason":"Ask about the ring"}', 4)
    assert.deepEqual(choice, { index: 2, reason: 'Ask about the ring' })
    assert.equal(parseDialogueChoiceJson('{"index":5,"reason":"OOB"}', 4), null)
    assert.equal(parseDialogueChoiceJson('{"index":-1}', 4), null)
  })

  it('routes around walls and finds reachable frontiers via ArcanumBotNavGrid', () => {
    // Vertical wall at x=102 from y=98..102 with a gap at y=103
    const blocked: Array<[number, number]> = []
    for (let y = 98; y <= 102; y++) blocked.push([102, y])
    const grid = new ArcanumBotNavGrid({ minX: 95, minY: 95, width: 16, height: 16, blockedTiles: blocked })
    const res = grid.findPath(100, 100, 104, 100, true)
    assert.ok(res && res.reached)
    assert.ok(res.path.length >= 2)
    assert.equal(grid.isWalkableTile(102, 100), false)

    const visited = new Set<string>(['m1:25,25'])
    const frontier = grid.findNearestFrontier('m1', 100, 100, visited, 4)
    assert.ok(frontier)
    assert.equal(grid.isWalkableTile(frontier.x, frontier.y), true)

    const esc = grid.findEscapeTile(101, 100, 1)
    assert.ok(esc)
    assert.equal(grid.isWalkableTile(esc.x, esc.y), true)
  })

  it('honors LLM strategic goal, dialogue advice, quest-revisit memory, auto-equip, and co-op regroup', () => {
    const brain = new ArcanumBotBrain({ mode: 'coop' })
    const virgil = {
      id: 'npc-virgil',
      name: 'Virgil',
      type: 'Npc',
      tile: [103, 100] as const,
      distance: 3,
      dead: false,
      category: 'npc' as const,
    }
    // 1. Strategic goal steers directly to Virgil
    const gRes = brain.decide(
      baseObs({
        nowMs: 2000,
        entities: [virgil],
        strategicGoal: { goal: 'talk_to_npc', targetName: 'Virgil', reason: 'Start quest', issuedAtMs: 1500 },
      }),
    )
    assert.equal(gRes.action.kind, 'interact')
    assert.equal(gRes.activeLeaf, 'LlmGoal:talk_to_npc')

    // 2. Dialogue advice index overrides default regex heuristic
    const dRes = brain.decide(
      baseObs({
        nowMs: 2500,
        activeDialogue: {
          npcName: 'Virgil',
          npcText: 'What do you think?',
          options: [
            { index: 0, text: 'Yes, join me' },
            { index: 1, text: 'Tell me about the ring first' },
          ],
        },
        dialogueAdviceIndex: 1,
      }),
    )
    assert.equal(dRes.action.kind, 'dialogue-pick')
    if (dRes.action.kind === 'dialogue-pick') assert.equal(dRes.action.index, 1)

    // 3. Quest progression clears talkedNpcs so bot revisits Virgil
    const qRes = brain.decide(baseObs({ nowMs: 3000, activeQuests: ['Deliver the Ring'], entities: [virgil] }))
    assert.equal(qRes.action.kind, 'interact')
    assert.equal(qRes.activeLeaf, 'Talk:Virgil')

    // 4. Auto-equips unequipped Weapon
    const eqRes = brain.decide(
      baseObs({
        nowMs: 4000,
        inventory: [{ id: 'sword-1', label: 'Balanced Sword', type: 'Weapon', equipped: false }],
      }),
    )
    assert.equal(eqRes.action.kind, 'equip-item')

    // 5. Regroups with distant teammate in coop mode
    const mate = {
      id: 'player-2',
      name: 'Coop-Bot-2',
      type: 'Player',
      tile: [115, 100] as const,
      distance: 15,
      dead: false,
      category: 'teammate' as const,
    }
    const coopRes = brain.decide(baseObs({ nowMs: 5000, entities: [mate] }))
    assert.equal(coopRes.action.kind, 'walk-delta')
    assert.equal(coopRes.activeLeaf, 'Coop:Follow:Coop-Bot-2')
  })

  it('uses combat Utility AI for tech items, follower healing, tactical retreat, and turn-based 0-AP recovery', () => {
    const brain = new ArcanumBotBrain()
    const wolf = {
      id: 'wolf-1',
      name: 'Ailing Wolf',
      type: 'Npc',
      tile: [101, 100] as const,
      distance: 1.5,
      dead: false,
      category: 'enemy' as const,
    }
    // 1. Tactical retreat when HP < 35%, close enemy, no heals
    const retRes = brain.decide(
      baseObs({
        hp: 5,
        maxHp: 24,
        inventory: [],
        knownSpells: [],
        entities: [wolf],
      }),
    )
    assert.equal(retRes.activeLeaf, 'Combat:TacticalRetreat')

    // 2. Combat heal wounded follower with Minor Healing
    const allyRes = brain.decide(
      baseObs({
        hp: 24,
        maxHp: 24,
        fatigue: 24,
        inventory: [],
        knownSpells: ['Minor Healing'],
        followers: [{ id: 'f-1', name: 'Virgil', hp: 5, maxHp: 24 }],
        entities: [{ ...wolf, distance: 4, tile: [104, 100] as const }],
      }),
    )
    assert.equal(allyRes.action.kind, 'cast-spell')
    assert.equal(allyRes.activeLeaf, 'CombatHealAlly:Virgil')

    // 3. Turn-based 0 AP emits end-turn and detects deadlock after 4 ticks
    for (let i = 0; i < 4; i++) {
      const tbRes = brain.decide(baseObs({ combatMode: 'turn-based', ap: 0 }))
      assert.equal(tbRes.action.kind, 'end-turn')
    }
    assert.ok(brain.anomalies.some(a => a.kind === 'turn_based_ap_deadlock'))
  })

  it('backs off cleanly when LocalLlmBotAdvisor cannot reach endpoint', async () => {
    const advisor = new LocalLlmBotAdvisor({
      endpointUrl: 'http://127.0.0.1:1',
      model: 'test-model',
      timeoutMs: 250,
      maxConsecutiveErrors: 2,
    })
    advisor.enabled = true
    const c1 = await advisor.chooseDialogueOption({
      npcName: 'Virgil',
      npcText: 'Hello',
      options: [{ index: 0, text: 'Hi' }],
    })
    assert.equal(c1, null)
    assert.equal(advisor.backoffDisabled, false)
    const c2 = await advisor.chooseDialogueOption({
      npcName: 'Virgil',
      npcText: 'Hello',
      options: [{ index: 0, text: 'Hi' }],
    })
    assert.equal(c2, null)
    assert.equal(advisor.backoffDisabled, true)
  })
})
