// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Pure storage and native TimeEvent ordering only. These keys do not confer
 * Source actor, goal callback, Script draft or physical writer authority. */
export type OriginalAnimationLane =
  | 'spell'
  | 'turn'
  | 'pc-turn'
  | 'pc-move'
  | 'run'
  | 'heal'
  | 'attack'
  | 'fidget'
  | 'stun'
  | 'death'
  | 'blood'
  | 'projectile'
  | 'damage'
  | 'portal'
  | 'item-use'
  | 'knockdown'
export interface OriginalAnimationCellKey {
  readonly profile: 'original-animation-cell-v1'
}
export interface OriginalAnimationCellView {
  readonly key: OriginalAnimationCellKey
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly lane: OriginalAnimationLane
  readonly subject: string
}
export interface OriginalAnimationDispatch {
  readonly key: OriginalAnimationCellKey
  readonly lane: OriginalAnimationLane
  readonly subject: string
  readonly eventId: number
  readonly dueNative: number
  readonly continuation: boolean
}
export interface OriginalAnimationClock {
  readonly clockNative: number
  readonly pumpRemainder: number
}
/** Native per-physical-slot history, independent of its current goal owner.
 * The two zero extra-target DWORDs use the interpreter's null representation. */
export interface OriginalAnimationPhysicalScratch {
  path: {
    flags: number
    directions: number[]
    index: number
    count: number
    ownerDepth: number
    from: { readonly low: number; readonly high: number }
    target: { readonly low: number; readonly high: number }
    maximumSteps: number
    maximumLimit: number
    capacity: number
  }
  extraTarget: { readonly low: number; readonly high: number } | null
  /** Semantic pause milliseconds: CF8 TIME[1], physically slot+CFC. */
  frameIntervalMs: number
}
export interface OriginalAnimationSavedCell {
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly lane: OriginalAnimationLane
  readonly subject: string
}
export interface OriginalAnimationSavedEvent {
  readonly eventId: number
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly dueNative: number
}
export interface OriginalAnimationSchedulerView extends OriginalAnimationClock {
  readonly version: 1
  readonly profile: 'original-animation-scheduler-v1'
  readonly phase: 'idle' | 'pumping'
  readonly nextAllocationSerial: number
  readonly nextEventId: number
  readonly slotGenerations: readonly number[]
  readonly cells: readonly OriginalAnimationSavedCell[]
  readonly physicalScratch: readonly OriginalAnimationPhysicalScratch[]
  readonly main: readonly OriginalAnimationSavedEvent[]
  readonly pending: readonly OriginalAnimationSavedEvent[]
  readonly inFlight: OriginalAnimationSavedEvent | null
  readonly pumpEvents: number
  readonly budgetExhausted: boolean
  readonly scheduled: number
  readonly consumed: number
  readonly cancelled: number
}
export interface OriginalAnimationSchedulerSnapshot extends OriginalAnimationSchedulerView {
  readonly phase: 'idle'
  readonly inFlight: null
}
/** Committed interpreter continuation. Source/world admission remains outside
 * this numeric image; MAIN/PENDING and the selected callback stay unmodified. */
export interface OriginalAnimationSchedulerPumpingCheckpoint extends OriginalAnimationSchedulerView {
  readonly phase: 'pumping'
}
export type OriginalAnimationSchedulerCheckpoint =
  OriginalAnimationSchedulerSnapshot | OriginalAnimationSchedulerPumpingCheckpoint
