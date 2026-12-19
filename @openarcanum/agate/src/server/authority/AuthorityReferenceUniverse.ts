// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from './OriginalRuntimeReferences'

import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  recordAuthorityRawPlanningMap,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  captureOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  assertOwnedRegistryGeneration,
  copyOwnedRegistryGenerationEntries,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../shared/entity/OwnedRegistryGeneration'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager, {
  isManagerEntityAllocationLeaseCallbackFree,
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Entity, { readEntityNativeComponentNameCache } from '../../shared/entity/Entity'
import GameMap from '../../shared/map/GameMap'
import { Entity as NativeTypes } from '../../shared/entity/Enums'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  isOriginalRuntimeInitialRowCurrentMetadataCallbackFree,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import { originalStartingInventoryAllocationMember } from './OriginalStartingInventoryEcs'
import AuthorityNpcBirths, { readAuthorityNpcSourceMemberNative } from './AuthorityNpcBirths'
import AuthorityItemBirths from './AuthorityItemBirths'
import AuthorityContainerBirths from './AuthorityContainerBirths'
import AuthorityGold from './AuthorityGold'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
  assertAuthorityBloodRestoreBindings,
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import {
  assertAuthorityProjectileReferenceBindings,
  readAuthorityProjectileReferenceMember,
  assertAuthorityProjectileRestoreBindings,
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'
import { readAuthorityItemFinalCandidate, type AuthorityItemFinalCandidate } from './AuthorityItemTransactions'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type { GoldOwnershipUniverse } from './InventoryOwnership'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  captureFixedAllocationStructure,
  getFixedAllocationStructure,
  assertFixedAllocationStructure,
  isFixedAllocationStructureCallbackFree,
  captureFixedAllocationRosterReview,
  assertAllCanonicalComponentNamesCurrent,
  type AuthorityFixedAllocationStructure,
  type FixedRosterReviewBatch,
} from './AuthorityFixedAllocationStructure'
import { authorityProfile } from '../../shared/profiler/runtime'

/** Allocation provenance only. These capabilities grant no inventory, observer,
 * original pool, raw-handle, or native bootstrap authority. */
export type AuthorityReferenceLineageKind =
  | 'initial-source'
  | 'controlled'
  | 'initial-modern'
  | 'startup'
  | 'npc-copy'
  | 'item-birth'
  | 'container-birth'
  | 'gold-birth'
  | 'projectile-birth'
  | 'blood-birth'
export interface AuthorityReferenceUniverseMember {
  readonly key: string
  readonly entity: Entity
  readonly active: boolean
  readonly lineage: Readonly<{ kind: AuthorityReferenceLineageKind; key: string; sourceRowKey?: string }>
  assertCurrent(review?: AuthorityReferenceUniverseSupplierReview, retainedRegistry?: ReadonlyMap<string, Entity>): void
}
/** Invocation-local observation only. It never grants Source membership or
 * replaces a supplier result, and must not be retained by a capability. */
export type AuthorityReferenceUniverseSupplierReview = <T>(supplier: () => T) => T
const supplierApply = Reflect.apply,
  supplierDescriptor = Object.getOwnPropertyDescriptor,
  supplierOwn = Object.hasOwn,
  supplierPrototype = Object.getPrototypeOf,
  supplierIsProxy = types.isProxy
