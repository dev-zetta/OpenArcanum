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
  ITEM_TYPES,
  MAX_ITEMS,
  actualAmmoPhysicalMethods,
  copyEntries,
  damageWearBaseFlags,
  damageWearCreate,
  damageWearError,
  damageWearInteger,
  damageWearJson,
  damageWearRawArray,
  damageWearRawAssert,
  damageWearRawCreate,
  damageWearRawDispose,
  damageWearRawField,
  damageWearRawFlags,
  damageWearRawOwn,
  damageWearSetPrototype,
  damageWearString,
  equipmentApply,
  equipmentEnrollment,
  equipmentFreeze,
  equipmentGeneratedInputCurrent,
  equipmentMapEach,
  equipmentMapGet,
  equipmentMapSize,
  equipmentWeakGet,
  npcPickupAggregate,
  npcPickupDefine,
  npcPickupDeref,
  npcPickupDescriptor,
  npcPickupHasOwn,
  npcPickupIsProxy,
  npcPickupIterator,
  npcPickupIteratorKey,
  originalEquipmentSpatialRead,
  sameDescriptor,
  selectionCensusShape,
  selectionData,
  selectionEngineDraft,
  selectionGeneratedShape,
  selectionPrototype,
  selectionSetClear,
  selectionSourceShape,
  selectionWeakBindings,
  selectionWeakHas,
  weightIdentity,
  type InventoryOriginalNpcEquipmentExpected,
  type InventoryOriginalNpcEquipmentSelection,
  type NativeEquipmentProjection,
  type OwnershipValidationCensus,
} from './support-1'
import {
  coordinatedOwnershipDrafts,
  copyFlags,
  copyNativeItemPose,
  ownershipBindings,
  type DestructionDrop,
  type ForcedRemovalToken,
  type GeneratedOwnerRecord,
  type GoldOwnershipUniverse,
  type ItemRecord,
  type NativeContainerRecord,
  type NativeItemUniverseProof,
  type OwnerRecord,
  type OwnershipCandidate,
  type OwnershipItemView,
  type OwnershipOwnerView,
  type OwnershipSnapshot,
  type OwnershipTransaction,
  type ReviewedUnlistedInventoryItem,
} from './support-2'
import {
  inventorySelectionAccessors,
  inventorySelectionFields,
  inventorySelectionItemView,
  inventorySelectionMethods,
  inventorySelectionOwnerView,
  inventorySelectionPrototype,
  nativePlanningHeld,
  type InventoryNativePlanningHeld,
} from '../InventoryOwnership'

export function _m_prepareNativeOwnerDraft(_self: InventoryOwnership, draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>): void {
  const candidate = _self.candidates.get(draft)
  if (!candidate || !_self.nativeContainerProfile) return
  const retained = new Map(_self.retainedContainers),
    active: NativeContainerRecord[] = []
  for (const [id, record] of candidate.owners)
    if (_self.nativeContainerRecords.get(record.entity) === record) {
      retained.set(id, record as NativeContainerRecord)
      active.push(record as NativeContainerRecord)
    }
  const universe = _self.prepareNativeOwnerUniverse(
    active,
    [...retained.values()],
    _self.candidateUniverse(candidate),
    registry,
  )
  candidate.owners = new Map(universe.owners)
  candidate.nativeOwners = universe.nativeOwners
}

export function _m_nativeItemRecord(_self: InventoryOwnership, entity: ItemEntity): ItemRecord {
  if (
    _self.nativeItemRecords.has(entity) ||
    !_self.reviewNativeEntity(entity) ||
    !ITEM_TYPES.has(entity.base.type) ||
    entity.base.type === 'Gold' ||
    !entity.sourcePath ||
    entity.item.parent !== null ||
    !sameAuthorityWorld(_self.bindingMap, entity.map) ||
    !_self.nativeGroundPositionValid(position(entity), entity.map)
  )
    throw new Error('Unreviewed dynamic native item')
  const ammoPhysical =
    entity.base.type === 'Ammo' && _self.ammoReview?.(entity) === true ? _self._p_prepareAmmoPhysical(entity) : null
  const identification = _self.enrollIdentification(entity),
    sourceLocation = _self.enrollOriginalItemGrid(entity) ?? entity.item.invLocation
  if (!integer(sourceLocation) || sourceLocation < 0 || sourceLocation >= 120)
    throw new Error('Invalid native item prototype grid')
  if (!_self.originalItemGridProfiles.has(entity)) _self.captureOriginalItemGrid(entity, sourceLocation)
  const baseFlags = [...entity.base.flags],
    offset = entity.base.offset ? { x: entity.base.offset.x, y: entity.base.offset.y } : undefined
  const record: ItemRecord = Object.freeze({
    initialMap: entity.map,
    entity,
    initialOwner: null,
    initialSlot: null,
    type: entity.base.type,
    prototypeId: entity.base.prototype,
    invLocation: sourceLocation,
    initialLocation: Object.freeze(position(entity)) as unknown as Position,
    identity: _self.itemIdentity(entity, { invLocation: sourceLocation, baseFlags }),
    weightIdentity: weightIdentity(entity),
    baseComponent: entity.base,
    itemComponent: entity.item,
    visualComponent: entity.visual,
    keyComponent: entity.key,
    quantity: entity.base.type === 'Ammo' ? entity.ammo?.quantity : undefined,
    ...(ammoPhysical ? { mutableAmmo: true, ammoComponent: entity.ammo } : {}),
    initialBaseFlags: Object.freeze(baseFlags) as unknown as string[],
    initialOffset: offset ? Object.freeze(offset) : undefined,
    nativeItem: true,
    dynamicItem: true,
    movable: false,
    groundCapable: true,
    originalItemGrid: sourceLocation,
    ...(identification ? { identification } : {}),
  })
  _self.nativeItemRecords.set(entity, record)
  if (ammoPhysical) _self._p_ammoPhysicalRecords.set(entity, record)
  return record
}

export function _m_releaseNativeItemRecord(_self: InventoryOwnership, record: ItemRecord): void {
  if (
    !record.dynamicItem ||
    _self.nativeItemRecords.get(record.entity) !== record ||
    _self.items.get(record.entity.sourcePath) === record ||
    record.entity.map.entityManager.entities.get(record.entity.id) === record.entity
  )
    throw new Error('Cannot release a live or foreign native item proof')
  _self.nativeItemRecords.delete(record.entity)
  _self._p_ammoPhysicalRecords.delete(record.entity)
  // These source profiles belong to this exact allocation, just like the
  // native record. A later pooled Gold allocation must not inherit a
  // discarded Food/Generic/Written grid or identification witness.
  _self.originalItemGridProfiles.delete(record.entity)
  _self.identificationProfiles.delete(record.entity)
}

export function _m_stageItemBirth(_self: InventoryOwnership, record: ItemRecord, draft: ScriptTransactionDraft, sourceBaseFlags?: readonly string[]): void {
  draft.guard(() => {
    const candidate = _self.candidate(draft),
      id = record.entity.sourcePath
    if (!record.dynamicItem || !_self.nativeRecord(record) || candidate.records.has(id))
      throw new Error('Duplicate or unreviewed native item birth')
    candidate.records.set(id, record)
    candidate.snapshot.items.push({
      id,
      parent: null,
      groundLocation: [...record.initialLocation!],
      ...(_self.multipleMaps ? { groundMapId: authorityMapId(record.initialMap) } : {}),
      inventoryLocation: record.invLocation,
      nativePose: _self.birthNativePose(record),
      ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
    })
    candidate.inventoryChanged = true
    // The real normal-prototype producer supplies its captured Base flags.
    // Item identification flags are a separate field and cannot stand in
    // for the source creation state before Find and world entry.
    if (sourceBaseFlags)
      _self.stagePrototypeBirthSpatial(record.entity, sourceBaseFlags, draft, {
        map: record.initialMap,
        location: record.initialLocation!,
      })
    else {
      // Compatibility for explicit modern initial-record hosts. This flat
      // data is not a raw prototype creation or light synchronization grant.
      // The genuine AuthorityItemBirths producer always supplies Base flags.
      const born = _self.itemSpatialBefore(id, draft, 'birth')
      if (born)
        _self.itemSpatialOperations.append(draft, { kind: 'birth', actor: record.entity, from: null, to: born })
    }
  })
}

export function _m_prepareNativeItemUniverse(_self: InventoryOwnership, 
  active: readonly ItemRecord[],
  retained: readonly ItemRecord[],
  baseUniverse?: GoldOwnershipUniverse,
  registry: ReadonlyMap<string, Entity> = _self.bindingMap.entityManager.entities as unknown as ReadonlyMap<
    string,
    Entity
  >,
): GoldOwnershipUniverse {
  const capture = (rows: readonly ItemRecord[]) => {
    if (!Array.isArray(rows)) throw new Error('Invalid retained native item partition')
    const result = new Map<string, ItemRecord>()
    for (const record of rows) {
      const id = record?.entity.sourcePath
      if (!record?.dynamicItem || !_self.nativeRecord(record) || !id || result.has(id))
        throw new Error('Unminted retained native item record')
      result.set(id, record)
    }
    return result
  }
  const activeItems = capture(active),
    retainedItems = capture(retained)
  if ([...activeItems].some(([id, record]) => retainedItems.get(id) !== record))
    throw new Error('Active native item has no retained identity')
  const sourceRecords = baseUniverse?.records ?? _self.items,
    sourceRetained = baseUniverse?.retained ?? _self.items
  const records = new Map([...sourceRecords].filter(([, record]) => !record.dynamicItem)),
    kept = new Map([...sourceRetained].filter(([, record]) => !record.dynamicItem))
  for (const [id, record] of activeItems) {
    if (records.has(id)) throw new Error('Native item conflicts with fixed content')
    records.set(id, record)
  }
  for (const [id, record] of retainedItems) {
    if (kept.has(id)) throw new Error('Retained native item conflicts with fixed content')
    kept.set(id, record)
  }
  const token = Object.freeze({}),
    manager = _self.bindingMap.entityManager,
    candidateRegistry = registry as unknown as ReadonlyMap<string, AuthorityEntity>
  const checkPrepared = () => {
    for (const [id, record] of retainedItems)
      if (
        !_self.nativeRecord(record) ||
        record.entity.sourcePath !== id ||
        candidateRegistry.get(record.entity.id) !== record.entity ||
        !sameAuthorityWorld(_self.bindingMap, record.entity.map)
      )
        throw new Error('Retained native item identity changed')
  }
  const proof: NativeItemUniverseProof = {
    active: activeItems,
    retained: retainedItems,
    registry: candidateRegistry,
    checkPrepared,
    check: () => {
      checkPrepared()
      if (manager.entities !== candidateRegistry) throw new Error('Native item registry is not installed')
    },
  }
  _self.nativeItemUniverses.set(token, proof)
  return { ...baseUniverse, records, retained: kept, nativeItems: token }
}

