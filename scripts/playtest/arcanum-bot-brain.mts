// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Closed-Loop Autonomous Arcanum Player & Deep QA Bot Brain (v2).
 *
 * Observes live world state every tick, drives genuine RPG gameplay via a Reactive
 * Behavior Tree + Curve-Based Utility AI + Tile NavGrid A-star & Frontier BFS + Optional
 * Local LLM Strategic & Dialogue Advisor, and detects real gameplay/UI QA anomalies.
 */
import {
  ActionNode,
  type BtNode,
  ConditionNode,
  CooldownNode,
  compensateUtility,
  inverseLerp01,
  ReactiveSelector,
  ReactiveSequence,
  sigmoid01,
  UtilitySelector,
} from './bot-behavior-tree.mts'
import { ArcanumBotNavGrid, type TilePoint } from './bot-nav-grid.mts'

export type ArcanumEntityCategory =
  | 'enemy'
  | 'npc'
  | 'teammate'
  | 'corpse'
  | 'container'
  | 'item'
  | 'portal'
  | 'door'
  | 'other'

export type ArcanumBotMode = 'solo' | 'coop' | 'explore'

export interface ArcanumBotStrategicGoal {
  readonly goal:
    | 'talk_to_npc'
    | 'fight_enemies'
    | 'loot_items'
    | 'enter_portal'
    | 'open_door'
    | 'barter'
    | 'rest'
    | 'explore'
  readonly targetName?: string
  readonly reason: string
  readonly issuedAtMs: number
}

export interface ArcanumBotEntity {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly tile: readonly [number, number]
  readonly distance: number
  readonly dead: boolean
  readonly portalOpen?: boolean
  readonly locked?: boolean
  readonly subMapTarget?: string
  readonly inventoryCount?: number
  readonly category: ArcanumEntityCategory
}

export interface ArcanumBotDialogue {
  readonly npcName: string
  readonly npcText: string
  readonly options: ReadonlyArray<{ readonly index: number; readonly text: string; readonly target?: number }>
}

export interface ArcanumBotInventoryItem {
  readonly id: string
  readonly label: string
  readonly type?: string
  readonly equipped?: boolean
}

export interface ArcanumBotFollowerState {
  readonly id: string
  readonly name: string
  readonly hp: number
  readonly maxHp: number
  readonly distance?: number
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
  readonly inventory: ReadonlyArray<ArcanumBotInventoryItem>
  readonly activeDialogue: ArcanumBotDialogue | null
  readonly openLoot: { readonly title?: string; readonly itemsCount: number } | null
  readonly openBarter: boolean
  readonly entities: readonly ArcanumBotEntity[]
  readonly errorCount: number
  readonly failedRequestCount: number
  /** Optional enriched RPG state (backward-compatible). */
  readonly activeQuests?: readonly string[]
  readonly followers?: readonly ArcanumBotFollowerState[]
  readonly combatMode?: 'realtime' | 'turn-based'
  readonly ap?: number
  readonly strategicGoal?: ArcanumBotStrategicGoal | null
  readonly dialogueAdviceIndex?: number | null
}

export type ArcanumBotAction =
  | { readonly kind: 'idle'; readonly reason: string }
  | { readonly kind: 'dialogue-pick'; readonly index: number; readonly reason: string }
  | { readonly kind: 'loot-take-all'; readonly reason: string }
  | { readonly kind: 'close-window'; readonly reason: string }
  | { readonly kind: 'spend-cp'; readonly reason: string }
  | { readonly kind: 'use-item'; readonly itemLabel: string; readonly itemId?: string; readonly reason: string }
  | { readonly kind: 'equip-item'; readonly itemLabel: string; readonly itemId: string; readonly reason: string }
  | { readonly kind: 'rest'; readonly reason: string }
  | { readonly kind: 'end-turn'; readonly reason: string }
  | { readonly kind: 'cast-spell'; readonly spellName: string; readonly targetName?: string; readonly reason: string }
  | { readonly kind: 'attack'; readonly targetName: string; readonly targetId: string; readonly reason: string }
  | { readonly kind: 'interact'; readonly targetName: string; readonly targetId: string; readonly reason: string }
  | { readonly kind: 'walk-to'; readonly x: number; readonly y: number; readonly reason: string }
  | { readonly kind: 'walk-delta'; readonly dx: number; readonly dy: number; readonly reason: string }

