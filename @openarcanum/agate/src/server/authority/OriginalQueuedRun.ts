// SPDX-License-Identifier: GPL-3.0-or-later
import { requestOriginalTurn } from './OriginalTurnRequest'
/** Pure ordinary 434400/423560 queue control. One call performs at most ONE
 * native physical callback or cleanup. It returns immutable candidate state;
 * only a genuine Source owner/common transaction can publish it. No Source,
 * collision, ART, resource or Script capability is granted by this module. */
export interface OriginalRunNativePoint {
  readonly low: number
  readonly high: number
}
export type OriginalRunGoal = 5 | 6 | 7 | 8 | 15 | 16 | 0x35 | 0x37 | 0x3d
/** Inventory of this PURE owner only; this is not a global Source-goal proof. */
export const ORIGINAL_QUEUED_RUN_GOALS = Object.freeze([5, 6, 7, 8, 15, 16, 0x35, 0x37, 0x3d] as const)
/** Runtime handle words only: neither this DTO nor a copied state grants an
 * object/Source capability. Real Queue persistence must encode original ObjectID
 * and remint/validate the live handle through its actual restore generation. */
export interface OriginalRunObjectHandle {
  readonly low: number
  readonly high: number
}
export type OriginalRunPickupArgument =
  | Readonly<{ kind: 'object'; value: OriginalRunObjectHandle | null }>
  | Readonly<{ kind: 'location'; value: OriginalRunNativePoint }>
  | Readonly<{ kind: 'unused' }>
export interface OriginalRunPickupRow {
  readonly callback: string
  readonly firstSelector: number
  readonly secondSelector: number
  readonly literal: number
}
export interface OriginalRunPickupArguments {
  readonly first: OriginalRunPickupArgument
  readonly second: OriginalRunPickupArgument
}
/** The SAME physical common frame. objectTarget is separate from LOCATION.
 * Legacy movement frames omit the field; pickup frames require it explicitly.
 * Native resolver recovery may replace these words only via its real owner. */
export interface OriginalRunFrame {
  objectTarget?: OriginalRunObjectHandle | null
  goal: OriginalRunGoal
  target: OriginalRunNativePoint
  opaque7: number
  blocker: string | null
  rotation: number | undefined
  word: number | undefined
  originalWord: number | undefined
  runCounter: number
}
export interface OriginalRunPath {
  flags: number
  directions: number[]
  index: number
  count: number
  ownerDepth: number
  from: OriginalRunNativePoint
  target: OriginalRunNativePoint
  maximumSteps: number
  maximumLimit: number
  capacity: number
}
/** Numeric reusable physical-slot projection only. Runtime authority belongs
 * to the genuine common cell owner, never this DTO or a caller-selected index. */
