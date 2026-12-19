// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import Entity, { type ComponentConstructor } from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Manager, {
  isManagerFixedEntityAllocationCurrentCallbackFree,
  isManagerFixedPrototypeAllocationCurrentCallbackFree,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import Components from '../../shared/entity/components'
import Utils from '../../shared/misc/Utils'
import GameMap from '../../shared/map/GameMap'
import type { AuthorityMap } from './AuthorityTypes'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataWeakMap,
  callbackFreeMetadataWeakRef,
  callbackFreeMetadataCall,
  callbackFreeMetadataUnavailable,
} from './AuthorityCallbackFreeMetadata'

/** Server-internal immutable allocation shape. This is neither source lineage
 * nor a stored successful world review. Maps, membership and lifetime stay fresh. */
export interface AuthorityFixedAllocationStructure {
  readonly profile: 'authority-fixed-allocation-structure-v1'
  readonly version: 1
}
interface NameRow {
  readonly token: ComponentConstructor
  readonly name: string
  readonly className: string
}
interface Binding {
  readonly manager: WeakRef<Manager>
  readonly entity: WeakRef<Entity>
  readonly prototype: WeakRef<Prototype>
  readonly id: string
  readonly sourcePath: string
  readonly prototypeId: number
  readonly lease: EntityAllocationLease
  readonly names: readonly NameRow[]
}
interface Lock {
  readonly target: object
  readonly key: PropertyKey
  readonly value: unknown
  readonly before: PropertyDescriptor | undefined
  readonly writable: boolean
}
const bindings = new WeakMap<AuthorityFixedAllocationStructure, Binding>()
const byEntity = new WeakMap<Entity, AuthorityFixedAllocationStructure>()
const componentTarget = Prototype.componentStructureTarget
const assertFixed = Manager.prototype.assertFixedEntityAllocation
const captureFixed = Manager.prototype.captureFixedEntityAllocation
const assertFixedPrototype = Manager.prototype.assertFixedPrototypeAllocation
const captureFixedPrototype = Manager.prototype.captureFixedPrototypeAllocation
const prototypeCurrent = Manager.prototype.isFixedPrototypeAllocationCurrent
const allocationCurrent = Manager.prototype.isFixedEntityAllocationCurrent
const captureRegistryCheck = Manager.prototype.captureFixedEntityRegistryCheck
const captureRosterRegistryCheck = Manager.prototype.captureFixedRosterRegistryCheck
const fixedMetadataProxy = types.isProxy,
  fixedMetadataWeakMap = types.isWeakMap,
  fixedMetadataOwn = callbackFreeMetadataOwn,
  fixedMetadataMapRead = callbackFreeMetadataWeakMap,
  fixedMetadataRefRead = callbackFreeMetadataWeakRef,
  fixedMetadataCall = callbackFreeMetadataCall,
  fixedMetadataEntityCurrent = isManagerFixedEntityAllocationCurrentCallbackFree,
  fixedMetadataPrototypeCurrent = isManagerFixedPrototypeAllocationCurrentCallbackFree
const fixedOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  fixedOwnedRegistryGet = registryMapGet
const mapGet = Map.prototype.get
const mapManagerGetter = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
const componentName = Entity.componentToName
const camelCase = Utils.camelCase
const defaultCamelCaseOwner = Object.getPrototypeOf(Utils) as object
const canonical = new Map<ComponentConstructor, string>(
  Object.entries(Components).map(([name, token]) => [token, name] as const),
)
const fail = (detail: string): never => {
  throw new Error(`Fixed allocation structure: ${detail}`)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(object: object, key: PropertyKey): PropertyDescriptor | undefined {
  check(!types.isProxy(object), 'unknown proxy in structural target')
  const descriptor = Object.getOwnPropertyDescriptor(object, key)
  check(!descriptor || Object.hasOwn(descriptor, 'value'), 'structural accessor is unsupported')
  return descriptor
}
/** No caller getter/Proxy is invoked while building or checking the lock plan. */
function inheritedData(object: object, key: PropertyKey): unknown {
  const seen = new Set<object>()
  let current: object | null = object
  for (let count = 0; current && count < 64; count++) {
    check(!seen.has(current), 'cyclic JavaScript structural prototype')
    seen.add(current)
    const descriptor = data(current, key)
    if (descriptor) return descriptor.value
    current = Object.getPrototypeOf(current) as object | null
  }
  check(current === null, 'structural JavaScript prototype bound')
  return undefined
}
function rawComponent(value: unknown): object {
  check(!!value && typeof value === 'object', 'component object required')
  const raw = componentTarget.call(Prototype, value as object)
  check(raw === null ? !types.isProxy(value) : !types.isProxy(raw), 'unrecognized component proxy')
  return raw ?? (value as object)
}
function resolvedBase(value: object, key: 'type' | 'prototype'): unknown {
  const seen = new Set<object>()
  let current: object | undefined = value
  for (let count = 0; current && count < 64; count++) {
    const target = rawComponent(current)
    check(!seen.has(target), 'cyclic component structural prototype')
    seen.add(target)
    const own = inheritedData(target, key)
    if (own !== undefined) return own
    const alias = inheritedData(target, '_prototype')
    check(alias === undefined || (!!alias && typeof alias === 'object'), 'invalid component structural prototype')
    current = alias as object | undefined
  }
  check(current === undefined, 'component structural prototype bound')
  return undefined
}
function nativeMapGet(map: unknown, key: unknown): unknown {
  if (fixedOwnedRegistryMetadata(map)) return fixedOwnedRegistryGet(map as ReadonlyMap<unknown, unknown>, key)
  check(types.isMap(map) && !types.isProxy(map), 'native canonical Map required')
  return Reflect.apply(mapGet, map, [key])
}
function prototypeMap(manager: Manager): unknown {
  return data(manager, 'prototypes')?.value
}
/** Preserve the real GameMap inherited getter without invoking a caller-owned
 * getter. Plain owned fixtures may instead expose an own DATA manager slot. */
function mapManager(map: object): unknown {
  const own = data(map, 'entityManager')
  if (own) return own.value
  check(map instanceof GameMap, 'canonical map manager is unavailable')
  let prototype: object | null = Object.getPrototypeOf(map) as object | null
  let getter: PropertyDescriptor | undefined
  for (let count = 0; prototype && count < 64; count++) {
    check(!types.isProxy(prototype), 'unknown map JavaScript prototype proxy')
    getter = Object.getOwnPropertyDescriptor(prototype, 'entityManager')
    if (getter) break
    prototype = Object.getPrototypeOf(prototype) as object | null
  }
  check(getter && getter.get === mapManagerGetter && getter.set === undefined, 'canonical map manager getter changed')
  const world = data(map, 'world')?.value
  check(world && typeof world === 'object' && !types.isProxy(world), 'canonical map world DATA required')
  return data(world, 'entityManager')?.value
}
function sameDescriptor(left: PropertyDescriptor | undefined, right: PropertyDescriptor | undefined): boolean {
  return left === undefined
    ? right === undefined
    : !!right &&
        Object.hasOwn(right, 'value') &&
        Object.is(left.value, right.value) &&
        left.writable === right.writable &&
        left.enumerable === right.enumerable &&
        left.configurable === right.configurable
}
function scope(value: AuthorityFixedAllocationStructure): Binding {
  const binding = bindings.get(value)
  check(binding, 'forged or copied proof')
  return binding
}
function camelCaseCurrent(): boolean {
  // The inherited Lodash property is an own data slot on Utils's usual parent.
  // Recheck both slots live, using the general traversal for other layouts.
  if (!Object.getOwnPropertyDescriptor(Utils, 'camelCase') && Object.getPrototypeOf(Utils) === defaultCamelCaseOwner) {
    const descriptor = data(defaultCamelCaseOwner, 'camelCase')
    if (descriptor) return descriptor.value === camelCase
  }
  return inheritedData(Utils, 'camelCase') === camelCase
}
const canonicalNameRows: readonly NameRow[] = Object.freeze(
  [...canonical.entries()].map(([token, name]) => ({
    token,
    name,
    className: (data(token, 'name')?.value as string | undefined) ?? token.name,
  })),
)
export function assertAllCanonicalComponentNamesCurrent(): void {
  namesCurrent(canonicalNameRows)
}
function namesCurrent(names: readonly NameRow[]): void {
  check(
    Object.getOwnPropertyDescriptor(Entity, 'componentToName')?.value === componentName && camelCaseCurrent(),
    'component-name selector changed',
  )
  for (let i = 0; i < names.length; i++) {
    const { token, name: expectedName, className: expectedClassName } = names[i]!
    const name = Object.getOwnPropertyDescriptor(token, 'componentName'),
      className = Object.getOwnPropertyDescriptor(token, 'name')
    check(
      name &&
        Object.hasOwn(name, 'value') &&
        name.value === expectedName &&
        className &&
        Object.hasOwn(className, 'value') &&
        className.value === expectedClassName,
      'component token name changed',
    )
  }
}

/** Obtain only an already protected allocation. No DTO or instance shadow can
 * mint this proof, and the result retains no strong world/component graph. */
export function getFixedAllocationStructure(
  manager: Manager,
  entity: Entity,
): AuthorityFixedAllocationStructure | null {
  const value = byEntity.get(entity),
    binding = value && bindings.get(value)
  return binding && binding.manager.deref() === manager && binding.entity.deref() === entity ? value! : null
}

/** Initial registered allocations only. All descriptor/freeze operations are
 * planned before the first irreversible write; genuine Manager provenance is
 * checked before that plan is committed and reserved for no-repool afterward. */
export function captureFixedAllocationStructure(manager: Manager, entity: Entity): AuthorityFixedAllocationStructure {
  check(
    manager instanceof Manager && !types.isProxy(manager) && entity instanceof Entity && !types.isProxy(entity),
    'genuine unproxied allocation required',
  )
  assertFixed.call(manager, entity)
  const existing = getFixedAllocationStructure(manager, entity)
  if (existing) {
    namesCurrent(scope(existing).names)
    return existing
  }
  const id = data(entity, 'id')?.value,
    sourcePath = data(entity, 'sourcePath')?.value,
    base = data(entity, 'base')?.value
  check(
    data(entity, 'manager')?.value === manager &&
      typeof id === 'string' &&
      id.length > 0 &&
      typeof sourcePath === 'string' &&
      sourcePath.length > 0,
    'registered identity DATA required',
  )
  const type = resolvedBase(rawComponent(base), 'type'),
    prototypeId = resolvedBase(rawComponent(base), 'prototype')
  check(
    typeof type === 'string' && typeof prototypeId === 'number' && Number.isSafeInteger(prototypeId),
    'Base type/prototype required',
  )
  const prototype = nativeMapGet(prototypeMap(manager), String(prototypeId))
  check(
    prototype instanceof Prototype && !types.isProxy(prototype) && inheritedData(prototype, 'manager') === manager,
    'canonical prototype required',
  )
  const prototypeBase = inheritedData(prototype, 'base')
  check(resolvedBase(rawComponent(prototypeBase), 'prototype') === prototypeId, 'canonical numeric prototype changed')
  assertFixedPrototype.call(manager, prototype)
  const locks: Lock[] = [],
    targets = new Map<object, Map<PropertyKey, Lock>>(),
    arrays = new Map<ComponentConstructor[], readonly ComponentConstructor[]>(),
    resolutions: {
      readonly target: object
      readonly key: PropertyKey
      readonly value: unknown
      readonly base: boolean
    }[] = [],
    nameRows = new Map<ComponentConstructor, NameRow>(),
    visitedComponents = new Set<object>()
  const lock = (target: object, key: PropertyKey, value: unknown, materialize = false, writable = false) => {
    const before = data(target, key)
    check(
      before
        ? Object.is(before.value, value) || (materialize && before.value === undefined)
        : Object.isExtensible(target),
      'structural slot cannot be materialized',
    )
    check(
      !before || before.configurable === true || before.writable === true || Object.is(before.value, value),
      'immutable structural slot differs',
    )
    let fields = targets.get(target)
    if (!fields) {
      fields = new Map()
      targets.set(target, fields)
    }
    const previous = fields.get(key)
    if (previous) {
      check(Object.is(previous.value, value) && previous.writable === writable, 'conflicting structural plan')
      return
    }
    const row = { target, key, value, before, writable }
    fields.set(key, row)
    locks.push(row)
    if (materialize) resolutions.push({ target, key, value, base: key === 'type' || key === 'prototype' })
  }
  const component = (value: unknown, baseFields = false) => {
    const target = rawComponent(value)
    if (baseFields) {
      lock(target, 'type', resolvedBase(target, 'type'), true)
      lock(target, 'prototype', resolvedBase(target, 'prototype'), true)
    }
    if (visitedComponents.has(target)) return
    check(visitedComponents.size < 1024, 'component alias bound')
    visitedComponents.add(target)
    const alias = inheritedData(target, '_prototype'),
      owner = inheritedData(target, 'entity')
    check(alias === undefined || (!!alias && typeof alias === 'object'), 'component alias required')
    lock(target, '_prototype', alias, true)
    lock(target, 'entity', owner, true)
    if (alias) component(alias, baseFields)
  }
  const allocation = (allocation: Entity, canonicalPrototype: boolean) => {
    lock(allocation, 'manager', manager, true)
    if (!canonicalPrototype) {
      lock(allocation, 'id', id)
      lock(allocation, 'sourcePath', sourcePath)
      const currentMap = data(allocation, 'map')?.value
      check(
        currentMap && typeof currentMap === 'object' && !types.isProxy(currentMap),
        'current map DATA required before protection',
      )
      check(mapManager(currentMap) === (manager as unknown), 'current map manager changed before protection')
      // Map transfers remain supported; only descriptor/accessor replacement is closed.
      lock(allocation, 'map', currentMap, false, true)
    }
    const componentList = data(allocation, 'components')?.value
    check(
      Array.isArray(componentList) &&
        !types.isProxy(componentList) &&
        componentList.length > 0 &&
        componentList.length <= canonical.size,
      'ordinary bounded component list required',
    )
    lock(allocation, 'components', componentList)
    check(
      Reflect.ownKeys(componentList).length === componentList.length + 1 &&
        data(componentList, 'length')?.value === componentList.length,
      'component list has extra fields',
    )
    const exactTokens: ComponentConstructor[] = []
    for (let index = 0; index < componentList.length; index++)
      exactTokens.push(data(componentList, String(index))?.value as ComponentConstructor)
    arrays.set(componentList, Object.freeze(exactTokens))
    const tokens = new Set<ComponentConstructor>()
    for (let index = 0; index < componentList.length; index++) {
      const token = data(componentList, String(index))?.value as ComponentConstructor | undefined
      check(
        typeof token === 'function' && !types.isProxy(token) && canonical.has(token) && !tokens.has(token),
        'canonical unique component token required',
      )
      tokens.add(token)
      const name = canonical.get(token)!,
        key = name[0]!.toLowerCase() + name.slice(1),
        className = data(token, 'name')?.value
      check(typeof className === 'string', 'component class name DATA required')
      // Canonical constructors already live in the module and have no world ownership.
      nameRows.set(token, { token, name, className })
      const value = data(allocation, key)?.value
      check(value && typeof value === 'object', 'component pointer DATA required')
      lock(allocation, key, value)
      component(value, key === 'base')
    }
    check(tokens.has(Components.Base), 'Base token required')
    // Light deliberately captures absent Visual too; later addition cannot
    // invalidate a successful structural proof without a new allocation.
    const visual = data(allocation, 'visual')?.value
    lock(allocation, 'visual', visual, true)
  }
  allocation(entity, false)
  allocation(prototype, true)
  const names = Object.freeze([...nameRows.values()])
  namesCurrent(names)
  // These captured intrinsics perform the only callback-bearing host reads.
  // Recheck the complete DATA plan afterward, then mutate raw known targets.
  assertFixed.call(manager, entity)
  assertFixedPrototype.call(manager, prototype)
  check(
    nativeMapGet(prototypeMap(manager), String(prototypeId)) === prototype,
    'canonical prototype changed during planning',
  )
  namesCurrent(names)
  for (const row of locks)
    check(sameDescriptor(row.before, data(row.target, row.key)), 'structural DATA changed during planning')
  for (const [array, tokens] of arrays) {
    check(
      !types.isProxy(array) &&
        Array.isArray(array) &&
        array.length === tokens.length &&
        Reflect.ownKeys(array).length === tokens.length + 1 &&
        data(array, 'length')?.value === tokens.length,
      'component list changed during planning',
    )
    for (let index = 0; index < tokens.length; index++)
      check(data(array, String(index))?.value === tokens[index], 'component list DATA changed')
  }
  for (const row of resolutions)
    check(
      Object.is(
        row.base ? resolvedBase(row.target, row.key as 'type' | 'prototype') : inheritedData(row.target, row.key),
        row.value,
      ),
      'resolved structural selector changed during planning',
    )
  for (const row of locks)
    Object.defineProperty(row.target, row.key, {
      value: row.value,
      writable: row.writable,
      configurable: false,
      enumerable: row.before?.enumerable ?? true,
    })
  for (const array of arrays.keys()) Object.freeze(array)
  captureFixedPrototype.call(manager, prototype)
  const lease = captureFixed.call(manager, entity)
  const value: AuthorityFixedAllocationStructure = Object.freeze({
    profile: 'authority-fixed-allocation-structure-v1',
    version: 1,
  })
  bindings.set(value, {
    manager: new WeakRef(manager),
    entity: new WeakRef(entity),
    prototype: new WeakRef(prototype),
    id,
    sourcePath,
    prototypeId: prototypeId as number,
    lease,
    names,
  })
  byEntity.set(entity, value)
  return value
}

/** Fixed-name fence may be batched by an internal caller. It does not attest
 * membership, lifetime, lineage or a successful per-phase world review. */
export function assertFixedAllocationStructureNames(value: AuthorityFixedAllocationStructure): void {
  namesCurrent(scope(value).names)
}

/** Fixed selectors only, plus fresh private allocation/prototype lifetimes.
 * This deliberately grants no map membership or component-name resolution.
 * Readers retain the same mutable checks they performed before protection. */
export function assertFixedAllocationStructureIdentity(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
): void {
  assertFixedAllocationIdentity(scope(value), manager, entity)
}

function assertFixedAllocationIdentity(
  binding: Binding,
  manager: Manager,
  entity: Entity,
  registry?: ReadonlyMap<string, Entity>,
): void {
  const prototype = binding.prototype.deref()
  check(
    binding.manager.deref() === manager &&
      binding.entity.deref() === entity &&
      prototype &&
      allocationCurrent.call(manager, entity, registry) &&
      prototypeCurrent.call(manager, prototype),
    'foreign or expired allocation',
  )
}

/** A shared registration lookup applies only to this fixed allocation and
 * immutable registry generation. Prototype lifetime stays independently live. */
export function captureFixedAllocationRegistryCheck(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
  registry: ReadonlyMap<string, Entity>,
): (() => boolean) | null {
  const binding = scope(value)
  if (binding.manager.deref() !== manager || binding.entity.deref() !== entity) return null
  const registration = captureRegistryCheck.call(manager, entity, registry),
    prototypeRef = binding.prototype
  if (!registration) return null
  return function reviewRegisteredFixedAllocation() {
    const prototype = prototypeRef.deref(),
      currentManager = registration()
    if (!currentManager) return false
    check(prototype && prototypeCurrent.call(currentManager, prototype), 'foreign or expired allocation')
    return true
  }
}

/** Keep this check with the State or roster row that already owns the entity
 * and registry. All mutable allocation and prototype lifetimes stay live. */
export function captureFixedAllocationOwnedRegistryCheck(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
  registry: ReadonlyMap<string, Entity>,
): (() => boolean) | null {
  const binding = scope(value)
  if (binding.manager.deref() !== manager || binding.entity.deref() !== entity) return null
  const registration = captureRosterRegistryCheck.call(manager, entity, registry),
    prototypeRef = binding.prototype
  if (!registration) return null
  return () => {
    const prototype = prototypeRef.deref()
    if (!registration()) return false
    check(prototype && prototypeCurrent.call(manager, prototype), 'foreign or expired allocation')
    return true
  }
}

export interface FixedRosterReviewBatch {
  namesChecked: boolean
  readonly verifiedMaps: Set<AuthorityMap>
}
/** The roster already owns the exact entity and sealed generation. Retain the
 * membership witness with that row and redo all live structural reads. */
export function captureFixedAllocationRosterReview(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
  registry: ReadonlyMap<string, Entity>,
): ((entity: Entity, maps: ReadonlyMap<string, AuthorityMap>, batch?: FixedRosterReviewBatch) => void) | null {
  const registration = captureFixedAllocationOwnedRegistryCheck(value, manager, entity, registry)
  if (!registration) return null
  const binding = scope(value)
  return (current, maps, batch) => {
    const registered = registration()
    if (!registered) check(manager.entities === registry, 'live registry was superseded')
    check(current === entity && registered, 'foreign or expired allocation')
    if (batch) {
      if (!batch.namesChecked) {
        assertAllCanonicalComponentNamesCurrent()
        batch.namesChecked = true
      }
      const map = current.map as unknown as AuthorityMap | undefined
      if (!map || !batch.verifiedMaps.has(map)) {
        assertFixedAllocationMap(current, manager, maps)
        batch.verifiedMaps.add(map!)
      }
      return
    }
    namesCurrent(binding.names)
    assertFixedAllocationMap(current, manager, maps)
  }
}

/** Fresh selected membership/map/prototype/lifetime joins on every call.
 * Dynamic lineage, complete ordered membership and session lifetime remain the
 * surrounding Universe/References transaction's independent responsibilities. */
export function assertFixedAllocationStructure(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  retained = false,
): void {
  const binding = scope(value)
  if (retained) assertFixedAllocationIdentity(binding, manager, entity, registry)
  else assertFixedAllocationStructureIdentity(value, manager, entity)
  namesCurrent(binding.names)
  assertFixedAllocationMap(entity, manager, maps)
  check(retained || nativeMapGet(registry, binding.id) === entity, 'membership, prototype or map changed')
}

function assertFixedAllocationMap(entity: Entity, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
  const map = entity.map as unknown as AuthorityMap | undefined
  check(map && !types.isProxy(map), 'current map DATA required')
  const mapId = data(map, 'id')?.value,
    owner = mapManager(map)
  check(
    typeof mapId === 'string' && owner === (manager as unknown) && nativeMapGet(maps, mapId) === map,
    'membership, prototype or map changed',
  )
}

/** Fresh eligibility for the original identity call's exact consumed path.
 * Does not call inspected functions, mint structure/Source authority or replace
 * assertFixedAllocationStructureIdentity. Its caller must run that original
 * call under its own actual transaction/fence owner after this inspection. */
export function isFixedAllocationStructureIdentityCallbackFree(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
): boolean {
  try {
    if (!value || typeof value !== 'object' || fixedMetadataProxy(value) || !fixedMetadataWeakMap(bindings))
      return false
    const binding = fixedMetadataMapRead(bindings, value)
    if (binding === callbackFreeMetadataUnavailable) return false
    const managerRef = fixedMetadataOwn(binding, 'manager'),
      entityRef = fixedMetadataOwn(binding, 'entity'),
      prototypeRef = fixedMetadataOwn(binding, 'prototype')
    if (!managerRef || !entityRef || !prototypeRef) return false
    const actualManager = fixedMetadataRefRead(managerRef.value),
      actualEntity = fixedMetadataRefRead(entityRef.value),
      prototype = fixedMetadataRefRead(prototypeRef.value)
    if (
      actualManager !== manager ||
      actualEntity !== entity ||
      prototype === callbackFreeMetadataUnavailable ||
      !prototype ||
      typeof prototype !== 'object' ||
      fixedMetadataProxy(prototype)
    )
      return false
    if (!fixedMetadataCall(allocationCurrent) || !fixedMetadataCall(prototypeCurrent)) return false
    return (
      fixedMetadataEntityCurrent(manager, allocationCurrent, entity) &&
      fixedMetadataPrototypeCurrent(manager, prototypeCurrent, prototype as Prototype)
    )
  } catch {
    return false
  }
}

// This metadata inspection covers the ORIGINAL full Fixed validator, including
// namesCurrent and current map membership. It executes no inspected callback
// and grants no Source lineage or permission to omit a surrounding boundary.
const fixedFullUtil = require('node:util') as typeof import('node:util'),
  fixedFullTypes = types
const fixedFullOwn = Object.getOwnPropertyDescriptor,
  fixedFullHasOwn = Object.hasOwn,
  fixedFullProto = Object.getPrototypeOf,
  fixedFullApply = Reflect.apply,
  fixedFullArray = Array.isArray,
  fixedFullInteger = Number.isInteger,
  fixedFullGlobal = globalThis,
  fixedFullObject = Object,
  fixedFullReflect = Reflect,
  fixedFullSet = Set,
  fixedFullArrayPrototype = Array.prototype,
  fixedFullIterator = Symbol.iterator,
  fixedFullHasInstance = Symbol.hasInstance,
  fixedFullArrayValues = Array.prototype[Symbol.iterator],
  fixedFullArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  fixedFullArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  fixedFullIteratorIdentity = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()))[Symbol.iterator],
  fixedFullFunctionHasInstance = Function.prototype[Symbol.hasInstance],
  fixedFullGameMapPrototype = GameMap.prototype,
  fixedFullMapBrand = types.isMap,
  fixedFullSetHas = Set.prototype.has,
  fixedFullSetAdd = Set.prototype.add
