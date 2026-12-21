import { authorityProfile } from '../../../shared/profiler/runtime'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
import type AuthorityAmmo from '../AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from '../AuthorityAmmo'
import type { OriginalAmmoPhysicalConstruction } from '../OriginalAmmoSource'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapForEach,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  failure as error,
  exactKeys,
  integer,
  validPosition,
  position,
  samePosition as same,
  type AuthorityEntity,
  type ActorEntity,
  type ItemEntity,
  type AuthorityMap,
  type AuthorityTile,
  type InventoryComponent,
  type InventoryEntry,
  type Position,
  type Outcome,
  type OwnWrite,
  type Transaction,
  type ItemComponent,
  type VisualComponent,
} from '../AuthorityTypes'
import { types } from 'node:util'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { ContainerPolicy } from '../ContainerInteractions'
import Location from '../../../shared/Location'
import Vec2 from '../../../shared/misc/Vec2'
import GameMap from '../../../shared/map/GameMap'
import Sector from '../../../shared/map/Sector'
import { SectorGrid } from '../../../shared/map/SectorGrid'
import SectorCache, { hasSectorCacheNativeMissMetadata } from '../../../shared/map/SectorCache'
import { channel, Channel } from 'node:diagnostics_channel'
import { readPrototypeNativeComponentGetTarget } from '../../../shared/entity/Prototype'
import {
  authorityEntities,
  authorityMaps,
  activeAuthorityMap,
  sameAuthorityWorld,
  authorityMapId,
} from '../AuthorityWorldScope'
import { carryingState, type CarryingState } from '../../../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../../../shared/equipment/Equipment'
import Flags from '../../../shared/Flags'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type Entity from '../../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityAllocationLease,
} from '../../../shared/entity/Manager'
import AuthoritySectorPlacement, { type SectorPlacementTransaction } from '../AuthoritySectorPlacement'
import type { OriginalStartingClothing } from '../OriginalStartingInventory'
import {
  captureOriginalItemIdentification,
  originalItemIdentificationFlags,
  validateOriginalItemIdentification,
  type OriginalItemIdentificationProfile,
} from '../OriginalItemIdentification'
import {
  originalInventorySpecialLocation,
  originalInventoryItemWeight,
  OriginalInventoryLayoutReview,
  withOriginalInventoryLayoutReview,
} from '../../trade/OriginalInventoryGrid'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from '../AuthorityContainerBirths'
import {
  assertAuthorityItemLifecycleTransactions,
  coordinateAuthorityItemLifecycleDraft,
} from '../AuthorityItemTransactions'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentOwnershipRestore } from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcScriptMovementRoot } from '../AuthorityOriginalNpcScriptMovement'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContentBindings,
} from '../OriginalNpcEquipmentContent'
import type { ContainerEntity } from '../AuthorityTypes'
import type { AuthoritySpatialPose } from '../AuthoritySpatialOperations'
import OwnedGroundOrder from '../OwnedGroundOrder'
import AuthorityItemSpatialOperations, {
  captureAuthorityItemSpatialState,
  captureAuthorityItemSpatialPlan,
  type AuthorityItemSpatialKind,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
  type AuthorityItemSpatialState,
} from '../AuthorityItemSpatialOperations'
import InventoryOwnership from '../InventoryOwnership'
import {
  ITEM_LABELS,
  MAX_ITEMS,
  componentOf,
  copyEntries,
  effectiveInventory,
  entitiesOf,
  equipmentApply,
  equipmentCapture,
  equipmentEnrollment,
  equipmentFreeze,
  equipmentLocation,
  equipmentMap,
  equipmentMapDelete,
  equipmentMapGet,
  equipmentMapSet,
  equipmentMapSize,
  equipmentWeakGet,
  equipmentWeakSet,
  hasKeyRing,
  keyMatchesLock,
  npcPickupDefine,
  npcPickupDescriptor,
  npcPickupError,
  npcPickupHasOwn,
  npcPickupIsProxy,
  npcPickupWeakRef,
  ownershipCensusChanged,
  prepareExactWrites,
  prepareOwnWrites,
  validKeyId,
  validateInventoryOwnership,
  validateOwnership,
  weightIdentity,
  wornLocation,
  type InventoryOriginalNpcEquipmentExpected,
  type NativeEquipmentProjection,
  type NativeEquipmentRemoval,
  type NativePublicationCensus,
  type SourceEquipmentBinding,
} from './support-1'
import {
  copyFlags,
  withItemSectors,
  type ActorInventory,
  type DestructionDrop,
  type ForcedRemovalToken,
  type GoldOwnershipUniverse,
  type GroundItem,
  type InventoryItem,
  type InventoryNpcPickupSupplierReview,
  type ItemRecord,
  type ItemResult,
  type NativeContainerRecord,
  type NativeDropTarget,
  type OwnershipTransaction,
  type Placement,
} from './support-2'
import {
  npcPickupIdentityMethods,
} from '../InventoryOwnership'