export interface OriginalRunScratch {
  readonly path: OriginalRunPath
  readonly extraTarget: OriginalRunNativePoint | null
  readonly frameIntervalMs: number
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
export interface OriginalRunProcess {
  origin: 'event' | 'budget' | 'external' | 'force-abort'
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
export interface OriginalQueuedRunState {
  actorId: string
  active: boolean
  flags: number
  currentState: number
  frames: OriginalRunFrame[]
  path: OriginalRunPath
  extraTarget: OriginalRunNativePoint | null
  frameIntervalMs: number
  dueAnimationMs: number
  process: OriginalRunProcess | null
}
export interface OriginalRunContext {
  readonly state: OriginalQueuedRunState
  readonly frame: OriginalRunFrame
  readonly depth: number
}
export interface OriginalRunRouteResult {
  readonly count: number
  readonly writtenDirections: readonly number[]
}
/** Every reached port is required and synchronous. Read/query ports must use
 * genuine current Source authority in a live adapter. Physical ports may mutate
 * ONLY this call's candidate scratch and stage one actual common-transaction
 * work; no second physical port is invoked by the same step. */
/** Pure callback ports, not authority. Every reached port is required; actual
 * Source bindings authenticate this exact Queue/work/frame/common-cell/draft.
 * Resolver reproduces44DD80 before the leaf, including selector20's staged held
 * LOCATION write; missing recovery/held write MUST refuse, never return a guess.
 * Effect/ART ports are the original callbacks, not move+direct inventory writes. */
export interface OriginalQueuedPickupHost {
  resolveArguments(context: OriginalRunContext, row: OriginalRunPickupRow): OriginalRunPickupArguments
  targetLocation(context: OriginalRunContext, target: OriginalRunObjectHandle): OriginalRunNativePoint
  nearObject(context: OriginalRunContext, args: OriginalRunPickupArguments): number
  planObjectRoute(context: OriginalRunContext, args: OriginalRunPickupArguments): number
  pickupEffect(context: OriginalRunContext, args: OriginalRunPickupArguments): number
  pickupFinalize(context: OriginalRunContext): number
  isControlledSlotActor(context: OriginalRunContext): number
  debitPop4(context: OriginalRunContext): number
}
export interface OriginalQueuedRunHost {
  readonly pickup?: OriginalQueuedPickupHost
  guard<T>(body: () => T): T
  validateActor(actorId: string): void
  admitRun(actorId: string): number
  interruptPriority(actorId: string, priority: 2, secondary: 0, forced: 1): number
  /** Shared owners acquire lazily AFTER priority arbitration. The returned
   * inactive state contains that actual physical cell's retained scratch.
   * Missing port preserves the original standalone actor-local input path. */
  acquireRunSlot?(actorId: string): OriginalQueuedRunState | null
  executionFlags(): number
  mode(): number
  rawCleanupMode(): number
  rawInterruptMode(): number
  encumbrance(actorId: string): number
  location(actorId: string): OriginalRunNativePoint
  prone(actorId: string): number
  concealedNonPc(actorId: string): number
  isPc(actorId: string): number
  rotation(actorId: string): number
  routeLimit(context: OriginalRunContext, from: OriginalRunNativePoint, target: OriginalRunNativePoint): number
  pathFlags(actorId: string, initialFlags: 0 | 1, secondArgument: 1): number | null
  findRoute(
    actorId: string,
    from: OriginalRunNativePoint,
    target: OriginalRunNativePoint,
    flags: number,
    maximumSteps: number,
  ): OriginalRunRouteResult
  stopAction(actorId: string): unknown
  rotate(context: OriginalRunContext, cleanup: boolean): number
  nextTileInterrupt(context: OriginalRunContext): number
  sceneryContext(context: OriginalRunContext, direction: number): Readonly<{ matched: number; target: string | null }>
  classifyBlocker(
    context: OriginalRunContext,
    direction: number,
  ): Readonly<{ target: string | null; classification: number }>
  blockerInteractable(target: string | null): number
  interactionAllowed(context: OriginalRunContext): number
  moveBegin(context: OriginalRunContext): number
  moveUpdate(context: OriginalRunContext): number
  runCost(context: OriginalRunContext): number
  /**430F20 composes/discards Stand. This port MUST NOT install a word. */
  discardedStandWord(actorId: string, context: OriginalRunContext): unknown
  cleanupRoot(context: OriginalRunContext): number
  defaultDelayMs(): number
  randomDelayMs(minimum: 0, maximum: 300): number
  /** Active-goal counters/lifetime, not physical motion or a source grant. */
  goalAdded(context: OriginalRunContext): unknown
  goalRemoved(context: OriginalRunContext): unknown
  cancelAnimationEvents(actorId: string): unknown
  freeSlot(actorId: string): unknown
  /** Only the normal423560 flag2 tail invokes4B4320 after44E2C0.
   * Budget-exhaustion and external44E2C0 return directly after free. */
  afterInterrupt(actorId: string): unknown
  budgetInterrupt(context: OriginalRunContext): unknown
}
/** Exact433440 request control. This is an owned pure-port boundary, not a
 * Source grant. The genuine registry supplies an inactive slot and owns actual
 * ordered multi-slot arbitration, header/generation, allocation and event cells.
 * acquireTurnSlot covers44D540/44D730 pre-allocation gates and44CCB0 failure;
 * scheduleTurn is the actual45B800/45B820 acknowledgement AFTER GoalAdd. */
export interface OriginalQueuedTurnRequestHost {
  guard<T>(body: () => T): T
  rotation(actorId: string): number
  admitTurn(actorId: string): number
  combatMode(): number
  isActiveActor(actorId: string): boolean
  /**423300 examines goal-header word+8, not priority word+4. The second call
   * captures the native AnimID scratch even though both433440 branches pass
   * the same newly-created frame to44D520. Its return does not skip registration. */
  hasHeader8ZeroGoal(actorId: string, capture: 0 | 1): number
  interruptPriority(actorId: string, priority: 2, secondary: 0, forced: 1): number
  acquireTurnSlot(actorId: string): OriginalQueuedRunState | null
  goalAdded(context: OriginalRunContext): unknown
  scheduleTurn(context: OriginalRunContext, initialDelayMs: 5): number
}
export type OriginalQueuedTurnRequestStatus =
  | 'null-actor'
  | 'at-target'
  | 'admission-blocked'
  | 'other-combat-actor'
  | 'existing-header8-zero-goal'
  | 'priority-refused'
  | 'registration-refused'
  | 'scheduled'
  | 'schedule-refused'
export interface OriginalQueuedTurnRequestResult {
  readonly status: OriginalQueuedTurnRequestStatus
  readonly nativeReturn: 0 | 1
  readonly registered: boolean
  readonly scheduled: boolean
  readonly state: OriginalQueuedRunState | null
}
type Row = readonly [string, number, number, number, number]
const TABLES: Record<number, { rows: readonly Row[]; cleanup: string | null }> = {
  '5': {
    rows: [
      ['0042CA90', 2, 0, 4, 0],
      ['004270B0', 3, 0, 10, 4294967292],
      ['004305D0', 805306368, 4294967294, 268435456, 4294967294],
      ['00425740', 12, 0, 5, 0],
      ['00425430', 6, 0, 805306368, 0],
      ['00427640', 7, 0, 11, 0],
      ['004272E0', 9, 0, 8, 0],
      ['004284F0', 9, 0, 1375731723, 50],
      ['0042E9B0', 10, 0, 268435456, 0],
      ['004332D0', 2415919104, 0, 2415919104, 0],
      ['004288A0', 2415919104, 0, 1342177294, 0],
      ['004246D0', 2415919104, 0, 1342177286, 1000],
    ],
    cleanup: '00430F20',
  },
  '6': {
    rows: [
      ['00424D90', 2415919104, 0, 2415919104, 0],
      ['00427710', 2415919104, 0, 2415919104, 1000],
      ['00427720', 2415919104, 0, 2415919104, 1000],
    ],
    cleanup: null,
  },
  '7': {
    rows: [
      ['00424D90', 2, 0, 805306368, 0],
      ['00426F10', 3, 0, 1073741887, 0],
      ['00426E80', 4, 0, 1073741878, 0],
      ['00425740', 5, 0, 1073741829, 0],
      ['00427730', 7, 0, 6, 0],
      ['0042C610', 2415919104, 0, 1073741877, 0],
      ['004246D0', 2415919104, 0, 1342177286, 1000],
    ],
    cleanup: '0042B090',
  },
  '53': { rows: [['0042C440', 805306368, 0, 268435456, 30]], cleanup: '0042C650' },
  '55': {
    rows: [
      ['0042B940', 2, 0, 2, 0],
      ['00424D90', 3, 0, 805306368, 0],
      ['00426F10', 4, 0, 1073741887, 0],
      ['00426E80', 5, 0, 1073741878, 0],
      ['00425740', 6, 0, 1073741829, 0],
      ['00427730', 8, 0, 7, 0],
      ['0042C610', 2415919104, 0, 1073741877, 0],
      ['004246D0', 2415919104, 0, 1342177286, 1000],
    ],
    cleanup: '0042B090',
  },
  '8': {
    rows: [
      ['00425130', 2, 0, 805306368, 0],
      ['00426F10', 3, 0, 1073741887, 0],
      ['00426E80', 4, 0, 1073741878, 0],
      ['00425740', 5, 0, 1073741885, 0],
      ['00427990', 6, 0, 1073741885, 0],
      ['004246D0', 2415919104, 0, 1342177286, 1000],
    ],
    cleanup: '0042B090',
  },
  '15': {
    rows: [
      ['00429370', 2, 0, 2415919104, 0],
      ['00429380', 2415919104, 0, 3, 0],
      ['00424D90', 4, 0, 1073741840, 0],
      ['00429390', 2415919104, 0, 5, 0],
      ['004293A0', 6, 0, 10, 0],
      ['004293B0', 1073741844, 0, 7, 0],
      ['004293C0', 8, 0, 1073741841, 0],
      ['00429420', 9, 0, 1073741844, 0],
      ['00429430', 2415919104, 0, 1073741841, 0],
      ['0042BEA0', 2415919104, 0, 1073741832, 0],
    ],
    cleanup: null,
  },
  '16': {
    rows: [
      ['0042A9B0', 2, 0, 2, 0],
      ['0042BD40', 2415919104, 0, 2415919104, 0],
    ],
    cleanup: null,
  },
  '61': {
    rows: [
      ['0042CA90', 2, 0, 4, 0],
      ['004270B0', 3, 0, 10, 4294967292],
      ['004305D0', 805306368, 4294967294, 268435456, 4294967294],
      ['00425740', 12, 0, 5, 0],
      ['004254C0', 6, 0, 805306368, 0],
      ['00427640', 7, 0, 11, 0],
      ['004272E0', 9, 0, 8, 0],
      ['004284F0', 9, 0, 1375731723, 50],
      ['0042E9B0', 10, 0, 268435456, 0],
      ['00433270', 805306368, 0, 805306368, 0],
      ['004288A0', 2415919104, 0, 1342177294, 0],
      ['004246D0', 2415919104, 0, 1342177286, 1000],
    ],
    cleanup: '00430F20',
  },
}
const FRAME_ARGUMENTS: Record<number, readonly (readonly [number, number, number])[]> = {
  '5': [
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [3, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 1],
    [0, 3, 4294967295],
    [-1, -1, 4294967295],
  ],
  '6': [
    [0, 5, 4294967295],
    [2, -1, 4294967295],
    [2, -1, 4294967295],
  ],
  '7': [
    [0, 5, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, 5, 4294967295],
    [-1, -1, 4294967295],
    [-1, -1, 4294967295],
  ],
  '8': [
    [0, 1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, 1, 4294967295],
    [-1, -1, 4294967295],
  ],
  '15': [
    [0, 1, 4294967295],
    [1, -1, 4294967295],
    [0, 32, 4294967295],
    [0, 1, 4294967295],
    [1, -1, 4294967295],
    [33, -1, 4294967295],
    [33, -1, 4294967295],
    [0, 33, 4294967295],
    [0, 33, 4294967295],
    [-1, -1, 0],
  ],
  '16': [
    [0, 1, 4294967295],
    [0, -1, 0],
  ],
  '53': [[0, 14, 4294967295]],
  '55': [
    [-1, -1, 4294967295],
    [0, 5, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, 5, 4294967295],
    [-1, -1, 4294967295],
    [-1, -1, 4294967295],
  ],
  '61': [
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [0, 1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 4294967295],
    [3, -1, 4294967295],
    [0, -1, 4294967295],
    [0, -1, 1],
    [0, 3, 4294967295],
    [-1, -1, 4294967295],
  ],
}
function bad(detail: string): never {
  throw Object.assign(new Error('Original queued Run: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_QUEUED_RUN' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) bad(detail)
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    bad('host must complete synchronously')
  }
  return value
}
function integer(value: unknown, min: number, max: number, detail: string): number {
  sync(value)
  check(Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max, detail)
  return value as number
}
const u32 = (n: unknown) => integer(n, 0, 0xffffffff, 'unsigned word required'),
  i32 = (n: unknown) => integer(n, -0x80000000, 0x7fffffff, 'signed word required'),
  time = (n: unknown) => integer(n, 0, Number.MAX_SAFE_INTEGER, 'animation clock required')
const truth = (n: unknown) => i32(n) !== 0
function point(value: OriginalRunNativePoint): OriginalRunNativePoint {
  check(value && typeof value === 'object', 'native packed point required')
  return {
    low: integer(value.low, 0, 0xffffffff, 'native LOCATION.low required'),
    high: integer(value.high, 0, 0xffffffff, 'native LOCATION.high required'),
  }
}
const equal = (a: OriginalRunNativePoint, b: OriginalRunNativePoint) => a.low === b.low && a.high === b.high
function direction(value: unknown): number {
  return integer(value, 0, 7, 'native/AID direction0..7 required')
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const row of Object.values(value)) freeze(row)
    Object.freeze(value)
  }
  return value
}
function reviewScratch(s: OriginalRunScratch): void {
  check(
    s.extraTarget === null || (s.extraTarget && typeof s.extraTarget === 'object'),
    'explicit native extra-target state required',
  )
  if (s.extraTarget !== null) point(s.extraTarget)
  check(s.path && Array.isArray(s.path.directions) && s.path.directions.length <= 4096, 'bounded path scratch required')
  u32(s.path.flags)
  for (const b of s.path.directions) integer(b, -128, 255, 'native direction byte required')
  integer(s.path.capacity, 1, 4096, 'explicit path capacity required')
  check(s.path.directions.length <= s.path.capacity, 'path buffer exceeds explicit capacity')
  integer(s.path.index, 0, s.path.capacity, 'native cursor required')
  integer(s.path.count, 0, s.path.capacity, 'native count required')
  integer(s.path.ownerDepth, -1, 7, 'path owner required')
  integer(s.path.maximumSteps, 0, s.path.capacity, 'explicit max path length required')
  integer(s.path.maximumLimit, 0, s.path.capacity, 'explicit absolute max path length required')
  point(s.path.from)
  point(s.path.target)
  u32(s.frameIntervalMs)
}
/** Exact numeric native200-byte bank shape, not a Source/slot capability.
 * Persistent JSON still requires the caller's own-DATA decoder and real owner
 * join. Clone/freeze protects the bank from the consumer's mutable context. */
