// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptItemLifecycle, ScriptObject, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { StagedEntityAllocation, StagedEntityRegistration } from '../../shared/entity/Manager'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import { stageOriginalGoldTransfer, type OriginalGoldPile } from '../trade/OriginalGoldTransfer'
import { transferOriginalWholeItem } from '../trade/OriginalWholeItemTransfer'
import { checkOriginalInventoryInsertion, type OriginalInventoryInsertHost } from '../trade/OriginalInventoryGrid'
import InventoryOwnership, { prepareExactWrites, type ItemRecord, type OwnershipSnapshot, type GoldOwnershipUniverse, type OwnershipTransaction } from './InventoryOwnership'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import { exactKeys, integer, position, validPosition, type AuthorityEntity, type ItemEntity, type OwnWrite, type Position, type Transaction } from './AuthorityTypes'

export interface GoldBirth { readonly id: string; readonly sequence: number; readonly prototypeId: 9076; readonly mapId: string; readonly location: Position }
export interface GoldSnapshot { version: 1; allocator: number; births: GoldBirth[]; quantities: { id: string; quantity: number }[]; caches: { id: string; goldId: string | null }[] }
interface AuthorityGoldCommonOptions {
  readonly ownership: InventoryOwnership
  readonly factory: Pick<Manager, 'stageEntity' | 'prepareStagedEntities'>
  readonly template: { readonly basicPrototypeId: 9056; readonly prototypeId: 9076; readonly raw: unknown }
  /** Explicit approved initial piles; no source inventory or funds are seeded. */
  readonly existingIds: readonly string[]
  readonly recipientIds: readonly string[]
  /** Optional explicit managed critter-cache partition. Other original NPC
   * caches remain untouched and cannot be queried through this service. */
  readonly cacheOwnerIds?: readonly string[]
  readonly lifecycle: () => ScriptItemLifecycle
  invokeHook(point: 4 | 21 | 32, itemId: string, triggererId: string, extraId: string | null,
    draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): boolean
}
export interface OriginalGoldGridHost {
  /** Resolve source-backed, lazy reads against this same draft. */
  insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost
  /** Validate the complete restored/live candidate, not the live objects in
   * place of saved inventory locations. Must finish synchronously. */
  validateOwnership(snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>): void
  /** Native NPC_FLAGS CheckWield is staged by the central social participant. */
  stageNpcCheckWield(holderId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}
export type AuthorityGoldOptions = AuthorityGoldCommonOptions & (
  Readonly<{ insertionProfile: 'owned-single-cell-v1'; originalGrid?: never }> |
  Readonly<{ insertionProfile: 'original-grid-v1'; originalGrid: OriginalGoldGridHost }>
)
export interface PreparedGoldRestore {
  readonly universe: GoldOwnershipUniverse
  readonly registration: StagedEntityRegistration | (Transaction & { readonly entityRegistry?: ReadonlyMap<string, Entity>; publish(): void; preflight(): void })
  readonly ownership: OwnershipTransaction
  readonly currency: OwnershipTransaction
  getObject(id: string): ScriptObject | null | undefined
  /** Release only newly staged/unregistered resources after rejection. */
  discard(): void
}
/** Allocations remain unpublished until the host builds one complete registry
 * for NPC and Gold births. Ownership is validated only against that final universe. */
export interface PreparedGoldRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(sectors: AuthoritySectorPlacement, baseUniverse?: GoldOwnershipUniverse,
    registration?: PreparedGoldRestore['registration']): PreparedGoldRestore
  discard(): void
}
interface BirthRecord { readonly declaration: GoldBirth; readonly record: ItemRecord; readonly allocation?: StagedEntityAllocation }
interface Proof { readonly base: ItemEntity['base']; readonly item: ItemEntity['item']; readonly gold: NonNullable<ItemEntity['gold']>; readonly spell: ItemEntity['spell']; readonly itemFlags: object; readonly flags: string; readonly fields: string; readonly baseFlags: string }
interface Candidate {
  quantities: Map<string, number>; caches: Map<string, string | null>; births: Map<string, BirthRecord>; retained: Map<string, BirthRecord>; allocator: number
  allocations: StagedEntityAllocation[]; ownership: OwnershipTransaction; registration?: PreparedGoldRestore['registration']; currency?: OwnershipTransaction; sealed: boolean; applied: boolean
}
const MAX = 0x7fffffff, MAX_BIRTHS = 65536
function fail(message: string): never { throw Object.assign(new Error(`Original Gold: ${message}`), { code: 'UNSUPPORTED_OPERATION' }) }
function quantity(value: unknown): asserts value is number { if (!integer(value) || value < 0 || value > MAX) fail('quantity must be a nonnegative signed int32') }
function objectId(value: unknown): asserts value is string { if (typeof value !== 'string' || !value || value.length > 1024 || value.trim() !== value || /[\x00-\x1f\x7f]/.test(value)) fail('invalid stable object identity') }
const noRegistration = (): PreparedGoldRestore['registration'] => ({ apply() {}, rollback() {}, publish() {}, preflight() {} })
const copyBirth = (value: GoldBirth): GoldBirth => Object.freeze({ ...value, location: Object.freeze([...value.location]) as unknown as Position })
const fields = (entity: ItemEntity) => JSON.stringify([entity.base.type, entity.base.prototype, entity.item.weight, entity.item.magicWeightAdj,
  entity.item.magicTechComplexity, ...['manaStore', 'spellManaStore', 'aiAction', 'discipline'].map(key => (entity.item as unknown as Record<string, unknown>)[key]),
  entity.spell ? [...entity.spell.flags] : null, (entity.gold as unknown as { flags?: Iterable<string> })?.flags ? [...(entity.gold as unknown as { flags: Iterable<string> }).flags] : null])