export function _m_stageOriginalNpcEquipmentRemoval(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  transactions: AuthorityItemTransactions,
  item: ItemEntity,
  holder: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ForcedRemovalToken {
  _self._p_equipmentOwner(transactions, draft)
  const source = _self._p_sourceEquipmentContext(owner, expected, item)
  if (holder !== source.expected.actor || equipmentEnrollment(owner, expected).transactions !== transactions)
    throw new Error('Source equipment removal tuple changed')
  return _self._p_stageEquipmentRemoval(transactions, item, holder, draft, source)
}

export function _m__p_stageEquipmentRemoval(_self: InventoryOwnership, 
  transactions: AuthorityItemTransactions,
  item: ItemEntity,
  holder: AuthorityEntity,
  draft: ScriptTransactionDraft,
  source?: SourceEquipmentBinding,
): ForcedRemovalToken {
  const manager = _self._p_equipmentOwner(transactions, draft)
  return draft.guard(() => {
    if (!item || !holder || types.isProxy(item) || types.isProxy(holder))
      throw new Error('Native equipment requires actual item and holder')
    const record =
        source?.record ??
        (equipmentApply(equipmentWeakGet, _self.nativeItemRecords, [item]) as ItemRecord | undefined),
      owner = _self.owners.get(holder.sourcePath),
      view = record && _self.itemView(item.sourcePath, draft)
    if (
      !record ||
      record.entity !== item ||
      _self.items.get(item.sourcePath) !== record ||
      !(source ? _self._p_sourceEquipmentRecord(record) === source : _self.nativeRecord(record)) ||
      owner?.entity !== holder ||
      !['Pc', 'Npc'].includes(holder.base.type) ||
      registryMapGet(manager.entities, item.id) !== item ||
      registryMapGet(manager.entities, holder.id) !== holder ||
      !view ||
      view.parent !== holder.sourcePath ||
      !view.projectedInventory ||
      !equipmentLocation(view.invLocation) ||
      item.map !== holder.map
    )
      throw new Error('Native equipment requires current reviewed same-holder inventory')
    const leases = equipmentFreeze([
        equipmentApply(equipmentCapture, manager, [item]),
        equipmentApply(equipmentCapture, manager, [holder]),
      ]) as readonly EntityAllocationLease[],
      location = view.invLocation,
      token = _self._p_stageForcedRemoval(item.sourcePath, holder.sourcePath, draft, source)
    for (const lease of leases) if (!lease.isCurrent()) throw new Error('Native equipment allocation expired')
    equipmentApply(equipmentWeakSet, _self._p_equipmentRemovals, [
      token,
      equipmentFreeze({ transactions, draft, item, holder, location, leases, source }),
    ])
    return token
  })
}

export function _m_stageOriginalNpcEquipmentInsertion(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  transactions: AuthorityItemTransactions,
  item: ItemEntity,
  holder: AuthorityEntity,
  location: number,
  draft: ScriptTransactionDraft,
  removal: ForcedRemovalToken,
): void {
  _self._p_equipmentOwner(transactions, draft)
  const source = _self._p_sourceEquipmentContext(owner, expected, item)
  if (holder !== source.expected.actor || equipmentEnrollment(owner, expected).transactions !== transactions)
    throw new Error('Source equipment insertion tuple changed')
  _self._p_stageEquipmentInsertion(transactions, item, holder, location, draft, removal, source)
}

export function _m__p_stageEquipmentInsertion(_self: InventoryOwnership, 
  transactions: AuthorityItemTransactions,
  item: ItemEntity,
  holder: AuthorityEntity,
  location: number,
  draft: ScriptTransactionDraft,
  removal: ForcedRemovalToken,
  source?: SourceEquipmentBinding,
): void {
  _self._p_equipmentOwner(transactions, draft)
  draft.guard(() => {
    const context = equipmentApply(equipmentWeakGet, _self._p_equipmentRemovals, [removal]) as
      | NativeEquipmentRemoval
      | undefined
    if (
      !context ||
      context.source !== source ||
      context.transactions !== transactions ||
      context.draft !== draft ||
      context.item !== item ||
      context.holder !== holder ||
      !equipmentLocation(location) ||
      (!wornLocation(location) && !wornLocation(context.location))
    )
      throw new Error('Native equipment requires its exact same-draft removal continuation and slot')
    if (source && !wornLocation(location) && location !== source.source.sourceInvLocation)
      throw new Error('Source equipment unworn location must retain its original source location')
    for (const lease of context.leases) if (!lease.isCurrent()) throw new Error('Native equipment allocation expired')
    const candidate = _self.candidate(draft),
      record = candidate.records.get(item.sourcePath),
      owner = candidate.owners.get(holder.sourcePath),
      inventory = candidate.snapshot.owners.find(row => row.id === holder.sourcePath),
      row = candidate.snapshot.items.find(row => row.id === item.sourcePath),
      proof = _self.removalTokens.get(removal)
    if (
      !record ||
      record.entity !== item ||
      !(source ? _self._p_sourceEquipmentRecord(record) === source : _self.nativeRecord(record)) ||
      owner?.entity !== holder ||
      !['Pc', 'Npc'].includes(holder.base.type) ||
      !inventory ||
      !row ||
      !proof ||
      proof.used ||
      proof.draft !== draft ||
      proof.record !== record ||
      candidate.forced.get(item.sourcePath) !== removal ||
      removal.holder !== holder ||
      row.parent !== holder.sourcePath ||
      row.inventoryLocation !== -1 ||
      inventory.items.some(entry => entry.id === item.sourcePath) ||
      _self.isDestroyed(item.sourcePath, draft) ||
      candidate.removed.has(item.sourcePath) ||
      candidate.picked.has(item.sourcePath)
    )
      throw new Error('Native equipment removal was superseded')
    if (
      wornLocation(location) &&
      inventory.items.some(entry =>
        candidate.snapshot.items.some(
          value =>
            value.id === entry.id && value.parent === holder.sourcePath && value.inventoryLocation === location,
        ),
      )
    )
      throw new Error('Native equipment slot is occupied')
    const entries = source
        ? _self._p_compactEquipmentInventory(
            holder.sourcePath,
            inventory.items,
            candidate.records,
            candidate.originalGoldRecipients,
          )
        : _self.compactInventoryList(
            holder.sourcePath,
            inventory.items,
            candidate.records,
            candidate.originalGoldRecipients,
            draft,
          ),
      before = source
        ? _self.itemSpatialState(item.sourcePath, draft)
        : _self.itemSpatialBefore(item.sourcePath, draft, 'held-insert')
    if (entries.length >= MAX_ITEMS) throw new Error('Native equipment inventory is full')
    proof.used = true
    candidate.forced.delete(item.sourcePath)
    inventory.items = [...entries, { id: item.sourcePath, slot: entries.length }]
    inventory.inventoryIndex = inventory.items.length
    row.parent = holder.sourcePath
    row.groundLocation = null
    row.inventoryLocation = location
    if (_self.multipleMaps) row.groundMapId = null
    let projected = equipmentApply(equipmentWeakGet, _self._p_equipmentDrafts, [draft]) as
      | Map<ItemEntity, NativeEquipmentProjection>
      | undefined
    if (!projected) {
      projected = new equipmentMap()
      equipmentApply(equipmentWeakSet, _self._p_equipmentDrafts, [draft, projected])
    }
    equipmentApply(equipmentMapSet, projected, [item, equipmentFreeze({ holder, location })])
    candidate.inventoryChanged = true
    if (source) _self._p_appendOriginalNpcEquipmentSpatial(item, draft, before)
    else _self.appendItemSpatial(item.sourcePath, draft, 'held-insert', before)
  })
}

export function _m__p_checkEquipmentLocation(_self: InventoryOwnership, 
  record: ItemRecord,
  value: unknown,
  owner: AuthorityEntity | undefined,
  destroyed: boolean,
  staged: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined,
  next: Map<ItemEntity, NativeEquipmentProjection>,
): asserts value is number {
  const expected = ((staged && equipmentApply(equipmentMapGet, staged, [record.entity])) ||
    equipmentApply(equipmentMapGet, _self._p_equipmentCurrent, [record.entity])) as NativeEquipmentProjection | undefined
  if (
    !destroyed &&
    expected &&
    expected.location === value &&
    expected.holder === owner &&
    equipmentLocation(value) &&
    (_self.nativeRecord(record) ||
      (_self._p_sourceEquipmentRecord(record) && owner?.sourcePath === record.initialOwner)) &&
    owner &&
    ['Pc', 'Npc'].includes(owner.base.type)
  ) {
    if (value !== record.originalItemGrid) equipmentApply(equipmentMapSet, next, [record.entity, expected])
    return
  }
  const source = _self._p_sourceEquipmentRecord(record)
  if (source && !_self.nativeRecord(record)) {
    if (destroyed || owner !== source.expected.actor || value !== source.source.sourceInvLocation)
      throw new Error('Source equipment slot requires an authentic equipment or restore projection')
  } else _self.checkOriginalItemLocation(value, record.originalItemGrid!, owner?.base.type, destroyed)
  equipmentApply(equipmentMapDelete, next, [record.entity])
}

export function _m__p_npcPickupItemsTransaction(_self: InventoryOwnership, transaction: OwnershipTransaction, next: Map<string, ItemRecord>): OwnershipTransaction {
  const binding = _self._p_npcPickupNativeBinding
  if (!binding || next === binding.items) return transaction
  const slot = npcPickupDescriptor(_self, 'items')
  if (
    !slot ||
    !npcPickupHasOwn(slot, 'value') ||
    slot.value !== binding.items ||
    npcPickupIsProxy(slot.value) ||
    npcPickupIsProxy(next)
  )
    throw new npcPickupError('NPC pickup table preparation requires its exact current DATA Map')
  equipmentApply(equipmentMapSize, slot.value, [])
  equipmentApply(equipmentMapSize, next, [])
  return InventoryOwnership._p_npcPickupItemsReceipt(
    new npcPickupWeakRef(_self),
    new npcPickupWeakRef(binding),
    new npcPickupWeakRef(binding.items),
    new npcPickupWeakRef(next),
    equipmentFreeze({ writable: slot.writable, enumerable: slot.enumerable, configurable: slot.configurable }),
    transaction,
  )
}

export function _m__p_equipmentTransaction(_self: InventoryOwnership, 
  transaction: OwnershipTransaction,
  before: Map<ItemEntity, NativeEquipmentProjection>,
  after: Map<ItemEntity, NativeEquipmentProjection>,
): OwnershipTransaction {
  if (equipmentApply(equipmentMapSize, before, []) === 0 && equipmentApply(equipmentMapSize, after, []) === 0)
    return transaction
  let applied = false
  const check = (state: Map<ItemEntity, NativeEquipmentProjection>) => {
    if (_self._p_equipmentCurrent !== state) throw new Error('Native equipment projection was superseded')
  }
  return {
    preflight: installed => {
      check(installed ? after : before)
      transaction.preflight(installed)
    },
    apply: () => {
      check(before)
      transaction.apply()
      _self._p_equipmentCurrent = after
      applied = true
    },
    rollback: () => {
      if (!applied) return
      check(after)
      transaction.rollback()
      _self._p_equipmentCurrent = before
      applied = false
    },
  }
}

export function _m__p_stageForcedRemoval(_self: InventoryOwnership, 
  id: string,
  expectedHolderId: string,
  draft: ScriptTransactionDraft,
  source?: SourceEquipmentBinding,
): ForcedRemovalToken {
  return draft.guard(() => {
    const candidate = _self.candidate(draft),
      record = candidate.records.get(id),
      view = _self.itemView(id, draft)
    const ownerId = expectedHolderId === _self.actor.id ? _self.actor.sourcePath : expectedHolderId,
      owner = candidate.owners.get(ownerId)
    if (
      !record ||
      !view ||
      view.destroyed ||
      !owner ||
      view.parent !== ownerId ||
      candidate.forced.has(id) ||
      candidate.removed.has(id) ||
      !(source
        ? source.record === record &&
          source.expected.actor === owner.entity &&
          _self._p_sourceEquipmentRecord(record) === source
        : _self.nativeRecord(record) || (record.mutableGold && _self.goldReview?.(record.entity) === true))
    )
      throw new Error('Native forced removal is unavailable')
    if (record.mutableAmmo) _self.ammoRemoved?.(id, ownerId, draft)
    const inventory = candidate.snapshot.owners.find(row => row.id === ownerId)!,
      item = candidate.snapshot.items.find(row => row.id === id)!
    if (!inventory || !item || inventory.items.filter(entry => entry.id === id).length !== 1)
      throw new Error('Native forced removal is not reciprocal')
    inventory.items = source
      ? _self._p_compactEquipmentInventory(
          ownerId,
          inventory.items.filter(entry => entry.id !== id),
          candidate.records,
          candidate.originalGoldRecipients,
        )
      : _self.compactInventoryList(
          ownerId,
          inventory.items.filter(entry => entry.id !== id),
          candidate.records,
          candidate.originalGoldRecipients,
          draft,
        )
    inventory.inventoryIndex = inventory.items.length
    item.groundLocation = null
    if (_self.multipleMaps) item.groundMapId = null
    if (record.originalItemGrid !== undefined || (_self.originalGoldGrid && record.mutableGold))
      item.inventoryLocation = -1
    if (record.mutableGold) _self.goldRemoved?.(id, ownerId, draft)
    const token: ForcedRemovalToken = Object.freeze({
      itemId: id,
      holder: owner.entity,
      holderId: owner.entity === _self.actor ? _self.actor.id : ownerId,
    })
    _self.removalTokens.set(token, { draft, record, used: false })
    candidate.forced.set(id, token)
    candidate.destructionHolders.add(token.holderId)
    candidate.inventoryChanged = true
    return token
  })
}

export function _m_finishDrop(_self: InventoryOwnership, 
  id: string,
  token: ForcedRemovalToken,
  target: Readonly<NativeDropTarget>,
  draft: ScriptTransactionDraft,
): void {
  draft.guard(() => {
    if (
      (equipmentApply(equipmentWeakGet, _self._p_equipmentRemovals, [token]) as NativeEquipmentRemoval | undefined)
        ?.source
    )
      throw new Error('Source equipment removal cannot become a Drop continuation')
    const candidate = _self.candidate(draft),
      proof = _self.removalTokens.get(token)
    if (
      !proof ||
      proof.used ||
      proof.draft !== draft ||
      token.itemId !== id ||
      candidate.forced.get(id) !== token ||
      candidate.records.get(id) !== proof.record
    )
      throw new Error('Native removal continuation changed')
    proof.used = true
    candidate.forced.delete(id)
    // Native004415C0 observes nested destruction before reading/writing pose.
    if (_self.isDestroyed(id, draft)) return
    const map = target && authorityMaps(_self.bindingMap).find(map => authorityMapId(map) === target.mapId)
    if (!map || !_self.nativeGroundPositionValid(target.location, map))
      throw new Error('Native drop geometry is unavailable')
    const row = candidate.snapshot.items.find(row => row.id === id)!
    if (row.parent !== token.holder.sourcePath || candidate.removed.has(id))
      throw new Error('Native removal hook reparented an unfinished drop')
    const before = _self.itemSpatialBefore(id, draft, 'drop')
    row.parent = null
    row.groundLocation = [...target.location]
    row.nativePose = { mapId: target.mapId, location: [...target.location], offset: [0, 0] }
    if (_self.multipleMaps) row.groundMapId = target.mapId
    if (proof.record.originalItemGrid !== undefined || (_self.originalGoldGrid && proof.record.mutableGold))
      row.inventoryLocation = -1
    candidate.inventoryChanged = true
    _self.appendItemSpatial(id, draft, 'drop', before)
  })
}

export function _m_finishPickedItemDrop(_self: InventoryOwnership, 
  id: string,
  expectedOwnerId: string,
  target: Readonly<NativeDropTarget>,
  draft: ScriptTransactionDraft,
): void {
  draft.guard(() => {
    expectedOwnerId = expectedOwnerId === _self.actor.id ? _self.actor.sourcePath : expectedOwnerId
    const candidate = _self.candidate(draft),
      record = candidate.records.get(id),
      row = candidate.snapshot.items.find(item => item.id === id)
    if (
      !record ||
      !(
        (_self.originalGoldGrid && record.mutableGold && _self.goldReview?.(record.entity)) ||
        _self._p_ammoPhysicalRecord(record)
      ) ||
      !row
    )
      throw new Error('Unreviewed native picked item drop')
    if (_self.isDestroyed(id, draft)) return
    const owner = candidate.owners.get(expectedOwnerId),
      inventory = candidate.snapshot.owners.find(item => item.id === expectedOwnerId)
    if (
      !owner ||
      !inventory ||
      candidate.picked.get(id) !== expectedOwnerId ||
      row.parent !== expectedOwnerId ||
      inventory.items.some(entry => entry.id === id) ||
      candidate.forced.has(id) ||
      candidate.removed.has(id)
    )
      throw new Error('Native picked Gold continuation changed')
    const map = target && authorityMaps(_self.bindingMap).find(value => authorityMapId(value) === target.mapId)
    if (!map || !_self.nativeGroundPositionValid(target.location, map))
      throw new Error('Native picked Gold drop geometry is unavailable')
    const before = _self.itemSpatialBefore(id, draft, 'drop')
    candidate.picked.delete(id)
    row.parent = null
    row.groundLocation = [...target.location]
    row.nativePose = { mapId: target.mapId, location: [...target.location], offset: [0, 0] }
    if (_self.multipleMaps) row.groundMapId = target.mapId
    candidate.inventoryChanged = true
    _self.appendItemSpatial(id, draft, 'drop', before)
  })
}

export function _m_stageItemPickup(_self: InventoryOwnership, id: string, ownerId: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    if (ownerId === _self.actor.id) ownerId = _self.actor.sourcePath
    const candidate = _self.candidate(draft),
      record = candidate.records.get(id),
      view = _self.itemView(id, draft),
      owner = candidate.owners.get(ownerId),
      row = candidate.snapshot.items.find(row => row.id === id)
    if (
      !record ||
      !view ||
      !row ||
      !owner ||
      view.destroyed ||
      view.parent !== null ||
      view.projectedInventory ||
      candidate.forced.has(id) ||
      candidate.removed.has(id) ||
      candidate.picked.has(id) ||
      !_self.nativeGroundRecord(record)
    )
      throw new Error('Native ground pickup is unavailable')
    const before = _self.itemSpatialBefore(id, draft, 'pickup')
    row.parent = ownerId
    row.groundLocation = null
    if (_self.multipleMaps) row.groundMapId = null
    candidate.picked.set(id, ownerId)
    candidate.inventoryChanged = true
    _self.appendItemSpatial(id, draft, 'pickup', before)
  })
}

