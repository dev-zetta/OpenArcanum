// SPDX-License-Identifier: GPL-3.0-or-later
import { ModuleScriptHost, type LiveScriptBridge, type LiveScriptExecutionResult } from './ModuleScriptHost'
import {
  DEFAULT_MULTIPLAYER_HOST_RULES,
  MultiplayerPartyLedger,
  sanitizeMultiplayerHostRules,
  type MultiplayerHostRules,
} from '../../shared/character/MultiplayerPvpRules'
import {
  SpatialCombatBubbleLedger,
  pruneAndAppendTacticalPing,
  type ClockworkVendorRecord,
  type DmBroadcastSnapshot,
  type DungeonInstanceResetRecord,
  type RegionalPolarityRecord,
  type TacticalGroundPing,
} from '../../shared/network/PersistentWorldSystems'
import { PlayerTradeLedger } from '../../shared/character/PlayerTradeSession'
import {
  AUTHORITY_PROTOCOL_VERSION,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaFastTravelSnapshot,
  type GameplaySnapshot,
  type BetaNpcPresenceSnapshot,
  type BetaOverlandEncounterSnapshot,
  type BetaRemoteActorPresence,
  type CalledShotZoneKind,
  type CombatModeKind,
} from '../../shared/AuthorityProtocol'
import {
  CHARACTER_BACKGROUNDS,
  CHARACTER_PRESETS,
  STARTING_SHOP_CATALOG,
  getBackgroundById,
  isBackgroundEligible,
  resolveStartingShopPurchase,
  startingGoldForBackground,
} from '../../shared/character/CharacterBackgrounds'
import {
  AUTO_LEVEL_SCHEMES,
  applyAutoLevelScheme,
  applySkillTraining,
  createEmptyTrainingState,
  getAutoLevelScheme,
  type TrainingTierName,
} from '../../shared/character/SkillTrainingAndSchemes'
import {
  type CharacterBasicTrainingTier,
  type CharacterSkillId,
  CHARACTER_SKILL_IDS,
} from '../../shared/character/CharacterSkills'
import { advanceActorExperience } from '../../shared/character/ExperienceLevelTable'
import { type AttributeId, ATTRIBUTE_IDS, type Attributes } from '../../shared/character/NeutralStats'
import {
  CREATION_RACE_KEYS,
  creationGenderAllowed,
  creationMaximums,
  creationRaceAge,
  creationRaceIndex,
  deriveCreatedStats,
  originalCreationAppearance,
  originalStartingAttributes,
} from '../../shared/character/CharacterCreation'
import CharacterRecordsLedger, {
  type ActorCharacterRecordsSnapshot,
  type FateActionKind,
} from '../../shared/character/FateAndRecords'
import TurnBasedCombatScheduler, { type CombatMode } from '../combat/TurnBasedCombatScheduler'
import {
  applyItemWear,
  evaluateRangedAttack,
  repairItemDurability,
  type RangedWeaponKind,
} from '../combat/RangedAndDurabilityCombat'
import {
  applyMedicalHeal,
  calledShotHitPenalty,
  resolveCriticalSuccess,
  resurrectActor,
  type CalledShotZone,
} from '../combat/CalledShotsCriticalsAndDeath'
import { distributeCombatXp } from '../combat/PartyCombatAndAiCoordinator'
import { evaluateAptitudeInterference } from '../../shared/magic/AptitudeAndInterference'
import MagickCastingEngine, { ALL_COLLEGE_SPELLS, getCollegeSpell } from '../../shared/magic/MagickCollegesMatrix'
import {
  ALL_SCHEMATICS,
  TECH_DISCIPLINES,
  craftSchematicAtomically,
  createEmptyTechState,
  learnFoundSchematic,
  learnTechDegree,
  type ActorTechState,
  type TechDisciplineId,
} from '../../shared/magic/TechDisciplinesAndCrafting'
import { payMerchantService, resolveGamblingWager, type MerchantState } from '../trade/MerchantServicesAndGambling'
import TrapRegistry, {
  attemptLockpick,
  attemptPickpocketOrPlant,
  evaluateBackstab,
  evaluateProwlingDetection,
  type LockState,
} from '../stealth/StealthThievingAndTraps'
import {
  ARCANUM_OVERLAND_LOCATIONS,
  OverlandWorldMapService,
  WorldClockAndRestService,
  ambientLightLevelAtHour,
  isShopOpenAtHour,
  type RestActionKind,
} from '../world/WorldTimeAndOverlandTravel'
import CoopDialogueAndQuestCoordinator from '../dialogue/CoopDialogueAndQuestCoordinator'
import GeneralNpcAiAndTravelCoordinator, {
  ARCANUM_FAST_TRAVEL_ROUTES,
  type GeneralNpcRecord,
} from '../ai/GeneralNpcAiAndTravelCoordinator'
import {
  ActorSessionStateStore,
  type ActorSessionRecord,
  type ActorSessionStoreCheckpoint,
} from './ActorSessionStateStore'
import { executeExtendedRpgCommand } from './gameplay-handlers/extended-rpg-handlers'
import { executeCoreCharacterCommand } from './gameplay-handlers/core-character-handlers'
import { executeCombatWorldCommand } from './gameplay-handlers/combat-world-handlers'
import { runWorldTickAutonomy } from './gameplay-handlers/world-tick-autonomy'
import {
  exportExtendedCampaignCheckpoint,
  importExtendedCampaignCheckpoint,
  type BetaExtendedCampaignCheckpoint,
} from './gameplay-handlers/extended-checkpoint'

export const BETA_COMMAND_TYPES = Object.freeze([
  'beta-state',
  'select-hero',
  'apply-background',
  'starting-shop',
  'train-skill',
  'allocate-skill',
  'allocate-attribute',
  'auto-level',
  'award-fate',
  'fate-queue',
  'fate-cancel',
  'fate-consume',
  'set-combat-mode',
  'set-run-mode',
  'invoke-script',
  'script-host-status',
  'start-encounter',
  'end-encounter',
  'end-turn',
  'called-shot',
  'drain-fatigue',
  'use-consumable',
  'adjust-social',
  'drop-ground-item',
  'pickup-ground-item',
  'bash-object',
  'poison-tick',
  'reload-weapon',
  'publish-headline',
  'throw-explosive',
  'refresh-merchant-stock',
  'recruit-follower',
  'dismiss-follower',
  'set-follower-order',
  'evaluate-item-aptitude',
  'evaluate-dialogue-check',
  'identify-gear',
  'consume-tech-charge',
  'evaluate-ending-epilogue',
  'commit-crime',
  'resolve-bounty',
  'use-arcane-item',
  'tick-maintained-spells',
  'degrade-equipment',
  'evaluate-lighting',
  'grant-party-xp',
  'perform-backstab',
  'evaluate-rumors',
  'resolve-damage-resistance',
  'evaluate-pickpocket-risk',
  'evaluate-pagan-altar',
  'evaluate-throwing-range',
  'evaluate-hex-curse',
  'deploy-mechanical-trap',
  'distribute-coop-loot',
  'conjure-spirit',
  'craft-upgrade',
  'evaluate-schedule',
  'cast-telekinesis',
  'evaluate-illusion-defense',
  'snapshot-extended-summary',
  'evaluate-weather',
  'record-reputation',
  'apply-blessing-or-curse',
  'read-written-document',
  'evaluate-college-mastery',
  'command-summoned-ally',
  'evaluate-companion-ai-turn',
  'evaluate-faction-standing',
  'configure-follower-gambits',
  'respec-character',
  'martial-maneuver',
  'combat-bubble',
  'tactical-ping',
  'coop-specialist-assist',
  'clockwork-vendor',
  'shift-regional-polarity',
  'dm-command',
  'ranged-attack',
  'repair-item',
  'heal-target',
  'resurrect',
  'learn-spell',
  'cast-spell',
  'cancel-maintained-spell',
  'identify-item',
  'learn-tech-degree',
  'learn-found-schematic',
  'craft-beta-schematic',
  'grant-blessing',
  'merchant-service',
  'gamble',
  'lockpick',
  'toggle-prowl',
  'pickpocket',
  'spot-traps',
  'disarm-trap',
  'rest',
  'rest-ready',
  'overland-travel',
  'coop-dialogue-open',
  'coop-dialogue-vote',
  'coop-dialogue-close',
  'update-shared-quest',
  'trigger-ending',
  'npc-attack',
  'loot-corpse',
  'fast-travel',
  'resolve-encounter',
  'toggle-portal',
  'adjust-gold',
  'trade-propose',
  'trade-offer',
  'trade-ready',
  'trade-cancel',
  'trade-gift',
  'mp-set-host-rules',
  'mp-party-join',
  'mp-party-disband',
  'pvp-attack',
  'stream-sector',
] as const)

