// SPDX-License-Identifier: GPL-3.0-or-later
import {
  dialogueFailure,
  dialogueInteger,
  freezeDialogue,
  ORIGINAL_DIALOGUE_CORE_LIMITS,
  type DialogueCondition,
  type DialogueEffect,
  type DialogueNpcRow,
  type DialoguePcRow,
  type DialogueTarget,
  type OriginalDialogueProgram,
} from './OriginalDialogueSyntax'

/** Reviewed host facts, not fallback derivations. Names are original NAME IDs,
 * not prototypes. Inventory scopes and active followers are resolved by the
 * host, including substituted inventory and original follower enumeration. */
export interface OriginalDialogueFacts {
  /** The IQ used by original reply selection, after native dumbness rules. */
  readonly intelligence: number
  readonly gender: 0 | 1
  readonly charisma: number
  /** Effective original stat16. Required only for MA/TA gates; absence never
   * implies neutral aptitude. TA compares its negation, not technology points. */
  readonly magicTechAptitude?: number
  /** Character quest getters, native skill IDs0..15 and packed training tiers.
   * Each queried original numeric ID must be an own, reviewed entry. */
  readonly questStates?: Readonly<Record<number, number>>
  readonly skillLevels?: Readonly<Record<number, number>>
  readonly skillTraining?: Readonly<Record<number, number>>
  /** Same-draft original globals and the speaking object's Dialog9 header.
   * Missing GF entries never imply false; LC requires all four byte cells. */
  readonly globalVariables?: Readonly<Record<number, number>>
  readGlobalVariable?(variableId: number): number
  readonly globalFlags?: Readonly<Record<number, 0 | 1>>
  /** Lazy alternative bound to the same authoritative draft. When supplied,
   * an invalid result faults rather than falling back to the table. */
  readGlobalFlag?(flagId: number): 0 | 1
  readonly dialogueCounters?: readonly [number, number, number, number]
  readonly storyState?: number
  /** Native PC plus eligible followers, resolved in the current host draft. */
  readonly partyGold?: number
  readonly reaction: number
  readonly dialogueFlags: number
  readonly met: boolean
  readonly waiting: boolean
  readonly raceIndex: number
  readonly areaId: number
  readonly pcAndFollowerItemNames: readonly number[]
  readonly npcAndSubstituteItemNames: readonly number[]
  /** Trusted, synchronous lazy native lookup. Positive NAME searches the PC
   * then direct followers; negative NAME searches the NPC then its eligible
   * substitute. The world service supplies the actual candidate semantics. */
  inventoryHasName?(signedName: number): boolean
  readonly activeFollowers: readonly { readonly nameId: number; readonly mindControlled: boolean }[]
}
export interface DialogueAcceptanceToken {
  readonly generation: number
  readonly visit: number
  readonly npcLine: number | null
}
export interface OriginalDialogueSessionState {
  readonly dialogueId: number
  readonly sourceProfile: string
  readonly sourceSha256: string
  readonly generation: number
  readonly visit: number
  readonly phase:
    | 'idle'
    | 'entry-pending'
    | 'ready'
    | 'reply-pending'
    | 'refused'
    | 'continuation'
    | 'host-action'
    | 'closed'
  readonly npcLine: number | null
  readonly offeredOptions: readonly number[]
  readonly selectedOption: number | null
  readonly pending: DialogueTarget | null
}
export interface OriginalDialoguePage {
  readonly npc: DialogueNpcRow
  readonly options: readonly DialoguePcRow[]
}
export interface OriginalDialogueEntryPlan {
  readonly expected: DialogueAcceptanceToken
  readonly acceptance: DialogueAcceptanceToken
  readonly candidate: OriginalDialogueSessionState
  readonly npc: DialogueNpcRow
  readonly effects: readonly DialogueEffect[]
}
export interface OriginalDialogueReplyPlan {
  readonly expected: DialogueAcceptanceToken
  readonly acceptance: DialogueAcceptanceToken
  readonly candidate: OriginalDialogueSessionState
  readonly option: DialoguePcRow
  readonly effects: readonly DialogueEffect[]
  readonly ordinaryContinuation: DialogueTarget
}
export type DialogueAdmissionOutcome = Readonly<
  { kind: 'admitted' } | { kind: 'refused'; code: 1 | 2 | 3 | 4 | 5 | 6 | 7 }
