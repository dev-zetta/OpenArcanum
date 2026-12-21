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
  check,
  fail,
  nativeTypes,
} from './support'
import {
  merchantNativeReview,
} from '../OriginalMerchantInventoryHost'

export function _m_assertHeldNativeItemDecayNoop(_self: OriginalMerchantInventoryHost, itemId: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const ownership = _self.options.ownership,
      initial = ownership.itemView(itemId, draft)
    if (initial?.entity === _self._p_startingClothing && merchantNativeReview.call(_self, initial.entity)) {
      const entity = initial.entity,
        current = () => {
          check(merchantNativeReview.call(_self, entity), 'held starting clothing lost its actual startup source')
          const view = ownership.itemView(itemId, draft)
          check(
            view &&
              view.entity === entity &&
              !view.destroyed &&
              view.projectedInventory &&
              view.parent === _self.pc.sourcePath,
            'starting clothing decay no-op requires the controlled PC holder',
          )
          _self.inventoryOwner(_self.pc.sourcePath, draft)
        }
      current()
      _self.pinInventory(draft, current)
      return
    }
    if (initial?.entity.base.type === 'Key') {
      const entity = initial.entity,
        source = _self.commonSource(entity)
      check(source?.type === 'Key', 'held Key decay requires exact fixed lifecycle metadata')
      const current = () => {
        check(_self.commonSource(entity) === source, 'held Key decay source allocation changed')
        const view = ownership.itemView(itemId, draft)
        check(
          view &&
            view.entity === entity &&
            !view.destroyed &&
            view.projectedInventory &&
            view.parent === _self.pc.sourcePath,
          'fixed Key decay no-op requires the controlled PC holder',
        )
        check(
          _self.inventoryOwner(_self.pc.sourcePath, draft).view.entity.base.prototype !== 3043,
          'junk-pile Key decay needs a separate profile',
        )
      }
      current()
      _self.pinFixedKey(draft, entity, source as OriginalKeyLifecycleItem)
      _self.pinInventory(draft, current)
      return
    }
    check(initial && nativeTypes.has(initial.entity.base.type), 'held decay requires a reviewed ordinary native item')
    const entity = initial.entity,
      source = _self.barterSource(entity)
    check(
      source && (_self.fixed.get(itemId)?.entity === entity || _self.options.itemSourceMember?.(entity)),
      'held decay requires exact fixed or source5 birth lineage',
    )
    const current = () => {
      check(_self.barterSource(entity) === source, 'held decay source allocation changed')
      const view = ownership.itemView(itemId, draft)
      check(
        view &&
          view.entity === entity &&
          !view.destroyed &&
          view.projectedInventory &&
          (view.parent === _self.pc.sourcePath || view.parent === _self.options.content.stockId),
        'native decay no-op requires exact held PC or stock parent',
      )
      const holder = _self.inventoryOwner(view.parent, draft).view.entity
      check(holder.base.prototype !== 3043, 'junk-pile decay eligibility requires a separate native profile')
    }
    current()
    _self.pinInventory(draft, current)
  })
}

export function _m_assertKeyInsertionFinalizerNoop(_self: OriginalMerchantInventoryHost, itemId: string, recipientId: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    if (recipientId === _self.pc.id) recipientId = _self.pc.sourcePath
    check(recipientId === _self.pc.sourcePath, 'fixed Key finalizer requires the controlled PC')
    const view = _self.options.ownership.itemView(itemId, draft),
      source = view ? _self.commonSource(view.entity) : null
    check(view && source?.type === 'Key', 'fixed Key finalizer lacks captured source metadata')
    const current = () => {
      const final = _self.options.ownership.itemView(itemId, draft)
      check(
        final &&
          final.entity === view.entity &&
          !final.destroyed &&
          final.projectedInventory &&
          final.parent === recipientId,
        'fixed Key finalizer requires the retained Key held by the controlled PC',
      )
      _self.assertNoCandidateKeyRing(draft)
    }
    current()
    _self.pinFixedKey(draft, view.entity, source as OriginalKeyLifecycleItem)
    _self.pinInventory(draft, current)
  })
}

