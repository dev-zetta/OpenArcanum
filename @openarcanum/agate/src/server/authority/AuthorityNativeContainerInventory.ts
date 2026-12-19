// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  buildOriginalInventoryOccupancy,
  validateOriginalInventoryLayout,
  findOriginalInventoryLocation,
  type OriginalInventoryGridEntry,
  type OriginalInventoryInsertHost,
} from '../trade/OriginalInventoryGrid'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from './AuthorityContainerBirths'
import type { OriginalGoldGridHost } from './AuthorityGold'
import InventoryOwnership, { type ItemRecord, type OwnerRecord, type OwnershipSnapshot } from './InventoryOwnership'
import OriginalMerchantInventoryHost, { type NativeInventoryItemSource } from './OriginalMerchantInventoryHost'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'

const sourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
const itemSource = OriginalMerchantInventoryHost.prototype.nativeInventorySource
const ordinaryInsertion = OriginalMerchantInventoryHost.prototype.nativeItemInsertionHost
const containerSource = AuthorityContainerBirths.prototype.sourceMember
const reviewContainer = AuthorityContainerBirths.prototype.reviewContainer
const ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord
const ownerView = InventoryOwnership.prototype.inventoryOwnerView
const ownerState = InventoryOwnership.prototype.nativeContainerState
const itemView = InventoryOwnership.prototype.itemView
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Native Container inventory: ${detail}`), {
      code: 'UNSUPPORTED_NATIVE_CONTAINER_INVENTORY',
    })
}
interface Options {
  readonly ownership: InventoryOwnership
  readonly containers: AuthorityContainerBirths
  readonly merchant: OriginalMerchantInventoryHost
}
interface Selected {
  readonly id: string
  readonly record: OwnerRecord
  readonly entity: AuthorityEntity
}

/** Adapter for genuine basic3023 allocations only. The existing PC, captured
 * stock and copied-NPC grid host remains the delegate for all other recipients.
 * No serialized owner row or Container type grants native source membership. */
export default class AuthorityNativeContainerInventory {
  readonly #options: Options
  constructor(options: Options) {
    check(
      options &&
        options.ownership instanceof InventoryOwnership &&
        options.merchant instanceof OriginalMerchantInventoryHost,
      'genuine ownership and source inventory host required',
    )
    this.#options = Object.freeze({ ...options })
    this.#live()
  }
  #live(): Options {
    const options = this.#options
    sourceWorld.call(options.merchant, options.ownership)
    assertAuthorityContainerBirths(options.containers, options.ownership)
    return options
  }
  assertWorld(ownership: InventoryOwnership, containers: AuthorityContainerBirths): void {
    const options = this.#live()
    check(
      options.ownership === ownership && options.containers === containers,
      'adapter belongs to another ownership/Container world',
    )
  }
  #source(entity: ItemEntity): NativeInventoryItemSource {
    const { merchant } = this.#live(),
      source = itemSource.call(merchant, entity)
    check(
      source && source.type === entity.base.type && source.prototypeId === entity.base.prototype,
      'item has no genuine inventory ART/source fields',
    )
    return source
  }
  #select(id: string, draft: ScriptTransactionDraft): Selected | null {
    const { ownership, containers } = this.#live(),
      record = ownerRecord.call(ownership, id, draft)
    if (!record || record.entity.base.type !== 'Container' || record.entity.base.prototype !== 3043) return null
    const entity = record.entity,
      state = ownerState.call(ownership, id, draft),
      member = containerSource.call(containers, entity),
      view = ownerView.call(ownership, id, draft)
    check(
      record.component === entity.container &&
        entity.sourcePath === id &&
        state &&
        !state.destroyed &&
        member &&
        member.declaration.id === id &&
        member.declaration.prototypeId === 3043 &&
        member.template.prototypeId === 3043 &&
        reviewContainer.call(containers, entity) &&
        view.entity === entity &&
        view.inventoryIndex === view.entries.length,
      'born Container owner/source/lifecycle changed',
    )
    member.assertCurrent()
    return { id, record, entity }
  }
  #current(selected: Selected, draft: ScriptTransactionDraft): void {
    const now = this.#select(selected.id, draft)
    check(
      now && now.record === selected.record && now.entity === selected.entity,
      'Container owner allocation was superseded',
    )
  }
  #entries(selected: Selected, draft: ScriptTransactionDraft): readonly OriginalInventoryGridEntry[] {
    const { ownership } = this.#live()
    this.#current(selected, draft)
    const view = ownerView.call(ownership, selected.id, draft),
      ids = new Set<string>()
    const result = view.entries.map((entry, slot) => {
      const item = itemView.call(ownership, entry.id, draft)
      check(
        entry.slot === slot &&
          !ids.has(entry.id) &&
          item &&
          !item.destroyed &&
          item.projectedInventory &&
          item.parent === selected.id &&
          item.entity.sourcePath === entry.id,
        'Container inventory is not a dense reciprocal native list',
      )
      ids.add(entry.id)
      this.#source(item.entity)
      return Object.freeze({
        id: entry.id,
        inventoryLocation: item.invLocation,
        footprint: () => {
          this.#current(selected, draft)
          const current = itemView.call(ownership, entry.id, draft)
          check(
            current &&
              !current.destroyed &&
              current.projectedInventory &&
              current.parent === selected.id &&
              current.entity === item.entity &&
              current.invLocation === item.invLocation,
            'Container entry changed while reading inventory ART',
          )
          return this.#source(current.entity).footprint
        },
      })
    })
    this.#current(selected, draft)
    return Object.freeze(result)
  }
  #insertion(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost | null {
    const { ownership } = this.#live(),
      selected = this.#select(recipientId, draft)
    if (!selected) return null
    const incoming = itemView.call(ownership, itemId, draft)
    check(
      incoming && !incoming.destroyed && incoming.entity.sourcePath === itemId,
      'incoming item is missing or destroyed',
    )
    const source = this.#source(incoming.entity),
      currentIncoming = () => {
        this.#current(selected, draft)
        const current = itemView.call(ownership, itemId, draft)
        check(current && !current.destroyed && current.entity === incoming.entity, 'incoming allocation was superseded')
        return this.#source(current.entity)
      }
    const unavailable = (name: string): never => {
      throw Object.assign(new Error(`Native Container inventory does not read ${name}`), {
        code: 'UNSUPPORTED_NATIVE_CONTAINER_INVENTORY',
      })
    }
    return Object.freeze({
      itemId,
      itemType: source.type,
      holderType: 'Container' as const,
      keyRingPresent: () => unavailable('a critter KeyRing'),
      readCurrentWeight: () => unavailable('carry weight'),
      readIncomingWeight: () => unavailable('incoming carry weight'),
      readCarryCapacity: () => unavailable('carry capacity'),
      readBackgroundId: () => unavailable('a critter background'),
      readMagicTechComplexity: () => currentIncoming().magicTechComplexity,
      findMatchingStack: () => {
        check(currentIncoming().type === 'Gold', 'only reviewed Gold9076 stack matching is admitted')
        for (const entry of this.#entries(selected, draft)) {
          if (entry.id === itemId) continue
          const current = itemView.call(ownership, entry.id, draft)
          check(
            current && !current.destroyed && current.parent === selected.id && current.projectedInventory,
            'matching Gold list changed',
          )
          if (current.entity.base.type === 'Gold' && this.#source(current.entity).prototypeId === 9076) return entry.id
        }
        return null
      },
      readEntries: () => this.#entries(selected, draft),
      readIncomingFootprint: () => currentIncoming().footprint,
    })
  }
  nativeItemInsertionHost(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    const options = this.#live()
    return (
      this.#insertion(itemId, recipientId, draft) ??
      ordinaryInsertion.call(options.merchant, itemId, recipientId, draft)
    )
  }
  /** 004664C0 placement, independent of 00466510's matching-stack shortcut. */
  freeSlot(itemId: string, recipientId: string, draft: ScriptTransactionDraft): number {
    const host = this.nativeItemInsertionHost(itemId, recipientId, draft)
    return findOriginalInventoryLocation(
      buildOriginalInventoryOccupancy(host.holderType, host.readEntries()),
      host.readIncomingFootprint(),
    )
  }
  originalGrid(base: OriginalGoldGridHost): OriginalGoldGridHost {
    this.#live()
    check(
      base &&
        typeof base.insertionHost === 'function' &&
        typeof base.validateOwnership === 'function' &&
        typeof base.stageNpcCheckWield === 'function',
      'complete base Gold grid required',
    )
    const insertion = base.insertionHost.bind(base),
      validate = base.validateOwnership.bind(base),
      wield = base.stageNpcCheckWield.bind(base)
    return Object.freeze({
      insertionHost: (itemId: string, recipientId: string, draft: ScriptTransactionDraft) =>
        this.#insertion(itemId, recipientId, draft) ?? insertion(itemId, recipientId, draft),
      validateOwnership: (
        snapshot: Readonly<OwnershipSnapshot>,
        records: ReadonlyMap<string, ItemRecord>,
        owners?: ReadonlyMap<string, OwnerRecord>,
      ) => {
        this.#live()
        validate(snapshot, records, owners)
        this.#validate(snapshot, records, owners)
      },
      stageNpcCheckWield: (id: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>) =>
        wield(id, draft, invocation),
    })
  }
  #validate(
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners?: ReadonlyMap<string, OwnerRecord>,
  ): void {
    const { containers } = this.#live(),
      native = snapshot.nativeOwners ?? [],
      all = new Set<string>()
    if (!native.length) {
      check(
        !snapshot.owners.some(row => owners?.get(row.id)?.entity.base.prototype === 3043),
        'Container owner omitted native lifecycle state',
      )
      return
    }
    check(owners && snapshot.owners.length === owners.size, 'complete exact candidate owner records required')
    const savedItems = new Map(snapshot.items.map(row => [row.id, row])),
      destroyed = new Set(snapshot.destroyed.map(row => row.id)),
      ownerRows = new Map(snapshot.owners.map(row => [row.id, row]))
    check(
      savedItems.size === snapshot.items.length && ownerRows.size === snapshot.owners.length,
      'duplicate saved item or owner',
    )
    for (const state of native) {
      check(
        !all.has(state.id) && typeof state.destroyed === 'boolean',
        'duplicate or invalid native Container lifecycle',
      )
      all.add(state.id)
      const record = owners.get(state.id),
        row = ownerRows.get(state.id),
        entity = record?.entity
      check(
        record &&
          row &&
          entity &&
          entity.sourcePath === state.id &&
          entity.base.type === 'Container' &&
          entity.base.prototype === 3043 &&
          record.component === entity.container &&
          reviewContainer.call(containers, entity),
        'candidate owner is outside genuine Container source allocation',
      )
      const member = containerSource.call(containers, entity)
      check(
        member && member.declaration.id === state.id && member.template.prototypeId === 3043,
        'candidate Container source declaration differs',
      )
      member.assertCurrent()
      check(
        row.inventoryIndex === row.items.length &&
          row.items.every((entry, slot) => entry.slot === slot) &&
          (!state.destroyed || row.items.length === 0),
        'candidate Container inventory count or lifecycle differs',
      )
      const seen = new Set<string>()
      validateOriginalInventoryLayout(
        snapshot,
        row.id,
        'Container',
        row.items.map(entry => {
          const item = savedItems.get(entry.id),
            itemRecord = records.get(entry.id)
          check(
            !seen.has(entry.id) &&
              item &&
              itemRecord &&
              !destroyed.has(entry.id) &&
              item.parent === state.id &&
              itemRecord.entity.sourcePath === entry.id,
            'candidate Container ownership is not reciprocal',
          )
          seen.add(entry.id)
          this.#source(itemRecord.entity)
          return {
            id: entry.id,
            inventoryLocation: item.inventoryLocation ?? itemRecord.invLocation,
            footprint: () => this.#source(itemRecord.entity).footprint,
          }
        }),
      )
      for (const item of snapshot.items)
        if (item.parent === state.id) check(seen.has(item.id), 'candidate Container parent omitted its ordered entry')
    }
    for (const row of snapshot.owners)
      if (owners.get(row.id)?.entity.base.prototype === 3043)
        check(all.has(row.id), 'candidate Container omitted native lifecycle state')
    this.#live()
  }
}
