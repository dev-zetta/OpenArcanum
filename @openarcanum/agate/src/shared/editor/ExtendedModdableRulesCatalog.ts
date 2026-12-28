// SPDX-License-Identifier: GPL-3.0-or-later
import {
  loadDefaultModdableRuleBundles,
  type DefaultModdableRuleBundles,
} from '../../client/browser-shims/default-rule-bundles'
import type { CharacterSkillId } from '../character/CharacterSkills'
import type { AttributeId } from '../character/NeutralStats'
import { applySparseOverridePatch } from '../modules/DatabaseOverrideMerger'

const FORBIDDEN_ID_SLUGS = new Set(['__proto__', 'constructor', 'prototype'])
const MAX_SPARSE_ENTRIES = 4096

function isObj(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v))
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim().length > 0 ? Number(v) : Number.NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function clampFloat(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim().length > 0 ? Number(v) : Number.NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function cleanStr(v: unknown, maxLen = 1024, fallback = ''): string {
  if (typeof v !== 'string') return fallback
  const s = v.trim()
  return s.length > maxLen ? s.slice(0, maxLen) : s
}

function safeSlug(v: unknown, fallback = ''): string {
  const s = cleanStr(v, 160, fallback)
  if (!s || FORBIDDEN_ID_SLUGS.has(s)) return ''
  return s
}

function cleanStrList(v: unknown, maxItems = 64, maxLen = 160): readonly string[] {
  if (!Array.isArray(v)) return Object.freeze([])
  const out: string[] = []
  for (const item of v) {
    if (out.length >= maxItems) break
    const s = cleanStr(item, maxLen, '')
    if (s) out.push(s)
  }
  return Object.freeze(out)
}

function cleanLowerTokens(v: unknown, maxItems = 64): readonly string[] {
  if (!Array.isArray(v)) return Object.freeze([])
  const out: string[] = []
  for (const item of v) {
    if (out.length >= maxItems) break
    const s = cleanStr(item, 160, '').toLowerCase()
    if (s) out.push(s)
  }
  return Object.freeze(out)
}

function isWordBoundaryHit(haystackLower: string, needleLower: string): boolean {
  if (!needleLower) return false
  let idx = haystackLower.indexOf(needleLower)
  while (idx !== -1) {
    const before = idx === 0 ? ' ' : haystackLower[idx - 1]!
    const afterIdx = idx + needleLower.length
    const after = afterIdx >= haystackLower.length ? ' ' : haystackLower[afterIdx]!
    const beforeWord = /[a-z0-9_]/.test(before)
    const afterWord = /[a-z0-9_]/.test(after)
    if (!beforeWord && !afterWord) return true
    idx = haystackLower.indexOf(needleLower, idx + 1)
  }
  return false
}

/**
 * ECMAScript-compliant live delegating Array Proxy over an immutable snapshot getter.
 */
export function createLiveArrayProxy<T extends object>(getter: () => readonly T[]): readonly T[] {
  const target: T[] = []
  return new Proxy(target, {
    get(_t, prop) {
      const live = getter()
      const val = Reflect.get(live, prop, live)
      return typeof val === 'function' ? val.bind(live) : val
    },
    has(_t, prop) {
      return Reflect.has(getter(), prop)
    },
    ownKeys() {
      return Reflect.ownKeys(getter())
    },
    getOwnPropertyDescriptor(_t, prop) {
      const live = getter()
      if (prop === 'length') {
        return { value: live.length, writable: true, enumerable: false, configurable: false }
      }
      const desc = Reflect.getOwnPropertyDescriptor(live, prop)
      if (!desc) return undefined
      return 'value' in desc ? { ...desc, configurable: true, writable: true } : { ...desc, configurable: true }
    },
  })
}

/**
 * ECMAScript-compliant live delegating Record Proxy over an immutable snapshot getter.
 */
export function createLiveRecordProxy<T extends Record<string | number, unknown>>(getter: () => T): T {
  const target = {} as T
  return new Proxy(target, {
    get(_t, prop) {
      const live = getter()
      return Reflect.get(live, prop, live)
    },
    has(_t, prop) {
      return Reflect.has(getter(), prop)
    },
    ownKeys() {
      return Reflect.ownKeys(getter())
    },
    getOwnPropertyDescriptor(_t, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(getter(), prop)
      if (!desc) return undefined
      return 'value' in desc ? { ...desc, configurable: true, writable: true } : { ...desc, configurable: true }
    },
  })
}

// --- Domain A: Character Creation & Level Progression ---

export interface ModdableCharacterBackground {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly allowedRaces: readonly number[] | null
  readonly allowedGenders: readonly (0 | 1)[] | null
  readonly attributeDeltas: Readonly<Partial<Record<AttributeId, number>>>
  readonly skillDeltas: Readonly<Partial<Record<CharacterSkillId, number>>>
  readonly startingGoldDelta: number
  readonly aptitudeDelta: number
  readonly reactionDelta: number
  readonly isModOverride?: boolean
}

export interface ModdableStartingShopItem {
  readonly itemId: string
  readonly name: string
  readonly category: 'clothing' | 'weapon' | 'armor' | 'supply' | 'ammo' | 'schematic'
  readonly priceGold: number
  readonly weightStone: number
  readonly stackable: boolean
  readonly isModOverride?: boolean
}

export interface ModdableCharacterPreset {
  readonly id: string
  readonly name: string
  readonly race: number
  readonly gender: 0 | 1
  readonly backgroundId: string
  readonly portraitId: string
  readonly attributeSpends: Readonly<Partial<Record<AttributeId, number>>>
  readonly skillSpends: Readonly<Partial<Record<CharacterSkillId, number>>>
  readonly autoLevelSchemeId: string
}

export interface ModdableHeroRace {
  readonly id: string
  readonly icon: string
  readonly age: number
  readonly st: number
  readonly cn: number
  readonly dx: number
  readonly be: number
  readonly inStat: number
  readonly wp: number
  readonly pe: number
  readonly ch: number
  readonly desc: string
}

export interface ModdableHeroPortrait {
  readonly id: string
  readonly label: string
  readonly races: readonly string[]
  readonly gender: 'Male' | 'Female'
  readonly url: string
}

export interface ModdablePregenHero {
  readonly id: string
  readonly name: string
  readonly race: string
  readonly gender: 'Male' | 'Female'
  readonly age: number
  readonly portraitBase: string
  readonly backgroundId: string
  readonly title: string
  readonly bio: string
}

export interface ModdableLevelProgression {
  readonly maxCharacterLevel: number
  readonly skillRankAttributeGates: readonly [number, number, number, number, number]
  readonly bonusCpEveryLevels: number
  readonly maxSkillByDexterity: readonly number[]
  readonly levelXpThresholds: readonly number[]
  readonly critterKillXpByLevel: Readonly<Record<number, number>>
}

// --- Domain B: Skills, Schemes, Trainers & Pagan Altars ---

export interface ModdableSkillTrainingTier {
  readonly tier: 1 | 2 | 3
  readonly name: 'apprentice' | 'expert' | 'master'
  readonly minSkillPoints: number
  readonly goldCost: number
  readonly requiresMasteryQuest: boolean
}

export interface ModdableSkillPerks {
  readonly skillId: CharacterSkillId
  readonly apprentice: string
  readonly expert: string
  readonly master: string
}

export type ModdableAutoLevelStep =
  | { readonly kind: 'attribute'; readonly statId: AttributeId }
  | { readonly kind: 'skill'; readonly skillId: CharacterSkillId }
  | { readonly kind: 'spell'; readonly spellId: number }
  | { readonly kind: 'discipline'; readonly discipline: string }

export interface ModdableAutoLevelScheme {
  readonly id: string
  readonly name: string
  readonly steps: readonly ModdableAutoLevelStep[]
  readonly isModOverride?: boolean
}

export interface ModdableNpcTrainerRule {
  readonly id: string
  readonly title: string
  readonly priority: number
  readonly matchTokens: readonly string[]
  readonly skills: readonly CharacterSkillId[]
  readonly maxTier: 'apprentice' | 'expert' | 'master'
  readonly isModOverride?: boolean
}

export interface ModdablePaganAltarRecord {
  readonly id: string
  readonly name: string
  readonly circle: 1 | 2 | 3
  readonly offeringLabel: string
  readonly blessingSummary: string
  readonly prereqAnyOf: readonly string[]
  readonly grantsVelorienUltimate: boolean
  readonly isModOverride?: boolean
}

// --- Domain C: Companions & Follower Progression ---

export type ModdableFollowerProgressionStep =
  | { readonly kind: 'attr'; readonly key: AttributeId; readonly cap: number }
  | { readonly kind: 'skill'; readonly key: string; readonly cap: number }
  | { readonly kind: 'spell'; readonly name: string }

export interface ModdableCompanionEquippedEntry {
  readonly slot: string
  readonly item: {
    readonly id: string
    readonly label: string
    readonly quantity: number
    readonly type: string
    readonly prototypeId?: number
  }
}

export interface ModdableCompanionPackItem {
  readonly id: string
  readonly label: string
  readonly quantity: number
  readonly type: string
  readonly prototypeId?: number
}

export interface ModdableCompanionRecord {
  readonly id: string
  readonly priority: number
  readonly matchTokens: readonly string[]
  readonly name: string
  readonly race: string
  readonly gender: 'Male' | 'Female'
  readonly age: number
  readonly portraitFallback: string
  readonly baseLevel: number
  readonly aptitude: number
  readonly schemeTitle: string
  readonly attributes: Readonly<
    Record<
      'strength' | 'constitution' | 'dexterity' | 'beauty' | 'intelligence' | 'willpower' | 'perception' | 'charisma',
      number
    >
  >
  readonly skills: Readonly<
    Record<string, { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }>
  >
  readonly knownSpellNames: readonly string[]
  readonly disciplines: Readonly<Record<string, number>>
  readonly starterEquipped: readonly ModdableCompanionEquippedEntry[]
  readonly starterPack: readonly ModdableCompanionPackItem[]
  readonly progressionSteps: readonly ModdableFollowerProgressionStep[]
  readonly isModOverride?: boolean
}

// --- Domain D: Magick Colleges (80 Spells) & Tech Schematics (59 Schematics) ---

export interface ModdableSpellRecord {
  readonly spellId: number
  readonly college: string
  readonly tier: 1 | 2 | 3 | 4 | 5
  readonly name: string
  readonly willpowerRequired: number
  readonly fatigueCost: number
  readonly maintained: boolean
  readonly upkeepPerTick: number
  readonly targetKind: 'self' | 'actor' | 'tile' | 'area' | 'portal' | 'corpse' | 'item'
  readonly effectCategory:
    | 'damage'
    | 'heal'
    | 'buff'
    | 'debuff'
    | 'control'
    | 'summon'
    | 'utility'
    | 'teleport'
    | 'resurrect'
  readonly multiplayerPlayerTargetAllowed: boolean
  readonly isModOverride?: boolean
}

export interface ModdableTechDisciplineMeta {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly fallbackSprite: string
  readonly titleSprite: string
  readonly manualTokens: readonly string[]
  readonly excludeTokens: readonly string[]
}

export interface ModdableSchematicRecord {
  readonly id: string
  readonly name: string
  readonly source: 'learned' | 'found'
  readonly primaryDiscipline: string
  readonly primaryExpertiseRequired: number
  readonly secondaryDiscipline: string | null
  readonly secondaryExpertiseRequired: number
  readonly degree?: 1 | 2 | 3 | 4 | 5 | 6 | 7
  readonly ingredientA: string
  readonly ingredientB: string
  readonly outputItemId: string
  readonly outputQuantity: number
  readonly canonicalPartNames: readonly [string, string] | null
  readonly isModOverride?: boolean
}

// --- Domain E: Weapon Combat Profiles, Crafted Devices & Consumables ---

export interface ModdableWeaponCombatProfileRecord {
  readonly id: string
  readonly title: string
  readonly priority: number
  readonly exactEmptyOrLabels: readonly string[]
  readonly matchTokens: readonly string[]
  readonly wordBoundaryTokens: readonly string[]
  readonly matchIdTokens: readonly string[]
  readonly weaponClass:
    | 'unarmed'
    | 'dagger'
    | 'sword'
    | 'heavy-melee'
    | 'blunt'
    | 'bow'
    | 'pistol'
    | 'rifle'
    | 'tech-gun'
    | 'thrown'
    | 'explosive'
  readonly rangedKind: 'firearm' | 'bow' | 'thrown' | null
  readonly ammoKind: 'bullet' | 'arrow' | 'charge' | 'fuel' | 'self' | null
  readonly apCost: number
  readonly swingIntervalMs: number
  readonly minDamage: number
  readonly maxDamage: number
  readonly fatigueDamage: number
  readonly maxRangeTiles: number
  readonly aoeRadiusTiles: number
  readonly projectileStyle: 'firearm' | 'bow' | 'thrown' | 'arcane' | 'fire' | null
  readonly impactBurstKind: 'melee' | 'ranged' | 'arcane' | 'fire'
  readonly backstabMultiplier: number
  readonly isModOverride?: boolean
}

export interface ModdableCraftedDeviceRecord {
  readonly id: string
  readonly priority: number
  readonly matchTokens: readonly string[]
  readonly kind: 'thrown-grenade' | 'mechanical-trap' | 'field-tool'
  readonly canonicalName: string
  readonly channel: 'normal' | 'fire' | 'electrical' | 'poison'
  readonly baseHpDamage: number
  readonly baseFatigueDamage: number
  readonly aoeRadiusTiles: number
  readonly stunDurationMs: number
  readonly groundFireDurationMs: number
  readonly armorDurabilitySunder: number
  readonly demolishesDoors: boolean
  readonly trapImmobilizeMs: number
  readonly toolEffect?: 'trap-springer' | 'skeleton-key' | 'flow-spektrometer' | 'clockwork-decoy' | 'animal-scent'
  readonly isModOverride?: boolean
}

export interface ModdableConsumableTimedBuffSpec {
  readonly name: string
  readonly useItemLabel?: boolean
  readonly source: 'potion' | 'therapeutic' | 'spell' | 'alcohol'
  readonly durationMs: number
  readonly scaledStatKeys: readonly string[]
  readonly scaledStatBase: number
  readonly scaledStatMin: number
  readonly fixedStatDeltas: Readonly<Record<string, number>>
  readonly speedBonus: number
  readonly scaledSpeedBase?: number
  readonly scaledSpeedMin?: number
  readonly acBonus: number
  readonly drBonus: number
  readonly scaledDrBase?: number
  readonly scaledDrMin?: number
  readonly mrBonus: number
}

export interface ModdableConsumableRecord {
  readonly id: string
  readonly title: string
  readonly priority: number
  readonly matchTokens: readonly string[]
  readonly wordBoundaryMatch?: boolean
  readonly origin: 'tech' | 'magick' | 'neutral'
  readonly baseHpRestore: number
  readonly minHpRestore: number
  readonly flatHp?: boolean
  readonly baseFatigueRestore: number
  readonly minFatigueRestore: number
  readonly flatFatigue?: boolean
  readonly curePoison: boolean
  readonly curePoisonIfTokens?: readonly string[]
  readonly cureInjuries: boolean
  readonly timedBuff: ModdableConsumableTimedBuffSpec | null
  readonly isModOverride?: boolean
}

// --- Domain F: Sub-Map Portal Transitions, Fast-Travel, Story Gates & Cutscenes ---

export interface ModdableTransitionSourceBox {
  readonly mapId: string
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
  readonly entityType?: string
}

export interface ModdableSubMapTransitionRecord {
  readonly id: string
  readonly order: number
  readonly sourcePathTokens: readonly string[]
  readonly sourceBoxes: readonly ModdableTransitionSourceBox[]
  readonly objectName: string
  readonly targetMapId: string
  readonly tileX: number
  readonly tileY: number
  readonly label: string
  readonly isModOverride?: boolean
}

export interface ModdableFastTravelHubRecord {
  readonly id: string
  readonly locationId: string
  readonly areaId: number
  readonly name: string
  readonly stationTile: readonly [number, number]
  readonly harborTile: readonly [number, number]
}

export interface ModdableFastTravelRouteRecord {
  readonly id: string
  readonly routeId: string
  readonly kind: 'train' | 'ship'
  readonly fromLocationId: string
  readonly toLocationId: string
  readonly fareGold: number
  readonly travelHours: number
  readonly isModOverride?: boolean
}

export interface ModdableStoryGateCondition {
  readonly minStoryState?: number
  readonly questId?: number
  readonly minState?: number
  readonly globalFlagId?: number
  readonly equals?: number
  readonly hasDialogueItem?: number
  readonly recruitedToken?: string
  readonly knownRumorId?: number
  readonly discoveredAreaId?: number
}

export interface ModdableStoryEntityGateRecord {
  readonly id: string
  readonly action: 'unhide' | 'hide'
  readonly description: string
  readonly mapIds: readonly string[]
  readonly orRecruitedTokens: readonly string[]
  readonly sourcePathTokens: readonly string[]
  readonly anyConditions: readonly ModdableStoryGateCondition[]
  readonly excludeGlobalFlagsEqual: Readonly<Record<string, number>>
  readonly isModOverride?: boolean
}

export interface ModdableCutsceneMovieRecord {
  readonly id: number
  readonly key: string
  readonly title: string
}

export interface ModdableCutsceneQueueItem {
  readonly key: string
  readonly movieId: number | null
  readonly title: string
  readonly audioTrack: 0 | 1
}

export interface ExtendedModdableSparseOverlays {
  readonly backgrounds?: ReadonlyMap<string, Record<string, unknown>>
  readonly startingShop?: ReadonlyMap<string, Record<string, unknown>>
  readonly autoSchemes?: ReadonlyMap<string, Record<string, unknown>>
  readonly trainers?: ReadonlyMap<string, Record<string, unknown>>
  readonly altars?: ReadonlyMap<string, Record<string, unknown>>
  readonly companions?: ReadonlyMap<string, Record<string, unknown>>
  readonly spells?: ReadonlyMap<string, Record<string, unknown>>
  readonly schematics?: ReadonlyMap<string, Record<string, unknown>>
  readonly weaponProfiles?: ReadonlyMap<string, Record<string, unknown>>
  readonly craftedDevices?: ReadonlyMap<string, Record<string, unknown>>
  readonly consumables?: ReadonlyMap<string, Record<string, unknown>>
  readonly transitions?: ReadonlyMap<string, Record<string, unknown>>
  readonly fastTravel?: ReadonlyMap<string, Record<string, unknown>>
  readonly storyGates?: ReadonlyMap<string, Record<string, unknown>>
}

export type ExtendedModdableCatalogName =
  | 'backgrounds'
  | 'starting-shop'
  | 'auto-schemes'
  | 'trainers'
  | 'altars'
  | 'companions'
  | 'spells'
  | 'schematics'
  | 'weapon-profiles'
  | 'crafted-devices'
  | 'consumables'
  | 'transitions'
  | 'fast-travel'
  | 'story-gates'

export interface ExtendedModdableRulesSnapshot {
  readonly versionEpoch: number
  readonly baseStartingGold: number
  readonly backgroundsById: Readonly<Record<string, ModdableCharacterBackground>>
  readonly backgroundsList: readonly ModdableCharacterBackground[]
  readonly startingShopById: Readonly<Record<string, ModdableStartingShopItem>>
  readonly startingShopList: readonly ModdableStartingShopItem[]
  readonly presetsList: readonly ModdableCharacterPreset[]
  readonly heroRacesList: readonly ModdableHeroRace[]
  readonly heroPortraitsList: readonly ModdableHeroPortrait[]
  readonly pregenHeroesList: readonly ModdablePregenHero[]
  readonly levelProgression: ModdableLevelProgression
  readonly trainingTiers: readonly ModdableSkillTrainingTier[]
  readonly skillPerksById: Readonly<Record<CharacterSkillId, ModdableSkillPerks>>
  readonly autoSchemesById: Readonly<Record<string, ModdableAutoLevelScheme>>
  readonly autoSchemesList: readonly ModdableAutoLevelScheme[]
  readonly trainersById: Readonly<Record<string, ModdableNpcTrainerRule>>
  readonly trainersList: readonly ModdableNpcTrainerRule[]
  readonly velorienMinCompletedAltars: number
  readonly greaterCircleGods: readonly string[]
  readonly altarsById: Readonly<Record<string, ModdablePaganAltarRecord>>
  readonly altarsList: readonly ModdablePaganAltarRecord[]
  readonly defaultFollowerProgressionScheme: readonly ModdableFollowerProgressionStep[]
  readonly companionsById: Readonly<Record<string, ModdableCompanionRecord>>
  readonly companionsList: readonly ModdableCompanionRecord[]
  readonly tierWillpowerGates: readonly [number, number, number, number, number]
  readonly spellsById: Readonly<Record<number, ModdableSpellRecord>>
  readonly spellsList: readonly ModdableSpellRecord[]
  readonly degreeIntGates: readonly [number, number, number, number, number, number, number]
  readonly disciplinesById: Readonly<Record<string, ModdableTechDisciplineMeta>>
  readonly schematicsById: Readonly<Record<string, ModdableSchematicRecord>>
  readonly schematicsList: readonly ModdableSchematicRecord[]
  readonly learnedSchematicsList: readonly ModdableSchematicRecord[]
  readonly foundSchematicsList: readonly ModdableSchematicRecord[]
  readonly weaponProfilesById: Readonly<Record<string, ModdableWeaponCombatProfileRecord>>
  readonly weaponProfilesList: readonly ModdableWeaponCombatProfileRecord[]
  readonly craftedDevicesById: Readonly<Record<string, ModdableCraftedDeviceRecord>>
  readonly craftedDevicesList: readonly ModdableCraftedDeviceRecord[]
  readonly consumablesById: Readonly<Record<string, ModdableConsumableRecord>>
  readonly consumablesList: readonly ModdableConsumableRecord[]
  readonly transitionsById: Readonly<Record<string, ModdableSubMapTransitionRecord>>
  readonly transitionsList: readonly ModdableSubMapTransitionRecord[]
  readonly trainMagickBanAptitude: number
  readonly fastTravelHubsByLocationId: Readonly<Record<string, ModdableFastTravelHubRecord>>
  readonly fastTravelHubsByAreaId: Readonly<Record<number, ModdableFastTravelHubRecord>>
  readonly fastTravelHubsList: readonly ModdableFastTravelHubRecord[]
  readonly fastTravelRoutesById: Readonly<Record<string, ModdableFastTravelRouteRecord>>
  readonly fastTravelRoutesList: readonly ModdableFastTravelRouteRecord[]
  readonly storyGatesById: Readonly<Record<string, ModdableStoryEntityGateRecord>>
  readonly storyGatesList: readonly ModdableStoryEntityGateRecord[]
  readonly cutsceneMoviesById: Readonly<Record<number, ModdableCutsceneMovieRecord>>
  readonly cutsceneSequencesByTrigger: Readonly<Record<string, readonly ModdableCutsceneQueueItem[]>>
}

function mergeSparseRecords(
  rawMap: unknown,
  sparse: ReadonlyMap<string, Record<string, unknown>> | undefined,
): Array<{ id: string; raw: Record<string, unknown>; isModOverride: boolean }> {
  const baseById = new Map<string, Record<string, unknown>>()
  if (isObj(rawMap)) {
    for (const [k, v] of Object.entries(rawMap)) {
      const slug = safeSlug(k)
      if (slug && isObj(v)) baseById.set(slug, v)
    }
  }
  const overridden = new Set<string>()
  if (sparse) {
    let seen = 0
    for (const [k, patch] of sparse.entries()) {
      if (++seen > MAX_SPARSE_ENTRIES) break
      const rawSlug = safeSlug(k)
      if (!rawSlug || !isObj(patch)) continue
      const colonCandidate = rawSlug.includes('__') ? rawSlug.replaceAll('__', ':') : rawSlug
      const slug = baseById.has(rawSlug)
        ? rawSlug
        : baseById.has(colonCandidate)
          ? colonCandidate
          : safeSlug(patch.id ?? patch.itemId, colonCandidate) || rawSlug
      const merged = applySparseOverridePatch(baseById.get(slug) ?? null, patch)
      if (merged === null) {
        baseById.delete(slug)
        overridden.delete(slug)
      } else {
        baseById.set(slug, merged)
        overridden.add(slug)
      }
    }
  }
  const out: Array<{ id: string; raw: Record<string, unknown>; isModOverride: boolean }> = []
  for (const [id, raw] of baseById.entries()) {
    out.push({ id, raw, isModOverride: overridden.has(id) })
  }
  return out
}

const VALID_SHOP_CATS = new Set(['clothing', 'weapon', 'armor', 'supply', 'ammo', 'schematic'])
const VALID_TIERS = new Set(['apprentice', 'expert', 'master'])
const VALID_SPELL_TARGETS = new Set(['self', 'actor', 'tile', 'item', 'portal', 'corpse', 'area'])
const VALID_SPELL_CATS = new Set([
  'damage',
  'heal',
  'buff',
  'debuff',
  'summon',
  'teleport',
  'utility',
  'control',
  'resurrect',
])
const VALID_WPN_CLASSES = new Set([
  'unarmed',
  'dagger',
  'sword',
  'heavy-melee',
  'blunt',
  'bow',
  'pistol',
  'rifle',
  'tech-gun',
  'thrown',
  'explosive',
])

export function compileExtendedModdableRulesSnapshot(
  bundles: DefaultModdableRuleBundles,
  sparse?: ExtendedModdableSparseOverlays,
  versionEpoch = 1,
): ExtendedModdableRulesSnapshot {
  // 1. Character Creation
  const ccRaw = isObj(bundles.characterCreation) ? bundles.characterCreation : {}
  const baseStartingGold = clampInt(ccRaw.baseStartingGold, 0, 1000000, 400)

  const backgroundsById: Record<string, ModdableCharacterBackground> = Object.create(null)
  const backgroundsList: ModdableCharacterBackground[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ccRaw.backgrounds, sparse?.backgrounds)) {
    const allowedRaces = Array.isArray(raw.allowedRaces)
      ? Object.freeze(raw.allowedRaces.map(x => clampInt(x, 0, 15, 0)))
      : null
    const allowedGenders = Array.isArray(raw.allowedGenders)
      ? Object.freeze(raw.allowedGenders.map(x => (x === 0 ? 0 : 1) as 0 | 1))
      : null
    const attrDeltas: Record<string, number> = {}
    if (isObj(raw.attributeDeltas)) {
      for (const [k, v] of Object.entries(raw.attributeDeltas)) {
        if (!FORBIDDEN_ID_SLUGS.has(k)) attrDeltas[k] = clampInt(v, -20, 20, 0)
      }
    }
    const skillDeltas: Record<string, number> = {}
    if (isObj(raw.skillDeltas)) {
      for (const [k, v] of Object.entries(raw.skillDeltas)) {
        if (!FORBIDDEN_ID_SLUGS.has(k)) skillDeltas[k] = clampInt(v, -20, 20, 0)
      }
    }
    const rec: ModdableCharacterBackground = Object.freeze({
      id,
      name: cleanStr(raw.name, 120, id),
      description: cleanStr(raw.description, 1024, ''),
      allowedRaces,
      allowedGenders,
      attributeDeltas: Object.freeze(attrDeltas) as ModdableCharacterBackground['attributeDeltas'],
      skillDeltas: Object.freeze(skillDeltas) as ModdableCharacterBackground['skillDeltas'],
      startingGoldDelta: clampInt(raw.startingGoldDelta, -100000, 100000, 0),
      aptitudeDelta: clampInt(raw.aptitudeDelta, -100, 100, 0),
      reactionDelta: clampInt(raw.reactionDelta, -100, 100, 0),
      isModOverride,
    })
    backgroundsById[id] = rec
    backgroundsList.push(rec)
  }

  const startingShopById: Record<string, ModdableStartingShopItem> = Object.create(null)
  const startingShopList: ModdableStartingShopItem[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ccRaw.startingShop, sparse?.startingShop)) {
    const catRaw = cleanStr(raw.category, 32, 'supply')
    const category = (VALID_SHOP_CATS.has(catRaw) ? catRaw : 'supply') as ModdableStartingShopItem['category']
    const itemId = safeSlug(raw.itemId, id) || id
    const rec: ModdableStartingShopItem = Object.freeze({
      itemId,
      name: cleanStr(raw.name, 120, itemId),
      category,
      priceGold: clampInt(raw.priceGold, 0, 1000000, 10),
      weightStone: clampInt(raw.weightStone, 0, 100000, 10),
      stackable: Boolean(raw.stackable),
      isModOverride,
    })
    startingShopById[itemId] = rec
    startingShopList.push(rec)
  }

  const presetsList: ModdableCharacterPreset[] = []
  if (isObj(ccRaw.presets)) {
    for (const [k, raw] of Object.entries(ccRaw.presets)) {
      const id = safeSlug(k)
      if (!id || !isObj(raw)) continue
      const attrSpends: Record<string, number> = {}
      if (isObj(raw.attributeSpends)) {
        for (const [ak, av] of Object.entries(raw.attributeSpends)) {
          if (!FORBIDDEN_ID_SLUGS.has(ak)) attrSpends[ak] = clampInt(av, 0, 20, 0)
        }
      }
      const skSpends: Record<string, number> = {}
      if (isObj(raw.skillSpends)) {
        for (const [sk, sv] of Object.entries(raw.skillSpends)) {
          if (!FORBIDDEN_ID_SLUGS.has(sk)) skSpends[sk] = clampInt(sv, 0, 20, 0)
        }
      }
      presetsList.push(
        Object.freeze({
          id,
          name: cleanStr(raw.name, 120, id),
          race: clampInt(raw.race, 0, 15, 0),
          gender: (raw.gender === 0 ? 0 : 1) as 0 | 1,
          backgroundId: cleanStr(raw.backgroundId, 120, 'none'),
          portraitId: cleanStr(raw.portraitId, 120, 'hum1'),
          attributeSpends: Object.freeze(attrSpends) as ModdableCharacterPreset['attributeSpends'],
          skillSpends: Object.freeze(skSpends) as ModdableCharacterPreset['skillSpends'],
          autoLevelSchemeId: cleanStr(raw.autoLevelSchemeId, 120, 'melee-dodge'),
        }),
      )
    }
  }

  const heroRacesList: ModdableHeroRace[] = []
  if (isObj(ccRaw.heroRaces)) {
    for (const [k, raw] of Object.entries(ccRaw.heroRaces)) {
      const id = safeSlug(k)
      if (!id || !isObj(raw)) continue
      heroRacesList.push(
        Object.freeze({
          id: cleanStr(raw.id, 64, id),
          icon: cleanStr(raw.icon, 240, ''),
          age: clampInt(raw.age, 1, 5000, 20),
          st: clampInt(raw.st, 1, 24, 8),
          cn: clampInt(raw.cn, 1, 24, 8),
          dx: clampInt(raw.dx, 1, 24, 8),
          be: clampInt(raw.be, 1, 24, 8),
          inStat: clampInt(raw.inStat, 1, 24, 8),
          wp: clampInt(raw.wp, 1, 24, 8),
          pe: clampInt(raw.pe, 1, 24, 8),
          ch: clampInt(raw.ch, 1, 24, 8),
          desc: cleanStr(raw.desc, 2048, ''),
        }),
      )
    }
  }

  const heroPortraitsList: ModdableHeroPortrait[] = []
  if (isObj(ccRaw.heroPortraits)) {
    for (const [k, raw] of Object.entries(ccRaw.heroPortraits)) {
      const id = safeSlug(k)
      if (!id || !isObj(raw)) continue
      heroPortraitsList.push(
        Object.freeze({
          id: cleanStr(raw.id, 64, id),
          label: cleanStr(raw.label, 120, id),
          races: cleanStrList(raw.races, 16, 64),
          gender: raw.gender === 'Female' ? 'Female' : 'Male',
          url: cleanStr(raw.url, 240, ''),
        }),
      )
    }
  }

  const pregenHeroesList: ModdablePregenHero[] = []
  if (isObj(ccRaw.pregenHeroes)) {
    for (const [k, raw] of Object.entries(ccRaw.pregenHeroes)) {
      const id = safeSlug(k)
      if (!id || !isObj(raw)) continue
      pregenHeroesList.push(
        Object.freeze({
          id,
          name: cleanStr(raw.name, 120, id),
          race: cleanStr(raw.race, 64, 'Human'),
          gender: raw.gender === 'Female' ? 'Female' : 'Male',
          age: clampInt(raw.age, 1, 5000, 25),
          portraitBase: cleanStr(raw.portraitBase, 64, 'hum1'),
          backgroundId: cleanStr(raw.backgroundId, 120, 'none'),
          title: cleanStr(raw.title, 120, ''),
          bio: cleanStr(raw.bio, 4096, ''),
        }),
      )
    }
  }

  // 2. Level Progression
  const lpRaw = isObj(bundles.levelProgression) ? bundles.levelProgression : {}
  const gatesArr = Array.isArray(lpRaw.skillRankAttributeGates) ? lpRaw.skillRankAttributeGates : [6, 9, 12, 15, 18]
  const skillRankAttributeGates: readonly [number, number, number, number, number] = Object.freeze([
    clampInt(gatesArr[0], 1, 30, 6),
    clampInt(gatesArr[1], 1, 30, 9),
    clampInt(gatesArr[2], 1, 30, 12),
    clampInt(gatesArr[3], 1, 30, 15),
    clampInt(gatesArr[4], 1, 30, 18),
  ])
  const thresholdsRaw = Array.isArray(lpRaw.levelXpThresholds) ? lpRaw.levelXpThresholds : [0, 0]
  const levelXpThresholds = Object.freeze(thresholdsRaw.map(v => clampInt(v, 0, 100000000, 0)))
  const maxSkillByDexterity = Object.freeze(
    (Array.isArray(lpRaw.maxSkillByDexterity)
      ? lpRaw.maxSkillByDexterity
      : [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20]
    ).map(v => clampInt(v, 0, 40, 20)),
  )
  const critterKillXpByLevel: Record<number, number> = Object.create(null)
  if (isObj(lpRaw.critterKillXpByLevel)) {
    for (const [k, v] of Object.entries(lpRaw.critterKillXpByLevel)) {
      const lv = clampInt(k, 0, 100, -1)
      if (lv >= 0) critterKillXpByLevel[lv] = clampInt(v, 0, 10000000, 10)
    }
  }
  const levelProgression: ModdableLevelProgression = Object.freeze({
    maxCharacterLevel: clampInt(lpRaw.maxCharacterLevel, 1, 100, 50),
    skillRankAttributeGates,
    bonusCpEveryLevels: clampInt(lpRaw.bonusCpEveryLevels, 1, 50, 5),
    maxSkillByDexterity,
    levelXpThresholds,
    critterKillXpByLevel: Object.freeze(critterKillXpByLevel),
  })

  // 3. Skills, Schemes & Trainers
  const stRaw = isObj(bundles.skillTrainingAndSchemes) ? bundles.skillTrainingAndSchemes : {}
  const tiersRaw = Array.isArray(stRaw.trainingTiers) ? stRaw.trainingTiers : []
  const trainingTiers: ModdableSkillTrainingTier[] = tiersRaw.filter(isObj).map(t => {
    const tier = clampInt(t.tier, 1, 3, 1) as 1 | 2 | 3
    const name = tier === 1 ? 'apprentice' : tier === 2 ? 'expert' : 'master'
    return Object.freeze({
      tier,
      name,
      minSkillPoints: clampInt(t.minSkillPoints, 0, 20, tier === 1 ? 1 : tier === 2 ? 3 : 5),
      goldCost: clampInt(t.goldCost, 0, 1000000, tier === 1 ? 100 : tier === 2 ? 500 : 0),
      requiresMasteryQuest: Boolean(t.requiresMasteryQuest),
    })
  })
  if (trainingTiers.length < 3) {
    trainingTiers.splice(
      0,
      trainingTiers.length,
      Object.freeze({ tier: 1, name: 'apprentice', minSkillPoints: 1, goldCost: 100, requiresMasteryQuest: false }),
      Object.freeze({ tier: 2, name: 'expert', minSkillPoints: 3, goldCost: 500, requiresMasteryQuest: false }),
      Object.freeze({ tier: 3, name: 'master', minSkillPoints: 5, goldCost: 0, requiresMasteryQuest: true }),
    )
  }

  const skillPerksById: Record<string, ModdableSkillPerks> = Object.create(null)
  if (isObj(stRaw.skillPerks)) {
    for (const [k, raw] of Object.entries(stRaw.skillPerks)) {
      const slug = safeSlug(k)
      if (!slug || !isObj(raw)) continue
      skillPerksById[slug] = Object.freeze({
        skillId: slug as CharacterSkillId,
        apprentice: cleanStr(raw.apprentice, 240, ''),
        expert: cleanStr(raw.expert, 240, ''),
        master: cleanStr(raw.master, 240, ''),
      })
    }
  }

  const autoSchemesById: Record<string, ModdableAutoLevelScheme> = Object.create(null)
  const autoSchemesList: ModdableAutoLevelScheme[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(stRaw.autoLevelSchemes, sparse?.autoSchemes)) {
    const stepsRaw = Array.isArray(raw.steps) ? raw.steps : []
    const steps: ModdableAutoLevelStep[] = []
    for (const st of stepsRaw) {
      if (!isObj(st)) continue
      if (st.kind === 'attribute' && typeof st.statId === 'string') {
        steps.push(Object.freeze({ kind: 'attribute', statId: st.statId as AttributeId }))
      } else if (st.kind === 'skill' && typeof st.skillId === 'string') {
        steps.push(Object.freeze({ kind: 'skill', skillId: st.skillId as CharacterSkillId }))
      } else if (st.kind === 'spell' && typeof st.spellId === 'number' && Number.isInteger(st.spellId)) {
        steps.push(Object.freeze({ kind: 'spell', spellId: st.spellId }))
      } else if (st.kind === 'discipline' && typeof st.discipline === 'string' && st.discipline.trim()) {
        steps.push(Object.freeze({ kind: 'discipline', discipline: st.discipline.trim() }))
      }
    }
    const rec: ModdableAutoLevelScheme = Object.freeze({
      id,
      name: cleanStr(raw.name, 120, id),
      steps: Object.freeze(steps),
      isModOverride,
    })
    autoSchemesById[id] = rec
    autoSchemesList.push(rec)
  }

  const trainersById: Record<string, ModdableNpcTrainerRule> = Object.create(null)
  const trainersList: ModdableNpcTrainerRule[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(stRaw.npcTrainers, sparse?.trainers)) {
    const tierRaw = cleanStr(raw.maxTier, 32, 'apprentice')
    const maxTier = (VALID_TIERS.has(tierRaw) ? tierRaw : 'apprentice') as ModdableNpcTrainerRule['maxTier']
    const rec: ModdableNpcTrainerRule = Object.freeze({
      id,
      title: cleanStr(raw.title, 180, id),
      priority: clampInt(raw.priority, -100, 1000, 10),
      matchTokens: cleanLowerTokens(raw.matchTokens),
      skills: cleanStrList(raw.skills, 32, 64) as readonly CharacterSkillId[],
      maxTier,
      isModOverride,
    })
    trainersById[id] = rec
    trainersList.push(rec)
  }
  trainersList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))

  // 4. Pagan Altars
  const paRaw = isObj(bundles.paganAltars) ? bundles.paganAltars : {}
  const velorienMinCompletedAltars = clampInt(paRaw.velorienMinCompletedAltars, 1, 20, 4)
  const greaterCircleGods = cleanLowerTokens(paRaw.greaterCircleGods, 16)
  const altarsById: Record<string, ModdablePaganAltarRecord> = Object.create(null)
  const altarsList: ModdablePaganAltarRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(paRaw.altars, sparse?.altars)) {
    const key = id.toLowerCase()
    const rec: ModdablePaganAltarRecord = Object.freeze({
      id: key,
      name: cleanStr(raw.name, 120, id),
      circle: clampInt(raw.circle, 1, 3, 1) as 1 | 2 | 3,
      offeringLabel: cleanStr(raw.offeringLabel, 160, ''),
      blessingSummary: cleanStr(raw.blessingSummary, 320, ''),
      prereqAnyOf: cleanLowerTokens(raw.prereqAnyOf, 16),
      grantsVelorienUltimate: Boolean(raw.grantsVelorienUltimate),
      isModOverride,
    })
    altarsById[key] = rec
    altarsList.push(rec)
  }
  altarsList.sort((a, b) => a.circle - b.circle || a.id.localeCompare(b.id))

  // 5. Companions
  const compBundle = isObj(bundles.companions) ? bundles.companions : {}
  const parseProgSteps = (arr: unknown): readonly ModdableFollowerProgressionStep[] => {
    if (!Array.isArray(arr)) return Object.freeze([])
    const out: ModdableFollowerProgressionStep[] = []
    for (const s of arr) {
      if (!isObj(s)) continue
      if (s.kind === 'attr' && typeof s.key === 'string') {
        out.push(Object.freeze({ kind: 'attr', key: s.key as AttributeId, cap: clampInt(s.cap, 1, 30, 16) }))
      } else if (s.kind === 'skill' && typeof s.key === 'string') {
        out.push(Object.freeze({ kind: 'skill', key: cleanStr(s.key, 64, 'melee'), cap: clampInt(s.cap, 1, 20, 5) }))
      } else if (s.kind === 'spell' && typeof s.name === 'string') {
        out.push(Object.freeze({ kind: 'spell', name: cleanStr(s.name, 120, 'Minor Healing') }))
      }
    }
    return Object.freeze(out)
  }
  const defaultFollowerProgressionScheme = parseProgSteps(compBundle.defaultProgressionScheme)

  const companionsById: Record<string, ModdableCompanionRecord> = Object.create(null)
  const companionsList: ModdableCompanionRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(compBundle.companions, sparse?.companions)) {
    const attrsRaw = isObj(raw.attributes) ? raw.attributes : {}
    const attributes = Object.freeze({
      strength: clampInt(attrsRaw.strength, 1, 30, 10),
      constitution: clampInt(attrsRaw.constitution, 1, 30, 10),
      dexterity: clampInt(attrsRaw.dexterity, 1, 30, 10),
      beauty: clampInt(attrsRaw.beauty, 1, 30, 10),
      intelligence: clampInt(attrsRaw.intelligence, 1, 30, 10),
      willpower: clampInt(attrsRaw.willpower, 1, 30, 10),
      perception: clampInt(attrsRaw.perception, 1, 30, 10),
      charisma: clampInt(attrsRaw.charisma, 1, 30, 10),
    })
    const skills: Record<
      string,
      { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }
    > = Object.create(null)
    if (isObj(raw.skills)) {
      for (const [sk, sv] of Object.entries(raw.skills)) {
        if (FORBIDDEN_ID_SLUGS.has(sk) || !isObj(sv)) continue
        const tr = cleanStr(sv.training, 32, 'none')
        skills[sk] = Object.freeze({
          ranks: clampInt(sv.ranks, 0, 20, 1),
          training: (VALID_TIERS.has(tr) ? tr : 'none') as 'none' | 'apprentice' | 'expert' | 'master',
        })
      }
    }
    const disciplines: Record<string, number> = Object.create(null)
    if (isObj(raw.disciplines)) {
      for (const [dk, dv] of Object.entries(raw.disciplines)) {
        if (!FORBIDDEN_ID_SLUGS.has(dk)) disciplines[dk] = clampInt(dv, 0, 7, 0)
      }
    }
    const starterEquipped: ModdableCompanionEquippedEntry[] = []
    if (Array.isArray(raw.starterEquipped)) {
      for (const eq of raw.starterEquipped) {
        if (!isObj(eq) || !isObj(eq.item)) continue
        starterEquipped.push(
          Object.freeze({
            slot: cleanStr(eq.slot, 32, 'weapon'),
            item: Object.freeze({
              id: cleanStr(eq.item.id, 120, `comp-${id}-item`),
              label: cleanStr(eq.item.label, 120, 'Item'),
              quantity: clampInt(eq.item.quantity, 1, 9999, 1),
              type: cleanStr(eq.item.type, 32, 'Generic'),
              ...(typeof eq.item.prototypeId === 'number' ? { prototypeId: Math.trunc(eq.item.prototypeId) } : {}),
            }),
          }),
        )
      }
    }
    const starterPack: ModdableCompanionPackItem[] = []
    if (Array.isArray(raw.starterPack)) {
      for (const pk of raw.starterPack) {
        if (!isObj(pk)) continue
        starterPack.push(
          Object.freeze({
            id: cleanStr(pk.id, 120, `comp-${id}-pack`),
            label: cleanStr(pk.label, 120, 'Item'),
            quantity: clampInt(pk.quantity, 1, 9999, 1),
            type: cleanStr(pk.type, 32, 'Generic'),
            ...(typeof pk.prototypeId === 'number' ? { prototypeId: Math.trunc(pk.prototypeId) } : {}),
          }),
        )
      }
    }
    const prog = parseProgSteps(raw.progressionSteps)
    const rec: ModdableCompanionRecord = Object.freeze({
      id,
      priority: clampInt(raw.priority, -100, 1000, 50),
      matchTokens: cleanLowerTokens(raw.matchTokens),
      name: cleanStr(raw.name, 120, id),
      race: cleanStr(raw.race, 64, 'Human'),
      gender: raw.gender === 'Female' ? 'Female' : 'Male',
      age: clampInt(raw.age, 1, 5000, 30),
      portraitFallback: cleanStr(raw.portraitFallback, 64, 'hum1'),
      baseLevel: clampInt(raw.baseLevel, 1, 50, 1),
      aptitude: clampInt(raw.aptitude, -100, 100, 0),
      schemeTitle: cleanStr(raw.schemeTitle, 160, 'Companion'),
      attributes,
      skills: Object.freeze(skills),
      knownSpellNames: cleanStrList(raw.knownSpellNames, 32, 120),
      disciplines: Object.freeze(disciplines),
      starterEquipped: Object.freeze(starterEquipped),
      starterPack: Object.freeze(starterPack),
      progressionSteps: prog.length > 0 ? prog : defaultFollowerProgressionScheme,
      isModOverride,
    })
    companionsById[id] = rec
    companionsList.push(rec)
  }
  companionsList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))

  // 6. Spells
  const spBundle = isObj(bundles.spells) ? bundles.spells : {}
  const wpArr = Array.isArray(spBundle.tierWillpowerGates) ? spBundle.tierWillpowerGates : [6, 9, 12, 15, 18]
  const tierWillpowerGates: readonly [number, number, number, number, number] = Object.freeze([
    clampInt(wpArr[0], 1, 30, 6),
    clampInt(wpArr[1], 1, 30, 9),
    clampInt(wpArr[2], 1, 30, 12),
    clampInt(wpArr[3], 1, 30, 15),
    clampInt(wpArr[4], 1, 30, 18),
  ])
  const spellsById: Record<number, ModdableSpellRecord> = Object.create(null)
  const spellsList: ModdableSpellRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(spBundle.spells, sparse?.spells)) {
    const spellId = clampInt(raw.spellId ?? id, 0, 999999, -1)
    if (spellId < 0) continue
    const tier = clampInt(raw.tier, 1, 5, 1) as 1 | 2 | 3 | 4 | 5
    const tkRaw = cleanStr(raw.targetKind, 32, 'actor')
    const catRaw = cleanStr(raw.effectCategory ?? raw.category, 32, 'utility')
    const rec: ModdableSpellRecord = Object.freeze({
      spellId,
      college: cleanStr(raw.college, 64, 'force'),
      tier,
      name: cleanStr(raw.name, 120, `Spell #${spellId}`),
      willpowerRequired: clampInt(raw.willpowerRequired ?? raw.minWillpower, 1, 30, tierWillpowerGates[tier - 1]!),
      fatigueCost: clampInt(raw.fatigueCost, 0, 1000, 10),
      maintained: Boolean(raw.maintained ?? raw.maintainable),
      upkeepPerTick: clampInt(raw.upkeepPerTick ?? raw.maintainCostPerTick, 0, 500, 0),
      targetKind: (VALID_SPELL_TARGETS.has(tkRaw) ? tkRaw : 'actor') as ModdableSpellRecord['targetKind'],
      effectCategory: (VALID_SPELL_CATS.has(catRaw) ? catRaw : 'utility') as ModdableSpellRecord['effectCategory'],
      multiplayerPlayerTargetAllowed:
        raw.multiplayerPlayerTargetAllowed !== undefined ? Boolean(raw.multiplayerPlayerTargetAllowed) : true,
      isModOverride,
    })
    spellsById[spellId] = rec
    spellsList.push(rec)
  }
  spellsList.sort((a, b) => a.spellId - b.spellId)

  // 7. Schematics & Tech Disciplines
  const scBundle = isObj(bundles.schematics) ? bundles.schematics : {}
  const igArr = Array.isArray(scBundle.degreeIntGates) ? scBundle.degreeIntGates : [5, 8, 11, 14, 16, 18, 19]
  const degreeIntGates: readonly [number, number, number, number, number, number, number] = Object.freeze([
    clampInt(igArr[0], 1, 30, 5),
    clampInt(igArr[1], 1, 30, 8),
    clampInt(igArr[2], 1, 30, 11),
    clampInt(igArr[3], 1, 30, 14),
    clampInt(igArr[4], 1, 30, 16),
    clampInt(igArr[5], 1, 30, 18),
    clampInt(igArr[6], 1, 30, 19),
  ])
  const disciplinesById: Record<string, ModdableTechDisciplineMeta> = Object.create(null)
  if (isObj(scBundle.disciplines)) {
    for (const [k, raw] of Object.entries(scBundle.disciplines)) {
      const slug = safeSlug(k)
      if (!slug || !isObj(raw)) continue
      disciplinesById[slug] = Object.freeze({
        id: slug,
        name: cleanStr(raw.name, 120, slug),
        description: cleanStr(raw.description, 2048, ''),
        fallbackSprite: cleanStr(raw.fallbackSprite, 120, ''),
        titleSprite: cleanStr(raw.titleSprite, 120, ''),
        manualTokens: cleanLowerTokens(raw.manualTokens),
        excludeTokens: cleanLowerTokens(raw.excludeTokens),
      })
    }
  }

  const schematicsById: Record<string, ModdableSchematicRecord> = Object.create(null)
  const schematicsList: ModdableSchematicRecord[] = []
  const learnedSchematicsList: ModdableSchematicRecord[] = []
  const foundSchematicsList: ModdableSchematicRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(scBundle.schematics, sparse?.schematics)) {
    const source = raw.source === 'found' ? 'found' : 'learned'
    const partsRaw =
      Array.isArray(raw.canonicalPartNames) && raw.canonicalPartNames.length >= 2
        ? (Object.freeze([
            cleanStr(raw.canonicalPartNames[0], 120, ''),
            cleanStr(raw.canonicalPartNames[1], 120, ''),
          ]) as readonly [string, string])
        : null
    const degree =
      raw.degree !== undefined && raw.degree !== null
        ? (clampInt(raw.degree, 1, 7, 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7)
        : undefined
    const rec: ModdableSchematicRecord = Object.freeze({
      id: cleanStr(raw.id, 160, id) || id,
      name: cleanStr(raw.name, 160, id),
      source,
      primaryDiscipline: cleanStr(raw.primaryDiscipline, 64, 'smithy'),
      primaryExpertiseRequired: clampInt(raw.primaryExpertiseRequired, 0, 200, 14),
      secondaryDiscipline:
        typeof raw.secondaryDiscipline === 'string' && raw.secondaryDiscipline
          ? cleanStr(raw.secondaryDiscipline, 64, '')
          : null,
      secondaryExpertiseRequired: clampInt(raw.secondaryExpertiseRequired, 0, 200, 0),
      ...(degree !== undefined ? { degree } : {}),
      ingredientA: cleanStr(raw.ingredientA, 160, ''),
      ingredientB: cleanStr(raw.ingredientB, 160, ''),
      outputItemId: cleanStr(raw.outputItemId, 160, ''),
      outputQuantity: clampInt(raw.outputQuantity, 1, 100, 1),
      canonicalPartNames: partsRaw,
      isModOverride,
    })
    schematicsById[rec.id] = rec
    schematicsList.push(rec)
    if (source === 'learned') learnedSchematicsList.push(rec)
    else foundSchematicsList.push(rec)
  }

  // 8. Combat Profiles, Crafted Devices & Consumables
  const ccComb = isObj(bundles.combatAndConsumables) ? bundles.combatAndConsumables : {}
  const weaponProfilesById: Record<string, ModdableWeaponCombatProfileRecord> = Object.create(null)
  const weaponProfilesList: ModdableWeaponCombatProfileRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ccComb.weaponProfiles, sparse?.weaponProfiles)) {
    const wcRaw = cleanStr(raw.weaponClass, 32, 'sword')
    const rkRaw = typeof raw.rangedKind === 'string' ? cleanStr(raw.rangedKind, 32, '') : null
    const akRaw = typeof raw.ammoKind === 'string' ? cleanStr(raw.ammoKind, 32, '') : null
    const psRaw = typeof raw.projectileStyle === 'string' ? cleanStr(raw.projectileStyle, 32, '') : null
    const ibRaw = cleanStr(raw.impactBurstKind, 32, 'melee')
    const minDamage = clampInt(raw.minDamage, 0, 1000, 5)
    const maxDamage = Math.max(minDamage, clampInt(raw.maxDamage, minDamage, 1000, 10))
    const rec: ModdableWeaponCombatProfileRecord = Object.freeze({
      id,
      title: cleanStr(raw.title, 160, id),
      priority: clampInt(raw.priority, -100, 1000, 50),
      exactEmptyOrLabels: cleanLowerTokens(raw.exactEmptyOrLabels),
      matchTokens: cleanLowerTokens(raw.matchTokens),
      wordBoundaryTokens: cleanLowerTokens(raw.wordBoundaryTokens),
      matchIdTokens: cleanLowerTokens(raw.matchIdTokens),
      weaponClass: (VALID_WPN_CLASSES.has(wcRaw) ? wcRaw : 'sword') as ModdableWeaponCombatProfileRecord['weaponClass'],
      rangedKind: rkRaw === 'firearm' || rkRaw === 'bow' || rkRaw === 'thrown' ? rkRaw : null,
      ammoKind:
        akRaw === 'bullet' || akRaw === 'arrow' || akRaw === 'charge' || akRaw === 'fuel' || akRaw === 'self'
          ? akRaw
          : null,
      apCost: clampInt(raw.apCost, 1, 20, 4),
      swingIntervalMs: clampInt(raw.swingIntervalMs, 100, 5000, 740),
      minDamage,
      maxDamage,
      fatigueDamage: clampInt(raw.fatigueDamage, 0, 500, 2),
      maxRangeTiles: clampFloat(raw.maxRangeTiles, 0.5, 50, 1.9),
      aoeRadiusTiles: clampFloat(raw.aoeRadiusTiles, 0, 20, 0),
      projectileStyle:
        psRaw === 'firearm' || psRaw === 'bow' || psRaw === 'thrown' || psRaw === 'arcane' || psRaw === 'fire'
          ? psRaw
          : null,
      impactBurstKind: ibRaw === 'ranged' || ibRaw === 'arcane' || ibRaw === 'fire' ? ibRaw : 'melee',
      backstabMultiplier: clampFloat(raw.backstabMultiplier, 0.5, 10, 1.5),
      isModOverride,
    })
    weaponProfilesById[id] = rec
    weaponProfilesList.push(rec)
  }
  weaponProfilesList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))

  const craftedDevicesById: Record<string, ModdableCraftedDeviceRecord> = Object.create(null)
  const craftedDevicesList: ModdableCraftedDeviceRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ccComb.craftedDevices, sparse?.craftedDevices)) {
    const kindRaw = cleanStr(raw.kind, 32, 'thrown-grenade')
    const chRaw = cleanStr(raw.channel, 32, 'normal')
    const teRaw = typeof raw.toolEffect === 'string' ? cleanStr(raw.toolEffect, 32, '') : ''
    const rec: ModdableCraftedDeviceRecord = Object.freeze({
      id,
      priority: clampInt(raw.priority, -100, 1000, 50),
      matchTokens: cleanLowerTokens(raw.matchTokens),
      kind: kindRaw === 'mechanical-trap' || kindRaw === 'field-tool' ? kindRaw : 'thrown-grenade',
      canonicalName: cleanStr(raw.canonicalName, 120, id),
      channel: chRaw === 'fire' || chRaw === 'electrical' || chRaw === 'poison' ? chRaw : 'normal',
      baseHpDamage: clampInt(raw.baseHpDamage, 0, 1000, 0),
      baseFatigueDamage: clampInt(raw.baseFatigueDamage, 0, 1000, 0),
      aoeRadiusTiles: clampFloat(raw.aoeRadiusTiles, 0, 30, 1.5),
      stunDurationMs: clampInt(raw.stunDurationMs, 0, 120000, 0),
      groundFireDurationMs: clampInt(raw.groundFireDurationMs, 0, 120000, 0),
      armorDurabilitySunder: clampInt(raw.armorDurabilitySunder, 0, 500, 0),
      demolishesDoors: Boolean(raw.demolishesDoors),
      trapImmobilizeMs: clampInt(raw.trapImmobilizeMs, 0, 120000, 0),
      ...(teRaw === 'trap-springer' ||
      teRaw === 'skeleton-key' ||
      teRaw === 'flow-spektrometer' ||
      teRaw === 'clockwork-decoy' ||
      teRaw === 'animal-scent'
        ? { toolEffect: teRaw }
        : {}),
      isModOverride,
    })
    craftedDevicesById[id] = rec
    craftedDevicesList.push(rec)
  }
  craftedDevicesList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))

  const consumablesById: Record<string, ModdableConsumableRecord> = Object.create(null)
  const consumablesList: ModdableConsumableRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ccComb.consumables, sparse?.consumables)) {
    const origRaw = cleanStr(raw.origin, 32, 'neutral')
    let timedBuff: ModdableConsumableTimedBuffSpec | null = null
    if (isObj(raw.timedBuff)) {
      const tb = raw.timedBuff
      const srcRaw = cleanStr(tb.source, 32, 'potion')
      const fixedStatDeltas: Record<string, number> = {}
      if (isObj(tb.fixedStatDeltas)) {
        for (const [fk, fv] of Object.entries(tb.fixedStatDeltas)) {
          if (!FORBIDDEN_ID_SLUGS.has(fk)) fixedStatDeltas[fk] = clampInt(fv, -20, 20, 0)
        }
      }
      timedBuff = Object.freeze({
        name: cleanStr(tb.name, 120, id),
        useItemLabel: Boolean(tb.useItemLabel),
        source: srcRaw === 'therapeutic' || srcRaw === 'spell' || srcRaw === 'alcohol' ? srcRaw : 'potion',
        durationMs: clampInt(tb.durationMs, 1000, 3600000, 60000),
        scaledStatKeys: cleanStrList(tb.scaledStatKeys, 8, 32),
        scaledStatBase: clampInt(tb.scaledStatBase, -20, 20, 0),
        scaledStatMin: clampInt(tb.scaledStatMin, -20, 20, 0),
        fixedStatDeltas: Object.freeze(fixedStatDeltas),
        speedBonus: clampInt(tb.speedBonus, -20, 50, 0),
        ...(typeof tb.scaledSpeedBase === 'number' ? { scaledSpeedBase: clampInt(tb.scaledSpeedBase, 0, 50, 0) } : {}),
        ...(typeof tb.scaledSpeedMin === 'number' ? { scaledSpeedMin: clampInt(tb.scaledSpeedMin, 0, 50, 0) } : {}),
        acBonus: clampInt(tb.acBonus, -50, 100, 0),
        drBonus: clampInt(tb.drBonus, -50, 100, 0),
        ...(typeof tb.scaledDrBase === 'number' ? { scaledDrBase: clampInt(tb.scaledDrBase, 0, 100, 0) } : {}),
        ...(typeof tb.scaledDrMin === 'number' ? { scaledDrMin: clampInt(tb.scaledDrMin, 0, 100, 0) } : {}),
        mrBonus: clampInt(tb.mrBonus, -50, 100, 0),
      })
    }
    const rec: ModdableConsumableRecord = Object.freeze({
      id,
      title: cleanStr(raw.title, 160, id),
      priority: clampInt(raw.priority, -100, 1000, 50),
      matchTokens: cleanLowerTokens(raw.matchTokens),
      wordBoundaryMatch: Boolean(raw.wordBoundaryMatch),
      origin: origRaw === 'tech' || origRaw === 'magick' ? origRaw : 'neutral',
      baseHpRestore: clampInt(raw.baseHpRestore, -500, 1000, 0),
      minHpRestore: clampInt(raw.minHpRestore, -500, 1000, 0),
      flatHp: Boolean(raw.flatHp),
      baseFatigueRestore: clampInt(raw.baseFatigueRestore, -500, 1000, 0),
      minFatigueRestore: clampInt(raw.minFatigueRestore, -500, 1000, 0),
      flatFatigue: Boolean(raw.flatFatigue),
      curePoison: Boolean(raw.curePoison),
      ...(Array.isArray(raw.curePoisonIfTokens)
        ? { curePoisonIfTokens: cleanLowerTokens(raw.curePoisonIfTokens) }
        : {}),
      cureInjuries: Boolean(raw.cureInjuries),
      timedBuff,
      isModOverride,
    })
    consumablesById[id] = rec
    consumablesList.push(rec)
  }
  consumablesList.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))

  // 9. Sub-Map Portal Transitions
  const trBundle = isObj(bundles.submapTransitions) ? bundles.submapTransitions : {}
  const transitionsById: Record<string, ModdableSubMapTransitionRecord> = Object.create(null)
  const transitionsList: ModdableSubMapTransitionRecord[] = []
  let defaultOrder = 1
  for (const { id, raw, isModOverride } of mergeSparseRecords(trBundle.transitions, sparse?.transitions)) {
    const boxes: ModdableTransitionSourceBox[] = []
    if (Array.isArray(raw.sourceBoxes)) {
      for (const b of raw.sourceBoxes) {
        if (!isObj(b)) continue
        const mapId = cleanStr(b.mapId, 160, '')
        if (!mapId) continue
        const minX = clampInt(b.minX, -1000000, 1000000, 0)
        const maxX = Math.max(minX, clampInt(b.maxX, minX, 1000000, minX))
        const minY = clampInt(b.minY, -1000000, 1000000, 0)
        const maxY = Math.max(minY, clampInt(b.maxY, minY, 1000000, minY))
        const entityType = typeof b.entityType === 'string' && b.entityType ? cleanStr(b.entityType, 64, '') : undefined
        boxes.push(Object.freeze({ mapId, minX, maxX, minY, maxY, ...(entityType ? { entityType } : {}) }))
      }
    }
    const rec: ModdableSubMapTransitionRecord = Object.freeze({
      id,
      order: clampInt(raw.order, -1000, 100000, isModOverride ? -1 : defaultOrder++),
      sourcePathTokens: cleanLowerTokens(raw.sourcePathTokens),
      sourceBoxes: Object.freeze(boxes),
      objectName: cleanStr(raw.objectName, 160, 'Door'),
      targetMapId: cleanStr(raw.targetMapId, 160, 'Arcanum1-024-fixed'),
      tileX: clampInt(raw.tileX, 0, 1000000, 0),
      tileY: clampInt(raw.tileY, 0, 1000000, 0),
      label: cleanStr(raw.label, 240, cleanStr(raw.targetMapId, 160, 'Destination')),
      isModOverride,
    })
    transitionsById[id] = rec
    transitionsList.push(rec)
  }
  transitionsList.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))

  // 10. Fast Travel Routes & Hubs
  const ftBundle = isObj(bundles.fastTravelRoutes) ? bundles.fastTravelRoutes : {}
  const trainMagickBanAptitude = clampInt(ftBundle.trainMagickBanAptitude, -100, 101, 45)
  const fastTravelHubsByLocationId: Record<string, ModdableFastTravelHubRecord> = Object.create(null)
  const fastTravelHubsByAreaId: Record<number, ModdableFastTravelHubRecord> = Object.create(null)
  const fastTravelHubsList: ModdableFastTravelHubRecord[] = []
  if (isObj(ftBundle.hubs)) {
    for (const [k, raw] of Object.entries(ftBundle.hubs)) {
      const id = safeSlug(k)
      if (!id || !isObj(raw)) continue
      const st = Array.isArray(raw.stationTile) ? raw.stationTile : [0, 0]
      const hb = Array.isArray(raw.harborTile) ? raw.harborTile : [0, 0]
      const hub: ModdableFastTravelHubRecord = Object.freeze({
        id,
        locationId: cleanStr(raw.locationId, 120, id),
        areaId: clampInt(raw.areaId, 0, 10000, 0),
        name: cleanStr(raw.name, 120, id),
        stationTile: Object.freeze([clampInt(st[0], 0, 1000000, 0), clampInt(st[1], 0, 1000000, 0)] as const),
        harborTile: Object.freeze([clampInt(hb[0], 0, 1000000, 0), clampInt(hb[1], 0, 1000000, 0)] as const),
      })
      fastTravelHubsByLocationId[hub.locationId] = hub
      fastTravelHubsByAreaId[hub.areaId] = hub
      fastTravelHubsList.push(hub)
    }
  }

  const fastTravelRoutesById: Record<string, ModdableFastTravelRouteRecord> = Object.create(null)
  const fastTravelRoutesList: ModdableFastTravelRouteRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(ftBundle.routes, sparse?.fastTravel)) {
    const kind = raw.kind === 'train' ? 'train' : 'ship'
    const routeId = cleanStr(raw.routeId, 160, id) || id
    const rec: ModdableFastTravelRouteRecord = Object.freeze({
      id,
      routeId,
      kind,
      fromLocationId: cleanStr(raw.fromLocationId, 120, 'loc:tarant'),
      toLocationId: cleanStr(raw.toLocationId, 120, 'loc:ashbury'),
      fareGold: clampInt(raw.fareGold, 0, 1000000, 50),
      travelHours: clampInt(raw.travelHours, 1, 1000, 6),
      isModOverride,
    })
    fastTravelRoutesById[id] = rec
    fastTravelRoutesList.push(rec)
  }

  // 11. Story Entity Gates & Cutscenes
  const sgBundle = isObj(bundles.storyEntityGates) ? bundles.storyEntityGates : {}
  const storyGatesById: Record<string, ModdableStoryEntityGateRecord> = Object.create(null)
  const storyGatesList: ModdableStoryEntityGateRecord[] = []
  for (const { id, raw, isModOverride } of mergeSparseRecords(sgBundle.gates, sparse?.storyGates)) {
    const conds: ModdableStoryGateCondition[] = []
    if (Array.isArray(raw.anyConditions)) {
      for (const c of raw.anyConditions) {
        if (!isObj(c)) continue
        conds.push(
          Object.freeze({
            ...(typeof c.minStoryState === 'number' ? { minStoryState: clampInt(c.minStoryState, 0, 1000, 0) } : {}),
            ...(typeof c.questId === 'number' ? { questId: clampInt(c.questId, 1, 999999, 1) } : {}),
            ...(typeof c.minState === 'number' ? { minState: clampInt(c.minState, 0, 10, 1) } : {}),
            ...(typeof c.globalFlagId === 'number' ? { globalFlagId: clampInt(c.globalFlagId, 1, 999999, 1) } : {}),
            ...(typeof c.equals === 'number' ? { equals: clampInt(c.equals, -1000, 1000, 1) } : {}),
            ...(typeof c.hasDialogueItem === 'number'
              ? { hasDialogueItem: clampInt(c.hasDialogueItem, 1, 999999, 1) }
              : {}),
            ...(typeof c.recruitedToken === 'string'
              ? { recruitedToken: cleanStr(c.recruitedToken, 64, '').toLowerCase() }
              : {}),
            ...(typeof c.knownRumorId === 'number' ? { knownRumorId: clampInt(c.knownRumorId, 1, 999999, 1) } : {}),
            ...(typeof c.discoveredAreaId === 'number'
              ? { discoveredAreaId: clampInt(c.discoveredAreaId, 0, 10000, 0) }
              : {}),
          }),
        )
      }
    }
    const excludeGlobalFlagsEqual: Record<string, number> = {}
    if (isObj(raw.excludeGlobalFlagsEqual)) {
      for (const [fk, fv] of Object.entries(raw.excludeGlobalFlagsEqual)) {
        if (!FORBIDDEN_ID_SLUGS.has(fk)) excludeGlobalFlagsEqual[fk] = clampInt(fv, -1000, 1000, 1)
      }
    }
    const rec: ModdableStoryEntityGateRecord = Object.freeze({
      id,
      action: raw.action === 'hide' ? 'hide' : 'unhide',
      description: cleanStr(raw.description, 320, id),
      mapIds: cleanStrList(raw.mapIds, 16, 160),
      orRecruitedTokens: cleanLowerTokens(raw.orRecruitedTokens),
      sourcePathTokens: cleanLowerTokens(raw.sourcePathTokens),
      anyConditions: Object.freeze(conds),
      excludeGlobalFlagsEqual: Object.freeze(excludeGlobalFlagsEqual),
      isModOverride,
    })
    storyGatesById[id] = rec
    storyGatesList.push(rec)
  }

  const csBundle = isObj(bundles.cutscenes) ? bundles.cutscenes : {}
  const cutsceneMoviesById: Record<number, ModdableCutsceneMovieRecord> = Object.create(null)
  if (isObj(csBundle.movies)) {
    for (const [k, raw] of Object.entries(csBundle.movies)) {
      if (!isObj(raw)) continue
      const candidateId = raw.id ?? k
      const numericId =
        typeof candidateId === 'number'
          ? candidateId
          : typeof candidateId === 'string' && candidateId.trim().length > 0
            ? Number(candidateId)
            : Number.NaN
      if (!Number.isFinite(numericId) || Math.round(numericId) < 1) continue
      const id = clampInt(numericId, 1, 99999, -1)
      if (id < 1) continue
      cutsceneMoviesById[id] = Object.freeze({
        id,
        key: cleanStr(raw.key, 64, ''),
        title: cleanStr(raw.title, 200, ''),
      })
    }
  }
  const cutsceneSequencesByTrigger: Record<string, readonly ModdableCutsceneQueueItem[]> = Object.create(null)
  if (isObj(csBundle.sequences)) {
    for (const [k, arr] of Object.entries(csBundle.sequences)) {
      const slug = safeSlug(k)
      if (!slug || !Array.isArray(arr)) continue
      const items: ModdableCutsceneQueueItem[] = []
      for (const item of arr) {
        if (!isObj(item)) continue
        items.push(
          Object.freeze({
            key: cleanStr(item.key, 64, ''),
            movieId: typeof item.movieId === 'number' ? clampInt(item.movieId, 1, 99999, 1) : null,
            title: cleanStr(item.title, 200, ''),
            audioTrack: item.audioTrack === 1 ? 1 : 0,
          }),
        )
      }
      cutsceneSequencesByTrigger[slug] = Object.freeze(items)
    }
  }

  return Object.freeze({
    versionEpoch,
    baseStartingGold,
    backgroundsById: Object.freeze(backgroundsById),
    backgroundsList: Object.freeze(backgroundsList),
    startingShopById: Object.freeze(startingShopById),
    startingShopList: Object.freeze(startingShopList),
    presetsList: Object.freeze(presetsList),
    heroRacesList: Object.freeze(heroRacesList),
    heroPortraitsList: Object.freeze(heroPortraitsList),
    pregenHeroesList: Object.freeze(pregenHeroesList),
    levelProgression,
    trainingTiers: Object.freeze(trainingTiers),
    skillPerksById: Object.freeze(skillPerksById) as Readonly<Record<CharacterSkillId, ModdableSkillPerks>>,
    autoSchemesById: Object.freeze(autoSchemesById),
    autoSchemesList: Object.freeze(autoSchemesList),
    trainersById: Object.freeze(trainersById),
    trainersList: Object.freeze(trainersList),
    velorienMinCompletedAltars,
    greaterCircleGods,
    altarsById: Object.freeze(altarsById),
    altarsList: Object.freeze(altarsList),
    defaultFollowerProgressionScheme,
    companionsById: Object.freeze(companionsById),
    companionsList: Object.freeze(companionsList),
    tierWillpowerGates,
    spellsById: Object.freeze(spellsById),
    spellsList: Object.freeze(spellsList),
    degreeIntGates,
    disciplinesById: Object.freeze(disciplinesById),
    schematicsById: Object.freeze(schematicsById),
    schematicsList: Object.freeze(schematicsList),
    learnedSchematicsList: Object.freeze(learnedSchematicsList),
    foundSchematicsList: Object.freeze(foundSchematicsList),
    weaponProfilesById: Object.freeze(weaponProfilesById),
    weaponProfilesList: Object.freeze(weaponProfilesList),
    craftedDevicesById: Object.freeze(craftedDevicesById),
    craftedDevicesList: Object.freeze(craftedDevicesList),
    consumablesById: Object.freeze(consumablesById),
    consumablesList: Object.freeze(consumablesList),
    transitionsById: Object.freeze(transitionsById),
    transitionsList: Object.freeze(transitionsList),
    trainMagickBanAptitude,
    fastTravelHubsByLocationId: Object.freeze(fastTravelHubsByLocationId),
    fastTravelHubsByAreaId: Object.freeze(fastTravelHubsByAreaId),
    fastTravelHubsList: Object.freeze(fastTravelHubsList),
    fastTravelRoutesById: Object.freeze(fastTravelRoutesById),
    fastTravelRoutesList: Object.freeze(fastTravelRoutesList),
    storyGatesById: Object.freeze(storyGatesById),
    storyGatesList: Object.freeze(storyGatesList),
    cutsceneMoviesById: Object.freeze(cutsceneMoviesById),
    cutsceneSequencesByTrigger: Object.freeze(cutsceneSequencesByTrigger),
  })
}