export function _m_stageItemInsertion(_self: InventoryOwnership, 
  id: string,
  ownerId: string,
  inventoryLocation: number,
  draft: ScriptTransactionDraft,
  removal?: ForcedRemovalToken,
): void {
  draft.guard(() => {
    if (ownerId === _self.actor.id) ownerId = _self.actor.sourcePath
    const candidate = _self.candidate(draft),
      record = candidate.records.get(id),
      owner = candidate.owners.get(ownerId)
    const row = candidate.snapshot.items.find(row => row.id === id),
      inventory = candidate.snapshot.owners.find(row => row.id === ownerId)
    const proof = removal ? _self.removalTokens.get(removal) : undefined
    const picked = candidate.picked.get(id) === ownerId
    if (
      removal &&
      (!proof ||
        proof.used ||
        proof.draft !== draft ||
        removal.itemId !== id ||
        candidate.forced.get(id) !== removal ||
        proof.record !== record)
    )
      throw new Error('Native removal continuation changed')
    if (
      !record ||
      !_self.nativeRecord(record) ||
      !owner ||
      !inventory ||
      !row ||
      (row.parent !== null && !picked && (!proof || row.parent !== removal!.holder.sourcePath)) ||
      _self.isDestroyed(id, draft) ||
      candidate.removed.has(id) ||
      (candidate.forced.has(id) && !removal) ||
      inventory.items.length >= MAX_ITEMS
    )
      throw new Error('Native item insertion requires a detached reviewed item')
    _self.checkOriginalItemLocation(inventoryLocation, record.originalItemGrid!, owner.entity.base.type, false)
    const entries = _self.compactInventoryList(
      ownerId,
      inventory.items,
      candidate.records,
      candidate.originalGoldRecipients,
      draft,
    )
    const before = _self.itemSpatialBefore(id, draft, 'held-insert')
    // Held transfer never calls object_drop or object_pickup. Consume only
    // the exact removal continuation and retain LOCATION, offsets and map.
    if (proof) {
      proof.used = true
      candidate.forced.delete(id)
    }
    candidate.picked.delete(id)
    inventory.items = [...entries, { id, slot: entries.length }]
    inventory.inventoryIndex = inventory.items.length
    row.parent = ownerId
    row.groundLocation = null
    row.inventoryLocation = inventoryLocation
    if (_self.multipleMaps) row.groundMapId = null
    candidate.inventoryChanged = true
    _self.appendItemSpatial(id, draft, 'held-insert', before)
  })
}

export function _m_finishDestruction(_self: InventoryOwnership, id: string, drop: DestructionDrop, draft: ScriptTransactionDraft): void {
  const candidate = _self.candidate(draft)
  if (candidate.removed.get(id) !== drop) throw new Error('Item destruction continuation changed')
  const row = candidate.snapshot.items.find(row => row.id === id)!
  const beforeDrop = drop.holder ? _self.itemSpatialBefore(id, draft, 'drop') : null
  if (drop.holder) {
    row.parent = null
    row.groundLocation = [...drop.location]
    if (_self.multipleMaps) row.groundMapId = authorityMapId(drop.map)
    if (_self.hasItemPose(candidate.records.get(id)!))
      row.nativePose = { mapId: authorityMapId(drop.map)!, location: [...drop.location], offset: [0, 0] }
    _self.appendItemSpatial(id, draft, 'drop', beforeDrop)
  }
  const before = _self.itemSpatialBefore(id, draft, 'destroy')
  // The legacy owned destruction profile projects offset0. Native unheld
  // destruction separately preserves its exact captured offset.
  if (_self.hasItemPose(candidate.records.get(id)!) && !_self.nativeGroundRecord(candidate.records.get(id)!)) {
    row.nativePose = { mapId: authorityMapId(drop.map)!, location: [...drop.location], offset: [0, 0] }
  }
  candidate.snapshot.destroyed.push({
    id,
    location: [...drop.location],
    ...(_self.multipleMaps ? { mapId: authorityMapId(drop.map)! } : {}),
  })
  row.parent = null
  row.groundLocation = null
  if (_self.multipleMaps) row.groundMapId = null
  candidate.removed.delete(id)
  candidate.picked.delete(id)
  _self.appendItemSpatial(id, draft, 'destroy', before)
  _self.ownedGroundOrder?.stageDestruction(id, drop.map, drop.location, draft)
}

