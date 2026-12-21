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

let sourceEquipmentRestore:
    | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentOwnershipRestore
    | undefined,
  sourceEquipmentRestoreTransaction:
    | typeof import('../AuthorityOriginalNpcEquipment').assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction
    | undefined
import {
  MAX_ITEMS,
  componentOf,
  copyEntries,
  entitiesOf,
  equipmentApply,
  equipmentEnrollment,
  equipmentFreeze,
  equipmentGeneratedInputCurrent,
  equipmentLocation,
  equipmentMap,
  equipmentMapEach,
  equipmentMapGet,
  equipmentMapSet,
  equipmentWeakGet,
  equipmentWeakMap,
  equipmentWeakSet,
  fixedItemIdentity,
  generatedSourceAssert,
  generatedSourceCapture,
  generatedSourceDispose,
  generatedSourceWeakDelete,
  npcPickupDefine,
  npcPickupDeref,
  npcPickupDescriptor,
  npcPickupHasOwn,
  ownershipCensusDefineProperty,
  readAmmoGeneratedConstruction,
  readCarryingRoster,
  retainedSourceValue,
  sameDescriptor,
  validateOwnership,
  weightIdentity,
  type AmmoGeneratedConstruction,
  type InventoryOriginalNpcEquipmentExpected,
  type NativeEquipmentProjection,
  type OwnershipValidationCensus,
  type SourceEquipmentBinding,
  type SourceNativeDensity,
} from './support-1'
import {
  ownershipRestoreWeightSelections,
  type GeneratedItemSourceAllocation,
  type GeneratedOwnerRecord,
  type GeneratedOwnershipGroup,
  type GeneratedOwnershipUniverse,
  type GoldOwnershipUniverse,
  type InventoryNpcPickupSupplierReview,
  type ItemRecord,
  type NativeContainerRecord,
  type NativeOwnerSourceProjection,
  type NativeOwnerUniverseProof,
  type OwnerRecord,
  type OwnershipCandidate,
  type OwnershipRestoreWeightScope,
  type OwnershipSnapshot,
  type OwnershipTransaction,
  type ReviewedCarriedArmor,
  type ReviewedUnlistedInventoryItem,
} from './support-2'
import {
  inventorySelectionCallbackNames,
} from '../InventoryOwnership'

export function _m__p_versionedTransaction(_self: InventoryOwnership, transaction: OwnershipTransaction): OwnershipTransaction {
  return {
    preflight: after => transaction.preflight(after),
    apply: () => {
      try {
        transaction.apply()
      } finally {
        _self._p_mutationVersion++
      }
    },
    rollback: () => {
      try {
        transaction.rollback()
      } finally {
        _self._p_mutationVersion++
      }
    },
  }
}

export function _m_bindIdentificationProfile(_self: InventoryOwnership, review: (entity: ItemEntity) => readonly string[] | null): void {
  if (
    _self.identificationReview ||
    _self.generatedGroups.size ||
    [..._self.items.values()].some(item => item.dynamicGold) ||
    typeof review !== 'function'
  )
    throw new Error('Identification source profile must bind once before dynamic births')
  _self.validateCurrent()
  const profiles = new Map<ItemRecord, OriginalItemIdentificationProfile>()
  for (const record of _self.items.values()) {
    const source = _self.readIdentificationSource(review, record.entity)
    if (source === null) continue
    if (_self.carriedArmor.has(record.entity.sourcePath))
      throw new Error('Reviewed carried Armor does not support mutable identification')
    const profile = captureOriginalItemIdentification(source)
    if (!(record.entity.item.flags instanceof Flags))
      throw new Error('Identification requires the engine Flags component')
    validateOriginalItemIdentification(profile, record.entity.item.flags, profile.initiallyIdentified)
    profiles.set(record, profile)
  }
  _self.identificationReview = review
  for (const [record, profile] of profiles) {
    record.identification = profile
    _self.captureIdentification(record.entity, profile)
  }
  _self._p_mutationVersion++
}

export function _m_identificationIdentityMatches(_self: InventoryOwnership, entity: ItemEntity): boolean {
  const source = _self.identificationIdentities.get(entity)
  return (
    !!source &&
    entity.id === source.id &&
    entity.sourcePath === source.sourcePath &&
    entity.base === source.base &&
    entity.item === source.item &&
    entity.base.prototype === source.prototype &&
    entity.item.flags === _self.identificationFlagObjects.get(entity)
  )
}

export function _m_captureIdentification(_self: InventoryOwnership, entity: ItemEntity, profile: OriginalItemIdentificationProfile): void {
  if (!(entity.item.flags instanceof Flags)) throw new Error('Identification requires the engine Flags component')
  _self.identificationProfiles.set(entity, profile)
  _self.identificationFlagObjects.set(entity, entity.item.flags)
  _self.identificationIdentities.set(entity, {
    id: entity.id,
    sourcePath: entity.sourcePath,
    base: entity.base,
    item: entity.item,
    prototype: entity.base.prototype,
    map: entity.map,
  })
}

export function _m_enrollIdentification(_self: InventoryOwnership, entity: ItemEntity): OriginalItemIdentificationProfile | undefined {
  if (equipmentApply(equipmentWeakGet, _self._p_generatedItemSourceAllocations, [entity]))
    _self._p_prepareGeneratedItemSourceEnrollment(entity)
  const existing = _self.identificationProfiles.get(entity)
  if (existing) {
    if (_self.identificationIdentityMatches(entity)) return existing
    const before = _self.identificationIdentities.get(entity)!
    if (
      before.map.entityManager.entities.get(before.id) === entity ||
      entity.map.entityManager.entities.get(entity.id) === entity ||
      [..._self.items.values()].some(record => record.entity === entity) ||
      [..._self.generatedGroups.values()].some(group =>
        [...group.items.values()].some(record => record.entity === entity),
      )
    )
      throw new Error('Live identified allocation identity changed')
    // Manager may reuse a disposed, never-published pooled Entity. Only
    // this explicit birth path may seek a new source approval for it.
    _self.identificationProfiles.delete(entity)
    _self.identificationFlagObjects.delete(entity)
    _self.identificationIdentities.delete(entity)
  }
  if (!_self.identificationReview) return undefined
  const source = _self.readIdentificationSource(_self.identificationReview, entity)
  if (source === null) return undefined
  const profile = captureOriginalItemIdentification(source)
  validateOriginalItemIdentification(profile, entity.item.flags, profile.initiallyIdentified)
  // Metadata belongs to this exact allocated instance; no live world state
  // or physical flag changes are made while a birth is being prepared.
  _self.captureIdentification(entity, profile)
  return profile
}

export function _m_itemFlagsForIdentity(_self: InventoryOwnership, entity: ItemEntity): readonly string[] {
  const profile = _self.identificationProfiles.get(entity)
  if (!profile) return [...entity.item.flags]
  if (!_self.identificationIdentityMatches(entity))
    throw new Error('Identified item allocation or Flags instance changed')
  validateOriginalItemIdentification(
    profile,
    entity.item.flags,
    _self.identifiedItems.get(entity.sourcePath) ?? profile.initiallyIdentified,
  )
  return profile.sourceFlags
}

export function _m_itemIdentity(_self: InventoryOwnership, 
  entity: ItemEntity,
  original?: { invLocation: number; baseFlags: readonly string[] },
  mutableGold = false,
): string {
  return fixedItemIdentity(
    entity,
    original,
    mutableGold,
    _self.itemFlagsForIdentity(entity),
    _self.itemInventoryLocationForIdentity(entity),
    _self.ammoReview?.(entity) === true,
  )
}

export function _m_bindOriginalItemGrid(_self: InventoryOwnership, 
  review: (entity: ItemEntity) => number | null,
  validate: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord>,
  ) => void,
): void {
  if (
    _self.originalItemGridReview ||
    _self.generatedGroups.size ||
    [..._self.items.values()].some(row => row.dynamicGold) ||
    typeof review !== 'function' ||
    typeof validate !== 'function'
  )
    throw new Error('Original item grid must bind once before dynamic births')
  _self.validateCurrent()
  const approved = new Map<ItemRecord, number>(),
    snapshot = _self.rawSnapshot(),
    candidateRecords = new Map(_self.items)
  for (const [id, record] of _self.items) {
    const location = _self.readOriginalItemGridSource(review, record.entity)
    if (location === null) continue
    if (record.type === 'Gold' || _self.carriedArmor.has(id) || record.entity.item.invLocation !== location)
      throw new Error('Unreviewed original item grid baseline')
    _self.checkOriginalItemLocation(
      location,
      location,
      record.initialOwner ? _self.owners.get(record.initialOwner)?.entity.base.type : undefined,
      false,
    )
    approved.set(record, location)
    snapshot.items.find(row => row.id === id)!.inventoryLocation = location
    candidateRecords.set(id, { ...record, originalItemGrid: location })
  }
  _self.checkOriginalItemGrid(validate, snapshot, candidateRecords)
  _self.validateCurrent()
  for (const [record, location] of approved)
    if (record.entity.item.invLocation !== location)
      throw new Error('Original item grid source changed during binding')
  _self.originalItemGridReview = review
  _self.validateOriginalItemGrid = validate
  for (const [record, location] of approved) {
    record.originalItemGrid = location
    _self.captureOriginalItemGrid(record.entity, location)
    _self.originalItemLocations.set(record.entity.sourcePath, location)
  }
  _self._p_mutationVersion++
}

export function _m_readOriginalItemGridSource(_self: InventoryOwnership, review: (entity: ItemEntity) => number | null, entity: ItemEntity): number | null {
  const location: unknown = review(entity)
  if (
    location &&
    ['object', 'function'].includes(typeof location) &&
    typeof Reflect.get(location as object, 'then') === 'function'
  ) {
    void Promise.resolve(location).catch(() => {})
    throw new Error('Original item grid source review must finish synchronously')
  }
  if (location !== null && (!integer(location) || location < 0 || entity.base.type === 'Gold'))
    throw new Error('Invalid independently reviewed original item grid location')
  return location
}

export function _m_captureOriginalItemGrid(_self: InventoryOwnership, entity: ItemEntity, location: number): void {
  _self.originalItemGridProfiles.set(
    entity,
    Object.freeze({
      location,
      id: entity.id,
      sourcePath: entity.sourcePath,
      base: entity.base,
      item: entity.item,
      prototype: entity.base.prototype,
      map: entity.map,
    }),
  )
}