/** Runtime currency retains real Gold components and cached handles. Ownership
 * alone owns parents/lists/tombstones; this service owns quantities, caches and
 * retained birth metadata, never a parallel scalar wallet. */
export default class AuthorityGold {
  readonly ownership: InventoryOwnership
  private readonly proofs = new Map<ItemEntity, Proof>()
  private readonly fixed = new Map<string, ItemRecord>()
  private readonly cacheOwners = new Map<string, AuthorityEntity>()
  private readonly recipients: ReadonlySet<string>
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Candidate>()
  private readonly pending = new Set<Candidate>()
  private readonly restoreDiscards = new Set<() => void>()
  private births = new Map<string, BirthRecord>()
  private retained = new Map<string, BirthRecord>()
  private allocator = 1
  constructor(private readonly options: AuthorityGoldOptions) {
    this.ownership = options.ownership
    const original = options.insertionProfile === 'original-grid-v1'
    if (options.template.basicPrototypeId !== 9056 || options.template.prototypeId !== 9076 ||
      !original && options.insertionProfile !== 'owned-single-cell-v1' ||
      original && (!options.originalGrid || typeof options.originalGrid.insertionHost !== 'function' || typeof options.originalGrid.validateOwnership !== 'function' || typeof options.originalGrid.stageNpcCheckWield !== 'function') ||
      !Array.isArray(options.recipientIds) || new Set(options.recipientIds).size !== options.recipientIds.length ||
      options.recipientIds.some(id => !(original ? ['Pc', 'Npc', 'Container'] : ['Pc', 'Container']).includes(this.ownership.owners.get(id)?.entity.base.type ?? '')) ||
      !Array.isArray(options.existingIds) || new Set(options.existingIds).size !== options.existingIds.length) fail('invalid reviewed Gold template/profile')
    const cacheIds = options.cacheOwnerIds
    if (cacheIds !== undefined && (!Array.isArray(cacheIds) || new Set(cacheIds).size !== cacheIds.length || cacheIds.some(id => {
      const owner = this.ownership.owners.get(id)
      return !owner || !['Pc', 'Npc'].includes(owner.entity.base.type) || !Object.hasOwn(owner.component, 'goldId')
    }) || options.recipientIds.some(id => ['Pc', 'Npc'].includes(this.ownership.owners.get(id)!.entity.base.type) && !cacheIds.includes(id)))) fail('invalid explicit Gold cache owner partition')
    this.recipients = new Set(options.recipientIds)
    for (const id of options.existingIds) {
      objectId(id); const record = this.ownership.items.get(id)
      if (!record) fail('approved initial pile is missing')
      if (cacheIds && record.initialOwner && ['Pc', 'Npc'].includes(this.ownership.owners.get(record.initialOwner)?.entity.base.type ?? '') && !cacheIds.includes(record.initialOwner)) fail('approved initial Gold holder is outside the cache partition')
      this.capture(record.entity); this.fixed.set(id, record)
    }
    this.ownership.bindGoldProfile(entity => this.reviewGold(entity), (id, holderId, draft) => {
      const candidate = this.candidate(draft)
      if (holderId && candidate.caches.get(holderId) === id) candidate.caches.set(holderId, null)
    })
    if (options.insertionProfile === 'original-grid-v1') this.ownership.bindOriginalGoldGrid(options.recipientIds, (snapshot, records) => {
      if (options.originalGrid.validateOwnership(snapshot, records) !== undefined) fail('original grid validation must finish synchronously')
    })
    for (const [id, owner] of this.ownership.owners) if ((!cacheIds || cacheIds.includes(id)) && ['Pc', 'Npc'].includes(owner.entity.base.type) && Object.hasOwn(owner.component, 'goldId')) {
      this.cacheOwners.set(id, owner.entity)
    }
    this.validateCurrent()
  }

