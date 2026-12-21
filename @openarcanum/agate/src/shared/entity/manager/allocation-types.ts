import type Manager from '../Manager'
import type GameEngine from '../../GameEngine'
import type EventEmitter from '../../misc/EventEmitter'
import type System from '../System'
import type AssetLoader from '../../assets/AssetLoader'
import Entity, { readEntityNativeComponentName, type ComponentConstructor, type ComponentPrototype } from '../Entity'
import Component from '../components/Component'
import Components from '../components'
import UID from '../UID'
import Prototype from '../Prototype'
import Utils from '../../misc/Utils'
import EntityUtils from '../Utils'
import Systems from '../systems'
import ObjectPool from '../ObjectPool'
import Messenger from '../Messenger'
import { entityDocument, isRecord } from '../EntityData'
import { captureEntitySourceDocumentIdentity } from '../EntitySourceDocument'
import { readNativeItemTemplateDocument } from '../NativeItemPresentation'
import {
  nativeBloodDocumentText,
  nativeBloodEntityTemplateDocument,
  readNativeBloodTemplateDocument,
} from '../NativeBloodPresentation'
import {
  nativeContainerDocumentText,
  nativeContainerEntityTemplateDocument,
  readNativeContainerTemplateDocument,
} from '../NativeContainerPresentation'
import {
  createOwnedRegistryGeneration,
  installOwnedRegistryProperty,
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  captureOwnedRegistryGeneration,
  assertOwnedRegistryGeneration,
  registryMapGet,
  registryMapSize,
  registryMapForEach,
  type OwnedRegistryGeneration,
  type OwnedRegistryPropertyWriter,
  type OwnedRegistryGenerationToken,
} from '../OwnedRegistryGeneration'


export type ComponentToken = ComponentConstructor | string
export interface EntityGroup {
  components: ComponentToken[]
  entities: Entity[]
}
export interface StagedEntityAllocation {
  readonly entity: Entity
  dispose(): void
}
/** A modern allocation lifetime, independent of stable IDs, map membership and
 * original native pool handles. A released pooled object can never revive it. */
export interface EntityAllocationLease {
  isCurrent(): boolean
}
/** Callback-free selected allocation identity only, never Source/roster approval. */
export interface EntityPlanningAllocationStamp {
  readonly profile: 'entity-planning-allocation-stamp-v1'
  readonly version: 1
}
/** Complete private allocation-token lifetime witness only. Fresh public DATA,
 * registry/pose and weak actor presence proofs remain the caller's obligation. */
export interface EntityPlanningAllocationCohort {
  readonly profile: 'entity-planning-allocation-cohort-v1'
  readonly version: 1
}
export interface PlanningAllocationCohort {
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly members: WeakMap<Entity, { readonly token: object; readonly id: string }>
  readonly expectedCount: number
  count: number
  sealed: boolean
  revoked: boolean
  disposed: boolean
}
export interface EntityPlanningSpatialAcquisitionStamp {
  readonly profile: 'entity-planning-spatial-acquisition-stamp-v1'
  readonly version: 1
}
export interface PlanningSpatialAcquisitionStamp {
  readonly acquisition: WeakRef<InitialSpatialAcquisition>
  readonly recorder: WeakRef<InitialSpatialAcquisitionRecorder>
  readonly scope: WeakRef<{ phase: 'recording' | 'closed'; recorder: InitialSpatialAcquisitionRecorder }>
}
export interface EntityPlanningSourceDocumentStamp {
  readonly profile: 'entity-planning-source-document-stamp-v1'
  readonly version: 1
}
export interface PlanningSourceDocumentStamp {
  readonly actor: WeakRef<Entity>
  readonly record: object | null
  readonly allocation: object | null
  readonly identity: string | null
}
/** Private allocation lifetime only. This does not attest public ECS projection,
 * registry membership, Source lineage, or any execution permission. */
export interface EntitySpatialAllocationStamp {
  readonly profile: 'entity-spatial-allocation-stamp-v1'
  readonly version: 1
}
export interface SpatialAllocationStamp {
  readonly actor: WeakRef<Entity>
  readonly token: object
}
export interface PlanningAllocationStamp {
  readonly actor: WeakRef<Entity>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly token: object
  readonly id: string
}
export interface PlanningAllocationLease {
  readonly actor: WeakRef<Entity>
  readonly token: object
  readonly id: string
  readonly owner: WeakRef<Manager>
  readonly target: WeakRef<Entity>
  readonly isCurrent: EntityAllocationLease['isCurrent']
  readonly nativeRefs: boolean
}
/** Opt-in observation interval only. The public token grants no placement,
 * entity creation or write access to a Sector's private acquisition log. */
