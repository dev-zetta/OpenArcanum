// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'

export interface OriginalNpcAgendaHandle {
  readonly low: number
  readonly high: number
}
export interface OriginalNpcAgendaPoint {
  readonly low: number
  readonly high: number
}
/** The thirteen DWORDs initialized by 004A88D0. State is derived by 004AAB00,
 * not from NPC_AI_DATA's packet number. This DTO grants no actor or owner. */
export interface OriginalNpcAgendaContext {
  actor: OriginalNpcAgendaHandle
  target: OriginalNpcAgendaHandle | null
  state: 0 | 1 | 2 | 3
  action: 0 | 1 | 2 | 3
  spell: number
  category: number
  item: OriginalNpcAgendaHandle | null
  leader: OriginalNpcAgendaHandle | null
  targetMode: number
}
export interface OriginalNpcAgendaDefinition {
  readonly profile: 'source-npc-event10-recurring-cold-v1'
  readonly contentIdentity: string
  readonly objectId: string
  readonly sourceIdentity: string
}
export interface OriginalNpcAgendaSnapshot extends OriginalNpcAgendaDefinition {
  readonly version: 1
  readonly clockGameMs: number
  readonly nextDueGameMs: number | null
  readonly callbacks: number
}
export interface OriginalNpcAgendaHost {
  /** Genuine draft guard. The defining Source owner also owns its live,
   * finalizer, physical apply/undo and restore proofs. */
  guard<T>(body: () => T): T
  assertCurrent(): void
  dead(): boolean
  /** Actual 004B6D70 combat-turn processing flag, not dialogue. */
  combatActive(): boolean
  nearestDistance(): number | null
  heartbeat19(): boolean
  /** True iff actual 00410060 returns zero (A84F0 top gate). */
  defaultAiEnabled(): boolean
  context(): OriginalNpcAgendaContext
  /** Exact 004A8570 prefix through the Generator gate. May execute its reached
   * native hooks/mutations. Returning true is not a peaceful-state shortcut. */
  preEquipment(context: OriginalNpcAgendaContext): boolean
  readNpcFlags(): number
  maintain(kind: 'all' | 'weapon', target: OriginalNpcAgendaHandle | null): void
  writeNpcFlags(before: number, after: number): void
  /** Exact 004A8570 post-maintenance 0x1000000/leader/SOURCE-pool branch. */
  postEquipment(context: OriginalNpcAgendaContext): boolean
  recovery(context: OriginalNpcAgendaContext): boolean
  consumables(context: OriginalNpcAgendaContext): boolean
  targets(context: OriginalNpcAgendaContext): void
  dispatch(context: OriginalNpcAgendaContext): void
  /** 004AD200's non-near branch: interrupt/follower/loaded-sector and removal
   * effects must be performed or explicitly refused by the genuine host. */
  far(): 'reschedule' | 'retired'
}
export interface PreparedOriginalNpcAgenda extends PreparedScriptParticipant {
  readonly after: OriginalNpcAgendaSnapshot
  rollback(): void
}
/** Immediate entry owns neither Heartbeat19 nor event10 recurrence. The same
 * ordered body below is shared by this entry and the recurring native driver. */
export type OriginalNpcImmediateAiHost = Pick<
  OriginalNpcAgendaHost,
  | 'guard'
  | 'assertCurrent'
  | 'defaultAiEnabled'
  | 'context'
  | 'preEquipment'
  | 'readNpcFlags'
  | 'maintain'
  | 'writeNpcFlags'
  | 'postEquipment'
  | 'recovery'
  | 'consumables'
  | 'targets'
  | 'dispatch'