export function _m__p_ammoPhysicalRecord(_self: InventoryOwnership, record: ItemRecord): boolean {
  if (
    record.type !== 'Ammo' ||
    record.mutableAmmo !== true ||
    _self._p_ammoPhysicalRecords.get(record.entity) !== record
  )
    return false
  const owner = _self._p_ammoPhysicalOwner?.deref()
  if (!owner) throw new Error('Ammo physical owner expired')
  actualAmmoPhysicalMethods().identity(owner, _self)
  const current = actualAmmoPhysicalMethods().projection(owner, record.entity)
  if (!current || record.entity.ammo !== record.ammoComponent || current.type !== record.entity.ammo?.type)
    throw new Error('Ammo physical allocation changed')
  return true
}

export function _m__p_prepareAmmoPhysical(_self: InventoryOwnership, entity: ItemEntity): OriginalAmmoPhysicalConstruction {
  const owner = _self._p_ammoPhysicalOwner?.deref()
  if (!owner) throw new Error('Ammo physical owner is unbound')
  const reader = actualAmmoPhysicalMethods(),
    physical = reader.physical(owner, _self, entity),
    base = physical.raw.Base as {
      type?: unknown
      prototype?: unknown
      location?: unknown
      offset?: unknown
      flags?: unknown
    },
    item = physical.raw.Item as { parent?: unknown; invLocation?: unknown },
    ammo = physical.raw.Ammo as { type?: unknown }
  if (
    !base ||
    !item ||
    !ammo ||
    base.type !== 'Ammo' ||
    base.prototype !== entity.base.prototype ||
    physical.map !== entity.map ||
    !validPosition(base.location) ||
    !validPosition(base.offset) ||
    !Array.isArray(base.flags) ||
    base.flags.some(flag => typeof flag !== 'string') ||
    !same(position(entity), base.location) ||
    !same([entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0], base.offset) ||
    JSON.stringify([...entity.base.flags]) !== JSON.stringify(base.flags) ||
    item.parent !== entity.item.parent ||
    item.invLocation !== entity.item.invLocation ||
    !integer(item.invLocation) ||
    item.invLocation < 0 ||
    item.invLocation >= 120 ||
    ammo.type !== entity.ammo?.type ||
    !_self.nativeGroundPositionValid(base.location, physical.map)
  )
    throw new Error('Ammo physical fields differ from actual immutable construction')
  if (reader.physical(owner, _self, entity) !== physical)
    throw new Error('Ammo physical construction changed during enrollment')
  return physical
}

export function _m_nativePlanningAmmo(_self: InventoryOwnership, 
  entity: ItemEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ quantity: number; type: number }> | null {
  const record = equipmentApply(equipmentWeakGet, _self._p_ammoPhysicalRecords, [entity]) as ItemRecord | undefined,
    owner = _self._p_ammoPhysicalOwner
      ? (equipmentApply(npcPickupDeref, _self._p_ammoPhysicalOwner, []) as AuthorityAmmo | undefined)
      : undefined
  if (!record) return null
  if (!owner || record.entity !== entity || record.ammoComponent !== entity.ammo)
    throw new Error('Actual managed Ammo construction/owner required')
  const methods = actualAmmoPhysicalMethods()
  methods.identity(owner, _self)
  const value = methods.projection(owner, entity, draft)
  if (!value) throw new Error('Managed Ammo lost its real quantity projection')
  methods.identity(owner, _self)
  return equipmentFreeze({ quantity: value.quantity, type: value.type })
}

export function _m_bindAmmoProfile(_self: InventoryOwnership, 
  review: (entity: ItemEntity) => boolean,
  quantity: (id: string, draft: ScriptTransactionDraft) => number,
  removed: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void,
  weight: (
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
    universe?: GoldOwnershipUniverse,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ) => number,
  owner: AuthorityAmmo,
): void {
  if (
    _self.ammoReview ||
    typeof review !== 'function' ||
    typeof quantity !== 'function' ||
    typeof removed !== 'function' ||
    typeof weight !== 'function'
  )
    throw new Error('Ammo profile already bound or invalid')
  _self.validateCurrent()
  actualAmmoPhysicalMethods().identity(owner, _self)
  _self._p_ammoPhysicalOwner = new WeakRef(owner)
  _self.ammoReview = review
  _self.ammoQuantity = quantity
  _self.ammoRemoved = removed
  _self.ammoWeight = weight
  for (const record of _self.items.values())
    if (record.type === 'Ammo' && review(record.entity)) {
      const physical = _self._p_prepareAmmoPhysical(record.entity)
      if (
        record.initialMap !== physical.map ||
        record.initialOwner !== (physical.raw.Item as { parent: string | null }).parent ||
        !same(record.initialLocation!, position(record.entity))
      )
        throw new Error('Ammo original record differs from genuine construction')
      record.mutableAmmo = true
      record.ammoComponent = record.entity.ammo
      record.groundCapable = true
      record.visualComponent = record.entity.visual
      if (record.originalItemGrid === undefined) {
        record.originalItemGrid = record.invLocation
        _self.captureOriginalItemGrid(record.entity, record.invLocation)
        _self.originalItemLocations.set(record.entity.sourcePath, record.invLocation)
      }
      _self.nativeItemPoses.set(record.entity.sourcePath, _self.birthNativePose(record))
      _self.nativeItemParents.set(record.entity.sourcePath, record.initialOwner)
      record.entity.ground = record.initialOwner === null
      _self._p_ammoPhysicalRecords.set(record.entity, record)
      record.weightIdentity ??= weightIdentity(record.entity)
      record.identity = _self.itemIdentity(record.entity)
    }
  _self._p_mutationVersion++
}

export function _m_bindGoldProfile(_self: InventoryOwnership, 
  review: (entity: ItemEntity) => boolean,
  removed?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void,
  quantity?: (id: string, draft: ScriptTransactionDraft) => number,
): void {
  if (_self.goldReview || (quantity !== undefined && typeof quantity !== 'function'))
    throw new Error('Gold ownership profile already bound or invalid')
  _self.validateCurrent()
  _self.goldReview = review
  _self.goldRemoved = removed
  _self.goldQuantity = quantity
  for (const record of _self.items.values())
    if (record.type === 'Gold' && review(record.entity)) {
      record.mutableGold = true
      record.goldComponent = record.entity.gold
      record.identity = _self.itemIdentity(record.entity, undefined, true)
    }
  _self._p_mutationVersion++
}

export function _m_bindOriginalGoldGrid(_self: InventoryOwnership, 
  recipientIds: readonly string[],
  validate: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners?: ReadonlyMap<string, OwnerRecord>,
  ) => void,
): void {
  if (
    !_self.goldReview ||
    _self.originalGoldGrid ||
    typeof validate !== 'function' ||
    !Array.isArray(recipientIds) ||
    new Set(recipientIds).size !== recipientIds.length
  )
    throw new Error('Invalid original Gold grid binding')
  _self.validateCurrent()
  const owners = new Set(recipientIds.map(id => (id === _self.actor.id ? _self.actor.sourcePath : id))),
    locations = new Map<string, number>()
  for (const [id, record] of _self.items)
    if (record.mutableGold) {
      if (!integer(record.entity.item.invLocation) || record.entity.item.invLocation < 0)
        throw new Error('Invalid initial Gold grid location')
      locations.set(id, record.entity.item.invLocation)
      record.groundCapable = true
      record.visualComponent = record.entity.visual
      record.entity.ground = record.initialOwner === null
      _self.nativeItemPoses.set(id, _self.captureNativePose(record.entity))
      _self.nativeItemParents.set(id, record.entity.item.parent)
      if (record.initialOwner) owners.add(record.initialOwner)
    }
  for (const id of owners)
    if (!_self.owners.has(id) || _self.owners.get(id)!.component.inventory.some((entry, index) => entry.slot !== index))
      throw new Error('Original inventory list is not dense')
  // The validator sees source positions, never a synthesized one-cell layout.
  const snapshot = _self.rawSnapshot()
  for (const item of snapshot.items)
    if (_self.items.get(item.id)!.mutableGold) item.inventoryLocation = locations.get(item.id)!
  validate(snapshot, _self.items, _self.owners)
  _self.nativeGoldLocations = locations
  _self.nativeGoldOwners = owners
  _self.fixedNativeGoldOwners = new Set(owners)
  _self.validateOriginalGrid = validate
  _self.originalGoldGrid = true
  _self._p_mutationVersion++
}

export function _m_stageOriginalGoldRecipient(_self: InventoryOwnership, id: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    id = id === _self.actor.id ? _self.actor.sourcePath : id
    const owner = _self.owners.get(id)
    if (
      !_self.originalGoldGrid ||
      !owner ||
      owner.entity.base.type !== 'Npc' ||
      owner.entity.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
      owner.component.inventory.some((entry, index) => entry.slot !== index)
    )
      throw new Error('Unreviewed original Gold recipient')
    const candidate = _self.candidate(draft)
    if (!candidate.originalGoldRecipients.has(id)) {
      candidate.originalGoldRecipients.add(id)
      candidate.inventoryChanged = true
    }
  })
}

export function _m_goldRecord(_self: InventoryOwnership, entity: ItemEntity): ItemRecord {
  const identification = _self.enrollIdentification(entity)
  if (
    !_self.goldReview?.(entity) ||
    !entity.gold ||
    entity.base.type !== 'Gold' ||
    !entity.sourcePath ||
    !sameAuthorityWorld(_self.bindingMap, entity.map) ||
    !validPosition(position(entity))
  )
    throw new Error('Unreviewed dynamic Gold')
  const flags = [...entity.base.flags]
  if (!flags.includes('Inventory')) flags.push('Inventory')
  return {
    initialMap: entity.map,
    entity,
    initialOwner: null,
    initialSlot: null,
    type: 'Gold',
    prototypeId: entity.base.prototype,
    invLocation: entity.item.invLocation,
    initialLocation: position(entity),
    identity: _self.itemIdentity(entity, { invLocation: entity.item.invLocation, baseFlags: flags }, true),
    weightIdentity: weightIdentity(entity),
    baseComponent: entity.base,
    itemComponent: entity.item,
    goldComponent: entity.gold,
    initialBaseFlags: flags,
    initialOffset: entity.base.offset ? { ...entity.base.offset } : undefined,
    mutableGold: true,
    dynamicGold: true,
    ...(_self.originalGoldGrid ? { groundCapable: true, visualComponent: entity.visual } : {}),
    ...(identification ? { identification } : {}),
  }
}

