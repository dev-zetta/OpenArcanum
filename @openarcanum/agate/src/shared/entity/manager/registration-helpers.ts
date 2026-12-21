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

import type Manager from '../Manager'
import {
  MAX_PLANNING_ALLOCATION_COHORTS,
  PlanningAllocationWeakMap,
  RegistrationWeakMap,
  RegistrationWeakRef,
  SpatialWeakRef,
  allocationMapDelete,
  allocationMapGet,
  allocationMapSize,
  arrayGuard,
  discardPoolAllocation,
  managerRegistryIs,
  managerRegistryValue,
  mapGuard,
  metadataSpatialAdd,
  metadataSpatialHas,
  metadataSpatialPrototype,
  metadataSpatialWeakMapPrototype,
  metadataSpatialWeakSet,
  nativeRegistrationHistories,
  planningAllocationFreeze,
  planningAllocationIsFrozen,
  planningAllocationPrototype,
  planningAllocationWeakRef,
  planningCohortList,
  planningCohortMapForEach,
  planningCohortSetPrototypeOf,
  planningGetDescriptor,
  planningHasOwn,
  planningNativeApply,
  planningWeakDelete,
  planningWeakDeref,
  planningWeakGet,
  planningWeakRefPrototype,
  planningWeakSet,
  registrationApply,
  registrationData,
  registrationDeref,
  registrationDescriptor,
  registrationFreeze,
  registrationMapForEach,
  registrationMapGet,
  registrationMapSize,
  registrationOwn,
  registrationOwnedProperty,
  registrationRegistrySize,
  registrationWeakGet,
  registrationWeakSet,
  sameDescriptor,
  setRegistrationPhase,
  spatialApply,
  spatialDeref,
  spatialFreeze,
  spatialWeakDelete,
  spatialWeakGet,
  spatialWeakSet,
  type ComponentAcquisition,
  type ComponentToken,
  type EntityAllocationLease,
  type EntityGroup,
  type EntityPlanningAllocationCohort,
  type EntityPlanningAllocationStamp,
  type EntityPlanningSourceDocumentStamp,
  type EntityPlanningSpatialAcquisitionStamp,
  type EntitySpatialAllocationStamp,
  type FixedEntityAllocation,
  type FixedPrototypeAllocation,
  type InitialSpatialAcquisition,
  type InitialSpatialAcquisitionRecorder,
  type ManagerNativeRegistration,
  type ManagerNativeRegistrationPhase,
  type NativeRegistrationBinding,
  type NativeRegistrationHistory,
  type NativeRegistrationMember,
  type PlanningAllocationCohort,
  type PlanningAllocationLease,
  type PlanningAllocationStamp,
  type PlanningSourceDocumentStamp,
  type PlanningSpatialAcquisitionStamp,
  type RegistrationLifetime,
  type RegistrationWrite,
  type SpatialAllocationStamp,
  type StagedEntityAllocation,
  type StagedEntityRecord,
  type StagedEntityRegistration,
  type StagedEntityRetirement,
} from './allocation-types'

export let nativeRegistrationHost!: typeof Manager.prototype['assertStagingHost']
export function bindManagerPrototype(ctor: typeof Manager): void {
  nativeRegistrationHost = ctor.prototype['assertStagingHost']
  capturePlanningAllocation = ctor.prototype.capturePlanningAllocation
  assertPlanningAllocation = ctor.prototype.assertPlanningAllocation
  disposePlanningAllocation = ctor.prototype.disposePlanningAllocation
  capturePlanningAllocationFromLease = ctor.prototype.capturePlanningAllocationFromLease
  assertPlanningAllocationLifetime = ctor.prototype.assertPlanningAllocationLifetime
  nativeEntityAllocationCapture = ctor.prototype.captureEntityAllocation
  nativeAllocationLeaseRead = ctor.prototype.readEntityAllocationLeaseCurrent
  nativeFixedEntityCurrent = ctor.prototype.isFixedEntityAllocationCurrent
  nativeFixedPrototypeCurrent = ctor.prototype.isFixedPrototypeAllocationCurrent
  nativeFixedEntityQuery = ctor.prototype.isFixedEntityAllocationCurrentCallbackFree
  nativeFixedPrototypeQuery = ctor.prototype.isFixedPrototypeAllocationCurrentCallbackFree
  planningDocumentCapture = ctor.prototype.capturePlanningSourceDocument
  planningDocumentRead = ctor.prototype.readPlanningSourceDocument
  planningDocumentAssert = ctor.prototype.assertPlanningSourceDocument
  planningDocumentDispose = ctor.prototype.disposePlanningSourceDocument
  planningSpatialCapture = ctor.prototype.capturePlanningSpatialAcquisition
  planningSpatialAssert = ctor.prototype.assertPlanningSpatialAcquisition
  planningSpatialDispose = ctor.prototype.disposePlanningSpatialAcquisition
  spatialAllocationCapture = ctor.prototype.captureSpatialAllocation
  spatialAllocationAssert = ctor.prototype.assertSpatialAllocation
  spatialAllocationDispose = ctor.prototype.disposeSpatialAllocation
  planningCohortBegin = ctor.prototype.beginPlanningAllocationCohort
  planningCohortInclude = ctor.prototype.includePlanningAllocationCohort
  planningCohortSeal = ctor.prototype.sealPlanningAllocationCohort
  planningCohortAssert = ctor.prototype.assertPlanningAllocationCohort
  planningCohortDispose = ctor.prototype.disposePlanningAllocationCohort
  metadataSpatialOriginalAssert = ctor.prototype.assertInitialSpatialAcquisition
  metadataSpatialInspect = ctor.prototype.isInitialSpatialMetadataCallbackFree
  nativeRegistrationRead = ctor.prototype.readNativeRegistration
  nativeRegistrationEntity = ctor.prototype.assertNativeRegistrationEntity
  nativeRegistrationPreflight = ctor.prototype.reviewNativeRegistrationPreflight
}


