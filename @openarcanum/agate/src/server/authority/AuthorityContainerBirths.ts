// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import type {
  EntityAllocationLease,
  StagedEntityAllocation,
  StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { ScriptObject, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthoritySectorPlacement from './AuthoritySectorPlacement'
import InventoryOwnership, {
  prepareExactWrites,
  type GoldOwnershipUniverse,
  type NativeContainerRecord,
  type NativePublicationCensus,
  type OwnershipTransaction,
} from './InventoryOwnership'
import {
  assertOriginalContainerBirthContent,
  assertOriginalContainerBirthTemplate,
  originalContainerBirthTemplate,
  type OriginalContainerBirthContent,
  type OriginalContainerBirthTemplate,
} from './OriginalContainerBirthContent'
import {
  assertOriginalItemBirthTerrain,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrain,
} from './OriginalItemBirthTerrain'
import { authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  type AuthorityEntity,
  type AuthorityMap,
  type ContainerEntity,
  type Position,
  position,
} from './AuthorityTypes'

export interface ContainerBirth {
  readonly id: string
  readonly sequence: number
  readonly contentIdentity: string
  readonly basicPrototypeId: 3023
  readonly prototypeId: 3043
  readonly type: 'Container'
  readonly mapId: string
  readonly location: Position
  readonly terrainIdentity: string
}
export interface ContainerBirthSnapshot {
  readonly version: 1
  readonly contentIdentity: string
  readonly allocator: number
  readonly births: readonly ContainerBirth[]
}
export interface AuthorityContainerBirthOptions {
  readonly ownership: InventoryOwnership
  readonly factory: Pick<Manager, 'stageEntity' | 'prepareStagedEntities'>
  readonly catalog: OriginalContainerBirthContent
  readonly transactions: AuthorityItemTransactions
  terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
}
/** Source lineage alone grants no opening, inventory UI, destruction or decay
 * permission. The sole ownership participant supplies current lifecycle data. */
export interface OriginalContainerBirthSourceMember {
  readonly declaration: ContainerBirth
  readonly template: OriginalContainerBirthTemplate
  readonly active: boolean
  assertCurrent(): void
}
export interface PreparedContainerBirthRestore {
  readonly universe: GoldOwnershipUniverse
  readonly metadata: OwnershipTransaction
  readonly omittedFutureTerrain: OmittedFutureContainerTerrain
  getObject(id: string): ScriptObject | null | undefined
  discard(): void
}
export interface OmittedFutureContainerTerrain {
  readonly profile: 'omitted-future-container-terrain-v1'
  readonly version: 1
}
interface ContainerTerrainProof {
  readonly manager: WeakRef<object>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  read(): readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[]
}
type ContainerTerrainRows = readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[]
type ContainerTerrainMembers = ReadonlyMap<
  string,
  { readonly entity: WeakRef<Entity>; readonly lease: EntityAllocationLease }
>
type ContainerTerrainReview = (
  this: AuthorityContainerBirths,
  scope: Scope | undefined,
  registry: ReadonlyMap<string, Entity>,
  retained: Map<string, Witness>,
  births: Map<string, Witness>,
  members: ContainerTerrainMembers,
) => ContainerTerrainRows
/** Isolate the escaping closure from temporary callbacks in terrainProof,
 * which capture the strong service/scope while building detached members. */
function containerTerrainReader(
  serviceRef: WeakRef<AuthorityContainerBirths>,
  scopeRef: WeakRef<Scope> | undefined,
  registryRef: WeakRef<ReadonlyMap<string, Entity>>,
  retainedRef: WeakRef<Map<string, Witness>>,
  birthsRef: WeakRef<Map<string, Witness>>,
  members: ContainerTerrainMembers,
  review: ContainerTerrainReview,
): () => ContainerTerrainRows {
  return () => {
    const service = serviceRef.deref(),
      scope = scopeRef?.deref(),
      registry = registryRef.deref(),
      retained = retainedRef.deref(),
      births = birthsRef.deref()
    if (!service || !registry || !retained || !births || (scopeRef && !scope)) fail('expired Container terrain proof')
    return review.call(service, scope, registry, retained, births, members)
  }
}
const containerTerrainProofs = new WeakMap<OmittedFutureContainerTerrain, ContainerTerrainProof>()
export function readOmittedFutureContainerTerrain(
  value: OmittedFutureContainerTerrain,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[] {
  const proof = value && typeof value === 'object' ? containerTerrainProofs.get(value) : undefined
  if (!proof || proof.manager.deref() !== manager || proof.registry.deref() !== registry)
    fail('unreviewed omitted future Container terrain')
  return proof.read()
}
export interface PreparedContainerBirthRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(
    registration: StagedEntityRegistration,
    sectors: AuthoritySectorPlacement,
    baseUniverse?: GoldOwnershipUniverse,
  ): PreparedContainerBirthRestore
  discard(): void
}
interface Witness {
  readonly declaration: ContainerBirth
  readonly template: OriginalContainerBirthTemplate
  readonly terrain: OriginalItemBirthTerrain
  readonly entity: ContainerEntity
  readonly map: AuthorityMap
  readonly base: ContainerEntity['base']
  readonly container: ContainerEntity['container']
  readonly allocation: StagedEntityAllocation
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly unknown[]
  readonly prototype: Entity
  readonly prototypeAlias: unknown
  readonly sourceChecks: readonly (() => boolean)[]
  record?: NativeContainerRecord
}
interface Scope {
  readonly births: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  allocator: number
  registry?: ReadonlyMap<string, Entity>
  registryRows?: readonly (readonly [string, Entity])[]
  universe?: GoldOwnershipUniverse
  state: 'pending' | 'applied' | 'revoked'
  sealed: boolean
}
const MAX_BIRTHS = 65536
const services = new WeakMap<object, InventoryOwnership>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Original Container births: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
const integer = (value: unknown, low = -0x80000000, high = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
  Reflect.ownKeys(value).every(
    key => typeof key === 'string' && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
  )
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
function array(value: unknown, maximum: number): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || !integer(value.length, 0, maximum))
    return false
  const descriptors = Object.getOwnPropertyDescriptors(value),
    keys = Reflect.ownKeys(descriptors)
  return (
    keys.length === value.length + 1 &&
    keys.every(
      key =>
        typeof key === 'string' &&
        (key === 'length' || (/^(0|[1-9][0-9]*)$/.test(key) && Number(key) < value.length)) &&
        Object.hasOwn(descriptors[key]!, 'value'),
    )
  )
}
const validPosition = (value: unknown): value is Position =>
  array(value, 2) && value.length === 2 && value.every(entry => integer(entry, 0))
