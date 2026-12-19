// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalSpellGoalRow } from './OriginalSpellGoalContent'

export interface OriginalHealingHandle {
  readonly low: number
  readonly high: number
}
/** Already initialized native goal fields. This constructor does not perform
 *4350F0 admission/interrupts, allocate a Source actor or mint an animation cell. */
export interface OriginalHealingGoalPayload {
  self: OriginalHealingHandle
  target: OriginalHealingHandle
  kit: OriginalHealingHandle | null
  skillId: 10
  goalFlags: number
  rangeData: number
  word: number
}
export interface OriginalHealingGoalFrame extends OriginalHealingGoalPayload {
  goal: 33 | 34
}
type Phase =
  | 'callback'
  | 'control'
  | 'pop-cleanup'
  | 'pop'
  | 'forward-cleanup'
  | 'terminate'
  | 'cancel-events'
  | 'reverse-cleanup'
  | 'finish'
  | 'post-interrupt'
  | 'schedule'
export interface OriginalHealingGoalProcess {
  origin: 'event' | 'budget' | 'external'
  phase: Phase
  callbacks: number
  animationMs: number
  eventMs: number
  scheduleBase: 'current' | 'previous-event'
  control: number
  delay: number
  yielding: boolean
  cleanupIndex: number
  reverseChecked: boolean
}
export interface OriginalHealingGoalState {
  profile: 'original-npc-healing-goals-v1'
  actorId: string
  active: boolean
  flags: number
  currentState: number
  frames: OriginalHealingGoalFrame[]
  frameIntervalMs: number
  dueNative: number
  process: OriginalHealingGoalProcess | null
}
export interface OriginalHealingGoalContext {
  readonly state: OriginalHealingGoalState
  readonly frame: OriginalHealingGoalFrame
  readonly depth: number
}
export interface OriginalHealingGoalTable {
  readonly id: 33 | 34
  readonly header: readonly number[]
  readonly rows: readonly OriginalSpellGoalRow[]
}
export type OriginalHealingAnimationObservation =
  | Readonly<{ kind: 'blocked' | 'frozen' | 'missing' }>
  | Readonly<{ kind: 'frame'; aid: number; frame: number; frameCount: number; actionFrame: number }>
export interface OriginalHealingWordResult {
  readonly result: number
  readonly word: number | null
  readonly fps: number | null
}
export interface OriginalHealingBeginResult {
  readonly result: number
  readonly fps: number | null
}
export interface OriginalHealingEffectResult {
  readonly result: number
  readonly skillSucceeded: boolean
}
/** Ports stage the actual named native operations in one genuine Source
 * draft. validate authenticates the current actor/objects/cell/draft before
 * AND after every reached port, including a throwing one. No host is retained
 * in returned state and no numeric DTO grants a Source operation. Unreached
 * optional services need not exist. The common216 scheduler owns allocation,
 * clocks, event order and publication; this module never advances that clock. */