export interface PreparedOriginalAnimationScheduler {
  /** Detached candidate join metadata. Keys gain committed membership only on apply. */
  readonly cells: readonly OriginalAnimationCellView[]
  readonly view: OriginalAnimationSchedulerView
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export interface OriginalAnimationSchedulerPlan {
  allocate(lane: OriginalAnimationLane, subject: string): OriginalAnimationCellKey | null
  cell(key: OriginalAnimationCellKey): OriginalAnimationCellView
  cells(subject?: string): readonly OriginalAnimationCellView[]
  readScratch(key: OriginalAnimationCellKey): OriginalAnimationPhysicalScratch
  stageScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  stageProjectileScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  stageDamageScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  stagePortalScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  /** Only the actual selected62/63 event owns this separate scratch bank. */
  stageKnockdownScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  stageItemUseScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  /** PC goal2 may write only CFC, through its actually selected event. */
  stageFidgetFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void
  resetFidgetPathOnTerminate(key: OriginalAnimationCellKey): void
  /** Goal57 owns a separate cell. Only its selected native event can change
   * CFC or perform the common termination path reset; no actor write grant. */
  stageStunFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void
  resetStunPathOnTerminate(key: OriginalAnimationCellKey): void
  /** Goal31 has independent selected-event membership. These operations write
   * scheduler scratch only; they confer no actor, ART or corpse ownership. */
  stageDeathFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void
  resetDeathPathOnTerminate(key: OriginalAnimationCellKey): void
  /** Blood goal0 has its own selected-event scratch rights, not Projectile36. */
  stageBloodFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void
  resetBloodPathOnPop(key: OriginalAnimationCellKey): void
  resetBloodPathOnTerminate(key: OriginalAnimationCellKey): void
  schedule(key: OriginalAnimationCellKey, dueNative: number, route?: 'native' | 'immediate'): number
  cancelEvents(key: OriginalAnimationCellKey): number
  release(key: OriginalAnimationCellKey): void
  advanceClock(elapsedMs: number, paused: boolean): OriginalAnimationClock
  beginPump(): void
  peekDue(): OriginalAnimationDispatch | null
  takeDue(expectedEventId: number): OriginalAnimationDispatch
  finishEvent(key: OriginalAnimationCellKey): void
  finishPump(): Readonly<{ events: number; budgetExhausted: boolean }>
  view(): OriginalAnimationSchedulerView
  snapshot(): OriginalAnimationSchedulerSnapshot
  seal(): PreparedOriginalAnimationScheduler
  discard(): void
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  ownKeys = Reflect.ownKeys,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  isProxy = types.isProxy,
  isSafeInteger = Number.isSafeInteger,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  setHas = Set.prototype.has,
  setAdd = Set.prototype.add
const CAPACITY = 216,
  EVENT_CAPACITY = 4096,
  PROFILE = 'original-animation-scheduler-v1' as const
export class OriginalAnimationSchedulerError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_ANIMATION_SCHEDULER'
  constructor(detail: string) {
    super('Original animation scheduler: ' + detail)
    this.name = 'OriginalAnimationSchedulerError'
  }
}
function fail(detail: string): never {
  throw new OriginalAnimationSchedulerError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function safe(value: unknown): value is number {
  return typeof value === 'number' && isSafeInteger(value) && value >= 0
}
function bounded(value: unknown, maximum = Number.MAX_SAFE_INTEGER): number {
  check(safe(value) && value <= maximum, 'bounded unsigned integer required')
  return value
}
function next(value: number): number {
  check(value < Number.MAX_SAFE_INTEGER, 'safe counter exhausted')
  return value + 1
}
function lane(value: unknown): OriginalAnimationLane {
  check(
    value === 'spell' ||
      value === 'turn' ||
      value === 'pc-turn' ||
      value === 'pc-move' ||
      value === 'run' ||
      value === 'heal' ||
      value === 'attack' ||
      value === 'fidget' ||
      value === 'stun' ||
      value === 'death' ||
      value === 'blood' ||
      value === 'projectile' ||
      value === 'damage' ||
      value === 'portal' ||
      value === 'item-use' ||
      value === 'knockdown',
    'finite animation lane required',
  )
  return value
}
function subject(value: unknown): string {
  check(typeof value === 'string' && value.length > 0 && value.length <= 4096, 'bounded nonempty subject required')
  return value
}
/** No replaceable Array push/iterator receives private cells, event records or
 * baseline arrays. A null-prototype DATA descriptor avoids inherited setters. */
const appendDescriptor: PropertyDescriptor = Object.assign(create(null), {
  value: undefined,
  enumerable: true,
  configurable: true,
  writable: true,
})
function append<T>(a: T[], value: T): void {
  appendDescriptor.value = value
  define(a, a.length, appendDescriptor)
  appendDescriptor.value = undefined
}
function copied<T>(a: readonly T[]): T[] {
  const result: T[] = []
  for (let i = 0; i < a.length; i++) append(result, a[i]!)
  return result
}
function inserted<T>(a: readonly T[], index: number, value: T): readonly T[] {
  const result: T[] = []
  for (let i = 0; i < index; i++) append(result, a[i]!)
  append(result, value)
  for (let i = index; i < a.length; i++) append(result, a[i]!)
  return freeze(result)
}
function without<T>(a: readonly T[], index: number): readonly T[] {
  const result: T[] = []
  for (let i = 0; i < a.length; i++) if (i !== index) append(result, a[i]!)
  return freeze(result)
}
interface Cell extends OriginalAnimationSavedCell {
  readonly key: OriginalAnimationCellKey
  readonly nonce: number
}
interface State extends OriginalAnimationClock {
  readonly phase: 'idle' | 'pumping'
  readonly nextAllocationSerial: number
  readonly nextEventId: number
  readonly slotGenerations: readonly number[]
  readonly cells: readonly Cell[]
  readonly physicalScratch: readonly OriginalAnimationPhysicalScratch[]
  readonly main: readonly OriginalAnimationSavedEvent[]
  readonly pending: readonly OriginalAnimationSavedEvent[]
  readonly inFlight: OriginalAnimationSavedEvent | null
  readonly pumpEvents: number
  readonly scheduled: number
  readonly consumed: number
  readonly cancelled: number
}
interface Owner {
  state: State
  revision: number
  nextNonce: number
  reservation: object | null
  disposed: boolean
}
interface KeyProof {
  readonly owner: WeakRef<OriginalAnimationScheduler>
  readonly nonce: number
}
interface Candidate {
  readonly token: object
  readonly before: State
  readonly after: State
  readonly revision: number
  appliedRevision: number | null
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
}
const owners = new WeakMap<object, Owner>(),
  keys = new WeakMap<object, KeyProof>()
function coldScratch(): OriginalAnimationPhysicalScratch {
  const directions: number[] = []
  for (let i = 0; i < 200; i++) append(directions, 0)
  return freeze({
    path: freeze({
      flags: 1,
      directions: freeze(directions) as unknown as number[],
      index: 0,
      count: 0,
      ownerDepth: 0,
      from: freeze({ low: 0, high: 0 }),
      target: freeze({ low: 0, high: 0 }),
      maximumSteps: 0,
      maximumLimit: 0,
      capacity: 200,
    }),
    extraTarget: null,
    frameIntervalMs: 0,
  })
}
function initial(): State {
  const generations: number[] = [],
    physicalScratch: OriginalAnimationPhysicalScratch[] = []
  const cold = coldScratch()
  for (let i = 0; i < CAPACITY; i++) {
    append(generations, 0)
    append(physicalScratch, cold)
  }
  return freeze({
    clockNative: 0,
    pumpRemainder: 0,
    phase: 'idle',
    nextAllocationSerial: 0,
    nextEventId: 1,
    slotGenerations: freeze(generations),
    physicalScratch: freeze(physicalScratch),
    cells: freeze([]),
    main: freeze([]),
    pending: freeze([]),
    inFlight: null,
    pumpEvents: 0,
    scheduled: 0,
    consumed: 0,
    cancelled: 0,
  })
}
function owned(owner: unknown): Owner {
  const o = owner && typeof owner === 'object' ? (apply(weakGet, owners, [owner]) as Owner | undefined) : undefined
  check(o && !o.disposed, 'foreign or disposed scheduler')
  return o
}
function quiescent(o: Owner): void {
  check(o.reservation === null, 'scheduler has an outstanding plan or receipt')
}
function keyCell(owner: OriginalAnimationScheduler, state: State, key: OriginalAnimationCellKey): Cell {
  const p = key && typeof key === 'object' ? (apply(weakGet, keys, [key]) as KeyProof | undefined) : undefined
  check(p && apply(deref, p.owner, []) === owner, 'foreign or copied allocation key')
  for (let i = 0; i < state.cells.length; i++) {
    const cell = state.cells[i]!
    if (cell.nonce === p.nonce && cell.key === key) return cell
  }
  return fail('retired or abandoned allocation key')
}
function mint(owner: OriginalAnimationScheduler, o: Owner): { key: OriginalAnimationCellKey; nonce: number } {
  const nonce = o.nextNonce
  o.nextNonce = next(nonce)
  const key = freeze({ profile: 'original-animation-cell-v1' as const })
  apply(weakSet, keys, [key, freeze({ owner: new WeakRef(owner), nonce })])
  return { key, nonce }
}
function cellView(c: Cell): OriginalAnimationCellView {
  return freeze({
    key: c.key,
    slot: c.slot,
    generation: c.generation,
    allocationSerial: c.allocationSerial,
    lane: c.lane,
    subject: c.subject,
  })
}
function cellViews(state: State, selected?: string): readonly OriginalAnimationCellView[] {
  if (selected !== undefined) subject(selected)
  const out: OriginalAnimationCellView[] = []
  for (let i = 0; i < state.cells.length; i++) {
    const c = state.cells[i]!
    if (selected === undefined || selected === c.subject) append(out, cellView(c))
  }
  return freeze(out)
}
function member(state: State, event: OriginalAnimationSavedEvent): Cell {
  for (let i = 0; i < state.cells.length; i++) {
    const c = state.cells[i]!
    if (c.slot === event.slot && c.generation === event.generation && c.allocationSerial === event.allocationSerial)
      return c
  }
  return fail('event has no current allocation')
}
function dispatch(state: State, event: OriginalAnimationSavedEvent, continuation: boolean): OriginalAnimationDispatch {
  const c = member(state, event)
  return freeze({
    key: c.key,
    lane: c.lane,
    subject: c.subject,
    eventId: event.eventId,
    dueNative: event.dueNative,
    continuation,
  })
}
function peek(state: State): OriginalAnimationDispatch | null {
  if (state.inFlight) return dispatch(state, state.inFlight, true)
  const event = state.main[0]
  return event && event.dueNative <= state.clockNative ? dispatch(state, event, false) : null
}
function insertEvent(
  a: readonly OriginalAnimationSavedEvent[],
  event: OriginalAnimationSavedEvent,
): readonly OriginalAnimationSavedEvent[] {
  let at = 0
  while (at < a.length && a[at]!.dueNative < event.dueNative) at++
  return inserted(a, at, event)
}
function matches(event: OriginalAnimationSavedEvent, c: Cell): boolean {
  return event.slot === c.slot && event.generation === c.generation && event.allocationSerial === c.allocationSerial
}
function eventCount(s: State): number {
  return s.main.length + s.pending.length + Number(s.inFlight !== null)
}
function conservation(s: State): void {
  check(
    safe(s.consumed + s.cancelled + eventCount(s)) && s.scheduled === s.consumed + s.cancelled + eventCount(s),
    'event conservation differs',
  )
}
function clock(s: State): OriginalAnimationClock {
  return freeze({ clockNative: s.clockNative, pumpRemainder: s.pumpRemainder })
}
function savedEvent(e: OriginalAnimationSavedEvent): OriginalAnimationSavedEvent {
  return freeze({
    eventId: e.eventId,
    slot: e.slot,
    generation: e.generation,
    allocationSerial: e.allocationSerial,
    dueNative: e.dueNative,
  })
}
function view(s: State): OriginalAnimationSchedulerView {
  conservation(s)
  const cells: OriginalAnimationSavedCell[] = [],
    main: OriginalAnimationSavedEvent[] = [],
    pending: OriginalAnimationSavedEvent[] = []
  for (let i = 0; i < s.cells.length; i++) {
    const c = s.cells[i]!
    append(
      cells,
      freeze({
        slot: c.slot,
        generation: c.generation,
        allocationSerial: c.allocationSerial,
        lane: c.lane,
        subject: c.subject,
      }),
    )
  }
  for (let i = 0; i < s.main.length; i++) append(main, savedEvent(s.main[i]!))
  for (let i = 0; i < s.pending.length; i++) append(pending, savedEvent(s.pending[i]!))
  return freeze({
    version: 1,
    profile: PROFILE,
    clockNative: s.clockNative,
    pumpRemainder: s.pumpRemainder,
    phase: s.phase,
    nextAllocationSerial: s.nextAllocationSerial,
    nextEventId: s.nextEventId,
    slotGenerations: freeze(copied(s.slotGenerations)),
    physicalScratch: freeze(copied(s.physicalScratch)),
    cells: freeze(cells),
    main: freeze(main),
    pending: freeze(pending),
    inFlight: s.inFlight ? savedEvent(s.inFlight) : null,
    pumpEvents: s.pumpEvents,
    budgetExhausted: s.pumpEvents === 501,
    scheduled: s.scheduled,
    consumed: s.consumed,
    cancelled: s.cancelled,
  })
}
function snapshot(s: State): OriginalAnimationSchedulerSnapshot {
  check(s.phase === 'idle' && s.pending.length === 0 && s.inFlight === null, 'snapshot requires idle merged queues')
  return view(s) as OriginalAnimationSchedulerSnapshot
}
function checkpoint(s: State): OriginalAnimationSchedulerCheckpoint {
  return s.phase === 'idle' ? snapshot(s) : (view(s) as OriginalAnimationSchedulerPumpingCheckpoint)
}
function data(input: unknown, fields: readonly string[]): Record<string, unknown> {
  check(
    input &&
      typeof input === 'object' &&
      !isProxy(input) &&
      (prototype(input) === Object.prototype || prototype(input) === null) &&
      ownKeys(input).length === fields.length,
    'exact plain own-DATA object required',
  )
  const out = create(null) as Record<string, unknown>
  for (let i = 0; i < fields.length; i++) {
    const key = fields[i]!,
      d = descriptor(input, key)
    check(d && Object.hasOwn(d, 'value'), 'own-DATA field required')
    define(out, key, { value: d.value, enumerable: true })
  }
  return out
}
function dense(input: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(input) && !isProxy(input) && prototype(input) === Array.prototype,
    'dense ordinary array required',
  )
  const n = descriptor(input, 'length')?.value
  check(safe(n) && n <= maximum && ownKeys(input).length === n + 1, 'dense array bound differs')
  const out: unknown[] = []
  for (let i = 0; i < n; i++) {
    const d = descriptor(input, String(i))
    check(d && Object.hasOwn(d, 'value'), 'dense own-DATA element required')
    append(out, d.value)
  }
  return out
}
function scratchPoint(input: unknown): { readonly low: number; readonly high: number } {
  const p = data(input, ['low', 'high'])
  return freeze({ low: bounded(p.low, 0xffffffff), high: bounded(p.high, 0xffffffff) })
}
function parsedScratch(input: unknown): OriginalAnimationPhysicalScratch {
  const d = data(input, ['path', 'extraTarget', 'frameIntervalMs']),
    p = data(d.path, [
      'flags',
      'directions',
      'index',
      'count',
      'ownerDepth',
      'from',
      'target',
      'maximumSteps',
      'maximumLimit',
      'capacity',
    ])
  check(p.capacity === 200, 'native path capacity200 required')
  const raw = dense(p.directions, 200),
    directions: number[] = []
  check(raw.length === 200, 'all200 native direction bytes required')
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i]
    check(typeof n === 'number' && isSafeInteger(n) && n >= -128 && n <= 255, 'native direction byte required')
    append(directions, n)
  }
  check(
    typeof p.ownerDepth === 'number' && isSafeInteger(p.ownerDepth) && p.ownerDepth >= -1 && p.ownerDepth <= 7,
    'native owner depth required',
  )
  const extra = d.extraTarget === null ? null : scratchPoint(d.extraTarget)
  check(extra === null || extra.low !== 0 || extra.high !== 0, 'zero extra target uses null representation')
  return freeze({
    path: freeze({
      flags: bounded(p.flags, 0xffffffff),
      directions: freeze(directions) as unknown as number[],
      index: bounded(p.index, 200),
      count: bounded(p.count, 200),
      ownerDepth: p.ownerDepth,
      from: scratchPoint(p.from),
      target: scratchPoint(p.target),
      maximumSteps: bounded(p.maximumSteps, 200),
      maximumLimit: bounded(p.maximumLimit, 200),
      capacity: 200,
    }),
    extraTarget: extra,
    frameIntervalMs: bounded(d.frameIntervalMs, 0xffffffff),
  })
}
function parsed(owner: OriginalAnimationScheduler, o: Owner, input: unknown): State {
  const d = data(input, [
    'version',
    'profile',
    'clockNative',
    'pumpRemainder',
    'phase',
    'nextAllocationSerial',
    'nextEventId',
    'slotGenerations',
    'physicalScratch',
    'cells',
    'main',
    'pending',
    'inFlight',
    'pumpEvents',
    'budgetExhausted',
    'scheduled',
    'consumed',
    'cancelled',
  ])
  check(
    d.version === 1 &&
      d.profile === PROFILE &&
      d.phase === 'idle' &&
      d.inFlight === null &&
      d.pumpEvents === 0 &&
      d.budgetExhausted === false,
    'idle scheduler snapshot identity required',
  )
  const clockNative = bounded(d.clockNative),
    pumpRemainder = bounded(d.pumpRemainder, 4),
    nextAllocationSerial = bounded(d.nextAllocationSerial),
    nextEventId = bounded(d.nextEventId)
  check(nextEventId > 0, 'positive next event identity required')
  const gs = dense(d.slotGenerations, CAPACITY)
  check(gs.length === CAPACITY, 'all216 generation counters required')
  const generations: number[] = []
  let allocations = 0
  for (let i = 0; i < gs.length; i++) {
    const generation = bounded(gs[i])
    allocations = bounded(allocations + generation)
    append(generations, generation)
  }
  check(allocations === nextAllocationSerial, 'allocation generation census differs')
  const scratchRows = dense(d.physicalScratch, CAPACITY),
    physicalScratch: OriginalAnimationPhysicalScratch[] = []
  check(scratchRows.length === CAPACITY, 'all216 physical scratch cells required')
  for (let i = 0; i < scratchRows.length; i++) append(physicalScratch, parsedScratch(scratchRows[i]))
  const saved = dense(d.cells, CAPACITY),
    cells: Cell[] = [],
    serials = new Set<number>()
  let prior = -1
  for (let i = 0; i < saved.length; i++) {
    const c = data(saved[i], ['slot', 'generation', 'allocationSerial', 'lane', 'subject']),
      slot = bounded(c.slot, CAPACITY - 1),
      generation = bounded(c.generation),
      serial = bounded(c.allocationSerial)
    check(
      slot > prior &&
        generation > 0 &&
        generation === generations[slot] &&
        serial < nextAllocationSerial &&
        !apply(setHas, serials, [serial]),
      'cell order, generation or allocation identity differs',
    )
    apply(setAdd, serials, [serial])
    prior = slot
    const k = mint(owner, o)
    append(
      cells,
      freeze({
        slot,
        generation,
        allocationSerial: serial,
        lane: lane(c.lane),
        subject: subject(c.subject),
        key: k.key,
        nonce: k.nonce,
      }),
    )
  }
  check(dense(d.pending, EVENT_CAPACITY).length === 0, 'idle pending queue must be empty')
  const rows = dense(d.main, EVENT_CAPACITY),
    main: OriginalAnimationSavedEvent[] = [],
    ids = new Set<number>()
  let priorDue = -1
  const partial: State = {
    clockNative,
    pumpRemainder,
    phase: 'idle',
    nextAllocationSerial,
    nextEventId,
    slotGenerations: freeze(generations),
    physicalScratch: freeze(physicalScratch),
    cells: freeze(cells),
    main: freeze([]),
    pending: freeze([]),
    inFlight: null,
    pumpEvents: 0,
    scheduled: bounded(d.scheduled),
    consumed: bounded(d.consumed),
    cancelled: bounded(d.cancelled),
  }
  for (let i = 0; i < rows.length; i++) {
    const e = data(rows[i], ['eventId', 'slot', 'generation', 'allocationSerial', 'dueNative']),
      eventId = bounded(e.eventId),
      dueNative = bounded(e.dueNative)
    check(
      eventId > 0 && eventId < nextEventId && !apply(setHas, ids, [eventId]) && dueNative >= priorDue,
      'event identity or explicit queue order differs',
    )
    const event = freeze({
      eventId,
      slot: bounded(e.slot, CAPACITY - 1),
      generation: bounded(e.generation),
      allocationSerial: bounded(e.allocationSerial),
      dueNative,
    })
    member(partial, event)
    apply(setAdd, ids, [eventId])
    priorDue = dueNative
    append(main, event)
  }
  check(
    partial.scheduled < Number.MAX_SAFE_INTEGER && nextEventId === partial.scheduled + 1,
    'event identity counter differs',
  )
  const result = freeze({ ...partial, main: freeze(main) })
  conservation(result)
  return result
}
/** Separate continuation decoder. The original idle-only parser is deliberately
 * retained, including its exact refusal of pending/in-flight save images. */
