// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
import type Entity from '../../../shared/entity/Entity'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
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
} from '../InventoryOwnership'
import AuthorityItemTransactions, { assertAuthorityItemLifecycleTransactions } from '../AuthorityItemTransactions'
import AuthorityItemLifecycle from '../AuthorityItemLifecycle'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceRow,
} from '../AuthorityRuntimeReferences'
import type OriginalAmmoSource from '../OriginalAmmoSource'
import type {
  OriginalAmmoSourceMember,
  OriginalAmmoSourceReading,
  OriginalAmmoPhysicalConstruction,
} from '../OriginalAmmoSource'
import type AuthorityItemBirths from '../AuthorityItemBirths'
import type AuthorityNpcBirths from '../AuthorityNpcBirths'
import type AuthorityOriginalAmmunitionNative from '../AuthorityOriginalAmmunitionNative'
import type {
  OriginalAmmoItemBirthMember,
  OriginalAmmoItemBirthMemberReading,
  OriginalPreparingAmmoItemBirthRecord,
  PreparedItemBirthRestore,
} from '../AuthorityItemBirths'
import { position } from '../AuthorityTypes'
import { authorityMapId } from '../AuthorityWorldScope'
import {
  consumeOriginalAmmo,
  transferOriginalAmmo,
  originalAmmoObject,
  originalAmmoQuantity,
  ORIGINAL_AMMO_TYPES,
  type OriginalAmmoReadHost,
  type OriginalAmmunitionHost,
  type OriginalAmmoType,
} from '../../trade/OriginalAmmunition'
import type { AuthorityEntity, ItemEntity, OwnWrite } from '../AuthorityTypes'
import AuthorityAmmo from '../AuthorityAmmo'
import {
  allocationFor,
  ammoQuantityValue,
  apply,
  cacheValue,
  captureLease,
  constructions,
  contribute,
  definingBirthReaders,
  destroyItem,
  privateMapDelete,
  privateMapSet,
  privateWeakDelete,
  privateWeakSet,
  projections,
  restoreAmmoOwners,
  restoreWeights,
  sameCache,
  sameSavedImage,
  savedAppend,
  savedChanges,
  savedEach,
  savedFreeze,
  savedGet,
  savedHas,
  savedImage,
  savedInteger,
  savedMap,
  savedOwn,
  savedRef,
  savedSetAdd,
  savedSetDelete,
  savedSetEach,
  savedSetSize,
  savedSnapshot,
  savedUniverseHeaders,
  savedUniverseHeadersCurrent,
  savedWeakGet,
  savedWeakRef,
  savedWeakSet,
  sourceDefiningMethods,
  unavailable,
  type ActorBinding,
  type AmmoSnapshot,
  type AuthorityAmmoCopyConstruction,
  type AuthorityAmmoCopyReading,
  type AuthorityAmmoRestoreContext,
  type AuthorityAmmoRestoreWeight,
  type AuthorityAmmoSavedChange,
  type AuthorityAmmoSourceProjection,
  type AuthorityAmmoSourceReading,
  type CacheValue,
  type Candidate,
  type ItemBinding,
  type PreparedAuthorityAmmoRestore,
  type PreparingAmmoIdentity,
  type PreparingAmmoRecord,
  type RestoreMetadataScope,
  type RestoreWeightProof,
  type RestoreWeightScope,
  type SavedChangeProof,
  type SavedImage,
  type Slot,
  type State,
} from './support'

export function _p_restoreItemMetadata(_self: AuthorityAmmo, binding: ItemBinding): boolean {
  let allowed = false
  apply(savedSetEach, _self._p_restoreMetadata, [
    (reference: WeakRef<RestoreMetadataScope>) => {
      const scope = savedRef(reference)
      if (!scope) {
        apply(savedSetDelete, _self._p_restoreMetadata, [reference])
        return
      }
      if (
        allowed ||
        !scope.active ||
        (scope.phase !== 'prepared' && scope.phase !== 'rolled-back') ||
        scope.serial !== _self._p_restoreWeightSerial ||
        scope.before !== _self._p_state ||
        scope.generation !== _self._p_generation ||
        savedGet(scope.beforeItems, binding.id) !== binding
      )
        return
      const next = savedGet(scope.nextItems, binding.id)
      if (!binding.active || !next || next.entity !== binding.entity || next.active) return
      if (_self._p_savedIdle() !== scope.engineRevision) return
      const registration = readManagerNativeRegistration(_self._p_options.manager, scope.registration, scope.registry)
      if (
        registration.completion !== 'open' ||
        (registration.phase !== 'applied' && registration.phase !== 'published') ||
        (_self._p_options.manager.entities as unknown) !== scope.registry
      )
        return
      assertManagerNativeRegistrationEntity(
        _self._p_options.manager,
        scope.registration,
        scope.registry,
        binding.entity as unknown as Entity,
      )
      const membership = readInventoryOwnershipRestoreItemMembership(
        scope.ownership,
        _self._p_options.ownership,
        _self._p_options.manager,
        scope.registry,
        binding.entity,
      )
      if (membership.phase !== 'after' || !membership.before || membership.after) return
      if (
        !scope.active ||
        scope.before !== _self._p_state ||
        scope.generation !== _self._p_generation ||
        scope.serial !== _self._p_restoreWeightSerial ||
        _self._p_savedIdle() !== scope.engineRevision
      )
        unavailable('Ammo restore metadata scope changed')
      allowed = true
    },
  ])
  return allowed
}

export function _p_itemIdentity(_self: AuthorityAmmo, binding: ItemBinding, restoreMetadata = false): void {
  _self._p_open()
  const entity = binding.entity
  let mixed = false
  if (
    (binding.lease ? !binding.lease.isCurrent() : !binding.registration) ||
    entity.id !== binding.runtimeId ||
    entity.sourcePath !== binding.id ||
    entity.base !== binding.base ||
    entity.item !== binding.item ||
    !entity.ammo ||
    entity.ammo !== binding.ammo ||
    entity.base.type !== 'Ammo' ||
    entity.base.prototype !== binding.prototypeId ||
    entity.ammo.type !== binding.type ||
    (binding.active &&
      _self._p_options.ownership.items.get(binding.id)?.entity !== entity &&
      !(mixed = restoreMetadata && _self._p_restoreItemMetadata(binding)))
  )
    unavailable('Ammo incarnation/component/subtype changed')
  if (!binding.lease && binding.registration)
    assertManagerNativeRegistrationEntity(
      _self._p_options.manager,
      binding.registration,
      binding.registration.entityRegistry,
      entity as unknown as Entity,
    )
  // Identity-only owner read. Calling the Source member here would recurse
  // when ItemBirths/Source itself asks for this quantity projection.
  apply(sourceDefiningMethods().alive, _self._p_options.source, [])
  if (mixed && !_self._p_restoreItemMetadata(binding))
    unavailable('Ammo restore metadata membership expired during Source identity read')
}

export function _p_actorIdentity(_self: AuthorityAmmo, binding: ActorBinding): void {
  _self._p_open()
  const entity = binding.entity
  apply(sourceDefiningMethods().alive, _self._p_options.source, [])
  if (
    (binding.lease ? !binding.lease.isCurrent() : !binding.registration) ||
    entity.id !== binding.runtimeId ||
    entity.sourcePath !== binding.id ||
    entity.base !== binding.base ||
    entity.base.type !== binding.type ||
    entity.base.prototype !== binding.prototypeId ||
    entity.critter !== binding.critter ||
    (binding.active && _self._p_options.ownership.owners.get(binding.id)?.component !== binding.critter)
  )
    unavailable('cache actor incarnation changed')
  if (!binding.lease && binding.registration)
    assertManagerNativeRegistrationEntity(
      _self._p_options.manager,
      binding.registration,
      binding.registration.entityRegistry,
      entity as unknown as Entity,
    )
}

export function _p_reference(_self: AuthorityAmmo, binding: ItemBinding): void {
  const before = binding.reference
  if (!binding.active || !before) unavailable('Ammo is not joined to the current active Reference world')
  const current = apply(allocationFor, _self._p_options.references, [binding.entity]) as ReturnType<
    AuthorityRuntimeReferences['allocationFor']
  >
  if (
    !current ||
    !current.row.active ||
    current.actor !== binding.entity ||
    current.row.key !== before.key ||
    current.row.incarnation !== before.incarnation ||
    current.row.handle.low !== before.handle.low ||
    current.row.handle.high !== before.handle.high
  )
    unavailable('inactive future, freed or reused cached Ammo allocation')
  // Destroyed is intentionally not checked: the native quantity field reader
  // can still read a destroyed allocation while that incarnation exists.
}

export function reviewAmmo(_self: AuthorityAmmo, entity: ItemEntity): boolean {
  const binding = _self._p_itemEntities.get(entity)
  if (!binding) {
    const pending = _self._p_preparingRecords.get(entity)
    if (!pending) return false
    _self._p_preparingIdentity(pending)
    return entity.ammo!.quantity === pending.constructionQuantity
  }
  // Ownership's source census can run while a saved-world undo has restored
  // Ammo metadata but has not restored the item table yet. This remains the
  // exact idle, owner-minted retirement scope used by read-only projections.
  // Native quantity/cache operations retain their strict identity + Reference
  // checks and cannot execute through this metadata review.
  _self._p_itemIdentity(binding, true)
  return entity.ammo!.quantity === _self._p_state.quantities.get(binding.id)
}