>
const own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  proto = Object.getPrototypeOf,
  freeze = Object.freeze,
  apply = Reflect.apply,
  has = Object.prototype.hasOwnProperty
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC agenda: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)
const clock = (value: unknown): value is number => integer(value) && value >= 0
const u32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff
const i32 = (value: unknown): value is number => integer(value) && value >= -0x80000000 && value <= 0x7fffffff
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 4096
function exact(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    !!value && typeof value === 'object' && !types.isProxy(value) && !Array.isArray(value),
    'own DATA object required',
  )
  check(proto(value) === Object.prototype || proto(value) === null, 'plain own DATA object required')
  check(keys(value).length === names.length, 'object shape differs')
  const result: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const d = own(value, name)
    check(d && apply(has, d, ['value']), 'own DATA ' + name + ' required')
    result[name] = d.value
  }
  return result
}
function handle(value: unknown): OriginalNpcAgendaHandle | null {
  if (value === null) return null
  const v = exact(value, ['low', 'high'])
  check(u32(v.low) && u32(v.high) && (v.low !== 0 || v.high !== 0), 'non-NULL native handle required')
  return freeze({ low: v.low, high: v.high }) as OriginalNpcAgendaHandle
}
function point(value: unknown): OriginalNpcAgendaPoint {
  const v = exact(value, ['low', 'high'])
  check(u32(v.low) && u32(v.high), 'native LOCATION required')
  return freeze({ low: v.low, high: v.high }) as OriginalNpcAgendaPoint
}
function sync<T>(value: T): T {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    // Refuse unknown Proxy and accessor thenables before observing any getter.
    // Native/context DTO validation follows this synchronous-result check.
    let target: object | null = value,
      then: unknown
    for (let depth = 0; target !== null; depth++) {
      check(depth < 32 && !types.isProxy(target), 'own DATA native port result required')
      const d = own(target, 'then')
      if (d) {
        check(apply(has, d, ['value']), 'own DATA thenable required')
        then = d.value
        break
      }
      target = proto(target)
    }
    if (typeof then === 'function') {
      void Promise.resolve(value).catch(() => {})
      fail('native port must finish synchronously')
    }
  }
  return value
}
function noResult(action: () => unknown): void {
  check(sync(action()) === undefined, 'native void port returned a value')
}
function truth(action: () => unknown): boolean {
  const value = sync(action())
  check(typeof value === 'boolean', 'native boolean port required')
  return value
}
function flags(action: () => unknown): number {
  const value = sync(action())
  check(u32(value), 'native unsigned flags required')
  return value
}
function distance(action: () => unknown): number | null {
  const value = sync(action())
  check(value === null || integer(value), 'native nearest distance required')
  return value
}
export function originalNpcAgendaDelay(nearestDistance: number | null): number {
  check(nearestDistance === null || integer(nearestDistance), 'native nearest distance required')
  const d = nearestDistance !== null && nearestDistance >= 0 && nearestDistance <= 30 ? nearestDistance : 30
  return 250 + Math.trunc((d * 4750) / 30)
}
const definitionKeys = ['profile', 'contentIdentity', 'objectId', 'sourceIdentity'] as const,
  snapshotKeys = [...definitionKeys, 'version', 'clockGameMs', 'nextDueGameMs', 'callbacks'] as const,
  contextKeys = ['actor', 'target', 'state', 'action', 'spell', 'category', 'item', 'leader', 'targetMode'] as const
function definition(value: OriginalNpcAgendaDefinition): OriginalNpcAgendaDefinition {
  const v = exact(value, definitionKeys)
  check(
    v.profile === 'source-npc-event10-recurring-cold-v1' &&
      text(v.contentIdentity) &&
      text(v.objectId) &&
      text(v.sourceIdentity),
    'definition differs',
  )
  return freeze({
    profile: v.profile,
    contentIdentity: v.contentIdentity,
    objectId: v.objectId,
    sourceIdentity: v.sourceIdentity,
  }) as OriginalNpcAgendaDefinition
}
function context(value: OriginalNpcAgendaContext, actor?: OriginalNpcAgendaHandle): OriginalNpcAgendaContext {
  const v = exact(value, contextKeys),
    actual = handle(v.actor)
  check(actual, 'context actor is NULL')
  if (actor) check(actual.low === actor.low && actual.high === actor.high, 'context actor changed')
  handle(v.target)
  handle(v.item)
  handle(v.leader)
  check(
    integer(v.state) &&
      v.state >= 0 &&
      v.state <= 3 &&
      integer(v.action) &&
      v.action >= 0 &&
      v.action <= 3 &&
      i32(v.spell) &&
      i32(v.category) &&
      i32(v.targetMode),
    'context DWORD differs',
  )
  return value
}

// The private native driver never consults ambient globals between ports. The
// generic prepare/validators below retain their existing public-host behavior.
const nativeInteger = Number.isSafeInteger,
  nativeTrunc = Math.trunc,
  nativeProxy = types.isProxy,
  nativeArray = Array.isArray,
  nativeObjectPrototype = Object.prototype,
  nativeCreate = Object.create,
  nativeDefine = Object.defineProperty,
  nativeError = Error,
  nativeWeakMap = WeakMap,
  nativeWeakGet = WeakMap.prototype.get,
  nativeWeakSet = WeakMap.prototype.set,
  nativeWeakDelete = WeakMap.prototype.delete
interface NativeAgendaFrame {
  readonly kernel: OriginalNpcAgenda
  readonly host: OriginalNpcAgendaHost
  readonly callback: () => void
  readonly reservation: object
  readonly parent: NativeAgendaFrame | null
  readonly current: () => boolean
  phase: 'guard' | 'running' | 'completed' | 'poisoned' | 'closed'
  failed: boolean
  fault: unknown
}
let nativeFailureFrame: NativeAgendaFrame | null = null
const nativeErrorInProgress = freeze(
    nativeDefine(new nativeError('Original NPC agenda: native validation failure is being constructed'), 'code', {
      __proto__: null,
      value: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA',
      enumerable: true,
    } as PropertyDescriptor),
  ),
  nativeFrames = new nativeWeakMap<object, NativeAgendaFrame>(),
  nativeHandleKeys = freeze(['low', 'high'] as const),
  nativeContextKeys = freeze([
    'actor',
    'target',
    'state',
    'action',
    'spell',
    'category',
    'item',
    'leader',
    'targetMode',
  ] as const),
  nativePortKeys = freeze([
    'assertCurrent',
    'dead',
    'combatActive',
    'nearestDistance',
    'heartbeat19',
    'defaultAiEnabled',
    'context',
    'preEquipment',
    'readNpcFlags',
    'maintain',
    'writeNpcFlags',
    'postEquipment',
    'recovery',
    'consumables',
    'targets',
    'dispatch',
    'far',
  ] as const)
