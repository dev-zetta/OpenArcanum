import { ATTRIBUTE_IDS, type Attributes } from '../shared/character/NeutralStats'
import type {
  CharacterIdentity,
  CreationBuild,
  CreationChoice,
  CreationPreview,
  CreationView,
} from '../shared/character/CharacterCreation'
import { isRecord, isInteger } from './SessionTypes'
import { readDerivedStats } from './CharacterSession'
export type { CharacterIdentity, CreationBuild, CreationChoice, CreationPreview, CreationView }
export type CreationState = CreationView & {
  status: 'ready' | 'pending' | 'rejected' | 'stale'
  revision?: number
  message: string
  preview?: CreationPreview
}
const invalid = (): never => {
  throw new Error('Local server supplied invalid character creation')
}
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const integer = (value: unknown, min: number, max: number): value is number =>
  isInteger(value) && value >= min && value <= max
const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= max &&
  value === value.trim() &&
  !/[\x00-\x1f\x7f]/.test(value)
const segment = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,100}$/.test(value)
const attributes = (value: unknown, min: number, max: number): Attributes => {
  if (!exact(value, ATTRIBUTE_IDS) || !ATTRIBUTE_IDS.every(id => integer(value[id], min, max))) return invalid()
  return Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, value[id]])) as Attributes
}
export function readCharacterIdentity(value: unknown): CharacterIdentity {
  if (
    !exact(value, ['id', 'name', 'race', 'gender', 'portraitId', 'backgroundId', 'age']) ||
    value.id !== '0' ||
    !text(value.name, 40) ||
    !integer(value.race, 0, 7) ||
    !integer(value.gender, 0, 1) ||
    (value.gender === 0 && ![0, 2, 3, 6].includes(value.race)) ||
    !segment(value.portraitId) ||
    value.backgroundId !== 0 ||
    !integer(value.age, 1, 1000)
  )
    return invalid()
  return {
    id: '0',
    name: value.name,
    race: value.race,
    gender: value.gender as 0 | 1,
    portraitId: value.portraitId,
    backgroundId: 0,
    age: value.age,
  }
}
export function readCreationBuild(value: unknown): CreationBuild {
  if (
    !exact(value, ['name', 'race', 'gender', 'portraitId', 'backgroundId', 'allocation']) ||
    !text(value.name, 40) ||
    !integer(value.race, 0, 7) ||
    !integer(value.gender, 0, 1) ||
    (value.gender === 0 && ![0, 2, 3, 6].includes(value.race)) ||
    !segment(value.portraitId) ||
    value.backgroundId !== 0
  )
    return invalid()
  const allocation = attributes(value.allocation, 0, 5)
  if (ATTRIBUTE_IDS.reduce((sum, id) => sum + allocation[id], 0) > 5) return invalid()
  return {
    name: value.name,
    race: value.race,
    gender: value.gender as 0 | 1,
    portraitId: value.portraitId,
    backgroundId: 0,
    allocation,
  }
}
export function readCreationView(value: unknown): CreationView {
  if (exact(value, ['kind', 'supported']) && value.kind === 'creation' && value.supported === false)
    return { kind: 'creation', supported: false }
  if (
    !exact(value, ['kind', 'supported', 'required', 'choices', 'identity']) ||
    value.kind !== 'creation' ||
    value.supported !== true ||
    typeof value.required !== 'boolean' ||
    !Array.isArray(value.choices) ||
    value.choices.length !== 12
  )
    return invalid()
  const combos = new Set<string>(),
    portraits = new Set<string>()
  const choices: CreationChoice[] = value.choices.map(row => {
    if (
      !exact(row, ['race', 'gender', 'label', 'attributes', 'maximums', 'age', 'appearance', 'portraits']) ||
      !integer(row.race, 0, 7) ||
      !integer(row.gender, 0, 1) ||
      (row.gender === 0 && ![0, 2, 3, 6].includes(row.race)) ||
      !text(row.label, 80) ||
      !integer(row.age, 1, 1000) ||
      combos.has(`${row.race}:${row.gender}`) ||
      !exact(row.appearance, ['body', 'artGender', 'artIdentityVersion']) ||
      !segment(row.appearance.body) ||
      !['Male', 'Female'].includes(String(row.appearance.artGender)) ||
      row.appearance.artIdentityVersion !== 1 ||
      !Array.isArray(row.portraits) ||
      !row.portraits.length ||
      row.portraits.length > 512
    )
      return invalid()
    combos.add(`${row.race}:${row.gender}`)
    const base = attributes(row.attributes, 1, 26),
      maximums = attributes(row.maximums, 1, 26)
    if (ATTRIBUTE_IDS.some(id => base[id] > maximums[id])) return invalid()
    return {
      race: row.race,
      gender: row.gender as 0 | 1,
      label: row.label,
      attributes: base,
      maximums,
      age: row.age,
      appearance: {
        body: row.appearance.body,
        artGender: row.appearance.artGender as 'Male' | 'Female',
        artIdentityVersion: 1,
      },
      portraits: row.portraits.map(portrait => {
        if (
          !exact(portrait, ['id', 'label', 'path']) ||
          !segment(portrait.id) ||
          portraits.has(portrait.id) ||
          !text(portrait.label, 80) ||
          typeof portrait.path !== 'string' ||
          !/^Portraits\/[A-Za-z][A-Za-z0-9_-]{0,100}\.(?:png|bmp)$/.test(portrait.path)
        )
          return invalid()
        portraits.add(portrait.id)
        return { id: portrait.id, label: portrait.label, path: portrait.path }
      }),
    }
  })
  const identity = value.identity === null ? null : readCharacterIdentity(value.identity)
  if (
    value.required !== (identity === null) ||
    (identity &&
      !choices.some(
        row =>
          row.race === identity.race &&
          row.gender === identity.gender &&
          row.age === identity.age &&
          row.portraits.some(portrait => portrait.id === identity.portraitId),
      ))
  )
    return invalid()
  return { kind: 'creation', supported: true, required: value.required, choices, identity }
}
export function readCreationPreview(
  value: unknown,
  requested?: CreationBuild,
  choices?: readonly CreationChoice[],
): CreationPreview {
  if (
    !exact(value, ['kind', 'build', 'attributes', 'maximums', 'unspentPoints', 'derived', 'age', 'traits']) ||
    value.kind !== 'creation-preview' ||
    !integer(value.unspentPoints, 0, 5) ||
    !integer(value.age, 1, 1000)
  )
    return invalid()
  const build = readCreationBuild(value.build),
    effective = attributes(value.attributes, 1, 26),
    maximums = attributes(value.maximums, 1, 26)
  if (
    (requested && JSON.stringify(build) !== JSON.stringify(readCreationBuild(requested))) ||
    value.unspentPoints !== 5 - ATTRIBUTE_IDS.reduce((sum, id) => sum + build.allocation[id], 0) ||
    ATTRIBUTE_IDS.some(id => effective[id] > maximums[id])
  )
    return invalid()
  const choice = choices?.find(row => row.race === build.race && row.gender === build.gender)
  if (
    choices &&
    (!choice ||
      choice.age !== value.age ||
      !choice.portraits.some(portrait => portrait.id === build.portraitId) ||
      ATTRIBUTE_IDS.some(
        id =>
          maximums[id] !== choice.maximums[id] ||
          effective[id] !== Math.min(maximums[id], choice.attributes[id] + build.allocation[id]),
      ))
  )
    return invalid()
  const traits = value.traits
  if (
    !exact(traits, [
      'magicTechAptitude',
      'normalResistance',
      'poisonResistance',
      'criticalHitChance',
      'badReactionAdjustment',
      'skills',
    ]) ||
    !integer(traits.magicTechAptitude, -100, 100) ||
    !integer(traits.normalResistance, 0, 100) ||
    !integer(traits.poisonResistance, 0, 100) ||
    !integer(traits.criticalHitChance, 0, 100) ||
    !integer(traits.badReactionAdjustment, -100, 100) ||
    !isRecord(traits.skills) ||
    Reflect.ownKeys(traits.skills).length > 16 ||
    Object.entries(traits.skills).some(
      ([key, value]) =>
        !['repair', 'firearms', 'picklock', 'armtrap', 'haggle', 'prowling', 'dodge', 'melee'].includes(key) ||
        !integer(value, -20, 20),
    )
  )
    return invalid()
  return {
    kind: 'creation-preview',
    build,
    attributes: effective,
    maximums,
    unspentPoints: value.unspentPoints,
    derived: readDerivedStats(value.derived, true),
    age: value.age,
    traits: {
      magicTechAptitude: traits.magicTechAptitude,
      normalResistance: traits.normalResistance,
      poisonResistance: traits.poisonResistance,
      criticalHitChance: traits.criticalHitChance,
      badReactionAdjustment: traits.badReactionAdjustment,
      skills: { ...traits.skills } as Record<string, number>,
    },
  }
}
