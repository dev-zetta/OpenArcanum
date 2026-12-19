// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'
import {
  assertOriginalSpellGoalContent,
  type OriginalSpellGoalContent,
  type OriginalSpellGoalRow,
} from './OriginalSpellGoalContent'

export type OriginalSpellGoalObjects = readonly [
  OriginalNotificationReference,
  OriginalNotificationReference,
  OriginalNotificationReference,
  OriginalNotificationReference,
  OriginalNotificationReference,
]
export interface OriginalSpellGoalStart {
  /** Native first five object parameters: self,target,block,previous,parentObj.
   * parentObj is NOT the spell run's parent. Capture actual initialized fields. */
  readonly objects: OriginalSpellGoalObjects
  readonly spellRunId: number
  readonly capturedTargetLocation: OriginalObjectHandle
}
export interface OriginalSpellGoalFrame extends OriginalSpellGoalStart {
  readonly goal: 0x49 | 0x1b
  readonly state: number
  readonly flags: number
  readonly flagsData: number
  readonly overlays: readonly [number, number, number]
}
export interface OriginalSpellGoalKey {
  readonly profile: 'original-item-spell-goal-v1'
  readonly epoch: number
  readonly slot: number
  readonly generation: number
}
/** These delegates must STAGE effects in the caller's genuine transaction.
 * They must not mutate a live world or publish. On preparation failure the
 * caller aborts that transaction; on success it composes this receipt with its
 * resource/reference/animation participants, applies all, then publishes all.
 * No host is retained by a receipt. validate() must authenticate that draft,
 * actors, run and source content; these detached values confer no authority.
 * Compound boundaries name actual native work, not arbitrary address calls. */
