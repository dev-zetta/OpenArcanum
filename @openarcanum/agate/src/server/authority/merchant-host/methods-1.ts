// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { Serializer, Deserializer } from 'node:v8'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningRecord,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import type { OriginalFieldValue } from '@openarcanum/original-formats/maps/OriginalObject'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
import { isDeepStrictEqual, types } from 'node:util'
import type Entity from '../../../shared/entity/Entity'
import Manager, { type EntityAllocationLease } from '../../../shared/entity/Manager'
import Flags from '../../../shared/Flags'
import Vec2 from '../../../shared/misc/Vec2'
import MovementPath from '../../../shared/entity/MovementPath'
import AiState from '../../../shared/entity/ai/State'
import WaypointList from '../../../shared/entity/WaypointList'
import { readPrototypeNativeComponentGetTarget } from '../../../shared/entity/Prototype'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import {
  hasOriginalInventoryLayoutReview,
  validateOriginalInventoryLayout,
  originalInventoryFootprint,
  originalInventoryItemWeight,
  type OriginalInventoryFootprint,
  type OriginalInventoryInsertHost,
  type OriginalInventoryItemType,
} from '../../trade/OriginalInventoryGrid'
import {
  stageOriginalInventoryArrangement,
  type OriginalInventoryArrangementPlan,
} from '../../trade/OriginalInventoryArrangement'
import { originalInventoryRepairArtSelector } from '../../trade/OriginalInventoryRepair'
import type { OriginalBarterItemFacts } from '../../trade/OriginalBarterRules'
import AuthorityGold from '../AuthorityGold'
import type AuthorityAmmo from '../AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from '../AuthorityAmmo'
import {
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoItemProjection,
  assertAuthorityAmmoRestoreWeight,
  readAuthorityAmmoRestoreWeightQuantity,
} from '../AuthorityAmmo'
import type { OriginalGoldGridHost } from '../AuthorityGold'
import type { OriginalNpcSourceMember } from '../AuthorityNpcBirths'
import {
  readOriginalItemBirthHistory,
  readOriginalItemBirthSourceMember,
  type OriginalItemBirthSourceMember,
  type OriginalItemBirthHistory,
  type ItemBirth,
} from '../AuthorityItemBirths'
import type InventoryOwnership from '../InventoryOwnership'
import type { GoldOwnershipUniverse, ItemRecord, OwnerRecord, OwnershipSnapshot } from '../InventoryOwnership'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from '../OriginalGenerators'
import {
  assertOriginalMerchantInventoryContent,
  assertOriginalMerchantInventoryGenerator,
  type OriginalMerchantInventoryContent,
  type OriginalMerchantInventoryItem,
} from '../OriginalMerchantInventoryContent'
import { readOriginalNpcCopyGraphConstructionSource, type StagedOriginalNpcCopy } from '../OriginalNpcCopyEcs'
import {
  originalStartingInventoryEcsItemMatches,
  originalStartingInventoryAllocationMember,
  type OriginalStartingInventoryArtProof,
} from '../OriginalStartingInventoryEcs'
import {
  assertOriginalInventoryRecipeTemplate,
  type OriginalInventoryRecipeTemplate,
} from '../OriginalInventoryRecipeContent'
import { assertOriginalAmmoBirthTemplate } from '../OriginalAmmoBirthContent'
import type { OriginalStartupContent } from '../OriginalStartup'
import {
  assertCapturedOriginalKeyLifecycle,
  type CapturedOriginalKeyLifecycle,
  type OriginalKeyLifecycleItem,
} from '../OriginalKeyLifecycleContent'
import type { AuthorityEntity, AuthorityMap, InventoryEntry, ItemEntity } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import { readOriginalItemSpellFields, type OriginalItemSpellFields } from '../OriginalItemSpellFields'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceRow,
} from '../AuthorityRuntimeReferences'
import OriginalMerchantInventoryHost from '../OriginalMerchantInventoryHost'
import {
  allocationLease,
  assertCurrent,
  captureItemSpellPrototype,
  check,
  cloneImmutableSourceDocument,
  exactInitialSeedActorComponent,
  exactSource,
  fail,
  inventoryMetadataCall,
  inventoryMetadataCurrent,
  inventoryMetadataDescriptor,
  inventoryMetadataOwn,
  inventoryMetadataProvider,
  inventorySourceApply,
  inventorySourceFreeze,
  itemSpellHosts,
  itemSpellOrigins,
  itemSpellProofs,
  itemSpellSemanticSnapshot,
  merchantSourceApply,
  merchantSourceBytes,
  merchantSourceDescriptor,
  merchantSourceHasOwn,
  merchantSourceIsProxy,
  merchantSourceWeakGet,
  nativeMerchantCloneSelected,
  nativeTypes,
  originReference,
  originSnapshot,
  readOriginalItemSpellOrigin,
  readOriginalItemSpellSource,
  referenceHandle,
  referenceRow,
  reviewOriginPrototype,
  same,
  seedData,
  type CommonItemSource,
  type InventoryPins,
  type ItemSpellOriginProof,
  type ItemSpellProof,
  type ItemSpellPrototypeProof,
  type NativeAmmunitionWeaponSource,
  type NativeInventoryItemSource,
  type NativeItemDecaySource,
  type OriginalInventoryMetadataFence,
  type OriginalItemSpellOrigin,
  type OriginalItemSpellOriginContext,
  type OriginalItemSpellOriginSnapshot,
  type OriginalItemSpellSource,
  type OriginalMerchantWeaponAttackRecord,
  type SeededItem,
  type SelectedInventory,
  type SourceBrowseItem,
  type SourceItem,
  type SourceSaleItemFacts,
} from './support'
import {
  equipmentSelectionFrozen,
  equipmentSelectionLeasePure,
  equipmentSelectionWeakGet,
  equipmentSelectionWeakHas,
  itemSpellBarterSource,
  merchantCommonSource,
  merchantNativeReview,
  merchantSourceMetadata,
  merchantSourceWorld,
  merchantStartupTemplate,
  reviewInventoryGold,
  reviewItemSpellOrigin,
  reviewItemSpellProof,
} from '../OriginalMerchantInventoryHost'

