// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership, {
  prepareExactWrites,
  readOwnershipTerrainFlags,
  readInventoryUnmanagedInitialAmmo,
  readInventoryUnmanagedInitialAmmoActor,
  readInventoryOwnershipRestoreItemMembership,
  type GoldOwnershipUniverse,
  type ItemRecord,
  type OwnerRecord,
  type OwnershipTerrainFlags,
  type OwnershipTransaction,
} from './InventoryOwnership'
import AuthorityItemTransactions, { assertAuthorityItemLifecycleTransactions } from './AuthorityItemTransactions'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import type OriginalAmmoSource from './OriginalAmmoSource'
import type {
  OriginalAmmoSourceMember,
  OriginalAmmoSourceReading,
  OriginalAmmoPhysicalConstruction,
} from './OriginalAmmoSource'
import type AuthorityItemBirths from './AuthorityItemBirths'
import type AuthorityNpcBirths from './AuthorityNpcBirths'
import type AuthorityOriginalAmmunitionNative from './AuthorityOriginalAmmunitionNative'
import type {
  OriginalAmmoItemBirthMember,
  OriginalAmmoItemBirthMemberReading,
  OriginalPreparingAmmoItemBirthRecord,
  PreparedItemBirthRestore,
} from './AuthorityItemBirths'
import { position } from './AuthorityTypes'
import { authorityMapId } from './AuthorityWorldScope'
import {
  consumeOriginalAmmo,
  transferOriginalAmmo,
  originalAmmoObject,
  originalAmmoQuantity,
  ORIGINAL_AMMO_TYPES,
  type OriginalAmmoReadHost,
  type OriginalAmmunitionHost,
  type OriginalAmmoType,
} from '../trade/OriginalAmmunition'
import type { AuthorityEntity, ItemEntity, OwnWrite } from './AuthorityTypes'
import {
  allocationFor,
  ammoQuantityValue,
  apply,
  assertDraft,
  cacheValue,
  captureLease,
  definingBirthReaders,
  definingNativeBindingMethods,
  restoreWeights,
  sameCache,
  savedChanges,
  savedFreeze,
  savedGet,
  savedImage,
  savedMapEach,
  savedProxy,
  savedRef,
  savedSetSize,
  savedSize,
  savedWeakGet,
  savedWeakRef,
  savedWeakSet,
  sourceDefiningMethods,
  unavailable,
  type ActorBinding,
  type AuthorityAmmoCopyConstruction,
  type AuthorityAmmoNativeBindings,
  type AuthorityAmmoOptions,
  type AuthorityAmmoRestoreContext,
  type AuthorityAmmoRestoreWeight,
  type AuthorityAmmoSavedChange,
  type AuthorityAmmoSourceProjection,
  type CacheValue,
  type Candidate,
  type ItemBinding,
  type PreparedAuthorityAmmoRestore,
  type PreparingAmmoIdentity,
  type PreparingAmmoRecord,
  type RestoreMetadataScope,
  type RestoreWeightProof,
  type SavedChangeProof,
  type Slot,
  type State,
} from './ammo/support'
import {
  _p_restoreItemMetadata as __p_restoreItemMetadataImpl,
  _p_itemIdentity as __p_itemIdentityImpl,
  _p_actorIdentity as __p_actorIdentityImpl,
  _p_reference as __p_referenceImpl,
  reviewAmmo as _reviewAmmoImpl,
  _p_metadataDraft as __p_metadataDraftImpl,
  _p_preparingIdentity as __p_preparingIdentityImpl,
  _p_prepareBirthRecord as __p_prepareBirthRecordImpl,
  _p_candidate as __p_candidateImpl,
  _p_prepareMetadata as __p_prepareMetadataImpl,
  quantity as _quantityImpl,
  cachedAmmo as _cachedAmmoImpl,
  _p_removePhysicalCache as __p_removePhysicalCacheImpl,
  _p_observe as __p_observeImpl,
  _p_host as __p_hostImpl,
  consume as _consumeImpl,
  transfer as _transferImpl,
  sourceProjection as _sourceProjectionImpl,
  readSourceProjection as _readSourceProjectionImpl,
  prepareCopiedAmmoRecord as _prepareCopiedAmmoRecordImpl,
  copyConstruction as _copyConstructionImpl,
  readCopyConstruction as _readCopyConstructionImpl,
  _p_savedImage as __p_savedImageImpl,
  _p_savedIdle as __p_savedIdleImpl,
  _p_savedHint as __p_savedHintImpl,
  _p_weightScope as __p_weightScopeImpl,
  _p_prepareWorld as __p_prepareWorldImpl,
  snapshot as _snapshotImpl,
  dispose as _disposeImpl,
} from './ammo/methods-1'
export {
  type AmmoSnapshot,
  type AuthorityAmmoCopyConstruction,
  type AuthorityAmmoCopyReading,
  type AuthorityAmmoNativeBindings,
  type AuthorityAmmoOptions,
  type AuthorityAmmoRestoreContext,
  type AuthorityAmmoRestoreWeight,
  type AuthorityAmmoRestoreWeightContext,
  type AuthorityAmmoSavedChange,
  type AuthorityAmmoSourceProjection,
  type AuthorityAmmoSourceReading,
  type PreparedAuthorityAmmoRestore,
} from './ammo/support'