export function _m_enrollOriginalItemGrid(_self: InventoryOwnership, entity: ItemEntity): number | undefined {
  if (equipmentApply(equipmentWeakGet, _self._p_generatedItemSourceAllocations, [entity]))
    _self._p_prepareGeneratedItemSourceEnrollment(entity)
  const before = _self.originalItemGridProfiles.get(entity)
  if (before) {
    if (_self.originalItemGridIdentityMatches(entity)) return before.location
    if (
      before.map.entityManager.entities.get(before.id) === entity ||
      entity.map.entityManager.entities.get(entity.id) === entity ||
      [..._self.items.values()].some(row => row.entity === entity) ||
      [..._self.generatedGroups.values()].some(group => [...group.items.values()].some(row => row.entity === entity))
    )
      throw new Error('Live original grid allocation identity changed')
    _self.originalItemGridProfiles.delete(entity)
  }
  if (!_self.originalItemGridReview) return undefined
  const location = _self.readOriginalItemGridSource(_self.originalItemGridReview, entity)
  if (location === null) return undefined
  if (entity.item.invLocation !== location)
    throw new Error('Original grid birth differs from independently reviewed location')
  _self.captureOriginalItemGrid(entity, location)
  return location
}

export function _m_checkOriginalItemLocation(_self: InventoryOwnership, 
  value: unknown,
  source: number,
  ownerType: string | undefined,
  destroyed: boolean,
): asserts value is number {
  if (!integer(value) || (destroyed ? value !== -1 : value < 0))
    throw new Error('Invalid original item grid location')
  if (destroyed) return
  const sourceSpecial = originalInventorySpecialLocation(source),
    special = originalInventorySpecialLocation(value)
  if (sourceSpecial || special) {
    if (value !== source) throw new Error('Original item grid cannot change worn or hotkey locations')
    return
  }
  if (value >= (ownerType === 'Container' ? 960 : 120))
    throw new Error('Original item grid is outside its owner bounds')
}

export function _m_checkOriginalItemGrid(_self: InventoryOwnership, 
  validate: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord>,
  ) => void,
  snapshot: Readonly<OwnershipSnapshot>,
  records: ReadonlyMap<string, ItemRecord>,
  owners: ReadonlyMap<string, OwnerRecord> = _self.owners,
): void {
  const before = JSON.stringify(snapshot),
    entries = [...records],
    ownerEntries = [...owners],
    result: unknown = validate(snapshot, records, owners)
  if (
    result &&
    ['object', 'function'].includes(typeof result) &&
    typeof Reflect.get(result as object, 'then') === 'function'
  )
    void Promise.resolve(result).catch(() => {})
  if (
    result !== undefined ||
    JSON.stringify(snapshot) !== before ||
    records.size !== entries.length ||
    [...records].some(([id, row], index) => id !== entries[index]![0] || row !== entries[index]![1]) ||
    owners.size !== ownerEntries.length ||
    [...owners].some(([id, row], index) => id !== ownerEntries[index]![0] || row !== ownerEntries[index]![1])
  )
    throw new Error('Original item grid validation must be synchronous and read only')
}

export function _m_stageInventoryLocations(_self: InventoryOwnership, 
  ownerId: string,
  rows: readonly { readonly id: string; readonly inventoryLocation: number }[],
  draft: ScriptTransactionDraft,
): void {
  draft.guard(() => {
    ownerId = ownerId === _self.actor.id ? _self.actor.sourcePath : ownerId
    if (
      !_self.originalItemGridReview ||
      typeof ownerId !== 'string' ||
      !Array.isArray(rows) ||
      rows.length > MAX_ITEMS
    )
      throw new Error('Original item grid staging is unavailable')
    const candidate = _self.candidate(draft),
      owner = candidate.snapshot.owners.find(row => row.id === ownerId),
      holder = _self.owners.get(ownerId),
      ids = new Set<string>()
    if (!owner || !holder) throw new Error('Unknown original item grid owner')
    for (const row of rows) {
      if (!exactKeys(row, ['id', 'inventoryLocation']) || typeof row.id !== 'string' || ids.has(row.id))
        throw new Error('Invalid original item grid batch')
      ids.add(row.id)
      const record = candidate.records.get(row.id),
        item = candidate.snapshot.items.find(item => item.id === row.id)
      if (
        record?.originalItemGrid === undefined ||
        record.type === 'Gold' ||
        !item ||
        item.parent !== ownerId ||
        owner.items.filter(entry => entry.id === row.id).length !== 1 ||
        candidate.removed.has(row.id) ||
        candidate.snapshot.destroyed.some(item => item.id === row.id)
      )
        throw new Error('Unreviewed or unowned original grid item')
      if (!_self.nativeRecord(record) && _self._p_sourceEquipmentRecord(record))
        throw new Error('Source equipment locations require the genuine native equipment continuation')
      _self.itemInventoryLocationForIdentity(record.entity)
      _self.checkOriginalItemLocation(row.inventoryLocation, record.originalItemGrid, holder.entity.base.type, false)
      item.inventoryLocation = row.inventoryLocation
    }
  })
}

export function _m_identifyItems(_self: InventoryOwnership, ids: readonly string[], draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    if (!Array.isArray(ids) || ids.length > MAX_ITEMS || new Set(ids).size !== ids.length)
      throw new Error('Invalid identify-all selection')
    const candidate = _self.candidate(draft)
    for (const id of ids) {
      const record = candidate.records.get(id),
        row = candidate.snapshot.items.find(item => item.id === id)
      if (!record?.identification || !row || candidate.snapshot.destroyed.some(item => item.id === id))
        throw new Error('Unreviewed or destroyed identify-all item')
      _self.itemFlagsForIdentity(record.entity)
      row.identified = true
    }
  })
}

export function _m_captureUnlistedItems(_self: InventoryOwnership, 
  input: readonly ReviewedUnlistedInventoryItem[],
): readonly ReviewedUnlistedInventoryItem[] {
  if (!Array.isArray(input) || input.length > 4096) throw new Error('Invalid reviewed unlisted inventory profiles')
  const profiles = input.map(profile => ({
    entity: profile?.entity,
    owner: profile?.owner,
    review: profile?.review?.bind(profile),
  }))
  const ids = new Set<string>(),
    result: ReviewedUnlistedInventoryItem[] = []
  for (const profile of profiles) {
    const { entity, owner, review } = profile,
      component = owner && componentOf(owner)
    if (
      !entity?.item ||
      !owner ||
      !component ||
      typeof review !== 'function' ||
      ids.has(entity.sourcePath) ||
      validateOwnership(_self.bindingMap, owner, 'UNSUPPORTED_CONTAINER', component.inventorySource, profiles).code
    )
      throw new Error('Unlisted inventory source review failed')
    ids.add(entity.sourcePath)
    const id = entity.id,
      sourcePath = entity.sourcePath,
      map = entity.map,
      manager = map.entityManager,
      base = entity.base,
      item = entity.item,
      visual = entity.visual,
      prototype = Reflect.get(entity, 'prototype'),
      ownerBase = owner.base,
      ownerId = owner.sourcePath,
      ownerRuntimeId = owner.id,
      location = base.location,
      at = position(entity),
      offset = base.offset,
      offsets = offset ? [offset.x, offset.y] : null,
      baseFlags = base.flags,
      itemFlags = item.flags,
      flagContents = JSON.stringify([[...baseFlags], [...itemFlags]]),
      identity = _self.itemIdentity(entity),
      weight = weightIdentity(entity),
      parent = Object.getOwnPropertyDescriptor(item, 'parent'),
      invLocation = Object.getOwnPropertyDescriptor(item, 'invLocation'),
      tileLookup = map.getTile,
      tile = tileLookup.call(map, ...at),
      initialBucket = tile?.[base.type],
      tileEntry =
        initialBucket && typeof initialBucket === 'object'
          ? Object.getOwnPropertyDescriptor(initialBucket, id)
          : undefined
    const sectorLookup: unknown = Reflect.get(map, 'getSectorFromLocation')
    const initialSector =
      typeof sectorLookup === 'function'
        ? (Reflect.apply(sectorLookup, map, [location]) as { entities?: Map<string, AuthorityEntity> } | undefined)
        : undefined
    const sectorMember = initialSector?.entities?.get(id)
    const names = [
      'base',
      'item',
      'visual',
      'weapon',
      'armor',
      'ammo',
      'gold',
      'food',
      'scroll',
      'spell',
      'key',
      'generic',
      'written',
      'keyRing',
    ]
    const components = names
      .filter(name => Reflect.get(entity, name) !== undefined)
      .map(name => {
        const value = Reflect.get(entity, name),
          inherited = Reflect.get(value, '_prototype')
        const shape = {
          ...((inherited && Reflect.get(inherited, '_originalData')) || {}),
          ...(Reflect.get(value, '_originalData') || value),
        }
        return { name, value, shape, source: JSON.stringify(retainedSourceValue(value, shape)) }
      })
    const check = (census?: OwnershipValidationCensus, sourceReview = true) => {
      if (
        entity.id !== id ||
        entity.sourcePath !== sourcePath ||
        entity.map !== map ||
        map.entityManager !== manager ||
        manager.entities.get(id) !== entity ||
        entity.base !== base ||
        entity.item !== item ||
        entity.visual !== visual ||
        Reflect.get(entity, 'prototype') !== prototype ||
        owner.id !== ownerRuntimeId ||
        owner.sourcePath !== ownerId ||
        owner.base !== ownerBase ||
        componentOf(owner) !== component ||
        owner.map.entityManager.entities.get(owner.id) !== owner ||
        !sameAuthorityWorld(_self.bindingMap, owner.map) ||
        !sameAuthorityWorld(_self.bindingMap, map) ||
        base.location !== location ||
        !same(position(entity), at) ||
        base.offset !== offset ||
        (offset && (offset.x !== offsets![0] || offset.y !== offsets![1])) ||
        base.flags !== baseFlags ||
        item.flags !== itemFlags ||
        JSON.stringify([[...baseFlags], [...itemFlags]]) !== flagContents ||
        _self.itemIdentity(entity) !== identity ||
        weightIdentity(entity) !== weight ||
        !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'parent'), parent) ||
        components.some(
          row =>
            Reflect.get(entity, row.name) !== row.value ||
            JSON.stringify(retainedSourceValue(row.value, row.shape)) !== row.source,
        ) ||
        !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'invLocation'), invLocation) ||
        item.parent !== ownerId ||
        (census
          ? census.claims.has(sourcePath)
          : readCarryingRoster(_self.bindingMap, _self._p_quarantineCarryingRoster).entities.some(candidate =>
              componentOf(candidate)?.inventory?.some(row => row.id === sourcePath),
            )) ||
        map.getTile !== tileLookup ||
        tileLookup.call(map, ...at) !== tile ||
        Reflect.get(map, 'getSectorFromLocation') !== sectorLookup
      )
        throw new Error('Quarantined source inventory changed')
      const bucket = tile?.[base.type],
        currentEntry = bucket && typeof bucket === 'object' ? Object.getOwnPropertyDescriptor(bucket, id) : undefined
      if (
        !sameDescriptor(currentEntry, tileEntry) ||
        (initialSector &&
          (typeof sectorLookup !== 'function' ||
            Reflect.apply(sectorLookup, map, [location]) !== initialSector ||
            initialSector.entities?.get(id) !== sectorMember)) ||
        (sourceReview && review() !== true)
      )
        throw new Error('Quarantined source inventory registration/review changed')
    }
    check()
    const captured = Object.freeze({
      entity,
      owner,
      review: () => {
        check()
        return true
      },
    })
    _self.quarantineCensusReviews.set(captured, (census, sourceReview) => check(census, sourceReview))
    result.push(captured)
  }
  return Object.freeze(result)
}

