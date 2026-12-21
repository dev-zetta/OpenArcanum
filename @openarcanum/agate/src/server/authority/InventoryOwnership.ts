import { authorityProfile } from '../../shared/profiler/runtime'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type AuthorityAmmo from './AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from './AuthorityAmmo'
import type { OriginalAmmoPhysicalConstruction } from './OriginalAmmoSource'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapForEach,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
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
} from './AuthorityTypes'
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
} from './AuthorityRawPlanningData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { ContainerPolicy } from './ContainerInteractions'
import Location from '../../shared/Location'
import Vec2 from '../../shared/misc/Vec2'
import GameMap from '../../shared/map/GameMap'
import Sector from '../../shared/map/Sector'
import { SectorGrid } from '../../shared/map/SectorGrid'
import SectorCache, { hasSectorCacheNativeMissMetadata } from '../../shared/map/SectorCache'
import { channel, Channel } from 'node:diagnostics_channel'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import {
  authorityEntities,
  authorityMaps,
  activeAuthorityMap,
  sameAuthorityWorld,
  authorityMapId,
} from './AuthorityWorldScope'
import { carryingState, type CarryingState } from '../../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../../shared/equipment/Equipment'
import Flags from '../../shared/Flags'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import AuthoritySectorPlacement, { type SectorPlacementTransaction } from './AuthoritySectorPlacement'
import type { OriginalStartingClothing } from './OriginalStartingInventory'
import {
  captureOriginalItemIdentification,
  originalItemIdentificationFlags,
  validateOriginalItemIdentification,
  type OriginalItemIdentificationProfile,
} from './OriginalItemIdentification'
import {
  originalInventorySpecialLocation,
  originalInventoryItemWeight,
  OriginalInventoryLayoutReview,
  withOriginalInventoryLayoutReview,
} from '../trade/OriginalInventoryGrid'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from './AuthorityContainerBirths'
import {
  assertAuthorityItemLifecycleTransactions,
  coordinateAuthorityItemLifecycleDraft,
} from './AuthorityItemTransactions'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentOwnershipRestore } from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcScriptMovementRoot } from './AuthorityOriginalNpcScriptMovement'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContentBindings,
} from './OriginalNpcEquipmentContent'
import type { ContainerEntity } from './AuthorityTypes'
import type { AuthoritySpatialPose } from './AuthoritySpatialOperations'
import OwnedGroundOrder from './OwnedGroundOrder'
import AuthorityItemSpatialOperations, {
  captureAuthorityItemSpatialState,
  captureAuthorityItemSpatialPlan,
  type AuthorityItemSpatialKind,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
  type AuthorityItemSpatialState,
} from './AuthorityItemSpatialOperations'
import {
  actualAmmoPhysicalMethods,
  componentOf,
  copyEntries,
  entitiesOf,
  equipmentApply,
  equipmentFreeze,
  equipmentMap,
  equipmentMapGet,
  equipmentMapSize,
  equipmentWeakGet,
  equipmentWeakMap,
  equipmentWeakSet,
  hasKeyRing,
  keyMatchesLock,
  npcPickupAggregate,
  npcPickupDefine,
  npcPickupDeref,
  npcPickupDescriptor,
  npcPickupError,
  npcPickupHasOwn,
  npcPickupIsProxy,
  npcPickupIterator,
  npcPickupIteratorKey,
  originalEquipmentSpatialAppend,
  selectionSame,
  validKeyId,
  validateOwnership,
  weightIdentity,
  type AmmoGeneratedConstruction,
  type CarryingMembership,
  type CarryingRosterSlot,
  type InventoryOriginalNpcEquipmentExpected,
  type InventoryOriginalNpcEquipmentRestoreContext,
  type InventoryOriginalNpcEquipmentSelection,
  type InventoryOriginalNpcEquipmentSelectionDiagnostics,
  type NativeEquipmentProjection,
  type NativeEquipmentRemoval,
  type NativePublicationCensus,
  type NativePublicationReview,
  type OwnershipValidationCensus,
  type SourceEquipmentBinding,
  type SourceNativeDensity,
} from './inventory-ownership/support-1'
import {
  initialAmmoCaches,
  initialAmmoField,
  ownerSourceProjection,
  ownershipBindings,
  type ActorInventory,
  type DestroyedItemState,
  type DestructionDrop,
  type ForcedRemovalToken,
  type GeneratedItemSourceAllocation,
  type GeneratedOwnerRecord,
  type GeneratedOwnershipGroup,
  type GeneratedOwnershipUniverse,
  type GeneratedUniverseProof,
  type GoldOwnershipUniverse,
  type InitialAmmoItem,
  type InitialAmmoOwner,
  type InventoryItem,
  type InventoryNpcPickupSupplierReview,
  type ItemRecord,
  type NativeContainerOwnerState,
  type NativeContainerRecord,
  type NativeDropTarget,
  type NativeItemPose,
  type NativeItemUniverseProof,
  type NativeOwnerSourceProjection,
  type NativeOwnerUniverseProof,
  type NpcPickupNativeBinding,
  type OwnerRecord,
  type OwnershipCandidate,
  type OwnershipOptions,
  type OwnershipSnapshot,
  type OwnershipTransaction,
  type Placement,
  type ReviewedCarriedArmor,
  type ReviewedUnlistedInventoryItem,
} from './inventory-ownership/support-2'
import {
  _m__p_versionedTransaction as __p_versionedTransactionImpl,
  _m_bindIdentificationProfile as _bindIdentificationProfileImpl,
  _m_identificationIdentityMatches as _identificationIdentityMatchesImpl,
  _m_captureIdentification as _captureIdentificationImpl,
  _m_enrollIdentification as _enrollIdentificationImpl,
  _m_itemFlagsForIdentity as _itemFlagsForIdentityImpl,
  _m_itemIdentity as _itemIdentityImpl,
  _m_bindOriginalItemGrid as _bindOriginalItemGridImpl,
  _m_readOriginalItemGridSource as _readOriginalItemGridSourceImpl,
  _m_captureOriginalItemGrid as _captureOriginalItemGridImpl,
  _m_enrollOriginalItemGrid as _enrollOriginalItemGridImpl,
  _m_checkOriginalItemLocation as _checkOriginalItemLocationImpl,
  _m_checkOriginalItemGrid as _checkOriginalItemGridImpl,
  _m_stageInventoryLocations as _stageInventoryLocationsImpl,
  _m_identifyItems as _identifyItemsImpl,
  _m_captureUnlistedItems as _captureUnlistedItemsImpl,
  _m_prepareGeneratedUniverse as _prepareGeneratedUniverseImpl,
  _m__p_prepareGeneratedItemSourceEnrollment as __p_prepareGeneratedItemSourceEnrollmentImpl,
  _m_captureGeneratedGroup as _captureGeneratedGroupImpl,
  _m_bindCarriedArmor as _bindCarriedArmorImpl,
  _m_bindNativeItemProfile as _bindNativeItemProfileImpl,
  _m_enrollOriginalNpcEquipment as _enrollOriginalNpcEquipmentImpl,
  _m__p_sourceEquipmentRecord as __p_sourceEquipmentRecordImpl,
  _m__p_sourceEquipmentContext as __p_sourceEquipmentContextImpl,
  _m__p_compactEquipmentInventory as __p_compactEquipmentInventoryImpl,
  _m__p_noteSourceNativeDensity as __p_noteSourceNativeDensityImpl,
  _m__p_checkSourceNativeDensity as __p_checkSourceNativeDensityImpl,
  _m__p_sourceDraftIntent as __p_sourceDraftIntentImpl,
  _m_prepareOriginalNpcEquipmentRestore as _prepareOriginalNpcEquipmentRestoreImpl,
  _m_nativeInventoryList as _nativeInventoryListImpl,
  _m_compactInventoryList as _compactInventoryListImpl,
  _m_nativeItemSourceProjection as _nativeItemSourceProjectionImpl,
  _m_nativeOwnerSourceProjection as _nativeOwnerSourceProjectionImpl,
  _m_nativeContainerRecord as _nativeContainerRecordImpl,
  _m_assertNativeScriptContainer as _assertNativeScriptContainerImpl,
  _m_isNativeContainerOwner as _isNativeContainerOwnerImpl,
  _m_stageNativeGoldContainerRecipient as _stageNativeGoldContainerRecipientImpl,
  _m_nativeContainerSourceProjection as _nativeContainerSourceProjectionImpl,
  _m_stageOwnerBirth as _stageOwnerBirthImpl,
  _m_stageOwnerDestruction as _stageOwnerDestructionImpl,
  _m_prepareNativeOwnerUniverse as _prepareNativeOwnerUniverseImpl,
} from './inventory-ownership/methods-1'
import {
  _m_prepareNativeOwnerDraft as _prepareNativeOwnerDraftImpl,
  _m_nativeItemRecord as _nativeItemRecordImpl,
  _m_releaseNativeItemRecord as _releaseNativeItemRecordImpl,
  _m_stageItemBirth as _stageItemBirthImpl,
  _m_prepareNativeItemUniverse as _prepareNativeItemUniverseImpl,
  _m__p_ammoPhysicalRecord as __p_ammoPhysicalRecordImpl,
  _m__p_prepareAmmoPhysical as __p_prepareAmmoPhysicalImpl,
  _m_nativePlanningAmmo as _nativePlanningAmmoImpl,
  _m_bindAmmoProfile as _bindAmmoProfileImpl,
  _m_bindGoldProfile as _bindGoldProfileImpl,
  _m_bindOriginalGoldGrid as _bindOriginalGoldGridImpl,
  _m_stageOriginalGoldRecipient as _stageOriginalGoldRecipientImpl,
  _m_goldRecord as _goldRecordImpl,
  _m_stageGoldBirth as _stageGoldBirthImpl,
  _m_inventoryOwnerView as _inventoryOwnerViewImpl,
  _m_nativeOwnerWeight as _nativeOwnerWeightImpl,
  _m_readNativePlanningHeld as _readNativePlanningHeldImpl,
  _m_readNativePlanningItemParent as _readNativePlanningItemParentImpl,
  _m_captureOriginalNpcEquipmentSelection as _captureOriginalNpcEquipmentSelectionImpl,
  _m_sourcePcDamageWearFingerprint as _sourcePcDamageWearFingerprintImpl,
  _m_stageGoldTransfer as _stageGoldTransferImpl,
  _m_stageNativeGoldInsertion as _stageNativeGoldInsertionImpl,
  _m_rawSnapshot as _rawSnapshotImpl,
  _m_baselineCheck as _baselineCheckImpl,
  _m_candidate as _candidateImpl,
  _m_readOriginalNpcEquipmentSpatialPlan as _readOriginalNpcEquipmentSpatialPlanImpl,
  _m_stagePrototypeBirthSpatial as _stagePrototypeBirthSpatialImpl,
  _m_itemSpatialState as _itemSpatialStateImpl,
  _m_itemSpatialBefore as _itemSpatialBeforeImpl,
  _m_appendItemSpatial as _appendItemSpatialImpl,
  _m_coordinateItemDraft as _coordinateItemDraftImpl,
  _m_goldInsertionCode as _goldInsertionCodeImpl,
  _m_finalizeDraft as _finalizeDraftImpl,
  _m_bindDestructionProfile as _bindDestructionProfileImpl,
  _m_liveItem as _liveItemImpl,
  _m_itemView as _itemViewImpl,
  _m_inventoryNames as _inventoryNamesImpl,
  _m_findNamedOwnedItem as _findNamedOwnedItemImpl,
  _m_removeForDestruction as _removeForDestructionImpl,
  _m__p_equipmentOwner as __p_equipmentOwnerImpl,
} from './inventory-ownership/methods-2'
import {
  _m_stageOriginalNpcEquipmentRemoval as _stageOriginalNpcEquipmentRemovalImpl,
  _m__p_stageEquipmentRemoval as __p_stageEquipmentRemovalImpl,
  _m_stageOriginalNpcEquipmentInsertion as _stageOriginalNpcEquipmentInsertionImpl,
  _m__p_stageEquipmentInsertion as __p_stageEquipmentInsertionImpl,
  _m__p_checkEquipmentLocation as __p_checkEquipmentLocationImpl,
  _m__p_npcPickupItemsTransaction as __p_npcPickupItemsTransactionImpl,
  _m__p_equipmentTransaction as __p_equipmentTransactionImpl,
  _m__p_stageForcedRemoval as __p_stageForcedRemovalImpl,
  _m_finishDrop as _finishDropImpl,
  _m_finishPickedItemDrop as _finishPickedItemDropImpl,
  _m_stageItemPickup as _stageItemPickupImpl,
  _m_stageItemInsertion as _stageItemInsertionImpl,
  _m_finishDestruction as _finishDestructionImpl,
  _m_actorInventory as _actorInventoryImpl,
  _m__p_committedActorInventory as __p_committedActorInventoryImpl,
  _m_weightOf as _weightOfImpl,
  _m_assertNpcPickupNativeMembership as _assertNpcPickupNativeMembershipImpl,
  _m_readNpcPickupNativeWeight as _readNpcPickupNativeWeightImpl,
  _m_privateItems as _privateItemsImpl,
  _m_checkIncomingWeight as _checkIncomingWeightImpl,
  _m_equipmentSupported as _equipmentSupportedImpl,
  _m_groundSupported as _groundSupportedImpl,
  _m_groundPositionValid as _groundPositionValidImpl,
  _m_groundItems as _groundItemsImpl,
  _m_groundTarget as _groundTargetImpl,
  _m__p_preparePlacements as __p_preparePlacementsImpl,
  _m_stagePlacementSectors as _stagePlacementSectorsImpl,
  _m_prepareNativeOwnerPresence as _prepareNativeOwnerPresenceImpl,
  _m_drop as _dropImpl,
  _m_pickup as _pickupImpl,
  _m_directGroundSpatialPlan as _directGroundSpatialPlanImpl,
  _m_transferGround as _transferGroundImpl,
  _m_keySupported as _keySupportedImpl,
  _m_hasKey as _hasKeyImpl,
  _m_canEverUseKey as _canEverUseKeyImpl,
  _m_transfer as _transferImpl,
  _m_withNativePublicationCensus as _withNativePublicationCensusImpl,
  _m_validateCurrent as _validateCurrentImpl,
} from './inventory-ownership/methods-3'
import {
  _m__p_validateCurrentAndInventory as __p_validateCurrentAndInventoryImpl,
  _m_validateCheckpointWeight as _validateCheckpointWeightImpl,
  _m__p_validateSavedCheckpointWeight as __p_validateSavedCheckpointWeightImpl,
  _m__p_validateCheckpointEquipment as __p_validateCheckpointEquipmentImpl,
  _m__p_validateCheckpointEquipmentBody as __p_validateCheckpointEquipmentBodyImpl,
  _m_clear as _clearImpl,
} from './inventory-ownership/methods-4'
export {
  keyMatchesLock,
  prepareExactWrites,
  prepareOwnWrites,
  validateOwnership,
  type InventoryOriginalNpcEquipmentExpected,
  type InventoryOriginalNpcEquipmentRestoreContext,
  type InventoryOriginalNpcEquipmentSelection,
  type InventoryOriginalNpcEquipmentSelectionDiagnostics,
  type NativePublicationCensus,
} from './inventory-ownership/support-1'
export {
  assertInventoryOwnershipBindings,
  readInventoryOwnershipFinalizedDraftTerrainFlags,
  readInventoryOwnershipRestoreItemMembership,
  readInventoryOwnershipRestoreWeightSelection,
  readOwnershipTerrainFlags,
  readSelectedOwnershipTerrainFlags,
  type ActorInventory,
  type DestroyedItemState,
  type DestructionDrop,
  type ForcedRemovalToken,
  type GeneratedOwnershipGroup,
  type GeneratedOwnershipUniverse,
  type GoldOwnershipUniverse,
  type GroundItem,
  type InventoryItem,
  type InventoryNpcPickupSupplierReview,
  type ItemRecord,
  type ItemResult,
  type NativeContainerOwnerState,
  type NativeContainerRecord,
  type NativeDropTarget,
  type NativeItemPose,
  type NativeOwnerSourceProjection,
  type OwnerRecord,
  type OwnershipItemView,
  type OwnershipOptions,
  type OwnershipOwnerView,
  type OwnershipRestoreWeightSelection,
  type OwnershipSnapshot,
  type OwnershipTerrainFlagTransition,
  type OwnershipTerrainFlagView,
  type OwnershipTerrainFlags,
  type OwnershipTransaction,
  type ReviewedCarriedArmor,
  type ReviewedUnlistedInventoryItem,
} from './inventory-ownership/support-2'