export function _m_assertNoCandidateKeyRing(_self: OriginalMerchantInventoryHost, draft: ScriptTransactionDraft): false {
  const ownership = _self.options.ownership,
    selected = _self.inventoryOwner(_self.pc.sourcePath, draft),
    ids = new Set<string>()
  check(selected.view.entries.length <= 120, 'PC inventory exceeds the native grid bound')
  for (const [slot, entry] of selected.view.entries.entries()) {
    const current = ownership.itemView(entry.id, draft)
    check(
      entry.slot === slot &&
        !ids.has(entry.id) &&
        current &&
        !current.destroyed &&
        current.parent === _self.pc.sourcePath &&
        current.projectedInventory,
      'KeyRing query requires the real reciprocal dense candidate PC list',
    )
    ids.add(entry.id)
    check(
      current.entity.base.type !== 'KeyRing',
      'positive KeyRing insertion requires the native append-and-consume lifecycle',
    )
  }
  return false
}

export function _m_validateOwnership(_self: OriginalMerchantInventoryHost, snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>): void {
  check(_self.reviewStockContainer(_self.stock.entity), 'stock Container is outside the reviewed source allocation')
  const publicationLayout = hasOriginalInventoryLayoutReview(snapshot)
  const saved = new Map(snapshot.items.map(row => [row.id, row]))
  for (const row of snapshot.items) {
    const record = records.get(row.id)
    if (!_self.options.capturedFixedKeys || record?.type !== 'Key') continue
    const source = _self.commonSource(record.entity)
    // Original ownership is needed for rewind; the only newly admitted
    // lifecycle outcome is held by this PC. No ground, stock, destroyed or
    // third-party Key state may enter through checkpoint validation.
    check(
      source?.type === 'Key' &&
        (row.parent === _self.pc.sourcePath ||
          (row.parent !== null && row.parent === (source as OriginalKeyLifecycleItem).ownerId)) &&
        !snapshot.destroyed.some(item => item.id === row.id),
      'fixed Key checkpoint is outside source owner or held-PC scope',
    )
  }
  for (const owner of snapshot.owners) {
    let type: 'Pc' | 'Npc' | 'Container'
    if (owner.id === _self.options.ownership.actor.sourcePath) type = 'Pc'
    else if (owner.id === _self.options.content.stockId) type = 'Container'
    else {
      let child: ItemRecord | undefined
      for (const record of records.values()) {
        if (record.generatedOwner === owner.id) {
          child = record
          break
        }
      }
      if (!child) continue
      const member = _self.options.sourceMember(child.entity)
      check(member?.role === 'item' && member.ownerId === owner.id, 'candidate NPC lacks exact child lineage')
      type = 'Npc'
      _self.checkCopiedEntries(
        member.graph,
        owner.items,
        id => records.get(id)?.entity,
        id => saved.get(id)?.inventoryLocation ?? records.get(id)?.invLocation,
        id => saved.get(id)?.parent,
        id => snapshot.destroyed.some(row => row.id === id),
      )
    }
    validateOriginalInventoryLayout(
      snapshot,
      owner.id,
      type,
      owner.items.map(entry => {
        const record = records.get(entry.id),
          item = saved.get(entry.id)
        check(record && item && item.parent === owner.id, 'candidate item ownership is not reciprocal')
        return {
          id: entry.id,
          inventoryLocation: item.inventoryLocation ?? record.invLocation,
          footprint: () => _self.footprint(record.entity, publicationLayout),
        }
      }),
    )
  }
  check(
    snapshot.owners.some(row => row.id === _self.options.ownership.actor.sourcePath) &&
      snapshot.owners.some(row => row.id === _self.options.content.stockId),
    'candidate PC or source stock is missing',
  )
}