export function validateOriginalRunScratch(input: OriginalRunScratch): OriginalRunScratch {
  const s = structuredClone(input)
  check(s && typeof s === 'object', 'explicit physical scratch required')
  reviewScratch(s)
  check(s.path.capacity === 200 && s.path.directions.length === 200, 'native physical path capacity200 required')
  return freeze({ path: s.path, extraTarget: s.extraTarget, frameIntervalMs: s.frameIntervalMs })
}
/** Cold physical bank value only. World proves fresh initial216-cell BSS
 * provenance; this constructor does not authorize resetting a reused cell. */
export function createOriginalRunColdScratch(): OriginalRunScratch {
  return validateOriginalRunScratch({
    path: {
      flags: 1,
      directions: Array.from({ length: 200 }, () => 0),
      index: 0,
      count: 0,
      ownerDepth: 0,
      from: { low: 0, high: 0 },
      target: { low: 0, high: 0 },
      maximumSteps: 0,
      maximumLimit: 0,
      capacity: 200,
    },
    extraTarget: null,
    frameIntervalMs: 0,
  })
}
function objectHandle(value: OriginalRunObjectHandle | null): OriginalRunObjectHandle | null {
  if (value === null) return null
  const p = point(value)
  check(p.low !== 0 || p.high !== 0, 'explicit null object handle required')
  return p
}
const pickupGoal = (goal: OriginalRunGoal) => goal === 8 || goal === 15 || goal === 16 || goal === 0x3d
function copy(input: OriginalQueuedRunState, moveNearRequest = false): OriginalQueuedRunState {
  const s = structuredClone(input)
  check(
    s && typeof s.actorId === 'string' && s.actorId.length > 0 && s.actorId.length <= 2048,
    'actor identity required',
  )
  check(typeof s.active === 'boolean', 'active slot state required')
  u32(s.flags)
  check(Array.isArray(s.frames) && s.frames.length <= 8, 'stack capacity8 required')
  integer(s.currentState, 0, 11, 'native state index required')
  if (moveNearRequest && s.active) {
    const root = s.frames[0]?.goal as number | undefined
    check(root !== 3 && root !== 4, 'move-near compatible movement roots3/4 are not implemented')
  }
  for (const f of s.frames) {
    check(TABLES[f.goal], 'admitted goal required')
    point(f.target)
    if (pickupGoal(f.goal))
      check(Object.hasOwn(f, 'objectTarget'), 'pickup goal requires explicit live object-target payload')
    if (Object.hasOwn(f, 'objectTarget')) objectHandle(f.objectTarget!)
    i32(f.opaque7)
    check(f.blocker === null || typeof f.blocker === 'string', 'blocker identity required')
    if (f.rotation !== undefined) integer(f.rotation, -1, 7, 'rotation scratch required')
    if (f.word !== undefined) u32(f.word)
    if (f.originalWord !== undefined) u32(f.originalWord)
    i32(f.runCounter)
  }
  reviewScratch(s)
  time(s.dueAnimationMs)
  if (s.process) {
    const p = s.process
    check(
      s.active || (p.phase === 'post-interrupt' && p.origin === 'event'),
      'only normal post-free continuation may retain an inactive process',
    )
    check(
      p.origin === 'event' || p.origin === 'budget' || p.origin === 'external' || p.origin === 'force-abort',
      'process origin required',
    )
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
      'process phase required',
    )
    integer(p.callbacks, 0, 101, 'callback budget required')
    time(p.animationMs)
    time(p.eventMs)
    check(p.scheduleBase === 'current' || p.scheduleBase === 'previous-event', 'event base required')
    u32(p.control)
    u32(p.delay)
    check(typeof p.yielding === 'boolean' && typeof p.reverseChecked === 'boolean', 'process control required')
    integer(p.cleanupIndex, -1, 7, 'cleanup cursor required')
  }
  return s
}
function context(s: OriginalQueuedRunState): OriginalRunContext {
  check(s.frames.length > 0, 'current frame required')
  return { state: s, frame: s.frames[s.frames.length - 1]!, depth: s.frames.length - 1 }
}
function ordinary(host: OriginalQueuedRunHost, actorId: string): void {
  sync(host.validateActor(actorId))
  check(u32(host.executionFlags()) === 0, 'local execution policy0 required')
  check(i32(host.mode()) === 0, 'ordinary mode0 profile required')
}
export function originalRunPointFromSource(location: readonly [number, number]): OriginalRunNativePoint {
  check(Array.isArray(location) && location.length === 2, 'Source[x,y] required')
  return point({ low: location[1], high: location[0] })
}
export function originalRunPointToSource(location: OriginalRunNativePoint): readonly [number, number] {
  const p = point(location)
  return Object.freeze([p.high, p.low] as const)
}
/**4B8FF0 direction basis; bounds/actual native query belong to the host. */
export const ORIGINAL_RUN_NATIVE_DIRECTION_DELTAS = freeze([
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
] as const)
/** Initial path and slot+28/2C extra target are EXPLICIT.44CCB0 slot.flags1
 * proves neither path.flags1 nor an empty extra target on a reused slot. */
