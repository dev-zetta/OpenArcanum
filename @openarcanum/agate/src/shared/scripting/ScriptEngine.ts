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
interface FloatingSpeechRequestScope {
  readonly definition: ScriptDefinition
  readonly scriptId: string
  readonly invocation: Readonly<ScriptInvocation>
  readonly source: Readonly<SourceLocation>
  readonly draft: ScriptTransactionDraft
  readonly execution: Execution
}

export class ScriptError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly source?: Readonly<SourceLocation>,
    options?: ErrorOptions,
  ) {
    super(
      `${message}${source ? ` (${source.scriptId}:${source.line}${source.operation ? ` ${source.operation}` : ''})` : ''}`,
      options,
    )
    this.name = 'ScriptError'
  }
}
/** Trusted host observation only; never added to ScriptApi or a draft. */
export interface ScriptStationaryObjectState {
  readonly id: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly off: boolean
}
declare const nativePlanningStateBrand: unique symbol
/** Host-only read reservation. This is deliberately absent from ScriptApi. */
export interface ScriptNativePlanningState {
  readonly [nativePlanningStateBrand]: true
}
export interface ScriptNativePlanningValues {
  readonly off: readonly (readonly [string, boolean])[]
  readonly boundAttachmentIds: readonly string[]
  readonly pendingTravel: boolean
  readonly pendingRegistration: boolean
}
export interface ScriptDataState {
  version: number
  value: JsonObject
}
export interface NamespaceState {
  variables: Record<string, number>
  flags: Record<string, number>
  data: Record<string, ScriptDataState>
}
export interface AttachmentState {
  scriptId: string
  flags: number
  counters: number[]
  data: JsonObject
}
export interface ScheduledScriptCall {
  id: string
  dueMs: number
  invocation: ScriptInvocation
  event?: never
}
export interface ScheduledHostEvent {
  id: string
  dueMs: number
  event: ScriptHostEvent
  invocation?: never
}
export type ScheduledScriptEvent = ScheduledScriptCall | ScheduledHostEvent
export interface ScriptSnapshot {
  version: 2
  randomProfile: ScriptRandomProfile
  contentIdentity: string
  clockMs: number
  rng: number
  nextCall: number
  shared: NamespaceState
  players: Record<string, NamespaceState>
  attachments: Record<string, AttachmentState>
  data: Record<string, ScriptDataState>
  off: Record<string, boolean>
  scheduled: ScheduledScriptEvent[]
}
export interface PreparedScriptTransaction {
  readonly runDefault: boolean
  readonly candidate: Readonly<ScriptSnapshot>
  readonly objectWrites: readonly ScriptObjectWrite[]
  readonly teleportWrites?: readonly ScriptTravelWrite[]
  readonly dialogueRequests: readonly ScriptDialogueRequest[]
  readonly publicationErrors: readonly Readonly<{ code: 'PUBLICATION_FAILED'; message: string }>[]
  commit(): void
  preflightRollback(): void
  rollback(): void
  flushEffects(): void
}
const preparedSpellQueues = new WeakMap<
  PreparedScriptTransaction,
  { owner: WeakRef<ScriptEngine>; read(): Readonly<{ clockMs: number; events: readonly ScheduledScriptSpellEvent[] }> }
>()
/** Actual private prepared queue, never the public candidate clone. Numeric
 * timer DTOs and copied receipts cannot join a run's checkpoint lifetime. */
export function readScriptPreparedSpellQueue(
  engine: ScriptEngine,
  prepared: PreparedScriptTransaction,
): Readonly<{ clockMs: number; events: readonly ScheduledScriptSpellEvent[] }> {
  const source = prepared && typeof prepared === 'object' ? preparedSpellQueues.get(prepared) : undefined
  if (!source || source.owner.deref() !== engine)
    throw new ScriptError('INVALID_INVOCATION', 'Actual prepared script queue owner required')
  return source.read()
}
/** Trusted world registration, never exposed to an executable script draft. */
export interface ScriptAttachmentRegistration {
  readonly id: string
  readonly binding: { readonly scriptId: string; readonly flags: number; readonly counters: readonly number[] }
}
export interface ScriptAttachmentUniverseOptions {
  readonly restoreSnapshot?: unknown
  readonly restoreObject?: (id: string) => ScriptObject | null
  /** Removed retained objects are made inactive by the enclosing world transaction. */
  readonly inactiveObjectIds?: readonly string[]
  /** Newly active NPCs may retain an older Off override across a rewind. */
  readonly activatedObjectIds?: readonly string[]
  /** Trusted source Off values for exactly the activated identities. Retained
   * inactive objects may be hidden by the host without a script override. */
  readonly activationOff?: Readonly<Record<string, boolean>>
}
export interface ScriptEngineOptions {
  host: ScriptHost
  resolver: ScriptResolver
  symbols?: ScriptSymbols
  playerSymbols?: ScriptSymbols
  seed?: number
  /** Explicit source-world opt-in. Default authored worlds retain xorshift. */
  randomProfile?: ScriptRandomProfile
  maxSteps?: number
  maxCallDepth?: number
  /** Trusted world bootstrap only; there is no client command for this. */
  initialFlags?: Readonly<Record<string, Readonly<Record<number, 0 | 1>>>>
}
// Trusted native orchestration has its own fixed finite work bound. Editable
// SCR instructions and public game API operations retain maxSteps below.
const MAX_HOST_PREPARATION_STEPS = 20000
const MAX_HOST_PREPARATION_PARTICIPANTS = 32
interface PendingPresentation {
  effect: ScriptPresentation
  recipientId?: string | null
}
interface AttachmentProof {
  readonly id: string
  readonly initial: ScriptAttachmentSlot['initial']
  validate(): void
}
interface Execution {
  candidate: ScriptSnapshot
  effects: PendingPresentation[]
  teleports: ScriptTravelWrite[]
  dialogues: ScriptDialogueRequest[]
  participants: PreparedScriptParticipant[]
  steps: number
  depth: number
  source: SourceLocation
  draft?: ScriptTransactionDraft
  restoring?: boolean
  restoreObject?: (id: string) => ScriptObject | null
  attachmentIds?: ReadonlySet<string>
  attachmentProofs?: Map<string, AttachmentProof>
  requiredUnboundAttachments?: Set<string>
  inactiveObjectIds?: ReadonlySet<string>
  activatedObjectIds?: ReadonlySet<string>
  activationOff?: ReadonlyMap<string, boolean>
  operation?: <T>(action: () => T) => T
  runNativeEffect?: <T>(action: () => T) => T
  appendParticipant?: (participant: PreparedScriptParticipant, capture: boolean, scriptOnly?: boolean) => void
}
interface NativePlanningExecution {
  readonly owner: ScriptEngine
  readonly execution: Execution
  readonly candidate: ScriptSnapshot
  readonly off: Record<string, boolean>
  readonly attachments: Record<string, AttachmentState>
  readonly teleports: ScriptTravelWrite[]
  active: boolean
  transaction?: {
    phase: 'prepared' | 'committed' | 'published' | 'rolled-back' | 'discarded' | 'blocked'
    readonly revision: number
    installed: WeakRef<ScriptSnapshot> | null
  }
}
interface NativePlanningReservation {
  readonly owner: WeakRef<ScriptEngine>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly execution: WeakRef<NativePlanningExecution>
  readonly state: WeakRef<ScriptSnapshot>
  readonly revision: number
  readonly stamp: string
}
const nativePlanningEngines = new WeakMap<ScriptEngine, WeakMap<ScriptTransactionDraft, Execution>>()
const nativePlanningSnapshots = new WeakSet<ScriptSnapshot>(),
  nativePlanningAttachmentRows = new WeakSet<object>()
const nativePlanningExecutions = new WeakMap<ScriptTransactionDraft, NativePlanningExecution>()
const nativePlanningReservations = new WeakMap<ScriptNativePlanningState, NativePlanningReservation>()
const planningDescriptor = Object.getOwnPropertyDescriptor,
  planningDescriptors = Object.getOwnPropertyDescriptors,
  planningKeys = Object.keys,
  planningFreeze = Object.freeze,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete,
  planningSetHas = WeakSet.prototype.has,
  planningSetAdd = WeakSet.prototype.add,
  planningWeakDeref = WeakRef.prototype.deref,
  planningSort = Array.prototype.sort,
  planningClone = structuredClone,
  planningPrototype = Object.getPrototypeOf,
  planningOwnKeys = Reflect.ownKeys,
  planningObjectPrototype = Object.prototype,
  planningPrototypeDescriptors = Object.getOwnPropertyDescriptors(Object.prototype)
const planningPrototypeNames = [
  'constructor',
  '__defineGetter__',
  '__defineSetter__',
  'hasOwnProperty',
  '__lookupGetter__',
  '__lookupSetter__',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toString',
  'valueOf',
  '__proto__',
  'toLocaleString',
] as const
function planningDeref<T extends object>(value: WeakRef<T>): T | undefined {
  return planningWeakDeref.call(value) as T | undefined
}
function planningCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new ScriptError('UNSUPPORTED_NATIVE_PLANNING_STATE', detail)
}
function planningData(object: object, name: PropertyKey): unknown {
  const descriptor = planningDescriptor(object, name)
  planningCheck(
    !descriptor || Object.hasOwn(descriptor, 'value'),
    'Native planning requires an own DATA field: ' + String(name),
  )
  return descriptor?.value
}
/** Script tables use ordinary lookup elsewhere in the engine. The closed
 * profile requires canonical prototypes, so inherited Off/attachment entries
 * cannot disappear from an own-only scalar projection. */
function planningTablePrototypes(off: object, attachments: object): void {
  planningCheck(
    planningPrototype(off) === planningObjectPrototype &&
      planningPrototype(attachments) === planningObjectPrototype &&
      planningPrototype(planningObjectPrototype) === null,
    'Native planning table prototype changed',
  )
  const names = planningOwnKeys(planningObjectPrototype)
  planningCheck(names.length === planningPrototypeNames.length, 'Native planning ambient table prototype changed')
  for (let index = 0; index < planningPrototypeNames.length; index++) {
    const name = planningPrototypeNames[index]!,
      before = planningPrototypeDescriptors[name],
      after = planningDescriptor(planningObjectPrototype, name)
    planningCheck(
      before &&
        after &&
        before.value === after.value &&
        before.get === after.get &&
        before.set === after.set &&
        before.writable === after.writable &&
        before.enumerable === after.enumerable &&
        before.configurable === after.configurable,
      'Native planning ambient table descriptor changed',
    )
  }
}
/** Only private, originally cloned tables/arrays reach these descriptor reads.
 * No host object, getter, Proxy, iterator or serialization callback is invoked. */
function planningValues(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  binding: NativePlanningExecution,
): { values: ScriptNativePlanningValues; stamp: string } {
  const active = planningWeakGet.call(nativePlanningEngines, engine) as
      | WeakMap<ScriptTransactionDraft, Execution>
      | undefined,
    execution = binding.execution,
    candidate = binding.candidate,
    off = binding.off,
    attachments = binding.attachments,
    teleports = binding.teleports
  planningCheck(
    active &&
      binding.owner === engine &&
      planningData(engine, 'activeDrafts') === active &&
      planningData(engine, 'disposed') === false &&
      execution &&
      candidate &&
      off &&
      attachments &&
      teleports &&
      planningData(execution, 'candidate') === candidate &&
      planningData(candidate, 'off') === off &&
      planningData(candidate, 'attachments') === attachments &&
      planningData(execution, 'teleports') === teleports &&
      planningWeakGet.call(active, draft) === (binding.active ? execution : undefined),
    'Native planning draft/world was superseded',
  )
  planningTablePrototypes(off, attachments)
  const pairs: (readonly [string, boolean])[] = [],
    offDescriptors = planningDescriptors(off),
    names = planningKeys(offDescriptors)
  planningCheck(names.length <= MAX_ATTACHMENTS, 'Native planning Off limit exceeded')
  let stamp = ''
  for (let index = 0; index < names.length; index++) {
    const id = names[index]!,
      descriptor = offDescriptors[id]!
    key(id)
    planningCheck(
      Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'boolean',
      'Native planning Off requires boolean DATA',
    )
    pairs.push(planningFreeze([id, descriptor.value] as const))
  }
  planningSort.call(pairs, (a: readonly [string, boolean], b: readonly [string, boolean]) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0,
  )
  for (let index = 0; index < pairs.length; index++) {
    const [id, value] = pairs[index]!
    stamp += id.length + ':' + id + ':' + (value ? '1' : '0') + ';'
  }
  const bound: string[] = [],
    attachmentDescriptors = planningDescriptors(attachments),
    ids = planningKeys(attachmentDescriptors)
  planningCheck(ids.length <= MAX_ATTACHMENTS, 'Native planning attachment limit exceeded')
  for (let index = 0; index < ids.length; index++) {
    const id = ids[index]!,
      descriptor = attachmentDescriptors[id]!,
      row: unknown = descriptor.value
    key(id)
    planningCheck(
      Object.hasOwn(descriptor, 'value') &&
        row &&
        typeof row === 'object' &&
        planningSetHas.call(nativePlanningAttachmentRows, row),
      'Native planning attachment must be an owned DATA row',
    )
    const scriptId = planningData(row, 'scriptId')
    planningCheck(typeof scriptId === 'string', 'Native planning script identity requires DATA')
    if (scriptId) {
      key(scriptId)
      bound.push(id)
    }
  }
  planningSort.call(bound, (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0))
  stamp += 'bindings:'
  for (let index = 0; index < bound.length; index++) {
    const id = bound[index]!
    stamp += id.length + ':' + id + ';'
  }
  const length = planningData(teleports, 'length')
  planningCheck(
    Number.isSafeInteger(length) && (length as number) >= 0 && (length as number) <= MAX_ATTACHMENTS,
    'Native planning travel count is invalid',
  )
  const pendingTravel = length !== 0,
    pendingRegistration =
      planningData(execution, 'restoring') === true ||
      planningData(execution, 'inactiveObjectIds') !== undefined ||
      planningData(execution, 'activatedObjectIds') !== undefined ||
      planningData(execution, 'activationOff') !== undefined
  stamp += 'travel:' + (pendingTravel ? '1' : '0') + ';registration:' + (pendingRegistration ? '1' : '0')
  return {
    values: planningFreeze({
      off: planningFreeze(pairs),
      boundAttachmentIds: planningFreeze(bound),
      pendingTravel,
      pendingRegistration,
    }),
    stamp,
  }
}
const MAX_ATTACHMENTS = 65536
const own = (value: object, key: PropertyKey): boolean => Object.hasOwn(value, key)
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const unsafeKey = (key: string): boolean => ['__proto__', 'constructor', 'prototype'].includes(key)
const namespace = (): NamespaceState => ({ variables: {}, flags: {}, data: {} })
const key = (value: string): string => {
  if (typeof value !== 'string' || !value || value.length > 1024 || unsafeKey(value) || /[\u0000-\u001f]/.test(value))
    throw new ScriptError('INVALID_STATE', 'Invalid state identity')
  return value
}
const integer = (value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new ScriptError('INVALID_STATE', 'Invalid integer')
  return value
}
const int32 = (value: number): number => {
  integer(value, Number.MIN_SAFE_INTEGER)
  return value | 0
}
const slot = (value: number, maximum: number): number => integer(value, 0, maximum)
// Native0044B4E0 returns one handle for these selectors, including NULL.
const scalarObjectSelector = (selector: number): boolean =>
  selector === 0 || selector === 1 || selector === 10 || selector === 11 || selector === 12 || selector === 21