>
export type DialogueExpertTrainingOutcome = Readonly<
  | { kind: 'expert-training'; admitted: true }
  | { kind: 'expert-training'; admitted: false; reason: 'insufficient-skill' | 'not-apprentice' }
>
export type DialogueReplyOutcome = DialogueAdmissionOutcome | DialogueExpertTrainingOutcome
export type OriginalDialogueContinuation =
  | Readonly<{ kind: 'target'; target: DialogueTarget }>
  | Readonly<{
      kind: 'admission-refused'
      operation: 'join' | 'unwait'
      code: 1 | 2 | 3 | 4 | 5 | 6 | 7
      acknowledge: DialogueTarget
    }>
  | Readonly<{
      kind: 'expert-training-refused'
      reason: 'insufficient-skill' | 'not-apprentice'
      acknowledge: DialogueTarget
    }>
  | Readonly<{
      kind: 'host-action'
      action: 'barter' | 'npc-sheet' | 'healing' | 'story'
      automaticContinuation: false
      ordinaryContinuation: DialogueTarget
    }>
  | Readonly<{
      kind: 'host-action'
      action: 'training'
      skillIds: readonly number[]
      automaticContinuation: false
      ordinaryContinuation: DialogueTarget
    }>
  | Readonly<{
      kind: 'host-action'
      action: 'float-line'
      line: number
      afterSpeech: 'close'
      automaticContinuation: false
      ordinaryContinuation: DialogueTarget
    }>
