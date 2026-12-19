// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'
import { originalDateTimeAdd, type OriginalDateTime } from './OriginalCalendar'

export type OriginalNotificationTime = OriginalDateTime
export interface OriginalPositionNotification {
  readonly id: number
  readonly nativeType: 32
  readonly due: OriginalNotificationTime
  readonly reference: OriginalNotificationReference
}
export interface OriginalPositionNotificationValidation {
  readonly valid: boolean
  readonly reference: OriginalNotificationReference
  readonly reason?: string
}
/** The world facade must supply actual native-reference validation and the
 * complete admitted refresh coordinator. Neither these callbacks nor raw
 * handles grant an ECS allocation, source bootstrap, Find or current-map proof. */
export interface OriginalPositionNotificationHost {
  validate(reference: OriginalNotificationReference): OriginalPositionNotificationValidation
  /** Native return values do not reschedule. A synchronous scalar/void result
   * is ignored; asynchronous/object results are an explicit modern fault. */
  refresh(reference: OriginalNotificationReference, mode: 2): unknown
  /** Mandatory when a pending node is promoted; native BB40 recaptures the
   * live reference into the existing saved slot. This is not a copied-ID no-op. */
  recapture(reference: OriginalNotificationReference): OriginalNotificationReference
  /** Promotion0045B7A0 checks pool validity only, including native NULL=true;
   * no saved-ID recovery, Destroyed or map-clearing gate occurs here. */
  isValidHandle(handle: OriginalNotificationReference['currentHandle']): boolean
}
export interface OriginalPositionNotificationDiagnostic {
  readonly kind: 'drop' | 'fault' | 'budget'
  readonly phase: 'dispatch' | 'promotion' | 'pump'
  readonly id: number
  readonly reason: string
}
export interface OriginalPositionNotificationPump {
  readonly processed: number
  readonly dispatched: number
  readonly skippedNull: number
  readonly dropped: number
  readonly promoted: number
  readonly promotionDropped: number
  readonly budgetReached: boolean
  readonly fault: string | null
  readonly diagnostics: readonly OriginalPositionNotificationDiagnostic[]
}
export interface OriginalPositionNotificationsSnapshot {
  readonly format: 'openarcanum-original-position-notifications-inspection'
  readonly version: 1
  readonly profile: 'source-scoped-notification32-v1'
  readonly gameTime: OriginalNotificationTime
  readonly main: readonly OriginalPositionNotification[]
  readonly pending: readonly OriginalPositionNotification[]
  readonly processing: boolean
  readonly fault: string | null
  readonly nextId: number
  readonly scope: 'private inspection only; not an admitted save document'
}
/** Modern private queue state. Native ordinary saves omit type32; this schema
 * preserves this lane rather than asserting native save-file compatibility.
 * References remain detached data, never registry or execution authority. */