export interface OriginalHealingGoalHost {
  guard<T>(body: () => T): T
  /** Actor lifetime remains meaningful after native free removed the frame. */
  validateActor(actorId: string): void
  validate(context: OriginalHealingGoalContext): void
  /** Actual44DD80, with the supplied row's exact selectors. This may update
   * candidate handle fields via the genuine resolver, never fabricate IDs. */
  recover(context: OriginalHealingGoalContext, row: OriginalSpellGoalRow): number
  /** Actual425130 LOCATION/range and425840 ray/corner query, not distance only. */
  nearTarget(context: OriginalHealingGoalContext): number
  /** Whole42C0F0: ordered actor guards, actual target/actor LOCATION, angle,
   * aid rotation/validation and staged43EB30. Invalid ART still returns1. */
  faceTarget(context: OriginalHealingGoalContext): OriginalHealingWordResult
  /** Whole42BD40 with row literal12/0, staged action+frame0 word and metadata. */
  setAction(context: OriginalHealingGoalContext, action: 0 | 12): OriginalHealingWordResult
  /** Whole42CB10 guards/actual word write/metadata. The VM owns flag10/4/8. */
  beginAnimation(context: OriginalHealingGoalContext): OriginalHealingBeginResult
  /** Actual42CC80 guards, then5030B0/502B50. Frozen means its action14 /
   * CRITTER_FLAGS2&4 earlytrue branch. Missing means native metadata failure. */
  readAnimation(context: OriginalHealingGoalContext): OriginalHealingAnimationObservation
  /** Actual43F7F0 or502700, only at the boundary selected by the VM below. */
  applyAnimationFrame(context: OriginalHealingGoalContext, aid: number, operation: 'advance' | 'finish'): void
  /** Whole42A2A0: native target flags/AP/setup/skill effect. skillSucceeded is
   * EXACT payload bit1/skill success, which sets native slotflag40000 even when HP does not change. Native result1 means AP/setup ran, not a successful skill roll. */
  effect(context: OriginalHealingGoalContext): OriginalHealingEffectResult
  /** Actual433270's controlled-slot query is called even though75 00 does
   * not skip the cost4 operation. Native false still takes the same edge. */
  isControlledSlotActor(context: OriginalHealingGoalContext): number
  debitPop4(context: OriginalHealingGoalContext): number
  /** Actual42B090 including its native mode/flags guard and reached resets. */
  cleanupRoot(context: OriginalHealingGoalContext): number
  /** Pop's original path maximum/flags work; the common scratch owner stages
   * it. No cold-reset or replacement path is manufactured here. */
  resetPathOnPop(context: OriginalHealingGoalContext, control: number): void
  /** Termination's native ownerDepth=-1/path.flags|1, before cancellation. */
  resetPathOnTerminate(context: OriginalHealingGoalContext): void
  goalAdded(context: OriginalHealingGoalContext): void
  goalRemoved(context: OriginalHealingGoalContext): void
  rawInterruptMode(actorId: string): number
  cancelAnimationEvents(actorId: string): void
  freeSlot(actorId: string): void
  /** Actual423690/4B4320 tail: prove an original callbackNULL/headless branch
   * or stage the reached fidget2 request. Otherwise explicitly refuse. */
  afterInterrupt(actorId: string): void
  budgetInterrupt(context: OriginalHealingGoalContext): void
}
const freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing goals: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_GOAL',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown, minimum: number, maximum: number): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum,
    'bounded native integer required',
  )
  return value
}
const u32 = (value: unknown) => integer(value, 0, 0xffffffff),
  i32 = (value: unknown) => integer(value, -0x80000000, 0x7fffffff),
  time = (value: unknown) => integer(value, 0, Number.MAX_SAFE_INTEGER)
