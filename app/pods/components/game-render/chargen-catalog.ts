// SPDX-License-Identifier: GPL-3.0-or-later
import {
  CHARACTER_BACKGROUNDS,
  isBackgroundEligible,
  startingGoldForBackground,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterBackgrounds'
import {
  creationGenderAllowed,
  creationRaceIndex,
  deriveCreatedStats,
  originalStartingAttributes,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import type { AttributeId } from '../../../../@openarcanum/agate/src/shared/character/NeutralStats'
import {
  createLiveArrayProxy,
  getActiveExtendedRules,
  type ModdableHeroPortrait,
  type ModdableHeroRace,
} from '@openarcanum/agate/moddable-rules'
import type { SelectedHeroIdentity } from '../../../lib/authoritative-gui-bridge'
import type { EquipmentSlot } from '../../../types/runtime'

export const EQUIPMENT_LABELS: Record<EquipmentSlot, string> = {
  helmet: 'Helmet',
  medallion: 'Medallion',
  torso: 'Torso',
  gauntlets: 'Gauntlets',
  boots: 'Boots',
  weapon: 'Weapon',
  shield: 'Shield',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
}

export const BASIC_TRAINING_LABELS = ['Untrained', 'Apprentice', 'Expert', 'Master'] as const

export function heroPreviewStats(race: string, gender: string, backgroundId = 'none') {
  const index = creationRaceIndex(race) ?? 0
  const sex: 0 | 1 = gender === 'Female' && creationGenderAllowed(index, 0) ? 0 : 1
  const base = originalStartingAttributes(index, sex)
  const bg = CHARACTER_BACKGROUNDS.find(b => b.id === backgroundId && isBackgroundEligible(b, index, sex)) ??
    CHARACTER_BACKGROUNDS[0] ?? {
      id: 'none',
      name: 'No Special Background',
      description: '',
      allowedRaces: null,
      allowedGenders: null,
      attributeDeltas: {},
      skillDeltas: {},
      startingGoldDelta: 0,
      aptitudeDelta: 0,
      reactionDelta: 0,
    }
  const a = { ...base }
  for (const [k, delta] of Object.entries(bg.attributeDeltas)) {
    if (typeof delta === 'number' && k in a) {
      const key = k as AttributeId
      a[key] = Math.max(1, Math.min(24, a[key] + delta))
    }
  }
  const d = deriveCreatedStats(a, 1)
  const baseApt = index === 1 ? -16 : index === 2 ? 15 : index === 3 ? 5 : 0
  const aptitude = Math.max(-100, Math.min(100, baseApt + bg.aptitudeDelta))
  const gold = startingGoldForBackground(bg)
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value))
  return {
    st: a.strength,
    cn: a.constitution,
    dx: a.dexterity,
    be: a.beauty,
    inStat: a.intelligence,
    wp: a.willpower,
    pe: a.perception,
    ch: a.charisma,
    carryWeight: d.carryWeight,
    dmgBonus: signed(d.damageBonus),
    acAdj: d.armorClassAdjustment,
    speed: d.speed,
    healRate: d.healRate,
    poisonRec: d.poisonRecovery,
    reactMod: signed(d.reactionModifier + bg.reactionDelta),
    gold,
    aptitude: signed(aptitude),
  }
}

export const HERO_RACES: readonly ModdableHeroRace[] = createLiveArrayProxy(
  () => getActiveExtendedRules().heroRacesList,
)

export const HERO_PORTRAITS: readonly ModdableHeroPortrait[] = createLiveArrayProxy(
  () => getActiveExtendedRules().heroPortraitsList,
)

export const PREGEN_HEROES: readonly (SelectedHeroIdentity & {
  readonly title: string
  readonly bio: string
})[] = createLiveArrayProxy(
  () =>
    getActiveExtendedRules().pregenHeroesList as unknown as readonly (SelectedHeroIdentity & {
      readonly title: string
      readonly bio: string
    })[],
)