const componentKey = (token: Entity['components'][number]): string => {
  const name = token.componentName || token.name
  return name[0]!.toLowerCase() + name.slice(1)
}
const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')
const copyBirth = (birth: ContainerBirth): ContainerBirth =>
  Object.freeze({ ...birth, location: Object.freeze([...birth.location]) as unknown as Position })
function exactSerialized(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (expected.length === 2 && expected.every(value => typeof value === 'number') && exact(actual, ['x', 'y']))
      return actual.x === expected[0] && actual.y === expected[1]
    return (
      array(actual, 4096) &&
      actual.length === expected.length &&
      expected.every((value, index) => exactSerialized(actual[index], value))
    )
  }
  if (expected && typeof expected === 'object') {
    const keys = Object.keys(expected)
    return exact(actual, keys) && keys.every(key => exactSerialized(actual[key], Reflect.get(expected, key)))
  }
  return actual === expected
}
/** Check inherited serialized fields as well as the proxy's own fields. */
function exactSource(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (actual && typeof actual === 'object' && Reflect.get(actual, '_set') instanceof Set)
      return isDeepStrictEqual([...(Reflect.get(actual, '_set') as Set<unknown>)], expected)
    if (
      expected.length === 2 &&
      expected.every(value => typeof value === 'number') &&
      actual &&
      typeof actual === 'object' &&
      'x' in actual &&
      'y' in actual
    )
      return (
        Reflect.get(actual, 'x') === expected[0] &&
        Reflect.get(actual, 'y') === expected[1] &&
        Object.keys(actual)
          .filter(sourceKey)
          .every(key => ['x', 'y'].includes(key) || (key === 'observers' && Reflect.get(actual, key) === undefined))
      )
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, index) => exactSource(actual[index], value))
    )
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false
    const expectedKeys = Object.keys(expected),
      inherited = Reflect.get(actual, '_prototype'),
      data = inherited && typeof inherited === 'object' ? Reflect.get(inherited, '_originalData') : undefined
    const keys = new Set([...Object.keys(actual), ...(data && typeof data === 'object' ? Object.keys(data) : [])])
    const extras = [...keys]
      .filter(sourceKey)
      .filter(
        key =>
          !expectedKeys.includes(key) &&
          (Reflect.get(actual, key) !== undefined || (data && typeof data === 'object' && Object.hasOwn(data, key))),
      )
    if (
      extras.some(
        key =>
          key !== 'flags' ||
          !(Reflect.get(Reflect.get(actual, key), '_set') instanceof Set) ||
          Reflect.get(Reflect.get(actual, key), '_set').size !== 0,
      )
    )
      return false
    return expectedKeys.every(key => exactSource(Reflect.get(actual, key), Reflect.get(expected, key)))
  }
  return actual === expected
}
function serializedGuard(value: unknown, checks: (() => boolean)[], seen = new Set<object>(), depth = 0): void {
  if (!value || typeof value !== 'object') return
  if (depth >= 32 || seen.has(value) || !(array(value, 4096) || record(value)))
    fail('unsupported serialized prototype data')
  seen.add(value)
  const prototype = Object.getPrototypeOf(value),
    descriptors = Object.getOwnPropertyDescriptors(value),
    keys = Reflect.ownKeys(descriptors)
  checks.push(() => {
    const current = Object.getOwnPropertyDescriptors(value),
      now = Reflect.ownKeys(current)
    return (
      Object.getPrototypeOf(value) === prototype &&
      now.length === keys.length &&
      keys.every(
        (key, index) =>
          key === now[index] &&
          isDeepStrictEqual(
            { ...current[key as string], value: undefined },
            { ...descriptors[key as string], value: undefined },
          ) &&
          current[key as string]?.value === descriptors[key as string]?.value,
      )
    )
  })
  for (const child of Object.values(value)) serializedGuard(child, checks, seen, depth + 1)
}

