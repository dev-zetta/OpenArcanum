// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  initializeOriginalActorGoalData,
  patchOriginalDeathGoalAnimation,
  type OriginalInitializedActorGoalData,
} from './OriginalActorGoalData'
import { readOriginalDeathGoalState, type OriginalDeathGoalState } from './OriginalDeathGoalRun'
import type { OriginalAnimationSavedCell } from './OriginalAnimationScheduler'
import type { OriginalNotificationWrites } from './OriginalNotificationReferences'
import type { AuthoritySourcePcDeathResult } from './AuthoritySourcePcScriptDamage'
import type { ScriptCorpseDecayEvent } from '../../shared/scripting/ScriptApi'

/** Detached persistence input, not an installed Resource epoch, Source actor,
 * notification grant or common scheduler allocation. Public corpse restoration
 * must acquire all of those from their defining owners in one transaction. */
export interface OriginalPcDeathCheckpoint {
  readonly version: 3
  readonly profile: 'original-source-pc-death-checkpoint-v3'
  readonly actorId: string
  readonly playerId: string
  readonly clockMs: number
  readonly healthDamage: number
  readonly healthSequence: number
  /** The lethal writer began on a genuinely unconscious actor. Death does
   * not reset fatigue or make its recovery event heal a dead actor. */
  readonly lowFatigue: boolean
  readonly healthDamageAtDeath: number
  readonly maxHitPointsAtDeath: number
  readonly maxHitPoints: number
  readonly result: AuthoritySourcePcDeathResult
  readonly currentAid: number
  readonly aidRevision: number
  /** A death word can retain its original binding after its slot is freed. */
  readonly aidBound: boolean
  readonly corpseApplied: boolean
  readonly fallOrigin: Readonly<{ readonly cell: OriginalAnimationSavedCell; readonly aid: number }> | null
  readonly goal: Readonly<{
    readonly cell: OriginalAnimationSavedCell | null
    readonly state: OriginalDeathGoalState
    readonly initialData: OriginalInitializedActorGoalData
    readonly initialDueNative: number
    readonly notifications: readonly OriginalNotificationWrites[]
  }> | null
}

const own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  proto = Object.getPrototypeOf,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  has = Object.hasOwn,
  DAY_MS = 86400000