export function _p_metadataDraft(_self: AuthorityAmmo, draft: ScriptTransactionDraft): Candidate | undefined {
  _self._p_open()
  const candidate = _self._p_drafts.get(draft)
  if (!candidate) {
    _self._p_draft(draft)
    return undefined
  }
  if (
    !_self._p_pending.has(candidate) ||
    !candidate.metadataStates.has(_self._p_state) ||
    !['collecting', 'prepared', 'applied', 'rolled-back'].includes(candidate.phase)
  )
    unavailable('draft quantity metadata was superseded')
  // An actual prepared quantity view is read-only after ScriptEngine revokes
  // execution. Every native operation still calls #draft / #readPending.
  return candidate
}

export function _p_preparingIdentity(_self: AuthorityAmmo, row: PreparingAmmoIdentity): void {
  _self._p_open()
  apply(sourceDefiningMethods().alive, _self._p_options.source, [])
  const entity = row.entity
  if (
    entity.id !== row.runtimeId ||
    entity.sourcePath !== row.id ||
    entity.base !== row.base ||
    entity.item !== row.item ||
    entity.ammo !== row.ammo ||
    !entity.ammo ||
    entity.base.type !== 'Ammo' ||
    entity.base.prototype !== row.prototypeId ||
    entity.ammo.type !== row.type
  )
    unavailable('preparing Ammo component/incarnation changed')
  if (row.registration) {
    const registration = readManagerNativeRegistration(
      _self._p_options.manager,
      row.registration,
      row.registration.entityRegistry,
    )
    if (registration.completion !== 'open') unavailable('preparing registration is closed')
    assertManagerNativeRegistrationEntity(
      _self._p_options.manager,
      row.registration,
      row.registration.entityRegistry,
      entity as unknown as Entity,
    )
  } else {
    const draft = row.draft?.deref(),
      candidate = draft && _self._p_drafts.get(draft),
      pending = row as PreparingAmmoRecord
    if (
      !draft ||
      !candidate ||
      !_self._p_pending.has(candidate) ||
      candidate.births.get(row.id) !== row ||
      !['collecting', 'prepared', 'applied', 'rolled-back'].includes(candidate.phase)
    )
      unavailable('preparing draft metadata expired')
    // Finalization revokes Script execution before contributor preflight/seal.
    // This is only the actual producer Scope/Witness metadata role. Native
    // methods still enter #readPending, which requires the engine's active draft.
    definingBirthReaders().metadata(pending.member, pending.births, _self._p_options.ownership, row.entity, draft)
  }
}

export function _p_prepareBirthRecord(_self: AuthorityAmmo, 
  births: AuthorityItemBirths,
  entity: ItemEntity,
  member: OriginalAmmoItemBirthMember | OriginalPreparingAmmoItemBirthRecord,
  context: ScriptTransactionDraft | StagedEntityRegistration,
  restore: boolean,
): void {
  _self._p_open()
  if (_self._p_options.itemBirths !== births) unavailable('normal Ammo construction belongs to another birth producer')
  const facts = restore
    ? definingBirthReaders().preparing(
        member as OriginalPreparingAmmoItemBirthRecord,
        births,
        _self._p_options.ownership,
        entity,
        context as StagedEntityRegistration,
      )
    : definingBirthReaders().pending(
        member as OriginalAmmoItemBirthMember,
        births,
        _self._p_options.ownership,
        entity,
        context as ScriptTransactionDraft,
      )
  const raw = facts.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
    type = raw?.type
  if (
    !entity.ammo ||
    !raw ||
    typeof type !== 'number' ||
    !Number.isInteger(type) ||
    type < 0 ||
    type > 3 ||
    facts.declaration.type !== 'Ammo' ||
    facts.declaration.id !== entity.id ||
    facts.declaration.id !== entity.sourcePath ||
    facts.template.prototypeId !== entity.base.prototype ||
    raw.quantity !== facts.constructionQuantity ||
    entity.ammo.type !== type
  )
    unavailable('actual Ammo construction facts required before record mint')
  ammoQuantityValue(facts.constructionQuantity)
  const existing = _self._p_itemEntities.get(entity)
  if (existing) {
    _self._p_itemMetadata(existing)
    if (restore) return // final restore adoption authenticates the new sealed universe later
    if (existing.active) unavailable('a live Ammo allocation cannot be re-created')
    const before = apply(sourceDefiningMethods().read, _self._p_options.source, [
        existing.source,
        entity,
      ]) as OriginalAmmoSourceReading,
      physical = apply(sourceDefiningMethods().physical, _self._p_options.source, [
        existing.source,
        entity,
      ]) as OriginalAmmoPhysicalConstruction
    if (
      before.sourceId !== facts.declaration.id ||
      before.prototypeId !== facts.template.prototypeId ||
      before.type !== type ||
      before.initialQuantity !== facts.constructionQuantity ||
      before.raw !== facts.sourceRaw ||
      physical.map !== facts.constructionMap ||
      physical.raw !== facts.sourceRaw
    )
      unavailable('retained Ammo replay changed genuine construction')
  }
  if (entity.ammo.quantity !== facts.constructionQuantity)
    unavailable('staged quantity differs from genuine construction')
  const row: PreparingAmmoIdentity = {
    entity,
    id: entity.sourcePath,
    runtimeId: entity.id,
    base: entity.base,
    item: entity.item,
    ammo: entity.ammo,
    prototypeId: entity.base.prototype,
    type: type as OriginalAmmoType,
    constructionQuantity: facts.constructionQuantity,
    physical: Object.freeze({ map: facts.constructionMap, raw: facts.sourceRaw }),
    ...(restore
      ? { registration: context as StagedEntityRegistration }
      : { draft: new WeakRef(context as ScriptTransactionDraft) }),
  }
  let enrolled: PreparingAmmoIdentity = row
  if (restore) {
    const registration = context as StagedEntityRegistration
    assertManagerNativeRegistrationEntity(
      _self._p_options.manager,
      registration,
      registration.entityRegistry,
      entity as unknown as Entity,
    )
    let rows = _self._p_restoreRecords.get(registration)
    if (!rows) _self._p_restoreRecords.set(registration, (rows = new Map()))
    rows.set(row.id, row)
  } else {
    const draft = context as ScriptTransactionDraft
    _self._p_draft(draft)
    const candidate = _self._p_candidate(draft)
    if (existing) candidate.replaced.set(row.id, existing)
    const pending: PreparingAmmoRecord = { ...row, births, member: member as OriginalAmmoItemBirthMember }
    enrolled = pending
    candidate.births.set(row.id, pending)
    candidate.quantities.set(row.id, row.constructionQuantity)
  }
  _self._p_preparingRecords.set(entity, enrolled)
  _self._p_preparingIdentity(enrolled)
}