export function _m_stageGoldBirth(_self: InventoryOwnership, record: ItemRecord, draft: ScriptTransactionDraft, sourceFlags?: readonly string[]): void {
  const candidate = _self.candidate(draft),
    id = record.entity.sourcePath
  if (!record.dynamicGold || !_self.goldReview?.(record.entity) || candidate.records.has(id))
    throw new Error('Duplicate or unreviewed Gold birth')
  candidate.records.set(id, record)
  candidate.snapshot.items.push({
    id,
    parent: null,
    groundLocation: _self.originalGoldGrid ? [...record.initialLocation!] : null,
    ...(_self.multipleMaps ? { groundMapId: _self.originalGoldGrid ? authorityMapId(record.initialMap) : null } : {}),
    ...(_self.originalGoldGrid ? { nativePose: _self.birthNativePose(record) } : {}),
    ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
    ...(_self.originalGoldGrid ? { inventoryLocation: record.invLocation } : {}),
  })
  if (_self.originalGoldGrid) {
    if (!sourceFlags) throw new Error('Native Gold birth source flags are unavailable')
    _self.stagePrototypeBirthSpatial(record.entity, sourceFlags, draft, {
      map: record.initialMap,
      location: record.initialLocation!,
    })
  } else {
    // This named owned profile declares a modern single-pile admission;
    // it does not inherit the native prototype/world-entry claim.
    _self.itemSpatialOperations.append(draft, {
      kind: 'birth',
      actor: record.entity,
      from: null,
      to: _self.itemSpatialState(id, draft),
    })
  }
}

export function _m_inventoryOwnerView(_self: InventoryOwnership, id: string, draft?: ScriptTransactionDraft): OwnershipOwnerView {
  if (id === _self.actor.id) id = _self.actor.sourcePath
  const owner = _self.inventoryOwnerRecord(id, draft)
  if (!owner) throw new Error('Unknown inventory owner')
  const row = draft ? _self.candidates.get(draft)?.snapshot.owners.find(value => value.id === id) : undefined
  return Object.freeze({
    entity: owner.entity,
    inventoryIndex: row ? row.inventoryIndex : owner.component.inventoryIndex,
    entries: Object.freeze(
      copyEntries(row ? row.items : owner.component.inventory).map(entry => Object.freeze(entry)),
    ),
  })
}

export function _m_nativeOwnerWeight(_self: InventoryOwnership, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  source?: Readonly<{
    sources: OriginalNpcEquipmentContentBindings['sources']
    metadata: OriginalNpcEquipmentContent
  }>,
): number {
  const candidate = _self.candidate(draft),
    view = _self.inventoryOwnerView(actor.sourcePath, draft)
  if (
    view.entity !== actor ||
    actor.map !== _self.map ||
    !['Pc', 'Npc'].includes(actor.base.type) ||
    view.inventoryIndex !== view.entries.length ||
    view.entries.length > 1024
  )
    throw new Error('Actual complete native critter inventory required')
  const review = () => {
    if (source)
      assertOriginalNpcEquipmentContent(source.metadata, {
        sources: source.sources,
        manager: _self.map.entityManager as unknown as Manager,
        map: _self.map,
        actor,
      })
  }
  review()
  const universe = _self.candidateUniverse(candidate),
    seen = new Set<string>(),
    weights: { weight: number }[] = []
  for (const entry of view.entries) {
    const item = _self.itemView(entry.id, draft)
    if (
      seen.has(entry.id) ||
      !item ||
      item.destroyed ||
      item.parent !== actor.sourcePath ||
      item.entity.map !== actor.map
    )
      throw new Error('Current unique native held item required')
    seen.add(entry.id)
    const initial = source && readOriginalNpcEquipmentItem(source.metadata, item.entity)
    if (!initial || item.entity.base.type === 'Ammo') {
      weights.push({ weight: _self.weightOf(entry.id, universe, draft) })
      continue
    }
    const raw = createAuthorityRawPlanningData()
    try {
      const component = readAuthorityRawPlanningField(raw, item.entity, 'item'),
        base = readAuthorityRawPlanningField(raw, component, 'weight'),
        adjustment = readAuthorityRawPlanningField(raw, component, 'magicWeightAdj')
      if (
        base !== initial.sourceWeight.base ||
        adjustment !== initial.sourceWeight.magicAdjustment ||
        !integer(base) ||
        base < 0 ||
        base > 0x7fffffff ||
        adjustment !== 0
      )
        throw new Error('Initial NPC weight requires its exact unadjusted source fields')
      // Gold is weightless. All remaining non-Ammo items use the same native
      // signed base+adjustment formula; their class grants no quantity read.
      weights.push({
        weight: originalInventoryItemWeight({
          type: item.entity.base.type === 'Gold' ? 'Gold' : 'Armor',
          baseWeight: base,
          effectiveMagicWeightAdjustment: 0,
          ammoQuantity: null,
        }),
      })
      assertAuthorityRawPlanningData(raw)
      review()
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  const weight = _self.totalWeight(weights),
    after = _self.inventoryOwnerView(actor.sourcePath, draft)
  candidate.checkBaseline()
  review()
  if (
    after.entity !== actor ||
    after.inventoryIndex !== view.inventoryIndex ||
    JSON.stringify(after.entries) !== JSON.stringify(view.entries)
  )
    throw new Error('Native held inventory changed during weight query')
  return weight
}

export function _m_readNativePlanningHeld(_self: InventoryOwnership, 
  raw: AuthorityRawPlanningData,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): InventoryNativePlanningHeld {
  const table = _self._p_nativePlanningCandidates
  if (readAuthorityRawPlanningOwn(raw, _self, 'candidates') !== table)
    throw new Error('Native planning Ownership candidate table was replaced')
  const field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k),
    list = (o: unknown) => readAuthorityRawPlanningArray(raw, o),
    map = (o: unknown) => readAuthorityRawPlanningMap(raw, o),
    find = (rows: readonly (readonly [unknown, unknown])[], key: unknown) => {
      for (let i = 0; i < rows.length; i++) if (rows[i]![0] === key) return rows[i]![1]
      return undefined
    },
    ownerId = field(actor, 'sourcePath'),
    actorMap = field(actor, 'map'),
    candidate = equipmentApply(equipmentWeakGet, _self._p_nativePlanningCandidates, [draft]) as
      | OwnershipCandidate
      | undefined,
    committedOwners = map(field(_self, 'owners')),
    committedItems = map(field(_self, 'items')),
    candidateOwners = candidate ? map(field(candidate, 'owners')) : null,
    candidateItems = candidate ? map(field(candidate, 'records')) : null,
    owner = find(candidateOwners ?? committedOwners, ownerId) ?? find(committedOwners, ownerId)
  if (typeof ownerId !== 'string' || !owner || field(owner, 'entity') !== actor)
    throw new Error('Native planning requires the actual canonical inventory owner')
  let ownerRow: unknown,
    items: readonly unknown[] = [],
    destroyed: readonly unknown[] = []
  if (candidate) {
    const snapshot = field(candidate, 'snapshot'),
      owners = list(field(snapshot, 'owners'))
    items = list(field(snapshot, 'items'))
    destroyed = list(field(snapshot, 'destroyed'))
    for (let i = 0; i < owners.length; i++)
      if (field(owners[i], 'id') === ownerId) {
        if (ownerRow) throw new Error('Duplicate canonical planning holder')
        ownerRow = owners[i]
      }
  }
  const component = field(owner, 'component'),
    entries = list(ownerRow ? field(ownerRow, 'items') : field(component, 'inventory')),
    count = ownerRow ? field(ownerRow, 'inventoryIndex') : field(component, 'inventoryIndex')
  if (!Number.isInteger(count) || count !== entries.length || entries.length > 1024)
    throw new Error('Complete native planning inventory count/list required')
  const result: InventoryNativePlanningHeld['items'][number][] = [],
    seen = new Set<string>(),
    committedDestroyed = map(field(_self, 'destroyed'))
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i],
      id = field(entry, 'id'),
      slot = field(entry, 'slot')
    if (typeof id !== 'string' || seen.has(id) || !Number.isSafeInteger(slot))
      throw new Error('Unique dense canonical planning entries required')
    seen.add(id)
    const record = find(candidateItems ?? committedItems, id) ?? find(committedItems, id),
      entity = record ? (field(record, 'entity') as ItemEntity) : undefined
    if (!entity || field(entity, 'sourcePath') !== id || field(entity, 'map') !== actorMap)
      throw new Error('Native planning held record/allocation changed')
    if (!candidate && committedDestroyed.some(pair => pair[0] === id))
      throw new Error('Destroyed item remains in native planning holder')
    let row: unknown
    for (let j = 0; j < items.length; j++)
      if (field(items[j], 'id') === id) {
        if (row) throw new Error('Duplicate canonical planning item')
        row = items[j]
      }
    for (let j = 0; j < destroyed.length; j++)
      if (field(destroyed[j], 'id') === id) throw new Error('Destroyed item remains in native planning holder')
    const item = field(entity, 'item'),
      parent = row ? field(row, 'parent') : field(item, 'parent'),
      candidateLocation = row ? field(row, 'inventoryLocation') : undefined,
      // OwnershipSnapshot stores an override only for admitted mutable grid
      // items. Starter Armor and ordinary carried items keep their genuine
      // live location, exactly as itemView does. A candidate row alone does
      // not imply that its optional location field has been written.
      invLocation = candidateLocation === undefined ? field(item, 'invLocation') : candidateLocation
    if (
      parent !== ownerId ||
      typeof invLocation !== 'number' ||
      !Number.isInteger(invLocation) ||
      invLocation < -0x80000000 ||
      invLocation > 0x7fffffff
    )
      throw new Error('Native planning reciprocal item parent/location changed')
    const removed = candidate ? readAuthorityRawPlanningMap(raw, field(candidate, 'removed')) : [],
      forced = candidate ? readAuthorityRawPlanningMap(raw, field(candidate, 'forced')) : []
    if (removed.some(pair => pair[0] === id) || forced.some(pair => pair[0] === id))
      throw new Error('Removed item remains in native planning holder')
    if (
      !row &&
      (readAuthorityRawPlanningFlags(raw, field(field(entity, 'base'), 'flags'), damageWearBaseFlags) &
        (2 ** damageWearBaseFlags.indexOf('Inventory'))) ===
        0
    )
      throw new Error('Native planning held item lacks Inventory projection')
    result.push(Object.freeze({ id, slot: slot as number, invLocation, entity }))
  }
  assertAuthorityRawPlanningData(raw)
  return Object.freeze({ actor, ownerId, inventoryIndex: count as number, items: Object.freeze(result) })
}