export function reviewAuthorityReferenceSupplier<T>(
  review: AuthorityReferenceUniverseSupplierReview,
  body: () => T,
): T {
  check(typeof review === 'function', 'synchronous reference supplier review required')
  let active = true,
    called = false,
    duplicate = false,
    failed = false,
    fault: unknown,
    result: T | undefined,
    actualBody: (() => T) | undefined = body
  try {
    review(() => {
      if (!active || called) {
        duplicate = true
        check(false, 'reference supplier must execute exactly once synchronously')
      }
      called = true
      try {
        result = actualBody!()
        return result
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    })
    check(called && !duplicate, 'reference supplier must execute exactly once synchronously')
    if (failed) throw fault
    return result as T
  } finally {
    active = false
    actualBody = undefined
    result = undefined
    fault = undefined
  }
}
/** Resolve only an ordinary DATA method path before the actual call. The
 * observer cannot provide a substitute method/result or hide getter dispatch. */
export function callAuthorityReferenceSupplier<T>(
  review: AuthorityReferenceUniverseSupplierReview,
  receiver: object,
  key: PropertyKey,
  args: readonly unknown[],
): T {
  check(
    (typeof key === 'string' || typeof key === 'number' || typeof key === 'symbol') &&
      receiver &&
      typeof receiver === 'object' &&
      !supplierIsProxy(receiver),
    'reference supplier receiver/key must be actual DATA',
  )
  let current: object | null = receiver,
    fn: unknown
  while (current) {
    check(!supplierIsProxy(current), 'reference supplier prototype must be actual DATA')
    const descriptor = supplierDescriptor(current, key)
    if (descriptor) {
      check(
        supplierOwn(descriptor, 'value') && typeof descriptor.value === 'function',
        'reference supplier must resolve DATA method: ' + supplierString(key),
      )
      fn = descriptor.value
      break
    }
    current = supplierPrototype(current)
  }
  check(typeof fn === 'function', 'reference supplier method is unavailable: ' + supplierString(key))
  return reviewAuthorityReferenceSupplier(review, () => supplierApply(fn, receiver, args) as T)
}
const supplierKeys = Reflect.ownKeys,
  supplierCreate = Object.create,
  supplierDefine = Object.defineProperty,
  supplierSetPrototype = Object.setPrototypeOf,
  supplierArray = Array.isArray,
  supplierFinite = Number.isFinite,
  supplierSafeInteger = Number.isSafeInteger,
  supplierString = String,
  supplierFreeze = Object.freeze,
  supplierStringify = JSON.stringify,
  supplierObjectPrototype = Object.prototype,
  supplierArrayPrototype = Array.prototype,
  supplierSeen = WeakSet,
  supplierSeenHas = WeakSet.prototype.has,
  supplierSeenAdd = WeakSet.prototype.add,
  supplierSeenDelete = WeakSet.prototype.delete
function supplierData(object: unknown, key: PropertyKey): unknown {
  check(
    object && typeof object === 'object' && !supplierIsProxy(object),
    'reference supplier result must be actual DATA',
  )
  const field = supplierDescriptor(object, key)
  check(
    field && supplierOwn(field, 'value'),
    'reference supplier result field must be own DATA: ' + supplierString(key),
  )
  return field.value
}
function supplierPrimitive(object: unknown, key: PropertyKey, kind: 'string' | 'number' | 'boolean'): any {
  const value = supplierData(object, key)
  check(
    typeof value === kind && (kind !== 'number' || supplierFinite(value as number)),
    'reference supplier result scalar differs: ' + supplierString(key),
  )
  return value
}
/** Detached JSON DATA only. This is not a Source capability. Clone the entire
 * hash input in original key/index order so no nested/root toJSON or getter
 * can run between actual fenced suppliers. */
export function captureAuthorityReferenceSupplierJson(value: unknown): unknown {
  const seen = new supplierSeen<object>()
  let nodes = 0
  const copy = (input: unknown, depth: number): unknown => {
    check(++nodes <= 256 && depth <= 8, 'reference supplier JSON result exceeds its bounded DATA domain')
    if (input === null || typeof input === 'string' || typeof input === 'boolean') return input
    if (typeof input === 'number') {
      check(supplierFinite(input), 'reference supplier JSON number must be finite')
      return input
    }
    check(
      input && typeof input === 'object' && !supplierIsProxy(input),
      'reference supplier JSON result requires primitive or plain DATA',
    )
    const array = supplierArray(input),
      prototype = supplierPrototype(input)
    check(
      prototype === null || prototype === (array ? supplierArrayPrototype : supplierObjectPrototype),
      'reference supplier JSON prototype is unsupported',
    )
    let parent: object | null = input
    while (parent) {
      check(!supplierIsProxy(parent), 'reference supplier JSON prototype must be actual DATA')
      check(!supplierDescriptor(parent, 'toJSON'), 'reference supplier JSON callbacks are unsupported')
      parent = supplierPrototype(parent)
    }
    check(!supplierApply(supplierSeenHas, seen, [input]), 'reference supplier JSON result is cyclic')
    supplierApply(supplierSeenAdd, seen, [input])
    const keys = supplierKeys(input),
      result: Record<string, unknown> | unknown[] = array ? supplierSetPrototype([], null) : supplierCreate(null)
    if (array) {
      const length = supplierData(input, 'length')
      check(
        typeof length === 'number' &&
          supplierSafeInteger(length) &&
          length >= 0 &&
          length <= 128 &&
          keys.length === length + 1,
        'reference supplier JSON array must be bounded and dense',
      )
      for (let i = 0; i < length; i++)
        supplierDefine(result, '' + i, {
          __proto__: null,
          value: copy(supplierData(input, '' + i), depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        } as PropertyDescriptor)
    } else
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i]!
        check(typeof key === 'string', 'reference supplier JSON symbol fields are unsupported')
        const descriptor = supplierDescriptor(input, key)!
        check(supplierOwn(descriptor, 'value'), 'reference supplier JSON fields must be own DATA')
        if (descriptor.enumerable)
          supplierDefine(result, key, {
            __proto__: null,
            value: copy(descriptor.value, depth + 1),
            enumerable: true,
            writable: true,
            configurable: true,
          } as PropertyDescriptor)
      }
    supplierApply(supplierSeenDelete, seen, [input])
    return result
  }
  return copy(value, 0)
}
function supplierDigest(values: readonly unknown[]): string {
  return createHash('sha256')
    .update(supplierStringify(captureAuthorityReferenceSupplierJson(values)))
    .digest('hex')
}
function supplierTemplate(
  member: unknown,
): Readonly<{ declaration: unknown; contentIdentity: string; sourceSha256: string; active: boolean }> {
  const template = supplierData(member, 'template'),
    declaration = captureAuthorityReferenceSupplierJson(supplierData(member, 'declaration'))
  return {
    declaration,
    contentIdentity: supplierPrimitive(template, 'contentIdentity', 'string'),
    sourceSha256: supplierPrimitive(template, 'sourceSha256', 'string'),
    active: supplierPrimitive(member, 'active', 'boolean'),
  }
}
export interface AuthorityReferenceInitialWorld {
  readonly profile: 'authority-reference-initial-v1'
  readonly version: 1
  readonly identity: string
  dispose(): void
}
export interface AuthorityReferenceUniverse {
  readonly profile: 'authority-reference-universe-v1'
  readonly version: 1
  readonly identity: string
  /** After the common registration and metadata publish, release all temporary
   * draft/restore scopes and review the committed hosts instead. */
  publish(review?: AuthorityReferenceUniverseSupplierReview): void
  dispose(): void
}
export interface AuthorityReferenceInitialOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: Entity
  /** Exact converted initial declarations, captured before startup. This list
   * may include selected source rows; their stronger branded proof wins. */
  readonly modernInitial: readonly Entity[]
  readonly contentIdentity: string
  readonly sourceRows?: OriginalRuntimeInitialRows
  /** Protect only allocation identity and component links. Gameplay data stays mutable. */
  readonly fixedInitialStructure?: boolean
  /** Catalog-owned canonical templates retain their independent descriptor receipts. */
  readonly fixedStructureExcludedPrototypes?: readonly number[]
}
export interface AuthorityReferenceUniverseOptions {
  readonly initial: AuthorityReferenceInitialWorld
  readonly registration?: StagedEntityRegistration
  readonly itemCandidate?: Readonly<{ transactions: AuthorityItemTransactions; value: AuthorityItemFinalCandidate }>
  readonly npcBirths?: AuthorityNpcBirths | readonly AuthorityNpcBirths[]
  readonly itemBirths?: AuthorityItemBirths
  readonly containerBirths?: AuthorityContainerBirths
  readonly bloodBirths?: AuthorityBloodBirths
  readonly projectileBirths?: AuthorityProjectileBirths
  readonly bloodRestore?: AuthorityBloodBirthRestore
  readonly projectileRestore?: AuthorityProjectileBirthRestore
  readonly gold?: AuthorityGold
  readonly ownershipUniverse?: GoldOwnershipUniverse
  /** Gold restore lineage must come from this Gold service's exact prepared
   * universe, never a generic NPC/Item/Container ownership partition. */
  readonly goldOwnershipUniverse?: GoldOwnershipUniverse
  /** Exact NPC host partition before Container owners join the final universe. */
  readonly npcOwnershipUniverse?: GoldOwnershipUniverse
}
type Lineage = AuthorityReferenceUniverseMember['lineage']
interface Allocation {
  readonly entity: WeakRef<Entity>
  readonly id: string
  readonly sourcePath: string
  readonly type: string
  readonly prototypeId: number
  readonly base: WeakRef<Entity['base']>
  readonly prototype: WeakRef<Entity>
  readonly components: WeakRef<Entity['components']>
  readonly tokens: readonly Entity['components'][number][]
  readonly objects: readonly WeakRef<object>[]
  readonly aliases: readonly (WeakRef<object> | undefined)[]
  lease?: EntityAllocationLease
  nativeRegistration?: StagedEntityRegistration
  structure?: AuthorityFixedAllocationStructure
}
interface InitialBinding {
  readonly manager: WeakRef<Manager>
  readonly maps: WeakRef<ReadonlyMap<string, AuthorityMap>>
  readonly mapRows: readonly (readonly [string, WeakRef<AuthorityMap>])[]
  readonly player: WeakRef<Entity>
  readonly sourceRows?: OriginalRuntimeInitialRows
  readonly rows: Map<Entity, { readonly allocation: Allocation; readonly lineage: Lineage; readonly active: true }>
}
interface MemberRow {
  readonly allocation: Allocation
  readonly key: string
  readonly active: boolean
  readonly lineage: Lineage
  readonly sealedEntity?: Entity
}
interface FixedRosterReview {
  readonly structure: AuthorityFixedAllocationStructure
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly review: NonNullable<ReturnType<typeof captureFixedAllocationRosterReview>>
}
const fixedRosterReviews = new WeakMap<MemberRow, FixedRosterReview>()
interface RetainedRosterPass extends FixedRosterReviewBatch {
  reusedMemberships: number
}
interface UniverseBinding {
  readonly initial: AuthorityReferenceInitialWorld
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly registryRows: readonly (readonly [string, Entity])[]
  readonly registryStamp: OwnedRegistryGenerationToken | undefined
  readonly rows: Map<string, MemberRow>
  readonly npcBirths: readonly AuthorityNpcBirths[]
  readonly itemBirths?: AuthorityItemBirths
  readonly containerBirths?: AuthorityContainerBirths
  readonly bloodBirths?: AuthorityBloodBirths
  readonly projectileBirths?: AuthorityProjectileBirths
  bloodRestore?: AuthorityBloodBirthRestore
  projectileRestore?: AuthorityProjectileBirthRestore
  readonly gold?: AuthorityGold
  registration?: StagedEntityRegistration
  nativeRegistration?: StagedEntityRegistration
  itemCandidate?: AuthorityReferenceUniverseOptions['itemCandidate']
  draft?: ScriptTransactionDraft
  ownershipUniverse?: GoldOwnershipUniverse
  goldOwnershipUniverse?: GoldOwnershipUniverse
  npcOwnershipUniverse?: GoldOwnershipUniverse
  published: boolean
}
const initials = new WeakMap<AuthorityReferenceInitialWorld, InitialBinding>()
const universes = new WeakMap<AuthorityReferenceUniverse, UniverseBinding>()
interface MemberMint {
  readonly universe: WeakRef<AuthorityReferenceUniverse>
  readonly row: WeakRef<MemberRow>
  readonly entity: WeakRef<Entity>
  readonly key: string
  readonly active: boolean
  readonly lineage: Lineage
  readonly assertCurrent: Function
}
const memberMints = new WeakMap<AuthorityReferenceUniverseMember, MemberMint>()
const fixedMemberViews = new WeakMap<MemberRow, AuthorityReferenceUniverseMember>()
interface NativeInitialDataAllocation {
  readonly allocation: Allocation
  readonly entity: Entity
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly tokens: readonly (string | Function)[]
  readonly selectors: readonly string[]
  readonly names: readonly string[]
  readonly nameFunction: Function
  readonly lease: EntityAllocationLease
  readonly leaseMethod: Function
}
interface NativeInitialMemberInvocation {
  readonly mode: 'fixed' | 'initial-data'
  readonly data?: NativeInitialDataAllocation
  readonly member: AuthorityReferenceUniverseMember | null
  readonly universe: AuthorityReferenceUniverse
  readonly binding: UniverseBinding
  readonly row: MemberRow
  readonly allocation: Allocation
  readonly structure: AuthorityFixedAllocationStructure | undefined
  readonly entity: Entity
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly key: string
  readonly sourceRows: OriginalRuntimeInitialRows
  readonly sourceKey: string
  readonly review: AuthorityReferenceUniverseSupplierReview
}
let nativeInitialMemberInvocation: NativeInitialMemberInvocation | null = null
const nativeInitialMemberAsync = types.isAsyncFunction
interface NativeUniverseRead {
  readonly universe: AuthorityReferenceUniverse
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly review: AuthorityReferenceUniverseSupplierReview
  readonly binding: UniverseBinding | null
  readonly rows: Map<string, MemberRow> | null
  readonly registryImage: readonly (readonly [string, Entity])[] | null
  readonly registryStamp: OwnedRegistryGenerationToken | undefined
  entered: boolean
  disabled: boolean
}
let nativeUniverseRead: NativeUniverseRead | null = null
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex')
function fail(message: string): never {
  throw new Error(`Authority reference universe: ${message}`)
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
function initial(value: AuthorityReferenceInitialWorld): InitialBinding {
  const binding = value && typeof value === 'object' ? initials.get(value) : undefined
  check(binding && binding.manager.deref() && binding.maps.deref(), 'unminted or disposed initial world')
  return binding
}
function scope(value: AuthorityReferenceUniverse): UniverseBinding {
  const binding = value && typeof value === 'object' ? universes.get(value) : undefined
  check(binding, 'unminted or disposed universe')
  return binding
}
/** Exact current role only; the defining owner authenticates its installed
 * accessor without dispatching an unknown getter. Native own DATA stays exact. */
function currentRegistry(manager: Manager): ReadonlyMap<string, Entity> {
  check(
    manager && typeof manager === 'object' && !supplierIsProxy(manager),
    'reference registry Manager must be actual DATA',
  )
  const d = supplierDescriptor(manager, 'entities')
  if (d && supplierOwn(d, 'value')) return d.value as ReadonlyMap<string, Entity>
  const owned = readOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (owned !== null) return owned
  return supplierData(manager, 'entities') as ReadonlyMap<string, Entity>
}
function assertRegistryImage(
  registry: ReadonlyMap<string, Entity>,
  rows: readonly (readonly [string, Entity])[],
  stamp: OwnedRegistryGenerationToken | undefined,
  sizeFault: string,
  orderFault = sizeFault,
): void {
  if (stamp) {
    assertOwnedRegistryGeneration(stamp, registry)
    const current = readOwnedRegistryGenerationMetadata(registry)
    check(current && current.stamp === stamp && current.size === rows.length, sizeFault)
    return
  }
  const actual = initialCaptureRows(registry)
  check(actual.length === rows.length, sizeFault)
  for (let index = 0; index < actual.length; index++)
    check(actual[index]![0] === rows[index]![0] && actual[index]![1] === rows[index]![1], orderFault)
}
function reviewMaps(binding: InitialBinding, manager: Manager): ReadonlyMap<string, AuthorityMap> {
  const maps = binding.maps.deref()
  check(
    binding.manager.deref() === manager && maps && maps.size === binding.mapRows.length,
    'initial world binding expired',
  )
  for (const [id, reference] of binding.mapRows) {
    const map = reference.deref()
    check(
      map && maps.get(id) === map && map.id === id && map.entityManager === (manager as unknown),
      'canonical map binding changed',
    )
  }
  return maps
}
function captureAllocation(entity: Entity, manager: Manager, registered: boolean): Allocation {
  check(
    entity instanceof Entity &&
      entity.manager === manager &&
      entity.base &&
      typeof entity.id === 'string' &&
      entity.id &&
      typeof entity.sourcePath === 'string' &&
      entity.sourcePath &&
      NativeTypes.enums.some(type => type.key === (entity.base.type === 'KeyRing' ? 'Keyring' : entity.base.type)),
    'unsupported allocation',
  )
  const prototype = manager.prototypes.get(String(entity.base.prototype))
  check(prototype, 'canonical prototype required')
  const objects = entity.components.map(token => Reflect.get(entity, Entity.componentToName(token)) as object)
  check(
    objects.every(object => !!object && typeof object === 'object'),
    'component identity required',
  )
  return {
    entity: new WeakRef(entity),
    id: entity.id,
    sourcePath: entity.sourcePath,
    type: entity.base.type,
    prototypeId: entity.base.prototype,
    base: new WeakRef(entity.base),
    prototype: new WeakRef(prototype),
    components: new WeakRef(entity.components),
    tokens: Object.freeze([...entity.components]),
    objects: Object.freeze(objects.map(object => new WeakRef(object))),
    aliases: Object.freeze(
      objects.map(object => {
        const alias: unknown = Reflect.get(object, '_prototype')
        check(alias === undefined || (!!alias && typeof alias === 'object'), 'component prototype identity required')
        return alias === undefined ? undefined : new WeakRef(alias as object)
      }),
    ),
    ...(registered ? { lease: manager.captureEntityAllocation(entity) } : {}),
    ...(getFixedAllocationStructure(manager, entity)
      ? { structure: getFixedAllocationStructure(manager, entity)! }
      : {}),
  }
}

const allocationReviewAggregate = AggregateError,
  allocationReviewEvery = Array.prototype.every
const allocationReviewIterator: typeof Symbol.iterator = Symbol.iterator
const allocationReviewIsPromise = types.isPromise,
  allocationReviewPromise = Promise,
  allocationReviewPromisePrototype = Promise.prototype,
  allocationReviewThen = Promise.prototype.then,
  allocationReviewSpecies = Symbol.species,
  allocationReviewSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function discardAllocationReviewPromise(value: object): void {
  if (!allocationReviewIsPromise(value) || supplierPrototype(value) !== allocationReviewPromisePrototype) return
  const own = supplierDescriptor(value, 'constructor'),
    base = supplierDescriptor(allocationReviewPromisePrototype, 'constructor'),
    species = supplierDescriptor(allocationReviewPromise, allocationReviewSpecies)
  if (
    (!own || (supplierOwn(own, 'value') && own.value === allocationReviewPromise)) &&
    base &&
    supplierOwn(base, 'value') &&
    base.value === allocationReviewPromise &&
    species &&
    supplierOwn(species, 'get') &&
    species.get === allocationReviewSpeciesGetter
  )
    supplierApply(allocationReviewThen, value, [undefined, () => {}])
}
function allocationReviewFaults(first: unknown, second: unknown): AggregateError {
  const values = [first, second],
    iterable = {
      __proto__: null,
      [allocationReviewIterator]() {
        let index = 0
        return {
          __proto__: null,
          next() {
            return index < 2
              ? { __proto__: null, value: values[index++], done: false as const }
              : { __proto__: null, value: undefined, done: true as const }
          },
        }
      },
    }
  return new allocationReviewAggregate(iterable, 'Allocation supplier and independent DATA close failed')
}
/** The fenced role consumes native registry/map contents and DATA component
 * links. Unknown callbacks remain explicit suppliers; no whole component loop
 * is treated as atomic and no callback is retained past this read. */
function reviewAllocationWithSuppliers(
  row: Allocation,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  review: AuthorityReferenceUniverseSupplierReview,
): Entity {
  const native = nativeInitialMemberInvocation,
    nativeData = native?.mode === 'initial-data' ? native.data : undefined
  if (native)
    check(
      native.allocation === row &&
        native.manager === manager &&
        native.registry === registry &&
        native.maps === maps &&
        native.review === review &&
        memberMetadataData(row, 'structure')?.value === native.structure &&
        (!nativeData ||
          (nativeData.allocation === row &&
            nativeData.entity === native.entity &&
            nativeData.manager === manager &&
            nativeData.registry === registry &&
            nativeData.maps === maps)),
      'native initial member allocation does not match its bound invocation',
    )
  const entity = supplierApply(initialCaptureDeref, row.entity, []) as Entity | undefined
  check(entity, 'allocation expired')
  if (row.structure) {
    if (native) {
      check(
        native.mode !== 'initial-data' && native.entity === entity && native.structure === row.structure,
        'native initial member fixed entity does not match its bound invocation',
      )
      assertFixedAllocationStructure(row.structure, manager, entity, registry, maps)
    } else
      reviewAuthorityReferenceSupplier(review, () =>
        assertFixedAllocationStructure(row.structure!, manager, entity, registry, maps),
      )
    return entity
  }
  if (native)
    check(
      native.mode === 'initial-data' && nativeData && nativeData.entity === entity,
      'native initial member cannot enter unproved mutable allocation suppliers',
    )
  const base = supplierApply(initialCaptureDeref, row.base, []) as Entity['base'] | undefined,
    prototype = supplierApply(initialCaptureDeref, row.prototype, []) as Entity | undefined,
    components = supplierApply(initialCaptureDeref, row.components, []) as Entity['components'] | undefined,
    raw = createAuthorityRawPlanningData()
  try {
    check(base && prototype && components, 'allocation or component binding changed')
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    check(
      own(entity, 'manager') === manager &&
        own(entity, 'id') === row.id &&
        own(entity, 'sourcePath') === row.sourcePath &&
        own(entity, 'base') === base &&
        own(entity, 'components') === components &&
        field(base, 'type') === row.type &&
        field(base, 'prototype') === row.prototypeId,
      'allocation or component binding changed',
    )
    const canonical = own(manager, 'prototypes') as ReadonlyMap<string, Entity>,
      registered = own(manager, 'entities') as ReadonlyMap<string, Entity>,
      map = own(entity, 'map') as AuthorityMap,
      mapId = own(map, 'id'),
      prototypeKey = supplierString(row.prototypeId),
      tokens = readAuthorityRawPlanningArray(raw, components)
    check(
      typeof mapId === 'string' && initialCaptureMapManager(map) === manager && tokens.length === row.tokens.length,
      'allocation or component binding changed',
    )
    check(field(components, 'every') === allocationReviewEvery, 'allocation component dispatch must remain native DATA')
    for (let index = 0; index < tokens.length; index++) {
      check(tokens[index] === row.tokens[index], 'allocation component binding changed')
      const token = tokens[index]
      check(typeof token === 'string' || typeof token === 'function', 'allocation constructor token DATA required')
      if (typeof token === 'function') {
        field(token, 'componentName')
        field(token, 'name')
      }
    }
    const nameFunction = own(Entity, 'componentToName')
    check(typeof nameFunction === 'function', 'allocation component name DATA method required')
    const nativeGet = <K, V>(input: ReadonlyMap<K, V>, key: K): V | undefined => {
        check(input && typeof input === 'object' && !supplierIsProxy(input), 'allocation requires native Map DATA')
        if ((input as unknown) === registry || (input as unknown) === registered) {
          registryMapSize(input)
          return registryMapGet(input, key)
        }
        supplierApply(initialCaptureSize, input, [])
        return supplierApply(initialCaptureGet, input, [key]) as V | undefined
      },
      wasRegistered = nativeGet(registered, row.id) === entity,
      close = () => {
        let failed = false,
          fault: unknown
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          check(
            nativeGet(registry, row.id) === entity &&
              nativeGet(canonical, prototypeKey) === prototype &&
              nativeGet(maps, mapId) === map &&
              initialCaptureMapManager(map) === manager &&
              (nativeGet(registered, row.id) === entity) === wasRegistered,
            'allocation or component binding changed',
          )
        } catch (error) {
          if (failed) throw allocationReviewFaults(fault, error)
          throw error
        }
        if (failed) throw fault
      },
      observed: AuthorityReferenceUniverseSupplierReview = <T>(body: () => T): T => {
        let result: T | undefined,
          failed = false,
          fault: unknown
        try {
          result = reviewAuthorityReferenceSupplier(review, () => {
            close()
            let value: T | undefined,
              bad = false,
              error: unknown
            try {
              value = body()
            } catch (caught) {
              bad = true
              error = caught
            }
            try {
              close()
            } catch (caught) {
              if (bad) throw allocationReviewFaults(error, caught)
              throw caught
            }
            if (bad) throw error
            return value as T
          })
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          close()
        } catch (error) {
          if (failed) throw allocationReviewFaults(fault, error)
          throw error
        }
        if (failed) throw fault
        return result as T
      }
    // No supplied body: only these two known original provider calls may
    // consume the exact private initial-data allocation association.
    const nativeProvider = (operation: 'name' | 'lease', index = 0): unknown => {
      let result: unknown,
        failed = false,
        fault: unknown
      try {
        close()
        let value: unknown,
          bad = false,
          error: unknown
        try {
          check(
            nativeData &&
              native?.allocation === row &&
              nativeData.allocation === row &&
              nativeData.entity === entity &&
              nativeData.manager === manager &&
              nativeData.registry === registry &&
              nativeData.maps === maps &&
              nativeData.nameFunction === nameFunction,
            'native initial-data provider association changed',
          )
          if (operation === 'name')
            check(
              index >= 0 &&
                index < tokens.length &&
                tokens[index] === nativeData.tokens[index] &&
                readEntityNativeComponentNameCache(nativeData.selectors[index]) === nativeData.names[index],
              'native initial-data component-name metadata changed',
            )
          else
            check(
              row.lease === nativeData.lease &&
                isManagerEntityAllocationLeaseCallbackFree(manager, entity, nativeData.lease),
              'native initial-data lease metadata changed',
            )
          value =
            operation === 'name'
              ? supplierApply(nameFunction, Entity, [tokens[index]])
              : supplierApply(nativeData.leaseMethod, nativeData.lease, [])
        } catch (caught) {
          bad = true
          error = caught
        }
        try {
          close()
        } catch (caught) {
          if (bad) throw allocationReviewFaults(error, caught)
          throw caught
        }
        if (bad) throw error
        result = value
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        close()
      } catch (error) {
        if (failed) throw allocationReviewFaults(fault, error)
        throw error
      }
      if (failed) throw fault
      return result
    }
    close()
    for (let index = 0; index < tokens.length; index++) {
      const name = nativeData
        ? nativeProvider('name', index)
        : observed(() => supplierApply(nameFunction, Entity, [tokens[index]]))
      if (allocationReviewIsPromise(name)) discardAllocationReviewPromise(name as object)
      check(typeof name === 'string' && name.length <= 256, 'allocation component name must be a bounded primitive')
      const object = own(entity, name),
        expected = supplierApply(initialCaptureDeref, row.objects[index]!, []) as object | undefined,
        alias = row.aliases[index] ? supplierApply(initialCaptureDeref, row.aliases[index]!, []) : undefined
      check(object === expected && field(object, '_prototype') === alias, 'allocation or component binding changed')
    }
    if (wasRegistered) {
      row.lease ??= callAuthorityReferenceSupplier<EntityAllocationLease>(
        observed,
        manager,
        'captureEntityAllocation',
        [entity],
      )
      check(
        nativeData
          ? nativeProvider('lease')
          : callAuthorityReferenceSupplier<boolean>(observed, row.lease, 'isCurrent', []),
        'allocation lease expired',
      )
    } else check(!row.lease, 'previously registered allocation left the world')
    close()
    return entity
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}

/** A committed non-seed allocation is not a new birth. Pin its current DATA
 * shape before any lifecycle supplier, authenticate the actual Manager lifetime,
 * then reuse the existing minted lifecycle classifiers with fresh closes. */
function withCommittedAllocation<T>(
  entity: Entity,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  review: AuthorityReferenceUniverseSupplierReview,
  body: (allocation: Allocation, observed: AuthorityReferenceUniverseSupplierReview) => T,
): T {
  const raw = createAuthorityRawPlanningData()
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    check(own(entity, 'manager') === manager, 'committed allocation belongs to another Manager')
    const id = own(entity, 'id'),
      sourcePath = own(entity, 'sourcePath'),
      base = own(entity, 'base') as Entity['base'],
      components = own(entity, 'components') as Entity['components'],
      map = own(entity, 'map') as AuthorityMap,
      type = field(base, 'type'),
      prototypeId = field(base, 'prototype'),
      mapId = own(map, 'id'),
      canonical = own(manager, 'prototypes') as ReadonlyMap<string, Entity>
    check(
      typeof id === 'string' &&
        !!id &&
        typeof sourcePath === 'string' &&
        !!sourcePath &&
        typeof type === 'string' &&
        typeof prototypeId === 'number' &&
        supplierSafeInteger(prototypeId) &&
        typeof mapId === 'string',
      'committed allocation DATA identity required',
    )
    const prototypeKey = supplierString(prototypeId),
      prototype = supplierApply(initialCaptureGet, canonical, [prototypeKey]) as Entity | undefined,
      tokens = readAuthorityRawPlanningArray(raw, components),
      savedTokens: Entity['components'] = [],
      objects: WeakRef<object>[] = [],
      aliases: (WeakRef<object> | undefined)[] = [],
      names: string[] = []
    check(
      prototype &&
        tokens.length <= 64 &&
        field(components, 'every') === allocationReviewEvery &&
        field(components, 'map') === committedAllocationMap,
      'committed component dispatch must remain bounded native DATA',
    )
    // Pure primitive name admission pins every consumed component/alias BEFORE
    // actual component-name and lifecycle providers can mutate a later field.
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index]
      check(typeof token === 'string' || typeof token === 'function', 'committed component token DATA required')
      const declared = typeof token === 'string' ? token : field(token, 'componentName') || field(token, 'name')
      check(
        typeof declared === 'string' && declared.length > 0 && declared.length <= 256,
        'committed component name must be primitive DATA',
      )
      for (let at = 0; at < declared.length; at++) {
        const code = supplierApply(committedAllocationCharCode, declared, [at]) as number
        check(
          (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122),
          'committed component name requires an ordinary identifier',
        )
      }
      const first = supplierApply(committedAllocationSlice, declared, [0, 1]) as string,
        name =
          (supplierApply(committedAllocationLower, first, []) as string) +
          (supplierApply(committedAllocationSlice, declared, [1]) as string),
        part = own(entity, name),
        alias = field(part, '_prototype')
      check(
        part && typeof part === 'object' && (alias === undefined || alias === null || typeof alias === 'object'),
        'committed component/alias DATA required',
      )
      initialCaptureAppend(savedTokens, components[index]!)
      initialCaptureAppend(names, name)
      initialCaptureAppend(objects, new initialCaptureWeakRef(part))
      initialCaptureAppend(aliases, alias && typeof alias === 'object' ? new initialCaptureWeakRef(alias) : undefined)
    }
    const nameFunction = own(Entity, 'componentToName')
    check(typeof nameFunction === 'function', 'committed component-name DATA method required')
    stamp = captureManagerPlanningAllocation(manager, entity, registry)
    const nativeGet = <K, V>(input: ReadonlyMap<K, V>, key: K): V | undefined => {
        check(input && typeof input === 'object' && !supplierIsProxy(input), 'committed native Map required')
        if ((input as unknown) === registry) {
          registryMapSize(input)
          return registryMapGet(input, key)
        }
        supplierApply(initialCaptureSize, input, [])
        return supplierApply(initialCaptureGet, input, [key]) as V | undefined
      },
      close = () => {
        let failed = false,
          fault: unknown
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          assertManagerPlanningAllocation(manager, stamp!, entity, registry)
        } catch (error) {
          fault = failed ? allocationReviewFaults(fault, error) : error
          failed = true
        }
        try {
          check(
            currentRegistry(manager) === registry &&
              nativeGet(registry, id) === entity &&
              nativeGet(canonical, prototypeKey) === prototype &&
              nativeGet(maps, mapId) === map &&
              initialCaptureMapManager(map) === manager,
            'committed allocation canonical identity changed',
          )
        } catch (error) {
          fault = failed ? allocationReviewFaults(fault, error) : error
          failed = true
        }
        if (failed) throw fault
      },
      observed: AuthorityReferenceUniverseSupplierReview = <V>(supplier: () => V): V => {
        let result: V | undefined,
          failed = false,
          fault: unknown
        try {
          result = reviewAuthorityReferenceSupplier(review, () => {
            close()
            let value: V | undefined,
              bad = false,
              error: unknown
            try {
              value = supplier()
            } catch (caught) {
              bad = true
              error = caught
            }
            try {
              close()
            } catch (caught) {
              if (bad) throw allocationReviewFaults(error, caught)
              throw caught
            }
            if (bad) throw error
            return value as V
          })
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          close()
        } catch (error) {
          if (failed) throw allocationReviewFaults(fault, error)
          throw error
        }
        if (failed) throw fault
        return result as V
      }
    close()
    for (let index = 0; index < tokens.length; index++) {
      const name = observed(() => supplierApply(nameFunction, Entity, [tokens[index]]))
      if (allocationReviewIsPromise(name)) discardAllocationReviewPromise(name as object)
      check(name === names[index], 'committed component-name semantics differ')
    }
    const lease = callAuthorityReferenceSupplier<EntityAllocationLease>(observed, manager, 'captureEntityAllocation', [
      entity,
    ])
    if (allocationReviewIsPromise(lease)) discardAllocationReviewPromise(lease)
    const leaseStamp = captureManagerPlanningAllocationFromLease(manager, entity, registry, lease)
    try {
      assertManagerPlanningAllocation(manager, leaseStamp, entity, registry)
    } finally {
      disposeManagerPlanningAllocation(manager, leaseStamp)
    }
    const allocation: Allocation = {
      entity: new initialCaptureWeakRef(entity),
      id,
      sourcePath,
      type,
      prototypeId,
      base: new initialCaptureWeakRef(base),
      prototype: new initialCaptureWeakRef(prototype),
      components: new initialCaptureWeakRef(components),
      tokens: supplierFreeze(savedTokens),
      objects: supplierFreeze(objects),
      aliases: supplierFreeze(aliases),
      lease,
    }
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      result = body(allocation, observed)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed) throw allocationReviewFaults(fault, error)
      throw error
    }
    if (failed) throw fault
    return result as T
  } finally {
    try {
      if (stamp) disposeManagerPlanningAllocation(manager, stamp)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
}

/** Exact native registration rows, including staged allocations, use their
 * real private Spatial lifetime. No registered lease is manufactured. Every
 * actual name and lifecycle supplier stays inside this same DATA close. */
function assertRegisteredAllocationBinding(current: Allocation, row: Allocation): void {
  check(
    current.id === row.id &&
      current.sourcePath === row.sourcePath &&
      current.type === row.type &&
      current.prototypeId === row.prototypeId &&
      supplierApply(initialCaptureDeref, current.base, []) === supplierApply(initialCaptureDeref, row.base, []) &&
      supplierApply(initialCaptureDeref, current.prototype, []) ===
        supplierApply(initialCaptureDeref, row.prototype, []) &&
      supplierApply(initialCaptureDeref, current.components, []) ===
        supplierApply(initialCaptureDeref, row.components, []) &&
      current.tokens.length === row.tokens.length,
    'registered allocation binding changed',
  )
  for (let index = 0; index < current.tokens.length; index++)
    check(
      current.tokens[index] === row.tokens[index] &&
        supplierApply(initialCaptureDeref, current.objects[index]!, []) ===
          supplierApply(initialCaptureDeref, row.objects[index]!, []) &&
        (current.aliases[index] ? supplierApply(initialCaptureDeref, current.aliases[index]!, []) : undefined) ===
          (row.aliases[index] ? supplierApply(initialCaptureDeref, row.aliases[index]!, []) : undefined),
      'registered component binding changed',
    )
}
// Inspection only. The actual original name function still executes in the
// outer capture. A false result can never become an approval later in it.
function registeredBindingNamesNative(
  method: unknown,
  selectors: readonly string[],
  names: readonly string[],
  index?: number,
): boolean {
  try {
    if (method !== nativeInitialDataNameFunction || memberMetadataData(Entity, 'componentToName')?.value !== method)
      return false
    const first = index === undefined ? 0 : index,
      last = index === undefined ? selectors.length : index + 1
    for (let at = first; at < last; at++)
      if (readEntityNativeComponentNameCache(selectors[at]) !== names[at]) return false
    return true
  } catch {
    return false
  }
}
// A native comparison must not discover an accessor or Proxy in saved private
// metadata after its provider scope has been admitted.
function registeredBindingDataCurrent(
  row: Allocation,
  current: Allocation,
  entity: Entity,
  registration: StagedEntityRegistration,
): boolean {
  try {
    const keys = [
      'entity',
      'id',
      'sourcePath',
      'type',
      'prototypeId',
      'base',
      'prototype',
      'components',
      'tokens',
      'objects',
      'aliases',
      'nativeRegistration',
    ]
    for (let index = 0; index < keys.length; index++) if (!memberMetadataData(row, keys[index]!)) return false
    if (
      memberMetadataRef(memberMetadataData(row, 'entity')!.value, false) !== entity ||
      memberMetadataData(row, 'nativeRegistration')!.value !== registration
    )
      return false
    const vectors = ['tokens', 'objects', 'aliases'] as const
    for (let vector = 0; vector < vectors.length; vector++) {
      const key = vectors[vector]!
      const rows = memberMetadataData(row, key)!.value,
        length = memberMetadataData(rows, 'length')?.value
      if (!supplierArray(rows) || typeof length !== 'number' || length !== current.tokens.length) return false
      for (let index = 0; index < length; index++) {
        const value = memberMetadataData(rows, '' + index)
        if (!value) return false
        if (key === 'tokens') {
          if (value.value !== current.tokens[index]) return false
        } else if (value.value !== undefined) memberMetadataRef(value.value, false)
      }
    }
    const references = ['base', 'prototype', 'components']
    for (let index = 0; index < references.length; index++)
      memberMetadataRef(memberMetadataData(row, references[index]!)!.value, false)
    return true
  } catch {
    return false
  }
}
function withRegisteredAllocation<T>(
  entity: Entity,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  registration: StagedEntityRegistration,
  maps: ReadonlyMap<string, AuthorityMap>,
  review: AuthorityReferenceUniverseSupplierReview,
  body: (
    allocation: Allocation,
    observed: AuthorityReferenceUniverseSupplierReview,
    reuseCurrent?: (saved: Allocation) => boolean,
  ) => T,
  reuseBinding = false,
): T {
  const raw = createAuthorityRawPlanningData()
  let stamp: EntitySpatialAllocationStamp | undefined
  try {
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    check(own(entity, 'manager') === manager, 'registered allocation belongs to another Manager')
    const id = own(entity, 'id'),
      sourcePath = own(entity, 'sourcePath'),
      base = own(entity, 'base') as Entity['base'],
      components = own(entity, 'components') as Entity['components'],
      map = own(entity, 'map') as AuthorityMap,
      type = field(base, 'type'),
      prototypeId = field(base, 'prototype'),
      mapId = own(map, 'id'),
      canonical = own(manager, 'prototypes') as ReadonlyMap<string, Entity>
    check(
      typeof id === 'string' &&
        !!id &&
        typeof sourcePath === 'string' &&
        !!sourcePath &&
        typeof type === 'string' &&
        typeof prototypeId === 'number' &&
        supplierSafeInteger(prototypeId) &&
        typeof mapId === 'string',
      'registered allocation DATA identity required',
    )
    const prototypeKey = supplierString(prototypeId),
      prototype = supplierApply(initialCaptureGet, canonical, [prototypeKey]) as Entity | undefined,
      tokens = readAuthorityRawPlanningArray(raw, components),
      savedTokens: Entity['components'] = [],
      objects: WeakRef<object>[] = [],
      aliases: (WeakRef<object> | undefined)[] = [],
      names: string[] = [],
      selectors: string[] = []
    check(
      prototype &&
        tokens.length <= 64 &&
        field(components, 'every') === allocationReviewEvery &&
        field(components, 'map') === committedAllocationMap,
      'registered component dispatch must remain bounded native DATA',
    )
    // Pure primitive name admission pins every consumed component/alias BEFORE
    // actual component-name and lifecycle providers can mutate a later field.
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index]
      check(typeof token === 'string' || typeof token === 'function', 'registered component token DATA required')
      const declared = typeof token === 'string' ? token : field(token, 'componentName') || field(token, 'name')
      check(
        typeof declared === 'string' && declared.length > 0 && declared.length <= 256,
        'registered component name must be primitive DATA',
      )
      for (let at = 0; at < declared.length; at++) {
        const code = supplierApply(committedAllocationCharCode, declared, [at]) as number
        check(
          (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122),
          'registered component name requires an ordinary identifier',
        )
      }
      const first = supplierApply(committedAllocationSlice, declared, [0, 1]) as string,
        name =
          (supplierApply(committedAllocationLower, first, []) as string) +
          (supplierApply(committedAllocationSlice, declared, [1]) as string),
        part = own(entity, name),
        alias = field(part, '_prototype')
      check(
        part && typeof part === 'object' && (alias === undefined || alias === null || typeof alias === 'object'),
        'registered component/alias DATA required',
      )
      initialCaptureAppend(savedTokens, components[index]!)
      initialCaptureAppend(names, name)
      if (reuseBinding) initialCaptureAppend(selectors, declared)
      initialCaptureAppend(objects, new initialCaptureWeakRef(part))
      initialCaptureAppend(aliases, alias && typeof alias === 'object' ? new initialCaptureWeakRef(alias) : undefined)
    }
    const nameFunction = own(Entity, 'componentToName')
    check(typeof nameFunction === 'function', 'registered component-name DATA method required')
    const nativeState = readManagerNativeRegistration(manager, registration, registry)
    assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
    stamp = captureManagerSpatialAllocation(manager, entity)
    const nativeGet = <K, V>(input: ReadonlyMap<K, V>, key: K): V | undefined => {
        check(input && typeof input === 'object' && !supplierIsProxy(input), 'committed native Map required')
        if ((input as unknown) === registry) {
          registryMapSize(input)
          return registryMapGet(input, key)
        }
        supplierApply(initialCaptureSize, input, [])
        return supplierApply(initialCaptureGet, input, [key]) as V | undefined
      },
      close = () => {
        let failed = false,
          fault: unknown
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          assertManagerSpatialAllocation(manager, stamp!, entity)
          assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
          const next = readManagerNativeRegistration(manager, registration, registry)
          check(
            next.phase === nativeState.phase && next.completion === nativeState.completion,
            'native registration changed during supplier',
          )
        } catch (error) {
          fault = failed ? allocationReviewFaults(fault, error) : error
          failed = true
        }
        try {
          check(
            currentRegistry(manager) ===
              (nativeState.phase === 'applied' || nativeState.phase === 'published'
                ? nativeState.entityRegistry
                : nativeState.beforeRegistry) &&
              nativeGet(registry, id) === entity &&
              nativeGet(canonical, prototypeKey) === prototype &&
              nativeGet(maps, mapId) === map &&
              initialCaptureMapManager(map) === manager,
            'registered allocation canonical identity changed',
          )
        } catch (error) {
          fault = failed ? allocationReviewFaults(fault, error) : error
          failed = true
        }
        if (failed) throw fault
      },
      observed: AuthorityReferenceUniverseSupplierReview = <V>(supplier: () => V): V => {
        let result: V | undefined,
          failed = false,
          fault: unknown
        try {
          result = reviewAuthorityReferenceSupplier(review, () => {
            close()
            let value: V | undefined,
              bad = false,
              error: unknown
            try {
              value = supplier()
            } catch (caught) {
              bad = true
              error = caught
            }
            try {
              close()
            } catch (caught) {
              if (bad) throw allocationReviewFaults(error, caught)
              throw caught
            }
            if (bad) throw error
            return value as V
          })
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          close()
        } catch (error) {
          if (failed) throw allocationReviewFaults(fault, error)
          throw error
        }
        if (failed) throw fault
        return result as V
      }
    close()
    let nativeNames = reuseBinding && registeredBindingNamesNative(nameFunction, selectors, names)
    for (let index = 0; index < tokens.length; index++) {
      const name = observed(() => {
        // Recheck after every external reviewer pre-body phase. Once a provider
        // was unknown, later restoration cannot upgrade this capture to native.
        if (reuseBinding && !registeredBindingNamesNative(nameFunction, selectors, names, index)) nativeNames = false
        return supplierApply(nameFunction, Entity, [tokens[index]])
      })
      if (allocationReviewIsPromise(name)) discardAllocationReviewPromise(name as object)
      check(name === names[index], 'registered component-name semantics differ')
    }
    const allocation: Allocation = {
      entity: new initialCaptureWeakRef(entity),
      id,
      sourcePath,
      type,
      prototypeId,
      base: new initialCaptureWeakRef(base),
      prototype: new initialCaptureWeakRef(prototype),
      components: new initialCaptureWeakRef(components),
      tokens: supplierFreeze(savedTokens),
      objects: supplierFreeze(objects),
      aliases: supplierFreeze(aliases),
      nativeRegistration: registration,
    }
    let result: T | undefined,
      failed = false,
      fault: unknown
    const reuseCurrent = reuseBinding
      ? (saved: Allocation): boolean => {
          if (!nativeNames) return false
          close()
          if (
            !registeredBindingNamesNative(nameFunction, selectors, names) ||
            !registeredBindingDataCurrent(saved, allocation, entity, registration)
          ) {
            nativeNames = false
            return false
          }
          let failed = false,
            fault: unknown
          try {
            assertRegisteredAllocationBinding(allocation, saved)
          } catch (error) {
            failed = true
            fault = error
          }
          try {
            close()
          } catch (error) {
            if (failed) throw allocationReviewFaults(fault, error)
            throw error
          }
          if (failed) throw fault
          return true
        }
      : undefined
    try {
      result = reuseBinding ? body(allocation, observed, reuseCurrent) : body(allocation, observed)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed) throw allocationReviewFaults(fault, error)
      throw error
    }
    if (failed) throw fault
    return result as T
  } finally {
    try {
      if (stamp) disposeManagerSpatialAllocation(manager, stamp)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
}

function matchesAllocationComponent(
  row: Allocation,
  entity: Entity,
  token: Entity['components'][number],
  index: number,
): boolean {
  return (
    token === row.tokens[index] &&
    Reflect.get(entity, Entity.componentToName(token)) === row.objects[index]!.deref() &&
    Reflect.get(row.objects[index]!.deref()!, '_prototype') === row.aliases[index]?.deref()
  )
}

function reviewAllocationComponents(row: Allocation, entity: Entity, components: Entity['components']): boolean {
  const every = components.every
  if (every !== allocationReviewEvery || supplierIsProxy(components) || !supplierArray(components)) {
    return supplierApply(every, components, [
      (token: Entity['components'][number], index: number) => matchesAllocationComponent(row, entity, token, index),
    ])
  }
  // Match native every's fixed iteration limit and live reads, including
  // holes and changes made by a component accessor during the review.
  for (let index = 0, length = components.length; index < length; index++) {
    if (index in components && !matchesAllocationComponent(row, entity, components[index]!, index)) return false
  }
  return true
}

function reviewAllocation(
  row: Allocation,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  review?: AuthorityReferenceUniverseSupplierReview,
  sealedEntity?: Entity,
  retained = false,
): Entity {
  if (row.nativeRegistration) {
    check(review, 'allocating registration member requires a fresh supplier scope')
    const entity = supplierApply(initialCaptureDeref, row.entity, []) as Entity | undefined
    check(entity, 'registered allocation expired')
    return withRegisteredAllocation(entity, manager, registry, row.nativeRegistration, maps, review, current => {
      assertRegisteredAllocationBinding(current, row)
      return entity
    })
  }
  if (review) return reviewAllocationWithSuppliers(row, manager, registry, maps, review)
  if (row.structure) {
    const entity = row.entity.deref()
    check(entity, 'fixed allocation expired')
    assertFixedAllocationStructure(row.structure, manager, entity, registry, maps, retained)
    return entity
  }
  const entity = row.entity.deref(),
    base = row.base.deref(),
    prototype = row.prototype.deref(),
    components = row.components.deref()
  const sealedMembership = sealedEntity !== undefined && entity === sealedEntity
  check(
    entity &&
      base &&
      prototype &&
      components &&
      (sealedMembership || registry.get(row.id) === entity) &&
      entity.manager === manager &&
      entity.id === row.id &&
      entity.sourcePath === row.sourcePath &&
      entity.base === base &&
      base.type === row.type &&
      base.prototype === row.prototypeId &&
      manager.prototypes.get(String(row.prototypeId)) === prototype &&
      entity.components === components &&
      components.length === row.tokens.length &&
      reviewAllocationComponents(row, entity, components) &&
      entity.map &&
      maps.get(entity.map.id) === entity.map &&
      entity.map.entityManager === manager,
    'allocation or component binding changed',
  )
  const registered = manager.entities
  if ((sealedMembership && registered === registry) || registered.get(row.id) === entity) {
    row.lease ??= review
      ? callAuthorityReferenceSupplier<EntityAllocationLease>(review, manager, 'captureEntityAllocation', [entity])
      : manager.captureEntityAllocation(entity)
    check(
      review ? callAuthorityReferenceSupplier<boolean>(review, row.lease, 'isCurrent', []) : row.lease.isCurrent(),
      'allocation lease expired',
    )
  } else check(!row.lease, 'previously registered allocation left the world')
  return entity
}
function initialCapability(identity: string): AuthorityReferenceInitialWorld {
  const cap: AuthorityReferenceInitialWorld = Object.freeze({
    profile: 'authority-reference-initial-v1',
    version: 1,
    identity,
    dispose() {
      const binding = initials.get(cap)
      if (binding) {
        binding.rows.clear()
        initials.delete(cap)
      }
    },
  })
  return cap
}
export function captureAuthorityReferenceInitialWorld(
  options: AuthorityReferenceInitialOptions,
): AuthorityReferenceInitialWorld {
  const { manager, maps, player, sourceRows } = options
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      maps instanceof Map &&
      maps.size > 0 &&
      /^[a-f0-9]{64}$/.test(options.contentIdentity) &&
      Array.isArray(options.modernInitial) &&
      options.modernInitial.length <= 200000 &&
      player instanceof Entity &&
      manager.entities.get(player.id) === player &&
      player.base.type === 'Pc',
    'invalid initial authority world',
  )
  const modern = new Set(options.modernInitial)
  check(
    modern.size === options.modernInitial.length &&
      [...modern].every(entity => manager.entities.get(entity.id) === entity && entity !== player),
    'initial declarations are not exact allocations',
  )
  const mapRows = Object.freeze(
    [...maps].map(([id, map]) => {
      check(map.id === id && map.entityManager === (manager as unknown), 'canonical map required')
      return Object.freeze([id, new WeakRef(map)] as const)
    }),
  )
  const sourceIndex = new Map<string, string>()
  if (sourceRows)
    for (const row of readOriginalRuntimeInitialRows(sourceRows, manager))
      if (row.sourcePath !== null) {
        const key = JSON.stringify([row.mapId, row.sourcePath])
        check(!sourceIndex.has(key), 'ambiguous selected source path')
        sourceIndex.set(key, row.key)
      }
  const rows: InitialBinding['rows'] = new Map(),
    keys = new Set<string>()
  for (const entity of manager.entities.values()) {
    check(rows.size < 200000, 'initial allocation limit')
    const allocation = captureAllocation(entity, manager, true),
      sourceRowKey = sourceIndex.get(JSON.stringify([entity.map.id, entity.sourcePath]))
    let lineage: Lineage
    if (entity === player)
      lineage = Object.freeze({
        kind: 'controlled',
        key: digest([
          options.contentIdentity,
          'controlled',
          entity.sourcePath,
          allocation.type,
          allocation.prototypeId,
        ]),
      })
    else if (sourceRowKey !== undefined && sourceRows) {
      reviewOriginalRuntimeInitialRow(sourceRows, sourceRowKey, entity as unknown as AuthorityEntity)
      lineage = Object.freeze({ kind: 'initial-source', key: sourceRowKey, sourceRowKey })
    } else {
      check(modern.has(entity), 'initial allocation has no explicit declaration')
      lineage = Object.freeze({
        kind: 'initial-modern',
        key: digest([
          options.contentIdentity,
          entity.map.id,
          entity.sourcePath,
          allocation.type,
          allocation.prototypeId,
        ]),
      })
    }
    check(!keys.has(lineage.key), 'duplicate initial lineage')
    keys.add(lineage.key)
    rows.set(entity, { allocation, lineage, active: true })
  }
  const identity = digest([
    'authority-reference-initial-v1',
    options.contentIdentity,
    sourceRows?.identity ?? null,
    [...rows.values()].map(row => row.lineage).sort((a, b) => a.key.localeCompare(b.key)),
  ])
  const cap = initialCapability(identity),
    binding: InitialBinding = {
      manager: new WeakRef(manager),
      maps: new WeakRef(maps),
      mapRows,
      player: new WeakRef(player),
      sourceRows,
      rows,
    }
  initials.set(cap, binding)
  const canonical = reviewMaps(binding, manager)
  for (const row of rows.values()) reviewAllocation(row.allocation, manager, manager.entities, canonical)
  if (options.fixedInitialStructure === true) {
    const excluded = new Set(options.fixedStructureExcludedPrototypes ?? [])
    check(
      excluded.size <= 4096 && [...excluded].every(id => Number.isSafeInteger(id) && id > 0),
      'invalid fixed-structure prototype exclusions',
    )
    for (const row of rows.values()) {
      if (excluded.has(row.allocation.prototypeId)) continue
      const entity = row.allocation.entity.deref()!
      // Initial full admission precedes the irreversible identity protection.
      // The capability never replaces source/birth lineage or roster checks.
      reviewAllocation(row.allocation, manager, manager.entities, canonical)
      row.allocation.structure = captureFixedAllocationStructure(manager, entity)
      reviewAllocation(row.allocation, manager, manager.entities, canonical)
    }
  }
  return cap
}
function candidateContext(binding: UniverseBinding): ReturnType<typeof readAuthorityItemFinalCandidate> | undefined {
  return binding.itemCandidate
    ? readAuthorityItemFinalCandidate(binding.itemCandidate.value, binding.itemCandidate.transactions)
    : undefined
}
function classify(
  binding: UniverseBinding,
  entity: Entity,
  review?: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
): { lineage: Lineage; active: boolean } {
  const native = nativeInitialMemberInvocation
  if (native)
    check(
      native.binding === binding && native.entity === entity && native.review === review,
      'native initial member classification does not match its bound invocation',
    )
  const seed = initial(binding.initial),
    first = seed.rows.get(entity)
  if (first) {
    if (native)
      check(
        native.allocation === first.allocation &&
          native.row.lineage === first.lineage &&
          !!first.lineage.sourceRowKey &&
          native.sourceKey === first.lineage.sourceRowKey,
        'native initial member requires its bound initial Source row',
      )
    if (first.lineage.sourceRowKey) {
      if (native) {
        check(
          native.sourceRows === seed.sourceRows &&
            native.sourceKey === first.lineage.sourceRowKey &&
            native.review === review,
          'native initial member Source validator does not match its bound invocation',
        )
        if (native.mode === 'initial-data')
          check(
            isOriginalRuntimeInitialRowMetadataCallbackFree(
              seed.sourceRows,
              first.lineage.sourceRowKey,
              entity as unknown as AuthorityEntity,
              binding.manager,
            ),
            'native initial-data Source metadata changed',
          )
        reviewOriginalRuntimeInitialRow(
          seed.sourceRows!,
          first.lineage.sourceRowKey,
          entity as unknown as AuthorityEntity,
        )
      } else if (review)
        reviewAuthorityReferenceSupplier(review, () =>
          reviewOriginalRuntimeInitialRow(
            seed.sourceRows!,
            first.lineage.sourceRowKey!,
            entity as unknown as AuthorityEntity,
          ),
        )
      else
        reviewOriginalRuntimeInitialRow(
          seed.sourceRows!,
          first.lineage.sourceRowKey,
          entity as unknown as AuthorityEntity,
        )
    }
    // The initial classification is immutable. Original source admission above
    // is still live even when the classification has the same identity.
    return first
  }
  if (native) check(false, 'native initial member cannot enter dynamic lineage suppliers')
  if (review) return classifyFencedModern(binding, entity, review, nativeGraph)
  const candidates: { lineage: Lineage; active: boolean }[] = [],
    authority = entity as unknown as AuthorityEntity,
    startup = originalStartingInventoryAllocationMember(entity, binding.manager),
    draft = binding.draft
  if (startup) {
    startup.assertCurrent()
    candidates.push({
      active: true,
      lineage: Object.freeze({
        kind: 'startup',
        key: digest([startup.contentIdentity, startup.ordinal, startup.prototypeId, startup.sourceSha256]),
      }),
    })
  }
  for (const host of binding.npcBirths) {
    const npcUniverse = binding.npcOwnershipUniverse ?? binding.ownershipUniverse
    const member = host.sourceMember(authority, npcUniverse?.generated ? npcUniverse : undefined)
    if (!member) continue
    candidates.push({
      active: member.active,
      lineage: Object.freeze({
        kind: 'npc-copy',
        key: digest([member.templateHash, member.ownerId, member.sourceId, member.role]),
      }),
    })
  }
  const item = binding.itemBirths?.sourceMember(
    authority,
    binding.ownershipUniverse?.nativeItems ? binding.ownershipUniverse : undefined,
  )
  if (item) {
    item.assertCurrent()
    candidates.push({
      active: draft ? binding.itemBirths!.isActive(entity.sourcePath, draft) === true : item.active,
      lineage: Object.freeze({
        kind: 'item-birth',
        key: digest([item.declaration, item.template.contentIdentity, item.template.sourceSha256]),
      }),
    })
  }
  const container = binding.containerBirths?.sourceMember(
    authority,
    binding.ownershipUniverse?.nativeOwners ? binding.ownershipUniverse : undefined,
  )
  if (container) {
    container.assertCurrent()
    candidates.push({
      active: draft ? binding.containerBirths!.isActive(entity.sourcePath, draft) === true : container.active,
      lineage: Object.freeze({
        kind: 'container-birth',
        key: digest([container.declaration, container.template.contentIdentity, container.template.sourceSha256]),
      }),
    })
  }
  const gold = binding.gold?.referenceMember(
    authority,
    draft ? { draft } : binding.goldOwnershipUniverse ? { universe: binding.goldOwnershipUniverse } : undefined,
  )
  if (gold) {
    gold.assertCurrent()
    candidates.push({
      active: gold.active,
      lineage: Object.freeze({
        kind: 'gold-birth',
        key: digest([gold.declaration, gold.profile, gold.templateIdentity]),
      }),
    })
  }
  const projectile = binding.projectileBirths
    ? readAuthorityProjectileReferenceMember(
        binding.projectileBirths,
        authority,
        binding.manager,
        seed.maps.deref()!,
        binding.projectileRestore,
      )
    : null
  if (projectile) {
    projectile.assertCurrent()
    candidates.push({
      active: projectile.active,
      lineage: Object.freeze({
        kind: 'projectile-birth',
        key: digest([projectile.declaration, projectile.template.contentIdentity, projectile.template.sourceSha256]),
      }),
    })
  }
  const blood = binding.bloodBirths
    ? readAuthorityBloodReferenceMember(
        binding.bloodBirths,
        authority,
        binding.manager,
        seed.maps.deref()!,
        binding.bloodRestore,
      )
    : null
  if (blood) {
    blood.assertCurrent()
    candidates.push({
      active: blood.active,
      lineage: Object.freeze({
        kind: 'blood-birth',
        key: digest([blood.declaration, blood.template.contentIdentity, blood.template.sourceSha256]),
      }),
    })
  }
  check(
    candidates.length === 1,
    candidates.length
      ? 'allocation has conflicting lineage capabilities'
      : 'allocation has no minted lineage capability',
  )
  return candidates[0]!
}
/** Only consumed callback-return DATA is projected. This never authenticates
 * a new Source role and leaves the complete original no-fence branch above. */