export let capturePlanningAllocation!: typeof Manager.prototype.capturePlanningAllocation
export let assertPlanningAllocation!: typeof Manager.prototype.assertPlanningAllocation
export let disposePlanningAllocation!: typeof Manager.prototype.disposePlanningAllocation
export let capturePlanningAllocationFromLease!: typeof Manager.prototype.capturePlanningAllocationFromLease
export let assertPlanningAllocationLifetime!: typeof Manager.prototype.assertPlanningAllocationLifetime
export let nativeEntityAllocationCapture!: typeof Manager.prototype.captureEntityAllocation
export let nativeAllocationLeaseRead!: typeof Manager.prototype.readEntityAllocationLeaseCurrent
/** Inspection only. No inspected getter/method executes and no verdict is retained. */
export function allocationLeaseObject(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function') && !registrationIsProxy(value)
}
export function allocationLeaseData(value: unknown, key: PropertyKey): PropertyDescriptor | undefined {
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

export let nativeFixedEntityCurrent!: typeof Manager.prototype.isFixedEntityAllocationCurrent
export let nativeFixedPrototypeCurrent!: typeof Manager.prototype.isFixedPrototypeAllocationCurrent
export let nativeFixedEntityQuery!: typeof Manager.prototype.isFixedEntityAllocationCurrentCallbackFree
export let nativeFixedPrototypeQuery!: typeof Manager.prototype.isFixedPrototypeAllocationCurrentCallbackFree
export const fixedCurrentGlobal = globalThis,
  fixedCurrentObject = Object,
  fixedCurrentReflect = Reflect
export function fixedCurrentOwn(value: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!allocationLeaseObject(value)) return undefined
  const descriptor = planningGetDescriptor(value, key)
  return descriptor && planningHasOwn(descriptor, 'value') ? descriptor : undefined
}
export function fixedCurrentGlobals(): boolean {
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

export let planningDocumentCapture!: typeof Manager.prototype.capturePlanningSourceDocument
export let planningDocumentRead!: typeof Manager.prototype.readPlanningSourceDocument
export let planningDocumentAssert!: typeof Manager.prototype.assertPlanningSourceDocument
export let planningDocumentDispose!: typeof Manager.prototype.disposePlanningSourceDocument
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

export let planningSpatialCapture!: typeof Manager.prototype.capturePlanningSpatialAcquisition
export let planningSpatialAssert!: typeof Manager.prototype.assertPlanningSpatialAcquisition
export let planningSpatialDispose!: typeof Manager.prototype.disposePlanningSpatialAcquisition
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

export let spatialAllocationCapture!: typeof Manager.prototype.captureSpatialAllocation
export let spatialAllocationAssert!: typeof Manager.prototype.assertSpatialAllocation
export let spatialAllocationDispose!: typeof Manager.prototype.disposeSpatialAllocation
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

export let planningCohortBegin!: typeof Manager.prototype.beginPlanningAllocationCohort
export let planningCohortInclude!: typeof Manager.prototype.includePlanningAllocationCohort
export let planningCohortSeal!: typeof Manager.prototype.sealPlanningAllocationCohort
export let planningCohortAssert!: typeof Manager.prototype.assertPlanningAllocationCohort
export let planningCohortDispose!: typeof Manager.prototype.disposePlanningAllocationCohort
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

export let metadataSpatialOriginalAssert!: typeof Manager.prototype.assertInitialSpatialAcquisition
export let metadataSpatialInspect!: typeof Manager.prototype.isInitialSpatialMetadataCallbackFree
export function isManagerInitialSpatialMetadataCallbackFree(
  manager: Manager,
  assertion: unknown,
  acquisition: unknown,
): boolean {
  return planningNativeApply(metadataSpatialInspect, manager, [assertion, acquisition]) as boolean
}

export let nativeRegistrationRead!: typeof Manager.prototype.readNativeRegistration
export let nativeRegistrationEntity!: typeof Manager.prototype.assertNativeRegistrationEntity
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
export let nativeRegistrationPreflight!: typeof Manager.prototype.reviewNativeRegistrationPreflight
export const registrationGlobal = globalThis,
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
export function registrationPlain(value: unknown): asserts value is object {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || registrationIsProxy(value))
    throw new Error('Native registration ordinary DATA object required')
}
export function registrationMember(value: object, key: PropertyKey): unknown {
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
export function registrationField(value: object, key: PropertyKey): unknown {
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
export function registrationArray(value: unknown): readonly unknown[] {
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
export function registrationMap(value: ReadonlyMap<unknown, unknown>): number {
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
export function registrationDescriptorData(value: unknown): void {
  registrationPlain(value)
  const keys = registrationOwnKeys(value)
  for (let index = 0; index < keys.length; index++) registrationData(value, keys[index]!)
  if (registrationPrototype(value) !== registrationObjectPrototype)
    throw new Error('Native registration descriptor prototype changed')
}
export function registrationAdmitGuard(guard: unknown): void {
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
export function registrationAdmitGlobals(): void {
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
export function registrationObserved(review: <T>(body: () => T) => T, body: () => void): void {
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
export const nativeRegistrationReflectGet = Reflect.get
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
export let nativeRegistrationProxyCheck: ((value: unknown) => boolean) | undefined
// Capture optional Node process metadata only. Shared renderer evaluation
// acquires no builtin module and invokes no classifier/getBuiltinModule.
export const registrationBuiltinGlobal = globalThis,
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
export function registrationBuiltinProxyCheck(): ((value: unknown) => boolean) | undefined {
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
export function registrationIsProxy(value: unknown): boolean {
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