export type BetaCommandType = (typeof BETA_COMMAND_TYPES)[number]

export const BETA_COMMAND_SET = new Set<string>(BETA_COMMAND_TYPES)

export function isBetaCommandType(type: unknown): type is BetaCommandType {
  return typeof type === 'string' && BETA_COMMAND_SET.has(type)
}

export interface BetaCommandContext {
  readonly actorId: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly activePlayerIds: readonly string[]
  readonly activePlayerPositions: ReadonlyMap<
    string,
    { readonly mapId: string; readonly location: readonly [number, number] }
  >
  readonly isMultiplayer: boolean
  readonly nowMs: number
}

export interface BetaRequestedMapTransition {
  readonly destinationLocationId: string
  readonly targetMapId: string
  readonly sectorX: number
  readonly sectorY: number
  readonly tileX?: number
  readonly tileY?: number
}

export interface BetaAuthoritativeMapEntitySeed {
  readonly id: string
  readonly type: string
  readonly name: string
  readonly location: readonly [number, number]
  readonly locked?: boolean
  readonly lockDifficulty?: number
  readonly keyId?: number | null
  readonly trapDifficulty?: number
  readonly hostile?: boolean
  readonly isShopkeeper?: boolean
  readonly maxHp?: number
  readonly xpReward?: number
}

export interface BetaAuthoritativePlayerSync {
  readonly hitPoints?: number
  readonly maxHitPoints?: number
  readonly fatiguePoints?: number
  readonly maxFatigue?: number
  readonly alive?: boolean
  readonly unconscious?: boolean
  readonly level?: number
  readonly experiencePoints?: number
  readonly unspentPoints?: number
  readonly attributes?: Readonly<Record<string, number>>
  readonly gold?: number
}

export interface BetaCommandSuccess {
  readonly ok: true
  readonly result: Record<string, unknown>
  readonly mutated: boolean
  readonly audioCues?: readonly BetaAudioCueEvent[]
  readonly epilogue?: BetaEpilogueSnapshot
  readonly requestedTransition?: BetaRequestedMapTransition
}

export interface BetaCommandFailure {
  readonly ok: false
  readonly code: string
  readonly message: string
}

export type BetaCommandOutcome = BetaCommandSuccess | BetaCommandFailure

export interface GameplayCheckpoint {
  readonly format: 'openarcanum-beta-gameplay'
  readonly version: 1
  readonly combatMode: CombatModeKind
  readonly calendar: { readonly day: number; readonly hour: number; readonly minute: number }
  readonly currentOverlandId: string
  readonly actorStates: ActorSessionStoreCheckpoint
  readonly locks: readonly {
    readonly targetId: string
    readonly difficulty: number
    readonly keyId: number | null
    readonly locked: boolean
    readonly jammed: boolean
  }[]
  readonly sharedQuests: readonly {
    readonly id: string
    readonly title: string
    readonly status: 'active' | 'completed' | 'failed'
    readonly rewardClaimed: boolean
  }[]
  readonly epilogue: BetaEpilogueSnapshot | null
  readonly npcs?: readonly GeneralNpcRecord[]
  readonly activeEncounter?: BetaOverlandEncounterSnapshot | null
  /** Whether Beta-only commands diverged actor state from the World ledgers.
   * Absent in older checkpoints, which restore as diverged (true). */
  readonly touched?: boolean
  readonly recordsSnapshots?: readonly ActorCharacterRecordsSnapshot[]
  readonly scriptState?: {
    readonly flags?: Readonly<Record<string, number>>
    readonly vars?: Readonly<Record<string, number>>
    readonly quests?: Readonly<Record<string, number>>
    readonly storyState?: number
    readonly queuedEndSlides?: readonly number[]
  }
  /** Optional extended RPG campaign state (weather, bounties, blessings, rumors, hexed items, traps, etc.). */
  readonly extended?: BetaExtendedCampaignCheckpoint
  /** Optional authoritative campaign & server ruleset policy (`enhanced` | `vanilla-1074` | `persistent-world`). */
  readonly hostRules?: MultiplayerHostRules
}

/** Initial unspent Character Points of a fresh level-one original character. */
export const FRESH_UNSPENT_POINTS = 5
export const HERO_NAME_PATTERN = /^[^\x00-\x1f\x7f]{1,40}$/
export const HERO_PORTRAIT_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/

export function heroGenderBit(value: unknown): 0 | 1 | null {
  if (value === 0 || value === 1) return value
  if (typeof value !== 'string') return null
  const lower = value.trim().toLowerCase()
  return lower === 'female' ? 0 : lower === 'male' ? 1 : null
}

export function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.trunc(value)))
}

/** Body art identity of an actor's selected hero, or undefined before selection. */
export function heroAppearanceForRecord(
  record: ActorSessionRecord,
): { readonly body: string; readonly gender: 'Male' | 'Female'; readonly artIdentityVersion: 1 } | undefined {
  if (!record.heroSelected) return undefined
  const race = creationRaceIndex(record.race),
    gender = heroGenderBit(record.gender)
  if (race === null || gender === null || !creationGenderAllowed(race, gender)) return undefined
  const appearance = originalCreationAppearance(race, gender)
  return { body: appearance.body, gender: appearance.artGender, artIdentityVersion: 1 }
}

export function trainingTierToNumber(tier: TrainingTierName): CharacterBasicTrainingTier {
  if (tier === 'master') return 3
  if (tier === 'expert') return 2
  if (tier === 'apprentice') return 1
  return 0
}

export function tierNumberToName(tier: CharacterBasicTrainingTier): TrainingTierName {
  if (tier >= 3) return 'master'
  if (tier === 2) return 'expert'
  if (tier === 1) return 'apprentice'
  return 'none'
}

export function toProtocolCombatMode(mode: CombatMode): CombatModeKind {
  return mode === 'real-time' ? 'realtime' : mode
}

export function fromProtocolCombatMode(mode: CombatModeKind): CombatMode {
  return mode === 'realtime' ? 'real-time' : mode
}

export function toCalledShotZone(zone: CalledShotZoneKind): CalledShotZone {
  if (zone === 'head') return 'head'
  if (zone === 'arms') return 'arm'
  if (zone === 'legs') return 'leg'
  return 'torso'
}

export function deterministicRoll(seed: number): number {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0) % 100
}

export function raceNameToIndex(race: string): number {
  const list = ['human', 'dwarf', 'elf', 'half_elf', 'gnome', 'halfling', 'half_orc', 'half_ogre']
  const idx = list.indexOf(race.toLowerCase())
  return idx >= 0 ? idx : 0
}