function classifyFencedModern(
  binding: UniverseBinding,
  entity: Entity,
  review: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
): { lineage: Lineage; active: boolean } {
  const candidates: { lineage: Lineage; active: boolean }[] = [],
    authority = entity as unknown as AuthorityEntity,
    draft = binding.draft,
    append = (active: boolean, kind: Lineage['kind'], values: readonly unknown[]) =>
      supplierDefine(candidates, '' + candidates.length, {
        __proto__: null,
        value: { active, lineage: supplierFreeze({ kind, key: supplierDigest(values) }) },
        enumerable: true,
        writable: true,
        configurable: true,
      } as PropertyDescriptor),
    startup = reviewAuthorityReferenceSupplier(review, () =>
      originalStartingInventoryAllocationMember(entity, binding.manager, review),
    )
  if (startup) {
    supplierPrimitive(startup, 'contentIdentity', 'string')
    supplierPrimitive(startup, 'ordinal', 'number')
    supplierPrimitive(startup, 'prototypeId', 'number')
    supplierPrimitive(startup, 'sourceSha256', 'string')
    callAuthorityReferenceSupplier<void>(review, startup, 'assertCurrent', [review])
    append(true, 'startup', [
      supplierPrimitive(startup, 'contentIdentity', 'string'),
      supplierPrimitive(startup, 'ordinal', 'number'),
      supplierPrimitive(startup, 'prototypeId', 'number'),
      supplierPrimitive(startup, 'sourceSha256', 'string'),
    ])
  }
  for (let i = 0; i < binding.npcBirths.length; i++) {
    const host = binding.npcBirths[i]!,
      universe = binding.npcOwnershipUniverse ?? binding.ownershipUniverse,
      member = nativeGraph
        ? readAuthorityNpcSourceMemberNative(host, authority, universe?.generated ? universe : undefined, review)
        : callAuthorityReferenceSupplier<ReturnType<AuthorityNpcBirths['sourceMember']>>(review, host, 'sourceMember', [
            authority,
            universe?.generated ? universe : undefined,
            review,
          ])
    if (member)
      append(supplierPrimitive(member, 'active', 'boolean'), 'npc-copy', [
        supplierPrimitive(member, 'templateHash', 'string'),
        supplierPrimitive(member, 'ownerId', 'string'),
        supplierPrimitive(member, 'sourceId', 'string'),
        supplierPrimitive(member, 'role', 'string'),
      ])
  }
  const item = binding.itemBirths
    ? callAuthorityReferenceSupplier<ReturnType<AuthorityItemBirths['sourceMember']>>(
        review,
        binding.itemBirths,
        'sourceMember',
        [authority, binding.ownershipUniverse?.nativeItems ? binding.ownershipUniverse : undefined],
      )
    : null
  if (item) {
    supplierTemplate(item)
    callAuthorityReferenceSupplier<void>(review, item, 'assertCurrent', [])
    supplierTemplate(item)
    const active = draft
        ? callAuthorityReferenceSupplier<ReturnType<AuthorityItemBirths['isActive']>>(
            review,
            binding.itemBirths!,
            'isActive',
            [entity.sourcePath, draft],
          ) === true
        : undefined,
      fields = supplierTemplate(item)
    append(draft ? active! : fields.active, 'item-birth', [
      fields.declaration,
      fields.contentIdentity,
      fields.sourceSha256,
    ])
  }
  const container = binding.containerBirths
    ? callAuthorityReferenceSupplier<ReturnType<AuthorityContainerBirths['sourceMember']>>(
        review,
        binding.containerBirths,
        'sourceMember',
        [authority, binding.ownershipUniverse?.nativeOwners ? binding.ownershipUniverse : undefined],
      )
    : null
  if (container) {
    supplierTemplate(container)
    callAuthorityReferenceSupplier<void>(review, container, 'assertCurrent', [])
    supplierTemplate(container)
    const active = draft
        ? callAuthorityReferenceSupplier<ReturnType<AuthorityContainerBirths['isActive']>>(
            review,
            binding.containerBirths!,
            'isActive',
            [entity.sourcePath, draft],
          ) === true
        : undefined,
      fields = supplierTemplate(container)
    append(draft ? active! : fields.active, 'container-birth', [
      fields.declaration,
      fields.contentIdentity,
      fields.sourceSha256,
    ])
  }
  const gold = binding.gold
    ? callAuthorityReferenceSupplier<ReturnType<AuthorityGold['referenceMember']>>(
        review,
        binding.gold,
        'referenceMember',
        [
          authority,
          draft ? { draft } : binding.goldOwnershipUniverse ? { universe: binding.goldOwnershipUniverse } : undefined,
        ],
      )
    : null
  if (gold) {
    captureAuthorityReferenceSupplierJson(supplierData(gold, 'declaration'))
    supplierPrimitive(gold, 'profile', 'string')
    supplierPrimitive(gold, 'templateIdentity', 'string')
    supplierPrimitive(gold, 'active', 'boolean')
    callAuthorityReferenceSupplier<void>(review, gold, 'assertCurrent', [])
    append(supplierPrimitive(gold, 'active', 'boolean'), 'gold-birth', [
      captureAuthorityReferenceSupplierJson(supplierData(gold, 'declaration')),
      supplierPrimitive(gold, 'profile', 'string'),
      supplierPrimitive(gold, 'templateIdentity', 'string'),
    ])
  }
  const projectile = binding.projectileBirths
    ? reviewAuthorityReferenceSupplier(review, () =>
        readAuthorityProjectileReferenceMember(
          binding.projectileBirths!,
          authority,
          binding.manager,
          initial(binding.initial).maps.deref()!,
          binding.projectileRestore,
        ),
      )
    : null
  if (projectile) {
    supplierTemplate(projectile)
    callAuthorityReferenceSupplier<void>(review, projectile, 'assertCurrent', [])
    const fields = supplierTemplate(projectile)
    append(fields.active, 'projectile-birth', [fields.declaration, fields.contentIdentity, fields.sourceSha256])
  }
  const blood = binding.bloodBirths
    ? reviewAuthorityReferenceSupplier(review, () =>
        readAuthorityBloodReferenceMember(
          binding.bloodBirths!,
          authority,
          binding.manager,
          initial(binding.initial).maps.deref()!,
          binding.bloodRestore,
        ),
      )
    : null
  if (blood) {
    supplierTemplate(blood)
    callAuthorityReferenceSupplier<void>(review, blood, 'assertCurrent', [])
    const fields = supplierTemplate(blood)
    append(fields.active, 'blood-birth', [fields.declaration, fields.contentIdentity, fields.sourceSha256])
  }
  check(
    candidates.length === 1,
    candidates.length
      ? 'allocation has conflicting lineage capabilities'
      : 'allocation has no minted lineage capability',
  )
  return candidates[0]!
}