export interface OriginalSpellGoalHost {
  validate(): void
  /** 44DD80, including ordered five-reference recovery and selector handling.
   * Preserve returned prefix updates even when valid is false. */
  recover(
    frame: OriginalSpellGoalFrame,
    row: OriginalSpellGoalRow | null,
  ): { readonly valid: boolean; readonly objects: OriginalSpellGoalObjects }
  isProne(self: OriginalNotificationReference): boolean
  isConcealed(self: OriginalNotificationReference): boolean
  spendActionPoints(self: OriginalNotificationReference, amount: 4): boolean
  chargeSpellRun(id: number): boolean
  /** 429BC0: self must be nonnull; NULL target returns true. For a nonnull
   * target reject flags&3, then perform its actual LOCATION read. */
  targetUsable(self: OriginalNotificationReference, target: OriginalNotificationReference): boolean
  validateSpellTarget(id: number): boolean
  /** Execute456D20. The selected profile requires the genuine empty1500 entry.
   * A nonempty result requires ordinary animation services and is rejected. */
  primaryCastingEffects(id: number): 'empty' | 'nonempty'
  projectileArt(id: number): number
  /** Execute456E00, including its actual empty1504 entry; not a skipped hook. */
  secondaryCastingEffects(id: number): void
  beginSpell(id: number): void
  removeOverlay(self: OriginalNotificationReference, kind: 6 | 7 | 8, index: number): void
  removeLight(self: OriginalNotificationReference, index: number): void
  cancelSpellRun(id: number): void
  /** 503E50/502C40/43EB30/430490, only when run.flags lacks200000. */
  resetActorAnimation(self: OriginalNotificationReference): void
  /** Actual423560 termination tail: native TB/AP tail where reached and
   *4B4320 conditional fidget. A backend must implement or reject its branches. */
  afterGoalTermination(self: OriginalNotificationReference): void
}
export interface OriginalSpellGoalTrace {
  readonly slot: number
  readonly goal: number
  readonly state: number
  readonly callback: number
  readonly result: boolean
}
export interface OriginalSpellGoalResult {
  readonly trace: readonly OriginalSpellGoalTrace[]
  readonly completed: readonly OriginalSpellGoalKey[]
}
export interface OriginalSpellGoalClock {
  readonly epoch: number
  readonly clockNative: number
  readonly pumpRemainder: number
}
/** The empty-clock reader additionally excludes every retained goal cell. */
export interface OriginalSpellGoalEmptyClock extends OriginalSpellGoalClock {}
/** Detached projection from the genuine controller; it grants no World lane. */
export interface OriginalSpellGoalSharedClock {
  readonly clockNative: number
  readonly pumpRemainder: number
}
export interface OriginalSpellGoalSharedAllocation {
  readonly slot: number
  readonly allocationSerial: number
}
export interface OriginalSpellGoalSavedSlot extends OriginalSpellGoalFrame {
  readonly slot: number
  readonly serial: number
  readonly dueNative: number | null
}
export interface OriginalSpellGoalSnapshot {
  readonly version: 1
  readonly profile: 'original-item-spell-goals-v1'
  readonly contentIdentity: string
  readonly clockNative: number
  readonly pumpRemainder: number
  /** In shared mode: max retained allocationSerial+1, or0 when empty.
   * This payload bound never owns common allocation or event insertion. */
  readonly serial: number
  readonly activeGoalCount: number
  /** Stable cell insertion order, not numeric slot order. The shared ledger
   * separately owns event order; standalone initial MAIN ties are newest first. */
  readonly slots: readonly OriginalSpellGoalSavedSlot[]
}
export interface PreparedOriginalSpellGoals<T> {
  readonly result: T
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export class OriginalSpellGoalError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_GOAL'
  constructor(detail: string) {
    super(`Original spell goals: ${detail}`)
    this.name = 'OriginalSpellGoalError'
  }
}
function fail(detail: string): never {
  throw new OriginalSpellGoalError(detail)
}
const uint = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 0xffffffff
const sint = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff
const safe = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
function data(input: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== keys.length
  )
    fail('exact ordinary own-data fields required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(input, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('own-data fields required')
    result[key] = d.value
  }
  return result
}
function array(input: unknown, maximum: number): readonly unknown[] {
  if (!Array.isArray(input) || types.isProxy(input) || Object.getPrototypeOf(input) !== Array.prototype)
    fail('bounded dense array required')
  const n: unknown = Object.getOwnPropertyDescriptor(input, 'length')?.value
  if (!safe(n) || n > maximum || Reflect.ownKeys(input).length !== n + 1) fail('bounded dense array required')
  const result: unknown[] = []
  for (let i = 0; i < n; i++) {
    const d = Object.getOwnPropertyDescriptor(input, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail('dense own-data array required')
    result.push(d.value)
  }
  return result
}
function sharedClock(input: OriginalSpellGoalSharedClock): OriginalSpellGoalSharedClock {
  const row = data(input, ['clockNative', 'pumpRemainder'])
  if (!safe(row.clockNative) || !safe(row.pumpRemainder) || row.pumpRemainder > 4)
    fail('shared clock projection invalid')
  return Object.freeze({ clockNative: row.clockNative, pumpRemainder: row.pumpRemainder })
}
function sharedSerial(slots: readonly Slot[]): number {
  // Legacy snapshot field only: the genuine ledger owns the retired high-water
  // and event insertion serial. This bound NEVER chooses a slot or event.
  return slots.reduce((bound, row) => Math.max(bound, row.serial + 1), 0)
}
function objects(input: unknown): OriginalSpellGoalObjects {
  const rows = array(input, 5)
  if (rows.length !== 5) fail('five native object parameters required')
  return Object.freeze(rows.map(copyOriginalNotificationReference)) as unknown as OriginalSpellGoalObjects
}
function location(input: unknown): OriginalObjectHandle {
  const row = data(input, ['low', 'high'])
  if (!uint(row.low) || !uint(row.high)) fail('unsigned LOCATION words required')
  return Object.freeze({ low: row.low, high: row.high })
}
function start(input: unknown): OriginalSpellGoalStart {
  const row = data(input, ['objects', 'spellRunId', 'capturedTargetLocation'])
  if (!sint(row.spellRunId) || row.spellRunId < 0 || row.spellRunId >= 512) fail('live spell run index required')
  return Object.freeze({
    objects: objects(row.objects),
    spellRunId: row.spellRunId,
    capturedTargetLocation: location(row.capturedTargetLocation),
  })
}
function sync<T>(call: () => T): T {
  const result = call()
  if (
    result &&
    (typeof result === 'object' || typeof result === 'function') &&
    typeof (result as { then?: unknown }).then === 'function'
  )
    fail('asynchronous host callback is unsupported')
  return result
}
function boolean(call: () => boolean): boolean {
  const result = sync(call)
  if (typeof result !== 'boolean') fail('boolean host result required')
  return result
}
function nothing(call: () => void): void {
  if (sync(call) !== undefined) fail('void host result required')
}
const isNull = (ref: OriginalNotificationReference) => ref.currentHandle.low === 0 && ref.currentHandle.high === 0
interface Slot extends OriginalSpellGoalFrame {
  readonly slot: number
  readonly serial: number
  readonly generation: number
  readonly dueNative: number | null
}
interface State {
  readonly epoch: number
  readonly clockNative: number
  readonly pumpRemainder: number
  readonly serial: number
  readonly slots: readonly Slot[]
}
interface Candidate {
  readonly before: State
  readonly after: State
  readonly revision: number
  appliedRevision?: number
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' | 'expired'
}
type Step = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'
const frame = (slot: Slot): OriginalSpellGoalFrame =>
  Object.freeze({
    goal: slot.goal,
    state: slot.state,
    flags: slot.flags,
    flagsData: slot.flagsData,
    overlays: slot.overlays,
    objects: slot.objects,
    spellRunId: slot.spellRunId,
    capturedTargetLocation: slot.capturedTargetLocation,
  })
const count = (content: OriginalSpellGoalContent, slots: readonly Slot[]) =>
  slots.filter(slot => {
    const d = content.goal(slot.goal)!
    return d.header[1]! > 1 && d.header[2] === 0 && !(d.header[4]! & 1) && !(slot.flagsData & 0x80)
  }).length
const parameterBindings = new Map<number, readonly [number, number, number]>([
  [0x429440, [1, -1, -1]],
  [0x429bb0, [0, 1, -1]],
  [0x4246c0, [-1, -1, -1]],
  [0x426f10, [0, -1, -1]],
  [0x426e80, [0, -1, -1]],
  [0x429b50, [0, 1, -1]],
  [0x429bc0, [0, 1, -1]],
  [0x431320, [0, -1, -1]],
  [0x429f00, [11, -1, -1]],
  [0x429c80, [11, -1, -1]],
  [0x431a40, [0, -1, -1]],
  [0x429cd0, [0, 11, 1]],
])
function binding(row: OriginalSpellGoalRow): void {
  const expected = parameterBindings.get(row.callback)
  if (!expected || row.params[0] !== expected[0] || row.params[1] !== expected[1] || row.argument !== expected[2])
    fail('unsupported callback parameter bindings')
}

/** Executable selected Item_Used goal lane, from strict423560/23D10,
 *44D730,455C30,436D50 and goal49/1B tables. This implements empty casting
 *ART entries and the real Begin callback, NOT generic projectile animation.
 * Initial216-cell storage and snapshot serialization are explicit modern
 * policies. Clock2 uses raw native animation units (8 per ordinary ms),
 * separate from SCR/game time and normalized visual-effect presentation. */
export default class OriginalSpellGoalEngine {
  #content: OriginalSpellGoalContent
  #state: State = Object.freeze({ epoch: 1, clockNative: 0, pumpRemainder: 0, serial: 0, slots: Object.freeze([]) })
  #revision = 0
  #nextGeneration = 1
  #nextEpoch = 2
  #disposed = false
  #preparing = false
  #callbackFrame: { slot: Slot; inventoryChanged: boolean } | null = null
  #sharedBound = false
  #keys = new WeakMap<object, { epoch: number; slot: number; generation: number }>()
  constructor(content: OriginalSpellGoalContent) {
    assertOriginalSpellGoalContent(content)
    this.#content = content
    this.#live()
  }
  #live(): void {
    if (this.#disposed) fail('engine disposed')
    assertOriginalSpellGoalContent(this.#content)
  }
  /** One-way bootstrap binding. No provider/callback or caller-selected skip.
   * Fresh-only admission also excludes an applied-but-unpublished old receipt. */
  bindSharedScheduler(): void {
    this.#live()
    if (
      this.#sharedBound ||
      this.#preparing ||
      this.#revision !== 0 ||
      this.#state.clockNative !== 0 ||
      this.#state.pumpRemainder !== 0 ||
      this.#state.slots.length !== 0
    )
      fail('shared binding requires a fresh empty quiescent engine')
    this.#sharedBound = true
    this.#revision++ // Expire previously prepared empty receipts.
  }
  #standalone(): void {
    this.#live()
    if (this.#sharedBound) fail('bound engine requires the shared scheduler')
  }
  #shared(): void {
    this.#live()
    if (!this.#sharedBound) fail('shared scheduler is not bound')
  }
  /** Passive policy join, including while a genuine candidate is prepared.
   * This engine creates only49/1B and its restore parser admits only49/1B.
   * It is not a global native goal-presence query or a snapshot approval. */
  assertSelectedGoalProfile(content: OriginalSpellGoalContent): void {
    this.#live()
    if (this.#content !== content) fail('goal policy belongs to another content owner')
    for (const slot of this.#state.slots)
      if (slot.goal !== 0x49 && slot.goal !== 0x1b) fail('foreign goal escaped the selected spell policy')
  }
  /** Actual committed cells; Casting additionally proves future/pending
   * starts and every authenticated restore use the same genuine parent. */
  assertActorSubjectExcluded(
    content: OriginalSpellGoalContent,
    parent: OriginalObjectHandle,
    excluded: OriginalObjectHandle,
  ): void {
    this.#live()
    if (this.#content !== content) fail('actor subject policy belongs to another content owner')
    for (const value of [parent, excluded])
      if (!value || !uint(value.low) || !uint(value.high) || (value.low === 0 && value.high === 0))
        fail('nonnull exact actor handles required')
    if (parent.low === excluded.low && parent.high === excluded.high) fail('spell parent actor is not excluded')
    for (const slot of this.#state.slots) {
      const self = slot.objects[0].currentHandle
      if (
        (slot.goal !== 0x49 && slot.goal !== 0x1b) ||
        self.low !== parent.low ||
        self.high !== parent.high ||
        (self.low === excluded.low && self.high === excluded.high)
      )
        fail('actual goal subject escaped the controlled spell parent')
    }
  }
  assertActorAbsent(content: OriginalSpellGoalContent, actor: OriginalObjectHandle): void {
    this.#live()
    if (
      this.#content !== content ||
      !actor ||
      !uint(actor.low) ||
      !uint(actor.high) ||
      (actor.low === 0 && actor.high === 0)
    )
      fail('actual nonnull actor and goal content required')
    for (const slot of this.#state.slots)
      for (const ref of slot.objects)
        if (ref.currentHandle.low === actor.low && ref.currentHandle.high === actor.high)
          fail('actor has an actual retained spell goal requiring cancellation')
  }
  #key(key: OriginalSpellGoalKey): Slot {
    this.#live()
    const proof = key && typeof key === 'object' ? this.#keys.get(key) : undefined
    const row =
      proof?.epoch === this.#state.epoch
        ? this.#state.slots.find(s => s.slot === proof.slot && s.generation === proof.generation)
        : undefined
    if (!row) fail('foreign, copied, retired or expired goal key')
    return row
  }
  #mint(state: State, row: Slot): OriginalSpellGoalKey {
    const key = Object.freeze({
      profile: 'original-item-spell-goal-v1' as const,
      epoch: state.epoch,
      slot: row.slot,
      generation: row.generation,
    })
    this.#keys.set(key, { epoch: key.epoch, slot: key.slot, generation: key.generation })
    return key
  }
  #make<T>(after: State, result: T): PreparedOriginalSpellGoals<T> {
    const candidate: Candidate = { before: this.#state, after, revision: this.#revision, phase: 'prepared' },
      owner = new WeakRef(this),
      review = this.#step
    const step = (action: Step) => {
      const live = owner.deref()
      if (!live) fail('engine expired')
      review.call(live, candidate, action)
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
  #step(c: Candidate, action: Step): void {
    this.#live()
    if (this.#preparing) fail('reentrant engine mutation')
    if (action === 'discard') {
      if (c.phase === 'applied') fail('undo or publish applied receipt before discard')
      c.phase = 'discarded'
      return
    }
    if (action === 'rollback' && c.phase === 'prepared') {
      if (this.#state !== c.before || this.#revision !== c.revision) {
        c.phase = 'expired'
        fail('prepared rollback superseded')
      }
      c.phase = 'undone'
      return
    }
    const before = action === 'preflightApply' || action === 'apply'
    if (
      c.phase !== (before ? 'prepared' : 'applied') ||
      this.#state !== (before ? c.before : c.after) ||
      this.#revision !== (before ? c.revision : c.appliedRevision)
    ) {
      c.phase = 'expired'
      fail('receipt phase or revision superseded')
    }
    if (action === 'apply') {
      this.#state = c.after
      c.appliedRevision = ++this.#revision
      c.phase = 'applied'
    } else if (action === 'rollback') {
      this.#state = c.before
      this.#revision++
      c.phase = 'undone'
    } else if (action === 'publish') c.phase = 'published'
  }
  #prepare<T>(host: OriginalSpellGoalHost, action: () => T): T {
    this.#live()
    if (this.#preparing) fail('reentrant preparation')
    this.#preparing = true
    try {
      nothing(() => host.validate())
      const result = action()
      nothing(() => host.validate())
      this.#live()
      return result
    } finally {
      this.#preparing = false
    }
  }
  #recover(slot: Slot, row: OriginalSpellGoalRow | null, host: OriginalSpellGoalHost): { slot: Slot; valid: boolean } {
    const returned = data(
      sync(() => host.recover(frame(slot), row)),
      ['valid', 'objects'],
    )
    if (typeof returned.valid !== 'boolean') fail('explicit recovery validity required')
    return { slot: Object.freeze({ ...slot, objects: objects(returned.objects) }), valid: returned.valid }
  }
  #overlays(slot: Slot, host: OriginalSpellGoalHost): { slot: Slot; changed: boolean } {
    slot = Object.freeze({ ...slot, flagsData: (slot.flagsData & ~0x40) >>> 0 })
    if (slot.flagsData & 0x80) return { slot, changed: false }
    const [fore, back, light] = slot.overlays,
      self = slot.objects[0]
    if (back === -5) nothing(() => host.removeOverlay(self, 8, fore))
    else {
      if (fore !== -1) nothing(() => host.removeOverlay(self, 6, fore))
      if (back !== -1) nothing(() => host.removeOverlay(self, 7, back))
    }
    if (light !== -1) nothing(() => host.removeLight(self, light))
    return { slot, changed: fore !== -1 || back !== -1 || light !== -1 }
  }
  #cleanup(slot: Slot, host: OriginalSpellGoalHost): Slot {
    const row = this.#content.goal(slot.goal)!.rows[14]!
    if (!row.callback) return slot
    if (row.callback !== 0x429cd0 || row.params[0] !== 0 || row.params[1] !== 11) fail('unsupported cleanup callback')
    binding(row)
    const recovered = this.#recover(slot, row, host)
    slot = recovered.slot
    if (!recovered.valid || isNull(slot.objects[0]) || slot.flags & 0x8000) return slot
    slot = this.#overlays(slot, host).slot
    if (slot.flagsData & 0x80) return slot
    if (!(slot.flags & 8) && slot.spellRunId !== -1) {
      nothing(() => host.cancelSpellRun(slot.spellRunId))
      slot = Object.freeze({ ...slot, spellRunId: -1 })
    }
    if (!(slot.flags & 0x200000)) nothing(() => host.resetActorAnimation(slot.objects[0]))
    return slot
  }
  #callback(slot: Slot, row: OriginalSpellGoalRow, host: OriginalSpellGoalHost): { slot: Slot; result: boolean } {
    if (this.#callbackFrame) fail('reentrant goal callback')
    const current = { slot, inventoryChanged: false }
    this.#callbackFrame = current
    try {
      const called = this.#callbackBody(slot, row, host)
      return current.inventoryChanged
        ? { ...called, slot: Object.freeze({ ...called.slot, flags: (called.slot.flags | 0x80) >>> 0 }) }
        : called
    } finally {
      this.#callbackFrame = null
    }
  }
  #callbackBody(slot: Slot, row: OriginalSpellGoalRow, host: OriginalSpellGoalHost): { slot: Slot; result: boolean } {
    let result: boolean
    switch (row.callback) {
      case 0x429440:
      case 0x429bb0:
      case 0x4246c0:
        result = true
        break // literal native RET1 bodies
      case 0x426f10:
        result = boolean(() => host.isProne(slot.objects[0]))
        break
      case 0x426e80:
        result = boolean(() => host.isConcealed(slot.objects[0]))
        break
      case 0x429b50:
        result =
          boolean(() => host.spendActionPoints(slot.objects[0], 4)) &&
          boolean(() => host.chargeSpellRun(slot.spellRunId))
        break
      case 0x429bc0:
        result = boolean(() => host.targetUsable(slot.objects[0], slot.objects[1]))
        break
      case 0x431320:
        result = !(slot.flagsData & 0x40)
        break
      case 0x429f00:
        result = false
        if (boolean(() => host.validateSpellTarget(slot.spellRunId))) {
          const effect = sync(() => host.primaryCastingEffects(slot.spellRunId))
          if (effect !== 'empty') fail('nonempty primary casting ART requires unsupported animation branch')
          slot = Object.freeze({ ...slot, overlays: Object.freeze([-1, -1, -1] as const) })
        }
        break
      case 0x429c80:
        result = boolean(() => host.validateSpellTarget(slot.spellRunId))
        if (result) {
          if (sync(() => host.projectileArt(slot.spellRunId)) !== -1)
            fail('projectile casting requires unsupported animation branch')
          nothing(() => host.secondaryCastingEffects(slot.spellRunId))
          slot = Object.freeze({ ...slot, flags: (slot.flags | 0xc) >>> 0 })
          this.#callbackFrame!.slot = slot
          nothing(() => host.beginSpell(slot.spellRunId))
        }
        break
      case 0x431a40: {
        const cleaned = this.#overlays(slot, host)
        slot = cleaned.slot
        result = cleaned.changed
        break
      }
      default:
        return fail('reached unsupported named goal callback')
    }
    return { slot, result }
  }
  #dispatchEvent(
    original: Slot,
    host: OriginalSpellGoalHost,
    trace: OriginalSpellGoalTrace[],
    completed: OriginalSpellGoalKey[],
  ): Slot | null {
    let slot: Slot = Object.freeze({ ...original, dueNative: null }),
      recovered = this.#recover(slot, null, host)
    slot = recovered.slot
    let terminated = false
    if (recovered.valid && isNull(slot.objects[0])) terminated = true
    else if (recovered.valid) {
      for (let loops = 0; ; loops++) {
        if (loops >= 100) fail('native100-callback bound exceeded')
        const definition = this.#content.goal(slot.goal)
        if (!definition || slot.state < 0 || slot.state >= definition.header[0]!)
          fail('goal state outside source active rows')
        const row = definition.rows[slot.state]!
        binding(row)
        recovered = this.#recover(slot, row, host)
        slot = recovered.slot
        if (!recovered.valid) break // actual423560 consumes event; no invented requeue
        const called = this.#callback(slot, row, host)
        slot = called.slot
        trace.push(
          Object.freeze({
            slot: slot.slot,
            goal: slot.goal,
            state: slot.state,
            callback: row.callback,
            result: called.result,
          }),
        )
        const transition = called.result ? row.trueState : row.falseState,
          delay = called.result ? row.trueDelay : row.falseDelay
        if (delay !== 0) fail('selected lane requires unsupported delayed animation state')
        if ((transition & 0xff000000) === 0) {
          const next = transition - 1
          if (next === slot.state) fail('same-state native transition')
          slot = Object.freeze({ ...slot, state: next })
          continue
        }
        if (transition === 0x7000001b && slot.goal === 0x49) {
          slot = this.#cleanup(slot, host)
          // POP then PUSH retains the SAME frame storage (no initializer).
          slot = Object.freeze({ ...slot, goal: 0x1b, state: 0, flags: (slot.flags & ~0x83c) >>> 0 })
          continue
        }
        if (transition === 0x90000000) {
          slot = this.#cleanup(Object.freeze({ ...slot, flags: (slot.flags | 2) >>> 0 }), host)
          terminated = true
          break
        }
        fail('unsupported native goal stack transition')
      }
    }
    if (terminated) {
      //423560 clears current-slot global to-1 before44E2C0(priority6),
      // so its cleanup repeats. Cancel's first pass cleared spellRunId;
      // overlay indices survive and can therefore be removed twice.
      slot = this.#cleanup(Object.freeze({ ...slot, flags: (slot.flags | 2) >>> 0 }), host)
      if (!isNull(slot.objects[0])) nothing(() => host.afterGoalTermination(slot.objects[0]))
      completed.push(this.#mint(this.#state, original))
      return null
    }
    return slot
  }
  read(key: OriginalSpellGoalKey): OriginalSpellGoalFrame {
    return frame(this.#key(key))
  }
  /** Native callbacks observe the executing frame, including49's POP/PUSH
   * into1B and the flags written before Begin. This view never substitutes for
   * committed storage outside that exact synchronous callback. */
  #executing(key: OriginalSpellGoalKey): OriginalSpellGoalFrame {
    const retained = this.#key(key),
      current = this.#callbackFrame
    if (
      !this.#preparing ||
      !current ||
      current.slot.slot !== retained.slot ||
      current.slot.generation !== retained.generation
    )
      fail('actual executing goal callback required')
    return frame(
      current.inventoryChanged
        ? Object.freeze({ ...current.slot, flags: (current.slot.flags | 0x80) >>> 0 })
        : current.slot,
    )
  }
  readExecuting(key: OriginalSpellGoalKey): OriginalSpellGoalFrame {
    return this.#executing(key)
  }
  /**436F30 on the actual eligible ROOT selected by423300. The caller must
   * authenticate its World/grant/draft; the engine authenticates its live key
   * and in-flight frame. The bit joins only this candidate's receipt. */
  notifyExecutingInventoryChanged(key: OriginalSpellGoalKey): void {
    const current = this.#executing(key)
    if (!(current.flags & 1) || this.#content.goal(current.goal)!.header[2] !== 0)
      fail('executing goal is not an eligible inventory recipient')
    this.#callbackFrame!.inventoryChanged = true
  }
  #initializedSlot(initial: OriginalSpellGoalStart, slot: number, serial: number, clockNative: number): Slot {
    if (this.#nextGeneration >= Number.MAX_SAFE_INTEGER) fail('goal generation exhausted')
    //455C30 uses unchecked44D500, then44D520, then436D50(200000,0).
    const row: Slot = Object.freeze({
      ...initial,
      slot,
      serial,
      generation: this.#nextGeneration++,
      goal: 0x49,
      state: 0,
      flags: 0x200001,
      flagsData: 0,
      overlays: Object.freeze([0, 0, 0] as const),
      dueNative: clockNative + 5,
    })
    if (!safe(row.dueNative)) fail('clock capacity exceeded')
    return row
  }
  #starts(
    input: readonly OriginalSpellGoalStart[],
    capacityIsRefusal: boolean,
  ): { after: State; keys: readonly (OriginalSpellGoalKey | null)[] } {
    // Validate the complete submitted program before reserving any generation.
    const initialRows = array(input, 1024).map(start),
      used = new Set(this.#state.slots.map(s => s.slot))
    if (initialRows.some(row => isNull(row.objects[0]))) fail('nonnull self required')
    const goal = this.#content.goal(0x49)
    if (!goal || goal.header[0]! < 1) fail('friendly goal unavailable')
    let serial = this.#state.serial
    const rows = this.#state.slots.slice(),
      accepted: (Slot | null)[] = []
    for (const initial of initialRows) {
      let slot = 0
      while (used.has(slot)) slot++
      if (slot >= 216) {
        if (!capacityIsRefusal) fail('goal capacity exhausted')
        accepted.push(null)
        continue
      }
      const row = this.#initializedSlot(initial, slot, serial, this.#state.clockNative)
      rows.push(row)
      accepted.push(row)
      used.add(slot)
      serial = (serial + 1) >>> 0
    }
    const after = Object.freeze({ ...this.#state, serial, slots: Object.freeze(rows) })
    return { after, keys: Object.freeze(accepted.map(row => (row ? this.#mint(after, row) : null))) }
  }
  prepareStart(
    input: OriginalSpellGoalStart,
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<OriginalSpellGoalKey> {
    this.#standalone()
    return this.#prepare(host, () => {
      const prepared = this.#starts([input], false)
      return this.#make(prepared.after, prepared.keys[0]!)
    })
  }
  /** One engine participant for an ordered genuine draft's five-slot item
   * invocations (and bounded nested invocations). Native216-cell exhaustion
   * is a normal null result, not an exception/refund of already consumed Food.
   * Malformed data or an expired host still aborts the complete preparation. */
  prepareStartBatch(
    input: readonly OriginalSpellGoalStart[],
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<readonly (OriginalSpellGoalKey | null)[]> {
    this.#standalone()
    return this.#prepare(host, () => {
      const prepared = this.#starts(input, true)
      return this.#make(prepared.after, prepared.keys)
    })
  }
  /** Pure selected lane. The actual controller authenticates these allocations
   * and composes its event/cell receipt with this receipt and host effects. */
  prepareSharedStartBatch(
    input: readonly OriginalSpellGoalStart[],
    allocations: readonly (OriginalSpellGoalSharedAllocation | null)[],
    clock: OriginalSpellGoalSharedClock,
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<readonly (OriginalSpellGoalKey | null)[]> {
    this.#shared()
    return this.#prepare(host, () => {
      const acceptedClock = sharedClock(clock),
        initialRows = array(input, 1024).map(start),
        external = array(allocations, 1024)
      if (initialRows.some(row => isNull(row.objects[0]))) fail('nonnull self required')
      if (external.length !== initialRows.length) fail('shared allocation count differs')
      const goal = this.#content.goal(0x49)
      if (!goal || goal.header[0]! < 1) fail('friendly goal unavailable')
      const used = new Set(this.#state.slots.map(row => row.slot)),
        serials = new Set(this.#state.slots.map(row => row.serial))
      const choices = external.map(value => {
        if (value === null) return null
        const row = data(value, ['slot', 'allocationSerial'])
        if (
          !safe(row.slot) ||
          row.slot >= 216 ||
          used.has(row.slot) ||
          !safe(row.allocationSerial) ||
          row.allocationSerial >= Number.MAX_SAFE_INTEGER ||
          serials.has(row.allocationSerial)
        )
          fail('shared allocation identity invalid or occupied')
        used.add(row.slot)
        serials.add(row.allocationSerial)
        return { slot: row.slot, serial: row.allocationSerial }
      })
      const rows = this.#state.slots.slice(),
        accepted = choices.map((choice, index) => {
          if (choice === null) return null
          const row = this.#initializedSlot(initialRows[index]!, choice.slot, choice.serial, acceptedClock.clockNative)
          rows.push(row)
          return row
        })
      const after = Object.freeze({ ...this.#state, slots: Object.freeze(rows) })
      return this.#make(after, Object.freeze(accepted.map(row => (row ? this.#mint(after, row) : null))))
    })
  }
  prepareSharedEvent(
    key: OriginalSpellGoalKey,
    clock: OriginalSpellGoalSharedClock,
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<OriginalSpellGoalResult> {
    this.#shared()
    return this.#prepare(host, () => {
      const acceptedClock = sharedClock(clock),
        original = this.#key(key)
      if (original.dueNative === null || original.dueNative > acceptedClock.clockNative)
        fail('selected shared cell has no due event')
      const trace: OriginalSpellGoalTrace[] = [],
        completed: OriginalSpellGoalKey[] = [],
        changed = this.#dispatchEvent(original, host, trace, completed)
      const slots = this.#state.slots.flatMap(row => (row === original ? (changed ? [changed] : []) : [row]))
      return this.#make(
        Object.freeze({ ...this.#state, slots: Object.freeze(slots) }),
        Object.freeze({ trace: Object.freeze(trace), completed: Object.freeze(completed) }),
      )
    })
  }
  #pumpState(elapsedMs: number, paused: boolean): State {
    if (!safe(elapsedMs) || typeof paused !== 'boolean' || !safe(elapsedMs + this.#state.pumpRemainder))
      fail('bounded elapsed time and pause required')
    const elapsed = elapsedMs + this.#state.pumpRemainder,
      clockNative = this.#state.clockNative + (elapsed > 4 && !paused ? Math.min(elapsed, 250) * 8 : 0)
    if (!safe(clockNative)) fail('native clock exhausted')
    return Object.freeze({ ...this.#state, clockNative, pumpRemainder: elapsed > 4 ? 0 : elapsed })
  }
  /** Hostless clock receipt only when private storage has no cells at all.
   * Inert failed-recovery cells are still cells and must use ordinary pumping.
   * The receipt retains the ordinary state/revision/rollback fences. */
  prepareEmptyPump(elapsedMs: number, paused: boolean): PreparedOriginalSpellGoals<OriginalSpellGoalResult> {
    this.#standalone()
    this.#live()
    if (this.#preparing) fail('reentrant preparation')
    if (this.#state.slots.length !== 0) fail('empty clock requires no goal cells')
    return this.#make(
      this.#pumpState(elapsedMs, paused),
      Object.freeze({ trace: Object.freeze([]), completed: Object.freeze([]) }),
    )
  }
  preparePump(
    elapsedMs: number,
    paused: boolean,
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<OriginalSpellGoalResult> {
    this.#standalone()
    return this.#prepare(host, () => {
      let after = this.#pumpState(elapsedMs, paused)
      const clockNative = after.clockNative
      const slots: Slot[] = [],
        trace: OriginalSpellGoalTrace[] = [],
        completed: OriginalSpellGoalKey[] = []
      // Initial MAIN insertion is before an equal deadline (45B8C0/45BB40).
      // Reverse stable cell insertion before the stable deadline sort: neither
      // reused physical slots nor wrapping legacy serials determine tie order.
      // This selected73/27 lane never reschedules. Reentrant starts/mutations
      // reject while preparing; no callback-time PENDING insertion occurs here.
      // Modern pause policy: no queued gameplay callbacks while paused.
      // Native clock2 freezes, but423560 itself has no extra pause test for an
      // externally fabricated overdue event. Such restore events reject below.
      const due = paused
        ? []
        : this.#state.slots
            .filter(s => s.dueNative !== null && s.dueNative <= clockNative)
            .reverse()
            .sort((a, b) => a.dueNative! - b.dueNative!)
      const processed = new Map<number, Slot | null>()
      for (const original of due) processed.set(original.slot, this.#dispatchEvent(original, host, trace, completed))
      for (const row of this.#state.slots) {
        const changed = processed.get(row.slot)
        if (changed === undefined) slots.push(row)
        else if (changed) slots.push(changed)
      }
      after = Object.freeze({ ...after, slots: Object.freeze(slots) })
      return this.#make(after, Object.freeze({ trace: Object.freeze(trace), completed: Object.freeze(completed) }))
    })
  }
  prepareInterrupt(
    key: OriginalSpellGoalKey,
    priority: number,
    host: OriginalSpellGoalHost,
  ): PreparedOriginalSpellGoals<boolean> {
    return this.#prepare(host, () => {
      const row = this.#key(key),
        goal = this.#content.goal(row.goal)!
      if (!sint(priority) || priority < 0 || priority > 6) fail('interrupt priority0..6 required')
      const ownPriority = goal.header[1]!
      const denied =
        priority < 6 &&
        (goal.header[2] !== 0 ||
          ownPriority === 5 ||
          (ownPriority === 3 ? priority < 3 : ownPriority === 2 ? priority < 2 : priority <= ownPriority))
      if (denied) return this.#make(this.#state, goal.header[2] !== 0) // native protected result1 leaves run intact
      this.#cleanup(Object.freeze({ ...row, flags: (row.flags | 2) >>> 0 }), host)
      return this.#make(
        Object.freeze({ ...this.#state, slots: Object.freeze(this.#state.slots.filter(s => s !== row)) }),
        true,
      )
    })
  }
  /** Read the committed clock2 owner without pumping or reviewing goal bodies.
   * Existing unrelated cells retain their ordinary subject/generation fences. */
  readAnimationClock(): OriginalSpellGoalClock {
    this.#standalone()
    this.#live()
    if (this.#preparing) fail('animation clock requires quiescent preparation')
    return Object.freeze({
      epoch: this.#state.epoch,
      clockNative: this.#state.clockNative,
      pumpRemainder: this.#state.pumpRemainder,
    })
  }
  /** Quiescent observation of the actual clock2 owner. Empty storage is
   * required even when failed recovery left an inert cell with no deadline. */
  readEmptyClock(): OriginalSpellGoalEmptyClock {
    this.#standalone()
    this.#live()
    if (this.#preparing || this.#state.slots.length !== 0)
      fail('empty animation clock requires no goal cells or preparation')
    return Object.freeze({
      epoch: this.#state.epoch,
      clockNative: this.#state.clockNative,
      pumpRemainder: this.#state.pumpRemainder,
    })
  }
  snapshot(): OriginalSpellGoalSnapshot {
    this.#standalone()
    this.#live()
    if (this.#preparing) fail('reentrant snapshot')
    return Object.freeze({
      version: 1,
      profile: 'original-item-spell-goals-v1',
      contentIdentity: this.#content.identity,
      clockNative: this.#state.clockNative,
      pumpRemainder: this.#state.pumpRemainder,
      serial: this.#state.serial,
      activeGoalCount: count(this.#content, this.#state.slots),
      slots: Object.freeze(
        this.#state.slots.map(row => {
          const { generation: _generation, ...saved } = row
          return Object.freeze(saved)
        }),
      ),
    })
  }
  snapshotShared(clock: OriginalSpellGoalSharedClock): OriginalSpellGoalSnapshot {
    this.#shared()
    if (this.#preparing) fail('reentrant snapshot')
    const acceptedClock = sharedClock(clock)
    return Object.freeze({
      version: 1,
      profile: 'original-item-spell-goals-v1',
      contentIdentity: this.#content.identity,
      clockNative: acceptedClock.clockNative,
      pumpRemainder: acceptedClock.pumpRemainder,
      serial: sharedSerial(this.#state.slots),
      activeGoalCount: count(this.#content, this.#state.slots),
      slots: Object.freeze(
        this.#state.slots.map(row => {
          const { generation: _generation, ...saved } = row
          return Object.freeze(saved)
        }),
      ),
    })
  }
  /** Modern data restore only. The genuine host must validate every saved
   * object reference, pending spellRunId and candidate lease BEFORE apply. */
  prepareRestore(input: unknown): PreparedOriginalSpellGoals<readonly OriginalSpellGoalKey[]> {
    this.#standalone()
    return this.#restorePayload(input)
  }
  /** The common ledger may retain an overdue initial event after selecting a
   * different lane/cell or reaching its pump budget. Cross-join every nonnull
   * deadline to that genuine common event before composing the restore. */
  prepareSharedRestore(
    input: unknown,
    clock: OriginalSpellGoalSharedClock,
  ): PreparedOriginalSpellGoals<readonly OriginalSpellGoalKey[]> {
    this.#shared()
    return this.#restorePayload(input, sharedClock(clock))
  }
  #restorePayload(
    input: unknown,
    clock?: OriginalSpellGoalSharedClock,
  ): PreparedOriginalSpellGoals<readonly OriginalSpellGoalKey[]> {
    this.#live()
    if (this.#preparing) fail('reentrant restore')
    const saved = data(input, [
      'version',
      'profile',
      'contentIdentity',
      'clockNative',
      'pumpRemainder',
      'serial',
      'activeGoalCount',
      'slots',
    ])
    if (
      saved.version !== 1 ||
      saved.profile !== 'original-item-spell-goals-v1' ||
      saved.contentIdentity !== this.#content.identity ||
      !safe(saved.clockNative) ||
      !safe(saved.pumpRemainder) ||
      saved.pumpRemainder > 4 ||
      (clock && (saved.clockNative !== clock.clockNative || saved.pumpRemainder !== clock.pumpRemainder))
    )
      fail('snapshot identity or clock invalid')
    const serial = clock
      ? safe(saved.serial)
        ? saved.serial
        : fail('shared serial projection invalid')
      : uint(saved.serial)
        ? saved.serial
        : fail('snapshot serial invalid')
    const occupied = new Set<number>(),
      slots: Slot[] = []
    for (const item of array(saved.slots, 216)) {
      const row = data(item, [
        'objects',
        'spellRunId',
        'capturedTargetLocation',
        'slot',
        'serial',
        'goal',
        'state',
        'flags',
        'flagsData',
        'overlays',
        'dueNative',
      ])
      const initial = start({
          objects: row.objects,
          spellRunId: row.spellRunId,
          capturedTargetLocation: row.capturedTargetLocation,
        }),
        overlay = array(row.overlays, 3)
      if (
        !uint(row.slot) ||
        row.slot >= 216 ||
        occupied.has(row.slot) ||
        (row.goal !== 0x49 && row.goal !== 0x1b) ||
        !uint(row.state) ||
        row.state >= this.#content.goal(row.goal)!.header[0]! ||
        row.flags !== 0x200001 ||
        row.flagsData !== 0 ||
        overlay.length !== 3 ||
        overlay.some(n => n !== overlay[0]) ||
        (overlay[0] !== -1 && overlay[0] !== 0) ||
        (row.dueNative !== null &&
          (!safe(row.dueNative) ||
            (clock ? row.dueNative < 5 : row.dueNative !== saved.clockNative + 5) ||
            row.goal !== 0x49 ||
            row.state !== 0 ||
            overlay[0] !== 0))
      )
        fail('snapshot slot outside selected profile')
      const allocationSerial = clock
        ? safe(row.serial) && row.serial < Number.MAX_SAFE_INTEGER
          ? row.serial
          : fail('shared allocation serial invalid')
        : uint(row.serial)
          ? row.serial
          : fail('snapshot slot serial invalid')
      if (this.#nextGeneration >= Number.MAX_SAFE_INTEGER) fail('generation exhausted')
      // Keep the validated nullable scalar explicit under both the strict
      // engine project and the test project's non-strict null checking.
      const dueNative =
        row.dueNative === null ? null : safe(row.dueNative) ? row.dueNative : fail('invalid native deadline')
      occupied.add(row.slot)
      slots.push(
        Object.freeze({
          ...initial,
          slot: row.slot,
          serial: allocationSerial,
          generation: this.#nextGeneration++,
          goal: row.goal,
          state: row.state,
          flags: row.flags,
          flagsData: 0,
          overlays: Object.freeze(overlay.slice()) as unknown as readonly [number, number, number],
          dueNative,
        }),
      )
    }
    if (clock && (serial !== sharedSerial(slots) || new Set(slots.map(row => row.serial)).size !== slots.length))
      fail('shared allocation serial projection differs')
    if (saved.activeGoalCount !== count(this.#content, slots) || this.#nextEpoch >= Number.MAX_SAFE_INTEGER)
      fail('snapshot active count or epoch invalid')
    const after: State = Object.freeze({
      epoch: this.#nextEpoch++,
      clockNative: clock ? 0 : saved.clockNative,
      pumpRemainder: clock ? 0 : saved.pumpRemainder,
      serial: clock ? 0 : serial,
      slots: Object.freeze(slots),
    })
    return this.#make(after, Object.freeze(slots.map(row => this.#mint(after, row))))
  }
  dispose(): void {
    if (this.#preparing) fail('reentrant disposal')
    this.#disposed = true
    this.#state = Object.freeze({ ...this.#state, slots: Object.freeze([]) })
  }
}

const readEmptyClock = OriginalSpellGoalEngine.prototype.readEmptyClock
export function readOriginalSpellGoalEmptyClock(owner: OriginalSpellGoalEngine): OriginalSpellGoalEmptyClock {
  return readEmptyClock.call(owner)
}

const readAnimationClock = OriginalSpellGoalEngine.prototype.readAnimationClock
export function readOriginalSpellGoalAnimationClock(owner: OriginalSpellGoalEngine): OriginalSpellGoalClock {
  return Reflect.apply(readAnimationClock, owner, [])
}