export interface OriginalPositionNotificationsCheckpoint {
  readonly format: 'openarcanum-original-position-notifications-checkpoint'
  readonly version: 1
  readonly profile: 'source-scoped-notification32-v1'
  readonly gameTime: OriginalNotificationTime
  readonly main: readonly OriginalPositionNotification[]
  readonly pending: readonly OriginalPositionNotification[]
  readonly processing: false
  readonly fault: string | null
  readonly nextId: number
}
export interface PreparedOriginalPositionNotificationsRestore extends PreparedScriptParticipant {
  readonly candidate: OriginalPositionNotificationsCheckpoint
  preflight(): void
  preflightRollback(): void
  discard(): void
}
export interface PreparedOriginalPositionNotification extends PreparedScriptParticipant {
  readonly id: number
  readonly due: OriginalNotificationTime
  readonly lane: 'main' | 'pending'
}
export interface OriginalPositionNotificationRequest {
  readonly reference: OriginalNotificationReference
  readonly forceMain: boolean
}
export interface PreparedOriginalPositionNotificationBatch extends PreparedScriptParticipant {
  readonly notifications: readonly Pick<PreparedOriginalPositionNotification, 'id' | 'due' | 'lane'>[]
}
export class OriginalPositionNotificationsError extends Error {
  readonly code = 'ORIGINAL_POSITION_NOTIFICATIONS_UNSUPPORTED'
  constructor(detail: string) {
    super(`Original position notifications: ${detail}`)
    this.name = 'OriginalPositionNotificationsError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalPositionNotificationsError(detail)
}
const DEFAULT_MAXIMUM = 100000,
  MAX_DIAGNOSTICS = 100501
const unsigned = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function data(value: unknown, allowed: readonly string[], required = allowed): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('plain nonproxy own data required')
  const keys = Reflect.ownKeys(value)
  if (
    keys.length > allowed.length ||
    keys.some(key => typeof key !== 'string' || !allowed.includes(key)) ||
    required.some(key => !keys.includes(key))
  )
    return fail('unexpected or missing data keys')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(descriptor, 'value')) return fail('accessors are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function time(value: unknown): OriginalNotificationTime {
  const row = data(value, ['days', 'milliseconds'])
  if (!unsigned(row.days) || !unsigned(row.milliseconds)) return fail('game time requires two unsigned native DWORDs')
  return Object.freeze({ days: row.days, milliseconds: row.milliseconds })
}
/** 0045AA50 adds a delay with wrapping DWORDs; normalization is strictly >DAY.
 * In particular {days:0, milliseconds:DAY} is retained rather than normalized. */
