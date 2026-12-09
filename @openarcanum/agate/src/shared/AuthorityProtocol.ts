// SPDX-License-Identifier: GPL-3.0-or-later
/** Exact local/multiplayer authority wire contract; content/checkpoint formats version separately. */
export const AUTHORITY_PROTOCOL_VERSION = 51 as const
export type AuthorityProtocolVersion = typeof AUTHORITY_PROTOCOL_VERSION

export type CombatModeKind = 'realtime' | 'turn-based' | 'fast-turn-based'
export type CalledShotZoneKind = 'none' | 'head' | 'arms' | 'legs'

export interface BetaActorSnapshot {
  readonly actorId: string
  readonly name: string
  readonly race: string
  readonly gender: string
  readonly portraitId: string
  readonly backgroundId: string | null
  readonly presetId: string | null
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
  readonly skills: Readonly<Record<string, { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }>>
  readonly autoLevelSchemeId: string | null
  readonly fatePoints: number
  readonly queuedFateAction: string | null
  readonly blessings: readonly string[]
  readonly curses: readonly string[]
  readonly reputations: readonly string[]
  readonly kills: number
  readonly healedInjuries: readonly string[]
  readonly knownSpells: readonly string[]
  readonly maintainedSpells: readonly { readonly spellId: string; readonly targetId: string | null; readonly fatiguePerTick: number }[]
  readonly identifiedItems: readonly string[]
  readonly disciplines: Readonly<Record<string, number>>
  readonly knownSchematics: readonly string[]
  readonly prowling: boolean
  readonly spottedTrapIds: readonly string[]
  readonly discoveredLocations: readonly string[]
  readonly rumors: readonly string[]
  readonly inventory: readonly { readonly id: string; readonly name: string; readonly category: string; readonly quantity: number; readonly condition: number; readonly maxCondition: number; readonly weight: number; readonly baseValue: number; readonly identified: boolean }[]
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
  readonly availableLocations: readonly { readonly id: string; readonly name: string; readonly x: number; readonly y: number; readonly terrain: string; readonly discovered: boolean }[]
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

export interface BetaGameplaySnapshot {
  readonly actor: BetaActorSnapshot
  readonly combat: BetaTurnBasedSnapshot
  readonly worldClock: BetaWorldClockSnapshot
  readonly overland: BetaOverlandSnapshot
  readonly visibleTraps: readonly BetaVisibleTrapSnapshot[]
  readonly activeDialogue: BetaCoopDialogueSnapshot | null
  readonly sharedQuests: readonly { readonly id: string; readonly title: string; readonly status: 'active' | 'completed' | 'failed'; readonly rewardClaimed: boolean }[]
  readonly epilogue: BetaEpilogueSnapshot | null
}