function nativeFail(detail: string, frame: NativeAgendaFrame | null = nativeFailureFrame): never {
  // Error's captured constructor may still consult engine error hooks. Poison
  // BEFORE construction, so even construction-time reentry has no credit.
  if (frame) {
    if (frame.failed) throw frame.fault
    frame.failed = true
    frame.phase = 'poisoned'
    frame.fault = nativeErrorInProgress
  }
  try {
    const error = new nativeError('Original NPC agenda: ' + detail)
    nativeDefine(error, 'code', {
      __proto__: null,
      value: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA',
      enumerable: true,
      configurable: true,
      writable: true,
    } as PropertyDescriptor)
    if (frame) frame.fault = error
    throw error
  } catch (error) {
    if (frame) frame.fault = error
    throw error
  }
}
function nativeCheck(
  value: unknown,
  detail: string,
  frame: NativeAgendaFrame | null = nativeFailureFrame,
): asserts value {
  if (!value) nativeFail(detail, frame)
}
const nativeInt = (value: unknown): value is number => typeof value === 'number' && nativeInteger(value),
  nativeClock = (value: unknown): value is number => nativeInt(value) && value >= 0,
  nativeU32 = (value: unknown): value is number => nativeInt(value) && value >= 0 && value <= 0xffffffff,
  nativeI32 = (value: unknown): value is number => nativeInt(value) && value >= -0x80000000 && value <= 0x7fffffff
function nativeExact(value: unknown, names: readonly string[]): Record<string, unknown> {
  nativeCheck(
    !!value && typeof value === 'object' && !nativeProxy(value) && !nativeArray(value),
    'own DATA object required',
  )
  const prototype = proto(value)
  nativeCheck(prototype === nativeObjectPrototype || prototype === null, 'plain own DATA object required')
  nativeCheck(keys(value).length === names.length, 'object shape differs')
  const result = nativeCreate(null) as Record<string, unknown>
  for (let i = 0; i < names.length; i++) {
    const name = names[i]!,
      d = own(value, name)
    nativeCheck(d && apply(has, d, ['value']), 'own DATA ' + name + ' required')
    result[name] = d.value
  }
  return result
}
function nativeHandle(value: unknown): OriginalNpcAgendaHandle | null {
  if (value === null) return null
  const v = nativeExact(value, nativeHandleKeys)
  nativeCheck(nativeU32(v.low) && nativeU32(v.high) && (v.low !== 0 || v.high !== 0), 'non-NULL native handle required')
  return freeze({ low: v.low, high: v.high }) as OriginalNpcAgendaHandle
}
function nativeContext(value: OriginalNpcAgendaContext, actor?: OriginalNpcAgendaHandle): OriginalNpcAgendaContext {
  const v = nativeExact(value, nativeContextKeys),
    actual = nativeHandle(v.actor)
  nativeCheck(actual, 'context actor is NULL')
  if (actor) nativeCheck(actual.low === actor.low && actual.high === actor.high, 'context actor changed')
  nativeHandle(v.target)
  nativeHandle(v.item)
  nativeHandle(v.leader)
  nativeCheck(
    nativeInt(v.state) &&
      v.state >= 0 &&
      v.state <= 3 &&
      nativeInt(v.action) &&
      v.action >= 0 &&
      v.action <= 3 &&
      nativeI32(v.spell) &&
      nativeI32(v.category) &&
      nativeI32(v.targetMode),
    'context DWORD differs',
  )
  return value
}
function nativeVoid(action: () => unknown): void {
  nativeCheck(action() === undefined, 'native void port returned a value')
}
function nativeTruth(action: () => unknown): boolean {
  const value = action()
  nativeCheck(typeof value === 'boolean', 'native boolean port required')
  return value
}
function nativeFlags(action: () => unknown): number {
  const value = action()
  nativeCheck(nativeU32(value), 'native unsigned flags required')
  return value
}
function nativeDistance(action: () => unknown): number | null {
  const value = action()
  nativeCheck(value === null || nativeInt(value), 'native nearest distance required')
  return value
}
/**4A84F0 after its map/network gate. Both ordinary event10 and immediate
 * damage reactions use this body. Heartbeat19 and recurrence belong only to
 * event10's caller and must not be invented for the immediate entry. */
