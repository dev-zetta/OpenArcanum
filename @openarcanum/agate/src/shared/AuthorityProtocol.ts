// SPDX-License-Identifier: GPL-3.0-or-later
/** Exact local/multiplayer authority wire contract; content/checkpoint formats version separately. */
export const AUTHORITY_PROTOCOL_VERSION = 53 as const
export type AuthorityProtocolVersion = typeof AUTHORITY_PROTOCOL_VERSION

export type CombatModeKind = 'realtime' | 'turn-based' | 'fast-turn-based'
export type CalledShotZoneKind = 'none' | 'head' | 'arms' | 'legs'

export interface BetaActorSnapshot {
  readonly actorId: string
  readonly name: string
  readonly race: string
  readonly gender: string
  readonly portraitId: string
  /** Authoritative hero age in years. */
  readonly age: number
  readonly backgroundId: string | null
  readonly presetId: string | null
  /** True once the actor accepted a pregenerated or newly created hero. */
  readonly heroSelected: boolean
  readonly startingShopCompleted: boolean
  readonly level: number
  readonly experiencePoints: number
  readonly unspentPoints: number
  readonly gold: number
  readonly hitPoints: number
  readonly maxHitPoints: number
  readonly fatiguePoints: number
  readonly maxFatigue: number
  readonly alive: boolean
  readonly unconscious: boolean
  readonly aptitude: number
  readonly attributes: Readonly<Record<string, number>>
  readonly skills: Readonly<
    Record<string, { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }>
  >
  readonly autoLevelSchemeId: string | null
  readonly fatePoints: number
  readonly queuedFateAction: string | null
  readonly blessings: readonly string[]
  readonly curses: readonly string[]
  readonly reputations: readonly string[]
  readonly kills: number
  readonly healedInjuries: readonly string[]
  readonly knownSpells: readonly string[]
  readonly maintainedSpells: readonly {
    readonly instanceId?: string
    readonly spellId: string
    readonly targetId: string | null
    readonly fatiguePerTick: number
  }[]
  readonly identifiedItems: readonly string[]
  readonly disciplines: Readonly<Record<string, number>>
  readonly knownSchematics: readonly string[]
  readonly prowling: boolean
  readonly spottedTrapIds: readonly string[]
  readonly discoveredLocations: readonly string[]
  readonly rumors: readonly string[]
  readonly inventory: readonly {
    readonly id: string
    readonly name: string
    readonly category: string
    readonly quantity: number
    readonly condition: number
    readonly maxCondition: number
    readonly weight: number
    readonly baseValue: number
    readonly identified: boolean
  }[]
}

export interface BetaTurnBasedSnapshot {
  readonly mode: CombatModeKind
  readonly active: boolean
  readonly round: number
  readonly activeActorId: string | null
  readonly remainingAp: number
  readonly maxAp: number
  readonly turnOrder: readonly string[]
  readonly turnRemainingMs: number
}

export interface BetaWorldClockSnapshot {
  readonly year: number
  readonly month: number
  readonly day: number
  readonly hour: number
  readonly minute: number
  readonly ambientLight: number
  readonly shopsOpen: boolean
  readonly restPending: boolean
  readonly restReadyActorIds: readonly string[]
}

export interface BetaOverlandSnapshot {
  readonly currentLocationId: string
  readonly discoveredLocationIds: readonly string[]
  readonly availableLocations: readonly {
    readonly id: string
    readonly name: string
    readonly x: number
    readonly y: number
    readonly terrain: string
    readonly discovered: boolean
  }[]
}

export interface BetaCoopDialogueSnapshot {
  readonly npcId: string
  readonly speakerActorId: string
  readonly observerActorIds: readonly string[]
  readonly lowIntelligence: boolean
  readonly pendingVote: {
    readonly branchId: string
    readonly prompt: string
    readonly options: readonly string[]
    readonly votes: Readonly<Record<string, string>>
  } | null
}

export interface BetaVisibleTrapSnapshot {
  readonly id: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly kind: 'mechanical' | 'magickal'
  readonly disarmed: boolean
}

export interface BetaEpilogueSnapshot {
  readonly endingId: string
  readonly title: string
  readonly slides: readonly { readonly id: string; readonly heading: string; readonly text: string }[]
}

export interface BetaAudioCueEvent {
  readonly version: AuthorityProtocolVersion
  readonly category: 'music' | 'ambient' | 'sfx' | 'voice' | 'ui'
  readonly soundId: string
  readonly sourceTile?: readonly [number, number]
  readonly priority?: number
  readonly interruptVoice?: boolean
}

export interface BetaRemoteActorPresence {
  readonly actorId: string
  readonly playerId: string
  readonly displayName: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly hp: number
  readonly maxHp: number
  readonly prowling: boolean
  readonly inCombat: boolean
  readonly alive: boolean
  /** Authoritative hero portrait id of that party member, when known. */
  readonly portraitId?: string
}

export interface BetaFastTravelRouteSnapshot {
  readonly id: string
  readonly kind: 'train' | 'ship'
  readonly fromLocationId: string
  readonly toLocationId: string
  readonly label: string
  readonly fareGold: number
  readonly travelHours: number
}