export function _m_prepareGeneratedUniverse(_self: InventoryOwnership, 
  groups: readonly GeneratedOwnershipGroup[],
  entityRegistry: ReadonlyMap<string, AuthorityEntity> = _self.bindingMap.entityManager.entities,
): GeneratedOwnershipUniverse {
  _self.validateCurrent()
  if (
    !Array.isArray(groups) ||
    groups.length > 4096 ||
    (!(entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(entityRegistry) === null)
  )
    throw new Error('Invalid generated ownership catalogue')
  for (const [id, entity] of _self.bindingMap.entityManager.entities)
    if (entityRegistry.get(id) !== entity)
      throw new Error('Generated candidate replaced an existing canonical entity')
  const retained = new Map<string, GeneratedOwnerRecord>(),
    active = new Set<string>(),
    newAmmoInputs = new Map<ItemRecord, GeneratedOwnershipGroup>()
  const owners = new Map([
      ..._self.fixedOwners,
      ...[..._self.owners].filter(([, owner]) => _self.nativeContainerRecords.get(owner.entity) === owner),
    ]),
    records = new Map([..._self.items].filter(([, row]) => !row.generatedOwner))
  const occupied = new Set([..._self.fixedOwners.keys(), ..._self.fixedItems.keys()])
  for (const input of [...groups]) {
    if (
      !input ||
      typeof input.active !== 'boolean' ||
      typeof input.review !== 'function' ||
      !Array.isArray(input.items)
    )
      throw new Error('Invalid generated ownership group')
    const construction = _self._p_ammoPhysicalOwner ? readAmmoGeneratedConstruction(input, _self) : null
    if ((_self._p_ammoPhysicalOwner && !construction) || (!construction && input.items.length !== 7))
      throw new Error('Generated Ammo ownership requires the actual copy producer construction')
    const entity = input.owner,
      id = entity?.sourcePath
    if (typeof id !== 'string' || !id || entity.id !== id || retained.has(id) || occupied.has(id))
      throw new Error('Generated owner identity collision')
    const previous = _self.generatedGroups.get(id)
    let group: GeneratedOwnerRecord
    if (previous) {
      if (
        previous.owner.entity !== entity ||
        input.items.some((item: ItemEntity, index: number) => item !== [...previous.items.values()][index]?.entity)
      )
        throw new Error('Retained generated ownership identity changed')
      group = previous
    } else group = _self.captureGeneratedGroup(input, construction)
    if (!previous && construction)
      for (const record of group.items.values())
        if (_self._p_ammoPhysicalRecord(record)) newAmmoInputs.set(record, input)
    group.identity()
    if (input.review() !== true || group.review() !== true)
      throw new Error('Generated ownership source review failed')
    retained.set(id, group)
    occupied.add(id)
    for (const [itemId, record] of group.items) {
      if (occupied.has(itemId)) throw new Error('Generated item identity collision')
      occupied.add(itemId)
      if (entityRegistry.get(record.entity.id) !== record.entity)
        throw new Error('Generated item is absent from the candidate registry')
    }
    if (entityRegistry.get(entity.id) !== entity)
      throw new Error('Generated owner is absent from the candidate registry')
    if (input.active) {
      active.add(id)
      owners.set(id, group.owner)
      for (const [itemId, record] of group.items) records.set(itemId, record)
    }
  }
  if ([..._self.generatedGroups.keys()].some(id => !retained.has(id)))
    throw new Error('Retained generated ownership group was omitted')
  const registryRows = [...entityRegistry],
    ownerRows = [...owners],
    itemRows = [...records],
    groupRows = [...retained],
    activeRows = [...active]
  const sameMap = <K, V>(value: ReadonlyMap<K, V>, rows: readonly (readonly [K, V])[]) =>
    value.size === rows.length &&
    [...value].every(([key, row], index) => key === rows[index]![0] && row === rows[index]![1])
  const check = () => {
    if (
      !sameMap(entityRegistry, registryRows) ||
      !sameMap(owners, ownerRows) ||
      !sameMap(records, itemRows) ||
      !sameMap(retained, groupRows) ||
      active.size !== activeRows.length ||
      [...active].some((id, index) => id !== activeRows[index])
    )
      throw new Error('Generated ownership candidate was superseded')
    for (const group of retained.values()) {
      group.identity()
      if (group.review() !== true) throw new Error('Generated ownership source review failed')
    }
  }
  const generated = Object.freeze({})
  _self.generatedUniverses.set(generated, {
    groups: retained,
    active,
    registry: entityRegistry,
    records,
    owners,
    newAmmoInputs,
    check,
  })
  const initialSnapshot = _self.rawSnapshot()
  initialSnapshot.owners = initialSnapshot.owners.filter(row => owners.has(row.id))
  initialSnapshot.items = initialSnapshot.items.filter(row => records.has(row.id))
  initialSnapshot.destroyed = initialSnapshot.destroyed.filter(row => records.has(row.id))
  for (const id of active) {
    const group = retained.get(id)!
    if (!_self.activeGenerated.has(id)) {
      initialSnapshot.owners.push({
        id,
        inventoryIndex: group.owner.entries.length,
        items: copyEntries(group.owner.entries),
      })
      for (const [itemId, record] of group.items)
        initialSnapshot.items.push({
          id: itemId,
          parent: id,
          groundLocation: null,
          ...(_self.multipleMaps ? { groundMapId: null } : {}),
          ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
          ...(record.originalItemGrid !== undefined ? { inventoryLocation: record.originalItemGrid } : {}),
          ...(_self.hasItemPose(record) ? { nativePose: _self.birthNativePose(record) } : {}),
        })
    }
  }
  initialSnapshot.owners.sort((a, b) => a.id.localeCompare(b.id))
  initialSnapshot.items.sort((a, b) => a.id.localeCompare(b.id))
  const allRetained = new Map(records)
  for (const group of retained.values()) for (const [id, record] of group.items) allRetained.set(id, record)
  return { records, retained: allRetained, owners, generated, initialSnapshot }
}

export function _m__p_prepareGeneratedItemSourceEnrollment(_self: InventoryOwnership, entity: ItemEntity): void {
  const before = equipmentApply(equipmentWeakGet, _self._p_generatedItemSourceAllocations, [entity]) as
      | GeneratedItemSourceAllocation
      | undefined,
    actor = entity as unknown as Entity,
    manager = actor.manager
  // Structural fixtures keep their existing source validation. They cannot
  // retire a profile through this native allocation lifetime path.
  if (!before && !(manager instanceof Manager)) return
  if (
    !(manager instanceof Manager) ||
    entity.map.entityManager !== manager ||
    _self.bindingMap.entityManager !== manager ||
    (before && before.manager !== manager)
  )
    throw new Error('Generated item source Manager changed')
  const same = (value: GeneratedItemSourceAllocation) =>
    entity.id === value.id &&
    entity.sourcePath === value.sourcePath &&
    entity.map === value.map &&
    entity.base === value.base &&
    entity.item === value.item &&
    entity.base.prototype === value.prototype &&
    entity.item.flags === value.flags
  if (before) {
    let current = true
    try {
      generatedSourceAssert(manager, before.stamp, actor)
    } catch {
      current = false
    }
    if (current) {
      if (!same(before)) throw new Error('Generated item source allocation identity changed')
      return
    }
  }
  // Capture a current private token before deleting any old metadata. A
  // disposed actor that has not been allocated again cannot enter here.
  const stamp = generatedSourceCapture(manager, actor),
    next: GeneratedItemSourceAllocation = {
      manager,
      stamp,
      id: entity.id,
      sourcePath: entity.sourcePath,
      map: entity.map,
      base: entity.base,
      item: entity.item,
      prototype: entity.base.prototype,
      flags: entity.item.flags,
    }
  try {
    if (before) {
      let retained =
        !!equipmentApply(equipmentWeakGet, _self.nativeItemRecords, [entity]) ||
        !!equipmentApply(equipmentWeakGet, _self.nativeContainerRecords, [entity])
      const item = (record: ItemRecord) => {
          if (record.entity === entity) retained = true
        },
        owner = (record: OwnerRecord) => {
          if (record.entity === entity) retained = true
        }
      equipmentApply(equipmentMapEach, _self.items, [item])
      equipmentApply(equipmentMapEach, _self.fixedItems, [item])
      equipmentApply(equipmentMapEach, _self.owners, [owner])
      equipmentApply(equipmentMapEach, _self.fixedOwners, [owner])
      equipmentApply(equipmentMapEach, _self.retainedContainers, [owner])
      equipmentApply(equipmentMapEach, _self.generatedGroups, [
        (group: GeneratedOwnerRecord) => {
          owner(group.owner)
          equipmentApply(equipmentMapEach, group.items, [item])
        },
      ])
      if (
        registryMapGet(before.map.entityManager.entities, before.id) === entity ||
        registryMapGet(manager.entities, next.id) === entity ||
        retained
      )
        throw new Error('Live generated item source allocation identity changed')
      let expired = false
      try {
        generatedSourceAssert(manager, before.stamp, actor)
      } catch {
        expired = true
      }
      if (!expired) throw new Error('Generated item source allocation is not retired')
    }
    generatedSourceAssert(manager, stamp, actor)
    if (!same(next)) throw new Error('Generated item source allocation changed during enrollment')
    if (before) {
      _self._p_ammoPhysicalRecords.delete(entity)
      equipmentApply(generatedSourceWeakDelete, _self.originalItemGridProfiles, [entity])
      equipmentApply(generatedSourceWeakDelete, _self.identificationProfiles, [entity])
      equipmentApply(generatedSourceWeakDelete, _self.identificationFlagObjects, [entity])
      equipmentApply(generatedSourceWeakDelete, _self.identificationIdentities, [entity])
    }
    equipmentApply(equipmentWeakSet, _self._p_generatedItemSourceAllocations, [entity, next])
  } catch (error) {
    generatedSourceDispose(manager, stamp)
    throw error
  }
  if (before) generatedSourceDispose(manager, before.stamp)
}

export function _m_captureGeneratedGroup(_self: InventoryOwnership, 
  input: GeneratedOwnershipGroup,
  construction: AmmoGeneratedConstruction | null = null,
): GeneratedOwnerRecord {
  const entity = input.owner,
    component = entity.critter,
    base = entity.base,
    npc = entity.npc,
    id = entity.sourcePath
  const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    expectedCount = construction?.children.length ?? 7,
    prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  if (
    base.type !== 'Npc' ||
    base.prototype !== 17139 ||
    !component ||
    !npc ||
    entity.item ||
    !Object.hasOwn(component, 'inventory') ||
    component.inventorySource !== 0 ||
    component.inventoryIndex !== expectedCount ||
    !Array.isArray(component.inventory) ||
    component.inventory.length !== expectedCount ||
    !base.flags.has('Dynamic') ||
    base.flags.hasAny(['Inventory', 'Off', 'Destroyed', 'Invulnerable']) ||
    !npc.flags?.has('Generated') ||
    component.progressionSupported !== undefined ||
    component.equipmentSupported !== undefined ||
    component.combatSupported !== undefined
  )
    throw new Error('Unsupported generated ownership source')
  if (construction) {
    if (
      construction.owner !== entity ||
      construction.ownerMap !== entity.map ||
      expectedCount < 6 ||
      expectedCount > 7 ||
      input.items.length !== expectedCount
    )
      throw new Error('Copied membership differs from actual construction')
    const slots = new Set<number>()
    for (let slot = 0; slot < expectedCount; slot++) {
      const row = construction.children[slot]!,
        sourceSlot = row.sourceSlot
      if (
        row.slot !== slot ||
        row.entity !== input.items[slot] ||
        row.constructionMap !== row.entity.map ||
        !integer(sourceSlot) ||
        sourceSlot < 0 ||
        sourceSlot > 6 ||
        slots.has(sourceSlot)
      )
        throw new Error('Copied source slot is duplicate or foreign')
      slots.add(sourceSlot)
    }
    for (let slot = 0; slot < 6; slot++)
      if (!slots.has(slot)) throw new Error('Original non-Ammo child cannot be omitted')
  }
  const items = new Map<string, ItemRecord>(),
    itemChecks: (() => void)[] = []
  for (const [slot, item] of input.items.entries()) {
    const itemId = item?.sourcePath,
      entry = component.inventory[slot],
      sourceSlot = construction?.children[slot]?.sourceSlot ?? slot
    if (
      !item ||
      typeof itemId !== 'string' ||
      !itemId ||
      item.id !== itemId ||
      items.has(itemId) ||
      !exactKeys(entry, ['id', 'slot']) ||
      entry.id !== itemId ||
      entry.slot !== slot ||
      item.base.type !== kinds[sourceSlot] ||
      item.base.prototype !== prototypes[sourceSlot] ||
      !item.item ||
      item.gold ||
      componentOf(item) ||
      !Object.hasOwn(item.item, 'parent') ||
      item.item.parent !== id ||
      !integer(item.item.invLocation) ||
      item.item.invLocation < 0 ||
      !item.base.flags.has('Inventory') ||
      !item.base.flags.has('Dynamic') ||
      item.base.flags.hasAny(['Off', 'Destroyed']) ||
      item.item.groundTransferSupported !== undefined ||
      !sameAuthorityWorld(_self.bindingMap, item.map) ||
      !validPosition(position(item)) ||
      !item.map.getTile(...position(item)) ||
      item.base.location.x < 0 ||
      item.base.location.y < 0 ||
      item.base.location.x >= item.map.width * 64 ||
      item.base.location.y >= item.map.height * 64 ||
      (item.base.offset && (!integer(item.base.offset.x) || !integer(item.base.offset.y))) ||
      (item.base.type === 'Ammo' && (!integer(item.ammo?.quantity) || item.ammo.quantity < 0))
    )
      throw new Error('Invalid generated source child')
    _self._p_prepareGeneratedItemSourceEnrollment(item)
    const ammoPhysical =
      item.base.type === 'Ammo' && _self.ammoReview?.(item) === true ? _self._p_prepareAmmoPhysical(item) : null
    const identification = _self.enrollIdentification(item),
      originalItemGrid = _self.enrollOriginalItemGrid(item)
    const record: ItemRecord = {
      initialMap: item.map,
      entity: item,
      initialOwner: id,
      initialSlot: slot,
      type: item.base.type,
      prototypeId: item.base.prototype,
      invLocation: item.item.invLocation,
      initialLocation: position(item),
      identity: _self.itemIdentity(item),
      weightIdentity: weightIdentity(item),
      ...(item.base.type === 'Ammo' ? { quantity: item.ammo!.quantity } : {}),
      ...(ammoPhysical ? { mutableAmmo: true, ammoComponent: item.ammo, visualComponent: item.visual } : {}),
      movable: false,
      groundCapable: !!ammoPhysical,
      baseComponent: item.base,
      itemComponent: item.item,
      initialBaseFlags: [...item.base.flags],
      initialOffset: item.base.offset ? { x: item.base.offset.x, y: item.base.offset.y } : undefined,
      generatedOwner: id,
      ...(identification ? { identification } : {}),
      ...(originalItemGrid !== undefined ? { originalItemGrid } : {}),
    }
    const location = item.base.location,
      offset = item.base.offset
    itemChecks.push(() => {
      const ownedAmmo = _self._p_ammoPhysicalRecord(record)
      if (
        item.id !== itemId ||
        item.sourcePath !== itemId ||
        item.base !== record.baseComponent ||
        item.item !== record.itemComponent ||
        (!ownedAmmo &&
          (item.base.location !== location ||
            item.base.offset !== offset ||
            item.map !== record.initialMap ||
            !same(position(item), record.initialLocation!) ||
            (offset && (offset.x !== record.initialOffset!.x || offset.y !== record.initialOffset!.y)))) ||
        (ownedAmmo
          ? _self.itemIdentity(item, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! })
          : _self.itemIdentity(item)) !== record.identity ||
        weightIdentity(item) !== record.weightIdentity ||
        item.gold ||
        componentOf(item)
      )
        throw new Error('Generated source child identity changed')
    })
    Object.freeze(record.initialLocation)
    Object.freeze(record.initialBaseFlags)
    Object.freeze(record.initialOffset)
    items.set(itemId, Object.freeze(record))
    if (ammoPhysical) _self._p_ammoPhysicalRecords.set(item, record)
  }
  if (construction) {
    const closed = readAmmoGeneratedConstruction(input, _self)
    if (
      !closed ||
      closed.owner !== construction.owner ||
      closed.ownerRaw !== construction.ownerRaw ||
      closed.ownerMap !== construction.ownerMap ||
      closed.children.length !== construction.children.length
    )
      throw new Error('Copied construction changed during item capture')
    for (let slot = 0; slot < closed.children.length; slot++) {
      const before = construction.children[slot]!,
        after = closed.children[slot]!
      if (
        after.entity !== before.entity ||
        after.sourceId !== before.sourceId ||
        after.sourceSlot !== before.sourceSlot ||
        after.slot !== before.slot ||
        after.constructionRaw !== before.constructionRaw ||
        after.constructionMap !== before.constructionMap
      )
        throw new Error('Copied child construction changed during item capture')
    }
  }
  const owner: OwnerRecord = {
    initialMap: entity.map,
    entity,
    component,
    entries: copyEntries(component.inventory),
    usableContainer: false,
    inventorySource: 0,
  }
  const review = input.review.bind(input)
  const identity = () => {
    if (
      entity.id !== id ||
      entity.sourcePath !== id ||
      entity.base !== base ||
      base.type !== 'Npc' ||
      base.prototype !== 17139 ||
      entity.critter !== component ||
      entity.npc !== npc ||
      entity.item ||
      component.inventorySource !== 0 ||
      !sameAuthorityWorld(_self.bindingMap, entity.map) ||
      component.progressionSupported !== undefined ||
      component.equipmentSupported !== undefined ||
      component.combatSupported !== undefined
    )
      throw new Error('Generated owner identity changed')
    for (const check of itemChecks) check()
  }
  for (const entry of owner.entries) Object.freeze(entry)
  Object.freeze(owner.entries)
  Object.freeze(owner)
  const result = Object.freeze({ owner, items, identity, review })
  if (equipmentGeneratedInputCurrent(input, _self))
    equipmentApply(equipmentWeakSet, _self._p_equipmentGeneratedInputs, [result, input])
  return result
}

