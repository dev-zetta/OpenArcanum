// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ActorEntity, ItemEntity } from './AuthorityTypes'
import type { OriginalNpcEquipmentContentBindings, OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import { assertOriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import InventoryOwnership, { assertInventoryOwnershipBindings } from './InventoryOwnership'
import type { OriginalGoldGridHost } from './AuthorityGold'
import AuthorityGold from './AuthorityGold'
import type { OriginalStartupContent } from './OriginalStartup'
import OriginalConversationState from './OriginalConversationState'
import { originalStartingInventoryEcsItemMatches } from './OriginalStartingInventoryEcs'
import {
  validateOriginalInventoryLayout,
  checkOriginalInventoryInsertion,
  type OriginalInventoryInsertHost,
  type OriginalInventoryInsertResult,
} from '../trade/OriginalInventoryGrid'
import { originalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

export interface OriginalNativeNpcGoldGridOptions {
  readonly bindings: OriginalNpcEquipmentContentBindings & {
    readonly player: ActorEntity
    readonly ownership: InventoryOwnership
  }
  readonly metadata: OriginalNpcEquipmentContent
  readonly startup: OriginalStartupContent
  readonly base: OriginalGoldGridHost
  readonly social: OriginalConversationState
  readonly gold: () => AuthorityGold | null
  readonly merchant: OriginalMerchantInventoryHost
  readonly inventoryChanged: (draft: ScriptTransactionDraft) => void
  /** The actual Server declaration during bootstrap, then its exact live
   * World/Input/Native/Resource tuple. Authentication precedes suppliers. */
  readonly assertNative: (draft?: ScriptTransactionDraft) => void
  readonly carryCapacity: (draft: ScriptTransactionDraft) => number
}
export interface OriginalNativeNpcGoldGrid extends OriginalGoldGridHost {
  readonly actorId: string
  /** Read-only ordinary Gold lifetime/ownership. No item-field or wear grant. */
  reviewHeld(entity: ItemEntity, draft: ScriptTransactionDraft): void
  /** Ordinary acquired goods grant weight/lifetime only, never worn fields. */
  ordinaryHeldWeight(entity: ItemEntity, draft?: ScriptTransactionDraft): number
  checkOrdinaryInsertion(itemId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertResult
  reviewOrdinaryInsertion(
    phase: 'before' | 'after',
    itemId: string,
    location: number,
    draft: ScriptTransactionDraft,
  ): void
  markOrdinaryCheckWield(draft: ScriptTransactionDraft): void
  completeOrdinaryInsertion(itemId: string, location: number, draft: ScriptTransactionDraft): void
}
const apply = Reflect.apply,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  flags = InventoryOwnership.prototype.itemFlagsForIdentity,
  reviewGold = AuthorityGold.prototype.reviewGold,
  member = AuthorityGold.prototype.sourceMember,
  amount = AuthorityGold.prototype.amount,
  sourceBindings = OriginalConversationState.prototype.assertStockRefreshBindings,
  wield = OriginalConversationState.prototype.stageNpcCheckWield,
  merchantReview = OriginalMerchantInventoryHost.prototype.reviewNativeItem,
  merchantSource = OriginalMerchantInventoryHost.prototype.nativeInventorySource,
  merchantWeight = OriginalMerchantInventoryHost.prototype.weight,
  socialFlags = OriginalConversationState.prototype.readFlags
function fail(message: string): never {
  throw Object.assign(new Error('Original Native NPC Gold grid: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_NATIVE_NPC_GOLD_GRID',
  })
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
function own<T>(value: object, key: PropertyKey): T {
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own DATA required: ' + String(key))
  return d.value as T
}
function sync(value: unknown): void {
  if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
  check(value === undefined, 'void synchronous authentication required')
}

/** Fixed Source17190 admission, distinct from merchant-copy and PC policies.
 * The original empty inventory/null cached handle remain immutable provenance;
 * live coins and cache changes belong solely to Ownership and AuthorityGold. */
export function originalNativeNpcGoldGrid(options: OriginalNativeNpcGoldGridOptions): OriginalNativeNpcGoldGrid {
  check(options && typeof options === 'object' && !types.isProxy(options), 'ordinary options required')
  const b = own<OriginalNativeNpcGoldGridOptions['bindings']>(options, 'bindings'),
    metadata = own<OriginalNpcEquipmentContent>(options, 'metadata'),
    startup = own<OriginalStartupContent>(options, 'startup'),
    base = own<OriginalGoldGridHost>(options, 'base'),
    social = own<OriginalConversationState>(options, 'social'),
    gold = own<OriginalNativeNpcGoldGridOptions['gold']>(options, 'gold'),
    authenticate = own<OriginalNativeNpcGoldGridOptions['assertNative']>(options, 'assertNative'),
    capacity = own<OriginalNativeNpcGoldGridOptions['carryCapacity']>(options, 'carryCapacity'),
    merchant = own<OriginalMerchantInventoryHost>(options, 'merchant'),
    notify = own<OriginalNativeNpcGoldGridOptions['inventoryChanged']>(options, 'inventoryChanged')
  check(
    b &&
      typeof b === 'object' &&
      !types.isProxy(b) &&
      base &&
      !types.isProxy(base) &&
      social &&
      !types.isProxy(social) &&
      Object.getPrototypeOf(social) === OriginalConversationState.prototype,
    'actual Source and grid services required',
  )
  check(
    merchant && !types.isProxy(merchant) && Object.getPrototypeOf(merchant) === OriginalMerchantInventoryHost.prototype,
    'actual same-world ordinary item Source host required',
  )
  for (const fn of [gold, authenticate, capacity, notify])
    check(
      typeof fn === 'function' && !types.isProxy(fn) && !types.isAsyncFunction(fn),
      'synchronous own service required',
    )
  const sources = own<typeof b.sources>(b, 'sources'),
    manager = own<typeof b.manager>(b, 'manager'),
    map = own<typeof b.map>(b, 'map'),
    actor = own<AuthorityEntity>(b, 'actor'),
    player = own<ActorEntity>(b, 'player'),
    ownership = own<InventoryOwnership>(b, 'ownership'),
    tuple = { sources, manager, map, actor },
    baseInsert = own<OriginalGoldGridHost['insertionHost']>(base, 'insertionHost'),
    baseValidate = own<OriginalGoldGridHost['validateOwnership']>(base, 'validateOwnership'),
    baseWield = own<OriginalGoldGridHost['stageNpcCheckWield']>(base, 'stageNpcCheckWield')
  let actorId: string
  const current = (raw: AuthorityRawPlanningData, draft?: ScriptTransactionDraft) => {
    sync(authenticate(draft))
    assertAuthorityRawPlanningData(raw)
    assertInventoryOwnershipBindings(ownership, map, player)
    assertOriginalNpcEquipmentContent(metadata, tuple)
    const source = metadata.actorSource,
      critter = source.raw.Critter as Record<string, unknown> | undefined,
      cached = source.fields.CRITTER_GOLD,
      list = source.fields.CRITTER_INVENTORY_LIST_IDX,
      sourceNullCache = cached === null || (typeof cached === 'object' && cached?.kind === 'null'),
      sourceEmptyList =
        list === null ||
        (typeof list === 'object' &&
          list?.kind === 'sparse-array' &&
          list.elementSize === 24 &&
          list.entries.length === 0)
    check(
      source.typeId === 16 &&
        source.prototypeId === 17190 &&
        source.sourcePath === actor.sourcePath &&
        source.fields.CRITTER_INVENTORY_NUM === 0 &&
        sourceEmptyList &&
        sourceNullCache &&
        source.fields.CRITTER_INVENTORY_SOURCE === 0 &&
        metadata.items.length === 0 &&
        critter?.goldId === null &&
        critter.inventoryIndex === 0 &&
        Array.isArray(critter.inventory) &&
        critter.inventory.length === 0,
      'complete original empty NPC inventory/null Gold cache required',
    )
    const owned = ownership.owners.get(source.sourcePath)
    check(
      owned?.entity === actor &&
        owned.component === actor.critter &&
        actor.map === map &&
        manager.entities.get(actor.id) === (actor as unknown),
      'actual fixed Source inventory owner required',
    )
    assertAuthorityRawPlanningData(raw)
  }
  const inspect = <T>(draft: ScriptTransactionDraft | undefined, body: (raw: AuthorityRawPlanningData) => T): T => {
    const raw = createAuthorityRawPlanningData()
    try {
      current(raw, draft)
      const value = body(raw)
      current(raw, draft)
      return value
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  inspect(undefined, raw => {
    actorId = metadata.actorSource.sourcePath
    check(
      readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, actor, 'critter'), 'goldId') === null,
      'initial live Gold cache differs from genuine Source null',
    )
  })
  const ordinary = (entity: ItemEntity, raw: AuthorityRawPlanningData, draft?: ScriptTransactionDraft) => {
    check(
      ['Food', 'Generic', 'Written'].includes(
        readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, entity, 'base'), 'type') as string,
      ) && apply(merchantReview, merchant, [entity]),
      'actual ordinary Food/Generic/Written allocation required',
    )
    const source = apply(merchantSource, merchant, [entity]) as ReturnType<
        OriginalMerchantInventoryHost['nativeInventorySource']
      >,
      weight = apply(merchantWeight, merchant, [entity, undefined, draft]) as number
    check(
      source &&
        source.type === entity.base.type &&
        source.prototypeId === entity.base.prototype &&
        Number.isInteger(weight) &&
        weight >= 0 &&
        weight <= 0x7fffffff,
      'ordinary Source geometry/weight unavailable',
    )
    assertAuthorityRawPlanningData(raw)
    return { source, weight }
  }
  const shape = (entity: ItemEntity, raw: AuthorityRawPlanningData) => {
    if (readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, entity, 'base'), 'type') !== 'Gold')
      return ordinary(entity, raw).source.footprint
    const service = gold()
    check(
      service &&
        Object.getPrototypeOf(service) === AuthorityGold.prototype &&
        service.ownership === ownership &&
        apply(reviewGold, service, [entity]),
      'actual same-world Gold allocation required',
    )
    check(
      originalStartingInventoryEcsItemMatches(
        entity,
        startup.templates.gold,
        apply(flags, ownership, [entity]),
        apply(member, service, [entity]) ?? undefined,
      ),
      'Gold startup/birth footprint differs',
    )
    assertAuthorityRawPlanningData(raw)
    return startup.templates.gold.footprint
  }
  const held = (entity: ItemEntity, draft: ScriptTransactionDraft | undefined, raw: AuthorityRawPlanningData) => {
    const view = apply(itemView, ownership, [entity.sourcePath, draft]) as ReturnType<InventoryOwnership['itemView']>
    check(
      view?.entity === entity &&
        !view.destroyed &&
        view.parent === actorId &&
        view.projectedInventory &&
        view.map === map &&
        Number.isInteger(view.invLocation) &&
        view.invLocation >= 0 &&
        view.invLocation < 1000,
      'actual unworn held NPC inventory required',
    )
    shape(entity, raw)
    if (entity.base.type === 'Gold') {
      const service = gold()!
      check(apply(amount, service, [entity.sourcePath, draft]) > 0, 'held Gold requires its positive current quantity')
    }
    return view
  }
  const entries = (draft: ScriptTransactionDraft) =>
    inspect(draft, raw => {
      const view = apply(ownerView, ownership, [actorId, draft]) as ReturnType<InventoryOwnership['inventoryOwnerView']>
      check(
        view.entity === actor && view.inventoryIndex === view.entries.length && view.entries.length <= 1024,
        'current dense counted NPC inventory required',
      )
      const seen = new Set<string>()
      for (const [index, row] of view.entries.entries()) {
        check(row.slot === index && !seen.has(row.id), 'dense unique NPC inventory required')
        seen.add(row.id)
        const item = apply(itemView, ownership, [row.id, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(item, 'current item missing')
        held(item.entity, draft, raw)
      }
      return view.entries
    })
  const weight = (entity: ItemEntity, draft: ScriptTransactionDraft) =>
    inspect(draft, raw => (entity.base.type === 'Gold' ? (shape(entity, raw), 0) : ordinary(entity, raw, draft).weight))
  const carrying = (draft: ScriptTransactionDraft) => {
    let total = 0
    for (const row of entries(draft)) {
      const view = apply(itemView, ownership, [row.id, draft]) as NonNullable<
          ReturnType<InventoryOwnership['itemView']>
        >,
        value = weight(view.entity, draft)
      check(total <= 0x7fffffff - value, 'native current weight overflows signed32')
      total += value
    }
    return total
  }
  const carry = (draft: ScriptTransactionDraft) =>
    inspect(draft, () => {
      const value = capacity(draft)
      check(Number.isInteger(value) && value >= 300 && value <= 10000, 'actual native stat8 capacity required')
      return value
    })
  interface Insertion {
    entity: ItemEntity
    location: number
    phase: 'checked' | 'before' | 'inserted' | 'wield'
    oldTier: number | null
  }
  const insertions = new WeakMap<ScriptTransactionDraft, Map<string, Insertion>>()
  const proof = (id: string, location: number, draft: ScriptTransactionDraft) => {
    const value = insertions.get(draft)?.get(id)
    check(value && value.location === location, 'actual checked ordinary NPC insertion required')
    return value
  }
  const incoming = (id: string, draft: ScriptTransactionDraft) =>
    inspect(draft, raw => {
      const view = apply(itemView, ownership, [id, draft]) as ReturnType<InventoryOwnership['itemView']>
      check(view && !view.destroyed && view.map === map, 'current ordinary incoming item required')
      return { view, ...ordinary(view.entity, raw, draft) }
    })
  return Object.freeze<OriginalNativeNpcGoldGrid>({
    actorId: actorId!,
    reviewHeld(entity, draft) {
      inspect(draft, raw => {
        check(entity.base.type === 'Gold', 'Gold lifetime query cannot grant ordinary item fields')
        held(entity, draft, raw)
      })
    },
    ordinaryHeldWeight(entity, draft) {
      return inspect(draft, raw => {
        held(entity, draft, raw)
        return ordinary(entity, raw, draft).weight
      })
    },
    checkOrdinaryInsertion(id, draft) {
      return draft.guard(() => {
        inspect(draft, () => {})
        const current = incoming(id, draft),
          unsupported = (): never => fail('ordinary item reached unsupported stack/KeyRing branch')
        let before: number | undefined, addition: number | undefined, limit: number | undefined
        const result = checkOriginalInventoryInsertion({
          itemId: id,
          itemType: current.source.type,
          holderType: 'Npc',
          keyRingPresent: unsupported,
          readCurrentWeight: () => (before = carrying(draft)),
          readIncomingWeight: () => (addition = incoming(id, draft).weight),
          readCarryCapacity: () => (limit = carry(draft)),
          readMagicTechComplexity: () => incoming(id, draft).source.magicTechComplexity,
          readBackgroundId: () => {
            inspect(draft, () => {})
            return 0
          },
          findMatchingStack: unsupported,
          readEntries: () =>
            entries(draft).map(row => {
              const view = apply(itemView, ownership, [row.id, draft]) as NonNullable<
                ReturnType<InventoryOwnership['itemView']>
              >
              return {
                id: row.id,
                inventoryLocation: view.invLocation,
                footprint: () =>
                  inspect(draft, raw => {
                    held(view.entity, draft, raw)
                    return shape(view.entity, raw)
                  }),
              }
            }),
          readIncomingFootprint: () => incoming(id, draft).source.footprint,
        })
        if (result.code === 0) {
          check(
            before !== undefined && addition !== undefined && limit !== undefined && before <= 0x7fffffff - addition,
            'complete successful NPC carrying operands required',
          )
          check(
            originalEncumbranceLevel(before, limit) === originalEncumbranceLevel(before + addition, limit),
            'ordinary NPC insertion encumbrance transition needs its native effect owner',
          )
          let pending = insertions.get(draft)
          if (!pending) {
            pending = new Map()
            insertions.set(draft, pending)
          }
          check(!pending.has(id), 'finish the earlier ordinary insertion')
          pending.set(id, {
            entity: current.view.entity,
            location: result.inventoryLocation,
            phase: 'checked',
            oldTier: null,
          })
        }
        return result
      })
    },
    reviewOrdinaryInsertion(phase, id, location, draft) {
      draft.guard(() => {
        const p = proof(id, location, draft),
          now = incoming(id, draft)
        check(now.view.entity === p.entity, 'ordinary insertion allocation changed')
        if (phase === 'before') {
          check(p.phase === 'checked' && !entries(draft).some(row => row.id === id), 'ordinary NPC item already linked')
          p.oldTier = originalEncumbranceLevel(carrying(draft), carry(draft))
          p.phase = 'before'
        } else {
          check(
            phase === 'after' &&
              p.phase === 'before' &&
              p.oldTier !== null &&
              now.view.parent === actorId &&
              now.view.projectedInventory &&
              now.view.invLocation === location,
            'ordinary NPC insertion lost its exact link',
          )
          check(
            originalEncumbranceLevel(carrying(draft), carry(draft)) === p.oldTier,
            'ordinary NPC insertion changed encumbrance tier',
          )
          p.phase = 'inserted'
        }
      })
    },
    markOrdinaryCheckWield(draft) {
      inspect(draft, () => {
        check(
          ((apply(socialFlags, social, [actorId, draft]) as ReturnType<OriginalConversationState['readFlags']>)
            .npcFlags &
            0x40) !==
            0,
          'actual NPC CheckWield required',
        )
        for (const p of insertions.get(draft)?.values() ?? []) if (p.phase === 'inserted') p.phase = 'wield'
      })
    },
    completeOrdinaryInsertion(id, location, draft) {
      draft.guard(() => {
        const p = proof(id, location, draft)
        check(p.phase === 'wield', 'ordinary NPC insertion requires CheckWield before66D60')
        inspect(draft, raw => held(p.entity, draft, raw))
        sync(notify(draft))
        inspect(draft, raw => held(p.entity, draft, raw))
        insertions.get(draft)!.delete(id)
      })
    },
    validateOwnership(snapshot, records, owners) {
      apply(baseValidate, base, [snapshot, records, owners])
      inspect(undefined, raw => {
        const record = (owners ?? ownership.owners).get(actorId),
          row = snapshot.owners.find(r => r.id === actorId)
        check(
          record?.entity === actor &&
            record.component === actor.critter &&
            row &&
            row.inventoryIndex === row.items.length,
          'exact fixed NPC candidate owner required',
        )
        const seen = new Set<string>()
        validateOriginalInventoryLayout(
          snapshot,
          actorId,
          'Npc',
          row.items.map((entry, index) => {
            const item = records.get(entry.id),
              saved = snapshot.items.find(r => r.id === entry.id)
            check(
              item &&
                saved &&
                saved.parent === actorId &&
                entry.slot === index &&
                !seen.has(entry.id) &&
                !snapshot.destroyed.some(r => r.id === entry.id),
              'reciprocal dense saved Gold required',
            )
            seen.add(entry.id)
            return {
              id: entry.id,
              inventoryLocation: saved.inventoryLocation ?? item.invLocation,
              footprint: () => shape(item.entity, raw),
            }
          }),
        )
      })
    },
    insertionHost(itemId, recipient, draft): OriginalInventoryInsertHost {
      if (recipient !== actorId)
        return apply(baseInsert, base, [itemId, recipient, draft]) as OriginalInventoryInsertHost
      const incoming = () =>
          inspect(draft, raw => {
            const view = apply(itemView, ownership, [itemId, draft]) as ReturnType<InventoryOwnership['itemView']>
            check(view && !view.destroyed, 'actual incoming Gold required')
            shape(view.entity, raw)
            return view
          }),
        view = (id: string) =>
          inspect(draft, raw => {
            const item = apply(itemView, ownership, [id, draft]) as ReturnType<InventoryOwnership['itemView']>
            check(item, 'current held Gold missing')
            return held(item.entity, draft, raw)
          }),
        unavailable = (): never => fail('ordinary Gold cannot read a KeyRing or PC background')
      incoming()
      return Object.freeze<OriginalInventoryInsertHost>({
        itemId,
        itemType: 'Gold',
        holderType: 'Npc',
        keyRingPresent: unavailable,
        readCurrentWeight: () => carrying(draft),
        readIncomingWeight: () => {
          incoming()
          return 0
        },
        readCarryCapacity: () =>
          inspect(draft, () => {
            const value = capacity(draft)
            check(Number.isInteger(value) && value >= 300 && value <= 10000, 'actual native stat8 capacity required')
            return value
          }),
        readMagicTechComplexity: () =>
          inspect(draft, raw => {
            shape(incoming().entity, raw)
            check(startup.templates.gold.fields.ITEM_MAGIC_TECH_COMPLEXITY === 0, 'original Gold complexity differs')
            return 0
          }),
        readBackgroundId: unavailable,
        findMatchingStack: () => {
          incoming()
          return (
            entries(draft).find(row => row.id !== itemId && view(row.id).entity.base.prototype === 9076)?.id ?? null
          )
        },
        readEntries: () =>
          entries(draft).map(row => ({
            id: row.id,
            inventoryLocation: view(row.id).invLocation,
            footprint: () => inspect(draft, raw => shape(view(row.id).entity, raw)),
          })),
        readIncomingFootprint: () => inspect(draft, raw => shape(incoming().entity, raw)),
      })
    },
    stageNpcCheckWield(id, draft, invocation) {
      if (id !== actorId) {
        apply(baseWield, base, [id, draft, invocation])
        return
      }
      inspect(draft, () => {
        apply(wield, social, [actorId, draft])
      })
    },
  })
}
