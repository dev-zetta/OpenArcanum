import { merchantSourceWorld, reviewItemSpellOrigin, reviewItemSpellProof } from '../OriginalMerchantInventoryHost'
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
import type OriginalMerchantInventoryHost from '../OriginalMerchantInventoryHost'


export interface OriginalItemSpellSource extends OriginalItemSpellFields {
  readonly profile: 'original-item-spell-source-v1'
  readonly version: 1
  /** Current source membership only. A deferred invocation must separately
   * authenticate its detached capture before consuming the source object. */
  validate(): void
}
export interface OriginalItemSpellOrigin {
  readonly profile: 'original-item-spell-origin-v1'
  readonly version: 1
}
export type SpellOriginReference = Pick<
  AuthorityRuntimeReferenceRow,
  'key' | 'incarnation' | 'memberKey' | 'originKind' | 'originKey' | 'sourceRowKey' | 'type' | 'prototypeId' | 'handle'
>
export interface OriginalItemSpellOriginSnapshot {
  readonly profile: 'original-item-spell-origin-v1'
  readonly version: 1
  readonly kind: 'fixed' | 'item-birth'
  readonly sourceId: string
  readonly catalogIdentity: string
  readonly reference: SpellOriginReference
  readonly birth: ItemBirth | null
}
export interface OriginalItemSpellOriginContext {
  readonly references: AuthorityRuntimeReferences
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly universe?: GoldOwnershipUniverse
  readonly phase: AuthorityRuntimeReferenceCandidatePhase
}
export interface OriginalItemSpellOriginReading {
  readonly snapshot: OriginalItemSpellOriginSnapshot
  readonly facts: OriginalItemSpellFields
}
export interface ItemSpellOriginProof extends ItemSpellPrototypeProof {
  readonly owner: WeakRef<OriginalMerchantInventoryHost>
  readonly references: WeakRef<AuthorityRuntimeReferences>
  readonly manager: WeakRef<Manager>
  readonly snapshot: OriginalItemSpellOriginSnapshot
  readonly facts: OriginalItemSpellFields
}
export const itemSpellOrigins = new WeakMap<object, ItemSpellOriginProof>()
export const referenceHandle = AuthorityRuntimeReferences.prototype.handleFor
export const referenceRow = AuthorityRuntimeReferences.prototype.allocationRow
/** Historical source data only. It neither revives the item nor grants Use.
 * A candidate context is required before restore installs; the default reader
 * reviews the current allocation table, so publication does not expire it. */