export default class InventoryOwnership {
  readonly _p_nativePublicationReviews = new WeakMap<NativePublicationCensus, NativePublicationReview>()
  readonly _p_committedCarryingRoster: CarryingRosterSlot = {}
  readonly _p_quarantineCarryingRoster: CarryingMembership = {}
  readonly _p_selectionDiagnostics = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 }
  _p_equipmentCurrent = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
  _p_equipmentDrafts = new equipmentWeakMap<ScriptTransactionDraft, Map<ItemEntity, NativeEquipmentProjection>>()
  _p_equipmentRemovals = new equipmentWeakMap<ForcedRemovalToken, NativeEquipmentRemoval>()
  _p_sourceEquipment = new equipmentWeakMap<ItemEntity, SourceEquipmentBinding>()
  _p_sourceEquipmentOwners = new equipmentMap<string, AuthorityEntity>()
  _p_equipmentSelectionProviders = new equipmentWeakMap<AuthorityEntity, readonly (readonly [PropertyKey, unknown])[]>()
  _p_equipmentGeneratedInputs = new equipmentWeakMap<GeneratedOwnerRecord, GeneratedOwnershipGroup>()
  _p_equipmentSelectionNested = new equipmentWeakMap<
    AuthorityEntity,
    Readonly<{
      armor: readonly (readonly [unknown, unknown])[]
      quarantine: readonly (readonly [ReviewedUnlistedInventoryItem, unknown])[]
    }>
  >()
  _p_sourceNativeDensity = new equipmentWeakMap<ScriptTransactionDraft, Map<string, SourceNativeDensity>>()
  _p_npcPickupNativeBinding: NpcPickupNativeBinding | undefined
  _p_npcPickupNativeReading = false
  readonly _p_npcPickupInitialRecords = new equipmentWeakMap<ItemEntity, ItemRecord>()
  readonly _p_reviewedGroundEquipment: WeakSet<ItemEntity>
  readonly bindingMap: AuthorityMap
  get map(): AuthorityMap {
    return activeAuthorityMap(this.bindingMap)
  }
  get multipleMaps(): boolean {
    return authorityMaps(this.bindingMap).length > 1
  }
  declare actor: ActorEntity
  declare containerPolicy: (entity: AuthorityEntity) => ContainerPolicy
  declare canTakeFrom: (entity: AuthorityEntity) => boolean
  declare canAccessContainer: (entity: AuthorityEntity, actor: AuthorityEntity) => ContainerPolicy
  declare owners: Map<string, OwnerRecord>
  declare items: Map<string, ItemRecord>
  declare invalidBaseline: boolean
  declare standaloneKeys: boolean
  declare movableCount: number
  declare getCarryCapacity: (() => number | null) | undefined
  readonly equipmentItems: ReadonlySet<string>
  readonly isEquipped: (id: string) => boolean
  readonly prepareGroundReferences?: (plan: AuthorityItemSpatialPlan) => PreparedScriptParticipant
  destroyed = new Map<string, DestroyedItemState>()
  readonly candidates = new WeakMap<ScriptTransactionDraft, OwnershipCandidate>()
  readonly _p_nativePlanningCandidates = this.candidates
  readonly itemSpatialOperations = new AuthorityItemSpatialOperations()
  readonly _p_originalNpcEquipmentSpatialOperations = this.itemSpatialOperations
  readonly destroyable = new Set<string>()
  destructionReview?: (entity: ItemEntity) => boolean
  destructionProfileBound = false
  _p_ammoPhysicalOwner: WeakRef<AuthorityAmmo> | null = null
  readonly _p_ammoPhysicalRecords = new WeakMap<ItemEntity, ItemRecord>()
  readonly _p_initialAmmoItems = new equipmentWeakMap<ItemEntity, InitialAmmoItem>()
  readonly _p_initialAmmoOwners = new equipmentWeakMap<AuthorityEntity, InitialAmmoOwner>()
  ammoReview?: (entity: ItemEntity) => boolean
  ammoQuantity?: (id: string, draft: ScriptTransactionDraft) => number
  ammoWeight?: (
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
    universe?: GoldOwnershipUniverse,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ) => number
  ammoRemoved?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void
  goldReview?: (entity: ItemEntity) => boolean
  goldQuantity?: (id: string, draft: ScriptTransactionDraft) => number
  goldRemoved?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void
  nativeItemReview?: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean
  nativeItemWeight?: (
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    metadataReview?: InventoryNpcPickupSupplierReview,
  ) => number
  readonly nativeItemRecords = new WeakMap<ItemEntity, ItemRecord>()
  readonly nativeItemUniverses = new WeakMap<object, NativeItemUniverseProof>()
  nativeContainerProfile?: AuthorityContainerBirths
  readonly nativeContainerRecords = new WeakMap<AuthorityEntity, NativeContainerRecord>()
  readonly nativeOwnerUniverses = new WeakMap<object, NativeOwnerUniverseProof>()
  retainedContainers = new Map<string, NativeContainerRecord>()
  nativeOwnerStates = new Map<string, NativeContainerOwnerState>()
  readonly removalTokens = new WeakMap<
    ForcedRemovalToken,
    { draft: ScriptTransactionDraft; record: ItemRecord; used: boolean }
  >()
  nativeItemPoses = new Map<string, NativeItemPose>()
  nativeItemParents = new Map<string, string | null>()
  ownerInventoryProjections = new Map<
    string,
    { readonly inventory: readonly InventoryEntry[]; readonly projection: NativeOwnerSourceProjection }
  >()
  readonly fixedItems = new Map<string, ItemRecord>()
  readonly fixedOwners = new Map<string, OwnerRecord>()
  generatedGroups = new Map<string, GeneratedOwnerRecord>()
  activeGenerated = new Set<string>()
  readonly generatedUniverses = new WeakMap<object, GeneratedUniverseProof>()
  originalGoldGrid = false
  nativeGoldLocations = new Map<string, number>()
  nativeGoldOwners = new Set<string>()
  fixedNativeGoldOwners = new Set<string>()
  validateOriginalGrid?: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners?: ReadonlyMap<string, OwnerRecord>,
  ) => void
  readonly carriedArmor = new Map<string, () => number>()
  identificationReview?: (entity: ItemEntity) => readonly string[] | null
  readonly identificationProfiles = new WeakMap<ItemEntity, OriginalItemIdentificationProfile>()
  readonly identificationFlagObjects = new WeakMap<ItemEntity, ItemComponent['flags']>()
  readonly identificationIdentities = new WeakMap<
    ItemEntity,
    {
      id: string
      sourcePath: string
      base: ItemEntity['base']
      item: ItemEntity['item']
      prototype: number
      map: AuthorityMap
    }
  >()
  identifiedItems = new Map<string, boolean>()
  originalItemGridReview?: (entity: ItemEntity) => number | null
  validateOriginalItemGrid?: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord>,
  ) => void
  readonly _p_generatedItemSourceAllocations = new equipmentWeakMap<ItemEntity, GeneratedItemSourceAllocation>()
  readonly originalItemGridProfiles = new WeakMap<
    ItemEntity,
    {
      readonly location: number
      readonly id: string
      readonly sourcePath: string
      readonly base: ItemEntity['base']
      readonly item: ItemComponent
      readonly prototype: number
      readonly map: AuthorityMap
    }
  >()
  originalItemLocations = new Map<string, number>()
  readonly quarantinedItems: readonly ReviewedUnlistedInventoryItem[]
  readonly quarantineCensusReviews = new WeakMap<
    ReviewedUnlistedInventoryItem,
    (census: OwnershipValidationCensus, sourceReview: boolean) => void
  >()
  ownedGroundOrder?: OwnedGroundOrder
  lifecycleRevision = 0
  _p_mutationVersion = 0
  get mutationVersion(): number {
    return this._p_mutationVersion
  }

  _p_versionedTransaction(transaction: OwnershipTransaction) {
    return __p_versionedTransactionImpl(this, transaction)
  }

  bindOwnedGroundOrder(order: OwnedGroundOrder): void {
    if (this.ownedGroundOrder || !(order instanceof OwnedGroundOrder) || order.ownership !== this)
      throw new Error('Owned ground order must bind once to its ownership service')
    this.ownedGroundOrder = order
    order.validateCurrent()
    this._p_mutationVersion++
  }

  /** Immutable source admission only. This callback must prove the supplied
   * baseline against original content, not copy whichever flags happen to be
   * present. Later item births use the same captured source profile. */
  bindIdentificationProfile(review: (entity: ItemEntity) => readonly string[] | null) {
    return _bindIdentificationProfileImpl(this, review)
  }
  readIdentificationSource(
    review: (entity: ItemEntity) => readonly string[] | null,
    entity: ItemEntity,
  ): readonly string[] | null {
    const value = review(entity)
    if (value && ['object', 'function'].includes(typeof value) && typeof Reflect.get(value, 'then') === 'function') {
      void Promise.resolve(value).catch(() => {})
      throw new Error('Identification source review must finish synchronously')
    }
    return value
  }
  identificationIdentityMatches(entity: ItemEntity) {
    return _identificationIdentityMatchesImpl(this, entity)
  }
  captureIdentification(entity: ItemEntity, profile: OriginalItemIdentificationProfile) {
    return _captureIdentificationImpl(this, entity, profile)
  }
  /** Explicit new-birth intake only. Generic identity readers cannot retire
   * profiles, and an untracked initial allocation gains no reset authority. */
  preparePooledItemSourceBirth(entity: ItemEntity): void {
    if (equipmentApply(equipmentWeakGet, this._p_generatedItemSourceAllocations, [entity]))
      this._p_prepareGeneratedItemSourceEnrollment(entity)
  }
  enrollIdentification(entity: ItemEntity) {
    return _enrollIdentificationImpl(this, entity)
  }
  itemFlagsForIdentity(entity: ItemEntity) {
    return _itemFlagsForIdentityImpl(this, entity)
  }
  itemIdentity(entity: ItemEntity, original?: { invLocation: number; baseFlags: readonly string[] }, mutableGold = false) {
    return _itemIdentityImpl(this, entity, original, mutableGold)
  }

  /** Approve independently proved native non-Gold locations, never whichever
   * cells happen to be live. Footprints and complete owner layouts remain the
   * required source-backed host validator's responsibility. */
  bindOriginalItemGrid(review: (entity: ItemEntity) => number | null, validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners: ReadonlyMap<string, OwnerRecord>,
    ) => void) {
    return _bindOriginalItemGridImpl(this, review, validate)
  }
  readOriginalItemGridSource(review: (entity: ItemEntity) => number | null, entity: ItemEntity) {
    return _readOriginalItemGridSourceImpl(this, review, entity)
  }
  originalItemGridIdentityMatches(entity: ItemEntity): boolean {
    const profile = this.originalItemGridProfiles.get(entity)
    return (
      !!profile &&
      entity.id === profile.id &&
      entity.sourcePath === profile.sourcePath &&
      entity.base === profile.base &&
      entity.item === profile.item &&
      entity.base.prototype === profile.prototype
    )
  }
  captureOriginalItemGrid(entity: ItemEntity, location: number) {
    return _captureOriginalItemGridImpl(this, entity, location)
  }
  enrollOriginalItemGrid(entity: ItemEntity) {
    return _enrollOriginalItemGridImpl(this, entity)
  }
  /** Return source identity only after the central live projection is valid. */
  itemInventoryLocationForIdentity(entity: ItemEntity): number {
    const profile = this.originalItemGridProfiles.get(entity)
    if (!profile) return entity.item.invLocation
    if (!this.originalItemGridIdentityMatches(entity) || entity.base.type === 'Gold')
      throw new Error('Original grid item allocation changed')
    const expected = this.destroyed.has(entity.sourcePath)
      ? -1
      : (this.originalItemLocations.get(entity.sourcePath) ?? profile.location)
    if (entity.item.invLocation !== expected) throw new Error('Original item grid projection changed')
    return profile.location
  }
  checkOriginalItemLocation(
    value: unknown,
    source: number,
    ownerType: string | undefined,
    destroyed: boolean,
  ): asserts value is number {
    return _checkOriginalItemLocationImpl(this, value, source, ownerType, destroyed)
  }
  checkOriginalItemGrid(validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners: ReadonlyMap<string, OwnerRecord>,
    ) => void, snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>, owners: ReadonlyMap<string, OwnerRecord> = this.owners) {
    return _checkOriginalItemGridImpl(this, validate, snapshot, records, owners)
  }
  /** Arrangement changes icons only. The saved owner list/order, parents,
   * source capabilities, equipment and Gold locations are not changed here. */
  stageInventoryLocations(ownerId: string, rows: readonly { readonly id: string; readonly inventoryLocation: number }[], draft: ScriptTransactionDraft) {
    return _stageInventoryLocationsImpl(this, ownerId, rows, draft)
  }
  isIdentified(id: string, draft?: ScriptTransactionDraft): boolean {
    const candidate = draft ? this.candidates.get(draft) : undefined,
      record = (candidate?.records ?? this.items).get(id)
    if (!record?.identification) throw new Error('Unreviewed item identification')
    this.itemFlagsForIdentity(record.entity)
    const row = candidate?.snapshot.items.find(item => item.id === id)
    return row?.identified ?? this.identifiedItems.get(id) ?? record.identification.initiallyIdentified
  }
  identifyItems(ids: readonly string[], draft: ScriptTransactionDraft) {
    return _identifyItemsImpl(this, ids, draft)
  }
  constructor(
    map: AuthorityMap,
    actor: ActorEntity,
    {
      canTakeFrom = () => false,
      containerPolicy,
      canAccessContainer,
      getCarryCapacity,
      equipmentItems,
      isEquipped,
      inventorySources = new Map(),
      reviewedCarriedArmor = [],
      reviewedUnlistedItems = [],
      reviewedGroundEquipment = [],
      prepareGroundReferences,
    }: OwnershipOptions = {},
  ) {
    this.prepareGroundReferences = prepareGroundReferences
    this.bindingMap = map
    this.actor = actor
    this.getCarryCapacity = getCarryCapacity
    this.equipmentItems = new Set(equipmentItems)
    this._p_reviewedGroundEquipment = new WeakSet(reviewedGroundEquipment)
    this.isEquipped = isEquipped || (() => false)
    // Structural content eligibility never depends on current possession.
    // Actual commands separately recheck access, including a currently held key.
    this.containerPolicy =
      containerPolicy ||
      (entity =>
        canTakeFrom(entity)
          ? { locked: false }
          : error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers'))
    this.canTakeFrom = entity => !this.containerPolicy(entity).code
    this.canAccessContainer = canAccessContainer || (entity => this.containerPolicy(entity))
    this.owners = new Map()
    this.items = new Map()
    this.invalidBaseline = false
    this.quarantinedItems = this.captureUnlistedItems(reviewedUnlistedItems)
    const sources = new Map(inventorySources)
    for (const [id, source] of sources)
      if (typeof id !== 'string' || !id || !integer(source) || source < 1 || source > 0x7fffffff)
        throw new Error('Invalid reviewed inventory source')
    for (const entity of entitiesOf(map)) {
      const component = componentOf(entity)
      // Absent recovered metadata remains unknown, particularly the original
      // controlled actor. Never turn an omitted field into an empty inventory.
      if (!component || !Object.hasOwn(component, 'inventory')) continue
      const inventorySource = sources.get(entity.sourcePath) ?? 0
      const validated = validateOwnership(map, entity, 'UNSUPPORTED_CONTAINER', inventorySource, this.quarantinedItems)
      if (validated.code !== undefined || this.owners.has(entity.sourcePath)) {
        this.invalidBaseline = true
        continue
      }
      const policy = entity.base.type === 'Container' ? this.containerPolicy(entity) : null
      const usableContainer = !!policy && !policy.code && !policy.locked
      sources.delete(entity.sourcePath)
      this.owners.set(entity.sourcePath, {
        initialMap: entity.map,
        entity,
        component,
        entries: copyEntries(component.inventory),
        usableContainer,
        inventorySource,
        ...(policy && !policy.code && policy.locked ? { lockedKeyId: policy.keyId } : {}),
      })
      for (const row of validated.items) {
        const item = entitiesOf(map).find(candidate => candidate.sourcePath === row.id) as ItemEntity
        if (this.items.has(row.id)) {
          this.invalidBaseline = true
          continue
        }
        const record: ItemRecord = {
          initialMap: item.map,
          entity: item,
          initialOwner: entity.sourcePath,
          initialSlot: row.slot,
          type: row.type,
          prototypeId: row.prototypeId,
          invLocation: item.item.invLocation,
          initialLocation: item.base.location ? position(item) : null,
          identity: this.itemIdentity(item),
          ...(row.type === 'Key' ? { keyComponent: item.key } : {}),
          ...(Object.hasOwn(row, 'quantity') ? { quantity: row.quantity } : {}),
        }
        equipmentApply(equipmentWeakSet, this._p_npcPickupInitialRecords, [item, record])
        this.items.set(row.id, record)
      }
    }
    if (sources.size) throw new Error('Reviewed inventory source owner is absent or inconsistent')
    // Parentless items require authored ground support or a reviewed source
    // equipment allocation. Omitted original ownership does not grant pickup.
    for (const entity of entitiesOf(map)) {
      if (
        !entity.item ||
        !Object.hasOwn(entity.item, 'parent') ||
        entity.item.parent !== null ||
        entity.base.flags.has('Inventory') ||
        !this.groundSupported(entity)
      )
        continue
      if (
        !entity.sourcePath ||
        this.items.has(entity.sourcePath) ||
        !Number.isSafeInteger(entity.base.prototype) ||
        entity.base.prototype < 1 ||
        !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false)
      ) {
        this.invalidBaseline = true
        continue
      }
      const record: ItemRecord = {
        initialMap: entity.map,
        entity: entity as ItemEntity,
        initialOwner: null,
        initialSlot: null,
        type: entity.base.type,
        prototypeId: entity.base.prototype,
        invLocation: entity.item.invLocation,
        initialLocation: position(entity),
        identity: this.itemIdentity(entity as ItemEntity),
      }
      equipmentApply(equipmentWeakSet, this._p_npcPickupInitialRecords, [entity, record])
      this.items.set(entity.sourcePath, record)
    }
    const actorKnown = actor.sourcePath === '16086.json' && this.owners.has(actor.sourcePath)
    const initialActor = actorKnown
      ? validateOwnership(map, actor, 'UNSUPPORTED_CONTAINER', 0, this.quarantinedItems)
      : null
    this.standaloneKeys = !!initialActor && initialActor.code === undefined && !hasKeyRing(initialActor.items)
    // Fixed point over INITIAL reciprocal ownership only. Initially held keys
    // and keys from unlocked supported containers can admit reviewed locked
    // containers, whose keys may admit later ones. A key behind its own lock or
    // a disconnected cycle never bootstraps itself into the movable universe.
    if (this.standaloneKeys) {
      const attainable = new Set<number>()
      const collect = (ownerId: string) => {
        for (const record of this.items.values()) {
          if (record.initialOwner === ownerId && this.keySupported(record.entity))
            attainable.add(record.entity.key!.keyId)
        }
      }
      collect(actor.sourcePath)
      for (const [id, owner] of this.owners) if (owner.usableContainer) collect(id)
      let changed
      do {
        changed = false
        for (const [id, owner] of this.owners) {
          if (
            !owner.usableContainer &&
            validKeyId(owner.lockedKeyId) &&
            [...attainable].some(keyId => keyMatchesLock(keyId, owner.lockedKeyId))
          ) {
            owner.usableContainer = true
            collect(id)
            changed = true
          }
        }
      } while (changed)
    }
    this.movableCount = 0
    for (const record of this.items.values()) {
      record.baseComponent = record.entity.base
      record.itemComponent = record.entity.item
      record.initialBaseFlags = [...record.entity.base.flags]
      record.initialOffset = record.entity.base.offset
        ? { x: record.entity.base.offset.x, y: record.entity.base.offset.y }
        : undefined
      // Capture before the progression service is bound; enforce this separate
      // identity only when a supported live/saved capacity is supplied.
      record.weightIdentity = weightIdentity(record.entity)
      record.movable =
        actorKnown &&
        (this.genericSupported(record.entity) ||
          this.equipmentSupported(record.entity) ||
          (this.standaloneKeys && this.keySupported(record.entity))) &&
        (record.initialOwner === actor.sourcePath ||
          this.owners.get(record.initialOwner!)?.usableContainer === true ||
          record.initialOwner === null)
      record.groundCapable = this.groundSupported(record.entity)
      if (record.groundCapable) {
        record.visualComponent = record.entity.visual
        record.itemComponent = record.entity.item
        record.entity.ground = record.initialOwner === null
        this.nativeItemPoses.set(record.entity.sourcePath, this.birthNativePose(record))
      }
      if (record.movable) this.movableCount++
      this.fixedItems.set(record.entity.sourcePath, record)
      if (record.type === 'Ammo') {
        const field = initialAmmoField(record.entity, 'ammo'),
          ammo = field?.value,
          subtype = ammo && typeof ammo === 'object' ? initialAmmoField(ammo, 'type') : null
        const id = initialAmmoField(record.entity, 'sourcePath')
        if (ammo && typeof ammo === 'object' && subtype && typeof id?.value === 'string')
          equipmentApply(equipmentWeakSet, this._p_initialAmmoItems, [
            record.entity,
            {
              record,
              id: id.value,
              prototypeId: record.prototypeId,
              base: record.baseComponent!,
              item: record.itemComponent!,
              ammo,
              quantity: record.quantity,
              subtype,
            },
          ])
      }
    }
    if (!Array.isArray(reviewedCarriedArmor)) throw new Error('Invalid reviewed carried Armor profiles')
    for (const profile of reviewedCarriedArmor) this.bindCarriedArmor(profile)
    for (const [id, owner] of this.owners) {
      this.fixedOwners.set(id, owner)
      const baseField = initialAmmoField(owner.entity, 'base'),
        base = baseField?.value,
        type = base && typeof base === 'object' ? initialAmmoField(base, 'type') : null,
        prototype = base && typeof base === 'object' ? initialAmmoField(base, 'prototype') : null
      if (
        base &&
        typeof base === 'object' &&
        (type?.value === 'Pc' || type?.value === 'Npc') &&
        typeof prototype?.value === 'number'
      ) {
        const caches = initialAmmoCaches(owner.component),
          path = initialAmmoField(owner.entity, 'sourcePath')
        if (caches && typeof path?.value === 'string')
          equipmentApply(equipmentWeakSet, this._p_initialAmmoOwners, [
            owner.entity,
            {
              record: owner,
              id: path.value,
              base,
              component: owner.component,
              type: type.value,
              prototypeId: prototype.value,
              caches,
            },
          ])
      }
      this.ownerInventoryProjections.set(id, {
        inventory: owner.component.inventory,
        projection: ownerSourceProjection(owner.entries),
      })
    }
    ownershipBindings.set(this, { map, actor })
    this._p_npcPickupNativeBinding = {
      map,
      actor,
      items: this.items,
      nativeRecords: this.nativeItemRecords,
      initialRecords: this._p_npcPickupInitialRecords,
    }
  }

  captureUnlistedItems(input: readonly ReviewedUnlistedInventoryItem[]) {
    return _captureUnlistedItemsImpl(this, input)
  }

  /** Construct an ownership candidate without registering objects or changing
   * the live ledger. The enclosing copy participant owns ECS/spatial admission.
   * Existing retained records keep their first baseline across rewinds. */
  prepareGeneratedUniverse(groups: readonly GeneratedOwnershipGroup[], entityRegistry: ReadonlyMap<string, AuthorityEntity> = this.bindingMap.entityManager.entities) {
    return _prepareGeneratedUniverseImpl(this, groups, entityRegistry)
  }

  /** Read-only handoff eligibility for the actual copy producer. Only a new
   * privately reviewed group and its genuine Ammo physical record qualify;
   * retained reactivation and structural/caller-supplied groups never do. */
  static readGeneratedAmmoPlacement(
    owner: InventoryOwnership,
    universe: GeneratedOwnershipUniverse,
    entity: AuthorityEntity,
  ): boolean {
    if (!ownershipBindings.has(owner)) throw new Error('Genuine Inventory ownership required')
    const proof = owner.generatedUniverses.get(universe.generated)
    if (!proof || universe.records !== proof.records || universe.owners !== proof.owners)
      throw new Error('Unreviewed generated Ammo placement universe')
    proof.check()
    const record = [...proof.newAmmoInputs.keys()].find(row => row.entity === entity)
    if (!record) return false
    if (
      !record.generatedOwner ||
      proof.groups.get(record.generatedOwner)?.items.get(entity.sourcePath) !== record ||
      proof.registry.get(entity.id) !== entity ||
      owner.items.has(entity.sourcePath) ||
      !owner._p_ammoPhysicalRecord(record)
    )
      throw new Error('Generated Ammo placement role changed')
    proof.check()
    return true
  }

  /** Failed, never-published graphs return their actors to Manager pools. Only
   * a different genuine allocation may retire their paired source profiles;
   * a changed identity in the same allocation is always a hard failure. */
  _p_prepareGeneratedItemSourceEnrollment(entity: ItemEntity) {
    return __p_prepareGeneratedItemSourceEnrollmentImpl(this, entity)
  }

  captureGeneratedGroup(input: GeneratedOwnershipGroup, construction: AmmoGeneratedConstruction | null = null) {
    return _captureGeneratedGroupImpl(this, input, construction)
  }

  bindCarriedArmor(profile: ReviewedCarriedArmor) {
    return _bindCarriedArmorImpl(this, profile)
  }

  /** Native ground/drop and retained birth admission is separate from owned
   * Generic transfer permissions. A source service must attest each exact
   * allocation; public record flags cannot mint this private capability.
   * Optional carrying weights must prove the same exact allocation/source,
   * including the supplied private restore universe for pending births. */
  bindNativeItemProfile(review: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean, weight?: (
      entity: ItemEntity,
      universe?: GoldOwnershipUniverse,
      metadataReview?: InventoryNpcPickupSupplierReview,
    ) => number) {
    return _bindNativeItemProfileImpl(this, review, weight)
  }
  reviewNativeEntity(entity: ItemEntity): boolean {
    const accepted: unknown = this.nativeItemReview?.(entity)
    if (accepted && (typeof accepted === 'object' || typeof accepted === 'function'))
      void Promise.resolve(accepted).catch(() => {})
    if (accepted !== undefined && typeof accepted !== 'boolean')
      throw new Error('Native item review must return a synchronous boolean')
    return accepted === true
  }
  nativeRecord(record: ItemRecord): boolean {
    return (
      this._p_ammoPhysicalRecord(record) ||
      (record.nativeItem === true &&
        record.type !== 'Gold' &&
        this.nativeItemRecords.get(record.entity) === record &&
        this.reviewNativeEntity(record.entity))
    )
  }
  /** Immutable Source membership is a separate equipment-only role. It never
   * changes nativeRecord, ground placement, Destroy, Drop or transfer grants. */
  enrollOriginalNpcEquipment(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected) {
    return _enrollOriginalNpcEquipmentImpl(this, owner, expected)
  }
  _p_sourceEquipmentRecord(record: ItemRecord) {
    return __p_sourceEquipmentRecordImpl(this, record)
  }
  _p_sourceEquipmentContext(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected, item: ItemEntity) {
    return __p_sourceEquipmentContextImpl(this, owner, expected, item)
  }
  _p_compactEquipmentInventory(ownerId: string, entries: readonly InventoryEntry[], records: ReadonlyMap<string, ItemRecord>, goldOwners: ReadonlySet<string>) {
    return __p_compactEquipmentInventoryImpl(this, ownerId, entries, records, goldOwners)
  }
  /** General-native Key/Gold operations may change only dense indices of
   * surviving Source gear. This is not a Source removal/slot/transfer grant. */
  _p_noteSourceNativeDensity(ownerId: string, records: ReadonlyMap<string, ItemRecord>, draft: ScriptTransactionDraft | undefined) {
    return __p_noteSourceNativeDensityImpl(this, ownerId, records, draft)
  }
  _p_checkSourceNativeDensity(ownerId: string, proof: SourceNativeDensity, candidate: OwnershipCandidate) {
    return __p_checkSourceNativeDensityImpl(this, ownerId, proof, candidate)
  }
  _p_sourceDraftIntent(candidate: OwnershipCandidate, draft: ScriptTransactionDraft, equipment: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined) {
    return __p_sourceDraftIntentImpl(this, candidate, draft, equipment)
  }
  prepareOriginalNpcEquipmentRestore(owner: AuthorityOriginalNpcEquipment, token: AuthorityOriginalNpcEquipmentOwnershipRestore, snapshot: unknown, sectors?: AuthoritySectorPlacement, universe?: GoldOwnershipUniverse, inventoryChanged = false) {
    return _prepareOriginalNpcEquipmentRestoreImpl(this, owner, token, snapshot, sectors, universe, inventoryChanged)
  }
  nativeGroundRecord(record: ItemRecord): boolean {
    return (
      this.nativeRecord(record) ||
      (this.originalGoldGrid && record.mutableGold === true && this.goldReview?.(record.entity) === true)
    )
  }
  /** Native list indices are distinct from icon-grid locations. Only exact
   * reviewed rows can opt a mixed holder into this list operation. */
  nativeInventoryList(ownerId: string, entries: readonly InventoryEntry[], records: ReadonlyMap<string, ItemRecord> = this.items, goldOwners: ReadonlySet<string> = this.nativeGoldOwners) {
    return _nativeInventoryListImpl(this, ownerId, entries, records, goldOwners)
  }
  compactInventoryList(ownerId: string, entries: readonly InventoryEntry[], records: ReadonlyMap<string, ItemRecord> = this.items, goldOwners: ReadonlySet<string> = this.nativeGoldOwners, draft?: ScriptTransactionDraft) {
    return _compactInventoryListImpl(this, ownerId, entries, records, goldOwners, draft)
  }
  /** Both native source items and the explicit modern whole-Generic command
   * retain LOCATION while held. Pose storage alone grants no native lineage. */
  hasItemPose(record: ItemRecord): boolean {
    return record.groundCapable === true || this.nativeGroundRecord(record)
  }
  captureNativePose(entity: ItemEntity): NativeItemPose {
    const mapId = authorityMapId(entity.map),
      offset: Position = [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]
    if (
      (this.multipleMaps && !mapId) ||
      !this.nativeGroundPositionValid(position(entity), entity.map) ||
      !offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)
    )
      throw new Error('Native item pose is unavailable')
    return { mapId, location: position(entity), offset }
  }
  birthNativePose(record: ItemRecord): NativeItemPose {
    return {
      mapId: authorityMapId(record.initialMap),
      location: [...record.initialLocation!],
      offset: [record.initialOffset?.x ?? 0, record.initialOffset?.y ?? 0],
    }
  }
  /** Source reviewers use the private lifecycle ledger rather than blessing
   * arbitrary current flags or coordinates. Do not call the source reviewer
   * here: fixed source enrollment itself invokes that reviewer. */
  nativeItemSourceProjection(entity: ItemEntity) {
    return _nativeItemSourceProjectionImpl(this, entity)
  }
  /** Independent of the live inventory component: only successful ownership
   * participants replace this immutable projection. Source hosts use it to
   * permit authentic list changes without blessing external array edits. */
  nativeOwnerSourceProjection(entity: AuthorityEntity) {
    return _nativeOwnerSourceProjectionImpl(this, entity)
  }
  ownerProjectionWrite(rows: readonly (readonly [string, readonly InventoryEntry[]])[]): OwnWrite {
    const next = new Map(this.ownerInventoryProjections)
    for (const [id, entries] of rows) next.set(id, { inventory: entries, projection: ownerSourceProjection(entries) })
    return [this, 'ownerInventoryProjections', next]
  }
  bindNativeContainerProfile(service: AuthorityContainerBirths): void {
    if (this.nativeContainerProfile || this.retainedContainers.size || this.nativeOwnerStates.size)
      throw new Error('Native Container profile must bind once before births')
    this.validateCurrent()
    assertAuthorityContainerBirths(service, this)
    this.nativeContainerProfile = service
    this._p_mutationVersion++
  }
  nativeContainerProfileBound(): boolean {
    return this.nativeContainerProfile !== undefined
  }
  nativeContainerRecordCurrent(record: NativeContainerRecord): boolean {
    if (!this.nativeContainerProfile || this.nativeContainerRecords.get(record.entity) !== record) return false
    assertAuthorityContainerBirths(this.nativeContainerProfile, this)
    const result: unknown = this.nativeContainerProfile.reviewContainer(record.entity)
    if (result && (typeof result === 'object' || typeof result === 'function'))
      void Promise.resolve(result).catch(() => {})
    if (typeof result !== 'boolean') throw new Error('Native Container review must finish synchronously')
    return result
  }
  nativeContainerRecord(entity: ContainerEntity) {
    return _nativeContainerRecordImpl(this, entity)
  }
  releaseNativeContainerRecord(record: NativeContainerRecord): void {
    if (
      this.nativeContainerRecords.get(record.entity) !== record ||
      this.owners.get(record.entity.sourcePath) === record ||
      this.retainedContainers.get(record.entity.sourcePath) === record ||
      record.entity.map.entityManager.entities.get(record.entity.id) === record.entity
    )
      throw new Error('Cannot release a live or foreign native Container proof')
    this.nativeContainerRecords.delete(record.entity)
  }
  inventoryOwnerRecord(id: string, draft?: ScriptTransactionDraft): OwnerRecord | undefined {
    if (id === this.actor.id) id = this.actor.sourcePath
    return (draft ? this.candidates.get(draft)?.owners : undefined)?.get(id) ?? this.owners.get(id)
  }
  /** Read-only SCR target admission for a genuine pending native Container.
   * Candidate DATA alone is insufficient: the actual birth factory must still
   * recognize this precise allocation and its privately minted owner record. */
  assertNativeScriptContainer(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _assertNativeScriptContainerImpl(this, entity, draft)
  }
  /** Private native Container lineage, including a genuine prepared restore
   * universe. This grants no cache, permission hook or public container access. */
  isNativeContainerOwner(id: string, universe?: GoldOwnershipUniverse) {
    return _isNativeContainerOwnerImpl(this, id, universe)
  }

  /** Enroll only a privately minted live/staged native Container in this
   * draft's Gold dense-list/grid partition. Never create a critter cache. */
  stageNativeGoldContainerRecipient(id: string, draft: ScriptTransactionDraft) {
    return _stageNativeGoldContainerRecipientImpl(this, id, draft)
  }

  nativeContainerState(id: string, draft?: ScriptTransactionDraft): NativeContainerOwnerState | null {
    const candidate = draft ? this.candidates.get(draft) : undefined
    const value = candidate
      ? candidate.snapshot.nativeOwners?.find(row => row.id === id)
      : this.nativeOwnerStates.get(id)
    return value ? Object.freeze({ ...value }) : null
  }
  nativeContainerSourceProjection(entity: AuthorityEntity) {
    return _nativeContainerSourceProjectionImpl(this, entity)
  }
  stageOwnerBirth(record: NativeContainerRecord, draft: ScriptTransactionDraft) {
    return _stageOwnerBirthImpl(this, record, draft)
  }
  stageOwnerDestruction(id: string, draft: ScriptTransactionDraft) {
    return _stageOwnerDestructionImpl(this, id, draft)
  }
  prepareNativeOwnerUniverse(active: readonly NativeContainerRecord[], retained: readonly NativeContainerRecord[], baseUniverse?: GoldOwnershipUniverse, registry: ReadonlyMap<string, Entity> = this.bindingMap.entityManager.entities as unknown as ReadonlyMap<
      string,
      Entity
    >) {
    return _prepareNativeOwnerUniverseImpl(this, active, retained, baseUniverse, registry)
  }
  prepareNativeOwnerDraft(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>) {
    return _prepareNativeOwnerDraftImpl(this, draft, registry)
  }
  isNativeItem(id: string, draft?: ScriptTransactionDraft): boolean {
    return !this.isDestroyed(id, draft) && this.hasNativeItemSource(id, draft)
  }
  /** Retained code/source identity survives Destroyed. Reached native leaves
   * such as a Drop5 continuation must prove that identity independently of
   * live interaction admission; public item flags never mint this proof. */
  hasNativeItemSource(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = (draft ? this.candidates.get(draft)?.records.get(id) : undefined) ?? this.items.get(id)
    return !!record && this.nativeRecord(record)
  }
  hasNativeDaggerSource(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = this.fixedItems.get(id)
    return (
      this.equipmentItems.has(id) &&
      record?.type === 'Weapon' &&
      record.prototypeId === 6049 &&
      this.hasNativeItemSource(id, draft)
    )
  }
  nativeItemRecord(entity: ItemEntity) {
    return _nativeItemRecordImpl(this, entity)
  }
  releaseNativeItemRecord(record: ItemRecord) {
    return _releaseNativeItemRecordImpl(this, record)
  }
  activeItemRecords(): ReadonlyMap<string, ItemRecord> {
    return new Map([...this.items].filter(([, record]) => record.dynamicItem && this.nativeRecord(record)))
  }
  stageItemBirth(record: ItemRecord, draft: ScriptTransactionDraft, sourceBaseFlags?: readonly string[]) {
    return _stageItemBirthImpl(this, record, draft, sourceBaseFlags)
  }
  prepareNativeItemUniverse(active: readonly ItemRecord[], retained: readonly ItemRecord[], baseUniverse?: GoldOwnershipUniverse, registry: ReadonlyMap<string, Entity> = this.bindingMap.entityManager.entities as unknown as ReadonlyMap<
      string,
      Entity
    >) {
    return _prepareNativeItemUniverseImpl(this, active, retained, baseUniverse, registry)
  }
  /** Finalizers use the revoked draft only as a lookup identity. */
  prepareNativeItemDraft(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || ![...candidate.records.values()].some(record => record.dynamicItem)) return
    const records = [...candidate.records.values()].filter(record => record.dynamicItem)
    const universe = this.prepareNativeItemUniverse(records, records, this.candidateUniverse(candidate), registry)
    candidate.nativeItems = universe.nativeItems
  }

  /** Constructor baseline only, never a quantity/cache mutation permission.
   * The caller must separately prove genuine initial Reference origin. */
  static unmanagedInitialAmmo(owner: InventoryOwnership, record: ItemRecord): boolean {
    if (!owner || typeof owner !== 'object' || npcPickupIsProxy(owner) || !((owner instanceof InventoryOwnership)))
      throw new Error('Genuine initial Ownership required')
    if (!equipmentApply(equipmentWeakGet, ownershipBindings, [owner])) throw new Error('Initial Ownership was cleared')
    if (!record || typeof record !== 'object' || npcPickupIsProxy(record)) return false
    const entityField = npcPickupDescriptor(record, 'entity')
    if (!entityField || !npcPickupHasOwn(entityField, 'value')) return false
    const entity = entityField.value as ItemEntity,
      proof = equipmentApply(equipmentWeakGet, owner._p_initialAmmoItems, [entity]) as InitialAmmoItem | undefined
    if (!proof || proof.record !== record) return false
    const managed = equipmentApply(equipmentWeakGet, owner._p_ammoPhysicalRecords, [entity])
    if (managed === record) return false
    if (managed) throw new Error('Initial Ammo physical record was replaced')
    const fixed = initialAmmoField(owner, 'fixedItems'),
      items = initialAmmoField(owner, 'items'),
      mutable = initialAmmoField(record, 'mutableAmmo'),
      dynamic = initialAmmoField(record, 'dynamicItem'),
      gold = initialAmmoField(record, 'dynamicGold'),
      generated = initialAmmoField(record, 'generatedOwner')
    if (
      !fixed?.present ||
      !items?.present ||
      !mutable ||
      !dynamic ||
      !gold ||
      !generated ||
      equipmentApply(equipmentMapGet, fixed.value, [proof.id]) !== record ||
      equipmentApply(equipmentMapGet, items.value, [proof.id]) !== record ||
      mutable.value ||
      dynamic.value ||
      gold.value ||
      generated.value
    )
      throw new Error('Initial Ammo is mutable, replaced or outside its fixed Ownership baseline')
    const ammo = initialAmmoField(entity, 'ammo'),
      quantity = ammo?.value && typeof ammo.value === 'object' ? initialAmmoField(ammo.value, 'quantity') : null,
      subtype = ammo?.value && typeof ammo.value === 'object' ? initialAmmoField(ammo.value, 'type') : null,
      base = initialAmmoField(entity, 'base'),
      item = initialAmmoField(entity, 'item'),
      path = initialAmmoField(entity, 'sourcePath'),
      type = initialAmmoField(proof.base, 'type'),
      prototype = initialAmmoField(proof.base, 'prototype'),
      recordQuantity = initialAmmoField(record, 'quantity'),
      recordType = initialAmmoField(record, 'type'),
      recordPrototype = initialAmmoField(record, 'prototypeId'),
      recordBase = initialAmmoField(record, 'baseComponent'),
      recordItem = initialAmmoField(record, 'itemComponent')
    if (
      base?.value !== proof.base ||
      item?.value !== proof.item ||
      path?.value !== proof.id ||
      ammo?.value !== proof.ammo ||
      type?.value !== 'Ammo' ||
      prototype?.value !== proof.prototypeId ||
      recordType?.value !== 'Ammo' ||
      recordPrototype?.value !== proof.prototypeId ||
      recordBase?.value !== proof.base ||
      recordItem?.value !== proof.item ||
      !recordQuantity ||
      recordQuantity.value !== proof.quantity ||
      !quantity ||
      quantity.value !== proof.quantity ||
      !subtype ||
      subtype.present !== proof.subtype.present ||
      subtype.available !== proof.subtype.available ||
      !selectionSame(subtype.value, proof.subtype.value)
    )
      throw new Error('Immutable initial Ammo component, quantity or subtype changed')
    return true
  }
  static unmanagedInitialAmmoActor(owner: InventoryOwnership, record: OwnerRecord): boolean {
    if (!owner || typeof owner !== 'object' || npcPickupIsProxy(owner) || !((owner instanceof InventoryOwnership)))
      throw new Error('Genuine initial Ownership required')
    if (!equipmentApply(equipmentWeakGet, ownershipBindings, [owner])) throw new Error('Initial Ownership was cleared')
    if (!record || typeof record !== 'object' || npcPickupIsProxy(record)) return false
    const entityField = npcPickupDescriptor(record, 'entity')
    if (!entityField || !npcPickupHasOwn(entityField, 'value')) return false
    const entity = entityField.value as AuthorityEntity,
      proof = equipmentApply(equipmentWeakGet, owner._p_initialAmmoOwners, [entity]) as InitialAmmoOwner | undefined
    if (!proof || proof.record !== record) return false
    const ammo = owner._p_ammoPhysicalOwner?.deref()
    if (!ammo) throw new Error('Actual bound Ammo owner required for initial cache exclusion')
    if (actualAmmoPhysicalMethods().actor(ammo, entity) !== null) return false
    const fixed = initialAmmoField(owner, 'fixedOwners'),
      owners = initialAmmoField(owner, 'owners'),
      base = initialAmmoField(entity, 'base'),
      path = initialAmmoField(entity, 'sourcePath'),
      type = initialAmmoField(proof.base, 'type'),
      prototype = initialAmmoField(proof.base, 'prototype'),
      component = initialAmmoField(record, 'component'),
      critter = initialAmmoField(entity, 'critter')
    if (
      !fixed?.present ||
      !owners?.present ||
      equipmentApply(equipmentMapGet, fixed.value, [proof.id]) !== record ||
      equipmentApply(equipmentMapGet, owners.value, [proof.id]) !== record ||
      base?.value !== proof.base ||
      path?.value !== proof.id ||
      type?.value !== proof.type ||
      prototype?.value !== proof.prototypeId ||
      component?.value !== proof.component ||
      critter?.value !== proof.component
    )
      throw new Error('Immutable initial cache actor differs from its fixed Ownership baseline')
    const caches = initialAmmoCaches(proof.component)
    if (!caches) throw new Error('Immutable initial Ammo cache fields have an unknown provider')
    for (let i = 0; i < 4; i++) {
      const field = caches[i]!,
        before = proof.caches[i]!
      if (
        field.present !== before.present ||
        field.available !== before.available ||
        !selectionSame(field.value, before.value)
      )
        throw new Error('Immutable initial Ammo cache changed')
    }
    return true
  }
  _p_ammoPhysicalRecord(record: ItemRecord) {
    return __p_ammoPhysicalRecordImpl(this, record)
  }
  _p_prepareAmmoPhysical(entity: ItemEntity) {
    return __p_prepareAmmoPhysicalImpl(this, entity)
  }

  /** Exact Ammo component/subtype and quantity remain owned by the one
   * enrolled service. A serialized row or an arbitrary current quantity does
   * not opt an otherwise immutable Ammo record into this partition. */
  /** Read through the exact privately bound quantity owner; no incoming
   * source row, entity scalar, or replacement public callback is a grant. */
  nativePlanningAmmo(entity: ItemEntity, draft?: ScriptTransactionDraft) {
    return _nativePlanningAmmoImpl(this, entity, draft)
  }

  bindAmmoProfile(review: (entity: ItemEntity) => boolean, quantity: (id: string, draft: ScriptTransactionDraft) => number, removed: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void, weight: (
      entity: ItemEntity,
      draft?: ScriptTransactionDraft,
      universe?: GoldOwnershipUniverse,
      savedWeight?: AuthorityAmmoRestoreWeightContext,
    ) => number, owner: AuthorityAmmo) {
    return _bindAmmoProfileImpl(this, review, quantity, removed, weight, owner)
  }

  /** Opt in only reviewed Gold. Its component identity stays fixed while the
   * currency participant alone owns quantity/cache validation and writes. */
  bindGoldProfile(review: (entity: ItemEntity) => boolean, removed?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void, quantity?: (id: string, draft: ScriptTransactionDraft) => number) {
    return _bindGoldProfileImpl(this, review, removed, quantity)
  }

  /** Native grid cells and ordered list indices are separate state. This opt-in
   * applies only to reviewed currency; the host must validate actual footprints
   * for the complete candidate, including when restoring a fresh process. */
  bindOriginalGoldGrid(recipientIds: readonly string[], validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners?: ReadonlyMap<string, OwnerRecord>,
    ) => void) {
    return _bindOriginalGoldGridImpl(this, recipientIds, validate)
  }

  /** Currency must attest the source recipient first. This capability owns
   * the native dense-list/grid partition and grants no container access. */
  stageOriginalGoldRecipient(id: string, draft: ScriptTransactionDraft) {
    return _stageOriginalGoldRecipientImpl(this, id, draft)
  }

  goldRecord(entity: ItemEntity) {
    return _goldRecordImpl(this, entity)
  }

  activeGoldRecords(): ReadonlyMap<string, ItemRecord> {
    return new Map([...this.items].filter(([, record]) => record.dynamicGold))
  }

  stageGoldBirth(record: ItemRecord, draft: ScriptTransactionDraft, sourceFlags?: readonly string[]) {
    return _stageGoldBirthImpl(this, record, draft, sourceFlags)
  }

  ownedEntries(id: string, draft?: ScriptTransactionDraft): readonly InventoryEntry[] {
    if (id === this.actor.id) id = this.actor.sourcePath
    const owner = this.inventoryOwnerRecord(id, draft)
    if (!owner) throw new Error('Unknown inventory owner')
    const value = draft ? this.candidates.get(draft)?.snapshot.owners.find(row => row.id === id)?.items : undefined
    return copyEntries(value ?? owner.component.inventory)
  }

  /** Read the native count independently of the list. In particular, repair
   * admission must not silently turn a malformed count into list.length. */
  inventoryOwnerView(id: string, draft?: ScriptTransactionDraft) {
    return _inventoryOwnerViewImpl(this, id, draft)
  }
  /**461410 input for an actual current native creature, including candidate
   * Ammo quantities and item births. No caller-provided weights or capacities. */
  nativeOwnerWeight(actor: AuthorityEntity, draft: ScriptTransactionDraft, source?: Readonly<{
      sources: OriginalNpcEquipmentContentBindings['sources']
      metadata: OriginalNpcEquipmentContent
    }>) {
    return _nativeOwnerWeightImpl(this, actor, draft, source)
  }

  /** Passive canonical held projection for a separate genuine planning
   * reservation. No Source validator, item getter, callback or draft method
   * runs here. The returned DATA is not an ownership/transfer capability. */
  readNativePlanningHeld(raw: AuthorityRawPlanningData, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readNativePlanningHeldImpl(this, raw, actor, draft)
  }
  /**4612A0's Inventory-bit/parent query from the canonical candidate. The
   * caller owns the live World/draft/Reference tuple. DATA returned here is
   * neither permission to use the item nor a retained ownership capability. */
  readNativePlanningItemParent(raw: AuthorityRawPlanningData, item: ItemEntity, draft: ScriptTransactionDraft) {
    return _readNativePlanningItemParentImpl(this, raw, item, draft)
  }
  /** Actual defining-owner capture only. The caller enters this inside its
   * real native guard; no image or successful review survives an operation. */
  captureOriginalNpcEquipmentSelection(service: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected, draft: ScriptTransactionDraft) {
    return _captureOriginalNpcEquipmentSelectionImpl(this, service, expected, draft)
  }
  originalNpcEquipmentSelectionDiagnostics(): InventoryOriginalNpcEquipmentSelectionDiagnostics {
    if (!ownershipBindings.has(this)) throw new Error('Genuine inventory owner required')
    return equipmentFreeze({ ...this._p_selectionDiagnostics })
  }

  /** Callback-free selected wearer image only. The string contains detached
   * scalars, not permission or a cached source-review verdict. The caller owns
   * Engine/draft authentication and retains all ordinary lineage checks. */
  sourcePcDamageWearFingerprint(actor: ActorEntity, draft: ScriptTransactionDraft) {
    return _sourcePcDamageWearFingerprintImpl(this, actor, draft)
  }

  /** Normal source transfer hooks/permission checks belong to the caller. This
   * capability stages only the sole reciprocal ownership/list mutation. */
  stageGoldTransfer(id: string, ownerId: string, slot: number, draft: ScriptTransactionDraft, inventoryLocation?: number) {
    return _stageGoldTransferImpl(this, id, ownerId, slot, draft, inventoryLocation)
  }

  /** Sole native66640 no-stack writer. A direct junk-pile insert may consume
   * a pickup whose exposed parent is the PC, rather than the destination. */
  stageNativeGoldInsertion(id: string, ownerId: string, inventoryLocation: number, draft: ScriptTransactionDraft, removal?: ForcedRemovalToken) {
    return _stageNativeGoldInsertionImpl(this, id, ownerId, inventoryLocation, draft, removal)
  }

  rawSnapshot() {
    return _rawSnapshotImpl(this)
  }

  /** Capture the exact live selection before hooks run, including array identity
   * and surviving list order. Preparing a later candidate cannot bless a stale
   * earlier selection merely because the new arrays contain the same IDs. */
  baselineCheck() {
    return _baselineCheckImpl(this)
  }

  candidate(draft: ScriptTransactionDraft) {
    return _candidateImpl(this, draft)
  }

  beginItemLifecycle(draft: ScriptTransactionDraft): void {
    this.candidate(draft)
  }

  /** Read-only copied producer data; legal after synchronous draft revocation.
   * No nonce, actor or row here is an allocation/source capability. */
  itemSpatialPlan(draft: ScriptTransactionDraft): AuthorityItemSpatialPlan {
    return this.itemSpatialOperations.read(draft)
  }
  /** Actual constructor-retained journal, not a replaceable legacy TS field or
   * read override. Source equipment alone owns this narrow provenance read. */
  readOriginalNpcEquipmentSpatialPlan(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected, draft: ScriptTransactionDraft) {
    return _readOriginalNpcEquipmentSpatialPlanImpl(this, owner, expected, draft)
  }
  _p_appendOriginalNpcEquipmentSpatial(
    item: ItemEntity,
    draft: ScriptTransactionDraft,
    from: AuthorityItemSpatialState | null,
  ): void {
    const to = this.itemSpatialState(item.sourcePath, draft)
    equipmentApply(originalEquipmentSpatialAppend, this._p_originalNpcEquipmentSpatialOperations, [
      draft,
      { kind: 'held-insert', actor: item, from, to },
    ])
  }

  /** Shared append boundary for genuine creation hosts. Rows remain data;
   * only the final candidate can authenticate their allocations and order. */
  stageSpatialOperation(draft: ScriptTransactionDraft, operation: AuthorityItemSpatialOperation): void {
    draft.guard(() => this.itemSpatialOperations.append(draft, operation))
  }

  /** Prototype creation4058E0 attaches Find before442260 enters the world.
   * Source flags precede Dynamic; terrain Wading follows the loaded insertion.
   * The caller supplies its exact source creation flags, never final-pose
   * reconstruction or inferred recursive-copy order. */
  stagePrototypeBirthSpatial(entity: AuthorityEntity, sourceFlags: readonly string[], draft: ScriptTransactionDraft, loadedAt: { readonly map: AuthorityMap; readonly location: readonly [number, number] }) {
    return _stagePrototypeBirthSpatialImpl(this, entity, sourceFlags, draft, loadedAt)
  }

  itemSpatialState(id: string, draft: ScriptTransactionDraft) {
    return _itemSpatialStateImpl(this, id, draft)
  }

  itemSpatialBefore(id: string, draft: ScriptTransactionDraft, kind: AuthorityItemSpatialKind) {
    return _itemSpatialBeforeImpl(this, id, draft, kind)
  }

  appendItemSpatial(id: string, draft: ScriptTransactionDraft, kind: 'pickup' | 'held-insert' | 'drop' | 'destroy', from: AuthorityItemSpatialState | null) {
    return _appendItemSpatialImpl(this, id, draft, kind, from)
  }

  coordinateItemDraft(draft: ScriptTransactionDraft) {
    return _coordinateItemDraftImpl(this, draft)
  }
  coordinateGoldDraft(draft: ScriptTransactionDraft): OwnershipTransaction {
    return this.coordinateItemDraft(draft)
  }

  markGoldInventoryChanged(draft: ScriptTransactionDraft): void {
    this.candidate(draft).inventoryChanged = true
  }
  markAmmoInventoryChanged(draft: ScriptTransactionDraft): void {
    if (!this.ammoReview) throw new Error('Ammo profile is not bound')
    this.candidate(draft).inventoryChanged = true
  }

  goldInsertionCode(ownerId: string, draft: ScriptTransactionDraft) {
    return _goldInsertionCodeImpl(this, ownerId, draft)
  }

  candidateUniverse(candidate: OwnershipCandidate): GoldOwnershipUniverse {
    return {
      records: candidate.records,
      retained: candidate.records,
      owners: candidate.owners,
      ...(candidate.nativeItems ? { nativeItems: candidate.nativeItems } : {}),
      ...(candidate.nativeOwners ? { nativeOwners: candidate.nativeOwners } : {}),
      ...(this.originalGoldGrid ? { originalGoldRecipients: candidate.originalGoldRecipients } : {}),
    }
  }
  finalizeDraft(draft: ScriptTransactionDraft) {
    return _finalizeDraftImpl(this, draft)
  }

  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean {
    return draft && this.candidates.has(draft)
      ? this.candidates.get(draft)!.snapshot.destroyed.some(row => row.id === id)
      : this.destroyed.has(id)
  }

  /** Bind one reviewed profile before serving commands or restoring saves.
   * An unsupported first NAME match must fault rather than fall through. */
  bindDestructionProfile(review: (entity: ItemEntity) => boolean) {
    return _bindDestructionProfileImpl(this, review)
  }

  canDestroy(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = draft ? (this.candidates.get(draft)?.records.get(id) ?? this.items.get(id)) : this.items.get(id)
    return (
      !!record &&
      this.destructionReview?.(record.entity) === true &&
      ((record.mutableGold && this.goldReview?.(record.entity) === true) ||
        (record.mutableAmmo && this.ammoReview?.(record.entity) === true) ||
        this.nativeRecord(record) ||
        this.destroyable.has(id))
    )
  }

  liveTransferSupported(record: ItemRecord): boolean {
    const entity = this.liveItem(record)
    return (
      this.genericSupported(entity) ||
      this.equipmentSupported(entity) ||
      (this.standaloneKeys && this.keySupported(entity))
    )
  }

  liveItem(record: ItemRecord) {
    return _liveItemImpl(this, record)
  }

  pendingDestructionHolders(draft: ScriptTransactionDraft): readonly string[] {
    const candidate = this.candidates.get(draft)
    if (!candidate) return []
    return [...candidate.destructionHolders]
  }

  hasPendingItemLifecycle(draft: ScriptTransactionDraft): boolean {
    const candidate = this.candidates.get(draft)
    return (
      !!candidate &&
      (candidate.removed.size > 0 ||
        candidate.forced.size > 0 ||
        candidate.inventoryChanged === true ||
        JSON.stringify(candidate.snapshot.destroyed) !== JSON.stringify(this.rawSnapshot().destroyed))
    )
  }

  itemView(id: string, draft?: ScriptTransactionDraft) {
    return _itemViewImpl(this, id, draft)
  }

  inventoryNames(ownerId: string | null, draft?: ScriptTransactionDraft) {
    return _inventoryNamesImpl(this, ownerId, draft)
  }

  findNamedOwnedItem(ownerId: string | null, nameId: number, draft?: ScriptTransactionDraft) {
    return _findNamedOwnedItemImpl(this, ownerId, nameId, draft)
  }

  removeForDestruction(id: string, draft: ScriptTransactionDraft) {
    return _removeForDestructionImpl(this, id, draft)
  }

  /** Ledger-only native equipment continuation. Eligibility, Remove28/Insert21,
   * worn effects/ART and the chronological Social flag consumer belong upstream.
   * No item or ordinary NPC is enrolled by these methods. */
  _p_equipmentOwner(transactions: AuthorityItemTransactions, draft: ScriptTransactionDraft) {
    return __p_equipmentOwnerImpl(this, transactions, draft)
  }
  stageNativeEquipmentRemoval(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): ForcedRemovalToken {
    return this._p_stageEquipmentRemoval(transactions, item, holder, draft)
  }
  stageOriginalNpcEquipmentRemoval(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected, transactions: AuthorityItemTransactions, item: ItemEntity, holder: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcEquipmentRemovalImpl(this, owner, expected, transactions, item, holder, draft)
  }
  _p_stageEquipmentRemoval(transactions: AuthorityItemTransactions, item: ItemEntity, holder: AuthorityEntity, draft: ScriptTransactionDraft, source?: SourceEquipmentBinding) {
    return __p_stageEquipmentRemovalImpl(this, transactions, item, holder, draft, source)
  }
  stageNativeEquipmentInsertion(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    location: number,
    draft: ScriptTransactionDraft,
    removal: ForcedRemovalToken,
  ): void {
    this._p_stageEquipmentInsertion(transactions, item, holder, location, draft, removal)
  }
  stageOriginalNpcEquipmentInsertion(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected, transactions: AuthorityItemTransactions, item: ItemEntity, holder: AuthorityEntity, location: number, draft: ScriptTransactionDraft, removal: ForcedRemovalToken) {
    return _stageOriginalNpcEquipmentInsertionImpl(this, owner, expected, transactions, item, holder, location, draft, removal)
  }
  _p_stageEquipmentInsertion(transactions: AuthorityItemTransactions, item: ItemEntity, holder: AuthorityEntity, location: number, draft: ScriptTransactionDraft, removal: ForcedRemovalToken, source?: SourceEquipmentBinding) {
    return __p_stageEquipmentInsertionImpl(this, transactions, item, holder, location, draft, removal, source)
  }
  _p_checkEquipmentLocation(
    record: ItemRecord,
    value: unknown,
    owner: AuthorityEntity | undefined,
    destroyed: boolean,
    staged: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined,
    next: Map<ItemEntity, NativeEquipmentProjection>,
  ): asserts value is number {
    return __p_checkEquipmentLocationImpl(this, record, value, owner, destroyed, staged, next)
  }
  /** Only the actual fully validated own-write participant may advance this
   * private table lifetime. Readers never adopt public table substitutions. */
  _p_npcPickupItemsTransaction(transaction: OwnershipTransaction, next: Map<string, ItemRecord>) {
    return __p_npcPickupItemsTransactionImpl(this, transaction, next)
  }
  /** Separate frame: private binding/owner/Map lifetimes remain weak; the
   * underlying existing participant owns its original write images. */
  static _p_npcPickupItemsReceipt(
    owner: WeakRef<InventoryOwnership>,
    bindingRef: WeakRef<NpcPickupNativeBinding>,
    beforeRef: WeakRef<Map<string, ItemRecord>>,
    afterRef: WeakRef<Map<string, ItemRecord>>,
    attributes: Readonly<{
      writable: boolean | undefined
      enumerable: boolean | undefined
      configurable: boolean | undefined
    }>,
    transaction: OwnershipTransaction,
  ): OwnershipTransaction {
    let applied = false,
      advanced = false
    const state = (privateAfter: boolean, publicAfter: boolean): NpcPickupNativeBinding => {
      const self = equipmentApply(npcPickupDeref, owner, []) as InventoryOwnership | undefined,
        binding = equipmentApply(npcPickupDeref, bindingRef, []) as NpcPickupNativeBinding | undefined,
        expected = equipmentApply(npcPickupDeref, privateAfter ? afterRef : beforeRef, []) as
          | Map<string, ItemRecord>
          | undefined,
        current = equipmentApply(npcPickupDeref, publicAfter ? afterRef : beforeRef, []) as
          | Map<string, ItemRecord>
          | undefined
      if (
        !self ||
        !binding ||
        !expected ||
        !current ||
        self._p_npcPickupNativeBinding !== binding ||
        binding.items !== expected ||
        npcPickupIsProxy(current)
      )
        throw new npcPickupError('NPC pickup table lifetime was superseded')
      const slot = npcPickupDescriptor(self, 'items')
      if (
        !slot ||
        !npcPickupHasOwn(slot, 'value') ||
        slot.value !== current ||
        slot.writable !== attributes.writable ||
        slot.enumerable !== attributes.enumerable ||
        slot.configurable !== attributes.configurable
      )
        throw new npcPickupError('NPC pickup table publication DATA changed')
      equipmentApply(equipmentMapSize, current, [])
      return binding
    }
    const combine = (first: unknown, second: unknown): AggregateError => {
      const errors = [first, second]
      npcPickupDefine(errors, npcPickupIteratorKey, { __proto__: null, value: npcPickupIterator } as PropertyDescriptor)
      return new npcPickupAggregate(errors, 'NPC pickup table operation and independent continuity close failed')
    }
    const observed = (body: () => void, close: () => void): void => {
      let failed = false,
        fault: unknown
      try {
        body()
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        close()
      } catch (error) {
        if (failed) throw combine(fault, error)
        throw error
      }
      if (failed) throw fault
    }
    const rollback = (): void => {
      if (!applied) return
      let failed = false,
        fault: unknown
      const record = (error: unknown) => {
        if (failed) fault = combine(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        state(advanced, true)
      } catch (error) {
        record(error)
      }
      let undone = false
      try {
        transaction.rollback()
        undone = true
        applied = false
      } catch (error) {
        record(error)
      }
      if (undone)
        try {
          const binding = state(advanced, false)
          if (advanced) binding.items = equipmentApply(npcPickupDeref, beforeRef, []) as Map<string, ItemRecord>
          advanced = false
          state(false, false)
        } catch (error) {
          record(error)
        }
      if (failed) throw fault
    }
    return {
      preflight(after) {
        state(after, after)
        observed(
          () => transaction.preflight(after),
          () => {
            state(after, after)
          },
        )
      },
      apply() {
        if (applied) throw new npcPickupError('NPC pickup item table transaction already applied')
        state(false, false)
        try {
          transaction.apply()
          applied = true
          const binding = state(false, true)
          binding.items = equipmentApply(npcPickupDeref, afterRef, []) as Map<string, ItemRecord>
          advanced = true
          state(true, true)
        } catch (error) {
          if (applied) {
            try {
              rollback()
            } catch (undo) {
              throw combine(error, undo)
            }
          } else
            try {
              state(false, false)
            } catch (close) {
              throw combine(error, close)
            }
          throw error
        }
      },
      rollback,
    }
  }

  _p_equipmentTransaction(transaction: OwnershipTransaction, before: Map<ItemEntity, NativeEquipmentProjection>, after: Map<ItemEntity, NativeEquipmentProjection>) {
    return __p_equipmentTransactionImpl(this, transaction, before, after)
  }

  stageForcedRemoval(id: string, expectedHolderId: string, draft: ScriptTransactionDraft): ForcedRemovalToken {
    return this._p_stageForcedRemoval(id, expectedHolderId, draft)
  }
  _p_stageForcedRemoval(id: string, expectedHolderId: string, draft: ScriptTransactionDraft, source?: SourceEquipmentBinding) {
    return __p_stageForcedRemovalImpl(this, id, expectedHolderId, draft, source)
  }
  finishDrop(id: string, token: ForcedRemovalToken, target: Readonly<NativeDropTarget>, draft: ScriptTransactionDraft) {
    return _finishDropImpl(this, id, token, target, draft)
  }

  /** Native4415C0 after a genuine4417A0 prefix, without reciprocal list
   * removal/Remove28. Keep ITEM_INV_LOCATION unchanged (newborn Gold uses0). */
  finishPickedItemDrop(id: string, expectedOwnerId: string, target: Readonly<NativeDropTarget>, draft: ScriptTransactionDraft) {
    return _finishPickedItemDropImpl(this, id, expectedOwnerId, target, draft)
  }

  /** Native4417A0 precedes66640: remove the ground loaded link, then expose
   * Inventory/parent before the recipient list is appended. Find/pose stay. */
  stageItemPickup(id: string, ownerId: string, draft: ScriptTransactionDraft) {
    return _stageItemPickupImpl(this, id, ownerId, draft)
  }

  /** Normal permission/Get4/Transfer32 checks belong to the reviewed host.
   * The sole ledger writer accepts only a privately minted detached item. */
  stageItemInsertion(id: string, ownerId: string, inventoryLocation: number, draft: ScriptTransactionDraft, removal?: ForcedRemovalToken) {
    return _stageItemInsertionImpl(this, id, ownerId, inventoryLocation, draft, removal)
  }

  finishDestruction(id: string, drop: DestructionDrop, draft: ScriptTransactionDraft) {
    return _finishDestructionImpl(this, id, drop, draft)
  }

  publicObjects(
    draft?: ScriptTransactionDraft,
  ): { id: string; mapId: string; location: Position; destroyed: boolean }[] {
    return [...this.items]
      .filter(([, record]) => record.groundCapable && record.initialOwner === null)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id]) => {
        const view = this.itemView(id, draft)!
        return { id, mapId: authorityMapId(view.map)!, location: view.location, destroyed: view.destroyed }
      })
  }

  actorInventory(draft?: ScriptTransactionDraft, allowCommittedWalkRead = false) {
    return _actorInventoryImpl(this, draft, allowCommittedWalkRead)
  }

  _p_committedActorInventory() {
    return __p_committedActorInventoryImpl(this)
  }

  carryCapacity(): number | null {
    const capacity = this.getCarryCapacity ? this.getCarryCapacity() : null
    if (capacity !== null && (!integer(capacity) || capacity < 1)) throw new Error('Invalid carrying capacity')
    return capacity
  }

  weightOf(id: string, universe?: GoldOwnershipUniverse, draft?: ScriptTransactionDraft, savedWeight?: AuthorityAmmoRestoreWeightContext) {
    return _weightOfImpl(this, id, universe, draft, savedWeight)
  }
  /** Internal host composition uses the existing authenticated source policy;
   * it must not copy a foreign item's current Item.weight as new evidence. */
  reviewedItemWeight(entity: ItemEntity): number {
    if (this.items.get(entity.sourcePath)?.entity !== entity)
      throw new Error('Carrying weight requires the exact retained item allocation')
    return this.weightOf(entity.sourcePath)
  }

  /** Callback-free current membership only. The genuine Input may add this
   * incoming record to its existing operand recipe, without receiving the
   * record or a new authority DTO. This never reviews Source providers. */
  assertNpcPickupNativeMembership(entity: ItemEntity, recipe?: AuthorityRawPlanningData) {
    return _assertNpcPickupNativeMembershipImpl(this, entity, recipe)
  }

  /** Native-only read for the bounded NPC66510 carrying rejection. A true
   * private binding authenticates the constructor record table and bind-once
   * Source callbacks; TypeScript-private public fields are never the proof.
   * Input may supply its existing structural operand recipe so each supplier
   * also closes the earlier carrying read. That recipe grants no membership. */
  readNpcPickupNativeWeight(entity: ItemEntity, inputOperands?: AuthorityRawPlanningData, metadataReview?: InventoryNpcPickupSupplierReview) {
    return _readNpcPickupNativeWeightImpl(this, entity, inputOperands, metadataReview)
  }

  weightedItems(rows: readonly InventoryItem[]): InventoryItem[] {
    return rows.map(({ weightProfile: _profile, ...row }) => ({ ...row, ...this.weightProjection(row.id) }))
  }

  weightProjection(id: string): Pick<InventoryItem, 'weight' | 'weightProfile'> {
    const weight = this.weightOf(id)
    return { weight, ...(this.carriedArmor.has(id) ? { weightProfile: 'original-starting-armor-v1' as const } : {}) }
  }

  totalWeight(rows: readonly { weight?: number }[]): number {
    let total = 0
    for (const row of rows) {
      if (!integer(row.weight) || row.weight < 0 || !Number.isSafeInteger(total + row.weight))
        throw new Error('Invalid total carrying weight')
      total += row.weight
    }
    return total
  }

  /** Enrich only private, authorized rows; public ground descriptors stay lean. */
  privateItems(rows: readonly InventoryItem[]) {
    return _privateItemsImpl(this, rows)
  }

  checkIncomingWeight(ids: readonly string[]) {
    return _checkIncomingWeightImpl(this, ids)
  }

  genericSupported(item: AuthorityEntity | undefined): item is ItemEntity {
    return !!(
      item?.base?.type === 'Generic' &&
      item.item &&
      Number.isSafeInteger(item.item.invLocation) &&
      item.item.invLocation >= 0 &&
      item.item.flags &&
      [...item.item.flags].length === 0
    )
  }

  /** Only explicitly bound mundane equipment joins the transfer universe.
   * Omitted original coverage/damage metadata is never interpreted as zero. */
  equipmentSupported(item: AuthorityEntity | undefined) {
    return _equipmentSupportedImpl(this, item)
  }

  groundSupported(entity: AuthorityEntity) {
    return _groundSupportedImpl(this, entity)
  }

  groundPositionValid(location: unknown, ignoreGroundId: string | null = null, map = this.map, avoidActors = true) {
    return _groundPositionValidImpl(this, location, ignoreGroundId, map, avoidActors)
  }
  nativeGroundPositionValid(location: unknown, map: AuthorityMap): location is Position {
    return (
      validPosition(location) &&
      location[0] >= 0 &&
      location[1] >= 0 &&
      sameAuthorityWorld(this.bindingMap, map) &&
      !!map.getTile(...location)?.type
    )
  }

  canDrop(itemId: string) {
    const record = this.items.get(itemId)
    return (
      !!record?.movable &&
      record.groundCapable &&
      this.groundSupported(record.entity) &&
      record.entity.visual === record.visualComponent &&
      record.entity.item === record.itemComponent &&
      this.itemIdentity(record.entity) === record.identity
    )
  }

  groundItems() {
    return _groundItemsImpl(this)
  }

  groundTarget(targetId: string) {
    return _groundTargetImpl(this, targetId)
  }

  preparePlacements(placements: Placement[], values: OwnWrite[]) {
    this._p_preparePlacements(placements, values)
  }
  _p_preparePlacements(placements: Placement[], values: OwnWrite[], generatedAmmo: ReadonlySet<ItemRecord> = new Set()) {
    return __p_preparePlacementsImpl(this, placements, values, generatedAmmo)
  }

  stagePlacementSectors(placements: Placement[], sectors: AuthoritySectorPlacement, generatedAmmo: ReadonlySet<ItemRecord> = new Set()) {
    return _stagePlacementSectorsImpl(this, placements, sectors, generatedAmmo)
  }
  prepareNativeOwnerPresence(retained: ReadonlyMap<string, NativeContainerRecord>, active: ReadonlyMap<string, NativeContainerRecord>, values: OwnWrite[], sectors: AuthoritySectorPlacement) {
    return _prepareNativeOwnerPresenceImpl(this, retained, active, values, sectors)
  }

  drop(itemId: string) {
    return _dropImpl(this, itemId)
  }

  pickup(targetId: string) {
    return _pickupImpl(this, targetId)
  }

  directGroundSpatialPlan(record: ItemRecord, location: Position, dropping: boolean) {
    return _directGroundSpatialPlanImpl(this, record, location, dropping)
  }

  transferGround(record: ItemRecord, location: Position, dropping: boolean) {
    return _transferGroundImpl(this, record, location, dropping)
  }

  keySupported(item: AuthorityEntity | undefined) {
    return _keySupportedImpl(this, item)
  }

  transferSupported(item: AuthorityEntity, actorItems: InventoryItem[]) {
    return (
      this.genericSupported(item) ||
      this.equipmentSupported(item) ||
      (this.standaloneKeys && !hasKeyRing(actorItems) && this.keySupported(item))
    )
  }

  hasKey(actor: AuthorityEntity, lockId: unknown) {
    return _hasKeyImpl(this, actor, lockId)
  }

  canEverUseKey(lockId: unknown) {
    return _canEverUseKeyImpl(this, lockId)
  }

  take(container: AuthorityEntity, itemId: string) {
    return this.transfer(container, itemId, 'take')
  }

  put(container: AuthorityEntity, itemId: string) {
    return this.transfer(container, itemId, 'put')
  }

  takeAll(container: AuthorityEntity) {
    return this.transfer(container, null, 'take-all')
  }

  transfer(container: AuthorityEntity, itemId: string | null, kind: 'take' | 'put' | 'take-all') {
    return _transferImpl(this, container, itemId, kind)
  }

  /** Share census inputs and validated layouts within one synchronous audience snapshot. */
  withNativePublicationCensus<T>(project: (scope: NativePublicationCensus) => T) {
    return _withNativePublicationCensusImpl(this, project)
  }

  validateCurrent(scope?: NativePublicationCensus) {
    return _validateCurrentImpl(this, scope)
  }

  /** A fresh complete ownership pass and detached actor projection share only
   * this synchronous invocation. No census or validation capability escapes. */
  validatedActorInventory(): Outcome<ActorInventory> {
    const inventory = this.validateCurrentAndInventory(true)
    if (!inventory) throw new Error('Actor inventory projection did not complete')
    return inventory
  }

  validateCurrentAndInventory(includeActor: boolean): Outcome<ActorInventory> | undefined {
    return this._p_validateCurrentAndInventory(includeActor).inventory
  }
  _p_validateCurrentAndInventory(includeActor: boolean, captured?: OwnershipValidationCensus, layouts?: OriginalInventoryLayoutReview) {
    return __p_validateCurrentAndInventoryImpl(this, includeActor, captured, layouts)
  }

  checkpointStates() {
    this.validateCurrent()
    const ownership = this.rawSnapshot()
    // A save must never bless a reciprocal but unsupported live transition.
    // Reuse the restore validator without applying its prepared transaction.
    this.validateCheckpoint(ownership)
    this.validateCheckpointWeight(ownership, this.carryCapacity())
    return ownership
  }

  /** Validate a fully checked ownership candidate against its saved build,
   * never the live build. Preparing the ownership transaction does not apply it. */
  validateCheckpointWeight(ownership: unknown, capacity: number | null, goldUniverse?: GoldOwnershipUniverse, equipment?: InventoryOriginalNpcEquipmentRestoreContext, savedWeight?: AuthorityAmmoRestoreWeightContext) {
    return _validateCheckpointWeightImpl(this, ownership, capacity, goldUniverse, equipment, savedWeight)
  }

  /** Saved quantities are a separate prepared-owner role. The normal/live
   * path above retains its exact calls and never discovers a restore by ID. */
  _p_validateSavedCheckpointWeight(ownership: unknown, capacity: number | null, universe: GoldOwnershipUniverse | undefined, equipment: InventoryOriginalNpcEquipmentRestoreContext | undefined, savedWeight: AuthorityAmmoRestoreWeightContext) {
    return __p_validateSavedCheckpointWeightImpl(this, ownership, capacity, universe, equipment, savedWeight)
  }

  validateCheckpoint(
    ownership: unknown,
    sharedSectors?: AuthoritySectorPlacement,
    goldUniverse?: GoldOwnershipUniverse,
    inventoryChanged = false,
  ): OwnershipTransaction {
    return this._p_validateCheckpointEquipment(ownership, sharedSectors, goldUniverse, inventoryChanged)
  }
  _p_validateCheckpointEquipment(ownership: unknown, sharedSectors?: AuthoritySectorPlacement, goldUniverse?: GoldOwnershipUniverse, inventoryChanged = false, equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>, sourceIntent = false) {
    return __p_validateCheckpointEquipmentImpl(this, ownership, sharedSectors, goldUniverse, inventoryChanged, equipment, sourceIntent)
  }
  _p_validateCheckpointEquipmentBody(ownership: unknown, sharedSectors?: AuthoritySectorPlacement, goldUniverse?: GoldOwnershipUniverse, inventoryChanged = false, equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>, sourceIntent = false, weightRecipe?: AuthorityRawPlanningData) {
    return __p_validateCheckpointEquipmentBodyImpl(this, ownership, sharedSectors, goldUniverse, inventoryChanged, equipment, sourceIntent, weightRecipe)
  }

  clear() {
    return _clearImpl(this)
  }
}