function nativeDefaultAi(ports: OriginalNpcImmediateAiHost): void {
  if (!nativeTruth(() => ports.defaultAiEnabled())) return
  const c = nativeContext(ports.context()),
    actor = freeze({ low: c.actor.low, high: c.actor.high }),
    validate = () => nativeContext(c, actor)
  if (nativeTruth(() => ports.preEquipment(c))) {
    validate()
    const beforeFlags = nativeFlags(() => ports.readNpcFlags()),
      kind = (beforeFlags & 0x40) !== 0 ? 'all' : (beforeFlags & 0x80) !== 0 ? 'weapon' : null
    validate()
    if (kind) {
      nativeVoid(() => ports.maintain(kind, c.target))
      validate()
      const fresh = nativeFlags(() => ports.readNpcFlags())
      validate()
      nativeVoid(() => ports.writeNpcFlags(fresh, (fresh & ~(kind === 'all' ? 0xc0 : 0x80)) >>> 0))
      validate()
    }
    const admitted = nativeTruth(() => ports.postEquipment(c))
    validate()
    if (admitted) {
      const recovered = nativeTruth(() => ports.recovery(c))
      validate()
      if (!recovered) {
        const consumed = nativeTruth(() => ports.consumables(c))
        validate()
        if (!consumed) {
          nativeVoid(() => ports.targets(c))
          validate()
        }
      }
      nativeVoid(() => ports.dispatch(c))
      validate()
    }
  } else validate()
}
/**4A84F0 without constructing a recurring agenda or changing a deadline.
 * This pure dispatcher grants no Source actor/effect capability. Its genuine
 * host must authenticate the actual world and draft before every game port. */
export function runOriginalNpcImmediateAi(host: OriginalNpcImmediateAiHost): void {
  nativeCheck(!!host && typeof host === 'object' && !nativeProxy(host), 'own DATA immediate AI host required', null)
  const names = [
      'assertCurrent',
      'defaultAiEnabled',
      'context',
      'preEquipment',
      'readNpcFlags',
      'maintain',
      'writeNpcFlags',
      'postEquipment',
      'recovery',
      'consumables',
      'targets',
      'dispatch',
    ] as const,
    ports = nativeCreate(null) as OriginalNpcImmediateAiHost
  let entered = false,
    running = false,
    completed = false,
    failed = false,
    fault: unknown
  const poison = (error: unknown): never => {
    if (!failed) {
      failed = true
      fault = error
    }
    throw fault
  }
  for (let index = 0; index < names.length; index++) {
    const name = names[index]!,
      d = own(host, name)
    nativeCheck(
      d &&
        apply(has, d, ['value']) &&
        typeof d.value === 'function' &&
        !nativeProxy(d.value) &&
        !types.isAsyncFunction(d.value),
      'synchronous own immediate AI port ' + name + ' required',
      null,
    )
    const method = d.value
    nativeDefine(ports, name, {
      __proto__: null,
      value: (...args: unknown[]) => {
        if (failed) throw fault
        try {
          nativeCheck(running && !completed, 'immediate AI port outside its guard', null)
          return apply(method, host, args)
        } catch (error) {
          return poison(error)
        }
      },
    } as PropertyDescriptor)
  }
  const guard = own(host, 'guard')
  nativeCheck(
    guard &&
      apply(has, guard, ['value']) &&
      typeof guard.value === 'function' &&
      !nativeProxy(guard.value) &&
      !types.isAsyncFunction(guard.value),
    'synchronous own immediate AI guard required',
    null,
  )
  const result = apply(guard.value, host, [
    () => {
      if (failed) throw fault
      try {
        nativeCheck(!entered, 'immediate AI guard replay', null)
        entered = true
        running = true
        nativeVoid(() => ports.assertCurrent())
        nativeDefaultAi(ports)
        nativeVoid(() => ports.assertCurrent())
        completed = true
      } catch (error) {
        return poison(error)
      } finally {
        running = false
      }
    },
  ])
  if (failed) throw fault
  nativeCheck(entered && completed && result === undefined, 'actual completed immediate AI guard required', null)
}
function nativeDelay(nearestDistance: number | null): number {
  nativeCheck(nearestDistance === null || nativeInt(nearestDistance), 'native nearest distance required')
  const d = nearestDistance !== null && nearestDistance >= 0 && nearestDistance <= 30 ? nearestDistance : 30
  return 250 + nativeTrunc((d * 4750) / 30)
}
function nativePoison(frame: NativeAgendaFrame, error: unknown): never {
  if (!frame.failed) {
    frame.failed = true
    frame.fault = error
  }
  frame.phase = 'poisoned'
  throw frame.fault
}
/** Identity-only admission for the defining Source Host guard. The record is
 * private and this predicate neither registers a callback nor grants Source
 * authority. The Host must separately join its actual preparing row/kernel. */
