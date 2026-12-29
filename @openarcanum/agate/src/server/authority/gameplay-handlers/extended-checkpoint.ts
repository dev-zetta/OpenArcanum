// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Extended campaign state types & checkpoint serialization helpers
 * extracted from GameplayRuntime.ts.
 */

import type { FollowerGambitPresetId } from '../../../shared/combat/EnhancedGameplayRules'
import type {
  ClockworkVendorListing,
  ClockworkVendorRecord,
  DungeonInstanceResetRecord,
  RegionalPolarityRecord,
} from '../../../shared/network/PersistentWorldSystems'

export type WeatherKind = 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'

export interface TownBountyRecord {
  town: string
  bountyGold: number
  crimes: string[]
  guardsHostile: boolean
  witnessCount: number
}

export interface PaganBlessingRecord {
  activeGod: string
  circle: 'good' | 'evil' | 'neutral' | 'all-father'
  completedAltars: string[]
}

export interface RecordedRumorEntry {
  id: string
  town: string
  text: string
  unlockedLocation?: string
}

export interface HexedItemRecord {
  itemName: string
  slot: string
  alignmentPenalty: number
  cursed: boolean
}

export interface DeployedTrapRecord {
  trapId: string
  trapName: string
  mapId: string
  tile: readonly [number, number]
  damage: number
  immobilizeRounds: number
  armed: boolean
  ownerActorId?: string
  consumedFromInventory?: boolean
}

export interface EquipmentConditionRecord {
  itemName: string
  condition: number
  maxCondition: number
  broken: boolean
  unbreakable: boolean
}

export interface FollowerProgressionRecord {
  name: string
  scheme: string
  level: number
  xp: number
  maxHp: number
  upgrades: string[]
  gambitPreset?: FollowerGambitPresetId
}

export interface ArcaneStaffChargeRecord {
  itemName: string
  charges: number
  maxCharges: number
}

export interface ActiveMaintainedSlotRecord {
  spellName: string
  upkeepPerTick: number
}

export interface TarantianHeadlineRecord {
  id: string
  issue: number
  title: string
  body: string
  reputation?: string
  publishedDay: number
}

export interface EarnedReputationRecord {
  id: string
  title: string
  description: string
  alignmentDelta: number
  reactionDelta: number
}

export interface BlessingOrCurseRecord {
  id: string
  kind: 'blessing' | 'curse'
  effectId: string
  label: string
  logText: string
  active: boolean
}

export interface ReadDocumentRecord {
  id: string
  kind: 'book' | 'note' | 'telegram'
  title: string
  readCount: number
  unlockedLocation?: string
}

export interface SummonedAllyRecord {
  id: string
  name: string
  kind: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid'
  hp: number
  maxHp: number
  attackDamage: number
  upkeepFatigue: number
  order: 'attack' | 'guard' | 'follow' | 'wait'
  active: boolean
  ownerActorId?: string
  consumedFromInventory?: boolean
}

export interface CompanionAiStateRecord {
  name: string
  aptitude: number
  role: 'healer' | 'melee' | 'ranged' | 'mage'
  autoHealEnabled: boolean
  salvesRemaining: number
  manaFatigue: number
  resurrectCount: number
  healsPerformed: number
  attacksPerformed: number
  gambitPreset?: FollowerGambitPresetId
}

export interface FactionStandingRecord {
  factionId: string
  factionName: string
  standing: number
  hostile: boolean
  shopBanned: boolean
  shopPriceMultiplier: number
}

export interface BetaExtendedCampaignCheckpoint {
  readonly weather?: WeatherKind
  readonly townBounties?: readonly [string, TownBountyRecord][]
  readonly paganBlessings?: readonly [string, PaganBlessingRecord][]
  readonly recordedRumors?: readonly [string, RecordedRumorEntry[]][]
  readonly hexedItems?: readonly [string, HexedItemRecord][]
  readonly deployedTraps?: readonly [string, DeployedTrapRecord][]
  readonly equipmentCondition?: readonly [string, EquipmentConditionRecord][]
  readonly followerProgression?: readonly [string, FollowerProgressionRecord][]
  readonly arcaneStaffCharges?: readonly [string, ArcaneStaffChargeRecord][]
  readonly activeMaintainedSlots?: readonly [string, ActiveMaintainedSlotRecord[]][]
  readonly tarantianHeadlines?: readonly TarantianHeadlineRecord[]
  readonly earnedReputations?: readonly [string, EarnedReputationRecord[]][]
  readonly blessingsAndCurses?: readonly [string, BlessingOrCurseRecord[]][]
  readonly readDocuments?: readonly [string, ReadDocumentRecord[]][]
  readonly masteredColleges?: readonly [string, string[]][]
  readonly summonedAllies?: readonly [string, SummonedAllyRecord[]][]
  readonly companionAiStates?: readonly [string, CompanionAiStateRecord[]][]
  readonly factionStandings?: readonly [string, FactionStandingRecord[]][]
  readonly clockworkVendors?: readonly [string, ClockworkVendorRecord][]
  readonly regionalPolarities?: readonly [string, RegionalPolarityRecord][]
  readonly dungeonResets?: readonly [string, DungeonInstanceResetRecord][]
}

