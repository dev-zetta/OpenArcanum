import type GameEngine from '../GameEngine'
import type EventEmitter from '../misc/EventEmitter'
import type System from './System'
import type AssetLoader from '../assets/AssetLoader'
import Entity, { readEntityNativeComponentName, type ComponentConstructor, type ComponentPrototype } from './Entity'
import Component from './components/Component'
import Components from './components'
import UID from './UID'
import Prototype from './Prototype'
import Utils from '../misc/Utils'
import EntityUtils from './Utils'
import Systems from './systems'
import ObjectPool from './ObjectPool'
import Messenger from './Messenger'
import { entityDocument, isRecord } from './EntityData'
import { captureEntitySourceDocumentIdentity } from './EntitySourceDocument'
import { readNativeItemTemplateDocument } from './NativeItemPresentation'
import {
  nativeBloodDocumentText,
  nativeBloodEntityTemplateDocument,
  readNativeBloodTemplateDocument,
} from './NativeBloodPresentation'
import {
  nativeContainerDocumentText,
  nativeContainerEntityTemplateDocument,
  readNativeContainerTemplateDocument,
} from './NativeContainerPresentation'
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
} from './OwnedRegistryGeneration'

type ComponentToken = ComponentConstructor | string
interface EntityGroup {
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
interface PlanningAllocationCohort {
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
interface PlanningSpatialAcquisitionStamp {
  readonly acquisition: WeakRef<InitialSpatialAcquisition>
  readonly recorder: WeakRef<InitialSpatialAcquisitionRecorder>
  readonly scope: WeakRef<{ phase: 'recording' | 'closed'; recorder: InitialSpatialAcquisitionRecorder }>
}
export interface EntityPlanningSourceDocumentStamp {
  readonly profile: 'entity-planning-source-document-stamp-v1'
  readonly version: 1
}
interface PlanningSourceDocumentStamp {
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
interface SpatialAllocationStamp {
  readonly actor: WeakRef<Entity>
  readonly token: object
}
interface PlanningAllocationStamp {
  readonly actor: WeakRef<Entity>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly token: object
  readonly id: string
}
interface PlanningAllocationLease {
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
interface StagedEntityRecord {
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
  readonly bloodArt?: import('./NativeBloodPresentation').NativeBloodArt
  allocation: StagedEntityAllocation
  state: 'staged' | 'applied' | 'published' | 'disposed'
  constructing: boolean
  readonly ownedComponents: { name: string; component: Component }[]
  registration?: object
}
interface ComponentAcquisition {
  readonly token: ComponentConstructor
  readonly name: string
  readonly component: Component
  readonly acquired: Component
  readonly pool: ObjectPool<Component>
}
interface FixedPrototypeAllocation {
  readonly key: string
  readonly components: readonly ComponentAcquisition[]
  retired: boolean
}
interface FixedEntityAllocation {
  readonly id: string
  readonly token: object
  readonly pool: ObjectPool<Entity, [Manager]>
  readonly components: readonly ComponentAcquisition[]
  retired: boolean
}
interface RegistrationWrite {
  owner: object
  key: PropertyKey
  before: PropertyDescriptor
  after: PropertyDescriptor
}
interface RegistrationLifetime {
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
interface NativeRegistrationHistory {
  phase: RegistrationLifetime['phase']
  applied: boolean
}
interface NativeRegistrationMember {
  readonly id: string
  readonly token: object
  readonly record?: WeakRef<StagedEntityRecord>
  readonly allocation?: WeakRef<StagedEntityAllocation>
}
interface NativeRegistrationBinding {
  readonly before: WeakRef<ReadonlyMap<string, Entity>>
  readonly after: WeakRef<ReadonlyMap<string, Entity>>
  readonly lifetime: RegistrationLifetime
  readonly history: NativeRegistrationHistory
  readonly members: WeakMap<Entity, NativeRegistrationMember>
  readonly stagedCount: number
}
const RegistrationWeakMap = WeakMap,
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
  nativeRegistrationHistories = new RegistrationWeakMap<RegistrationLifetime, NativeRegistrationHistory>()
function registrationData(value: object, key: PropertyKey): unknown {
  const d = registrationDescriptor(value, key)
  if (d && registrationOwn(d, 'value')) return d.value
  const owned = registrationOwnedProperty(value, key)
  if (owned) return owned
  throw new Error('Native registration requires own DATA identity')
}
function managerRegistryValue(manager: Manager): ReadonlyMap<string, Entity> | undefined {
  const owned = readOwnedRegistryProperty(manager, 'entities')
  if (owned) return owned as ReadonlyMap<string, Entity>
  const descriptor = planningGetDescriptor(manager, 'entities')
  return descriptor && planningHasOwn(descriptor, 'value') ? descriptor.value : undefined
}
function managerRegistryIs(manager: Manager, registry: ReadonlyMap<string, Entity>): boolean {
  return managerRegistryValue(manager) === registry
}
function setRegistrationPhase(lifetime: RegistrationLifetime, phase: RegistrationLifetime['phase']): void {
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
const sameDescriptor = (left: PropertyDescriptor | undefined, right: PropertyDescriptor | undefined): boolean =>
  !!left &&
  !!right &&
  left.value === right.value &&
  left.get === right.get &&
  left.set === right.set &&
  left.writable === right.writable &&
  left.configurable === right.configurable &&
  left.enumerable === right.enumerable
function mapGuard<K, V>(map: ReadonlyMap<K, V>): () => boolean {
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
function arrayGuard(array: readonly unknown[]): () => boolean {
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
const planningNativeApply = Reflect.apply,
  planningGetDescriptor = Object.getOwnPropertyDescriptor,
  planningHasOwn = Object.hasOwn,
  planningAllocationFreeze = Object.freeze,
  planningAllocationWeakRef = WeakRef,
  planningAllocationIsFrozen = Object.isFrozen,
  planningAllocationPrototype = Object.getPrototypeOf
const planningWeakDeref = WeakRef.prototype.deref,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete
const planningWeakRefPrototype = WeakRef.prototype
const spatialApply = Reflect.apply,
  spatialFreeze = Object.freeze,
  SpatialWeakRef = WeakRef,
  spatialDeref = WeakRef.prototype.deref,
  spatialWeakGet = WeakMap.prototype.get,
  spatialWeakSet = WeakMap.prototype.set,
  spatialWeakDelete = WeakMap.prototype.delete
const PlanningAllocationWeakMap = WeakMap,
  planningCohortSetPrototypeOf = Object.setPrototypeOf,
  planningCohortMapForEach = Map.prototype.forEach,
  MAX_PLANNING_ALLOCATION_COHORTS = 4096
function planningCohortList(): WeakRef<PlanningAllocationCohort>[] {
  return planningCohortSetPrototypeOf([], null)
}
const metadataSpatialWeakSet = WeakSet,
  metadataSpatialHas = WeakSet.prototype.has,
  metadataSpatialAdd = WeakSet.prototype.add,
  metadataSpatialWeakMapPrototype = WeakMap.prototype,
  metadataSpatialPrototype = Object.getPrototypeOf
const allocationMapGet = Map.prototype.get
const allocationMapDelete = Map.prototype.delete
const allocationMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
const discardPoolAllocation = ObjectPool.prototype.discard

export default class Manager {
  static ENTITY_CREATED = 'Manager#ENTITY_CREATED'
  static ENTITY_REMOVE = 'Manager#ENTITY_REMOVE'
  static COMPONENT_ADDED = 'Manager#COMPONENT_ADDED'
  static COMPONENT_REMOVE = 'Manager#COMPONENT_REMOVE'
  gameEngine: GameEngine
  updateCounter = 0
  lastUpdate = 0
  entities: ReadonlyMap<string, Entity> = new Map<string, Entity>()
  #ownedRegistry: OwnedRegistryPropertyWriter<string, Entity> | undefined
  #planningAllocationLeases = new PlanningAllocationWeakMap<EntityAllocationLease, PlanningAllocationLease>()
  prototypes = new Map<string, Prototype>()
  systems = new Map<string, System>()
  dirtyEntities = new Map<string, Entity>()
  messenger = new Messenger()
  componentPools = new Map<string, ObjectPool<Component>>()
  entityPool: ObjectPool<Entity, [Manager]>
  tags = new Map<string, Map<string, Entity>>()
  groups = new Map<string, EntityGroup>()
  dynamicEntities = new Map<string, Entity>()
  private readonly stagedEntities = new WeakMap<Entity, StagedEntityRecord>()
  private readonly stagedAllocations = new WeakMap<StagedEntityAllocation, StagedEntityRecord>()
  private readonly stagedIds = new Map<string, StagedEntityRecord>()
  private readonly presentationPools = new WeakMap<Component, ObjectPool<Component>>()
  #initialSpatialAcquisition: InitialSpatialAcquisition | null = null
  #initialSpatialAcquisitionStarted = false
  readonly #initialSpatialMetadataRecords = new metadataSpatialWeakSet<object>()
  readonly #initialSpatialAcquisitions = new WeakMap<
    object,
    { phase: 'recording' | 'closed'; recorder: InitialSpatialAcquisitionRecorder }
  >()
  readonly #allocationTokens = new PlanningAllocationWeakMap<Entity, object>()
  readonly #planningAllocationCohorts = new PlanningAllocationWeakMap<
    EntityPlanningAllocationCohort,
    PlanningAllocationCohort
  >()
  #planningCohortObservers = planningCohortList()
  #planningCohortNotificationFailed = false
  readonly #planningSpatialAcquisitions = new WeakMap<object, PlanningSpatialAcquisitionStamp>()
  readonly #planningSourceDocuments = new WeakMap<object, PlanningSourceDocumentStamp>()
  readonly #planningAllocationStamps = new WeakMap<object, PlanningAllocationStamp>()
  readonly #spatialAllocationStamps = new WeakMap<object, SpatialAllocationStamp>()
  readonly #entityAcquisitions = new WeakMap<Entity, ObjectPool<Entity, [Manager]>>()
  readonly #componentAcquisitions = new WeakMap<Entity, Map<ComponentConstructor, ComponentAcquisition>>()
  readonly #fixedAllocations = new WeakMap<Entity, FixedEntityAllocation>()
  readonly #fixedPrototypeAllocations = new WeakMap<Prototype, FixedPrototypeAllocation>()
  readonly #fixedComponents = new WeakSet<Component>()
  readonly #registrations = new WeakSet<StagedEntityRegistration>()
  readonly #registrationLifetimes = new WeakMap<StagedEntityRegistration, RegistrationLifetime>()
  readonly #nativeRegistrations = new RegistrationWeakMap<StagedEntityRegistration, NativeRegistrationBinding>()
  readonly #nativeRegistrationPreflights = new RegistrationWeakMap<
    StagedEntityRegistration,
    { admit: () => void; preflight: () => void }
  >()
  readonly #nativeStagedEntities = this.stagedEntities
  readonly #nativeStagedAllocations = this.stagedAllocations
  readonly #nativeStagedIds = this.stagedIds
  readonly #sourceDocuments = new WeakMap<
    Entity,
    { readonly identity: string | null; readonly allocation: object | null }
  >()

  constructor(gameEngine: GameEngine) {
    this.gameEngine = gameEngine
    this.entityPool = new ObjectPool<Entity, [Manager]>(Entity, this)
    for (const [name, Constructor] of Object.entries(Systems)) {
      if (gameEngine.options.headless === true) continue
      if (gameEngine.options.standaloneMode === true && name !== 'Render') continue
      lll(`Adding entity system: ${name}`)
      this.addSystem(new Constructor(gameEngine, this))
    }
  }
  get events(): EventEmitter {
    return this.gameEngine.events
  }
  /** Seal authority membership after initial loading, before any world readers
   * capture it. A native Map is never exposed in this mode. Components remain
   * mutable under their own authoritative owners. */
  enableAuthorityRegistry(): void {
    if (this.#ownedRegistry) return
    this.assertStagingHost()
    this.#ownedRegistry = installOwnedRegistryProperty(this, 'entities', createOwnedRegistryGeneration(this.entities))
  }
  get registryRevision(): number {
    return this.#ownedRegistry?.revision ?? 0
  }
  #changeRegistry(action: (registry: Map<string, Entity>) => void): void {
    if (!this.#ownedRegistry) {
      action(this.entities as Map<string, Entity>)
      return
    }
    const next = new Map(this.entities)
    action(next)
    this.#ownedRegistry.install(createOwnedRegistryGeneration(next))
  }
  /** Terminal world teardown uses the same owned write boundary. */
  clearEntities(): void {
    this.#changeRegistry(registry => registry.clear())
  }
  get assetLoader(): AssetLoader {
    return this.gameEngine.assetLoader
  }
  getEntityById(id: string): Entity | undefined {
    return this.entities.get(id)
  }
  getDynamicEntities(): Map<string, Entity> {
    return this.dynamicEntities
  }
  getDynamicEntity(id: string): Entity | undefined {
    return this.dynamicEntities.get(id)
  }
  /** Checks current registration for an immediate read without retaining a lease. */
  assertEntityAllocation(entity: Entity): void {
    const capture = this.captureEntityAllocation
    if (capture !== nativeEntityAllocationCapture) {
      planningNativeApply(capture, this, [entity])
      return
    }
    this.#assertAllocationRegistration(
      entity,
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]),
      entity.id,
    )
  }
  #assertAllocationRegistration(entity: Entity, token: unknown, id: string): asserts token is object {
    if (!token || entity.manager !== this || this.entities.get(id) !== entity)
      throw new Error('Entity allocation is not registered by this manager')
  }
  /** Captures only an already registered allocation. Weak references keep a
   * retained lease from retaining an otherwise disposed world or pooled graph. */
  captureEntityAllocation(entity: Entity): EntityAllocationLease {
    return this.#captureEntityAllocation(entity)
  }
  #captureEntityAllocation(entity: Entity): EntityAllocationLease {
    const token = planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]),
      id = entity.id
    this.#assertAllocationRegistration(entity, token, id)
    const OwnerRef = WeakRef,
      owner = new OwnerRef(this),
      TargetRef = WeakRef,
      target = new TargetRef(entity)
    const lease = planningAllocationFreeze({
      isCurrent(): boolean {
        const manager = owner.deref(),
          current = target.deref()
        return (
          !!manager &&
          !!current &&
          planningNativeApply(planningWeakGet, manager.#allocationTokens, [current]) === token &&
          current.manager === manager &&
          current.id === id &&
          manager.entities.get(id) === current
        )
      },
    })
    planningNativeApply(planningWeakSet, this.#planningAllocationLeases, [
      lease,
      {
        actor: new planningAllocationWeakRef(entity),
        token,
        id,
        owner,
        target,
        isCurrent: planningGetDescriptor(lease, 'isCurrent')!.value,
        nativeRefs: OwnerRef === planningAllocationWeakRef && TargetRef === planningAllocationWeakRef,
      },
    ])
    return lease
  }
  /** Fresh consumed-path admission only. The actual original isCurrent must
   * still execute inside its caller's current boundary; this boolean grants no
   * Source lineage, world lifetime, membership change or execution authority. */
  isEntityAllocationLeaseCallbackFree(entity: Entity, lease: EntityAllocationLease): boolean {
    return this.#readEntityAllocationLeaseCurrent(entity, lease) === true
  }
  /** Check the stock lease and its live allocation in a single read. A null
   * result leaves custom leases and callback-backed fields to isCurrent(). */
  readEntityAllocationLeaseCurrent(entity: Entity, lease: EntityAllocationLease): boolean | null {
    return this.#readEntityAllocationLeaseCurrent(entity, lease)
  }
  #readEntityAllocationLeaseCurrent(entity: Entity, lease: EntityAllocationLease): boolean | null {
    try {
      if (!allocationLeaseObject(this) || !allocationLeaseObject(entity) || !allocationLeaseObject(lease)) return null
      const saved = planningNativeApply(planningWeakGet, this.#planningAllocationLeases, [lease]) as
        | PlanningAllocationLease
        | undefined
      if (!saved || typeof saved.id !== 'string' || planningNativeApply(planningWeakDeref, saved.actor, []) !== entity)
        return null
      // The mint owns the frozen lease and the original native referents.
      // Recheck method resolution: a custom deref could have escaped a ref
      // and installed an own method even if its prototype has been restored.
      if (
        saved.nativeRefs &&
        planningAllocationPrototype(saved.owner) === planningWeakRefPrototype &&
        planningAllocationPrototype(saved.target) === planningWeakRefPrototype &&
        !planningGetDescriptor(saved.owner, 'deref') &&
        !planningGetDescriptor(saved.target, 'deref')
      ) {
        const deref = planningGetDescriptor(planningWeakRefPrototype, 'deref')
        if (!deref || !planningHasOwn(deref, 'value') || deref.value !== planningWeakDeref) return null
      } else if (
        allocationLeaseData(saved.owner, 'deref')?.value !== planningWeakDeref ||
        allocationLeaseData(saved.target, 'deref')?.value !== planningWeakDeref ||
        planningNativeApply(planningWeakDeref, saved.owner, []) !== this ||
        planningNativeApply(planningWeakDeref, saved.target, []) !== entity
      )
        return null
      const owner = planningGetDescriptor(entity, 'manager'),
        id = planningGetDescriptor(entity, 'id')
      if (!owner || !planningHasOwn(owner, 'value') || !id || !planningHasOwn(id, 'value')) return null
      if (
        owner.value !== this ||
        id.value !== saved.id ||
        planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== saved.token
      )
        return false
      // An owned slot and its views have sealed dispatch. Reading the current
      // view still tests live membership across installs and rollbacks.
      if (this.#ownedRegistry) return this.entities.get(saved.id) === entity
      const registry = managerRegistryValue(this)
      if (
        !registry ||
        !allocationLeaseObject(registry) ||
        (!readOwnedRegistryGenerationMetadata(registry) &&
          allocationLeaseData(registry, 'get')?.value !== allocationMapGet)
      )
        return null
      // Native receiver brand checks invoke no public Map or WeakRef method.
      registryMapSize(registry)
      return registryMapGet(registry, saved.id) === entity
    } catch {
      return null
    }
  }
  /** Private allocation-token projection. No lease, Map override, Entity getter
   * or callback is invoked; full lineage/Source reviews remain the caller's. */
  capturePlanningSpatialAcquisition(
    acquisition: InitialSpatialAcquisition,
    recorder: InitialSpatialAcquisitionRecorder,
  ): EntityPlanningSpatialAcquisitionStamp {
    const scope = planningWeakGet.call(this.#initialSpatialAcquisitions, acquisition) as
      | { phase: 'recording' | 'closed'; recorder: InitialSpatialAcquisitionRecorder }
      | undefined
    if (!scope || scope.phase !== 'closed' || scope.recorder !== recorder)
      throw new Error('Planning initial spatial acquisition is foreign, open or disposed')
    const cap: EntityPlanningSpatialAcquisitionStamp = Object.freeze({
      profile: 'entity-planning-spatial-acquisition-stamp-v1',
      version: 1,
    })
    planningWeakSet.call(this.#planningSpatialAcquisitions, cap, {
      acquisition: new WeakRef(acquisition),
      recorder: new WeakRef(recorder),
      scope: new WeakRef(scope),
    })
    return cap
  }
  assertPlanningSpatialAcquisition(
    cap: EntityPlanningSpatialAcquisitionStamp,
    acquisition: InitialSpatialAcquisition,
    recorder: InitialSpatialAcquisitionRecorder,
  ): void {
    const saved =
        cap && typeof cap === 'object'
          ? (planningWeakGet.call(this.#planningSpatialAcquisitions, cap) as
              | PlanningSpatialAcquisitionStamp
              | undefined)
          : undefined,
      scope = planningWeakGet.call(this.#initialSpatialAcquisitions, acquisition) as
        | { phase: 'recording' | 'closed'; recorder: InitialSpatialAcquisitionRecorder }
        | undefined
    if (
      !saved ||
      !scope ||
      planningWeakDeref.call(saved.acquisition) !== acquisition ||
      planningWeakDeref.call(saved.recorder) !== recorder ||
      planningWeakDeref.call(saved.scope) !== scope ||
      scope.phase !== 'closed' ||
      scope.recorder !== recorder
    )
      throw new Error('Planning initial spatial acquisition expired or changed')
  }
  disposePlanningSpatialAcquisition(cap: EntityPlanningSpatialAcquisitionStamp): void {
    planningWeakDelete.call(this.#planningSpatialAcquisitions, cap)
  }
  capturePlanningSourceDocument(actor: Entity): EntityPlanningSourceDocumentStamp {
    if (!actor || typeof actor !== 'object') throw new Error('Planning source document requires an object')
    const record = planningWeakGet.call(this.#sourceDocuments, actor) as
        | { readonly identity: string | null; readonly allocation: object | null }
        | undefined,
      cap: EntityPlanningSourceDocumentStamp = Object.freeze({
        profile: 'entity-planning-source-document-stamp-v1',
        version: 1,
      })
    planningWeakSet.call(this.#planningSourceDocuments, cap, {
      actor: new WeakRef(actor),
      record: record ?? null,
      allocation: record?.allocation ?? null,
      identity: record?.identity ?? null,
    })
    return cap
  }
  assertPlanningSourceDocument(stamp: EntityPlanningSourceDocumentStamp, actor: Entity): void {
    const before =
      stamp && typeof stamp === 'object'
        ? (planningNativeApply(planningWeakGet, this.#planningSourceDocuments, [stamp]) as
            | PlanningSourceDocumentStamp
            | undefined)
        : undefined
    if (
      !before ||
      planningNativeApply(planningWeakDeref, before.actor, []) !== actor ||
      (planningNativeApply(planningWeakGet, this.#sourceDocuments, [actor]) ?? null) !== before.record ||
      (before.allocation !== null &&
        planningNativeApply(planningWeakGet, this.#allocationTokens, [actor]) !== before.allocation)
    )
      throw new Error('Planning source document identity or private lifetime changed')
  }
  readPlanningSourceDocument(stamp: EntityPlanningSourceDocumentStamp, actor: Entity): string | null {
    planningDocumentAssert.call(this, stamp, actor)
    return (planningWeakGet.call(this.#planningSourceDocuments, stamp) as PlanningSourceDocumentStamp).identity
  }
  disposePlanningSourceDocument(stamp: EntityPlanningSourceDocumentStamp): void {
    planningWeakDelete.call(this.#planningSourceDocuments, stamp)
  }
  captureSpatialAllocation(actor: Entity): EntitySpatialAllocationStamp {
    const token = spatialApply(spatialWeakGet, this.#allocationTokens, [actor]) as object | undefined
    if (!token) throw new Error('Spatial allocation requires a genuine private lifetime')
    const cap: EntitySpatialAllocationStamp = spatialFreeze({
      profile: 'entity-spatial-allocation-stamp-v1',
      version: 1,
    })
    spatialApply(spatialWeakSet, this.#spatialAllocationStamps, [cap, { actor: new SpatialWeakRef(actor), token }])
    return cap
  }
  assertSpatialAllocation(stamp: EntitySpatialAllocationStamp, actor: Entity): void {
    const saved =
      stamp && typeof stamp === 'object'
        ? (spatialApply(spatialWeakGet, this.#spatialAllocationStamps, [stamp]) as SpatialAllocationStamp | undefined)
        : undefined
    if (
      !saved ||
      spatialApply(spatialDeref, saved.actor, []) !== actor ||
      spatialApply(spatialWeakGet, this.#allocationTokens, [actor]) !== saved.token
    )
      throw new Error('Spatial allocation stamp is foreign, retired or replaced')
  }
  disposeSpatialAllocation(stamp: EntitySpatialAllocationStamp): void {
    spatialApply(spatialWeakDelete, this.#spatialAllocationStamps, [stamp])
  }
  capturePlanningAllocation(entity: Entity, registry: ReadonlyMap<string, Entity>): EntityPlanningAllocationStamp {
    const token = planningNativeApply(planningWeakGet, this.#allocationTokens, [entity])
    if (!token) throw new Error('Planning allocation requires a genuine private lifetime')
    const id = planningGetDescriptor(entity, 'id'),
      owner = planningGetDescriptor(entity, 'manager')
    if (
      !token ||
      !id ||
      !planningHasOwn(id, 'value') ||
      typeof id.value !== 'string' ||
      !owner ||
      !planningHasOwn(owner, 'value') ||
      owner.value !== this ||
      !managerRegistryIs(this, registry) ||
      registryMapGet(registry, id.value) !== entity
    )
      throw new Error('Planning allocation requires the exact registered private lifetime')
    const cap: EntityPlanningAllocationStamp = planningAllocationFreeze({
      profile: 'entity-planning-allocation-stamp-v1',
      version: 1,
    })
    planningNativeApply(planningWeakSet, this.#planningAllocationStamps, [
      cap,
      {
        actor: new planningAllocationWeakRef(entity),
        registry: new planningAllocationWeakRef(registry),
        token,
        id: id.value,
      },
    ])
    return cap
  }
  /** A current stamp may only renew the ORIGINAL retained genuine lease.
   * Equal pooled object/id/pose cannot substitute a replacement allocation. */
  capturePlanningAllocationFromLease(
    entity: Entity,
    registry: ReadonlyMap<string, Entity>,
    lease: EntityAllocationLease,
  ): EntityPlanningAllocationStamp {
    const saved =
      lease && typeof lease === 'object'
        ? (planningNativeApply(planningWeakGet, this.#planningAllocationLeases, [lease]) as
            | { actor: WeakRef<Entity>; token: object; id: string }
            | undefined)
        : undefined
    if (
      !saved ||
      !planningAllocationIsFrozen(lease) ||
      planningNativeApply(planningWeakDeref, saved.actor, []) !== entity ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== saved.token
    )
      throw new Error('Planning original allocation lease is foreign, expired or replaced')
    const id = planningGetDescriptor(entity, 'id')
    if (!id || !planningHasOwn(id, 'value') || id.value !== saved.id)
      throw new Error('Planning original allocation lease requires exact id DATA')
    return planningNativeApply(capturePlanningAllocation, this, [entity, registry])
  }
  assertPlanningAllocation(
    stamp: EntityPlanningAllocationStamp,
    entity: Entity,
    registry: ReadonlyMap<string, Entity>,
  ): void {
    const before =
      stamp && typeof stamp === 'object'
        ? planningNativeApply(planningWeakGet, this.#planningAllocationStamps, [stamp])
        : undefined
    if (
      !before ||
      planningNativeApply(planningWeakDeref, before.actor, []) !== entity ||
      planningNativeApply(planningWeakDeref, before.registry, []) !== registry ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== before.token
    )
      throw new Error('Planning allocation stamp is foreign, expired or replaced')
    const id = planningGetDescriptor(entity, 'id'),
      owner = planningGetDescriptor(entity, 'manager')
    if (
      !id ||
      !planningHasOwn(id, 'value') ||
      id.value !== before.id ||
      !owner ||
      !planningHasOwn(owner, 'value') ||
      owner.value !== this ||
      !managerRegistryIs(this, registry) ||
      registryMapGet(registry, before.id) !== entity
    )
      throw new Error('Planning allocation membership changed')
  }
  /** Private lifetime only. The SAME defining-owner passive DATA proof must
   * independently attest id/owner/registry membership; this grants none. */
  assertPlanningAllocationLifetime(
    stamp: EntityPlanningAllocationStamp,
    entity: Entity,
    registry: ReadonlyMap<string, Entity>,
  ): void {
    const before =
      stamp && typeof stamp === 'object'
        ? planningNativeApply(planningWeakGet, this.#planningAllocationStamps, [stamp])
        : undefined
    if (
      !before ||
      planningNativeApply(planningWeakDeref, before.actor, []) !== entity ||
      planningNativeApply(planningWeakDeref, before.registry, []) !== registry ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== before.token
    )
      throw new Error('Planning allocation lifetime is foreign, expired or replaced')
  }
  disposePlanningAllocation(stamp: EntityPlanningAllocationStamp): void {
    planningNativeApply(planningWeakDelete, this.#planningAllocationStamps, [stamp])
  }
  /** Every private-token write passes here before any lifecycle observer runs.
   * Revocation is permanent even if a pooled object/id later reappears. */
  #changeAllocationToken(actor: Entity, next: object | undefined): void {
    const before = planningNativeApply(planningWeakGet, this.#allocationTokens, [actor]) as object | undefined
    if (next === undefined) planningNativeApply(planningWeakDelete, this.#allocationTokens, [actor])
    else planningNativeApply(planningWeakSet, this.#allocationTokens, [actor, next])
    const after = planningNativeApply(planningWeakGet, this.#allocationTokens, [actor]) as object | undefined
    if (before === after) return
    try {
      const observers = this.#planningCohortObservers
      for (let index = 0; index < observers.length; index++) {
        const cohort = planningNativeApply(planningWeakDeref, observers[index]!, []) as
          | PlanningAllocationCohort
          | undefined
        if (
          cohort &&
          !cohort.disposed &&
          !cohort.revoked &&
          planningNativeApply(planningWeakGet, cohort.members, [actor]) !== undefined
        )
          cohort.revoked = true
      }
    } catch {
      // No subsequent witness may succeed after an incomplete notification.
      // Keep canonical retirement/cleanup running; fixed retirement is terminal.
      this.#planningCohortNotificationFailed = true
    }
  }
  #planningCohort(cap: EntityPlanningAllocationCohort): PlanningAllocationCohort {
    const cohort =
      cap && typeof cap === 'object'
        ? (planningNativeApply(planningWeakGet, this.#planningAllocationCohorts, [cap]) as
            | PlanningAllocationCohort
            | undefined)
        : undefined
    if (!cohort || cohort.disposed || cohort.revoked || this.#planningCohortNotificationFailed)
      throw new Error('Planning allocation cohort is foreign, disposed or permanently revoked')
    return cohort
  }
  beginPlanningAllocationCohort(registry: ReadonlyMap<string, Entity>): EntityPlanningAllocationCohort {
    if (this.#planningCohortNotificationFailed) throw new Error('Planning allocation cohort notifications failed')
    if (!managerRegistryIs(this, registry))
      throw new Error('Planning allocation cohort requires the exact entity registry')
    const expectedCount = registryMapSize(registry) as number,
      observers = planningCohortList()
    for (let index = 0; index < this.#planningCohortObservers.length; index++) {
      const reference = this.#planningCohortObservers[index]!,
        cohort = planningNativeApply(planningWeakDeref, reference, []) as PlanningAllocationCohort | undefined
      if (cohort && !cohort.disposed && !cohort.revoked) observers[observers.length] = reference
    }
    this.#planningCohortObservers = observers
    if (observers.length >= MAX_PLANNING_ALLOCATION_COHORTS)
      throw new Error('Planning allocation cohort observer limit exceeded')
    const cap: EntityPlanningAllocationCohort = planningAllocationFreeze({
        profile: 'entity-planning-allocation-cohort-v1',
        version: 1,
      }),
      cohort: PlanningAllocationCohort = {
        registry: new planningAllocationWeakRef(registry),
        members: new PlanningAllocationWeakMap(),
        expectedCount,
        count: 0,
        sealed: false,
        revoked: false,
        disposed: false,
      }
    planningNativeApply(planningWeakSet, this.#planningAllocationCohorts, [cap, cohort])
    observers[observers.length] = new planningAllocationWeakRef(cohort)
    return cap
  }
  includePlanningAllocationCohort(
    cap: EntityPlanningAllocationCohort,
    actor: Entity,
    lease: EntityAllocationLease,
  ): void {
    const cohort = this.#planningCohort(cap)
    if (cohort.sealed) throw new Error('Planning allocation cohort is already sealed')
    const registry = planningNativeApply(planningWeakDeref, cohort.registry, []) as
        | ReadonlyMap<string, Entity>
        | undefined,
      saved =
        lease && typeof lease === 'object'
          ? (planningNativeApply(planningWeakGet, this.#planningAllocationLeases, [lease]) as
              | { actor: WeakRef<Entity>; token: object; id: string }
              | undefined)
          : undefined
    if (
      !registry ||
      !saved ||
      !planningAllocationIsFrozen(lease) ||
      planningNativeApply(planningWeakDeref, saved.actor, []) !== actor ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [actor]) !== saved.token
    )
      throw new Error('Planning original allocation lease is foreign, expired or replaced')
    const id = planningGetDescriptor(actor, 'id'),
      owner = planningGetDescriptor(actor, 'manager')
    if (
      !id ||
      !planningHasOwn(id, 'value') ||
      typeof id.value !== 'string' ||
      id.value !== saved.id ||
      !owner ||
      !planningHasOwn(owner, 'value') ||
      owner.value !== this ||
      !managerRegistryIs(this, registry) ||
      registryMapGet(registry, saved.id) !== actor
    )
      throw new Error('Planning allocation cohort membership changed')
    if (
      planningNativeApply(planningWeakGet, cohort.members, [actor]) !== undefined ||
      cohort.count >= cohort.expectedCount
    )
      throw new Error('Planning allocation cohort member is duplicate or exceeds the registry')
    planningNativeApply(planningWeakSet, cohort.members, [actor, { token: saved.token, id: saved.id }])
    cohort.count++
  }
  sealPlanningAllocationCohort(cap: EntityPlanningAllocationCohort): void {
    const cohort = this.#planningCohort(cap),
      registry = planningNativeApply(planningWeakDeref, cohort.registry, []) as ReadonlyMap<string, Entity> | undefined
    if (
      cohort.sealed ||
      !registry ||
      !managerRegistryIs(this, registry) ||
      cohort.count !== cohort.expectedCount ||
      registryMapSize(registry) !== cohort.expectedCount
    )
      throw new Error('Planning allocation cohort is incomplete or its registry changed')
    let count = 0
    registryMapForEach(registry, (actor: Entity, key: string) => {
      const saved = planningNativeApply(planningWeakGet, cohort.members, [actor]) as
        | { token: object; id: string }
        | undefined
      if (!saved) throw new Error('Planning allocation cohort contains a foreign registry member')
      const id = planningGetDescriptor(actor, 'id'),
        owner = planningGetDescriptor(actor, 'manager')
      if (
        typeof saved.id !== 'string' ||
        key !== saved.id ||
        !id ||
        !planningHasOwn(id, 'value') ||
        typeof id.value !== 'string' ||
        id.value !== saved.id ||
        !owner ||
        !planningHasOwn(owner, 'value') ||
        owner.value !== this ||
        planningNativeApply(planningWeakGet, this.#allocationTokens, [actor]) !== saved.token
      )
        throw new Error('Planning allocation cohort requires every exact original allocation')
      count++
    })
    if (count !== cohort.expectedCount) throw new Error('Planning allocation cohort registry count changed')
    cohort.sealed = true
  }
  /** O(1) PRIVATE lifetime witness only; this does not observe public membership
   * edits or actor GC. The caller must FIRST assert its same fresh DATA proof. */
  assertPlanningAllocationCohort(cap: EntityPlanningAllocationCohort, registry: ReadonlyMap<string, Entity>): void {
    const cohort = this.#planningCohort(cap),
      expected = planningNativeApply(planningWeakDeref, cohort.registry, []) as ReadonlyMap<string, Entity> | undefined
    if (!cohort.sealed || !expected || expected !== registry)
      throw new Error('Planning allocation cohort is open or its registry expired or changed')
  }
  disposePlanningAllocationCohort(cap: EntityPlanningAllocationCohort): void {
    const cohort =
      cap && typeof cap === 'object'
        ? (planningNativeApply(planningWeakGet, this.#planningAllocationCohorts, [cap]) as
            | PlanningAllocationCohort
            | undefined)
        : undefined
    if (!cohort) return
    cohort.disposed = true
    planningNativeApply(planningWeakDelete, this.#planningAllocationCohorts, [cap])
  }
  /** Begin before the first map instance. No public callback can append to
   * Sector's observation log; its genuine addEntity path is the sole writer. */
  beginInitialSpatialAcquisition(): InitialSpatialAcquisition {
    if (
      this.#initialSpatialAcquisitionStarted ||
      this.gameEngine.options.headless !== true ||
      this.systems.size !== 0 ||
      this.entities.size !== 0
    )
      throw new Error('Initial spatial acquisition requires a fresh headless Manager')
    this.#initialSpatialAcquisitionStarted = true
    const acquisition = Object.freeze({
        profile: 'headless-initial-spatial-acquisition-v1' as const,
        version: 1 as const,
      }),
      owner = new WeakRef(this)
    const recorder: InitialSpatialAcquisitionRecorder = Object.freeze({
      acquisition,
      capture(entity: Entity) {
        const manager = owner.deref(),
          scope = manager ? manager.#initialSpatialAcquisitions.get(acquisition) : undefined
        if (!manager || scope?.phase !== 'recording' || manager.#initialSpatialAcquisition !== acquisition)
          throw new Error('Initial spatial acquisition is not recording')
        return manager.#captureEntityAllocation(entity)
      },
    })
    const metadataRecord = { phase: 'recording' as const, recorder }
    planningNativeApply(metadataSpatialAdd, this.#initialSpatialMetadataRecords, [metadataRecord])
    this.#initialSpatialAcquisitions.set(acquisition, metadataRecord)
    this.#initialSpatialAcquisition = acquisition
    return acquisition
  }
  initialSpatialAcquisitionRecorder(): InitialSpatialAcquisitionRecorder | null {
    return this.#initialSpatialAcquisition
      ? (this.#initialSpatialAcquisitions.get(this.#initialSpatialAcquisition)?.recorder ?? null)
      : null
  }
  closeInitialSpatialAcquisition(acquisition: InitialSpatialAcquisition): void {
    const scope = this.#initialSpatialAcquisitions.get(acquisition)
    if (!scope || scope.phase !== 'recording' || this.#initialSpatialAcquisition !== acquisition)
      throw new Error('Initial spatial acquisition is foreign or closed')
    scope.phase = 'closed'
    this.#initialSpatialAcquisition = null
  }
  assertInitialSpatialAcquisition(
    acquisition: InitialSpatialAcquisition,
    recorder: InitialSpatialAcquisitionRecorder,
  ): void {
    const scope = this.#initialSpatialAcquisitions.get(acquisition)
    if (!scope || scope.phase !== 'closed' || scope.recorder !== recorder)
      throw new Error('Initial spatial acquisition is foreign, open or disposed')
  }
  /** Read-only successful-call topology. No acquisition or lifetime grant. */
  isInitialSpatialMetadataCallbackFree(assertion: unknown, acquisition: unknown): boolean {
    if (assertion !== metadataSpatialOriginalAssert) return false
    let record: unknown
    // Probe the native internal brand BEFORE inspecting the receiver. A
    // constructor-time Proxy/Fake WeakMap cannot run a descriptor trap here.
    try {
      record = planningNativeApply(planningWeakGet, this.#initialSpatialAcquisitions, [acquisition])
    } catch {
      return false
    }
    const own = planningGetDescriptor(this.#initialSpatialAcquisitions, 'get')
    if (own) {
      if (!planningHasOwn(own, 'value') || own.value !== planningWeakGet) return false
    } else {
      if (metadataSpatialPrototype(this.#initialSpatialAcquisitions) !== metadataSpatialWeakMapPrototype) return false
      const d = planningGetDescriptor(metadataSpatialWeakMapPrototype, 'get')
      if (!d || !planningHasOwn(d, 'value') || d.value !== planningWeakGet) return false
    }
    // Only Manager-created ordinary record identities reach DATA inspection.
    if (!record || !planningNativeApply(metadataSpatialHas, this.#initialSpatialMetadataRecords, [record])) return false
    const phase = planningGetDescriptor(record, 'phase'),
      recorder = planningGetDescriptor(record, 'recorder')
    return !!phase && planningHasOwn(phase, 'value') && !!recorder && planningHasOwn(recorder, 'value')
  }
  disposeInitialSpatialAcquisition(acquisition: InitialSpatialAcquisition): void {
    if (this.#initialSpatialAcquisition === acquisition) this.#initialSpatialAcquisition = null
    this.#initialSpatialAcquisitions.delete(acquisition)
  }
  /** Provenance preflight for a trusted fixed-structure sealer. This grants no
   * immutable-structure approval and changes no allocation or pool state. */
  assertFixedEntityAllocation(entity: Entity): void {
    this.#fixedEntityAllocation(entity)
  }
  /** Called only after a trusted helper has irreversibly sealed its structural
   * slots. Reserve permanent retirement instead of destructive component reset
   * or pooling. The weak lease attests lifetime only, never structural closure. */
  captureFixedEntityAllocation(entity: Entity): EntityAllocationLease {
    const candidate = this.#fixedEntityAllocation(entity)
    if (!this.#fixedAllocations.has(entity)) {
      this.#fixedAllocations.set(entity, candidate)
      for (const row of candidate.components) {
        this.#fixedComponents.add(row.component)
        this.#fixedComponents.add(row.acquired)
      }
    }
    const owner = new WeakRef(this),
      target = new WeakRef(entity),
      token = candidate.token,
      id = candidate.id
    return Object.freeze({
      isCurrent(): boolean {
        const manager = owner.deref(),
          current = target.deref()
        if (
          !manager ||
          !current ||
          manager.#fixedAllocations.get(current)?.retired !== false ||
          planningNativeApply(planningWeakGet, manager.#allocationTokens, [current]) !== token
        )
          return false
        try {
          const registry = managerRegistryValue(manager)
          return (
            Object.getOwnPropertyDescriptor(current, 'manager')?.value === manager &&
            Object.getOwnPropertyDescriptor(current, 'id')?.value === id &&
            registryMapGet(registry!, id) === current
          )
        } catch {
          return false
        }
      },
    })
  }
  /** Constant selected lifetime only. The separate genuine structure proof
   * owns immutable identity slots; this grants no structure or roster approval. */
  isFixedEntityAllocationCurrent(entity: Entity, retainedRegistry?: ReadonlyMap<string, Entity>): boolean {
    const fixed = this.#fixedAllocations.get(entity)
    if (
      !fixed ||
      fixed.retired ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== fixed.token
    )
      return false
    try {
      // One lookup can establish both live registration and membership in the
      // caller's exact sealed generation.
      if (retainedRegistry)
        return (
          !!this.#ownedRegistry &&
          this.entities === retainedRegistry &&
          registryMapGet(retainedRegistry, fixed.id) === entity
        )
      const registry = managerRegistryValue(this)
      return registryMapGet(registry!, fixed.id) === entity
    } catch {
      return false
    }
  }
  /** The installed owned generation cannot edit its membership. This reader
   * still checks the live allocation token and retirement on every call. */
  captureFixedEntityRegistryCheck(
    entity: Entity,
    registry: ReadonlyMap<string, Entity>,
  ): (() => Manager | null) | null {
    const fixed = this.#fixedEntityInRegistry(entity, registry)
    if (!fixed) return null
    const owner = new planningAllocationWeakRef(this),
      target = new planningAllocationWeakRef(entity),
      generation = new planningAllocationWeakRef(registry),
      token = fixed.token
    return function readInstalledFixedEntityRegistry() {
      const manager = planningNativeApply(planningWeakDeref, owner, []) as Manager | undefined,
        actor = planningNativeApply(planningWeakDeref, target, []) as Entity | undefined,
        currentRegistry = planningNativeApply(planningWeakDeref, generation, []) as
          | ReadonlyMap<string, Entity>
          | undefined
      return manager && actor && currentRegistry && manager.#isFixedRegistryTokenCurrent(actor, currentRegistry, token)
        ? manager
        : null
    }
  }
  /** The Universe row already owns these referents. This reader shares that
   * lifetime and checks the same current token without weak dereferences. */
  captureFixedRosterRegistryCheck(entity: Entity, registry: ReadonlyMap<string, Entity>): (() => boolean) | null {
    const fixed = this.#fixedEntityInRegistry(entity, registry)
    if (!fixed) return null
    const token = fixed.token
    return () => this.#isFixedRegistryTokenCurrent(entity, registry, token)
  }
  #fixedEntityInRegistry(entity: Entity, registry: ReadonlyMap<string, Entity>): FixedEntityAllocation | null {
    if (!this.#ownedRegistry || this.entities !== registry) return null
    const fixed = this.#fixedAllocations.get(entity)
    return fixed &&
      !fixed.retired &&
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) === fixed.token &&
      registryMapGet(registry, fixed.id) === entity
      ? fixed
      : null
  }
  #isFixedRegistryTokenCurrent(entity: Entity, registry: ReadonlyMap<string, Entity>, token: object): boolean {
    return (
      this.#fixedAllocations.get(entity)?.retired === false &&
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) === token &&
      this.entities === registry
    )
  }
  /** Fresh path inspection only; the original fixed-current method must still
   * run inside the caller's actual current Ref/World boundary. */
  isFixedEntityAllocationCurrentCallbackFree(method: unknown, entity: Entity): boolean {
    try {
      if (
        method !== nativeFixedEntityCurrent ||
        !fixedCurrentGlobals() ||
        !allocationLeaseObject(this) ||
        !allocationLeaseObject(entity) ||
        allocationLeaseData(this.#fixedAllocations, 'get')?.value !== planningWeakGet
      )
        return false
      const fixed = planningNativeApply(planningWeakGet, this.#fixedAllocations, [entity]),
        retired = fixedCurrentOwn(fixed, 'retired'),
        id = fixedCurrentOwn(fixed, 'id'),
        token = fixedCurrentOwn(fixed, 'token')
      if (
        retired?.value !== false ||
        typeof id?.value !== 'string' ||
        !token ||
        !allocationLeaseObject(token.value) ||
        planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== token.value
      )
        return false
      const registry = managerRegistryValue(this)
      if (!allocationLeaseObject(registry)) return false
      // The original consumes captured allocationMapGet, never registry.get.
      registryMapSize(registry)
      return registryMapGet(registry, id.value) === entity
    } catch {
      return false
    }
  }
  #fixedEntityAllocation(entity: Entity): FixedEntityAllocation {
    const engine = Object.getOwnPropertyDescriptor(this, 'gameEngine')?.value,
      options = engine && Object.getOwnPropertyDescriptor(engine, 'options')?.value,
      systems = Object.getOwnPropertyDescriptor(this, 'systems')?.value
    if (
      !options ||
      Object.getOwnPropertyDescriptor(options, 'headless')?.value !== true ||
      Reflect.apply(allocationMapSize, systems, []) !== 0
    )
      throw new Error('Fixed entity allocation requires a headless manager without legacy systems')
    const id = Object.getOwnPropertyDescriptor(entity, 'id')?.value,
      owner = Object.getOwnPropertyDescriptor(entity, 'manager')?.value,
      list = Object.getOwnPropertyDescriptor(entity, 'components')?.value,
      registry = managerRegistryValue(this),
      token = planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]),
      pool = this.#entityAcquisitions.get(entity),
      acquired = this.#componentAcquisitions.get(entity),
      fixed = this.#fixedAllocations.get(entity)
    if (
      !token ||
      !pool ||
      owner !== this ||
      typeof id !== 'string' ||
      !Array.isArray(list) ||
      this.stagedEntities.has(entity) ||
      registryMapGet(registry!, id) !== entity ||
      fixed?.retired
    ) {
      throw new Error('Fixed entity allocation requires a registered, nonstaged headless allocation')
    }
    const components: ComponentAcquisition[] = [],
      seen = new Set<ComponentConstructor>()
    for (let index = 0; index < list.length; index++) {
      const token = Object.getOwnPropertyDescriptor(list, String(index))?.value as ComponentConstructor,
        row = acquired && (Reflect.apply(allocationMapGet, acquired, [token]) as ComponentAcquisition | undefined)
      if (
        !row ||
        seen.has(token) ||
        row.token !== token ||
        Object.getOwnPropertyDescriptor(entity, row.name)?.value !== row.component ||
        Object.getOwnPropertyDescriptor(row.component, 'entity')?.value !== entity ||
        Object.getOwnPropertyDescriptor(row.acquired, 'entity')?.value !== entity
      ) {
        throw new Error('Fixed entity allocation lost its exact component acquisition provenance')
      }
      seen.add(token)
      components.push(row)
    }
    if (
      components.length !== (acquired?.size ?? 0) ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== token ||
      managerRegistryValue(this) !== registry ||
      registryMapGet(registry!, id) !== entity ||
      Object.getOwnPropertyDescriptor(entity, 'components')?.value !== list ||
      list.length !== components.length
    ) {
      throw new Error('Fixed entity allocation changed during provenance capture')
    }
    if (
      fixed &&
      (fixed.id !== id ||
        fixed.token !== token ||
        fixed.pool !== pool ||
        fixed.components.length !== components.length ||
        fixed.components.some((row, index) => row !== components[index]))
    ) {
      throw new Error('Fixed entity allocation provenance was superseded')
    }
    return fixed ?? { id, token, pool, components: Object.freeze(components), retired: false }
  }
  /** Canonical prototype provenance is separate from registered entity
   * lifetime: prototypes have no entity-pool allocation or entity lease. */
  assertFixedPrototypeAllocation(prototype: Prototype): void {
    this.#fixedPrototypeAllocation(prototype)
  }
  captureFixedPrototypeAllocation(prototype: Prototype): void {
    const candidate = this.#fixedPrototypeAllocation(prototype)
    if (this.#fixedPrototypeAllocations.has(prototype)) return
    this.#fixedPrototypeAllocations.set(prototype, candidate)
    for (const row of candidate.components) {
      this.#fixedComponents.add(row.component)
      this.#fixedComponents.add(row.acquired)
    }
  }
  /** Cheap private canonical lifetime only. Reinserting the same retired
   * prototype into a public Map cannot revive its fixed structural proof. */
  isFixedPrototypeAllocationCurrent(prototype: Prototype): boolean {
    const fixed = this.#fixedPrototypeAllocations.get(prototype)
    if (!fixed || fixed.retired) return false
    try {
      const registry = Object.getOwnPropertyDescriptor(this, 'prototypes')?.value
      return Reflect.apply(allocationMapGet, registry, [fixed.key]) === prototype
    } catch {
      return false
    }
  }
  /** No Source/structure grant and no stored successful lifetime verdict. */
  isFixedPrototypeAllocationCurrentCallbackFree(method: unknown, prototype: Prototype): boolean {
    try {
      if (
        method !== nativeFixedPrototypeCurrent ||
        !fixedCurrentGlobals() ||
        !allocationLeaseObject(this) ||
        !allocationLeaseObject(prototype) ||
        allocationLeaseData(this.#fixedPrototypeAllocations, 'get')?.value !== planningWeakGet
      )
        return false
      const fixed = planningNativeApply(planningWeakGet, this.#fixedPrototypeAllocations, [prototype]),
        retired = fixedCurrentOwn(fixed, 'retired'),
        key = fixedCurrentOwn(fixed, 'key')
      if (retired?.value !== false || typeof key?.value !== 'string') return false
      const registry = fixedCurrentOwn(this, 'prototypes')?.value
      if (!allocationLeaseObject(registry)) return false
      registryMapSize(registry as ReadonlyMap<string, Prototype>)
      return registryMapGet(registry as ReadonlyMap<string, Prototype>, key.value) === prototype
    } catch {
      return false
    }
  }
  #fixedPrototypeAllocation(prototype: Prototype): FixedPrototypeAllocation {
    const engine = Object.getOwnPropertyDescriptor(this, 'gameEngine')?.value,
      options = engine && Object.getOwnPropertyDescriptor(engine, 'options')?.value,
      systems = Object.getOwnPropertyDescriptor(this, 'systems')?.value,
      registry = Object.getOwnPropertyDescriptor(this, 'prototypes')?.value,
      base = Object.getOwnPropertyDescriptor(prototype, 'base')?.value,
      prototypeId = base && Object.getOwnPropertyDescriptor(base, 'prototype')?.value,
      source = this.#sourceDocuments.get(prototype),
      list = Object.getOwnPropertyDescriptor(prototype, 'components')?.value,
      acquired = this.#componentAcquisitions.get(prototype),
      fixed = this.#fixedPrototypeAllocations.get(prototype)
    if (
      !options ||
      Object.getOwnPropertyDescriptor(options, 'headless')?.value !== true ||
      Reflect.apply(allocationMapSize, systems, []) !== 0 ||
      !(prototype instanceof Prototype) ||
      Object.getOwnPropertyDescriptor(prototype, 'manager')?.value !== this ||
      !source ||
      source.allocation !== null ||
      !Number.isSafeInteger(prototypeId) ||
      !Array.isArray(list) ||
      fixed?.retired ||
      Reflect.apply(allocationMapGet, registry, [String(prototypeId)]) !== prototype
    ) {
      throw new Error('Fixed prototype allocation requires a genuine loaded headless canonical prototype')
    }
    const components: ComponentAcquisition[] = [],
      seen = new Set<ComponentConstructor>()
    for (let index = 0; index < list.length; index++) {
      const token = Object.getOwnPropertyDescriptor(list, String(index))?.value as ComponentConstructor,
        row = acquired && (Reflect.apply(allocationMapGet, acquired, [token]) as ComponentAcquisition | undefined)
      if (
        !row ||
        seen.has(token) ||
        row.token !== token ||
        Object.getOwnPropertyDescriptor(prototype, row.name)?.value !== row.component ||
        Object.getOwnPropertyDescriptor(row.component, 'entity')?.value !== prototype ||
        Object.getOwnPropertyDescriptor(row.acquired, 'entity')?.value !== prototype
      ) {
        throw new Error('Fixed prototype allocation lost its exact component acquisition provenance')
      }
      seen.add(token)
      components.push(row)
    }
    if (
      components.length !== (acquired?.size ?? 0) ||
      this.#sourceDocuments.get(prototype) !== source ||
      Object.getOwnPropertyDescriptor(this, 'prototypes')?.value !== registry ||
      Reflect.apply(allocationMapGet, registry, [String(prototypeId)]) !== prototype ||
      Object.getOwnPropertyDescriptor(prototype, 'components')?.value !== list ||
      list.length !== components.length ||
      (fixed &&
        (fixed.key !== String(prototypeId) ||
          fixed.components.length !== components.length ||
          fixed.components.some((row, index) => row !== components[index])))
    ) {
      throw new Error('Fixed prototype allocation changed during provenance capture')
    }
    return fixed ?? { key: String(prototypeId), components: Object.freeze(components), retired: false }
  }
  /** Exact input captured before component loading/default insertion. The
   * detached digest grants no lineage; a caller must separately prove that
   * this is the genuine initial or canonical prototype allocation. */
  sourceDocumentIdentity(entity: Entity): string | null {
    const source = this.#sourceDocuments.get(entity)
    if (!source || entity.manager !== this) throw new Error('Entity has no loader-time source document')
    if (entity instanceof Prototype) {
      if (source.allocation !== null || this.prototypes.get(String(entity.base?.prototype)) !== entity)
        throw new Error('Prototype source document was superseded')
    } else if (
      !source.allocation ||
      planningNativeApply(planningWeakGet, this.#allocationTokens, [entity]) !== source.allocation ||
      this.entities.get(entity.id) !== entity
    )
      throw new Error('Entity source allocation was superseded')
    return source.identity
  }
  /** Authenticate before reading fields or invoking callbacks, including for
   * genuine empty registrations that have no member allocation to witness. */
  assertStagedRegistration(registration: StagedEntityRegistration): void {
    if (!this.#registrations.has(registration)) throw new Error('Staged registration is not genuine to this manager')
    registration.preflight()
  }
  /** Selected-allocation lifetime only, never collection/content approval.
   * Full batch readers and commit/undo retain assertStagedRegistration. Weak
   * metadata keeps a retained receipt from owning a Manager or registry. */
  #mintNativeRegistration(
    registration: StagedEntityRegistration,
    lifetime: RegistrationLifetime,
    records: readonly StagedEntityRecord[],
  ): void {
    const before = registrationApply(registrationDeref, lifetime.before, []) as ReadonlyMap<string, Entity> | undefined,
      after = registrationApply(registrationDeref, lifetime.after, []) as ReadonlyMap<string, Entity> | undefined
    if (!before || !after || registrationData(this, 'entities') !== before)
      throw new Error('Native registration initial registry expired')
    const members = new RegistrationWeakMap<Entity, NativeRegistrationMember>(),
      history: NativeRegistrationHistory = { phase: 'prepared', applied: false }
    const size = registryMapSize(after) as number
    if (size > 200000 || records.length > 4096) throw new Error('Native registration allocation bound')
    registryMapForEach(before, (entity: Entity, id: string) => {
      const token = registrationApply(registrationWeakGet, this.#allocationTokens, [entity]) as object | undefined
      if (
        !token ||
        typeof id !== 'string' ||
        !id ||
        id.length > 1024 ||
        registrationData(entity, 'id') !== id ||
        registrationData(entity, 'manager') !== this ||
        registryMapGet(after, id) !== entity
      )
        throw new Error('Native registration before allocation changed')
      registrationApply(registrationWeakSet, members, [entity, { id, token }])
    })
    for (let index = 0; index < records.length; index++) {
      const record = records[index]!,
        entity = registrationData(record, 'entity') as Entity,
        id = registrationData(record, 'id') as string,
        allocation = registrationData(record, 'allocation') as StagedEntityAllocation,
        token = registrationApply(registrationWeakGet, this.#allocationTokens, [entity]) as object | undefined
      if (
        !token ||
        typeof id !== 'string' ||
        !id ||
        id.length > 1024 ||
        registrationData(entity, 'id') !== id ||
        registrationData(entity, 'manager') !== this ||
        registrationData(record, 'registration') !== registration ||
        registrationData(record, 'state') !== 'staged' ||
        registrationApply(registrationWeakGet, this.#nativeStagedEntities, [entity]) !== record ||
        registrationApply(registrationWeakGet, this.#nativeStagedAllocations, [allocation]) !== record ||
        registryMapGet(this.#nativeStagedIds, id) !== record ||
        registryMapGet(before, id) !== undefined ||
        registryMapGet(after, id) !== entity
      )
        throw new Error('Native staged registration identity changed')
      registrationApply(registrationWeakSet, members, [
        entity,
        { id, token, record: new RegistrationWeakRef(record), allocation: new RegistrationWeakRef(allocation) },
      ])
    }
    if (size !== (registryMapSize(before) as number) + records.length)
      throw new Error('Native registration candidate membership changed')
    registrationApply(registrationWeakSet, nativeRegistrationHistories, [lifetime, history])
    registrationApply(registrationWeakSet, this.#nativeRegistrations, [
      registration,
      {
        before: new RegistrationWeakRef(before),
        after: new RegistrationWeakRef(after),
        lifetime,
        history,
        members,
        stagedCount: records.length,
      },
    ])
  }
  readNativeRegistration(
    registration: StagedEntityRegistration,
    registry: ReadonlyMap<string, Entity>,
  ): ManagerNativeRegistration {
    const binding = registrationApply(registrationWeakGet, this.#nativeRegistrations, [registration]) as
      | NativeRegistrationBinding
      | undefined
    if (!binding) throw new Error('Unminted native registration')
    const before = registrationApply(registrationDeref, binding.before, []) as ReadonlyMap<string, Entity> | undefined,
      after = registrationApply(registrationDeref, binding.after, []) as ReadonlyMap<string, Entity> | undefined,
      phase = registrationData(binding.lifetime, 'phase'),
      nativePhase = binding.history.phase,
      current = registrationData(this, 'entities')
    if (
      !before ||
      !after ||
      after !== registry ||
      phase !== nativePhase ||
      !(phase === 'prepared' || phase === 'applied' || phase === 'published' || phase === 'finished') ||
      current !== (phase === 'applied' || phase === 'published' ? after : before)
    )
      throw new Error('Native registration phase or registry changed')
    registrationRegistrySize(before)
    registrationRegistrySize(after)
    return registrationFreeze({
      phase,
      completion: phase === 'finished' ? (binding.history.applied ? 'rolled-back' : 'abandoned') : 'open',
      beforeRegistry: before,
      entityRegistry: after,
      stagedCount: binding.stagedCount,
    })
  }
  assertNativeRegistrationEntity(
    registration: StagedEntityRegistration,
    registry: ReadonlyMap<string, Entity>,
    entity: Entity,
  ): void {
    const state = this.#readNativeRegistration(registration, registry),
      binding = registrationApply(registrationWeakGet, this.#nativeRegistrations, [
        registration,
      ]) as NativeRegistrationBinding,
      row = registrationApply(registrationWeakGet, binding.members, [entity]) as NativeRegistrationMember | undefined
    if (
      !row ||
      registrationData(entity, 'id') !== row.id ||
      registrationData(entity, 'manager') !== this ||
      registrationApply(registrationWeakGet, this.#allocationTokens, [entity]) !== row.token ||
      registryMapGet(registry, row.id) !== entity
    )
      throw new Error('Native registration entity membership changed')
    if (row.record) {
      const record = registrationApply(registrationDeref, row.record, []) as StagedEntityRecord | undefined,
        allocation =
          row.allocation &&
          (registrationApply(registrationDeref, row.allocation, []) as StagedEntityAllocation | undefined),
        expected = state.phase === 'published' ? 'published' : state.phase === 'applied' ? 'applied' : 'staged'
      if (
        !record ||
        !allocation ||
        registrationData(record, 'entity') !== entity ||
        registrationData(record, 'id') !== row.id ||
        registrationData(record, 'allocation') !== allocation ||
        registrationData(record, 'registration') !== registration ||
        registrationData(record, 'state') !== expected ||
        registrationApply(registrationWeakGet, this.#nativeStagedAllocations, [allocation]) !== record
      )
        throw new Error('Native staged allocation record changed')
      if (state.phase === 'published') {
        if (
          registrationApply(registrationWeakGet, this.#nativeStagedEntities, [entity]) !== undefined ||
          registryMapGet(this.#nativeStagedIds, row.id) !== undefined
        )
          throw new Error('Published native staging membership changed')
      } else if (
        registrationApply(registrationWeakGet, this.#nativeStagedEntities, [entity]) !== record ||
        registryMapGet(this.#nativeStagedIds, row.id) !== record
      )
        throw new Error('Native staging membership changed')
    } else if (registryMapGet(state.beforeRegistry, row.id) !== entity)
      throw new Error('Native registered allocation changed')
  }
  reviewNativeRegistrationPreflight(
    registration: StagedEntityRegistration,
    registry: ReadonlyMap<string, Entity>,
    review: <T>(body: () => T) => T,
  ): void {
    const state = this.#readNativeRegistration(registration, registry),
      proof = registrationApply(registrationWeakGet, this.#nativeRegistrationPreflights, [registration]) as
        | { admit: () => void; preflight: () => void }
        | undefined
    if (!proof || !(state.phase === 'prepared' || state.phase === 'applied') || typeof review !== 'function')
      throw new Error('Native registration semantic preflight unavailable')
    registrationObserved(review, () => {
      proof.admit()
      registrationApply(proof.preflight, registration, [])
    })
  }
  #readNativeRegistration(
    registration: StagedEntityRegistration,
    registry: ReadonlyMap<string, Entity>,
  ): ManagerNativeRegistration {
    return registrationApply(nativeRegistrationRead, this, [registration, registry])
  }
  assertStagedRegistrationLifetime(
    registration: StagedEntityRegistration,
    registry: ReadonlyMap<string, Entity>,
    phase: 'before' | 'installed',
  ): void {
    const lifetime = this.#registrationLifetimes.get(registration),
      before = lifetime?.before.deref(),
      after = lifetime?.after.deref(),
      open =
        lifetime &&
        (phase === 'before'
          ? lifetime.phase === 'prepared' || (lifetime.phase === 'applied' && before === after)
          : phase === 'installed' && lifetime.phase === 'applied')
    if (
      !lifetime ||
      !before ||
      !after ||
      !open ||
      after !== registry ||
      this.entities !== (phase === 'before' ? before : after)
    )
      throw new Error('Selected registration lifetime was foreign, closed or superseded')
    this.assertStagingHost()
  }
  /** Exact private staging membership, before its first registered lease can
   * exist. A copied registration, matching ID, or duck-typed callback cannot
   * approve a different pending allocation. */
  assertStagedEntityRegistration(entity: Entity, registration: StagedEntityRegistration): void {
    const record = this.stagedEntities.get(entity)
    if (
      !record ||
      record.entity !== entity ||
      record.registration !== registration ||
      (record.state !== 'staged' && record.state !== 'applied') ||
      registration.entities.includes(entity) !== true ||
      registration.entityRegistry.get(record.id) !== entity
    )
      throw new Error('Entity is not a genuine member of this staged registration')
    this.assertStagedRegistration(registration)
  }
  removeEntity(candidate: Entity | null | undefined): void {
    if (candidate && this.unpublished(candidate)) throw new Error('Cannot remove an unpublished staged entity')
    const fixed = candidate && this.#fixedAllocations.get(candidate)
    // Fixed retirement is terminal before callbacks run. Reentrant or retried
    // removal must not duplicate notifications or touch a replacement ID.
    if (fixed?.retired) return
    const entity = candidate && this.entities.get(candidate.id)
    if (!entity) throw new Error('Tried to remove entity not in list')
    if (entity !== candidate) throw new Error('Tried to remove a superseded entity allocation')
    if (fixed) {
      this.#retireFixedEntity(entity, fixed)
      return
    }
    // Revoke before removal observers or component releases can expose reuse.
    this.#changeAllocationToken(entity, undefined)
    this.removeAllComponentsFromEntity(entity)
    this.triggerEvent(Manager.ENTITY_REMOVE, entity)
    this.#changeRegistry(registry => registry.delete(entity.id))
    this.dynamicEntities.delete(entity.id)
    entity.tags.length = 0
    for (const entities of this.tags.values()) entities.delete(entity.id)
    for (const system of [...entity.systems]) system.removeEntity(entity)
    this.entityPool.release(entity)
    this.removeEntityIfDirty(entity)
  }
  #retireFixedEntity(entity: Entity, fixed: FixedEntityAllocation): void {
    if (fixed.retired) return
    fixed.retired = true
    this.#changeAllocationToken(entity, undefined)
    let failed = false,
      failure: unknown
    const attempt = (action: () => void) => {
      try {
        action()
      } catch (error) {
        if (!failed) {
          failed = true
          failure = error
        }
      }
    }
    // Preserve the public removal notifications without deleting locked slots.
    // Finish all cleanup after a failing observer; retry is then a safe no-op.
    for (const row of [...fixed.components].reverse())
      attempt(() => this.triggerEvent(Manager.COMPONENT_REMOVE, entity, row.token))
    const removeGroups = () => {
      for (const group of this.groups.values())
        for (let index = group.entities.length - 1; index >= 0; index--) {
          if (group.entities[index] === entity) group.entities.splice(index, 1)
        }
    }
    attempt(removeGroups)
    attempt(() => this.triggerEvent(Manager.ENTITY_REMOVE, entity))
    attempt(() => {
      for (const system of [...entity.systems]) attempt(() => system.removeEntity(entity))
    })
    // Observers may have dirtied or re-indexed the retiring allocation. Remove
    // only its own identities, preserving a newer allocation with the same ID.
    attempt(removeGroups)
    attempt(() => {
      if (this.#ownedRegistry) {
        if (this.entities.get(fixed.id) === entity) this.#changeRegistry(registry => registry.delete(fixed.id))
      } else {
        const registry = managerRegistryValue(this)
        if (registryMapGet(registry!, fixed.id) === entity) Reflect.apply(allocationMapDelete, registry, [fixed.id])
      }
    })
    attempt(() => {
      if (this.dynamicEntities.get(fixed.id) === entity) this.dynamicEntities.delete(fixed.id)
    })
    attempt(() => {
      for (const members of this.tags.values()) if (members.get(fixed.id) === entity) members.delete(fixed.id)
    })
    attempt(() => {
      entity.tags.length = 0
    })
    attempt(() => {
      if (this.dirtyEntities.get(fixed.id) === entity) this.dirtyEntities.delete(fixed.id)
    })
    for (const row of fixed.components)
      attempt(() => Reflect.apply(discardPoolAllocation, row.pool, [row.acquired, row.component]))
    attempt(() => Reflect.apply(discardPoolAllocation, fixed.pool, [entity]))
    this.#componentAcquisitions.delete(entity)
    this.#entityAcquisitions.delete(entity)
    if (failed) throw failure
  }
  removeEntityById(id: string): Entity | null {
    const entity = this.getEntityById(id)
    if (!entity) return null
    this.removeEntity(entity)
    return entity
  }
  removeEntityIfDirty(entity: Entity | null | undefined): void {
    if (entity) this.dirtyEntities.delete(entity.id)
  }
  addTagToEntity(entity: Entity, tag: string): void {
    if (this.unpublished(entity)) throw new Error('Staged entity tags are sealed')
    let entities = this.tags.get(tag)
    if (!entities) {
      entities = new Map()
      this.tags.set(tag, entities)
    }
    if (entities.has(entity.id)) return
    entities.set(entity.id, entity)
    entity.tags.push(tag)
  }
  removeTagFromEntity(entity: Entity, tag: string): void {
    if (this.unpublished(entity)) throw new Error('Staged entity tags are sealed')
    if (!this.tags.get(tag)?.delete(entity.id)) return
    const index = entity.tags.indexOf(tag)
    if (index !== -1) entity.tags.splice(index, 1)
  }
  private resolveComponent(token: ComponentToken): ComponentConstructor {
    if (typeof token !== 'string') return token
    const Constructor = Object.values(Components).find(
      candidate => Entity.componentToName(candidate) === Entity.componentToName(token),
    )
    if (!Constructor) throw new Error(`Unknown component: ${token}`)
    return Constructor
  }
  addComponentToEntity(
    entity: Entity,
    token: ComponentToken,
    data: Record<string, unknown>,
    prototype?: ComponentPrototype | null,
  ): Component {
    if (
      this.#fixedAllocations.has(entity) ||
      (entity instanceof Prototype && this.#fixedPrototypeAllocations.has(entity))
    )
      throw new Error('Fixed allocation components cannot be added')
    const staged = this.unpublished(entity)
    if (staged && !staged.constructing) throw new Error('Staged entity components are sealed')
    const Constructor = this.resolveComponent(token)
    entity.components.push(Constructor)
    const name = Entity.componentToName(Constructor)
    const presentation = staged !== undefined && staged.kind !== 'authority',
      poolKey = presentation ? `presentation:${name}` : name
    let pool = this.componentPools.get(poolKey)
    if (!pool) {
      pool = new ObjectPool<Component>(Constructor)
      this.componentPools.set(poolKey, pool)
    }
    let allocated: Component | undefined
    let component: Component
    try {
      const last = pool.freeList.length - 1
      if (last >= 0) pool.freeList[last] = Prototype.resetPooledComponent(pool.freeList[last]!, Constructor)
      allocated = pool.aquire({ entity })
      if (presentation) {
        // Reuse was reset before acquisition, including nested render state.
        Prototype.setPropertiesFromData(name, data, allocated)
        component = allocated
        this.presentationPools.set(component, pool)
      } else component = entity.onAddComponent(name, data, allocated, prototype)
      if (this.#fixedComponents.has(component) || this.#fixedComponents.has(allocated))
        throw new Error('Fixed component allocation cannot be acquired again')
    } catch (failure) {
      entity.components.splice(entity.components.lastIndexOf(Constructor), 1)
      if (allocated) pool.release(allocated)
      throw failure
    }
    let acquisitions = this.#componentAcquisitions.get(entity)
    if (!acquisitions) {
      acquisitions = new Map()
      this.#componentAcquisitions.set(entity, acquisitions)
    }
    acquisitions.set(Constructor, { token: Constructor, name, component, acquired: allocated!, pool })
    entity.setComponent(name, component)
    if (staged) {
      staged.ownedComponents.push({ name, component })
      return component
    }
    if (!(entity instanceof Prototype)) entity.setDirty()
    for (const group of this.groups.values()) {
      if (
        group.components.some(candidate => Entity.componentToName(candidate) === name) &&
        entity.hasAllComponents(group.components) &&
        !group.entities.includes(entity)
      )
        group.entities.push(entity)
    }
    this.triggerEvent(Manager.COMPONENT_ADDED, entity, Constructor)
    return component
  }
  removeAllComponentsFromEntity(entity: Entity): void {
    const fixed = entity instanceof Prototype && this.#fixedPrototypeAllocations.get(entity)
    if (fixed) {
      this.#retireFixedPrototype(entity as Prototype, fixed)
      return
    }
    for (const component of [...entity.components].reverse()) this.removeComponentFromEntity(entity, component)
  }
  #retireFixedPrototype(prototype: Prototype, fixed: FixedPrototypeAllocation): void {
    if (fixed.retired) return
    fixed.retired = true
    let failed = false,
      failure: unknown
    const attempt = (action: () => void) => {
      try {
        action()
      } catch (error) {
        if (!failed) {
          failed = true
          failure = error
        }
      }
    }
    // Invalidate every dependent fixed entity proof before the first observer.
    // The retained prototype/parts stay inert: no locked slot is deleted/reset.
    attempt(() => {
      const registry = Object.getOwnPropertyDescriptor(this, 'prototypes')?.value
      if (Reflect.apply(allocationMapGet, registry, [fixed.key]) === prototype)
        Reflect.apply(allocationMapDelete, registry, [fixed.key])
    })
    for (const row of [...fixed.components].reverse())
      attempt(() => this.triggerEvent(Manager.COMPONENT_REMOVE, prototype, row.token))
    attempt(() => {
      for (const group of this.groups.values())
        for (let index = group.entities.length - 1; index >= 0; index--) {
          if (group.entities[index] === prototype) group.entities.splice(index, 1)
        }
    })
    attempt(() => {
      if (this.dirtyEntities.get(prototype.id) === prototype) this.dirtyEntities.delete(prototype.id)
    })
    for (const row of fixed.components)
      attempt(() => Reflect.apply(discardPoolAllocation, row.pool, [row.acquired, row.component]))
    this.#componentAcquisitions.delete(prototype)
    if (failed) throw failure
  }
  removeComponentFromEntity(entity: Entity, token: ComponentToken): void {
    if (
      this.#fixedAllocations.has(entity) ||
      (entity instanceof Prototype && this.#fixedPrototypeAllocations.has(entity))
    )
      throw new Error('Fixed allocation components cannot be removed')
    const staged = this.unpublished(entity)
    if (staged) throw new Error('Staged entity components are sealed')
    const name = Entity.componentToName(token)
    const index = entity.components.findIndex(candidate => Entity.componentToName(candidate) === name)
    if (index === -1) return
    const Constructor = entity.components[index]
    this.triggerEvent(Manager.COMPONENT_REMOVE, entity, Constructor)
    for (const group of this.groups.values()) {
      if (!group.components.some(candidate => Entity.componentToName(candidate) === name)) continue
      const groupIndex = group.entities.indexOf(entity)
      if (groupIndex !== -1) group.entities.splice(groupIndex, 1)
    }
    entity.components.splice(index, 1)
    const component = Reflect.get(entity, name) as Component | undefined
    Reflect.deleteProperty(entity, name)
    if (component) (this.presentationPools.get(component) ?? this.componentPools.get(name))?.release(component)
    this.#componentAcquisitions.get(entity)?.delete(Constructor!)
    entity.setDirty()
  }
  queryComponents(components: ComponentToken[]): Entity[] {
    return (this.groups.get(Manager._groupKey(components)) || this._indexGroup(components)).entities
  }
  queryTag(tag: string): Entity[] {
    return [...(this.tags.get(tag)?.values() || [])]
  }
  poolStats(): Record<string, { used: number; size: number }> {
    const result: Record<string, { used: number; size: number }> = {
      entity: { used: this.entityPool.totalUsed(), size: this.entityPool.count },
    }
    for (const [name, pool] of this.componentPools) result[name] = { used: pool.totalUsed(), size: pool.count }
    return result
  }
  _indexGroup(components: ComponentToken[]): EntityGroup {
    const key = Manager._groupKey(components),
      existing = this.groups.get(key)
    if (existing) return existing
    const group = {
      components,
      entities: [...this.entities.values()].filter(entity => entity.hasAllComponents(components)),
    }
    this.groups.set(key, group)
    return group
  }
  triggerEvent(event: string, entity?: unknown, option?: unknown): void {
    if (entity && typeof entity === 'object' && this.unpublished(entity as Entity)) return
    this.messenger.trigger(event, entity, option)
  }
  addDirtyEntity(entity: Entity): void {
    if (!this.unpublished(entity)) this.dirtyEntities.set(entity.id, entity)
  }
  addSystem(system: System): void {
    this.systems.set(system.constructor.name, system)
    for (const entity of this.entities.values()) if (system.test(entity)) system.addEntity(entity)
  }
  getSystem(name: string): System | undefined {
    return this.systems.get(name)
  }
  removeSystem(name: string): void {
    const system = this.systems.get(name)
    this.systems.delete(name)
    system?.dispose()
  }
  cleanDirtyEntities(): void {
    for (const entity of this.dirtyEntities.values()) {
      for (const system of this.systems.values()) {
        const included = entity.systems.includes(system),
          eligible = system.test(entity)
        if (!included && eligible) system.addEntity(entity)
        else if (included && !eligible) system.removeEntity(entity)
      }
      entity.systemsDirty = false
    }
    this.dirtyEntities.clear()
  }
  start(): void {}
  update(time: number, elapsed: number): void {
    for (const system of this.systems.values()) {
      if (this.updateCounter % system.frequency > 0) continue
      this.cleanDirtyEntities()
      system.updateAll(elapsed)
    }
    this.updateCounter++
    this.lastUpdate = time
  }
  getNewId(_entity: Entity): string {
    return UID.DefaultUIDGenerator.next()
  }
  async loadPrototype(key: string, fileName: string): Promise<void> {
    const data = await this.assetLoader.loadJsonFile(fileName),
      prototype = new Prototype(this)
    // Capture before loadComponents adds Npc.waypoints or Visual.render.flags
    // and normalizes typed locations/flags. Those are runtime loader defaults,
    // not additions to the actual source JSON identity.
    const identity = captureEntitySourceDocumentIdentity(data)
    prototype.loadComponents(data)
    this.prototypes.set(key, prototype)
    this.#sourceDocuments.set(prototype, { identity, allocation: null })
  }
  async loadPrototypes(reload = false): Promise<void> {
    if (this.prototypes.size && !reload) return
    const dataPath = AGate.getDataPath('Prototypes'),
      directories = await this.assetLoader.findDirs(dataPath)
    const pending: Promise<void>[] = []
    if (Array.isArray(directories)) {
      for (const directory of directories) {
        const files = await this.assetLoader.findFiles(directory, 'json')
        if (Array.isArray(files))
          for (const file of files) pending.push(this.loadPrototype(Utils.getFileBase(file), file))
      }
    } else {
      for (const [type, entries] of directories) {
        if (!(entries instanceof Map)) continue
        for (const fileName of entries.keys())
          pending.push(this.loadPrototype(Utils.getFileBase(fileName), `${dataPath}/${type}/${fileName}`))
      }
    }
    await Promise.all(pending)
  }
  async newEntity(id: string, raw: unknown): Promise<Entity> {
    const data = entityDocument(raw),
      prototypeId = data.Base?.prototype
    const identity = captureEntitySourceDocumentIdentity(data)
    const prototype = prototypeId ? this.prototypes.get(String(prototypeId)) : undefined
    if (prototypeId && !prototype) throw new Error(`Missing converted prototype: ${prototypeId}`)
    const acquisitionPool = this.entityPool,
      entity = acquisitionPool.aquire({})
    this.#entityAcquisitions.set(entity, acquisitionPool)
    this.#componentAcquisitions.delete(entity)
    this.#changeAllocationToken(entity, {})
    if (this.entities.has(id)) {
      console.warn(`Duplicate converted entity ID ${id}; retaining both records`)
      entity.sourceId = id
      do {
        id = `!${id}`
      } while (this.entities.has(id))
    }
    entity.id = id
    try {
      if (prototype) prototype.extendEntity(entity, data)
      this.#changeRegistry(registry => registry.set(entity.id, entity))
      this.#sourceDocuments.set(entity, {
        identity,
        allocation: planningNativeApply(planningWeakGet, this.#allocationTokens, [entity])!,
      })
      if (EntityUtils.isDynamic(entity)) this.dynamicEntities.set(entity.id, entity)
      this.triggerEvent(Manager.ENTITY_CREATED, entity)
      return entity
    } catch (failure) {
      const fixed = this.#fixedAllocations.get(entity)
      if (fixed) {
        // An ENTITY_CREATED observer can seal before a later observer throws.
        // Its locked allocation must retire instead of entering generic reset.
        try {
          this.#retireFixedEntity(entity, fixed)
        } catch {
          /* Preserve the creation failure after terminal cleanup. */
        }
        throw failure
      }
      this.#changeAllocationToken(entity, undefined)
      // A failed setter can leave several components installed before the
      // entity reaches the registry. Unwind those allocations as well.
      try {
        this.removeAllComponentsFromEntity(entity)
      } finally {
        this.#changeRegistry(registry => registry.delete(entity.id))
        this.dynamicEntities.delete(entity.id)
        this.removeEntityIfDirty(entity)
        this.entityPool.release(entity)
      }
      throw failure
    }
  }
  private unpublished(entity: Entity): StagedEntityRecord | undefined {
    const record = this.stagedEntities.get(entity)
    return record && record.state !== 'published' && record.state !== 'disposed' ? record : undefined
  }
  private assertStagingHost(kind: StagedEntityRecord['kind'] = 'authority'): void {
    if (kind !== 'authority') {
      if (
        this.gameEngine.options.headless === true ||
        this.gameEngine.options.standaloneMode !== true ||
        this.systems.size !== 1 ||
        !this.systems.has('Render')
      )
        throw new Error(
          `${kind === 'npc-presentation' ? 'NPC' : kind === 'container-presentation' ? 'Native container' : kind === 'blood-presentation' ? 'Native blood' : 'Native item'} presentation staging requires a standalone rendering manager`,
        )
    } else if (this.gameEngine.options.headless !== true || this.systems.size !== 0)
      throw new Error('Staged entity allocation requires a headless manager without legacy systems')
  }
  /** Construct real pooled components without exposing the allocation to any
   * ECS query, dirty registry or event observer. The prototype is already loaded. */
  stageEntity(id: string, raw: unknown): StagedEntityAllocation {
    return this.stageAllocation(id, raw, 'authority')
  }
  /** Client replicas contain only public Base/Visual data. In particular, a
   * loaded NPC prototype must not supply omitted Critter/Npc components. */
  stageNpcPresentation(id: string, raw: unknown): StagedEntityAllocation {
    const data = entityDocument(raw)
    if (
      Object.keys(data).length !== 2 ||
      !Object.hasOwn(data, 'Base') ||
      !Object.hasOwn(data, 'Visual') ||
      data.Base?.type !== 'Npc' ||
      !isRecord(data.Visual)
    )
      throw new Error('NPC presentation requires only Base and Visual components')
    const base = data.Base,
      visual = data.Visual
    const keys = (value: Record<string, unknown>, allowed: readonly string[]) =>
      Object.keys(value).every(key => allowed.includes(key))
    if (
      !keys(base, [
        'type',
        'prototype',
        'flags',
        'location',
        'offset',
        'nameIndex',
        'descIndex',
        'material',
        'soundEffect',
        'category',
      ]) ||
      !keys(visual, ['classes', 'render', 'light']) ||
      !isRecord(visual.classes) ||
      !keys(visual.classes, ['current']) ||
      !isRecord(visual.classes.current) ||
      !keys(visual.classes.current, [
        'type',
        'iso',
        'name',
        'category',
        'subcat',
        'number',
        'race',
        'gender',
        'armor',
        'shield',
        'weapon',
        'animation',
        'version',
        'side',
        'stage',
        'frame',
        'rotation',
        'variant',
        'palette',
        'artIdentityVersion',
        'resourcePath',
        'rawId',
      ]) ||
      !isRecord(visual.render) ||
      !keys(visual.render, ['flags', 'alpha', 'color', 'scale']) ||
      (visual.light !== undefined && (!isRecord(visual.light) || !keys(visual.light, ['flags', 'color', 'radius'])))
    )
      throw new Error('NPC presentation contains non-public fields')
    return this.stageAllocation(id, raw, 'npc-presentation')
  }
  /** Native item replicas use canonical public documents and never inherit a
   * gameplay prototype. Some byte-backed original item prototypes do not have
   * converted client JSON, so this presentation capability permits absence. */
  stageNativeItemPresentation(id: string, raw: unknown): StagedEntityAllocation {
    return this.stageAllocation(id, readNativeItemTemplateDocument(raw), 'item-presentation')
  }
  /** Container replicas have their own presentation capability. Their public
   * ART identity never admits Container inventory or native item operations. */
  stageNativeContainerPresentation(id: string, raw: unknown): StagedEntityAllocation {
    return this.stageAllocation(id, readNativeContainerTemplateDocument(raw), 'container-presentation')
  }
  /** A blood replica owns only presentation components. Scenery flags retain
   * native Flat/UnderAll ordering; no Spell, health or scripts are inherited. */
  stageNativeBloodPresentation(id: string, raw: unknown): StagedEntityAllocation {
    return this.stageAllocation(id, readNativeBloodTemplateDocument(raw), 'blood-presentation')
  }
  private stageAllocation(id: string, raw: unknown, kind: StagedEntityRecord['kind']): StagedEntityAllocation {
    this.assertStagingHost(kind)
    if (
      typeof id !== 'string' ||
      !id ||
      id.length > 1024 ||
      id.trim() !== id ||
      /[\x00-\x1f\x7f]/.test(id) ||
      this.entities.has(id) ||
      this.dynamicEntities.has(id) ||
      this.dirtyEntities.has(id) ||
      this.stagedIds.has(id)
    )
      throw new Error('Invalid or duplicate staged entity ID')
    const data = entityDocument(structuredClone(raw)),
      prototypeId = data.Base?.prototype
    const prototype = prototypeId === undefined ? undefined : this.prototypes.get(String(prototypeId))
    if (
      prototype
        ? prototype.manager !== this
        : kind !== 'item-presentation' && kind !== 'container-presentation' && kind !== 'blood-presentation'
    )
      throw new Error(`Missing loaded staged prototype: ${prototypeId}`)
    const acquisitionPool = this.entityPool,
      entity = acquisitionPool.aquire({})
    this.#entityAcquisitions.set(entity, acquisitionPool)
    this.#componentAcquisitions.delete(entity)
    this.#changeAllocationToken(entity, {})
    entity.id = id
    // Entity pools may retain ordinary non-component instance fields. A staged
    // birth starts without another object's map, source identity or update log.
    const retained = new Set(['manager', 'id', 'components', 'tags', 'systems', 'systemsDirty', 'state'])
    try {
      for (const key of Reflect.ownKeys(entity))
        if (typeof key !== 'string' || !retained.has(key)) {
          if (!Reflect.deleteProperty(entity, key)) throw new Error('Pooled entity has an immutable stale field')
        }
      delete entity.state.targetEntity
      delete entity.state.nearbyEntities
    } catch (error) {
      this.#changeAllocationToken(entity, undefined)
      this.entityPool.release(entity)
      throw error
    }
    const record: StagedEntityRecord = {
      kind,
      id,
      entity,
      prototypeId: String(prototypeId),
      prototype,
      triggerUpdate: Object.getOwnPropertyDescriptor(entity, 'triggerUpdate'),
      ...(kind === 'container-presentation' ? { containerDocument: nativeContainerDocumentText(raw) } : {}),
      ...(kind === 'blood-presentation'
        ? {
            bloodDocument: nativeBloodDocumentText(raw),
            bloodArt: readNativeBloodTemplateDocument(raw).Visual.classes.current,
          }
        : {}),
      allocation: null!,
      state: 'staged',
      constructing: true,
      ownedComponents: [],
    }
    const allocation: StagedEntityAllocation = Object.freeze({
      entity,
      dispose: () => this.disposeStagedEntity(record),
    })
    record.allocation = allocation
    this.stagedEntities.set(entity, record)
    this.stagedAllocations.set(allocation, record)
    this.stagedIds.set(id, record)
    // Prototype-backed assignments normally send Object:Update directly through
    // Entity.triggerUpdate. Keep those notifications private until publication.
    Object.defineProperty(entity, 'triggerUpdate', { value: () => {}, writable: true, configurable: true })
    try {
      if (kind !== 'authority') {
        if (kind === 'npc-presentation') entity.authoritativeNpc = true
        else if (kind === 'container-presentation') entity.authoritativeContainer = true
        else if (kind === 'blood-presentation') entity.authoritativeBlood = true
        else entity.authoritativeItem = true
        entity.addComponent(Components.Base, data.Base!)
        entity.addComponent(Components.Visual, data.Visual as Record<string, unknown>)
        if (kind === 'blood-presentation')
          entity.addComponent(Components.Scenery, data.Scenery as Record<string, unknown>)
      } else prototype!.extendEntity(entity, data)
      record.constructing = false
      return allocation
    } catch (error) {
      record.constructing = false
      this.disposeStagedEntity(record)
      throw error
    }
  }
  private restoreStagedUpdate(record: StagedEntityRecord): void {
    if (record.triggerUpdate) Object.defineProperty(record.entity, 'triggerUpdate', record.triggerUpdate)
    else Reflect.deleteProperty(record.entity, 'triggerUpdate')
  }
  private disposeStagedEntity(record: StagedEntityRecord): void {
    if (record.state === 'disposed') return
    if (record.state !== 'staged' || this.entities.get(record.id) === record.entity)
      throw new Error('Only uncommitted staged entities may be disposed')
    // Release exactly the components this allocation acquired, even when a
    // rejected caller replaced an exposed component reference or constructor list.
    for (const { name } of record.ownedComponents)
      if (Object.getOwnPropertyDescriptor(record.entity, name)?.configurable === false)
        throw new Error('Staged component cannot be disposed')
    this.#changeAllocationToken(record.entity, undefined)
    for (const { name, component } of [...record.ownedComponents].reverse()) {
      Reflect.deleteProperty(record.entity, name)
      ;(this.presentationPools.get(component) ?? this.componentPools.get(name))!.release(component)
    }
    record.entity.components.length = 0
    this.restoreStagedUpdate(record)
    this.stagedEntities.delete(record.entity)
    if (this.stagedIds.get(record.id) === record) this.stagedIds.delete(record.id)
    record.state = 'disposed'
    this.entityPool.release(record.entity)
  }
  /** Genuine zero-allocation authority without replacing any Manager
   * collection. Empty membership cannot attest a pending staged actor. */
  prepareUnchangedEntityRegistration(): StagedEntityRegistration {
    this.assertStagingHost()
    const registry = this.entities,
      rows = [...registry].map(([id, entity]) => {
        const token = planningNativeApply(planningWeakGet, this.#allocationTokens, [entity])
        if (!token || entity.manager !== this || entity.id !== id)
          throw new Error('Unchanged registration requires genuine live allocations')
        return { id, entity: new WeakRef(entity), token }
      })
    const lifetime: RegistrationLifetime = {
      before: new WeakRef(registry),
      after: new WeakRef(registry),
      phase: 'prepared',
    }
    const registration = Manager.unchangedRegistration(new WeakRef(this), new WeakRef(registry), rows, lifetime)
    this.#registrations.add(registration)
    this.#registrationLifetimes.set(registration, lifetime)
    this.#mintNativeRegistration(registration, lifetime, [])
    return registration
  }
  private static unchangedRegistration(
    owner: WeakRef<Manager>,
    registry: WeakRef<ReadonlyMap<string, Entity>>,
    rows: readonly { readonly id: string; readonly entity: WeakRef<Entity>; readonly token: object }[],
    lifetime: RegistrationLifetime,
  ): StagedEntityRegistration {
    let applied = false,
      finished = false,
      published = false
    const check = () => {
      const manager = owner.deref(),
        current = registry.deref()
      if (!manager || !current || manager.entities !== current || current.size !== rows.length)
        throw new Error('Unchanged registration was superseded')
      manager.assertStagingHost()
      let index = 0
      for (const [id, entity] of current) {
        const row = rows[index++]!
        if (
          id !== row.id ||
          row.entity.deref() !== entity ||
          entity.manager !== manager ||
          entity.id !== id ||
          planningNativeApply(planningWeakGet, manager.#allocationTokens, [entity]) !== row.token
        )
          throw new Error('Unchanged registration allocation was superseded')
      }
    }
    return Object.freeze({
      entities: Object.freeze([] as Entity[]),
      get entityRegistry(): ReadonlyMap<string, Entity> {
        const current = registry.deref()
        if (!current) throw new Error('Unchanged registration expired')
        return current
      },
      preflight() {
        if (finished) throw new Error('Unchanged registration is finished')
        check()
      },
      apply() {
        if (finished || applied) throw new Error('Unchanged registration cannot be replayed')
        setRegistrationPhase(lifetime, 'applying')
        try {
          check()
        } catch (error) {
          setRegistrationPhase(lifetime, 'prepared')
          throw error
        }
        applied = true
        setRegistrationPhase(lifetime, 'applied')
      },
      rollback() {
        if (published) throw new Error('Published unchanged registration cannot roll back')
        if (finished) return
        setRegistrationPhase(lifetime, 'rolling-back')
        try {
          check()
        } catch (error) {
          setRegistrationPhase(lifetime, applied ? 'applied' : 'prepared')
          throw error
        }
        applied = false
        finished = true
        setRegistrationPhase(lifetime, 'finished')
      },
      publish() {
        if (finished || !applied) throw new Error('Only an applied unchanged registration may publish')
        setRegistrationPhase(lifetime, 'publishing')
        try {
          check()
        } catch (error) {
          setRegistrationPhase(lifetime, 'applied')
          throw error
        }
        finished = true
        published = true
        setRegistrationPhase(lifetime, 'published')
      },
    })
  }
  /** One registration participant for every birth in a surrounding authority
   * transaction. No notifications escape until publish(), after its commit. */
  prepareStagedEntities(allocations: readonly StagedEntityAllocation[]): StagedEntityRegistration {
    if (!Array.isArray(allocations) || allocations.length > 4096 || new Set(allocations).size !== allocations.length)
      throw new Error('Invalid staged entity batch')
    const records = allocations.map(allocation => {
      const record = this.stagedAllocations.get(allocation)
      if (!record || record.allocation !== allocation || record.state !== 'staged' || record.registration)
        throw new Error('Invalid or consumed staged entity allocation')
      return record
    })
    if (this.#ownedRegistry && records.some(record => record.kind !== 'authority'))
      throw new Error('Owned authority registries cannot register presentation entities')
    // Empty batches keep the original authority-only contract. A client with
    // no births does not need a registration participant.
    if (!records.length) this.assertStagingHost()
    for (const record of records) this.assertStagingHost(record.kind)
    const writes: RegistrationWrite[] = [],
      beforeGuards: (() => boolean)[] = [],
      afterGuards: (() => boolean)[] = []
    const write = (owner: object, key: PropertyKey, value: unknown) => {
      const before = Object.getOwnPropertyDescriptor(owner, key)
      if (!before || !Object.hasOwn(before, 'value') || !before.writable)
        throw new Error('Staged registration requires writable own fields')
      writes.push({ owner, key, before, after: { ...before, value } })
    }
    const entities = new Map(this.entities),
      dynamic = new Map(this.dynamicEntities),
      dirty = new Map(this.dirtyEntities)
    for (const record of records) {
      if (entities.has(record.id) || dynamic.has(record.id) || dirty.has(record.id))
        throw new Error('Duplicate staged registration ID')
      entities.set(record.id, record.entity)
      dirty.set(record.id, record.entity)
      if (EntityUtils.isDynamic(record.entity)) dynamic.set(record.id, record.entity)
      write(record.entity, 'systemsDirty', true)
    }
    const registryWriter = this.#ownedRegistry,
      ownedBefore = registryWriter?.get(),
      candidateRegistry = ownedBefore ? createOwnedRegistryGeneration(entities) : entities
    if (!ownedBefore) write(this, 'entities', entities)
    write(this, 'dynamicEntities', dynamic)
    write(this, 'dirtyEntities', dirty)
    const lifetime: RegistrationLifetime = {
      before: new WeakRef(this.entities),
      after: new WeakRef(candidateRegistry),
      phase: 'prepared',
    }
    const groups = this.groups
    const groupRegistry = () => this.groups === groups
    registrationApply(registrationWeakSet, nativeRegistrationGuards, [
      groupRegistry,
      { kind: 'group', manager: this, groups },
    ])
    beforeGuards.push(
      mapGuard(this.entities),
      mapGuard(this.dynamicEntities),
      mapGuard(this.dirtyEntities),
      mapGuard(groups),
      groupRegistry,
    )
    afterGuards.push(mapGuard(candidateRegistry), mapGuard(dynamic), mapGuard(dirty), mapGuard(groups), groupRegistry)
    for (const group of this.groups.values()) {
      const members = [
        ...group.entities,
        ...records.map(record => record.entity).filter(entity => entity.hasAllComponents(group.components)),
      ]
      write(group, 'entities', members)
      beforeGuards.push(arrayGuard(group.entities), arrayGuard(group.components))
      afterGuards.push(arrayGuard(members), arrayGuard(group.components))
    }
    const identities = records.map(record => ({
      record,
      componentList: record.entity.components,
      tagList: record.entity.tags,
      systemList: record.entity.systems,
      constructors: [...record.entity.components],
      components: record.entity.components.map(token => Reflect.get(record.entity, Entity.componentToName(token))),
      sourcePath: record.entity.sourcePath,
      sourceId: record.entity.sourceId,
      sourceComponent: record.entity.sourceComponent,
      base: record.entity.base,
      type: record.entity.base.type,
      prototype: record.entity.base.prototype,
    }))
    let applied = false,
      finished = false,
      published = false,
      retired = false
    const check = (after: boolean) => {
      if (
        registryWriter &&
        (this.#ownedRegistry !== registryWriter ||
          this.entities !== (after ? candidateRegistry : ownedBefore) ||
          readOwnedRegistryProperty(this, 'entities') !== this.entities)
      )
        throw new Error('Owned staged registry was superseded')
      for (const record of records) this.assertStagingHost(record.kind)
      for (const identity of identities) {
        const {
            record,
            componentList,
            tagList,
            systemList,
            constructors,
            components,
            base,
            sourcePath,
            type,
            prototype,
          } = identity,
          entity = record.entity
        if (
          record.state !== (after ? 'applied' : 'staged') ||
          this.stagedIds.get(record.id) !== record ||
          entity.id !== record.id ||
          entity.manager !== this ||
          entity.sourcePath !== sourcePath ||
          entity.base !== base ||
          base.type !== type ||
          base.prototype !== prototype ||
          this.prototypes.get(record.prototypeId) !== record.prototype ||
          (record.kind === 'item-presentation' && entity.authoritativeItem !== true) ||
          entity.components !== componentList ||
          entity.tags !== tagList ||
          entity.systems !== systemList ||
          entity.components.length !== constructors.length ||
          entity.components.some(
            (token, index) =>
              token !== constructors[index] || Reflect.get(entity, Entity.componentToName(token)) !== components[index],
          ) ||
          entity.tags.length ||
          entity.systems.length
        )
          throw new Error('Staged entity identity was superseded')
        if (
          record.kind === 'container-presentation' &&
          (entity.authoritativeContainer !== true ||
            entity.authoritativeItem !== undefined ||
            entity.authoritativeNpc !== undefined ||
            entity.sourceId !== identity.sourceId ||
            entity.sourceComponent !== identity.sourceComponent ||
            record.ownedComponents.some(({ component }) => component.entity !== entity) ||
            Object.values(Components).some(
              token =>
                !['base', 'visual'].includes(Entity.componentToName(token)) &&
                Object.hasOwn(entity, Entity.componentToName(token)),
            ) ||
            Object.hasOwn(entity, 'prototype') ||
            Object.hasOwn(base, 'health') ||
            nativeContainerDocumentText(nativeContainerEntityTemplateDocument(entity)) !== record.containerDocument)
        )
          throw new Error('Staged native container presentation identity was superseded')
        if (
          record.kind === 'blood-presentation' &&
          (entity.authoritativeBlood !== true ||
            entity.authoritativeContainer !== undefined ||
            entity.authoritativeItem !== undefined ||
            entity.authoritativeNpc !== undefined ||
            entity.sourceId !== identity.sourceId ||
            entity.sourceComponent !== identity.sourceComponent ||
            record.ownedComponents.some(({ component }) => component.entity !== entity) ||
            Object.values(Components).some(
              token =>
                !['base', 'visual', 'scenery'].includes(Entity.componentToName(token)) &&
                Object.hasOwn(entity, Entity.componentToName(token)),
            ) ||
            Object.hasOwn(entity, 'prototype') ||
            Object.hasOwn(base, 'health') ||
            nativeBloodDocumentText(nativeBloodEntityTemplateDocument(entity, record.bloodArt)) !==
              record.bloodDocument)
        )
          throw new Error('Staged native blood presentation identity was superseded')
      }
      for (const item of writes)
        if (!sameDescriptor(Object.getOwnPropertyDescriptor(item.owner, item.key), after ? item.after : item.before))
          throw new Error('Staged registration was superseded')
      // Detached originals are checked too: rollback must not overwrite newer
      // in-place edits made through an earlier registry/query reference.
      if (beforeGuards.some(guard => !guard()) || afterGuards.some(guard => !guard()))
        throw new Error('Staged registration collections were superseded')
    }
    // A failed surrounding rollback can leave this exact batch installed in
    // newer collections. Terminal presentation teardown removes its own
    // members in place; it never restores a captured registry or group array.
    const retirementCollections = () => {
      // Presentation registration is unavailable once authority membership seals.
      const indices = new Set<Map<string, Entity>>([
        this.entities as Map<string, Entity>,
        this.dynamicEntities,
        this.dirtyEntities,
      ])
      const members = new Set<Entity[]>()
      for (const item of writes) {
        if (item.owner === this && ['entities', 'dynamicEntities', 'dirtyEntities'].includes(String(item.key))) {
          indices.add(item.before.value as Map<string, Entity>)
          indices.add(item.after.value as Map<string, Entity>)
        } else if (item.key === 'entities') {
          members.add(item.before.value as Entity[])
          members.add(item.after.value as Entity[])
          const descriptor = Object.getOwnPropertyDescriptor(item.owner, 'entities')
          if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Array.isArray(descriptor.value))
            throw new Error('Presentation retirement captured group ownership changed')
          members.add(descriptor.value)
        }
      }
      for (const registry of new Set([groups, this.groups])) {
        if (!(registry instanceof Map)) throw new Error('Presentation retirement group registry changed')
        for (const group of registry.values()) {
          const descriptor = Object.getOwnPropertyDescriptor(group, 'entities')
          if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Array.isArray(descriptor.value))
            throw new Error('Presentation retirement group ownership changed')
          members.add(descriptor.value)
        }
      }
      if ([...indices].some(index => !(index instanceof Map)))
        throw new Error('Presentation retirement entity registry changed')
      return { indices, members }
    }
    const ownedEntities = new Set(records.map(record => record.entity))
    const checkRetirement = () => {
      if (retired || published || !applied || records.some(record => record.kind === 'authority'))
        throw new Error('Only applied unpublished presentation registrations may retire')
      for (const {
        record,
        componentList,
        tagList,
        systemList,
        constructors,
        components,
        base,
        sourcePath,
        sourceId,
        sourceComponent,
        type,
        prototype,
      } of identities) {
        const entity = record.entity
        if (
          record.state !== 'applied' ||
          record.registration !== registration ||
          this.stagedEntities.get(entity) !== record ||
          this.stagedIds.get(record.id) !== record ||
          entity.id !== record.id ||
          entity.manager !== this ||
          entity.sourcePath !== sourcePath ||
          entity.base !== base ||
          base.type !== type ||
          base.prototype !== prototype ||
          entity.components !== componentList ||
          entity.tags !== tagList ||
          entity.systems !== systemList ||
          entity.components.length !== constructors.length ||
          entity.components.some(
            (token, index) =>
              token !== constructors[index] || Reflect.get(entity, Entity.componentToName(token)) !== components[index],
          ) ||
          entity.tags.length ||
          entity.systems.length ||
          this.entityPool.freeList.includes(entity) ||
          Object.getOwnPropertyDescriptor(entity.components, 'length')?.writable !== true ||
          constructors.some(
            (_, index) => Object.getOwnPropertyDescriptor(entity.components, String(index))?.configurable !== true,
          ) ||
          Object.getOwnPropertyDescriptor(entity, 'triggerUpdate')?.configurable !== true
        )
          throw new Error('Presentation retirement entity ownership changed')
        if (
          record.kind === 'container-presentation' &&
          (entity.authoritativeContainer !== true ||
            entity.sourceId !== sourceId ||
            entity.sourceComponent !== sourceComponent)
        )
          throw new Error('Presentation retirement native container ownership changed')
        if (
          record.kind === 'blood-presentation' &&
          (entity.authoritativeBlood !== true ||
            entity.sourceId !== sourceId ||
            entity.sourceComponent !== sourceComponent)
        )
          throw new Error('Presentation retirement native blood ownership changed')
        for (const { name, component } of record.ownedComponents) {
          const descriptor = Object.getOwnPropertyDescriptor(entity, name),
            pool = this.presentationPools.get(component)
          if (
            !descriptor ||
            !Object.hasOwn(descriptor, 'value') ||
            descriptor.value !== component ||
            !descriptor.configurable ||
            component.entity !== entity ||
            !pool ||
            pool.freeList.includes(component)
          )
            throw new Error('Presentation retirement component ownership changed')
        }
      }
      const collections = retirementCollections()
      for (const members of collections.members)
        if (
          members.some(entity => ownedEntities.has(entity)) &&
          (Object.getOwnPropertyDescriptor(members, 'length')?.writable !== true ||
            members.some((_, index) => {
              const descriptor = Object.getOwnPropertyDescriptor(members, String(index))
              return !descriptor?.writable || !descriptor.configurable
            }))
        )
          throw new Error('Presentation retirement group members are sealed')
      return collections
    }
    const retirement: StagedEntityRetirement | undefined =
      records.length && records.every(record => record.kind !== 'authority')
        ? Object.freeze({
            entities: Object.freeze(records.map(record => record.entity)),
            preflight: () => {
              checkRetirement()
            },
            retire: () => {
              const previousPhase = lifetime.phase
              setRegistrationPhase(lifetime, 'retiring')
              let collections: ReturnType<typeof checkRetirement>
              try {
                collections = checkRetirement()
              } catch (error) {
                setRegistrationPhase(lifetime, previousPhase)
                throw error
              }
              const { indices, members } = collections
              try {
                for (const index of indices)
                  for (const [key, entity] of index)
                    if (ownedEntities.has(entity)) Map.prototype.delete.call(index, key)
                for (const list of members)
                  for (let index = list.length - 1; index >= 0; index--)
                    if (ownedEntities.has(list[index]!)) Array.prototype.splice.call(list, index, 1)
              } catch (error) {
                lifetime.phase = 'failed'
                throw error
              }
              finished = true
              applied = false
              retired = true
              setRegistrationPhase(lifetime, 'retired')
              for (const record of records) {
                record.state = 'staged'
                this.disposeStagedEntity(record)
              }
            },
          })
        : undefined
    const registration: StagedEntityRegistration = {
      entities: Object.freeze(records.map(record => record.entity)),
      entityRegistry: candidateRegistry,
      ...(retirement ? { retirement } : {}),
      preflight: () => {
        if (finished) throw new Error('Staged registration is finished')
        check(applied)
      },
      apply: () => {
        if (finished || applied) throw new Error('Staged registration cannot be replayed')
        setRegistrationPhase(lifetime, 'applying')
        let count = 0,
          registryInstalled = false
        try {
          check(false)
          if (registryWriter) {
            registryWriter.install(candidateRegistry as OwnedRegistryGeneration<string, Entity>)
            registryInstalled = true
          }
          for (const item of writes) {
            Object.defineProperty(item.owner, item.key, item.after)
            count++
          }
          for (const record of records) record.state = 'applied'
          applied = true
          setRegistrationPhase(lifetime, 'applied')
        } catch (error) {
          if (count > 0 || registryInstalled) lifetime.phase = 'failed'
          const cleanupErrors: unknown[] = []
          for (const item of writes.slice(0, count).reverse()) {
            try {
              Object.defineProperty(item.owner, item.key, item.before)
            } catch (failure) {
              cleanupErrors.push(failure)
            }
          }
          // A failed component/collection repair must not prevent the independent
          // owned membership restoration. Failed lifetimes remain poisoned.
          if (registryInstalled)
            try {
              registryWriter!.install(ownedBefore!)
            } catch (failure) {
              cleanupErrors.push(failure)
            }
          finished = true
          setRegistrationPhase(lifetime, 'finished')
          if (cleanupErrors.length)
            throw new AggregateError([error, ...cleanupErrors], 'Staged registration apply and rollback failed')
          throw error
        }
      },
      rollback: () => {
        if (published) throw new Error('Published staged registration cannot be rolled back')
        if (!applied) {
          finished = true
          setRegistrationPhase(lifetime, 'finished')
          return
        }
        const previousPhase = lifetime.phase
        setRegistrationPhase(lifetime, 'rolling-back')
        try {
          check(true)
        } catch (error) {
          setRegistrationPhase(lifetime, previousPhase)
          throw error
        }
        const rollbackErrors: unknown[] = []
        for (const item of [...writes].reverse()) {
          try {
            Object.defineProperty(item.owner, item.key, item.before)
          } catch (error) {
            rollbackErrors.push(error)
          }
        }
        // Membership restoration is independent of component/collection repairs.
        if (registryWriter)
          try {
            registryWriter.install(ownedBefore!)
          } catch (error) {
            rollbackErrors.push(error)
          }
        if (rollbackErrors.length) {
          lifetime.phase = 'failed'
          if (rollbackErrors.length === 1) throw rollbackErrors[0]
          throw new AggregateError(rollbackErrors, 'Staged registration rollback failed')
        }
        for (const record of records) record.state = 'staged'
        applied = false
        finished = true
        setRegistrationPhase(lifetime, 'finished')
      },
      publish: () => {
        if (finished || !applied) throw new Error('Only an applied staged registration may be published once')
        const previousPhase = lifetime.phase
        setRegistrationPhase(lifetime, 'publishing')
        try {
          check(true)
        } catch (error) {
          setRegistrationPhase(lifetime, previousPhase)
          throw error
        }
        // Observers can throw; registration is already committed and must never
        // become reversible after any notification has escaped.
        finished = true
        published = true
        setRegistrationPhase(lifetime, 'published')
        for (const record of records) {
          record.state = 'published'
          this.restoreStagedUpdate(record)
          this.stagedEntities.delete(record.entity)
          this.stagedIds.delete(record.id)
        }
        for (const record of records) {
          for (const token of record.entity.components) this.triggerEvent(Manager.COMPONENT_ADDED, record.entity, token)
          this.triggerEvent(Manager.ENTITY_CREATED, record.entity)
        }
      },
    }
    for (const record of records) record.registration = registration
    this.#registrations.add(registration)
    this.#registrationLifetimes.set(registration, lifetime)
    this.#mintNativeRegistration(registration, lifetime, records)
    const originalPreflight = registrationData(registration, 'preflight') as () => void
    registrationApply(registrationWeakSet, this.#nativeRegistrationPreflights, [
      registration,
      {
        preflight: originalPreflight,
        admit: () => {
          registrationAdmitGlobals()
          if (
            registrationData(registration, 'preflight') !== originalPreflight ||
            registrationMember(this, 'assertStagingHost') !== nativeRegistrationHost
          )
            throw new Error('Native registration preflight dispatch changed')
          const engine = registrationData(this, 'gameEngine') as object,
            options = registrationData(engine, 'options') as object,
            systems = registrationData(this, 'systems') as Map<string, unknown>
          if (registrationData(options, 'headless') !== true || registrationMap(systems) !== 0)
            throw new Error('Native registration preflight requires its headless authority host')
          const recordRows = registrationArray(records),
            identityRows = registrationArray(identities),
            writeRows = registrationArray(writes)
          for (let index = 0; index < recordRows.length; index++) {
            const record = recordRows[index] as StagedEntityRecord
            if (registrationData(record, 'kind') !== 'authority')
              throw new Error('Native registration preflight supports authority rows only')
          }
          registrationMap(registrationData(this, 'stagedIds') as Map<string, unknown>)
          registrationMap(registrationData(this, 'prototypes') as Map<string, unknown>)
          for (let index = 0; index < identityRows.length; index++) {
            const identity = identityRows[index] as object,
              record = registrationData(identity, 'record') as object,
              entity = registrationData(record, 'entity') as Entity,
              base = registrationData(identity, 'base') as object,
              parts = registrationArray(registrationData(identity, 'components') as unknown[]),
              constructors = registrationArray(registrationData(identity, 'constructors') as unknown[]),
              componentList = registrationData(identity, 'componentList') as unknown[],
              tokens = registrationArray(componentList)
            const identityKeys = [
                'record',
                'componentList',
                'tagList',
                'systemList',
                'constructors',
                'components',
                'base',
                'sourcePath',
                'sourceId',
                'sourceComponent',
                'type',
                'prototype',
              ],
              recordKeys = ['state', 'id', 'kind', 'prototypeId', 'prototype', 'entity'],
              entityKeys = ['id', 'manager', 'sourcePath', 'base', 'components', 'tags', 'systems']
            for (let at = 0; at < identityKeys.length; at++) registrationData(identity, identityKeys[at]!)
            for (let at = 0; at < recordKeys.length; at++) registrationData(record, recordKeys[at]!)
            for (let at = 0; at < entityKeys.length; at++) registrationData(entity, entityKeys[at]!)
            registrationField(base, 'type')
            registrationField(base, 'prototype')
            registrationArray(registrationData(entity, 'tags') as unknown[])
            registrationArray(registrationData(entity, 'systems') as unknown[])
            if (tokens.length !== constructors.length || parts.length !== constructors.length)
              throw new Error('Native registration identity vector changed')
            for (let at = 0; at < tokens.length; at++) {
              if (tokens[at] !== constructors[at]) throw new Error('Native registration constructor changed')
              const name = readEntityNativeComponentName(tokens[at] as ComponentConstructor | string)
              registrationMember(entity, name)
            }
          }
          for (let index = 0; index < writeRows.length; index++) {
            const item = writeRows[index] as object,
              owner = registrationData(item, 'owner') as object,
              key = registrationData(item, 'key') as PropertyKey
            if (typeof key !== 'string' && typeof key !== 'symbol' && typeof key !== 'number')
              throw new Error('Native registration primitive write key required')
            registrationPlain(owner)
            registrationDescriptorData(registrationData(item, 'before'))
            registrationDescriptorData(registrationData(item, 'after'))
            registrationDescriptor(owner, key)
          }
          const vectors = [beforeGuards, afterGuards]
          for (let vector = 0; vector < vectors.length; vector++) {
            const guards = registrationArray(vectors[vector]!)
            for (let index = 0; index < guards.length; index++) registrationAdmitGuard(guards[index])
          }
        },
      },
    ])
    return registration
  }
  static _groupKey(components: ComponentToken[]): string {
    return components.map(Entity.componentToName).sort().join('-')
  }
}

const capturePlanningAllocation = Manager.prototype.capturePlanningAllocation,
  assertPlanningAllocation = Manager.prototype.assertPlanningAllocation,
  disposePlanningAllocation = Manager.prototype.disposePlanningAllocation,
  capturePlanningAllocationFromLease = Manager.prototype.capturePlanningAllocationFromLease,
  assertPlanningAllocationLifetime = Manager.prototype.assertPlanningAllocationLifetime
const nativeEntityAllocationCapture = Manager.prototype.captureEntityAllocation
const nativeAllocationLeaseRead = Manager.prototype.readEntityAllocationLeaseCurrent
/** Inspection only. No inspected getter/method executes and no verdict is retained. */
function allocationLeaseObject(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function') && !registrationIsProxy(value)
}
function allocationLeaseData(value: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  for (let depth = 0; depth < 32; depth++) {
    if (!allocationLeaseObject(value)) return undefined
    const descriptor = planningGetDescriptor(value, key)
    if (descriptor) return planningHasOwn(descriptor, 'value') ? descriptor : undefined
    value = planningAllocationPrototype(value)
    if (value === null) return undefined
  }
  return undefined
}
export function isManagerEntityAllocationLeaseCallbackFree(
  manager: Manager,
  entity: Entity,
  lease: EntityAllocationLease,
): boolean {
  return readManagerEntityAllocationLeaseCurrent(manager, entity, lease) === true
}

export function readManagerEntityAllocationLeaseCurrent(
  manager: Manager,
  entity: Entity,
  lease: EntityAllocationLease,
): boolean | null {
  try {
    return planningNativeApply(nativeAllocationLeaseRead, manager, [entity, lease]) as boolean | null
  } catch {
    return null
  }
}

const nativeFixedEntityCurrent = Manager.prototype.isFixedEntityAllocationCurrent,
  nativeFixedPrototypeCurrent = Manager.prototype.isFixedPrototypeAllocationCurrent,
  nativeFixedEntityQuery = Manager.prototype.isFixedEntityAllocationCurrentCallbackFree,
  nativeFixedPrototypeQuery = Manager.prototype.isFixedPrototypeAllocationCurrentCallbackFree,
  fixedCurrentGlobal = globalThis,
  fixedCurrentObject = Object,
  fixedCurrentReflect = Reflect
function fixedCurrentOwn(value: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!allocationLeaseObject(value)) return undefined
  const descriptor = planningGetDescriptor(value, key)
  return descriptor && planningHasOwn(descriptor, 'value') ? descriptor : undefined
}
function fixedCurrentGlobals(): boolean {
  if (
    fixedCurrentOwn(fixedCurrentGlobal, 'Object')?.value !== fixedCurrentObject ||
    fixedCurrentOwn(fixedCurrentGlobal, 'Reflect')?.value !== fixedCurrentReflect ||
    fixedCurrentOwn(fixedCurrentObject, 'getOwnPropertyDescriptor')?.value !== planningGetDescriptor ||
    fixedCurrentOwn(fixedCurrentReflect, 'apply')?.value !== planningNativeApply
  )
    return false
  // Global lexical bindings are resolved only after descriptor-first admission.
  try {
    return Object === fixedCurrentObject && Reflect === fixedCurrentReflect
  } catch {
    return false
  }
}
export function isManagerFixedEntityAllocationCurrentCallbackFree(
  manager: Manager,
  method: unknown,
  entity: Entity,
): boolean {
  try {
    return planningNativeApply(nativeFixedEntityQuery, manager, [method, entity]) as boolean
  } catch {
    return false
  }
}
export function isManagerFixedPrototypeAllocationCurrentCallbackFree(
  manager: Manager,
  method: unknown,
  prototype: Prototype,
): boolean {
  try {
    return planningNativeApply(nativeFixedPrototypeQuery, manager, [method, prototype]) as boolean
  } catch {
    return false
  }
}

export function captureManagerPlanningAllocation(
  manager: Manager,
  actor: Entity,
  registry: ReadonlyMap<string, Entity>,
): EntityPlanningAllocationStamp {
  return planningNativeApply(capturePlanningAllocation, manager, [actor, registry])
}
export function captureManagerPlanningAllocationFromLease(
  manager: Manager,
  actor: Entity,
  registry: ReadonlyMap<string, Entity>,
  lease: EntityAllocationLease,
): EntityPlanningAllocationStamp {
  return planningNativeApply(capturePlanningAllocationFromLease, manager, [actor, registry, lease])
}
export function assertManagerPlanningAllocation(
  manager: Manager,
  stamp: EntityPlanningAllocationStamp,
  actor: Entity,
  registry: ReadonlyMap<string, Entity>,
): void {
  planningNativeApply(assertPlanningAllocation, manager, [stamp, actor, registry])
}
export function disposeManagerPlanningAllocation(manager: Manager, stamp: EntityPlanningAllocationStamp): void {
  planningNativeApply(disposePlanningAllocation, manager, [stamp])
}

const planningDocumentCapture = Manager.prototype.capturePlanningSourceDocument,
  planningDocumentRead = Manager.prototype.readPlanningSourceDocument,
  planningDocumentAssert = Manager.prototype.assertPlanningSourceDocument,
  planningDocumentDispose = Manager.prototype.disposePlanningSourceDocument
export function captureManagerPlanningSourceDocument(
  manager: Manager,
  actor: Entity,
): EntityPlanningSourceDocumentStamp {
  return planningDocumentCapture.call(manager, actor)
}
export function readManagerPlanningSourceDocument(
  manager: Manager,
  stamp: EntityPlanningSourceDocumentStamp,
  actor: Entity,
): string | null {
  return planningDocumentRead.call(manager, stamp, actor)
}
export function assertManagerPlanningSourceDocument(
  manager: Manager,
  stamp: EntityPlanningSourceDocumentStamp,
  actor: Entity,
): void {
  planningNativeApply(planningDocumentAssert, manager, [stamp, actor])
}
export function disposeManagerPlanningSourceDocument(manager: Manager, stamp: EntityPlanningSourceDocumentStamp): void {
  planningDocumentDispose.call(manager, stamp)
}

const planningSpatialCapture = Manager.prototype.capturePlanningSpatialAcquisition,
  planningSpatialAssert = Manager.prototype.assertPlanningSpatialAcquisition,
  planningSpatialDispose = Manager.prototype.disposePlanningSpatialAcquisition
export function captureManagerPlanningSpatialAcquisition(
  manager: Manager,
  acquisition: InitialSpatialAcquisition,
  recorder: InitialSpatialAcquisitionRecorder,
): EntityPlanningSpatialAcquisitionStamp {
  return planningSpatialCapture.call(manager, acquisition, recorder)
}
export function assertManagerPlanningSpatialAcquisition(
  manager: Manager,
  stamp: EntityPlanningSpatialAcquisitionStamp,
  acquisition: InitialSpatialAcquisition,
  recorder: InitialSpatialAcquisitionRecorder,
): void {
  planningSpatialAssert.call(manager, stamp, acquisition, recorder)
}
export function disposeManagerPlanningSpatialAcquisition(
  manager: Manager,
  stamp: EntityPlanningSpatialAcquisitionStamp,
): void {
  planningSpatialDispose.call(manager, stamp)
}

const spatialAllocationCapture = Manager.prototype.captureSpatialAllocation,
  spatialAllocationAssert = Manager.prototype.assertSpatialAllocation,
  spatialAllocationDispose = Manager.prototype.disposeSpatialAllocation
export function captureManagerSpatialAllocation(manager: Manager, actor: Entity): EntitySpatialAllocationStamp {
  return spatialApply(spatialAllocationCapture, manager, [actor])
}
export function assertManagerSpatialAllocation(
  manager: Manager,
  stamp: EntitySpatialAllocationStamp,
  actor: Entity,
): void {
  spatialApply(spatialAllocationAssert, manager, [stamp, actor])
}
export function disposeManagerSpatialAllocation(manager: Manager, stamp: EntitySpatialAllocationStamp): void {
  spatialApply(spatialAllocationDispose, manager, [stamp])
}

export function assertManagerPlanningAllocationLifetime(
  manager: Manager,
  stamp: EntityPlanningAllocationStamp,
  actor: Entity,
  registry: ReadonlyMap<string, Entity>,
): void {
  planningNativeApply(assertPlanningAllocationLifetime, manager, [stamp, actor, registry])
}

const planningCohortBegin = Manager.prototype.beginPlanningAllocationCohort,
  planningCohortInclude = Manager.prototype.includePlanningAllocationCohort,
  planningCohortSeal = Manager.prototype.sealPlanningAllocationCohort,
  planningCohortAssert = Manager.prototype.assertPlanningAllocationCohort,
  planningCohortDispose = Manager.prototype.disposePlanningAllocationCohort
export function beginManagerPlanningAllocationCohort(
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): EntityPlanningAllocationCohort {
  return planningNativeApply(planningCohortBegin, manager, [registry])
}
export function includeManagerPlanningAllocationCohort(
  manager: Manager,
  cap: EntityPlanningAllocationCohort,
  actor: Entity,
  lease: EntityAllocationLease,
): void {
  planningNativeApply(planningCohortInclude, manager, [cap, actor, lease])
}
export function sealManagerPlanningAllocationCohort(manager: Manager, cap: EntityPlanningAllocationCohort): void {
  planningNativeApply(planningCohortSeal, manager, [cap])
}
export function assertManagerPlanningAllocationCohort(
  manager: Manager,
  cap: EntityPlanningAllocationCohort,
  registry: ReadonlyMap<string, Entity>,
): void {
  planningNativeApply(planningCohortAssert, manager, [cap, registry])
}
export function disposeManagerPlanningAllocationCohort(manager: Manager, cap: EntityPlanningAllocationCohort): void {
  planningNativeApply(planningCohortDispose, manager, [cap])
}

const metadataSpatialOriginalAssert = Manager.prototype.assertInitialSpatialAcquisition,
  metadataSpatialInspect = Manager.prototype.isInitialSpatialMetadataCallbackFree
export function isManagerInitialSpatialMetadataCallbackFree(
  manager: Manager,
  assertion: unknown,
  acquisition: unknown,
): boolean {
  return planningNativeApply(metadataSpatialInspect, manager, [assertion, acquisition]) as boolean
}

const nativeRegistrationRead = Manager.prototype.readNativeRegistration,
  nativeRegistrationEntity = Manager.prototype.assertNativeRegistrationEntity
/** Callback-free exact native registration lifetime only; no Source lineage grant. */
export function readManagerNativeRegistration(
  manager: Manager,
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
): ManagerNativeRegistration {
  return registrationApply(nativeRegistrationRead, manager, [registration, registry])
}
export function readManagerNativeRegistrationPhase(
  manager: Manager,
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
): ManagerNativeRegistrationPhase {
  return readManagerNativeRegistration(manager, registration, registry).phase
}
export function assertManagerNativeRegistrationEntity(
  manager: Manager,
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
  entity: Entity,
): void {
  registrationApply(nativeRegistrationEntity, manager, [registration, registry, entity])
}

// The native semantic role admits the exact consumed original check path. All
// original guard bodies/order still execute; unknown dispatch refuses first.
const nativeRegistrationPreflight = Manager.prototype.reviewNativeRegistrationPreflight,
  nativeRegistrationHost = Manager.prototype['assertStagingHost'],
  registrationGlobal = globalThis,
  registrationObject = Object,
  registrationReflect = Reflect,
  registrationOwnKeys = Reflect.ownKeys,
  registrationPrototype = Object.getPrototypeOf,
  registrationIsArray = Array.isArray,
  registrationArrayPrototype = Array.prototype,
  registrationMapPrototype = Map.prototype,
  registrationObjectPrototype = Object.prototype,
  registrationIterator = Symbol.iterator,
  registrationArrayIterator = Array.prototype[Symbol.iterator],
  registrationArraySome = Array.prototype.some,
  registrationArrayEvery = Array.prototype.every,
  registrationArrayMap = Array.prototype.map,
  registrationMapIterator = Map.prototype[Symbol.iterator],
  registrationMapIteratorPrototype = Object.getPrototypeOf(new Map().entries()),
  registrationMapNext = Object.getPrototypeOf(new Map().entries()).next,
  registrationArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  registrationArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  registrationRawTarget = Prototype.componentStructureTarget,
  nativeRegistrationGuards = new RegistrationWeakMap<Function, unknown>()
function registrationPlain(value: unknown): asserts value is object {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || registrationIsProxy(value))
    throw new Error('Native registration ordinary DATA object required')
}
function registrationMember(value: object, key: PropertyKey): unknown {
  let current: object | null = value
  for (let depth = 0; current && depth < 32; depth++) {
    registrationPlain(current)
    const descriptor = registrationDescriptor(current, key)
    if (descriptor) {
      if (!registrationOwn(descriptor, 'value')) throw new Error('Native registration member accessor is unsupported')
      return descriptor.value
    }
    current = registrationPrototype(current)
  }
  if (current) throw new Error('Native registration prototype bound')
  return undefined
}
function registrationField(value: object, key: PropertyKey): unknown {
  let current: object | undefined = value
  for (let depth = 0; current && depth < 32; depth++) {
    if (registrationIsProxy(current)) {
      const target = registrationApply(registrationRawTarget, Prototype, [current]) as object | null
      if (!target || registrationIsProxy(target)) throw new Error('Native registration unbranded component Proxy')
      const result = registrationMember(target, key)
      if (result !== undefined) return result
      const alias = registrationMember(target, '_prototype')
      if (alias === undefined || alias === null) return undefined
      if (typeof alias !== 'object') throw new Error('Native registration component alias DATA required')
      current = alias
      continue
    }
    return registrationMember(current, key)
  }
  throw new Error('Native registration component alias bound')
}
function registrationArray(value: unknown): readonly unknown[] {
  registrationPlain(value)
  if (
    !registrationIsArray(value) ||
    registrationPrototype(value) !== registrationArrayPrototype ||
    registrationMember(value, registrationIterator) !== registrationArrayIterator ||
    registrationMember(value, 'some') !== registrationArraySome ||
    registrationMember(value, 'every') !== registrationArrayEvery ||
    registrationMember(value, 'map') !== registrationArrayMap
  )
    throw new Error('Native registration array dispatch changed')
  const size = registrationData(value, 'length')
  if (typeof size !== 'number' || size < 0 || size > 200000) throw new Error('Native registration array bound')
  for (let index = 0; index < size; index++) registrationData(value, index)
  return value
}
function registrationMap(value: ReadonlyMap<unknown, unknown>): number {
  registrationPlain(value)
  const owned = readOwnedRegistryGenerationMetadata(value)
  if (owned) {
    if (owned.size > 200000) throw new Error('Native registration Map bound')
    return owned.size
  }
  const size = registryMapSize(value) as number
  if (
    size > 200000 ||
    registrationPrototype(value) !== registrationMapPrototype ||
    registrationMember(value, 'get') !== registrationMapGet ||
    registrationMember(value, registrationIterator) !== registrationMapIterator ||
    registrationDescriptor(value, 'size')
  )
    throw new Error('Native registration Map dispatch changed')
  return size
}
function registrationDescriptorData(value: unknown): void {
  registrationPlain(value)
  const keys = registrationOwnKeys(value)
  for (let index = 0; index < keys.length; index++) registrationData(value, keys[index]!)
  if (registrationPrototype(value) !== registrationObjectPrototype)
    throw new Error('Native registration descriptor prototype changed')
}
function registrationAdmitGuard(guard: unknown): void {
  if (typeof guard !== 'function') throw new Error('Native registration guard provenance missing')
  const row = registrationApply(registrationWeakGet, nativeRegistrationGuards, [guard]) as
    | {
        kind: string
        map?: ReadonlyMap<unknown, unknown>
        token?: OwnedRegistryGenerationToken
        entries?: unknown[]
        array?: unknown[]
        keys?: unknown[]
        descriptors?: unknown[]
        manager?: Manager
        groups?: object
      }
    | undefined
  if (!row) throw new Error('Native registration guard provenance missing')
  if (row.kind === 'owned-registry') {
    assertOwnedRegistryGeneration(row.token!, row.map!)
    registrationMap(row.map!)
  } else if (row.kind === 'map') {
    registrationMap(row.map!)
    const entries = registrationArray(row.entries!)
    for (let index = 0; index < entries.length; index++)
      if (registrationArray(entries[index]).length !== 2)
        throw new Error('Native registration Map snapshot tuple changed')
  } else if (row.kind === 'array') {
    registrationArray(row.array!)
    const keys = registrationArray(row.keys!),
      descriptors = registrationArray(row.descriptors!)
    if (keys.length !== descriptors.length) throw new Error('Native registration array snapshot changed')
    for (let index = 0; index < descriptors.length; index++) {
      if (typeof keys[index] !== 'string' && typeof keys[index] !== 'symbol')
        throw new Error('Native registration primitive array key required')
      if (descriptors[index] !== undefined) registrationDescriptorData(descriptors[index])
    }
  } else if (row.kind === 'group') registrationData(row.manager!, 'groups')
  else throw new Error('Native registration unknown guard')
}
function registrationAdmitGlobals(): void {
  // Descriptor fields missing from a DATA descriptor must not dispatch inherited
  // accessors during the actual existing sameDescriptor comparison.
  const descriptorKeys = ['value', 'get', 'set', 'writable', 'configurable', 'enumerable']
  for (let index = 0; index < descriptorKeys.length; index++)
    if (registrationDescriptor(registrationObjectPrototype, descriptorKeys[index]!))
      throw new Error('Native registration descriptor inheritance changed')
  if (
    registrationData(registrationGlobal, 'Object') !== registrationObject ||
    registrationData(registrationGlobal, 'Reflect') !== registrationReflect ||
    Object !== registrationObject ||
    Reflect !== registrationReflect ||
    registrationMember(registrationObject, 'getOwnPropertyDescriptor') !== registrationDescriptor ||
    registrationMember(registrationReflect, 'ownKeys') !== registrationOwnKeys ||
    registrationMember(registrationReflect, 'get') !== nativeRegistrationReflectGet ||
    registrationPrototype(registrationObjectPrototype) !== null ||
    registrationDescriptor(registrationMapPrototype, 'size')?.get !== registrationMapSize ||
    registrationDescriptor(registrationMapIteratorPrototype, 'next')?.value !== registrationMapNext ||
    registrationDescriptor(registrationArrayIteratorPrototype, 'next')?.value !== registrationArrayNext ||
    registrationMember(registrationMapIteratorPrototype, 'return') !== undefined ||
    registrationMember(registrationArrayIteratorPrototype, 'return') !== undefined
  )
    throw new Error('Native registration intrinsic dispatch changed')
}
function registrationObserved(review: <T>(body: () => T) => T, body: () => void): void {
  let operation: (() => void) | undefined = body,
    active = true,
    called = false,
    duplicate = false,
    failed = false,
    fault: unknown
  try {
    review(() => {
      if (!active || called) {
        duplicate = true
        throw new Error('Native registration review must execute exactly once synchronously')
      }
      called = true
      try {
        operation!()
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    })
    if (!called || duplicate) throw new Error('Native registration review must execute exactly once synchronously')
    if (failed) throw fault
  } finally {
    active = false
    operation = undefined
    fault = undefined
  }
}
const nativeRegistrationReflectGet = Reflect.get
export function reviewManagerNativeRegistrationPreflight(
  manager: Manager,
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
  review: <T>(body: () => T) => T,
): void {
  registrationApply(nativeRegistrationPreflight, manager, [registration, registry, review])
}

// Server-only invocation-time builtin acquisition; shared renderer evaluation
// has no eager node:util access. No caller supplies a classifier callback.
let nativeRegistrationProxyCheck: ((value: unknown) => boolean) | undefined
// Capture optional Node process metadata only. Shared renderer evaluation
// acquires no builtin module and invokes no classifier/getBuiltinModule.
const registrationBuiltinGlobal = globalThis,
  registrationBuiltinProcessDescriptor = registrationDescriptor(registrationBuiltinGlobal, 'process'),
  registrationBuiltinProcessCapture = (() => {
    try {
      const descriptor = registrationBuiltinProcessDescriptor
      if (!descriptor) return undefined
      const value = process
      if (!value || typeof value !== 'object') return undefined
      const method = registrationDescriptor(value, 'getBuiltinModule')
      return method && registrationOwn(method, 'value') && typeof method.value === 'function'
        ? { process: value, method: method.value }
        : undefined
    } catch {
      return undefined
    }
  })()
function registrationBuiltinProxyCheck(): ((value: unknown) => boolean) | undefined {
  try {
    const saved = registrationBuiltinProcessDescriptor,
      current = registrationDescriptor(registrationBuiltinGlobal, 'process'),
      capture = registrationBuiltinProcessCapture
    if (
      !saved ||
      !current ||
      !capture ||
      saved.enumerable !== current.enumerable ||
      saved.configurable !== current.configurable
    )
      return undefined
    const data = registrationOwn(saved, 'value')
    if (
      data !== registrationOwn(current, 'value') ||
      (data
        ? saved.value !== current.value || saved.writable !== current.writable
        : saved.get !== current.get || saved.set !== current.set)
    )
      return undefined
    // Resolve the actual global only after its captured descriptor still matches.
    if (process !== capture.process) return undefined
    const method = registrationDescriptor(capture.process, 'getBuiltinModule')
    if (!method || !registrationOwn(method, 'value') || method.value !== capture.method) return undefined
    const canonicalTypes = registrationApply(capture.method, capture.process, ['node:util/types']) as
        | object
        | undefined,
      util = registrationApply(capture.method, capture.process, ['node:util']) as object | undefined
    if (!canonicalTypes || !util || typeof canonicalTypes !== 'object' || typeof util !== 'object') return undefined
    // Both returned namespaces are canonical ordinary builtin exports. Compare
    // the public alias BEFORE inspecting it; an alias Proxy is never dispatched.
    const types = registrationDescriptor(util, 'types')
    if (!types || !registrationOwn(types, 'value') || types.value !== canonicalTypes) return undefined
    const classifier = registrationDescriptor(canonicalTypes, 'isProxy')
    return classifier && registrationOwn(classifier, 'value') && typeof classifier.value === 'function'
      ? classifier.value
      : undefined
  } catch {
    return undefined
  }
}
function registrationIsProxy(value: unknown): boolean {
  if (!nativeRegistrationProxyCheck) {
    const builtin = registrationBuiltinProxyCheck()
    if (builtin) nativeRegistrationProxyCheck = builtin
    else {
      const util = require('node:util') as typeof import('node:util'),
        types = registrationDescriptor(util, 'types'),
        method = types && registrationOwn(types, 'value') && registrationDescriptor(types.value, 'isProxy')
      if (!method || !registrationOwn(method, 'value') || typeof method.value !== 'function')
        throw new Error('Native registration Proxy classifier unavailable')
      nativeRegistrationProxyCheck = method.value
    }
  }
  return nativeRegistrationProxyCheck!(value)
}

/** Module-private cached classifier identity only. No inspected callback is
 * invoked and no Node builtin is acquired. A caller must independently know
 * its expected function; this comparison grants no purity or lifetime. */
export function isManagerNativeRegistrationProxyCheckCurrent(expected: unknown): boolean {
  return nativeRegistrationProxyCheck !== undefined && nativeRegistrationProxyCheck === expected
}

/** Fresh cold/warm classifier source identity. This acquires canonical Node
 * namespaces only through a still-pinned builtin API, never warms the cache
 * or invokes the expected/classifier function. Unrecognized hosts decline. */
export function matchesManagerNativeRegistrationProxyCheck(expected: unknown): boolean {
  if (nativeRegistrationProxyCheck !== undefined) return nativeRegistrationProxyCheck === expected
  if (typeof expected !== 'function') return false
  const builtin = registrationBuiltinProxyCheck()
  return builtin !== undefined && builtin === expected
}