function plain(input: unknown, budget = { left: 2048 }): any {
  check(--budget.left >= 0, 'bounded numeric state required')
  if (input === null || typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number') {
    if (typeof input === 'number') check(Number.isFinite(input), 'finite numeric state required')
    return input
  }
  check(input && typeof input === 'object' && !types.isProxy(input), 'ordinary numeric state required')
  const array = Array.isArray(input),
    proto = Object.getPrototypeOf(input)
  check(
    array ? proto === Array.prototype : proto === Object.prototype || proto === null,
    'ordinary numeric state required',
  )
  const out: any = array ? [] : Object.create(null),
    keys = Reflect.ownKeys(input)
  if (array) {
    const n = descriptor(input, 'length')?.value
    integer(n, 0, 64)
    check(keys.length === n + 1, 'dense numeric array required')
  }
  for (const key of keys) {
    check(typeof key === 'string', 'symbol state refused')
    const d = descriptor(input, key)
    check(d && hasOwn(d, 'value'), 'numeric own DATA required')
    if (array && key === 'length') continue
    Object.defineProperty(out, key, {
      value: plain(d.value, budget),
      writable: true,
      enumerable: true,
      configurable: true,
    })
  }
  return out
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) frozen(child)
    freeze(value)
  }
  return value
}
function handle(value: OriginalHealingHandle, nonnull = true): void {
  check(value && typeof value === 'object', 'actual numeric handle required')
  u32(value.low)
  u32(value.high)
  if (nonnull) check(value.low !== 0 || value.high !== 0, 'nonnull selected actor/target required')
}
function context(state: OriginalHealingGoalState): OriginalHealingGoalContext {
  check(state.frames.length > 0, 'current native frame required')
  return { state, frame: state.frames[state.frames.length - 1]!, depth: state.frames.length - 1 }
}
function state(input: OriginalHealingGoalState): OriginalHealingGoalState {
  const s = plain(input) as OriginalHealingGoalState
  check(
    s.profile === 'original-npc-healing-goals-v1' &&
      typeof s.actorId === 'string' &&
      s.actorId.length > 0 &&
      s.actorId.length <= 2048,
    'numeric healing identity required',
  )
  check(typeof s.active === 'boolean', 'active flag required')
  u32(s.flags)
  integer(s.currentState, 0, 8)
  u32(s.frameIntervalMs)
  time(s.dueNative)
  check(Array.isArray(s.frames) && s.frames.length <= 8, 'native stack capacity8 required')
  for (const f of s.frames) {
    check(f.goal === 33 || f.goal === 34, 'only native33/34 frames supported')
    handle(f.self)
    handle(f.target)
    if (f.kit !== null) handle(f.kit)
    check(f.skillId === 10, 'selected native Heal10 required')
    u32(f.goalFlags)
    i32(f.rangeData)
    u32(f.word)
  }
  if (s.process) {
    const p = s.process
    check(s.active || (p.phase === 'post-interrupt' && p.origin === 'event'), 'inactive continuation invalid')
    check(['event', 'budget', 'external'].includes(p.origin), 'native origin required')
    check(
      [
        'callback',
        'control',
        'pop-cleanup',
        'pop',
        'forward-cleanup',
        'terminate',
        'cancel-events',
        'reverse-cleanup',
        'finish',
        'post-interrupt',
        'schedule',
      ].includes(p.phase),
      'native phase required',
    )
    integer(p.callbacks, 0, 101)
    time(p.animationMs)
    time(p.eventMs)
    check(p.scheduleBase === 'current' || p.scheduleBase === 'previous-event', 'explicit scheduling base required')
    u32(p.control)
    u32(p.delay)
    check(typeof p.yielding === 'boolean' && typeof p.reverseChecked === 'boolean', 'native control flags required')
    integer(p.cleanupIndex, -1, 7)
  }
  return s
}
/** Detached, bounded native numeric image only; this grants no Source,
 * scheduler cell, object handle, callback or Script transaction permission. */