export interface OriginalDialogueResolution {
  readonly candidate: OriginalDialogueSessionState
  readonly continuation: OriginalDialogueContinuation
}
const counter = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < Number.MAX_SAFE_INTEGER
const name = (value: unknown): value is number => dialogueInteger(value) && value >= 0
function facts(value: OriginalDialogueFacts): void {
  const names = (rows: readonly number[]) => Array.isArray(rows) && rows.length <= 65536 && rows.every(name)
  if (
    !value ||
    ![value.intelligence, value.charisma, value.reaction, value.areaId].every(dialogueInteger) ||
    !name(value.raceIndex) ||
    (value.gender !== 0 && value.gender !== 1) ||
    !Number.isSafeInteger(value.dialogueFlags) ||
    value.dialogueFlags < 0 ||
    value.dialogueFlags > 0xffffffff ||
    typeof value.met !== 'boolean' ||
    typeof value.waiting !== 'boolean' ||
    !names(value.pcAndFollowerItemNames) ||
    !names(value.npcAndSubstituteItemNames) ||
    !Array.isArray(value.activeFollowers) ||
    value.activeFollowers.length > 65536 ||
    value.activeFollowers.some(row => !row || !name(row.nameId) || typeof row.mindControlled !== 'boolean')
  ) {
    dialogueFailure('INVALID_FACTS', 'Dialogue selection requires explicit reviewed host facts')
  }
}
function sourceValue(
  table: Readonly<Record<number, number>> | undefined,
  id: number,
  maximum: number,
  label: string,
  diagnostic: DialogueCondition['diagnostic'],
): number {
  if (
    !table ||
    typeof table !== 'object' ||
    Array.isArray(table) ||
    !Object.hasOwn(table, id) ||
    !dialogueInteger(table[id]) ||
    table[id]! < 0 ||
    table[id]! > maximum
  ) {
    return dialogueFailure(
      'INVALID_FACTS',
      `${label}${id} requires an own reviewed source value0..${maximum}`,
      diagnostic,
    )
  }
  return table[id]!
}
function compare(actual: number, expected: number, comparison: 'equal' | 'at-least' | 'at-most'): boolean {
  return comparison === 'equal'
    ? actual === expected
    : comparison === 'at-least'
      ? actual >= expected
      : actual <= expected
}
function condition(value: DialogueCondition, state: OriginalDialogueFacts): boolean {
  switch (value.kind) {
    case 'charisma':
    case 'reaction': {
      const actual = value.kind === 'charisma' ? state.charisma : state.reaction
      return value.comparison === 'at-least' ? actual >= value.value : actual <= value.value
    }
    case 'magic-aptitude':
    case 'tech-aptitude': {
      if (!dialogueInteger(state.magicTechAptitude))
        return dialogueFailure('INVALID_FACTS', 'MA/TA requires reviewed effective original stat16', value.diagnostic)
      const actual = value.kind === 'magic-aptitude' ? state.magicTechAptitude : -state.magicTechAptitude
      return value.comparison === 'at-least' ? actual >= value.value : actual <= value.value
    }
    case 'quest-state':
      return compare(
        sourceValue(state.questStates, value.questId, 6, 'Quest', value.diagnostic),
        value.value,
        value.comparison,
      )
    case 'skill-level':
    case 'skill-training':
      return compare(
        sourceValue(
          value.kind === 'skill-level' ? state.skillLevels : state.skillTraining,
          value.skillId,
          value.kind === 'skill-level' ? 20 : 3,
          value.kind === 'skill-level' ? 'Effective basic skill' : 'Basic training',
          value.diagnostic,
        ),
        value.value,
        value.comparison,
      )
    case 'global-variable': {
      let actual: unknown
      if (state.readGlobalVariable !== undefined) {
        if (typeof state.readGlobalVariable !== 'function')
          return dialogueFailure(
            'INVALID_FACTS',
            'GV requires a synchronous original variable reader',
            value.diagnostic,
          )
        actual = state.readGlobalVariable(value.variableId)
        if (
          actual &&
          ['object', 'function'].includes(typeof actual) &&
          typeof Reflect.get(actual as object, 'then') === 'function'
        ) {
          void Promise.resolve(actual).catch(() => {})
          return dialogueFailure(
            'INVALID_FACTS',
            'GV original variable reader must finish synchronously',
            value.diagnostic,
          )
        }
      } else if (
        state.globalVariables &&
        typeof state.globalVariables === 'object' &&
        !Array.isArray(state.globalVariables) &&
        Object.hasOwn(state.globalVariables, value.variableId)
      )
        actual = state.globalVariables[value.variableId]
      if (!dialogueInteger(actual))
        return dialogueFailure('INVALID_FACTS', 'GV requires an own reviewed signed source value', value.diagnostic)
      return actual === value.value
    }
    case 'global-flag': {
      if (state.readGlobalFlag !== undefined) {
        if (typeof state.readGlobalFlag !== 'function')
          return dialogueFailure('INVALID_FACTS', 'GF requires a synchronous original flag reader', value.diagnostic)
        const result: unknown = state.readGlobalFlag(value.flagId)
        if (
          result &&
          ['object', 'function'].includes(typeof result) &&
          typeof Reflect.get(result as object, 'then') === 'function'
        ) {
          void Promise.resolve(result).catch(() => {})
          return dialogueFailure('INVALID_FACTS', 'GF original flag reader must finish synchronously', value.diagnostic)
        }
        if (result !== 0 && result !== 1)
          return dialogueFailure('INVALID_FACTS', 'GF original flag reader must return0/1', value.diagnostic)
        return result === value.value
      }
      return sourceValue(state.globalFlags, value.flagId, 1, 'Global flag', value.diagnostic) === value.value
    }
    case 'local-counter': {
      const counters = state.dialogueCounters
      if (
        !Array.isArray(counters) ||
        counters.length !== 4 ||
        [0, 1, 2, 3].some(
          index =>
            !Object.hasOwn(counters, index) ||
            !dialogueInteger(counters[index]) ||
            counters[index]! < 0 ||
            counters[index]! > 255,
        )
      ) {
        return dialogueFailure('INVALID_FACTS', 'LC requires the four reviewed Dialog9 byte counters', value.diagnostic)
      }
      return counters[value.counter] === value.value
    }
    case 'story-state':
    case 'party-money': {
      const actual = value.kind === 'story-state' ? state.storyState : state.partyGold
      if (!dialogueInteger(actual) || (value.kind === 'story-state' && actual < 0))
        return dialogueFailure(
          'INVALID_FACTS',
          `${value.kind} requires an explicit reviewed source value`,
          value.diagnostic,
        )
      return compare(actual, value.value, value.comparison)
    }
    case 'local-flag':
      return ((state.dialogueFlags >>> value.flag) & 1) === value.value
    case 'met':
      return state.met === value.value
    case 'waiting':
      return state.waiting === value.value
    case 'inventory-name': {
      if (state.inventoryHasName !== undefined) {
        if (typeof state.inventoryHasName !== 'function')
          return dialogueFailure('INVALID_FACTS', 'IN/NI requires a synchronous native NAME lookup', value.diagnostic)
        const result: unknown = state.inventoryHasName(
          value.scope === 'pc-and-followers' ? value.nameId : -value.nameId,
        )
        if (
          result &&
          ['object', 'function'].includes(typeof result) &&
          typeof Reflect.get(result as object, 'then') === 'function'
        ) {
          void Promise.resolve(result).catch(() => {})
          return dialogueFailure(
            'INVALID_FACTS',
            'IN/NI native NAME lookup must finish synchronously',
            value.diagnostic,
          )
        }
        if (typeof result !== 'boolean')
          return dialogueFailure('INVALID_FACTS', 'IN/NI native NAME lookup must return a boolean', value.diagnostic)
        return result === value.present
      }
      return (
        (value.scope === 'pc-and-followers' ? state.pcAndFollowerItemNames : state.npcAndSubstituteItemNames).includes(
          value.nameId,
        ) === value.present
      )
    }
    case 'party-name':
      return state.activeFollowers.some(row => !row.mindControlled && row.nameId === value.nameId) === value.present
    case 'race':
      return (state.raceIndex + 1 === value.value) === value.equal
    case 'area':
      return (state.areaId === value.value) === value.equal
  }
}
export function evaluateOriginalDialogueConditions(
  conditions: readonly DialogueCondition[],
  state: OriginalDialogueFacts,
): boolean {
  facts(state)
  return conditions.every(value => condition(value, state))
}
/** Original0x415BA0 ET: read native basic/technical skill and training, compare expert
 * threshold9 first, then apprentice tier1. This admits the source branch; it
 * does not grant training or debit money. Those are later source effects. */
