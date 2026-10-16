import { actionNames, conditionNames, type ActionName, type ConditionName } from './OperationCatalog'
import { validateBoundData } from './TypedData'
import { originalRandomBetween, type ScriptRandomProfile } from './OriginalRandom'
import { API_VERSION, type AttachmentContext, type DataSchema, type InvocationTargets, type JsonObject,
  type JsonValue, type NumberReference, type ObjectReference, type ObjectSelection, type PreparedHostWrites,
  type ScriptDefinition, type ScriptFlow, type ScriptHost, type ScriptInvocation, type ScriptObject,
  type ScriptObjectWrite, type ScriptTravelWrite, type ScriptOperand, type ScriptPresentation, type ScriptResolver,
  type ScriptSymbols, type ScriptDialogueRequest, type ServerGameApi, type ServerHandler, type ServerScriptContext,
  type SourceLocation, type StateNamespace, type PreparedScriptParticipant, type ScriptAttachmentReference,
  type ScriptTransactionDraft, type ScriptHostEvent, type ScriptHostEventKind } from './ScriptApi'
export type { PreparedScriptParticipant, ScriptAttachmentReference, ScriptTransactionDraft } from './ScriptApi'

export class ScriptError extends Error {
  constructor(readonly code: string, message: string, readonly source?: Readonly<SourceLocation>) {
    super(`${message}${source ? ` (${source.scriptId}:${source.line}${source.operation ? ` ${source.operation}` : ''})` : ''}`)
    this.name = 'ScriptError'
  }
}
export interface ScriptDataState { version: number; value: JsonObject }
export interface NamespaceState { variables: Record<string, number>; flags: Record<string, number>; data: Record<string, ScriptDataState> }
export interface AttachmentState { scriptId: string; flags: number; counters: number[]; data: JsonObject }
export interface ScheduledScriptCall { id: string; dueMs: number; invocation: ScriptInvocation; event?: never }
export interface ScheduledHostEvent { id: string; dueMs: number; event: ScriptHostEvent; invocation?: never }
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
interface PendingPresentation { effect: ScriptPresentation; recipientId?: string | null }
interface Execution { candidate: ScriptSnapshot; effects: PendingPresentation[]; teleports: ScriptTravelWrite[]; dialogues: ScriptDialogueRequest[]; participants: PreparedScriptParticipant[]; steps: number; depth: number; source: SourceLocation; draft?: ScriptTransactionDraft; restoreObject?: (id: string) => ScriptObject | null; attachmentIds?: ReadonlySet<string>; inactiveObjectIds?: ReadonlySet<string>; activatedObjectIds?: ReadonlySet<string>; activationOff?: ReadonlyMap<string, boolean>; operation?: <T>(action: () => T) => T }
const own = (value: object, key: PropertyKey): boolean => Object.hasOwn(value, key)
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const unsafeKey = (key: string): boolean => ['__proto__', 'constructor', 'prototype'].includes(key)
const namespace = (): NamespaceState => ({ variables: {}, flags: {}, data: {} })
const key = (value: string): string => {
  if (typeof value !== 'string' || !value || value.length > 1024 || unsafeKey(value) || /[\u0000-\u001f]/.test(value)) throw new ScriptError('INVALID_STATE', 'Invalid state identity')
  return value
}
const integer = (value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new ScriptError('INVALID_STATE', 'Invalid integer')
  return value
}
const int32 = (value: number): number => { integer(value, Number.MIN_SAFE_INTEGER); return value | 0 }
const slot = (value: number, maximum: number): number => integer(value, 0, maximum)
const captureParticipant = (participant: PreparedScriptParticipant): PreparedScriptParticipant => {
  const apply = participant?.apply, rollback = participant?.rollback, publish = participant?.publish, discard = participant?.discard, preflightRollback = participant?.preflightRollback
  if (typeof apply !== 'function' || typeof rollback !== 'function' || publish !== undefined && typeof publish !== 'function' || discard !== undefined && typeof discard !== 'function' || preflightRollback !== undefined && typeof preflightRollback !== 'function') throw new ScriptError('INVALID_EFFECT', 'Expected a reversible prepared host participant')
  return Object.freeze({ apply: apply.bind(participant), rollback: rollback.bind(participant), ...(preflightRollback ? { preflightRollback: preflightRollback.bind(participant) } : {}), ...(publish ? { publish: publish.bind(participant) } : {}), ...(discard ? { discard: discard.bind(participant) } : {}) })
}
function discardParticipants(participants: readonly PreparedScriptParticipant[]): { failed: boolean; error?: unknown } {
  let failed = false, error: unknown
  for (const participant of [...participants].reverse()) {
    try { participant.discard?.() } catch (cause) { if (!failed) { failed = true; error = cause } }
  }
  return { failed, error }
}
export function validateMessage(text: unknown, targetId?: unknown): asserts text is string {
  if (typeof text !== 'string' || !text.trim() || text.length > 4096 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text) ||
    (targetId !== undefined && (typeof targetId !== 'string' || !targetId || targetId.length > 1024))) throw new ScriptError('INVALID_EFFECT', 'Invalid script message')
}

