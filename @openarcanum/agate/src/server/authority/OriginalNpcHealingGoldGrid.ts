// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership, {
  assertInventoryOwnershipBindings,
  type OwnershipSnapshot,
  type ItemRecord,
  type OwnerRecord,
} from './InventoryOwnership'
import OriginalConversationState from './OriginalConversationState'
import AuthorityGold, {
  assertOriginalGoldBirthSourceMember,
  type OriginalGoldBirthSourceMember,
  type OriginalGoldGridHost,
} from './AuthorityGold'
import Entity from '../../shared/entity/Entity'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import { originalEncumbranceLevel, type OriginalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import type { OriginalStartupContent } from './OriginalStartup'
import { originalStartingInventoryEcsItemMatches } from './OriginalStartingInventoryEcs'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentItem,
} from './OriginalNpcEquipmentContent'
import {
  readOriginalNpcHealingInventoryFootprint,
  type OriginalNpcHealingInventoryArt,
  type OriginalNpcHealingInventoryArtBindings,
} from './OriginalNpcHealingInventoryArt'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialIntCell,
} from '../dialogue/OriginalSocialCatalog'
import {
  buildOriginalInventoryOccupancy,
  originalInventoryItemWeight,
  type OriginalInventoryItemType,
  type OriginalInventoryInsertHost,
} from '../trade/OriginalInventoryGrid'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { ActorEntity, AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'

export interface OriginalNpcHealingGoldGridBindings extends OriginalNpcHealingInventoryArtBindings {
  readonly player: ActorEntity
  readonly catalog: OriginalSocialCatalog
  readonly ownership: InventoryOwnership
}
export interface OriginalNpcHealingGoldGridOptions {
  readonly bindings: OriginalNpcHealingGoldGridBindings
  readonly inventoryArt: OriginalNpcHealingInventoryArt
  readonly startup: OriginalStartupContent
  readonly base: OriginalGoldGridHost
  readonly social: OriginalConversationState
  readonly gold: () => AuthorityGold | null
}
export interface OriginalNpcHealingGoldGrid extends OriginalGoldGridHost {
  readEncumbrance(
    draft: ScriptTransactionDraft,
  ): Readonly<{ weight: number; capacity: number; encumbrance: OriginalEncumbranceLevel }>
  reviewedNativeKit(entity: ItemEntity): boolean
  nativeKitWeight(entity: ItemEntity): number
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  weakGet = WeakMap.prototype.get,
  validateInventory = InventoryOwnership.prototype.validateCurrent,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  itemFlags = InventoryOwnership.prototype.itemFlagsForIdentity,
  sourceMember = AuthorityGold.prototype.sourceMember,
  goldActive = AuthorityGold.prototype.isActive,
  encumbranceLevel = originalEncumbranceLevel,
  socialBindings = OriginalConversationState.prototype.assertStockRefreshBindings,
  stageWield = OriginalConversationState.prototype.stageNpcCheckWield
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing Gold grid: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_GOLD_GRID',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 field required',
  )
  return value
}
function own(object: object, key: PropertyKey): unknown {
  const d = Object.getOwnPropertyDescriptor(object, key)
  check(d && Object.hasOwn(d, 'value'), 'own DATA option required')
  return d.value
}
function observe<T>(raw: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(raw)
  let failed = false,
    fault: unknown,
    value: T | undefined
  try {
    value = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'NPC Gold grid provider and DATA close failed')
    throw error
  }
  if (failed) throw fault
  return value as T
}
/** Compose one explicitly reviewed fixed NPC with the existing PC/startup
 * grid. Root separately adds this actor to Gold's fixed recipient/cacheOwner
 * IDs. This does not widen the generated-recipient callback or mint currency. */