  private capture(entity: ItemEntity): void {
    if (entity.base.type !== 'Gold' || entity.base.prototype !== 9076 || !entity.gold || !entity.item.flags || [...entity.item.flags].length ||
      (entity.item.magicTechComplexity !== undefined && entity.item.magicTechComplexity !== 0) ||
      (entity.item.magicWeightAdj !== undefined && entity.item.magicWeightAdj !== 0) ||
      ['manaStore', 'spellManaStore', 'aiAction', 'discipline'].some(key => { const value = (entity.item as unknown as Record<string, unknown>)[key]; return value !== undefined && value !== 0 }) ||
      entity.spell && [...entity.spell.flags].length) fail('unreviewed Gold component/effects')
    quantity(entity.gold.quantity)
    this.proofs.set(entity, { base: entity.base, item: entity.item, gold: entity.gold, spell: entity.spell, itemFlags: entity.item.flags,
      flags: JSON.stringify([...entity.item.flags]), fields: fields(entity), baseFlags: JSON.stringify([...entity.base.flags].filter(flag => !['Inventory', 'Destroyed'].includes(flag))) })
  }

  reviewGold(entity: ItemEntity): boolean {
    const proof = this.proofs.get(entity)
    return !!proof && entity.base === proof.base && entity.item === proof.item && entity.gold === proof.gold && entity.spell === proof.spell &&
      entity.item.flags === proof.itemFlags && JSON.stringify([...entity.item.flags]) === proof.flags && fields(entity) === proof.fields &&
      JSON.stringify([...entity.base.flags].filter(flag => !['Inventory', 'Destroyed'].includes(flag))) === proof.baseFlags
  }

  private ownerId(id: string): string { return id === this.ownership.actor.id ? this.ownership.actor.sourcePath : id }
  private records(candidate?: Candidate): Map<string, ItemRecord> { return new Map([...this.fixed, ...[...(candidate?.births ?? this.births)].map(([id, birth]) => [id, birth.record] as const)]) }
  private cacheValue(id: string, candidate?: Candidate): string | null {
    if (candidate) return candidate.caches.get(id) ?? null
    const owner = this.cacheOwners.get(id)
    if (!owner?.critter || this.ownership.owners.get(id)?.component !== owner.critter || owner.map.entityManager.entities.get(owner.id) !== owner || !Object.hasOwn(owner.critter, 'goldId')) fail('critter Gold cache is absent or its identity changed')
    const value = (owner.critter as unknown as { goldId: unknown }).goldId
    if (value !== null) objectId(value)
    return value
  }

  private selected(id: string, draft?: ScriptTransactionDraft): OriginalGoldPile | null {
    id = this.ownerId(id)
    const candidate = draft ? this.candidates.get(draft) : undefined, records = this.records(candidate)
    const owner = this.ownership.owners.get(id)
    if (!owner) fail('currency target has no reviewed immediate inventory')
    let pileId: string | null
    if (owner.entity.base.type === 'Container') {
      const first = this.ownership.ownedEntries(id, draft).find(row => this.ownership.itemView(row.id, draft)?.entity.base.type === 'Gold' && this.ownership.itemView(row.id, draft)?.entity.base.prototype === 9076)
      pileId = first?.id ?? null
    } else {
      if (!this.cacheOwners.has(id)) fail('critter Gold cache is unknown')
      pileId = this.cacheValue(id, candidate)
    }
    if (pileId === null) return null
    const record = records.get(pileId), view = this.ownership.itemView(pileId, draft)
    if (!record || !this.reviewGold(record.entity) || !view || view.destroyed || view.parent !== id || this.ownership.ownedEntries(id, draft).filter(row => row.id === pileId).length !== 1) fail('cached Gold handle is stale or not reciprocally owned')
    const value = candidate?.quantities.get(pileId) ?? record.entity.gold!.quantity; quantity(value)
    return Object.freeze({ id: pileId, ownerId: id, quantity: value })
  }

  amount(id: string, draft?: ScriptTransactionDraft): number {
    objectId(id)
    const candidate = draft ? this.candidates.get(draft) : undefined, direct = this.records(candidate).get(id)
    if (direct) { if (!this.reviewGold(direct.entity) || direct.entity.sourcePath !== id) fail('Gold instance identity changed'); const value = candidate?.quantities.get(id) ?? direct.entity.gold!.quantity; quantity(value); return value }
    return this.selected(id, draft)?.quantity ?? 0
  }

  /** Undefined means unrelated content; retained inactive births are hidden
   * from host object lookup while their stable instances remain allocated. */
  isActive(id: string, draft?: ScriptTransactionDraft): boolean | undefined {
    const candidate = draft ? this.candidates.get(draft) : undefined
    if (this.fixed.has(id)) return true
    if ((candidate?.retained ?? this.retained).has(id)) return (candidate?.births ?? this.births).has(id)
    return undefined
  }