export function _p_candidate(_self: AuthorityAmmo, draft: ScriptTransactionDraft): Candidate {
  _self._p_draft(draft)
  let candidate = _self._p_drafts.get(draft)
  if (candidate) {
    if (candidate.phase !== 'collecting') unavailable('draft is already sealed')
    return candidate
  }
  _self.validateCurrent()
  const quantities = new Map(_self._p_state.quantities),
    caches = new Map(_self._p_state.caches),
    next = { quantities, caches }
  candidate = {
    draft: new WeakRef(draft),
    before: _self._p_state,
    next,
    quantities,
    caches,
    cacheWrites: new Map(),
    births: new Map(),
    added: new Map(),
    replaced: new Map(),
    metadataStates: new WeakSet([_self._p_state, next]),
    phase: 'collecting',
  }
  _self._p_drafts.set(draft, candidate)
  _self._p_pending.add(candidate)
  const pending = candidate
  apply(contribute, _self._p_options.transactions, [
    draft,
    {
      allocations: () => [],
      preflight: () => {
        _self.validateCurrent()
        if (_self._p_state !== pending.before) unavailable('draft before state changed')
      },
      seal: (registration: StagedEntityRegistration) => {
        const proof = readManagerNativeRegistration(_self._p_options.manager, registration, registration.entityRegistry)
        if (proof.phase !== 'prepared' || proof.completion !== 'open')
          unavailable('actual prepared native registration required')
        for (const binding of _self._p_items.values())
          assertManagerNativeRegistrationEntity(
            _self._p_options.manager,
            registration,
            registration.entityRegistry,
            binding.entity as unknown as Entity,
          )
        for (const pendingBirth of pending.births.values()) {
          assertManagerNativeRegistrationEntity(
            _self._p_options.manager,
            registration,
            registration.entityRegistry,
            pendingBirth.entity as unknown as Entity,
          )
          definingBirthReaders().sealed(
            pendingBirth.member,
            pendingBirth.births,
            _self._p_options.ownership,
            pendingBirth.entity,
            registration,
          )
          pendingBirth.registration = registration
          const source = apply(sourceDefiningMethods().captureBirth, _self._p_options.source, [
            pendingBirth.entity,
            pendingBirth.births,
            pendingBirth.member,
            registration,
          ]) as OriginalAmmoSourceMember
          pending.added.set(pendingBirth.id, {
            entity: pendingBirth.entity,
            id: pendingBirth.id,
            runtimeId: pendingBirth.runtimeId,
            base: pendingBirth.base,
            item: pendingBirth.item,
            ammo: pendingBirth.ammo,
            prototypeId: pendingBirth.prototypeId,
            type: pendingBirth.type,
            source,
            registration,
            active: true,
            provenance: 'normal',
          })
        }
        if (
          [...pending.quantities].some(([id, value]) => pending.before.quantities.get(id) !== value) ||
          [...pending.caches].some(([id, fields]) =>
            ORIGINAL_AMMO_TYPES.some(
              row =>
                !sameCache(fields.get(row.cacheProperty)!, pending.before.caches.get(id)!.get(row.cacheProperty)!),
            ),
          )
        )
          _self._p_options.ownership.markAmmoInventoryChanged(draft)
        pending.registration = registration
        pending.phase = 'prepared'
        pending.metadata = _self._p_prepareMetadata(pending)
        return pending.metadata
      },
      // The coordinator has installed physical state and all metadata here,
      // but the outer Source/Reference world may still be mixed. Full Source
      // validation is required again after that real world participant joins.
      validateCurrent: () => _self._p_metadata(),
      publish: () => {
        try {
          for (const binding of pending.added.values())
            apply(sourceDefiningMethods().publishBirth, _self._p_options.source, [binding.source, binding.entity])
        } finally {
          pending.phase = 'published'
          _self._p_pending.delete(pending)
          for (const row of pending.births.values())
            if (_self._p_preparingRecords.get(row.entity) === row) _self._p_preparingRecords.delete(row.entity)
        }
      },
      discard: () => {
        if (pending.phase === 'applied') unavailable('applied metadata cannot be discarded')
        pending.phase = 'discarded'
        _self._p_pending.delete(pending)
        for (const row of pending.births.values())
          if (_self._p_preparingRecords.get(row.entity) === row) _self._p_preparingRecords.delete(row.entity)
      },
    },
  ])
  return candidate
}

export function _p_prepareMetadata(_self: AuthorityAmmo, candidate: Candidate): OwnershipTransaction {
  const writes: OwnWrite[] = []
  for (const [id, value] of candidate.quantities) {
    ammoQuantityValue(value)
    const binding = _self._p_items.get(id) ?? candidate.added.get(id) ?? unavailable('unbound metadata quantity')
    writes.push([binding.ammo, 'quantity', value])
  }
  for (const [id, fields] of candidate.caches) {
    const actor = _self._p_actors.get(id) ?? unavailable('unknown cache actor')
    for (const row of ORIGINAL_AMMO_TYPES) {
      const before = candidate.before.caches.get(id)!.get(row.cacheProperty)!,
        next = fields.get(row.cacheProperty)!
      if (candidate.cacheWrites.get(id)?.has(row.cacheProperty) || !sameCache(before, next)) {
        if (!before.present || !before.available || !next.present || !next.available)
          unavailable('cache descriptor creation/removal is outside the current write facet')
        writes.push([actor.critter, row.cacheProperty, next.value])
      }
    }
  }
  const checkIdentities = () => {
    for (const binding of _self._p_items.values()) _self._p_itemIdentity(binding)
    for (const binding of _self._p_actors.values()) _self._p_actorIdentity(binding)
    for (const row of candidate.births.values()) _self._p_preparingIdentity(row)
  }
  const exact = prepareExactWrites(writes, checkIdentities, checkIdentities)
  return {
    preflight: after => {
      if (_self._p_state !== (after ? candidate.next : candidate.before)) unavailable('metadata phase was superseded')
      exact.preflight(after)
    },
    apply: () => {
      if (!['prepared', 'rolled-back'].includes(candidate.phase) || _self._p_state !== candidate.before)
        unavailable('metadata apply phase changed')
      // Acquire genuine leases before any quantity writes. After exact.apply
      // returns, promotion contains no provider calls or replaceable dispatch.
      for (const binding of candidate.added.values())
        binding.lease = apply(captureLease, _self._p_options.manager, [binding.entity as unknown as Entity])
      exact.apply()
      _self._p_state = candidate.next
      for (const binding of candidate.added.values()) {
        apply(privateMapSet, _self._p_items, [binding.id, binding])
        apply(privateWeakSet, _self._p_itemEntities, [binding.entity, binding])
      }
      candidate.phase = 'applied'
      _self._p_generation++
    },
    rollback: () => {
      if (candidate.phase !== 'applied') return
      if (_self._p_state !== candidate.next) unavailable('metadata rollback phase changed')
      exact.rollback()
      _self._p_state = candidate.before
      for (const binding of candidate.added.values()) {
        const before = candidate.replaced.get(binding.id)
        if (_self._p_items.get(binding.id) === binding) {
          if (before) apply(privateMapSet, _self._p_items, [binding.id, before])
          else apply(privateMapDelete, _self._p_items, [binding.id])
        }
        if (_self._p_itemEntities.get(binding.entity) === binding) {
          if (before) apply(privateWeakSet, _self._p_itemEntities, [binding.entity, before])
          else apply(privateWeakDelete, _self._p_itemEntities, [binding.entity])
        }
        binding.lease = undefined
        binding.reference = undefined
      }
      candidate.phase = 'rolled-back'
      _self._p_generation++
    },
  }
}

export function quantity(_self: AuthorityAmmo, id: string, draft?: ScriptTransactionDraft): number {
  const pending = draft ? _self._p_drafts.get(draft)?.births.get(id) : undefined
  if (pending) {
    _self._p_draft(draft!)
    _self._p_readPending(pending, draft!)
    const value = _self._p_drafts.get(draft!)!.quantities.get(id)
    ammoQuantityValue(value)
    return value
  }
  const binding = _self._p_item(id)
  _self._p_itemMetadata(binding)
  if (draft) _self._p_draft(draft)
  _self._p_observe(
    () => _self._p_reference(binding),
    () => {
      _self._p_itemMetadata(binding)
      if (draft) _self._p_draft(draft)
    },
  )
  const value = (draft ? _self._p_drafts.get(draft)?.quantities : undefined)?.get(id) ?? _self._p_state.quantities.get(id)
  ammoQuantityValue(value)
  return value
}

export function cachedAmmo(_self: AuthorityAmmo, id: string, type: OriginalAmmoType, draft?: ScriptTransactionDraft): string | null {
  id = _self._p_actorId(id)
  const actor = _self._p_actors.get(id) ?? unavailable('unknown cached actor')
  _self._p_actorMetadata(actor)
  if (!actor.active) unavailable('inactive future actor has no native cache-read role')
  if (draft) _self._p_draft(draft)
  const slot = ORIGINAL_AMMO_TYPES[type]?.cacheProperty ?? unavailable('unsupported cache selector'),
    candidate = draft ? _self._p_drafts.get(draft) : undefined,
    value = (candidate?.caches ?? _self._p_state.caches).get(id)?.get(slot) ?? unavailable('missing cache selector')
  if (!value.available) unavailable('original cache field was unavailable')
  if (value.value !== null) {
    const pending = draft ? _self._p_drafts.get(draft)?.births.get(value.value) : undefined
    if (pending) {
      _self._p_readPending(pending, draft!)
      _self._p_actorMetadata(actor)
      return value.value
    }
    const item = _self._p_item(value.value)
    _self._p_itemMetadata(item)
    _self._p_observe(
      () => _self._p_reference(item),
      () => {
        _self._p_itemMetadata(item)
        _self._p_actorMetadata(actor)
        if (draft) _self._p_draft(draft)
      },
    )
  }
  return value.value
}

export function _p_removePhysicalCache(_self: AuthorityAmmo, itemId: string, holderId: string | null, draft: ScriptTransactionDraft): void {
  if (holderId === null) return
  const id = _self._p_actorId(holderId),
    actor = _self._p_actors.get(id)
  if (!actor) {
    const holder = _self._p_options.ownership.inventoryOwnerRecord(holderId, draft)
    if (holder && ['Pc', 'Npc'].includes(holder.entity.base.type))
      unavailable('physical cache holder is outside the admitted actor partition')
    return
  }
  const pending = _self._p_drafts.get(draft)?.births.get(itemId),
    item = pending ? (_self._p_readPending(pending, draft), pending) : _self._p_item(itemId),
    view = _self._p_options.ownership.itemView(itemId, draft)
  if (!view || view.entity !== item.entity || view.parent !== holderId)
    unavailable('cache removal is not for the actual physical holder')
  if (pending) _self._p_readPending(pending, draft)
  else _self._p_itemIdentity(item as ItemBinding)
  _self._p_actorIdentity(actor)
  const slot = ORIGINAL_AMMO_TYPES[item.type].cacheProperty,
    candidate = _self._p_candidate(draft),
    before = candidate.caches.get(id)!,
    next = new Map(before),
    value = before.get(slot)!
  if (!value.present || !value.available) unavailable('native null-write field basis is unavailable for this holder')
  // Native selects the removed Ammo subtype's field, not whichever field
  // happens to point at this pile. It clears even a null or different pile.
  next.set(slot, Object.freeze({ present: true, available: true, value: null }))
  let writes = candidate.cacheWrites.get(id)
  if (!writes) candidate.cacheWrites.set(id, (writes = new Set()))
  writes.add(slot)
  candidate.caches.set(id, next)
}