export function isOriginalNpcAgendaNativeCallback(
  kernel: OriginalNpcAgenda,
  host: OriginalNpcAgendaHost,
  callback: unknown,
): boolean {
  if (typeof callback !== 'function') return false
  const frame = apply(nativeWeakGet, nativeFrames, [callback]) as NativeAgendaFrame | undefined
  return (
    !!frame &&
    frame.kernel === kernel &&
    frame.host === host &&
    frame.callback === callback &&
    !frame.failed &&
    (frame.phase === 'guard' || frame.phase === 'running') &&
    frame.current()
  )
}
/** Identity-only check for a nested same-draft Source reaction. A saved Host
 * or a guard which has not entered its callback cannot suspend a timer. */
export function isOriginalNpcAgendaNativeInvocation(kernel: OriginalNpcAgenda, host: OriginalNpcAgendaHost): boolean {
  const frame = nativeFailureFrame
  return (
    !!frame &&
    frame.kernel === kernel &&
    frame.host === host &&
    !frame.failed &&
    frame.phase === 'running' &&
    frame.current()
  )
}

const delays = new Set(Array.from({ length: 31 }, (_, d) => originalNpcAgendaDelay(d)))
/** Ordinary recurring mode0 event10 only. Cold enrollment is explicitly the
 * 004AD6E0 policy; this never imports a native saved queue, runs FirstHeartbeat10,
 * teleports the actor, adds initial jitter or allocates an animation slot. */