export interface InitialSpatialAcquisition {
  readonly profile: 'headless-initial-spatial-acquisition-v1'
  readonly version: 1
}
export interface InitialSpatialAcquisitionRecorder {
  readonly acquisition: InitialSpatialAcquisition
  capture(entity: Entity): EntityAllocationLease
}
/** Terminal cleanup authority for one never-published presentation batch.
 * This does not authorize rollback or disposal of any other live entity. */
export interface StagedEntityRetirement {
  readonly entities: readonly Entity[]
  preflight(): void
  retire(): void
}
export interface StagedEntityRegistration {
  readonly entities: readonly Entity[]
  /** Exact registry installed by apply(), for other participants' preflight. */
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly retirement?: StagedEntityRetirement
  apply(): void
  rollback(): void
  /** Check the complete current registration before a surrounding commit. */
  preflight(): void
  /** Irreversible notification, called only after the surrounding commit. */
  publish(): void
}
export interface StagedEntityRecord {
  readonly kind:
    | 'authority'
    | 'npc-presentation'
    | 'item-presentation'
    | 'container-presentation'
    | 'blood-presentation'
  readonly id: string
  readonly entity: Entity
  readonly prototypeId: string
  readonly prototype: Prototype | undefined
  readonly triggerUpdate: PropertyDescriptor | undefined
  readonly containerDocument?: string
  readonly bloodDocument?: string
  readonly bloodArt?: import('../NativeBloodPresentation').NativeBloodArt
  allocation: StagedEntityAllocation
  state: 'staged' | 'applied' | 'published' | 'disposed'
  constructing: boolean
  readonly ownedComponents: { name: string; component: Component }[]
  registration?: object
}
export interface ComponentAcquisition {
  readonly token: ComponentConstructor
  readonly name: string
  readonly component: Component
  readonly acquired: Component
  readonly pool: ObjectPool<Component>
}
export interface FixedPrototypeAllocation {
  readonly key: string
  readonly components: readonly ComponentAcquisition[]
  retired: boolean
}
export interface FixedEntityAllocation {
  readonly id: string
  readonly token: object
  readonly pool: ObjectPool<Entity, [Manager]>
  readonly components: readonly ComponentAcquisition[]
  retired: boolean
}
export interface RegistrationWrite {
  owner: object
  key: PropertyKey
  before: PropertyDescriptor
  after: PropertyDescriptor
}
export interface RegistrationLifetime {
  readonly before: WeakRef<ReadonlyMap<string, Entity>>
  readonly after: WeakRef<ReadonlyMap<string, Entity>>
  phase:
    | 'prepared'
    | 'applying'
    | 'applied'
    | 'rolling-back'
    | 'publishing'
    | 'retiring'
    | 'finished'
    | 'published'
    | 'retired'
    | 'failed'
}
export type ManagerNativeRegistrationPhase = 'prepared' | 'applied' | 'published' | 'finished'
export interface ManagerNativeRegistration {
  readonly phase: ManagerNativeRegistrationPhase
  readonly completion: 'open' | 'rolled-back' | 'abandoned'
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly stagedCount: number
}
export interface NativeRegistrationHistory {
  phase: RegistrationLifetime['phase']
  applied: boolean
}
export interface NativeRegistrationMember {
  readonly id: string
  readonly token: object
  readonly record?: WeakRef<StagedEntityRecord>
  readonly allocation?: WeakRef<StagedEntityAllocation>
}
export interface NativeRegistrationBinding {
  readonly before: WeakRef<ReadonlyMap<string, Entity>>
  readonly after: WeakRef<ReadonlyMap<string, Entity>>
  readonly lifetime: RegistrationLifetime
  readonly history: NativeRegistrationHistory
  readonly members: WeakMap<Entity, NativeRegistrationMember>
  readonly stagedCount: number
}
export const RegistrationWeakMap = WeakMap,
  RegistrationWeakRef = WeakRef,
  registrationApply = Reflect.apply,
  registrationWeakGet = WeakMap.prototype.get,
  registrationWeakSet = WeakMap.prototype.set,
  registrationDeref = WeakRef.prototype.deref,
  registrationMapGet = Map.prototype.get,
  registrationMapForEach = Map.prototype.forEach,
  registrationMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  registrationDescriptor = Object.getOwnPropertyDescriptor,
  registrationOwn = Object.hasOwn,
  registrationFreeze = Object.freeze,
  registrationOwnedProperty = readOwnedRegistryProperty,
  registrationRegistrySize = registryMapSize,
  nativeRegistrationHistories = new RegistrationWeakMap<RegistrationLifetime, NativeRegistrationHistory>(),
  nativeRegistrationGuards = new RegistrationWeakMap<Function, unknown>()
