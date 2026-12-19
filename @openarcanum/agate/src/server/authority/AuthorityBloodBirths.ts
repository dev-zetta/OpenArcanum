// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual, types } from 'node:util'
import Manager, {
  readManagerNativeRegistration,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type StagedEntityAllocation,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import Location from '../../shared/Location'
import Vec2 from '../../shared/misc/Vec2'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  readOriginalBloodBodiesCheckpoint,
  type OriginalBloodBodyCheckpoint,
  type OriginalBloodBodiesCheckpoint,
} from './OriginalBloodCheckpoint'
import type Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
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
  assertOriginalBloodBirthContent,
  assertOriginalBloodBirthTemplate,
  readOriginalBloodArtFrame,
  type OriginalBloodArtFrame,
  type OriginalBloodBirthContent,
} from './OriginalBloodBirthContent'
import { assertOriginalBloodBirthPrototype } from './OriginalInventoryRecipePrototypes'
import {
  assertOriginalItemBirthTerrain,
  assertOriginalItemBirthTerrains,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrains,
} from './OriginalItemBirthTerrain'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalBloodAnimation } from './AuthorityOriginalSpellWorld'
import type { ActorEntity, AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export interface AuthorityBloodBirthOptions {
  readonly manager: Manager
  readonly engine: ScriptEngine
  readonly transactions: AuthorityItemTransactions
  readonly ownership: InventoryOwnership
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly catalog: OriginalBloodBirthContent
  readonly terrains: OriginalItemBirthTerrains
}
export interface BloodBirthDeclaration {
  readonly id: string
  readonly sequence: number
  readonly contentIdentity: string
  readonly basicPrototypeId: 4028
  readonly prototypeId: 4048
  readonly mapId: string
  readonly location: readonly [number, number]
}
interface Witness {
  readonly declaration: BloodBirthDeclaration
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
}
export interface AuthorityBloodWorldPlan extends AuthorityItemSpatialPlan {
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
export interface AuthorityBloodBirthRestore {
  readonly [restoreBrand]: true
}
export interface PreparedBloodBirthRestore {
  readonly lineage: AuthorityBloodBirthRestore
  readonly image: OriginalBloodBodiesCheckpoint
  readonly physical: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  readonly metadata: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  discard(): void
}
export interface PreparedBloodBirthRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(registration: StagedEntityRegistration): PreparedBloodBirthRestore
  discard(): void
}
interface RestoreScope {
  readonly owner: WeakRef<AuthorityBloodBirths>
  readonly image: OriginalBloodBodiesCheckpoint
  readonly before: Map<string, Witness>
  readonly beforeRetained: Map<string, Witness>
  readonly beforeAllocator: number
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly records: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  readonly beforeBodies: Map<Witness, RawEntityDocument>
  readonly afterBodies: Map<Witness, RawEntityDocument>
  readonly token: AuthorityBloodBirthRestore
  registration: StagedEntityRegistration | null
  phase: 'collecting' | 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  physicalPhase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  prepare?: (registration: StagedEntityRegistration) => PreparedBloodBirthRestore
  participants?: Readonly<{
    physical: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
    metadata: import('../../shared/scripting/ScriptApi').PreparedScriptParticipant
  }>
}
const restores = new WeakMap<
  AuthorityBloodBirthRestore,
  { scope: WeakRef<RestoreScope>; terminal: 'published' | 'discarded' | null }
>()
const restoredBaseFlags = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff))

const assertDraft = ScriptEngine.prototype.assertDraft,
  stageEntity = Manager.prototype.stageEntity,
  setEach = Set.prototype.forEach,
  assertRegistration = Manager.prototype.assertStagedRegistration,
  own = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  apply = Reflect.apply,
  arrayIncludes = Array.prototype.includes