export function _m_actorInventory(_self: InventoryOwnership, draft?: ScriptTransactionDraft, allowCommittedWalkRead = false): Outcome<ActorInventory> {
  if (draft)
    return draft.guard(() => {
      if (allowCommittedWalkRead && !_self.candidates.has(draft)) {
        const live = _self._p_committedActorInventory()
        // This motion read only consumes carrying weight. Ammo can change
        // weight through its own draft ledger, even without an item move.
        if (live.code === undefined && !live.items.some(item => item.type === 'Ammo') && !_self.candidates.has(draft))
          return live
      }
      if (_self.actor.sourcePath !== '16086.json' || !_self.owners.has(_self.actor.sourcePath))
        return error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
      const candidate = _self.candidate(draft),
        owner = _self.inventoryOwnerView(_self.actor.sourcePath, draft),
        ids = new Set<string>(),
        slots = new Set<number>(),
        capacity = _self.carryCapacity(),
        universe: GoldOwnershipUniverse = _self.candidateUniverse(candidate)
      if (
        owner.entity !== _self.actor ||
        owner.inventoryIndex !== owner.entries.length ||
        owner.entries.length > MAX_ITEMS
      )
        throw new Error('Invalid candidate actor inventory')
      const items: InventoryItem[] = owner.entries.map((entry, index) => {
        const record = candidate.records.get(entry.id),
          view = _self.itemView(entry.id, draft)
        if (
          !record ||
          !view ||
          view.entity !== record.entity ||
          record.entity.sourcePath !== entry.id ||
          record.type !== record.entity.base.type ||
          record.prototypeId !== record.entity.base.prototype ||
          !view.projectedInventory ||
          view.destroyed ||
          view.parent !== _self.actor.sourcePath ||
          ids.has(entry.id) ||
          slots.has(entry.slot) ||
          !integer(entry.slot) ||
          entry.slot < 0 ||
          (_self.nativeGoldOwners.has(_self.actor.sourcePath) && entry.slot !== index) ||
          candidate.snapshot.items.filter(row => row.id === entry.id).length !== 1 ||
          candidate.removed.has(entry.id) ||
          candidate.forced.has(entry.id)
        )
          throw new Error('Candidate actor inventory is not reciprocal')
        ids.add(entry.id)
        slots.add(entry.slot)
        const row: InventoryItem = {
          id: entry.id,
          slot: entry.slot,
          label: ITEM_LABELS[record.type] || record.type,
          type: record.type,
          prototypeId: record.prototypeId,
          ...(capacity === null
            ? {}
            : {
                weight: _self.weightOf(entry.id, universe, draft),
                ...(_self.carriedArmor.has(entry.id) ? { weightProfile: 'original-starting-armor-v1' as const } : {}),
              }),
        }
        if (record.type === 'Gold' || record.type === 'Ammo') {
          if (
            record.type === 'Gold' &&
            (!record.mutableGold || !_self.goldReview?.(record.entity) || !_self.goldQuantity)
          )
            throw new Error('Candidate Gold requires the bound currency ledger')
          if (record.mutableAmmo && (!_self.ammoReview?.(record.entity) || !_self.ammoQuantity))
            throw new Error('Candidate Ammo requires the bound ammunition owner')
          const value: unknown =
            record.type === 'Gold'
              ? _self.goldQuantity!(entry.id, draft)
              : record.mutableAmmo
                ? _self.ammoQuantity!(entry.id, draft)
                : record.entity.ammo?.quantity
          if (value && ['object', 'function'].includes(typeof value)) void Promise.resolve(value).catch(() => {})
          if (!integer(value) || value < (record.type === 'Ammo' ? 0 : 1) || value > 0x7fffffff)
            throw new Error('Invalid candidate inventory quantity')
          row.quantity = value
        }
        return row
      })
      candidate.checkBaseline()
      return {
        ownerId: _self.actor.sourcePath,
        items,
        ...(capacity === null
          ? _self.getCarryCapacity
            ? { carrying: { supported: false as const } }
            : {}
          : { carrying: carryingState(_self.totalWeight(items), capacity) }),
      }
    })
  return _self._p_committedActorInventory()
}

export function _m__p_committedActorInventory(_self: InventoryOwnership): Outcome<ActorInventory> {
  if (_self.actor.sourcePath !== '16086.json' || !_self.owners.has(_self.actor.sourcePath)) {
    return error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
  }
  const validated = validateInventoryOwnership(
    _self.map,
    _self.actor,
    'INVENTORY_UNAVAILABLE',
    0,
    _self.quarantinedItems,
    _self._p_committedCarryingRoster,
  )
  if (validated.code !== undefined) return validated
  try {
    const capacity = _self.carryCapacity()
    if (capacity === null)
      return {
        ownerId: _self.actor.sourcePath,
        items: validated.items,
        ...(_self.getCarryCapacity ? { carrying: { supported: false as const } } : {}),
      }
    const items = _self.weightedItems(validated.items)
    return { ownerId: _self.actor.sourcePath, items, carrying: carryingState(_self.totalWeight(items), capacity) }
  } catch {
    return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
  }
}

export function _m_weightOf(_self: InventoryOwnership, 
  id: string,
  universe?: GoldOwnershipUniverse,
  draft?: ScriptTransactionDraft,
  savedWeight?: AuthorityAmmoRestoreWeightContext,
): number {
  if (savedWeight !== undefined && draft !== undefined)
    throw new Error('Saved Ammo weight cannot use an execution draft')
  const record = universe?.records.get(id) ?? _self.items.get(id),
    entity = record ? _self.liveItem(record) : undefined
  if (savedWeight !== undefined && record?.type === 'Ammo' && !record.mutableAmmo)
    throw new Error('Saved Ammo weight requires its actual mutable Ammo record')
  if (record?.mutableAmmo) {
    if (
      !_self._p_ammoPhysicalRecord(record) ||
      record.entity.ammo !== record.ammoComponent ||
      !_self.ammoReview?.(record.entity) ||
      !_self.ammoWeight ||
      record.weightIdentity !== weightIdentity(record.entity) ||
      _self.itemIdentity(record.entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }) !==
        record.identity
    )
      throw new Error('Ammo weight identity changed')
    const weight: unknown =
      savedWeight === undefined
        ? _self.ammoWeight(record.entity, draft, universe)
        : _self.ammoWeight(record.entity, draft, universe, savedWeight)
    if (weight && (typeof weight === 'object' || typeof weight === 'function'))
      void Promise.resolve(weight).catch(() => {})
    if (!integer(weight) || weight < 0 || weight > 0x7fffffff)
      throw new Error('Ammo weight must be a synchronous reviewed nonnegative int32')
    return weight
  }
  const sourceEquipment = record && _self._p_sourceEquipmentRecord(record)
  if (record && entity && sourceEquipment && !_self.nativeRecord(record)) {
    const source = sourceEquipment.source.sourceWeight
    if (
      record.weightIdentity !== weightIdentity(entity) ||
      _self.itemIdentity(entity) !== record.identity ||
      entity.item.weight !== source.base ||
      entity.item.magicWeightAdj !== source.magicAdjustment ||
      !integer(source.base) ||
      source.base < 0 ||
      source.base > 0x7fffffff ||
      source.magicAdjustment !== 0
    )
      throw new Error('Source equipment weight requires unchanged authenticated zero-adjustment metadata')
    return source.base
  }
  if (record && _self.nativeItemWeight && _self.nativeRecord(record)) {
    if (
      record.weightIdentity !== weightIdentity(record.entity) ||
      _self.itemIdentity(record.entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }) !==
        record.identity
    )
      throw new Error('Native item weight source identity changed')
    const weight: unknown = _self.nativeItemWeight(record.entity, universe)
    if (weight && ['object', 'function'].includes(typeof weight)) void Promise.resolve(weight).catch(() => {})
    if (!integer(weight) || weight < 0 || weight > 0x7fffffff)
      throw new Error('Native item weight must be a synchronous reviewed int32')
    return weight
  }
  if (
    record?.mutableGold &&
    entity &&
    entity.gold === record.goldComponent &&
    _self.goldReview?.(record.entity) &&
    _self.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }, true) ===
      record.identity &&
    weightIdentity(entity) === record.weightIdentity
  )
    return 0
  const carriedArmor = _self.carriedArmor.get(id)
  if (carriedArmor) return carriedArmor()
  if (
    !record ||
    !entity ||
    (!['Generic', 'Key'].includes(entity.base.type) && !_self.equipmentSupported(entity)) ||
    record.weightIdentity !== weightIdentity(entity) ||
    _self.itemIdentity(entity) !== record.identity ||
    !integer(entity.item.weight) ||
    entity.item.weight < 0 ||
    (entity.item.magicWeightAdj !== undefined && entity.item.magicWeightAdj !== 0)
  ) {
    throw new Error('Unsupported or changed whole-item weight metadata')
  }
  return entity.item.weight
}