export function _m_checkCopiedEntries(_self: OriginalMerchantInventoryHost, 
  graph: StagedOriginalNpcCopy,
  entries: readonly InventoryEntry[],
  entity: (id: string) => ItemEntity | undefined,
  location: (id: string) => number | undefined,
  parent: (id: string) => string | null | undefined,
  destroyed: (id: string) => boolean,
): number {
  const construction = readOriginalNpcCopyGraphConstructionSource(graph)
  check(
    graph.children.length === construction.children.length &&
      graph.children.length <= 7 &&
      entries.length <= graph.children.length + 1,
    'copied NPC inventory exceeds its actual construction plus one Gold pile',
  )
  let held = 0
  for (const [slot, child] of graph.children.entries()) {
    const source = _self.copied.get(construction.children[slot]!.sourceId),
      item = entity(child.sourcePath)
    check(
      source &&
        graph.sourceCopies.get(source.sourceId) === child.sourcePath &&
        item === (child as unknown) &&
        (source.type === 'Ammo' ||
          (parent(child.sourcePath) === graph.npc.sourcePath && !destroyed(child.sourcePath))),
      'copied NPC selected source item or retained non-ammunition ownership changed',
    )
    check(item && _self.barterSource(item) === source, 'copied NPC source component fields differ')
    if (parent(child.sourcePath) === graph.npc.sourcePath && !destroyed(child.sourcePath)) {
      check(
        entries[held]?.id === child.sourcePath &&
          entries[held]?.slot === held &&
          location(child.sourcePath) === source.barter.inventoryLocation,
        'copied NPC dense retained source order or location changed',
      )
      held++
    }
  }
  check(
    entries.length === held || entries.length === held + 1,
    'copied NPC inventory contains an unreviewed extra item',
  )
  if (entries.length === held + 1) {
    const entry = entries[held]!,
      item = entity(entry.id)
    check(
      entry.slot === held &&
        item?.base.type === 'Gold' &&
        item.base.prototype === 9076 &&
        _self.options.gold()?.reviewGold(item) &&
        parent(entry.id) === graph.npc.sourcePath &&
        !destroyed(entry.id),
      'copied NPC tail is not one authoritative native Gold pile',
    )
    _self.footprint(item)
  }
  return held
}

export function _m_assertCopiedInventory(_self: OriginalMerchantInventoryHost, 
  graph: StagedOriginalNpcCopy,
  draft?: ScriptTransactionDraft,
): { readonly inventory: readonly InventoryEntry[]; readonly goldId: string | null } {
  const entity = graph.npc as unknown as AuthorityEntity,
    member = _self.options.sourceMember(entity)
  check(
    member?.graph === graph &&
      member.role === 'npc' &&
      member.active &&
      member.sourceId === _self.options.content.sourceNpcId,
    'NPC inventory query requires active exact source lineage',
  )
  const validate = (current?: ScriptTransactionDraft) => {
    const entries = _self.options.ownership.ownedEntries(entity.sourcePath, current)
    const held = _self.checkCopiedEntries(
      graph,
      entries,
      id => _self.options.ownership.itemView(id, current)?.entity,
      id => _self.options.ownership.itemView(id, current)?.invLocation,
      id => _self.options.ownership.itemView(id, current)?.parent,
      id => _self.options.ownership.isDestroyed(id, current),
    )
    const pile = _self.options.gold()?.recipientPile(entity.sourcePath, current)
    const tail = entries[held]?.id ?? null
    check(
      pile === undefined ? tail === null && entity.critter!.goldId === null : (pile?.id ?? null) === tail,
      'copied NPC Gold cache and immediate inventory differ',
    )
    return { inventory: entries.map(entry => ({ ...entry })), goldId: pile?.id ?? null }
  }
  const physical = validate()
  if (draft) validate(draft)
  return physical
}

export function _m_reviewAdditionalRecipient(_self: OriginalMerchantInventoryHost, entity: AuthorityEntity, universe?: GoldOwnershipUniverse): void {
  if (entity.sourcePath === _self.options.content.stockId) {
    check(_self.reviewStockContainer(entity, universe), 'stock Gold recipient lacks source proof')
    return
  }
  const member = _self.options.sourceMember(entity, universe)
  check(
    member?.active &&
      member.role === 'npc' &&
      member.sourceId === _self.options.content.sourceNpcId &&
      member.graph.npc === (entity as unknown) &&
      member.ownerId === entity.sourcePath &&
      (_self.options.generator.copySource.npc.raw.Critter as { goldId: unknown }).goldId === null,
    'additional Gold recipient is outside active reviewed source lineage',
  )
  const owner = (universe?.owners ?? _self.options.ownership.owners).get(entity.sourcePath)
  check(
    owner?.entity === entity && owner.component === entity.critter,
    'additional Gold recipient has no exact candidate owner',
  )
}