export function registrationData(value: object, key: PropertyKey): unknown {
  const d = registrationDescriptor(value, key)
  if (d && registrationOwn(d, 'value')) return d.value
  const owned = registrationOwnedProperty(value, key)
  if (owned) return owned
  throw new Error('Native registration requires own DATA identity')
}
export function managerRegistryValue(manager: Manager): ReadonlyMap<string, Entity> | undefined {
  const owned = readOwnedRegistryProperty(manager, 'entities')
  if (owned) return owned as ReadonlyMap<string, Entity>
  const descriptor = planningGetDescriptor(manager, 'entities')
  return descriptor && planningHasOwn(descriptor, 'value') ? descriptor.value : undefined
}
export function managerRegistryIs(manager: Manager, registry: ReadonlyMap<string, Entity>): boolean {
  return managerRegistryValue(manager) === registry
}
export function setRegistrationPhase(lifetime: RegistrationLifetime, phase: RegistrationLifetime['phase']): void {
  if (lifetime.phase !== 'failed') {
    lifetime.phase = phase
    const history = registrationApply(registrationWeakGet, nativeRegistrationHistories, [lifetime]) as
      | NativeRegistrationHistory
      | undefined
    if (history) {
      history.phase = phase
      if (phase === 'applied') history.applied = true
    }
  }
}
export const sameDescriptor = (left: PropertyDescriptor | undefined, right: PropertyDescriptor | undefined): boolean =>
  !!left &&
  !!right &&
  left.value === right.value &&
  left.get === right.get &&
  left.set === right.set &&
  left.writable === right.writable &&
  left.configurable === right.configurable &&
  left.enumerable === right.enumerable
export function mapGuard<K, V>(map: ReadonlyMap<K, V>): () => boolean {
  const owned = captureOwnedRegistryGeneration(map)
  if (owned) {
    const guard = () => {
      try {
        assertOwnedRegistryGeneration(owned, map)
        return true
      } catch {
        return false
      }
    }
    registrationApply(registrationWeakSet, nativeRegistrationGuards, [
      guard,
      { kind: 'owned-registry', map, token: owned },
    ])
    return guard
  }
  const entries = [...map]
  const guard = () => {
    if (map.size !== entries.length) return false
    let index = 0
    for (const [key, value] of map) {
      const expected = entries[index++]
      if (!expected || key !== expected[0] || value !== expected[1]) return false
    }
    return index === entries.length
  }
  registrationApply(registrationWeakSet, nativeRegistrationGuards, [guard, { kind: 'map', map, entries }])
  return guard
}
export function arrayGuard(array: readonly unknown[]): () => boolean {
  const keys = Reflect.ownKeys(array),
    descriptors = keys.map(key => Object.getOwnPropertyDescriptor(array, key))
  const guard = () => {
    const current = Reflect.ownKeys(array)
    return (
      current.length === keys.length &&
      current.every(
        (key, index) =>
          key === keys[index] && sameDescriptor(Object.getOwnPropertyDescriptor(array, key), descriptors[index]),
      )
    )
  }
  registrationApply(registrationWeakSet, nativeRegistrationGuards, [guard, { kind: 'array', array, keys, descriptors }])
  return guard
}

// Fixed-allocation admission and retirement never call a public Map method or
// a caller-replaceable pool method while checking their private provenance.
export const planningNativeApply = Reflect.apply,
  planningGetDescriptor = Object.getOwnPropertyDescriptor,
  planningHasOwn = Object.hasOwn,
  planningAllocationFreeze = Object.freeze,
  planningAllocationWeakRef = WeakRef,
  planningAllocationIsFrozen = Object.isFrozen,
  planningAllocationPrototype = Object.getPrototypeOf
export const planningWeakDeref = WeakRef.prototype.deref,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete
export const planningWeakRefPrototype = WeakRef.prototype
export const spatialApply = Reflect.apply,
  spatialFreeze = Object.freeze,
  SpatialWeakRef = WeakRef,
  spatialDeref = WeakRef.prototype.deref,
  spatialWeakGet = WeakMap.prototype.get,
  spatialWeakSet = WeakMap.prototype.set,
  spatialWeakDelete = WeakMap.prototype.delete
export const PlanningAllocationWeakMap = WeakMap,
  planningCohortSetPrototypeOf = Object.setPrototypeOf,
  planningCohortMapForEach = Map.prototype.forEach,
  MAX_PLANNING_ALLOCATION_COHORTS = 4096
export function planningCohortList(): WeakRef<PlanningAllocationCohort>[] {
  return planningCohortSetPrototypeOf([], null)
}
export const metadataSpatialWeakSet = WeakSet,
  metadataSpatialHas = WeakSet.prototype.has,
  metadataSpatialAdd = WeakSet.prototype.add,
  metadataSpatialWeakMapPrototype = WeakMap.prototype,
  metadataSpatialPrototype = Object.getPrototypeOf
export const allocationMapGet = Map.prototype.get
export const allocationMapDelete = Map.prototype.delete
export const allocationMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
export const discardPoolAllocation = ObjectPool.prototype.discard