export default class AuthorityAmmo {
  _p_closed = false
  _p_generation = 0
  _p_restoreWeightSerial = 0
  _p_items = new Map<string, ItemBinding>()
  _p_actors = new Map<string, ActorBinding>()
  _p_itemEntities = new WeakMap<ItemEntity, ItemBinding>()
  _p_actorEntities = new WeakMap<AuthorityEntity, ActorBinding>()
  readonly _p_preparingRecords = new WeakMap<ItemEntity, PreparingAmmoIdentity>()
  readonly _p_restoreRecords = new Map<StagedEntityRegistration, Map<string, PreparingAmmoIdentity>>()
  readonly _p_drafts = new WeakMap<ScriptTransactionDraft, Candidate>()
  readonly _p_pending = new Set<Candidate>()
  readonly _p_restoreMetadata = new Set<WeakRef<RestoreMetadataScope>>()
  _p_state: State = { quantities: new Map(), caches: new Map() }
  readonly _p_options: AuthorityAmmoOptions
  _p_native: Readonly<AuthorityAmmoNativeBindings> | undefined
  _p_nativeService: AuthorityOriginalAmmunitionNative | null = null
  _p_bindingNative = false
  constructor(options: AuthorityAmmoOptions) {
    assertAuthorityItemLifecycleTransactions(options.transactions, options.ownership)
    if (
      types.isProxy(options.manager) ||
      !(options.manager instanceof Manager) ||
      types.isProxy(options.engine) ||
      !(options.engine instanceof ScriptEngine) ||
      options.ownership.bindingMap.entityManager !== options.manager ||
      options.transactions.ownership !== options.ownership ||
      options.transactions.factory !== options.manager
    )
      unavailable('same genuine item coordinator/Manager/Script engine required')
    apply(sourceDefiningMethods().bindings, options.source, [options.ownership, options.manager])
    const native = options.native
    this._p_options = Object.freeze({
      ...options,
      existingIds: Object.freeze([...options.existingIds]),
      cacheActorIds: Object.freeze([...options.cacheActorIds]),
      native: native
        ? Object.freeze({
            objectType: native.objectType.bind(native),
            pcLeader: native.pcLeader.bind(native),
            weaponAmmoType: native.weaponAmmoType.bind(native),
            weaponAmmoConsumption: native.weaponAmmoConsumption.bind(native),
            containerAmmo: native.containerAmmo.bind(native),
            multiplayerClient: native.multiplayerClient.bind(native),
            invokeInsert: native.invokeInsert.bind(native),
            inventoryChanged: native.inventoryChanged.bind(native),
            ...(native.transferCreated ? { transferCreated: native.transferCreated.bind(native) } : {}),
          })
        : undefined,
    })
    this._p_native = this._p_options.native
    if (
      new Set(options.existingIds).size !== options.existingIds.length ||
      new Set(options.cacheActorIds).size !== options.cacheActorIds.length
    )
      unavailable('duplicate declared partition')
    const quantities = new Map<string, number>(),
      caches = new Map<string, ReadonlyMap<Slot, CacheValue>>()
    for (const id of options.existingIds) {
      const entity = options.ownership.items.get(id)?.entity
      if (!entity || !entity.ammo) unavailable('declared Ammo is absent from actual Ownership')
      const source = apply(sourceDefiningMethods().capture, options.source, [entity]) as OriginalAmmoSourceMember,
        facts = apply(sourceDefiningMethods().read, options.source, [source, entity]) as OriginalAmmoSourceReading
      ammoQuantityValue(entity.ammo.quantity)
      const reference = apply(allocationFor, options.references, [entity]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      if (!reference || reference.actor !== entity || !reference.row.active || reference.row.type !== 'Ammo')
        unavailable('actual current Reference allocation is unavailable')
      const binding: ItemBinding = {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        item: entity.item,
        ammo: entity.ammo,
        prototypeId: entity.base.prototype,
        type: facts.type,
        source,
        lease: apply(captureLease, options.manager, [entity as unknown as Entity]),
        reference: reference.row,
        active: true,
      }
      this._p_items.set(id, binding)
      this._p_itemEntities.set(entity, binding)
      quantities.set(id, entity.ammo.quantity)
    }
    for (const id of options.cacheActorIds) {
      const record = options.ownership.owners.get(id),
        entity = record?.entity
      if (
        !entity ||
        !entity.critter ||
        !['Pc', 'Npc'].includes(entity.base.type) ||
        record!.component !== entity.critter
      )
        unavailable('cache actor is not an actual inventory actor')
      const actor = {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        type: entity.base.type,
        prototypeId: entity.base.prototype,
        critter: entity.critter,
        active: true,
        lease: apply(captureLease, options.manager, [entity as unknown as Entity]),
      }
      this._p_actors.set(id, actor)
      this._p_actorEntities.set(entity, actor)
      caches.set(
        id,
        new Map(ORIGINAL_AMMO_TYPES.map(row => [row.cacheProperty, cacheValue(entity.critter!, row.cacheProperty)])),
      )
    }
    this._p_state = { quantities, caches }
    options.ownership.bindAmmoProfile(
      entity => this.reviewAmmo(entity),
      (id, draft) => this.quantity(id, draft),
      (id, holder, draft) => this._p_removePhysicalCache(id, holder, draft),
      (entity, draft, universe, savedWeight) => {
        const binding = this._p_itemEntities.get(entity)
        if (!binding) {
          const row = this._p_preparingRecords.get(entity) ?? unavailable('unbound Ammo weight allocation')
          this._p_preparingIdentity(row)
          if (draft && row.draft?.deref() !== draft) unavailable('preparing Ammo has no weight role in this draft')
          const weight = apply(
            sourceDefiningMethods().pendingWeight,
            this._p_options.source,
            savedWeight === undefined ? [entity, universe, draft] : [entity, universe, draft, savedWeight],
          ) as number
          this._p_preparingIdentity(row)
          return weight
        }
        this._p_itemMetadata(binding)
        const weight = apply(
          sourceDefiningMethods().weight,
          this._p_options.source,
          savedWeight === undefined
            ? [binding.source, entity, universe, draft]
            : [binding.source, entity, universe, draft, savedWeight],
        ) as number
        this._p_itemMetadata(binding)
        return weight
      },
      this,
    )
    this.validateCurrent()
  }
  /** Private lifetime/tuple only; no Source supplier or execution grant. */
  static assertNativeMetadata(owner: unknown, ownership: InventoryOwnership, source: OriginalAmmoSource): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_open()
    if (owner._p_options.ownership !== ownership || owner._p_options.source !== source)
      unavailable('native Ammo metadata belongs to another Source/world')
  }
  /** One-time genuine Server service activation, after Source/common-world
   * construction. No raw callback object/setter is accepted by this seam. */
  static bindNativeOperations(owner: AuthorityAmmo, operations: AuthorityOriginalAmmunitionNative): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_open()
    if (
      owner._p_native ||
      owner._p_bindingNative ||
      apply(savedSetSize, owner._p_pending, []) ||
      savedSize(owner._p_restoreRecords)
    )
      unavailable('native activation requires its fresh quiescent unbound owner')
    const revision = owner._p_savedIdle(),
      state = owner._p_state,
      generation = owner._p_generation,
      options = owner._p_options,
      methods = definingNativeBindingMethods()
    // A raw/clone/Proxy service cannot reach Source suppliers. This private
    // tuple proof grants no operation and performs no public Server lookup.
    methods.metadata(operations, owner, options.ownership, options.manager, options.engine, options.references)
    owner._p_bindingNative = true
    const close = () => {
      owner._p_open()
      if (
        owner._p_native ||
        !owner._p_bindingNative ||
        owner._p_state !== state ||
        owner._p_generation !== generation ||
        owner._p_savedIdle() !== revision ||
        apply(savedSetSize, owner._p_pending, []) ||
        savedSize(owner._p_restoreRecords)
      )
        unavailable('native activation state changed during Source review')
    }
    try {
      apply(ownerIdentity, undefined, [owner, options.ownership])
      const bindings = methods.read(
        operations,
        owner,
        options.ownership,
        options.manager,
        options.engine,
        options.references,
      )
      apply(nativeActivationValidate, owner, [])
      close()
      const current = methods.read(
        operations,
        owner,
        options.ownership,
        options.manager,
        options.engine,
        options.references,
      )
      if (current !== bindings) unavailable('native defining service binding changed')
      methods.metadata(operations, owner, options.ownership, options.manager, options.engine, options.references)
      close()
      owner._p_native = bindings
      owner._p_nativeService = operations
    } finally {
      owner._p_bindingNative = false
    }
  }
  _p_open(): void {
    if (this._p_closed) unavailable('disposed owner')
  }
  _p_item(id: string): ItemBinding {
    this._p_open()
    return this._p_items.get(id) ?? unavailable('Ammo allocation is outside the enrolled partition')
  }
  _p_actorId(id: string): string {
    if (id === this._p_options.ownership.actor.id) return this._p_options.ownership.actor.sourcePath
    let sourceId = id
    apply(savedMapEach, this._p_actors, [
      (binding: ActorBinding) => {
        if (binding.runtimeId === id) sourceId = binding.id
      },
    ])
    return sourceId
  }
  _p_restoreItemMetadata(binding: ItemBinding) {
    return __p_restoreItemMetadataImpl(this, binding)
  }
  _p_itemIdentity(binding: ItemBinding, restoreMetadata = false) {
    return __p_itemIdentityImpl(this, binding, restoreMetadata)
  }
  _p_actorIdentity(binding: ActorBinding) {
    return __p_actorIdentityImpl(this, binding)
  }
  _p_reference(binding: ItemBinding) {
    return __p_referenceImpl(this, binding)
  }
  reviewAmmo(entity: ItemEntity) {
    return _reviewAmmoImpl(this, entity)
  }
  _p_itemMetadata(binding: ItemBinding, restoreMetadata = false): void {
    this._p_itemIdentity(binding, restoreMetadata)
    if (binding.ammo.quantity !== this._p_state.quantities.get(binding.id))
      unavailable('quantity changed without an Ammo participant')
  }
  _p_actorMetadata(binding: ActorBinding): void {
    this._p_actorIdentity(binding)
    const fields = this._p_state.caches.get(binding.id) ?? unavailable('cache state omitted')
    for (const row of ORIGINAL_AMMO_TYPES)
      if (!sameCache(fields.get(row.cacheProperty)!, cacheValue(binding.critter, row.cacheProperty)))
        unavailable('cache changed without an Ammo participant')
  }
  _p_metadata(): void {
    this._p_open()
    for (const binding of this._p_items.values()) this._p_itemMetadata(binding)
    for (const binding of this._p_actors.values()) this._p_actorMetadata(binding)
  }
  validateCurrent(): void {
    this._p_metadata()
    for (const binding of this._p_items.values()) {
      if (!binding.active) continue
      apply(sourceDefiningMethods().review, this._p_options.source, [binding.source, binding.entity])
      this._p_itemIdentity(binding)
      this._p_reference(binding)
    }
    this._p_options.ownership.validateCurrent()
    this._p_metadata()
  }
  _p_draft(draft: ScriptTransactionDraft): void {
    this._p_open()
    apply(assertDraft, this._p_options.engine, [draft])
  }
  _p_metadataDraft(draft: ScriptTransactionDraft) {
    return __p_metadataDraftImpl(this, draft)
  }
  _p_preparingIdentity(row: PreparingAmmoIdentity) {
    return __p_preparingIdentityImpl(this, row)
  }
  _p_readPending(row: PreparingAmmoRecord, draft: ScriptTransactionDraft): void {
    this._p_draft(draft)
    if (row.draft?.deref() !== draft || row.registration)
      unavailable('actual unsealed Ammo birth in this draft required')
    this._p_preparingIdentity(row)
    definingBirthReaders().pending(row.member, row.births, this._p_options.ownership, row.entity, draft)
    this._p_preparingIdentity(row)
  }
  _p_prepareBirthRecord(births: AuthorityItemBirths, entity: ItemEntity, member: OriginalAmmoItemBirthMember | OriginalPreparingAmmoItemBirthRecord, context: ScriptTransactionDraft | StagedEntityRegistration, restore: boolean) {
    return __p_prepareBirthRecordImpl(this, births, entity, member, context, restore)
  }
  _p_candidate(draft: ScriptTransactionDraft) {
    return __p_candidateImpl(this, draft)
  }
  _p_prepareMetadata(candidate: Candidate) {
    return __p_prepareMetadataImpl(this, candidate)
  }
  quantity(id: string, draft?: ScriptTransactionDraft) {
    return _quantityImpl(this, id, draft)
  }
  _p_setQuantity(id: string, value: number, draft: ScriptTransactionDraft): void {
    ammoQuantityValue(value)
    const pending = this._p_drafts.get(draft)?.births.get(id)
    if (pending) this._p_readPending(pending, draft)
    else {
      const binding = this._p_item(id)
      if (!binding.active) unavailable('inactive future Ammo cannot be mutated')
      this._p_itemIdentity(binding)
    }
    this._p_candidate(draft).quantities.set(id, value)
  }
  cachedAmmo(id: string, type: OriginalAmmoType, draft?: ScriptTransactionDraft) {
    return _cachedAmmoImpl(this, id, type, draft)
  }
  _p_removePhysicalCache(itemId: string, holderId: string | null, draft: ScriptTransactionDraft) {
    return __p_removePhysicalCacheImpl(this, itemId, holderId, draft)
  }
  _p_observe<T>(body: () => T, close: () => void) {
    return __p_observeImpl(this, body, close)
  }
  _p_provider<T>(draft: ScriptTransactionDraft, body: () => T, close: () => void): T {
    this._p_draft(draft)
    return this._p_observe(body, () => {
      this._p_draft(draft)
      close()
    })
  }
  _p_host(draft: ScriptTransactionDraft, invocation?: Readonly<ScriptInvocation>) {
    return __p_hostImpl(this, draft, invocation)
  }
  /** Only the genuine late-bound runtime owns this activity bracket. It
   * begins before #host/Source reads and lasts through the entire kernel and
   * its independent Owner closes; constructor-native fixtures stay unchanged. */
  _p_nativeOperation<T>(draft: ScriptTransactionDraft, body: () => T): T {
    const service = this._p_nativeService
    return service ? definingNativeBindingMethods().operation(service, this, draft, body) : body()
  }
  /** Read-only native refusal/exemption paths need no Script invocation. Reached
   * mutation hooks still demand their actual invocation in #host. */
  consume(weaponId: string | null, actorId: string, count: number, destroyAll: boolean, draft: ScriptTransactionDraft, invocation?: Readonly<ScriptInvocation>) {
    return _consumeImpl(this, weaponId, actorId, count, destroyAll, draft, invocation)
  }
  transfer(fromId: string | null, toId: string | null, count: number, type: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>, explicitId: string | null = null) {
    return _transferImpl(this, fromId, toId, count, type, draft, invocation, explicitId)
  }
  amount(id: string, type: number, draft: ScriptTransactionDraft): number {
    return this._p_nativeOperation(draft, () => draft.guard(() => originalAmmoQuantity(this._p_host(draft), id, type)))
  }
  readObject(
    id: string,
    type: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): string | null {
    return this._p_nativeOperation(draft, () =>
      draft.guard(() => originalAmmoObject(this._p_host(draft, invocation), id, type)),
    )
  }
  readQuantity(
    id: string,
    type: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): number {
    return this._p_nativeOperation(draft, () =>
      draft.guard(() => originalAmmoQuantity(this._p_host(draft, invocation), id, type)),
    )
  }
  sourceProjection(entity: AuthorityEntity) {
    return _sourceProjectionImpl(this, entity)
  }
  readSourceProjection(token: AuthorityAmmoSourceProjection, entity: AuthorityEntity) {
    return _readSourceProjectionImpl(this, token, entity)
  }
  static readOwnerIdentity(owner: unknown, ownership: InventoryOwnership): void {
    if (
      !owner ||
      typeof owner !== 'object' ||
      types.isProxy(owner) ||
      !((owner instanceof AuthorityAmmo)) ||
      owner._p_options.ownership !== ownership
    )
      unavailable('actual same-world Ammo owner required')
    owner._p_open()
    apply(sourceDefiningMethods().alive, owner._p_options.source, [])
  }
  static readItemProjection(
    owner: AuthorityAmmo,
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ quantity: number; type: OriginalAmmoType }> | null {
    if (!owner || typeof owner !== 'object' || types.isProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_open()
    if (draft) owner._p_metadataDraft(draft)
    const binding = owner._p_itemEntities.get(entity)
    if (!binding) {
      const row = owner._p_preparingRecords.get(entity)
      if (!row) return null
      if (draft && row.draft?.deref() !== draft) unavailable('preparing metadata has no role in this Script draft')
      owner._p_preparingIdentity(row)
      if (entity.ammo!.quantity !== row.constructionQuantity) unavailable('pre-record construction quantity changed')
      const quantity =
        draft && row.draft?.deref() === draft
          ? (owner._p_drafts.get(draft)?.quantities.get(row.id) ?? row.constructionQuantity)
          : row.constructionQuantity
      ammoQuantityValue(quantity)
      return Object.freeze({ quantity, type: row.type })
    }
    owner._p_itemMetadata(binding, draft === undefined)
    const quantity =
      (draft ? owner._p_drafts.get(draft)?.quantities : undefined)?.get(binding.id) ??
      owner._p_state.quantities.get(binding.id)
    ammoQuantityValue(quantity)
    return Object.freeze({ quantity, type: binding.type })
  }
  static readPhysicalEnrollment(
    owner: AuthorityAmmo,
    ownership: InventoryOwnership,
    entity: ItemEntity,
  ): OriginalAmmoPhysicalConstruction {
    apply(ownerIdentity, undefined, [owner, ownership])
    const binding = owner._p_itemEntities.get(entity)
    if (binding) {
      owner._p_itemMetadata(binding, true)
      return apply(sourceDefiningMethods().physical, owner._p_options.source, [
        binding.source,
        entity,
      ]) as OriginalAmmoPhysicalConstruction
    }
    const row = owner._p_preparingRecords.get(entity) ?? unavailable('actual preparing Ammo construction required')
    owner._p_preparingIdentity(row)
    return row.physical
  }
  static readActorProjection(
    owner: AuthorityAmmo,
    entity: AuthorityEntity,
  ): readonly Readonly<CacheValue & { slot: Slot }>[] | null {
    if (!owner || typeof owner !== 'object' || types.isProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_open()
    const binding = owner._p_actorEntities.get(entity)
    if (!binding) return null
    owner._p_actorMetadata(binding)
    return Object.freeze(
      ORIGINAL_AMMO_TYPES.map(row =>
        Object.freeze({ slot: row.cacheProperty, ...owner._p_state.caches.get(binding.id)!.get(row.cacheProperty)! }),
      ),
    )
  }
  static prepareBirthRecord(
    owner: AuthorityAmmo,
    births: AuthorityItemBirths,
    entity: ItemEntity,
    member: OriginalAmmoItemBirthMember,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner._p_prepareBirthRecord(births, entity, member, draft, false)
  }
  static prepareRestoreRecord(
    owner: AuthorityAmmo,
    births: AuthorityItemBirths,
    entity: ItemEntity,
    member: OriginalPreparingAmmoItemBirthRecord,
    registration: StagedEntityRegistration,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner._p_prepareBirthRecord(births, entity, member, registration, true)
  }
  prepareCopiedAmmoRecord(births: AuthorityNpcBirths, entity: ItemEntity, registration: StagedEntityRegistration) {
    return _prepareCopiedAmmoRecordImpl(this, births, entity, registration)
  }
  static readTransferItem(
    owner: AuthorityAmmo,
    id: string,
    draft: ScriptTransactionDraft,
  ): Readonly<{ entity: ItemEntity; quantity: number; type: OriginalAmmoType }> {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner._p_draft(draft)
    const pending = owner._p_drafts.get(draft)?.births.get(id)
    if (pending) {
      owner._p_readPending(pending, draft)
      return Object.freeze({ entity: pending.entity, quantity: owner.quantity(id, draft), type: pending.type })
    }
    const binding = owner._p_item(id)
    owner._p_itemMetadata(binding)
    return Object.freeze({ entity: binding.entity, quantity: owner.quantity(id, draft), type: binding.type })
  }
  static stageQuantity(owner: AuthorityAmmo, id: string, value: number, draft: ScriptTransactionDraft): void {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner._p_draft(draft)
    owner._p_setQuantity(id, value, draft)
  }
  static stageInsertionCache(
    owner: AuthorityAmmo,
    recipientId: string,
    itemId: string,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner._p_draft(draft)
    const incoming = apply(transferItem, undefined, [owner, itemId, draft]) as Readonly<{
        entity: ItemEntity
        quantity: number
        type: OriginalAmmoType
      }>,
      id = owner._p_actorId(recipientId),
      holder = owner._p_options.ownership.inventoryOwnerRecord(recipientId, draft)
    if (!holder) unavailable('native insertion recipient has no actual inventory')
    if (holder.entity.base.type === 'Container') return
    const actor = owner._p_actors.get(id)
    if (!actor || !actor.active || actor.entity !== holder.entity)
      unavailable('native insertion actor is outside the enrolled cache partition')
    owner._p_actorMetadata(actor)
    const candidate = owner._p_candidate(draft),
      slot = ORIGINAL_AMMO_TYPES[incoming.type].cacheProperty,
      before = candidate.caches.get(id)!.get(slot)!
    if (!before.present || !before.available) unavailable('native insertion field basis is unavailable')
    const fields = new Map(candidate.caches.get(id)!)
    fields.set(slot, Object.freeze({ present: true, available: true, value: itemId }))
    candidate.caches.set(id, fields)
    let writes = candidate.cacheWrites.get(id)
    if (!writes) candidate.cacheWrites.set(id, (writes = new Set()))
    writes.add(slot)
  }
  static activateReferences(owner: AuthorityAmmo): void {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    for (const binding of owner._p_items.values()) {
      owner._p_itemMetadata(binding)
      const row = apply(allocationFor, owner._p_options.references, [binding.entity]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      if (!row || row.actor !== binding.entity || row.row.active !== binding.active || row.row.type !== 'Ammo')
        unavailable('actual Ammo Reference join is unavailable')
      if (binding.reference) {
        const before = binding.reference
        if (
          row.row.key !== before.key ||
          row.row.incarnation !== before.incarnation ||
          row.row.handle.low !== before.handle.low ||
          row.row.handle.high !== before.handle.high
        )
          unavailable('Ammo Reference join changed its incarnation')
      } else binding.reference = row.row
      owner._p_itemMetadata(binding)
    }
  }
  copyConstruction(actor: AuthorityEntity) {
    return _copyConstructionImpl(this, actor)
  }
  readCopyConstruction(token: AuthorityAmmoCopyConstruction, actor: AuthorityEntity) {
    return _readCopyConstructionImpl(this, token, actor)
  }
  _p_savedImage(items: ReadonlyMap<string, ItemBinding>, actors: ReadonlyMap<string, ActorBinding>, state: State) {
    return __p_savedImageImpl(this, items, actors, state)
  }
  _p_savedIdle() {
    return __p_savedIdleImpl(this)
  }
  _p_savedHint(value: AuthorityAmmoSavedChange) {
    return __p_savedHintImpl(this, value)
  }
  /** Active snapshot rows omit retained future allocations. V1 therefore
   * dirties inventory on every declared Ammo checkpoint load, even a no-op;
   * only the later complete world restore can decide what is actually valid. */
  static prepareSavedChange(owner: AuthorityAmmo, saved: unknown): AuthorityAmmoSavedChange {
    apply(ownerIdentity, undefined, [owner, owner._p_options.ownership])
    owner.validateCurrent()
    if (apply(savedSetSize, owner._p_pending, [])) unavailable('saved Ammo change hint cannot overlap an operation')
    const engineRevision = owner._p_savedIdle(),
      state = owner._p_state,
      generation = owner._p_generation,
      image = savedImage(saved)
    owner._p_metadata()
    if (
      owner._p_state !== state ||
      owner._p_generation !== generation ||
      owner._p_savedIdle() !== engineRevision ||
      apply(savedSetSize, owner._p_pending, [])
    )
      unavailable('Ammo changed during saved hint preparation')
    const token: AuthorityAmmoSavedChange = savedFreeze({ profile: 'authority-ammo-saved-change-v1', version: 1 })
    apply(savedWeakSet, savedChanges, [
      token,
      {
        owner: new savedWeakRef(owner),
        state: new savedWeakRef(state),
        generation,
        engineRevision,
        image,
        changed: true,
      } satisfies SavedChangeProof,
    ])
    return token
  }
  static readSavedChange(owner: AuthorityAmmo, hint: AuthorityAmmoSavedChange): boolean {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    return owner._p_savedHint(hint).changed
  }
  _p_weightScope(view: AuthorityAmmoRestoreWeight, universe: GoldOwnershipUniverse) {
    return __p_weightScopeImpl(this, view, universe)
  }
  static assertRestoreWeight(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    universe: GoldOwnershipUniverse,
  ): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_weightScope(view, universe)
  }
  static readRestoreWeight(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    entity: ItemEntity,
    universe: GoldOwnershipUniverse,
  ): Readonly<{ quantity: number; type: OriginalAmmoType }> {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    const scope = owner._p_weightScope(view, universe),
      binding = apply(savedWeakGet, scope.items, [entity]) as ItemBinding | undefined
    if (
      !binding ||
      !binding.active ||
      savedGet(scope.records, binding.id)?.entity !== entity ||
      savedGet(scope.retained, binding.id)?.entity !== entity
    )
      unavailable('saved weight item is outside the exact active universe')
    assertManagerNativeRegistrationEntity(
      owner._p_options.manager,
      scope.registration,
      scope.registry,
      entity as unknown as Entity,
    )
    const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
      scope.references,
      owner._p_options.references,
      owner._p_options.manager,
      scope.registry,
      entity,
      'before',
      scope.registration,
    )
    if (!selected?.row.active || selected.row.type !== 'Ammo' || selected.actor !== entity)
      unavailable('saved weight item has no actual selected Reference')
    const quantity = savedGet(scope.next.quantities, binding.id)
    ammoQuantityValue(quantity)
    owner._p_weightScope(view, universe)
    return savedFreeze({ quantity, type: binding.type })
  }
  /** Only this private prepared weight scope chooses its physical participant. */
  static readRestoreWeightOwnership(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    universe: GoldOwnershipUniverse,
  ): OwnershipTerrainFlags {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !((owner instanceof AuthorityAmmo)))
      unavailable('actual Ammo owner required')
    owner._p_open()
    const proof =
        view && typeof view === 'object'
          ? (apply(savedWeakGet, restoreWeights, [view]) as RestoreWeightProof | undefined)
          : undefined,
      scope = proof ? savedRef(proof.scope) : undefined
    if (
      !proof ||
      savedRef(proof.owner) !== owner ||
      !scope?.active ||
      scope.universe !== universe ||
      scope.generation !== owner._p_generation ||
      scope.serial !== owner._p_restoreWeightSerial ||
      scope.before !== owner._p_state ||
      apply(savedSetSize, owner._p_pending, []) ||
      owner._p_savedIdle() !== scope.engineRevision
    )
      unavailable('saved Ammo weight view is foreign, closed or superseded')
    return scope.ownership
  }
  /** Adopt actual final copied/native allocations or restore a saved Ammo image.
   * The caller applies this after the SAME registration and physical Ownership,
   * activates References after their actual world join, then closes full Source.
   * No preparation receipt survives publication as a live Source capability. */
  prepareCurrentWorld(context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
    return this._p_prepareWorld(undefined, context)
  }
  prepareRestore(value: unknown, context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
    if (value === undefined) unavailable('Ammo checkpoint is required')
    return this._p_prepareWorld(value, context)
  }
  _p_prepareWorld(value: unknown, context: AuthorityAmmoRestoreContext) {
    return __p_prepareWorldImpl(this, value, context)
  }
  discardPreparingWorld(registration: StagedEntityRegistration): void {
    this._p_open()
    const proof = readManagerNativeRegistration(this._p_options.manager, registration, registration.entityRegistry)
    if (proof.phase === 'applied') unavailable('installed preparing records must roll back first')
    const rows = this._p_restoreRecords.get(registration)
    if (rows) {
      for (const row of rows.values())
        if (this._p_preparingRecords.get(row.entity) === row) this._p_preparingRecords.delete(row.entity)
      this._p_restoreRecords.delete(registration)
    }
  }
  snapshot() {
    return _snapshotImpl(this)
  }
  dispose() {
    return _disposeImpl(this)
  }
}

