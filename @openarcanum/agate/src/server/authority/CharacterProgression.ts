import { types } from 'node:util'
import { exactKeys, integer, record, type ActorEntity, type OwnWrite } from './AuthorityTypes'
import { authorityProfile } from '../../shared/profiler/runtime'
import type { Attributes, AttributeId } from '../../shared/character/NeutralStats'
import {
  ATTRIBUTES,
  ATTRIBUTE_IDS,
  validAttributes,
  copyAttributes,
  deriveNeutralStats,
} from '../../shared/character/NeutralStats'
import {
  creationChoices,
  creationIdentity,
  creationMaximums,
  creationTraits,
  copyEffectiveAttributes,
  deriveCreatedStats,
  effectiveCreationAttributes,
  previewCreation,
  rawCreationCaps,
  validEffectiveAttributes,
  type CreationBuild,
  type CreationRules,
  type CreationView,
} from '../../shared/character/CharacterCreation'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { prepareExactWrites } from './InventoryOwnership'
import {
  originalCampaignExperienceRewards,
  originalCampaignFateBaseline,
  originalCampaignCombatExperience,
  type OriginalCampaignDefinition,
} from '../dialogue/OriginalCampaignContent'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import {
  initializeCharacterSkills,
  increaseCharacterSkill,
  characterSkillsView,
  effectiveCharacterSkill,
  type CharacterSkillsRules,
  type CharacterSkillsState,
  type CharacterSkillId,
} from '../../shared/character/CharacterSkills'
import {
  assertCharacterDisciplinesRules,
  readTechnicalDegrees,
  increaseTechnicalDegree,
  characterDisciplinesView,
  type CharacterDisciplinesRules,
  type TechnicalDisciplineId,
} from '../../shared/character/CharacterDisciplines'

// Fixed reviewed xp_level.mes thresholds, levels 1 through 50. The level-51
// sentinel is deliberately excluded: manual page 21 says level 50, while CE's
// cap-edge control flow is not yet verified against the reference executable.
// XP saturation at 1,300,000 is an explicit development policy for this slice.
export const LEVEL_EXPERIENCE = Object.freeze([
  0, 2100, 4600, 7700, 11400, 15500, 20300, 25600, 31600, 38300, 45600, 53600, 62400, 71900, 82200, 93300, 105300,
  118200, 132000, 146700, 162500, 179300, 197200, 216300, 236500, 257900, 280600, 304600, 330000, 356800, 385100,
  414900, 446300, 479500, 514300, 551000, 589500, 630000, 672500, 717100, 764000, 813100, 864600, 918500, 975000,
  1034200, 1096200, 1161100, 1229000, 1300000,
])
export const MAX_EXPERIENCE = LEVEL_EXPERIENCE[LEVEL_EXPERIENCE.length - 1]
// arcanum-ce stat.c stat_max_values and stat_base_set clamp the bank at 56.
export const MAX_CHARACTER_POINTS = 56
export const MAX_QUEST_EXPERIENCE = 2000000000

const failure = (code = 'PROGRESSION_UNAVAILABLE', message = 'Character progression could not be safely verified') =>
  Object.assign(new Error(message), { code })
// Resources and motion readers capture Progression intrinsics at module load.
// Resolve World dispatch only for a live impact, after those owners initialize.
let originalCombatWorldRoutes: typeof import('./AuthorityOriginalSpellWorld') | undefined
const levelFor = (experience: number) => {
  let level = 1
  while (level < LEVEL_EXPERIENCE.length && experience >= LEVEL_EXPERIENCE[level]) level++
  return level
}
const numericKeys = ['experiencePoints', 'level', 'unspentPoints'] as const
const baselineKeys = [...numericKeys, 'attributes'] as const
const stateKeys = [...baselineKeys, 'history'] as const
const validCounters = (state: unknown): state is Counters =>
  record(state) &&
  integer(state.experiencePoints) &&
  state.experiencePoints >= 0 &&
  state.experiencePoints <= MAX_EXPERIENCE &&
  integer(state.level) &&
  state.level === levelFor(state.experiencePoints) &&
  integer(state.unspentPoints) &&
  state.unspentPoints >= 0 &&
  state.unspentPoints <= MAX_CHARACTER_POINTS
const validBaseline = (state: unknown): state is Baseline =>
  exactKeys(state, baselineKeys) && validCounters(state) && validAttributes(state.attributes)
const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, canonical((value as Record<string, unknown>)[key])]),
        )
      : value
function equalField(left: unknown, right: unknown): boolean {
  if (frozenAttributes.has(left as Attributes) && frozenAttributes.has(right as Attributes)) {
    const before = left as Attributes,
      after = right as Attributes
    return ATTRIBUTE_IDS.every(id => before[id] === after[id])
  }
  if (frozenSkills.has(left as CharacterSkillsState) && frozenSkills.has(right as CharacterSkillsState)) {
    const before = left as CharacterSkillsState,
      after = right as CharacterSkillsState
    return (
      before.technologyPoints === after.technologyPoints &&
      before.points.length === after.points.length &&
      before.points.every((points, index) => points === after.points[index])
    )
  }
  if (left === right && frozenScalarHistories.has(left as readonly ProgressionEvent[])) return true
  return typeof left === 'object'
    ? JSON.stringify(canonical(left)) === JSON.stringify(canonical(right))
    : left === right
}
const keysOf = (state: ProgressionState): (keyof ProgressionState)[] => [
  ...stateKeys,
  ...(Object.hasOwn(state, 'creation') ? ['creation' as const] : []),
  ...(Object.hasOwn(state, 'skills') ? ['skills' as const] : []),
  ...(Object.hasOwn(state, 'disciplines') ? ['disciplines' as const] : []),
  ...(Object.hasOwn(state, 'fatePoints') ? ['fatePoints' as const] : []),
]
const same = (left: ProgressionState | Record<string, unknown>, right: ProgressionState) =>
  keysOf(right).every(key => equalField(left[key], right[key]))
