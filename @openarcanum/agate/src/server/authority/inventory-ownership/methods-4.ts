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
  ITEM_TYPES,
  MAX_ITEMS,
  actualAmmoPhysicalMethods,
  componentOf,
  copyEntries,
  damageWearRawArray,
  damageWearRawOwn,
  effectiveInventory,
  equipmentApply,
  equipmentFreeze,
  equipmentMap,
  equipmentWeakGet,
  equipmentWeakMap,
  npcPickupDefine,
  npcPickupDescriptor,
  npcPickupHasOwn,
  npcPickupIsProxy,
  npcPickupWeakRef,
  ownershipValidationCensus,
  prepareExactWrites,
  readAmmoGeneratedPlacement,
  sameDescriptor,
  validateCensusOwnership,
  weightIdentity,
  type InventoryOriginalNpcEquipmentRestoreContext,
  type NativeEquipmentProjection,
  type OwnershipValidationCensus,
} from './support-1'
import {
  assertOwnershipWeightInput,
  captureOwnershipWeightInput,
  copyFlags,
  disposeOwnershipWeightInput,
  ownershipBindings,
  readInventoryOwnershipRestoreWeightSelection,
  withItemSectors,
  withOwnershipTerrainFlags,
  type ActorInventory,
  type DestroyedItemState,
  type GoldOwnershipUniverse,
  type InventoryItem,
  type ItemRecord,
  type NativeContainerOwnerState,
  type NativeContainerRecord,
  type NativeItemPose,
  type OwnershipRestoreWeightScope,
  type OwnershipRestoreWeightSelection,
  type OwnershipSnapshot,
  type OwnershipTransaction,
  type Placement,
} from './support-2'
import {
  prepareInventoryOriginalNpcEquipmentRestore,
} from '../InventoryOwnership'

