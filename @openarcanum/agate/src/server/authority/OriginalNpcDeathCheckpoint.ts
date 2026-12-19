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
import type { AuthorityNativeNpcDeathResult } from './AuthorityNativeNpcDamage'
import type { ScriptCombatFocusEvent, ScriptCorpseDecayEvent } from '../../shared/scripting/ScriptApi'

/** Detached persistence DATA only. Restore must acquire its actual Resource,
 * Source actor, common goal, Reference and physical flag owners together. */
export interface OriginalNpcDeathCheckpoint {
  readonly version: 2
  readonly profile: 'original-source-npc-death-checkpoint-v2'
  readonly actorId: string
  readonly killerId: string | null
  readonly contentIdentity: string
  readonly sourceAid: number
  readonly prototypeId: number
  readonly currentAid: number
  readonly clockMs: number
  readonly healthDamage: number
  readonly healthSequence: number
  readonly healthDamageAtDeath: number
  readonly maxHitPointsAtDeath: number
  readonly maxHitPoints: number
  readonly result: AuthorityNativeNpcDeathResult
  readonly corpseApplied: boolean
  readonly focusRequests: readonly Readonly<{ scheduledAtSeconds: number; dueMs: number }>[]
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
  has = Object.hasOwn,
  freeze = Object.freeze,
  DAY = 86400000,
  FOCUS = 600000,
  mutable = (31 << 6) | (7 << 11) | (31 << 14) | 15
function fail(s: string): never {
  throw Object.assign(new Error('Original NPC death checkpoint: ' + s), {
    code: 'INVALID_ORIGINAL_NPC_DEATH_CHECKPOINT',
  })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
function integer(v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded integer required')
  return v
}
function text(v: unknown): asserts v is string {
  check(
    typeof v === 'string' && v.length > 0 && v.length <= 2048 && !/[\x00-\x1f\x7f]/.test(v),
    'bounded identity required',
  )
}
function fields(v: any, names: readonly string[]): void {
  check(
    v && typeof v === 'object' && !Array.isArray(v) && keys(v).length === names.length && names.every(k => has(v, k)),
    'exact fields required: ' + names.join(','),
  )
}
function clone(v: unknown, budget = { nodes: 2048, chars: 12288 }, depth = 0): any {
  check(--budget.nodes >= 0 && depth <= 12, 'death DATA exceeds bounds')
  if (v === null || typeof v === 'boolean') return v
  if (typeof v === 'number') {
    check(Number.isFinite(v), 'finite number required')
    return v
  }
  if (typeof v === 'string') {
    budget.chars -= v.length
    check(v.length <= 2048 && budget.chars >= 0, 'bounded text required')
    return v
  }
  check(v && typeof v === 'object' && !types.isProxy(v), 'own DATA required')
  if (Array.isArray(v)) {
    check(
      proto(v) === Array.prototype && v.length <= 36 && keys(v).length === v.length + 1,
      'bounded dense array required',
    )
    const out = []
    for (let i = 0; i < v.length; i++) {
      const d = own(v, String(i))
      check(d && has(d, 'value') && d.enumerable, 'array own DATA required')
      out.push(clone(d.value, budget, depth + 1))
    }
    return freeze(out)
  }
  check(proto(v) === Object.prototype || proto(v) === null, 'ordinary DATA record required')
  const out = Object.create(null)
  for (const k of keys(v)) {
    check(typeof k === 'string' && k.length <= 64, 'bounded field required')
    const d = own(v, k)
    check(d && has(d, 'value') && d.enumerable, 'enumerable own DATA required')
    out[k] = clone(d.value, budget, depth + 1)
  }
  return freeze(out)
}
function handle(v: any, nonnull = false): void {
  fields(v, ['low', 'high'])
  integer(v.low, 0, 0xffffffff)
  integer(v.high, 0, 0xffffffff)
  check(!nonnull || v.low !== 0 || v.high !== 0, 'nonnull self required')
}
const sameHandle = (a: Readonly<{ low: number; high: number }>, b: Readonly<{ low: number; high: number }>) =>
  a.low === b.low && a.high === b.high
function request(v: any, delay: number): void {
  fields(v, ['scheduledAtSeconds', 'dueMs'])
  integer(v.scheduledAtSeconds, -0x80000000, 0x7fffffff)
  integer(v.dueMs, delay)
}
function data(v: any): void {
  fields(v, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
  handle(v.self, true)
  check(v.nativeByteLength === 376 && v.goalType === 31, 'initialized goal31 DATA required')
  const animation = v.knownWords?.[30]
  check([7, 17, 18, 19].includes(animation), 'captured death animation required')
  const expected = patchOriginalDeathGoalAnimation(initializeOriginalActorGoalData(v.self, 31), animation)
  fields(v.knownWords, Object.keys(expected.knownWords))
  check(
    Object.keys(expected.knownWords).every(k => v.knownWords[k] === expected.knownWords[Number(k)]),
    'death constructor DATA differs',
  )
}
function notifications(v: any, d: OriginalInitializedActorGoalData): void {
  check(Array.isArray(v) && v.length === 5, 'five historical notifications required')
  for (let i = 0; i < 5; i++) {
    const n = v[i]
    fields(n, ['currentHandle', 'knownBytes'])
    handle(n.currentHandle)
    const h = { low: d.knownWords[2 + i * 2]!, high: d.knownWords[3 + i * 2]! }
    check(sameHandle(n.currentHandle, h), 'notification operand differs')
    const empty = h.low === 0 && h.high === 0,
      offsets = empty
        ? [0, 1, ...Array.from({ length: 12 }, (_, j) => 24 + j)]
        : Array.from({ length: 36 }, (_, j) => j)
    fields(n.knownBytes, offsets.map(String))
    for (const at of offsets) {
      integer(n.knownBytes[at], 0, 255)
      if (empty) check(n.knownBytes[at] === 0, 'null notification differs')
    }
  }
}
export function readOriginalNpcDeathCheckpoint(input: unknown): OriginalNpcDeathCheckpoint {
  const v = clone(input)
  fields(v, [
    'version',
    'profile',
    'actorId',
    'killerId',
    'contentIdentity',
    'sourceAid',
    'prototypeId',
    'currentAid',
    'clockMs',
    'healthDamage',
    'healthSequence',
    'healthDamageAtDeath',
    'maxHitPointsAtDeath',
    'maxHitPoints',
    'result',
    'corpseApplied',
    'focusRequests',
    'goal',
  ])
  check(v.version === 2 && v.profile === 'original-source-npc-death-checkpoint-v2', 'unsupported version/profile')
  text(v.actorId)
  if (v.killerId !== null) text(v.killerId)
  check(typeof v.contentIdentity === 'string' && /^[a-f0-9]{64}$/.test(v.contentIdentity), 'content hash required')
  integer(v.sourceAid, 0, 0xffffffff)
  integer(v.prototypeId, 1, 0x7fffffff)
  integer(v.currentAid, 0, 0xffffffff)
  check(
    [2, 13].includes(v.sourceAid >>> 28) &&
      (v.sourceAid & (15 | (31 << 6) | (31 << 14))) === 0 &&
      (v.currentAid & ~mutable) >>> 0 === (v.sourceAid & ~mutable) >>> 0,
    'actual Source body identity required',
  )
  integer(v.clockMs)
  integer(v.healthDamage, 1, 0x7fffffff)
  integer(v.healthSequence, 1)
  check(typeof v.corpseApplied === 'boolean', 'explicit corpse flag required')
  integer(v.healthDamageAtDeath, 1, 0x7fffffff)
  integer(v.maxHitPointsAtDeath, 1, 0x7fffffff)
  integer(v.maxHitPoints, 1, 0x7fffffff)
  check(
    v.healthDamageAtDeath >= v.maxHitPointsAtDeath &&
      v.healthDamage === ((v.healthDamageAtDeath + v.maxHitPoints - v.maxHitPointsAtDeath) | 0),
    'current HP requires its exact causal maximum delta',
  )
  const result = v.result
  fields(result, ['outcome', 'second', 'decay', 'focus'])
  check(['vetoed', 'completed'].includes(result.outcome), 'known death outcome required')
  check(Array.isArray(v.focusRequests) && v.focusRequests.length <= 1, 'bounded current focus requests required')
  for (const r of v.focusRequests) {
    request(r, FOCUS)
    check(r.dueMs - FOCUS <= v.clockMs, 'focus request originates after snapshot')
  }
  if (result.outcome === 'vetoed')
    check(
      result.second === null &&
        result.decay === null &&
        result.focus === null &&
        v.goal === null &&
        !v.corpseApplied &&
        v.focusRequests.length === 0,
      'Dying veto cannot retain default effects',
    )
  else {
    integer(result.second, 0, 59)
    check(
      v.healthDamageAtDeath === 32000 && v.goal !== null,
      'default death requires its HP tail and registered goal31',
    )
    if (result.decay !== null) {
      request(result.decay, DAY)
      check(result.decay.dueMs - DAY <= v.clockMs, 'corpse request originates after snapshot')
    }
    if (result.focus !== null) {
      fields(result.focus, ['scheduledAtSeconds', 'dueMs', 'killerId'])
      request({ scheduledAtSeconds: result.focus.scheduledAtSeconds, dueMs: result.focus.dueMs }, FOCUS)
      check(
        result.focus.killerId === v.killerId && result.focus.dueMs - FOCUS <= v.clockMs,
        'initial focus provenance differs',
      )
    } else check(v.focusRequests.length === 0, 'current focus requires the initial request')
    if (result.focus && result.decay)
      check(
        result.focus.dueMs - FOCUS === result.decay.dueMs - DAY &&
          result.focus.scheduledAtSeconds === result.decay.scheduledAtSeconds,
        'initial death timer origins differ',
      )
    if (result.focus && v.clockMs < result.focus.dueMs)
      check(
        v.focusRequests.length === 1 &&
          v.focusRequests[0].dueMs === result.focus.dueMs &&
          v.focusRequests[0].scheduledAtSeconds === result.focus.scheduledAtSeconds,
        'unfired initial focus request must remain queued',
      )
  }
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
      'death payload identity differs',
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
      check(c.lane === 'death' && c.subject === v.actorId, 'death common identity differs')
    }
    check(!ended || v.corpseApplied, 'completed animation requires corpse flags')
    if (s.frameAid !== 0xffffffff)
      check(
        ((s.frameAid >>> 14) & 31) === 0 &&
          (v.currentAid & ~0x7c000) >>> 0 === s.frameAid &&
          (v.currentAid & 15) === 0 &&
          [7, 17, 18, 19].includes((v.currentAid >>> 6) & 31),
        'selected death body differs',
      )
    else check(!v.corpseApplied, 'corpse requires its selected death body')
  }
  return v
}

/** Queue consistency only; it cannot authorize dispatch or create death owners. */
export function validateOriginalNpcDeathQueues(
  saved: OriginalNpcDeathCheckpoint | null,
  corpse: readonly Readonly<{ dueMs: number; event: Readonly<ScriptCorpseDecayEvent> }>[],
  focus: readonly Readonly<{ dueMs: number; event: Readonly<ScriptCombatFocusEvent> }>[],
  calendarAtElapsed: (clockMs: number) => Readonly<{ seconds: number; second: number }>,
  consumed = false,
): void {
  if (!saved) {
    check(!consumed && corpse.length === 0 && focus.length === 0, 'NPC queues require their actual death image')
    return
  }
  const v = readOriginalNpcDeathCheckpoint(saved),
    d = v.result.decay
  if (consumed)
    check(
      d &&
        v.result.outcome === 'completed' &&
        v.clockMs >= d.dueMs &&
        v.corpseApplied &&
        v.goal &&
        !v.goal.state.active &&
        !v.goal.state.process,
      'consumed NPC corpse requires its ended due death',
    )
  if (v.result.focus) {
    const f = v.result.focus,
      at = calendarAtElapsed(f.dueMs - FOCUS)
    check(
      at.seconds === f.scheduledAtSeconds && at.second === v.result.second,
      'initial focus Calendar/death second differs',
    )
  }
  check(corpse.length === (d && !consumed ? 1 : 0), 'corpse timer census differs')
  if (d) {
    const at = calendarAtElapsed(d.dueMs - DAY)
    check(at.seconds === d.scheduledAtSeconds && at.second === v.result.second, 'corpse Calendar differs')
    if (!consumed) {
      const r = corpse[0]!
      check(
        r.dueMs === d.dueMs &&
          r.event.kind === 'original-corpse-decay' &&
          r.event.nativeType === 24 &&
          r.event.holderId === v.actorId &&
          r.event.scheduledAtSeconds === d.scheduledAtSeconds,
        'corpse timer/Calendar differs',
      )
    }
  }
  check(focus.length === v.focusRequests.length, 'focus timer census differs')
  for (let i = 0; i < focus.length; i++) {
    const r = focus[i]!,
      d = v.focusRequests[i]!,
      at = calendarAtElapsed(d.dueMs - FOCUS)
    check(
      r.dueMs === d.dueMs &&
        r.event.kind === 'original-combat-focus' &&
        r.event.nativeType === 26 &&
        r.event.holderId === v.actorId &&
        r.event.scheduledAtSeconds === d.scheduledAtSeconds &&
        at.seconds === d.scheduledAtSeconds,
      'focus timer/Calendar differs',
    )
  }
}