export function createOriginalQueuedRunState(
  actorId: string,
  initialPath: OriginalRunPath,
  frameIntervalMs: number,
  initialExtraTarget: OriginalRunNativePoint | null,
): OriginalQueuedRunState {
  return freeze(
    copy({
      actorId,
      active: false,
      flags: 0,
      currentState: 0,
      frames: [],
      path: structuredClone(initialPath),
      extraTarget: initialExtraTarget === null ? null : point(initialExtraTarget),
      frameIntervalMs: time(frameIntervalMs),
      dueAnimationMs: 0,
      process: null,
    }),
  )
}
/** Ordinary DTO clone/validation only: caller first decodes plain own-DATA
 * persisted JSON. This reuses the exact queue structural validator; it grants no
 * actor, slot, service, raw proof or callback-free capability. */
export function validateOriginalQueuedRunState(input: OriginalQueuedRunState): OriginalQueuedRunState {
  return freeze(copy(input))
}
export function requestOriginalQueuedRun(
  input: OriginalQueuedRunState,
  target: OriginalRunNativePoint,
  opaque7: number,
  animationMs: number,
  host: OriginalQueuedRunHost,
): Readonly<{ accepted: boolean; state: OriginalQueuedRunState }> {
  return sync(
    host.guard(() => {
      let s = copy(input)
      const destination = point(target)
      ordinary(host, s.actorId)
      time(animationMs)
      i32(opaque7)
      check(!s.process, 'finish current native process before a new request')
      if (!truth(host.admitRun(s.actorId))) return freeze({ accepted: false, state: input })
      if (s.active) {
        check(
          s.frames[0]?.goal === 0x37 || s.frames[0]?.goal === 7,
          'foreign root needs genuine compatible-goal/priority owner',
        )
        if ((s.flags & 0x40) === 0 && i32(host.encumbrance(s.actorId)) < 4) s.flags = (s.flags | 0x40) >>> 0
        if (!equal(s.frames[0]!.target, destination)) {
          s.frames[0]!.target = destination
          s.path.flags = (s.path.flags | 4) >>> 0
        }
        return freeze({ accepted: true, state: s })
      }
      if (!truth(host.interruptPriority(s.actorId, 2, 0, 1))) return freeze({ accepted: false, state: input })
      if (host.acquireRunSlot) {
        const actorId = s.actorId,
          acquired = sync(host.acquireRunSlot(actorId))
        if (acquired === null) return freeze({ accepted: false, state: input })
        s = copy(acquired)
        check(s.actorId === actorId && !s.active && !s.process, 'fresh Run requires exact actor inactive acquired slot')
      }
      s.active = true
      s.flags = 1
      s.currentState = 0
      s.path.ownerDepth = -1
      s.path.maximumSteps = 0
      s.frames = [
        {
          goal: 0x37,
          target: destination,
          opaque7,
          blocker: null,
          rotation: -1,
          word: 0xffffffff,
          originalWord: 0xffffffff,
          runCounter: 0,
        },
      ]
      sync(host.goalAdded(context(s)))
      if (i32(host.encumbrance(s.actorId)) < 4) s.flags = (s.flags | 0x40) >>> 0
      s.dueAnimationMs = time(animationMs + 5)
      return freeze({ accepted: true, state: s })
    }),
  )
}
/** Ordinary4341C0 root7 request. Same pure DTO/port boundary as434400;
 * this grants no Source actor, current-word owner, clock or scheduler. Native
 *44E830(actor,4) also recognizes roots3/4; their interpreter is not implemented
 * here, so those actual states refuse explicitly. The supplied active state
 * must be the genuine owner's first compatible eligible actor slot (7 or55),
 * never an arbitrary matching slot. New Source adoption must provide that proof.
 * Existing7/55 retargeting preserves the old root, opaque7, child stack, flags
 * and deadline; unlike434400 this function never enables running. The scalar
 * is stored faithfully at frame+40 and is not an invented arrival radius.
 * Lazy acquireRunSlot is the existing physical-scratch acquisition port. As
 * with requestOriginalQueuedRun, accepted fresh state includes exact+5, while
 * the actual coordinator must register its real event transactionally. */
