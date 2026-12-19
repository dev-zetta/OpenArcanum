// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Numeric MT-AI storage only. These detached rows are not Source, object,
 * Script, spell, inventory or execution permissions. */
export interface OriginalMtAiHandle {
  readonly low: number
  readonly high: number
}
export interface OriginalMtAiEntry {
  readonly spell: number
  readonly item: OriginalMtAiHandle
}
export interface OriginalMtAiRowInput {
  readonly object: OriginalMtAiHandle
  readonly leader: OriginalMtAiHandle
  readonly action: number
  readonly field14: number
  readonly field18: OriginalMtAiHandle
  readonly field20: number
  readonly field24: number
  readonly field28: OriginalMtAiHandle
  /** null means no allocation; [] is a genuine zero-length allocation. */
  readonly actions: readonly (readonly OriginalMtAiEntry[] | null)[]
}
export interface OriginalMtAiRow extends OriginalMtAiRowInput {
  readonly slot: number
}
export interface OriginalMtAiCacheView {
  readonly profile: 'original-mt-ai-cache-v1'
  readonly capacity: 40
  readonly activeCount: number
  readonly rows: readonly OriginalMtAiRow[]
}
export interface OriginalMtAiInvalidation {
  readonly scanned: 40
  readonly cleared: number
  readonly releasedLists: number
}
export interface PreparedOriginalMtAiCache {
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export interface OriginalMtAiCachePlan {
  /** First physically empty row, as a numeric planner operation only. */
  retain(input: OriginalMtAiRowInput): number | null
  actions(object: OriginalMtAiHandle, action: number): readonly OriginalMtAiEntry[]
  /** CCC00 scans all forty rows, including duplicate actor keys. */
  invalidate(object: OriginalMtAiHandle): OriginalMtAiInvalidation
  view(): OriginalMtAiCacheView
  seal(): PreparedOriginalMtAiCache
  discard(): void
}
const freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  keys = Reflect.ownKeys,
  prototype = Object.getPrototypeOf,
  isProxy = types.isProxy,
  create = Object.create,
  define = Object.defineProperty,
  isInteger = Number.isInteger
const CAPACITY = 40,
  ACTIONS = 10,
  ENTRY_CAPACITY = 4096
function fail(detail: string): never {
  throw Object.assign(new Error('Original MT-AI cache: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MT_AI_CACHE' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function append<T>(rows: T[], value: T): void {
  const d = create(null)
  d.value = value
  d.writable = true
  d.enumerable = true
  d.configurable = true
  define(rows, String(rows.length), d)
}
function data(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !isProxy(value) &&
      (prototype(value) === Object.prototype || prototype(value) === null),
    'plain own-DATA row required',
  )
  const all = keys(value)
  check(all.length === names.length, 'unexpected row field')
  const out = create(null) as Record<string, unknown>
  for (let i = 0; i < names.length; i++) {
    const name = names[i]!,
      d = descriptor(value, name)
    check(d && own(d, 'value'), 'own-DATA field required: ' + name)
    out[name] = d.value
  }
  return out
}
function integer(value: unknown, unsigned = false): number {
  check(
    typeof value === 'number' &&
      isInteger(value) &&
      value >= (unsigned ? 0 : -0x80000000) &&
      value <= (unsigned ? 0xffffffff : 0x7fffffff),
    '32-bit word required',
  )
  return value
}
function handle(value: unknown): OriginalMtAiHandle {
  const row = data(value, ['low', 'high'])
  return freeze({ low: integer(row.low, true), high: integer(row.high, true) })
}
function same(a: OriginalMtAiHandle, b: OriginalMtAiHandle): boolean {
  return a.low === b.low && a.high === b.high
}
function nonzero(h: OriginalMtAiHandle): boolean {
  return h.low !== 0 || h.high !== 0
}
function dense(value: unknown, length: number): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !isProxy(value) &&
      Array.isArray(value) &&
      prototype(value) === Array.prototype,
    'native dense Array required',
  )
  const d = descriptor(value, 'length')
  check(d && own(d, 'value') && d.value === length && keys(value).length === length + 1, 'dense Array shape required')
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = descriptor(value, String(i))
    check(d && own(d, 'value'), 'dense own-DATA element required')
    append(result, d.value)
  }
  return result
}
const NULL = freeze({ low: 0, high: 0 })
interface Allocation {
  readonly entries: readonly OriginalMtAiEntry[]
}
interface Row {
  readonly object: OriginalMtAiHandle
  readonly leader: OriginalMtAiHandle
  readonly action: number
  readonly field14: number
  readonly field18: OriginalMtAiHandle
  readonly field20: number
  readonly field24: number
  readonly field28: OriginalMtAiHandle
  readonly actions: readonly (Allocation | null)[]
}
interface State {
  readonly rows: readonly Row[]
  readonly activeCount: number
}
function empty(): Row {
  const actions: (Allocation | null)[] = []
  for (let i = 0; i < ACTIONS; i++) append(actions, null)
  return freeze({
    object: NULL,
    leader: NULL,
    action: 0,
    field14: 0,
    field18: NULL,
    field20: 0,
    field24: 0,
    field28: NULL,
    actions: freeze(actions),
  })
}
function read(input: OriginalMtAiRowInput): Row {
  const r = data(input, [
      'object',
      'leader',
      'action',
      'field14',
      'field18',
      'field20',
      'field24',
      'field28',
      'actions',
    ]),
    object = handle(r.object)
  check(nonzero(object), 'planner cannot retain a null actor')
  const raw = dense(r.actions, ACTIONS),
    actions: (Allocation | null)[] = []
  for (let i = 0; i < ACTIONS; i++) {
    const list = raw[i]
    if (list === null) {
      append(actions, null)
      continue
    }
    check(list && typeof list === 'object' && !isProxy(list) && Array.isArray(list), 'action list required')
    const d = descriptor(list, 'length')
    check(
      d && own(d, 'value') && isInteger(d.value) && d.value >= 0 && d.value <= ENTRY_CAPACITY,
      'bounded action list required',
    )
    const entries = dense(list, d.value),
      copy: OriginalMtAiEntry[] = []
    for (let j = 0; j < entries.length; j++) {
      const e = data(entries[j], ['spell', 'item'])
      append(copy, freeze({ spell: integer(e.spell), item: handle(e.item) }))
    }
    append(actions, freeze({ entries: freeze(copy) }))
  }
  return freeze({
    object,
    leader: handle(r.leader),
    action: integer(r.action),
    field14: integer(r.field14),
    field18: handle(r.field18),
    field20: integer(r.field20),
    field24: integer(r.field24),
    field28: handle(r.field28),
    actions: freeze(actions),
  })
}
function rowsCopy(input: readonly Row[]): Row[] {
  const out: Row[] = []
  for (let i = 0; i < input.length; i++) append(out, input[i]!)
  return out
}
function rowView(row: Row, slot: number): OriginalMtAiRow {
  const actions: (readonly OriginalMtAiEntry[] | null)[] = []
  for (let i = 0; i < ACTIONS; i++) {
    const allocation = row.actions[i]
    if (!allocation) {
      append(actions, null)
      continue
    }
    const list: OriginalMtAiEntry[] = []
    for (let j = 0; j < allocation.entries.length; j++) {
      const e = allocation.entries[j]!
      append(list, freeze({ spell: e.spell, item: freeze({ ...e.item }) }))
    }
    append(actions, freeze(list))
  }
  return freeze({
    slot,
    object: freeze({ ...row.object }),
    leader: freeze({ ...row.leader }),
    action: row.action,
    field14: row.field14,
    field18: freeze({ ...row.field18 }),
    field20: row.field20,
    field24: row.field24,
    field28: freeze({ ...row.field28 }),
    actions: freeze(actions),
  })
}

