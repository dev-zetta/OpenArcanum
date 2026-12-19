// SPDX-License-Identifier: GPL-3.0-or-later
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'

export interface OriginalNpcPlanningBudgetState {
  readonly window: number
  readonly initialized: boolean
  readonly count: number
  readonly elapsed: number
}
export interface OriginalNpcPlanningBudgetImage {
  readonly ageMs: number | null
  readonly count: number
  readonly elapsed: number
}
declare const workBrand: unique symbol, readingBrand: unique symbol, checkpointBrand: unique symbol
export interface AuthorityNpcPlanningBudgetWork {
  readonly [workBrand]: true
}
export interface AuthorityNpcPlanningBudgetReading {
  readonly value: OriginalNpcPlanningBudgetState
  readonly [readingBrand]: true
}
export interface AuthorityNpcPlanningBudgetCheckpoint {
  readonly [checkpointBrand]: true
}
export interface PreparedAuthorityNpcPlanningBudget extends PreparedScriptParticipant {
  readonly before: OriginalNpcPlanningBudgetState
  readonly after: OriginalNpcPlanningBudgetState
  preflightApply(): void
  preflightRollback(): void
  discard(): void
  publish(): void
}
export interface PreparedAuthorityNpcPlanningBudgetRestore extends PreparedAuthorityNpcPlanningBudget {
  readonly image: OriginalNpcPlanningBudgetImage
  readonly beforeImage: OriginalNpcPlanningBudgetImage
}
type Phase = 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
interface Work {
  readonly token: AuthorityNpcPlanningBudgetWork
  readonly draft: WeakRef<ScriptTransactionDraft> | null
  readonly before: OriginalNpcPlanningBudgetState
  after: OriginalNpcPlanningBudgetState
  version: number
  open: number
  searchEpoch: number
  phase: Phase
}
const freeze = Object.freeze,
  own = Object.getOwnPropertyDescriptor,
  now = performance.now.bind(performance),
  assertDraft = ScriptEngine.prototype.assertDraft
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original NPC planning budget: ' + detail)
}
function fields(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own DATA record required',
  )
  const names = Reflect.ownKeys(value)
  check(names.length === keys.length, 'exact DATA fields required')
  const result: Record<string, unknown> = { __proto__: null } as any
  for (const key of keys) {
    const d = own(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own DATA field required')
    result[key] = d.value
  }
  return result
}
const integer = (v: unknown, min: number, max: number) => {
  check(Number.isInteger(v) && (v as number) >= min && (v as number) <= max, 'bounded integer required')
  return v as number
}
const signed = (v: unknown) => integer(v, -0x80000000, 0x7fffffff),
  dword = (v: unknown) => integer(v, 0, 0xffffffff),
  clock = () => Math.floor(now()) >>> 0
export function readOriginalNpcPlanningBudgetState(input: unknown): OriginalNpcPlanningBudgetState {
  const v = fields(input, ['window', 'initialized', 'count', 'elapsed'])
  check(typeof v.initialized === 'boolean', 'explicit initialized bit required')
  const result = {
    window: dword(v.window),
    initialized: v.initialized,
    count: signed(v.count),
    elapsed: signed(v.elapsed),
  }
  check(result.initialized || (result.count === 0 && result.elapsed === 0), 'uninitialized Run search history differs')
  return freeze(result)
}
export function captureOriginalNpcPlanningBudget(
  input: OriginalNpcPlanningBudgetState,
  at: number,
): OriginalNpcPlanningBudgetImage {
  const s = readOriginalNpcPlanningBudgetState(input)
  dword(at)
  return freeze({ ageMs: s.initialized ? (at - s.window) | 0 : null, count: s.count, elapsed: s.elapsed })
}
export function restoreOriginalNpcPlanningBudget(input: unknown, at: number): OriginalNpcPlanningBudgetState {
  const v = fields(input, ['ageMs', 'count', 'elapsed']),
    age = v.ageMs === null ? null : signed(v.ageMs),
    count = signed(v.count),
    elapsed = signed(v.elapsed)
  dword(at)
  check(age !== null || (count === 0 && elapsed === 0), 'uninitialized saved Run search history differs')
  return freeze({ window: age === null ? 0 : (at - age) >>> 0, initialized: age !== null, count, elapsed })
}
/** Native0041F9F0: signed >999 reset; strict > checks permit the11th search. */
export function beginOriginalNpcPlanningBudget(
  input: OriginalNpcPlanningBudgetState,
  at: number,
): Readonly<{ value: OriginalNpcPlanningBudgetState; admitted: boolean }> {
  let s = readOriginalNpcPlanningBudgetState(input)
  dword(at)
  if (!s.initialized || ((at - s.window) | 0) > 999) s = freeze({ window: at, initialized: true, count: 0, elapsed: 0 })
  if (s.count > 10 || s.elapsed > 250) return freeze({ value: s, admitted: false })
  return freeze({ value: freeze({ ...s, count: (s.count + 1) | 0 }), admitted: true })
}
/** Add to the CURRENT global accumulator, including charges of nested searches. */
export function finishOriginalNpcPlanningBudget(
  input: OriginalNpcPlanningBudgetState,
  start: number,
  at: number,
): OriginalNpcPlanningBudgetState {
  const s = readOriginalNpcPlanningBudgetState(input)
  dword(start)
  dword(at)
  return start === 0 ? s : freeze({ ...s, elapsed: (s.elapsed + ((at - start) | 0)) | 0 })
}