function fail(s: string): never {
  throw Object.assign(new Error('Authority blood birth: ' + s), { code: 'UNSUPPORTED_ORIGINAL_BLOOD_BIRTH' })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
function target(value: object): object {
  if (!types.isProxy(value)) return value
  const t = readPrototypeNativeComponentGetTarget(value)
  check(t, 'unknown blood Proxy refused')
  return t
}
function direct(value: object, key: PropertyKey): unknown {
  let v: object | null = target(value)
  for (let n = 0; v && n < 16; n++, v = prototype(v)) {
    check(!types.isProxy(v), 'unknown blood prototype Proxy refused')
    const d = own(v, key)
    if (d) {
      check(Object.hasOwn(d, 'value'), 'blood DATA accessor refused')
      return d.value
    }
  }
  return undefined
}
/** Reproduce only the defining Prototype module's verified DATA fallback;
 * never execute an unknown get trap or use a shape to approve a proxy. */
function data(value: object, key: PropertyKey, depth = 0): unknown {
  check(depth < 16, 'blood fallback exceeds bounds')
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

interface BloodAnimationWork {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly witness: Witness
  readonly before: RawEntityDocument
  readonly after: RawEntityDocument
  readonly initial: OriginalBloodArtFrame
  frame: OriginalBloodArtFrame
  readonly steps: {
    readonly kind: 'aid' | 'destroy'
    readonly before: OriginalBloodArtFrame
    readonly after: OriginalBloodArtFrame
  }[]
  sealed: boolean
}

/** Owns actual pooled Scenery births. This is a separate allocator/catalog
 * from projectiles and grants no inventory, animation or Source publication. */
export default class AuthorityBloodBirths {
  readonly #manager: WeakRef<Manager>
  readonly #engine: WeakRef<ScriptEngine>
  readonly #transactions: WeakRef<AuthorityItemTransactions>
  readonly #ownership: WeakRef<InventoryOwnership>
  readonly #map: WeakRef<AuthorityMap>
  readonly #player: WeakRef<ActorEntity>
  readonly #maps: WeakRef<ReadonlyMap<string, AuthorityMap>>
  readonly #catalog: OriginalBloodBirthContent
  readonly #terrains: OriginalItemBirthTerrains
  readonly #contentIdentity: string
  readonly #canonical: WeakRef<object>
  readonly #animations = new WeakMap<AuthorityOriginalBloodAnimation, BloodAnimationWork>()
  readonly #scopes = new WeakMap<ScriptTransactionDraft, Scope>()
  readonly #pending = new Set<Scope>()
  readonly #proofs = new WeakMap<object, Witness>()
  #records = new Map<string, Witness>()
  #retained = new Map<string, Witness>()
  #allocator = 1
  #identityFloor = 1
  #closed = false
  #restore: RestoreScope | null = null
  constructor(o: AuthorityBloodBirthOptions) {
    assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
    assertAuthorityAllocationTransactions(o.transactions, o.engine, o.manager)
    assertOriginalBloodBirthContent(o.catalog)
    assertOriginalItemBirthTerrains(o.terrains)
    check(
      o.transactions.ownership === o.ownership &&
        o.map.entityManager === (o.manager as unknown) &&
        o.maps.get(o.map.id!) === o.map,
      'actual blood world bindings required',
    )
    assertOriginalBloodBirthPrototype(o.manager, o.catalog.template)
    this.#canonical = new WeakRef(o.manager.prototypes.get('4048')!)
    this.#manager = new WeakRef(o.manager)
    this.#engine = new WeakRef(o.engine)
    this.#transactions = new WeakRef(o.transactions)
    this.#ownership = new WeakRef(o.ownership)
    this.#map = new WeakRef(o.map)
    this.#player = new WeakRef(o.player)
    this.#maps = new WeakRef(o.maps)
    this.#catalog = o.catalog
    this.#terrains = o.terrains
    this.#contentIdentity = o.catalog.identity
  }
  #bindings(draft?: ScriptTransactionDraft) {
    check(!this.#closed, 'blood owner disposed')
    const manager = this.#manager.deref(),
      engine = this.#engine.deref(),
      transactions = this.#transactions.deref(),
      ownership = this.#ownership.deref(),
      map = this.#map.deref(),
      player = this.#player.deref(),
      maps = this.#maps.deref()
    check(manager && engine && transactions && ownership && map && player && maps, 'blood world expired')
    if (draft !== undefined) apply(assertDraft, engine, [draft])
    assertInventoryOwnershipBindings(ownership, map, player)
    assertAuthorityAllocationTransactions(transactions, engine, manager)
    check(map.entityManager === (manager as unknown) && maps.get(map.id!) === map, 'blood world changed')
    check(manager.prototypes.get('4048') === this.#canonical.deref(), 'canonical blood prototype replaced')
    assertOriginalBloodBirthPrototype(manager, this.#catalog.template)
    return { manager, engine, transactions, ownership, map, player, maps }
  }
  assertBindings(manager: Manager, engine: ScriptEngine, ownership: InventoryOwnership): void {
    const o = this.#bindings()
    check(o.manager === manager && o.engine === engine && o.ownership === ownership, 'foreign blood owner tuple')
  }
  /** Reference lineage stays with this exact world and allocation owner. The
   * defining exports below bypass public lifecycle method replacements. */
  assertReferenceBindings(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
    const o = this.#bindings()
    check(o.manager === manager && o.maps === maps, 'foreign blood reference world')
  }
  #assert(w: Witness): void {
    const o = this.#bindings(),
      e = w.entity
    assertManagerSpatialAllocation(o.manager, w.stamp, e)
    assertOriginalBloodBirthTemplate(this.#catalog.template, this.#catalog)
    check(
      this.#proofs.get(e) === w &&
        e.manager === o.manager &&
        e.id === w.declaration.id &&
        e.sourcePath === w.declaration.id &&
        e.map === w.map &&
        o.maps.get(w.declaration.mapId) === w.map &&
        e.prototype === w.prototype,
      'blood allocation identity changed',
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
      'blood component links changed',
    )
    check(
      w.objects.every(
        (c, i) => data(c, '_prototype') === w.sourcePrototypes[i] && data(c, '_parent') === w.sourceParents[i],
      ),
      'blood source prototype/parent identity changed',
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
        fail('blood fields differ from source and this draft: ' + k + '.' + fields.join(','))
      }
    }
  }
  #scope(draft: ScriptTransactionDraft): Scope {
    const o = this.#bindings(draft)
    check(!this.#restore, 'blood restore reserves births')
    const old = this.#scopes.get(draft)
    if (old) {
      check(old.phase === 'collecting', 'blood draft sealed')
      return old
    }
    check(this.#pending.size === 0, 'another blood draft is pending')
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
        check(s, 'blood owner expired')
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
          check(scope.phase === 'collecting', 'blood candidate already sealed')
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
                'blood metadata superseded',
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
          check(scope.phase === 'applied', 'blood metadata must apply before publication')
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
    check(scope.phase !== 'discarded', 'blood draft discarded')
    for (const w of scope.records.values()) {
      this.#assert(w)
      if (scope.registration) {
        check(
          scope.registration.entityRegistry.get(w.declaration.id) === w.entity,
          'blood absent from actual candidate registry',
        )
        if (scope.allocations.includes(w.allocation)) {
          if (scope.phase === 'collecting' || scope.phase === 'sealed')
            o.manager.assertStagedEntityRegistration(w.entity, scope.registration)
          else check(o.manager.captureEntityAllocation(w.entity).isCurrent(), 'blood registered lifetime changed')
        }
      }
    }
  }
  #discard(scope: Scope): void {
    if (scope.phase === 'discarded' || scope.phase === 'published') return
    check(scope.phase !== 'applied', 'undo blood metadata before discard')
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
    basicPrototype: 4028,
    mapId: string,
    location: readonly [number, number],
    draft: ScriptTransactionDraft,
  ): string {
    this.#bindings(draft)
    return draft.guard(() => {
      check(
        basicPrototype === 4028 &&
          Array.isArray(location) &&
          location.length === 2 &&
          location.every(v => Number.isInteger(v) && v >= 0),
        'actual blood prototype and location required',
      )
      const o = this.#bindings(draft),
        map = o.maps.get(mapId)
      check(
        map &&
          map.id === mapId &&
          map.entityManager === (o.manager as unknown) &&
          map.getTile(location[0], location[1]),
        'blood map/tile unavailable',
      )
      const terrain = this.#terrains.terrainAt(mapId, [location[0], location[1]])
      assertOriginalItemBirthTerrain(terrain)
      check(terrain.mapId === mapId && isDeepStrictEqual(terrain.location, location), 'blood terrain differs')
      const scope = this.#scope(draft)
      check(scope.allocator <= 4096, 'blood birth identity limit exceeded')
      const sequence = scope.allocator++,
        id = 'authority:blood:' + sequence,
        raw = structuredClone(this.#catalog.template.sourceRaw)
      check(!scope.retained.has(id), 'retained blood identities cannot be reused')
      raw.Base = {
        ...raw.Base!,
        prototype: 4048,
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
            basicPrototypeId: 4028 as const,
            prototypeId: 4048 as const,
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
      'actual new blood from this collecting draft required',
    )
    this.#assert(w)
    return w
  }
  /**43EAF0's pending-allocation offset stage. The actual Source spatial/light
   * owner must consume this ordered tape before it can publish a retail birth. */
  setOffset(id: string, offset: readonly [number, number], draft: ScriptTransactionDraft): void {
    this.#bindings(draft)
    draft.guard(() => {
      const w = this.#selected(id, draft),
        scope = this.#scopes.get(draft)!
      check(
        Array.isArray(offset) &&
          offset.length === 2 &&
          offset.every(v => Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff),
        'signed32 blood offset required',
      )
      const state = () =>
          captureAuthorityItemSpatialState(w.entity as unknown as AuthorityEntity, {
            map: w.map,
            location: w.declaration.location,
            offset: [w.entity.base.offset.x, w.entity.base.offset.y],
            parent: null,
            inventory: false,
            destroyed: false,
            off: false,
            baseFlags: w.expected.Base!.flags as string[],
          }),
        from = state()
      w.expected.Base!.offset = [offset[0], offset[1]]
      w.entity.base.offset.x = offset[0]
      w.entity.base.offset.y = offset[1]
      this.#assert(w)
      const to = state()
      scope.operations.push(
        copyAuthorityItemSpatialOperation({ kind: 'offset', actor: w.entity as unknown as AuthorityEntity, from, to }),
      )
      // The offset operation carries444270(mode0)'s render mask followed by
      // DD0A0. It must not replace those calls with a fresh light synchronization.
    })
  }
  readPending(id: string, draft: ScriptTransactionDraft) {
    const w = this.#selected(id, draft)
    return Object.freeze({
      declaration: w.declaration,
      currentAid: data(data(data(w.entity.visual!, 'classes') as object, 'current') as object, 'rawId') as number,
      offset: Object.freeze([w.entity.base.offset.x, w.entity.base.offset.y]),
      baseFlags: Object.freeze([...w.entity.base.flags]),
      registered: false as const,
      privateManagerLifetimeVerified: true as const,
    })
  }
  sourceMember(entity: AuthorityEntity) {
    return this.#member(entity)
  }
  referenceMember(
    entity: AuthorityEntity,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    restore?: AuthorityBloodBirthRestore,
    registry?: ReadonlyMap<string, Entity>,
  ) {
    check(this.#manager.deref() === manager && this.#maps.deref() === maps, 'foreign blood reference world')
    if (registry)
      check(
        restore && this.#restoreScope(restore).registration?.entityRegistry === registry,
        'foreign blood restore registry',
      )
    return this.#member(entity, restore)
  }
  /** Collecting allocation proof only; this does not publish a Reference or
   * authorize Source goal execution. The defining route authenticates the
   * exact draft/world before the Reference service enters any suppliers. */
  pendingReferenceAllocation(
    id: string,
    draft: ScriptTransactionDraft,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
  ) {
    const o = this.#bindings(draft)
    check(o.manager === manager && o.maps === maps, 'foreign pending blood reference world')
    const w = this.#selected(id, draft),
      member = this.#member(w.entity as unknown as AuthorityEntity)
    check(member, 'actual pending blood lineage required')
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
  static #memberReader(
    owner: WeakRef<AuthorityBloodBirths>,
    target: WeakRef<Entity>,
    witness: WeakRef<Witness>,
    active: boolean,
    restore?: AuthorityBloodBirthRestore,
  ): () => void {
    return () => {
      const s = owner.deref(),
        e = target.deref(),
        w = witness.deref()
      check(s && e && w && s.#proofs.get(e) === w, 'expired blood lineage')
      const current = s.#member(e as unknown as AuthorityEntity, restore)
      check(current && current.active === active, 'blood activation lineage changed')
    }
  }
  #member(entity: AuthorityEntity, restore?: AuthorityBloodBirthRestore) {
    check(!this.#closed, 'blood owner disposed')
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
      assertCurrent: AuthorityBloodBirths.#memberReader(
        new WeakRef(this),
        new WeakRef(w.entity),
        new WeakRef(w),
        active,
        restore,
      ),
    })
  }
  /** DATA only. A genuine Source constructor still needs Reference, Ground,
   * light and registered-word preparation against this exact final candidate. */
  worldPlan(draft: ScriptTransactionDraft): AuthorityBloodWorldPlan | undefined {
    this.#bindings()
    const scope = this.#scopes.get(draft)
    if (!scope) return undefined
    check(
      scope.draft.deref() === draft && scope.phase === 'sealed' && scope.registration,
      'exact sealed blood draft required',
    )
    this.#checkScope(scope)
    check(
      scope.registration.entities.length === scope.allocations.length &&
        scope.allocations.every(a => scope.registration!.entities.includes(a.entity)),
      'blood construction cannot adopt another allocating contributor',
    )
    return Object.freeze({
      nonce: scope.nonce,
      operations: Object.freeze([...scope.operations]),
      unavailable: Object.freeze([]),
      lightFlagsAt: Object.freeze([...scope.lightFlagsAt]),
    })
  }
  /** Committed owner projection only. Collecting allocations are never
   * disclosed; applied but unpublished state cannot form a public snapshot. */
  publicObjects() {
    this.#bindings()
    check(!this.#restore, 'blood snapshot during restore')
    check(![...this.#pending].some(scope => scope.phase === 'applied'), 'blood snapshot during unfinished commit')
    // A rewind changes the selected history, not an audience's lifetime identity
    // ledger. Only genuine retained births may supply inactive future rows.
    return Object.freeze(
      [...this.#retained.values()].map(w => {
        this.#assert(w)
        const e = w.entity,
          flags = [...e.base.flags],
          active = this.#records.get(w.declaration.id) === w
        return Object.freeze({
          currentAid: readOriginalBloodArtFrame(
            this.#catalog,
            (w.expected.Visual as { classes: { current: { rawId: number } } }).classes.current.rawId,
          ).aid,
          id: w.declaration.id,
          prototypeId: 4048 as const,
          active,
          destroyed: active && flags.includes('Destroyed'),
          visible: active && !flags.some(flag => ['Destroyed', 'Off', 'DontDraw', 'Inventory'].includes(flag)),
          mapId: w.declaration.mapId,
          location: Object.freeze([e.base.location.x, e.base.location.y]) as readonly [number, number],
          offset: Object.freeze([e.base.offset.x, e.base.offset.y]) as readonly [number, number],
          wading: flags.includes('Wading'),
        })
      }),
    )
  }
  /** Genuine committed body observation, separate from immutable PRO identity. */
  committedArt(entity: AuthorityEntity): OriginalBloodArtFrame {
    const o = this.#bindings(),
      w = this.#proofs.get(entity)
    check(
      w && this.#records.get(w.declaration.id) === w && o.manager.entities.get(w.declaration.id) === w.entity,
      'actual committed blood allocation required',
    )
    this.#assert(w)
    const v = w.expected.Visual as { classes: { current: { rawId: number } } }
    return readOriginalBloodArtFrame(this.#catalog, v.classes.current.rawId)
  }
  peekCommittedAid(entity: AuthorityEntity): number | null {
    const w = this.#proofs.get(entity)
    if (!w || this.#records.get(w.declaration.id) !== w) return null
    const o = this.#bindings()
    check(o.manager.entities.get(w.declaration.id) === w.entity, 'committed blood registry changed')
    this.#assert(w)
    return readOriginalBloodArtFrame(
      this.#catalog,
      (w.expected.Visual as { classes: { current: { rawId: number } } }).classes.current.rawId,
    ).aid
  }
  #animation(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
    active: boolean,
  ): BloodAnimationWork {
    const o = this.#bindings(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      claim = api.readAuthorityOriginalBloodAnimationWorld(world, grant, this, draft)
    check(
      claim.manager === o.manager &&
        claim.engine === o.engine &&
        claim.phase === 'preparing' &&
        (!active || claim.active),
      'actual blood animation callback required',
    )
    const w = this.#proofs.get(claim.actor)
    check(
      w && this.#records.get(w.declaration.id) === w && o.manager.entities.get(w.declaration.id) === w.entity,
      'actual registered blood body required',
    )
    this.#assert(w)
    const old = this.#animations.get(grant)
    if (old) {
      check(
        old.world.deref() === world &&
          old.draft.deref() === draft &&
          old.witness === w &&
          old.before === w.expected &&
          !old.sealed,
        'blood animation prefix changed',
      )
      return old
    }
    check(active, 'actual active blood callback must begin body work')
    const initial = readOriginalBloodArtFrame(
        this.#catalog,
        (w.expected.Visual as { classes: { current: { rawId: number } } }).classes.current.rawId,
      ),
      made: BloodAnimationWork = {
        world: new WeakRef(world),
        draft: new WeakRef(draft),
        witness: w,
        before: w.expected,
        after: structuredClone(w.expected),
        initial,
        frame: initial,
        steps: [],
        sealed: false,
      }
    this.#animations.set(grant, made)
    return made
  }
  animationArt(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
  ): OriginalBloodArtFrame {
    return this.#animation(world, grant, draft, true).frame
  }
  stageAnimationArt(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
    aid: number,
  ): void {
    const w = this.#animation(world, grant, draft, true),
      frame = readOriginalBloodArtFrame(this.#catalog, aid)
    check(
      (w.before.Base!.flags as string[]).every(flag => flag !== 'Destroyed'),
      'blood setter cannot write Destroyed object',
    )
    check(
      (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalBloodAnimationWorld(world, grant, this, draft).role === 'frame',
      'blood ART requires an actual frame callback',
    )
    check(
      frame.sourceSha256 === w.initial.sourceSha256 && ((frame.aid ^ w.initial.aid) & 0xfff83fff) === 0,
      'blood animation may change only its admitted frame',
    )
    ;(w.after.Visual as { classes: { current: unknown } }).classes.current = { ...frame.visual }
    w.steps.push(Object.freeze({ kind: 'aid', before: w.frame, after: frame }))
    w.frame = frame
  }
  animationFlags(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
  ): readonly string[] {
    return Object.freeze([...(this.#animation(world, grant, draft, true).after.Base!.flags as string[])])
  }
  destructionProfile(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
  ): void {
    const s = this.#animation(world, grant, draft, true),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    check(
      api.readAuthorityOriginalBloodAnimationWorld(world, grant, this, draft).role === 'destroy',
      'actual blood destruction callback required',
    )
    check(
      Object.keys(this.#catalog.template.slots).length === 0,
      'blood template scripts require their destruction owner',
    )
    const spell = s.after.Spell as Record<string, unknown> | undefined
    check(
      !spell || Object.entries(spell).every(([k, v]) => k === 'flags' && Array.isArray(v) && v.length === 0),
      'populated blood spell cleanup requires its actual owner',
    )
  }
  stageDestroyed(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
  ): void {
    const s = this.#animation(world, grant, draft, true),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    check(
      api.readAuthorityOriginalBloodAnimationWorld(world, grant, this, draft).role === 'destroy',
      'actual blood destruction callback required',
    )
    const flags = s.after.Base!.flags as string[]
    check(!flags.includes('Destroyed'), 'blood already destroyed')
    s.after.Base = { ...s.after.Base!, flags: [...flags, 'Destroyed'] }
    s.steps.push(Object.freeze({ kind: 'destroy', before: s.frame, after: s.frame }))
  }
  prepareAnimation(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalBloodAnimation,
    draft: ScriptTransactionDraft,
  ) {
    const s = this.#animation(world, grant, draft, false)
    check(s.steps.length > 0, 'nonempty blood frame tape required')
    s.sealed = true
    const w = s.witness,
      before = s.before,
      after = s.after,
      classes = target(data(w.entity.visual!, 'classes') as object),
      base = target(w.entity.base),
      flags = new Flags()
    flags.add(after.Base!.flags as string[])
    const values = [
        ...(s.steps.some(step => step.kind === 'aid')
          ? [{ object: classes, key: 'current', value: { ...s.frame.visual } }]
          : []),
        ...(s.steps.some(step => step.kind === 'destroy') ? [{ object: base, key: 'flags', value: flags }] : []),
      ],
      writes = values.map(v => {
        const descriptor = own(v.object, v.key)
        check(
          (!descriptor && Object.isExtensible(v.object)) ||
            (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable),
          'owned blood DATA required',
        )
        return { ...v, descriptor }
      })
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const authority = () => {
        const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
          c = api.readAuthorityOriginalBloodAnimationWorld(world, grant, this, draft)
        check(
          c.actor === (w.entity as unknown) && s.world.deref() === world && s.draft.deref() === draft,
          'blood animation authority expired',
        )
        return c
      },
      validate = (installed: boolean) => {
        this.#bindings()
        check(
          this.#records.get(w.declaration.id) === w && w.expected === (installed ? after : before),
          'blood animation body identity changed',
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
            'blood animation descriptor changed',
          )
        }
      },
      restore = () => {
        for (const v of [...writes].reverse()) {
          if (v.descriptor) Object.defineProperty(v.object, v.key, v.descriptor)
          else Reflect.deleteProperty(v.object, v.key)
        }
        w.expected = before
      }
    validate(false)
    const physical = Object.freeze({
      preflightApply: () => {
        check(phase === 'prepared' && authority().phase === 'sealed', 'sealed blood animation required')
        validate(false)
      },
      apply: () => {
        check(phase === 'prepared' && authority().phase === 'applied', 'installed common blood frame required')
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
        check(phase === 'prepared' || phase === 'applied', 'reversible blood frame required')
        authority()
        validate(phase === 'applied')
      },
      rollback: () => {
        check(phase === 'prepared' || phase === 'applied', 'blood frame undo replay')
        authority()
        validate(phase === 'applied')
        if (phase === 'applied') {
          restore()
          validate(false)
        }
        phase = 'undone'
      },
      publish: () => {
        check(phase === 'applied' && authority().phase === 'applied', 'applied blood frame required')
        validate(true)
        phase = 'published'
      },
      discard: () => {
        if (phase === 'discarded') return
        check(phase !== 'applied', 'undo blood frame before discard')
        phase = 'discarded'
        this.#animations.delete(grant)
      },
    })
    return Object.freeze({
      physical,
      actor: w.entity as unknown as AuthorityEntity,
      steps: Object.freeze([...s.steps]),
    })
  }
  #restoreScope(token: AuthorityBloodBirthRestore): RestoreScope {
    const s =
      token && typeof token === 'object' && !types.isProxy(token) ? restores.get(token)?.scope.deref() : undefined
    check(
      s &&
        s.owner.deref() === this &&
        s.token === token &&
        s.phase !== 'discarded' &&
        (this.#restore === s || s.phase === 'published'),
      'foreign or expired blood restore lineage',
    )
    const o = this.#bindings(),
      installed = s.phase === 'applied' || s.phase === 'published'
    check(
      this.#records === (installed ? s.records : s.before) &&
        this.#retained === (installed ? s.retained : s.beforeRetained) &&
        this.#allocator === (installed ? s.image.nextSequence : s.beforeAllocator),
      'blood restore metadata changed',
    )
    if (s.registration) {
      const r = readManagerNativeRegistration(o.manager, s.registration, s.registration.entityRegistry)
      check(r.beforeRegistry === s.beforeRegistry, 'blood restore belongs to another registration generation')
      if (installed)
        check(o.manager.entities === s.registration.entityRegistry, 'blood restore registration is not installed')
    }
    return s
  }
  assertRestoreBindings(
    token: AuthorityBloodBirthRestore,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
  ): void {
    const s = this.#restoreScope(token)
    check(
      this.#manager.deref() === manager && s.registration?.entityRegistry === registry,
      'foreign blood restore registry',
    )
    for (const w of s.retained.values()) {
      this.#assert(w)
      check(registry.get(w.declaration.id) === w.entity, 'blood restore allocation omitted or replaced')
    }
  }
  restoreImage(
    token: AuthorityBloodBirthRestore,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
  ): OriginalBloodBodiesCheckpoint {
    apply(restoreBindings, this, [token, manager, registry])
    return this.#restoreScope(token).image
  }
  /** Only actual retained births absent from the selected history partition.
   * Names/sequence gaps and a caller-provided array cannot grant an omission. */
  omittedFutureTerrain(
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    token?: AuthorityBloodBirthRestore,
  ): readonly Readonly<{ id: string; entity: Entity; wading: boolean }>[] {
    const o = this.#bindings()
    check(o.manager === manager, 'blood terrain requires its genuine Manager')
    const scope = token ? this.#restoreScope(token) : null
    if (scope) apply(restoreBindings, this, [token, manager, registry])
    else
      check(
        !this.#restore && o.manager.entities === registry && ![...this.#pending].some(s => s.phase === 'applied'),
        'committed blood terrain partition required',
      )
    const records = scope?.records ?? this.#records,
      retained = scope?.retained ?? this.#retained,
      rows: Readonly<{ id: string; entity: Entity; wading: boolean }>[] = []
    for (const [id, w] of retained) {
      if (records.has(id)) continue
      this.#assert(w)
      check(w.declaration.id === id && registry.get(id) === w.entity, 'omitted blood terrain allocation differs')
      const terrain = this.#terrains.terrainAt(w.declaration.mapId, [...w.declaration.location])
      assertOriginalItemBirthTerrain(terrain)
      check(
        terrain.mapId === w.declaration.mapId &&
          terrain.location[0] === w.declaration.location[0] &&
          terrain.location[1] === w.declaration.location[1],
        'omitted blood birth terrain differs',
      )
      const flags = originalItemBirthBaseFlags(this.#catalog.template.sourceRaw.Base!.flags as string[], terrain)
      rows.push(Object.freeze({ id, entity: w.entity, wading: flags.includes('Wading') }))
    }
    return Object.freeze(rows)
  }
  #restoredRaw(body: OriginalBloodBodyCheckpoint): RawEntityDocument {
    const o = this.#bindings(),
      d = body.declaration,
      map = o.maps.get(d.mapId)
    check(
      d.contentIdentity === this.#contentIdentity &&
        map === o.map &&
        map.entityManager === (o.manager as unknown) &&
        map.getTile(...d.location),
      'saved blood content/map/tile differs',
    )
    const terrain = this.#terrains.terrainAt(d.mapId, [...d.location])
    assertOriginalItemBirthTerrain(terrain)
    check(
      terrain.mapId === d.mapId && isDeepStrictEqual(terrain.location, d.location),
      'saved blood birth terrain differs',
    )
    const expectedFlags = [
      ...originalItemBirthBaseFlags(this.#catalog.template.sourceRaw.Base!.flags as string[], terrain),
    ]
    if (body.baseFlags.includes('Destroyed')) expectedFlags.push('Destroyed')
    check(
      body.baseFlags.every(f => restoredBaseFlags.includes(f)) &&
        isDeepStrictEqual([...new Set(body.baseFlags)].sort(), [...new Set(expectedFlags)].sort()),
      'saved blood flags differ from its actual source/terrain and destruction state',
    )
    check(
      ((body.currentAid ^ (this.#catalog.template.fields.CURRENT_AID as number)) & 0xfff83fff) === 0,
      'saved blood AID may change only the native frame',
    )
    const raw = structuredClone(this.#catalog.template.sourceRaw)
    raw.Base = {
      ...raw.Base!,
      prototype: 4048,
      location: [...body.location],
      offset: [...body.offset],
      flags: [...body.baseFlags],
    }
    ;(raw.Visual as { classes: { current: unknown } }).classes.current = {
      ...readOriginalBloodArtFrame(this.#catalog, body.currentAid).visual,
    }
    return raw
  }
  #discardRestore(s: RestoreScope): void {
    if (s.phase === 'discarded' || s.phase === 'published') return
    check(s.phase !== 'applied' && s.physicalPhase !== 'applied', 'undo blood body and metadata before restore discard')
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
    owner: WeakRef<AuthorityBloodBirths>,
    token: AuthorityBloodBirthRestore,
    image: OriginalBloodBodiesCheckpoint,
  ): PreparedBloodBirthRestore {
    const call = (
        kind: 'physical' | 'metadata',
        operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
      ) => {
        if (operation === 'discard' && restores.get(token)?.terminal) return
        const target = owner.deref()
        check(target, 'blood restore owner expired')
        const s = target.#restoreScope(token),
          part = s.participants?.[kind]
        check(part, 'blood restore was not prepared')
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
        check(target, 'blood restore owner expired')
        target.#discardRestore(target.#restoreScope(token))
      },
    })
  }
  static #restoreResources(
    owner: WeakRef<AuthorityBloodBirths>,
    token: AuthorityBloodBirthRestore,
  ): PreparedBloodBirthRestoreResources {
    return Object.freeze({
      get allocations() {
        if (restores.get(token)?.terminal) return Object.freeze([])
        const target = owner.deref()
        check(target, 'blood restore owner expired')
        return Object.freeze([...target.#restoreScope(token).allocations])
      },
      prepare: (registration: StagedEntityRegistration) => {
        const target = owner.deref()
        check(target, 'blood restore owner expired')
        const s = target.#restoreScope(token)
        check(s.prepare, 'blood restore preparer expired')
        return s.prepare(registration)
      },
      discard: () => {
        if (restores.get(token)?.terminal) return
        const target = owner.deref()
        check(target, 'blood restore owner expired')
        target.#discardRestore(target.#restoreScope(token))
      },
    })
  }
  /** Prepare canonical allocations and reversible body/ledger writers. The
   * caller must join them with References, Ground, lights and native goals;
   * no public checkpoint path is enabled by this component alone. */
  stageRestore(input: unknown): PreparedBloodBirthRestoreResources {
    const o = this.#bindings()
    check(!this.#restore && this.#pending.size === 0, 'another blood birth/restore transaction is pending')
    const phase = own(o.engine, 'phase'),
      disposed = own(o.engine, 'disposed')
    check(
      phase &&
        Object.hasOwn(phase, 'value') &&
        phase.value === 'idle' &&
        disposed &&
        Object.hasOwn(disposed, 'value') &&
        disposed.value === false,
      'blood restoration requires the actual idle engine',
    )
    for (const w of this.#retained.values()) this.#assert(w)
    const image = readOriginalBloodBodiesCheckpoint(input)
    check(image.contentIdentity === this.#contentIdentity, 'blood restore content identity differs')
    const token = Object.freeze({}) as AuthorityBloodBirthRestore,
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
            'retained blood birth declaration changed',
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
            basicPrototypeId: 4028 as const,
            prototypeId: 4048 as const,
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
        check(!consumed && s.phase === 'collecting' && this.#restore === s, 'blood restore resources consumed')
        consumed = true
        try {
          apply(assertRegistration, o.manager, [registration])
          const registry = registration.entityRegistry,
            info = readManagerNativeRegistration(o.manager, registration, registry)
          check(
            info.phase === 'prepared' &&
              info.beforeRegistry === s.beforeRegistry &&
              o.manager.entities === s.beforeRegistry,
            'actual prepared blood restore registration required',
          )
          for (const a of s.allocations)
            check(
              registration.entities.includes(a.entity) && registry.get(a.entity.id) === a.entity,
              'saved blood lacks actual registration allocation',
            )
          s.registration = registration
          s.phase = 'prepared'
          this.#restoreScope(token)
          const writes: { object: object; key: string; value: unknown; descriptor: PropertyDescriptor | undefined }[] =
            []
          for (const w of s.retained.values()) {
            const raw = s.afterBodies.get(w)!,
              b = raw.Base!,
              v = raw.Visual as { classes: { current: Record<string, unknown> } },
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
            ]
            for (const v of values) {
              const descriptor = own(v.object, v.key)
              check(
                (!descriptor && Object.isExtensible(v.object)) ||
                  (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable),
                'owned configurable blood restore DATA required',
              )
              writes.push({ ...v, descriptor })
            }
          }
          const validate = (installed: boolean) => {
              this.#restoreScope(token)
              for (const w of s.retained.values()) {
                check(
                  w.expected === (installed ? s.afterBodies : s.beforeBodies).get(w),
                  'blood restore body prefix changed',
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
                  'blood restore DATA descriptor changed',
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
                check(s.phase === 'prepared', 'blood metadata apply replay')
                validate(false)
              },
              apply: () => {
                this.#restoreScope(token)
                check(
                  s.phase === 'prepared' &&
                    o.manager.entities === registry &&
                    readManagerNativeRegistration(o.manager, registration, registry).phase === 'applied',
                  'install actual registration before blood restore metadata',
                )
                validate(false)
                this.#records = s.records
                this.#retained = s.retained
                this.#allocator = image.nextSequence
                s.phase = 'applied'
              },
              preflightRollback: () => {
                this.#restoreScope(token)
                check(s.phase === 'prepared' || s.phase === 'applied', 'blood metadata is not reversible')
              },
              rollback: () => {
                this.#restoreScope(token)
                check(s.physicalPhase !== 'applied', 'undo blood physical fields before metadata')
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
                  'publish blood physical restore before metadata',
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
                check(s.phase === 'prepared' && s.physicalPhase === 'prepared', 'prepared blood body restore required')
                validate(false)
              },
              apply: () => {
                this.#restoreScope(token)
                check(s.phase === 'applied' && s.physicalPhase === 'prepared', 'install blood metadata before bodies')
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
                    throw new AggregateError([error, undo], 'Blood body restore write and rewind failed', {
                      cause: error,
                    })
                  }
                  throw error
                }
              },
              preflightRollback: () => {
                this.#restoreScope(token)
                check(s.physicalPhase === 'prepared' || s.physicalPhase === 'applied', 'blood body is not reversible')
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
                check(s.phase === 'applied' && s.physicalPhase === 'applied', 'applied blood restore bodies required')
                validate(true)
                s.physicalPhase = 'published'
                release()
              },
              discard: () => {
                check(s.physicalPhase !== 'applied', 'undo blood physical restore before discard')
              },
            })
          s.participants = Object.freeze({ metadata, physical })
          return AuthorityBloodBirths.#restoreHandle(new WeakRef(this), token, image)
        } catch (error) {
          this.#discardRestore(s)
          throw error
        }
      }
      return AuthorityBloodBirths.#restoreResources(new WeakRef(this), token)
    } catch (error) {
      this.#discardRestore(s)
      throw error
    }
  }
  /** Whitelisted committed body state, never arbitrary saved ECS components.
   * World capture supplies the stronger all-lanes quiescence fence. */
  checkpointBodies(): OriginalBloodBodiesCheckpoint {
    const o = this.#bindings(),
      records = this.#records,
      sequence = this.#allocator,
      floor = this.#identityFloor
    check(
      this.#pending.size === 0 && !this.#restore,
      'finish blood birth/restore transaction before checkpoint capture',
    )
    const bodies: OriginalBloodBodyCheckpoint[] = []
    for (const w of records.values()) {
      this.#assert(w)
      check(o.manager.entities.get(w.declaration.id) === w.entity, 'committed blood registration required')
      const b = w.expected.Base!,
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
      'blood body checkpoint changed during capture',
    )
    for (const w of records.values()) this.#assert(w)
    return Object.freeze({
      version: 1 as const,
      contentIdentity: this.#contentIdentity,
      nextSequence: sequence,
      identityFloor: floor,
      bodies: Object.freeze(bodies),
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
  assertCheckpointable(): void {
    this.#bindings()
    check(
      this.#retained.size === 0 && this.#pending.size === 0 && !this.#restore,
      'blood state requires its versioned Source lifecycle serialization',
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
const referenceBindings = AuthorityBloodBirths.prototype.assertReferenceBindings,
  referenceMember = AuthorityBloodBirths.prototype.referenceMember,
  pendingReferenceAllocation = AuthorityBloodBirths.prototype.pendingReferenceAllocation
export function assertAuthorityBloodReferenceBindings(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['assertReferenceBindings']>
): void {
  apply(referenceBindings, owner, args)
}
export function readAuthorityBloodReferenceMember(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['referenceMember']>
): ReturnType<AuthorityBloodBirths['referenceMember']> {
  return apply(referenceMember, owner, args)
}
export function readAuthorityPendingBloodAllocation(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['pendingReferenceAllocation']>
): ReturnType<AuthorityBloodBirths['pendingReferenceAllocation']> {
  return apply(pendingReferenceAllocation, owner, args)
}
const create = AuthorityBloodBirths.prototype.create,
  offset = AuthorityBloodBirths.prototype.setOffset,
  pending = AuthorityBloodBirths.prototype.readPending,
  plan = AuthorityBloodBirths.prototype.worldPlan,
  member = AuthorityBloodBirths.prototype.sourceMember
export function createAuthorityBloodBirth(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['create']>
): string {
  return apply(create, owner, args)
}
export function setAuthorityPendingBloodOffset(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['setOffset']>
): void {
  return apply(offset, owner, args)
}
export function readAuthorityPendingBloodBirth(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['readPending']>
): ReturnType<AuthorityBloodBirths['readPending']> {
  return apply(pending, owner, args)
}
export function readAuthorityBloodWorldPlan(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['worldPlan']>
): ReturnType<AuthorityBloodBirths['worldPlan']> {
  return apply(plan, owner, args)
}
export function readAuthorityBloodSourceMember(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['sourceMember']>
): ReturnType<AuthorityBloodBirths['sourceMember']> {
  return apply(member, owner, args)
}

const publicObjects = AuthorityBloodBirths.prototype.publicObjects
export function readAuthorityBloodPublicObjects(
  owner: AuthorityBloodBirths,
): ReturnType<AuthorityBloodBirths['publicObjects']> {
  return apply(publicObjects, owner, [])
}

const committedArt = AuthorityBloodBirths.prototype.committedArt,
  peekCommittedAid = AuthorityBloodBirths.prototype.peekCommittedAid,
  animationArt = AuthorityBloodBirths.prototype.animationArt,
  stageAnimationArt = AuthorityBloodBirths.prototype.stageAnimationArt,
  prepareAnimation = AuthorityBloodBirths.prototype.prepareAnimation
export function readAuthorityCommittedBloodArt(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['committedArt']>
): ReturnType<AuthorityBloodBirths['committedArt']> {
  return apply(committedArt, owner, args)
}
export function peekAuthorityCommittedBloodAid(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['peekCommittedAid']>
): number | null {
  return apply(peekCommittedAid, owner, args)
}
export function readAuthorityBloodAnimationArt(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['animationArt']>
): ReturnType<AuthorityBloodBirths['animationArt']> {
  return apply(animationArt, owner, args)
}
export function stageAuthorityBloodAnimationArt(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['stageAnimationArt']>
): void {
  apply(stageAnimationArt, owner, args)
}
export function prepareAuthorityBloodAnimation(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['prepareAnimation']>
): ReturnType<AuthorityBloodBirths['prepareAnimation']> {
  return apply(prepareAnimation, owner, args)
}

const bloodFlags = AuthorityBloodBirths.prototype.animationFlags,
  bloodDestroyed = AuthorityBloodBirths.prototype.stageDestroyed,
  bloodDestructionProfile = AuthorityBloodBirths.prototype.destructionProfile
export function readAuthorityBloodAnimationFlags(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['animationFlags']>
): ReturnType<AuthorityBloodBirths['animationFlags']> {
  return apply(bloodFlags, owner, args)
}
export function stageAuthorityBloodDestroyed(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['stageDestroyed']>
): void {
  apply(bloodDestroyed, owner, args)
}
export function assertAuthorityBloodDestructionProfile(
  owner: AuthorityBloodBirths,
  ...args: Parameters<AuthorityBloodBirths['destructionProfile']>
): void {
  apply(bloodDestructionProfile, owner, args)
}

const checkpointBodies = AuthorityBloodBirths.prototype.checkpointBodies,
  restoreResources = AuthorityBloodBirths.prototype.stageRestore,
  restoreBindings = AuthorityBloodBirths.prototype.assertRestoreBindings,
  restoredImage = AuthorityBloodBirths.prototype.restoreImage
export function snapshotAuthorityBloodBodies(owner: AuthorityBloodBirths): OriginalBloodBodiesCheckpoint {
  return apply(checkpointBodies, owner, [])
}
export function stageAuthorityBloodBirthRestore(
  owner: AuthorityBloodBirths,
  input: unknown,
): PreparedBloodBirthRestoreResources {
  return apply(restoreResources, owner, [input])
}
export function assertAuthorityBloodRestoreBindings(
  owner: AuthorityBloodBirths,
  token: AuthorityBloodBirthRestore,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  apply(restoreBindings, owner, [token, manager, registry])
}
export function readAuthorityBloodRestoreImage(
  owner: AuthorityBloodBirths,
  token: AuthorityBloodBirthRestore,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): OriginalBloodBodiesCheckpoint {
  return apply(restoredImage, owner, [token, manager, registry])
}
const futureBloodTerrain = AuthorityBloodBirths.prototype.omittedFutureTerrain
export function readAuthorityBloodOmittedFutureTerrain(
  owner: AuthorityBloodBirths,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  token?: AuthorityBloodBirthRestore,
): ReturnType<AuthorityBloodBirths['omittedFutureTerrain']> {
  return apply(futureBloodTerrain, owner, [manager, registry, token])
}
