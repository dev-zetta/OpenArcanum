// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AUTHORITY_PROTOCOL_VERSION,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaFastTravelSnapshot,
  type BetaGameplaySnapshot,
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
import CharacterRecordsLedger, { type FateActionKind } from '../../shared/character/FateAndRecords'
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
  'set-combat-mode',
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
  'stream-sector',
] as const)

export type BetaCommandType = (typeof BETA_COMMAND_TYPES)[number]

const BETA_COMMAND_SET = new Set<string>(BETA_COMMAND_TYPES)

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

export interface BetaGameplayCheckpoint {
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
  /** Optional extended RPG campaign state (weather, bounties, blessings, rumors, hexed items, traps, etc.). */
  readonly extended?: {
    readonly weather?: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
    readonly townBounties?: readonly [string, { town: string; bountyGold: number; crimes: string[]; guardsHostile: boolean; witnessCount: number }][]
    readonly paganBlessings?: readonly [string, { activeGod: string; circle: 'good' | 'evil' | 'neutral' | 'all-father'; completedAltars: string[] }][]
    readonly recordedRumors?: readonly [string, { id: string; town: string; text: string; unlockedLocation?: string }[]][]
    readonly hexedItems?: readonly [string, { itemName: string; slot: string; alignmentPenalty: number; cursed: boolean }][]
    readonly deployedTraps?: readonly [string, { trapId: string; trapName: string; mapId: string; tile: readonly [number, number]; damage: number; immobilizeRounds: number; armed: boolean }][]
    readonly equipmentCondition?: readonly [string, { itemName: string; condition: number; maxCondition: number; broken: boolean; unbreakable: boolean }][]
    readonly followerProgression?: readonly [string, { name: string; scheme: string; level: number; xp: number; maxHp: number; upgrades: string[] }][]
    readonly arcaneStaffCharges?: readonly [string, { itemName: string; charges: number; maxCharges: number }][]
    readonly activeMaintainedSlots?: readonly [string, { spellName: string; upkeepPerTick: number }[]][]
    readonly tarantianHeadlines?: readonly { id: string; issue: number; title: string; body: string; reputation?: string; publishedDay: number }[]
  }
}

/** Initial unspent Character Points of a fresh level-one original character. */
const FRESH_UNSPENT_POINTS = 5
const HERO_NAME_PATTERN = /^[^\x00-\x1f\x7f]{1,40}$/
const HERO_PORTRAIT_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/

function heroGenderBit(value: unknown): 0 | 1 | null {
  if (value === 0 || value === 1) return value
  if (typeof value !== 'string') return null
  const lower = value.trim().toLowerCase()
  return lower === 'female' ? 0 : lower === 'male' ? 1 : null
}

function clampInt(value: number, min: number, max: number): number {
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

function trainingTierToNumber(tier: TrainingTierName): CharacterBasicTrainingTier {
  if (tier === 'master') return 3
  if (tier === 'expert') return 2
  if (tier === 'apprentice') return 1
  return 0
}

function tierNumberToName(tier: CharacterBasicTrainingTier): TrainingTierName {
  if (tier >= 3) return 'master'
  if (tier === 2) return 'expert'
  if (tier === 1) return 'apprentice'
  return 'none'
}

function toProtocolCombatMode(mode: CombatMode): CombatModeKind {
  return mode === 'real-time' ? 'realtime' : mode
}

function fromProtocolCombatMode(mode: CombatModeKind): CombatMode {
  return mode === 'realtime' ? 'real-time' : mode
}

function toCalledShotZone(zone: CalledShotZoneKind): CalledShotZone {
  if (zone === 'head') return 'head'
  if (zone === 'arms') return 'arm'
  if (zone === 'legs') return 'leg'
  return 'torso'
}

function deterministicRoll(seed: number): number {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0) % 100
}

function raceNameToIndex(race: string): number {
  const list = ['human', 'dwarf', 'elf', 'half_elf', 'gnome', 'halfling', 'half_orc', 'half_ogre']
  const idx = list.indexOf(race.toLowerCase())
  return idx >= 0 ? idx : 0
}