export function _m_assertNpcPickupNativeMembership(_self: InventoryOwnership, entity: ItemEntity, recipe?: AuthorityRawPlanningData): void {
  const binding = _self._p_npcPickupNativeBinding,
    profile = binding?.nativeProfile
  if (!binding || !profile)
    throw new npcPickupError('NPC pickup membership requires its retained native Source profile')
  const data = (object: object, key: PropertyKey): unknown => {
    const d = npcPickupDescriptor(object, key)
    if (!d || !npcPickupHasOwn(d, 'value')) throw new npcPickupError('NPC pickup membership requires own DATA fields')
    return d.value
  }
  if (
    data(_self, 'bindingMap') !== binding.map ||
    data(_self, 'actor') !== binding.actor ||
    data(_self, 'items') !== binding.items ||
    data(_self, 'nativeItemRecords') !== binding.nativeRecords ||
    data(_self, 'nativeItemReview') !== profile.review ||
    data(_self, 'nativeItemWeight') !== profile.weight
  )
    throw new npcPickupError('NPC pickup native membership owner fields changed')
  const record = equipmentApply(equipmentWeakGet, profile.records, [entity]) as ItemRecord | undefined
  if (!record || data(record, 'entity') !== entity || data(record, 'nativeItem') !== true)
    throw new npcPickupError('NPC pickup requires its actual retained initial native record')
  const type = data(record, 'type'),
    path = data(entity, 'sourcePath')
  if (
    (type !== 'Food' && type !== 'Generic' && type !== 'Written') ||
    equipmentApply(equipmentMapGet, binding.items, [path]) !== record ||
    equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record
  )
    throw new npcPickupError('NPC pickup native canonical membership changed')
  if (recipe) {
    for (const key of ['bindingMap', 'actor', 'items', 'nativeItemRecords', 'nativeItemReview', 'nativeItemWeight'])
      readAuthorityRawPlanningField(recipe, _self, key)
    readAuthorityRawPlanningRecord(recipe, record)
    const flags = data(record, 'initialBaseFlags')
    if (flags) readAuthorityRawPlanningArray(recipe, flags)
  }
}

export function _m_readNpcPickupNativeWeight(_self: InventoryOwnership, 
  entity: ItemEntity,
  inputOperands?: AuthorityRawPlanningData,
  metadataReview?: InventoryNpcPickupSupplierReview,
): number {
  const binding = _self._p_npcPickupNativeBinding,
    profile = binding?.nativeProfile
  if (!binding || !profile)
    throw new Error('NPC pickup weight requires its retained native ordinary item Source policy')
  if (_self._p_npcPickupNativeReading) throw new Error('NPC pickup native weight read is nonreentrant')
  _self._p_npcPickupNativeReading = true
  try {
    const recipe = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
    let membership: (() => void) | undefined
    const observed = <T>(body: () => T): T => {
      assertAuthorityRawPlanningData(recipe)
      membership?.()
      if (inputOperands) assertAuthorityRawPlanningData(inputOperands)
      let value: T | undefined,
        failed = false,
        fault: unknown
      try {
        value = body()
      } catch (error) {
        failed = true
        fault = error
      }
      // Table pointers and record DATA do not witness entry replacement.
      // Keep both independent closes before any later supplier can repair it.
      let rawFailed = false,
        rawFault: unknown,
        memberFailed = false,
        memberFault: unknown,
        inputFailed = false,
        inputFault: unknown
      try {
        assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        rawFailed = true
        rawFault = error
      }
      try {
        membership?.()
      } catch (error) {
        memberFailed = true
        memberFault = error
      }
      try {
        if (inputOperands) assertAuthorityRawPlanningData(inputOperands)
      } catch (error) {
        inputFailed = true
        inputFault = error
      }
      if (rawFailed || memberFailed || inputFailed) {
        const errors: unknown[] = [],
          append = (error: unknown) => {
            npcPickupDefine(errors, errors.length, {
              __proto__: null,
              value: error,
              writable: true,
              enumerable: true,
              configurable: true,
            } as PropertyDescriptor)
          }
        if (failed) append(fault)
        if (rawFailed) append(rawFault)
        if (memberFailed) append(memberFault)
        if (inputFailed) append(inputFault)
        if (errors.length === 1) throw errors[0]
        throw new AggregateError(
          errors,
          'NPC native weight Source provider and independent DATA/membership closes failed',
        )
      }
      if (failed) throw fault
      return value as T
    }
    let result: number | undefined,
      failed = false,
      fault: unknown
    try {
      if (
        field(_self, 'bindingMap') !== binding.map ||
        field(_self, 'actor') !== binding.actor ||
        field(_self, 'nativeItemRecords') !== binding.nativeRecords ||
        field(_self, 'nativeItemReview') !== profile.review ||
        field(_self, 'nativeItemWeight') !== profile.weight
      )
        throw new Error('NPC pickup native record table or configured Source callbacks changed')
      const items = field(_self, 'items'),
        path = field(entity, 'sourcePath'),
        record = equipmentApply(equipmentMapGet, items, [path]) as ItemRecord | undefined,
        review = profile.review,
        weight = profile.weight
      if (
        items !== binding.items ||
        !record ||
        typeof weight !== 'function' ||
        equipmentApply(equipmentWeakGet, profile.records, [entity]) !== record
      )
        throw new Error(
          'NPC pickup weight requires an actual retained initial native ordinary record and weight policy',
        )
      readAuthorityRawPlanningRecord(recipe, record)
      const base = field(entity, 'base'),
        part = field(entity, 'item'),
        type = field(base, 'type')
      field(base, 'prototype')
      field(part, 'weight')
      field(part, 'magicWeightAdj')
      if (
        record.entity !== entity ||
        record.nativeItem !== true ||
        record.type !== type ||
        (record.type !== 'Food' && record.type !== 'Generic' && record.type !== 'Written') ||
        equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record
      )
        throw new Error('NPC pickup native record identity differs')
      if (record.initialBaseFlags) readAuthorityRawPlanningArray(recipe, record.initialBaseFlags)
      for (let i = 0; i < npcPickupIdentityMethods.length; i++) {
        const method = npcPickupIdentityMethods[i]!
        if (field(_self, method.name) !== method.value)
          throw new Error('NPC pickup native identity dispatch changed: ' + method.name)
      }
      membership = () => {
        if (
          _self._p_npcPickupNativeBinding !== binding ||
          binding.nativeProfile !== profile ||
          binding.items !== items ||
          equipmentApply(equipmentMapGet, items, [path]) !== record ||
          equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record ||
          equipmentApply(equipmentWeakGet, profile.records, [entity]) !== record
        )
          throw new Error('NPC pickup native canonical membership changed during Source callbacks')
      }
      const accepted: unknown = observed(() =>
        equipmentApply(review, _self, metadataReview ? [entity, metadataReview] : [entity]),
      )
      if (accepted && (typeof accepted === 'object' || typeof accepted === 'function'))
        void Promise.resolve(accepted).catch(() => {})
      if (accepted !== true) throw new Error('NPC pickup native item Source review refused')
      if (
        record.weightIdentity !== weightIdentity(entity) ||
        observed(() =>
          _self.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }),
        ) !== record.identity
      )
        throw new Error('NPC pickup native item weight source identity changed')
      const value: unknown = observed(() =>
        equipmentApply(weight, _self, metadataReview ? [entity, undefined, metadataReview] : [entity]),
      )
      if (value && (typeof value === 'object' || typeof value === 'function'))
        void Promise.resolve(value).catch(() => {})
      if (!integer(value) || value < 0 || value > 0x7fffffff)
        throw new Error('NPC pickup native weight must be a synchronous reviewed nonnegative int32')
      membership()
      result = value
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      assertAuthorityRawPlanningData(recipe)
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'NPC native weight operation and final DATA close failed')
      throw error
    } finally {
      disposeAuthorityRawPlanningData(recipe)
    }
    if (failed) throw fault
    return result!
  } finally {
    _self._p_npcPickupNativeReading = false
  }
}

export function _m_privateItems(_self: InventoryOwnership, rows: readonly InventoryItem[]): InventoryItem[] {
  let supported = false
  try {
    supported = _self.carryCapacity() !== null
  } catch {
    /* An unavailable profile cannot establish a container item's effective weight. */
  }
  return rows.map(({ weight: _weight, weightProfile: _profile, ...row }) => {
    if (supported) {
      try {
        return { ...row, ..._self.weightProjection(row.id) }
      } catch {
        /* Container-only unknown weight stays unknown. */
      }
    }
    return row
  })
}

export function _m_checkIncomingWeight(_self: InventoryOwnership, ids: readonly string[]): Outcome<{}> {
  try {
    const capacity = _self.carryCapacity()
    if (capacity === null) return {}
    const entries = _self.actor.critter.inventory
    const total = _self.totalWeight([
      ...entries.map(entry => ({ weight: _self.weightOf(entry.id) })),
      ...ids.map(id => ({ weight: _self.weightOf(id) })),
    ])
    return total > capacity ? error('TOO_HEAVY', 'The complete transfer exceeds your carrying capacity.') : {}
  } catch {
    return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
  }
}

export function _m_equipmentSupported(_self: InventoryOwnership, item: AuthorityEntity | undefined): item is ItemEntity {
  return !!(
    item?.sourcePath &&
    _self.equipmentItems.has(item.sourcePath) &&
    ['Weapon', 'Armor'].includes(item.base.type) &&
    item.item &&
    integer(item.item.invLocation) &&
    item.item.invLocation >= 0 &&
    item.item.invLocation < 1000 &&
    item.item.flags &&
    [...item.item.flags].length === 0 &&
    integer(item.item.weight) &&
    item.item.weight >= 0 &&
    (item.item.magicWeightAdj === undefined || item.item.magicWeightAdj === 0) &&
    item.item.magicTechComplexity === 0
  )
}