function fixedFullData(input: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!input || (typeof input !== 'object' && typeof input !== 'function') || fixedMetadataProxy(input)) throw null
  const d = fixedFullOwn(input, key)
  if (d && !fixedFullHasOwn(d, 'value')) throw null
  return d
}
function fixedFullLookup(input: unknown, key: PropertyKey): unknown {
  let current = input
  for (let depth = 0; current !== null && depth < 64; depth++) {
    const d = fixedFullData(current, key)
    if (d) return d.value
    current = fixedFullProto(current as object)
  }
  if (current !== null) throw null
  return undefined
}
function fixedFullGlobals(): boolean {
  // Named node imports compile to live CJS export reads. Admit that actual
  // namespace edge before resolving types in the original validator or here.
  if (fixedFullData(fixedFullUtil, 'types')?.value !== fixedFullTypes) return false
  if (
    fixedFullData(fixedFullGlobal, 'Object')?.value !== fixedFullObject ||
    fixedFullData(fixedFullGlobal, 'Reflect')?.value !== fixedFullReflect ||
    fixedFullData(fixedFullGlobal, 'Set')?.value !== fixedFullSet
  )
    return false
  if (Object !== fixedFullObject || Reflect !== fixedFullReflect || Set !== fixedFullSet || types !== fixedFullTypes)
    return false
  return (
    fixedFullData(fixedFullObject, 'getOwnPropertyDescriptor')?.value === fixedFullOwn &&
    fixedFullData(fixedFullObject, 'hasOwn')?.value === fixedFullHasOwn &&
    fixedFullData(fixedFullObject, 'getPrototypeOf')?.value === fixedFullProto &&
    fixedFullData(fixedFullReflect, 'apply')?.value === fixedFullApply &&
    fixedFullData(fixedFullTypes, 'isProxy')?.value === fixedMetadataProxy &&
    fixedFullData(fixedFullTypes, 'isMap')?.value === fixedFullMapBrand &&
    fixedFullLookup(fixedFullSet.prototype, 'has') === fixedFullSetHas &&
    fixedFullLookup(fixedFullSet.prototype, 'add') === fixedFullSetAdd
  )
}
function fixedFullNames(names: unknown): boolean {
  if (
    !fixedFullArray(names) ||
    fixedMetadataProxy(names) ||
    fixedFullLookup(names, fixedFullIterator) !== fixedFullArrayValues ||
    fixedFullLookup(fixedFullArrayPrototype, fixedFullIterator) !== fixedFullArrayValues ||
    fixedFullLookup(fixedFullArrayIteratorPrototype, 'next') !== fixedFullArrayNext ||
    fixedFullLookup(fixedFullArrayIteratorPrototype, fixedFullIterator) !== fixedFullIteratorIdentity ||
    fixedFullLookup(fixedFullArrayIteratorPrototype, 'return') !== undefined
  )
    return false
  const length = fixedFullData(names, 'length')?.value
  if (
    typeof length !== 'number' ||
    !fixedFullInteger(length) ||
    length < 0 ||
    length > 256 ||
    fixedFullData(Entity, 'componentToName')?.value !== componentName ||
    fixedFullLookup(Utils, 'camelCase') !== camelCase
  )
    return false
  for (let index = 0; index < length; index++) {
    const row = fixedFullData(names, '' + index)?.value,
      token = fixedFullData(row, 'token')?.value,
      name = fixedFullData(row, 'name')?.value,
      className = fixedFullData(row, 'className')?.value
    if (
      !token ||
      typeof token !== 'function' ||
      fixedMetadataProxy(token) ||
      typeof name !== 'string' ||
      typeof className !== 'string' ||
      fixedFullData(token, 'componentName')?.value !== name ||
      fixedFullData(token, 'name')?.value !== className
    )
      return false
  }
  return true
}
function fixedFullCurrentMap(map: unknown, manager: Manager): string | undefined {
  if (!map || typeof map !== 'object' || fixedMetadataProxy(map)) return undefined
  const id = fixedFullData(map, 'id')?.value
  if (typeof id !== 'string') return undefined
  const direct = fixedFullData(map, 'entityManager')
  if (direct) return direct.value === manager ? id : undefined
  if (
    fixedMetadataProxy(GameMap) ||
    fixedFullData(GameMap, 'prototype')?.value !== fixedFullGameMapPrototype ||
    fixedFullLookup(GameMap, fixedFullHasInstance) !== fixedFullFunctionHasInstance
  )
    return undefined
  let current = fixedFullProto(map),
    foundClass = false,
    getter: PropertyDescriptor | undefined
  for (let depth = 0; current && depth < 64; depth++) {
    if (fixedMetadataProxy(current)) return undefined
    if (current === fixedFullGameMapPrototype) foundClass = true
    getter = fixedFullOwn(current, 'entityManager')
    if (getter) break
    current = fixedFullProto(current)
  }
  if (
    !foundClass ||
    !getter ||
    fixedFullHasOwn(getter, 'value') ||
    getter.get !== mapManagerGetter ||
    getter.set !== undefined
  )
    return undefined
  const world = fixedFullData(map, 'world')?.value
  return fixedFullData(world, 'entityManager')?.value === manager ? id : undefined
}
/** Inspection only. The original assertFixedAllocationStructure must still run
 * in the caller's actual phase/boundary after this fresh consumed-path proof.
 * namesCurrent compares selectors; it does not execute componentToName or rely
 * on its warm cache. Public maps.get is not consumed by the original full call. */
export function isFixedAllocationStructureCallbackFree(
  value: AuthorityFixedAllocationStructure,
  manager: Manager,
  entity: Entity,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
): boolean {
  try {
    if (!fixedFullGlobals() || !isFixedAllocationStructureIdentityCallbackFree(value, manager, entity)) return false
    const binding = fixedMetadataMapRead(bindings, value)
    if (binding === callbackFreeMetadataUnavailable || !fixedFullNames(fixedFullData(binding, 'names')?.value))
      return false
    const map = fixedFullData(entity, 'map')?.value,
      mapId = fixedFullCurrentMap(map, manager),
      id = fixedFullData(binding, 'id')?.value
    const ownedRegistry = fixedOwnedRegistryMetadata(registry)
    return (
      typeof mapId === 'string' &&
      typeof id === 'string' &&
      fixedFullMapBrand(maps) &&
      !fixedMetadataProxy(maps) &&
      (ownedRegistry || (fixedFullMapBrand(registry) && !fixedMetadataProxy(registry))) &&
      fixedFullApply(mapGet, maps, [mapId]) === map &&
      (ownedRegistry ? fixedOwnedRegistryGet(registry, id) : fixedFullApply(mapGet, registry, [id])) === entity
    )
  } catch {
    return false
  }
}