export function requestOriginalQueuedMoveNear(
  input: OriginalQueuedRunState,
  target: OriginalRunNativePoint,
  opaque7: number,
  animationMs: number,
  host: OriginalQueuedRunHost,
): Readonly<{ accepted: boolean; state: OriginalQueuedRunState }> {
  return sync(
    host.guard(() => {
      let s = copy(input, true)
      const destination = point(target)
      ordinary(host, s.actorId)
      time(animationMs)
      i32(opaque7)
      check(!s.process, 'finish current native process before a new request')
      if (!truth(host.admitRun(s.actorId))) return freeze({ accepted: false, state: input })
      if (s.active) {
        check(
          s.frames[0]?.goal === 7 || s.frames[0]?.goal === 0x37,
          'move-near requires an executable compatible root7/55; foreign goal needs genuine priority owner',
        )
        if (!equal(s.frames[0]!.target, destination)) {
          s.frames[0]!.target = destination
          s.path.flags = (s.path.flags | 4) >>> 0
        }
        return freeze({ accepted: true, state: s })
      }
      if (!truth(host.interruptPriority(s.actorId, 2, 0, 1))) return freeze({ accepted: false, state: input })
      if (host.acquireRunSlot) {
        const actorId = s.actorId,
          acquired = sync(host.acquireRunSlot(actorId))
        if (acquired === null) return freeze({ accepted: false, state: input })
        s = copy(acquired)
        check(
          s.actorId === actorId && !s.active && !s.process,
          'fresh move-near requires exact actor inactive acquired slot',
        )
      }
      s.active = true
      s.flags = 1
      s.currentState = 0
      s.path.ownerDepth = -1
      s.path.maximumSteps = 0
      s.frames = [
        {
          goal: 7,
          target: destination,
          opaque7,
          blocker: null,
          rotation: -1,
          word: 0xffffffff,
          originalWord: 0xffffffff,
          runCounter: 0,
        },
      ]
      sync(host.goalAdded(context(s)))
      s.dueAnimationMs = time(animationMs + 5)
      return freeze({ accepted: true, state: s })
    }),
  )
}
/** Standalone goal0x35 request, not RunTo retargeting. No word or pose is
 * changed here. Caller568540 owns its earlier priority3 request and continues
 * speech immediately after this function; it does not wait for goal completion.
 * Ordinary continuation uses the existing53 row/42C440/42C650 interpreter below.
 * NULL returns0 before any actor/clock/slot port; malformed non-NULL identities
 * or directions are bounded modern admission refusals.
 * A failed schedule retains the acquired native candidate but has NO event:
 * registered/scheduled are separate so a Source owner cannot publish false success. */
export function requestOriginalQueuedTurn(
  actorId: string | null,
  requested: number,
  animationMs: number,
  host: OriginalQueuedTurnRequestHost,
): OriginalQueuedTurnRequestResult {
  return sync(
    host.guard(() => {
      let registered = false,
        scheduled = false,
        state: OriginalQueuedRunState | null = null
      const request = requestOriginalTurn<OriginalRunFrame>(actorId, requested, {
        guard: body => body(),
        rotation: id => host.rotation(id),
        admitTurn: id => host.admitTurn(id),
        combatMode: () => host.combatMode(),
        isActiveActor: id => host.isActiveActor(id),
        hasHeader8ZeroGoal: (id, capture) => host.hasHeader8ZeroGoal(id, capture),
        prepareTurn: (id, target) =>
          truth(sync(host.interruptPriority(id, 2, 0, 1)))
            ? {
                goal: 0x35,
                target: { low: 0, high: 0 },
                opaque7: -1,
                blocker: null,
                rotation: target,
                word: 0xffffffff,
                originalWord: 0xffffffff,
                runCounter: 0,
              }
            : null,
        registerTurn: (id, turn) => {
          time(animationMs)
          const acquired = sync(host.acquireTurnSlot(id))
          if (acquired === null) return 0
          const s = copy(acquired)
          check(
            s.actorId === id && !s.active && !s.process,
            'standalone turn requires exact actor inactive slot with no unfinished process',
          )
          s.active = true
          s.flags = 1
          s.currentState = 0
          s.frames = [turn]
          s.path.ownerDepth = -1
          s.path.maximumSteps = 0
          s.dueAnimationMs = time(animationMs + 5)
          registered = true
          sync(host.goalAdded(context(s)))
          scheduled = truth(sync(host.scheduleTurn(context(s), 5)))
          copy(s)
          state = freeze(s)
          return scheduled ? 1 : 0
        },
      })
      const status: OriginalQueuedTurnRequestStatus =
        request.status === 'registered' ? 'scheduled' : registered ? 'schedule-refused' : request.status
      return Object.freeze({ status, nativeReturn: request.nativeReturn, registered, scheduled, state })
    }),
  )
}
/** Explicit priority6 interruption begins the ordered44E2C0 continuation.
 * The genuine owner must arbitrate external requests and preserve its existing
 * busy/rollback barrier; this function never cancels unrelated owners' goals. */