export function evaluateOriginalDialogueExpertTraining(
  effect: Extract<DialogueEffect, { kind: 'expert-training' }>,
  state: OriginalDialogueFacts,
): DialogueExpertTrainingOutcome {
  facts(state)
  if (
    !effect ||
    effect.kind !== 'expert-training' ||
    !Number.isInteger(effect.skillId) ||
    effect.skillId < 0 ||
    effect.skillId > 15
  )
    return dialogueFailure('INVALID_OUTCOME', 'Expected a native skill0..15 ET request', effect?.diagnostic)
  const level = sourceValue(
    state.skillLevels,
    effect.skillId,
    20,
    effect.skillId < 12 ? 'Effective basic skill' : 'Effective technical skill',
    effect.diagnostic,
  )
  const training = sourceValue(
    state.skillTraining,
    effect.skillId,
    3,
    effect.skillId < 12 ? 'Basic training' : 'Technical training',
    effect.diagnostic,
  )
  return freezeDialogue(
    level < 9
      ? { kind: 'expert-training', admitted: false, reason: 'insufficient-skill' }
      : training < 1
        ? { kind: 'expert-training', admitted: false, reason: 'not-apprentice' }
        : { kind: 'expert-training', admitted: true },
  )
}
function npc(program: OriginalDialogueProgram, line: number): DialogueNpcRow {
  const row = program.records.find(row => row.id === line)
  if (row?.kind !== 'npc')
    return dialogueFailure('INVALID_TARGET', `Dialogue entry${line} is not an NPC line`, row?.diagnostic)
  return row
}
function eligible(row: DialoguePcRow, state: OriginalDialogueFacts): boolean {
  return (
    (row.gender === null || row.gender === state.gender) &&
    (row.iq < 0 ? state.intelligence <= -row.iq : state.intelligence >= row.iq) &&
    row.conditions.every(value => condition(value, state))
  )
}
/** Original0x414F50: scan numeric source order until the next NPC and stop
 * after five accepted options, not after five inspected source records. */
