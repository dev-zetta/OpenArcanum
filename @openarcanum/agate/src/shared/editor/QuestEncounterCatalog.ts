// SPDX-License-Identifier: GPL-3.0-or-later
import {
  loadDefaultModdableRuleBundles,
  type DefaultModdableRuleBundles,
} from '../../client/browser-shims/default-rule-bundles'
import { applySparseOverridePatch } from '../modules/DatabaseOverrideMerger'

export type ModdableTravelTerrain = 'road' | 'plains' | 'forest' | 'mountains'
export type RandomQuestArchetype = 'heist' | 'bounty' | 'delivery' | 'salvage' | 'rumor'
export type OverlandEncounterCategory = 'hostile' | 'merchant' | 'mystery' | 'special'

export interface ModdableNewspaperHeadline {
  readonly title: string
  readonly body: string
  readonly reputation?: string
}

export interface ModdableQuestRecord {
  readonly questId: number
  readonly title: string
  readonly dumbTitle?: string
  readonly description?: string
  readonly dumbDescription?: string
  readonly botchedDescription?: string
  readonly region?: string
  readonly isMainArc?: boolean
  readonly level: number
  readonly xpOverride?: number | null
  readonly alignmentDelta: number
  readonly giverReactionFloor?: number
  readonly completionReactionBonus?: number
  readonly storyStateFloor?: number
  readonly repeatable?: boolean
  readonly cooldownHours?: number
  readonly newspaperHeadline?: ModdableNewspaperHeadline
  readonly botchedHeadline?: {
    readonly title: string
    readonly body: string
  }
  readonly isModOverride?: boolean
}

export interface ModdableQuestXpTable {
  readonly easyBonusRatio: number
  readonly normalRatio: number
  readonly hardPenaltyRatio: number
  readonly xpByLevel: Readonly<Record<number, number>>
}

export interface ModdableFollowerMoralityRule {
  readonly id: string
  readonly matchTokens: readonly string[]
  readonly ethos: 'good' | 'evil'
  readonly warnAt: number
  readonly departAt: number
  readonly warningLine: string
  readonly departureLine: string
}

export interface RandomQuestTargetOption {
  readonly label: string
  readonly prototypeId: number
  readonly locationHint: string
  readonly weight: number
}

export interface RandomQuestTemplateRecord {
  readonly id: string
  readonly name: string
  readonly archetype: RandomQuestArchetype
  readonly enabled: boolean
  readonly repeatable: boolean
  readonly cooldownHours: number
  readonly timeLimitHours: number
  readonly heroLevelMin: number
  readonly heroLevelMax: number
  readonly alignmentDelta: number
  readonly xpLevelOffset: number
  readonly rewardGoldRange: readonly [number, number]
  readonly regions: readonly string[]
  readonly targetPool: readonly RandomQuestTargetOption[]
  readonly titleTemplate: string
  readonly dumbTitleTemplate: string
  readonly journalTemplate: string
  readonly dumbJournalTemplate: string
  readonly rumorTemplate: string
  readonly isModOverride?: boolean
}

export interface RolledProceduralQuest {
  readonly questId: number
  readonly templateId: string
  readonly archetype: RandomQuestArchetype
  readonly region: string
  readonly targetLabel: string
  readonly targetPrototypeId: number
  readonly locationHint: string
  readonly level: number
  readonly xpReward: number
  readonly goldReward: number
  readonly alignmentDelta: number
  readonly timeLimitHours: number
  readonly title: string
  readonly dumbTitle: string
  readonly description: string
  readonly dumbDescription: string
  readonly rumorText: string
}

export interface ModdableOverlandLocation {
  readonly id: string
  readonly name: string
  readonly x: number
  readonly y: number
  readonly mapId: string
  readonly terrain: ModdableTravelTerrain
  readonly discoveredByDefault: boolean
  readonly urbanPassTime: boolean
  readonly isModOverride?: boolean
}

export interface OverlandEncounterSquadMember {
  readonly label: string
  readonly prototypeId: number
  readonly level: number
  readonly countMin: number
  readonly countMax: number
  readonly aiPacketId: number
}

export interface OverlandEncounterLootEntry {
  readonly label: string
  readonly prototypeId: number
  readonly dropChance: number
  readonly quantityMin: number
  readonly quantityMax: number
}

export interface OverlandEncounterRollRules {
  readonly minSafeDistanceWorld: number
  readonly minSafeHours: number
  readonly baseChance: number
  readonly distanceDivisor: number
  readonly maxChance: number
  readonly minEffectiveChance: number
  readonly prowlingReductionPerRank: number
  readonly perceptionBaseline: number
  readonly perceptionReductionPerPoint: number
  readonly maxStealthReduction: number
}

export interface ModdableOverlandEncounterRecord {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly category: OverlandEncounterCategory
  readonly enabled: boolean
  readonly priority: number
  readonly weight: number
  readonly bonusRollChance: number
  readonly biomes: readonly ModdableTravelTerrain[]
  readonly minDistanceWorld: number
  readonly maxDistanceWorld?: number | null
  readonly storyStateMin: number
  readonly storyStateMax: number
  readonly heroLevelMin: number
  readonly heroLevelMax: number
  readonly timeOfDay: 'any' | 'day' | 'night'
  readonly uniqueOnce: boolean
  readonly suppressedByEquippedPrototypes: readonly number[]
  readonly suppressedByItemToken: string
  readonly ambushMapId: string | null
  readonly squad: readonly OverlandEncounterSquadMember[]
  readonly lootTable: readonly OverlandEncounterLootEntry[]
  readonly goldRewardRange: readonly [number, number]
  readonly isModOverride?: boolean
}

export interface ModdableOverlandRollInput {
  readonly totalDistanceWorld: number
  readonly totalHours: number
  readonly storyState: number
  readonly heroLevel?: number
  readonly biome?: ModdableTravelTerrain
  readonly timeOfDay?: 'day' | 'night'
  readonly prowlingRanks?: number
  readonly perception?: number
  readonly wearingMolocheanAmulet?: boolean
  readonly equippedPrototypeIds?: readonly number[]
  readonly equippedItemLabels?: readonly string[]
  readonly completedUniqueEncounterIds?: ReadonlySet<string>
  readonly rngValue?: number
  readonly selectionRngValue?: number
}