export function interruptOriginalQueuedRun(
  input: OriginalQueuedRunState,
  animationMs: number,
  host: OriginalQueuedRunHost,
): OriginalQueuedRunState {
  return sync(
    host.guard(() => {
      const s = copy(input)
      ordinary(host, s.actorId)
      time(animationMs)
      if (!s.active) return input
      check(!s.process, 'external interruption must arbitrate with the active process')
      s.flags = (s.flags | 2) >>> 0
      s.process = {
        origin: 'external',
        phase: 'cancel-events',
        callbacks: 0,
        animationMs,
        eventMs: s.dueAnimationMs,
        scheduleBase: 'current',
        control: 0,
        delay: 0,
        yielding: false,
        cleanupIndex: s.frames.length - 1,
        reverseChecked: false,
      }
      return freeze(s)
    }),
  )
}
/**44E160 noncurrent force-abort. Unlike priority interruption it sets8000h
 * as well as bit2: movement cleanup must skip its discarded stand-word path.
 * The genuine caller resolves the live AnimID and arbitrates current events;
 * current-slot requests only mark flags and do not enter this external runner. */
export function abortOriginalQueuedRun(
  input: OriginalQueuedRunState,
  animationMs: number,
  host: OriginalQueuedRunHost,
): OriginalQueuedRunState {
  return sync(
    host.guard(() => {
      const s = copy(input)
      ordinary(host, s.actorId)
      time(animationMs)
      if (!s.active) return input
      check(!s.process, 'force-abort must arbitrate with the active process')
      s.flags = (s.flags | 0x8002) >>> 0
      s.process = {
        origin: 'force-abort',
        phase: 'cancel-events',
        callbacks: 0,
        animationMs,
        eventMs: s.dueAnimationMs,
        scheduleBase: 'current',
        control: 0,
        delay: 0,
        yielding: false,
        cleanupIndex: s.frames.length - 1,
        reverseChecked: false,
      }
      return freeze(s)
    }),
  )
}
function route(s: OriginalQueuedRunState, h: OriginalQueuedRunHost): number {
  const c = context(s),
    from = point(h.location(s.actorId)),
    to = point(c.frame.target)
  s.path.ownerDepth = c.depth
  if ((to.low === 0 && to.high === 0) || (to.low === 0xffffffff && to.high === 0xffffffff)) return 0
  const maximum = integer(h.routeLimit(c, from, to), 0, 4096, 'real426320 route bound required')
  let count = 0
  for (const initial of ((s.flags & 0x4000) !== 0 ? [1] : [0, 1]) as (0 | 1)[]) {
    const flags = sync(h.pathFlags(s.actorId, initial, 1))
    if (flags !== null) {
      u32(flags)
      const result = sync(h.findRoute(s.actorId, from, to, flags, maximum))
      count = integer(result.count, 0, 8, '41F3C0 exposed count0..8 required')
      check(
        Array.isArray(result.writtenDirections) && result.writtenDirections.length <= 4096,
        'bounded native output buffer required',
      )
      for (let i = 0; i < result.writtenDirections.length; i++)
        s.path.directions[i] = direction(result.writtenDirections[i])
      s.path.count = count
      if (result.writtenDirections.length > s.path.capacity) bad('native output exceeds actual capacity')
      s.path.from = from
      s.path.target = to
    } else {
      s.path.count = 0
      count = 0
      if (initial === 0) {
        s.path.from = from
        s.path.target = to
      }
    }
    if (count !== 0) {
      s.path.index = 0
      s.path.flags = (s.path.flags & 0xfffffffc) >>> 0
      return 1
    }
  }
  if (!truth(h.isPc(s.actorId))) sync(h.stopAction(s.actorId))
  return 0
}
function pathDirection(s: OriginalQueuedRunState, h: OriginalQueuedRunHost): number {
  return (s.path.flags & 1) !== 0 ? direction(h.rotation(s.actorId)) : direction(s.path.directions[s.path.index])
}
function cleanup(address: string, s: OriginalQueuedRunState, h: OriginalQueuedRunHost): void {
  const c = context(s)
  if (address === '0042C650') {
    truth(h.rotate(c, true))
    return
  }
  if (address === '0042B090') {
    truth(h.cleanupRoot(c))
    return
  }
  if (address === '00430F20') {
    if ((s.flags & 0x8000) === 0 && i32(h.rawCleanupMode()) === 0) {
      sync(h.discardedStandWord(s.actorId, c))
      if (s.path.ownerDepth === c.depth || s.path.ownerDepth === c.depth - 1) s.path.flags = (s.path.flags | 1) >>> 0
    }
    return
  }
  bad('unimplemented cleanup ' + address)
}
function pickupPort(h: OriginalQueuedRunHost, name: keyof OriginalQueuedPickupHost): (...args: any[]) => any {
  const owner = h.pickup,
    fn = owner?.[name]
  check(owner && typeof fn === 'function', 'reached pickup port requires genuine future owner: ' + name)
  return (...args: unknown[]) => sync(Reflect.apply(fn, owner, args))
}
function pickupArguments(
  c: OriginalRunContext,
  h: OriginalQueuedRunHost,
  address: string,
): Readonly<{ row: OriginalRunPickupRow; args: OriginalRunPickupArguments }> | null {
  const s = c.state
  if (!Object.hasOwn(c.frame, 'objectTarget')) return null
  const values = FRAME_ARGUMENTS[c.frame.goal]?.[s.currentState]
  check(values, 'native row argument selectors required')
  const row = freeze({ callback: address, firstSelector: values[0], secondSelector: values[1], literal: values[2] }),
    raw = pickupPort(h, 'resolveArguments')(c, row) as OriginalRunPickupArguments
  const argument = (input: OriginalRunPickupArgument, selector: number): OriginalRunPickupArgument => {
    check(input && typeof input === 'object', 'resolved native row argument required')
    if (selector < 0) {
      check(input.kind === 'unused', 'negative selector is unconsumed LOW-zero/HIGH-unpromised scratch')
      return freeze({ kind: 'unused' as const })
    }
    if (selector === 0 || selector === 1 || selector === 3) {
      check(input.kind === 'object', 'resolved native object argument required')
      const value = objectHandle(input.value)
      if (selector === 1) {
        const target = objectHandle(c.frame.objectTarget!)
        check(
          value === null ? target === null : target !== null && equal(value, target),
          'resolved target differs from actual frame payload',
        )
      }
      return freeze({ kind: 'object' as const, value })
    }
    check(selector === 0x20 || selector === 0x21, 'reached native selector needs its exact owner')
    check(input.kind === 'location', 'resolved native LOCATION argument required')
    const value = point(input.value)
    if (selector === 0x21) check(value.low === 0 && value.high === 0, 'selector21 is literal null LOCATION')
    return freeze({ kind: 'location' as const, value })
  }
  check(raw && typeof raw === 'object', 'synchronous native row resolution required')
  return freeze({
    row,
    args: { first: argument(raw.first, row.firstSelector), second: argument(raw.second, row.secondSelector) },
  })
}
function pathChanged(s: OriginalQueuedRunState, h: OriginalQueuedRunHost, c: OriginalRunContext): number {
  if ((s.path.flags & 0xc) === 0) return 0
  truth(h.runCost(c))
  if (c.depth > 0) s.frames[c.depth - 1]!.runCounter = c.frame.runCounter
  s.path.flags = ((s.path.flags & ~4) | 1) >>> 0
  s.flags = (s.flags & ~0x30) >>> 0
  if ((s.path.flags & 8) !== 0) s.flags = (s.flags | 2) >>> 0
  return 1
}
function callback(address: string, s: OriginalQueuedRunState, h: OriginalQueuedRunHost): number {
  const c = context(s),
    resolved = pickupArguments(c, h, address),
    argumentsForPickup = () => {
      check(resolved, 'pickup callback requires native argument resolution')
      return resolved.args
    }
  switch (address) {
    case '0042B940':
      if (i32(h.encumbrance(s.actorId)) >= 4) return 0
      s.flags = (s.flags | 0x40) >>> 0
      return 1
    case '00424D90': {
      const args = resolved?.args
      if (args) check(args.second.kind === 'location', '424D90 requires resolved target LOCATION')
      return Number(
        equal(point(h.location(s.actorId)), args?.second.kind === 'location' ? args.second.value : c.frame.target),
      )
    }
    case '00426F10':
      return Number(truth(h.prone(s.actorId)))
    case '00426E80':
      return Number(truth(h.concealedNonPc(s.actorId)))
    case '00425740':
      return ~s.path.flags & 1
    case '00427730':
      return route(s, h)
    case '0042C610':
      c.frame.rotation = direction(s.path.directions[0])
      return 1
    case '004246D0':
      return Number(i32(h.mode()) === 0)
    case '0042C440':
      direction(c.frame.rotation)
      return Number(truth(h.rotate(c, false)))
    case '0042CA90':
      return Number((s.flags & 0x10) === 0)
    case '004270B0':
      return Number(truth(h.nextTileInterrupt(c)))
    case '004305D0':
      return Number(truth(h.moveUpdate(c)))
    case '00425430':
      return pathChanged(s, h, c)
    case '004254C0': {
      const arg = argumentsForPickup().second
      check(arg.kind === 'object', '4254C0 requires target-object argument')
      if (arg.value !== null && !equal(point(pickupPort(h, 'targetLocation')(c, arg.value)), c.frame.target))
        s.path.flags = (s.path.flags | 4) >>> 0
      return pathChanged(s, h, c)
    }
    case '00429370':
    case '004293B0':
    case '004293C0':
    case '00429420':
    case '00429430':
      return 0
    case '00429380':
    case '00429390':
    case '004293A0':
      return 1
    case '0042BEA0':
      check(resolved, '42BEA0 requires exact row literal')
      c.frame.opaque7 = resolved.row.literal | 0
      return 1
    case '00425130':
      return Number(truth(pickupPort(h, 'nearObject')(c, argumentsForPickup())))
    case '00427990':
      return Number(truth(pickupPort(h, 'planObjectRoute')(c, argumentsForPickup())))
    case '0042A9B0':
      return Number(truth(pickupPort(h, 'pickupEffect')(c, argumentsForPickup())))
    case '0042BD40':
      argumentsForPickup()
      return Number(truth(pickupPort(h, 'pickupFinalize')(c)))
    case '00433270':
      argumentsForPickup()
      truth(pickupPort(h, 'isControlledSlotActor')(c))
      return Number(truth(pickupPort(h, 'debitPop4')(c))) // native75 00 never skips cost4
    case '00427640': {
      point(h.location(s.actorId))
      const result = sync(h.sceneryContext(c, pathDirection(s, h)))
      if (truth(result.matched)) {
        check(result.target === null || typeof result.target === 'string', 'actual scenery target required')
        c.frame.blocker = result.target
        return 1
      }
      return 0
    }
    case '004272E0': {
      point(h.location(s.actorId))
      const result = sync(h.classifyBlocker(c, pathDirection(s, h)))
      if (result.target !== null && i32(result.classification) === 1) {
        check(typeof result.target === 'string', 'actual classified blocker required')
        c.frame.blocker = result.target
        return 1
      }
      return 0
    }
    case '004284F0':
      return Number(truth(h.blockerInteractable(c.frame.blocker)))
    case '0042E9B0':
      return Number(truth(h.moveBegin(c)))
    case '004332D0':
      return 0 // one RET; both native edges identical, EAX is unobserved
    case '004288A0':
      return Number(truth(h.interactionAllowed(c)))
    default:
      bad('reached native callback requires another admitted goal ' + address)
  }
}
function finishControl(s: OriginalQueuedRunState): void {
  const p = s.process!
  p.phase = (s.flags & 2) !== 0 ? 'cancel-events' : p.yielding || p.delay !== 0 ? 'schedule' : 'callback'
  p.cleanupIndex = s.frames.length - 1
}
function schedule(s: OriginalQueuedRunState, h: OriginalQueuedRunHost): void {
  const p = s.process!
  let raw = p.delay
  if (raw === 0xfffffffe) raw = u32(s.frameIntervalMs)
  else if (raw === 0xfffffffd) raw = u32(h.defaultDelayMs())
  else if (raw === 0xfffffffc) raw = integer(h.randomDelayMs(0, 300), 0, 300, 'native RNG0..300 required')
  else raw = u32(raw)
  const duration = ((raw === 0 ? 1 : raw) << 3) >>> 0,
    base = p.scheduleBase === 'current' ? p.animationMs : p.eventMs
  s.dueAnimationMs = time(base + duration)
  s.process = null
}
/** One actual leaf/control/cleanup boundary. Repeated calls resume the SAME
 * native process at the SAME accepted clock; callbacksUsed is not reset. A
 * Source wrapper must hold its busy/lifetime barrier across all these commits. */
