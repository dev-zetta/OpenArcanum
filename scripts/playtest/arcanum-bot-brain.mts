// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Closed-Loop Autonomous Arcanum Player & Deep QA Bot Brain.
 *
 * Observes live world state every tick, drives genuine RPG gameplay via a Reactive
 * Behavior Tree + Utility AI (survival, dialogue/quest discovery, combat, looting,
 * door/submap traversal, frontier exploration), and detects real gameplay/UI QA anomalies.
 */
import {
  ActionNode,
  type BtNode,
  ConditionNode,
  compensateUtility,
  inverseLerp01,
  ReactiveSelector,
  ReactiveSequence,
  sigmoid01,
  UtilitySelector,
} from './bot-behavior-tree.mts'

export type ArcanumEntityCategory = 'enemy' | 'npc' | 'corpse' | 'container' | 'item' | 'portal' | 'door' | 'other'

export interface ArcanumBotEntity {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly tile: readonly [number, number]
  readonly distance: number
  readonly dead: boolean
  readonly portalOpen?: boolean
  readonly subMapTarget?: string
  readonly inventoryCount?: number
  readonly category: ArcanumEntityCategory
}

export interface ArcanumBotDialogue {
  readonly npcName: string
  readonly npcText: string
  readonly options: ReadonlyArray<{ readonly index: number; readonly text: string; readonly target?: number }>
}

export interface ArcanumBotObservation {
  readonly nowMs: number
  readonly mapId: string
  readonly activeWindow: string
  readonly heroTile: readonly [number, number]
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
  readonly gold: number
  readonly unspentPoints: number
  readonly knownSpells: readonly string[]
  readonly inventory: ReadonlyArray<{ readonly id: string; readonly label: string; readonly type?: string }>
  readonly activeDialogue: ArcanumBotDialogue | null
  readonly openLoot: { readonly title?: string; readonly itemsCount: number } | null
  readonly openBarter: boolean
  readonly entities: readonly ArcanumBotEntity[]
  readonly errorCount: number
  readonly failedRequestCount: number
}

export type ArcanumBotAction =
  | { readonly kind: 'idle'; readonly reason: string }
  | { readonly kind: 'dialogue-pick'; readonly index: number; readonly reason: string }
  | { readonly kind: 'loot-take-all'; readonly reason: string }
  | { readonly kind: 'close-window'; readonly reason: string }
  | { readonly kind: 'spend-cp'; readonly reason: string }
  | { readonly kind: 'use-item'; readonly itemLabel: string; readonly reason: string }
  | { readonly kind: 'rest'; readonly reason: string }
  | { readonly kind: 'cast-spell'; readonly spellName: string; readonly targetName?: string; readonly reason: string }
  | { readonly kind: 'attack'; readonly targetName: string; readonly targetId: string; readonly reason: string }
  | { readonly kind: 'interact'; readonly targetName: string; readonly targetId: string; readonly reason: string }
  | { readonly kind: 'walk-delta'; readonly dx: number; readonly dy: number; readonly reason: string }

export type QaAnomalyKind =
  | 'stuck'
  | 'dialogue_loop'
  | 'empty_dialogue'
  | 'loot_stuck'
  | 'combat_no_progress'
  | 'renderer_error'
  | 'failed_request'

export interface QaAnomaly {
  readonly kind: QaAnomalyKind
  readonly tick: number
  readonly mapId: string
  readonly tile: readonly [number, number]
  readonly detail: string
}

export interface ArcanumBotStats {
  ticks: number
  moves: number
  attacks: number
  spellsCast: number
  interactions: number
  dialoguesPicked: number
  lootsTaken: number
  healsUsed: number
  unstucks: number
  exploredCells: number
}

const HOSTILE_NAME_RE =
  /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|beast|demon|elemental|bandit|ogre|golem|orc|thief|rogue/i