export function _m__p_validateCurrentAndInventory(_self: InventoryOwnership, 
  includeActor: boolean,
  captured?: OwnershipValidationCensus,
  layouts?: OriginalInventoryLayoutReview,
): { inventory: Outcome<ActorInventory> | undefined; census: OwnershipValidationCensus } {
  const profileSpan = authorityProfile.begin('ownership', 'Ownership validation')
  try {
    if (_self.invalidBaseline) throw new Error('Ownership content is inconsistent')
    // Reuse indexes after reviewing their live inputs. Source callbacks and
    // all ownership policy and ledger checks still run on every pass.
    captured?.assertCurrent()
    const census = captured ?? ownershipValidationCensus(_self.map, _self.quarantinedItems.length > 0),
      unlisted = new Set<AuthorityEntity>()
    for (const profile of _self.quarantinedItems) {
      const { entity, owner } = profile,
        review = _self.quarantineCensusReviews.get(profile)
      if (
        !entity.item ||
        !review ||
        unlisted.has(entity) ||
        !ITEM_TYPES.has(entity.base.type) ||
        census.bySource.get(entity.sourcePath) !== entity ||
        census.bySource.get(owner.sourcePath) !== owner ||
        !census.components.get(owner) ||
        !entity.base.flags.has('Inventory') ||
        entity.base.flags.hasAny(['Off', 'Destroyed']) ||
        !Object.hasOwn(entity.item, 'parent') ||
        entity.item.parent !== owner.sourcePath ||
        census.claims.has(entity.sourcePath)
      )
        throw new Error('Quarantined source inventory changed')
      review(census, true)
      unlisted.add(entity)
    }
    if (!captured || _self.quarantinedItems.length) census.assertCurrent()
    // Capture only the controlled actor's bounded scalars before provider
    // callbacks. A later callback cannot grow the projection loop; the final
    // census still rejects every observed row/reference/metadata change.
    let actorRows: { id: unknown; slot: unknown }[] | null = null
    if (
      includeActor &&
      _self.actor.sourcePath === '16086.json' &&
      _self.owners.get(_self.actor.sourcePath)?.entity === _self.actor
    ) {
      const entries = census.components.get(_self.actor)?.inventory,
        length = Array.isArray(entries) ? entries.length : null
      if (length === null || !Number.isSafeInteger(length) || length < 0 || length > MAX_ITEMS)
        throw new Error('Actor inventory exceeds the bounded item limit')
      actorRows = Array.from({ length }, (_, index) => {
        const row = entries![index]
        return { id: row?.id, slot: row?.slot }
      })
      if (entries!.length !== length) throw new Error('Ownership validation inputs changed')
    }
    for (const check of _self.carriedArmor.values()) check()
    for (const [id, group] of _self.generatedGroups) {
      group.identity()
      if (
        group.review() !== true ||
        _self.map.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
        [...group.items.values()].some(
          record => _self.map.entityManager.entities.get(record.entity.id) !== record.entity,
        )
      )
        throw new Error('Retained generated ownership identity changed')
      if (
        _self.activeGenerated.has(id)
          ? _self.owners.get(id) !== group.owner ||
            [...group.items].some(([key, record]) => _self.items.get(key) !== record)
          : _self.owners.has(id) || [...group.items.keys()].some(key => _self.items.has(key))
      )
        throw new Error('Generated ownership partition changed')
    }
    if ([..._self.activeGenerated].some(id => !_self.generatedGroups.has(id)))
      throw new Error('Unknown active generated owner')
    for (const [id, record] of _self.retainedContainers) {
      const state = _self.nativeOwnerStates.get(id),
        active = !!state,
        entity = record.entity,
        projection = _self.nativeContainerSourceProjection(entity)
      if (
        !_self.nativeContainerRecordCurrent(record) ||
        id !== entity.sourcePath ||
        entity.map !== record.initialMap ||
        componentOf(entity) !== record.component ||
        _self.bindingMap.entityManager.entities.get(entity.id) !== entity ||
        (active ? _self.owners.get(id) !== record : _self.owners.has(id)) ||
        !projection ||
        !same(position(entity), record.initialLocation) ||
        !same(projection.offset as Position, [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]) ||
        JSON.stringify([...entity.base.flags]) !== JSON.stringify(projection.flags)
      )
        throw new Error('Native Container source or active partition changed')
      const tile = entity.map.getTile(...record.initialLocation),
        member = (tile?.Container as Record<string, AuthorityEntity> | undefined)?.[entity.id]
      if (active ? member !== entity : member !== undefined)
        throw new Error('Native Container tile membership changed')
      if (
        (!active || state!.destroyed) &&
        (record.component.inventory.length || record.component.inventoryIndex !== 0)
      )
        throw new Error('Inactive or destroyed native Container still owns items')
      // Sector collections have their own exact participant. Its rollback
      // precedes this ledger's rollback, so a ledger invariant cannot require
      // the sector to remain in the after-state during that transition.
    }
    if ([..._self.nativeOwnerStates.keys()].some(id => !_self.retainedContainers.has(id)))
      throw new Error('Unknown active native Container owner')
    for (const [id, identified] of _self.identifiedItems) {
      const record = _self.items.get(id)
      if (!record?.identification || typeof identified !== 'boolean')
        throw new Error('Unknown saved identification owner')
      originalItemIdentificationFlags(record.identification, identified)
    }
    for (const [id, location] of _self.originalItemLocations) {
      const record = _self.items.get(id)
      if (record?.originalItemGrid === undefined || !integer(location))
        throw new Error('Unknown saved original item grid owner')
    }
    const checkWeight = _self.carryCapacity() !== null
    const assigned = new Set<string>()
    // Include components without an inventory at intake. A source callback
    // can add the field before this check, so its presence must be read live.
    for (const [entity, component] of census.components) {
      if (Object.hasOwn(component, 'inventory') && !_self.owners.has(entity.sourcePath)) {
        if (
          _self.generatedGroups.get(entity.sourcePath)?.owner.entity === entity &&
          !_self.activeGenerated.has(entity.sourcePath)
        )
          continue
        if (
          _self.retainedContainers.get(entity.sourcePath)?.entity === entity &&
          !_self.nativeOwnerStates.has(entity.sourcePath)
        )
          continue
        throw new Error('Owner content changed')
      }
    }
    for (const [id, owner] of _self.owners) {
      if (
        owner.entity.sourcePath !== id ||
        !sameAuthorityWorld(_self.bindingMap, owner.entity.map) ||
        (owner.entity.base.type === 'Container' && owner.entity.map !== owner.initialMap) ||
        _self.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
        componentOf(owner.entity) !== owner.component ||
        !validateCensusOwnership(owner.entity, owner.inventorySource, census, unlisted) ||
        (_self.nativeGoldOwners.has(id) && owner.component.inventory.some((entry, index) => entry.slot !== index))
      ) {
        throw new Error('Ownership content changed')
      }
      for (const entry of owner.component.inventory) {
        if (typeof entry.id !== 'string' || !_self.items.has(entry.id) || assigned.has(entry.id))
          throw new Error('Item universe changed')
        assigned.add(entry.id)
      }
    }
    const groundTiles = new Map<string, string>()
    for (const [id, record] of _self.items) {
      const entity = record.entity,
        tombstone = _self.destroyed.get(id)
      if (record.identification !== _self.identificationProfiles.get(entity))
        throw new Error('Item identification source binding changed')
      if (
        record.originalItemGrid !== _self.originalItemGridProfiles.get(entity)?.location ||
        (record.originalItemGrid !== undefined && !_self.originalItemLocations.has(id))
      )
        throw new Error('Original item grid source binding changed')
      const quantity =
        record.type === 'Gold' ? entity.gold?.quantity : record.type === 'Ammo' ? entity.ammo?.quantity : undefined
      const nativeGold = _self.originalGoldGrid && record.mutableGold,
        native = _self.nativeGroundRecord(record)
      if (native && (!_self.nativeItemParents.has(id) || entity.item.parent !== _self.nativeItemParents.get(id)))
        throw new Error('Native item parent projection changed')
      const identity =
        tombstone || native
          ? _self.itemIdentity(
              entity,
              { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! },
              record.mutableGold,
            )
          : _self.itemIdentity(
              entity,
              nativeGold ? { invLocation: record.invLocation, baseFlags: [...entity.base.flags] } : undefined,
              record.mutableGold,
            )
      if (
        entity.sourcePath !== id ||
        !sameAuthorityWorld(_self.bindingMap, entity.map) ||
        (!tombstone && !record.groundCapable && entity.map !== record.initialMap) ||
        _self.map.entityManager.entities.get(entity.id) !== entity ||
        entity.base !== record.baseComponent ||
        entity.item !== record.itemComponent ||
        entity.base.type !== record.type ||
        entity.base.prototype !== record.prototypeId ||
        (record.type === 'Key' && entity.key !== record.keyComponent) ||
        (record.groundCapable &&
          (entity.visual !== record.visualComponent ||
            entity.item !== record.itemComponent ||
            (!tombstone && !native && !_self.groundSupported(entity)) ||
            typeof entity.ground !== 'boolean')) ||
        entity.item.invLocation !==
          (tombstone
            ? -1
            : record.originalItemGrid !== undefined
              ? _self.originalItemLocations.get(id)
              : nativeGold
                ? _self.nativeGoldLocations.get(id)
                : record.invLocation) ||
        (record.mutableGold
          ? entity.gold !== record.goldComponent ||
            !_self.goldReview?.(entity) ||
            !integer(quantity) ||
            quantity < 0 ||
            quantity > 0x7fffffff
          : record.mutableAmmo
            ? entity.ammo !== record.ammoComponent ||
              !_self.ammoReview?.(entity) ||
              !integer(quantity) ||
              quantity < 0 ||
              quantity > 0x7fffffff
            : quantity !== record.quantity) ||
        identity !== record.identity ||
        (checkWeight && weightIdentity(entity) !== record.weightIdentity)
      ) {
        throw new Error('Item content changed')
      }
      if (tombstone) {
        if (!_self.canDestroy(id)) throw new Error('Destroyed item profile changed')
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Inventory')
        if (!flags.includes('Destroyed')) flags.push('Destroyed')
        const offset = native ? _self.nativeItemPoses.get(id)?.offset : [0, 0]
        if (
          assigned.has(id) ||
          entity.item.parent !== null ||
          effectiveInventory(entity) ||
          entity.ground === true ||
          !same(position(entity), tombstone.location) ||
          (_self.multipleMaps && authorityMapId(entity.map) !== tombstone.mapId) ||
          JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) ||
          !offset ||
          entity.base.offset?.x !== offset[0] ||
          entity.base.offset?.y !== offset[1] ||
          (entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[
            entity.id
          ] !== entity
        )
          throw new Error('Destroyed item state changed')
        assigned.add(id)
        continue
      }
      if (record.groundCapable) {
        if (entity.ground) {
          const tileKey = `${authorityMapId(entity.map) ?? ''}:${position(entity).join(',')}`
          if (
            assigned.has(id) ||
            entity.item.parent !== null ||
            (native
              ? !_self.nativeGroundPositionValid(position(entity), entity.map)
              : !_self.groundPositionValid(position(entity), entity.sourcePath, entity.map, false) ||
                (groundTiles.has(tileKey) && !_self.ownedGroundOrder?.canShare(id, groundTiles.get(tileKey)!)))
          ) {
            throw new Error('Ground ownership changed')
          }
          assigned.add(id)
          if (!native) groundTiles.set(tileKey, id)
        } else if (entity.item.parent === null) {
          throw new Error('Held ground item placement changed')
        }
        if (
          (entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[
            entity.id
          ] !== entity
        ) {
          throw new Error('Ground item tile registration changed')
        }
      }
      if (_self.hasItemPose(record)) {
        const pose = _self.nativeItemPoses.get(id)
        if (
          !pose ||
          authorityMapId(entity.map) !== pose.mapId ||
          !same(position(entity), pose.location) ||
          (entity.base.offset?.x ?? 0) !== pose.offset[0] ||
          (entity.base.offset?.y ?? 0) !== pose.offset[1]
        )
          throw new Error('Retained item pose changed')
      }
      if (native) {
        const flags = record.initialBaseFlags!.filter(
          flag => flag !== 'Destroyed' && (entity.item.parent !== null || flag !== 'Inventory'),
        )
        if (entity.item.parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
        const pose = _self.nativeItemPoses.get(id)
        if (
          !pose ||
          JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) ||
          !same(position(entity), pose.location) ||
          authorityMapId(entity.map) !== pose.mapId ||
          (entity.base.offset?.x ?? 0) !== pose.offset[0] ||
          (entity.base.offset?.y ?? 0) !== pose.offset[1]
        )
          throw new Error('Native item lifecycle projection changed')
      }
    }
    if (assigned.size !== _self.items.size || [..._self.destroyed.keys()].some(id => !_self.items.has(id)))
      throw new Error('Item universe changed')
    const reusedBefore = layouts?.reused ?? 0
    const validateGoldGrid = _self.validateOriginalGrid
    if (validateGoldGrid != null) {
      const snapshot = _self.rawSnapshot()
      withOriginalInventoryLayoutReview(snapshot, layouts, () =>
        Reflect.apply(validateGoldGrid, _self, [snapshot, _self.items, _self.owners]),
      )
    }
    const validateItemGrid = _self.validateOriginalItemGrid
    if (validateItemGrid) {
      const snapshot = _self.rawSnapshot()
      withOriginalInventoryLayoutReview(snapshot, layouts, () =>
        _self.checkOriginalItemGrid(validateItemGrid, snapshot, _self.items),
      )
    }
    if (layouts && layouts.reused > reusedBefore)
      authorityProfile.counter('ownership', 'Shared inventory layouts', layouts.reused - reusedBefore, 'count')
    let projected: Outcome<ActorInventory> | undefined
    if (includeActor) {
      if (actorRows === null)
        projected = error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
      else if (census.components.get(_self.actor)?.inventorySource !== 0)
        projected = error('INVENTORY_UNAVAILABLE', 'Recovered inventory ownership is missing or inconsistent')
      else {
        const rows: InventoryItem[] = actorRows.map(entry => {
          if (typeof entry.id !== 'string' || !integer(entry.slot))
            throw new Error('Actor inventory projection changed')
          const entity = census.bySource.get(entry.id)
          if (!entity?.item || !ITEM_TYPES.has(entity.base.type))
            throw new Error('Actor inventory projection changed')
          const row: InventoryItem = {
            id: entry.id,
            slot: entry.slot,
            label: ITEM_LABELS[entity.base.type] || entity.base.type,
            type: entity.base.type,
            prototypeId: entity.base.prototype,
          }
          if (entity.base.type === 'Gold' || entity.base.type === 'Ammo') {
            const quantity = entity.base.type === 'Gold' ? entity.gold?.quantity : entity.ammo?.quantity
            if (!integer(quantity) || quantity < (entity.base.type === 'Ammo' ? 0 : 1) || quantity > 0x7fffffff)
              throw new Error('Actor inventory quantity changed')
            row.quantity = quantity
          }
          return row
        })
        rows.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
        try {
          const capacity = _self.carryCapacity()
          if (capacity === null)
            projected = {
              ownerId: _self.actor.sourcePath,
              items: rows,
              ...(_self.getCarryCapacity ? { carrying: { supported: false as const } } : {}),
            }
          else {
            const items = _self.weightedItems(rows)
            projected = {
              ownerId: _self.actor.sourcePath,
              items,
              carrying: carryingState(_self.totalWeight(items), capacity),
            }
          }
        } catch {
          projected = error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
        }
      }
    }
    // Projection callbacks remain inside the complete validation pass. Even an
    // unavailable projection cannot bypass the terminal source/raw-world fence.
    for (const profile of _self.quarantinedItems) _self.quarantineCensusReviews.get(profile)!(census, false)
    census.assertCurrent()
    return { inventory: projected, census }
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_validateCheckpointWeight(_self: InventoryOwnership, 
  ownership: unknown,
  capacity: number | null,
  goldUniverse?: GoldOwnershipUniverse,
  equipment?: InventoryOriginalNpcEquipmentRestoreContext,
  savedWeight?: AuthorityAmmoRestoreWeightContext,
): void {
  if (savedWeight !== undefined) {
    _self._p_validateSavedCheckpointWeight(ownership, capacity, goldUniverse, equipment, savedWeight)
    return
  }
  if (capacity === null) return
  if (!integer(capacity) || capacity < 1) throw new Error('Invalid saved carrying capacity')
  if (equipment === undefined) _self.validateCheckpoint(ownership, undefined, goldUniverse)
  else
    prepareInventoryOriginalNpcEquipmentRestore(
      _self,
      equipment.owner,
      equipment.token,
      ownership,
      undefined,
      goldUniverse,
    )
  // validateCheckpoint establishes this exact structure and complete owner set.
  const candidate = ownership as { owners: { id: string; items: InventoryEntry[] }[] }
  const actor = candidate.owners.find(owner => owner.id === _self.actor.sourcePath)
  if (!actor) throw new Error('Saved actor inventory is unknown')
  const weight = _self.totalWeight(actor.items.map(entry => ({ weight: _self.weightOf(entry.id, goldUniverse) })))
  if (weight > capacity) throw new Error('Saved actor inventory exceeds saved carrying capacity')
}

export function _m__p_validateSavedCheckpointWeight(_self: InventoryOwnership, 
  ownership: unknown,
  capacity: number | null,
  universe: GoldOwnershipUniverse | undefined,
  equipment: InventoryOriginalNpcEquipmentRestoreContext | undefined,
  savedWeight: AuthorityAmmoRestoreWeightContext,
): void {
  if (!universe || !savedWeight || typeof savedWeight !== 'object' || npcPickupIsProxy(savedWeight))
    throw new Error('Saved Ammo weight requires its actual context and universe')
  const ownerField = npcPickupDescriptor(savedWeight, 'owner'),
    viewField = npcPickupDescriptor(savedWeight, 'view')
  if (!ownerField || !npcPickupHasOwn(ownerField, 'value') || !viewField || !npcPickupHasOwn(viewField, 'value'))
    throw new Error('Saved Ammo weight context must contain own DATA bindings')
  const context = equipmentFreeze({
      owner: ownerField.value as AuthorityAmmo,
      view: viewField.value as AuthorityAmmoRestoreWeightContext['view'],
    }),
    methods = actualAmmoPhysicalMethods()
  const close = () => {
    if (_self._p_ammoPhysicalOwner?.deref() !== context.owner)
      throw new Error('Saved Ammo weight owner differs from the actual Ownership binding')
    methods.identity(context.owner, _self)
    methods.assertWeight(context.owner, context.view, universe)
  }
  let selection: OwnershipRestoreWeightSelection | undefined,
    failed = false,
    fault: unknown
  try {
    if (capacity !== null) {
      if (!integer(capacity) || capacity < 1) throw new Error('Invalid saved carrying capacity')
      if (_self._p_ammoPhysicalOwner?.deref() !== context.owner)
        throw new Error('Saved Ammo weight owner differs from the actual Ownership binding')
      const physical = methods.weightOwnership(context.owner, context.view, universe)
      selection = readInventoryOwnershipRestoreWeightSelection(physical, _self, ownership, universe, equipment)
    }
    close()
    if (capacity !== null) {
      const weights: { weight: number }[] = []
      for (let i = 0; i < selection!.entries.length; i++)
        npcPickupDefine(weights, i, {
          value: { weight: _self.weightOf(selection!.entries[i]!.id, universe, undefined, context) },
          writable: true,
          configurable: true,
          enumerable: true,
        })
      const weight = _self.totalWeight(weights)
      if (weight > capacity) throw new Error('Saved actor inventory exceeds saved carrying capacity')
    }
  } catch (error) {
    failed = true
    fault = error
  }
  let closeFailed = false,
    closeFault: unknown
  try {
    selection?.close()
  } catch (error) {
    closeFailed = true
    closeFault = error
  }
  try {
    close()
  } catch (error) {
    if (closeFailed)
      closeFault = new AggregateError(
        [closeFault, error],
        'Saved Ammo weight selection and independent owner close failed',
        { cause: closeFault },
      )
    else {
      closeFailed = true
      closeFault = error
    }
  }
  if (failed) {
    if (closeFailed)
      throw new AggregateError(
        [fault, closeFault],
        'Saved Ammo weight validation and independent context close failed',
        { cause: fault },
      )
    throw fault
  }
  if (closeFailed) throw closeFault
}

export function _m__p_validateCheckpointEquipment(_self: InventoryOwnership, 
  ownership: unknown,
  sharedSectors?: AuthoritySectorPlacement,
  goldUniverse?: GoldOwnershipUniverse,
  inventoryChanged = false,
  equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>,
  sourceIntent = false,
): OwnershipTransaction {
  const recipe =
    _self._p_ammoPhysicalOwner && sharedSectors && goldUniverse
      ? captureOwnershipWeightInput(ownership, goldUniverse)
      : undefined
  let transferred = false
  try {
    const transaction = _self._p_validateCheckpointEquipmentBody(
      ownership,
      sharedSectors,
      goldUniverse,
      inventoryChanged,
      equipment,
      sourceIntent,
      recipe,
    )
    transferred = true
    return transaction
  } finally {
    if (recipe && !transferred) disposeOwnershipWeightInput(recipe)
  }
}

export function _m__p_validateCheckpointEquipmentBody(_self: InventoryOwnership, 
  ownership: unknown,
  sharedSectors?: AuthoritySectorPlacement,
  goldUniverse?: GoldOwnershipUniverse,
  inventoryChanged = false,
  equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>,
  sourceIntent = false,
  weightRecipe?: AuthorityRawPlanningData,
): OwnershipTransaction {
  const beforeEquipment = _self._p_equipmentCurrent,
    afterEquipment = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
  _self.validateCurrent()
  const originalBaseline = _self.baselineCheck()
  const proof =
    goldUniverse?.generated === undefined ? undefined : _self.generatedUniverses.get(goldUniverse.generated)
  if (goldUniverse?.generated !== undefined && !proof) throw new Error('Unreviewed generated ownership universe')
  const nativeProof =
    goldUniverse?.nativeItems === undefined ? undefined : _self.nativeItemUniverses.get(goldUniverse.nativeItems)
  if (goldUniverse?.nativeItems !== undefined && !nativeProof) throw new Error('Unreviewed native item universe')
  const nativeOwnerProof =
    goldUniverse?.nativeOwners === undefined ? undefined : _self.nativeOwnerUniverses.get(goldUniverse.nativeOwners)
  if (goldUniverse?.nativeOwners !== undefined && !nativeOwnerProof)
    throw new Error('Unreviewed native Container universe')
  proof?.check()
  const generatedGroups = proof?.groups ?? _self.generatedGroups,
    activeGenerated = proof?.active ?? _self.activeGenerated
  const currentContainers = new Map<string, NativeContainerRecord>()
  for (const [id, owner] of _self.owners) {
    const native = _self.nativeContainerRecords.get(owner.entity)
    if (native && native === owner) currentContainers.set(id, native)
  }
  const retainedContainers = nativeOwnerProof?.retained ?? _self.retainedContainers,
    activeContainers = nativeOwnerProof?.active ?? currentContainers
  const ownerRecords = goldUniverse?.owners ? new Map(goldUniverse.owners) : _self.owners
  const expectedOwners = new Map(_self.fixedOwners)
  const generatedItems = new Map<string, ItemRecord>()
  for (const id of activeGenerated) {
    const group = generatedGroups.get(id)
    if (!group) throw new Error('Unknown generated ownership owner')
    expectedOwners.set(id, group.owner)
    for (const [itemId, record] of group.items) generatedItems.set(itemId, record)
  }
  for (const [id, owner] of activeContainers) {
    if (expectedOwners.has(id) || retainedContainers.get(id) !== owner || !_self.nativeContainerRecordCurrent(owner))
      throw new Error('Invalid native Container owner universe')
    expectedOwners.set(id, owner)
  }
  if (
    ownerRecords.size !== expectedOwners.size ||
    [...expectedOwners].some(([id, owner]) => ownerRecords.get(id) !== owner)
  )
    throw new Error('Invalid ownership owner universe')
  // Currency attests additional recipients. Ownership independently preserves
  // the initially reviewed partition and validates each candidate owner.
  const nativeGoldOwners = new Set(_self.fixedNativeGoldOwners)
  const suppliedRecipients = goldUniverse?.originalGoldRecipients ?? _self.nativeGoldOwners
  if (!_self.originalGoldGrid && goldUniverse?.originalGoldRecipients !== undefined)
    throw new Error('Original Gold recipient partition is unavailable')
  for (const id of suppliedRecipients) {
    if (
      typeof id !== 'string' ||
      !ownerRecords.has(id) ||
      (!_self.fixedNativeGoldOwners.has(id) &&
        ownerRecords.get(id)!.entity.base.type !== 'Npc' &&
        activeContainers.get(id) !== ownerRecords.get(id))
    )
      throw new Error('Invalid original Gold recipient')
    nativeGoldOwners.add(id)
    if (nativeGoldOwners.size > ownerRecords.size) throw new Error('Invalid original Gold recipient partition')
  }
  if ([...nativeGoldOwners].some(id => !ownerRecords.has(id)))
    throw new Error('Fixed original Gold owner disappeared')
  const records = goldUniverse ? new Map(goldUniverse.records) : _self.items
  for (const [id, record] of generatedItems)
    if (records.get(id) !== record) throw new Error('Generated ownership item was omitted or replaced')
  // Retired owners receive no writes. A newer edit to their retained list
  // must nevertheless prevent a rollback from reactivating a stale ledger.
  const inactiveChecks: (() => void)[] = []
  for (const [id, group] of generatedGroups)
    if (!activeGenerated.has(id)) {
      const component = group.owner.component,
        entries = component.inventory,
        contents = JSON.stringify(entries)
      const fields = (['inventory', 'inventoryIndex', 'inventorySource'] as const).map(
        key => [key, Object.getOwnPropertyDescriptor(component, key), component[key]] as const,
      )
      inactiveChecks.push(() => {
        if (
          JSON.stringify(entries) !== contents ||
          fields.some(
            ([key, descriptor, value]) =>
              !sameDescriptor(Object.getOwnPropertyDescriptor(component, key), descriptor) ||
              component[key] !== value,
          )
        )
          throw new Error('Inactive generated ownership contents changed')
      })
    }
  let checkNativePresence = () => {}
  const candidateReady = () => {
    proof?.check()
    nativeProof?.check()
    nativeOwnerProof?.check()
    checkNativePresence()
    for (const record of retainedContainers.values())
      if (
        !_self.nativeContainerRecordCurrent(record) ||
        _self.bindingMap.entityManager.entities.get(record.entity.id) !== record.entity
      )
        throw new Error('Native Container candidate source changed')
    for (const check of inactiveChecks) check()
    if (proof && _self.bindingMap.entityManager.entities !== proof.registry)
      throw new Error('Generated ownership registry is not installed')
    for (const group of generatedGroups.values()) {
      group.identity()
      if (
        group.review() !== true ||
        _self.bindingMap.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
        [...group.items.values()].some(
          record => _self.bindingMap.entityManager.entities.get(record.entity.id) !== record.entity,
        )
      )
        throw new Error('Generated ownership candidate identity changed')
    }
  }
  const baseline = () => {
    originalBaseline()
    candidateReady()
  }
  for (const [id, record] of _self.fixedItems)
    if (records.get(id) !== record) throw new Error('Fixed ownership content was replaced')
  for (const [id, record] of records)
    if (!_self.fixedItems.has(id) && generatedItems.get(id) !== record) {
      const native =
        record.dynamicItem &&
        _self.nativeRecord(record) &&
        (nativeProof ? nativeProof.active.get(id) === record : _self.items.get(id) === record)
      if (!native && (!record.dynamicGold || record.entity.sourcePath !== id || !_self.goldReview?.(record.entity)))
        throw new Error('Invalid retained item universe')
    }
  if (nativeProof && [...nativeProof.active].some(([id, record]) => records.get(id) !== record))
    throw new Error('Native item partition was omitted or replaced')
  if (
    !exactKeys(ownership, [
      'owners',
      'items',
      'destroyed',
      ...(_self.nativeContainerProfile ? (['nativeOwners'] as const) : []),
    ]) ||
    !Array.isArray(ownership.owners) ||
    !Array.isArray(ownership.items) ||
    !Array.isArray(ownership.destroyed) ||
    ownership.owners.length !== ownerRecords.size ||
    ownership.items.length !== records.size
  )
    throw new Error('Invalid ownership set')
  const nativeOwnerStates = new Map<string, NativeContainerOwnerState>()
  if (_self.nativeContainerProfile) {
    if (!Array.isArray(ownership.nativeOwners) || ownership.nativeOwners.length !== activeContainers.size)
      throw new Error('Invalid native Container lifecycle set')
    for (const row of ownership.nativeOwners) {
      if (
        !exactKeys(row, ['id', 'destroyed']) ||
        typeof row.id !== 'string' ||
        typeof row.destroyed !== 'boolean' ||
        nativeOwnerStates.has(row.id) ||
        !activeContainers.has(row.id)
      )
        throw new Error('Invalid native Container lifecycle row')
      nativeOwnerStates.set(row.id, Object.freeze({ id: row.id, destroyed: row.destroyed }))
    }
  }
  const destroyed = new Map<string, DestroyedItemState>()
  for (const row of ownership.destroyed) {
    if (
      !exactKeys(row, ['id', 'location', ...(_self.multipleMaps ? (['mapId'] as const) : [])]) ||
      typeof row.id !== 'string' ||
      !records.has(row.id) ||
      !(records.get(row.id)!.mutableGold
        ? _self.goldReview?.(records.get(row.id)!.entity) && _self.destructionReview?.(records.get(row.id)!.entity)
        : _self.nativeRecord(records.get(row.id)!)
          ? _self.destructionReview?.(records.get(row.id)!.entity)
          : _self.canDestroy(row.id)) ||
      destroyed.has(row.id) ||
      !validPosition(row.location)
    )
      throw new Error('Invalid destroyed item')
    const map =
      _self.multipleMaps && typeof row.mapId === 'string'
        ? _self.bindingMap.authorityWorld?.maps.get(row.mapId)
        : records.get(row.id)!.initialMap
    if (!map || (_self.multipleMaps && typeof row.mapId !== 'string') || !map.getTile(...row.location)?.type)
      throw new Error('Invalid destroyed item placement')
    destroyed.set(row.id, {
      id: row.id,
      location: [...row.location],
      ...(_self.multipleMaps ? { mapId: row.mapId as string } : {}),
    })
  }
  const owners = new Map<string, InventoryEntry[]>(),
    items = new Map<string, string | null>(),
    assigned = new Map<string, string | null>()
  for (const owner of ownership.owners) {
    if (
      !exactKeys(owner, ['id', 'inventoryIndex', 'items']) ||
      typeof owner.id !== 'string' ||
      !ownerRecords.has(owner.id) ||
      owners.has(owner.id) ||
      !Array.isArray(owner.items) ||
      owner.items.length > MAX_ITEMS ||
      !Number.isSafeInteger(owner.inventoryIndex) ||
      owner.inventoryIndex !== owner.items.length
    )
      throw new Error('Invalid owner inventory')
    if (nativeOwnerStates.get(owner.id)?.destroyed && owner.items.length)
      throw new Error('Destroyed native Container has inventory')
    const slots = new Set<number>()
    for (const [index, entry] of owner.items.entries()) {
      if (
        !exactKeys(entry, ['id', 'slot']) ||
        typeof entry.id !== 'string' ||
        !records.has(entry.id) ||
        destroyed.has(entry.id) ||
        assigned.has(entry.id) ||
        !integer(entry.slot) ||
        entry.slot < 0 ||
        slots.has(entry.slot) ||
        (nativeGoldOwners.has(owner.id) && entry.slot !== index)
      )
        throw new Error('Invalid inventory entry')
      const original = records.get(entry.id)!
      if (original.mutableGold) {
        if (!_self.goldReview?.(original.entity)) throw new Error('Gold profile changed')
        // Full native insertion/redrop can move the ORIGINAL physical pile,
        // without a debit/new-Gold replacement. The separately attested
        // original-grid recipient partition owns its dense list and cells.
        // Legacy owned currency keeps its fixed initial owner and slot.
        if (
          !original.dynamicGold &&
          !(_self.originalGoldGrid && nativeGoldOwners.has(owner.id)) &&
          (owner.id !== original.initialOwner || entry.slot !== original.initialSlot)
        )
          throw new Error('Initial Gold ownership changed')
      } else if (_self.nativeRecord(original)) {
        if (entry.slot !== index) throw new Error('Native item inventory list is not dense')
      } else if (_self._p_sourceEquipmentRecord(original)) {
        if (owner.id !== original.initialOwner || entry.slot !== index)
          throw new Error('Source equipment requires its original holder and dense native list')
      } else if (!original.movable) {
        if (
          owner.id !== original.initialOwner ||
          (!nativeGoldOwners.has(owner.id) && entry.slot !== original.initialSlot)
        )
          throw new Error('Immovable item changed')
      } else {
        const source = ownerRecords.get(original.initialOwner!)?.entity
        const destination = ownerRecords.get(owner.id)!
        if (
          (original.initialOwner !== null && source !== _self.actor && !_self.canTakeFrom(source!)) ||
          (owner.id !== _self.actor.sourcePath &&
            (!destination.usableContainer || !_self.canTakeFrom(destination.entity))) ||
          !_self.liveTransferSupported(original)
        ) {
          throw new Error('Unsupported ownership transfer')
        }
      }
      assigned.set(entry.id, owner.id)
      slots.add(entry.slot)
    }
    // First NAME selection uses the ordered immediate inventory, not the
    // presentation's slot sort. Removal may compact that list but cannot
    // reverse surviving immovable source entries (notably NPC inventories).
    if (
      !sourceIntent &&
      owner.items.some((entry: InventoryEntry) => {
        const record = records.get(entry.id)!
        return !_self.nativeRecord(record) && !!_self._p_sourceEquipmentRecord(record)
      })
    ) {
      const current = _self.nativeOwnerSourceProjection(ownerRecords.get(owner.id)!.entity)
      if (!current || JSON.stringify(owner.items) !== JSON.stringify(current.inventory))
        throw new Error('Source equipment saved list requires the genuine restore owner')
    }
    const expectedOrder = ownerRecords
      .get(owner.id)!
      .entries.filter(
        entry =>
          !records.get(entry.id)!.movable &&
          !records.get(entry.id)!.mutableGold &&
          !_self.nativeRecord(records.get(entry.id)!) &&
          !_self._p_sourceEquipmentRecord(records.get(entry.id)!) &&
          !destroyed.has(entry.id),
      )
      .map(entry => entry.id)
    const candidateOrder = (owner.items as InventoryEntry[])
      .filter(
        entry =>
          !records.get(entry.id)!.movable &&
          !records.get(entry.id)!.mutableGold &&
          !_self.nativeRecord(records.get(entry.id)!) &&
          !_self._p_sourceEquipmentRecord(records.get(entry.id)!),
      )
      .map(entry => entry.id)
    if (
      expectedOrder.length !== candidateOrder.length ||
      expectedOrder.some((id, index) => id !== candidateOrder[index])
    )
      throw new Error('Immovable inventory order changed')
    owners.set(owner.id, copyEntries(owner.items as InventoryEntry[]))
  }
  {
    // Put can leave holes in any inventory. A moved item may occupy any of
    // the first N free slots around immutable entries: earlier slots could
    // have held the other N-1 admitted competitors before they left. Native
    // items share this list despite not granting the legacy movable flag.
    // Count exact reviewed candidate records, never saved rows or item types;
    // Initial Gold competes only in its original owner: exhaustion can free
    // its slot, so even a fixed initial slot is not a permanent reservation.
    // An untouched converted entry may retain its original sparse slot.
    const nativeItems = new Set([...records.values()].filter(record => _self.nativeRecord(record)))
    const goldItems = [...records.values()].filter(
      record => record.mutableGold && _self.goldReview?.(record.entity) === true,
    )
    const nativeCompetitors = [...nativeItems].filter(record => !record.movable).length
    for (const [id, entries] of owners) {
      const fixed = new Set(
        ownerRecords
          .get(id)!
          .entries.filter(entry => {
            const record = records.get(entry.id)!
            return !record.movable && !record.mutableGold && !nativeItems.has(record)
          })
          .map(entry => entry.slot),
      )
      const competitors =
        _self.movableCount +
        nativeCompetitors +
        goldItems.filter(record => !record.movable && (record.dynamicGold || record.initialOwner === id)).length
      const allocated = new Set<number>()
      let slot = 0
      for (let index = 0; index < Math.min(competitors, MAX_ITEMS - fixed.size); index++) {
        while (fixed.has(slot)) slot++
        allocated.add(slot++)
      }
      for (const entry of entries) {
        const original = records.get(entry.id)!
        if (
          original.movable &&
          !(original.initialOwner === id && original.initialSlot === entry.slot) &&
          !allocated.has(entry.slot)
        ) {
          throw new Error('Transferred sparse slot is unreachable')
        }
      }
    }
  }
  const groundTiles = new Map<string, string>(),
    placements: Placement[] = [],
    nativeLocations = new Map<string, number>(),
    identified = new Map<string, boolean>(),
    itemLocations = new Map<string, number>(),
    nativePoses = new Map<string, NativeItemPose>()
  const nativeParents = new Map<string, string | null>()
  for (const item of ownership.items) {
    const nativeGold = typeof item?.id === 'string' && _self.originalGoldGrid && records.get(item.id)?.mutableGold
    const nativeItem = typeof item?.id === 'string' && records.has(item.id) && _self.hasItemPose(records.get(item.id)!)
    const identification = typeof item?.id === 'string' ? records.get(item.id)?.identification : undefined
    const originalItemGrid = typeof item?.id === 'string' ? records.get(item.id)?.originalItemGrid : undefined
    if (
      !exactKeys(item, [
        'id',
        'parent',
        'groundLocation',
        ...(_self.multipleMaps ? (['groundMapId'] as const) : []),
        ...(nativeGold || originalItemGrid !== undefined ? (['inventoryLocation'] as const) : []),
        ...(identification ? (['identified'] as const) : []),
        ...(nativeItem ? (['nativePose'] as const) : []),
      ]) ||
      typeof item.id !== 'string' ||
      !records.has(item.id) ||
      items.has(item.id)
    ) {
      throw new Error('Invalid reciprocal parent')
    }
    const record = records.get(item.id)!
    if (identification) {
      if (typeof item.identified !== 'boolean' || identification !== _self.identificationProfiles.get(record.entity))
        throw new Error('Invalid saved item identification')
      originalItemIdentificationFlags(identification, item.identified)
      identified.set(item.id, item.identified)
    }
    const groundMap = _self.multipleMaps
      ? typeof item.groundMapId === 'string'
        ? _self.bindingMap.authorityWorld!.maps.get(item.groundMapId)
        : undefined
      : record.initialMap
    const tombstone = destroyed.get(item.id),
      native = _self.nativeGroundRecord(record),
      poseBacked = _self.hasItemPose(record),
      nativeGround = native && !tombstone && item.parent === null
    let poseMap: AuthorityMap | undefined
    if (poseBacked) {
      const pose = item.nativePose
      if (
        !exactKeys(pose, ['mapId', 'location', 'offset']) ||
        !(typeof pose.mapId === 'string' || (pose.mapId === null && !_self.multipleMaps)) ||
        !Array.isArray(pose.offset) ||
        pose.offset.length !== 2 ||
        !pose.offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)
      )
        throw new Error('Invalid saved native item pose')
      poseMap =
        pose.mapId === null
          ? record.initialMap
          : authorityMaps(_self.bindingMap).find(map => authorityMapId(map) === pose.mapId)
      if (!poseMap || !_self.nativeGroundPositionValid(pose.location, poseMap))
        throw new Error('Invalid native item pose geometry')
      // Unheld43CCA0 marks Destroyed without415C0, preserving offsets. A
      // held destruction's preceding drop has already stored offset0.
      if (
        (tombstone &&
          (!same(pose.location, tombstone.location) || (_self.multipleMaps && pose.mapId !== tombstone.mapId))) ||
        (!tombstone &&
          item.parent === null &&
          (!same(pose.location, item.groundLocation as Position) || poseMap !== groundMap)) ||
        (nativeGround && item.inventoryLocation === -1 && pose.offset.some(value => value !== 0))
      )
        throw new Error('Native lifecycle pose differs from ownership')
      if (
        !native &&
        !record.movable &&
        !tombstone &&
        (poseMap !== record.initialMap ||
          !same(pose.location, record.initialLocation!) ||
          pose.offset[0] !== (record.initialOffset?.x ?? 0) ||
          pose.offset[1] !== (record.initialOffset?.y ?? 0))
      )
        throw new Error('Fixed item pose changed')
      nativePoses.set(item.id, {
        mapId: pose.mapId,
        location: [...pose.location],
        offset: [...pose.offset] as Position,
      })
      if (native) nativeParents.set(item.id, item.parent as string | null)
    }
    if (originalItemGrid !== undefined) {
      if (record.type === 'Gold' || originalItemGrid !== _self.originalItemGridProfiles.get(record.entity)?.location)
        throw new Error('Invalid saved original item grid source')
      const owner =
        typeof item.parent === 'string'
          ? ownerRecords.get(item.parent)
          : record.initialOwner
            ? ownerRecords.get(record.initialOwner)
            : undefined
      if (nativeGround) {
        if (item.inventoryLocation !== -1 && item.inventoryLocation !== originalItemGrid)
          throw new Error('Invalid native ground item grid')
      } else {
        if (
          !sourceIntent &&
          !_self.nativeRecord(record) &&
          _self._p_sourceEquipmentRecord(record) &&
          item.inventoryLocation !== _self.originalItemLocations.get(item.id)
        )
          throw new Error('Source equipment saved slot requires the genuine restore owner')
        _self._p_checkEquipmentLocation(
          record,
          item.inventoryLocation,
          owner?.entity,
          !!tombstone,
          equipment,
          afterEquipment,
        )
      }
      itemLocations.set(item.id, item.inventoryLocation)
    }
    if (nativeGold) {
      const limit =
        typeof item.parent === 'string' && ownerRecords.get(item.parent)?.entity.base.type === 'Container' ? 960 : 120
      if (
        !integer(item.inventoryLocation) ||
        (tombstone
          ? item.inventoryLocation !== -1
          : nativeGround
            ? item.inventoryLocation !== -1 && item.inventoryLocation !== record.invLocation
            : item.inventoryLocation < 0 || item.inventoryLocation >= limit)
      )
        throw new Error('Invalid saved Gold grid location')
      // The same retained original pile can occupy a new cell after native
      // insertion. Only the independently attested recipient/grid partition
      // admits that change; complete occupancy validation still runs below.
      if (
        !tombstone &&
        !nativeGround &&
        !record.dynamicGold &&
        (typeof item.parent !== 'string' || !nativeGoldOwners.has(item.parent)) &&
        item.inventoryLocation !== record.invLocation
      )
        throw new Error('Initial Gold grid location changed')
      nativeLocations.set(item.id, item.inventoryLocation)
    }
    if (tombstone) {
      if (
        item.parent !== null ||
        item.groundLocation !== null ||
        (_self.multipleMaps && item.groundMapId !== null) ||
        assigned.has(item.id)
      )
        throw new Error('Destroyed item has live ownership')
      assigned.set(item.id, null)
    } else if (item.parent === null) {
      const tileKey = `${authorityMapId(groundMap ?? record.initialMap) ?? ''}:${validPosition(item.groundLocation) ? item.groundLocation.join(',') : ''}`
      if (
        !record.groundCapable ||
        !groundMap ||
        assigned.has(item.id) ||
        (native
          ? !_self.nativeGroundPositionValid(item.groundLocation, groundMap)
          : !_self.groundPositionValid(item.groundLocation, item.id, groundMap, false) ||
            (!record.movable &&
              !(
                record.initialOwner === null &&
                groundMap === record.initialMap &&
                same(item.groundLocation, record.initialLocation!)
              )) ||
            (groundTiles.has(tileKey) && !_self.ownedGroundOrder?.canShare(item.id, groundTiles.get(tileKey)!)))
      )
        throw new Error('Invalid ground placement')
      assigned.set(item.id, null)
      if (!native) groundTiles.set(tileKey, item.id)
    } else if (
      typeof item.parent !== 'string' ||
      !ownerRecords.has(item.parent) ||
      assigned.get(item.id) !== item.parent ||
      item.groundLocation !== null ||
      (_self.multipleMaps && item.groundMapId !== null)
    ) {
      throw new Error('Invalid reciprocal parent')
    }
    items.set(item.id, item.parent as string | null)
    if (tombstone) {
      const map = _self.multipleMaps ? _self.bindingMap.authorityWorld!.maps.get(tombstone.mapId!)! : record.initialMap
      placements.push([record, tombstone.location, false, map])
    } else if (record.groundCapable || _self.destroyed.has(item.id) || record.dynamicGold) {
      if (!record.initialLocation && item.parent !== null) throw new Error('Item initial placement is unavailable')
      placements.push([
        record,
        poseBacked
          ? nativePoses.get(item.id)!.location
          : item.parent === null
            ? (item.groundLocation as Position)
            : record.initialLocation!,
        item.parent === null,
        poseBacked ? poseMap! : item.parent === null ? groundMap! : record.initialMap,
      ])
    }
  }
  if (assigned.size !== records.size) throw new Error('An item disappeared')
  _self.validateOriginalGrid?.(ownership as unknown as OwnershipSnapshot, records, ownerRecords)
  if (_self.validateOriginalItemGrid)
    _self.checkOriginalItemGrid(
      _self.validateOriginalItemGrid,
      ownership as unknown as OwnershipSnapshot,
      records,
      ownerRecords,
    )
  const retiredNative: ItemRecord[] = []
  for (const [id, record] of _self.items)
    if (!records.has(id)) {
      if (record.generatedOwner) {
        if (
          activeGenerated.has(record.generatedOwner) ||
          generatedGroups.get(record.generatedOwner)?.items.get(id) !== record
        )
          throw new Error('Generated ownership retirement changed')
        continue
      }
      if (
        !(
          record.dynamicGold ||
          (record.dynamicItem && _self.nativeRecord(record) && nativeProof?.retained.get(id) === record)
        ) ||
        goldUniverse?.retained.get(id) !== record
      )
        throw new Error('Only retained born items can become inactive')
      if (record.dynamicItem) {
        retiredNative.push(record)
        placements.push([record, [...record.initialLocation!], false, record.initialMap, false])
      } else placements.push([record, position(record.entity), false, record.entity.map, false])
    }
  // A fresh inactive retained graph still owns real registered allocations.
  // Its managed Ammo shares this participant's bucket recipe with the seed,
  // but never enters the active inventory/pose/quantity/cache partitions.
  if (proof)
    for (const record of proof.newAmmoInputs.keys())
      if (!activeGenerated.has(record.generatedOwner!)) {
        const entity = record.entity
        if (
          records.has(entity.sourcePath) ||
          proof.groups.get(record.generatedOwner!)?.items.get(entity.sourcePath) !== record ||
          !_self._p_ammoPhysicalRecord(record) ||
          entity.map !== record.initialMap ||
          !same(position(entity), record.initialLocation!) ||
          entity.item.parent !== record.initialOwner ||
          entity.item.invLocation !== record.invLocation ||
          !same(
            [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0],
            [record.initialOffset?.x ?? 0, record.initialOffset?.y ?? 0],
          ) ||
          JSON.stringify([...entity.base.flags]) !== JSON.stringify(record.initialBaseFlags)
        )
          throw new Error('Inactive generated Ammo differs from its actual construction')
        placements.push([record, [...record.initialLocation!], false, record.initialMap])
      }
  const values: OwnWrite[] = []
  for (const record of retiredNative)
    values.push(
      [
        record.entity.base,
        'flags',
        copyFlags(record.initialBaseFlags!.filter(flag => !['Inventory', 'Destroyed'].includes(flag))),
      ],
      [record.entity.base, 'offset', record.initialOffset ? { ...record.initialOffset } : undefined],
    )
  values.push([_self, 'nativeItemPoses', nativePoses])
  values.push([_self, 'nativeItemParents', nativeParents])
  values.push([_self, 'identifiedItems', identified])
  values.push([_self, 'originalItemLocations', itemLocations])
  // The ownership participant is the only physical flag writer. Active
  // records restore their saved bit; retained future items reset to source.
  const flagRecords = new Map<ItemEntity, ItemRecord>()
  for (const record of [..._self.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])])
    if (record.identification) flagRecords.set(record.entity, record)
  for (const group of generatedGroups.values())
    for (const record of group.items.values()) if (record.identification) flagRecords.set(record.entity, record)
  let identificationChanged = false
  for (const [entity, record] of flagRecords) {
    if (
      record.identification !== _self.identificationProfiles.get(entity) ||
      entity.item.flags !== _self.identificationFlagObjects.get(entity)
    )
      throw new Error('Retained identification source changed')
    const state =
      records.get(entity.sourcePath) === record
        ? identified.get(entity.sourcePath)!
        : record.identification!.initiallyIdentified
    if (state !== (_self.identifiedItems.get(entity.sourcePath) ?? record.identification!.initiallyIdentified))
      identificationChanged = true
    values.push([entity.item.flags, '_set', new Set(originalItemIdentificationFlags(record.identification!, state))])
  }
  const gridRecords = new Map<ItemEntity, ItemRecord>()
  for (const record of [..._self.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])])
    if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
  for (const group of generatedGroups.values())
    for (const record of group.items.values())
      if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
  let itemGridChanged = false
  for (const [entity, record] of gridRecords) {
    if (
      record.originalItemGrid !== _self.originalItemGridProfiles.get(entity)?.location ||
      !_self.originalItemGridIdentityMatches(entity)
    )
      throw new Error('Retained original item grid source changed')
    const next =
      records.get(entity.sourcePath) === record ? itemLocations.get(entity.sourcePath)! : record.originalItemGrid!
    const before = _self.destroyed.has(entity.sourcePath)
      ? -1
      : (_self.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid!)
    if (next !== before) itemGridChanged = true
    if (records.get(entity.sourcePath) !== record) values.push([entity.item, 'invLocation', next])
  }
  if (_self.originalGoldGrid)
    values.push([_self, 'nativeGoldLocations', nativeLocations], [_self, 'nativeGoldOwners', nativeGoldOwners])
  if (goldUniverse) values.push([_self, 'items', records])
  if (goldUniverse?.owners) values.push([_self, 'owners', ownerRecords])
  if (proof) values.push([_self, 'generatedGroups', generatedGroups], [_self, 'activeGenerated', activeGenerated])
  const retiredOwners: (readonly [string, readonly InventoryEntry[]])[] = []
  if (_self.nativeContainerProfile) {
    values.push(
      [_self, 'retainedContainers', new Map(retainedContainers)],
      [_self, 'nativeOwnerStates', nativeOwnerStates],
    )
    for (const [id, record] of retainedContainers) {
      const active = activeContainers.has(id),
        state = nativeOwnerStates.get(id)
      if (active || _self.nativeOwnerStates.has(id) || !_self.retainedContainers.has(id)) {
        const flags = record.initialBaseFlags.filter(flag => flag !== 'Destroyed')
        if (state?.destroyed) flags.push('Destroyed')
        values.push([record.entity.base, 'flags', copyFlags(flags)])
      }
      // Fixed items can return to PC/stock during rewind. A retained future
      // pile must stop listing them physically, even though its exact source
      // allocation remains registered for deterministic reactivation.
      if (!active && (_self.nativeOwnerStates.has(id) || !_self.retainedContainers.has(id))) {
        const empty: InventoryEntry[] = []
        values.push([record.component, 'inventory', empty], [record.component, 'inventoryIndex', 0])
        retiredOwners.push([id, empty])
      }
    }
  }
  for (const [id, entries] of owners) {
    const component = ownerRecords.get(id)!.component
    values.push([component, 'inventory', entries], [component, 'inventoryIndex', entries.length])
  }
  values.push(_self.ownerProjectionWrite([...owners, ...retiredOwners]))
  for (const [id, parent] of items) {
    const record = records.get(id)!,
      entity = record.entity
    values.push([entity.item, 'parent', parent])
    if (_self.nativeGroundRecord(record) && !destroyed.has(id) && !_self.destroyed.has(id)) {
      const flags = record.initialBaseFlags!.filter(
        flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'),
      )
      if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
      const pose = nativePoses.get(id)!
      values.push(
        [entity.base, 'flags', copyFlags(flags)],
        [entity.base, 'offset', { x: pose.offset[0], y: pose.offset[1] }],
      )
    }
    if (
      _self.hasItemPose(record) &&
      !_self.nativeGroundRecord(record) &&
      !destroyed.has(id) &&
      !_self.destroyed.has(id)
    ) {
      const pose = nativePoses.get(id)!
      values.push([entity.base, 'offset', { x: pose.offset[0], y: pose.offset[1] }])
    }
    if (record.mutableGold && !destroyed.has(id) && !_self.destroyed.has(id)) {
      const flags = record.initialBaseFlags!.filter(flag => flag !== 'Destroyed')
      if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
      if (!_self.nativeGroundRecord(record)) values.push([entity.base, 'flags', copyFlags(flags)])
      values.push([entity.item, 'invLocation', _self.originalGoldGrid ? nativeLocations.get(id)! : record.invLocation])
    }
    if (destroyed.has(id) || _self.destroyed.has(id)) {
      const flags = record.initialBaseFlags!.filter(flag => flag !== 'Inventory')
      if (destroyed.has(id) && !flags.includes('Destroyed')) flags.push('Destroyed')
      const restoredFlags = _self.nativeGroundRecord(record)
        ? record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'))
        : record.initialBaseFlags!
      if (_self.nativeGroundRecord(record) && parent !== null && !restoredFlags.includes('Inventory'))
        restoredFlags.push('Inventory')
      values.push(
        [
          entity.item,
          'invLocation',
          destroyed.has(id)
            ? -1
            : record.originalItemGrid !== undefined
              ? itemLocations.get(id)!
              : _self.originalGoldGrid && record.mutableGold
                ? nativeLocations.get(id)!
                : record.invLocation,
        ],
        [entity.base, 'flags', copyFlags(destroyed.has(id) ? flags : restoredFlags)],
        [
          entity.base,
          'offset',
          _self.hasItemPose(record)
            ? { x: nativePoses.get(id)!.offset[0], y: nativePoses.get(id)!.offset[1] }
            : destroyed.has(id)
              ? { x: 0, y: 0 }
              : record.initialOffset
                ? { ...record.initialOffset }
                : undefined,
        ],
      )
    } else if (record.originalItemGrid !== undefined)
      values.push([entity.item, 'invLocation', itemLocations.get(id)!])
  }
  // Births owns the other seven graph placements. Newly allocated managed
  // Ammo is handed to this participant so a fresh saved pose can differ from
  // construction. The defining producer must attest its exact omission from
  // the SAME registration/universe/shared sector recipe before absence is legal.
  const generatedAmmo = new Set<ItemRecord>()
  if (proof && sharedSectors)
    for (const [record] of placements) {
      const input = proof.newAmmoInputs.get(record)
      if (
        input &&
        _self._p_ammoPhysicalRecord(record) &&
        readAmmoGeneratedPlacement(input, _self, goldUniverse!.generated!, sharedSectors, record.entity)
      )
        generatedAmmo.add(record)
    }
  if (generatedAmmo.size) _self._p_preparePlacements(placements, values, generatedAmmo)
  else _self.preparePlacements(placements, values)
  const sectors = sharedSectors ?? new AuthoritySectorPlacement()
  _self.stagePlacementSectors(placements, sectors, generatedAmmo)
  if (_self.nativeContainerProfile)
    checkNativePresence = _self.prepareNativeOwnerPresence(retainedContainers, activeContainers, values, sectors)
  const changed =
    JSON.stringify([...destroyed.values()].sort((a, b) => a.id.localeCompare(b.id))) !==
    JSON.stringify([..._self.destroyed.values()].sort((a, b) => a.id.localeCompare(b.id)))
  values.push(
    [_self, 'destroyed', destroyed],
    [
      _self,
      'lifecycleRevision',
      _self.lifecycleRevision + (changed || inventoryChanged || identificationChanged || itemGridChanged ? 1 : 0),
    ],
  )
  const own = _self._p_versionedTransaction(
    _self._p_npcPickupItemsTransaction(
      prepareExactWrites(values, baseline, () => {
        candidateReady()
        _self.validateCurrent()
      }),
      records,
    ),
  )
  const transaction = _self._p_equipmentTransaction(
      sharedSectors ? own : withItemSectors(own, sectors.prepare()),
      beforeEquipment,
      afterEquipment,
    ),
    manager = _self.bindingMap.entityManager
  // Legacy unit adapters have no genuine Manager allocation capability.
  // They retain their existing transaction API and cannot mint this proof.
  if (!(manager instanceof Manager)) {
    if (weightRecipe) disposeOwnershipWeightInput(weightRecipe)
    return transaction
  }
  const terrainEntities = new Set<AuthorityEntity>([...manager.entities.values()] as unknown as AuthorityEntity[])
  for (const record of [...records.values(), ...(goldUniverse?.retained.values() ?? [])])
    terrainEntities.add(record.entity)
  for (const record of retainedContainers.values()) terrainEntities.add(record.entity)
  for (const group of generatedGroups.values()) {
    terrainEntities.add(group.owner.entity)
    for (const record of group.items.values()) terrainEntities.add(record.entity)
  }
  let weightScope: OwnershipRestoreWeightScope | undefined
  if (weightRecipe && goldUniverse) {
    const actorBinding = equipmentApply(equipmentWeakGet, ownershipBindings, [_self]) as
        | { map: AuthorityMap; actor: ActorEntity }
        | undefined,
      actor = actorBinding?.actor,
      selected = actor && owners.get(actor.sourcePath),
      component = actor && componentOf(actor)
    if (!selected || !component) throw new Error('Validated checkpoint has no selected PC inventory')
    assertOwnershipWeightInput(weightRecipe)
    const selectedRows = damageWearRawArray(weightRecipe, selected),
      savedOwners = damageWearRawArray(weightRecipe, damageWearRawOwn(weightRecipe, ownership, 'owners')),
      entries: Readonly<InventoryEntry>[] = []
    let savedEntries: readonly unknown[] | undefined
    for (let i = 0; i < savedOwners.length; i++)
      if (damageWearRawOwn(weightRecipe, savedOwners[i], 'id') === actor!.sourcePath)
        savedEntries = damageWearRawArray(weightRecipe, damageWearRawOwn(weightRecipe, savedOwners[i], 'items'))
    if (!savedEntries || savedEntries.length !== selectedRows.length)
      throw new Error('Checkpoint weight parsed PC selection differs from its saved image')
    for (let i = 0; i < selectedRows.length; i++) {
      const id = damageWearRawOwn(weightRecipe, selectedRows[i], 'id'),
        slot = damageWearRawOwn(weightRecipe, selectedRows[i], 'slot')
      if (
        typeof id !== 'string' ||
        !integer(slot) ||
        slot < 0 ||
        id !== damageWearRawOwn(weightRecipe, savedEntries[i], 'id') ||
        slot !== damageWearRawOwn(weightRecipe, savedEntries[i], 'slot')
      )
        throw new Error('Checkpoint weight parsed PC entry differs from its saved image')
      npcPickupDefine(entries, i, {
        value: equipmentFreeze({ id, slot }),
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }
    equipmentFreeze(entries)
    assertOwnershipWeightInput(weightRecipe)
    weightScope = {
      active: true,
      equipment: undefined,
      owner: new npcPickupWeakRef(_self),
      input: new npcPickupWeakRef(ownership as object),
      universe: new npcPickupWeakRef(goldUniverse),
      actor: new npcPickupWeakRef(actor!),
      actorId: actor!.sourcePath,
      component: new npcPickupWeakRef(component),
      recipe: weightRecipe,
      entries,
      sourceClose: () => {
        originalBaseline()
        proof?.check()
        nativeProof?.checkPrepared()
        nativeOwnerProof?.checkPrepared()
        for (const check of inactiveChecks) check()
      },
    }
  }
  return withOwnershipTerrainFlags(transaction, manager, [...terrainEntities], values, _self, weightScope)
}

export function _m_clear(_self: InventoryOwnership) {
  _self._p_npcPickupNativeBinding = undefined
  _self._p_equipmentCurrent = new equipmentMap()
  _self._p_equipmentDrafts = new equipmentWeakMap()
  _self._p_equipmentRemovals = new equipmentWeakMap()
  _self._p_sourceEquipment = new equipmentWeakMap()
  _self._p_sourceEquipmentOwners = new equipmentMap()
  _self._p_equipmentSelectionProviders = new equipmentWeakMap()
  _self._p_equipmentSelectionNested = new equipmentWeakMap()
  _self._p_equipmentGeneratedInputs = new equipmentWeakMap()
  _self._p_sourceNativeDensity = new equipmentWeakMap()
  ownershipBindings.delete(_self)
  _self.owners.clear()
  _self.items.clear()
  _self.destroyed.clear()
  _self.destroyable.clear()
  _self.destructionReview = undefined
  _self.destructionProfileBound = false
  _self.nativeGoldLocations.clear()
  _self.nativeGoldOwners.clear()
  _self.fixedNativeGoldOwners.clear()
  _self.originalGoldGrid = false
  _self.validateOriginalGrid = undefined
  _self.carriedArmor.clear()
  _self.generatedGroups.clear()
  _self.activeGenerated.clear()
  _self.identifiedItems.clear()
  _self.identificationReview = undefined
  _self.originalItemLocations.clear()
  _self.originalItemGridReview = undefined
  _self.validateOriginalItemGrid = undefined
  _self._p_ammoPhysicalOwner = null
  _self.ammoReview = undefined
  _self.ammoQuantity = undefined
  _self.ammoRemoved = undefined
  _self.ammoWeight = undefined
  _self.nativeItemReview = undefined
  _self.nativeItemWeight = undefined
  _self.goldQuantity = undefined
  _self.nativeItemPoses.clear()
  _self.nativeItemParents.clear()
  _self.ownerInventoryProjections.clear()
  _self.nativeContainerProfile = undefined
  _self.retainedContainers.clear()
  _self.nativeOwnerStates.clear()
  _self._p_mutationVersion++
}
