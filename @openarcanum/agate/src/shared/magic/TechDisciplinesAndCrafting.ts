// SPDX-License-Identifier: GPL-3.0-or-later
import { createLiveArrayProxy, getActiveExtendedRules } from '../editor/ExtendedModdableRulesCatalog'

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

export const LEARNED_SCHEMATICS: readonly SchematicDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().learnedSchematicsList as readonly SchematicDefinition[],
)

export const FOUND_SCHEMATICS: readonly SchematicDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().foundSchematicsList as readonly SchematicDefinition[],
)

export const ALL_SCHEMATICS: readonly SchematicDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().schematicsList as readonly SchematicDefinition[],
)

export interface ActorTechState {
  readonly degrees: Readonly<Record<TechDisciplineId, number>>
  readonly foundSchematics: readonly string[]
}

export function createEmptyTechState(): ActorTechState {
  const degrees = {} as Record<TechDisciplineId, number>
  for (const d of TECH_DISCIPLINES) degrees[d] = 0
  return Object.freeze({ degrees: Object.freeze(degrees), foundSchematics: Object.freeze([]) })
}

export function expertiseFor(
  state: ActorTechState,
  discipline: TechDisciplineId,
  manualBonus = 0,
  techAptitude = 0,
): number {
  return Math.min(
    100,
    (state.degrees[discipline] ?? 0) * 14 + Math.max(0, manualBonus) + Math.max(0, Math.round(techAptitude)),
  )
}

export function learnTechDegree(
  state: ActorTechState,
  discipline: TechDisciplineId,
  intelligence: number,
): ActorTechState {
  const current = state.degrees[discipline] ?? 0
  if (current >= 7)
    throw Object.assign(new Error(`${discipline} is already at maximum degree 7`), { code: 'MAX_DEGREE_REACHED' })
  const gates = getActiveExtendedRules().degreeIntGates
  const requiredInt = gates[current] ?? 19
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
  const found = getActiveExtendedRules().schematicsById[schematicId]
  if (!found || found.source !== 'found')
    throw Object.assign(new Error(`Unknown found schematic "${schematicId}"`), { code: 'UNKNOWN_SCHEMATIC' })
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

export function craftSchematicAtomically(options: {
  readonly techState: ActorTechState
  readonly schematicId: string
  readonly inventoryItemIds: readonly string[]
  readonly manualBonuses?: Readonly<Partial<Record<TechDisciplineId, number>>>
  readonly techAptitude?: number
}): CraftResult {
  const schematic = getActiveExtendedRules().schematicsById[options.schematicId] as SchematicDefinition | undefined
  if (!schematic)
    throw Object.assign(new Error(`Unknown schematic "${options.schematicId}"`), { code: 'UNKNOWN_SCHEMATIC' })

  if (schematic.source === 'learned') {
    if ((options.techState.degrees[schematic.primaryDiscipline] ?? 0) < (schematic.degree ?? 1)) {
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
    options.techAptitude ?? 0,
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
      options.techAptitude ?? 0,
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
