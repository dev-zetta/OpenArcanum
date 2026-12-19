// SPDX-License-Identifier: GPL-3.0-or-later
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './NeutralStats'
import { CHARACTER_SKILL_IDS, type CharacterBasicTrainingTier, type CharacterSkillId } from './CharacterSkills'

export type TrainingTierName = 'none' | 'apprentice' | 'expert' | 'master'

export interface SkillTrainingRequirement {
  readonly tier: 1 | 2 | 3
  readonly name: Exclude<TrainingTierName, 'none'>
  readonly minSkillPoints: number // 1..5 invested CP points (4..20 base rank)
  readonly goldCost: number
  readonly requiresMasteryQuest: boolean
}

export const TRAINING_TIERS: readonly SkillTrainingRequirement[] = Object.freeze([
  { tier: 1, name: 'apprentice', minSkillPoints: 1, goldCost: 100, requiresMasteryQuest: false },
  { tier: 2, name: 'expert', minSkillPoints: 3, goldCost: 500, requiresMasteryQuest: false },
  { tier: 3, name: 'master', minSkillPoints: 5, goldCost: 0, requiresMasteryQuest: true },
])

export interface SkillTrainingPerks {
  readonly skillId: CharacterSkillId
  readonly apprentice: string
  readonly expert: string
  readonly master: string
}

export const SKILL_TRAINING_PERKS: Readonly<Record<CharacterSkillId, SkillTrainingPerks>> = Object.freeze({
  bow: {
    skillId: 'bow',
    apprentice: 'Faster bow draw (+speed)',
    expert: 'Fires two arrows per attack',
    master: 'No range penalty with bows',
  },
  dodge: {
    skillId: 'dodge',
    apprentice: 'Reduced critical miss penalty',
    expert: 'No critical miss penalty on dodge',
    master: 'Reduced chance to be critically hit',
  },
  melee: {
    skillId: 'melee',
    apprentice: 'Faster melee swing (+speed)',
    expert: 'No critical miss penalty in melee',
    master: 'No penalty to called shots in melee',
  },
  throwing: {
    skillId: 'throwing',
    apprentice: 'Extended throwing range',
    expert: 'No range penalty on thrown attacks',
    master: 'Thrown weapons return to hand',
  },
  backstab: {
    skillId: 'backstab',
    apprentice: 'Increased backstab multiplier',
    expert: 'Backstab works with swords and axes',
    master: 'Higher critical chance on backstab',
  },
  'pick-pocket': {
    skillId: 'pick-pocket',
    apprentice: 'Ignore item size penalty',
    expert: 'Steal equipped items except armor',
    master: 'Cannot be caught on failed attempts',
  },
  prowling: {
    skillId: 'prowling',
    apprentice: 'No lighting penalty while prowling',
    expert: 'Move at full walk speed while prowling',
    master: 'Remain hidden even while attacking',
  },
  'spot-trap': {
    skillId: 'spot-trap',
    apprentice: 'Increased trap detection radius',
    expert: 'Detect magickal traps',
    master: 'Automatic trap detection on sight',
  },
  gambling: {
    skillId: 'gambling',
    apprentice: 'Higher stakes unlocked',
    expert: 'Gamble for merchant inventory items',
    master: 'Gamble for unique/equipped items',
  },
  haggle: {
    skillId: 'haggle',
    apprentice: 'Improved buy/sell prices',
    expert: 'Sell any item type to any merchant',
    master: 'Merchants pay full base value',
  },
  heal: {
    skillId: 'heal',
    apprentice: 'Increased bandage healing amount',
    expert: 'Heal scars and minor injuries',
    master: 'Heal all scars and restore full health',
  },
  persuasion: {
    skillId: 'persuasion',
    apprentice: 'One extra follower slot',
    expert: 'Followers ignore alignment conflicts',
    master: 'Any willing follower joins regardless of alignment',
  },
  repair: {
    skillId: 'repair',
    apprentice: 'Reduced max-condition loss on repair',
    expert: 'Repair damaged items to near-full',
    master: 'Zero max-condition loss on repair',
  },
  firearms: {
    skillId: 'firearms',
    apprentice: 'Reduced range penalty',
    expert: 'Reduced lighting and cover penalties',
    master: 'No range penalty with firearms',
  },
  'pick-locks': {
    skillId: 'pick-locks',
    apprentice: 'Faster lockpicking',
    expert: 'Never jam locks on failure',
    master: 'Unlock all mechanical locks reliably',
  },
  'disarm-traps': {
    skillId: 'disarm-traps',
    apprentice: 'Salvage trap components',
    expert: 'Never trigger traps on failed disarm',
    master: 'Disarm mechanical and magickal traps',
  },
})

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
  const currentTier = options.state.tiers[options.skillId]
  if (options.targetTier !== currentTier + 1) {
    throw Object.assign(
      new Error(`Cannot train ${options.skillId} directly from tier ${currentTier} to ${options.targetTier}`),
      { code: 'TRAINING_ORDER_VIOLATION' },
    )
  }
  const req = TRAINING_TIERS[options.targetTier - 1]!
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
  const perks = SKILL_TRAINING_PERKS[options.skillId]
  const perk = req.tier === 1 ? perks.apprentice : req.tier === 2 ? perks.expert : perks.master
  return Object.freeze({
    state: Object.freeze({ tiers: Object.freeze(nextTiers) }),
    goldSpent: req.goldCost,
    perk,
  })
}