export function _p_observe<T>(_self: AuthorityAmmo, body: () => T, close: () => void): T {
  let result: T | undefined,
    failed = false,
    fault: unknown
  try {
    result = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    close()
  } catch (close) {
    if (failed) throw new AggregateError([fault, close], 'Ammo provider and current-world close failed')
    throw close
  }
  if (failed) throw fault
  return result as T
}

export function _p_host(_self: AuthorityAmmo, draft: ScriptTransactionDraft, invocation?: Readonly<ScriptInvocation>): OriginalAmmunitionHost {
  _self._p_draft(draft)
  const native =
    _self._p_native ?? unavailable('original Ammo native execution capability is not bound for this profile')
  const actualInvocation = () => invocation ?? unavailable('native mutation requires the actual Script invocation')
  const state = _self._p_state,
    generation = _self._p_generation,
    items = new Set<ItemBinding>(),
    pendingItems = new Set<PreparingAmmoRecord>(),
    actors = new Set<ActorBinding>()
  const close = () => {
    _self._p_open()
    if (_self._p_state !== state || _self._p_generation !== generation)
      unavailable('native operation world/state was replaced')
    for (const item of items) _self._p_itemMetadata(item)
    for (const item of pendingItems) _self._p_readPending(item, draft)
    for (const actor of actors) _self._p_actorMetadata(actor)
  }
  const selectedItem = (id: string) => {
    const pending = _self._p_drafts.get(draft)?.births.get(id)
    if (pending) {
      _self._p_readPending(pending, draft)
      pendingItems.add(pending)
      return null
    }
    const item = _self._p_item(id)
    items.add(item)
    return item
  }
  return {
    guard: body =>
      draft.guard(() => {
        _self._p_draft(draft)
        return _self._p_observe(body, () => {
          _self._p_draft(draft)
          close()
        })
      }),
    objectType: id =>
      _self._p_items.has(id)
        ? (_self._p_itemIdentity(_self._p_item(id)), items.add(_self._p_item(id)), 'Ammo')
        : _self._p_drafts.get(draft)?.births.has(id)
          ? (selectedItem(id), 'Ammo')
          : _self._p_provider(draft, () => native.objectType(id, draft), close),
    pcLeader: id => _self._p_provider(draft, () => native.pcLeader(id, draft), close),
    weaponAmmoType: id => _self._p_provider(draft, () => native.weaponAmmoType(id, draft), close),
    weaponAmmoConsumption: id => _self._p_provider(draft, () => native.weaponAmmoConsumption(id, draft), close),
    cachedAmmo: (id, type) => {
      const actor = _self._p_actors.get(_self._p_actorId(id)) ?? unavailable('unknown cached actor')
      actors.add(actor)
      const value = _self.cachedAmmo(id, type, draft)
      if (value !== null) selectedItem(value)
      return value
    },
    containerAmmo: (id, type) => _self._p_provider(draft, () => native.containerAmmo(id, type, draft), close),
    quantity: id => {
      selectedItem(id)
      return _self.quantity(id, draft)
    },
    setQuantity: (id, value) => {
      selectedItem(id)
      _self._p_setQuantity(id, value, draft)
    },
    multiplayerClient: () => _self._p_provider(draft, () => native.multiplayerClient(draft), close),
    invokeInsert: request =>
      _self._p_provider(draft, () => native.invokeInsert(request, draft, actualInvocation()), close),
    destroy: id => {
      selectedItem(id)
      return _self._p_provider(
        draft,
        () => apply(destroyItem, _self._p_options.lifecycle, [id, draft, actualInvocation()]),
        close,
      )
    },
    createAmmo: (quantity, type, recipientId) => {
      const births = _self._p_options.itemBirths,
        recipient = _self._p_options.ownership.inventoryOwnerRecord(recipientId, draft)
      if (!births || !recipient) unavailable('actual Ammo birth owner and current recipient required')
      const actor = recipient.entity,
        scriptId = actor === _self._p_options.ownership.actor ? actor.id : actor.sourcePath,
        pose = draft.stationaryObjectPose(scriptId),
        mapId = authorityMapId(actor.map),
        at = position(actor)
      if (!mapId || pose.mapId !== mapId || pose.location[0] !== at[0] || pose.location[1] !== at[1])
        unavailable('Ammo creation requires the current stationary recipient pose')
      if (actor === _self._p_options.ownership.actor && actor.sourcePath !== scriptId) {
        const alias = draft.stationaryObjectPose(actor.sourcePath)
        if (
          alias.mapId !== pose.mapId ||
          alias.location[0] !== pose.location[0] ||
          alias.location[1] !== pose.location[1]
        )
          unavailable('Ammo creation recipient aliases have different draft poses')
      }
      const id = births.createAmmo(
          ORIGINAL_AMMO_TYPES[type].prototype,
          quantity,
          mapId,
          [pose.location[0], pose.location[1]],
          draft,
        ),
        pending = births.pendingAmmoBirth(id, draft),
        row = _self._p_drafts.get(draft)?.births.get(id)
      if (
        !row ||
        row.entity !== pending.entity ||
        row.births !== births ||
        row.type !== type ||
        row.constructionQuantity !== quantity
      )
        unavailable('actual pre-record Ammo enrollment did not run')
      _self._p_readPending(row, draft)
      return id
    },
    transferCreated: (id, recipientId) => {
      if (!native.transferCreated) unavailable('native Ammo whole-transfer adapter is unavailable')
      return _self._p_provider(draft, () => native.transferCreated!(id, recipientId, draft, actualInvocation()), close)
    },
    inventoryChanged: id => _self._p_provider(draft, () => native.inventoryChanged(id, draft), close),
  }
}

export function consume(_self: AuthorityAmmo, 
  weaponId: string | null,
  actorId: string,
  count: number,
  destroyAll: boolean,
  draft: ScriptTransactionDraft,
  invocation?: Readonly<ScriptInvocation>,
): boolean {
  return _self._p_nativeOperation(draft, () =>
    consumeOriginalAmmo(_self._p_host(draft, invocation), weaponId, actorId, count, destroyAll),
  )
}

export function transfer(_self: AuthorityAmmo, 
  fromId: string | null,
  toId: string | null,
  count: number,
  type: number,
  draft: ScriptTransactionDraft,
  invocation: Readonly<ScriptInvocation>,
  explicitId: string | null = null,
): ReturnType<typeof transferOriginalAmmo> {
  return _self._p_nativeOperation(draft, () =>
    transferOriginalAmmo(_self._p_host(draft, invocation), fromId, toId, count, type, explicitId),
  )
}

export function sourceProjection(_self: AuthorityAmmo, entity: AuthorityEntity): AuthorityAmmoSourceProjection | null {
  _self._p_open()
  const item = _self._p_itemEntities.get(entity as ItemEntity),
    actor = _self._p_actorEntities.get(entity)
  if (!item && !actor) return null
  if (item) _self._p_itemMetadata(item, true)
  if (actor) _self._p_actorMetadata(actor)
  const token: AuthorityAmmoSourceProjection = Object.freeze({
    profile: 'authority-ammo-source-projection-v1',
    version: 1,
  })
  projections.set(token, { owner: new WeakRef(_self), entity: new WeakRef(entity), generation: _self._p_generation })
  return token
}

export function readSourceProjection(_self: AuthorityAmmo, token: AuthorityAmmoSourceProjection, entity: AuthorityEntity): AuthorityAmmoSourceReading {
  const proof = token && typeof token === 'object' ? projections.get(token) : undefined
  if (
    !proof ||
    proof.owner.deref() !== _self ||
    proof.entity.deref() !== entity ||
    proof.generation !== _self._p_generation
  )
    unavailable('expired or foreign source projection')
  const item = _self._p_itemEntities.get(entity as ItemEntity)
  if (item) {
    _self._p_itemMetadata(item, true)
    return Object.freeze({
      source: apply(sourceDefiningMethods().read, _self._p_options.source, [
        item.source,
        item.entity,
      ]) as OriginalAmmoSourceReading,
      quantity: _self._p_state.quantities.get(item.id)!,
    })
  }
  const actor = _self._p_actorEntities.get(entity)
  if (!actor) unavailable('source projection allocation changed')
  _self._p_actorMetadata(actor)
  return Object.freeze({
    caches: Object.freeze(
      ORIGINAL_AMMO_TYPES.map(row =>
        Object.freeze({ slot: row.cacheProperty, ..._self._p_state.caches.get(actor.id)!.get(row.cacheProperty)! }),
      ),
    ),
  })
}