/** Actual finite forty-row owner. Fresh construction imports no native cache.
 * Retired action allocations stay private only until the enclosing transaction
 * publishes/discards, permitting honest undo of modern logical disposal. */
export default class OriginalMagicTechAiCache {
  #state: State
  #pending: object | null = null
  #closed = false
  constructor() {
    const rows: Row[] = []
    for (let i = 0; i < CAPACITY; i++) append(rows, empty())
    this.#state = freeze({ rows: freeze(rows), activeCount: 0 })
  }
  #open(): void {
    check(!this.#closed, 'cache disposed')
  }
  view(): OriginalMtAiCacheView {
    this.#open()
    const rows: OriginalMtAiRow[] = []
    for (let i = 0; i < CAPACITY; i++) append(rows, rowView(this.#state.rows[i]!, i))
    return freeze({
      profile: 'original-mt-ai-cache-v1',
      capacity: 40,
      activeCount: this.#state.activeCount,
      rows: freeze(rows),
    })
  }
  begin(): OriginalMtAiCachePlan {
    this.#open()
    check(!this.#pending, 'one cache plan at a time')
    const token = {}
    this.#pending = token
    let before: State | null = this.#state,
      after: State | null = before,
      phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded' = 'preparing'
    const current = () => {
      this.#open()
      check(this.#pending === token && phase === 'preparing' && this.#state === before, 'plan is no longer preparing')
      return after!
    }
    const finish = () => {
      this.#pending = null
      before = null
      after = null
    }
    return freeze({
      retain: (input: OriginalMtAiRowInput) => {
        const state = current(),
          row = read(input)
        let slot = -1
        for (let i = 0; i < CAPACITY; i++)
          if (!nonzero(state.rows[i]!.object)) {
            slot = i
            break
          }
        if (slot < 0) return null
        check(state.activeCount < 0x7fffffff, 'active count overflow')
        const rows = rowsCopy(state.rows)
        rows[slot] = row
        after = freeze({ rows: freeze(rows), activeCount: state.activeCount + 1 })
        return slot
      },
      actions: (input: OriginalMtAiHandle, kind: number) => {
        const state = current(),
          h = handle(input)
        check(isInteger(kind) && kind >= 0 && kind < ACTIONS, 'action kind outside ten pairs')
        const out: OriginalMtAiEntry[] = []
        for (let i = 0; i < CAPACITY; i++) {
          const row = state.rows[i]!
          if (!same(row.object, h)) continue
          const allocation = row.actions[kind]
          if (!allocation) continue
          for (let j = 0; j < allocation.entries.length; j++) {
            const e = allocation.entries[j]!
            append(out, freeze({ spell: e.spell, item: freeze({ ...e.item }) }))
          }
        }
        return freeze(out)
      },
      invalidate: (input: OriginalMtAiHandle) => {
        const state = current(),
          h = handle(input),
          rows = rowsCopy(state.rows)
        let cleared = 0,
          releasedLists = 0
        for (let i = 0; i < CAPACITY; i++) {
          const old = rows[i]!
          if (!same(old.object, h)) continue
          const actions: (Allocation | null)[] = []
          for (let j = 0; j < ACTIONS; j++) {
            if (old.actions[j] !== null) releasedLists++
            append(actions, null)
          }
          // CC520 leaves the DWORDs at10/14 and fields20/24 untouched.
          rows[i] = freeze({
            object: NULL,
            leader: NULL,
            action: old.action,
            field14: old.field14,
            field18: NULL,
            field20: old.field20,
            field24: old.field24,
            field28: NULL,
            actions: freeze(actions),
          })
          cleared++
        }
        after = freeze({ rows: freeze(rows), activeCount: (state.activeCount - cleared) | 0 })
        return freeze({ scanned: 40, cleared, releasedLists })
      },
      view: () => {
        const state = current(),
          rows: OriginalMtAiRow[] = []
        for (let i = 0; i < CAPACITY; i++) append(rows, rowView(state.rows[i]!, i))
        return freeze({
          profile: 'original-mt-ai-cache-v1',
          capacity: 40,
          activeCount: state.activeCount,
          rows: freeze(rows),
        })
      },
      seal: () => {
        current()
        phase = 'sealed'
        const checkPhase = (applied: boolean) => {
          this.#open()
          check(
            this.#pending === token &&
              phase === (applied ? 'applied' : 'sealed') &&
              this.#state === (applied ? after : before),
            'receipt state or phase changed',
          )
        }
        return freeze({
          preflightApply: () => checkPhase(false),
          apply: () => {
            checkPhase(false)
            this.#state = after!
            phase = 'applied'
          },
          preflightRollback: () => {
            if (phase === 'applied') checkPhase(true)
            else check(phase === 'sealed' || phase === 'undone', 'receipt cannot rewind')
          },
          rollback: () => {
            if (phase === 'sealed') {
              phase = 'undone'
              return
            }
            checkPhase(true)
            this.#state = before!
            phase = 'undone'
          },
          publish: () => {
            checkPhase(true)
            phase = 'published'
            finish()
          },
          discard: () => {
            if (phase === 'discarded' || phase === 'published') return
            check(phase === 'sealed' || phase === 'undone', 'rewind applied cache before discard')
            phase = 'discarded'
            finish()
          },
        })
      },
      discard: () => {
        if (phase === 'discarded') return
        current()
        phase = 'discarded'
        finish()
      },
    })
  }
  dispose(): void {
    this.#open()
    check(!this.#pending, 'finish cache transaction before teardown')
    this.#closed = true
    const rows: Row[] = []
    for (let i = 0; i < CAPACITY; i++) append(rows, empty())
    this.#state = freeze({ rows: freeze(rows), activeCount: 0 })
  }
}
