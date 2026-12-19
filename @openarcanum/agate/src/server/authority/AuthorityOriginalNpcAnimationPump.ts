// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import { readAuthorityOriginalNpcRunCasting } from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalSpellCasting from './AuthorityOriginalSpellCasting'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  advanceAuthorityOriginalSpellCastingClock,
} from './AuthorityOriginalSpellCasting'
import type { OriginalSpellGoalEmptyClock } from './OriginalSpellGoalEngine'
import type { OriginalAnimationClock } from './OriginalAnimationScheduler'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import {
  inspectAuthorityOriginalNpcRunQueue,
  requestAuthorityOriginalNpcRunQueue,
  stepAuthorityOriginalNpcRunQueue,
  type AuthorityOriginalNpcRunQueueOptions,
  readAuthorityOriginalNpcRunSharedBinding,
  readAuthorityOriginalNpcRunSharedClock,
  requestAuthorityOriginalNpcRunShared,
} from './AuthorityOriginalNpcRunQueue'
import type { OriginalQueuedRunState, OriginalRunNativePoint } from './OriginalQueuedRun'

/** Explicit owned Server policy, NOT an observation of original005DE6D0. */
export const ORIGINAL_NPC_ANIMATION_PUMP_POLICY =
  'source-empty-casting-clock2-v1:current-event-base:one-clock-draft:one-native-boundary-per-plain-draft:callback-budget-retained:host-operation-bound4096'
export const ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY =
  'source-shared-animation-v1:world-core-clock2:finite-run-lane:one-native-boundary-per-plain-draft:callback-budget-retained:host-operation-bound4096'