/** Owned by one genuine World. Numeric states carry no Source or movement grant.
 * World must seal this same-draft participant with its common physical receipt. */
export default class AuthorityOriginalNpcPlanningBudget {
  #state: OriginalNpcPlanningBudgetState = freeze({ window: 0, initialized: false, count: 0, elapsed: 0 })
  #pending: Work | null = null
  #closed = false
  readonly #works = new WeakMap<object, Work>()
  readonly #reads = new WeakMap<object, { work: Work; version: number }>()
  readonly #checkpoints = new WeakMap<object, { work: Work; value: OriginalNpcPlanningBudgetState; open: number }>()
  readonly #engine: ScriptEngine
  constructor(engine: ScriptEngine) {
    check(!types.isProxy(engine) && engine instanceof ScriptEngine, 'actual ScriptEngine required')
    this.#engine = engine
  }
  #record(token: AuthorityNpcPlanningBudgetWork): Work {
    const w = this.#works.get(token)
    check(!this.#closed && w && w === this.#pending && w.phase !== 'discarded', 'budget work expired')
    this.#prefix(w)
    return w
  }
  #prefix(w: Work): void {
    check(
      this.#pending === w && this.#state === (w.phase === 'applied' || w.phase === 'published' ? w.after : w.before),
      'installed budget prefix changed',
    )
  }
  #current(draft: ScriptTransactionDraft): Work {
    assertDraft.call(this.#engine, draft)
    const token = this.begin(draft),
      w = this.#record(token)
    check(w.phase === 'preparing' && w.draft?.deref() === draft, 'budget draft is sealed or foreign')
    return w
  }
  begin(draft: ScriptTransactionDraft): AuthorityNpcPlanningBudgetWork {
    check(!this.#closed, 'budget owner disposed')
    assertDraft.call(this.#engine, draft)
    if (this.#pending) {
      const w = this.#pending
      check(w.phase === 'preparing' && w.draft?.deref() === draft, 'another budget transaction is outstanding')
      return w.token
    }
    const token = freeze({}) as AuthorityNpcPlanningBudgetWork,
      w: Work = {
        token,
        draft: new WeakRef(draft),
        before: this.#state,
        after: this.#state,
        version: 0,
        open: 0,
        searchEpoch: 0,
        phase: 'preparing',
      }
    this.#pending = w
    this.#works.set(token, w)
    const weak = new WeakRef(this)
    const abandon = () => {
      const self = weak.deref()
      if (!self || w.phase === 'discarded') return
      check(w.phase !== 'applied' && w.phase !== 'published', 'undo/publish budget before abandonment')
      self.discard(token)
    }
    try {
      draft.enlist({
        rollbackBarrier: true,
        apply() {
          const self = weak.deref()
          check(
            self && self.#pending === w && (w.phase === 'sealed' || w.phase === 'applied'),
            'budget common finalizer omitted',
          )
          self.#prefix(w)
        },
        rollback: abandon,
        discard: () => {
          if (w.phase !== 'published') abandon()
        },
      })
    } catch (error) {
      this.discard(token)
      throw error
    }
    return token
  }
  view(token: AuthorityNpcPlanningBudgetWork): OriginalNpcPlanningBudgetState {
    return this.#record(token).after
  }
  capture(draft: ScriptTransactionDraft): AuthorityNpcPlanningBudgetReading {
    const w = this.#current(draft),
      r = freeze({ value: w.after }) as AuthorityNpcPlanningBudgetReading
    this.#reads.set(r, { work: w, version: w.version })
    return r
  }
  replace(draft: ScriptTransactionDraft, reading: AuthorityNpcPlanningBudgetReading, value: unknown): void {
    const w = this.#current(draft),
      r = this.#reads.get(reading)
    check(r && r.work === w && r.version === w.version, 'atomic budget reading is stale or foreign')
    const after = readOriginalNpcPlanningBudgetState(value)
    this.#reads.delete(reading)
    w.after = after
    w.version++
  }
  checkpoint(draft: ScriptTransactionDraft): AuthorityNpcPlanningBudgetCheckpoint {
    const w = this.#current(draft),
      token = freeze({}) as AuthorityNpcPlanningBudgetCheckpoint
    this.#checkpoints.set(token, { work: w, value: w.after, open: w.open })
    return token
  }
  /** Passive failure cleanup: the draft may already be poisoned. No provider or
   * ScriptEngine.assertDraft call is allowed before the Engine discards it. */
  releaseCheckpoint(token: AuthorityNpcPlanningBudgetCheckpoint): void {
    const r = this.#checkpoints.get(token)
    check(r && this.#pending === r.work && r.work.phase === 'preparing', 'budget operation checkpoint expired')
    this.#prefix(r.work)
    this.#checkpoints.delete(token)
  }
  rewind(token: AuthorityNpcPlanningBudgetCheckpoint): void {
    const r = this.#checkpoints.get(token)
    check(r && this.#pending === r.work && r.work.phase === 'preparing', 'budget operation checkpoint expired')
    this.#prefix(r.work)
    this.#checkpoints.delete(token)
    r.work.after = r.value
    r.work.open = r.open
    r.work.searchEpoch++
    r.work.version++
  }
  beginSearch(draft: ScriptTransactionDraft): Readonly<{ admitted: boolean; finish?: () => void }> {
    const w = this.#current(draft),
      result = beginOriginalNpcPlanningBudget(w.after, clock())
    w.after = result.value
    w.version++
    if (!result.admitted) return freeze({ admitted: false })
    const start = clock(),
      epoch = w.searchEpoch
    w.open++
    let complete = false
    return freeze({
      admitted: true,
      finish: () => {
        const actual = this.#current(draft)
        check(actual === w && !complete && w.searchEpoch === epoch, 'search clock receipt expired')
        complete = true
        w.after = finishOriginalNpcPlanningBudget(w.after, start, clock())
        w.version++
        w.open--
      },
    })
  }
  seal(draft: ScriptTransactionDraft): PreparedAuthorityNpcPlanningBudget {
    assertScriptFinalizingDraft(this.#engine, draft)
    const w = this.#pending
    check(
      w && w.draft?.deref() === draft && w.phase === 'preparing' && w.open === 0,
      'actual completed budget draft required',
    )
    this.#prefix(w)
    w.phase = 'sealed'
    return this.#receipt(w)
  }
  snapshot(): OriginalNpcPlanningBudgetImage {
    check(!this.#closed && !this.#pending, 'committed budget snapshot requires quiescent owner')
    return captureOriginalNpcPlanningBudget(this.#state, clock())
  }
  prepareRestore(input: unknown): PreparedAuthorityNpcPlanningBudgetRestore {
    check(!this.#closed && !this.#pending, 'finish budget work before restore')
    const at = clock(),
      after = restoreOriginalNpcPlanningBudget(input, at),
      image = captureOriginalNpcPlanningBudget(after, at),
      beforeImage = captureOriginalNpcPlanningBudget(this.#state, at)
    const token = freeze({}) as AuthorityNpcPlanningBudgetWork,
      w: Work = { token, draft: null, before: this.#state, after, version: 0, open: 0, searchEpoch: 0, phase: 'sealed' }
    this.#pending = w
    this.#works.set(token, w)
    return freeze({ ...this.#receipt(w), image, beforeImage })
  }
  #receipt(w: Work): PreparedAuthorityNpcPlanningBudget {
    const review = () => {
      check(!this.#closed && this.#pending === w && w.phase !== 'discarded', 'budget receipt expired')
      this.#prefix(w)
    }
    return freeze({
      before: w.before,
      after: w.after,
      rollbackBarrier: true,
      preflightApply: () => {
        review()
        check(w.phase === 'sealed', 'budget apply replay')
      },
      apply: () => {
        review()
        check(w.phase === 'sealed', 'budget apply replay')
        this.#state = w.after
        w.phase = 'applied'
      },
      preflightRollback: () => {
        review()
        check(w.phase === 'sealed' || w.phase === 'applied', 'budget undo replay')
      },
      rollback: () => {
        review()
        check(w.phase === 'sealed' || w.phase === 'applied', 'budget undo replay')
        this.#state = w.before
        w.phase = 'undone'
      },
      publish: () => {
        review()
        check(w.phase === 'applied', 'budget publication before apply')
        w.phase = 'published'
      },
      discard: () => this.discard(w.token),
    })
  }
  discard(token: AuthorityNpcPlanningBudgetWork): void {
    const w = this.#works.get(token)
    if (w?.phase === 'discarded') return
    check(w && w === this.#pending, 'budget discard expired')
    this.#prefix(w)
    check(w.phase !== 'applied', 'undo/publish budget before release')
    w.phase = 'discarded'
    this.#pending = null
  }
  dispose(): void {
    check(!this.#pending, 'finish budget transaction before disposal')
    this.#closed = true
  }
}