export function _m_bindCarriedArmor(_self: InventoryOwnership, profile: ReviewedCarriedArmor): void {
  const invalid: () => never = () => {
    throw new Error('Unsupported or changed reviewed carried Armor')
  }
  if (
    !profile ||
    typeof profile.id !== 'string' ||
    !profile.id ||
    _self.carriedArmor.has(profile.id) ||
    typeof profile.review !== 'function'
  )
    invalid()
  const id = profile.id,
    source = profile.source,
    fields = source?.fields,
    record = _self.items.get(id),
    entity = record?.entity
  if (
    !source ||
    !Object.isFrozen(source) ||
    !fields ||
    !Object.isFrozen(fields) ||
    source.format !== 'openarcanum-original-starting-clothing' ||
    source.version !== 1 ||
    ![8069, 8130].includes(source.prototypeId) ||
    source.basicPrototypeId !== source.prototypeId - 20 ||
    !/^[a-f0-9]{64}$/.test(source.sourceSha256) ||
    fields.DESCRIPTION !== source.basicPrototypeId ||
    fields.ARMOR_FLAGS !== (source.prototypeId === 8069 ? 10 : 2) ||
    fields.SCRIPTS_IDX !== null ||
    fields.ITEM_PARENT !== null ||
    fields.ITEM_INV_LOCATION !== 0 ||
    !integer(fields.ITEM_WEIGHT) ||
    fields.ITEM_WEIGHT < 0 ||
    fields.ITEM_WEIGHT > 0x7fffffff ||
    !record ||
    !entity ||
    record.initialOwner !== _self.actor.sourcePath ||
    _self.actor.sourcePath !== '16086.json' ||
    entity.base.type !== 'Armor' ||
    entity.base.prototype !== source.prototypeId ||
    record.movable ||
    _self.equipmentItems.has(id) ||
    !integer(record.invLocation) ||
    record.invLocation < 0 ||
    record.invLocation >= 120
  )
    invalid()
  for (const key of [
    'SPELL_FLAGS',
    'ITEM_FLAGS',
    'ITEM_MAGIC_WEIGHT_ADJ',
    'ITEM_MAGIC_TECH_COMPLEXITY',
    'ITEM_MANA_STORE',
    'ITEM_SPELL_MANA_STORE',
    'ITEM_AI_ACTION',
    'ARMOR_MAGIC_AC_ADJ',
    'ARMOR_MAGIC_SILENT_MOVE_ADJ',
    'ARMOR_UNARMED_BONUS_DAMAGE',
  ])
    if (!Object.hasOwn(fields, key) || fields[key] !== 0) invalid()
  for (const key of ['ITEM_SPELL_1', 'ITEM_SPELL_2', 'ITEM_SPELL_3', 'ITEM_SPELL_4', 'ITEM_SPELL_5'])
    if (fields[key] !== 10000) invalid()
  const armor = (
    entity as ItemEntity & { armor?: { flags: import('../AuthorityTypes').Flags } & Record<string, unknown> }
  ).armor
  const base = entity.base,
    item = entity.item,
    spell = entity.spell,
    baseFlags = base.flags,
    itemFlags = item.flags,
    armorFlags = armor?.flags,
    spellFlags = spell?.flags
  const resistance = armor?.resistanceAdjustment,
    magicResistance = armor?.magicResistanceAdjustment
  const review = profile.review.bind(profile),
    weight = fields.ITEM_WEIGHT as number
  const flagSets = [baseFlags, itemFlags, armorFlags, spellFlags].map(
    flag => (flag as { _set?: unknown } | undefined)?._set,
  )
  const scalarState = (native = false) =>
    JSON.stringify([
      ...[
        'weight',
        'magicWeightAdj',
        'magicTechComplexity',
        'manaStore',
        'spellManaStore',
        'aiAction',
        'discipline',
      ].map(key => (item as unknown as Record<string, unknown>)[key]),
      ...[
        'armorClassAdjustment',
        'magicArmorClassAdjustment',
        'silentMoveAdjustment',
        'magicSilentMoveAdjustment',
        'unarmedBonusDamage',
      ].map(key => armor?.[key]),
      ...[resistance, magicResistance].map(value =>
        value && typeof value === 'object'
          ? ['damage', 'fire', 'electrical', 'poison', 'magic'].map(key => (value as Record<string, unknown>)[key])
          : value,
      ),
      native ? [...base.flags].filter(name => name !== 'Inventory' && name !== 'Destroyed') : [...baseFlags],
      ...[itemFlags, armorFlags, spellFlags].map(flag => (flag ? [...flag] : null)),
    ])
  if (
    !armor ||
    !armorFlags ||
    !spell ||
    !spellFlags ||
    item.weight !== weight ||
    item.magicWeightAdj !== 0 ||
    item.magicTechComplexity !== 0 ||
    [...itemFlags].length ||
    [...spellFlags].length ||
    ['manaStore', 'spellManaStore', 'aiAction'].some(
      key => (item as unknown as Record<string, unknown>)[key] !== 0,
    ) ||
    ['magicArmorClassAdjustment', 'magicSilentMoveAdjustment', 'unarmedBonusDamage'].some(key => armor[key] !== 0)
  )
    invalid()
  const fingerprint = scalarState(),
    nativeFingerprint = scalarState(true),
    sourceFingerprint = JSON.stringify(source)
  const stable = () => {
    // A later genuine native-profile bind owns mutable placement/FLAGS.
    // This immutable weight/source review grants no placement by itself;
    // complete Ownership validates its private parent/pose/grid projections.
    const native = record.nativeItem === true && _self.nativeItemRecords.get(entity) === record
    if (
      JSON.stringify(source) !== sourceFingerprint ||
      _self.items.get(id) !== record ||
      record.entity !== entity ||
      entity.sourcePath !== id ||
      entity.base !== base ||
      entity.item !== item ||
      entity.spell !== spell ||
      (entity as unknown as { armor: unknown }).armor !== armor ||
      entity.base.type !== 'Armor' ||
      entity.base.prototype !== source.prototypeId ||
      armor.resistanceAdjustment !== resistance ||
      armor.magicResistanceAdjustment !== magicResistance ||
      (!native && (base.flags !== baseFlags || (baseFlags as { _set?: unknown })._set !== flagSets[0])) ||
      item.flags !== itemFlags ||
      armor.flags !== armorFlags ||
      spell.flags !== spellFlags ||
      [itemFlags, armorFlags, spellFlags].some(
        (flag, index) => (flag as { _set?: unknown })._set !== flagSets[index + 1],
      ) ||
      (!native && (entity.item.parent !== _self.actor.sourcePath || entity.item.invLocation !== record.invLocation)) ||
      _self.isEquipped(id) ||
      scalarState(native) !== (native ? nativeFingerprint : fingerprint)
    )
      invalid()
  }
  const check = () => {
    stable()
    const accepted: unknown = review(entity)
    if (accepted !== true) {
      if (
        accepted &&
        (typeof accepted === 'object' || typeof accepted === 'function') &&
        typeof (accepted as { then?: unknown }).then === 'function'
      )
        void Promise.resolve(accepted).catch(() => {})
      invalid()
    }
    stable()
    return weight
  }
  check()
  _self.carriedArmor.set(id, check)
}

