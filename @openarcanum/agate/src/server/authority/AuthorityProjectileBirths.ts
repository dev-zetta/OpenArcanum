// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual, types } from 'node:util'
import { createHash } from 'node:crypto'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  readManagerNativeRegistration,
  type EntitySpatialAllocationStamp,
  type StagedEntityAllocation,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import Location from '../../shared/Location'
import Vec2 from '../../shared/misc/Vec2'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import InventoryOwnership, { assertInventoryOwnershipBindings, type OwnershipTransaction } from './InventoryOwnership'
import {
  captureAuthorityItemSpatialState,
  copyAuthorityItemSpatialOperation,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
} from './AuthorityItemSpatialOperations'
import type { ObjectLightPopulationOperation } from './AuthorityObjectLights'
import AuthorityItemTransactions, { assertAuthorityAllocationTransactions } from './AuthorityItemTransactions'
import {
  assertOriginalProjectileBirthContent,
  assertOriginalProjectileBirthTemplate,
  type OriginalProjectileBirthContent,
  type OriginalProjectileBirthTemplate,
} from './OriginalProjectileBirthContent'
import {
  assertOriginalProjectileArtContent,
  readOriginalProjectileArtFrame,
  type OriginalProjectileArtContent,
  type OriginalProjectileArtFrame,
} from './OriginalProjectileArtContent'
import { assertOriginalProjectileBirthPrototype } from './OriginalInventoryRecipePrototypes'
import {
  assertOriginalItemBirthTerrain,
  assertOriginalItemBirthTerrains,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrains,
} from './OriginalItemBirthTerrain'
import type {
  ActorEntity,
  AuthorityEntity,
  AuthorityMap,
  ItemEntity,
  Position,
  ProjectileEntity,
} from './AuthorityTypes'
import {
  readOriginalProjectileBodiesCheckpoint,
  type OriginalProjectileBodiesCheckpoint,
  type OriginalProjectileBodyCheckpoint,
} from './OriginalNativeCombatCheckpoint'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'

export interface AuthorityProjectileBirthOptions {
  readonly manager: Manager
  readonly engine: ScriptEngine
  readonly transactions: AuthorityItemTransactions
  readonly ownership: InventoryOwnership
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly catalog: OriginalProjectileBirthContent
  readonly terrains: OriginalItemBirthTerrains
  readonly artCatalog?: OriginalProjectileArtContent
}
export interface AuthorityPreparedProjectileArt {
  readonly profile: 'pending-projectile-source-art-preparation-v1'
  readonly id: string
  readonly sequence: number
  readonly before: OriginalProjectileArtFrame
  readonly after: OriginalProjectileArtFrame
  readonly relativeDirtyBounds: OriginalProjectileArtFrame['bounds']
  readonly sourcePresentationJoined: false
}
export interface ProjectileBirthDeclaration {
  readonly id: string
  readonly sequence: number
  readonly contentIdentity: string
  readonly basicPrototypeId: 5028
  readonly prototypeId: 5048
  readonly mapId: string
  readonly location: readonly [number, number]
}
interface Witness {
  readonly declaration: ProjectileBirthDeclaration
  readonly entity: Entity
  readonly allocation: StagedEntityAllocation
  readonly stamp: EntitySpatialAllocationStamp
  readonly map: AuthorityMap
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly objects: readonly object[]
  readonly prototype: Entity['prototype']
  expected: RawEntityDocument
  readonly sourcePrototypes: readonly unknown[]
  readonly sourceParents: readonly unknown[]
  readonly artPreparations: AuthorityPreparedProjectileArt[]
}
export interface AuthorityProjectileWorldPlan extends AuthorityItemSpatialPlan {
  readonly lightFlagsAt: readonly Readonly<{ index: number; operation: ObjectLightPopulationOperation }>[]
}
interface Scope {
  readonly nonce: object
  readonly operations: AuthorityItemSpatialOperation[]
  readonly lightFlagsAt: { index: number; operation: ObjectLightPopulationOperation }[]
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: Map<string, Witness>
  readonly beforeRetained: Map<string, Witness>
  readonly beforeAllocator: number
  readonly records: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  allocator: number
  phase: 'collecting' | 'sealed' | 'applied' | 'published' | 'discarded'
  registration?: StagedEntityRegistration
}
declare const restoreBrand: unique symbol
export interface AuthorityProjectileBirthRestore {
  readonly [restoreBrand]: true
}
export interface PreparedProjectileBirthRestore {
  readonly lineage: AuthorityProjectileBirthRestore
  readonly image: OriginalProjectileBodiesCheckpoint
  readonly physical: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  readonly metadata: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  discard(): void
}
export interface PreparedProjectileBirthRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(registration: StagedEntityRegistration): PreparedProjectileBirthRestore
  discard(): void
}
interface RestoreScope {
  readonly owner: WeakRef<AuthorityProjectileBirths>
  readonly image: OriginalProjectileBodiesCheckpoint
  readonly before: Map<string, Witness>
  readonly beforeRetained: Map<string, Witness>
  readonly beforeAllocator: number
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly records: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  readonly beforeBodies: Map<Witness, RawEntityDocument>
  readonly afterBodies: Map<Witness, RawEntityDocument>
  readonly token: AuthorityProjectileBirthRestore
  registration: StagedEntityRegistration | null
  phase: 'collecting' | 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  physicalPhase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  prepare?: (registration: StagedEntityRegistration) => PreparedProjectileBirthRestore
  participants?: Readonly<{
    physical: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
    metadata: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  }>
}
const restores = new WeakMap<
  AuthorityProjectileBirthRestore,
  { scope: WeakRef<RestoreScope>; terminal: 'published' | 'discarded' | null }
>()
const restoredBaseFlags = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff))
type MotionGrant = import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion
type MotionWorld = import('./AuthorityOriginalSpellWorld').default
export interface AuthorityProjectileMotionPose {
  readonly location: Position
  readonly offset: Position
  readonly art: OriginalProjectileArtFrame
  readonly flags: readonly string[]
}
type CombatWord = 'flagsCombat' | 'flagsCombatDamage' | 'hitLoc'
export type AuthorityProjectileMotionStep = Readonly<{
  kind: 'aid' | 'move' | 'offset' | 'combat' | 'destroy'
  before: AuthorityProjectileMotionPose
  after: AuthorityProjectileMotionPose
}>
interface MotionWork {
  readonly world: WeakRef<MotionWorld>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly witness: Witness
  readonly before: RawEntityDocument
  readonly initial: AuthorityProjectileMotionPose
  after: RawEntityDocument
  pose: AuthorityProjectileMotionPose
  readonly steps: AuthorityProjectileMotionStep[]
  readonly combatWrites: Set<CombatWord>
  sealed: boolean
}
const assertDraft = ScriptEngine.prototype.assertDraft,
  stageEntity = Manager.prototype.stageEntity,
  setEach = Set.prototype.forEach,
  assertRegistration = Manager.prototype.assertStagedRegistration,
  own = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  apply = Reflect.apply,
  arrayIncludes = Array.prototype.includes
