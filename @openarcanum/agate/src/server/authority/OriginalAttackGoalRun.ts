// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalSpellGoalRow } from './OriginalSpellGoalContent'
import { ORIGINAL_FIDGET_GOAL_TABLE } from './OriginalFidgetGoalRun'

export interface OriginalAttackHandle {
  readonly low: number
  readonly high: number
}
/** Known initialized operands, not native stack padding or Source authority.
 * The five object operands are kept distinct for44DD80 recovery/notification.
 * BF8 is the supplied executable's current-frame pointer (CE's BF0 is stale). */
export type OriginalAttackGoalId =
  | 2
  | 4
  | 5
  | 6
  | 7
  | 8
  | 11
  | 12
  | 14
  | 18
  | 19
  | 25
  | 38
  | 40
  | 49
  | 50
  | 52
  | 53
  | 61
  | 62
  | 63
  | 70
  | 71
  | 72
  | 79
  | 80
export interface OriginalAttackGoalFrame {
  goal: OriginalAttackGoalId
  self: OriginalAttackHandle
  target: OriginalAttackHandle
  block: OriginalAttackHandle | null
  scratch: OriginalAttackHandle | null
  parent: OriginalAttackHandle | null
  /** Supplied native frame90 and frame50, respectively. */
  word: number
  previousWord: number
  rangeData: number
  hitLocation: number
  soundId: number
  /** Native frame48: goal2 exposes its initialized operand8 sentinel;
   * other frames expose a reached art setter's value. */
  animationAid?: number
  /** Native+30/+34; absent until an actual reached writer supplies it. */
  targetTile?: OriginalAttackHandle
  /** Native frame+78, initialized by42C610 before the turn child. */
  turnDirection?: number
  /** Initialized native DWORDs4..43 retained for4246E0's160-byte copy.
   * Semantic operands below override their entry values when copied again;
   * omitted stack padding remains unknown rather than becoming zero. */
  nativeWords?: Readonly<Record<number, number>>
}
type Phase =
  | 'callback'
  | 'control'
  | 'pop-cleanup'
  | 'pop'
  | 'second-pop-cleanup'
  | 'second-pop'
  | 'forward-cleanup'
  | 'terminate'
  | 'cancel-events'
  | 'reverse-cleanup'
  | 'finish'
  | 'post-interrupt'
  | 'schedule'
