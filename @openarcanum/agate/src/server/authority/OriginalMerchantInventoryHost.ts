// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { Serializer, Deserializer } from 'node:v8'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningRecord,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { OriginalFieldValue } from '@openarcanum/original-formats/maps/OriginalObject'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { isDeepStrictEqual, types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Flags from '../../shared/Flags'
import Vec2 from '../../shared/misc/Vec2'
import MovementPath from '../../shared/entity/MovementPath'
import AiState from '../../shared/entity/ai/State'
import WaypointList from '../../shared/entity/WaypointList'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  hasOriginalInventoryLayoutReview,
  validateOriginalInventoryLayout,
  originalInventoryFootprint,
  originalInventoryItemWeight,
  type OriginalInventoryFootprint,
  type OriginalInventoryInsertHost,
  type OriginalInventoryItemType,
} from '../trade/OriginalInventoryGrid'
import {
  stageOriginalInventoryArrangement,
  type OriginalInventoryArrangementPlan,
} from '../trade/OriginalInventoryArrangement'
import { originalInventoryRepairArtSelector } from '../trade/OriginalInventoryRepair'
import type { OriginalBarterItemFacts } from '../trade/OriginalBarterRules'
import AuthorityGold from './AuthorityGold'
import type AuthorityAmmo from './AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from './AuthorityAmmo'
import {
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoItemProjection,
  assertAuthorityAmmoRestoreWeight,
  readAuthorityAmmoRestoreWeightQuantity,
} from './AuthorityAmmo'
import type { OriginalGoldGridHost } from './AuthorityGold'
import type { OriginalNpcSourceMember } from './AuthorityNpcBirths'
import {
  readOriginalItemBirthHistory,
  readOriginalItemBirthSourceMember,
  type OriginalItemBirthSourceMember,
  type OriginalItemBirthHistory,
  type ItemBirth,
} from './AuthorityItemBirths'
import type InventoryOwnership from './InventoryOwnership'
import type { GoldOwnershipUniverse, ItemRecord, OwnerRecord, OwnershipSnapshot } from './InventoryOwnership'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from './OriginalGenerators'
import {
  assertOriginalMerchantInventoryContent,
  assertOriginalMerchantInventoryGenerator,
  type OriginalMerchantInventoryContent,
  type OriginalMerchantInventoryItem,
} from './OriginalMerchantInventoryContent'
import { readOriginalNpcCopyGraphConstructionSource, type StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import {
  originalStartingInventoryEcsItemMatches,
  originalStartingInventoryAllocationMember,
  type OriginalStartingInventoryArtProof,
} from './OriginalStartingInventoryEcs'
import {
  assertOriginalInventoryRecipeTemplate,
  type OriginalInventoryRecipeTemplate,
} from './OriginalInventoryRecipeContent'
import { assertOriginalAmmoBirthTemplate } from './OriginalAmmoBirthContent'
import type { OriginalStartupContent } from './OriginalStartup'
import {
  assertCapturedOriginalKeyLifecycle,
  type CapturedOriginalKeyLifecycle,
  type OriginalKeyLifecycleItem,
} from './OriginalKeyLifecycleContent'
import type { AuthorityEntity, AuthorityMap, InventoryEntry, ItemEntity } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import { readOriginalItemSpellFields, type OriginalItemSpellFields } from './OriginalItemSpellFields'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import {
  allocationLease,
  assertCurrent,
  captureItemSpellPrototype,
  check,
  enrollImmutableMerchantSourceDocuments,
  exactSource,
  inventoryMetadataProvider,
  inventorySourceApply,
  itemSpellHosts,
  nativeTypes,
  originSnapshot,
  readOriginalOrdinaryInventorySourceFacts,
  same,
  type CommonItemSource,
  type FixedItem,
  type FixedStock,
  type InventoryPins,
  type ItemSpellOriginProof,
  type ItemSpellProof,
  type ItemSpellPrototypeProof,
  type OriginalInventoryMetadataFence,
  type OriginalItemSpellOrigin,
  type OriginalItemSpellOriginContext,
  type OriginalItemSpellOriginSnapshot,
  type OriginalItemSpellSource,
  type OriginalMerchantInventoryHostOptions,
  type OriginalMerchantWeaponAttackRecord,
  type OriginalOrdinaryInventorySourceFacts,
  type SeededItem,
  type SeededOwner,
  type SelectedInventory,
  type SourceBrowseItem,
  type SourceItem,
} from './merchant-host/support'
import {
  _m__p_captureInitialSeed as __p_captureInitialSeedImpl,
  _m__p_assertSeedAllocation as __p_assertSeedAllocationImpl,
  _m__p_initialSeedSource as __p_initialSeedSourceImpl,
  _m_canProjectFixedNpcEquipmentSource as _canProjectFixedNpcEquipmentSourceImpl,
  _m_itemSpellSource as _itemSpellSourceImpl,
  _m_captureItemSpellOrigin as _captureItemSpellOriginImpl,
  _m__p_historicalSource as __p_historicalSourceImpl,
  _m__p_mintItemSpellOrigin as __p_mintItemSpellOriginImpl,
  _m_reviewItemSpellOrigin as _reviewItemSpellOriginImpl,
  _m_reviewItemSpellProof as _reviewItemSpellProofImpl,
  _m_barterSource as _barterSourceImpl,
  _m_commonSource as _commonSourceImpl,
  _m_pinFixedKey as _pinFixedKeyImpl,
  _m_assertSourceWorldMetadata as _assertSourceWorldMetadataImpl,
  _m_capturedKeyInventoryFootprint as _capturedKeyInventoryFootprintImpl,
  _m_nativeInventorySource as _nativeInventorySourceImpl,
  _m_writtenSource as _writtenSourceImpl,
  _m_schematicSource as _schematicSourceImpl,
  _m_genericUseSource as _genericUseSourceImpl,
  _m_itemDecaySource as _itemDecaySourceImpl,
  _m_reviewNativeItem as _reviewNativeItemImpl,
  _m_reviewStockContainer as _reviewStockContainerImpl,
  _m_startupTemplate as _startupTemplateImpl,
  _m_weight as _weightImpl,
  _m__p_weightForSavedRestore as __p_weightForSavedRestoreImpl,
  _m_assertAmmunitionPickupNoop as _assertAmmunitionPickupNoopImpl,
  _m_weaponAttackRecord as _weaponAttackRecordImpl,
  _m_ammunitionWeaponField as _ammunitionWeaponFieldImpl,
  _m_ammunitionWeaponSource as _ammunitionWeaponSourceImpl,
  _m_inventoryOwner as _inventoryOwnerImpl,
  _m_inventorySelection as _inventorySelectionImpl,
  _m_checkSelection as _checkSelectionImpl,
  _m_pinInventory as _pinInventoryImpl,
  _m_stageStockArrangement as _stageStockArrangementImpl,
  _m_barterItemFacts as _barterItemFactsImpl,
  _m_saleItemFacts as _saleItemFactsImpl,
} from './merchant-host/methods-1'
import {
  _m_assertHeldNativeItemDecayNoop as _assertHeldNativeItemDecayNoopImpl,
  _m_assertKeyInsertionFinalizerNoop as _assertKeyInsertionFinalizerNoopImpl,
  _m_assertNoCandidateKeyRing as _assertNoCandidateKeyRingImpl,
  _m_validateOwnership as _validateOwnershipImpl,
  _m_checkCopiedEntries as _checkCopiedEntriesImpl,
  _m_assertCopiedInventory as _assertCopiedInventoryImpl,
  _m_reviewAdditionalRecipient as _reviewAdditionalRecipientImpl,
  _m_nativeItemInsertionHost as _nativeItemInsertionHostImpl,
  _m_insertionCapabilities as _insertionCapabilitiesImpl,
} from './merchant-host/methods-2'
export {
  readOriginalItemSpellOrigin,
  readOriginalItemSpellSource,
  readOriginalMerchantSourceCopyDiagnostics,
  readOriginalOrdinaryInventoryFootprint,
  readOriginalOrdinaryInventorySourceFacts,
  type NativeAmmunitionWeaponSource,
  type NativeInventoryItemSource,
  type NativeItemDecaySource,
  type OriginalFixedDaggerInventorySource,
  type OriginalInventoryMetadataFence,
  type OriginalItemSpellOrigin,
  type OriginalItemSpellOriginContext,
  type OriginalItemSpellOriginReading,
  type OriginalItemSpellOriginSnapshot,
  type OriginalItemSpellSource,
  type OriginalMerchantInventoryHostOptions,
  type OriginalMerchantWeaponAttackRecord,
  type OriginalOrdinaryInventorySourceFacts,
  type SourceBrowseItem,
  type SourceSaleItemFacts,
} from './merchant-host/support'

export default class OriginalMerchantInventoryHost {
  readonly fixed = new Map<string, FixedItem>()
  readonly _p_seeded = new Map<string, SeededItem>()
  _p_seedOwner: SeededOwner | undefined
  readonly copied: ReadonlyMap<string, OriginalMerchantInventoryItem>
  readonly born = new WeakMap<OriginalInventoryRecipeTemplate, SourceItem>()
  readonly stock: FixedStock
  readonly starterGold: ItemEntity
  readonly starterClothing: ItemEntity
  readonly _p_startingClothing: ItemEntity
  readonly pc: Readonly<{
    entity: AuthorityEntity
    id: string
    sourcePath: string
    base: AuthorityEntity['base']
    critter: AuthorityEntity['critter']
    pc: unknown
    prototype: unknown
  }>
  readonly inventoryDrafts = new WeakMap<ScriptTransactionDraft, InventoryPins>()
  itemSpellClosed = false
  readonly _p_itemSpellOptions: OriginalMerchantInventoryHostOptions
  /** Actual same-world capability; the legacy bound-method facade is not its brand. */
  readonly _p_itemSpellFixedKeys: CapturedOriginalKeyLifecycle | undefined
  readonly _p_itemSpellFixed = new WeakMap<
    ItemEntity,
    {
      readonly source: OriginalMerchantInventoryItem
      readonly lease?: EntityAllocationLease
      readonly prototype?: ItemSpellPrototypeProof
    }
  >()
  readonly _p_itemSpellHistoricalPrototypes = new WeakMap<Entity, ItemSpellPrototypeProof>()
  readonly originalGrid: OriginalGoldGridHost
  assertBindings(ownership: InventoryOwnership, gold: AuthorityGold): void {
    check(
      this.options.ownership === ownership && this.options.gold() === gold && gold.ownership === ownership,
      'inventory host belongs to another ownership/currency world',
    )
    check(this.reviewStockContainer(this.stock.entity), 'stock binding changed')
  }
  constructor(readonly options: OriginalMerchantInventoryHostOptions) {
    const keys = options.capturedFixedKeys
    if (keys) assertCapturedOriginalKeyLifecycle(keys, options.ownership)
    this._p_itemSpellFixedKeys = keys
    this.options = Object.freeze({
      ...options,
      gold: options.gold.bind(options),
      sourceMember: options.sourceMember.bind(options),
      ...(options.ammoOwner ? { ammoOwner: options.ammoOwner.bind(options) } : {}),
      ...(options.itemSourceMember ? { itemSourceMember: options.itemSourceMember.bind(options) } : {}),
      ...(options.itemSourceHistory ? { itemSourceHistory: options.itemSourceHistory.bind(options) } : {}),
      ...(keys
        ? {
            capturedFixedKeys: Object.freeze({
              contentIdentity: keys.contentIdentity,
              source: keys.source.bind(keys),
              assertCurrent: keys.assertCurrent.bind(keys),
              review: keys.review.bind(keys),
            }),
          }
        : {}),
      pcCarryCapacity: options.pcCarryCapacity.bind(options),
      npcCarryCapacity: options.npcCarryCapacity.bind(options),
      stageNpcCheckWield: options.stageNpcCheckWield.bind(options),
    })
    options = this.options
    this._p_itemSpellOptions = options
    const { content, generator, ownership } = options
    enrollImmutableMerchantSourceDocuments(content)
    check(
      content.generatorIdentity === generator.identity &&
        content.sourceNpcId === generator.copySource.npc.sourceId &&
        (generator.copySource.npc.raw.Critter as { goldId: unknown }).goldId === null,
      'merchant generator or original null cache differs',
    )
    this.copied = new Map(content.copiedItems.map(source => [source.sourceId, source]))
    check(
      this.copied.size === 7 && generator.copySource.children.every(row => this.copied.has(row.sourceId)),
      'copied source closure differs',
    )
    const spellPrototypes = new WeakMap<Entity, ItemSpellPrototypeProof>()
    for (const source of content.fixedItems) {
      const entity = ownership.items.get(source.sourceId)?.entity
      check(
        entity &&
          matchesOriginalGeneratorDocument(entity, source.raw) &&
          entity.map.entityManager.entities.get(entity.id) === entity,
        'fixed stock item is not the captured registered source instance',
      )
      const allocation = entity as unknown as Entity
      check(
        Array.isArray(allocation.components) &&
          allocation.components.length === Object.keys(source.raw).length &&
          allocation.components.every(token => Object.hasOwn(source.raw, token.componentName || token.name)),
        'fixed stock component closure differs from the captured source',
      )
      this.fixed.set(source.sourceId, {
        source,
        entity,
        runtimeId: entity.id,
        base: entity.base,
        item: entity.item,
        prototype: Reflect.get(entity, 'prototype'),
        components: allocation.components,
        tokens: [...allocation.components],
        componentObjects: Object.keys(source.raw).map(name => {
          const key = name[0]!.toLowerCase() + name.slice(1)
          return { key, value: Reflect.get(entity, key) }
        }),
        ...(allocation.manager instanceof Manager
          ? { lease: allocationLease.call(allocation.manager, allocation) }
          : {}),
      })
      const canonical =
        allocation.manager instanceof Manager
          ? allocation.manager.prototypes.get(String(entity.base.prototype))
          : undefined
      if (canonical && !spellPrototypes.has(canonical))
        spellPrototypes.set(canonical, captureItemSpellPrototype(canonical))
      this._p_itemSpellFixed.set(entity, {
        source,
        lease: this.fixed.get(source.sourceId)!.lease,
        prototype: canonical && spellPrototypes.get(canonical),
      })
    }
    check(this.fixed.size === 28, 'complete stock item partition is required')
    if (options.initialSeedSource === true) this._p_captureInitialSeed()
    const stockOwner = ownership.owners.get(content.stockId),
      stock = stockOwner?.entity,
      allocation = stock as unknown as Entity
    check(
      stock &&
        stock.container &&
        stock.base.type === 'Container' &&
        stockOwner!.component === stock.container &&
        stockOwner!.inventorySource === content.stockRecipe &&
        stock.sourcePath === content.stockId &&
        stock.map.entityManager.entities.get(stock.id) === stock &&
        matchesOriginalGeneratorDocument(stock, content.stockRaw) &&
        Array.isArray(allocation.components) &&
        allocation.components.length === Object.keys(content.stockRaw).length &&
        allocation.components.every(token => Object.hasOwn(content.stockRaw, token.componentName || token.name)) &&
        Object.entries(content.stockRaw).every(([name, shape]) =>
          exactSource(Reflect.get(stock, name[0]!.toLowerCase() + name.slice(1)), shape),
        ),
      'stock Container is not the exact captured source owner',
    )
    this.stock = {
      entity: stock,
      runtimeId: stock.id,
      base: stock.base,
      container: stock.container,
      map: stock.map,
      mapId: stock.map.id,
      manager: stock.map.entityManager,
      prototype: Reflect.get(stock, 'prototype'),
      components: allocation.components,
      tokens: [...allocation.components],
      componentObjects: Object.keys(content.stockRaw).map(name => {
        const key = name[0]!.toLowerCase() + name.slice(1)
        return { key, value: Reflect.get(stock, key) }
      }),
    }
    const carried = [...ownership.items.values()].filter(row => row.initialOwner === ownership.actor.sourcePath)
    const gold = carried.filter(row => row.type === 'Gold'),
      clothing = carried.filter(row => row.type === 'Armor')
    check(
      gold.length === 1 &&
        gold[0]!.entity.gold?.quantity === options.startup.content.goldQuantity &&
        clothing.length === 1,
      'exact original starting inventory is required',
    )
    this.starterGold = gold[0]!.entity
    this.starterClothing = clothing[0]!.entity
    this._p_startingClothing = this.starterClothing
    const actor = ownership.actor
    check(
      actor.base.type === 'Pc' &&
        actor.base.prototype === 16086 &&
        actor.sourcePath === '16086.json' &&
        actor.critter &&
        ownership.owners.get(actor.sourcePath)?.entity === actor &&
        ownership.owners.get(actor.sourcePath)?.component === actor.critter &&
        actor.map.entityManager.entities.get(actor.id) === actor,
      'current original PC allocation is required',
    )
    this.pc = Object.freeze({
      entity: actor,
      id: actor.id,
      sourcePath: actor.sourcePath,
      base: actor.base,
      critter: actor.critter,
      pc: Reflect.get(actor, 'pc'),
      prototype: Reflect.get(actor, 'prototype'),
    })
    this.originalGrid = {
      validateOwnership: (snapshot, records) => this.validateOwnership(snapshot, records),
      insertionHost: (itemId, recipientId, draft) => this.insertionHost(itemId, recipientId, draft),
      stageNpcCheckWield: (id, draft, invocation) => options.stageNpcCheckWield(id, draft, invocation),
    }
    itemSpellHosts.add(this)
  }

  /** Capture only the genuine already-loaded seed partition. Legacy authored
   * hosts without native allocation authority retain their previous behavior;
   * they cannot use this new Source arm. No Lifecycle/transfer role is minted. */
  _p_captureInitialSeed() {
    return __p_captureInitialSeedImpl(this)
  }

  _p_assertSeedAllocation(proof: SeededItem, entity: ItemEntity) {
    return __p_assertSeedAllocationImpl(this, proof, entity)
  }

  /** Seed Source remains exact original data, without CopyEcs's Dynamic flag.
   * Only actual Ammo quantity and Ownership lifecycle projections may differ.
   * Non-Ammo seed rows gain no mutable flags, parent, grid or effect profile. */
  _p_initialSeedSource(proof: SeededItem, entity: ItemEntity) {
    return __p_initialSeedSourceImpl(this, proof, entity)
  }

  /** Operation-path admission only: actual fixed ordinary Source and native
   * allocation closure, never a Source/ownership validation verdict. Born and
   * copied providers keep their original independently guarded read path. */
  canProjectFixedNpcEquipmentSource(entity: ItemEntity, ownership: InventoryOwnership) {
    return _canProjectFixedNpcEquipmentSourceImpl(this, entity, ownership)
  }

  /** Metadata follows fixed source membership or the genuine retained birth
   * callback. Pending allocations additionally require their sealed universe;
   * a prototype number, caller member DTO or copied universe is insufficient. */
  itemSpellSource(entity: ItemEntity, universe?: GoldOwnershipUniverse, metadataFence?: OriginalInventoryMetadataFence) {
    return _itemSpellSourceImpl(this, entity, universe, metadataFence)
  }

  /** Detach provenance while the ordinary source facet is still genuine. The
   * resulting capability survives consumption, but cannot serve as that facet. */
  captureItemSpellOrigin(facet: OriginalItemSpellSource, context: { readonly references: AuthorityRuntimeReferences; readonly manager: Manager }) {
    return _captureItemSpellOriginImpl(this, facet, context)
  }

  /** A saved declaration alone is untrusted. Join it to this world's branded
   * source family and the exact prepared reference allocation, including an
   * inert actor:null row. Parent/target execution is a separate caller proof. */
  restoreItemSpellOrigin(value: unknown, context: OriginalItemSpellOriginContext): OriginalItemSpellOrigin {
    const snapshot = originSnapshot(value)
    return this._p_mintItemSpellOrigin(snapshot, context.references, context.manager, context)
  }

  _p_historicalSource(snapshot: OriginalItemSpellOriginSnapshot, manager: Manager, universe?: GoldOwnershipUniverse) {
    return __p_historicalSourceImpl(this, snapshot, manager, universe)
  }

  _p_mintItemSpellOrigin(snapshot: OriginalItemSpellOriginSnapshot, references: AuthorityRuntimeReferences, manager: Manager, context?: OriginalItemSpellOriginContext) {
    return __p_mintItemSpellOriginImpl(this, snapshot, references, manager, context)
  }

  reviewItemSpellOrigin(proof: ItemSpellOriginProof, context?: OriginalItemSpellOriginContext) {
    return _reviewItemSpellOriginImpl(this, proof, context)
  }

  reviewItemSpellProof(proof: ItemSpellProof, metadataFence?: OriginalInventoryMetadataFence) {
    return _reviewItemSpellProofImpl(this, proof, metadataFence)
  }

  /** Revokes only this metadata facet. Other inventory services retain their
   * established teardown boundary; retained tokens hold no world graph. */
  disposeItemSpellSources(): void {
    this.itemSpellClosed = true
    itemSpellHosts.delete(this)
  }

  /** Merchant goods retain their separate source admission. Keys cannot gain
   * barter facts by sharing the common grid/weight/identification machinery. */
  barterSource(entity: ItemEntity, universe?: GoldOwnershipUniverse, metadataFence?: OriginalInventoryMetadataFence, publicationLayout = false) {
    return _barterSourceImpl(this, entity, universe, metadataFence, publicationLayout)
  }

  commonSource(entity: ItemEntity, universe?: GoldOwnershipUniverse, publicationLayout = false) {
    return _commonSourceImpl(this, entity, universe, publicationLayout)
  }

  sourceInventoryLocation(source: CommonItemSource): number {
    return source.type === 'Key'
      ? (source as OriginalKeyLifecycleItem).inventoryLocation
      : (source as SourceItem).barter.inventoryLocation
  }

  pinFixedKey(draft: ScriptTransactionDraft, entity: ItemEntity, source: OriginalKeyLifecycleItem) {
    return _pinFixedKeyImpl(this, draft, entity, source)
  }

  /** Same-world identity only; do not call a replaceable public assertion
   * from a source reader. Existing generic merchant methods stay unchanged. */
  assertSourceWorld(ownership: InventoryOwnership): void {
    check(
      itemSpellHosts.has(this) &&
        !this.itemSpellClosed &&
        this.options === this._p_itemSpellOptions &&
        this._p_itemSpellOptions.ownership === ownership,
      'native inventory source host expired or belongs to another world',
    )
  }

  /** Defining metadata lifetime only. No options/getter/provider dispatch. */
  assertSourceWorldMetadata(ownership: InventoryOwnership) {
    return _assertSourceWorldMetadataImpl(this, ownership)
  }

  /** Held Key entries keep their genuine captured lifecycle source. This
   * grants geometry only; incoming Keys/KeyRing effects remain separate. */
  capturedKeyInventoryFootprint(entity: ItemEntity, ownership: InventoryOwnership, metadataFence?: OriginalInventoryMetadataFence) {
    return _capturedKeyInventoryFootprintImpl(this, entity, ownership, metadataFence)
  }

  /** Fixed Merchant source identity only. External birth catalogues keep their
   * own source identities in the containing world and per-item witnesses. */
  sourceContentIdentity(ownership: InventoryOwnership): string {
    merchantSourceWorld.call(this, ownership)
    return this._p_itemSpellOptions.content.identity
  }

  nativeInventorySource(entity: ItemEntity, universe?: GoldOwnershipUniverse) {
    return _nativeInventorySourceImpl(this, entity, universe)
  }

  /** Read current Written fields only after the complete original allocation,
   * immutable template and lifecycle join. A numeric DTO grants no Use. */
  writtenSource(entity: ItemEntity, universe?: GoldOwnershipUniverse) {
    return _writtenSourceImpl(this, entity, universe)
  }

  /**462540's current item/prototype comparison inputs. This read grants no
   * ownership or craft permission; a caller must join the actual held list. */
  schematicSource(entity: ItemEntity) {
    return _schematicSourceImpl(this, entity)
  }

  genericUseSource(entity: ItemEntity) {
    return _genericUseSourceImpl(this, entity)
  }

  itemDecaySource(entity: ItemEntity) {
    return _itemDecaySourceImpl(this, entity)
  }

  /** Native lifecycle admission follows exact captured allocations. The copied
   * seven-item equipment partition keeps its separate existing constraints. */
  reviewNativeItem(entity: ItemEntity, publicationLayout = false) {
    return _reviewNativeItemImpl(this, entity, publicationLayout)
  }

  /** The native 960-cell stock holder is an exact captured source allocation.
   * Only the independent ownership ledger projects its mutable list/count. */
  reviewStockContainer(entity: AuthorityEntity, universe?: GoldOwnershipUniverse) {
    return _reviewStockContainerImpl(this, entity, universe)
  }

  startupTemplate(entity: ItemEntity) {
    return _startupTemplateImpl(this, entity)
  }
  identificationSource(entity: ItemEntity): readonly string[] | null {
    const source = this.commonSource(entity)
    if (source) return source.sourceFlags
    if (entity.base.type !== 'Gold' || (entity !== this.starterGold && !this.options.gold()?.reviewGold(entity)))
      return null
    this.startupTemplate(entity)
    return (this.options.startup.templates.gold.raw.Item as { flags: readonly string[] }).flags
  }
  itemGridSource(entity: ItemEntity): number | null {
    if (entity.base.type === 'Gold') return null
    const source = this.commonSource(entity)
    return source ? this.sourceInventoryLocation(source) : null
  }
  footprint(entity: ItemEntity, publicationLayout = false): OriginalInventoryFootprint {
    return (
      this.options.fixedDaggerSource?.(entity)?.footprint ??
      this.commonSource(entity, undefined, publicationLayout)?.footprint ??
      this.startupTemplate(entity).footprint
    )
  }
  weight(entity: ItemEntity, universe?: GoldOwnershipUniverse, draft?: ScriptTransactionDraft, savedWeight?: AuthorityAmmoRestoreWeightContext) {
    return _weightImpl(this, entity, universe, draft, savedWeight)
  }

  /** Capacity validation selects saved quantity only after the complete
   * current/construction Source comparison. It never changes that comparison. */
  _p_weightForSavedRestore(entity: ItemEntity, universe: GoldOwnershipUniverse | undefined, draft: ScriptTransactionDraft | undefined, savedWeight: AuthorityAmmoRestoreWeightContext) {
    return __p_weightForSavedRestoreImpl(this, entity, universe, draft, savedWeight)
  }

  /** Native4CBAA0 ->4CB800 ->4CB830 reads ITEM_SPELL_1 (field100)
   * first and returns at10000. No later slot/effect lookup or RNG is reached.
   * This void assertion grants no item/transfer authority and never guesses
   * that an unsupported reached effect is harmless. */
  assertAmmunitionPickupNoop(entity: ItemEntity, universe?: GoldOwnershipUniverse) {
    return _assertAmmunitionPickupNoopImpl(this, entity, universe)
  }

  /** Complete immutable Source record only. Reference/allocation and caller
   * ownership joins remain the separate defining weapon-facet entry. This
   * never grants equipment, wield, transfer or attack permission. */
  weaponAttackRecord(entity: ItemEntity, ownership: InventoryOwnership, universe?: GoldOwnershipUniverse) {
    return _weaponAttackRecordImpl(this, entity, ownership, universe)
  }

  /** A selected native field only. The no-ammo branch must not reach the
   * later consumption port. Full defining Source comparison still precedes it. */
  ammunitionWeaponField(entity: ItemEntity, field: 'ammoType' | 'consumption', universe?: GoldOwnershipUniverse) {
    return _ammunitionWeaponFieldImpl(this, entity, field, universe)
  }

  /** Complete original membership/field review precedes these two scalar
   * inputs. Numeric weapon components alone do not grant Source permission. */
  ammunitionWeaponSource(entity: ItemEntity, universe?: GoldOwnershipUniverse) {
    return _ammunitionWeaponSourceImpl(this, entity, universe)
  }

  inventoryOwner(ownerId: string, draft: ScriptTransactionDraft) {
    return _inventoryOwnerImpl(this, ownerId, draft)
  }

  inventorySelection(ownerId: string, draft: ScriptTransactionDraft, browse: boolean) {
    return _inventorySelectionImpl(this, ownerId, draft, browse)
  }

  checkSelection(before: SelectedInventory, after: SelectedInventory, mode: 'repair' | 'arrange' | 'browse') {
    return _checkSelectionImpl(this, before, after, mode)
  }

  pinSelectedKeys(draft: ScriptTransactionDraft, selected: SelectedInventory): void {
    for (const row of selected.items)
      if (row.facts.type === 'Key') {
        const source = this.commonSource(row.entity)
        check(source?.type === 'Key', 'selected Key lacks captured fixed lifecycle metadata')
        this.pinFixedKey(draft, row.entity, source as OriginalKeyLifecycleItem)
      }
  }

  /** Join the common item coordinator even for a read-only source selection.
   * Its preflight runs before registration/ownership writes; an ordinary late
   * draft participant would allow a stale private browse page to observe them. */
  pinInventory(draft: ScriptTransactionDraft, checkCurrent: () => void) {
    return _pinInventoryImpl(this, draft, checkCurrent)
  }

  /** Prove the exact no-op branch of005761D0/005764B0. Broader repair mutators
   * are deliberately unavailable: no duplicate, invalid parent/Inventory or
   * non-selector1 ART is normalized into an accepted merchant inventory. */
  assertInventoryRepairNoop(ownerId: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const captured = this.inventorySelection(ownerId, draft, false)
      this.pinSelectedKeys(draft, captured)
      this.pinInventory(draft, () =>
        this.checkSelection(captured, this.inventorySelection(ownerId, draft, false), 'repair'),
      )
    })
  }

  /** Native004670A0 horizontal arrangement of the exact source stock. Gold
   * must already have been swept through the currency service in this draft. */
  stageStockArrangement(stockId: string, draft: ScriptTransactionDraft) {
    return _stageStockArrangementImpl(this, stockId, draft)
  }

  /** Ordered private DTO facts only. Identification, grid and Gold quantities
   * come from the same draft's ownership/currency ledgers, never stale fields. */
  browseStock(stockId: string, draft: ScriptTransactionDraft): readonly SourceBrowseItem[] {
    return draft.guard(() => {
      check(stockId === this.options.content.stockId, 'browse requires the captured stock Container')
      const captured = this.inventorySelection(stockId, draft, true)
      this.pinInventory(draft, () =>
        this.checkSelection(captured, this.inventorySelection(stockId, draft, true), 'browse'),
      )
      return Object.freeze(captured.items.map(row => row.facts))
    })
  }

  /** Native quote inputs stay source-backed across a legitimate same-draft
   * transfer. The candidate owns identification and icon location; it cannot
   * replace the exact captured fixed item or source5 allocation. */
  barterItemFacts(itemId: string, draft: ScriptTransactionDraft) {
    return _barterItemFactsImpl(this, itemId, draft)
  }

  /** Only exact ordinary items already held by the reviewed PC are sale
   * candidates. Native acceptance, BuyObject17, merchant flags and price remain
   * separate services. The source pin permits a legitimate PC->stock transfer
   * later in this same draft, without adopting a different item or source. */
  saleItemFacts(itemId: string, draft: ScriptTransactionDraft) {
    return _saleItemFactsImpl(this, itemId, draft)
  }

  /** Owner-private ordinary sale rows use the same complete PC list/ART proof
   * as repair. Reviewed startup Gold/Armor are validated but never offered as
   * ordinary goods; unreviewed rows fault instead of disappearing silently. */
  pcSaleRows(draft: ScriptTransactionDraft): readonly SourceBrowseItem[] {
    return draft.guard(() => {
      const selected = this.inventorySelection(this.pc.sourcePath, draft, true)
      this.pinSelectedKeys(draft, selected)
      this.pinInventory(draft, () =>
        this.checkSelection(selected, this.inventorySelection(this.pc.sourcePath, draft, true), 'browse'),
      )
      return Object.freeze(selected.items.filter(row => nativeTypes.has(row.facts.type)).map(row => row.facts))
    })
  }

  /** Primary00468010 uses004612A0's Inventory/parent accessor and0049B290's
   * basic prototype, not NAME. Held source items are ineligible unless their
   * holder is basic3023/runtime3043. Neither reviewed PC nor stock is that
   * holder.00468110 then only clears type25 events, absent from the current
   * strictly admitted native host queue (type22 only). */
  assertHeldNativeItemDecayNoop(itemId: string, draft: ScriptTransactionDraft) {
    return _assertHeldNativeItemDecayNoopImpl(this, itemId, draft)
  }

  /**00466A00 runs after Insert21. Its Key branch can append into a Ring and
   * consume the retained item, so only the real candidate's absent-Ring branch
   * is admitted. A pre-insertion absence check cannot replace this finalizer. */
  assertKeyInsertionFinalizerNoop(itemId: string, recipientId: string, draft: ScriptTransactionDraft) {
    return _assertKeyInsertionFinalizerNoopImpl(this, itemId, recipientId, draft)
  }

  assertNoCandidateKeyRing(draft: ScriptTransactionDraft) {
    return _assertNoCandidateKeyRingImpl(this, draft)
  }

  validateOwnership(snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) {
    return _validateOwnershipImpl(this, snapshot, records)
  }

  checkCopiedEntries(graph: StagedOriginalNpcCopy, entries: readonly InventoryEntry[], entity: (id: string) => ItemEntity | undefined, location: (id: string) => number | undefined, parent: (id: string) => string | null | undefined, destroyed: (id: string) => boolean) {
    return _checkCopiedEntriesImpl(this, graph, entries, entity, location, parent, destroyed)
  }

  /** AI compares the live physical document with this validated projection;
   * same-draft candidate inventory is checked separately, never substituted for
   * physical state before authoritative participants apply their writes. */
  assertCopiedInventory(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft) {
    return _assertCopiedInventoryImpl(this, graph, draft)
  }

  reviewAdditionalRecipient(entity: AuthorityEntity, universe?: GoldOwnershipUniverse) {
    return _reviewAdditionalRecipientImpl(this, entity, universe)
  }

  /** Source-backed default placement only. Normal transfer/Get hooks and the
   * sole ownership mutation remain the caller's same-draft responsibilities. */
  nativeItemInsertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft) {
    return _nativeItemInsertionHostImpl(this, itemId, recipientId, draft)
  }

  insertionHost(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    return this.insertionCapabilities(itemId, recipientId, draft, true)
  }

  insertionCapabilities(itemId: string, recipientId: string, draft: ScriptTransactionDraft, goldItem: boolean) {
    return _insertionCapabilitiesImpl(this, itemId, recipientId, draft, goldItem)
  }
}