export default class GameplayRuntime {
  readonly actorStates: ActorSessionStateStore
  readonly _records = new CharacterRecordsLedger()
  readonly _magick = new MagickCastingEngine()
  readonly _partyLedger = new MultiplayerPartyLedger()
  _hostRules: MultiplayerHostRules = DEFAULT_MULTIPLAYER_HOST_RULES
  readonly _traps = new TrapRegistry()
  readonly _locks = new Map<string, LockState>()
  readonly _merchants = new Map<string, MerchantState>()
  readonly _overland = new OverlandWorldMapService()
  readonly _coopDialogue = new CoopDialogueAndQuestCoordinator()
  readonly _npcAi = new GeneralNpcAiAndTravelCoordinator()
  readonly _npcActivities = new Map<string, string>()
  readonly _techStates = new Map<string, ActorTechState>()
  readonly _actorAlignments = new Map<string, number>()
  readonly _npcReactions = new Map<string, number>()
  readonly _groundItems = new Map<
    string,
    { id: string; name: string; weight: number; mapId: string; tile: readonly [number, number] }
  >()
  readonly _objectDurability = new Map<string, { hp: number; maxHp: number; broken: boolean }>()
  readonly _actorPoison = new Map<string, number>()
  readonly _weaponMagazines = new Map<
    string,
    { weaponId: string; ammoKind: 'bullets' | 'arrows' | 'fuel' | 'charges'; loaded: number; capacity: number; reserve: number }
  >()
  readonly _merchantRestockDays = new Map<string, number>()
  readonly _partyFollowers = new Map<
    string,
    Array<{ id: string; name: string; alignment: number; order: 'follow' | 'wait' | 'backoff' | 'attack'; exemptFromCap: boolean }>
  >()
  readonly _identifiedGear = new Set<string>()
  readonly _techCharges = new Map<string, number>()
  readonly _townBounties = new Map<
    string,
    { town: string; bountyGold: number; crimes: string[]; guardsHostile: boolean; witnessCount: number }
  >()
  readonly _arcaneStaffCharges = new Map<string, { itemName: string; charges: number; maxCharges: number }>()
  readonly _activeMaintainedSlots = new Map<string, Array<{ spellName: string; upkeepPerTick: number }>>()
  readonly _equipmentCondition = new Map<string, { itemName: string; condition: number; maxCondition: number; broken: boolean; unbreakable: boolean }>()
  readonly _followerProgression = new Map<string, { name: string; scheme: string; level: number; xp: number; maxHp: number; upgrades: string[] }>()
  readonly _recordedRumors = new Map<string, Array<{ id: string; town: string; text: string; unlockedLocation?: string }>>()
  readonly _paganBlessings = new Map<string, { activeGod: string; circle: 'good' | 'evil' | 'neutral' | 'all-father'; completedAltars: string[] }>()
  readonly _hexedItems = new Map<string, { itemName: string; slot: string; alignmentPenalty: number; cursed: boolean }>()
  readonly _deployedTraps = new Map<string, { trapId: string; trapName: string; mapId: string; tile: readonly [number, number]; damage: number; immobilizeRounds: number; armed: boolean }>()
  _coopLootTurnIndex = 0
  _currentWeather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' = 'clear'
  readonly _tarantianHeadlines: Array<{ id: string; issue: number; title: string; body: string; reputation?: string; publishedDay: number }> = [
    {
      id: 'issue-1-zephyr',
      issue: 1,
      title: 'IFS ZEPHYR DESTROYED IN FLAMES NEAR SHROUDED HILLS!',
      body: 'Witnesses report unknown flying machines attacking the luxury zephyr en route to Tarant. Authorities seek any lone survivor.',
      publishedDay: 1,
    },
  ]
  readonly _earnedReputations = new Map<
    string,
    Array<{ id: string; title: string; description: string; alignmentDelta: number; reactionDelta: number }>
  >()
  readonly _blessingsAndCurses = new Map<
    string,
    Array<{ id: string; kind: 'blessing' | 'curse'; effectId: string; label: string; logText: string; active: boolean }>
  >()
  readonly _readDocuments = new Map<
    string,
    Array<{ id: string; kind: 'book' | 'note' | 'telegram'; title: string; readCount: number; unlockedLocation?: string }>
  >()
  readonly _masteredColleges = new Map<string, string[]>()
  readonly _summonedAllies = new Map<
    string,
    Array<{
      id: string
      name: string
      kind: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid'
      hp: number
      maxHp: number
      attackDamage: number
      upkeepFatigue: number
      order: 'attack' | 'guard' | 'follow' | 'wait'
      active: boolean
    }>
  >()
  readonly _companionAiStates = new Map<
    string,
    Array<{
      name: string
      aptitude: number
      role: 'healer' | 'melee' | 'ranged' | 'mage'
      autoHealEnabled: boolean
      salvesRemaining: number
      manaFatigue: number
      resurrectCount: number
      healsPerformed: number
      attacksPerformed: number
    }>
  >()
  readonly _factionStandings = new Map<
    string,
    Array<{
      factionId: string
      factionName: string
      standing: number
      hostile: boolean
      shopBanned: boolean
      shopPriceMultiplier: number
    }>
  >()
  readonly _combatBubbles = new SpatialCombatBubbleLedger()
  _tacticalPings: TacticalGroundPing[] = []
  readonly _clockworkVendors = new Map<string, ClockworkVendorRecord>()
  readonly _regionalPolarities = new Map<string, RegionalPolarityRecord>()
  readonly _dungeonResets = new Map<string, DungeonInstanceResetRecord>()
  readonly _dmShroudActors = new Set<string>()
  _dmBroadcast: DmBroadcastSnapshot | null = null
  _activeEncounter: BetaOverlandEncounterSnapshot | null = null
  readonly _dialogueSessions = new Map<
    string,
    {
      npcId: string
      speakerActorId: string
      observerActorIds: string[]
      lowIntelligence: boolean
      pendingVote: { branchId: string; prompt: string; options: string[]; votes: Record<string, string> } | null
    }
  >()
  _combatScheduler: TurnBasedCombatScheduler
  _worldClock: WorldClockAndRestService
  _currentOverlandId = 'loc:shrouded-hills'
  _pendingRestProposalId: string | null = null
  _pendingRestReadyActors = new Set<string>()
  _epilogue: BetaEpilogueSnapshot | null = null
  _sharedQuests = new Map<
    string,
    { id: string; title: string; status: 'active' | 'completed' | 'failed'; rewardClaimed: boolean }
  >()
  _tickAccumMs = 0
  _rollCounter = 1
  readonly _playerTrades = new PlayerTradeLedger()
  readonly _globalScriptFlags = new Map<number, boolean>()
  readonly _globalScriptVars = new Map<number, number>()
  readonly _retailQuestStates = new Map<number, number>()
  _storyState = 0
  readonly _queuedEndSlides: number[] = []
  readonly _floatingScriptLines: number[] = []
  _scriptHost: ModuleScriptHost | null = null

  getScriptHost(): ModuleScriptHost {
    if (!this._scriptHost) {
      this._scriptHost = ModuleScriptHost.discoverDefault()
    }
    return this._scriptHost
  }

  setScriptHost(host: ModuleScriptHost): void {
    this._scriptHost?.dispose()
    this._scriptHost = host
  }