/** JSON state is deliberately bounded, acyclic and free of accessors/prototypes. */
export function validateJson(value: unknown): asserts value is JsonValue {
  let nodes = 0
  const seen = new Set<object>()
  const visit = (item: unknown, depth: number): void => {
    if (++nodes > 20000 || depth > 32) throw new ScriptError('INVALID_STATE', 'Custom data exceeds its limits')
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return
    if (typeof item === 'number' && Number.isFinite(item)) return
    if (!item || typeof item !== 'object' || seen.has(item)) throw new ScriptError('INVALID_STATE', 'Custom data must be finite acyclic JSON')
    if (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new ScriptError('INVALID_STATE', 'Custom data must use plain JSON objects')
    seen.add(item)
    if (Array.isArray(item)) {
      for (let i = 0; i < item.length; i++) {
        const descriptor = Object.getOwnPropertyDescriptor(item, i)
        if (!descriptor || !('value' in descriptor)) throw new ScriptError('INVALID_STATE', 'Sparse arrays/accessors are not JSON state')
        visit(descriptor.value, depth + 1)
      }
    } else {
      for (const name of Object.keys(item)) {
        if (unsafeKey(name)) throw new ScriptError('INVALID_STATE', 'Unsafe custom data key')
        const descriptor = Object.getOwnPropertyDescriptor(item, name)
        if (!descriptor || !('value' in descriptor)) throw new ScriptError('INVALID_STATE', 'Custom data accessors are not supported')
        visit(descriptor.value, depth + 1)
      }
    }
    seen.delete(item)
  }
  visit(value, 0)
  if (JSON.stringify(value).length > 1024 * 1024) throw new ScriptError('INVALID_STATE', 'Custom data exceeds its byte limit')
}
export function validateDefinition(definition: ScriptDefinition, realm: 'server' | 'client'): void {
  if (!record(definition) || definition.realm !== realm || (definition.apiVersion ?? API_VERSION) !== API_VERSION ||
      typeof definition.id !== 'string' || !/^[a-z][a-z0-9_-]*:[a-zA-Z0-9_.-]+$/.test(definition.id) ||
      typeof definition.name !== 'string' || !definition.name || !record(definition.entryPoints) || !Object.keys(definition.entryPoints).length) throw new ScriptError('INVALID_SCRIPT', 'Invalid script definition or realm/API mismatch')
  for (const [line, handler] of Object.entries(definition.entryPoints)) {
    if (!/^(0|[1-9][0-9]*)$/.test(line) || !Number.isSafeInteger(Number(line)) || Number(line) > 1000000 || typeof handler !== 'function') throw new ScriptError('INVALID_SCRIPT', 'Invalid script entry point')
  }
  if (definition.template) {
    integer(definition.template.flags, 0, 0xffffffff)
    if (!Array.isArray(definition.template.counters) || definition.template.counters.length !== 4) throw new ScriptError('INVALID_SCRIPT', 'Invalid default script counters')
    definition.template.counters.forEach(value => integer(value, 0, 255))
  }
  if (definition.scriptFlags !== undefined) integer(definition.scriptFlags, 0, 0xffffffff)
  for (const schema of [definition.dataSchema, definition.sharedSchema, definition.playerSchema, definition.attachmentSchema]) {
    if (schema) {
      integer(schema.version, 1)
      validateJson(schema.defaults)
      if (!record(schema.defaults) || typeof schema.validate !== 'function' || !schema.validate(structuredClone(schema.defaults))) throw new ScriptError('INVALID_SCHEMA', 'Invalid script data schema/defaults')
    }
  }
}

/** One engine per authority world. Trusted modules receive transactional context;
 * this is an API boundary, not a JavaScript sandbox. */
export default class ScriptEngine {
  private state: ScriptSnapshot
  private revision = 0
  private disposed = false
  private phase: 'idle' | 'preparing' | 'applying' | 'rolling-back' | 'publishing' = 'idle'
  private readonly baselineOff = new Map<string, boolean>()
  private readonly schemas = new Map<string, DataSchema>()
  private readonly pendingDiscards = new Set<() => void>()
  private registeredAttachments = new Map<string, ScriptAttachmentRegistration['binding']>()
  readonly host: ScriptHost
  readonly resolver: ScriptResolver
  private readonly symbols: ScriptSymbols
  private readonly playerSymbols: ScriptSymbols
  private readonly maxSteps: number
  private readonly maxCallDepth: number
  readonly randomProfile: ScriptRandomProfile
  constructor(options: ScriptEngineOptions) {
    this.host = options.host; this.resolver = options.resolver
    this.symbols = options.symbols || {}; this.playerSymbols = options.playerSymbols || {}
    this.maxSteps = integer(options.maxSteps ?? 1000, 1, 100000)
    this.maxCallDepth = integer(options.maxCallDepth ?? 32, 1, 128)
    this.randomProfile = options.randomProfile === undefined ? 'xorshift32-v1' : options.randomProfile
    if (!['xorshift32-v1', 'original-lcg15-v1'].includes(this.randomProfile)) throw new ScriptError('INVALID_STATE', 'Unknown script random profile')
    this.state = { version: 2, randomProfile: this.randomProfile, contentIdentity: options.resolver.contentIdentity, clockMs: 0,
      rng: integer(options.seed ?? 0x6d2b79f5, this.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0xffffffff), nextCall: 1,
      shared: namespace(), players: {}, attachments: {}, data: {}, off: {}, scheduled: [] }
    for (const [moduleId, flags] of Object.entries(options.initialFlags ?? {})) {
      if (!/^[a-z][a-z0-9_-]*$/.test(moduleId)) throw new ScriptError('INVALID_STATE', 'Invalid module identity')
      for (const [id, value] of Object.entries(flags)) this.state.shared.flags[`${moduleId}:${slot(Number(id), 65535)}`] = integer(value, 0, 1)
    }
  }
  get clockMs(): number { return this.state.clockMs }
  snapshot(): ScriptSnapshot { return structuredClone(this.state) }
  dispose(): void {
    if (this.disposed) return
    this.assertIdle()
    for (const discard of this.pendingDiscards) discard()
    this.pendingDiscards.clear()
    this.disposed = true
    this.revision++
    this.state = { version: 2, randomProfile: this.randomProfile, contentIdentity: this.state.contentIdentity, clockMs: 0,
      rng: 1, nextCall: 1, shared: namespace(), players: {}, attachments: {}, data: {}, off: {}, scheduled: [] }
    this.baselineOff.clear()
    this.schemas.clear()
    this.registeredAttachments.clear()
    this.resolver.dispose?.()
  }
  private assertAlive(): void {
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script world has been disposed')
  }
  private assertIdle(): void {
    this.assertAlive()
    if (this.phase !== 'idle') throw new ScriptError('REENTRANT_TRANSACTION', `Cannot change script transactions while ${this.phase}`)
  }
  objects(): ReadonlyMap<string, boolean> { return new Map(Object.entries(this.state.off)) }
  binding(id: string): Readonly<AttachmentState> | undefined { const state = this.state.attachments[key(id)]; return state && structuredClone(state) }
  peekBinding(id: string): Readonly<AttachmentState> | undefined { return this.binding(id) }
  registerAttachment(id: string, binding: { scriptId: string; flags?: number; counters?: readonly number[]; data?: JsonObject }): void {
    this.assertIdle()
    this.phase = 'preparing'
    try {
      key(id)
      if (own(this.state.attachments, id)) throw new ScriptError('INVALID_STATE', 'Attachment identity already exists')
      const definition = this.definition(binding.scriptId)
      const data = structuredClone(binding.data ?? definition.attachmentSchema?.defaults ?? {})
      this.validateData(data, definition.attachmentSchema)
      const counters = [...(binding.counters ?? definition.template?.counters ?? [0, 0, 0, 0])]
      if (counters.length !== 4) throw new ScriptError('INVALID_STATE', 'Attachments have four counters')
      counters.forEach(value => integer(value, 0, 255))
      this.state.attachments[id] = { scriptId: binding.scriptId, flags: integer(binding.flags ?? definition.template?.flags ?? 0, 0, 0xffffffff), counters, data }
      this.revision++
    } finally { this.phase = 'idle' }
  }
  /** Replace only the registered dynamic partition. Fixed bootstrap attachments
   * remain exact. Existing mutable counters/data/removals survive normal births. */
  prepareAttachmentUniverse(rows: readonly ScriptAttachmentRegistration[], options: ScriptAttachmentUniverseOptions = {}): PreparedScriptTransaction {
    this.assertIdle()
    const previous = this.registeredAttachments, previousContents = JSON.stringify([...previous]), next = new Map<string, ScriptAttachmentRegistration['binding']>()
    if (!Array.isArray(rows) || rows.length > 65536) throw new ScriptError('INVALID_STATE', 'Invalid attachment registration set')
    validateJson(rows as unknown)
    const fixed = Object.keys(this.state.attachments).filter(id => !previous.has(id)), ids = new Set(fixed)
    for (const row of rows) {
      if (!record(row) || typeof row.id !== 'string' || !record(row.binding) || typeof row.binding.flags !== 'number' || Object.keys(row).sort().join(',') !== 'binding,id' ||
        Object.keys(row.binding).sort().join(',') !== 'counters,flags,scriptId') throw new ScriptError('INVALID_STATE', 'Invalid attachment registration')
      const id = key(row.id)
      if (ids.has(id) || typeof row.binding.scriptId !== 'string' || !Array.isArray(row.binding.counters) || row.binding.counters.length !== 4) throw new ScriptError('INVALID_STATE', 'Duplicate or invalid attachment registration')
      const binding = { scriptId: key(row.binding.scriptId), flags: integer(row.binding.flags, 0, 0xffffffff), counters: row.binding.counters.map(value => integer(value, 0, 255)) }
      if (previous.has(id) && JSON.stringify(previous.get(id)) !== JSON.stringify(binding)) throw new ScriptError('INVALID_STATE', 'Registered attachment source changed')
      next.set(id, binding); ids.add(id)
    }
    const nextContents = JSON.stringify([...next]), inactive = new Set((options.inactiveObjectIds ?? []).map(key))
    const activatedIds = options.activatedObjectIds ?? []
    if (!Array.isArray(activatedIds)) throw new ScriptError('INVALID_STATE', 'Invalid activated object identities')
    const activated = new Set(activatedIds.map(key)), activationOff = new Map<string, boolean>()
    if (activated.size !== activatedIds.length) throw new ScriptError('INVALID_STATE', 'Duplicate activated object identity')
    if ([...activated].some(id => inactive.has(id))) throw new ScriptError('INVALID_STATE', 'An object cannot be active and inactive')
    if (options.activationOff !== undefined) {
      if (!record(options.activationOff) || Reflect.ownKeys(options.activationOff).length !== activated.size) throw new ScriptError('INVALID_STATE', 'Invalid activation Off baselines')
      for (const id of Reflect.ownKeys(options.activationOff)) {
        const descriptor = Object.getOwnPropertyDescriptor(options.activationOff, id)!
        if (typeof id !== 'string' || !activated.has(id) || !own(descriptor, 'value') || typeof descriptor.value !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid activation Off baseline')
        activationOff.set(id, descriptor.value)
      }
    }
    const guard = (after: boolean) => {
      if (this.registeredAttachments !== (after ? next : previous) || JSON.stringify([...previous]) !== previousContents || JSON.stringify([...next]) !== nextContents) throw new ScriptError('STALE_TRANSACTION', 'Attachment registration was superseded')
    }
    return this.prepareExecution({ scriptId: 'engine:registration', line: 0 }, execution => {
      execution.attachmentIds = ids; execution.restoreObject = options.restoreObject; execution.inactiveObjectIds = inactive; execution.activatedObjectIds = activated; execution.activationOff = activationOff
      const attachments: Record<string, AttachmentState> = {}
      for (const id of fixed) attachments[id] = execution.candidate.attachments[id]
      for (const [id, binding] of next) {
        const definition = this.definition(binding.scriptId)
        attachments[id] = previous.has(id) ? execution.candidate.attachments[id] : { scriptId: binding.scriptId, flags: binding.flags,
          counters: [...binding.counters], data: structuredClone(definition.attachmentSchema?.defaults ?? {}) }
        if (!previous.has(id)) this.validateData(attachments[id].data, definition.attachmentSchema)
      }
      if (Object.hasOwn(options, 'restoreSnapshot')) execution.candidate = structuredClone(options.restoreSnapshot) as ScriptSnapshot
      else {
        if ([...previous.keys()].some(id => !next.has(id))) throw new ScriptError('INVALID_STATE', 'Removing registered attachments requires a checkpoint candidate')
        execution.candidate.attachments = attachments
      }
      this.validateSnapshot(execution.candidate, options.restoreObject, undefined, ids)
      let applied = false, finished = false
      execution.participants.push({
        apply: () => { if (applied || finished) throw new ScriptError('STALE_TRANSACTION', 'Attachment registration was already used'); guard(false); this.registeredAttachments = next; applied = true },
        preflightRollback: () => { if (applied) guard(true) },
        rollback: () => { if (applied) { guard(true); this.registeredAttachments = previous; applied = false }; finished = true },
      })
    })
  }
  private definition(id: string) {
    const definition = this.resolver.resolve(key(id), 'server')
    if (!definition) throw new ScriptError('SCRIPT_NOT_FOUND', `Script ${id} is unavailable`)
    validateDefinition(definition, 'server')
    if (definition.realm !== 'server') throw new ScriptError('WRONG_REALM', 'Server cannot execute a client script')
    const moduleId = id.split(':')[0]
    for (const [scope, schema] of [['shared', definition.sharedSchema], ['player', definition.playerSchema]] as const) {
      if (!schema) continue
      const schemaKey = `${scope}:${moduleId}`, previous = this.schemas.get(schemaKey)
      if (previous && (previous.version !== schema.version || JSON.stringify(previous.defaults) !== JSON.stringify(schema.defaults))) throw new ScriptError('INVALID_SCHEMA', 'Module scripts declare conflicting shared data schemas')
      this.schemas.set(schemaKey, schema)
    }
    return definition
  }
  private validateData(data: unknown, schema?: DataSchema, version?: number): asserts data is JsonObject {
    validateJson(data)
    if (!record(data) || (!schema && version !== undefined && version !== 1) || (schema && ((version !== undefined && schema.version !== version) || !schema.validate(data)))) throw new ScriptError('INVALID_SCHEMA', 'Script custom data does not match its schema')
    validateBoundData(data as JsonObject)
  }
  private data(store: Record<string, ScriptDataState>, id: string, schema?: DataSchema): JsonObject {
    if (!own(store, id)) store[id] = { version: schema?.version ?? 1, value: structuredClone(schema?.defaults ?? {}) }
    this.validateData(store[id].value, schema, store[id].version)
    return store[id].value
  }
  private reference(get: () => number, set: (value: number) => void): NumberReference {
    return { kind: 'number-reference', get value() { return get() }, set value(value: number) { set(value) } }
  }
  private stateNamespace(state: NamespaceState, moduleId: string, symbols: ScriptSymbols, scope: 'shared' | 'player'): StateNamespace {
    const reference = (flag: boolean, id: number): NumberReference => {
      slot(id, 65535); const values = flag ? state.flags : state.variables
      const stateId = `${moduleId}:${id}`
      return this.reference(() => values[stateId] ?? 0, value => { values[stateId] = flag ? integer(value, 0, 1) : int32(value) })
    }
    const aliases = (flag: boolean, names: Readonly<Record<string, number>> = {}): Record<string, number> => {
      const result: Record<string, number> = {}
      for (const [name, id] of Object.entries(names)) {
        key(name); slot(id, 65535)
        const cell = reference(flag, id)
        Object.defineProperty(result, name, { enumerable: true, get: () => cell.value, set: (value: number) => { cell.value = value } })
      }
      return Object.preventExtensions(result)
    }
    return { data: this.data(state.data, moduleId, this.schemas.get(`${scope}:${moduleId}`)),
      variable: id => reference(false, id), flag: id => reference(true, id),
      variables: aliases(false, symbols.variables), flags: aliases(true, symbols.flags) }
  }
  private object(id?: string | null, draft?: ScriptTransactionDraft, restoreObject?: (id: string) => ScriptObject | null): ScriptObject | null {
    if (id === undefined || id === null) return null
    const object = restoreObject ? restoreObject(key(id)) : this.host.getObject(key(id), draft)
    if (!object || object.id !== id) throw new ScriptError('OBJECT_NOT_FOUND', `Script target ${id} is unavailable`)
    const copy = { ...object, ...(object.location ? { location: Object.freeze([...object.location]) as readonly [number, number] } : {}) }
    return Object.freeze(copy)
  }
  private invocation(raw: unknown, draft?: ScriptTransactionDraft, restoreObject?: (id: string) => ScriptObject | null): ScriptInvocation {
    if (!record(raw) || typeof raw.scriptId !== 'string' ||
      Object.keys(raw).some(name => !['scriptId', 'entryLine', 'attachmentId', 'attachmentPoint', 'triggererId', 'attacheeId', 'extraId', 'playerId'].includes(name)) ||
      [raw.triggererId, raw.attacheeId, raw.extraId, raw.playerId].some(value => value !== undefined && value !== null && typeof value !== 'string') ||
      (raw.attachmentId !== undefined && typeof raw.attachmentId !== 'string')) throw new ScriptError('INVALID_INVOCATION', 'Expected a script invocation')
    const invocation = raw as unknown as ScriptInvocation
    this.definition(invocation.scriptId); integer(invocation.entryLine ?? 0, 0, 1000000)
    if (invocation.attachmentId !== undefined) key(invocation.attachmentId)
    if (invocation.attachmentPoint !== undefined) integer(invocation.attachmentPoint, 0, 35)
    for (const id of [invocation.triggererId, invocation.attacheeId, invocation.extraId, invocation.playerId]) this.object(id, draft, restoreObject)
    return Object.fromEntries(Object.entries(invocation).filter(([, value]) => value !== undefined)) as unknown as ScriptInvocation
  }
  prepare(invocation: ScriptInvocation): PreparedScriptTransaction {
    return this.prepareSequence([invocation])
  }
  private prepareExecution(source: SourceLocation, prepare: (execution: Execution, draft: ScriptTransactionDraft) => boolean | void): PreparedScriptTransaction {
    this.assertIdle()
    const expectedRevision = this.revision, previous = this.state
    this.phase = 'preparing'
    const execution: Execution = { candidate: this.snapshot(), effects: [], teleports: [], dialogues: [], participants: [], steps: 0, depth: 0, source: { ...source } }
    const capability = this.createDraft(execution)
    try {
      const runDefault = prepare(execution, capability.draft)
      capability.assertHealthy()
      if (runDefault !== undefined && typeof runDefault !== 'boolean') throw new ScriptError('INVALID_FLOW', 'Script preparation must complete synchronously with a boolean or no result')
      return this.transaction(execution, runDefault ?? false, capability, expectedRevision, previous)
    } catch (error) { discardParticipants(execution.participants); throw this.diagnostic(error, execution.source) }
    finally { capability.revoke(); this.phase = 'idle' }
  }
  /** Dialogue effects and negative SCR continuations share one candidate. A
   * thrown draft operation poisons it even if a driver accidentally catches the
   * error. Capabilities cannot be retained and used by a later turn or promise. */
  prepareDraft(prepare: (draft: ScriptTransactionDraft) => boolean | void,
    source: SourceLocation = { scriptId: 'engine:draft', line: 0 }): PreparedScriptTransaction {
    return this.prepareExecution(source, (_execution, draft) => {
      if (typeof prepare !== 'function') throw new ScriptError('INVALID_INVOCATION', 'Expected a synchronous draft preparation')
      key(source.scriptId); integer(source.line, 0, 2147483647)
      return prepare(draft)
    })
  }
  private createDraft(execution: Execution): { draft: ScriptTransactionDraft; assertHealthy(): void; revoke(): void } {
    let active = true, fault: unknown, failed = false
    const operation = <T>(action: () => T): T => {
      if (!active) throw new ScriptError('EXPIRED_DRAFT', 'Script draft is no longer active')
      if (failed) throw fault
      try {
        if (++execution.steps > this.maxSteps) throw new ScriptError('SCRIPT_BUDGET', 'Script instruction budget exceeded')
        return action()
      } catch (error) { failed = true; fault = this.diagnostic(error, execution.source); throw fault }
    }
    const attachment = (reference: ScriptAttachmentReference): AttachmentState => {
      if (!record(reference) || typeof reference.id !== 'string' || typeof reference.scriptId !== 'string') throw new ScriptError('INVALID_ATTACHMENT', 'Expected a live attachment identity and script')
      const binding = execution.candidate.attachments[key(reference.id)]
      if (!binding?.scriptId || binding.scriptId !== key(reference.scriptId)) throw new ScriptError('INVALID_ATTACHMENT', 'Script binding changed or is missing')
      return binding
    }
    const enlisted = new Set<PreparedScriptParticipant>()
    const draft: ScriptTransactionDraft = Object.freeze({
      guard: <T>(prepare: () => T): T => operation(() => {
        if (typeof prepare !== 'function') throw new ScriptError('INVALID_INVOCATION', 'Expected synchronous host preparation')
        const value = prepare()
        if (value !== null && (typeof value === 'object' || typeof value === 'function') &&
            typeof (value as { then?: unknown }).then === 'function') {
          // The transaction rejects synchronously. Consume a later rejection
          // too, so invalid async host code cannot become an unhandled error.
          void Promise.resolve(value as unknown).catch(() => {})
          throw new ScriptError('INVALID_INVOCATION', 'Host preparation cannot return a promise')
        }
        return value
      }),
      gameClockMs: (): number => operation(() => execution.candidate.clockMs),
      enqueueHostEvent: (event: ScriptHostEvent, delayGameMs: number): string => operation(() => {
        integer(delayGameMs); const value = this.hostEvent(event, draft, execution.restoreObject, execution)
        const { id, dueMs } = this.nextScheduled(execution.candidate, delayGameMs)
        execution.candidate.scheduled.push({ id, dueMs, event: value }); return id
      }),
      cancelHostEvents: (kind: ScriptHostEventKind, holderId: string): number => operation(() => {
        if (kind !== 'original-stock-refresh') throw new ScriptError('INVALID_TIMER', 'Unknown host event kind')
        key(holderId)
        const before = execution.candidate.scheduled.length
        execution.candidate.scheduled = execution.candidate.scheduled.filter(call => !(call.event !== undefined && call.event.kind === kind && call.event.holderId === holderId))
        return before - execution.candidate.scheduled.length
      }),
      attachmentBinding: (id: string): Readonly<ScriptAttachmentReference> | null => operation(() => {
        const identity = key(id), binding = execution.candidate.attachments[identity]
        return binding?.scriptId ? Object.freeze({ id: identity, scriptId: binding.scriptId }) : null
      }),
      objectIsOff: (id: string): boolean => operation(() => {
        const identity = key(id)
        if (!this.object(identity, draft)) throw new ScriptError('INVALID_OBJECT', `Unknown object: ${identity}`)
        return own(execution.candidate.off, identity) ? execution.candidate.off[identity] : this.host.isOff(identity)
      }),
      attachmentFlag: (reference: ScriptAttachmentReference, index: number): 0 | 1 => operation(() => {
        slot(index, 31); return ((attachment(reference).flags >>> index) & 1) as 0 | 1
      }),
      setAttachmentFlag: (reference: ScriptAttachmentReference, index: number, value: 0 | 1): void => operation(() => {
        slot(index, 31); integer(value, 0, 1)
        const binding = attachment(reference)
        binding.flags = ((binding.flags & ~(1 << index)) | (value << index)) >>> 0
      }),
      random: (min: number, max: number): number => operation(() => this.random(execution.candidate, min, max)),
      randomProfile: () => operation(() => this.randomProfile),
      seedOriginalRandom: (seed: number): void => operation(() => {
        if (this.randomProfile !== 'original-lcg15-v1') throw new ScriptError('INVALID_STATE', 'Native seed writes require the original random profile')
        execution.candidate.rng = integer(seed, 0, 0xffffffff)
      }),
      invoke: (invocation: ScriptInvocation): boolean => operation(() => this.execute(this.invocation(invocation, draft), execution)),
      enlist: (participant: PreparedScriptParticipant): void => operation(() => {
        if (enlisted.has(participant)) throw new ScriptError('INVALID_EFFECT', 'Host participant is already enlisted')
        if (execution.participants.length >= 16) throw new ScriptError('SCRIPT_BUDGET', 'Too many host participants')
        enlisted.add(participant)
        execution.participants.push(captureParticipant(participant))
      }),
    })
    execution.draft = draft; execution.operation = operation
    return { draft, assertHealthy() { if (failed) throw fault }, revoke() { active = false } }
  }
  /** Ordered hooks share a candidate and one transaction. A veto stops later
   * hooks; a fault discards every pending effect, including earlier hooks. */
  prepareSequence(invocations: readonly ScriptInvocation[]): PreparedScriptTransaction {
    this.assertIdle()
    if (!Array.isArray(invocations) || invocations.length < 1 || invocations.length > 16) throw new ScriptError('INVALID_INVOCATION', 'Expected 1–16 ordered script invocations')
    const first = invocations[0]
    if (!record(first) || typeof first.scriptId !== 'string') throw new ScriptError('INVALID_INVOCATION', 'Expected a script invocation')
    return this.prepareExecution({ scriptId: first.scriptId, line: typeof first.entryLine === 'number' ? first.entryLine : 0 }, execution => {
      let runDefault = true
      for (const [index, raw] of invocations.entries()) {
        let invocation = this.invocation(raw, execution.draft)
        if (index > 0 && invocation.attachmentId) {
          const binding = execution.candidate.attachments[invocation.attachmentId]
          if (!binding?.scriptId) continue
          invocation = { ...invocation, scriptId: binding.scriptId }
        }
        if (!this.execute(invocation, execution)) { runDefault = false; break }
      }
      return runDefault
    })
  }
  private diagnostic(error: unknown, source: SourceLocation): ScriptError {
    return error instanceof ScriptError && error.source ? error : new ScriptError(error instanceof ScriptError ? error.code : 'SCRIPT_FAILED', error instanceof Error ? error.message : String(error), { ...source })
  }
  private random(candidate: ScriptSnapshot, min: number, max: number): number {
    if (this.randomProfile === 'original-lcg15-v1') { const result = originalRandomBetween(candidate.rng, min, max); candidate.rng = result.seed; return result.value }
    integer(min, -2147483648, 2147483647); integer(max, min, 2147483647)
    let value = candidate.rng; value ^= value << 13; value ^= value >>> 17; value ^= value << 5; candidate.rng = value >>> 0
    return min + Math.floor((candidate.rng / 0x100000000) * (max - min + 1))
  }
  private hostEvent(raw: unknown, draft?: ScriptTransactionDraft, restoreObject?: (id: string) => ScriptObject | null, enqueueExecution?: Execution): { kind: 'original-stock-refresh'; nativeType: 22; holderId: string | null } {
    validateJson(raw)
    if (!record(raw) || Reflect.ownKeys(raw).length !== 3 || !['kind', 'nativeType', 'holderId'].every(name => own(raw, name)) ||
      raw.kind !== 'original-stock-refresh' || raw.nativeType !== 22 || raw.holderId !== null && typeof raw.holderId !== 'string') throw new ScriptError('INVALID_TIMER', 'Invalid typed host event')
    // At enqueue a lifecycle tombstone becomes null before ordinary lookup,
    // which may already hide the destroyed holder.
    const holderId = enqueueExecution && this.scheduledTargetDestroyed(raw.holderId as string | null, enqueueExecution) ? null : raw.holderId as string | null
    const holder = holderId === null ? null : this.object(holderId, draft, restoreObject)
    if (holder && holder.type !== 'Npc' && holder.type !== 'Container') throw new ScriptError('INVALID_TIMER', 'Stock refresh target must be an NPC or Container')
    return { kind: 'original-stock-refresh', nativeType: 22, holderId }
  }
  private nextScheduled(candidate: ScriptSnapshot, delayGameMs: number): { id: string; dueMs: number } {
    if (candidate.scheduled.length >= 4096) throw new ScriptError('SCRIPT_BUDGET', 'Too many scheduled calls')
    integer(delayGameMs); integer(candidate.nextCall, 1, Number.MAX_SAFE_INTEGER - 1)
    const dueMs = integer(candidate.clockMs + delayGameMs), id = `call:${candidate.nextCall++}`
    return { id, dueMs }
  }
  /** Original Script time-events retain triggerer/attachee identities only.
   * A tombstone present at enqueue becomes null; a retained identity destroyed
   * later suppresses that due callback. Immediate object views stay valid. */
  private scheduledTargetDestroyed(id: string | null | undefined, execution: Execution): boolean {
    if (id === undefined || id === null || !this.host.items) return false
    return execution.operation!(() => {
      if (typeof this.host.items!.isDestroyed !== 'function') throw new ScriptError('UNSUPPORTED_OPERATION', 'Scheduled object destruction state is unavailable')
      const destroyed = this.host.items!.isDestroyed(key(id), execution.draft)
      if (typeof destroyed !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid scheduled object destruction state')
      return destroyed
    })
  }
  private execute(invocation: ScriptInvocation, execution: Execution): boolean {
    if (++execution.depth > this.maxCallDepth) throw new ScriptError('SCRIPT_BUDGET', 'Script call depth exceeded')
    const definition = this.definition(invocation.scriptId), candidate = execution.candidate
    const moduleId = definition.id.split(':')[0]
    const attachment = invocation.attachmentId ? candidate.attachments[invocation.attachmentId] : undefined
    if (invocation.attachmentId && (!attachment || attachment.scriptId !== definition.id)) throw new ScriptError('INVALID_ATTACHMENT', 'Script binding changed or is missing')
    // Direct calls have independent template state and scratch slots. Attached
    // invocations borrow the persistent attachment's header and custom data.
    const binding: AttachmentState = attachment ?? { scriptId: definition.id, flags: definition.template?.flags ?? 0, counters: [...(definition.template?.counters ?? [0, 0, 0, 0])], data: structuredClone(definition.attachmentSchema?.defaults ?? {}) }
    let replacement: string | undefined
    const finish = (runDefault: boolean, applyAutoRemoval = true): boolean => {
      if (applyAutoRemoval && ((definition.scriptFlags ?? 0) & 4) !== 0) binding.scriptId = ''
      if (replacement !== undefined) binding.scriptId = replacement
      return runDefault
    }
    const numbers = Array.from({ length: 10 }, () => 0), objects: (ScriptObject | null)[] = Array.from({ length: 10 }, () => null)
    const numberRefs = numbers.map((_, i) => this.reference(() => numbers[i], value => { numbers[i] = int32(value) }))
    const objectRefs: ObjectReference[] = objects.map((_, i) => ({ kind: 'object-reference', get value() { return objects[i] }, set value(value: ScriptObject | null) { objects[i] = value } }))
    const source: SourceLocation = { scriptId: definition.id, line: invocation.entryLine ?? 0 }
    const currentTargets = (): InvocationTargets => ({ triggererId: invocation.triggererId, attacheeId: invocation.attacheeId, extraId: invocation.extraId, playerId: invocation.playerId })
    const playerState = (id?: string | null): StateNamespace => {
      if (!id) throw new ScriptError('PLAYER_REQUIRED', 'Script requires an explicit player object')
      if (this.object(id, execution.draft)?.type !== 'Pc') throw new ScriptError('PLAYER_REQUIRED', 'PC variables require a PC object')
      if (!own(candidate.players, id)) candidate.players[id] = namespace()
      return this.stateNamespace(candidate.players[id], moduleId, this.playerSymbols, 'player')
    }
    const select = (selector: number, localIndex = 0): ObjectSelection => {
      slot(selector, 23)
      let values: readonly ScriptObject[]
      if (selector === 0) values = context.triggerer ? [context.triggerer] : []
      else if (selector === 1) values = context.attachee ? [context.attachee] : []
      else if (selector === 11) values = objects[slot(localIndex, 9)] ? [objects[localIndex]!] : []
      else if (selector === 12) values = context.extra ? [context.extra] : []
      else if (selector === 21) values = context.playerObject ? [context.playerObject] : []
      else {
        if (!this.host.select) throw new ScriptError('UNSUPPORTED_SELECTOR', `Object selector ${selector} is unavailable`)
        values = this.host.select(selector, invocation).map(object => this.object(object.id, execution.draft)!)
      }
      return Object.freeze({ kind: 'selection', selector, objects: Object.freeze([...values]), any: [3, 5, 7, 9, 14, 16, 18, 20, 23].includes(selector) })
    }
    const number = (value: ScriptOperand | undefined): number => {
      if (typeof value === 'number') return int32(value)
      if (value && typeof value === 'object' && 'kind' in value && value.kind === 'number-reference') return int32(value.value)
      throw new ScriptError('INVALID_OPERAND', 'Expected a numeric operand')
    }
    const singleObject = (value: ScriptOperand | undefined): ScriptObject | null => {
      if (value === null) return null
      if (value && typeof value === 'object') {
        if ('id' in value) return this.object(value.id, execution.draft)
        if ('kind' in value && value.kind === 'object-reference') return value.value && this.object(value.value.id, execution.draft)
        if ('kind' in value && value.kind === 'selection') {
          if (value.objects.length > 1) throw new ScriptError('INVALID_OPERAND', 'Expected one object, not a quantified set')
          return value.objects[0] ? this.object(value.objects[0].id, execution.draft) : null
        }
      }
      throw new ScriptError('INVALID_OPERAND', 'Expected an object operand')
    }
    const objectSet = (value: ScriptOperand | undefined): readonly ScriptObject[] => value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value.objects : [singleObject(value)].filter((object): object is ScriptObject => object !== null)
    const requireObject = (value: ScriptOperand | undefined): ScriptObject => { const object = singleObject(value); if (!object) throw new ScriptError('OBJECT_REQUIRED', 'Expected a present object'); return object }
    const write = (target: ScriptOperand | undefined, value: number): void => {
      if (!target || typeof target !== 'object' || !('kind' in target) || target.kind !== 'number-reference') throw new ScriptError('INVALID_OPERAND', 'Numeric destination is not writable')
      target.value = value
    }
    const targets = (overrides?: InvocationTargets): InvocationTargets => ({ ...currentTargets(), ...overrides })
    const teleport = (target: ScriptObject, mapId: string | number, location: readonly [number, number], coordinates: ScriptTravelWrite['coordinates']): void => {
      if (!this.host.prepareTeleports) throw new ScriptError('UNSUPPORTED_OPERATION', 'World travel is unavailable')
      // Original teleport_do keeps the first pending local-PC request. The host
      // supports that actor capability and validates the full candidate at commit.
      if (execution.teleports.length) return
      const resolved = requireObject(target)
      if ((typeof mapId !== 'string' && !Number.isSafeInteger(mapId)) || !Array.isArray(location) || location.length !== 2 ||
        !location.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff)) throw new ScriptError('INVALID_OPERAND', 'Invalid teleport destination')
      execution.teleports.push({ targetId: resolved.id, mapId, location: [...location] as [number, number], coordinates })
    }
    const off = (object: ScriptObject): boolean => own(candidate.off, object.id) ? candidate.off[object.id] : this.host.isOff(object.id)
    const toggleOff = (object: ScriptObject, value?: boolean): void => {
      const resolved = requireObject(object)
      if (value !== undefined && typeof value !== 'boolean') throw new ScriptError('INVALID_OPERAND', 'Off state must be boolean')
      const next = value ?? !off(resolved)
      // Capability checks apply to the requested target even for equal-valued
      // writes. Preparing is side-effect free; the real transaction applies the
      // eventual changed writes only after the entire script succeeds.
      const probe = captureParticipant(this.host.prepareObjectWrites([{ targetId: resolved.id, off: next }]))
      probe.discard?.()
      if (!this.baselineOff.has(resolved.id)) this.baselineOff.set(resolved.id, this.host.isOff(resolved.id))
      candidate.off[resolved.id] = next
    }
    const schedule = (scriptId: string, delaySeconds: number, entryLine = 0, overrides?: InvocationTargets, attachmentPoint = invocation.attachmentPoint): string => {
      if (!Number.isFinite(delaySeconds) || delaySeconds < 0 || delaySeconds > 315360000) throw new ScriptError('INVALID_TIMER', 'Invalid script delay')
      execution.source = { ...source }
      const scheduledTargets = targets(overrides)
      if (this.scheduledTargetDestroyed(scheduledTargets.triggererId, execution)) scheduledTargets.triggererId = null
      if (this.scheduledTargetDestroyed(scheduledTargets.attacheeId, execution)) scheduledTargets.attacheeId = null
      const call = this.invocation({ scriptId, entryLine, attachmentPoint, ...scheduledTargets }, execution.draft)
      const { id, dueMs } = this.nextScheduled(candidate, Math.round(delaySeconds * 1000))
      candidate.scheduled.push({ id, dueMs, invocation: call }); return id
    }
    const lifecycleInvocation = Object.freeze({ ...invocation })
    const lifecycle = <T>(action: () => T): T => {
      const callerSource = { ...source }; execution.source = callerSource
      return execution.operation!(() => {
        try { return action() } finally { execution.source = callerSource }
      })
    }
    const destroy = (value: ScriptOperand | undefined): void => lifecycle(() => {
      const target = singleObject(value)
      if (!target) return
      if (!this.host.items || typeof this.host.items.destroy !== 'function') throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction is unavailable')
      if (this.host.items.destroy(target.id, execution.draft!, lifecycleInvocation) !== undefined) throw new ScriptError('INVALID_EFFECT', 'Object destruction must finish synchronously without a result')
    })
    const destroyNamed = (name: ScriptOperand | undefined, value: ScriptOperand | undefined, strictName = false): void => lifecycle(() => {
      const nameId = strictName ? integer(name as number, -2147483648, 2147483647) : number(name), owner = singleObject(value)
      if (!owner) return
      if (!this.host.items || typeof this.host.items.destroyNamed !== 'function') throw new ScriptError('UNSUPPORTED_OPERATION', 'Named item destruction is unavailable')
      if (this.host.items.destroyNamed(nameId, owner.id, execution.draft!, lifecycleInvocation) !== undefined) throw new ScriptError('INVALID_EFFECT', 'Named item destruction must finish synchronously without a result')
    })
    const goldAmount = (value: ScriptOperand | undefined): number => lifecycle(() => {
      const target = requireObject(value)
      if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
      return integer(this.host.currency.amount(target.id, execution.draft), 0, 2147483647)
    })
    const adjustGold = (value: ScriptOperand | undefined, delta: number): void => lifecycle(() => {
      integer(delta, -2147483648, 2147483647)
      const target = singleObject(value)
      if (!target || delta === 0) return
      if (delta === -2147483648) throw new ScriptError('ARITHMETIC_OVERFLOW', 'Gold debit exceeds the signed 32-bit range')
      if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
      if (this.host.currency.adjust(target.id, delta, execution.draft!, lifecycleInvocation) !== undefined) throw new ScriptError('INVALID_EFFECT', 'Gold adjustment must finish synchronously without a result')
    })
    const campaign = () => {
      if (!this.host.campaign) throw new ScriptError('UNSUPPORTED_OPERATION', 'Source campaign services are unavailable')
      return this.host.campaign
    }
    const campaignPlayer = (value: ScriptOperand | undefined): string => {
      const target = requireObject(value)
      if (target.type !== 'Pc') throw new ScriptError('PLAYER_REQUIRED', 'Campaign character state requires a registered PC')
      return target.id
    }
    const campaignResult = <T>(result: T): T => {
      if (result !== null && (typeof result === 'object' || typeof result === 'function') && typeof Reflect.get(result, 'then') === 'function') {
        void Promise.resolve(result).catch(() => {})
        throw new ScriptError('INVALID_EFFECT', 'Campaign services must finish synchronously')
      }
      return result
    }
    const campaignWrite = (result: unknown): void => {
      if (campaignResult(result) !== undefined) throw new ScriptError('INVALID_EFFECT', 'Campaign mutations must return no result')
    }
    const campaignBoolean = (result: unknown): boolean => {
      const value = campaignResult(result)
      if (typeof value !== 'boolean') throw new ScriptError('INVALID_STATE', 'Campaign knowledge must be an explicit boolean')
      return value
    }
    const game: ServerGameApi = {
      actions: {} as ServerGameApi['actions'], conditions: {} as ServerGameApi['conditions'],
      destroy, destroyItemNamed: (name, owner) => destroyNamed(name, owner, true),
      goldAmount,
      hasGold: (target, amount) => lifecycle(() => { integer(amount, -2147483648, 2147483647); return target !== null && goldAmount(target) >= amount }),
      adjustGold,
      transferGold: (from, to, amount) => lifecycle(() => {
        integer(amount, 0, 2147483647)
        const payer = requireObject(from), recipient = requireObject(to)
        if (amount === 0) return
        if (!this.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
        if (this.host.currency.transfer(payer.id, recipient.id, amount, execution.draft!, lifecycleInvocation) !== undefined) throw new ScriptError('INVALID_EFFECT', 'Gold transfer must finish synchronously without a result')
      }),
      storyState: () => lifecycle(() => integer(campaignResult(campaign().storyState(execution.draft)), 0, 2147483647)),
      advanceStory: value => lifecycle(() => {
        integer(value, -2147483648, 2147483647)
        campaignWrite(campaign().advanceStory(value, execution.draft!))
      }),
      questState: (player, questId) => lifecycle(() => {
        integer(questId, 0, 2147483647)
        const id = player === null ? null : campaignPlayer(player)
        return integer(campaignResult(campaign().questState(id, questId, execution.draft)), 0, 6)
      }),
      advanceQuest: (player, questId, state) => lifecycle(() => {
        integer(questId, 0, 2147483647); integer(state, 0, 6)
        campaignWrite(campaign().advanceQuest(campaignPlayer(player), questId, state, execution.draft!))
      }),
      knowsRumor: (player, rumorId) => lifecycle(() => {
        integer(rumorId, 0, 2147483647)
        return campaignBoolean(campaign().knowsRumor(campaignPlayer(player), rumorId, execution.draft))
      }),
      learnRumor: (player, rumorId) => lifecycle(() => {
        integer(rumorId, 0, 2147483647)
        campaignWrite(campaign().learnRumor(campaignPlayer(player), rumorId, execution.draft!))
      }),
      areaKnown: (player, areaId) => lifecycle(() => {
        integer(areaId, 0, 2147483647)
        return campaignBoolean(campaign().areaKnown(campaignPlayer(player), areaId, execution.draft))
      }),
      revealArea: (player, areaId) => lifecycle(() => {
        integer(areaId, 0, 2147483647)
        campaignWrite(campaign().revealArea(campaignPlayer(player), areaId, execution.draft!))
      }),
      skillTraining: (player, skillId) => lifecycle(() => {
        integer(skillId, 0, 11)
        return integer(campaignResult(campaign().skillTraining(campaignPlayer(player), skillId, execution.draft)), 0, 3)
      }),
      train: (player, skillId, tier) => lifecycle(() => {
        integer(skillId, 0, 11); integer(tier, 0, 3)
        campaignWrite(campaign().train(campaignPlayer(player), skillId, tier, execution.draft!))
      }),
      isDestroyed: target => lifecycle(() => {
        const resolved = singleObject(target)
        if (!resolved) return false
        if (!this.host.items || typeof this.host.items.isDestroyed !== 'function') throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction state is unavailable')
        const destroyed = this.host.items.isDestroyed(resolved.id, execution.draft)
        if (typeof destroyed !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid object destruction state')
        return destroyed
      }),
      toggleOff, isOff: object => off(requireObject(object)),
      teleport: (target, mapId, location) => teleport(target, mapId, location, 'runtime'),
      isNamed: (object, nameId) => { if (!this.host.isNamed) throw new ScriptError('UNSUPPORTED_OPERATION', 'Object names are unavailable'); return this.host.isNamed(requireObject(object).id, integer(nameId)) },
      leaderId: object => {
        const target = requireObject(object)
        if (target.type !== 'Npc') return null
        if (!this.host.party) throw new ScriptError('UNSUPPORTED_OPERATION', 'Party membership is unavailable')
        const leaderId = this.host.party.leaderId(target.id)
        const leader = leaderId === null ? null : this.object(leaderId, execution.draft)
        if (leaderId !== null && leader?.type !== 'Pc' && leader?.type !== 'Npc') throw new ScriptError('INVALID_STATE', 'NPC leader is not a registered critter')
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
        if (!npc || npc.type !== 'Npc') throw new ScriptError('UNSUPPORTED_OPERATION', 'This dialogue requires an NPC speaker')
        if (!this.host.prepareDialogues) throw new ScriptError('UNSUPPORTED_OPERATION', 'Original dialogue is unavailable')
        if (execution.dialogues.length) throw new ScriptError('INVALID_EFFECT', 'Only one conversation may be opened per transaction')
        execution.dialogues.push({ dialogueId: definition.id, entryLine: integer(entryLine, 0, 2147483647),
          npcId: npc.id, playerId: player.id, source: { ...source },
          ...(invocation.attachmentId === undefined ? {} : { attachmentId: invocation.attachmentId }),
          ...(invocation.attachmentPoint === undefined ? {} : { attachmentPoint: invocation.attachmentPoint }) })
      },
      select, call: (scriptId, entryLine = 0, overrides) => { this.execute(this.invocation({ scriptId, entryLine, attachmentPoint: invocation.attachmentPoint, ...targets(overrides) }, execution.draft), execution) },
      schedule, cancelScheduled: id => {
        // Executable scripts can cancel SCR callbacks only. The shared call:N
        // sequence must not grant access to trusted native events by guessing
        // an adjacent ID.
        candidate.scheduled = candidate.scheduled.filter(call => !(call.invocation !== undefined && call.id === id))
      },
      random: (min, max) => this.random(candidate, min, max),
    }
    const attachmentContext: AttachmentContext = {
      id: invocation.attachmentId ?? '', data: binding.data,
      flag: id => { slot(id, 31); return this.reference(() => (binding.flags >>> id) & 1, value => { integer(value, 0, 1); binding.flags = ((binding.flags & ~(1 << id)) | (value << id)) >>> 0 }) },
      counter: id => { slot(id, 3); return this.reference(() => binding.counters[id], value => { binding.counters[id] = int32(value) & 0xff }) },
      remove: () => { replacement = '' }, replace: id => { this.definition(id); replacement = id },
    }
    const context: ServerScriptContext = {
      realm: 'server', source,
      shared: this.stateNamespace(candidate.shared, moduleId, this.symbols, 'shared'),
      get player() { return playerState(invocation.playerId) },
      attachment: attachmentContext, data: this.data(candidate.data, definition.id, definition.dataSchema),
      triggerer: this.object(invocation.triggererId, execution.draft), attachee: this.object(invocation.attacheeId, execution.draft), extra: this.object(invocation.extraId, execution.draft), playerObject: this.object(invocation.playerId, execution.draft),
      locals: { numbers: numberRefs, objects: objectRefs }, localNumber: index => numberRefs[slot(index, 9)], localObject: index => objectRefs[slot(index, 9)],
      playerState: selector => { const values = select(selector); if (values.objects.length !== 1) throw new ScriptError('PLAYER_REQUIRED', 'PC state requires exactly one selected object'); return playerState(values.objects[0].id) },
      number: value => number(value), object: value => singleObject(value), game,
      ui: { message: (text, targetId = invocation.playerId ?? undefined) => {
        validateMessage(text, targetId)
        if (execution.effects.length >= 1000) throw new ScriptError('INVALID_EFFECT', 'Too many script messages')
        if (targetId !== undefined) this.object(targetId, execution.draft)
        execution.effects.push({ effect: { type: 'message', text, ...(targetId ? { targetId } : {}) }, recipientId: invocation.playerId })
      } },
      at: (line, operation, opcode) => { integer(line, 0, 1000000); if (opcode !== undefined) integer(opcode); source.line = line; source.operation = operation; source.opcode = opcode; execution.source = { ...source } },
    }
    const unsupported = (name: string): never => { context.at(source.line, name, source.opcode); throw new ScriptError('UNSUPPORTED_OPERATION', `Script operation ${name} is not implemented`, { ...source }) }
    const actions = game.actions as Record<ActionName, (...args: ScriptOperand[]) => void>
    for (const name of actionNames) actions[name] = (...args) => {
      context.at(source.line, name, actionNames.indexOf(name))
      switch (name) {
        case 'doNothing': return
        case 'destroy': return destroy(args[0])
        case 'destroyItemNamed': return destroyNamed(args[0], args[1])
        case 'adjustGold': return lifecycle(() => adjustGold(args[0], number(args[1])))
        // Primary00447220:42 writes the shared445090 getter to operand0;
        //43 passes numeric operand0 to the monotonic4450A0 setter. Other
        //campaign opcode layouts remain unsupported until separately proved.
        case 'getStoryState': return lifecycle(() => write(args[0], game.storyState()))
        case 'setStoryState': return lifecycle(() => game.advanceStory(number(args[0])))
        case 'dialog': return game.startDialogue(number(args[0]))
        case 'removeThisScript': return attachmentContext.remove()
        case 'changeThisScriptToScript': return attachmentContext.replace(`${moduleId}:${number(args[0])}`)
        case 'setLocalFlag': attachmentContext.flag(number(args[0])).value = 1; return
        case 'clearLocalFlag': attachmentContext.flag(number(args[0])).value = 0; return
        case 'setGlobalFlag': context.shared.flag(number(args[0])).value = 1; return
        case 'clearGlobalFlag': context.shared.flag(number(args[0])).value = 0; return
        case 'assignNum': write(args[0], number(args[1])); return
        case 'add': write(args[0], (number(args[1]) + number(args[2])) | 0); return
        case 'subtract': write(args[0], (number(args[1]) - number(args[2])) | 0); return
        case 'multiply': write(args[0], Math.imul(number(args[1]), number(args[2]))); return
        case 'divide': {
          const dividend = number(args[1]), divisor = number(args[2])
          // Original 004474F6 skips the destination write for a zero divisor;
          // 00447500/00447501 use CDQ + IDIV, not CE's mistaken addition.
          if (divisor === 0) return
          if (dividend === -2147483648 && divisor === -1) throw new ScriptError('ARITHMETIC_OVERFLOW', 'Signed division exceeds the 32-bit integer range')
          write(args[0], Math.trunc(dividend / divisor)); return
        }
        case 'assignObj': {
          const ref = args[0]
          if (!ref || typeof ref !== 'object' || !('kind' in ref) || ref.kind !== 'object-reference') throw new ScriptError('INVALID_OPERAND', 'Object destination is not writable')
          ref.value = singleObject(args[1]); return
        }
        case 'toggleState': for (const object of objectSet(args[0])) toggleOff(object); return
        case 'teleport': for (const object of objectSet(args[0])) teleport(object, number(args[1]), [number(args[2]), number(args[3])], 'original'); return
        case 'random': write(args[2], game.random(number(args[0]), number(args[1]))); return
        case 'callScript': {
          for (const triggerer of objectSet(args[2])) for (const attachee of objectSet(args[3])) game.call(`${moduleId}:${number(args[0])}`, number(args[1]), { triggererId: triggerer.id, attacheeId: attachee.id, extraId: null })
          return
        }
        // Original timeevent callbacks use SAP_USE and no extra object, even
        // when queued from a Heartbeat. Authored schedule() retains its caller.
        case 'callScriptIn': schedule(`${moduleId}:${number(args[0])}`, number(args[4]) * 8, number(args[1]), { triggererId: singleObject(args[2])?.id ?? null, attacheeId: singleObject(args[3])?.id ?? null, extraId: null }, 1); return
        default: return unsupported(name)
      }
    }
    const conditions = game.conditions as Record<ConditionName, (...args: ScriptOperand[]) => boolean>
    for (const name of conditionNames) conditions[name] = (...args) => {
      context.at(source.line, name, conditionNames.indexOf(name))
      switch (name) {
        case 'true': return true
        case 'eq': return number(args[0]) === number(args[1])
        case 'le': return number(args[0]) <= number(args[1])
        case 'localFlag': return attachmentContext.flag(number(args[0])).value === 1
        case 'globalFlag': return context.shared.flag(number(args[0])).value === 1
        case 'objFollowingPc': {
          const npc = singleObject(args[0]), leader = singleObject(args[1])
          // The executable compares the two handles directly, including null.
          return (npc ? game.leaderId(npc) : null) === (leader?.id ?? null)
        }
        case 'objIsSwitchedOff':
        case 'objIsNamed':
        case 'hasGold':
        case 'objJilted': {
          const set = objectSet(args[0]), count = set.filter(object => name === 'objIsSwitchedOff' ? off(object) :
            name === 'objJilted' ? game.isJilted(object) : name === 'hasGold' ? goldAmount(object) >= number(args[1]) : game.isNamed(object, number(args[1]))).length
          const any = args[0] && typeof args[0] === 'object' && 'kind' in args[0] && args[0].kind === 'selection' && args[0].any
          return count > 0 && (any || count === set.length)
        }
        default: return unsupported(name)
      }
    }
    try {
      let line = invocation.entryLine ?? 0
      while (true) {
        if (++execution.steps > this.maxSteps) throw new ScriptError('SCRIPT_BUDGET', 'Script instruction budget exceeded')
        const handler: ServerHandler | undefined = definition.entryPoints[line]
        if (!handler) return false
        context.at(line)
        const result = handler(context)
        if (result === undefined || result.kind === 'next') {
          if (!own(definition.entryPoints, line + 1)) return finish(false)
          line++; continue
        }
        if (result.kind === 'run-default') return finish(true)
        if (result.kind === 'skip-default') return finish(false)
        if (result.kind === 'jump-line') {
          if (result.line === -1) { if (!own(definition.entryPoints, line + 1)) return finish(false); line++; continue }
          if (result.line === -2) return finish(false)
          if (result.line === -3) return finish(true)
          // Original 00444BD9 branches -4 straight to run-default, bypassing
          // the normal SF_AUTO_REMOVING branch at00444BEB.
          if (result.line === -4) return finish(true, false)
          if (!Number.isSafeInteger(result.line) || result.line < 0 || result.line > 1000000) return false
          line = result.line; continue
        }
        if (result.kind === 'jump') {
          const entry = Object.entries(definition.entryPoints).find(([, fn]) => fn === result.handler)
          if (!entry) throw new ScriptError('INVALID_ENTRY', 'Jump handler is outside this script')
          line = Number(entry[0]); continue
        }
        throw new ScriptError('INVALID_FLOW', 'Script returned an invalid control flow value')
      }
    } catch (error) { throw this.diagnostic(error, source) }
    finally { execution.depth-- }
  }
  prepareAdvance(elapsedMs: number): PreparedScriptTransaction {
    this.assertIdle()
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new ScriptError('INVALID_CLOCK', 'Invalid elapsed game time')
    return this.prepareExecution({ scriptId: 'engine:clock', line: 0 }, execution => {
      execution.candidate.clockMs = integer(execution.candidate.clockMs + Math.round(Math.min(elapsedMs, 250) * 8))
      let calls = 0
      while (true) {
        execution.candidate.scheduled.sort((a, b) => a.dueMs - b.dueMs || Number(a.id.slice(5)) - Number(b.id.slice(5)))
        const call = execution.candidate.scheduled[0]
        if (!call || call.dueMs > execution.candidate.clockMs) break
        if (++calls > this.maxSteps) throw new ScriptError('SCRIPT_BUDGET', 'Scheduled call budget exceeded')
        execution.candidate.scheduled.shift()
        execution.source = { scriptId: 'engine:clock', line: 0, operation: 'scheduled-object-validation' }
        if (call.event !== undefined) {
          // A destroyed object may already be hidden from ordinary object
          // lookup. Consume its saved timer using the lifecycle tombstone.
          if (call.event.holderId === null || this.scheduledTargetDestroyed(call.event.holderId, execution)) continue
          const event = this.hostEvent(call.event, execution.draft, execution.restoreObject)
          execution.source = { scriptId: 'engine:clock', line: 0, operation: 'host-event:original-stock-refresh' }
          execution.draft!.guard(() => {
            if (typeof this.host.dispatchHostEvent !== 'function') throw new ScriptError('UNSUPPORTED_OPERATION', 'Original stock refresh dispatch is unavailable')
            const result: unknown = this.host.dispatchHostEvent(Object.freeze(event), execution.draft!)
            if (result !== undefined) {
              if (result && (typeof result === 'object' || typeof result === 'function') && typeof (result as { then?: unknown }).then === 'function') void Promise.resolve(result).catch(() => {})
              throw new ScriptError('INVALID_EFFECT', 'Host event dispatch must finish synchronously without a return value')
            }
          })
        } else {
          if (this.scheduledTargetDestroyed(call.invocation.triggererId, execution) || this.scheduledTargetDestroyed(call.invocation.attacheeId, execution)) continue
          this.execute(this.invocation(call.invocation, execution.draft), execution)
        }
      }
    })
  }
  prepareRestore(document: unknown, restoreObject?: (id: string) => ScriptObject | null): PreparedScriptTransaction {
    return this.prepareExecution({ scriptId: 'engine:restore', line: 0 }, execution => {
      this.validateSnapshot(document, restoreObject)
      execution.restoreObject = restoreObject
      execution.candidate = structuredClone(document)
    })
  }
  private validateSnapshot(document: unknown, restoreObject?: (id: string) => ScriptObject | null, draft?: ScriptTransactionDraft, attachmentIds?: ReadonlySet<string>): asserts document is ScriptSnapshot {
    validateJson(document)
    if (!record(document) || Object.keys(document).sort().join(',') !== ['version', 'randomProfile', 'contentIdentity', 'clockMs', 'rng', 'nextCall', 'shared', 'players', 'attachments', 'data', 'off', 'scheduled'].sort().join(',') || document.version !== 2 || document.randomProfile !== this.randomProfile || document.contentIdentity !== this.resolver.contentIdentity || !record(document.shared) ||
      !record(document.players) || !record(document.attachments) || !record(document.data) || !record(document.off) || !Array.isArray(document.scheduled)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid or incompatible script checkpoint')
    integer(document.clockMs as number); integer(document.rng as number, this.randomProfile === 'original-lcg15-v1' ? 0 : 1, 0xffffffff); integer(document.nextCall as number, 1)
    if (Object.keys(document.attachments).sort().join('\0') !== [...(attachmentIds ?? Object.keys(this.state.attachments))].sort().join('\0')) throw new ScriptError('INVALID_SNAPSHOT', 'Script checkpoint attachment identities differ from this world')
    const validateStore = (store: unknown, scope: 'shared' | 'player'): void => {
      if (!record(store) || !record(store.variables) || !record(store.flags) || !record(store.data)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script namespace')
      for (const [isFlag, entries] of [[false, store.variables], [true, store.flags]] as const) for (const [id, value] of Object.entries(entries)) {
        if (!/^[a-z][a-z0-9_-]*:(0|[1-9][0-9]*)$/.test(id)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid numeric state identity')
        slot(Number(id.split(':')[1]), 65535); integer(value as number, isFlag ? 0 : -2147483648, isFlag ? 1 : 2147483647)
      }
      for (const [id, value] of Object.entries(store.data)) {
        key(id); if (!record(value)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid module data')
        integer(value.version as number, 1); this.validateData(value.value, this.schemas.get(`${scope}:${id}`), value.version as number)
      }
    }
    // Load schemas before validating any custom state, including shared module data.
    for (const id of Object.keys(document.data)) this.definition(id)
    validateStore(document.shared, 'shared')
    for (const [id, store] of Object.entries(document.players)) {
      if (this.object(id, draft, restoreObject)?.type !== 'Pc') throw new ScriptError('INVALID_SNAPSHOT', 'PC state belongs to a non-PC object')
      validateStore(store, 'player')
    }
    for (const [id, data] of Object.entries(document.data)) {
      if (!record(data)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script custom data')
      const definition = this.definition(id); integer(data.version as number, 1); this.validateData(data.value, definition.dataSchema, data.version as number)
    }
    for (const [id, attachment] of Object.entries(document.attachments)) {
      key(id)
      if (!record(attachment) || typeof attachment.scriptId !== 'string' || !Array.isArray(attachment.counters) || attachment.counters.length !== 4) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid script attachment')
      const definition = attachment.scriptId ? this.definition(attachment.scriptId) : undefined
      integer(attachment.flags as number, 0, 0xffffffff); attachment.counters.forEach(value => integer(value as number, 0, 255)); this.validateData(attachment.data, definition?.attachmentSchema)
    }
    for (const [id, off] of Object.entries(document.off)) { this.object(id, draft, restoreObject); if (typeof off !== 'boolean') throw new ScriptError('INVALID_SNAPSHOT', 'Invalid object Off state') }
    const seen = new Set<string>()
    if (document.scheduled.length > 4096) throw new ScriptError('INVALID_SNAPSHOT', 'Too many scheduled calls')
    for (const call of document.scheduled) {
      if (!record(call) || typeof call.id !== 'string' || !/^call:[1-9][0-9]*$/.test(call.id) || seen.has(call.id) || Number(call.id.slice(5)) >= (document.nextCall as number)) throw new ScriptError('INVALID_SNAPSHOT', 'Invalid scheduled call identity')
      seen.add(call.id); integer(call.dueMs as number)
      if (Reflect.ownKeys(call).length === 3 && ['dueMs', 'event', 'id'].every(name => own(call, name))) this.hostEvent(call.event, draft, restoreObject)
      else if (Reflect.ownKeys(call).length === 3 && ['dueMs', 'id', 'invocation'].every(name => own(call, name))) this.invocation(call.invocation, draft, restoreObject)
      else throw new ScriptError('INVALID_SNAPSHOT', 'Invalid scheduled event shape')
    }
  }
  private transaction(execution: Execution, runDefault: boolean,
    capability: { draft: ScriptTransactionDraft; assertHealthy(): void; revoke(): void },
    expectedRevision: number, previous: ScriptSnapshot): PreparedScriptTransaction {
    // NPC entry effects must join the opening SCR's active candidate. Calling
    // prepare() recursively from a session's apply() would lose those effects.
    const dialogue = execution.dialogues.length ? this.host.prepareDialogues?.(structuredClone(execution.dialogues), capability.draft) : undefined
    if (execution.dialogues.length && !dialogue) throw new ScriptError('UNSUPPORTED_OPERATION', 'Original dialogue is unavailable')
    if (dialogue) execution.participants.push(captureParticipant(dialogue))
    capability.assertHealthy(); capability.revoke()
    this.validateSnapshot(execution.candidate, execution.restoreObject, capability.draft, execution.attachmentIds)
    // A handler may have retained a context/reference. Its later writes cannot
    // change this already prepared candidate, requests or private messages.
    const candidate = structuredClone(execution.candidate), effects = structuredClone(execution.effects)
    const teleports = structuredClone(execution.teleports), dialogues = structuredClone(execution.dialogues)
    const writes: ScriptObjectWrite[] = []
    for (const id of new Set([...Object.keys(previous.off), ...Object.keys(candidate.off), ...(execution.activatedObjectIds ?? [])])) {
      if (execution.inactiveObjectIds?.has(id)) continue
      if (!this.baselineOff.has(id)) this.baselineOff.set(id, execution.activationOff?.get(id) ?? this.host.isOff(id))
      const off = own(candidate.off, id) ? candidate.off[id] : this.baselineOff.get(id)!
      if (this.host.isOff(id) !== off) writes.push({ targetId: id, off })
    }
    const host = captureParticipant(this.host.prepareObjectWrites(writes))
    execution.participants.unshift(host)
    const travel = teleports.length ? this.host.prepareTeleports?.(teleports, writes, capability.draft) : undefined
    if (travel) execution.participants.splice(1, 0, captureParticipant(travel))
    if (teleports.length && !travel) throw new ScriptError('UNSUPPORTED_OPERATION', 'World travel is unavailable')
    this.host.finalizeDraft?.(capability.draft)
    const participants = execution.participants.map(captureParticipant)
    const started: PreparedScriptParticipant[] = []
    const rollbackParticipants = (): { failed: boolean; error?: unknown } => {
      let failed = false, error: unknown
      for (const participant of [...started].reverse()) {
        try { participant.rollback() } catch (cause) { if (!failed) { failed = true; error = cause } }
      }
      return { failed, error }
    }
    let status: 'prepared' | 'committed' | 'rolled-back' = 'prepared', flushed = false
    const discard = () => { discardParticipants(participants); this.pendingDiscards.delete(discard) }
    this.pendingDiscards.add(discard)
    const publicationErrors: { code: 'PUBLICATION_FAILED'; message: string }[] = []
    const transaction: PreparedScriptTransaction = {
      runDefault, candidate: structuredClone(candidate), objectWrites: structuredClone(writes), teleportWrites: structuredClone(teleports), dialogueRequests: structuredClone(dialogues),
      get publicationErrors() { return Object.freeze(publicationErrors.map(error => Object.freeze({ ...error }))) },
      preflightRollback: () => {
        this.assertIdle()
        if (flushed || status !== 'committed' || this.revision !== expectedRevision + 1) throw new ScriptError('STALE_TRANSACTION', 'Script transaction is no longer reversible')
        this.phase = 'rolling-back'
        try {
          for (const participant of [...started].reverse()) {
            const result: unknown = participant.preflightRollback?.()
            if (result !== undefined) {
              if (result && (typeof result === 'object' || typeof result === 'function') && typeof (result as { then?: unknown }).then === 'function') void Promise.resolve(result).catch(() => {})
              throw new ScriptError('INVALID_EFFECT', 'Rollback preflight must finish synchronously without a return value')
            }
          }
        } finally { this.phase = 'idle' }
      },
      commit: () => {
        this.assertIdle()
        if (status !== 'prepared' || this.revision !== expectedRevision) {
          if (status === 'prepared') { status = 'rolled-back'; discard() }
          throw new ScriptError('STALE_TRANSACTION', 'Script transaction is no longer current')
        }
        this.phase = 'applying'
        try {
          for (const participant of participants) { started.push(participant); participant.apply() }
          this.state = structuredClone(candidate); this.revision++; status = 'committed'
          this.pendingDiscards.delete(discard)
        } catch (error) {
          this.phase = 'rolling-back'
          rollbackParticipants(); status = 'rolled-back' // Preserve the original application error; never retry partial host application.
          discard()
          throw error
        } finally { this.phase = 'idle' }
      },
      rollback: () => {
        this.assertIdle()
        if (flushed) throw new ScriptError('STALE_TRANSACTION', 'Published script effects cannot be rolled back')
        if (status === 'committed') {
          if (this.revision !== expectedRevision + 1) throw new ScriptError('STALE_TRANSACTION', 'A newer script transaction already committed')
          this.phase = 'rolling-back'
          try {
            for (const participant of [...started].reverse()) {
              const result: unknown = participant.preflightRollback?.()
              if (result !== undefined) {
                if (result && (typeof result === 'object' || typeof result === 'function') && typeof (result as { then?: unknown }).then === 'function') void Promise.resolve(result).catch(() => {})
                throw new ScriptError('INVALID_EFFECT', 'Rollback preflight must finish synchronously without a return value')
              }
            }
            const restored = rollbackParticipants()
            this.state = previous; this.revision++; status = 'rolled-back'
            discard()
            if (restored.failed) throw restored.error
          } finally { this.phase = 'idle' }
        }
        if (status === 'prepared') discard()
        status = 'rolled-back'
      },
      flushEffects: () => {
        this.assertIdle()
        if (status !== 'committed') throw new ScriptError('UNCOMMITTED_EFFECT', 'Script effects require a committed transaction')
        if (flushed) return
        if (this.revision !== expectedRevision + 1) throw new ScriptError('STALE_TRANSACTION', 'A newer script transaction already committed')
        flushed = true
        this.phase = 'publishing'
        const publish = (action: () => void) => {
          try { action() } catch (cause) {
            const error = { code: 'PUBLICATION_FAILED' as const, message: cause instanceof Error ? cause.message : String(cause) }
            publicationErrors.push(error)
            // Delivery faults are observable, but do not turn a committed
            // dialogue choice into a rollback or a replayable failed command.
            try {
              if (this.host.reportPublicationError) this.host.reportPublicationError(Object.freeze({ ...error }))
              else console.error('Script publication failed:', error.message)
            } catch { /* A failed reporter cannot prevent other deliveries. */ }
          }
        }
        try {
          for (const participant of participants) if (participant.publish) publish(() => participant.publish!())
          for (const pending of effects) publish(() => this.host.emitPresentation?.(structuredClone(pending.effect), pending.recipientId))
        } finally { this.phase = 'idle' }
      },
    }
    return transaction
  }
}