  hasPendingRegistrations(draft: ScriptTransactionDraft): boolean { return !!this.candidates.get(draft)?.allocations.length }

  private candidate(draft: ScriptTransactionDraft): Candidate {
    let candidate = this.candidates.get(draft)
    if (candidate) { if (candidate.sealed) fail('currency draft sealed'); return candidate }
    this.validateCurrent()
    candidate = { quantities: new Map([...this.records()].map(([id, record]) => [id, record.entity.gold!.quantity])),
      caches: new Map([...this.cacheOwners].map(([id]) => [id, this.cacheValue(id)])), births: new Map(this.births), retained: new Map(this.retained), allocator: this.allocator,
      allocations: [], ownership: this.ownership.coordinateGoldDraft(draft), sealed: false, applied: false }
    this.candidates.set(draft, candidate)
    this.pending.add(candidate)
    const pending = candidate
    let registrationApplied = false, ownershipApplied = false, currencyApplied = false
    const preflightRollback = () => {
      if (!registrationApplied && !ownershipApplied && !currencyApplied) return
      // Check the entire coordinated group before restoring any reference.
      // Otherwise a superseded inventory/registry could reject only after the
      // independent quantity, cache or allocator writes had already rewound.
      pending.registration!.preflight()
      if (currencyApplied) pending.currency!.preflight(true)
      if (ownershipApplied) pending.ownership.preflight(true)
    }
    const rollback = () => {
      if (!registrationApplied && !ownershipApplied && !currencyApplied) return
      preflightRollback()
      if (currencyApplied) { pending.currency!.rollback(); currencyApplied = false }
      if (ownershipApplied) { pending.ownership.rollback(); ownershipApplied = false }
      if (registrationApplied) { pending.registration!.rollback(); registrationApplied = false }
      pending.applied = false
    }
    draft.enlist({ apply: () => {
      if (!pending.sealed || !pending.currency || !pending.registration) fail('currency draft not finalized')
      pending.registration.preflight()
      try {
        pending.registration.apply(); registrationApplied = true
        pending.ownership.apply(); ownershipApplied = true
        pending.currency.apply(); currencyApplied = true
        this.validateCurrent(); pending.applied = true
      } catch (error) { rollback(); throw error }
    }, rollback, preflightRollback, publish: () => { pending.registration?.publish(); this.pending.delete(pending) }, discard: () => this.discard(pending) })
    return candidate
  }

  private discard(candidate: Candidate): void {
    for (const allocation of candidate.allocations) if (this.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !== allocation.entity) {
      this.proofs.delete(allocation.entity as unknown as ItemEntity); allocation.dispose()
    }
    this.pending.delete(candidate)
  }

  private create(amount: number, ownerId: string, draft: ScriptTransactionDraft): string {
    quantity(amount); const candidate = this.candidate(draft), owner = this.ownership.owners.get(ownerId)
    if (!owner || !this.recipients.has(ownerId) || candidate.births.size >= MAX_BIRTHS) fail('Gold recipient has no declared owned insertion profile or birth limit is unavailable')
    const map = owner.entity.map, location = position(owner.entity), mapId = authorityMapId(map)
    if (!mapId || !map.getTile(...location)?.type) fail('Gold recipient geometry unavailable')
    // Exact replay of an older allocator reuses the retained instance only
    // when its immutable birth declaration matches. A changed branch skips
    // that identity; a different birth never steals a retained object handle.
    while (candidate.retained.has(`authority:gold:${candidate.allocator}`)) {
      const id = `authority:gold:${candidate.allocator}`, retained = candidate.retained.get(id)!
      if (!candidate.births.has(id) && retained.declaration.mapId === mapId && retained.declaration.location.every((value, index) => value === location[index])) {
        candidate.allocator++; candidate.births.set(id, retained); candidate.quantities.set(id, amount)
        this.ownership.stageGoldBirth(retained.record, draft); return id
      }
      candidate.allocator++
    }
    if (candidate.allocator > MAX_BIRTHS) fail('retained Gold identity limit reached')
    const sequence = candidate.allocator++, id = `authority:gold:${sequence}`
    const raw = structuredClone(this.options.template.raw) as Record<string, unknown>
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('invalid Gold birth template')
    raw.Base = { ...(raw.Base as object ?? {}), prototype: 9076, location: [...location], offset: [0, 0] }
    raw.Item = { ...(raw.Item as object ?? {}), parent: null, invLocation: 0 }
    raw.Gold = { ...(raw.Gold as object ?? {}), quantity: amount }
    const allocation = this.options.factory.stageEntity(id, raw), entity = allocation.entity as unknown as ItemEntity
    Object.defineProperty(entity, 'sourcePath', { value: id, writable: true, configurable: true, enumerable: true })
    Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
    try {
      this.capture(entity)
      const record = this.ownership.goldRecord(entity), birth = { declaration: copyBirth({ id, sequence, prototypeId: 9076, mapId, location }), record, allocation }
      candidate.allocations.push(allocation); candidate.births.set(id, birth); candidate.retained.set(id, birth); candidate.quantities.set(id, amount)
      this.ownership.stageGoldBirth(record, draft)
      return id
    } catch (error) { this.proofs.delete(entity); allocation.dispose(); throw error }
  }