export type QaAnomalyKind =
  | 'stuck'
  | 'dialogue_loop'
  | 'empty_dialogue'
  | 'loot_stuck'
  | 'combat_no_progress'
  | 'turn_based_ap_deadlock'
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
  techItemsUsed: number
  equips: number
  retreats: number
  interactions: number
  dialoguesPicked: number
  lootsTaken: number
  healsUsed: number
  unstucks: number
  llmGoalsFollowed: number
  exploredCells: number
}

const HOSTILE_NAME_RE =
  /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|beast|demon|elemental|bandit|ogre|golem|orc|thief|rogue/i
const HEAL_ITEM_RE = /salve|heal|potion|elixir|bandage|fatigue/i
const THROWN_TECH_RE = /grenade|molotov|dynamite|flash|stun|explosive|boomerang|chakram/i
const GEAR_TYPE_RE = /^(Weapon|Armor)$/i
const QUEST_ITEM_RE = /ring|key|letter|note|scroll|medallion|amulet|tome|book|pass|permit|gem|stone/i
const COOP_FOLLOW_DIST = 9

export function classifyArcanumEntity(raw: {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly dead?: boolean
  readonly subMapTarget?: string
  readonly isTeammate?: boolean
}): ArcanumEntityCategory {
  if (raw.isTeammate) return 'teammate'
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
  mode: ArcanumBotMode
  enemies: readonly ArcanumBotEntity[]
  nearestEnemy: ArcanumBotEntity | null
  nearestCorpseOrContainer: ArcanumBotEntity | null
  nearestItem: ArcanumBotEntity | null
  nearestNpc: ArcanumBotEntity | null
  nearestDoorOrPortal: ArcanumBotEntity | null
  nearestTeammate: ArcanumBotEntity | null
  woundedFollower: ArcanumBotFollowerState | null
  healItem: ArcanumBotInventoryItem | null
  thrownItem: ArcanumBotInventoryItem | null
  unequippedGear: ArcanumBotInventoryItem | null
  offensiveSpell: string | null
  healSpell: string | null
  action: ArcanumBotAction
  activeLeaf: string
}

export class ArcanumBotBrain {
  #mode: ArcanumBotMode
  #navGrid: ArcanumBotNavGrid | null = null
  #autoNavGrid = true
  readonly #tree: BtNode<Blackboard>
  readonly #combatUtility: UtilitySelector<Blackboard>
  readonly #visitedCells = new Set<string>()
  readonly #talkedNpcs = new Set<string>()
  readonly #lootedIds = new Set<string>()
  readonly #interactedIds = new Set<string>()
  readonly #equippedItemIds = new Set<string>()
  readonly #blacklistedIds = new Set<string>()
  readonly #rememberedEntities = new Map<string, ArcanumBotEntity>()
  readonly #anomalies: QaAnomaly[] = []
  readonly stats: ArcanumBotStats = {
    ticks: 0,
    moves: 0,
    attacks: 0,
    spellsCast: 0,
    techItemsUsed: 0,
    equips: 0,
    retreats: 0,
    interactions: 0,
    dialoguesPicked: 0,
    lootsTaken: 0,
    healsUsed: 0,
    unstucks: 0,
    llmGoalsFollowed: 0,
    exploredCells: 0,
  }

  #lastMapId = ''
  #lastTile: readonly [number, number] | null = null
  #lastWalkTarget: TilePoint | null = null
  #stagnantMoveTicks = 0
  #lastActionKind: ArcanumBotAction['kind'] = 'idle'
  #dialogueSigCount = 0
  #lastDialogueSig = ''
  #lootOpenTicks = 0
  #attackTargetId = ''
  #attackRepeatCount = 0
  #zeroApTicks = 0
  #lastErrorCount = 0
  #lastFailedReqCount = 0
  #exploreAngleIdx = 0
  #lastQuestSig = ''
  #questMemoryInitialized = false

