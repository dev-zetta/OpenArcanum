import { originalObjectTypeId } from '@openarcanum/original-formats/maps/OriginalObjectType'
import { actionNames, conditionNames, type ActionName, type ConditionName } from '../OperationCatalog'
import { validateBoundData } from '../TypedData'
import { readWrittenPresentationDocument } from '../../written/WrittenImage'
import type ScriptEngine from '../ScriptEngine'
import type { ScriptWrittenKind } from '../ScriptApi'
import { originalRandomBetween, type ScriptRandomProfile } from '../OriginalRandom'
import { originalAdjustedItemPower } from '../../character/MagicTech'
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
} from '../ScriptApi'
export type { PreparedScriptParticipant, ScriptAttachmentReference, ScriptTransactionDraft } from '../ScriptApi'

const floatingRequestGet = WeakMap.prototype.get,
  floatingRequestSet = WeakMap.prototype.set,
  floatingRequestDelete = WeakMap.prototype.delete,
  floatingDraftGet = WeakMap.prototype.get,
  floatingRequestApply = Reflect.apply
const preparedDiscardEach = Set.prototype.forEach,
  preparedDiscardClear = Set.prototype.clear,
  preparedDiscardAdd = Set.prototype.add,
  preparedDiscardDelete = Set.prototype.delete

export interface FloatingSpeechRequestScope {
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
export const preparedSpellQueues = new WeakMap<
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
export const MAX_HOST_PREPARATION_STEPS = 20000
export const MAX_HOST_PREPARATION_PARTICIPANTS = 32
export interface PendingPresentation {
  effect: ScriptPresentation
  recipientId?: string | null
}
export interface AttachmentProof {
  readonly id: string
  readonly initial: ScriptAttachmentSlot['initial']
  validate(): void
}
export interface Execution {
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
export interface NativePlanningExecution {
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
export interface NativePlanningReservation {
  readonly owner: WeakRef<ScriptEngine>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly execution: WeakRef<NativePlanningExecution>
  readonly state: WeakRef<ScriptSnapshot>
  readonly revision: number
  readonly stamp: string
}
export const nativePlanningEngines = new WeakMap<ScriptEngine, WeakMap<ScriptTransactionDraft, Execution>>()
export const nativePlanningSnapshots = new WeakSet<ScriptSnapshot>(),
  nativePlanningAttachmentRows = new WeakSet<object>()
export const nativePlanningExecutions = new WeakMap<ScriptTransactionDraft, NativePlanningExecution>()
export const nativePlanningReservations = new WeakMap<ScriptNativePlanningState, NativePlanningReservation>()
export const planningDescriptor = Object.getOwnPropertyDescriptor,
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
export const planningPrototypeNames = [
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
export function planningDeref<T extends object>(value: WeakRef<T>): T | undefined {
  return planningWeakDeref.call(value) as T | undefined
}
export function planningCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new ScriptError('UNSUPPORTED_NATIVE_PLANNING_STATE', detail)
}
export function planningData(object: object, name: PropertyKey): unknown {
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
export function planningTablePrototypes(off: object, attachments: object): void {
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
export function planningValues(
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
export const MAX_ATTACHMENTS = 65536
export const own = (value: object, key: PropertyKey): boolean => Object.hasOwn(value, key)
export const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
export const unsafeKey = (key: string): boolean => ['__proto__', 'constructor', 'prototype'].includes(key)
export const namespace = (): NamespaceState => ({ variables: {}, flags: {}, data: {} })
export const key = (value: string): string => {
  if (typeof value !== 'string' || !value || value.length > 1024 || unsafeKey(value) || /[\u0000-\u001f]/.test(value))
    throw new ScriptError('INVALID_STATE', 'Invalid state identity')
  return value
}
export const integer = (value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new ScriptError('INVALID_STATE', 'Invalid integer')
  return value
}
export const int32 = (value: number): number => {
  integer(value, Number.MIN_SAFE_INTEGER)
  return value | 0
}
export const slot = (value: number, maximum: number): number => integer(value, 0, maximum)
// Native0044B4E0 returns one handle for these selectors, including NULL.
export const scalarObjectSelector = (selector: number): boolean =>
  selector === 0 || selector === 1 || selector === 10 || selector === 11 || selector === 12 || selector === 21
export const moduleKey = (value: string): string => {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(value))
    throw new ScriptError('INVALID_STATE', 'Invalid module identity')
  return value
}
export const captureParticipant = (participant: PreparedScriptParticipant): PreparedScriptParticipant => {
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
export function synchronousFinalization<T>(value: T, operation: string): T {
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
export function discardParticipants(participants: readonly PreparedScriptParticipant[]): { failed: boolean; error?: unknown } {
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
export function readLoopFlow(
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
