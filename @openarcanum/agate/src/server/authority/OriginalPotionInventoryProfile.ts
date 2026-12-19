// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { OriginalInventoryFootprint, OriginalInventoryInsertHost } from '../trade/OriginalInventoryGrid'
import { originalInventoryItemWeight, buildOriginalInventoryOccupancy } from '../trade/OriginalInventoryGrid'
import AuthorityItemTransactions from './AuthorityItemTransactions'
import InventoryOwnership, {
  type GoldOwnershipUniverse,
  type OwnershipSnapshot,
  type ItemRecord,
  type OwnerRecord,
} from './InventoryOwnership'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'
import {
  assertOriginalPotionContent,
  type OriginalPotionContent,
  type OriginalPotionItem,
  type OriginalPotionTemplate,
} from './OriginalPotionContent'
import { sameAuthorityWorld } from './AuthorityWorldScope'

export interface OriginalPotionInventoryProfileOptions {
  readonly manager: Manager
  readonly entities: ReadonlyMap<string, AuthorityEntity>
  readonly ownership: InventoryOwnership
  readonly actorId: string
  readonly transactions: AuthorityItemTransactions
  /** Source-reviewed current carrying/geometry services for other item
   * families. A potion catalog grants no facts about a sword or startup Gold. */
  readonly fallbackWeight?: (entity: ItemEntity) => number
  readonly fallbackFootprint?: (entity: ItemEntity) => OriginalInventoryFootprint
  readonly carryCapacity?: (recipient: AuthorityEntity) => number | null
  readonly backgroundId?: (recipient: AuthorityEntity) => number
}
interface Fixed {
  readonly source: OriginalPotionItem
  readonly entity: ItemEntity
  readonly lease: EntityAllocationLease
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly { readonly key: string; readonly value: unknown }[]
  readonly prototype: Entity
  readonly prototypeComponents: Entity['components']
  readonly prototypeTokens: readonly Entity['components'][number][]
  enrolled: boolean
}
const bindings = new WeakMap<object, InventoryOwnership>()
const reviews = new WeakMap<object, () => void>()
const originalDocumentIdentity = Manager.prototype.sourceDocumentIdentity
const originalCaptureAllocation = Manager.prototype.captureEntityAllocation
function fail(detail: string): never {
  throw Object.assign(new Error(`Original potion inventory: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_POTIONS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function int(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('source services must be synchronous')
  }
  return value
}
export function assertOriginalPotionInventoryProfile(
  value: unknown,
  ownership?: InventoryOwnership,
): asserts value is OriginalPotionInventoryProfile {
  check(!!value && typeof value === 'object' && bindings.has(value), 'genuine captured profile required')
  if (ownership) check(bindings.get(value) === ownership, 'profile belongs to another world')
  reviews.get(value)!()
}

/** Fixed explicit initial placements only. Neither a matching path, a copied
 * Food prototype nor a caller boolean grants a later birth this capability. */
export default class OriginalPotionInventoryProfile {
  readonly contentIdentity: string
  readonly #content: OriginalPotionContent
  readonly #manager: Manager
  readonly #ownership: InventoryOwnership
  readonly #registry: ReadonlyMap<string, AuthorityEntity>
  readonly #actor: AuthorityEntity
  readonly #transactions: AuthorityItemTransactions
  readonly #actorLease: EntityAllocationLease
  readonly #fallbackWeight?: OriginalPotionInventoryProfileOptions['fallbackWeight']
  readonly #fallbackFootprint?: OriginalPotionInventoryProfileOptions['fallbackFootprint']
  readonly #carryCapacity?: OriginalPotionInventoryProfileOptions['carryCapacity']
  readonly #backgroundId?: OriginalPotionInventoryProfileOptions['backgroundId']
  readonly #fixed = new Map<string, Fixed>()
  readonly #drafts = new WeakMap<ScriptTransactionDraft, { checks: (() => void)[]; closed: boolean }>()
  #disposed = false
  constructor(content: OriginalPotionContent, options: OriginalPotionInventoryProfileOptions) {
    assertOriginalPotionContent(content)
    check(
      options &&
        options.manager instanceof Manager &&
        options.ownership instanceof InventoryOwnership &&
        options.transactions instanceof AuthorityItemTransactions &&
        options.transactions.ownership === options.ownership &&
        options.entities instanceof Map &&
        options.ownership.bindingMap.entityManager === options.manager &&
        options.actorId === options.ownership.actor.sourcePath,
      'genuine same-world Manager, inventory, actor and common coordinator required',
    )
    this.#content = content
    this.contentIdentity = content.identity
    this.#manager = options.manager
    this.#ownership = options.ownership
    this.#registry = options.entities
    this.#actor = options.ownership.actor
    this.#transactions = options.transactions
    this.#actorLease = originalCaptureAllocation.call(options.manager, this.#actor as unknown as Entity)
    this.#fallbackWeight = options.fallbackWeight
    this.#fallbackFootprint = options.fallbackFootprint
    this.#carryCapacity = options.carryCapacity
    this.#backgroundId = options.backgroundId
    for (const source of content.items) {
      const entity = this.#registry.get(source.id) as ItemEntity | undefined,
        allocation = entity as unknown as Entity
      check(
        entity?.item &&
          entity.sourcePath === source.id &&
          entity.map.id === source.mapId &&
          entity.base.type === 'Food' &&
          entity.base.prototype === source.prototypeId &&
          (options.ownership.items.get(source.id)?.entity === entity ||
            (!options.ownership.items.has(source.id) &&
              entity.item.parent === null &&
              !entity.base.flags.has('Inventory'))) &&
          allocation.manager === options.manager &&
          options.manager.entities.get(entity.id) === allocation,
        'fixed Food is not the exact live ownership allocation',
      )
      const prototype = options.manager.prototypes.get(String(source.prototypeId))
      check(prototype, 'canonical Food prototype unavailable')
      check(
        originalDocumentIdentity.call(options.manager, allocation) === source.documentIdentity &&
          originalDocumentIdentity.call(options.manager, prototype) === source.template.documentIdentity,
        'loader-time fixed Food or canonical PRO document differs from source',
      )
      const components = allocation.components,
        componentObjects = Object.keys(source.document).map(name => ({
          key: name[0]!.toLowerCase() + name.slice(1),
          value: Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)),
        }))
      const fixed: Fixed = {
        source,
        entity,
        lease: originalCaptureAllocation.call(options.manager, allocation),
        base: entity.base,
        item: entity.item,
        components,
        tokens: [...components],
        componentObjects,
        prototype,
        prototypeComponents: prototype.components,
        prototypeTokens: [...prototype.components],
        enrolled: false,
      }
      this.#fixed.set(source.id, fixed)
      this.#review(fixed)
    }
    bindings.set(this, options.ownership)
    const weak = new WeakRef(this)
    reviews.set(this, () => {
      const profile = weak.deref()
      check(profile, 'profile was retired')
      profile.#live()
    })
  }
  #live(): void {
    check(
      !this.#disposed &&
        this.#transactions.ownership === this.#ownership &&
        this.#ownership.bindingMap.entityManager === this.#manager &&
        this.#ownership.actor === this.#actor &&
        this.#actorLease.isCurrent() &&
        this.#manager.entities.get(this.#actor.id) === (this.#actor as unknown as Entity),
      'profile or controlled allocation was retired',
    )
  }
  #review(fixed: Fixed): void {
    this.#live()
    const { entity, source, prototype } = fixed,
      allocation = entity as unknown as Entity
    const retained = this.#ownership.items.get(source.id)
    check(
      fixed.lease.isCurrent() &&
        this.#manager.entities.get(entity.id) === allocation &&
        this.#registry.get(source.id) === entity &&
        (retained?.entity === entity ||
          (!retained && !fixed.enrolled && entity.item.parent === null && !entity.base.flags.has('Inventory'))) &&
        sameAuthorityWorld(this.#ownership.bindingMap, entity.map) &&
        allocation.manager === this.#manager &&
        entity.map.entityManager === this.#manager &&
        entity.base === fixed.base &&
        entity.item === fixed.item &&
        entity.sourcePath === source.id &&
        entity.base.type === 'Food' &&
        entity.base.prototype === source.prototypeId &&
        this.#manager.prototypes.get(String(source.prototypeId)) === prototype &&
        allocation.components === fixed.components &&
        allocation.components.length === fixed.tokens.length &&
        allocation.components.every((token, index) => token === fixed.tokens[index]) &&
        fixed.componentObjects.every(row => Reflect.get(entity, row.key) === row.value) &&
        prototype.components === fixed.prototypeComponents &&
        prototype.components.length === fixed.prototypeTokens.length &&
        prototype.components.every((token, index) => token === fixed.prototypeTokens[index]),
      'fixed Food allocation/components or canonical prototype changed',
    )
    check(
      originalDocumentIdentity.call(this.#manager, allocation) === source.documentIdentity &&
        originalDocumentIdentity.call(this.#manager, prototype) === source.template.documentIdentity &&
        matchesOriginalSourceEntity(prototype as unknown as AuthorityEntity, source.template.sourceRaw),
      'canonical Food source fields or loader declaration changed',
    )
    const expected = structuredClone(source.document),
      projected = this.#ownership.nativeItemSourceProjection(entity),
      expectedItem = expected.Item as Record<string, unknown>
    if (projected) {
      // A no-draft view reads the committed private nativePose map directly.
      // Its row is absent, so itemView does not call nativeRecord/review again.
      const view = this.#ownership.itemView(source.id)
      check(view?.entity === entity && view.map === entity.map, 'Food map differs from authenticated ownership pose')
      fixed.enrolled = true
      expected.Base!.location = [...projected.location]
      expected.Base!.offset = [...projected.offset]
      expected.Base!.flags = [...projected.flags]
      expectedItem.parent = projected.parent
      expectedItem.invLocation = projected.inventoryLocation
    } else check(!fixed.enrolled, 'private native Food projection was revoked')
    check(
      isDeepStrictEqual(this.#ownership.itemFlagsForIdentity(entity), source.template.sourceFlags) &&
        matchesOriginalSourceEntity(entity, expected),
      'Food fields differ from source and authenticated ownership projection',
    )
  }
  source(entity: ItemEntity): OriginalPotionTemplate | null {
    this.#live()
    const fixed = this.#fixed.get(entity.sourcePath)
    if (!fixed) return null
    check(fixed.entity === entity, 'fixed Food allocation substituted')
    this.#review(fixed)
    return fixed.source.template
  }
  /** The fixed instance's initial icon slot can override the PRO's zero.
   * Arrangement and checkpoints must retain this original baseline. */
  inventoryLocation(entity: ItemEntity): number | null {
    const source = this.source(entity)
    if (!source) return null
    const fixed = this.#fixed.get(entity.sourcePath)!,
      item = fixed.source.document.Item as Record<string, unknown>
    check(int(item.invLocation), 'fixed source inventory slot unavailable')
    return item.invLocation
  }
  reviewNativeItem(entity: ItemEntity): boolean {
    return this.source(entity) !== null
  }
  assertCurrent(id: string): void {
    const fixed = this.#fixed.get(id)
    check(fixed, 'unadmitted fixed Food')
    this.#review(fixed)
  }
  footprint(entity: ItemEntity): OriginalInventoryFootprint {
    const source = this.source(entity)
    if (source) return source.footprint
    check(this.#fallbackFootprint, 'other carried item needs reviewed inventory geometry')
    return sync(this.#fallbackFootprint(entity))
  }
  weight(entity: ItemEntity, _universe?: GoldOwnershipUniverse): number {
    const source = this.source(entity)
    if (!source) {
      check(this.#fallbackWeight, 'other carried item needs reviewed weight')
      const value = sync(this.#fallbackWeight(entity))
      check(int(value), 'invalid fallback source weight')
      return value
    }
    check(source.weight.magicAdjustment === 0, 'nonzero source magic weight adjustment needs full aptitude')
    return originalInventoryItemWeight({
      type: 'Food',
      baseWeight: source.weight.base,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: null,
    })
  }
  /** Validate candidate/restored geometry using the genuine ownership
   * candidate's owner map. Holders without these fixed Foods remain the
   * responsibility of their other source profile. Mixed holders require
   * reviewed footprints for every ordinary foreign row; there is no1x1 guess. */
  validateOwnership(
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord> = this.#ownership.owners,
  ): void {
    this.#live()
    check(
      snapshot &&
        Array.isArray(snapshot.items) &&
        Array.isArray(snapshot.owners) &&
        Array.isArray(snapshot.destroyed) &&
        records instanceof Map &&
        owners instanceof Map,
      'actual candidate ownership rows required',
    )
    const selected = new Set<string>()
    for (const fixed of this.#fixed.values()) {
      this.#review(fixed)
      const record = records.get(fixed.source.id),
        rows = snapshot.items.filter(row => row.id === fixed.source.id)
      check(
        record?.entity === fixed.entity && rows.length === 1,
        'fixed Food was omitted or substituted in ownership candidate',
      )
      const row = rows[0]!,
        destroyed = snapshot.destroyed.filter(value => value.id === row.id)
      check(
        destroyed.length <= 1 && (destroyed.length === 0 || row.parent === null),
        'destroyed Food has a candidate holder',
      )
      if (row.parent !== null) {
        check(
          !destroyed.length && int(row.inventoryLocation) && row.inventoryLocation >= 0 && row.inventoryLocation < 1000,
          'held Food candidate grid is absent or outside ordinary storage',
        )
        const owner = snapshot.owners.find(owner => owner.id === row.parent)
        check(
          owner && owner.items.filter(entry => entry.id === row.id).length === 1,
          'held Food is not reciprocal with candidate owner list',
        )
        selected.add(row.parent)
      } else
        check(
          snapshot.owners.every(owner => !owner.items.some(entry => entry.id === row.id)),
          'parentless Food remains in a candidate inventory',
        )
    }
    for (const id of selected) {
      const row = snapshot.owners.find(owner => owner.id === id)!,
        owner = owners.get(id)
      check(
        owner && ['Pc', 'Npc', 'Container'].includes(owner.entity.base.type),
        'candidate Food holder lacks genuine owner metadata',
      )
      buildOriginalInventoryOccupancy(
        owner.entity.base.type as 'Pc' | 'Npc' | 'Container',
        row.items.map(entry => {
          const record = records.get(entry.id),
            item = snapshot.items.find(item => item.id === entry.id)
          check(
            record && item && item.parent === id && int(item.inventoryLocation),
            'candidate inventory geometry is not reciprocal',
          )
          return {
            id: entry.id,
            inventoryLocation: item.inventoryLocation,
            footprint: () => this.footprint(record.entity),
          }
        }),
      )
    }
  }
  #pin(draft: ScriptTransactionDraft, review: () => void): void {
    let pending = this.#drafts.get(draft)
    if (!pending) {
      pending = { checks: [], closed: false }
      this.#drafts.set(draft, pending)
      const captured = pending
      const validate = () => {
        check(!captured.closed, 'Food source draft expired')
        this.#live()
        for (const current of captured.checks) current()
      }
      const close = () => {
        captured.closed = true
        captured.checks.length = 0
        this.#drafts.delete(draft)
      }
      this.#transactions.contribute(draft, {
        allocations: () => [],
        preflight: validate,
        seal: () => ({ preflight: validate, apply: validate, rollback() {} }),
        publish: close,
        discard: close,
      })
    }
    check(!pending.closed, 'Food source draft expired')
    pending.checks.push(review)
  }
  nativeItemInsertionHost(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    return draft.guard(() => {
      const incoming = this.#ownership.itemView(itemId, draft),
        source = incoming && this.source(incoming.entity)
      check(incoming && !incoming.destroyed && source, 'incoming item has no current fixed Food source')
      const holder = this.#ownership.inventoryOwnerView(recipientId, draft).entity
      check(
        holder &&
          ['Pc', 'Npc', 'Container'].includes(holder.base.type) &&
          this.#manager.entities.get(holder.id) === (holder as unknown as Entity),
        'recipient is not an actual same-world inventory owner',
      )
      const holderLease = originalCaptureAllocation.call(this.#manager, holder as unknown as Entity),
        holderBase = holder.base
      const review = () => {
        this.assertCurrent(itemId)
        check(
          holderLease.isCurrent() &&
            holder.base === holderBase &&
            this.#manager.entities.get(holder.id) === (holder as unknown as Entity),
          'recipient allocation changed',
        )
      }
      this.#pin(draft, review)
      const entries = () => {
        review()
        return this.#ownership.ownedEntries(recipientId, draft)
      }
      const view = (id: string) => {
        const result = this.#ownership.itemView(id, draft)
        check(result && !result.destroyed, 'candidate carried item missing')
        return result
      }
      return {
        itemId,
        itemType: 'Food',
        holderType: holder.base.type as 'Pc' | 'Npc' | 'Container',
        keyRingPresent: () => fail('Food insertion never queries a KeyRing'),
        readCurrentWeight: () => {
          const value = entries().reduce((sum, entry) => sum + this.weight(view(entry.id).entity), 0)
          check(int(value), 'carried weight overflows signed32')
          return value
        },
        readIncomingWeight: () => this.weight(incoming.entity),
        readCarryCapacity: () => {
          check(this.#carryCapacity, 'source carrying capacity required')
          const value = sync(this.#carryCapacity(holder))
          check(int(value) && value >= 1, 'effective carrying capacity unavailable')
          return value
        },
        readMagicTechComplexity: () => {
          review()
          return source.complexity
        },
        readBackgroundId: () => {
          check(this.#backgroundId, 'source background required')
          const value = sync(this.#backgroundId(holder))
          check(int(value), 'invalid source background')
          return value
        },
        findMatchingStack: () => fail('Food insertion has no stack shortcut'),
        readEntries: () =>
          entries().map(entry => ({
            id: entry.id,
            inventoryLocation: view(entry.id).invLocation,
            footprint: () => this.footprint(view(entry.id).entity),
          })),
        readIncomingFootprint: () => source.footprint,
      }
    })
  }
  /**00468010's CURRENT held eligibility branch. No ground event is discarded
   * or scheduled here. The host still owns actual type25 event cancellation. */
  prepareHeldDecay(itemId: string, draft: ScriptTransactionDraft): PreparedScriptParticipant {
    return draft.guard(() => {
      const current = this.#ownership.itemView(itemId, draft)
      check(
        current &&
          !current.destroyed &&
          this.source(current.entity) &&
          current.projectedInventory &&
          current.parent !== null,
        'held-decay proof requires actual candidate Food parent/Inventory',
      )
      const holder = this.#ownership.inventoryOwnerView(current.parent, draft).entity
      check(holder && holder.base.prototype !== 3043, 'junk-pile or missing parent needs real decay service')
      const lease = originalCaptureAllocation.call(this.#manager, holder as unknown as Entity),
        base = holder.base,
        prototypeId = base.prototype
      const review = () => {
        this.assertCurrent(itemId)
        check(
          lease.isCurrent() && holder.base === base && base.prototype === prototypeId && prototypeId !== 3043,
          'held-decay holder changed',
        )
      }
      this.#pin(draft, review)
      return Object.freeze({ preflightApply: review, apply: review, rollback() {} })
    })
  }
  assertHeldNativeItemDecayNoop(itemId: string, draft: ScriptTransactionDraft): void {
    this.prepareHeldDecay(itemId, draft)
  }
  dispose(): void {
    this.#disposed = true
    this.#fixed.clear()
    bindings.delete(this)
    reviews.delete(this)
  }
}