  constructor(options: { readonly mode?: ArcanumBotMode; readonly navGrid?: ArcanumBotNavGrid | null } = {}) {
    this.#mode = options.mode ?? 'solo'
    if (options.navGrid !== undefined) {
      this.#navGrid = options.navGrid
      this.#autoNavGrid = options.navGrid === null
    }

    this.#combatUtility = new UtilitySelector<Blackboard>(
      'CombatUtility',
      [
        {
          name: 'CombatHealSelfOrAlly',
          score: bb => {
            const heroHpRatio = bb.obs.hp / Math.max(1, bb.obs.maxHp)
            const allyHpRatio = bb.woundedFollower
              ? bb.woundedFollower.hp / Math.max(1, bb.woundedFollower.maxHp)
              : 1
            const worstRatio = Math.min(heroHpRatio, allyHpRatio)
            if (worstRatio >= 0.45) return 0
            if (!bb.healItem && (!bb.healSpell || bb.obs.fatigue < 6)) return 0
            // Steep sigmoid urgency as HP drops toward 0
            return compensateUtility(sigmoid01(1 - worstRatio, 10, 0.55) * 0.98, 1)
          },
          execute: bb => {
            this.stats.healsUsed++
            if (bb.woundedFollower && bb.healSpell && bb.obs.fatigue >= 6) {
              bb.activeLeaf = `CombatHealAlly:${bb.woundedFollower.name}`
              bb.action = {
                kind: 'cast-spell',
                spellName: bb.healSpell,
                targetName: bb.woundedFollower.name,
                reason: `heal wounded follower ${bb.woundedFollower.name} with ${bb.healSpell}`,
              }
              return 'success'
            }
            if (bb.healItem) {
              bb.activeLeaf = `CombatHeal:${bb.healItem.label}`
              bb.action = {
                kind: 'use-item',
                itemLabel: bb.healItem.label,
                itemId: bb.healItem.id,
                reason: `emergency heal with ${bb.healItem.label}`,
              }
              return 'success'
            }
            bb.activeLeaf = `CombatHealSpell:${bb.healSpell}`
            bb.action = {
              kind: 'cast-spell',
              spellName: bb.healSpell!,
              reason: `emergency cast ${bb.healSpell}`,
            }
            return 'success'
          },
        },
        {
          name: 'CastOffensiveSpell',
          score: bb => {
            if (!bb.nearestEnemy || !bb.offensiveSpell) return 0
            const ft01 = inverseLerp01(bb.obs.fatigue, 4, Math.max(1, bb.obs.maxFatigue))
            const dist01 = inverseLerp01(bb.nearestEnemy.distance, 14, 1.5)
            const multiBonus = bb.enemies.length >= 2 ? 0.96 : 0.92
            return compensateUtility(ft01 * dist01 * multiBonus, 2)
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
          name: 'UseTechOrThrownItem',
          score: bb => {
            if (!bb.nearestEnemy || !bb.thrownItem) return 0
            if (bb.nearestEnemy.distance < 2.5 || bb.nearestEnemy.distance > 11) return 0
            const range01 = inverseLerp01(bb.nearestEnemy.distance, 11, 3)
            const crowd01 = bb.enemies.length >= 2 ? 0.95 : 0.65
            return compensateUtility(range01 * crowd01 * 0.9, 2)
          },
          execute: bb => {
            const item = bb.thrownItem!
            this.stats.techItemsUsed++
            bb.activeLeaf = `TechItem:${item.label}`
            bb.action = {
              kind: 'use-item',
              itemLabel: item.label,
              itemId: item.id,
              reason: `use ${item.label} against ${bb.nearestEnemy!.name}`,
            }
            return 'success'
          },
        },
        {
          name: 'TacticalRetreatOrKite',
          score: bb => {
            if (!bb.nearestEnemy) return 0
            const hpRatio = bb.obs.hp / Math.max(1, bb.obs.maxHp)
            if (hpRatio >= 0.35 || bb.nearestEnemy.distance > 2.8) return 0
            // Prefer retreating if we have no immediate heal and enemy is in melee range
            if (bb.healItem || (bb.healSpell && bb.obs.fatigue >= 6)) return 0
            const danger01 = inverseLerp01(bb.nearestEnemy.distance, 3.2, 0.8)
            const lowHp01 = sigmoid01(1 - hpRatio, 10, 0.65)
            return compensateUtility(danger01 * lowHp01 * 0.94, 2)
          },
          execute: bb => {
            const enemy = bb.nearestEnemy!
            this.stats.retreats++
            this.stats.moves++
            bb.activeLeaf = 'Combat:TacticalRetreat'
            const dx = bb.obs.heroTile[0] - enemy.tile[0]
            const dy = bb.obs.heroTile[1] - enemy.tile[1]
            const len = Math.hypot(dx, dy) || 1
            const stepX = Math.round((dx / len) * 4) || 3
            const stepY = Math.round((dy / len) * 4) || -3
            const targetX = bb.obs.heroTile[0] + stepX
            const targetY = bb.obs.heroTile[1] + stepY
            const safe = this.#navGrid?.findNearestWalkableTile(targetX, targetY, 3)
            if (safe) {
              this.#lastWalkTarget = safe
              bb.action = {
                kind: 'walk-to',
                x: safe.x,
                y: safe.y,
                reason: `kite/retreat from ${enemy.name} to [${safe.x},${safe.y}]`,
              }
            } else {
              this.#lastWalkTarget = { x: targetX, y: targetY }
              bb.action = {
                kind: 'walk-delta',
                dx: stepX,
                dy: stepY,
                reason: `kite/retreat from ${enemy.name} (${stepX},${stepY})`,
              }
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
      ],
      0.06,
    )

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

      // 2. Handle active NPC dialogue (prefer LLM advice, else heuristic, avoiding loops & dead-ends)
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
          const advised = bb.obs.dialogueAdviceIndex
          let pick: number
          if (typeof advised === 'number' && Number.isInteger(advised) && advised >= 0 && advised < dlg.options.length) {
            pick = advised
          } else {
            const recruitIdx = dlg.options.findIndex(o => /join|come with|help|yes|gladly|agree/i.test(o.text))
            pick =
              recruitIdx >= 0
                ? recruitIdx
                : this.#dialogueSigCount >= 2 && dlg.options.length > 1
                  ? dlg.options.length - 1
                  : 0
          }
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
        new ConditionNode(
          'HasOpenModal',
          bb => bb.obs.openBarter || (bb.obs.activeWindow !== 'none' && bb.obs.activeWindow !== ''),
        ),
        new ActionNode('CloseModal', bb => {
          bb.activeLeaf = `CloseModal:${bb.obs.activeWindow}`
          bb.action = { kind: 'close-window', reason: `close ${bb.obs.activeWindow || 'barter'} modal` }
          return 'success'
        }),
      ]),

      // 3b. Turn-based 0-AP recovery: end turn cleanly instead of stalling
      new ReactiveSequence('TurnBasedEndTurn', [
        new ConditionNode('IsOutOfAp', bb => bb.obs.combatMode === 'turn-based' && bb.obs.ap !== undefined && bb.obs.ap <= 0),
        new ActionNode('EndTurn', bb => {
          bb.activeLeaf = 'Combat:EndTurn'
          bb.action = { kind: 'end-turn', reason: '0 AP remaining in turn-based combat' }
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
            bb.action = {
              kind: 'use-item',
              itemLabel: bb.healItem.label,
              itemId: bb.healItem.id,
              reason: `heal with ${bb.healItem.label}`,
            }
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

      // 6. Unstuck recovery if move made zero progress (uses NavGrid escape tile when available)
      new ReactiveSequence('Unstuck', [
        new ConditionNode('IsStuck', () => this.#stagnantMoveTicks >= 2),
        new ActionNode('PerformUnstuck', bb => {
          this.#stagnantMoveTicks = 0
          this.stats.unstucks++
          const escape = this.#navGrid?.findEscapeTile(bb.obs.heroTile[0], bb.obs.heroTile[1], this.stats.unstucks)
          if (escape) {
            this.#lastWalkTarget = escape
            bb.activeLeaf = 'Unstuck:Detour'
            bb.action = {
              kind: 'walk-delta',
              dx: escape.x - bb.obs.heroTile[0],
              dy: escape.y - bb.obs.heroTile[1],
              reason: `unstuck nav escape -> [${escape.x},${escape.y}]`,
            }
            return 'success'
          }
          const dirs: ReadonlyArray<readonly [number, number]> = [
            [4, -3],
            [-4, -3],
            [-4, 4],
            [4, 4],
          ]
          const [dx, dy] = dirs[this.stats.unstucks % dirs.length]!
          this.#lastWalkTarget = { x: bb.obs.heroTile[0] + dx, y: bb.obs.heroTile[1] + dy }
          bb.activeLeaf = 'Unstuck:Detour'
          bb.action = { kind: 'walk-delta', dx, dy, reason: `unstuck detour (${dx},${dy})` }
          return 'success'
        }),
      ]),

      // 7. Combat via Curve-Based Utility AI
      new ReactiveSequence('Combat', [
        new ConditionNode('HasHostile', bb => bb.nearestEnemy !== null && bb.nearestEnemy.distance <= 15),
        this.#combatUtility,
      ]),

      // 8. Auto-equip unequipped weapon/armor upgrades
      new ReactiveSequence('AutoEquipGear', [
        new ConditionNode('HasUnequippedGear', bb => bb.unequippedGear !== null),
        new CooldownNode(
          'EquipCooldown',
          2500,
          new ActionNode('EquipGear', bb => {
            const gear = bb.unequippedGear!
            this.#equippedItemIds.add(gear.id)
            this.stats.equips++
            bb.activeLeaf = `Equip:${gear.label}`
            bb.action = {
              kind: 'equip-item',
              itemLabel: gear.label,
              itemId: gear.id,
              reason: `auto-equip ${gear.label}`,
            }
            return 'success'
          }),
        ),
      ]),

      // 9. Optional Local LLM Strategic Goal directive (high-level quest/objective steering)
      new ReactiveSequence('StrategicGoalBranch', [
        new ConditionNode(
          'HasFreshStrategicGoal',
          bb =>
            bb.obs.strategicGoal != null &&
            bb.obs.strategicGoal.goal !== 'explore' &&
            bb.nowMs - bb.obs.strategicGoal.issuedAtMs < 18_000,
        ),
        new ActionNode('ExecuteStrategicGoal', bb => {
          const directive = bb.obs.strategicGoal!
          if (directive.goal === 'rest') {
            this.stats.llmGoalsFollowed++
            bb.activeLeaf = 'LlmGoal:rest'
            bb.action = { kind: 'rest', reason: directive.reason }
            return 'success'
          }
          const match = this.#resolveStrategicTarget(bb, directive)
          if (!match) return 'failure'
          this.stats.llmGoalsFollowed++
          if (directive.goal === 'fight_enemies') {
            this.stats.attacks++
            bb.activeLeaf = `LlmAttack:${match.name}`
            bb.action = { kind: 'attack', targetName: match.name, targetId: match.id, reason: directive.reason }
            return 'success'
          }
          if (match.category === 'npc') this.#talkedNpcs.add(match.name.toLowerCase())
          else if (match.category === 'corpse' || match.category === 'container' || match.category === 'item')
            this.#lootedIds.add(match.id)
          else this.#interactedIds.add(match.id)
          this.stats.interactions++
          bb.activeLeaf = `LlmGoal:${directive.goal}`
          bb.action = { kind: 'interact', targetName: match.name, targetId: match.id, reason: directive.reason }
          return 'success'
        }),
      ]),

      // 10. Co-op mode: regroup with distant teammates
      new ReactiveSequence('CoopRegroup', [
        new ConditionNode(
          'ShouldRegroup',
          bb => bb.mode === 'coop' && bb.nearestTeammate !== null && bb.nearestTeammate.distance > COOP_FOLLOW_DIST,
        ),
        new ActionNode('FollowTeammate', bb => {
          const mate = bb.nearestTeammate!
          this.stats.moves++
          bb.activeLeaf = `Coop:Follow:${mate.name}`
          return this.#steerToward(bb, mate.tile[0], mate.tile[1], `regroup with ${mate.name}`)
        }),
      ]),

      // 11. Loot corpses, containers, or nearby ground items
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

      // 12. Talk to unvisited NPCs (and quest-givers after quest state advances)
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

      // 13. Open nearby closed door or enter submap portal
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

      // 14. Frontier exploration using NavGrid BFS when available, else unvisited cell vectors
      new ActionNode('FrontierExplore', bb => {
        if (this.#navGrid) {
          const frontier = this.#navGrid.findNearestFrontier(
            bb.obs.mapId,
            bb.obs.heroTile[0],
            bb.obs.heroTile[1],
            this.#visitedCells,
            4,
          )
          if (frontier) {
            this.stats.moves++
            bb.activeLeaf = 'Explore:NavFrontier'
            return this.#steerToward(bb, frontier.x, frontier.y, `nav frontier -> [${frontier.x},${frontier.y}]`)
          }
        }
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
        this.#lastWalkTarget = { x: bb.obs.heroTile[0] + chosen[0], y: bb.obs.heroTile[1] + chosen[1] }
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

  get mode(): ArcanumBotMode {
    return this.#mode
  }

  setMode(mode: ArcanumBotMode): void {
    this.#mode = mode
  }

  setNavGrid(grid: ArcanumBotNavGrid | null): void {
    this.#navGrid = grid
    this.#autoNavGrid = grid === null
  }

  get navGrid(): ArcanumBotNavGrid | null {
    return this.#navGrid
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

  #steerToward(bb: Blackboard, goalX: number, goalY: number, reason: string): 'success' {
    let stepX = goalX
    let stepY = goalY
    if (this.#navGrid) {
      const pathRes = this.#navGrid.findPath(bb.obs.heroTile[0], bb.obs.heroTile[1], goalX, goalY, false)
      if (pathRes && pathRes.path.length > 0) {
        const nextWp = pathRes.path[0]!
        stepX = nextWp.x
        stepY = nextWp.y
      }
    }
    const dx = Math.max(-8, Math.min(8, Math.round(stepX - bb.obs.heroTile[0])))
    const dy = Math.max(-8, Math.min(8, Math.round(stepY - bb.obs.heroTile[1])))
    this.#lastWalkTarget = { x: bb.obs.heroTile[0] + dx, y: bb.obs.heroTile[1] + dy }
    bb.action = { kind: 'walk-delta', dx, dy, reason }
    return 'success'
  }

  #resolveStrategicTarget(bb: Blackboard, directive: ArcanumBotStrategicGoal): ArcanumBotEntity | null {
    const allVisible = bb.obs.entities.filter(e => !this.#blacklistedIds.has(e.id))
    const byName = (pool: readonly ArcanumBotEntity[]): ArcanumBotEntity | null => {
      if (!directive.targetName) return pool[0] ?? null
      const needle = directive.targetName.toLowerCase()
      return pool.find(e => e.name.toLowerCase().includes(needle)) ?? pool[0] ?? null
    }
    if (directive.goal === 'fight_enemies') {
      return byName(bb.enemies)
    }
    if (directive.goal === 'talk_to_npc' || directive.goal === 'barter') {
      const npcs = allVisible
        .filter(e => e.category === 'npc' && !e.dead && e.distance <= 18)
        .sort((a, b) => a.distance - b.distance)
      return byName(npcs)
    }
    if (directive.goal === 'loot_items') {
      const loots = allVisible
        .filter(
          e =>
            (e.category === 'corpse' || e.category === 'container' || e.category === 'item') &&
            !this.#lootedIds.has(e.id) &&
            e.distance <= 16,
        )
        .sort((a, b) => a.distance - b.distance)
      return byName(loots)
    }
    if (directive.goal === 'enter_portal' || directive.goal === 'open_door') {
      const portals = allVisible
        .filter(e => (e.category === 'portal' || e.category === 'door') && e.distance <= 16)
        .sort((a, b) => a.distance - b.distance)
      return byName(portals)
    }
    return null
  }

  decide(obs: ArcanumBotObservation): { readonly action: ArcanumBotAction; readonly activeLeaf: string } {
    this.stats.ticks++

    // Reset map-local memory on map change
    if (obs.mapId !== this.#lastMapId) {
      this.#lastMapId = obs.mapId
      this.#stagnantMoveTicks = 0
      this.#lastTile = obs.heroTile
      this.#lastWalkTarget = null
      this.#rememberedEntities.clear()
      if (this.#autoNavGrid) {
        this.#navGrid = ArcanumBotNavGrid.createCentered(obs.heroTile[0], obs.heroTile[1], 64)
      }
    } else if (this.#autoNavGrid && this.#navGrid && !this.#navGrid.inBoundsTile(obs.heroTile[0], obs.heroTile[1])) {
      this.#navGrid = ArcanumBotNavGrid.createCentered(obs.heroTile[0], obs.heroTile[1], 64)
    }

    // Track quest-log / quest-item progression: clear talked-NPC cache when quests advance so bot revisits quest-givers
    const questItems = obs.inventory
      .filter(i => QUEST_ITEM_RE.test(i.label))
      .map(i => i.label)
      .sort()
      .join('|')
    const questSig = `${(obs.activeQuests ?? []).join('|')}::${questItems}`
    if (!this.#questMemoryInitialized) {
      this.#lastQuestSig = questSig
      this.#questMemoryInitialized = true
    } else if (questSig !== this.#lastQuestSig) {
      this.#lastQuestSig = questSig
      this.#talkedNpcs.clear()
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
      this.recordAnomaly(
        'failed_request',
        obs,
        `Failed requests increased ${this.#lastFailedReqCount} -> ${obs.failedRequestCount}`,
      )
      this.#lastFailedReqCount = obs.failedRequestCount
    }

    // QA Anomaly Detector #2: Movement stuck detector + online NavGrid obstacle learning
    if ((this.#lastActionKind === 'walk-delta' || this.#lastActionKind === 'walk-to') && this.#lastTile) {
      const moved = Math.hypot(obs.heroTile[0] - this.#lastTile[0], obs.heroTile[1] - this.#lastTile[1])
      if (moved < 0.5) {
        this.#stagnantMoveTicks++
        if (this.#navGrid && this.#lastWalkTarget) {
          this.#navGrid.setStaticBlocked(this.#lastWalkTarget.x, this.#lastWalkTarget.y, true)
        }
        if (this.#stagnantMoveTicks === 2) {
          this.recordAnomaly(
            'stuck',
            obs,
            `Hero moved only ${moved.toFixed(2)} tiles across 2 consecutive walk commands`,
          )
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
        this.recordAnomaly(
          'loot_stuck',
          obs,
          `Loot modal stayed open for 3+ ticks (${obs.openLoot.itemsCount} items left)`,
        )
      }
    } else {
      this.#lootOpenTicks = 0
    }

    // QA Anomaly Detector #6: Turn-based 0 AP deadlock
    if (obs.combatMode === 'turn-based' && obs.ap !== undefined && obs.ap <= 0) {
      this.#zeroApTicks++
      if (this.#zeroApTicks === 4) {
        this.recordAnomaly('turn_based_ap_deadlock', obs, 'Stuck at 0 AP for 4 consecutive ticks in turn-based mode')
      }
    } else {
      this.#zeroApTicks = 0
    }

    // Remember key entities & update dynamic obstacles on nav grid
    if (this.#navGrid) {
      this.#navGrid.clearDynamicObstacles()
      for (const e of obs.entities) {
        if (e.category === 'portal' || e.category === 'npc' || e.category === 'door') {
          this.#rememberedEntities.set(e.id, e)
        }
        if ((e.category === 'door' && !e.portalOpen && e.locked) || e.category === 'container') {
          this.#navGrid.markDynamicObstacle(e.tile[0], e.tile[1], 0)
        }
      }
    }

    // Build sensory blackboard
    const eligible = obs.entities.filter(e => !this.#blacklistedIds.has(e.id))
    const enemies = eligible.filter(e => e.category === 'enemy' && !e.dead).sort((a, b) => a.distance - b.distance)
    const teammates = eligible.filter(e => e.category === 'teammate' && !e.dead).sort((a, b) => a.distance - b.distance)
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
          (e.category === 'portal' || (e.category === 'door' && !e.portalOpen && !e.locked)) &&
          !this.#interactedIds.has(e.id) &&
          e.distance <= 12,
      )
      .sort((a, b) => a.distance - b.distance)

    const healItem = obs.inventory.find(i => HEAL_ITEM_RE.test(i.label)) ?? null
    const thrownItem = obs.inventory.find(i => THROWN_TECH_RE.test(i.label)) ?? null
    const unequippedGear =
      obs.inventory.find(
        i =>
          i.equipped === false &&
          !this.#equippedItemIds.has(i.id) &&
          typeof i.type === 'string' &&
          GEAR_TYPE_RE.test(i.type),
      ) ?? null
    const offensiveSpell =
      obs.knownSpells.find(s => /harm|fireflash|lightning|jolt|bolt|disintegrate/i.test(s)) ?? null
    const healSpell = obs.knownSpells.find(s => /minor healing|major healing/i.test(s)) ?? null
    const woundedFollower =
      (obs.followers ?? [])
        .filter(f => f.maxHp > 0 && f.hp > 0 && f.hp / f.maxHp < 0.45)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null

    const bb: Blackboard = {
      nowMs: obs.nowMs,
      obs,
      mode: this.#mode,
      enemies,
      nearestEnemy: enemies[0] ?? null,
      nearestCorpseOrContainer: corpsesAndContainers[0] ?? null,
      nearestItem: items[0] ?? null,
      nearestNpc: npcs[0] ?? null,
      nearestDoorOrPortal: doorsAndPortals[0] ?? null,
      nearestTeammate: teammates[0] ?? null,
      woundedFollower,
      healItem,
      thrownItem,
      unequippedGear,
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