  private insertCreated(id: string, ownerId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): { ok: boolean } {
    const candidate = this.candidate(draft), record = this.records(candidate).get(id)!
    return transferOriginalWholeItem({ guard: action => draft.guard(action), parent: item => this.ownership.itemView(item, draft)!.parent,
      invoke: request => this.options.invokeHook(request.attachmentPoint, request.attacheeId, request.triggererId, request.extraObjectId, draft, invocation),
      checkRemove: () => fail('created Gold unexpectedly became held before Get'),
      checkInsert: (_item, recipient) => {
        const owner = this.ownership.owners.get(recipient)
        if (!owner || !this.recipients.has(recipient)) return { code: 2 }
        if (this.options.insertionProfile === 'original-grid-v1') {
          const source = this.options.originalGrid.insertionHost(id, recipient, draft)
          if (!source || source.itemId !== id || source.itemType !== 'Gold' || source.holderType !== owner.entity.base.type) fail('original Gold insertion source identity changed')
          return checkOriginalInventoryInsertion({ itemId: source.itemId, itemType: source.itemType, holderType: source.holderType,
            keyRingPresent: () => source.keyRingPresent(), readCurrentWeight: () => source.readCurrentWeight(),
            readIncomingWeight: () => source.readIncomingWeight(), readCarryCapacity: () => source.readCarryCapacity(),
            readMagicTechComplexity: () => source.readMagicTechComplexity(), readBackgroundId: () => source.readBackgroundId(),
            findMatchingStack: () => {
              // A null CRITTER_GOLD cache must not hide an existing matching
              // inventory pile. Native merges and destroys the incoming object;
              // that low-level lifecycle path is outside this insertion host.
              if (source.findMatchingStack() !== null) fail('matching Gold stack requires reviewed native merge')
              return null
            }, readEntries: () => source.readEntries(), readIncomingFootprint: () => source.readIncomingFootprint() })
        }
        const code = this.ownership.goldInsertionCode(recipient, draft)
        if (code) return { code }
        const entries = this.ownership.ownedEntries(recipient, draft), used = new Set(entries.map(row => row.slot)), limit = owner.entity.base.type === 'Container' ? 960 : 120
        // Explicit owned list-cell policy. This is not original icon/grid
        // placement; undeclared/source recipients have no fallback.
        let slot = 0; while (used.has(slot)) slot++
        return slot >= limit ? { code: 2 } : { code: 0, inventoryLocation: slot }
      },
      remove: () => fail('unexpected held Gold removal'), pickup() {},
      insert: (item, recipient, slot) => {
        if (this.selected(recipient, draft)) fail('new Gold requires reviewed normal stack merge before insertion')
        if (this.options.insertionProfile === 'original-grid-v1') {
          this.ownership.stageGoldTransfer(item, recipient, this.ownership.ownedEntries(recipient, draft).length, draft, slot)
        } else this.ownership.stageGoldTransfer(item, recipient, slot, draft)
        if (this.cacheOwners.has(recipient)) candidate.caches.set(recipient, item)
        if (this.options.insertionProfile === 'original-grid-v1' && this.ownership.owners.get(recipient)?.entity.base.type === 'Npc' &&
          this.options.originalGrid.stageNpcCheckWield(recipient, draft, invocation) !== undefined) fail('NPC insertion maintenance must finish synchronously')
        const result = this.options.invokeHook(21, item, recipient, null, draft, invocation)
        if (typeof result !== 'boolean') fail('InsertItem21 returned asynchronously')
      }, cancelDecay() {}, scheduleDecay() {} }, record.entity.sourcePath, ownerId)
  }