function reviewCaptureMaps(binding: UniverseBinding): ReadonlyMap<string, AuthorityMap> {
  const current = initialCaptureSeed(binding.initial)
  check(current.manager === binding.manager, 'initial world binding expired')
  initialCaptureMaps(current.binding, binding.manager, current.maps)
  return current.maps
}
/** Read-time public registry/map iterators are not atomic suppliers. Consume
 * their actual native Map contents and DATA/known-getter identity instead. */
function reviewRegistryWithSuppliers(
  binding: UniverseBinding,
  review: AuthorityReferenceUniverseSupplierReview,
): ReadonlyMap<string, AuthorityMap> {
  const maps = reviewCaptureMaps(binding),
    context = binding.itemCandidate
      ? reviewAuthorityReferenceSupplier(review, () => candidateContext(binding))
      : undefined,
    current = currentRegistry(binding.manager)
  if (binding.nativeRegistration) {
    readManagerNativeRegistration(binding.manager, binding.nativeRegistration, binding.registry)
    if (context)
      check(supplierData(context, 'entityRegistry') === binding.registry, 'common final candidate registry changed')
  } else if (context)
    check(supplierData(context, 'entityRegistry') === binding.registry, 'common final candidate registry changed')
  else if (binding.registration && current !== binding.registry)
    callAuthorityReferenceSupplier<void>(review, binding.registration, 'preflight', [])
  else check(current === binding.registry, 'live registry was superseded')
  assertRegistryImage(
    binding.registry,
    binding.registryRows,
    binding.registryStamp,
    'candidate registry membership changed',
  )
  return maps
}

function reviewRegistry(
  binding: UniverseBinding,
  review?: AuthorityReferenceUniverseSupplierReview,
): ReadonlyMap<string, AuthorityMap> {
  if (binding.nativeRegistration) check(review, 'allocating registration requires a fresh supplier scope')
  if (review) return reviewRegistryWithSuppliers(binding, review)
  const maps = reviewMaps(initial(binding.initial), binding.manager),
    context = candidateContext(binding)
  if (context) check(context.entityRegistry === binding.registry, 'common final candidate registry changed')
  else if (binding.registration && binding.manager.entities !== binding.registry) {
    if (review) callAuthorityReferenceSupplier<void>(review, binding.registration, 'preflight', [])
    else binding.registration.preflight()
  } else check(binding.manager.entities === binding.registry, 'live registry was superseded')
  if (binding.registryStamp) {
    assertRegistryImage(
      binding.registry,
      binding.registryRows,
      binding.registryStamp,
      'candidate registry membership changed',
    )
    return maps
  }
  const actual = [...binding.registry]
  check(
    actual.length === binding.registryRows.length &&
      actual.every(
        ([id, entity], index) => id === binding.registryRows[index]![0] && entity === binding.registryRows[index]![1],
      ),
    'candidate registry membership changed',
  )
  return maps
}
function reviewMember(
  cap: AuthorityReferenceUniverse,
  key: string,
  maps?: ReadonlyMap<string, AuthorityMap>,
  review?: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
  retainedRegistry?: ReadonlyMap<string, Entity>,
  rosterPass?: RetainedRosterPass,
): MemberRow {
  const native = nativeInitialMemberInvocation
  if (native)
    check(
      native.universe === cap &&
        native.key === key &&
        native.review === review &&
        (maps === undefined || maps === native.maps),
      'native initial member call does not match its bound original invocation',
    )
  const binding = scope(cap),
    row = binding.rows.get(key)
  check(row, 'unknown reference member')
  if (native)
    check(
      native.binding === binding &&
        native.row === row &&
        native.allocation === row.allocation &&
        native.manager === binding.manager &&
        native.registry === binding.registry,
      'native initial member allocation does not match its bound original invocation',
    )
  const retained = retainedRegistry === binding.registry && !binding.registration && !!binding.registryStamp
  const { structure } = row.allocation
  let rosterReview: FixedRosterReview | undefined
  if (rosterPass && retained && maps && structure && row.sealedEntity && !row.allocation.nativeRegistration) {
    rosterReview = supplierApply(initialCaptureWeakGet, fixedRosterReviews, [row]) as FixedRosterReview | undefined
    if (
      rosterReview?.structure === structure &&
      rosterReview.manager === binding.manager &&
      rosterReview.registry === binding.registry
    ) {
      rosterPass.reusedMemberships++
    } else {
      const verify = captureFixedAllocationRosterReview(structure, binding.manager, row.sealedEntity, binding.registry)
      rosterReview = verify
        ? { structure, manager: binding.manager, registry: binding.registry, review: verify }
        : undefined
      if (rosterReview) supplierApply(initialCaptureWeakSet, fixedRosterReviews, [row, rosterReview])
    }
  }
  if (!rosterReview && (binding.published || !binding.registration))
    check(binding.manager.entities === binding.registry, 'live registry was superseded')
  if (row.allocation.nativeRegistration) {
    check(review, 'allocating registration member requires a fresh supplier scope')
    const entity = supplierApply(initialCaptureDeref, row.allocation.entity, []) as Entity | undefined
    check(entity, 'registered allocation expired')
    const selectedMaps = maps ?? reviewCaptureMaps(binding)
    return withRegisteredAllocation(
      entity,
      binding.manager,
      binding.registry,
      row.allocation.nativeRegistration,
      selectedMaps,
      review,
      (_allocation, observed, reuseCurrent) => {
        if (!reuseCurrent?.(row.allocation))
          reviewAllocation(row.allocation, binding.manager, binding.registry, selectedMaps, observed)
        const current = classify(binding, entity, observed, nativeGraph)
        check(
          current.active === row.active &&
            current.lineage.kind === row.lineage.kind &&
            current.lineage.key === row.lineage.key &&
            current.lineage.sourceRowKey === row.lineage.sourceRowKey,
          'allocation activation or lineage scope changed',
        )
        return row
      },
      nativeGraph,
    )
  }
  // Every member was admitted against this exact immutable generation.
  // Its lookup cannot disagree with the retained RuntimeReferences row.
  // Manager's live lease still checks allocation lifetime and registration
  // after component and map suppliers have run.
  let entity: Entity
  if (rosterReview) {
    const selected = row.allocation.entity.deref()
    check(selected && selected === row.sealedEntity, 'fixed allocation expired')
    rosterReview.review(selected, maps!, rosterPass)
    entity = selected
  } else {
    if (rosterPass) {
      rosterPass.namesChecked = false
      rosterPass.verifiedMaps.clear()
    }
    entity = reviewAllocation(
      row.allocation,
      binding.manager,
      binding.registry,
      maps ?? (review ? reviewCaptureMaps(binding) : reviewMaps(initial(binding.initial), binding.manager)),
      review,
      retained ? row.sealedEntity : undefined,
      retained,
    )
  }
  const current = classify(binding, entity, review, nativeGraph)
  if (
    rosterPass &&
    current.lineage.kind !== 'initial-source' &&
    current.lineage.kind !== 'controlled' &&
    current.lineage.kind !== 'initial-modern'
  ) {
    rosterPass.namesChecked = false
    rosterPass.verifiedMaps.clear()
  }
  check(
    current.active === row.active &&
      (current.lineage === row.lineage ||
        (current.lineage.kind === row.lineage.kind &&
          current.lineage.key === row.lineage.key &&
          current.lineage.sourceRowKey === row.lineage.sourceRowKey)),
    'allocation activation or lineage scope changed',
  )
  return row
}
function member(
  cap: AuthorityReferenceUniverse,
  row: MemberRow,
  entity: Entity,
  reuseFixedView = false,
): AuthorityReferenceUniverseMember {
  // Reuse only a projection finalized by the native freeze. A custom freeze
  // still receives its usual receiver and fresh object on every call.
  const freezeOwner = reuseFixedView ? Object : undefined,
    freeze = freezeOwner?.freeze
  const cacheView = freeze === supplierFreeze,
    previous = cacheView ? fixedMemberViews.get(row) : undefined
  if (previous?.entity === entity) return previous
  const key = row.key
  const value = {
    key,
    entity,
    active: row.active,
    lineage: row.lineage,
    assertCurrent(review?: AuthorityReferenceUniverseSupplierReview, retainedRegistry?: ReadonlyMap<string, Entity>) {
      reviewMember(cap, key, undefined, review, false, retainedRegistry)
    },
  }
  // Record the actual closure association before the unchanged legacy freeze
  // can return. Weak-key metadata is not an additional world lifetime owner.
  supplierApply(initialCaptureWeakSet, memberMints, [
    value,
    {
      universe: new initialCaptureWeakRef(cap),
      row: new initialCaptureWeakRef(row),
      entity: new initialCaptureWeakRef(entity),
      key,
      active: supplierDescriptor(value, 'active')!.value,
      lineage: supplierDescriptor(value, 'lineage')!.value,
      assertCurrent: supplierDescriptor(value, 'assertCurrent')!.value,
    },
  ])
  const view =
    freezeOwner === undefined
      ? Object.freeze(value)
      : (supplierApply(freeze!, freezeOwner, [value]) as AuthorityReferenceUniverseMember)
  if (cacheView) fixedMemberViews.set(row, view)
  return view
}
/** Only actual installed/published allocations may receive genuine registered
 * leases. Prepare every lease under the same fresh per-row DATA scope before
 * retiring any transient registration role; no lease is fabricated at capture. */