export function _m_readNativePlanningItemParent(_self: InventoryOwnership, 
  raw: AuthorityRawPlanningData,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): Readonly<{ found: 0 | 1; parent: AuthorityEntity | null }> {
  const table = _self._p_nativePlanningCandidates
  if (readAuthorityRawPlanningOwn(raw, _self, 'candidates') !== table)
    throw new Error('Native item parent candidate table was replaced')
  const field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k),
    entries = (o: unknown) => readAuthorityRawPlanningMap(raw, o),
    list = (o: unknown) => readAuthorityRawPlanningArray(raw, o),
    find = (rows: readonly (readonly [unknown, unknown])[], key: unknown) => rows.find(row => row[0] === key)?.[1],
    id = field(item, 'sourcePath'),
    candidate = equipmentApply(equipmentWeakGet, table, [draft]) as OwnershipCandidate | undefined,
    record =
      find(candidate ? entries(field(candidate, 'records')) : entries(field(_self, 'items')), id) ??
      find(entries(field(_self, 'items')), id)
  if (
    typeof id !== 'string' ||
    !record ||
    field(record, 'entity') !== item ||
    !ITEM_TYPES.has(field(field(item, 'base'), 'type') as string)
  )
    throw new Error('Actual canonical native item parent operand required')
  const snapshot = candidate ? field(candidate, 'snapshot') : null,
    rows = snapshot ? list(field(snapshot, 'items')) : [],
    matches = rows.filter(row => field(row, 'id') === id)
  if (matches.length > 1) throw new Error('Duplicate native item parent candidate')
  const row = matches[0],
    destroyed = snapshot
      ? list(field(snapshot, 'destroyed')).some(row => field(row, 'id') === id)
      : find(entries(field(_self, 'destroyed')), id) !== undefined,
    removed = candidate && find(entries(field(candidate, 'removed')), id) !== undefined,
    forced = candidate && find(entries(field(candidate, 'forced')), id) !== undefined
  if (destroyed || removed || forced) {
    assertAuthorityRawPlanningData(raw)
    return equipmentFreeze({ found: 0, parent: null })
  }
  const flags = readAuthorityRawPlanningFlags(raw, field(field(item, 'base'), 'flags'), damageWearBaseFlags),
    nativeItem =
      field(record, 'nativeItem') === true &&
      field(record, 'type') !== 'Gold' &&
      equipmentApply(equipmentWeakGet, field(_self, 'nativeItemRecords'), [item]) === record,
    // A canonical candidate owns the Inventory flag when it owns placement.
    // Other immutable carried items retain their actual raw flag.
    inventory =
      row && (field(record, 'groundCapable') === true || nativeItem)
        ? field(row, 'parent') !== null
        : row && field(record, 'mutableGold') === true
          ? field(row, 'parent') !== null || (flags & 0x1000) !== 0
          : (flags & 0x1000) !== 0
  if (!inventory) {
    assertAuthorityRawPlanningData(raw)
    return equipmentFreeze({ found: 0, parent: null })
  }
  const parent = row ? field(row, 'parent') : field(field(item, 'item'), 'parent')
  if (parent === null) {
    assertAuthorityRawPlanningData(raw)
    return equipmentFreeze({ found: 1, parent: null })
  }
  const holder =
      find(candidate ? entries(field(candidate, 'owners')) : entries(field(_self, 'owners')), parent) ??
      find(entries(field(_self, 'owners')), parent),
    actor = holder ? (field(holder, 'entity') as AuthorityEntity) : undefined
  if (typeof parent !== 'string' || !actor) throw new Error('Native item parent has no canonical holder')
  const held = equipmentApply(nativePlanningHeld, _self, [raw, actor, draft]) as InventoryNativePlanningHeld
  if (held.items.filter(row => row.entity === item).length !== 1)
    throw new Error('Native item parent requires reciprocal canonical membership')
  assertAuthorityRawPlanningData(raw)
  return equipmentFreeze({ found: 1, parent: actor })
}

export function _m_captureOriginalNpcEquipmentSelection(_self: InventoryOwnership, 
  service: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): InventoryOriginalNpcEquipmentSelection | null {
  const enrollment = equipmentEnrollment(service, expected),
    root = enrollment.root,
    actor = expected.actor
  if (
    root !== expected.root ||
    root.ownership !== _self ||
    root.map !== _self.bindingMap ||
    root.manager !== _self.bindingMap.entityManager ||
    enrollment.metadata !== expected.metadata ||
    enrollment.owners.options.actor !== actor ||
    equipmentApply(equipmentMapGet, _self._p_sourceEquipmentOwners, [actor.sourcePath]) !== actor
  )
    throw new Error('Selection requires the genuine same-world Equipment holder')
  // The experimental census has not admitted the new Ammo metadata role.
  const ammoProfile = npcPickupDescriptor(_self, 'ammoReview')
  if (ammoProfile && (!npcPickupHasOwn(ammoProfile, 'value') || ammoProfile.value !== undefined)) return null
  const recipe = createAuthorityRawPlanningData(),
    checks: (() => void)[] = [],
    seen = new Set<object>(),
    field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key)
  let candidate: OwnershipCandidate | undefined
  try {
    const activeDrafts = field(root.scripts.engine, 'activeDrafts')
    // Native receiver probe precedes all table descriptor reads. An unknown
    // Proxy/table/has override keeps the old authentication/query path.
    equipmentApply(selectionWeakHas, activeDrafts, [draft])
    if (selectionPrototype(activeDrafts) !== WeakMap.prototype || field(activeDrafts, 'has') !== selectionWeakHas) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    equipmentApply(selectionEngineDraft, root.scripts.engine, [draft])
    // Admission is DATA/method shape only. Unknown providers keep the complete
    // old path; no semantic validation failure is converted into fallback.
    if (selectionPrototype(_self) !== inventorySelectionPrototype) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    for (let index = 0; index < inventorySelectionMethods.length; index++) {
      const saved = inventorySelectionMethods[index]!
      if (field(_self, saved[0]) !== saved[1]) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
    }
    // The two defining getters are not invoked by admission. Pin their exact
    // descriptors and forbid own shadows before original semantic validation.
    for (let index = 0; index < inventorySelectionAccessors.length; index++) {
      const saved = inventorySelectionAccessors[index]!,
        review = () => {
          if (
            npcPickupDescriptor(_self, saved[0]) ||
            !sameDescriptor(npcPickupDescriptor(inventorySelectionPrototype, saved[0]), saved[1])
          )
            throw new Error('Selection accessor dispatch changed')
        }
      review()
      checks.push(review)
    }
    const providers = equipmentApply(equipmentWeakGet, _self._p_equipmentSelectionProviders, [actor]) as
      | readonly (readonly [PropertyKey, unknown])[]
      | undefined
    if (!providers) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    for (let index = 0; index < providers.length; index++) {
      const saved = providers[index]!
      if (field(_self, saved[0]) !== saved[1]) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
    }
    // Born/copied/generated and retained container source closures retain the
    // old complete path. Fixed carried-armor/quarantine roles must still be
    // the defining owner's exact Server-enrolled functions, not just DATA.
    selectionWeakBindings(recipe, _self, checks, seen)
    const nested = equipmentApply(equipmentWeakGet, _self._p_equipmentSelectionNested, [actor]) as
      | Readonly<{
          armor: readonly (readonly [unknown, unknown])[]
          quarantine: readonly (readonly [ReviewedUnlistedInventoryItem, unknown])[]
        }>
      | undefined
    if (!nested) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    const nestedCurrent = () => {
      if (equipmentApply(equipmentMapSize, _self.retainedContainers, []) !== 0) return false
      let generated = true
      equipmentApply(equipmentMapEach, _self.generatedGroups, [
        (group: GeneratedOwnerRecord) => {
          const input = equipmentApply(equipmentWeakGet, _self._p_equipmentGeneratedInputs, [group])
          if (!input || !equipmentGeneratedInputCurrent(input, _self, true)) generated = false
        },
      ])
      if (!generated) return false
      let index = 0,
        current = true
      equipmentApply(equipmentMapEach, _self.carriedArmor, [
        (value: unknown, key: unknown) => {
          const row = nested.armor[index++]
          if (!row || row[0] !== key || row[1] !== value) current = false
        },
      ])
      if (!current || index !== nested.armor.length || _self.quarantinedItems.length !== nested.quarantine.length)
        return false
      for (let at = 0; at < nested.quarantine.length; at++) {
        const row = nested.quarantine[at]!
        if (
          _self.quarantinedItems[at] !== row[0] ||
          equipmentApply(equipmentWeakGet, _self.quarantineCensusReviews, [row[0]]) !== row[1]
        )
          return false
      }
      return true
    }
    if (!nestedCurrent()) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    checks.push(() => {
      if (!nestedCurrent()) throw new Error('Selection defining nested Source provider changed')
    })
    for (const name of inventorySelectionFields) selectionData(recipe, field(_self, name), checks, seen)
    equipmentApply(equipmentMapEach, _self.generatedGroups, [
      (group: GeneratedOwnerRecord) => selectionGeneratedShape(recipe, root.manager, group, checks, seen),
    ])
    selectionCensusShape(recipe, _self.bindingMap, root.manager, checks, seen)
    const candidates = field(_self, 'candidates')
    if (
      !candidates ||
      typeof candidates !== 'object' ||
      npcPickupIsProxy(candidates) ||
      selectionPrototype(candidates) !== WeakMap.prototype ||
      Object.hasOwn(candidates, 'get') ||
      Object.hasOwn(candidates, 'has')
    ) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    candidate = equipmentApply(equipmentWeakGet, candidates, [draft]) as OwnershipCandidate | undefined
    selectionData(recipe, candidate, checks, seen)
    const preview = equipmentApply(inventorySelectionOwnerView, _self, [actor.sourcePath, draft]) as OwnershipOwnerView
    if (preview.entity !== actor || preview.entries.length > MAX_ITEMS) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    const registry = _self.bindingMap.entityManager.entities,
      actorTemplate = expected.metadata.actorSource.raw as Record<string, unknown>
    // The pure actor operand is Spell.flags. Census already fences current
    // pose/inventory; unvisited waypoint/other service objects stay lazy.
    if (actorTemplate.Spell) selectionSourceShape(recipe, field(actor, 'spell'), actorTemplate.Spell, checks, seen)
    for (let index = 0; index < preview.entries.length; index++) {
      const id = preview.entries[index]!.id,
        record = equipmentApply(equipmentMapGet, candidate?.records ?? _self.items, [id]) as ItemRecord | undefined
      if (!record) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      let template: Record<string, unknown> | undefined
      for (let mapIndex = 0; mapIndex < root.sources.maps.length && !template; mapIndex++) {
        const objects = root.sources.maps[mapIndex]!.proof.objects
        for (let objectIndex = 0; objectIndex < objects.length; objectIndex++)
          if (objects[objectIndex]!.census.relativePath === id) {
            template = objects[objectIndex]!.projectedDocument as Record<string, unknown>
            break
          }
      }
      // Newborn/copied providers have no actual fixed Ground row here. They
      // retain their independent complete old query path.
      if (!template) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      for (const name of Object.keys(template)) {
        const component = name[0]!.toLowerCase() + name.slice(1)
        selectionSourceShape(recipe, field(record.entity, component), template[name], checks, seen)
      }
      if (registry !== _self.bindingMap.entityManager.entities) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
    }
  } catch (_admission) {
    disposeAuthorityRawPlanningData(recipe)
    return null
  }
  let live = true,
    pure = false,
    census: OwnershipValidationCensus | undefined
  const decline = (): null => {
    live = false
    checks.length = 0
    equipmentApply(selectionSetClear, seen, [])
    census = undefined
    disposeAuthorityRawPlanningData(recipe)
    return null
  }
  const close = () => {
    if (!live) throw new Error('Equipment selection projection expired')
    assertAuthorityRawPlanningData(recipe)
    equipmentApply(selectionEngineDraft, root.scripts.engine, [draft])
    if (equipmentApply(equipmentWeakGet, _self.candidates, [draft]) !== candidate)
      throw new Error('Equipment selection candidate changed')
    for (let index = 0; index < checks.length; index++) checks[index]!()
    census?.assertCurrent()
    assertAuthorityRawPlanningData(recipe)
  }
  try {
    // Exactly one complete ownership pass creates the actual saved census.
    // Every Source provider below still closes that census immediately.
    census = _self._p_validateCurrentAndInventory(false).census
    close()
    const owner = equipmentApply(inventorySelectionOwnerView, _self, [actor.sourcePath, draft]) as OwnershipOwnerView
    close()
    if (
      owner.entity !== actor ||
      !Number.isInteger(owner.inventoryIndex) ||
      owner.inventoryIndex < 0 ||
      owner.inventoryIndex > MAX_ITEMS ||
      owner.entries.length !== owner.inventoryIndex
    )
      return decline()
    const rows: {
        id: string
        slot: number
        entity: ItemEntity
        live: OwnershipItemView
        candidate: OwnershipItemView
      }[] = [],
      ids = new Set<string>(),
      slots = new Set<number>()
    for (let index = 0; index < owner.entries.length; index++) {
      const entry = owner.entries[index]!
      if (
        typeof entry.id !== 'string' ||
        ids.has(entry.id) ||
        !Number.isInteger(entry.slot) ||
        entry.slot < 0 ||
        slots.has(entry.slot)
      )
        return decline()
      ids.add(entry.id)
      slots.add(entry.slot)
      const before = equipmentApply(inventorySelectionItemView, _self, [entry.id]) as OwnershipItemView | null
      close()
      const current = equipmentApply(inventorySelectionItemView, _self, [entry.id, draft]) as OwnershipItemView | null
      close()
      if (
        !before ||
        !current ||
        before.entity !== current.entity ||
        before.destroyed ||
        current.destroyed ||
        before.parent !== actor.sourcePath ||
        current.parent !== actor.sourcePath
      )
        return decline()
      rows.push(
        equipmentFreeze({
          id: entry.id,
          slot: entry.slot,
          entity: current.entity,
          live: equipmentFreeze({ ...before, location: equipmentFreeze([...before.location]) as Position }),
          candidate: equipmentFreeze({ ...current, location: equipmentFreeze([...current.location]) as Position }),
        }),
      )
    }
    close()
    _self._p_selectionDiagnostics.captures++
    return equipmentFreeze({
      actor,
      inventoryIndex: owner.inventoryIndex,
      rows: equipmentFreeze(rows),
      review: close,
      markPure: () => {
        close()
        if (!pure) {
          pure = true
          _self._p_selectionDiagnostics.pureSelections++
        }
      },
      dispose: (reason: 'end' | 'effect' | 'provider' = 'end') => {
        if (!live) return
        live = false
        _self._p_selectionDiagnostics.releases++
        if (reason === 'effect') _self._p_selectionDiagnostics.effectBoundaries++
        checks.length = 0
        equipmentApply(selectionSetClear, seen, [])
        census = undefined
        disposeAuthorityRawPlanningData(recipe)
      },
    })
  } catch (error) {
    try {
      close()
    } catch (closing) {
      const faults = [error, closing]
      npcPickupDefine(faults, npcPickupIteratorKey, {
        __proto__: null,
        value: npcPickupIterator,
      } as PropertyDescriptor)
      throw new npcPickupAggregate(faults, 'Equipment semantic capture and independent DATA close failed')
    } finally {
      live = false
      checks.length = 0
      equipmentApply(selectionSetClear, seen, [])
      disposeAuthorityRawPlanningData(recipe)
    }
    throw error
  }
}

