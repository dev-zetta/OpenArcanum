// SPDX-License-Identifier: GPL-3.0-or-later
/** Original goal31 and its native control/termination tail. This numeric runner
 * owns neither a common scheduler allocation nor an actor/Source write grant. */
import { types } from 'node:util'
import { ORIGINAL_DEATH_GOAL_TABLE as DEATH_DATA } from '../combat/OriginalDeathAnimation'
import { readOriginalInitializedActorGoalData } from './OriginalActorGoalData'
import type { OriginalInitializedActorGoalData } from './OriginalActorGoalData'
import type { OriginalSpellGoalRow } from './OriginalSpellGoalContent'

export type OriginalDeathGoalPhase =
  | 'callback'
  | 'control'
  | 'forward-cleanup'
  | 'terminate'
  | 'cancel-events'
  | 'reverse-cleanup'
  | 'finish'
  | 'post-interrupt'
  | 'schedule'
export interface OriginalDeathGoalProcess {
  phase: OriginalDeathGoalPhase
  origin: 'event' | 'external' | 'budget'
  callbacks: number
  animationNative: number
  eventNative: number
  scheduleBase: 'current' | 'previous-event'
  control: number
  delay: number
  yielding: boolean
  reverseChecked: boolean
}
export interface OriginalDeathGoalState {
  readonly profile: 'original-death-goal-v1'
  actorId: string
  active: boolean
  flags: number
  currentState: number
  readonly data: OriginalInitializedActorGoalData
  /** Mutable original frame+48 ART; data retains initial packet words. */
  frameAid: number
  frameIntervalMs: number
  dueNative: number
  process: OriginalDeathGoalProcess | null
}
export interface OriginalDeathGoalContext {
  readonly state: OriginalDeathGoalState
  readonly data: OriginalInitializedActorGoalData
}
export interface OriginalDeathGoalHost {
  guard<T>(body: () => T): T
  validateActor(actorId: string): void
  validate(context: OriginalDeathGoalContext): void
  recover(context: OriginalDeathGoalContext, row: OriginalSpellGoalRow): number
  beginAnimation(context: OriginalDeathGoalContext): number
  updateAnimation(context: OriginalDeathGoalContext): number
  needsGetUp(context: OriginalDeathGoalContext): number //426F10
  needsUnconceal(context: OriginalDeathGoalContext): number //426E80
  selectDeathArt(context: OriginalDeathGoalContext): number //42BC10, writes state.frameAid
  applyDeathEffects(context: OriginalDeathGoalContext): number //42FED0
  finishDeath(context: OriginalDeathGoalContext): number //42FF40
  /** Whole433270, including the ignored controlled-slot query. Its native
   *75 00 branch still calls4B7CD0 with4; row.argument1 is not an AP cost. */
  debitAction(context: OriginalDeathGoalContext, cost: 4): number
  cleanupRoot(context: OriginalDeathGoalContext, argument: 1): number
  resetPathOnTerminate(context: OriginalDeathGoalContext): void
  rawInterruptMode(actorId: string): number
  cancelAnimationEvents(actorId: string): void
  freeSlot(actorId: string): void
  afterInterrupt(actorId: string): void
  budgetInterrupt(context: OriginalDeathGoalContext): void
}
const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  proto = Object.getPrototypeOf,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  promisePrototype = Promise.prototype,
  NativePromise = Promise,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original death goal: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_DEATH_GOAL' })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function integer(v: unknown, min: number, max: number): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded native integer required')
  return v
}
const u32 = (v: unknown) => integer(v, 0, 0xffffffff),
  i32 = (v: unknown) => integer(v, -0x80000000, 0x7fffffff),
  time = (v: unknown) => integer(v, 0, Number.MAX_SAFE_INTEGER)