  invokeModuleScript(
    actorId: string,
    mapId: string,
    scriptId: string | number,
    entryLine = 0,
    attacheeName = 'Object',
    options?: {
      readonly entityId?: string
      readonly counters?: readonly number[]
      readonly syncFlags?: Readonly<Record<string, number | boolean>>
      readonly syncVars?: Readonly<Record<string, number>>
      readonly syncQuests?: Readonly<Record<string, number>>
      readonly storyState?: number
    },
  ): LiveScriptExecutionResult & {
    readonly mutatedFlags: Readonly<Record<string, number>>
    readonly mutatedVars: Readonly<Record<string, number>>
    readonly mutatedQuests: Readonly<Record<string, number>>
    readonly storyState: number
    readonly floatingLines: readonly number[]
  } {
    const actor = this.actorStates.ensureActor(actorId)
    const rt = this
    if (options?.syncFlags && typeof options.syncFlags === 'object') {
      for (const [k, v] of Object.entries(options.syncFlags)) {
        const fid = Number(k)
        if (Number.isSafeInteger(fid)) rt._globalScriptFlags.set(fid, Boolean(v))
      }
    }
    if (options?.syncVars && typeof options.syncVars === 'object') {
      for (const [k, v] of Object.entries(options.syncVars)) {
        const vid = Number(k)
        if (Number.isSafeInteger(vid) && typeof v === 'number' && Number.isFinite(v)) {
          rt._globalScriptVars.set(vid, Math.trunc(v))
        }
      }
    }
    if (options?.syncQuests && typeof options.syncQuests === 'object') {
      for (const [k, v] of Object.entries(options.syncQuests)) {
        const qid = Number(k)
        if (Number.isSafeInteger(qid) && typeof v === 'number' && Number.isFinite(v)) {
          rt._retailQuestStates.set(qid, Math.trunc(v))
        }
      }
    }
    if (typeof options?.storyState === 'number' && Number.isFinite(options.storyState)) {
      rt._storyState = Math.max(rt._storyState, Math.trunc(options.storyState))
    }
    const mutatedFlags: Record<string, number> = {}
    const mutatedVars: Record<string, number> = {}
    const mutatedQuests: Record<string, number> = {}
    const localFloats: number[] = []
    const bridge: LiveScriptBridge = {
      actorId,
      mapId,
      getGlobalFlag: id => rt._globalScriptFlags.get(id) === true,
      setGlobalFlag: (id, val) => {
        rt._globalScriptFlags.set(id, val)
        mutatedFlags[String(id)] = val ? 1 : 0
        rt._touched = true
      },
      getGlobalVar: id => rt._globalScriptVars.get(id) ?? 0,
      setGlobalVar: (id, val) => {
        const num = Math.trunc(val)
        rt._globalScriptVars.set(id, num)
        mutatedVars[String(id)] = num
        rt._touched = true
      },
      getGold: () => actor.gold,
      adjustGold: delta => {
        actor.gold = Math.max(0, actor.gold + Math.trunc(delta))
        rt._touched = true
      },
      addExperience: amount => {
        if (amount > 0) {
          advanceActorExperience(actor, Math.trunc(amount))
        }
        rt._touched = true
      },
      getQuestState: questId => {
        const exact = rt._retailQuestStates.get(questId)
        if (typeof exact === 'number') return exact
        const q = rt._sharedQuests.get(`quest:${questId}`) ?? rt._sharedQuests.get(`quest-${questId}`)
        if (!q) return 0
        if (q.status === 'completed') return 4
        if (q.status === 'failed') return 6
        return 2
      },
      setQuestState: (questId, state) => {
        const st = Math.max(0, Math.min(6, Math.trunc(state)))
        rt._retailQuestStates.set(questId, st)
        mutatedQuests[String(questId)] = st
        const key = `quest:${questId}`
        // Retail Arcanum quest states: 1=mentioned, 2=accepted, 3=achieved, 4=completed, 5=completed-other, 6=botched
        const status: 'active' | 'completed' | 'failed' =
          st === 6 ? 'failed' : st === 4 || st === 5 ? 'completed' : 'active'
        if (st >= 2) {
          const prev = rt._sharedQuests.get(key)
          rt._sharedQuests.set(key, {
            id: key,
            title: prev?.title ?? `Quest #${questId}`,
            status,
            rewardClaimed: prev?.rewardClaimed ?? (st === 4 || st === 5),
          })
        }
        rt._touched = true
      },
      getStoryState: () => rt._storyState,
      setStoryState: state => {
        rt._storyState = Math.max(0, Math.trunc(state))
        rt._touched = true
      },
      grantFatePoint: () => {
        rt._records.awardFatePoint(actorId, `script:${scriptId}:${Date.now()}`)
        rt._syncActorFromRecords(actor)
        rt._touched = true
      },
      getCurrentHour: () => rt._worldClock.now().hour,
      getCurrentMinute: () => rt._worldClock.now().minute,
      getFatiguePoints: () => actor.fatiguePoints,
      adjustFatiguePoints: delta => {
        actor.fatiguePoints = Math.max(0, Math.min(actor.maxFatigue, actor.fatiguePoints + Math.trunc(delta)))
        if (actor.fatiguePoints >= 5) actor.unconscious = false
        rt._touched = true
      },
      isRumorKnown: rumorId => actor.rumors.includes(`rumor:${rumorId}`),
      addRumor: rumorId => {
        const key = `rumor:${rumorId}`
        if (!actor.rumors.includes(key)) actor.rumors.push(key)
        rt._touched = true
      },
      addReputation: repId => {
        const key = `rep:${repId}`
        if (!actor.reputations.includes(key)) actor.reputations.push(key)
        rt._touched = true
      },
      queueSlide: slideId => {
        if (!rt._queuedEndSlides.includes(slideId)) rt._queuedEndSlides.push(slideId)
        rt._touched = true
      },
      floatLine: lineId => {
        localFloats.push(lineId)
        rt._floatingScriptLines.push(lineId)
        if (rt._floatingScriptLines.length > 32) rt._floatingScriptLines.shift()
      },
      isProwling: () => actor.prowling,
      isDaytime: () => {
        const hour = rt._worldClock.now().hour
        return hour >= 6 && hour < 20
      },
      getHitPoints: () => actor.hitPoints,
      adjustHitPoints: delta => {
        actor.hitPoints = Math.max(0, Math.min(actor.maxHitPoints, actor.hitPoints + Math.trunc(delta)))
        if (actor.hitPoints <= 0) actor.alive = false
        rt._touched = true
      },
    }
    const res = this.getScriptHost().execute(scriptId, entryLine, bridge, attacheeName, 0, {
      ...(options?.entityId ? { entityId: options.entityId } : {}),
      ...(options?.counters ? { counters: options.counters } : {}),
    })
    return {
      ...res,
      mutatedFlags,
      mutatedVars,
      mutatedQuests,
      storyState: rt._storyState,
      floatingLines: localFloats,
    }
  }
  _touched = false

  constructor(
    actorStates: ActorSessionStateStore,
    isMultiplayer: boolean,
    options?: { readonly initialMapId?: string },
  ) {
    this.actorStates = actorStates
    this._combatScheduler = new TurnBasedCombatScheduler({
      initialMode: 'real-time',
      allowTurnBased: true,
      turnTimeoutMs: isMultiplayer ? 30000 : null,
    })
    this._worldClock = new WorldClockAndRestService(isMultiplayer ? 'coop-ready-check' : 'singleplayer', 1, 10, 0)
    if (options?.initialMapId === undefined || options.initialMapId === 'Inventory workshop') {
      this._seedDefaultWorldFixtures()
    }
  }

  get touched(): boolean {
    return this._touched
  }

  /** A checkpoint is needed once Beta state diverged or any hero was selected. */
  get needsCheckpoint(): boolean {
    return this._touched || this.actorStates.list().some(actor => actor.heroSelected)
  }

  heroAppearanceFor(actorId: string): ReturnType<typeof heroAppearanceForRecord> {
    const record = this.actorStates.get(actorId)
    return record ? heroAppearanceForRecord(record) : undefined
  }

  /**
   * Synchronizes loaded authoritative map entities (NPCs, locked doors/containers,
   * traps, and merchants) into GameplayRuntime so non-workshop converted
   * maps reflect actual world objects instead of synthetic workshop fixtures.
   */
  ingestAuthoritativeMapEntities(mapId: string, entities: readonly BetaAuthoritativeMapEntitySeed[]): void {
    for (const ent of entities) {
      if (ent.type === 'Npc') {
        if (!this._npcAi.getNpc(ent.id)) {
          this._npcAi.registerNpc({
            npcId: ent.id,
            name: ent.name || ent.id,
            mapId,
            location: [ent.location[0], ent.location[1]],
            dayStandpoint: [ent.location[0], ent.location[1]],
            nightStandpoint: [ent.location[0], ent.location[1]],
            isShopkeeper: Boolean(ent.isShopkeeper),
            openHour: ent.isShopkeeper ? 8 : 0,
            closeHour: ent.isShopkeeper ? 20 : 24,
            sightRangeTiles: 10,
            hasRangedWeapon: false,
            fleeHpRatio: 0.15,
            xpReward: ent.xpReward && ent.xpReward > 0 ? ent.xpReward : 60,
            hostile: Boolean(ent.hostile),
            maxHp: ent.maxHp && ent.maxHp > 0 ? ent.maxHp : 40,
            loot: [],
          })
        }
        if (ent.isShopkeeper && !this._merchants.has(ent.id)) {
          this._merchants.set(ent.id, {
            merchantId: ent.id,
            name: ent.name || ent.id,
            openHour: 8,
            closeHour: 20,
            lastRestockDay: 1,
            gold: 1000,
            acceptedCategories: ['weapon', 'armor', 'clothing', 'supply', 'magick', 'tech', 'junk'],
            stock: new Map(),
          })
        }
      } else if ((ent.type === 'Portal' || ent.type === 'Container') && ent.locked && !this._locks.has(ent.id)) {
        this._locks.set(ent.id, {
          targetId: ent.id,
          difficulty: ent.lockDifficulty && ent.lockDifficulty > 0 ? ent.lockDifficulty : 15,
          keyId: ent.keyId ?? null,
          locked: true,
          jammed: false,
        })
      } else if (ent.type === 'Trap') {
        this._traps.registerTrap({
          trapId: ent.id,
          mapId,
          location: [ent.location[0], ent.location[1]],
          kind: 'mechanical',
          difficulty: ent.trapDifficulty && ent.trapDifficulty > 0 ? ent.trapDifficulty : 15,
          damage: 12,
        })
      }
    }
  }

