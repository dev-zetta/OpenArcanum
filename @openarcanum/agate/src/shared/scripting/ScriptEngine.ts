import { originalObjectTypeId } from '@openarcanum/original-formats/maps/OriginalObjectType'
import { actionNames, conditionNames, type ActionName, type ConditionName } from './OperationCatalog'
import { validateBoundData } from './TypedData'
import { readWrittenPresentationDocument } from '../written/WrittenImage'
import type { ScriptWrittenKind } from './ScriptApi'
import { originalRandomBetween, type ScriptRandomProfile } from './OriginalRandom'
import { originalAdjustedItemPower } from '../character/MagicTech'
import {
  API_VERSION,
  type AttachmentContext,
  type DataSchema,
  type InvocationTargets,
  type JsonObject,
  type JsonValue,
  type NumberReference,
  type ObjectReference,
  type ObjectSelection,
  type PreparedHostWrites,
  type ScriptFinalizationContext,
  type ScriptDefinition,
  type ScriptFlow,
  type ScriptHost,
  type ScriptInvocation,
  type ScriptObject,
  type ScriptObjectWrite,
  type ScriptTravelWrite,
  type ScriptOperand,
  type ScriptFloatingSpeechOperand,
  type ScriptFloatingSpeechRequest,
  type ScriptPresentation,
  type ScriptResolver,
  type ScriptSymbols,
  type ScriptDialogueRequest,
  type ServerGameApi,
  type ServerHandler,
  type ServerScriptContext,
  type SourceLocation,
  type StateNamespace,
  type PreparedScriptParticipant,
  type ScriptAttachmentReference,
  type ScriptDamageType,
  type ScriptTransactionDraft,
  type ScriptHostEvent,
  type ScriptHostEventKind,
  type ScheduledScriptSpellEvent,
  type ScriptFatigueEvent,
  type ScriptCorpseDecayEvent,
  type ScriptCombatFocusEvent,
  type ScriptRestingEvent,
  type ScriptObjectLockEvent,
  type ScriptAttachmentSlot,
  type ScriptCopiedHeader,
} from './ScriptApi'
export type { PreparedScriptParticipant, ScriptAttachmentReference, ScriptTransactionDraft } from './ScriptApi'

const floatingRequestGet = WeakMap.prototype.get,
  floatingRequestSet = WeakMap.prototype.set,
  floatingRequestDelete = WeakMap.prototype.delete,
  floatingDraftGet = WeakMap.prototype.get,
  floatingRequestApply = Reflect.apply
const preparedDiscardEach = Set.prototype.forEach,
  preparedDiscardClear = Set.prototype.clear,
  preparedDiscardAdd = Set.prototype.add,
  preparedDiscardDelete = Set.prototype.delete
import {
  MAX_ATTACHMENTS,
  MAX_HOST_PREPARATION_PARTICIPANTS,
  MAX_HOST_PREPARATION_STEPS,
  ScriptError,
  captureParticipant,
  discardParticipants,
  int32,
  integer,
  key,
  moduleKey,
  namespace,
  nativePlanningAttachmentRows,
  nativePlanningEngines,
  planningClone,
  planningFreeze,
  planningSetAdd,
  planningSetHas,
  planningWeakDelete,
  planningWeakGet,
  planningWeakSet,
  nativePlanningExecutions,
  nativePlanningReservations,
  nativePlanningSnapshots,
  own,
  planningCheck,
  planningData,
  planningDeref,
  planningDescriptor,
  planningPrototypeNames,
  planningTablePrototypes,
  planningValues,
  preparedSpellQueues,
  readLoopFlow,
  readScriptPreparedSpellQueue,
  record,
  scalarObjectSelector,
  slot,
  synchronousFinalization,
  unsafeKey,
  validateDefinition,
  validateJson,
  validateMessage,
  type AttachmentProof,
  type AttachmentState,
  type Execution,
  type FloatingSpeechRequestScope,
  type NamespaceState,
  type NativePlanningExecution,
  type NativePlanningReservation,
  type PendingPresentation,
  type PreparedScriptTransaction,
  type ScheduledHostEvent,
  type ScheduledScriptCall,
  type ScheduledScriptEvent,
  type ScriptAttachmentRegistration,
  type ScriptAttachmentUniverseOptions,
  type ScriptDataState,
  type ScriptEngineOptions,
  type ScriptNativePlanningState,
  type ScriptNativePlanningValues,
  type ScriptSnapshot,
  type ScriptStationaryObjectState,
} from './engine/script-engine-support'
import { executeScript } from './engine/script-execute'
export {
  MAX_ATTACHMENTS,
  MAX_HOST_PREPARATION_PARTICIPANTS,
  MAX_HOST_PREPARATION_STEPS,
  ScriptError,
  captureParticipant,
  discardParticipants,
  int32,
  integer,
  key,
  moduleKey,
  namespace,
  nativePlanningEngines,
  nativePlanningExecutions,
  nativePlanningReservations,
  nativePlanningSnapshots,
  own,
  planningCheck,
  planningData,
  planningDeref,
  planningDescriptor,
  planningPrototypeNames,
  planningTablePrototypes,
  planningValues,
  preparedSpellQueues,
  readLoopFlow,
  readScriptPreparedSpellQueue,
  record,
  scalarObjectSelector,
  slot,
  synchronousFinalization,
  unsafeKey,
  validateDefinition,
  validateJson,
  validateMessage,
  type AttachmentProof,
  type AttachmentState,
  type Execution,
  type FloatingSpeechRequestScope,
  type NamespaceState,
  type NativePlanningExecution,
  type NativePlanningReservation,
  type PendingPresentation,
  type PreparedScriptTransaction,
  type ScheduledHostEvent,
  type ScheduledScriptCall,
  type ScheduledScriptEvent,
  type ScriptAttachmentRegistration,
  type ScriptAttachmentUniverseOptions,
  type ScriptDataState,
  type ScriptEngineOptions,
  type ScriptNativePlanningState,
  type ScriptNativePlanningValues,
  type ScriptSnapshot,
  type ScriptStationaryObjectState,
} from './engine/script-engine-support'

