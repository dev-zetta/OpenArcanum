// SPDX-License-Identifier: GPL-3.0-or-later
import { types, isDeepStrictEqual } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  assertManagerNativeRegistrationEntity,
  type EntitySpatialAllocationStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Engine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import AuthorityScripts from './AuthorityScripts'
import InventoryOwnership, { type GoldOwnershipUniverse } from './InventoryOwnership'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import type { ItemEntity } from './AuthorityTypes'

type Source = NonNullable<ReturnType<OriginalMerchantInventoryHost['writtenSource']>>
export interface OriginalWrittenStartRow {
  readonly id: string
  readonly source: Source
  readonly textStartLine: number
}
export interface OriginalWrittenStartsSnapshot {
  readonly profile: 'original-written-starts-v1'
  readonly version: 1
  readonly items: readonly OriginalWrittenStartRow[]
}
interface Binding {
  readonly entity: ItemEntity
  readonly lease?: EntityAllocationLease
  readonly stamp?: EntitySpatialAllocationStamp
  readonly registration?: StagedEntityRegistration
  readonly registry?: ReadonlyMap<string, Entity>
  readonly id: string
  readonly allocationId: string
  readonly base: ItemEntity['base']
  readonly written: unknown
  readonly source: Source
  readonly prototype: unknown
  readonly canonical: unknown
}
export interface PreparedOriginalWrittenStarts extends PreparedScriptParticipant {
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
interface Pending {
  readonly draft: ScriptTransactionDraft
  readonly before: ReadonlyMap<string, OriginalWrittenStartRow>
  readonly rows: Map<string, OriginalWrittenStartRow>
  readonly bindings: Binding[]
  phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
}
const sourceRead = OriginalMerchantInventoryHost.prototype.writtenSource,
  sourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata,
  assertDraft = Engine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation
const LIMIT = 4096
function check(ok: unknown, detail: string): asserts ok {
  if (!ok) throw Object.assign(new Error('Original Written start: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function i32(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
}
function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
  check(v && typeof v === 'object' && !types.isProxy(v), 'plain own DATA required')
  check(
    [Object.prototype, null].includes(Object.getPrototypeOf(v)) && Reflect.ownKeys(v).length === keys.length,
    'exact DATA shape required',
  )
  const result: Record<string, unknown> = {}
  for (const k of keys) {
    const d = Object.getOwnPropertyDescriptor(v, k)
    check(d && Object.hasOwn(d, 'value'), 'own DATA ' + k + ' required')
    result[k] = d.value
  }
  return result
}
export function readOriginalWrittenStarts(value: unknown): OriginalWrittenStartsSnapshot {
  const image = data(value, ['profile', 'version', 'items'])
  check(image.profile === 'original-written-starts-v1' && image.version === 1, 'unsupported saved profile')
  check(Array.isArray(image.items) && !types.isProxy(image.items), 'saved items array required')
  const length = Object.getOwnPropertyDescriptor(image.items, 'length')!.value
  check(
    Number.isInteger(length) && length >= 0 && length <= LIMIT && Reflect.ownKeys(image.items).length === length + 1,
    'bounded dense saved rows required',
  )
  const items: OriginalWrittenStartRow[] = []
  let previous = ''
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(image.items, String(i))
    check(d && Object.hasOwn(d, 'value'), 'saved row DATA required')
    const row = data(d.value, ['id', 'source', 'textStartLine']),
      source = data(row.source, ['subtype', 'textStartLine', 'itemFlags', 'spellManaStore', 'prototypeId'])
    check(
      typeof row.id === 'string' &&
        row.id.length > 0 &&
        row.id.length <= 1024 &&
        !/[\u0000-\u001f]/.test(row.id) &&
        row.id > previous,
      'sorted unique native item IDs required',
    )
    check(
      i32(row.textStartLine) && Object.values(source).every(i32) && Number(source.prototypeId) > 0,
      'signed native Written fields required',
    )
    const captured = Object.freeze(source) as unknown as Source
    items.push(Object.freeze({ id: row.id, source: captured, textStartLine: row.textStartLine }))
    previous = row.id
  }
  return Object.freeze({ profile: 'original-written-starts-v1', version: 1, items: Object.freeze(items) })
}
/** Native field203 is runtime state. Converted components/templates remain the
 * immutable construction evidence; all gameplay reads use this world owner. */
export default class AuthorityOriginalWrittenStarts {
  static assertCraftingBindings(
    owner: AuthorityOriginalWrittenStarts,
    scripts: AuthorityScripts,
    ownership: InventoryOwnership,
    host: OriginalMerchantInventoryHost,
  ): void {
    check(
      owner &&
        typeof owner === 'object' &&
        !types.isProxy(owner) &&
        #ownership in owner &&
        owner.#scripts === scripts &&
        owner.#engine === scripts.engine &&
        owner.#ownership === ownership &&
        owner.#host === host,
      'actual matching Written/Script/Ownership/Source tuple required',
    )
    owner.#live()
  }
  readonly #scripts: AuthorityScripts
  readonly #engine: Engine
  readonly #ownership: InventoryOwnership
  readonly #host: OriginalMerchantInventoryHost
  readonly #manager: Manager
  #state: ReadonlyMap<string, OriginalWrittenStartRow> = new Map()
  #reservation: Pending | object | null = null
  #drafts = new WeakMap<ScriptTransactionDraft, Pending>()
  #closed = false
  constructor(scripts: AuthorityScripts, ownership: InventoryOwnership, host: OriginalMerchantInventoryHost) {
    check(
      scripts instanceof AuthorityScripts &&
        ownership instanceof InventoryOwnership &&
        host instanceof OriginalMerchantInventoryHost,
      'actual script, item and Source owners required',
    )
    check(
      ownership.bindingMap.entityManager instanceof Manager && scripts.engine instanceof Engine,
      'actual native Manager and ScriptEngine required',
    )
    this.#scripts = scripts
    this.#engine = scripts.engine
    this.#ownership = ownership
    this.#host = host
    this.#manager = ownership.bindingMap.entityManager
    this.#live()
  }
  #live() {
    check(!this.#closed, 'owner disposed')
    sourceWorld.call(this.#host, this.#ownership)
    check(
      this.#scripts.engine === this.#engine &&
        this.#ownership.bindingMap.entityManager === this.#manager &&
        this.#ownership.actor.map.entityManager === this.#manager,
      'world owners changed',
    )
    this.#scripts.assertBindings(this.#ownership.bindingMap, this.#ownership.actor)
  }
  #binding(
    id: string,
    draft?: ScriptTransactionDraft,
    context?: {
      registry: ReadonlyMap<string, Entity>
      registration?: StagedEntityRegistration
      universe?: GoldOwnershipUniverse
    },
  ): Binding {
    this.#live()
    if (draft) assertDraft.call(this.#engine, draft)
    const entity = context
      ? ([...context.registry.values()].find(e => e.sourcePath === id) as unknown as ItemEntity | undefined)
      : this.#ownership.itemView(id, draft)?.entity
    check(
      entity &&
        entity instanceof Entity &&
        entity.manager === this.#manager &&
        entity.sourcePath === id &&
        entity.base.type === 'Written',
      'actual native Written allocation required',
    )
    if (context) check(context.registry.get(entity.id) === (entity as unknown), 'restored Written registration differs')
    // A fresh restore has genuine staged members, not live registered leases.
    // Authenticate the real common registration before consulting Source.
    if (context?.registration)
      assertManagerNativeRegistrationEntity(this.#manager, context.registration, context.registry, entity)
    const source = sourceRead.call(this.#host, entity, context?.universe)
    check(source, 'reviewed original Written source required')
    const registered = this.#manager.entities.get(entity.id) === (entity as unknown)
    if (!registered && !context?.registration)
      check(
        draft && this.#ownership.isNativeItem(id, draft),
        'pending Written requires its actual birth/Ownership draft',
      )
    const lifetime = context?.registration
      ? {
          stamp: captureManagerSpatialAllocation(this.#manager, entity),
          registration: context.registration,
          registry: context.registry,
        }
      : registered
        ? { lease: capture.call(this.#manager, entity) }
        : { stamp: captureManagerSpatialAllocation(this.#manager, entity) }
    const binding = Object.freeze({
      entity,
      ...lifetime,
      id,
      allocationId: entity.id,
      base: entity.base,
      written: Reflect.get(entity, 'written'),
      source,
      prototype: Reflect.get(entity, 'prototype'),
      canonical: this.#manager.prototypes.get(String(source.prototypeId)),
    })
    try {
      this.#check(binding)
      return binding
    } catch (error) {
      this.#release(binding)
      throw error
    }
  }
  #release(b: Binding) {
    if (b.stamp) disposeManagerSpatialAllocation(this.#manager, b.stamp)
  }
  #check(b: Binding) {
    this.#live()
    if (b.stamp) assertManagerSpatialAllocation(this.#manager, b.stamp, b.entity as unknown as Entity)
    else check(b.lease?.isCurrent(), 'registered allocation lifetime changed')
    if (b.registration)
      assertManagerNativeRegistrationEntity(this.#manager, b.registration, b.registry!, b.entity as unknown as Entity)
    check(
      b.entity.id === b.allocationId &&
        b.entity.sourcePath === b.id &&
        b.entity.base === b.base &&
        b.base.type === 'Written' &&
        b.base.prototype === b.source.prototypeId &&
        Reflect.get(b.entity, 'written') === b.written &&
        b.written &&
        typeof b.written === 'object' &&
        Reflect.get(b.written, 'subtype') === b.source.subtype &&
        Reflect.get(b.written, 'textStartLine') === b.source.textStartLine &&
        Reflect.get(b.entity, 'prototype') === b.prototype &&
        this.#manager.prototypes.get(String(b.source.prototypeId)) === b.canonical,
      'allocation lifetime or immutable component source changed',
    )
  }
  #value(binding: Binding, rows: ReadonlyMap<string, OriginalWrittenStartRow>): number {
    const row = rows.get(binding.id)
    if (!row) return binding.source.textStartLine
    check(isDeepStrictEqual(row.source, binding.source), 'saved source identity differs')
    return row.textStartLine
  }
  read(id: string, draft?: ScriptTransactionDraft): number {
    const binding = this.#binding(id, draft),
      pending = draft ? this.#drafts.get(draft) : undefined
    if (pending) check(this.#reservation === pending && pending.phase === 'preparing', 'expired Written draft')
    const value = this.#value(binding, pending?.rows ?? this.#state)
    if (draft)
      draft.enlist({
        preflightApply: () => this.#check(binding),
        preflightRollback: () => this.#check(binding),
        apply() {},
        rollback() {},
        publish: () => this.#release(binding),
        discard: () => this.#release(binding),
      })
    return value
  }
  set(id: string, value: number, draft: ScriptTransactionDraft): void {
    this.#live()
    assertDraft.call(this.#engine, draft)
    check(i32(value), 'signed start line required')
    draft.guard(() => {
      const binding = this.#binding(id, draft)
      let p = this.#drafts.get(draft)
      if (!p) {
        check(!this.#reservation, 'another Written operation is outstanding')
        p = { draft, before: this.#state, rows: new Map(this.#state), bindings: [], phase: 'preparing' }
        const pending = p
        this.#reservation = p
        this.#drafts.set(draft, p)
        const current = () => {
            this.#live()
            check(this.#reservation === pending, 'Written draft superseded')
            for (const b of pending.bindings) this.#check(b)
          },
          release = () => {
            if (this.#reservation === pending) this.#reservation = null
            for (const b of pending.bindings) this.#release(b)
            pending.bindings.length = 0
            this.#drafts.delete(draft)
          }
        try {
          draft.enlist({
            rollbackBarrier: true,
            preflightApply: () => {
              current()
              check(
                pending.phase === 'preparing' && this.#state === pending.before,
                'Written state changed before commit',
              )
            },
            apply: () => {
              current()
              check(pending.phase === 'preparing' && this.#state === pending.before, 'Written apply replay')
              this.#state = pending.rows
              pending.phase = 'applied'
            },
            preflightRollback: () => {
              current()
              check(
                pending.phase !== 'applied' || this.#state === pending.rows,
                'Written state changed before rollback',
              )
            },
            rollback: () => {
              current()
              if (pending.phase === 'applied') {
                check(this.#state === pending.rows, 'Written rollback state differs')
                this.#state = pending.before
              }
              pending.phase = 'undone'
            },
            publish: () => {
              current()
              check(pending.phase === 'applied' && this.#state === pending.rows, 'Written publication before commit')
              pending.phase = 'published'
              release()
            },
            discard: () => {
              if (pending.phase === 'published' || pending.phase === 'discarded') return
              check(pending.phase !== 'applied', 'rewind Written state before discard')
              pending.phase = 'discarded'
              release()
            },
          })
        } catch (e) {
          release()
          throw e
        }
      }
      check(this.#reservation === p && p.phase === 'preparing', 'expired Written draft')
      this.#value(binding, p.rows)
      p.bindings.push(binding)
      check(p.rows.has(id) || p.rows.size < LIMIT, 'Written state capacity exhausted')
      p.rows.set(id, Object.freeze({ id, source: binding.source, textStartLine: value }))
    })
  }
  snapshot(): OriginalWrittenStartsSnapshot {
    this.#live()
    check(!this.#reservation, 'Written operation is outstanding')
    const items = [...this.#state.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    for (const row of items) this.#value(this.#binding(row.id), this.#state)
    return readOriginalWrittenStarts({ profile: 'original-written-starts-v1', version: 1, items })
  }
  prepareRestore(
    value: unknown,
    registration: StagedEntityRegistration | undefined,
    universe: GoldOwnershipUniverse | undefined,
  ): PreparedOriginalWrittenStarts {
    this.#live()
    check(!this.#reservation, 'Written operation is outstanding')
    const image = readOriginalWrittenStarts(value),
      registry = registration?.entityRegistry ?? this.#manager.entities
    if (registration) this.#manager.assertStagedRegistration(registration)
    const bindings: Binding[] = [],
      rows = new Map(image.items.map(row => [row.id, row]))
    try {
      for (const row of image.items) {
        const b = this.#binding(row.id, undefined, { registry, universe, ...(registration ? { registration } : {}) })
        bindings.push(b)
        this.#value(b, rows)
      }
    } catch (error) {
      for (const b of bindings) this.#release(b)
      throw error
    }
    const before = this.#state,
      token = {}
    let phase: 'preparing' | 'applied' | 'undone' | 'published' | 'discarded' = 'preparing'
    this.#reservation = token
    const current = () => {
        this.#live()
        check(this.#reservation === token, 'restore superseded')
        for (const b of bindings) this.#check(b)
      },
      release = () => {
        if (this.#reservation === token) this.#reservation = null
        for (const b of bindings) this.#release(b)
        bindings.length = 0
      }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => {
        current()
        check(phase === 'preparing' && this.#state === before, 'state changed before restore')
      },
      apply: () => {
        current()
        check(phase === 'preparing' && this.#state === before, 'restore replay')
        this.#state = rows
        phase = 'applied'
      },
      preflightRollback: () => {
        current()
        check(phase !== 'applied' || this.#state === rows, 'restored state changed')
      },
      rollback: () => {
        current()
        if (phase === 'applied') {
          check(this.#state === rows, 'restore rollback state differs')
          this.#state = before
        }
        phase = 'undone'
      },
      publish: () => {
        current()
        check(phase === 'applied' && this.#state === rows, 'restore publication before apply')
        phase = 'published'
        release()
      },
      discard: () => {
        if (phase === 'published' || phase === 'discarded') return
        check(phase !== 'applied', 'rewind restore before discard')
        phase = 'discarded'
        release()
      },
    })
  }
  dispose() {
    check(!this.#reservation, 'dispose after Written transaction cleanup')
    this.#closed = true
    this.#state = new Map()
  }
}
