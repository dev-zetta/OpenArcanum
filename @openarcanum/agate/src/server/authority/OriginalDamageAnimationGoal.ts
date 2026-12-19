// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  originalEyeCandyArtFrame,
  setOriginalEyeCandyArtFrame,
  setOriginalEyeCandyArtLayer,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import type { OriginalSpellGoalRow } from './OriginalSpellGoalContent'
import type { OriginalEyeCandyArtMetadata } from './OriginalScriptEyeCandyContent'

/** Reached named fields of native376-byte goal DATA, not a zero-filled image.
 * Byte48=art,50=sound,70=flags,78=fore index,90=definition,A8=sound handle.
 * The reviewed damage records have no background, underlay or light. */
export interface OriginalDamageAnimationFrame {
  readonly self: Readonly<{ low: number; high: number }>
  readonly definitionId: number
  readonly artWord: number
  foreIndex: number
  flags: number
  soundId: number
  soundHandle: number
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
export interface OriginalDamageAnimationProcess {
  phase: Phase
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
export interface OriginalDamageAnimationGoalState {
  readonly profile: 'original-damage-animation-goal45-v1'
  readonly actorId: string
  data: OriginalDamageAnimationFrame
  active: boolean
  flags: number
  currentState: number
  rootPresent: boolean
  frameIntervalMs: number
  dueNative: number
  process: OriginalDamageAnimationProcess | null
}
export interface OriginalDamageAnimationContext {
  readonly state: OriginalDamageAnimationGoalState
  readonly data: OriginalDamageAnimationFrame
}
export interface OriginalDamageAnimationGoalHost {
  guard<T>(body: () => T): T
  validateActor(id: string): void
  validate(context: OriginalDamageAnimationContext): void
  recover(context: OriginalDamageAnimationContext, row: OriginalSpellGoalRow): number
  /** CD7A0 reselects from actual current words; it does not reserve the index
   * chosen earlier by CCF70 or repeat its duplicate-number check. */
  firstEmptyFore(context: OriginalDamageAnimationContext): number
  foreWord(context: OriginalDamageAnimationContext, index: number): number
  setForeWord(context: OriginalDamageAnimationContext, index: number, word: number): void
  artMetadata(context: OriginalDamageAnimationContext, word: number): OriginalEyeCandyArtMetadata | null
  setFrameInterval(context: OriginalDamageAnimationContext, milliseconds: number): void
  startSound(context: OriginalDamageAnimationContext, soundId: number, once: 1): number
  stopSound(context: OriginalDamageAnimationContext, handle: number): void
  gameLoading(context: OriginalDamageAnimationContext): number
  resetPathOnPop(context: OriginalDamageAnimationContext): void
  terminatePath(context: OriginalDamageAnimationContext): void
  goalRemoved(context: OriginalDamageAnimationContext): void
  rawInterruptMode(id: string): number
  cancelAnimationEvents(id: string): void
  freeSlot(id: string): void
  afterInterrupt(id: string): void
  budgetInterrupt(context: OriginalDamageAnimationContext): void
}
const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  proto = Object.getPrototypeOf,
  apply = Reflect.apply,
  nativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original damage animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DAMAGE_ANIMATION',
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
const u32 = (v: unknown) => integer(v, 0, 0xffffffff),
  i32 = (v: unknown) => integer(v, -0x80000000, 0x7fffffff),
  time = (v: unknown) => integer(v, 0, Number.MAX_SAFE_INTEGER)
function copy(input: unknown, budget = { left: 128 }): any {
  check(--budget.left >= 0, 'bounded numeric goal image required')
  if (input === null || typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number') {
    if (typeof input === 'number') check(Number.isFinite(input), 'finite number required')
    return input
  }
  check(
    input && typeof input === 'object' && !types.isProxy(input) && [Object.prototype, null].includes(proto(input)),
    'ordinary own-DATA goal image required',
  )
  const out = Object.create(null)
  for (const key of keys(input)) {
    check(typeof key === 'string', 'goal symbols refused')
    const d = own(input, key)
    check(d && Object.hasOwn(d, 'value'), 'own-DATA field required')
    out[key] = copy(d.value, budget)
  }
  return out
}
function frozen<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const key of keys(v)) frozen(own(v, key)!.value)
    freeze(v)
  }
  return v
}
function read(input: unknown): OriginalDamageAnimationGoalState {
  const s = copy(input) as OriginalDamageAnimationGoalState
  check(
    s.profile === 'original-damage-animation-goal45-v1' &&
      typeof s.actorId === 'string' &&
      s.actorId.length > 0 &&
      s.actorId.length <= 2048,
    'goal45 actor identity required',
  )
  check(typeof s.active === 'boolean' && typeof s.rootPresent === 'boolean', 'explicit native lifetime required')
  u32(s.flags)
  integer(s.currentState, 0, 3)
  u32(s.frameIntervalMs)
  time(s.dueNative)
  const d = s.data
  check(d && d.self, 'native self handle required')
  u32(d.self.low)
  u32(d.self.high)
  check(d.self.low !== 0 || d.self.high !== 0, 'nonnull self required')
  integer(d.definitionId, 0, 10)
  u32(d.artWord)
  check(d.artWord >>> 28 === 14 && ((d.artWord >>> 6) & 3) === 0, 'foreground EyeCandy ART required')
  integer(d.foreIndex, -1, 6)
  u32(d.flags)
  check((d.flags & ~0x40) === 0, 'reviewed nonlooping damage DATA flags required')
  i32(d.soundId)
  i32(d.soundHandle)
  check(d.soundId >= -1 && d.soundHandle === -1, 'looped/persistent sound needs its own callback owner')
  if (!s.rootPresent)
    check(
      !s.active ||
        (s.currentState === 0 && s.process && ['cancel-events', 'reverse-cleanup', 'finish'].includes(s.process.phase)),
      'actual popped root tail required',
    )
  if (s.process) {
    const p = s.process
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
      'known native process phase required',
    )
    check(['event', 'external', 'budget'].includes(p.origin), 'known native origin required')
    integer(p.callbacks, 0, 101)
    time(p.animationNative)
    time(p.eventNative)
    check(p.scheduleBase === 'current' || p.scheduleBase === 'previous-event', 'accepted scheduling base required')
    u32(p.control)
    u32(p.delay)
    check(typeof p.yielding === 'boolean' && typeof p.reverseChecked === 'boolean', 'explicit control flags required')
    check(s.active || (p.phase === 'post-interrupt' && p.origin === 'event'), 'inactive event tail required')
  }
  return s
}
function row(callback: number, argument: number, f: number, fd: number, t: number, td: number): OriginalSpellGoalRow {
  return freeze({
    callback,
    params: freeze([0, -1] as const),
    argument,
    falseState: f >>> 0,
    falseDelay: fd,
    trueState: t >>> 0,
    trueDelay: td,
  })
}
const empty = () =>
  freeze({
    callback: 0,
    params: freeze([0, 0] as const),
    argument: 0,
    falseState: 0,
    falseDelay: 0,
    trueState: 0,
    trueDelay: 0,
  })