interface GlobalExtendedRulesHolder {
  __OPENARCANUM_EXTENDED_RULES_STATE__?: {
    epoch: number
    snapshot: ExtendedModdableRulesSnapshot | null
  }
}

function getExtendedRulesHolder(): { epoch: number; snapshot: ExtendedModdableRulesSnapshot | null } {
  const g = globalThis as unknown as GlobalExtendedRulesHolder
  if (!g.__OPENARCANUM_EXTENDED_RULES_STATE__) {
    g.__OPENARCANUM_EXTENDED_RULES_STATE__ = { epoch: 1, snapshot: null }
  }
  return g.__OPENARCANUM_EXTENDED_RULES_STATE__
}

export function getActiveExtendedRules(): ExtendedModdableRulesSnapshot {
  const holder = getExtendedRulesHolder()
  if (!holder.snapshot) {
    holder.snapshot = compileExtendedModdableRulesSnapshot(
      loadDefaultModdableRuleBundles(false),
      undefined,
      holder.epoch,
    )
  }
  return holder.snapshot
}

export function setActiveExtendedRules(
  bundles?: Partial<DefaultModdableRuleBundles>,
  sparse?: ExtendedModdableSparseOverlays,
  forceReloadDisk = false,
): ExtendedModdableRulesSnapshot {
  const holder = getExtendedRulesHolder()
  const base = loadDefaultModdableRuleBundles(forceReloadDisk)
  const merged: DefaultModdableRuleBundles = {
    ...base,
    ...(bundles ?? {}),
  }
  holder.epoch += 1
  holder.snapshot = compileExtendedModdableRulesSnapshot(merged, sparse, holder.epoch)
  return holder.snapshot
}