export interface OriginalAttackGoalProcess {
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
export interface OriginalAttackGoalState {
  readonly profile: 'original-attack-goals-v1'
  actorId: string
  active: boolean
  flags: number
  currentState: number
  frames: OriginalAttackGoalFrame[]
  frameIntervalMs: number
  dueNative: number
  process: OriginalAttackGoalProcess | null
}
export interface OriginalAttackGoalContext {
  readonly state: OriginalAttackGoalState
  readonly frame: OriginalAttackGoalFrame
  readonly depth: number
}
export interface OriginalAttackGoalTable {
  readonly id: OriginalAttackGoalId
  readonly header: readonly number[]
  readonly rows: readonly OriginalSpellGoalRow[]
}
declare const callbackBrand: unique symbol
/** Numeric release invocation only. This is NOT a Speed, Source, actor, draft,
 * shared-cell or action permission. The future defining World bridge must
 * authenticate all those real owners BEFORE forwarding a notification. */
export interface OriginalAttackReleaseScope {
  readonly [callbackBrand]: true
}
/** Every reached operation is a named native callback. It may mutate only the
 * working numeric state supplied in context; the genuine owner stages Source,
 * AID, resources, Ammo and Script effects. No address-to-function dispatcher or
 * callback DTO is Source admission. The owner must retain actual operands and
 * independently close Source/Reference/Manager after each provider. */
export interface OriginalAttackGoalHost {
  guard<T>(body: () => T): T
  beginKnockdown?(context: OriginalAttackGoalContext): number //42E4B0
  knockdownConscious?(context: OriginalAttackGoalContext): number //42E460
  debitGetUp?(context: OriginalAttackGoalContext, cost: 4): number //433270
  beginGetUp?(context: OriginalAttackGoalContext): number //42E590
  updateKnockdownAnimation?(context: OriginalAttackGoalContext): number //42CC80
  validateActor(actorId: string): void
  enableRunning?(context: OriginalAttackGoalContext): number //42B940
  planRunningLocation?(context: OriginalAttackGoalContext): number //426040
  planFlee?(context: OriginalAttackGoalContext): number //426A80
  faceFleeTarget?(context: OriginalAttackGoalContext): number //42C240
  stopFleeAction?(context: OriginalAttackGoalContext): number //4293D0
  beginFidget?(context: OriginalAttackGoalContext): number //42CDF0
  updateFidget?(context: OriginalAttackGoalContext): number //42CF40
  continueFidget?(context: OriginalAttackGoalContext): number //4298D0
  debitFidget?(context: OriginalAttackGoalContext): number //433270 literal4
  /** Native Portal goals retain the same frame/parent/common allocation. */
  setUseRange?(context: OriginalAttackGoalContext): number //428930
  copyUseTarget?(context: OriginalAttackGoalContext): number //42BE50
  performItemUse?(context: OriginalAttackGoalContext): number //428E10
  portalValid?(context: OriginalAttackGoalContext): number //4284A0
  portalPermissionProbe?(context: OriginalAttackGoalContext): number //428750
  portalActorPermission?(context: OriginalAttackGoalContext): number //428690
  portalPermissionFeedback?(context: OriginalAttackGoalContext): number //4287E0
  portalUse?(context: OriginalAttackGoalContext): number //428A10
  portalPostUsePermission?(context: OriginalAttackGoalContext): number //428550
  portalCanClose?(context: OriginalAttackGoalContext): number //428620
  queuePortalAnimation?(context: OriginalAttackGoalContext): number //4246E0
  beginPortalOpening?(context: OriginalAttackGoalContext): number //42D080
  updatePortalOpening?(context: OriginalAttackGoalContext): number //42D160
  cleanupPortalOpening?(context: OriginalAttackGoalContext): number //42B640
  beginPortalClosing?(context: OriginalAttackGoalContext): number //42D1C0
  updatePortalClosing?(context: OriginalAttackGoalContext): number //42D2A0
  cleanupPortalClosing?(context: OriginalAttackGoalContext): number //42B6F0
  shouldPortalAutoClose?(context: OriginalAttackGoalContext): number //42B790
  canPortalAutoClose?(context: OriginalAttackGoalContext): number //42B7F0
  validate(context: OriginalAttackGoalContext): void
  recover(context: OriginalAttackGoalContext, row: OriginalSpellGoalRow): number
  targetValid(context: OriginalAttackGoalContext): number //429450
  continuation(context: OriginalAttackGoalContext): number //4294A0
  needsGetUp(context: OriginalAttackGoalContext): number //426F10
  concealed(context: OriginalAttackGoalContext): number //426E80
  inAttackRange(context: OriginalAttackGoalContext): number //429960
  nearTarget(context: OriginalAttackGoalContext): number //425130
  atTargetLocation(context: OriginalAttackGoalContext): number //424D90
  pathPause(context: OriginalAttackGoalContext): number //4246D0
  readPathFlags(context: OriginalAttackGoalContext): number //actual common path+C00
  planLocation(context: OriginalAttackGoalContext): number
  selectPathTurn(context: OriginalAttackGoalContext): number
  turnUpdate(context: OriginalAttackGoalContext): number
  cleanupTurn(context: OriginalAttackGoalContext): number
  updateLocationPath(context: OriginalAttackGoalContext): number
  planApproach(context: OriginalAttackGoalContext): number //4280D0
  planNearObject?(context: OriginalAttackGoalContext): number //427990
  approachSound(context: OriginalAttackGoalContext): number //4296D0
  usesRangedWeapon(context: OriginalAttackGoalContext): number //429AD0
  updateApproachTarget(context: OriginalAttackGoalContext): number //425590
  updateMoveTarget(context: OriginalAttackGoalContext): number //4254C0
  nextTileInterrupt(context: OriginalAttackGoalContext): number //4270B0
  moveUpdate(context: OriginalAttackGoalContext): number //4305D0
  sceneryContext(context: OriginalAttackGoalContext): number //427640
  classifyBlocker(context: OriginalAttackGoalContext): number //4272E0
  blockerInteractable(context: OriginalAttackGoalContext): number //4284F0
  moveBegin(context: OriginalAttackGoalContext): number //42E9B0
  debitMotion(context: OriginalAttackGoalContext): number //433270 literal4, ignores table argument1
  interactionAllowed(context: OriginalAttackGoalContext): number //4288A0
  selectVaultAnimation?(context: OriginalAttackGoalContext, animation: 1 | 13): number //42BD40
  faceVaultPath?(context: OriginalAttackGoalContext): number //42C780
  beginVault?(context: OriginalAttackGoalContext): number //42D7D0
  updateVault?(context: OriginalAttackGoalContext): number //42D910
  crossVault?(context: OriginalAttackGoalContext): number //42F000
  finishVault?(context: OriginalAttackGoalContext): number //42F140
  debitVault?(context: OriginalAttackGoalContext, cost: 4): number //433270
  cleanupMotion(context: OriginalAttackGoalContext): number //430F20
  legacyNetworkFlags(actorId: string): number //62AC6C, only reached -4
  randomDelayMs(actorId: string, minimum: 0, maximum: 300): number //4CEF00, only -4 offline/host
  updateAttack(context: OriginalAttackGoalContext): number //432990
  faceTarget(context: OriginalAttackGoalContext): number //42C0F0
  selectAttack(context: OriginalAttackGoalContext): number //42B9C0
  beginAttack(context: OriginalAttackGoalContext): number //432700
  release(context: OriginalAttackGoalContext): number //42A630
  rangedTail(context: OriginalAttackGoalContext): number //42A930
  standing(context: OriginalAttackGoalContext): number //42BD40 argument0
  finish(context: OriginalAttackGoalContext): number //432D50
  repeatAttack(context: OriginalAttackGoalContext): number //429760
  cleanupRoot(context: OriginalAttackGoalContext): number //42B090 argument1
  resetPathOnPop(context: OriginalAttackGoalContext, control: number): void
  resetPathOnTerminate(context: OriginalAttackGoalContext): void
  goalAdded(context: OriginalAttackGoalContext): void
  goalRemoved(context: OriginalAttackGoalContext): void
  rawInterruptMode(actorId: string): number
  cancelAnimationEvents(actorId: string): void
  freeSlot(actorId: string): void
  afterInterrupt(actorId: string): void
  budgetInterrupt(context: OriginalAttackGoalContext): void
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  ownKeys = Reflect.ownKeys,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  hasOwn = Object.hasOwn,
  isProxy = types.isProxy,
  isArray = Array.isArray,
  isSafeInteger = Number.isSafeInteger,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack goals: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_GOAL' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown, min: number, max: number): number {
  check(
    typeof value === 'number' && isSafeInteger(value) && value >= min && value <= max,
    'bounded native integer required',
  )
  return value
}
const u32 = (v: unknown) => integer(v, 0, 0xffffffff),
  i32 = (v: unknown) => integer(v, -0x80000000, 0x7fffffff),
  time = (v: unknown) => integer(v, 0, Number.MAX_SAFE_INTEGER)
const word = (v: unknown) => integer(v, -0x80000000, 0xffffffff)
interface CallbackScope {
  context: OriginalAttackGoalContext | null
  readonly state: OriginalAttackGoalState
  readonly frame: OriginalAttackGoalFrame
  readonly depth: number
}
const callbackScopes = new WeakMap<OriginalAttackReleaseScope, CallbackScope>(),
  currentScopes = new WeakMap<object, OriginalAttackReleaseScope>()
function actualScope(token: OriginalAttackReleaseScope, c: OriginalAttackGoalContext): CallbackScope {
  const b =
    token && typeof token === 'object' && !isProxy(token)
      ? (apply(weakGet, callbackScopes, [token]) as CallbackScope | undefined)
      : undefined
  check(
    b &&
      b.context === c &&
      b.state === c.state &&
      b.frame === c.frame &&
      b.depth === c.depth &&
      c.depth === c.state.frames.length - 1 &&
      c.state.frames[c.depth] === c.frame &&
      c.frame.goal === 19 &&
      c.state.currentState === 7 &&
      c.state.process?.phase === 'callback' &&
      (c.state.flags & 3) === 1,
    'foreign, cloned, expired or different callback invocation',
  )
  return b
}
export function readOriginalAttackReleaseScope(c: OriginalAttackGoalContext): OriginalAttackReleaseScope {
  check(c && typeof c === 'object' && !isProxy(c), 'actual current release context required')
  const token = apply(weakGet, currentScopes, [c]) as OriginalAttackReleaseScope | undefined
  check(token, 'actual current42A630 callback required')
  actualScope(token, c)
  return token
}
/** Same mutable candidate flag word used by the currently executing kernel.
 * No new receipt/event, delay change, bit4/8 reset or Source validation occurs. */
export function stageOriginalAttackInventoryFlags(
  token: OriginalAttackReleaseScope,
  c: OriginalAttackGoalContext,
): void {
  actualScope(token, c)
  c.state.flags = (c.state.flags | 0x80) >>> 0
}
function append<T>(out: T[], value: T): void {
  const d = create(null)
  d.value = value
  d.writable = true
  d.enumerable = true
  d.configurable = true
  define(out, String(out.length), d)
}
function copy(input: unknown, budget = { left: 4096 }): any {
  check(--budget.left >= 0, 'bounded numeric image required')
  if (input === null || typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number') {
    if (typeof input === 'number') check(Number.isFinite(input), 'finite number required')
    return input
  }
  check(input && typeof input === 'object' && !isProxy(input), 'ordinary numeric image required')
  const array = isArray(input),
    p = prototype(input),
    keys = ownKeys(input)
  check(array ? p === Array.prototype : p === Object.prototype || p === null, 'ordinary numeric image required')
  const out: any = array ? [] : create(null)
  if (array) {
    const n = descriptor(input, 'length')?.value
    integer(n, 0, 128)
    check(keys.length === n + 1, 'dense bounded array required')
  }
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!
    check(typeof key === 'string', 'symbols refused')
    const d = descriptor(input, key)
    check(d && hasOwn(d, 'value'), 'own DATA fields required')
    if (array && key === 'length') continue
    define(out, key, { value: copy(d.value, budget), writable: true, enumerable: true, configurable: true })
  }
  return out
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    const keys = ownKeys(value)
    for (let i = 0; i < keys.length; i++) {
      const d = descriptor(value, keys[i]!)
      check(d && hasOwn(d, 'value'), 'own DATA required')
      frozen(d.value)
    }
    freeze(value)
  }
  return value
}
function handle(v: OriginalAttackHandle | null, required = false): void {
  if (v === null) {
    check(!required, 'nonnull actor/target required')
    return
  }
  check(v && typeof v === 'object', 'numeric handle required')
  u32(v.low)
  u32(v.high)
  if (required) check(v.low !== 0 || v.high !== 0, 'nonnull actor/target required')
}
function context(s: OriginalAttackGoalState): OriginalAttackGoalContext {
  check(s.frames.length > 0, 'current frame required')
  return { state: s, frame: s.frames[s.frames.length - 1]!, depth: s.frames.length - 1 }
}
function supportedGoal(goal: number): goal is OriginalAttackGoalId {
  return (
    goal === 2 ||
    goal === 4 ||
    goal === 5 ||
    goal === 6 ||
    goal === 7 ||
    goal === 8 ||
    goal === 11 ||
    goal === 12 ||
    goal === 14 ||
    goal === 38 ||
    goal === 40 ||
    goal === 49 ||
    goal === 50 ||
    goal === 70 ||
    goal === 71 ||
    goal === 72 ||
    goal === 18 ||
    goal === 19 ||
    goal === 25 ||
    goal === 52 ||
    goal === 53 ||
    goal === 61 ||
    goal === 62 ||
    goal === 63 ||
    goal === 79 ||
    goal === 80
  )
}
function state(input: unknown): OriginalAttackGoalState {
  const s = copy(input) as OriginalAttackGoalState
  check(
    s.profile === 'original-attack-goals-v1' &&
      typeof s.actorId === 'string' &&
      s.actorId.length > 0 &&
      s.actorId.length <= 2048,
    'numeric actor identity required',
  )
  check(typeof s.active === 'boolean', 'active required')
  u32(s.flags)
  integer(s.currentState, 0, 12)
  u32(s.frameIntervalMs)
  time(s.dueNative)
  check(isArray(s.frames) && s.frames.length <= 8, 'native stack capacity8 required')
  for (let i = 0; i < s.frames.length; i++) {
    const f = s.frames[i]!
    check(supportedGoal(f.goal), 'only modeled native Attack/approach/location payloads supported')
    handle(f.self, true)
    handle(f.target)
    handle(f.block)
    handle(f.scratch)
    handle(f.parent)
    word(f.word)
    word(f.previousWord)
    i32(f.rangeData)
    i32(f.hitLocation)
    i32(f.soundId)
    if (hasOwn(f, 'animationAid')) {
      check(f.animationAid !== undefined, 'present frame48 word required')
      word(f.animationAid)
    }
    if (f.goal === 2) check(f.animationAid !== undefined, 'initialized goal2 frame48 required')
    if (f.goal === 53) check(f.turnDirection !== undefined, 'initialized frame78 required for turn goal53')
    if (hasOwn(f, 'turnDirection')) integer(f.turnDirection, 0, 7)
    if (hasOwn(f, 'targetTile')) {
      check(f.targetTile !== undefined && f.targetTile !== null, 'present target LOCATION required')
      handle(f.targetTile)
    }
    if (hasOwn(f, 'nativeWords')) {
      check(
        f.nativeWords && typeof f.nativeWords === 'object' && !isArray(f.nativeWords),
        'native copied DATA record required',
      )
      for (const key of ownKeys(f.nativeWords)) {
        check(
          typeof key === 'string' && /^(?:[4-9]|[12][0-9]|3[0-9]|4[0-3])$/.test(key),
          'native copied DATA offset4..43 required',
        )
        u32(f.nativeWords[Number(key)])
      }
    }
  }
  if (s.frames.length)
    check(
      s.currentState < readOriginalAttackGoalTable(context(s).frame.goal).header[0]!,
      'state exceeds actual goal table',
    )
  if (s.process) {
    const p = s.process
    check(s.active || (p.phase === 'post-interrupt' && p.origin === 'event'), 'inactive continuation invalid')
    check(p.origin === 'event' || p.origin === 'budget' || p.origin === 'external', 'origin required')
    check(
      [
        'callback',
        'control',
        'pop-cleanup',
        'pop',
        'second-pop-cleanup',
        'second-pop',
        'forward-cleanup',
        'terminate',
        'cancel-events',
        'reverse-cleanup',
        'finish',
        'post-interrupt',
        'schedule',
      ].includes(p.phase),
      'phase required',
    )
    integer(p.callbacks, 0, 101)
    time(p.animationMs)
    time(p.eventMs)
    check(p.scheduleBase === 'current' || p.scheduleBase === 'previous-event', 'accepted base required')
    u32(p.control)
    u32(p.delay)
    check(typeof p.yielding === 'boolean' && typeof p.reverseChecked === 'boolean', 'control flags required')
    integer(p.cleanupIndex, -1, 7)
    if (p.phase === 'second-pop-cleanup' || p.phase === 'second-pop')
      check(
        p.control === 0x38000000 && s.frames.length > 0,
        'second pop requires its exact native double-pop continuation',
      )
  }
  if (s.active && s.frames.length === 0) {
    const p = s.process
    //423D10 may pop the last frame while slot1|2 remains active. Only its
    //event cancellation tail survives until the real native free clears1.
    //Goal25's debit row retains -2 here; a terminal pop never schedules it.
    //AttemptOpen12 can also retire at root with its31000000 preserve-path pop.
    check(
      p &&
        p.origin === 'event' &&
        (s.flags & 3) === 3 &&
        s.currentState === 0 &&
        (p.control === 0x30000000 || p.control === 0x31000000 || p.control === 0x38000000) &&
        (p.delay === 0 || p.delay === 0xfffffffe) &&
        p.cleanupIndex === -1 &&
        p.callbacks > 0 &&
        ((p.phase === 'cancel-events' && !p.reverseChecked) ||
          ((p.phase === 'reverse-cleanup' || p.phase === 'finish') && p.reverseChecked)),
      'active frame required outside root-pop cancellation tail',
    )
  }
  return s
}
export function readOriginalAttackGoalState(input: unknown): OriginalAttackGoalState {
  return frozen(state(input))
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
const zero = () => row(0, 0, 0, 0, 0, 0, 0, 0),
  cleanup = () => row(0x42b090, 0, -1, 1, 0, 0, 0, 0)
const tables: readonly OriginalAttackGoalTable[] = frozen([
  //005AD1D0/005AD3D0. Numeric tables do not enroll an actor or grant a writer.
  {
    id: 62,
    header: [4, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x42cc80, 0, -1, -1, 4, 0, 0x10000000, -2),
      row(0x42e4b0, 0, -1, -1, 0x90000000, 0, 0x10000000, 0),
      row(0x42e460, 0, -1, -1, 0x30000000, 0, 0x7000003f, 200),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 63,
    header: [4, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x42cc80, 0, -1, -1, 0x30000000, 0, 0x10000000, -2),
      row(0x42e590, 0, -1, -1, 4, 0, 0x10000000, 0),
      row(0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 40,
    header: [3, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42bea0, -1, -1, 1, 0x90000000, 0, 2, 0),
      row(0x425130, 0, 1, -1, 0x40000008, 0, 3, 0),
      row(0x428e10, 0, 1, -1, 0x90000000, 0, 0x90000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 8,
    header: [6, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x425130, 0, 1, -1, 2, 0, 0x30000000, 0),
      row(0x426f10, 0, -1, -1, 3, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 4, 0, 0x40000036, 0),
      row(0x425740, 0, -1, -1, 5, 0, 0x4000003d, 0),
      row(0x427990, 0, 1, -1, 6, 0, 0x4000003d, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 38,
    header: [6, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x428930, 0, 1, -1, 0x90000000, 0, 2, 0),
      row(0x425130, 0, 1, -1, 0x40000008, 0, 3, 0),
      row(0x4284a0, 1, -1, -1, 4, 0, 5, 0),
      row(0x428a10, 0, 1, -1, 0x90000000, 0, 0x90000000, 0),
      row(0x42be50, 1, -1, -1, 0x90000000, 0, 6, 0),
      row(0x4284f0, 1, -1, -1, 0x70000031, 0, 0x7000000b, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 11,
    header: [5, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x4284a0, 3, -1, -1, 0x30000000, 0, 2, 0),
      row(0x4284f0, 3, -1, -1, 0x30000000, 0, 3, 0),
      row(0x428750, 3, 0, -1, 0x7100000c, 0, 4, 0),
      row(0x4287e0, 0, 3, -1, 5, 0, 0x4000000d, 0),
      row(0x428890, 0, 3, -1, 0x90000000, 0, 0x4000000f, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 12,
    header: [8, 3, 1, 1, 0, -1, -1, -1],
    rows: [
      row(0x4284a0, 3, -1, -1, 0x30000000, 0, 2, 0),
      row(0x4284f0, 3, -1, -1, 0x90000000, 0, 3, 0),
      row(0x428690, 0, 3, -1, 0x90000000, 0, 4, 0),
      row(0x428750, 3, 0, -1, 6, 0, 5, 0),
      row(0x4287e0, 0, 3, -1, 0x90000000, 0, 0x7000000d, 0),
      row(0x428a10, 0, 3, -1, 0x90000000, 0, 7, 0),
      row(0x428550, 3, 0, -1, 0x90000000, 0, 8, 0),
      row(0x4246e0, 3, 0, 70, 0x90000000, 0, 0x31000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 49,
    header: [2, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x4284a0, 3, -1, -1, 0x30000000, 0, 2, 0),
      row(0x4284f0, 3, -1, -1, 0x70000032, 0, 0x90000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 50,
    header: [4, 3, 1, 0, 0, -1, -1, -1],
    rows: [
      row(0x4284a0, 3, -1, -1, 0x30000000, 0, 2, 0),
      row(0x4284f0, 3, -1, -1, 3, 0, 0x90000000, 0),
      row(0x428620, 3, 0, -1, 0x90000000, 0, 4, 0),
      row(0x4246e0, 3, 0, 71, 0x90000000, 0, 0x30000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 70,
    header: [4, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x42d160, 0, -1, -1, 4, 0, 0x10000000, -2),
      row(0x42d080, 0, 8, -1, 0x30000000, 0, 0x10000000, -2),
      row(0x42b790, 0, -1, -1, 0x30000000, 0, 0x70000048, 0x5dc),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0x42b640, 0, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 71,
    header: [3, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x42d2a0, 0, -1, -1, 0x30000000, -2, 0x10000000, -2),
      row(0x42d1c0, 0, 8, -1, 0x30000000, 0, 0x10000000, -2),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0x42b6f0, 0, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 72,
    header: [1, 3, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x42b7f0, 0, -1, -1, 0x10000000, 0x5dc, 0x70000047, 0x5dc),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  { id: 2, header: ORIGINAL_FIDGET_GOAL_TABLE.header, rows: ORIGINAL_FIDGET_GOAL_TABLE.rows },
  {
    id: 4,
    header: [8, 2, 0, 0, 0, 7, 3, 55],
    rows: [
      row(0x42b940, -1, -1, -1, 2, 0, 2, 0),
      row(0x424d90, 0, 5, -1, 3, 0, 0x30000000, 0),
      row(0x426f10, 0, -1, -1, 4, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 5, 0, 0x40000036, 0),
      row(0x425740, 0, -1, -1, 6, 0, 0x40000005, 0),
      row(0x426040, 0, 5, -1, 8, 0, 7, 0),
      row(0x42c610, -1, -1, -1, 0x90000000, 0, 0x40000035, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 5,
    header: [12, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 4, 0),
      row(0x4270b0, 0, -1, -1, 3, 0, 10, -4),
      row(0x4305d0, 0, -1, -1, 0x30000000, -2, 0x10000000, -2),
      row(0x425740, 0, -1, -1, 12, 0, 5, 0),
      row(0x425430, 0, -1, -1, 6, 0, 0x30000000, 0),
      row(0x427640, 0, -1, -1, 7, 0, 11, 0),
      row(0x4272e0, 0, -1, -1, 9, 0, 8, 0),
      row(0x4284f0, 3, -1, -1, 9, 0, 0x5200000b, 50),
      row(0x42e9b0, 0, -1, -1, 10, 0, 0x10000000, 0),
      row(0x4332d0, 0, -1, 1, 0x90000000, 0, 0x90000000, 0),
      row(0x4288a0, 0, 3, -1, 0x90000000, 0, 0x5000000e, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      zero(),
      zero(),
      row(0x430f20, 0, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 7,
    header: [7, 2, 0, 0, 0, 4, 3, 55],
    rows: [
      row(0x424d90, 0, 5, -1, 2, 0, 0x30000000, 0),
      row(0x426f10, 0, -1, -1, 3, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 4, 0, 0x40000036, 0),
      row(0x425740, 0, -1, -1, 5, 0, 0x40000005, 0),
      row(0x427730, 0, 5, -1, 7, 0, 6, 0),
      row(0x42c610, -1, -1, -1, 0x90000000, 0, 0x40000035, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 53,
    header: [1, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42c440, 0, 14, -1, 0x30000000, 0, 0x10000000, 30),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0x42c650, 0, 14, -1, 0, 0, 0, 0),
    ],
  },
  {
    id: 6,
    header: [3, 2, 0, 1, 0, -1, -1, -1],
    rows: [
      row(0x424d90, 0, 5, -1, 0x90000000, 0, 0x90000000, 0),
      row(0x427710, 2, -1, -1, 0x90000000, 0, 0x90000000, 1000),
      row(0x427720, 2, -1, -1, 0x90000000, 0, 0x90000000, 1000),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 14,
    header: [11, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x42d910, 0, -1, -1, 6, -2, 7, 0),
      row(0x42bd40, 0, -1, 13, 0x90000000, 0, 4, 0),
      row(0x42c780, 0, -1, -1, 0x90000000, 0, 11, 0),
      row(0x42d7d0, 0, 8, -1, 10, 0, 0x10000000, 0),
      row(0x42bd40, 0, -1, 1, 0x90000000, 0, 9, 0),
      row(0x42caa0, 0, 8, -1, 0x10000000, -2, 8, 0),
      row(0x42f000, 0, 8, -1, 0x10000000, -2, 0x10000000, -2),
      row(0x42f140, 0, 8, -1, 0x90000000, 0, 0x31000000, 0),
      row(0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0),
      row(0x4284f0, 3, -1, -1, 5, 0, 0x5200000b, 50),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 18,
    header: [8, 3, 0, 0, 0, 19, -1, -1],
    rows: [
      row(0x429450, 1, -1, -1, 0x30000000, 0, 2, 0),
      row(0x4294a0, 0, 1, -1, 0x90000000, 0, 3, 0),
      row(0x426f10, 0, -1, -1, 4, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 5, 0, 0x40000036, 0),
      row(0x429960, 0, 1, -1, 6, 0, 0x74000013, 0),
      row(0x42bea0, -1, -1, 1, 0x90000000, 0, 7, 0),
      row(0x425130, 0, 1, -1, 0x4000004f, 0, 8, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 19,
    header: [13, 3, 0, 0, 0, 18, 20, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 2, 0, 3, 0),
      row(0x432990, 0, -1, -1, 9, 0, 7, 0),
      row(0x42c0f0, 0, 1, -1, 10, 0, 4, 0),
      row(0x429960, 0, 1, -1, 12, 0, 5, 0),
      row(0x42b9c0, 0, 1, -1, 10, 0, 6, 0),
      row(0x432700, 0, 8, -1, 10, 0, 0x10000000, 0),
      row(0x42caa0, 0, 8, -1, 0x10000000, -2, 13, 0),
      row(0x42a630, 0, 1, -1, 10, 0, 0x10000000, -2),
      row(0x42a930, 0, -1, -1, 10, 0, 10, 0),
      row(0x42bd40, 0, -1, 0, 11, 0, 11, 0),
      row(0x432d50, 0, -1, -1, 12, 0, 12, 0),
      row(0x429760, 0, 1, -1, 0x30000000, 0, 0x74000012, 5),
      row(0x429960, 0, 1, -1, 12, 0, 8, 0),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 25,
    header: [4, 3, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42b940, -1, -1, -1, 2, 0, 2, 0),
      row(0x42bea0, -1, -1, 9, 0x90000000, 0, 3, 0),
      row(0x425130, 0, 1, -1, 4, 0, 0x40000034, 0),
      row(0x433270, 0, -1, 1, 0x90000000, 0, 0x30000000, -2),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      row(0, -1, -1, 1, 0, 0, 0, 0),
    ],
  },
  {
    id: 52,
    header: [7, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x426f10, 0, -1, -1, 2, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 3, 0, 0x40000036, 0),
      row(0x425130, 0, 1, -1, 0x30000000, 0, 5, 0),
      row(0x425740, 0, -1, -1, 5, 0, 0x40000005, 0),
      row(0x426a80, 0, 1, -1, 6, 0, 0x40000005, 0),
      row(0x42c240, 0, 1, -1, 0x90000000, 0, 7, 0),
      row(0x4293d0, 0, -1, -1, 0x90000000, 0, 0x90000000, 0),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      zero(),
      cleanup(),
    ],
  },
  {
    id: 61,
    header: [12, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 0x2, 0, 0x4, 0),
      row(0x4270b0, 0, -1, -1, 0x3, 0, 0xa, -4),
      row(0x4305d0, 0, -1, -1, 0x30000000, -2, 0x10000000, -2),
      row(0x425740, 0, -1, -1, 0xc, 0, 0x5, 0),
      row(0x4254c0, 0, 1, -1, 0x6, 0, 0x30000000, 0),
      row(0x427640, 0, -1, -1, 0x7, 0, 0xb, 0),
      row(0x4272e0, 0, -1, -1, 0x9, 0, 0x8, 0),
      row(0x4284f0, 3, -1, -1, 0x9, 0, 0x5200000b, 50),
      row(0x42e9b0, 0, -1, -1, 0xa, 0, 0x10000000, 0),
      row(0x433270, 0, -1, 1, 0x30000000, 0, 0x30000000, 0),
      row(0x4288a0, 0, 3, -1, 0x90000000, 0, 0x5000000e, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0x430f20, 0, -1, 1, 0x0, 0, 0x0, 0),
    ],
  },
  {
    id: 79,
    header: [8, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x425130, 0, 1, -1, 0x2, 0, 0x30000000, 0),
      row(0x426f10, 0, -1, -1, 0x3, 0, 0x4000003f, 0),
      row(0x426e80, 0, -1, -1, 0x4, 0, 0x40000036, 0),
      row(0x425740, 0, -1, -1, 0x5, 0, 0x7, 0),
      row(0x4280d0, 0, 1, -1, 0x6, 0, 0x7, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      row(0x4296d0, 0, -1, -1, 0x8, 0, 0x8, 0),
      row(0x429ad0, 0, -1, -1, 0x4000003d, 0, 0x40000050, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0x42b090, 0, -1, 1, 0x0, 0, 0x0, 0),
    ],
  },
  {
    id: 80,
    header: [12, 2, 0, 0, 0, -1, -1, -1],
    rows: [
      row(0x42ca90, 0, -1, -1, 0x2, 0, 0x4, 0),
      row(0x4270b0, 0, -1, -1, 0x3, 0, 0xa, -4),
      row(0x4305d0, 0, -1, -1, 0x30000000, -2, 0x10000000, -2),
      row(0x425740, 0, -1, -1, 0xc, 0, 0x5, 0),
      row(0x425590, 0, 1, -1, 0x6, 0, 0x38000000, 0),
      row(0x427640, 0, -1, -1, 0x7, 0, 0xb, 0),
      row(0x4272e0, 0, -1, -1, 0x9, 0, 0x8, 0),
      row(0x4284f0, 3, -1, -1, 0x9, 0, 0x5200000b, 50),
      row(0x42e9b0, 0, -1, -1, 0xa, 0, 0x10000000, 0),
      row(0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0),
      row(0x4288a0, 0, 3, -1, 0x90000000, 0, 0x5000000e, 0),
      row(0x4246d0, -1, -1, -1, 0x90000000, 0, 0x50000006, 1000),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0, 0, 0, 0, 0x0, 0, 0x0, 0),
      row(0x430f20, 0, -1, 1, 0x0, 0, 0x0, 0),
    ],
  },
])
/** Complete executable data tables, not callback or Source permission. */
export function readOriginalAttackGoalTable(id: OriginalAttackGoalId): OriginalAttackGoalTable {
  for (let i = 0; i < tables.length; i++) if (tables[i]!.id === id) return tables[i]!
  return fail('modeled native goal required')
}
export function createOriginalAttackGoalRun(
  actorId: string,
  frame: OriginalAttackGoalFrame,
  clockNative: number,
  frameIntervalMs: number,
  flags = 1,
): OriginalAttackGoalState {
  check(
    (frame.goal === 2 ||
      frame.goal === 4 ||
      frame.goal === 7 ||
      frame.goal === 38 ||
      frame.goal === 40 ||
      frame.goal === 53 ||
      frame.goal === 70 ||
      frame.goal === 71 ||
      frame.goal === 18 ||
      frame.goal === 25 ||
      frame.goal === 62 ||
      frame.goal === 63) &&
      (u32(flags) & 1) !== 0,
    'already admitted original idle/move/attack/flee/Use/item-use/turn/Portal request required',
  )
  return frozen(
    state({
      profile: 'original-attack-goals-v1',
      actorId,
      active: true,
      flags,
      currentState: 0,
      frames: [copy(frame)],
      frameIntervalMs: u32(frameIntervalMs),
      dueNative: time(time(clockNative) + 5),
      process: null,
    }),
  )
}
function method(h: OriginalAttackGoalHost, name: keyof OriginalAttackGoalHost): Function {
  check(h && typeof h === 'object' && !isProxy(h), 'ordinary named ports required')
  const d = descriptor(h, name)
  check(
    d && hasOwn(d, 'value') && typeof d.value === 'function' && !isProxy(d.value) && !types.isAsyncFunction(d.value),
    'reached synchronous native port required: ' + name,
  )
  return d.value
}
function call(h: OriginalAttackGoalHost, name: keyof OriginalAttackGoalHost, args: unknown[]): unknown {
  return apply(method(h, name), h, args)
}
function nothing(v: unknown): void {
  check(v === undefined, 'void native result required')
}
function port(
  h: OriginalAttackGoalHost,
  c: OriginalAttackGoalContext,
  name: keyof OriginalAttackGoalHost,
  args: unknown[] = [],
): unknown {
  nothing(call(h, 'validate', [c]))
  let value: unknown,
    fault: unknown,
    failed = false
  let token: OriginalAttackReleaseScope | null = null,
    binding: CallbackScope | null = null
  if (name === 'release') {
    check(
      c.frame.goal === 19 && c.state.currentState === 7 && c.state.process?.phase === 'callback',
      'actual row8 release required',
    )
    token = freeze({}) as OriginalAttackReleaseScope
    binding = { context: c, state: c.state, frame: c.frame, depth: c.depth }
    apply(weakSet, callbackScopes, [token, binding])
    apply(weakSet, currentScopes, [c, token])
  }
  try {
    value = call(h, name, [c, ...args])
  } catch (error) {
    failed = true
    fault = error
  } finally {
    if (binding) binding.context = null
  }
  try {
    nothing(call(h, 'validate', [c]))
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Attack native operation and Source close failed')
    throw error
  }
  if (failed) throw fault
  return value
}
function actorPort(
  h: OriginalAttackGoalHost,
  id: string,
  name: keyof OriginalAttackGoalHost,
  args: unknown[] = [],
): unknown {
  nothing(call(h, 'validateActor', [id]))
  let value: unknown,
    fault: unknown,
    failed = false
  try {
    value = call(h, name, [id, ...args])
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    nothing(call(h, 'validateActor', [id]))
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Attack actor operation and Source close failed')
    throw error
  }
  if (failed) throw fault
  return value
}
const truth = (v: unknown) => i32(v) !== 0
function recover(h: OriginalAttackGoalHost, c: OriginalAttackGoalContext, r: OriginalSpellGoalRow): void {
  check(truth(port(h, c, 'recover', [r])), 'native handle recovery continuation unavailable')
  handle(c.frame.self, true)
  handle(c.frame.target)
}
function callback(r: OriginalSpellGoalRow, s: OriginalAttackGoalState, h: OriginalAttackGoalHost): boolean {
  const c = context(s)
  recover(h, c, r)
  switch (r.callback) {
    case 0x42e4b0:
      return truth(port(h, c, 'beginKnockdown'))
    case 0x42e460:
      return truth(port(h, c, 'knockdownConscious'))
    case 0x42e590:
      return truth(port(h, c, 'beginGetUp'))
    case 0x42cc80:
      return truth(port(h, c, 'updateKnockdownAnimation'))
    case 0x428e10:
      return truth(port(h, c, 'performItemUse'))
    case 0x428930:
      return truth(port(h, c, 'setUseRange'))
    case 0x42be50:
      return truth(port(h, c, 'copyUseTarget'))
    case 0x4284a0:
      return truth(port(h, c, 'portalValid'))
    case 0x428750:
      return truth(port(h, c, 'portalPermissionProbe'))
    case 0x428690:
      return truth(port(h, c, 'portalActorPermission'))
    case 0x4287e0:
      return truth(port(h, c, 'portalPermissionFeedback'))
    case 0x428a10:
      return truth(port(h, c, 'portalUse'))
    case 0x428550:
      return truth(port(h, c, 'portalPostUsePermission'))
    case 0x428620:
      return truth(port(h, c, 'portalCanClose'))
    case 0x4246e0:
      return truth(port(h, c, 'queuePortalAnimation'))
    case 0x42d080:
      return truth(port(h, c, 'beginPortalOpening'))
    case 0x42d160:
      return truth(port(h, c, 'updatePortalOpening'))
    case 0x42b640:
      return truth(port(h, c, 'cleanupPortalOpening'))
    case 0x42d1c0:
      return truth(port(h, c, 'beginPortalClosing'))
    case 0x42d2a0:
      return truth(port(h, c, 'updatePortalClosing'))
    case 0x42b6f0:
      return truth(port(h, c, 'cleanupPortalClosing'))
    case 0x42b790:
      return truth(port(h, c, 'shouldPortalAutoClose'))
    case 0x42b7f0:
      return truth(port(h, c, 'canPortalAutoClose'))
    case 0x428890:
      return false // Native XOR EAX,EAX; RET; no side-effect port.
    case 0x42c780:
      return truth(port(h, c, 'faceVaultPath'))
    case 0x42d7d0:
      return truth(port(h, c, 'beginVault'))
    case 0x42d910:
      return truth(port(h, c, 'updateVault'))
    case 0x42f000:
      return truth(port(h, c, 'crossVault'))
    case 0x42f140:
      return truth(port(h, c, 'finishVault'))
    case 0x42b940:
      return truth(port(h, c, 'enableRunning'))
    case 0x426040:
      return truth(port(h, c, 'planRunningLocation'))
    case 0x426a80:
      return truth(port(h, c, 'planFlee'))
    case 0x42c240:
      return truth(port(h, c, 'faceFleeTarget'))
    case 0x4293d0:
      return truth(port(h, c, 'stopFleeAction'))
    case 0x42cdf0:
      return truth(port(h, c, 'beginFidget'))
    case 0x42cf40:
      return truth(port(h, c, 'updateFidget'))
    case 0x4298d0:
      return truth(port(h, c, 'continueFidget'))
    case 0x424d90:
      return truth(port(h, c, 'atTargetLocation'))
    case 0x427710:
      return false
    case 0x427720:
      return true
    case 0x42ca90:
      return (s.flags & 0x10) === 0
    case 0x42caa0:
      if ((s.flags & 4) === 0 || (s.flags & 8) !== 0) return false
      s.flags = (s.flags | 8) >>> 0
      return true
    case 0x42bea0:
      c.frame.rangeData = i32(r.argument)
      return true
    case 0x429450:
      return truth(port(h, c, 'targetValid'))
    case 0x4294a0:
      return truth(port(h, c, 'continuation'))
    case 0x426f10:
      return truth(port(h, c, 'needsGetUp'))
    case 0x426e80:
      return truth(port(h, c, 'concealed'))
    case 0x429960:
      return truth(port(h, c, 'inAttackRange'))
    case 0x425130:
      return truth(port(h, c, 'nearTarget'))
    case 0x425740:
      return (u32(port(h, c, 'readPathFlags')) & 1) === 0
    case 0x427730:
      return truth(port(h, c, 'planLocation'))
    case 0x42c610:
      return truth(port(h, c, 'selectPathTurn'))
    case 0x42c440:
      return truth(port(h, c, 'turnUpdate'))
    case 0x425430:
      return truth(port(h, c, 'updateLocationPath'))
    case 0x4332d0:
      return false // native RET; EAX is unobserved because both edges match
    case 0x4280d0:
      return truth(port(h, c, 'planApproach'))
    case 0x427990:
      return truth(port(h, c, 'planNearObject'))
    case 0x4296d0:
      return truth(port(h, c, 'approachSound'))
    case 0x429ad0:
      return truth(port(h, c, 'usesRangedWeapon'))
    case 0x425590:
      return truth(port(h, c, 'updateApproachTarget'))
    case 0x4254c0:
      return truth(port(h, c, 'updateMoveTarget'))
    case 0x4270b0:
      return truth(port(h, c, 'nextTileInterrupt'))
    case 0x4305d0:
      return truth(port(h, c, 'moveUpdate'))
    case 0x427640:
      return truth(port(h, c, 'sceneryContext'))
    case 0x4272e0:
      return truth(port(h, c, 'classifyBlocker'))
    case 0x4284f0:
      return truth(port(h, c, 'blockerInteractable'))
    case 0x42e9b0:
      return truth(port(h, c, 'moveBegin'))
    case 0x433270:
      return c.frame.goal === 63
        ? truth(port(h, c, 'debitGetUp', [4]))
        : c.frame.goal === 14
          ? truth(port(h, c, 'debitVault', [4]))
          : truth(port(h, c, c.frame.goal === 2 ? 'debitFidget' : 'debitMotion'))
    case 0x4288a0:
      return truth(port(h, c, 'interactionAllowed'))
    case 0x4246d0:
      return truth(port(h, c, 'pathPause'))
    case 0x432990:
      return truth(port(h, c, 'updateAttack'))
    case 0x42c0f0:
      return truth(port(h, c, 'faceTarget'))
    case 0x42b9c0:
      return truth(port(h, c, 'selectAttack'))
    case 0x432700:
      return truth(port(h, c, 'beginAttack'))
    case 0x42a630:
      return truth(port(h, c, 'release'))
    case 0x42a930:
      return truth(port(h, c, 'rangedTail'))
    case 0x42bd40:
      if (c.frame.goal === 14) {
        check(r.argument === 1 || r.argument === 13, 'native Vault13/Walk1 required')
        return truth(port(h, c, 'selectVaultAnimation', [r.argument]))
      }
      check(r.argument === 0, 'native Standing0 required')
      return truth(port(h, c, 'standing'))
    case 0x432d50:
      return truth(port(h, c, 'finish'))
    case 0x429760:
      return truth(port(h, c, 'repeatAttack'))
    default:
      return fail('unimplemented reached callback ' + r.callback.toString(16))
  }
}
function cleanupAddress(s: OriginalAttackGoalState, index: number): number {
  const f = s.frames[index]
  check(f, 'cleanup frame required')
  return readOriginalAttackGoalTable(f.goal).rows[14]!.callback
}
function rootCleanup(s: OriginalAttackGoalState, h: OriginalAttackGoalHost, index: number): void {
  const f = s.frames[index]
  check(f, 'cleanup frame required')
  const c = { state: s, frame: f, depth: index },
    r = readOriginalAttackGoalTable(f.goal).rows[14]!
  if (r.callback === 0) return
  recover(h, c, r)
  truth(
    port(
      h,
      c,
      r.callback === 0x430f20
        ? 'cleanupMotion'
        : r.callback === 0x42c650
          ? 'cleanupTurn'
          : r.callback === 0x42b640
            ? 'cleanupPortalOpening'
            : r.callback === 0x42b6f0
              ? 'cleanupPortalClosing'
              : 'cleanupRoot',
    ),
  )
}
function finishControl(s: OriginalAttackGoalState): void {
  const p = s.process!
  p.phase = (s.flags & 2) !== 0 ? 'cancel-events' : p.yielding || p.delay !== 0 ? 'schedule' : 'callback'
  p.cleanupIndex = s.frames.length - 1
}
export function interruptOriginalAttackGoalRun(
  input: OriginalAttackGoalState,
  clockNative: number,
): OriginalAttackGoalState {
  const s = state(input)
  if (!s.active) return input
  check(!s.process, 'selected callback needs genuine priority arbitration')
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
/** One callback/control boundary in the SAME accepted common event. No clock,
 * allocator, action counter, ScriptDraft, ammo refund or permission is minted.
 * Child goals outside the modeled native goal set fail explicitly until their real owner joins. */
export function stepOriginalAttackGoalRun(
  input: OriginalAttackGoalState,
  clockNative: number,
  scheduleBase: 'current' | 'previous-event',
  host: OriginalAttackGoalHost,
): Readonly<{
  status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
  state: OriginalAttackGoalState
  operation: number | string | null
}> {
  let invoked = false
  const result = call(host, 'guard', [
    () => {
      check(!invoked, 'native guard replay')
      invoked = true
      const s = state(input),
        clock = time(clockNative)
      nothing(call(host, 'validateActor', [s.actorId]))
      check(scheduleBase === 'current' || scheduleBase === 'previous-event', 'accepted clock base required')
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
          const r = readOriginalAttackGoalTable(context(s).frame.goal).rows[s.currentState]!
          operation = r.callback
          const accepted = callback(r, s, host)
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
          p.control = accepted ? r.trueState : r.falseState
          p.delay = (accepted ? r.trueDelay : r.falseDelay) >>> 0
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
          if ((control & 0x38000000) === 0x38000000)
            check(s.frames.length >= 2, 'double-pop requires two actual frames')
          if ((control & 0x30000000) === 0x30000000) {
            if (s.frames.length === 1 && (control & 0x40000000) === 0) s.flags = (s.flags | 2) >>> 0
            p.phase = (control & 0x04000000) !== 0 ? 'pop' : 'pop-cleanup'
            break
          }
          if ((control & 0x40000000) !== 0) {
            const goal = (control & 0xfff) as OriginalAttackGoalId
            check(supportedGoal(goal), 'reached native child goal ' + goal + ' requires its genuine payload owner')
            check(s.frames.length < 8, 'native stack capacity8')
            const child = copy(context(s).frame) as OriginalAttackGoalFrame
            child.goal = goal
            append(s.frames, child)
            s.currentState = 0
            nothing(port(host, context(s), 'goalAdded'))
          }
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
          operation = cleanupAddress(s, s.frames.length - 1)
          rootCleanup(s, host, s.frames.length - 1)
          p.phase = 'pop'
          break
        case 'second-pop-cleanup':
          operation = cleanupAddress(s, s.frames.length - 1)
          rootCleanup(s, host, s.frames.length - 1)
          p.phase = 'second-pop'
          break
        case 'pop':
        case 'second-pop': {
          const second = p.phase === 'second-pop',
            c = context(s),
            control = p.control
          operation = 'pop'
          nothing(port(host, c, 'resetPathOnPop', [control]))
          if ((control & 0x01000000) === 0) s.flags = (s.flags & 0xfffff7c3) >>> 0
          nothing(port(host, c, 'goalRemoved'))
          if ((control & 0x40000000) !== 0) {
            const next = control & 0xfff
            check(
              next === 11 ||
                next === 12 ||
                next === 18 ||
                next === 19 ||
                next === 49 ||
                next === 50 ||
                next === 63 ||
                next === 71 ||
                next === 72,
              'replacement native goal requires its genuine payload owner',
            )
            c.frame.goal = next
            s.currentState = 0
            nothing(port(host, context(s), 'goalAdded'))
            //423D10 clears native err only if a parent survived the pop. At
            //root depth the74 control keeps its yield, then pushes into the same
            //uncleared frame slot;4238F6 writes only the new goal type.
            if (s.frames.length > 1) p.yielding = false
            finishControl(s)
          } else {
            s.frames.length--
            s.currentState = 0
            if (!second && (control & 0x38000000) === 0x38000000) {
              check(s.frames.length > 0, 'second native pop frame missing')
              p.yielding = false
              p.phase = 'second-pop-cleanup'
              p.cleanupIndex = s.frames.length - 1
            } else if (s.frames.length === 0) {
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
          operation = cleanupAddress(s, p.cleanupIndex)
          rootCleanup(s, host, p.cleanupIndex)
          if (p.cleanupIndex === 0) p.phase = 'terminate'
          else p.cleanupIndex = p.cleanupIndex === s.frames.length - 1 ? 0 : p.cleanupIndex + 1
          break
        case 'terminate':
          nothing(port(host, context(s), 'resetPathOnTerminate'))
          s.currentState = 0
          p.cleanupIndex = s.frames.length - 1
          p.phase = 'cancel-events'
          break
        case 'cancel-events':
          operation = 'cancel-animation-events'
          if (!p.reverseChecked) {
            p.reverseChecked = true
            if (i32(actorPort(host, s.actorId, 'rawInterruptMode')) !== 0) p.cleanupIndex = -1
          }
          nothing(actorPort(host, s.actorId, 'cancelAnimationEvents'))
          p.phase = 'reverse-cleanup'
          break
        case 'reverse-cleanup':
          check(p.reverseChecked, 'captured cleanup mode required')
          if (p.cleanupIndex >= 0) {
            operation = cleanupAddress(s, p.cleanupIndex)
            rootCleanup(s, host, p.cleanupIndex)
            p.cleanupIndex--
          } else p.phase = 'finish'
          break
        case 'finish':
          operation = 'free-slot'
          nothing(actorPort(host, s.actorId, 'freeSlot'))
          s.active = false
          s.flags = 0
          s.frames = []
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
          let raw = p.delay === 0xfffffffe ? s.frameIntervalMs : p.delay
          check(raw !== 0xfffffffd, 'reached global/default delay requires native service')
          if (raw === 0xfffffffc) {
            const flags = u32(actorPort(host, s.actorId, 'legacyNetworkFlags'))
            raw =
              (flags & 1) !== 0 && (flags & 2) === 0
                ? 0
                : integer(actorPort(host, s.actorId, 'randomDelayMs', [0, 300]), 0, 300)
          }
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
  ])
  check(invoked, 'native guard did not execute')
  return result as ReturnType<typeof stepOriginalAttackGoalRun>
}