/** Complete512-byte protected PE table005AAFD0, including cleanup row14. */
export const ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE = freeze({
  id: 45,
  header: freeze([4, 5, 1, 1, 0, -1, -1, -1]),
  rows: freeze([
    row(0x431320, -1, 2, 0, 3, 0),
    row(0x431340, -1, 4, 0, 0x10000000, -2),
    row(0x4315b0, -1, 0x90000000, 0, 0x10000000, -2),
    row(0x431a40, -1, 3, 0, 0x30000000, 0),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    empty(),
    row(0x431b20, 1, 0, 0, 0, 0),
  ]),
})
export function readOriginalDamageAnimationGoal(input: unknown): OriginalDamageAnimationGoalState {
  return frozen(read(input))
}
export function createOriginalDamageAnimationGoal(
  actorId: string,
  self: Readonly<{ low: number; high: number }>,
  definitionId: number,
  artWord: number,
  foreIndex: number,
  soundId: number,
  clockNative: number,
  retainedFrameIntervalMs: number,
): OriginalDamageAnimationGoalState {
  return frozen(
    read({
      profile: 'original-damage-animation-goal45-v1',
      actorId,
      data: { self, definitionId, artWord, foreIndex, flags: 0, soundId, soundHandle: -1 },
      active: true,
      flags: 1,
      currentState: 0,
      rootPresent: true,
      frameIntervalMs: retainedFrameIntervalMs,
      dueNative: time(time(clockNative) + 5),
      process: null,
    }),
  )
}
function method(h: OriginalDamageAnimationGoalHost, name: keyof OriginalDamageAnimationGoalHost): Function {
  check(h && typeof h === 'object' && !types.isProxy(h), 'ordinary native host required')
  const d = own(h, name)
  check(
    d &&
      Object.hasOwn(d, 'value') &&
      typeof d.value === 'function' &&
      !types.isProxy(d.value) &&
      !types.isAsyncFunction(d.value),
    'reached synchronous native port required: ' + name,
  )
  return d.value
}
function call(
  h: OriginalDamageAnimationGoalHost,
  name: keyof OriginalDamageAnimationGoalHost,
  args: unknown[],
): unknown {
  const value = apply(method(h, name), h, args)
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && proto(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        base = own(promisePrototype, 'constructor'),
        s = own(nativePromise, species)
      if (
        (!c || (Object.hasOwn(c, 'value') && c.value === nativePromise)) &&
        base &&
        Object.hasOwn(base, 'value') &&
        base.value === nativePromise &&
        s &&
        Object.hasOwn(s, 'get') &&
        s.get === speciesGetter
      )
        void apply(promiseThen, value, [undefined, () => {}])
    }
    fail('native port must complete synchronously')
  }
  return value
}
function nothing(value: unknown): void {
  check(value === undefined, 'void native result required')
}
const context = (s: OriginalDamageAnimationGoalState): OriginalDamageAnimationContext => ({ state: s, data: s.data })
function port(
  h: OriginalDamageAnimationGoalHost,
  c: OriginalDamageAnimationContext,
  name: keyof OriginalDamageAnimationGoalHost,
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
    if (failed) throw new AggregateError([fault, error], 'Damage callback and independent owner close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
function actorPort(
  h: OriginalDamageAnimationGoalHost,
  id: string,
  name: keyof OriginalDamageAnimationGoalHost,
): unknown {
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
    if (failed) throw new AggregateError([fault, error], 'Damage actor callback and owner close failed')
    throw error
  }
  if (failed) throw fault
  return result
}
function metadata(
  h: OriginalDamageAnimationGoalHost,
  c: OriginalDamageAnimationContext,
  word: number,
): OriginalEyeCandyArtMetadata | null {
  const value = port(h, c, 'artMetadata', [word])
  if (value === null) return null
  const m = copy(value) as OriginalEyeCandyArtMetadata
  check(m && typeof m === 'object', 'verified ART header required')
  integer(m.fps, 1, 1000)
  integer(m.frameCount, 1, 128)
  i32(m.actionFrame)
  return frozen(m)
}
function recover(h: OriginalDamageAnimationGoalHost, c: OriginalDamageAnimationContext, r: OriginalSpellGoalRow): void {
  check(i32(port(h, c, 'recover', [r])) !== 0, 'native operand recovery unavailable')
}
function clearFore(h: OriginalDamageAnimationGoalHost, c: OriginalDamageAnimationContext): boolean {
  c.data.flags = (c.data.flags & ~0x40) >>> 0
  if (c.data.foreIndex === -1) return false
  nothing(port(h, c, 'setForeWord', [c.data.foreIndex, 0xffffffff]))
  return true
}
/**431B20 is distinct from ordinary431A40: shutdown and slot8000 suppress all
 * cleanup, and only this root cleanup includes the sound-handle tail. */
function cleanup(h: OriginalDamageAnimationGoalHost, c: OriginalDamageAnimationContext): number {
  if ((c.state.flags & 0x8000) !== 0 || i32(port(h, c, 'gameLoading')) !== 0) return 0
  const had = clearFore(h, c)
  if (!had) return 0
  if (c.data.soundHandle !== -1) {
    if ((c.state.flags & 0x20000) === 0) nothing(port(h, c, 'stopSound', [c.data.soundHandle]))
    c.data.soundHandle = -1
  }
  return Number(had)
}
function callback(h: OriginalDamageAnimationGoalHost, c: OriginalDamageAnimationContext): number {
  const { state: s, data: d } = c
  if (s.currentState === 0) return Number((d.flags & 0x40) === 0)
  if (s.currentState === 3) return Number(clearFore(h, c))
  if (s.currentState === 2) {
    d.flags = (d.flags | 0x40) >>> 0
    s.frameIntervalMs = 100
    nothing(port(h, c, 'setFrameInterval', [100]))
    if (d.foreIndex === -1) return 1
    if ((s.flags & 0x2000) === 0) {
      d.foreIndex = integer(port(h, c, 'firstEmptyFore'), -1, 6)
      s.flags = (s.flags | 0x2000) >>> 0
    }
    const m = metadata(h, c, d.artWord)
    if (m === null) return 0
    s.frameIntervalMs = Math.trunc(1000 / m.fps)
    nothing(port(h, c, 'setFrameInterval', [s.frameIntervalMs]))
    check((s.flags & 0x800) === 0, 'random initial-frame branch requires its actual RNG port')
    if (d.foreIndex === -1) return 0
    let word = setOriginalEyeCandyArtLayer(d.artWord, 0)
    nothing(port(h, c, 'setForeWord', [d.foreIndex, word]))
    word = u32(port(h, c, 'foreWord', [d.foreIndex]))
    if (word !== 0xffffffff && originalEyeCandyArtFrame(word) !== 0)
      nothing(port(h, c, 'setForeWord', [d.foreIndex, setOriginalEyeCandyArtFrame(word, 0, m.frameCount)]))
    if (d.soundHandle === -1 && d.soundId !== -1) {
      const handle = i32(port(h, c, 'startSound', [d.soundId, 1]))
      if (handle === -1) d.soundId = -1
      else s.flags = (s.flags | 0x20000) >>> 0
    }
    return 1
  }
  if (d.foreIndex === -1) return 0
  const word = u32(port(h, c, 'foreWord', [d.foreIndex]))
  if (word === 0xffffffff) return 0
  const m = metadata(h, c, word)
  if (m === null) return 1
  const frame = originalEyeCandyArtFrame(word)
  if (frame === m.frameCount - 1) return 0
  nothing(port(h, c, 'setForeWord', [d.foreIndex, setOriginalEyeCandyArtFrame(word, frame + 1, m.frameCount)]))
  if (frame === ((m.actionFrame - 1) | 0)) s.flags = (s.flags | 4) >>> 0
  return 1
}
export function interruptOriginalDamageAnimationGoal(
  input: OriginalDamageAnimationGoalState,
  clockNative: number,
): OriginalDamageAnimationGoalState {
  const s = read(input)
  if (!s.active) return input
  check(s.process === null, 'finish the selected native process before external interruption')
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
/** One physical callback or control boundary, using the actual table's native
 * event clock and cleanup path. No World, actor, slot or write grant is minted. */
export function stepOriginalDamageAnimationGoal(
  input: OriginalDamageAnimationGoalState,
  clockNative: number,
  scheduleBase: 'current' | 'previous-event',
  host: OriginalDamageAnimationGoalHost,
) {
  let invoked = false,
    accepted: unknown
  const result = call(host, 'guard', [
    () => {
      check(!invoked, 'native guard replay')
      invoked = true
      const s = read(input),
        clock = time(clockNative)
      nothing(call(host, 'validateActor', [s.actorId]))
      check(scheduleBase === 'current' || scheduleBase === 'previous-event', 'accepted event base required')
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
      check(p.animationNative === clock && p.scheduleBase === scheduleBase, 'resume the same accepted native event')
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
          const r = ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.rows[s.currentState]!,
            c = context(s)
          operation = r.callback
          recover(host, c, r)
          const value = callback(host, c) !== 0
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
            check(control >= 1 && control <= 4 && control - 1 !== s.currentState, 'valid non-self goal45 edge required')
            s.currentState = control - 1
            p.phase = p.yielding || p.delay !== 0 ? 'schedule' : 'callback'
          } else if (control === 0x10000000) {
            s.currentState = 0
            p.phase = 'schedule'
          } else if (control === 0x30000000) {
            s.currentState = 0
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'pop-cleanup'
          } else if (control === 0x90000000) {
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'forward-cleanup'
          } else fail('unsupported goal45 control')
          break
        }
        case 'pop-cleanup':
        case 'forward-cleanup': {
          operation = 0x431b20
          const c = context(s)
          recover(host, c, ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.rows[14]!)
          cleanup(host, c)
          p.phase = p.phase === 'pop-cleanup' ? 'pop' : 'terminate'
          break
        }
        case 'pop':
          operation = 'pop'
          nothing(port(host, context(s), 'resetPathOnPop'))
          s.flags = (s.flags & 0xfffff7c3) >>> 0
          nothing(port(host, context(s), 'goalRemoved'))
          s.rootPresent = false
          p.phase = 'cancel-events'
          break
        case 'terminate':
          operation = 'terminate'
          s.currentState = 0
          nothing(port(host, context(s), 'terminatePath'))
          p.phase = 'cancel-events'
          break
        case 'cancel-events':
          operation = 'cancel-animation-events'
          p.reverseChecked = i32(actorPort(host, s.actorId, 'rawInterruptMode')) === 0
          nothing(actorPort(host, s.actorId, 'cancelAnimationEvents'))
          p.phase = p.reverseChecked && s.rootPresent ? 'reverse-cleanup' : 'finish'
          break
        case 'reverse-cleanup': {
          operation = 0x431b20
          const c = context(s)
          recover(host, c, ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.rows[14]!)
          cleanup(host, c)
          p.phase = 'finish'
          break
        }
        case 'finish':
          operation = 'free-slot'
          nothing(actorPort(host, s.actorId, 'freeSlot'))
          s.active = false
          s.flags = 0
          s.rootPresent = false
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
      read(s)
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
      !types.isProxy(result) &&
      !types.isPromise(result),
    'synchronous native guard result required',
  )
  return result as Readonly<{
    status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
    state: OriginalDamageAnimationGoalState
    operation: number | string | null
  }>
}