export function _m_groundSupported(_self: InventoryOwnership, entity: AuthorityEntity): entity is ItemEntity {
  const visual = entity.visual?.getCurrent()
  if (
    !entity.base?.flags.has('NoBlock') ||
    entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) ||
    !entity.base.location ||
    !validPosition(position(entity))
  )
    return false
  if (_self.equipmentSupported(entity) && _self._p_reviewedGroundEquipment.has(entity)) return visual?.type === 'Item'
  return !!(
    _self.genericSupported(entity) &&
    entity.item.groundTransferSupported === true &&
    visual?.type === 'Item' &&
    typeof visual.category === 'string' &&
    /^[A-Za-z0-9_-]{1,64}$/.test(visual.category) &&
    visual.subcat === 'Base' &&
    integer(visual.number) &&
    visual.number >= 0 &&
    visual.display === 'Ground' &&
    visual.stage === 'North' &&
    visual.frame === 0
  )
}

export function _m_groundPositionValid(_self: InventoryOwnership, 
  location: unknown,
  ignoreGroundId: string | null = null,
  map = _self.map,
  avoidActors = true,
): location is Position {
  if (!validPosition(location)) return false
  const [x, y] = location,
    tile = map.getTile?.(x, y)
  if (x < 0 || y < 0 || !tile?.type || tile.blocked) return false
  // Items never block movement. Allow sharing the controlled actor's tile,
  // but do not place through walls, closed doors or other solid world props.
  return (
    !entitiesOf(_self.bindingMap).some(
      entity =>
        entity.map === map &&
        entity !== _self.actor &&
        entity.base?.location &&
        (avoidActors || !['Pc', 'Npc'].includes(entity.base.type)) &&
        ['Wall', 'Portal', 'Pc', 'Npc', 'Scenery', 'Container'].includes(entity.base.type) &&
        same(position(entity), location) &&
        !entity.base.flags.hasAny(['Inventory', 'Off', 'Destroyed']) &&
        (entity.base.type === 'Portal' || !entity.base.flags.has('NoBlock')),
    ) &&
    !entitiesOf(_self.bindingMap).some(
      entity =>
        entity.map === map &&
        entity.item &&
        entity.sourcePath !== ignoreGroundId &&
        !_self.items.has(entity.sourcePath) &&
        !effectiveInventory(entity) &&
        !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) &&
        same(position(entity), location),
    )
  )
}

export function _m_groundItems(_self: InventoryOwnership): GroundItem[] {
  const rows: GroundItem[] = [..._self.items.values()]
    .filter(record => record.groundCapable && record.entity.ground === true && record.entity.map === _self.map)
    .sort((a, b) => a.entity.sourcePath.localeCompare(b.entity.sourcePath))
    .map(record => ({
      id: record.entity.sourcePath,
      kind: 'ground',
      label: 'Item',
      type: record.type,
      prototypeId: record.prototypeId,
      location: position(record.entity),
      ...(_self.multipleMaps ? { mapId: authorityMapId(record.entity.map)! } : {}),
    }))
  return _self.ownedGroundOrder ? _self.ownedGroundOrder.orderRows(rows) : rows
}

export function _m_groundTarget(_self: InventoryOwnership, targetId: string): Outcome<{ record: ItemRecord }> {
  const record = _self.items.get(targetId)
  if (
    !record?.groundCapable ||
    record.entity.map !== _self.map ||
    record.entity.ground !== true ||
    record.entity.item.parent !== null
  ) {
    return error('UNKNOWN_TARGET', 'No supported ground item has that authored entry id')
  }
  try {
    _self.validateCurrent()
  } catch {
    return error('UNSUPPORTED_ITEM', 'Ground item metadata changed')
  }
  return { record }
}

export function _m__p_preparePlacements(_self: InventoryOwnership, placements: Placement[], values: OwnWrite[], generatedAmmo: ReadonlySet<ItemRecord> = new Set()) {
  const tiles = new Map<AuthorityTile, Map<string, Record<string, AuthorityEntity>>>()
  const list = (tile: AuthorityTile | undefined, type: string): Record<string, AuthorityEntity> => {
    if (
      !tile ||
      (tile[type] !== undefined && (!tile[type] || typeof tile[type] !== 'object' || Array.isArray(tile[type])))
    ) {
      throw new Error('Invalid item tile registration')
    }
    if (!tiles.has(tile)) tiles.set(tile, new Map())
    const types = tiles.get(tile)!
    if (!types.has(type)) types.set(type, { ...((tile[type] as Record<string, AuthorityEntity>) || {}) })
    return types.get(type)!
  }
  for (const [record, location, ground, destinationMap, present = true] of placements) {
    const entity = record.entity,
      origin = position(entity),
      targetMap = destinationMap ?? entity.map
    if (!sameAuthorityWorld(_self.bindingMap, targetMap) || !sameAuthorityWorld(_self.bindingMap, entity.map))
      throw new Error('Ground item map is outside this world')
    const source = list(entity.map.getTile(...origin), record.type)
    const newGold = (record.dynamicGold || record.dynamicItem) && !_self.items.has(entity.sourcePath)
    if (
      generatedAmmo.has(record)
        ? Object.hasOwn(source, entity.id)
        : source[entity.id] !== entity && !(newGold && !Object.hasOwn(source, entity.id))
    )
      throw new Error('Item source tile registration changed')
    delete source[entity.id]
    if (present) {
      const target = list(targetMap.getTile(...location), record.type)
      if (target[entity.id] && target[entity.id] !== entity)
        throw new Error('Item destination tile registration changed')
      target[entity.id] = entity
    }
    values.push(
      [entity.base, 'location', new Location(location)],
      [entity, 'ground', ground],
      [entity, 'map', targetMap],
    )
    if (record.dynamicGold) values.push([entity, 'authorityGoldActive', present])
    if (record.dynamicItem) values.push([entity, 'authorityItemActive', present])
    if (!present) values.push([entity.item, 'parent', null])
  }
  for (const [tile, types] of tiles) for (const [type, entries] of types) values.push([tile, type, entries])
}

