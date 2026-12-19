// SPDX-License-Identifier: GPL-3.0-or-later

export const TECH_DISCIPLINES = Object.freeze([
  'herbology',
  'chemistry',
  'electric',
  'explosives',
  'gun-smithy',
  'mechanical',
  'smithy',
  'therapeutics',
] as const)
export type TechDisciplineId = (typeof TECH_DISCIPLINES)[number]

const DEGREE_INT_GATE = [5, 8, 11, 14, 16, 18, 19] as const

export interface SchematicDefinition {
  readonly id: string
  readonly name: string
  readonly source: 'learned' | 'found'
  readonly primaryDiscipline: TechDisciplineId
  readonly primaryExpertiseRequired: number
  readonly secondaryDiscipline: TechDisciplineId | null
  readonly secondaryExpertiseRequired: number
  readonly degree?: 1 | 2 | 3 | 4 | 5 | 6 | 7
  readonly ingredientA: string
  readonly ingredientB: string
  readonly outputItemId: string
  readonly outputQuantity: number
}

const LEARNED_NAMES: Readonly<
  Record<TechDisciplineId, readonly [string, string, string, string, string, string, string]>
> = {
  herbology: [
    'Healing Salve',
    'Fatigue Restorer',
    'Poison Cure',
    'Fatigue Limiter',
    'Accelerate Healing',
    'Wonder Drug',
    'Cure All',
  ],
  chemistry: [
    'Strong Poison',
    'Charges',
    'Animal Scent',
    'Corrosive Acid',
    'Hallucinite',
    'Paralyzer',
    'Anaesthisizer',
  ],
  electric: [
    'Electric Light',
    'Charged Ring',
    'Flow Spektrometer',
    'Shocking Staff',
    'Chapeau of Magnetic Inversion',
    'Healing Jacket',
    'Tesla Rod',
  ],
  explosives: [
    'Molotov Cocktail',
    'Flash Grenade',
    'Smoke Grenade',
    'Stun Grenade',
    'Explosive Grenade',
    'Fire Obstruction',
    'Dynamite',
  ],
  'gun-smithy': [
    'Hand Crafted Flintlock',
    'Fine Revolver',
    'Repeater Rifle',
    'Hushed Revolver',
    'Looking Glass Rifle',
    'Hand Cannon',
    'Elephant Gun',
  ],
  mechanical: [
    'Spike Trap',
    'Trap Springer',
    'Auto Skeleton Key',
    'Eye Gear',
    'Bear Trap',
    'Clockwork Decoy',
    'Mechanized Arachnid',
  ],
  smithy: [
    'Pure Ore',
    'Balanced Sword',
    'Feather-Weight Axe',
    'Dwarven Gauntlets',
    'Helmet of Vision',
    'Feather-Weight Chainmail',
    'Elite Platemail',
  ],
  therapeutics: [
    'Elixir of Persuasion',
    'Elixir of Physical Prowess',
    'Liquid of Awareness',
    'Tonic of Increased Reflexes',
    'Mind Marvel',
    'Energizer',
    'Revitalizer',
  ],
}