export function classifyArcanumEntity(raw: {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly dead?: boolean
  readonly subMapTarget?: string
}): ArcanumEntityCategory {
  if (raw.subMapTarget) return 'portal'
  if (raw.type === 'Portal') return 'door'
  if (raw.type === 'Container') return 'container'
  if (raw.type === 'Npc') {
    if (raw.dead) return 'corpse'
    if (HOSTILE_NAME_RE.test(raw.name)) return 'enemy'
    return 'npc'
  }
  if (/^(Weapon|Armor|Food|Generic|Gold|Ammo|Key|Scroll|Written)$/i.test(raw.type)) return 'item'
  return 'other'
}

interface Blackboard {
  nowMs: number
  obs: ArcanumBotObservation
  nearestEnemy: ArcanumBotEntity | null
  nearestCorpseOrContainer: ArcanumBotEntity | null
  nearestItem: ArcanumBotEntity | null
  nearestNpc: ArcanumBotEntity | null
  nearestDoorOrPortal: ArcanumBotEntity | null
  healItem: { readonly id: string; readonly label: string } | null
  offensiveSpell: string | null
  healSpell: string | null
  action: ArcanumBotAction
  activeLeaf: string
}

export class ArcanumBotBrain {
  readonly #tree: BtNode<Blackboard>
  readonly #combatUtility: UtilitySelector<Blackboard>
  readonly #visitedCells = new Set<string>()
  readonly #talkedNpcs = new Set<string>()
  readonly #lootedIds = new Set<string>()
  readonly #interactedIds = new Set<string>()
  readonly #blacklistedIds = new Set<string>()
  readonly #anomalies: QaAnomaly[] = []
  readonly stats: ArcanumBotStats = {
    ticks: 0,
    moves: 0,
    attacks: 0,
    spellsCast: 0,
    interactions: 0,
    dialoguesPicked: 0,
    lootsTaken: 0,
    healsUsed: 0,
    unstucks: 0,
    exploredCells: 0,
  }

  #lastMapId = ''
  #lastTile: readonly [number, number] | null = null
  #stagnantMoveTicks = 0
  #lastActionKind: ArcanumBotAction['kind'] = 'idle'
  #dialogueSigCount = 0
  #lastDialogueSig = ''
  #lootOpenTicks = 0
  #attackTargetId = ''
  #attackRepeatCount = 0
  #lastErrorCount = 0
  #lastFailedReqCount = 0
  #exploreAngleIdx = 0