export function selectOriginalDialogueResponses(
  program: OriginalDialogueProgram,
  line: number,
  state: OriginalDialogueFacts,
): readonly DialoguePcRow[] {
  facts(state)
  npc(program, line)
  const selected: DialoguePcRow[] = [],
    start = program.records.findIndex(row => row.id === line)
  for (let index = start + 1; index < program.records.length; index++) {
    const row = program.records[index]!
    if (row.kind === 'npc') break
    if (eligible(row, state)) selected.push(row)
    if (selected.length === ORIGINAL_DIALOGUE_CORE_LIMITS.responses) break
  }
  return Object.freeze(selected)
}
export function originalDialogueToken(state: OriginalDialogueSessionState): DialogueAcceptanceToken {
  return freezeDialogue({ generation: state.generation, visit: state.visit, npcLine: state.npcLine })
}
function state(program: OriginalDialogueProgram, value: OriginalDialogueSessionState): void {
  if (
    !value ||
    value.dialogueId !== program.id ||
    value.sourceProfile !== program.sourceProfile ||
    value.sourceSha256 !== program.sourceSha256 ||
    !counter(value.generation) ||
    !counter(value.visit) ||
    !['idle', 'entry-pending', 'ready', 'reply-pending', 'refused', 'continuation', 'host-action', 'closed'].includes(
      value.phase,
    ) ||
    !Array.isArray(value.offeredOptions) ||
    value.offeredOptions.length > 5 ||
    new Set(value.offeredOptions).size !== value.offeredOptions.length ||
    value.offeredOptions.some(id => !name(id)) ||
    (value.phase !== 'ready' && value.offeredOptions.length !== 0) ||
    (value.phase === 'reply-pending' || value.phase === 'host-action'
      ? !name(value.selectedOption)
      : value.selectedOption !== null) ||
    (value.phase === 'idle' || value.phase === 'closed'
      ? value.npcLine !== null || value.pending !== null
      : !name(value.npcLine) || value.visit < 1)
  )
    return dialogueFailure('STALE_SESSION', 'Session does not match the original dialogue program')
  if (value.npcLine !== null) {
    npc(program, value.npcLine)
    const start = program.records.findIndex(row => row.id === value.npcLine)
    const available: number[] = []
    for (let index = start + 1; index < program.records.length; index++) {
      const row = program.records[index]!
      if (row.kind === 'npc') break
      available.push(row.id)
    }
    if (value.offeredOptions.some(id => !available.includes(id)))
      dialogueFailure('STALE_SESSION', 'Session options do not belong to this NPC visit')
    if (value.selectedOption !== null && !available.includes(value.selectedOption))
      dialogueFailure('STALE_SESSION', 'Selected response does not belong to this NPC visit')
  }
  if (['continuation', 'refused', 'host-action'].includes(value.phase)) {
    const pending = value.pending
    if (
      !pending ||
      (pending.kind !== 'close' && pending.kind !== 'dialogue-line' && pending.kind !== 'script-entry') ||
      (pending.kind === 'dialogue-line' &&
        (!name(pending.line) || !program.records.some(row => row.kind === 'npc' && row.id === pending.line))) ||
      (pending.kind === 'script-entry' && (!name(pending.entryLine) || pending.entryLine === 0))
    )
      dialogueFailure('STALE_SESSION', 'Session continuation is invalid')
    if (value.phase === 'host-action') {
      const option = program.records.find(row => row.id === value.selectedOption)! as DialoguePcRow
      if (!hostAction(option) || JSON.stringify(pending) !== JSON.stringify(option.target))
        dialogueFailure('STALE_SESSION', 'Host action differs from the retained original response', option.diagnostic)
    }
  } else if (value.pending !== null) dialogueFailure('STALE_SESSION', 'Session has an unexpected continuation')
}
function accept(current: OriginalDialogueSessionState, expected: DialogueAcceptanceToken): void {
  if (
    !expected ||
    current.generation !== expected.generation ||
    current.visit !== expected.visit ||
    current.npcLine !== expected.npcLine
  )
    dialogueFailure('STALE_SESSION', 'Generation or NPC visit was already consumed')
}
function next(
  current: OriginalDialogueSessionState,
  changes: Partial<OriginalDialogueSessionState>,
): OriginalDialogueSessionState {
  if (!counter(current.generation + 1)) return dialogueFailure('STALE_SESSION', 'Session generation budget exceeded')
  return freezeDialogue({ ...current, generation: current.generation + 1, ...changes })
}
export function createOriginalDialogueSession(program: OriginalDialogueProgram): OriginalDialogueSessionState {
  return freezeDialogue({
    dialogueId: program.id,
    sourceProfile: program.sourceProfile,
    sourceSha256: program.sourceSha256,
    generation: 0,
    visit: 0,
    phase: 'idle',
    npcLine: null,
    offeredOptions: [],
    selectedOption: null,
    pending: null,
  })
}
/** Stage effects once for this visit. The host compares expected before
 * accepting candidate and atomically applies its own effect draft. These
 * deterministic counters are replay guards, not network credentials. */