function fail(s: string): never {
  throw Object.assign(new Error('Authority projectile birth: ' + s), { code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_BIRTH' })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
function word(v: number): number {
  check(Number.isInteger(v) && v >= -0x80000000 && v <= 0xffffffff, 'native32 projectile word required')
  return v >>> 0
}
function target(value: object): object {
  if (!types.isProxy(value)) return value
  const t = readPrototypeNativeComponentGetTarget(value)
  check(t, 'unknown projectile Proxy refused')
  return t
}
function direct(value: object, key: PropertyKey): unknown {
  let v: object | null = target(value)
  for (let n = 0; v && n < 16; n++, v = prototype(v)) {
    check(!types.isProxy(v), 'unknown projectile prototype Proxy refused')
    const d = own(v, key)
    if (d) {
      check(Object.hasOwn(d, 'value'), 'projectile DATA accessor refused')
      return d.value
    }
  }
  return undefined
}
/** Reproduce only the defining Prototype module's verified DATA fallback;
 * never execute an unknown get trap or use a shape to approve a proxy. */
function data(value: object, key: PropertyKey, depth = 0): unknown {
  check(depth < 16, 'projectile fallback exceeds bounds')
  const t = target(value),
    v = direct(t, key)
  if (v !== undefined) return v
  const p = direct(t, '_prototype')
  return p && typeof p === 'object' ? data(p, key, depth + 1) : undefined
}
function sameSource(input: unknown, expected: unknown, depth = 0): boolean {
  if (depth > 32) return false
  if (input === null || typeof input !== 'object') return input === expected
  const actual = target(input)
  if (actual instanceof Flags) {
    if (!Array.isArray(expected)) return false
    const values: unknown[] = []
    try {
      apply(setEach, data(actual, '_set'), [(v: unknown) => values.push(v)])
    } catch {
      return false
    }
    return isDeepStrictEqual(values, expected)
  }
  if (
    Array.isArray(expected) &&
    expected.length === 2 &&
    expected.every(x => typeof x === 'number') &&
    !Array.isArray(actual)
  )
    return data(actual, 'x') === expected[0] && data(actual, 'y') === expected[1]
  if (!expected || typeof expected !== 'object' || Array.isArray(actual) !== Array.isArray(expected)) return false
  const ignored = new Set(['entity', '_originalData', '_propName', '_parent', '_prototype', 'observers']),
    keys = Object.keys(expected),
    p = direct(actual, '_prototype'),
    inherited = p && typeof p === 'object' ? data(p, '_originalData') : undefined,
    sourceKeys = new Set([
      ...Reflect.ownKeys(actual),
      ...(inherited && typeof inherited === 'object' ? Reflect.ownKeys(target(inherited)) : []),
    ]),
    extras = [...sourceKeys].filter(k => !ignored.has(String(k)) && !keys.includes(String(k)) && k !== 'length')
  if (extras.some(k => k !== 'flags' || !sameSource(data(actual, k), [], depth + 1))) return false
  return keys.every(k => sameSource(data(actual, k), Reflect.get(expected, k), depth + 1))
}

/** Owns real Manager staging lifetimes independently of inventory. The common
 * coordinator alone registers allocations; publication of original Source
 * worlds additionally requires their actual reference/Ground/light join.
 * No ItemRecord, numeric handle, or initial-modern lineage is fabricated. */
export default class AuthorityProjectileBirths {
  readonly #manager: WeakRef<Manager>
  readonly #engine: WeakRef<ScriptEngine>
  readonly #transactions: WeakRef<AuthorityItemTransactions>
  readonly #ownership: WeakRef<InventoryOwnership>
  readonly #map: WeakRef<AuthorityMap>
  readonly #player: WeakRef<ActorEntity>
  readonly #maps: WeakRef<ReadonlyMap<string, AuthorityMap>>
  readonly #catalog: OriginalProjectileBirthContent
  readonly #terrains: OriginalItemBirthTerrains
  readonly #artCatalog: OriginalProjectileArtContent | undefined
  readonly #contentIdentity: string
  readonly #canonical: WeakRef<object>
  readonly #scopes = new WeakMap<ScriptTransactionDraft, Scope>()
  readonly #pending = new Set<Scope>()
  readonly #proofs = new WeakMap<object, Witness>()
  readonly #motions = new WeakMap<MotionGrant, MotionWork>()
  #records = new Map<string, Witness>()
  #retained = new Map<string, Witness>()
  #allocator = 1
  #identityFloor = 1
  #closed = false
  #restore: RestoreScope | null = null
  constructor(o: AuthorityProjectileBirthOptions) {
    assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
    assertAuthorityAllocationTransactions(o.transactions, o.engine, o.manager)
    assertOriginalProjectileBirthContent(o.catalog)
    assertOriginalItemBirthTerrains(o.terrains)
    if (o.artCatalog) assertOriginalProjectileArtContent(o.artCatalog)
    check(
      o.transactions.ownership === o.ownership &&
        o.map.entityManager === (o.manager as unknown) &&
        o.maps.get(o.map.id!) === o.map,
      'actual projectile world bindings required',
    )
    assertOriginalProjectileBirthPrototype(o.manager, o.catalog.template)
    this.#canonical = new WeakRef(o.manager.prototypes.get('5048')!)
    this.#manager = new WeakRef(o.manager)
    this.#engine = new WeakRef(o.engine)
    this.#transactions = new WeakRef(o.transactions)
    this.#ownership = new WeakRef(o.ownership)
    this.#map = new WeakRef(o.map)
    this.#player = new WeakRef(o.player)
    this.#maps = new WeakRef(o.maps)
    this.#catalog = o.catalog
    this.#terrains = o.terrains
    this.#artCatalog = o.artCatalog
    this.#contentIdentity = o.artCatalog
      ? createHash('sha256')
          .update(JSON.stringify([o.catalog.identity, o.artCatalog.identity]))
          .digest('hex')
      : o.catalog.identity
  }
  #bindings(draft?: ScriptTransactionDraft) {
    check(!this.#closed, 'projectile owner disposed')
    const manager = this.#manager.deref(),
      engine = this.#engine.deref(),
      transactions = this.#transactions.deref(),
      ownership = this.#ownership.deref(),
      map = this.#map.deref(),
      player = this.#player.deref(),
      maps = this.#maps.deref()
    check(manager && engine && transactions && ownership && map && player && maps, 'projectile world expired')
    if (draft !== undefined) apply(assertDraft, engine, [draft])
    assertInventoryOwnershipBindings(ownership, map, player)
    assertAuthorityAllocationTransactions(transactions, engine, manager)
    check(map.entityManager === (manager as unknown) && maps.get(map.id!) === map, 'projectile world changed')
    check(manager.prototypes.get('5048') === this.#canonical.deref(), 'canonical projectile prototype replaced')
    assertOriginalProjectileBirthPrototype(manager, this.#catalog.template)
    return { manager, engine, transactions, ownership, map, player, maps }
  }
  assertBindings(manager: Manager, engine: ScriptEngine, ownership: InventoryOwnership): void {
    const o = this.#bindings()
    check(o.manager === manager && o.engine === engine && o.ownership === ownership, 'foreign projectile owner tuple')
  }
  /** Reference lineage stays with this exact world and allocation owner. The
   * defining exports below bypass public lifecycle method replacements. */
  assertReferenceBindings(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
    const o = this.#bindings()
    check(o.manager === manager && o.maps === maps, 'foreign projectile reference world')
  }
  #assert(w: Witness): void {
    const o = this.#bindings(),
      e = w.entity
    assertManagerSpatialAllocation(o.manager, w.stamp, e)
    assertOriginalProjectileBirthTemplate(this.#catalog.template, this.#catalog)
    check(
      this.#proofs.get(e) === w &&
        e.manager === o.manager &&
        e.id === w.declaration.id &&
        e.sourcePath === w.declaration.id &&
        e.map === w.map &&
        o.maps.get(w.declaration.mapId) === w.map &&
        e.prototype === w.prototype,
      'projectile allocation identity changed',
    )
    check(
      e.components === w.components &&
        e.components.length === w.tokens.length &&
        e.components.every(
          (t, i) =>
            t === w.tokens[i] &&
            data(e, (t.componentName || t.name)[0]!.toLowerCase() + (t.componentName || t.name).slice(1)) ===
              w.objects[i],
        ),
      'projectile component links changed',
    )
    check(
      w.objects.every(
        (c, i) => data(c, '_prototype') === w.sourcePrototypes[i] && data(c, '_parent') === w.sourceParents[i],
      ),
      'projectile source prototype/parent identity changed',
    )
    for (const [k, v] of Object.entries(w.expected)) {
      const actual = data(e, k[0]!.toLowerCase() + k.slice(1))
      if (!sameSource(actual, v)) {
        const fields =
          v && typeof v === 'object'
            ? Object.keys(v).filter(
                key => !actual || typeof actual !== 'object' || !sameSource(data(actual, key), Reflect.get(v, key)),
              )
            : []
        fail('projectile fields differ from source and this draft: ' + k + '.' + fields.join(','))
      }
    }
  }
  #scope(draft: ScriptTransactionDraft): Scope {
    check(!this.#restore, 'projectile restore reserves births')
    const o = this.#bindings(draft),
      old = this.#scopes.get(draft)
    if (old) {
      check(old.phase === 'collecting', 'projectile draft sealed')
      return old
    }
    check(this.#pending.size === 0, 'another projectile draft is pending')
    for (const w of this.#retained.values()) this.#assert(w)
    const scope: Scope = {
      nonce: Object.freeze({}),
      operations: [],
      lightFlagsAt: [],
      draft: new WeakRef(draft),
      before: this.#records,
      beforeRetained: this.#retained,
      beforeAllocator: this.#allocator,
      records: new Map(this.#records),
      retained: new Map(this.#retained),
      allocator: Math.max(this.#allocator, this.#identityFloor),
      allocations: [],
      phase: 'collecting',
    }
    this.#scopes.set(draft, scope)
    this.#pending.add(scope)
    const owner = new WeakRef(this),
      current = () => {
        const s = owner.deref()
        check(s, 'projectile owner expired')
        s.#checkScope(scope)
        return s
      }
    try {
      o.transactions.contribute(draft, {
        allocations: () => {
          current()
          return scope.allocations
        },
        preflight: () => {
          current()
        },
        seal: registration => {
          const s = current()
          check(scope.phase === 'collecting', 'projectile candidate already sealed')
          scope.registration = registration
          scope.phase = 'sealed'
          s.#checkScope(scope)
          return {
            preflight() {
              current()
            },
            apply() {
              const s = current()
              check(
                scope.phase === 'sealed' &&
                  s.#records === scope.before &&
                  s.#retained === scope.beforeRetained &&
                  s.#allocator === scope.beforeAllocator,
                'projectile metadata superseded',
              )
              s.#records = scope.records
              s.#retained = scope.retained
              s.#allocator = scope.allocator
              scope.phase = 'applied'
            },
            rollback() {
              const s = current()
              if (scope.phase === 'applied') {
                s.#records = scope.before
                s.#retained = scope.beforeRetained
                s.#allocator = scope.beforeAllocator
                scope.phase = 'sealed'
              }
            },
          } satisfies OwnershipTransaction
        },
        discard: () => {
          const s = owner.deref()
          if (s) s.#discard(scope)
        },
        publish: () => {
          const s = current()
          check(scope.phase === 'applied', 'projectile metadata must apply before publication')
          s.#identityFloor = Math.max(s.#identityFloor, scope.allocator)
          scope.phase = 'published'
          s.#pending.delete(scope)
        },
        validateCurrent: () => {
          current()
        },
      })
    } catch (e) {
      this.#pending.delete(scope)
      this.#scopes.delete(draft)
      throw e
    }
    return scope
  }
  #checkScope(scope: Scope): void {
    const o = this.#bindings()
    check(scope.phase !== 'discarded', 'projectile draft discarded')
    for (const w of scope.records.values()) {
      this.#assert(w)
      if (scope.registration) {
        check(
          scope.registration.entityRegistry.get(w.declaration.id) === w.entity,
          'projectile absent from actual candidate registry',
        )
        if (scope.allocations.includes(w.allocation)) {
          if (scope.phase === 'collecting' || scope.phase === 'sealed')
            o.manager.assertStagedEntityRegistration(w.entity, scope.registration)
          else check(o.manager.captureEntityAllocation(w.entity).isCurrent(), 'projectile registered lifetime changed')
        }
      }
    }
  }
  #discard(scope: Scope): void {
    if (scope.phase === 'discarded' || scope.phase === 'published') return
    check(scope.phase !== 'applied', 'undo projectile metadata before discard')
    const manager = this.#manager.deref()
    for (const allocation of [...scope.allocations].reverse()) {
      const w = this.#proofs.get(allocation.entity)
      if (w) {
        this.#proofs.delete(w.entity)
        if (manager) disposeManagerSpatialAllocation(manager, w.stamp)
      }
      allocation.dispose()
    }
    scope.phase = 'discarded'
    this.#pending.delete(scope)
    const draft = scope.draft.deref()
    if (draft) this.#scopes.delete(draft)
  }
  create(
    basicPrototype: 5028,
    mapId: string,
    location: readonly [number, number],
    draft: ScriptTransactionDraft,
  ): string {
    this.#bindings(draft)
    return draft.guard(() => {
      check(
        basicPrototype === 5028 &&
          Array.isArray(location) &&
          location.length === 2 &&
          location.every(v => Number.isInteger(v) && v >= 0),
        'actual projectile prototype and location required',
      )
      const o = this.#bindings(draft),
        map = o.maps.get(mapId)
      check(
        map &&
          map.id === mapId &&
          map.entityManager === (o.manager as unknown) &&
          map.getTile(location[0], location[1]),
        'projectile map/tile unavailable',
      )
      const terrain = this.#terrains.terrainAt(mapId, [location[0], location[1]])
      assertOriginalItemBirthTerrain(terrain)
      check(terrain.mapId === mapId && isDeepStrictEqual(terrain.location, location), 'projectile terrain differs')
      const scope = this.#scope(draft)
      check(scope.allocator <= 4096, 'projectile birth identity limit exceeded')
      const sequence = scope.allocator++,
        id = 'authority:projectile:' + sequence,
        raw = structuredClone(this.#catalog.template.sourceRaw)
      check(!scope.retained.has(id), 'retained projectile identities cannot be reused')
      raw.Base = {
        ...raw.Base!,
        prototype: 5048,
        location: [...location],
        flags: [...originalItemBirthBaseFlags(raw.Base!.flags as string[], terrain)],
      }
      const allocation = apply(stageEntity, o.manager, [id, raw]) as StagedEntityAllocation,
        e = allocation.entity
      try {
        Object.defineProperty(e, 'sourcePath', { value: id, writable: true, enumerable: true, configurable: true })
        Object.defineProperty(e, 'map', { value: map, writable: true, enumerable: true, configurable: true })
        const stamp = captureManagerSpatialAllocation(o.manager, e),
          declaration = Object.freeze({
            id,
            sequence,
            contentIdentity: this.#contentIdentity,
            basicPrototypeId: 5028 as const,
            prototypeId: 5048 as const,
            mapId,
            location: Object.freeze([...location]) as readonly [number, number],
          }),
          objects = e.components.map(
            t =>
              data(e, (t.componentName || t.name)[0]!.toLowerCase() + (t.componentName || t.name).slice(1)) as object,
          ),
          w: Witness = {
            declaration,
            entity: e,
            allocation,
            stamp,
            map,
            prototype: e.prototype,
            components: e.components,
            tokens: [...e.components],
            objects,
            sourcePrototypes: objects.map(c => data(c, '_prototype')),
            sourceParents: objects.map(c => data(c, '_parent')),
            expected: raw,
            artPreparations: [],
          }
        this.#proofs.set(e, w)
        scope.records.set(id, w)
        scope.retained.set(id, w)
        scope.allocations.push(allocation)
        this.#assert(w)
        // 4058E0 allocates and creates Find (4E3980), then 442260
        // marks Dynamic, inserts the loaded node and synchronizes lights.
        // 444270(mode2) refreshes Wading, synchronizes again, then masks
        // the SAME render147. Capture those operation-time values here.
        const actor = e as unknown as AuthorityEntity,
          sourceFlags = this.#catalog.template.sourceRaw.Base!.flags as string[],
          state = (flags: readonly string[]) =>
            captureAuthorityItemSpatialState(actor, {
              map,
              location: [location[0], location[1]],
              offset: [e.base.offset.x, e.base.offset.y],
              parent: null,
              inventory: flags.includes('Inventory'),
              destroyed: flags.includes('Destroyed'),
              off: flags.includes('Off'),
              baseFlags: flags,
            }),
          allocated = state(sourceFlags),
          entered = state([...new Set([...sourceFlags, 'Dynamic'])]),
          positioned = state(raw.Base!.flags as string[])
        for (const operation of [
          { kind: 'admit', actor, from: null, to: allocated },
          { kind: 'find-attach', actor, from: allocated, to: allocated },
          {
            kind: 'world-entry',
            actor,
            from: allocated,
            to: entered,
            loadedAt: { map, location: [location[0], location[1]] },
          },
          { kind: 'facts', actor, from: entered, to: positioned },
        ] as const)
          scope.operations.push(copyAuthorityItemSpatialOperation(operation))
        const index = scope.operations.length
        scope.lightFlagsAt.push(
          Object.freeze({
            index,
            operation: Object.freeze({
              kind: 'synchronize',
              actor,
              mapId,
              location: Object.freeze([location[0], location[1]]) as readonly [number, number],
              offset: positioned.offset,
            }),
          }),
          Object.freeze({ index, operation: Object.freeze({ kind: 'mask-render', actor, mask: 0xf9ffffff }) }),
        )
        return id
      } catch (error) {
        const w = this.#proofs.get(e)
        if (w) {
          this.#proofs.delete(e)
          disposeManagerSpatialAllocation(o.manager, w.stamp)
        }
        scope.records.delete(id)
        scope.retained.delete(id)
        if (scope.allocations.at(-1) === allocation) scope.allocations.pop()
        allocation.dispose()
        throw error
      }
    })
  }
  #selected(id: string, draft: ScriptTransactionDraft): Witness {
    this.#bindings(draft)
    const s = this.#scopes.get(draft),
      w = s?.records.get(id)
    check(
      s?.phase === 'collecting' && w && s.allocations.includes(w.allocation),
      'actual new projectile from this collecting draft required',
    )
    this.#assert(w)
    return w
  }
  setCombatWord(
    id: string,
    key: 'flagsCombat' | 'flagsCombatDamage' | 'hitLoc',
    value: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#bindings(draft)
    draft.guard(() => {
      const w = this.#selected(id, draft)
      check(['flagsCombat', 'flagsCombatDamage', 'hitLoc'].includes(key), 'projectile field outside initial kernel')
      const v =
        key === 'hitLoc'
          ? (check(
              Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
              'signed projectile hit location required',
            ),
            value)
          : word(value)
      ;(w.expected.Projectile as Record<string, unknown>)[key] = v
      w.entity.projectile![key] = v
      this.#assert(w)
    })
  }
  setWeapon(id: string, weapon: ItemEntity | null, draft: ScriptTransactionDraft): void {
    const o = this.#bindings(draft)
    draft.guard(() => {
      const w = this.#selected(id, draft)
      if (weapon !== null)
        check(
          o.ownership.itemView(weapon.sourcePath, draft)?.entity === weapon &&
            o.manager.entities.get(weapon.id) === (weapon as unknown),
          'actual current world weapon required',
        )
      const selected = weapon?.sourcePath ?? null
      ;(w.expected.Projectile as Record<string, unknown>).parentWeaponId = selected
      w.entity.projectile!.parentWeaponId = selected
      this.#assert(w)
    })
  }
  /** Prepare only this real collecting-draft allocation. The new Visual is
   * derived from verified ART bytes; relative bounds are a presentation intent,
   * not an invented native viewport/rectangle cache or Source admission. */
  prepareCurrentArt(id: string, aid: number, draft: ScriptTransactionDraft): AuthorityPreparedProjectileArt | null {
    this.#bindings(draft)
    return draft.guard(() => {
      const w = this.#selected(id, draft),
        next = word(aid),
        flags = w.expected.Base!.flags as string[]
      if (apply(arrayIncludes, flags, ['Destroyed'])) return null
      check(this.#artCatalog, 'pending projectile ART requires its captured source closure')
      assertOriginalProjectileArtContent(this.#artCatalog)
      const visual = w.expected.Visual as { classes: { current: Record<string, unknown> } },
        beforeAid = visual.classes.current.rawId
      check(typeof beforeAid === 'number', 'explicit current projectile AID required')
      const before = readOriginalProjectileArtFrame(this.#artCatalog, beforeAid),
        after = readOriginalProjectileArtFrame(this.#artCatalog, next),
        a = before.bounds,
        b = after.bounds,
        left = Math.min(a.left, b.left),
        top = Math.min(a.top, b.top),
        relativeDirtyBounds = Object.freeze({
          left,
          top,
          width: Math.max(a.left + a.width, b.left + b.width) - left,
          height: Math.max(a.top + a.height, b.top + b.height) - top,
        })
      const actor = w.entity as unknown as AuthorityEntity,
        scope = this.#scopes.get(draft)!,
        pose = {
          map: w.map,
          location: w.declaration.location,
          offset: [w.entity.base.offset.x, w.entity.base.offset.y] as const,
          parent: null,
          inventory: flags.includes('Inventory'),
          destroyed: flags.includes('Destroyed'),
          off: flags.includes('Off'),
          baseFlags: flags,
        },
        from = captureAuthorityItemSpatialState(actor, pose)
      visual.classes.current = { ...after.visual }
      w.entity.visual!.classes.current = { ...after.visual }
      const to = captureAuthorityItemSpatialState(actor, pose)
      scope.operations.push(copyAuthorityItemSpatialOperation({ kind: 'facts', actor, from, to }))
      const reading = Object.freeze({
        profile: 'pending-projectile-source-art-preparation-v1' as const,
        id,
        sequence: w.artPreparations.length + 1,
        before,
        after,
        relativeDirtyBounds,
        sourcePresentationJoined: false as const,
      })
      w.artPreparations.push(reading)
      this.#assert(w)
      return reading
    })
  }
  readPending(id: string, draft: ScriptTransactionDraft) {
    const w = this.#selected(id, draft),
      e = w.entity
    return Object.freeze({
      id: w.declaration.id,
      basicPrototypeId: 5028 as const,
      prototypeId: 5048 as const,
      mapId: w.declaration.mapId,
      location: w.declaration.location,
      baseFlags: Object.freeze([...e.base.flags]),
      flagsCombat: e.projectile!.flagsCombat,
      flagsCombatDamage: e.projectile!.flagsCombatDamage,
      hitLoc: e.projectile!.hitLoc,
      parentWeaponId: e.projectile!.parentWeaponId,
      currentAid: data(data(data(e.visual!, 'classes') as object, 'current') as object, 'rawId') as number,
      preparedArt: w.artPreparations.at(-1) ?? null,
      registered: false as const,
      privateManagerLifetimeVerified: true as const,
    })
  }
  static #memberReader(
    owner: WeakRef<AuthorityProjectileBirths>,
    target: WeakRef<Entity>,
    witness: WeakRef<Witness>,
    active: boolean,
    restore?: AuthorityProjectileBirthRestore,
  ): () => void {
    return () => {
      const s = owner.deref(),
        e = target.deref(),
        w = witness.deref()
      check(s && e && w && s.#proofs.get(e) === w, 'expired projectile lineage')
      const current = s.#member(e as unknown as AuthorityEntity, restore)
      check(current && current.active === active, 'projectile activation lineage changed')
    }
  }
  #member(entity: AuthorityEntity, restore?: AuthorityProjectileBirthRestore) {
    check(!this.#closed, 'projectile owner disposed')
    const w = this.#proofs.get(entity)
    if (!w) return null
    const scope = restore ? this.#restoreScope(restore) : null,
      retained = scope?.retained ?? this.#retained,
      records = scope?.records ?? this.#records,
      pending = scope
        ? null
        : [...this.#pending].find(s => s.phase !== 'discarded' && s.records.get(w.declaration.id) === w)
    if (retained.get(w.declaration.id) !== w && !pending) return null
    this.#assert(w)
    const active = records.get(w.declaration.id) === w || !!pending
    return Object.freeze({
      declaration: w.declaration,
      template: this.#catalog.template,
      active,
      assertCurrent: AuthorityProjectileBirths.#memberReader(
        new WeakRef(this),
        new WeakRef(w.entity),
        new WeakRef(w),
        active,
        restore,
      ),
    })
  }
  sourceMember(entity: AuthorityEntity) {
    return this.#member(entity)
  }
  referenceMember(
    entity: AuthorityEntity,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    restore?: AuthorityProjectileBirthRestore,
    registry?: ReadonlyMap<string, Entity>,
  ) {
    check(this.#manager.deref() === manager && this.#maps.deref() === maps, 'foreign projectile reference world')
    if (registry) {
      check(
        restore && this.#restoreScope(restore).registration?.entityRegistry === registry,
        'foreign projectile restore registry',
      )
    }
    return this.#member(entity, restore)
  }
  pendingReferenceAllocation(
    id: string,
    draft: ScriptTransactionDraft,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
  ) {
    const o = this.#bindings(draft)
    check(o.manager === manager && o.maps === maps, 'foreign pending projectile reference world')
    const w = this.#selected(id, draft),
      member = this.#member(w.entity as unknown as AuthorityEntity)
    check(member, 'actual pending projectile lineage required')
    const flags = w.expected.Base!.flags as string[]
    return Object.freeze({
      entity: w.entity,
      member,
      engine: o.engine,
      transactions: o.transactions,
      destroyed: apply(arrayIncludes, flags, ['Destroyed']) as boolean,
      dynamic: apply(arrayIncludes, flags, ['Dynamic']) as boolean,
    })
  }
  /** Exact sealed, quiescent constructor plan. This grants neither native
   * viewport/rectangle work nor a collecting Attack/goal36 presentation join.
   * A changed CurrentAid must first acquire that separate canonical owner. */
  worldPlan(
    draft: ScriptTransactionDraft,
    native?: {
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
    },
  ): AuthorityProjectileWorldPlan | undefined {
    this.#bindings()
    const scope = this.#scopes.get(draft)
    if (!scope) return undefined
    check(
      scope.draft.deref() === draft && scope.phase === 'sealed' && scope.registration,
      'exact sealed projectile draft required',
    )
    this.#checkScope(scope)
    check(
      scope.registration.entities.length === scope.allocations.length &&
        scope.allocations.every(a => scope.registration!.entities.includes(a.entity)),
      'projectile construction cannot adopt another allocating contributor',
    )
    if (native) {
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        o = this.#bindings(),
        reading = api.readAuthorityOriginalProjectileRegistrationWorld(
          native.world,
          native.grant,
          o.transactions,
          draft,
        )
      check(
        reading.registration === scope.registration && reading.registry === scope.registration.entityRegistry,
        'actual Native projectile registration association required',
      )
    } else
      for (const allocation of scope.allocations) {
        const w = this.#proofs.get(allocation.entity)
        check(
          w && w.artPreparations.length === 0,
          'prepared CurrentAid requires its separate canonical Source presentation join',
        )
      }
    return Object.freeze({
      nonce: scope.nonce,
      operations: Object.freeze([...scope.operations]),
      unavailable: Object.freeze([]),
      lightFlagsAt: Object.freeze([...scope.lightFlagsAt]),
    })
  }
  /** Immutable ART metadata for this owner's genuine committed allocation.
   * It grants no movement, current-AID, destruction or transaction permission. */
  committedArt(entity: AuthorityEntity): OriginalProjectileArtFrame {
    const o = this.#bindings(),
      w = this.#proofs.get(entity)
    check(
      w && this.#records.get(w.declaration.id) === w && o.manager.entities.get(w.declaration.id) === w.entity,
      'actual committed projectile allocation required',
    )
    this.#assert(w)
    check(this.#artCatalog, 'committed projectile ART requires its captured source closure')
    const aid = data(data(data(w.entity.visual!, 'classes') as object, 'current') as object, 'rawId')
    check(typeof aid === 'number', 'actual committed projectile current AID required')
    return readOriginalProjectileArtFrame(this.#artCatalog, aid)
  }
  /** A retained grant is minted only by the genuine running goal36 callback.
   * No component is changed while collecting. The immutable birth declaration
   * remains separate from this owner's evolving live body. */
  #motion(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft, active: boolean): MotionWork {
    check(!this.#restore, 'projectile restore reserves motion')
    const o = this.#bindings(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      selected = api.readAuthorityOriginalProjectileMotionWorld(world, grant, this, draft)
    check(
      selected.manager === o.manager &&
        selected.engine === o.engine &&
        selected.phase === 'preparing' &&
        (!active || selected.active),
      'actual running projectile motion grant required',
    )
    const w = this.#proofs.get(selected.actor)
    check(
      w && this.#records.get(w.declaration.id) === w && o.manager.entities.get(w.declaration.id) === w.entity,
      'actual committed motion allocation required',
    )
    this.#assert(w)
    const old = this.#motions.get(grant)
    if (old) {
      check(
        old.world.deref() === world &&
          old.draft.deref() === draft &&
          old.witness === w &&
          old.before === w.expected &&
          !old.sealed,
        'projectile motion prefix changed',
      )
      return old
    }
    check(active && this.#artCatalog, 'active projectile ART owner required')
    const raw = w.expected,
      base = raw.Base!,
      visual = raw.Visual as { classes: { current: { rawId: number } } },
      pose: AuthorityProjectileMotionPose = Object.freeze({
        location: Object.freeze([...(base.location as Position)]) as Position,
        offset: Object.freeze([...(base.offset as Position)]) as Position,
        art: readOriginalProjectileArtFrame(this.#artCatalog, visual.classes.current.rawId),
        flags: Object.freeze([...(base.flags as string[])]),
      }),
      made: MotionWork = {
        world: new WeakRef(world),
        draft: new WeakRef(draft),
        witness: w,
        before: raw,
        initial: pose,
        after: structuredClone(raw),
        pose,
        steps: [],
        combatWrites: new Set(),
        sealed: false,
      }
    this.#motions.set(grant, made)
    return made
  }
  motionPose(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft): AuthorityProjectileMotionPose {
    return this.#motion(world, grant, draft, true).pose
  }
  motionCombat(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft) {
    const s = this.#motion(world, grant, draft, true),
      p = s.after.Projectile as Record<string, unknown>
    return Object.freeze({
      flags: p.flagsCombat as number,
      damageFlags: p.flagsCombatDamage as number,
      hitLocation: p.hitLoc as number,
      weaponId: p.parentWeaponId as string | null,
      destroyed: s.pose.flags.includes('Destroyed'),
    })
  }
  stageMotionCombat(
    world: MotionWorld,
    grant: MotionGrant,
    draft: ScriptTransactionDraft,
    key: CombatWord,
    value: number,
  ): void {
    const s = this.#motion(world, grant, draft, true)
    check(
      key === 'flagsCombat' || key === 'flagsCombatDamage' || key === 'hitLoc',
      'committed projectile combat word outside kernel',
    )
    const v =
      key === 'hitLoc'
        ? (check(
            Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
            'signed hit location required',
          ),
          value)
        : word(value)
    ;(s.after.Projectile as Record<string, unknown>)[key] = v
    s.combatWrites.add(key)
    s.steps.push(Object.freeze({ kind: 'combat', before: s.pose, after: s.pose }))
  }
  stageMotionDestroyed(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft): void {
    const s = this.#motion(world, grant, draft, true),
      before = s.pose,
      flags = [...before.flags]
    if (!flags.includes('Destroyed')) flags.push('Destroyed')
    const after = Object.freeze({ ...before, flags: Object.freeze(flags) })
    s.after.Base = { ...s.after.Base!, flags }
    s.pose = after
    s.steps.push(Object.freeze({ kind: 'destroy', before, after }))
  }
  destructionProfile(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft): void {
    const s = this.#motion(world, grant, draft, true)
    check(Object.keys(this.#catalog.template.slots).length === 0, 'projectile template Script slots changed')
    // The initial projectile has no native spell64/effect state to stop. A
    // later populated spell body must acquire that separate actual owner.
    const spell = s.after.Spell as Record<string, unknown> | undefined
    check(
      !spell || Object.entries(spell).every(([k, v]) => k === 'flags' && Array.isArray(v) && v.length === 0),
      'projectile destruction needs its populated spell cleanup owner',
    )
  }
  stageMotionArt(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft, aid: number): void {
    const s = this.#motion(world, grant, draft, true)
    check(!s.pose.flags.includes('Destroyed'), 'destroyed projectile ART setter refused')
    const art = readOriginalProjectileArtFrame(this.#artCatalog!, word(aid)),
      before = s.pose,
      after = Object.freeze({ ...before, art })
    ;(s.after.Visual as { classes: { current: unknown } }).classes.current = { ...art.visual }
    s.pose = after
    s.steps.push(Object.freeze({ kind: 'aid', before, after }))
  }
  stageMotionPose(
    world: MotionWorld,
    grant: MotionGrant,
    draft: ScriptTransactionDraft,
    location: Position,
    offset: Position,
  ): void {
    const s = this.#motion(world, grant, draft, true),
      before = s.pose
    check(
      Array.isArray(location) &&
        location.length === 2 &&
        location.every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff) &&
        Array.isArray(offset) &&
        offset.length === 2 &&
        offset.every(v => Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff),
      'native projectile pose required',
    )
    check(
      !before.flags.includes('Destroyed') && s.witness.map.getTile(location[0], location[1]),
      'live projectile destination tile required',
    )
    const moved = location[0] !== before.location[0] || location[1] !== before.location[1],
      flags = [...before.flags]
    //444270(mode1/2) refreshes Wading only for a LOCATION change. Offset-only
    //4423E0 calls mode0 and must not consult terrain or change Base flags.
    if (moved && !flags.includes('DisallowWading')) {
      const terrain = this.#terrains.terrainAt(s.witness.declaration.mapId, location)
      assertOriginalItemBirthTerrain(terrain)
      const index = flags.indexOf('Wading')
      if (index !== -1) flags.splice(index, 1)
      if (terrain.wading) flags.push('Wading')
    }
    const after = Object.freeze({
      ...before,
      location: Object.freeze([...location]) as Position,
      offset: Object.freeze([...offset]) as Position,
      flags: Object.freeze(flags),
    })
    s.after.Base = { ...s.after.Base!, location: [...location], offset: [...offset], flags }
    s.pose = after
    s.steps.push(Object.freeze({ kind: moved ? 'move' : 'offset', before, after }))
  }
  prepareMotion(world: MotionWorld, grant: MotionGrant, draft: ScriptTransactionDraft) {
    const s = this.#motion(world, grant, draft, false)
    check(s.steps.length > 0, 'nonempty committed projectile motion required')
    s.sealed = true
    const w = s.witness,
      before = s.before,
      after = s.after,
      base = target(w.entity.base),
      classes = target(data(w.entity.visual!, 'classes') as object),
      flags = new Flags()
    flags.add([...s.pose.flags])
    const values = [
        ...(s.steps.some(v => v.kind === 'move')
          ? [{ object: base, key: 'location', value: new Location(...s.pose.location) }]
          : []),
        ...(s.steps.some(v => v.kind === 'move' || v.kind === 'offset')
          ? [{ object: base, key: 'offset', value: new Vec2(...s.pose.offset) }]
          : []),
        ...(isDeepStrictEqual(s.initial.flags, s.pose.flags) ? [] : [{ object: base, key: 'flags', value: flags }]),
        ...(s.steps.some(v => v.kind === 'aid')
          ? [{ object: classes, key: 'current', value: { ...s.pose.art.visual } }]
          : []),
        ...(['flagsCombat', 'flagsCombatDamage', 'hitLoc'] as const)
          .filter(key => s.combatWrites.has(key))
          .map(key => ({
            object: target(w.entity.projectile!),
            key,
            value: (after.Projectile as Record<string, unknown>)[key],
          })),
      ],
      writes = values.map(v => {
        const descriptor = own(v.object, v.key)
        check(
          (!descriptor && Object.isExtensible(v.object)) ||
            (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable),
          'owned configurable projectile DATA required',
        )
        return { ...v, descriptor }
      })
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const authority = () => {
        const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
          a = api.readAuthorityOriginalProjectileMotionWorld(world, grant, this, draft)
        check(
          a.actor === (w.entity as unknown) && s.world.deref() === world && s.draft.deref() === draft,
          'projectile motion authority expired',
        )
        return a
      },
      validate = (installed: boolean) => {
        this.#bindings()
        check(
          this.#records.get(w.declaration.id) === w && w.expected === (installed ? after : before),
          'projectile motion body identity changed',
        )
        this.#assert(w)
        for (const v of writes) {
          const d = own(v.object, v.key),
            expected = installed
              ? { value: v.value, writable: true, enumerable: true, configurable: true }
              : v.descriptor
          check(
            d === undefined
              ? expected === undefined
              : expected !== undefined &&
                  d.value === expected.value &&
                  d.writable === expected.writable &&
                  d.enumerable === expected.enumerable &&
                  d.configurable === expected.configurable &&
                  d.get === expected.get &&
                  d.set === expected.set,
            'projectile motion own descriptor changed',
          )
        }
      },
      restore = () => {
        for (let i = writes.length - 1; i >= 0; i--) {
          const v = writes[i]!
          if (v.descriptor) Object.defineProperty(v.object, v.key, v.descriptor)
          else Reflect.deleteProperty(v.object, v.key)
        }
        w.expected = before
      }
    validate(false)
    const physical = Object.freeze({
      preflightApply: () => {
        check(phase === 'prepared' && authority().phase === 'sealed', 'sealed projectile motion required')
        validate(false)
      },
      apply: () => {
        check(phase === 'prepared' && authority().phase === 'applied', 'installed common projectile required')
        validate(false)
        try {
          for (const v of writes)
            Object.defineProperty(v.object, v.key, {
              value: v.value,
              writable: true,
              enumerable: true,
              configurable: true,
            })
          w.expected = after
          validate(true)
          phase = 'applied'
        } catch (error) {
          restore()
          throw error
        }
      },
      preflightRollback: () => {
        check(phase === 'prepared' || phase === 'applied', 'reversible projectile motion required')
        authority()
        validate(phase === 'applied')
      },
      rollback: () => {
        check(phase === 'prepared' || phase === 'applied', 'projectile motion undo replay')
        authority()
        validate(phase === 'applied')
        if (phase === 'applied') {
          restore()
          validate(false)
        }
        phase = 'undone'
      },
      publish: () => {
        check(phase === 'applied' && authority().phase === 'applied', 'applied projectile motion required')
        validate(true)
        phase = 'published'
      },
      discard: () => {
        if (phase === 'discarded') return
        check(phase !== 'applied', 'undo projectile motion before discard')
        phase = 'discarded'
        this.#motions.delete(grant)
      },
    })
    return Object.freeze({
      physical,
      actor: w.entity as unknown as AuthorityEntity,
      steps: Object.freeze([...s.steps]),
    })
  }
  committedCombat(entity: AuthorityEntity) {
    const o = this.#bindings(),
      w = this.#proofs.get(entity)
    check(
      w && this.#records.get(w.declaration.id) === w && o.manager.entities.get(w.declaration.id) === w.entity,
      'actual committed projectile required',
    )
    this.#assert(w)
    const p = w.expected.Projectile as Record<string, unknown>
    return Object.freeze({
      flags: p.flagsCombat as number,
      damageFlags: p.flagsCombatDamage as number,
      hitLocation: p.hitLoc as number,
      weaponId: p.parentWeaponId as string | null,
      destroyed: (w.expected.Base!.flags as string[]).includes('Destroyed'),
    })
  }
  counts() {
    this.#bindings()
    return Object.freeze({
      committed: this.#records.size,
      pending: [...this.#pending].reduce((n, s) => n + s.allocations.length, 0),
      nextSequence: this.#allocator,
      contentIdentity: this.#contentIdentity,
    })
  }
  #restoreScope(token: AuthorityProjectileBirthRestore): RestoreScope {
    const s =
      token && typeof token === 'object' && !types.isProxy(token) ? restores.get(token)?.scope.deref() : undefined
    check(
      s &&
        s.owner.deref() === this &&
        s.token === token &&
        s.phase !== 'discarded' &&
        (this.#restore === s || s.phase === 'published'),
      'foreign or expired projectile restore lineage',
    )
    const o = this.#bindings(),
      installed = s.phase === 'applied' || s.phase === 'published'
    check(
      this.#records === (installed ? s.records : s.before) &&
        this.#retained === (installed ? s.retained : s.beforeRetained) &&
        this.#allocator === (installed ? s.image.nextSequence : s.beforeAllocator),
      'projectile restore metadata changed',
    )
    if (s.registration) {
      const r = readManagerNativeRegistration(o.manager, s.registration, s.registration.entityRegistry)
      check(r.beforeRegistry === s.beforeRegistry, 'projectile restore belongs to another registration generation')
      if (installed)
        check(o.manager.entities === s.registration.entityRegistry, 'projectile restore registration is not installed')
    }
    return s
  }
  assertRestoreBindings(
    token: AuthorityProjectileBirthRestore,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
  ): void {
    const s = this.#restoreScope(token)
    check(
      this.#manager.deref() === manager && s.registration?.entityRegistry === registry,
      'foreign projectile restore registry',
    )
    for (const w of s.retained.values()) {
      this.#assert(w)
      check(registry.get(w.declaration.id) === w.entity, 'projectile restore allocation omitted or replaced')
    }
  }
  restoreImage(
    token: AuthorityProjectileBirthRestore,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
  ): OriginalProjectileBodiesCheckpoint {
    apply(restoreBindings, this, [token, manager, registry])
    return this.#restoreScope(token).image
  }
  #restoredRaw(body: OriginalProjectileBodyCheckpoint): RawEntityDocument {
    const o = this.#bindings(),
      d = body.declaration,
      map = o.maps.get(d.mapId)
    check(
      d.contentIdentity === this.#contentIdentity &&
        map &&
        map === o.map &&
        map.entityManager === (o.manager as unknown) &&
        map.getTile(...d.location) &&
        map.getTile(...body.location),
      'saved projectile content/map/tile differs',
    )
    const terrain = this.#terrains.terrainAt(d.mapId, [...d.location])
    assertOriginalItemBirthTerrain(terrain)
    check(
      terrain.mapId === d.mapId && isDeepStrictEqual(terrain.location, d.location),
      'saved projectile birth terrain differs',
    )
    check(
      body.baseFlags.includes('Dynamic') && body.baseFlags.every(f => restoredBaseFlags.includes(f)),
      'saved projectile base flags are outside native definitions',
    )
    const raw = structuredClone(this.#catalog.template.sourceRaw)
    raw.Base = {
      ...raw.Base!,
      prototype: 5048,
      location: [...body.location],
      offset: [...body.offset],
      flags: [...body.baseFlags],
    }
    const visual = raw.Visual as { classes: { current: { rawId: number } } }
    if (this.#artCatalog)
      visual.classes.current = { ...readOriginalProjectileArtFrame(this.#artCatalog, body.currentAid).visual } as {
        rawId: number
      }
    else
      check(
        visual.classes.current.rawId === body.currentAid,
        'changed saved projectile AID requires its verified ART catalog',
      )
    raw.Projectile = {
      ...raw.Projectile!,
      flagsCombat: body.flagsCombat,
      flagsCombatDamage: body.flagsCombatDamage,
      hitLoc: body.hitLoc,
      parentWeaponId: body.parentWeaponId,
    }
    return raw
  }
  #discardRestore(s: RestoreScope): void {
    if (s.phase === 'discarded' || s.phase === 'published') return
    check(
      s.phase !== 'applied' && s.physicalPhase !== 'applied',
      'undo projectile body and metadata before restore discard',
    )
    const o = this.#bindings()
    // Revoke candidate lineage before releasing pooled objects.
    s.phase = 'discarded'
    s.physicalPhase = 'discarded'
    const proof = restores.get(s.token)
    if (proof) proof.terminal = 'discarded'
    if (this.#restore === s) this.#restore = null
    for (let i = s.allocations.length - 1; i >= 0; i--) {
      const a = s.allocations[i]!,
        w = this.#proofs.get(a.entity)
      if (w) {
        this.#proofs.delete(a.entity)
        disposeManagerSpatialAllocation(o.manager, w.stamp)
      }
      a.dispose()
    }
  }
  /** Escaping receipts keep only weak owner/token links and detached image
   * data. Never close over a restore's pooled graph after its terminal step. */
  static #restoreHandle(
    owner: WeakRef<AuthorityProjectileBirths>,
    token: AuthorityProjectileBirthRestore,
    image: OriginalProjectileBodiesCheckpoint,
  ): PreparedProjectileBirthRestore {
    const call = (
        kind: 'physical' | 'metadata',
        operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
      ) => {
        if (operation === 'discard' && restores.get(token)?.terminal) return
        const target = owner.deref()
        check(target, 'projectile restore owner expired')
        const s = target.#restoreScope(token),
          part = s.participants?.[kind]
        check(part, 'projectile restore was not prepared')
        part[operation]?.()
      },
      participant = (kind: 'physical' | 'metadata') =>
        Object.freeze({
          preflightApply: () => call(kind, 'preflightApply'),
          apply: () => call(kind, 'apply'),
          preflightRollback: () => call(kind, 'preflightRollback'),
          rollback: () => call(kind, 'rollback'),
          publish: () => call(kind, 'publish'),
          discard: () => call(kind, 'discard'),
        })
    return Object.freeze({
      lineage: token,
      image,
      physical: participant('physical'),
      metadata: participant('metadata'),
      discard: () => {
        if (restores.get(token)?.terminal) return
        const target = owner.deref()
        check(target, 'projectile restore owner expired')
        target.#discardRestore(target.#restoreScope(token))
      },
    })
  }
  static #restoreResources(
    owner: WeakRef<AuthorityProjectileBirths>,
    token: AuthorityProjectileBirthRestore,
  ): PreparedProjectileBirthRestoreResources {
    return Object.freeze({
      get allocations() {
        if (restores.get(token)?.terminal) return Object.freeze([])
        const target = owner.deref()
        check(target, 'projectile restore owner expired')
        return Object.freeze([...target.#restoreScope(token).allocations])
      },
      prepare: (registration: StagedEntityRegistration) => {
        const target = owner.deref()
        check(target, 'projectile restore owner expired')
        const s = target.#restoreScope(token)
        check(s.prepare, 'projectile restore preparer expired')
        return s.prepare(registration)
      },
      discard: () => {
        if (restores.get(token)?.terminal) return
        const target = owner.deref()
        check(target, 'projectile restore owner expired')
        target.#discardRestore(target.#restoreScope(token))
      },
    })
  }
  /** Prepare canonical allocations and reversible body/ledger writers. The
   * caller must join them with References, Ground, lights and native goals;
   * no public checkpoint path is enabled by this component alone. */
  stageRestore(input: unknown): PreparedProjectileBirthRestoreResources {
    const o = this.#bindings()
    check(!this.#restore && this.#pending.size === 0, 'another projectile birth/restore transaction is pending')
    const phase = own(o.engine, 'phase'),
      disposed = own(o.engine, 'disposed')
    check(
      phase &&
        Object.hasOwn(phase, 'value') &&
        phase.value === 'idle' &&
        disposed &&
        Object.hasOwn(disposed, 'value') &&
        disposed.value === false,
      'projectile restoration requires the actual idle engine',
    )
    for (const w of this.#retained.values()) this.#assert(w)
    const image = readOriginalProjectileBodiesCheckpoint(input)
    check(image.contentIdentity === this.#contentIdentity, 'projectile restore content identity differs')
    const token = Object.freeze({}) as AuthorityProjectileBirthRestore,
      s: RestoreScope = {
        owner: new WeakRef(this),
        image,
        before: this.#records,
        beforeRetained: this.#retained,
        beforeAllocator: this.#allocator,
        beforeRegistry: o.manager.entities,
        records: new Map(),
        retained: new Map(this.#retained),
        allocations: [],
        beforeBodies: new Map(),
        afterBodies: new Map(),
        token,
        registration: null,
        phase: 'collecting',
        physicalPhase: 'prepared',
      }
    this.#restore = s
    restores.set(token, { scope: new WeakRef(s), terminal: null })
    try {
      for (const body of image.bodies) {
        const d = body.declaration,
          raw = this.#restoredRaw(body)
        let w = s.retained.get(d.id)
        if (w) {
          const a = w.declaration
          check(
            a.id === d.id &&
              a.sequence === d.sequence &&
              a.contentIdentity === d.contentIdentity &&
              a.basicPrototypeId === d.basicPrototypeId &&
              a.prototypeId === d.prototypeId &&
              a.mapId === d.mapId &&
              a.location[0] === d.location[0] &&
              a.location[1] === d.location[1],
            'retained projectile birth declaration changed',
          )
        } else {
          const allocation = apply(stageEntity, o.manager, [d.id, raw]) as StagedEntityAllocation,
            e = allocation.entity
          s.allocations.push(allocation)
          Object.defineProperty(e, 'sourcePath', { value: d.id, writable: true, enumerable: true, configurable: true })
          Object.defineProperty(e, 'map', { value: o.map, writable: true, enumerable: true, configurable: true })
          const stamp = captureManagerSpatialAllocation(o.manager, e),
            objects = e.components.map(
              t =>
                data(e, (t.componentName || t.name)[0]!.toLowerCase() + (t.componentName || t.name).slice(1)) as object,
            )
          const declaration = Object.freeze({
            id: d.id,
            sequence: d.sequence,
            contentIdentity: d.contentIdentity,
            basicPrototypeId: 5028 as const,
            prototypeId: 5048 as const,
            mapId: d.mapId,
            location: Object.freeze([...d.location]) as readonly [number, number],
          })
          w = {
            declaration,
            entity: e,
            allocation,
            stamp,
            map: o.map,
            prototype: e.prototype,
            components: e.components,
            tokens: [...e.components],
            objects,
            sourcePrototypes: objects.map(c => data(c, '_prototype')),
            sourceParents: objects.map(c => data(c, '_parent')),
            expected: raw,
            artPreparations: [],
          }
          this.#proofs.set(e, w)
          s.retained.set(d.id, w)
          this.#assert(w)
        }
        s.records.set(d.id, w)
        s.afterBodies.set(w, raw)
      }
      for (const w of s.retained.values()) {
        s.beforeBodies.set(w, w.expected)
        if (!s.records.has(w.declaration.id)) {
          const raw = structuredClone(w.expected),
            flags = raw.Base!.flags as string[]
          if (!flags.includes('Destroyed')) flags.push('Destroyed')
          s.afterBodies.set(w, raw)
        }
      }
      let consumed = false
      s.prepare = (registration: StagedEntityRegistration) => {
        check(!consumed && s.phase === 'collecting' && this.#restore === s, 'projectile restore resources consumed')
        consumed = true
        try {
          apply(assertRegistration, o.manager, [registration])
          const registry = registration.entityRegistry,
            info = readManagerNativeRegistration(o.manager, registration, registry)
          check(
            info.phase === 'prepared' &&
              info.beforeRegistry === s.beforeRegistry &&
              o.manager.entities === s.beforeRegistry,
            'actual prepared projectile restore registration required',
          )
          for (const a of s.allocations)
            check(
              registration.entities.includes(a.entity) && registry.get(a.entity.id) === a.entity,
              'saved projectile lacks actual registration allocation',
            )
          for (const body of image.bodies)
            if (body.parentWeaponId !== null) {
              let weapon: Entity | undefined
              for (const e of registry.values())
                if (e.sourcePath === body.parentWeaponId) {
                  check(!weapon, 'ambiguous saved projectile parent weapon')
                  weapon = e
                }
              check(weapon && weapon.base.type === 'Weapon', 'saved projectile parent weapon allocation required')
            }
          s.registration = registration
          s.phase = 'prepared'
          this.#restoreScope(token)
          const writes: { object: object; key: string; value: unknown; descriptor: PropertyDescriptor | undefined }[] =
            []
          for (const w of s.retained.values()) {
            const raw = s.afterBodies.get(w)!,
              b = raw.Base!,
              v = raw.Visual as { classes: { current: Record<string, unknown> } },
              p = raw.Projectile as Record<string, unknown>,
              flags = new Flags()
            flags.add(b.flags as string[])
            const values = [
              {
                object: target(w.entity.base),
                key: 'location',
                value: new Location(...(b.location as [number, number])),
              },
              { object: target(w.entity.base), key: 'offset', value: new Vec2(...(b.offset as [number, number])) },
              { object: target(w.entity.base), key: 'flags', value: flags },
              {
                object: target(data(w.entity.visual!, 'classes') as object),
                key: 'current',
                value: { ...v.classes.current },
              },
              ...['flagsCombat', 'flagsCombatDamage', 'hitLoc', 'parentWeaponId'].map(key => ({
                object: target(w.entity.projectile!),
                key,
                value: p[key],
              })),
            ]
            for (const v of values) {
              const descriptor = own(v.object, v.key)
              check(
                (!descriptor && Object.isExtensible(v.object)) ||
                  (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable),
                'owned configurable projectile restore DATA required',
              )
              writes.push({ ...v, descriptor })
            }
          }
          const validate = (installed: boolean) => {
              this.#restoreScope(token)
              for (const w of s.retained.values()) {
                check(
                  w.expected === (installed ? s.afterBodies : s.beforeBodies).get(w),
                  'projectile restore body prefix changed',
                )
                this.#assert(w)
              }
              for (const v of writes) {
                const d = own(v.object, v.key),
                  expected = installed
                    ? { value: v.value, writable: true, enumerable: true, configurable: true }
                    : v.descriptor
                check(
                  d === undefined
                    ? expected === undefined
                    : expected !== undefined &&
                        d.value === expected.value &&
                        d.writable === expected.writable &&
                        d.enumerable === expected.enumerable &&
                        d.configurable === expected.configurable &&
                        d.get === expected.get &&
                        d.set === expected.set,
                  'projectile restore DATA descriptor changed',
                )
              }
            },
            rewind = () => {
              for (let i = writes.length - 1; i >= 0; i--) {
                const v = writes[i]!
                if (v.descriptor) Object.defineProperty(v.object, v.key, v.descriptor)
                else Reflect.deleteProperty(v.object, v.key)
              }
              for (const w of s.retained.values()) w.expected = s.beforeBodies.get(w)!
            },
            release = () => {
              if (s.phase === 'published' && s.physicalPhase === 'published' && this.#restore === s)
                this.#restore = null
            }
          validate(false)
          const metadata = Object.freeze({
              preflightApply: () => {
                this.#restoreScope(token)
                check(s.phase === 'prepared', 'projectile metadata apply replay')
                validate(false)
              },
              apply: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'prepared' &&
                    o.manager.entities === registry &&
                    readManagerNativeRegistration(o.manager, registration, registry).phase === 'applied',
                  'install actual registration before projectile restore metadata',
                )
                validate(false)
                this.#records = s.records
                this.#retained = s.retained
                this.#allocator = image.nextSequence
                s.phase = 'applied'
              },
              preflightRollback: () => {
                this.#restoreScope(token)
                check(s.phase === 'prepared' || s.phase === 'applied', 'projectile metadata is not reversible')
              },
              rollback: () => {
                this.#restoreScope(token)
                check(s.physicalPhase !== 'applied', 'undo projectile physical fields before metadata')
                if (s.phase === 'applied') {
                  this.#records = s.before
                  this.#retained = s.beforeRetained
                  this.#allocator = s.beforeAllocator
                }
                s.phase = 'undone'
              },
              publish: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'applied' && s.physicalPhase === 'published',
                  'publish projectile physical restore before metadata',
                )
                s.phase = 'published'
                this.#identityFloor = Math.max(
                  this.#identityFloor,
                  image.identityFloor,
                  ...[...s.retained.values()].map(w => w.declaration.sequence + 1),
                )
                restores.get(token)!.terminal = 'published'
                release()
              },
              discard: () => this.#discardRestore(s),
            }),
            physical = Object.freeze({
              preflightApply: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'prepared' && s.physicalPhase === 'prepared',
                  'prepared projectile body restore required',
                )
                validate(false)
              },
              apply: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'applied' && s.physicalPhase === 'prepared',
                  'install projectile metadata before bodies',
                )
                validate(false)
                s.physicalPhase = 'applied'
                try {
                  for (const v of writes)
                    Object.defineProperty(v.object, v.key, {
                      value: v.value,
                      writable: true,
                      enumerable: true,
                      configurable: true,
                    })
                  for (const w of s.retained.values()) w.expected = s.afterBodies.get(w)!
                  validate(true)
                } catch (error) {
                  try {
                    rewind()
                    validate(false)
                    s.physicalPhase = 'prepared'
                  } catch (undo) {
                    throw new AggregateError([error, undo], 'Projectile body restore write and rewind failed', {
                      cause: error,
                    })
                  }
                  throw error
                }
              },
              preflightRollback: () => {
                this.#restoreScope(token)
                check(
                  s.physicalPhase === 'prepared' || s.physicalPhase === 'applied',
                  'projectile body is not reversible',
                )
                validate(s.physicalPhase === 'applied')
              },
              rollback: () => {
                this.#restoreScope(token)
                if (s.physicalPhase === 'applied') {
                  validate(true)
                  rewind()
                  validate(false)
                }
                s.physicalPhase = 'undone'
              },
              publish: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'applied' && s.physicalPhase === 'applied',
                  'applied projectile restore bodies required',
                )
                validate(true)
                s.physicalPhase = 'published'
                release()
              },
              discard: () => {
                check(s.physicalPhase !== 'applied', 'undo projectile physical restore before discard')
              },
            })
          s.participants = Object.freeze({ metadata, physical })
          return AuthorityProjectileBirths.#restoreHandle(new WeakRef(this), token, image)
        } catch (error) {
          this.#discardRestore(s)
          throw error
        }
      }
      return AuthorityProjectileBirths.#restoreResources(new WeakRef(this), token)
    } catch (error) {
      this.#discardRestore(s)
      throw error
    }
  }
  /** Whitelisted committed body state, never arbitrary saved ECS components.
   * World capture supplies the stronger all-lanes quiescence fence. */
  /** Retained allocations absent from this actual selected history partition.
   * The birth witness supplies their construction terrain; an ID or a flag
   * cannot authorize omission from an earlier terrain checkpoint. */
  omittedFutureTerrain(
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    token?: AuthorityProjectileBirthRestore,
  ): readonly Readonly<{ id: string; entity: Entity; wading: boolean }>[] {
    const o = this.#bindings()
    check(o.manager === manager, 'projectile terrain requires its genuine Manager')
    const scope = token ? this.#restoreScope(token) : null
    if (scope) apply(restoreBindings, this, [token, manager, registry])
    else
      check(
        !this.#restore && o.manager.entities === registry && ![...this.#pending].some(s => s.phase === 'applied'),
        'committed projectile terrain partition required',
      )
    const records = scope?.records ?? this.#records,
      retained = scope?.retained ?? this.#retained,
      rows: Readonly<{ id: string; entity: Entity; wading: boolean }>[] = []
    for (const [id, w] of retained) {
      if (records.has(id)) continue
      this.#assert(w)
      check(w.declaration.id === id && registry.get(id) === w.entity, 'omitted projectile terrain allocation differs')
      const terrain = this.#terrains.terrainAt(w.declaration.mapId, [...w.declaration.location])
      assertOriginalItemBirthTerrain(terrain)
      check(
        terrain.mapId === w.declaration.mapId &&
          terrain.location[0] === w.declaration.location[0] &&
          terrain.location[1] === w.declaration.location[1],
        'omitted projectile birth terrain differs',
      )
      const flags = originalItemBirthBaseFlags(this.#catalog.template.sourceRaw.Base!.flags as string[], terrain)
      rows.push(Object.freeze({ id, entity: w.entity, wading: flags.includes('Wading') }))
    }
    return Object.freeze(rows)
  }
  checkpointBodies(): OriginalProjectileBodiesCheckpoint {
    const o = this.#bindings(),
      records = this.#records,
      sequence = this.#allocator,
      floor = this.#identityFloor
    check(
      this.#pending.size === 0 && !this.#restore,
      'finish projectile birth/restore transaction before checkpoint capture',
    )
    const bodies: OriginalProjectileBodyCheckpoint[] = []
    for (const w of records.values()) {
      this.#assert(w)
      check(o.manager.entities.get(w.declaration.id) === w.entity, 'committed projectile registration required')
      const b = w.expected.Base!,
        p = w.expected.Projectile as Record<string, unknown>,
        v = w.expected.Visual as { classes: { current: { rawId: number } } },
        location = b.location as number[],
        offset = b.offset as number[]
      bodies.push(
        Object.freeze({
          declaration: w.declaration,
          location: Object.freeze([location[0]!, location[1]!]) as readonly [number, number],
          offset: Object.freeze([offset[0]!, offset[1]!]) as readonly [number, number],
          baseFlags: Object.freeze([...(b.flags as string[])]),
          currentAid: v.classes.current.rawId,
          flagsCombat: p.flagsCombat as number,
          flagsCombatDamage: p.flagsCombatDamage as number,
          hitLoc: p.hitLoc as number,
          parentWeaponId: p.parentWeaponId as string | null,
        }),
      )
    }
    const after = this.#bindings()
    check(
      this.#records === records &&
        this.#allocator === sequence &&
        this.#identityFloor === floor &&
        this.#pending.size === 0 &&
        after.manager === o.manager &&
        after.engine === o.engine,
      'projectile body checkpoint changed during capture',
    )
    for (const w of records.values()) this.#assert(w)
    return Object.freeze({
      contentIdentity: this.#contentIdentity,
      nextSequence: sequence,
      identityFloor: floor,
      bodies: Object.freeze(bodies),
    })
  }
  assertCheckpointable(): void {
    this.#bindings()
    check(
      this.#retained.size === 0 && this.#pending.size === 0 && !this.#restore,
      'projectile state requires versioned flight serialization',
    )
  }
  clear(): void {
    if (this.#closed) return
    if (this.#restore) this.#discardRestore(this.#restore)
    for (const s of [...this.#pending]) this.#discard(s)
    for (const w of this.#retained.values()) {
      this.#proofs.delete(w.entity)
      const m = this.#manager.deref()
      if (m) disposeManagerSpatialAllocation(m, w.stamp)
    }
    this.#records.clear()
    this.#retained.clear()
    this.#closed = true
  }
}

const futureProjectileTerrain = AuthorityProjectileBirths.prototype.omittedFutureTerrain
export function readAuthorityProjectileOmittedFutureTerrain(
  owner: AuthorityProjectileBirths,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  token?: AuthorityProjectileBirthRestore,
): ReturnType<AuthorityProjectileBirths['omittedFutureTerrain']> {
  return apply(futureProjectileTerrain, owner, [manager, registry, token])
}
const create = AuthorityProjectileBirths.prototype.create,
  setWord = AuthorityProjectileBirths.prototype.setCombatWord,
  setWeapon = AuthorityProjectileBirths.prototype.setWeapon,
  prepareCurrentArt = AuthorityProjectileBirths.prototype.prepareCurrentArt,
  worldPlan = AuthorityProjectileBirths.prototype.worldPlan,
  readPending = AuthorityProjectileBirths.prototype.readPending,
  bindings = AuthorityProjectileBirths.prototype.assertBindings,
  referenceBindings = AuthorityProjectileBirths.prototype.assertReferenceBindings,
  referenceMember = AuthorityProjectileBirths.prototype.referenceMember,
  pendingReferenceAllocation = AuthorityProjectileBirths.prototype.pendingReferenceAllocation
/** Defining routes bypass public method shadows. Class private fields and the
 * actual bound engine/Manager/Ownership remain the admission boundary. */
export function assertAuthorityProjectileBirthOwner(
  owner: AuthorityProjectileBirths,
  manager: Manager,
  engine: ScriptEngine,
  ownership: InventoryOwnership,
): void {
  apply(bindings, owner, [manager, engine, ownership])
}
export function assertAuthorityProjectileReferenceBindings(
  owner: AuthorityProjectileBirths,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): void {
  apply(referenceBindings, owner, [manager, maps])
}
export function readAuthorityProjectileReferenceMember(
  owner: AuthorityProjectileBirths,
  entity: AuthorityEntity,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  restore?: AuthorityProjectileBirthRestore,
  registry?: ReadonlyMap<string, Entity>,
): ReturnType<AuthorityProjectileBirths['referenceMember']> {
  return apply(referenceMember, owner, [entity, manager, maps, restore, registry])
}
export function readAuthorityPendingProjectileAllocation(
  owner: AuthorityProjectileBirths,
  id: string,
  draft: ScriptTransactionDraft,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): ReturnType<AuthorityProjectileBirths['pendingReferenceAllocation']> {
  return apply(pendingReferenceAllocation, owner, [id, draft, manager, maps])
}
export function createAuthorityProjectileBirth(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['create']>
): string {
  return apply(create, owner, args)
}
export function stageAuthorityProjectileCombatWord(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['setCombatWord']>
): void {
  apply(setWord, owner, args)
}
export function stageAuthorityProjectileWeapon(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['setWeapon']>
): void {
  apply(setWeapon, owner, args)
}
export function prepareAuthorityProjectileCurrentArt(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['prepareCurrentArt']>
): ReturnType<AuthorityProjectileBirths['prepareCurrentArt']> {
  return apply(prepareCurrentArt, owner, args)
}
export function readAuthorityPendingProjectile(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['readPending']>
): ReturnType<AuthorityProjectileBirths['readPending']> {
  return apply(readPending, owner, args)
}

export function readAuthorityProjectileWorldPlan(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['worldPlan']>
): AuthorityProjectileWorldPlan | undefined {
  return apply(worldPlan, owner, args)
}

const committedArt = AuthorityProjectileBirths.prototype.committedArt
const checkpointBodies = AuthorityProjectileBirths.prototype.checkpointBodies
const restoreResources = AuthorityProjectileBirths.prototype.stageRestore,
  restoreBindings = AuthorityProjectileBirths.prototype.assertRestoreBindings
const restoredImage = AuthorityProjectileBirths.prototype.restoreImage
export function readAuthorityProjectileRestoreImage(
  owner: AuthorityProjectileBirths,
  token: AuthorityProjectileBirthRestore,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): OriginalProjectileBodiesCheckpoint {
  return apply(restoredImage, owner, [token, manager, registry])
}
export function stageAuthorityProjectileBirthRestore(
  owner: AuthorityProjectileBirths,
  input: unknown,
): PreparedProjectileBirthRestoreResources {
  return apply(restoreResources, owner, [input])
}
export function assertAuthorityProjectileRestoreBindings(
  owner: AuthorityProjectileBirths,
  token: AuthorityProjectileBirthRestore,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  apply(restoreBindings, owner, [token, manager, registry])
}
export function snapshotAuthorityProjectileBodies(
  owner: AuthorityProjectileBirths,
): OriginalProjectileBodiesCheckpoint {
  return apply(checkpointBodies, owner, [])
}
export function readAuthorityCommittedProjectileArt(
  owner: AuthorityProjectileBirths,
  entity: AuthorityEntity,
): OriginalProjectileArtFrame {
  return apply(committedArt, owner, [entity])
}
const motionPose = AuthorityProjectileBirths.prototype.motionPose,
  motionArt = AuthorityProjectileBirths.prototype.stageMotionArt,
  motionPlacement = AuthorityProjectileBirths.prototype.stageMotionPose,
  prepareMotion = AuthorityProjectileBirths.prototype.prepareMotion,
  committedCombat = AuthorityProjectileBirths.prototype.committedCombat
export function readAuthorityProjectileMotionPose(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['motionPose']>
): AuthorityProjectileMotionPose {
  return apply(motionPose, owner, args)
}
export function stageAuthorityProjectileMotionArt(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['stageMotionArt']>
): void {
  apply(motionArt, owner, args)
}
export function stageAuthorityProjectileMotionPose(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['stageMotionPose']>
): void {
  apply(motionPlacement, owner, args)
}
export function prepareAuthorityProjectileMotion(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['prepareMotion']>
): ReturnType<AuthorityProjectileBirths['prepareMotion']> {
  return apply(prepareMotion, owner, args)
}
export function readAuthorityCommittedProjectileCombat(
  owner: AuthorityProjectileBirths,
  entity: AuthorityEntity,
): ReturnType<AuthorityProjectileBirths['committedCombat']> {
  return apply(committedCombat, owner, [entity])
}
const motionCombat = AuthorityProjectileBirths.prototype.motionCombat,
  stageMotionCombat = AuthorityProjectileBirths.prototype.stageMotionCombat,
  stageMotionDestroyed = AuthorityProjectileBirths.prototype.stageMotionDestroyed,
  destructionProfile = AuthorityProjectileBirths.prototype.destructionProfile
export function readAuthorityProjectileMotionCombat(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['motionCombat']>
): ReturnType<AuthorityProjectileBirths['motionCombat']> {
  return apply(motionCombat, owner, args)
}
export function stageAuthorityProjectileMotionCombat(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['stageMotionCombat']>
): void {
  apply(stageMotionCombat, owner, args)
}
export function stageAuthorityProjectileDestroyed(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['stageMotionDestroyed']>
): void {
  apply(stageMotionDestroyed, owner, args)
}
export function assertAuthorityProjectileDestructionProfile(
  owner: AuthorityProjectileBirths,
  ...args: Parameters<AuthorityProjectileBirths['destructionProfile']>
): void {
  apply(destructionProfile, owner, args)
}