export function _m_bindNativeItemProfile(_self: InventoryOwnership, 
  review: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean,
  weight?: (
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    metadataReview?: InventoryNpcPickupSupplierReview,
  ) => number,
): void {
  if (
    _self.nativeItemReview ||
    typeof review !== 'function' ||
    (weight !== undefined && typeof weight !== 'function') ||
    _self.destroyed.size ||
    [..._self.items.values()].some(record => record.dynamicItem)
  )
    throw new Error('Native item profile must bind once before births')
  _self.validateCurrent()
  _self.nativeItemReview = review
  _self.nativeItemWeight = weight
  const binding = _self._p_npcPickupNativeBinding
  if (!binding) throw new Error('Native item profile requires its original Ownership world binding')
  const pickupRecords = new equipmentWeakMap<ItemEntity, ItemRecord>()
  // Food carrying is admitted by the source profile, rather than by the
  // owned Generic command. In particular, an initial ground potion has no
  // reciprocal inventory row through which the constructor could find it.
  // Capture the ordinary fixed baseline before minting its private native
  // capability below; never manufacture an initially-held item.
  for (const entity of entitiesOf(_self.bindingMap)) {
    if (
      entity.base.type !== 'Food' ||
      !entity.item ||
      Object.hasOwn(entity.item, 'quantity') ||
      !Object.hasOwn(entity.item, 'parent') ||
      entity.item.parent !== null ||
      entity.base.flags.has('Inventory') ||
      _self.items.has(entity.sourcePath) ||
      !_self.reviewNativeEntity(entity as ItemEntity)
    )
      continue
    if (
      !entity.sourcePath ||
      !Number.isSafeInteger(entity.base.prototype) ||
      entity.base.prototype < 1 ||
      !_self.groundPositionValid(position(entity), entity.sourcePath, entity.map, false)
    )
      throw new Error('Reviewed initial Food has an invalid ground baseline')
    const item = entity as ItemEntity
    const record: ItemRecord = {
      initialMap: entity.map,
      entity: item,
      initialOwner: null,
      initialSlot: null,
      type: 'Food',
      prototypeId: entity.base.prototype,
      invLocation: item.item.invLocation,
      initialLocation: position(entity),
      identity: _self.itemIdentity(item),
      baseComponent: entity.base,
      itemComponent: item.item,
      initialBaseFlags: [...entity.base.flags],
      weightIdentity: weightIdentity(item),
      movable: false,
      groundCapable: false,
      ...(entity.base.offset ? { initialOffset: { x: entity.base.offset.x, y: entity.base.offset.y } } : {}),
    }
    equipmentApply(equipmentWeakSet, binding.initialRecords, [item, record])
    _self.items.set(entity.sourcePath, record)
    _self.fixedItems.set(entity.sourcePath, record)
    const identification = _self.enrollIdentification(item)
    if (identification) record.identification = identification
  }
  for (const record of _self.items.values())
    if (record.type !== 'Gold' && _self.reviewNativeEntity(record.entity)) {
      record.nativeItem = true
      record.groundCapable = true
      record.visualComponent = record.entity.visual
      record.initialLocation ??= position(record.entity)
      if (record.originalItemGrid === undefined) {
        if (!integer(record.invLocation) || record.invLocation < 0)
          throw new Error('Native initial item grid is unavailable')
        _self.captureOriginalItemGrid(record.entity, record.invLocation)
        record.originalItemGrid = record.invLocation
        _self.originalItemLocations.set(record.entity.sourcePath, record.invLocation)
      }
      _self.nativeItemRecords.set(record.entity, record)
      const pickupEntity = record.entity
      if (equipmentApply(equipmentWeakGet, binding.initialRecords, [pickupEntity]) === record)
        equipmentApply(equipmentWeakSet, pickupRecords, [pickupEntity, record])
      _self.nativeItemPoses.set(record.entity.sourcePath, _self.captureNativePose(record.entity))
      _self.nativeItemParents.set(record.entity.sourcePath, record.entity.item.parent)
      record.entity.ground = record.initialOwner === null
    }
  _self.validateCurrent()
  // Publish this new read-only role only after the original complete bind
  // succeeds. Replacing both exposed tables cannot mint a new pickup member.
  binding.nativeProfile = equipmentFreeze({ review, weight, records: pickupRecords })
  _self._p_mutationVersion++
}