export function _m__p_captureInitialSeed(_self: OriginalMerchantInventoryHost): void {
  const { content, generator, ownership } = _self._p_itemSpellOptions,
    manager = ownership.bindingMap.entityManager
  if (types.isProxy(manager) || !(manager instanceof Manager)) return
  assertOriginalMerchantInventoryGenerator(content, generator)
  const record = ownership.owners.get(content.sourceNpcId),
    entity = record?.entity,
    source = generator.copySource.npc
  check(
    record &&
      entity &&
      entity.critter &&
      record.component === entity.critter &&
      entity.sourcePath === source.sourceId &&
      entity.base.type === 'Npc' &&
      entity.base.prototype === (source.raw.Base as { prototype: number }).prototype &&
      entity.map === ownership.bindingMap &&
      entity.map.entityManager === manager &&
      manager.entities.get(entity.id) === (entity as unknown) &&
      matchesOriginalGeneratorDocument(entity, source.raw),
    'initial merchant seed is not the actual complete Source actor',
  )
  const allocation = entity as unknown as Entity
  check(
    allocation.manager === manager &&
      Array.isArray(allocation.components) &&
      allocation.components.length === Object.keys(source.raw).length &&
      allocation.components.every(token => Object.hasOwn(source.raw, token.componentName || token.name)) &&
      Object.entries(source.raw).every(([name, shape]) =>
        exactInitialSeedActorComponent(name, Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
      ),
    'initial merchant seed component closure differs from complete Source',
  )
  _self._p_seedOwner = {
    record,
    entity,
    runtimeId: entity.id,
    base: entity.base,
    critter: entity.critter,
    manager,
    map: entity.map,
    prototype: Reflect.get(entity, 'prototype'),
    components: allocation.components,
    tokens: [...allocation.components],
    componentObjects: Object.keys(source.raw).map(name => {
      const key = name[0]!.toLowerCase() + name.slice(1)
      return { key, value: Reflect.get(entity, key) }
    }),
    lease: allocationLease.call(manager, allocation),
  }
  check(
    content.copiedItems.length === 7 && generator.copySource.children.length === 7,
    'complete initial seven-item Source partition required',
  )
  for (const source of content.copiedItems) {
    const original = generator.copySource.children.find(row => row.sourceId === source.sourceId),
      entity = ownership.items.get(source.sourceId)?.entity,
      allocation = entity as unknown as Entity
    check(
      original &&
        same(original.raw, source.raw) &&
        source.ownerId === content.sourceNpcId &&
        entity &&
        entity.item &&
        entity.sourcePath === source.sourceId &&
        entity.map === ownership.bindingMap &&
        entity.map.entityManager === manager &&
        allocation.manager === manager &&
        manager.entities.get(entity.id) === (entity as unknown) &&
        matchesOriginalGeneratorDocument(entity, source.raw) &&
        Array.isArray(allocation.components) &&
        allocation.components.length === Object.keys(source.raw).length &&
        allocation.components.every(token => Object.hasOwn(source.raw, token.componentName || token.name)) &&
        Object.entries(source.raw).every(([name, shape]) =>
          exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
        ),
      'initial merchant item is not its complete registered Source allocation',
    )
    const canonical = manager.prototypes.get(String(entity.base.prototype))
    check(canonical, 'initial merchant item lacks its actual canonical prototype')
    const proof: SeededItem = {
      source,
      entity,
      runtimeId: entity.id,
      base: entity.base,
      item: entity.item,
      manager,
      map: entity.map,
      prototype: Reflect.get(entity, 'prototype'),
      components: allocation.components,
      tokens: [...allocation.components],
      componentObjects: Object.keys(source.raw).map(name => {
        const key = name[0]!.toLowerCase() + name.slice(1)
        return { key, value: Reflect.get(entity, key) }
      }),
      lease: allocationLease.call(manager, allocation),
      canonical: captureItemSpellPrototype(canonical),
    }
    _self._p_seeded.set(source.sourceId, proof)
    _self._p_assertSeedAllocation(proof, entity)
  }
  check(_self._p_seeded.size === 7, 'initial merchant seed partition is incomplete')
}

export function _m__p_assertSeedAllocation(_self: OriginalMerchantInventoryHost, proof: SeededItem, entity: ItemEntity): void {
  const { content, generator, ownership } = _self._p_itemSpellOptions,
    owner = _self._p_seedOwner,
    allocation = entity as unknown as Entity
  assertOriginalMerchantInventoryGenerator(content, generator)
  check(_self.options === _self._p_itemSpellOptions && !_self.itemSpellClosed, 'initial merchant Source host expired')
  check(
    owner &&
      _self._p_seeded.get(proof.source.sourceId) === proof &&
      proof.entity === entity &&
      proof.source.ownerId === content.sourceNpcId &&
      owner.lease.isCurrent() &&
      ownership.owners.get(content.sourceNpcId) === owner.record &&
      owner.record.entity === owner.entity &&
      owner.record.component === owner.critter &&
      owner.entity.id === owner.runtimeId &&
      owner.entity.sourcePath === content.sourceNpcId &&
      owner.entity.base === owner.base &&
      owner.entity.critter === owner.critter &&
      owner.entity.map === owner.map &&
      owner.map.entityManager === owner.manager &&
      owner.manager.entities.get(owner.runtimeId) === (owner.entity as unknown) &&
      Reflect.get(owner.entity, 'prototype') === owner.prototype &&
      (owner.entity as unknown as Entity).components === owner.components &&
      owner.components.length === owner.tokens.length &&
      owner.components.every((token, index) => token === owner.tokens[index]) &&
      owner.componentObjects.every(row => Reflect.get(owner.entity, row.key) === row.value),
    'initial merchant seed allocation or component ownership changed',
  )
  check(
    proof.lease.isCurrent() &&
      entity.id === proof.runtimeId &&
      entity.sourcePath === proof.source.sourceId &&
      entity.base === proof.base &&
      entity.item === proof.item &&
      entity.base.type === proof.source.type &&
      entity.base.prototype === proof.source.prototypeId &&
      allocation.manager === proof.manager &&
      entity.map === proof.map &&
      entity.map.entityManager === proof.manager &&
      proof.manager.entities.get(entity.id) === (entity as unknown) &&
      Reflect.get(entity, 'prototype') === proof.prototype &&
      allocation.components === proof.components &&
      allocation.components.length === proof.tokens.length &&
      allocation.components.every((token, index) => token === proof.tokens[index]) &&
      proof.componentObjects.every(row => Reflect.get(entity, row.key) === row.value),
    'initial merchant item allocation or component closure changed',
  )
  reviewOriginPrototype(proof.canonical, proof.manager, proof.source.prototypeId)
}

export function _m__p_initialSeedSource(_self: OriginalMerchantInventoryHost, proof: SeededItem, entity: ItemEntity): SourceItem {
  const options = _self._p_itemSpellOptions
  let owner: AuthorityAmmo | null = null,
    quantity: Readonly<{ quantity: number; type: number }> | null = null,
    ownerRead = false,
    projected: boolean | undefined,
    failed = false,
    fault: unknown
  const read = () => {
    _self._p_assertSeedAllocation(proof, entity)
    const source = proof.source,
      expected = cloneImmutableSourceDocument(structuredClone, source.raw)
    if (source.type === 'Ammo') {
      const actual = options.ammoOwner?.() ?? null
      check(!ownerRead || actual === owner, 'initial seed Ammo owner changed during Source read')
      owner = actual
      ownerRead = true
      if (actual) {
        readAuthorityAmmoOwnerIdentity(actual, options.ownership)
        const current = readAuthorityAmmoItemProjection(actual, entity)
        check(
          projected === undefined || projected === !!current,
          'initial seed Ammo projection partition changed during Source read',
        )
        projected = !!current
        // A genuine owner may cover only stock or another finite partition.
        // Null grants no mutable fields: exact original Source still applies.
        if (current) {
          check(
            current.type === (source.raw.Ammo as { type: number }).type,
            'initial seed Ammo defining subtype changed',
          )
          check(
            !quantity || (current.type === quantity.type && current.quantity === quantity.quantity),
            'initial seed Ammo quantity changed during Source read',
          )
          quantity = current
          ;(expected.Ammo as { quantity: number }).quantity = current.quantity
          const projection = options.ownership.nativeItemSourceProjection(entity)
          if (projection) {
            const item = expected.Item as { parent: string | null; invLocation: number },
              base = expected.Base as { flags: string[]; location: readonly number[]; offset: readonly number[] }
            item.parent = projection.parent
            item.invLocation = projection.inventoryLocation
            base.location = [...projection.location]
            base.offset = [...projection.offset]
            base.flags = [...projection.flags]
          }
        }
      }
    }
    check(
      matchesOriginalGeneratorDocument(entity, expected) &&
        Object.entries(expected).every(([name, shape]) =>
          exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
        ),
      'initial merchant item fields differ from complete Source and defining Ammo projection',
    )
    _self._p_assertSeedAllocation(proof, entity)
  }
  try {
    read()
  } catch (error) {
    failed = true
    fault = error
  }
  const errors: unknown[] = []
  try {
    read()
  } catch (error) {
    errors.push(error)
  }
  try {
    check(_self.options === options && !_self.itemSpellClosed, 'initial seed Source host expired during read')
  } catch (error) {
    errors.push(error)
  }
  if (failed) {
    if (errors.length) throw new AggregateError([fault, ...errors], 'initial seed Source read and close failed')
    throw fault
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw new AggregateError(errors, 'initial seed Source close failed')
  return proof.source
}

export function _m_canProjectFixedNpcEquipmentSource(_self: OriginalMerchantInventoryHost, entity: ItemEntity, ownership: InventoryOwnership): boolean {
  const options = inventoryMetadataDescriptor(_self, 'options'),
    closed = inventoryMetadataDescriptor(_self, 'itemSpellClosed'),
    fixed = inventorySourceApply(equipmentSelectionWeakGet, _self._p_itemSpellFixed, [entity]) as
      | { source: OriginalMerchantInventoryItem; lease?: EntityAllocationLease }
      | undefined
  if (
    !inventorySourceApply(equipmentSelectionWeakHas, itemSpellHosts, [_self]) ||
    !closed ||
    !inventoryMetadataOwn(closed, 'value') ||
    closed.value !== false ||
    !options ||
    !inventoryMetadataOwn(options, 'value') ||
    options.value !== _self._p_itemSpellOptions ||
    options.value.ownership !== ownership ||
    !fixed ||
    !fixed.lease ||
    !equipmentSelectionFrozen(fixed.source) ||
    !equipmentSelectionFrozen(fixed.source.fields) ||
    !equipmentSelectionFrozen(fixed.source.raw) ||
    !['Food', 'Generic', 'Written'].includes(fixed.source.type)
  )
    return false
  const d = inventoryMetadataDescriptor(entity, 'manager'),
    manager = d && inventoryMetadataOwn(d, 'value') ? d.value : undefined
  return !!manager && inventorySourceApply(equipmentSelectionLeasePure, manager, [entity, fixed.lease]) === true
}

export function _m_itemSpellSource(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalItemSpellSource | null {
  check(
    itemSpellHosts.has(_self) && !_self.itemSpellClosed && _self.options === _self._p_itemSpellOptions,
    'item-spell source host expired',
  )
  if (!entity?.base || !entity.item || !nativeTypes.has(entity.base.type)) return null
  const fixed = _self._p_itemSpellFixed.get(entity),
    member = fixed
      ? null
      : ((metadataFence
          ? inventoryMetadataCall(metadataFence, _self.options, 'itemSourceMember', [entity, universe], true)
          : _self.options.itemSourceMember?.(entity, universe)) ?? null)
  if (!fixed && !member) return null
  if (fixed && (fixed.source.fields.SCRIPTS_IDX !== null || Object.keys(fixed.source.slots).length !== 0)) return null
  if (member) {
    metadataFence ? inventoryMetadataCurrent(metadataFence, member) : assertCurrent(member)
    check(member.active === true, 'inactive item has no current spell source')
  }
  const source = itemSpellBarterSource.call(_self, entity, universe, metadataFence)
  check(source, 'item-spell source is outside admitted fixed or born items')
  check(
    fixed
      ? source === fixed.source
      : member && source.fields === member.template.fields && source.raw === member.template.sourceRaw,
    'item-spell source differs from captured fixed or born template',
  )
  const records = universe?.records ?? _self.options.ownership.items,
    record = records.get(entity.sourcePath),
    actual = entity as unknown as Entity,
    manager = actual.manager
  check(
    manager instanceof Manager &&
      record?.entity === entity &&
      entity.map.entityManager === manager &&
      !entity.base.flags.has('Destroyed') &&
      !(metadataFence
        ? inventoryMetadataProvider(metadataFence, () => _self.options.ownership.isDestroyed(entity.sourcePath))
        : _self.options.ownership.isDestroyed(entity.sourcePath)),
    'item-spell allocation is absent or destroyed',
  )
  const registered = manager.entities.get(entity.id) === actual
  check(registered || (!!universe && !!member), 'pending item-spell source requires its genuine candidate universe')
  const prototype = manager.prototypes.get(String(entity.base.prototype))
  check(prototype, 'canonical item-spell prototype unavailable')
  check(!fixed || fixed.prototype?.prototype.deref() === prototype, 'fixed canonical item-spell prototype changed')
  const facts = readOriginalItemSpellFields(source.fields),
    proof: ItemSpellProof = {
      owner: new WeakRef(_self),
      entity: new WeakRef(entity),
      source: new WeakRef(source),
      records: new WeakRef(records),
      ...(universe ? { universe: new WeakRef(universe) } : {}),
      ...(member ? { declaration: new WeakRef(member.declaration), template: new WeakRef(member.template) } : {}),
      ...(fixed?.lease
        ? { lease: fixed.lease }
        : registered
          ? {
              lease: metadataFence
                ? inventoryMetadataProvider(metadataFence, () => allocationLease.call(manager, actual))
                : allocationLease.call(manager, actual),
            }
          : {}),
      ...(fixed?.prototype ?? captureItemSpellPrototype(prototype)),
      facts,
    }
  reviewItemSpellProof.call(_self, proof, metadataFence)
  const token: OriginalItemSpellSource = Object.freeze({
    ...facts,
    profile: 'original-item-spell-source-v1',
    version: 1,
    validate() {
      readOriginalItemSpellSource(token)
    },
  })
  itemSpellProofs.set(token, proof)
  return token
}

export function _m_captureItemSpellOrigin(_self: OriginalMerchantInventoryHost, 
  facet: OriginalItemSpellSource,
  context: { readonly references: AuthorityRuntimeReferences; readonly manager: Manager },
): OriginalItemSpellOrigin {
  const proof = facet && typeof facet === 'object' ? itemSpellProofs.get(facet) : undefined
  check(proof?.owner.deref() === _self, 'foreign live item-spell source')
  const facts = readOriginalItemSpellSource(facet),
    entity = proof.entity.deref()
  check(entity && (entity as unknown as Entity).manager === context.manager, 'historical source Manager differs')
  const handle = referenceHandle.call(context.references, entity),
    member = handle && referenceRow.call(context.references, handle)
  check(
    member?.actor === entity && member.row.active,
    'historical capture requires the current genuine source reference',
  )
  const fixed = _self._p_itemSpellFixed.get(entity),
    birth = fixed ? null : proof.declaration?.deref()
  check(fixed || birth, 'historical source has no retained origin')
  const snapshot = originSnapshot({
    profile: 'original-item-spell-origin-v1',
    version: 1,
    kind: fixed ? 'fixed' : 'item-birth',
    sourceId: entity.sourcePath,
    catalogIdentity: fixed ? _self.options.content.identity : birth!.contentIdentity,
    reference: originReference(member.row),
    birth,
  })
  const token = _self._p_mintItemSpellOrigin(snapshot, context.references, context.manager)
  check(
    same(readOriginalItemSpellOrigin(token, _self).facts, facts),
    'historical source fields changed during capture',
  )
  return token
}

export function _m__p_historicalSource(_self: OriginalMerchantInventoryHost, 
  snapshot: OriginalItemSpellOriginSnapshot,
  manager: Manager,
  universe?: GoldOwnershipUniverse,
): { readonly facts: OriginalItemSpellFields; readonly prototype: ItemSpellPrototypeProof } {
  check(
    itemSpellHosts.has(_self) && !_self.itemSpellClosed && _self.options === _self._p_itemSpellOptions,
    'item-spell historical host expired',
  )
  assertOriginalMerchantInventoryContent(_self.options.content)
  if (snapshot.kind === 'fixed') {
    const fixed = _self.fixed.get(snapshot.sourceId),
      captured = fixed && _self._p_itemSpellFixed.get(fixed.entity)
    check(
      fixed &&
        captured &&
        captured.source === fixed.source &&
        captured.prototype &&
        fixed.lease?.isCurrent() &&
        (fixed.entity as unknown as Entity).manager === manager &&
        snapshot.birth === null &&
        snapshot.catalogIdentity === _self.options.content.identity &&
        fixed.source.type === snapshot.reference.type &&
        fixed.source.prototypeId === snapshot.reference.prototypeId &&
        fixed.source.fields.SCRIPTS_IDX === null &&
        Object.keys(fixed.source.slots).length === 0,
      'unreviewed fixed item-spell history',
    )
    return { facts: readOriginalItemSpellFields(fixed.source.fields), prototype: captured.prototype }
  }
  const history = _self.options.itemSourceHistory?.(snapshot.sourceId, universe)
  check(history, 'genuine retained item-birth history unavailable')
  const source = readOriginalItemBirthHistory(history, _self.options.ownership),
    template = source.template
  assertOriginalInventoryRecipeTemplate(template)
  // The birth owner may combine normal-item and Ammo catalogs. Its branded
  // identity is distinct from an individual template's byte-source identity.
  check(
    same(source.declaration, snapshot.birth) &&
      snapshot.sourceId === source.declaration.id &&
      snapshot.catalogIdentity === source.contentIdentity &&
      source.declaration.contentIdentity === source.contentIdentity &&
      template.type === snapshot.reference.type &&
      template.prototypeId === snapshot.reference.prototypeId &&
      nativeTypes.has(template.type) &&
      template.fields.SCRIPTS_IDX === null &&
      Object.keys(template.slots).length === 0 &&
      template.attachmentProof.kind === 'native-null',
    'retained item-spell declaration or native-null template changed',
  )
  const origin = createHash('sha256')
      .update(JSON.stringify([source.declaration, template.contentIdentity, template.sourceSha256]))
      .digest('hex'),
    key = createHash('sha256')
      .update(JSON.stringify(['item-birth', origin]))
      .digest('hex')
  check(
    snapshot.reference.originKind === 'item-birth' &&
      snapshot.reference.originKey === origin &&
      snapshot.reference.memberKey === key &&
      snapshot.reference.key === `modern:${key}` &&
      snapshot.reference.sourceRowKey === null,
    'birth history differs from genuine reference lineage',
  )
  const prototype = manager.prototypes.get(String(template.prototypeId))
  check(prototype, 'historical item-spell canonical prototype unavailable')
  // The branded history reader rechecks the birth owner's canonical source
  // prototype. This detached capture additionally fences later replacements.
  let captured = _self._p_itemSpellHistoricalPrototypes.get(prototype)
  if (!captured) {
    captured = captureItemSpellPrototype(prototype)
    _self._p_itemSpellHistoricalPrototypes.set(prototype, captured)
  }
  return { facts: readOriginalItemSpellFields(template.fields), prototype: captured }
}

export function _m__p_mintItemSpellOrigin(_self: OriginalMerchantInventoryHost, 
  snapshot: OriginalItemSpellOriginSnapshot,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  context?: OriginalItemSpellOriginContext,
): OriginalItemSpellOrigin {
  const source = _self._p_historicalSource(snapshot, manager, context?.universe),
    token: OriginalItemSpellOrigin = Object.freeze({ profile: 'original-item-spell-origin-v1', version: 1 })
  const proof: ItemSpellOriginProof = {
    owner: new WeakRef(_self),
    references: new WeakRef(references),
    manager: new WeakRef(manager),
    snapshot,
    facts: source.facts,
    ...source.prototype,
  }
  reviewItemSpellOrigin.call(_self, proof, context)
  itemSpellOrigins.set(token, proof)
  return token
}

export function _m_reviewItemSpellOrigin(_self: OriginalMerchantInventoryHost, proof: ItemSpellOriginProof, context?: OriginalItemSpellOriginContext): void {
  const references = proof.references.deref(),
    manager = proof.manager.deref(),
    snapshot = proof.snapshot
  check(proof.owner.deref() === _self && references && manager, 'expired historical item-spell binding')
  let member
  if (context) {
    check(
      context.references === references && context.manager === manager,
      'historical candidate belongs to another world',
    )
    member = readAuthorityRuntimeReferenceCandidateKey(
      context.allocations,
      references,
      manager,
      context.registry,
      snapshot.reference.key,
      context.phase,
    )
  } else member = referenceRow.call(references, snapshot.reference.handle)
  check(
    member && same(originReference(member.row), snapshot.reference),
    'historical reference allocation or incarnation changed',
  )
  const source = _self._p_historicalSource(snapshot, manager, context?.universe)
  check(same(source.facts, proof.facts), 'historical immutable item-spell fields changed')
  reviewOriginPrototype(proof, manager, snapshot.reference.prototypeId)
  if (snapshot.kind === 'fixed') {
    const fixed = _self.fixed.get(snapshot.sourceId)!,
      h = referenceHandle.call(references, fixed.entity),
      current = h && referenceRow.call(references, h)
    check(
      current &&
        current.actor === fixed.entity &&
        current.row.key === member.row.key &&
        current.row.memberKey === member.row.memberKey &&
        current.row.originKind === member.row.originKind &&
        current.row.originKey === member.row.originKey &&
        current.row.sourceRowKey === member.row.sourceRowKey,
      'fixed history does not join its private source reference',
    )
  }
  // A present candidate actor strengthens the join. Its absence is allowed
  // historical metadata and never supplies an item for execution.
  if (member.actor)
    check(
      member.actor.sourcePath === snapshot.sourceId && (member.actor as unknown as Entity).manager === manager,
      'historical reference belongs to another source allocation',
    )
}

export function _m_reviewItemSpellProof(_self: OriginalMerchantInventoryHost, proof: ItemSpellProof, metadataFence?: OriginalInventoryMetadataFence): void {
  check(
    itemSpellHosts.has(_self) &&
      !_self.itemSpellClosed &&
      _self.options === _self._p_itemSpellOptions &&
      proof.owner.deref() === _self,
    'item-spell source host expired',
  )
  const entity = proof.entity.deref(),
    source = proof.source.deref(),
    universe = proof.universe?.deref(),
    records = proof.records.deref()
  check(
    !proof.lease ||
      (metadataFence ? inventoryMetadataCall(metadataFence, proof.lease, 'isCurrent', []) : proof.lease.isCurrent()),
    'item-spell allocation expired',
  )
  check(
    entity?.base &&
      entity.item &&
      source &&
      records &&
      (!proof.universe || universe) &&
      (universe?.records ?? _self.options.ownership.items) === records &&
      records.get(entity.sourcePath)?.entity === entity &&
      !entity.base.flags.has('Destroyed') &&
      !(metadataFence
        ? inventoryMetadataProvider(metadataFence, () => _self.options.ownership.isDestroyed(entity.sourcePath))
        : _self.options.ownership.isDestroyed(entity.sourcePath)),
    'item-spell source scope expired or was destroyed',
  )
  const fixed = _self._p_itemSpellFixed.get(entity)
  if (fixed)
    check(
      fixed.source === source &&
        proof.lease &&
        (metadataFence
          ? inventoryMetadataCall(metadataFence, proof.lease, 'isCurrent', [])
          : proof.lease.isCurrent()),
      'fixed item-spell allocation expired',
    )
  else {
    const member = metadataFence
      ? inventoryMetadataCall(metadataFence, _self.options, 'itemSourceMember', [entity, universe], true)
      : _self.options.itemSourceMember?.(entity, universe)
    check(
      member &&
        member.active &&
        member.declaration === proof.declaration?.deref() &&
        member.template === proof.template?.deref(),
      'born item-spell source activation changed',
    )
    metadataFence ? inventoryMetadataCurrent(metadataFence, member) : assertCurrent(member)
    check(
      source.fields === member.template.fields && source.raw === member.template.sourceRaw,
      'item-spell source template changed',
    )
    if (proof.lease)
      check(
        metadataFence ? inventoryMetadataCall(metadataFence, proof.lease, 'isCurrent', []) : proof.lease.isCurrent(),
        'born item-spell allocation expired',
      )
  }
  check(
    itemSpellBarterSource.call(_self, entity, universe, metadataFence) === source &&
      same(readOriginalItemSpellFields(source.fields), proof.facts),
    'item-spell immutable source changed',
  )
  const actual = entity as unknown as Entity,
    prototype = proof.prototype.deref()
  check(
    prototype &&
      actual.manager instanceof Manager &&
      actual.manager.prototypes.get(String(entity.base.prototype)) === prototype &&
      prototype.components === proof.prototypeComponents.deref() &&
      prototype.components.length === proof.prototypeTokens.length &&
      prototype.components.every((token, index) => token === proof.prototypeTokens[index]) &&
      proof.prototypeFields.every(
        row =>
          Reflect.get(prototype, row.key) === row.component.deref() &&
          same(Reflect.get(Reflect.get(prototype, row.key), '_originalData'), row.raw) &&
          same(itemSpellSemanticSnapshot(Reflect.get(prototype, row.key)), row.semantic),
      ),
    'canonical item-spell prototype changed',
  )
}

export function _m_barterSource(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
  metadataFence?: OriginalInventoryMetadataFence,
  publicationLayout = false,
): SourceItem | null {
  // Startup clothing has its own genuine allocation/template proof. A saved
  // NPC/item-birth universe must never be consulted for this Source family.
  if (entity === _self._p_startingClothing) return null
  const fixed = _self.fixed.get(entity.sourcePath),
    seeded = fixed ? undefined : _self._p_seeded.get(entity.sourcePath)
  if (seeded) return _self._p_initialSeedSource(seeded, entity)
  let source: SourceItem,
    ownerId: string | null,
    bornMember: OriginalItemBirthSourceMember | null = null
  if (fixed) {
    const allocation = entity as unknown as Entity
    check(
      entity === fixed.entity &&
        entity.id === fixed.runtimeId &&
        entity.base === fixed.base &&
        entity.item === fixed.item &&
        Reflect.get(entity, 'prototype') === fixed.prototype &&
        entity.map.entityManager.entities.get(entity.id) === entity &&
        allocation.components === fixed.components &&
        allocation.components.length === fixed.tokens.length &&
        allocation.components.every((token, index) => token === fixed.tokens[index]) &&
        fixed.componentObjects.every(row => Reflect.get(entity, row.key) === row.value),
      'fixed stock allocation or registration changed',
    )
    source = fixed.source
    ownerId = fixed.source.ownerId
  } else {
    bornMember =
      (metadataFence
        ? inventoryMetadataCall(
            metadataFence,
            _self.options,
            'itemSourceMember',
            [entity, universe?.nativeItems ? universe : undefined],
            true,
          )
        : _self.options.itemSourceMember?.(entity, universe?.nativeItems ? universe : undefined)) ?? null
    if (bornMember) {
      metadataFence ? inventoryMetadataCurrent(metadataFence, bornMember) : assertCurrent(bornMember)
      const template = bornMember.template,
        declaration = bornMember.declaration
      if (template.type === 'Ammo') assertOriginalAmmoBirthTemplate(template)
      else assertOriginalInventoryRecipeTemplate(template)
      if (declaration.contentIdentity !== template.contentIdentity) {
        const member = metadataFence
          ? inventoryMetadataProvider(metadataFence, () =>
              readOriginalItemBirthSourceMember(bornMember, _self.options.ownership, entity),
            )
          : readOriginalItemBirthSourceMember(bornMember, _self.options.ownership, entity)
        check(
          member.contentIdentity === declaration.contentIdentity &&
            member.declaration === declaration &&
            member.template === template &&
            member.active === bornMember.active,
          'combined birth catalog requires the actual defining birth Source member',
        )
      }
      check(
        (nativeTypes.has(template.type) || template.type === 'Ammo') &&
          template.attachmentProof.kind === (template.fields.SCRIPTS_IDX === null ? 'native-null' : 'native-array') &&
          declaration.id === entity.id &&
          declaration.id === entity.sourcePath &&
          declaration.basicPrototypeId === template.basicPrototypeId &&
          declaration.prototypeId === template.prototypeId &&
          declaration.type === template.type &&
          entity.base.prototype === template.prototypeId &&
          entity.base.type === template.type,
        'born item is outside the captured source5 template allocation',
      )
      const old = _self.born.get(template)
      source =
        old ??
        Object.freeze({
          type: template.type,
          prototypeId: template.prototypeId,
          fields: template.fields,
          raw: template.sourceRaw,
          slots: template.slots,
          sourceFlags: template.sourceFlags,
          inventoryArt: template.inventoryArt,
          footprint: template.footprint,
          weight: template.weight,
          barter: template.barter,
          sale: template.sale,
        })
      if (!old) _self.born.set(template, source)
      ownerId = null
    } else {
      const member = metadataFence
        ? inventoryMetadataCall(metadataFence, _self.options, 'sourceMember', [
            entity,
            universe?.generated ? universe : undefined,
          ])
        : _self.options.sourceMember(entity, universe?.generated ? universe : undefined)
      if (!member) return null
      check(
        member.role === 'item' && member.graph.sourceCopies.get(member.sourceId) === entity.sourcePath,
        'copied child lineage differs',
      )
      const found = _self.copied.get(member.sourceId)
      const construction = readOriginalNpcCopyGraphConstructionSource(member.graph)
      const index = construction.children.findIndex(row => row.sourceId === member.sourceId)
      check(
        found &&
          index >= 0 &&
          member.graph.children[index] === (entity as unknown) &&
          member.graph.npc.sourcePath === member.ownerId,
        'copied item is outside the captured source closure',
      )
      source = found
      ownerId = member.ownerId
    }
  }
  // A pending birth witness validates its exact source flags before record
  // enrollment. It must not borrow an expired pooled allocation's profile.
  if (!bornMember)
    check(
      same(
        metadataFence
          ? inventoryMetadataProvider(metadataFence, () => _self.options.ownership.itemFlagsForIdentity(entity))
          : _self.options.ownership.itemFlagsForIdentity(entity),
        source.sourceFlags,
      ),
      'item identification source differs',
    )
  const raw = source.raw,
    clone = structuredClone
  // Publication uses these documents for comparisons. Ordinary recipe and
  // enrolled fixed sources have immutable nested DATA, so detach only the
  // components that receive the current ownership overlay.
  const immutablePublicationItem =
    publicationLayout &&
    !metadataFence &&
    source.type !== 'Gold' &&
    source.type !== 'Ammo' &&
    bornMember?.declaration.newspaperArticleId === undefined &&
    nativeMerchantCloneSelected(clone) &&
    (bornMember
      ? bornMember.template.sourceRaw === raw
      : !!fixed && !!merchantSourceApply(merchantSourceWeakGet, merchantSourceBytes, [raw]))
  const expected: RawEntityDocument = immutablePublicationItem
      ? { ...raw, Base: { ...raw.Base! }, Item: { ...raw.Item! } }
      : cloneImmutableSourceDocument(clone, raw),
    item = expected.Item as { parent: string | null; invLocation: number; flags: string[] },
    base = expected.Base as { flags: string[]; location: [number, number]; offset: [number, number] }
  if (bornMember?.declaration.newspaperArticleId !== undefined) {
    const construction = readOriginalItemBirthSourceMember(bornMember, _self.options.ownership, entity)
    check(
      construction.declaration === bornMember.declaration &&
        construction.template === bornMember.template &&
        construction.declaration.basicPrototypeId === 14064 &&
        construction.declaration.prototypeId === 14084 &&
        source.type === 'Written' &&
        (expected.Written as Record<string, unknown> | undefined)?.subtype === 2,
      'newspaper requires its genuine retained construction Source',
    )
    ;(expected.Written as Record<string, unknown>).textStartLine = construction.declaration.newspaperArticleId
  }
  if (!fixed) base.flags = [...new Set([...base.flags, 'Dynamic'])]
  if (bornMember) base.location = [...bornMember.declaration.location]
  item.parent = ownerId
  item.flags = [...entity.item.flags]
  const projectedLifecycle = !!fixed || !!bornMember || source.type === 'Ammo'
  const projection = projectedLifecycle
    ? metadataFence
      ? inventoryMetadataProvider(metadataFence, () => _self.options.ownership.nativeItemSourceProjection(entity))
      : _self.options.ownership.nativeItemSourceProjection(entity)
    : null
  if (projection) {
    item.parent = projection.parent
    item.invLocation = projection.inventoryLocation
    base.location = [...projection.location]
    base.offset = [...projection.offset]
    base.flags = [...projection.flags]
  }
  if (source.type === 'Gold') {
    const gold = metadataFence ? inventoryMetadataCall(metadataFence, _self.options, 'gold', []) : _self.options.gold()
    if (gold) {
      check(
        metadataFence
          ? inventoryMetadataProvider(metadataFence, () => gold.reviewGold(entity))
          : gold.reviewGold(entity),
        'fixed stock Gold is outside the native currency ledger',
      )
      check(projection, 'fixed stock Gold has no captured native lifecycle projection')
      ;(expected.Gold as { quantity: number }).quantity = entity.gold!.quantity
    }
  } else {
    if (source.type === 'Ammo') {
      const owner =
        (metadataFence
          ? inventoryMetadataCall(metadataFence, _self.options, 'ammoOwner', [], true)
          : _self.options.ammoOwner?.()) ?? null
      if (owner) {
        const current = () => {
          readAuthorityAmmoOwnerIdentity(owner, _self.options.ownership)
          return readAuthorityAmmoItemProjection(owner, entity)
        }
        const ammo = metadataFence ? inventoryMetadataProvider(metadataFence, current) : current()
        check(
          ammo && ammo.type === (expected.Ammo as { type: number }).type,
          'Source Ammo lacks the defining owner quantity projection',
        )
        ;(expected.Ammo as { quantity: number }).quantity = ammo.quantity
      } else if (bornMember) {
        const constructed = bornMember.constructionRaw?.Ammo as { quantity?: unknown; type?: unknown } | undefined
        check(
          constructed &&
            constructed.type === (expected.Ammo as { type: number }).type &&
            Number.isInteger(constructed.quantity) &&
            (constructed.quantity as number) > 0 &&
            (constructed.quantity as number) <= 2147483647,
          'pending Ammo birth requires its defining construction document',
        )
        ;(expected.Ammo as { quantity: number }).quantity = constructed.quantity as number
      }
    }
    if (!bornMember)
      check(
        (metadataFence
          ? inventoryMetadataProvider(metadataFence, () =>
              _self.options.ownership.itemInventoryLocationForIdentity(entity),
            )
          : _self.options.ownership.itemInventoryLocationForIdentity(entity)) === source.barter.inventoryLocation,
        'item grid source differs',
      )
    if (!projection && !bornMember) item.invLocation = entity.item.invLocation
  }
  check(
    (metadataFence
      ? inventoryMetadataProvider(metadataFence, () => matchesOriginalGeneratorDocument(entity, expected))
      : matchesOriginalGeneratorDocument(entity, expected)) &&
      (!projectedLifecycle ||
        Object.entries(expected).every(([name, shape]) =>
          exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
        )),
    'item component fields differ from reviewed source and ledger projections',
  )
  if (bornMember) metadataFence ? inventoryMetadataCurrent(metadataFence, bornMember) : assertCurrent(bornMember)
  return source
}

export function _m_commonSource(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
  publicationLayout = false,
): CommonItemSource | null {
  if (entity.base.type !== 'Key') return _self.barterSource(entity, universe, undefined, publicationLayout)
  const source = _self.options.capturedFixedKeys?.source(entity) ?? null
  if (
    source &&
    (typeof source === 'object' || typeof source === 'function') &&
    typeof Reflect.get(source, 'then') === 'function'
  ) {
    void Promise.resolve(source).catch(() => {})
    fail('fixed Key metadata must be synchronous')
  }
  if (source)
    check(
      source.type === 'Key' &&
        source.sourceId === entity.sourcePath &&
        source.prototypeId === entity.base.prototype &&
        source.fields.SCRIPTS_IDX === null &&
        Object.keys(source.slots).length === 0,
      'fixed Key metadata differs from the captured native-null source',
    )
  return source
}

export function _m_pinFixedKey(_self: OriginalMerchantInventoryHost, draft: ScriptTransactionDraft, entity: ItemEntity, source: OriginalKeyLifecycleItem): void {
  const pins = _self.pinInventory(draft, () =>
    check(_self.commonSource(entity) === source, 'fixed Key source allocation changed'),
  )
  if (pins.fixedKeys.has(source.sourceId)) return
  const proof = _self.options.capturedFixedKeys!.review(source.sourceId)
  if (
    proof &&
    (typeof proof === 'object' || typeof proof === 'function') &&
    typeof Reflect.get(proof, 'then') === 'function'
  ) {
    void Promise.resolve(proof).catch(() => {})
    fail('fixed Key source review must be synchronous')
  }
  check(
    proof &&
      typeof proof.apply === 'function' &&
      typeof proof.rollback === 'function' &&
      typeof proof.preflightRollback === 'function',
    'fixed Key source review is unavailable',
  )
  draft.enlist(proof)
  pins.fixedKeys.add(source.sourceId)
}

export function _m_assertSourceWorldMetadata(_self: OriginalMerchantInventoryHost, ownership: InventoryOwnership): void {
  const options = inventoryMetadataDescriptor(_self, 'options'),
    closed = inventoryMetadataDescriptor(_self, 'itemSpellClosed')
  check(
    inventorySourceApply(equipmentSelectionWeakHas, itemSpellHosts, [_self]) &&
      closed &&
      inventoryMetadataOwn(closed, 'value') &&
      closed.value === false &&
      options &&
      inventoryMetadataOwn(options, 'value') &&
      options.value === _self._p_itemSpellOptions &&
      _self._p_itemSpellOptions.ownership === ownership,
    'native inventory Source metadata is disposed or foreign',
  )
}

export function _m_capturedKeyInventoryFootprint(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  ownership: InventoryOwnership,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalInventoryFootprint {
  merchantSourceWorld.call(_self, ownership)
  const keys = _self._p_itemSpellFixedKeys
  check(
    keys && entity.base.type === 'Key',
    'held Key inventory ART requires its actual captured Key lifecycle declaration',
  )
  assertCapturedOriginalKeyLifecycle(keys, ownership)
  const source = metadataFence ? inventoryMetadataCall(metadataFence, keys, 'source', [entity]) : keys.source(entity)
  check(
    source &&
      source.type === 'Key' &&
      source.sourceId === entity.sourcePath &&
      source.prototypeId === entity.base.prototype,
    'held Key inventory source differs from actual allocation',
  )
  if (metadataFence) inventoryMetadataCall(metadataFence, keys, 'assertCurrent', [entity.sourcePath])
  else keys.assertCurrent(entity.sourcePath)
  const aid = source.fields.ITEM_INV_AID,
    art = source.inventoryArt,
    expected = originalInventoryFootprint(art)
  check(
    typeof aid === 'number' &&
      Number.isInteger(aid) &&
      aid >>> 0 === art.rawId &&
      art.rotation === 0 &&
      art.frame === 0 &&
      source.footprint.columns === expected.columns &&
      source.footprint.rows === expected.rows,
    'held Key inventory ART geometry differs from captured source',
  )
  merchantSourceWorld.call(_self, ownership)
  return inventorySourceFreeze({ columns: expected.columns, rows: expected.rows })
}

export function _m_nativeInventorySource(_self: OriginalMerchantInventoryHost, entity: ItemEntity, universe?: GoldOwnershipUniverse): NativeInventoryItemSource | null {
  const ownership = _self._p_itemSpellOptions.ownership
  merchantSourceWorld.call(_self, ownership)
  const dagger = _self.options.fixedDaggerSource?.(entity)
  if (dagger) return dagger
  const read = () =>
    entity.base.type === 'Key'
      ? merchantCommonSource.call(_self, entity, universe)
      : itemSpellBarterSource.call(_self, entity, universe)
  let source: CommonItemSource | null = null,
    template: ReturnType<OriginalMerchantInventoryHost['startupTemplate']> | null = null,
    value: NativeInventoryItemSource | null = null,
    failed = false,
    fault: unknown
  try {
    source = read()
    template = source
      ? null
      : entity.base.type === 'Gold' || (entity === _self._p_startingClothing && merchantNativeReview.call(_self, entity))
        ? merchantStartupTemplate.call(_self, entity)
        : null
    if (source || template) {
      if (entity.base.type === 'Gold') {
        const gold = _self._p_itemSpellOptions.gold()
        check(
          gold instanceof AuthorityGold && gold.ownership === ownership && reviewInventoryGold.call(gold, entity),
          'Gold inventory source is outside the genuine currency ledger',
        )
      }
      const type = source?.type ?? (template!.prototypeId === 9076 ? 'Gold' : 'Armor'),
        prototypeId = source?.prototypeId ?? template!.prototypeId,
        footprint = source?.footprint ?? template!.footprint,
        complexity = source?.fields.ITEM_MAGIC_TECH_COMPLEXITY ?? template!.fields.ITEM_MAGIC_TECH_COMPLEXITY
      check(
        entity.base.type === type &&
          entity.base.prototype === prototypeId &&
          Number.isInteger(complexity) &&
          (complexity as number) >= -0x80000000 &&
          (complexity as number) <= 0x7fffffff &&
          Number.isInteger(footprint.columns) &&
          footprint.columns > 0 &&
          Number.isInteger(footprint.rows) &&
          footprint.rows > 0,
        'native inventory source selectors or footprint differ',
      )
      value = Object.freeze({
        type,
        prototypeId,
        footprint: Object.freeze({ ...footprint }),
        magicTechComplexity: complexity as number,
      })
    }
  } catch (error) {
    failed = true
    fault = error
  }
  const errors: unknown[] = []
  try {
    const current = read()
    check(failed || current === source, 'native inventory Source membership changed during classification')
    if (template)
      check(
        merchantStartupTemplate.call(_self, entity) === template,
        'native startup inventory Source changed during classification',
      )
  } catch (error) {
    errors.push(error)
  }
  try {
    merchantSourceWorld.call(_self, ownership)
  } catch (error) {
    errors.push(error)
  }
  if (failed) {
    if (errors.length)
      throw new AggregateError([fault, ...errors], 'native inventory Source classification and close failed')
    throw fault
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw new AggregateError(errors, 'native inventory Source close failed')
  return value
}

export function _m_writtenSource(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
): Readonly<{
  subtype: number
  textStartLine: number
  itemFlags: number
  spellManaStore: number
  prototypeId: number
}> | null {
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  if (entity.base.type !== 'Written') return null
  const source = itemSpellBarterSource.call(_self, entity, universe)
  if (!source) return null
  const written = Reflect.get(entity, 'written') as { subtype?: unknown; textStartLine?: unknown } | undefined,
    subtype = written?.subtype,
    textStartLine = written?.textStartLine,
    itemFlags = source.fields.ITEM_FLAGS,
    spellManaStore = source.fields.ITEM_SPELL_MANA_STORE
  for (const value of [subtype, textStartLine, itemFlags, spellManaStore])
    check(
      typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
      'explicit signed Written fields required',
    )
  check(itemSpellBarterSource.call(_self, entity, universe) === source, 'Written Source changed during read')
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  return Object.freeze({
    subtype: subtype as number,
    textStartLine: textStartLine as number,
    itemFlags: itemFlags as number,
    spellManaStore: spellManaStore as number,
    prototypeId: source.prototypeId,
  })
}

export function _m_schematicSource(_self: OriginalMerchantInventoryHost, entity: ItemEntity): Readonly<{
  basicPrototypeId: number
  prototypeId: number
  prototype: Entity
  currentAid: number
  description: number
}> | null {
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  const source = itemSpellBarterSource.call(_self, entity)
  if (!source) return null
  // Fully resolved native births deliberately have no public .prototype
  // alias. barterSource attests their private construction member, including
  // its captured canonical prototype allocation, before this handle read.
  const manager = _self._p_itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
    prototype = manager.prototypes.get(String(source.prototypeId))
  check(prototype && prototype.manager === manager, 'actual schematic prototype allocation required')
  const visual = Reflect.get(entity, 'visual') as { classes?: { current?: object } } | undefined,
    current = visual?.classes?.current,
    aid = current && Reflect.get(current, 'rawId'),
    description = entity.base.descIndex
  check(
    typeof aid === 'number' &&
      Number.isInteger(aid) &&
      aid >= 0 &&
      aid <= 0xffffffff &&
      typeof description === 'number' &&
      Number.isInteger(description) &&
      description >= -0x80000000 &&
      description <= 0x7fffffff,
    'explicit current item AID/description required',
  )
  check(
    itemSpellBarterSource.call(_self, entity) === source &&
      manager.prototypes.get(String(source.prototypeId)) === prototype,
    'schematic Source changed',
  )
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  return Object.freeze({
    basicPrototypeId: source.prototypeId - 20,
    prototypeId: source.prototypeId,
    prototype,
    currentAid: aid,
    description,
  })
}

export function _m_genericUseSource(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
): Readonly<{ genericFlags: number; itemFlags: number; spellManaStore: number; prototypeId: number }> | null {
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  if (entity.base.type !== 'Generic') return null
  const source = itemSpellBarterSource.call(_self, entity)
  if (!source) return null
  const genericFlags = source.fields.GENERIC_FLAGS,
    itemFlags = source.fields.ITEM_FLAGS,
    spellManaStore = source.fields.ITEM_SPELL_MANA_STORE
  for (const value of [genericFlags, itemFlags, spellManaStore])
    check(
      typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
      'explicit signed Generic Use fields required',
    )
  check(itemSpellBarterSource.call(_self, entity) === source, 'Generic Use Source changed')
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  return Object.freeze({
    genericFlags: genericFlags as number,
    itemFlags: itemFlags as number,
    spellManaStore: spellManaStore as number,
    prototypeId: source.prototypeId,
  })
}

export function _m_itemDecaySource(_self: OriginalMerchantInventoryHost, entity: ItemEntity): NativeItemDecaySource | null {
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  const dagger = _self.options.fixedDaggerSource?.(entity)
  if (dagger) return dagger
  const source =
    entity.base.type === 'Key' ? merchantCommonSource.call(_self, entity) : itemSpellBarterSource.call(_self, entity)
  const template = source
    ? null
    : entity === _self._p_startingClothing && merchantNativeReview.call(_self, entity)
      ? merchantStartupTemplate.call(_self, entity)
      : null
  if (!source && !template) return null
  const flags = (source?.fields ?? template!.fields).ITEM_FLAGS
  check(
    Number.isInteger(flags) && (flags as number) >= -0x80000000 && (flags as number) <= 0x7fffffff,
    'source ITEM_FLAGS is unavailable',
  )
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  return Object.freeze({ itemFlags: (flags as number) >>> 0 })
}

export function _m_reviewNativeItem(_self: OriginalMerchantInventoryHost, entity: ItemEntity, publicationLayout = false): boolean {
  if (_self.options.fixedDaggerSource?.(entity)) return true
  if (entity === _self._p_startingClothing) {
    merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
    if (
      !originalStartingInventoryAllocationMember(
        entity as unknown as Entity,
        _self._p_itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
      )
    )
      return false
    merchantStartupTemplate.call(_self, entity)
    return true
  }
  if (entity.base?.type === 'Key' && entity.item)
    return _self.commonSource(entity, undefined, publicationLayout) !== null
  if (entity.base?.type === 'Ammo' && entity.item) {
    const owner = _self.options.ammoOwner?.() ?? null
    if (!owner) return false
    readAuthorityAmmoOwnerIdentity(owner, _self.options.ownership)
    const current = readAuthorityAmmoItemProjection(owner, entity)
    if (!current) return false
    const source = _self.barterSource(entity, undefined, undefined, publicationLayout)
    return source?.type === 'Ammo' && (source.raw.Ammo as { type: number }).type === current.type
  }
  if (!entity.base || !entity.item || !nativeTypes.has(entity.base.type)) return false
  const fixed = _self.fixed.get(entity.sourcePath)
  if (fixed) {
    if (fixed.source.fields.SCRIPTS_IDX !== null || Object.keys(fixed.source.slots).length !== 0) return false
    return _self.barterSource(entity, undefined, undefined, publicationLayout) === fixed.source
  }
  const member = _self.options.itemSourceMember?.(entity)
  if (!member) return false
  assertCurrent(member)
  return _self.barterSource(entity, undefined, undefined, publicationLayout) !== null
}

export function _m_reviewStockContainer(_self: OriginalMerchantInventoryHost, entity: AuthorityEntity, universe?: GoldOwnershipUniverse): boolean {
  if (entity !== _self.stock.entity && entity.sourcePath !== _self.options.content.stockId) return false
  const captured = _self.stock,
    allocation = entity as unknown as Entity,
    owner = (universe?.owners ?? _self.options.ownership.owners).get(_self.options.content.stockId)
  check(
    entity === captured.entity &&
      entity.id === captured.runtimeId &&
      entity.sourcePath === _self.options.content.stockId &&
      entity.base === captured.base &&
      entity.container === captured.container &&
      entity.map === captured.map &&
      entity.map.id === captured.mapId &&
      entity.map.entityManager === captured.manager &&
      Reflect.get(entity, 'prototype') === captured.prototype &&
      entity.map.entityManager.entities.get(entity.id) === entity &&
      owner?.entity === entity &&
      owner.component === captured.container &&
      owner.inventorySource === _self.options.content.stockRecipe &&
      allocation.components === captured.components &&
      allocation.components.length === captured.tokens.length &&
      allocation.components.every((token, index) => token === captured.tokens[index]) &&
      captured.componentObjects.every(row => Reflect.get(entity, row.key) === row.value),
    'stock Container allocation or source owner changed',
  )
  const projection = _self.options.ownership.nativeOwnerSourceProjection(entity)
  check(
    projection &&
      projection.inventoryIndex === projection.inventory.length &&
      projection.inventory.every((entry, slot) => entry.slot === slot),
    'stock Container has no reviewed dense ownership projection',
  )
  const expected = cloneImmutableSourceDocument(structuredClone, _self.options.content.stockRaw)
  const container = expected.Container as Record<string, unknown>
  container.inventory = projection.inventory.map(entry => ({ ...entry }))
  container.inventoryIndex = projection.inventoryIndex
  check(
    matchesOriginalGeneratorDocument(entity, expected) &&
      Object.entries(expected).every(([name, shape]) =>
        exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
      ),
    'stock Container fields differ from captured source and ownership projection',
  )
  return true
}

export function _m_startupTemplate(_self: OriginalMerchantInventoryHost, entity: ItemEntity) {
  merchantSourceWorld.call(_self, _self._p_itemSpellOptions.ownership)
  const member =
    entity === _self._p_startingClothing
      ? originalStartingInventoryAllocationMember(
          entity as unknown as Entity,
          _self._p_itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
        )
      : null
  if (entity === _self._p_startingClothing)
    check(entity === _self.starterClothing, 'starting clothing captured allocation was superseded')
  const templates = _self.options.startup.templates
  const template =
    entity.base.prototype === 9076
      ? templates.gold
      : entity.base.prototype === 8069
        ? templates.clothing
        : entity.base.prototype === 8130
          ? templates.fallbackClothing
          : null
  check(
    template &&
      originalStartingInventoryEcsItemMatches(
        entity,
        template,
        _self.options.ownership.itemFlagsForIdentity(entity),
        _self.options.gold()?.sourceMember(entity) ?? undefined,
      ),
    'item lacks a reviewed source footprint',
  )
  if (entity.base.type === 'Gold') {
    const gold = _self.options.gold()
    check(
      gold
        ? gold.reviewGold(entity)
        : entity === _self.starterGold && _self.options.ownership.items.get(entity.sourcePath)?.entity === entity,
      'Gold allocation is outside the currency ledger',
    )
  } else {
    check(
      entity === _self.starterClothing &&
        _self.options.ownership.items.get(entity.sourcePath)?.entity === entity &&
        !_self.options.ownership.isEquipped(entity.sourcePath),
      'starting clothing is outside its retained unworn allocation',
    )
    check(entity === _self._p_startingClothing, 'starting clothing requires its captured allocation')
    if (member) {
      check(
        member.contentIdentity === _self.options.startup.content.identity &&
          member.sourceSha256 === template.sourceSha256 &&
          member.prototypeId === template.prototypeId &&
          !member.rejectedAtStartup,
        'starting clothing requires its genuine accepted startup lineage',
      )
      member.assertCurrent()
    } else
      check(
        entity.item.parent === _self.options.ownership.actor.sourcePath,
        'legacy carried clothing remains in the fixed actor inventory',
      )
    check(
      Number.isInteger(entity.item.invLocation) && entity.item.invLocation >= -1 && entity.item.invLocation < 960,
      'starting clothing placement requires an unworn native inventory cell',
    )
  }
  return template
}

export function _m_weight(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
  draft?: ScriptTransactionDraft,
  savedWeight?: AuthorityAmmoRestoreWeightContext,
): number {
  const dagger = _self.options.fixedDaggerSource?.(entity)
  if (dagger) return dagger.weight
  if (savedWeight !== undefined) return _self._p_weightForSavedRestore(entity, universe, draft, savedWeight)
  const source = _self.commonSource(entity, universe)
  if (entity.base.type === 'Gold') {
    _self.footprint(entity)
    return 0
  }
  const template = source ? null : _self.startupTemplate(entity)
  const baseWeight = source?.weight.base ?? template!.fields.ITEM_WEIGHT
  const adjustment = source?.weight.magicAdjustment ?? template!.fields.ITEM_MAGIC_WEIGHT_ADJ
  // 00461590 scales the adjustment, not the base. Its result is exactly zero
  // for these source items, including nonneutral complexity. Nonzero values
  // require the actor's full native aptitude service and are not guessed.
  check(adjustment === 0 && Number.isInteger(baseWeight), 'nonzero magic weight adjustment needs native aptitude')
  let ammoQuantity: number | null = null
  if (entity.base.type === 'Ammo') {
    const owner = _self.options.ammoOwner?.() ?? null
    if (owner) {
      readAuthorityAmmoOwnerIdentity(owner, _self.options.ownership)
      const current = readAuthorityAmmoItemProjection(owner, entity, draft)
      check(current, 'Ammo weight requires its defining quantity owner')
      ammoQuantity = current.quantity
    } else ammoQuantity = entity.ammo?.quantity ?? fail('missing source Ammo quantity')
  }
  return originalInventoryItemWeight({
    type: source?.type ?? 'Armor',
    baseWeight: baseWeight as number,
    effectiveMagicWeightAdjustment: 0,
    ammoQuantity,
  })
}

export function _m__p_weightForSavedRestore(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  universe: GoldOwnershipUniverse | undefined,
  draft: ScriptTransactionDraft | undefined,
  savedWeight: AuthorityAmmoRestoreWeightContext,
): number {
  check(draft === undefined, 'saved Ammo weight cannot use an execution draft')
  check(
    universe && savedWeight && typeof savedWeight === 'object' && !merchantSourceIsProxy(savedWeight),
    'saved Ammo weight requires its actual context and universe',
  )
  const ownerField = merchantSourceDescriptor(savedWeight, 'owner'),
    viewField = merchantSourceDescriptor(savedWeight, 'view')
  check(
    ownerField && merchantSourceHasOwn(ownerField, 'value') && viewField && merchantSourceHasOwn(viewField, 'value'),
    'saved Ammo weight context must contain own DATA bindings',
  )
  const owner = ownerField.value as AuthorityAmmo,
    view = viewField.value as AuthorityAmmoRestoreWeightContext['view']
  const review = () => {
    assertAuthorityAmmoRestoreWeight(owner, view, universe)
  }
  // Establish the private prepared-world fence before any reached Host owner
  // provider. That provider may throw, so its exit and the private close are
  // attempted independently rather than one short-circuiting the other.
  review()
  const close = () => {
    let ownershipFailed = false,
      ownershipFault: unknown,
      providerFailed = false,
      providerFault: unknown,
      privateFailed = false,
      privateFault: unknown
    try {
      readAuthorityAmmoOwnerIdentity(owner, _self.options.ownership)
    } catch (error) {
      ownershipFailed = true
      ownershipFault = error
    }
    try {
      check(_self.options.ammoOwner?.() === owner, 'saved Ammo weight owner changed')
    } catch (error) {
      providerFailed = true
      providerFault = error
    }
    try {
      review()
    } catch (error) {
      privateFailed = true
      privateFault = error
    }
    if (ownershipFailed) {
      if (providerFailed && privateFailed)
        throw new AggregateError(
          [ownershipFault, providerFault, privateFault],
          'Saved Ammo weight Host joins and independent private close failed',
          { cause: ownershipFault },
        )
      if (providerFailed)
        throw new AggregateError([ownershipFault, providerFault], 'Saved Ammo weight Host joins failed', {
          cause: ownershipFault,
        })
      if (privateFailed)
        throw new AggregateError(
          [ownershipFault, privateFault],
          'Saved Ammo weight ownership join and independent private close failed',
          { cause: ownershipFault },
        )
      throw ownershipFault
    }
    if (providerFailed) {
      if (privateFailed)
        throw new AggregateError(
          [providerFault, privateFault],
          'Saved Ammo weight owner provider and independent private close failed',
          { cause: providerFault },
        )
      throw providerFault
    }
    if (privateFailed) throw privateFault
  }
  let result: number | undefined,
    failed = false,
    fault: unknown
  try {
    const source = _self.commonSource(entity, universe)
    check(
      entity.base.type === 'Ammo' && source?.type === 'Ammo',
      'saved Ammo weight requires complete actual Ammo Source membership',
    )
    readAuthorityAmmoOwnerIdentity(owner, _self.options.ownership)
    check(_self.options.ammoOwner?.() === owner, 'saved Ammo weight owner changed')
    const baseWeight = source.weight.base,
      adjustment = source.weight.magicAdjustment
    check(adjustment === 0 && Number.isInteger(baseWeight), 'nonzero magic weight adjustment needs native aptitude')
    // Keep the actual live metadata read. The prepared view supplies weight
    // only; it must not bless a changed ECS quantity or constructor document.
    const current = readAuthorityAmmoItemProjection(owner, entity)
    check(current, 'Ammo weight requires its defining quantity owner')
    const saved = readAuthorityAmmoRestoreWeightQuantity(owner, view, entity, universe)
    check(
      saved.type === current.type && saved.type === (source.raw.Ammo as { type: number }).type,
      'saved Ammo weight subtype differs from current Source',
    )
    result = originalInventoryItemWeight({
      type: 'Ammo',
      baseWeight,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: saved.quantity,
    })
  } catch (error) {
    failed = true
    fault = error
  }
  let closeFailed = false,
    closeFault: unknown
  try {
    close()
  } catch (error) {
    closeFailed = true
    closeFault = error
  }
  if (failed) {
    if (closeFailed)
      throw new AggregateError(
        [fault, closeFault],
        'Saved Ammo weight Source read and independent context close failed',
        { cause: fault },
      )
    throw fault
  }
  if (closeFailed) throw closeFault
  return result!
}

export function _m_assertAmmunitionPickupNoop(_self: OriginalMerchantInventoryHost, entity: ItemEntity, universe?: GoldOwnershipUniverse): void {
  const options = _self._p_itemSpellOptions
  const host = () =>
    check(
      itemSpellHosts.has(_self) && !_self.itemSpellClosed && _self.options === options,
      'Ammo pickup Source host expired',
    )
  host()
  let source: SourceItem | null = null,
    owner: AuthorityAmmo | null = null,
    before: Readonly<{ quantity: number; type: number }> | null = null,
    reviewEntity = false,
    failed = false,
    fault: unknown
  try {
    check(entity?.base?.type === 'Ammo' && entity.item, 'Ammo pickup requires an actual Ammo item')
    reviewEntity = true
    source = itemSpellBarterSource.call(_self, entity, universe)
    check(source?.type === 'Ammo', 'Ammo pickup requires complete original Source membership')
    owner = options.ammoOwner?.() ?? null
    check(owner, 'Ammo pickup requires the defining quantity owner')
    readAuthorityAmmoOwnerIdentity(owner, options.ownership)
    before = readAuthorityAmmoItemProjection(owner, entity)
    check(
      before && before.type === (source.raw.Ammo as { type: number }).type,
      'Ammo pickup quantity/Source subtype changed',
    )
    const first = merchantSourceDescriptor(source.fields, 'ITEM_SPELL_1')
    check(
      first && merchantSourceHasOwn(first, 'value') && first.value === 10000,
      'Ammo pickup reaches an original item effect; its native owner is required',
    )
  } catch (error) {
    failed = true
    fault = error
  }
  const errors: unknown[] = []
  // The actual provider and complete Source checks close independently even
  // after refusal. A pending normal birth retains barterSource's genuine
  // birth-template/Scope proof; no field-only row can enter this path.
  if (owner)
    try {
      check(options.ammoOwner?.() === owner, 'Ammo pickup quantity owner changed')
      readAuthorityAmmoOwnerIdentity(owner, options.ownership)
      const current = readAuthorityAmmoItemProjection(owner, entity)
      check(
        before && current && current.type === before.type && current.quantity === before.quantity,
        'Ammo pickup quantity projection changed',
      )
    } catch (error) {
      errors.push(error)
    }
  if (reviewEntity)
    try {
      const current = itemSpellBarterSource.call(_self, entity, universe)
      check(current?.type === 'Ammo' && (!source || current === source), 'Ammo pickup Source allocation changed')
    } catch (error) {
      errors.push(error)
    }
  try {
    host()
  } catch (error) {
    errors.push(error)
  }
  if (failed) {
    if (errors.length) throw new AggregateError([fault, ...errors], 'Ammo pickup Source refusal and close failed')
    throw fault
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw new AggregateError(errors, 'Ammo pickup Source close failed')
}

export function _m_weaponAttackRecord(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  ownership: InventoryOwnership,
  universe?: GoldOwnershipUniverse,
): OriginalMerchantWeaponAttackRecord | null {
  inventorySourceApply(merchantSourceMetadata, _self, [ownership])
  check(
    entity &&
      typeof entity === 'object' &&
      !types.isProxy(entity) &&
      seedData(entity, 'item') &&
      seedData(entity, 'base'),
    'actual own-DATA weapon Source item required',
  )
  if (entity.base.type !== 'Weapon') return null
  const source = inventorySourceApply(itemSpellBarterSource, _self, [entity, universe]) as SourceItem | null,
    content = _self._p_itemSpellOptions.content
  assertOriginalMerchantInventoryContent(content)
  check(
    source && source.type === 'Weapon' && source.prototypeId === entity.base.prototype,
    'selected Weapon has no genuine complete Source',
  )
  let actual: OriginalMerchantInventoryItem | undefined
  for (let group = 0; group < 2; group++) {
    const rows = group === 0 ? content.fixedItems : content.copiedItems
    for (let index = 0; index < rows.length; index++)
      if (rows[index] === source) {
        check(!actual, 'ambiguous original weapon Source')
        actual = rows[index]
      }
  }
  check(
    actual && actual.fields === source.fields && actual.raw === source.raw,
    'weapon Source is outside the actual branded Merchant/Generator record',
  )
  inventorySourceApply(merchantSourceMetadata, _self, [ownership])
  return inventorySourceFreeze({
    sourceId: actual.sourceId,
    prototypeId: actual.prototypeId,
    contentIdentity: content.identity,
    sourceSha256: actual.sourceSha256,
    prototypeSha256: actual.prototypeSha256,
    fields: actual.fields,
    raw: actual.raw,
  })
}

export function _m_ammunitionWeaponField(_self: OriginalMerchantInventoryHost, 
  entity: ItemEntity,
  field: 'ammoType' | 'consumption',
  universe?: GoldOwnershipUniverse,
): number | null {
  check(field === 'ammoType' || field === 'consumption', 'known native ammunition weapon field required')
  if (entity.base.type !== 'Weapon') return null
  const source = inventorySourceApply(itemSpellBarterSource, _self, [entity, universe]) as ReturnType<
    OriginalMerchantInventoryHost['barterSource']
  >
  if (!source) return null
  const value = source.fields[field === 'ammoType' ? 'WEAPON_AMMO_TYPE' : 'WEAPON_AMMO_CONSUMPTION']
  check(
    source.type === 'Weapon' &&
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= -2147483648 &&
      value <= 2147483647,
    'Source weapon requires the selected explicit signed ammunition field',
  )
  return value
}

export function _m_ammunitionWeaponSource(_self: OriginalMerchantInventoryHost, entity: ItemEntity, universe?: GoldOwnershipUniverse): NativeAmmunitionWeaponSource | null {
  if (entity.base.type !== 'Weapon') return null
  const source = inventorySourceApply(itemSpellBarterSource, _self, [entity, universe]) as ReturnType<
    OriginalMerchantInventoryHost['barterSource']
  >
  if (!source) return null
  const ammoType = source.fields.WEAPON_AMMO_TYPE,
    consumption = source.fields.WEAPON_AMMO_CONSUMPTION
  check(
    source.type === 'Weapon' &&
      typeof ammoType === 'number' &&
      Number.isInteger(ammoType) &&
      ammoType >= -2147483648 &&
      ammoType <= 2147483647 &&
      typeof consumption === 'number' &&
      Number.isInteger(consumption) &&
      consumption >= -2147483648 &&
      consumption <= 2147483647,
    'Source weapon requires explicit signed ammunition fields',
  )
  return Object.freeze({ ammoType, consumption })
}

export function _m_inventoryOwner(_self: OriginalMerchantInventoryHost, ownerId: string, draft: ScriptTransactionDraft) {
  const ownership = _self.options.ownership
  if (ownerId === ownership.actor.id) ownerId = ownership.actor.sourcePath
  check(
    ownerId === _self.pc.sourcePath || ownerId === _self.options.content.stockId,
    'inventory repair owner is outside the current PC and captured stock',
  )
  const view = ownership.inventoryOwnerView(ownerId, draft),
    owner = view.entity
  if (ownerId === _self.options.content.stockId)
    check(_self.reviewStockContainer(owner), 'stock inventory lacks exact source proof')
  else {
    const pc = _self.pc
    check(
      owner === pc.entity &&
        ownership.actor === pc.entity &&
        owner.id === pc.id &&
        owner.sourcePath === pc.sourcePath &&
        owner.base === pc.base &&
        owner.critter === pc.critter &&
        Reflect.get(owner, 'pc') === pc.pc &&
        owner.base.type === 'Pc' &&
        owner.base.prototype === 16086 &&
        Reflect.get(owner, 'prototype') === pc.prototype &&
        ownership.owners.get(ownerId)?.component === pc.critter &&
        sameAuthorityWorld(ownership.bindingMap, owner.map) &&
        owner.map.entityManager === ownership.bindingMap.entityManager &&
        owner.map.entityManager.entities.get(owner.id) === owner,
      'current PC inventory allocation changed',
    )
    // This is admission to the captured neutral PC source/effects profile,
    // independent of whether native Technophobia reads background for the
    // particular incoming item's complexity.
    check(
      pc.pc &&
        typeof pc.pc === 'object' &&
        Reflect.get(pc.pc, 'background') === _self.options.startup.content.backgroundId &&
        _self.options.startup.content.backgroundId === 0,
      'current PC background differs from reviewed startup source',
    )
  }
  check(
    Number.isInteger(view.inventoryIndex) &&
      view.inventoryIndex >= 0 &&
      view.inventoryIndex <= 960 &&
      view.inventoryIndex === view.entries.length,
    'native inventory count does not match its ordered candidate list',
  )
  return { ownerId, view }
}

export function _m_inventorySelection(_self: OriginalMerchantInventoryHost, ownerId: string, draft: ScriptTransactionDraft, browse: boolean): SelectedInventory {
  const ownership = _self.options.ownership,
    selected = _self.inventoryOwner(ownerId, draft),
    owner = selected.view.entity,
    stock = selected.ownerId === _self.options.content.stockId,
    ids = new Set<string>()
  const items = selected.view.entries.map((entry, slot) => {
    check(
      entry && entry.slot === slot && !ids.has(entry.id),
      'inventory repair requires a unique dense ordered candidate list',
    )
    ids.add(entry.id)
    const view = ownership.itemView(entry.id, draft)
    check(
      view &&
        !view.destroyed &&
        view.parent === selected.ownerId &&
        view.projectedInventory &&
        view.entity.sourcePath === entry.id,
      'inventory repair requires reciprocal parent and projected Inventory state',
    )
    const entity = view.entity,
      gold = _self.options.gold()
    let source: CommonItemSource | null = null,
      template: ReturnType<OriginalMerchantInventoryHost['startupTemplate']> | null = null
    if (entity.base.type === 'Key') {
      check(!stock, 'fixed Key is outside merchant stock membership')
      const key = _self.commonSource(entity)
      check(key?.type === 'Key', 'PC Key lacks captured fixed lifecycle metadata')
      source = key
    } else if (_self.fixed.has(entry.id) && (stock || nativeTypes.has(entity.base.type)))
      source = _self.barterSource(entity)
    else if (entity.base.type === 'Gold') {
      check(
        gold && gold.reviewGold(entity) && (stock || entity === _self.starterGold || gold.sourceMember(entity)),
        'inventory Gold has no exact startup or birth lineage',
      )
      template = _self.startupTemplate(entity)
    } else if (nativeTypes.has(entity.base.type)) {
      const member = _self.options.itemSourceMember?.(entity)
      check(member, 'inventory item has no captured fixed or source5 birth lineage')
      assertCurrent(member)
      source = _self.barterSource(entity)
    } else if (stock) {
      fail('stock inventory item has no captured fixed or source5 birth lineage')
    } else {
      check(
        entity === _self.starterClothing,
        'PC inventory item is outside the reviewed startup clothing and Gold scope',
      )
      template = _self.startupTemplate(entity)
    }
    check(source || template, 'inventory item has no reviewed source definition')
    const fields = source?.fields ?? template!.fields,
      inventoryArt = source?.inventoryArt ?? template!.inventoryArt,
      shape = source?.footprint ?? template!.footprint,
      rawArt = fields.ITEM_INV_AID
    check(
      typeof rawArt === 'number' &&
        rawArt >>> 0 === inventoryArt.rawId &&
        originalInventoryRepairArtSelector(rawArt) === 1,
      'inventory ART is outside the proved unchanged selector1 repair branch',
    )
    check(
      Number.isInteger(shape.columns) && shape.columns > 0 && Number.isInteger(shape.rows) && shape.rows > 0,
      'inventory ART footprint is unavailable',
    )
    const type = source?.type ?? (entity.base.type === 'Gold' ? ('Gold' as const) : ('Armor' as const)),
      prototypeId = source?.prototypeId ?? template!.prototypeId
    check(
      entity.base.type === type && entity.base.prototype === prototypeId,
      'inventory source type or prototype changed',
    )
    const facts: SourceBrowseItem = Object.freeze({
      id: entry.id,
      type,
      prototypeId,
      inventoryLocation: view.invLocation,
      footprint: Object.freeze({ columns: shape.columns, rows: shape.rows }),
      inventoryArt,
      // Startup clothing participates in complete PC grid validation but
      // has no ordinary-item identification capability and is filtered from
      // sale rows. Source goods and Gold retain their real ledger state.
      identified: browse && (source !== null || type === 'Gold') ? ownership.isIdentified(entry.id, draft) : false,
      ...(browse && type === 'Gold'
        ? { quantity: gold?.amount(entry.id, draft) ?? fail('stock Gold quantity has no native currency ledger') }
        : {}),
    })
    return Object.freeze({ entity, facts })
  })
  const offset = owner.base.offset
  return Object.freeze({
    owner,
    map: owner.map,
    location: Object.freeze([owner.base.location.x, owner.base.location.y]) as readonly [number, number],
    offset: offset ? (Object.freeze([offset.x, offset.y]) as readonly [number, number]) : null,
    items: Object.freeze(items),
  })
}

export function _m_checkSelection(_self: OriginalMerchantInventoryHost, 
  before: SelectedInventory,
  after: SelectedInventory,
  mode: 'repair' | 'arrange' | 'browse',
): void {
  check(
    before.owner === after.owner &&
      before.map === after.map &&
      same(before.location, after.location) &&
      same(before.offset, after.offset) &&
      before.items.length === after.items.length,
    'selected inventory owner, pose or candidate count changed',
  )
  before.items.forEach((row, index) => {
    const current = after.items[index]!,
      a = row.facts,
      b = current.facts
    check(
      row.entity === current.entity &&
        a.id === b.id &&
        a.type === b.type &&
        a.prototypeId === b.prototypeId &&
        a.inventoryArt === b.inventoryArt &&
        same(a.footprint, b.footprint) &&
        (mode === 'repair' || a.inventoryLocation === b.inventoryLocation) &&
        (mode !== 'browse' || (a.identified === b.identified && a.quantity === b.quantity)),
      'selected inventory source allocation or candidate facts changed',
    )
  })
}

export function _m_pinInventory(_self: OriginalMerchantInventoryHost, draft: ScriptTransactionDraft, checkCurrent: () => void): InventoryPins {
  const gold = _self.options.gold()
  check(
    gold && gold.ownership === _self.options.ownership && gold.transactions.ownership === _self.options.ownership,
    'source inventory operations require the shared native item coordinator',
  )
  let pending = _self.inventoryDrafts.get(draft)
  if (!pending) {
    pending = { checks: [], fixedKeys: new Set(), closed: false }
    _self.inventoryDrafts.set(draft, pending)
    const captured = pending,
      validate = () => {
        check(
          !captured.closed && _self.options.gold() === gold,
          'source inventory draft or native coordinator changed',
        )
        for (const checkCurrent of captured.checks) checkCurrent()
      },
      close = () => {
        captured.closed = true
        _self.inventoryDrafts.delete(draft)
      }
    gold.transactions.contribute(draft, {
      allocations: () => [],
      preflight: validate,
      seal: () => ({ preflight: validate, apply: validate, rollback() {} }),
      publish: close,
      discard: close,
    })
  }
  check(!pending.closed, 'source inventory draft is closed')
  pending.checks.push(checkCurrent)
  return pending
}

export function _m_stageStockArrangement(_self: OriginalMerchantInventoryHost, stockId: string, draft: ScriptTransactionDraft): OriginalInventoryArrangementPlan {
  return draft.guard(() => {
    check(stockId === _self.options.content.stockId, 'arrangement requires the captured stock Container')
    const captured = _self.inventorySelection(stockId, draft, false)
    check(
      captured.items.every(row => row.facts.type !== 'Gold'),
      'stock Gold must be swept before native arrangement',
    )
    const rows = new Map(captured.items.map(row => [row.facts.id, row.facts]))
    const plan = stageOriginalInventoryArrangement(
      {
        guard: action => draft.guard(action),
        readHolderType: () => 'Container',
        readEntries: () =>
          captured.items.map(row => ({ id: row.facts.id, inventoryLocation: row.facts.inventoryLocation })),
        readFootprint: id => rows.get(id)?.footprint ?? fail('arrangement selected an unknown source item'),
        stageLocations: (id, locations) => _self.options.ownership.stageInventoryLocations(id, locations, draft),
      },
      { ownerId: stockId, direction: 'horizontal' },
    )
    const staged = _self.inventorySelection(stockId, draft, false)
    _self.checkSelection(captured, staged, 'repair')
    _self.pinInventory(draft, () =>
      _self.checkSelection(staged, _self.inventorySelection(stockId, draft, false), 'arrange'),
    )
    return plan
  })
}

export function _m_barterItemFacts(_self: OriginalMerchantInventoryHost, itemId: string, draft: ScriptTransactionDraft): OriginalBarterItemFacts | null {
  return draft.guard(() => {
    const ownership = _self.options.ownership,
      view = ownership.itemView(itemId, draft)
    check(view && !view.destroyed && view.entity.sourcePath === itemId, 'barter item is missing or destroyed')
    const entity = view.entity
    if (entity.base.type === 'Key') {
      const key = _self.commonSource(entity)
      check(key?.type === 'Key', 'Key lacks captured fixed lifecycle metadata')
      _self.pinFixedKey(draft, entity, key as OriginalKeyLifecycleItem)
      return null
    }
    const source = _self.barterSource(entity)
    if (!source) {
      _self.startupTemplate(entity)
      _self.pinInventory(draft, () => {
        _self.startupTemplate(entity)
      })
      return null
    }
    _self.pinInventory(draft, () => check(_self.barterSource(entity) === source, 'barter source allocation changed'))
    if (!nativeTypes.has(source.type)) return null
    check(
      _self.fixed.get(itemId)?.entity === entity || _self.options.itemSourceMember?.(entity),
      'ordinary barter requires fixed stock or retained source5 lineage',
    )
    const held = () => {
      const current = ownership.itemView(itemId, draft)
      check(
        current &&
          current.entity === entity &&
          !current.destroyed &&
          current.projectedInventory &&
          (current.parent === _self.pc.sourcePath || current.parent === _self.options.content.stockId),
        'ordinary barter item is outside reviewed held PC or stock ownership',
      )
      _self.inventoryOwner(current.parent, draft)
      return current
    }
    held()
    _self.pinInventory(draft, () => {
      held()
    })
    return Object.freeze({
      ...source.barter,
      itemFlags:
        (((source.barter.itemFlags >>> 0) & 0xfffffffe) | (ownership.isIdentified(itemId, draft) ? 1 : 0)) >>> 0,
      inventoryLocation: view.invLocation,
    })
  })
}

export function _m_saleItemFacts(_self: OriginalMerchantInventoryHost, itemId: string, draft: ScriptTransactionDraft): SourceSaleItemFacts | null {
  return draft.guard(() => {
    const ownership = _self.options.ownership,
      view = ownership.itemView(itemId, draft)
    check(
      view && !view.destroyed && view.parent === _self.pc.sourcePath && view.projectedInventory,
      'sale item must be held by the exact reviewed PC',
    )
    _self.inventoryOwner(_self.pc.sourcePath, draft)
    const facts = _self.barterItemFacts(itemId, draft)
    if (!facts) return null
    const source = _self.barterSource(view.entity)
    check(source && nativeTypes.has(source.type), 'sale item lacks exact ordinary source lineage')
    _self.pinInventory(draft, () => {
      _self.inventoryOwner(_self.pc.sourcePath, draft)
      check(_self.barterSource(view.entity) === source, 'sale source allocation or fields changed')
    })
    return Object.freeze({
      ...facts,
      basicPrototypeId: source.prototypeId - 20,
      currentAid: source.sale.currentAid,
      hpMaximum: source.sale.hpMaximum,
      hpCurrent: source.sale.hpCurrent,
    })
  })
}