  constructor() {
    this.#combatUtility = new UtilitySelector<Blackboard>('CombatUtility', [
      {
        name: 'CastOffensiveSpell',
        score: bb => {
          if (!bb.nearestEnemy || !bb.offensiveSpell) return 0
          const ft01 = inverseLerp01(bb.obs.fatigue, 4, Math.max(1, bb.obs.maxFatigue))
          const dist01 = inverseLerp01(bb.nearestEnemy.distance, 14, 1.5)
          return compensateUtility(ft01 * dist01 * 0.92, 2)
        },
        execute: bb => {
          const enemy = bb.nearestEnemy!
          this.stats.spellsCast++
          bb.activeLeaf = `Cast:${bb.offensiveSpell}`
          bb.action = {
            kind: 'cast-spell',
            spellName: bb.offensiveSpell!,
            targetName: enemy.name,
            reason: `cast ${bb.offensiveSpell} at ${enemy.name} (dist ${enemy.distance.toFixed(1)})`,
          }
          return 'success'
        },
      },
      {
        name: 'AttackHostile',
        score: bb => {
          if (!bb.nearestEnemy) return 0
          const hp01 = sigmoid01(bb.obs.hp / Math.max(1, bb.obs.maxHp), 8, 0.25)
          const dist01 = inverseLerp01(bb.nearestEnemy.distance, 16, 1)
          return compensateUtility(hp01 * dist01 * 0.9, 2)
        },
        execute: bb => {
          const enemy = bb.nearestEnemy!
          this.stats.attacks++
          bb.activeLeaf = `Attack:${enemy.name}`
          bb.action = {
            kind: 'attack',
            targetName: enemy.name,
            targetId: enemy.id,
            reason: `engage ${enemy.name} (dist ${enemy.distance.toFixed(1)})`,
          }
          return 'success'
        },
      },
    ])

    this.#tree = new ReactiveSelector<Blackboard>('ArcanumBotRoot', [
      // 1. Handle open Loot modal
      new ReactiveSequence('HandleOpenLoot', [
        new ConditionNode('IsLootOpen', bb => bb.obs.openLoot !== null || bb.obs.activeWindow === 'loot'),
        new ActionNode('TakeAllLoot', bb => {
          this.stats.lootsTaken++
          bb.activeLeaf = 'Loot:TakeAll'
          bb.action = { kind: 'loot-take-all', reason: `loot ${bb.obs.openLoot?.title ?? 'container'}` }
          return 'success'
        }),
      ]),

      // 2. Handle active NPC dialogue (avoid loops & empty dead-ends)
      new ReactiveSequence('HandleDialogue', [
        new ConditionNode('IsDialogueActive', bb => bb.obs.activeDialogue !== null),
        new ActionNode('PickDialogueOption', bb => {
          const dlg = bb.obs.activeDialogue!
          this.#talkedNpcs.add(dlg.npcName.toLowerCase())
          this.stats.dialoguesPicked++
          if (dlg.options.length === 0) {
            this.recordAnomaly('empty_dialogue', bb.obs, `${dlg.npcName} opened dialogue with 0 options`)
            bb.activeLeaf = 'Dialogue:CloseEmpty'
            bb.action = { kind: 'close-window', reason: 'close empty dialogue' }
            return 'success'
          }
          const recruitIdx = dlg.options.findIndex(o => /join|come with|help|yes|gladly|agree/i.test(o.text))
          const pick = recruitIdx >= 0 ? recruitIdx : this.#dialogueSigCount >= 2 && dlg.options.length > 1 ? dlg.options.length - 1 : 0
          bb.activeLeaf = `Dialogue:${dlg.npcName}[${pick}]`
          bb.action = {
            kind: 'dialogue-pick',
            index: pick,
            reason: `reply to ${dlg.npcName}: "${dlg.options[pick]!.text.slice(0, 40)}"`,
          }
          return 'success'
        }),
      ]),

      // 3. Close stray modals (barter, inventory, character, etc.) so bot keeps exploring
      new ReactiveSequence('CloseStrayModal', [
        new ConditionNode('HasOpenModal', bb => bb.obs.openBarter || (bb.obs.activeWindow !== 'none' && bb.obs.activeWindow !== '')),
        new ActionNode('CloseModal', bb => {
          bb.activeLeaf = `CloseModal:${bb.obs.activeWindow}`
          bb.action = { kind: 'close-window', reason: `close ${bb.obs.activeWindow || 'barter'} modal` }
          return 'success'
        }),
      ]),

      // 4. Survival: heal when wounded or rest when exhausted & safe
      new ReactiveSequence('Survive', [
        new ConditionNode('NeedsHealing', bb => bb.obs.hp / Math.max(1, bb.obs.maxHp) < 0.55),
        new ActionNode('HealSelf', bb => {
          if (bb.healItem) {
            this.stats.healsUsed++
            bb.activeLeaf = `Heal:${bb.healItem.label}`
            bb.action = { kind: 'use-item', itemLabel: bb.healItem.label, reason: `heal with ${bb.healItem.label}` }
            return 'success'
          }
          if (bb.healSpell && bb.obs.fatigue >= 6) {
            this.stats.healsUsed++
            bb.activeLeaf = `HealSpell:${bb.healSpell}`
            bb.action = { kind: 'cast-spell', spellName: bb.healSpell, reason: `cast ${bb.healSpell}` }
            return 'success'
          }
          if (!bb.nearestEnemy || bb.nearestEnemy.distance > 12) {
            this.stats.healsUsed++
            bb.activeLeaf = 'Rest:Recover'
            bb.action = { kind: 'rest', reason: 'rest to recover HP/Fatigue' }
            return 'success'
          }
          return 'failure'
        }),
      ]),

      // 5. Spend unspent Character Points
      new ReactiveSequence('SpendCP', [
        new ConditionNode('HasUnspentCP', bb => bb.obs.unspentPoints > 0),
        new ActionNode('AutoLevel', bb => {
          bb.activeLeaf = 'Progression:SpendCP'
          bb.action = { kind: 'spend-cp', reason: `spend ${bb.obs.unspentPoints} unspent CP` }
          return 'success'
        }),
      ]),

      // 6. Unstuck recovery if move made zero progress
      new ReactiveSequence('Unstuck', [
        new ConditionNode('IsStuck', () => this.#stagnantMoveTicks >= 2),
        new ActionNode('PerformUnstuck', bb => {
          this.#stagnantMoveTicks = 0
          this.stats.unstucks++
          const dirs: ReadonlyArray<readonly [number, number]> = [
            [4, -3],
            [-4, -3],
            [-4, 4],
            [4, 4],
          ]
          const [dx, dy] = dirs[this.stats.unstucks % dirs.length]!
          bb.activeLeaf = 'Unstuck:Detour'
          bb.action = { kind: 'walk-delta', dx, dy, reason: `unstuck detour (${dx},${dy})` }
          return 'success'
        }),
      ]),

      // 7. Combat via Utility AI
      new ReactiveSequence('Combat', [
        new ConditionNode('HasHostile', bb => bb.nearestEnemy !== null && bb.nearestEnemy.distance <= 15),
        this.#combatUtility,
      ]),

      // 8. Loot corpses, containers, or nearby ground items
      new ReactiveSequence('LootNearby', [
        new ConditionNode('HasLootTarget', bb => (bb.nearestCorpseOrContainer ?? bb.nearestItem) !== null),
        new ActionNode('InteractLoot', bb => {
          const t = (bb.nearestCorpseOrContainer ?? bb.nearestItem)!
          this.#lootedIds.add(t.id)
          this.stats.interactions++
          bb.activeLeaf = `Loot:${t.name}`
          bb.action = { kind: 'interact', targetName: t.name, targetId: t.id, reason: `loot/pickup ${t.name}` }
          return 'success'
        }),
      ]),

      // 9. Talk to unvisited NPCs
      new ReactiveSequence('TalkToNpc', [
        new ConditionNode('HasUnvisitedNpc', bb => bb.nearestNpc !== null),
        new ActionNode('TalkNpc', bb => {
          const npc = bb.nearestNpc!
          this.#talkedNpcs.add(npc.name.toLowerCase())
          this.stats.interactions++
          bb.activeLeaf = `Talk:${npc.name}`
          bb.action = { kind: 'interact', targetName: npc.name, targetId: npc.id, reason: `talk to ${npc.name}` }
          return 'success'
        }),
      ]),

      // 10. Open nearby closed door or enter submap portal
      new ReactiveSequence('ExplorePortalOrDoor', [
        new ConditionNode('HasDoorOrPortal', bb => bb.nearestDoorOrPortal !== null),
        new ActionNode('UseDoorOrPortal', bb => {
          const d = bb.nearestDoorOrPortal!
          this.#interactedIds.add(d.id)
          this.stats.interactions++
          bb.activeLeaf = `Traverse:${d.name}`
          bb.action = { kind: 'interact', targetName: d.name, targetId: d.id, reason: `traverse ${d.name}` }
          return 'success'
        }),
      ]),

      // 11. Frontier exploration across unvisited map cells
      new ActionNode('FrontierExplore', bb => {
        const vectors: ReadonlyArray<readonly [number, number]> = [
          [6, 0],
          [0, 6],
          [-6, 0],
          [0, -6],
          [5, 5],
          [-5, 5],
          [-5, -5],
          [5, -5],
        ]
        // Prefer a direction whose destination 4x4 cell hasn't been visited yet
        let chosen = vectors[this.#exploreAngleIdx % vectors.length]!
        for (let k = 0; k < vectors.length; k++) {
          const cand = vectors[(this.#exploreAngleIdx + k) % vectors.length]!
          const cellKey = this.cellKey(bb.obs.mapId, bb.obs.heroTile[0] + cand[0], bb.obs.heroTile[1] + cand[1])
          if (!this.#visitedCells.has(cellKey)) {
            chosen = cand
            this.#exploreAngleIdx = (this.#exploreAngleIdx + k + 1) % vectors.length
            break
          }
        }
        this.stats.moves++
        bb.activeLeaf = 'Explore:Frontier'
        bb.action = {
          kind: 'walk-delta',
          dx: chosen[0],
          dy: chosen[1],
          reason: `frontier walk (${chosen[0]}, ${chosen[1]})`,
        }
        return 'success'
      }),
    ])
  }

  get anomalies(): readonly QaAnomaly[] {
    return this.#anomalies
  }

  private cellKey(mapId: string, x: number, y: number): string {
    return `${mapId}:${Math.floor(x / 4)},${Math.floor(y / 4)}`
  }

  private recordAnomaly(kind: QaAnomalyKind, obs: ArcanumBotObservation, detail: string): void {
    this.#anomalies.push({
      kind,
      tick: this.stats.ticks,
      mapId: obs.mapId,
      tile: obs.heroTile,
      detail,
    })
  }

  decide(obs: ArcanumBotObservation): { readonly action: ArcanumBotAction; readonly activeLeaf: string } {
    this.stats.ticks++

    // Reset map-local stuck memory on map change
    if (obs.mapId !== this.#lastMapId) {
      this.#lastMapId = obs.mapId
      this.#stagnantMoveTicks = 0
      this.#lastTile = obs.heroTile
    }

    // Track explored cells
    const cKey = this.cellKey(obs.mapId, obs.heroTile[0], obs.heroTile[1])
    if (!this.#visitedCells.has(cKey)) {
      this.#visitedCells.add(cKey)
      this.stats.exploredCells = this.#visitedCells.size
    }

    // QA Anomaly Detector #1: Renderer errors / failed asset requests
    if (obs.errorCount > this.#lastErrorCount) {
      this.recordAnomaly('renderer_error', obs, `Renderer errors increased ${this.#lastErrorCount} -> ${obs.errorCount}`)
      this.#lastErrorCount = obs.errorCount
    }
    if (obs.failedRequestCount > this.#lastFailedReqCount) {
      this.recordAnomaly('failed_request', obs, `Failed requests increased ${this.#lastFailedReqCount} -> ${obs.failedRequestCount}`)
      this.#lastFailedReqCount = obs.failedRequestCount
    }

    // QA Anomaly Detector #2: Movement stuck detector
    if (this.#lastActionKind === 'walk-delta' && this.#lastTile) {
      const moved = Math.hypot(obs.heroTile[0] - this.#lastTile[0], obs.heroTile[1] - this.#lastTile[1])
      if (moved < 0.5) {
        this.#stagnantMoveTicks++
        if (this.#stagnantMoveTicks === 2) {
          this.recordAnomaly('stuck', obs, `Hero moved only ${moved.toFixed(2)} tiles across 2 consecutive walk commands`)
        }
      } else {
        this.#stagnantMoveTicks = 0
      }
    }
    this.#lastTile = obs.heroTile

    // QA Anomaly Detector #3: Dialogue loop detection
    if (obs.activeDialogue) {
      const sig = `${obs.activeDialogue.npcName}:${obs.activeDialogue.npcText.slice(0, 60)}`
      if (sig === this.#lastDialogueSig) {
        this.#dialogueSigCount++
        if (this.#dialogueSigCount === 4) {
          this.recordAnomaly('dialogue_loop', obs, `Dialogue stuck repeating node on ${obs.activeDialogue.npcName}`)
        }
      } else {
        this.#lastDialogueSig = sig
        this.#dialogueSigCount = 1
      }
    } else {
      this.#lastDialogueSig = ''
      this.#dialogueSigCount = 0
    }

    // QA Anomaly Detector #4: Loot window stuck open
    if (obs.openLoot) {
      this.#lootOpenTicks++
      if (this.#lootOpenTicks === 3) {
        this.recordAnomaly('loot_stuck', obs, `Loot modal stayed open for 3+ ticks (${obs.openLoot.itemsCount} items left)`)
      }
    } else {
      this.#lootOpenTicks = 0
    }

    // Build sensory blackboard
    const eligible = obs.entities.filter(e => !this.#blacklistedIds.has(e.id))
    const enemies = eligible.filter(e => e.category === 'enemy' && !e.dead).sort((a, b) => a.distance - b.distance)
    const corpsesAndContainers = eligible
      .filter(
        e =>
          (e.category === 'corpse' || e.category === 'container') &&
          !this.#lootedIds.has(e.id) &&
          e.distance <= 14,
      )
      .sort((a, b) => a.distance - b.distance)
    const items = eligible
      .filter(e => e.category === 'item' && !this.#lootedIds.has(e.id) && e.distance <= 12)
      .sort((a, b) => a.distance - b.distance)
    const npcs = eligible
      .filter(
        e =>
          e.category === 'npc' &&
          !e.dead &&
          !this.#talkedNpcs.has(e.name.toLowerCase()) &&
          e.distance <= 14,
      )
      .sort((a, b) => a.distance - b.distance)
    const doorsAndPortals = eligible
      .filter(
        e =>
          (e.category === 'portal' || (e.category === 'door' && !e.portalOpen)) &&
          !this.#interactedIds.has(e.id) &&
          e.distance <= 12,
      )
      .sort((a, b) => a.distance - b.distance)

    const healItem = obs.inventory.find(i => /salve|heal|potion|elixir|bandage/i.test(i.label)) ?? null
    const offensiveSpell = obs.knownSpells.find(s => /harm|fireflash|lightning|jolt|bolt|disintegrate/i.test(s)) ?? null
    const healSpell = obs.knownSpells.find(s => /minor healing|major healing/i.test(s)) ?? null

    const bb: Blackboard = {
      nowMs: obs.nowMs,
      obs,
      nearestEnemy: enemies[0] ?? null,
      nearestCorpseOrContainer: corpsesAndContainers[0] ?? null,
      nearestItem: items[0] ?? null,
      nearestNpc: npcs[0] ?? null,
      nearestDoorOrPortal: doorsAndPortals[0] ?? null,
      healItem,
      offensiveSpell,
      healSpell,
      action: { kind: 'idle', reason: 'no matching branch' },
      activeLeaf: 'idle',
    }

    this.#tree.tick(bb, 500)
    this.#lastActionKind = bb.action.kind

    // QA Anomaly Detector #5: Attacking same enemy repeatedly without killing/progress
    if (bb.action.kind === 'attack') {
      if (bb.action.targetId === this.#attackTargetId) {
        this.#attackRepeatCount++
        if (this.#attackRepeatCount === 8) {
          this.recordAnomaly('combat_no_progress', obs, `Attacked ${bb.action.targetName} 8 times without defeating it`)
          this.#blacklistedIds.add(bb.action.targetId)
        }
      } else {
        this.#attackTargetId = bb.action.targetId
        this.#attackRepeatCount = 1
      }
    }

    return { action: bb.action, activeLeaf: bb.activeLeaf }
  }
}
