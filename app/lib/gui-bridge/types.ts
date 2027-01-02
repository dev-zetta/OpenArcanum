// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumWindowId, GameplaySnapshot } from '@openarcanum/agate/browser'
import type { ItemRow } from '../../types/runtime'
import {
  creationRaceIndex,
  creationRaceLabel,
} from '../../../@openarcanum/agate/src/shared/character/CharacterCreation'

export type ExtendedWindowId = ArcanumWindowId | 'fate' | 'loot' | 'pause' | 'options' | 'written'
export type BottomDrumId = 'dialogPanel' | 'skillsPanel' | 'spellsPanel' | 'schematicsPanel'

export interface WrittenDocumentView {
  readonly title: string
  readonly kind: 'book' | 'note' | 'newspaper' | 'telegram'
  readonly pages: readonly string[]
}

export interface CustomMapNote {
  readonly id: string
  readonly mapId: string
  readonly areaName: string
  readonly tile: readonly [number, number]
  readonly title: string
  readonly text: string
  readonly createdAt: string
}

export interface WorldMapWaypoint {
  readonly w: number
  readonly s: number
  readonly label?: string
  readonly areaId?: number
}

export interface ActiveOverlandJourney {
  readonly id: string
  readonly originW: number
  readonly originS: number
  readonly originName: string
  readonly waypoints: readonly WorldMapWaypoint[]
  readonly destName: string
  readonly destAreaId: number | null
  currentW: number
  currentS: number
  waypointIndex: number
  totalDistanceWorld: number
  traveledDistanceWorld: number
  totalHours: number
  elapsedHours: number
  paused: boolean
  stoppedByUser: boolean
  triggerEncounterAtFraction: number | null
  encounterKind: OverlandEncounterKind
  trailHistory: Array<readonly [number, number]>
}

export type OverlandEncounterKind = 'molochean' | 'wolves' | 'orcs' | (string & {})

export interface ActiveOverlandEncounter {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly kind: OverlandEncounterKind
  readonly originAreaId: number
  readonly originName: string
  readonly destAreaId: number
  readonly destName: string
  readonly destTile: readonly [number, number]
  readonly midpointW: number
  readonly midpointS: number
  readonly travelHours: number
  readonly enemies: readonly string[]
  readonly lootDropLabel: string
  readonly lootPrototypeId: number
}

export interface SelectedHeroIdentity {
  readonly name: string
  readonly race: string
  readonly gender: string
  readonly age: number
  readonly portraitBase: string
  readonly backgroundId: string
  readonly customBigPortraitUrl?: string | null
  readonly customSmallPortraitUrl?: string | null
  readonly autoLevelSteps?: readonly string[]
  readonly applyBackgroundGold?: boolean
  readonly shopItemIds?: readonly string[]
  readonly chargenPointSteps?: ReadonlyArray<{
    readonly kind: 'attribute' | 'skill' | 'spell' | 'discipline'
    readonly id: string | number
  }>
}

export const DEFAULT_HERO_IDENTITY: SelectedHeroIdentity = Object.freeze({
  name: 'Living One',
  race: 'Human',
  gender: 'Male',
  age: 20,
  portraitBase: 'hum1',
  backgroundId: 'none',
})

/** GUI portrait ids are the retail `portrait/*.art` stems (hum1, ham1, huf1 ...). */
export function guiPortraitBase(portraitId: unknown, fallback = DEFAULT_HERO_IDENTITY.portraitBase): string {
  return typeof portraitId === 'string' && /^[a-z]{3}\d{1,2}$/.test(portraitId) ? portraitId : fallback
}

/** Renders hero identity strictly from the authoritative Beta actor snapshot,
 * falling back to the neutral defaults before a snapshot arrives. */
export function heroIdentityFromSnapshot(
  actor: GameplaySnapshot['actor'] | null | undefined,
): SelectedHeroIdentity {
  if (!actor) return DEFAULT_HERO_IDENTITY
  const race = creationRaceIndex(actor.race)
  const gender = typeof actor.gender === 'string' && actor.gender.toLowerCase() === 'female' ? 'Female' : 'Male'
  return Object.freeze({
    name: typeof actor.name === 'string' && actor.name ? actor.name : DEFAULT_HERO_IDENTITY.name,
    race: race === null ? DEFAULT_HERO_IDENTITY.race : creationRaceLabel(race),
    gender,
    age:
      typeof actor.age === 'number' && Number.isSafeInteger(actor.age) && actor.age > 0
        ? actor.age
        : DEFAULT_HERO_IDENTITY.age,
    portraitBase: guiPortraitBase(actor.portraitId),
    backgroundId: actor.backgroundId ?? 'none',
  })
}

export interface GuiBridgeCallbacks {
  readonly sendBetaCommand: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly sendChat: (channel: 'party' | 'global', text: string) => Promise<unknown>
  readonly saveSlot: (slot: string) => Promise<unknown>
  readonly loadSlot: (slot: string) => Promise<unknown>
  readonly deleteSlot: (slot: string) => Promise<unknown>
  readonly quitToMenu: () => Promise<unknown>
  readonly toggleTownmap: () => void
  readonly openModManager?: () => void
  readonly getSaveSlots: () => readonly { readonly slot: string; readonly savedAt: string }[]
}

export interface PaganGodAltarSpec {
  readonly key: string
  readonly altarLabel: string
  readonly blessingId: string
  readonly blessingName: string
  readonly uuids: readonly string[]
  readonly requiredOfferingLabel: string | null
  readonly prerequisiteGods: readonly string[]
  readonly supersedes: readonly string[]
  readonly gv1065Mask: number
  readonly attributeDeltas: Readonly<Record<string, number>>
  readonly skillDeltas: Readonly<Record<string, number>>
  readonly maxHpDelta?: number
  readonly maxFatigueDelta?: number
  readonly matchOffering?: (item: ItemRow) => boolean
}

export interface ResolvedItemVisual {
  readonly url: string | null
  readonly width: number
  readonly height: number
  readonly cols: number
  readonly rows: number
}

export interface SummonedConstructAlly {
  readonly id: string
  readonly name: string
  readonly kind: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid'
  readonly attackDamage: number
  readonly portraitSprite: string
  readonly spellInstanceId?: string
  readonly spellId?: number
  readonly returnItem?: ItemRow
  hp: number
  readonly maxHp: number
  order: 'follow' | 'wait'
}

export interface ActiveCharacterInjury {
  readonly id: string
  readonly label: string
  readonly penaltyText: string
  readonly statId: 'dexterity' | 'perception' | 'intelligence' | 'beauty' | 'speed'
  readonly penaltyAmount: number
}

export interface PlacedGridItem<T> {
  readonly item: T
  readonly visual: ResolvedItemVisual
  readonly col: number
  readonly row: number
}