  /**
   * Synchronizes the primary owner actor record with AuthorityServer's real
   * World player resources, progression, and gold ledger.
   */
  syncOwnerFromAuthoritativePlayer(actorId: string, state: BetaAuthoritativePlayerSync): void {
    const record = this.actorStates.ensureActor(actorId)
    if (!this._touched) {
      if (typeof state.level === 'number' && state.level >= 1) record.level = state.level
      if (typeof state.experiencePoints === 'number' && state.experiencePoints >= 0)
        record.experiencePoints = state.experiencePoints
      if (typeof state.unspentPoints === 'number' && state.unspentPoints >= 0)
        record.unspentPoints = state.unspentPoints
      if (state.attributes) {
        const caps = record.heroSelected ? this._heroAttributeCaps(record) : null
        for (const [k, v] of Object.entries(state.attributes)) {
          if (typeof v !== 'number' || !Number.isFinite(v)) continue
          // A selected hero keeps its racial/gender/background offsets over
          // the World ledger, so later World purchases still carry over.
          record.attributes[k] = caps
            ? clampInt(v + (record.heroAttributeModifiers[k] ?? 0), 1, caps[k as AttributeId] ?? 20)
            : v
        }
      }
      if (typeof state.gold === 'number' && state.gold >= 0) record.gold = state.gold
    }
    const derived = record.heroSelected ? this._heroDerivedStats(record) : null
    if (derived) {
      // World resources still run on the neutral ledger. Present the hero's
      // own derived maxima, and only overwrite hitPoints/fatiguePoints from
      // the World ledger before GameplayRuntime has mutated or when the World
      // ledger itself recorded real damage/fatigue loss.
      const extraMaxHp = 4 * (record.purchasedHpPoints ?? 0) + (record.bonusMaxHp ?? 0)
      const extraMaxFt = 4 * (record.purchasedFatiguePoints ?? 0) + (record.bonusMaxFatigue ?? 0)
      if (
        typeof state.maxHitPoints === 'number' &&
        state.maxHitPoints > 0 &&
        typeof state.hitPoints === 'number' &&
        Number.isFinite(state.hitPoints)
      ) {
        record.maxHitPoints = Math.max(record.maxHitPoints, derived.maxHealth + extraMaxHp)
        const worldHpLoss = Math.max(0, state.maxHitPoints - state.hitPoints)
        if (!this._touched || state.hitPoints <= 0 || worldHpLoss > 0) {
          record.hitPoints =
            state.hitPoints <= 0
              ? Math.trunc(state.hitPoints)
              : clampInt(record.maxHitPoints - worldHpLoss, 1, record.maxHitPoints)
          if (record.hitPoints <= 0) record.alive = false
        }
      }
      if (
        typeof state.maxFatigue === 'number' &&
        state.maxFatigue > 0 &&
        typeof state.fatiguePoints === 'number' &&
        Number.isFinite(state.fatiguePoints)
      ) {
        record.maxFatigue = Math.max(record.maxFatigue, derived.maxFatigue + extraMaxFt)
        const worldFtLoss = Math.max(0, state.maxFatigue - state.fatiguePoints)
        if (!this._touched || state.fatiguePoints <= 0 || worldFtLoss > 0) {
          record.fatiguePoints =
            state.fatiguePoints <= 0
              ? Math.trunc(state.fatiguePoints)
              : clampInt(record.maxFatigue - worldFtLoss, 1, record.maxFatigue)
        }
      }
    } else if (!this._touched) {
      if (typeof state.hitPoints === 'number' && Number.isFinite(state.hitPoints)) record.hitPoints = state.hitPoints
      if (typeof state.maxHitPoints === 'number' && state.maxHitPoints > 0) record.maxHitPoints = state.maxHitPoints
      if (typeof state.fatiguePoints === 'number' && Number.isFinite(state.fatiguePoints))
        record.fatiguePoints = state.fatiguePoints
      if (typeof state.maxFatigue === 'number' && state.maxFatigue > 0) record.maxFatigue = state.maxFatigue
    }
    if (typeof state.alive === 'boolean') record.alive = state.alive
    if (typeof state.unconscious === 'boolean') record.unconscious = state.unconscious
  }