export default class ScriptEngine {
  state: ScriptSnapshot
  revision = 0
  disposed = false
  rollbackFault: ScriptError | null = null
  phase: 'idle' | 'preparing' | 'applying' | 'rolling-back' | 'publishing' = 'idle'
  readonly activeDrafts = new WeakMap<ScriptTransactionDraft, Execution>()
  #finalizingExecution: Execution | null = null
  #finalizingDraft: ScriptTransactionDraft | null = null
  #finalizingCandidate: ScriptSnapshot | null = null
  #hostEventDispatch: Readonly<{
    draft: ScriptTransactionDraft
    event: Readonly<ScriptHostEvent>
    discarded: boolean
    id: string
    dueMs: number
  }> | null = null
  readonly #floatingSpeechRequests = new WeakMap<ScriptFloatingSpeechRequest, FloatingSpeechRequestScope>()
  /** Source host-only authentication of the current synchronous SDK call.
   * A genuine draft alone cannot authenticate a copied or fabricated request. */
  assertFloatingSpeechRequest(request: ScriptFloatingSpeechRequest): void {
    const saved = floatingRequestApply(floatingRequestGet, this.#floatingSpeechRequests, [request]) as
      | FloatingSpeechRequestScope
      | undefined
    if (
      !saved ||
      this.disposed ||
      floatingRequestApply(floatingDraftGet, this.activeDrafts, [saved.draft]) !== saved.execution ||
      saved.definition.id !== saved.scriptId ||
      request.scriptId !== saved.scriptId ||
      request.invocation !== saved.invocation ||
      request.source !== saved.source ||
      request.draft !== saved.draft
    )
      throw new ScriptError('INVALID_INVOCATION', 'Floating speech requires this engine’s current synchronous request')
  }
  /** Native host services are world-owned, even when another engine has the
   * same object IDs and source content. Never accept its live capability. */
  assertDraft(draft: ScriptTransactionDraft): void {
    if (!this.activeDrafts.has(draft))
      throw new ScriptError('INVALID_INVOCATION', "Native service requires this engine's active draft")
  }
  #requireFinalizingDraft(
    draft: ScriptTransactionDraft,
  ): Readonly<{ execution: Execution; candidate: ScriptSnapshot }> {
    const execution = this.#finalizingExecution,
      candidate = this.#finalizingCandidate
    if (
      this.disposed ||
      this.phase !== 'preparing' ||
      !execution ||
      !candidate ||
      this.#finalizingDraft !== draft ||
      execution.draft !== draft
    )
      throw new ScriptError('INVALID_INVOCATION', "Native finalizer requires this engine's current finalizing draft")
    return { execution, candidate }
  }
  /** Authentication only for the two synchronous final host callbacks. Normal
   * gameplay access stays revoked; no draft method or mutator is enabled. */
  assertFinalizingDraft(draft: ScriptTransactionDraft): void {
    this.#requireFinalizingDraft(draft)
  }
  readFinalizingGameClock(draft: ScriptTransactionDraft): number {
    return this.#requireFinalizingDraft(draft).candidate.clockMs
  }
  readFinalizingSpellEvents(draft: ScriptTransactionDraft): readonly ScheduledScriptSpellEvent[] {
    const { candidate } = this.#requireFinalizingDraft(draft)
    return Object.freeze(
      candidate.scheduled.flatMap(call =>
        call.event?.kind === 'original-spell'
          ? [Object.freeze({ id: call.id, dueMs: call.dueMs, event: Object.freeze({ ...call.event }) })]
          : [],
      ),
    )
  }
  assertHostEventDispatch(draft: ScriptTransactionDraft, event: Readonly<ScriptHostEvent>): void {
    const active = this.#hostEventDispatch
    if (
      this.disposed ||
      this.phase !== 'preparing' ||
      !active ||
      active.discarded ||
      active.draft !== draft ||
      active.event !== event
    )
      throw new ScriptError('INVALID_INVOCATION', 'Native service requires the exact currently dispatched host event')
  }
  readHostEventDispatch(
    draft: ScriptTransactionDraft,
    event: Readonly<ScriptHostEvent>,
  ): Readonly<{ id: string; dueMs: number }> {
    // Invoke the captured implementation below rather than a mutable shadow.
    hostEventDispatchAssert.call(this, draft, event)
    return Object.freeze({ id: this.#hostEventDispatch!.id, dueMs: this.#hostEventDispatch!.dueMs })
  }
  assertHostEventDiscard(draft: ScriptTransactionDraft, event: Readonly<ScriptHostEvent>): void {
    const active = this.#hostEventDispatch
    if (
      this.disposed ||
      this.phase !== 'preparing' ||
      !active ||
      !active.discarded ||
      active.draft !== draft ||
      active.event !== event
    )
      throw new ScriptError('INVALID_INVOCATION', 'Native service requires the exact currently discarded host event')
  }
  readFinalizingFatigueEvents(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ dueMs: number; event: Readonly<ScriptFatigueEvent> }>[] {
    const { candidate } = this.#requireFinalizingDraft(draft),
      rows: Readonly<{ dueMs: number; event: Readonly<ScriptFatigueEvent> }>[] = []
    for (const call of candidate.scheduled)
      if (call.event?.kind === 'original-fatigue')
        rows.push(Object.freeze({ dueMs: call.dueMs, event: Object.freeze({ ...call.event }) }))
    return Object.freeze(rows)
  }
  readFinalizingNewspaperEvents(draft: ScriptTransactionDraft): {
    clockMs: number
    events: ScriptSnapshot['scheduled']
  } {
    const { candidate } = this.#requireFinalizingDraft(draft)
    return {
      clockMs: candidate.clockMs,
      events: structuredClone(candidate.scheduled.filter(call => call.event?.kind === 'original-newspaper')),
    }
  }
  readFinalizingCorpseDecayEvents(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ dueMs: number; event: Readonly<ScriptCorpseDecayEvent> }>[] {
    const { candidate } = this.#requireFinalizingDraft(draft),
      rows: Readonly<{ dueMs: number; event: Readonly<ScriptCorpseDecayEvent> }>[] = []
    for (const call of candidate.scheduled)
      if (call.event?.kind === 'original-corpse-decay')
        rows.push(Object.freeze({ dueMs: call.dueMs, event: Object.freeze({ ...call.event }) }))
    return Object.freeze(rows)
  }
  readFinalizingCombatFocusEvents(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ dueMs: number; event: Readonly<ScriptCombatFocusEvent> }>[] {
    const { candidate } = this.#requireFinalizingDraft(draft),
      rows: Readonly<{ dueMs: number; event: Readonly<ScriptCombatFocusEvent> }>[] = []
    for (const call of candidate.scheduled)
      if (call.event?.kind === 'original-combat-focus')
        rows.push(Object.freeze({ dueMs: call.dueMs, event: Object.freeze({ ...call.event }) }))
    return Object.freeze(rows)
  }
  readFinalizingRestingEvents(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ dueMs: number; event: Readonly<ScriptRestingEvent> }>[] {
    const { candidate } = this.#requireFinalizingDraft(draft),
      rows: Readonly<{ dueMs: number; event: Readonly<ScriptRestingEvent> }>[] = []
    for (const call of candidate.scheduled)
      if (call.event?.kind === 'original-resting')
        rows.push(Object.freeze({ dueMs: call.dueMs, event: Object.freeze({ ...call.event }) }))
    return Object.freeze(rows)
  }
  readFinalizingObjectLockEvents(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ dueMs: number; event: Readonly<ScriptObjectLockEvent> }>[] {
    const { candidate } = this.#requireFinalizingDraft(draft),
      rows: Readonly<{ dueMs: number; event: Readonly<ScriptObjectLockEvent> }>[] = []
    for (const call of candidate.scheduled)
      if (call.event?.kind === 'original-object-lock')
        rows.push(Object.freeze({ dueMs: call.dueMs, event: Object.freeze({ ...call.event }) }))
    return Object.freeze(rows)
  }
  readFinalizingObjectOff(draft: ScriptTransactionDraft, id: string): boolean {
    const saved = this.#requireFinalizingDraft(draft),
      identity = key(id)
    this.object(identity, draft, saved.execution.restoreObject)
    this.#requireFinalizingDraft(draft)
    const off = own(saved.candidate.off, identity) ? saved.candidate.off[identity] : this.host.isOff(identity)
    this.#requireFinalizingDraft(draft)
    if (typeof off !== 'boolean')
      throw new ScriptError('INVALID_EFFECT', 'Finalizing object Off observation must be boolean')
    return off
  }
  /** Candidate-only values for a closed native solver. Full host pose/Off and
   * attachment reviews remain outside the solver. Capture requires a live draft;
   * its weak passive reservation can be reviewed after normal revocation. */
  captureNativePlanningState(
    draft: ScriptTransactionDraft,
  ): Readonly<{ proof: ScriptNativePlanningState; values: ScriptNativePlanningValues }> {
    const binding = planningWeakGet.call(nativePlanningExecutions, draft) as NativePlanningExecution | undefined
    planningCheck(
      binding?.active && binding.owner === this && planningWeakGet.call(nativePlanningEngines, this),
      "Native planning requires this engine's genuine active draft",
    )
    const { values, stamp } = planningValues(this, draft, binding),
      state = planningData(this, 'state'),
      revision = planningData(this, 'revision')
    planningCheck(
      state && typeof state === 'object' && Number.isSafeInteger(revision),
      'Native planning engine state is unavailable',
    )
    const proof = planningFreeze({}) as ScriptNativePlanningState
    planningWeakSet.call(nativePlanningReservations, proof, {
      owner: new WeakRef(this),
      draft: new WeakRef(draft),
      execution: new WeakRef(binding),
      state: new WeakRef(state as ScriptSnapshot),
      revision: revision as number,
      stamp,
    })
    return planningFreeze({ proof, values })
  }
  /** Defining execution identity/lifetime only, including a retained receipt.
   * No candidate values, state/revision verdict or active draft are granted.
   * Full planning still requires assertNativePlanningState independently. */
  assertNativePlanningReservationMetadata(proof: ScriptNativePlanningState, draft: ScriptTransactionDraft): void {
    const reservation = planningWeakGet.call(nativePlanningReservations, proof) as NativePlanningReservation | undefined
    const binding = reservation && planningDeref(reservation.execution)
    planningCheck(
      reservation &&
        planningDeref(reservation.owner) === this &&
        planningDeref(reservation.draft) === draft &&
        binding &&
        binding.owner === this &&
        planningWeakGet.call(nativePlanningExecutions, draft) === binding &&
        planningWeakGet.call(nativePlanningEngines, this),
      'Native planning execution metadata is foreign or expired',
    )
  }
  /** Does not call assertDraft or any draft method after revocation. Rewound
   * callers still require the exact previous state and unchanged candidate. */
  assertNativePlanningState(proof: ScriptNativePlanningState, draft: ScriptTransactionDraft, rewound = false): void {
    const reservation = planningWeakGet.call(nativePlanningReservations, proof) as NativePlanningReservation | undefined
    const binding = reservation && planningDeref(reservation.execution)
    planningCheck(
      reservation &&
        planningDeref(reservation.owner) === this &&
        planningDeref(reservation.draft) === draft &&
        binding &&
        planningWeakGet.call(nativePlanningExecutions, draft) === binding &&
        planningWeakGet.call(nativePlanningEngines, this),
      'Native planning reservation is foreign or expired',
    )
    const { stamp } = planningValues(this, draft, binding)
    planningCheck(
      stamp === reservation.stamp &&
        planningData(this, 'state') === planningDeref(reservation.state) &&
        (rewound || planningData(this, 'revision') === reservation.revision),
      'Native planning candidate or engine state changed',
    )
  }
  /** A retained native participant may review the same real transaction after
   * Engine installation and before undo/publication. This does not extend a
   * read-only solver's before-state proof or grant another transaction. */
  assertNativePlanningTransactionState(proof: ScriptNativePlanningState, draft: ScriptTransactionDraft): void {
    const reservation = planningWeakGet.call(nativePlanningReservations, proof) as
        | NativePlanningReservation
        | undefined,
      binding = reservation && planningDeref(reservation.execution)
    planningCheck(
      reservation &&
        planningDeref(reservation.owner) === this &&
        planningDeref(reservation.draft) === draft &&
        binding &&
        planningWeakGet.call(nativePlanningExecutions, draft) === binding &&
        planningWeakGet.call(nativePlanningEngines, this),
      'Native transaction reservation is foreign or expired',
    )
    const { stamp } = planningValues(this, draft, binding),
      transaction = binding.transaction,
      applied = transaction?.phase === 'committed'
    planningCheck(!transaction || transaction.phase === 'prepared' || applied, 'Native transaction receipt is terminal')
    planningCheck(
      stamp === reservation.stamp &&
        (!transaction || transaction.revision === reservation.revision) &&
        planningData(this, 'state') ===
          (applied
            ? transaction.installed && planningDeref(transaction.installed)
            : planningDeref(reservation.state)) &&
        planningData(this, 'revision') === reservation.revision + (applied ? 1 : 0),
      'Native transaction candidate or installed Engine state changed',
    )
  }
  releaseNativePlanningState(proof: ScriptNativePlanningState): void {
    const reservation = planningWeakGet.call(nativePlanningReservations, proof) as NativePlanningReservation | undefined
    planningCheck(
      reservation && planningDeref(reservation.owner) === this,
      'Native planning reservation is foreign or expired',
    )
    planningWeakDelete.call(nativePlanningReservations, proof)
  }
  /** Host-only observation for idle systems joining a clock draft. Scheduled
   * scripts run first and may have queued travel; observing that valid state
   * must not use stationaryObjectPose, whose refusal poisons the draft.
   * This exposes no destination and grants no travel or placement authority. */
  hasPendingTravel(draft: ScriptTransactionDraft, id: string): boolean {
    const execution = this.activeDrafts.get(draft)
    if (!execution?.operation)
      throw new ScriptError('INVALID_INVOCATION', "Native service requires this engine's active draft")
    return execution.operation(() => {
      const identity = key(id)
      this.object(identity, draft)
      return execution.teleports.some(write => write.targetId === identity)
    })
  }
  /** One charged host observation of a bounded actual-world roster. Each row
   * retains the same pose/travel and candidate-Off/host-Off checks as the two
   * ordinary draft reads. No result is a cached approval or placement grant. */
  assertStationaryObjectStates(draft: ScriptTransactionDraft, expected: readonly ScriptStationaryObjectState[]): void {
    const execution = this.activeDrafts.get(draft)
    if (!execution?.operation)
      throw new ScriptError('INVALID_INVOCATION', "Native service requires this engine's active draft")
    execution.operation(() => {
      const invalid: () => never = () => {
        throw new ScriptError('INVALID_INVOCATION', 'Bounded stationary object DATA rows required')
      }
      if (
        !Array.isArray(expected) ||
        expected.length > MAX_ATTACHMENTS ||
        Reflect.ownKeys(expected).length !== expected.length + 1
      )
        invalid()
      const identities = new Set<string>()
      for (let index = 0; index < expected.length; index++) {
        const entry = Object.getOwnPropertyDescriptor(expected, String(index))
        if (!entry || !own(entry, 'value') || !record(entry.value) || Reflect.ownKeys(entry.value).length !== 4)
          invalid()
        const row = entry.value,
          values: Record<string, unknown> = Object.create(null)
        for (const field of ['id', 'mapId', 'location', 'off']) {
          const descriptor = Object.getOwnPropertyDescriptor(row, field)
          if (!descriptor || !own(descriptor, 'value')) invalid()
          values[field] = descriptor.value
        }
        const id = values.id
        if (typeof id !== 'string') invalid()
        const identity = key(id),
          mapId = values.mapId,
          at = values.location,
          off = values.off
        if (
          identities.has(identity) ||
          typeof mapId !== 'string' ||
          !mapId ||
          mapId.length > 1024 ||
          typeof off !== 'boolean' ||
          !Array.isArray(at) ||
          at.length !== 2 ||
          Reflect.ownKeys(at).length !== 3
        )
          invalid()
        identities.add(identity)
        const first = Object.getOwnPropertyDescriptor(at, '0'),
          second = Object.getOwnPropertyDescriptor(at, '1')
        if (
          !first ||
          !second ||
          !own(first, 'value') ||
          !own(second, 'value') ||
          typeof first.value !== 'number' ||
          !Number.isFinite(first.value) ||
          typeof second.value !== 'number' ||
          !Number.isFinite(second.value)
        )
          invalid()
        const object = this.object(identity, draft)
        if (!object?.mapId || !object.location || execution.teleports.some(write => write.targetId === identity)) {
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            `Stationary native service requires a current pose without pending travel: ${identity}`,
          )
        }
        if (object.mapId !== mapId || object.location[0] !== first.value || object.location[1] !== second.value) {
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            `Staged stationary pose or Off differs from loaded world: ${identity}`,
          )
        }
        // Preserve the old guard's short circuit: only a matching pose reaches
        // objectIsOff's separate existence read and candidate/host Off choice.
        if (!this.object(identity, draft)) throw new ScriptError('INVALID_OBJECT', `Unknown object: ${identity}`)
        const actualOff = own(execution.candidate.off, identity)
          ? execution.candidate.off[identity]
          : this.host.isOff(identity)
        if (actualOff !== off)
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            `Staged stationary pose or Off differs from loaded world: ${identity}`,
          )
      }
    })
  }
  /** Trusted conversation orchestration must defer a closing page when the
   * same draft requested a replacement dialogue. This reveals no request data
   * and adds no editable script capability. */
  hasPendingDialogueRequests(draft: ScriptTransactionDraft): boolean {
    const execution = this.activeDrafts.get(draft)
    if (!execution?.operation)
      throw new ScriptError('INVALID_INVOCATION', "Native service requires this engine's active draft")
    return execution.operation(() => execution.dialogues.length !== 0)
  }
  /** Authenticate the actual action4 request before a trusted automatic
   * dialogue host resolves a player/socket. Keep the real invocation origin;
   * nested calls need not name a physical Dialog9 attachment. */
  readDialogueRequest(draft: ScriptTransactionDraft, request: ScriptDialogueRequest): Readonly<ScriptDialogueRequest> {
    void this.#finalizingDraft
    const execution = this.activeDrafts.get(draft)
    if (!execution?.operation)
      throw new ScriptError('INVALID_INVOCATION', "Dialogue requires this engine's active draft")
    return execution.operation(() => {
      const data = (value: unknown): string => {
        if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
          throw new ScriptError('INVALID_INVOCATION', 'Dialogue request must be plain data')
        const descriptors = Object.getOwnPropertyDescriptors(value),
          result: Record<string, unknown> = {}
        for (const key of Object.keys(descriptors).sort()) {
          const d = descriptors[key]!
          if (!own(d, 'value')) throw new ScriptError('INVALID_INVOCATION', 'Dialogue request cannot contain accessors')
          if (d.value !== undefined && d.value !== null && !['string', 'number', 'boolean'].includes(typeof d.value))
            result[key] = data(d.value)
          else result[key] = d.value
        }
        return JSON.stringify(result)
      }
      if (execution.dialogues.length !== 1 || data(request) !== data(execution.dialogues[0]))
        throw new ScriptError('INVALID_INVOCATION', 'Dialogue request differs from the actual action4 invocation')
      const actual = execution.dialogues[0]!
      return Object.freeze({ ...actual, source: Object.freeze({ ...actual.source }) })
    })
  }
  /** A trusted native proof may depend on an absent hook even when that hook
   * is not reached. Retain the requirement until dialogue effects have finished
   * changing this candidate; no public draft method or script API is added. */
  requireUnboundAttachment(draft: ScriptTransactionDraft, id: string): void {
    const execution = this.activeDrafts.get(draft)
    if (!execution?.operation)
      throw new ScriptError('INVALID_INVOCATION', "Native service requires this engine's active draft")
    execution.operation(() => {
      const identity = key(id)
      if (this.state.attachments[identity]?.scriptId || execution.candidate.attachments[identity]?.scriptId) {
        throw new ScriptError('UNSUPPORTED_OPERATION', `Native proof requires unbound attachment: ${identity}`)
      }
      ;(execution.requiredUnboundAttachments ??= new Set()).add(identity)
    })
  }
  readonly baselineOff = new Map<string, boolean>()
  readonly schemas = new Map<string, DataSchema>()
  readonly pendingDiscards = new Set<() => void>()
  #discardingPrepared = false
  registeredAttachments = new Map<string, ScriptAttachmentRegistration['binding']>()
  readonly bootstrapAttachments = new Set<string>()
  readonly host: ScriptHost
  readonly resolver: ScriptResolver
  readonly symbols: ScriptSymbols
  readonly playerSymbols: ScriptSymbols
  readonly maxSteps: number
  readonly maxCallDepth: number
  readonly randomProfile: ScriptRandomProfile
  constructor(options: ScriptEngineOptions) {
    this.host = options.host
    this.resolver = options.resolver
    this.symbols = options.symbols || {}
    this.playerSymbols = options.playerSymbols || {}
    this.maxSteps = integer(options.maxSteps ?? 1000, 1, 100000)
    this.maxCallDepth = integer(options.maxCallDepth ?? 32, 1, 128)
    this.randomProfile = options.randomProfile === undefined ? 'xorshift32-v1' : options.randomProfile
    if (!['xorshift32-v1', 'original-lcg15-v1'].includes(this.randomProfile))
      throw new ScriptError('INVALID_STATE', 'Unknown script random profile')
    this.state = {
      version: 2,
      randomProfile: this.randomProfile,
      contentIdentity: options.resolver.contentIdentity,
      clockMs: 0,
      rng: integer(options.seed ?? 0x6d2b79f5, this.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0xffffffff),
      nextCall: 1,
      shared: namespace(),
      players: {},
      attachments: {},
      data: {},
      off: {},
      scheduled: [],
    }
    for (const [moduleId, flags] of Object.entries(options.initialFlags ?? {})) {
      if (!/^[a-z][a-z0-9_-]*$/.test(moduleId)) throw new ScriptError('INVALID_STATE', 'Invalid module identity')
      for (const [id, value] of Object.entries(flags))
        this.state.shared.flags[`${moduleId}:${slot(Number(id), 65535)}`] = integer(value, 0, 1)
    }
    planningWeakSet.call(nativePlanningEngines, this, this.activeDrafts)
  }
  get clockMs(): number {
    return this.state.clockMs
  }
  get nextScheduledAtMs(): number | null {
    const scheduled = this.state.scheduled
    if (!scheduled.length) return null
    let min = scheduled[0]!.dueMs
    for (let i = 1; i < scheduled.length; i++) if (scheduled[i]!.dueMs < min) min = scheduled[i]!.dueMs
    return min
  }
  get failure(): Readonly<{ code: string; message: string }> | null {
    return this.rollbackFault
      ? Object.freeze({ code: this.rollbackFault.code, message: this.rollbackFault.message })
      : null
  }
  snapshot(): ScriptSnapshot {
    if (this.rollbackFault) throw this.rollbackFault
    const result = planningClone(this.state)
    planningSetAdd.call(nativePlanningSnapshots, result)
    return result
  }
  /** Trusted host cleanup only. No ScriptApi/draft surface. Prepared resource
   * callbacks still see idle metadata, but cannot start/commit another turn. */
  discardPreparedTransactions(): void {
    this.#discardUnusedPreparations()
  }
  #discardUnusedPreparations(): void {
    if (this.disposed) return
    // Unused preparation cleanup remains available after a blocked undo. The
    // installed/blocked transaction was removed from this collection already.
    if (this.phase !== 'idle' || this.#discardingPrepared)
      throw new ScriptError(
        'REENTRANT_TRANSACTION',
        `Cannot discard prepared script transactions while ${this.phase} or during their cleanup`,
      )
    this.#discardingPrepared = true
    try {
      floatingRequestApply(preparedDiscardEach, this.pendingDiscards, [(discard: () => void) => discard()])
      floatingRequestApply(preparedDiscardClear, this.pendingDiscards, [])
    } finally {
      this.#discardingPrepared = false
    }
  }
  dispose(): void {
    if (this.disposed) return
    // Teardown remains possible after an undo barrier has faulted the world.
    this.#discardUnusedPreparations()
    this.disposed = true
    planningWeakDelete.call(nativePlanningEngines, this)
    this.revision++
    this.state = {
      version: 2,
      randomProfile: this.randomProfile,
      contentIdentity: this.state.contentIdentity,
      clockMs: 0,
      rng: 1,
      nextCall: 1,
      shared: namespace(),
      players: {},
      attachments: {},
      data: {},
      off: {},
      scheduled: [],
    }
    this.baselineOff.clear()
    this.schemas.clear()
    this.registeredAttachments.clear()
    this.bootstrapAttachments.clear()
    this.rollbackFault = null
    this.resolver.dispose?.()
  }
  assertAlive(): void {
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script world has been disposed')
  }
  assertIdle(): void {
    this.assertAlive()
    if (this.rollbackFault) throw this.rollbackFault
    if (this.#discardingPrepared)
      throw new ScriptError('REENTRANT_TRANSACTION', 'Cannot change script transactions during prepared cleanup')
    if (this.phase !== 'idle')
      throw new ScriptError('REENTRANT_TRANSACTION', `Cannot change script transactions while ${this.phase}`)
  }
  objects(): ReadonlyMap<string, boolean> {
    return new Map(Object.entries(this.state.off))
  }
  binding(id: string): Readonly<AttachmentState> | undefined {
    const state = this.state.attachments[key(id)]
    return state && structuredClone(state)
  }
  peekBinding(id: string): Readonly<AttachmentState> | undefined {
    return this.binding(id)
  }
  registerAttachment(
    id: string,
    binding: { scriptId: string; flags?: number; counters?: readonly number[]; data?: JsonObject },
  ): void {
    this.assertIdle()
    this.phase = 'preparing'
    try {
      key(id)
      if (own(this.state.attachments, id)) throw new ScriptError('INVALID_STATE', 'Attachment identity already exists')
      if (Object.keys(this.state.attachments).length >= MAX_ATTACHMENTS)
        throw new ScriptError('INVALID_STATE', 'Too many script attachments')
      const definition = this.definition(binding.scriptId)
      const data = structuredClone(binding.data ?? definition.attachmentSchema?.defaults ?? {})
      this.validateData(data, definition.attachmentSchema)
      const counters = [...(binding.counters ?? definition.template?.counters ?? [0, 0, 0, 0])]
      if (counters.length !== 4) throw new ScriptError('INVALID_STATE', 'Attachments have four counters')
      counters.forEach(value => integer(value, 0, 255))
      this.state.attachments[id] = {
        scriptId: binding.scriptId,
        flags: integer(binding.flags ?? definition.template?.flags ?? 0, 0, 0xffffffff),
        counters,
        data,
      }
      this.bootstrapAttachments.add(id)
      this.revision++
    } finally {
      this.phase = 'idle'
    }
  }
  physicalAttachment(id: string): { objectId: string; point: number } {
    key(id)
    const separator = id.lastIndexOf('#'),
      suffix = id.slice(separator + 1)
    if (separator < 1 || !/^(0|[1-9][0-9]*)$/.test(suffix))
      throw new ScriptError('INVALID_ATTACHMENT', 'Expected a canonical physical attachment')
    return { objectId: key(id.slice(0, separator)), point: slot(Number(suffix), 35) }
  }
  validateSlotProof(proof: AttachmentProof): void {
    const value: unknown = proof.validate()
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    ) {
      void Promise.resolve(value).catch(() => {})
      throw new ScriptError('INVALID_ATTACHMENT', 'Attachment source proof must finish synchronously')
    }
    if (value !== undefined) throw new ScriptError('INVALID_ATTACHMENT', 'Attachment source proof must return no value')
  }
  sourceSlot(object: ScriptObject, point: number, execution: Execution, expectedId?: string): AttachmentProof {
    slot(point, 35)
    if (!this.host.attachmentSlot)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Physical script slot metadata is unavailable')
    const raw: unknown = this.host.attachmentSlot(object, point, execution.restoring ? undefined : execution.draft)
    if (
      raw &&
      (typeof raw === 'object' || typeof raw === 'function') &&
      typeof Reflect.get(raw, 'then') === 'function'
    ) {
      void Promise.resolve(raw).catch(() => {})
      throw new ScriptError('INVALID_ATTACHMENT', 'Physical slot lookup must finish synchronously')
    }
    if (
      !record(raw) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).some(name => typeof name !== 'string') ||
      Reflect.ownKeys(raw).map(String).sort().join(',') !== 'id,initial,validate' ||
      Reflect.ownKeys(raw).some(name => !own(Object.getOwnPropertyDescriptor(raw, name)!, 'value')) ||
      typeof raw.id !== 'string' ||
      typeof raw.validate !== 'function'
    )
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Object has no attested physical script slot')
    validateJson({ id: raw.id, initial: raw.initial })
    if (
      !record(raw.initial) ||
      Reflect.ownKeys(raw.initial).some(name => typeof name !== 'string') ||
      Reflect.ownKeys(raw.initial).map(String).sort().join(',') !== 'counters,flags,scriptId' ||
      (raw.initial.scriptId !== null && typeof raw.initial.scriptId !== 'string') ||
      !Array.isArray(raw.initial.counters) ||
      raw.initial.counters.length !== 4 ||
      Reflect.ownKeys(raw.initial.counters).some(name => typeof name !== 'string') ||
      Reflect.ownKeys(raw.initial.counters).map(String).sort().join(',') !== '0,1,2,3,length'
    )
      throw new ScriptError('INVALID_ATTACHMENT', 'Invalid source attachment header')
    const id = key(raw.id),
      parsed = this.physicalAttachment(id)
    if (parsed.point !== point || (expectedId !== undefined && id !== expectedId))
      throw new ScriptError('INVALID_ATTACHMENT', 'Physical script slot is not canonical')
    const initial = Object.freeze({
      scriptId: raw.initial.scriptId === null ? null : key(raw.initial.scriptId as string),
      flags: integer(raw.initial.flags as number, 0, 0xffffffff),
      counters: Object.freeze(raw.initial.counters.map(value => integer(value as number, 0, 255))),
    })
    const proof: AttachmentProof = Object.freeze({ id, initial, validate: raw.validate.bind(raw) as () => void })
    this.validateSlotProof(proof)
    if (!execution.attachmentProofs) {
      const proofs = (execution.attachmentProofs = new Map<string, AttachmentProof>())
      const validate = () => {
        for (const captured of proofs.values()) this.validateSlotProof(captured)
      }
      let applied = false
      execution.appendParticipant!(
        {
          apply: () => {
            validate()
            applied = true
          },
          preflightRollback: () => {
            if (applied) validate()
          },
          rollback: () => {
            if (applied) validate()
            applied = false
          },
          publish: validate,
        },
        false,
        true,
      )
    }
    const previous = execution.attachmentProofs.get(id)
    if (previous) {
      if (JSON.stringify(previous.initial) !== JSON.stringify(initial))
        throw new ScriptError('INVALID_ATTACHMENT', 'Physical source attachment header changed')
      return previous
    }
    if (execution.attachmentProofs.size >= MAX_ATTACHMENTS)
      throw new ScriptError('INVALID_ATTACHMENT', 'Too many physical slot proofs')
    execution.attachmentProofs.set(id, proof)
    return proof
  }
  /** Replace only the registered dynamic partition. Fixed bootstrap attachments
   * remain exact. Existing mutable counters/data/removals survive normal births. */
  prepareAttachmentUniverse(
    rows: readonly ScriptAttachmentRegistration[],
    options: ScriptAttachmentUniverseOptions = {},
  ): PreparedScriptTransaction {
    this.assertIdle()
    const previous = this.registeredAttachments,
      previousContents = JSON.stringify([...previous]),
      next = new Map<string, ScriptAttachmentRegistration['binding']>()
    if (!Array.isArray(rows) || rows.length > 65536)
      throw new ScriptError('INVALID_STATE', 'Invalid attachment registration set')
    validateJson(rows as unknown)
    const fixed = [...this.bootstrapAttachments],
      ids = new Set(fixed)
    for (const row of rows) {
      if (
        !record(row) ||
        typeof row.id !== 'string' ||
        !record(row.binding) ||
        typeof row.binding.flags !== 'number' ||
        Object.keys(row).sort().join(',') !== 'binding,id' ||
        Object.keys(row.binding).sort().join(',') !== 'counters,flags,scriptId'
      )
        throw new ScriptError('INVALID_STATE', 'Invalid attachment registration')
      const id = key(row.id)
      if (
        ids.has(id) ||
        typeof row.binding.scriptId !== 'string' ||
        !Array.isArray(row.binding.counters) ||
        row.binding.counters.length !== 4
      )
        throw new ScriptError('INVALID_STATE', 'Duplicate or invalid attachment registration')
      const binding = {
        scriptId: key(row.binding.scriptId),
        flags: integer(row.binding.flags, 0, 0xffffffff),
        counters: row.binding.counters.map(value => integer(value, 0, 255)),
      }
      if (previous.has(id) && JSON.stringify(previous.get(id)) !== JSON.stringify(binding))
        throw new ScriptError('INVALID_STATE', 'Registered attachment source changed')
      next.set(id, binding)
      ids.add(id)
    }
    const nextContents = JSON.stringify([...next]),
      inactive = new Set((options.inactiveObjectIds ?? []).map(key))
    const activatedIds = options.activatedObjectIds ?? []
    if (!Array.isArray(activatedIds)) throw new ScriptError('INVALID_STATE', 'Invalid activated object identities')
    const activated = new Set(activatedIds.map(key)),
      activationOff = new Map<string, boolean>()
    if (activated.size !== activatedIds.length)
      throw new ScriptError('INVALID_STATE', 'Duplicate activated object identity')
    if ([...activated].some(id => inactive.has(id)))
      throw new ScriptError('INVALID_STATE', 'An object cannot be active and inactive')
    if (options.activationOff !== undefined) {
      if (!record(options.activationOff) || Reflect.ownKeys(options.activationOff).length !== activated.size)
        throw new ScriptError('INVALID_STATE', 'Invalid activation Off baselines')
      for (const id of Reflect.ownKeys(options.activationOff)) {
        const descriptor = Object.getOwnPropertyDescriptor(options.activationOff, id)!
        if (
          typeof id !== 'string' ||
          !activated.has(id) ||
          !own(descriptor, 'value') ||
          typeof descriptor.value !== 'boolean'
        )
          throw new ScriptError('INVALID_STATE', 'Invalid activation Off baseline')
        activationOff.set(id, descriptor.value)
      }
    }
    const guard = (after: boolean) => {
      if (
        this.registeredAttachments !== (after ? next : previous) ||
        JSON.stringify([...previous]) !== previousContents ||
        JSON.stringify([...next]) !== nextContents
      )
        throw new ScriptError('STALE_TRANSACTION', 'Attachment registration was superseded')
    }
    return this.prepareExecution({ scriptId: 'engine:registration', line: 0 }, execution => {
      execution.attachmentIds = ids
      execution.restoreObject = options.restoreObject
      execution.inactiveObjectIds = inactive
      execution.activatedObjectIds = activated
      execution.activationOff = activationOff
      const attachments: Record<string, AttachmentState> = {}
      for (const id of fixed) attachments[id] = execution.candidate.attachments[id]
      for (const [id, binding] of next) {
        const definition = this.definition(binding.scriptId)
        attachments[id] = previous.has(id)
          ? execution.candidate.attachments[id]
          : {
              scriptId: binding.scriptId,
              flags: binding.flags,
              counters: [...binding.counters],
              data: structuredClone(definition.attachmentSchema?.defaults ?? {}),
            }
        if (!previous.has(id)) this.validateData(attachments[id].data, definition.attachmentSchema)
      }
      // Runtime-installed nil/source slots are optional across rewinds, not
      // new bootstrap requirements. Preserve them through an unrelated birth.
      for (const [id, binding] of Object.entries(execution.candidate.attachments)) {
        if (ids.has(id) || previous.has(id)) continue
        const owner = this.physicalAttachment(id).objectId
        if (!inactive.has(owner)) attachments[id] = binding
      }
      if (Object.hasOwn(options, 'restoreSnapshot')) {
        execution.restoring = true
        execution.candidate = structuredClone(options.restoreSnapshot) as ScriptSnapshot
      } else {
        if ([...previous.keys()].some(id => !next.has(id)))
          throw new ScriptError('INVALID_STATE', 'Removing registered attachments requires a checkpoint candidate')
        execution.candidate.attachments = attachments
      }
      this.validateSnapshot(execution.candidate, options.restoreObject, undefined, ids, execution)
      let applied = false,
        finished = false
      execution.participants.push({
        apply: () => {
          if (applied || finished)
            throw new ScriptError('STALE_TRANSACTION', 'Attachment registration was already used')
          guard(false)
          this.registeredAttachments = next
          applied = true
        },
        preflightRollback: () => {
          if (applied) guard(true)
        },
        rollback: () => {
          if (applied) {
            guard(true)
            this.registeredAttachments = previous
            applied = false
          }
          finished = true
        },
      })
    })
  }
  definition(id: string) {
    const definition = this.resolver.resolve(key(id), 'server')
    if (!definition) throw new ScriptError('SCRIPT_NOT_FOUND', `Script ${id} is unavailable`)
    validateDefinition(definition, 'server')
    if (definition.realm !== 'server') throw new ScriptError('WRONG_REALM', 'Server cannot execute a client script')
    const moduleId = id.split(':')[0]
    for (const [scope, schema] of [
      ['shared', definition.sharedSchema],
      ['player', definition.playerSchema],
    ] as const) {
      if (!schema) continue
      const schemaKey = `${scope}:${moduleId}`,
        previous = this.schemas.get(schemaKey)
      if (
        previous &&
        (previous.version !== schema.version || JSON.stringify(previous.defaults) !== JSON.stringify(schema.defaults))
      )
        throw new ScriptError('INVALID_SCHEMA', 'Module scripts declare conflicting shared data schemas')
      this.schemas.set(schemaKey, schema)
    }
    return definition
  }
  validateData(data: unknown, schema?: DataSchema, version?: number): asserts data is JsonObject {
    validateJson(data)
    if (
      !record(data) ||
      (!schema && version !== undefined && version !== 1) ||
      (schema && ((version !== undefined && schema.version !== version) || !schema.validate(data)))
    )
      throw new ScriptError('INVALID_SCHEMA', 'Script custom data does not match its schema')
    validateBoundData(data as JsonObject)
  }
  data(store: Record<string, ScriptDataState>, id: string, schema?: DataSchema): JsonObject {
    if (!own(store, id)) store[id] = { version: schema?.version ?? 1, value: structuredClone(schema?.defaults ?? {}) }
    this.validateData(store[id].value, schema, store[id].version)
    return store[id].value
  }
  reference(get: () => number, set: (value: number) => void): NumberReference {
    return {
      kind: 'number-reference',
      get value() {
        return get()
      },
      set value(value: number) {
        set(value)
      },
    }
  }
  stateNamespace(
    state: NamespaceState,
    moduleId: string,
    symbols: ScriptSymbols,
    scope: 'shared' | 'player',
  ): StateNamespace {
    const reference = (flag: boolean, id: number): NumberReference => {
      slot(id, 65535)
      const values = flag ? state.flags : state.variables
      const stateId = `${moduleId}:${id}`
      return this.reference(
        () => values[stateId] ?? 0,
        value => {
          values[stateId] = flag ? integer(value, 0, 1) : int32(value)
        },
      )
    }
    const aliases = (flag: boolean, names: Readonly<Record<string, number>> = {}): Record<string, number> => {
      const result: Record<string, number> = {}
      for (const [name, id] of Object.entries(names)) {
        key(name)
        slot(id, 65535)
        const cell = reference(flag, id)
        Object.defineProperty(result, name, {
          enumerable: true,
          get: () => cell.value,
          set: (value: number) => {
            cell.value = value
          },
        })
      }
      return Object.preventExtensions(result)
    }
    // Loading another script may declare this module's shared/player schema.
    // Merely creating a context must not install an untyped empty store before
    // that declaration. Actual data access still validates the current schema.
    const data = () => this.data(state.data, moduleId, this.schemas.get(`${scope}:${moduleId}`))
    return {
      get data() {
        return data()
      },
      variable: id => reference(false, id),
      flag: id => reference(true, id),
      variables: aliases(false, symbols.variables),
      flags: aliases(true, symbols.flags),
    }
  }
  object(
    id?: string | null,
    draft?: ScriptTransactionDraft,
    restoreObject?: (id: string) => ScriptObject | null,
  ): ScriptObject | null {
    if (id === undefined || id === null) return null
    const object = restoreObject ? restoreObject(key(id)) : this.host.getObject(key(id), draft)
    if (!object || object.id !== id) throw new ScriptError('OBJECT_NOT_FOUND', `Script target ${id} is unavailable`)
    const copy = {
      ...object,
      ...(object.location ? { location: Object.freeze([...object.location]) as readonly [number, number] } : {}),
    }
    return Object.freeze(copy)
  }
  invocation(
    raw: unknown,
    draft?: ScriptTransactionDraft,
    restoreObject?: (id: string) => ScriptObject | null,
  ): ScriptInvocation {
    if (
      !record(raw) ||
      typeof raw.scriptId !== 'string' ||
      Object.keys(raw).some(
        name =>
          ![
            'scriptId',
            'entryLine',
            'attachmentId',
            'attachmentPoint',
            'triggererId',
            'attacheeId',
            'extraId',
            'playerId',
          ].includes(name),
      ) ||
      [raw.triggererId, raw.attacheeId, raw.extraId, raw.playerId].some(
        value => value !== undefined && value !== null && typeof value !== 'string',
      ) ||
      (raw.attachmentId !== undefined && typeof raw.attachmentId !== 'string')
    )
      throw new ScriptError('INVALID_INVOCATION', 'Expected a script invocation')
    const invocation = raw as unknown as ScriptInvocation
    this.definition(invocation.scriptId)
    integer(invocation.entryLine ?? 0, 0, 1000000)
    if (invocation.attachmentId !== undefined) key(invocation.attachmentId)
    if (invocation.attachmentPoint !== undefined) integer(invocation.attachmentPoint, 0, 35)
    for (const id of [invocation.triggererId, invocation.attacheeId, invocation.extraId, invocation.playerId])
      this.object(id, draft, restoreObject)
    return Object.fromEntries(
      Object.entries(invocation).filter(([, value]) => value !== undefined),
    ) as unknown as ScriptInvocation
  }
  prepare(invocation: ScriptInvocation): PreparedScriptTransaction {
    return this.prepareSequence([invocation])
  }
  /** Trusted host convenience; no copied-header fields enter serialized calls. */
  prepareWithHeader(invocation: ScriptInvocation, header: ScriptCopiedHeader): PreparedScriptTransaction {
    return this.prepareDraft(draft => draft.invokeWithHeader(invocation, header), {
      scriptId: 'engine:copied-header',
      line: 0,
    })
  }
  copiedHeader(raw: ScriptCopiedHeader): ScriptCopiedHeader {
    const invalid = (): never => {
      throw new ScriptError('INVALID_INVOCATION', 'Expected exact copied script header data')
    }
    if (!record(raw) || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return invalid()
    const keys = Reflect.ownKeys(raw)
    if (keys.length !== 3 || keys.some(name => !['scriptId', 'flags', 'counters'].includes(name as string)))
      return invalid()
    const descriptors = Object.getOwnPropertyDescriptors(raw)
    if (['scriptId', 'flags', 'counters'].some(name => !descriptors[name] || !own(descriptors[name], 'value')))
      return invalid()
    const scriptId: unknown = descriptors.scriptId.value,
      flags: unknown = descriptors.flags.value,
      counters: unknown = descriptors.counters.value
    if (
      typeof scriptId !== 'string' ||
      typeof flags !== 'number' ||
      !Array.isArray(counters) ||
      Object.getPrototypeOf(counters) !== Array.prototype ||
      counters.length !== 4 ||
      Reflect.ownKeys(counters).length !== 5
    )
      return invalid()
    const values: number[] = []
    for (let index = 0; index < 4; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(counters, String(index))
      if (!descriptor || !own(descriptor, 'value') || typeof descriptor.value !== 'number') return invalid()
      values.push(integer(descriptor.value, 0, 255))
    }
    // Shared code also runs in browsers, where there is no isProxy intrinsic.
    // After rejecting accessors, the platform clone rejects proxy containers;
    // no executable/custom header fields are ever carried into the invocation.
    try {
      structuredClone(raw)
    } catch {
      return invalid()
    }
    return Object.freeze({
      scriptId: key(scriptId),
      flags: integer(flags, 0, 0xffffffff),
      counters: Object.freeze(values),
    })
  }
  invokeWithHeader(
    raw: ScriptInvocation,
    rawHeader: ScriptCopiedHeader,
    execution: Execution,
    onReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
  ): boolean {
    if (!record(raw) || 'attachmentId' in raw)
      throw new ScriptError('INVALID_INVOCATION', 'Copied header invocation cannot identify a physical attachment')
    if (onReturn !== undefined && typeof onReturn !== 'function')
      throw new ScriptError('INVALID_INVOCATION', 'Copied header observer must be synchronous')
    const header = this.copiedHeader(rawHeader),
      invocation = this.invocation(raw, execution.draft)
    if (own(invocation, 'attachmentId'))
      throw new ScriptError('INVALID_INVOCATION', 'Copied header invocation cannot identify a physical attachment')
    if (invocation.scriptId !== header.scriptId)
      throw new ScriptError('INVALID_INVOCATION', 'Copied header script identity differs from invocation')
    return this.execute(invocation, execution, header, onReturn)
  }
  prepareExecution(
    source: SourceLocation,
    prepare: (execution: Execution, draft: ScriptTransactionDraft) => boolean | void,
    hostPreparation = false,
  ): PreparedScriptTransaction {
    this.assertIdle()
    const expectedRevision = this.revision,
      previous = this.state
    this.phase = 'preparing'
    const execution: Execution = {
      candidate: this.snapshot(),
      effects: [],
      teleports: [],
      dialogues: [],
      participants: [],
      steps: 0,
      depth: 0,
      source: { ...source },
    }
    const capability = this.createDraft(execution, hostPreparation)
    try {
      const runDefault = prepare(execution, capability.draft)
      capability.assertHealthy()
      if (runDefault !== undefined && typeof runDefault !== 'boolean')
        throw new ScriptError(
          'INVALID_FLOW',
          'Script preparation must complete synchronously with a boolean or no result',
        )
      return this.transaction(execution, runDefault ?? false, capability, expectedRevision, previous)
    } catch (error) {
      discardParticipants(execution.participants)
      throw this.diagnostic(error, execution.source)
    } finally {
      capability.revoke()
      this.phase = 'idle'
    }
  }
  /** Dialogue effects and negative SCR continuations share one candidate. A
   * thrown draft operation poisons it even if a driver accidentally catches the
   * error. Capabilities cannot be retained and used by a later turn or promise. */
  prepareDraft(
    prepare: (draft: ScriptTransactionDraft) => boolean | void,
    source: SourceLocation = { scriptId: 'engine:draft', line: 0 },
  ): PreparedScriptTransaction {
    return this.prepareExecution(source, (_execution, draft) => {
      if (typeof prepare !== 'function')
        throw new ScriptError('INVALID_INVOCATION', 'Expected a synchronous draft preparation')
      key(source.scriptId)
      integer(source.line, 0, 2147483647)
      return prepare(draft)
    })
  }
  /** Trusted synchronous native preparation only. This is absent from every
   * ScriptApi/draft capability. Only work outside an actual SCR/public game API
   * call uses the fixed host counter; all such calls share the original SCR
   * budget, including public contexts retained by a synchronous host callback. */
  prepareHostDraft(
    prepare: (draft: ScriptTransactionDraft) => boolean | void,
    source: SourceLocation = { scriptId: 'engine:host-draft', line: 0 },
  ): PreparedScriptTransaction {
    return this.prepareExecution(
      source,
      (_execution, draft) => {
        if (typeof prepare !== 'function')
          throw new ScriptError('INVALID_INVOCATION', 'Expected a synchronous draft preparation')
        key(source.scriptId)
        integer(source.line, 0, 2147483647)
        return prepare(draft)
      },
      true,
    )
  }
  /** Trusted engine continuation within an existing transaction, such as the
   * original immediate NPC damage response. Absent from ScriptApi and drafts.
   * Native work shares the same fixed host quotas; nested SCR and retained
   * public contexts keep their original instruction/participant quotas. */
  runNativeEffect<T>(draft: ScriptTransactionDraft, prepare: () => T): T {
    const execution = this.activeDrafts.get(draft)
    if (!execution?.runNativeEffect)
      throw new ScriptError('INVALID_INVOCATION', "Native effect requires this engine's active draft")
    return execution.runNativeEffect(prepare)
  }
  createDraft(
    execution: Execution,
    hostPreparation = false,
  ): { draft: ScriptTransactionDraft; assertHealthy(): void; revoke(): void } {
    let active = true,
      fault: unknown,
      failed = false,
      hostSteps = 0,
      scriptOriginDepth = 0,
      nativeParticipants = 0,
      nativeReservations = 0,
      scriptReservations = 0
    let nativeScope: { depth: number; origin: number } | null = null
    const nativeWork = () =>
      nativeScope !== null
        ? execution.depth === nativeScope.depth && scriptOriginDepth === nativeScope.origin
        : hostPreparation && execution.depth === 0 && scriptOriginDepth === 0
    const hostSource = Object.freeze({ ...execution.source })
    const operation = <T>(action: () => T, fromScript = false): T => {
      if (!active) throw new ScriptError('EXPIRED_DRAFT', 'Script draft is no longer active')
      if (failed) throw fault
      try {
        if (nativeWork() && !fromScript) {
          if (++hostSteps > MAX_HOST_PREPARATION_STEPS)
            throw new ScriptError('HOST_BUDGET', 'Native host preparation budget exceeded', hostSource)
        } else if (++execution.steps > this.maxSteps)
          throw new ScriptError('SCRIPT_BUDGET', 'Script instruction budget exceeded')
        if (fromScript) scriptOriginDepth++
        try {
          return action()
        } finally {
          if (fromScript) scriptOriginDepth--
        }
      } catch (error) {
        failed = true
        fault = this.diagnostic(error, execution.source)
        throw fault
      }
    }
    const attachment = (reference: ScriptAttachmentReference): AttachmentState => {
      if (!record(reference) || typeof reference.id !== 'string' || typeof reference.scriptId !== 'string')
        throw new ScriptError('INVALID_ATTACHMENT', 'Expected a live attachment identity and script')
      const binding = execution.candidate.attachments[key(reference.id)]
      if (!binding?.scriptId || binding.scriptId !== key(reference.scriptId))
        throw new ScriptError('INVALID_ATTACHMENT', 'Script binding changed or is missing')
      return binding
    }
    // Quotas share one ordered rollback list, but native preparation cannot
    // consume the original sixteen SCR/public-API participant slots. Reserve
    // before participant getters/.bind run so nested capture is bounded too.
    execution.appendParticipant = (participant, capture, scriptOnly = false) => {
      const native = !scriptOnly && nativeWork()
      const checkBudget = (extra: number) => {
        if (native) {
          if (nativeParticipants + nativeReservations + extra > MAX_HOST_PREPARATION_PARTICIPANTS)
            throw new ScriptError('HOST_BUDGET', 'Native host participant budget exceeded', hostSource)
        } else if (execution.participants.length - nativeParticipants + scriptReservations + extra > 16)
          throw new ScriptError('SCRIPT_BUDGET', 'Too many host participants')
      }
      checkBudget(1)
      if (native) nativeReservations++
      else scriptReservations++
      try {
        const captured = capture ? captureParticipant(participant) : participant
        checkBudget(0)
        execution.participants.push(captured)
        if (native) nativeParticipants++
        // A getter may catch a nested first fault yet return a valid receipt.
        // Keep that completed capture in the ordered discard list before unwind.
        if (failed) throw fault
      } finally {
        if (native) nativeReservations--
        else scriptReservations--
      }
    }
    const enlisted = new Set<PreparedScriptParticipant>()
    const draft: ScriptTransactionDraft = Object.freeze({
      guard: <T>(prepare: () => T): T =>
        operation(() => {
          if (typeof prepare !== 'function')
            throw new ScriptError('INVALID_INVOCATION', 'Expected synchronous host preparation')
          const value = prepare()
          if (
            value !== null &&
            (typeof value === 'object' || typeof value === 'function') &&
            typeof (value as { then?: unknown }).then === 'function'
          ) {
            // The transaction rejects synchronously. Consume a later rejection
            // too, so invalid async host code cannot become an unhandled error.
            void Promise.resolve(value as unknown).catch(() => {})
            throw new ScriptError('INVALID_INVOCATION', 'Host preparation cannot return a promise')
          }
          return value
        }),
      gameClockMs: (): number => operation(() => execution.candidate.clockMs),
      enqueueHostEvent: (event: ScriptHostEvent, delayGameMs: number): string =>
        operation(() => {
          integer(delayGameMs)
          const value = this.hostEvent(event, draft, execution.restoreObject, execution)
          if (value.kind === 'original-spell') integer(delayGameMs, 0, 0xffffffff)
          if (value.kind === 'original-newspaper') {
            if (delayGameMs < 1 || delayGameMs > 86400000)
              throw new ScriptError('INVALID_TIMER', 'Newspapers require a bounded positive day interval')
            if (execution.candidate.scheduled.some(call => call.event?.kind === 'original-newspaper'))
              throw new ScriptError('INVALID_TIMER', 'This world already has its newspaper event')
          }
          if (value.kind === 'original-object-lock' && delayGameMs !== 3600000 && delayGameMs !== 86400000)
            throw new ScriptError('INVALID_TIMER', 'Lock requires one game hour or one game day')
          if (value.kind === 'original-resting') {
            if (delayGameMs !== 3600000) throw new ScriptError('INVALID_TIMER', 'Resting requires one game hour')
            const existing = execution.candidate.scheduled.find(
              call => call.event?.kind === 'original-resting' && call.event.holderId === value.holderId,
            )
            // Coalescing retains the original ID, deadline and saved timestamp.
            // In particular it consumes neither a new sequence nor another slot.
            if (existing) return existing.id
          }
          if (value.kind === 'original-fatigue') {
            if (delayGameMs !== 80000)
              throw new ScriptError('INVALID_TIMER', 'Fatigue recovery requires80000 game milliseconds')
            const existing = execution.candidate.scheduled.find(
              call =>
                call.event?.kind === 'original-fatigue' &&
                call.event.holderId === value.holderId &&
                call.event.subtype === value.subtype,
            )
            if (existing) return existing.id
          }
          const { id, dueMs } = this.nextScheduled(execution.candidate, delayGameMs)
          execution.candidate.scheduled.push({ id, dueMs, event: value })
          return id
        }),
      cancelHostEvents: (kind: ScriptHostEventKind, holderId: string | null): number =>
        operation(() => {
          if (
            kind !== 'original-stock-refresh' &&
            kind !== 'original-object-lock' &&
            kind !== 'original-item-decay' &&
            kind !== 'original-corpse-decay' &&
            kind !== 'original-combat-focus' &&
            kind !== 'original-resting' &&
            kind !== 'original-fatigue' &&
            kind !== 'original-newspaper'
          )
            throw new ScriptError('INVALID_TIMER', 'Unknown host event kind')
          if (holderId !== null) key(holderId)
          const before = execution.candidate.scheduled.length
          execution.candidate.scheduled = execution.candidate.scheduled.filter(
            call => !(call.event !== undefined && call.event.kind === kind && call.event.holderId === holderId),
          )
          return before - execution.candidate.scheduled.length
        }),
      originalSpellEvents: (runId: number): readonly ScheduledScriptSpellEvent[] =>
        operation(() => {
          integer(runId, 0, 511)
          return Object.freeze(
            execution.candidate.scheduled.flatMap(call =>
              call.event?.kind === 'original-spell' && call.event.runId === runId
                ? [Object.freeze({ id: call.id, dueMs: call.dueMs, event: Object.freeze({ ...call.event }) })]
                : [],
            ),
          )
        }),
      cancelOriginalSpellEvents: (runId: number, mode?: 1 | 2 | 3): number =>
        operation(() => {
          integer(runId, 0, 511)
          if (mode !== undefined) integer(mode, 1, 3)
          const before = execution.candidate.scheduled.length
          execution.candidate.scheduled = execution.candidate.scheduled.filter(
            call =>
              !(
                call.event?.kind === 'original-spell' &&
                call.event.runId === runId &&
                (mode === undefined || call.event.mode === mode)
              ),
          )
          return before - execution.candidate.scheduled.length
        }),
      attachmentBinding: (id: string): Readonly<ScriptAttachmentReference> | null =>
        operation(() => {
          const identity = key(id),
            binding = execution.candidate.attachments[identity]
          return binding?.scriptId ? Object.freeze({ id: identity, scriptId: binding.scriptId }) : null
        }),
      initializeSourceAttachment: (id: string): void =>
        operation(() => {
          const identity = key(id),
            parsed = this.physicalAttachment(identity),
            object = this.object(parsed.objectId, draft)
          if (!object) throw new ScriptError('INVALID_OBJECT', 'Source attachment owner is unavailable')
          const proof = this.sourceSlot(object, parsed.point, execution, identity)
          if (own(execution.candidate.attachments, identity)) return
          if (Object.keys(execution.candidate.attachments).length >= MAX_ATTACHMENTS)
            throw new ScriptError('INVALID_ATTACHMENT', 'Too many script attachments')
          const definition = proof.initial.scriptId === null ? undefined : this.definition(proof.initial.scriptId)
          const data = structuredClone(definition?.attachmentSchema?.defaults ?? {})
          this.validateData(data, definition?.attachmentSchema)
          const row = {
            scriptId: proof.initial.scriptId ?? '',
            flags: proof.initial.flags,
            counters: [...proof.initial.counters],
            data,
          }
          planningSetAdd.call(nativePlanningAttachmentRows, row)
          execution.candidate.attachments[identity] = row
        }),
      objectIsOff: (id: string): boolean =>
        operation(() => {
          const identity = key(id)
          if (!this.object(identity, draft)) throw new ScriptError('INVALID_OBJECT', `Unknown object: ${identity}`)
          return own(execution.candidate.off, identity) ? execution.candidate.off[identity] : this.host.isOff(identity)
        }),
      stationaryObjectPose: (id: string) =>
        operation(() => {
          const identity = key(id),
            object = this.object(identity, draft)
          if (!object?.mapId || !object.location || execution.teleports.some(write => write.targetId === identity)) {
            throw new ScriptError(
              'UNSUPPORTED_OPERATION',
              `Stationary native service requires a current pose without pending travel: ${identity}`,
            )
          }
          return Object.freeze({
            mapId: object.mapId,
            location: Object.freeze([...object.location]) as readonly [number, number],
          })
        }),
      attachmentFlag: (reference: ScriptAttachmentReference, index: number): 0 | 1 =>
        operation(() => {
          slot(index, 31)
          return ((attachment(reference).flags >>> index) & 1) as 0 | 1
        }),
      setAttachmentFlag: (reference: ScriptAttachmentReference, index: number, value: 0 | 1): void =>
        operation(() => {
          slot(index, 31)
          integer(value, 0, 1)
          const binding = attachment(reference)
          binding.flags = ((binding.flags & ~(1 << index)) | (value << index)) >>> 0
        }),
      sharedFlag: (moduleId: string, id: number): 0 | 1 =>
        operation(() => {
          moduleKey(moduleId)
          slot(id, 65535)
          return (execution.candidate.shared.flags[`${moduleId}:${id}`] ?? 0) as 0 | 1
        }),
      setSharedFlag: (moduleId: string, id: number, value: 0 | 1): void =>
        operation(() => {
          moduleKey(moduleId)
          slot(id, 65535)
          integer(value, 0, 1)
          execution.candidate.shared.flags[`${moduleId}:${id}`] = value
        }),
      attachmentCounter: (reference: ScriptAttachmentReference, index: number): number =>
        operation(() => {
          slot(index, 3)
          return attachment(reference).counters[index]!
        }),
      setAttachmentCounter: (reference: ScriptAttachmentReference, index: number, value: number): void =>
        operation(() => {
          slot(index, 3)
          integer(value, -2147483648, 2147483647)
          attachment(reference).counters[index] = value & 0xff
        }),
      random: (min: number, max: number): number => operation(() => this.random(execution.candidate, min, max)),
      randomProfile: () => operation(() => this.randomProfile),
      seedOriginalRandom: (seed: number): void =>
        operation(() => {
          if (this.randomProfile !== 'original-lcg15-v1')
            throw new ScriptError('INVALID_STATE', 'Native seed writes require the original random profile')
          execution.candidate.rng = integer(seed, 0, 0xffffffff)
        }),
      invoke: (invocation: ScriptInvocation): boolean =>
        operation(() => {
          const callerSource = execution.source
          try {
            return this.execute(this.invocation(invocation, draft), execution)
          } catch (error) {
            throw this.diagnostic(error, execution.source)
          } finally {
            // A later native fault belongs to its caller, not the last successful
            // script row. Callee faults are diagnosed before restoring that scope.
            execution.source = callerSource
          }
        }),
      invokeWithHeader: (
        invocation: ScriptInvocation,
        header: ScriptCopiedHeader,
        onReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
      ): boolean =>
        operation(() => {
          const callerSource = execution.source
          try {
            return this.invokeWithHeader(invocation, header, execution, onReturn)
          } catch (error) {
            throw this.diagnostic(error, execution.source)
          } finally {
            execution.source = callerSource
          }
        }),
      enlist: (participant: PreparedScriptParticipant): void =>
        operation(() => {
          if (enlisted.has(participant)) throw new ScriptError('INVALID_EFFECT', 'Host participant is already enlisted')
          enlisted.add(participant)
          execution.appendParticipant!(participant, true)
        }),
    })
    execution.draft = draft
    execution.operation = action => operation(action, true)
    execution.runNativeEffect = prepare =>
      operation(() => {
        const previous = nativeScope
        nativeScope = { depth: execution.depth, origin: scriptOriginDepth }
        try {
          return draft.guard(prepare)
        } finally {
          nativeScope = previous
        }
      })
    this.activeDrafts.set(draft, execution)
    let planning: NativePlanningExecution | undefined
    if (planningSetHas.call(nativePlanningSnapshots, execution.candidate)) {
      const candidate = execution.candidate
      for (const row of Object.values(candidate.attachments)) planningSetAdd.call(nativePlanningAttachmentRows, row)
      // Draft methods already retain their Execution. This ephemeron adds no
      // WeakRef keep-alive job for every ordinary transaction snapshot.
      planning = {
        owner: this,
        execution,
        candidate,
        off: candidate.off,
        attachments: candidate.attachments,
        teleports: execution.teleports,
        active: true,
      }
      planningWeakSet.call(nativePlanningExecutions, draft, planning)
    }
    return {
      draft,
      assertHealthy() {
        if (failed) throw fault
      },
      revoke: () => {
        active = false
        if (planning) planning.active = false
        this.activeDrafts.delete(draft)
      },
    }
  }
  /** Ordered hooks share a candidate and one transaction. A veto stops later
   * hooks; a fault discards every pending effect, including earlier hooks. */
  prepareSequence(invocations: readonly ScriptInvocation[]): PreparedScriptTransaction {
    this.assertIdle()
    if (!Array.isArray(invocations) || invocations.length < 1 || invocations.length > 16)
      throw new ScriptError('INVALID_INVOCATION', 'Expected 1–16 ordered script invocations')
    const first = invocations[0]
    if (!record(first) || typeof first.scriptId !== 'string')
      throw new ScriptError('INVALID_INVOCATION', 'Expected a script invocation')
    return this.prepareExecution(
      { scriptId: first.scriptId, line: typeof first.entryLine === 'number' ? first.entryLine : 0 },
      execution => {
        let runDefault = true
        for (const [index, raw] of invocations.entries()) {
          let invocation = this.invocation(raw, execution.draft)
          if (index > 0 && invocation.attachmentId) {
            const binding = execution.candidate.attachments[invocation.attachmentId]
            if (!binding?.scriptId) continue
            invocation = { ...invocation, scriptId: binding.scriptId }
          }
          if (!this.execute(invocation, execution)) {
            runDefault = false
            break
          }
        }
        return runDefault
      },
    )
  }
  diagnostic(error: unknown, source: SourceLocation): ScriptError {
    if (error instanceof ScriptError && error.source) return error
    const code = error instanceof ScriptError ? error.code : 'SCRIPT_FAILED',
      isError = error instanceof Error
    return new ScriptError(
      code,
      isError ? error.message : String(error),
      { ...source },
      isError ? { cause: error } : undefined,
    )
  }
  random(candidate: ScriptSnapshot, min: number, max: number): number {
    if (this.randomProfile === 'original-lcg15-v1') {
      const result = originalRandomBetween(candidate.rng, min, max)
      candidate.rng = result.seed
      return result.value
    }
    integer(min, -2147483648, 2147483647)
    integer(max, min, 2147483647)
    let value = candidate.rng
    value ^= value << 13
    value ^= value >>> 17
    value ^= value << 5
    candidate.rng = value >>> 0
    return min + Math.floor((candidate.rng / 0x100000000) * (max - min + 1))
  }
  hostEvent(
    raw: unknown,
    draft?: ScriptTransactionDraft,
    restoreObject?: (id: string) => ScriptObject | null,
    enqueueExecution?: Execution,
  ): ScriptHostEvent {
    validateJson(raw)
    if (!record(raw) || (raw.holderId !== null && typeof raw.holderId !== 'string'))
      throw new ScriptError('INVALID_TIMER', 'Invalid typed host event')
    if (raw.kind === 'original-spell') {
      if (
        Reflect.ownKeys(raw).length !== 5 ||
        !['kind', 'nativeType', 'holderId', 'runId', 'mode'].every(name => own(raw, name)) ||
        raw.nativeType !== 5 ||
        raw.holderId !== null
      )
        throw new ScriptError(
          'INVALID_TIMER',
          'Spell event requires its native5 run/mode payload without an object holder',
        )
      integer(raw.runId as number, 0, 511)
      integer(raw.mode as number, 1, 3)
      return {
        kind: 'original-spell',
        nativeType: 5,
        holderId: null,
        runId: raw.runId as number,
        mode: raw.mode as 1 | 2 | 3,
      }
    }
    if (raw.kind === 'original-newspaper') {
      if (
        Reflect.ownKeys(raw).length !== 3 ||
        !['kind', 'nativeType', 'holderId'].every(name => own(raw, name)) ||
        raw.nativeType !== 27 ||
        raw.holderId !== null
      )
        throw new ScriptError('INVALID_TIMER', 'Newspaper event requires its global operand-free native27 payload')
      return { kind: 'original-newspaper', nativeType: 27, holderId: null }
    }
    const focus = raw.kind === 'original-combat-focus',
      corpse = raw.kind === 'original-corpse-decay',
      decay = raw.kind === 'original-item-decay',
      resting = raw.kind === 'original-resting',
      fatigue = raw.kind === 'original-fatigue',
      lock = raw.kind === 'original-object-lock'
    const fields = fatigue
      ? ['kind', 'nativeType', 'holderId', 'subtype', 'scheduledAtSeconds']
      : focus || corpse || decay || resting
        ? ['kind', 'nativeType', 'holderId', 'scheduledAtSeconds']
        : ['kind', 'nativeType', 'holderId']
    if (
      Reflect.ownKeys(raw).length !== fields.length ||
      !fields.every(name => own(raw, name)) ||
      (fatigue
        ? raw.nativeType !== 8 || typeof raw.holderId !== 'string' || !raw.holderId.length || raw.subtype !== 0
        : focus
          ? raw.nativeType !== 26
          : corpse
            ? raw.nativeType !== 24
            : decay
              ? raw.nativeType !== 25
              : resting
                ? raw.nativeType !== 7 || typeof raw.holderId !== 'string' || !raw.holderId.length
                : lock
                  ? raw.nativeType !== 21
                  : raw.kind !== 'original-stock-refresh' || raw.nativeType !== 22)
    )
      throw new ScriptError('INVALID_TIMER', 'Invalid typed host event')
    if (focus || corpse || decay || resting || fatigue)
      integer(raw.scheduledAtSeconds as number, -0x80000000, 0x7fffffff)
    // At enqueue a lifecycle tombstone becomes null before ordinary lookup,
    // which may already hide the destroyed holder.
    const holderId =
      enqueueExecution && this.scheduledTargetDestroyed(raw.holderId as string | null, enqueueExecution)
        ? null
        : (raw.holderId as string | null)
    // Type24 can name an unpublished native Scenery allocation. Its Source
    // World validates real lifetime/ownership at finalization and dispatch;
    // requiring a public ScriptObject here would publish a newborn early.
    if (corpse) {
      if (holderId !== null) key(holderId)
      return {
        kind: 'original-corpse-decay',
        nativeType: 24,
        holderId,
        scheduledAtSeconds: raw.scheduledAtSeconds as number,
      }
    }
    const holder = holderId === null ? null : this.object(holderId, draft, restoreObject)
    if (focus) {
      if (holder && holder.type !== 'Npc')
        throw new ScriptError('INVALID_TIMER', 'Combat-focus target must be an actual NPC')
      return {
        kind: 'original-combat-focus',
        nativeType: 26,
        holderId,
        scheduledAtSeconds: raw.scheduledAtSeconds as number,
      }
    }
    if (fatigue) {
      if (holderId === null || !holder || (holder.type !== 'Pc' && holder.type !== 'Npc'))
        throw new ScriptError('INVALID_TIMER', 'Fatigue target must be an actual PC or NPC')
      return {
        kind: 'original-fatigue',
        nativeType: 8,
        holderId,
        subtype: 0,
        scheduledAtSeconds: raw.scheduledAtSeconds as number,
      }
    }
    if (resting) {
      if (!holder || (holder.type !== 'Pc' && holder.type !== 'Npc'))
        throw new ScriptError('INVALID_TIMER', 'Resting target must be an actual critter')
      return {
        kind: 'original-resting',
        nativeType: 7,
        holderId: holderId!,
        scheduledAtSeconds: raw.scheduledAtSeconds as number,
      }
    }
    if (lock) {
      if (holder && holder.type !== 'Portal' && holder.type !== 'Container')
        throw new ScriptError('INVALID_TIMER', 'Lock target must be a Portal or Container')
      return { kind: 'original-object-lock', nativeType: 21, holderId }
    }
    if (
      holder &&
      (decay
        ? ![
            'Weapon',
            'Ammo',
            'Armor',
            'Gold',
            'Food',
            'Scroll',
            'Key',
            'KeyRing',
            'Keyring',
            'Written',
            'Generic',
          ].includes(holder.type ?? '')
        : holder.type !== 'Npc' && holder.type !== 'Container')
    ) {
      throw new ScriptError(
        'INVALID_TIMER',
        decay ? 'Item decay target must be an item' : 'Stock refresh target must be an NPC or Container',
      )
    }
    return decay
      ? { kind: 'original-item-decay', nativeType: 25, holderId, scheduledAtSeconds: raw.scheduledAtSeconds as number }
      : { kind: 'original-stock-refresh', nativeType: 22, holderId }
  }
  nextScheduled(candidate: ScriptSnapshot, delayGameMs: number): { id: string; dueMs: number } {
    if (candidate.scheduled.length >= 4096) throw new ScriptError('SCRIPT_BUDGET', 'Too many scheduled calls')
    integer(delayGameMs)
    integer(candidate.nextCall, 1, Number.MAX_SAFE_INTEGER - 1)
    const dueMs = integer(candidate.clockMs + delayGameMs),
      id = `call:${candidate.nextCall++}`
    return { id, dueMs }
  }
  /** Original Script time-events retain triggerer/attachee identities only.
   * A tombstone present at enqueue becomes null; a retained identity destroyed
   * later suppresses that due callback. Immediate object views stay valid. */
  scheduledTargetDestroyed(id: string | null | undefined, execution: Execution): boolean {
    if (id === undefined || id === null || !this.host.items) return false
    return execution.operation!(() => {
      if (typeof this.host.items!.isDestroyed !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Scheduled object destruction state is unavailable')
      const destroyed = this.host.items!.isDestroyed(key(id), execution.draft)
      if (typeof destroyed !== 'boolean')
        throw new ScriptError('INVALID_STATE', 'Invalid scheduled object destruction state')
      return destroyed
    })
  }
  execute(
    invocation: ScriptInvocation,
    execution: Execution,
    copiedHeader?: ScriptCopiedHeader,
    onCopiedHeaderReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
  ) {
    return executeScript(this, this.#floatingSpeechRequests, invocation, execution, copiedHeader, onCopiedHeaderReturn)
  }
  prepareAdvance(
    elapsedMs: number,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
  ): PreparedScriptTransaction {
    this.assertIdle()
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0)
      throw new ScriptError('INVALID_CLOCK', 'Invalid elapsed game time')
    return this.#prepareClockAdvance(Math.round(Math.min(elapsedMs, 250) * 8), advanceWorld, beforeScheduled)
  }
  /** Trusted server time passage, independent of real animation milliseconds.
   * Ordinary frames retain their250ms clamp. Due callbacks keep queue order
   * and execute in the same real transaction at the resulting game time. */
  prepareGameTimePassage(
    gameMilliseconds: number,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
  ): PreparedScriptTransaction {
    this.assertIdle()
    if (!Number.isSafeInteger(gameMilliseconds) || gameMilliseconds < 0 || gameMilliseconds > 86400000)
      throw new ScriptError('INVALID_CLOCK', 'Game time passage requires0..86400000 integer milliseconds')
    return this.#prepareClockAdvance(gameMilliseconds, advanceWorld, beforeScheduled)
  }
  #prepareClockAdvance(
    gameMilliseconds: number,
    advanceWorld?: (draft: ScriptTransactionDraft) => void,
    beforeScheduled?: (draft: ScriptTransactionDraft) => void,
  ): PreparedScriptTransaction {
    return this.prepareExecution({ scriptId: 'engine:clock', line: 0 }, execution => {
      execution.candidate.clockMs = integer(execution.candidate.clockMs + gameMilliseconds)
      // A Source animation pump accepts its one clock before timer callbacks.
      // Ordinary events created by those scripts therefore enter PENDING.
      // Both stages share this actual draft and rewind with its clock/effects.
      if (
        beforeScheduled &&
        synchronousFinalization(beforeScheduled(execution.draft!), 'Before scheduled world advance') !== undefined
      )
        throw new ScriptError('INVALID_EFFECT', 'Before scheduled world advance must finish without a return value')
      let calls = 0
      while (true) {
        // Native45B8C0 inserts before existing equal dates: newer events run first.
        execution.candidate.scheduled.sort((a, b) => a.dueMs - b.dueMs || Number(b.id.slice(5)) - Number(a.id.slice(5)))
        const call = execution.candidate.scheduled[0]
        if (!call || call.dueMs > execution.candidate.clockMs) break
        if (++calls > this.maxSteps) throw new ScriptError('SCRIPT_BUDGET', 'Scheduled call budget exceeded')
        execution.candidate.scheduled.shift()
        execution.source = { scriptId: 'engine:clock', line: 0, operation: 'scheduled-object-validation' }
        if (call.event !== undefined) {
          // A destroyed object may already be hidden from ordinary object
          // lookup. Consume its saved timer using the lifecycle tombstone.
          const discarded =
            call.event.kind !== 'original-newspaper' &&
            call.event.kind !== 'original-spell' &&
            (call.event.holderId === null || this.scheduledTargetDestroyed(call.event.holderId, execution))
          if (discarded) {
            if (this.host.discardHostEvent) {
              const event = Object.freeze({ ...call.event })
              if (this.#hostEventDispatch !== null)
                throw new ScriptError('INVALID_INVOCATION', 'Host event discard cannot reenter')
              this.#hostEventDispatch = Object.freeze({
                draft: execution.draft!,
                event,
                discarded: true,
                id: call.id,
                dueMs: call.dueMs,
              })
              try {
                execution.draft!.guard(() => {
                  if (
                    synchronousFinalization(
                      this.host.discardHostEvent!(event, execution.draft!),
                      'Host event discard',
                    ) !== undefined
                  )
                    throw new ScriptError(
                      'INVALID_EFFECT',
                      'Host event discard must finish synchronously without a return value',
                    )
                })
              } finally {
                this.#hostEventDispatch = null
              }
            }
            continue
          }
          const event = this.hostEvent(call.event, execution.draft, execution.restoreObject)
          execution.source = { scriptId: 'engine:clock', line: 0, operation: `host-event:${event.kind}` }
          if (this.#hostEventDispatch !== null)
            throw new ScriptError('INVALID_INVOCATION', 'Host event dispatch cannot reenter')
          this.#hostEventDispatch = Object.freeze({
            draft: execution.draft!,
            event: Object.freeze(event),
            discarded: false,
            id: call.id,
            dueMs: call.dueMs,
          })
          try {
            execution.draft!.guard(() => {
              if (typeof this.host.dispatchHostEvent !== 'function')
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Typed host event dispatch is unavailable')
              const result: unknown = this.host.dispatchHostEvent(Object.freeze(event), execution.draft!)
              if (result !== undefined) {
                if (
                  result &&
                  (typeof result === 'object' || typeof result === 'function') &&
                  typeof (result as { then?: unknown }).then === 'function'
                )
                  void Promise.resolve(result).catch(() => {})
                throw new ScriptError(
                  'INVALID_EFFECT',
                  'Host event dispatch must finish synchronously without a return value',
                )
              }
            })
          } finally {
            this.#hostEventDispatch = null
          }
        } else {
          if (
            this.scheduledTargetDestroyed(call.invocation.triggererId, execution) ||
            this.scheduledTargetDestroyed(call.invocation.attacheeId, execution)
          )
            continue
          this.execute(this.invocation(call.invocation, execution.draft), execution)
        }
      }
      // Server-owned idle systems join this clock transaction. Their effects,
      // scheduled scripts and the clock either commit together or all rewind.
      if (
        advanceWorld &&
        synchronousFinalization(advanceWorld(execution.draft!), 'World clock advance') !== undefined
      ) {
        throw new ScriptError('INVALID_EFFECT', 'World clock advance must finish without a return value')
      }
    })
  }
  prepareRestore(document: unknown, restoreObject?: (id: string) => ScriptObject | null): PreparedScriptTransaction {
    return this.prepareExecution({ scriptId: 'engine:restore', line: 0 }, execution => {
      execution.restoring = true
      this.validateSnapshot(document, restoreObject, undefined, undefined, execution)
      execution.restoreObject = restoreObject
      execution.candidate = structuredClone(document)
    })
  }
  validateSnapshot(
    document: unknown,
    restoreObject?: (id: string) => ScriptObject | null,
    draft?: ScriptTransactionDraft,
    attachmentIds?: ReadonlySet<string>,
    execution?: Execution,
  ): asserts document is ScriptSnapshot {
    validateJson(document)
    if (
      !record(document) ||
      Object.keys(document).sort().join(',') !==
        [
          'version',
          'randomProfile',
          'contentIdentity',
          'clockMs',
          'rng',
          'nextCall',
          'shared',
          'players',
          'attachments',
          'data',
          'off',
          'scheduled',
        ]
          .sort()
          .join(',') ||
      document.version !== 2 ||
      document.randomProfile !== this.randomProfile ||
      document.contentIdentity !== this.resolver.contentIdentity ||
      !record(document.shared) ||
      !record(document.players) ||
      !record(document.attachments) ||
      !record(document.data) ||
      !record(document.off) ||
      !Array.isArray(document.scheduled)
    )
      throw new ScriptError('INVALID_SNAPSHOT', 'Invalid or incompatible script checkpoint')
    integer(document.clockMs as number)
    integer(document.rng as number, this.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0xffffffff)
    integer(document.nextCall as number, 1)
    const required = attachmentIds ?? new Set([...this.bootstrapAttachments, ...this.registeredAttachments.keys()]),
      supplied = Object.keys(document.attachments)
    if (supplied.length > MAX_ATTACHMENTS || [...required].some(id => !own(document.attachments as object, id)))
      throw new ScriptError(
        'INVALID_SNAPSHOT',
        'Script checkpoint required attachment identities differ from this world',
      )
    if (!this.host.attachmentSlot) {
      if (supplied.length !== required.size)
        throw new ScriptError('INVALID_SNAPSHOT', 'Script checkpoint attachment identities differ from this world')
    } else
      for (const id of supplied)
        if (!required.has(id)) {
          if (!execution)
            throw new ScriptError('INVALID_SNAPSHOT', 'Physical slot validation needs an owned preparation')
          const parsed = this.physicalAttachment(id)
          if (execution.inactiveObjectIds?.has(parsed.objectId))
            throw new ScriptError('INVALID_SNAPSHOT', 'Inactive object has an installed optional attachment')
          const captured = execution.attachmentProofs?.get(id)
          if (captured) this.validateSlotProof(captured)
          else {
            // The native proof must not retain/use a revoked draft at apply time.
            // Restore resolves against its staged object graph; normal retained
            // owners use the live immutable source graph for this header proof.
            const object = this.object(parsed.objectId, undefined, restoreObject)
            if (!object) throw new ScriptError('INVALID_SNAPSHOT', 'Optional attachment owner is unavailable')
            this.sourceSlot(object, parsed.point, execution, id)
          }
        }
    const validateStore = (store: unknown, scope: 'shared' | 'player'): void => {
      if (!record(store) || !record(store.variables) || !record(store.flags) || !record(store.data))
        throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script namespace')
      for (const [isFlag, entries] of [
        [false, store.variables],
        [true, store.flags],
      ] as const)
        for (const [id, value] of Object.entries(entries)) {
          if (!/^[a-z][a-z0-9_-]*:(0|[1-9][0-9]*)$/.test(id))
            throw new ScriptError('INVALID_SNAPSHOT', 'Invalid numeric state identity')
          slot(Number(id.split(':')[1]), 65535)
          integer(value as number, isFlag ? 0 : -2147483648, isFlag ? 1 : 2147483647)
        }
      for (const [id, value] of Object.entries(store.data)) {
        key(id)
        if (!record(value)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid module data')
        integer(value.version as number, 1)
        this.validateData(value.value, this.schemas.get(`${scope}:${id}`), value.version as number)
      }
    }
    // Load schemas before validating any custom state, including shared module data.
    for (const id of Object.keys(document.data)) this.definition(id)
    validateStore(document.shared, 'shared')
    for (const [id, store] of Object.entries(document.players)) {
      if (this.object(id, draft, restoreObject)?.type !== 'Pc')
        throw new ScriptError('INVALID_SNAPSHOT', 'PC state belongs to a non-PC object')
      validateStore(store, 'player')
    }
    for (const [id, data] of Object.entries(document.data)) {
      if (!record(data)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script custom data')
      const definition = this.definition(id)
      integer(data.version as number, 1)
      this.validateData(data.value, definition.dataSchema, data.version as number)
    }
    for (const [id, attachment] of Object.entries(document.attachments)) {
      key(id)
      if (
        !record(attachment) ||
        typeof attachment.scriptId !== 'string' ||
        !Array.isArray(attachment.counters) ||
        attachment.counters.length !== 4
      )
        throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script attachment')
      const definition = attachment.scriptId ? this.definition(attachment.scriptId) : undefined
      integer(attachment.flags as number, 0, 0xffffffff)
      attachment.counters.forEach(value => integer(value as number, 0, 255))
      this.validateData(attachment.data, definition?.attachmentSchema)
    }
    for (const [id, off] of Object.entries(document.off)) {
      this.object(id, draft, restoreObject)
      if (typeof off !== 'boolean') throw new ScriptError('INVALID_SNAPSHOT', 'Invalid object Off state')
    }
    const seen = new Set<string>(),
      restingHolders = new Set<string>(),
      fatigueHolders = new Set<string>()
    let newspaper = false
    if (document.scheduled.length > 4096) throw new ScriptError('INVALID_SNAPSHOT', 'Too many scheduled calls')
    for (const call of document.scheduled) {
      if (
        !record(call) ||
        typeof call.id !== 'string' ||
        !/^call:[1-9][0-9]*$/.test(call.id) ||
        seen.has(call.id) ||
        Number(call.id.slice(5)) >= (document.nextCall as number)
      )
        throw new ScriptError('INVALID_SNAPSHOT', 'Invalid scheduled call identity')
      seen.add(call.id)
      integer(call.dueMs as number)
      if (Reflect.ownKeys(call).length === 3 && ['dueMs', 'event', 'id'].every(name => own(call, name))) {
        const event = this.hostEvent(call.event, draft, restoreObject)
        if (event.kind === 'original-newspaper') {
          if (newspaper) throw new ScriptError('INVALID_SNAPSHOT', 'Duplicate global newspaper event')
          newspaper = true
        }
        if (event.kind === 'original-resting') {
          if (restingHolders.has(event.holderId)) throw new ScriptError('INVALID_SNAPSHOT', 'Duplicate Resting holder')
          restingHolders.add(event.holderId)
        }
        if (event.kind === 'original-fatigue') {
          if (fatigueHolders.has(event.holderId))
            throw new ScriptError('INVALID_SNAPSHOT', 'Duplicate Fatigue holder/subtype')
          fatigueHolders.add(event.holderId)
        }
      } else if (Reflect.ownKeys(call).length === 3 && ['dueMs', 'id', 'invocation'].every(name => own(call, name)))
        this.invocation(call.invocation, draft, restoreObject)
      else throw new ScriptError('INVALID_SNAPSHOT', 'Invalid scheduled event shape')
    }
  }
  transaction(
    execution: Execution,
    runDefault: boolean,
    capability: { draft: ScriptTransactionDraft; assertHealthy(): void; revoke(): void },
    expectedRevision: number,
    previous: ScriptSnapshot,
  ): PreparedScriptTransaction {
    // NPC entry effects must join the opening SCR's active candidate. Calling
    // prepare() recursively from a session's apply() would lose those effects.
    const dialogue = execution.dialogues.length
      ? this.host.prepareDialogues?.(structuredClone(execution.dialogues), capability.draft)
      : undefined
    if (execution.dialogues.length && !dialogue)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Original dialogue is unavailable')
    if (dialogue) execution.participants.push(captureParticipant(dialogue))
    capability.assertHealthy()
    capability.revoke()
    this.validateSnapshot(
      execution.candidate,
      execution.restoreObject,
      capability.draft,
      execution.attachmentIds,
      execution,
    )
    // A handler may have retained a context/reference. Its later writes cannot
    // change this already prepared candidate, requests or private messages.
    const candidate = structuredClone(execution.candidate),
      effects = structuredClone(execution.effects)
    for (const id of execution.requiredUnboundAttachments ?? []) {
      if (candidate.attachments[id]?.scriptId)
        throw new ScriptError('UNSUPPORTED_OPERATION', `Native proof requires unbound attachment: ${id}`)
    }
    const finalization: ScriptFinalizationContext = Object.freeze({ gameClockMs: candidate.clockMs })
    const teleports = structuredClone(execution.teleports),
      dialogues = structuredClone(execution.dialogues)
    const writes: ScriptObjectWrite[] = []
    for (const id of new Set([
      ...Object.keys(previous.off),
      ...Object.keys(candidate.off),
      ...(execution.activatedObjectIds ?? []),
    ])) {
      if (execution.inactiveObjectIds?.has(id)) continue
      if (!this.baselineOff.has(id)) this.baselineOff.set(id, execution.activationOff?.get(id) ?? this.host.isOff(id))
      const off = own(candidate.off, id) ? candidate.off[id] : this.baselineOff.get(id)!
      if (this.host.isOff(id) !== off) writes.push({ targetId: id, off })
    }
    const host = captureParticipant(this.host.prepareObjectWrites(writes))
    execution.participants.unshift(host)
    const travel = teleports.length
      ? synchronousFinalization(
          this.host.prepareTeleports?.(teleports, writes, capability.draft, finalization),
          'Teleport preparation',
        )
      : undefined
    if (travel) execution.participants.splice(1, 0, captureParticipant(travel))
    if (teleports.length && !travel) throw new ScriptError('UNSUPPORTED_OPERATION', 'World travel is unavailable')
    const consequences = synchronousFinalization(
      this.host.prepareObjectConsequences?.(
        structuredClone(writes),
        capability.draft,
        Object.freeze({ ...finalization, restoring: execution.restoring === true }),
      ),
      'Object consequence preparation',
    )
    if (consequences) execution.participants.splice(travel ? 2 : 1, 0, captureParticipant(consequences))
    let finalizedWorld: PreparedScriptParticipant | undefined
    this.#finalizingExecution = execution
    this.#finalizingDraft = capability.draft
    this.#finalizingCandidate = candidate
    try {
      if (
        synchronousFinalization(this.host.finalizeDraft?.(capability.draft, finalization), 'Draft finalization') !==
        undefined
      ) {
        throw new ScriptError('INVALID_EFFECT', 'Draft finalization must finish without a return value')
      }
      finalizedWorld = synchronousFinalization(
        this.host.prepareFinalizedWorld?.(
          capability.draft,
          Object.freeze({ ...finalization, restoring: execution.restoring === true }),
        ),
        'Finalized world preparation',
      )
    } finally {
      this.#finalizingExecution = null
      this.#finalizingDraft = null
      this.#finalizingCandidate = null
    }
    if (finalizedWorld !== undefined) execution.participants.push(captureParticipant(finalizedWorld))
    const participants = execution.participants.map(captureParticipant)
    const started: PreparedScriptParticipant[] = []
    const rollbackParticipants = (): { failed: boolean; blocked: boolean; error?: unknown } => {
      let failed = false,
        error: unknown
      // A final spatial/reference participant may guard the still-installed
      // destination. Check its barrier before ANY earlier host state undoes,
      // including when application stopped partway through that participant.
      for (const participant of [...started].reverse())
        if (participant.rollbackBarrier) {
          try {
            if (
              synchronousFinalization(participant.preflightRollback?.(), 'Rollback barrier preflight') !== undefined
            ) {
              throw new ScriptError('INVALID_EFFECT', 'Rollback barrier preflight must finish without a return value')
            }
          } catch (cause) {
            return { failed: true, blocked: true, error: cause }
          }
        }
      for (const participant of [...started].reverse()) {
        try {
          participant.rollback()
        } catch (cause) {
          if (!failed) {
            failed = true
            error = cause
          }
          if (participant.rollbackBarrier) return { failed: true, blocked: true, error: cause }
        }
      }
      return { failed, blocked: false, error }
    }
    let status: 'prepared' | 'committed' | 'rolled-back' | 'blocked' = 'prepared',
      flushed = false,
      discarded = false
    const planningBinding = planningWeakGet.call(nativePlanningExecutions, capability.draft) as
        | NativePlanningExecution
        | undefined,
      planningReceipt: NonNullable<NativePlanningExecution['transaction']> = {
        phase: 'prepared',
        revision: expectedRevision,
        installed: null,
      }
    if (planningBinding) planningBinding.transaction = planningReceipt
    const discard = () => {
      if (discarded) return
      discarded = true
      // Host cleanup leaves the Engine alive. Retire this permission before
      // callbacks, so a retained transaction cannot apply discarded resources.
      if (status === 'prepared') status = 'rolled-back'
      if (planningReceipt.phase === 'prepared') planningReceipt.phase = 'discarded'
      try {
        discardParticipants(participants)
      } finally {
        floatingRequestApply(preparedDiscardDelete, this.pendingDiscards, [discard])
      }
    }
    const blockRollback = (cause: unknown, application?: unknown): never => {
      const message = (value: unknown) => (value instanceof Error ? value.message : String(value)).slice(0, 1024)
      const fault = new ScriptError(
        'ROLLBACK_FAILED',
        `Script world stopped at an undo barrier: ${application === undefined ? '' : message(application) + '; '}${message(cause)}`,
      )
      fault.cause =
        application === undefined
          ? cause
          : new AggregateError([application, cause], 'Application and rollback barrier failed')
      status = 'blocked'
      planningReceipt.phase = 'blocked'
      this.rollbackFault = fault
      // The destination resources remain installed. Normal world teardown owns
      // them; an unused-preparation discard must not revoke their lifetimes.
      floatingRequestApply(preparedDiscardDelete, this.pendingDiscards, [discard])
      throw fault
    }
    const preflightUndo = () => {
      for (const participant of [...started].reverse()) {
        try {
          if (synchronousFinalization(participant.preflightRollback?.(), 'Rollback preflight') !== undefined) {
            throw new ScriptError(
              'INVALID_EFFECT',
              'Rollback preflight must finish synchronously without a return value',
            )
          }
        } catch (cause) {
          if (participant.rollbackBarrier) blockRollback(cause)
          throw cause
        }
      }
    }
    floatingRequestApply(preparedDiscardAdd, this.pendingDiscards, [discard])
    const publicationErrors: { code: 'PUBLICATION_FAILED'; message: string }[] = []
    const transaction: PreparedScriptTransaction = {
      runDefault,
      candidate: structuredClone(candidate),
      objectWrites: structuredClone(writes),
      teleportWrites: structuredClone(teleports),
      dialogueRequests: structuredClone(dialogues),
      get publicationErrors() {
        return Object.freeze(publicationErrors.map(error => Object.freeze({ ...error })))
      },
      preflightRollback: () => {
        this.assertIdle()
        if (flushed || status !== 'committed' || this.revision !== expectedRevision + 1)
          throw new ScriptError('STALE_TRANSACTION', 'Script transaction is no longer reversible')
        this.phase = 'rolling-back'
        try {
          preflightUndo()
        } finally {
          this.phase = 'idle'
        }
      },
      commit: () => {
        this.assertIdle()
        if (status !== 'prepared' || this.revision !== expectedRevision) {
          if (status === 'prepared') {
            status = 'rolled-back'
            discard()
          }
          throw new ScriptError('STALE_TRANSACTION', 'Script transaction is no longer current')
        }
        this.phase = 'applying'
        try {
          for (const participant of participants) {
            const result: unknown = participant.preflightApply?.()
            if (result !== undefined) {
              if (
                result &&
                (typeof result === 'object' || typeof result === 'function') &&
                typeof (result as { then?: unknown }).then === 'function'
              )
                void Promise.resolve(result).catch(() => {})
              throw new ScriptError(
                'INVALID_EFFECT',
                'Apply preflight must finish synchronously without a return value',
              )
            }
          }
          for (const participant of participants) {
            started.push(participant)
            participant.apply()
          }
          this.state = structuredClone(candidate)
          this.revision++
          status = 'committed'
          planningReceipt.installed = new WeakRef(this.state)
          planningReceipt.phase = 'committed'
          floatingRequestApply(preparedDiscardDelete, this.pendingDiscards, [discard])
        } catch (error) {
          this.phase = 'rolling-back'
          const restored = rollbackParticipants()
          if (restored.blocked) blockRollback(restored.error, error)
          status = 'rolled-back' // Preserve the original application error; never retry partial host application.
          planningReceipt.phase = 'rolled-back'
          discard()
          throw error
        } finally {
          this.phase = 'idle'
        }
      },
      rollback: () => {
        this.assertIdle()
        if (flushed) throw new ScriptError('STALE_TRANSACTION', 'Published script effects cannot be rolled back')
        if (status === 'committed') {
          if (this.revision !== expectedRevision + 1)
            throw new ScriptError('STALE_TRANSACTION', 'A newer script transaction already committed')
          this.phase = 'rolling-back'
          try {
            preflightUndo()
            const restored = rollbackParticipants()
            if (restored.blocked) blockRollback(restored.error)
            this.state = previous
            this.revision++
            status = 'rolled-back'
            planningReceipt.phase = 'rolled-back'
            discard()
            if (restored.failed) throw restored.error
          } finally {
            this.phase = 'idle'
          }
        }
        if (status === 'prepared') discard()
        status = 'rolled-back'
      },
      flushEffects: () => {
        this.assertIdle()
        if (status !== 'committed')
          throw new ScriptError('UNCOMMITTED_EFFECT', 'Script effects require a committed transaction')
        if (flushed) return
        if (this.revision !== expectedRevision + 1)
          throw new ScriptError('STALE_TRANSACTION', 'A newer script transaction already committed')
        flushed = true
        this.phase = 'publishing'
        const publish = (action: () => void) => {
          try {
            action()
          } catch (cause) {
            const error = {
              code: 'PUBLICATION_FAILED' as const,
              message: cause instanceof Error ? cause.message : String(cause),
            }
            publicationErrors.push(error)
            // Delivery faults are observable, but do not turn a committed
            // dialogue choice into a rollback or a replayable failed command.
            try {
              if (this.host.reportPublicationError) this.host.reportPublicationError(Object.freeze({ ...error }))
              else console.error('Script publication failed:', error.message)
            } catch {
              /* A failed reporter cannot prevent other deliveries. */
            }
          }
        }
        try {
          for (const participant of participants) if (participant.publish) publish(() => participant.publish!())
          for (const pending of effects)
            publish(() => this.host.emitPresentation?.(structuredClone(pending.effect), pending.recipientId))
        } finally {
          planningReceipt.phase = 'published'
          this.phase = 'idle'
        }
      },
    }
    preparedSpellQueues.set(transaction, {
      owner: new WeakRef(this),
      read: () => {
        if (
          this.disposed ||
          flushed ||
          (status !== 'prepared' && status !== 'committed') ||
          this.revision !== (status === 'prepared' ? expectedRevision : expectedRevision + 1)
        )
          throw new ScriptError('STALE_TRANSACTION', 'Prepared script queue receipt is terminal')
        return Object.freeze({
          clockMs: candidate.clockMs,
          events: Object.freeze(
            candidate.scheduled.flatMap(call =>
              call.event?.kind === 'original-spell'
                ? [Object.freeze({ id: call.id, dueMs: call.dueMs, event: Object.freeze({ ...call.event }) })]
                : [],
            ),
          ),
        })
      },
    })
    return transaction
  }
}

const assertFloatingSpeechRequest = ScriptEngine.prototype.assertFloatingSpeechRequest
/** Captured host intrinsic; deliberately absent from the editable Script API. */
export function assertScriptFloatingSpeechRequest(engine: ScriptEngine, request: ScriptFloatingSpeechRequest): void {
  floatingRequestApply(assertFloatingSpeechRequest, engine, [request])
}

const finalizingDraftAssert = ScriptEngine.prototype.assertFinalizingDraft,
  finalizingOffRead = ScriptEngine.prototype.readFinalizingObjectOff,
  finalizingApply = Reflect.apply
/** Captured trusted host observations, absent from ScriptApi and every draft. */
export function assertScriptFinalizingDraft(engine: ScriptEngine, draft: ScriptTransactionDraft): void {
  finalizingApply(finalizingDraftAssert, engine, [draft])
}
export function readScriptFinalizingObjectOff(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  id: string,
): boolean {
  return finalizingApply(finalizingOffRead, engine, [draft, id])
}
const hostEventDispatchAssert = ScriptEngine.prototype.assertHostEventDispatch,
  finalizingFatigueRead = ScriptEngine.prototype.readFinalizingFatigueEvents
export function assertScriptHostEventDispatch(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  event: Readonly<ScriptHostEvent>,
): void {
  finalizingApply(hostEventDispatchAssert, engine, [draft, event])
}
const hostEventDispatchRead = ScriptEngine.prototype.readHostEventDispatch
export function readScriptHostEventDispatch(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  event: Readonly<ScriptHostEvent>,
): Readonly<{ id: string; dueMs: number }> {
  return finalizingApply(hostEventDispatchRead, engine, [draft, event]) as Readonly<{ id: string; dueMs: number }>
}
const hostEventDiscardAssert = ScriptEngine.prototype.assertHostEventDiscard
export function assertScriptHostEventDiscard(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  event: Readonly<ScriptHostEvent>,
): void {
  finalizingApply(hostEventDiscardAssert, engine, [draft, event])
}
export function readScriptFinalizingFatigueEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): ReturnType<ScriptEngine['readFinalizingFatigueEvents']> {
  return finalizingApply(finalizingFatigueRead, engine, [draft])
}
const finalizingSpellRead = ScriptEngine.prototype.readFinalizingSpellEvents
export function readScriptFinalizingSpellEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): readonly ScheduledScriptSpellEvent[] {
  return finalizingApply(finalizingSpellRead, engine, [draft]) as readonly ScheduledScriptSpellEvent[]
}
const finalizingObjectLockRead = ScriptEngine.prototype.readFinalizingObjectLockEvents
export function readScriptFinalizingObjectLockEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): ReturnType<ScriptEngine['readFinalizingObjectLockEvents']> {
  return finalizingApply(finalizingObjectLockRead, engine, [draft])
}
const finalizingRestingRead = ScriptEngine.prototype.readFinalizingRestingEvents
export function readScriptFinalizingRestingEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): ReturnType<ScriptEngine['readFinalizingRestingEvents']> {
  return finalizingApply(finalizingRestingRead, engine, [draft])
}

const finalizingCorpseDecayRead = ScriptEngine.prototype.readFinalizingCorpseDecayEvents
export function readScriptFinalizingCorpseDecayEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): ReturnType<ScriptEngine['readFinalizingCorpseDecayEvents']> {
  return finalizingApply(finalizingCorpseDecayRead, engine, [draft])
}
const finalizingCombatFocusRead = ScriptEngine.prototype.readFinalizingCombatFocusEvents
export function readScriptFinalizingCombatFocusEvents(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
): ReturnType<ScriptEngine['readFinalizingCombatFocusEvents']> {
  return finalizingApply(finalizingCombatFocusRead, engine, [draft])
}
const finalizingGameClockRead = ScriptEngine.prototype.readFinalizingGameClock
export function readScriptFinalizingGameClock(engine: ScriptEngine, draft: ScriptTransactionDraft): number {
  return finalizingApply(finalizingGameClockRead, engine, [draft])
}