export function readOriginalItemSpellOrigin(
  value: unknown,
  host: OriginalMerchantInventoryHost,
  context?: OriginalItemSpellOriginContext,
): OriginalItemSpellOriginReading {
  const proof = value && typeof value === 'object' ? itemSpellOrigins.get(value) : undefined
  check(proof && proof.owner.deref() === host, 'genuine item-spell historical origin required')
  reviewItemSpellOrigin.call(host, proof, context)
  return Object.freeze({ snapshot: proof.snapshot, facts: proof.facts })
}
export interface ItemSpellPrototypeProof {
  readonly prototype: WeakRef<Entity>
  readonly prototypeComponents: WeakRef<Entity['components']>
  readonly prototypeTokens: readonly Entity['components'][number][]
  readonly prototypeFields: readonly {
    readonly key: string
    readonly component: WeakRef<object>
    readonly raw: unknown
    readonly semantic: unknown
  }[]
}
export interface ItemSpellProof extends ItemSpellPrototypeProof {
  readonly owner: WeakRef<OriginalMerchantInventoryHost>
  readonly entity: WeakRef<ItemEntity>
  readonly source: WeakRef<SourceItem>
  readonly universe?: WeakRef<GoldOwnershipUniverse>
  readonly records: WeakRef<ReadonlyMap<string, ItemRecord>>
  readonly declaration?: WeakRef<OriginalItemBirthSourceMember['declaration']>
  readonly template?: WeakRef<OriginalInventoryRecipeTemplate>
  readonly lease?: EntityAllocationLease
  readonly facts: OriginalItemSpellFields
}
export const itemSpellHosts = new WeakSet<object>()
export const itemSpellProofs = new WeakMap<object, ItemSpellProof>()
export const allocationLease = Manager.prototype.captureEntityAllocation
export const setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!
/** A copied DTO or validate callback cannot mint this source capability. */
export function readOriginalItemSpellSource(
  value: unknown,
  entity?: ItemEntity,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalItemSpellFields {
  const proof = value && typeof value === 'object' ? itemSpellProofs.get(value) : undefined
  check(proof, 'genuine item-spell source proof required')
  check(entity === undefined || proof.entity.deref() === entity, 'item-spell proof belongs to another allocation')
  const owner = proof.owner.deref()
  check(owner, 'item-spell source host expired')
  try {
    reviewItemSpellProof.call(owner, proof, metadataFence)
  } catch (error) {
    itemSpellProofs.delete(value as object)
    throw error
  }
  return proof.facts
}

/** Optional extra operand fence. It grants no Source membership and cannot
 * substitute a provider return; the actual body must execute exactly once. */
export type OriginalInventoryMetadataFence = <T>(supplier: () => T) => T
export function inventoryMetadataProvider<T>(review: OriginalInventoryMetadataFence, body: () => T): T {
  check(typeof review === 'function', 'synchronous inventory metadata fence required')
  let active = true,
    called = false,
    duplicate = false,
    failed = false,
    fault: unknown,
    result: T | undefined
  try {
    review(() => {
      if (!active || called) {
        duplicate = true
        check(false, 'inventory metadata supplier must execute exactly once synchronously')
      }
      called = true
      try {
        result = body()
        return result
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    })
  } finally {
    active = false
  }
  // A real review fault (including its independent closing errors) propagates
  // before these checks. Only a swallowed body error reaches failed below.
  check(called && !duplicate, 'inventory metadata supplier must execute exactly once synchronously')
  if (failed) throw fault
  return result as T
}
export const inventoryMetadataDescriptor = Object.getOwnPropertyDescriptor,
  inventoryMetadataOwn = Object.hasOwn,
  inventoryMetadataIsProxy = types.isProxy
export function inventoryMetadataCall(
  review: OriginalInventoryMetadataFence,
  receiver: unknown,
  key: PropertyKey,
  args: readonly unknown[],
  optional = false,
): any {
  check(
    receiver && typeof receiver === 'object' && !inventoryMetadataIsProxy(receiver),
    'inventory metadata provider receiver must be actual DATA',
  )
  const d = inventoryMetadataDescriptor(receiver, key)
  if (!d && optional) return undefined
  check(d && inventoryMetadataOwn(d, 'value'), 'inventory metadata provider must be own DATA: ' + String(key))
  const fn = d.value
  if (fn === undefined && optional) return undefined
  check(typeof fn === 'function', 'inventory metadata provider must be callable: ' + String(key))
  return inventoryMetadataProvider(review, () => inventorySourceApply(fn, receiver, args))
}
export function inventoryMetadataCurrent(review: OriginalInventoryMetadataFence, member: OriginalItemBirthSourceMember): void {
  const d = inventoryMetadataDescriptor(member, 'assertCurrent')
  check(
    d && inventoryMetadataOwn(d, 'value') && typeof d.value === 'function',
    'inventory Source current assertion must be own DATA',
  )
  inventoryMetadataProvider(review, () => assertCurrent(member))
}

/** Source data only, freshly joined to the actual ItemSpellProof. A returned
 * DTO grants no item, holder, grid, equipment or transfer capability. */
export interface OriginalOrdinaryInventorySourceFacts {
  readonly type: 'Food' | 'Generic' | 'Written'
  readonly prototypeId: number
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly raw: RawEntityDocument
  readonly inventoryAid: number
}
export const inventorySourceApply = Reflect.apply,
  inventorySourceFreeze = Object.freeze,
  inventorySourceDefine = Object.defineProperty,
  inventorySourceIterator = Array.prototype[Symbol.iterator],
  inventorySourceIteratorKey = Symbol.iterator,
  InventorySourceAggregateError = AggregateError
export function inventorySourceFaults(first: unknown, second: unknown): AggregateError {
  const values = [first, second]
  inventorySourceDefine(values, inventorySourceIteratorKey, {
    __proto__: null,
    value: inventorySourceIterator,
  } as PropertyDescriptor)
  return new InventorySourceAggregateError(values, 'Item inventory Source provider and closing DATA review failed')
}
/** Keep the genuine proof review. Read and witness defining source DATA first,
 * so a callback cannot repair changed geometry before the closing read. Born
 * geometry must be the actual branded template's exact immutable members. */
export function ordinaryInventorySource<T>(
  value: unknown,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  project: (source: SourceItem) => T,
  metadataFence?: OriginalInventoryMetadataFence,
): T {
  const proof = value && typeof value === 'object' ? itemSpellProofs.get(value) : undefined
  check(proof && proof.entity.deref() === entity, 'genuine allocation-bound item inventory Source proof required')
  const owner = proof.owner.deref(),
    source = proof.source.deref()
  check(owner && source, 'item inventory Source host or data expired')
  inventorySourceApply(merchantSourceWorld, owner, [ownership])
  const recipe = createAuthorityRawPlanningData(),
    field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key)
  let result: T | undefined,
    failed = false,
    fault: unknown
  try {
    try {
      const type = field(source, 'type'),
        prototypeId = field(source, 'prototypeId'),
        fields = field(source, 'fields'),
        raw = field(source, 'raw'),
        art = field(source, 'inventoryArt'),
        shape = field(source, 'footprint'),
        weight = field(source, 'weight')
      check(
        type === 'Food' || type === 'Generic' || type === 'Written',
        'ordinary inventory Source requires Food/Generic/Written',
      )
      check(
        type === field(field(entity, 'base'), 'type') && prototypeId === field(field(entity, 'base'), 'prototype'),
        'inventory Source allocation type/prototype differs',
      )
      readAuthorityRawPlanningRecord(recipe, fields)
      for (const key of ['rawId', 'sourceEntry', 'sha256', 'rotation', 'frame', 'width', 'height']) field(art, key)
      for (const key of ['columns', 'rows']) field(shape, key)
      for (const key of ['base', 'magicAdjustment']) field(weight, key)
      field(source, 'slots')
      field(source, 'sourceFlags')
      const template = proof.template?.deref()
      if (proof.template) {
        check(template, 'born inventory Source template expired')
        assertOriginalInventoryRecipeTemplate(template)
        check(
          fields === field(template, 'fields') &&
            raw === field(template, 'sourceRaw') &&
            art === field(template, 'inventoryArt') &&
            shape === field(template, 'footprint') &&
            weight === field(template, 'weight') &&
            type === field(template, 'type') &&
            prototypeId === field(template, 'prototypeId'),
          'born inventory geometry/source differs from actual branded template',
        )
      }
      readOriginalItemSpellSource(value, entity, metadataFence)
      check(
        itemSpellProofs.get(value as object) === proof &&
          proof.source.deref() === source &&
          proof.owner.deref() === owner,
        'item inventory Source proof changed during review',
      )
      inventorySourceApply(merchantSourceWorld, owner, [ownership])
      assertAuthorityRawPlanningData(recipe)
      result = project(source)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      assertAuthorityRawPlanningData(recipe)
    } catch (error) {
      if (failed) throw inventorySourceFaults(fault, error)
      throw error
    }
    if (failed) throw fault
    return result as T
  } finally {
    disposeAuthorityRawPlanningData(recipe)
  }
}
/** Actual source fields for the same Equipment owner to review newly acquired
 * ordinary items. Mutable flags and holder facts are reviewed by that owner. */
export function readOriginalOrdinaryInventorySourceFacts(
  value: unknown,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalOrdinaryInventorySourceFacts {
  return ordinaryInventorySource(
    value,
    entity,
    ownership,
    source => {
      const aid = source.fields.ITEM_INV_AID
      check(
        typeof aid === 'number' && Number.isInteger(aid) && aid >= -0x80000000 && aid <= 0xffffffff,
        'explicit native inventory AID required',
      )
      return inventorySourceFreeze({
        type: source.type as OriginalOrdinaryInventorySourceFacts['type'],
        prototypeId: source.prototypeId,
        fields: source.fields,
        raw: source.raw,
        inventoryAid: aid >>> 0,
      })
    },
    metadataFence,
  )
}
/** Use actual ITEM_INV_AID artwork dimensions, never ground ART or guessed1x1.
 * Geometry is rejoined on every call; copying the returned DTO grants nothing. */
export function readOriginalOrdinaryInventoryFootprint(
  value: unknown,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalInventoryFootprint {
  return ordinaryInventorySource(
    value,
    entity,
    ownership,
    source => {
      const art = source.inventoryArt,
        aid = source.fields.ITEM_INV_AID,
        expected = originalInventoryFootprint(art)
      check(
        typeof aid === 'number' &&
          Number.isInteger(aid) &&
          aid >= -0x80000000 &&
          aid <= 0xffffffff &&
          aid >>> 0 === art.rawId &&
          art.rotation === 0 &&
          art.frame === 0 &&
          source.footprint.columns === expected.columns &&
          source.footprint.rows === expected.rows,
        'inventory ART/footprint differs from actual Source frame',
      )
      return inventorySourceFreeze({ columns: expected.columns, rows: expected.rows })
    },
    metadataFence,
  )
}

export interface OriginalMerchantInventoryHostOptions {
  readonly content: OriginalMerchantInventoryContent
  readonly generator: OriginalGeneratorsContent
  readonly startup: OriginalStartupContent
  readonly ownership: InventoryOwnership
  /** Fixed-Key lifecycle metadata grants no merchant membership or offer. */
  readonly capturedFixedKeys?: CapturedOriginalKeyLifecycle
  fixedDaggerSource?(entity: ItemEntity): OriginalFixedDaggerInventorySource | undefined
  /** Development Source profile opt-in only. The complete private initial
   * Generator/allocation proof, never this flag, authorizes seed membership. */
  readonly initialSeedSource?: true
  gold(): AuthorityGold | null
  /** Locates the real metadata owner after initial Source admission. The
   * defining private-brand readers, not this callback, authorize projections. */
  ammoOwner?(): AuthorityAmmo | null
  sourceMember(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalNpcSourceMember | null
  itemSourceMember?(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalItemBirthSourceMember | null
  /** Genuine retained declaration capability, independently of live Use. */
  itemSourceHistory?(id: string, universe?: GoldOwnershipUniverse): OriginalItemBirthHistory | null
  pcCarryCapacity(): number | null
  npcCarryCapacity(entity: AuthorityEntity): number
  stageNpcCheckWield(id: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}
/** Private immutable source facts, never a public item or transfer capability.
 * Startup Gold keeps its existing smaller ART proof; missing source-entry
 * metadata is not invented or borrowed from another source item. */
export interface SourceBrowseItem {
  readonly id: string
  readonly type: OriginalInventoryItemType
  readonly prototypeId: number
  readonly inventoryLocation: number
  readonly footprint: OriginalInventoryFootprint
  readonly identified: boolean
  readonly inventoryArt: OriginalMerchantInventoryItem['inventoryArt'] | OriginalStartingInventoryArtProof
  readonly quantity?: number
}
/** Fresh private source DATA for native inventory adapters. This does not
 * grant an allocation, owner, transfer or source identity to a caller. */
export interface NativeInventoryItemSource {
  readonly type: OriginalInventoryItemType
  readonly prototypeId: number
  readonly footprint: OriginalInventoryFootprint
  readonly magicTechComplexity: number
}
export interface NativeAmmunitionWeaponSource {
  readonly ammoType: number
  readonly consumption: number
}
export interface NativeItemDecaySource {
  readonly itemFlags: number
}
export interface OriginalFixedDaggerInventorySource extends NativeInventoryItemSource, NativeItemDecaySource {
  readonly type: 'Weapon'
  readonly weight: number
}
export interface SourceSaleItemFacts extends OriginalBarterItemFacts {
  readonly basicPrototypeId: number
  readonly currentAid: number
  readonly hpMaximum: number
  readonly hpCurrent: number
}
export interface FixedItem {
  readonly source: OriginalMerchantInventoryItem
  readonly entity: ItemEntity
  readonly runtimeId: string
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly prototype: unknown
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly Readonly<{ key: string; value: unknown }>[]
  readonly lease?: EntityAllocationLease
}
export interface FixedStock {
  readonly entity: AuthorityEntity
  readonly runtimeId: string
  readonly base: AuthorityEntity['base']
  readonly container: NonNullable<AuthorityEntity['container']>
  readonly map: AuthorityEntity['map']
  readonly mapId: AuthorityEntity['map']['id']
  readonly manager: AuthorityEntity['map']['entityManager']
  readonly prototype: unknown
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly Readonly<{ key: string; value: unknown }>[]
}
export interface SelectedInventory {
  readonly owner: AuthorityEntity
  readonly map: AuthorityEntity['map']
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number] | null
  readonly items: readonly Readonly<{ entity: ItemEntity; facts: SourceBrowseItem }>[]
}
/** The initial Generator partition is distinct from the28 stock entries and
 * from future CopyEcs members. Only actual registered allocations can enter. */
export interface SeededItem extends FixedItem {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly lease: EntityAllocationLease
  readonly canonical: ItemSpellPrototypeProof
}
export interface SeededOwner {
  readonly record: OwnerRecord
  readonly entity: AuthorityEntity
  readonly runtimeId: string
  readonly base: AuthorityEntity['base']
  readonly critter: AuthorityEntity['critter']
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly prototype: unknown
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly Readonly<{ key: string; value: unknown }>[]
  readonly lease: EntityAllocationLease
}
/** Internal read-only Source record basis. Copying this data grants no
 * permission; the public weapon facet independently joins live References. */
export interface OriginalMerchantWeaponAttackRecord {
  readonly sourceId: string
  readonly prototypeId: number
  readonly contentIdentity: string
  readonly sourceSha256: string
  readonly prototypeSha256: string
  readonly fields: OriginalMerchantInventoryItem['fields']
  readonly raw: OriginalMerchantInventoryItem['raw']
}
export type SourceItem = Pick<
  OriginalMerchantInventoryItem,
  | 'type'
  | 'prototypeId'
  | 'fields'
  | 'raw'
  | 'slots'
  | 'sourceFlags'
  | 'inventoryArt'
  | 'footprint'
  | 'weight'
  | 'barter'
  | 'sale'
>
export type CommonItemSource = SourceItem | OriginalKeyLifecycleItem
export interface InventoryPins {
  readonly checks: (() => void)[]
  readonly fixedKeys: Set<string>
  closed: boolean
}
export function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant inventory host: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_MERCHANT_INVENTORY',
  })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export const same = (a: unknown, b: unknown): boolean => isDeepStrictEqual(a, b)
/** Expected documents remain detached and mutable. Only private byte-backed,
 * loader-branded immutable JSON sources can reuse serialization work. No live
 * entity, Source verdict, allocation lease or ownership state enters this cache. */
export const merchantSourceCopyCounts = { registered: 0, nativeCopies: 0, fallbacks: 0 }
export const merchantSourceBytes = new WeakMap<object, Uint8Array>(),
  merchantSourceApply = Reflect.apply,
  merchantSourceFreeze = Object.freeze,
  merchantSourceWeakGet = WeakMap.prototype.get,
  merchantSourceWeakSet = WeakMap.prototype.set,
  merchantSourceDescriptor = Object.getOwnPropertyDescriptor,
  merchantSourceKeys = Reflect.ownKeys,
  merchantSourcePrototype = Object.getPrototypeOf,
  merchantSourceFrozen = Object.isFrozen,
  merchantSourceIsArray = Array.isArray,
  merchantSourceIsProxy = types.isProxy,
  merchantSourceHasOwn = Object.hasOwn,
  merchantSourceFinite = Number.isFinite,
  merchantSourceSafeInteger = Number.isSafeInteger,
  merchantSourceString = String,
  merchantSourceOrdinaryPrototype = Object.prototype,
  merchantSourceArrayPrototype = Array.prototype,
  merchantSourceCloneDescriptor = merchantSourceDescriptor(globalThis, 'structuredClone'),
  merchantSourceClone =
    merchantSourceCloneDescriptor &&
    merchantSourceHasOwn(merchantSourceCloneDescriptor, 'value') &&
    typeof merchantSourceCloneDescriptor.value === 'function'
      ? merchantSourceCloneDescriptor.value
      : undefined,
  merchantSourceSerializer = Serializer,
  merchantSourceDeserializer = Deserializer,
  merchantSourceReaderPrototype = Deserializer.prototype,
  merchantSourceWriteHeader = Serializer.prototype.writeHeader,
  merchantSourceWriteValue = Serializer.prototype.writeValue,
  merchantSourceRelease = Serializer.prototype.releaseBuffer,
  merchantSourceReadHeader = Deserializer.prototype.readHeader,
  merchantSourceReadValue = Deserializer.prototype.readValue,
  merchantSourceSet = Set,
  merchantSourceSetHas = Set.prototype.has,
  merchantSourceSetAdd = Set.prototype.add,
  merchantSourceSetDelete = Set.prototype.delete
export function immutableMerchantJson(
  value: unknown,
  ancestors: Set<object>,
  budget: { remaining: number; bytes: number },
  depth = 0,
): boolean {
  if (--budget.remaining < 0 || (budget.bytes -= 16) < 0 || depth > 32) return false
  if (typeof value === 'string') return (budget.bytes -= value.length * 3) >= 0
  if (value === null || typeof value === 'boolean') return true
  if (typeof value === 'number') return merchantSourceFinite(value)
  if (
    !value ||
    typeof value !== 'object' ||
    merchantSourceIsProxy(value) ||
    !merchantSourceFrozen(value) ||
    merchantSourceApply(merchantSourceSetHas, ancestors, [value])
  )
    return false
  const array = merchantSourceIsArray(value),
    prototype = merchantSourcePrototype(value),
    keys = merchantSourceKeys(value)
  if (prototype !== (array ? merchantSourceArrayPrototype : merchantSourceOrdinaryPrototype)) return false
  const length = array ? merchantSourceDescriptor(value, 'length') : undefined
  if (
    array &&
    (!length ||
      !merchantSourceHasOwn(length, 'value') ||
      !merchantSourceSafeInteger(length.value) ||
      length.value < 0 ||
      length.value > 65536 ||
      length.writable ||
      length.configurable ||
      length.enumerable ||
      keys.length !== length.value + 1)
  )
    return false
  merchantSourceApply(merchantSourceSetAdd, ancestors, [value])
  try {
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index]!
      if (array && key === 'length') continue
      if (
        typeof key !== 'string' ||
        (budget.bytes -= key.length * 3 + 16) < 0 ||
        (array && key !== merchantSourceString(index))
      )
        return false
      const field = merchantSourceDescriptor(value, key)
      if (
        !field ||
        !merchantSourceHasOwn(field, 'value') ||
        field.writable ||
        field.configurable ||
        !field.enumerable ||
        !immutableMerchantJson(field.value, ancestors, budget, depth + 1)
      )
        return false
    }
    return true
  } finally {
    merchantSourceApply(merchantSourceSetDelete, ancestors, [value])
  }
}
export function enrollImmutableMerchantSourceDocuments(content: OriginalMerchantInventoryContent): void {
  assertOriginalMerchantInventoryContent(content)
  const enroll = (raw: RawEntityDocument) => {
    if (
      merchantSourceApply(merchantSourceWeakGet, merchantSourceBytes, [raw]) ||
      !immutableMerchantJson(raw, new merchantSourceSet(), { remaining: 65536, bytes: 128 * 1024 })
    )
      return
    // Native base classes and defining methods avoid mutable DefaultSerializer
    // JavaScript dispatch. JSON admission excludes every host-object callback.
    const writer = new merchantSourceSerializer()
    merchantSourceApply(merchantSourceWriteHeader, writer, [])
    merchantSourceApply(merchantSourceWriteValue, writer, [raw])
    merchantSourceApply(merchantSourceWeakSet, merchantSourceBytes, [
      raw,
      merchantSourceApply(merchantSourceRelease, writer, []),
    ])
    merchantSourceCopyCounts.registered++
  }
  enroll(content.stockRaw)
  for (let index = 0; index < content.fixedItems.length; index++) enroll(content.fixedItems[index]!.raw)
  for (let index = 0; index < content.copiedItems.length; index++) enroll(content.copiedItems[index]!.raw)
}
export function nativeMerchantCloneSelected(selected: typeof structuredClone): boolean {
  const descriptor = merchantSourceDescriptor(globalThis, 'structuredClone'),
    before = merchantSourceCloneDescriptor
  return (
    !!merchantSourceClone &&
    selected === merchantSourceClone &&
    !!descriptor &&
    !!before &&
    merchantSourceHasOwn(descriptor, 'value') &&
    descriptor.value === before.value &&
    descriptor.writable === before.writable &&
    descriptor.configurable === before.configurable &&
    descriptor.enumerable === before.enumerable &&
    merchantSourcePrototype(merchantSourceReaderPrototype) === merchantSourceOrdinaryPrototype &&
    merchantSourcePrototype(merchantSourceOrdinaryPrototype) === null &&
    !merchantSourceDescriptor(merchantSourceReaderPrototype, 'buffer') &&
    !merchantSourceDescriptor(merchantSourceOrdinaryPrototype, 'buffer')
  )
}
export function cloneImmutableSourceDocument(selected: typeof structuredClone, raw: RawEntityDocument): RawEntityDocument {
  const bytes =
    raw && typeof raw === 'object'
      ? (merchantSourceApply(merchantSourceWeakGet, merchantSourceBytes, [raw]) as Uint8Array | undefined)
      : undefined
  if (!bytes || !nativeMerchantCloneSelected(selected)) {
    merchantSourceCopyCounts.fallbacks++
    return selected(raw)
  }
  // The native constructor performs ordinary this.buffer=bytes. Keep that
  // exact inherited assignment callback-free before private bytes are passed.
  const reader = new merchantSourceDeserializer(bytes)
  merchantSourceApply(merchantSourceReadHeader, reader, [])
  const result = merchantSourceApply(merchantSourceReadValue, reader, []) as RawEntityDocument
  merchantSourceCopyCounts.nativeCopies++
  return result
}
/** Process-local immutable-template copy counts only; no Source permission,
 * live document, path, allocation, world or private bytes are returned. */
export function readOriginalMerchantSourceCopyDiagnostics(): Readonly<{
  registered: number
  nativeCopies: number
  fallbacks: number
}> {
  return merchantSourceFreeze({
    registered: merchantSourceCopyCounts.registered,
    nativeCopies: merchantSourceCopyCounts.nativeCopies,
    fallbacks: merchantSourceCopyCounts.fallbacks,
  })
}
export const nativeTypes = new Set(['Food', 'Generic', 'Written'])
export const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')
/** Source-facing serialized keys include inherited prototype data. A complete
 * byte-backed projection must not gain additional fields through a proxy. */
export function exactSource(actual: unknown, expected: unknown): boolean {
  if (actual === expected && (actual === null || typeof actual !== 'object')) return true
  if (Array.isArray(expected)) {
    if (actual && typeof actual === 'object') {
      const set = Reflect.get(actual, '_set')
      if (set instanceof Set) {
        if (set.size !== expected.length) return false
        let idx = 0
        for (const value of set) if (value !== expected[idx++]) return false
        return true
      }
      if (
        expected.length === 2 &&
        typeof expected[0] === 'number' &&
        typeof expected[1] === 'number' &&
        'x' in actual &&
        'y' in actual
      ) {
        if (Reflect.get(actual, 'x') !== expected[0] || Reflect.get(actual, 'y') !== expected[1]) return false
        const keys = Object.keys(actual)
        for (let i = 0; i < keys.length; i++) {
          const key = keys[i]!
          if (!sourceKey(key)) continue
          if (key !== 'x' && key !== 'y' && !(key === 'observers' && Reflect.get(actual, key) === undefined))
            return false
        }
        return true
      }
    }
    if (!Array.isArray(actual) || actual.length !== expected.length) return false
    for (let i = 0; i < expected.length; i++) if (!exactSource(actual[i], expected[i])) return false
    return true
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false
    const actualKeys = Object.keys(actual)
    for (let i = 0; i < actualKeys.length; i++) {
      const key = actualKeys[i]!
      if (!sourceKey(key) || Object.hasOwn(expected, key)) continue
      const val = Reflect.get(actual, key)
      if (val === undefined) continue
      if (key !== 'flags' || !val || typeof val !== 'object') return false
      const flagSet = Reflect.get(val, '_set')
      if (!(flagSet instanceof Set) || flagSet.size !== 0) return false
    }
    const inherited = Reflect.get(actual, '_prototype')
    const data = inherited && typeof inherited === 'object' ? Reflect.get(inherited, '_originalData') : undefined
    if (data && typeof data === 'object') {
      const dataKeys = Object.keys(data)
      for (let i = 0; i < dataKeys.length; i++) {
        const key = dataKeys[i]!
        if (!sourceKey(key) || Object.hasOwn(expected, key) || Object.hasOwn(actual, key)) continue
        const val = Reflect.get(actual, key)
        if (val === undefined) continue
        if (key !== 'flags' || !val || typeof val !== 'object') return false
        const flagSet = Reflect.get(val, '_set')
        if (!(flagSet instanceof Set) || flagSet.size !== 0) return false
      }
    }
    for (const key in expected) {
      if (!Object.hasOwn(expected, key)) continue
      if (!exactSource(Reflect.get(actual, key), (expected as Record<string, unknown>)[key])) return false
    }
    return true
  }
  return actual === expected
}
// Initial actor source includes typed runtime bookkeeping that items do not
// own. Admit only the actual empty defining constructor state; this check does
// not freeze or subsequently reinterpret the actor's AI/movement runtime.
export const seedWaypointPlain = WaypointList.prototype.toPlainObject,
  seedWaypointDescriptor = Object.getOwnPropertyDescriptor(WaypointList.prototype, 'toPlainObject')!,
  seedProxyTarget = readPrototypeNativeComponentGetTarget,
  seedDescriptor = Object.getOwnPropertyDescriptor,
  seedOwn = Object.hasOwn,
  seedApply = Reflect.apply,
  seedMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  seedArrayIterator = Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator)!,
  seedIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  seedIteratorNext = Object.getOwnPropertyDescriptor(seedIteratorPrototype, 'next')!