function fail(detail: string): never {
  throw Object.assign(new Error('Original PC death checkpoint: ' + detail), {
    code: 'INVALID_ORIGINAL_PC_DEATH_CHECKPOINT',
  })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function integer(v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded integer required')
  return v
}
const u32 = (v: unknown) => integer(v, 0, 0xffffffff)
function text(v: unknown): asserts v is string {
  check(
    typeof v === 'string' && v.length > 0 && v.length <= 2048 && !/[\x00-\x1f\x7f]/.test(v),
    'bounded identity required',
  )
}
function clone(input: unknown, budget = { nodes: 2048, chars: 8192 }, depth = 0): any {
  check(--budget.nodes >= 0 && depth <= 12, 'death image exceeds DATA bounds')
  if (input === null || typeof input === 'boolean') return input
  if (typeof input === 'number') {
    check(Number.isFinite(input), 'finite number required')
    return input
  }
  if (typeof input === 'string') {
    budget.chars -= input.length
    check(input.length <= 2048 && budget.chars >= 0, 'bounded text required')
    return input
  }
  check(input && typeof input === 'object' && !isProxy(input), 'own DATA required')
  if (Array.isArray(input)) {
    check(
      proto(input) === Array.prototype && input.length <= 36 && keys(input).length === input.length + 1,
      'bounded dense array required',
    )
    const out: unknown[] = []
    for (let i = 0; i < input.length; i++) {
      const d = own(input, String(i))
      check(d && has(d, 'value') && d.enumerable, 'array own DATA required')
      out.push(clone(d.value, budget, depth + 1))
    }
    return freeze(out)
  }
  check(proto(input) === Object.prototype || proto(input) === null, 'ordinary DATA record required')
  const out = Object.create(null)
  for (const k of keys(input)) {
    check(typeof k === 'string' && k.length <= 64, 'bounded field required')
    const d = own(input, k)
    check(d && has(d, 'value') && d.enumerable, 'enumerable own DATA required')
    out[k] = clone(d.value, budget, depth + 1)
  }
  return freeze(out)
}
function fields(v: any, names: readonly string[]): void {
  check(
    v && typeof v === 'object' && !Array.isArray(v) && keys(v).length === names.length && names.every(k => has(v, k)),
    'exact fields required: ' + names.join(','),
  )
}
function handle(v: any, nonnull = false): void {
  fields(v, ['low', 'high'])
  u32(v.low)
  u32(v.high)
  check(!nonnull || v.low !== 0 || v.high !== 0, 'nonnull self required')
}
const sameHandle = (a: Readonly<{ low: number; high: number }>, b: Readonly<{ low: number; high: number }>) =>
  a.low === b.low && a.high === b.high
function deathResult(v: any): void {
  fields(v, ['outcome', 'second', 'decay'])
  if (v.outcome === 'vetoed') {
    check(v.second === null && v.decay === null, 'Dying veto cannot retain default death effects')
    return
  }
  check(v.outcome === 'completed', 'known death outcome required')
  integer(v.second, 0, 59)
  //45DA20 deliberately skips45EBE0 when critter_flags2&0x40 is set.
  if (v.decay !== null) {
    fields(v.decay, ['scheduledAtSeconds', 'dueMs'])
    integer(v.decay.scheduledAtSeconds, -0x80000000, 0x7fffffff)
    integer(v.decay.dueMs, DAY_MS)
  }
}
/** Does not recreate the private damage-coordinator provenance. */
export function readOriginalPcDeathResult(input: unknown): AuthoritySourcePcDeathResult {
  const v = clone(input)
  deathResult(v)
  return v
}

function data(v: any): void {
  fields(v, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
  handle(v.self, true)
  check(v.nativeByteLength === 376 && v.goalType === 31, 'initialized death31 DATA required')
  const animation = v.knownWords?.[30]
  check(
    animation === 7 || animation === 17 || animation === 18 || animation === 19,
    'captured PC death animation required',
  )
  // Only44D3B0's written DWORDs plus435080's operand. Unknown stack words stay
  // absent. This constructor supplies an expected value; its badge is not saved.
  const expected = patchOriginalDeathGoalAnimation(initializeOriginalActorGoalData(v.self, 31), animation)
  fields(v.knownWords, Object.keys(expected.knownWords))
  check(
    Object.keys(expected.knownWords).every(k => v.knownWords[k] === expected.knownWords[Number(k)]),
    'death constructor DATA changed',
  )
}
function notifications(v: any, d: OriginalInitializedActorGoalData): void {
  check(Array.isArray(v) && v.length === 5, 'five historical death notifications required')
  for (let i = 0; i < 5; i++) {
    const n = v[i]
    fields(n, ['currentHandle', 'knownBytes'])
    handle(n.currentHandle)
    const expected = { low: d.knownWords[2 + i * 2]!, high: d.knownWords[3 + i * 2]! }
    check(sameHandle(n.currentHandle, expected), 'death notification operand differs')
    const nullHandle = expected.low === 0 && expected.high === 0,
      offsets = nullHandle
        ? [0, 1, ...Array.from({ length: 12 }, (_, j) => 24 + j)]
        : Array.from({ length: 36 }, (_, j) => j)
    fields(n.knownBytes, offsets.map(String))
    for (const at of offsets) {
      integer(n.knownBytes[at], 0, 255)
      if (nullHandle) check(n.knownBytes[at] === 0, 'null notification writes differ')
    }
  }
}
export function readOriginalPcDeathCheckpoint(input: unknown): OriginalPcDeathCheckpoint {
  const v = clone(input)
  fields(v, [
    'version',
    'profile',
    'actorId',
    'playerId',
    'clockMs',
    'healthDamage',
    'healthSequence',
    'lowFatigue',
    'healthDamageAtDeath',
    'maxHitPointsAtDeath',
    'maxHitPoints',
    'result',
    'currentAid',
    'aidRevision',
    'aidBound',
    'corpseApplied',
    'fallOrigin',
    'goal',
  ])
  check(v.version === 3 && v.profile === 'original-source-pc-death-checkpoint-v3', 'unsupported version/profile')
  text(v.actorId)
  text(v.playerId)
  integer(v.clockMs)
  integer(v.healthDamage, 1, 0x7fffffff)
  integer(v.healthSequence, 1)
  u32(v.currentAid)
  integer(v.aidRevision)
  integer(v.healthDamageAtDeath, 1, 0x7fffffff)
  integer(v.maxHitPointsAtDeath, 1, 0x7fffffff)
  integer(v.maxHitPoints, 1, 0x7fffffff)
  check(
    v.healthDamageAtDeath >= v.maxHitPointsAtDeath &&
      v.healthDamage === ((v.healthDamageAtDeath + v.maxHitPoints - v.maxHitPointsAtDeath) | 0),
    'current HP requires its exact causal maximum delta',
  )
  check(
    typeof v.aidBound === 'boolean' && typeof v.corpseApplied === 'boolean' && typeof v.lowFatigue === 'boolean',
    'death body booleans required',
  )
  deathResult(v.result)
  if (v.fallOrigin !== null) {
    fields(v.fallOrigin, ['cell', 'aid'])
    const c = v.fallOrigin.cell
    fields(c, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    integer(c.slot, 0, 215)
    integer(c.generation, 1)
    integer(c.allocationSerial)
    check(c.lane === 'knockdown' && c.subject === v.actorId, 'fallen death origin requires the same actor knockdown')
    u32(v.fallOrigin.aid)
    check(
      (v.fallOrigin.aid & ~0x7ffc0) >>> 0 === 0x28000000 && ((v.fallOrigin.aid >>> 6) & 31) === 7 && v.aidBound,
      'fallen death origin requires its actual inherited FallDown body',
    )
  }
  if (v.result.outcome === 'vetoed')
    check(
      v.goal === null && !v.aidBound && !v.corpseApplied && v.fallOrigin === null,
      'Dying veto cannot retain death animation or corpse flags',
    )
  else {
    check(v.healthDamageAtDeath === 32000, 'default death requires its absolute32000 HP tail')
    check(v.goal !== null, 'default death requires its registered goal31')
    if (v.result.decay !== null)
      check(v.result.decay.dueMs - DAY_MS <= v.clockMs, 'death timer cannot originate after the snapshot')
  }
  const animation = (v.currentAid >>> 6) & 31,
    frame = (v.currentAid >>> 14) & 31
  const vetoedReady =
    v.result.outcome === 'vetoed' && (animation === 7 || animation === 8 || (animation === 0 && frame === 0))
  check(
    (v.currentAid & ~(0x7ffc0 | (vetoedReady ? 1 : 0))) >>> 0 === 0x28000000,
    'default death requires an unarmed body; only a vetoed ready body may retain weapon1',
  )
  // A veto can leave the independent knockdown owner intact. The complete
  // Native checkpoint must join that unbound FallDown/GetUp to its genuine payload.
  if (!v.aidBound)
    check(
      (animation === 0 && frame === 0) || (v.result.outcome === 'vetoed' && (animation === 7 || animation === 8)),
      'unbound death must retain the standing or vetoed knockdown body',
    )
  else
    check(
      animation === 7 || animation === 17 || animation === 18 || animation === 19,
      'bound death body requires death ART',
    )
  if (v.goal !== null) {
    const g = v.goal
    fields(g, ['cell', 'state', 'initialData', 'initialDueNative', 'notifications'])
    data(g.initialData)
    integer(g.initialDueNative, 5)
    const s = g.state
    fields(s, [
      'profile',
      'actorId',
      'active',
      'flags',
      'currentState',
      'data',
      'frameAid',
      'frameIntervalMs',
      'dueNative',
      'process',
    ])
    data(s.data)
    check(
      s.actorId === v.actorId &&
        sameHandle(s.data.self, g.initialData.self) &&
        Object.keys(g.initialData.knownWords).every(k => s.data.knownWords[k] === g.initialData.knownWords[k]),
      'death payload identity/initial DATA differs',
    )
    if (s.process !== null)
      fields(s.process, [
        'phase',
        'origin',
        'callbacks',
        'animationNative',
        'eventNative',
        'scheduleBase',
        'control',
        'delay',
        'yielding',
        'reverseChecked',
      ])
    readOriginalDeathGoalState(s)
    notifications(g.notifications, g.initialData)
    const ended = !s.active && s.process === null
    check((g.cell === null) === ended, 'only an ended death may omit its common allocation')
    if (g.cell !== null) {
      const c = g.cell
      fields(c, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
      integer(c.slot, 0, 215)
      integer(c.generation, 1)
      integer(c.allocationSerial)
      check(c.lane === 'death' && c.subject === v.actorId, 'death common lane/subject differs')
    }
    check(!ended || v.corpseApplied, 'completed PC animation requires its corpse flags')
    check(
      v.aidBound === (s.frameAid !== 0xffffffff || v.fallOrigin !== null),
      'death word provenance differs from selected or inherited frame ART',
    )
    if (s.frameAid !== 0xffffffff)
      check(
        ((s.frameAid >>> 14) & 31) === 0 && (v.currentAid & ~0x7c000) >>> 0 === s.frameAid,
        'current death word differs from selected frame ART',
      )
    else if (v.fallOrigin !== null)
      check(
        animation === 7 && (v.currentAid & ~0x7c000) >>> 0 === (v.fallOrigin.aid & ~0x7c000) >>> 0,
        'inherited body differs from the actual FallDown origin',
      )
    if (v.fallOrigin !== null && g.cell !== null)
      check(
        v.fallOrigin.cell.allocationSerial < g.cell.allocationSerial,
        'fallen origin must precede the new death allocation',
      )
    check(!v.corpseApplied || v.aidBound, 'corpse flags require the selected death body')
  }
  return v
}

/** Consistency only. The caller supplies a genuine committed/prepared Script
 * queue and Calendar. The result cannot authorize a timer dispatch or restore. */
export function validateOriginalPcDeathDecayQueue(
  result: AuthoritySourcePcDeathResult | null,
  playerId: string,
  events: readonly Readonly<{ dueMs: number; event: Readonly<ScriptCorpseDecayEvent> }>[],
  calendarAtElapsed: (clockMs: number) => Readonly<{ seconds: number; second: number }>,
  consumed = false,
): void {
  text(playerId)
  const saved = result === null ? null : readOriginalPcDeathResult(result)
  if (saved === null || saved.decay === null) {
    check(!consumed && events.length === 0, 'PC corpse timer requires its actual completed decay request')
    return
  }
  const decay = saved.decay
  if (consumed) {
    check(events.length === 0, 'consumed PC corpse timer cannot remain queued')
    const at = calendarAtElapsed(decay.dueMs - DAY_MS)
    check(
      at.seconds === decay.scheduledAtSeconds && at.second === saved.second,
      'consumed PC corpse request Calendar differs',
    )
    return
  }
  check(events.length === 1, 'PC corpse timer must match its actual completed death kernel')
  const row = events[0]!
  check(
    row.event.kind === 'original-corpse-decay' &&
      row.event.nativeType === 24 &&
      row.event.holderId === playerId &&
      row.dueMs === decay.dueMs &&
      row.event.scheduledAtSeconds === decay.scheduledAtSeconds,
    'PC corpse timer must match its actual completed death kernel',
  )
  const at = calendarAtElapsed(decay.dueMs - DAY_MS)
  check(
    at.seconds === decay.scheduledAtSeconds && at.second === saved.second,
    'PC corpse timer Calendar/death second differs',
  )
}