export function originalNotificationAfterOneMillisecond(input: OriginalNotificationTime): OriginalNotificationTime {
  return originalDateTimeAdd(time(input), { days: 0, milliseconds: 1 })
}
/** Native0045A970 compares the two words unsigned, days first thenms. */
export function compareOriginalNotificationTimes(
  left: OriginalNotificationTime,
  right: OriginalNotificationTime,
): -1 | 0 | 1 {
  const a = time(left),
    b = time(right)
  return a.days < b.days
    ? -1
    : a.days > b.days
      ? 1
      : a.milliseconds < b.milliseconds
        ? -1
        : a.milliseconds > b.milliseconds
          ? 1
          : 0
}
interface Link {
  readonly event: OriginalPositionNotification
  readonly next: Link | null
}
interface State {
  readonly gameTime: OriginalNotificationTime
  readonly main: Link | null
  readonly pending: Link | null
  readonly count: number
  readonly nextId: number
  readonly fault: string | null
}
function insert(head: Link | null, event: OriginalPositionNotification): Link {
  const before: OriginalPositionNotification[] = []
  let cursor = head
  // Native0045B8C0 walks strictly greater new times; equal time prepends.
  while (cursor && compareOriginalNotificationTimes(event.due, cursor.event.due) > 0) {
    before.push(cursor.event)
    cursor = cursor.next
  }
  let result: Link = { event, next: cursor }
  for (let index = before.length - 1; index >= 0; index--) result = { event: before[index]!, next: result }
  return result
}
function entries(head: Link | null): readonly OriginalPositionNotification[] {
  const result: OriginalPositionNotification[] = []
  for (let cursor = head; cursor; cursor = cursor.next) result.push(cursor.event)
  return Object.freeze(result)
}
function savedEntries(
  value: unknown,
  maximum: number,
  nextId: number,
  ids: Set<number>,
): readonly OriginalPositionNotification[] {
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return fail('plain checkpoint lane array required')
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!Number.isSafeInteger(length) || length < 0 || length > maximum || Reflect.ownKeys(value).length !== length + 1)
    return fail('bounded dense checkpoint lane required')
  const result: OriginalPositionNotification[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) return fail('own checkpoint lane entries required')
    const row = data(descriptor.value, ['id', 'nativeType', 'due', 'reference'])
    if (
      typeof row.id !== 'number' ||
      !Number.isSafeInteger(row.id) ||
      row.id < 1 ||
      row.id >= nextId ||
      ids.has(row.id) ||
      row.nativeType !== 32
    )
      return fail('unique checkpoint node IDs below nextId and native type32 required')
    const event: OriginalPositionNotification = Object.freeze({
      id: row.id,
      nativeType: 32,
      due: time(row.due),
      reference: copyOriginalNotificationReference(row.reference),
    })
    // Equal times preserve linked-list order verbatim. Enqueue IDs do not
    // encode last insertion age: pending promotion can produce [2,3,4].
    if (result.length && compareOriginalNotificationTimes(result[result.length - 1]!.due, event.due) > 0)
      return fail('checkpoint lane is not ordered by native due time')
    ids.add(event.id)
    result.push(event)
  }
  return Object.freeze(result)
}
function links(events: readonly OriginalPositionNotification[]): Link | null {
  let head: Link | null = null
  for (let index = events.length - 1; index >= 0; index--) head = { event: events[index]!, next: head }
  return head
}
function checkpointState(value: unknown, maximum: number): State {
  const row = data(value, [
    'format',
    'version',
    'profile',
    'gameTime',
    'main',
    'pending',
    'processing',
    'fault',
    'nextId',
  ])
  if (
    row.format !== 'openarcanum-original-position-notifications-checkpoint' ||
    row.version !== 1 ||
    row.profile !== 'source-scoped-notification32-v1' ||
    row.processing !== false
  )
    return fail('unsupported idle checkpoint identity or processing policy')
  if (typeof row.nextId !== 'number' || !Number.isSafeInteger(row.nextId) || row.nextId < 1)
    return fail('checkpoint nextId must be a positive safe integer')
  if (row.fault !== null && (typeof row.fault !== 'string' || row.fault.length < 1 || row.fault.length > 2048))
    return fail('checkpoint fault must be null or a bounded nonempty message')
  const ids = new Set<number>(),
    main = savedEntries(row.main, maximum, row.nextId, ids),
    pending = savedEntries(row.pending, maximum, row.nextId, ids)
  if (main.length + pending.length > maximum) return fail('modern checkpoint node admission limit exceeded')
  return {
    gameTime: time(row.gameTime),
    main: links(main),
    pending: links(pending),
    count: ids.size,
    nextId: row.nextId,
    fault: row.fault,
  }
}
function checkpoint(state: State): OriginalPositionNotificationsCheckpoint {
  return Object.freeze({
    format: 'openarcanum-original-position-notifications-checkpoint',
    version: 1,
    profile: 'source-scoped-notification32-v1',
    gameTime: state.gameTime,
    main: entries(state.main),
    pending: entries(state.pending),
    processing: false,
    fault: state.fault,
    nextId: state.nextId,
  })
}
function callback(value: unknown, name: string): (...args: never[]) => unknown {
  if (
    typeof value !== 'function' ||
    types.isProxy(value) ||
    types.isAsyncFunction(value) ||
    types.isGeneratorFunction(value)
  )
    return fail(`synchronous nonproxy ${name} capability required`)
  return value as (...args: never[]) => unknown
}
function discardPromise(value: object): void {
  if (types.isPromise(value) && Object.getPrototypeOf(value) === Promise.prototype) {
    const own = Object.getOwnPropertyDescriptor(value, 'constructor')
    if (!own || (Object.hasOwn(own, 'value') && own.value === Promise))
      void Promise.prototype.then.call(value, undefined, () => {})
  }
}
function syncValue(value: unknown): unknown {
  if (value && (typeof value === 'object' || typeof value === 'function') && types.isPromise(value)) {
    discardPromise(value as object)
    return fail('capability must finish synchronously')
  }
  return value
}
function faultMessage(error: unknown): string {
  if (typeof error === 'string') return error.slice(0, 2048) || 'notification host threw an empty exception'
  if (error && typeof error === 'object' && !types.isProxy(error)) {
    const message = Object.getOwnPropertyDescriptor(error, 'message')
    if (message && Object.hasOwn(message, 'value') && typeof message.value === 'string')
      return message.value.slice(0, 2048) || 'notification host threw an empty exception'
  }
  return 'notification host threw a non-data exception'
}
const savedSame = (a: OriginalNotificationReference, b: OriginalNotificationReference): boolean =>
  a.saved.rawObjectId === b.saved.rawObjectId &&
  a.saved.location.low === b.saved.location.low &&
  a.saved.location.high === b.saved.location.high &&
  a.saved.mapId === b.saved.mapId &&
  a.saved.reservedTail === b.saved.reservedTail

