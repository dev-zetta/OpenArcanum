// SPDX-License-Identifier: GPL-3.0-or-later
import {
  createLiveArrayProxy,
  createLiveRecordProxy,
  getActiveExtendedRules,
} from '../editor/ExtendedModdableRulesCatalog'
import { CHARACTER_SKILL_IDS, type CharacterBasicTrainingTier, type CharacterSkillId } from './CharacterSkills'
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './NeutralStats'

export type TrainingTierName = 'none' | 'apprentice' | 'expert' | 'master'

export interface SkillTrainingRequirement {
  readonly tier: 1 | 2 | 3
  readonly name: Exclude<TrainingTierName, 'none'>
  readonly minSkillPoints: number
  readonly goldCost: number
  readonly requiresMasteryQuest: boolean
}

export const TRAINING_TIERS: readonly SkillTrainingRequirement[] = createLiveArrayProxy(
  () => getActiveExtendedRules().trainingTiers,
)

export interface SkillTrainingPerks {
  readonly skillId: CharacterSkillId
  readonly apprentice: string
  readonly expert: string
  readonly master: string
}

export const SKILL_TRAINING_PERKS: Readonly<Record<CharacterSkillId, SkillTrainingPerks>> = createLiveRecordProxy(
  () => getActiveExtendedRules().skillPerksById,
)

export interface ActorTrainingState {
  readonly tiers: Readonly<Record<CharacterSkillId, CharacterBasicTrainingTier>>
}

export function createEmptyTrainingState(): ActorTrainingState {
  const tiers = {} as Record<CharacterSkillId, CharacterBasicTrainingTier>
  for (const id of CHARACTER_SKILL_IDS) tiers[id] = 0
  return Object.freeze({ tiers: Object.freeze(tiers) })
}

export function applySkillTraining(options: {
  readonly state: ActorTrainingState
  readonly skillId: CharacterSkillId
  readonly targetTier: 1 | 2 | 3
  readonly investedSkillPoints: number
  readonly availableGold: number
  readonly masteryQuestCompleted: boolean
}): { readonly state: ActorTrainingState; readonly goldSpent: number; readonly perk: string } {
  const rules = getActiveExtendedRules()
  const currentTier = options.state.tiers[options.skillId]
  if (options.targetTier !== currentTier + 1) {
    throw Object.assign(
      new Error(`Cannot train ${options.skillId} directly from tier ${currentTier} to ${options.targetTier}`),
      { code: 'TRAINING_ORDER_VIOLATION' },
    )
  }
  const req = rules.trainingTiers[options.targetTier - 1]!
  if (options.investedSkillPoints < req.minSkillPoints) {
    throw Object.assign(
      new Error(`${options.skillId} ${req.name} training requires at least ${req.minSkillPoints} invested points`),
      { code: 'INSUFFICIENT_SKILL_RANK' },
    )
  }
  if (req.requiresMasteryQuest && !options.masteryQuestCompleted) {
    throw Object.assign(new Error(`${options.skillId} master training requires completing the mastery quest`), {
      code: 'MASTERY_QUEST_REQUIRED',
    })
  }
  if (options.availableGold < req.goldCost) {
    throw Object.assign(new Error(`${options.skillId} ${req.name} training costs ${req.goldCost} Gold`), {
      code: 'INSUFFICIENT_GOLD',
    })
  }
  const nextTiers = { ...options.state.tiers, [options.skillId]: options.targetTier }
  const perks = rules.skillPerksById[options.skillId]
  const perk = perks ? (req.tier === 1 ? perks.apprentice : req.tier === 2 ? perks.expert : perks.master) : ''
  return Object.freeze({
    state: Object.freeze({ tiers: Object.freeze(nextTiers) }),
    goldSpent: req.goldCost,
    perk,
  })
}

export type AutoLevelStep =
  | { readonly kind: 'attribute'; readonly statId: AttributeId }
  | { readonly kind: 'skill'; readonly skillId: CharacterSkillId }
  | { readonly kind: 'spell'; readonly spellId: number }
  | { readonly kind: 'discipline'; readonly discipline: string }

export interface AutoLevelScheme {
  readonly id: string
  readonly name: string
  readonly steps: readonly AutoLevelStep[]
}

export const AUTO_LEVEL_SCHEMES: readonly AutoLevelScheme[] = createLiveArrayProxy(
  () => getActiveExtendedRules().autoSchemesList,
)

export function getAutoLevelScheme(id: string): AutoLevelScheme {
  const found = getActiveExtendedRules().autoSchemesById[id]
  if (!found) throw Object.assign(new Error(`Unknown auto-level scheme "${id}"`), { code: 'UNKNOWN_SCHEME' })
  return found
}