function publishRegisteredAllocationLeases(
  binding: UniverseBinding,
  review: AuthorityReferenceUniverseSupplierReview,
): void {
  const registration = binding.nativeRegistration!,
    state = readManagerNativeRegistration(binding.manager, registration, binding.registry)
  check(state.phase === 'published', 'allocating publication requires real Manager publication')
  const rows = initialCaptureRows(binding.rows),
    maps = reviewCaptureMaps(binding),
    leases: { allocation: Allocation; lease: EntityAllocationLease }[] = []
  for (let index = 0; index < rows.length; index++) {
    const allocation = rows[index]![1].allocation
    if (!allocation.nativeRegistration) continue
    check(allocation.nativeRegistration === registration, 'foreign transient allocation registration')
    const entity = supplierApply(initialCaptureDeref, allocation.entity, []) as Entity | undefined
    check(entity, 'published allocation expired')
    withRegisteredAllocation(
      entity,
      binding.manager,
      binding.registry,
      registration,
      maps,
      review,
      (_current, observed) => {
        reviewAllocation(allocation, binding.manager, binding.registry, maps, observed)
        const lease = callAuthorityReferenceSupplier<EntityAllocationLease>(
          observed,
          binding.manager,
          'captureEntityAllocation',
          [entity],
        )
        if (allocationReviewIsPromise(lease)) discardAllocationReviewPromise(lease)
        const stamp = captureManagerPlanningAllocationFromLease(binding.manager, entity, binding.registry, lease)
        try {
          assertManagerPlanningAllocation(binding.manager, stamp, entity, binding.registry)
        } finally {
          disposeManagerPlanningAllocation(binding.manager, stamp)
        }
        initialCaptureAppend(leases, { allocation, lease })
      },
    )
  }
  check(
    readManagerNativeRegistration(binding.manager, registration, binding.registry).phase === 'published',
    'native publication changed during lease handoff',
  )
  for (let index = 0; index < leases.length; index++) {
    const row = leases[index]!
    row.allocation.lease = row.lease
    row.allocation.nativeRegistration = undefined
  }
  binding.nativeRegistration = undefined
}
function universeCapability(identity: string, nativePublication = false): AuthorityReferenceUniverse {
  const body: AuthorityReferenceUniverse = {
    profile: 'authority-reference-universe-v1',
    version: 1,
    identity,
    publish(review?: AuthorityReferenceUniverseSupplierReview) {
      const binding = scope(cap)
      check(
        !binding.published && binding.manager.entities === binding.registry,
        'universe cannot publish before registration or twice',
      )
      if (binding.nativeRegistration) {
        check(review, 'allocating publication requires a fresh supplier scope')
        binding.published = true
        try {
          publishRegisteredAllocationLeases(binding, review)
        } finally {
          binding.itemCandidate = undefined
          binding.draft = undefined
          binding.ownershipUniverse = undefined
          binding.goldOwnershipUniverse = undefined
          binding.npcOwnershipUniverse = undefined
          binding.projectileRestore = undefined
          binding.bloodRestore = undefined
          binding.registration = undefined
        }
      }
      // Publication is irreversible. Always release temporary draft/restore
      // graphs, including when a committed host reports a publication fault.
      binding.itemCandidate = undefined
      binding.draft = undefined
      binding.ownershipUniverse = undefined
      binding.goldOwnershipUniverse = undefined
      binding.npcOwnershipUniverse = undefined
      binding.projectileRestore = undefined
      binding.bloodRestore = undefined
      binding.registration = undefined
      binding.published = true
      if (review) readAuthorityReferenceUniverse(cap, binding.manager, binding.registry, review)
      else readAuthorityReferenceUniverse(cap, binding.manager, binding.registry)
    },
    dispose() {
      const binding = universes.get(cap)
      if (binding) {
        binding.rows.clear()
        universes.delete(cap)
      }
    },
  }
  const cap: AuthorityReferenceUniverse = nativePublication ? supplierFreeze(body) : Object.freeze(body)
  return cap
}
// Unchanged-current synchronous capture. Preserve every genuine initial row
// and authenticate already committed lifecycle allocations through their owners.
// This role cannot mint births or registration; no review is retained.
const committedAllocationMap = Array.prototype.map,
  committedAllocationLower = String.prototype.toLowerCase,
  committedAllocationSlice = String.prototype.slice,
  committedAllocationCharCode = String.prototype.charCodeAt
const initialCaptureMap = Map,
  initialCaptureWeakRef = WeakRef,
  initialCaptureGet = Map.prototype.get,
  initialCaptureSet = Map.prototype.set,
  initialCaptureEntries = Map.prototype.entries,
  initialCaptureNext = Object.getPrototypeOf(new Map().entries()).next,
  initialCaptureSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  initialCaptureWeakGet = WeakMap.prototype.get,
  initialCaptureWeakSet = WeakMap.prototype.set,
  initialCaptureDeref = WeakRef.prototype.deref,
  initialCaptureSort = Array.prototype.sort,
  initialCaptureCompare = String.prototype.localeCompare,
  initialCaptureMapGetter = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!,
  initialCaptureRegistrationLifetime = Manager.prototype.assertStagedRegistrationLifetime