export function seedData(value: object, key: PropertyKey): unknown {
  const d = seedDescriptor(value, key)
  return d && seedOwn(d, 'value') ? d.value : undefined
}
export function seedEmptyArray(value: unknown): value is unknown[] {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    Array.isArray(value) &&
    Object.getPrototypeOf(value) === Array.prototype &&
    Reflect.ownKeys(value).length === 1 &&
    seedData(value, 'length') === 0
  )
}
export function seedEmptyMap(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Map.prototype &&
    Reflect.ownKeys(value).length === 0 &&
    seedApply(seedMapSize, value, []) === 0
  )
}
export function seedEmptyRuntimeRecord(value: unknown, events = false): boolean {
  if (!value || typeof value !== 'object' || types.isProxy(value) || Reflect.ownKeys(value).length !== 0) return false
  const prototype = Object.getPrototypeOf(value)
  return events
    ? !!prototype &&
        !types.isProxy(prototype) &&
        Reflect.ownKeys(prototype).length === 0 &&
        Object.getPrototypeOf(prototype) === null
    : prototype === Object.prototype
}
export function seedEmptyMovement(value: unknown): boolean {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== MovementPath.prototype
  )
    return false
  const allowed = [
    'waypoints',
    'currentIndex',
    'waypointElapsed',
    'movedDistance',
    'nextTo',
    'directionName',
    'velocity',
  ]
  return (
    Reflect.ownKeys(value).every(
      key =>
        typeof key === 'string' &&
        allowed.includes(key) &&
        !!seedDescriptor(value, key) &&
        seedOwn(seedDescriptor(value, key)!, 'value'),
    ) &&
    seedEmptyArray(seedData(value, 'waypoints')) &&
    ['currentIndex', 'waypointElapsed', 'movedDistance'].every(key => seedData(value, key) === 0) &&
    seedData(value, 'nextTo') === false &&
    seedData(value, 'directionName') === null &&
    seedData(value, 'velocity') === undefined
  )
}
export function seedEmptyAi(value: unknown): boolean {
  if (!value || typeof value !== 'object' || types.isProxy(value) || Object.getPrototypeOf(value) !== AiState.prototype)
    return false
  const keys = ['_events', '_eventsCount', '_queue', 'counter', 'actions', 'timestamps']
  return (
    Reflect.ownKeys(value).length === keys.length &&
    Reflect.ownKeys(value).every(key => typeof key === 'string' && keys.includes(key)) &&
    seedData(value, 'counter') === 0 &&
    seedData(value, '_eventsCount') === 0 &&
    seedEmptyMap(seedData(value, 'actions')) &&
    seedEmptyMap(seedData(value, 'timestamps')) &&
    seedEmptyRuntimeRecord(seedData(value, '_events'), true) &&
    seedEmptyRuntimeRecord(seedData(value, '_queue'))
  )
}
export function seedEmptyWaypoints(value: unknown, expected: unknown): boolean {
  if (!Array.isArray(expected) || expected.length !== 0 || !value || typeof value !== 'object') return false
  const native = seedProxyTarget(value),
    target = native ?? value
  if (
    types.isProxy(target) ||
    Object.getPrototypeOf(target) !== WaypointList.prototype ||
    seedDescriptor(target, 'toPlainObject') ||
    !seedEmptyArray(seedData(target, 'waypoints')) ||
    !same(seedDescriptor(WaypointList.prototype, 'toPlainObject'), seedWaypointDescriptor) ||
    !same(seedDescriptor(Array.prototype, Symbol.iterator), seedArrayIterator) ||
    !same(seedDescriptor(seedIteratorPrototype, 'next'), seedIteratorNext)
  )
    return false
  // The defining serializer consumes the proved empty native backing array;
  // no caller-supplied method, waypoint getter, effect or RNG is invoked.
  return exactSource(seedApply(seedWaypointPlain, target, []), expected)
}
export function exactInitialSeedActorComponent(name: string, actual: unknown, expected: unknown): boolean {
  if (name !== 'Critter' && name !== 'Npc') return exactSource(actual, expected)
  if (!actual || typeof actual !== 'object' || !expected || typeof expected !== 'object' || Array.isArray(expected))
    return false
  const target = seedProxyTarget(actual) ?? actual
  if (types.isProxy(target)) return false
  const runtime = name === 'Critter' ? ['movementPath', 'aiState'] : ['currentWaypoint'],
    keys = Object.keys(expected),
    inherited = Reflect.get(actual, '_prototype'),
    data = inherited && typeof inherited === 'object' ? Reflect.get(inherited, '_originalData') : undefined,
    actualKeys = new Set([...Object.keys(actual), ...(data && typeof data === 'object' ? Object.keys(data) : [])])
  if (
    runtime.some(key => keys.includes(key)) ||
    [...actualKeys]
      .filter(sourceKey)
      .some(
        key =>
          !keys.includes(key) &&
          !runtime.includes(key) &&
          !(
            key === 'flags' &&
            Reflect.get(Reflect.get(actual, key), '_set') instanceof Set &&
            Reflect.get(Reflect.get(actual, key), '_set').size === 0
          ),
      )
  )
    return false
  if (
    name === 'Critter' &&
    (!seedEmptyMovement(seedData(target, 'movementPath')) || !seedEmptyAi(seedData(target, 'aiState')))
  )
    return false
  if (name === 'Npc' && seedData(target, 'currentWaypoint') !== null) return false
  return Object.entries(expected).every(([key, value]) =>
    name === 'Npc' && key === 'waypoints'
      ? seedEmptyWaypoints(Reflect.get(actual, key), value)
      : exactSource(Reflect.get(actual, key), value),
  )
}
export function assertCurrent(member: OriginalItemBirthSourceMember): void {
  check(typeof member.assertCurrent === 'function', 'born item has no current source witness')
  const result: unknown = member.assertCurrent()
  if (result && (typeof result === 'object' || typeof result === 'function'))
    void Promise.resolve(result).catch(() => {})
  check(result === undefined, 'born item source witness must be synchronous')
}
/** A PRO can omit native-null fields while its typed component still owns
 * constructor defaults. Pin those actual values separately from the serialized
 * source, without retaining component owners, observers or other world graphs. */