export function _m_enrollOriginalNpcEquipment(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
): void {
  void _self._p_sourceEquipment
  const enrollment = equipmentEnrollment(owner, expected),
    root = enrollment.root,
    actor = expected.actor,
    metadata = expected.metadata
  if (
    root !== expected.root ||
    root.ownership !== _self ||
    root.manager !== _self.bindingMap.entityManager ||
    root.map !== _self.bindingMap ||
    enrollment.metadata !== metadata ||
    enrollment.owners.options.actor !== actor ||
    enrollment.transactions.factory !== root.manager
  )
    throw new Error('Source equipment requires its genuine ready Ownership tuple')
  assertAuthorityItemLifecycleTransactions(enrollment.transactions, _self)
  assertOriginalNpcEquipmentContent(metadata, { sources: root.sources, manager: root.manager, map: root.map, actor })
  _self.validateCurrent()
  const holder = _self.owners.get(actor.sourcePath),
    entries = holder?.component.inventory,
    rows: readonly OriginalNpcEquipmentItem[] = metadata.items,
    approved: { record: ItemRecord; source: OriginalNpcEquipmentItem }[] = []
  if (
    equipmentApply(equipmentMapGet, _self._p_sourceEquipmentOwners, [actor.sourcePath]) ||
    holder?.entity !== actor ||
    actor.base?.type !== 'Npc' ||
    !Array.isArray(entries) ||
    entries.length !== rows.length ||
    holder.component.inventoryIndex !== rows.length
  )
    throw new Error('Source equipment requires the complete original holder inventory')
  for (let index = 0; index < rows.length; index++) {
    const source = rows[index]!,
      entry = entries[index],
      record = _self.items.get(source.sourcePath),
      item = record?.entity
    if (
      !record ||
      !item ||
      _self.fixedItems.get(source.sourcePath) !== record ||
      record.type === 'Gold' ||
      source.listSlot !== index ||
      entry?.id !== source.sourcePath ||
      entry.slot !== index ||
      record.initialOwner !== actor.sourcePath ||
      record.initialSlot !== index ||
      item.item.parent !== actor.sourcePath ||
      item.item.invLocation !== source.sourceInvLocation ||
      !equipmentLocation(source.sourceInvLocation) ||
      readOriginalNpcEquipmentItem(metadata, item) !== source ||
      equipmentApply(equipmentWeakGet, _self._p_sourceEquipment, [item]) ||
      (record.originalItemGrid !== undefined && record.originalItemGrid !== source.sourceInvLocation)
    )
      throw new Error('Source equipment original mixed inventory differs')
    approved.push({ record, source })
  }
  // Admission records only immutable source identity. No physical slot/list
  // or general native capability is written here.
  for (const { record, source } of approved) {
    if (record.originalItemGrid === undefined) {
      record.originalItemGrid = source.sourceInvLocation
      _self.captureOriginalItemGrid(record.entity, source.sourceInvLocation)
      _self.originalItemLocations.set(record.entity.sourcePath, source.sourceInvLocation)
    }
    equipmentApply(equipmentWeakSet, _self._p_sourceEquipment, [
      record.entity,
      equipmentFreeze({
        owner: new WeakRef(owner),
        expected: equipmentFreeze({ root, actor, metadata }),
        record,
        source,
      }),
    ])
  }
  const providers: (readonly [PropertyKey, unknown])[] = []
  for (const name of inventorySelectionCallbackNames) {
    const d = npcPickupDescriptor(_self, name)
    // Initial absent callbacks stay absent. This records only dispatch
    // identities from actual Server enrollment, never a validation verdict.
    providers.push(equipmentFreeze([name, d && npcPickupHasOwn(d, 'value') ? d.value : undefined] as const))
  }
  equipmentApply(equipmentWeakSet, _self._p_equipmentSelectionProviders, [actor, equipmentFreeze(providers)])
  const armor: (readonly [unknown, unknown])[] = [],
    quarantine: (readonly [ReviewedUnlistedInventoryItem, unknown])[] = []
  equipmentApply(equipmentMapEach, _self.carriedArmor, [
    (value: unknown, key: unknown) => armor.push(equipmentFreeze([key, value] as const)),
  ])
  for (let index = 0; index < _self.quarantinedItems.length; index++) {
    const profile = _self.quarantinedItems[index]!
    quarantine.push(
      equipmentFreeze([profile, equipmentApply(equipmentWeakGet, _self.quarantineCensusReviews, [profile])] as const),
    )
  }
  equipmentApply(equipmentWeakSet, _self._p_equipmentSelectionNested, [
    actor,
    equipmentFreeze({ armor: equipmentFreeze(armor), quarantine: equipmentFreeze(quarantine) }),
  ])
  _self._p_mutationVersion++
  equipmentApply(equipmentMapSet, _self._p_sourceEquipmentOwners, [actor.sourcePath, actor])
}

export function _m__p_sourceEquipmentRecord(_self: InventoryOwnership, record: ItemRecord): SourceEquipmentBinding | undefined {
  const binding = equipmentApply(equipmentWeakGet, _self._p_sourceEquipment, [record.entity]) as
    | SourceEquipmentBinding
    | undefined
  if (!binding) return undefined
  const owner = binding.owner.deref()
  if (!owner || binding.record !== record || _self.items.get(record.entity.sourcePath) !== record)
    throw new Error('Source equipment enrollment expired or changed')
  const enrolled = equipmentEnrollment(owner, binding.expected),
    { root, actor, metadata } = binding.expected
  if (
    enrolled.root !== root ||
    root.ownership !== _self ||
    root.map !== _self.bindingMap ||
    root.manager !== _self.bindingMap.entityManager ||
    enrolled.metadata !== metadata ||
    enrolled.owners.options.actor !== actor
  )
    throw new Error('Source equipment actual owner tuple changed')
  assertOriginalNpcEquipmentContent(metadata, { sources: root.sources, manager: root.manager, map: root.map, actor })
  if (
    readOriginalNpcEquipmentItem(metadata, record.entity) !== binding.source ||
    record.initialOwner !== actor.sourcePath
  )
    throw new Error('Source equipment immutable item changed')
  return binding
}

export function _m__p_sourceEquipmentContext(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  item: ItemEntity,
): SourceEquipmentBinding {
  if (!item || types.isProxy(item)) throw new Error('Source equipment requires its actual item')
  const enrolled = equipmentEnrollment(owner, expected),
    record = _self.items.get(item.sourcePath),
    binding = record && _self._p_sourceEquipmentRecord(record)
  if (
    !record ||
    record.entity !== item ||
    !binding ||
    binding.owner.deref() !== owner ||
    binding.expected.root !== enrolled.root ||
    binding.expected.actor !== enrolled.owners.options.actor ||
    binding.expected.metadata !== enrolled.metadata
  )
    throw new Error('Source equipment requires its exact genuine enrollment')
  return binding
}

export function _m__p_compactEquipmentInventory(_self: InventoryOwnership, 
  ownerId: string,
  entries: readonly InventoryEntry[],
  records: ReadonlyMap<string, ItemRecord>,
  goldOwners: ReadonlySet<string>,
): InventoryEntry[] {
  return entries.map((entry, slot) => {
    const record = records.get(entry.id),
      source = record && _self._p_sourceEquipmentRecord(record)
    if (
      !record ||
      (source && record.initialOwner !== ownerId) ||
      (entry.slot !== slot &&
        !goldOwners.has(ownerId) &&
        !record.movable &&
        !_self.nativeRecord(record) &&
        !source &&
        !(record.dynamicGold && record.mutableGold && _self.goldReview?.(record.entity) === true))
    )
      throw new Error('Native equipment list normalization would move an immutable item')
    return { id: entry.id, slot }
  })
}

export function _m__p_noteSourceNativeDensity(_self: InventoryOwnership, 
  ownerId: string,
  records: ReadonlyMap<string, ItemRecord>,
  draft: ScriptTransactionDraft | undefined,
): SourceNativeDensity | undefined {
  const owner = _self.owners.get(ownerId)
  if (!owner || equipmentApply(equipmentMapGet, _self._p_sourceEquipmentOwners, [ownerId]) !== owner.entity)
    return undefined
  const current = _self.nativeOwnerSourceProjection(owner.entity)
  if (!current) return undefined
  const rows: SourceNativeDensity['rows'][number][] = []
  for (const entry of current.inventory) {
    const record = records.get(entry.id),
      binding = record && !_self.nativeRecord(record) && _self._p_sourceEquipmentRecord(record)
    if (!record || !binding) continue
    if (binding.expected.actor !== owner.entity || record.initialOwner !== ownerId)
      throw new Error('Native density has a foreign Source companion')
    if (!draft) throw new Error('Source companion density requires an actual native Script draft')
    const service = binding.owner.deref()
    if (!service) throw new Error('Source companion density owner expired')
    const enrollment = equipmentEnrollment(service, binding.expected)
    _self._p_equipmentOwner(enrollment.transactions, draft)
    const location = _self.originalItemLocations.get(entry.id)
    if (!equipmentLocation(location)) throw new Error('Source companion current slot is unavailable')
    rows.push(equipmentFreeze({ record, binding, location }))
  }
  if (!rows.length) return undefined
  const candidate = _self.candidates.get(draft!)
  if (!candidate || candidate.sealed || candidate.records !== records)
    throw new Error('Source companion density requires its actual live candidate')
  let owners = equipmentApply(equipmentWeakGet, _self._p_sourceNativeDensity, [draft!]) as
    | Map<string, SourceNativeDensity>
    | undefined
  if (!owners) {
    owners = new equipmentMap()
    equipmentApply(equipmentWeakSet, _self._p_sourceNativeDensity, [draft!, owners])
  }
  const old = equipmentApply(equipmentMapGet, owners, [ownerId]) as SourceNativeDensity | undefined,
    proof = old ?? equipmentFreeze({ candidate, owner: owner.entity, rows: equipmentFreeze(rows) })
  if (
    old &&
    (old.candidate !== candidate ||
      old.owner !== owner.entity ||
      old.rows.length !== rows.length ||
      old.rows.some(
        (row, index) =>
          row.record !== rows[index]!.record ||
          row.binding !== rows[index]!.binding ||
          row.location !== rows[index]!.location,
      ))
  )
    throw new Error('Source companion density prefix changed')
  _self._p_checkSourceNativeDensity(ownerId, proof, candidate)
  if (!old) equipmentApply(equipmentMapSet, owners, [ownerId, proof])
  return proof
}