export interface BetaOverlandEncounterSnapshot {
  readonly id: string
  readonly terrain: string
  readonly title: string
  readonly enemies: readonly {
    readonly id: string
    readonly name: string
    readonly hp: number
    readonly maxHp: number
  }[]
}

export interface BetaFastTravelSnapshot {
  readonly routes: readonly BetaFastTravelRouteSnapshot[]
  readonly activeEncounter: BetaOverlandEncounterSnapshot | null
}

export interface BetaNpcPresenceSnapshot {
  readonly id: string
  readonly name: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly hp: number
  readonly maxHp: number
  readonly alive: boolean
  readonly hostile: boolean
  readonly activity: string
  readonly lootableCorpseId: string | null
}

export interface BetaChatEnvelope {
  readonly version: AuthorityProtocolVersion
  readonly message: {
    readonly id: string
    readonly senderId: string
    readonly senderName: string
    readonly channel: 'party' | 'global' | 'system'
    readonly text: string
    readonly sentAtMs: number
    readonly revision?: number
  }
}

export interface BetaKickedEvent {
  readonly version: AuthorityProtocolVersion
  readonly reason: string
}

export interface BetaSnapshotPushEvent {
  readonly version: AuthorityProtocolVersion
  readonly actorId: string
  readonly snapshot: GameplaySnapshot
}

export interface BetaWorldTargetInfo {
  readonly id: string
  readonly name: string
  readonly kind: 'npc' | 'player' | 'container' | 'door' | 'corpse' | 'trap' | 'object'
  readonly hp?: number
  readonly maxHp?: number
  readonly locked?: boolean
  readonly hostile?: boolean
  readonly corpseId?: string | null
  readonly location?: readonly [number, number]
}

export interface BetaPlayerTradeOfferSnapshot {
  readonly actorId: string
  readonly actorName: string
  readonly gold: number
  readonly itemIds: readonly string[]
  readonly itemQuantities?: Readonly<Record<string, number>>
  readonly itemLabels: readonly string[]
  readonly totalWeight?: number
  readonly ready: boolean
}

export interface BetaPlayerTradeSnapshot {
  readonly tradeId: string
  readonly status: 'open' | 'completed' | 'cancelled'
  readonly initiator: BetaPlayerTradeOfferSnapshot
  readonly partner: BetaPlayerTradeOfferSnapshot
}

import type { ServerRulesPreset, ServerRulesetPolicy } from './ModernizationProfiles'
import type {
  ClockworkVendorRecord,
  CombatBubbleSnapshot,
  DmBroadcastSnapshot,
  DungeonInstanceResetRecord,
  RegionalPolarityRecord,
  TacticalGroundPing,
} from './network/PersistentWorldSystems'

export interface BetaMultiplayerHostRulesSnapshot {
  readonly gameType: 'cooperative' | 'free-for-all' | 'roleplay'
  readonly allowPlayerKilling: boolean
  readonly friendlyFireDamage: boolean
  readonly realtimeOnly: boolean
  readonly minLevel: number
  readonly maxLevel: number
  readonly maxPlayers: number
  readonly rulesPreset?: ServerRulesPreset
  readonly ruleset?: ServerRulesetPolicy
}

export interface FastTickActorEntry {
  readonly id: string
  readonly x: number
  readonly y: number
  /** Quantized path progress (0..65535 -> 0.0..655.35, or 0 when stationary). */
  readonly progressQ8: number
  readonly facing: number
  /** Bit 0: alive, Bit 1: moving, Bit 2: inCombat, Bit 3: prowling, Bit 4: isPlayer */
  readonly flags: number
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
}

export interface WorldFastTickEvent {
  readonly version: AuthorityProtocolVersion
  readonly mapId: string
  readonly mapEpoch: number
  readonly revision: number
  readonly serverTimeMs: number
  readonly entries: readonly FastTickActorEntry[]
}

export interface GameplaySnapshot {
  readonly actor: BetaActorSnapshot
  readonly combat: BetaTurnBasedSnapshot
  readonly worldClock: BetaWorldClockSnapshot
  readonly overland: BetaOverlandSnapshot
  readonly visibleTraps: readonly BetaVisibleTrapSnapshot[]
  readonly activeDialogue: BetaCoopDialogueSnapshot | null
  readonly activeTrade?: BetaPlayerTradeSnapshot | null
  readonly hostRules?: BetaMultiplayerHostRulesSnapshot
  readonly partyMemberIds?: readonly string[]
  readonly sharedQuests: readonly {
    readonly id: string
    readonly title: string
    readonly status: 'active' | 'completed' | 'failed'
    readonly rewardClaimed: boolean
  }[]
  readonly epilogue: BetaEpilogueSnapshot | null
  readonly partyActors?: readonly BetaRemoteActorPresence[]
  readonly fastTravel?: BetaFastTravelSnapshot
  readonly worldNpcs?: readonly BetaNpcPresenceSnapshot[]
  readonly combatBubbles?: readonly CombatBubbleSnapshot[]
  readonly tacticalPings?: readonly TacticalGroundPing[]
  readonly clockworkVendors?: readonly ClockworkVendorRecord[]
  readonly regionalPolarities?: readonly RegionalPolarityRecord[]
  readonly dungeonResets?: readonly DungeonInstanceResetRecord[]
  readonly dmBroadcast?: DmBroadcastSnapshot | null
  readonly dmShroudActive?: boolean
}