  transfer(fromId: string, toId: string, amount: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    draft.guard(() => {
      quantity(amount); if (amount === 0) return
      fromId = this.ownerId(fromId); toId = this.ownerId(toId)
      const candidate = this.candidate(draft)
      const result = stageOriginalGoldTransfer({ guard: action => draft.guard(action), readPile: id => this.selected(id, draft),
        invoke: request => this.options.invokeHook(21, request.attacheeId, request.triggererId, null, draft, invocation),
        setQuantity: (id, value) => { quantity(value); candidate.quantities.set(id, value) },
        destroy: id => this.options.lifecycle().destroy(id, draft, invocation),
        recipientPose: id => { const owner = this.ownership.owners.get(id); if (!owner) fail('unknown Gold recipient'); return { mapId: authorityMapId(owner.entity.map)!, location: position(owner.entity) } },
        create: request => { const id = this.create(request.quantity, toId, draft); return { id, quantity: request.quantity } },
        transferCreatedGold: id => this.insertCreated(id, toId, draft, invocation) }, { fromId, toId, amount })
      if (result.kind === 'insufficient-funds') fail('insufficient real Gold')
      // Native Destroy2 veto can continue credit. A purchase transfer is a
      // supported conserving operation, so reject that candidate atomically.
      if (result.kind === 'staged' && result.debit.sourcePile.quantity === amount && !this.ownership.isDestroyed(result.debit.sourcePile.id, draft)) fail('Gold debit was vetoed')
    })
  }

  adjust(id: string, delta: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    draft.guard(() => {
      if (!integer(delta) || delta < -MAX || delta > MAX) fail('unsupported signed Gold adjustment')
      if (delta === 0) return
      id = this.ownerId(id); const candidate = this.candidate(draft), selected = this.selected(id, draft)
      if (delta > 0) {
        if (selected) { quantity(selected.quantity + delta); candidate.quantities.set(selected.id, selected.quantity + delta) }
        else { const created = this.create(delta, id, draft); if (!this.insertCreated(created, id, draft, invocation).ok) fail('created Gold insertion was vetoed') }
      } else {
        const amount = -delta
        if (!selected || selected.quantity < amount) return // native failed debit result is ignored by opcode35
        if (selected.quantity === amount) this.options.lifecycle().destroy(selected.id, draft, invocation)
        else candidate.quantities.set(selected.id, selected.quantity - amount)
      }
    })
  }