export function _m_sourcePcDamageWearFingerprint(_self: InventoryOwnership, actor: ActorEntity, draft: ScriptTransactionDraft): string {
  const binding = equipmentApply(equipmentWeakGet, ownershipBindings, [_self]) as
    | { map: AuthorityMap; actor: ActorEntity }
    | undefined
  if (!binding || binding.actor !== actor) throw new damageWearError('Genuine selected inventory wearer required')
  const raw = damageWearRawCreate()
  try {
    const own = (object: unknown, key: PropertyKey) => damageWearRawOwn(raw, object, key),
      field = (object: unknown, key: PropertyKey) => damageWearRawField(raw, object, key),
      get = (map: unknown, key: unknown) => equipmentApply(equipmentMapGet, map, [key]),
      array = (value: unknown) => damageWearRawArray(raw, value),
      list = () => damageWearSetPrototype([] as unknown[], null),
      dictionary = () => damageWearCreate(null) as Record<string, unknown>,
      append = (target: unknown[], value: unknown) =>
        npcPickupDefine(target, damageWearString(target.length), {
          __proto__: null,
          value,
          enumerable: true,
          writable: true,
          configurable: true,
        } as PropertyDescriptor),
      selected = (input: unknown, wanted: string): unknown => {
        const rows = array(input)
        let found: unknown
        for (let index = 0; index < rows.length; index++) {
          const row = rows[index]
          if (own(row, 'id') === wanted) {
            if (found) throw new damageWearError('Duplicate selected inventory row')
            found = row
          }
        }
        return found
      }
    if (own(_self, 'bindingMap') !== binding.map || own(_self, 'actor') !== actor)
      throw new damageWearError('Selected inventory binding changed')
    const candidate = equipmentApply(equipmentWeakGet, own(_self, 'candidates'), [draft]) as
        | OwnershipCandidate
        | undefined,
      snapshot = candidate ? own(candidate, 'snapshot') : undefined,
      ownerId = own(actor, 'sourcePath')
    if (typeof ownerId !== 'string' || (candidate && own(candidate, 'sealed') !== false))
      throw new damageWearError('Current unsealed selected inventory required')
    const records = candidate ? own(candidate, 'records') : own(_self, 'items'),
      canonicalRecords = own(_self, 'items'),
      owners = candidate ? own(candidate, 'owners') : own(_self, 'owners'),
      owner = get(owners, ownerId),
      component = own(owner, 'component'),
      ownerRow = snapshot ? selected(own(snapshot, 'owners'), ownerId) : undefined,
      entries = ownerRow ? own(ownerRow, 'items') : field(component, 'inventory'),
      count = ownerRow ? own(ownerRow, 'inventoryIndex') : field(component, 'inventoryIndex'),
      rows = array(entries),
      image = dictionary(),
      parts = list()
    if (
      own(owner, 'entity') !== actor ||
      !damageWearInteger(count) ||
      (count as number) < 0 ||
      (count as number) > MAX_ITEMS ||
      rows.length !== count
    )
      throw new damageWearError('Selected inventory count/list changed')
    image.ownerId = ownerId
    image.inventoryIndex = count
    image.items = parts
    for (let index = 0; index < rows.length; index++) {
      const entry = rows[index],
        id = own(entry, 'id'),
        slot = own(entry, 'slot')
      if (typeof id !== 'string' || !damageWearInteger(slot))
        throw new damageWearError('Selected inventory DATA required')
      const record = get(records, id),
        entity = own(record, 'entity'),
        item = own(entity, 'item'),
        base = own(entity, 'base'),
        row = snapshot ? selected(own(snapshot, 'items'), id) : undefined,
        destroyed = snapshot
          ? !!selected(own(snapshot, 'destroyed'), id)
          : get(own(_self, 'destroyed'), id) !== undefined,
        removed = candidate ? get(own(candidate, 'removed'), id) !== undefined : false,
        forced = candidate ? get(own(candidate, 'forced'), id) !== undefined : false,
        parent = row ? own(row, 'parent') : field(item, 'parent'),
        candidateLocation = row ? own(row, 'inventoryLocation') : undefined,
        location = destroyed || removed || forced ? -1 : (candidateLocation ?? field(item, 'invLocation')),
        flags = damageWearRawFlags(raw, field(base, 'flags'), damageWearBaseFlags),
        ground = field(record, 'groundCapable') === true,
        mutableGold = field(record, 'mutableGold') === true,
        nativeItem = field(record, 'nativeItem') === true,
        nativeMatch = equipmentApply(equipmentWeakGet, own(_self, 'nativeItemRecords'), [entity]) === record,
        nativeEligible = nativeItem && own(record, 'type') !== 'Gold' && nativeMatch,
        projected = destroyed
          ? false
          : row && (ground || nativeEligible || removed || forced)
            ? parent !== null
            : row && mutableGold
              ? parent !== null || (flags & 0x1000) !== 0
              : (flags & 0x1000) !== 0,
        identity = own(record, 'identity'),
        entityId = own(entity, 'id'),
        sourcePath = own(entity, 'sourcePath'),
        part = dictionary()
      if (
        typeof identity !== 'string' ||
        typeof entityId !== 'string' ||
        typeof sourcePath !== 'string' ||
        (parent !== null && typeof parent !== 'string') ||
        !damageWearInteger(location)
      )
        throw new damageWearError('Selected item scalar identity required')
      part.id = id
      part.slot = slot
      part.recordIdentity = identity
      part.sameCanonicalRecord = get(canonicalRecords, id) === record
      part.entityId = entityId
      part.sourcePath = sourcePath
      part.parent = parent
      part.invLocation = location
      part.destroyed = destroyed
      part.sameOwnerMap = own(entity, 'map') === own(actor, 'map')
      part.sameOwnerManager = own(entity, 'manager') === own(actor, 'manager')
      part.projectedInventory = projected
      part.flags = flags
      part.groundCapable = ground
      part.mutableGold = mutableGold
      part.nativeItem = nativeItem
      part.nativeMatch = nativeMatch
      part.removed = removed
      part.forced = forced
      append(parts, part)
    }
    damageWearRawAssert(raw)
    // All serialized values are primitives or fresh null-prototype DATA;
    // inherited toJSON/accessors/iterators cannot observe this final close.
    return damageWearJson(image)
  } finally {
    damageWearRawDispose(raw)
  }
}