export function prepareCopiedAmmoRecord(_self: AuthorityAmmo, 
  births: AuthorityNpcBirths,
  entity: ItemEntity,
  registration: StagedEntityRegistration,
): void {
  _self._p_open()
  apply(sourceDefiningMethods().copyOwner, _self._p_options.source, [births])
  const module = require('../AuthorityNpcBirths') as {
    readPreparingAuthorityNpcCopyConstruction(
      owner: AuthorityNpcBirths,
      ownership: InventoryOwnership,
      entity: AuthorityEntity,
      registration: StagedEntityRegistration,
    ): Readonly<{
      sourceId: string
      sourceSha256: string
      sourceRaw: Record<string, unknown>
      constructionRaw: RawEntityDocument
      constructionMap: AuthorityEntity['map']
      constructionQuantity?: number
      active: boolean
      phase: 'preparing'
    }> | null
  }
  const facts = module.readPreparingAuthorityNpcCopyConstruction(
    births,
    _self._p_options.ownership,
    entity,
    registration,
  )
  const raw = facts?.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
    type = raw?.type
  if (
    !facts ||
    !entity.ammo ||
    !raw ||
    typeof type !== 'number' ||
    !Number.isInteger(type) ||
    type < 0 ||
    type > 3 ||
    entity.ammo.type !== type ||
    facts.constructionQuantity !== raw.quantity
  )
    unavailable('actual preparing copied Ammo construction required')
  ammoQuantityValue(facts.constructionQuantity)
  const proof = readManagerNativeRegistration(_self._p_options.manager, registration, registration.entityRegistry)
  if (proof.phase !== 'prepared' || proof.completion !== 'open')
    unavailable('copied metadata requires its actual prepared registration')
  assertManagerNativeRegistrationEntity(
    _self._p_options.manager,
    registration,
    registration.entityRegistry,
    entity as unknown as Entity,
  )
  if (_self._p_itemEntities.has(entity)) {
    _self._p_itemMetadata(_self._p_itemEntities.get(entity)!)
    return
  }
  if (entity.ammo.quantity !== facts.constructionQuantity) unavailable('copied quantity differs before record mint')
  const row: PreparingAmmoIdentity = {
    entity,
    id: entity.sourcePath,
    runtimeId: entity.id,
    base: entity.base,
    item: entity.item,
    ammo: entity.ammo,
    prototypeId: entity.base.prototype,
    type: type as OriginalAmmoType,
    constructionQuantity: facts.constructionQuantity,
    physical: Object.freeze({ map: facts.constructionMap, raw: facts.constructionRaw }),
    registration,
  }
  let rows = _self._p_restoreRecords.get(registration)
  if (!rows) _self._p_restoreRecords.set(registration, (rows = new Map()))
  rows.set(row.id, row)
  _self._p_preparingRecords.set(entity, row)
  _self._p_preparingIdentity(row)
}

export function copyConstruction(_self: AuthorityAmmo, actor: AuthorityEntity): AuthorityAmmoCopyConstruction {
  _self._p_open()
  const binding = _self._p_actorEntities.get(actor),
    generation = _self._p_generation
  if (!binding) unavailable('copy actor is not enrolled')
  _self._p_actorMetadata(binding)
  const projection = _self._p_options.ownership.nativeOwnerSourceProjection(actor)
  if (!projection) unavailable('copy requires the actual committed Ownership list projection')
  const ammo: AuthorityAmmoCopyReading['ammo'][number][] = []
  for (const row of projection.inventory) {
    const item = _self._p_items.get(row.id)
    if (item) {
      _self._p_itemMetadata(item)
      const source = apply(sourceDefiningMethods().read, _self._p_options.source, [
        item.source,
        item.entity,
      ]) as OriginalAmmoSourceReading
      _self._p_itemMetadata(item)
      ammo.push(
        Object.freeze({
          id: item.id,
          sourceId: source.sourceId,
          type: item.type,
          quantity: _self._p_state.quantities.get(item.id)!,
        }),
      )
    } else if (_self._p_options.ownership.items.get(row.id)?.type === 'Ammo')
      unavailable('copy contains unenrolled Ammo')
  }
  _self._p_actorMetadata(binding)
  if (generation !== _self._p_generation || _self._p_options.ownership.nativeOwnerSourceProjection(actor) !== projection)
    unavailable('copy source list changed during capture')
  const token: AuthorityAmmoCopyConstruction = Object.freeze({
      profile: 'authority-ammo-copy-construction-v1',
      version: 1,
    }),
    value = Object.freeze({
      inventory: Object.freeze(projection.inventory.map(row => Object.freeze({ ...row }))),
      inventoryIndex: projection.inventoryIndex,
      ammo: Object.freeze(ammo),
      caches: Object.freeze(
        ORIGINAL_AMMO_TYPES.map(row =>
          Object.freeze({ slot: row.cacheProperty, ..._self._p_state.caches.get(binding.id)!.get(row.cacheProperty)! }),
        ),
      ),
    })
  constructions.set(token, {
    owner: new WeakRef(_self),
    entity: new WeakRef(actor),
    generation: _self._p_generation,
    inventory: projection,
    value,
  })
  return token
}

export function readCopyConstruction(_self: AuthorityAmmo, token: AuthorityAmmoCopyConstruction, actor: AuthorityEntity): AuthorityAmmoCopyReading {
  const proof = token && typeof token === 'object' ? constructions.get(token) : undefined
  if (
    !proof ||
    proof.owner.deref() !== _self ||
    proof.entity.deref() !== actor ||
    proof.generation !== _self._p_generation ||
    _self._p_options.ownership.nativeOwnerSourceProjection(actor) !== proof.inventory
  )
    unavailable('copy construction state was superseded')
  const binding = _self._p_actorEntities.get(actor) ?? unavailable('copy actor was retired')
  _self._p_actorMetadata(binding)
  for (const row of proof.value.ammo) _self._p_itemMetadata(_self._p_item(row.id))
  return proof.value
}

export function _p_savedImage(_self: AuthorityAmmo, 
  items: ReadonlyMap<string, ItemBinding>,
  actors: ReadonlyMap<string, ActorBinding>,
  state: State,
): SavedImage {
  const quantities = new savedMap<string, Readonly<{ type: OriginalAmmoType; quantity: number }>>(),
    caches = new savedMap<string, readonly CacheValue[]>()
  savedEach(items, (binding, id) => {
    if (binding.active)
      apply(privateMapSet, quantities, [id, { type: binding.type, quantity: savedGet(state.quantities, id)! }])
  })
  savedEach(actors, (binding, id) => {
    if (!binding.active) return
    const fields = savedGet(state.caches, id) ?? unavailable('active Ammo actor has no cache state'),
      rows: CacheValue[] = []
    for (let i = 0; i < 4; i++) {
      const row =
        savedGet(fields, ORIGINAL_AMMO_TYPES[i]!.cacheProperty) ?? unavailable('active Ammo cache slot absent')
      savedAppend(rows, { present: row.present, available: row.available, value: row.value })
    }
    apply(privateMapSet, caches, [id, rows])
  })
  return { quantities, caches }
}

export function _p_savedIdle(_self: AuthorityAmmo): number {
  const engine = _self._p_options.engine,
    phase = savedOwn(engine, 'phase'),
    disposed = savedOwn(engine, 'disposed'),
    revision = savedOwn(engine, 'revision')
  if (
    !phase ||
    !savedHas(phase, 'value') ||
    phase.value !== 'idle' ||
    !disposed ||
    !savedHas(disposed, 'value') ||
    disposed.value !== false ||
    !revision ||
    !savedHas(revision, 'value') ||
    !savedInteger(revision.value) ||
    revision.value < 0
  )
    unavailable('saved Ammo metadata requires the actual idle engine')
  return revision.value as number
}

export function _p_savedHint(_self: AuthorityAmmo, value: AuthorityAmmoSavedChange): SavedChangeProof {
  const proof =
    value && typeof value === 'object'
      ? (apply(savedWeakGet, savedChanges, [value]) as SavedChangeProof | undefined)
      : undefined
  if (
    !proof ||
    savedRef(proof.owner) !== _self ||
    savedRef(proof.state) !== _self._p_state ||
    proof.generation !== _self._p_generation ||
    apply(savedSetSize, _self._p_pending, [])
  )
    unavailable('saved Ammo change hint is foreign or stale')
  if (_self._p_savedIdle() !== proof.engineRevision) unavailable('saved Ammo engine state was superseded')
  _self._p_metadata()
  if (_self._p_savedIdle() !== proof.engineRevision) unavailable('saved Ammo engine changed during hint review')
  if (
    savedRef(proof.state) !== _self._p_state ||
    proof.generation !== _self._p_generation ||
    apply(savedSetSize, _self._p_pending, [])
  )
    unavailable('Ammo changed while reading its saved hint')
  return proof
}

