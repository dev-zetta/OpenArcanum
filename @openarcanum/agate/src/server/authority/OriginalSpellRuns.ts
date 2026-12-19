// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'

/** Detached native reference fields only; never an object/registry capability. */
export type OriginalSpellRunReference = OriginalNotificationReference
export interface OriginalSpellRunFields {
  readonly definitionId: number
  readonly action: number
  readonly flags: number
  readonly sourceType: number
  readonly itemTriggerMask: number
  readonly source: OriginalSpellRunReference
  readonly parent: OriginalSpellRunReference
  readonly target: OriginalSpellRunReference
  readonly attacker: OriginalSpellRunReference
  /** Native LOCATION words captured while the source still exists. */
  readonly sourceLocation: OriginalObjectHandle
  readonly objectList: readonly OriginalSpellRunReference[]
  readonly summonedList: readonly OriginalSpellRunReference[]
}
export interface OriginalSpellRunRecord extends OriginalSpellRunFields {
  readonly id: number
  /** Modern ABA fence, not a native run field. */
  readonly generation: number
}
export interface OriginalSpellRunSavedRecord extends OriginalSpellRunFields {
  readonly id: number
}
/** Private modern checkpoint image of modeled fields, not a native save ABI.
 * Inactive cells retain bytes which later native-style allocation reuses. */
export interface OriginalSpellRunsSnapshot {
  readonly version: 1
  readonly profile: 'original-spell-runs-v1'
  readonly activeCount: number
  readonly cells: readonly OriginalSpellRunSavedRecord[]
}
export interface OriginalSpellRunKey {
  readonly profile: 'data-only-original-spell-run-v1'
  readonly epoch: number
  readonly slot: number
  readonly generation: number
}
export interface OriginalSpellRunRecoverySlot {
  readonly role: 'source' | 'parent' | 'target' | 'object' | 'summoned'
  readonly index: number
  readonly reference: OriginalSpellRunReference
}
export interface OriginalSpellRunRecoveryPlan {
  readonly key: OriginalSpellRunKey
  readonly slots: readonly OriginalSpellRunRecoverySlot[]
}
export interface OriginalSpellRunRecoveryResult {
  readonly slot: OriginalSpellRunRecoverySlot
  readonly valid: boolean
  readonly currentHandle: OriginalObjectHandle
}
export interface OriginalSpellRunDetachPlan {
  readonly matches: readonly OriginalSpellRunRecoveryPlan[]
}
export interface OriginalSpellRunEvent {
  /** Modern detached event identity, not an original queue pointer. */
  readonly id: number
  readonly type: number
  readonly runId: number
  readonly mode: number
}
/** Data-only ordered writes. expectedSlot binds the caller's preceding capture
 * plan to the actual first-free cell; it grants no source/object authority. */
export type OriginalSpellRunBatchOperation =
  | { readonly kind: 'allocate'; readonly expectedSlot: number; readonly fields: OriginalSpellRunFields }
  | {
      readonly kind: 'replace'
      readonly key: OriginalSpellRunKey | { readonly allocation: number }
      readonly fields: OriginalSpellRunFields
    }
  | { readonly kind: 'retire'; readonly target: OriginalSpellRunKey | { readonly allocation: number } }