export function itemSpellSemanticSnapshot(component: object): unknown {
  const ancestors = new Set<object>()
  let budget = 16384
  const copy = (value: unknown, root = false, depth = 0): unknown => {
    check(--budget >= 0 && depth <= 32, 'canonical item-spell semantic snapshot exceeds bounds')
    if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean') return value
    if (typeof value === 'number') {
      check(Number.isFinite(value), 'canonical item-spell number is invalid')
      return value
    }
    check(
      typeof value === 'object' && !ancestors.has(value),
      'canonical item-spell semantic value is not detached data',
    )
    ancestors.add(value)
    try {
      if (value instanceof Flags) {
        const set = Object.getOwnPropertyDescriptor(value, '_set')
        check(
          set &&
            Object.hasOwn(set, 'value') &&
            set.value instanceof Set &&
            Object.keys(value).filter(sourceKey).length === 0,
          'canonical item-spell flags changed',
        )
        const size = setSize.call(set.value)
        check(size <= budget, 'canonical item-spell flags exceed bounds')
        budget -= size
        const result: string[] = []
        for (const flag of Set.prototype.values.call(set.value)) {
          check(typeof flag === 'string', 'canonical item-spell flag is invalid')
          result.push(flag)
        }
        return result
      }
      if (Array.isArray(value)) {
        const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
        check(
          Number.isSafeInteger(length) && length >= 0 && length <= budget,
          'canonical item-spell array exceeds bounds',
        )
        check(Object.keys(value).length === length, 'canonical item-spell array is not dense data')
        const result: unknown[] = []
        for (let index = 0; index < length; index++) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
          check(
            descriptor && Object.hasOwn(descriptor, 'value'),
            'canonical item-spell semantic accessor is unsupported',
          )
          result.push(copy(descriptor.value, false, depth + 1))
        }
        return result
      }
      check(
        root ||
          value instanceof Vec2 ||
          Object.getPrototypeOf(value) === Object.prototype ||
          Object.getPrototypeOf(value) === null,
        'canonical item-spell semantic object is unsupported',
      )
      const result: Record<string, unknown> = {}
      for (const key of Object.keys(value).filter(sourceKey)) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key)
        check(descriptor && Object.hasOwn(descriptor, 'value'), 'canonical item-spell semantic accessor is unsupported')
        Object.defineProperty(result, key, { value: copy(descriptor.value, false, depth + 1), enumerable: true })
      }
      return result
    } finally {
      ancestors.delete(value)
    }
  }
  return copy(component, true)
}
export function captureItemSpellPrototype(prototype: Entity): ItemSpellPrototypeProof {
  return {
    prototype: new WeakRef(prototype),
    prototypeComponents: new WeakRef(prototype.components),
    prototypeTokens: [...prototype.components],
    prototypeFields: prototype.components.map(token => {
      const name = token.componentName || token.name,
        key = name[0]!.toLowerCase() + name.slice(1),
        component = Reflect.get(prototype, key) as object
      const raw = structuredClone(Reflect.get(component, '_originalData')),
        semantic = itemSpellSemanticSnapshot(component)
      check(
        same(Reflect.get(component, '_originalData'), raw) && same(itemSpellSemanticSnapshot(component), semantic),
        'canonical item-spell prototype changed during capture',
      )
      return { key, component: new WeakRef(component), raw, semantic }
    }),
  }
}
export function originData(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'plain bounded historical origin data required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'historical origin requires own data fields')
    result[key] = d.value
  }
  return result
}
export function originText(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 8192 && !/[\x00-\x1f\x7f]/.test(value),
    'invalid historical origin identity',
  )
  return value
}
export const originInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)
export function originSnapshot(value: unknown): OriginalItemSpellOriginSnapshot {
  const d = originData(value, ['profile', 'version', 'kind', 'sourceId', 'catalogIdentity', 'reference', 'birth']),
    r = originData(d.reference, [
      'key',
      'incarnation',
      'memberKey',
      'originKind',
      'originKey',
      'sourceRowKey',
      'type',
      'prototypeId',
      'handle',
    ]),
    h = originData(r.handle, ['low', 'high'])
  check(
    d.profile === 'original-item-spell-origin-v1' &&
      d.version === 1 &&
      (d.kind === 'fixed' || d.kind === 'item-birth') &&
      originInteger(r.incarnation) &&
      r.incarnation > 0 &&
      originInteger(r.prototypeId) &&
      r.prototypeId > 0 &&
      r.prototypeId <= 0xffffffff &&
      typeof r.type === 'string' &&
      nativeTypes.has(r.type) &&
      originInteger(h.low) &&
      h.low >= 0 &&
      h.low <= 0xffffffff &&
      originInteger(h.high) &&
      h.high >= 0 &&
      h.high <= 0xffffffff &&
      (h.low !== 0 || h.high !== 0),
    'invalid historical source reference',
  )
  let birth: ItemBirth | null = null
  if (d.kind === 'item-birth') {
    const b = originData(d.birth, [
      'id',
      'sequence',
      'contentIdentity',
      'basicPrototypeId',
      'prototypeId',
      'type',
      'mapId',
      'location',
      'terrainIdentity',
    ])
    check(
      Array.isArray(b.location) &&
        !types.isProxy(b.location) &&
        Object.getPrototypeOf(b.location) === Array.prototype &&
        Reflect.ownKeys(b.location).length === 3 &&
        b.location.length === 2,
      'invalid historical birth location',
    )
    const a = Object.getOwnPropertyDescriptor(b.location, '0'),
      z = Object.getOwnPropertyDescriptor(b.location, '1')
    check(
      a &&
        Object.hasOwn(a, 'value') &&
        z &&
        Object.hasOwn(z, 'value') &&
        [a.value, z.value].every(n => originInteger(n) && n >= 0 && n <= 0xffffffff) &&
        originInteger(b.sequence) &&
        b.sequence > 0 &&
        b.sequence <= 65536 &&
        b.id === `authority:item:${b.sequence}` &&
        originInteger(b.basicPrototypeId) &&
        b.basicPrototypeId > 0 &&
        b.basicPrototypeId <= 0xffffffff &&
        b.prototypeId === r.prototypeId &&
        b.type === r.type,
      'invalid historical birth declaration',
    )
    birth = Object.freeze({
      id: b.id,
      sequence: b.sequence,
      contentIdentity: originText(b.contentIdentity),
      basicPrototypeId: b.basicPrototypeId,
      prototypeId: b.prototypeId,
      type: b.type,
      mapId: originText(b.mapId),
      location: Object.freeze([a.value, z.value]) as unknown as ItemBirth['location'],
      terrainIdentity: originText(b.terrainIdentity),
    })
  } else check(d.birth === null, 'fixed historical origin cannot claim a birth')
  return Object.freeze({
    profile: d.profile,
    version: d.version,
    kind: d.kind,
    sourceId: originText(d.sourceId),
    catalogIdentity: originText(d.catalogIdentity),
    birth,
    reference: Object.freeze({
      key: originText(r.key),
      incarnation: r.incarnation,
      memberKey: r.memberKey === null ? null : originText(r.memberKey),
      originKind: originText(r.originKind),
      originKey: originText(r.originKey),
      sourceRowKey: r.sourceRowKey === null ? null : originText(r.sourceRowKey),
      type: r.type,
      prototypeId: r.prototypeId,
      handle: Object.freeze({ low: h.low, high: h.high }),
    }),
  })
}
export function originReference(row: AuthorityRuntimeReferenceRow): SpellOriginReference {
  return {
    key: row.key,
    incarnation: row.incarnation,
    memberKey: row.memberKey,
    originKind: row.originKind,
    originKey: row.originKey,
    sourceRowKey: row.sourceRowKey,
    type: row.type,
    prototypeId: row.prototypeId,
    handle: { ...row.handle },
  }
}
export function reviewOriginPrototype(proof: ItemSpellPrototypeProof, manager: Manager, prototypeId: number): void {
  const prototype = proof.prototype.deref()
  check(
    prototype &&
      manager.prototypes.get(String(prototypeId)) === prototype &&
      prototype.components === proof.prototypeComponents.deref() &&
      prototype.components.length === proof.prototypeTokens.length &&
      prototype.components.every((token, index) => token === proof.prototypeTokens[index]) &&
      proof.prototypeFields.every(
        row =>
          Reflect.get(prototype, row.key) === row.component.deref() &&
          same(Reflect.get(Reflect.get(prototype, row.key), '_originalData'), row.raw) &&
          same(itemSpellSemanticSnapshot(Reflect.get(prototype, row.key)), row.semantic),
      ),
    'canonical historical item-spell prototype changed',
  )
}

/** Runtime permissions follow immutable source definitions and exact retained
 * allocations. Merely sharing a prototype or a generated-looking ID grants
 * no item metadata, mutable grid, identification or Gold recipient capability. */