export const LEARNED_SCHEMATICS: readonly SchematicDefinition[] = Object.freeze(
  TECH_DISCIPLINES.flatMap(discipline =>
    LEARNED_NAMES[discipline].map((name, idx) => {
      const degree = (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      return Object.freeze({
        id: `tech:${discipline}:${degree}`,
        name,
        source: 'learned' as const,
        primaryDiscipline: discipline,
        primaryExpertiseRequired: degree * 14,
        secondaryDiscipline: null,
        secondaryExpertiseRequired: 0,
        degree,
        ingredientA: `component:${discipline}:a:${degree}`,
        ingredientB: `component:${discipline}:b:${degree}`,
        outputItemId: `crafted:${slug}`,
        outputQuantity: 1,
      })
    }),
  ),
)

export const FOUND_SCHEMATICS: readonly SchematicDefinition[] = Object.freeze([
  {
    id: 'found:pyrotechnic-axe',
    name: 'Pyrotechnic Axe',
    source: 'found',
    primaryDiscipline: 'smithy',
    primaryExpertiseRequired: 42,
    secondaryDiscipline: 'explosives',
    secondaryExpertiseRequired: 28,
    ingredientA: 'crafted:feather-weight-axe',
    ingredientB: 'component:fuel',
    outputItemId: 'crafted:pyrotechnic-axe',
    outputQuantity: 1,
  },
  {
    id: 'found:automaton',
    name: 'Automaton',
    source: 'found',
    primaryDiscipline: 'mechanical',
    primaryExpertiseRequired: 84,
    secondaryDiscipline: 'smithy',
    secondaryExpertiseRequired: 84,
    ingredientA: 'crafted:mechanized-arachnid',
    ingredientB: 'crafted:elite-platemail',
    outputItemId: 'crafted:automaton',
    outputQuantity: 1,
  },
  {
    id: 'found:drochs-warbringer',
    name: "Droch's Warbringer",
    source: 'found',
    primaryDiscipline: 'gun-smithy',
    primaryExpertiseRequired: 84,
    secondaryDiscipline: 'electric',
    secondaryExpertiseRequired: 56,
    ingredientA: 'crafted:hand-cannon',
    ingredientB: 'component:vendigroth-device',
    outputItemId: 'crafted:drochs-warbringer',
    outputQuantity: 1,
  },
])

export const ALL_SCHEMATICS: readonly SchematicDefinition[] = Object.freeze([
  ...LEARNED_SCHEMATICS,
  ...FOUND_SCHEMATICS,
])

export interface ActorTechState {
  readonly degrees: Readonly<Record<TechDisciplineId, number>>
  readonly foundSchematics: readonly string[]
}

export function createEmptyTechState(): ActorTechState {
  const degrees = {} as Record<TechDisciplineId, number>
  for (const d of TECH_DISCIPLINES) degrees[d] = 0
  return Object.freeze({ degrees: Object.freeze(degrees), foundSchematics: Object.freeze([]) })
}

export function expertiseFor(state: ActorTechState, discipline: TechDisciplineId, manualBonus = 0): number {
  return Math.min(100, state.degrees[discipline] * 14 + Math.max(0, manualBonus))
}

export function learnTechDegree(
  state: ActorTechState,
  discipline: TechDisciplineId,
  intelligence: number,
): ActorTechState {
  const current = state.degrees[discipline]
  if (current >= 7)
    throw Object.assign(new Error(`${discipline} is already at maximum degree 7`), { code: 'MAX_DEGREE_REACHED' })
  const requiredInt = DEGREE_INT_GATE[current]!
  if (intelligence < requiredInt) {
    throw Object.assign(new Error(`${discipline} degree ${current + 1} requires Intelligence ${requiredInt}`), {
      code: 'INSUFFICIENT_INTELLIGENCE',
    })
  }
  return Object.freeze({
    degrees: Object.freeze({ ...state.degrees, [discipline]: current + 1 }),
    foundSchematics: state.foundSchematics,
  })
}

export function learnFoundSchematic(state: ActorTechState, schematicId: string): ActorTechState {
  const found = FOUND_SCHEMATICS.find(s => s.id === schematicId)
  if (!found) throw Object.assign(new Error(`Unknown found schematic "${schematicId}"`), { code: 'UNKNOWN_SCHEMATIC' })
  if (state.foundSchematics.includes(schematicId)) return state
  return Object.freeze({
    degrees: state.degrees,
    foundSchematics: Object.freeze([...state.foundSchematics, schematicId]),
  })
}

export interface CraftResult {
  readonly ok: true
  readonly schematicId: string
  readonly outputItemId: string
  readonly outputQuantity: number
  readonly remainingInventory: readonly string[]
}

/**
 * Atomic multi-actor component crafting (F30): verifies schematic knowledge,
 * primary/secondary Expertise, and both distinct ingredients before mutating
 * inventory so failed or racing craft requests never duplicate output.
 */
export function craftSchematicAtomically(options: {
  readonly techState: ActorTechState
  readonly schematicId: string
  readonly inventoryItemIds: readonly string[]
  readonly manualBonuses?: Readonly<Partial<Record<TechDisciplineId, number>>>
}): CraftResult {
  const schematic = ALL_SCHEMATICS.find(s => s.id === options.schematicId)
  if (!schematic)
    throw Object.assign(new Error(`Unknown schematic "${options.schematicId}"`), { code: 'UNKNOWN_SCHEMATIC' })

  if (schematic.source === 'learned') {
    if (options.techState.degrees[schematic.primaryDiscipline] < (schematic.degree ?? 1)) {
      throw Object.assign(new Error(`Schematic ${schematic.name} has not been learned`), {
        code: 'SCHEMATIC_NOT_LEARNED',
      })
    }
  } else if (!options.techState.foundSchematics.includes(schematic.id)) {
    throw Object.assign(new Error(`Found schematic ${schematic.name} has not been learned`), {
      code: 'SCHEMATIC_NOT_LEARNED',
    })
  }

  const primaryExp = expertiseFor(
    options.techState,
    schematic.primaryDiscipline,
    options.manualBonuses?.[schematic.primaryDiscipline] ?? 0,
  )
  if (primaryExp < schematic.primaryExpertiseRequired) {
    throw Object.assign(
      new Error(
        `${schematic.name} requires ${schematic.primaryExpertiseRequired} ${schematic.primaryDiscipline} expertise`,
      ),
      { code: 'INSUFFICIENT_EXPERTISE' },
    )
  }
  if (schematic.secondaryDiscipline) {
    const secExp = expertiseFor(
      options.techState,
      schematic.secondaryDiscipline,
      options.manualBonuses?.[schematic.secondaryDiscipline] ?? 0,
    )
    if (secExp < schematic.secondaryExpertiseRequired) {
      throw Object.assign(
        new Error(
          `${schematic.name} requires ${schematic.secondaryExpertiseRequired} ${schematic.secondaryDiscipline} expertise`,
        ),
        { code: 'INSUFFICIENT_EXPERTISE' },
      )
    }
  }

  const remaining = [...options.inventoryItemIds]
  const idxA = remaining.indexOf(schematic.ingredientA)
  if (idxA < 0)
    throw Object.assign(new Error(`Missing ingredient ${schematic.ingredientA}`), { code: 'MISSING_INGREDIENT' })
  remaining.splice(idxA, 1)
  const idxB = remaining.indexOf(schematic.ingredientB)
  if (idxB < 0)
    throw Object.assign(new Error(`Missing ingredient ${schematic.ingredientB}`), { code: 'MISSING_INGREDIENT' })
  remaining.splice(idxB, 1)

  for (let i = 0; i < schematic.outputQuantity; i++) remaining.push(schematic.outputItemId)
  return Object.freeze({
    ok: true,
    schematicId: schematic.id,
    outputItemId: schematic.outputItemId,
    outputQuantity: schematic.outputQuantity,
    remainingInventory: Object.freeze(remaining),
  })
}