function initialCaptureAppend<T>(rows: T[], value: T): void {
  supplierDefine(rows, rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function initialCaptureRows<K, V>(input: ReadonlyMap<K, V>): readonly (readonly [K, V])[] {
  const owned = readOwnedRegistryGenerationMetadata(input)
  if (owned) {
    check(owned.size <= 200000, 'reference allocation limit')
    return copyOwnedRegistryGenerationEntries(input)
  }
  check(input && typeof input === 'object' && !supplierIsProxy(input), 'initial capture requires native Map DATA')
  const size = supplierApply(initialCaptureSize, input, []) as number
  check(size <= 200000, 'reference allocation limit')
  const iterator = supplierApply(initialCaptureEntries, input, []),
    rows: (readonly [K, V])[] = []
  for (let index = 0; index <= size; index++) {
    const result = supplierApply(initialCaptureNext, iterator, []),
      done = supplierData(result, 'done')
    check(typeof done === 'boolean', 'native Map iterator DATA result required')
    if (done) {
      check(index === size, 'initial capture Map size changed')
      break
    }
    check(index < size, 'initial capture Map size changed')
    const pair = supplierData(result, 'value')
    check(
      supplierArray(pair) && !supplierIsProxy(pair) && supplierData(pair, 'length') === 2,
      'native Map entry DATA tuple required',
    )
    initialCaptureAppend(
      rows,
      supplierFreeze([supplierData(pair, '0') as K, supplierData(pair, '1') as V]) as readonly [K, V],
    )
  }
  return supplierFreeze(rows)
}
function initialCaptureSeed(
  value: AuthorityReferenceInitialWorld,
): Readonly<{ binding: InitialBinding; manager: Manager; maps: ReadonlyMap<string, AuthorityMap> }> {
  check(value && typeof value === 'object' && !supplierIsProxy(value), 'unminted or disposed initial world')
  const binding = supplierApply(initialCaptureWeakGet, initials, [value]) as InitialBinding | undefined
  check(binding, 'unminted or disposed initial world')
  const manager = supplierApply(initialCaptureDeref, binding.manager, []) as Manager | undefined,
    maps = supplierApply(initialCaptureDeref, binding.maps, []) as ReadonlyMap<string, AuthorityMap> | undefined
  check(manager && maps, 'unminted or disposed initial world')
  return { binding, manager, maps }
}
function initialCaptureMapManager(map: AuthorityMap): unknown {
  const own = supplierDescriptor(map, 'entityManager')
  if (own) {
    check(supplierOwn(own, 'value'), 'initial capture map manager accessor is unsupported')
    return own.value
  }
  check(supplierPrototype(map) === GameMap.prototype, 'initial capture map manager requires known getter')
  const getter = supplierDescriptor(GameMap.prototype, 'entityManager')
  check(
    getter && !supplierOwn(getter, 'value') && getter.get === initialCaptureMapGetter && getter.set === undefined,
    'initial capture map manager getter changed',
  )
  return supplierData(supplierData(map, 'world'), 'entityManager')
}
function initialCaptureMaps(seed: InitialBinding, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
  check(supplierApply(initialCaptureSize, maps, []) === seed.mapRows.length, 'initial world binding expired')
  for (let index = 0; index < seed.mapRows.length; index++) {
    const saved = seed.mapRows[index]!,
      map = supplierApply(initialCaptureDeref, saved[1], []) as AuthorityMap | undefined
    check(
      map &&
        !supplierIsProxy(map) &&
        supplierApply(initialCaptureGet, maps, [saved[0]]) === map &&
        supplierData(map, 'id') === saved[0] &&
        initialCaptureMapManager(map) === manager,
      'canonical map binding changed',
    )
  }
}
/** Lifecycle modules may themselves import References and this factory. Read
 * their immutable class-prototype DATA only when a real capture runs after
 * module initialization, never while this module is being evaluated. This is
 * constructor metadata, not a retained host/world approval. */
function initialCaptureLifecyclePrototype(constructor: unknown): object {
  check(
    typeof constructor === 'function' && !supplierIsProxy(constructor),
    'lifecycle constructor must be initialized ordinary DATA',
  )
  const descriptor = supplierDescriptor(constructor, 'prototype')
  check(
    descriptor &&
      supplierOwn(descriptor, 'value') &&
      descriptor.writable === false &&
      descriptor.configurable === false &&
      descriptor.value &&
      typeof descriptor.value === 'object' &&
      !supplierIsProxy(descriptor.value),
    'lifecycle class prototype must be immutable DATA',
  )
  return descriptor.value as object
}
function initialCaptureInstance(value: unknown, prototype: object): boolean {
  if (!value || typeof value !== 'object') return false
  let current: object | null = value
  for (let depth = 0; current && depth < 32; depth++) {
    check(!supplierIsProxy(current), 'initial capture lifecycle host proxy is unsupported')
    if (current === prototype) return true
    current = supplierPrototype(current)
  }
  check(current === null, 'initial capture lifecycle prototype bound')
  return false
}
function initialCaptureIdentity(initial: AuthorityReferenceInitialWorld, rows: Map<string, MemberRow>): string {
  // Null-prototype JSON containers preserve original field/index order while
  // preventing inherited toJSON dispatch between separately fenced suppliers.
  const values = initialCaptureRows(rows),
    ordered: unknown[] = supplierSetPrototype([], null)
  for (let index = 0; index < values.length; index++) {
    const row = values[index]![1],
      lineage: Record<string, unknown> = supplierCreate(null),
      keys = supplierKeys(row.lineage)
    check(keys.length === 2 || keys.length === 3, 'initial lineage DATA shape changed')
    for (let at = 0; at < keys.length; at++) {
      const key = keys[at]!
      check(key === 'kind' || key === 'key' || key === 'sourceRowKey', 'initial lineage key must be DATA')
      const value = supplierData(row.lineage, key)
      check(typeof value === 'string', 'initial lineage scalar changed')
      supplierDefine(lineage, key, {
        __proto__: null,
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      } as PropertyDescriptor)
    }
    const tuple: unknown[] = supplierSetPrototype([], null)
    initialCaptureAppend(tuple, row.key)
    initialCaptureAppend(tuple, row.active)
    initialCaptureAppend(tuple, lineage)
    initialCaptureAppend(ordered, tuple)
  }
  supplierApply(initialCaptureSort, ordered, [
    (left: unknown[], right: unknown[]) => supplierApply(initialCaptureCompare, left[0], [right[0]]),
  ])
  const identity: unknown[] = supplierSetPrototype([], null)
  initialCaptureAppend(identity, 'authority-reference-universe-v1')
  initialCaptureAppend(identity, supplierData(initial, 'identity'))
  initialCaptureAppend(identity, ordered)
  return createHash('sha256').update(supplierStringify(identity)).digest('hex')
}
function captureInitialReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  check(typeof review === 'function', 'synchronous reference supplier review required')
  check(options && typeof options === 'object' && !supplierIsProxy(options), 'initial capture options DATA required')
  const initialCaptureNpc = initialCaptureLifecyclePrototype(AuthorityNpcBirths),
    initialCaptureItem = initialCaptureLifecyclePrototype(AuthorityItemBirths),
    initialCaptureContainer = initialCaptureLifecyclePrototype(AuthorityContainerBirths),
    initialCaptureGold = initialCaptureLifecyclePrototype(AuthorityGold)
  const optional = (key: PropertyKey): unknown => {
      const descriptor = supplierDescriptor(options, key)
      check(!descriptor || supplierOwn(descriptor, 'value'), 'initial capture option must be own DATA')
      return descriptor?.value
    },
    initialWorld = supplierData(options, 'initial') as AuthorityReferenceInitialWorld,
    { binding: seed, manager, maps } = initialCaptureSeed(initialWorld),
    candidateInput = optional('itemCandidate'),
    itemCandidate = candidateInput
      ? {
          value: supplierData(candidateInput, 'value') as AuthorityItemFinalCandidate,
          transactions: supplierData(candidateInput, 'transactions') as AuthorityItemTransactions,
        }
      : undefined,
    context = itemCandidate
      ? reviewAuthorityReferenceSupplier(review, () =>
          readAuthorityItemFinalCandidate(itemCandidate.value, itemCandidate.transactions),
        )
      : undefined,
    registration = (optional('registration') ?? (context ? supplierData(context, 'registration') : undefined)) as
      | StagedEntityRegistration
      | undefined,
    registry = currentRegistry(manager) as ReadonlyMap<string, Entity>,
    registryRows = initialCaptureRows(registry)
  check(
    registry === currentRegistry(manager) && (!context || supplierData(context, 'entityRegistry') === registry),
    'initial capture requires the unchanged genuine current registry',
  )
  if (registration) {
    reviewAuthorityReferenceSupplier(review, () =>
      supplierApply(initialCaptureRegistrationLifetime, manager, [registration, registry, 'before']),
    )
    const entities = supplierData(registration, 'entities')
    check(
      supplierArray(entities) && !supplierIsProxy(entities) && supplierData(entities, 'length') === 0,
      'initial capture cannot admit new registration',
    )
  }
  check(
    registryRows.length >= supplierApply(initialCaptureSize, seed.rows, []),
    'initial capture omitted an original allocation',
  )
  const npc = optional('npcBirths'),
    hosts: AuthorityNpcBirths[] = [],
    seen = new supplierSeen<object>()
  if (npc) {
    if (initialCaptureInstance(npc, initialCaptureNpc)) initialCaptureAppend(hosts, npc as AuthorityNpcBirths)
    else {
      check(supplierArray(npc) && !supplierIsProxy(npc), 'unminted lifecycle host')
      const length = supplierData(npc, 'length')
      check(
        typeof length === 'number' &&
          supplierSafeInteger(length) &&
          length >= 0 &&
          length <= 4096 &&
          supplierKeys(npc).length === length + 1,
        'initial capture lifecycle host list must be bounded dense DATA',
      )
      for (let index = 0; index < length; index++)
        initialCaptureAppend(hosts, supplierData(npc, '' + index) as AuthorityNpcBirths)
    }
  }
  for (let index = 0; index < hosts.length; index++) {
    const host = hosts[index]!
    check(
      initialCaptureInstance(host, initialCaptureNpc) && !supplierApply(supplierSeenHas, seen, [host]),
      'unminted lifecycle host',
    )
    supplierApply(supplierSeenAdd, seen, [host])
  }
  const bloodBirths = optional('bloodBirths') as AuthorityBloodBirths | undefined,
    bloodRestore = optional('bloodRestore') as AuthorityBloodBirthRestore | undefined
  if (bloodBirths)
    reviewAuthorityReferenceSupplier(review, () => assertAuthorityBloodReferenceBindings(bloodBirths, manager, maps))
  const itemBirths = optional('itemBirths'),
    containerBirths = optional('containerBirths'),
    gold = optional('gold'),
    projectileBirths = optional('projectileBirths') as AuthorityProjectileBirths | undefined,
    projectileRestore = optional('projectileRestore') as AuthorityProjectileBirthRestore | undefined
  if (projectileBirths)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileReferenceBindings(projectileBirths, manager, maps),
    )
  check(
    !projectileRestore || (projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (projectileRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileRestoreBindings(projectileBirths!, projectileRestore, manager, registry),
    )
  check(!bloodRestore || (bloodBirths && registration), 'blood restore requires its actual owner and registration')
  if (bloodRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityBloodRestoreBindings(bloodBirths!, bloodRestore, manager, registry),
    )
  check(
    (!itemBirths || initialCaptureInstance(itemBirths, initialCaptureItem)) &&
      (!containerBirths || initialCaptureInstance(containerBirths, initialCaptureContainer)) &&
      (!gold || initialCaptureInstance(gold, initialCaptureGold)),
    'unminted lifecycle host',
  )
  const binding: UniverseBinding = {
    initial: initialWorld,
    manager,
    registry,
    registryRows,
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new initialCaptureMap(),
    npcBirths: supplierFreeze(hosts),
    itemBirths: itemBirths as AuthorityItemBirths | undefined,
    containerBirths: containerBirths as AuthorityContainerBirths | undefined,
    gold: gold as AuthorityGold | undefined,
    bloodBirths,
    bloodRestore,
    projectileBirths,
    projectileRestore,
    registration,
    itemCandidate,
    draft: context ? (supplierData(context, 'draft') as ScriptTransactionDraft) : undefined,
    ownershipUniverse: optional('ownershipUniverse') as GoldOwnershipUniverse | undefined,
    goldOwnershipUniverse: optional('goldOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    npcOwnershipUniverse: optional('npcOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    published: false,
  }
  initialCaptureMaps(seed, manager, maps)
  for (let index = 0; index < registryRows.length; index++) {
    const pair = registryRows[index]!,
      id = pair[0],
      entity = pair[1],
      first = supplierApply(initialCaptureGet, seed.rows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined
    check(
      supplierData(entity, 'id') === id && registryMapGet(registry, id) === entity,
      'initial capture allocation is outside the genuine current registry',
    )
    if (!first) {
      withCommittedAllocation(entity, manager, registry, maps, review, (allocation, observed) => {
        const classified = classifyFencedModern(binding, entity, observed),
          key = supplierDigest([classified.lineage.kind, classified.lineage.key])
        check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
        reviewAllocation(allocation, manager, registry, maps, observed)
        supplierApply(initialCaptureSet, binding.rows, [key, { allocation, key, ...classified }])
      })
      continue
    }
    const sourceField = supplierDescriptor(first.lineage, 'sourceRowKey')
    check(!sourceField || supplierOwn(sourceField, 'value'), 'initial lineage source must be DATA')
    const source = sourceField?.value as string | undefined
    check(source === undefined || typeof source === 'string', 'initial lineage source must be DATA')
    if (source)
      reviewAuthorityReferenceSupplier(review, () =>
        reviewOriginalRuntimeInitialRow(seed.sourceRows!, source, entity as unknown as AuthorityEntity),
      )
    const key = supplierDigest([
      supplierPrimitive(first.lineage, 'kind', 'string'),
      supplierPrimitive(first.lineage, 'key', 'string'),
    ])
    check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
    reviewAllocation(first.allocation, manager, registry, maps, review)
    supplierApply(initialCaptureSet, binding.rows, [
      key,
      { allocation: first.allocation, key, active: true, lineage: first.lineage },
    ])
  }
  // Genuine initial allocations remain mandatory, even when already committed
  // startup/lifecycle rows legitimately extend that earlier bootstrap census.
  const originals = initialCaptureRows(seed.rows)
  for (let index = 0; index < originals.length; index++) {
    const entity = originals[index]![0]
    check(
      registryMapGet(registry, supplierData(entity, 'id') as string) === entity,
      'initial allocation omitted or replaced',
    )
  }
  initialCaptureMaps(seed, manager, maps)
  assertRegistryImage(registry, registryRows, binding.registryStamp, 'candidate registry membership changed')
  const cap = universeCapability(initialCaptureIdentity(initialWorld, binding.rows), true)
  supplierApply(initialCaptureWeakSet, universes, [cap, binding])
  return cap
}
/** Explicit allocating Source-generation role. This does not relax the legacy
 * factory or unchanged-CAP role and never manufactures registered leases. */
export function captureAuthorityRegisteredReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  return captureRegisteredReferenceUniverseBody(options, review)
}
/** Explicit native graph validation opt-in. The actual completed Source
 * registration caller retains its full World pre/post supplier scope. */
export function captureAuthorityRegisteredReferenceUniverseNative(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  check(
    typeof review === 'function' && !supplierIsProxy(review) && !nativeInitialMemberAsync(review),
    'native registered factory requires a synchronous original reviewer',
  )
  return captureRegisteredReferenceUniverseBody(options, review, true)
}
function captureRegisteredReferenceUniverseBody(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
): AuthorityReferenceUniverse {
  check(typeof review === 'function', 'synchronous reference supplier review required')
  check(options && typeof options === 'object' && !supplierIsProxy(options), 'initial capture options DATA required')
  const initialCaptureNpc = initialCaptureLifecyclePrototype(AuthorityNpcBirths),
    initialCaptureItem = initialCaptureLifecyclePrototype(AuthorityItemBirths),
    initialCaptureContainer = initialCaptureLifecyclePrototype(AuthorityContainerBirths),
    initialCaptureGold = initialCaptureLifecyclePrototype(AuthorityGold)
  const optional = (key: PropertyKey): unknown => {
      const descriptor = supplierDescriptor(options, key)
      check(!descriptor || supplierOwn(descriptor, 'value'), 'initial capture option must be own DATA')
      return descriptor?.value
    },
    initialWorld = supplierData(options, 'initial') as AuthorityReferenceInitialWorld,
    { binding: seed, manager, maps } = initialCaptureSeed(initialWorld),
    candidateInput = optional('itemCandidate'),
    itemCandidate = candidateInput
      ? {
          value: supplierData(candidateInput, 'value') as AuthorityItemFinalCandidate,
          transactions: supplierData(candidateInput, 'transactions') as AuthorityItemTransactions,
        }
      : undefined,
    context = itemCandidate
      ? reviewAuthorityReferenceSupplier(review, () =>
          readAuthorityItemFinalCandidate(itemCandidate.value, itemCandidate.transactions),
        )
      : undefined,
    registration = (optional('registration') ?? (context ? supplierData(context, 'registration') : undefined)) as
      | StagedEntityRegistration
      | undefined,
    registry = registration ? (supplierData(registration, 'entityRegistry') as ReadonlyMap<string, Entity>) : undefined
  check(registration && registry, 'allocating capture requires a genuine registration')
  const nativeState = readManagerNativeRegistration(manager, registration, registry),
    registryRows = initialCaptureRows(registry),
    beforeRows = initialCaptureRows(nativeState.beforeRegistry),
    beforeStamp = captureOwnedRegistryGeneration(nativeState.beforeRegistry) ?? undefined
  check(
    nativeState.phase === 'prepared' &&
      nativeState.beforeRegistry !== registry &&
      nativeState.beforeRegistry === currentRegistry(manager),
    'allocating capture requires a prepared changed native registration',
  )
  check(!context || supplierData(context, 'entityRegistry') === registry, 'allocating capture common candidate changed')
  check(registryRows.length === beforeRows.length + nativeState.stagedCount, 'allocating registration census changed')
  for (let index = 0; index < beforeRows.length; index++) {
    const row = beforeRows[index]!
    check(
      registryRows[index]?.[0] === row[0] && registryRows[index]?.[1] === row[1],
      'allocating registration changed its current ordered prefix',
    )
  }
  check(
    registryRows.length >= supplierApply(initialCaptureSize, seed.rows, []),
    'initial capture omitted an original allocation',
  )
  const npc = optional('npcBirths'),
    hosts: AuthorityNpcBirths[] = [],
    seen = new supplierSeen<object>()
  if (npc) {
    if (initialCaptureInstance(npc, initialCaptureNpc)) initialCaptureAppend(hosts, npc as AuthorityNpcBirths)
    else {
      check(supplierArray(npc) && !supplierIsProxy(npc), 'unminted lifecycle host')
      const length = supplierData(npc, 'length')
      check(
        typeof length === 'number' &&
          supplierSafeInteger(length) &&
          length >= 0 &&
          length <= 4096 &&
          supplierKeys(npc).length === length + 1,
        'initial capture lifecycle host list must be bounded dense DATA',
      )
      for (let index = 0; index < length; index++)
        initialCaptureAppend(hosts, supplierData(npc, '' + index) as AuthorityNpcBirths)
    }
  }
  for (let index = 0; index < hosts.length; index++) {
    const host = hosts[index]!
    check(
      initialCaptureInstance(host, initialCaptureNpc) && !supplierApply(supplierSeenHas, seen, [host]),
      'unminted lifecycle host',
    )
    supplierApply(supplierSeenAdd, seen, [host])
  }
  const bloodBirths = optional('bloodBirths') as AuthorityBloodBirths | undefined,
    bloodRestore = optional('bloodRestore') as AuthorityBloodBirthRestore | undefined
  if (bloodBirths)
    reviewAuthorityReferenceSupplier(review, () => assertAuthorityBloodReferenceBindings(bloodBirths, manager, maps))
  const itemBirths = optional('itemBirths'),
    containerBirths = optional('containerBirths'),
    gold = optional('gold'),
    projectileBirths = optional('projectileBirths') as AuthorityProjectileBirths | undefined,
    projectileRestore = optional('projectileRestore') as AuthorityProjectileBirthRestore | undefined
  if (projectileBirths)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileReferenceBindings(projectileBirths, manager, maps),
    )
  check(
    !projectileRestore || (projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (projectileRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileRestoreBindings(projectileBirths!, projectileRestore, manager, registry),
    )
  check(!bloodRestore || (bloodBirths && registration), 'blood restore requires its actual owner and registration')
  if (bloodRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityBloodRestoreBindings(bloodBirths!, bloodRestore, manager, registry),
    )
  check(
    (!itemBirths || initialCaptureInstance(itemBirths, initialCaptureItem)) &&
      (!containerBirths || initialCaptureInstance(containerBirths, initialCaptureContainer)) &&
      (!gold || initialCaptureInstance(gold, initialCaptureGold)),
    'unminted lifecycle host',
  )
  const binding: UniverseBinding = {
    initial: initialWorld,
    manager,
    registry,
    registryRows,
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new initialCaptureMap(),
    npcBirths: supplierFreeze(hosts),
    itemBirths: itemBirths as AuthorityItemBirths | undefined,
    containerBirths: containerBirths as AuthorityContainerBirths | undefined,
    gold: gold as AuthorityGold | undefined,
    bloodBirths,
    bloodRestore,
    projectileBirths,
    projectileRestore,
    registration,
    nativeRegistration: registration,
    itemCandidate,
    draft: context ? (supplierData(context, 'draft') as ScriptTransactionDraft) : undefined,
    ownershipUniverse: optional('ownershipUniverse') as GoldOwnershipUniverse | undefined,
    goldOwnershipUniverse: optional('goldOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    npcOwnershipUniverse: optional('npcOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    published: false,
  }
  initialCaptureMaps(seed, manager, maps)
  for (let index = 0; index < registryRows.length; index++) {
    const pair = registryRows[index]!,
      id = pair[0],
      entity = pair[1],
      first = supplierApply(initialCaptureGet, seed.rows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined
    assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
    check(
      supplierData(entity, 'id') === id && registryMapGet(registry, id) === entity,
      'allocation is outside exact native registration',
    )
    if (!first) {
      withRegisteredAllocation(entity, manager, registry, registration, maps, review, (allocation, observed) => {
        const classified = classifyFencedModern(binding, entity, observed, nativeGraph),
          key = supplierDigest([classified.lineage.kind, classified.lineage.key])
        check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
        reviewAllocation(allocation, manager, registry, maps, observed)
        supplierApply(initialCaptureSet, binding.rows, [key, { allocation, key, ...classified }])
      })
      continue
    }
    const sourceField = supplierDescriptor(first.lineage, 'sourceRowKey')
    check(!sourceField || supplierOwn(sourceField, 'value'), 'initial lineage source must be DATA')
    const source = sourceField?.value as string | undefined
    check(source === undefined || typeof source === 'string', 'initial lineage source must be DATA')
    if (source)
      reviewAuthorityReferenceSupplier(review, () =>
        reviewOriginalRuntimeInitialRow(seed.sourceRows!, source, entity as unknown as AuthorityEntity),
      )
    const key = supplierDigest([
      supplierPrimitive(first.lineage, 'kind', 'string'),
      supplierPrimitive(first.lineage, 'key', 'string'),
    ])
    check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
    reviewAllocation(first.allocation, manager, registry, maps, review)
    supplierApply(initialCaptureSet, binding.rows, [
      key,
      { allocation: first.allocation, key, active: true, lineage: first.lineage },
    ])
  }
  // Genuine initial allocations remain mandatory, even when already committed
  // startup/lifecycle rows legitimately extend that earlier bootstrap census.
  const originals = initialCaptureRows(seed.rows)
  for (let index = 0; index < originals.length; index++) {
    const entity = originals[index]![0]
    check(
      registryMapGet(registry, supplierData(entity, 'id') as string) === entity,
      'initial allocation omitted or replaced',
    )
  }
  initialCaptureMaps(seed, manager, maps)
  const finished = readManagerNativeRegistration(manager, registration, registry)
  check(
    finished.phase === 'prepared' && finished.beforeRegistry === nativeState.beforeRegistry,
    'allocating registration changed during capture',
  )
  assertRegistryImage(
    nativeState.beforeRegistry,
    beforeRows,
    beforeStamp,
    'allocating registration current census changed',
  )
  assertRegistryImage(registry, registryRows, binding.registryStamp, 'candidate registry membership changed')
  const cap = universeCapability(initialCaptureIdentity(initialWorld, binding.rows), true)
  supplierApply(initialCaptureWeakSet, universes, [cap, binding])
  return cap
}
export function captureAuthorityReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  initialReview?: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  if (initialReview) return captureInitialReferenceUniverse(options, initialReview)
  const seed = initial(options.initial),
    manager = seed.manager.deref()!,
    context =
      options.itemCandidate &&
      readAuthorityItemFinalCandidate(options.itemCandidate.value, options.itemCandidate.transactions),
    registration = options.registration ?? context?.registration,
    registry = registration?.entityRegistry ?? manager.entities
  check(!context || context.entityRegistry === registry, 'registration is not the sealed common candidate')
  const hosts: AuthorityNpcBirths[] =
    options.npcBirths instanceof AuthorityNpcBirths
      ? [options.npcBirths]
      : options.npcBirths
        ? [...options.npcBirths]
        : []
  check(
    hosts.every(host => host instanceof AuthorityNpcBirths) &&
      new Set(hosts).size === hosts.length &&
      (!options.itemBirths || options.itemBirths instanceof AuthorityItemBirths) &&
      (!options.containerBirths || options.containerBirths instanceof AuthorityContainerBirths) &&
      (!options.gold || options.gold instanceof AuthorityGold),
    'unminted lifecycle host',
  )
  if (options.bloodBirths) assertAuthorityBloodReferenceBindings(options.bloodBirths, manager, seed.maps.deref()!)
  if (options.projectileBirths)
    assertAuthorityProjectileReferenceBindings(options.projectileBirths, manager, seed.maps.deref()!)
  check(
    !options.projectileRestore || (options.projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (options.projectileRestore)
    assertAuthorityProjectileRestoreBindings(options.projectileBirths!, options.projectileRestore, manager, registry)
  check(
    !options.bloodRestore || (options.bloodBirths && registration),
    'blood restore requires its actual owner and registration',
  )
  if (options.bloodRestore)
    assertAuthorityBloodRestoreBindings(options.bloodBirths!, options.bloodRestore, manager, registry)
  const binding: UniverseBinding = {
    initial: options.initial,
    manager,
    registry,
    registryRows: Object.freeze([...registry].map(row => Object.freeze(row))),
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new Map(),
    npcBirths: Object.freeze(hosts),
    itemBirths: options.itemBirths,
    containerBirths: options.containerBirths,
    gold: options.gold,
    bloodBirths: options.bloodBirths,
    bloodRestore: options.bloodRestore,
    projectileBirths: options.projectileBirths,
    projectileRestore: options.projectileRestore,
    registration,
    itemCandidate: options.itemCandidate,
    draft: context?.draft,
    ownershipUniverse: options.ownershipUniverse,
    goldOwnershipUniverse: options.goldOwnershipUniverse,
    npcOwnershipUniverse: options.npcOwnershipUniverse,
    published: false,
  }
  const maps = reviewRegistry(binding),
    staged = new Set(registration?.entities ?? [])
  check(registry.size <= 200000, 'reference allocation limit')
  for (const [id, entity] of registry) {
    check(
      id === entity.id && (manager.entities.get(id) === entity || staged.has(entity)),
      'allocation is outside exact registration',
    )
    const allocation =
        seed.rows.get(entity)?.allocation ?? captureAllocation(entity, manager, manager.entities.get(id) === entity),
      classified = classify(binding, entity),
      key = digest([classified.lineage.kind, classified.lineage.key])
    check(!binding.rows.has(key), 'duplicate allocation lineage')
    reviewAllocation(allocation, manager, registry, maps)
    const sealedEntity =
      binding.registryStamp && registryMapGet(registry, allocation.id) === entity ? entity : undefined
    binding.rows.set(key, { allocation, key, lineage: classified.lineage, active: classified.active, sealedEntity })
  }
  // Every pinned initial allocation must remain represented. A new object with
  // its old string ID cannot silently replace an original or modern seed.
  for (const [entity] of seed.rows) check(registry.get(entity.id) === entity, 'initial allocation omitted or replaced')
  const identity = digest([
    'authority-reference-universe-v1',
    options.initial.identity,
    [...binding.rows.values()]
      .map(row => [row.key, row.active, row.lineage])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ])
  const cap = universeCapability(identity)
  universes.set(cap, binding)
  return cap
}
/** One complete registry review per read; member checks then review only that
 * allocation and its genuine source/birth lineage, never the whole world. */
export function readAuthorityReferenceUniverse(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review?: AuthorityReferenceUniverseSupplierReview,
): readonly AuthorityReferenceUniverseMember[] {
  const binding = scope(value)
  check(binding.manager === manager && binding.registry === registry, 'foreign reference universe')
  const native =
    nativeUniverseRead &&
    !nativeUniverseRead.entered &&
    nativeUniverseRead.universe === value &&
    nativeUniverseRead.manager === manager &&
    nativeUniverseRead.registry === registry &&
    nativeUniverseRead.review === review
      ? nativeUniverseRead
      : null
  if (native) native.entered = true
  const maps = reviewRegistry(binding, review),
    result: AuthorityReferenceUniverseMember[] = []
  if (native && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
  for (const [key] of binding.rows) {
    if (native && !native.disabled && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
    const invocation = native && !native.disabled ? nativeReadInitialRow(native, key, maps) : null
    let row: MemberRow
    if (invocation) {
      check(!nativeInitialMemberInvocation, 'native Universe row invocation is nonreentrant')
      if (invocation.mode === 'initial-data') {
        let originalRow: MemberRow | undefined
        reviewAuthorityReferenceSupplier(invocation.review, () => {
          check(!nativeInitialMemberInvocation, 'native initial-data row invocation is nonreentrant')
          // The observer/World preclose lies before this fresh complete admission.
          // The earlier classification never authorizes a later inspected call.
          check(
            native && nativeReadLoopPlumbing(binding, result),
            'native initial-data owner dispatch changed before invocation',
          )
          const current = nativeReadInitialRow(native, key, maps)
          check(
            current &&
              current.mode === 'initial-data' &&
              current.universe === invocation.universe &&
              current.binding === invocation.binding &&
              current.row === invocation.row &&
              current.allocation === invocation.allocation &&
              current.entity === invocation.entity &&
              current.manager === invocation.manager &&
              current.registry === invocation.registry &&
              current.maps === invocation.maps &&
              current.review === invocation.review,
            'native initial-data row metadata changed before invocation',
          )
          nativeInitialMemberInvocation = current
          try {
            originalRow = reviewMember(value, key, maps, review, !!native)
          } finally {
            nativeInitialMemberInvocation = null
          }
        })
        check(originalRow, 'native initial-data review did not complete its original row')
        row = originalRow
      } else {
        nativeInitialMemberInvocation = invocation
        try {
          row = reviewMember(value, key, maps, review, !!native)
        } finally {
          nativeInitialMemberInvocation = null
        }
      }
    } else row = reviewMember(value, key, maps, review, !!native)
    // Unknown output plumbing ends the native arm BEFORE it is dispatched.
    // No later row in this read may borrow an approval across that callback.
    if (native && !native.disabled && !nativeReadOutputPlumbing(row, result)) native.disabled = true
    const entity = row.allocation.entity.deref()!
    result.push(
      member(
        value,
        row,
        entity,
        !review && !binding.registration && row.sealedEntity === entity && !!row.allocation.structure,
      ),
    )
    if (native && !native.disabled && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
  }
  return Object.freeze(result)
}

/** Terminal lifetime and ordered-registry fence for a fresh population review.
 * This does not review members, grant an allocation, or retain an approval.
 * Intrinsics deliberately avoid another caller-owned Map iterator/get hook. */
export function assertAuthorityReferenceUniversePopulationTail(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  const binding = scope(value),
    seed = initial(binding.initial)
  check(
    binding.manager === manager && binding.registry === registry && manager.entities === registry,
    'foreign or superseded population universe',
  )
  const maps = seed.maps.deref()
  check(
    seed.manager.deref() === manager && maps && populationMapSize.call(maps) === seed.mapRows.length,
    'initial world binding expired',
  )
  for (const [id, reference] of seed.mapRows) {
    const map = reference.deref()
    check(
      map && populationMapGet.call(maps, id) === map && map.id === id && map.entityManager === (manager as unknown),
      'canonical map binding changed',
    )
  }
  if (seed.sourceRows) readOriginalRuntimeInitialRows(seed.sourceRows, manager)
  if (binding.registryStamp) {
    assertRegistryImage(registry, binding.registryRows, binding.registryStamp, 'population registry membership changed')
    check(
      scope(value) === binding && initial(binding.initial) === seed && manager.entities === registry,
      'population registry or lifetime changed during review',
    )
    return
  }
  const iterator = populationMapEntries.call(registry),
    rows = binding.registryRows
  for (let index = 0; index < rows.length; index++) {
    const next = populationMapNext.call(iterator)
    check(
      !next.done && next.value[0] === rows[index]![0] && next.value[1] === rows[index]![1],
      'population registry membership changed',
    )
  }
  check(
    populationMapNext.call(iterator).done &&
      scope(value) === binding &&
      initial(binding.initial) === seed &&
      manager.entities === registry,
    'population registry or lifetime changed during review',
  )
}
/** Draft and registration owners still require the full population reader. */
export function hasCommittedAuthorityReferenceRoster(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  sourceRows: OriginalRuntimeInitialRows | undefined,
): boolean {
  const binding = supplierApply(initialCaptureWeakGet, universes, [value]) as UniverseBinding | undefined
  const seed =
    binding && (supplierApply(initialCaptureWeakGet, initials, [binding.initial]) as InitialBinding | undefined)
  return (
    !!binding &&
    !!seed &&
    supplierApply(initialCaptureDeref, seed.maps, []) === maps &&
    seed.sourceRows === sourceRows &&
    binding.manager === manager &&
    binding.registry === registry &&
    !!binding.registryStamp &&
    !binding.registration &&
    !binding.nativeRegistration &&
    !binding.draft &&
    !binding.itemCandidate &&
    !binding.ownershipUniverse &&
    !binding.goldOwnershipUniverse &&
    !binding.npcOwnershipUniverse &&
    !binding.projectileRestore &&
    !binding.bloodRestore &&
    supplierApply(initialCaptureSize, binding.rows, []) === registry.size
  )
}

export interface RetainedAuthorityReferenceMember {
  readonly entity: WeakRef<Entity>
  readonly key: string
  readonly active: boolean
  readonly kind: Lineage['kind']
  readonly lineageKey: string
  readonly sourceRowKey: string | undefined
}

/** Reuse an admitted roster's ordering and scalar joins for this phase. The
 * original live allocation and lineage check still runs for every row. */
export function reviewRetainedAuthorityReferenceRoster(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  sourceRows: OriginalRuntimeInitialRows | undefined,
  expected: readonly RetainedAuthorityReferenceMember[],
): boolean {
  if (
    nativeUniverseRead ||
    nativeInitialMemberInvocation ||
    !nativeReadFreezePlumbing() ||
    !nativeReadIteratorPlumbing() ||
    memberMetadataLookup(supplierArrayPrototype, 'push') !== nativeReadPush ||
    !hasCommittedAuthorityReferenceRoster(value, manager, registry, maps, sourceRows)
  )
    return false
  const binding = scope(value),
    currentMaps = reviewRegistry(binding)
  check(expected.length === registry.size, 'retained roster coverage changed')
  const rosterPass: RetainedRosterPass = { reusedMemberships: 0, namesChecked: false, verifiedMaps: new Set() }
  let index = 0
  for (const [key] of binding.rows) {
    const row = reviewMember(value, key, currentMaps, undefined, false, registry, rosterPass),
      saved = expected[index++],
      entity = row.allocation.entity.deref(),
      lineage = row.lineage
    check(
      saved &&
        entity &&
        entity === saved.entity.deref() &&
        key === saved.key &&
        row.key === saved.key &&
        row.active === saved.active &&
        lineage.kind === saved.kind &&
        lineage.key === saved.lineageKey &&
        lineage.sourceRowKey === saved.sourceRowKey,
      'retained roster member changed',
    )
  }
  if (rosterPass.namesChecked) assertAllCanonicalComponentNamesCurrent()
  check(index === expected.length, 'retained roster coverage changed')
  authorityProfile.counter('references', 'Reused fixed Universe memberships', rosterPass.reusedMemberships, 'count')
  return true
}
const populationMapEntries = Map.prototype.entries,
  populationMapGet = Map.prototype.get,
  populationMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  populationMapNext = Object.getPrototypeOf(new Map().entries()).next as (
    this: MapIterator<[string, Entity]>,
  ) => IteratorResult<[string, Entity]>

/** Raw lifetime of this Universe and its retained initial seed only. Source,
 * birth and allocation admission owners retain their independent raw seams. */
export interface AuthorityReferenceUniversePlanningStamp {
  readonly profile: 'authority-reference-universe-planning-stamp-v1'
  readonly version: 1
}
interface UniversePlanningStamp {
  readonly universe: WeakRef<AuthorityReferenceUniverse>
  readonly binding: WeakRef<UniverseBinding>
  readonly seed: WeakRef<InitialBinding>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly initialRows?: OriginalRuntimeInitialRowsPlanningLifetime
  readonly raw: AuthorityRawPlanningData
  registryReobserved: boolean
}
const universePlanningStamps = new WeakMap<object, UniversePlanningStamp>(),
  universePlanningGet = WeakMap.prototype.get,
  universePlanningSet = WeakMap.prototype.set,
  universePlanningDelete = WeakMap.prototype.delete,
  universePlanningDeref = WeakRef.prototype.deref
const universePlanningApply = Reflect.apply
export function captureAuthorityReferenceUniversePlanningStamp(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): AuthorityReferenceUniversePlanningStamp {
  const binding =
      value && typeof value === 'object'
        ? (universePlanningGet.call(universes, value) as UniverseBinding | undefined)
        : undefined,
    seed = binding ? (universePlanningGet.call(initials, binding.initial) as InitialBinding | undefined) : undefined
  check(
    binding &&
      seed &&
      binding.manager === manager &&
      binding.registry === registry &&
      universePlanningDeref.call(seed.manager) === manager,
    'planning Universe binding is foreign or revoked',
  )
  check(
    !binding.registration &&
      !binding.itemCandidate &&
      !binding.draft &&
      !binding.ownershipUniverse &&
      !binding.goldOwnershipUniverse &&
      !binding.npcOwnershipUniverse,
    'planning Universe requires committed lineage owners',
  )
  const initialRows = seed.sourceRows
      ? captureOriginalRuntimeInitialRowsPlanningLifetime(seed.sourceRows, manager)
      : undefined,
    raw = createAuthorityRawPlanningData()
  try {
    check(readAuthorityRawPlanningOwn(raw, manager, 'entities') === registry, 'planning Universe registry changed')
    recordAuthorityRawPlanningMap(raw, registry)
    readAuthorityRawPlanningRecord(raw, binding)
    readAuthorityRawPlanningRecord(raw, seed)
    const rows = readAuthorityRawPlanningMap(raw, binding.rows),
      initialRowEntries = readAuthorityRawPlanningMap(raw, seed.rows)
    readAuthorityRawPlanningArray(raw, binding.registryRows)
    readAuthorityRawPlanningArray(raw, binding.npcBirths)
    readAuthorityRawPlanningArray(raw, seed.mapRows)
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]![1] as MemberRow
      readAuthorityRawPlanningRecord(raw, row)
      readAuthorityRawPlanningRecord(raw, row.lineage)
      readAuthorityRawPlanningRecord(raw, row.allocation)
      readAuthorityRawPlanningArray(raw, row.allocation.tokens)
      readAuthorityRawPlanningArray(raw, row.allocation.objects)
      readAuthorityRawPlanningArray(raw, row.allocation.aliases)
    }
    for (let i = 0; i < initialRowEntries.length; i++) {
      const row = initialRowEntries[i]![1] as { allocation: Allocation; lineage: Lineage }
      readAuthorityRawPlanningRecord(raw, row)
      readAuthorityRawPlanningRecord(raw, row.lineage)
      readAuthorityRawPlanningRecord(raw, row.allocation)
    }
    const cap: AuthorityReferenceUniversePlanningStamp = Object.freeze({
      profile: 'authority-reference-universe-planning-stamp-v1',
      version: 1,
    })
    universePlanningSet.call(universePlanningStamps, cap, {
      universe: new WeakRef(value),
      binding: new WeakRef(binding),
      seed: new WeakRef(seed),
      manager: new WeakRef(manager),
      registry: new WeakRef(registry),
      initialRows,
      raw,
      registryReobserved: false,
    })
    return cap
  } catch (error) {
    if (initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(initialRows)
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}
export function assertAuthorityReferenceUniversePlanningStamp(
  stamp: AuthorityReferenceUniversePlanningStamp,
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  const saved =
      stamp && typeof stamp === 'object'
        ? (universePlanningApply(universePlanningGet, universePlanningStamps, [stamp]) as
            | UniversePlanningStamp
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (universePlanningApply(universePlanningGet, universes, [value]) as UniverseBinding | undefined)
        : undefined,
    seed = binding
      ? (universePlanningApply(universePlanningGet, initials, [binding.initial]) as InitialBinding | undefined)
      : undefined
  check(
    saved &&
      binding &&
      seed &&
      universePlanningApply(universePlanningDeref, saved.universe, []) === value &&
      universePlanningApply(universePlanningDeref, saved.binding, []) === binding &&
      universePlanningApply(universePlanningDeref, saved.seed, []) === seed &&
      universePlanningApply(universePlanningDeref, saved.manager, []) === manager &&
      universePlanningApply(universePlanningDeref, saved.registry, []) === registry,
    'planning Universe or initial seed revoked or superseded',
  )
  assertAuthorityRawPlanningData(saved.raw)
  if (seed.sourceRows) {
    check(saved.initialRows, 'planning Universe initial Source lifetime is missing')
    assertOriginalRuntimeInitialRowsPlanningLifetime(saved.initialRows, seed.sourceRows, manager)
  } else check(!saved.initialRows, 'planning Universe Source lifetime changed')
}
/** Same-reservation T2 observation only. The stamp owns all observed Map
 * versions; no approval, new registry or caller-supplied recipe is accepted. */
export function reobserveAuthorityReferenceUniversePlanningRegistry(
  stamp: AuthorityReferenceUniversePlanningStamp,
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): number {
  const saved =
      stamp && typeof stamp === 'object'
        ? (universePlanningApply(universePlanningGet, universePlanningStamps, [stamp]) as
            | UniversePlanningStamp
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (universePlanningApply(universePlanningGet, universes, [value]) as UniverseBinding | undefined)
        : undefined,
    seed = binding
      ? (universePlanningApply(universePlanningGet, initials, [binding.initial]) as InitialBinding | undefined)
      : undefined
  check(
    saved &&
      binding &&
      seed &&
      universePlanningApply(universePlanningDeref, saved.universe, []) === value &&
      universePlanningApply(universePlanningDeref, saved.binding, []) === binding &&
      universePlanningApply(universePlanningDeref, saved.seed, []) === seed &&
      universePlanningApply(universePlanningDeref, saved.manager, []) === manager &&
      universePlanningApply(universePlanningDeref, saved.registry, []) === registry &&
      !saved.registryReobserved,
    'planning registry reobservation requires its exact unused Universe stamp',
  )
  const count = recordAuthorityRawPlanningMap(saved.raw, registry)
  saved.registryReobserved = true
  return count
}
export function disposeAuthorityReferenceUniversePlanningStamp(stamp: AuthorityReferenceUniversePlanningStamp): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (universePlanningGet.call(universePlanningStamps, stamp) as UniversePlanningStamp | undefined)
      : undefined
  if (!saved) return
  if (saved.initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(saved.initialRows)
  disposeAuthorityRawPlanningData(saved.raw)
  universePlanningDelete.call(universePlanningStamps, stamp)
}

// Inspection of an initial fixed Source member's original internal providers.
// The supplied review callback is deliberately NOT proved callback-free here;
// callers keep it and every existing boundary until a genuine owner protocol
// separately authorizes an exact operation. No original validator is skipped.
const memberMetadataAsync = types.isAsyncFunction,
  memberMetadataMapBrand = types.isMap,
  memberMetadataMapGet = Map.prototype.get,
  memberMetadataDeref = WeakRef.prototype.deref,
  memberMetadataWeakGet = WeakMap.prototype.get,
  memberMetadataArray = Array.isArray,
  memberMetadataInteger = Number.isInteger
function memberMetadataData(input: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!input || (typeof input !== 'object' && typeof input !== 'function') || supplierIsProxy(input)) throw null
  const d = supplierDescriptor(input, key)
  if (d && !supplierOwn(d, 'value')) throw null
  return d
}
function memberMetadataLookup(input: unknown, key: PropertyKey): unknown {
  let current = input
  for (let depth = 0; current !== null && depth < 64; depth++) {
    const d = memberMetadataData(current, key)
    if (d) return d.value
    current = supplierPrototype(current as object)
  }
  if (current !== null) throw null
  return undefined
}
function memberMetadataMap(input: unknown, usesGet: boolean): boolean {
  if (!input || typeof input !== 'object' || supplierIsProxy(input) || !memberMetadataMapBrand(input)) return false
  return !usesGet || memberMetadataLookup(input, 'get') === memberMetadataMapGet
}
function memberMetadataRegistry(input: unknown, usesGet: boolean): boolean {
  return !!readOwnedRegistryGenerationMetadata(input) || memberMetadataMap(input, usesGet)
}
function memberMetadataRef(input: unknown, dynamic: boolean): unknown {
  if (
    !input ||
    typeof input !== 'object' ||
    supplierIsProxy(input) ||
    (dynamic && memberMetadataLookup(input, 'deref') !== memberMetadataDeref)
  )
    throw null
  return supplierApply(memberMetadataDeref, input, [])
}
function memberMetadataOwnFrozen(input: unknown, key: PropertyKey, value: unknown): boolean {
  const d = memberMetadataData(input, key)
  return !!d && d.value === value && d.writable === false && d.configurable === false
}
function memberMetadataMaps(seed: InitialBinding, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): boolean {
  if (!memberMetadataMap(maps, false)) return false
  const rows = memberMetadataData(seed, 'mapRows')?.value,
    length = memberMetadataData(rows, 'length')?.value
  if (
    !memberMetadataArray(rows) ||
    supplierIsProxy(rows) ||
    typeof length !== 'number' ||
    !memberMetadataInteger(length) ||
    length < 0 ||
    length > 64 ||
    supplierApply(initialCaptureSize, maps, []) !== length
  )
    return false
  for (let index = 0; index < length; index++) {
    const pair = memberMetadataData(rows, '' + index)?.value,
      id = memberMetadataData(pair, '0')?.value,
      ref = memberMetadataData(pair, '1')?.value,
      map = memberMetadataRef(ref, false) as AuthorityMap | undefined
    if (
      !memberMetadataArray(pair) ||
      supplierIsProxy(pair) ||
      memberMetadataData(pair, 'length')?.value !== 2 ||
      typeof id !== 'string' ||
      !map ||
      typeof map !== 'object' ||
      supplierIsProxy(map) ||
      supplierApply(initialCaptureGet, maps, [id]) !== map ||
      memberMetadataData(map, 'id')?.value !== id
    )
      return false
    const direct = memberMetadataData(map, 'entityManager')
    if (direct) {
      if (direct.value !== manager) return false
    } else {
      // This is exactly the existing reviewCaptureMaps known-getter domain.
      if (supplierPrototype(map) !== GameMap.prototype) return false
      const getter = supplierDescriptor(GameMap.prototype, 'entityManager')
      if (!getter || supplierOwn(getter, 'value') || getter.get !== initialCaptureMapGetter || getter.set !== undefined)
        return false
      const world = memberMetadataData(map, 'world')?.value
      if (memberMetadataData(world, 'entityManager')?.value !== manager) return false
    }
  }
  return true
}
/** No function name/text establishes this association: only this module's
 * actual member mint records its original closure, Universe, key and row.
 * Supplied-review branch ONLY: originalReview must be passed unchanged to the
 * original assertCurrent method. This does not prove the legacy no-review
 * reviewMaps/iterator path or approve the review callback itself.
 * Initial Source/fixed rows only; dynamic births/registration rows fall back.
 * A true result grants no activation, Source, phase or callback approval. */
export function isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
  member: AuthorityReferenceUniverseMember,
  universe: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  originalReview: AuthorityReferenceUniverseSupplierReview,
): boolean {
  try {
    if (typeof originalReview !== 'function' || supplierIsProxy(originalReview) || memberMetadataAsync(originalReview))
      return false
    if (
      !member ||
      typeof member !== 'object' ||
      supplierIsProxy(member) ||
      memberMetadataLookup(universes, 'get') !== memberMetadataWeakGet ||
      memberMetadataLookup(initials, 'get') !== memberMetadataWeakGet
    )
      return false
    const mint = supplierApply(memberMetadataWeakGet, memberMints, [member]) as MemberMint | undefined
    if (!mint || memberMetadataRef(mint.universe, false) !== universe) return false
    const binding = supplierApply(memberMetadataWeakGet, universes, [universe]) as UniverseBinding | undefined,
      row = memberMetadataRef(mint.row, false) as MemberRow | undefined,
      entity = memberMetadataRef(mint.entity, false) as Entity | undefined
    if (
      !binding ||
      !row ||
      !entity ||
      memberMetadataData(binding, 'manager')?.value !== manager ||
      memberMetadataData(binding, 'registry')?.value !== registry
    )
      return false
    if (
      !memberMetadataOwnFrozen(member, 'key', mint.key) ||
      !memberMetadataOwnFrozen(member, 'entity', entity) ||
      !memberMetadataOwnFrozen(member, 'active', mint.active) ||
      !memberMetadataOwnFrozen(member, 'lineage', mint.lineage) ||
      !memberMetadataOwnFrozen(member, 'assertCurrent', mint.assertCurrent)
    )
      return false
    const rows = memberMetadataData(binding, 'rows')?.value
    if (
      !memberMetadataMap(rows, true) ||
      supplierApply(memberMetadataMapGet, rows, [mint.key]) !== row ||
      memberMetadataData(row, 'key')?.value !== mint.key ||
      memberMetadataData(row, 'active')?.value !== true ||
      memberMetadataData(row, 'lineage')?.value !== mint.lineage
    )
      return false
    const allocation = memberMetadataData(row, 'allocation')?.value,
      structure = memberMetadataData(allocation, 'structure')?.value as AuthorityFixedAllocationStructure | undefined
    if (
      !structure ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, false) !== entity
    )
      return false
    const published = memberMetadataData(binding, 'published')?.value,
      registration = memberMetadataLookup(binding, 'registration')
    if (typeof published !== 'boolean' || ((published || !registration) && currentRegistry(manager) !== registry))
      return false
    const initialWorld = memberMetadataData(binding, 'initial')?.value,
      seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding | undefined
    if (!seed || memberMetadataRef(memberMetadataData(seed, 'manager')?.value, true) !== manager) return false
    const maps = memberMetadataRef(memberMetadataData(seed, 'maps')?.value, true) as
        | ReadonlyMap<string, AuthorityMap>
        | undefined,
      seedRows = memberMetadataData(seed, 'rows')?.value
    if (!maps || !memberMetadataMaps(seed, manager, maps) || !memberMetadataMap(seedRows, true)) return false
    const first = supplierApply(memberMetadataMapGet, seedRows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined,
      lineage = first && memberMetadataData(first, 'lineage')?.value,
      key = memberMetadataData(lineage, 'sourceRowKey')?.value
    if (
      !first ||
      memberMetadataData(first, 'allocation')?.value !== allocation ||
      lineage !== mint.lineage ||
      memberMetadataData(lineage, 'kind')?.value !== 'initial-source' ||
      typeof key !== 'string' ||
      memberMetadataData(lineage, 'key')?.value !== key
    )
      return false
    const sourceRows = memberMetadataData(seed, 'sourceRows')?.value
    return (
      isFixedAllocationStructureCallbackFree(structure, manager, entity, registry, maps) &&
      isOriginalRuntimeInitialRowMetadataCallbackFree(sourceRows, key, entity as unknown as AuthorityEntity, manager)
    )
  } catch {
    return false
  }
}

/** A fixed, synchronous validator invocation only. This is not a supplied-body
 * runner and does not attest that the review callback itself is pure. A caller
 * still owns its actual World/Reference phase and independent outer fences.
 * Every original internal validator executes; only the two freshly proved
 * known provider wrappers consume this exact private invocation association. */
export function reviewAuthorityReferenceUniverseInitialMemberNative(
  member: AuthorityReferenceUniverseMember,
  expectedUniverse: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  originalReview: AuthorityReferenceUniverseSupplierReview,
): void {
  check(!nativeInitialMemberInvocation, 'native initial member invocation is nonreentrant')
  check(
    typeof originalReview === 'function' &&
      !supplierIsProxy(originalReview) &&
      !nativeInitialMemberAsync(originalReview),
    'native initial member requires the original synchronous review',
  )
  check(
    isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
      member,
      expectedUniverse,
      manager,
      registry,
      originalReview,
    ),
    'native initial member provider metadata changed',
  )
  const mint = supplierApply(memberMetadataWeakGet, memberMints, [member]) as MemberMint,
    binding = supplierApply(memberMetadataWeakGet, universes, [expectedUniverse]) as UniverseBinding,
    row = memberMetadataRef(mint.row, false) as MemberRow,
    entity = memberMetadataRef(mint.entity, false) as Entity,
    allocation = memberMetadataData(row, 'allocation')!.value as Allocation,
    structure = memberMetadataData(allocation, 'structure')!.value as AuthorityFixedAllocationStructure,
    initialWorld = memberMetadataData(binding, 'initial')!.value,
    seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding,
    maps = memberMetadataRef(memberMetadataData(seed, 'maps')!.value, false) as ReadonlyMap<string, AuthorityMap>,
    sourceRows = memberMetadataData(seed, 'sourceRows')!.value as OriginalRuntimeInitialRows,
    sourceKey = memberMetadataData(mint.lineage, 'sourceRowKey')!.value as string
  const invocation: NativeInitialMemberInvocation = {
    mode: 'fixed',
    member,
    universe: expectedUniverse,
    binding,
    row,
    allocation,
    structure,
    entity,
    manager,
    registry,
    maps,
    key: mint.key,
    sourceRows,
    sourceKey,
    review: originalReview,
  }
  nativeInitialMemberInvocation = invocation
  try {
    // The ORIGINAL minted method retains its cap/key closure and receives the
    // unchanged original review identity. No receiver shadow or shim executes.
    supplierApply(mint.assertCurrent, member, [originalReview])
  } finally {
    nativeInitialMemberInvocation = null
  }
}

// Named full-read plumbing only. Unknown semantic suppliers still use their
// unchanged reviews; no claim is made that the whole operation is callback-free.
const nativeReadGlobal = globalThis,
  nativeReadObject = Object,
  nativeReadFreeze = Object.freeze,
  nativeReadPush = Array.prototype.push,
  nativeReadArrayIterator = Array.prototype[Symbol.iterator],
  nativeReadMapIterator = Map.prototype[Symbol.iterator],
  nativeReadIterator = Symbol.iterator,
  nativeReadArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  nativeReadMapIteratorPrototype = Object.getPrototypeOf(new Map()[Symbol.iterator]()),
  nativeReadArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  nativeReadMapNext = Object.getPrototypeOf(new Map()[Symbol.iterator]()).next,
  nativeReadIteratorIdentity = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()))[Symbol.iterator]
function nativeReadFreezePlumbing(): boolean {
  return (
    memberMetadataData(nativeReadGlobal, 'Object')?.value === nativeReadObject &&
    memberMetadataData(nativeReadObject, 'freeze')?.value === nativeReadFreeze &&
    Object === nativeReadObject
  )
}
function nativeReadIteratorPlumbing(): boolean {
  return (
    memberMetadataLookup(supplierArrayPrototype, nativeReadIterator) === nativeReadArrayIterator &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, 'next') === nativeReadArrayNext &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, 'next') === nativeReadMapNext &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, nativeReadIterator) === nativeReadIteratorIdentity &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, nativeReadIterator) === nativeReadIteratorIdentity &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, 'return') === undefined &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, 'return') === undefined
  )
}
function nativeReadArrayWrite(result: unknown): boolean {
  if (!supplierArray(result) || supplierIsProxy(result) || memberMetadataLookup(result, 'push') !== nativeReadPush)
    return false
  const length = memberMetadataData(result, 'length')?.value
  if (typeof length !== 'number' || !supplierSafeInteger(length) || length < 0 || length > 200000) return false
  // Native push performs a normal indexed Set. Refuse inherited setters and
  // shadows before that original push can dispatch them or throw through them.
  let current: object | null = result
  for (let depth = 0; current && depth < 64; depth++) {
    if (supplierIsProxy(current) || supplierDescriptor(current, '' + length)) return false
    current = supplierPrototype(current)
  }
  return current === null
}
function nativeReadLoopPlumbing(binding: UniverseBinding, result: unknown): boolean {
  try {
    const rows = memberMetadataData(binding, 'rows')?.value
    return (
      memberMetadataLookup(universes, 'get') === memberMetadataWeakGet &&
      memberMetadataLookup(initials, 'get') === memberMetadataWeakGet &&
      memberMetadataMap(rows, true) &&
      memberMetadataLookup(rows, nativeReadIterator) === nativeReadMapIterator &&
      nativeReadIteratorPlumbing() &&
      nativeReadFreezePlumbing() &&
      nativeReadArrayWrite(result)
    )
  } catch {
    return false
  }
}
function nativeReadOutputPlumbing(row: MemberRow, result: unknown): boolean {
  try {
    if (!nativeReadFreezePlumbing() || !nativeReadIteratorPlumbing() || !nativeReadArrayWrite(result)) return false
    for (const key of ['key', 'active', 'lineage']) if (!memberMetadataData(row, key)) return false
    const allocation = memberMetadataData(row, 'allocation')?.value,
      entity = memberMetadataData(allocation, 'entity')?.value
    return !!memberMetadataRef(entity, true)
  } catch {
    return false
  }
}
// Fresh consumed-path inspection for an UNFIXED initial Source allocation.
// No fields are protected, names warmed, lease minted or review substituted.
const nativeInitialDataNameFunction = Entity.componentToName
function nativeReadInitialDataAllocation(
  allocation: Allocation,
  entity: Entity,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
): NativeInitialDataAllocation | null {
  const raw = createAuthorityRawPlanningData()
  try {
    if (
      memberMetadataLookup(allocation, 'structure') !== undefined ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, false) !== entity
    )
      return null
    const base = memberMetadataRef(memberMetadataData(allocation, 'base')?.value, false) as Entity['base'] | undefined,
      prototype = memberMetadataRef(memberMetadataData(allocation, 'prototype')?.value, false) as Entity | undefined,
      components = memberMetadataRef(memberMetadataData(allocation, 'components')?.value, false) as
        | Entity['components']
        | undefined,
      id = memberMetadataData(allocation, 'id')?.value,
      sourcePath = memberMetadataData(allocation, 'sourcePath')?.value,
      type = memberMetadataData(allocation, 'type')?.value,
      prototypeId = memberMetadataData(allocation, 'prototypeId')?.value,
      savedTokens = memberMetadataData(allocation, 'tokens')?.value,
      objects = memberMetadataData(allocation, 'objects')?.value,
      aliases = memberMetadataData(allocation, 'aliases')?.value,
      lease = memberMetadataData(allocation, 'lease')?.value as EntityAllocationLease | undefined
    if (
      !base ||
      !prototype ||
      !components ||
      typeof id !== 'string' ||
      !id ||
      typeof sourcePath !== 'string' ||
      !sourcePath ||
      typeof type !== 'string' ||
      typeof prototypeId !== 'number' ||
      !supplierSafeInteger(prototypeId) ||
      !lease ||
      !isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease)
    )
      return null
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    if (
      own(entity, 'manager') !== manager ||
      own(entity, 'id') !== id ||
      own(entity, 'sourcePath') !== sourcePath ||
      own(entity, 'base') !== base ||
      own(entity, 'components') !== components ||
      field(base, 'type') !== type ||
      field(base, 'prototype') !== prototypeId
    )
      return null
    const canonical = own(manager, 'prototypes'),
      registered = own(manager, 'entities'),
      map = own(entity, 'map') as AuthorityMap,
      mapId = own(map, 'id'),
      tokens = readAuthorityRawPlanningArray(raw, components),
      length = tokens.length
    if (
      typeof mapId !== 'string' ||
      initialCaptureMapManager(map) !== manager ||
      length > 256 ||
      field(components, 'every') !== allocationReviewEvery ||
      !memberMetadataMap(canonical, false) ||
      !memberMetadataRegistry(registered, false) ||
      !memberMetadataRegistry(registry, false) ||
      !memberMetadataMap(maps, false) ||
      registryMapGet(registered as ReadonlyMap<string, Entity>, id) !== entity ||
      registryMapGet(registry, id) !== entity ||
      supplierApply(initialCaptureGet, canonical, [supplierString(prototypeId)]) !== prototype ||
      supplierApply(initialCaptureGet, maps, [mapId]) !== map
    )
      return null
    const arrays = [savedTokens, objects, aliases]
    for (let kind = 0; kind < arrays.length; kind++) {
      const input = arrays[kind]
      if (
        !memberMetadataArray(input) ||
        supplierIsProxy(input) ||
        memberMetadataData(input, 'length')?.value !== length
      )
        return null
    }
    const nameFunction = own(Entity, 'componentToName')
    if (nameFunction !== nativeInitialDataNameFunction) return null
    const selectors: string[] = [],
      names: string[] = [],
      admittedTokens: (string | Function)[] = []
    for (let index = 0; index < length; index++) {
      const token = tokens[index]
      if (
        memberMetadataData(savedTokens, '' + index)?.value !== token ||
        (typeof token !== 'string' && (typeof token !== 'function' || supplierIsProxy(token)))
      )
        return null
      let selector: unknown = token
      if (typeof token === 'function') {
        const componentName = field(token, 'componentName'),
          name = field(token, 'name')
        selector = componentName || name
      }
      if (typeof selector !== 'string') return null
      const name = readEntityNativeComponentNameCache(selector),
        part = own(entity, name),
        expectedRef = memberMetadataData(objects, '' + index),
        aliasRef = memberMetadataData(aliases, '' + index)
      if (!expectedRef || !aliasRef) return null
      const expected = memberMetadataRef(expectedRef.value, false),
        alias = aliasRef.value === undefined ? undefined : memberMetadataRef(aliasRef.value, false)
      if (part !== expected || field(part, '_prototype') !== alias) return null
      initialCaptureAppend(admittedTokens, token as string | Function)
      initialCaptureAppend(selectors, selector)
      initialCaptureAppend(names, name)
    }
    const leaseMethod = memberMetadataData(lease, 'isCurrent')?.value
    if (typeof leaseMethod !== 'function') return null
    assertAuthorityRawPlanningData(raw)
    return {
      allocation,
      entity,
      manager,
      registry,
      maps,
      tokens: admittedTokens,
      selectors,
      names,
      nameFunction: nativeInitialDataNameFunction,
      lease,
      leaseMethod,
    }
  } catch {
    return null
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}
/** Exact owner-row qualification without prematurely minting a returned
 * member. The read keeps reviewMember BEFORE output entity.deref/freeze/push. */