export interface ModdableOverlandRollResult {
  readonly triggered: boolean
  readonly triggerFraction: number | null
  readonly encounterKind: string
  readonly encounter: ModdableOverlandEncounterRecord | null
  readonly evadedByStealth: boolean
  readonly chance: number
  readonly baseChance: number
  readonly stealthReduction: number
}

export interface OverlandEncounterSimulationSummary {
  readonly trials: number
  readonly triggerRatePct: number
  readonly stealthEvadeRatePct: number
  readonly safeArrivalRatePct: number
  readonly effectiveChancePct: number
  readonly breakdown: ReadonlyArray<{
    readonly encounterId: string
    readonly title: string
    readonly hits: number
    readonly sharePct: number
  }>
}

export interface ModdableRulesSnapshot {
  readonly versionEpoch: number
  readonly questXp: ModdableQuestXpTable
  readonly questsById: Readonly<Record<number, ModdableQuestRecord>>
  readonly questsList: readonly ModdableQuestRecord[]
  readonly followerMorality: readonly ModdableFollowerMoralityRule[]
  readonly questTemplatesById: Readonly<Record<string, RandomQuestTemplateRecord>>
  readonly questTemplatesList: readonly RandomQuestTemplateRecord[]
  readonly terrainSpeedFactors: Readonly<Record<ModdableTravelTerrain, number>>
  readonly teleportWardedMapIds: ReadonlySet<string>
  readonly urbanPassTimeLocationIds: ReadonlySet<string>
  readonly overlandLocationsById: Readonly<Record<string, ModdableOverlandLocation>>
  readonly overlandLocationsList: readonly ModdableOverlandLocation[]
  readonly encounterRollRules: OverlandEncounterRollRules
  readonly encountersById: Readonly<Record<string, ModdableOverlandEncounterRecord>>
  readonly encountersList: readonly ModdableOverlandEncounterRecord[]
}

const VALID_TERRAINS = new Set<ModdableTravelTerrain>(['road', 'plains', 'forest', 'mountains'])
const VALID_ARCHETYPES = new Set<RandomQuestArchetype>(['heist', 'bounty', 'delivery', 'salvage', 'rumor'])
const VALID_ENC_CATEGORIES = new Set<OverlandEncounterCategory>(['hostile', 'merchant', 'mystery', 'special'])