export const nativeEquipmentRemove = InventoryOwnership.prototype.stageNativeEquipmentRemoval,
  nativeEquipmentInsert = InventoryOwnership.prototype.stageNativeEquipmentInsertion
export function removeInventoryNativeEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageNativeEquipmentRemoval']>
): ForcedRemovalToken {
  return equipmentApply(nativeEquipmentRemove, owner, args)
}
export function insertInventoryNativeEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageNativeEquipmentInsertion']>
): void {
  equipmentApply(nativeEquipmentInsert, owner, args)
}

export const sourceEquipmentEnroll = InventoryOwnership.prototype.enrollOriginalNpcEquipment,
  sourceEquipmentPrepareRestore = InventoryOwnership.prototype.prepareOriginalNpcEquipmentRestore,
  sourceEquipmentRemove = InventoryOwnership.prototype.stageOriginalNpcEquipmentRemoval,
  sourceEquipmentInsert = InventoryOwnership.prototype.stageOriginalNpcEquipmentInsertion
export function enrollInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['enrollOriginalNpcEquipment']>
): void {
  equipmentApply(sourceEquipmentEnroll, owner, args)
}
export function prepareInventoryOriginalNpcEquipmentRestore(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['prepareOriginalNpcEquipmentRestore']>
): OwnershipTransaction {
  return equipmentApply(sourceEquipmentPrepareRestore, owner, args)
}
export function removeInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageOriginalNpcEquipmentRemoval']>
): ForcedRemovalToken {
  return equipmentApply(sourceEquipmentRemove, owner, args)
}
export function insertInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageOriginalNpcEquipmentInsertion']>
): void {
  equipmentApply(sourceEquipmentInsert, owner, args)
}