/** Exact service identity, not a structural review callback or public flag. */
export function assertAuthorityContainerBirths(
  value: unknown,
  ownership: InventoryOwnership,
): asserts value is AuthorityContainerBirths {
  if (
    !value ||
    typeof value !== 'object' ||
    services.get(value) !== ownership ||
    Object.getPrototypeOf(value) !== AuthorityContainerBirths.prototype ||
    [
      'assertBindings',
      'reviewContainer',
      'sourceMember',
      'assertSourceRegistry',
      'validateCurrent',
      'create',
      'checkpoint',
      'stageRestore',
      'isActive',
      'retainedBirthObjects',
      'clear',
    ].some(name => Reflect.get(value, name) !== Reflect.get(AuthorityContainerBirths.prototype, name))
  )
    fail('uncaptured or foreign Container birth service')
}

/** Normal basic3023 allocations share the Manager registry and sole inventory
 * participant with Gold/items. No ItemRecord or generated-NPC grant is used. */
export default class AuthorityContainerBirths {
  private readonly proofs = new Map<ContainerEntity, Witness>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Scope>()
  private readonly pending = new Set<Scope>()
  private readonly universes = new WeakMap<object, Scope>()
  private births = new Map<string, Witness>()
  private retained = new Map<string, Witness>()
  private allocator = 1
  private closed = false
  constructor(private readonly options: AuthorityContainerBirthOptions) {
    assertOriginalContainerBirthContent(options.catalog)
    if (
      !(options.ownership instanceof InventoryOwnership) ||
      !(options.transactions instanceof AuthorityItemTransactions) ||
      Object.getPrototypeOf(options.transactions) !== AuthorityItemTransactions.prototype ||
      !(options.factory instanceof Manager) ||
      options.factory !== (options.ownership.bindingMap.entityManager as unknown as Manager) ||
      options.transactions.ownership !== options.ownership ||
      options.transactions.factory !== options.factory ||
      typeof options.factory?.stageEntity !== 'function' ||
      typeof options.factory.prepareStagedEntities !== 'function' ||
      typeof options.terrainAt !== 'function'
    )
      fail('missing or mismatched authoritative services')
    this.options = Object.freeze({ ...options })
    services.set(this, options.ownership)
    try {
      options.ownership.bindNativeContainerProfile(this)
    } catch (error) {
      services.delete(this)
      this.closed = true
      throw error
    }
  }
  assertBindings(
    ownership: InventoryOwnership,
    transactions: AuthorityItemTransactions,
    catalog: OriginalContainerBirthContent,
  ): void {
    assertAuthorityContainerBirths(this, ownership)
    if (this.closed || this.options.transactions !== transactions || this.options.catalog !== catalog)
      fail('Container birth service bindings differ')
    assertOriginalContainerBirthContent(catalog)
  }
  private template(basicPrototypeId: number): OriginalContainerBirthTemplate {
    const template = originalContainerBirthTemplate(this.options.catalog, basicPrototypeId)
    assertOriginalContainerBirthTemplate(template, this.options.catalog)
    return template
  }
  private map(mapId: string, location: Position): AuthorityMap {
    const map = authorityMaps(this.options.ownership.bindingMap).find(map => authorityMapId(map) === mapId)
    if (
      !map ||
      !validPosition(location) ||
      location[0] >= map.width * 64 ||
      location[1] >= map.height * 64 ||
      !map.getTile(...location)?.type
    )
      fail('birth map or native location unavailable')
    return map
  }
  private terrain(mapId: string, location: Position, identity?: string): OriginalItemBirthTerrain {
    const value: unknown = this.options.terrainAt(mapId, location)
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    ) {
      void Promise.resolve(value).catch(() => {})
      fail('terrain source must finish synchronously')
    }
    assertOriginalItemBirthTerrain(value)
    if (
      value.mapId !== mapId ||
      !isDeepStrictEqual(value.location, location) ||
      (identity !== undefined && value.identity !== identity)
    )
      fail('birth terrain source identity changed')
    return value
  }
  private birthFlags(witness: Witness): readonly string[] {
    return originalItemBirthBaseFlags(witness.template.sourceFlags, witness.terrain)
  }
  private assertPrototype(witness: Witness): void {
    const prototype = witness.prototype,
      raw = witness.template.sourceRaw,
      entity = witness.entity as unknown as Entity
    if (
      entity.manager !== (witness.map.entityManager as unknown as Manager) ||
      entity.manager.prototypes.get('3043') !== prototype ||
      Reflect.get(entity, 'prototype') !== witness.prototypeAlias ||
      !prototype ||
      !Array.isArray(prototype.components) ||
      prototype.components.length !== Object.keys(raw).length ||
      !prototype.components.every(token => Object.hasOwn(raw, token.componentName || token.name))
    )
      fail('loaded Container prototype component closure changed')
    for (const [name, shape] of Object.entries(raw)) {
      const component = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1))
      if (
        !component ||
        !exactSerialized(Reflect.get(component, '_originalData'), shape) ||
        !exactSource(component, shape)
      )
        fail('loaded Container prototype serialized fields differ from native source')
    }
  }
  private assertWitness(witness: Witness): void {
    if (this.closed || this.proofs.get(witness.entity) !== witness) fail('revoked Container allocation witness')
    assertOriginalContainerBirthTemplate(witness.template, this.options.catalog)
    const entity = witness.entity as unknown as Entity,
      declaration = witness.declaration
    this.terrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
    if (
      entity.id !== declaration.id ||
      entity.sourcePath !== declaration.id ||
      entity.base !== witness.base ||
      (entity.container as unknown) !== witness.container ||
      entity.base.type !== 'Container' ||
      entity.base.prototype !== 3043 ||
      witness.entity.map !== witness.map ||
      !sameAuthorityWorld(this.options.ownership.bindingMap, witness.map) ||
      entity.components !== witness.components ||
      entity.components.length !== witness.tokens.length ||
      entity.components.some(
        (token, index) =>
          token !== witness.tokens[index] ||
          Reflect.get(entity, componentKey(token)) !== witness.componentObjects[index],
      ) ||
      !witness.sourceChecks.every(check => check())
    )
      fail('Container allocation/component/source identity changed')
    this.assertPrototype(witness)
    const raw: RawEntityDocument = structuredClone(witness.template.sourceRaw),
      base = raw.Base!,
      container = raw.Container! as Record<string, unknown>
    const lifecycle = witness.record ? this.options.ownership.nativeContainerSourceProjection(witness.entity) : null
    if (!lifecycle && this.retained.get(declaration.id) === witness)
      fail('native Container lifecycle projection was revoked')
    if (
      lifecycle &&
      (!isDeepStrictEqual(lifecycle.location, declaration.location) ||
        !exactSource(lifecycle.offset, witness.template.sourceRaw.Base!.offset))
    )
      fail('unreviewed Container movement')
    base.location = lifecycle ? [...lifecycle.location] : [...declaration.location]
    base.offset = lifecycle ? [...lifecycle.offset] : base.offset
    base.flags = lifecycle ? [...lifecycle.flags] : [...this.birthFlags(witness)]
    container.inventory = lifecycle ? lifecycle.inventory.map(row => ({ ...row })) : []
    container.inventoryIndex = lifecycle ? lifecycle.inventoryIndex : 0
    if (
      !Object.entries(raw).every(([name, shape]) =>
        exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
      )
    )
      fail('Container fields differ from source and private ownership projection')
  }
  private assertScope(scope: Scope): void {
    if (scope.state === 'revoked') fail('Container birth scope was revoked')
    if (scope.registry) {
      const rows = [...scope.registry]
      if (
        !scope.registryRows ||
        rows.length !== scope.registryRows.length ||
        rows.some(
          ([id, entity], index) => id !== scope.registryRows![index]![0] || entity !== scope.registryRows![index]![1],
        )
      )
        fail('candidate Container registry was superseded')
    }
    for (const [id, witness] of scope.retained) {
      if (witness.declaration.id !== id || (scope.registry && scope.registry.get(id) !== (witness.entity as unknown)))
        fail('candidate Container membership changed')
      this.assertWitness(witness)
    }
    if (
      scope.state === 'pending' &&
      (!scope.registry ||
        (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
          scope.registry)
    ) {
      for (const allocation of scope.allocations) {
        const witness = this.proofs.get(allocation.entity as unknown as ContainerEntity)
        if (
          !witness ||
          !isDeepStrictEqual(position(witness.entity), witness.declaration.location) ||
          witness.entity.container.inventoryIndex !== 0 ||
          witness.entity.container.inventory.length !== 0 ||
          !isDeepStrictEqual([...witness.entity.base.flags], this.birthFlags(witness)) ||
          !exactSource(witness.entity.base.offset, witness.template.sourceRaw.Base!.offset)
        )
          fail('uncommitted Container birth baseline changed')
      }
    }
  }
  reviewContainer(entity: AuthorityEntity): boolean {
    const witness = this.proofs.get(entity as ContainerEntity)
    if (
      !witness ||
      this.closed ||
      (this.retained.get(entity.sourcePath) !== witness &&
        ![...this.pending].some(
          scope => scope.state !== 'revoked' && scope.retained.get(entity.sourcePath) === witness,
        ))
    )
      return false
    if (this.retained.get(entity.sourcePath) === witness && entity.map.entityManager.entities.get(entity.id) !== entity)
      return false
    try {
      this.assertWitness(witness)
      return true
    } catch {
      return false
    }
  }
  private member(
    witness: Witness,
    active: boolean,
    universe?: GoldOwnershipUniverse,
  ): OriginalContainerBirthSourceMember {
    return Object.freeze({
      declaration: witness.declaration,
      template: witness.template,
      active,
      assertCurrent: () => {
        const current = this.sourceMember(witness.entity, universe)
        if (
          !current ||
          current.declaration !== witness.declaration ||
          current.template !== witness.template ||
          current.active !== active
        )
          fail('saved Container source witness was superseded')
      },
    })
  }
  private sourceScope(universe: GoldOwnershipUniverse): Scope {
    const scope = universe.nativeOwners && this.universes.get(universe.nativeOwners)
    if (
      !scope ||
      scope.universe?.nativeOwners !== universe.nativeOwners ||
      scope.state === 'revoked' ||
      (scope.state === 'pending' && !this.pending.has(scope)) ||
      (scope.state === 'applied' &&
        (this.births !== scope.births ||
          this.retained !== scope.retained ||
          (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
            scope.registry))
    )
      fail('unreviewed or expired Container source universe')
    this.assertScope(scope)
    return scope
  }
  assertSourceRegistry(universe: GoldOwnershipUniverse, registry: ReadonlyMap<string, Entity>): void {
    if (this.closed || this.sourceScope(universe).registry !== registry) fail('unreviewed Container source registry')
  }
  sourceMember(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalContainerBirthSourceMember | null {
    const witness = this.proofs.get(entity as ContainerEntity)
    if (!witness || this.closed) return null
    this.assertWitness(witness)
    if (universe !== undefined) {
      const scope = this.sourceScope(universe)
      if (
        scope.retained.get(entity.sourcePath) !== witness ||
        !universe.owners ||
        (scope.births.has(entity.sourcePath)
          ? universe.owners.get(entity.sourcePath) !== witness.record
          : universe.owners.has(entity.sourcePath))
      )
        fail('Container source universe membership changed')
      return this.member(witness, scope.births.has(entity.sourcePath), universe)
    }
    if (this.retained.get(entity.sourcePath) === witness) {
      if (entity.map.entityManager.entities.get(entity.id) !== entity) fail('retained Container registration changed')
      return this.member(witness, this.births.has(entity.sourcePath))
    }
    const scope = [...this.pending].find(
      scope => scope.state === 'pending' && scope.retained.get(entity.sourcePath) === witness,
    )
    if (!scope) return null
    this.assertScope(scope)
    return this.member(witness, scope.births.has(entity.sourcePath))
  }
  isActive(id: string, draft?: ScriptTransactionDraft): boolean | undefined {
    const scope = draft ? this.candidates.get(draft) : undefined
    return (scope?.retained ?? this.retained).has(id) ? (scope?.births ?? this.births).has(id) : undefined
  }
  private newScope(): Scope {
    return {
      births: new Map(this.births),
      retained: new Map(this.retained),
      allocator: this.allocator,
      allocations: [],
      state: 'pending',
      sealed: false,
    }
  }
  private candidate(draft: ScriptTransactionDraft): Scope {
    let scope = this.candidates.get(draft)
    if (scope) {
      if (scope.sealed || scope.state !== 'pending') fail('Container birth draft sealed')
      return scope
    }
    this.validateCurrent()
    scope = this.newScope()
    this.pending.add(scope)
    this.candidates.set(draft, scope)
    const candidate = scope
    this.options.transactions.contribute(draft, {
      allocations: () => candidate.allocations,
      seal: registration => {
        candidate.registry = registration.entityRegistry
        candidate.registryRows = [...registration.entityRegistry]
        candidate.sealed = true
        this.assertScope(candidate)
        return this.metadata(candidate)
      },
      preflight: () => this.assertScope(candidate),
      discard: () => this.discard(candidate),
      validateCurrent: () => this.validateCurrent(),
    })
    return candidate
  }
  private allocate(declaration: ContainerBirth, template: OriginalContainerBirthTemplate, scope: Scope): Witness {
    const map = this.map(declaration.mapId, declaration.location),
      terrain = this.terrain(declaration.mapId, declaration.location, declaration.terrainIdentity),
      raw = structuredClone(template.sourceRaw)
    raw.Base = {
      ...raw.Base!,
      prototype: 3043,
      location: [...declaration.location],
      flags: [...originalItemBirthBaseFlags(template.sourceFlags, terrain)],
    }
    const allocation = this.options.factory.stageEntity(declaration.id, raw),
      entity = allocation.entity as unknown as ContainerEntity
    Object.defineProperty(entity, 'sourcePath', {
      value: declaration.id,
      writable: true,
      configurable: true,
      enumerable: true,
    })
    Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
    const actual = allocation.entity,
      sourceChecks: (() => boolean)[] = []
    const witness: Witness = {
      declaration: copyBirth(declaration),
      template,
      terrain,
      map,
      entity,
      allocation,
      base: entity.base,
      container: entity.container,
      components: actual.components,
      tokens: [...actual.components],
      componentObjects: actual.components.map(token => Reflect.get(actual, componentKey(token))),
      prototype: actual.manager.prototypes.get('3043')!,
      prototypeAlias: Reflect.get(actual, 'prototype'),
      sourceChecks,
    }
    this.proofs.set(entity, witness)
    scope.births.set(declaration.id, witness)
    scope.retained.set(declaration.id, witness)
    scope.allocations.push(allocation)
    try {
      this.assertWitness(witness)
      for (const component of witness.componentObjects) {
        const seen = new Set<object>()
        for (let node = component; node && typeof node === 'object'; node = Reflect.get(node, '_prototype')) {
          if (seen.has(node) || seen.size >= 16) fail('cyclic Container source proxy')
          seen.add(node)
          const captured = node,
            next = Reflect.get(node, '_prototype'),
            data = Reflect.get(node, '_originalData')
          sourceChecks.push(
            () => Reflect.get(captured, '_prototype') === next && Reflect.get(captured, '_originalData') === data,
          )
          serializedGuard(data, sourceChecks)
        }
      }
      witness.record = this.options.ownership.nativeContainerRecord(entity)
      return witness
    } catch (error) {
      scope.births.delete(declaration.id)
      scope.retained.delete(declaration.id)
      scope.allocations.pop()
      this.proofs.delete(entity)
      if (witness.record) this.options.ownership.releaseNativeContainerRecord(witness.record)
      allocation.dispose()
      throw error
    }
  }
  private stageSpatialBirth(witness: Witness, draft: ScriptTransactionDraft): void {
    this.assertWitness(witness)
    const entity = witness.entity,
      expected = this.birthFlags(witness)
    if (
      !isDeepStrictEqual(position(entity), witness.declaration.location) ||
      !exactSource(entity.base.offset, witness.template.sourceRaw.Base!.offset) ||
      !isDeepStrictEqual([...entity.base.flags], expected) ||
      entity.container.inventory.length !== 0 ||
      entity.container.inventoryIndex !== 0 ||
      (typeof entity.terrainWading === 'boolean' && entity.terrainWading !== expected.includes('Wading'))
    )
      fail('Container creation spatial baseline was not restored')
    this.options.ownership.stageOwnerBirth(witness.record!, draft)
    this.options.ownership.stagePrototypeBirthSpatial(entity, witness.template.sourceFlags, draft, {
      map: witness.map,
      location: witness.declaration.location,
    })
  }
  create(basicPrototypeId: number, mapId: string, location: Position, draft: ScriptTransactionDraft): string {
    return draft.guard(() => {
      const template = this.template(basicPrototypeId)
      this.map(mapId, location)
      const terrain = this.terrain(mapId, location),
        scope = this.candidate(draft)
      while (scope.retained.has(`authority:container:${scope.allocator}`)) {
        const id = `authority:container:${scope.allocator}`,
          witness = scope.retained.get(id)!,
          birth = witness.declaration
        if (
          !scope.births.has(id) &&
          birth.contentIdentity === this.options.catalog.identity &&
          birth.mapId === mapId &&
          isDeepStrictEqual(birth.location, location) &&
          birth.terrainIdentity === terrain.identity
        ) {
          scope.allocator++
          scope.births.set(id, witness)
          this.stageSpatialBirth(witness, draft)
          return id
        }
        scope.allocator++
      }
      if (scope.allocator > MAX_BIRTHS || scope.births.size >= MAX_BIRTHS) fail('retained identity limit reached')
      const sequence = scope.allocator++,
        id = `authority:container:${sequence}`
      const witness = this.allocate(
        {
          id,
          sequence,
          contentIdentity: this.options.catalog.identity,
          basicPrototypeId: 3023,
          prototypeId: 3043,
          type: 'Container',
          mapId,
          location,
          terrainIdentity: terrain.identity,
        },
        template,
        scope,
      )
      this.stageSpatialBirth(witness, draft)
      return id
    })
  }
  private metadata(scope: Scope): OwnershipTransaction {
    let applied = false
    const transaction = prepareExactWrites(
      [
        [this, 'births', scope.births],
        [this, 'retained', scope.retained],
        [this, 'allocator', scope.allocator],
      ],
      () => {
        this.assertScope(scope)
        if (
          (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
          scope.registry
        )
          fail('common Container registry is not committed')
      },
      () => this.assertScope(scope),
    )
    return {
      preflight: after => transaction.preflight(after),
      apply: () => {
        transaction.apply()
        applied = true
        scope.state = 'applied'
        this.pending.delete(scope)
      },
      rollback: () => {
        transaction.rollback()
        if (applied) {
          applied = false
          scope.state = 'pending'
          this.pending.add(scope)
        }
      },
    }
  }
  private discard(scope: Scope): void {
    if (scope.state === 'revoked') return
    if (scope.state === 'applied') fail('roll back Container births before discarding resources')
    scope.state = 'revoked'
    this.pending.delete(scope)
    for (const allocation of [...scope.allocations].reverse())
      if (
        this.options.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !==
        (allocation.entity as unknown)
      ) {
        const witness = this.proofs.get(allocation.entity as unknown as ContainerEntity)
        this.proofs.delete(allocation.entity as unknown as ContainerEntity)
        if (witness?.record) this.options.ownership.releaseNativeContainerRecord(witness.record)
        allocation.dispose()
      }
  }
  validateCurrent(publicationCensus?: NativePublicationCensus): void {
    if (this.closed) fail('service is closed')
    this.options.ownership.validateCurrent(publicationCensus)
    for (const [id, witness] of this.retained) {
      this.assertWitness(witness)
      const projected = this.options.ownership.nativeContainerSourceProjection(witness.entity)
      if (
        witness.entity.map.entityManager.entities.get(id) !== witness.entity ||
        !projected ||
        projected.active !== this.births.has(id) ||
        (this.births.has(id)
          ? this.options.ownership.inventoryOwnerRecord(id) !== witness.record
          : this.options.ownership.inventoryOwnerRecord(id) !== undefined)
      )
        fail('retained Container activation partition changed')
      // This final service check runs after every ownership/sector participant
      // commits. It must not be moved into reviewContainer or an ownership
      // rollback invariant: sector rollback can precede physical owner rollback.
      // Destruction cleanup remains a separate source-closure question; the
      // current partition keeps active owners, including destroyed ones, here.
      const lookup: unknown = Reflect.get(witness.map, 'getSectorFromLocation')
      if (typeof lookup !== 'function') fail('Container sector lookup unavailable')
      const sector: unknown = lookup.call(witness.map, witness.entity.base.location)
      const members = sector && typeof sector === 'object' ? Reflect.get(sector, 'entities') : undefined
      if (
        !(members instanceof Map) ||
        (projected.active ? members.get(witness.entity.id) !== witness.entity : members.has(witness.entity.id))
      )
        fail('retained Container sector membership changed')
    }
    if ([...this.births].some(([id, witness]) => this.retained.get(id) !== witness))
      fail('active Container lacks its retained allocation')
  }
  checkpoint(): ContainerBirthSnapshot {
    this.validateCurrent()
    return {
      version: 1,
      contentIdentity: this.options.catalog.identity,
      allocator: this.allocator,
      births: [...this.births.values()]
        .map(witness => copyBirth(witness.declaration))
        .sort((a, b) => a.sequence - b.sequence),
    }
  }
  retainedBirthObjects(publicationCensus?: NativePublicationCensus): readonly ContainerEntity[] {
    this.validateCurrent(publicationCensus)
    return Object.freeze([...this.retained.values()].map(witness => witness.entity))
  }
  omittedFutureTerrain(): OmittedFutureContainerTerrain {
    this.validateCurrent()
    return this.terrainProof()
  }
  private terrainProof(scope?: Scope): OmittedFutureContainerTerrain {
    const registry =
      scope?.registry ??
      (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
    if (!registry) fail('terrain proof requires the sealed registry')
    const serviceRef = new WeakRef(this),
      scopeRef = scope ? new WeakRef(scope) : undefined,
      registryRef = new WeakRef(registry),
      retainedRef = new WeakRef(scope?.retained ?? this.retained),
      birthsRef = new WeakRef(scope?.births ?? this.births)
    const members = new Map(
      [...(scope?.retained ?? this.retained)]
        .filter(([id]) => !(scope?.births ?? this.births).has(id))
        .map(
          ([id, witness]) =>
            [
              id,
              {
                entity: new WeakRef(witness.entity as unknown as Entity),
                lease: (this.options.ownership.bindingMap.entityManager as unknown as Manager).captureEntityAllocation(
                  witness.entity as unknown as Entity,
                ),
              },
            ] as const,
        ),
    )
    const token: OmittedFutureContainerTerrain = Object.freeze({
      profile: 'omitted-future-container-terrain-v1',
      version: 1,
    })
    containerTerrainProofs.set(token, {
      manager: new WeakRef(this.options.ownership.bindingMap.entityManager),
      registry: registryRef,
      read: containerTerrainReader(
        serviceRef,
        scopeRef,
        registryRef,
        retainedRef,
        birthsRef,
        members,
        AuthorityContainerBirths.prototype.readTerrainProof,
      ),
    })
    return token
  }
  private readTerrainProof(
    candidate: Scope | undefined,
    currentRegistry: ReadonlyMap<string, Entity>,
    retained: Map<string, Witness>,
    births: Map<string, Witness>,
    members: ContainerTerrainMembers,
  ): ContainerTerrainRows {
    if (this.closed) fail('expired Container terrain proof')
    if (candidate) {
      if (
        !candidate.universe ||
        this.sourceScope(candidate.universe) !== candidate ||
        candidate.registry !== currentRegistry ||
        candidate.retained !== retained ||
        candidate.births !== births
      )
        fail('superseded Container terrain candidate')
    } else if (
      this.retained !== retained ||
      this.births !== births ||
      (this.options.ownership.bindingMap.entityManager.entities as unknown) !== currentRegistry
    )
      fail('superseded live Container terrain partition')
    const rows = [...retained]
      .filter(([id]) => !births.has(id))
      .map(([id, witness]) => {
        this.assertWitness(witness)
        const member = members.get(id)
        if (
          !member ||
          member.entity.deref() !== (witness.entity as unknown) ||
          !member.lease.isCurrent() ||
          currentRegistry.get(id) !== (witness.entity as unknown) ||
          witness.declaration.id !== id
        )
          fail('omitted Container terrain allocation differs')
        return Object.freeze({
          id,
          entity: witness.entity as unknown as Entity,
          wading: originalItemBirthBaseFlags(
            witness.template.sourceRaw.Base!.flags as readonly string[],
            witness.terrain,
          ).includes('Wading'),
        })
      })
    if (rows.length !== members.size) fail('omitted Container terrain partition differs')
    return Object.freeze(rows)
  }
  stageRestore(value: unknown, ownershipValue: unknown): PreparedContainerBirthRestoreResources {
    this.validateCurrent()
    if (
      !exact(value, ['version', 'contentIdentity', 'allocator', 'births']) ||
      value.version !== 1 ||
      value.contentIdentity !== this.options.catalog.identity ||
      !integer(value.allocator, 1, MAX_BIRTHS + 1) ||
      !array(value.births, MAX_BIRTHS) ||
      !exact(ownershipValue, ['owners', 'items', 'destroyed', 'nativeOwners']) ||
      !array(ownershipValue.owners, MAX_BIRTHS) ||
      !array(ownershipValue.items, MAX_BIRTHS) ||
      !array(ownershipValue.destroyed, MAX_BIRTHS) ||
      !array(ownershipValue.nativeOwners, MAX_BIRTHS)
    )
      fail('invalid Container birth checkpoint')
    const scope = this.newScope()
    scope.births.clear()
    scope.allocator = value.allocator
    this.pending.add(scope)
    try {
      for (const row of value.births) {
        if (
          !exact(row, [
            'id',
            'sequence',
            'contentIdentity',
            'basicPrototypeId',
            'prototypeId',
            'type',
            'mapId',
            'location',
            'terrainIdentity',
          ]) ||
          !integer(row.sequence, 1, scope.allocator - 1) ||
          row.id !== `authority:container:${row.sequence}` ||
          row.contentIdentity !== this.options.catalog.identity ||
          row.basicPrototypeId !== 3023 ||
          row.prototypeId !== 3043 ||
          row.type !== 'Container' ||
          typeof row.mapId !== 'string' ||
          !validPosition(row.location) ||
          typeof row.terrainIdentity !== 'string' ||
          !/^[a-f0-9]{64}$/.test(row.terrainIdentity) ||
          scope.births.has(row.id)
        )
          fail('invalid Container birth declaration')
        const template = this.template(row.basicPrototypeId)
        this.map(row.mapId, row.location)
        this.terrain(row.mapId, row.location, row.terrainIdentity)
        const declaration = copyBirth(row as unknown as ContainerBirth),
          previous = scope.retained.get(row.id)
        if (previous) {
          if (!isDeepStrictEqual(previous.declaration, declaration)) fail('retained Container birth identity changed')
          scope.births.set(row.id, previous)
        } else this.allocate(declaration, template, scope)
        if (
          ownershipValue.owners.filter(owner => record(owner) && owner.id === row.id).length !== 1 ||
          ownershipValue.nativeOwners.filter(
            owner => exact(owner, ['id', 'destroyed']) && owner.id === row.id && typeof owner.destroyed === 'boolean',
          ).length !== 1
        )
          fail('born Container omitted from ownership')
      }
      const expected = new Set(scope.births.keys())
      if (
        ownershipValue.nativeOwners.length !== expected.size ||
        ownershipValue.nativeOwners.some(
          owner =>
            !exact(owner, ['id', 'destroyed']) ||
            typeof owner.id !== 'string' ||
            !expected.delete(owner.id) ||
            typeof owner.destroyed !== 'boolean',
        ) ||
        expected.size
      )
        fail('native owner checkpoint census changed')
      let consumed = false
      return {
        allocations: Object.freeze([...scope.allocations]),
        discard: () => {
          consumed = true
          this.discard(scope)
        },
        prepare: (registration, _sectors, baseUniverse) => {
          if (consumed || scope.state !== 'pending') fail('restore resources already consumed')
          consumed = true
          try {
            scope.registry = registration.entityRegistry
            scope.registryRows = [...registration.entityRegistry]
            scope.sealed = true
            this.assertScope(scope)
            scope.universe = this.options.ownership.prepareNativeOwnerUniverse(
              [...scope.births.values()].map(witness => witness.record!),
              [...scope.retained.values()].map(witness => witness.record!),
              baseUniverse,
              registration.entityRegistry,
            )
            if (!scope.universe.nativeOwners) fail('missing private native owner universe proof')
            this.universes.set(scope.universe.nativeOwners, scope)
            return {
              universe: scope.universe,
              metadata: this.metadata(scope),
              omittedFutureTerrain: this.terrainProof(scope),
              discard: () => this.discard(scope),
              getObject: id => {
                const witness = scope.births.get(id)
                return witness
                  ? Object.freeze({
                      id,
                      type: 'Container',
                      prototype: 3043,
                      mapId: witness.declaration.mapId,
                      location: [...witness.declaration.location] as Position,
                    })
                  : scope.retained.has(id)
                    ? null
                    : undefined
              },
            }
          } catch (error) {
            this.discard(scope)
            throw error
          }
        },
      }
    } catch (error) {
      this.discard(scope)
      throw error
    }
  }
  clear(): void {
    for (const scope of [...this.pending]) this.discard(scope)
    this.closed = true
    services.delete(this)
    this.proofs.clear()
    this.births.clear()
    this.retained.clear()
  }
}