const moduleKey = (value: string): string => {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(value))
    throw new ScriptError('INVALID_STATE', 'Invalid module identity')
  return value
}
const captureParticipant = (participant: PreparedScriptParticipant): PreparedScriptParticipant => {
  const apply = participant?.apply,
    rollback = participant?.rollback,
    publish = participant?.publish,
    discard = participant?.discard,
    preflightRollback = participant?.preflightRollback,
    preflightApply = participant?.preflightApply
  const barrier = participant?.rollbackBarrier
  if (barrier !== undefined && typeof barrier !== 'boolean')
    throw new ScriptError('INVALID_EFFECT', 'Invalid rollback barrier')
  if (
    typeof apply !== 'function' ||
    typeof rollback !== 'function' ||
    (publish !== undefined && typeof publish !== 'function') ||
    (discard !== undefined && typeof discard !== 'function') ||
    (preflightRollback !== undefined && typeof preflightRollback !== 'function') ||
    (preflightApply !== undefined && typeof preflightApply !== 'function')
  )
    throw new ScriptError('INVALID_EFFECT', 'Expected a reversible prepared host participant')
  return Object.freeze({
    apply: apply.bind(participant),
    rollback: rollback.bind(participant),
    ...(barrier ? { rollbackBarrier: true } : {}),
    ...(preflightApply ? { preflightApply: preflightApply.bind(participant) } : {}),
    ...(preflightRollback ? { preflightRollback: preflightRollback.bind(participant) } : {}),
    ...(publish ? { publish: publish.bind(participant) } : {}),
    ...(discard ? { discard: discard.bind(participant) } : {}),
  })
}
function synchronousFinalization<T>(value: T, operation: string): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    throw new ScriptError('INVALID_EFFECT', `${operation} must finish synchronously`)
  }
  return value
}
function discardParticipants(participants: readonly PreparedScriptParticipant[]): { failed: boolean; error?: unknown } {
  let failed = false,
    error: unknown
  for (const participant of [...participants].reverse()) {
    try {
      participant.discard?.()
    } catch (cause) {
      if (!failed) {
        failed = true
        error = cause
      }
    }
  }
  return { failed, error }
}
export function validateMessage(text: unknown, targetId?: unknown): asserts text is string {
  if (
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 4096 ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text) ||
    (targetId !== undefined && (typeof targetId !== 'string' || !targetId || targetId.length > 1024))
  )
    throw new ScriptError('INVALID_EFFECT', 'Invalid script message')
}

/** JSON state is deliberately bounded, acyclic and free of accessors/prototypes. */
export function validateJson(value: unknown): asserts value is JsonValue {
  let nodes = 0
  const seen = new Set<object>()
  const visit = (item: unknown, depth: number): void => {
    if (++nodes > 20000 || depth > 32) throw new ScriptError('INVALID_STATE', 'Custom data exceeds its limits')
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return
    if (typeof item === 'number' && Number.isFinite(item)) return
    if (!item || typeof item !== 'object' || seen.has(item))
      throw new ScriptError('INVALID_STATE', 'Custom data must be finite acyclic JSON')
    if (
      !Array.isArray(item) &&
      Object.getPrototypeOf(item) !== Object.prototype &&
      Object.getPrototypeOf(item) !== null
    )
      throw new ScriptError('INVALID_STATE', 'Custom data must use plain JSON objects')
    seen.add(item)
    if (Array.isArray(item)) {
      for (let i = 0; i < item.length; i++) {
        const descriptor = Object.getOwnPropertyDescriptor(item, i)
        if (!descriptor || !('value' in descriptor))
          throw new ScriptError('INVALID_STATE', 'Sparse arrays/accessors are not JSON state')
        visit(descriptor.value, depth + 1)
      }
    } else {
      for (const name of Object.keys(item)) {
        if (unsafeKey(name)) throw new ScriptError('INVALID_STATE', 'Unsafe custom data key')
        const descriptor = Object.getOwnPropertyDescriptor(item, name)
        if (!descriptor || !('value' in descriptor))
          throw new ScriptError('INVALID_STATE', 'Custom data accessors are not supported')
        visit(descriptor.value, depth + 1)
      }
    }
    seen.delete(item)
  }
  visit(value, 0)
  if (JSON.stringify(value).length > 1024 * 1024)
    throw new ScriptError('INVALID_STATE', 'Custom data exceeds its byte limit')
}
/** Copy only own DATA metadata. Executed logic remains the editable handler;
 * these three opcode columns serve the original non-executing loop scanner. */
function readLoopFlow(
  definition: ScriptDefinition,
  realm: 'server' | 'client',
): readonly Readonly<{ condition: number; action: number; otherwise: number }>[] | undefined {
  const descriptor = Object.getOwnPropertyDescriptor(definition, 'loopFlow')
  if (!descriptor) return undefined
  const fail = (): never => {
    throw new ScriptError('INVALID_SCRIPT', 'Invalid original loop flow metadata')
  }
  if (realm !== 'server' || !('value' in descriptor)) return fail()
  const value = descriptor.value
  const data = (object: object, name: string): unknown => {
    const field = Object.getOwnPropertyDescriptor(object, name)
    if (!field || !('value' in field)) return fail()
    return field.value
  }
  if (!record(value) || Reflect.ownKeys(value).length !== 2 || data(value, 'version') !== 1) return fail()
  const rows = data(value, 'rows')
  if (
    !Array.isArray(rows) ||
    rows.length < 1 ||
    rows.length > 100000 ||
    Reflect.ownKeys(rows).length !== rows.length + 1 ||
    Object.keys(definition.entryPoints).length !== rows.length
  )
    return fail()
  return Object.freeze(
    Array.from({ length: rows.length }, (_, line) => {
      if (!own(definition.entryPoints, String(line))) return fail()
      const row = data(rows, String(line))
      if (!record(row) || Reflect.ownKeys(row).length !== 3) return fail()
      const condition = data(row, 'condition'),
        action = data(row, 'action'),
        otherwise = data(row, 'otherwise')
      if (
        !Number.isSafeInteger(condition) ||
        (condition as number) < 0 ||
        (condition as number) > 52 ||
        !Number.isSafeInteger(action) ||
        (action as number) < 0 ||
        (action as number) > 141 ||
        !Number.isSafeInteger(otherwise) ||
        (otherwise as number) < 0 ||
        (otherwise as number) > 141
      )
        return fail()
      return Object.freeze({ condition: condition as number, action: action as number, otherwise: otherwise as number })
    }),
  )
}
export function validateDefinition(definition: ScriptDefinition, realm: 'server' | 'client'): void {
  if (
    !record(definition) ||
    definition.realm !== realm ||
    (definition.apiVersion ?? API_VERSION) !== API_VERSION ||
    typeof definition.id !== 'string' ||
    !/^[a-z][a-z0-9_-]*:[a-zA-Z0-9_.-]+$/.test(definition.id) ||
    typeof definition.name !== 'string' ||
    !definition.name ||
    !record(definition.entryPoints) ||
    !Object.keys(definition.entryPoints).length
  )
    throw new ScriptError('INVALID_SCRIPT', 'Invalid script definition or realm/API mismatch')
  for (const [line, handler] of Object.entries(definition.entryPoints)) {
    if (
      !/^(0|[1-9][0-9]*)$/.test(line) ||
      !Number.isSafeInteger(Number(line)) ||
      Number(line) > 1000000 ||
      typeof handler !== 'function'
    )
      throw new ScriptError('INVALID_SCRIPT', 'Invalid script entry point')
  }
  readLoopFlow(definition, realm)
  if (definition.template) {
    integer(definition.template.flags, 0, 0xffffffff)
    if (!Array.isArray(definition.template.counters) || definition.template.counters.length !== 4)
      throw new ScriptError('INVALID_SCRIPT', 'Invalid default script counters')
    definition.template.counters.forEach(value => integer(value, 0, 255))
  }
  if (definition.scriptFlags !== undefined) integer(definition.scriptFlags, 0, 0xffffffff)
  for (const schema of [
    definition.dataSchema,
    definition.sharedSchema,
    definition.playerSchema,
    definition.attachmentSchema,
  ]) {
    if (schema) {
      integer(schema.version, 1)
      validateJson(schema.defaults)
      if (
        !record(schema.defaults) ||
        typeof schema.validate !== 'function' ||
        !schema.validate(structuredClone(schema.defaults))
      )
        throw new ScriptError('INVALID_SCHEMA', 'Invalid script data schema/defaults')
    }
  }
}

/** One engine per authority world. Trusted modules receive transactional context;
 * this is an API boundary, not a JavaScript sandbox. */