export const generatedAmmoPlacementRead = InventoryOwnership.readGeneratedAmmoPlacement
/** Defining private-role read only; never a Source or mutation permission. */
export function readInventoryGeneratedAmmoPlacement(
  owner: InventoryOwnership,
  universe: GeneratedOwnershipUniverse,
  entity: AuthorityEntity,
): boolean {
  return equipmentApply(generatedAmmoPlacementRead, InventoryOwnership, [owner, universe, entity]) === true
}

export const npcPickupIdentityMethods = equipmentFreeze(
  [
    'itemIdentity',
    'itemFlagsForIdentity',
    'itemInventoryLocationForIdentity',
    'identificationIdentityMatches',
    'originalItemGridIdentityMatches',
  ].map(name =>
    equipmentFreeze({ name, value: Object.getOwnPropertyDescriptor(InventoryOwnership.prototype, name)!.value }),
  ),
)
export const npcPickupNativeWeight = InventoryOwnership.prototype.readNpcPickupNativeWeight
export const npcPickupMembership = InventoryOwnership.prototype.assertNpcPickupNativeMembership
/** Identity/DATA fence only; never a Source review, weight or transfer grant. */
export function assertInventoryNpcPickupNativeMembership(
  owner: InventoryOwnership,
  entity: ItemEntity,
  recipe?: AuthorityRawPlanningData,
): void {
  equipmentApply(npcPickupMembership, owner, [entity, recipe])
}
/** Native Source membership/weight read only; no insertion or transfer grant. */
export function readInventoryNpcPickupNativeWeight(
  owner: InventoryOwnership,
  entity: ItemEntity,
  inputOperands?: AuthorityRawPlanningData,
  metadataReview?: InventoryNpcPickupSupplierReview,
): number {
  return equipmentApply(npcPickupNativeWeight, owner, [entity, inputOperands, metadataReview]) as number
}

