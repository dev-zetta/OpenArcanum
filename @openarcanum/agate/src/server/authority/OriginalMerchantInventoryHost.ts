// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { buildOriginalInventoryOccupancy, originalInventoryItemWeight, type OriginalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import type AuthorityGold from './AuthorityGold'
import type { OriginalGoldGridHost } from './AuthorityGold'
import type { OriginalNpcSourceMember } from './AuthorityNpcBirths'
import type InventoryOwnership from './InventoryOwnership'
import type { GoldOwnershipUniverse, ItemRecord, OwnershipSnapshot } from './InventoryOwnership'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from './OriginalGenerators'
import { assertOriginalMerchantInventoryContent, type OriginalMerchantInventoryContent, type OriginalMerchantInventoryItem } from './OriginalMerchantInventoryContent'
import type { StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import { originalStartingInventoryEcsItemMatches } from './OriginalStartingInventoryEcs'
import type { OriginalStartupContent } from './OriginalStartup'
import type { AuthorityEntity, InventoryEntry, ItemEntity } from './AuthorityTypes'

export interface OriginalMerchantInventoryHostOptions {
  readonly content: OriginalMerchantInventoryContent
  readonly generator: OriginalGeneratorsContent
  readonly startup: OriginalStartupContent
  readonly ownership: InventoryOwnership
  gold(): AuthorityGold | null
  sourceMember(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalNpcSourceMember | null
  pcCarryCapacity(): number | null
  npcCarryCapacity(entity: AuthorityEntity): number
  stageNpcCheckWield(id: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}
interface FixedItem {
  readonly source: OriginalMerchantInventoryItem
  readonly entity: ItemEntity
  readonly runtimeId: string
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly prototype: unknown
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant inventory host: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_MERCHANT_INVENTORY' })
}
function check(value: unknown, detail: string): asserts value { if (!value) fail(detail) }
const same = (a: unknown, b: unknown): boolean => isDeepStrictEqual(a, b)

/** Runtime permissions follow immutable source definitions and exact retained
 * allocations. Merely sharing a prototype or a generated-looking ID grants
 * no item metadata, mutable grid, identification or Gold recipient capability. */
export default class OriginalMerchantInventoryHost {
  private readonly fixed = new Map<string, FixedItem>()
  private readonly copied: ReadonlyMap<string, OriginalMerchantInventoryItem>
  private readonly starterGold: ItemEntity
  private readonly starterClothing: ItemEntity
  readonly originalGrid: OriginalGoldGridHost
  constructor(private readonly options: OriginalMerchantInventoryHostOptions) {
    const { content, generator, ownership } = options
    assertOriginalMerchantInventoryContent(content)
    check(content.generatorIdentity === generator.identity && content.sourceNpcId === generator.copySource.npc.sourceId &&
      (generator.copySource.npc.raw.Critter as { goldId: unknown }).goldId === null, 'merchant generator or original null cache differs')
    this.copied = new Map(content.copiedItems.map(source => [source.sourceId, source]))
    check(this.copied.size === 7 && generator.copySource.children.every(row => this.copied.has(row.sourceId)), 'copied source closure differs')
    for (const source of content.fixedItems) {
      const entity = ownership.items.get(source.sourceId)?.entity
      check(entity && matchesOriginalGeneratorDocument(entity, source.raw) && entity.map.entityManager.entities.get(entity.id) === entity,
        'fixed stock item is not the captured registered source instance')
      this.fixed.set(source.sourceId, { source, entity, runtimeId: entity.id, base: entity.base, item: entity.item, prototype: Reflect.get(entity, 'prototype') })
    }
    check(this.fixed.size === 28, 'complete stock item partition is required')
    const carried = [...ownership.items.values()].filter(row => row.initialOwner === ownership.actor.sourcePath)
    const gold = carried.filter(row => row.type === 'Gold'), clothing = carried.filter(row => row.type === 'Armor')
    check(gold.length === 1 && gold[0]!.entity.gold?.quantity === options.startup.content.goldQuantity && clothing.length === 1,
      'exact original starting inventory is required')
    this.starterGold = gold[0]!.entity; this.starterClothing = clothing[0]!.entity
    this.originalGrid = {
      validateOwnership: (snapshot, records) => this.validateOwnership(snapshot, records),
      insertionHost: (itemId, recipientId, draft) => this.insertionHost(itemId, recipientId, draft),
      stageNpcCheckWield: (id, draft, invocation) => options.stageNpcCheckWield(id, draft, invocation),
    }
  }

  private source(entity: ItemEntity): OriginalMerchantInventoryItem | null {
    const fixed = this.fixed.get(entity.sourcePath)
    let source: OriginalMerchantInventoryItem, ownerId: string
    if (fixed) {
      check(entity === fixed.entity && entity.id === fixed.runtimeId && entity.base === fixed.base && entity.item === fixed.item &&
        Reflect.get(entity, 'prototype') === fixed.prototype && entity.map.entityManager.entities.get(entity.id) === entity,
        'fixed stock allocation or registration changed')
      source = fixed.source; ownerId = source.ownerId
    } else {
      const member = this.options.sourceMember(entity)
      if (!member) return null
      check(member.role === 'item' && member.graph.sourceCopies.get(member.sourceId) === entity.sourcePath, 'copied child lineage differs')
      const found = this.copied.get(member.sourceId)
      check(found && member.graph.children[found.listSlot] === entity as unknown && member.graph.npc.sourcePath === member.ownerId,
        'copied item is outside the captured source closure')
      source = found; ownerId = member.ownerId
    }
    check(same(this.options.ownership.itemFlagsForIdentity(entity), source.sourceFlags), 'item identification source differs')
    const expected = structuredClone(source.raw), item = expected.Item as { parent: string | null; invLocation: number; flags: string[] },
      base = expected.Base as { flags: string[]; location: [number, number]; offset: [number, number] }
    if (!fixed) base.flags = [...new Set([...base.flags, 'Dynamic'])]
    item.parent = ownerId
    item.flags = [...entity.item.flags]
    if (source.type === 'Gold') {
      const gold = this.options.gold()
      if (gold) {
        check(gold.reviewGold(entity), 'fixed stock Gold is outside the native currency ledger')
        ;(expected.Gold as { quantity: number }).quantity = entity.gold!.quantity
        if (this.options.ownership.isDestroyed(entity.sourcePath)) {
          item.parent = null; item.invLocation = -1
          base.flags = [...base.flags.filter(flag => flag !== 'Inventory'), 'Destroyed']
          base.location = [entity.base.location.x, entity.base.location.y]
          base.offset = entity.base.offset ? [entity.base.offset.x, entity.base.offset.y] : [0, 0]
        } else item.invLocation = entity.item.invLocation
      }
    } else {
      check(this.options.ownership.itemInventoryLocationForIdentity(entity) === source.barter.inventoryLocation, 'item grid source differs')
      item.invLocation = entity.item.invLocation
    }
    check(matchesOriginalGeneratorDocument(entity, expected), 'item component fields differ from reviewed source and ledger projections')
    return source
  }

  private startupTemplate(entity: ItemEntity) {
    const templates = this.options.startup.templates
    const template = entity.base.prototype === 9076 ? templates.gold : entity.base.prototype === 8069 ? templates.clothing : entity.base.prototype === 8130 ? templates.fallbackClothing : null
    check(template && originalStartingInventoryEcsItemMatches(entity, template, this.options.ownership.itemFlagsForIdentity(entity)), 'item lacks a reviewed source footprint')
    if (entity.base.type === 'Gold') {
      const gold = this.options.gold()
      check(gold ? gold.reviewGold(entity) : entity === this.starterGold && this.options.ownership.items.get(entity.sourcePath)?.entity === entity,
        'Gold allocation is outside the currency ledger')
    } else check(entity === this.starterClothing && this.options.ownership.items.get(entity.sourcePath)?.entity === entity && entity.item.parent === this.options.ownership.actor.sourcePath,
      'starting clothing is outside the fixed actor inventory')
    return template
  }
  identificationSource(entity: ItemEntity): readonly string[] | null {
    const source = this.source(entity)
    if (source) return source.sourceFlags
    if (entity.base.type !== 'Gold' || entity !== this.starterGold && !this.options.gold()?.reviewGold(entity)) return null
    this.startupTemplate(entity); return (this.options.startup.templates.gold.raw.Item as { flags: readonly string[] }).flags
  }
  itemGridSource(entity: ItemEntity): number | null {
    if (entity.base.type === 'Gold') return null
    return this.source(entity)?.barter.inventoryLocation ?? null
  }
  footprint(entity: ItemEntity): OriginalInventoryFootprint { return this.source(entity)?.footprint ?? this.startupTemplate(entity).footprint }
  weight(entity: ItemEntity): number {
    const source = this.source(entity)
    if (entity.base.type === 'Gold') { this.footprint(entity); return 0 }
    const template = source ? null : this.startupTemplate(entity)
    const baseWeight = source?.weight.base ?? template!.fields.ITEM_WEIGHT
    const adjustment = source?.weight.magicAdjustment ?? template!.fields.ITEM_MAGIC_WEIGHT_ADJ
    // 00461590 scales the adjustment, not the base. Its result is exactly zero
    // for these source items, including nonneutral complexity. Nonzero values
    // require the actor's full native aptitude service and are not guessed.
    check(adjustment === 0 && Number.isInteger(baseWeight), 'nonzero magic weight adjustment needs native aptitude')
    return originalInventoryItemWeight({ type: source?.type ?? 'Armor', baseWeight: baseWeight as number,
      effectiveMagicWeightAdjustment: 0, ammoQuantity: entity.base.type === 'Ammo' ? entity.ammo?.quantity ?? fail('missing source Ammo quantity') : null })
  }

  validateOwnership(snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>): void {
    const saved = new Map(snapshot.items.map(row => [row.id, row]))
    for (const owner of snapshot.owners) {
      let type: 'Pc' | 'Npc' | 'Container'
      if (owner.id === this.options.ownership.actor.sourcePath) type = 'Pc'
      else if (owner.id === this.options.content.stockId) type = 'Container'
      else {
        const child = [...records.values()].find(row => row.generatedOwner === owner.id)
        if (!child) continue
        const member = this.options.sourceMember(child.entity)
        check(member?.role === 'item' && member.ownerId === owner.id, 'candidate NPC lacks exact child lineage')
        type = 'Npc'
        this.checkCopiedEntries(member.graph, owner.items, id => records.get(id)?.entity, id => saved.get(id)?.inventoryLocation ?? records.get(id)?.invLocation, id => saved.get(id)?.parent,
          id => snapshot.destroyed.some(row => row.id === id))
      }
      buildOriginalInventoryOccupancy(type, owner.items.map(entry => {
        const record = records.get(entry.id), item = saved.get(entry.id)
        check(record && item && item.parent === owner.id, 'candidate item ownership is not reciprocal')
        return { id: entry.id, inventoryLocation: item.inventoryLocation ?? record.invLocation, footprint: () => this.footprint(record.entity) }
      }))
    }
    check(snapshot.owners.some(row => row.id === this.options.ownership.actor.sourcePath) &&
      snapshot.owners.some(row => row.id === this.options.content.stockId), 'candidate PC or source stock is missing')
  }

  private checkCopiedEntries(graph: StagedOriginalNpcCopy, entries: readonly InventoryEntry[], entity: (id: string) => ItemEntity | undefined,
    location: (id: string) => number | undefined, parent: (id: string) => string | null | undefined, destroyed: (id: string) => boolean): void {
    check(graph.children.length === 7 && entries.length >= 7 && entries.length <= 8, 'copied NPC inventory exceeds the reviewed source plus one Gold pile')
    for (const [slot, child] of graph.children.entries()) {
      const source = this.copied.get(this.options.generator.copySource.children[slot]!.sourceId), item = entity(child.sourcePath)
      check(source && graph.sourceCopies.get(source.sourceId) === child.sourcePath && item === child as unknown &&
        entries[slot]?.id === child.sourcePath && entries[slot]?.slot === slot && parent(child.sourcePath) === graph.npc.sourcePath &&
        location(child.sourcePath) === source.barter.inventoryLocation && !destroyed(child.sourcePath),
        'copied NPC selected source item, order or location changed')
      check(item && this.source(item) === source, 'copied NPC source component fields differ')
    }
    if (entries.length === 8) {
      const entry = entries[7]!, item = entity(entry.id)
      check(entry.slot === 7 && item?.base.type === 'Gold' && item.base.prototype === 9076 &&
        this.options.gold()?.reviewGold(item) && parent(entry.id) === graph.npc.sourcePath && !destroyed(entry.id),
        'copied NPC tail is not one authoritative native Gold pile')
      this.footprint(item)
    }
  }

  /** AI compares the live physical document with this validated projection;
   * same-draft candidate inventory is checked separately, never substituted for
   * physical state before authoritative participants apply their writes. */
  assertCopiedInventory(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): { readonly inventory: readonly InventoryEntry[]; readonly goldId: string | null } {
    const entity = graph.npc as unknown as AuthorityEntity, member = this.options.sourceMember(entity)
    check(member?.graph === graph && member.role === 'npc' && member.active && member.sourceId === this.options.content.sourceNpcId,
      'NPC inventory query requires active exact source lineage')
    const validate = (current?: ScriptTransactionDraft) => {
      const entries = this.options.ownership.ownedEntries(entity.sourcePath, current)
      this.checkCopiedEntries(graph, entries, id => this.options.ownership.itemView(id, current)?.entity, id => this.options.ownership.itemView(id, current)?.invLocation,
        id => this.options.ownership.itemView(id, current)?.parent, id => this.options.ownership.isDestroyed(id, current))
      const pile = this.options.gold()?.recipientPile(entity.sourcePath, current)
      const tail = entries[7]?.id ?? null
      check(pile === undefined ? tail === null && entity.critter!.goldId === null : (pile?.id ?? null) === tail,
        'copied NPC Gold cache and immediate inventory differ')
      return { inventory: entries.map(entry => ({ ...entry })), goldId: pile?.id ?? null }
    }
    const physical = validate()
    if (draft) validate(draft)
    return physical
  }

  reviewAdditionalRecipient(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): void {
    const member = this.options.sourceMember(entity, universe)
    check(member?.active && member.role === 'npc' && member.sourceId === this.options.content.sourceNpcId && member.graph.npc === entity as unknown &&
      member.ownerId === entity.sourcePath && (this.options.generator.copySource.npc.raw.Critter as { goldId: unknown }).goldId === null,
      'additional Gold recipient is outside active reviewed source lineage')
    const owner = (universe?.owners ?? this.options.ownership.owners).get(entity.sourcePath)
    check(owner?.entity === entity && owner.component === entity.critter, 'additional Gold recipient has no exact candidate owner')
  }

  private insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft) {
    const ownership = this.options.ownership, actorId = ownership.actor.sourcePath
    const holder = ownership.owners.get(recipientId)?.entity
    check(holder && (recipientId === actorId || holder.base.type === 'Npc'), 'Gold insertion holder is outside the reviewed critter profile')
    if (recipientId !== actorId) this.reviewAdditionalRecipient(holder)
    const incoming = ownership.itemView(itemId, draft)
    check(incoming && !incoming.destroyed && incoming.entity.base.type === 'Gold' && incoming.entity.base.prototype === 9076 &&
      this.options.gold()?.reviewGold(incoming.entity), 'incoming item is not a reviewed native Gold allocation')
    const entries = () => ownership.ownedEntries(recipientId, draft)
    const view = (id: string) => ownership.itemView(id, draft) ?? fail('candidate inventory item is missing')
    return { itemId, itemType: 'Gold' as const, holderType: recipientId === actorId ? 'Pc' as const : 'Npc' as const,
      keyRingPresent: () => fail('Gold does not use key-ring insertion'),
      readCurrentWeight: () => {
        const value = entries().reduce((sum, row) => sum + this.weight(view(row.id).entity), 0)
        check(Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff, 'current inventory weight overflows native int32')
        return value
      },
      readIncomingWeight: () => 0,
      readCarryCapacity: () => {
        const value = recipientId === actorId ? this.options.pcCarryCapacity() : this.options.npcCarryCapacity(holder)
        check(Number.isInteger(value) && value !== null && value >= 1 && value <= 0x7fffffff, 'effective source carry capacity is unavailable')
        return value
      },
      readMagicTechComplexity: () => 0,
      readBackgroundId: () => fail('ordinary Gold does not read Technophobia'),
      findMatchingStack: () => entries().find(entry => entry.id !== itemId && view(entry.id).entity.base.type === 'Gold' && view(entry.id).entity.base.prototype === 9076)?.id ?? null,
      readEntries: () => entries().map(entry => ({ id: entry.id, inventoryLocation: view(entry.id).invLocation, footprint: () => this.footprint(view(entry.id).entity) })),
      readIncomingFootprint: () => this.footprint(incoming.entity),
    }
  }
}