export default class ScriptEngine {
  private state: ScriptSnapshot
  private revision = 0
  private disposed = false
  private rollbackFault: ScriptError | null = null
  private phase: 'idle' | 'preparing' | 'applying' | 'rolling-back' | 'publishing' = 'idle'
  private readonly activeDrafts = new WeakMap<ScriptTransactionDraft, Execution>()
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
  private readonly baselineOff = new Map<string, boolean>()
  private readonly schemas = new Map<string, DataSchema>()
  private readonly pendingDiscards = new Set<() => void>()
  #discardingPrepared = false
  private registeredAttachments = new Map<string, ScriptAttachmentRegistration['binding']>()
  private readonly bootstrapAttachments = new Set<string>()
  readonly host: ScriptHost
  readonly resolver: ScriptResolver
  private readonly symbols: ScriptSymbols
  private readonly playerSymbols: ScriptSymbols
  private readonly maxSteps: number
  private readonly maxCallDepth: number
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
  private assertAlive(): void {
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script world has been disposed')
  }
  private assertIdle(): void {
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
  private physicalAttachment(id: string): { objectId: string; point: number } {
    key(id)
    const separator = id.lastIndexOf('#'),
      suffix = id.slice(separator + 1)
    if (separator < 1 || !/^(0|[1-9][0-9]*)$/.test(suffix))
      throw new ScriptError('INVALID_ATTACHMENT', 'Expected a canonical physical attachment')
    return { objectId: key(id.slice(0, separator)), point: slot(Number(suffix), 35) }
  }
  private validateSlotProof(proof: AttachmentProof): void {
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
  private sourceSlot(object: ScriptObject, point: number, execution: Execution, expectedId?: string): AttachmentProof {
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
  private definition(id: string) {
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
  private validateData(data: unknown, schema?: DataSchema, version?: number): asserts data is JsonObject {
    validateJson(data)
    if (
      !record(data) ||
      (!schema && version !== undefined && version !== 1) ||
      (schema && ((version !== undefined && schema.version !== version) || !schema.validate(data)))
    )
      throw new ScriptError('INVALID_SCHEMA', 'Script custom data does not match its schema')
    validateBoundData(data as JsonObject)
  }
  private data(store: Record<string, ScriptDataState>, id: string, schema?: DataSchema): JsonObject {
    if (!own(store, id)) store[id] = { version: schema?.version ?? 1, value: structuredClone(schema?.defaults ?? {}) }
    this.validateData(store[id].value, schema, store[id].version)
    return store[id].value
  }
  private reference(get: () => number, set: (value: number) => void): NumberReference {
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
  private stateNamespace(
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
  private object(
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
  private invocation(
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
  private copiedHeader(raw: ScriptCopiedHeader): ScriptCopiedHeader {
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
  private invokeWithHeader(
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
  private prepareExecution(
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
  private createDraft(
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
  private diagnostic(error: unknown, source: SourceLocation): ScriptError {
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
  private random(candidate: ScriptSnapshot, min: number, max: number): number {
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
  private hostEvent(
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
  private nextScheduled(candidate: ScriptSnapshot, delayGameMs: number): { id: string; dueMs: number } {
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
  private scheduledTargetDestroyed(id: string | null | undefined, execution: Execution): boolean {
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
  private execute(
    invocation: ScriptInvocation,
    execution: Execution,
    copiedHeader?: ScriptCopiedHeader,
    onCopiedHeaderReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
  ): boolean {
    if (copiedHeader && invocation.attachmentId !== undefined)
      throw new ScriptError('INVALID_INVOCATION', 'Copied header cannot execute a physical attachment')
    if (++execution.depth > this.maxCallDepth) throw new ScriptError('SCRIPT_BUDGET', 'Script call depth exceeded')
    const definition = this.definition(invocation.scriptId),
      candidate = execution.candidate
    const loopRows = readLoopFlow(definition, 'server')
    const moduleId = definition.id.split(':')[0]
    const attachment = invocation.attachmentId ? candidate.attachments[invocation.attachmentId] : undefined
    if (invocation.attachmentId && (!attachment || attachment.scriptId !== definition.id))
      throw new ScriptError('INVALID_ATTACHMENT', 'Script binding changed or is missing')
    // Native441980 copies the three-DWORD header for each invocation. Only
    // final inequality writes the whole header back; custom data stays shared.
    const binding: AttachmentState = copiedHeader
      ? {
          scriptId: copiedHeader.scriptId,
          flags: copiedHeader.flags,
          counters: [...copiedHeader.counters],
          data: structuredClone(definition.attachmentSchema?.defaults ?? {}),
        }
      : attachment
        ? {
            scriptId: attachment.scriptId,
            flags: attachment.flags,
            counters: [...attachment.counters],
            data: attachment.data,
          }
        : {
            scriptId: definition.id,
            flags: definition.template?.flags ?? 0,
            counters: [...(definition.template?.counters ?? [0, 0, 0, 0])],
            data: structuredClone(definition.attachmentSchema?.defaults ?? {}),
          }
    const originalHeader = { scriptId: binding.scriptId, flags: binding.flags, counters: [...binding.counters] }
    let replacement: string | undefined
    const finish = (runDefault: boolean, applyAutoRemoval = true): boolean => {
      if (applyAutoRemoval && ((definition.scriptFlags ?? 0) & 4) !== 0) binding.scriptId = ''
      if (replacement !== undefined) binding.scriptId = replacement
      if (
        invocation.attachmentId &&
        (binding.scriptId !== originalHeader.scriptId ||
          binding.flags !== originalHeader.flags ||
          binding.counters.some((value, index) => value !== originalHeader.counters[index]))
      ) {
        const current = candidate.attachments[invocation.attachmentId]
        if (!current) throw new ScriptError('INVALID_ATTACHMENT', 'Current physical attachment disappeared')
        this.validateData(
          current.data,
          binding.scriptId ? this.definition(binding.scriptId).attachmentSchema : undefined,
        )
        current.scriptId = binding.scriptId
        current.flags = binding.flags
        current.counters = [...binding.counters]
      }
      if (copiedHeader && onCopiedHeaderReturn) {
        const final = Object.freeze({
          scriptId: binding.scriptId,
          flags: binding.flags,
          counters: Object.freeze([...binding.counters]),
        })
        const result: unknown = onCopiedHeaderReturn(final)
        if (result !== undefined) {
          if (
            result &&
            (typeof result === 'object' || typeof result === 'function') &&
            typeof (result as { then?: unknown }).then === 'function'
          ) {
            void Promise.resolve(result).catch(() => {})
          }
          throw new ScriptError('INVALID_EFFECT', 'Copied header observer must finish synchronously without a result')
        }
      }
      return runDefault
    }
    const numbers = Array.from({ length: 10 }, () => 0),
      objects: (ScriptObject | null)[] = Array.from({ length: 10 }, () => null)
    const numberRefs = numbers.map((_, i) =>
      this.reference(
        () => numbers[i],
        value => {
          numbers[i] = int32(value)
        },
      ),
    )
    const objectRefs: ObjectReference[] = objects.map((_, i) => ({
      kind: 'object-reference',
      get value() {
        return objects[i]
      },
      set value(value: ScriptObject | null) {
        objects[i] = value
      },
    }))
    const source: SourceLocation = { scriptId: definition.id, line: invocation.entryLine ?? 0 }
    const currentTargets = (): InvocationTargets => ({
      triggererId: invocation.triggererId,
      attacheeId: invocation.attacheeId,
      extraId: invocation.extraId,
      playerId: invocation.playerId,
    })
    const playerState = (id?: string | null): StateNamespace => {
      if (!id) throw new ScriptError('PLAYER_REQUIRED', 'Script requires an explicit player object')
      if (this.object(id, execution.draft)?.type !== 'Pc')
        throw new ScriptError('PLAYER_REQUIRED', 'PC variables require a PC object')
      if (!own(candidate.players, id)) candidate.players[id] = namespace()
      return this.stateNamespace(candidate.players[id], moduleId, this.playerSymbols, 'player')
    }
    // The native interpreter owns one loop slot per call, not a nesting stack.
    // Its focus survives exhaustion/break and starts nil on an arbitrary entry.
    let loop: { start: number; index: number; values: readonly (ScriptObject | null)[] } | undefined
    let loopFocus: ScriptObject | null = null
    const select = (selector: number, localIndex = 0): ObjectSelection =>
      lifecycle(() => {
        slot(selector, 23)
        let values: readonly ScriptObject[]
        if (selector === 0) values = context.triggerer ? [context.triggerer] : []
        else if (selector === 1) values = context.attachee ? [context.attachee] : []
        else if (selector === 10) values = loopFocus ? [loopFocus] : []
        else if (selector === 11) values = objects[slot(localIndex, 9)] ? [objects[localIndex]!] : []
        else if (selector === 12) values = context.extra ? [context.extra] : []
        else if (selector === 21) values = context.playerObject ? [context.playerObject] : []
        else {
          if (!this.host.select)
            throw new ScriptError('UNSUPPORTED_SELECTOR', `Object selector ${selector} is unavailable`)
          values = this.host
            .select(selector, invocation, execution.draft!)
            .map(object => this.object(object.id, execution.draft)!)
        }
        return Object.freeze({
          kind: 'selection',
          selector,
          objects: Object.freeze([...values]),
          any: [3, 5, 7, 9, 14, 16, 18, 20, 23].includes(selector),
        })
      })
    const number = (value: ScriptOperand | undefined): number => {
      if (typeof value === 'number') return int32(value)
      if (value && typeof value === 'object' && 'kind' in value && value.kind === 'number-reference')
        return int32(value.value)
      throw new ScriptError('INVALID_OPERAND', 'Expected a numeric operand')
    }
    const singleObject = (value: ScriptOperand | undefined): ScriptObject | null => {
      if (value === null) return null
      if (value && typeof value === 'object') {
        if ('id' in value) return this.object(value.id, execution.draft)
        if ('kind' in value && value.kind === 'object-reference') {
          const object = value.value
          return object && this.object(object.id, execution.draft)
        }
        if ('kind' in value && value.kind === 'selection') {
          const objects = value.objects
          if (objects.length > 1) throw new ScriptError('INVALID_OPERAND', 'Expected one object, not a quantified set')
          const object = objects[0]
          return object ? this.object(object.id, execution.draft) : null
        }
      }
      throw new ScriptError('INVALID_OPERAND', 'Expected an object operand')
    }
    //44B960 takes only the first producer entry. Keep this separate from
    // generic objectCondition's ANY/ALL and singleObject's one-object policy.
    const firstObject = (value: ScriptOperand | undefined, operation: string): ScriptObject | null => {
      const selection =
        value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
      if (!selection) return singleObject(value)
      const values = selection.objects,
        count = values.length
      if (!Array.isArray(values) || !Number.isSafeInteger(count) || count < 0 || count > 100)
        throw new ScriptError('UNSUPPORTED_SELECTOR', `${operation} selection exceeds the native producer bound`)
      if (scalarObjectSelector(selection.selector) && count > 1)
        throw new ScriptError('INVALID_OPERAND', `${operation} scalar selector produced multiple objects`)
      if (count === 0 && !scalarObjectSelector(selection.selector))
        throw new ScriptError(
          'UNSUPPORTED_SELECTOR',
          `${operation} empty quantified producer has no proved first handle`,
        )
      return count === 0 ? null : singleObject(values[0])
    }
    const objectSet = (value: ScriptOperand | undefined): readonly ScriptObject[] =>
      value && typeof value === 'object' && 'kind' in value && value.kind === 'selection'
        ? value.objects
        : [singleObject(value)].filter((object): object is ScriptObject => object !== null)
    const objectCondition = (
      value: ScriptOperand | undefined,
      test: (object: ScriptObject | null) => boolean,
      beforeTests?: () => void,
    ): boolean => {
      const selection =
        value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
      // All native scalar selectors return one handle even when null.
      // Quantified empty lists still require at least one actual match.
      if (selection && scalarObjectSelector(selection.selector) && selection.objects.length > 1)
        throw new ScriptError(
          'INVALID_OPERAND',
          selection.selector === 10 ? 'Loop focus is scalar' : 'Object selector is scalar',
        )
      const set =
        selection && scalarObjectSelector(selection.selector)
          ? [singleObject(selection)]
          : selection
            ? selection.objects.map(object => {
                if (!object || typeof object.id !== 'string')
                  throw new ScriptError('INVALID_OPERAND', 'Quantified conditions require registered object identities')
                return this.object(object.id, execution.draft)
              })
            : [singleObject(value)]
      beforeTests?.()
      const matched = set.filter(test).length
      return matched > 0 && (selection?.any === true || matched === set.length)
    }
    const loopOpcode = (opcode: 18 | 19 | 20): void => {
      const row = loopRows?.[source.line]
      if (!row || (row.action !== opcode && row.otherwise !== opcode))
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original loop flow metadata does not declare this row/action')
    }
    const scanLoopEnd = (start: number): ScriptFlow => {
      //44BC60 starts from the stored body start, even when Break is reached by
      // an arbitrary jump. First unconditional true End wins; no nesting walk.
      let line = start
      while (loopRows?.[line] && !(loopRows[line]!.condition === 0 && loopRows[line]!.action === 19)) line++
      return { kind: 'jump-line', line: line + 1 }
    }
    const selectedObjects = (value: ScriptOperand | undefined): readonly (ScriptObject | null)[] => {
      if (value && typeof value === 'object' && 'kind' in value && value.kind === 'selection') {
        return scalarObjectSelector(value.selector) ? [singleObject(value)] : value.objects
      }
      return [singleObject(value)]
    }
    const requireObject = (value: ScriptOperand | undefined): ScriptObject => {
      const object = singleObject(value)
      if (!object) throw new ScriptError('OBJECT_REQUIRED', 'Expected a present object')
      return object
    }
    const changeScript = (
      target: ScriptObject,
      point: number,
      scriptId: string | null,
      unchangedSelf = false,
    ): void => {
      const proof = this.sourceSlot(requireObject(target), slot(point, 35), execution)
      const self = invocation.attachmentId === proof.id
      if (unchangedSelf) {
        if (!self) throw new ScriptError('UNSUPPORTED_OPERATION', 'Cross-slot unchanged script number is not reviewed')
        return
      }
      if (scriptId !== null && typeof scriptId !== 'string')
        throw new ScriptError('INVALID_ATTACHMENT', 'Expected a script identity or nil')
      const nextId = scriptId === null ? '' : key(scriptId),
        next = nextId ? this.definition(nextId) : undefined
      if (self) {
        this.validateData(binding.data, next?.attachmentSchema)
        replacement = nextId
        return
      }
      const existing = candidate.attachments[proof.id]
      const data = existing?.data ?? structuredClone(next?.attachmentSchema?.defaults ?? {})
      this.validateData(data, next?.attachmentSchema)
      if (!existing && Object.keys(candidate.attachments).length >= MAX_ATTACHMENTS)
        throw new ScriptError('INVALID_ATTACHMENT', 'Too many script attachments')
      if (existing) existing.scriptId = nextId
      else {
        const row = { scriptId: nextId, flags: proof.initial.flags, counters: [...proof.initial.counters], data }
        planningSetAdd.call(nativePlanningAttachmentRows, row)
        candidate.attachments[proof.id] = row
      }
    }
    const write = (target: ScriptOperand | undefined, value: number): void => {
      if (!target || typeof target !== 'object' || !('kind' in target) || target.kind !== 'number-reference')
        throw new ScriptError('INVALID_OPERAND', 'Numeric destination is not writable')
      target.value = value
    }
    const targets = (overrides?: InvocationTargets): InvocationTargets => ({ ...currentTargets(), ...overrides })
    const teleport = (
      target: ScriptObject,
      mapId: string | number,
      location: readonly [number, number],
      coordinates: ScriptTravelWrite['coordinates'],
    ): void => {
      if (!this.host.prepareTeleports) throw new ScriptError('UNSUPPORTED_OPERATION', 'World travel is unavailable')
      // Original teleport_do keeps the first pending local-PC request. The host
      // supports that actor capability and validates the full candidate at commit.
      if (execution.teleports.length) return
      const resolved = requireObject(target)
      if (
        (typeof mapId !== 'string' && !Number.isSafeInteger(mapId)) ||
        !Array.isArray(location) ||
        location.length !== 2 ||
        !location.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff)
      )
        throw new ScriptError('INVALID_OPERAND', 'Invalid teleport destination')
      execution.teleports.push({
        targetId: resolved.id,
        mapId,
        location: [...location] as [number, number],
        coordinates,
      })
    }
    const off = (object: ScriptObject): boolean =>
      own(candidate.off, object.id) ? candidate.off[object.id] : this.host.isOff(object.id)
    const toggleOff = (object: ScriptObject, value?: boolean): void => {
      const resolved = requireObject(object)
      if (value !== undefined && typeof value !== 'boolean')
        throw new ScriptError('INVALID_OPERAND', 'Off state must be boolean')
      const previous = off(resolved),
        next = value ?? !previous
      // Capability checks apply to the requested target even for equal-valued
      // writes. Preparing is side-effect free; the real transaction applies the
      // eventual changed writes only after the entire script succeeds.
      const probe = captureParticipant(this.host.prepareObjectWrites([{ targetId: resolved.id, off: next }]))
      probe.discard?.()
      if (!this.baselineOff.has(resolved.id)) this.baselineOff.set(resolved.id, this.host.isOff(resolved.id))
      candidate.off[resolved.id] = next
      if (next !== previous && this.host.stageObjectOff) {
        if (!execution.draft)
          throw new ScriptError('INVALID_EFFECT', 'Object Off staging requires the current transaction draft')
        if (
          synchronousFinalization(
            this.host.stageObjectOff({ targetId: resolved.id, off: next }, execution.draft),
            'Object Off staging',
          ) !== undefined
        ) {
          throw new ScriptError('INVALID_EFFECT', 'Object Off staging must finish synchronously without a result')
        }
      }
    }
    const schedule = (
      scriptId: string,
      delaySeconds: number,
      entryLine = 0,
      overrides?: InvocationTargets,
      attachmentPoint = invocation.attachmentPoint,
    ): string => {
      if (!Number.isFinite(delaySeconds) || delaySeconds < 0 || delaySeconds > 315360000)
        throw new ScriptError('INVALID_TIMER', 'Invalid script delay')
      execution.source = { ...source }
      const scheduledTargets = targets(overrides)
      if (this.scheduledTargetDestroyed(scheduledTargets.triggererId, execution)) scheduledTargets.triggererId = null
      if (this.scheduledTargetDestroyed(scheduledTargets.attacheeId, execution)) scheduledTargets.attacheeId = null
      const call = this.invocation({ scriptId, entryLine, attachmentPoint, ...scheduledTargets }, execution.draft)
      const { id, dueMs } = this.nextScheduled(candidate, Math.round(delaySeconds * 1000))
      candidate.scheduled.push({ id, dueMs, invocation: call })
      return id
    }
    const lifecycleInvocation = Object.freeze({ ...invocation })
    const lifecycle = <T>(action: () => T): T => {
      const callerSource = { ...source }
      execution.source = callerSource
      return execution.operation!(() => {
        try {
          return action()
        } finally {
          execution.source = callerSource
        }
      })
    }
    const floatLine = (
      line: ScriptFloatingSpeechOperand | undefined,
      targets: ScriptFloatingSpeechOperand | undefined,
    ): void =>
      lifecycle(() => {
        const capability = this.host.floatingSpeech,
          invoke = capability?.floatLine
        if (typeof invoke !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original floating speech is unavailable')
        const speechSource = Object.freeze({ ...source })
        let open = true
        const operand = (value: ScriptFloatingSpeechOperand | undefined): ScriptOperand | undefined =>
          typeof value === 'function' ? synchronousFinalization(value(), 'Floating speech operands') : value
        const scoped = <T>(read: () => T): T => {
          const previousSource = execution.source
          execution.source = speechSource
          try {
            return execution.operation!(() => {
              if (!open) throw new ScriptError('EXPIRED_DRAFT', 'Floating speech operand scope is closed', speechSource)
              try {
                return read()
              } catch (error) {
                throw this.diagnostic(error, speechSource)
              }
            })
          } catch (error) {
            throw this.diagnostic(error, speechSource)
          } finally {
            execution.source = previousSource
          }
        }
        const request: ScriptFloatingSpeechRequest = Object.freeze({
          scriptId: definition.id,
          invocation: lifecycleInvocation,
          source: speechSource,
          draft: execution.draft!,
          resolveLine: () => scoped(() => number(operand(line))),
          resolveTargets: () =>
            scoped(() => {
              const value = operand(targets),
                selection =
                  value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
              //13/14 append a possibly NULL subject to a quantified prefix. The
              // current host producer type cannot attest that nullable tail.
              if (selection?.selector === 13 || selection?.selector === 14)
                throw new ScriptError(
                  'UNSUPPORTED_SELECTOR',
                  'Floating speech compound selectors13/14 require a nullable native tail',
                )
              const values = selectedObjects(value)
              if (values.length > 100)
                throw new ScriptError('INVALID_OPERAND', 'Floating speech selection exceeds the native producer bound')
              return Object.freeze(
                Array.from(values, value => {
                  if (value === null && (!selection || scalarObjectSelector(selection.selector))) return null
                  if (!value || typeof value.id !== 'string')
                    throw new ScriptError(
                      'INVALID_OPERAND',
                      'Floating speech selections require registered object identities',
                    )
                  return singleObject(value)
                }),
              )
            }),
        })
        floatingRequestApply(floatingRequestSet, this.#floatingSpeechRequests, [
          request,
          {
            definition,
            scriptId: definition.id,
            invocation: lifecycleInvocation,
            source: speechSource,
            draft: execution.draft!,
            execution,
          },
        ])
        try {
          const result: unknown = synchronousFinalization(invoke.call(capability, request), 'Floating speech')
          if (result !== undefined)
            throw new ScriptError('INVALID_EFFECT', 'Floating speech must finish without a result')
        } catch (error) {
          throw this.diagnostic(error, speechSource)
        } finally {
          floatingRequestApply(floatingRequestDelete, this.#floatingSpeechRequests, [request])
          open = false
          line = undefined
          targets = undefined
        }
      })
    const destroy = (value: ScriptOperand | undefined): void =>
      lifecycle(() => {
        const target = singleObject(value)
        if (!target) return
        if (!this.host.items || typeof this.host.items.destroy !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction is unavailable')
        if (this.host.items.destroy(target.id, execution.draft!, lifecycleInvocation) !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Object destruction must finish synchronously without a result')
      })
    const destroyNamed = (
      name: ScriptOperand | undefined,
      value: ScriptOperand | undefined,
      strictName = false,
    ): void =>
      lifecycle(() => {
        const nameId = strictName ? integer(name as number, -2147483648, 2147483647) : number(name),
          owner = singleObject(value)
        if (!owner) return
        if (!this.host.items || typeof this.host.items.destroyNamed !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Named item destruction is unavailable')
        if (this.host.items.destroyNamed(nameId, owner.id, execution.draft!, lifecycleInvocation) !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Named item destruction must finish synchronously without a result')
      })
    const transferNamed = (
      name: ScriptOperand | undefined,
      from: ScriptOperand | undefined,
      to: ScriptOperand | undefined,
      strictName = false,
    ): void =>
      lifecycle(() => {
        const nameId = strictName ? integer(name as number, -2147483648, 2147483647) : number(name)
        const owner = singleObject(from),
          recipient = singleObject(to)
        // Native62480 explicitly returns nil for a nil FROM. A nil TO with a
        // matching item is not a proved no-op; the host resolves the first match
        // before deciding whether that recipient is in its supported domain.
        if (!owner) return
        if (!this.host.itemTransfers || typeof this.host.itemTransfers.transferNamed !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Named item transfer is unavailable')
        const result: unknown = this.host.itemTransfers.transferNamed(
          nameId,
          owner.id,
          recipient?.id ?? null,
          execution.draft!,
          lifecycleInvocation,
        )
        if (
          result !== null &&
          (typeof result === 'object' || typeof result === 'function') &&
          typeof Reflect.get(result, 'then') === 'function'
        )
          void Promise.resolve(result).catch(() => {})
        if (result !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Named item transfer must finish synchronously without a result')
      })
    const goldAmount = (value: ScriptOperand | undefined): number =>
      lifecycle(() => {
        const target = requireObject(value)
        if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
        return integer(this.host.currency.amount(target.id, execution.draft), 0, 2147483647)
      })
    const adjustGold = (value: ScriptOperand | undefined, delta: number): void =>
      lifecycle(() => {
        integer(delta, -2147483648, 2147483647)
        const target = singleObject(value)
        if (!target || delta === 0) return
        if (delta === -2147483648)
          throw new ScriptError('ARITHMETIC_OVERFLOW', 'Gold debit exceeds the signed 32-bit range')
        if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
        if (this.host.currency.adjust(target.id, delta, execution.draft!, lifecycleInvocation) !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Gold adjustment must finish synchronously without a result')
      })
    const ammunitionOperation = <T>(operation: string, action: () => T): T =>
      lifecycle(() => {
        // Owned readable API: retain the original row, without borrowing a
        // preceding ctx.at marker's unrelated SCR opcode.
        const ammunitionSource: SourceLocation = { scriptId: source.scriptId, line: source.line, operation }
        execution.source = ammunitionSource
        try {
          return action()
        } catch (error) {
          throw this.diagnostic(error, ammunitionSource)
        }
      })
    const ammunitionType = (value: number): import('./ScriptApi').AmmunitionType => {
      integer(value, 0, 3)
      return value as import('./ScriptApi').AmmunitionType
    }
    const ammunitionBoolean = (value: unknown): boolean => {
      synchronousFinalization(value, 'Ammunition')
      if (typeof value !== 'boolean')
        throw new ScriptError('INVALID_EFFECT', 'Ammunition operations must return an explicit boolean')
      return value
    }
    const consumeAmmunition = (
      weapon: ScriptObject | null,
      actor: ScriptObject,
      count: number,
      discardAll: boolean,
    ): boolean =>
      ammunitionOperation(discardAll ? 'discardAmmunition' : 'consumeAmmunition', () => {
        integer(count, 0, 2147483647)
        const weaponId = singleObject(weapon)?.id ?? null,
          actorId = requireObject(actor).id,
          host = this.host.ammunition
        if (!host || typeof host.consume !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition consumption is unavailable')
        return ammunitionBoolean(
          host.consume(weaponId, actorId, count, discardAll, execution.draft!, lifecycleInvocation),
        )
      })
    const nativeOperation = <T>(
      operation:
        | 'setRotation'
        | 'callScriptEx'
        | 'addEffect'
        | 'removeEffect'
        | 'technicalExpertise'
        | 'setWrittenStart'
        | 'writtenUiStartBook'
        | 'writtenUiStartImage'
        | 'startWrittenUi'
        | 'objHasItemNamed'
        | 'markMapLocation'
        | 'queueNewspaper'
        | 'getScrollDistance'
        | 'getObjectType'
        | 'getHitPoints'
        | 'getFatiguePoints'
        | 'healHp'
        | 'healFatigue'
        | 'damage'
        | 'getStat'
        | 'distanceBetween'
        | 'objIsInDialog'
        | 'getMagictechAdjustmentEx'
        | 'playScriptEyeCandy'
        | 'actionRunTo'
        | 'actionUseItem'
        | 'toggleOpenClosed',
      opcode: number | undefined,
      action: () => T,
    ): T => {
      source.operation = operation
      source.opcode = opcode
      return lifecycle(action)
    }
    const queueNewspaper = (articleId: number, priority: boolean): void => {
      integer(articleId, -0x80000000, 0x7fffffff)
      if (typeof priority !== 'boolean') throw new ScriptError('INVALID_ARGUMENT', 'Newspaper priority must be boolean')
      const host = this.host.campaign
      if (typeof host?.queueNewspaper !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original newspaper queue is unavailable')
      const result = synchronousFinalization(
        host.queueNewspaper(articleId, priority, execution.draft!),
        'Newspaper queue',
      )
      if (result !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Newspaper queue must finish without a return value')
    }
    const readScrollDistance = (): number => {
      const host = this.host.scrollDistance
      if (typeof host?.read !== 'function')
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          'Original scroll distance requires its controlled-object/stat owner',
        )
      const value = synchronousFinalization(host.read(execution.draft!), 'Scroll-distance read')
      if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
        throw new ScriptError('INVALID_EFFECT', 'Original scroll distance must be signed32')
      return value
    }
    const isInDialogue = (target: ScriptObject | null): boolean => {
      const object = singleObject(target),
        type = object && typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
      if (!object || type === null)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Dialogue state requires a nonnull original object type')
      const host = this.host.dialogueState
      if (type === 16) {
        if (typeof host?.npcInterlocutor !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC dialogue state is unavailable')
        const id: unknown = synchronousFinalization(
          host.npcInterlocutor(object.id, execution.draft!),
          'NPC dialogue state',
        )
        if (id !== null && (typeof id !== 'string' || id.length === 0))
          throw new ScriptError('INVALID_STATE', 'NPC dialogue state requires a stable interlocutor ID or null')
        return id !== null
      }
      //4451B0:1A delegates ALL non-NPC original types to460460. The installed
      // retail567400 callback reads the selected player's application flag;
      // offline567420 selects player0 independently of the operand's type.
      if (typeof host?.applicationState !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original application dialogue state is unavailable')
      const value: unknown = synchronousFinalization(
        host.applicationState(object.id, execution.draft!),
        'Application dialogue state',
      )
      if (typeof value !== 'boolean')
        throw new ScriptError('INVALID_STATE', 'Application dialogue state requires an actual boolean')
      return value
    }
    const distanceBetween = (left: ScriptOperand | undefined, right: ScriptOperand | undefined): number => {
      //447220:47 resolves FIRST left, then FIRST right before441AE0 reads
      // either LOCATION. Keep detached identities across producer callbacks.
      const leftId = firstObject(left, 'distanceBetween')?.id ?? null,
        rightId = firstObject(right, 'distanceBetween')?.id ?? null
      if (leftId === null || rightId === null)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires two nonnull native objects')
      // The initial stationary profile also rejects PC alias travel, whose
      // queued target may have a different spelling of the same native ID.
      if (execution.teleports.length !== 0)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires a world without pending travel')
      const pose = (id: string): readonly [number, number] => {
        const at = execution.draft!.stationaryObjectPose(id).location
        if (
          !Array.isArray(at) ||
          at.length !== 2 ||
          !at.every(word => typeof word === 'number' && Number.isInteger(word) && word >= 0 && word <= 0xffffffff)
        )
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires unsigned DWORD tile coordinates')
        return at
      }
      const a = pose(leftId),
        b = pose(rightId)
      //4B96F0 returns unsigned64 abs/max. SCR71 passes EAX to44BB50,
      // retaining its low32 bits even above INT_MAX. No pixel or map scaling.
      return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) | 0
    }
    const resourceRead = (
      value: ScriptOperand | undefined,
      fatigue: boolean,
    ): Readonly<{ current: number; maximum: number }> =>
      nativeOperation(fatigue ? 'getFatiguePoints' : 'getHitPoints', fatigue ? 108 : 107, () => {
        const target = singleObject(value),
          resources = this.host.resources
        if (!resources || typeof resources.read !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource reads are unavailable')
        const raw: unknown = synchronousFinalization(
          resources.read(target?.id ?? null, execution.draft!),
          'Resource reads',
        )
        if (raw === null)
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resources are unavailable for the selected target')
        const fields = ['hitPoints', 'maxHitPoints', 'fatiguePoints', 'maxFatigue'] as const
        if (
          !record(raw) ||
          ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
          Reflect.ownKeys(raw).length !== fields.length ||
          !fields.every(field => Object.hasOwn(raw, field))
        ) {
          throw new ScriptError('INVALID_STATE', 'Resource reads require exactly four own integer fields')
        }
        const values = fields.map(field => {
          const descriptor = Object.getOwnPropertyDescriptor(raw, field)!
          if (!Object.hasOwn(descriptor, 'value'))
            throw new ScriptError('INVALID_STATE', 'Resource fields must be own data')
          return integer(descriptor.value as number, -2147483648, 2147483647)
        })
        return Object.freeze({ current: values[fatigue ? 2 : 0]!, maximum: values[fatigue ? 3 : 1]! })
      })
    const resourceHeal = (value: ScriptOperand | undefined, amount: number, fatigue: boolean): void =>
      nativeOperation(fatigue ? 'healFatigue' : 'healHp', fatigue ? 76 : 75, () => {
        integer(amount, -2147483648, 2147483647)
        const target = singleObject(value),
          resources = this.host.resources
        const heal = fatigue ? resources?.healFatigue : resources?.healHp
        if (typeof heal !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource healing is unavailable')
        const result: unknown = synchronousFinalization(
          heal.call(resources, target?.id ?? null, amount, execution.draft!),
          'Resource healing',
        )
        if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Resource healing must return no result')
      })
    const nativeSetTargets = (value: ScriptOperand | undefined, operation: string): readonly (string | null)[] => {
      const selection =
        value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
      //13/14 append a possibly NULL subject; the current producer cannot
      // attest that tail. Do not silently omit an actual native target.
      if (selection?.selector === 13 || selection?.selector === 14)
        throw new ScriptError(
          'UNSUPPORTED_SELECTOR',
          `${operation} compound selectors13/14 require a nullable native tail`,
        )
      if (selection && !scalarObjectSelector(selection.selector)) {
        const objects = selection.objects,
          count = objects.length
        if (!Number.isInteger(count) || count < 0 || count > 100)
          throw new ScriptError('INVALID_OPERAND', `${operation} selection exceeds the native producer bound`)
        const targets: string[] = []
        for (let index = 0; index < count; index++) {
          const object = objects[index]
          if (!object || typeof object.id !== 'string')
            throw new ScriptError('INVALID_OPERAND', `${operation} selections require registered object identities`)
          targets.push(this.object(object.id, execution.draft)!.id)
        }
        return targets
      }
      return [singleObject(value)?.id ?? null]
    }
    const resourceDamage = (targetId: string | null, amount: number, damageType: ScriptDamageType): void => {
      const resources = this.host.resources,
        applyDamage = resources?.damage
      if (typeof applyDamage !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource damage is unavailable')
      const result: unknown = synchronousFinalization(
        applyDamage.call(resources, targetId, amount, damageType, execution.draft!, lifecycleInvocation),
        'Resource damage',
      )
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Resource damage must return no result')
    }
    const damage = (target: ScriptObject | null, amount: number, damageType: ScriptDamageType): void =>
      nativeOperation('damage', 60, () => {
        const targetId = singleObject(target)?.id ?? null
        integer(amount, -2147483648, 2147483647)
        integer(damageType, 0, 4)
        resourceDamage(targetId, amount, damageType)
      })
    const readStat = (target: ScriptOperand | undefined, statId: number): number =>
      nativeOperation('getStat', 33, () => {
        integer(statId, -2147483648, 2147483647)
        const object = singleObject(target)
        if (!this.host.stats || typeof this.host.stats.read !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Effective source stats are unavailable')
        const result: unknown = synchronousFinalization(
          this.host.stats.read(object?.id ?? null, statId, execution.draft!),
          'Effective stat read',
        )
        if (result === null)
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            `Effective source stat ${statId} is unavailable for the selected target`,
          )
        return integer(result as number, -2147483648, 2147483647)
      })
    const changeCritterEffect = (targetId: string | null, effectId: number, cause?: number): void => {
      const host = this.host.critterEffects,
        adding = cause !== undefined
      const operation = adding ? host?.add : host?.remove
      if (typeof operation !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Authoritative critter effects are unavailable for this world')
      const result: unknown = adding
        ? synchronousFinalization(host!.add(targetId, effectId, cause, execution.draft!), 'Critter effect installation')
        : synchronousFinalization(host!.remove(targetId, effectId, execution.draft!), 'Critter effect removal')
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Critter effect changes must return no result')
    }
    const addCritterEffect = (target: ScriptObject | null, effectId: number, cause: number): void =>
      nativeOperation('addEffect', 77, () => {
        const object = singleObject(target)
        integer(effectId, -0x80000000, 0x7fffffff)
        integer(cause, -0x80000000, 0x7fffffff)
        changeCritterEffect(object?.id ?? null, effectId, cause)
      })
    const removeCritterEffect = (target: ScriptObject | null, effectId: number): void =>
      nativeOperation('removeEffect', 78, () => {
        const object = singleObject(target)
        integer(effectId, -0x80000000, 0x7fffffff)
        changeCritterEffect(object?.id ?? null, effectId)
      })
    const technicalExpertise = (target: ScriptObject | null, discipline: number): number =>
      nativeOperation('technicalExpertise', undefined, () => {
        const object = singleObject(target)
        integer(discipline, 0, 7)
        const host = this.host.critterEffects
        if (typeof host?.expertise !== 'function')
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            'Authoritative technical expertise is unavailable for this world',
          )
        return integer(
          synchronousFinalization(
            host.expertise(object?.id ?? null, discipline, execution.draft!),
            'Technical expertise',
          ) as number,
          -0x80000000,
          0x7fffffff,
        )
      })
    const callAttachedScript = (
      object: ScriptObject | null,
      point: number,
      entryLine: number,
      triggerer: ScriptObject | null,
    ): void => {
      //44B170 passes FIRST triggerer, FIRST attachee, NULL extra, point, entry
      // to441980. Dispatch from the current physical header, not the SCR template.
      integer(point, 0, 35)
      integer(entryLine, 0, 1000000)
      if (
        !object ||
        typeof object.type !== 'string' ||
        originalObjectTypeId(object.type) === null ||
        object.type === 'Trap' ||
        point === 1
      )
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          'Attached script call requires a nonnull non-Trap target and a non-Use slot; native Use/trap dispatch owners are unavailable',
        )
      const proof = this.sourceSlot(object, point, execution)
      let current = candidate.attachments[proof.id]
      if (!current) {
        if (proof.initial.scriptId === null) return
        if (Object.keys(candidate.attachments).length >= MAX_ATTACHMENTS)
          throw new ScriptError('INVALID_ATTACHMENT', 'Too many script attachments')
        const definition = this.definition(proof.initial.scriptId),
          data = structuredClone(definition.attachmentSchema?.defaults ?? {})
        this.validateData(data, definition.attachmentSchema)
        current = {
          scriptId: proof.initial.scriptId,
          flags: proof.initial.flags,
          counters: [...proof.initial.counters],
          data,
        }
        planningSetAdd.call(nativePlanningAttachmentRows, current)
        candidate.attachments[proof.id] = current
      }
      if (!current.scriptId) return
      this.execute(
        this.invocation(
          {
            scriptId: current.scriptId,
            attachmentId: proof.id,
            attachmentPoint: point,
            entryLine,
            attacheeId: object.id,
            triggererId: triggerer?.id ?? null,
            extraId: null,
            playerId: invocation.playerId,
          },
          execution.draft,
        ),
        execution,
      )
    }
    const adjustItemPower = (
      base: number,
      item: ScriptOperand | undefined,
      target: ScriptOperand | undefined,
    ): number =>
      nativeOperation('getMagictechAdjustmentEx', 91, () => {
        integer(base, -2147483648, 2147483647)
        const sourceItem = singleObject(item),
          object = singleObject(target)
        if (!this.host.itemPower || typeof this.host.itemPower.effectiveness !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original item effectiveness is unavailable')
        const effectiveness: unknown = synchronousFinalization(
          this.host.itemPower.effectiveness(sourceItem?.id ?? null, object?.id ?? null, execution.draft!),
          'Item effectiveness read',
        )
        return originalAdjustedItemPower(base, integer(effectiveness as number, -2147483648, 2147483647))
      })
    const playEyeCandy = (target: ScriptOperand | undefined, definitionId: number): void =>
      nativeOperation('playScriptEyeCandy', 120, () => {
        integer(definitionId, -2147483648, 2147483647)
        const object = singleObject(target),
          host = this.host.eyeCandy
        if (!host || typeof host.play !== 'function')
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            'Script operation playScriptEyeCandy is not implemented for this world',
          )
        const result: unknown = synchronousFinalization(
          host.play(object?.id ?? null, definitionId, execution.draft!),
          'Script eye candy',
        )
        if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Script eye candy must return no result')
      })
    const runTo = (object: ScriptObject | null, first: number, second: number): void =>
      nativeOperation('actionRunTo', 74, () => {
        integer(first, -0x80000000, 0x7fffffff)
        integer(second, -0x80000000, 0x7fffffff)
        const host = this.host.queuedMovement
        if (typeof host?.runTo !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original queued RunTo is unavailable for this world')
        const result: unknown = synchronousFinalization(
          host.runTo(object?.id ?? null, first, second, execution.draft!),
          'Queued RunTo',
        )
        if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Queued RunTo must return no result')
      })
    const markMapLocation = (target: ScriptOperand | undefined, areaId: number): void =>
      nativeOperation('markMapLocation', 49, () => {
        integer(areaId, -0x80000000, 0x7fffffff)
        const object = firstObject(target, 'markMapLocation'),
          service = this.host.campaign
        if (typeof service?.markMapLocation !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original map discovery is unavailable for this world')
        const result: unknown = synchronousFinalization(
          service.markMapLocation(object?.id ?? null, areaId, execution.draft!),
          'Original map discovery',
        )
        if (result !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Original map discovery must return no result')
      })
    const setWrittenStart = (object: ScriptObject | null, startLine: number): void =>
      nativeOperation('setWrittenStart', 94, () => {
        integer(startLine, -0x80000000, 0x7fffffff)
        if (!object)
          throw new ScriptError(
            'UNSUPPORTED_OPERATION',
            'Written start requires a nonnull native target; null-handle behavior is unverified',
          )
        const type = typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
        if (type === null)
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Written start target has no original OBJ_F_TYPE')
        if (type !== 13) return
        const service = this.host.written
        if (typeof service?.setStart !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original Written field owner is unavailable')
        const result = synchronousFinalization(
          service.setStart(object.id, startLine, execution.draft!),
          'Written start write',
        )
        if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Written start write must return no result')
      })
    const showWritten = (kind: ScriptWrittenKind, target: ScriptOperand | undefined, startLine: number): void => {
      const operation =
          kind === 'book' ? 'writtenUiStartBook' : kind === 'image' ? 'writtenUiStartImage' : 'startWrittenUi',
        opcode = kind === 'book' ? 64 : kind === 'image' ? 65 : 114
      return nativeOperation(operation, opcode, () => {
        integer(startLine, -0x80000000, 0x7fffffff)
        const object = firstObject(target, operation),
          host = this.host.written
        if (typeof host?.prepare !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original written presentation is unavailable for this world')
        const result = synchronousFinalization(
          host.prepare(kind, startLine, object?.id ?? null, execution.draft!),
          'Written presentation',
        )
        if (result === null) return
        if (
          !object ||
          !result ||
          result.type !== 'written' ||
          result.targetId !== object.id ||
          typeof result.assetsIdentity !== 'string' ||
          !/^[a-f0-9]{64}$/.test(result.assetsIdentity)
        )
          throw new ScriptError('INVALID_EFFECT', 'Written presentation recipient or content identity differs')
        const document = readWrittenPresentationDocument(result.document)
        if (document.kind !== kind || (document.kind === 'image' ? document.imageId : document.startLine) !== startLine)
          throw new ScriptError('INVALID_EFFECT', 'Written presentation does not match its requested mode and row')
        if (execution.effects.filter(row => row.effect.type === 'written').length >= 64)
          throw new ScriptError('EXECUTION_LIMIT', 'Too many written presentations in one transaction')
        execution.effects.push({
          effect: { type: 'written', document, targetId: result.targetId, assetsIdentity: result.assetsIdentity },
          recipientId: object.id,
        })
      })
    }
    const hasItemNamed = (object: ScriptObject | null, nameId: number): boolean =>
      nativeOperation('objHasItemNamed', 17, () => {
        integer(nameId, -0x80000000, 0x7fffffff)
        const service = this.host.items
        if (typeof service?.hasNamed !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original inventory NAME lookup is unavailable for this world')
        const found: unknown = synchronousFinalization(
          service.hasNamed(object?.id ?? null, nameId, execution.draft!),
          'Inventory NAME lookup',
        )
        if (typeof found !== 'boolean')
          throw new ScriptError('INVALID_STATE', 'Inventory NAME lookup must return an explicit boolean')
        return found
      })
    const campaign = () => {
      if (!this.host.campaign)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Source campaign services are unavailable')
      return this.host.campaign
    }
    const campaignPlayer = (value: ScriptOperand | undefined): string => {
      const target = requireObject(value)
      if (target.type !== 'Pc')
        throw new ScriptError('PLAYER_REQUIRED', 'Campaign character state requires a registered PC')
      return target.id
    }
    const campaignResult = <T>(result: T): T => {
      if (
        result !== null &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof Reflect.get(result, 'then') === 'function'
      ) {
        void Promise.resolve(result).catch(() => {})
        throw new ScriptError('INVALID_EFFECT', 'Campaign services must finish synchronously')
      }
      return result
    }
    const campaignWrite = (result: unknown): void => {
      if (campaignResult(result) !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Campaign mutations must return no result')
    }
    const campaignBoolean = (result: unknown): boolean => {
      const value = campaignResult(result)
      if (typeof value !== 'boolean')
        throw new ScriptError('INVALID_STATE', 'Campaign knowledge must be an explicit boolean')
      return value
    }
    const critterBoolean = (result: unknown): boolean => {
      if (
        result !== null &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof Reflect.get(result, 'then') === 'function'
      ) {
        void Promise.resolve(result).catch(() => {})
        throw new ScriptError('INVALID_EFFECT', 'Original critter conditions must finish synchronously')
      }
      if (typeof result !== 'boolean')
        throw new ScriptError('INVALID_STATE', 'Original critter conditions require an explicit boolean')
      return result
    }
    const game: ServerGameApi = {
      actions: {} as ServerGameApi['actions'],
      conditions: {} as ServerGameApi['conditions'],
      showBook: (target, row) => showWritten('book', target, row),
      showImage: (target, row) => showWritten('image', target, row),
      showPlaque: (target, row) => showWritten('plaque', target, row),
      setWrittenStart: (target, row) =>
        nativeOperation('setWrittenStart', 94, () => setWrittenStart(firstObject(target, 'setWrittenStart'), row)),
      writtenStart: target =>
        lifecycle(() => {
          const object = firstObject(target, 'writtenStart')
          if (!object || object.type !== 'Written') return null
          const service = this.host.written
          if (typeof service?.readStart !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original Written field owner is unavailable')
          return integer(
            synchronousFinalization(service.readStart(object.id, execution.draft!), 'Written start read'),
            -0x80000000,
            0x7fffffff,
          )
        }),
      markMapLocation: (target, areaId) => markMapLocation(target, areaId),
      hasItemNamed: (holder, nameId) => hasItemNamed(singleObject(holder), nameId),
      createNewspaper: (articleId, mapId, location) =>
        lifecycle(() => {
          const creationSource: SourceLocation = {
            scriptId: source.scriptId,
            line: source.line,
            operation: 'createNewspaper',
          }
          execution.source = creationSource
          try {
            integer(articleId, -0x80000000, 0x7fffffff)
            if (
              typeof mapId !== 'string' ||
              !mapId ||
              mapId.length > 1024 ||
              unsafeKey(mapId) ||
              /[\u0000-\u001f]/.test(mapId) ||
              !Array.isArray(location) ||
              location.length !== 2
            )
              throw new ScriptError('INVALID_OPERAND', 'Invalid newspaper creation destination')
            const x = Object.getOwnPropertyDescriptor(location, '0'),
              y = Object.getOwnPropertyDescriptor(location, '1')
            if (
              !x ||
              !('value' in x) ||
              !y ||
              !('value' in y) ||
              !Number.isSafeInteger(x.value) ||
              x.value < 0 ||
              x.value > 0x7fffffff ||
              !Number.isSafeInteger(y.value) ||
              y.value < 0 ||
              y.value > 0x7fffffff
            )
              throw new ScriptError('INVALID_OPERAND', 'Invalid newspaper creation coordinates')
            const destination = Object.freeze([x.value, y.value]) as readonly [number, number],
              host = this.host.newspapers
            if (typeof host?.create !== 'function')
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Newspaper creation is unavailable')
            const id = synchronousFinalization(
              host.create(articleId, mapId, destination, execution.draft!, lifecycleInvocation),
              'Newspaper creation',
            )
            if (typeof id !== 'string' || !id || id.length > 1024 || unsafeKey(id) || /[\u0000-\u001f]/.test(id))
              throw new ScriptError('INVALID_EFFECT', 'Newspaper creation must synchronously return an object identity')
            const object = this.object(id, execution.draft)
            if (
              !object ||
              object.type !== 'Written' ||
              object.prototype !== 14084 ||
              object.mapId !== mapId ||
              !object.location ||
              object.location[0] !== destination[0] ||
              object.location[1] !== destination[1]
            )
              throw new ScriptError('INVALID_EFFECT', 'Created newspaper does not match its staged destination')
            return object
          } catch (error) {
            throw this.diagnostic(error, creationSource)
          }
        }),
      createContainer: (basicPrototypeId, mapId, location) =>
        lifecycle(() => {
          // This readable API has no original SCR opcode. Name its own diagnostic
          // even when a caller previously used an opcode-bearing ctx.at marker.
          const creationSource: SourceLocation = {
            scriptId: source.scriptId,
            line: source.line,
            operation: 'createContainer',
          }
          execution.source = creationSource
          try {
            if (
              !Number.isSafeInteger(basicPrototypeId) ||
              basicPrototypeId < 1 ||
              basicPrototypeId > 2147483647 ||
              typeof mapId !== 'string' ||
              !mapId ||
              mapId.length > 1024 ||
              unsafeKey(mapId) ||
              /[\u0000-\u001f]/.test(mapId) ||
              !Array.isArray(location) ||
              location.length !== 2
            )
              throw new ScriptError('INVALID_OPERAND', 'Invalid container creation destination or prototype')
            const x = Object.getOwnPropertyDescriptor(location, '0'),
              y = Object.getOwnPropertyDescriptor(location, '1')
            if (
              !x ||
              !('value' in x) ||
              !y ||
              !('value' in y) ||
              !Number.isSafeInteger(x.value) ||
              x.value < 0 ||
              x.value > 2147483647 ||
              !Number.isSafeInteger(y.value) ||
              y.value < 0 ||
              y.value > 2147483647
            )
              throw new ScriptError('INVALID_OPERAND', 'Invalid container creation coordinates')
            if (!this.host.containers || typeof this.host.containers.create !== 'function')
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Container creation is unavailable')
            const destination = Object.freeze([x.value, y.value]) as readonly [number, number]
            const id: unknown = this.host.containers.create(
              basicPrototypeId,
              mapId,
              destination,
              execution.draft!,
              lifecycleInvocation,
            )
            if (
              id !== null &&
              (typeof id === 'object' || typeof id === 'function') &&
              typeof Reflect.get(id, 'then') === 'function'
            )
              void Promise.resolve(id).catch(() => {})
            if (typeof id !== 'string' || !id || id.length > 1024 || unsafeKey(id) || /[\u0000-\u001f]/.test(id))
              throw new ScriptError('INVALID_EFFECT', 'Container creation must synchronously return an object identity')
            const object = this.object(id, execution.draft)
            if (
              !object ||
              object.type !== 'Container' ||
              object.mapId !== mapId ||
              !object.location ||
              object.location.length !== 2 ||
              object.location[0] !== destination[0] ||
              object.location[1] !== destination[1]
            )
              throw new ScriptError('INVALID_EFFECT', 'Created Container does not match its staged destination')
            return object
          } catch (error) {
            throw this.diagnostic(error, creationSource)
          }
        }),
      destroy,
      destroyItemNamed: (name, owner) => destroyNamed(name, owner, true),
      transferItemNamed: (name, from, to) => transferNamed(name, from, to, true),
      goldAmount,
      hasGold: (target, amount) =>
        lifecycle(() => {
          integer(amount, -2147483648, 2147483647)
          return target !== null && goldAmount(target) >= amount
        }),
      adjustGold,
      ammunitionAmount: (target, type) =>
        ammunitionOperation('ammunitionAmount', () => {
          const kind = ammunitionType(type),
            actor = requireObject(target),
            host = this.host.ammunition
          if (!host || typeof host.amount !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition reads are unavailable')
          const amount = synchronousFinalization(host.amount(actor.id, kind, execution.draft!), 'Ammunition reads')
          return integer(amount, 0, 2147483647)
        }),
      consumeAmmunition: (weapon, actor, count = 1) => consumeAmmunition(weapon, actor, count, false),
      discardAmmunition: (weapon, actor) => consumeAmmunition(weapon, actor, 0, true),
      transferAmmunition: (from, to, amount, type) =>
        ammunitionOperation('transferAmmunition', () => {
          integer(amount, 0, 2147483647)
          const kind = ammunitionType(type),
            sourceId = singleObject(from)?.id ?? null,
            destinationId = singleObject(to)?.id ?? null
          const host = this.host.ammunition
          if (!host || typeof host.transfer !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition transfers are unavailable')
          return ammunitionBoolean(
            host.transfer(sourceId, destinationId, amount, kind, execution.draft!, lifecycleInvocation),
          )
        }),
      hitPoints: target => resourceRead(target, false),
      fatiguePoints: target => resourceRead(target, true),
      setRotation: (target, direction) =>
        nativeOperation('setRotation', 133, () => {
          if (!target) throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NULL object rotation is unsupported')
          int32(direction)
          const service = this.host.objectRotation
          if (typeof service?.set !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original object rotation is unavailable for this world')
          const result: unknown = synchronousFinalization(
            service.set(target.id, direction, execution.draft!),
            'Object rotation',
          )
          if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Object rotation must return no result')
        }),
      healHp: (target, amount) => resourceHeal(target, amount, false),
      healFatigue: (target, amount) => resourceHeal(target, amount, true),
      damage,
      stat: (target, statId) => readStat(target, statId),
      addEffect: (target, effectId, cause) => addCritterEffect(target, effectId, cause),
      removeEffect: (target, effectId) => removeCritterEffect(target, effectId),
      technicalExpertise: (target, discipline) => technicalExpertise(target, discipline),
      adjustItemPower: (value, item, target) => adjustItemPower(value, item, target),
      playEyeCandy: (target, definitionId) => playEyeCandy(target, definitionId),
      transferGold: (from, to, amount) =>
        lifecycle(() => {
          integer(amount, 0, 2147483647)
          const payer = requireObject(from),
            recipient = requireObject(to)
          if (amount === 0) return
          if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
          if (
            this.host.currency.transfer(payer.id, recipient.id, amount, execution.draft!, lifecycleInvocation) !==
            undefined
          )
            throw new ScriptError('INVALID_EFFECT', 'Gold transfer must finish synchronously without a result')
        }),
      storyState: () => lifecycle(() => integer(campaignResult(campaign().storyState(execution.draft)), 0, 2147483647)),
      advanceStory: value =>
        lifecycle(() => {
          integer(value, -2147483648, 2147483647)
          campaignWrite(campaign().advanceStory(value, execution.draft!))
        }),
      questState: (player, questId) =>
        lifecycle(() => {
          integer(questId, 0, 2147483647)
          const id = player === null ? null : campaignPlayer(player)
          return integer(campaignResult(campaign().questState(id, questId, execution.draft)), 0, 6)
        }),
      advanceQuest: (player, questId, state) =>
        lifecycle(() => {
          integer(questId, 0, 2147483647)
          integer(state, 0, 6)
          campaignWrite(campaign().advanceQuest(campaignPlayer(player), questId, state, execution.draft!))
        }),
      setQuestState: (target, questId, state) =>
        lifecycle(() => {
          integer(questId, 0, 2147483647)
          integer(state, 0, 6)
          const object = singleObject(target),
            capability = campaign(),
            set = capability.setQuestState
          if (typeof set !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original script quest transitions are unavailable')
          campaignWrite(set.call(capability, object?.id ?? null, questId, state, execution.draft!, lifecycleInvocation))
        }),
      grantFatePoint: target =>
        lifecycle(() => {
          const object = singleObject(target)
          if (object?.type !== 'Pc') return
          const capability = campaign(),
            grant = capability.grantFatePoint
          if (typeof grant !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original script Fate awards are unavailable')
          campaignWrite(grant.call(capability, object.id, execution.draft!))
        }),
      hasReputation: (target, reputationId) =>
        lifecycle(() => {
          integer(reputationId, -0x80000000, 0x7fffffff)
          const object = singleObject(target),
            capability = this.host.actorMetadata
          if (!object || typeof capability?.hasReputation !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original object reputation is unavailable')
          return critterBoolean(capability.hasReputation(object.id, reputationId, execution.draft!))
        }),
      setStandpoint: (target, kind, location) =>
        lifecycle(() => {
          if ((kind !== 'day' && kind !== 'night') || !Array.isArray(location) || location.length !== 2)
            throw new ScriptError('INVALID_OPERAND', 'Expected a day/night standpoint and [x,y] tile')
          const first = integer(location[1], -0x80000000, 0x7fffffff),
            second = integer(location[0], -0x80000000, 0x7fffffff),
            object = requireObject(target),
            capability = this.host.actorMetadata
          if (typeof capability?.setStandpoint !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC standpoints are unavailable')
          const result: unknown = capability.setStandpoint(object.id, kind, first, second, execution.draft!)
          if (result !== undefined) {
            if (
              result &&
              (typeof result === 'object' || typeof result === 'function') &&
              typeof Reflect.get(result, 'then') === 'function'
            )
              void Promise.resolve(result).catch(() => {})
            throw new ScriptError('INVALID_EFFECT', 'Standpoint writes must finish synchronously without a result')
          }
        }),
      runTo: (target, location) =>
        nativeOperation('actionRunTo', 74, () => {
          if (!Array.isArray(location) || location.length !== 2)
            throw new ScriptError('INVALID_OPERAND', 'Expected RunTo [x,y] tile coordinates')
          const object = singleObject(target)
          runTo(object, location[1], location[0])
        }),
      knowsRumor: (player, rumorId) =>
        lifecycle(() => {
          integer(rumorId, 0, 2147483647)
          return campaignBoolean(campaign().knowsRumor(campaignPlayer(player), rumorId, execution.draft))
        }),
      learnRumor: (player, rumorId) =>
        lifecycle(() => {
          integer(rumorId, 0, 2147483647)
          campaignWrite(campaign().learnRumor(campaignPlayer(player), rumorId, execution.draft!))
        }),
      areaKnown: (player, areaId) =>
        lifecycle(() => {
          integer(areaId, 0, 2147483647)
          return campaignBoolean(campaign().areaKnown(campaignPlayer(player), areaId, execution.draft))
        }),
      revealArea: (player, areaId) =>
        lifecycle(() => {
          integer(areaId, 0, 2147483647)
          campaignWrite(campaign().revealArea(campaignPlayer(player), areaId, execution.draft!))
        }),
      skillTraining: (player, skillId) =>
        lifecycle(() => {
          integer(skillId, 0, 11)
          return integer(
            campaignResult(campaign().skillTraining(campaignPlayer(player), skillId, execution.draft)),
            0,
            3,
          )
        }),
      train: (player, skillId, tier) =>
        lifecycle(() => {
          integer(skillId, 0, 11)
          integer(tier, 0, 3)
          campaignWrite(campaign().train(campaignPlayer(player), skillId, tier, execution.draft!))
        }),
      isDestroyed: target =>
        lifecycle(() => {
          const resolved = singleObject(target)
          if (!resolved) return false
          if (!this.host.items || typeof this.host.items.isDestroyed !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction state is unavailable')
          const destroyed = this.host.items.isDestroyed(resolved.id, execution.draft)
          if (typeof destroyed !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid object destruction state')
          return destroyed
        }),
      distanceBetween: (left, right) => nativeOperation('distanceBetween', 71, () => distanceBetween(left, right)),
      toggleOff,
      isOff: object => off(requireObject(object)),
      teleport: (target, mapId, location) => teleport(target, mapId, location, 'runtime'),
      isNamed: (object, nameId) => {
        if (!this.host.isNamed) throw new ScriptError('UNSUPPORTED_OPERATION', 'Object names are unavailable')
        return this.host.isNamed(requireObject(object).id, integer(nameId))
      },
      leaderId: object => {
        const target = requireObject(object)
        if (target.type !== 'Npc') return null
        if (!this.host.party) throw new ScriptError('UNSUPPORTED_OPERATION', 'Party membership is unavailable')
        const leaderId = this.host.party.leaderId(target.id)
        const leader = leaderId === null ? null : this.object(leaderId, execution.draft)
        if (leaderId !== null && leader?.type !== 'Pc' && leader?.type !== 'Npc')
          throw new ScriptError('INVALID_STATE', 'NPC leader is not a registered critter')
        return leaderId
      },
      isJilted: object => {
        const target = requireObject(object)
        if (target.type !== 'Npc') return false
        if (!this.host.party) throw new ScriptError('UNSUPPORTED_OPERATION', 'Party membership is unavailable')
        const jilted = this.host.party.isJilted(target.id)
        if (typeof jilted !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid party jilted state')
        return jilted
      },
      startDialogue: entryLine => {
        // Original action4 skips presentation for non-PC triggerers. A missing
        // supported host for a PC is a fault rather than an invisible success.
        const player = this.object(invocation.triggererId, execution.draft)
        if (player?.type !== 'Pc') return
        const npc = this.object(invocation.attacheeId, execution.draft)
        if (!npc || npc.type !== 'Npc')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'This dialogue requires an NPC speaker')
        if (!this.host.prepareDialogues)
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original dialogue is unavailable')
        if (execution.dialogues.length)
          throw new ScriptError('INVALID_EFFECT', 'Only one conversation may be opened per transaction')
        execution.dialogues.push({
          dialogueId: definition.id,
          entryLine: integer(entryLine, 0, 2147483647),
          npcId: npc.id,
          playerId: player.id,
          source: { ...source },
          ...(invocation.attachmentId === undefined ? {} : { attachmentId: invocation.attachmentId }),
          ...(invocation.attachmentPoint === undefined ? {} : { attachmentPoint: invocation.attachmentPoint }),
        })
      },
      scrollDistance: () => nativeOperation('getScrollDistance', 90, readScrollDistance),
      queueNewspaper: (articleId: number, priority = false) =>
        nativeOperation('queueNewspaper', 85, () => queueNewspaper(articleId, priority)),
      isInDialogue: target => nativeOperation('objIsInDialog', 26, () => isInDialogue(target)),
      loopFor: resolve =>
        lifecycle<ScriptFlow>(() => {
          loopOpcode(18)
          if (loop) return { kind: 'next' }
          const start = source.line + 1
          if (typeof resolve !== 'function') throw new ScriptError('INVALID_OPERAND', 'Loop operand must be lazy')
          const value: unknown = resolve()
          if (
            value &&
            (typeof value === 'object' || typeof value === 'function') &&
            typeof Reflect.get(value, 'then') === 'function'
          ) {
            void Promise.resolve(value).catch(() => {})
            throw new ScriptError('INVALID_OPERAND', 'Loop operand must finish synchronously')
          }
          const values = selectedObjects(value as ScriptOperand)
          // Native producers use a100-element prefix, with a possible appended
          // scalar in compound selectors. The genuine host owns their ordering.
          if (values.length > 101)
            throw new ScriptError('INVALID_OPERAND', 'Loop selection exceeds the native producer bound')
          const captured = Object.freeze(values.map(value => (value === null ? null : singleObject(value))))
          if (!captured.length) return scanLoopEnd(start)
          loop = { start, index: 0, values: captured }
          loopFocus = captured[0]!
          return { kind: 'next' }
        }),
      loopEnd: () =>
        lifecycle<ScriptFlow>(() => {
          loopOpcode(19)
          if (!loop) return { kind: 'next' }
          loop.index++
          if (loop.index >= loop.values.length) {
            loop = undefined
            return { kind: 'next' }
          }
          loopFocus = loop.values[loop.index]!
          return { kind: 'jump-line', line: loop.start }
        }),
      loopBreak: () =>
        lifecycle<ScriptFlow>(() => {
          loopOpcode(20)
          if (!loop) return { kind: 'next' }
          const start = loop.start
          loop = undefined
          return scanLoopEnd(start)
        }),
      select,
      call: (scriptId, entryLine = 0, overrides) => {
        this.execute(
          this.invocation(
            { scriptId, entryLine, attachmentPoint: invocation.attachmentPoint, ...targets(overrides) },
            execution.draft,
          ),
          execution,
        )
      },
      callAttachedScript: (target, point, entryLine, triggerer) =>
        nativeOperation('callScriptEx', 81, () =>
          callAttachedScript(singleObject(target), point, entryLine, singleObject(triggerer)),
        ),
      schedule,
      cancelScheduled: id => {
        // Executable scripts can cancel SCR callbacks only. The shared call:N
        // sequence must not grant access to trusted native events by guessing
        // an adjacent ID.
        candidate.scheduled = candidate.scheduled.filter(call => !(call.invocation !== undefined && call.id === id))
      },
      random: (min, max) => this.random(candidate, min, max),
      changeScript: (target, point, scriptId) => execution.operation!(() => changeScript(target, point, scriptId)),
    }
    const attachmentContext: AttachmentContext = {
      id: invocation.attachmentId ?? '',
      data: binding.data,
      flag: id => {
        slot(id, 31)
        return this.reference(
          () => (binding.flags >>> id) & 1,
          value => {
            integer(value, 0, 1)
            binding.flags = ((binding.flags & ~(1 << id)) | (value << id)) >>> 0
          },
        )
      },
      counter: id => {
        slot(id, 3)
        return this.reference(
          () => binding.counters[id],
          value => {
            binding.counters[id] = int32(value) & 0xff
          },
        )
      },
      remove: () => {
        replacement = ''
      },
      replace: id => {
        this.definition(id)
        replacement = id
      },
    }
    const context: ServerScriptContext = {
      realm: 'server',
      source,
      shared: this.stateNamespace(candidate.shared, moduleId, this.symbols, 'shared'),
      get player() {
        return playerState(invocation.playerId)
      },
      attachment: attachmentContext,
      data: this.data(candidate.data, definition.id, definition.dataSchema),
      triggerer: this.object(invocation.triggererId, execution.draft),
      attachee: this.object(invocation.attacheeId, execution.draft),
      extra: this.object(invocation.extraId, execution.draft),
      playerObject: this.object(invocation.playerId, execution.draft),
      locals: { numbers: numberRefs, objects: objectRefs },
      localNumber: index => numberRefs[slot(index, 9)],
      localObject: index => objectRefs[slot(index, 9)],
      playerState: selector => {
        const values = select(selector)
        if (values.objects.length !== 1)
          throw new ScriptError('PLAYER_REQUIRED', 'PC state requires exactly one selected object')
        return playerState(values.objects[0].id)
      },
      number: value => number(value),
      object: value => singleObject(value),
      game,
      ui: {
        message: (text, targetId = invocation.playerId ?? undefined) => {
          validateMessage(text, targetId)
          if (execution.effects.length >= 1000) throw new ScriptError('INVALID_EFFECT', 'Too many script messages')
          if (targetId !== undefined) this.object(targetId, execution.draft)
          execution.effects.push({
            effect: { type: 'message', text, ...(targetId ? { targetId } : {}) },
            recipientId: invocation.playerId,
          })
        },
      },
      at: (line, operation, opcode) => {
        integer(line, 0, 1000000)
        if (opcode !== undefined) integer(opcode)
        source.line = line
        source.operation = operation
        source.opcode = opcode
        execution.source = { ...source }
      },
    }
    const unsupported = (name: string): never => {
      context.at(source.line, name, source.opcode)
      throw new ScriptError('UNSUPPORTED_OPERATION', `Script operation ${name} is not implemented`, { ...source })
    }
    const actions = game.actions as Record<ActionName, (...args: ScriptOperand[]) => void>
    for (const name of actionNames)
      actions[name] = (...args) => {
        context.at(source.line, name, actionNames.indexOf(name))
        switch (name) {
          case 'doNothing':
            return
          case 'actionUseItem':
            return nativeOperation('actionUseItem', 79, () => {
              //447220:4F captures all three FIRST handles before evaluating the
              //two numbers. Later producers must not change an earlier identity.
              const actorId = firstObject(args[0], 'actionUseItem')?.id ?? null,
                itemId = firstObject(args[1], 'actionUseItem')?.id ?? null,
                targetId = firstObject(args[2], 'actionUseItem')?.id ?? null,
                skill = number(args[3]),
                adjustment = number(args[4])
              integer(skill, -0x80000000, 0x7fffffff)
              integer(adjustment, -0x80000000, 0x7fffffff)
              //4352C0 returns before admission when the third handle is NULL.
              if (targetId === null) return
              const host = this.host.queuedItemUse
              if (typeof host?.useItem !== 'function')
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Original queued item use is unavailable for this world')
              const result: unknown = synchronousFinalization(
                host.useItem(actorId, itemId, targetId, skill, adjustment, execution.draft!),
                'Queued item use',
              )
              if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Queued item use must return no result')
            })
          case 'setRotation':
            return game.setRotation(firstObject(args[0], 'setRotation'), number(args[1]))
          case 'toggleOpenClosed':
            return nativeOperation('toggleOpenClosed', 88, () => {
              //447220:58 resolves FIRST, then reads actual OBJ_F_TYPE. Portal
              //4EEF80/4F08F0 finishes the frame change immediately; it does not
              //queue Use38 or dispatch a Use script. Container frames are separate.
              const target = firstObject(args[0], 'toggleOpenClosed')
              if (!target) throw new ScriptError('UNSUPPORTED_OPERATION', 'Toggle NULL object is unsupported')
              const type = typeof target.type === 'string' ? originalObjectTypeId(target.type) : null
              if (type === null)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Toggle requires an original object type')
              if (type === 2)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Container frame toggle is not implemented')
              if (type !== 1) return
              const host = this.host.portalFrames
              if (typeof host?.togglePortal !== 'function')
                throw new ScriptError(
                  'UNSUPPORTED_OPERATION',
                  'Original Portal frame toggle is unavailable for this world',
                )
              const result: unknown = synchronousFinalization(
                host.togglePortal(target.id, execution.draft!),
                'Portal frame toggle',
              )
              if (result !== undefined)
                throw new ScriptError('INVALID_EFFECT', 'Portal frame toggle must return no result')
            })
          case 'playSoundScheme':
            return lifecycle(() => {
              const music = number(args[0]),
                ambient = number(args[1]),
                player = this.object(invocation.playerId, execution.draft),
                service = this.host.soundSchemes
              if (!player || player.type !== 'Pc' || !player.mapId || !service)
                throw new ScriptError(
                  'UNSUPPORTED_OPERATION',
                  'Sound schemes require a registered player and world sound catalog',
                )
              const catalogId: unknown = synchronousFinalization(
                service.select(music, ambient, execution.draft!),
                'Sound scheme selection',
              )
              if (typeof catalogId !== 'string' || !/^[a-f0-9]{64}$/.test(catalogId))
                throw new ScriptError('INVALID_EFFECT', 'Sound scheme catalog identity is invalid')
              if (execution.effects.length >= 1000)
                throw new ScriptError('INVALID_EFFECT', 'Too many script presentations')
              execution.effects.push({
                effect: { type: 'sound-scheme', music, ambient, catalogId, targetId: player.id, mapId: player.mapId },
                recipientId: player.id,
              })
            })
          case 'destroy':
            return destroy(args[0])
          case 'destroyItemNamed':
            return destroyNamed(args[0], args[1])
          case 'transferItem':
            return transferNamed(args[0], args[1], args[2])
          case 'adjustGold':
            return lifecycle(() => adjustGold(args[0], number(args[1])))
          //447220 SCR34 reads OBJ_F_TYPE14F through44B960's FIRST producer
          // handle. Resolve the registered host view; supplied object metadata
          // cannot spoof a type. NULL has no admitted native allocation here.
          case 'getObjectType':
            return nativeOperation('getObjectType', 34, () => {
              const object = firstObject(args[0], 'getObjectType')
              if (!object)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Object type read requires a nonnull native object')
              const type = typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
              if (type === null)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Selected object has no original OBJ_F_TYPE')
              write(args[1], type)
            })
          case 'distanceBetween':
            return nativeOperation('distanceBetween', 71, () => write(args[2], distanceBetween(args[0], args[1])))
          case 'queueNewspaper':
            return nativeOperation('queueNewspaper', 85, () => queueNewspaper(number(args[0]), number(args[1]) !== 0))
          //447220 evaluates the signed row before44B960 FIRST recipient.
          case 'writtenUiStartBook':
            return nativeOperation('writtenUiStartBook', 64, () => showWritten('book', args[1], number(args[0])))
          case 'writtenUiStartImage':
            return nativeOperation('writtenUiStartImage', 65, () => showWritten('image', args[1], number(args[0])))
          case 'startWrittenUi':
            return nativeOperation('startWrittenUi', 114, () => showWritten('plaque', args[1], number(args[0])))
          //447220/94 resolves FIRST before evaluating the number, then tests TYPE.
          case 'setWrittenStart':
            return nativeOperation('setWrittenStart', 94, () => {
              const object = firstObject(args[0], 'setWrittenStart'),
                startLine = number(args[1])
              return setWrittenStart(object, startLine)
            })
          //447220:31 evaluates its number first, then44B960 FIRST object. Native
          //4CAFD0/4CAF50 own the PC/control guards and prior-discovery check.
          case 'markMapLocation':
            return nativeOperation('markMapLocation', 49, () => {
              const area = number(args[0])
              return markMapLocation(args[1], area)
            })
          case 'getScrollDistance':
            return nativeOperation('getScrollDistance', 90, () => write(args[0], readScrollDistance()))
          case 'getStat':
            return lifecycle(() => write(args[2], readStat(args[1], number(args[0]))))
          case 'addEffect':
            return nativeOperation('addEffect', 77, () => {
              //447220/77 creates the whole producer before evaluating ID/cause.
              // Snapshot identities before earlier actors can change later ones.
              const targets = nativeSetTargets(args[0], 'addEffect'),
                effectId = number(args[1]),
                cause = number(args[2])
              for (const targetId of targets) changeCritterEffect(targetId, effectId, cause)
            })
          case 'removeEffect':
            return nativeOperation('removeEffect', 78, () => {
              const targets = nativeSetTargets(args[0], 'removeEffect'),
                effectId = number(args[1])
              for (const targetId of targets) changeCritterEffect(targetId, effectId)
            })
          case 'getMagictechAdjustmentEx':
            return lifecycle(() => write(args[3], adjustItemPower(number(args[0]), args[1], args[2])))
          case 'floatLine':
            return floatLine(args[0] as ScriptFloatingSpeechOperand, args[1] as ScriptFloatingSpeechOperand)
          case 'playScriptEyeCandy':
            return lifecycle(() => {
              const definitionId = number(args[0]),
                selected = args[1]
              const values = selectedObjects(selected)
              for (const value of values) playEyeCandy(value, definitionId)
            })
          case 'damage':
            return nativeOperation('damage', 60, () => {
              // Native4489F9 resolves the whole selection before both numeric
              // operands. Keep detached IDs across earlier targets' hook effects.
              const targets = nativeSetTargets(args[0], 'Damage'),
                amount = number(args[1]),
                damageType = number(args[2])
              integer(damageType, 0, 4)
              for (const targetId of targets) resourceDamage(targetId, amount, damageType as ScriptDamageType)
            })
          case 'healHp':
          case 'healFatigue':
            return lifecycle(() => {
              // Native75/76 evaluate the amount once, before walking the selected
              // object list. A scalar nil still reaches the trusted native host;
              // an empty quantified selection performs no calls.
              const amount = number(args[1]),
                selected = args[0]
              const values = selectedObjects(selected)
              for (const value of values) {
                if (
                  selected &&
                  typeof selected === 'object' &&
                  'kind' in selected &&
                  selected.kind === 'selection' &&
                  !scalarObjectSelector(selected.selector) &&
                  (!value || typeof value.id !== 'string')
                )
                  throw new ScriptError('INVALID_OPERAND', 'Resource selections require registered object identities')
                resourceHeal(value, amount, name === 'healFatigue')
              }
            })
          case 'getHitPoints':
          case 'getFatiguePoints':
            return lifecycle(() => {
              const value = resourceRead(args[0], name === 'getFatiguePoints')
              write(args[1], value.current)
              write(args[2], value.maximum)
            })
          // Primary00447220:42 writes the shared445090 getter to operand0;
          //43 passes numeric operand0 to the monotonic4450A0 setter. Other
          //campaign opcode layouts remain unsupported until separately proved.
          case 'getStoryState':
            return lifecycle(() => write(args[0], game.storyState()))
          case 'setStoryState':
            return lifecycle(() => game.advanceStory(number(args[0])))
          case 'dialog':
            return game.startDialogue(number(args[0]))
          case 'removeThisScript':
            return attachmentContext.remove()
          case 'changeThisScriptToScript':
            return attachmentContext.replace(`${moduleId}:${number(args[0])}`)
          case 'changeScript': {
            const target = requireObject(args[0]),
              point = number(args[1]),
              scriptNumber = number(args[2])
            if (scriptNumber === -1) return execution.operation!(() => changeScript(target, point, null, true))
            integer(scriptNumber, 0, 2147483647)
            return game.changeScript(target, point, scriptNumber === 0 ? null : `${moduleId}:${scriptNumber}`)
          }
          case 'setLocalFlag':
            attachmentContext.flag(number(args[0])).value = 1
            return
          case 'clearLocalFlag':
            attachmentContext.flag(number(args[0])).value = 0
            return
          case 'setGlobalFlag':
            context.shared.flag(number(args[0])).value = 1
            return
          case 'clearGlobalFlag':
            context.shared.flag(number(args[0])).value = 0
            return
          case 'assignNum':
            write(args[0], number(args[1]))
            return
          case 'add':
            write(args[0], (number(args[1]) + number(args[2])) | 0)
            return
          case 'subtract':
            write(args[0], (number(args[1]) - number(args[2])) | 0)
            return
          case 'multiply':
            write(args[0], Math.imul(number(args[1]), number(args[2])))
            return
          case 'divide': {
            const dividend = number(args[1]),
              divisor = number(args[2])
            // Original 004474F6 skips the destination write for a zero divisor;
            // 00447500/00447501 use CDQ + IDIV, not CE's mistaken addition.
            if (divisor === 0) return
            if (dividend === -2147483648 && divisor === -1)
              throw new ScriptError('ARITHMETIC_OVERFLOW', 'Signed division exceeds the 32-bit integer range')
            write(args[0], Math.trunc(dividend / divisor))
            return
          }
          case 'assignObj': {
            const ref = args[0]
            if (!ref || typeof ref !== 'object' || !('kind' in ref) || ref.kind !== 'object-reference')
              throw new ScriptError('INVALID_OPERAND', 'Object destination is not writable')
            ref.value = singleObject(args[1])
            return
          }
          case 'toggleState':
            for (const object of objectSet(args[0])) toggleOff(object)
            return
          case 'teleport':
            for (const object of objectSet(args[0]))
              teleport(object, number(args[1]), [number(args[2]), number(args[3])], 'original')
            return
          case 'random':
            write(args[2], game.random(number(args[0]), number(args[1])))
            return
          case 'setPcQuestState':
            return lifecycle(() => {
              const targets = selectedObjects(args[0]),
                questId = number(args[1]),
                state = number(args[2])
              for (const target of targets) game.setQuestState(target, questId, state)
            })
          case 'actionRunTo':
            return lifecycle(() => {
              const target = singleObject(args[0]),
                first = number(args[1]),
                second = number(args[2])
              runTo(target, first, second)
            })
          case 'setDayStandpoint':
          case 'setNightStandpoint':
            return lifecycle(() => {
              // Native 44B960 consumes one object. Multi-object and empty producers
              // remain unsupported until their original scalar semantics are proved.
              const target = singleObject(args[0]),
                first = number(args[1]),
                second = number(args[2]),
                capability = this.host.actorMetadata
              if (!target || typeof capability?.setStandpoint !== 'function')
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC standpoints are unavailable')
              const result: unknown = capability.setStandpoint(
                target.id,
                name === 'setDayStandpoint' ? 'day' : 'night',
                first,
                second,
                execution.draft!,
              )
              if (result !== undefined) {
                if (
                  result &&
                  (typeof result === 'object' || typeof result === 'function') &&
                  typeof Reflect.get(result, 'then') === 'function'
                )
                  void Promise.resolve(result).catch(() => {})
                throw new ScriptError('INVALID_EFFECT', 'Standpoint writes must finish synchronously without a result')
              }
            })
          case 'grantOneFatePoint':
            game.grantFatePoint(singleObject(args[0]))
            return
          case 'callScript': {
            for (const triggerer of objectSet(args[2]))
              for (const attachee of objectSet(args[3]))
                game.call(`${moduleId}:${number(args[0])}`, number(args[1]), {
                  triggererId: triggerer.id,
                  attacheeId: attachee.id,
                  extraId: null,
                })
            return
          }
          case 'callScriptEx':
            return nativeOperation('callScriptEx', 81, () => {
              const target = firstObject(args[0], 'callScriptEx'),
                point = number(args[1]),
                entryLine = number(args[2]),
                triggerer = firstObject(args[3], 'callScriptEx')
              callAttachedScript(target, point, entryLine, triggerer)
            })
          // Original timeevent callbacks use SAP_USE and no extra object, even
          // when queued from a Heartbeat. Authored schedule() retains its caller.
          case 'callScriptIn':
            schedule(
              `${moduleId}:${number(args[0])}`,
              number(args[4]) * 8,
              number(args[1]),
              {
                triggererId: singleObject(args[2])?.id ?? null,
                attacheeId: singleObject(args[3])?.id ?? null,
                extraId: null,
              },
              1,
            )
            return
          default:
            return unsupported(name)
        }
      }
    const conditions = game.conditions as Record<ConditionName, (...args: ScriptOperand[]) => boolean>
    for (const name of conditionNames)
      conditions[name] = (...args) => {
        context.at(source.line, name, conditionNames.indexOf(name))
        switch (name) {
          case 'true':
            return true
          case 'eq':
            return number(args[0]) === number(args[1])
          case 'le':
            return number(args[0]) <= number(args[1])
          case 'localFlag':
            return attachmentContext.flag(number(args[0])).value === 1
          case 'globalFlag':
            return context.shared.flag(number(args[0])).value === 1
          case 'pcQuestState':
            return lifecycle(() => {
              const questId = number(args[1]),
                expected = number(args[2])
              //4C4CB0 uses the module ledger for every non-PC handle, including
              //NULL. Quantified empties still fail through objectCondition.
              return objectCondition(
                args[0],
                object => game.questState(object?.type === 'Pc' ? object : null, questId) === expected,
              )
            })
          case 'objHasReputation':
            return lifecycle(() => {
              const reputationId = number(args[1])
              return objectCondition(args[0], object => game.hasReputation(object, reputationId))
            })
          case 'objHasItemNamed':
            return nativeOperation('objHasItemNamed', 17, () => {
              //4451B0:11 captures the selection before its NAME number, then tests
              // every handle through462480. ANY/ALL both require a real match.
              let nameId = 0
              return objectCondition(
                args[0],
                object => hasItemNamed(object, nameId),
                () => {
                  nameId = number(args[1])
                  integer(nameId, -0x80000000, 0x7fffffff)
                },
              )
            })
          case 'objMetPcBefore':
            return lifecycle(() => {
              // Native condition10 resolves FIRST left, then FIRST right. Capture
              // each identity before the next producer can change its caller DTO.
              const leftId = firstObject(args[0], 'MetPcBefore')?.id ?? null,
                rightId = firstObject(args[1], 'MetPcBefore')?.id ?? null,
                read = this.host.metBefore
              if (typeof read !== 'function')
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Original meeting memory is unavailable')
              return critterBoolean(read.call(this.host, leftId, rightId, execution.draft!))
            })
          case 'objFollowingPc': {
            const npc = singleObject(args[0]),
              leader = singleObject(args[1])
            // The executable compares the two handles directly, including null.
            return (npc ? game.leaderId(npc) : null) === (leader?.id ?? null)
          }
          case 'objIsInDialog':
            return nativeOperation('objIsInDialog', 26, () => objectCondition(args[0], isInDialogue))
          case 'objIsSwitchedOff':
          case 'objIsNamed':
          case 'hasGold':
          case 'objJilted': {
            return objectCondition(
              args[0],
              object =>
                object !== null &&
                (name === 'objIsSwitchedOff'
                  ? off(object)
                  : name === 'objJilted'
                    ? game.isJilted(object)
                    : name === 'hasGold'
                      ? goldAmount(object) >= number(args[1])
                      : game.isNamed(object, number(args[1]))),
            )
          }
          case 'objWithinRange':
            return lifecycle(() => {
              // Native4451B0:34 uses44B960's FIRST handle, never the ordinary
              // condition ANY/ALL aggregation. Unproved empty producer storage
              // and NULL LOCATION reads remain explicit unsupported branches.
              const targetId = firstObject(args[0], 'WithinRange')?.id ?? null
              // Native reads these three numbers after selecting/cleaning the
              // handle list, then reads the retained object's current LOCATION.
              const range = number(args[1]),
                rawX = number(args[2]),
                rawY = number(args[3])
              if (targetId === null)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange NULL LOCATION is unsupported')
              // This first profile intentionally refuses every pending teleport,
              // including a controlled-PC alias; do not hide travel under0/SourcePath.
              if (execution.teleports.length !== 0)
                throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange requires a world without pending travel')
              const at = execution.draft!.stationaryObjectPose(targetId).location
              if (
                !Array.isArray(at) ||
                at.length !== 2 ||
                !at.every(word => typeof word === 'number' && Number.isInteger(word) && word >= 0 && word <= 0xffffffff)
              )
                throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange requires unsigned DWORD tile coordinates')
              // Native signed32 packing sign-extends X before ORing the high
              // DWORD with Y. Runtime axes are [high,low];4B96F0 is unsigned tile
              // Chebyshev, compared inclusively against the signed range. No LOS,
              // viewport, object extent, map equality or pixel scaling is involved.
              const low = rawX >>> 0,
                high = (rawY | (rawX >> 31)) >>> 0
              return Math.max(Math.abs(at[0] - high), Math.abs(at[1] - low)) <= range
            })
          case 'objIsDead':
          case 'objHasSurrendered':
            return lifecycle(() =>
              objectCondition(args[0], object => {
                if (object === null) return name === 'objIsDead'
                if (name === 'objHasSurrendered' && object.type !== 'Npc') return false
                const capability = this.host.critterConditions
                const read = name === 'objIsDead' ? capability?.isDead : capability?.hasSurrendered
                if (typeof read !== 'function')
                  throw new ScriptError('UNSUPPORTED_OPERATION', 'Original critter conditions are unavailable')
                return critterBoolean(read.call(capability, object.id, execution.draft!))
              }),
            )
          default:
            return unsupported(name)
        }
      }
    try {
      let line = invocation.entryLine ?? 0
      while (true) {
        if (++execution.steps > this.maxSteps)
          throw new ScriptError('SCRIPT_BUDGET', 'Script instruction budget exceeded')
        const handler: ServerHandler | undefined = definition.entryPoints[line]
        if (!handler) return false
        context.at(line)
        const result = handler(context)
        if (result === undefined || result.kind === 'next') {
          if (!own(definition.entryPoints, line + 1)) return finish(false)
          line++
          continue
        }
        if (result.kind === 'run-default') return finish(true)
        if (result.kind === 'skip-default') return finish(false)
        if (result.kind === 'jump-line') {
          if (result.line === -1) {
            if (!own(definition.entryPoints, line + 1)) return finish(false)
            line++
            continue
          }
          if (result.line === -2) return finish(false)
          if (result.line === -3) return finish(true)
          // Original 00444BD9 branches -4 straight to run-default, bypassing
          // the normal SF_AUTO_REMOVING branch at00444BEB.
          if (result.line === -4) return finish(true, false)
          if (!Number.isSafeInteger(result.line) || result.line < 0 || result.line > 1000000) return false
          line = result.line
          continue
        }
        if (result.kind === 'jump') {
          const entry = Object.entries(definition.entryPoints).find(([, fn]) => fn === result.handler)
          if (!entry) throw new ScriptError('INVALID_ENTRY', 'Jump handler is outside this script')
          line = Number(entry[0])
          continue
        }
        throw new ScriptError('INVALID_FLOW', 'Script returned an invalid control flow value')
      }
    } catch (error) {
      throw this.diagnostic(error, source)
    } finally {
      execution.depth--
    }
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
  private validateSnapshot(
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
  private transaction(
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