export function _m__p_checkSourceNativeDensity(_self: InventoryOwnership, ownerId: string, proof: SourceNativeDensity, candidate: OwnershipCandidate): void {
  const owner = candidate.owners.get(ownerId),
    inventory = candidate.snapshot.owners.find(row => row.id === ownerId)
  if (
    proof.candidate !== candidate ||
    owner?.entity !== proof.owner ||
    equipmentApply(equipmentMapGet, _self._p_sourceEquipmentOwners, [ownerId]) !== proof.owner ||
    !inventory
  )
    throw new Error('Source companion density candidate changed')
  const source = inventory.items.filter(entry => {
    const record = candidate.records.get(entry.id)
    return !!record && !_self.nativeRecord(record) && !!_self._p_sourceEquipmentRecord(record)
  })
  if (
    source.length !== proof.rows.length ||
    proof.rows.some((row, index) => {
      const item = candidate.snapshot.items.find(value => value.id === row.record.entity.sourcePath)
      return (
        candidate.records.get(row.record.entity.sourcePath) !== row.record ||
        _self._p_sourceEquipmentRecord(row.record) !== row.binding ||
        source[index]?.id !== row.record.entity.sourcePath ||
        item?.parent !== ownerId ||
        item.inventoryLocation !== row.location ||
        candidate.snapshot.destroyed.some(value => value.id === row.record.entity.sourcePath)
      )
    })
  )
    throw new Error('Native density cannot remove, reorder, reparent or change a Source equipment slot')
}

export function _m__p_sourceDraftIntent(_self: InventoryOwnership, 
  candidate: OwnershipCandidate,
  draft: ScriptTransactionDraft,
  equipment: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined,
): boolean {
  const density = equipmentApply(equipmentWeakGet, _self._p_sourceNativeDensity, [draft]) as
    | Map<string, SourceNativeDensity>
    | undefined
  let admitted = false
  if (density)
    equipmentApply(equipmentMapEach, density, [
      (proof: SourceNativeDensity, id: string) => {
        _self._p_checkSourceNativeDensity(id, proof, candidate)
        admitted = true
      },
    ])
  if (equipment)
    equipmentApply(equipmentMapEach, equipment, [
      (_projection: NativeEquipmentProjection, item: ItemEntity) => {
        const record = candidate.records.get(item.sourcePath)
        if (record && record.entity === item && !_self.nativeRecord(record) && _self._p_sourceEquipmentRecord(record))
          admitted = true
      },
    ])
  return admitted
}

export function _m_prepareOriginalNpcEquipmentRestore(_self: InventoryOwnership, 
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  snapshot: unknown,
  sectors?: AuthoritySectorPlacement,
  universe?: GoldOwnershipUniverse,
  inventoryChanged = false,
): OwnershipTransaction {
  void _self._p_sourceEquipment
  const read = (sourceEquipmentRestore ??= (
      require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
    ).readAuthorityOriginalNpcEquipmentOwnershipRestore),
    rows = read(owner, token, { ownership: _self, snapshot }),
    allowed = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
  for (const row of rows) {
    const record = _self.items.get(row.item.sourcePath),
      binding = record && _self._p_sourceEquipmentRecord(record)
    if (
      !record ||
      record.entity !== row.item ||
      !binding ||
      binding.owner.deref() !== owner ||
      binding.expected.actor !== row.holder ||
      record.initialOwner !== row.holder.sourcePath ||
      !equipmentLocation(row.location) ||
      equipmentApply(equipmentMapGet, allowed, [row.item])
    )
      throw new Error('Source equipment restore membership changed')
    equipmentApply(equipmentMapSet, allowed, [
      row.item,
      equipmentFreeze({ holder: row.holder, location: row.location }),
    ])
  }
  // The defining service authenticates the exact saved image and later binds
  // this SAME transaction to its actual SourceGeneration before any apply.
  const inner = _self._p_validateCheckpointEquipment(snapshot, sectors, universe, inventoryChanged, allowed, true),
    check = (sourceEquipmentRestoreTransaction ??= (
      require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
    ).assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction)
  let applied = false
  const transaction: OwnershipTransaction = {
    preflight: installed => {
      check(owner, token, transaction, installed ? 'installed' : 'before')
      inner.preflight(installed)
    },
    apply: () => {
      check(owner, token, transaction, 'before')
      inner.apply()
      applied = true
      check(owner, token, transaction, 'installed')
    },
    rollback: () => {
      if (!applied) return
      check(owner, token, transaction, 'installed')
      inner.rollback()
      applied = false
      check(owner, token, transaction, 'before')
    },
  }
  // Derived restore readers need this SAME genuine inner physical-write proof.
  // The Source generation still authenticates the exact outer transaction.
  ownershipCensusDefineProperty(transaction, 'objectPoses', {
    __proto__: null,
    value: inner.objectPoses,
    enumerable: true,
  } as PropertyDescriptor)
  ownershipCensusDefineProperty(transaction, 'terrainFlags', {
    __proto__: null,
    value: inner.terrainFlags,
    enumerable: true,
  } as PropertyDescriptor)
  if (inner.terrainFlags) {
    const reference = equipmentApply(equipmentWeakGet, ownershipRestoreWeightSelections, [inner.terrainFlags]) as
        | WeakRef<OwnershipRestoreWeightScope>
        | undefined,
      scope = reference && (equipmentApply(npcPickupDeref, reference, []) as OwnershipRestoreWeightScope | undefined)
    if (scope) {
      npcPickupDefine(scope, 'equipment', {
        value: equipmentFreeze({ owner, token }),
        writable: true,
        configurable: true,
        enumerable: true,
      })
      const sourceClose = scope.sourceClose
      npcPickupDefine(scope, 'sourceClose', {
        value: () => {
          let failed = false,
            fault: unknown
          try {
            check(owner, token, transaction, 'before')
            sourceClose()
          } catch (error) {
            failed = true
            fault = error
          }
          let closeFailed = false,
            closeFault: unknown
          try {
            check(owner, token, transaction, 'before')
          } catch (error) {
            closeFailed = true
            closeFault = error
          }
          if (failed) {
            if (closeFailed)
              throw new AggregateError(
                [fault, closeFault],
                'Checkpoint weight Source and independent equipment close failed',
                { cause: fault },
              )
            throw fault
          }
          if (closeFailed) throw closeFault
        },
      })
    }
  }
  return transaction
}

export function _m_nativeInventoryList(_self: InventoryOwnership, 
  ownerId: string,
  entries: readonly InventoryEntry[],
  records: ReadonlyMap<string, ItemRecord> = _self.items,
  goldOwners: ReadonlySet<string> = _self.nativeGoldOwners,
): boolean {
  return (
    goldOwners.has(ownerId) ||
    entries.some(entry => {
      const record = records.get(entry.id)
      return !!record && _self.nativeRecord(record)
    })
  )
}

export function _m_compactInventoryList(_self: InventoryOwnership, 
  ownerId: string,
  entries: readonly InventoryEntry[],
  records: ReadonlyMap<string, ItemRecord> = _self.items,
  goldOwners: ReadonlySet<string> = _self.nativeGoldOwners,
  draft?: ScriptTransactionDraft,
): InventoryEntry[] {
  const source = _self._p_noteSourceNativeDensity(ownerId, records, draft)
  return entries.map((entry, slot) => {
    const record = records.get(entry.id)
    if (
      !record ||
      (entry.slot !== slot &&
        !goldOwners.has(ownerId) &&
        !record.movable &&
        !_self.nativeRecord(record) &&
        !source?.rows.some(row => row.record === record) &&
        !(record.dynamicGold && record.mutableGold && _self.goldReview?.(record.entity) === true))
    )
      throw new Error('Native list normalization would move an immutable item')
    return { id: entry.id, slot }
  })
}

export function _m_nativeItemSourceProjection(_self: InventoryOwnership, entity: ItemEntity): {
  readonly parent: string | null
  readonly inventoryLocation: number
  readonly location: Position
  readonly offset: Position
  readonly flags: readonly string[]
} | null {
  const record =
    _self.items.get(entity.sourcePath) ?? _self.nativeItemRecords.get(entity) ?? _self._p_ammoPhysicalRecords.get(entity)
  if (
    !record ||
    record.entity !== entity ||
    !(
      (record.nativeItem && _self.nativeItemRecords.get(entity) === record) ||
      (record.mutableGold && _self.originalGoldGrid && _self.goldReview) ||
      _self._p_ammoPhysicalRecord(record) ||
      (equipmentApply(equipmentWeakGet, _self._p_sourceEquipment, [entity]) as SourceEquipmentBinding | undefined)
        ?.record === record
    )
  )
    return null
  const destroyed = _self.destroyed.get(entity.sourcePath),
    parent = destroyed
      ? null
      : _self.nativeItemParents.has(entity.sourcePath)
        ? _self.nativeItemParents.get(entity.sourcePath)!
        : record.initialOwner
  const pose = _self.nativeItemPoses.get(entity.sourcePath) ?? _self.birthNativePose(record)
  const flags = record.initialBaseFlags!.filter(
    flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'),
  )
  if (destroyed) flags.push('Destroyed')
  else if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
  return Object.freeze({
    parent,
    inventoryLocation: destroyed
      ? -1
      : record.mutableGold
        ? (_self.nativeGoldLocations.get(entity.sourcePath) ?? record.invLocation)
        : (_self.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid ?? record.invLocation),
    location: Object.freeze([...pose.location]) as unknown as Position,
    offset: Object.freeze([...pose.offset]) as unknown as Position,
    flags: Object.freeze(flags),
  })
}

export function _m_nativeOwnerSourceProjection(_self: InventoryOwnership, entity: AuthorityEntity): NativeOwnerSourceProjection | null {
  const owner = _self.owners.get(entity.sourcePath) ?? _self.retainedContainers.get(entity.sourcePath)
  if (
    !owner ||
    owner.entity !== entity ||
    owner.component !== componentOf(entity) ||
    entity.map.entityManager.entities.get(entity.id) !== entity
  )
    return null
  const source = _self.ownerInventoryProjections.get(entity.sourcePath)
  if (!source) return null
  if (
    owner.component.inventory !== source.inventory ||
    owner.component.inventoryIndex !== source.projection.inventoryIndex ||
    JSON.stringify(owner.component.inventory) !== JSON.stringify(source.projection.inventory)
  )
    throw new Error('Native owner inventory projection changed')
  return source.projection
}