function nativeReadInitialRow(
  read: NativeUniverseRead,
  key: string,
  maps: ReadonlyMap<string, AuthorityMap>,
): NativeInitialMemberInvocation | null {
  try {
    const binding = read.binding
    if (
      read.disabled ||
      !binding ||
      nativeInitialMemberInvocation ||
      supplierApply(memberMetadataWeakGet, universes, [read.universe]) !== binding ||
      memberMetadataData(binding, 'manager')?.value !== read.manager ||
      memberMetadataData(binding, 'registry')?.value !== read.registry ||
      memberMetadataData(binding, 'rows')?.value !== read.rows
    )
      return null
    const row = supplierApply(memberMetadataMapGet, read.rows, [key]) as MemberRow | undefined
    if (!row || memberMetadataData(row, 'key')?.value !== key || memberMetadataData(row, 'active')?.value !== true)
      return null
    const allocation = memberMetadataData(row, 'allocation')?.value as Allocation,
      lineage = memberMetadataData(row, 'lineage')?.value as Lineage,
      structure = memberMetadataData(allocation, 'structure')?.value as AuthorityFixedAllocationStructure | undefined,
      entity = memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, true) as Entity | undefined
    if (
      !entity ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataData(lineage, 'kind')?.value !== 'initial-source'
    )
      return null
    const sourceKey = memberMetadataData(lineage, 'sourceRowKey')?.value
    if (typeof sourceKey !== 'string' || !sourceKey || memberMetadataData(lineage, 'key')?.value !== sourceKey)
      return null
    const initialWorld = memberMetadataData(binding, 'initial')?.value,
      seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding | undefined
    if (
      !seed ||
      memberMetadataRef(memberMetadataData(seed, 'manager')?.value, true) !== read.manager ||
      memberMetadataRef(memberMetadataData(seed, 'maps')?.value, true) !== maps
    )
      return null
    const seedRows = memberMetadataData(seed, 'rows')?.value
    if (!memberMetadataMap(seedRows, true)) return null
    const first = supplierApply(memberMetadataMapGet, seedRows, [entity]) as
      | { allocation: Allocation; lineage: Lineage }
      | undefined
    if (
      !first ||
      memberMetadataData(first, 'allocation')?.value !== allocation ||
      memberMetadataData(first, 'lineage')?.value !== lineage
    )
      return null
    const published = memberMetadataData(binding, 'published')?.value,
      registration = memberMetadataLookup(binding, 'registration')
    if (
      typeof published !== 'boolean' ||
      ((published || !registration) && currentRegistry(read.manager) !== read.registry)
    )
      return null
    const sourceRows = memberMetadataData(seed, 'sourceRows')?.value as OriginalRuntimeInitialRows
    if (structure) {
      if (
        !isFixedAllocationStructureCallbackFree(structure, read.manager, entity, read.registry, maps) ||
        !isOriginalRuntimeInitialRowMetadataCallbackFree(
          sourceRows,
          sourceKey,
          entity as unknown as AuthorityEntity,
          read.manager,
        )
      )
        return null
      return {
        mode: 'fixed',
        member: null,
        universe: read.universe,
        binding,
        row,
        allocation,
        structure,
        entity,
        manager: read.manager,
        registry: read.registry,
        maps,
        key,
        sourceRows,
        sourceKey,
        review: read.review,
      }
    }
    if (
      !isOriginalRuntimeInitialRowMetadataCallbackFree(
        sourceRows,
        sourceKey,
        entity as unknown as AuthorityEntity,
        read.manager,
      )
    )
      return null
    const data = nativeReadInitialDataAllocation(allocation, entity, read.manager, read.registry, maps)
    if (!data) return null
    return {
      mode: 'initial-data',
      data,
      member: null,
      universe: read.universe,
      binding,
      row,
      allocation,
      structure: undefined,
      entity,
      manager: read.manager,
      registry: read.registry,
      maps,
      key,
      sourceRows,
      sourceKey,
      review: read.review,
    }
  } catch {
    return null
  }
}
/** Tuple/plumbing eligibility only, not whole-read purity or a World verdict.
 * Unknown rows and providers remain on their exact original reviewed path. */