/** Pure private notification32 lane. Source evidence is retained under
 * original-ground-queries-2026-10-17 and item-destruction-timers-2026-10-15:
 * B820/BA30/B8C0 enqueue, B370 pop/validate/callback order, descriptor005B2708;
 * queue-primary-attempt1 A970/AA10/B750/BCE0/BD70 and pending-primary-attempt1
 * B7A0/BB40 close unsigned clock, pending promotion and typed32 removal.
 * This supplies no active-map policy, native bootstrap chronology, mutable pool
 * authority, full refresh32 handler, general clock pump or complete map-close operation.
 * The host supplies already-advanced game time; native wall-clock/pause gates
 * belong to the owning scheduler. Existing ScriptEngine/type22 FIFO is separate.
 *
 * JavaScript faults freeze this lane after consuming the popped node. Earlier
 * callbacks stay committed; nothing automatically retries. This is explicit
 * modern safety, not a native exception/rollback claim. Prepared enqueue alone
 * is reversible until a subsequent queue mutation. No host/ECS is retained. */
export class OriginalPositionNotifications {
  readonly #maximum: number
  #state: State | null
  #processing = false
  #pumping = false
  #epoch = 0
  #poison: OriginalPositionNotificationsError | null = null
  constructor(options: { readonly gameTime: OriginalNotificationTime; readonly maxNodes?: number }) {
    const row = data(options, ['gameTime', 'maxNodes'], ['gameTime']),
      maximum = row.maxNodes ?? DEFAULT_MAXIMUM
    if (typeof maximum !== 'number' || !Number.isSafeInteger(maximum) || maximum < 1 || maximum > DEFAULT_MAXIMUM)
      throw new OriginalPositionNotificationsError('modern node admission limit must be1..100000')
    this.#maximum = maximum
    this.#state = { gameTime: time(row.gameTime), main: null, pending: null, count: 0, nextId: 1, fault: null }
  }
  #assign(state: State): void {
    if (this.#epoch >= Number.MAX_SAFE_INTEGER) return fail('modern mutation epoch exhausted')
    this.#state = state
    this.#epoch++
  }
  #live(): State {
    if (!this.#state) return fail('disposed queue')
    return this.#state
  }
  #mutable(): State {
    const state = this.#live()
    if (state.fault !== null) return fail('faulted queue requires explicit checkpoint restore or world teardown')
    return state
  }
  #idle(): State {
    const state = this.#live()
    if (this.#pumping || this.#processing) return fail('checkpoint requires an idle notification boundary')
    return state
  }
  prepareEnqueue(
    input: OriginalNotificationReference,
    options: { readonly forceMain: boolean },
  ): PreparedOriginalPositionNotification {
    const controls = data(options, ['forceMain'])
    if (typeof controls.forceMain !== 'boolean') return fail('explicit force-main boolean required')
    const batch = this.prepareBatch([{ reference: input, forceMain: controls.forceMain }], {
      gameTime: this.#mutable().gameTime,
      clearForMapClose32: false,
    })
    return Object.freeze({
      ...batch.notifications[0]!,
      apply: batch.apply,
      preflightRollback: batch.preflightRollback,
      rollback: batch.rollback,
      discard: batch.discard,
    })
  }
  /** One reversible publication for a travel/teleport transaction. Requests
   * retain ordinary sequential enqueue order, including equal-time reversal.
   * The detached candidate clock determines due times without advancing the
   * last-pumped clock: a script timer can be ahead of the committed calendar.
   * Clearing is only the proved type32 map-close substage. This method grants
   * neither reference registration nor permission to execute a refresh host. */
  prepareBatch(
    requests: readonly OriginalPositionNotificationRequest[],
    options: { readonly gameTime: OriginalNotificationTime; readonly clearForMapClose32: boolean },
  ): PreparedOriginalPositionNotificationBatch {
    const before = this.#mutable(),
      controls = data(options, ['gameTime', 'clearForMapClose32']),
      candidate = time(controls.gameTime)
    if (typeof controls.clearForMapClose32 !== 'boolean') return fail('explicit map-close boolean required')
    if (compareOriginalNotificationTimes(candidate, before.gameTime) < 0)
      return fail('candidate game clock cannot precede the last pump')
    if (!Array.isArray(requests) || types.isProxy(requests) || Object.getPrototypeOf(requests) !== Array.prototype)
      return fail('plain notification request array required')
    const length = Object.getOwnPropertyDescriptor(requests, 'length')?.value
    if (
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > this.#maximum ||
      Reflect.ownKeys(requests).length !== length + 1
    )
      return fail('bounded dense notification request array required')
    let after: State = controls.clearForMapClose32 ? { ...before, main: null, pending: null, count: 0 } : before
    if (after.count + length > this.#maximum || after.nextId + length > Number.MAX_SAFE_INTEGER)
      return fail('modern notification admission limit exceeded')
    const notifications: Pick<PreparedOriginalPositionNotification, 'id' | 'due' | 'lane'>[] = [],
      due = originalNotificationAfterOneMillisecond(candidate)
    for (let index = 0; index < length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(requests, String(index))
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) return fail('own notification request data required')
      const request = data(descriptor.value, ['reference', 'forceMain'])
      if (typeof request.forceMain !== 'boolean') return fail('explicit force-main boolean required')
      const reference = copyOriginalNotificationReference(request.reference),
        lane = !this.#processing || request.forceMain ? 'main' : 'pending'
      const event: OriginalPositionNotification = Object.freeze({ id: after.nextId, nativeType: 32, due, reference })
      after = { ...after, [lane]: insert(after[lane], event), count: after.count + 1, nextId: after.nextId + 1 }
      notifications.push(Object.freeze({ id: event.id, due, lane }))
    }
    const baselineEpoch = this.#epoch,
      processing = this.#processing,
      pumping = this.#pumping
    const samePhase = () => this.#processing === processing && this.#pumping === pumping
    let applied = false,
      finished = false,
      appliedEpoch = -1
    const canRollback = () => {
      this.#live()
      if (applied && (this.#state !== after || this.#epoch !== appliedEpoch || finished || !samePhase()))
        return fail('prepared enqueue batch rollback was superseded')
    }
    return Object.freeze({
      notifications: Object.freeze(notifications),
      apply: () => {
        if (finished || applied || this.#mutable() !== before || this.#epoch !== baselineEpoch || !samePhase())
          return fail('prepared enqueue batch was superseded')
        this.#assign(after)
        applied = true
        appliedEpoch = this.#epoch
      },
      preflightRollback: canRollback,
      rollback: () => {
        canRollback()
        if (applied) {
          this.#assign(before)
          applied = false
        }
        finished = true
      },
      discard: () => {
        finished = true
      },
    })
  }
  /** A native game-only lane can consume at most501 nodes before yielding.
   * The complete native pump shares that counter across real/game/animation;
   * this isolated lane cannot claim the other clock families or their budget. */
  pump(inputTime: OriginalNotificationTime, host: OriginalPositionNotificationHost): OriginalPositionNotificationPump {
    if (this.#pumping) {
      const error = new OriginalPositionNotificationsError('reentrant pump is unsupported')
      this.#poison ??= error
      throw error
    }
    const before = this.#mutable(),
      now = time(inputTime),
      methods = data(host, ['validate', 'refresh', 'recapture', 'isValidHandle']),
      validate = callback(methods.validate, 'validation'),
      refresh = callback(methods.refresh, 'refresh')
    if (compareOriginalNotificationTimes(now, before.gameTime) < 0)
      return fail('modern host game clock cannot move backwards')
    this.#assign({ ...before, gameTime: now })
    this.#processing = true
    this.#pumping = true
    this.#poison = null
    const diagnostics: OriginalPositionNotificationDiagnostic[] = []
    let processed = 0,
      dispatched = 0,
      skippedNull = 0,
      dropped = 0,
      promoted = 0,
      promotionDropped = 0,
      budgetReached = false,
      fault: string | null = null
    try {
      while (this.#live().main && compareOriginalNotificationTimes(now, this.#live().main!.event.due) >= 0) {
        const state = this.#live(),
          event = state.main!.event
        // Pop is permanent before validation and before any host effect.
        this.#assign({ ...state, main: state.main!.next, count: state.count - 1 })
        processed++
        try {
          const raw = syncValue(validate.call(host, event.reference as never)),
            result = data(raw, ['valid', 'reference', 'reason'], ['valid', 'reference'])
          if (this.#poison) throw this.#poison
          if (
            typeof result.valid !== 'boolean' ||
            (result.reason !== undefined && (typeof result.reason !== 'string' || result.reason.length > 256))
          )
            return fail('invalid validation outcome')
          const reference = copyOriginalNotificationReference(result.reference)
          if (!savedSame(reference, event.reference)) return fail('validation changed saved reference identity')
          if (result.valid && (reference.currentHandle.low !== 0 || reference.currentHandle.high !== 0)) {
            const returned = syncValue(refresh.call(host, reference as never, 2 as never))
            if (this.#poison) throw this.#poison
            if (returned !== null && (typeof returned === 'object' || typeof returned === 'function'))
              return fail('refresh returned unsupported object instead of ignored scalar/void')
            dispatched++
          } else if (result.valid) {
            skippedNull++
          } else {
            dropped++
            diagnostics.push(
              Object.freeze({
                kind: 'drop',
                phase: 'dispatch',
                id: event.id,
                reason: typeof result.reason === 'string' ? result.reason : 'validation-rejected',
              }),
            )
          }
        } catch (error) {
          fault = faultMessage(error)
          const live = this.#live()
          this.#assign({ ...live, fault })
          diagnostics.push(Object.freeze({ kind: 'fault', phase: 'dispatch', id: event.id, reason: fault }))
          break
        }
        if (processed === 501) {
          budgetReached = true
          diagnostics.push(
            Object.freeze({ kind: 'budget', phase: 'pump', id: event.id, reason: 'isolated-game-lane501-nodes' }),
          )
          break
        }
      }
    } finally {
      // Native B370 clears processing before B750 starts pending promotion.
      // Keep the separate modern pump guard active through promotion callbacks.
      this.#processing = false
      try {
        while (fault === null && this.#live().pending) {
          const state = this.#live(),
            event = state.pending!.event
          this.#assign({ ...state, pending: state.pending!.next, count: state.count - 1 })
          try {
            const epoch = this.#epoch,
              validHandle = callback(methods.isValidHandle, 'pending pool validity')
            const valid = syncValue(validHandle.call(host, event.reference.currentHandle as never))
            if (this.#poison) throw this.#poison
            if (this.#epoch !== epoch) return fail('pending validity must not mutate the queue')
            if (typeof valid !== 'boolean') return fail('pending pool validity must return a boolean')
            if (!valid) {
              promotionDropped++
              diagnostics.push(
                Object.freeze({ kind: 'drop', phase: 'promotion', id: event.id, reason: 'invalid-pending-handle' }),
              )
              continue
            }
            // BB40 finds the insertion slot, captures from current handle into
            // the old saved slot, then publishes the link. Host capture reads
            // are explicitly nonreentrant: native pointer aliasing effects are
            // outside this safe pure lane. No general recovery is called here.
            const beforeCapture = this.#live(),
              recapture = callback(methods.recapture, 'pending reference capture')
            const raw = syncValue(recapture.call(host, event.reference as never))
            if (this.#poison) throw this.#poison
            if (this.#epoch !== epoch) return fail('pending reference capture must not mutate the queue')
            const reference = copyOriginalNotificationReference(raw)
            if (
              reference.currentHandle.low !== event.reference.currentHandle.low ||
              reference.currentHandle.high !== event.reference.currentHandle.high ||
              reference.saved.reservedTail !== event.reference.saved.reservedTail
            )
              return fail('pending capture changed current handle or reserved tail')
            const recaptured: OriginalPositionNotification = Object.freeze({ ...event, reference })
            this.#assign({
              ...beforeCapture,
              main: insert(beforeCapture.main, recaptured),
              count: beforeCapture.count + 1,
            })
            promoted++
          } catch (error) {
            fault = faultMessage(error)
            this.#assign({ ...this.#live(), fault })
            diagnostics.push(Object.freeze({ kind: 'fault', phase: 'promotion', id: event.id, reason: fault }))
          }
        }
      } finally {
        this.#poison = null
        this.#pumping = false
      }
    }
    if (diagnostics.length > MAX_DIAGNOSTICS + 1) return fail('diagnostic admission bound exceeded')
    return Object.freeze({
      processed,
      dispatched,
      skippedNull,
      dropped,
      promoted,
      promotionDropped,
      budgetReached,
      fault,
      diagnostics: Object.freeze(diagnostics),
    })
  }
  inspect(): OriginalPositionNotificationsSnapshot {
    const state = this.#live()
    return Object.freeze({
      format: 'openarcanum-original-position-notifications-inspection',
      version: 1,
      profile: 'source-scoped-notification32-v1',
      gameTime: state.gameTime,
      main: entries(state.main),
      pending: entries(state.pending),
      processing: this.#processing,
      fault: state.fault,
      nextId: state.nextId,
      scope: 'private inspection only; not an admitted save document',
    })
  }
  /** Save exactly the idle lane state, including faults and pending work.
   * No reference validation, recapture, refresh, promotion or clock pump runs. */
  checkpoint(): OriginalPositionNotificationsCheckpoint {
    return checkpoint(this.#idle())
  }
  /** Pure reversible modern restore. A genuine world registry must separately
   * review/remap current handles before admitting the restored world; this
   * method and its saved raw IDs supply no allocation/lookup capability. Pump
   * continues to require its normal trusted validation host. */
  prepareRestore(value: unknown): PreparedOriginalPositionNotificationsRestore {
    const before = this.#idle(),
      baselineEpoch = this.#epoch,
      after = checkpointState(value, this.#maximum),
      candidate = checkpoint(after)
    let applied = false,
      finished = false,
      appliedEpoch = -1
    const preflight = () => {
      if (finished || applied || this.#idle() !== before || this.#epoch !== baselineEpoch)
        return fail('prepared checkpoint restore was superseded')
    }
    const canRollback = () => {
      this.#idle()
      if (applied && (finished || this.#state !== after || this.#epoch !== appliedEpoch))
        return fail('prepared checkpoint restore rollback was superseded')
    }
    return Object.freeze({
      candidate,
      preflight,
      preflightApply: preflight,
      apply: () => {
        preflight()
        this.#assign(after)
        applied = true
        appliedEpoch = this.#epoch
      },
      preflightRollback: canRollback,
      rollback: () => {
        canRollback()
        if (applied) {
          this.#assign(before)
          applied = false
        }
        finished = true
      },
      discard: () => {
        finished = true
      },
    })
  }
  /** Hosts which choose drained-only native-style persistence can still use
   * this explicit boundary. It never silently drops work or serializes it as
   * ordinary ScriptEngine scheduled calls. */
  assertDrained(): void {
    const state = this.#mutable()
    if (this.#pumping || state.count !== 0) return fail('checkpoint requires a drained notification boundary')
  }
  /** The type32-only portion of0045BCE0→0045BD70. It clears every node
   * from both lists, never filters by saved map. It is not full map closure. */
  clearForMapClose32(): void {
    const state = this.#mutable()
    this.#assign({ ...state, main: null, pending: null, count: 0 })
  }
  dispose(): void {
    if (this.#pumping) {
      const error = new OriginalPositionNotificationsError('cannot dispose during notification callback')
      this.#poison ??= error
      throw error
    }
    this.#state = null
    this.#epoch++
    this.#poison = null
  }
}