export const ownerIdentity = AuthorityAmmo.readOwnerIdentity,
  itemProjection = AuthorityAmmo.readItemProjection,
  actorProjection = AuthorityAmmo.readActorProjection
export const prepareBirth = AuthorityAmmo.prepareBirthRecord,
  prepareRestoreBirth = AuthorityAmmo.prepareRestoreRecord,
  transferItem = AuthorityAmmo.readTransferItem,
  stageQuantity = AuthorityAmmo.stageQuantity,
  stageInsertion = AuthorityAmmo.stageInsertionCache
export const activateReferences = AuthorityAmmo.activateReferences,
  physicalEnrollment = AuthorityAmmo.readPhysicalEnrollment
export function readAuthorityAmmoOwnerIdentity(owner: unknown, ownership: InventoryOwnership): void {
  apply(ownerIdentity, undefined, [owner, ownership])
}
export function readAuthorityAmmoItemProjection(
  owner: AuthorityAmmo,
  entity: ItemEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ quantity: number; type: OriginalAmmoType }> | null {
  return apply(itemProjection, undefined, [owner, entity, draft])
}
export function readAuthorityAmmoActorProjection(
  owner: AuthorityAmmo,
  entity: AuthorityEntity,
): readonly Readonly<CacheValue & { slot: Slot }>[] | null {
  return apply(actorProjection, undefined, [owner, entity])
}
export function prepareAuthorityAmmoBirthRecord(
  owner: AuthorityAmmo,
  births: AuthorityItemBirths,
  entity: ItemEntity,
  member: OriginalAmmoItemBirthMember,
  draft: ScriptTransactionDraft,
): void {
  apply(prepareBirth, undefined, [owner, births, entity, member, draft])
}
export function prepareAuthorityAmmoRestoreRecord(
  owner: AuthorityAmmo,
  births: AuthorityItemBirths,
  entity: ItemEntity,
  member: OriginalPreparingAmmoItemBirthRecord,
  registration: StagedEntityRegistration,
): void {
  apply(prepareRestoreBirth, undefined, [owner, births, entity, member, registration])
}
export function readAuthorityAmmoTransferItem(
  owner: AuthorityAmmo,
  id: string,
  draft: ScriptTransactionDraft,
): Readonly<{ entity: ItemEntity; quantity: number; type: OriginalAmmoType }> {
  return apply(transferItem, undefined, [owner, id, draft])
}
export function stageAuthorityAmmoQuantity(
  owner: AuthorityAmmo,
  id: string,
  value: number,
  draft: ScriptTransactionDraft,
): void {
  apply(stageQuantity, undefined, [owner, id, value, draft])
}
export function stageAuthorityAmmoInsertionCache(
  owner: AuthorityAmmo,
  recipientId: string,
  itemId: string,
  draft: ScriptTransactionDraft,
): void {
  apply(stageInsertion, undefined, [owner, recipientId, itemId, draft])
}
export function activateAuthorityAmmoReferences(owner: AuthorityAmmo): void {
  apply(activateReferences, undefined, [owner])
}

