// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Moddable companion profile catalog backed by `data/rules/companions.json`
 * and `db-overrides/companions/<id>.json`.
 */
import { matchCompanionProfileRecord } from '@openarcanum/agate/moddable-rules'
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
  const rec = matchCompanionProfileRecord(companionName)
  return {
    name: rec.name,
    race: rec.race,
    gender: rec.gender,
    age: rec.age,
    portraitFallback: rec.portraitFallback,
    baseLevel: rec.baseLevel,
    aptitude: rec.aptitude,
    schemeTitle: rec.schemeTitle,
    attributes: rec.attributes,
    skills: rec.skills,
    knownSpellNames: rec.knownSpellNames,
    disciplines: rec.disciplines,
    starterEquipped: rec.starterEquipped as unknown as readonly {
      readonly slot: EquipmentSlot
      readonly item: ItemRow
    }[],
    starterPack: rec.starterPack as unknown as readonly ItemRow[],
  }
}
