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
type SpellOriginReference = Pick<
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
interface ItemSpellOriginProof extends ItemSpellPrototypeProof {
  readonly owner: WeakRef<OriginalMerchantInventoryHost>
  readonly references: WeakRef<AuthorityRuntimeReferences>
  readonly manager: WeakRef<Manager>
  readonly snapshot: OriginalItemSpellOriginSnapshot
  readonly facts: OriginalItemSpellFields
}
const itemSpellOrigins = new WeakMap<object, ItemSpellOriginProof>()
const referenceHandle = AuthorityRuntimeReferences.prototype.handleFor
const referenceRow = AuthorityRuntimeReferences.prototype.allocationRow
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
interface ItemSpellPrototypeProof {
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
interface ItemSpellProof extends ItemSpellPrototypeProof {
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
const itemSpellHosts = new WeakSet<object>()
const itemSpellProofs = new WeakMap<object, ItemSpellProof>()
const allocationLease = Manager.prototype.captureEntityAllocation
const setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!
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
function inventoryMetadataProvider<T>(review: OriginalInventoryMetadataFence, body: () => T): T {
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
const inventoryMetadataDescriptor = Object.getOwnPropertyDescriptor,
  inventoryMetadataOwn = Object.hasOwn,
  inventoryMetadataIsProxy = types.isProxy
function inventoryMetadataCall(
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
function inventoryMetadataCurrent(review: OriginalInventoryMetadataFence, member: OriginalItemBirthSourceMember): void {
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
const inventorySourceApply = Reflect.apply,
  inventorySourceFreeze = Object.freeze,
  inventorySourceDefine = Object.defineProperty,
  inventorySourceIterator = Array.prototype[Symbol.iterator],
  inventorySourceIteratorKey = Symbol.iterator,
  InventorySourceAggregateError = AggregateError
function inventorySourceFaults(first: unknown, second: unknown): AggregateError {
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
function ordinaryInventorySource<T>(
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
interface FixedItem {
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
interface FixedStock {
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
interface SelectedInventory {
  readonly owner: AuthorityEntity
  readonly map: AuthorityEntity['map']
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number] | null
  readonly items: readonly Readonly<{ entity: ItemEntity; facts: SourceBrowseItem }>[]
}
/** The initial Generator partition is distinct from the28 stock entries and
 * from future CopyEcs members. Only actual registered allocations can enter. */
interface SeededItem extends FixedItem {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly lease: EntityAllocationLease
  readonly canonical: ItemSpellPrototypeProof
}
interface SeededOwner {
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
type SourceItem = Pick<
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
type CommonItemSource = SourceItem | OriginalKeyLifecycleItem
interface InventoryPins {
  readonly checks: (() => void)[]
  readonly fixedKeys: Set<string>
  closed: boolean
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant inventory host: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_MERCHANT_INVENTORY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const same = (a: unknown, b: unknown): boolean => isDeepStrictEqual(a, b)
/** Expected documents remain detached and mutable. Only private byte-backed,
 * loader-branded immutable JSON sources can reuse serialization work. No live
 * entity, Source verdict, allocation lease or ownership state enters this cache. */
const merchantSourceCopyCounts = { registered: 0, nativeCopies: 0, fallbacks: 0 }
const merchantSourceBytes = new WeakMap<object, Uint8Array>(),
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
function immutableMerchantJson(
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
function enrollImmutableMerchantSourceDocuments(content: OriginalMerchantInventoryContent): void {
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
function nativeMerchantCloneSelected(selected: typeof structuredClone): boolean {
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
function cloneImmutableSourceDocument(selected: typeof structuredClone, raw: RawEntityDocument): RawEntityDocument {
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
const nativeTypes = new Set(['Food', 'Generic', 'Written'])
const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')
/** Source-facing serialized keys include inherited prototype data. A complete
 * byte-backed projection must not gain additional fields through a proxy. */
function exactSource(actual: unknown, expected: unknown): boolean {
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
const seedWaypointPlain = WaypointList.prototype.toPlainObject,
  seedWaypointDescriptor = Object.getOwnPropertyDescriptor(WaypointList.prototype, 'toPlainObject')!,
  seedProxyTarget = readPrototypeNativeComponentGetTarget,
  seedDescriptor = Object.getOwnPropertyDescriptor,
  seedOwn = Object.hasOwn,
  seedApply = Reflect.apply,
  seedMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  seedArrayIterator = Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator)!,
  seedIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  seedIteratorNext = Object.getOwnPropertyDescriptor(seedIteratorPrototype, 'next')!
function seedData(value: object, key: PropertyKey): unknown {
  const d = seedDescriptor(value, key)
  return d && seedOwn(d, 'value') ? d.value : undefined
}
function seedEmptyArray(value: unknown): value is unknown[] {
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
function seedEmptyMap(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Map.prototype &&
    Reflect.ownKeys(value).length === 0 &&
    seedApply(seedMapSize, value, []) === 0
  )
}
function seedEmptyRuntimeRecord(value: unknown, events = false): boolean {
  if (!value || typeof value !== 'object' || types.isProxy(value) || Reflect.ownKeys(value).length !== 0) return false
  const prototype = Object.getPrototypeOf(value)
  return events
    ? !!prototype &&
        !types.isProxy(prototype) &&
        Reflect.ownKeys(prototype).length === 0 &&
        Object.getPrototypeOf(prototype) === null
    : prototype === Object.prototype
}
function seedEmptyMovement(value: unknown): boolean {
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
function seedEmptyAi(value: unknown): boolean {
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
function seedEmptyWaypoints(value: unknown, expected: unknown): boolean {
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
function exactInitialSeedActorComponent(name: string, actual: unknown, expected: unknown): boolean {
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
function assertCurrent(member: OriginalItemBirthSourceMember): void {
  check(typeof member.assertCurrent === 'function', 'born item has no current source witness')
  const result: unknown = member.assertCurrent()
  if (result && (typeof result === 'object' || typeof result === 'function'))
    void Promise.resolve(result).catch(() => {})
  check(result === undefined, 'born item source witness must be synchronous')
}
/** A PRO can omit native-null fields while its typed component still owns
 * constructor defaults. Pin those actual values separately from the serialized
 * source, without retaining component owners, observers or other world graphs. */
function itemSpellSemanticSnapshot(component: object): unknown {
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
function captureItemSpellPrototype(prototype: Entity): ItemSpellPrototypeProof {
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
function originData(value: unknown, keys: readonly string[]): Record<string, unknown> {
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
function originText(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 8192 && !/[\x00-\x1f\x7f]/.test(value),
    'invalid historical origin identity',
  )
  return value
}
const originInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)
function originSnapshot(value: unknown): OriginalItemSpellOriginSnapshot {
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
function originReference(row: AuthorityRuntimeReferenceRow): SpellOriginReference {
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
function reviewOriginPrototype(proof: ItemSpellPrototypeProof, manager: Manager, prototypeId: number): void {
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
export default class OriginalMerchantInventoryHost {
  private readonly fixed = new Map<string, FixedItem>()
  readonly #seeded = new Map<string, SeededItem>()
  #seedOwner: SeededOwner | undefined
  private readonly copied: ReadonlyMap<string, OriginalMerchantInventoryItem>
  private readonly born = new WeakMap<OriginalInventoryRecipeTemplate, SourceItem>()
  private readonly stock: FixedStock
  private readonly starterGold: ItemEntity
  private readonly starterClothing: ItemEntity
  readonly #startingClothing: ItemEntity
  private readonly pc: Readonly<{
    entity: AuthorityEntity
    id: string
    sourcePath: string
    base: AuthorityEntity['base']
    critter: AuthorityEntity['critter']
    pc: unknown
    prototype: unknown
  }>
  private readonly inventoryDrafts = new WeakMap<ScriptTransactionDraft, InventoryPins>()
  private itemSpellClosed = false
  readonly #itemSpellOptions: OriginalMerchantInventoryHostOptions
  /** Actual same-world capability; the legacy bound-method facade is not its brand. */
  readonly #itemSpellFixedKeys: CapturedOriginalKeyLifecycle | undefined
  readonly #itemSpellFixed = new WeakMap<
    ItemEntity,
    {
      readonly source: OriginalMerchantInventoryItem
      readonly lease?: EntityAllocationLease
      readonly prototype?: ItemSpellPrototypeProof
    }
  >()
  readonly #itemSpellHistoricalPrototypes = new WeakMap<Entity, ItemSpellPrototypeProof>()
  readonly originalGrid: OriginalGoldGridHost
  assertBindings(ownership: InventoryOwnership, gold: AuthorityGold): void {
    check(
      this.options.ownership === ownership && this.options.gold() === gold && gold.ownership === ownership,
      'inventory host belongs to another ownership/currency world',
    )
    check(this.reviewStockContainer(this.stock.entity), 'stock binding changed')
  }
  constructor(private readonly options: OriginalMerchantInventoryHostOptions) {
    const keys = options.capturedFixedKeys
    if (keys) assertCapturedOriginalKeyLifecycle(keys, options.ownership)
    this.#itemSpellFixedKeys = keys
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
    this.#itemSpellOptions = options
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
      this.#itemSpellFixed.set(entity, {
        source,
        lease: this.fixed.get(source.sourceId)!.lease,
        prototype: canonical && spellPrototypes.get(canonical),
      })
    }
    check(this.fixed.size === 28, 'complete stock item partition is required')
    if (options.initialSeedSource === true) this.#captureInitialSeed()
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
    this.#startingClothing = this.starterClothing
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
  #captureInitialSeed(): void {
    const { content, generator, ownership } = this.#itemSpellOptions,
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
    this.#seedOwner = {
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
      this.#seeded.set(source.sourceId, proof)
      this.#assertSeedAllocation(proof, entity)
    }
    check(this.#seeded.size === 7, 'initial merchant seed partition is incomplete')
  }

  #assertSeedAllocation(proof: SeededItem, entity: ItemEntity): void {
    const { content, generator, ownership } = this.#itemSpellOptions,
      owner = this.#seedOwner,
      allocation = entity as unknown as Entity
    assertOriginalMerchantInventoryGenerator(content, generator)
    check(this.options === this.#itemSpellOptions && !this.itemSpellClosed, 'initial merchant Source host expired')
    check(
      owner &&
        this.#seeded.get(proof.source.sourceId) === proof &&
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

  /** Seed Source remains exact original data, without CopyEcs's Dynamic flag.
   * Only actual Ammo quantity and Ownership lifecycle projections may differ.
   * Non-Ammo seed rows gain no mutable flags, parent, grid or effect profile. */
  #initialSeedSource(proof: SeededItem, entity: ItemEntity): SourceItem {
    const options = this.#itemSpellOptions
    let owner: AuthorityAmmo | null = null,
      quantity: Readonly<{ quantity: number; type: number }> | null = null,
      ownerRead = false,
      projected: boolean | undefined,
      failed = false,
      fault: unknown
    const read = () => {
      this.#assertSeedAllocation(proof, entity)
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
      this.#assertSeedAllocation(proof, entity)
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
      check(this.options === options && !this.itemSpellClosed, 'initial seed Source host expired during read')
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

  /** Operation-path admission only: actual fixed ordinary Source and native
   * allocation closure, never a Source/ownership validation verdict. Born and
   * copied providers keep their original independently guarded read path. */
  canProjectFixedNpcEquipmentSource(entity: ItemEntity, ownership: InventoryOwnership): boolean {
    const options = inventoryMetadataDescriptor(this, 'options'),
      closed = inventoryMetadataDescriptor(this, 'itemSpellClosed'),
      fixed = inventorySourceApply(equipmentSelectionWeakGet, this.#itemSpellFixed, [entity]) as
        | { source: OriginalMerchantInventoryItem; lease?: EntityAllocationLease }
        | undefined
    if (
      !inventorySourceApply(equipmentSelectionWeakHas, itemSpellHosts, [this]) ||
      !closed ||
      !inventoryMetadataOwn(closed, 'value') ||
      closed.value !== false ||
      !options ||
      !inventoryMetadataOwn(options, 'value') ||
      options.value !== this.#itemSpellOptions ||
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

  /** Metadata follows fixed source membership or the genuine retained birth
   * callback. Pending allocations additionally require their sealed universe;
   * a prototype number, caller member DTO or copied universe is insufficient. */
  itemSpellSource(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    metadataFence?: OriginalInventoryMetadataFence,
  ): OriginalItemSpellSource | null {
    check(
      itemSpellHosts.has(this) && !this.itemSpellClosed && this.options === this.#itemSpellOptions,
      'item-spell source host expired',
    )
    if (!entity?.base || !entity.item || !nativeTypes.has(entity.base.type)) return null
    const fixed = this.#itemSpellFixed.get(entity),
      member = fixed
        ? null
        : ((metadataFence
            ? inventoryMetadataCall(metadataFence, this.options, 'itemSourceMember', [entity, universe], true)
            : this.options.itemSourceMember?.(entity, universe)) ?? null)
    if (!fixed && !member) return null
    if (fixed && (fixed.source.fields.SCRIPTS_IDX !== null || Object.keys(fixed.source.slots).length !== 0)) return null
    if (member) {
      metadataFence ? inventoryMetadataCurrent(metadataFence, member) : assertCurrent(member)
      check(member.active === true, 'inactive item has no current spell source')
    }
    const source = itemSpellBarterSource.call(this, entity, universe, metadataFence)
    check(source, 'item-spell source is outside admitted fixed or born items')
    check(
      fixed
        ? source === fixed.source
        : member && source.fields === member.template.fields && source.raw === member.template.sourceRaw,
      'item-spell source differs from captured fixed or born template',
    )
    const records = universe?.records ?? this.options.ownership.items,
      record = records.get(entity.sourcePath),
      actual = entity as unknown as Entity,
      manager = actual.manager
    check(
      manager instanceof Manager &&
        record?.entity === entity &&
        entity.map.entityManager === manager &&
        !entity.base.flags.has('Destroyed') &&
        !(metadataFence
          ? inventoryMetadataProvider(metadataFence, () => this.options.ownership.isDestroyed(entity.sourcePath))
          : this.options.ownership.isDestroyed(entity.sourcePath)),
      'item-spell allocation is absent or destroyed',
    )
    const registered = manager.entities.get(entity.id) === actual
    check(registered || (!!universe && !!member), 'pending item-spell source requires its genuine candidate universe')
    const prototype = manager.prototypes.get(String(entity.base.prototype))
    check(prototype, 'canonical item-spell prototype unavailable')
    check(!fixed || fixed.prototype?.prototype.deref() === prototype, 'fixed canonical item-spell prototype changed')
    const facts = readOriginalItemSpellFields(source.fields),
      proof: ItemSpellProof = {
        owner: new WeakRef(this),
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
    reviewItemSpellProof.call(this, proof, metadataFence)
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

  /** Detach provenance while the ordinary source facet is still genuine. The
   * resulting capability survives consumption, but cannot serve as that facet. */
  captureItemSpellOrigin(
    facet: OriginalItemSpellSource,
    context: { readonly references: AuthorityRuntimeReferences; readonly manager: Manager },
  ): OriginalItemSpellOrigin {
    const proof = facet && typeof facet === 'object' ? itemSpellProofs.get(facet) : undefined
    check(proof?.owner.deref() === this, 'foreign live item-spell source')
    const facts = readOriginalItemSpellSource(facet),
      entity = proof.entity.deref()
    check(entity && (entity as unknown as Entity).manager === context.manager, 'historical source Manager differs')
    const handle = referenceHandle.call(context.references, entity),
      member = handle && referenceRow.call(context.references, handle)
    check(
      member?.actor === entity && member.row.active,
      'historical capture requires the current genuine source reference',
    )
    const fixed = this.#itemSpellFixed.get(entity),
      birth = fixed ? null : proof.declaration?.deref()
    check(fixed || birth, 'historical source has no retained origin')
    const snapshot = originSnapshot({
      profile: 'original-item-spell-origin-v1',
      version: 1,
      kind: fixed ? 'fixed' : 'item-birth',
      sourceId: entity.sourcePath,
      catalogIdentity: fixed ? this.options.content.identity : birth!.contentIdentity,
      reference: originReference(member.row),
      birth,
    })
    const token = this.#mintItemSpellOrigin(snapshot, context.references, context.manager)
    check(
      same(readOriginalItemSpellOrigin(token, this).facts, facts),
      'historical source fields changed during capture',
    )
    return token
  }

  /** A saved declaration alone is untrusted. Join it to this world's branded
   * source family and the exact prepared reference allocation, including an
   * inert actor:null row. Parent/target execution is a separate caller proof. */
  restoreItemSpellOrigin(value: unknown, context: OriginalItemSpellOriginContext): OriginalItemSpellOrigin {
    const snapshot = originSnapshot(value)
    return this.#mintItemSpellOrigin(snapshot, context.references, context.manager, context)
  }

  #historicalSource(
    snapshot: OriginalItemSpellOriginSnapshot,
    manager: Manager,
    universe?: GoldOwnershipUniverse,
  ): { readonly facts: OriginalItemSpellFields; readonly prototype: ItemSpellPrototypeProof } {
    check(
      itemSpellHosts.has(this) && !this.itemSpellClosed && this.options === this.#itemSpellOptions,
      'item-spell historical host expired',
    )
    assertOriginalMerchantInventoryContent(this.options.content)
    if (snapshot.kind === 'fixed') {
      const fixed = this.fixed.get(snapshot.sourceId),
        captured = fixed && this.#itemSpellFixed.get(fixed.entity)
      check(
        fixed &&
          captured &&
          captured.source === fixed.source &&
          captured.prototype &&
          fixed.lease?.isCurrent() &&
          (fixed.entity as unknown as Entity).manager === manager &&
          snapshot.birth === null &&
          snapshot.catalogIdentity === this.options.content.identity &&
          fixed.source.type === snapshot.reference.type &&
          fixed.source.prototypeId === snapshot.reference.prototypeId &&
          fixed.source.fields.SCRIPTS_IDX === null &&
          Object.keys(fixed.source.slots).length === 0,
        'unreviewed fixed item-spell history',
      )
      return { facts: readOriginalItemSpellFields(fixed.source.fields), prototype: captured.prototype }
    }
    const history = this.options.itemSourceHistory?.(snapshot.sourceId, universe)
    check(history, 'genuine retained item-birth history unavailable')
    const source = readOriginalItemBirthHistory(history, this.options.ownership),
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
    let captured = this.#itemSpellHistoricalPrototypes.get(prototype)
    if (!captured) {
      captured = captureItemSpellPrototype(prototype)
      this.#itemSpellHistoricalPrototypes.set(prototype, captured)
    }
    return { facts: readOriginalItemSpellFields(template.fields), prototype: captured }
  }

  #mintItemSpellOrigin(
    snapshot: OriginalItemSpellOriginSnapshot,
    references: AuthorityRuntimeReferences,
    manager: Manager,
    context?: OriginalItemSpellOriginContext,
  ): OriginalItemSpellOrigin {
    const source = this.#historicalSource(snapshot, manager, context?.universe),
      token: OriginalItemSpellOrigin = Object.freeze({ profile: 'original-item-spell-origin-v1', version: 1 })
    const proof: ItemSpellOriginProof = {
      owner: new WeakRef(this),
      references: new WeakRef(references),
      manager: new WeakRef(manager),
      snapshot,
      facts: source.facts,
      ...source.prototype,
    }
    reviewItemSpellOrigin.call(this, proof, context)
    itemSpellOrigins.set(token, proof)
    return token
  }

  private reviewItemSpellOrigin(proof: ItemSpellOriginProof, context?: OriginalItemSpellOriginContext): void {
    const references = proof.references.deref(),
      manager = proof.manager.deref(),
      snapshot = proof.snapshot
    check(proof.owner.deref() === this && references && manager, 'expired historical item-spell binding')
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
    const source = this.#historicalSource(snapshot, manager, context?.universe)
    check(same(source.facts, proof.facts), 'historical immutable item-spell fields changed')
    reviewOriginPrototype(proof, manager, snapshot.reference.prototypeId)
    if (snapshot.kind === 'fixed') {
      const fixed = this.fixed.get(snapshot.sourceId)!,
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

  private reviewItemSpellProof(proof: ItemSpellProof, metadataFence?: OriginalInventoryMetadataFence): void {
    check(
      itemSpellHosts.has(this) &&
        !this.itemSpellClosed &&
        this.options === this.#itemSpellOptions &&
        proof.owner.deref() === this,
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
        (universe?.records ?? this.options.ownership.items) === records &&
        records.get(entity.sourcePath)?.entity === entity &&
        !entity.base.flags.has('Destroyed') &&
        !(metadataFence
          ? inventoryMetadataProvider(metadataFence, () => this.options.ownership.isDestroyed(entity.sourcePath))
          : this.options.ownership.isDestroyed(entity.sourcePath)),
      'item-spell source scope expired or was destroyed',
    )
    const fixed = this.#itemSpellFixed.get(entity)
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
        ? inventoryMetadataCall(metadataFence, this.options, 'itemSourceMember', [entity, universe], true)
        : this.options.itemSourceMember?.(entity, universe)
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
      itemSpellBarterSource.call(this, entity, universe, metadataFence) === source &&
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

  /** Revokes only this metadata facet. Other inventory services retain their
   * established teardown boundary; retained tokens hold no world graph. */
  disposeItemSpellSources(): void {
    this.itemSpellClosed = true
    itemSpellHosts.delete(this)
  }

  /** Merchant goods retain their separate source admission. Keys cannot gain
   * barter facts by sharing the common grid/weight/identification machinery. */
  private barterSource(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    metadataFence?: OriginalInventoryMetadataFence,
    publicationLayout = false,
  ): SourceItem | null {
    // Startup clothing has its own genuine allocation/template proof. A saved
    // NPC/item-birth universe must never be consulted for this Source family.
    if (entity === this.#startingClothing) return null
    const fixed = this.fixed.get(entity.sourcePath),
      seeded = fixed ? undefined : this.#seeded.get(entity.sourcePath)
    if (seeded) return this.#initialSeedSource(seeded, entity)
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
              this.options,
              'itemSourceMember',
              [entity, universe?.nativeItems ? universe : undefined],
              true,
            )
          : this.options.itemSourceMember?.(entity, universe?.nativeItems ? universe : undefined)) ?? null
      if (bornMember) {
        metadataFence ? inventoryMetadataCurrent(metadataFence, bornMember) : assertCurrent(bornMember)
        const template = bornMember.template,
          declaration = bornMember.declaration
        if (template.type === 'Ammo') assertOriginalAmmoBirthTemplate(template)
        else assertOriginalInventoryRecipeTemplate(template)
        if (declaration.contentIdentity !== template.contentIdentity) {
          const member = metadataFence
            ? inventoryMetadataProvider(metadataFence, () =>
                readOriginalItemBirthSourceMember(bornMember, this.options.ownership, entity),
              )
            : readOriginalItemBirthSourceMember(bornMember, this.options.ownership, entity)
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
        const old = this.born.get(template)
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
        if (!old) this.born.set(template, source)
        ownerId = null
      } else {
        const member = metadataFence
          ? inventoryMetadataCall(metadataFence, this.options, 'sourceMember', [
              entity,
              universe?.generated ? universe : undefined,
            ])
          : this.options.sourceMember(entity, universe?.generated ? universe : undefined)
        if (!member) return null
        check(
          member.role === 'item' && member.graph.sourceCopies.get(member.sourceId) === entity.sourcePath,
          'copied child lineage differs',
        )
        const found = this.copied.get(member.sourceId)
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
            ? inventoryMetadataProvider(metadataFence, () => this.options.ownership.itemFlagsForIdentity(entity))
            : this.options.ownership.itemFlagsForIdentity(entity),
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
      const construction = readOriginalItemBirthSourceMember(bornMember, this.options.ownership, entity)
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
        ? inventoryMetadataProvider(metadataFence, () => this.options.ownership.nativeItemSourceProjection(entity))
        : this.options.ownership.nativeItemSourceProjection(entity)
      : null
    if (projection) {
      item.parent = projection.parent
      item.invLocation = projection.inventoryLocation
      base.location = [...projection.location]
      base.offset = [...projection.offset]
      base.flags = [...projection.flags]
    }
    if (source.type === 'Gold') {
      const gold = metadataFence ? inventoryMetadataCall(metadataFence, this.options, 'gold', []) : this.options.gold()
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
            ? inventoryMetadataCall(metadataFence, this.options, 'ammoOwner', [], true)
            : this.options.ammoOwner?.()) ?? null
        if (owner) {
          const current = () => {
            readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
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
                this.options.ownership.itemInventoryLocationForIdentity(entity),
              )
            : this.options.ownership.itemInventoryLocationForIdentity(entity)) === source.barter.inventoryLocation,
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

  private commonSource(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    publicationLayout = false,
  ): CommonItemSource | null {
    if (entity.base.type !== 'Key') return this.barterSource(entity, universe, undefined, publicationLayout)
    const source = this.options.capturedFixedKeys?.source(entity) ?? null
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

  private sourceInventoryLocation(source: CommonItemSource): number {
    return source.type === 'Key'
      ? (source as OriginalKeyLifecycleItem).inventoryLocation
      : (source as SourceItem).barter.inventoryLocation
  }

  private pinFixedKey(draft: ScriptTransactionDraft, entity: ItemEntity, source: OriginalKeyLifecycleItem): void {
    const pins = this.pinInventory(draft, () =>
      check(this.commonSource(entity) === source, 'fixed Key source allocation changed'),
    )
    if (pins.fixedKeys.has(source.sourceId)) return
    const proof = this.options.capturedFixedKeys!.review(source.sourceId)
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

  /** Same-world identity only; do not call a replaceable public assertion
   * from a source reader. Existing generic merchant methods stay unchanged. */
  assertSourceWorld(ownership: InventoryOwnership): void {
    check(
      itemSpellHosts.has(this) &&
        !this.itemSpellClosed &&
        this.options === this.#itemSpellOptions &&
        this.#itemSpellOptions.ownership === ownership,
      'native inventory source host expired or belongs to another world',
    )
  }

  /** Defining metadata lifetime only. No options/getter/provider dispatch. */
  assertSourceWorldMetadata(ownership: InventoryOwnership): void {
    const options = inventoryMetadataDescriptor(this, 'options'),
      closed = inventoryMetadataDescriptor(this, 'itemSpellClosed')
    check(
      inventorySourceApply(equipmentSelectionWeakHas, itemSpellHosts, [this]) &&
        closed &&
        inventoryMetadataOwn(closed, 'value') &&
        closed.value === false &&
        options &&
        inventoryMetadataOwn(options, 'value') &&
        options.value === this.#itemSpellOptions &&
        this.#itemSpellOptions.ownership === ownership,
      'native inventory Source metadata is disposed or foreign',
    )
  }

  /** Held Key entries keep their genuine captured lifecycle source. This
   * grants geometry only; incoming Keys/KeyRing effects remain separate. */
  capturedKeyInventoryFootprint(
    entity: ItemEntity,
    ownership: InventoryOwnership,
    metadataFence?: OriginalInventoryMetadataFence,
  ): OriginalInventoryFootprint {
    merchantSourceWorld.call(this, ownership)
    const keys = this.#itemSpellFixedKeys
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
    merchantSourceWorld.call(this, ownership)
    return inventorySourceFreeze({ columns: expected.columns, rows: expected.rows })
  }

  /** Fixed Merchant source identity only. External birth catalogues keep their
   * own source identities in the containing world and per-item witnesses. */
  sourceContentIdentity(ownership: InventoryOwnership): string {
    merchantSourceWorld.call(this, ownership)
    return this.#itemSpellOptions.content.identity
  }

  nativeInventorySource(entity: ItemEntity, universe?: GoldOwnershipUniverse): NativeInventoryItemSource | null {
    const ownership = this.#itemSpellOptions.ownership
    merchantSourceWorld.call(this, ownership)
    const dagger = this.options.fixedDaggerSource?.(entity)
    if (dagger) return dagger
    const read = () =>
      entity.base.type === 'Key'
        ? merchantCommonSource.call(this, entity, universe)
        : itemSpellBarterSource.call(this, entity, universe)
    let source: CommonItemSource | null = null,
      template: ReturnType<OriginalMerchantInventoryHost['startupTemplate']> | null = null,
      value: NativeInventoryItemSource | null = null,
      failed = false,
      fault: unknown
    try {
      source = read()
      template = source
        ? null
        : entity.base.type === 'Gold' || (entity === this.#startingClothing && merchantNativeReview.call(this, entity))
          ? merchantStartupTemplate.call(this, entity)
          : null
      if (source || template) {
        if (entity.base.type === 'Gold') {
          const gold = this.#itemSpellOptions.gold()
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
          merchantStartupTemplate.call(this, entity) === template,
          'native startup inventory Source changed during classification',
        )
    } catch (error) {
      errors.push(error)
    }
    try {
      merchantSourceWorld.call(this, ownership)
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

  /** Read current Written fields only after the complete original allocation,
   * immutable template and lifecycle join. A numeric DTO grants no Use. */
  writtenSource(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
  ): Readonly<{
    subtype: number
    textStartLine: number
    itemFlags: number
    spellManaStore: number
    prototypeId: number
  }> | null {
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    if (entity.base.type !== 'Written') return null
    const source = itemSpellBarterSource.call(this, entity, universe)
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
    check(itemSpellBarterSource.call(this, entity, universe) === source, 'Written Source changed during read')
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    return Object.freeze({
      subtype: subtype as number,
      textStartLine: textStartLine as number,
      itemFlags: itemFlags as number,
      spellManaStore: spellManaStore as number,
      prototypeId: source.prototypeId,
    })
  }

  /**462540's current item/prototype comparison inputs. This read grants no
   * ownership or craft permission; a caller must join the actual held list. */
  schematicSource(entity: ItemEntity): Readonly<{
    basicPrototypeId: number
    prototypeId: number
    prototype: Entity
    currentAid: number
    description: number
  }> | null {
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    const source = itemSpellBarterSource.call(this, entity)
    if (!source) return null
    // Fully resolved native births deliberately have no public .prototype
    // alias. barterSource attests their private construction member, including
    // its captured canonical prototype allocation, before this handle read.
    const manager = this.#itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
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
      itemSpellBarterSource.call(this, entity) === source &&
        manager.prototypes.get(String(source.prototypeId)) === prototype,
      'schematic Source changed',
    )
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    return Object.freeze({
      basicPrototypeId: source.prototypeId - 20,
      prototypeId: source.prototypeId,
      prototype,
      currentAid: aid,
      description,
    })
  }

  genericUseSource(
    entity: ItemEntity,
  ): Readonly<{ genericFlags: number; itemFlags: number; spellManaStore: number; prototypeId: number }> | null {
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    if (entity.base.type !== 'Generic') return null
    const source = itemSpellBarterSource.call(this, entity)
    if (!source) return null
    const genericFlags = source.fields.GENERIC_FLAGS,
      itemFlags = source.fields.ITEM_FLAGS,
      spellManaStore = source.fields.ITEM_SPELL_MANA_STORE
    for (const value of [genericFlags, itemFlags, spellManaStore])
      check(
        typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
        'explicit signed Generic Use fields required',
      )
    check(itemSpellBarterSource.call(this, entity) === source, 'Generic Use Source changed')
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    return Object.freeze({
      genericFlags: genericFlags as number,
      itemFlags: itemFlags as number,
      spellManaStore: spellManaStore as number,
      prototypeId: source.prototypeId,
    })
  }

  itemDecaySource(entity: ItemEntity): NativeItemDecaySource | null {
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    const dagger = this.options.fixedDaggerSource?.(entity)
    if (dagger) return dagger
    const source =
      entity.base.type === 'Key' ? merchantCommonSource.call(this, entity) : itemSpellBarterSource.call(this, entity)
    const template = source
      ? null
      : entity === this.#startingClothing && merchantNativeReview.call(this, entity)
        ? merchantStartupTemplate.call(this, entity)
        : null
    if (!source && !template) return null
    const flags = (source?.fields ?? template!.fields).ITEM_FLAGS
    check(
      Number.isInteger(flags) && (flags as number) >= -0x80000000 && (flags as number) <= 0x7fffffff,
      'source ITEM_FLAGS is unavailable',
    )
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    return Object.freeze({ itemFlags: (flags as number) >>> 0 })
  }

  /** Native lifecycle admission follows exact captured allocations. The copied
   * seven-item equipment partition keeps its separate existing constraints. */
  reviewNativeItem(entity: ItemEntity, publicationLayout = false): boolean {
    if (this.options.fixedDaggerSource?.(entity)) return true
    if (entity === this.#startingClothing) {
      merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
      if (
        !originalStartingInventoryAllocationMember(
          entity as unknown as Entity,
          this.#itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
        )
      )
        return false
      merchantStartupTemplate.call(this, entity)
      return true
    }
    if (entity.base?.type === 'Key' && entity.item)
      return this.commonSource(entity, undefined, publicationLayout) !== null
    if (entity.base?.type === 'Ammo' && entity.item) {
      const owner = this.options.ammoOwner?.() ?? null
      if (!owner) return false
      readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
      const current = readAuthorityAmmoItemProjection(owner, entity)
      if (!current) return false
      const source = this.barterSource(entity, undefined, undefined, publicationLayout)
      return source?.type === 'Ammo' && (source.raw.Ammo as { type: number }).type === current.type
    }
    if (!entity.base || !entity.item || !nativeTypes.has(entity.base.type)) return false
    const fixed = this.fixed.get(entity.sourcePath)
    if (fixed) {
      if (fixed.source.fields.SCRIPTS_IDX !== null || Object.keys(fixed.source.slots).length !== 0) return false
      return this.barterSource(entity, undefined, undefined, publicationLayout) === fixed.source
    }
    const member = this.options.itemSourceMember?.(entity)
    if (!member) return false
    assertCurrent(member)
    return this.barterSource(entity, undefined, undefined, publicationLayout) !== null
  }

  /** The native 960-cell stock holder is an exact captured source allocation.
   * Only the independent ownership ledger projects its mutable list/count. */
  reviewStockContainer(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): boolean {
    if (entity !== this.stock.entity && entity.sourcePath !== this.options.content.stockId) return false
    const captured = this.stock,
      allocation = entity as unknown as Entity,
      owner = (universe?.owners ?? this.options.ownership.owners).get(this.options.content.stockId)
    check(
      entity === captured.entity &&
        entity.id === captured.runtimeId &&
        entity.sourcePath === this.options.content.stockId &&
        entity.base === captured.base &&
        entity.container === captured.container &&
        entity.map === captured.map &&
        entity.map.id === captured.mapId &&
        entity.map.entityManager === captured.manager &&
        Reflect.get(entity, 'prototype') === captured.prototype &&
        entity.map.entityManager.entities.get(entity.id) === entity &&
        owner?.entity === entity &&
        owner.component === captured.container &&
        owner.inventorySource === this.options.content.stockRecipe &&
        allocation.components === captured.components &&
        allocation.components.length === captured.tokens.length &&
        allocation.components.every((token, index) => token === captured.tokens[index]) &&
        captured.componentObjects.every(row => Reflect.get(entity, row.key) === row.value),
      'stock Container allocation or source owner changed',
    )
    const projection = this.options.ownership.nativeOwnerSourceProjection(entity)
    check(
      projection &&
        projection.inventoryIndex === projection.inventory.length &&
        projection.inventory.every((entry, slot) => entry.slot === slot),
      'stock Container has no reviewed dense ownership projection',
    )
    const expected = cloneImmutableSourceDocument(structuredClone, this.options.content.stockRaw)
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

  private startupTemplate(entity: ItemEntity) {
    merchantSourceWorld.call(this, this.#itemSpellOptions.ownership)
    const member =
      entity === this.#startingClothing
        ? originalStartingInventoryAllocationMember(
            entity as unknown as Entity,
            this.#itemSpellOptions.ownership.bindingMap.entityManager as unknown as Manager,
          )
        : null
    if (entity === this.#startingClothing)
      check(entity === this.starterClothing, 'starting clothing captured allocation was superseded')
    const templates = this.options.startup.templates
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
          this.options.ownership.itemFlagsForIdentity(entity),
          this.options.gold()?.sourceMember(entity) ?? undefined,
        ),
      'item lacks a reviewed source footprint',
    )
    if (entity.base.type === 'Gold') {
      const gold = this.options.gold()
      check(
        gold
          ? gold.reviewGold(entity)
          : entity === this.starterGold && this.options.ownership.items.get(entity.sourcePath)?.entity === entity,
        'Gold allocation is outside the currency ledger',
      )
    } else {
      check(
        entity === this.starterClothing &&
          this.options.ownership.items.get(entity.sourcePath)?.entity === entity &&
          !this.options.ownership.isEquipped(entity.sourcePath),
        'starting clothing is outside its retained unworn allocation',
      )
      check(entity === this.#startingClothing, 'starting clothing requires its captured allocation')
      if (member) {
        check(
          member.contentIdentity === this.options.startup.content.identity &&
            member.sourceSha256 === template.sourceSha256 &&
            member.prototypeId === template.prototypeId &&
            !member.rejectedAtStartup,
          'starting clothing requires its genuine accepted startup lineage',
        )
        member.assertCurrent()
      } else
        check(
          entity.item.parent === this.options.ownership.actor.sourcePath,
          'legacy carried clothing remains in the fixed actor inventory',
        )
      check(
        Number.isInteger(entity.item.invLocation) && entity.item.invLocation >= -1 && entity.item.invLocation < 960,
        'starting clothing placement requires an unworn native inventory cell',
      )
    }
    return template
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
  weight(
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    draft?: ScriptTransactionDraft,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ): number {
    const dagger = this.options.fixedDaggerSource?.(entity)
    if (dagger) return dagger.weight
    if (savedWeight !== undefined) return this.#weightForSavedRestore(entity, universe, draft, savedWeight)
    const source = this.commonSource(entity, universe)
    if (entity.base.type === 'Gold') {
      this.footprint(entity)
      return 0
    }
    const template = source ? null : this.startupTemplate(entity)
    const baseWeight = source?.weight.base ?? template!.fields.ITEM_WEIGHT
    const adjustment = source?.weight.magicAdjustment ?? template!.fields.ITEM_MAGIC_WEIGHT_ADJ
    // 00461590 scales the adjustment, not the base. Its result is exactly zero
    // for these source items, including nonneutral complexity. Nonzero values
    // require the actor's full native aptitude service and are not guessed.
    check(adjustment === 0 && Number.isInteger(baseWeight), 'nonzero magic weight adjustment needs native aptitude')
    let ammoQuantity: number | null = null
    if (entity.base.type === 'Ammo') {
      const owner = this.options.ammoOwner?.() ?? null
      if (owner) {
        readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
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

  /** Capacity validation selects saved quantity only after the complete
   * current/construction Source comparison. It never changes that comparison. */
  #weightForSavedRestore(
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
        readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
      } catch (error) {
        ownershipFailed = true
        ownershipFault = error
      }
      try {
        check(this.options.ammoOwner?.() === owner, 'saved Ammo weight owner changed')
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
      const source = this.commonSource(entity, universe)
      check(
        entity.base.type === 'Ammo' && source?.type === 'Ammo',
        'saved Ammo weight requires complete actual Ammo Source membership',
      )
      readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
      check(this.options.ammoOwner?.() === owner, 'saved Ammo weight owner changed')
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

  /** Native4CBAA0 ->4CB800 ->4CB830 reads ITEM_SPELL_1 (field100)
   * first and returns at10000. No later slot/effect lookup or RNG is reached.
   * This void assertion grants no item/transfer authority and never guesses
   * that an unsupported reached effect is harmless. */
  assertAmmunitionPickupNoop(entity: ItemEntity, universe?: GoldOwnershipUniverse): void {
    const options = this.#itemSpellOptions
    const host = () =>
      check(
        itemSpellHosts.has(this) && !this.itemSpellClosed && this.options === options,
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
      source = itemSpellBarterSource.call(this, entity, universe)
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
        const current = itemSpellBarterSource.call(this, entity, universe)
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

  /** Complete immutable Source record only. Reference/allocation and caller
   * ownership joins remain the separate defining weapon-facet entry. This
   * never grants equipment, wield, transfer or attack permission. */
  weaponAttackRecord(
    entity: ItemEntity,
    ownership: InventoryOwnership,
    universe?: GoldOwnershipUniverse,
  ): OriginalMerchantWeaponAttackRecord | null {
    inventorySourceApply(merchantSourceMetadata, this, [ownership])
    check(
      entity &&
        typeof entity === 'object' &&
        !types.isProxy(entity) &&
        seedData(entity, 'item') &&
        seedData(entity, 'base'),
      'actual own-DATA weapon Source item required',
    )
    if (entity.base.type !== 'Weapon') return null
    const source = inventorySourceApply(itemSpellBarterSource, this, [entity, universe]) as SourceItem | null,
      content = this.#itemSpellOptions.content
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
    inventorySourceApply(merchantSourceMetadata, this, [ownership])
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

  /** A selected native field only. The no-ammo branch must not reach the
   * later consumption port. Full defining Source comparison still precedes it. */
  ammunitionWeaponField(
    entity: ItemEntity,
    field: 'ammoType' | 'consumption',
    universe?: GoldOwnershipUniverse,
  ): number | null {
    check(field === 'ammoType' || field === 'consumption', 'known native ammunition weapon field required')
    if (entity.base.type !== 'Weapon') return null
    const source = inventorySourceApply(itemSpellBarterSource, this, [entity, universe]) as ReturnType<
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

  /** Complete original membership/field review precedes these two scalar
   * inputs. Numeric weapon components alone do not grant Source permission. */
  ammunitionWeaponSource(entity: ItemEntity, universe?: GoldOwnershipUniverse): NativeAmmunitionWeaponSource | null {
    if (entity.base.type !== 'Weapon') return null
    const source = inventorySourceApply(itemSpellBarterSource, this, [entity, universe]) as ReturnType<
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

  private inventoryOwner(ownerId: string, draft: ScriptTransactionDraft) {
    const ownership = this.options.ownership
    if (ownerId === ownership.actor.id) ownerId = ownership.actor.sourcePath
    check(
      ownerId === this.pc.sourcePath || ownerId === this.options.content.stockId,
      'inventory repair owner is outside the current PC and captured stock',
    )
    const view = ownership.inventoryOwnerView(ownerId, draft),
      owner = view.entity
    if (ownerId === this.options.content.stockId)
      check(this.reviewStockContainer(owner), 'stock inventory lacks exact source proof')
    else {
      const pc = this.pc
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
          Reflect.get(pc.pc, 'background') === this.options.startup.content.backgroundId &&
          this.options.startup.content.backgroundId === 0,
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

  private inventorySelection(ownerId: string, draft: ScriptTransactionDraft, browse: boolean): SelectedInventory {
    const ownership = this.options.ownership,
      selected = this.inventoryOwner(ownerId, draft),
      owner = selected.view.entity,
      stock = selected.ownerId === this.options.content.stockId,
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
        gold = this.options.gold()
      let source: CommonItemSource | null = null,
        template: ReturnType<OriginalMerchantInventoryHost['startupTemplate']> | null = null
      if (entity.base.type === 'Key') {
        check(!stock, 'fixed Key is outside merchant stock membership')
        const key = this.commonSource(entity)
        check(key?.type === 'Key', 'PC Key lacks captured fixed lifecycle metadata')
        source = key
      } else if (this.fixed.has(entry.id) && (stock || nativeTypes.has(entity.base.type)))
        source = this.barterSource(entity)
      else if (entity.base.type === 'Gold') {
        check(
          gold && gold.reviewGold(entity) && (stock || entity === this.starterGold || gold.sourceMember(entity)),
          'inventory Gold has no exact startup or birth lineage',
        )
        template = this.startupTemplate(entity)
      } else if (nativeTypes.has(entity.base.type)) {
        const member = this.options.itemSourceMember?.(entity)
        check(member, 'inventory item has no captured fixed or source5 birth lineage')
        assertCurrent(member)
        source = this.barterSource(entity)
      } else if (stock) {
        fail('stock inventory item has no captured fixed or source5 birth lineage')
      } else {
        check(
          entity === this.starterClothing,
          'PC inventory item is outside the reviewed startup clothing and Gold scope',
        )
        template = this.startupTemplate(entity)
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

  private checkSelection(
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

  private pinSelectedKeys(draft: ScriptTransactionDraft, selected: SelectedInventory): void {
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
  private pinInventory(draft: ScriptTransactionDraft, checkCurrent: () => void): InventoryPins {
    const gold = this.options.gold()
    check(
      gold && gold.ownership === this.options.ownership && gold.transactions.ownership === this.options.ownership,
      'source inventory operations require the shared native item coordinator',
    )
    let pending = this.inventoryDrafts.get(draft)
    if (!pending) {
      pending = { checks: [], fixedKeys: new Set(), closed: false }
      this.inventoryDrafts.set(draft, pending)
      const captured = pending,
        validate = () => {
          check(
            !captured.closed && this.options.gold() === gold,
            'source inventory draft or native coordinator changed',
          )
          for (const checkCurrent of captured.checks) checkCurrent()
        },
        close = () => {
          captured.closed = true
          this.inventoryDrafts.delete(draft)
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
  stageStockArrangement(stockId: string, draft: ScriptTransactionDraft): OriginalInventoryArrangementPlan {
    return draft.guard(() => {
      check(stockId === this.options.content.stockId, 'arrangement requires the captured stock Container')
      const captured = this.inventorySelection(stockId, draft, false)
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
          stageLocations: (id, locations) => this.options.ownership.stageInventoryLocations(id, locations, draft),
        },
        { ownerId: stockId, direction: 'horizontal' },
      )
      const staged = this.inventorySelection(stockId, draft, false)
      this.checkSelection(captured, staged, 'repair')
      this.pinInventory(draft, () =>
        this.checkSelection(staged, this.inventorySelection(stockId, draft, false), 'arrange'),
      )
      return plan
    })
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
  barterItemFacts(itemId: string, draft: ScriptTransactionDraft): OriginalBarterItemFacts | null {
    return draft.guard(() => {
      const ownership = this.options.ownership,
        view = ownership.itemView(itemId, draft)
      check(view && !view.destroyed && view.entity.sourcePath === itemId, 'barter item is missing or destroyed')
      const entity = view.entity
      if (entity.base.type === 'Key') {
        const key = this.commonSource(entity)
        check(key?.type === 'Key', 'Key lacks captured fixed lifecycle metadata')
        this.pinFixedKey(draft, entity, key as OriginalKeyLifecycleItem)
        return null
      }
      const source = this.barterSource(entity)
      if (!source) {
        this.startupTemplate(entity)
        this.pinInventory(draft, () => {
          this.startupTemplate(entity)
        })
        return null
      }
      this.pinInventory(draft, () => check(this.barterSource(entity) === source, 'barter source allocation changed'))
      if (!nativeTypes.has(source.type)) return null
      check(
        this.fixed.get(itemId)?.entity === entity || this.options.itemSourceMember?.(entity),
        'ordinary barter requires fixed stock or retained source5 lineage',
      )
      const held = () => {
        const current = ownership.itemView(itemId, draft)
        check(
          current &&
            current.entity === entity &&
            !current.destroyed &&
            current.projectedInventory &&
            (current.parent === this.pc.sourcePath || current.parent === this.options.content.stockId),
          'ordinary barter item is outside reviewed held PC or stock ownership',
        )
        this.inventoryOwner(current.parent, draft)
        return current
      }
      held()
      this.pinInventory(draft, () => {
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

  /** Only exact ordinary items already held by the reviewed PC are sale
   * candidates. Native acceptance, BuyObject17, merchant flags and price remain
   * separate services. The source pin permits a legitimate PC->stock transfer
   * later in this same draft, without adopting a different item or source. */
  saleItemFacts(itemId: string, draft: ScriptTransactionDraft): SourceSaleItemFacts | null {
    return draft.guard(() => {
      const ownership = this.options.ownership,
        view = ownership.itemView(itemId, draft)
      check(
        view && !view.destroyed && view.parent === this.pc.sourcePath && view.projectedInventory,
        'sale item must be held by the exact reviewed PC',
      )
      this.inventoryOwner(this.pc.sourcePath, draft)
      const facts = this.barterItemFacts(itemId, draft)
      if (!facts) return null
      const source = this.barterSource(view.entity)
      check(source && nativeTypes.has(source.type), 'sale item lacks exact ordinary source lineage')
      this.pinInventory(draft, () => {
        this.inventoryOwner(this.pc.sourcePath, draft)
        check(this.barterSource(view.entity) === source, 'sale source allocation or fields changed')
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
  assertHeldNativeItemDecayNoop(itemId: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const ownership = this.options.ownership,
        initial = ownership.itemView(itemId, draft)
      if (initial?.entity === this.#startingClothing && merchantNativeReview.call(this, initial.entity)) {
        const entity = initial.entity,
          current = () => {
            check(merchantNativeReview.call(this, entity), 'held starting clothing lost its actual startup source')
            const view = ownership.itemView(itemId, draft)
            check(
              view &&
                view.entity === entity &&
                !view.destroyed &&
                view.projectedInventory &&
                view.parent === this.pc.sourcePath,
              'starting clothing decay no-op requires the controlled PC holder',
            )
            this.inventoryOwner(this.pc.sourcePath, draft)
          }
        current()
        this.pinInventory(draft, current)
        return
      }
      if (initial?.entity.base.type === 'Key') {
        const entity = initial.entity,
          source = this.commonSource(entity)
        check(source?.type === 'Key', 'held Key decay requires exact fixed lifecycle metadata')
        const current = () => {
          check(this.commonSource(entity) === source, 'held Key decay source allocation changed')
          const view = ownership.itemView(itemId, draft)
          check(
            view &&
              view.entity === entity &&
              !view.destroyed &&
              view.projectedInventory &&
              view.parent === this.pc.sourcePath,
            'fixed Key decay no-op requires the controlled PC holder',
          )
          check(
            this.inventoryOwner(this.pc.sourcePath, draft).view.entity.base.prototype !== 3043,
            'junk-pile Key decay needs a separate profile',
          )
        }
        current()
        this.pinFixedKey(draft, entity, source as OriginalKeyLifecycleItem)
        this.pinInventory(draft, current)
        return
      }
      check(initial && nativeTypes.has(initial.entity.base.type), 'held decay requires a reviewed ordinary native item')
      const entity = initial.entity,
        source = this.barterSource(entity)
      check(
        source && (this.fixed.get(itemId)?.entity === entity || this.options.itemSourceMember?.(entity)),
        'held decay requires exact fixed or source5 birth lineage',
      )
      const current = () => {
        check(this.barterSource(entity) === source, 'held decay source allocation changed')
        const view = ownership.itemView(itemId, draft)
        check(
          view &&
            view.entity === entity &&
            !view.destroyed &&
            view.projectedInventory &&
            (view.parent === this.pc.sourcePath || view.parent === this.options.content.stockId),
          'native decay no-op requires exact held PC or stock parent',
        )
        const holder = this.inventoryOwner(view.parent, draft).view.entity
        check(holder.base.prototype !== 3043, 'junk-pile decay eligibility requires a separate native profile')
      }
      current()
      this.pinInventory(draft, current)
    })
  }

  /**00466A00 runs after Insert21. Its Key branch can append into a Ring and
   * consume the retained item, so only the real candidate's absent-Ring branch
   * is admitted. A pre-insertion absence check cannot replace this finalizer. */
  assertKeyInsertionFinalizerNoop(itemId: string, recipientId: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      if (recipientId === this.pc.id) recipientId = this.pc.sourcePath
      check(recipientId === this.pc.sourcePath, 'fixed Key finalizer requires the controlled PC')
      const view = this.options.ownership.itemView(itemId, draft),
        source = view ? this.commonSource(view.entity) : null
      check(view && source?.type === 'Key', 'fixed Key finalizer lacks captured source metadata')
      const current = () => {
        const final = this.options.ownership.itemView(itemId, draft)
        check(
          final &&
            final.entity === view.entity &&
            !final.destroyed &&
            final.projectedInventory &&
            final.parent === recipientId,
          'fixed Key finalizer requires the retained Key held by the controlled PC',
        )
        this.assertNoCandidateKeyRing(draft)
      }
      current()
      this.pinFixedKey(draft, view.entity, source as OriginalKeyLifecycleItem)
      this.pinInventory(draft, current)
    })
  }

  private assertNoCandidateKeyRing(draft: ScriptTransactionDraft): false {
    const ownership = this.options.ownership,
      selected = this.inventoryOwner(this.pc.sourcePath, draft),
      ids = new Set<string>()
    check(selected.view.entries.length <= 120, 'PC inventory exceeds the native grid bound')
    for (const [slot, entry] of selected.view.entries.entries()) {
      const current = ownership.itemView(entry.id, draft)
      check(
        entry.slot === slot &&
          !ids.has(entry.id) &&
          current &&
          !current.destroyed &&
          current.parent === this.pc.sourcePath &&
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

  validateOwnership(snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>): void {
    check(this.reviewStockContainer(this.stock.entity), 'stock Container is outside the reviewed source allocation')
    const publicationLayout = hasOriginalInventoryLayoutReview(snapshot)
    const saved = new Map(snapshot.items.map(row => [row.id, row]))
    for (const row of snapshot.items) {
      const record = records.get(row.id)
      if (!this.options.capturedFixedKeys || record?.type !== 'Key') continue
      const source = this.commonSource(record.entity)
      // Original ownership is needed for rewind; the only newly admitted
      // lifecycle outcome is held by this PC. No ground, stock, destroyed or
      // third-party Key state may enter through checkpoint validation.
      check(
        source?.type === 'Key' &&
          (row.parent === this.pc.sourcePath ||
            (row.parent !== null && row.parent === (source as OriginalKeyLifecycleItem).ownerId)) &&
          !snapshot.destroyed.some(item => item.id === row.id),
        'fixed Key checkpoint is outside source owner or held-PC scope',
      )
    }
    for (const owner of snapshot.owners) {
      let type: 'Pc' | 'Npc' | 'Container'
      if (owner.id === this.options.ownership.actor.sourcePath) type = 'Pc'
      else if (owner.id === this.options.content.stockId) type = 'Container'
      else {
        let child: ItemRecord | undefined
        for (const record of records.values()) {
          if (record.generatedOwner === owner.id) {
            child = record
            break
          }
        }
        if (!child) continue
        const member = this.options.sourceMember(child.entity)
        check(member?.role === 'item' && member.ownerId === owner.id, 'candidate NPC lacks exact child lineage')
        type = 'Npc'
        this.checkCopiedEntries(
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
            footprint: () => this.footprint(record.entity, publicationLayout),
          }
        }),
      )
    }
    check(
      snapshot.owners.some(row => row.id === this.options.ownership.actor.sourcePath) &&
        snapshot.owners.some(row => row.id === this.options.content.stockId),
      'candidate PC or source stock is missing',
    )
  }

  private checkCopiedEntries(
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
      const source = this.copied.get(construction.children[slot]!.sourceId),
        item = entity(child.sourcePath)
      check(
        source &&
          graph.sourceCopies.get(source.sourceId) === child.sourcePath &&
          item === (child as unknown) &&
          (source.type === 'Ammo' ||
            (parent(child.sourcePath) === graph.npc.sourcePath && !destroyed(child.sourcePath))),
        'copied NPC selected source item or retained non-ammunition ownership changed',
      )
      check(item && this.barterSource(item) === source, 'copied NPC source component fields differ')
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
          this.options.gold()?.reviewGold(item) &&
          parent(entry.id) === graph.npc.sourcePath &&
          !destroyed(entry.id),
        'copied NPC tail is not one authoritative native Gold pile',
      )
      this.footprint(item)
    }
    return held
  }

  /** AI compares the live physical document with this validated projection;
   * same-draft candidate inventory is checked separately, never substituted for
   * physical state before authoritative participants apply their writes. */
  assertCopiedInventory(
    graph: StagedOriginalNpcCopy,
    draft?: ScriptTransactionDraft,
  ): { readonly inventory: readonly InventoryEntry[]; readonly goldId: string | null } {
    const entity = graph.npc as unknown as AuthorityEntity,
      member = this.options.sourceMember(entity)
    check(
      member?.graph === graph &&
        member.role === 'npc' &&
        member.active &&
        member.sourceId === this.options.content.sourceNpcId,
      'NPC inventory query requires active exact source lineage',
    )
    const validate = (current?: ScriptTransactionDraft) => {
      const entries = this.options.ownership.ownedEntries(entity.sourcePath, current)
      const held = this.checkCopiedEntries(
        graph,
        entries,
        id => this.options.ownership.itemView(id, current)?.entity,
        id => this.options.ownership.itemView(id, current)?.invLocation,
        id => this.options.ownership.itemView(id, current)?.parent,
        id => this.options.ownership.isDestroyed(id, current),
      )
      const pile = this.options.gold()?.recipientPile(entity.sourcePath, current)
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

  reviewAdditionalRecipient(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): void {
    if (entity.sourcePath === this.options.content.stockId) {
      check(this.reviewStockContainer(entity, universe), 'stock Gold recipient lacks source proof')
      return
    }
    const member = this.options.sourceMember(entity, universe)
    check(
      member?.active &&
        member.role === 'npc' &&
        member.sourceId === this.options.content.sourceNpcId &&
        member.graph.npc === (entity as unknown) &&
        member.ownerId === entity.sourcePath &&
        (this.options.generator.copySource.npc.raw.Critter as { goldId: unknown }).goldId === null,
      'additional Gold recipient is outside active reviewed source lineage',
    )
    const owner = (universe?.owners ?? this.options.ownership.owners).get(entity.sourcePath)
    check(
      owner?.entity === entity && owner.component === entity.critter,
      'additional Gold recipient has no exact candidate owner',
    )
  }

  /** Source-backed default placement only. Normal transfer/Get hooks and the
   * sole ownership mutation remain the caller's same-draft responsibilities. */
  nativeItemInsertionHost(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    if (recipientId === this.pc.id) recipientId = this.pc.sourcePath
    check(
      recipientId === this.options.content.stockId || recipientId === this.pc.sourcePath,
      'native item insertion holder is outside the captured stock Container or current PC',
    )
    if (this.options.ownership.itemView(itemId, draft)?.entity.base.type === 'Key')
      check(recipientId === this.pc.sourcePath, 'fixed Key insertion requires the controlled PC')
    return this.insertionCapabilities(itemId, recipientId, draft, false)
  }

  private insertionHost(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertHost {
    return this.insertionCapabilities(itemId, recipientId, draft, true)
  }

  private insertionCapabilities(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
    goldItem: boolean,
  ): OriginalInventoryInsertHost {
    const ownership = this.options.ownership,
      actorId = ownership.actor.sourcePath
    const holder = ownership.owners.get(recipientId)?.entity
    const stock = recipientId === this.options.content.stockId
    check(
      holder && (stock || recipientId === actorId || (goldItem && holder.base.type === 'Npc')),
      'insertion holder is outside the reviewed source profile',
    )
    if (stock) check(this.reviewStockContainer(holder), 'stock insertion holder lacks source proof')
    else if (recipientId === actorId) {
      this.inventoryOwner(actorId, draft)
      this.pinInventory(draft, () => {
        this.inventoryOwner(actorId, draft)
      })
    } else if (recipientId !== actorId) this.reviewAdditionalRecipient(holder)
    const incoming = ownership.itemView(itemId, draft)
    check(
      incoming &&
        !incoming.destroyed &&
        (goldItem
          ? incoming.entity.base.type === 'Gold' &&
            incoming.entity.base.prototype === 9076 &&
            this.options.gold()?.reviewGold(incoming.entity)
          : this.reviewNativeItem(incoming.entity)),
      'incoming item is not a reviewed native source allocation',
    )
    const dagger = !goldItem && this.options.fixedDaggerSource?.(incoming.entity),
      source = goldItem || dagger ? null : this.commonSource(incoming.entity),
      clothing = !goldItem && incoming.entity === this.starterClothing ? this.startupTemplate(incoming.entity) : null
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
      this.pinFixedKey(draft, incoming.entity, source as OriginalKeyLifecycleItem)
      // A failed 00466510 check is an ordinary veto and may leave the Key with
      // its original holder. The mandatory post-Insert21 finalizer, rather than
      // this pre-insertion read, pins a successful final held-PC outcome.
    }
    const entries = () => {
      if (stock) check(this.reviewStockContainer(holder), 'stock insertion holder lacks current source proof')
      else if (recipientId === actorId) this.inventoryOwner(actorId, draft)
      return ownership.ownedEntries(recipientId, draft)
    }
    const view = (id: string) => ownership.itemView(id, draft) ?? fail('candidate inventory item is missing')
    const noKeyRing = () => {
      check(itemType === 'Key' && recipientId === actorId, 'KeyRing query requires a fixed Key and controlled PC')
      return this.assertNoCandidateKeyRing(draft)
    }
    if (itemType === 'Key') {
      noKeyRing()
      this.pinInventory(draft, () => {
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
        const value = entries().reduce((sum, row) => sum + this.weight(view(row.id).entity, undefined, draft), 0)
        check(
          Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
          'current inventory weight overflows native int32',
        )
        return value
      },
      readIncomingWeight: () => {
        check(!stock, 'native Container insertion does not read incoming weight')
        return goldItem ? 0 : this.weight(incoming.entity, undefined, draft)
      },
      readCarryCapacity: () => {
        check(!stock, 'native Container insertion does not read carry capacity')
        const value = recipientId === actorId ? this.options.pcCarryCapacity() : this.options.npcCarryCapacity(holder)
        check(
          Number.isInteger(value) && value !== null && value >= 1 && value <= 0x7fffffff,
          'effective source carry capacity is unavailable',
        )
        return value
      },
      readMagicTechComplexity: () => {
        check(!stock, 'native Container insertion does not read aptitude')
        if (dagger) {
          check(this.options.fixedDaggerSource?.(incoming.entity) === dagger, 'fixed dagger inventory source changed')
          return dagger.magicTechComplexity
        }
        const current = this.commonSource(incoming.entity),
          value =
            current?.fields.ITEM_MAGIC_TECH_COMPLEXITY ??
            this.startupTemplate(incoming.entity).fields.ITEM_MAGIC_TECH_COMPLEXITY
        check(
          typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
          'source item complexity is unavailable',
        )
        return value
      },
      readBackgroundId: () => {
        check(recipientId === actorId, 'native NPC background needs its own reviewed source service')
        const current = () => {
          this.inventoryOwner(actorId, draft)
          const pc = this.pc.pc,
            background = pc && typeof pc === 'object' ? Reflect.get(pc, 'background') : undefined
          check(
            background === this.options.startup.content.backgroundId && background === 0,
            'current PC background differs from reviewed startup source',
          )
          return background
        }
        const background = current()
        this.pinInventory(draft, () => {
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
            target.entity.base.type === 'Ammo' && this.reviewNativeItem(target.entity),
            'selected Ammo stack lacks its genuine Source/owner role',
          )
          const owner = this.options.ammoOwner?.() ?? null
          check(owner, 'selected Ammo stack requires the defining owner')
          readAuthorityAmmoOwnerIdentity(owner, ownership)
          const projection = readAuthorityAmmoItemProjection(owner, target.entity, draft),
            targetSource = this.commonSource(target.entity)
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
          footprint: () => this.footprint(view(entry.id).entity),
        })),
      readIncomingFootprint: () => this.footprint(incoming.entity),
    }
  }
}

// Capture the actual implementation once; shadowing public/TS-private methods
// on a genuine host cannot turn arbitrary DTOs into a spell source proof.
const itemSpellBarterSource = OriginalMerchantInventoryHost.prototype['barterSource']
const reviewItemSpellProof = OriginalMerchantInventoryHost.prototype['reviewItemSpellProof']
const reviewItemSpellOrigin = OriginalMerchantInventoryHost.prototype['reviewItemSpellOrigin']

const merchantSourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
const merchantSourceMetadata = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata
const merchantCommonSource = OriginalMerchantInventoryHost.prototype['commonSource']
const merchantStartupTemplate = OriginalMerchantInventoryHost.prototype['startupTemplate']
const merchantNativeReview = OriginalMerchantInventoryHost.prototype.reviewNativeItem
const reviewInventoryGold = AuthorityGold.prototype.reviewGold

const merchantKeyInventoryFootprint = OriginalMerchantInventoryHost.prototype.capturedKeyInventoryFootprint
/** Actual captured Key source only; no spell-facet or generic1x1 fallback. */
export function readOriginalCapturedKeyInventoryFootprint(
  owner: OriginalMerchantInventoryHost,
  entity: ItemEntity,
  ownership: InventoryOwnership,
  metadataFence?: OriginalInventoryMetadataFence,
): OriginalInventoryFootprint {
  return inventorySourceApply(merchantKeyInventoryFootprint, owner, [entity, ownership, metadataFence])
}

const inventoryMetadataItemSpellSource = OriginalMerchantInventoryHost.prototype.itemSpellSource
/** Extra operand fence only; actual provider result/fault is always retained. */
export function reviewOriginalInventoryMetadataSupplier<T>(
  review: OriginalInventoryMetadataFence,
  supplier: () => T,
): T {
  return inventoryMetadataProvider(review, supplier)
}
function npcOrdinarySource(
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

const equipmentSelectionWeakGet = WeakMap.prototype.get,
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

const merchantWeaponAttackRecord = OriginalMerchantInventoryHost.prototype.weaponAttackRecord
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
