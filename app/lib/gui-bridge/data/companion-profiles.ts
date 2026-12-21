// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Companion profile catalog extracted from AuthoritativeGuiBridge.
 */
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'

export function resolveCompanionProfile(companionName: string): {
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
  readonly starterEquipped: readonly { readonly slot: EquipmentSlot; readonly item: ItemRow }[]
  readonly starterPack: readonly ItemRow[]
} {
  const n = companionName.trim()
  const low = n.toLowerCase()
  if (low.includes('virgil')) {
    return {
      name: 'Virgil',
      race: 'Human',
      gender: 'Male',
      age: 25,
      portraitFallback: 'npcvirg',
      baseLevel: 1,
      aptitude: 18,
      schemeTitle: 'White Necromancer & Healer',
      attributes: {
        strength: 9,
        constitution: 9,
        dexterity: 10,
        beauty: 10,
        intelligence: 9,
        willpower: 12,
        perception: 9,
        charisma: 10,
      },
      skills: {
        melee: { ranks: 1, training: 'apprentice' },
        dodge: { ranks: 1, training: 'none' },
        heal: { ranks: 1, training: 'apprentice' },
        'pick-locks': { ranks: 1, training: 'none' },
      },
      knownSpellNames: ['Minor Healing', 'Halt Poison', 'Major Healing', 'Resurrect'],
      disciplines: {},
      starterEquipped: [
        {
          slot: 'weapon',
          item: { id: 'comp-virgil-staff', label: 'Walking Staff', quantity: 1, type: 'Weapon', prototypeId: 6008 },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-virgil-robes',
            label: "Panarii Acolyte's Robes",
            quantity: 1,
            type: 'Armor',
            prototypeId: 8001,
          },
        },
      ],
      starterPack: [
        { id: 'comp-virgil-lockpicks', label: 'Crude Lockpicks', quantity: 1, type: 'Generic', prototypeId: 12004 },
      ],
    }
  }
  if (low.includes('sogg')) {
    return {
      name: 'Sogg Mead Mug',
      race: 'Half-Ogre',
      gender: 'Male',
      age: 31,
      portraitFallback: 'npcsogg',
      baseLevel: 2,
      aptitude: 0,
      schemeTitle: 'Melee Bodyguard',
      attributes: {
        strength: 15,
        constitution: 12,
        dexterity: 9,
        beauty: 6,
        intelligence: 5,
        willpower: 8,
        perception: 8,
        charisma: 7,
      },
      skills: {
        melee: { ranks: 2, training: 'apprentice' },
        dodge: { ranks: 2, training: 'apprentice' },
      },
      knownSpellNames: [],
      disciplines: {},
      starterEquipped: [
        {
          slot: 'weapon',
          item: { id: 'comp-sogg-sword', label: 'Heavy Broadsword', quantity: 1, type: 'Weapon', prototypeId: 6011 },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-sogg-leather',
            label: 'Stout Leather Armor',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8005,
          },
        },
      ],
      starterPack: [{ id: 'comp-sogg-wine', label: 'Dwarven Ale', quantity: 1, type: 'Food', prototypeId: 10040 }],
    }
  }
  if (low.includes('magnus')) {
    return {
      name: 'Magnus',
      race: 'Dwarf',
      gender: 'Male',
      age: 112,
      portraitFallback: 'npcmag',
      baseLevel: 8,
      aptitude: -38,
      schemeTitle: 'Dwarven Smith & Mechanician',
      attributes: {
        strength: 11,
        constitution: 12,
        dexterity: 10,
        beauty: 8,
        intelligence: 12,
        willpower: 10,
        perception: 10,
        charisma: 8,
      },
      skills: {
        melee: { ranks: 3, training: 'expert' },
        dodge: { ranks: 2, training: 'apprentice' },
        repair: { ranks: 2, training: 'apprentice' },
      },
      knownSpellNames: [],
      disciplines: { mechanical: 3, smithy: 3 },
      starterEquipped: [
        {
          slot: 'weapon',
          item: { id: 'comp-magnus-axe', label: 'Dwarven War Axe', quantity: 1, type: 'Weapon', prototypeId: 6011 },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-magnus-chain',
            label: 'Dwarven Clan Chainmail',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8005,
          },
        },
        {
          slot: 'gauntlets',
          item: {
            id: 'comp-magnus-gauntlets',
            label: 'Dwarven Iron Clan Gauntlets',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8020,
          },
        },
      ],
      starterPack: [],
    }
  }
  if (low.includes('jayna')) {
    return {
      name: 'Jayna Stiles',
      race: 'Human',
      gender: 'Female',
      age: 24,
      portraitFallback: 'huf2',
      baseLevel: 4,
      aptitude: -28,
      schemeTitle: 'Herbologist & Physician',
      attributes: {
        strength: 8,
        constitution: 9,
        dexterity: 11,
        beauty: 12,
        intelligence: 13,
        willpower: 9,
        perception: 10,
        charisma: 10,
      },
      skills: {
        melee: { ranks: 1, training: 'apprentice' },
        dodge: { ranks: 1, training: 'none' },
        heal: { ranks: 2, training: 'apprentice' },
      },
      knownSpellNames: [],
      disciplines: { herbology: 3, therapeutics: 2 },
      starterEquipped: [
        {
          slot: 'weapon',
          item: {
            id: 'comp-jayna-dagger',
            label: 'Fine Steel Dagger',
            quantity: 1,
            type: 'Weapon',
            prototypeId: 6001,
          },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-jayna-dress',
            label: "Physician's Travelling Coat",
            quantity: 1,
            type: 'Armor',
            prototypeId: 8001,
          },
        },
      ],
      starterPack: [
        { id: 'comp-jayna-salve', label: 'Healing Salve', quantity: 2, type: 'Food', prototypeId: 10040 },
      ],
    }
  }
  if (low.includes('raven')) {
    return {
      name: 'Raven',
      race: 'Elf',
      gender: 'Female',
      age: 164,
      portraitFallback: 'elf1',
      baseLevel: 16,
      aptitude: 62,
      schemeTitle: 'Royal Elven Ranger-Mage',
      attributes: {
        strength: 10,
        constitution: 10,
        dexterity: 16,
        beauty: 15,
        intelligence: 13,
        willpower: 16,
        perception: 15,
        charisma: 13,
      },
      skills: {
        bow: { ranks: 4, training: 'expert' },
        dodge: { ranks: 4, training: 'expert' },
      },
      knownSpellNames: ['Call Winds', 'Body of Water', 'Charm Beast', 'Minor Healing'],
      disciplines: {},
      starterEquipped: [
        {
          slot: 'weapon',
          item: { id: 'comp-raven-bow', label: 'Elven Hunter Bow', quantity: 1, type: 'Weapon', prototypeId: 6014 },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-raven-mail',
            label: 'Qintarran Chain Tunic',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8005,
          },
        },
      ],
      starterPack: [{ id: 'comp-raven-arrows', label: 'Arrow', quantity: 40, type: 'Ammo', prototypeId: 7001 }],
    }
  }
  if (low.includes('arronax')) {
    return {
      name: 'Arronax',
      race: 'Elf',
      gender: 'Male',
      age: 2150,
      portraitFallback: 'elm1',
      baseLevel: 35,
      aptitude: 95,
      schemeTitle: 'Archmage of the Council',
      attributes: {
        strength: 11,
        constitution: 12,
        dexterity: 14,
        beauty: 13,
        intelligence: 19,
        willpower: 20,
        perception: 15,
        charisma: 14,
      },
      skills: {
        melee: { ranks: 3, training: 'expert' },
        dodge: { ranks: 4, training: 'expert' },
      },
      knownSpellNames: ['Disintegrate', 'Fireflash', 'Harm', 'Quench Life', 'Teleport'],
      disciplines: {},
      starterEquipped: [
        {
          slot: 'weapon',
          item: {
            id: 'comp-arronax-staff',
            label: 'Arcane Archmage Staff',
            quantity: 1,
            type: 'Weapon',
            prototypeId: 6008,
          },
        },
        {
          slot: 'torso',
          item: {
            id: 'comp-arronax-robes',
            label: 'Arcane Robes of Renewal',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8001,
          },
        },
      ],
      starterPack: [],
    }
  }
  return {
    name: n,
    race: low.includes('loghaire') ? 'Dwarf' : low.includes('mutt') || low.includes('dog') ? 'Beast' : 'Human',
    gender: low.includes('zan') || low.includes("z'an") ? 'Female' : 'Male',
    age: 32,
    portraitFallback: 'hum1',
    baseLevel: 8,
    aptitude: low.includes('vollinger') || low.includes('sebastian') || low.includes('franklin') ? -45 : 15,
    schemeTitle: low.includes('vollinger') || low.includes('sebastian') ? 'Technologist Marksman' : 'Sworn Companion',
    attributes: {
      strength: 12,
      constitution: 11,
      dexterity: 12,
      beauty: 10,
      intelligence: 11,
      willpower: 11,
      perception: 11,
      charisma: 10,
    },
    skills: {
      melee: { ranks: 3, training: 'expert' },
      dodge: { ranks: 3, training: 'expert' },
      ...(low.includes('vollinger') || low.includes('sebastian') || low.includes('franklin')
        ? { firearms: { ranks: 3, training: 'expert' as const } }
        : {}),
    },
    knownSpellNames: [],
    disciplines: {},
    starterEquipped:
      low.includes('mutt') || low.includes('dog')
        ? []
        : [
            {
              slot: 'weapon',
              item: {
                id: `comp-${low.replace(/\W+/g, '-')}-wpn`,
                label: low.includes('vollinger') || low.includes('sebastian') ? 'Fine Revolver' : 'Fine Broadsword',
                quantity: 1,
                type: 'Weapon',
                prototypeId: 6011,
              },
            },
            {
              slot: 'torso',
              item: {
                id: `comp-${low.replace(/\W+/g, '-')}-arm`,
                label: 'Adventurer Leather Coat',
                quantity: 1,
                type: 'Armor',
                prototypeId: 8005,
              },
            },
          ],
    starterPack: [],
  }
}