  finalizeDraft(draft: ScriptTransactionDraft): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || candidate.sealed) return
    const changed = [...candidate.quantities].some(([id, value]) => this.records().get(id)?.entity.gold?.quantity !== value) ||
      [...candidate.caches].some(([id, value]) => this.cacheValue(id) !== value) || candidate.births.size !== this.births.size
    if (changed) this.ownership.markGoldInventoryChanged(draft)
    candidate.registration = candidate.allocations.length ? this.options.factory.prepareStagedEntities(candidate.allocations) : noRegistration()
    candidate.currency = this.currencyTransaction(candidate)
    candidate.sealed = true
  }

  private currencyTransaction(candidate: Pick<Candidate, 'quantities' | 'caches' | 'births' | 'retained' | 'allocator'>): OwnershipTransaction {
    const writes: OwnWrite[] = [], records = this.records(candidate as Candidate)
    const identities = [...records].map(([id, record]) => ({ id, record, ecsId: record.entity.id }))
    const owners = [...this.cacheOwners].map(([id, entity]) => ({ id, entity, component: entity.critter }))
    for (const [id, value] of candidate.quantities) { const record = records.get(id); if (!record || !this.reviewGold(record.entity)) fail('unknown Gold quantity'); quantity(value); writes.push([record.entity.gold!, 'quantity', value]) }
    for (const [id, value] of candidate.caches) { const owner = this.cacheOwners.get(id); if (!owner?.critter) fail('unknown Gold cache owner'); writes.push([owner.critter, 'goldId', value]) }
    writes.push([this, 'births', candidate.births], [this, 'retained', candidate.retained], [this, 'allocator', candidate.allocator])
    return prepareExactWrites(writes, () => {
      for (const { id, record, ecsId } of identities) if (!this.reviewGold(record.entity) || record.entity.id !== ecsId || record.entity.sourcePath !== id ||
        !sameAuthorityWorld(this.ownership.bindingMap, record.entity.map) || record.entity.map.entityManager.entities.get(ecsId) !== record.entity) fail('Gold component identity changed')
      for (const { id, entity, component } of owners) if (entity.critter !== component || this.ownership.owners.get(id)?.component !== component ||
        entity.map.entityManager.entities.get(entity.id) !== entity) fail('Gold cache owner identity changed')
    }, () => this.validateCurrent())
  }

  validateCurrent(): void {
    this.ownership.validateCurrent()
    for (const [id, record] of this.records()) {
      if (!this.reviewGold(record.entity) || this.ownership.items.get(id) !== record || record.entity.map.entityManager.entities.get(record.entity.id) !== record.entity) fail('Gold instance identity changed')
      quantity(record.entity.gold!.quantity)
    }
    for (const id of this.cacheOwners.keys()) this.selected(id)
    for (const [id, birth] of this.retained) if (!this.births.has(id)) {
      const entity = birth.record.entity as ItemEntity & { authorityGoldActive?: boolean }
      if (!this.reviewGold(entity) || entity.sourcePath !== id || entity.map.entityManager.entities.get(entity.id) !== entity ||
        entity.authorityGoldActive !== false || entity.item.parent !== null || this.ownership.items.has(id) ||
        (entity.map.getTile(...position(entity))?.Gold as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== undefined) fail('inactive retained Gold reentered the world')
    }
  }

  checkpoint(): GoldSnapshot {
    this.validateCurrent()
    return { version: 1, allocator: this.allocator, births: [...this.births.values()].map(value => copyBirth(value.declaration)).sort((a, b) => a.sequence - b.sequence),
      quantities: [...this.records()].map(([id, record]) => ({ id, quantity: record.entity.gold!.quantity })).sort((a, b) => a.id.localeCompare(b.id)),
      caches: [...this.cacheOwners].map(([id]) => ({ id, goldId: this.cacheValue(id) })).sort((a, b) => a.id.localeCompare(b.id)) }
  }

  prepareRestore(value: unknown, ownershipValue: unknown, sectors: AuthoritySectorPlacement): PreparedGoldRestore {
    const resources = this.stageRestore(value, ownershipValue)
    try { return resources.prepare(sectors) } catch (error) { resources.discard(); throw error }
  }

  /** Prepare allocations first; a world restore can include NPC owners/items
   * and Gold in the same Manager batch before validating any ownership. */
  stageRestore(value: unknown, ownershipValue: unknown): PreparedGoldRestoreResources {
    this.validateCurrent()
    if (!exactKeys(ownershipValue, ['owners', 'items', 'destroyed']) || !Array.isArray(ownershipValue.owners) || !Array.isArray(ownershipValue.items) || !Array.isArray(ownershipValue.destroyed)) fail('invalid ownership checkpoint')
    const ownership = ownershipValue as unknown as OwnershipSnapshot
    if (!exactKeys(value, ['version', 'allocator', 'births', 'quantities', 'caches']) || value.version !== 1 || !integer(value.allocator) || value.allocator < 1 || value.allocator > MAX_BIRTHS + 1 ||
      !Array.isArray(value.births) || value.births.length > MAX_BIRTHS || !Array.isArray(value.quantities) || !Array.isArray(value.caches)) fail('invalid Gold checkpoint')
    const births = new Map<string, BirthRecord>(), retained = new Map(this.retained), allocations: StagedEntityAllocation[] = []
    const discard = () => { for (const allocation of allocations) if (this.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !== allocation.entity) { this.proofs.delete(allocation.entity as unknown as ItemEntity); allocation.dispose() }; this.restoreDiscards.delete(discard) }
    this.restoreDiscards.add(discard)
    try {
      for (const row of value.births) {
        if (!exactKeys(row, ['id', 'sequence', 'prototypeId', 'mapId', 'location']) || !integer(row.sequence) || row.sequence < 1 || row.sequence >= value.allocator || row.id !== `authority:gold:${row.sequence}` || row.prototypeId !== 9076 ||
          typeof row.mapId !== 'string' || !validPosition(row.location) || births.has(row.id)) fail('invalid Gold birth declaration')
        const map = authorityMaps(this.ownership.bindingMap).find(map => authorityMapId(map) === row.mapId)
        if (!map || !map.getTile(...row.location)?.type || row.location[0] < 0 || row.location[1] < 0 || row.location[0] >= map.width * 64 || row.location[1] >= map.height * 64) fail('Gold birth map/geometry unavailable')
        const declaration = copyBirth(row as unknown as GoldBirth), existing = retained.get(row.id)
        if (existing) {
          if (JSON.stringify(existing.declaration) !== JSON.stringify(declaration)) fail('retained Gold birth identity changed')
          births.set(row.id, existing)
        } else {
          const raw = structuredClone(this.options.template.raw) as Record<string, unknown>
          raw.Base = { ...(raw.Base as object ?? {}), prototype: 9076, location: [...row.location], offset: [0, 0] }
          raw.Item = { ...(raw.Item as object ?? {}), parent: null, invLocation: 0 }; raw.Gold = { ...(raw.Gold as object ?? {}), quantity: 1 }
          const allocation = this.options.factory.stageEntity(row.id, raw), entity = allocation.entity as unknown as ItemEntity
          Object.defineProperty(entity, 'sourcePath', { value: row.id, writable: true, configurable: true, enumerable: true }); Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
          allocations.push(allocation); this.capture(entity)
          const birth = { declaration, record: this.ownership.goldRecord(entity), allocation }; births.set(row.id, birth); retained.set(row.id, birth)
        }
      }
      const records = new Map([...this.fixed, ...[...births].map(([id, birth]) => [id, birth.record] as const)]), quantities = new Map<string, number>(), caches = new Map<string, string | null>()
      for (const row of value.quantities) {
        if (!exactKeys(row, ['id', 'quantity']) || typeof row.id !== 'string' || !records.has(row.id) || quantities.has(row.id)) fail('invalid Gold quantity set')
        quantity(row.quantity)
        if (row.quantity === 0 && ownership.items.find(item => item?.id === row.id)?.parent !== null) fail('held Gold cannot have zero quantity')
        quantities.set(row.id, row.quantity)
      }
      if (quantities.size !== records.size) fail('omitted Gold quantity')
      for (const row of value.caches) {
        if (!exactKeys(row, ['id', 'goldId']) || typeof row.id !== 'string' || !this.cacheOwners.has(row.id) || caches.has(row.id)) fail('invalid Gold cache set')
        if (row.goldId !== null) {
          if (typeof row.goldId !== 'string' || !records.has(row.goldId) || ownership.destroyed.some(item => item.id === row.goldId) ||
            ownership.items.find(item => item.id === row.goldId)?.parent !== row.id || ownership.owners.find(owner => owner.id === row.id)?.items.filter(item => item.id === row.goldId).length !== 1) fail('saved cached Gold is not reciprocally owned')
        }
        caches.set(row.id, row.goldId as string | null)
      }
      if (caches.size !== this.cacheOwners.size) fail('omitted Gold cache owner')
      const state = { quantities, caches, births, retained, allocator: value.allocator }
      const changed = JSON.stringify({ quantities: [...quantities], caches: [...caches], births: [...births.keys()] }) !== JSON.stringify({ quantities: [...this.records()].map(([id, record]) => [id, record.entity.gold!.quantity]), caches: [...this.cacheOwners].map(([id]) => [id, this.cacheValue(id)]), births: [...this.births.keys()] })
      let consumed = false
      const getObject: PreparedGoldRestore['getObject'] = id => {
        const record = records.get(id)
        if (!record) return retained.has(id) ? null : undefined
        const destroyed = ownership.destroyed.find(row => row.id === id)
        return Object.freeze({ id, type: 'Gold', prototype: 9076, location: [...(destroyed?.location ?? record.initialLocation!)] as Position,
          mapId: destroyed?.mapId ?? authorityMapId(record.initialMap)! })
      }
      return { allocations: Object.freeze([...allocations]), discard: () => { consumed = true; discard() },
        prepare: (sectors, baseUniverse, registration) => {
          if (consumed) fail('restore resources were already consumed')
          consumed = true
          try {
            this.validateCurrent()
            for (const [id] of births) {
              const item = ownership.items.find(row => row?.id === id)
              if (!item) fail('born Gold is omitted from ownership')
              if (item.parent !== null) {
                const owner = (baseUniverse?.owners ?? this.ownership.owners).get(item.parent), type = owner?.entity.base.type
                const entries = ownership.owners.find(row => row?.id === item.parent)?.items
                const entry = Array.isArray(entries) ? entries.find(row => row?.id === id) : undefined
                if (!this.recipients.has(item.parent) || !(this.options.insertionProfile === 'original-grid-v1' ? ['Pc', 'Npc', 'Container'] : ['Pc', 'Container']).includes(type ?? '') || !entry || !integer(entry.slot) ||
                  entry.slot < 0 || entry.slot >= (this.options.insertionProfile === 'original-grid-v1' ? 1024 : type === 'Container' ? 960 : 120)) fail('born Gold ownership has no reachable declared insertion slot')
              }
            }
            const baseRecords = baseUniverse?.records ?? this.ownership.items
            const universe: GoldOwnershipUniverse = { ...(baseUniverse?.owners ? { owners: baseUniverse.owners } : {}),
              ...(baseUniverse?.generated ? { generated: baseUniverse.generated } : {}),
              records: new Map([...baseRecords].filter(([, record]) => !record.dynamicGold).concat([...births].map(([id, birth]) => [id, birth.record] as [string, ItemRecord]))),
              retained: new Map([...[...(baseUniverse?.retained ?? new Map())].filter(([, record]) => !record.dynamicGold), ...[...retained].map(([id, birth]) => [id, birth.record] as [string, ItemRecord])]) }
            const candidateRegistration = registration ?? (allocations.length ? this.options.factory.prepareStagedEntities(allocations) : noRegistration())
            return { universe, registration: candidateRegistration,
              ownership: this.ownership.validateCheckpoint(ownership, sectors, universe, changed), currency: this.currencyTransaction(state), discard,
              getObject }
          } catch (error) { discard(); throw error }
        } }
    } catch (error) { discard(); throw error }
  }

  clear(): void {
    for (const candidate of this.pending) this.discard(candidate)
    for (const discard of this.restoreDiscards) discard()
    this.proofs.clear(); this.fixed.clear(); this.cacheOwners.clear(); this.births.clear(); this.retained.clear()
  }
}