export function originalNpcHealingGoldGrid(options: OriginalNpcHealingGoldGridOptions): OriginalNpcHealingGoldGrid {
  check(options && typeof options === 'object' && !types.isProxy(options), 'ordinary options required')
  const b = own(options, 'bindings') as OriginalNpcHealingGoldGridBindings,
    art = own(options, 'inventoryArt') as OriginalNpcHealingInventoryArt,
    startup = own(options, 'startup') as OriginalStartupContent,
    base = own(options, 'base') as OriginalGoldGridHost,
    social = own(options, 'social') as OriginalConversationState,
    gold = own(options, 'gold') as () => AuthorityGold | null
  check(
    b &&
      typeof b === 'object' &&
      !types.isProxy(b) &&
      base &&
      typeof base === 'object' &&
      !types.isProxy(base) &&
      typeof gold === 'function' &&
      social &&
      !types.isProxy(social) &&
      Object.getPrototypeOf(social) === OriginalConversationState.prototype,
    'actual Source/base/Social/Gold services required',
  )
  const sources = own(b, 'sources') as OriginalNpcHealingGoldGridBindings['sources'],
    manager = own(b, 'manager') as OriginalNpcHealingGoldGridBindings['manager'],
    map = own(b, 'map') as OriginalNpcHealingGoldGridBindings['map'],
    actor = own(b, 'actor') as AuthorityEntity,
    player = own(b, 'player') as ActorEntity,
    ownership = own(b, 'ownership') as InventoryOwnership,
    catalog = own(b, 'catalog') as OriginalSocialCatalog,
    metadata = own(b, 'metadata') as OriginalNpcHealingGoldGridBindings['metadata'],
    tuple = { sources, manager, map, actor },
    actorId = metadata.actorSource.sourcePath,
    baseInsert = own(base, 'insertionHost') as OriginalGoldGridHost['insertionHost'],
    baseValidate = own(base, 'validateOwnership') as OriginalGoldGridHost['validateOwnership'],
    baseWield = own(base, 'stageNpcCheckWield') as OriginalGoldGridHost['stageNpcCheckWield']
  check(
    typeof baseInsert === 'function' && typeof baseValidate === 'function' && typeof baseWield === 'function',
    'actual base grid methods required',
  )
  const current = (raw: AuthorityRawPlanningData) => {
    observe(raw, () => assertInventoryOwnershipBindings(ownership, map, player))
    observe(raw, () => assertOriginalNpcEquipmentContent(metadata, tuple))
    assertOriginalSocialCatalog(catalog)
    const source = originalSocialActor(catalog, actorId),
      profile = deriveReviewedOriginalOrdinaryStats(catalog, actorId),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      stats = field(field(actor, 'critter'), 'stats')
    check(
      metadata.actorSource.typeId === 16 &&
        metadata.actorSource.prototypeId === 17102 &&
        source.source.sourceSha256 === metadata.actorSource.mobile.sha256 &&
        source.prototypeSource.sourceSha256 === metadata.actorSource.prototype.sha256 &&
        profile.profile === 'source-human-npc17102-82-158-64' &&
        profile.stats[0] === 9 &&
        field(stats, 'strength') === 8 &&
        field(stats, 'race') === 'Human' &&
        field(stats, 'poisonLevel') === 0 &&
        field(field(actor, 'critter'), 'effectIds') === undefined &&
        field(field(actor, 'critter'), 'effectCauses') === undefined,
      'actual fixed Human ST9/carry profile differs',
    )
    const strength = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 0)
    check(strength.kind === 'value' && strength.value === 8, 'explicit Source ST8 required')
  }
  const review = <T>(draft: ScriptTransactionDraft | undefined, body: (raw: AuthorityRawPlanningData) => T): T => {
    const raw = createAuthorityRawPlanningData()
    try {
      current(raw)
      const result = body(raw)
      current(raw)
      assertAuthorityRawPlanningData(raw)
      return result
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  const sourceItem = (entity: ItemEntity, raw: AuthorityRawPlanningData): OriginalNpcEquipmentItem => {
    const source = observe(raw, () => readOriginalNpcEquipmentItem(metadata, entity))
    check(source, 'item is outside this genuine captured NPC inventory')
    const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      item = field(entity, 'item'),
      weight = word(field(item, 'weight')),
      magic = word(field(item, 'magicWeightAdj'))
    check(
      weight === source.sourceWeight.base && magic === 0 && source.sourceWeight.magicAdjustment === 0,
      'current Source item weight/magic adjustment differs',
    )
    return source
  }
  const goldShape = (entity: ItemEntity, raw: AuthorityRawPlanningData) => {
    const owner = observe(raw, gold),
      member = owner ? observe(raw, () => apply(sourceMember, owner, [entity])) : null,
      flags = observe(raw, () => apply(itemFlags, ownership, [entity])) as ReturnType<
        InventoryOwnership['itemFlagsForIdentity']
      >
    check(
      observe(raw, () =>
        originalStartingInventoryEcsItemMatches(entity, startup.templates.gold, flags, member ?? undefined),
      ),
      'Gold9076 has no genuine startup/source footprint',
    )
    return startup.templates.gold.footprint
  }
  const shape = (entity: ItemEntity, raw: AuthorityRawPlanningData) =>
    entity.base.type === 'Gold'
      ? goldShape(entity, raw)
      : readOriginalNpcHealingInventoryFootprint(art, metadata, sourceItem(entity, raw))
  const weight = (entity: ItemEntity, raw: AuthorityRawPlanningData): number => {
    if (entity.base.type === 'Gold') {
      goldShape(entity, raw)
      return 0
    }
    const source = sourceItem(entity, raw)
    check(['Ammo', 'Weapon', 'Generic'].includes(source.type), 'Source item weight type differs')
    let quantity: number | null = null
    if (source.type === 'Ammo') {
      quantity = word(
        readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, entity, 'ammo'), 'quantity'),
      )
      check(
        source.prototypeId === 7059 && source.fields.AMMO_QUANTITY === 40 && quantity === 40,
        'current Source Ammo7059 quantity40 required',
      )
    }
    return originalInventoryItemWeight({
      type: source.type as OriginalInventoryItemType,
      baseWeight: source.sourceWeight.base,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: quantity,
    })
  }
  const kit = (entity: ItemEntity, raw: AuthorityRawPlanningData): OriginalNpcEquipmentItem | null => {
    if (!entity || typeof entity !== 'object' || types.isProxy(entity)) return null
    const source = observe(raw, () => readOriginalNpcEquipmentItem(metadata, entity))
    if (
      !source ||
      source.typeId !== 14 ||
      source.prototypeId !== 15199 ||
      typeof source.fields.GENERIC_FLAGS !== 'number' ||
      (source.fields.GENERIC_FLAGS & 8) === 0
    )
      return null
    sourceItem(entity, raw)
    const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      generic = field(entity, 'generic'),
      health = field(field(entity, 'base'), 'health'),
      flags = readAuthorityRawPlanningFlags(raw, field(generic, 'flags'), [
        'UsesTorchShieldLocation',
        'IsLockpick',
        'IsTrapDevice',
        'IsHealingItem',
        'IsGrenade',
      ])
    check(
      flags === source.fields.GENERIC_FLAGS >>> 0 &&
        field(generic, 'usageBonus') === source.fields.GENERIC_USAGE_BONUS &&
        field(generic, 'usageCountRemaining') === source.fields.GENERIC_USAGE_COUNT_REMAINING &&
        field(health, 'points') === source.fields.HP_PTS &&
        field(health, 'adjustment') === source.fields.HP_ADJ &&
        field(health, 'damage') === source.fields.HP_DAMAGE &&
        source.fields.HP_DAMAGE === 0,
      'immutable known Source kit inputs differ',
    )
    return source
  }
  // Establish fixed Source enrollment while its cached handle is genuinely
  // null. Later real currency changes belong exclusively to AuthorityGold.
  review(undefined, raw => {
    observe(raw, () => apply(socialBindings, social, [catalog, map, player]))
    check(
      readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, actor, 'critter'), 'goldId') === null,
      'fixed NPC cache must start with genuine Source null',
    )
    check(metadata.items.length === 7, 'complete seven Source items required')
    for (const item of metadata.items) readOriginalNpcHealingInventoryFootprint(art, metadata, item)
  })
  let readingEncumbrance = false
  return freeze({
    /** The real counted current list, including pending native Gold. This
     * read never selects a kit, enlists Ownership, or grants a goal flag. */
    readEncumbrance(
      draft: ScriptTransactionDraft,
    ): Readonly<{ weight: number; capacity: number; encumbrance: OriginalEncumbranceLevel }> {
      check(draft !== undefined && !readingEncumbrance, 'nonreentrant current inventory query required')
      readingEncumbrance = true
      try {
        return draft.guard(() => {
          const raw = createAuthorityRawPlanningData(),
            stamps: [Entity, EntitySpatialAllocationStamp][] = [],
            currencies: {
              entity: ItemEntity
              member: OriginalGoldBirthSourceMember
              service: AuthorityGold
              record: unknown
            }[] = [],
            field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
            ownField = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, object, key)
          try {
            current(raw)
            const registry = field(manager, 'entities') as typeof manager.entities,
              candidates = ownField(ownership, 'candidates'),
              candidate = apply(weakGet, candidates, [draft]) as object | undefined,
              owners = readAuthorityRawPlanningMap(raw, ownField(ownership, 'owners')),
              owner = owners.find(([id]) => id === actorId)?.[1]
            check(
              owner && ownField(owner, 'entity') === actor && ownField(owner, 'component') === field(actor, 'critter'),
              'actual current Source NPC owner required',
            )
            const component = ownField(owner, 'component')
            let expectedCount = field(component, 'inventoryIndex'),
              expectedEntries = readAuthorityRawPlanningArray(raw, field(component, 'inventory'))
            for (const entry of expectedEntries) {
              ownField(entry, 'id')
              ownField(entry, 'slot')
            }
            const itemRecords = readAuthorityRawPlanningMap(raw, ownField(ownership, 'items'))
            let candidateRecords: readonly (readonly [unknown, unknown])[] = []
            readAuthorityRawPlanningMap(raw, ownField(ownership, 'destroyed'))
            const nativePoses = readAuthorityRawPlanningMap(raw, ownField(ownership, 'nativeItemPoses')),
              pinPose = (pose: unknown) => {
                if (pose === undefined) return
                readAuthorityRawPlanningRecord(raw, pose)
                ownField(pose, 'mapId')
                for (const key of ['location', 'offset']) readAuthorityRawPlanningArray(raw, ownField(pose, key))
              }
            for (const [, pose] of nativePoses) pinPose(pose)
            if (candidate) {
              const snapshot = ownField(candidate, 'snapshot')
              for (const key of ['owners', 'items', 'destroyed']) {
                const rows = readAuthorityRawPlanningArray(raw, ownField(snapshot, key))
                for (const row of rows) {
                  const id = ownField(row, 'id')
                  check(typeof id === 'string', 'actual candidate identity required')
                  if (key === 'owners') {
                    const entries = readAuthorityRawPlanningArray(raw, ownField(row, 'items')),
                      count = ownField(row, 'inventoryIndex')
                    for (const entry of entries) {
                      ownField(entry, 'id')
                      ownField(entry, 'slot')
                    }
                    if (id === actorId) {
                      expectedCount = count
                      expectedEntries = entries
                    }
                  } else {
                    for (const name of key === 'items'
                      ? ['parent', 'groundLocation', 'groundMapId', 'inventoryLocation', 'nativePose']
                      : ['mapId', 'location'])
                      ownField(row, name)
                    if (key === 'items') pinPose(ownField(row, 'nativePose'))
                  }
                }
              }
              candidateRecords = readAuthorityRawPlanningMap(raw, ownField(candidate, 'records'))
              for (const key of ['owners', 'removed', 'forced'])
                readAuthorityRawPlanningMap(raw, ownField(candidate, key))
            }
            // sourceMember authenticates native birth/template/terrain. For a
            // not-yet-published pile, additionally consume its REAL same-draft
            // private currency birth/allocation and Ownership record, before the
            // later sealed registration API exists. A current Source row, a
            // retired pile, or an arbitrary absent entity cannot take this arm.
            const pendingRoles = new Map<ItemEntity, { drafts: object; currency: object }>()
            const pendingGold = (row: (typeof currencies)[number]) => {
              const service = row.service
              check(
                service &&
                  !types.isProxy(service) &&
                  Object.getPrototypeOf(service) === AuthorityGold.prototype &&
                  ownField(service, 'ownership') === ownership,
                'actual same-Ownership Gold owner required',
              )
              observe(raw, () => assertOriginalGoldBirthSourceMember(row.member, row.entity))
              check(
                row.member.active === true &&
                  observe(raw, () => apply(goldActive, service, [row.entity.sourcePath, draft])) === true,
                'same-draft active native Gold required',
              )
              const drafts = ownField(service, 'candidates'),
                currency = apply(weakGet, drafts, [draft]) as object | undefined
              check(
                currency &&
                  ownField(currency, 'sealed') === false &&
                  ownField(currency, 'applied') === false &&
                  ownField(currency, 'discarded') === false,
                'actual unsealed pending currency draft required',
              )
              const previous = pendingRoles.get(row.entity)
              check(
                !previous || (previous.drafts === drafts && previous.currency === currency),
                'pending Gold draft identity changed',
              )
              if (!previous) pendingRoles.set(row.entity, { drafts: drafts as object, currency })
              const id = field(row.entity, 'sourcePath'),
                birth = readAuthorityRawPlanningMap(raw, ownField(currency, 'births')).find(([key]) => key === id)?.[1],
                retained = readAuthorityRawPlanningMap(raw, ownField(currency, 'retained')).find(
                  ([key]) => key === id,
                )?.[1]
              check(
                birth && retained === birth && ownField(birth, 'record') === row.record,
                'actual pending Gold record differs',
              )
              const allocation = ownField(birth, 'allocation'),
                allocations = readAuthorityRawPlanningArray(raw, ownField(currency, 'allocations')),
                declaration = ownField(birth, 'declaration')
              check(
                allocation && ownField(allocation, 'entity') === row.entity && allocations.includes(allocation),
                'actual pending Gold allocation required',
              )
              for (const key of ['id', 'sequence', 'prototypeId', 'mapId', 'terrainIdentity'] as const)
                check(
                  ownField(declaration, key) === row.member.declaration[key],
                  'pending Gold source declaration differs',
                )
              const at = readAuthorityRawPlanningArray(raw, ownField(declaration, 'location'))
              check(
                at.length === 2 &&
                  at[0] === row.member.declaration.location[0] &&
                  at[1] === row.member.declaration.location[1],
                'pending Gold birth location differs',
              )
              check(apply(weakGet, drafts, [draft]) === currency, 'pending currency draft changed during Source review')
              assertAuthorityRawPlanningData(raw)
            }
            const snapshot = () => {
              observe(raw, () => apply(validateInventory, ownership, []))
              const selected = observe(raw, () => apply(ownerView, ownership, [actorId, draft])) as ReturnType<
                  InventoryOwnership['inventoryOwnerView']
                >,
                count = ownField(selected, 'inventoryIndex'),
                entries = readAuthorityRawPlanningArray(raw, ownField(selected, 'entries'))
              check(
                ownField(selected, 'entity') === actor &&
                  Number.isInteger(count) &&
                  typeof count === 'number' &&
                  count >= 0 &&
                  count <= 1024 &&
                  entries.length === count &&
                  count === expectedCount &&
                  entries.length === expectedEntries.length,
                'actual current counted NPC inventory required',
              )
              const seen = new Set<string>(),
                parts: unknown[] = []
              let total = 0
              for (let index = 0; index < count; index++) {
                const entry = entries[index],
                  id = ownField(entry, 'id')
                check(
                  typeof id === 'string' &&
                    !seen.has(id) &&
                    ownField(entry, 'slot') === index &&
                    id === ownField(expectedEntries[index], 'id') &&
                    index === ownField(expectedEntries[index], 'slot'),
                  'dense current NPC inventory required',
                )
                seen.add(id)
                const view = observe(raw, () => apply(itemView, ownership, [id, draft])) as ReturnType<
                  InventoryOwnership['itemView']
                >
                check(view, 'actual current item required')
                const entity = ownField(view, 'entity') as ItemEntity,
                  runtimeId = field(entity, 'id'),
                  part = field(entity, 'item')
                check(
                  entity instanceof Entity &&
                    !types.isProxy(entity) &&
                    typeof runtimeId === 'string' &&
                    field(entity, 'sourcePath') === id &&
                    field(entity, 'manager') === manager &&
                    field(entity, 'map') === map &&
                    ownField(view, 'destroyed') === false &&
                    ownField(view, 'parent') === actorId &&
                    ownField(view, 'map') === map &&
                    ownField(view, 'projectedInventory') === true,
                  'actual reciprocal same-world item required',
                )
                const location = ownField(view, 'invLocation')
                check(Number.isInteger(location) && typeof location === 'number', 'native item location required')
                const stamp = observe(raw, () => captureManagerSpatialAllocation(manager, entity as unknown as Entity))
                stamps.push([entity, stamp])
                const canonical =
                  candidateRecords.find(([key]) => key === id)?.[1] ?? itemRecords.find(([key]) => key === id)?.[1]
                check(canonical && ownField(canonical, 'entity') === entity, 'actual current item record required')
                readAuthorityRawPlanningRecord(raw, canonical)
                field(part, 'parent')
                field(part, 'invLocation')
                const base = field(entity, 'base'),
                  type = field(base, 'type')
                readAuthorityRawPlanningPoint(raw, field(base, 'location'))
                readAuthorityRawPlanningArray(raw, ownField(view, 'location'))
                const registered = registryMapGet(registry, runtimeId)
                if (type === 'Gold') {
                  const service = observe(raw, gold),
                    member = service
                      ? (observe(raw, () =>
                          apply(sourceMember, service, [entity]),
                        ) as OriginalGoldBirthSourceMember | null)
                      : null
                  observe(raw, () => assertOriginalGoldBirthSourceMember(member, entity))
                  check(service && member && member.active === true, 'actual active native Gold member required')
                  const currency = { entity, member, service, record: canonical }
                  currencies.push(currency)
                  if (registered === undefined) pendingGold(currency)
                  else check(registered === entity, 'current native Gold registry differs')
                } else check(registered === entity, 'current Source item registry differs')
                const value = observe(raw, () => weight(entity, raw))
                check(
                  value >= 0 && Number.isInteger(value) && total <= 0x7fffffff - value,
                  'current native carrying weight overflow',
                )
                total += value
                parts.push([id, index, runtimeId, field(base, 'prototype'), location, value])
              }
              return { weight: total, signature: JSON.stringify([count, parts]) }
            }
            const first = snapshot(),
              second = snapshot()
            check(
              first.weight === second.weight && first.signature === second.signature,
              'current NPC carrying image changed during query',
            )
            current(raw)
            check(apply(weakGet, candidates, [draft]) === candidate, 'current Ownership draft changed during query')
            for (const row of currencies)
              observe(raw, () => assertOriginalGoldBirthSourceMember(row.member, row.entity))
            for (const [entity, stamp] of stamps) {
              assertManagerSpatialAllocation(manager, stamp, entity)
              const registered = registryMapGet(registry, entity.id)
              if (registered === undefined) {
                const currency = currencies.find(row => row.entity === entity)
                check(currency, 'current carried allocation left its registry')
                pendingGold(currency)
              } else check(registered === entity, 'current carried allocation changed')
            }
            check(
              apply(weakGet, candidates, [draft]) === candidate,
              'current Ownership draft changed after Source closes',
            )
            for (const role of pendingRoles.values())
              check(
                apply(weakGet, role.drafts, [draft]) === role.currency,
                'pending Gold draft changed after Source closes',
              )
            assertAuthorityRawPlanningData(raw)
            const capacity = 4500
            return freeze({ weight: first.weight, capacity, encumbrance: encumbranceLevel(first.weight, capacity) })
          } finally {
            try {
              for (const [, stamp] of stamps) disposeManagerSpatialAllocation(manager, stamp)
            } finally {
              disposeAuthorityRawPlanningData(raw)
            }
          }
        })
      } finally {
        readingEncumbrance = false
      }
    },
    reviewedNativeKit(entity: ItemEntity): boolean {
      return review(undefined, raw => kit(entity, raw) !== null)
    },
    nativeKitWeight(entity: ItemEntity): number {
      return review(undefined, raw => {
        const source = kit(entity, raw)
        check(source, 'actual known Source healing kit required')
        return originalInventoryItemWeight({
          type: 'Generic',
          baseWeight: source.sourceWeight.base,
          effectiveMagicWeightAdjustment: 0,
          ammoQuantity: null,
        })
      })
    },
    validateOwnership(
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners?: ReadonlyMap<string, OwnerRecord>,
    ): void {
      apply(baseValidate, base, [snapshot, records, owners])
      review(undefined, raw => {
        const record = (owners ?? ownership.owners).get(actorId),
          row = snapshot.owners.find(row => row.id === actorId)
        check(
          record &&
            record.entity === actor &&
            record.component === actor.critter &&
            row &&
            row.inventoryIndex === row.items.length,
          'exact candidate Source NPC owner required',
        )
        const seen = new Set<string>()
        buildOriginalInventoryOccupancy(
          'Npc',
          row.items.map((entry, index) => {
            const item = records.get(entry.id),
              saved = snapshot.items.find(row => row.id === entry.id)
            check(
              !seen.has(entry.id) &&
                entry.slot === index &&
                item &&
                saved &&
                saved.parent === actorId &&
                !snapshot.destroyed.some(row => row.id === entry.id),
              'candidate native inventory is not reciprocal/dense',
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
    insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost {
      if (recipientId !== actorId)
        return apply(baseInsert, base, [itemId, recipientId, draft]) as OriginalInventoryInsertHost
      const inspect = <T>(body: (raw: AuthorityRawPlanningData) => T) => review(draft, body),
        incoming = () =>
          inspect(raw => {
            const view = observe(raw, () => apply(itemView, ownership, [itemId, draft])) as ReturnType<
              InventoryOwnership['itemView']
            >
            check(
              view && !view.destroyed && view.entity.base.type === 'Gold' && view.entity.base.prototype === 9076,
              'incoming actual Gold9076 required',
            )
            goldShape(view.entity, raw)
            return view
          }),
        entries = () =>
          inspect(raw => {
            observe(raw, () => apply(validateInventory, ownership, []))
            const view = observe(raw, () => apply(ownerView, ownership, [actorId, draft])) as ReturnType<
              InventoryOwnership['inventoryOwnerView']
            >
            check(
              view.entity === actor &&
                Number.isInteger(view.inventoryIndex) &&
                view.inventoryIndex >= 0 &&
                view.inventoryIndex <= 1024 &&
                view.entries.length === view.inventoryIndex,
              'current native counted NPC inventory differs',
            )
            return view.entries
          }),
        view = (id: string) =>
          inspect(raw => {
            const value = observe(raw, () => apply(itemView, ownership, [id, draft])) as ReturnType<
              InventoryOwnership['itemView']
            >
            check(
              value && !value.destroyed && value.parent === actorId && value.map === map && value.projectedInventory,
              'current reciprocal NPC item differs',
            )
            return value
          }),
        unavailable = (name: string): never => fail('ordinary NPC Gold insertion does not read ' + name)
      incoming()
      return freeze({
        itemId,
        itemType: 'Gold' as const,
        holderType: 'Npc' as const,
        keyRingPresent: () => unavailable('a KeyRing'),
        readCurrentWeight: () =>
          inspect(raw => {
            let total = 0
            for (const entry of entries()) total += weight(view(entry.id).entity, raw)
            check(Number.isSafeInteger(total) && total >= 0 && total <= 0x7fffffff, 'current native weight overflow')
            return total
          }),
        readIncomingWeight: () => {
          incoming()
          return 0
        },
        readCarryCapacity: () => inspect(() => 4500),
        readMagicTechComplexity: () =>
          inspect(raw => {
            const value = incoming()
            check(startup.templates.gold.fields.ITEM_MAGIC_TECH_COMPLEXITY === 0, 'Source Gold complexity must be0')
            goldShape(value.entity, raw)
            return 0
          }),
        readBackgroundId: () => unavailable('a PC background'),
        findMatchingStack: () => {
          incoming()
          return (
            entries().find(
              entry =>
                entry.id !== itemId &&
                view(entry.id).entity.base.type === 'Gold' &&
                view(entry.id).entity.base.prototype === 9076,
            )?.id ?? null
          )
        },
        readEntries: () =>
          entries().map(entry => ({
            id: entry.id,
            inventoryLocation: view(entry.id).invLocation,
            footprint: () => inspect(raw => shape(view(entry.id).entity, raw)),
          })),
        readIncomingFootprint: () => inspect(raw => goldShape(incoming().entity, raw)),
      })
    },
    stageNpcCheckWield(id: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
      if (id !== actorId) {
        apply(baseWield, base, [id, draft, invocation])
        return
      }
      review(draft, raw => {
        observe(raw, () => apply(socialBindings, social, [catalog, map, player]))
        observe(raw, () => apply(stageWield, social, [id, draft]))
      })
    },
  })
}