export function stepOriginalQueuedRun(
  input: OriginalQueuedRunState,
  animationMs: number,
  scheduleBase: 'current' | 'previous-event',
  host: OriginalQueuedRunHost,
): Readonly<{
  status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'
  state: OriginalQueuedRunState
  operation: string | null
}> {
  return sync(
    host.guard(() => {
      const s = copy(input)
      ordinary(host, s.actorId)
      time(animationMs)
      check(scheduleBase === 'current' || scheduleBase === 'previous-event', 'explicit event base policy required')
      if (!s.active && !s.process) return freeze({ status: 'inactive' as const, state: input, operation: null })
      if (!s.process) {
        if (animationMs < s.dueAnimationMs) return freeze({ status: 'not-due' as const, state: input, operation: null })
        s.process = {
          origin: 'event',
          phase: (s.flags & 0x10000) !== 0 ? 'schedule' : 'callback',
          callbacks: 0,
          animationMs,
          eventMs: s.dueAnimationMs,
          scheduleBase,
          control: 0,
          delay: (s.flags & 0x10000) !== 0 ? Math.max(s.frameIntervalMs, 100) : 0,
          yielding: false,
          cleanupIndex: 0,
          reverseChecked: false,
        }
      }
      const p = s.process
      check(
        p.animationMs === animationMs && p.scheduleBase === scheduleBase,
        'resume the same process clock/base policy',
      )
      let operation: string | null = null
      switch (p.phase) {
        case 'callback': {
          if (++p.callbacks > 100) {
            operation = 'budget-interrupt'
            p.origin = 'budget'
            sync(host.budgetInterrupt(context(s)))
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'cancel-events'
            p.cleanupIndex = s.frames.length - 1
            break
          }
          const c = context(s),
            table = TABLES[c.frame.goal]
          check(table, 'admitted goal table required')
          const row = table.rows[s.currentState]
          check(row, 'native state index outside table')
          operation = row[0]
          const result = callback(row[0], s, host)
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
          p.control = row[result ? 3 : 1]
          p.delay = row[result ? 4 : 2]
          p.yielding = (s.flags & 0x10000) !== 0
          p.phase = 'control'
          break
        }
        case 'control': {
          const ctrl = p.control >>> 0
          if ((ctrl & 0xff000000) === 0) {
            check(s.currentState !== ctrl - 1, 'native plain self edge')
            s.currentState = ctrl - 1
            finishControl(s)
            break
          }
          if ((ctrl & 0x10000000) !== 0) {
            s.currentState = 0
            p.yielding = true
          }
          check((ctrl & 0x38000000) !== 0x38000000, 'double-pop control outside admitted goal profile')
          if ((ctrl & 0x30000000) === 0x30000000) {
            if (s.frames.length === 1 && (ctrl & 0x40000000) === 0) s.flags = (s.flags | 2) >>> 0
            p.phase = (ctrl & 0x04000000) !== 0 ? 'pop' : 'pop-cleanup'
            break
          }
          if ((ctrl & 0x40000000) !== 0) {
            check(s.frames.length < 8, 'native stack capacity8')
            const goal = (ctrl & 0xfff) as OriginalRunGoal
            check(TABLES[goal], 'required exceptional subgoal ' + goal.toString(16))
            const child = structuredClone(context(s).frame)
            child.goal = goal
            s.frames.push(child)
            s.currentState = 0
            sync(host.goalAdded(context(s)))
          }
          if ((ctrl & 0x90000000) >>> 0 === 0x90000000) {
            s.flags = (s.flags | 2) >>> 0
            p.phase = 'forward-cleanup'
            p.cleanupIndex = s.frames.length > 1 ? 1 : 0
            break
          }
          finishControl(s)
          break
        }
        case 'pop-cleanup': {
          const address = TABLES[context(s).frame.goal]!.cleanup
          if (address) {
            operation = address
            cleanup(address, s, host)
          }
          p.phase = 'pop'
          break
        }
        case 'pop': {
          const c = context(s)
          if ((p.control & 0x01000000) === 0) {
            s.path.maximumSteps = 0
            s.flags = (s.flags & 0xfffff7c3) >>> 0
          }
          if ((p.control & 0x02000000) !== 0) s.path.flags = 1
          sync(host.goalRemoved(c))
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
          break
        }
        case 'forward-cleanup': {
          const index = p.cleanupIndex,
            table = TABLES[s.frames[index]!.goal]!,
            address = table.cleanup
          if (address) {
            operation = address
            cleanup(address, s, host)
          }
          if (index === 0) {
            p.phase = 'terminate'
          } else p.cleanupIndex = index === s.frames.length - 1 ? 0 : index + 1
          break
        }
        case 'terminate':
          s.currentState = 0
          s.path.ownerDepth = -1
          s.path.flags = (s.path.flags | 1) >>> 0
          p.cleanupIndex = s.frames.length - 1
          p.phase = 'cancel-events'
          break
        case 'cancel-events':
          operation = 'cancel-animation-events'
          if (!p.reverseChecked) {
            p.reverseChecked = true
            if (p.origin !== 'force-abort' && i32(host.rawInterruptMode()) !== 0) p.cleanupIndex = -1
          }
          sync(host.cancelAnimationEvents(s.actorId))
          p.phase = 'reverse-cleanup'
          break
        case 'reverse-cleanup': {
          check(p.reverseChecked, 'interrupt mode must be captured before cancellation')
          if (p.cleanupIndex >= 0) {
            const table = TABLES[s.frames[p.cleanupIndex]!.goal]!,
              address = table.cleanup
            if (address) {
              operation = address
              cleanup(address, s, host)
            }
            p.cleanupIndex--
          } else p.phase = 'finish'
          break
        }
        case 'finish':
          operation = 'free-slot'
          sync(host.freeSlot(s.actorId))
          s.active = false
          s.flags = 0
          s.path.flags = 1
          s.frames = []
          if (p.origin === 'event') p.phase = 'post-interrupt'
          else s.process = null
          break
        case 'post-interrupt':
          operation = 'post-interrupt'
          sync(host.afterInterrupt(s.actorId))
          s.process = null
          break
        case 'schedule':
          operation = 'schedule'
          schedule(s, host)
          break
      }
      // Structural validators run before a Source owner may publish this candidate.
      copy(s)
      const status = s.process ? ('continued' as const) : !s.active ? ('ended' as const) : ('scheduled' as const)
      return freeze({ status, state: s, operation })
    }),
  )
}
