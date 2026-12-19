// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership from './InventoryOwnership'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityAmmo, { readAuthorityAmmoOwnerIdentity, readAuthorityAmmoTransferItem } from './AuthorityAmmo'
import AuthorityOriginalMtAiCache, { assertAuthorityOriginalMtAiCache } from './AuthorityOriginalMtAiCache'
import type { AuthorityEntity } from './AuthorityTypes'

export type OriginalInventoryPresentationStage =
  | { readonly kind: 'pc-inventory-refresh' }
  | { readonly kind: 'inventory-refresh'; readonly actorId: string }
  | { readonly kind: 'primary-button'; readonly button: 4; readonly enabled: true }
  | {
      readonly kind: 'item-inserted'
      readonly itemId: string
      readonly removed: false
      readonly inventoryLocation: number
    }
export interface OriginalInventoryPresentationEvent {
  readonly profile: 'original-inventory-presentation-v1'
  readonly sequence: number
  readonly revision: number
  readonly stage: OriginalInventoryPresentationStage
}
export interface AuthorityOriginalInventoryPresentationOptions {
  readonly manager: Manager
  readonly ownership: InventoryOwnership
  readonly engine: ScriptEngine
  readonly references: AuthorityRuntimeReferences
  readonly ammo: AuthorityAmmo
  readonly cache: AuthorityOriginalMtAiCache
}
interface Binding {
  readonly actor: AuthorityEntity
  readonly base: AuthorityEntity['base']
  readonly id: string
  readonly runtimeId: string
  readonly handle: Readonly<{ low: number; high: number }>
  readonly lease: EntityAllocationLease
}
interface Pending {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly stages: OriginalInventoryPresentationStage[]
  readonly actors: Binding[]
  phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
  before: readonly OriginalInventoryPresentationEvent[] | null
  after: readonly OriginalInventoryPresentationEvent[] | null
  beforeSequence: number
  afterSequence: number
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  define = Object.defineProperty,
  create = Object.create,
  isInteger = Number.isInteger,
  assertDraft = ScriptEngine.prototype.assertDraft,
  ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  captureLease = Manager.prototype.captureEntityAllocation,
  ammoIdentity = readAuthorityAmmoOwnerIdentity,
  ammoItem = readAuthorityAmmoTransferItem,
  cacheIdentity = assertAuthorityOriginalMtAiCache,
  cacheInvalidate = AuthorityOriginalMtAiCache.prototype.invalidate,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set
const LIMIT = 1024
function fail(detail: string): never {
  throw Object.assign(new Error('Original inventory presentation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_PRESENTATION',
  })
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
/** Native UI stages become ordered private postcommit effects. This is not a
 * renderer implementation: the host MUST bind drain to actual private UI
 * consumers, including button4 and inserted-item notification, before claiming
 * the native callback cohort. It never substitutes an inventory revision for
 * the distinct CCC00 cache operation or for 436FA0 animation invalidation. */
export default class AuthorityOriginalInventoryPresentation {
  readonly #options: AuthorityOriginalInventoryPresentationOptions
  readonly #drafts = new WeakMap<ScriptTransactionDraft, Pending>()
  #pending: Pending | null = null
  #rows: readonly OriginalInventoryPresentationEvent[] = freeze([])
  #nextSequence = 1
  #closed = false
  #draining = false
  #faulted = false
  #fault: unknown = null
  constructor(options: AuthorityOriginalInventoryPresentationOptions) {
    check(options && typeof options === 'object' && !isProxy(options), 'actual options required')
    const o = {
      manager: options.manager,
      ownership: options.ownership,
      engine: options.engine,
      references: options.references,
      ammo: options.ammo,
      cache: options.cache,
    }
    check(
      !isProxy(o.manager) &&
        o.manager instanceof Manager &&
        !isProxy(o.ownership) &&
        o.ownership instanceof InventoryOwnership &&
        !isProxy(o.engine) &&
        o.engine instanceof ScriptEngine &&
        o.ownership.bindingMap.entityManager === o.manager,
      'actual same-world services required',
    )
    apply(ammoIdentity, undefined, [o.ammo, o.ownership])
    apply(cacheIdentity, undefined, [o.cache, o.ownership, o.engine, o.references])
    this.#options = freeze({
      manager: o.manager,
      ownership: o.ownership,
      engine: o.engine,
      references: o.references,
      ammo: o.ammo,
      cache: o.cache,
    })
  }
  #open(): void {
    check(!this.#closed, 'journal disposed')
    if (this.#faulted) throw this.#fault
  }
  #binding(id: string, draft: ScriptTransactionDraft): Binding {
    const o = this.#options,
      record = apply(ownerRecord, o.ownership, [id, draft]) as ReturnType<InventoryOwnership['inventoryOwnerRecord']>,
      actor = record?.entity
    check(actor, 'actual recipient actor required')
    check(
      ['Pc', 'Npc', 'Container'].includes(actor.base.type) && (o.manager.entities.get(actor.id) as unknown) === actor,
      'actual recipient allocation required',
    )
    const lease = apply(captureLease, o.manager, [actor as unknown as Entity]) as EntityAllocationLease,
      row = apply(allocationFor, o.references, [actor]) as ReturnType<AuthorityRuntimeReferences['allocationFor']>
    check(
      row && row.actor === actor && row.row.active && (row.row.handle.low !== 0 || row.row.handle.high !== 0),
      'actual active recipient handle required',
    )
    const binding = freeze({
      actor,
      base: actor.base,
      id: actor.sourcePath,
      runtimeId: actor.id,
      handle: freeze({ ...row.row.handle }),
      lease,
    })
    this.#checkBinding(binding, true)
    return binding
  }
  #checkBinding(b: Binding, semantic: boolean): void {
    this.#open()
    const o = this.#options
    check(
      b.lease.isCurrent() &&
        b.actor.id === b.runtimeId &&
        b.actor.sourcePath === b.id &&
        b.actor.base === b.base &&
        (o.manager.entities.get(b.runtimeId) as unknown) === b.actor,
      'recipient lifetime changed',
    )
    if (semantic) {
      const row = apply(allocationFor, o.references, [b.actor]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      check(
        row &&
          row.actor === b.actor &&
          row.row.active &&
          row.row.handle.low === b.handle.low &&
          row.row.handle.high === b.handle.high,
        'recipient handle changed',
      )
      check(b.lease.isCurrent(), 'recipient lifetime changed during Source review')
    }
  }
  #controlled(b: Binding, draft: ScriptTransactionDraft): boolean {
    const player = this.#binding(this.#options.ownership.actor.sourcePath, draft)
    check(
      player.actor === this.#options.ownership.actor && player.actor.base.type === 'Pc',
      'actual controlled PC required',
    )
    return b.handle.low === player.handle.low && b.handle.high === player.handle.high
  }
  #work(draft: ScriptTransactionDraft): Pending {
    const old = apply(weakGet, this.#drafts, [draft]) as Pending | undefined
    if (old) {
      check(this.#pending === old && old.phase === 'preparing', 'expired journal draft')
      return old
    }
    check(!this.#pending && !this.#draining, 'another journal operation is outstanding')
    const p: Pending = {
      draft: new WeakRef(draft),
      stages: [],
      actors: [],
      phase: 'preparing',
      before: null,
      after: null,
      beforeSequence: 0,
      afterSequence: 0,
    }
    this.#pending = p
    apply(weakSet, this.#drafts, [draft, p])
    const current = () => {
        this.#open()
        check(this.#pending === p, 'journal draft superseded')
        for (let i = 0; i < p.actors.length; i++) this.#checkBinding(p.actors[i]!, false)
      },
      release = () => {
        if (this.#pending === p) this.#pending = null
        p.actors.length = 0
        p.stages.length = 0
        p.before = null
        p.after = null
      }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => {
          current()
          check(p.phase === 'preparing' && this.#rows.length + p.stages.length <= LIMIT, 'journal cannot apply')
        },
        apply: () => {
          current()
          check(
            p.phase === 'preparing' && this.#rows.length + p.stages.length <= LIMIT,
            'journal apply replay or capacity',
          )
          p.before = this.#rows
          p.beforeSequence = this.#nextSequence
          const rows: OriginalInventoryPresentationEvent[] = []
          for (let i = 0; i < this.#rows.length; i++) append(rows, this.#rows[i]!)
          let sequence = this.#nextSequence
          for (let i = 0; i < p.stages.length; i++) {
            check(sequence < Number.MAX_SAFE_INTEGER, 'sequence exhausted')
            append(
              rows,
              freeze({
                profile: 'original-inventory-presentation-v1',
                sequence: sequence++,
                revision: this.#options.ownership.lifecycleRevision,
                stage: p.stages[i]!,
              }),
            )
          }
          p.after = freeze(rows)
          p.afterSequence = sequence
          this.#rows = p.after
          this.#nextSequence = sequence
          p.phase = 'applied'
        },
        preflightRollback: () => {
          current()
          check(
            p.phase === 'preparing' ||
              p.phase === 'undone' ||
              (p.phase === 'applied' && this.#rows === p.after && this.#nextSequence === p.afterSequence),
            'journal cannot rewind',
          )
        },
        rollback: () => {
          current()
          if (p.phase === 'applied') {
            check(this.#rows === p.after && this.#nextSequence === p.afterSequence, 'journal changed after apply')
            this.#rows = p.before!
            this.#nextSequence = p.beforeSequence
            p.phase = 'undone'
          } else if (p.phase === 'preparing') p.phase = 'undone'
        },
        publish: () => {
          current()
          check(p.phase === 'applied' && this.#rows === p.after, 'journal publication before commit')
          // The final committed revision belongs to publication, after every
          // Ownership participant has applied, never to callback enlist order.
          const revision = this.#options.ownership.lifecycleRevision,
            rows: OriginalInventoryPresentationEvent[] = []
          check(Number.isSafeInteger(revision) && revision >= 0, 'committed inventory revision required')
          for (let i = 0; i < this.#rows.length; i++) {
            const event = this.#rows[i]!
            append(
              rows,
              event.sequence >= p.beforeSequence && event.sequence < p.afterSequence
                ? freeze({ ...event, revision })
                : event,
            )
          }
          this.#rows = freeze(rows)
          p.phase = 'published'
          release()
        },
        discard: () => {
          if (p.phase === 'published' || p.phase === 'discarded') return
          check(p.phase !== 'applied', 'rewind journal before discard')
          p.phase = 'discarded'
          release()
        },
      })
    } catch (error) {
      release()
      p.phase = 'discarded'
      throw error
    }
    return p
  }
  #within<T>(recipientId: string, draft: ScriptTransactionDraft, body: (p: Pending, b: Binding) => T): T {
    this.#open()
    apply(assertDraft, this.#options.engine, [draft])
    return draft.guard(() => {
      apply(ammoIdentity, undefined, [this.#options.ammo, this.#options.ownership])
      const b = this.#binding(recipientId, draft),
        p = this.#work(draft)
      append(p.actors, b)
      let failed = false,
        error: unknown,
        result: T | undefined
      try {
        result = body(p, b)
      } catch (fault) {
        failed = true
        error = fault
      }
      try {
        this.#checkBinding(b, true)
      } catch (fault) {
        if (failed) throw new AggregateError([error, fault], 'Inventory UI stage and recipient close failed')
        throw fault
      }
      if (failed) throw error
      return result as T
    })
  }
  #stage(p: Pending, stage: OriginalInventoryPresentationStage): void {
    check(this.#rows.length + p.stages.length < LIMIT, 'pending private UI capacity exhausted')
    append(p.stages, freeze(stage))
  }
  /** ONLY 466D60's tail, after the actual 436FA0 owner has completed. This
   * method does not itself grant/claim animation notification completion. */
  stageAfterSpeedRecalculation(recipientId: string, draft: ScriptTransactionDraft): void {
    this.#within(recipientId, draft, (p, b) => {
      if (this.#controlled(b, draft)) this.#stage(p, { kind: 'pc-inventory-refresh' })
      this.#stage(p, { kind: 'inventory-refresh', actorId: b.id })
    })
  }
  /** Full CCC00 plus ordinary Ammo66640 controlled-PC UI tail. Merge must not
   * call this. No special hotkey slot is silently accepted. */
  finishAmmoAppend(
    itemId: string,
    recipientId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#within(recipientId, draft, (p, b) => {
      check(
        isInteger(inventoryLocation) && inventoryLocation >= 0 && inventoryLocation < 120,
        'ordinary Ammo inventory slot required; hotkey/UI profile unavailable',
      )
      const item = apply(ammoItem, undefined, [this.#options.ammo, itemId, draft]) as ReturnType<
          typeof readAuthorityAmmoTransferItem
        >,
        view = this.#options.ownership.itemView(itemId, draft)
      check(
        view &&
          view.entity === item.entity &&
          !view.destroyed &&
          view.parent === b.id &&
          view.invLocation === inventoryLocation,
        'actual appended Ammo/list/parent/slot required',
      )
      // After Insert21, use its ORIGINAL recipient and the actual cache owner.
      apply(cacheInvalidate, this.#options.cache, [b.id, draft])
      if (this.#controlled(b, draft)) {
        this.#stage(p, { kind: 'primary-button', button: 4, enabled: true })
        this.#stage(p, { kind: 'item-inserted', itemId, removed: false, inventoryLocation })
      }
    })
  }
  /** A synchronous real private UI delivery is required. Consume before call:
   * unknown external effects on a thrown delivery are never replayed. */
  drain(deliver: (event: OriginalInventoryPresentationEvent) => void): void {
    this.#open()
    check(
      !this.#pending && !this.#draining && typeof deliver === 'function',
      'drain only after complete commit publication',
    )
    this.#draining = true
    try {
      while (this.#rows.length) {
        const event = this.#rows[0]!,
          tail: OriginalInventoryPresentationEvent[] = []
        for (let i = 1; i < this.#rows.length; i++) append(tail, this.#rows[i]!)
        this.#rows = freeze(tail)
        const value: unknown = deliver(event)
        check(value === undefined, 'private UI delivery must finish synchronously without a result')
      }
    } catch (error) {
      this.#faulted = true
      this.#fault = error
      throw error
    } finally {
      this.#draining = false
    }
  }
  diagnostics() {
    this.#open()
    return freeze({
      profile: 'original-inventory-presentation-v1' as const,
      pending: this.#rows.length,
      nextSequence: this.#nextSequence,
      preparing: !!this.#pending,
    })
  }
  static assert(
    value: unknown,
    ownership: InventoryOwnership,
    manager: Manager,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
    ammo: AuthorityAmmo,
  ): void {
    check(
      value && typeof value === 'object' && !isProxy(value) && #options in value,
      'actual private inventory journal required',
    )
    value.#open()
    const o = value.#options
    check(
      o.ownership === ownership &&
        o.manager === manager &&
        o.engine === engine &&
        o.references === references &&
        o.ammo === ammo,
      'inventory journal belongs to another world',
    )
  }
  dispose(): void {
    check(!this.#pending && !this.#draining, 'finish journal before disposal')
    this.#closed = true
    this.#rows = freeze([])
    this.#fault = null
  }
}

const actualInventoryPresentation = AuthorityOriginalInventoryPresentation.assert
export function assertAuthorityOriginalInventoryPresentation(
  value: unknown,
  ownership: InventoryOwnership,
  manager: Manager,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
  ammo: AuthorityAmmo,
): asserts value is AuthorityOriginalInventoryPresentation {
  apply(actualInventoryPresentation, undefined, [value, ownership, manager, engine, references, ammo])
}