export function isAuthorityReferenceUniverseNativeReadMetadataCurrent(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review: AuthorityReferenceUniverseSupplierReview,
): boolean {
  try {
    if (
      typeof review !== 'function' ||
      supplierIsProxy(review) ||
      memberMetadataAsync(review) ||
      memberMetadataLookup(universes, 'get') !== memberMetadataWeakGet ||
      memberMetadataLookup(initials, 'get') !== memberMetadataWeakGet
    )
      return false
    const binding = supplierApply(memberMetadataWeakGet, universes, [value]) as UniverseBinding | undefined
    return (
      !!binding &&
      memberMetadataData(binding, 'manager')?.value === manager &&
      memberMetadataData(binding, 'registry')?.value === registry &&
      nativeReadLoopPlumbing(binding, [])
    )
  } catch {
    return false
  }
}
function nativeReadRegistryTail(read: NativeUniverseRead): void {
  if (!read.binding || (!read.registryImage && !read.registryStamp)) return
  check(
    supplierApply(memberMetadataWeakGet, universes, [read.universe]) === read.binding &&
      memberMetadataData(read.binding, 'manager')?.value === read.manager &&
      memberMetadataData(read.binding, 'registry')?.value === read.registry &&
      memberMetadataData(read.binding, 'rows')?.value === read.rows,
    'native Universe read lifetime or tuple changed',
  )
  if (read.registryStamp) {
    assertRegistryImage(
      read.registry,
      read.binding.registryRows,
      read.registryStamp,
      'native Universe read registry membership changed',
    )
    return
  }
  check(read.registryImage, 'native Universe registry image missing')
  const rows = initialCaptureRows(read.registry)
  check(rows.length === read.registryImage.length, 'native Universe read registry membership changed')
  for (let index = 0; index < rows.length; index++)
    check(
      rows[index]![0] === read.registryImage[index]![0] && rows[index]![1] === read.registryImage[index]![1],
      'native Universe read registry order changed',
    )
}
/** One named owner read, never a supplied-body runner. The caller must own
 * actual World/Reference pre/post. All original validators and unknown supplier
 * calls run; only freshly proved fixed initial Source wrappers are direct. */
export function readAuthorityReferenceUniverseNative(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review: AuthorityReferenceUniverseSupplierReview,
): readonly AuthorityReferenceUniverseMember[] {
  check(!nativeUniverseRead && !nativeInitialMemberInvocation, 'native Universe read is nonreentrant')
  check(
    typeof review === 'function' && !supplierIsProxy(review) && !memberMetadataAsync(review),
    'native Universe read requires its original synchronous review',
  )
  const allowed = isAuthorityReferenceUniverseNativeReadMetadataCurrent(value, manager, registry, review)
  if (!allowed) return readAuthorityReferenceUniverse(value, manager, registry, review)
  let binding: UniverseBinding | null = null,
    rows: Map<string, MemberRow> | null = null,
    registryImage: readonly (readonly [string, Entity])[] | null = null,
    registryStamp: OwnedRegistryGenerationToken | undefined = undefined
  try {
    binding = (supplierApply(memberMetadataWeakGet, universes, [value]) as UniverseBinding | undefined) ?? null
    if (binding) rows = memberMetadataData(binding, 'rows')?.value as Map<string, MemberRow>
    registryStamp = captureOwnedRegistryGeneration(registry) ?? undefined
    if (!registryStamp) registryImage = initialCaptureRows(registry)
  } catch {}
  const read: NativeUniverseRead = {
    universe: value,
    manager,
    registry,
    review,
    binding,
    rows,
    registryImage,
    registryStamp,
    entered: false,
    disabled: !allowed,
  }
  nativeUniverseRead = read
  try {
    let result: readonly AuthorityReferenceUniverseMember[] | undefined,
      failed = false,
      fault: unknown
    try {
      result = readAuthorityReferenceUniverse(value, manager, registry, review)
    } catch (error) {
      failed = true
      fault = error
    }
    // No second candidateContext/preflight callback is added at the tail.
    // Actual Root/World postchecks retain independent phase and full Raw proof.
    try {
      nativeReadRegistryTail(read)
    } catch (error) {
      if (failed) throw allocationReviewFaults(fault, error)
      throw error
    }
    if (failed) throw fault
    return result!
  } finally {
    nativeUniverseRead = null
  }
}

// Legacy assertCurrent() has no supplied review. Its actual reviewMaps uses
// dynamic native Map/WeakRef/Array dispatch, distinct from supplied-review mode.
const memberCurrentIterator: typeof Symbol.iterator = Symbol.iterator,
  memberCurrentArrayValues = Array.prototype[Symbol.iterator],
  memberCurrentArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  memberCurrentArrayNext = memberCurrentArrayIteratorPrototype.next,
  memberCurrentMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function memberCurrentSize(input: unknown): boolean {
  let current = input
  for (let depth = 0; current !== null && depth < 64; depth++) {
    if (!current || (typeof current !== 'object' && typeof current !== 'function') || supplierIsProxy(current))
      return false
    const d = supplierDescriptor(current, 'size')
    if (d) return !supplierOwn(d, 'value') && d.get === memberCurrentMapSize && d.set === undefined
    current = supplierPrototype(current as object)
  }
  return false
}
function memberMetadataCurrentMaps(
  seed: InitialBinding,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): boolean {
  if (
    !memberMetadataMaps(seed, manager, maps) ||
    !memberMetadataMap(maps, true) ||
    !memberCurrentSize(maps) ||
    memberMetadataLookup(memberCurrentArrayIteratorPrototype, 'next') !== memberCurrentArrayNext ||
    memberMetadataLookup(memberCurrentArrayIteratorPrototype, 'return') !== undefined
  )
    return false
  const rows = memberMetadataData(seed, 'mapRows')!.value,
    length = memberMetadataData(rows, 'length')!.value as number
  if (memberMetadataLookup(rows, memberCurrentIterator) !== memberCurrentArrayValues) return false
  for (let index = 0; index < length; index++) {
    const pair = memberMetadataData(rows, '' + index)!.value,
      ref = memberMetadataData(pair, '1')!.value
    if (memberMetadataLookup(pair, memberCurrentIterator) !== memberCurrentArrayValues || !memberMetadataRef(ref, true))
      return false
  }
  return true
}
/** Inspection of the ORIGINAL zero-argument initial Source/fixed member call.
 * No synthetic review is supplied and no validator/lifetime result is reused. */
export function isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree(
  member: AuthorityReferenceUniverseMember,
  universe: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): boolean {
  try {
    if (nativeInitialMemberInvocation !== null) return false
    if (
      !member ||
      typeof member !== 'object' ||
      supplierIsProxy(member) ||
      memberMetadataLookup(universes, 'get') !== memberMetadataWeakGet ||
      memberMetadataLookup(initials, 'get') !== memberMetadataWeakGet
    )
      return false
    const mint = supplierApply(memberMetadataWeakGet, memberMints, [member]) as MemberMint | undefined
    if (!mint || memberMetadataRef(mint.universe, false) !== universe) return false
    const binding = supplierApply(memberMetadataWeakGet, universes, [universe]) as UniverseBinding | undefined,
      row = memberMetadataRef(mint.row, false) as MemberRow | undefined,
      entity = memberMetadataRef(mint.entity, false) as Entity | undefined
    if (
      !binding ||
      !row ||
      !entity ||
      memberMetadataData(binding, 'manager')?.value !== manager ||
      memberMetadataData(binding, 'registry')?.value !== registry
    )
      return false
    if (
      !memberMetadataOwnFrozen(member, 'key', mint.key) ||
      !memberMetadataOwnFrozen(member, 'entity', entity) ||
      !memberMetadataOwnFrozen(member, 'active', mint.active) ||
      !memberMetadataOwnFrozen(member, 'lineage', mint.lineage) ||
      !memberMetadataOwnFrozen(member, 'assertCurrent', mint.assertCurrent)
    )
      return false
    const rows = memberMetadataData(binding, 'rows')?.value
    if (
      !memberMetadataMap(rows, true) ||
      supplierApply(memberMetadataMapGet, rows, [mint.key]) !== row ||
      memberMetadataData(row, 'key')?.value !== mint.key ||
      memberMetadataData(row, 'active')?.value !== true ||
      memberMetadataData(row, 'lineage')?.value !== mint.lineage
    )
      return false
    const allocation = memberMetadataData(row, 'allocation')?.value,
      structure = memberMetadataData(allocation, 'structure')?.value as AuthorityFixedAllocationStructure | undefined
    if (
      !structure ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, false) !== entity
    )
      return false
    const published = memberMetadataData(binding, 'published')?.value,
      registration = memberMetadataLookup(binding, 'registration')
    if (typeof published !== 'boolean' || ((published || !registration) && currentRegistry(manager) !== registry))
      return false
    const initialWorld = memberMetadataData(binding, 'initial')?.value,
      seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding | undefined
    if (!seed || memberMetadataRef(memberMetadataData(seed, 'manager')?.value, true) !== manager) return false
    const maps = memberMetadataRef(memberMetadataData(seed, 'maps')?.value, true) as
        | ReadonlyMap<string, AuthorityMap>
        | undefined,
      seedRows = memberMetadataData(seed, 'rows')?.value
    if (!maps || !memberMetadataCurrentMaps(seed, manager, maps) || !memberMetadataMap(seedRows, true)) return false
    const first = supplierApply(memberMetadataMapGet, seedRows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined,
      lineage = first && memberMetadataData(first, 'lineage')?.value,
      key = memberMetadataData(lineage, 'sourceRowKey')?.value
    if (
      !first ||
      memberMetadataData(first, 'allocation')?.value !== allocation ||
      lineage !== mint.lineage ||
      memberMetadataData(lineage, 'kind')?.value !== 'initial-source' ||
      typeof key !== 'string' ||
      memberMetadataData(lineage, 'key')?.value !== key
    )
      return false
    const sourceRows = memberMetadataData(seed, 'sourceRows')?.value
    return (
      isFixedAllocationStructureCallbackFree(structure, manager, entity, registry, maps) &&
      isOriginalRuntimeInitialRowCurrentMetadataCallbackFree(
        sourceRows,
        key,
        manager,
        entity as unknown as AuthorityEntity,
      )
    )
  } catch {
    return false
  }
}