export function validateAutoLevelScheme(scheme: AutoLevelScheme): void {
  if (!scheme.id || !scheme.steps.length) {
    throw Object.assign(new Error('Auto-level scheme must have an id and at least one step'), {
      code: 'INVALID_SCHEME',
    })
  }
  for (let i = 0; i < scheme.steps.length; i++) {
    const step = scheme.steps[i]!
    if (step.kind === 'attribute' && !ATTRIBUTE_IDS.includes(step.statId)) {
      throw Object.assign(new Error(`Invalid attribute step at index ${i}`), { code: 'INVALID_SCHEME' })
    }
    if (step.kind === 'skill' && !CHARACTER_SKILL_IDS.includes(step.skillId)) {
      throw Object.assign(new Error(`Invalid skill step at index ${i}`), { code: 'INVALID_SCHEME' })
    }
    if (step.kind === 'spell' && (!Number.isInteger(step.spellId) || step.spellId < 0 || step.spellId >= 80)) {
      throw Object.assign(new Error(`Invalid spell step at index ${i}`), { code: 'INVALID_SCHEME' })
    }
    if (step.kind === 'discipline' && !step.discipline) {
      throw Object.assign(new Error(`Invalid discipline step at index ${i}`), { code: 'INVALID_SCHEME' })
    }
  }
}

export interface AutoLevelPlanResult {
  readonly applied: readonly AutoLevelStep[]
  readonly nextIndex: number
  readonly unspentRemaining: number
  readonly attributes: Attributes
  readonly skillPoints: Readonly<Record<CharacterSkillId, number>>
  readonly learnedSpellIds: readonly number[]
  readonly learnedDisciplines: readonly string[]
}

const SKILL_KEY_STAT: Readonly<Record<CharacterSkillId, AttributeId>> = Object.freeze({
  bow: 'dexterity',
  dodge: 'dexterity',
  melee: 'dexterity',
  throwing: 'dexterity',
  backstab: 'dexterity',
  'pick-pocket': 'dexterity',
  prowling: 'perception',
  'spot-trap': 'perception',
  gambling: 'intelligence',
  haggle: 'willpower',
  heal: 'intelligence',
  persuasion: 'charisma',
  repair: 'intelligence',
  firearms: 'perception',
  'pick-locks': 'dexterity',
  'disarm-traps': 'perception',
})

export function applyAutoLevelScheme(options: {
  readonly scheme: AutoLevelScheme
  readonly startIndex: number
  readonly unspentPoints: number
  readonly attributes: Attributes
  readonly skillPoints: Readonly<Record<CharacterSkillId, number>>
  readonly attributeCaps?: Readonly<Partial<Record<AttributeId, number>>>
  readonly knownSpellIds?: ReadonlySet<number>
  readonly disciplines?: Readonly<Record<string, number>>
  readonly canLearnSpell?: (spellId: number, attrs: Attributes, known: ReadonlySet<number>) => boolean
  readonly canLearnDiscipline?: (discipline: string, attrs: Attributes, degrees: Readonly<Record<string, number>>) => boolean
}): AutoLevelPlanResult {
  validateAutoLevelScheme(options.scheme)
  const gates = getActiveExtendedRules().levelProgression.skillRankAttributeGates
  const attrs = { ...options.attributes }
  const skills = { ...options.skillPoints }
  const knownSpells = new Set<number>(options.knownSpellIds ?? [])
  const degrees: Record<string, number> = { ...(options.disciplines ?? {}) }
  const learnedSpellIds: number[] = []
  const learnedDisciplines: string[] = []
  const applied: AutoLevelStep[] = []
  let idx = options.startIndex
  let points = options.unspentPoints
  let skippedInPass = 0

  while (points > 0 && skippedInPass < options.scheme.steps.length) {
    const step = options.scheme.steps[idx % options.scheme.steps.length]!
    idx = (idx + 1) % options.scheme.steps.length
    if (step.kind === 'attribute') {
      const cap = options.attributeCaps?.[step.statId] ?? 20
      if (attrs[step.statId] < cap) {
        attrs[step.statId] += 1
        points -= 1
        applied.push(step)
        skippedInPass = 0
        continue
      }
    } else if (step.kind === 'skill') {
      const curRank = skills[step.skillId] ?? 0
      const keyStat = SKILL_KEY_STAT[step.skillId]
      const requiredStat = gates[curRank] ?? (curRank + 1) * 3 + 3
      if (curRank < 5 && attrs[keyStat] >= requiredStat) {
        skills[step.skillId] = curRank + 1
        points -= 1
        applied.push(step)
        skippedInPass = 0
        continue
      }
    } else if (step.kind === 'spell') {
      if (!knownSpells.has(step.spellId) && (options.canLearnSpell ? options.canLearnSpell(step.spellId, attrs, knownSpells) : true)) {
        knownSpells.add(step.spellId)
        learnedSpellIds.push(step.spellId)
        points -= 1
        applied.push(step)
        skippedInPass = 0
        continue
      }
    } else if (step.kind === 'discipline') {
      const curDeg = degrees[step.discipline] ?? 0
      if (curDeg < 7 && (options.canLearnDiscipline ? options.canLearnDiscipline(step.discipline, attrs, degrees) : true)) {
        degrees[step.discipline] = curDeg + 1
        learnedDisciplines.push(step.discipline)
        points -= 1
        applied.push(step)
        skippedInPass = 0
        continue
      }
    }
    skippedInPass += 1
  }

  return Object.freeze({
    applied: Object.freeze(applied),
    nextIndex: idx,
    unspentRemaining: points,
    attributes: Object.freeze(attrs),
    skillPoints: Object.freeze(skills),
    learnedSpellIds: Object.freeze(learnedSpellIds),
    learnedDisciplines: Object.freeze(learnedDisciplines),
  })
}