export const sourceEquipmentSpatialPlan = InventoryOwnership.prototype.readOriginalNpcEquipmentSpatialPlan
export function readInventoryOriginalNpcEquipmentSpatialPlan(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['readOriginalNpcEquipmentSpatialPlan']>
): AuthorityItemSpatialPlan {
  return equipmentApply(sourceEquipmentSpatialPlan, owner, args) as AuthorityItemSpatialPlan
}

export const sourcePcDamageWearRead = InventoryOwnership.prototype.sourcePcDamageWearFingerprint
/** Pure same-draft image only; no native/item/source validation is bypassed. */
export function readInventoryOwnershipSourcePcDamageWearFingerprint(
  owner: InventoryOwnership,
  actor: ActorEntity,
  draft: ScriptTransactionDraft,
): string {
  return equipmentApply(sourcePcDamageWearRead, owner, [actor, draft]) as string
}

// Fixed defining-owner methods only. A shadowed public/TS-private provider never
// acquires the operation projection; its ordinary guarded path remains intact.
export const inventorySelectionOwnerView = InventoryOwnership.prototype.inventoryOwnerView,
  inventorySelectionItemView = InventoryOwnership.prototype.itemView,
  inventorySelectionCapture = InventoryOwnership.prototype.captureOriginalNpcEquipmentSelection,
  inventorySelectionDiagnostics = InventoryOwnership.prototype.originalNpcEquipmentSelectionDiagnostics