export interface BetaExtendedRuntimeMaps {
  weather: WeatherKind
  readonly townBounties: Map<string, TownBountyRecord>
  readonly paganBlessings: Map<string, PaganBlessingRecord>
  readonly recordedRumors: Map<string, RecordedRumorEntry[]>
  readonly hexedItems: Map<string, HexedItemRecord>
  readonly deployedTraps: Map<string, DeployedTrapRecord>
  readonly equipmentCondition: Map<string, EquipmentConditionRecord>
  readonly followerProgression: Map<string, FollowerProgressionRecord>
  readonly arcaneStaffCharges: Map<string, ArcaneStaffChargeRecord>
  readonly activeMaintainedSlots: Map<string, ActiveMaintainedSlotRecord[]>
  readonly tarantianHeadlines: TarantianHeadlineRecord[]
  readonly earnedReputations: Map<string, EarnedReputationRecord[]>
  readonly blessingsAndCurses: Map<string, BlessingOrCurseRecord[]>
  readonly readDocuments: Map<string, ReadDocumentRecord[]>
  readonly masteredColleges: Map<string, string[]>
  readonly summonedAllies: Map<string, SummonedAllyRecord[]>
  readonly companionAiStates: Map<string, CompanionAiStateRecord[]>
  readonly factionStandings: Map<string, FactionStandingRecord[]>
  readonly clockworkVendors: Map<string, ClockworkVendorRecord>
  readonly regionalPolarities: Map<string, RegionalPolarityRecord>
  readonly dungeonResets: Map<string, DungeonInstanceResetRecord>
}

export function exportExtendedCampaignCheckpoint(maps: BetaExtendedRuntimeMaps): BetaExtendedCampaignCheckpoint {
  return {
    weather: maps.weather,
    townBounties: [...maps.townBounties.entries()].map(([k, v]) => [k, { ...v, crimes: [...v.crimes] }]),
    paganBlessings: [...maps.paganBlessings.entries()].map(([k, v]) => [k, { ...v, completedAltars: [...v.completedAltars] }]),
    recordedRumors: [...maps.recordedRumors.entries()].map(([k, v]) => [k, v.map(r => ({ ...r }))]),
    hexedItems: [...maps.hexedItems.entries()].map(([k, v]) => [k, { ...v }]),
    deployedTraps: [...maps.deployedTraps.entries()].map(([k, v]) => [k, { ...v, tile: [v.tile[0], v.tile[1]] as const }]),
    equipmentCondition: [...maps.equipmentCondition.entries()].map(([k, v]) => [k, { ...v }]),
    followerProgression: [...maps.followerProgression.entries()].map(([k, v]) => [k, { ...v, upgrades: [...v.upgrades] }]),
    arcaneStaffCharges: [...maps.arcaneStaffCharges.entries()].map(([k, v]) => [k, { ...v }]),
    activeMaintainedSlots: [...maps.activeMaintainedSlots.entries()].map(([k, v]) => [k, v.map(s => ({ ...s }))]),
    tarantianHeadlines: maps.tarantianHeadlines.map(h => ({ ...h })),
    earnedReputations: [...maps.earnedReputations.entries()].map(([k, v]) => [k, v.map(r => ({ ...r }))]),
    blessingsAndCurses: [...maps.blessingsAndCurses.entries()].map(([k, v]) => [k, v.map(b => ({ ...b }))]),
    readDocuments: [...maps.readDocuments.entries()].map(([k, v]) => [k, v.map(d => ({ ...d }))]),
    masteredColleges: [...maps.masteredColleges.entries()].map(([k, v]) => [k, [...v]]),
    summonedAllies: [...maps.summonedAllies.entries()].map(([k, v]) => [k, v.map(a => ({ ...a }))]),
    companionAiStates: [...maps.companionAiStates.entries()].map(([k, v]) => [k, v.map(c => ({ ...c }))]),
    factionStandings: [...maps.factionStandings.entries()].map(([k, v]) => [k, v.map(f => ({ ...f }))]),
    clockworkVendors: [...maps.clockworkVendors.entries()].map(([k, v]) => [
      k,
      { ...v, tile: [v.tile[0], v.tile[1]] as const, listings: v.listings.map(l => ({ ...l })) },
    ]),
    regionalPolarities: [...maps.regionalPolarities.entries()].map(([k, v]) => [k, { ...v }]),
    dungeonResets: [...maps.dungeonResets.entries()].map(([k, v]) => [k, { ...v }]),
  }
}