const copyHistory = (history: readonly ProgressionEvent[]): ProgressionEvent[] => history.map(event => ({ ...event }))
const copy = (state: ProgressionState): ProgressionState => ({
  experiencePoints: state.experiencePoints,
  level: state.level,
  unspentPoints: state.unspentPoints,
  attributes: copyEffectiveAttributes(state.attributes),
  history: copyHistory(state.history),
  ...(Object.hasOwn(state, 'fatePoints') ? { fatePoints: state.fatePoints } : {}),
  ...(state.disciplines ? { disciplines: readTechnicalDegrees(state.disciplines) } : {}),
  ...(state.skills
    ? { skills: { points: [...state.skills.points], technologyPoints: state.skills.technologyPoints } }
    : {}),
  ...(Object.hasOwn(state, 'creation')
    ? { creation: state.creation ? { ...state.creation, allocation: { ...state.creation.allocation } } : null }
    : {}),
})
const frozenAttributes = new WeakSet<Attributes>()
const frozenScalarHistories = new WeakSet<readonly ProgressionEvent[]>()
const frozenSkills = new WeakSet<CharacterSkillsState>()
const freezeState = (state: ProgressionState): ProgressionState => {
  const knownHistory = frozenScalarHistories.has(state.history)
  const frozen = {
    ...state,
    attributes: Object.freeze(copyEffectiveAttributes(state.attributes)),
    ...(state.skills
      ? {
          skills: Object.freeze({
            points: Object.freeze([...state.skills.points]),
            technologyPoints: state.skills.technologyPoints,
          }),
        }
      : {}),
    ...(Object.hasOwn(state, 'creation')
      ? {
          creation: state.creation
            ? Object.freeze({ ...state.creation, allocation: Object.freeze({ ...state.creation.allocation }) })
            : null,
        }
      : {}),
    history: knownHistory
      ? state.history
      : Object.freeze(copyHistory(state.history).map(event => Object.freeze(event))),
  }
  frozenAttributes.add(frozen.attributes)
  if (frozen.skills && integer(frozen.skills.technologyPoints) && frozen.skills.points.every(integer))
    frozenSkills.add(frozen.skills)
  if (
    !knownHistory &&
    frozen.history.every(event =>
      Reflect.ownKeys(event).every(key => {
        const value = Object.getOwnPropertyDescriptor(event, key)?.value
        return typeof value === 'string' || typeof value === 'number'
      }),
    )
  ) {
    frozenScalarHistories.add(frozen.history)
  }
  return frozen
}

/** The ledger's outer row is writable. Only exact own DATA with immutable
 * children minted above can share a detached projection across drafts. */
interface NeutralRead {
  readonly source: ProgressionState
  readonly view: ProgressionState
}
function neutralReadView(state: ProgressionState, previous: NeutralRead | null): NeutralRead | null {
  if (types.isProxy(state) || Object.getPrototypeOf(state) !== Object.prototype) return null
  const hasFate = Object.hasOwn(state, 'fatePoints')
  const hasSkills = Object.hasOwn(state, 'skills')
  if (Reflect.ownKeys(state).length !== stateKeys.length + Number(hasFate) + Number(hasSkills)) return null
  const experiencePoints = Object.getOwnPropertyDescriptor(state, 'experiencePoints')?.value
  const level = Object.getOwnPropertyDescriptor(state, 'level')?.value
  const unspentPoints = Object.getOwnPropertyDescriptor(state, 'unspentPoints')?.value
  const attributes = Object.getOwnPropertyDescriptor(state, 'attributes')?.value as Attributes
  const history = Object.getOwnPropertyDescriptor(state, 'history')?.value as readonly ProgressionEvent[]
  const skills = Object.getOwnPropertyDescriptor(state, 'skills')?.value as CharacterSkillsState | undefined
  const fatePoints = Object.getOwnPropertyDescriptor(state, 'fatePoints')?.value
  if (
    !integer(experiencePoints) ||
    !integer(level) ||
    !integer(unspentPoints) ||
    !frozenAttributes.has(attributes) ||
    !frozenScalarHistories.has(history) ||
    (hasSkills && (!skills || !frozenSkills.has(skills))) ||
    (hasFate && !integer(fatePoints))
  )
    return null
  const before = previous?.source
  if (
    before &&
    Object.is(before.experiencePoints, experiencePoints) &&
    Object.is(before.level, level) &&
    Object.is(before.unspentPoints, unspentPoints) &&
    before.attributes === attributes &&
    before.history === history &&
    before.skills === skills &&
    Object.is(before.fatePoints, fatePoints)
  )
    return previous
  const source = {
    experiencePoints,
    level,
    unspentPoints,
    attributes,
    history,
    ...(skills ? { skills } : {}),
    ...(hasFate ? { fatePoints } : {}),
  }
  return { source, view: copyProgressionRead(source) }
}

function copyProgressionRead(state: ProgressionState): ProgressionState {
  const span = authorityProfile.begin('character', 'Copy PC progression view')
  try {
    return Object.freeze(freezeState(copy(state)))
  } finally {
    authorityProfile.end(span)
  }
}
export const MAX_PROGRESSION_EVENTS = 256

interface Counters {
  experiencePoints: number
  level: number
  unspentPoints: number
}
interface Baseline extends Counters {
  attributes: Attributes
}
export type ProgressionEvent =
  | { kind: 'quest'; questId: string }
  | { kind: 'original-quest'; questId: number }
  | { kind: 'original-experience'; experienceId: number }
  | { kind: 'original-combat-experience'; targetId: string; credit: number }
  | { kind: 'original-fate' }
  | { kind: 'original-fate-reserve' }
  | { kind: 'original-fate-refund' }
  | { kind: 'attribute'; statId: AttributeId }
  | { kind: 'encounter'; encounterId: string }
  | { kind: 'skill'; skillId: CharacterSkillId }
  | { kind: 'discipline'; disciplineId: TechnicalDisciplineId }
export interface ProgressionState extends Baseline {
  history: readonly ProgressionEvent[]
  creation?: CreationBuild | null
  skills?: CharacterSkillsState
  disciplines?: readonly number[]
  fatePoints?: number
}
export interface QuestState {
  id: string
  status: 'absent' | 'active' | 'completed'
}
export interface BoundQuest {
  definition: { rewardExperience?: number }
  status: QuestState['status']
}
const attributeId = (value: unknown): value is AttributeId =>
  typeof value === 'string' && ATTRIBUTE_IDS.some(id => id === value)
const originalQuestId = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0x7fffffff
const sameDescriptor = (left: PropertyDescriptor | undefined, right: PropertyDescriptor | undefined) =>
  left === undefined || right === undefined
    ? left === right
    : left.value === right.value &&
      left.get === right.get &&
      left.set === right.set &&
      left.writable === right.writable &&
      left.configurable === right.configurable &&
      left.enumerable === right.enumerable
interface OriginalQuestCandidate {
  readonly state: ProgressionState
  readonly before: ProgressionState
  readonly beforeCheck: () => void
  readonly bindingCheck: () => void
  readonly fields: readonly {
    key: keyof ProgressionState
    descriptor: PropertyDescriptor | undefined
    value: unknown
  }[]
  readonly quests: readonly QuestState[]
  readonly encounters: readonly string[]
  completed: readonly number[]
  after: ProgressionState
  prepared?: ReturnType<typeof prepareExactWrites>
  applied: boolean
  finished: boolean
}
/** This explicitly authored neutral actor ledger does not read or mutate legacy
 * Critter.stats. Ordered events reproduce bank overflow at its actual moment,
 * rather than treating awards and purchases as commutative totals. */
