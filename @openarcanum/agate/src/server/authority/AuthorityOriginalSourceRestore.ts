// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager, {
  reviewManagerNativeRegistrationPreflight,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import GameMap from '../../shared/map/GameMap'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceRevision,
  type PreparedAuthorityResources,
} from './AuthorityResources'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalSourceRegistrationPrefix } from './AuthorityOriginalSpellWorld'

/** Exact already-prepared outer restore inputs. The selected actors themselves
 * stay allocated; only the genuine registry/reference and Resource generation
 * changes. This is not an actor factory or a serialized source capability. */
export interface AuthorityOriginalSourceRestoreContext {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly target: AuthorityEntity
  readonly resources: AuthorityResources
  readonly preparedResources: PreparedAuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly allocations: PreparedRuntimeReferences['allocations']
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly scripts: AuthorityScripts
  readonly pcMap?: AuthorityMap
}
export type AuthorityOriginalSourceRestoreOwners = Pick<
  AuthorityOriginalSourceRestoreContext,
  'manager' | 'map' | 'player' | 'target' | 'resources' | 'scripts'
>
export type AuthorityOriginalSourceRestorePhase = 'before' | 'installed' | 'publication' | 'rollback-complete'
export interface AuthorityOriginalSourceRegistrationContext
  extends Omit<AuthorityOriginalSourceRestoreContext, 'preparedResources' | 'registration'> {
  readonly registration: StagedEntityRegistration
}
export interface AuthorityOriginalSourceRestoreReading
  extends Omit<AuthorityOriginalSourceRestoreContext, 'preparedResources'> {
  readonly mode: 'restore' | 'registration'
  readonly preparedResources?: PreparedAuthorityResources
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly beforePcMap?: AuthorityMap
  readonly beforeResourceEpoch: string
  readonly resourceEpoch: string
}
export interface PreparedAuthorityOriginalSourceBinding {
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  /** Outer Resources/Scripts/registration/placement undo must finish first. */
  rollbackComplete(): void
  publish(): void
  discard(): void
}
interface Edge {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly prototype: object | null
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
const sourceOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  sourceOwnedRegistryProperty = readOwnedRegistryProperty
const targetPath = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const mapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!
const handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow
const owners = new WeakSet<object>(),
  registrationContexts = new WeakSet<object>()
const registrationApply = Reflect.apply,
  registrationOwn = Object.getOwnPropertyDescriptor,
  registrationHasOwn = Object.hasOwn,
  registrationFreeze = Object.freeze,
  registrationDefine = Object.defineProperty,
  registrationProto = Object.getPrototypeOf,
  registrationProxy = types.isProxy,
  registrationString = String,
  registrationStringify = JSON.stringify,
  RegistrationWeakRef = WeakRef,
  RegistrationWeakSet = WeakSet,
  registrationDeref = WeakRef.prototype.deref,
  registrationWeakHas = WeakSet.prototype.has,
  registrationWeakAdd = WeakSet.prototype.add,
  registrationWeakDelete = WeakSet.prototype.delete
const scopedGenerations = new RegistrationWeakSet<object>()
export interface AuthorityOriginalSourceRegistrationSupplierScope {
  readonly world: AuthorityOriginalSpellWorld
  readonly prefix: AuthorityOriginalSourceRegistrationPrefix
}
interface RegistrationWorldReaders {
  readonly assert: typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalSourceRegistrationGeneration
  readonly review: typeof import('./AuthorityOriginalSpellWorld').reviewAuthorityOriginalSourceRegistrationCurrentSupplier
}
/** Resolve defining-owner code only when a genuine scoped World already exists.
 * No runtime World import occurs on the legacy module-initialization path. */
function registrationWorldReaders(): RegistrationWorldReaders {
  const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
    assert = api.assertAuthorityOriginalSourceRegistrationGeneration,
    review = api.reviewAuthorityOriginalSourceRegistrationCurrentSupplier
  check(
    typeof assert === 'function' && typeof review === 'function',
    'normal registration World readers are unavailable',
  )
  return registrationFreeze({ assert, review })
}

function registrationData(object: unknown, key: PropertyKey): unknown {
  check(
    object && (typeof object === 'object' || typeof object === 'function') && !registrationProxy(object),
    'normal generation DATA required',
  )
  const d = registrationOwn(object, key)
  check(d && registrationHasOwn(d, 'value'), 'normal generation own DATA required')
  return d.value
}
function registrationSame(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  const data = registrationHasOwn(a, 'value')
  return (
    data === registrationHasOwn(b, 'value') &&
    a.enumerable === b.enumerable &&
    a.configurable === b.configurable &&
    (data ? a.value === b.value && a.writable === b.writable : a.get === b.get && a.set === b.set)
  )
}
function registrationIdentity(row: AuthorityRuntimeReferenceCandidateRow): string {
  const r = registrationData(row, 'row'),
    h = registrationData(r, 'handle'),
    encode = (value: unknown): string => {
      check(
        value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean',
        'normal generation primitive identity required',
      )
      return registrationStringify(value)
    }
  // Serialize only primitives: native JSON over a container still dispatches inherited toJSON.
  return (
    '[' +
    encode(registrationData(r, 'key')) +
    ',' +
    encode(registrationData(r, 'incarnation')) +
    ',' +
    encode(registrationData(r, 'rawObjectId')) +
    ',' +
    encode(registrationData(r, 'typeId')) +
    ',' +
    encode(registrationData(r, 'prototypeId')) +
    ',{"low":' +
    encode(registrationData(h, 'low')) +
    ',"high":' +
    encode(registrationData(h, 'high')) +
    '}]'
  )
}

function fail(detail: string): never {
  throw Object.assign(new Error('Original source restore generation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_SOURCE_RESTORE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function same(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined
    ? b === undefined
    : b !== undefined &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
}
function epoch(resources: AuthorityResources): string {
  const value = readAuthorityResourceRevision(resources).split('/')[0]!
  check(/^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value)), 'valid Resource epoch required')
  return value
}
function identity(row: AuthorityRuntimeReferenceCandidateRow): string {
  return JSON.stringify([
    row.row.key,
    row.row.incarnation,
    row.row.rawObjectId,
    row.row.typeId,
    row.row.prototypeId,
    row.row.handle,
  ])
}

/** A genuine prepared transition, not an alternative live world. Candidate
 * readers authenticate before/after; publication and rollback-complete use the
 * actual installed live owners because upstream receipts are then terminal. */
export default class AuthorityOriginalSourceRestoreGeneration implements PreparedAuthorityOriginalSourceBinding {
  #context: AuthorityOriginalSourceRestoreReading | null = null
  #registrationScope: {
    readonly world: WeakRef<AuthorityOriginalSpellWorld>
    readonly prefix: WeakRef<AuthorityOriginalSourceRegistrationPrefix>
    readonly review: RegistrationWorldReaders['review']
  } | null = null
  #edges: Edge[] = []
  #before: readonly string[] = []
  #after: readonly string[] = []
  #transitioning = false
  #phase: 'preparing' | 'prepared' | 'installed' | 'undone' | 'complete' | 'published' | 'discarded' = 'preparing'
  constructor(
    context: AuthorityOriginalSourceRestoreContext,
    registrationScope?: AuthorityOriginalSourceRegistrationSupplierScope,
  ) {
    if (registrationScope) {
      this.#initializeRegistration(context, registrationScope)
      return
    }

    check(
      context.manager instanceof Manager &&
        !types.isProxy(context.manager) &&
        context.player instanceof Entity &&
        context.target instanceof Entity &&
        context.player !== context.target &&
        context.resources instanceof AuthorityResources &&
        context.references instanceof AuthorityRuntimeReferences &&
        context.scripts instanceof AuthorityScripts,
      'genuine selected world services required',
    )
    const mode = registrationContexts.has(context) ? 'registration' : 'restore',
      o = Object.freeze({ ...context }),
      beforeRegistry = o.manager.entities,
      beforeResourceEpoch = epoch(o.resources),
      next = Number(beforeResourceEpoch) + (mode === 'restore' ? 1 : 0)
    check(Number.isSafeInteger(next), 'Resource restore epoch exhausted')
    if (mode === 'restore') check(o.preparedResources, 'genuine prepared Resource restore required')
    check(
      (types.isMap(beforeRegistry) || sourceOwnedRegistryMetadata(beforeRegistry) !== null) &&
        !types.isProxy(beforeRegistry) &&
        (types.isMap(o.registry) || sourceOwnedRegistryMetadata(o.registry) !== null) &&
        !types.isProxy(o.registry),
      'actual registry Maps required',
    )
    const pin = (object: object, key: PropertyKey): void => {
      for (let node: object | null = object, depth = 0; node; depth++) {
        check(depth < 16 && !types.isProxy(node), 'known bounded source binding required')
        const descriptor = Object.getOwnPropertyDescriptor(node, key),
          prototype = Object.getPrototypeOf(node) as object | null
        const ownedRegistry =
          node === o.manager && key === 'entities' ? (sourceOwnedRegistryProperty(node, key) ?? undefined) : undefined
        check(
          !descriptor ||
            Object.hasOwn(descriptor, 'value') ||
            ownedRegistry !== undefined ||
            (o.map instanceof GameMap &&
              node === GameMap.prototype &&
              key === 'entityManager' &&
              same(descriptor, mapManager)),
          'source binding data or exact native map getter required',
        )
        this.#edges.push({ object: node, key, descriptor, prototype, ownedRegistry })
        if (descriptor) break
        node = prototype
      }
    }
    for (const key of ['entities', 'prototypes', 'gameEngine'] as const) pin(o.manager, key)
    pin(beforeRegistry, 'get')
    pin(o.registry, 'get')
    pin(o.manager.prototypes, 'get')
    for (const key of ['id', 'authorityWorld', 'entityManager'] as const) pin(o.map, key)
    if (o.map instanceof GameMap) {
      pin(o.map, 'world')
      pin(o.map.world, 'entityManager')
    }
    if (o.map.authorityWorld) {
      pin(o.map.authorityWorld, 'maps')
      pin(o.map.authorityWorld.maps, 'get')
      pin(o.map.authorityWorld.maps, 'values')
    }
    for (const key of ['engine', 'bindingMap', 'fixedObjects', 'disposed'] as const) pin(o.scripts, key)
    pin(o.scripts.engine, 'disposed')
    for (const actor of [o.player, o.target])
      for (const key of ['id', 'manager', 'map', 'sourcePath', 'base'] as const) pin(actor, key)
    const beforePcMap = o.player.map
    if (o.pcMap) {
      const world = o.map.authorityWorld
      check(
        mode === 'restore' &&
          world &&
          [beforePcMap, o.pcMap].every(
            map => map.authorityWorld === world && map.entityManager === o.manager && world.maps.get(map.id!) === map,
          ),
        'PC restore maps must belong to the genuine source world',
      )
    }
    check(
      (o.map.entityManager as unknown) === o.manager &&
        o.player.id === '0' &&
        o.player.sourcePath === '16086.json' &&
        o.player.base.prototype === 16086 &&
        o.target.sourcePath === targetPath &&
        o.target.base.prototype === 17190 &&
        (o.pcMap || beforePcMap === o.map) &&
        o.target.map === o.map,
      'same selected source actors/map required',
    )
    if (o.registration) {
      o.manager.assertStagedRegistration(o.registration)
      check(o.registration.entityRegistry === o.registry, 'foreign candidate registry')
    } else check(o.registry === beforeRegistry, 'changed registry requires genuine registration')
    if (mode === 'registration')
      check(o.registration && o.registry !== beforeRegistry, 'runtime binding requires a genuine changed registry')
    this.#context = Object.freeze({
      ...o,
      mode,
      beforeRegistry,
      ...(o.pcMap ? { beforePcMap } : {}),
      beforeResourceEpoch,
      resourceEpoch: String(next),
    })
    this.#before = Object.freeze([o.player, o.target].map(actor => identity(this.#liveMember(actor))))
    this.#after = Object.freeze(
      [o.player, o.target].map(actor => {
        const row = readAuthorityRuntimeReferenceCandidateMember(
          o.allocations,
          o.references,
          o.manager,
          o.registry,
          actor,
        )
        check(row?.actor === actor && row.row.active, 'selected active reference candidate required')
        return identity(row)
      }),
    )
    if (mode === 'registration')
      check(
        this.#before.every((value, index) => value === this.#after[index]),
        'runtime selected reference continuity required',
      )
    owners.add(this)
    try {
      this.#phase = 'prepared'
      this.#review('before')
    } catch (error) {
      this.discard()
      throw error
    }
  }
  #initializeRegistration(
    context: AuthorityOriginalSourceRestoreContext,
    registrationScope: AuthorityOriginalSourceRegistrationSupplierScope,
  ): void {
    if (registrationScope) {
      const world = registrationOwn(registrationScope, 'world'),
        prefix = registrationOwn(registrationScope, 'prefix')
      check(
        world && registrationHasOwn(world, 'value') && prefix && registrationHasOwn(prefix, 'value'),
        'normal registration requires actual own DATA scope',
      )
      this.#registrationScope = {
        world: new RegistrationWeakRef(world.value),
        prefix: new RegistrationWeakRef(prefix.value),
        review: registrationWorldReaders().review,
      }
      registrationApply(registrationWeakAdd, scopedGenerations, [this])
      this.#supplier(() => true)
    }
    check(
      context.manager instanceof Manager &&
        !types.isProxy(context.manager) &&
        context.player instanceof Entity &&
        context.target instanceof Entity &&
        context.player !== context.target &&
        context.resources instanceof AuthorityResources &&
        context.references instanceof AuthorityRuntimeReferences &&
        context.scripts instanceof AuthorityScripts,
      'genuine selected world services required',
    )
    const mode = (
        this.#registrationScope
          ? registrationApply(registrationWeakHas, registrationContexts, [context])
          : registrationContexts.has(context)
      )
        ? 'registration'
        : 'restore',
      o = this.#registrationScope ? registrationFreeze({ ...context }) : Object.freeze({ ...context }),
      beforeRegistry = o.manager.entities,
      beforeResourceEpoch = this.#supplier(() => epoch(o.resources)),
      next = Number(beforeResourceEpoch) + (mode === 'restore' ? 1 : 0)
    if (this.#registrationScope) check(mode === 'registration', 'normal registration scope cannot authorize restore')
    check(Number.isSafeInteger(next), 'Resource restore epoch exhausted')
    if (mode === 'restore') check(o.preparedResources, 'genuine prepared Resource restore required')
    check(
      (types.isMap(beforeRegistry) || sourceOwnedRegistryMetadata(beforeRegistry) !== null) &&
        !types.isProxy(beforeRegistry) &&
        (types.isMap(o.registry) || sourceOwnedRegistryMetadata(o.registry) !== null) &&
        !types.isProxy(o.registry),
      'actual registry Maps required',
    )
    const pin = (object: object, key: PropertyKey): void => {
      for (let node: object | null = object, depth = 0; node; depth++) {
        check(
          depth < 16 && !(this.#registrationScope ? registrationProxy(node) : types.isProxy(node)),
          'known bounded source binding required',
        )
        const descriptor = this.#registrationScope
            ? registrationOwn(node, key)
            : Object.getOwnPropertyDescriptor(node, key),
          prototype = (this.#registrationScope ? registrationProto(node) : Object.getPrototypeOf(node)) as object | null
        const ownedRegistry =
          node === o.manager && key === 'entities' ? (sourceOwnedRegistryProperty(node, key) ?? undefined) : undefined
        check(
          !descriptor ||
            Object.hasOwn(descriptor, 'value') ||
            ownedRegistry !== undefined ||
            (o.map instanceof GameMap &&
              node === GameMap.prototype &&
              key === 'entityManager' &&
              same(descriptor, mapManager)),
          'source binding data or exact native map getter required',
        )
        if (this.#registrationScope)
          registrationDefine(this.#edges, this.#edges.length, {
            __proto__: null,
            value: { object: node, key, descriptor, prototype, ownedRegistry },
            enumerable: true,
          } as PropertyDescriptor)
        else this.#edges.push({ object: node, key, descriptor, prototype, ownedRegistry })
        if (descriptor) break
        node = prototype
      }
    }
    for (const key of ['entities', 'prototypes', 'gameEngine'] as const) pin(o.manager, key)
    pin(beforeRegistry, 'get')
    pin(o.registry, 'get')
    pin(o.manager.prototypes, 'get')
    for (const key of ['id', 'authorityWorld', 'entityManager'] as const) pin(o.map, key)
    if (o.map instanceof GameMap) {
      pin(o.map, 'world')
      pin(o.map.world, 'entityManager')
    }
    if (o.map.authorityWorld) {
      pin(o.map.authorityWorld, 'maps')
      pin(o.map.authorityWorld.maps, 'get')
      pin(o.map.authorityWorld.maps, 'values')
    }
    for (const key of ['engine', 'bindingMap', 'fixedObjects', 'disposed'] as const) pin(o.scripts, key)
    pin(o.scripts.engine, 'disposed')
    for (const actor of [o.player, o.target])
      for (const key of ['id', 'manager', 'map', 'sourcePath', 'base'] as const) pin(actor, key)
    check(
      (o.map.entityManager as unknown) === o.manager &&
        o.player.id === '0' &&
        o.player.sourcePath === '16086.json' &&
        o.player.base.prototype === 16086 &&
        o.target.sourcePath === targetPath &&
        o.target.base.prototype === 17190 &&
        o.player.map === o.map &&
        o.target.map === o.map,
      'same selected source actors/map required',
    )
    if (o.registration) {
      reviewManagerNativeRegistrationPreflight(o.manager, o.registration, o.registry, <T>(body: () => T) =>
        this.#supplier(body),
      )
      check(o.registration.entityRegistry === o.registry, 'foreign candidate registry')
    } else check(o.registry === beforeRegistry, 'changed registry requires genuine registration')
    if (mode === 'registration')
      check(o.registration && o.registry !== beforeRegistry, 'runtime binding requires a genuine changed registry')
    this.#context = this.#registrationScope
      ? registrationFreeze({ ...o, mode, beforeRegistry, beforeResourceEpoch, resourceEpoch: registrationString(next) })
      : Object.freeze({ ...o, mode, beforeRegistry, beforeResourceEpoch, resourceEpoch: registrationString(next) })
    if (this.#registrationScope) {
      const before: string[] = [],
        after: string[] = [],
        actors = [o.player, o.target]
      for (let i = 0; i < 2; i++) {
        const actor = actors[i]!
        registrationDefine(before, i, {
          __proto__: null,
          value: registrationIdentity(this.#liveMember(actor)),
          enumerable: true,
        } as PropertyDescriptor)
        const row = this.#supplier(() =>
          readAuthorityRuntimeReferenceCandidateMember(o.allocations, o.references, o.manager, o.registry, actor),
        )
        check(row?.actor === actor && row.row.active, 'selected active reference candidate required')
        registrationDefine(after, i, {
          __proto__: null,
          value: registrationIdentity(row),
          enumerable: true,
        } as PropertyDescriptor)
      }
      this.#before = registrationFreeze(before)
      this.#after = registrationFreeze(after)
    } else {
      this.#before = Object.freeze([o.player, o.target].map(actor => identity(this.#liveMember(actor))))
      this.#after = Object.freeze(
        [o.player, o.target].map(actor => {
          const row = readAuthorityRuntimeReferenceCandidateMember(
            o.allocations,
            o.references,
            o.manager,
            o.registry,
            actor,
          )
          check(row?.actor === actor && row.row.active, 'selected active reference candidate required')
          return identity(row)
        }),
      )
    }
    if (mode === 'registration')
      check(
        this.#registrationScope
          ? this.#before.length === this.#after.length &&
              this.#before[0] === this.#after[0] &&
              this.#before[1] === this.#after[1]
          : this.#before.every((value, index) => value === this.#after[index]),
        'runtime selected reference continuity required',
      )
    if (this.#registrationScope) registrationApply(registrationWeakAdd, owners, [this])
    else owners.add(this)
    try {
      this.#phase = 'prepared'
      this.#review('before')
    } catch (error) {
      this.discard()
      throw error
    }
  }
  #supplier<T>(body: () => T): T {
    const scope = this.#registrationScope
    if (!scope) return body()
    const world = registrationApply(registrationDeref, scope.world, []) as AuthorityOriginalSpellWorld | undefined,
      prefix = registrationApply(registrationDeref, scope.prefix, []) as
        | AuthorityOriginalSourceRegistrationPrefix
        | undefined
    check(world && prefix, 'normal registration supplier owner expired')
    return scope.review(world, prefix, body)
  }
  #scope(): AuthorityOriginalSourceRestoreReading {
    check(
      this.#context &&
        (this.#registrationScope ? registrationApply(registrationWeakHas, owners, [this]) : owners.has(this)),
      'generation retired',
    )
    return this.#context
  }
  #edgeReview(registry: ReadonlyMap<string, Entity>, pcMap?: AuthorityMap): void {
    if (this.#registrationScope) {
      const o = this.#context
      check(o, 'generation retired')
      for (let i = 0; i < this.#edges.length; i++) {
        const row = this.#edges[i]!,
          expected =
            row.object === o.manager && row.key === 'entities' && row.descriptor && row.ownedRegistry === undefined
              ? { ...row.descriptor, value: registry }
              : row.descriptor
        check(
          (row.ownedRegistry === undefined || sourceOwnedRegistryProperty(row.object, row.key) === registry) &&
            registrationSame(expected, registrationOwn(row.object, row.key)) &&
            registrationProto(row.object) === row.prototype,
          'captured source binding edge changed',
        )
      }
      return
    }
    const o = this.#context
    check(o, 'generation retired')
    for (const row of this.#edges) {
      const expected =
        row.object === o.manager && row.key === 'entities' && row.descriptor && row.ownedRegistry === undefined
          ? { ...row.descriptor, value: registry }
          : pcMap && row.object === o.player && row.key === 'map' && row.descriptor
            ? { ...row.descriptor, value: pcMap }
            : row.descriptor
      check(
        (row.ownedRegistry === undefined || sourceOwnedRegistryProperty(row.object, row.key) === registry) &&
          same(expected, Object.getOwnPropertyDescriptor(row.object, row.key)) &&
          Object.getPrototypeOf(row.object) === row.prototype,
        'captured source binding edge changed',
      )
    }
  }
  #liveMember(actor: AuthorityEntity): AuthorityRuntimeReferenceCandidateRow {
    if (this.#registrationScope) {
      const o = this.#context
      check(o, 'generation retired')
      const handle = this.#supplier(() => registrationApply(handleFor, o.references, [actor])),
        row =
          handle &&
          (this.#supplier(() =>
            registrationApply(allocationRow, o.references, [handle]),
          ) as AuthorityRuntimeReferenceCandidateRow | null)
      check(row && row.actor === actor && row.row.active, 'selected live reference allocation changed')
      return row
    }
    const o = this.#context
    check(o, 'generation retired')
    const handle = handleFor.call(o.references, actor),
      row = handle && allocationRow.call(o.references, handle)
    check(row && row.actor === actor && row.row.active, 'selected live reference allocation changed')
    return row
  }
  #review(phase: AuthorityOriginalSourceRestorePhase): AuthorityOriginalSourceRestoreReading {
    if (this.#registrationScope) return this.#reviewRegistration(phase)
    const o = this.#scope(),
      currentPhase = this.#phase,
      before = phase === 'before' || phase === 'rollback-complete',
      registry = before ? o.beforeRegistry : o.registry,
      resourceEpoch = before ? o.beforeResourceEpoch : o.resourceEpoch
    check(
      phase === 'before'
        ? this.#phase === 'prepared'
        : phase === 'installed'
          ? this.#phase === 'installed'
          : phase === 'publication'
            ? this.#phase === 'installed' || this.#phase === 'published'
            : this.#phase === 'undone' || this.#phase === 'complete',
      'generation phase differs',
    )
    const pcMap = before ? o.beforePcMap : o.pcMap
    this.#edgeReview(registry, pcMap)
    check(epoch(o.resources) === resourceEpoch, 'Resource epoch differs from prepared generation')
    const prefix = readAuthorityResourceRevision(o.resources)
    for (const [index, actor] of [o.player, o.target].entries()) {
      if (phase === 'before' || phase === 'installed') {
        const resource = readAuthorityResourceActor(
          o.resources,
          actor,
          undefined,
          o.mode === 'restore' ? o.preparedResources : undefined,
        )
        check(
          resource.profile === (index === 0 ? 'original-pc64' : 'original-npc82-68'),
          'selected source Resource profile changed',
        )
      }
      this.#edgeReview(registry, pcMap)
      const row =
        phase === 'before' || phase === 'installed'
          ? readAuthorityRuntimeReferenceCandidateMember(
              o.allocations,
              o.references,
              o.manager,
              o.registry,
              actor,
              phase,
            )
          : this.#liveMember(actor)
      check(
        row?.actor === actor &&
          row.row.active &&
          identity(row) === (phase === 'rollback-complete' ? this.#before[index] : this.#after[index]),
        'selected reference generation changed',
      )
    }
    this.#edgeReview(registry, pcMap)
    check(
      readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map &&
        o.player.map === (pcMap ?? o.map) &&
        o.target.map === o.map &&
        (!pcMap || o.map.authorityWorld?.activeMap === pcMap),
      'fixed source Script/map binding changed',
    )
    this.#edgeReview(registry, pcMap)
    check(readAuthorityResourceRevision(o.resources) === prefix, 'Resource provider changed generation prefix')
    check(this.#context === o && this.#phase === currentPhase, 'generation changed during provider review')
    return o
  }
  #reviewRegistration(phase: AuthorityOriginalSourceRestorePhase): AuthorityOriginalSourceRestoreReading {
    const o = this.#scope(),
      currentPhase = this.#phase,
      before = phase === 'before' || phase === 'rollback-complete',
      registry = before ? o.beforeRegistry : o.registry,
      resourceEpoch = before ? o.beforeResourceEpoch : o.resourceEpoch
    check(
      phase === 'before'
        ? this.#phase === 'prepared'
        : phase === 'installed'
          ? this.#phase === 'installed'
          : phase === 'publication'
            ? this.#phase === 'installed' || this.#phase === 'published'
            : this.#phase === 'undone' || this.#phase === 'complete',
      'generation phase differs',
    )
    this.#edgeReview(registry)
    check(this.#supplier(() => epoch(o.resources)) === resourceEpoch, 'Resource epoch differs from prepared generation')
    const prefix = this.#supplier(() => readAuthorityResourceRevision(o.resources))
    for (const [index, actor] of [o.player, o.target].entries()) {
      if (phase === 'before' || phase === 'installed') {
        const resource = this.#supplier(() =>
          readAuthorityResourceActor(
            o.resources,
            actor,
            undefined,
            o.mode === 'restore' ? o.preparedResources : undefined,
          ),
        )
        check(
          resource.profile === (index === 0 ? 'original-pc64' : 'original-npc82-68'),
          'selected source Resource profile changed',
        )
      }
      this.#edgeReview(registry)
      const row =
        phase === 'before' || phase === 'installed'
          ? this.#supplier(() =>
              readAuthorityRuntimeReferenceCandidateMember(
                o.allocations,
                o.references,
                o.manager,
                o.registry,
                actor,
                phase,
              ),
            )
          : this.#liveMember(actor)
      check(
        row?.actor === actor &&
          row.row.active &&
          registrationIdentity(row) === (phase === 'rollback-complete' ? this.#before[index] : this.#after[index]),
        'selected reference generation changed',
      )
    }
    this.#edgeReview(registry)
    check(
      this.#supplier(() => readAuthorityScriptsBindingMap(o.scripts, o.player)) === o.map &&
        o.player.map === o.map &&
        o.target.map === o.map,
      'fixed source Script/map binding changed',
    )
    this.#edgeReview(registry)
    check(
      this.#supplier(() => readAuthorityResourceRevision(o.resources)) === prefix,
      'Resource provider changed generation prefix',
    )
    check(this.#context === o && this.#phase === currentPhase, 'generation changed during provider review')
    return o
  }
  /** Captured module reader below is the sole cross-service admission seam. */
  reading(
    expected: AuthorityOriginalSourceRestoreOwners,
    phase: AuthorityOriginalSourceRestorePhase,
  ): AuthorityOriginalSourceRestoreReading {
    const o = this.#scope()
    check(
      expected &&
        typeof expected === 'object' &&
        !(this.#registrationScope ? registrationProxy(expected) : types.isProxy(expected)),
      'source composition DATA required',
    )
    for (const key of ['manager', 'map', 'player', 'target', 'resources', 'scripts'] as const) {
      const descriptor = this.#registrationScope
        ? registrationOwn(expected, key)
        : Object.getOwnPropertyDescriptor(expected, key)
      check(
        descriptor &&
          (this.#registrationScope ? registrationHasOwn(descriptor, 'value') : Object.hasOwn(descriptor, 'value')) &&
          descriptor.value === o[key],
        'generation belongs to another source composition',
      )
    }
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      return this.#review(phase)
    } finally {
      this.#transitioning = false
    }
  }
  preflightApply(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      this.#review('before')
    } finally {
      this.#transitioning = false
    }
  }
  apply(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      check(this.#phase === 'prepared', 'generation apply is terminal')
      this.#phase = 'installed'
      try {
        this.#review('installed')
      } catch (error) {
        if (this.#phase === 'installed') this.#phase = 'prepared'
        throw error
      }
    } finally {
      this.#transitioning = false
    }
  }
  preflightRollback(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      if (this.#phase === 'installed') this.#review('installed')
      else check(this.#phase === 'prepared', 'generation undo is terminal')
    } finally {
      this.#transitioning = false
    }
  }
  rollback(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      if (this.#phase === 'installed') this.#review('installed')
      else check(this.#phase === 'prepared', 'generation undo is terminal')
      this.#phase = 'undone'
    } finally {
      this.#transitioning = false
    }
  }
  rollbackComplete(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      check(this.#phase === 'undone', 'generation rollback already completed')
      this.#review('rollback-complete')
      this.#phase = 'complete'
    } finally {
      this.#transitioning = false
    }
  }
  publish(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      check(this.#phase === 'installed', 'generation publication is terminal')
      try {
        this.#review('publication')
      } finally {
        this.#phase = 'published'
      }
    } finally {
      this.#transitioning = false
    }
  }
  #release(): void {
    const scoped = !!this.#registrationScope
    if (scoped) registrationApply(registrationWeakDelete, scopedGenerations, [this])
    this.#context = null
    this.#edges = []
    this.#before = []
    this.#after = []
    this.#registrationScope = null
    if (scoped) registrationApply(registrationWeakDelete, owners, [this])
    else owners.delete(this)
  }
  /** Terminal teardown revokes the proof; it grants no undo or actor writes. */
  dispose(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      this.#phase = 'discarded'
      this.#release()
    } finally {
      this.#transitioning = false
    }
  }
  discard(): void {
    check(!this.#transitioning, 'generation transition is nonreentrant')
    this.#transitioning = true
    try {
      if (this.#phase === 'undone') return // common derived rollback releases before outer rewind completes
      check(this.#phase !== 'installed', 'complete source restore or undo before release')
      this.#phase = 'discarded'
      this.#release()
    } finally {
      this.#transitioning = false
    }
  }
}
/** Same-epoch, QUIESCENT registry-only proof. No Resource restore, word image,
 * Script epoch or semantic read generation is created by this factory. */
export function prepareAuthorityOriginalSourceRegistration(
  context: AuthorityOriginalSourceRegistrationContext,
  scope?: AuthorityOriginalSourceRegistrationSupplierScope,
): AuthorityOriginalSourceRestoreGeneration {
  if (scope) {
    const world = registrationData(scope, 'world') as AuthorityOriginalSpellWorld,
      prefix = registrationData(scope, 'prefix') as AuthorityOriginalSourceRegistrationPrefix
    registrationWorldReaders().assert(world, prefix, context)
    const value = registrationFreeze({ ...context })
    registrationApply(registrationWeakAdd, registrationContexts, [value])
    try {
      return new AuthorityOriginalSourceRestoreGeneration(value as AuthorityOriginalSourceRestoreContext, scope)
    } finally {
      registrationApply(registrationWeakDelete, registrationContexts, [value])
    }
  }
  const value = Object.freeze({ ...context })
  registrationContexts.add(value)
  try {
    return new AuthorityOriginalSourceRestoreGeneration(value as AuthorityOriginalSourceRestoreContext)
  } finally {
    registrationContexts.delete(value)
  }
}
const read = AuthorityOriginalSourceRestoreGeneration.prototype.reading
export function readAuthorityOriginalSourceRestore(
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
): AuthorityOriginalSourceRestoreReading {
  check(
    generation &&
      typeof generation === 'object' &&
      (registrationApply(registrationWeakHas, scopedGenerations, [generation])
        ? registrationApply(registrationWeakHas, owners, [generation])
        : owners.has(generation)),
    'genuine source restore generation required',
  )
  return registrationApply(registrationWeakHas, scopedGenerations, [generation])
    ? registrationApply(read, generation, [expected, phase])
    : read.call(generation, expected, phase)
}