export function _p_weightScope(_self: AuthorityAmmo, view: AuthorityAmmoRestoreWeight, universe: GoldOwnershipUniverse): RestoreWeightScope {
  const proof =
      view && typeof view === 'object'
        ? (apply(savedWeakGet, restoreWeights, [view]) as RestoreWeightProof | undefined)
        : undefined,
    scope = proof ? savedRef(proof.scope) : undefined
  if (
    !proof ||
    savedRef(proof.owner) !== _self ||
    !scope ||
    !scope.active ||
    scope.universe !== universe ||
    scope.generation !== _self._p_generation ||
    scope.serial !== _self._p_restoreWeightSerial ||
    scope.before !== _self._p_state ||
    apply(savedSetSize, _self._p_pending, []) ||
    _self._p_savedIdle() !== scope.engineRevision
  )
    unavailable('saved Ammo weight view is foreign, closed or superseded')
  const header = () => {
    _self._p_metadata()
    if (
      !scope.active ||
      scope.generation !== _self._p_generation ||
      scope.serial !== _self._p_restoreWeightSerial ||
      scope.before !== _self._p_state ||
      apply(savedSetSize, _self._p_pending, []) ||
      _self._p_savedIdle() !== scope.engineRevision ||
      !savedUniverseHeadersCurrent(scope.universe, scope)
    )
      unavailable('saved Ammo weight candidate changed')
    const registration = readManagerNativeRegistration(_self._p_options.manager, scope.registration, scope.registry)
    if (
      registration.phase !== 'prepared' ||
      registration.completion !== 'open' ||
      scope.registration.entityRegistry !== scope.registry
    )
      unavailable('saved Ammo registration is no longer prepared')
  }
  const physical = () => {
    scope.identity()
    savedEach(scope.bindings, (binding, id) => {
      if (binding.ammo.quantity !== savedGet(scope.physicalBefore.quantities, id))
        unavailable('unapplied Ammo quantity changed during saved weight review')
    })
    savedEach(scope.actors, (binding, id) => {
      const fields = savedGet(scope.physicalBefore.caches, id) ?? unavailable('unapplied Ammo cache actor absent')
      for (let i = 0; i < 4; i++) {
        const slot = ORIGINAL_AMMO_TYPES[i]!.cacheProperty,
          field = savedGet(fields, slot)
        if (!field || !sameCache(field, cacheValue(binding.critter, slot)))
          unavailable('unapplied Ammo cache changed during saved weight review')
      }
    })
  }
  header()
  physical()
  const flags = readOwnershipTerrainFlags(
    scope.ownership,
    _self._p_options.manager,
    scope.registry,
    _self._p_options.ownership,
  )
  if (flags.phase !== 'before') unavailable('saved Ammo weight requires unapplied Ownership')
  assertAuthorityRuntimeReferenceCandidate(
    scope.references,
    _self._p_options.references,
    _self._p_options.manager,
    scope.registry,
    'before',
  )
  physical()
  header()
  return scope
}