export function importExtendedCampaignCheckpoint(
  maps: BetaExtendedRuntimeMaps,
  ext: BetaExtendedCampaignCheckpoint | undefined,
): WeatherKind {
  let nextWeather = maps.weather
  if (!ext || typeof ext !== 'object') return nextWeather
  if (ext.weather === 'clear' || ext.weather === 'overcast' || ext.weather === 'rain' || ext.weather === 'storm' || ext.weather === 'fog') {
    nextWeather = ext.weather
  }
  if (Array.isArray(ext.townBounties)) {
    maps.townBounties.clear()
    for (const [k, v] of ext.townBounties) maps.townBounties.set(k, { ...v, crimes: [...v.crimes] })
  }
  if (Array.isArray(ext.paganBlessings)) {
    maps.paganBlessings.clear()
    for (const [k, v] of ext.paganBlessings) maps.paganBlessings.set(k, { ...v, completedAltars: [...v.completedAltars] })
  }
  if (Array.isArray(ext.recordedRumors)) {
    maps.recordedRumors.clear()
    for (const [k, v] of ext.recordedRumors) maps.recordedRumors.set(k, v.map((r: RecordedRumorEntry) => ({ ...r })))
  }
  if (Array.isArray(ext.hexedItems)) {
    maps.hexedItems.clear()
    for (const [k, v] of ext.hexedItems) maps.hexedItems.set(k, { ...v })
  }
  if (Array.isArray(ext.deployedTraps)) {
    maps.deployedTraps.clear()
    for (const [k, v] of ext.deployedTraps) maps.deployedTraps.set(k, { ...v, tile: [v.tile[0], v.tile[1]] as const })
  }
  if (Array.isArray(ext.equipmentCondition)) {
    maps.equipmentCondition.clear()
    for (const [k, v] of ext.equipmentCondition) maps.equipmentCondition.set(k, { ...v })
  }
  if (Array.isArray(ext.followerProgression)) {
    maps.followerProgression.clear()
    for (const [k, v] of ext.followerProgression) maps.followerProgression.set(k, { ...v, upgrades: [...v.upgrades] })
  }
  if (Array.isArray(ext.arcaneStaffCharges)) {
    maps.arcaneStaffCharges.clear()
    for (const [k, v] of ext.arcaneStaffCharges) maps.arcaneStaffCharges.set(k, { ...v })
  }
  if (Array.isArray(ext.activeMaintainedSlots)) {
    maps.activeMaintainedSlots.clear()
    for (const [k, v] of ext.activeMaintainedSlots) maps.activeMaintainedSlots.set(k, v.map((s: ActiveMaintainedSlotRecord) => ({ ...s })))
  }
  if (Array.isArray(ext.tarantianHeadlines) && ext.tarantianHeadlines.length > 0) {
    maps.tarantianHeadlines.length = 0
    for (const h of ext.tarantianHeadlines) maps.tarantianHeadlines.push({ ...h })
  }
  if (Array.isArray(ext.earnedReputations)) {
    maps.earnedReputations.clear()
    for (const [k, v] of ext.earnedReputations)
      maps.earnedReputations.set(k, v.map((r: EarnedReputationRecord) => ({ ...r })))
  }
  if (Array.isArray(ext.blessingsAndCurses)) {
    maps.blessingsAndCurses.clear()
    for (const [k, v] of ext.blessingsAndCurses)
      maps.blessingsAndCurses.set(k, v.map((b: BlessingOrCurseRecord) => ({ ...b })))
  }
  if (Array.isArray(ext.readDocuments)) {
    maps.readDocuments.clear()
    for (const [k, v] of ext.readDocuments)
      maps.readDocuments.set(k, v.map((d: ReadDocumentRecord) => ({ ...d })))
  }
  if (Array.isArray(ext.masteredColleges)) {
    maps.masteredColleges.clear()
    for (const [k, v] of ext.masteredColleges) maps.masteredColleges.set(k, [...v])
  }
  if (Array.isArray(ext.summonedAllies)) {
    maps.summonedAllies.clear()
    for (const [k, v] of ext.summonedAllies)
      maps.summonedAllies.set(k, v.map((a: SummonedAllyRecord) => ({ ...a })))
  }
  if (Array.isArray(ext.companionAiStates)) {
    maps.companionAiStates.clear()
    for (const [k, v] of ext.companionAiStates)
      maps.companionAiStates.set(k, v.map((c: CompanionAiStateRecord) => ({ ...c })))
  }
  if (Array.isArray(ext.factionStandings)) {
    maps.factionStandings.clear()
    for (const [k, v] of ext.factionStandings)
      maps.factionStandings.set(k, v.map((f: FactionStandingRecord) => ({ ...f })))
  }
  if (Array.isArray(ext.clockworkVendors)) {
    maps.clockworkVendors.clear()
    for (const [k, v] of ext.clockworkVendors) {
      maps.clockworkVendors.set(k, {
        ...v,
        tile: [v.tile[0], v.tile[1]] as const,
        listings: v.listings.map((l: ClockworkVendorListing) => ({ ...l })),
      })
    }
  }
  if (Array.isArray(ext.regionalPolarities)) {
    maps.regionalPolarities.clear()
    for (const [k, v] of ext.regionalPolarities) maps.regionalPolarities.set(k, { ...v })
  }
  if (Array.isArray(ext.dungeonResets)) {
    maps.dungeonResets.clear()
    for (const [k, v] of ext.dungeonResets) maps.dungeonResets.set(k, { ...v })
  }
  return nextWeather
}
