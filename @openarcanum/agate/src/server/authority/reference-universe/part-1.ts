// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from '../OriginalRuntimeReferences'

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
} from '../AuthorityRawPlanningData'
import {
  captureOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  assertOwnedRegistryGeneration,
  copyOwnedRegistryGenerationEntries,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../../shared/entity/OwnedRegistryGeneration'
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
} from '../../../shared/entity/Manager'
import Entity, { readEntityNativeComponentNameCache } from '../../../shared/entity/Entity'
import GameMap from '../../../shared/map/GameMap'
import { Entity as NativeTypes } from '../../../shared/entity/Enums'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  isOriginalRuntimeInitialRowCurrentMetadataCallbackFree,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
import { originalStartingInventoryAllocationMember } from '../OriginalStartingInventoryEcs'
import AuthorityNpcBirths, { readAuthorityNpcSourceMemberNative } from '../AuthorityNpcBirths'
import AuthorityItemBirths from '../AuthorityItemBirths'
import AuthorityContainerBirths from '../AuthorityContainerBirths'
import AuthorityGold from '../AuthorityGold'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
  assertAuthorityBloodRestoreBindings,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileReferenceBindings,
  readAuthorityProjectileReferenceMember,
  assertAuthorityProjectileRestoreBindings,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import { readAuthorityItemFinalCandidate, type AuthorityItemFinalCandidate } from '../AuthorityItemTransactions'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import type { GoldOwnershipUniverse } from '../InventoryOwnership'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import {
  captureFixedAllocationStructure,
  getFixedAllocationStructure,
  assertFixedAllocationStructure,
  isFixedAllocationStructureCallbackFree,
  captureFixedAllocationRosterReview,
  assertAllCanonicalComponentNamesCurrent,
  type AuthorityFixedAllocationStructure,
  type FixedRosterReviewBatch,
} from '../AuthorityFixedAllocationStructure'
import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  committedAllocationCharCode,
  committedAllocationLower,
  committedAllocationMap,
  committedAllocationSlice,
  initialCaptureAppend,
  initialCaptureDeref,
  initialCaptureGet,
  initialCaptureMapManager,
  initialCaptureMaps,
  initialCaptureRows,
  initialCaptureSeed,
  initialCaptureSize,
  initialCaptureWeakRef,
  member,
  memberMetadataData,
  memberMetadataRef,
  nativeInitialDataNameFunction,
} from './part-2'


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
export const supplierApply = Reflect.apply,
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
export const supplierKeys = Reflect.ownKeys,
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
export function supplierData(object: unknown, key: PropertyKey): unknown {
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
export function supplierPrimitive(object: unknown, key: PropertyKey, kind: 'string' | 'number' | 'boolean'): any {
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
export function supplierDigest(values: readonly unknown[]): string {
  return createHash('sha256')
    .update(supplierStringify(captureAuthorityReferenceSupplierJson(values)))
    .digest('hex')
}
export function supplierTemplate(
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
export type Lineage = AuthorityReferenceUniverseMember['lineage']
export interface Allocation {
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
export interface InitialBinding {
  readonly manager: WeakRef<Manager>
  readonly maps: WeakRef<ReadonlyMap<string, AuthorityMap>>
  readonly mapRows: readonly (readonly [string, WeakRef<AuthorityMap>])[]
  readonly player: WeakRef<Entity>
  readonly sourceRows?: OriginalRuntimeInitialRows
  readonly rows: Map<Entity, { readonly allocation: Allocation; readonly lineage: Lineage; readonly active: true }>
}
export interface MemberRow {
  readonly allocation: Allocation
  readonly key: string
  readonly active: boolean
  readonly lineage: Lineage
  readonly sealedEntity?: Entity
}
export interface FixedRosterReview {
  readonly structure: AuthorityFixedAllocationStructure
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly review: NonNullable<ReturnType<typeof captureFixedAllocationRosterReview>>
}
export const fixedRosterReviews = new WeakMap<MemberRow, FixedRosterReview>()
export interface RetainedRosterPass extends FixedRosterReviewBatch {
  reusedMemberships: number
}
export interface UniverseBinding {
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
export const initials = new WeakMap<AuthorityReferenceInitialWorld, InitialBinding>()
export const universes = new WeakMap<AuthorityReferenceUniverse, UniverseBinding>()
export interface MemberMint {
  readonly universe: WeakRef<AuthorityReferenceUniverse>
  readonly row: WeakRef<MemberRow>
  readonly entity: WeakRef<Entity>
  readonly key: string
  readonly active: boolean
  readonly lineage: Lineage
  readonly assertCurrent: Function
}
export const memberMints = new WeakMap<AuthorityReferenceUniverseMember, MemberMint>()
export const fixedMemberViews = new WeakMap<MemberRow, AuthorityReferenceUniverseMember>()
export interface NativeInitialDataAllocation {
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
export interface NativeInitialMemberInvocation {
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
export let nativeInitialMemberInvocation: NativeInitialMemberInvocation | null = null
export const nativeInitialMemberAsync = types.isAsyncFunction
export interface NativeUniverseRead {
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
export let nativeUniverseRead: NativeUniverseRead | null = null
export const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function fail(message: string): never {
  throw new Error(`Authority reference universe: ${message}`)
}
export function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
export function initial(value: AuthorityReferenceInitialWorld): InitialBinding {
  const binding = value && typeof value === 'object' ? initials.get(value) : undefined
  check(binding && binding.manager.deref() && binding.maps.deref(), 'unminted or disposed initial world')
  return binding
}
export function scope(value: AuthorityReferenceUniverse): UniverseBinding {
  const binding = value && typeof value === 'object' ? universes.get(value) : undefined
  check(binding, 'unminted or disposed universe')
  return binding
}
/** Exact current role only; the defining owner authenticates its installed
 * accessor without dispatching an unknown getter. Native own DATA stays exact. */
export function currentRegistry(manager: Manager): ReadonlyMap<string, Entity> {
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
export function assertRegistryImage(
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
export function reviewMaps(binding: InitialBinding, manager: Manager): ReadonlyMap<string, AuthorityMap> {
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
export function captureAllocation(entity: Entity, manager: Manager, registered: boolean): Allocation {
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

export const allocationReviewAggregate = AggregateError,
  allocationReviewEvery = Array.prototype.every
export const allocationReviewIterator: typeof Symbol.iterator = Symbol.iterator
export const allocationReviewIsPromise = types.isPromise,
  allocationReviewPromise = Promise,
  allocationReviewPromisePrototype = Promise.prototype,
  allocationReviewThen = Promise.prototype.then,
  allocationReviewSpecies = Symbol.species,
  allocationReviewSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
export function discardAllocationReviewPromise(value: object): void {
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
export function allocationReviewFaults(first: unknown, second: unknown): AggregateError {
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
export function reviewAllocationWithSuppliers(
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
export function withCommittedAllocation<T>(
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
export function assertRegisteredAllocationBinding(current: Allocation, row: Allocation): void {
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
export function registeredBindingNamesNative(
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
export function registeredBindingDataCurrent(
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
export function withRegisteredAllocation<T>(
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

export function matchesAllocationComponent(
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

export function reviewAllocationComponents(row: Allocation, entity: Entity, components: Entity['components']): boolean {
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

export function reviewAllocation(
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
export function initialCapability(identity: string): AuthorityReferenceInitialWorld {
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
export function candidateContext(binding: UniverseBinding): ReturnType<typeof readAuthorityItemFinalCandidate> | undefined {
  return binding.itemCandidate
    ? readAuthorityItemFinalCandidate(binding.itemCandidate.value, binding.itemCandidate.transactions)
    : undefined
}
export function classify(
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
export function classifyFencedModern(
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

export function reviewCaptureMaps(binding: UniverseBinding): ReadonlyMap<string, AuthorityMap> {
  const current = initialCaptureSeed(binding.initial)
  check(current.manager === binding.manager, 'initial world binding expired')
  initialCaptureMaps(current.binding, binding.manager, current.maps)
  return current.maps
}
/** Read-time public registry/map iterators are not atomic suppliers. Consume
 * their actual native Map contents and DATA/known-getter identity instead. */
export function reviewRegistryWithSuppliers(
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


export function setNativeInitialMemberInvocation(v: typeof nativeInitialMemberInvocation): void {
  nativeInitialMemberInvocation = v
}
export function setNativeUniverseRead(v: typeof nativeUniverseRead): void {
  nativeUniverseRead = v
}
