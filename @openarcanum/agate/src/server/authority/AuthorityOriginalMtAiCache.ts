// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership from './InventoryOwnership'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type { AuthorityEntity } from './AuthorityTypes'
import OriginalMagicTechAiCache, {
  type OriginalMtAiCachePlan,
  type OriginalMtAiEntry,
  type PreparedOriginalMtAiCache,
} from './OriginalMagicTechAiCache'

export interface AuthorityOriginalMtAiCacheOptions {
  readonly manager: Manager
  readonly ownership: InventoryOwnership
  readonly engine: ScriptEngine
  readonly references: AuthorityRuntimeReferences
  /** Explicit initializer, never a claim about an imported retail process. */
  readonly initial: 'fresh-empty-mt-ai-40-v1'
}
interface Selected {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly runtimeId: string
  readonly base: AuthorityEntity['base']
  readonly lease: EntityAllocationLease
  readonly handle: Readonly<{ low: number; high: number }>
  readonly key: string
  readonly incarnation: number
}
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly plan: OriginalMtAiCachePlan
  readonly selected: Selected[]
  receipt?: PreparedOriginalMtAiCache
  phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  isProxy = types.isProxy,
  assertDraft = ScriptEngine.prototype.assertDraft,
  captureLease = Manager.prototype.captureEntityAllocation,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord,
  cacheBegin = OriginalMagicTechAiCache.prototype.begin,
  cacheView = OriginalMagicTechAiCache.prototype.view,
  cacheDispose = OriginalMagicTechAiCache.prototype.dispose,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set