function copy(input: unknown, budget = { left: 512 }): any {
  check(--budget.left >= 0, 'bounded numeric image required')
  if (input === null || typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number') {
    if (typeof input === 'number') check(Number.isFinite(input), 'finite numeric value required')
    return input
  }
  check(
    input && typeof input === 'object' && !isProxy(input) && [Object.prototype, null].includes(proto(input)),
    'ordinary numeric DATA required',
  )
  const out = Object.create(null)
  for (const key of keys(input)) {
    check(typeof key === 'string', 'numeric image symbols refused')
    const d = own(input, key)
    check(d && Object.hasOwn(d, 'value'), 'numeric own DATA required')
    out[key] = copy(d.value, budget)
  }
  return out
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of keys(value)) {
      const d = own(value, key)!
      frozen(d.value)
    }
    freeze(value)
  }
  return value
}
function validateState(input: unknown): OriginalDeathGoalState {
  const s = copy(input) as OriginalDeathGoalState
  check(
    s.profile === 'original-death-goal-v1' &&
      typeof s.actorId === 'string' &&
      s.actorId.length > 0 &&
      s.actorId.length <= 2048,
    'numeric actor identity required',
  )
  check(typeof s.active === 'boolean', 'active flag required')
  u32(s.flags)
  integer(s.currentState, 0, 8)
  u32(s.frameAid)
  u32(s.frameIntervalMs)
  time(s.dueNative)
  const d = s.data
  check(d && d.goalType === 31 && d.nativeByteLength === 376, 'initialized goal31 data required')
  u32(d.knownWords[30])
  u32(d.knownWords[18])
  u32(d.self.low)
  u32(d.self.high)
  check(d.self.low !== 0 || d.self.high !== 0, 'nonnull actor handle required')
  check(
    d.knownWords[0] === 31 && d.knownWords[2] === d.self.low && d.knownWords[3] === d.self.high,
    'initialized goal/self words differ',
  )
  for (const key of keys(d.knownWords)) u32(d.knownWords[key as unknown as number])
  if (s.process) {
    const p = s.process
    check(
      [
        'callback',
        'control',
        'forward-cleanup',
        'terminate',
        'cancel-events',
        'reverse-cleanup',
        'finish',
        'post-interrupt',
        'schedule',
      ].includes(p.phase),
      'known process phase required',
    )
    check(['event', 'external', 'budget'].includes(p.origin), 'native event origin required')
    integer(p.callbacks, 0, 101)
    time(p.animationNative)
    time(p.eventNative)
    check(p.scheduleBase === 'current' || p.scheduleBase === 'previous-event', 'accepted scheduling base required')
    u32(p.control)
    u32(p.delay)
    check(typeof p.yielding === 'boolean' && typeof p.reverseChecked === 'boolean', 'process control flags required')
    check(s.active || (p.phase === 'post-interrupt' && p.origin === 'event'), 'inactive continuation required')
  }
  return s
}
function row(
  callback: number,
  a: number,
  b: number,
  arg: number,
  f: number,
  fd: number,
  t: number,
  td: number,
): OriginalSpellGoalRow {
  return freeze({
    callback,
    params: freeze([a, b] as const),
    argument: arg,
    falseState: f >>> 0,
    falseDelay: fd,
    trueState: t >>> 0,
    trueDelay: td,
  })
}
const empty = () => row(0, 0, 0, 0, 0, 0, 0, 0)
/** Exact original005A93D0 rows. The body/registration owner is separate. */
export const ORIGINAL_DEATH_RUN_TABLE = freeze({
  id: 31,
  header: DEATH_DATA.header,
  rows: freeze(
    DEATH_DATA.rows.map(words => row(...(words as [number, number, number, number, number, number, number, number]))),
  ),
})
export function readOriginalDeathGoalState(input: unknown): OriginalDeathGoalState {
  return frozen(validateState(input))
}
export function createOriginalDeathGoalRun(
  actorId: string,
  data: OriginalInitializedActorGoalData,
  clockNative: number,
  frameIntervalMs: number,
): OriginalDeathGoalState {
  readOriginalInitializedActorGoalData(data)
  check(
    data.goalType === 31 && data.knownWords[30] !== undefined && data.knownWords[18] !== undefined,
    'actual initialized death31 animation DATA required',
  )
  return frozen(
    validateState({
      profile: 'original-death-goal-v1',
      actorId,
      data,
      frameAid: data.knownWords[18]!,
      active: true,
      flags: 1,
      currentState: 0,
      frameIntervalMs: u32(frameIntervalMs),
      dueNative: time(time(clockNative) + 5),
      process: null,
    }),
  )
}
function method(h: OriginalDeathGoalHost, name: keyof OriginalDeathGoalHost): Function {
  check(h && typeof h === 'object' && !isProxy(h), 'ordinary native host required')
  const d = own(h, name)
  check(
    d &&
      Object.hasOwn(d, 'value') &&
      typeof d.value === 'function' &&
      !isProxy(d.value) &&
      !types.isAsyncFunction(d.value),
    'reached synchronous native port required: ' + name,
  )
  return d.value
}
function call(h: OriginalDeathGoalHost, name: keyof OriginalDeathGoalHost, args: unknown[]): unknown {
  const value = apply(method(h, name), h, args)
  if (types.isPromise(value)) {
    if (!isProxy(value) && proto(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        base = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (Object.hasOwn(c, 'value') && c.value === NativePromise)) &&
        base &&
        Object.hasOwn(base, 'value') &&
        base.value === NativePromise &&
        s &&
        Object.hasOwn(s, 'get') &&
        s.get === speciesGetter
      )
        void apply(then, value, [undefined, () => {}])
    }
    fail('native port must finish synchronously')
  }
  return value
}
function nothing(value: unknown): void {
  check(value === undefined, 'void native result required')
}
function context(s: OriginalDeathGoalState): OriginalDeathGoalContext {
  return { state: s, data: s.data }
}
function port(
  h: OriginalDeathGoalHost,
  c: OriginalDeathGoalContext,
  name: keyof OriginalDeathGoalHost,
  args: unknown[] = [],
): unknown {
  nothing(call(h, 'validate', [c]))
  let result: unknown,
    fault: unknown,
    failed = false
  try {
    result = call(h, name, [c, ...args])
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    nothing(call(h, 'validate', [c]))
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Death native callback and owner close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
function actorPort(h: OriginalDeathGoalHost, id: string, name: keyof OriginalDeathGoalHost): unknown {
  nothing(call(h, 'validateActor', [id]))
  let result: unknown,
    fault: unknown,
    failed = false
  try {
    result = call(h, name, [id])
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    nothing(call(h, 'validateActor', [id]))
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Death actor callback and owner close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
function recover(h: OriginalDeathGoalHost, c: OriginalDeathGoalContext, r: OriginalSpellGoalRow): void {
  check(i32(port(h, c, 'recover', [r])) !== 0, 'native handle recovery unavailable')
}
function cleanup(s: OriginalDeathGoalState, h: OriginalDeathGoalHost): void {
  const c = context(s)
  recover(h, c, ORIGINAL_DEATH_RUN_TABLE.rows[14]!)
  i32(port(h, c, 'cleanupRoot', [1]))
}
export function interruptOriginalDeathGoalRun(
  input: OriginalDeathGoalState,
  clockNative: number,
): OriginalDeathGoalState {
  const s = validateState(input)
  if (!s.active) return input
  check(!s.process, 'actual callback arbitration required before interruption')
  s.flags = (s.flags | 2) >>> 0
  s.process = {
    origin: 'external',
    phase: 'cancel-events',
    callbacks: 0,
    animationNative: time(clockNative),
    eventNative: s.dueNative,
    scheduleBase: 'current',
    control: 0,
    delay: 0,
    yielding: false,
    reverseChecked: false,
  }
  return frozen(s)
}
/** One native callback/control boundary in the current accepted common event.
 * The owner retains the event and clone across boundaries; failure must poison
 * its transaction. This runner cannot select/skip an earlier scheduler event. */
export function stepOriginalDeathGoalRun(
  input: OriginalDeathGoalState,
  clockNative: number,
  scheduleBase: 'current' | 'previous-event',
  host: OriginalDeathGoalHost,
) {
  let invoked = false,
    accepted: unknown
  const result = call(host, 'guard', [
    () => {
      check(!invoked, 'native guard replay')
      invoked = true
      const s = validateState(input),
        clock = time(clockNative)
      nothing(call(host, 'validateActor', [s.actorId]))
      check(scheduleBase === 'current' || scheduleBase === 'previous-event', 'accepted clock base required')
      if (!s.active && !s.process)
        return (accepted = frozen({ status: 'inactive' as const, state: input, operation: null }))
      if (!s.process) {
        if (clock < s.dueNative)
          return (accepted = frozen({ status: 'not-due' as const, state: input, operation: null }))
        s.process = {
          origin: 'event',
          phase: (s.flags & 0x10000) !== 0 ? 'schedule' : 'callback',
          callbacks: 0,
          animationNative: clock,
          eventNative: s.dueNative,
          scheduleBase,
          control: 0,
          delay: (s.flags & 0x10000) !== 0 ? Math.max(s.frameIntervalMs, 100) : 0,
          yielding: false,
          reverseChecked: false,
        }
      }
      const p = s.process
      check(
        p.animationNative === clock && p.scheduleBase === scheduleBase,
        'resume the accepted native event clock/base',
      )
      let operation: number | string | null = null
      switch (p.phase) {
        case 'callback': {
          if (++p.callbacks > 100) {
            operation = 'budget-interrupt'
            p.origin = 'budget'
            nothing(port(host, context(s), 'budgetInterrupt'))
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'cancel-events'
            break
          }
          const r = ORIGINAL_DEATH_RUN_TABLE.rows[s.currentState]!,
            c = context(s)
          operation = r.callback
          recover(host, c, r)
          const value =
            s.currentState === 0
              ? (s.flags & 0x10) === 0
              : s.currentState === 1
                ? i32(port(host, c, 'updateAnimation')) !== 0
                : s.currentState === 2
                  ? i32(port(host, c, 'needsGetUp')) !== 0
                  : s.currentState === 3
                    ? i32(port(host, c, 'needsUnconceal')) !== 0
                    : s.currentState === 4
                      ? i32(port(host, c, 'selectDeathArt')) !== 0
                      : s.currentState === 5
                        ? i32(port(host, c, 'beginAnimation')) !== 0
                        : s.currentState === 6
                          ? i32(port(host, c, 'applyDeathEffects')) !== 0
                          : s.currentState === 7
                            ? i32(port(host, c, 'debitAction', [4])) !== 0
                            : i32(port(host, c, 'finishDeath')) !== 0
          if ((s.flags & 1) === 0) {
            s.active = false
            s.process = null
            break
          }
          if ((s.flags & 2) !== 0) {
            p.phase = 'cancel-events'
            break
          }
          p.control = value ? r.trueState : r.falseState
          p.delay = (value ? r.trueDelay : r.falseDelay) >>> 0
          p.yielding = (s.flags & 0x10000) !== 0
          p.phase = 'control'
          break
        }
        case 'control': {
          const control = p.control
          if ((control & 0xff000000) === 0) {
            check(control >= 1 && control <= 9 && control - 1 !== s.currentState, 'valid non-self goal31 edge required')
            s.currentState = control - 1
            p.phase = p.yielding || p.delay !== 0 ? 'schedule' : 'callback'
          } else if (control === 0x10000000) {
            s.currentState = 0
            p.phase = 'schedule'
          } else if (control === 0x90000000) {
            s.currentState = 0
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'forward-cleanup'
          } else fail('unsupported goal31 control')
          break
        }
        case 'forward-cleanup':
          operation = 0x42ffe0
          cleanup(s, host)
          p.phase = 'terminate'
          break
        case 'terminate':
          nothing(port(host, context(s), 'resetPathOnTerminate'))
          s.currentState = 0
          p.phase = 'cancel-events'
          break
        case 'cancel-events':
          operation = 'cancel-animation-events'
          p.reverseChecked = i32(actorPort(host, s.actorId, 'rawInterruptMode')) === 0
          nothing(actorPort(host, s.actorId, 'cancelAnimationEvents'))
          p.phase = p.reverseChecked ? 'reverse-cleanup' : 'finish'
          break
        case 'reverse-cleanup':
          operation = 0x42ffe0
          cleanup(s, host)
          p.phase = 'finish'
          break
        case 'finish':
          operation = 'free-slot'
          nothing(actorPort(host, s.actorId, 'freeSlot'))
          s.active = false
          s.flags = 0
          if (p.origin === 'event') p.phase = 'post-interrupt'
          else s.process = null
          break
        case 'post-interrupt':
          operation = 'post-interrupt'
          nothing(actorPort(host, s.actorId, 'afterInterrupt'))
          s.process = null
          break
        case 'schedule': {
          operation = 'schedule'
          const raw = p.delay === 0xfffffffe ? s.frameIntervalMs : p.delay
          const duration = ((raw === 0 ? 1 : raw) << 3) >>> 0
          s.dueNative = time((p.scheduleBase === 'current' ? p.animationNative : p.eventNative) + duration)
          s.process = null
          break
        }
      }
      validateState(s)
      return (accepted = frozen({
        status: s.process ? ('continued' as const) : !s.active ? ('ended' as const) : ('scheduled' as const),
        state: s,
        operation,
      }))
    },
  ])
  check(
    invoked &&
      result === accepted &&
      result !== null &&
      typeof result === 'object' &&
      !isProxy(result) &&
      !types.isPromise(result),
    'synchronous native guard result required',
  )
  return result as Readonly<{
    status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
    state: OriginalDeathGoalState
    operation: number | string | null
  }>
}