export const inventorySelectionPrototype = InventoryOwnership.prototype,
  inventorySelectionMethods: readonly (readonly [PropertyKey, unknown])[] = equipmentFreeze(
    Reflect.ownKeys(inventorySelectionPrototype)
      .filter(key => key !== 'constructor')
      .flatMap(key => {
        const d = npcPickupDescriptor(inventorySelectionPrototype, key)!
        return npcPickupHasOwn(d, 'value') ? [equipmentFreeze([key, d.value] as const)] : []
      }),
  ),
  inventorySelectionAccessors: readonly (readonly [PropertyKey, PropertyDescriptor])[] = equipmentFreeze(
    Reflect.ownKeys(inventorySelectionPrototype).flatMap(key => {
      const d = npcPickupDescriptor(inventorySelectionPrototype, key)!
      return npcPickupHasOwn(d, 'value') ? [] : [equipmentFreeze([key, equipmentFreeze(d)] as const)]
    }),
  )
export const inventorySelectionCallbackNames = Object.freeze([
  'nativeItemReview',
  'nativeItemWeight',
  'goldReview',
  'goldQuantity',
  'getCarryCapacity',
  'identificationReview',
  'originalItemGridReview',
  'validateOriginalGrid',
  'validateOriginalItemGrid',
  'nativeContainerProfile',
] as const)
export const inventorySelectionFields = Object.freeze([
  'actor',
  'bindingMap',
  'owners',
  'items',
  'invalidBaseline',
  'destroyed',
  'fixedItems',
  'fixedOwners',
  'nativeGoldLocations',
  'nativeGoldOwners',
  'fixedNativeGoldOwners',
  'identifiedItems',
  'originalItemLocations',
  'nativeItemPoses',
  'nativeItemParents',
  'ownerInventoryProjections',
  'retainedContainers',
  'nativeOwnerStates',
  'generatedGroups',
  'activeGenerated',
  'carriedArmor',
  'quarantinedItems',
  'quarantineCensusReviews',
  'nativeContainerProfile',
  'nativeItemReview',
  'nativeItemWeight',
  'goldReview',
  'getCarryCapacity',
  'validateOriginalGrid',
  'validateOriginalItemGrid',
] as const)
export function captureInventoryOriginalNpcEquipmentSelection(
  owner: InventoryOwnership,
  service: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): InventoryOriginalNpcEquipmentSelection | null {
  return equipmentApply(inventorySelectionCapture, owner, [service, expected, draft])
}
/** Additive counters only; never Source, validation or execution permission. */
export function readInventoryOriginalNpcEquipmentSelectionDiagnostics(
  owner: InventoryOwnership,
): InventoryOriginalNpcEquipmentSelectionDiagnostics {
  return equipmentApply(inventorySelectionDiagnostics, owner, [])
}