export default class OriginalNpcAgenda {
  readonly #definition: OriginalNpcAgendaDefinition
  #state: OriginalNpcAgendaSnapshot
  #pending: object | null = null
  #closed = false
  constructor(
    value: OriginalNpcAgendaDefinition,
    initial: Readonly<{ clockGameMs: number; nearestDistance: number | null }>,
  ) {
    this.#definition = definition(value)
    const v = exact(initial, ['clockGameMs', 'nearestDistance'])
    check(clock(v.clockGameMs) && (v.nearestDistance === null || integer(v.nearestDistance)), 'cold schedule differs')
    const due = v.clockGameMs + originalNpcAgendaDelay(v.nearestDistance)
    check(clock(due), 'cold deadline overflow')
    this.#state = freeze({
      ...this.#definition,
      version: 1,
      clockGameMs: v.clockGameMs,
      nextDueGameMs: due,
      callbacks: 0,
    })
  }
  get definition(): OriginalNpcAgendaDefinition {
    return this.#definition
  }
  snapshot(): OriginalNpcAgendaSnapshot {
    check(!this.#closed && !this.#pending, 'closed or pending agenda')
    return this.#state
  }
  validateCheckpoint(value: unknown, clockGameMs: number): OriginalNpcAgendaSnapshot {
    const v = exact(value, snapshotKeys)
    check(clock(clockGameMs) && v.version === 1, 'checkpoint version or clock differs')
    for (const key of definitionKeys) check(v[key] === this.#definition[key], 'checkpoint Source binding differs')
    check(clock(v.clockGameMs) && v.clockGameMs <= clockGameMs && clock(v.callbacks), 'checkpoint counters differ')
    check(
      v.nextDueGameMs === null
        ? v.callbacks > 0
        : clock(v.nextDueGameMs) && delays.has(v.nextDueGameMs - v.clockGameMs),
      'checkpoint recurring deadline differs',
    )
    return freeze({
      ...this.#definition,
      version: 1,
      clockGameMs: v.clockGameMs,
      nextDueGameMs: v.nextDueGameMs,
      callbacks: v.callbacks,
    }) as OriginalNpcAgendaSnapshot
  }
  prepareRestore(value: unknown, clockGameMs: number): PreparedOriginalNpcAgenda {
    check(!this.#closed && !this.#pending, 'closed or pending agenda')
    return this.#prepare(this.validateCheckpoint(value, clockGameMs))
  }
  prepare(clockGameMs: number, host: OriginalNpcAgendaHost): PreparedOriginalNpcAgenda | null {
    check(
      !this.#closed && !this.#pending && clock(clockGameMs) && clockGameMs >= this.#state.clockGameMs,
      'closed, pending or superseded agenda clock',
    )
    const before = this.#state
    if (before.nextDueGameMs === null || clockGameMs < before.nextDueGameMs) return null
    // Capture the actual port functions once before invoking the real guard.
    const names = [
      'assertCurrent',
      'dead',
      'combatActive',
      'nearestDistance',
      'heartbeat19',
      'defaultAiEnabled',
      'context',
      'preEquipment',
      'readNpcFlags',
      'maintain',
      'writeNpcFlags',
      'postEquipment',
      'recovery',
      'consumables',
      'targets',
      'dispatch',
      'far',
    ] as const
    const ports = Object.create(null) as OriginalNpcAgendaHost
    for (const name of names) {
      const fn = host[name]
      check(typeof fn === 'function', 'missing native port ' + name)
      Object.defineProperty(ports, name, { value: (...args: unknown[]) => apply(fn, host, args) })
    }
    const guard = host.guard
    check(typeof guard === 'function', 'genuine draft guard required')
    let next: OriginalNpcAgendaSnapshot | undefined,
      invoked = false
    const reservation = {}
    this.#pending = reservation
    try {
      sync(
        apply(guard, host, [
          () => {
            check(
              !invoked && this.#pending === reservation && this.#state === before,
              'native guard replay or superseded agenda',
            )
            invoked = true
            noResult(() => ports.assertCurrent())
            let near = false
            if (!truth(() => ports.dead()) && !truth(() => ports.combatActive())) {
              const d = distance(() => ports.nearestDistance())
              near = d !== null && d >= 0 && d <= 30
            }
            let recurring = true
            if (near) {
              if (truth(() => ports.heartbeat19())) {
                check(
                  (flags(() => ports.readNpcFlags()) & 0x80000) === 0,
                  'ordinary event reached the Generator callback',
                )
                if (truth(() => ports.defaultAiEnabled())) {
                  const c = context(sync(ports.context())),
                    actor = freeze({ low: c.actor.low, high: c.actor.high })
                  const validate = () => context(c, actor)
                  if (truth(() => ports.preEquipment(c))) {
                    validate()
                    const beforeFlags = flags(() => ports.readNpcFlags()),
                      kind = (beforeFlags & 0x40) !== 0 ? 'all' : (beforeFlags & 0x80) !== 0 ? 'weapon' : null
                    validate()
                    if (kind) {
                      noResult(() => ports.maintain(kind, c.target))
                      validate()
                      const fresh = flags(() => ports.readNpcFlags())
                      validate()
                      noResult(() => ports.writeNpcFlags(fresh, (fresh & ~(kind === 'all' ? 0xc0 : 0x80)) >>> 0))
                      validate()
                    }
                    const admitted = truth(() => ports.postEquipment(c))
                    validate()
                    if (admitted) {
                      const recovered = truth(() => ports.recovery(c))
                      validate()
                      if (!recovered) {
                        const consumed = truth(() => ports.consumables(c))
                        validate()
                        if (!consumed) {
                          noResult(() => ports.targets(c))
                          validate()
                        }
                      }
                      noResult(() => ports.dispatch(c))
                      validate()
                    }
                  } else validate()
                }
              }
            } else {
              const outcome = sync(ports.far())
              check(outcome === 'reschedule' || outcome === 'retired', 'far callback outcome differs')
              recurring = outcome === 'reschedule'
            }
            // AD5D0 reads native PC distance again after all real callbacks.
            const due = recurring ? clockGameMs + originalNpcAgendaDelay(distance(() => ports.nearestDistance())) : null
            check((due === null || clock(due)) && clock(before.callbacks + 1), 'recurring counter or deadline overflow')
            noResult(() => ports.assertCurrent())
            next = freeze({ ...before, clockGameMs, nextDueGameMs: due, callbacks: before.callbacks + 1 })
          },
        ]),
      )
      check(
        next && this.#pending === reservation && this.#state === before,
        'genuine draft guard omitted or superseded the callback',
      )
      return this.#prepare(next, reservation)
    } catch (error) {
      if (this.#pending === reservation) this.#pending = null
      throw error
    }
  }
  /** Fixed native continuation. Only the defining genuine Source Host guard
   * may use its private callback identity to share a preceding physical close.
   * Generic prepare remains unchanged and all first/final ports stay ordered. */
  prepareNative(clockGameMs: number, host: OriginalNpcAgendaHost): PreparedOriginalNpcAgenda | null {
    return this.#nativePrepare(clockGameMs, host, false)
  }
  /** Immediate4A84F0, without Heartbeat or a timer transition. AI effects
   * already enlist their own actual owners in the encompassing draft. Release
   * this invocation's temporary kernel reservation before another target's
   * reaction in that same draft; never install an invented event10 update. */
  runReactionNative(
    host: OriginalNpcAgendaHost,
    parentKernel?: OriginalNpcAgenda,
    parentHost?: OriginalNpcAgendaHost,
  ): void {
    const active = nativeFailureFrame
    let parent: NativeAgendaFrame | null = null
    if (parentKernel !== undefined || parentHost !== undefined) {
      nativeCheck(
        !!active &&
          active.kernel === parentKernel &&
          active.host === parentHost &&
          active.phase === 'running' &&
          !active.failed &&
          active.current(),
        'actual running native reaction parent required',
        null,
      )
      parent = active
    } else if (active?.kernel === this && active.phase === 'running' && !active.failed && active.current())
      parent = active
    const invocation = this.#nativePrepare(this.#state.clockGameMs, host, true, parent)!
    invocation.discard!()
  }
  #nativePrepare(
    clockGameMs: number,
    host: OriginalNpcAgendaHost,
    reaction: boolean,
    reactionParent: NativeAgendaFrame | null = null,
  ): PreparedOriginalNpcAgenda | null {
    const parent = nativeFailureFrame,
      previousReservation = this.#pending
    let ancestor = parent
    while (ancestor && ancestor.kernel !== this) ancestor = ancestor.parent
    const nested =
      reaction &&
      reactionParent !== null &&
      previousReservation !== null &&
      ancestor?.reservation === previousReservation &&
      ancestor.phase === 'running' &&
      !ancestor.failed &&
      ancestor.current()
    nativeCheck(
      !this.#closed &&
        (!previousReservation || nested) &&
        nativeClock(clockGameMs) &&
        clockGameMs >= this.#state.clockGameMs,
      'closed, pending or superseded agenda clock',
      null,
    )
    const before = this.#state
    if (!reaction && (before.nextDueGameMs === null || clockGameMs < before.nextDueGameMs)) return null
    nativeCheck(!!host && typeof host === 'object' && !nativeProxy(host), 'own DATA native host required', null)
    const ports = nativeCreate(null) as OriginalNpcAgendaHost
    let frame: NativeAgendaFrame
    for (let i = 0; i < nativePortKeys.length; i++) {
      const name = nativePortKeys[i]!,
        d = own(host, name)
      nativeCheck(
        d && apply(has, d, ['value']) && typeof d.value === 'function',
        'own DATA native port ' + name + ' required',
        null,
      )
      const fn = d.value
      nativeDefine(ports, name, {
        __proto__: null,
        value: (...args: unknown[]) => {
          if (frame.failed) throw frame.fault
          try {
            nativeCheck(frame.phase === 'running' && frame.current(), 'native port outside the actual callback', frame)
            const value = apply(fn, host, args)
            if (frame.failed) throw frame.fault
            return value
          } catch (error) {
            return nativePoison(frame, error)
          }
        },
      } as PropertyDescriptor)
    }
    const guardDescriptor = own(host, 'guard')
    nativeCheck(
      guardDescriptor && apply(has, guardDescriptor, ['value']) && typeof guardDescriptor.value === 'function',
      'own DATA genuine draft guard required',
      null,
    )
    const guard = guardDescriptor.value,
      reservation = {}
    let next: OriginalNpcAgendaSnapshot | undefined
    const callback = () => {
      if (frame.failed) throw frame.fault
      const previousFailureFrame = nativeFailureFrame
      nativeFailureFrame = frame
      try {
        nativeCheck(frame.phase === 'guard' && frame.current(), 'native guard replay or superseded agenda', frame)
        frame.phase = 'running'
        nativeVoid(() => ports.assertCurrent())
        if (reaction) {
          nativeDefaultAi(ports)
          nativeVoid(() => ports.assertCurrent())
          next = before
          frame.phase = 'completed'
          return
        }
        let near = false
        if (!nativeTruth(() => ports.dead()) && !nativeTruth(() => ports.combatActive())) {
          const d = nativeDistance(() => ports.nearestDistance())
          near = d !== null && d >= 0 && d <= 30
        }
        let recurring = true
        if (near) {
          if (nativeTruth(() => ports.heartbeat19())) {
            nativeCheck(
              (nativeFlags(() => ports.readNpcFlags()) & 0x80000) === 0,
              'ordinary event reached the Generator callback',
            )
            nativeDefaultAi(ports)
          }
        } else {
          const outcome = ports.far()
          nativeCheck(outcome === 'reschedule' || outcome === 'retired', 'far callback outcome differs')
          recurring = outcome === 'reschedule'
        }
        // Preserve AD5D0's fresh distance read and exact recurrence arithmetic.
        const due = recurring ? clockGameMs + nativeDelay(nativeDistance(() => ports.nearestDistance())) : null
        nativeCheck(
          (due === null || nativeClock(due)) && nativeClock(before.callbacks + 1),
          'recurring counter or deadline overflow',
        )
        nativeVoid(() => ports.assertCurrent())
        next = freeze({ ...before, clockGameMs, nextDueGameMs: due, callbacks: before.callbacks + 1 })
        frame.phase = 'completed'
      } catch (error) {
        nativePoison(frame, error)
      } finally {
        nativeFailureFrame = previousFailureFrame
      }
    }
    frame = {
      kernel: this,
      host,
      callback,
      reservation,
      parent,
      current: () => !this.#closed && this.#pending === reservation && this.#state === before,
      phase: 'guard',
      failed: false,
      fault: undefined,
    }
    this.#pending = reservation
    apply(nativeWeakSet, nativeFrames, [callback, frame])
    try {
      const result = apply(guard, host, [callback])
      if (frame.failed) throw frame.fault
      nativeCheck(result === undefined, 'native guard must finish synchronously without a value', frame)
      nativeCheck(
        next && frame.phase === 'completed' && frame.current(),
        'genuine draft guard omitted or superseded the callback',
        frame,
      )
      return this.#prepare(next, reservation, reaction ? previousReservation : null)
    } catch (error) {
      if (this.#pending === reservation) this.#pending = previousReservation
      // An explicit reaction belongs to the enclosing callback's transaction.
      // Independent prepareNative calls retain their separate failure scope.
      // Real reaction hosts also poison their common Script draft.
      if (reactionParent && reactionParent.phase === 'running' && !reactionParent.failed)
        nativePoison(reactionParent, error)
      return nativePoison(frame, error)
    } finally {
      frame.phase = 'closed'
      apply(nativeWeakDelete, nativeFrames, [callback])
    }
  }
  #prepare(
    after: OriginalNpcAgendaSnapshot,
    reservation?: object,
    previousReservation: object | null = null,
  ): PreparedOriginalNpcAgenda {
    const token = reservation ?? {},
      before = this.#state
    check(reservation ? this.#pending === reservation : this.#pending === null, 'agenda reservation differs')
    this.#pending = token
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const current = () =>
      check(
        !this.#closed &&
          this.#pending === token &&
          this.#state === (phase === 'applied' || phase === 'published' ? after : before),
        'agenda candidate was superseded',
      )
    return freeze({
      after,
      preflightApply: () => {
        current()
        check(phase === 'prepared', 'agenda apply replay')
      },
      apply: () => {
        current()
        check(phase === 'prepared', 'agenda apply replay')
        this.#state = after
        phase = 'applied'
      },
      preflightRollback: () => {
        current()
        check(phase === 'prepared' || phase === 'applied', 'agenda undo replay')
      },
      rollback: () => {
        current()
        check(phase === 'prepared' || phase === 'applied', 'agenda undo replay')
        this.#state = before
        phase = 'undone'
      },
      publish: () => {
        current()
        check(phase === 'applied', 'agenda publication before apply')
        phase = 'published'
        this.#pending = previousReservation
      },
      discard: () => {
        if (phase === 'discarded' || phase === 'published') return
        current()
        check(phase !== 'applied', 'rewind agenda before release')
        phase = 'discarded'
        this.#pending = previousReservation
      },
    })
  }
  dispose(): void {
    check(!this.#pending, 'finish agenda transaction before disposal')
    this.#closed = true
  }
}

export interface OriginalNpcAgendaStandpointHost {
  sleeping(): boolean
  objectFlags(): number
  leader(): OriginalNpcAgendaHandle | null
  hour(): number
  standpoint(kind: 'day' | 'night'): OriginalNpcAgendaPoint
  storedMap(): number
  currentMap(): number
  location(): OriginalNpcAgendaPoint
  readNpcFlags(): number
  writeNpcFlags(before: number, after: number): void
  random(min: number, max: number): number
  bed(at: OriginalNpcAgendaPoint): OriginalNpcAgendaHandle | null
  assignBed(bed: OriginalNpcAgendaHandle): void
  wake(): void
  wander(kind: 'wander' | 'wander-in-dark', at: OriginalNpcAgendaPoint, radius: 4): void
  requestMoveNear(at: OriginalNpcAgendaPoint, opaque7: 1): void
}
/** Recurring param0 004ACDB0. The <=1/4 test is agenda admission, not a
 * replacement for goal7's actual path/control or exact LOCATION completion. */
export function processOriginalNpcAgendaStandpoint(host: OriginalNpcAgendaStandpointHost): boolean {
  const asleep = truth(() => host.sleeping())
  if (!asleep && (flags(() => host.objectFlags()) & 0x102) !== 0) return false
  if (handle(sync(host.leader())) !== null) return false
  const hour = () => {
    const h = sync(host.hour())
    check(integer(h) && h >= 0 && h <= 23, 'native calendar hour required')
    return h
  }
  const day = hour(),
    target = point(sync(host.standpoint(day >= 6 && day < 21 ? 'day' : 'night'))),
    map = sync(host.storedMap()),
    active = sync(host.currentMap())
  check(u32(map) && u32(active), 'native stored/current map required')
  if (map !== active) return false
  const boundary = hour()
  if (boundary === 6 || boundary === 21) {
    const roll = sync(host.random(1, 1000))
    check(integer(roll) && roll >= 1 && roll <= 1000, 'native boundary RNG required')
    if (roll !== 1) return false
  }
  const at = point(sync(host.location())),
    before = flags(() => host.readNpcFlags()),
    d = Math.max(Math.abs(target.low - at.low), Math.abs(target.high - at.high))
  if (d <= ((before & 0x3000) !== 0 ? 4 : 1)) {
    let fresh = before
    if ((fresh & 0x200) === 0) {
      fresh = (fresh | 0x200) >>> 0
      noResult(() => host.writeNpcFlags(before, fresh))
      const bed = handle(sync(host.bed(target)))
      if (bed) noResult(() => host.assignBed(bed))
    }
    if (!asleep) {
      if ((fresh & 0x1000) !== 0) {
        noResult(() => host.wander('wander', target, 4))
        return true
      }
      if ((fresh & 0x2000) === 0) return false
      noResult(() => host.wander('wander-in-dark', target, 4))
    }
    return true
  }
  if (asleep) {
    noResult(() => host.wake())
    return true
  }
  if ((before & 0x200) !== 0) noResult(() => host.writeNpcFlags(before, (before & ~0x200) >>> 0))
  noResult(() => host.requestMoveNear(target, 1))
  return true
}