function parsedCheckpoint(owner: OriginalAnimationScheduler, o: Owner, input: unknown): State {
  const d = data(input, [
    'version',
    'profile',
    'clockNative',
    'pumpRemainder',
    'phase',
    'nextAllocationSerial',
    'nextEventId',
    'slotGenerations',
    'physicalScratch',
    'cells',
    'main',
    'pending',
    'inFlight',
    'pumpEvents',
    'budgetExhausted',
    'scheduled',
    'consumed',
    'cancelled',
  ])
  if (d.phase === 'idle') return parsed(owner, o, input)
  check(
    d.version === 1 && d.profile === PROFILE && d.phase === 'pumping',
    'pumping scheduler checkpoint identity required',
  )
  const clockNative = bounded(d.clockNative),
    pumpRemainder = bounded(d.pumpRemainder, 4),
    nextAllocationSerial = bounded(d.nextAllocationSerial),
    nextEventId = bounded(d.nextEventId),
    pumpEvents = bounded(d.pumpEvents, 501)
  check(
    nextEventId > 0 && d.budgetExhausted === (pumpEvents === 501),
    'checkpoint event identity or domain budget differs',
  )
  const gs = dense(d.slotGenerations, CAPACITY)
  check(gs.length === CAPACITY, 'all216 generation counters required')
  const generations: number[] = []
  let allocations = 0
  for (let i = 0; i < gs.length; i++) {
    const generation = bounded(gs[i])
    allocations = bounded(allocations + generation)
    append(generations, generation)
  }
  check(allocations === nextAllocationSerial, 'allocation generation census differs')
  const scratchRows = dense(d.physicalScratch, CAPACITY),
    physicalScratch: OriginalAnimationPhysicalScratch[] = []
  check(scratchRows.length === CAPACITY, 'all216 physical scratch cells required')
  for (let i = 0; i < scratchRows.length; i++) append(physicalScratch, parsedScratch(scratchRows[i]))
  const saved = dense(d.cells, CAPACITY),
    cells: Cell[] = [],
    serials = new Set<number>()
  let prior = -1
  for (let i = 0; i < saved.length; i++) {
    const c = data(saved[i], ['slot', 'generation', 'allocationSerial', 'lane', 'subject']),
      slot = bounded(c.slot, CAPACITY - 1),
      generation = bounded(c.generation),
      serial = bounded(c.allocationSerial)
    check(
      slot > prior &&
        generation > 0 &&
        generation === generations[slot] &&
        serial < nextAllocationSerial &&
        !apply(setHas, serials, [serial]),
      'cell order, generation or allocation identity differs',
    )
    apply(setAdd, serials, [serial])
    prior = slot
    const k = mint(owner, o)
    append(
      cells,
      freeze({
        slot,
        generation,
        allocationSerial: serial,
        lane: lane(c.lane),
        subject: subject(c.subject),
        key: k.key,
        nonce: k.nonce,
      }),
    )
  }
  const partial: State = {
    clockNative,
    pumpRemainder,
    phase: 'pumping',
    nextAllocationSerial,
    nextEventId,
    slotGenerations: freeze(generations),
    physicalScratch: freeze(physicalScratch),
    cells: freeze(cells),
    main: freeze([]),
    pending: freeze([]),
    inFlight: null,
    pumpEvents,
    scheduled: bounded(d.scheduled),
    consumed: bounded(d.consumed),
    cancelled: bounded(d.cancelled),
  }
  const ids = new Set<number>()
  const event = (input: unknown): OriginalAnimationSavedEvent => {
    const e = data(input, ['eventId', 'slot', 'generation', 'allocationSerial', 'dueNative']),
      eventId = bounded(e.eventId)
    check(
      eventId > 0 && eventId < nextEventId && !apply(setHas, ids, [eventId]),
      'checkpoint event identity is duplicate or out of range',
    )
    const row = freeze({
      eventId,
      slot: bounded(e.slot, CAPACITY - 1),
      generation: bounded(e.generation),
      allocationSerial: bounded(e.allocationSerial),
      dueNative: bounded(e.dueNative),
    })
    member(partial, row)
    apply(setAdd, ids, [eventId])
    return row
  }
  const queue = (input: unknown): readonly OriginalAnimationSavedEvent[] => {
    const raw = dense(input, EVENT_CAPACITY),
      result: OriginalAnimationSavedEvent[] = []
    let due = -1
    for (let i = 0; i < raw.length; i++) {
      const row = event(raw[i])
      check(row.dueNative >= due, 'explicit checkpoint queue order differs')
      due = row.dueNative
      append(result, row)
    }
    return freeze(result)
  }
  const main = queue(d.main),
    pending = queue(d.pending),
    inFlight = d.inFlight === null ? null : event(d.inFlight)
  check(main.length + pending.length + Number(inFlight !== null) <= EVENT_CAPACITY, 'live event capacity4096 exhausted')
  check(
    !inFlight || (inFlight.dueNative <= clockNative && pumpEvents < 501),
    'in-flight checkpoint is not a taken due event',
  )
  check(partial.consumed >= pumpEvents, 'completed current-pump events exceed lifetime consumption')
  check(
    partial.scheduled < Number.MAX_SAFE_INTEGER && nextEventId === partial.scheduled + 1,
    'event identity counter differs',
  )
  const result = freeze({ ...partial, main, pending, inFlight })
  conservation(result)
  return result
}
function receipt(owner: OriginalAnimationScheduler, c: Candidate): PreparedOriginalAnimationScheduler {
  const weak = new WeakRef(owner)
  const step = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'): void => {
    const target = apply(deref, weak, []) as OriginalAnimationScheduler | undefined
    const existing = target ? (apply(weakGet, owners, [target]) as Owner | undefined) : undefined
    if (op === 'discard' && (!existing || existing.disposed || c.phase === 'discarded' || c.phase === 'published'))
      return
    check(target, 'scheduler owner expired')
    const o = owned(target)
    check(o.reservation === c.token, 'receipt no longer owns the scheduler')
    if (op === 'discard') {
      check(c.phase !== 'applied', 'rollback or publish applied receipt first')
      c.phase = 'discarded'
      o.reservation = null
      return
    }
    if (op === 'preflightApply' || op === 'apply') {
      check(
        c.phase === 'prepared' && o.state === c.before && o.revision === c.revision,
        'prepared receipt was superseded',
      )
      if (op === 'apply') {
        const revised = next(o.revision)
        o.state = c.after
        o.revision = revised
        c.appliedRevision = revised
        c.phase = 'applied'
      }
      return
    }
    if (c.phase === 'prepared') {
      check(
        (op === 'preflightRollback' || op === 'rollback') && o.state === c.before && o.revision === c.revision,
        'prepared receipt cannot publish',
      )
      if (op === 'rollback') c.phase = 'undone'
      return
    }
    check(
      c.phase === 'applied' && o.state === c.after && o.revision === c.appliedRevision,
      'applied receipt was superseded',
    )
    if (op === 'rollback') {
      const revised = next(o.revision)
      o.state = c.before
      o.revision = revised
      c.phase = 'undone'
    } else if (op === 'publish') {
      c.phase = 'published'
      o.reservation = null
    }
  }
  return freeze({
    cells: cellViews(c.after),
    view: view(c.after),
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}
function plan(owner: OriginalAnimationScheduler): OriginalAnimationSchedulerPlan {
  const o = owned(owner)
  quiescent(o)
  const token = freeze({}),
    before = o.state,
    revision = o.revision,
    weak = new WeakRef(owner)
  o.reservation = token
  let state = before,
    active = true
  const access = (): { owner: OriginalAnimationScheduler; o: Owner } => {
    check(active, 'plan was sealed or discarded')
    const target = apply(deref, weak, []) as OriginalAnimationScheduler | undefined
    check(target, 'scheduler owner expired')
    const current = owned(target)
    check(
      current.reservation === token && current.state === before && current.revision === revision,
      'plan was superseded',
    )
    return { owner: target, o: current }
  }
  const readCell = (key: OriginalAnimationCellKey): Cell => keyCell(access().owner, state, key)
  return freeze({
    allocate(kind: OriginalAnimationLane, id: string): OriginalAnimationCellKey | null {
      const a = access()
      kind = lane(kind)
      id = subject(id)
      let at = 0,
        slot = 0
      while (at < state.cells.length && state.cells[at]!.slot === slot) {
        slot++
        at++
      }
      if (slot === CAPACITY) return null
      const generation = next(state.slotGenerations[slot]!),
        serial = state.nextAllocationSerial
      next(serial)
      const k = mint(a.owner, a.o),
        cell = freeze({
          key: k.key,
          nonce: k.nonce,
          slot,
          generation,
          allocationSerial: serial,
          lane: kind,
          subject: id,
        }),
        gs = copied(state.slotGenerations)
      gs[slot] = generation
      const bank = copied(state.physicalScratch),
        prior = bank[slot]!
      bank[slot] = freeze({ ...prior, path: freeze({ ...prior.path, ownerDepth: -1, maximumSteps: 0 }) })
      state = freeze({
        ...state,
        nextAllocationSerial: serial + 1,
        slotGenerations: freeze(gs),
        physicalScratch: freeze(bank),
        cells: inserted(state.cells, at, cell),
      })
      return k.key
    },
    cell(key: OriginalAnimationCellKey) {
      return cellView(readCell(key))
    },
    cells(id?: string) {
      access()
      return cellViews(state, id)
    },
    readScratch(key: OriginalAnimationCellKey) {
      return state.physicalScratch[readCell(key).slot]!
    },
    stageKnockdownScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(
        c.lane === 'knockdown' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected knockdown event required for scratch write',
      )
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(
        c.lane === 'run' ||
          c.lane === 'heal' ||
          c.lane === 'attack' ||
          c.lane === 'pc-move' ||
          (c.lane === 'pc-turn' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c)),
        'actual Run/Heal/Attack/PC-move or selected PC-turn path scratch required',
      )
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageProjectileScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(c.lane === 'projectile', 'actual projectile scratch allocation required')
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageDamageScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(c.lane === 'damage', 'actual native damage scratch allocation required')
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stagePortalScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(
        c.lane === 'portal' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected Portal scratch allocation required',
      )
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageItemUseScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void {
      const c = readCell(key)
      check(
        c.lane === 'item-use' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected item-use scratch allocation required',
      )
      const scratch = parsedScratch(value),
        bank = copied(state.physicalScratch)
      bank[c.slot] = scratch
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageFidgetFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void {
      const c = readCell(key),
        event = state.inFlight
      check(
        c.lane === 'fidget' && state.phase === 'pumping' && event && matches(event, c),
        'actual selected fidget event required for interval write',
      )
      const interval = bounded(frameIntervalMs, 0xffffffff),
        before = state.physicalScratch[c.slot]!,
        bank = copied(state.physicalScratch)
      bank[c.slot] = freeze({ ...before, frameIntervalMs: interval })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageStunFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void {
      const c = readCell(key),
        event = state.inFlight
      check(
        c.lane === 'stun' && state.phase === 'pumping' && event && matches(event, c),
        'actual selected stun event required for interval write',
      )
      const interval = bounded(frameIntervalMs, 0xffffffff),
        before = state.physicalScratch[c.slot]!,
        bank = copied(state.physicalScratch)
      bank[c.slot] = freeze({ ...before, frameIntervalMs: interval })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageDeathFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void {
      const c = readCell(key),
        event = state.inFlight
      check(
        c.lane === 'death' && state.phase === 'pumping' && event && matches(event, c),
        'actual selected death event required for interval write',
      )
      const interval = bounded(frameIntervalMs, 0xffffffff),
        before = state.physicalScratch[c.slot]!,
        bank = copied(state.physicalScratch)
      bank[c.slot] = freeze({ ...before, frameIntervalMs: interval })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    stageBloodFrameInterval(key: OriginalAnimationCellKey, frameIntervalMs: number): void {
      const c = readCell(key),
        event = state.inFlight
      check(
        c.lane === 'blood' && state.phase === 'pumping' && event && matches(event, c),
        'actual selected blood event required for interval write',
      )
      const interval = bounded(frameIntervalMs, 0xffffffff),
        before = state.physicalScratch[c.slot]!,
        bank = copied(state.physicalScratch)
      bank[c.slot] = freeze({ ...before, frameIntervalMs: interval })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    schedule(key: OriginalAnimationCellKey, dueNative: number, route: 'native' | 'immediate' = 'native'): number {
      const c = readCell(key)
      bounded(dueNative)
      check(route === 'native' || route === 'immediate', 'explicit native or immediate insertion required')
      check(eventCount(state) < EVENT_CAPACITY, 'live event capacity4096 exhausted')
      const eventId = state.nextEventId
      next(eventId)
      const scheduled = next(state.scheduled),
        event = freeze({
          eventId,
          slot: c.slot,
          generation: c.generation,
          allocationSerial: c.allocationSerial,
          dueNative,
        })
      state =
        state.phase === 'pumping' && route === 'native'
          ? freeze({ ...state, nextEventId: eventId + 1, scheduled, pending: insertEvent(state.pending, event) })
          : freeze({ ...state, nextEventId: eventId + 1, scheduled, main: insertEvent(state.main, event) })
      conservation(state)
      return eventId
    },
    cancelEvents(key: OriginalAnimationCellKey): number {
      const c = readCell(key),
        main: OriginalAnimationSavedEvent[] = [],
        pending: OriginalAnimationSavedEvent[] = []
      let count = 0
      for (let i = 0; i < state.main.length; i++) {
        const e = state.main[i]!
        if (matches(e, c)) count++
        else append(main, e)
      }
      for (let i = 0; i < state.pending.length; i++) {
        const e = state.pending[i]!
        if (matches(e, c)) count++
        else append(pending, e)
      }
      const cancelled = bounded(state.cancelled + count)
      state = freeze({ ...state, main: freeze(main), pending: freeze(pending), cancelled })
      conservation(state)
      return count
    },
    resetFidgetPathOnTerminate(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        c.lane === 'fidget' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected fidget termination required',
      )
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({
        ...prior,
        path: freeze({ ...prior.path, ownerDepth: -1, flags: (prior.path.flags | 1) >>> 0 }),
      })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    resetStunPathOnTerminate(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        c.lane === 'stun' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected stun termination required',
      )
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({
        ...prior,
        path: freeze({ ...prior.path, ownerDepth: -1, flags: (prior.path.flags | 1) >>> 0 }),
      })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    resetDeathPathOnTerminate(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        c.lane === 'death' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected death termination required',
      )
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({
        ...prior,
        path: freeze({ ...prior.path, ownerDepth: -1, flags: (prior.path.flags | 1) >>> 0 }),
      })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    resetBloodPathOnTerminate(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        c.lane === 'blood' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected blood termination required',
      )
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({
        ...prior,
        path: freeze({ ...prior.path, ownerDepth: -1, flags: (prior.path.flags | 1) >>> 0 }),
      })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    resetBloodPathOnPop(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        c.lane === 'blood' && state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'actual selected blood termination required',
      )
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({ ...prior, path: freeze({ ...prior.path, maximumSteps: 0 }) })
      state = freeze({ ...state, physicalScratch: freeze(bank) })
    },
    release(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(!state.inFlight || !matches(state.inFlight, c), 'finish in-flight event before release')
      for (let i = 0; i < state.main.length; i++)
        check(!matches(state.main[i]!, c), 'cancel main events before release')
      for (let i = 0; i < state.pending.length; i++)
        check(!matches(state.pending[i]!, c), 'cancel pending events before release')
      const bank = copied(state.physicalScratch),
        prior = bank[c.slot]!
      bank[c.slot] = freeze({ ...prior, path: freeze({ ...prior.path, flags: 1 }) })
      let at = 0
      while (state.cells[at] !== c) at++
      state = freeze({ ...state, cells: without(state.cells, at), physicalScratch: freeze(bank) })
    },
    advanceClock(elapsedMs: number, paused: boolean): OriginalAnimationClock {
      access()
      check(state.phase === 'idle', 'clock acceptance cannot nest inside a pump')
      bounded(elapsedMs)
      check(typeof paused === 'boolean', 'explicit pause required')
      if (!paused) {
        const elapsed = bounded(elapsedMs + state.pumpRemainder),
          clockNative = bounded(state.clockNative + (elapsed > 4 ? Math.min(elapsed, 250) * 8 : 0))
        state = freeze({ ...state, clockNative, pumpRemainder: elapsed > 4 ? 0 : elapsed })
      }
      return clock(state)
    },
    beginPump(): void {
      access()
      check(
        state.phase === 'idle' && state.pending.length === 0 && state.inFlight === null,
        'pump already active or unmerged',
      )
      state = freeze({ ...state, phase: 'pumping' })
    },
    peekDue() {
      access()
      return peek(state)
    },
    takeDue(expectedEventId: number): OriginalAnimationDispatch {
      access()
      check(state.phase === 'pumping', 'take requires an active pump')
      bounded(expectedEventId)
      if (state.inFlight) {
        check(state.inFlight.eventId === expectedEventId, 'another event is in flight')
        return dispatch(state, state.inFlight, true)
      }
      check(state.pumpEvents < 501, 'clock2 event budget501 exhausted; finish pump without clearing due nodes')
      const event = state.main[0]
      check(
        event && event.eventId === expectedEventId && event.dueNative <= state.clockNative,
        'expected due MAIN head required',
      )
      state = freeze({ ...state, main: without(state.main, 0), inFlight: event })
      conservation(state)
      return dispatch(state, event, false)
    },
    finishEvent(key: OriginalAnimationCellKey): void {
      const c = readCell(key)
      check(
        state.phase === 'pumping' && state.inFlight && matches(state.inFlight, c),
        'exact in-flight allocation required',
      )
      state = freeze({
        ...state,
        inFlight: null,
        pumpEvents: bounded(state.pumpEvents + 1, 501),
        consumed: next(state.consumed),
      })
      conservation(state)
    },
    finishPump(): Readonly<{ events: number; budgetExhausted: boolean }> {
      access()
      check(state.phase === 'pumping' && state.inFlight === null, 'finish in-flight callback before pump')
      check(
        !state.main[0] || state.main[0].dueNative > state.clockNative || state.pumpEvents === 501,
        'due MAIN events remain',
      )
      const result = freeze({ events: state.pumpEvents, budgetExhausted: state.pumpEvents === 501 })
      let main = state.main
      for (let i = 0; i < state.pending.length; i++) main = insertEvent(main, state.pending[i]!)
      state = freeze({ ...state, phase: 'idle', main, pending: freeze([]), pumpEvents: 0 })
      conservation(state)
      return result
    },
    view() {
      access()
      return view(state)
    },
    snapshot() {
      access()
      return snapshot(state)
    },
    seal() {
      const a = access()
      conservation(state)
      active = false
      return receipt(a.owner, { token, before, after: state, revision, appliedRevision: null, phase: 'prepared' })
    },
    discard() {
      if (!active) return
      const target = apply(deref, weak, []) as OriginalAnimationScheduler | undefined,
        existing = target ? (apply(weakGet, owners, [target]) as Owner | undefined) : undefined
      if (!existing || existing.disposed) {
        active = false
        return
      }
      const a = access()
      active = false
      a.o.reservation = null
    },
  })
}
/** One authoritative owner must compose this leaf with its real Script/world
 * participants. Pump flag and in-flight event survive intermediate commits;
 * a native callback must finish before another MAIN head is selected. Ordinary
 * callback insertion is PENDING; explicit immediate insertion bypasses it.
 * A completed pump merges PENDING heads before equal MAIN deadlines, preserving
 * the native double inversion. No sorting by event identity is substituted.
 * This clock2-only pump starts its processed-event count at0; native45B370
 * shares that counter across three domains. The501-completion retained-node
 * bound here is a clock2-only modern host policy: prior-domain work is absent.
 * Native45CC10 formats/logs the copied event; it does not clear queued nodes.
 * Paused clock acceptance is the modern Source policy (clock AND remainder
 * freeze); it does not claim the retail TimeEvent pause-loop policy. */
export default class OriginalAnimationScheduler {
  constructor() {
    apply(weakSet, owners, [
      this,
      { state: initial(), revision: 0, nextNonce: 1, reservation: null, disposed: false } satisfies Owner,
    ])
  }
  begin(): OriginalAnimationSchedulerPlan {
    return plan(this)
  }
  readClock(): OriginalAnimationClock {
    const o = owned(this)
    quiescent(o)
    return clock(o.state)
  }
  readView(): OriginalAnimationSchedulerView {
    const o = owned(this)
    quiescent(o)
    return view(o.state)
  }
  peekDue(): OriginalAnimationDispatch | null {
    const o = owned(this)
    quiescent(o)
    return peek(o.state)
  }
  cells(selected?: string): readonly OriginalAnimationCellView[] {
    const o = owned(this)
    quiescent(o)
    return cellViews(o.state, selected)
  }
  snapshot(): OriginalAnimationSchedulerSnapshot {
    const o = owned(this)
    quiescent(o)
    return snapshot(o.state)
  }
  checkpoint(): OriginalAnimationSchedulerCheckpoint {
    const o = owned(this)
    quiescent(o)
    return checkpoint(o.state)
  }
  prepareRestore(input: unknown): PreparedOriginalAnimationScheduler {
    const o = owned(this)
    quiescent(o)
    snapshot(o.state)
    const after = parsed(this, o, input),
      token = freeze({})
    o.reservation = token
    return receipt(this, {
      token,
      before: o.state,
      after,
      revision: o.revision,
      appliedRevision: null,
      phase: 'prepared',
    })
  }
  prepareCheckpointRestore(input: unknown): PreparedOriginalAnimationScheduler {
    const o = owned(this)
    quiescent(o)
    checkpoint(o.state)
    const after = parsedCheckpoint(this, o, input),
      token = freeze({})
    o.reservation = token
    return receipt(this, {
      token,
      before: o.state,
      after,
      revision: o.revision,
      appliedRevision: null,
      phase: 'prepared',
    })
  }
  dispose(): void {
    const o = owned(this)
    o.disposed = true
    o.reservation = null
    o.state = initial()
  }
}
const begin = OriginalAnimationScheduler.prototype.begin,
  readClock = OriginalAnimationScheduler.prototype.readClock,
  readView = OriginalAnimationScheduler.prototype.readView,
  readCells = OriginalAnimationScheduler.prototype.cells,
  readDue = OriginalAnimationScheduler.prototype.peekDue,
  readSnapshot = OriginalAnimationScheduler.prototype.snapshot,
  readCheckpoint = OriginalAnimationScheduler.prototype.checkpoint,
  restore = OriginalAnimationScheduler.prototype.prepareRestore,
  restoreCheckpoint = OriginalAnimationScheduler.prototype.prepareCheckpointRestore,
  dispose = OriginalAnimationScheduler.prototype.dispose
export function beginOriginalAnimationScheduler(owner: OriginalAnimationScheduler): OriginalAnimationSchedulerPlan {
  return apply(begin, owner, [])
}
export function readOriginalAnimationSchedulerClock(owner: OriginalAnimationScheduler): OriginalAnimationClock {
  return apply(readClock, owner, [])
}
export function readOriginalAnimationSchedulerView(owner: OriginalAnimationScheduler): OriginalAnimationSchedulerView {
  return apply(readView, owner, [])
}
export function readOriginalAnimationSchedulerCells(
  owner: OriginalAnimationScheduler,
  selected?: string,
): readonly OriginalAnimationCellView[] {
  return apply(readCells, owner, [selected])
}
export function peekOriginalAnimationSchedulerDue(owner: OriginalAnimationScheduler): OriginalAnimationDispatch | null {
  return apply(readDue, owner, [])
}
export function snapshotOriginalAnimationScheduler(
  owner: OriginalAnimationScheduler,
): OriginalAnimationSchedulerSnapshot {
  return apply(readSnapshot, owner, [])
}
export function prepareOriginalAnimationSchedulerRestore(
  owner: OriginalAnimationScheduler,
  input: unknown,
): PreparedOriginalAnimationScheduler {
  return apply(restore, owner, [input])
}
export function checkpointOriginalAnimationScheduler(
  owner: OriginalAnimationScheduler,
): OriginalAnimationSchedulerCheckpoint {
  return apply(readCheckpoint, owner, [])
}
export function prepareOriginalAnimationSchedulerCheckpointRestore(
  owner: OriginalAnimationScheduler,
  input: unknown,
): PreparedOriginalAnimationScheduler {
  return apply(restoreCheckpoint, owner, [input])
}
export function disposeOriginalAnimationScheduler(owner: OriginalAnimationScheduler): void {
  apply(dispose, owner, [])
}