export function _m_nativeItemInsertionHost(_self: OriginalMerchantInventoryHost, 
  itemId: string,
  recipientId: string,
  draft: ScriptTransactionDraft,
): OriginalInventoryInsertHost {
  if (recipientId === _self.pc.id) recipientId = _self.pc.sourcePath
  check(
    recipientId === _self.options.content.stockId || recipientId === _self.pc.sourcePath,
    'native item insertion holder is outside the captured stock Container or current PC',
  )
  if (_self.options.ownership.itemView(itemId, draft)?.entity.base.type === 'Key')
    check(recipientId === _self.pc.sourcePath, 'fixed Key insertion requires the controlled PC')
  return _self.insertionCapabilities(itemId, recipientId, draft, false)
}

export function _m_insertionCapabilities(_self: OriginalMerchantInventoryHost, 
  itemId: string,
  recipientId: string,
  draft: ScriptTransactionDraft,
  goldItem: boolean,
): OriginalInventoryInsertHost {
  const ownership = _self.options.ownership,
    actorId = ownership.actor.sourcePath
  const holder = ownership.owners.get(recipientId)?.entity
  const stock = recipientId === _self.options.content.stockId
  check(
    holder && (stock || recipientId === actorId || (goldItem && holder.base.type === 'Npc')),
    'insertion holder is outside the reviewed source profile',
  )
  if (stock) check(_self.reviewStockContainer(holder), 'stock insertion holder lacks source proof')
  else if (recipientId === actorId) {
    _self.inventoryOwner(actorId, draft)
    _self.pinInventory(draft, () => {
      _self.inventoryOwner(actorId, draft)
    })
  } else if (recipientId !== actorId) _self.reviewAdditionalRecipient(holder)
  const incoming = ownership.itemView(itemId, draft)
  check(
    incoming &&
      !incoming.destroyed &&
      (goldItem
        ? incoming.entity.base.type === 'Gold' &&
          incoming.entity.base.prototype === 9076 &&
          _self.options.gold()?.reviewGold(incoming.entity)
        : _self.reviewNativeItem(incoming.entity)),
    'incoming item is not a reviewed native source allocation',
  )
  const dagger = !goldItem && _self.options.fixedDaggerSource?.(incoming.entity),
    source = goldItem || dagger ? null : _self.commonSource(incoming.entity),
    clothing = !goldItem && incoming.entity === _self.starterClothing ? _self.startupTemplate(incoming.entity) : null
  check(
    goldItem || source || clothing || (dagger && recipientId === actorId),
    'incoming item has no reviewed source for this recipient',
  )
  check(!clothing || !stock, 'starting clothing sale/stock insertion requires its separate merchant policy')
  const itemType = goldItem ? ('Gold' as const) : dagger ? dagger.type : (source?.type ?? ('Armor' as const))
  if (itemType === 'Key') {
    check(
      recipientId === actorId && !stock && source?.type === 'Key',
      'fixed Key insertion requires the controlled PC',
    )
    _self.pinFixedKey(draft, incoming.entity, source as OriginalKeyLifecycleItem)
    // A failed 00466510 check is an ordinary veto and may leave the Key with
    // its original holder. The mandatory post-Insert21 finalizer, rather than
    // this pre-insertion read, pins a successful final held-PC outcome.
  }
  const entries = () => {
    if (stock) check(_self.reviewStockContainer(holder), 'stock insertion holder lacks current source proof')
    else if (recipientId === actorId) _self.inventoryOwner(actorId, draft)
    return ownership.ownedEntries(recipientId, draft)
  }
  const view = (id: string) => ownership.itemView(id, draft) ?? fail('candidate inventory item is missing')
  const noKeyRing = () => {
    check(itemType === 'Key' && recipientId === actorId, 'KeyRing query requires a fixed Key and controlled PC')
    return _self.assertNoCandidateKeyRing(draft)
  }
  if (itemType === 'Key') {
    noKeyRing()
    _self.pinInventory(draft, () => {
      noKeyRing()
    })
  }
  return {
    itemId,
    itemType,
    holderType: stock ? ('Container' as const) : recipientId === actorId ? ('Pc' as const) : ('Npc' as const),
    keyRingPresent: () => noKeyRing(),
    readCurrentWeight: () => {
      check(!stock, 'native Container insertion does not read carry weight')
      const value = entries().reduce((sum, row) => sum + _self.weight(view(row.id).entity, undefined, draft), 0)
      check(
        Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
        'current inventory weight overflows native int32',
      )
      return value
    },
    readIncomingWeight: () => {
      check(!stock, 'native Container insertion does not read incoming weight')
      return goldItem ? 0 : _self.weight(incoming.entity, undefined, draft)
    },
    readCarryCapacity: () => {
      check(!stock, 'native Container insertion does not read carry capacity')
      const value = recipientId === actorId ? _self.options.pcCarryCapacity() : _self.options.npcCarryCapacity(holder)
      check(
        Number.isInteger(value) && value !== null && value >= 1 && value <= 0x7fffffff,
        'effective source carry capacity is unavailable',
      )
      return value
    },
    readMagicTechComplexity: () => {
      check(!stock, 'native Container insertion does not read aptitude')
      if (dagger) {
        check(_self.options.fixedDaggerSource?.(incoming.entity) === dagger, 'fixed dagger inventory source changed')
        return dagger.magicTechComplexity
      }
      const current = _self.commonSource(incoming.entity),
        value =
          current?.fields.ITEM_MAGIC_TECH_COMPLEXITY ??
          _self.startupTemplate(incoming.entity).fields.ITEM_MAGIC_TECH_COMPLEXITY
      check(
        typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
        'source item complexity is unavailable',
      )
      return value
    },
    readBackgroundId: () => {
      check(recipientId === actorId, 'native NPC background needs its own reviewed source service')
      const current = () => {
        _self.inventoryOwner(actorId, draft)
        const pc = _self.pc.pc,
          background = pc && typeof pc === 'object' ? Reflect.get(pc, 'background') : undefined
        check(
          background === _self.options.startup.content.backgroundId && background === 0,
          'current PC background differs from reviewed startup source',
        )
        return background
      }
      const background = current()
      _self.pinInventory(draft, () => {
        current()
      })
      return background
    },
    findMatchingStack: () => {
      if (goldItem)
        return (
          entries().find(
            entry =>
              entry.id !== itemId &&
              view(entry.id).entity.base.type === 'Gold' &&
              view(entry.id).entity.base.prototype === 9076,
          )?.id ?? null
        )
      check(itemType === 'Ammo', 'ordinary source items do not use stack matching')
      const current = entries(),
        seen = new Set<string>()
      for (const [index, entry] of current.entries()) {
        check(
          typeof entry.id === 'string' && !seen.has(entry.id) && entry.slot === index,
          'Ammo room query requires the complete unique dense current list',
        )
        seen.add(entry.id)
      }
      for (const entry of current) {
        if (entry.id === itemId) continue
        const target = view(entry.id)
        check(
          !target.destroyed &&
            target.parent === recipientId &&
            target.projectedInventory &&
            target.entity.sourcePath === entry.id,
          'Ammo room query current ownership changed',
        )
        if (target.entity.base.prototype !== incoming.entity.base.prototype) continue
        // The native lookup stops at the first exact prototype, including an
        // unsupported row. It must not fall through to a later valid pile.
        check(
          target.entity.base.type === 'Ammo' && _self.reviewNativeItem(target.entity),
          'selected Ammo stack lacks its genuine Source/owner role',
        )
        const owner = _self.options.ammoOwner?.() ?? null
        check(owner, 'selected Ammo stack requires the defining owner')
        readAuthorityAmmoOwnerIdentity(owner, ownership)
        const projection = readAuthorityAmmoItemProjection(owner, target.entity, draft),
          targetSource = _self.commonSource(target.entity)
        check(
          projection &&
            targetSource?.type === 'Ammo' &&
            targetSource.prototypeId === source!.prototypeId &&
            projection.type === incoming.entity.ammo?.type,
          'selected Ammo room stack differs from current Source/owner subtype',
        )
        const after = view(entry.id),
          now = view(itemId)
        check(
          after.entity === target.entity &&
            !after.destroyed &&
            after.parent === recipientId &&
            after.projectedInventory &&
            now.entity === incoming.entity &&
            !now.destroyed &&
            now.entity.base.prototype === target.entity.base.prototype,
          'Ammo room stack or incoming allocation changed during Source read',
        )
        return entry.id
      }
      return null
    },
    readEntries: () =>
      entries().map(entry => ({
        id: entry.id,
        inventoryLocation: view(entry.id).invLocation,
        footprint: () => _self.footprint(view(entry.id).entity),
      })),
    readIncomingFootprint: () => _self.footprint(incoming.entity),
  }
}