export default class CharacterProgression {
  declare actor: ActorEntity
  declare critter: ActorEntity['critter']
  declare prototypeId: number
  declare supported: boolean
  declare baseline: Baseline | null
  declare state: ProgressionState | null
  declare rewards: Readonly<Record<string, number>> | null
  declare questStates: (() => QuestState[]) | null
  private encounterRewards: Readonly<Record<string, number>> = Object.freeze({})
  private encounterStates: () => readonly string[] = () => []
  private encountersBound = false
  private originalQuestRewards: Readonly<Record<number, number>> = Object.freeze({})
  private originalQuestStates: () => readonly number[] = () => []
  private originalQuestsBound = false
  private originalExperienceRewards: Readonly<Record<number, number>> | null = null
  private originalCombatCampaign: OriginalCampaignDefinition | null = null
  private originalFateBaseline: number | null = null
  private originalQuestCandidates = new WeakMap<ScriptTransactionDraft, OriginalQuestCandidate>()
  #lastNeutralRead: NeutralRead | null = null
  constructor(
    actor: ActorEntity,
    document: unknown = null,
    readonly creationRules: CreationRules | null = null,
    readonly skillRules: CharacterSkillsRules | null = null,
    readonly disciplineRules: CharacterDisciplinesRules | null = null,
  ) {
    this.actor = actor
    this.critter = actor.critter
    this.prototypeId = actor.base.prototype
    this.supported = this.critter?.progressionSupported === true
    if (
      document !== null &&
      document !== undefined &&
      (!exactKeys(document, ['version', 'actorId', 'profile', 'baseline']) ||
        document.version !== 2 ||
        document.actorId !== '16086.json' ||
        document.profile !== 'neutral-human' ||
        !validBaseline(document.baseline))
    ) {
      throw new Error('Authored progression rules are invalid or unsupported')
    }
    if (this.supported && (!document || actor.sourcePath !== '16086.json' || actor.base.type !== 'Pc')) {
      throw new Error('Authored actor progression requires an explicit valid baseline')
    }
    const baseline = record(document) && validBaseline(document.baseline) ? document.baseline : null
    this.baseline =
      this.supported && baseline
        ? Object.freeze({ ...baseline, attributes: Object.freeze(copyAttributes(baseline.attributes)) })
        : null
    if (
      creationRules &&
      (!this.baseline ||
        this.baseline.level !== 1 ||
        this.baseline.experiencePoints !== 0 ||
        this.baseline.unspentPoints !== 5 ||
        ATTRIBUTE_IDS.some(id => this.baseline!.attributes[id] !== 8))
    )
      throw new Error('Creation requires the original level-one five-point raw baseline')
    if (
      skillRules &&
      (!this.supported || !this.baseline || (creationRules && skillRules.baseline.points.some(value => value !== 0)))
    )
      throw new Error('Skills require supported progression and a zero-rank creation baseline')
    if (disciplineRules) {
      assertCharacterDisciplinesRules(disciplineRules)
      if (!skillRules || !this.supported || creationRules)
        throw new Error('Technical disciplines require the neutral Source skill ledger')
    }
    this.state = this.baseline
      ? freezeState({
          ...this.baseline,
          history: [],
          ...(creationRules ? { creation: null } : {}),
          ...(skillRules ? { skills: initializeCharacterSkills(skillRules) } : {}),
          ...(disciplineRules ? { disciplines: readTechnicalDegrees(disciplineRules.baseline) } : {}),
        })
      : null
    this.rewards = null
    this.questStates = null
  }

  bindQuests(quests: Map<string, BoundQuest>) {
    if (this.rewards || !(quests instanceof Map) || quests.size > 64) throw failure()
    const entries = [...quests].map(([id, quest]): [string, number] => [id, quest.definition.rewardExperience || 0])
    if (entries.some(([, reward]) => !Number.isSafeInteger(reward) || reward < 0 || reward > MAX_QUEST_EXPERIENCE))
      throw failure()
    this.rewards = Object.freeze(Object.fromEntries(entries))
    this.questStates = () => [...quests].map(([id, quest]) => ({ id, status: quest.status }))
  }

  /** Rewards are fixed content; only the combat ledger may complete an encounter. */
  bindEncounters(rewards: Readonly<Record<string, number>>, completed: () => readonly string[]) {
    if (
      this.encountersBound ||
      !record(rewards) ||
      Object.keys(rewards).length > 128 ||
      typeof completed !== 'function' ||
      Object.entries(rewards).some(
        ([id, amount]) =>
          !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(id) ||
          !integer(amount) ||
          amount < 0 ||
          amount > MAX_QUEST_EXPERIENCE,
      )
    )
      throw failure()
    this.encounterRewards = Object.freeze({ ...rewards })
    this.encounterStates = completed
    this.encountersBound = true
  }