export function beginOriginalDialogueEntry(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  line: number,
): OriginalDialogueEntryPlan {
  state(program, current)
  if (
    current.phase !== 'idle' &&
    !(current.phase === 'continuation' && current.pending?.kind === 'dialogue-line' && current.pending.line === line)
  )
    dialogueFailure('STALE_SESSION', 'Entry requires a new session or its selected DLG continuation')
  if (!counter(current.visit + 1)) dialogueFailure('STALE_SESSION', 'NPC visit budget exceeded')
  const row = npc(program, line),
    candidate = next(current, {
      phase: 'entry-pending',
      visit: current.visit + 1,
      npcLine: line,
      offeredOptions: [],
      pending: null,
    })
  return freezeDialogue({
    expected: originalDialogueToken(current),
    acceptance: originalDialogueToken(candidate),
    candidate,
    npc: row,
    effects: row.effects,
  })
}
/** Call only after the host has staged the entry effects in the same draft.
 * Facts must reflect those effects (for example NPC LF1 before reply scans).
 * The resulting ready state cannot run entry effects again on refresh. */
export function completeOriginalDialogueEntry(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  acceptance: DialogueAcceptanceToken,
  afterEntryEffects: OriginalDialogueFacts,
): { readonly candidate: OriginalDialogueSessionState; readonly page: OriginalDialoguePage } {
  state(program, current)
  accept(current, acceptance)
  if (current.phase !== 'entry-pending')
    dialogueFailure('STALE_SESSION', 'NPC entry effects have already been accepted')
  const options = selectOriginalDialogueResponses(program, current.npcLine!, afterEntryEffects)
  if (!options.length)
    dialogueFailure(
      'UNSUPPORTED_GENERATED_REPLY',
      'No source reply passes; original generated fallback requires a reviewed host capability',
      npc(program, current.npcLine!).diagnostic,
    )
  return freezeDialogue({
    candidate: next(current, { phase: 'ready', offeredOptions: options.map(row => row.id) }),
    page: { npc: npc(program, current.npcLine!), options },
  })
}
/** Read the already issued page; it never enters an NPC line or repeats LF/RE. */
export function readOriginalDialogueEntry(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
): OriginalDialoguePage {
  state(program, current)
  if (current.phase !== 'ready') dialogueFailure('STALE_SESSION', 'This visit has no issued response page')
  return freezeDialogue({
    npc: npc(program, current.npcLine!),
    options: current.offeredOptions.map(id => program.records.find(row => row.id === id)! as DialoguePcRow),
  })
}
export function prepareOriginalDialogueReply(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  acceptance: DialogueAcceptanceToken,
  optionId: number,
  reviewedFacts: OriginalDialogueFacts,
): OriginalDialogueReplyPlan {
  state(program, current)
  accept(current, acceptance)
  if (current.phase !== 'ready' || !current.offeredOptions.includes(optionId))
    dialogueFailure('STALE_SESSION', 'Response was not offered in this visit')
  const option = selectOriginalDialogueResponses(program, current.npcLine!, reviewedFacts).find(
    row => row.id === optionId,
  )
  if (!option)
    dialogueFailure(
      'STALE_SESSION',
      'Response no longer passes the original gates',
      program.records.find(row => row.id === optionId)?.diagnostic,
    )
  const candidate = next(current, { phase: 'reply-pending', offeredOptions: [], selectedOption: optionId })
  return freezeDialogue({
    expected: originalDialogueToken(current),
    acceptance: originalDialogueToken(candidate),
    candidate,
    option,
    effects: option.effects,
    ordinaryContinuation: option.target,
  })
}
function continuation(current: OriginalDialogueSessionState, target: DialogueTarget): OriginalDialogueResolution {
  return freezeDialogue({
    candidate: next(
      current,
      target.kind === 'close'
        ? { phase: 'closed', npcLine: null, offeredOptions: [], selectedOption: null, pending: null }
        : { phase: 'continuation', offeredOptions: [], selectedOption: null, pending: target },
    ),
    continuation: { kind: 'target', target },
  })
}
/** Original JO/UW uses its success line only on successful admission. Refusal
 * carries the ordinary continuation behind one host-generated reply (native
 * PC range600..699), with no membership success invented by this pure core.
 * All effect requests, including unsupported host actions, remain host-owned. */