export type AutoLevelStep =
  | { readonly kind: 'attribute'; readonly statId: AttributeId }
  | { readonly kind: 'skill'; readonly skillId: CharacterSkillId }

export interface AutoLevelScheme {
  readonly id: string
  readonly name: string
  readonly steps: readonly AutoLevelStep[]
}

export const AUTO_LEVEL_SCHEMES: readonly AutoLevelScheme[] = Object.freeze([
  {
    id: 'melee-dodge',
    name: 'Melee & Dodge',
    steps: [
      { kind: 'skill', skillId: 'melee' },
      { kind: 'skill', skillId: 'dodge' },
      { kind: 'attribute', statId: 'dexterity' },
      { kind: 'attribute', statId: 'strength' },
      { kind: 'skill', skillId: 'melee' },
      { kind: 'skill', skillId: 'dodge' },
    ],
  },
  {
    id: 'sogg-bruiser',
    name: 'Sogg Mead Mug (Warrior)',
    steps: [
      { kind: 'attribute', statId: 'strength' },
      { kind: 'skill', skillId: 'melee' },
      { kind: 'attribute', statId: 'constitution' },
      { kind: 'skill', skillId: 'dodge' },
      { kind: 'attribute', statId: 'dexterity' },
    ],
  },
  {
    id: 'gunslinger',
    name: 'Gunslinger',
    steps: [
      { kind: 'attribute', statId: 'perception' },
      { kind: 'skill', skillId: 'firearms' },
      { kind: 'attribute', statId: 'dexterity' },
      { kind: 'skill', skillId: 'dodge' },
      { kind: 'skill', skillId: 'firearms' },
    ],
  },
  {
    id: 'elemental-mage',
    name: 'Elemental Mage',
    steps: [
      { kind: 'attribute', statId: 'willpower' },
      { kind: 'attribute', statId: 'intelligence' },
      { kind: 'attribute', statId: 'constitution' },
      { kind: 'skill', skillId: 'persuasion' },
    ],
  },
  {
    id: 'tech-smith',
    name: 'Tech Smith',
    steps: [
      { kind: 'attribute', statId: 'intelligence' },
      { kind: 'skill', skillId: 'repair' },
      { kind: 'attribute', statId: 'perception' },
      { kind: 'skill', skillId: 'firearms' },
    ],
  },
  {
    id: 'thief-prowler',
    name: 'Thief & Prowler',
    steps: [
      { kind: 'attribute', statId: 'dexterity' },
      { kind: 'skill', skillId: 'prowling' },
      { kind: 'skill', skillId: 'pick-locks' },
      { kind: 'attribute', statId: 'perception' },
      { kind: 'skill', skillId: 'backstab' },
    ],
  },
  {
    id: 'diplomat-charlatan',
    name: 'Diplomat & Persuader',
    steps: [
      { kind: 'attribute', statId: 'charisma' },
      { kind: 'skill', skillId: 'persuasion' },
      { kind: 'attribute', statId: 'intelligence' },
      { kind: 'skill', skillId: 'haggle' },
    ],
  },
])

export function getAutoLevelScheme(id: string): AutoLevelScheme {
  const found = AUTO_LEVEL_SCHEMES.find(s => s.id === id)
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
  }
}

export interface AutoLevelPlanResult {
  readonly applied: readonly AutoLevelStep[]
  readonly nextIndex: number
  readonly unspentRemaining: number
  readonly attributes: Attributes
  readonly skillPoints: Readonly<Record<CharacterSkillId, number>>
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

/**
 * Spends available Character Points along an actor's chosen auto-level scheme,
 * enforcing attribute caps (20) and skill governing-attribute thresholds (6/9/12/15/18).
 */
export function applyAutoLevelScheme(options: {
  readonly scheme: AutoLevelScheme
  readonly startIndex: number
  readonly unspentPoints: number
  readonly attributes: Attributes
  readonly skillPoints: Readonly<Record<CharacterSkillId, number>>
  readonly attributeCaps?: Readonly<Partial<Record<AttributeId, number>>>
}): AutoLevelPlanResult {
  validateAutoLevelScheme(options.scheme)
  const attrs = { ...options.attributes }
  const skills = { ...options.skillPoints }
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
    } else {
      const curRank = skills[step.skillId] ?? 0
      const keyStat = SKILL_KEY_STAT[step.skillId]
      const requiredStat = (curRank + 1) * 3 + 3 // 6, 9, 12, 15, 18
      if (curRank < 5 && attrs[keyStat] >= requiredStat) {
        skills[step.skillId] = curRank + 1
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
  })
}