function isObj(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v))
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function clampFloat(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function cleanStr(v: unknown, maxLen = 512, fallback = ''): string {
  if (typeof v !== 'string') return fallback
  const trimmed = v.trim()
  return trimmed ? trimmed.slice(0, maxLen) : fallback
}

const FORBIDDEN_ID_SLUGS = new Set(['__proto__', 'constructor', 'prototype'])

function safeIdSlug(v: unknown, fallback: string): string {
  const safeFallback = FORBIDDEN_ID_SLUGS.has(fallback) ? 'custom-record' : fallback
  if (typeof v !== 'string') return safeFallback
  const cleaned = v
    .trim()
    .replace(/[^A-Za-z0-9:_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
  if (!cleaned || FORBIDDEN_ID_SLUGS.has(cleaned)) return safeFallback
  return cleaned
}

export function normalizeModdableQuestRecord(
  raw: unknown,
  fallbackId = 900,
  isModOverride = false,
): ModdableQuestRecord | null {
  if (!isObj(raw)) return null
  if (raw.$mode === 'delete') return null
  const questId = clampInt(raw.questId ?? fallbackId, 1, 999999, fallbackId)
  const title = cleanStr(raw.title, 180, `Quest #${questId}`)
  const dumbTitle = cleanStr(raw.dumbTitle, 180)
  const description = cleanStr(raw.description, 2000)
  const dumbDescription = cleanStr(raw.dumbDescription, 2000)
  const botchedDescription = cleanStr(raw.botchedDescription, 2000)
  const region = cleanStr(raw.region, 80)
  const level = clampInt(raw.level, 1, 50, 2)
  const alignmentDelta = clampInt(raw.alignmentDelta, -100, 100, 0)
  const xpOverride =
    raw.xpOverride !== null && raw.xpOverride !== undefined && raw.xpOverride !== ''
      ? clampInt(raw.xpOverride, 0, 1000000, 0)
      : null
  const storyStateFloor =
    raw.storyStateFloor !== null && raw.storyStateFloor !== undefined && raw.storyStateFloor !== ''
      ? clampInt(raw.storyStateFloor, 0, 100, 0)
      : undefined
  const giverReactionFloor =
    raw.giverReactionFloor !== undefined ? clampInt(raw.giverReactionFloor, 0, 100, 41) : undefined
  const completionReactionBonus =
    raw.completionReactionBonus !== undefined ? clampInt(raw.completionReactionBonus, -100, 100, 10) : undefined

  let newspaperHeadline: ModdableNewspaperHeadline | undefined
  if (isObj(raw.newspaperHeadline)) {
    const hTitle = cleanStr(raw.newspaperHeadline.title, 180)
    const hBody = cleanStr(raw.newspaperHeadline.body, 1600)
    const hRep = cleanStr(raw.newspaperHeadline.reputation, 120)
    if (hTitle || hBody) {
      newspaperHeadline = { title: hTitle, body: hBody, ...(hRep ? { reputation: hRep } : {}) }
    }
  }

  let botchedHeadline: { readonly title: string; readonly body: string } | undefined
  if (isObj(raw.botchedHeadline)) {
    const bTitle = cleanStr(raw.botchedHeadline.title, 180)
    const bBody = cleanStr(raw.botchedHeadline.body, 1600)
    if (bTitle || bBody) {
      botchedHeadline = { title: bTitle, body: bBody }
    }
  }

  return Object.freeze({
    questId,
    title,
    ...(dumbTitle ? { dumbTitle } : {}),
    ...(description ? { description } : {}),
    ...(dumbDescription ? { dumbDescription } : {}),
    ...(botchedDescription ? { botchedDescription } : {}),
    ...(region ? { region } : {}),
    isMainArc: Boolean(raw.isMainArc),
    level,
    ...(xpOverride !== null ? { xpOverride } : {}),
    alignmentDelta,
    ...(giverReactionFloor !== undefined ? { giverReactionFloor } : {}),
    ...(completionReactionBonus !== undefined ? { completionReactionBonus } : {}),
    ...(storyStateFloor !== undefined ? { storyStateFloor } : {}),
    ...(typeof raw.repeatable === 'boolean' ? { repeatable: raw.repeatable } : {}),
    ...(raw.cooldownHours !== undefined ? { cooldownHours: clampInt(raw.cooldownHours, 0, 8760, 24) } : {}),
    ...(newspaperHeadline ? { newspaperHeadline: Object.freeze(newspaperHeadline) } : {}),
    ...(botchedHeadline ? { botchedHeadline: Object.freeze(botchedHeadline) } : {}),
    ...(isModOverride ? { isModOverride: true } : {}),
  })
}

export function normalizeRandomQuestTemplate(
  raw: unknown,
  fallbackId = 'custom-bounty',
  isModOverride = false,
): RandomQuestTemplateRecord | null {
  if (!isObj(raw) || raw.$mode === 'delete') return null
  const id = safeIdSlug(raw.id, fallbackId)
  const name = cleanStr(raw.name, 140, id)
  const archRaw = cleanStr(raw.archetype, 24, 'bounty') as RandomQuestArchetype
  const archetype: RandomQuestArchetype = VALID_ARCHETYPES.has(archRaw) ? archRaw : 'bounty'
  const minLv = clampInt(raw.heroLevelMin, 1, 50, 1)
  const maxLv = Math.max(minLv, clampInt(raw.heroLevelMax, 1, 50, 50))
  const goldArr = Array.isArray(raw.rewardGoldRange) ? raw.rewardGoldRange : [80, 240]
  const gMin = clampInt(goldArr[0], 0, 1000000, 80)
  const gMax = Math.max(gMin, clampInt(goldArr[1], 0, 1000000, 240))
  const regions = (Array.isArray(raw.regions) ? raw.regions : ['Shrouded Hills'])
    .map(r => cleanStr(r, 64))
    .filter(Boolean)
    .slice(0, 24)
  const safeRegions = regions.length > 0 ? regions : ['Shrouded Hills']

  const rawTargets = Array.isArray(raw.targetPool) ? raw.targetPool : []
  const targetPool: RandomQuestTargetOption[] = []
  for (const item of rawTargets.slice(0, 64)) {
    if (!isObj(item)) continue
    const label = cleanStr(item.label, 120)
    if (!label) continue
    targetPool.push(
      Object.freeze({
        label,
        prototypeId: clampInt(item.prototypeId, 1, 999999, 6001),
        locationHint: cleanStr(item.locationHint, 140, 'nearby ruins'),
        weight: clampInt(item.weight, 1, 10000, 20),
      }),
    )
  }
  if (targetPool.length === 0) {
    targetPool.push(
      Object.freeze({
        label: 'Stolen Strongbox',
        prototypeId: 8041,
        locationHint: 'an abandoned cellar',
        weight: 25,
      }),
    )
  }

  return Object.freeze({
    id,
    name,
    archetype,
    enabled: raw.enabled !== false,
    repeatable: raw.repeatable !== false,
    cooldownHours: clampInt(raw.cooldownHours, 0, 8760, 24),
    timeLimitHours: clampInt(raw.timeLimitHours, 0, 8760, 72),
    heroLevelMin: minLv,
    heroLevelMax: maxLv,
    alignmentDelta: clampInt(raw.alignmentDelta, -100, 100, 0),
    xpLevelOffset: clampInt(raw.xpLevelOffset, -20, 20, 0),
    rewardGoldRange: Object.freeze([gMin, gMax] as const),
    regions: Object.freeze(safeRegions),
    targetPool: Object.freeze(targetPool),
    titleTemplate: cleanStr(raw.titleTemplate, 180, 'Contract: {target} ({region})'),
    dumbTitleTemplate: cleanStr(raw.dumbTitleTemplate, 180, 'Get {target} in {region}'),
    journalTemplate: cleanStr(
      raw.journalTemplate,
      1600,
      'Complete the contract for {target} at {locationHint} near {region} for {gold} coins.',
    ),
    dumbJournalTemplate: cleanStr(
      raw.dumbJournalTemplate,
      1600,
      'Go {locationHint} near {region}, get {target}, win {gold} coins.',
    ),
    rumorTemplate: cleanStr(raw.rumorTemplate, 600, 'Locals in {region} mention {target} near {locationHint}.'),
    ...(isModOverride ? { isModOverride: true } : {}),
  })
}

export function normalizeOverlandLocation(
  raw: unknown,
  fallbackId = 'loc:custom',
  isModOverride = false,
): ModdableOverlandLocation | null {
  if (!isObj(raw) || raw.$mode === 'delete') return null
  const id = safeIdSlug(raw.id, fallbackId)
  const terrainRaw = cleanStr(raw.terrain, 24, 'plains') as ModdableTravelTerrain
  const terrain: ModdableTravelTerrain = VALID_TERRAINS.has(terrainRaw) ? terrainRaw : 'plains'
  return Object.freeze({
    id,
    name: cleanStr(raw.name, 100, id),
    x: clampInt(raw.x, 0, 16384, 1290),
    y: clampInt(raw.y, 0, 16384, 1452),
    mapId: cleanStr(raw.mapId, 120, 'Arcanum1-024-fixed'),
    terrain,
    discoveredByDefault: Boolean(raw.discoveredByDefault),
    urbanPassTime: Boolean(raw.urbanPassTime),
    ...(isModOverride ? { isModOverride: true } : {}),
  })
}

export function normalizeOverlandEncounter(
  raw: unknown,
  fallbackId = 'custom-encounter',
  isModOverride = false,
): ModdableOverlandEncounterRecord | null {
  if (!isObj(raw) || raw.$mode === 'delete') return null
  const id = safeIdSlug(raw.id, fallbackId)
  const catRaw = cleanStr(raw.category, 24, 'hostile') as OverlandEncounterCategory
  const category: OverlandEncounterCategory = VALID_ENC_CATEGORIES.has(catRaw) ? catRaw : 'hostile'
  const rawBiomes = Array.isArray(raw.biomes) ? raw.biomes : ['road', 'plains', 'forest', 'mountains']
  const biomes = rawBiomes.map(b => cleanStr(b, 24) as ModdableTravelTerrain).filter(b => VALID_TERRAINS.has(b))
  const safeBiomes: readonly ModdableTravelTerrain[] =
    biomes.length > 0 ? biomes : ['road', 'plains', 'forest', 'mountains']

  const storyMin = clampInt(raw.storyStateMin, 0, 999, 0)
  const storyMax = Math.max(storyMin, clampInt(raw.storyStateMax, 0, 999, 99))
  const lvMin = clampInt(raw.heroLevelMin, 1, 50, 1)
  const lvMax = Math.max(lvMin, clampInt(raw.heroLevelMax, 1, 50, 50))
  const timeRaw = cleanStr(raw.timeOfDay, 12, 'any')
  const timeOfDay: 'any' | 'day' | 'night' = timeRaw === 'day' || timeRaw === 'night' ? timeRaw : 'any'

  const suppressedProtos = (Array.isArray(raw.suppressedByEquippedPrototypes) ? raw.suppressedByEquippedPrototypes : [])
    .map(p => clampInt(p, 1, 999999, 0))
    .filter(p => p > 0)
    .slice(0, 32)

  const squad: OverlandEncounterSquadMember[] = []
  for (const s of (Array.isArray(raw.squad) ? raw.squad : []).slice(0, 16)) {
    if (!isObj(s)) continue
    const label = cleanStr(s.label, 120)
    if (!label) continue
    const cMin = clampInt(s.countMin, 1, 12, 1)
    const cMax = Math.max(cMin, clampInt(s.countMax, 1, 12, cMin))
    squad.push(
      Object.freeze({
        label,
        prototypeId: clampInt(s.prototypeId, 1, 999999, 28012),
        level: clampInt(s.level, 1, 50, 4),
        countMin: cMin,
        countMax: cMax,
        aiPacketId: clampInt(s.aiPacketId, 0, 9999, 1),
      }),
    )
  }
  if (squad.length === 0) {
    squad.push(
      Object.freeze({
        label: 'Highway Brigand (Lv 4)',
        prototypeId: 28031,
        level: 4,
        countMin: 1,
        countMax: 2,
        aiPacketId: 1,
      }),
    )
  }

  const lootTable: OverlandEncounterLootEntry[] = []
  for (const l of (Array.isArray(raw.lootTable) ? raw.lootTable : []).slice(0, 16)) {
    if (!isObj(l)) continue
    const label = cleanStr(l.label, 120)
    if (!label) continue
    const qMin = clampInt(l.quantityMin, 1, 99, 1)
    const qMax = Math.max(qMin, clampInt(l.quantityMax, 1, 99, qMin))
    lootTable.push(
      Object.freeze({
        label,
        prototypeId: clampInt(l.prototypeId, 1, 999999, 6001),
        dropChance: clampFloat(l.dropChance, 0, 1, 1),
        quantityMin: qMin,
        quantityMax: qMax,
      }),
    )
  }

  const goldArr = Array.isArray(raw.goldRewardRange) ? raw.goldRewardRange : [0, 40]
  const gMin = clampInt(goldArr[0], 0, 1000000, 0)
  const gMax = Math.max(gMin, clampInt(goldArr[1], 0, 1000000, 40))

  const maxDist =
    raw.maxDistanceWorld !== null && raw.maxDistanceWorld !== undefined && raw.maxDistanceWorld !== ''
      ? clampInt(raw.maxDistanceWorld, 1, 100000, 100000)
      : null

  return Object.freeze({
    id,
    title: cleanStr(raw.title, 140, id),
    subtitle: cleanStr(raw.subtitle, 400, 'Hostiles block the overland trail ahead!'),
    category,
    enabled: raw.enabled !== false,
    priority: clampInt(raw.priority, 0, 1000, 50),
    weight: clampInt(raw.weight, 1, 10000, 35),
    bonusRollChance: clampFloat(raw.bonusRollChance, 0, 0.5, 0),
    biomes: Object.freeze(safeBiomes),
    minDistanceWorld: clampInt(raw.minDistanceWorld, 0, 50000, 45),
    ...(maxDist !== null ? { maxDistanceWorld: maxDist } : {}),
    storyStateMin: storyMin,
    storyStateMax: storyMax,
    heroLevelMin: lvMin,
    heroLevelMax: lvMax,
    timeOfDay,
    uniqueOnce: Boolean(raw.uniqueOnce),
    suppressedByEquippedPrototypes: Object.freeze(suppressedProtos),
    suppressedByItemToken: cleanStr(raw.suppressedByItemToken, 64).toLowerCase(),
    ambushMapId: cleanStr(raw.ambushMapId, 120) || null,
    squad: Object.freeze(squad),
    lootTable: Object.freeze(lootTable),
    goldRewardRange: Object.freeze([gMin, gMax] as const),
    ...(isModOverride ? { isModOverride: true } : {}),
  })
}

export interface ModdableRulesSparseOverlays {
  readonly quests?: ReadonlyMap<string, Record<string, unknown>>
  readonly questTemplates?: ReadonlyMap<string, Record<string, unknown>>
  readonly overlandLocations?: ReadonlyMap<string, Record<string, unknown>>
  readonly encounters?: ReadonlyMap<string, Record<string, unknown>>
  readonly followerMorality?: ReadonlyMap<string, Record<string, unknown>>
}

export function compileModdableRulesSnapshot(
  bundles: DefaultModdableRuleBundles,
  sparse?: ModdableRulesSparseOverlays,
  versionEpoch = 1,
): ModdableRulesSnapshot {
  // 1. Quest XP table
  const xpObj = isObj(bundles.questXp) ? bundles.questXp : {}
  const multObj = isObj(xpObj.difficultyMultipliers) ? xpObj.difficultyMultipliers : {}
  const rawXpByLevel = isObj(xpObj.xpByLevel) ? xpObj.xpByLevel : {}
  const xpByLevel: Record<number, number> = Object.create(null) as Record<number, number>
  for (let lv = 1; lv <= 50; lv++) {
    xpByLevel[lv] = clampInt(rawXpByLevel[String(lv)], 0, 10000000, lv * 500)
  }
  const questXp: ModdableQuestXpTable = Object.freeze({
    easyBonusRatio: clampFloat(multObj.easyBonusRatio, 0, 2, 0.5),
    normalRatio: clampFloat(multObj.normalRatio, 0.1, 3, 1.0),
    hardPenaltyRatio: clampFloat(multObj.hardPenaltyRatio, 0, 0.9, 0.25),
    xpByLevel: Object.freeze(xpByLevel),
  })

  // 2. Quests catalog + sparse db-overrides/quests/<id>.json
  const rawQuestsMap = isObj(bundles.quests) && isObj(bundles.quests.quests) ? bundles.quests.quests : {}
  const mergedQuestRaw = new Map<number, { doc: Record<string, unknown>; isMod: boolean }>()
  for (const [k, v] of Object.entries(rawQuestsMap)) {
    const id = Number.parseInt(k, 10)
    if (Number.isInteger(id) && id > 0 && isObj(v)) {
      mergedQuestRaw.set(id, { doc: v, isMod: false })
    }
  }
  if (sparse?.quests) {
    for (const [k, patch] of sparse.quests.entries()) {
      if (k === '_index') continue
      const id = Number.parseInt(k, 10) || clampInt(patch.questId, 1, 999999, 0)
      if (id <= 0) continue
      const prev = mergedQuestRaw.get(id)?.doc ?? null
      const applied = applySparseOverridePatch(prev, patch)
      if (applied === null) mergedQuestRaw.delete(id)
      else mergedQuestRaw.set(id, { doc: applied, isMod: true })
    }
  }
  const questsById: Record<number, ModdableQuestRecord> = Object.create(null) as Record<number, ModdableQuestRecord>
  for (const [id, entry] of mergedQuestRaw.entries()) {
    const norm = normalizeModdableQuestRecord(entry.doc, id, entry.isMod)
    if (norm) questsById[norm.questId] = norm
  }
  const questsList = Object.freeze(Object.values(questsById).sort((a, b) => a.questId - b.questId))

  // 3. Follower morality rules + sparse db-overrides/follower-morality/<id>.json
  const rawMorality =
    isObj(bundles.followerMorality) && isObj(bundles.followerMorality.rules) ? bundles.followerMorality.rules : {}
  const mergedMorality = new Map<string, Record<string, unknown>>()
  for (const [k, v] of Object.entries(rawMorality)) {
    if (isObj(v)) mergedMorality.set(k, v)
  }
  if (sparse?.followerMorality) {
    for (const [k, patch] of sparse.followerMorality.entries()) {
      if (k === '_index') continue
      const applied = applySparseOverridePatch(mergedMorality.get(k) ?? null, patch)
      if (applied === null) mergedMorality.delete(k)
      else mergedMorality.set(k, applied)
    }
  }
  const followerMorality: ModdableFollowerMoralityRule[] = []
  for (const [k, v] of mergedMorality.entries()) {
    const tokens = (Array.isArray(v.matchTokens) ? v.matchTokens : [k])
      .map(t => cleanStr(t, 64).toLowerCase())
      .filter(Boolean)
      .slice(0, 32)
    if (tokens.length === 0) continue
    const ethos: 'good' | 'evil' = v.ethos === 'evil' ? 'evil' : 'good'
    followerMorality.push(
      Object.freeze({
        id: safeIdSlug(v.id, k),
        matchTokens: Object.freeze(tokens),
        ethos,
        warnAt: clampInt(v.warnAt, -100, 100, ethos === 'good' ? -15 : 40),
        departAt: clampInt(v.departAt, -100, 100, ethos === 'good' ? -40 : 75),
        warningLine: cleanStr(v.warningLine, 400, 'Your companion disapproves of your moral path.'),
        departureLine: cleanStr(v.departureLine, 400, 'Your companion leaves your party!'),
      }),
    )
  }

  // 4. Random / Procedural quest templates + sparse db-overrides/quest-templates/<id>.json
  const rawTemplates =
    isObj(bundles.randomQuestTemplates) && isObj(bundles.randomQuestTemplates.templates)
      ? bundles.randomQuestTemplates.templates
      : {}
  const mergedTemplates = new Map<string, { doc: Record<string, unknown>; isMod: boolean }>()
  for (const [k, v] of Object.entries(rawTemplates)) {
    if (isObj(v)) mergedTemplates.set(k, { doc: v, isMod: false })
  }
  if (sparse?.questTemplates) {
    for (const [k, patch] of sparse.questTemplates.entries()) {
      if (k === '_index') continue
      const applied = applySparseOverridePatch(mergedTemplates.get(k)?.doc ?? null, patch)
      if (applied === null) mergedTemplates.delete(k)
      else mergedTemplates.set(k, { doc: applied, isMod: true })
    }
  }
  const questTemplatesById: Record<string, RandomQuestTemplateRecord> = Object.create(null) as Record<
    string,
    RandomQuestTemplateRecord
  >
  for (const [k, entry] of mergedTemplates.entries()) {
    const norm = normalizeRandomQuestTemplate(entry.doc, k, entry.isMod)
    if (norm) questTemplatesById[norm.id] = norm
  }
  const questTemplatesList = Object.freeze(Object.values(questTemplatesById))

  // 5. Overland locations + terrain speed + teleport wards
  const rawLocBundle = isObj(bundles.overlandLocations) ? bundles.overlandLocations : {}
  const rawSpeed = isObj(rawLocBundle.terrainSpeedFactors) ? rawLocBundle.terrainSpeedFactors : {}
  const terrainSpeedFactors: Readonly<Record<ModdableTravelTerrain, number>> = Object.freeze({
    road: clampFloat(rawSpeed.road, 0.2, 10, 1.0),
    plains: clampFloat(rawSpeed.plains, 0.2, 10, 1.25),
    forest: clampFloat(rawSpeed.forest, 0.2, 10, 1.6),
    mountains: clampFloat(rawSpeed.mountains, 0.2, 10, 2.2),
  })
  const teleportWardedMapIds = new Set<string>(
    (Array.isArray(rawLocBundle.teleportWardedMapIds) ? rawLocBundle.teleportWardedMapIds : [])
      .map(m => cleanStr(m, 120))
      .filter(Boolean),
  )
  const rawLocMap = isObj(rawLocBundle.locations) ? rawLocBundle.locations : {}
  const mergedLocs = new Map<string, { doc: Record<string, unknown>; isMod: boolean }>()
  for (const [k, v] of Object.entries(rawLocMap)) {
    if (isObj(v)) mergedLocs.set(k, { doc: v, isMod: false })
  }
  if (sparse?.overlandLocations) {
    for (const [k, patch] of sparse.overlandLocations.entries()) {
      if (k === '_index') continue
      const applied = applySparseOverridePatch(mergedLocs.get(k)?.doc ?? null, patch)
      if (applied === null) mergedLocs.delete(k)
      else mergedLocs.set(k, { doc: applied, isMod: true })
    }
  }
  const overlandLocationsById: Record<string, ModdableOverlandLocation> = Object.create(null) as Record<
    string,
    ModdableOverlandLocation
  >
  const urbanPassTimeLocationIds = new Set<string>()
  for (const [k, entry] of mergedLocs.entries()) {
    const norm = normalizeOverlandLocation(entry.doc, k, entry.isMod)
    if (!norm) continue
    overlandLocationsById[norm.id] = norm
    if (norm.urbanPassTime) urbanPassTimeLocationIds.add(norm.id.toLowerCase())
  }
  const overlandLocationsList = Object.freeze(Object.values(overlandLocationsById))

  // 6. Overland random encounters + roll rules
  const rawEncBundle = isObj(bundles.overlandEncounters) ? bundles.overlandEncounters : {}
  const rr = isObj(rawEncBundle.rollRules) ? rawEncBundle.rollRules : {}
  const encounterRollRules: OverlandEncounterRollRules = Object.freeze({
    minSafeDistanceWorld: clampFloat(rr.minSafeDistanceWorld, 0, 5000, 45),
    minSafeHours: clampFloat(rr.minSafeHours, 0, 500, 4),
    baseChance: clampFloat(rr.baseChance, 0, 1, 0.14),
    distanceDivisor: clampFloat(rr.distanceDivisor, 50, 50000, 950),
    maxChance: clampFloat(rr.maxChance, 0.01, 1, 0.65),
    minEffectiveChance: clampFloat(rr.minEffectiveChance, 0, 1, 0.05),
    prowlingReductionPerRank: clampFloat(rr.prowlingReductionPerRank, 0, 0.5, 0.06),
    perceptionBaseline: clampInt(rr.perceptionBaseline, 1, 20, 8),
    perceptionReductionPerPoint: clampFloat(rr.perceptionReductionPerPoint, 0, 0.25, 0.025),
    maxStealthReduction: clampFloat(rr.maxStealthReduction, 0, 0.95, 0.42),
  })
  const rawEncMap = isObj(rawEncBundle.encounters) ? rawEncBundle.encounters : {}
  const mergedEncs = new Map<string, { doc: Record<string, unknown>; isMod: boolean }>()
  for (const [k, v] of Object.entries(rawEncMap)) {
    if (isObj(v)) mergedEncs.set(k, { doc: v, isMod: false })
  }
  if (sparse?.encounters) {
    for (const [k, patch] of sparse.encounters.entries()) {
      if (k === '_index') continue
      const applied = applySparseOverridePatch(mergedEncs.get(k)?.doc ?? null, patch)
      if (applied === null) mergedEncs.delete(k)
      else mergedEncs.set(k, { doc: applied, isMod: true })
    }
  }
  const encountersById: Record<string, ModdableOverlandEncounterRecord> = Object.create(null) as Record<
    string,
    ModdableOverlandEncounterRecord
  >
  for (const [k, entry] of mergedEncs.entries()) {
    const norm = normalizeOverlandEncounter(entry.doc, k, entry.isMod)
    if (norm) encountersById[norm.id] = norm
  }
  const encountersList = Object.freeze(
    Object.values(encountersById).sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id)),
  )

  return Object.freeze({
    versionEpoch,
    questXp,
    questsById: Object.freeze(questsById),
    questsList,
    followerMorality: Object.freeze(followerMorality),
    questTemplatesById: Object.freeze(questTemplatesById),
    questTemplatesList,
    terrainSpeedFactors,
    teleportWardedMapIds,
    urbanPassTimeLocationIds,
    overlandLocationsById: Object.freeze(overlandLocationsById),
    overlandLocationsList,
    encounterRollRules,
    encountersById: Object.freeze(encountersById),
    encountersList,
  })
}

interface GlobalModdableRulesHolder {
  __OPENARCANUM_MODDABLE_RULES_STATE__?: {
    epoch: number
    snapshot: ModdableRulesSnapshot | null
  }
}

function getModdableRulesHolder(): { epoch: number; snapshot: ModdableRulesSnapshot | null } {
  const g = globalThis as unknown as GlobalModdableRulesHolder
  if (!g.__OPENARCANUM_MODDABLE_RULES_STATE__) {
    g.__OPENARCANUM_MODDABLE_RULES_STATE__ = { epoch: 1, snapshot: null }
  }
  return g.__OPENARCANUM_MODDABLE_RULES_STATE__
}

export function getActiveModdableRules(): ModdableRulesSnapshot {
  const holder = getModdableRulesHolder()
  if (!holder.snapshot) {
    holder.snapshot = compileModdableRulesSnapshot(loadDefaultModdableRuleBundles(false), undefined, holder.epoch)
  }
  return holder.snapshot
}

export function setActiveModdableRules(
  bundles?: Partial<DefaultModdableRuleBundles>,
  sparse?: ModdableRulesSparseOverlays,
  forceReloadDisk = false,
): ModdableRulesSnapshot {
  const holder = getModdableRulesHolder()
  const base = loadDefaultModdableRuleBundles(forceReloadDisk)
  const mergedBundles: DefaultModdableRuleBundles = {
    ...base,
    questXp: bundles?.questXp ?? base.questXp,
    quests: bundles?.quests ?? base.quests,
    followerMorality: bundles?.followerMorality ?? base.followerMorality,
    randomQuestTemplates: bundles?.randomQuestTemplates ?? base.randomQuestTemplates,
    overlandLocations: bundles?.overlandLocations ?? base.overlandLocations,
    overlandEncounters: bundles?.overlandEncounters ?? base.overlandEncounters,
  }
  holder.epoch += 1
  holder.snapshot = compileModdableRulesSnapshot(mergedBundles, sparse, holder.epoch)
  return holder.snapshot
}

function isEncounterSuppressedByEquipment(
  enc: ModdableOverlandEncounterRecord,
  input: ModdableOverlandRollInput,
): boolean {
  if (input.wearingMolocheanAmulet) {
    if (enc.suppressedByItemToken === 'molochean' || enc.suppressedByEquippedPrototypes.includes(8179)) {
      return true
    }
  }
  if (input.equippedPrototypeIds && enc.suppressedByEquippedPrototypes.length > 0) {
    for (const proto of input.equippedPrototypeIds) {
      if (enc.suppressedByEquippedPrototypes.includes(proto)) return true
    }
  }
  if (enc.suppressedByItemToken && input.equippedItemLabels) {
    for (const label of input.equippedItemLabels) {
      if (label.toLowerCase().includes(enc.suppressedByItemToken)) return true
    }
  }
  return false
}

function pickWeightedEncounter(
  candidates: readonly ModdableOverlandEncounterRecord[],
  unitRoll: number,
): ModdableOverlandEncounterRecord {
  if (candidates.length === 1) return candidates[0]!
  let totalWeight = 0
  for (const c of candidates) totalWeight += Math.max(1, c.weight)
  const target = Math.max(0, Math.min(0.999999, unitRoll)) * totalWeight
  let acc = 0
  for (const c of candidates) {
    acc += Math.max(1, c.weight)
    if (target < acc) return c
  }
  return candidates[candidates.length - 1]!
}

/**
 * Evaluates an overland World Map encounter roll against the active externalized
 * `overland_encounters.json` + active mod `db-overrides/encounters/*.json` table.
 */
export function rollModdableOverlandEncounter(
  input: ModdableOverlandRollInput,
  rulesSnapshot: ModdableRulesSnapshot = getActiveModdableRules(),
): ModdableOverlandRollResult {
  const rr = rulesSnapshot.encounterRollRules
  const fallbackEnc =
    rulesSnapshot.encountersById.wolves ?? rulesSnapshot.encountersList[rulesSnapshot.encountersList.length - 1] ?? null

  if (input.totalDistanceWorld < rr.minSafeDistanceWorld || input.totalHours < rr.minSafeHours) {
    return {
      triggered: false,
      triggerFraction: null,
      encounterKind: fallbackEnc?.id ?? 'wolves',
      encounter: fallbackEnc,
      evadedByStealth: false,
      chance: 0,
      baseChance: 0,
      stealthReduction: 0,
    }
  }

  const heroLv = input.heroLevel ?? 5
  const eligible = rulesSnapshot.encountersList.filter(enc => {
    if (!enc.enabled) return false
    if (input.totalDistanceWorld < enc.minDistanceWorld) return false
    if (
      enc.maxDistanceWorld !== undefined &&
      enc.maxDistanceWorld !== null &&
      input.totalDistanceWorld > enc.maxDistanceWorld
    ) {
      return false
    }
    if (input.storyState < enc.storyStateMin || input.storyState > enc.storyStateMax) return false
    if (heroLv < enc.heroLevelMin || heroLv > enc.heroLevelMax) return false
    if (input.biome && !enc.biomes.includes(input.biome)) return false
    if (input.timeOfDay && enc.timeOfDay !== 'any' && enc.timeOfDay !== input.timeOfDay) return false
    if (enc.uniqueOnce && input.completedUniqueEncounterIds?.has(enc.id)) return false
    if (isEncounterSuppressedByEquipment(enc, input)) return false
    return true
  })

  if (eligible.length === 0) {
    return {
      triggered: false,
      triggerFraction: null,
      encounterKind: fallbackEnc?.id ?? 'wolves',
      encounter: fallbackEnc,
      evadedByStealth: false,
      chance: 0,
      baseChance: 0,
      stealthReduction: 0,
    }
  }

  const topPriority = eligible[0]!.priority
  const tierCandidates = eligible.filter(e => e.priority === topPriority)
  const roll = clampFloat(input.rngValue ?? Math.random(), 0, 0.999999, 0.5)
  const selRoll = clampFloat(input.selectionRngValue ?? (roll * 7.919) % 1, 0, 0.999999, 0.5)
  const chosen = pickWeightedEncounter(tierCandidates, selRoll)

  const maxTierBonus = Math.max(...tierCandidates.map(c => c.bonusRollChance))
  const baseChance = Math.min(
    rr.maxChance,
    rr.baseChance + input.totalDistanceWorld / rr.distanceDivisor + maxTierBonus,
  )
  const stealthReduction = Math.min(
    rr.maxStealthReduction,
    (input.prowlingRanks ?? 0) * rr.prowlingReductionPerRank +
      Math.max(0, (input.perception ?? rr.perceptionBaseline) - rr.perceptionBaseline) * rr.perceptionReductionPerPoint,
  )
  const effectiveChance = Math.max(rr.minEffectiveChance, baseChance - stealthReduction)

  if (roll >= effectiveChance) {
    return {
      triggered: false,
      triggerFraction: null,
      encounterKind: chosen.id,
      encounter: chosen,
      evadedByStealth: roll < baseChance && stealthReduction > 0,
      chance: Number(effectiveChance.toFixed(3)),
      baseChance: Number(baseChance.toFixed(3)),
      stealthReduction: Number(stealthReduction.toFixed(3)),
    }
  }

  const frac = Number((0.35 + (roll / Math.max(0.001, effectiveChance)) * 0.35).toFixed(2))
  return {
    triggered: true,
    triggerFraction: Math.max(0.32, Math.min(0.74, frac)),
    encounterKind: chosen.id,
    encounter: chosen,
    evadedByStealth: false,
    chance: Number(effectiveChance.toFixed(3)),
    baseChance: Number(baseChance.toFixed(3)),
    stealthReduction: Number(stealthReduction.toFixed(3)),
  }
}

/**
 * Deterministic stratified Monte Carlo preview (`trials` default 200) for WorldEd Studio
 * and AI-agent balance checks.
 */
export function simulateOverlandEncounterDistribution(
  input: Omit<ModdableOverlandRollInput, 'rngValue' | 'selectionRngValue'>,
  trials = 200,
  rulesSnapshot: ModdableRulesSnapshot = getActiveModdableRules(),
): OverlandEncounterSimulationSummary {
  const n = clampInt(trials, 10, 2000, 200)
  let triggeredCount = 0
  let evadedCount = 0
  let sampleEffectiveChance = 0
  const hitsByEnc = new Map<string, { title: string; hits: number }>()

  for (let i = 0; i < n; i++) {
    const rngValue = (i + 0.5) / n
    const selectionRngValue = (((i * 0.61803398875) % 1) + 1) % 1
    const res = rollModdableOverlandEncounter({ ...input, rngValue, selectionRngValue }, rulesSnapshot)
    sampleEffectiveChance = res.chance
    if (res.triggered && res.encounter) {
      triggeredCount += 1
      const prev = hitsByEnc.get(res.encounter.id)
      if (prev) prev.hits += 1
      else hitsByEnc.set(res.encounter.id, { title: res.encounter.title, hits: 1 })
    } else if (res.evadedByStealth) {
      evadedCount += 1
    }
  }

  const breakdown = [...hitsByEnc.entries()]
    .map(([encounterId, v]) => ({
      encounterId,
      title: v.title,
      hits: v.hits,
      sharePct: Number(((v.hits / Math.max(1, triggeredCount)) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.hits - a.hits || a.encounterId.localeCompare(b.encounterId))

  const safeCount = Math.max(0, n - triggeredCount)
  return Object.freeze({
    trials: n,
    triggerRatePct: Number(((triggeredCount / n) * 100).toFixed(1)),
    stealthEvadeRatePct: Number(((evadedCount / n) * 100).toFixed(1)),
    safeArrivalRatePct: Number(((safeCount / n) * 100).toFixed(1)),
    effectiveChancePct: Number((sampleEffectiveChance * 100).toFixed(1)),
    breakdown: Object.freeze(breakdown),
  })
}

function interpolateTemplateTokens(template: string, vars: Readonly<Record<string, string>>): string {
  return template.replace(/\{(target|region|gold|locationHint)\}/g, (_full, key: string) => vars[key] ?? _full)
}

function hashSeedToUnit(seed: number, salt: number): number {
  let x = (Math.trunc(seed) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0
  x ^= x >>> 16
  x = Math.imul(x, 0x85ebca6b) >>> 0
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35) >>> 0
  x ^= x >>> 16
  return (x >>> 0) / 0x100000000
}

/**
 * Rolls a concrete procedural quest instance from a `RandomQuestTemplateRecord`.
 */
export function rollProceduralQuestFromTemplate(options: {
  readonly templateId?: string
  readonly template?: RandomQuestTemplateRecord
  readonly heroLevel?: number
  readonly questId?: number
  readonly seed?: number
  readonly rulesSnapshot?: ModdableRulesSnapshot
}): RolledProceduralQuest | null {
  const rules = options.rulesSnapshot ?? getActiveModdableRules()
  const tpl =
    options.template ??
    (options.templateId ? rules.questTemplatesById[options.templateId] : rules.questTemplatesList[0])
  if (!tpl) return null

  const seed = options.seed ?? Date.now()
  const rRegion = hashSeedToUnit(seed, 1)
  const rTarget = hashSeedToUnit(seed, 2)
  const rGold = hashSeedToUnit(seed, 3)

  const region = tpl.regions[Math.min(tpl.regions.length - 1, Math.floor(rRegion * tpl.regions.length))] ?? 'Tarant'

  let totalWeight = 0
  for (const t of tpl.targetPool) totalWeight += Math.max(1, t.weight)
  let acc = 0
  let chosenTarget = tpl.targetPool[0]!
  const targetRoll = rTarget * totalWeight
  for (const t of tpl.targetPool) {
    acc += Math.max(1, t.weight)
    if (targetRoll < acc) {
      chosenTarget = t
      break
    }
  }

  const [gMin, gMax] = tpl.rewardGoldRange
  const goldReward = gMin + Math.round(rGold * Math.max(0, gMax - gMin))
  const heroLv = clampInt(options.heroLevel ?? 5, 1, 50, 5)
  const level = clampInt(heroLv + tpl.xpLevelOffset, 1, 50, heroLv)
  const xpReward = rules.questXp.xpByLevel[level] ?? 1000
  const questId = clampInt(options.questId ?? 90000 + (Math.abs(Math.trunc(seed)) % 9000), 1, 999999, 90001)

  const vars: Readonly<Record<string, string>> = {
    target: chosenTarget.label,
    region,
    gold: String(goldReward),
    locationHint: chosenTarget.locationHint,
  }

  return Object.freeze({
    questId,
    templateId: tpl.id,
    archetype: tpl.archetype,
    region,
    targetLabel: chosenTarget.label,
    targetPrototypeId: chosenTarget.prototypeId,
    locationHint: chosenTarget.locationHint,
    level,
    xpReward,
    goldReward,
    alignmentDelta: tpl.alignmentDelta,
    timeLimitHours: tpl.timeLimitHours,
    title: interpolateTemplateTokens(tpl.titleTemplate, vars),
    dumbTitle: interpolateTemplateTokens(tpl.dumbTitleTemplate, vars),
    description: interpolateTemplateTokens(tpl.journalTemplate, vars),
    dumbDescription: interpolateTemplateTokens(tpl.dumbJournalTemplate, vars),
    rumorText: interpolateTemplateTokens(tpl.rumorTemplate, vars),
  })
}