export function _p_prepareWorld(_self: AuthorityAmmo, value: unknown, context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
  _self._p_metadata()
  const weightSerial = ++_self._p_restoreWeightSerial
  const hint =
      value === undefined
        ? undefined
        : _self._p_savedHint(context.savedChange ?? unavailable('saved Ammo restore requires its change hint')),
    input = value
  if (hint) {
    if (!sameSavedImage(savedImage(value), hint.image)) unavailable('saved Ammo image differs from its change hint')
    value = savedSnapshot(hint.image)
  }
  const weightHeaders = hint ? savedUniverseHeaders(context.universe) : undefined,
    ownerPlan = restoreAmmoOwners(context.universe, _self._p_options.ownership),
    owners = ownerPlan.owners
  const registration = context.registration,
    registry = context.registry,
    manager = _self._p_options.manager,
    source = _self._p_options.source,
    methods = sourceDefiningMethods(),
    registrationView = readManagerNativeRegistration(manager, registration, registry)
  if (
    registration.entityRegistry !== registry ||
    registrationView.phase !== 'prepared' ||
    registrationView.completion !== 'open'
  )
    unavailable('actual final prepared world registration required')
  readOwnershipTerrainFlags(context.ownership, manager, registry, _self._p_options.ownership)
  readAuthorityRuntimeReferenceCandidate(context.references, _self._p_options.references, manager, registry, 'before')
  const itemRows = context.itemBirths?.ammoBirthMembers?.() ?? [],
    normal = new Map(itemRows.map(row => [row.entity, row.member])),
    baseCandidate = [..._self._p_pending].find(row => row.registration === registration && row.phase === 'prepared')
  if (value !== undefined && baseCandidate) unavailable('saved restore cannot overlap an uncommitted Ammo mutation')
  const before = value === undefined && baseCandidate ? baseCandidate.next : _self._p_state,
    beforeItems = new Map(_self._p_items),
    beforeActors = new Map(_self._p_actors)
  if (baseCandidate) for (const [id, binding] of baseCandidate.added) beforeItems.set(id, binding)
  const npcOwnershipUniverse = context.npcOwnershipUniverse,
    copiedUniverse = npcOwnershipUniverse ?? context.universe,
    copiedChecks: (() => void)[] = []
  const checkCopiedUniverse = () => {
    if (
      context.npcOwnershipUniverse !== npcOwnershipUniverse ||
      (npcOwnershipUniverse !== undefined &&
        (!copiedUniverse.generated || copiedUniverse.generated !== context.universe.generated))
    )
      unavailable('copied Source universe differs from the final physical generated partition')
  }
  checkCopiedUniverse()
  const copiedItemUniverse = (id: string, record: ItemRecord, active: boolean) => {
    const check = () => {
      checkCopiedUniverse()
      if (copiedUniverse.retained.get(id) !== record || (copiedUniverse.records.get(id) === record) !== active)
        unavailable('copied Source item differs from its final physical record/activation')
    }
    check()
    copiedChecks.push(check)
    return copiedUniverse
  }
  const copiedActorUniverse = (id: string, record: OwnerRecord | undefined, active: boolean) => {
    const check = () => {
      checkCopiedUniverse()
      if (active ? copiedUniverse.owners?.get(id) !== record : copiedUniverse.owners?.has(id))
        unavailable('copied Source actor differs from its final physical owner/activation')
    }
    check()
    copiedChecks.push(check)
    return copiedUniverse
  }
  const nextItems = new Map<string, ItemBinding>(),
    nextActors = new Map<string, ActorBinding>(),
    quantities = new Map(before.quantities),
    caches = new Map(before.caches),
    fresh: ItemBinding[] = [],
    unmanaged: (() => void)[] = []
  const selected = (entity: AuthorityEntity) => {
    assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
    const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
      context.references,
      _self._p_options.references,
      manager,
      registry,
      entity,
      'before',
      registration,
    )
    if (!row || row.actor !== entity) unavailable('retained Ammo world member has no actual Reference candidate')
    return row.row
  }
  for (const [id, record] of context.universe.retained) {
    if (record.type !== 'Ammo') continue
    const entity = record.entity,
      reference = selected(entity),
      active = context.universe.records.get(id) === record
    if (reference.active !== active || reference.type !== 'Ammo' || entity.sourcePath !== id || !entity.ammo)
      unavailable('active/retained Ammo partition differs from genuine owners')
    let binding = beforeItems.get(id)
    if (!binding && readInventoryUnmanagedInitialAmmo(_self._p_options.ownership, record)) {
      if (
        !active ||
        !reference.active ||
        (reference.originKind !== 'initial-source' &&
          reference.originKind !== 'initial-modern' &&
          reference.originKind !== 'controlled')
      )
        unavailable('unmanaged Ammo lacks genuine active initial Reference origin')
      const lease = apply(captureLease, manager, [entity as unknown as Entity]) as EntityAllocationLease
      savedAppend(unmanaged, () => {
        if (!lease.isCurrent() || !readInventoryUnmanagedInitialAmmo(_self._p_options.ownership, record))
          unavailable('immutable initial Ammo lifetime changed')
        assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
      })
      continue
    }
    if (binding && binding.entity !== entity) unavailable('saved Ammo stable ID replaced its allocation')
    if (!binding) {
      const normalMember = normal.get(entity),
        token = normalMember
          ? (apply(methods.captureBirth, source, [
              entity,
              _self._p_options.itemBirths ?? unavailable('normal Ammo owner missing'),
              normalMember,
              registration,
            ]) as OriginalAmmoSourceMember)
          : (apply(methods.captureCopy, source, [
              entity,
              registration,
              copiedItemUniverse(id, record, active),
            ]) as OriginalAmmoSourceMember),
        facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading
      binding = {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        item: entity.item,
        ammo: entity.ammo,
        prototypeId: entity.base.prototype,
        type: facts.type,
        source: token,
        active,
        registration,
        provenance: normalMember ? 'normal' : 'copy',
      }
      quantities.set(id, facts.initialQuantity)
      fresh.push(binding)
    } else {
      const normalMember = normal.get(entity)
      if (normalMember) {
        const token = apply(methods.captureBirth, source, [
            entity,
            _self._p_options.itemBirths ?? unavailable('normal Ammo owner missing'),
            normalMember,
            registration,
          ]) as OriginalAmmoSourceMember,
          facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading,
          beforeFacts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading
        if (
          facts.sourceId !== beforeFacts.sourceId ||
          facts.prototypeId !== beforeFacts.prototypeId ||
          facts.type !== beforeFacts.type ||
          facts.initialQuantity !== beforeFacts.initialQuantity ||
          facts.raw !== beforeFacts.raw
        )
          unavailable('retained normal Ammo construction changed')
        binding = { ...binding, source: token, active, registration, reference: undefined, provenance: 'normal' }
        fresh.push(binding)
      } else if (binding.provenance === 'copy') {
        const token = apply(methods.captureCopy, source, [
            entity,
            registration,
            copiedItemUniverse(id, record, active),
          ]) as OriginalAmmoSourceMember,
          facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading,
          beforeFacts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading,
          physical = apply(methods.physical, source, [token, entity]) as OriginalAmmoPhysicalConstruction,
          beforePhysical = apply(methods.physical, source, [
            binding.source,
            entity,
          ]) as OriginalAmmoPhysicalConstruction
        if (
          facts.sourceId !== beforeFacts.sourceId ||
          facts.contentIdentity !== beforeFacts.contentIdentity ||
          facts.prototypeId !== beforeFacts.prototypeId ||
          facts.type !== beforeFacts.type ||
          facts.initialQuantity !== beforeFacts.initialQuantity ||
          facts.raw !== beforeFacts.raw ||
          physical.raw !== beforePhysical.raw ||
          physical.map !== beforePhysical.map
        )
          unavailable('retained copied Ammo construction changed')
        binding = { ...binding, source: token, active, registration, reference: undefined }
        fresh.push(binding)
      } else binding = { ...binding, active, registration, reference: undefined }
    }
    nextItems.set(id, binding)
    // Omitted retained future allocations keep authentic construction values,
    // never a zero or a permission to execute through a stale cached handle.
    if (!active) {
      const facts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading
      quantities.set(id, facts.initialQuantity)
    }
  }
  for (const [id, binding] of beforeItems)
    if (!nextItems.has(id)) unavailable('actual retained Ammo allocation was omitted from the final universe')
  for (const [id, binding] of beforeActors) {
    const row = selected(binding.entity),
      active = owners.get(id)?.entity === binding.entity
    if (row.active !== active) unavailable('actor activation differs from actual Reference/Ownership candidates')
    nextActors.set(id, { ...binding, active, registration })
    if (!active) {
      const facts = apply(methods.copiedActor, source, [
          binding.entity,
          copiedActorUniverse(id, owners.get(id), false),
        ]) as ReturnType<OriginalAmmoSource['copiedActor']>,
        raw = facts.raw.Critter as Record<string, unknown> | undefined
      if (facts.active || !raw) unavailable('inactive cache actor lacks actual historical construction')
      const fields = new Map<Slot, CacheValue>()
      for (const row of ORIGINAL_AMMO_TYPES) {
        const value = raw[row.cacheProperty]
        if (value !== undefined && value !== null && typeof value !== 'string')
          unavailable('inactive copied literal cache is invalid')
        fields.set(
          row.cacheProperty,
          Object.freeze({
            present: Object.hasOwn(raw, row.cacheProperty),
            available: value !== undefined,
            value: typeof value === 'string' ? value : null,
          }),
        )
      }
      caches.set(id, fields)
    }
  }
  // New copied actors are discovered only from the genuine final owner set;
  // the defining Source reader authenticates exact private graph ancestry.
  for (const [id, record] of owners) {
    const entity = record.entity
    if (!['Pc', 'Npc'].includes(entity.base.type) || nextActors.has(id)) continue
    if (readInventoryUnmanagedInitialAmmoActor(_self._p_options.ownership, record)) {
      const reference = selected(entity)
      if (
        !reference.active ||
        (reference.originKind !== 'initial-source' &&
          reference.originKind !== 'initial-modern' &&
          reference.originKind !== 'controlled')
      )
        unavailable('unmanaged cache actor lacks genuine active initial Reference origin')
      const lease = apply(captureLease, manager, [entity as unknown as Entity]) as EntityAllocationLease
      savedAppend(unmanaged, () => {
        if (!lease.isCurrent() || !readInventoryUnmanagedInitialAmmoActor(_self._p_options.ownership, record))
          unavailable('immutable initial cache lifetime changed')
        assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
      })
      continue
    }
    const facts = apply(methods.copiedActor, source, [entity, copiedActorUniverse(id, record, true)]) as ReturnType<
        OriginalAmmoSource['copiedActor']
      >,
      reference = selected(entity),
      component = entity.critter,
      raw = facts.raw.Critter as Record<string, unknown> | undefined
    if (!facts.active || !reference.active || !component || record.component !== component || !raw)
      unavailable('actual new copied cache actor required')
    const fields = new Map<Slot, CacheValue>()
    for (const row of ORIGINAL_AMMO_TYPES) {
      const present = Object.hasOwn(raw, row.cacheProperty),
        value = raw[row.cacheProperty]
      if (value !== undefined && value !== null && typeof value !== 'string')
        unavailable('copied literal cache construction is invalid')
      const field = Object.freeze({
        present,
        available: value !== undefined,
        value: typeof value === 'string' ? value : null,
      })
      if (!sameCache(field, cacheValue(component, row.cacheProperty)))
        unavailable('unowned copied cache differs from actual construction')
      fields.set(row.cacheProperty, field)
    }
    caches.set(id, fields)
    nextActors.set(id, {
      entity,
      id,
      runtimeId: entity.id,
      base: entity.base,
      type: entity.base.type,
      prototypeId: entity.base.prototype,
      critter: component,
      active: true,
      registration,
    })
  }
  // Keep the authentic unapplied image distinct from the saved next image.
  // Newly prepared bindings use their already-reviewed construction state;
  // existing bindings keep this owner's committed state, including inactive
  // retained allocations. No live value is adopted as a saved permission.
  const physicalQuantities = new savedMap<string, number>(),
    physicalCaches = new savedMap<string, ReadonlyMap<Slot, CacheValue>>()
  if (hint) {
    savedEach(nextItems, (binding, id) =>
      apply(privateMapSet, physicalQuantities, [
        id,
        savedGet(beforeItems, id) ? savedGet(before.quantities, id) : savedGet(quantities, id),
      ]),
    )
    savedEach(nextActors, (binding, id) =>
      apply(privateMapSet, physicalCaches, [
        id,
        savedGet(beforeActors, id) ? savedGet(before.caches, id) : savedGet(caches, id),
      ]),
    )
  }
  if (value !== undefined) {
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'caches,quantities,version' ||
      Reflect.get(value, 'version') !== 1 ||
      !Array.isArray(Reflect.get(value, 'quantities')) ||
      !Array.isArray(Reflect.get(value, 'caches'))
    )
      unavailable('invalid Ammo checkpoint')
    const saved = value as AmmoSnapshot,
      seen = new Set<string>(),
      seenActors = new Set<string>()
    if (saved.quantities.length > nextItems.size || saved.caches.length > nextActors.size)
      unavailable('saved Ammo partitions exceed actual retained members')
    for (const row of saved.quantities) {
      const binding = nextItems.get(row?.id)
      if (
        !binding?.active ||
        seen.has(row.id) ||
        Object.keys(row).sort().join(',') !== 'id,quantity,type' ||
        row.type !== binding.type
      )
        unavailable('saved Ammo item partition changed')
      ammoQuantityValue(row.quantity)
      seen.add(row.id)
      quantities.set(row.id, row.quantity)
    }
    if (seen.size !== [...nextItems.values()].filter(row => row.active).length)
      unavailable('saved Ammo quantity omitted an active allocation')
    for (const row of saved.caches) {
      const actor = nextActors.get(row?.id)
      if (
        !actor?.active ||
        seenActors.has(row.id) ||
        Object.keys(row).sort().join(',') !== 'fields,id' ||
        !Array.isArray(row.fields) ||
        row.fields.length !== 4
      )
        unavailable('saved Ammo cache partition changed')
      const fields = new Map<Slot, CacheValue>(),
        baseline = caches.get(row.id) ?? unavailable('actor construction cache absent')
      for (const [index, field] of row.fields.entries()) {
        const slot = ORIGINAL_AMMO_TYPES[index]!.cacheProperty,
          original = baseline.get(slot)!
        if (
          !field ||
          Object.keys(field).sort().join(',') !== 'available,present,slot,value' ||
          field.slot !== slot ||
          typeof field.present !== 'boolean' ||
          typeof field.available !== 'boolean' ||
          field.present !== original.present ||
          field.available !== original.available ||
          (field.value !== null && (typeof field.value !== 'string' || !field.value || field.value.length > 2048)) ||
          (!field.available && field.value !== null)
        )
          unavailable('saved literal Ammo cache field is invalid')
        fields.set(slot, Object.freeze({ present: field.present, available: field.available, value: field.value }))
      }
      caches.set(row.id, fields)
      seenActors.add(row.id)
    }
    if (seenActors.size !== [...nextActors.values()].filter(row => row.active).length)
      unavailable('saved Ammo cache omitted an active actor')
  }
  const next: State = { quantities, caches },
    writes: OwnWrite[] = [],
    beforeItemEntities = _self._p_itemEntities,
    beforeActorEntities = _self._p_actorEntities,
    nextItemEntities = new WeakMap<ItemEntity, ItemBinding>(),
    nextActorEntities = new WeakMap<AuthorityEntity, ActorBinding>()
  if (baseCandidate) baseCandidate.metadataStates.add(next)
  for (const binding of nextItems.values()) {
    nextItemEntities.set(binding.entity, binding)
    const quantity = quantities.get(binding.id)
    ammoQuantityValue(quantity)
    if (value !== undefined || !beforeItems.has(binding.id)) writes.push([binding.ammo, 'quantity', quantity])
  }
  for (const binding of nextActors.values()) {
    nextActorEntities.set(binding.entity, binding)
    for (const row of ORIGINAL_AMMO_TYPES) {
      const field = caches.get(binding.id)!.get(row.cacheProperty)!,
        current = cacheValue(binding.critter, row.cacheProperty)
      if (!sameCache(field, current)) {
        if (!field.present || !field.available || !current.present || !current.available)
          unavailable('restore cannot invent missing cache fields')
        writes.push([binding.critter, row.cacheProperty, field.value])
      }
    }
  }
  const identity = () => {
    _self._p_open()
    apply(methods.alive, source, [])
    ownerPlan.assertCurrent()
    checkCopiedUniverse()
    for (let i = 0; i < copiedChecks.length; i++) copiedChecks[i]!()
    for (let i = 0; i < unmanaged.length; i++) unmanaged[i]!()
    if (readManagerNativeRegistration(manager, registration, registry).completion !== 'open')
      unavailable('prepared Ammo registration was closed')
    for (const binding of nextItems.values()) {
      const entity = binding.entity
      if (
        entity.id !== binding.runtimeId ||
        entity.sourcePath !== binding.id ||
        entity.base !== binding.base ||
        entity.item !== binding.item ||
        !entity.ammo ||
        entity.ammo !== binding.ammo ||
        entity.base.prototype !== binding.prototypeId ||
        entity.ammo.type !== binding.type
      )
        unavailable('prepared Ammo identity changed')
      assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
    }
    for (const binding of nextActors.values()) {
      const entity = binding.entity
      if (
        entity.id !== binding.runtimeId ||
        entity.sourcePath !== binding.id ||
        entity.base !== binding.base ||
        entity.base.type !== binding.type ||
        entity.base.prototype !== binding.prototypeId ||
        entity.critter !== binding.critter
      )
        unavailable('prepared Ammo actor changed')
      assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
    }
  }
  if (hint) {
    if (
      !sameSavedImage(savedImage(input), hint.image) ||
      !sameSavedImage(savedImage(value), hint.image) ||
      context.universe !== weightHeaders!.universe ||
      !savedUniverseHeadersCurrent(context.universe, weightHeaders!)
    )
      unavailable('saved Ammo input or universe changed during full validation')
    const actual = _self._p_savedImage(nextItems, nextActors, next)
    if (!sameSavedImage(actual, hint.image))
      unavailable('saved Ammo image differs from the fully validated next state')
    _self._p_savedHint(context.savedChange!)
  }
  ownerPlan.assertCurrent()
  let phase: 'prepared' | 'applied' | 'rolled-back' | 'published' | 'discarded' = 'prepared'
  const metadataScope: RestoreMetadataScope | undefined = hint
      ? {
          active: true,
          phase: 'prepared',
          generation: _self._p_generation,
          engineRevision: _self._p_savedIdle(),
          serial: weightSerial,
          before,
          next,
          beforeItems,
          nextItems,
          registration,
          registry,
          ownership: context.ownership,
        }
      : undefined,
    metadataRef = metadataScope ? new savedWeakRef(metadataScope) : undefined,
    retireMetadata = () => {
      if (metadataScope && metadataRef) {
        metadataScope.active = false
        apply(savedSetDelete, _self._p_restoreMetadata, [metadataRef])
      }
    }
  if (metadataRef) apply(savedSetAdd, _self._p_restoreMetadata, [metadataRef])
  const weightScope: RestoreWeightScope | undefined = hint
      ? {
          active: true,
          generation: _self._p_generation,
          serial: weightSerial,
          engineRevision: _self._p_savedIdle(),
          before,
          next,
          registration,
          registry,
          universe: context.universe,
          ownership: context.ownership,
          references: context.references,
          records: weightHeaders!.records,
          retained: weightHeaders!.retained,
          owners: weightHeaders!.owners,
          items: nextItemEntities,
          bindings: nextItems,
          actors: nextActors,
          physicalBefore: { quantities: physicalQuantities, caches: physicalCaches },
          identity,
        }
      : undefined,
    weightView: AuthorityAmmoRestoreWeight | undefined = weightScope
      ? savedFreeze({ profile: 'authority-ammo-restore-weight-v1', version: 1 })
      : undefined,
    revokeWeight = () => {
      if (weightScope) weightScope.active = false
    }
  if (weightView && weightScope)
    apply(savedWeakSet, restoreWeights, [
      weightView,
      { owner: new savedWeakRef(_self), scope: new savedWeakRef(weightScope) } satisfies RestoreWeightProof,
    ])
  const exact = prepareExactWrites(writes, identity, identity),
    beforeItemMap = _self._p_items,
    beforeActorMap = _self._p_actors,
    cleanup = () => {
      const rows = _self._p_restoreRecords.get(registration)
      if (rows) {
        for (const row of rows.values())
          if (_self._p_preparingRecords.get(row.entity) === row) _self._p_preparingRecords.delete(row.entity)
        _self._p_restoreRecords.delete(registration)
      }
    }
  return {
    ...(weightView ? { weightView } : {}),
    preflight: after => {
      if (
        _self._p_state !== (after ? next : before) &&
        !(baseCandidate && !after && _self._p_state === baseCandidate.before)
      )
        unavailable('Ammo world phase was superseded')
      identity()
      exact.preflight(after)
    },
    apply: () => {
      revokeWeight()
      if (!['prepared', 'rolled-back'].includes(phase) || _self._p_state !== before)
        unavailable('Ammo world must apply after its actual item metadata baseline')
      const flags = readOwnershipTerrainFlags(context.ownership, manager, registry, _self._p_options.ownership)
      if (flags.phase !== 'after' || (manager.entities as unknown) !== registry)
        unavailable('Ammo restore requires installed physical Ownership/registration')
      for (const binding of nextItems.values())
        binding.lease = apply(captureLease, manager, [binding.entity as unknown as Entity])
      for (const binding of nextActors.values())
        binding.lease = apply(captureLease, manager, [binding.entity as unknown as Entity])
      exact.apply()
      _self._p_items = nextItems
      _self._p_actors = nextActors
      _self._p_itemEntities = nextItemEntities
      _self._p_actorEntities = nextActorEntities
      _self._p_state = next
      _self._p_generation++
      phase = 'applied'
      if (metadataScope) metadataScope.phase = phase
    },
    rollback: () => {
      revokeWeight()
      if (phase !== 'applied') return
      if (_self._p_state !== next) unavailable('Ammo world rollback was superseded')
      exact.rollback()
      _self._p_items = beforeItemMap
      _self._p_actors = beforeActorMap
      _self._p_itemEntities = beforeItemEntities
      _self._p_actorEntities = beforeActorEntities
      _self._p_state = before
      _self._p_generation++
      phase = 'rolled-back'
      if (metadataScope) {
        metadataScope.generation = _self._p_generation
        metadataScope.engineRevision = _self._p_savedIdle()
        metadataScope.phase = phase
      }
    },
    publish: () => {
      revokeWeight()
      if (phase !== 'applied') unavailable('only installed Ammo world may publish')
      try {
        for (const binding of fresh) {
          apply(binding.provenance === 'normal' ? methods.publishBirth : methods.publishCopy, source, [
            binding.source,
            binding.entity,
          ])
        }
      } finally {
        phase = 'published'
        if (metadataScope) metadataScope.phase = phase
        retireMetadata()
        cleanup()
      }
    },
    discard: () => {
      revokeWeight()
      if (phase === 'applied' || phase === 'published') unavailable('installed Ammo world cannot be discarded')
      phase = 'discarded'
      if (metadataScope) metadataScope.phase = phase
      retireMetadata()
      cleanup()
    },
  }
}

export function snapshot(_self: AuthorityAmmo): AmmoSnapshot {
  _self.validateCurrent()
  return {
    version: 1,
    quantities: [..._self._p_items.values()]
      .filter(row => row.active)
      .map(row => ({ id: row.id, type: row.type, quantity: _self._p_state.quantities.get(row.id)! }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    caches: [..._self._p_state.caches]
      .filter(([id]) => _self._p_actors.get(id)?.active)
      .map(([id, fields]) => ({
        id,
        fields: ORIGINAL_AMMO_TYPES.map(row => ({ slot: row.cacheProperty, ...fields.get(row.cacheProperty)! })),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  }
}

export function dispose(_self: AuthorityAmmo): void {
  if ([..._self._p_pending].some(row => row.phase === 'applied'))
    unavailable('cannot dispose an applied unretired candidate')
  _self._p_closed = true
  _self._p_generation++
  _self._p_restoreMetadata.clear()
  _self._p_pending.clear()
  _self._p_restoreRecords.clear()
  _self._p_items.clear()
  _self._p_actors.clear()
  _self._p_state = { quantities: new Map(), caches: new Map() }
}