export interface AuthorityOriginalNpcAnimationPumpOptions {
  readonly world: AuthorityOriginalSpellWorld
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly queueOptions: AuthorityOriginalNpcRunQueueOptions
}
export interface OriginalNpcAnimationDispatch {
  readonly animationMs: number
  readonly scheduleBase: 'current' | 'previous-event'
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC animation pump: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_ANIMATION_PUMP',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const integer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const sameClock = (a: OriginalSpellGoalEmptyClock, b: OriginalSpellGoalEmptyClock) =>
  a.epoch === b.epoch && a.clockNative === b.clockNative && a.pumpRemainder === b.pumpRemainder
/** Numeric dispatch choice only. This never grants a World/Queue operation.
 * A continued native process keeps its original clock AND scheduling base. */
export function selectOriginalNpcAnimationDispatch(
  clockNative: number,
  paused: boolean,
  state: Readonly<OriginalQueuedRunState>,
): OriginalNpcAnimationDispatch | null {
  check(integer(clockNative) && typeof paused === 'boolean', 'accepted native clock and pause required')
  if (paused) return null
  const p = state.process
  if (p) {
    check(
      integer(p.animationMs) &&
        p.animationMs <= clockNative &&
        (p.scheduleBase === 'current' || p.scheduleBase === 'previous-event'),
      'retained native process clock/base invalid',
    )
    return Object.freeze({ animationMs: p.animationMs, scheduleBase: p.scheduleBase })
  }
  check(integer(state.dueAnimationMs) && typeof state.active === 'boolean', 'native slot deadline required')
  return state.active && state.dueAnimationMs <= clockNative
    ? Object.freeze({ animationMs: clockNative, scheduleBase: 'current' as const })
    : null
}
const assertDraft = ScriptEngine.prototype.assertDraft,
  prepareDraft = ScriptEngine.prototype.prepareDraft
interface ClockWork {
  readonly token: object
  readonly before: OriginalSpellGoalEmptyClock
  readonly expected: OriginalSpellGoalEmptyClock
  readonly paused: boolean
  phase: 'prepared' | 'applied' | 'undone'
}
/** In shared mode the actual World Core alone stages time and selects events;
 * this retained facade forwards requests and reads its genuine clock. Legacy
 * mode keeps the original empty-Casting pump. Neither grants Source writers. */
export default class AuthorityOriginalNpcAnimationPump {
  readonly policyIdentity: string
  #options: AuthorityOriginalNpcAnimationPumpOptions | null
  #casting: AuthorityOriginalSpellCasting | null = null
  #clock: OriginalSpellGoalEmptyClock | null = null
  #shared = false
  #paused = false
  #pending: ClockWork | null = null
  #busy = false
  #blocked: unknown = null
  constructor(input: AuthorityOriginalNpcAnimationPumpOptions) {
    check(
      input &&
        typeof input === 'object' &&
        !types.isProxy(input) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(input)) &&
        Reflect.ownKeys(input).length === 3,
      'exact genuine pump tuple required',
    )
    const row: Record<string, unknown> = {}
    for (const key of ['world', 'queue', 'queueOptions']) {
      const d = Object.getOwnPropertyDescriptor(input, key)
      check(d && Object.hasOwn(d, 'value'), 'pump tuple must be own DATA')
      row[key] = d.value
    }
    this.#options = Object.freeze(row) as unknown as AuthorityOriginalNpcAnimationPumpOptions
    const o = this.#options
    check(o.queueOptions.world === o.world, 'queue options belong to another World')
    const casting = readAuthorityOriginalNpcRunCasting(o.world, o.queue, o.queueOptions)
    this.#shared = readAuthorityOriginalNpcRunSharedBinding(o.queue, o.world)
    this.policyIdentity = this.#shared ? ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY : ORIGINAL_NPC_ANIMATION_PUMP_POLICY
    if (this.#shared)
      check(readAuthorityOriginalNpcRunSharedClock(o.queue, o.world), 'genuine common Run clock required')
    else {
      this.#casting = casting
      this.#clock = this.#read()
    }
  }
  #scope(): AuthorityOriginalNpcAnimationPumpOptions {
    check(this.#options && (this.#shared || this.#casting), 'pump disposed')
    if (this.#blocked) throw this.#blocked
    return this.#options
  }
  #read(): OriginalSpellGoalEmptyClock {
    check(!this.#shared, 'common Core owns the bound Run clock')
    const o = this.#scope(),
      casting = readAuthorityOriginalNpcRunCasting(o.world, o.queue, o.queueOptions)
    check(casting === this.#casting, 'retained Casting owner changed')
    return readAuthorityOriginalSpellCastingEmptyClock(casting)
  }
  #current(): OriginalSpellGoalEmptyClock {
    check(!this.#shared && this.#clock, 'legacy clock required')
    const value = this.#read()
    check(sameClock(value, this.#clock), 'animation clock changed outside the accepted pump')
    return value
  }
  /** Called exactly once INSIDE the real Script time draft. Scheduled SCRs
   * precede advanceWorld today; their requests therefore use the previous
   * accepted animation clock, not the already advanced Script clock. */
  stageClock(elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft): void {
    const o = this.#scope()
    check(!this.#shared, 'common World stages the bound Run clock before scheduled SCR')
    assertDraft.call(o.queueOptions.scripts.engine, draft)
    check(
      !this.#busy && !this.#pending && integer(elapsedMs) && typeof paused === 'boolean',
      'one bounded animation acceptance per actual time draft',
    )
    this.#busy = true
    try {
      draft.guard(() => {
        const before = this.#current(),
          elapsed = elapsedMs + before.pumpRemainder
        check(integer(elapsed), 'animation elapsed capacity exceeded')
        const expected = Object.freeze({
          epoch: before.epoch,
          clockNative: before.clockNative + (elapsed > 4 && !paused ? Math.min(elapsed, 250) * 8 : 0),
          pumpRemainder: elapsed > 4 ? 0 : elapsed,
        })
        check(integer(expected.clockNative), 'animation clock exhausted')
        const result = advanceAuthorityOriginalSpellCastingClock(this.#casting!, elapsedMs, paused, draft)
        check(
          result.trace.length === 0 && result.completed.length === 0,
          'mixed Casting events are outside this Source pump profile',
        )
        const work: ClockWork = { token: Object.freeze({}), before, expected, paused, phase: 'prepared' }
        this.#pending = work
        try {
          draft.enlist(AuthorityOriginalNpcAnimationPump.#clockReceipt(new WeakRef(this), work.token))
        } catch (error) {
          this.#pending = null
          throw error
        }
      })
    } finally {
      this.#busy = false
    }
  }
  static #clockReceipt(owner: WeakRef<AuthorityOriginalNpcAnimationPump>, token: object) {
    let terminal = false
    const step = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (terminal) {
        check(op === 'discard', 'animation acceptance receipt is terminal')
        return
      }
      const live = owner.deref()
      if (!live) {
        check(op === 'discard', 'animation acceptance owner expired')
        terminal = true
        return
      }
      try {
        live.#phase(token, op)
      } finally {
        if (op === 'publish') terminal = true
      }
      if (op === 'discard') terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #phase(
    token: object,
    op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const o = this.#scope(),
      work = this.#pending
    check(work && work.token === token && !this.#busy, 'actual animation acceptance receipt required')
    // Passive tuple proof only. Casting may itself still be sealed/applied.
    check(
      readAuthorityOriginalNpcRunCasting(o.world, o.queue, o.queueOptions) === this.#casting,
      'retained animation tuple changed',
    )
    if (op === 'preflightApply' || op === 'apply') {
      check(work.phase === 'prepared', 'animation acceptance apply replay')
      if (op === 'apply') work.phase = 'applied'
      return
    }
    if (op === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'animation acceptance undo replay')
      return
    }
    if (op === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'animation acceptance undo replay')
      work.phase = 'undone'
      return
    }
    if (op === 'discard') {
      check(work.phase !== 'applied', 'undo or publish animation acceptance before release')
      this.#pending = null
      return
    }
    check(work.phase === 'applied', 'animation acceptance must be applied before publication')
    try {
      // Casting enlists/publishes BEFORE this observer; its real empty clock
      // is quiescent now. Expected arithmetic authenticates, never supplies it.
      const actual = this.#read()
      check(sameClock(actual, work.expected), 'genuine Casting accepted clock differs')
      this.#clock = actual
      this.#paused = work.paused
    } catch (error) {
      this.#blocked = error
      throw error
    } finally {
      this.#pending = null
    }
  }
  request(target: OriginalRunNativePoint, opaque7: number, draft: ScriptTransactionDraft): boolean {
    const o = this.#scope()
    check(!this.#busy && !this.#pending, 'finish accepted clock before native request')
    if (this.#shared) return requestAuthorityOriginalNpcRunShared(o.queue, target, opaque7, draft)
    const clock = this.#current()
    return requestAuthorityOriginalNpcRunQueue(o.queue, target, opaque7, clock.clockNative, draft)
  }
  /** No Script/Calendar advance occurs here. Each boundary has a fresh real
   * draft and common Queue→Route→Motion/derived commit before the next one. */
  drainCurrent(): Readonly<{ operations: number; events: number }> {
    const o = this.#scope()
    check(!this.#shared, 'common World selects and drains bound Run events')
    check(!this.#busy && !this.#pending, 'finish clock acceptance before dispatch')
    this.#busy = true
    let operations = 0,
      events = 0
    try {
      const accepted = this.#current()
      if (this.#paused) return Object.freeze({ operations, events })
      for (;;) {
        this.#current()
        const slot = inspectAuthorityOriginalNpcRunQueue(o.queue).state,
          dispatch = selectOriginalNpcAnimationDispatch(accepted.clockNative, false, slot)
        if (!dispatch) break
        check(operations < 4096, 'owned operation ceiling exceeded; retain native100-callback budget and stop host')
        if (!slot.process) events++
        const tx = prepareDraft.call(
          o.queueOptions.scripts.engine,
          (draft: ScriptTransactionDraft) => {
            stepAuthorityOriginalNpcRunQueue(o.queue, dispatch.animationMs, dispatch.scheduleBase, draft)
          },
          { scriptId: 'engine:source-npc-animation', line: 0 },
        )
        try {
          tx.commit()
        } catch (error) {
          tx.rollback()
          throw error
        }
        tx.flushEffects()
        check(tx.publicationErrors.length === 0, 'native animation publication failed')
        operations++
        this.#current()
      }
      return Object.freeze({ operations, events })
    } catch (error) {
      this.#blocked = error
      throw error
    } finally {
      this.#busy = false
    }
  }
  /** Quiescent numeric observation only, not checkpoint/restore data. */
  readClock(): OriginalSpellGoalEmptyClock | OriginalAnimationClock {
    check(!this.#busy && !this.#pending, 'animation pump is outstanding')
    if (this.#shared) {
      const o = this.#scope(),
        value = readAuthorityOriginalNpcRunSharedClock(o.queue, o.world)
      check(value, 'genuine bound Run clock unavailable')
      return value
    }
    return this.#current()
  }
  #canDispose(): void {
    check(!this.#busy && !this.#pending, 'finish animation acceptance before disposal')
  }
  assertCanDispose(): void {
    this.#canDispose()
  }
  dispose(): void {
    this.#canDispose()
    this.#options = null
    this.#casting = null
    this.#clock = null
    this.#shared = false
    this.#blocked = null
  }
}

const npcPumpApply = Reflect.apply,
  npcPumpCanDispose = AuthorityOriginalNpcAnimationPump.prototype.assertCanDispose,
  npcPumpReadClock = AuthorityOriginalNpcAnimationPump.prototype.readClock
/** Metadata-only preflight; never reads a provider or advances an owner. */
export function assertAuthorityOriginalNpcAnimationPumpCanDispose(owner: AuthorityOriginalNpcAnimationPump): void {
  npcPumpApply(npcPumpCanDispose, owner, [])
}
/** Hoisted owner adapter avoids import-cycle prototype access. The captured
 * original still authenticates the private Pump and its live World/clock. */
export function readAuthorityOriginalNpcAnimationPumpClock(
  owner: AuthorityOriginalNpcAnimationPump,
): OriginalSpellGoalEmptyClock | OriginalAnimationClock {
  return npcPumpApply(npcPumpReadClock, owner, [])
}