export function _m_stageGoldTransfer(_self: InventoryOwnership, 
  id: string,
  ownerId: string,
  slot: number,
  draft: ScriptTransactionDraft,
  inventoryLocation?: number,
): void {
  if (ownerId === _self.actor.id) ownerId = _self.actor.sourcePath
  const candidate = _self.candidate(draft),
    record = candidate.records.get(id),
    view = _self.itemView(id, draft)
  const destination = candidate.snapshot.owners.find(owner => owner.id === ownerId)
  if (
    !record?.mutableGold ||
    !_self.goldReview?.(record.entity) ||
    !view ||
    view.destroyed ||
    !destination ||
    !integer(slot) ||
    slot < 0 ||
    slot >= (_self.originalGoldGrid ? MAX_ITEMS : 960)
  )
    throw new Error('Unreviewed Gold insertion')
  if (
    _self.originalGoldGrid
      ? !candidate.originalGoldRecipients.has(ownerId) ||
        !integer(inventoryLocation) ||
        inventoryLocation < 0 ||
        inventoryLocation >= (candidate.owners.get(ownerId)!.entity.base.type === 'Container' ? 960 : 120)
      : inventoryLocation !== undefined
  )
    throw new Error('Unreviewed Gold grid location')
  const from = _self.itemSpatialBefore(id, draft, 'held-insert'),
    picked = candidate.picked.get(id)
  if (picked !== undefined && picked !== ownerId) throw new Error('Gold pickup recipient changed before insertion')
  if (view.parent !== null && picked === undefined) {
    const source = candidate.snapshot.owners.find(owner => owner.id === view.parent)
    if (!source || source.items.filter(row => row.id === id).length !== 1)
      throw new Error('Gold removal is not reciprocal')
    const dense =
      _self.originalGoldGrid ||
      _self.nativeInventoryList(view.parent, source.items, candidate.records, candidate.originalGoldRecipients)
    const remaining = source.items.filter(row => row.id !== id)
    source.items = dense
      ? _self.compactInventoryList(view.parent, remaining, candidate.records, candidate.originalGoldRecipients, draft)
      : remaining
    source.inventoryIndex = source.items.length
  }
  const denseDestination = _self.nativeInventoryList(
    ownerId,
    destination.items,
    candidate.records,
    candidate.originalGoldRecipients,
  )
  if ((_self.originalGoldGrid || denseDestination) && slot !== destination.items.length)
    throw new Error('Original insertion must append to the ordered list')
  if (denseDestination)
    destination.items = _self.compactInventoryList(
      ownerId,
      destination.items,
      candidate.records,
      candidate.originalGoldRecipients,
      draft,
    )
  if (destination.items.some(row => row.id === id || row.slot === slot))
    throw new Error('Gold inventory slot is occupied')
  destination.items.push({ id, slot })
  destination.inventoryIndex = destination.items.length
  const row = candidate.snapshot.items.find(row => row.id === id)!
  row.parent = ownerId
  row.groundLocation = null
  if (_self.originalGoldGrid) row.inventoryLocation = inventoryLocation
  if (_self.multipleMaps) row.groundMapId = null
  candidate.picked.delete(id)
  _self.appendItemSpatial(id, draft, 'held-insert', from)
}

export function _m_stageNativeGoldInsertion(_self: InventoryOwnership, 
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
      view = _self.itemView(id, draft),
      owner = candidate.owners.get(ownerId),
      row = candidate.snapshot.items.find(item => item.id === id),
      destination = candidate.snapshot.owners.find(item => item.id === ownerId),
      picked = candidate.picked.get(id),
      proof = removal ? _self.removalTokens.get(removal) : undefined
    if (
      !_self.originalGoldGrid ||
      !record?.mutableGold ||
      !_self.goldReview?.(record.entity) ||
      !view ||
      view.destroyed ||
      !owner ||
      !row ||
      !destination ||
      !candidate.originalGoldRecipients.has(ownerId) ||
      candidate.removed.has(id) ||
      !integer(inventoryLocation) ||
      inventoryLocation < 0 ||
      inventoryLocation >= (owner.entity.base.type === 'Container' ? 960 : 120) ||
      destination.items.length >= MAX_ITEMS
    )
      throw new Error('Unreviewed native Gold insertion')
    if (
      removal &&
      (!proof ||
        proof.used ||
        proof.draft !== draft ||
        removal.itemId !== id ||
        candidate.forced.get(id) !== removal ||
        proof.record !== record)
    )
      throw new Error('Native Gold removal continuation changed')
    if (
      (candidate.forced.has(id) && !removal) ||
      (view.parent !== null && picked !== view.parent && (!proof || view.parent !== removal!.holder.sourcePath)) ||
      (picked !== undefined &&
        (candidate.snapshot.owners.find(holder => holder.id === picked)?.items.some(entry => entry.id === id) ||
          view.parent !== picked))
    )
      throw new Error('Native Gold insertion requires an exact detached prefix')
    const before = _self.itemSpatialBefore(id, draft, 'held-insert'),
      entries = _self.compactInventoryList(
        ownerId,
        destination.items,
        candidate.records,
        candidate.originalGoldRecipients,
        draft,
      )
    if (entries.some(entry => entry.id === id)) throw new Error('Native Gold is already in the recipient list')
    if (proof) {
      proof.used = true
      candidate.forced.delete(id)
    }
    candidate.picked.delete(id)
    destination.items = [...entries, { id, slot: entries.length }]
    destination.inventoryIndex = destination.items.length
    row.parent = ownerId
    row.groundLocation = null
    row.inventoryLocation = inventoryLocation
    if (_self.multipleMaps) row.groundMapId = null
    candidate.inventoryChanged = true
    _self.appendItemSpatial(id, draft, 'held-insert', before)
  })
}

export function _m_rawSnapshot(_self: InventoryOwnership): OwnershipSnapshot {
  return {
    owners: [..._self.owners]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, state]) => ({
        id,
        inventoryIndex: state.component.inventoryIndex,
        items: copyEntries(state.component.inventory),
      })),
    items: [..._self.items]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, state]) => ({
        id,
        parent: state.entity.item.parent,
        ...(state.identification
          ? { identified: _self.identifiedItems.get(id) ?? state.identification.initiallyIdentified }
          : {}),
        ...((_self.originalGoldGrid && state.mutableGold) || state.originalItemGrid !== undefined
          ? { inventoryLocation: state.entity.item.invLocation }
          : {}),
        ...(_self.hasItemPose(state)
          ? { nativePose: copyNativeItemPose(_self.nativeItemPoses.get(id) ?? _self.birthNativePose(state)) }
          : {}),
        groundLocation:
          !_self.destroyed.has(id) && state.groundCapable && state.entity.ground ? position(state.entity) : null,
        ...(_self.multipleMaps
          ? {
              groundMapId:
                !_self.destroyed.has(id) && state.groundCapable && state.entity.ground
                  ? authorityMapId(state.entity.map)
                  : null,
            }
          : {}),
      })),
    destroyed: [..._self.destroyed.values()]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(row => ({ ...row, location: [...row.location] })),
    ...(_self.nativeContainerProfile
      ? {
          nativeOwners: [..._self.nativeOwnerStates.values()]
            .sort((a, b) => a.id.localeCompare(b.id))
            .map(row => ({ ...row })),
        }
      : {}),
  }
}

export function _m_baselineCheck(_self: InventoryOwnership): () => void {
  _self.validateCurrent()
  const fields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined; value: unknown }[] =
    []
  const checks: (() => void)[] = []
  const field = (object: object, key: PropertyKey) =>
    fields.push({
      object,
      key,
      descriptor: Object.getOwnPropertyDescriptor(object, key),
      value: (object as Record<PropertyKey, unknown>)[key],
    })
  for (const owner of _self.owners.values()) {
    field(owner.entity, 'critter')
    field(owner.entity, 'container')
    field(owner.component, 'inventory')
    field(owner.component, 'inventoryIndex')
    field(owner.component, 'inventorySource')
    const entries = owner.component.inventory,
      content = JSON.stringify(entries)
    checks.push(() => {
      if (JSON.stringify(entries) !== content) throw new Error('Selected owner contents changed')
    })
  }
  for (const record of _self.items.values()) {
    const entity = record.entity
    for (const key of ['id', 'sourcePath', 'map', 'base', 'item', 'visual', 'key', 'ground'] as const)
      field(entity, key)
    for (const key of ['type', 'prototype', 'nameIndex', 'flags', 'location', 'offset'] as const)
      field(entity.base, key)
    for (const key of ['parent', 'invLocation', 'flags'] as const) field(entity.item, key)
    if (record.identification) field(entity.item.flags, '_set')
    const location = entity.base.location,
      point = location ? position(entity) : null,
      offset = entity.base.offset,
      flags = JSON.stringify([...entity.base.flags])
    const item = _self.itemIdentity(entity, undefined, record.mutableGold),
      weight = weightIdentity(entity),
      offsets = offset ? [offset.x, offset.y] : null
    checks.push(() => {
      if (
        _self.itemIdentity(entity, undefined, record.mutableGold) !== item ||
        weightIdentity(entity) !== weight ||
        JSON.stringify([...entity.base.flags]) !== flags ||
        (point && !same(position(entity), point)) ||
        (offset && (offset.x !== offsets![0] || offset.y !== offsets![1])) ||
        entity.map.entityManager.entities.get(entity.id) !== entity ||
        (_self.destroyable.has(entity.sourcePath) && !_self.canDestroy(entity.sourcePath))
      )
        throw new Error('Selected item metadata changed')
    })
    if (point) {
      const tile = entity.map.getTile(...point),
        bucket = tile?.[record.type]
      if (tile) field(tile, record.type)
      const object = bucket && typeof bucket === 'object' ? bucket : null
      const content = object ? Object.getOwnPropertyDescriptors(object) : null
      checks.push(() => {
        if (
          entity.map.getTile(...point) !== tile ||
          (content &&
            (!object ||
              Reflect.ownKeys(object).length !== Reflect.ownKeys(content).length ||
              Reflect.ownKeys(content).some(
                key =>
                  !sameDescriptor(Object.getOwnPropertyDescriptor(object, key), content[key as keyof typeof content]),
              )))
        )
          throw new Error('Selected item registration changed')
      })
    }
  }
  const destroyed = _self.destroyed,
    content = JSON.stringify([...destroyed]),
    goldLocations = _self.nativeGoldLocations,
    gridContent = JSON.stringify([...goldLocations]),
    identified = _self.identifiedItems,
    identifiedContent = JSON.stringify([...identified])
  const originalLocations = _self.originalItemLocations,
    originalLocationContents = JSON.stringify([...originalLocations])
  const goldOwners = _self.nativeGoldOwners,
    goldOwnerContent = JSON.stringify([...goldOwners]),
    fixedGoldOwners = _self.fixedNativeGoldOwners,
    fixedGoldOwnerContent = JSON.stringify([...fixedGoldOwners])
  const owners = _self.owners,
    items = _self.items,
    groups = _self.generatedGroups,
    active = _self.activeGenerated
  const nativePoses = _self.nativeItemPoses,
    nativePoseContents = JSON.stringify([...nativePoses])
  const nativeParents = _self.nativeItemParents,
    nativeParentContents = JSON.stringify([...nativeParents])
  const ownerProjections = _self.ownerInventoryProjections,
    ownerProjectionContents = JSON.stringify([...ownerProjections])
  const retainedContainers = _self.retainedContainers,
    retainedContainerRows = [...retainedContainers],
    nativeOwnerStates = _self.nativeOwnerStates,
    nativeOwnerRows = [...nativeOwnerStates],
    nativeOwnerContents = JSON.stringify(nativeOwnerRows),
    nativeContainerProfile = _self.nativeContainerProfile
  const ownerRows = [...owners],
    itemRows = [...items],
    groupRows = [...groups],
    activeRows = [...active]
  return () => {
    for (const profile of _self.quarantinedItems) profile.review()
    for (const check of _self.carriedArmor.values()) check()
    for (const row of fields)
      if (
        !sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor) ||
        (row.object as Record<PropertyKey, unknown>)[row.key] !== row.value
      )
        throw new Error('Selected ownership reference changed')
    for (const check of checks) check()
    if (_self.destroyed !== destroyed || JSON.stringify([...destroyed]) !== content)
      throw new Error('Selected lifecycle changed')
    if (_self.nativeGoldLocations !== goldLocations || JSON.stringify([...goldLocations]) !== gridContent)
      throw new Error('Selected Gold grid changed')
    if (
      _self.nativeGoldOwners !== goldOwners ||
      JSON.stringify([...goldOwners]) !== goldOwnerContent ||
      _self.fixedNativeGoldOwners !== fixedGoldOwners ||
      JSON.stringify([...fixedGoldOwners]) !== fixedGoldOwnerContent
    )
      throw new Error('Selected Gold recipient partition changed')
    if (_self.identifiedItems !== identified || JSON.stringify([...identified]) !== identifiedContent)
      throw new Error('Selected item identification changed')
    if (
      _self.originalItemLocations !== originalLocations ||
      JSON.stringify([...originalLocations]) !== originalLocationContents
    )
      throw new Error('Selected original item grid changed')
    if (_self.nativeItemPoses !== nativePoses || JSON.stringify([...nativePoses]) !== nativePoseContents)
      throw new Error('Selected native item poses changed')
    if (_self.nativeItemParents !== nativeParents || JSON.stringify([...nativeParents]) !== nativeParentContents)
      throw new Error('Selected native item parents changed')
    if (
      _self.ownerInventoryProjections !== ownerProjections ||
      JSON.stringify([...ownerProjections]) !== ownerProjectionContents
    )
      throw new Error('Selected owner inventory projections changed')
    if (
      _self.nativeContainerProfile !== nativeContainerProfile ||
      _self.retainedContainers !== retainedContainers ||
      _self.nativeOwnerStates !== nativeOwnerStates ||
      retainedContainers.size !== retainedContainerRows.length ||
      [...retainedContainers].some(
        ([id, row], index) => id !== retainedContainerRows[index]![0] || row !== retainedContainerRows[index]![1],
      ) ||
      nativeOwnerStates.size !== nativeOwnerRows.length ||
      [...nativeOwnerStates].some(
        ([id, row], index) => id !== nativeOwnerRows[index]![0] || row !== nativeOwnerRows[index]![1],
      ) ||
      JSON.stringify([...nativeOwnerStates]) !== nativeOwnerContents
    )
      throw new Error('Selected native Container universe changed')
    for (const record of retainedContainers.values())
      if (!_self.nativeContainerRecordCurrent(record)) throw new Error('Selected native Container source changed')
    if (
      _self.owners !== owners ||
      _self.items !== items ||
      _self.generatedGroups !== groups ||
      _self.activeGenerated !== active ||
      owners.size !== ownerRows.length ||
      [...owners].some(([id, row], index) => id !== ownerRows[index]![0] || row !== ownerRows[index]![1]) ||
      items.size !== itemRows.length ||
      [...items].some(([id, row], index) => id !== itemRows[index]![0] || row !== itemRows[index]![1]) ||
      groups.size !== groupRows.length ||
      [...groups].some(([id, row], index) => id !== groupRows[index]![0] || row !== groupRows[index]![1]) ||
      active.size !== activeRows.length ||
      [...active].some((id, index) => id !== activeRows[index])
    )
      throw new Error('Selected ownership universe changed')
    // Source-backed hosts review fields beyond the generic ownership
    // identity (for example ITEM_DISCIPLINE and Written text ranges).
    // Recheck them before any prepared write; a preparation-time layout
    // check cannot approve a later external source-field edit. Use only the
    // current ledger, since the common registry may already contain staged
    // newborn owners which have not joined ownership yet.
    _self.validateOriginalGrid?.(_self.rawSnapshot(), _self.items, _self.owners)
    if (_self.validateOriginalItemGrid)
      _self.checkOriginalItemGrid(_self.validateOriginalItemGrid, _self.rawSnapshot(), _self.items)
  }
}