export function resolveOriginalDialogueReply(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  plan: OriginalDialogueReplyPlan,
  admission?: DialogueReplyOutcome,
): OriginalDialogueResolution {
  state(program, current)
  accept(current, plan.acceptance)
  state(program, plan.candidate)
  accept(current, originalDialogueToken(plan.candidate))
  if (
    current.phase !== 'reply-pending' ||
    current.npcLine !== plan.expected.npcLine ||
    current.selectedOption !== plan.option.id ||
    plan.candidate.dialogueId !== program.id ||
    plan.candidate.sourceProfile !== program.sourceProfile ||
    plan.candidate.sourceSha256 !== program.sourceSha256 ||
    plan.expected.generation + 1 !== current.generation ||
    plan.expected.visit !== current.visit
  )
    dialogueFailure('STALE_SESSION', 'Reply plan no longer matches this visit')
  // Resolve from the compiled row, not from a caller-supplied effect/target
  // array. Pending state also binds the selected ID when two preparations
  // were made from the same earlier generation.
  const option = program.records.find(row => row.id === current.selectedOption)! as DialoguePcRow
  if (
    plan.candidate.phase !== 'reply-pending' ||
    plan.candidate.selectedOption !== current.selectedOption ||
    JSON.stringify(plan.option) !== JSON.stringify(option) ||
    JSON.stringify(plan.effects) !== JSON.stringify(option.effects) ||
    JSON.stringify(plan.ordinaryContinuation) !== JSON.stringify(option.target)
  )
    dialogueFailure('STALE_SESSION', 'Reply plan differs from its original compiled row', option.diagnostic)
  const ordinary = option.target,
    control = option.effects.find(effect =>
      ['join', 'unwait', 'expert-training', 'float-line', 'npc-sheet'].includes(effect.kind),
    )
  if (control?.kind === 'join' || control?.kind === 'unwait') {
    if (
      !admission ||
      (admission.kind !== 'admitted' && admission.kind !== 'refused') ||
      (admission.kind === 'refused' && (!Number.isInteger(admission.code) || admission.code < 1 || admission.code > 7))
    )
      dialogueFailure('INVALID_OUTCOME', 'JO/UW requires the reviewed admission outcome', control.diagnostic)
    if (admission.kind === 'admitted')
      return continuation(current, freezeDialogue({ kind: 'dialogue-line', line: control.successLine }))
    return freezeDialogue({
      candidate: next(current, { phase: 'refused', selectedOption: null, pending: ordinary }),
      continuation: { kind: 'admission-refused', operation: control.kind, code: admission.code, acknowledge: ordinary },
    })
  }
  if (control?.kind === 'expert-training') {
    if (
      !admission ||
      admission.kind !== 'expert-training' ||
      typeof admission.admitted !== 'boolean' ||
      (!admission.admitted &&
        (!('reason' in admission) ||
          (admission.reason !== 'insufficient-skill' && admission.reason !== 'not-apprentice')))
    )
      dialogueFailure(
        'INVALID_OUTCOME',
        'ET requires the reviewed expert-training admission outcome',
        control.diagnostic,
      )
    if (admission.admitted)
      return continuation(current, freezeDialogue({ kind: 'dialogue-line', line: control.successLine }))
    if (!('reason' in admission))
      return dialogueFailure('INVALID_OUTCOME', 'Missing expert-training refusal reason', control.diagnostic)
    return freezeDialogue({
      candidate: next(current, { phase: 'refused', selectedOption: null, pending: ordinary }),
      continuation: { kind: 'expert-training-refused', reason: admission.reason, acknowledge: ordinary },
    })
  }
  if (admission !== undefined)
    dialogueFailure('INVALID_OUTCOME', 'This response has no admission action', plan.option.diagnostic)
  const action = hostAction(option)
  if (action)
    return freezeDialogue({
      candidate: next(current, { phase: 'host-action', pending: ordinary }),
      continuation: { kind: 'host-action', ...action, automaticContinuation: false, ordinaryContinuation: ordinary },
    })
  return continuation(current, ordinary)
}
function hostAction(option: DialoguePcRow) {
  const control = option.effects.find(effect => effect.kind === 'float-line' || effect.kind === 'npc-sheet')
  if (control?.kind === 'float-line')
    return { action: 'float-line' as const, line: control.line, afterSpeech: 'close' as const }
  if (control?.kind === 'npc-sheet') return { action: 'npc-sheet' as const }
  if (option.text.kind !== 'macro') return null
  switch (option.text.macro) {
    case 'B':
      return { action: 'barter' as const }
    case 'T':
      return { action: 'training' as const, skillIds: option.text.skillIds }
    case 'H':
      return { action: 'healing' as const }
    case 'C':
      return { action: 'story' as const }
    default:
      return null
  }
}
/** The authority calls this only after completing/closing its real service.
 * No service tree, payment, healing or training is performed by this helper.
 * The selected source row binds both action and target; FL ends after speech. */
export function resumeOriginalDialogueHostAction(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  acceptance: DialogueAcceptanceToken,
): OriginalDialogueResolution {
  state(program, current)
  accept(current, acceptance)
  if (current.phase !== 'host-action') dialogueFailure('STALE_SESSION', 'There is no pending host action to complete')
  const option = program.records.find(row => row.id === current.selectedOption)! as DialoguePcRow
  return continuation(
    current,
    hostAction(option)!.action === 'float-line' ? freezeDialogue({ kind: 'close' }) : current.pending!,
  )
}
export function acknowledgeOriginalDialogueRefusal(
  program: OriginalDialogueProgram,
  current: OriginalDialogueSessionState,
  acceptance: DialogueAcceptanceToken,
): OriginalDialogueResolution {
  state(program, current)
  accept(current, acceptance)
  if (current.phase !== 'refused')
    dialogueFailure('STALE_SESSION', 'There is no pending admission refusal to acknowledge')
  return continuation(current, current.pending!)
}