// Capture the actual implementation once; shadowing public/TS-private methods
// on a genuine host cannot turn arbitrary DTOs into a spell source proof.
export const itemSpellBarterSource = OriginalMerchantInventoryHost.prototype['barterSource']
export const reviewItemSpellProof = OriginalMerchantInventoryHost.prototype['reviewItemSpellProof']
export const reviewItemSpellOrigin = OriginalMerchantInventoryHost.prototype['reviewItemSpellOrigin']

export const merchantSourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
export const merchantSourceMetadata = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata
export const merchantCommonSource = OriginalMerchantInventoryHost.prototype['commonSource']
export const merchantStartupTemplate = OriginalMerchantInventoryHost.prototype['startupTemplate']
export const merchantNativeReview = OriginalMerchantInventoryHost.prototype.reviewNativeItem
export const reviewInventoryGold = AuthorityGold.prototype.reviewGold

export const merchantKeyInventoryFootprint = OriginalMerchantInventoryHost.prototype.capturedKeyInventoryFootprint
/** Actual captured Key source only; no spell-facet or generic1x1 fallback. */
export function readOriginalCapturedKeyInventoryFootprint(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalInventoryFootprint {
  return inventorySourceApply(merchantKeyInventoryFootprint, owner, [entity, ownership, metadataFence])
}

export const inventoryMetadataItemSpellSource = OriginalMerchantInventoryHost.prototype.itemSpellSource
/** Extra operand fence only; actual provider result/fault is always retained. */
export function reviewOriginalInventoryMetadataSupplier<T>(
  review: OriginalInventoryMetadataFence,
  supplier: () => T,
): T {
  return inventoryMetadataProvider(review, supplier)
}
export function npcOrdinarySource(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  review: OriginalInventoryMetadataFence,
): OriginalOrdinaryInventorySourceFacts | null {
  inventorySourceApply(merchantSourceWorld, owner, [ownership])
  if (entity.base.type !== 'Food' && entity.base.type !== 'Generic' && entity.base.type !== 'Written') return null
  const token = inventorySourceApply(inventoryMetadataItemSpellSource, owner, [
    entity,
    undefined,
    review,
  ]) as OriginalItemSpellSource | null
  return token ? readOriginalOrdinaryInventorySourceFacts(token, entity, ownership, review) : null
}
/** Defining-owner Source review for the actual NPC carrying scope. This does
 * not extend the separate private initial-record native admission role. */
export function reviewOriginalNpcInventoryItem(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  review: OriginalInventoryMetadataFence,
): boolean {
  return npcOrdinarySource(owner, entity, ownership, review) !== null
}
export function readOriginalNpcInventoryItemWeight(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  review: OriginalInventoryMetadataFence,
): number {
  const source = npcOrdinarySource(owner, entity, ownership, review)
  check(source, 'NPC carrying item lacks an actual ordinary inventory Source proof')
  const weight = source.fields.ITEM_WEIGHT,
    adjustment = source.fields.ITEM_MAGIC_WEIGHT_ADJ
  check(
    typeof weight === 'number' && Number.isInteger(weight) && weight >= 0 && weight <= 0x7fffffff && adjustment === 0,
    'NPC carrying Source weight requires nonnegative unadjusted ordinary metadata',
  )
  return originalInventoryItemWeight({
    type: source.type,
    baseWeight: weight,
    effectiveMagicWeightAdjustment: 0,
    ammoQuantity: null,
  })
}

export const equipmentSelectionWeakGet = WeakMap.prototype.get,
  equipmentSelectionWeakHas = WeakSet.prototype.has,
  equipmentSelectionFrozen = Object.isFrozen,
  equipmentSelectionLeasePure = Manager.prototype.isEntityAllocationLeaseCallbackFree,
  equipmentSelectionFixed = OriginalMerchantInventoryHost.prototype.canProjectFixedNpcEquipmentSource
/** Read-only defining-owner admission; no DTO or profile can mint fixed Source. */
export function canProjectOriginalFixedNpcEquipmentSource(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
): boolean {
  return inventorySourceApply(equipmentSelectionFixed, owner, [entity, ownership])
}

export const merchantWeaponAttackRecord = OriginalMerchantInventoryHost.prototype.weaponAttackRecord
/** Defining Source-data reader, never an operation or stored verdict. */
export function readOriginalMerchantWeaponAttackRecord(
  owner: OriginalMerchantInventoryHost,
  ownership: InventoryOwnership,
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
): OriginalMerchantWeaponAttackRecord | null {
  return inventorySourceApply(merchantWeaponAttackRecord, owner, [
    entity,
    ownership,
    universe,
  ]) as OriginalMerchantWeaponAttackRecord | null
}