export function readAuthorityAmmoPhysicalEnrollment(
  owner: AuthorityAmmo,
  ownership: InventoryOwnership,
  entity: ItemEntity,
): OriginalAmmoPhysicalConstruction {
  return apply(physicalEnrollment, undefined, [owner, ownership, entity])
}

export const prepareSavedChange = AuthorityAmmo.prepareSavedChange,
  readSavedChange = AuthorityAmmo.readSavedChange,
  assertRestoreWeight = AuthorityAmmo.assertRestoreWeight,
  readRestoreWeight = AuthorityAmmo.readRestoreWeight,
  readRestoreWeightOwnership = AuthorityAmmo.readRestoreWeightOwnership
export function prepareAuthorityAmmoSavedChange(owner: AuthorityAmmo, saved: unknown): AuthorityAmmoSavedChange {
  return apply(prepareSavedChange, undefined, [owner, saved])
}
export function readAuthorityAmmoSavedChange(owner: AuthorityAmmo, hint: AuthorityAmmoSavedChange): boolean {
  return apply(readSavedChange, undefined, [owner, hint])
}
export function assertAuthorityAmmoRestoreWeight(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  universe: GoldOwnershipUniverse,
): void {
  apply(assertRestoreWeight, undefined, [owner, view, universe])
}
export function readAuthorityAmmoRestoreWeightQuantity(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  entity: ItemEntity,
  universe: GoldOwnershipUniverse,
): Readonly<{ quantity: number; type: OriginalAmmoType }> {
  return apply(readRestoreWeight, undefined, [owner, view, entity, universe])
}

export const bindNativeOperations = AuthorityAmmo.bindNativeOperations,
  nativeActivationValidate = AuthorityAmmo.prototype.validateCurrent
export function bindAuthorityAmmoNativeOperations(
  owner: AuthorityAmmo,
  operations: AuthorityOriginalAmmunitionNative,
): void {
  apply(bindNativeOperations, undefined, [owner, operations])
}

export const nativeOwnerMetadata = AuthorityAmmo.assertNativeMetadata
export function assertAuthorityAmmoNativeMetadata(
  owner: unknown,
  ownership: InventoryOwnership,
  source: OriginalAmmoSource,
): void {
  apply(nativeOwnerMetadata, undefined, [owner, ownership, source])
}
export function readAuthorityAmmoRestoreWeightOwnership(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  universe: GoldOwnershipUniverse,
): OwnershipTerrainFlags {
  return apply(readRestoreWeightOwnership, undefined, [owner, view, universe])
}