  /** The source campaign supplies reviewed difficulty-adjusted rewards and
   * actual awarded completion IDs. Final native quest state alone is not an
   * award receipt: requested4 may be coerced to another terminal state. */
  bindOriginalQuests(rewards: Readonly<Record<number, number>>, completed: () => readonly number[]): void {
    if (
      this.originalQuestsBound ||
      !this.supported ||
      !this.baseline ||
      this.creationRules ||
      !record(rewards) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(rewards)) ||
      Object.keys(rewards).length > 65536 ||
      Reflect.ownKeys(rewards).length !== Object.keys(rewards).length ||
      typeof completed !== 'function' ||
      Object.entries(rewards).some(
        ([id, amount]) =>
          !/^(0|[1-9]\d*)$/.test(id) ||
          !originalQuestId(Number(id)) ||
          !integer(amount) ||
          amount < 0 ||
          amount > MAX_QUEST_EXPERIENCE,
      )
    )
      throw failure()
    this.originalQuestRewards = Object.freeze({ ...rewards })
    this.originalQuestStates = completed
    this.originalQuestsBound = true
  }

  /** Bind only captured source XP rows and the explicitly stored Fate cell.
   * No CharacterView or active Fate-action capability is added by this ledger. */
  bindOriginalDialogueRewards(definition: OriginalCampaignDefinition): void {
    if (
      this.originalExperienceRewards ||
      !this.supported ||
      !this.baseline ||
      this.creationRules ||
      this.actor.id !== '0' ||
      this.state?.history.length !== 0
    )
      throw failure()
    this.validateCurrent()
    const rewards = originalCampaignExperienceRewards(definition)
    if (Object.values(rewards).some(amount => !integer(amount) || amount < 0 || amount > MAX_QUEST_EXPERIENCE))
      throw failure()
    const fate = originalCampaignFateBaseline(definition),
      state = this.state!
    prepareExactWrites(
      [
        [state, 'fatePoints', fate],
        [this, 'originalExperienceRewards', rewards],
        [this, 'originalFateBaseline', fate],
        [this, 'originalCombatCampaign', definition],
      ],
      () => {
        this.validateCurrent()
      },
      () => {
        this.validateCurrent()
      },
    ).apply()
  }

  /** Detached read view for later operations in the same authoritative draft.
   * The caller owns the ScriptDraft lifetime guard. */
  stateForDraft(script?: ScriptTransactionDraft): ProgressionState | null {
    const state = script ? (this.originalQuestCandidates.get(script)?.after ?? this.state) : this.state
    if (!state) return null
    if (this.creationRules || this.disciplineRules) return Object.freeze(freezeState(copy(state)))
    const next = neutralReadView(state, this.#lastNeutralRead)
    if (!next) return copyProgressionRead(state)
    this.#lastNeutralRead = next
    return next.view
  }

  private originalCompleted(value: unknown): readonly number[] {
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    )
      void Promise.resolve(value).catch(() => {})
    if (
      !Array.isArray(value) ||
      value.length > Object.keys(this.originalQuestRewards).length ||
      value.some(id => !originalQuestId(id) || !Object.hasOwn(this.originalQuestRewards, id)) ||
      new Set(value).size !== value.length
    )
      throw failure()
    return Object.freeze([...value]) as readonly number[]
  }

  private beginOriginalCandidate(
    script: ScriptTransactionDraft,
    previousCompleted: readonly number[],
  ): OriginalQuestCandidate {
    const state = this.state!,
      before = copy(state),
      actor = this.actor,
      base = actor.base,
      critter = this.critter,
      bindings: readonly [object, PropertyKey][] = [
        [this, 'actor'],
        [this, 'critter'],
        [this, 'state'],
        [this, 'supported'],
        [this, 'prototypeId'],
        [this, 'baseline'],
        [this, 'creationRules'],
        [this, 'skillRules'],
        [this, 'disciplineRules'],
        [this, 'rewards'],
        [this, 'questStates'],
        [this, 'encounterRewards'],
        [this, 'encounterStates'],
        [this, 'originalQuestRewards'],
        [this, 'originalQuestStates'],
        [this, 'originalQuestsBound'],
        [this, 'originalExperienceRewards'],
        [this, 'originalFateBaseline'],
        [this, 'originalCombatCampaign'],
        [actor, 'id'],
        [actor, 'sourcePath'],
        [actor, 'base'],
        [actor, 'critter'],
        [base, 'type'],
        [base, 'prototype'],
        [critter, 'progressionSupported'],
      ],
      captured = bindings.map(([object, key]) => ({
        object,
        key,
        descriptor: Object.getOwnPropertyDescriptor(object, key),
        value: Reflect.get(object, key),
      })),
      fields = keysOf(state).map(key => ({
        key,
        descriptor: Object.getOwnPropertyDescriptor(state, key),
        value: state[key],
      }))
    const bindingCheck = () => {
      if (
        captured.some(
          row =>
            !sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor) ||
            Reflect.get(row.object, row.key) !== row.value,
        ) ||
        (actor.map && actor.map.entityManager.entities.get(actor.id) !== actor)
      )
        throw failure()
    }
    const beforeCheck = () => {
      bindingCheck()
      if (
        !exactKeys(state, keysOf(before)) ||
        !same(state, before) ||
        fields.some(
          row =>
            !sameDescriptor(Object.getOwnPropertyDescriptor(state, row.key), row.descriptor) ||
            state[row.key] !== row.value,
        )
      )
        throw failure()
    }
    const candidate: OriginalQuestCandidate = {
      state,
      before,
      beforeCheck,
      bindingCheck,
      fields,
      quests: this.questStates!().map(row => Object.freeze({ ...row })),
      encounters: Object.freeze([...this.encounterStates()]),
      completed: previousCompleted,
      after: freezeState(copy(state)),
      applied: false,
      finished: false,
    }
    this.originalQuestCandidates.set(script, candidate)
    const pending = candidate
    script.enlist({
      apply: () => {
        if (!pending.prepared || pending.applied || pending.finished) throw failure()
        pending.prepared.apply()
        pending.applied = true
      },
      preflightRollback: () => {
        if (pending.applied) pending.prepared!.preflight(true)
      },
      rollback: () => {
        if (pending.applied) {
          pending.prepared!.rollback()
          pending.applied = false
        }
        pending.finished = true
      },
      discard: () => {
        if (pending.applied) throw failure()
        pending.finished = true
      },
    })
    return candidate
  }

  /** Every original award in one ScriptDraft shares this ordered history and
   * one physical writer. Zero-XP awards still retain their completion event. */
  stageOriginalQuestAwards(
    script: ScriptTransactionDraft,
    questIds: readonly number[],
    candidateCompletedIds: readonly number[],
  ): void {
    script.guard(() => {
      if (
        !this.originalQuestsBound ||
        !this.supported ||
        !Array.isArray(questIds) ||
        questIds.length > MAX_PROGRESSION_EVENTS ||
        questIds.some(id => !originalQuestId(id) || !Object.hasOwn(this.originalQuestRewards, id)) ||
        new Set(questIds).size !== questIds.length
      )
        throw failure()
      const completed = this.originalCompleted(candidateCompletedIds),
        ids = [...questIds]
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate) {
        this.validateCurrent()
        const previousCompleted = this.originalCompleted(this.originalQuestStates())
        if (!ids.length) {
          if (completed.length !== previousCompleted.length || completed.some(id => !previousCompleted.includes(id)))
            throw failure()
          return
        }
        candidate = this.beginOriginalCandidate(script, previousCompleted)
      }
      candidate.beforeCheck()
      if (
        ids.some(id => candidate!.completed.includes(id)) ||
        completed.length !== candidate.completed.length + ids.length ||
        [...candidate.completed, ...ids].some(id => !completed.includes(id))
      )
        throw failure()
      const history = [
        ...copyHistory(candidate.after.history),
        ...ids.map(questId => ({ kind: 'original-quest' as const, questId })),
      ]
      candidate.after = this.expected(
        candidate.quests,
        history,
        candidate.encounters,
        candidate.after.creation,
        completed,
      )!
      candidate.completed = completed
    })
  }

  /** Native DLG XP first resolves its source reward ID, then awards the same
   * genuine non-dead PC through the host's source/effect admission. Zero and
   * missing rows are no-ops; repeated positive rows are never quest-deduped. */
  stageOriginalExperience(script: ScriptTransactionDraft, experienceId: number): void {
    script.guard(() => {
      if (!this.originalExperienceRewards || !originalQuestId(experienceId)) throw failure()
      const amount = this.originalExperienceRewards[experienceId] ?? 0
      if (amount === 0) return
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate) {
        this.validateCurrent()
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      }
      candidate.beforeCheck()
      const history = [...copyHistory(candidate.after.history), { kind: 'original-experience' as const, experienceId }]
      candidate.after = this.expected(
        candidate.quests,
        history,
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  /** Only a live selected PC impact may supply native damage credit. The
   * defining World authenticates this progression owner and consumes its
   * invocation token before this method reads a draft or reward operand. */
  stageOriginalCombatExperience(
    world: AuthorityOriginalSpellWorld,
    token: object,
    script: ScriptTransactionDraft,
  ): void {
    const routes = (originalCombatWorldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')),
      claim = routes.readAuthorityOriginalPcStrikeExperienceClaim(world, this, token, script)
    script.guard(() => {
      if (
        !this.originalCombatCampaign ||
        originalCampaignCombatExperience(this.originalCombatCampaign, claim.credit) !== claim.amount
      )
        throw failure()
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate) {
        this.validateCurrent()
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      }
      candidate.beforeCheck()
      const history = [
        ...copyHistory(candidate.after.history),
        { kind: 'original-combat-experience' as const, targetId: claim.targetId, credit: claim.credit },
      ]
      candidate.after = this.expected(
        candidate.quests,
        history,
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  /** Native FP adds one to raw stat20 and the writer clamps it to0..100.
   * Each invocation is retained in the ordered source history, including a
   * numerically saturated award; no quest receipt or CP is consumed. */
  stageOriginalFatePoint(script: ScriptTransactionDraft): void {
    script.guard(() => {
      if (!this.originalExperienceRewards || this.originalFateBaseline === null) throw failure()
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate) {
        this.validateCurrent()
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      }
      candidate.beforeCheck()
      const history = [...copyHistory(candidate.after.history), { kind: 'original-fate' as const }]
      candidate.after = this.expected(
        candidate.quests,
        history,
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  /**4F50C0 reserves one raw stat20 point;4F51B0 refunds it on cancellation.
   * Triggering4F5270 consumes only the selected flag and never calls this. */
  stageOriginalFateReservation(script: ScriptTransactionDraft, operation: 'reserve' | 'refund'): void {
    script.guard(() => {
      if (
        (operation !== 'reserve' && operation !== 'refund') ||
        !this.originalExperienceRewards ||
        this.originalFateBaseline === null
      )
        throw failure()
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate) {
        this.validateCurrent()
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      }
      candidate.beforeCheck()
      if (operation === 'reserve' && candidate.after.fatePoints! < 1)
        throw failure('INSUFFICIENT_FATE', 'Not enough Fate Points.')
      const history = [
        ...copyHistory(candidate.after.history),
        { kind: operation === 'reserve' ? ('original-fate-reserve' as const) : ('original-fate-refund' as const) },
      ]
      candidate.after = this.expected(
        candidate.quests,
        history,
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  finalizeDraft(script: ScriptTransactionDraft): void {
    const candidate = this.originalQuestCandidates.get(script)
    if (!candidate) return
    // ScriptEngine invokes host finalizers after revoking invocation methods.
    // An error here aborts preparation; an unsealed participant cannot apply.
    if (candidate.prepared || candidate.finished) throw failure()
    candidate.beforeCheck()
    const changed = keysOf(candidate.after).filter(key => !equalField(candidate.state[key], candidate.after[key])),
      writes: OwnWrite[] = changed.map(key => [candidate.state, key, candidate.after[key]])
    const afterCheck = () => {
      candidate.bindingCheck()
      if (
        !exactKeys(candidate.state, keysOf(candidate.after)) ||
        !same(candidate.state, candidate.after) ||
        candidate.fields.some(
          row =>
            !changed.includes(row.key) &&
            (!sameDescriptor(Object.getOwnPropertyDescriptor(candidate.state, row.key), row.descriptor) ||
              candidate.state[row.key] !== row.value),
        )
      )
        throw failure()
    }
    // Never read the live campaign completion ledger mid-apply/rollback.
    // The enclosing campaign participant guards that ledger independently.
    candidate.prepared = prepareExactWrites(writes, candidate.beforeCheck, afterCheck)
  }

  /** Degree and CP/TP writes join the same ordered progression participant as
   * quest rewards and nested script awards. Native equipment refresh is the
   * defining world's responsibility before this draft can commit. */
  stageDisciplinePurchase(script: ScriptTransactionDraft, disciplineId: TechnicalDisciplineId): void {
    script.guard(() => {
      this.validateCurrent()
      if (!this.disciplineRules || !this.state?.disciplines || !this.state.skills)
        throw failure('DISCIPLINES_UNAVAILABLE', 'Technical disciplines are unavailable for this character')
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate)
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      candidate.beforeCheck()
      if (candidate.after.unspentPoints < 1) throw failure('INSUFFICIENT_POINTS', 'Not enough Character Points.')
      increaseTechnicalDegree(candidate.after.disciplines!, disciplineId, candidate.after.attributes.intelligence)
      candidate.after = this.expected(
        candidate.quests,
        [...copyHistory(candidate.after.history), { kind: 'discipline', disciplineId }],
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  stageSkillPurchase(script: ScriptTransactionDraft, skillId: CharacterSkillId): void {
    script.guard(() => {
      this.validateCurrent()
      if (!this.skillRules || !this.state?.skills || this.creationRequired)
        throw failure('SKILLS_UNAVAILABLE', 'Skill advancement is unavailable')
      let candidate = this.originalQuestCandidates.get(script)
      if (candidate?.prepared || candidate?.finished) throw failure()
      if (!candidate)
        candidate = this.beginOriginalCandidate(script, this.originalCompleted(this.originalQuestStates()))
      candidate.beforeCheck()
      if (candidate.after.unspentPoints < 1) throw failure('INSUFFICIENT_POINTS', 'Not enough Character Points.')
      increaseCharacterSkill(candidate.after.skills!, skillId, candidate.after.attributes)
      candidate.after = this.expected(
        candidate.quests,
        [...copyHistory(candidate.after.history), { kind: 'skill', skillId }],
        candidate.encounters,
        candidate.after.creation,
        candidate.completed,
      )!
    })
  }

  expected(
    quests: unknown,
    history: unknown = this.state?.history,
    encounters: unknown = this.encounterStates(),
    creation: unknown = this.state?.creation,
    originalCompletedIds: unknown = this.originalQuestStates(),
  ): ProgressionState | null {
    if (!this.rewards || !Array.isArray(quests) || quests.length !== Object.keys(this.rewards).length) throw failure()
    const seen = new Set<string>(),
      completed = new Set<string>()
    for (const row of quests) {
      if (
        !exactKeys(row, ['id', 'status']) ||
        typeof row.id !== 'string' ||
        !Object.hasOwn(this.rewards, row.id) ||
        seen.has(row.id) ||
        typeof row.status !== 'string' ||
        !['absent', 'active', 'completed'].includes(row.status)
      )
        throw failure()
      seen.add(row.id)
      if (row.status === 'completed') completed.add(row.id)
    }
    if (
      !Array.isArray(encounters) ||
      encounters.length > Object.keys(this.encounterRewards).length ||
      encounters.some(id => typeof id !== 'string' || !Object.hasOwn(this.encounterRewards, id)) ||
      new Set(encounters).size !== encounters.length
    )
      throw failure()
    const completedEncounters = new Set<string>(encounters)
    const completedOriginal = new Set(this.originalCompleted(originalCompletedIds))
    if (!this.supported) {
      if (
        [...completed].some(id => this.rewards![id] > 0) ||
        [...completedEncounters].some(id => this.encounterRewards[id] > 0) ||
        [...completedOriginal].some(id => this.originalQuestRewards[id] > 0)
      )
        throw failure()
      return null
    }
    if (!Array.isArray(history) || history.length > MAX_PROGRESSION_EVENTS) throw failure()
    if (!this.baseline) throw failure()
    // Providers and completion sets were validated above. With no events or
    // completions, the neutral ledger is still its defining baseline.
    if (
      !this.creationRules &&
      !this.disciplineRules &&
      creation === undefined &&
      frozenScalarHistories.has(history) &&
      history.length === 0 &&
      !completed.size &&
      !completedEncounters.size &&
      !completedOriginal.size
    ) {
      const skills = this.skillRules ? initializeCharacterSkills(this.skillRules) : undefined,
        fatePoints = this.originalFateBaseline
      const { experiencePoints, level, unspentPoints, attributes } = this.baseline
      return freezeState({
        experiencePoints,
        level,
        unspentPoints,
        attributes: copyAttributes(attributes),
        history,
        ...(skills ? { skills } : {}),
        ...(fatePoints === null ? {} : { fatePoints }),
      })
    }
    const preview = this.creationRules && creation !== null ? previewCreation(this.creationRules, creation) : null
    if (
      this.creationRules &&
      !preview &&
      (history.length || completed.size || completedEncounters.size || completedOriginal.size)
    )
      throw failure()
    if (!this.creationRules && creation !== undefined) throw failure()
    const rewarded = new Set<string>(),
      rewardedEncounters = new Set<string>(),
      rewardedOriginal = new Set<number>()
    const raw = preview
      ? (Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 8 + preview.build.allocation[id]])) as Attributes)
      : copyAttributes(this.baseline.attributes)
    const attributes = preview ? { ...preview.attributes } : copyAttributes(this.baseline.attributes)
    const caps = preview
      ? rawCreationCaps(preview.build.race, preview.build.gender)
      : (Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 20])) as Attributes)
    const maximums = preview ? preview.maximums : caps
    let skills = this.skillRules ? initializeCharacterSkills(this.skillRules) : undefined
    if (this.disciplineRules) assertCharacterDisciplinesRules(this.disciplineRules)
    let disciplines = this.disciplineRules ? readTechnicalDegrees(this.disciplineRules.baseline) : undefined
    let experience = this.baseline.experiencePoints,
      level = this.baseline.level,
      bank = this.baseline.unspentPoints,
      fatePoints = this.originalFateBaseline
    if (preview) bank = preview.unspentPoints
    for (const event of history) {
      if (
        record(event) &&
        (event.kind === 'quest' ||
          event.kind === 'encounter' ||
          event.kind === 'original-quest' ||
          event.kind === 'original-experience' ||
          event.kind === 'original-combat-experience')
      ) {
        let reward: number
        if (event.kind === 'quest') {
          if (
            !exactKeys(event, ['kind', 'questId']) ||
            typeof event.questId !== 'string' ||
            !Object.hasOwn(this.rewards, event.questId) ||
            !completed.has(event.questId) ||
            rewarded.has(event.questId)
          )
            throw failure()
          reward = this.rewards[event.questId]
          rewarded.add(event.questId)
        } else if (event.kind === 'original-quest') {
          if (
            !exactKeys(event, ['kind', 'questId']) ||
            !originalQuestId(event.questId) ||
            !completedOriginal.has(event.questId) ||
            rewardedOriginal.has(event.questId)
          )
            throw failure()
          reward = this.originalQuestRewards[event.questId]
          rewardedOriginal.add(event.questId)
        } else if (event.kind === 'original-experience') {
          if (
            !exactKeys(event, ['kind', 'experienceId']) ||
            !originalQuestId(event.experienceId) ||
            !this.originalExperienceRewards ||
            !Object.hasOwn(this.originalExperienceRewards, event.experienceId) ||
            this.originalExperienceRewards[event.experienceId] === 0
          )
            throw failure()
          reward = this.originalExperienceRewards[event.experienceId]
        } else if (event.kind === 'original-combat-experience') {
          if (
            !exactKeys(event, ['kind', 'targetId', 'credit']) ||
            !this.originalCombatCampaign ||
            typeof event.targetId !== 'string' ||
            !event.targetId ||
            event.targetId.length > 2048 ||
            /[\x00-\x1f\x7f]/.test(event.targetId) ||
            !integer(event.credit) ||
            event.credit < 1 ||
            event.credit > 0x7fffffff
          )
            throw failure()
          reward = originalCampaignCombatExperience(this.originalCombatCampaign, event.credit)
        } else {
          if (
            !exactKeys(event, ['kind', 'encounterId']) ||
            typeof event.encounterId !== 'string' ||
            !completedEncounters.has(event.encounterId) ||
            rewardedEncounters.has(event.encounterId)
          )
            throw failure()
          reward = this.encounterRewards[event.encounterId]
          rewardedEncounters.add(event.encounterId)
        }
        experience = Math.min(MAX_EXPERIENCE, experience + reward)
        const nextLevel = levelFor(experience)
        // CE level.c 0x4A6980 grants one per gained level and one per fifth
        // level. Clamp the bank now, BEFORE later purchase events spend it.
        bank = Math.min(
          MAX_CHARACTER_POINTS,
          bank + nextLevel - level + Math.floor(nextLevel / 5) - Math.floor(level / 5),
        )
        level = nextLevel
      } else if (record(event) && event.kind === 'original-fate') {
        if (!exactKeys(event, ['kind']) || !this.originalExperienceRewards || fatePoints === null) throw failure()
        fatePoints = Math.min(100, fatePoints + 1)
      } else if (record(event) && (event.kind === 'original-fate-reserve' || event.kind === 'original-fate-refund')) {
        if (
          !exactKeys(event, ['kind']) ||
          !this.originalExperienceRewards ||
          fatePoints === null ||
          (event.kind === 'original-fate-reserve' && fatePoints < 1)
        )
          throw failure()
        fatePoints = event.kind === 'original-fate-reserve' ? fatePoints - 1 : Math.min(100, fatePoints + 1)
      } else if (record(event) && event.kind === 'attribute') {
        if (
          !exactKeys(event, ['kind', 'statId']) ||
          !attributeId(event.statId) ||
          raw[event.statId] >= caps[event.statId] ||
          attributes[event.statId] >= maximums[event.statId] ||
          bank < 1
        )
          throw failure()
        raw[event.statId]++
        attributes[event.statId] = preview
          ? effectiveCreationAttributes(preview.build.race, preview.build.gender, raw)[event.statId]
          : raw[event.statId]
        bank--
      } else if (record(event) && event.kind === 'skill') {
        if (!exactKeys(event, ['kind', 'skillId']) || !skills || typeof event.skillId !== 'string' || bank < 1)
          throw failure()
        skills = increaseCharacterSkill(skills, event.skillId as CharacterSkillId, attributes)
        bank--
      } else if (record(event) && event.kind === 'discipline') {
        if (!exactKeys(event, ['kind', 'disciplineId']) || !disciplines || !skills || bank < 1) throw failure()
        disciplines = increaseTechnicalDegree(
          disciplines,
          event.disciplineId as TechnicalDisciplineId,
          attributes.intelligence,
        )
        skills = Object.freeze({ points: skills.points, technologyPoints: Math.min(210, skills.technologyPoints + 1) })
        bank--
      } else throw failure()
    }
    if (
      rewarded.size !== completed.size ||
      rewardedEncounters.size !== completedEncounters.size ||
      rewardedOriginal.size !== completedOriginal.size
    )
      throw failure()
    return freezeState({
      experiencePoints: experience,
      level,
      unspentPoints: bank,
      attributes,
      history: history as ProgressionEvent[],
      ...(skills ? { skills } : {}),
      ...(disciplines ? { disciplines } : {}),
      ...(fatePoints === null ? {} : { fatePoints }),
      ...(this.creationRules ? { creation: preview?.build ?? null } : {}),
    })
  }

  validateCurrent() {
    const expected = this.expected(this.questStates?.(), this.state?.history)
    if (
      this.supported &&
      (this.actor.sourcePath !== '16086.json' ||
        this.actor.base.type !== 'Pc' ||
        this.actor.base.prototype !== this.prototypeId ||
        this.actor.critter !== this.critter ||
        this.critter.progressionSupported !== true ||
        !exactKeys(this.state, [
          ...stateKeys,
          ...(this.creationRules ? ['creation'] : []),
          ...(this.skillRules ? ['skills'] : []),
          ...(this.disciplineRules ? ['disciplines'] : []),
          ...(this.originalFateBaseline === null ? [] : ['fatePoints']),
        ]) ||
        !validCounters(this.state) ||
        !(this.creationRules
          ? validEffectiveAttributes(this.state!.attributes)
          : validAttributes(this.state!.attributes)) ||
        !expected ||
        !same(this.state, expected))
    )
      throw failure()
    if (!this.supported && this.state !== null) throw failure()
    return expected
  }

  view() {
    this.validateCurrent()
    if (!this.supported)
      return { kind: 'character', supported: false } as {
        kind: 'character'
        supported: false
        experiencePoints?: never
        level?: never
        unspentPoints?: never
        identity?: never
        nextLevelExperience?: never
        attributes?: never
        derived?: never
      }
    const state = this.state!
    const maximums = state.creation ? creationMaximums(state.creation.race, state.creation.gender) : null
    return {
      kind: 'character',
      supported: true,
      experiencePoints: state.experiencePoints,
      level: state.level,
      unspentPoints: state.unspentPoints,
      ...(state.creation && this.creationRules
        ? { identity: creationIdentity(this.creationRules, state.creation) }
        : {}),
      nextLevelExperience: state.level === LEVEL_EXPERIENCE.length ? null : LEVEL_EXPERIENCE[state.level],
      attributes: ATTRIBUTES.map(({ id, label }) => {
        const cap = maximums?.[id] ?? 20,
          maximum = state.attributes[id] >= cap,
          affordable = state.unspentPoints >= 1
        return {
          id,
          label,
          value: state.attributes[id],
          maximum: cap,
          pointCost: 1,
          canIncrease: !this.creationRequired && !maximum && affordable,
          ...(maximum
            ? { reason: 'Attribute is at its maximum.' }
            : !affordable
              ? { reason: 'Not enough Character Points.' }
              : {}),
        }
      }),
      derived: this.derivedStats(state),
      ...(state.disciplines
        ? {
            disciplines: characterDisciplinesView(
              state.disciplines,
              state.attributes.intelligence,
              state.unspentPoints,
            ),
          }
        : {}),
      ...(state.skills
        ? {
            skills: characterSkillsView(state.skills, state.attributes, {
              unspentPoints: state.unspentPoints,
              creationRequired: this.creationRequired,
              modifiers: this.traits(state)?.skills,
            }),
          }
        : {}),
    }
  }

  writes(expected: ProgressionState): OwnWrite[] {
    const state = this.state!
    return keysOf(expected)
      .filter(key => !equalField(state[key], expected[key]))
      .map(key => [state, key, expected[key]])
  }

  transitionWrites(questId: string, status: 'active' | 'completed'): OwnWrite[] {
    this.validateCurrent()
    const quests = this.questStates!(),
      quest = quests.find(quest => quest.id === questId)
    if (
      !quest ||
      (status === 'completed' ? quest.status !== 'active' : status !== 'active' || quest.status !== 'absent')
    )
      throw failure()
    quest.status = status
    const history = this.supported ? copyHistory(this.state!.history) : null
    if (this.supported && status === 'completed') history!.push({ kind: 'quest', questId })
    const expected = this.expected(quests, history)
    return this.supported ? this.writes(expected!) : []
  }

  purchaseWrites(statId: unknown): OwnWrite[] {
    this.validateCurrent()
    if (!this.supported) throw failure()
    if (this.creationRequired)
      throw failure('CREATION_REQUIRED', 'Create a character before spending points in the world')
    if (!attributeId(statId)) throw failure('INVALID_COMMAND', 'Choose a supported base attribute')
    const build = this.state!.creation,
      cap = build ? creationMaximums(build.race, build.gender)[statId] : 20
    if (this.state!.attributes[statId] >= cap) throw failure('ATTRIBUTE_AT_MAX', 'Attribute is at its maximum.')
    if (this.state!.unspentPoints < 1) throw failure('INSUFFICIENT_POINTS', 'Not enough Character Points.')
    const history = [...copyHistory(this.state!.history), { kind: 'attribute', statId }]
    return this.writes(this.expected(this.questStates!(), history)!)
  }

  skillPurchaseWrites(skillId: CharacterSkillId): OwnWrite[] {
    this.validateCurrent()
    if (!this.supported || !this.skillRules || !this.state?.skills)
      throw failure('SKILLS_UNAVAILABLE', 'Skill advancement is unavailable for this character')
    if (this.creationRequired)
      throw failure('CREATION_REQUIRED', 'Create a character before spending points in the world')
    if (this.state.unspentPoints < 1) throw failure('INSUFFICIENT_POINTS', 'Not enough Character Points.')
    // Rank admission is checked before adding the debit to ordered history.
    increaseCharacterSkill(this.state.skills, skillId, this.state.attributes)
    const history = [...copyHistory(this.state.history), { kind: 'skill' as const, skillId }]
    return this.writes(this.expected(this.questStates!(), history)!)
  }

  effectiveSkill(skillId: CharacterSkillId, state: ProgressionState | null = this.state): number | null {
    return state?.skills
      ? effectiveCharacterSkill(state.skills, skillId, state.attributes, this.traits(state)?.skills)
      : null
  }

  encounterWrites(encounterId: string): OwnWrite[] {
    return this.encounterWritesBatch([encounterId])
  }

  encounterWritesBatch(encounterIds: readonly string[]): OwnWrite[] {
    this.validateCurrent()
    const completed = this.encounterStates()
    if (
      !Array.isArray(encounterIds) ||
      !encounterIds.length ||
      new Set(encounterIds).size !== encounterIds.length ||
      encounterIds.some(id => !Object.hasOwn(this.encounterRewards, id) || completed.includes(id))
    )
      throw failure()
    if (!this.supported) {
      if (encounterIds.some(id => this.encounterRewards[id] !== 0)) throw failure()
      return []
    }
    return this.writes(
      this.expected(
        this.questStates!(),
        [
          ...copyHistory(this.state!.history),
          ...encounterIds.map(encounterId => ({ kind: 'encounter' as const, encounterId })),
        ],
        [...completed, ...encounterIds],
      )!,
    )
  }

  checkpointState() {
    this.validateCurrent()
    return this.supported ? copy(this.state!) : null
  }

  /** Capacity is owned by the same verified character ledger as purchases. */
  carryCapacity(): number | null {
    const state = this.validateCurrent()
    return state ? this.derivedStats(state).carryWeight : null
  }

  /** An infallible projection of the already committed character ledger. */
  combatStats(): ProgressionState | null {
    return this.state ? copy(this.state) : null
  }

  checkpointCandidate(
    state: unknown,
    quests: unknown,
    encounters: unknown = this.encounterStates(),
    originalCompletedIds: unknown = this.originalQuestStates(),
  ): ProgressionState | null {
    const expected = this.expected(
      quests,
      record(state) ? state.history : undefined,
      encounters,
      record(state) ? state.creation : undefined,
      originalCompletedIds,
    )
    if (this.supported) {
      this.validateCurrent()
      if (
        !exactKeys(state, [
          ...stateKeys,
          ...(this.creationRules ? ['creation'] : []),
          ...(this.skillRules ? ['skills'] : []),
          ...(this.disciplineRules ? ['disciplines'] : []),
          ...(this.originalFateBaseline === null ? [] : ['fatePoints']),
        ]) ||
        !validCounters(state) ||
        !(this.creationRules ? validEffectiveAttributes(state.attributes) : validAttributes(state.attributes)) ||
        !Array.isArray(state.history) ||
        !expected ||
        !same(state, expected)
      )
        throw failure()
      return expected
    }
    if (state !== null || expected !== null) throw failure()
    return null
  }

  checkpointCarryCapacity(
    state: unknown,
    quests: unknown,
    encounters: unknown = this.encounterStates(),
    originalCompletedIds: unknown = this.originalQuestStates(),
  ): number | null {
    const candidate = this.checkpointCandidate(state, quests, encounters, originalCompletedIds)
    return candidate ? this.derivedStats(candidate).carryWeight : null
  }

  checkpointWrites(
    state: unknown,
    quests: unknown,
    encounters: unknown = this.encounterStates(),
    originalCompletedIds: unknown = this.originalQuestStates(),
  ): OwnWrite[] {
    const expected = this.checkpointCandidate(state, quests, encounters, originalCompletedIds)
    return expected ? keysOf(expected).map(key => [this.state!, key, expected[key]]) : []
  }

  get creationRequired(): boolean {
    return this.creationRules !== null && this.state?.creation === null
  }
  creationView(): CreationView {
    this.validateCurrent()
    return this.creationRules
      ? {
          kind: 'creation',
          supported: true,
          required: this.creationRequired,
          choices: creationChoices(this.creationRules),
          identity: this.state?.creation ? creationIdentity(this.creationRules, this.state.creation) : null,
        }
      : { kind: 'creation', supported: false }
  }
  previewCreation(build: unknown) {
    this.validateCurrent()
    if (!this.creationRules || !this.creationRequired)
      throw failure('CREATION_UNAVAILABLE', 'This character has already entered the world')
    return previewCreation(this.creationRules, build)
  }
  creationWrites(build: unknown): OwnWrite[] {
    const preview = this.previewCreation(build)
    return this.writes(this.expected(this.questStates!(), [], [], preview.build)!)
  }
  derivedStats(state: Pick<ProgressionState, 'attributes' | 'level' | 'creation'>) {
    return state.creation
      ? deriveCreatedStats(state.attributes, state.level)
      : deriveNeutralStats(state.attributes, state.level)
  }
  traits(state: ProgressionState | null = this.state) {
    return state?.creation ? creationTraits(state.creation.race, state.creation.gender, state.attributes) : null
  }
  creationAppearance() {
    const build = this.state?.creation
    const appearance = build
      ? this.creationRules?.appearances.find(row => row.race === build.race && row.gender === build.gender)
      : null
    return appearance
      ? { body: appearance.body, gender: appearance.artGender, artIdentityVersion: 1 as const }
      : undefined
  }

  clear() {
    this.state = null
    this.#lastNeutralRead = null
    this.rewards = null
    this.questStates = null
    this.encounterRewards = Object.freeze({})
    this.encounterStates = () => []
    this.originalQuestRewards = Object.freeze({})
    this.originalQuestStates = () => []
    this.originalQuestsBound = false
    this.originalExperienceRewards = null
    this.originalFateBaseline = null
    this.originalQuestCandidates = new WeakMap()
  }
}