export function _m_candidate(_self: InventoryOwnership, draft: ScriptTransactionDraft): OwnershipCandidate {
  let candidate = _self.candidates.get(draft)
  if (candidate) {
    if (candidate.sealed) throw new Error('Item lifecycle draft is sealed')
    return candidate
  }
  candidate = {
    snapshot: _self.rawSnapshot(),
    records: new Map(_self.items),
    owners: new Map(_self.owners),
    originalGoldRecipients: new Set(_self.nativeGoldOwners),
    removed: new Map(),
    forced: new Map(),
    picked: new Map(),
    destructionHolders: new Set(),
    checkBaseline: _self.baselineCheck(),
    sealed: false,
  }
  _self.candidates.set(draft, candidate)
  const pending = candidate
  let applied = false
  draft.enlist({
    apply: () => {
      if (pending.coordinated) return
      if (!pending.sealed || !pending.transaction || applied)
        throw new Error('Item lifecycle draft was not finalized or was replayed')
      pending.checkBaseline()
      pending.transaction.apply()
      applied = true
    },
    preflightRollback: () => {
      if (!pending.coordinated && applied) pending.transaction!.preflight(true)
    },
    rollback: () => {
      if (!pending.coordinated && applied) {
        pending.transaction!.rollback()
        applied = false
      }
    },
  })
  return candidate
}

export function _m_readOriginalNpcEquipmentSpatialPlan(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): AuthorityItemSpatialPlan {
  const enrolled = equipmentEnrollment(owner, expected)
  if (enrolled.root.ownership !== _self || enrolled.root.manager !== _self.bindingMap.entityManager)
    throw new Error('Source equipment spatial journal belongs to another owner')
  return equipmentApply(originalEquipmentSpatialRead, _self._p_originalNpcEquipmentSpatialOperations, [
    draft,
  ]) as AuthorityItemSpatialPlan
}

export function _m_stagePrototypeBirthSpatial(_self: InventoryOwnership, 
  entity: AuthorityEntity,
  sourceFlags: readonly string[],
  draft: ScriptTransactionDraft,
  loadedAt: { readonly map: AuthorityMap; readonly location: readonly [number, number] },
): void {
  draft.guard(() => {
    if (
      !Array.isArray(sourceFlags) ||
      new Set(sourceFlags).size !== sourceFlags.length ||
      !authorityMaps(_self.bindingMap).includes(entity.map) ||
      !authorityMaps(_self.bindingMap).includes(loadedAt.map)
    )
      throw new Error('Birth spatial source context is unavailable')
    const offset = entity.base.offset
    if (!offset)
      throw Object.assign(new Error('Birth spatial offset is unavailable'), {
        code: 'UNSUPPORTED_ITEM_SPATIAL_OPERATION',
      })
    const at = position(entity),
      screen: Position = [offset.x, offset.y]
    const state = (flags: readonly string[]) =>
      captureAuthorityItemSpatialState(entity, {
        map: entity.map,
        location: at,
        offset: screen,
        parent: null,
        inventory: flags.includes('Inventory'),
        destroyed: flags.includes('Destroyed'),
        off: flags.includes('Off'),
        baseFlags: flags,
      })
    const created = state(sourceFlags),
      entered = state([...new Set([...sourceFlags, 'Dynamic'])]),
      final = state([...entity.base.flags])
    _self.itemSpatialOperations.append(draft, { kind: 'admit', actor: entity, from: null, to: created })
    _self.itemSpatialOperations.append(draft, { kind: 'find-attach', actor: entity, from: created, to: created })
    _self.itemSpatialOperations.append(draft, {
      kind: 'world-entry',
      actor: entity,
      from: created,
      to: entered,
      loadedAt,
    })
    _self.itemSpatialOperations.append(draft, { kind: 'facts', actor: entity, from: entered, to: final })
  })
}

export function _m_itemSpatialState(_self: InventoryOwnership, id: string, draft: ScriptTransactionDraft): AuthorityItemSpatialState {
  const candidate = _self.candidates.get(draft),
    record = candidate?.records.get(id),
    view = _self.itemView(id, draft)
  if (
    !record ||
    !view ||
    !authorityMaps(_self.bindingMap).includes(view.map) ||
    !view.map.getTile(...view.location)?.type
  )
    throw new Error('Item spatial operation requires a canonical current pose')
  const sourceOffset = record.entity.base.offset
  if (!sourceOffset)
    throw Object.assign(new Error('Native item spatial offset is unavailable'), {
      code: 'UNSUPPORTED_ITEM_SPATIAL_OPERATION',
    })
  const row = candidate!.snapshot.items.find(row => row.id === id),
    nativePose = row?.nativePose ?? _self.nativeItemPoses.get(id)
  const offset = nativePose?.offset ?? ([sourceOffset.x, sourceOffset.y] as Position)
  return captureAuthorityItemSpatialState(record.entity, {
    map: view.map,
    location: view.location,
    offset,
    parent: view.parent,
    inventory: view.projectedInventory,
    destroyed: view.destroyed,
    off: draft.objectIsOff(id),
  })
}

export function _m_itemSpatialBefore(_self: InventoryOwnership, 
  id: string,
  draft: ScriptTransactionDraft,
  kind: AuthorityItemSpatialKind,
): AuthorityItemSpatialState | null {
  const record = _self.candidates.get(draft)?.records.get(id)
  if (!record) throw new Error('Item spatial operation requires a retained allocation')
  if (
    !_self.nativeGroundRecord(record) &&
    !record.groundCapable &&
    !(record.mutableGold && _self.goldReview?.(record.entity) === true)
  ) {
    _self.itemSpatialOperations.unavailable(
      draft,
      record.entity,
      kind,
      'No declared native item/source spatial profile',
    )
    return null
  }
  return _self.itemSpatialState(id, draft)
}

export function _m_appendItemSpatial(_self: InventoryOwnership, 
  id: string,
  draft: ScriptTransactionDraft,
  kind: 'pickup' | 'held-insert' | 'drop' | 'destroy',
  from: AuthorityItemSpatialState | null,
): void {
  if (from)
    _self.itemSpatialOperations.append(draft, {
      kind,
      actor: _self.candidates.get(draft)!.records.get(id)!.entity,
      from,
      to: _self.itemSpatialState(id, draft),
    })
}

export function _m_coordinateItemDraft(_self: InventoryOwnership, draft: ScriptTransactionDraft): OwnershipTransaction {
  const candidate = _self.candidate(draft)
  if (candidate.coordinated) throw new Error('Ownership draft already coordinated')
  candidate.coordinated = true
  const coordination: OwnershipTransaction = {
    preflight: after => {
      if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized')
      candidate.transaction.preflight(after)
    },
    apply: () => {
      if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized')
      candidate.transaction.apply()
    },
    rollback: () => candidate.transaction?.rollback(),
  }
  coordinatedOwnershipDrafts.set(coordination, {
    owner: new WeakRef(_self),
    draft: new WeakRef(draft),
    candidate: new WeakRef(candidate),
  })
  return coordination
}