export function _m_stagePlacementSectors(_self: InventoryOwnership, 
  placements: Placement[],
  sectors: AuthoritySectorPlacement,
  generatedAmmo: ReadonlySet<ItemRecord> = new Set(),
): void {
  for (const [record, target, , targetMap, present = true] of placements) {
    const source = record.entity.map,
      destination = targetMap ?? source
    const sourceLookup = (source as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
    const targetLookup = (destination as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
    // Minimal owned unit maps predate loaded sector registries. Real maps
    // always supply both; mixed availability cannot bypass membership.
    if (sourceLookup !== undefined || targetLookup !== undefined) {
      if (generatedAmmo.has(record)) {
        const from = sectors.at(source, position(record.entity)),
          to = sectors.at(destination, target)
        if (
          from.previous.has(record.entity.id) ||
          from.next.has(record.entity.id) ||
          to.previous.has(record.entity.id) ||
          to.next.has(record.entity.id)
        )
          throw new Error('Generated Ammo source/destination sector identity is occupied')
        if (present) to.next.set(record.entity.id, record.entity)
      } else if ((record.dynamicGold || record.dynamicItem) && !_self.items.has(record.entity.sourcePath)) {
        const to = sectors.at(destination, target)
        if (to.previous.has(record.entity.id) || to.next.has(record.entity.id))
          throw new Error('Born Gold sector identity is occupied')
        if (present) to.next.set(record.entity.id, record.entity)
      } else if (!present) {
        const from = sectors.at(source, position(record.entity))
        if (from.previous.get(record.entity.id) !== record.entity)
          throw new Error('Retired Gold sector membership changed')
        from.next.delete(record.entity.id)
      } else sectors.stage(record.entity, source, position(record.entity), destination, target)
    }
  }
}

export function _m_prepareNativeOwnerPresence(_self: InventoryOwnership, 
  retained: ReadonlyMap<string, NativeContainerRecord>,
  active: ReadonlyMap<string, NativeContainerRecord>,
  values: OwnWrite[],
  sectors: AuthoritySectorPlacement,
): () => void {
  const buckets = new Map<AuthorityTile, Record<string, AuthorityEntity>>(),
    checks: (() => void)[] = []
  for (const [id, record] of retained) {
    const entity = record.entity,
      map = record.initialMap,
      location = record.initialLocation,
      lookup = map.getTile,
      tile = lookup.call(map, ...location)
    if (
      !tile ||
      !tile.type ||
      (tile.Container !== undefined &&
        (!tile.Container || typeof tile.Container !== 'object' || Array.isArray(tile.Container)))
    )
      throw new Error('Native Container tile is unavailable')
    checks.push(() => {
      if (map.getTile !== lookup || lookup.call(map, ...location) !== tile)
        throw new Error('Native Container tile identity changed')
    })
    const present = active.get(id) === record,
      wasPresent = _self.owners.get(id) === record
    const original = tile.Container as Record<string, AuthorityEntity> | undefined,
      member = original?.[entity.id]
    if (wasPresent ? member !== entity : member !== undefined)
      throw new Error('Native Container source tile membership changed')
    let next = buckets.get(tile)
    if (!next) {
      next = { ...(original ?? {}) }
      buckets.set(tile, next)
    }
    if (present) next[entity.id] = entity
    else delete next[entity.id]
    const sector = sectors.at(map, [...location])
    if (wasPresent ? sector.previous.get(entity.id) !== entity : sector.previous.has(entity.id))
      throw new Error('Native Container source sector membership changed')
    if (present) sector.next.set(entity.id, entity)
    else sector.next.delete(entity.id)
  }
  for (const [tile, entries] of buckets) values.push([tile, 'Container', entries])
  return () => {
    for (const check of checks) check()
  }
}

export function _m_drop(_self: InventoryOwnership, itemId: string): Outcome<{ result: ItemResult }> {
  if (_self.actor.map !== _self.map)
    return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
  const actor = _self.actorInventory()
  if (actor.code !== undefined) return actor
  if (!actor.items.some(item => item.id === itemId))
    return error('UNKNOWN_ITEM', 'The item is not owned by the controlled actor')
  if (!_self.canDrop(itemId))
    return error('UNSUPPORTED_ITEM', 'Only authored whole Generic ground items can be dropped')
  const location = position(_self.actor)
  if (!_self.groundPositionValid(location)) return error('BLOCKED', 'The actor tile cannot hold a ground item')
  if (
    entitiesOf(_self.map).some(
      entity =>
        entity.map === _self.map &&
        entity.item &&
        !effectiveInventory(entity) &&
        !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) &&
        same(position(entity), location) &&
        !_self.ownedGroundOrder?.canShare(itemId, entity.sourcePath),
    )
  ) {
    return error('GROUND_OCCUPIED', 'Only one ground item per tile is supported')
  }
  return _self.transferGround(_self.items.get(itemId)!, location, true)
}

export function _m_pickup(_self: InventoryOwnership, targetId: string): Outcome<{ result: ItemResult }> {
  if (_self.actor.map !== _self.map)
    return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
  const actor = _self.actorInventory()
  if (actor.code !== undefined) return actor
  const target = _self.groundTarget(targetId)
  if (target.code !== undefined) return target
  if (!target.record.movable) return error('UNSUPPORTED_ITEM', 'Ground item ownership is not verified for this actor')
  if (
    Math.abs(position(_self.actor)[0] - position(target.record.entity)[0]) +
      Math.abs(position(_self.actor)[1] - position(target.record.entity)[1]) >
    1
  ) {
    return error('OUT_OF_RANGE', 'Actor must reach a cardinal neighbor of the ground item')
  }
  if (actor.items.length >= MAX_ITEMS)
    return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold this item')
  return _self.transferGround(target.record, position(target.record.entity), false)
}

export function _m_directGroundSpatialPlan(_self: InventoryOwnership, record: ItemRecord, location: Position, dropping: boolean): AuthorityItemSpatialPlan {
  const entity = record.entity,
    offset = entity.base.offset,
    kind = dropping ? 'drop' : 'pickup'
  if (!offset)
    return captureAuthorityItemSpatialPlan(
      [],
      [{ actor: entity, kind, reason: 'Direct ground operation has no exact source offset' }],
    )
  const off = entity.scriptOff ?? entity.base.flags.has('Off')
  const from = captureAuthorityItemSpatialState(entity, {
    map: entity.map,
    location: position(entity),
    offset: [offset.x, offset.y],
    parent: entity.item.parent,
    inventory: effectiveInventory(entity),
    destroyed: false,
    off,
  })
  const to = captureAuthorityItemSpatialState(entity, {
    map: dropping ? _self.map : entity.map,
    location,
    offset: dropping ? [0, 0] : [offset.x, offset.y],
    parent: dropping ? null : _self.actor.sourcePath,
    inventory: !dropping,
    destroyed: false,
    off,
  })
  return captureAuthorityItemSpatialPlan(
    dropping
      ? [{ kind: 'drop', actor: entity, from, to }]
      : [
          { kind: 'pickup', actor: entity, from, to },
          { kind: 'held-insert', actor: entity, from: to, to },
        ],
  )
}

export function _m_transferGround(_self: InventoryOwnership, record: ItemRecord, location: Position, dropping: boolean): Outcome<{ result: ItemResult }> {
  let transaction: Transaction | undefined
  let ordered: ReturnType<OwnedGroundOrder['prepareTransfer']> | undefined
  let references: PreparedScriptParticipant | undefined
  let committed = false
  let pendingFailure: unknown
  try {
    _self.validateCurrent()
    const spatial = _self.directGroundSpatialPlan(record, location, dropping)
    references = _self.prepareGroundReferences?.(spatial)
    const component = _self.actor.critter,
      dense = _self.nativeInventoryList(_self.actor.sourcePath, component.inventory)
    let entries = dense
      ? _self.compactInventoryList(_self.actor.sourcePath, component.inventory)
      : copyEntries(component.inventory)
    const id = record.entity.sourcePath
    if (dropping) {
      entries.splice(
        entries.findIndex(entry => entry.id === id),
        1,
      )
      if (dense) entries = _self.compactInventoryList(_self.actor.sourcePath, entries)
    } else {
      const slots = new Set(entries.map(entry => entry.slot))
      let slot = 0
      while (slots.has(slot)) slot++
      entries.push({ id, slot })
      entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
    }
    if (!dropping) {
      const weight = _self.checkIncomingWeight([id])
      if (weight.code !== undefined) return weight
    }
    const values: OwnWrite[] = [
      [component, 'inventory', entries],
      [component, 'inventoryIndex', entries.length],
      [record.entity.item, 'parent', dropping ? null : _self.actor.sourcePath],
      _self.ownerProjectionWrite([[_self.actor.sourcePath, entries]]),
    ]
    const targetMap = dropping ? _self.map : record.entity.map
    const placements: Placement[] = [[record, location, dropping, targetMap]]
    const poses = new Map(_self.nativeItemPoses),
      previous = poses.get(id) ?? _self.birthNativePose(record)
    poses.set(id, {
      mapId: authorityMapId(targetMap),
      location: [...location],
      offset: dropping ? [0, 0] : ([...previous.offset] as Position),
    })
    values.push([_self, 'nativeItemPoses', poses])
    if (dropping) values.push([record.entity.base, 'offset', { x: 0, y: 0 }])
    if (_self.nativeGroundRecord(record)) {
      const parents = new Map(_self.nativeItemParents)
      parents.set(id, dropping ? null : _self.actor.sourcePath)
      const flags = record.initialBaseFlags!.filter(
        flag => flag !== 'Destroyed' && (!dropping || flag !== 'Inventory'),
      )
      if (!dropping && !flags.includes('Inventory')) flags.push('Inventory')
      values.push([_self, 'nativeItemParents', parents], [record.entity.base, 'flags', copyFlags(flags)])
    }
    const baseline = _self.baselineCheck(),
      sectors = new AuthoritySectorPlacement()
    _self.preparePlacements(placements, values)
    _self.stagePlacementSectors(placements, sectors)
    const physical = withItemSectors(
      prepareExactWrites(values, baseline, () => _self.validateCurrent()),
      sectors.prepare(),
    )
    if (_self.ownedGroundOrder?.supports(id))
      ordered = _self.ownedGroundOrder.prepareTransfer(id, targetMap, location, dropping)
    let physicalApplied = false,
      orderApplied = false,
      referencesStarted = false,
      referencesApplied = false
    transaction = {
      apply: () => {
        references?.preflightApply?.()
        physical.preflight(false)
        ordered?.transaction.preflight(false)
        try {
          physical.apply()
          physicalApplied = true
          if (ordered) {
            ordered.transaction.apply()
            orderApplied = true
          }
          if (references) {
            referencesStarted = true
            references.apply()
            referencesApplied = true
          }
        } finally {
          _self._p_mutationVersion++
        }
      },
      rollback: () => {
        if (referencesApplied) references!.preflightRollback?.()
        if (orderApplied) ordered!.transaction.preflight(true)
        if (physicalApplied) physical.preflight(true)
        // A composed participant may install its first child before a
        // later child throws. Its partial rollback owns the child barriers;
        // never rewind physical placement beneath that installed prefix.
        try {
          if (referencesStarted) {
            references!.rollback()
            referencesStarted = referencesApplied = false
          }
          if (orderApplied) {
            ordered!.transaction.rollback()
            orderApplied = false
          }
          if (physicalApplied) {
            physical.rollback()
            physicalApplied = false
          }
        } finally {
          _self._p_mutationVersion++
        }
      },
    }
    transaction.apply()
    _self.validateCurrent()
    _self.ownedGroundOrder?.validateCurrent()
    const inventory = _self.actorInventory()
    if (inventory.code !== undefined) throw new Error('Invalid final inventory')
    const result: ItemResult = dropping
      ? { kind: 'drop', itemId: id, ground: _self.groundItems().find(item => item.id === id), inventory }
      : { kind: 'pickup', targetId: id, inventory }
    committed = true
    // Publication follows final validation. Delivery faults cannot undo an
    // already committed transfer or leave the candidate replayable.
    try {
      references?.publish?.()
    } catch (failure) {
      console.error(
        'Ground reference publication failed:',
        failure instanceof Error ? failure.message : String(failure),
      )
    }
    return { result }
  } catch (failure) {
    pendingFailure = failure
    if (!committed) {
      try {
        transaction?.rollback()
      } catch (undoFailure) {
        pendingFailure = new AggregateError([failure, undoFailure], 'Ground transfer rollback failed')
        throw pendingFailure
      }
    }
    return error('INVENTORY_UNAVAILABLE', 'Verified ground ownership could not be changed safely')
  } finally {
    const failures: unknown[] = []
    try {
      references?.discard?.()
    } catch (failure) {
      failures.push(failure)
    }
    try {
      ordered?.discard()
    } catch (failure) {
      failures.push(failure)
    }
    if (failures.length)
      throw new AggregateError(
        pendingFailure === undefined ? failures : [pendingFailure, ...failures],
        'Ground transfer cleanup failed',
      )
  }
}

export function _m_keySupported(_self: InventoryOwnership, item: AuthorityEntity | undefined): item is ItemEntity & { key: { keyId: number } } {
  return !!(
    item?.base?.type === 'Key' &&
    item.item &&
    item.key &&
    validKeyId(item.key.keyId) &&
    Number.isSafeInteger(item.item.invLocation) &&
    item.item.invLocation >= 0 &&
    item.item.flags &&
    [...item.item.flags].length === 0
  )
}

export function _m_hasKey(_self: InventoryOwnership, actor: AuthorityEntity, lockId: unknown) {
  if (actor !== _self.actor || !validKeyId(lockId) || !_self.standaloneKeys) return false
  try {
    _self.validateCurrent()
    const inventory = _self.actorInventory()
    if (inventory.code !== undefined || hasKeyRing(inventory.items)) return false
    return inventory.items.some(row => {
      const record = _self.items.get(row.id)
      return record?.movable && _self.keySupported(record.entity) && keyMatchesLock(record.entity.key!.keyId, lockId)
    })
  } catch {
    return false
  }
}

export function _m_canEverUseKey(_self: InventoryOwnership, lockId: unknown) {
  if (!validKeyId(lockId) || !_self.standaloneKeys) return false
  try {
    _self.validateCurrent()
    // Keys remain in the fixed verified universe. An open door may be saved
    // after putting its key away, even though opening it again requires the
    // key to be held. Only reviewed locked sources reached by the initial
    // key closure grant keys; unreviewed or unreachable sources never do.
    return [..._self.items.values()].some(
      record =>
        record.movable && _self.keySupported(record.entity) && keyMatchesLock(record.entity.key!.keyId, lockId),
    )
  } catch {
    return false
  }
}

export function _m_transfer(_self: InventoryOwnership, 
  container: AuthorityEntity,
  itemId: string | null,
  kind: 'take' | 'put' | 'take-all',
): Outcome<{ result: ItemResult }> {
  if (container.map !== _self.map || _self.actor.map !== container.map)
    return error('UNKNOWN_TARGET', 'The container is not on the active map')
  const actor = _self.actorInventory()
  if (actor.code !== undefined) return actor
  const owned = validateOwnership(
    _self.map,
    container,
    'UNSUPPORTED_CONTAINER',
    _self.owners.get(container.sourcePath)?.inventorySource ?? 0,
    _self.quarantinedItems,
  )
  if (owned.code !== undefined) return owned
  if (!_self.owners.get(container.sourcePath)?.usableContainer || !_self.canTakeFrom(container)) {
    return error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers')
  }
  const access = _self.canAccessContainer(container, _self.actor)
  if (access.code) return error(access.code, access.message!)
  const all = kind === 'take-all'
  const taking = kind !== 'put'
  const source = taking ? container : _self.actor,
    destination = taking ? _self.actor : container
  const sourceComponent = componentOf(source)!,
    destinationComponent = componentOf(destination)!
  const sourceItems = taking ? owned.items : actor.items
  if (all && !sourceItems.length) return error('EMPTY_CONTAINER', 'The container is empty')
  if (!all && !sourceItems.some(item => item.id === itemId)) {
    return error(
      'UNKNOWN_ITEM',
      taking
        ? 'The item is no longer owned by this container'
        : 'The item is no longer owned by the controlled actor',
    )
  }
  // The host selects the complete batch from validated, sorted ownership.
  // No client can omit an unsupported item or choose a partial batch.
  const itemIds = all ? sourceItems.map(item => item.id) : [itemId!]
  for (const id of itemIds) {
    const baseline = _self.items.get(id)
    if (!baseline?.movable || !_self.transferSupported(baseline.entity, actor.items)) {
      return error('UNSUPPORTED_ITEM', 'This whole item has no verified transfer rules')
    }
  }
  let entries: InventoryEntry[], remaining: InventoryEntry[]
  const daggers = itemIds.filter(id => _self.hasNativeDaggerSource(id))
  try {
    entries = _self.nativeInventoryList(destination.sourcePath, destinationComponent.inventory)
      ? _self.compactInventoryList(destination.sourcePath, destinationComponent.inventory)
      : copyEntries(destinationComponent.inventory)
    const selected = new Set(itemIds),
      survivors = copyEntries(sourceComponent.inventory).filter(entry => !selected.has(entry.id))
    // The fixed crate can contain items without native removal metadata.
    // Once its dagger is removed, only compact a still-native inventory.
    const sourceEntries = taking && daggers.length ? survivors : sourceComponent.inventory
    remaining = _self.nativeInventoryList(source.sourcePath, sourceEntries)
      ? _self.compactInventoryList(source.sourcePath, survivors)
      : survivors
  } catch {
    return error('INVENTORY_UNAVAILABLE', 'Verified inventory list cannot be normalized safely')
  }
  if (entries.length + itemIds.length > MAX_ITEMS)
    return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold the complete transfer')
  const occupied = new Set(entries.map(entry => entry.slot))
  let slot = 0
  for (const id of itemIds) {
    while (occupied.has(slot)) slot++
    entries.push({ id, slot })
    occupied.add(slot)
  }
  entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
  let transaction: Transaction | undefined
  try {
    _self.validateCurrent()
    if (!taking && itemIds.some(id => _self.isEquipped(id)))
      return error('ITEM_EQUIPPED', 'Unequip the item before putting it in a container')
    const currentActor = _self.actorInventory()
    if (
      currentActor.code !== undefined ||
      itemIds.some(id => !_self.transferSupported(_self.items.get(id)!.entity, currentActor.items))
    ) {
      throw new Error('Item transfer support changed')
    }
    const currentAccess = _self.canAccessContainer(container, _self.actor)
    if (currentAccess.code) return error(currentAccess.code, currentAccess.message!)
    if (taking) {
      const weight = _self.checkIncomingWeight(itemIds)
      if (weight.code !== undefined) return weight
    }
    const values: OwnWrite[] = [
      [sourceComponent, 'inventory', remaining],
      [sourceComponent, 'inventoryIndex', remaining.length],
      [destinationComponent, 'inventory', entries],
      [destinationComponent, 'inventoryIndex', entries.length],
      _self.ownerProjectionWrite([
        [source.sourcePath, remaining],
        [destination.sourcePath, entries],
      ]),
      ...itemIds.map((id): OwnWrite => [_self.items.get(id)!.entity.item, 'parent', destination.sourcePath]),
    ]
    if (daggers.length) {
      const parents = new Map(_self.nativeItemParents)
      for (const id of daggers) parents.set(id, destination.sourcePath)
      values.push([_self, 'nativeItemParents', parents])
    }
    transaction = prepareOwnWrites(values)
    try {
      transaction.apply()
    } finally {
      _self._p_mutationVersion++
    }
    const contents = validateOwnership(
      _self.map,
      container,
      'UNSUPPORTED_CONTAINER',
      _self.owners.get(container.sourcePath)?.inventorySource ?? 0,
      _self.quarantinedItems,
    )
    const inventory = _self.actorInventory()
    if (contents.code !== undefined || inventory.code !== undefined)
      throw new Error('Transfer did not preserve reciprocal ownership')
    return {
      result: {
        kind,
        targetId: container.sourcePath,
        ...(all ? { itemIds } : { itemId }),
        items: contents.items,
        inventory,
      },
    }
  } catch (_) {
    try {
      transaction?.rollback()
    } finally {
      if (transaction) _self._p_mutationVersion++
    }
    return error('INVENTORY_UNAVAILABLE', 'Verified inventory state could not be changed safely')
  }
}

export function _m_withNativePublicationCensus<T>(_self: InventoryOwnership, project: (scope: NativePublicationCensus) => T): T {
  const scope = Object.freeze({}) as NativePublicationCensus
  _self._p_nativePublicationReviews.set(scope, {
    map: _self.map,
    quarantine: _self.quarantinedItems,
    layouts: new OriginalInventoryLayoutReview(),
    checking: false,
  })
  try {
    return project(scope)
  } finally {
    _self._p_nativePublicationReviews.delete(scope)
  }
}

export function _m_validateCurrent(_self: InventoryOwnership, scope?: NativePublicationCensus): void {
  if (scope === undefined) {
    _self.validateCurrentAndInventory(false)
    return
  }
  const review = _self._p_nativePublicationReviews.get(scope)
  if (!review || review.checking || review.map !== _self.map || review.quarantine !== _self.quarantinedItems)
    ownershipCensusChanged()
  review.checking = true
  try {
    const { census } = _self._p_validateCurrentAndInventory(false, review.census, review.layouts)
    if (review.map !== _self.map || review.quarantine !== _self.quarantinedItems) ownershipCensusChanged()
    review.census = census
  } catch (error) {
    _self._p_nativePublicationReviews.delete(scope)
    throw error
  } finally {
    review.checking = false
  }
}