export interface PreparedOriginalSpellRuns<Result> {
  readonly result: Result
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export class OriginalSpellRunsError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_RUNS'
  constructor(detail: string) {
    super(`Original spell runs: ${detail}`)
    this.name = 'OriginalSpellRunsError'
  }
}
export const ORIGINAL_SPELL_RUN_LIMITS = Object.freeze({ slots: 512, listNodes: 100000, events: 100000 })
const fail = (detail: string): never => {
  throw new OriginalSpellRunsError(detail)
}
const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
const uint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
function data(input: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== keys.length ||
    Reflect.ownKeys(input).some(k => typeof k !== 'string' || !keys.includes(k))
  )
    return fail('exact plain own-data fields required')
  const row: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(input, key)!
    if (!Object.hasOwn(d, 'value')) return fail('accessors are unsupported')
    row[key] = d.value
  }
  return row
}
function array(input: unknown, maximum: number): readonly unknown[] {
  if (!Array.isArray(input) || types.isProxy(input) || Object.getPrototypeOf(input) !== Array.prototype)
    return fail('bounded dense own-data array required')
  const n: unknown = Object.getOwnPropertyDescriptor(input, 'length')?.value
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > maximum || Reflect.ownKeys(input).length !== n + 1)
    return fail('bounded dense own-data array required')
  const result: unknown[] = []
  for (let i = 0; i < n; i++) {
    const d = Object.getOwnPropertyDescriptor(input, String(i))
    if (!d || !Object.hasOwn(d, 'value')) return fail('array entries must be own data')
    result.push(d.value)
  }
  return result
}
const NULL_HANDLE = Object.freeze({ low: 0, high: 0 })
const NULL_REFERENCE = copyOriginalNotificationReference({
  currentHandle: NULL_HANDLE,
  saved: { rawObjectId: '00'.repeat(24), location: NULL_HANDLE, mapId: 0, reservedTail: '00000000' },
})
const sameHandle = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
function handle(input: unknown): OriginalObjectHandle {
  const row = data(input, ['low', 'high'])
  if (!uint(row.low) || !uint(row.high)) return fail('unsigned handle words required')
  return Object.freeze({ low: row.low, high: row.high })
}
function references(input: unknown): readonly OriginalSpellRunReference[] {
  return Object.freeze(array(input, ORIGINAL_SPELL_RUN_LIMITS.listNodes).map(copyOriginalNotificationReference))
}
function fields(input: unknown): OriginalSpellRunFields {
  const row = data(input, [
    'definitionId',
    'action',
    'flags',
    'sourceType',
    'itemTriggerMask',
    'source',
    'parent',
    'target',
    'attacker',
    'sourceLocation',
    'objectList',
    'summonedList',
  ])
  if (
    !sint(row.definitionId) ||
    !sint(row.action) ||
    !uint(row.flags) ||
    !sint(row.sourceType) ||
    !uint(row.itemTriggerMask)
  )
    return fail('native signed fields and unsigned flags/mask required')
  return Object.freeze({
    definitionId: row.definitionId,
    action: row.action,
    flags: row.flags,
    sourceType: row.sourceType,
    itemTriggerMask: row.itemTriggerMask,
    source: copyOriginalNotificationReference(row.source),
    parent: copyOriginalNotificationReference(row.parent),
    target: copyOriginalNotificationReference(row.target),
    attacker: copyOriginalNotificationReference(row.attacker),
    sourceLocation: handle(row.sourceLocation),
    objectList: references(row.objectList),
    summonedList: references(row.summonedList),
  })
}
/** Strict detached data codec only; decoded cells never grant a run key. */
export function readOriginalSpellRunsSnapshot(input: unknown): OriginalSpellRunsSnapshot {
  const saved = data(input, ['version', 'profile', 'activeCount', 'cells'])
  if (
    saved.version !== 1 ||
    saved.profile !== 'original-spell-runs-v1' ||
    !uint(saved.activeCount) ||
    saved.activeCount > 512
  )
    return fail('snapshot profile or active count invalid')
  const raw = array(saved.cells, 512)
  if (raw.length !== 512) return fail('all512 retained cells are required')
  const cells = raw.map((value, slot) => {
    const { id, ...native } = data(value, [
      'id',
      'definitionId',
      'action',
      'flags',
      'sourceType',
      'itemTriggerMask',
      'source',
      'parent',
      'target',
      'attacker',
      'sourceLocation',
      'objectList',
      'summonedList',
    ])
    if (id !== -1 && id !== slot) return fail('saved cell ID must equal its slot or inactive sentinel')
    return Object.freeze({ ...fields(native), id })
  })
  const activeCount = cells.filter(row => row.id !== -1).length
  if (
    activeCount !== saved.activeCount ||
    cells.reduce((n, row) => n + row.objectList.length + row.summonedList.length, 0) >
      ORIGINAL_SPELL_RUN_LIMITS.listNodes
  )
    return fail('snapshot pool count or node budget invalid')
  return Object.freeze({ version: 1, profile: 'original-spell-runs-v1', activeCount, cells: Object.freeze(cells) })
}
function nullTag(ref: OriginalSpellRunReference, capture: boolean): OriginalSpellRunReference {
  return copyOriginalNotificationReference({
    currentHandle: NULL_HANDLE,
    saved: {
      rawObjectId: '0000' + ref.saved.rawObjectId.slice(4),
      location: capture ? NULL_HANDLE : ref.saved.location,
      mapId: capture ? 0 : ref.saved.mapId,
      reservedTail: ref.saved.reservedTail,
    },
  })
}
function empty(): OriginalSpellRunRecord {
  // Explicit modern empty modeled storage. No claim about native pool initialization,
  // unmodeled struct bytes, ObjectID authority or native save serialization.
  return Object.freeze({
    id: -1,
    generation: 0,
    definitionId: 0,
    action: 0,
    flags: 0,
    sourceType: -1,
    itemTriggerMask: 0,
    source: NULL_REFERENCE,
    parent: NULL_REFERENCE,
    target: NULL_REFERENCE,
    attacker: NULL_REFERENCE,
    sourceLocation: NULL_HANDLE,
    objectList: Object.freeze([]),
    summonedList: Object.freeze([]),
  })
}
interface State {
  readonly cells: readonly OriginalSpellRunRecord[]
  readonly activeCount: number
}
interface Plan {
  readonly state: State
  readonly revision: number
  readonly epoch: number
  readonly key: OriginalSpellRunKey
}
interface Candidate {
  readonly before: State
  readonly after: State
  readonly revision: number
  readonly epoch: number
  appliedRevision?: number
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' | 'expired'
}
type Step = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'
function prepared<T>(
  owner: WeakRef<OriginalSpellRuns>,
  review: (this: OriginalSpellRuns, candidate: Candidate, step: Step) => void,
  candidate: Candidate,
  result: T,
): PreparedOriginalSpellRuns<T> {
  const step = (kind: Step) => {
    const live = owner.deref()
    if (!live) return fail('kernel expired')
    review.call(live, candidate, kind)
  }
  return Object.freeze({
    result,
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}
/** Pure modeled pool transitions from accepted455740/455820/4558D0/455960/
 *4574D0/457530. Callers supply complete ordered recovery RESULTS; no resolver,
 *Begin/AP/resource/scheduler/list-free/world callback is executed here.
 * Candidates and keys are modern process-local fences, never native authority.
 */
export default class OriginalSpellRuns {
  #state: State = Object.freeze({ cells: Object.freeze(Array.from({ length: 512 }, empty)), activeCount: 0 })
  #epoch = 1
  #revision = 0
  #nextGeneration = 1
  #disposed = false
  #keys = new WeakMap<object, { epoch: number; slot: number; generation: number }>()
  #plans = new WeakMap<object, Plan>()
  #detach = new WeakMap<object, { state: State; revision: number; epoch: number }>()
  #live(): void {
    if (this.#disposed) fail('kernel disposed')
  }
  #key(key: OriginalSpellRunKey): OriginalSpellRunRecord {
    this.#live()
    const proof = key && typeof key === 'object' ? this.#keys.get(key) : undefined
    if (!proof || proof.epoch !== this.#epoch) return fail('foreign, cloned or expired run key')
    const row = this.#state.cells[proof.slot]!
    if (row.id !== proof.slot || row.generation !== proof.generation)
      return fail('run allocation was retired or replaced')
    return row
  }
  #mint(slot: number, generation: number): OriginalSpellRunKey {
    const key = Object.freeze({
      profile: 'data-only-original-spell-run-v1' as const,
      epoch: this.#epoch,
      slot,
      generation,
    })
    this.#keys.set(key, { epoch: this.#epoch, slot, generation })
    return key
  }
  #make<T>(cells: readonly OriginalSpellRunRecord[], activeCount: number, result: T): PreparedOriginalSpellRuns<T> {
    const nodes = cells.reduce((n, row) => n + row.objectList.length + row.summonedList.length, 0)
    if (nodes > ORIGINAL_SPELL_RUN_LIMITS.listNodes || cells.filter(r => r.id !== -1).length !== activeCount)
      return fail('bounded pool invariant failed')
    const after = Object.freeze({ cells: Object.freeze(cells.slice()), activeCount })
    return prepared(
      new WeakRef(this),
      this.#step,
      { before: this.#state, after, epoch: this.#epoch, revision: this.#revision, phase: 'prepared' },
      result,
    )
  }
  #step(candidate: Candidate, action: Step): void {
    this.#live()
    if (action === 'discard') {
      if (candidate.phase === 'applied') return fail('applied candidate must be undone or published before discard')
      candidate.phase = 'discarded'
      return
    }
    if (action === 'rollback' && candidate.phase === 'prepared') {
      if (
        candidate.epoch !== this.#epoch ||
        candidate.revision !== this.#revision ||
        candidate.before !== this.#state
      ) {
        candidate.phase = 'expired'
        return fail('prepared rollback epoch or revision expired')
      }
      candidate.phase = 'undone'
      return
    }
    const before = action === 'preflightApply' || action === 'apply',
      expectedPhase = before ? 'prepared' : 'applied'
    if (
      candidate.phase !== expectedPhase ||
      candidate.epoch !== this.#epoch ||
      this.#state !== (before ? candidate.before : candidate.after) ||
      this.#revision !== (before ? candidate.revision : candidate.appliedRevision)
    ) {
      candidate.phase = 'expired'
      return fail('candidate phase, epoch or revision expired')
    }
    if (action === 'apply') {
      this.#state = candidate.after
      candidate.appliedRevision = ++this.#revision
      candidate.phase = 'applied'
    } else if (action === 'rollback') {
      this.#state = candidate.before
      this.#revision++
      candidate.phase = 'undone'
    } else if (action === 'publish') candidate.phase = 'published'
  }
  read(key: OriginalSpellRunKey): OriginalSpellRunRecord {
    return this.#key(key)
  }
  inspect(): {
    readonly format: 'original-spell-runs-inspection'
    readonly epoch: number
    readonly revision: number
    readonly activeCount: number
    readonly cells: readonly OriginalSpellRunRecord[]
  } {
    this.#live()
    return Object.freeze({
      format: 'original-spell-runs-inspection',
      epoch: this.#epoch,
      revision: this.#revision,
      activeCount: this.#state.activeCount,
      cells: this.#state.cells,
    })
  }
  snapshot(): OriginalSpellRunsSnapshot {
    this.#live()
    return Object.freeze({
      version: 1,
      profile: 'original-spell-runs-v1',
      activeCount: this.#state.activeCount,
      cells: Object.freeze(this.#state.cells.map(({ generation: _generation, ...row }) => Object.freeze(row))),
    })
  }
  /** Restore data only. The world owner separately authenticates every active
   * source/actor/reference and goal binding. Keys reserve fresh generations;
   * rollback restores prior keys while these candidate keys become unusable. */
  prepareRestore(input: unknown): PreparedOriginalSpellRuns<readonly OriginalSpellRunKey[]> {
    this.#live()
    const saved = readOriginalSpellRunsSnapshot(input),
      rows = saved.cells,
      activeCount = saved.activeCount
    if (this.#nextGeneration + activeCount > Number.MAX_SAFE_INTEGER) return fail('modern generation exhausted')
    const keys: OriginalSpellRunKey[] = []
    const cells = rows.map((row, slot) => {
      const generation = row.id === -1 ? 0 : this.#nextGeneration++
      if (row.id !== -1) keys.push(this.#mint(slot, generation))
      return Object.freeze({ ...row, generation })
    })
    return this.#make(cells, activeCount, Object.freeze(keys))
  }
  prepareAllocate(): PreparedOriginalSpellRuns<OriginalSpellRunKey> {
    this.#live()
    const slot = this.#state.cells.findIndex(row => row.id === -1)
    if (slot < 0 || this.#nextGeneration >= Number.MAX_SAFE_INTEGER) return fail('bounded pool exhausted')
    const generation = this.#nextGeneration++,
      cells = this.#state.cells.slice()
    // Native allocator writes exactly id, flags=1 and action=0. Other modeled
    // fields survive reuse; generation is a separate modern reservation.
    cells[slot] = Object.freeze({ ...cells[slot]!, id: slot, generation, flags: 1, action: 0 })
    return this.#make(cells, this.#state.activeCount + 1, this.#mint(slot, generation))
  }
  /** One atomic model candidate for a genuine host's already captured ordered
   * create/initialize/detach plan. No intermediate mutation, resolver or callback. */
  prepareBatch(input: readonly OriginalSpellRunBatchOperation[]): PreparedOriginalSpellRuns<{
    readonly allocated: readonly OriginalSpellRunKey[]
    readonly cells: readonly OriginalSpellRunRecord[]
    readonly activeCount: number
  }> {
    this.#live()
    const operations = array(input, 1024),
      cells = this.#state.cells.slice(),
      allocated: OriginalSpellRunKey[] = []
    let activeCount = this.#state.activeCount
    for (const value of operations) {
      const kind =
        value && typeof value === 'object' && !types.isProxy(value)
          ? Object.getOwnPropertyDescriptor(value, 'kind')
          : undefined
      if (!kind || !Object.hasOwn(kind, 'value')) return fail('exact batch operation kind required')
      if (kind.value === 'allocate') {
        const operation = data(value, ['kind', 'expectedSlot', 'fields']),
          slot = cells.findIndex(row => row.id === -1)
        if (slot < 0 || operation.expectedSlot !== slot || this.#nextGeneration >= Number.MAX_SAFE_INTEGER)
          return fail('batch first-free allocation plan changed or exhausted')
        const initial = fields(operation.fields),
          generation = this.#nextGeneration++
        // Native allocator's id/flags/action prefix precedes explicit initialized
        // fields. The outer facade owns those initialization facts/provenance.
        cells[slot] = Object.freeze({ ...initial, id: slot, generation })
        activeCount++
        allocated.push(this.#mint(slot, generation))
      } else if (kind.value === 'replace') {
        const operation = data(value, ['kind', 'key', 'fields']),
          target = operation.key
        const alias =
          target && typeof target === 'object' && !types.isProxy(target)
            ? Object.getOwnPropertyDescriptor(target, 'allocation')
            : undefined
        let key: OriginalSpellRunKey
        if (alias) {
          const row = data(target, ['allocation'])
          if (
            typeof row.allocation !== 'number' ||
            !Number.isInteger(row.allocation) ||
            row.allocation < 0 ||
            row.allocation >= allocated.length
          )
            return fail('batch allocation alias is invalid')
          key = allocated[row.allocation]!
        } else {
          key = target as OriginalSpellRunKey
          this.#key(key)
        }
        const working = cells[key.slot]!
        if (working.id !== key.slot || working.generation !== key.generation)
          return fail('batch replacement allocation changed')
        cells[key.slot] = Object.freeze({ ...fields(operation.fields), id: key.slot, generation: key.generation })
      } else if (kind.value === 'retire') {
        const operation = data(value, ['kind', 'target']),
          target = operation.target
        const alias =
          target && typeof target === 'object' && !types.isProxy(target)
            ? Object.getOwnPropertyDescriptor(target, 'allocation')
            : undefined
        let key: OriginalSpellRunKey
        if (alias) {
          const row = data(target, ['allocation'])
          if (
            typeof row.allocation !== 'number' ||
            !Number.isInteger(row.allocation) ||
            row.allocation < 0 ||
            row.allocation >= allocated.length
          )
            return fail('batch allocation alias is invalid')
          key = allocated[row.allocation]!
        } else {
          key = target as OriginalSpellRunKey
          this.#key(key)
        }
        const row = cells[key.slot]!
        if (row.id !== key.slot || row.generation !== key.generation)
          return fail('batch retire allocation was already retired or replaced')
        cells[key.slot] = Object.freeze({
          ...row,
          id: -1,
          flags: 0,
          source: nullTag(row.source, false),
          parent: nullTag(row.parent, false),
          objectList: Object.freeze([]),
          summonedList: Object.freeze([]),
        })
        activeCount--
      } else return fail('unsupported batch operation')
    }
    return this.#make(
      cells,
      activeCount,
      Object.freeze({ allocated: Object.freeze(allocated), cells: Object.freeze(cells.slice()), activeCount }),
    )
  }
  /** Explicit data initialization, not a claim that the native initializer or
   *all its field writers have been implemented. */
  prepareInitialize(
    key: OriginalSpellRunKey,
    input: OriginalSpellRunFields,
  ): PreparedOriginalSpellRuns<OriginalSpellRunKey> {
    const current = this.#key(key),
      replacement = fields(input),
      cells = this.#state.cells.slice()
    cells[key.slot] = Object.freeze({ ...replacement, id: current.id, generation: current.generation })
    return this.#make(cells, this.#state.activeCount, key)
  }
  recoveryPlan(key: OriginalSpellRunKey): OriginalSpellRunRecoveryPlan {
    const row = this.#key(key),
      slots: OriginalSpellRunRecoverySlot[] = []
    const append = (role: OriginalSpellRunRecoverySlot['role'], index: number, reference: OriginalSpellRunReference) =>
      slots.push(Object.freeze({ role, index, reference }))
    append('source', 0, row.source)
    append('parent', 0, row.parent)
    append('target', 0, row.target)
    row.objectList.forEach((ref, i) => append('object', i, ref))
    row.summonedList.forEach((ref, i) => append('summoned', i, ref))
    const plan = Object.freeze({ key, slots: Object.freeze(slots) })
    this.#plans.set(plan, { state: this.#state, revision: this.#revision, epoch: this.#epoch, key })
    return plan
  }
  #recover(
    plan: OriginalSpellRunRecoveryPlan,
    input: readonly OriginalSpellRunRecoveryResult[],
  ): { record: OriginalSpellRunRecord; valid: boolean } {
    const proof = plan && typeof plan === 'object' ? this.#plans.get(plan) : undefined
    if (!proof || proof.epoch !== this.#epoch || proof.revision !== this.#revision || proof.state !== this.#state)
      return fail('foreign or stale recovery plan')
    const row = this.#key(proof.key),
      outcomes = array(input, ORIGINAL_SPELL_RUN_LIMITS.listNodes + 3)
    if (outcomes.length !== plan.slots.length)
      return fail('every ordered recovery result is required even after failure')
    let valid = true,
      source = row.source,
      parent = row.parent,
      target = row.target
    const objectList = row.objectList.slice(),
      summonedList = row.summonedList.slice()
    for (let i = 0; i < outcomes.length; i++) {
      const result = data(outcomes[i], ['slot', 'valid', 'currentHandle']),
        slot = plan.slots[i]!
      if (result.slot !== slot || typeof result.valid !== 'boolean')
        return fail('recovery result order/identity changed')
      const currentHandle = handle(result.currentHandle)
      // These are444020 outcomes, not notification5B620 validation. Its only
      // FALSE tail clears both words; recovered Off/Destroyed returnsTRUE+NULL.
      // The actual resolver and object authority remain outside this kernel.
      if (!result.valid && !sameHandle(currentHandle, NULL_HANDLE))
        return fail('failed444020 validation must clear its current handle')
      valid = result.valid && valid
      const ref = copyOriginalNotificationReference({ currentHandle, saved: slot.reference.saved })
      if (slot.role === 'source') source = ref
      else if (slot.role === 'parent') parent = ref
      else if (slot.role === 'target') target = ref
      else if (slot.role === 'object') objectList[slot.index] = ref
      else summonedList[slot.index] = ref
    }
    return {
      record: Object.freeze({
        ...row,
        source,
        parent,
        target,
        objectList: Object.freeze(objectList),
        summonedList: Object.freeze(summonedList),
      }),
      valid,
    }
  }
  prepareRecovery(
    plan: OriginalSpellRunRecoveryPlan,
    results: readonly OriginalSpellRunRecoveryResult[],
  ): PreparedOriginalSpellRuns<{ readonly key: OriginalSpellRunKey; readonly valid: boolean }> {
    this.#live()
    const recovered = this.#recover(plan, results),
      cells = this.#state.cells.slice()
    cells[plan.key.slot] = recovered.record
    return this.#make(cells, this.#state.activeCount, Object.freeze({ key: plan.key, valid: recovered.valid }))
  }
  detachPlan(input: OriginalObjectHandle): OriginalSpellRunDetachPlan {
    this.#live()
    const subject = handle(input),
      matches: OriginalSpellRunRecoveryPlan[] = []
    if (!sameHandle(subject, NULL_HANDLE))
      for (let slot = 0; slot < 512; slot++) {
        const row = this.#state.cells[slot]!
        if (
          row.id !== -1 &&
          (sameHandle(row.source.currentHandle, subject) || sameHandle(row.parent.currentHandle, subject))
        )
          matches.push(this.recoveryPlan(this.#mint(slot, row.generation)))
      }
    const plan = Object.freeze({ matches: Object.freeze(matches) })
    this.#detach.set(plan, { state: this.#state, revision: this.#revision, epoch: this.#epoch })
    return plan
  }
  prepareDetachConsumed(
    plan: OriginalSpellRunDetachPlan,
    input: readonly {
      readonly plan: OriginalSpellRunRecoveryPlan
      readonly results: readonly OriginalSpellRunRecoveryResult[]
    }[],
  ): PreparedOriginalSpellRuns<readonly { readonly key: OriginalSpellRunKey; readonly detached: boolean }[]> {
    this.#live()
    const proof = plan && typeof plan === 'object' ? this.#detach.get(plan) : undefined
    if (!proof || proof.epoch !== this.#epoch || proof.revision !== this.#revision || proof.state !== this.#state)
      return fail('foreign or stale consumed-source plan')
    const outcomes = array(input, 512),
      cells = this.#state.cells.slice(),
      changes: { readonly key: OriginalSpellRunKey; readonly detached: boolean }[] = []
    if (outcomes.length !== plan.matches.length) return fail('every matching run must be validated in slot order')
    for (let i = 0; i < outcomes.length; i++) {
      const outcome = data(outcomes[i], ['plan', 'results']),
        match = plan.matches[i]!
      if (outcome.plan !== match) return fail('consumed-source recovery order changed')
      const recovered = this.#recover(match, outcome.results as readonly OriginalSpellRunRecoveryResult[])
      cells[match.key.slot] = recovered.valid
        ? Object.freeze({ ...recovered.record, source: nullTag(recovered.record.source, true), sourceType: -1 })
        : recovered.record
      changes.push(Object.freeze({ key: match.key, detached: recovered.valid }))
    }
    return this.#make(cells, this.#state.activeCount, Object.freeze(changes))
  }
  prepareRetire(
    key: OriginalSpellRunKey,
    input: readonly OriginalSpellRunEvent[],
  ): PreparedOriginalSpellRuns<{
    readonly cancelledEvents: readonly OriginalSpellRunEvent[]
    readonly remainingEvents: readonly OriginalSpellRunEvent[]
    readonly releasedObjectList: readonly OriginalSpellRunReference[]
    readonly releasedSummonedList: readonly OriginalSpellRunReference[]
  }> {
    const row = this.#key(key),
      events: OriginalSpellRunEvent[] = [],
      ids = new Set<number>()
    for (const value of array(input, ORIGINAL_SPELL_RUN_LIMITS.events)) {
      const event = data(value, ['id', 'type', 'runId', 'mode'])
      if (
        typeof event.id !== 'number' ||
        !Number.isSafeInteger(event.id) ||
        event.id < 0 ||
        ids.has(event.id) ||
        !sint(event.type) ||
        !sint(event.runId) ||
        !sint(event.mode)
      )
        return fail('bounded unique detached event records required')
      ids.add(event.id)
      events.push(Object.freeze({ id: event.id, type: event.type, runId: event.runId, mode: event.mode }))
    }
    const matches = (event: OriginalSpellRunEvent) => event.type === 5 && event.runId === row.id && event.mode === 1
    const result = Object.freeze({
      cancelledEvents: Object.freeze(events.filter(matches)),
      remainingEvents: Object.freeze(events.filter(e => !matches(e))),
      releasedObjectList: row.objectList,
      releasedSummonedList: row.summonedList,
    })
    const cells = this.#state.cells.slice()
    cells[key.slot] = Object.freeze({
      ...row,
      id: -1,
      flags: 0,
      source: nullTag(row.source, false),
      parent: nullTag(row.parent, false),
      objectList: Object.freeze([]),
      summonedList: Object.freeze([]),
    })
    return this.#make(cells, this.#state.activeCount - 1, result)
  }
  reset(): void {
    this.#live()
    if (this.#epoch >= Number.MAX_SAFE_INTEGER) return fail('modern epoch exhausted')
    this.#epoch++
    this.#revision++
    this.#state = Object.freeze({ cells: Object.freeze(Array.from({ length: 512 }, empty)), activeCount: 0 })
    this.#keys = new WeakMap()
    this.#plans = new WeakMap()
    this.#detach = new WeakMap()
  }
  dispose(): void {
    if (!this.#disposed) {
      this.reset()
      this.#disposed = true
    }
  }
}