export function _m_goldInsertionCode(_self: InventoryOwnership, ownerId: string, draft: ScriptTransactionDraft): number {
  ownerId = ownerId === _self.actor.id ? _self.actor.sourcePath : ownerId
  if (ownerId !== _self.actor.sourcePath || !_self.getCarryCapacity) return 0
  const capacity = _self.carryCapacity()
  if (capacity === null) throw new Error('Owned Gold insertion requires a supported carrying profile')
  const candidate = _self.candidate(draft),
    universe = _self.candidateUniverse(candidate)
  const weight = _self.totalWeight(
    _self.ownedEntries(ownerId, draft).map(row => ({ weight: _self.weightOf(row.id, universe, draft) })),
  )
  return weight > capacity ? 1 : 0
}

export function _m_finalizeDraft(_self: InventoryOwnership, draft: ScriptTransactionDraft): void {
  const candidate = _self.candidates.get(draft)
  if (!candidate || candidate.sealed) return
  if (candidate.removed.size || candidate.forced.size || candidate.picked.size)
    throw new Error('Incomplete item removal, pickup or destruction')
  candidate.checkBaseline()
  const equipment = equipmentApply(equipmentWeakGet, _self._p_equipmentDrafts, [draft]) as
      | ReadonlyMap<ItemEntity, NativeEquipmentProjection>
      | undefined,
    sourceIntent = _self._p_sourceDraftIntent(candidate, draft, equipment)
  candidate.transaction =
    !candidate.inventoryChanged && JSON.stringify(candidate.snapshot) === JSON.stringify(_self.rawSnapshot())
      ? { preflight: () => candidate.checkBaseline(), apply: () => candidate.checkBaseline(), rollback() {} }
      : _self._p_validateCheckpointEquipment(
          candidate.snapshot,
          undefined,
          _self.candidateUniverse(candidate),
          candidate.inventoryChanged,
          equipment,
          sourceIntent,
        )
  candidate.sealed = true
}

export function _m_bindDestructionProfile(_self: InventoryOwnership, review: (entity: ItemEntity) => boolean): void {
  if (_self.destroyed.size || _self.destructionProfileBound)
    throw new Error('Item destruction profile is already bound')
  _self.destructionProfileBound = true
  _self.destructionReview = review
  _self._p_mutationVersion++
  // Missing or inconsistent recovered ownership must disable this optional
  // capability, not prevent unrelated movement/rendering from loading.
  // Inventory commands, saves and actual lifecycle mutations still validate
  // the ledger and fail closed at their own boundary.
  if (_self.invalidBaseline) return
  _self.validateCurrent()
  for (const [id, record] of _self.items) if (review(record.entity)) _self.destroyable.add(id)
}

export function _m_liveItem(_self: InventoryOwnership, record: ItemRecord): ItemEntity {
  if (!_self.destroyed.has(record.entity.sourcePath)) return record.entity
  // Legacy component proxies resolve inherited prototype fields through
  // property reads. Spreading them would erase type/weight/visual metadata.
  const entity = Object.create(record.entity) as ItemEntity
  const base = Object.create(record.entity.base) as ItemEntity['base'],
    item = Object.create(record.entity.item) as ItemEntity['item']
  Object.defineProperty(base, 'flags', { value: copyFlags(record.initialBaseFlags!), configurable: true })
  Object.defineProperty(item, 'invLocation', { value: record.invLocation, configurable: true })
  Object.defineProperty(entity, 'base', { value: base, configurable: true })
  Object.defineProperty(entity, 'item', { value: item, configurable: true })
  return entity
}

export function _m_itemView(_self: InventoryOwnership, id: string, draft?: ScriptTransactionDraft): OwnershipItemView | null {
  const record = (draft ? _self.candidates.get(draft)?.records.get(id) : undefined) ?? _self.items.get(id)
  if (!record) return null
  const candidate = draft ? _self.candidates.get(draft) : undefined,
    row = candidate?.snapshot.items.find(item => item.id === id)
  const destroyed = candidate ? candidate.snapshot.destroyed.find(item => item.id === id) : _self.destroyed.get(id)
  const mapId = destroyed?.mapId ?? row?.groundMapId
  const map = mapId
    ? (_self.bindingMap.authorityWorld?.maps.get(mapId) ?? record.entity.map)
    : destroyed
      ? record.initialMap
      : row?.groundLocation
        ? record.entity.map
        : record.entity.map
  const nativePose = row?.nativePose ?? _self.nativeItemPoses.get(id)
  const location = destroyed?.location ?? row?.groundLocation ?? nativePose?.location ?? position(record.entity)
  const nativeMap = nativePose
    ? authorityMaps(_self.bindingMap).find(map => authorityMapId(map) === nativePose.mapId)
    : undefined
  // Mirror the ownership participant's physical flag projection without
  // reading an uncommitted newborn's stale raw Inventory flag.
  const detached = !!destroyed
  const projectedInventory = detached
    ? false
    : row &&
        (record.groundCapable ||
          _self.nativeGroundRecord(record) ||
          candidate?.removed.has(id) ||
          candidate?.forced.has(id))
      ? row.parent !== null
      : row && record.mutableGold
        ? row.parent !== null || record.initialBaseFlags!.includes('Inventory')
        : record.entity.base.flags.has('Inventory')
  return {
    entity: record.entity,
    parent: row ? row.parent : record.entity.item.parent,
    invLocation:
      destroyed || candidate?.removed.has(id) || candidate?.forced.has(id)
        ? -1
        : (row?.inventoryLocation ?? record.entity.item.invLocation),
    location: [...location],
    map: nativeMap ?? map,
    destroyed: !!destroyed,
    projectedInventory,
  }
}

export function _m_inventoryNames(_self: InventoryOwnership, ownerId: string | null, draft?: ScriptTransactionDraft): readonly number[] {
  if (!ownerId) return []
  if (ownerId === _self.actor.id) ownerId = _self.actor.sourcePath
  const owner = _self.inventoryOwnerRecord(ownerId, draft)
  if (!owner) return []
  const candidate = draft ? _self.candidates.get(draft) : undefined
  const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
  return entries.map(entry => {
    const name = (
      (candidate?.records.get(entry.id) ?? _self.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & {
        nameIndex?: number
      }
    ).nameIndex
    if (!integer(name) || name < 0) throw new Error('Inventory NAME is unavailable')
    return name
  })
}

export function _m_findNamedOwnedItem(_self: InventoryOwnership, ownerId: string | null, nameId: number, draft?: ScriptTransactionDraft): string | null {
  if (!integer(nameId) || nameId < -2147483648 || nameId > 2147483647) throw new Error('Invalid item NAME')
  if (ownerId === _self.actor.id) ownerId = _self.actor.sourcePath
  if (!ownerId) return null
  const owner = _self.inventoryOwnerRecord(ownerId, draft),
    candidate = draft ? _self.candidates.get(draft) : undefined
  if (!owner) return null
  const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
  for (const entry of entries) {
    const name = (
      (candidate?.records.get(entry.id) ?? _self.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & {
        nameIndex?: number
      }
    ).nameIndex
    if (!integer(name) || name < -2147483648 || name > 2147483647) throw new Error('Inventory NAME is unavailable')
    if (name === nameId) return entry.id
  }
  return null
}

export function _m_removeForDestruction(_self: InventoryOwnership, id: string, draft: ScriptTransactionDraft): DestructionDrop {
  const candidate = _self.candidate(draft),
    view = _self.itemView(id, draft)
  if (!view || view.destroyed || !_self.canDestroy(id, draft) || candidate.removed.has(id))
    throw new Error('Item destruction is unavailable or reentrant')
  // Native removal clears only the actual physical holder's cache, before
  // searching/compacting that holder's inventory. Foreign aliases stay raw.
  if (candidate.records.get(id)?.mutableAmmo) _self.ammoRemoved?.(id, view.parent, draft)
  const owner = view.parent === null ? undefined : candidate.owners.get(view.parent)
  if (view.parent !== null && !owner) throw new Error('Unknown item holder')
  const location = Object.freeze(owner ? position(owner.entity) : view.location) as unknown as Position,
    map = owner?.entity.map ?? view.map
  if (!map.getTile(...location)?.type) throw new Error('Item destruction drop geometry is unavailable')
  let notifyRemoval = false
  if (owner) {
    const row = candidate.snapshot.owners.find(row => row.id === view.parent)!
    const matches = row.items.filter(entry => entry.id === id).length,
      pending = candidate.forced.get(id)
    if (
      matches === 0 &&
      ((pending?.holder === owner.entity && _self.removalTokens.get(pending)?.record === candidate.records.get(id)) ||
        candidate.picked.get(id) === view.parent)
    ) {
      // Remove28 may destroy the still-parented item. The nested native
      // remover misses the already-compacted list and returns before another
      // notification, while Destroy continues to its captured-holder drop.
    } else {
      if (matches !== 1) throw new Error('Item removal is not reciprocal')
      const dense =
        _self.nativeInventoryList(view.parent!, row.items, candidate.records, candidate.originalGoldRecipients) ||
        _self.nativeGroundRecord(candidate.records.get(id)!)
      const remaining = row.items.filter(entry => entry.id !== id)
      row.items = dense
        ? _self.compactInventoryList(
            view.parent!,
            remaining,
            candidate.records,
            candidate.originalGoldRecipients,
            draft,
          )
        : remaining
      row.inventoryIndex = row.items.length
      notifyRemoval = true
    }
  }
  const drop: DestructionDrop = Object.freeze({
    holder: owner?.entity ?? null,
    holderId: owner ? (owner.entity === _self.actor ? _self.actor.id : owner.entity.sourcePath) : null,
    location,
    map,
    notifyRemoval,
  })
  const row = candidate.snapshot.items.find(row => row.id === id)!
  // Item.parent is the effective parent projection. Native item_remove
  // preserves parent/Inventory through Remove28; drop clears them later.
  row.groundLocation = null
  if (
    (_self.originalGoldGrid && candidate.records.get(id)?.mutableGold) ||
    candidate.records.get(id)?.originalItemGrid !== undefined
  )
    row.inventoryLocation = -1
  if (_self.multipleMaps) row.groundMapId = null
  if (candidate.records.get(id)?.mutableGold) _self.goldRemoved?.(id, view.parent, draft)
  candidate.removed.set(id, drop)
  if (drop.holderId !== null) candidate.destructionHolders.add(drop.holderId)
  return drop
}

export function _m__p_equipmentOwner(_self: InventoryOwnership, transactions: AuthorityItemTransactions, draft: ScriptTransactionDraft): Manager {
  void _self._p_equipmentCurrent // defining-owner private brand before public input
  const binding = ownershipBindings.get(_self),
    manager = binding?.map.entityManager
  if (
    !binding ||
    _self.bindingMap !== binding.map ||
    _self.actor !== binding.actor ||
    !(manager instanceof Manager) ||
    types.isProxy(manager)
  )
    throw new Error('Native equipment requires genuine current Ownership/Manager')
  assertAuthorityItemLifecycleTransactions(transactions, _self)
  if (transactions.factory !== manager)
    throw new Error('Native equipment requires the paired actual Manager coordinator')
  coordinateAuthorityItemLifecycleDraft(transactions, _self, draft)
  return manager
}