function fail(detail: string): never {
  throw Object.assign(new Error('Authority MT-AI cache: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MT_AI_CACHE' })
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
/** A real forty-row world cache, initially empty. No API imports raw rows or
 * grants a plan producer. Until the actual MT-AI planner is integrated, all
 * consumer queries read this finite empty pool and CCC00 takes its real
 * not-found path. Adding a planner must replace that explicit profile; it
 * cannot privately populate a second cache outside this invalidation owner. */
export default class AuthorityOriginalMtAiCache {
  readonly #options: AuthorityOriginalMtAiCacheOptions
  readonly #cache = new OriginalMagicTechAiCache()
  readonly #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #pending: Work | null = null
  #closed = false
  #reads = 0
  #invalidations = 0
  #scanned = 0
  constructor(options: AuthorityOriginalMtAiCacheOptions) {
    check(options && typeof options === 'object' && !isProxy(options), 'actual options required')
    const o = {
      manager: options.manager,
      ownership: options.ownership,
      engine: options.engine,
      references: options.references,
      initial: options.initial,
    }
    check(
      !isProxy(o.manager) &&
        o.manager instanceof Manager &&
        !isProxy(o.ownership) &&
        o.ownership instanceof InventoryOwnership &&
        !isProxy(o.engine) &&
        o.engine instanceof ScriptEngine &&
        !isProxy(o.references) &&
        o.references instanceof AuthorityRuntimeReferences &&
        o.ownership.bindingMap.entityManager === o.manager &&
        o.initial === 'fresh-empty-mt-ai-40-v1',
      'genuine same-world services and explicit fresh initializer required',
    )
    this.#options = freeze({
      manager: o.manager,
      ownership: o.ownership,
      engine: o.engine,
      references: o.references,
      initial: o.initial,
    })
    this.#empty()
  }
  #open(): void {
    check(!this.#closed, 'world disposed')
  }
  #empty(): void {
    this.#open()
    const v = apply(cacheView, this.#cache, []) as ReturnType<OriginalMagicTechAiCache['view']>
    check(
      v.capacity === 40 && v.activeCount === 0 && v.rows.length === 40,
      'fresh-only profile has an unexpected retained planner row',
    )
    for (let i = 0; i < 40; i++) {
      const row = v.rows[i]!
      check(row.object.low === 0 && row.object.high === 0, 'unregistered MT-AI actor key')
      for (let j = 0; j < 10; j++) check(row.actions[j] === null, 'unregistered MT-AI allocation')
    }
  }
  #select(id: string, draft: ScriptTransactionDraft): Selected {
    this.#open()
    const o = this.#options
    check(typeof id === 'string' && id.length > 0 && id.length <= 2048, 'bounded recipient identity required')
    const record = apply(ownerRecord, o.ownership, [id, draft]) as ReturnType<
        InventoryOwnership['inventoryOwnerRecord']
      >,
      entity = record?.entity
    check(entity, 'actual native inventory actor required')
    check(
      ['Pc', 'Npc', 'Container'].includes(entity.base.type) &&
        (o.manager.entities.get(entity.id) as unknown) === entity,
      'actual current native inventory actor required',
    )
    const lease = apply(captureLease, o.manager, [entity as unknown as Entity]) as EntityAllocationLease,
      row = apply(allocationFor, o.references, [entity]) as ReturnType<AuthorityRuntimeReferences['allocationFor']>
    check(
      row && row.actor === entity && row.row.active && (row.row.handle.low !== 0 || row.row.handle.high !== 0),
      'actual active native recipient reference required',
    )
    const selected: Selected = {
      entity,
      id: entity.sourcePath,
      runtimeId: entity.id,
      base: entity.base,
      lease,
      handle: freeze({ ...row.row.handle }),
      key: row.row.key,
      incarnation: row.row.incarnation,
    }
    this.#selected(selected, true)
    return selected
  }
  #selected(row: Selected, semantic: boolean): void {
    this.#open()
    const o = this.#options,
      e = row.entity
    check(
      row.lease.isCurrent() &&
        e.id === row.runtimeId &&
        e.sourcePath === row.id &&
        e.base === row.base &&
        (o.manager.entities.get(e.id) as unknown) === e,
      'recipient allocation changed',
    )
    if (semantic) {
      const actual = apply(allocationFor, o.references, [e]) as ReturnType<AuthorityRuntimeReferences['allocationFor']>
      check(
        actual &&
          actual.actor === e &&
          actual.row.active &&
          actual.row.key === row.key &&
          actual.row.incarnation === row.incarnation &&
          actual.row.handle.low === row.handle.low &&
          actual.row.handle.high === row.handle.high,
        'recipient native reference changed',
      )
      check(row.lease.isCurrent(), 'recipient allocation changed during Reference review')
    }
  }
  #work(draft: ScriptTransactionDraft): Work {
    const old = apply(weakGet, this.#drafts, [draft]) as Work | undefined
    if (old) {
      check(old === this.#pending && old.phase === 'preparing', 'draft cache scope expired')
      return old
    }
    check(!this.#pending, 'another cache draft is outstanding')
    this.#empty()
    const work: Work = {
      draft: new WeakRef(draft),
      plan: apply(cacheBegin, this.#cache, []),
      selected: [],
      phase: 'preparing',
    }
    this.#pending = work
    apply(weakSet, this.#drafts, [draft, work])
    const local = () => {
        this.#open()
        check(this.#pending === work, 'cache scope superseded')
        for (let i = 0; i < work.selected.length; i++) this.#selected(work.selected[i]!, false)
      },
      seal = () => work.receipt ?? (work.receipt = work.plan.seal()),
      release = () => {
        if (this.#pending === work) this.#pending = null
        work.selected.length = 0
      }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => {
          check(work.phase === 'preparing', 'cache apply replay')
          local()
        },
        apply: () => {
          local()
          seal().apply()
          work.phase = 'applied'
        },
        preflightRollback: () => {
          if (work.phase === 'applied') {
            local()
            work.receipt!.preflightRollback()
          } else check(work.phase === 'preparing' || work.phase === 'undone', 'published cache cannot rewind')
        },
        rollback: () => {
          if (work.phase === 'applied') {
            local()
            work.receipt!.rollback()
            work.phase = 'undone'
          } else if (work.phase === 'preparing') {
            work.plan.discard()
            work.phase = 'undone'
          }
        },
        publish: () => {
          check(work.phase === 'applied', 'cache publication before commit')
          local()
          work.receipt!.publish()
          work.phase = 'published'
          release()
        },
        discard: () => {
          if (work.phase === 'discarded' || work.phase === 'published') return
          check(work.phase !== 'applied', 'rewind cache before discard')
          if (work.receipt) work.receipt.discard()
          else if (work.phase === 'preparing') work.plan.discard()
          work.phase = 'discarded'
          release()
        },
      })
    } catch (error) {
      work.plan.discard()
      work.phase = 'discarded'
      release()
      throw error
    }
    return work
  }
  #within<T>(id: string, draft: ScriptTransactionDraft, body: (work: Work, row: Selected) => T): T {
    this.#open()
    apply(assertDraft, this.#options.engine, [draft])
    return draft.guard(() => {
      const row = this.#select(id, draft),
        work = this.#work(draft)
      append(work.selected, row)
      let failed = false,
        error: unknown,
        result: T | undefined
      try {
        result = body(work, row)
      } catch (fault) {
        failed = true
        error = fault
      }
      try {
        this.#selected(row, true)
      } catch (fault) {
        if (failed) throw new AggregateError([error, fault], 'MT-AI cache operation and recipient close failed')
        throw fault
      }
      if (failed) throw error
      return result as T
    })
  }
  /** Actual consumer read, not an inferred absence from another subsystem. */
  actions(actorId: string, action: number, draft: ScriptTransactionDraft): readonly OriginalMtAiEntry[] {
    return this.#within(actorId, draft, (work, row) => {
      const result = work.plan.actions(row.handle, action)
      check(result.length === 0, 'fresh-only profile reached a retained MT-AI plan')
      this.#reads++
      return result
    })
  }
  /** Actual CCC00 forty-row scan. Duplicate calls remain distinct operations. */
  invalidate(recipientId: string, draft: ScriptTransactionDraft): void {
    this.#within(recipientId, draft, (work, row) => {
      const result = work.plan.invalidate(row.handle)
      check(
        result.scanned === 40 && result.cleared === 0 && result.releasedLists === 0,
        'fresh-only profile reached nonempty MT-AI disposal',
      )
      this.#invalidations++
      this.#scanned += result.scanned
    })
  }
  diagnostics() {
    this.#empty()
    return freeze({
      profile: 'fresh-empty-mt-ai-40-v1' as const,
      capacity: 40,
      activeRows: 0,
      allocatedLists: 0,
      consumerReads: this.#reads,
      invalidationCalls: this.#invalidations,
      scannedRows: this.#scanned,
      disposed: false,
    })
  }
  static assert(
    value: unknown,
    ownership: InventoryOwnership,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
  ): void {
    check(
      value && typeof value === 'object' && !isProxy(value) && #options in value,
      'actual private MT-AI owner required',
    )
    value.#empty()
    check(
      value.#options.ownership === ownership &&
        value.#options.engine === engine &&
        value.#options.references === references,
      'MT-AI owner belongs to another world',
    )
  }
  dispose(): void {
    this.#open()
    check(!this.#pending, 'finish cache draft before disposal')
    apply(cacheDispose, this.#cache, [])
    this.#closed = true
  }
}
const actualOwner = AuthorityOriginalMtAiCache.assert
export function assertAuthorityOriginalMtAiCache(
  value: unknown,
  ownership: InventoryOwnership,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
): asserts value is AuthorityOriginalMtAiCache {
  apply(actualOwner, undefined, [value, ownership, engine, references])
}