export const unmanagedInitialAmmo = InventoryOwnership.unmanagedInitialAmmo,
  unmanagedInitialAmmoActor = InventoryOwnership.unmanagedInitialAmmoActor
/** Exclusion from an Ammo partition only; requires separate initial Reference proof. */
export function readInventoryUnmanagedInitialAmmo(owner: InventoryOwnership, record: ItemRecord): boolean {
  return equipmentApply(unmanagedInitialAmmo, undefined, [owner, record]) as boolean
}
export function readInventoryUnmanagedInitialAmmoActor(owner: InventoryOwnership, record: OwnerRecord): boolean {
  return equipmentApply(unmanagedInitialAmmoActor, undefined, [owner, record]) as boolean
}

export interface InventoryNativePlanningHeld {
  readonly actor: AuthorityEntity
  readonly ownerId: string
  readonly inventoryIndex: number
  readonly items: readonly Readonly<{ id: string; slot: number; invLocation: number; entity: ItemEntity }>[]
}
export const nativePlanningHeld = InventoryOwnership.prototype.readNativePlanningHeld
export const nativePlanningItemParent = InventoryOwnership.prototype.readNativePlanningItemParent
export function readInventoryNativePlanningItemParent(
  owner: InventoryOwnership,
  raw: AuthorityRawPlanningData,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): ReturnType<InventoryOwnership['readNativePlanningItemParent']> {
  return equipmentApply(nativePlanningItemParent, owner, [raw, item, draft])
}
/** DATA producer only; the Native planner owns its actual invocation, captured
 * allocation leases and complete Source/Resource/Script planning reservation. */
export function readInventoryNativePlanningHeld(
  owner: InventoryOwnership,
  raw: AuthorityRawPlanningData,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): InventoryNativePlanningHeld {
  return equipmentApply(nativePlanningHeld, owner, [raw, actor, draft])
}

export const nativePlanningAmmo = InventoryOwnership.prototype.nativePlanningAmmo
export function readInventoryNativePlanningAmmo(
  owner: InventoryOwnership,
  entity: ItemEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ quantity: number; type: number }> | null {
  return equipmentApply(nativePlanningAmmo, owner, [entity, draft])
}