export function readOriginalNpcHealingGoalState(input: unknown): OriginalHealingGoalState {
  return frozen(state(input as OriginalHealingGoalState))
}
function sync(value: unknown): unknown {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('native ports must finish synchronously')
  }
  return value
}
function method(host: OriginalHealingGoalHost, name: keyof OriginalHealingGoalHost): Function {
  check(host && typeof host === 'object' && !types.isProxy(host), 'ordinary native ports required')
  const d = descriptor(host, name)
  check(d && hasOwn(d, 'value') && typeof d.value === 'function', 'reached genuine native port required: ' + name)
  return d.value
}
function call(host: OriginalHealingGoalHost, name: keyof OriginalHealingGoalHost, args: unknown[]): unknown {
  return sync(Reflect.apply(method(host, name), host, args))
}
function nothing(value: unknown): void {
  check(value === undefined, 'void native result required')
}
function validate(host: OriginalHealingGoalHost, c: OriginalHealingGoalContext): void {
  nothing(call(host, 'validate', [c]))
}
function port(
  host: OriginalHealingGoalHost,
  c: OriginalHealingGoalContext,
  name: keyof OriginalHealingGoalHost,
  args: unknown[] = [],
): unknown {
  validate(host, c)
  let result: unknown,
    fault: unknown,
    failed = false
  try {
    result = call(host, name, [c, ...args])
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    validate(host, c)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Healing native port and close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
function actorPort(host: OriginalHealingGoalHost, id: string, name: keyof OriginalHealingGoalHost): unknown {
  nothing(call(host, 'validateActor', [id]))
  let result: unknown,
    fault: unknown,
    failed = false
  try {
    result = call(host, name, [id])
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    nothing(call(host, 'validateActor', [id]))
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Healing actor port and close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
const truth = (value: unknown) => i32(value) !== 0
function interval(fps: unknown): number {
  return fps === null ? 100 : Math.trunc(1000 / integer(fps, 1, 0xffffffff))
}
function wordResult(input: unknown): OriginalHealingWordResult {
  const d = plain(input)
  check(
    d && typeof d === 'object' && !Array.isArray(d) && Object.keys(d).length === 3,
    'actual native word result required',
  )
  i32(d.result)
  if (d.word !== null) u32(d.word)
  if (d.fps !== null) integer(d.fps, 1, 0xffffffff)
  return d
}
/** Native table field4/5 are FALSE state/delay;6/7 are TRUE. */
export function readOriginalNpcHealingGoalTable(id: 33 | 34): OriginalHealingGoalTable {
  const row = TABLE_DATA.find(row => row.id === id)
  check(row, 'native33/34 table required')
  return frozen(plain(row))
}
export function createOriginalNpcHealingGoalRun(
  actorId: string,
  payload: OriginalHealingGoalPayload,
  clockNative: number,
  frameIntervalMs: number,
  flags = 1,
): OriginalHealingGoalState {
  check((u32(flags) & 1) !== 0, 'actual active native slot flags required')
  const s: OriginalHealingGoalState = {
    profile: 'original-npc-healing-goals-v1',
    actorId,
    active: true,
    flags,
    currentState: 0,
    frames: [{ ...plain(payload), goal: 33 }],
    frameIntervalMs: u32(frameIntervalMs),
    dueNative: time(time(clockNative) + 5),
    process: null,
  }
  return frozen(state(s))
}
function recovered(host: OriginalHealingGoalHost, c: OriginalHealingGoalContext, row: OriginalSpellGoalRow): void {
  check(truth(port(host, c, 'recover', [row])), 'unresolved native objects require their recovery continuation')
  handle(c.frame.self)
  handle(c.frame.target)
}
function callback(row: OriginalSpellGoalRow, s: OriginalHealingGoalState, h: OriginalHealingGoalHost): boolean {
  const c = context(s)
  recovered(h, c, row)
  switch (row.callback) {
    case 0x42bea0:
      c.frame.rangeData = row.argument
      return true
    case 0x425130:
      return truth(port(h, c, 'nearTarget'))
    // False-near is an actual reached branch, never an implied success. The
    // first slice refuses until real common movement/path goals are joined.
    case 0x425740:
    case 0x427990:
    case 0x4246d0:
      return fail('reached parent pathfinding/movement requires its actual native port and goal interpreter')
    case 0x42a490:
      return Number(c.frame.skillId) === 14
    case 0x42a440:
      return Number(c.frame.skillId) === 5
    case 0x42ca90:
      return (s.flags & 0x10) === 0
    case 0x42c0f0: {
      const value = wordResult(port(h, c, 'faceTarget'))
      if (value.word !== null) c.frame.word = value.word
      return truth(value.result)
    }
    case 0x42bd40: {
      check(row.argument === 0 || row.argument === 12, 'actual action0/12 required')
      const value = wordResult(port(h, c, 'setAction', [row.argument]))
      if (truth(value.result)) {
        check(value.word !== null, 'accepted action needs actual normalized word')
        c.frame.word = value.word
        s.frameIntervalMs = interval(value.fps)
      }
      return truth(value.result)
    }
    case 0x42cb10: {
      const value = plain(port(h, c, 'beginAnimation')) as OriginalHealingBeginResult
      check(value && Object.keys(value).length === 2, 'actual begin result required')
      if (truth(value.result)) {
        s.frameIntervalMs = interval(value.fps)
        s.flags = ((s.flags & 0xfffffff3) | 0x10) >>> 0
      }
      return truth(value.result)
    }
    case 0x42cc80: {
      const value = plain(port(h, c, 'readAnimation')) as OriginalHealingAnimationObservation
      check(value && typeof value === 'object', 'actual animation observation required')
      if (value.kind === 'blocked') return false
      if (value.kind === 'frozen') return true
      if (value.kind === 'missing') {
        s.flags = (s.flags & 0xffffffef) >>> 0
        return false
      }
      check(value.kind === 'frame', 'actual animation metadata branch required')
      const count = integer(value.frameCount, 1, 65536),
        frame = integer(value.frame, 0, count - 1),
        action = integer(value.actionFrame, 0, count)
      u32(value.aid)
      if (frame !== count - 1) {
        if (frame === action - 1) s.flags = (s.flags | 4) >>> 0
        nothing(port(h, c, 'applyAnimationFrame', [value.aid, 'advance']))
        return true
      }
      nothing(port(h, c, 'applyAnimationFrame', [value.aid, 'finish']))
      s.flags = (s.flags & 0xffffffef) >>> 0
      return false
    }
    case 0x42caa0:
      if ((s.flags & 4) === 0 || (s.flags & 8) !== 0) return false
      s.flags = (s.flags | 8) >>> 0
      return true
    case 0x42a2a0: {
      const value = plain(port(h, c, 'effect')) as OriginalHealingEffectResult
      check(
        value && Object.keys(value).length === 2 && typeof value.skillSucceeded === 'boolean',
        'actual skill effect result required',
      )
      if (truth(value.result) && value.skillSucceeded) s.flags = (s.flags | 0x40000) >>> 0
      return truth(value.result)
    }
    case 0x433270:
      truth(port(h, c, 'isControlledSlotActor'))
      return truth(port(h, c, 'debitPop4'))
    default:
      return fail('reached callback is outside native33/34 profile')
  }
}
function cleanup(s: OriginalHealingGoalState, h: OriginalHealingGoalHost, index: number): void {
  const frame = s.frames[index]
  check(frame, 'cleanup frame required')
  const c = { state: s, frame, depth: index },
    row = readOriginalNpcHealingGoalTable(frame.goal).rows[14]!
  check(row.callback === 0x42b090, 'actual cleanup required')
  recovered(h, c, row)
  truth(port(h, c, 'cleanupRoot'))
}
function finishControl(s: OriginalHealingGoalState): void {
  const p = s.process!
  p.phase = (s.flags & 2) !== 0 ? 'cancel-events' : p.yielding || p.delay !== 0 ? 'schedule' : 'callback'
  p.cleanupIndex = s.frames.length - 1
}
export function interruptOriginalNpcHealingGoalRun(
  input: OriginalHealingGoalState,
  clockNative: number,
): OriginalHealingGoalState {
  const s = state(input)
  if (!s.active) return input
  check(!s.process, 'active process requires actual interruption arbitration')
  s.flags = (s.flags | 2) >>> 0
  s.process = {
    origin: 'external',
    phase: 'cancel-events',
    callbacks: 0,
    animationMs: time(clockNative),
    eventMs: s.dueNative,
    scheduleBase: 'current',
    control: 0,
    delay: 0,
    yielding: false,
    cleanupIndex: s.frames.length - 1,
    reverseChecked: false,
  }
  return frozen(s)
}
/** ONE numeric callback/control/cleanup boundary in the current common event.
 * The owner resumes continued at the SAME clock/base; scheduled alone returns
 * a dueNative for its actual216-cell plan. No independent event queue exists. */
export function stepOriginalNpcHealingGoalRun(
  input: OriginalHealingGoalState,
  clockNative: number,
  scheduleBase: 'current' | 'previous-event',
  host: OriginalHealingGoalHost,
): Readonly<{
  status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
  state: OriginalHealingGoalState
  operation: number | string | null
}> {
  let invoked = false
  const result = call(host, 'guard', [
    () => {
      check(!invoked, 'native guard replay')
      invoked = true
      const s = state(input),
        clock = time(clockNative)
      check(scheduleBase === 'current' || scheduleBase === 'previous-event', 'actual scheduling base required')
      nothing(call(host, 'validateActor', [s.actorId]))
      if (!s.active && !s.process) return frozen({ status: 'inactive' as const, state: input, operation: null })
      if (!s.process) {
        if (clock < s.dueNative) return frozen({ status: 'not-due' as const, state: input, operation: null })
        s.process = {
          origin: 'event',
          phase: (s.flags & 0x10000) !== 0 ? 'schedule' : 'callback',
          callbacks: 0,
          animationMs: clock,
          eventMs: s.dueNative,
          scheduleBase,
          control: 0,
          delay: (s.flags & 0x10000) !== 0 ? Math.max(s.frameIntervalMs, 100) : 0,
          yielding: false,
          cleanupIndex: 0,
          reverseChecked: false,
        }
      }
      const p = s.process
      check(p.animationMs === clock && p.scheduleBase === scheduleBase, 'resume the accepted event clock/base')
      let operation: number | string | null = null
      switch (p.phase) {
        case 'callback': {
          if (++p.callbacks > 100) {
            operation = 'budget-interrupt'
            p.origin = 'budget'
            nothing(port(host, context(s), 'budgetInterrupt'))
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'cancel-events'
            p.cleanupIndex = s.frames.length - 1
            break
          }
          const c = context(s),
            table = readOriginalNpcHealingGoalTable(c.frame.goal)
          check(s.currentState < table.header[0]!, 'active native table row required')
          const row = table.rows[s.currentState]!
          operation = row.callback
          const value = callback(row, s, host)
          if ((s.flags & 1) === 0) {
            s.active = false
            s.process = null
            break
          }
          if ((s.flags & 2) !== 0) {
            p.phase = 'cancel-events'
            p.cleanupIndex = s.frames.length - 1
            break
          }
          p.control = value ? row.trueState : row.falseState
          p.delay = (value ? row.trueDelay : row.falseDelay) >>> 0
          p.yielding = (s.flags & 0x10000) !== 0
          p.phase = 'control'
          break
        }
        case 'control': {
          const control = p.control >>> 0
          if ((control & 0xff000000) === 0) {
            check(s.currentState !== control - 1, 'plain native self edge')
            s.currentState = control - 1
            finishControl(s)
            break
          }
          if ((control & 0x10000000) !== 0) {
            s.currentState = 0
            p.yielding = true
          }
          check((control & 0x38000000) !== 0x38000000, 'unsupported double-pop control')
          if ((control & 0x30000000) === 0x30000000) {
            if (s.frames.length === 1 && (control & 0x40000000) === 0) s.flags = (s.flags | 2) >>> 0
            p.phase = (control & 0x04000000) !== 0 ? 'pop' : 'pop-cleanup'
            break
          }
          if ((control & 0x40000000) !== 0)
            fail('reached child movement/alternate-skill goal requires its genuine interpreter')
          if ((control & 0x90000000) >>> 0 === 0x90000000) {
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'forward-cleanup'
            p.cleanupIndex = s.frames.length > 1 ? 1 : 0
            break
          }
          finishControl(s)
          break
        }
        case 'pop-cleanup':
          operation = 0x42b090
          cleanup(s, host, s.frames.length - 1)
          p.phase = 'pop'
          break
        case 'pop': {
          const c = context(s),
            control = p.control
          operation = 'pop'
          nothing(port(host, c, 'resetPathOnPop', [control]))
          if ((control & 0x01000000) === 0) s.flags = (s.flags & 0xfffff7c3) >>> 0
          nothing(port(host, c, 'goalRemoved'))
          if ((control & 0x40000000) !== 0) {
            check((control & 0xfff) === 34 && c.frame.goal === 33, 'only original33→34 replacement supported')
            c.frame.goal = 34
            s.currentState = 0
            nothing(port(host, context(s), 'goalAdded'))
            p.yielding = false
            finishControl(s)
          } else {
            s.frames.pop()
            s.currentState = 0
            if (s.frames.length === 0) {
              s.flags = (s.flags | 2) >>> 0
              p.phase = 'cancel-events'
              p.cleanupIndex = -1
            } else {
              p.yielding = false
              finishControl(s)
            }
          }
          break
        }
        case 'forward-cleanup':
          operation = 0x42b090
          cleanup(s, host, p.cleanupIndex)
          if (p.cleanupIndex === 0) p.phase = 'terminate'
          else p.cleanupIndex = p.cleanupIndex === s.frames.length - 1 ? 0 : p.cleanupIndex + 1
          break
        case 'terminate':
          nothing(port(host, context(s), 'resetPathOnTerminate'))
          s.currentState = 0
          p.cleanupIndex = s.frames.length - 1
          p.phase = 'cancel-events'
          break
        case 'cancel-events': {
          operation = 'cancel-animation-events'
          if (!p.reverseChecked) {
            p.reverseChecked = true
            if (i32(actorPort(host, s.actorId, 'rawInterruptMode')) !== 0) p.cleanupIndex = -1
          }
          nothing(actorPort(host, s.actorId, 'cancelAnimationEvents'))
          p.phase = 'reverse-cleanup'
          break
        }
        case 'reverse-cleanup':
          check(p.reverseChecked, 'captured interrupt mode required')
          if (p.cleanupIndex >= 0) {
            operation = 0x42b090
            cleanup(s, host, p.cleanupIndex--)
          } else p.phase = 'finish'
          break
        case 'finish': {
          operation = 'free-slot'
          nothing(actorPort(host, s.actorId, 'freeSlot'))
          s.active = false
          s.flags = 0
          s.frames = []
          if (p.origin === 'event') p.phase = 'post-interrupt'
          else s.process = null
          break
        }
        case 'post-interrupt':
          operation = 'post-interrupt'
          nothing(actorPort(host, s.actorId, 'afterInterrupt'))
          s.process = null
          break
        case 'schedule': {
          operation = 'schedule'
          const raw = p.delay === 0xfffffffe ? s.frameIntervalMs : p.delay
          check(
            raw !== 0xfffffffd && raw !== 0xfffffffc,
            'reached default/random delay requires its actual native service',
          )
          const duration = ((raw === 0 ? 1 : raw) << 3) >>> 0
          s.dueNative = time((p.scheduleBase === 'current' ? p.animationMs : p.eventMs) + duration)
          s.process = null
          break
        }
      }
      state(s)
      return frozen({
        status: s.process ? ('continued' as const) : !s.active ? ('ended' as const) : ('scheduled' as const),
        state: s,
        operation,
      })
    },
  ]) as Readonly<{
    status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
    state: OriginalHealingGoalState
    operation: number | string | null
  }>
  check(invoked, 'native guard skipped execution')
  return result
}

// Whole512-byte native tables005A97D0/005A99D0, independently pinned to
// dde98161/81c9ac14 in the ignored derivation receipt. Numeric data only.
const TABLE_DATA = [
  {
    id: 33,
    header: [7, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      {
        callback: 4374176,
        params: [-1, -1],
        argument: 1,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 2,
        trueDelay: 0,
      },
      { callback: 4346160, params: [0, 1], argument: 1, falseState: 3, falseDelay: 0, trueState: 5, trueDelay: 0 },
      {
        callback: 4347712,
        params: [0, -1],
        argument: -1,
        falseState: 4,
        falseDelay: 0,
        trueState: 1073741829,
        trueDelay: 0,
      },
      {
        callback: 4356496,
        params: [0, 1],
        argument: -1,
        falseState: 6,
        falseDelay: 0,
        trueState: 1073741829,
        trueDelay: 0,
      },
      {
        callback: 4367504,
        params: [0, 12],
        argument: 1,
        falseState: 7,
        falseDelay: 0,
        trueState: 1879048259,
        trueDelay: 0,
      },
      {
        callback: 4343504,
        params: [-1, -1],
        argument: -1,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 1342177286,
        trueDelay: 1000,
      },
      {
        callback: 4367424,
        params: [0, 12],
        argument: 1,
        falseState: 1879048226,
        falseDelay: 0,
        trueState: 1879048278,
        trueDelay: 0,
      },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 4370576, params: [0, -1], argument: 1, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
    ],
  },
  {
    id: 34,
    header: [9, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      { callback: 4377232, params: [0, -1], argument: -1, falseState: 2, falseDelay: 0, trueState: 3, trueDelay: 0 },
      { callback: 4377728, params: [0, -1], argument: -1, falseState: 8, falseDelay: -2, trueState: 6, trueDelay: 0 },
      {
        callback: 4374768,
        params: [0, 1],
        argument: -1,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 4,
        trueDelay: 0,
      },
      {
        callback: 4373824,
        params: [0, -1],
        argument: 12,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 5,
        trueDelay: 0,
      },
      {
        callback: 4377360,
        params: [0, 8],
        argument: -1,
        falseState: 9,
        falseDelay: 0,
        trueState: 268435456,
        trueDelay: 0,
      },
      {
        callback: 4377248,
        params: [0, 8],
        argument: -1,
        falseState: 268435456,
        falseDelay: -2,
        trueState: 7,
        trueDelay: 0,
      },
      {
        callback: 4367008,
        params: [0, 1],
        argument: -1,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 268435456,
        trueDelay: -2,
      },
      {
        callback: 4373824,
        params: [0, -1],
        argument: 0,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 805306368,
        trueDelay: 0,
      },
      {
        callback: 4403824,
        params: [0, -1],
        argument: 1,
        falseState: 2415919104,
        falseDelay: 0,
        trueState: 2415919104,
        trueDelay: 0,
      },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 0, params: [0, 0], argument: 0, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
      { callback: 4370576, params: [0, -1], argument: 1, falseState: 0, falseDelay: 0, trueState: 0, trueDelay: 0 },
    ],
  },
] as const