  _heroAttributeCaps(record: ActorSessionRecord): Attributes | null {
    const race = creationRaceIndex(record.race),
      gender = heroGenderBit(record.gender)
    if (race === null || gender === null || !creationGenderAllowed(race, gender)) return null
    const maximums = creationMaximums(race, gender)
    return Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, Math.max(20, maximums[id])])) as Attributes
  }

  _heroDerivedStats(record: ActorSessionRecord): ReturnType<typeof deriveCreatedStats> | null {
    const values = Object.fromEntries(
      ATTRIBUTE_IDS.map(id => [id, clampInt(record.attributes[id] ?? 8, 1, 26)]),
    ) as Attributes
    try {
      return deriveCreatedStats(values, clampInt(record.level, 1, 50))
    } catch {
      return null
    }
  }

  /** Original background attribute/aptitude effects (shared by apply-background
   * and select-hero). Starting gold is optional because the World gold ledger
   * owns gold whenever one is bound. */
  _applyBackgroundEffects(
    actor: ActorSessionRecord,
    bg: ReturnType<typeof getBackgroundById>,
    options: { readonly gold: boolean; readonly fullCreation?: boolean },
  ): void {
    actor.backgroundId = bg.id
    if (options.gold) actor.gold = startingGoldForBackground(bg)
    actor.aptitude = Math.max(-100, Math.min(100, actor.aptitude + bg.aptitudeDelta))
    for (const [stat, delta] of Object.entries(bg.attributeDeltas)) {
      if (delta !== undefined && stat in actor.attributes) {
        actor.attributes[stat] = Math.max(1, Math.min(20, (actor.attributes[stat] ?? 8) + delta))
      }
    }
    if (options.fullCreation) {
      for (const [sk, delta] of Object.entries(bg.skillDeltas)) {
        if (typeof delta === 'number' && delta !== 0 && (CHARACTER_SKILL_IDS as readonly string[]).includes(sk)) {
          const cur = actor.skills[sk] ?? { ranks: 0, training: 'none' }
          actor.skills[sk] = { ranks: clampInt(cur.ranks + delta, 0, 5), training: cur.training }
        }
      }
    }
  }

  _seedDefaultWorldFixtures(): void {
    this._locks.set('workshop-chest', {
      targetId: 'workshop-chest',
      difficulty: 20,
      keyId: 7001,
      locked: true,
      jammed: false,
    })
    this._traps.registerTrap({
      trapId: 'trap-mech-1',
      mapId: 'Inventory workshop',
      location: [10, 10],
      kind: 'mechanical',
      difficulty: 15,
      damage: 12,
    })
    this._traps.registerTrap({
      trapId: 'trap-magic-1',
      mapId: 'Inventory workshop',
      location: [12, 10],
      kind: 'magickal',
      difficulty: 25,
      damage: 18,
    })
    this._merchants.set('default-merchant', {
      merchantId: 'default-merchant',
      name: 'Workshop Quartermaster',
      openHour: 8,
      closeHour: 20,
      lastRestockDay: 1,
      gold: 1500,
      acceptedCategories: ['weapon', 'armor', 'clothing', 'supply', 'magick', 'tech', 'junk'],
      stock: new Map([
        [
          'merchant-ring',
          {
            itemId: 'merchant-ring',
            name: 'Ring of Concealment',
            category: 'magick',
            basePriceGold: 250,
            quantity: 1,
            unique: true,
          },
        ],
        [
          'merchant-salve',
          {
            itemId: 'merchant-salve',
            name: 'Healing Salve',
            category: 'supply',
            basePriceGold: 25,
            quantity: 5,
            unique: false,
          },
        ],
      ]),
    })
    this._npcAi.registerNpc({
      npcId: 'npc:shrouded-guard',
      name: 'Shrouded Hills Guard',
      mapId: 'Inventory workshop',
      location: [14, 12],
      dayStandpoint: [14, 12],
      nightStandpoint: [8, 8],
      isShopkeeper: false,
      openHour: 0,
      closeHour: 24,
      sightRangeTiles: 10,
      hasRangedWeapon: false,
      fleeHpRatio: 0.15,
      xpReward: 75,
      hostile: false,
      maxHp: 45,
      loot: [{ itemId: 'guard-halberd', name: 'Guard Halberd' }],
    })
    this._npcAi.registerNpc({
      npcId: 'npc:bridge-bandit',
      name: 'Bridge Bandit',
      mapId: 'Inventory workshop',
      location: [18, 14],
      dayStandpoint: [18, 14],
      nightStandpoint: [16, 12],
      isShopkeeper: false,
      openHour: 0,
      closeHour: 24,
      sightRangeTiles: 8,
      hasRangedWeapon: false,
      fleeHpRatio: 0.2,
      xpReward: 120,
      hostile: true,
      maxHp: 36,
      loot: [
        { itemId: 'bandit-dagger', name: 'Fine Steel Dagger' },
        { itemId: 'bandit-salve', name: 'Healing Salve' },
      ],
    })
  }

  _nextRoll(explicitRoll?: unknown): number {
    if (
      typeof explicitRoll === 'number' &&
      Number.isSafeInteger(explicitRoll) &&
      explicitRoll >= 0 &&
      explicitRoll <= 99
    ) {
      return explicitRoll
    }
    return deterministicRoll(this._rollCounter++)
  }

  _getTechState(actorId: string): ActorTechState {
    let state = this._techStates.get(actorId)
    if (!state) {
      const actor = this.actorStates.ensureActor(actorId)
      const base = createEmptyTechState()
      const degrees = { ...base.degrees } as Record<TechDisciplineId, number>
      for (const d of TECH_DISCIPLINES) {
        const val = actor.disciplines[d] ?? actor.disciplines[d.replace('-', '_')] ?? 0
        if (val > 0) degrees[d] = val
      }
      state = Object.freeze({
        degrees: Object.freeze(degrees),
        foundSchematics: Object.freeze([...actor.knownSchematics]),
      })
      this._techStates.set(actorId, state)
    }
    return state
  }

  _syncActorFromRecords(actor: ActorSessionRecord): void {
    const snap = this._records.snapshotActor(actor.actorId)
    actor.fatePoints = snap.fateAvailable
    actor.queuedFateAction = snap.queuedFateAction
    actor.blessings = snap.blessingsAndCurses.filter(b => b.kind === 'blessing').map(b => b.name)
    actor.curses = snap.blessingsAndCurses.filter(b => b.kind === 'curse').map(b => b.name)
    actor.reputations = snap.reputations.map(r => r.title)
    actor.kills = Object.values(snap.killsByPrototype).reduce((sum, n) => sum + n, 0)
    actor.healedInjuries = snap.injuries.filter(i => !i.active).map(i => i.kind)
  }

  _syncActorFromMagick(actor: ActorSessionRecord): void {
    actor.knownSpells = this._magick.knownSpells(actor.actorId).map(id => getCollegeSpell(id).name)
    actor.maintainedSpells = this._magick.maintainedSpells(actor.actorId).map(m => ({
      instanceId: m.instanceId,
      spellId: String(m.spellId),
      targetId: m.targetId,
      fatiguePerTick: m.upkeepPerTick,
    }))
  }

  onActorJoined(actorId: string, name?: string): void {
    const actor = this.actorStates.ensureActor(actorId, name)
    for (const loc of actor.discoveredLocations) {
      try {
        this._overland.discoverLocation(actorId, loc)
      } catch {
        /* ignore unknown default */
      }
    }
  }

  onActorDisconnected(actorId: string): void {
    this._coopDialogue.releaseConversationsForActor(actorId)
    for (const [npcId, session] of this._dialogueSessions) {
      if (session.speakerActorId === actorId) this._dialogueSessions.delete(npcId)
      else session.observerActorIds = session.observerActorIds.filter(id => id !== actorId)
    }
    this._pendingRestReadyActors.delete(actorId)
  }

  tick(
    deltaMs: number,
    nowMs: number,
    playerPoses?: readonly {
      readonly actorId: string
      readonly mapId: string
      readonly location: readonly [number, number]
    }[],
  ): { readonly changed: boolean } {
    let changed = false
    const combatSnap = this._combatScheduler.snapshot()
    const pausedInTurnBased = combatSnap.active && combatSnap.mode === 'turn-based'
    if (!pausedInTurnBased) {
      this._tickAccumMs += Math.max(0, deltaMs)
    }
    if (this._tickAccumMs >= 5000) {
      const minutes = Math.floor(this._tickAccumMs / 5000)
      this._tickAccumMs -= minutes * 5000
      this._worldClock.advanceMinutes(minutes)
      if (minutes > 0) changed = true
      const cal = this._worldClock.now()
      for (const actor of this.actorStates.list()) {
        const upkeep = this._magick.tickMaintainedUpkeep(actor.actorId, actor.fatiguePoints)
        if (upkeep.remainingFatigue !== actor.fatiguePoints || upkeep.droppedDueToExhaustion) {
          actor.fatiguePoints = upkeep.remainingFatigue
          this._syncActorFromMagick(actor)
          changed = true
        }
        if (actor.alive && actor.fatiguePoints < actor.maxFatigue && !this._combatScheduler.snapshot().active) {
          const cn = Math.max(1, actor.attributes.constitution ?? 8)
          const recoverAmt = Math.max(1, Math.floor(cn / 3)) * Math.max(1, minutes)
          actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + recoverAmt)
          if (actor.unconscious && actor.fatiguePoints >= Math.min(4, Math.max(1, Math.ceil(actor.maxFatigue * 0.2)))) {
            actor.unconscious = false
          }
          changed = true
        }
      }
      const autonomy = runWorldTickAutonomy({
        actors: this.actorStates.list(),
        inCombat: this._combatScheduler.snapshot().active,
        minutesElapsed: minutes,
        companionAiStates: this._companionAiStates,
        summonedAllies: this._summonedAllies,
        deployedTraps: this._deployedTraps,
        factionStandings: this._factionStandings,
        playerPoses,
        listMapNpcs: mapId => this._npcAi.listMapNpcs(mapId),
      })
      if (autonomy.changed) {
        changed = true
      }
      if (playerPoses && playerPoses.length > 0) {
        const poses = playerPoses.map(p => {
          const rec = this.actorStates.ensureActor(p.actorId)
          return { actorId: p.actorId, mapId: p.mapId, location: p.location, alive: rec.alive, prowling: rec.prowling }
        })
        const actions = this._npcAi.tickAgenda(cal.hour, poses)
        for (const act of actions) {
          this._npcActivities.set(act.npcId, act.kind)
        }
      }
      changed = true
    }
    if (this._combatScheduler.tickTimeout(nowMs)) {
      changed = true
    }
    return { changed }
  }

  _activeConversationsFor(actorId: string) {
    const out: {
      npcId: string
      speakerActorId: string
      observerActorIds: string[]
      lowIntelligence: boolean
      pendingVote: { branchId: string; prompt: string; options: string[]; votes: Record<string, string> } | null
    }[] = []
    for (const convo of this._dialogueSessions.values()) {
      if (convo.speakerActorId === actorId || convo.observerActorIds.includes(actorId)) out.push(convo)
    }
    return out
  }

  private static _frozenFastTravelRoutes: BetaFastTravelSnapshot['routes'] | null = null
  private readonly _overlandLocsCache = new Map<
    string,
    { readonly key: string; readonly list: GameplaySnapshot['overland']['availableLocations'] }
  >()

  snapshotFor(actorId: string, mapId: string, partyActors?: readonly BetaRemoteActorPresence[]): GameplaySnapshot {
    const actorRecord = this.actorStates.ensureActor(actorId)
    this._syncActorFromRecords(actorRecord)
    this._syncActorFromMagick(actorRecord)
    const visibleTraps = this._traps.visibleTrapsForActor(actorId, mapId)
    actorRecord.spottedTrapIds = visibleTraps.map(t => t.trapId)
    const discovered = this._overland.visibleLocationsForActor(actorId)
    const discoveredSet = new Set(discovered.map(l => l.id))
    actorRecord.discoveredLocations = [...discoveredSet]
    actorRecord.rumors = this._coopDialogue.rumorsForActor(actorId).map(r => r.text)

    const combatSnap = this._combatScheduler.snapshot()
    const activeTurnCombatant = combatSnap.activeActorId
      ? (combatSnap.order.find(c => c.actorId === combatSnap.activeActorId) ?? null)
      : null
    const cal = this._worldClock.now()

    let activeDialogue: GameplaySnapshot['activeDialogue'] = null
    for (const convo of this._activeConversationsFor(actorId)) {
      activeDialogue = {
        npcId: convo.npcId,
        speakerActorId: convo.speakerActorId,
        observerActorIds: [...convo.observerActorIds],
        lowIntelligence: convo.lowIntelligence,
        pendingVote: convo.pendingVote
          ? {
              branchId: convo.pendingVote.branchId,
              prompt: convo.pendingVote.prompt,
              options: [...convo.pendingVote.options],
              votes: { ...convo.pendingVote.votes },
            }
          : null,
      }
      break
    }

    if (!GameplayRuntime._frozenFastTravelRoutes) {
      GameplayRuntime._frozenFastTravelRoutes = Object.freeze(
        ARCANUM_FAST_TRAVEL_ROUTES.map(r =>
          Object.freeze({
            id: r.routeId,
            kind: r.kind,
            fromLocationId: r.fromLocationId,
            toLocationId: r.toLocationId,
            label: `${r.kind === 'train' ? 'Steam Train' : 'Steamship'}: ${r.fromLocationId.replace(/^loc:/, '')} → ${r.toLocationId.replace(/^loc:/, '')}`,
            fareGold: r.fareGold,
            travelHours: r.travelHours,
          }),
        ),
      )
    }
    const fastTravel: BetaFastTravelSnapshot = Object.freeze({
      routes: GameplayRuntime._frozenFastTravelRoutes,
      activeEncounter: this._activeEncounter,
    })
    const worldNpcs: readonly BetaNpcPresenceSnapshot[] = Object.freeze(
      this._npcAi.listMapNpcs(mapId).map(n =>
        Object.freeze({
          id: n.npcId,
          name: n.name,
          mapId: n.mapId,
          location: Object.freeze([n.location[0], n.location[1]] as const),
          hp: n.hp,
          maxHp: n.maxHp,
          alive: n.alive,
          hostile: n.hostile,
          activity: this._npcActivities.get(n.npcId) ?? (n.alive ? 'idle' : 'dead'),
          lootableCorpseId: !n.alive && n.loot.length > 0 ? n.npcId : null,
        }),
      ),
    )

    return Object.freeze({
      actor: this.actorStates.snapshotFor(actorId),
      combat: Object.freeze({
        mode: toProtocolCombatMode(combatSnap.mode),
        active: combatSnap.active,
        round: combatSnap.round,
        activeActorId: combatSnap.activeActorId,
        remainingAp: activeTurnCombatant?.ap ?? 0,
        maxAp: activeTurnCombatant?.maxAp ?? 0,
        turnOrder: Object.freeze(combatSnap.order.map(o => o.actorId)),
        turnRemainingMs: combatSnap.turnTimeoutMs ?? 0,
      }),
      worldClock: Object.freeze({
        year: 1885,
        month: 1 + Math.floor((cal.day - 1) / 30),
        day: cal.day,
        hour: cal.hour,
        minute: cal.minute,
        ambientLight: ambientLightLevelAtHour(cal.hour, false),
        shopsOpen: isShopOpenAtHour(cal.hour),
        restPending: this._pendingRestProposalId !== null,
        restReadyActorIds: Object.freeze([...this._pendingRestReadyActors]),
      }),
      overland: (() => {
        const discKey = actorRecord.discoveredLocations.join(',')
        let cachedLocs = this._overlandLocsCache.get(actorId)
        if (!cachedLocs || cachedLocs.key !== discKey) {
          cachedLocs = {
            key: discKey,
            list: Object.freeze(
              ARCANUM_OVERLAND_LOCATIONS.map(loc =>
                Object.freeze({
                  id: loc.id,
                  name: loc.name,
                  x: loc.x,
                  y: loc.y,
                  terrain: loc.terrain,
                  discovered: discoveredSet.has(loc.id),
                }),
              ),
            ),
          }
          this._overlandLocsCache.set(actorId, cachedLocs)
        }
        return Object.freeze({
          currentLocationId: this._currentOverlandId,
          discoveredLocationIds: Object.freeze([...discoveredSet]),
          availableLocations: cachedLocs.list,
        })
      })(),
      visibleTraps: Object.freeze(
        visibleTraps.map(t =>
          Object.freeze({
            id: t.trapId,
            mapId,
            location: t.location,
            kind: t.kind,
            disarmed: !t.armed,
          }),
        ),
      ),
      activeDialogue,
      activeTrade: this._playerTrades.activeTradeForActor(actorId),
      hostRules: this._hostRules,
      partyMemberIds: this._partyLedger.partyMembersFor(actorId),
      sharedQuests: Object.freeze([...this._sharedQuests.values()].map(q => Object.freeze({ ...q }))),
      epilogue: this._epilogue,
      fastTravel,
      worldNpcs,
      ...(partyActors
        ? {
            partyActors: Object.isFrozen(partyActors)
              ? partyActors
              : Object.freeze(partyActors.map(p => (Object.isFrozen(p) ? p : Object.freeze({ ...p })))),
          }
        : {}),
      ...(this._combatBubbles.listForMap(mapId).length > 0
        ? { combatBubbles: this._combatBubbles.listForMap(mapId) }
        : {}),
      ...(this._tacticalPings.length > 0
        ? { tacticalPings: Object.freeze(this._tacticalPings.filter(p => p.mapId === mapId)) }
        : {}),
      ...(this._clockworkVendors.size > 0
        ? { clockworkVendors: Object.freeze([...this._clockworkVendors.values()]) }
        : {}),
      ...(this._regionalPolarities.size > 0
        ? { regionalPolarities: Object.freeze([...this._regionalPolarities.values()]) }
        : {}),
      ...(this._dungeonResets.size > 0
        ? { dungeonResets: Object.freeze([...this._dungeonResets.values()]) }
        : {}),
      ...(this._dmBroadcast ? { dmBroadcast: this._dmBroadcast } : {}),
      ...(this._dmShroudActors.has(actorId) ? { dmShroudActive: true } : {}),
    })
  }

  executeCommand(type: BetaCommandType, raw: Record<string, unknown>, ctx: BetaCommandContext): BetaCommandOutcome {
    const actor = this.actorStates.ensureActor(ctx.actorId)
    try {
      const extendedMaps = {
        weather: this._currentWeather,
        townBounties: this._townBounties,
        paganBlessings: this._paganBlessings,
        recordedRumors: this._recordedRumors,
        hexedItems: this._hexedItems,
        deployedTraps: this._deployedTraps,
        equipmentCondition: this._equipmentCondition,
        followerProgression: this._followerProgression,
        arcaneStaffCharges: this._arcaneStaffCharges,
        activeMaintainedSlots: this._activeMaintainedSlots,
        tarantianHeadlines: this._tarantianHeadlines,
        earnedReputations: this._earnedReputations,
        blessingsAndCurses: this._blessingsAndCurses,
        readDocuments: this._readDocuments,
        masteredColleges: this._masteredColleges,
        summonedAllies: this._summonedAllies,
        companionAiStates: this._companionAiStates,
        factionStandings: this._factionStandings,
        clockworkVendors: this._clockworkVendors,
        regionalPolarities: this._regionalPolarities,
        dungeonResets: this._dungeonResets,
      }
      this._tacticalPings = pruneAndAppendTacticalPing(this._tacticalPings, ctx.nowMs)
      const lootState = { coopLootTurnIndex: this._coopLootTurnIndex }
      const extendedOutcome = executeExtendedRpgCommand(type, raw, ctx, actor, {
        maps: extendedMaps,
        actorAlignments: this._actorAlignments,
        npcReactions: this._npcReactions,
        partyFollowers: this._partyFollowers,
        ruleset: this._hostRules.ruleset,
        mmo: {
          combatBubbles: this._combatBubbles,
          getTacticalPings: () => this._tacticalPings,
          setTacticalPings: next => {
            this._tacticalPings = next
          },
          dmShroudActors: this._dmShroudActors,
          getDmBroadcast: () => this._dmBroadcast,
          setDmBroadcast: next => {
            this._dmBroadcast = next
          },
          worldClockDay: () => this._worldClock.now().day,
          lookupActor: id => this.actorStates.ensureActor(id),
        },
        state: lootState,
        nextRollCounter: () => this._rollCounter++,
        markTouched: () => {
          this._touched = true
        },
        snapshotFor: (actorId, mapId) => this.snapshotFor(actorId, mapId),
      })
      if (extendedOutcome) {
        this._currentWeather = extendedMaps.weather
        this._coopLootTurnIndex = lootState.coopLootTurnIndex
        return extendedOutcome
      }
      const coreOutcome = executeCoreCharacterCommand(type, raw, ctx, actor, this)
      if (coreOutcome) return coreOutcome
      const combatWorldOutcome = executeCombatWorldCommand(type, raw, ctx, actor, this)
      if (combatWorldOutcome) return combatWorldOutcome
      return { ok: false, code: 'UNKNOWN_COMMAND', message: `Unsupported beta command: ${String(type)}` }
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error && typeof (error as { code: unknown }).code === 'string'
          ? (error as { code: string }).code
          : 'BETA_COMMAND_FAILED'
      const message = error instanceof Error ? error.message : String(error)
      return { ok: false, code, message }
    }
  }

  toCheckpoint(): GameplayCheckpoint {
    const cal = this._worldClock.now()
    return {
      format: 'openarcanum-beta-gameplay',
      version: 1,
      combatMode: toProtocolCombatMode(this._combatScheduler.snapshot().mode),
      calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
      currentOverlandId: this._currentOverlandId,
      actorStates: this.actorStates.toCheckpoint(),
      locks: [...this._locks.values()].map(l => ({ ...l })),
      sharedQuests: [...this._sharedQuests.values()].map(q => ({ ...q })),
      epilogue: this._epilogue,
      npcs: this._npcAi
        .listAllNpcs()
        .map(n => ({ ...n, location: [n.location[0], n.location[1]] as [number, number], loot: [...n.loot] })),
      activeEncounter: this._activeEncounter,
      touched: this._touched,
      recordsSnapshots: this._records.snapshotAll(),
      scriptState: {
        flags: Object.fromEntries([...this._globalScriptFlags.entries()].map(([k, v]) => [String(k), v ? 1 : 0])),
        vars: Object.fromEntries([...this._globalScriptVars.entries()].map(([k, v]) => [String(k), v])),
        quests: Object.fromEntries([...this._retailQuestStates.entries()].map(([k, v]) => [String(k), v])),
        storyState: this._storyState,
        queuedEndSlides: [...this._queuedEndSlides],
      },
      extended: exportExtendedCampaignCheckpoint({
        weather: this._currentWeather,
        townBounties: this._townBounties,
        paganBlessings: this._paganBlessings,
        recordedRumors: this._recordedRumors,
        hexedItems: this._hexedItems,
        deployedTraps: this._deployedTraps,
        equipmentCondition: this._equipmentCondition,
        followerProgression: this._followerProgression,
        arcaneStaffCharges: this._arcaneStaffCharges,
        activeMaintainedSlots: this._activeMaintainedSlots,
        tarantianHeadlines: this._tarantianHeadlines,
        earnedReputations: this._earnedReputations,
        blessingsAndCurses: this._blessingsAndCurses,
        readDocuments: this._readDocuments,
        masteredColleges: this._masteredColleges,
        summonedAllies: this._summonedAllies,
        companionAiStates: this._companionAiStates,
        factionStandings: this._factionStandings,
        clockworkVendors: this._clockworkVendors,
        regionalPolarities: this._regionalPolarities,
        dungeonResets: this._dungeonResets,
      }),
      hostRules: this._hostRules,
    }
  }

  fromCheckpoint(input: unknown): void {
    if (!input || typeof input !== 'object') return
    const raw = input as Partial<GameplayCheckpoint>
    if (raw.format !== 'openarcanum-beta-gameplay' || raw.version !== 1) {
      throw new Error('Invalid beta gameplay checkpoint')
    }
    if (raw.combatMode === 'realtime' || raw.combatMode === 'turn-based' || raw.combatMode === 'fast-turn-based') {
      this._combatScheduler.setMode(fromProtocolCombatMode(raw.combatMode))
    }
    if (
      raw.calendar &&
      Number.isSafeInteger(raw.calendar.day) &&
      Number.isSafeInteger(raw.calendar.hour) &&
      Number.isSafeInteger(raw.calendar.minute)
    ) {
      this._worldClock = new WorldClockAndRestService(
        this._pendingRestProposalId ? 'coop-ready-check' : 'singleplayer',
        raw.calendar.day,
        raw.calendar.hour,
        raw.calendar.minute,
      )
    }
    if (typeof raw.currentOverlandId === 'string' && raw.currentOverlandId) {
      this._currentOverlandId = raw.currentOverlandId
    }
    if (raw.actorStates) {
      this.actorStates.fromCheckpoint(raw.actorStates)
      this._techStates.clear()
      for (const actor of this.actorStates.list()) {
        for (const loc of actor.discoveredLocations) {
          try {
            this._overland.discoverLocation(actor.actorId, loc)
          } catch {
            /* ignore */
          }
        }
        const spellDefs = actor.knownSpells
          .map(name => ALL_COLLEGE_SPELLS.find(s => s.name === name))
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
          .sort((a, b) => a.tier - b.tier)
        for (const sp of spellDefs) {
          try {
            this._magick.learnSpell(
              actor.actorId,
              sp.spellId,
              Math.max(actor.attributes.willpower ?? 8, sp.willpowerRequired),
            )
          } catch {
            /* ignore */
          }
        }
        if (!Array.isArray(raw.recordsSnapshots)) {
          for (const bName of actor.blessings) {
            this._records.grantBlessingOrCurse(actor.actorId, {
              id: `blessing:${bName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              name: bName,
              kind: 'blessing',
              bypassesResistance: true,
              attributeDeltas: {},
              skillDeltas: {},
            })
          }
          for (const cName of actor.curses) {
            this._records.grantBlessingOrCurse(actor.actorId, {
              id: `curse:${cName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              name: cName,
              kind: 'curse',
              bypassesResistance: true,
              attributeDeltas: {},
              skillDeltas: {},
            })
          }
        }
      }
      if (Array.isArray(raw.recordsSnapshots)) {
        this._records.restoreAll(raw.recordsSnapshots)
      }
    }
    if (Array.isArray(raw.locks)) {
      this._locks.clear()
      for (const l of raw.locks) this._locks.set(l.targetId, { ...l })
    }
    if (Array.isArray(raw.sharedQuests)) {
      this._sharedQuests.clear()
      for (const q of raw.sharedQuests) this._sharedQuests.set(q.id, { ...q })
    }
    this._epilogue = raw.epilogue ?? null
    if (Array.isArray(raw.npcs)) {
      this._npcAi.clearNpcs()
      for (const npc of raw.npcs) this._npcAi.registerNpc(npc)
    }
    this._activeEncounter = raw.activeEncounter ?? null
    if (raw.hostRules && typeof raw.hostRules === 'object') {
      this._hostRules = sanitizeMultiplayerHostRules(DEFAULT_MULTIPLAYER_HOST_RULES, raw.hostRules)
    }
    this._touched = typeof raw.touched === 'boolean' ? raw.touched : true
    const rawScriptState = (raw as {
      scriptState?: {
        flags?: Record<string, number | boolean>
        vars?: Record<string, number>
        quests?: Record<string, number>
        storyState?: number
        queuedEndSlides?: number[]
      }
    }).scriptState
    this._globalScriptFlags.clear()
    this._globalScriptVars.clear()
    this._retailQuestStates.clear()
    this._queuedEndSlides.length = 0
    this._storyState = 0
    if (rawScriptState && typeof rawScriptState === 'object') {
      for (const [k, v] of Object.entries(rawScriptState.flags ?? {})) {
        const fid = Number(k)
        if (Number.isSafeInteger(fid)) this._globalScriptFlags.set(fid, Boolean(v))
      }
      for (const [k, v] of Object.entries(rawScriptState.vars ?? {})) {
        const vid = Number(k)
        if (Number.isSafeInteger(vid) && typeof v === 'number') this._globalScriptVars.set(vid, Math.trunc(v))
      }
      for (const [k, v] of Object.entries(rawScriptState.quests ?? {})) {
        const qid = Number(k)
        if (Number.isSafeInteger(qid) && typeof v === 'number') this._retailQuestStates.set(qid, Math.trunc(v))
      }
      if (typeof rawScriptState.storyState === 'number' && Number.isFinite(rawScriptState.storyState)) {
        this._storyState = Math.max(0, Math.trunc(rawScriptState.storyState))
      }
      if (Array.isArray(rawScriptState.queuedEndSlides)) {
        for (const sid of rawScriptState.queuedEndSlides) {
          if (typeof sid === 'number' && Number.isSafeInteger(sid)) this._queuedEndSlides.push(sid)
        }
      }
    }
    this._currentWeather = importExtendedCampaignCheckpoint(
      {
        weather: this._currentWeather,
        townBounties: this._townBounties,
        paganBlessings: this._paganBlessings,
        recordedRumors: this._recordedRumors,
        hexedItems: this._hexedItems,
        deployedTraps: this._deployedTraps,
        equipmentCondition: this._equipmentCondition,
        followerProgression: this._followerProgression,
        arcaneStaffCharges: this._arcaneStaffCharges,
        activeMaintainedSlots: this._activeMaintainedSlots,
        tarantianHeadlines: this._tarantianHeadlines,
        earnedReputations: this._earnedReputations,
        blessingsAndCurses: this._blessingsAndCurses,
        readDocuments: this._readDocuments,
        masteredColleges: this._masteredColleges,
        summonedAllies: this._summonedAllies,
        companionAiStates: this._companionAiStates,
        factionStandings: this._factionStandings,
        clockworkVendors: this._clockworkVendors,
        regionalPolarities: this._regionalPolarities,
        dungeonResets: this._dungeonResets,
      },
      raw.extended,
    )
  }
}