export function _m_nativeContainerRecord(_self: InventoryOwnership, entity: ContainerEntity): NativeContainerRecord {
  if (!_self.nativeContainerProfile) throw new Error('Native Container source profile is unavailable')
  assertAuthorityContainerBirths(_self.nativeContainerProfile, _self)
  if (
    _self.nativeContainerRecords.has(entity) ||
    _self.nativeContainerProfile.reviewContainer(entity) !== true ||
    entity.base.type !== 'Container' ||
    !entity.sourcePath ||
    !sameAuthorityWorld(_self.bindingMap, entity.map) ||
    !_self.nativeGroundPositionValid(position(entity), entity.map) ||
    !Object.hasOwn(entity.container, 'inventory') ||
    !Array.isArray(entity.container.inventory) ||
    entity.container.inventory.length ||
    entity.container.inventoryIndex !== 0 ||
    entity.container.inventorySource !== 0 ||
    entity.base.flags.hasAny(['Inventory', 'Destroyed'])
  )
    throw new Error('Unreviewed native Container allocation')
  const record = Object.freeze({
    initialMap: entity.map,
    entity,
    component: entity.container,
    entries: Object.freeze([]),
    usableContainer: true,
    inventorySource: 0,
    dynamicOwner: true,
    initialBaseFlags: Object.freeze([...entity.base.flags]),
    initialLocation: Object.freeze(position(entity)),
    initialOffset: Object.freeze([entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]),
  }) as unknown as NativeContainerRecord
  _self.nativeContainerRecords.set(entity, record)
  return record
}

export function _m_assertNativeScriptContainer(_self: InventoryOwnership, entity: AuthorityEntity, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const candidate = _self.candidates.get(draft),
      id = entity.sourcePath,
      owner = candidate?.owners.get(id),
      state = candidate?.snapshot.nativeOwners?.find(row => row.id === id)
    if (
      !candidate ||
      !owner ||
      owner.entity !== entity ||
      entity.base.type !== 'Container' ||
      _self.nativeContainerRecords.get(entity) !== owner ||
      !state ||
      state.destroyed ||
      !sameAuthorityWorld(_self.bindingMap, entity.map) ||
      !_self.nativeContainerRecordCurrent(owner as NativeContainerRecord)
    )
      throw new Error('Actual pending native Container script target required')
  })
}

export function _m_isNativeContainerOwner(_self: InventoryOwnership, id: string, universe?: GoldOwnershipUniverse): boolean {
  const proof =
    universe?.nativeOwners === undefined ? undefined : _self.nativeOwnerUniverses.get(universe.nativeOwners)
  if (universe?.nativeOwners !== undefined && !proof) throw new Error('Unreviewed native Container universe')
  // A restore universe is prepared before its registry is installed. Its
  // private active/owner allocation joins are valid here; the complete
  // installed-registry proof remains the ownership participant's boundary.
  if (proof && universe?.owners !== proof.owners) throw new Error('Native Container owner universe changed')
  const owner = (universe?.owners ?? _self.owners).get(id)
  return (
    !!owner &&
    _self.nativeContainerRecords.get(owner.entity) === owner &&
    (proof
      ? proof.active.get(id) === owner && proof.registry.get(owner.entity.id) === owner.entity
      : _self.owners.get(id) === owner && _self.nativeOwnerStates.has(id)) &&
    _self.nativeContainerRecordCurrent(owner as NativeContainerRecord)
  )
}

export function _m_stageNativeGoldContainerRecipient(_self: InventoryOwnership, id: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const candidate = _self.candidate(draft),
      owner = candidate.owners.get(id),
      state = candidate.snapshot.nativeOwners?.find(row => row.id === id)
    if (
      !_self.originalGoldGrid ||
      !owner ||
      _self.nativeContainerRecords.get(owner.entity) !== owner ||
      !state ||
      state.destroyed ||
      !_self.nativeContainerRecordCurrent(owner as NativeContainerRecord)
    )
      throw new Error('Unreviewed native Gold Container recipient')
    if (!candidate.originalGoldRecipients.has(id)) {
      candidate.originalGoldRecipients.add(id)
      candidate.inventoryChanged = true
    }
  })
}

export function _m_nativeContainerSourceProjection(_self: InventoryOwnership, entity: AuthorityEntity): Readonly<{
  active: boolean
  destroyed: boolean
  location: Position
  offset: Position
  flags: readonly string[]
  inventory: readonly InventoryEntry[]
  inventoryIndex: number
}> | null {
  const record = _self.nativeContainerRecords.get(entity),
    id = entity.sourcePath
  if (
    !record ||
    record.entity !== entity ||
    _self.retainedContainers.get(id) !== record ||
    entity.map.entityManager.entities.get(entity.id) !== entity
  )
    return null
  const active = _self.owners.get(id) === record,
    state = _self.nativeOwnerStates.get(id),
    inventory = _self.nativeOwnerSourceProjection(entity)
  if (active !== !!state || !inventory) throw new Error('Native Container projection is unavailable')
  const flags = record.initialBaseFlags.filter(flag => flag !== 'Destroyed')
  if (state?.destroyed) flags.push('Destroyed')
  return Object.freeze({
    active,
    destroyed: state?.destroyed ?? false,
    location: Object.freeze([...record.initialLocation]) as unknown as Position,
    offset: Object.freeze([...record.initialOffset]) as unknown as Position,
    flags: Object.freeze(flags),
    inventory: inventory.inventory,
    inventoryIndex: inventory.inventoryIndex,
  })
}

export function _m_stageOwnerBirth(_self: InventoryOwnership, record: NativeContainerRecord, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const candidate = _self.candidate(draft),
      id = record.entity.sourcePath
    if (
      !_self.nativeContainerRecordCurrent(record) ||
      candidate.owners.has(id) ||
      !candidate.snapshot.nativeOwners ||
      candidate.snapshot.nativeOwners.some(row => row.id === id)
    )
      throw new Error('Duplicate or unreviewed native Container birth')
    candidate.owners.set(id, record)
    candidate.snapshot.owners.push({ id, inventoryIndex: 0, items: [] })
    candidate.snapshot.nativeOwners.push({ id, destroyed: false })
    candidate.inventoryChanged = true
  })
}

export function _m_stageOwnerDestruction(_self: InventoryOwnership, id: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const candidate = _self.candidate(draft),
      owner = candidate.owners.get(id),
      row = candidate.snapshot.owners.find(row => row.id === id),
      index = candidate.snapshot.nativeOwners?.findIndex(row => row.id === id) ?? -1
    if (
      !owner ||
      _self.nativeContainerRecords.get(owner.entity) !== owner ||
      !_self.nativeContainerRecordCurrent(owner as NativeContainerRecord) ||
      index < 0 ||
      candidate.snapshot.nativeOwners![index]!.destroyed ||
      !row ||
      row.inventoryIndex !== 0 ||
      row.items.length
    )
      throw new Error('Native Container destruction requires an empty live source owner')
    const entity = owner.entity,
      offset = entity.base.offset
    if (!offset) throw new Error('Native Container destruction has no source spatial offset')
    const pose = {
      map: entity.map,
      location: position(entity),
      offset: [offset.x, offset.y] as Position,
      parent: null,
      inventory: false,
      off: draft.objectIsOff(id),
    }
    const from = captureAuthorityItemSpatialState(entity, { ...pose, destroyed: false })
    candidate.snapshot.nativeOwners![index] = { id, destroyed: true }
    candidate.inventoryChanged = true
    _self.itemSpatialOperations.append(draft, {
      kind: 'destroy',
      actor: entity,
      from,
      to: captureAuthorityItemSpatialState(entity, { ...pose, destroyed: true }),
    })
  })
}

export function _m_prepareNativeOwnerUniverse(_self: InventoryOwnership, 
  active: readonly NativeContainerRecord[],
  retained: readonly NativeContainerRecord[],
  baseUniverse?: GoldOwnershipUniverse,
  registry: ReadonlyMap<string, Entity> = _self.bindingMap.entityManager.entities as unknown as ReadonlyMap<
    string,
    Entity
  >,
): GoldOwnershipUniverse {
  const capture = (rows: readonly NativeContainerRecord[]) => {
    if (!Array.isArray(rows) || rows.length > 65536) throw new Error('Invalid retained native Container partition')
    const result = new Map<string, NativeContainerRecord>()
    for (const record of rows) {
      const id = record?.entity.sourcePath
      if (!id || result.has(id) || !_self.nativeContainerRecordCurrent(record))
        throw new Error('Unminted retained native Container record')
      result.set(id, record)
    }
    return result
  }
  const activeOwners = capture(active),
    retainedOwners = capture(retained)
  if (
    [...activeOwners].some(([id, record]) => retainedOwners.get(id) !== record) ||
    [..._self.retainedContainers].some(([id, record]) => retainedOwners.get(id) !== record)
  )
    throw new Error('Retained native Container identity was omitted')
  const owners = new Map(
    [...(baseUniverse?.owners ?? _self.owners)].filter(
      ([, record]) => _self.nativeContainerRecords.get(record.entity) !== record,
    ),
  )
  for (const [id, record] of activeOwners) {
    if (owners.has(id)) throw new Error('Native Container conflicts with fixed owner')
    owners.set(id, record)
  }
  const token = Object.freeze({}),
    candidateRegistry = registry as unknown as ReadonlyMap<string, AuthorityEntity>,
    ownerRows = [...owners],
    retainedRows = [...retainedOwners],
    activeRows = [...activeOwners]
  const exact = <T>(value: ReadonlyMap<string, T>, rows: readonly (readonly [string, T])[]) =>
    value.size === rows.length &&
    [...value].every(([id, row], index) => id === rows[index]![0] && row === rows[index]![1])
  const rostersCurrent = () =>
    exact(owners, ownerRows) && exact(retainedOwners, retainedRows) && exact(activeOwners, activeRows)
  const checkMembers = () => {
    for (const [id, record] of retainedOwners)
      if (
        record.entity.sourcePath !== id ||
        candidateRegistry.get(record.entity.id) !== record.entity ||
        !_self.nativeContainerRecordCurrent(record)
      )
        throw new Error('Retained native Container allocation changed')
  }
  const proof: NativeOwnerUniverseProof = {
    active: activeOwners,
    retained: retainedOwners,
    owners,
    registry: candidateRegistry,
    checkPrepared: () => {
      if (!rostersCurrent()) throw new Error('Native Container candidate registry changed')
      checkMembers()
    },
    check: () => {
      if (!rostersCurrent() || _self.bindingMap.entityManager.entities !== candidateRegistry)
        throw new Error('Native Container candidate registry changed')
      checkMembers()
    },
  }
  _self.nativeOwnerUniverses.set(token, proof)
  return {
    ...baseUniverse,
    records: baseUniverse?.records ?? _self.items,
    retained: baseUniverse?.retained ?? _self.items,
    owners,
    nativeOwners: token,
  }
}