export default class BetaGameplayRuntime {
  readonly actorStates: ActorSessionStateStore
  readonly #records = new CharacterRecordsLedger()
  readonly #magick = new MagickCastingEngine()
  readonly #traps = new TrapRegistry()
  readonly #locks = new Map<string, LockState>()
  readonly #merchants = new Map<string, MerchantState>()
  readonly #overland = new OverlandWorldMapService()
  readonly #coopDialogue = new CoopDialogueAndQuestCoordinator()
  readonly #npcAi = new GeneralNpcAiAndTravelCoordinator()
  readonly #npcActivities = new Map<string, string>()
  readonly #techStates = new Map<string, ActorTechState>()
  readonly #actorAlignments = new Map<string, number>()
  readonly #npcReactions = new Map<string, number>()
  readonly #groundItems = new Map<
    string,
    { id: string; name: string; weight: number; mapId: string; tile: readonly [number, number] }
  >()
  readonly #objectDurability = new Map<string, { hp: number; maxHp: number; broken: boolean }>()
  readonly #actorPoison = new Map<string, number>()
  readonly #weaponMagazines = new Map<
    string,
    { weaponId: string; ammoKind: 'bullets' | 'arrows' | 'fuel' | 'charges'; loaded: number; capacity: number; reserve: number }
  >()
  readonly #merchantRestockDays = new Map<string, number>()
  readonly #partyFollowers = new Map<
    string,
    Array<{ id: string; name: string; alignment: number; order: 'follow' | 'wait' | 'backoff' | 'attack'; exemptFromCap: boolean }>
  >()
  readonly #identifiedGear = new Set<string>()
  readonly #techCharges = new Map<string, number>()
  readonly #townBounties = new Map<
    string,
    { town: string; bountyGold: number; crimes: string[]; guardsHostile: boolean; witnessCount: number }
  >()
  readonly #arcaneStaffCharges = new Map<string, { itemName: string; charges: number; maxCharges: number }>()
  readonly #activeMaintainedSlots = new Map<string, Array<{ spellName: string; upkeepPerTick: number }>>()
  readonly #equipmentCondition = new Map<string, { itemName: string; condition: number; maxCondition: number; broken: boolean; unbreakable: boolean }>()
  readonly #followerProgression = new Map<string, { name: string; scheme: string; level: number; xp: number; maxHp: number; upgrades: string[] }>()
  readonly #recordedRumors = new Map<string, Array<{ id: string; town: string; text: string; unlockedLocation?: string }>>()
  readonly #paganBlessings = new Map<string, { activeGod: string; circle: 'good' | 'evil' | 'neutral' | 'all-father'; completedAltars: string[] }>()
  readonly #hexedItems = new Map<string, { itemName: string; slot: string; alignmentPenalty: number; cursed: boolean }>()
  readonly #deployedTraps = new Map<string, { trapId: string; trapName: string; mapId: string; tile: readonly [number, number]; damage: number; immobilizeRounds: number; armed: boolean }>()
  #coopLootTurnIndex = 0
  #currentWeather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' = 'clear'
  readonly #tarantianHeadlines: Array<{ id: string; issue: number; title: string; body: string; reputation?: string; publishedDay: number }> = [
    {
      id: 'issue-1-zephyr',
      issue: 1,
      title: 'IFS ZEPHYR DESTROYED IN FLAMES NEAR SHROUDED HILLS!',
      body: 'Witnesses report unknown flying machines attacking the luxury zephyr en route to Tarant. Authorities seek any lone survivor.',
      publishedDay: 1,
    },
  ]
  #activeEncounter: BetaOverlandEncounterSnapshot | null = null
  readonly #dialogueSessions = new Map<
    string,
    {
      npcId: string
      speakerActorId: string
      observerActorIds: string[]
      lowIntelligence: boolean
      pendingVote: { branchId: string; prompt: string; options: string[]; votes: Record<string, string> } | null
    }
  >()
  #combatScheduler: TurnBasedCombatScheduler
  #worldClock: WorldClockAndRestService
  #currentOverlandId = 'loc:shrouded-hills'
  #pendingRestProposalId: string | null = null
  #pendingRestReadyActors = new Set<string>()
  #epilogue: BetaEpilogueSnapshot | null = null
  #sharedQuests = new Map<
    string,
    { id: string; title: string; status: 'active' | 'completed' | 'failed'; rewardClaimed: boolean }
  >()
  #tickAccumMs = 0
  #rollCounter = 1
  #touched = false

  constructor(
    actorStates: ActorSessionStateStore,
    isMultiplayer: boolean,
    options?: { readonly initialMapId?: string },
  ) {
    this.actorStates = actorStates
    this.#combatScheduler = new TurnBasedCombatScheduler({
      initialMode: 'real-time',
      allowTurnBased: true,
      turnTimeoutMs: isMultiplayer ? 30000 : null,
    })
    this.#worldClock = new WorldClockAndRestService(isMultiplayer ? 'coop-ready-check' : 'singleplayer', 1, 10, 0)
    if (options?.initialMapId === undefined || options.initialMapId === 'Inventory workshop') {
      this.#seedDefaultWorldFixtures()
    }
  }

  get touched(): boolean {
    return this.#touched
  }

  /** A checkpoint is needed once Beta state diverged or any hero was selected. */
  get needsCheckpoint(): boolean {
    return this.#touched || this.actorStates.list().some(actor => actor.heroSelected)
  }

  heroAppearanceFor(actorId: string): ReturnType<typeof heroAppearanceForRecord> {
    const record = this.actorStates.get(actorId)
    return record ? heroAppearanceForRecord(record) : undefined
  }

  /**
   * Synchronizes loaded authoritative map entities (NPCs, locked doors/containers,
   * traps, and merchants) into BetaGameplayRuntime so non-workshop converted
   * maps reflect actual world objects instead of synthetic workshop fixtures.
   */
  ingestAuthoritativeMapEntities(mapId: string, entities: readonly BetaAuthoritativeMapEntitySeed[]): void {
    for (const ent of entities) {
      if (ent.type === 'Npc') {
        if (!this.#npcAi.getNpc(ent.id)) {
          this.#npcAi.registerNpc({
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
        if (ent.isShopkeeper && !this.#merchants.has(ent.id)) {
          this.#merchants.set(ent.id, {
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
      } else if ((ent.type === 'Portal' || ent.type === 'Container') && ent.locked && !this.#locks.has(ent.id)) {
        this.#locks.set(ent.id, {
          targetId: ent.id,
          difficulty: ent.lockDifficulty && ent.lockDifficulty > 0 ? ent.lockDifficulty : 15,
          keyId: ent.keyId ?? null,
          locked: true,
          jammed: false,
        })
      } else if (ent.type === 'Trap') {
        this.#traps.registerTrap({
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
    if (!this.#touched) {
      if (typeof state.level === 'number' && state.level >= 1) record.level = state.level
      if (typeof state.experiencePoints === 'number' && state.experiencePoints >= 0)
        record.experiencePoints = state.experiencePoints
      if (typeof state.unspentPoints === 'number' && state.unspentPoints >= 0)
        record.unspentPoints = state.unspentPoints
      if (state.attributes) {
        const caps = record.heroSelected ? this.#heroAttributeCaps(record) : null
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
    const derived = record.heroSelected ? this.#heroDerivedStats(record) : null
    if (derived) {
      // World resources still run on the neutral ledger. Present the hero's
      // own derived maxima and carry over the World's damage and fatigue loss.
      if (
        typeof state.maxHitPoints === 'number' &&
        state.maxHitPoints > 0 &&
        typeof state.hitPoints === 'number' &&
        Number.isFinite(state.hitPoints)
      ) {
        record.maxHitPoints = derived.maxHealth
        record.hitPoints =
          state.hitPoints <= 0
            ? Math.trunc(state.hitPoints)
            : clampInt(derived.maxHealth - Math.max(0, state.maxHitPoints - state.hitPoints), 1, derived.maxHealth)
      }
      if (
        typeof state.maxFatigue === 'number' &&
        state.maxFatigue > 0 &&
        typeof state.fatiguePoints === 'number' &&
        Number.isFinite(state.fatiguePoints)
      ) {
        record.maxFatigue = derived.maxFatigue
        record.fatiguePoints =
          state.fatiguePoints <= 0
            ? Math.trunc(state.fatiguePoints)
            : clampInt(derived.maxFatigue - Math.max(0, state.maxFatigue - state.fatiguePoints), 1, derived.maxFatigue)
      }
    } else {
      if (typeof state.hitPoints === 'number' && Number.isFinite(state.hitPoints)) record.hitPoints = state.hitPoints
      if (typeof state.maxHitPoints === 'number' && state.maxHitPoints > 0) record.maxHitPoints = state.maxHitPoints
      if (typeof state.fatiguePoints === 'number' && Number.isFinite(state.fatiguePoints))
        record.fatiguePoints = state.fatiguePoints
      if (typeof state.maxFatigue === 'number' && state.maxFatigue > 0) record.maxFatigue = state.maxFatigue
    }
    if (typeof state.alive === 'boolean') record.alive = state.alive
    if (typeof state.unconscious === 'boolean') record.unconscious = state.unconscious
  }

  #heroAttributeCaps(record: ActorSessionRecord): Attributes | null {
    const race = creationRaceIndex(record.race),
      gender = heroGenderBit(record.gender)
    if (race === null || gender === null || !creationGenderAllowed(race, gender)) return null
    const maximums = creationMaximums(race, gender)
    return Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, Math.max(20, maximums[id])])) as Attributes
  }

  #heroDerivedStats(record: ActorSessionRecord): ReturnType<typeof deriveCreatedStats> | null {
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
  #applyBackgroundEffects(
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

  #seedDefaultWorldFixtures(): void {
    this.#locks.set('workshop-chest', {
      targetId: 'workshop-chest',
      difficulty: 20,
      keyId: 7001,
      locked: true,
      jammed: false,
    })
    this.#traps.registerTrap({
      trapId: 'trap-mech-1',
      mapId: 'Inventory workshop',
      location: [10, 10],
      kind: 'mechanical',
      difficulty: 15,
      damage: 12,
    })
    this.#traps.registerTrap({
      trapId: 'trap-magic-1',
      mapId: 'Inventory workshop',
      location: [12, 10],
      kind: 'magickal',
      difficulty: 25,
      damage: 18,
    })
    this.#merchants.set('default-merchant', {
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
    this.#npcAi.registerNpc({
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
    this.#npcAi.registerNpc({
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

  #nextRoll(explicitRoll?: unknown): number {
    if (
      typeof explicitRoll === 'number' &&
      Number.isSafeInteger(explicitRoll) &&
      explicitRoll >= 0 &&
      explicitRoll <= 99
    ) {
      return explicitRoll
    }
    return deterministicRoll(this.#rollCounter++)
  }

  #getTechState(actorId: string): ActorTechState {
    let state = this.#techStates.get(actorId)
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
      this.#techStates.set(actorId, state)
    }
    return state
  }

  #syncActorFromRecords(actor: ActorSessionRecord): void {
    const snap = this.#records.snapshotActor(actor.actorId)
    actor.fatePoints = snap.fateAvailable
    actor.queuedFateAction = snap.queuedFateAction
    actor.blessings = snap.blessingsAndCurses.filter(b => b.kind === 'blessing').map(b => b.name)
    actor.curses = snap.blessingsAndCurses.filter(b => b.kind === 'curse').map(b => b.name)
    actor.reputations = snap.reputations.map(r => r.title)
    actor.kills = Object.values(snap.killsByPrototype).reduce((sum, n) => sum + n, 0)
    actor.healedInjuries = snap.injuries.filter(i => !i.active).map(i => i.kind)
  }

  #syncActorFromMagick(actor: ActorSessionRecord): void {
    actor.knownSpells = this.#magick.knownSpells(actor.actorId).map(id => getCollegeSpell(id).name)
    actor.maintainedSpells = this.#magick.maintainedSpells(actor.actorId).map(m => ({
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
        this.#overland.discoverLocation(actorId, loc)
      } catch {
        /* ignore unknown default */
      }
    }
  }

  onActorDisconnected(actorId: string): void {
    this.#coopDialogue.releaseConversationsForActor(actorId)
    for (const [npcId, session] of this.#dialogueSessions) {
      if (session.speakerActorId === actorId) this.#dialogueSessions.delete(npcId)
      else session.observerActorIds = session.observerActorIds.filter(id => id !== actorId)
    }
    this.#pendingRestReadyActors.delete(actorId)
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
    this.#tickAccumMs += Math.max(0, deltaMs)
    if (this.#tickAccumMs >= 5000) {
      const minutes = Math.floor(this.#tickAccumMs / 5000)
      this.#tickAccumMs -= minutes * 5000
      this.#worldClock.advanceMinutes(minutes)
      const cal = this.#worldClock.now()
      for (const actor of this.actorStates.list()) {
        const upkeep = this.#magick.tickMaintainedUpkeep(actor.actorId, actor.fatiguePoints)
        if (upkeep.remainingFatigue !== actor.fatiguePoints || upkeep.droppedDueToExhaustion) {
          actor.fatiguePoints = upkeep.remainingFatigue
          this.#syncActorFromMagick(actor)
          changed = true
        }
        if (actor.alive && actor.fatiguePoints < actor.maxFatigue && !this.#combatScheduler.snapshot().active) {
          const cn = Math.max(1, actor.attributes.constitution ?? 8)
          const recoverAmt = Math.max(1, Math.floor(cn / 3)) * Math.max(1, minutes)
          actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + recoverAmt)
          if (actor.unconscious && actor.fatiguePoints >= Math.min(4, Math.max(1, Math.ceil(actor.maxFatigue * 0.2)))) {
            actor.unconscious = false
          }
          changed = true
        }
      }
      if (playerPoses && playerPoses.length > 0) {
        const poses = playerPoses.map(p => {
          const rec = this.actorStates.ensureActor(p.actorId)
          return { actorId: p.actorId, mapId: p.mapId, location: p.location, alive: rec.alive, prowling: rec.prowling }
        })
        const actions = this.#npcAi.tickAgenda(cal.hour, poses)
        for (const act of actions) {
          this.#npcActivities.set(act.npcId, act.kind)
        }
      }
      changed = true
    }
    if (this.#combatScheduler.tickTimeout(nowMs)) {
      changed = true
    }
    return { changed }
  }

  #activeConversationsFor(actorId: string) {
    const out: {
      npcId: string
      speakerActorId: string
      observerActorIds: string[]
      lowIntelligence: boolean
      pendingVote: { branchId: string; prompt: string; options: string[]; votes: Record<string, string> } | null
    }[] = []
    for (const convo of this.#dialogueSessions.values()) {
      if (convo.speakerActorId === actorId || convo.observerActorIds.includes(actorId)) out.push(convo)
    }
    return out
  }

  snapshotFor(actorId: string, mapId: string, partyActors?: readonly BetaRemoteActorPresence[]): BetaGameplaySnapshot {
    const actorRecord = this.actorStates.ensureActor(actorId)
    this.#syncActorFromRecords(actorRecord)
    this.#syncActorFromMagick(actorRecord)
    const visibleTraps = this.#traps.visibleTrapsForActor(actorId, mapId)
    actorRecord.spottedTrapIds = visibleTraps.map(t => t.trapId)
    const discovered = this.#overland.visibleLocationsForActor(actorId)
    const discoveredSet = new Set(discovered.map(l => l.id))
    actorRecord.discoveredLocations = [...discoveredSet]
    actorRecord.rumors = this.#coopDialogue.rumorsForActor(actorId).map(r => r.text)

    const combatSnap = this.#combatScheduler.snapshot()
    const activeTurnCombatant = combatSnap.activeActorId
      ? (combatSnap.order.find(c => c.actorId === combatSnap.activeActorId) ?? null)
      : null
    const cal = this.#worldClock.now()

    let activeDialogue: BetaGameplaySnapshot['activeDialogue'] = null
    for (const convo of this.#activeConversationsFor(actorId)) {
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

    const fastTravel: BetaFastTravelSnapshot = Object.freeze({
      routes: Object.freeze(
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
      ),
      activeEncounter: this.#activeEncounter,
    })
    const worldNpcs: readonly BetaNpcPresenceSnapshot[] = Object.freeze(
      this.#npcAi.listMapNpcs(mapId).map(n =>
        Object.freeze({
          id: n.npcId,
          name: n.name,
          mapId: n.mapId,
          location: Object.freeze([n.location[0], n.location[1]] as const),
          hp: n.hp,
          maxHp: n.maxHp,
          alive: n.alive,
          hostile: n.hostile,
          activity: this.#npcActivities.get(n.npcId) ?? (n.alive ? 'idle' : 'dead'),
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
        restPending: this.#pendingRestProposalId !== null,
        restReadyActorIds: Object.freeze([...this.#pendingRestReadyActors]),
      }),
      overland: Object.freeze({
        currentLocationId: this.#currentOverlandId,
        discoveredLocationIds: Object.freeze([...discoveredSet]),
        availableLocations: Object.freeze(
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
      }),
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
      sharedQuests: Object.freeze([...this.#sharedQuests.values()].map(q => Object.freeze({ ...q }))),
      epilogue: this.#epilogue,
      fastTravel,
      worldNpcs,
      ...(partyActors ? { partyActors: Object.freeze(partyActors.map(p => Object.freeze({ ...p }))) } : {}),
    })
  }

  executeCommand(type: BetaCommandType, raw: Record<string, unknown>, ctx: BetaCommandContext): BetaCommandOutcome {
    const actor = this.actorStates.ensureActor(ctx.actorId)
    try {
      switch (type) {
        case 'beta-state': {
          const snapshot = this.snapshotFor(ctx.actorId, ctx.mapId)
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'beta-state',
              actor: snapshot.actor,
              snapshot,
              catalogs: {
                backgrounds: CHARACTER_BACKGROUNDS.map(b => ({ id: b.id, name: b.name, summary: b.description })),
                presets: CHARACTER_PRESETS.map(p => ({ id: p.id, name: p.name, backgroundId: p.backgroundId })),
                startingShop: STARTING_SHOP_CATALOG,
                autoLevelSchemes: AUTO_LEVEL_SCHEMES.map(s => ({ id: s.id, name: s.name })),
                spellsCount: ALL_COLLEGE_SPELLS.length,
                schematicsCount: ALL_SCHEMATICS.length,
              },
            },
          }
        }

        case 'select-hero': {
          if (actor.heroSelected) {
            return {
              ok: false,
              code: 'HERO_ALREADY_SELECTED',
              message: 'A hero has already been chosen for this character',
            }
          }
          if (
            this.#touched ||
            actor.level !== 1 ||
            actor.experiencePoints !== 0 ||
            actor.unspentPoints !== FRESH_UNSPENT_POINTS ||
            actor.backgroundId !== null ||
            actor.startingShopCompleted
          ) {
            return {
              ok: false,
              code: 'HERO_NOT_FRESH',
              message: 'A hero can only be chosen before the adventure progresses',
            }
          }
          const name = typeof raw.name === 'string' ? raw.name.trim() : ''
          const race = creationRaceIndex(raw.race)
          const gender = heroGenderBit(raw.gender)
          const portraitId = typeof raw.portraitId === 'string' ? raw.portraitId : ''
          const backgroundId = raw.backgroundId === undefined || raw.backgroundId === null ? 'none' : raw.backgroundId
          if (
            !HERO_NAME_PATTERN.test(name) ||
            race === null ||
            gender === null ||
            !HERO_PORTRAIT_PATTERN.test(portraitId) ||
            typeof backgroundId !== 'string' ||
            (raw.age !== undefined &&
              (typeof raw.age !== 'number' || !Number.isSafeInteger(raw.age) || raw.age < 1 || raw.age > 1000))
          ) {
            return {
              ok: false,
              code: 'INVALID_HERO',
              message: 'Choose a name, an original race, gender, portrait and age',
            }
          }
          if (!creationGenderAllowed(race, gender)) {
            return {
              ok: false,
              code: 'INVALID_HERO',
              message: 'That race has no female characters in the original game',
            }
          }
          const bg = backgroundId === 'none' ? null : getBackgroundById(backgroundId)
          if (bg && !isBackgroundEligible(bg, race, gender)) {
            return {
              ok: false,
              code: 'INELIGIBLE_BACKGROUND',
              message: `Background ${bg.name} is not eligible for this hero`,
            }
          }
          // The client's displayed numbers are never trusted: effective
          // attributes come from the original racial and gender rules.
          const worldAttributes = { ...actor.attributes }
          const starting = originalStartingAttributes(race, gender)
          for (const id of ATTRIBUTE_IDS) actor.attributes[id] = starting[id]
          actor.name = name
          actor.race = CREATION_RACE_KEYS[race]!
          actor.gender = gender === 1 ? 'male' : 'female'
          actor.portraitId = portraitId
          actor.age = typeof raw.age === 'number' ? raw.age : creationRaceAge(race)
          actor.presetId =
            typeof raw.presetId === 'string' && HERO_PORTRAIT_PATTERN.test(raw.presetId) ? raw.presetId : null
          const applyFullCreation = raw.applyBackgroundGold === true
          if (applyFullCreation) {
            actor.aptitude = race === 1 ? -16 : race === 2 ? 15 : race === 3 ? 5 : 0
          }
          if (bg) this.#applyBackgroundEffects(actor, bg, { gold: applyFullCreation, fullCreation: applyFullCreation })
          else {
            actor.backgroundId = 'none'
            if (applyFullCreation) actor.gold = 400
          }
          actor.heroAttributeModifiers = Object.fromEntries(
            ATTRIBUTE_IDS.map(id => [id, (actor.attributes[id] ?? 8) - (worldAttributes[id] ?? 8)]),
          )
          actor.heroSelected = true
          const derived = this.#heroDerivedStats(actor)
          if (derived) {
            actor.maxHitPoints = derived.maxHealth
            actor.hitPoints = derived.maxHealth
            actor.maxFatigue = derived.maxFatigue
            actor.fatiguePoints = derived.maxFatigue
          }
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'select-hero',
              actor: this.actorStates.snapshotFor(ctx.actorId),
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'apply-background': {
          const backgroundId = typeof raw.backgroundId === 'string' ? raw.backgroundId : ''
          const presetId = typeof raw.presetId === 'string' ? raw.presetId : null
          const race = typeof raw.race === 'string' ? raw.race : actor.race
          const gender = typeof raw.gender === 'string' ? raw.gender : actor.gender
          const bg = getBackgroundById(backgroundId)
          const raceIndex = raceNameToIndex(race)
          const genderBit: 0 | 1 = gender.toLowerCase() === 'female' ? 0 : 1
          if (!isBackgroundEligible(bg, raceIndex, genderBit)) {
            return {
              ok: false,
              code: 'INELIGIBLE_BACKGROUND',
              message: `Background ${bg.name} is not eligible for ${race}/${gender}`,
            }
          }
          actor.race = race
          actor.gender = gender
          actor.presetId = presetId
          this.#applyBackgroundEffects(actor, bg, { gold: true })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'apply-background',
              backgroundId: bg.id,
              gold: actor.gold,
              aptitude: actor.aptitude,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:click' }],
          }
        }

        case 'starting-shop': {
          if (actor.startingShopCompleted) {
            return {
              ok: false,
              code: 'SHOP_ALREADY_COMPLETED',
              message: 'Starting shop purchases have already been finalized',
            }
          }
          const itemIds =
            Array.isArray(raw.itemIds) && raw.itemIds.every(v => typeof v === 'string')
              ? (raw.itemIds as string[])
              : null
          if (!itemIds) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected itemIds string array' }
          const carryCap = Math.max(100, (actor.attributes.strength ?? 8) * 50)
          const counts = new Map<string, number>()
          for (const itemId of itemIds) {
            counts.set(itemId, (counts.get(itemId) ?? 0) + 1)
          }
          const catalogById = new Map(STARTING_SHOP_CATALOG.map(i => [i.itemId, i]))
          const cart: { readonly itemId: string; readonly quantity: number }[] = []
          for (const [itemId, qty] of counts.entries()) {
            const spec = catalogById.get(itemId)
            if (spec && !spec.stackable && qty > 1) {
              for (let q = 0; q < qty; q++) cart.push({ itemId, quantity: 1 })
            } else {
              cart.push({ itemId, quantity: qty })
            }
          }
          const purchase = resolveStartingShopPurchase(actor.gold, carryCap, cart)
          actor.gold = purchase.remainingGold
          actor.startingShopCompleted = true
          for (const bought of purchase.items) {
            const spec = catalogById.get(bought.itemId)
            actor.inventory.push({
              id: `shop-${bought.itemId}-${this.#rollCounter++}`,
              name: spec?.name ?? bought.itemId,
              category: spec?.category ?? 'supply',
              quantity: bought.quantity,
              condition: 100,
              maxCondition: 100,
              weight: spec?.weightStone ?? 10,
              baseValue: bought.unitPrice,
              identified: true,
            })
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'starting-shop',
              remainingGold: actor.gold,
              purchasedCount: purchase.items.length,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
            ],
          }
        }

        case 'train-skill': {
          const skillId = raw.skillId as CharacterSkillId
          if (!CHARACTER_SKILL_IDS.includes(skillId)) {
            return { ok: false, code: 'INVALID_SKILL', message: 'Unknown Arcanum skill id' }
          }
          const targetTierName = raw.targetTier as Exclude<TrainingTierName, 'none'>
          if (targetTierName !== 'apprentice' && targetTierName !== 'expert' && targetTierName !== 'master') {
            return { ok: false, code: 'INVALID_TIER', message: 'targetTier must be apprentice, expert, or master' }
          }
          const targetTierNum: 1 | 2 | 3 = targetTierName === 'master' ? 3 : targetTierName === 'expert' ? 2 : 1
          const skillState = actor.skills[skillId] ?? { ranks: 0, training: 'none' }
          const baseTraining = createEmptyTrainingState()
          const currentState = Object.freeze({
            tiers: Object.freeze({ ...baseTraining.tiers, [skillId]: trainingTierToNumber(skillState.training) }),
          })
          const freeFromDialogue = raw.freeFromDialogue === true
          const trained = applySkillTraining({
            state: currentState,
            skillId,
            targetTier: targetTierNum,
            investedSkillPoints: Math.max(skillState.ranks, raw.grantMinRanks === true ? 5 : 0),
            availableGold: freeFromDialogue ? Math.max(actor.gold, 1000) : actor.gold,
            masteryQuestCompleted: raw.masteryQuestCompleted === true || (freeFromDialogue && targetTierNum === 3),
          })
          if (!freeFromDialogue) {
            actor.gold = Math.max(0, actor.gold - trained.goldSpent)
          }
          actor.skills[skillId] = {
            ranks: Math.max(skillState.ranks, targetTierNum === 3 ? 5 : targetTierNum === 2 ? 3 : 1),
            training: tierNumberToName(trained.state.tiers[skillId]),
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'train-skill',
              skillId,
              tier: targetTierName,
              remainingGold: actor.gold,
              perk: trained.perk,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:levelup' }],
          }
        }

        case 'allocate-skill': {
          const skillId = raw.skillId as CharacterSkillId
          if (!CHARACTER_SKILL_IDS.includes(skillId)) {
            return { ok: false, code: 'INVALID_SKILL', message: 'Unknown Arcanum skill id' }
          }
          const delta = typeof raw.delta === 'number' && raw.delta < 0 ? -1 : 1
          const current = actor.skills[skillId] ?? { ranks: 0, training: 'none' }
          if (delta > 0) {
            if (actor.unspentPoints <= 0) {
              return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
            }
            if (current.ranks >= 5) {
              return { ok: false, code: 'MAX_SKILL', message: 'Skill already at rank 5' }
            }
            actor.unspentPoints -= 1
            actor.skills[skillId] = { ranks: current.ranks + 1, training: current.training }
          } else {
            if (current.ranks <= 0) {
              return { ok: false, code: 'MIN_SKILL', message: 'Skill already at rank 0' }
            }
            actor.unspentPoints += 1
            actor.skills[skillId] = { ranks: current.ranks - 1, training: current.training }
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'allocate-skill',
              skillId,
              ranks: actor.skills[skillId]!.ranks,
              remainingPoints: actor.unspentPoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
          }
        }

        case 'allocate-attribute': {
          const statId = typeof raw.statId === 'string' ? raw.statId : ''
          const delta = typeof raw.delta === 'number' && raw.delta < 0 ? -1 : 1
          if (statId === 'hitPoints' || statId === 'fatigue') {
            if (delta > 0) {
              if (actor.unspentPoints <= 0)
                return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
              actor.unspentPoints -= 1
              if (statId === 'hitPoints') {
                actor.maxHitPoints += 4
                actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + 4)
              } else {
                actor.maxFatigue += 4
                actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + 4)
              }
            }
          } else if ((ATTRIBUTE_IDS as readonly string[]).includes(statId)) {
            const attrKey = statId as AttributeId
            const cur = actor.attributes[attrKey] ?? 8
            if (delta > 0) {
              if (actor.unspentPoints <= 0)
                return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
              if (cur >= 20) return { ok: false, code: 'MAX_STAT', message: 'Attribute already at maximum' }
              actor.unspentPoints -= 1
              actor.attributes[attrKey] = cur + 1
            } else {
              if (cur <= 1) return { ok: false, code: 'MIN_STAT', message: 'Attribute already at minimum' }
              actor.unspentPoints += 1
              actor.attributes[attrKey] = cur - 1
            }
          } else {
            return { ok: false, code: 'INVALID_STAT', message: 'Unknown attribute id' }
          }
          const allocAttrs = {} as Record<AttributeId, number>
          for (const id of ATTRIBUTE_IDS) allocAttrs[id] = actor.attributes[id] ?? 8
          const allocDerived = deriveCreatedStats(allocAttrs as Attributes, Math.max(1, actor.level))
          const allocHpDelta = allocDerived.maxHealth - actor.maxHitPoints
          const allocFtDelta = allocDerived.maxFatigue - actor.maxFatigue
          actor.maxHitPoints = Math.max(1, allocDerived.maxHealth)
          actor.maxFatigue = Math.max(1, allocDerived.maxFatigue)
          actor.hitPoints = Math.max(1, Math.min(actor.maxHitPoints, actor.hitPoints + Math.max(0, allocHpDelta)))
          actor.fatiguePoints = Math.max(0, Math.min(actor.maxFatigue, actor.fatiguePoints + Math.max(0, allocFtDelta)))
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'allocate-attribute',
              statId,
              remainingPoints: actor.unspentPoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
          }
        }

        case 'auto-level': {
          const schemeId = typeof raw.schemeId === 'string' ? raw.schemeId : ''
          const scheme = getAutoLevelScheme(schemeId)
          const attrs = {} as Record<AttributeId, number>
          for (const id of ATTRIBUTE_IDS) attrs[id] = actor.attributes[id] ?? 8
          const skillPts = {} as Record<CharacterSkillId, number>
          for (const id of CHARACTER_SKILL_IDS) skillPts[id] = actor.skills[id]?.ranks ?? 0

          const plan = applyAutoLevelScheme({
            scheme,
            startIndex: 0,
            unspentPoints: actor.unspentPoints,
            attributes: attrs as Attributes,
            skillPoints: skillPts,
          })
          actor.autoLevelSchemeId = scheme.id
          actor.unspentPoints = plan.unspentRemaining
          for (const id of ATTRIBUTE_IDS) actor.attributes[id] = plan.attributes[id]
          for (const id of CHARACTER_SKILL_IDS) {
            actor.skills[id] = { ranks: plan.skillPoints[id], training: actor.skills[id]?.training ?? 'none' }
          }
          const schemeDerived = deriveCreatedStats(plan.attributes, Math.max(1, actor.level))
          const hpGain = Math.max(0, schemeDerived.maxHealth - actor.maxHitPoints)
          const ftGain = Math.max(0, schemeDerived.maxFatigue - actor.maxFatigue)
          actor.maxHitPoints = Math.max(actor.maxHitPoints, schemeDerived.maxHealth)
          actor.maxFatigue = Math.max(actor.maxFatigue, schemeDerived.maxFatigue)
          actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpGain)
          actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + ftGain)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'auto-level',
              schemeId: scheme.id,
              spent: plan.applied.length,
              remainingPoints: plan.unspentRemaining,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:levelup' }],
          }
        }

        case 'award-fate': {
          const deedId = typeof raw.deedId === 'string' && raw.deedId.trim() ? raw.deedId.trim() : ''
          if (!deedId) return { ok: false, code: 'INVALID_DEED', message: 'Expected non-empty deedId' }
          const awarded = this.#records.awardFatePoint(ctx.actorId, deedId)
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: awarded,
            result: {
              kind: 'award-fate',
              deedId,
              awarded,
              fatePoints: actor.fatePoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            ...(awarded
              ? { audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui' as const, soundId: 'ui:fate' }] }
              : {}),
          }
        }

        case 'fate-queue': {
          if (typeof raw.grantDeedId === 'string' && raw.grantDeedId.trim()) {
            this.#records.awardFatePoint(ctx.actorId, raw.grantDeedId.trim())
          }
          const action = raw.action as FateActionKind
          if (typeof action !== 'string' || !action) {
            return { ok: false, code: 'INVALID_COMMAND', message: 'Expected Fate action kind' }
          }
          if (this.#records.snapshotActor(ctx.actorId).queuedFateAction !== null) {
            this.#records.cancelQueuedFateAction(ctx.actorId)
          }
          this.#records.queueFateAction(ctx.actorId, action)
          let healedImmediate = false
          if (action === 'heal-full' && raw.deferConsume !== true) {
            this.#records.consumeQueuedFateAction(ctx.actorId, 'heal-full')
            actor.hitPoints = actor.maxHitPoints
            actor.fatiguePoints = actor.maxFatigue
            actor.alive = true
            actor.unconscious = false
            healedImmediate = true
          }
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'fate-queue',
              action,
              healedImmediate,
              fatePoints: actor.fatePoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:fate' }],
          }
        }

        case 'fate-cancel': {
          this.#records.cancelQueuedFateAction(ctx.actorId)
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'fate-cancel',
              fatePoints: actor.fatePoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'set-combat-mode': {
          const mode = raw.mode as CombatModeKind
          if (mode !== 'realtime' && mode !== 'turn-based' && mode !== 'fast-turn-based') {
            return {
              ok: false,
              code: 'INVALID_COMMAND',
              message: 'Combat mode must be realtime, turn-based, or fast-turn-based',
            }
          }
          this.#combatScheduler.setMode(fromProtocolCombatMode(mode))
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'set-combat-mode', mode, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:toggle' }],
          }
        }

        case 'start-encounter': {
          const mode =
            raw.mode === 'turn-based' || raw.mode === 'fast-turn-based' || raw.mode === 'realtime'
              ? raw.mode
              : toProtocolCombatMode(this.#combatScheduler.snapshot().mode)
          this.#combatScheduler.setMode(fromProtocolCombatMode(mode))
          const enemyIds =
            Array.isArray(raw.enemyIds) && raw.enemyIds.every(e => typeof e === 'string')
              ? (raw.enemyIds as string[])
              : ['sparring-opponent']
          const combatants = [
            ...ctx.activePlayerIds.map(pid => {
              const p = this.actorStates.ensureActor(pid)
              return {
                actorId: pid,
                speed: Math.max(4, p.attributes.dexterity ?? 8),
                dexterity: p.attributes.dexterity ?? 8,
                fatigue: p.fatiguePoints,
                maxFatigue: p.maxFatigue,
                isPlayer: true,
              }
            }),
            ...enemyIds.map(eid => ({
              actorId: eid,
              speed: 7,
              dexterity: 7,
              fatigue: 35,
              maxFatigue: 35,
              isPlayer: false,
            })),
          ]
          this.#combatScheduler.startEncounter(combatants, ctx.nowMs)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'start-encounter', snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: 'sfx:combat-start',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'end-encounter': {
          this.#combatScheduler.endEncounter()
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'end-encounter', snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }

        case 'end-turn': {
          let next = this.#combatScheduler.endTurn(ctx.actorId, ctx.nowMs)
          if (raw.resolveAiTurns === true) {
            let guard = 0
            while (guard++ < 16) {
              const cur = this.#combatScheduler.activeActor()
              if (!cur || cur.isPlayer) break
              next = this.#combatScheduler.endTurn(cur.actorId, ctx.nowMs)
            }
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'end-turn', nextActorId: next, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:turn-end' }],
          }
        }

        case 'drain-fatigue': {
          const recover = raw.recover === true
          const amount =
            typeof raw.amount === 'number' && Number.isFinite(raw.amount)
              ? Math.max(0, Math.min(500, Math.trunc(raw.amount)))
              : 1
          const reason = typeof raw.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : 'run'
          const wasUnconscious = actor.unconscious
          let cancelledSpells = 0
          if (recover) {
            const gain = amount > 0 ? amount : Math.max(6, Math.ceil(actor.maxFatigue * 0.35))
            actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + gain)
            if (actor.fatiguePoints > 0) actor.unconscious = false
          } else {
            actor.fatiguePoints = Math.max(0, actor.fatiguePoints - amount)
            if (actor.fatiguePoints <= 0 && !wasUnconscious) {
              actor.unconscious = true
              const activeMaintained = [...this.#magick.maintainedSpells(ctx.actorId)]
              for (const m of activeMaintained) {
                if (this.#magick.cancelMaintained(ctx.actorId, m.instanceId)) cancelledSpells++
              }
              if (cancelledSpells > 0) this.#syncActorFromMagick(actor)
              if (this.#combatScheduler.snapshot().active) {
                this.#combatScheduler.endTurn(ctx.actorId)
              }
            }
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'drain-fatigue',
              reason,
              recover,
              fatiguePoints: actor.fatiguePoints,
              maxFatigue: actor.maxFatigue,
              unconscious: actor.unconscious,
              newlyUnconscious: !wasUnconscious && actor.unconscious,
              wokeUp: wasUnconscious && !actor.unconscious,
              cancelledSpells,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues:
              !wasUnconscious && actor.unconscious
                ? [
                    {
                      version: AUTHORITY_PROTOCOL_VERSION,
                      category: 'sfx',
                      soundId: 'sfx:knockdown',
                      sourceTile: ctx.location,
                    },
                  ]
                : [],
          }
        }

        case 'use-consumable': {
          const rawName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Healing Salve'
          const lower = rawName.toLowerCase()
          let hpDelta = 0
          let fatigueDelta = 0
          let curedPoison = false
          let wokeUp = false
          let buff: {
            readonly id: string
            readonly label: string
            readonly speedBonus: number
            readonly fatigueReductionPct: number
            readonly durationMinutes: number
          } | null = null

          if (/fatigue\s*limiter|energizer/i.test(lower)) {
            fatigueDelta = 24
            buff = {
              id: 'fatigue-limiter',
              label: 'Fatigue Limiter (-50% FT drain)',
              speedBonus: 0,
              fatigueReductionPct: 50,
              durationMinutes: 30,
            }
          } else if (/fatigue\s*restor|stamina/i.test(lower)) {
            fatigueDelta = 20
          } else if (/poison\s*cure|antidote|cure\s*all/i.test(lower)) {
            curedPoison = true
            hpDelta = /cure\s*all/i.test(lower) ? 25 : 6
          } else if (/haste|vivifier|awareness|elixir|tonic/i.test(lower)) {
            hpDelta = /vivifier|elixir/i.test(lower) ? 18 : 0
            fatigueDelta = /vivifier/i.test(lower) ? 15 : 8
            buff = {
              id: /haste/i.test(lower) ? 'haste' : /vivifier/i.test(lower) ? 'vivifier' : 'tonic',
              label: /haste/i.test(lower)
                ? 'Potion of Haste (+4 Speed)'
                : /vivifier/i.test(lower)
                  ? 'Vivifier (+1 All Stats)'
                  : `${rawName} (+2 Speed)`,
              speedBonus: /haste/i.test(lower) ? 4 : 2,
              fatigueReductionPct: 0,
              durationMinutes: 20,
            }
          } else {
            hpDelta = /greater|wonder\s*drug/i.test(lower) ? 35 : 18
          }

          const beforeHp = actor.hitPoints
          const beforeFt = actor.fatiguePoints
          const wasUnc = actor.unconscious
          if (hpDelta > 0) actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpDelta)
          if (curedPoison) this.#actorPoison.set(ctx.actorId, 0)
          if (fatigueDelta > 0) {
            actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + fatigueDelta)
            if (wasUnc && actor.fatiguePoints > 0) {
              actor.unconscious = false
              wokeUp = true
            }
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'use-consumable',
              itemName: rawName,
              hpRestored: actor.hitPoints - beforeHp,
              fatigueRestored: actor.fatiguePoints - beforeFt,
              curedPoison,
              wokeUp,
              buff,
              hitPoints: actor.hitPoints,
              maxHitPoints: actor.maxHitPoints,
              fatiguePoints: actor.fatiguePoints,
              maxFatigue: actor.maxFatigue,
              unconscious: actor.unconscious,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:potion', sourceTile: ctx.location }],
          }
        }

        case 'adjust-social': {
          const prevAlign = this.#actorAlignments.get(ctx.actorId) ?? 0
          const alignDelta = typeof raw.alignmentDelta === 'number' && Number.isFinite(raw.alignmentDelta) ? Math.trunc(raw.alignmentDelta) : 0
          const alignment = clampInt(prevAlign + alignDelta, -100, 100)
          this.#actorAlignments.set(ctx.actorId, alignment)

          const npcId = typeof raw.npcId === 'string' && raw.npcId.trim() ? raw.npcId.trim() : 'npc:virgil'
          const reactionDelta = typeof raw.reactionDelta === 'number' && Number.isFinite(raw.reactionDelta) ? Math.trunc(raw.reactionDelta) : 0
          const beauty = actor.attributes.beauty ?? 8
          const derived = this.#heroDerivedStats(actor)
          const beautyMod = derived?.reactionModifier ?? Math.round((beauty - 10) * 3.5)
          const raceMod = /half-?orc|half-?ogre/i.test(actor.race) ? -10 : 0
          const attireMod = raw.wearingFineAttire === true ? 20 : 0
          const baseDefault = clampInt(50 + beautyMod + raceMod + attireMod, 0, 100)
          const prevReaction = this.#npcReactions.get(npcId) ?? baseDefault
          const reaction = clampInt(prevReaction + reactionDelta, 0, 100)
          this.#npcReactions.set(npcId, reaction)

          const reactionBand =
            reaction <= 15
              ? 'Hate'
              : reaction <= 30
                ? 'Hostile'
                : reaction <= 44
                  ? 'Suspicious'
                  : reaction <= 55
                    ? 'Neutral'
                    : reaction <= 74
                      ? 'Courteous'
                      : reaction <= 89
                        ? 'Warm'
                        : 'Love'

          const haggleRanks = actor.skills.haggle?.ranks ?? 0
          const buyMultiplier = Number(Math.max(0.65, Math.min(1.4, 1 - haggleRanks * 0.06 + (50 - reaction) * 0.004)).toFixed(3))
          const sellMultiplier = Number(Math.max(0.3, Math.min(0.85, 0.5 + haggleRanks * 0.06 + (reaction - 50) * 0.004)).toFixed(3))

          // Authentic Arcanum 004ADB50 follower loyalty check (Persuasion Master bypasses)
          const persuasionMaster = actor.skills.persuasion?.training === 'master'
          const followerAlignment = typeof raw.followerAlignment === 'number' && Number.isFinite(raw.followerAlignment) ? Math.trunc(raw.followerAlignment) : 20
          let loyaltyStatus: 'allowed' | 'too-good' | 'too-bad' | 'reaction-warning' = 'allowed'
          if (!persuasionMaster) {
            if (reaction <= 20) loyaltyStatus = 'reaction-warning'
            else if (followerAlignment >= 15 && alignment <= -30) loyaltyStatus = 'too-bad'
            else if (followerAlignment <= -15 && alignment >= 30) loyaltyStatus = 'too-good'
          }

          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'adjust-social',
              alignment,
              npcId,
              reaction,
              reactionBand,
              beautyMod,
              raceMod,
              attireMod,
              buyMultiplier,
              sellMultiplier,
              loyaltyStatus,
              persuasionMasterBypass: persuasionMaster,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
          }
        }

        case 'drop-ground-item': {
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Heavy Iron Ballast'
          const weight = typeof raw.weight === 'number' && Number.isFinite(raw.weight) ? Math.max(0, Math.trunc(raw.weight)) : 100
          const id = `ground:${Date.now().toString(36)}:${this.#groundItems.size + 1}`
          const entry = { id, name: itemName, weight, mapId: ctx.mapId, tile: ctx.location }
          this.#groundItems.set(id, entry)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'drop-ground-item',
              dropped: entry,
              groundItemCount: this.#groundItems.size,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:drop-item', sourceTile: ctx.location }],
          }
        }

        case 'pickup-ground-item': {
          const query = typeof raw.itemId === 'string' && raw.itemId.trim() ? raw.itemId.trim() : typeof raw.itemName === 'string' ? raw.itemName.trim() : ''
          const qLow = query.toLowerCase()
          let hit: { id: string; name: string; weight: number; mapId: string; tile: readonly [number, number] } | null = null
          for (const g of this.#groundItems.values()) {
            if (!qLow || g.id === query || g.name.toLowerCase().includes(qLow)) {
              hit = g
              break
            }
          }
          if (!hit) {
            return { ok: false, code: 'NOT_FOUND', message: `Ground item "${query}" not found.` }
          }
          const st = Math.max(1, actor.attributes.strength ?? 8)
          const capacity = Math.max(300, Math.min(10000, st * 500))
          const carriedWeight = typeof raw.carriedWeight === 'number' && Number.isFinite(raw.carriedWeight) ? Math.max(0, Math.trunc(raw.carriedWeight)) : 0
          if (carriedWeight + hit.weight > capacity) {
            return {
              ok: false,
              code: 'TOO_HEAVY',
              message: `Cannot pick up ${hit.name} (${hit.weight} st): exceeds carrying capacity (${carriedWeight + hit.weight} / ${capacity} st).`,
            }
          }
          this.#groundItems.delete(hit.id)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'pickup-ground-item',
              pickedUp: hit,
              carriedWeightAfter: carriedWeight + hit.weight,
              capacity,
              groundItemCount: this.#groundItems.size,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:pickup-item', sourceTile: ctx.location }],
          }
        }

        case 'bash-object': {
          if (actor.unconscious) {
            return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot bash objects while unconscious.' }
          }
          const objectId = typeof raw.objectId === 'string' && raw.objectId.trim() ? raw.objectId.trim() : 'door:locked'
          const maxHp = typeof raw.maxHp === 'number' && Number.isFinite(raw.maxHp) ? Math.max(10, Math.trunc(raw.maxHp)) : 30
          const st = Math.max(1, actor.attributes.strength ?? 8)
          const rawDmg = typeof raw.damage === 'number' && Number.isFinite(raw.damage) ? Math.max(1, Math.trunc(raw.damage)) : Math.max(6, Math.round(st * 1.5))
          const material = typeof raw.material === 'string' ? raw.material.trim().toLowerCase() : 'wood'
          const unarmed = raw.unarmed === true
          const cur = this.#objectDurability.get(objectId) ?? { hp: maxHp, maxHp, broken: false }
          const nextHp = Math.max(0, cur.hp - rawDmg)
          const broken = nextHp <= 0
          this.#objectDurability.set(objectId, { hp: nextHp, maxHp: cur.maxHp, broken })
          const weaponWear = unarmed ? 0 : material === 'iron' || material === 'stone' ? 6 : 2
          const selfHandDamage = unarmed ? (material === 'iron' || material === 'stone' ? 3 : 1) : 0
          if (selfHandDamage > 0) {
            actor.hitPoints = Math.max(1, actor.hitPoints - selfHandDamage)
          }
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 2)
          if (broken) {
            const lock = this.#locks.get(objectId)
            if (lock) lock.locked = false
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'bash-object',
              objectId,
              damageDealt: rawDmg,
              remainingHp: nextHp,
              maxHp: cur.maxHp,
              broken,
              unlocked: broken,
              weaponWear,
              selfHandDamage,
              noiseAlertedNearby: true,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: broken ? 'sfx:bash-break' : 'sfx:bash-hit',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'poison-tick': {
          const cure = raw.cure === true
          const applyPoison = typeof raw.applyPoison === 'number' && Number.isFinite(raw.applyPoison) ? Math.max(0, Math.trunc(raw.applyPoison)) : 0
          const ticks = typeof raw.ticks === 'number' && Number.isFinite(raw.ticks) ? Math.max(0, Math.min(20, Math.trunc(raw.ticks))) : 1
          let poison = this.#actorPoison.get(ctx.actorId) ?? 0
          if (cure) {
            poison = 0
            this.#actorPoison.set(ctx.actorId, 0)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'poison-tick',
                cured: true,
                poisonLevel: 0,
                damageTaken: 0,
                hitPoints: actor.hitPoints,
                maxHitPoints: actor.maxHitPoints,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:potion', sourceTile: ctx.location }],
            }
          }
          if (applyPoison > 0) poison = Math.min(100, poison + applyPoison)
          const cn = Math.max(1, actor.attributes.constitution ?? 8)
          const decayPerTick = Math.max(2, Math.floor(cn / 2))
          let totalDamage = 0
          for (let i = 0; i < ticks && poison > 0; i++) {
            const dmg = Math.max(1, Math.ceil(poison / 12))
            totalDamage += dmg
            actor.hitPoints = Math.max(1, actor.hitPoints - dmg)
            poison = Math.max(0, poison - decayPerTick)
          }
          this.#actorPoison.set(ctx.actorId, poison)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'poison-tick',
              cured: false,
              poisonLevel: poison,
              damageTaken: totalDamage,
              hitPoints: actor.hitPoints,
              maxHitPoints: actor.maxHitPoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues:
              totalDamage > 0
                ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:poison-tick', sourceTile: ctx.location }]
                : [],
          }
        }

        case 'reload-weapon': {
          const weaponId = typeof raw.weaponId === 'string' && raw.weaponId.trim() ? raw.weaponId.trim() : 'fine-revolver'
          const ammoKind: 'bullets' | 'arrows' | 'fuel' | 'charges' =
            raw.ammoKind === 'arrows' || raw.ammoKind === 'fuel' || raw.ammoKind === 'charges' ? raw.ammoKind : 'bullets'
          const capacity = typeof raw.capacity === 'number' && Number.isFinite(raw.capacity) ? Math.max(1, Math.min(60, Math.trunc(raw.capacity))) : 6
          const existing = this.#weaponMagazines.get(ctx.actorId) ?? {
            weaponId,
            ammoKind,
            loaded: 0,
            capacity,
            reserve: typeof raw.reserve === 'number' && Number.isFinite(raw.reserve) ? Math.max(0, Math.trunc(raw.reserve)) : 24,
          }
          const reserve = typeof raw.reserve === 'number' && Number.isFinite(raw.reserve) ? Math.max(0, Math.trunc(raw.reserve)) : existing.reserve
          const currentLoaded = typeof raw.loaded === 'number' && Number.isFinite(raw.loaded) ? Math.max(0, Math.min(capacity, Math.trunc(raw.loaded))) : existing.loaded
          const needed = Math.max(0, capacity - currentLoaded)
          if (reserve <= 0 && needed > 0) {
            return { ok: false, code: 'OUT_OF_AMMO', message: `Out of ${ammoKind} — cannot reload ${weaponId}.` }
          }
          const transfer = Math.min(needed, reserve)
          const next = { weaponId, ammoKind, loaded: currentLoaded + transfer, capacity, reserve: reserve - transfer }
          this.#weaponMagazines.set(ctx.actorId, next)
          if (this.#combatScheduler.snapshot().active) {
            const spent = this.#combatScheduler.spendAction(ctx.actorId, 2, true)
            actor.fatiguePoints = spent.remainingFatigue
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'reload-weapon',
              weaponId: next.weaponId,
              ammoKind: next.ammoKind,
              reloadedCount: transfer,
              loaded: next.loaded,
              capacity: next.capacity,
              reserve: next.reserve,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:reload', sourceTile: ctx.location }],
          }
        }

        case 'publish-headline': {
          const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'HERO OF SHROUDED HILLS FREES THE BRIDGE!'
          const body =
            typeof raw.body === 'string' && raw.body.trim()
              ? raw.body.trim()
              : 'Constable Owens credits a resourceful traveler with breaking Lukan the Witless and reopening commerce toward Tarant.'
          const reputation = typeof raw.reputation === 'string' && raw.reputation.trim() ? raw.reputation.trim() : undefined
          const cal = this.#worldClock.now()
          const entry = {
            id: `issue-${this.#tarantianHeadlines.length + 1}`,
            issue: this.#tarantianHeadlines.length + 1,
            title,
            body,
            ...(reputation ? { reputation } : {}),
            publishedDay: cal.day,
          }
          this.#tarantianHeadlines.push(entry)
          if (reputation && !actor.reputations.includes(reputation)) {
            actor.reputations = [...actor.reputations, reputation]
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'publish-headline',
              published: entry,
              totalIssues: this.#tarantianHeadlines.length,
              headlines: [...this.#tarantianHeadlines],
              reputations: [...actor.reputations],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:paper' }],
          }
        }

        case 'throw-explosive': {
          if (actor.unconscious) {
            return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot throw explosives while unconscious.' }
          }
          const grenadeName = typeof raw.grenadeName === 'string' && raw.grenadeName.trim() ? raw.grenadeName.trim() : 'Molotov Cocktail'
          const lower = grenadeName.toLowerCase()
          const throwingRanks = actor.skills.throwing?.ranks ?? 0
          const spec = /stun/i.test(lower)
            ? { damage: 4, fatigueDamage: 30, radius: 4, status: 'stunned' }
            : /flash/i.test(lower)
              ? { damage: 2, fatigueDamage: 12, radius: 4, status: 'blinded' }
              : /smoke/i.test(lower)
                ? { damage: 0, fatigueDamage: 0, radius: 4, status: 'obscured' }
                : /paralys/i.test(lower)
                  ? { damage: 6, fatigueDamage: 20, radius: 3, status: 'paralyzed' }
                  : /explosive|dynamite/i.test(lower)
                    ? { damage: 38 + throwingRanks * 3, fatigueDamage: 14, radius: 4, status: 'knockdown' }
                    : { damage: 24 + throwingRanks * 2, fatigueDamage: 8, radius: 3, status: 'burning' }

          const targets = Array.isArray(raw.targets)
            ? raw.targets.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            : typeof raw.targetId === 'string' && raw.targetId.trim()
              ? [raw.targetId.trim()]
              : ['target']
          if (this.#combatScheduler.snapshot().active) {
            const spent = this.#combatScheduler.spendAction(ctx.actorId, 4, true)
            actor.fatiguePoints = spent.remainingFatigue
          }
          actor.prowling = false
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'throw-explosive',
              grenadeName,
              radiusTiles: spec.radius,
              damagePerTarget: spec.damage,
              fatigueDamagePerTarget: spec.fatigueDamage,
              statusEffect: spec.status,
              affectedTargets: targets,
              affectedCount: targets.length,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:explosion', sourceTile: ctx.location }],
          }
        }

        case 'refresh-merchant-stock': {
          const merchantId = typeof raw.merchantId === 'string' && raw.merchantId.trim() ? raw.merchantId.trim() : 'merchant:ristezze'
          const advanceHours = typeof raw.advanceHours === 'number' && Number.isFinite(raw.advanceHours) ? Math.max(0, Math.min(168, Math.trunc(raw.advanceHours))) : 0
          if (advanceHours > 0) {
            this.#worldClock.advanceMinutes(advanceHours * 60)
          }
          const cal = this.#worldClock.now()
          const lastDay = this.#merchantRestockDays.get(merchantId) ?? 0
          const force = raw.force === true
          if (!force && lastDay === cal.day && cal.day > 0) {
            return {
              ok: true,
              mutated: advanceHours > 0,
              result: {
                kind: 'refresh-merchant-stock',
                merchantId,
                refreshed: false,
                day: cal.day,
                reason: 'ALREADY_RESTOCKED_TODAY',
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [],
            }
          }
          this.#merchantRestockDays.set(merchantId, cal.day)
          const merchantGold = 1200 + (cal.day % 5) * 250
          const stock = [
            { name: 'Healing Salve', qty: 3 + (cal.day % 3), price: 45 },
            { name: 'Fatigue Restorer', qty: 2 + (cal.day % 2), price: 55 },
            { name: 'Bullets', qty: 30, price: 2 },
            { name: 'Ginka Root', qty: 4, price: 12 },
            { name: 'Kadura Stem', qty: 4, price: 14 },
            { name: cal.day % 2 === 0 ? 'Molotov Cocktail' : 'Stun Grenade', qty: 2, price: 95 },
          ]
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'refresh-merchant-stock',
              merchantId,
              refreshed: true,
              day: cal.day,
              merchantGold,
              stock,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:coins' }],
          }
        }

        case 'recruit-follower': {
          const followerName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Virgil'
          const followerId = typeof raw.followerId === 'string' && raw.followerId.trim()
            ? raw.followerId.trim()
            : `follower:${followerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
          const exemptFromCap = raw.exemptFromCap === true || /dog|mutt|automaton|arachnid/i.test(followerName)
          const followerAlignment = typeof raw.alignment === 'number' && Number.isFinite(raw.alignment) ? clampInt(raw.alignment, -100, 100) : 15
          const list = this.#partyFollowers.get(ctx.actorId) ?? []
          if (list.some(f => f.id === followerId || f.name.toLowerCase() === followerName.toLowerCase())) {
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'recruit-follower',
                alreadyRecruited: true,
                followerName,
                followers: [...list],
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [],
            }
          }
          const ch = Math.max(1, actor.attributes.charisma ?? 8)
          const persuasionBonus = actor.skills.persuasion?.training === 'expert' || actor.skills.persuasion?.training === 'master' ? 1 : 0
          const maxFollowers = Math.max(1, Math.floor(ch / 4)) + persuasionBonus
          const counted = list.filter(f => !f.exemptFromCap).length
          if (!exemptFromCap && counted >= maxFollowers) {
            return {
              ok: false,
              code: 'PARTY_FULL',
              message: `Cannot recruit ${followerName}: party full (${counted}/${maxFollowers} followers at CH ${ch}).`,
            }
          }
          const entry = { id: followerId, name: followerName, alignment: followerAlignment, order: 'follow' as const, exemptFromCap }
          const next = [...list, entry]
          this.#partyFollowers.set(ctx.actorId, next)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'recruit-follower',
              recruited: entry,
              countedFollowers: next.filter(f => !f.exemptFromCap).length,
              maxFollowers,
              followers: next,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:quest' }],
          }
        }

        case 'dismiss-follower': {
          const query = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().toLowerCase() : typeof raw.followerId === 'string' ? raw.followerId.trim().toLowerCase() : ''
          const list = this.#partyFollowers.get(ctx.actorId) ?? []
          const idx = list.findIndex(f => f.id.toLowerCase() === query || f.name.toLowerCase().includes(query))
          if (idx < 0) {
            return { ok: false, code: 'NOT_FOUND', message: `Follower "${query}" is not in your party.` }
          }
          const [removed] = list.splice(idx, 1)
          this.#partyFollowers.set(ctx.actorId, [...list])
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'dismiss-follower',
              dismissed: removed,
              followers: [...list],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
          }
        }

        case 'set-follower-order': {
          const query = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().toLowerCase() : ''
          const order: 'follow' | 'wait' | 'backoff' | 'attack' =
            raw.order === 'wait' || raw.order === 'backoff' || raw.order === 'attack' ? raw.order : 'follow'
          const list = this.#partyFollowers.get(ctx.actorId) ?? []
          const hit = list.find(f => !query || f.id.toLowerCase() === query || f.name.toLowerCase().includes(query))
          if (!hit) {
            return { ok: false, code: 'NOT_FOUND', message: `Follower "${query}" is not in your party.` }
          }
          hit.order = order
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'set-follower-order',
              follower: { ...hit },
              order,
              followers: [...list],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
          }
        }

        case 'evaluate-item-aptitude': {
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Arcane Sword'
          const itemAffinity: 'magick' | 'tech' | 'neutral' =
            raw.affinity === 'tech' || raw.affinity === 'neutral'
              ? raw.affinity
              : /revolver|rifle|pistol|gun|capacitor|pyrotechnic|tesla|mechanized/i.test(itemName)
                ? 'tech'
                : /arcane|magick|mystic|enchanted|staff|robe/i.test(itemName)
                  ? 'magick'
                  : 'neutral'
          const aptitude = typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
            ? clampInt(raw.aptitudeOverride, -100, 100)
            : actor.aptitude
          let magickPowerAvailablePct = 0
          let critFailPenaltyPct = 0
          let effectiveBonusPct = 100
          let status: 'optimal' | 'attuned' | 'neutral' | 'interference-risk' | 'critical-mismatch' = 'neutral'

          if (itemAffinity === 'magick') {
            magickPowerAvailablePct = Math.max(0, Math.min(100, Math.round(50 + aptitude * 0.5)))
            effectiveBonusPct = magickPowerAvailablePct
            if (aptitude <= -40) {
              critFailPenaltyPct = Math.min(60, Math.round(Math.abs(aptitude) * 0.5))
              status = 'critical-mismatch'
            } else if (aptitude < -15) {
              critFailPenaltyPct = 15
              status = 'interference-risk'
            } else if (aptitude >= 50) {
              status = 'optimal'
            } else {
              status = 'attuned'
            }
          } else if (itemAffinity === 'tech') {
            effectiveBonusPct = Math.max(25, Math.min(100, Math.round(50 - aptitude * 0.5)))
            if (aptitude >= 40) {
              critFailPenaltyPct = Math.min(65, Math.round(aptitude * 0.55))
              status = 'critical-mismatch'
            } else if (aptitude > 15) {
              critFailPenaltyPct = 18
              status = 'interference-risk'
            } else if (aptitude <= -50) {
              status = 'optimal'
            } else {
              status = 'attuned'
            }
          }
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'evaluate-item-aptitude',
              itemName,
              itemAffinity,
              actorAptitude: aptitude,
              magickPowerAvailablePct,
              effectiveBonusPct,
              critFailPenaltyPct,
              status,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [],
          }
        }

        case 'evaluate-dialogue-check': {
          const checkKind: 'persuasion' | 'intimidate' | 'bribe' | 'intelligence' =
            raw.checkKind === 'intimidate' || raw.checkKind === 'bribe' || raw.checkKind === 'intelligence' ? raw.checkKind : 'persuasion'
          const difficulty = typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty) ? Math.max(1, Math.min(20, Math.trunc(raw.difficulty))) : 8
          const bribeCost = typeof raw.bribeCost === 'number' && Number.isFinite(raw.bribeCost) ? Math.max(10, Math.trunc(raw.bribeCost)) : 100
          const intel = typeof raw.intelligenceOverride === 'number' && Number.isFinite(raw.intelligenceOverride)
            ? clampInt(raw.intelligenceOverride, 1, 20)
            : (actor.attributes.intelligence ?? 8)
          const dumbDialogue = intel <= 4
          const persuasionRanks = actor.skills.persuasion?.ranks ?? 0
          const persuasionTierBonus = trainingTierToNumber(actor.skills.persuasion?.training ?? 'none') * 2
          const ch = actor.attributes.charisma ?? 8
          const st = actor.attributes.strength ?? 8

          let passed = false
          let score = 0
          let reason = ''
          let xpAwarded = 0

          if (checkKind === 'bribe') {
            score = actor.gold
            if (actor.gold >= bribeCost) {
              actor.gold -= bribeCost
              passed = true
              reason = `Bribe accepted (-${bribeCost}g)`
            } else {
              passed = false
              reason = `Insufficient gold (${actor.gold}g / ${bribeCost}g needed)`
            }
          } else if (checkKind === 'intimidate') {
            score = st + Math.floor(ch / 3)
            passed = score >= difficulty
            reason = passed ? `Intimidation succeeded (${score} >= ${difficulty})` : `Intimidation failed (${score} < ${difficulty})`
          } else if (checkKind === 'intelligence') {
            score = intel
            passed = !dumbDialogue && score >= difficulty
            reason = dumbDialogue ? 'Low-Intelligence dumb speech triggered (IN <= 4)' : passed ? `Intellect check passed (${score} >= ${difficulty})` : `Intellect check failed (${score} < ${difficulty})`
          } else {
            score = Math.floor(ch / 2) + persuasionRanks * 2 + persuasionTierBonus
            passed = !dumbDialogue && score >= difficulty
            if (passed) {
              xpAwarded = 150
              actor.experiencePoints += xpAwarded
            }
            reason = dumbDialogue
              ? 'Dumb dialogue path (IN <= 4) overrides persuasion'
              : passed
                ? `Persuasion succeeded (${score} >= ${difficulty}, +${xpAwarded} XP)`
                : `Persuasion failed (${score} < ${difficulty})`
          }
          this.#touched = true
          return {
            ok: true,
            mutated: passed || checkKind === 'bribe',
            result: {
              kind: 'evaluate-dialogue-check',
              checkKind,
              difficulty,
              score,
              passed,
              dumbDialogue,
              xpAwarded,
              goldRemaining: actor.gold,
              reason,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: passed ? 'ui:quest' : 'ui:button' }],
          }
        }

        case 'identify-gear': {
          const itemId = typeof raw.itemId === 'string' && raw.itemId.trim() ? raw.itemId.trim() : 'item:unidentified-ring'
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Mystic Ring of Protection'
          const method: 'wise-woman' | 'divine-magic' | 'scroll' =
            raw.method === 'divine-magic' || raw.method === 'scroll' ? raw.method : 'wise-woman'
          const key = `${ctx.actorId}:${itemId}`
          const alreadyIdentified = this.#identifiedGear.has(key)
          const fee = method === 'wise-woman' ? 100 : 0
          if (!alreadyIdentified && fee > 0 && actor.gold < fee) {
            return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Wise Woman identification requires ${fee}g (have ${actor.gold}g).` }
          }
          if (!alreadyIdentified && fee > 0) actor.gold -= fee
          this.#identifiedGear.add(key)
          this.#touched = true
          return {
            ok: true,
            mutated: !alreadyIdentified,
            result: {
              kind: 'identify-gear',
              itemId,
              identifiedName: itemName,
              method,
              feePaid: alreadyIdentified ? 0 : fee,
              alreadyIdentified,
              revealedBonus: '+10% Damage Resistance & +2 AC',
              valueMultiplier: 3,
              goldRemaining: actor.gold,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:identify', sourceTile: ctx.location }],
          }
        }

        case 'consume-tech-charge': {
          const deviceName = typeof raw.deviceName === 'string' && raw.deviceName.trim() ? raw.deviceName.trim() : 'Tesla Rod'
          const chargeKind: 'battery' | 'fuel' = raw.chargeKind === 'fuel' ? 'fuel' : 'battery'
          const key = `${ctx.actorId}:${chargeKind}`
          const recharge = typeof raw.recharge === 'number' && Number.isFinite(raw.recharge) ? Math.max(0, Math.trunc(raw.recharge)) : 0
          const cost = typeof raw.cost === 'number' && Number.isFinite(raw.cost) ? Math.max(0, Math.trunc(raw.cost)) : 1
          let current = this.#techCharges.get(key) ?? 10
          if (recharge > 0) {
            current = Math.min(200, current + recharge)
            this.#techCharges.set(key, current)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'consume-tech-charge',
                deviceName,
                chargeKind,
                recharged: recharge,
                chargesRemaining: current,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:reload', sourceTile: ctx.location }],
            }
          }
          if (current < cost) {
            return { ok: false, code: 'OUT_OF_CHARGES', message: `${deviceName} out of ${chargeKind} charges (${current}/${cost} needed).` }
          }
          current -= cost
          this.#techCharges.set(key, current)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'consume-tech-charge',
              deviceName,
              chargeKind,
              consumed: cost,
              chargesRemaining: current,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:electric', sourceTile: ctx.location }],
          }
        }

        case 'evaluate-ending-epilogue': {
          const kerghanOutcome: 'persuaded' | 'defeated' | 'joined' =
            raw.kerghanOutcome === 'persuaded' || raw.kerghanOutcome === 'joined' ? raw.kerghanOutcome : 'defeated'
          const alignment = typeof raw.alignmentOverride === 'number' && Number.isFinite(raw.alignmentOverride)
            ? clampInt(raw.alignmentOverride, -100, 100)
            : (this.#actorAlignments.get(ctx.actorId) ?? 0)
          const aptitude = typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
            ? clampInt(raw.aptitudeOverride, -100, 100)
            : actor.aptitude
          const reps = new Set([
            ...actor.reputations.map(r => r.toLowerCase()),
            ...this.#tarantianHeadlines.flatMap(h => (h.reputation ? [h.reputation.toLowerCase()] : [])),
          ])
          const slides: Array<{ readonly region: string; readonly headline: string; readonly narration: string }> = [
            {
              region: 'The Void & Kerghan',
              headline:
                kerghanOutcome === 'persuaded'
                  ? 'Kerghan Laid to Rest by Reason'
                  : kerghanOutcome === 'joined'
                    ? 'The Age of Endless Stillness'
                    : 'Kerghan Vanquished in the Void',
              narration:
                kerghanOutcome === 'persuaded'
                  ? 'Through unwavering persuasion, the Living One convinced Kerghan that life — for all its sorrow — is worth living. The first necromancer surrendered his dark crusade and passed into quiet peace.'
                  : kerghanOutcome === 'joined'
                    ? 'Uniting with Kerghan inside the Void, the Living One swept across Arcanum and brought an eternal, silent stillness to every mortal realm.'
                    : 'With Vendigrothian craft and arcane resolve, the Living One struck down Kerghan inside his obsidian citadel, sealing the Void against his return forever.',
            },
            {
              region: 'Shrouded Hills',
              headline: reps.has('hero of shrouded hills') ? 'Shrouded Hills Prospers' : 'A Quiet Mining Town Endures',
              narration: reps.has('hero of shrouded hills')
                ? 'Freed from Lukan the Witless and the bandits at the bridge, Shrouded Hills flourished as a bustling gateway along the road to Tarant.'
                : 'Shrouded Hills slowly rebuilt its silver trade, remembering the lone survivor who walked down from the burning wreckage of the IFS Zephyr.',
            },
            {
              region: 'Tarant & The Industrial Age',
              headline: aptitude <= -30 ? 'Golden Age of Steam & Invention' : aptitude >= 30 ? 'Resurgence of the Arcane Colleges' : 'Balance of Magick and Steam',
              narration:
                aptitude <= -30
                  ? 'Inspired by a legendary Technologist, Tarant’s factories and steam railways expanded across the continent, ushering in an unmatched era of precision engineering.'
                  : aptitude >= 30
                    ? 'Guided by a master of the Sixteen Colleges, the mages of Tulla and Tarant restored the ancient ley lines and tempered the smoke of the industrial mills.'
                    : 'Neither steam nor sorcery claimed total dominion; instead, Arcanum entered a hard-won equilibrium between the Industrial Council and the Arcane Colleges.',
            },
            {
              region: 'The Living One',
              headline: alignment >= 30 ? 'Legend of the Benevolent Savior' : alignment <= -30 ? 'Shadow of the Dark Sovereign' : 'The Pragmatic Wanderer',
              narration:
                alignment >= 30
                  ? 'Statues of the Living One were raised from Caladon to Ashbury, celebrated for generations as the selfless champion who delivered Arcanum from ruin.'
                  : alignment <= -30
                    ? 'Whispered of in taverns across Cumbria and Tarant, the Living One’s ruthless deeds cast a long, formidable shadow over the new century.'
                    : 'Having reshaped the fate of kingdoms without bowing to dogma, the Living One vanished into legend — remembered wherever travelers gather by lamplight.',
            },
          ]
          this.#epilogue = {
            endingId: `ending:${kerghanOutcome}`,
            title: slides[0]!.headline,
            slides: slides.map((s, idx) => ({ id: `slide-${idx + 1}`, heading: `${s.region} — ${s.headline}`, text: s.narration })),
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-ending-epilogue',
              kerghanOutcome,
              alignment,
              aptitude,
              slideCount: slides.length,
              slides,
              epilogue: this.#epilogue,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: 'music:epilogue' }],
          }
        }

        case 'commit-crime': {
          const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
          const crimeKind: 'theft' | 'assault' | 'trespass' | 'murder' =
            raw.crimeKind === 'assault' || raw.crimeKind === 'trespass' || raw.crimeKind === 'murder'
              ? raw.crimeKind
              : 'theft'
          const witnessed = raw.witnessed !== false
          const witnessName = typeof raw.witnessName === 'string' && raw.witnessName.trim() ? raw.witnessName.trim() : 'Town Guard'
          const key = `${ctx.actorId}:${town.toLowerCase()}`
          const record = this.#townBounties.get(key) ?? {
            town,
            bountyGold: 0,
            crimes: [],
            guardsHostile: false,
            witnessCount: 0,
          }
          if (!witnessed) {
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'commit-crime',
                town,
                crimeKind,
                witnessed: false,
                witnessName,
                bountyGold: record.bountyGold,
                guardsHostile: record.guardsHostile,
                guardsAlerted: false,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          const bountyByCrime: Record<typeof crimeKind, number> = {
            trespass: 100,
            theft: 150,
            assault: 300,
            murder: 1000,
          }
          const alignPenaltyByCrime: Record<typeof crimeKind, number> = {
            trespass: -2,
            theft: -5,
            assault: -10,
            murder: -25,
          }
          record.bountyGold += bountyByCrime[crimeKind]
          record.crimes.push(crimeKind)
          record.guardsHostile = true
          record.witnessCount += 1
          this.#townBounties.set(key, record)
          const prevAlign = this.#actorAlignments.get(ctx.actorId) ?? 0
          const alignment = clampInt(prevAlign + alignPenaltyByCrime[crimeKind], -100, 100)
          this.#actorAlignments.set(ctx.actorId, alignment)
          const reactKey = `${ctx.actorId}:${witnessName.toLowerCase()}`
          const reaction = clampInt((this.#npcReactions.get(reactKey) ?? 50) - 25, 0, 100)
          this.#npcReactions.set(reactKey, reaction)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'commit-crime',
              town,
              crimeKind,
              witnessed: true,
              witnessName,
              bountyGold: record.bountyGold,
              guardsHostile: record.guardsHostile,
              guardsAlerted: true,
              witnessCount: record.witnessCount,
              alignment,
              reaction,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:guard-alert', sourceTile: ctx.location }],
          }
        }

        case 'resolve-bounty': {
          const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
          const method: 'pay-fine' | 'bribe' | 'persuade' =
            raw.method === 'bribe' || raw.method === 'persuade' ? raw.method : 'pay-fine'
          const key = `${ctx.actorId}:${town.toLowerCase()}`
          const record = this.#townBounties.get(key) ?? {
            town,
            bountyGold: 0,
            crimes: [],
            guardsHostile: false,
            witnessCount: 0,
          }
          if (record.bountyGold <= 0 && !record.guardsHostile) {
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'resolve-bounty',
                town,
                method,
                cleared: true,
                paidGold: 0,
                bountyGold: 0,
                guardsHostile: false,
                gold: actor.gold,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          if (method === 'pay-fine') {
            if (actor.gold < record.bountyGold) {
              return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${record.bountyGold} gold to pay fine in ${town}.` }
            }
            const paidGold = record.bountyGold
            actor.gold -= paidGold
            record.bountyGold = 0
            record.guardsHostile = false
            this.#townBounties.set(key, record)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'resolve-bounty',
                town,
                method,
                cleared: true,
                paidGold,
                bountyGold: 0,
                guardsHostile: false,
                gold: actor.gold,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
            }
          }
          if (method === 'bribe') {
            const bribeGold = Math.max(50, Math.round(record.bountyGold * 0.5))
            if (actor.gold < bribeGold) {
              return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${bribeGold} gold to bribe guards in ${town}.` }
            }
            actor.gold -= bribeGold
            record.bountyGold = 0
            record.guardsHostile = false
            this.#townBounties.set(key, record)
            const alignment = clampInt((this.#actorAlignments.get(ctx.actorId) ?? 0) - 3, -100, 100)
            this.#actorAlignments.set(ctx.actorId, alignment)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'resolve-bounty',
                town,
                method,
                cleared: true,
                paidGold: bribeGold,
                bountyGold: 0,
                guardsHostile: false,
                alignment,
                gold: actor.gold,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
            }
          }
          const persuasionRanks =
            typeof raw.persuasionOverride === 'number' && Number.isFinite(raw.persuasionOverride)
              ? Math.max(0, Math.round(raw.persuasionOverride))
              : (actor.skills.persuasion?.ranks ?? 0)
          const charisma = actor.attributes.charisma ?? 8
          const score = persuasionRanks * 2 + Math.floor((charisma - 8) / 2)
          const dc = Math.max(1, Math.ceil(record.bountyGold / 150))
          const cleared = score >= dc
          if (cleared) {
            record.bountyGold = 0
            record.guardsHostile = false
            this.#townBounties.set(key, record)
            this.#touched = true
          }
          return {
            ok: true,
            mutated: cleared,
            result: {
              kind: 'resolve-bounty',
              town,
              method,
              cleared,
              paidGold: 0,
              score,
              dc,
              bountyGold: record.bountyGold,
              guardsHostile: record.guardsHostile,
              gold: actor.gold,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'use-arcane-item': {
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Scroll of Harm'
          const itemKind: 'scroll' | 'staff' =
            raw.kind === 'scroll' || raw.kind === 'staff'
              ? raw.kind
              : itemName.toLowerCase().includes('scroll')
                ? 'scroll'
                : 'staff'
          const spellName =
            typeof raw.spellName === 'string' && raw.spellName.trim()
              ? raw.spellName.trim()
              : itemName.replace(/^scroll of\s+/i, '').replace(/^staff of\s+/i, '').replace(/^arcane staff$/i, 'Harm')
          const aptitude =
            typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
              ? clampInt(raw.aptitudeOverride, -100, 100)
              : actor.aptitude
          const recharge = typeof raw.recharge === 'number' && Number.isFinite(raw.recharge) ? Math.max(0, Math.round(raw.recharge)) : 0
          const maxCharges = typeof raw.maxCharges === 'number' && Number.isFinite(raw.maxCharges) ? Math.max(10, Math.round(raw.maxCharges)) : 80
          const chargeCost = typeof raw.chargeCost === 'number' && Number.isFinite(raw.chargeCost) ? Math.max(1, Math.round(raw.chargeCost)) : 15
          const key = `${ctx.actorId}:${itemName.toLowerCase()}`

          if (itemKind === 'staff' && recharge > 0) {
            const cur = this.#arcaneStaffCharges.get(key) ?? { itemName, charges: maxCharges, maxCharges }
            cur.charges = Math.min(cur.maxCharges, cur.charges + recharge)
            this.#arcaneStaffCharges.set(key, cur)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'use-arcane-item',
                itemKind,
                itemName,
                spellName,
                recharged: recharge,
                chargesRemaining: cur.charges,
                maxCharges: cur.maxCharges,
                fatigueCost: 0,
                heroFatigue: actor.fatiguePoints,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }

          if (aptitude <= -50) {
            return {
              ok: false,
              code: 'MAGICK_INTERFERENCE',
              message: `${itemName} fizzled due to high Technological Aptitude (${aptitude}).`,
            }
          }

          if (itemKind === 'scroll') {
            const effectAmount = Math.max(12, Math.round(24 * (1 + Math.max(0, aptitude) / 100)))
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'use-arcane-item',
                itemKind: 'scroll',
                itemName,
                spellName,
                consumedScroll: true,
                fatigueCost: 0,
                heroFatigue: actor.fatiguePoints,
                effectAmount,
                aptitude,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-scroll', sourceTile: ctx.location }],
            }
          }

          const staff = this.#arcaneStaffCharges.get(key) ?? { itemName, charges: maxCharges, maxCharges }
          if (staff.charges < chargeCost) {
            return {
              ok: false,
              code: 'OUT_OF_MANA',
              message: `${itemName} has only ${staff.charges}/${staff.maxCharges} mana (needs ${chargeCost}).`,
            }
          }
          staff.charges -= chargeCost
          this.#arcaneStaffCharges.set(key, staff)
          const effectAmount = Math.max(15, Math.round(28 * (1 + Math.max(0, aptitude) / 100)))
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'use-arcane-item',
              itemKind: 'staff',
              itemName,
              spellName,
              chargeCost,
              chargesRemaining: staff.charges,
              maxCharges: staff.maxCharges,
              fatigueCost: 0,
              heroFatigue: actor.fatiguePoints,
              effectAmount,
              aptitude,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-staff', sourceTile: ctx.location }],
          }
        }

        case 'tick-maintained-spells': {
          const action: 'cast' | 'tick' | 'list' =
            raw.action === 'cast' || raw.action === 'list' ? raw.action : 'tick'
          const intelligence =
            typeof raw.intelligenceOverride === 'number' && Number.isFinite(raw.intelligenceOverride)
              ? clampInt(raw.intelligenceOverride, 1, 20)
              : (actor.attributes.intelligence ?? 8)
          const maxSlots = Math.max(1, Math.min(5, Math.floor(intelligence / 4)))
          const slots = this.#activeMaintainedSlots.get(ctx.actorId) ?? []
          this.#activeMaintainedSlots.set(ctx.actorId, slots)

          if (action === 'cast') {
            const spellName =
              typeof raw.spellName === 'string' && raw.spellName.trim() ? raw.spellName.trim() : 'Shield of Protection'
            const upkeepPerTick =
              typeof raw.upkeepPerTick === 'number' && Number.isFinite(raw.upkeepPerTick)
                ? Math.max(1, Math.round(raw.upkeepPerTick))
                : 4
            const existing = slots.find(s => s.spellName.toLowerCase() === spellName.toLowerCase())
            if (existing) {
              return {
                ok: true,
                mutated: false,
                result: {
                  kind: 'tick-maintained-spells',
                  action: 'cast',
                  spellName,
                  alreadyActive: true,
                  stacked: false,
                  activeSlots: slots.map(s => ({ ...s })),
                  maxSlots,
                  totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
                  fatigue: actor.fatiguePoints,
                  snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
                },
              }
            }
            if (slots.length >= maxSlots) {
              return {
                ok: false,
                code: 'MAINTAINED_SLOT_CAP',
                message: `Cannot maintain ${spellName}: at IN/4 slot cap (${slots.length}/${maxSlots} for IN ${intelligence}).`,
              }
            }
            slots.push({ spellName, upkeepPerTick })
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'tick-maintained-spells',
                action: 'cast',
                spellName,
                alreadyActive: false,
                stacked: false,
                activeSlots: slots.map(s => ({ ...s })),
                maxSlots,
                totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
                fatigue: actor.fatiguePoints,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }

          if (action === 'list') {
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'tick-maintained-spells',
                action: 'list',
                activeSlots: slots.map(s => ({ ...s })),
                maxSlots,
                totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
                fatigue: actor.fatiguePoints,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }

          const ticks = typeof raw.ticks === 'number' && Number.isFinite(raw.ticks) ? Math.max(1, Math.round(raw.ticks)) : 1
          const totalUpkeepPerTick = slots.reduce((sum, s) => sum + s.upkeepPerTick, 0)
          const drained = totalUpkeepPerTick * ticks
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - drained)
          let autoCancelled: string[] = []
          if (actor.fatiguePoints <= 0 && slots.length > 0) {
            autoCancelled = slots.map(s => s.spellName)
            slots.length = 0
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'tick-maintained-spells',
              action: 'tick',
              ticks,
              drainedFatigue: drained,
              fatigue: actor.fatiguePoints,
              maxFatigue: actor.maxFatigue,
              autoCancelled,
              activeSlots: slots.map(s => ({ ...s })),
              maxSlots,
              totalUpkeepPerTick: slots.reduce((sum, s) => sum + s.upkeepPerTick, 0),
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'degrade-equipment': {
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Rusty Dagger'
          const targetMaterial: 'flesh' | 'wood' | 'stone' | 'metal' =
            raw.targetMaterial === 'wood' || raw.targetMaterial === 'stone' || raw.targetMaterial === 'metal'
              ? raw.targetMaterial
              : 'flesh'
          const baseWear = typeof raw.wear === 'number' && Number.isFinite(raw.wear) ? Math.max(0, Math.round(raw.wear)) : 8
          const repairAmount = typeof raw.repair === 'number' && Number.isFinite(raw.repair) ? Math.max(0, Math.round(raw.repair)) : 0
          const unbreakable = raw.unbreakable === true || /^arcane\s+/i.test(itemName) || /kryggird/i.test(itemName)
          const key = `${ctx.actorId}:${itemName.toLowerCase()}`
          const rec = this.#equipmentCondition.get(key) ?? {
            itemName,
            condition: 100,
            maxCondition: 100,
            broken: false,
            unbreakable,
          }
          if (repairAmount > 0) {
            rec.condition = Math.min(rec.maxCondition, rec.condition + repairAmount)
            rec.broken = rec.condition <= 0
            this.#equipmentCondition.set(key, rec)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'degrade-equipment',
                itemName,
                repaired: repairAmount,
                condition: rec.condition,
                maxCondition: rec.maxCondition,
                broken: rec.broken,
                damageMultiplier: rec.broken ? 0.25 : 1,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:repair', sourceTile: ctx.location }],
            }
          }
          const materialMult = targetMaterial === 'stone' ? 3 : targetMaterial === 'metal' ? 2 : targetMaterial === 'wood' ? 1.5 : 1
          const effectiveWear = rec.unbreakable ? 0 : Math.round(baseWear * materialMult)
          rec.condition = Math.max(0, rec.condition - effectiveWear)
          rec.broken = rec.condition <= 0
          this.#equipmentCondition.set(key, rec)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'degrade-equipment',
              itemName,
              targetMaterial,
              materialMultiplier: materialMult,
              wearApplied: effectiveWear,
              unbreakable: rec.unbreakable,
              condition: rec.condition,
              maxCondition: rec.maxCondition,
              broken: rec.broken,
              damageMultiplier: rec.broken ? 0.25 : rec.condition < 30 ? 0.75 : 1,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: rec.broken ? 'sfx:weapon-break' : 'sfx:hit-stone',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'evaluate-lighting': {
          const ambientLight: 'daylight' | 'dusk' | 'night' | 'dungeon' =
            raw.ambientLight === 'dusk' || raw.ambientLight === 'night' || raw.ambientLight === 'dungeon'
              ? raw.ambientLight
              : 'daylight'
          const lightSource: 'none' | 'torch' | 'lantern' | 'illuminate' | 'helm-of-light' =
            raw.lightSource === 'torch' ||
            raw.lightSource === 'lantern' ||
            raw.lightSource === 'illuminate' ||
            raw.lightSource === 'helm-of-light'
              ? raw.lightSource
              : 'none'
          const prowling = raw.prowling === true
          const basePenaltyByAmbient: Record<typeof ambientLight, number> = {
            daylight: 0,
            dusk: -15,
            night: -30,
            dungeon: -40,
          }
          const radiusBySource: Record<typeof lightSource, number> = {
            none: 0,
            torch: 8,
            lantern: 12,
            illuminate: 14,
            'helm-of-light': 10,
          }
          const lightRadiusTiles = radiusBySource[lightSource]
          const toHitPenaltyPct = lightSource !== 'none' ? 0 : basePenaltyByAmbient[ambientLight]
          const stealthPenaltyPct = prowling && lightSource !== 'none' ? -50 : 0
          const revealedByLight = prowling && lightSource !== 'none'
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'evaluate-lighting',
              ambientLight,
              lightSource,
              lightRadiusTiles,
              toHitPenaltyPct,
              prowling,
              stealthPenaltyPct,
              revealedByLight,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'grant-party-xp': {
          const xp = typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(1, Math.round(raw.xp)) : 1200
          const source = typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : 'Quest Completion'
          const prevHeroLevel = actor.level
          actor.experiencePoints += xp
          const heroLevelsGained = Math.max(0, Math.floor(actor.experiencePoints / 2100) + 1 - actor.level)
          if (heroLevelsGained > 0) {
            actor.level += heroLevelsGained
            actor.unspentPoints += heroLevelsGained
            actor.maxHitPoints += heroLevelsGained * 4
            actor.hitPoints = actor.maxHitPoints
          }
          const party = this.#partyFollowers.get(ctx.actorId) ?? []
          const activeFollowers =
            party.length > 0
              ? party
              : [{ id: 'follower:virgil', name: 'Virgil', alignment: 20, order: 'follow' as const, exemptFromCap: false }]
          const schemeFor = (name: string): { scheme: string; upgrade: string } => {
            const lower = name.toLowerCase()
            if (lower.includes('virgil')) return { scheme: 'Cleric / Melee', upgrade: 'Minor Healing + Melee' }
            if (lower.includes('magnus')) return { scheme: 'Dwarven Smith / Melee', upgrade: 'Smithy + Strength' }
            if (lower.includes('sogg')) return { scheme: 'Half-Ogre Fighter', upgrade: 'Strength + Melee + Dodge' }
            if (lower.includes('mutt') || lower.includes('dog')) return { scheme: 'Worthless Mutt Brawler', upgrade: 'Melee + Dodge + Dexterity' }
            return { scheme: 'Balanced Adventurer', upgrade: 'Melee + Constitution' }
          }
          const followerUpdates: Array<{
            name: string
            scheme: string
            prevLevel: number
            level: number
            levelsGained: number
            xp: number
            maxHp: number
            upgrades: string[]
          }> = []
          for (const f of activeFollowers) {
            const fKey = `${ctx.actorId}:${f.name.toLowerCase()}`
            const info = schemeFor(f.name)
            const prog = this.#followerProgression.get(fKey) ?? {
              name: f.name,
              scheme: info.scheme,
              level: 1,
              xp: 0,
              maxHp: 32,
              upgrades: [],
            }
            const prevLevel = prog.level
            prog.xp += xp
            const targetLevel = Math.floor(prog.xp / 2100) + 1
            const gained = Math.max(0, targetLevel - prog.level)
            if (gained > 0) {
              prog.level += gained
              prog.maxHp += gained * 5
              for (let i = 0; i < gained; i++) prog.upgrades.push(`Lv ${prevLevel + i + 1}: ${info.upgrade}`)
            }
            this.#followerProgression.set(fKey, prog)
            followerUpdates.push({
              name: prog.name,
              scheme: prog.scheme,
              prevLevel,
              level: prog.level,
              levelsGained: gained,
              xp: prog.xp,
              maxHp: prog.maxHp,
              upgrades: [...prog.upgrades],
            })
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'grant-party-xp',
              source,
              xpGranted: xp,
              heroPrevLevel: prevHeroLevel,
              heroLevel: actor.level,
              heroLevelsGained,
              heroXp: actor.experiencePoints,
              followerUpdates,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues:
              heroLevelsGained > 0 || followerUpdates.some(f => f.levelsGained > 0)
                ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:level-up', sourceTile: ctx.location }]
                : [],
          }
        }

        case 'perform-backstab': {
          const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Bandit'
          const weaponKind: 'dagger' | 'sword' | 'axe' | 'firearm' =
            raw.weaponKind === 'sword' || raw.weaponKind === 'axe' || raw.weaponKind === 'firearm'
              ? raw.weaponKind
              : 'dagger'
          const behindTarget = raw.behindTarget !== false
          const prowling = raw.prowling === true
          const baseDamage = typeof raw.baseDamage === 'number' && Number.isFinite(raw.baseDamage) ? Math.max(1, Math.round(raw.baseDamage)) : 12
          const backstabRanks =
            typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
              ? clampInt(raw.ranksOverride, 0, 5)
              : (actor.skills.backstab?.ranks ?? 0)
          const training: 'none' | 'apprentice' | 'expert' | 'master' =
            raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
              ? raw.trainingOverride
              : (actor.skills.backstab?.training ?? 'none')
          if (weaponKind === 'firearm') {
            return { ok: false, code: 'INVALID_BACKSTAB_WEAPON', message: 'Cannot perform Backstab with a firearm.' }
          }
          if (weaponKind === 'axe' && training !== 'expert' && training !== 'master') {
            return { ok: false, code: 'NEEDS_EXPERT_BACKSTAB', message: 'Axes require Expert or Master Backstab training.' }
          }
          const qualified = behindTarget && (prowling || backstabRanks > 0)
          const multiplier = qualified
            ? Number((1.5 + backstabRanks * 0.25 + (training === 'master' ? 0.5 : training === 'expert' ? 0.25 : 0)).toFixed(2))
            : 1
          const finalDamage = Math.round(baseDamage * multiplier)
          const remainedProwling = prowling && training === 'master'
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'perform-backstab',
              targetName,
              weaponKind,
              behindTarget,
              prowling,
              backstabRanks,
              training,
              qualified,
              multiplier,
              baseDamage,
              finalDamage,
              remainedProwling,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: qualified ? 'sfx:critical-hit' : 'sfx:melee-hit',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'evaluate-rumors': {
          const town = typeof raw.town === 'string' && raw.town.trim() ? raw.town.trim() : 'Shrouded Hills'
          const reaction = typeof raw.reaction === 'number' && Number.isFinite(raw.reaction) ? clampInt(raw.reaction, 0, 100) : 55
          if (reaction < 35) {
            return {
              ok: false,
              code: 'LOW_REACTION',
              message: `Locals in ${town} refuse to share rumors at reaction ${reaction} (needs >= 35).`,
            }
          }
          const rumorCatalog: Record<string, { id: string; text: string; unlockedLocation: string }> = {
            'shrouded hills': {
              id: 'rumor:bessie-toone-mine',
              text: 'Old Bessie Toone’s ghost still haunts the abandoned silver mine east of Shrouded Hills.',
              unlockedLocation: 'Bessie Toone Mine',
            },
            tarant: {
              id: 'rumor:schuyler-sons',
              text: 'Strange noises echo beneath Schuyler & Sons Jewellers at 44 Devonshire Way.',
              unlockedLocation: 'Schuyler & Sons',
            },
            'black root': {
              id: 'rumor:liams-workshop',
              text: 'Liam Cameron’s workshop in the woods south of Black Root has been overrun by strange beasts.',
              unlockedLocation: "Liam's Workshop",
            },
            caladon: {
              id: 'rumor:roseborough-inn',
              text: 'Panarii pilgrims whisper of an ancient tomb buried beneath the cliffs of Roseborough.',
              unlockedLocation: 'Roseborough',
            },
          }
          const picked = rumorCatalog[town.toLowerCase()] ?? {
            id: `rumor:${town.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            text: `Travelers in ${town} speak of forgotten ruins beyond the ridge.`,
            unlockedLocation: `${town} Outskirts`,
          }
          const list = this.#recordedRumors.get(ctx.actorId) ?? []
          const alreadyKnown = list.some(r => r.id === picked.id)
          if (!alreadyKnown) {
            list.push({ id: picked.id, town, text: picked.text, unlockedLocation: picked.unlockedLocation })
            this.#recordedRumors.set(ctx.actorId, list)
            this.#touched = true
          }
          return {
            ok: true,
            mutated: !alreadyKnown,
            result: {
              kind: 'evaluate-rumors',
              town,
              reaction,
              rumorId: picked.id,
              text: picked.text,
              unlockedLocation: picked.unlockedLocation,
              alreadyKnown,
              totalRumors: list.length,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: !alreadyKnown ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:journal' }] : [],
          }
        }

        case 'resolve-damage-resistance': {
          const channel: 'normal' | 'fire' | 'electrical' | 'poison' | 'magick' =
            raw.channel === 'fire' || raw.channel === 'electrical' || raw.channel === 'poison' || raw.channel === 'magick'
              ? raw.channel
              : 'normal'
          const rawDamage = typeof raw.rawDamage === 'number' && Number.isFinite(raw.rawDamage) ? Math.max(1, Math.round(raw.rawDamage)) : 40
          const resistanceInput = typeof raw.resistance === 'number' && Number.isFinite(raw.resistance) ? Math.round(raw.resistance) : 0
          const effectiveResistance = clampInt(resistanceInput, -100, 95)
          const armorClass = typeof raw.armorClass === 'number' && Number.isFinite(raw.armorClass) ? clampInt(raw.armorClass, 0, 100) : 0
          const mitigated = Math.max(1, Math.round(rawDamage * (1 - effectiveResistance / 100)))
          const acBlocked = channel === 'normal' ? Math.min(Math.floor(mitigated * 0.25), Math.floor(armorClass / 5)) : 0
          const finalDamage = Math.max(1, mitigated - acBlocked)
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'resolve-damage-resistance',
              channel,
              rawDamage,
              resistanceInput,
              effectiveResistance,
              cappedAt95: resistanceInput > 95,
              armorClass,
              acBlocked,
              finalDamage,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'evaluate-pickpocket-risk': {
          const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Ristezze'
          const itemWeight = typeof raw.itemWeight === 'number' && Number.isFinite(raw.itemWeight) ? Math.max(1, Math.round(raw.itemWeight)) : 20
          const targetPerception =
            typeof raw.targetPerception === 'number' && Number.isFinite(raw.targetPerception)
              ? clampInt(raw.targetPerception, 1, 20)
              : 8
          const behindTarget = raw.behindTarget !== false
          const darkAmbient = raw.darkAmbient === true
          const pickRanks =
            typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
              ? clampInt(raw.ranksOverride, 0, 5)
              : (actor.skills.pick_pocket?.ranks ?? 0)
          const training: 'none' | 'apprentice' | 'expert' | 'master' =
            raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
              ? raw.trainingOverride
              : (actor.skills.pick_pocket?.training ?? 'none')
          const dex = actor.attributes.dexterity ?? 8
          const successChancePct = clampInt(
            35 + pickRanks * 12 + (dex - 8) * 3 - targetPerception * 2 - Math.floor(itemWeight / 20) * 5 + (behindTarget ? 15 : -20) + (darkAmbient ? 10 : 0) + (training === 'master' ? 20 : training === 'expert' ? 10 : 0),
            5,
            95,
          )
          const roll = typeof raw.roll === 'number' && Number.isFinite(raw.roll) ? clampInt(raw.roll, 1, 100) : 50
          const succeeded = roll <= successChancePct
          const detected = !succeeded && training !== 'master'
          const reactionDelta = detected ? -30 : 0
          if (detected) {
            const reactKey = `${ctx.actorId}:${targetName.toLowerCase()}`
            this.#npcReactions.set(reactKey, clampInt((this.#npcReactions.get(reactKey) ?? 50) + reactionDelta, 0, 100))
            this.#touched = true
          }
          return {
            ok: true,
            mutated: detected,
            result: {
              kind: 'evaluate-pickpocket-risk',
              targetName,
              itemWeight,
              targetPerception,
              behindTarget,
              darkAmbient,
              pickRanks,
              training,
              successChancePct,
              roll,
              succeeded,
              detected,
              reactionDelta,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: succeeded ? 'sfx:pickpocket-ok' : detected ? 'sfx:guard-alert' : 'sfx:pickpocket-miss',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'evaluate-pagan-altar': {
          const god = typeof raw.god === 'string' && raw.god.trim() ? raw.god.trim() : "Ter'el"
          const offering = typeof raw.offering === 'string' && raw.offering.trim() ? raw.offering.trim() : "Li'tani"
          const altarSpec: Record<string, { circle: 'good' | 'evil' | 'neutral' | 'all-father'; requiredOffering: string; bonus: string }> = {
            "ter'el": { circle: 'good', requiredOffering: "Li'tani", bonus: '+1 PE, +4 Bow' },
            makaal: { circle: 'good', requiredOffering: 'Heartstone', bonus: '+1 DX, +4 Prowl' },
            alberich: { circle: 'good', requiredOffering: 'Lava Rock', bonus: '+1 ST' },
            geshtianna: { circle: 'good', requiredOffering: 'Passion Root', bonus: '+1 BE' },
            halcyon: { circle: 'good', requiredOffering: 'Olive Branch', bonus: '+2 WP, +2 PE, +4 Heal' },
            torg: { circle: 'evil', requiredOffering: 'Ruby', bonus: '+1 CN, +4 Melee' },
            bolo: { circle: 'evil', requiredOffering: 'Ring', bonus: '+4 Pick Locks, +4 Pick Pocket' },
            kerlin: { circle: 'evil', requiredOffering: '100 Gold', bonus: '+4 Haggle, +4 Persuasion' },
            shakar: { circle: 'evil', requiredOffering: 'Bone Dagger', bonus: '+4 Melee, +4 Dodge' },
            moorindal: { circle: 'evil', requiredOffering: 'Black Diamond', bonus: '+8 Backstab, +8 Prowl' },
            "kai'tan": { circle: 'neutral', requiredOffering: 'Geode', bonus: '+1 BE, +4 Bow, +4 Persuasion' },
            velorien: { circle: 'all-father', requiredOffering: 'Final Sacrifice', bonus: '+100 HP, +100 FT, +4 DX, +30% DR/MR' },
          }
          const spec = altarSpec[god.toLowerCase()]
          if (!spec) {
            return { ok: false, code: 'UNKNOWN_ALTAR', message: `Unknown Ancient Pagan God altar: ${god}.` }
          }
          if (spec.requiredOffering.toLowerCase() !== offering.toLowerCase()) {
            return {
              ok: false,
              code: 'WRONG_OFFERING',
              message: `Altar of ${god} requires '${spec.requiredOffering}', not '${offering}'.`,
            }
          }
          const state = this.#paganBlessings.get(ctx.actorId) ?? { activeGod: '', circle: 'neutral' as const, completedAltars: [] }
          const replacedConflictingCircle =
            state.activeGod !== '' &&
            ((state.circle === 'good' && spec.circle === 'evil') || (state.circle === 'evil' && spec.circle === 'good'))
          if (spec.circle === 'all-father' && state.completedAltars.length < 3 && raw.forceChain !== true) {
            return {
              ok: false,
              code: 'ALTAR_CHAIN_INCOMPLETE',
              message: `Altar of Velorien requires completing the prior pagan circles first (${state.completedAltars.length}/3 completed).`,
            }
          }
          const previousGod = state.activeGod || null
          state.activeGod = god
          state.circle = spec.circle
          if (!state.completedAltars.includes(god)) state.completedAltars.push(god)
          this.#paganBlessings.set(ctx.actorId, state)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-pagan-altar',
              god,
              circle: spec.circle,
              offering,
              bonus: spec.bonus,
              previousGod,
              replacedConflictingCircle,
              completedCount: state.completedAltars.length,
              completedAltars: [...state.completedAltars],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:blessing', sourceTile: ctx.location }],
          }
        }

        case 'evaluate-throwing-range': {
          const weaponName = typeof raw.weaponName === 'string' && raw.weaponName.trim() ? raw.weaponName.trim() : 'Balanced Boomerang'
          const distanceTiles = typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? Math.max(1, Math.round(raw.distanceTiles)) : 8
          const strength =
            typeof raw.strengthOverride === 'number' && Number.isFinite(raw.strengthOverride)
              ? clampInt(raw.strengthOverride, 1, 20)
              : (actor.attributes.strength ?? 8)
          const throwingRanks =
            typeof raw.ranksOverride === 'number' && Number.isFinite(raw.ranksOverride)
              ? clampInt(raw.ranksOverride, 0, 5)
              : (actor.skills.throwing?.ranks ?? 0)
          const training: 'none' | 'apprentice' | 'expert' | 'master' =
            raw.trainingOverride === 'apprentice' || raw.trainingOverride === 'expert' || raw.trainingOverride === 'master'
              ? raw.trainingOverride
              : (actor.skills.throwing?.training ?? 'none')
          const returnsToHand = /boomerang|chakram|aerial decapitator/i.test(weaponName)
          const maxRangeTiles = Math.max(6, Math.round(6 + strength * 0.75 + throwingRanks * 1.5))
          if (distanceTiles > maxRangeTiles) {
            return {
              ok: false,
              code: 'OUT_OF_THROW_RANGE',
              message: `${weaponName} target at ${distanceTiles} tiles exceeds max throw range (${maxRangeTiles} tiles for ST ${strength}).`,
            }
          }
          const rangePenaltyPct = training === 'master' ? 0 : Math.max(0, (distanceTiles - 6) * 4)
          const hitChancePct = clampInt(55 + throwingRanks * 8 + (training === 'expert' ? 10 : training === 'master' ? 20 : 0) - rangePenaltyPct, 10, 95)
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'evaluate-throwing-range',
              weaponName,
              distanceTiles,
              maxRangeTiles,
              strength,
              throwingRanks,
              training,
              returnsToHand,
              rangePenaltyPct,
              hitChancePct,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'evaluate-hex-curse': {
          const action: 'equip' | 'unequip' | 'remove-curse' =
            raw.action === 'unequip' || raw.action === 'remove-curse' ? raw.action : 'equip'
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Bangellian Scourge'
          const slot = typeof raw.slot === 'string' && raw.slot.trim() ? raw.slot.trim() : 'weapon'
          const key = `${ctx.actorId}:${itemName.toLowerCase()}`
          if (action === 'equip') {
            const alignmentPenalty = /bangellian|dark helm/i.test(itemName) ? -20 : -10
            this.#hexedItems.set(key, { itemName, slot, alignmentPenalty, cursed: true })
            const alignment = clampInt((this.#actorAlignments.get(ctx.actorId) ?? 0) + alignmentPenalty, -100, 100)
            this.#actorAlignments.set(ctx.actorId, alignment)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'evaluate-hex-curse',
                action: 'equip',
                itemName,
                slot,
                cursed: true,
                lockedEquipped: true,
                alignmentPenalty,
                alignment,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:curse', sourceTile: ctx.location }],
            }
          }
          if (action === 'unequip') {
            const rec = this.#hexedItems.get(key)
            if (rec?.cursed) {
              return {
                ok: false,
                code: 'CURSED_ITEM_LOCKED',
                message: `${itemName} is Hexed and cannot be unequipped until cleansed with Remove Curse.`,
              }
            }
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'evaluate-hex-curse',
                action: 'unequip',
                itemName,
                unequipped: true,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          const rec = this.#hexedItems.get(key)
          if (rec) {
            rec.cursed = false
            this.#hexedItems.set(key, rec)
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-hex-curse',
              action: 'remove-curse',
              itemName,
              cursed: false,
              lockedEquipped: false,
              cleansed: true,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:blessing', sourceTile: ctx.location }],
          }
        }

        case 'deploy-mechanical-trap': {
          const action: 'deploy' | 'trigger' | 'disarm' =
            raw.action === 'trigger' || raw.action === 'disarm' ? raw.action : 'deploy'
          const trapName = typeof raw.trapName === 'string' && raw.trapName.trim() ? raw.trapName.trim() : 'Bear Trap'
          const trapId = typeof raw.trapId === 'string' && raw.trapId.trim() ? raw.trapId.trim() : `trap:${trapName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
          const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Ailing Wolf'
          if (action === 'deploy') {
            const damage = /explosive|electrocution/i.test(trapName) ? 45 : /spike/i.test(trapName) ? 30 : 22
            const immobilizeRounds = /bear/i.test(trapName) ? 2 : 0
            const rec = {
              trapId,
              trapName,
              mapId: ctx.mapId,
              tile: ctx.location,
              damage,
              immobilizeRounds,
              armed: true,
            }
            this.#deployedTraps.set(trapId, rec)
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'deploy-mechanical-trap',
                action: 'deploy',
                ...rec,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:trap-arm', sourceTile: ctx.location }],
            }
          }
          const trap = this.#deployedTraps.get(trapId)
          if (!trap || !trap.armed) {
            return { ok: false, code: 'NO_ARMED_TRAP', message: `No armed trap found for '${trapId}'.` }
          }
          trap.armed = false
          this.#deployedTraps.set(trapId, trap)
          this.#touched = true
          if (action === 'disarm') {
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'deploy-mechanical-trap',
                action: 'disarm',
                trapId,
                trapName: trap.trapName,
                disarmed: true,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'deploy-mechanical-trap',
              action: 'trigger',
              trapId,
              trapName: trap.trapName,
              targetName,
              damageDealt: trap.damage,
              immobilizeRounds: trap.immobilizeRounds,
              armed: false,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:trap-snap', sourceTile: ctx.location }],
          }
        }

        case 'distribute-coop-loot': {
          const mode: 'equal-gold-split' | 'round-robin' | 'need-greed' =
            raw.mode === 'round-robin' || raw.mode === 'need-greed' ? raw.mode : 'equal-gold-split'
          const members =
            Array.isArray(raw.members) && raw.members.length > 0
              ? raw.members.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
              : [actor.name || 'Living One', 'Virgil', 'Magnus']
          const goldAmount = typeof raw.goldAmount === 'number' && Number.isFinite(raw.goldAmount) ? Math.max(0, Math.round(raw.goldAmount)) : 300
          const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Fine Steel Dagger'
          if (mode === 'equal-gold-split') {
            const perMember = Math.floor(goldAmount / members.length)
            const remainder = goldAmount - perMember * members.length
            actor.gold += perMember + remainder
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'distribute-coop-loot',
                mode,
                totalGold: goldAmount,
                memberCount: members.length,
                perMemberGold: perMember,
                leaderRemainderGold: remainder,
                members,
                heroGold: actor.gold,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
            }
          }
          if (mode === 'round-robin') {
            const recipient = members[this.#coopLootTurnIndex % members.length]!
            this.#coopLootTurnIndex += 1
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'distribute-coop-loot',
                mode,
                itemName,
                recipient,
                turnIndex: this.#coopLootTurnIndex,
                members,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          const needBidder = typeof raw.needBidder === 'string' && raw.needBidder.trim() ? raw.needBidder.trim() : members[0]!
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'distribute-coop-loot',
              mode,
              itemName,
              winner: needBidder,
              winningBid: 'need',
              members,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'conjure-spirit': {
          const corpseName = typeof raw.corpseName === 'string' && raw.corpseName.trim() ? raw.corpseName.trim() : 'Preston Radcliffe'
          const disintegrated = raw.disintegrated === true
          const targetAptitude = typeof raw.targetAptitude === 'number' && Number.isFinite(raw.targetAptitude) ? clampInt(raw.targetAptitude, -100, 100) : 0
          if (disintegrated) {
            return { ok: false, code: 'CORPSE_DESTROYED', message: `Cannot cast Conjure Spirit: ${corpseName}'s remains are disintegrated.` }
          }
          if (targetAptitude <= -70) {
            return { ok: false, code: 'MAGICK_INTERFERENCE', message: `${corpseName}'s strong Technological Aptitude (${targetAptitude}) resisted Conjure Spirit.` }
          }
          const spiritLore: Record<string, { revelation: string; questHook: string }> = {
            'preston radcliffe': {
              revelation: 'Find the boy... take the ring to P. Schuyler and Sons in Tarant... the Molochean Hand is coming.',
              questHook: 'Schuyler & Sons Ring Investigation',
            },
            'bessie toone': {
              revelation: 'Sarah took the deed to Tarant... do not let Percival sell my mine to the industrialists.',
              questHook: "Bessie Toone's Mine Deed",
            },
            mannox: {
              revelation: 'The Panarii twisted my journals. Nasrudin lives still upon Thanatos.',
              questHook: 'Truth of the Panarii',
            },
          }
          const entry = spiritLore[corpseName.toLowerCase()] ?? {
            revelation: `The pale shade of ${corpseName} whispers its final memory before fading into the ether.`,
            questHook: `${corpseName} Spirit Clue`,
          }
          const fatigueCost = 10
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - fatigueCost)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'conjure-spirit',
              corpseName,
              revelation: entry.revelation,
              questHook: entry.questHook,
              fatigueCost,
              fatigue: actor.fatiguePoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-necromancy', sourceTile: ctx.location }],
          }
        }

        case 'craft-upgrade': {
          const schematic = typeof raw.schematic === 'string' && raw.schematic.trim() ? raw.schematic.trim() : 'Pyrotechnic Axe'
          const expertise = typeof raw.expertise === 'number' && Number.isFinite(raw.expertise) ? clampInt(raw.expertise, 0, 100) : 70
          const recipes: Record<string, { discipline: string; reqExpertise: number; ingredients: readonly [string, string]; resultValue: number }> = {
            'pyrotechnic axe': { discipline: 'smithy', reqExpertise: 60, ingredients: ['Feather-Weight Axe', 'Fuel'], resultValue: 1800 },
            'hand cannon': { discipline: 'gun_smithy', reqExpertise: 55, ingredients: ['Clarington Rifle', 'Large Bore Barrel'], resultValue: 1450 },
            'mechanized platemail': { discipline: 'mechanical', reqExpertise: 75, ingredients: ['Elite Plate', 'Clockwork Parts'], resultValue: 3200 },
            'wonder drug': { discipline: 'herbology', reqExpertise: 65, ingredients: ['Accelerate Healing', 'Poppy Flowers'], resultValue: 450 },
          }
          const rec = recipes[schematic.toLowerCase()] ?? {
            discipline: 'smithy',
            reqExpertise: 40,
            ingredients: ['Base Component', 'Catalyst'] as const,
            resultValue: 600,
          }
          if (expertise < rec.reqExpertise) {
            return {
              ok: false,
              code: 'INSUFFICIENT_EXPERTISE',
              message: `${schematic} requires ${rec.reqExpertise} ${rec.discipline} expertise (current: ${expertise}).`,
            }
          }
          const craftedId = `crafted-${schematic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${this.#rollCounter++}`
          actor.inventory.push({
            id: craftedId,
            name: schematic,
            category: 'tech',
            quantity: 1,
            condition: 100,
            maxCondition: 100,
            weight: 60,
            baseValue: rec.resultValue,
            identified: true,
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'craft-upgrade',
              schematic,
              discipline: rec.discipline,
              reqExpertise: rec.reqExpertise,
              expertise,
              ingredientsConsumed: rec.ingredients,
              craftedId,
              resultValue: rec.resultValue,
              inventoryCount: actor.inventory.length,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:craft', sourceTile: ctx.location }],
          }
        }

        case 'evaluate-schedule': {
          const npcName = typeof raw.npcName === 'string' && raw.npcName.trim() ? raw.npcName.trim() : 'Ristezze'
          const hour = typeof raw.hour === 'number' && Number.isFinite(raw.hour) ? clampInt(raw.hour, 0, 23) : 22
          const isShopkeeper = raw.isShopkeeper !== false
          const shopOpen = isShopkeeper ? hour >= 7 && hour < 20 : true
          const sleeping = hour >= 22 || hour < 6
          const trespassingIfInside = isShopkeeper && !shopOpen
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'evaluate-schedule',
              npcName,
              hour,
              isShopkeeper,
              shopOpen,
              sleeping,
              trespassingIfInside,
              statusLabel: sleeping ? 'Asleep (Shop Locked)' : shopOpen ? 'Open for Business' : 'Closing / Off-Duty',
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'cast-telekinesis': {
          const targetName = typeof raw.targetName === 'string' && raw.targetName.trim() ? raw.targetName.trim() : 'Rusty Key'
          const targetKind: 'item' | 'lever' | 'door' =
            raw.targetKind === 'lever' || raw.targetKind === 'door' ? raw.targetKind : 'item'
          const distanceTiles = typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? Math.max(1, Math.round(raw.distanceTiles)) : 8
          if (distanceTiles > 12) {
            return {
              ok: false,
              code: 'OUT_OF_TELEKINESIS_RANGE',
              message: `${targetName} at ${distanceTiles} tiles exceeds Telekinesis max range (12 tiles).`,
            }
          }
          const fatigueCost = 8
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - fatigueCost)
          if (targetKind === 'item') {
            actor.inventory.push({
              id: `tk-${targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${this.#rollCounter++}`,
              name: targetName,
              category: 'supply',
              quantity: 1,
              condition: 100,
              maxCondition: 100,
              weight: 10,
              baseValue: 25,
              identified: true,
            })
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'cast-telekinesis',
              targetName,
              targetKind,
              distanceTiles,
              bypassedFloorTraps: true,
              fatigueCost,
              fatigue: actor.fatiguePoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:spell-conveyance', sourceTile: ctx.location }],
          }
        }

        case 'evaluate-illusion-defense': {
          const defenseKind: 'invisibility' | 'mirror-image' | 'reflection-shield' =
            raw.defenseKind === 'mirror-image' || raw.defenseKind === 'reflection-shield' ? raw.defenseKind : 'invisibility'
          const attackerPerception = typeof raw.attackerPerception === 'number' && Number.isFinite(raw.attackerPerception) ? clampInt(raw.attackerPerception, 1, 20) : 8
          const attackerSeeInvisible = raw.attackerSeeInvisible === true
          const incomingSpell = raw.incomingSpell === true
          if (defenseKind === 'invisibility') {
            const negated = attackerSeeInvisible || attackerPerception >= 18
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'evaluate-illusion-defense',
                defenseKind,
                attackerHitPenaltyPct: negated ? 0 : -60,
                negated,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          if (defenseKind === 'mirror-image') {
            const decoys = typeof raw.decoys === 'number' && Number.isFinite(raw.decoys) ? clampInt(raw.decoys, 0, 5) : 3
            const absorbed = decoys > 0
            return {
              ok: true,
              mutated: false,
              result: {
                kind: 'evaluate-illusion-defense',
                defenseKind,
                absorbedByDecoy: absorbed,
                remainingDecoys: absorbed ? decoys - 1 : 0,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
            }
          }
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'evaluate-illusion-defense',
              defenseKind,
              reflectedToCaster: incomingSpell,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'snapshot-extended-summary': {
          const bounties = [...this.#townBounties.entries()]
            .filter(([k]) => k.startsWith(`${ctx.actorId}:`))
            .map(([, v]) => ({ ...v }))
          const blessing = this.#paganBlessings.get(ctx.actorId) ?? null
          const rumors = this.#recordedRumors.get(ctx.actorId) ?? []
          const maintained = this.#activeMaintainedSlots.get(ctx.actorId) ?? []
          const hexed = [...this.#hexedItems.entries()]
            .filter(([k, v]) => k.startsWith(`${ctx.actorId}:`) && v.cursed)
            .map(([, v]) => ({ ...v }))
          const armedTraps = [...this.#deployedTraps.values()].filter(t => t.armed)
          return {
            ok: true,
            mutated: false,
            result: {
              kind: 'snapshot-extended-summary',
              bounties,
              blessing,
              rumorCount: rumors.length,
              maintainedCount: maintained.length,
              cursedItemCount: hexed.length,
              armedTrapCount: armedTraps.length,
              headlineCount: this.#tarantianHeadlines.length,
              weather: this.#currentWeather,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'evaluate-weather': {
          const weather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' =
            raw.weather === 'overcast' || raw.weather === 'rain' || raw.weather === 'storm' || raw.weather === 'fog'
              ? raw.weather
              : 'clear'
          this.#currentWeather = weather
          const rangedPenaltyPct = weather === 'storm' || weather === 'fog' ? -20 : weather === 'rain' ? -10 : 0
          const electricalDamageModPct = weather === 'rain' || weather === 'storm' ? 20 : 0
          const fireDamageModPct = weather === 'rain' || weather === 'storm' ? -15 : 0
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'evaluate-weather',
              weather,
              rangedPenaltyPct,
              electricalDamageModPct,
              fireDamageModPct,
              ambientSoundId: `ambient:weather-${weather}`,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ambient', soundId: `ambient:weather-${weather}` }],
          }
        }

        case 'called-shot': {
          if (actor.unconscious) {
            return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot attack while unconscious.' }
          }
          const zone =
            raw.zone === 'head' || raw.zone === 'arms' || raw.zone === 'legs' || raw.zone === 'none' ? raw.zone : 'none'
          const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : 'target'
          const meleeMaster = actor.skills.melee?.training === 'master'
          const internalZone = toCalledShotZone(zone)
          const penalty = calledShotHitPenalty(internalZone, meleeMaster)
          const fateCrit =
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-hit') ||
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
          const fateMaxDmg = this.#records.consumeQueuedFateAction(ctx.actorId, 'max-damage')
          const fateBackstab = this.#records.consumeQueuedFateAction(ctx.actorId, 'backstab')
          const backstab = evaluateBackstab({
            attackerHiddenOrFlanking: actor.prowling || fateBackstab,
            weaponClass: 'dagger',
            backstabSkillRank: Math.max(fateBackstab ? 3 : 0, actor.skills.backstab?.ranks ?? 0),
            backstabTrainingTier: trainingTierToNumber(actor.skills.backstab?.training ?? 'none'),
          })
          const forceCritical = typeof raw.forceCritical === 'string' ? raw.forceCritical.trim().toLowerCase() : ''
          const rollVal = fateCrit
            ? 99
            : forceCritical === 'miss' ||
                forceCritical === 'self-hit' ||
                forceCritical === 'weapon-break' ||
                forceCritical === 'fumble-knockdown'
              ? 2
              : forceCritical === 'hit' ||
                  forceCritical === 'knockdown' ||
                  forceCritical === 'stun' ||
                  forceCritical === 'cripple'
                ? 99
                : this.#nextRoll(raw.roll)
          const baseWeaponDmg =
            typeof raw.baseDamage === 'number' && Number.isFinite(raw.baseDamage)
              ? Math.max(1, Math.trunc(raw.baseDamage))
              : 8

          // Critical Miss (Fumble) Table (Arcanum.exe 4B6410): self-hit, fumble knockdown, weapon break, zero XP
          if (
            !fateCrit &&
            (rollVal <= 5 ||
              forceCritical === 'miss' ||
              forceCritical === 'self-hit' ||
              forceCritical === 'weapon-break' ||
              forceCritical === 'fumble-knockdown')
          ) {
            const fumbleKind =
              forceCritical === 'weapon-break'
                ? 'weapon-break'
                : forceCritical === 'fumble-knockdown'
                  ? 'fumble-knockdown'
                  : forceCritical === 'self-hit' || rollVal <= 2
                    ? 'self-hit'
                    : rollVal <= 4
                      ? 'fumble-knockdown'
                      : 'weapon-break'
            let selfDamage = 0
            let selfFatigueDamage = 0
            let weaponDamagePenalty = 0
            if (fumbleKind === 'self-hit' || fumbleKind === 'fumble-knockdown') {
              selfDamage = Math.max(2, Math.round(baseWeaponDmg * 0.4))
              selfFatigueDamage = fumbleKind === 'fumble-knockdown' ? 4 : 2
              actor.hitPoints = Math.max(1, actor.hitPoints - selfDamage)
              actor.fatiguePoints = Math.max(0, actor.fatiguePoints - selfFatigueDamage)
              if (actor.fatiguePoints <= 0) actor.unconscious = true
            } else if (fumbleKind === 'weapon-break') {
              weaponDamagePenalty = 25
            }
            if (this.#combatScheduler.snapshot().active) {
              this.#combatScheduler.endTurn(ctx.actorId)
            }
            actor.prowling = false
            this.#touched = true
            return {
              ok: true,
              mutated: true,
              result: {
                kind: 'called-shot',
                targetId,
                zone,
                penalty,
                damage: 0,
                criticalTier: 'critical-miss',
                effect: fumbleKind,
                selfDamage,
                selfFatigueDamage,
                weaponDamagePenalty,
                targetKnockedDown: false,
                targetStunned: false,
                xpAwarded: 0,
                backstab: false,
                fateUsed: false,
                snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
              },
              audioCues: [
                {
                  version: AUTHORITY_PROTOCOL_VERSION,
                  category: 'sfx',
                  soundId: 'sfx:crit-miss',
                  sourceTile: ctx.location,
                },
              ],
            }
          }

          const crit = resolveCriticalSuccess(internalZone, rollVal)
          const isCritHit =
            fateCrit ||
            rollVal >= 95 ||
            forceCritical === 'hit' ||
            forceCritical === 'knockdown' ||
            forceCritical === 'stun' ||
            forceCritical === 'cripple'
          const critEffect =
            forceCritical === 'knockdown'
              ? 'knockdown'
              : forceCritical === 'stun'
                ? 'stunned'
                : forceCritical === 'cripple'
                  ? 'crippled-limb'
                  : isCritHit && crit.effect === 'none'
                    ? 'double-damage'
                    : crit.effect
          const critMult = isCritHit ? Math.max(2, crit.damageMultiplier) : crit.damageMultiplier
          const dealt = Math.max(
            1,
            Math.round(
              baseWeaponDmg * (fateMaxDmg ? 2 : 1) * critMult * (backstab.eligible ? backstab.damageMultiplier : 1),
            ),
          )
          if (this.#combatScheduler.snapshot().active) {
            const spent = this.#combatScheduler.spendAction(ctx.actorId, 4, raw.allowOverreach !== false)
            actor.fatiguePoints = spent.remainingFatigue
          }
          const partyEntries = ctx.activePlayerIds.map(pid => ({
            actorId: pid,
            mapId: ctx.activePlayerPositions.get(pid)?.mapId ?? ctx.mapId,
            location: ctx.activePlayerPositions.get(pid)?.location ?? ctx.location,
            alive: this.actorStates.ensureActor(pid).alive,
          }))
          const xpAwards = distributeCombatXp(40, ctx.mapId, ctx.location, partyEntries)
          for (const [pid, xp] of Object.entries(xpAwards)) {
            this.actorStates.ensureActor(pid).experiencePoints += xp
          }
          actor.prowling = false
          this.#records.recordKill(ctx.actorId, targetId)
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'called-shot',
              targetId,
              zone,
              penalty,
              damage: dealt,
              criticalTier: isCritHit ? 'critical-hit' : 'normal',
              effect: critEffect,
              selfDamage: 0,
              selfFatigueDamage: 0,
              weaponDamagePenalty: 0,
              targetKnockedDown: critEffect === 'knockdown',
              targetStunned: critEffect === 'stun' || critEffect === 'stunned' || critEffect === 'head-trauma',
              xpAwarded: xpAwards[ctx.actorId] ?? 0,
              backstab: backstab.eligible,
              fateUsed: fateCrit || fateMaxDmg || fateBackstab,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: 'sfx:crit-hit',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'ranged-attack': {
          const weaponKind: RangedWeaponKind =
            raw.weaponKind === 'firearm' || raw.weaponKind === 'thrown' ? raw.weaponKind : 'bow'
          const distance =
            typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? raw.distanceTiles : 6
          const skillId = weaponKind === 'firearm' ? 'firearms' : weaponKind === 'thrown' ? 'throwing' : 'bow'
          const trainingTier = trainingTierToNumber(actor.skills[skillId]?.training ?? 'none')
          const skillRanks = actor.skills[skillId]?.ranks ?? 0
          const cal = this.#worldClock.now()
          const evalRes = evaluateRangedAttack(
            {
              itemId: typeof raw.weaponId === 'string' ? raw.weaponId : `ranged-${weaponKind}`,
              kind: weaponKind,
              maxRangeTiles: 16,
              ammoPerShot: weaponKind === 'thrown' ? 0 : 1,
              ammoType: weaponKind === 'bow' ? 'arrows' : weaponKind === 'firearm' ? 'bullets' : 'none',
              minDamage: 4,
              maxDamage: 14,
              apCost: 4,
            },
            {
              baseHitChance: Math.min(95, 55 + skillRanks * 8 + ((actor.attributes.perception ?? 8) - 8) * 3),
              distanceTiles: distance,
              lightLevel: ambientLightLevelAtHour(cal.hour, false),
              targetInCover: raw.inCover === true,
              trainingTier,
              ammoAvailable: typeof raw.ammoAvailable === 'number' ? raw.ammoAvailable : 10,
              weaponBroken: false,
            },
          )
          if (!evalRes.allowed) {
            return {
              ok: false,
              code: evalRes.code ?? 'RANGED_REFUSED',
              message: `Ranged attack refused: ${evalRes.code}`,
            }
          }
          if (this.#combatScheduler.snapshot().active) {
            const spent = this.#combatScheduler.spendAction(ctx.actorId, 4, raw.allowOverreach !== false)
            actor.fatiguePoints = spent.remainingFatigue
          }
          const fateCrit =
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-hit') ||
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
          const fateMaxDmg = this.#records.consumeQueuedFateAction(ctx.actorId, 'max-damage')
          const shotsFired = weaponKind === 'bow' && trainingTier >= 2 ? 2 : 1
          const baseShotDmg =
            weaponKind === 'firearm'
              ? 11 + skillRanks * 2
              : weaponKind === 'bow'
                ? 8 + skillRanks * 2
                : 7 + skillRanks * 2
          const damage = Math.round(baseShotDmg * shotsFired * (fateCrit ? 2 : 1) * (fateMaxDmg ? 1.5 : 1))
          const weaponItem = actor.inventory.find(i => i.category === 'weapon')
          if (weaponItem) {
            const worn = applyItemWear(
              {
                itemId: weaponItem.id,
                condition: weaponItem.condition,
                maxCondition: weaponItem.maxCondition,
                broken: weaponItem.condition <= 0,
              },
              2,
            )
            weaponItem.condition = worn.condition
          }
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'ranged-attack',
              evaluation: evalRes,
              shotsFired,
              damage,
              fateUsed: fateCrit || fateMaxDmg,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: weaponKind === 'firearm' ? 'sfx:gunshot' : 'sfx:bow',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'repair-item': {
          const itemId = typeof raw.itemId === 'string' ? raw.itemId : ''
          const item = actor.inventory.find(i => i.id === itemId)
          if (!item && !(typeof raw.condition === 'number' && typeof raw.maxCondition === 'number')) {
            return { ok: false, code: 'UNKNOWN_ITEM', message: 'Item not found in inventory' }
          }
          const curCond = item ? item.condition : Math.max(0, Math.trunc(Number(raw.condition)))
          const curMax = item ? item.maxCondition : Math.max(1, Math.trunc(Number(raw.maxCondition)))
          const fateRepair = actor.queuedFateAction === 'critical-success'
          if (fateRepair) actor.queuedFateAction = null
          const repaired = fateRepair
            ? { itemId: item?.id ?? (itemId || 'retail-item'), condition: curMax, maxCondition: curMax, broken: false }
            : repairItemDurability(
                {
                  itemId: item?.id ?? (itemId || 'retail-item'),
                  condition: curCond,
                  maxCondition: curMax,
                  broken: curCond <= 0,
                },
                actor.skills.repair?.ranks ?? 0,
                trainingTierToNumber(actor.skills.repair?.training ?? 'none'),
              )
          if (item) {
            item.condition = repaired.condition
            item.maxCondition = repaired.maxCondition
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'repair-item',
              itemId: repaired.itemId,
              condition: repaired.condition,
              maxCondition: repaired.maxCondition,
              fateUsed: fateRepair,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:repair', sourceTile: ctx.location },
            ],
          }
        }

        case 'heal-target': {
          const targetId = typeof raw.targetId === 'string' ? raw.targetId : ctx.actorId
          const target = this.actorStates.ensureActor(targetId)
          const apt = evaluateAptitudeInterference(actor.aptitude)
          const healed = applyMedicalHeal(
            {
              actorId: target.actorId,
              hp: target.hitPoints,
              maxHp: target.maxHitPoints,
              fatigue: target.fatiguePoints,
              maxFatigue: target.maxFatigue,
              poisonLevel: 0,
              alive: target.alive,
              conscious: !target.unconscious,
            },
            actor.skills.heal?.ranks ?? 0,
            trainingTierToNumber(actor.skills.heal?.training ?? 'none'),
            apt.techHealingMultiplier,
          )
          target.hitPoints = healed.vitals.hp
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'heal-target',
              targetId,
              healedHp: healed.healedHp,
              curesScars: healed.curesScars,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:heal', sourceTile: ctx.location },
            ],
          }
        }

        case 'resurrect': {
          const targetId = typeof raw.targetId === 'string' ? raw.targetId : ''
          const target = this.actorStates.get(targetId)
          if (!target) return { ok: false, code: 'UNKNOWN_TARGET', message: 'Target actor not found' }
          const source =
            raw.source === 'scroll:resurrect' || raw.source === 'tech:reanimator' || raw.source === 'host:respawn'
              ? raw.source
              : 'spell:resurrect'
          const revived = resurrectActor(
            {
              actorId: target.actorId,
              hp: target.hitPoints,
              maxHp: target.maxHitPoints,
              fatigue: target.fatiguePoints,
              maxFatigue: target.maxFatigue,
              poisonLevel: 0,
              alive: target.alive,
              conscious: !target.unconscious,
            },
            source,
          )
          target.alive = revived.alive
          target.unconscious = !revived.conscious
          target.hitPoints = revived.hp
          target.fatiguePoints = revived.fatigue
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'resurrect',
              targetId,
              hp: target.hitPoints,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: 'sfx:resurrect',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'learn-spell': {
          const spellId = typeof raw.spellId === 'number' && Number.isSafeInteger(raw.spellId) ? raw.spellId : -1
          if (spellId < 0) return { ok: false, code: 'INVALID_SPELL', message: 'Expected integer spellId' }
          if (actor.unspentPoints < 1)
            return {
              ok: false,
              code: 'INSUFFICIENT_POINTS',
              message: 'Need at least 1 Character Point to learn a spell',
            }
          this.#magick.learnSpell(ctx.actorId, spellId, actor.attributes.willpower ?? 8)
          actor.unspentPoints -= 1
          actor.aptitude = Math.min(100, actor.aptitude + 5)
          this.#syncActorFromMagick(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'learn-spell',
              spellId,
              spellName: getCollegeSpell(spellId).name,
              aptitude: actor.aptitude,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:spell-learn' }],
          }
        }

        case 'cast-spell': {
          const spellId = typeof raw.spellId === 'number' && Number.isSafeInteger(raw.spellId) ? raw.spellId : -1
          if (spellId < 0) return { ok: false, code: 'INVALID_SPELL', message: 'Expected integer spellId' }
          const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : ctx.actorId
          const targetIsHumanPlayer = this.actorStates.has(targetId) && targetId !== ctx.actorId
          const outcome = this.#magick.castSpell({
            casterActorId: ctx.actorId,
            spellId,
            casterWillpower: actor.attributes.willpower ?? 8,
            casterIntelligence: actor.attributes.intelligence ?? 8,
            casterAptitude: actor.aptitude,
            casterFatigue: actor.fatiguePoints,
            viaScroll: raw.viaScroll === true,
            targetId,
            targetIsHumanPlayer,
            targetAptitude: this.actorStates.get(targetId)?.aptitude ?? 0,
            roll0to99: this.#nextRoll(raw.roll),
          })
          if (!outcome.succeeded) {
            return {
              ok: false,
              code: outcome.reason ?? 'CAST_FAILED',
              message: `Spell cast failed: ${outcome.reason ?? 'unknown'}`,
            }
          }
          actor.fatiguePoints = outcome.remainingFatigue
          const def = getCollegeSpell(spellId)
          let spellDamage = 0
          let healedHp = 0
          const magickScale =
            1 + Math.max(0, actor.aptitude) / 100 + Math.max(0, (actor.attributes.willpower ?? 8) - 8) * 0.05
          if (def.effectCategory === 'damage') {
            const baseBySpell: Record<string, number> = {
              Harm: 16,
              'Plague of Insects': 18,
              'Poison Vapours': 20,
              'Stone Throw': 22,
              'Wall of Fire': 20,
              Jolt: 22,
              'Unseen Force': 26,
              'Squall of Ice': 30,
              Fireflash: 34,
              'Bolt of Lightning': 48,
              'Quench Life': 110,
              Disintegrate: 150,
            }
            const base = baseBySpell[def.name] ?? def.tier * 14
            spellDamage = Math.max(4, Math.round(base * magickScale))
          } else if (def.effectCategory === 'heal') {
            const recipient = this.actorStates.get(targetId) ?? actor
            const baseHeal =
              def.name === 'Major Healing' ? 60 : def.name === 'Regenerate' ? 45 : def.name === 'Halt Poison' ? 12 : 22
            const prevHp = recipient.hitPoints
            recipient.hitPoints = Math.min(
              recipient.maxHitPoints,
              recipient.hitPoints + Math.round(baseHeal * magickScale),
            )
            healedHp = recipient.hitPoints - prevHp
          } else if (def.effectCategory === 'resurrect') {
            const recipient = this.actorStates.get(targetId) ?? actor
            recipient.alive = true
            recipient.unconscious = false
            recipient.hitPoints = recipient.maxHitPoints
            recipient.fatiguePoints = Math.max(recipient.fatiguePoints, Math.ceil(recipient.maxFatigue / 2))
            healedHp = recipient.hitPoints
          } else if (def.name === 'Unlocking Cantrip' && this.#locks.has(targetId)) {
            attemptLockpick({
              lock: this.#locks.get(targetId)!,
              hasLockpicks: false,
              pickLocksSkillRank: 0,
              pickLocksTrainingTier: 0,
              viaUnlockingCantrip: true,
              roll0to99: 0,
            })
          } else if (def.name === 'Disperse Magick') {
            try {
              this.#traps.attemptDisarmTrap({
                actorId: ctx.actorId,
                trapId: targetId,
                disarmSkillRank: 0,
                disarmTrainingTier: 0,
                viaDispelMagick: true,
                roll0to99: 0,
              })
            } catch {
              /* ignore if not a trap */
            }
          }
          this.#syncActorFromMagick(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'cast-spell',
              spellId,
              spellName: def.name,
              effectCategory: def.effectCategory,
              spellDamage,
              healedHp,
              outcome,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: `sfx:spell-${def.college}`,
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'cancel-maintained-spell': {
          const instanceId = typeof raw.instanceId === 'string' ? raw.instanceId : ''
          const cancelled = this.#magick.cancelMaintained(ctx.actorId, instanceId)
          if (!cancelled)
            return { ok: false, code: 'UNKNOWN_MAINTAINED_SPELL', message: 'Maintained spell instance not found' }
          this.#syncActorFromMagick(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'cancel-maintained-spell', instanceId, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }

        case 'identify-item': {
          const itemId = typeof raw.itemId === 'string' ? raw.itemId : ''
          const item = actor.inventory.find(i => i.id === itemId)
          if (!item) return { ok: false, code: 'UNKNOWN_ITEM', message: 'Item not found in inventory' }
          this.#magick.identifyItem(ctx.actorId, itemId)
          item.identified = true
          if (!actor.identifiedItems.includes(itemId)) actor.identifiedItems.push(itemId)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'identify-item', itemId, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }

        case 'learn-tech-degree': {
          const discipline = raw.discipline as TechDisciplineId
          if (!TECH_DISCIPLINES.includes(discipline))
            return { ok: false, code: 'INVALID_DISCIPLINE', message: 'Unknown tech discipline' }
          if (actor.unspentPoints < 1)
            return { ok: false, code: 'INSUFFICIENT_POINTS', message: 'Need 1 Character Point' }
          const nextState = learnTechDegree(
            this.#getTechState(ctx.actorId),
            discipline,
            actor.attributes.intelligence ?? 8,
          )
          this.#techStates.set(ctx.actorId, nextState)
          actor.disciplines[discipline] = nextState.degrees[discipline]
          actor.unspentPoints -= 1
          actor.aptitude = Math.max(-100, actor.aptitude - 5)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'learn-tech-degree',
              discipline,
              degree: actor.disciplines[discipline],
              aptitude: actor.aptitude,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:tech-learn' }],
          }
        }

        case 'learn-found-schematic': {
          const schematicId = typeof raw.schematicId === 'string' ? raw.schematicId.trim() : ''
          if (!schematicId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected schematicId' }
          const nextState = learnFoundSchematic(this.#getTechState(ctx.actorId), schematicId)
          this.#techStates.set(ctx.actorId, nextState)
          if (!actor.knownSchematics.includes(schematicId)) actor.knownSchematics.push(schematicId)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'learn-found-schematic',
              schematicId,
              knownSchematics: [...actor.knownSchematics],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:tech-learn' }],
          }
        }

        case 'grant-blessing': {
          const blessingId =
            typeof raw.blessingId === 'string' && raw.blessingId.trim()
              ? raw.blessingId.trim()
              : typeof raw.id === 'string' && raw.id.trim()
                ? raw.id.trim()
                : ''
          const blessingName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : blessingId
          if (!blessingId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected blessingId' }
          const kind: 'blessing' | 'curse' = raw.kind === 'curse' ? 'curse' : 'blessing'
          const existingSnap = this.#records.snapshotActor(ctx.actorId)
          const revertRecord = (recId: string) => {
            const found = existingSnap.blessingsAndCurses.find(b => b.id === recId)
            if (!found) return
            for (const [attr, delta] of Object.entries(found.attributeDeltas)) {
              if (typeof delta === 'number' && delta !== 0) {
                actor.attributes[attr] = Math.max(1, (actor.attributes[attr] ?? 8) - delta)
              }
            }
            for (const [sk, delta] of Object.entries(found.skillDeltas)) {
              if (typeof delta === 'number' && delta !== 0) {
                const cur = actor.skills[sk] ?? { ranks: 0, training: 'none' }
                actor.skills[sk] = { ranks: clampInt(cur.ranks - delta, 0, 5), training: cur.training }
              }
            }
            this.#records.removeBlessingOrCurse(ctx.actorId, recId)
          }
          if (Array.isArray(raw.removeIds)) {
            for (const remId of raw.removeIds) {
              if (typeof remId === 'string' && remId) revertRecord(remId)
            }
          }
          const alreadyHad = existingSnap.blessingsAndCurses.some(b => b.id === blessingId)
          revertRecord(blessingId)

          const attributeDeltas: Partial<Record<AttributeId, number>> = {}
          if (raw.attributeDeltas && typeof raw.attributeDeltas === 'object') {
            for (const [k, v] of Object.entries(raw.attributeDeltas as Record<string, unknown>)) {
              if (
                (ATTRIBUTE_IDS as readonly string[]).includes(k) &&
                typeof v === 'number' &&
                Number.isFinite(v) &&
                v !== 0
              ) {
                const d = Math.trunc(v)
                attributeDeltas[k as AttributeId] = d
                actor.attributes[k] = Math.max(1, (actor.attributes[k] ?? 8) + d)
              }
            }
          }
          const skillDeltas: Partial<Record<CharacterSkillId, number>> = {}
          if (raw.skillDeltas && typeof raw.skillDeltas === 'object') {
            for (const [k, v] of Object.entries(raw.skillDeltas as Record<string, unknown>)) {
              if (
                (CHARACTER_SKILL_IDS as readonly string[]).includes(k) &&
                typeof v === 'number' &&
                Number.isFinite(v) &&
                v !== 0
              ) {
                const d = Math.trunc(v)
                skillDeltas[k as CharacterSkillId] = d
                const cur = actor.skills[k] ?? { ranks: 0, training: 'none' }
                actor.skills[k] = { ranks: clampInt(cur.ranks + d, 0, 5), training: cur.training }
              }
            }
          }
          if (!alreadyHad) {
            const hpDelta =
              typeof raw.maxHpDelta === 'number' && Number.isFinite(raw.maxHpDelta) ? Math.trunc(raw.maxHpDelta) : 0
            const ftDelta =
              typeof raw.maxFatigueDelta === 'number' && Number.isFinite(raw.maxFatigueDelta)
                ? Math.trunc(raw.maxFatigueDelta)
                : 0
            if (hpDelta !== 0) {
              actor.maxHitPoints = Math.max(1, actor.maxHitPoints + hpDelta)
              actor.hitPoints = Math.max(1, Math.min(actor.maxHitPoints, actor.hitPoints + Math.max(0, hpDelta)))
            }
            if (ftDelta !== 0) {
              actor.maxFatigue = Math.max(1, actor.maxFatigue + ftDelta)
              actor.fatiguePoints = Math.max(0, Math.min(actor.maxFatigue, actor.fatiguePoints + Math.max(0, ftDelta)))
            }
          }
          this.#records.grantBlessingOrCurse(ctx.actorId, {
            id: blessingId,
            name: blessingName,
            kind,
            bypassesResistance: true,
            attributeDeltas,
            skillDeltas,
          })
          if (blessingId === 'god:velorien') {
            this.#records.awardFatePoint(ctx.actorId, 'deed:velorien-blessing')
          }
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'grant-blessing',
              id: blessingId,
              name: blessingName,
              blessings: [...actor.blessings],
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:fate' }],
          }
        }

        case 'craft-beta-schematic': {
          const schematicId = typeof raw.schematicId === 'string' ? raw.schematicId : ''
          if (!schematicId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected schematicId' }
          let techState = this.#getTechState(ctx.actorId)
          if (raw.learnFoundFirst === true) {
            techState = learnFoundSchematic(techState, schematicId)
            this.#techStates.set(ctx.actorId, techState)
            if (!actor.knownSchematics.includes(schematicId)) actor.knownSchematics.push(schematicId)
          }
          const inventoryIds = actor.inventory.map(i => i.name)
          if (Array.isArray(raw.grantComponents)) {
            for (const c of raw.grantComponents) {
              if (typeof c === 'string') inventoryIds.push(c)
            }
          }
          const manualBonuses: Partial<Record<TechDisciplineId, number>> = {}
          if (raw.manualBonus && typeof raw.manualBonus === 'number') {
            for (const d of TECH_DISCIPLINES) manualBonuses[d] = raw.manualBonus
          }
          const crafted = craftSchematicAtomically({
            schematicId,
            techState,
            inventoryItemIds: inventoryIds,
            manualBonuses,
          })
          actor.inventory.push({
            id: `crafted-${crafted.outputItemId}-${this.#rollCounter++}`,
            name: crafted.outputItemId,
            category: 'tech',
            quantity: crafted.outputQuantity,
            condition: 100,
            maxCondition: 100,
            weight: 10,
            baseValue: 80,
            identified: true,
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'craft-beta-schematic',
              schematicId,
              outputItemId: crafted.outputItemId,
              quantity: crafted.outputQuantity,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:craft', sourceTile: ctx.location },
            ],
          }
        }

        case 'merchant-service': {
          const service =
            raw.service === 'repair' || raw.service === 'identify' || raw.service === 'heal' ? raw.service : null
          if (!service)
            return { ok: false, code: 'INVALID_COMMAND', message: 'Expected service: repair, identify, or heal' }
          const fee = service === 'repair' ? 40 : service === 'identify' ? 100 : 50
          const paid = payMerchantService({ service, baseFeeGold: fee, playerGold: actor.gold })
          actor.gold = paid.remainingGold
          if (service === 'heal') actor.hitPoints = actor.maxHitPoints
          if (service === 'repair' && typeof raw.itemId === 'string') {
            const item = actor.inventory.find(i => i.id === raw.itemId)
            if (item) item.condition = item.maxCondition
          }
          if (service === 'identify' && typeof raw.itemId === 'string') {
            const item = actor.inventory.find(i => i.id === raw.itemId)
            if (item) item.identified = true
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'merchant-service',
              service,
              feePaid: paid.feePaid,
              remainingGold: actor.gold,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
            ],
          }
        }

        case 'gamble': {
          const merchantId =
            typeof raw.merchantId === 'string' && this.#merchants.has(raw.merchantId)
              ? raw.merchantId
              : 'default-merchant'
          const merchant = this.#merchants.get(merchantId)!
          const wagerGold = typeof raw.wagerGold === 'number' ? raw.wagerGold : 0
          const targetItemId = typeof raw.targetItemId === 'string' ? raw.targetItemId : undefined
          const outcome = resolveGamblingWager({
            merchant,
            wagerGold,
            playerGold: actor.gold,
            gamblingSkillRank: actor.skills.gambling?.ranks ?? 0,
            gamblingTrainingTier: trainingTierToNumber(actor.skills.gambling?.training ?? 'none'),
            targetItemId,
            roll0to99: this.#nextRoll(raw.roll),
          })
          actor.gold = Math.max(0, actor.gold + outcome.goldDelta)
          if (outcome.wonItemId) {
            actor.inventory.push({
              id: `won-${outcome.wonItemId}-${this.#rollCounter++}`,
              name: outcome.wonItemId,
              category: 'magick',
              quantity: 1,
              condition: 100,
              maxCondition: 100,
              weight: 2,
              baseValue: 250,
              identified: false,
            })
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'gamble',
              outcome,
              remainingGold: actor.gold,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: outcome.won ? 'sfx:gold' : 'sfx:fail',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'lockpick': {
          const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : 'workshop-chest'
          let lock = this.#locks.get(targetId)
          if (!lock) {
            const diff =
              typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty)
                ? Math.max(0, Math.trunc(raw.difficulty))
                : 20
            lock = {
              targetId,
              difficulty: diff,
              keyId: typeof raw.keyId === 'number' ? raw.keyId : null,
              locked: true,
              jammed: false,
            }
            this.#locks.set(targetId, lock)
          }
          const fateLock =
            this.#records.consumeQueuedFateAction(ctx.actorId, 'lockpick') ||
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
          const outcome = attemptLockpick({
            lock,
            hasLockpicks: fateLock ? true : raw.hasLockpicks !== false,
            pickLocksSkillRank: actor.skills['pick-locks']?.ranks ?? actor.skills.pick_locks?.ranks ?? 0,
            pickLocksTrainingTier: trainingTierToNumber(
              actor.skills['pick-locks']?.training ?? actor.skills.pick_locks?.training ?? 'none',
            ),
            keyringKeyIds: Array.isArray(raw.keyringKeyIds) ? (raw.keyringKeyIds as number[]) : undefined,
            viaUnlockingCantrip: raw.viaUnlockingCantrip === true || fateLock,
            roll0to99: fateLock ? 1 : this.#nextRoll(raw.roll),
          })
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'lockpick',
              targetId,
              outcome,
              fateUsed: fateLock,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: outcome.unlocked ? 'sfx:unlock' : 'sfx:lock-fail',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'toggle-prowl': {
          const desired = typeof raw.enabled === 'boolean' ? raw.enabled : !actor.prowling
          const fateProwl =
            desired &&
            (this.#records.consumeQueuedFateAction(ctx.actorId, 'prowl') ||
              this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success'))
          if (!desired) {
            actor.prowling = false
          } else if (fateProwl) {
            actor.prowling = true
          } else {
            const cal = this.#worldClock.now()
            const check = evaluateProwlingDetection({
              prowlingSkillRank: actor.skills.prowling?.ranks ?? 0,
              prowlingTrainingTier: trainingTierToNumber(actor.skills.prowling?.training ?? 'none'),
              lightLevel: ambientLightLevelAtHour(cal.hour, false),
              armorNoisePenalty: 0,
              moving: false,
              observerPerception: typeof raw.observerPerception === 'number' ? raw.observerPerception : 8,
              unstealthedFollowerNearby: raw.unstealthedFollowerNearby === true,
              roll0to99: this.#nextRoll(raw.roll),
            })
            actor.prowling = check.hidden
          }
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'toggle-prowl',
              prowling: actor.prowling,
              fateUsed: fateProwl,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'pickpocket': {
          const action = raw.action === 'plant' ? 'plant' : 'steal'
          const fatePick =
            this.#records.consumeQueuedFateAction(ctx.actorId, 'pickpocket') ||
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
          const outcome = fatePick
            ? { succeeded: true, caught: false, criticalFailure: false, effectiveChance: 100 }
            : attemptPickpocketOrPlant({
                action,
                itemWeightStone: typeof raw.itemWeightStone === 'number' ? raw.itemWeightStone : 5,
                itemEquipped: raw.itemEquipped === true,
                itemIsArmor: raw.itemIsArmor === true,
                pickPocketSkillRank: actor.skills['pick-pocket']?.ranks ?? actor.skills.pickpocket?.ranks ?? 0,
                pickPocketTrainingTier: trainingTierToNumber(
                  actor.skills['pick-pocket']?.training ?? actor.skills.pickpocket?.training ?? 'none',
                ),
                targetPerception: typeof raw.targetPerception === 'number' ? raw.targetPerception : 8,
                roll0to99: this.#nextRoll(raw.roll),
              })
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'pickpocket',
              action,
              outcome,
              fateUsed: fatePick,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'spot-traps': {
          const trapIds = typeof raw.trapId === 'string' && raw.trapId ? [raw.trapId] : ['trap-mech-1', 'trap-magic-1']
          if (typeof raw.trapId === 'string' && raw.trapId && typeof raw.difficulty === 'number') {
            this.#traps.registerTrap({
              trapId: raw.trapId,
              mapId: ctx.mapId,
              location: ctx.location,
              kind: raw.trapKind === 'magickal' ? 'magickal' : 'mechanical',
              difficulty: Math.max(1, Math.trunc(raw.difficulty)),
              damage: typeof raw.damage === 'number' ? Math.max(1, Math.trunc(raw.damage)) : 12,
            })
          }
          const spottedNow: string[] = []
          for (const trapId of trapIds) {
            const spotted = this.#traps.attemptSpotTrap(
              ctx.actorId,
              trapId,
              actor.skills['spot-trap']?.ranks ?? actor.skills.spot_trap?.ranks ?? 0,
              trainingTierToNumber(actor.skills['spot-trap']?.training ?? actor.skills.spot_trap?.training ?? 'none'),
              this.#nextRoll(raw.roll),
            )
            if (spotted) spottedNow.push(trapId)
          }
          this.#touched = true
          return {
            ok: true,
            mutated: spottedNow.length > 0,
            result: { kind: 'spot-traps', spottedNow, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }

        case 'disarm-trap': {
          const trapId = typeof raw.trapId === 'string' ? raw.trapId : ''
          if (trapId && typeof raw.difficulty === 'number') {
            this.#traps.registerTrap({
              trapId,
              mapId: ctx.mapId,
              location: ctx.location,
              kind: raw.trapKind === 'magickal' ? 'magickal' : 'mechanical',
              difficulty: Math.max(1, Math.trunc(raw.difficulty)),
              damage: typeof raw.damage === 'number' ? Math.max(1, Math.trunc(raw.damage)) : 12,
            })
          }
          const fateDisarm =
            this.#records.consumeQueuedFateAction(ctx.actorId, 'disarm-trap') ||
            this.#records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
          const outcome = this.#traps.attemptDisarmTrap({
            actorId: ctx.actorId,
            trapId,
            disarmSkillRank: actor.skills['disarm-traps']?.ranks ?? actor.skills.disarm_traps?.ranks ?? 0,
            disarmTrainingTier: trainingTierToNumber(
              actor.skills['disarm-traps']?.training ?? actor.skills.disarm_traps?.training ?? 'none',
            ),
            viaDispelMagick: raw.viaDispelMagick === true || fateDisarm,
            roll0to99: fateDisarm ? 1 : this.#nextRoll(raw.roll),
          })
          if (outcome.triggered) {
            actor.hitPoints = Math.max(0, actor.hitPoints - outcome.damageDealt)
            if (actor.hitPoints <= 0) actor.alive = false
          }
          this.#syncActorFromRecords(actor)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'disarm-trap',
              trapId,
              outcome,
              fateUsed: fateDisarm,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: outcome.triggered ? 'sfx:trap-boom' : 'sfx:unlock',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'rest': {
          const kind =
            raw.kind === '1-hour' ||
            raw.kind === 'until-healed' ||
            raw.kind === 'until-morning' ||
            raw.kind === 'until-evening' ||
            raw.kind === 'inn-bed'
              ? (raw.kind as RestActionKind)
              : '1-hour'
          const missingRatio =
            actor.maxHitPoints > 0 ? Math.max(0, (actor.maxHitPoints - actor.hitPoints) / actor.maxHitPoints) : 0
          const res = this.#worldClock.requestRest({
            actorId: ctx.actorId,
            kind,
            affectedPlayerActorIds: ctx.activePlayerIds,
            hostilesNearby: raw.hostileWithinRange === true,
            missingHpRatio: missingRatio,
          })
          if (res.executed) {
            this.#pendingRestProposalId = null
            this.#pendingRestReadyActors.clear()
            for (const pid of ctx.activePlayerIds) {
              const member = this.actorStates.ensureActor(pid)
              if (member.alive) {
                member.hitPoints = member.maxHitPoints
                member.fatiguePoints = member.maxFatigue
              }
            }
          } else if (res.proposalId) {
            this.#pendingRestProposalId = res.proposalId
            this.#pendingRestReadyActors = new Set([ctx.actorId])
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'rest',
              executed: res.executed,
              hoursAdvanced: res.hoursAdvanced,
              proposalId: res.proposalId,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'rest-ready': {
          const proposalId = typeof raw.proposalId === 'string' ? raw.proposalId : (this.#pendingRestProposalId ?? '')
          if (!proposalId)
            return { ok: false, code: 'NO_PENDING_REST', message: 'No co-op rest proposal is currently active' }
          const res = this.#worldClock.confirmCoopRest(proposalId, ctx.actorId)
          this.#pendingRestReadyActors.add(ctx.actorId)
          if (res.executed) {
            this.#pendingRestProposalId = null
            this.#pendingRestReadyActors.clear()
            for (const pid of ctx.activePlayerIds) {
              const member = this.actorStates.ensureActor(pid)
              if (member.alive) {
                member.hitPoints = member.maxHitPoints
                member.fatiguePoints = member.maxFatigue
              }
            }
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'rest-ready',
              executed: res.executed,
              hoursAdvanced: res.hoursAdvanced,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'overland-travel': {
          const destinationId = typeof raw.destinationId === 'string' ? raw.destinationId : ''
          if (!destinationId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected destinationId' }
          if (raw.discoverFirst === true) {
            for (const pid of ctx.activePlayerIds) this.#overland.discoverLocation(pid, destinationId)
          }
          const journey = this.#overland.planOverlandJourney({
            actorId: ctx.actorId,
            fromLocationId: this.#currentOverlandId,
            toLocationId: destinationId,
            encounterRoll0to99: this.#nextRoll(raw.roll),
          })
          this.#currentOverlandId = destinationId
          this.#worldClock.advanceMinutes(Math.round(journey.travelHours * 60))
          for (const pid of ctx.activePlayerIds) {
            this.#overland.discoverLocation(pid, destinationId)
          }
          if (raw.triggerEncounter === true) {
            const loc = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === destinationId)
            const terrain = (
              loc?.terrain === 'road' || loc?.terrain === 'forest' || loc?.terrain === 'mountains'
                ? loc.terrain
                : 'plains'
            ) as 'road' | 'plains' | 'forest' | 'mountains'
            const tpl = this.#npcAi.selectRandomEncounter(terrain)
            this.#activeEncounter = Object.freeze({
              id: tpl.id,
              terrain: tpl.terrain,
              title: tpl.name,
              enemies: Object.freeze(
                tpl.enemies.map((e, i) =>
                  Object.freeze({
                    id: `${tpl.id}:enemy:${i + 1}`,
                    name: e.name,
                    hp: e.maxHp,
                    maxHp: e.maxHp,
                  }),
                ),
              ),
            })
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'overland-travel',
              destinationId,
              journey,
              activeEncounter: this.#activeEncounter,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: `music:${destinationId}` }],
            ...(raw.pauseForEncounter === true
              ? {}
              : {
                  requestedTransition: {
                    destinationLocationId: destinationId,
                    targetMapId:
                      typeof raw.targetMapId === 'string' && raw.targetMapId
                        ? raw.targetMapId
                        : journey.destination.mapId,
                    sectorX:
                      typeof raw.tileX === 'number' && Number.isFinite(raw.tileX)
                        ? Math.floor(raw.tileX / 64)
                        : journey.destination.x,
                    sectorY:
                      typeof raw.tileY === 'number' && Number.isFinite(raw.tileY)
                        ? Math.floor(raw.tileY / 64)
                        : journey.destination.y,
                    ...(typeof raw.tileX === 'number' &&
                    Number.isFinite(raw.tileX) &&
                    typeof raw.tileY === 'number' &&
                    Number.isFinite(raw.tileY)
                      ? { tileX: Math.trunc(raw.tileX), tileY: Math.trunc(raw.tileY) }
                      : {}),
                  },
                }),
          }
        }

        case 'coop-dialogue-open': {
          const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
          if (!npcId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected npcId' }
          const observers = ctx.activePlayerIds.filter(pid => pid !== ctx.actorId)
          const convo = this.#coopDialogue.openConversation({
            npcId,
            speakerActorId: ctx.actorId,
            speakerIntelligence: actor.attributes.intelligence ?? 8,
            nearbyObserverActorIds: observers,
            nowMs: ctx.nowMs,
          })
          const obsList = [...convo.observers]
          const prompt = typeof raw.prompt === 'string' && raw.prompt.trim() ? raw.prompt.trim() : null
          const options = Array.isArray(raw.options)
            ? raw.options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
            : []
          let pendingVote: {
            branchId: string
            prompt: string
            options: string[]
            votes: Record<string, string>
          } | null = null
          if (prompt && options.length > 0) {
            const branchId = typeof raw.branchId === 'string' && raw.branchId ? raw.branchId : 'dialogue-branch-1'
            this.#coopDialogue.startMajorBranchVote({
              npcId,
              speakerActorId: convo.speakerActorId,
              branchId,
              choices: options,
              timeoutMs: 30000,
              nowMs: ctx.nowMs,
            })
            pendingVote = { branchId, prompt, options, votes: {} }
          }
          this.#dialogueSessions.set(npcId, {
            npcId,
            speakerActorId: convo.speakerActorId,
            observerActorIds: obsList,
            lowIntelligence: this.#coopDialogue.isLowIntelligenceSpeaker(npcId),
            pendingVote,
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'coop-dialogue-open',
              npcId,
              lowIntelligence: this.#coopDialogue.isLowIntelligenceSpeaker(npcId),
              observerActorIds: obsList,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'voice',
                soundId: `voice:${npcId}:greet`,
                sourceTile: ctx.location,
                interruptVoice: true,
              },
            ],
          }
        }

        case 'coop-dialogue-vote': {
          const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
          const choiceId = typeof raw.choiceId === 'string' && raw.choiceId ? raw.choiceId : ''
          if (!npcId || !choiceId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected npcId and choiceId' }
          const session = this.#dialogueSessions.get(npcId)
          if (!session) return { ok: false, code: 'NO_CONVERSATION', message: 'No active conversation with that NPC' }
          if (!session.pendingVote) {
            const branchId = typeof raw.branchId === 'string' && raw.branchId ? raw.branchId : 'major-branch'
            const options =
              Array.isArray(raw.options) && raw.options.every(o => typeof o === 'string')
                ? (raw.options as string[])
                : [choiceId, 'decline']
            this.#coopDialogue.startMajorBranchVote({
              npcId,
              speakerActorId: session.speakerActorId,
              branchId,
              choices: options,
              timeoutMs: 30000,
              nowMs: ctx.nowMs,
            })
            session.pendingVote = {
              branchId,
              prompt: typeof raw.prompt === 'string' ? raw.prompt : 'Party decision',
              options,
              votes: {},
            }
          }
          const voteResult = this.#coopDialogue.castBranchVote(npcId, ctx.actorId, choiceId, ctx.nowMs)
          session.pendingVote.votes[ctx.actorId] = choiceId
          if (voteResult.resolved) session.pendingVote = null
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'coop-dialogue-vote',
              npcId,
              resolved: voteResult.resolved,
              winningChoice: voteResult.winningChoice,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
          }
        }

        case 'coop-dialogue-close': {
          const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
          const closed = this.#coopDialogue.closeConversation(npcId, ctx.actorId)
          if (closed) this.#dialogueSessions.delete(npcId)
          this.#touched = true
          return {
            ok: true,
            mutated: closed,
            result: { kind: 'coop-dialogue-close', npcId, closed, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }

        case 'update-shared-quest': {
          const questId = typeof raw.questId === 'string' && raw.questId ? raw.questId : ''
          const title = typeof raw.title === 'string' && raw.title ? raw.title : questId
          const status = raw.status === 'completed' || raw.status === 'failed' ? raw.status : 'accepted'
          if (!questId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected questId' }
          const rewardXp = typeof raw.rewardXp === 'number' && raw.rewardXp > 0 ? raw.rewardXp : 0
          const cal = this.#worldClock.now()
          const updated = this.#coopDialogue.setQuestStatus({
            questId,
            title,
            status,
            actorId: ctx.actorId,
            day: cal.day,
            hour: cal.hour,
          })
          const awardedXpNow = updated.grantRewardNow ? rewardXp : 0
          if (awardedXpNow > 0) {
            for (const pid of ctx.activePlayerIds) {
              this.actorStates.ensureActor(pid).experiencePoints += awardedXpNow
            }
          }
          this.#sharedQuests.set(questId, {
            id: questId,
            title,
            status: status === 'accepted' ? 'active' : status,
            rewardClaimed: updated.record.rewardClaimed,
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'update-shared-quest',
              questId,
              status,
              awardedXpNow,
              rewardClaimed: updated.record.rewardClaimed,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:quest' }],
          }
        }

        case 'trigger-ending': {
          const endingId = typeof raw.endingId === 'string' && raw.endingId ? raw.endingId : 'ending-living-one'
          const title = typeof raw.title === 'string' && raw.title ? raw.title : 'The Age of Legends'
          const rawSlides =
            Array.isArray(raw.slides) && raw.slides.length > 0
              ? raw.slides.filter((s): s is string => typeof s === 'string')
              : [
                  'Shrouded Hills prospered after the bridge was secured.',
                  'Tarant entered a new era of industry and debate.',
                  'Kerghan fell in the Void, and Arcanum endured.',
                ]
          this.#coopDialogue.triggerCampaignEnding(endingId, 'victory', rawSlides)
          this.#epilogue = Object.freeze({
            endingId,
            title,
            slides: Object.freeze(
              rawSlides.map((text, idx) =>
                Object.freeze({
                  id: `slide-${idx + 1}`,
                  heading: `Epilogue ${idx + 1}`,
                  text,
                }),
              ),
            ),
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'trigger-ending',
              epilogue: this.#epilogue,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            epilogue: this.#epilogue,
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: 'music:epilogue' }],
          }
        }

        case 'npc-attack': {
          const targetNpcId = typeof raw.targetNpcId === 'string' && raw.targetNpcId ? raw.targetNpcId : ''
          if (!targetNpcId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected targetNpcId' }
          if (!this.#npcAi.getNpc(targetNpcId) && typeof raw.registerName === 'string' && raw.registerName) {
            this.#npcAi.registerNpc({
              npcId: targetNpcId,
              name: raw.registerName,
              mapId: ctx.mapId,
              location: [ctx.location[0] + 1, ctx.location[1]],
              dayStandpoint: [ctx.location[0] + 1, ctx.location[1]],
              nightStandpoint: [ctx.location[0] + 1, ctx.location[1]],
              isShopkeeper: false,
              openHour: 0,
              closeHour: 24,
              sightRangeTiles: 10,
              hasRangedWeapon: false,
              fleeHpRatio: 0.15,
              xpReward: typeof raw.xpReward === 'number' && raw.xpReward > 0 ? Math.trunc(raw.xpReward) : 80,
              hostile: true,
              maxHp: typeof raw.maxHp === 'number' && raw.maxHp > 0 ? Math.trunc(raw.maxHp) : 30,
              loot: [{ itemId: `${targetNpcId}:trophy`, name: `${raw.registerName} Pouch` }],
            })
          }
          const baseDmg =
            typeof raw.damage === 'number' && Number.isFinite(raw.damage) && raw.damage > 0
              ? Math.trunc(raw.damage)
              : Math.max(4, Math.trunc((actor.attributes.strength ?? 8) + (actor.skills.melee?.ranks ?? 0) * 3))
          const partyPoses = ctx.activePlayerIds.map(pid => {
            const pos = ctx.activePlayerPositions.get(pid) ?? { mapId: ctx.mapId, location: ctx.location }
            const rec = this.actorStates.ensureActor(pid)
            return { actorId: pid, mapId: pos.mapId, location: pos.location, alive: rec.alive }
          })
          const hit = this.#npcAi.damageNpc(targetNpcId, baseDmg, partyPoses)
          if (hit.killedNow) {
            for (const [pid, xp] of Object.entries(hit.xpAwards)) {
              this.actorStates.ensureActor(pid).experiencePoints += xp
            }
            this.#records.recordKill(ctx.actorId, targetNpcId)
          }
          const cal = this.#worldClock.now()
          const aiActions = this.#npcAi.tickAgenda(
            cal.hour,
            partyPoses.map(p => ({ ...p, prowling: this.actorStates.ensureActor(p.actorId).prowling })),
          )
          for (const act of aiActions) this.#npcActivities.set(act.npcId, act.kind)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'npc-attack',
              targetNpcId,
              damage: baseDmg,
              npcHp: hit.npcHp,
              killedNow: hit.killedNow,
              xpAwards: hit.xpAwards,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: hit.killedNow ? 'sfx:npc-death' : 'sfx:melee-hit',
                sourceTile: ctx.location,
              },
            ],
          }
        }

        case 'loot-corpse': {
          const corpseId = typeof raw.corpseId === 'string' && raw.corpseId ? raw.corpseId : ''
          if (!corpseId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected corpseId' }
          const npc = this.#npcAi.getNpc(corpseId)
          const itemId = typeof raw.itemId === 'string' && raw.itemId ? raw.itemId : (npc?.loot[0]?.itemId ?? '')
          if (!itemId) return { ok: false, code: 'ITEM_UNAVAILABLE', message: 'No lootable items remain on corpse' }
          const looted = this.#npcAi.lootCorpse(corpseId, itemId)
          actor.inventory.push({
            id: looted.itemId,
            name: looted.name,
            category: 'supply',
            quantity: 1,
            condition: 100,
            maxCondition: 100,
            weight: 2,
            baseValue: 35,
            identified: true,
          })
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: { kind: 'loot-corpse', corpseId, looted, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
            audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:loot' }],
          }
        }

        case 'fast-travel': {
          const routeId = typeof raw.routeId === 'string' && raw.routeId ? raw.routeId : ''
          if (!routeId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected routeId' }
          const routeCandidate = ARCANUM_FAST_TRAVEL_ROUTES.find(r => r.routeId === routeId)
          if (routeCandidate?.kind === 'train' && actor.aptitude >= 45 && raw.bypassMagickBan !== true) {
            return {
              ok: false,
              code: 'MAGICK_TRAIN_BANNED',
              message: `Train Conductor refuses boarding: your high Magickal Aptitude (+${actor.aptitude}) threatens the steam locomotive boiler! Travel by passenger ship or overland instead.`,
            }
          }
          const ticket = this.#npcAi.bookFastTravel(routeId, actor.gold)
          actor.gold = ticket.remainingGold
          this.#currentOverlandId = ticket.route.toLocationId
          this.#worldClock.advanceMinutes(ticket.route.travelHours * 60)
          for (const pid of ctx.activePlayerIds) {
            this.#overland.discoverLocation(pid, ticket.route.toLocationId)
          }
          const destLoc = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === ticket.route.toLocationId)
          const hasExplicitTile =
            typeof raw.tileX === 'number' &&
            Number.isFinite(raw.tileX) &&
            typeof raw.tileY === 'number' &&
            Number.isFinite(raw.tileY)
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'fast-travel',
              route: ticket.route,
              remainingGold: ticket.remainingGold,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'ambient',
                soundId: ticket.route.kind === 'train' ? 'ambient:train' : 'ambient:ship',
              },
            ],
            ...(destLoc || hasExplicitTile
              ? {
                  requestedTransition: {
                    destinationLocationId: destLoc?.id ?? ticket.route.toLocationId,
                    targetMapId:
                      typeof raw.targetMapId === 'string' && raw.targetMapId
                        ? raw.targetMapId
                        : (destLoc?.mapId ?? ctx.mapId),
                    sectorX: hasExplicitTile ? Math.floor((raw.tileX as number) / 64) : (destLoc?.x ?? 0),
                    sectorY: hasExplicitTile ? Math.floor((raw.tileY as number) / 64) : (destLoc?.y ?? 0),
                    ...(hasExplicitTile
                      ? { tileX: Math.trunc(raw.tileX as number), tileY: Math.trunc(raw.tileY as number) }
                      : {}),
                  },
                }
              : {}),
          }
        }

        case 'resolve-encounter': {
          if (!this.#activeEncounter)
            return { ok: false, code: 'NO_ENCOUNTER', message: 'No Overland random encounter is currently active' }
          const action =
            raw.action === 'flee' || raw.action === 'evade' || raw.action === 'bribe' ? raw.action : 'fight'
          const enc = this.#activeEncounter
          let awardedXp = 0
          let goldDelta = 0
          let fateUsed = false
          if (action === 'fight') {
            awardedXp = enc.enemies.length * 60
            goldDelta = enc.enemies.length * 25
            actor.gold += goldDelta
            for (const pid of ctx.activePlayerIds) {
              const p = this.actorStates.ensureActor(pid)
              p.experiencePoints += awardedXp
              while (p.level < 50 && p.experiencePoints >= p.level * 1000) {
                p.level += 1
                p.unspentPoints += p.level % 5 === 0 ? 2 : 1
              }
            }
          } else if (action === 'evade') {
            if (actor.queuedFateAction === 'prowl' || actor.queuedFateAction === 'critical-success') {
              actor.queuedFateAction = null
              fateUsed = true
            }
            const prowlRanks = actor.skills.prowling?.ranks ?? 0
            awardedXp = fateUsed || prowlRanks >= 1 ? 35 : 15
            if (!fateUsed && prowlRanks < 1) {
              actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 4)
            }
            actor.experiencePoints += awardedXp
          } else if (action === 'bribe') {
            const persRanks = actor.skills.persuasion?.ranks ?? 0
            if (persRanks >= 2 || actor.queuedFateAction === 'critical-success') {
              if (actor.queuedFateAction === 'critical-success') {
                actor.queuedFateAction = null
                fateUsed = true
              }
              awardedXp = 45
              actor.experiencePoints += awardedXp
            } else {
              const toll = Math.min(actor.gold, 50)
              actor.gold = Math.max(0, actor.gold - toll)
              goldDelta = -toll
            }
          } else {
            actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 8)
          }
          this.#activeEncounter = null
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'resolve-encounter',
              action,
              encounterId: enc.id,
              awardedXp,
              goldDelta,
              fateUsed,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              {
                version: AUTHORITY_PROTOCOL_VERSION,
                category: 'sfx',
                soundId: action === 'fight' ? 'sfx:victory' : 'sfx:flee',
              },
            ],
          }
        }

        case 'toggle-portal': {
          const portalId = typeof raw.portalId === 'string' && raw.portalId.trim() ? raw.portalId.trim() : ''
          if (!portalId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected portalId string' }
          const requestedOpen = typeof raw.open === 'boolean' ? raw.open : undefined
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'toggle-portal',
              portalId,
              ...(requestedOpen !== undefined ? { open: requestedOpen } : {}),
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:door', sourceTile: ctx.location },
            ],
          }
        }

        case 'adjust-gold': {
          const delta = typeof raw.delta === 'number' && Number.isFinite(raw.delta) ? Math.trunc(raw.delta) : 0
          if (delta < 0 && actor.gold + delta < 0) {
            return { ok: false, code: 'INSUFFICIENT_GOLD', message: 'Not enough gold coins' }
          }
          actor.gold = Math.max(0, actor.gold + delta)
          if (typeof raw.xpDelta === 'number' && Number.isFinite(raw.xpDelta) && raw.xpDelta > 0) {
            const prevLv = actor.level
            actor.experiencePoints += Math.trunc(raw.xpDelta)
            while (actor.level < 50 && actor.experiencePoints >= actor.level * 1000) {
              actor.level += 1
              actor.unspentPoints += actor.level % 5 === 0 ? 2 : 1
            }
            if (actor.level > prevLv) {
              const lvAttrs = {} as Record<AttributeId, number>
              for (const id of ATTRIBUTE_IDS) lvAttrs[id] = actor.attributes[id] ?? 8
              const lvDerived = deriveCreatedStats(lvAttrs as Attributes, actor.level)
              const hpGain = Math.max(0, lvDerived.maxHealth - actor.maxHitPoints)
              const ftGain = Math.max(0, lvDerived.maxFatigue - actor.maxFatigue)
              actor.maxHitPoints = Math.max(actor.maxHitPoints, lvDerived.maxHealth)
              actor.maxFatigue = Math.max(actor.maxFatigue, lvDerived.maxFatigue)
              actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpGain)
              actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + ftGain)
            }
          }
          if (typeof raw.fateDelta === 'number' && Number.isFinite(raw.fateDelta) && raw.fateDelta > 0) {
            actor.fatePoints += Math.trunc(raw.fateDelta)
          }
          this.#touched = true
          return {
            ok: true,
            mutated: true,
            result: {
              kind: 'adjust-gold',
              gold: actor.gold,
              delta,
              snapshot: this.snapshotFor(ctx.actorId, ctx.mapId),
            },
            audioCues: [
              { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
            ],
          }
        }

        case 'stream-sector': {
          const x = typeof raw.x === 'number' && Number.isFinite(raw.x) ? Math.trunc(raw.x) : 0
          const y = typeof raw.y === 'number' && Number.isFinite(raw.y) ? Math.trunc(raw.y) : 0
          return {
            ok: true,
            mutated: false,
            result: { kind: 'stream-sector', x, y, snapshot: this.snapshotFor(ctx.actorId, ctx.mapId) },
          }
        }
      }
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error && typeof (error as { code: unknown }).code === 'string'
          ? (error as { code: string }).code
          : 'BETA_COMMAND_FAILED'
      const message = error instanceof Error ? error.message : String(error)
      return { ok: false, code, message }
    }
  }

  toCheckpoint(): BetaGameplayCheckpoint {
    const cal = this.#worldClock.now()
    return {
      format: 'openarcanum-beta-gameplay',
      version: 1,
      combatMode: toProtocolCombatMode(this.#combatScheduler.snapshot().mode),
      calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
      currentOverlandId: this.#currentOverlandId,
      actorStates: this.actorStates.toCheckpoint(),
      locks: [...this.#locks.values()].map(l => ({ ...l })),
      sharedQuests: [...this.#sharedQuests.values()].map(q => ({ ...q })),
      epilogue: this.#epilogue,
      npcs: this.#npcAi
        .listAllNpcs()
        .map(n => ({ ...n, location: [n.location[0], n.location[1]] as [number, number], loot: [...n.loot] })),
      activeEncounter: this.#activeEncounter,
      touched: this.#touched,
      extended: {
        weather: this.#currentWeather,
        townBounties: [...this.#townBounties.entries()].map(([k, v]) => [k, { ...v, crimes: [...v.crimes] }]),
        paganBlessings: [...this.#paganBlessings.entries()].map(([k, v]) => [k, { ...v, completedAltars: [...v.completedAltars] }]),
        recordedRumors: [...this.#recordedRumors.entries()].map(([k, v]) => [k, v.map(r => ({ ...r }))]),
        hexedItems: [...this.#hexedItems.entries()].map(([k, v]) => [k, { ...v }]),
        deployedTraps: [...this.#deployedTraps.entries()].map(([k, v]) => [k, { ...v, tile: [v.tile[0], v.tile[1]] as const }]),
        equipmentCondition: [...this.#equipmentCondition.entries()].map(([k, v]) => [k, { ...v }]),
        followerProgression: [...this.#followerProgression.entries()].map(([k, v]) => [k, { ...v, upgrades: [...v.upgrades] }]),
        arcaneStaffCharges: [...this.#arcaneStaffCharges.entries()].map(([k, v]) => [k, { ...v }]),
        activeMaintainedSlots: [...this.#activeMaintainedSlots.entries()].map(([k, v]) => [k, v.map(s => ({ ...s }))]),
        tarantianHeadlines: this.#tarantianHeadlines.map(h => ({ ...h })),
      },
    }
  }

  fromCheckpoint(input: unknown): void {
    if (!input || typeof input !== 'object') return
    const raw = input as Partial<BetaGameplayCheckpoint>
    if (raw.format !== 'openarcanum-beta-gameplay' || raw.version !== 1) {
      throw new Error('Invalid beta gameplay checkpoint')
    }
    if (raw.combatMode === 'realtime' || raw.combatMode === 'turn-based' || raw.combatMode === 'fast-turn-based') {
      this.#combatScheduler.setMode(fromProtocolCombatMode(raw.combatMode))
    }
    if (
      raw.calendar &&
      Number.isSafeInteger(raw.calendar.day) &&
      Number.isSafeInteger(raw.calendar.hour) &&
      Number.isSafeInteger(raw.calendar.minute)
    ) {
      this.#worldClock = new WorldClockAndRestService(
        this.#pendingRestProposalId ? 'coop-ready-check' : 'singleplayer',
        raw.calendar.day,
        raw.calendar.hour,
        raw.calendar.minute,
      )
    }
    if (typeof raw.currentOverlandId === 'string' && raw.currentOverlandId) {
      this.#currentOverlandId = raw.currentOverlandId
    }
    if (raw.actorStates) {
      this.actorStates.fromCheckpoint(raw.actorStates)
      this.#techStates.clear()
      for (const actor of this.actorStates.list()) {
        for (const loc of actor.discoveredLocations) {
          try {
            this.#overland.discoverLocation(actor.actorId, loc)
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
            this.#magick.learnSpell(
              actor.actorId,
              sp.spellId,
              Math.max(actor.attributes.willpower ?? 8, sp.willpowerRequired),
            )
          } catch {
            /* ignore */
          }
        }
        for (const bName of actor.blessings) {
          this.#records.grantBlessingOrCurse(actor.actorId, {
            id: `blessing:${bName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            name: bName,
            kind: 'blessing',
            bypassesResistance: true,
            attributeDeltas: {},
            skillDeltas: {},
          })
        }
        for (const cName of actor.curses) {
          this.#records.grantBlessingOrCurse(actor.actorId, {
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
    if (Array.isArray(raw.locks)) {
      this.#locks.clear()
      for (const l of raw.locks) this.#locks.set(l.targetId, { ...l })
    }
    if (Array.isArray(raw.sharedQuests)) {
      this.#sharedQuests.clear()
      for (const q of raw.sharedQuests) this.#sharedQuests.set(q.id, { ...q })
    }
    this.#epilogue = raw.epilogue ?? null
    if (Array.isArray(raw.npcs)) {
      this.#npcAi.clearNpcs()
      for (const npc of raw.npcs) this.#npcAi.registerNpc(npc)
    }
    this.#activeEncounter = raw.activeEncounter ?? null
    this.#touched = typeof raw.touched === 'boolean' ? raw.touched : true
    const ext = raw.extended
    if (ext && typeof ext === 'object') {
      if (ext.weather === 'clear' || ext.weather === 'overcast' || ext.weather === 'rain' || ext.weather === 'storm' || ext.weather === 'fog') {
        this.#currentWeather = ext.weather
      }
      if (Array.isArray(ext.townBounties)) {
        this.#townBounties.clear()
        for (const [k, v] of ext.townBounties) this.#townBounties.set(k, { ...v, crimes: [...v.crimes] })
      }
      if (Array.isArray(ext.paganBlessings)) {
        this.#paganBlessings.clear()
        for (const [k, v] of ext.paganBlessings) this.#paganBlessings.set(k, { ...v, completedAltars: [...v.completedAltars] })
      }
      if (Array.isArray(ext.recordedRumors)) {
        this.#recordedRumors.clear()
        for (const [k, v] of ext.recordedRumors) {
          this.#recordedRumors.set(k, v.map((r: { id: string; town: string; text: string; unlockedLocation?: string }) => ({ ...r })))
        }
      }
      if (Array.isArray(ext.hexedItems)) {
        this.#hexedItems.clear()
        for (const [k, v] of ext.hexedItems) this.#hexedItems.set(k, { ...v })
      }
      if (Array.isArray(ext.deployedTraps)) {
        this.#deployedTraps.clear()
        for (const [k, v] of ext.deployedTraps) this.#deployedTraps.set(k, { ...v, tile: [v.tile[0], v.tile[1]] as const })
      }
      if (Array.isArray(ext.equipmentCondition)) {
        this.#equipmentCondition.clear()
        for (const [k, v] of ext.equipmentCondition) this.#equipmentCondition.set(k, { ...v })
      }
      if (Array.isArray(ext.followerProgression)) {
        this.#followerProgression.clear()
        for (const [k, v] of ext.followerProgression) this.#followerProgression.set(k, { ...v, upgrades: [...v.upgrades] })
      }
      if (Array.isArray(ext.arcaneStaffCharges)) {
        this.#arcaneStaffCharges.clear()
        for (const [k, v] of ext.arcaneStaffCharges) this.#arcaneStaffCharges.set(k, { ...v })
      }
      if (Array.isArray(ext.activeMaintainedSlots)) {
        this.#activeMaintainedSlots.clear()
        for (const [k, v] of ext.activeMaintainedSlots) {
          this.#activeMaintainedSlots.set(k, v.map((s: { spellName: string; upkeepPerTick: number }) => ({ ...s })))
        }
      }
      if (Array.isArray(ext.tarantianHeadlines) && ext.tarantianHeadlines.length > 0) {
        this.#tarantianHeadlines.length = 0
        for (const h of ext.tarantianHeadlines) this.#tarantianHeadlines.push({ ...h })
      }
    }
  }
}