// --- Zero-Regex Deterministic Rule Evaluators ---

export function matchSubMapTransitionRecord(
  ent: unknown,
  fallbackMapId = '',
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableSubMapTransitionRecord | null {
  if (!ent || typeof ent !== 'object') return null
  const rec = ent as {
    sourcePath?: string
    id?: string
    map?: { id?: string }
    base?: { type?: string; location?: { x?: number; y?: number } }
  }
  const sp = String(rec.sourcePath ?? rec.id ?? '').toLowerCase()
  const mapId = rec.map?.id ?? fallbackMapId
  const tx = Math.round(rec.base?.location?.x ?? -1)
  const ty = Math.round(rec.base?.location?.y ?? -1)
  const baseType = rec.base?.type

  for (const tr of rules.transitionsList) {
    for (const tok of tr.sourcePathTokens) {
      if (tok && sp.includes(tok)) return tr
    }
    for (const box of tr.sourceBoxes) {
      if (box.mapId === mapId && tx >= box.minX && tx <= box.maxX && ty >= box.minY && ty <= box.maxY) {
        if (!box.entityType || box.entityType === baseType) return tr
      }
    }
  }
  return null
}

export function listMapPortalTransitions(
  mapId: string,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): readonly ModdableSubMapTransitionRecord[] {
  if (!mapId) return Object.freeze([])
  return rules.transitionsList.filter(tr => tr.sourceBoxes.some(b => b.mapId === mapId))
}

export function matchWeaponCombatProfileRecord(
  weaponLabel: string | null | undefined,
  weaponId?: string | null,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableWeaponCombatProfileRecord {
  const label = (weaponLabel ?? '').trim()
  const lower = label.toLowerCase().replace(/\s+/g, ' ')
  const idLower = (weaponId ?? '').toLowerCase()

  for (const prof of rules.weaponProfilesList) {
    if (prof.exactEmptyOrLabels.length > 0) {
      if (!label || prof.exactEmptyOrLabels.includes(lower)) return prof
    }
    if (idLower && prof.matchIdTokens.some(tok => tok && idLower.includes(tok))) {
      return prof
    }
    if (lower) {
      const wbSet = new Set(prof.wordBoundaryTokens)
      let hit = false
      for (const tok of prof.matchTokens) {
        if (!tok) continue
        if (wbSet.has(tok) ? isWordBoundaryHit(lower, tok) : lower.includes(tok)) {
          hit = true
          break
        }
      }
      if (hit) return prof
    }
    if (
      prof.priority <= 0 &&
      prof.exactEmptyOrLabels.length === 0 &&
      prof.matchTokens.length === 0 &&
      prof.matchIdTokens.length === 0
    ) {
      return prof
    }
  }
  return (
    rules.weaponProfilesById.sword ??
    rules.weaponProfilesList[rules.weaponProfilesList.length - 1] ??
    Object.freeze({
      id: 'sword',
      title: 'Sword',
      priority: 0,
      matchTokens: Object.freeze([]),
      matchIdTokens: Object.freeze([]),
      exactEmptyOrLabels: Object.freeze([]),
      weaponClass: 'sword',
      rangedKind: null,
      ammoKind: null,
      apCost: 4,
      swingIntervalMs: 750,
      minDamage: 3,
      maxDamage: 10,
      fatigueDamage: 2,
      maxRangeTiles: 1.9,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 1.5,
      isModOverride: false,
    })
  )
}

export function matchCraftedDeviceRecord(
  itemLabel: string | null | undefined,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableCraftedDeviceRecord | null {
  if (!itemLabel) return null
  const lower = itemLabel.toLowerCase().trim().replace(/\s+/g, ' ')
  if (!lower) return null
  for (const dev of rules.craftedDevicesList) {
    for (const tok of dev.matchTokens) {
      if (!tok) continue
      if (tok === 'dynamite' ? isWordBoundaryHit(lower, tok) : lower.includes(tok)) {
        return dev
      }
    }
  }
  return null
}

export function matchConsumableRecord(
  itemLabel: string | null | undefined,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableConsumableRecord | null {
  if (!itemLabel) return null
  const lower = itemLabel.toLowerCase().trim().replace(/\s+/g, ' ')
  if (!lower) return null
  for (const cons of rules.consumablesList) {
    for (const tok of cons.matchTokens) {
      if (!tok) continue
      if (cons.wordBoundaryMatch ? isWordBoundaryHit(lower, tok) : lower.includes(tok)) {
        return cons
      }
    }
  }
  return null
}

export function matchCompanionProfileRecord(
  companionName: string,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableCompanionRecord {
  const clean = companionName.trim()
  const lower = clean.toLowerCase()
  for (const comp of rules.companionsList) {
    if (comp.matchTokens.some(tok => tok && lower.includes(tok))) {
      return comp
    }
  }
  const fallback =
    rules.companionsById.default ??
    rules.companionsList[rules.companionsList.length - 1] ??
    Object.freeze({
      id: 'default',
      priority: 0,
      matchTokens: Object.freeze([]),
      name: clean || 'Companion',
      race: 'Human',
      gender: 'Male' as const,
      age: 26,
      portraitFallback: 'HUM1',
      baseLevel: 1,
      aptitude: 0,
      schemeTitle: 'Melee / Dodge',
      attributes: Object.freeze({
        strength: 8,
        constitution: 8,
        dexterity: 8,
        beauty: 8,
        intelligence: 8,
        willpower: 8,
        perception: 8,
        charisma: 8,
      }),
      skills: Object.freeze({}),
      knownSpellNames: Object.freeze([]),
      disciplines: Object.freeze({}),
      starterEquipped: Object.freeze([]),
      starterPack: Object.freeze([]),
      progressionSteps: Object.freeze([]),
      isModOverride: false,
    })
  return clean && fallback ? { ...fallback, name: clean } : fallback
}

export function matchNpcTrainerRule(
  npcName: string,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): ModdableNpcTrainerRule {
  const lower = npcName.toLowerCase()
  for (const tr of rules.trainersList) {
    if (tr.matchTokens.some(tok => tok && lower.includes(tok))) {
      return tr
    }
  }
  return (
    rules.trainersById['default-merchants'] ??
    rules.trainersList[rules.trainersList.length - 1] ??
    Object.freeze({
      id: 'default-merchants',
      title: 'Default Merchant',
      priority: 0,
      matchTokens: Object.freeze([]),
      maxTier: 'apprentice',
      skills: Object.freeze(['melee', 'dodge']),
      isModOverride: false,
    })
  )
}

export function evaluateStoryEntityGateDecision(
  options: {
    readonly mapId: string
    readonly sourcePath: string
    readonly storyState: number
    readonly questStates: ReadonlyMap<number, number>
    readonly globalFlags: ReadonlyMap<number, number>
    readonly recruitedNames: ReadonlySet<string>
    readonly knownRumorIds: ReadonlySet<number>
    readonly discoveredAreaIds: ReadonlySet<number>
    readonly hasDialogueItem: (protoId: number) => boolean
  },
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): 'hide' | 'unhide' | null {
  const spLow = options.sourcePath.toLowerCase()
  const recruitedLow = [...options.recruitedNames].map(n => n.toLowerCase())

  const evalGate = (gate: ModdableStoryEntityGateRecord): boolean => {
    if (!gate.sourcePathTokens.some(tok => tok && spLow.includes(tok))) return false
    const mapOk =
      gate.mapIds.length === 0 ||
      gate.mapIds.includes(options.mapId) ||
      gate.orRecruitedTokens.some(rt => recruitedLow.some(n => n.includes(rt)))
    if (!mapOk) return false
    for (const [flagKey, badVal] of Object.entries(gate.excludeGlobalFlagsEqual)) {
      if ((options.globalFlags.get(Number(flagKey)) ?? 0) === badVal) return false
    }
    if (gate.anyConditions.length === 0) return true
    return gate.anyConditions.some(c => {
      if (Object.keys(c).length === 0) return true
      if (c.minStoryState !== undefined && options.storyState >= c.minStoryState) return true
      if (c.questId !== undefined && (options.questStates.get(c.questId) ?? 0) >= (c.minState ?? 1)) return true
      if (c.globalFlagId !== undefined && (options.globalFlags.get(c.globalFlagId) ?? 0) === (c.equals ?? 1))
        return true
      if (c.hasDialogueItem !== undefined && options.hasDialogueItem(c.hasDialogueItem)) return true
      if (c.recruitedToken !== undefined && recruitedLow.some(n => n.includes(c.recruitedToken!))) return true
      if (c.knownRumorId !== undefined && options.knownRumorIds.has(c.knownRumorId)) return true
      if (c.discoveredAreaId !== undefined && options.discoveredAreaIds.has(c.discoveredAreaId)) return true
      return false
    })
  }

  for (const gate of rules.storyGatesList) {
    if (gate.action === 'hide' && evalGate(gate)) return 'hide'
  }
  for (const gate of rules.storyGatesList) {
    if (gate.action === 'unhide' && evalGate(gate)) return 'unhide'
  }
  return null
}

/**
 * Lists the normalized records for any of the 14 Phase 4 sparse-override catalogs,
 * used by WorldEd Studio's RPG Rules Dock and `worlded_database` MCP tool.
 */
export function listExtendedModdableCatalogRecords(
  catalog: ExtendedModdableCatalogName,
  rules: ExtendedModdableRulesSnapshot = getActiveExtendedRules(),
): readonly Record<string, unknown>[] {
  switch (catalog) {
    case 'backgrounds':
      return rules.backgroundsList as unknown as readonly Record<string, unknown>[]
    case 'starting-shop':
      return rules.startingShopList as unknown as readonly Record<string, unknown>[]
    case 'auto-schemes':
      return rules.autoSchemesList as unknown as readonly Record<string, unknown>[]
    case 'trainers':
      return rules.trainersList as unknown as readonly Record<string, unknown>[]
    case 'altars':
      return rules.altarsList as unknown as readonly Record<string, unknown>[]
    case 'companions':
      return rules.companionsList as unknown as readonly Record<string, unknown>[]
    case 'spells':
      return rules.spellsList as unknown as readonly Record<string, unknown>[]
    case 'schematics':
      return rules.schematicsList as unknown as readonly Record<string, unknown>[]
    case 'weapon-profiles':
      return rules.weaponProfilesList as unknown as readonly Record<string, unknown>[]
    case 'crafted-devices':
      return rules.craftedDevicesList as unknown as readonly Record<string, unknown>[]
    case 'consumables':
      return rules.consumablesList as unknown as readonly Record<string, unknown>[]
    case 'transitions':
      return rules.transitionsList as unknown as readonly Record<string, unknown>[]
    case 'fast-travel':
      return rules.fastTravelRoutesList as unknown as readonly Record<string, unknown>[]
    case 'story-gates':
      return rules.storyGatesList as unknown as readonly Record<string, unknown>[]
  }
}
