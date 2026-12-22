// SPDX-License-Identifier: GPL-3.0-or-later
import {
  creationGenderAllowed,
  creationRaceIndex,
  deriveCreatedStats,
  originalStartingAttributes,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import {
  CHARACTER_BACKGROUNDS,
  isBackgroundEligible,
  startingGoldForBackground,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterBackgrounds'
import type { AttributeId } from '../../../../@openarcanum/agate/src/shared/character/NeutralStats'
import type { EquipmentSlot } from '../../../types/runtime'
import type { SelectedHeroIdentity } from '../../../lib/authoritative-gui-bridge'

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
  const bg =
    CHARACTER_BACKGROUNDS.find(b => b.id === backgroundId && isBackgroundEligible(b, index, sex)) ??
    CHARACTER_BACKGROUNDS[0]!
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

export const HERO_RACES = [
  {
    id: 'Human',
    icon: 'asset://gui/sprites/racehumanicon.png',
    age: 20,
    st: 8,
    cn: 8,
    dx: 8,
    be: 8,
    inStat: 8,
    wp: 8,
    pe: 8,
    ch: 8,
    desc: 'Humans have no special modifiers to their stats and abilities. Humans are the most populous and distributed race by far, having numerous cities and kingdoms throughout the world. They are not inherently predisposed towards magick or technology, but they are the front-runners in the latest technological race.',
  },
  {
    id: 'Dwarf',
    icon: 'asset://gui/sprites/racedwarficon.png',
    age: 100,
    st: 9,
    cn: 9,
    dx: 7,
    be: 8,
    inStat: 8,
    wp: 8,
    pe: 8,
    ch: 7,
    desc: 'Dwarves gain +1 Strength and +1 Constitution, along with a natural bonus to all technological disciplines, though they suffer -1 Dexterity, -1 Charisma, and double fatigue costs when casting magickal spells.',
  },
  {
    id: 'Elf',
    icon: 'asset://gui/sprites/raceelficon.png',
    age: 200,
    st: 7,
    cn: 6,
    dx: 9,
    be: 9,
    inStat: 8,
    wp: 9,
    pe: 8,
    ch: 8,
    desc: 'Elves are graceful and attuned to ancient magick (+1 DX, +1 BE, +1 WP, +15% Magickal Aptitude), though lighter of frame (-1 ST, -2 CN) and less adept with steam-age machinery.',
  },
  {
    id: 'Half-Elf',
    icon: 'asset://gui/sprites/racehelficon.png',
    age: 35,
    st: 8,
    cn: 7,
    dx: 9,
    be: 9,
    inStat: 8,
    wp: 8,
    pe: 8,
    ch: 8,
    desc: 'Half-Elves inherit elven agility and beauty (+1 DX, +1 BE, +5% Magickal Aptitude) with only a slight penalty to Constitution (-1 CN).',
  },
  {
    id: 'Gnome',
    icon: 'asset://gui/sprites/racegnomeicon.png',
    age: 90,
    st: 8,
    cn: 6,
    dx: 8,
    be: 8,
    inStat: 8,
    wp: 10,
    pe: 8,
    ch: 8,
    desc: 'Gnomes possess keen willpower (+2 WP) and sharp mercantile instincts (+2 Haggle), offset by a smaller stature (-2 CN).',
  },
  {
    id: 'Halfling',
    icon: 'asset://gui/sprites/racehalflingicon.png',
    age: 50,
    st: 5,
    cn: 8,
    dx: 10,
    be: 8,
    inStat: 8,
    wp: 8,
    pe: 8,
    ch: 8,
    desc: 'Halflings are nimble (+2 DX) and naturally gifted in stealth and evasion (+2 Prowling, +1 Dodge, +5% Critical Hit chance), though considerably less strong (-3 ST).',
  },
  {
    id: 'Half-Orc',
    icon: 'asset://gui/sprites/racehorcicon.png',
    age: 15,
    st: 9,
    cn: 9,
    dx: 8,
    be: 6,
    inStat: 8,
    wp: 8,
    pe: 8,
    ch: 6,
    desc: 'Half-Orcs are formidable warriors (+1 ST, +1 CN, +2 Melee, +2 Dodge), but face prejudice in polite society (-2 BE, -2 CH).',
  },
  {
    id: 'Half-Ogre',
    icon: 'asset://gui/sprites/racehogreicon.png',
    age: 20,
    st: 12,
    cn: 8,
    dx: 8,
    be: 7,
    inStat: 4,
    wp: 8,
    pe: 8,
    ch: 8,
    desc: 'Half-Ogres tower over other folk with immense physical might (+4 ST), tempered by slower book-learning (-4 IN, -1 BE).',
  },
] as const

export const HERO_PORTRAITS = [
  {
    id: 'hum1',
    label: 'Human M 1',
    races: ['Human', 'Half-Elf'],
    gender: 'Male',
    url: 'asset://gui/portraits/hum1.png',
  },
  {
    id: 'hum2',
    label: 'Human M 2',
    races: ['Human', 'Half-Elf'],
    gender: 'Male',
    url: 'asset://gui/portraits/hum2.png',
  },
  {
    id: 'huf1',
    label: 'Human F 1',
    races: ['Human', 'Half-Elf', 'Half-Orc'],
    gender: 'Female',
    url: 'asset://gui/portraits/huf1.png',
  },
  {
    id: 'elf1',
    label: 'Elf F 1',
    races: ['Elf', 'Half-Elf'],
    gender: 'Female',
    url: 'asset://gui/portraits/elf1.png',
  },
  { id: 'elm1', label: 'Elf M 1', races: ['Elf', 'Half-Elf'], gender: 'Male', url: 'asset://gui/portraits/elm1.png' },
  { id: 'dwm1', label: 'Dwarf M 1', races: ['Dwarf'], gender: 'Male', url: 'asset://gui/portraits/dwm1.png' },
  { id: 'gnm1', label: 'Gnome M 1', races: ['Gnome'], gender: 'Male', url: 'asset://gui/portraits/gnm1.png' },
  { id: 'ham1', label: 'Halfling M 1', races: ['Halfling'], gender: 'Male', url: 'asset://gui/portraits/ham1.png' },
  { id: 'hom1', label: 'Half-Orc M 1', races: ['Half-Orc'], gender: 'Male', url: 'asset://gui/portraits/hom1.png' },
  { id: 'hgm1', label: 'Half-Ogre M 1', races: ['Half-Ogre'], gender: 'Male', url: 'asset://gui/portraits/hgm1.png' },
] as const

export const PREGEN_HEROES: readonly (SelectedHeroIdentity & {
  readonly title: string
  readonly bio: string
})[] = [
  {
    name: 'Merwin Tumblebrook',
    race: 'Halfling',
    gender: 'Male',
    age: 50,
    portraitBase: 'ham1',
    backgroundId: 'none',
    title: 'Merwin Tumblebrook',
    bio: 'Merwin Tumblebrook was raised in a small halfling town, where he showed a proficiency in various technological disciplines, but was also prone to random acts of theft and pilfery. Although not an evil child, his dresser was often full of the ill-gotten possessions of his friends and neighbors.\n\nMerwin has boarded the IFS Zephyr en route to Tarant, where he is enrolled in the spring semester at the Westrel Military Academy for Promising Young Men. Needless to say, he is less than exuberant over the whole affair.',
  },
  {
    name: 'Clarissa Shalmo',
    race: 'Human',
    gender: 'Female',
    age: 26,
    portraitBase: 'huf1',
    backgroundId: 'none',
    title: 'Arcane Scholar',
    bio: 'Born to a prestigious Tarantian family of mages, Clarissa Shalmo excelled in Conveyance and Force magick from an early age. Disillusioned by the rigid politics of the Magickal Guilds, she set out to study ancient Elven ruins across Arcanum.\n\nShe booked passage aboard the IFS Zephyr hoping to meet fellow scholars in Tarant before journeying north toward the Glimmering Forest.',
  },
  {
    name: 'Garret Ironhand',
    race: 'Dwarf',
    gender: 'Male',
    age: 78,
    portraitBase: 'dwm1',
    backgroundId: 'none',
    title: 'Master Gunsmith',
    bio: 'A veteran engineer from the Wheel Clan, Garret Ironhand dedicated decades to perfecting repeating firearms and steam-forged armor. Distrustful of magick and its unpredictable distortions, he relies exclusively on precision steel and black powder.\n\nHe boarded the IFS Zephyr to deliver a prototype schematics folio to the Industrial Council in Tarant.',
  },
  {
    name: 'Stennar',
    race: 'Half-Orc',
    gender: 'Male',
    age: 24,
    portraitBase: 'hom1',
    backgroundId: 'none',
    title: 'Pit Brawler',
    bio: 'Raised in the rough boilermaker slums of Tarant, Stennar learned early that strength and grit settle arguments faster than polite words. Though often met with suspicion by high society, he values loyalty above coin.\n\nAfter a short stint as a caravan guard in Caladon, he boarded the IFS Zephyr looking for honest mercenary work.',
  },
]
