// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
const routeOwnedRegistry = readOwnedRegistryGenerationMetadata,
  routeOwnedGet = registryMapGet,
  routeOwnedValues = registryMapValues
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Flags from '../../shared/Flags'
import { queryOriginalActorScenery } from './OriginalActorScenery'
import { lookupOriginalActorSound } from './OriginalActorSound'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import type Manager from '../../shared/entity/Manager'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import ScriptEngine, { type ScriptStationaryObjectState } from '../../shared/scripting/ScriptEngine'
import type { ActorEntity, AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityScripts, {
  readAuthorityScriptsBindingMap,
  assertAuthorityStationaryObjectStates,
  assertAuthorityNpcTrapUseAbsent,
  requireAuthorityNpcTrapUseAbsent,
  invokeAuthorityNpcTrapUse,
} from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, { type SourceGroundRow } from './AuthoritySourceGroundOrder'
import AuthorityStaticReferenceQueries, {
  type AuthorityStaticReferenceRouteQuery as AuthorityStaticReferenceQuery,
  queryAuthorityStaticReferenceRouteLocation,
  handlesAuthorityStaticReferenceRouteQuery,
  cleanupAuthorityStaticReferenceRouteQuery,
} from './AuthorityStaticReferenceQueries'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import type InventoryOwnership from './InventoryOwnership'
import type { PreparedAuthorityOriginalSourceBinding } from './AuthorityOriginalSourceRestore'
import OriginalConversationState from './OriginalConversationState'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import AuthorityOriginalSpellWorld, {
  readAuthorityOriginalSourceRegistrationRouteEditor,
  reviewAuthorityOriginalSourceRegistrationSupplier,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationOperation,
  readAuthorityOriginalNpcRouteEditor,
  assertAuthorityOriginalNpcRouteSceneryGoalPolicy,
  matchesAuthorityOriginalNpcRunCapturedRouteRevision,
} from './AuthorityOriginalSpellWorld'
import type AuthorityEditorSpellAdmissionWorld from './AuthorityEditorSpellAdmissionWorld'
import {
  assertAuthorityOriginalNpcRouteEditorBindings as editorBindings,
  readAuthorityOriginalNpcRouteEditorSpellFlags as spellFlags,
  readAuthorityOriginalNpcRouteEditorPortalState as portalState,
  readAuthorityOriginalNpcRouteEditorScenerySourceFlags as sceneryFlags,
  readAuthorityOriginalNpcRouteEditorSceneryBootstrapFacts as sceneryBootstrap,
  assertAuthorityOriginalNpcRouteEditorTrapUseAbsent as trapSourceAbsent,
} from './AuthorityEditorSpellAdmissionWorld'
import type AuthorityOriginalNpcMotionInputs from './AuthorityOriginalNpcMotionInputs'
import type AuthorityOriginalNpcMotion from './AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcPlannerInputs, {
  assertAuthorityOriginalNpcRoutePlannerBindings,
  readAuthorityOriginalNpcPlannerInputs,
} from './AuthorityOriginalNpcPlannerInputs'
import type DoorInteractions from './DoorInteractions'
import OriginalPortalActions, { assertOriginalPortalRouteBindings } from './OriginalPortalActions'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'
import {
  assertOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainBlocked,
  readOriginalRouteTerrainSlippery,
  readOriginalRouteTerrainSoundType,
  type OriginalRouteTerrainCatalog,
} from './OriginalItemBirthTerrain'
import {
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
  type OriginalSpellGeometryContext,
} from './OriginalSpellGeometry'
import {
  originalActorCollisionFlags,
  originalActorCollisionTraversal,
  originalActorCollisionBlocked,
  firstOriginalActorRestriction,
  originalActorObjectRestricts,
  firstOriginalActorSpecialRestriction,
  type OriginalActorCollisionHost,
  type OriginalActorCollisionLocation,
  type OriginalActorCollisionResult,
} from './OriginalActorCollision'
import type { AuthorityServer } from './AuthorityServer'
import {
  captureAuthorityOriginalNpcPlanningImage,
  type AuthorityOriginalNpcPlanningReservation,
} from './AuthorityOriginalNpcPlanningImage'
import type { OriginalGreedyPathRequest } from './OriginalGreedyPath'
import { findOriginalRunPathPrefix, type OriginalRunPlannerResult } from './OriginalRunPlanner'
import type {
  OriginalNpcPlanningBudget,
  OriginalNpcPlanningPolicy,
  OriginalNpcPlanningSearchResult,
} from './OriginalNpcPlanningSearch'
import {
  assertAuthoritySourceGroundPreparedRouteRead,
  readAuthoritySourceGroundPreparedRouteRollbackRevision,
  type PreparedSourceGroundOrder,
} from './AuthoritySourceGroundOrder'
import {
  readAuthorityOriginalNpcPickupRouteOperand,
  readAuthorityOriginalNpcPickupRouteCollisionFlags,
  reviewAuthorityOriginalNpcPickupRouteSupplier,
  type AuthorityOriginalNpcPickupRouteRead,
} from './AuthorityOriginalNpcRunQueue'

export interface AuthorityOriginalNpcRouteWorldOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly actor: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly ground: AuthoritySourceGroundOrder
  readonly sources: OriginalGroundSources
  readonly world: AuthorityOriginalSpellWorld
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly planner: AuthorityOriginalNpcPlannerInputs
  readonly motion: AuthorityOriginalNpcMotion
  readonly terrain: OriginalRouteTerrainCatalog
  readonly portals: OriginalPortalActions
  readonly doors: DoorInteractions
  readonly ownership: InventoryOwnership
  readonly social: OriginalConversationState
  readonly catalog: OriginalSocialCatalog
}
export interface AuthorityOriginalNpcRouteCollision {
  readonly location: OriginalActorCollisionLocation
  readonly rotation: number
  readonly flags: number
}
export interface PreparedAuthorityOriginalNpcRouteRead extends PreparedScriptParticipant {
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface PreparedAuthorityOriginalNpcRouteRegistration extends PreparedAuthorityOriginalSourceBinding {
  finishPublication(): void
}
interface RouteRegistration {
  readonly token: object
  readonly options: AuthorityOriginalNpcRouteWorldOptions
  readonly queries: AuthorityStaticReferenceQueries
  readonly geometry: OriginalSpellGeometryContext
  readonly editor: AuthorityEditorSpellAdmissionWorld
  phase: 'prepared' | 'applied' | 'undone' | 'published'
}
interface ReadSet {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  readonly registry: Manager['entities']
  readonly revision: object
  orderRevision: number
  readonly resourceEpoch: string
  readonly rows: Map<string, string>
  readonly buckets: Map<
    string,
    { readonly location: OriginalObjectHandle; readonly mask: Mask; readonly signature: string }
  >
  readonly checks: Map<string, (rewound: boolean) => void>
  readonly planning: AuthorityOriginalNpcPlanningReservation[]
  groundJournal?: PreparedSourceGroundOrder
  sealed: boolean
  phase: 'prepared' | 'applied' | 'undone'
}
type Mask = 1 | 2 | 3 | 0x3801f | 8 | 0x20000 | 0x18000 | 0x1800c
const ownKeys = [
  'manager',
  'maps',
  'map',
  'player',
  'actor',
  'scripts',
  'resources',
  'references',
  'ground',
  'sources',
  'world',
  'inputs',
  'planner',
  'motion',
  'terrain',
  'portals',
  'doors',
  'ownership',
  'social',
  'catalog',
] as const
const groundWorld = AuthoritySourceGroundOrder.prototype.assertWorld,
  covered = AuthoritySourceGroundOrder.prototype.assertCovered,
  groundRead = AuthoritySourceGroundOrder.prototype.read,
  orderRevision = AuthoritySourceGroundOrder.prototype.queryRevision,
  refRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  scriptsWorld = AuthorityScripts.prototype.assertCurrentQueryWorld,
  resourceDraft = AuthorityResources.prototype.readingForDraft,
  portalPermission = OriginalPortalActions.prototype.permissionInDraft,
  leader = OriginalConversationState.prototype.pcLeaderId
const owners = new WeakSet<object>(),
  disposalOwners = new WeakSet<object>(),
  planningOwnerHas = WeakSet.prototype.has,
  planningWeakGet = WeakMap.prototype.get,
  planningMapGet = Map.prototype.get,
  assertDraft = ScriptEngine.prototype.assertDraft,
  key = (h: OriginalObjectHandle) => h.low + ':' + h.high
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC route world: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_ROUTE_WORLD',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own DATA required',
  )
  const out: Record<string, unknown> = {}
  for (const k of keys) {
    const d = Object.getOwnPropertyDescriptor(value, k)
    check(d && Object.hasOwn(d, 'value'), 'own DATA accessor refused')
    out[k] = d.value
  }
  return out
}
function uint(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'native unsigned DWORD required',
  )
  return value
}
function location(value: unknown): OriginalObjectHandle {
  const d = data(value, ['low', 'high'])
  return Object.freeze({ low: uint(d.low), high: uint(d.high) })
}
const equal = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
function nativePathRequest(input: OriginalGreedyPathRequest): OriginalGreedyPathRequest {
  const d = data(input, ['actor', 'from', 'target', 'flags', 'maximumSteps']),
    point = (value: unknown): readonly [number, number] => {
      check(
        Array.isArray(value) &&
          !types.isProxy(value) &&
          Object.getPrototypeOf(value) === Array.prototype &&
          Reflect.ownKeys(value).length === 3,
        'native path point must be dense own DATA',
      )
      const length = Object.getOwnPropertyDescriptor(value, 'length'),
        a = Object.getOwnPropertyDescriptor(value, '0'),
        b = Object.getOwnPropertyDescriptor(value, '1')
      check(
        length?.value === 2 && a && b && Object.hasOwn(a, 'value') && Object.hasOwn(b, 'value'),
        'native path point accessor refused',
      )
      const low = uint(a.value),
        high = uint(b.value)
      check(low <= 0x7fffffff && high <= 0x7fffffff, 'native path coordinates exceed signed map limits')
      return Object.freeze([low, high])
    }
  const maximumSteps = uint(d.maximumSteps)
  check(maximumSteps <= 4096, 'bounded native direction buffer required')
  return Object.freeze({
    actor: location(d.actor),
    from: point(d.from),
    target: point(d.target),
    flags: uint(d.flags),
    maximumSteps,
  })
}
const pickupRouteAggregate = AggregateError,
  pickupRouteIterator: typeof Symbol.iterator = Symbol.iterator
function pickupRouteFaults(first: unknown, second: unknown, message: string): AggregateError {
  const errors = {
    __proto__: null,
    [pickupRouteIterator]() {
      let index = 0
      return {
        __proto__: null,
        next() {
          return index < 2
            ? { __proto__: null, value: index++ === 0 ? first : second, done: false as const }
            : { __proto__: null, value: undefined, done: true as const }
        },
      }
    },
  }
  return new pickupRouteAggregate(errors, message)
}
const routeRevisionApply = Reflect.apply,
  routeRevisionOwn = Object.getOwnPropertyDescriptor,
  routeRevisionHasOwn = Object.hasOwn,
  routeRevisionProxy = types.isProxy,
  routeRevisionRead = AuthorityStaticReferenceQueries.prototype.routeRevisionDiagnostics,
  routeRevisionStatus = AuthorityStaticReferenceQueries.prototype.diagnostics,
  routeRevisionMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function routeRevisionData(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !routeRevisionProxy(value), 'diagnostic own DATA owner required')
  const d = routeRevisionOwn(value, key)
  check(d && routeRevisionHasOwn(d, 'value'), 'diagnostic accessor refused')
  return d.value
}
export interface OriginalNpcRouteRevisionCounters {
  readonly shared: number
  readonly fallback: number
  readonly faults: number
}
const signature = (r: SourceGroundRow) =>
  JSON.stringify([r.key, r.incarnation, r.executable, r.pose, r.facts, r.loaded, r.find])

/** Genuine current-world source queries for the separately reviewed native
 * actor kernels. Constructor identity is not a RunTo/queue/physical permission.
 * Reached unclosed native ports refuse; no generic provider is accepted. */
export default class AuthorityOriginalNpcRouteWorld {
  readonly profile = 'selected-source-lukan17106-route-world-v1' as const
  #options: AuthorityOriginalNpcRouteWorldOptions | null
  #queries: AuthorityStaticReferenceQueries | null = null
  #geometry: OriginalSpellGeometryContext | null = null
  #editor: AuthorityEditorSpellAdmissionWorld | null = null
  #engine: ScriptEngine | null = null
  #planningServer: WeakRef<AuthorityServer> | null = null
  #registration: RouteRegistration | null = null
  #drafts = new WeakMap<ScriptTransactionDraft, ReadSet>()
  #pending = new Map<object, ReadSet>()
  #reading = false
  #reviewing = false
  #disposed = false
  constructor(input: AuthorityOriginalNpcRouteWorldOptions) {
    const d = data(input, ownKeys)
    this.#options = Object.freeze(d) as unknown as AuthorityOriginalNpcRouteWorldOptions
    owners.add(this)
    try {
      const o = this.#scope()
      this.#editor = this.#bindings()
      const engine = Object.getOwnPropertyDescriptor(o.scripts, 'engine')
      check(
        engine && Object.hasOwn(engine, 'value') && readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map,
        'actual constructor-owned Script engine required',
      )
      this.#engine = engine.value
      assertOriginalRouteTerrainCatalog(o.terrain)
      for (const sector of o.terrain.sectors) {
        const map = o.sources.maps.find(row => row.mapId === sector.mapId),
          source = map?.scriptSectors.find(row => row.sector.x === sector.sector.x && row.sector.y === sector.sector.y)
        check(
          source && source.sourceEntry === sector.sectorSourceEntry && source.sourceSha256 === sector.sectorSha256,
          'route terrain has another source SEC supplier',
        )
      }
      check(
        o.terrain.sectors.some(row => row.mapId === o.map.id),
        'selected map has no route terrain coverage',
      )
      this.#geometry = Object.freeze({
        mode: 'isometric',
        origin: Object.freeze({ x: 0n, y: 0n }),
        limits: Object.freeze({ x: BigInt(o.map.height) * 64n, y: BigInt(o.map.width) * 64n }),
        zoom: 1,
      })
      this.#queries = AuthorityOriginalNpcRouteWorld.#queryOwner(new WeakRef(this), o.references, o.ground)
      this.#bindings()
      disposalOwners.add(this)
    } catch (error) {
      owners.delete(this)
      this.#engine = null
      this.#queries?.dispose()
      this.#queries = null
      this.#editor = null
      this.#geometry = null
      this.#options = null
      throw error
    }
  }
  static #queryOwner(
    owner: WeakRef<AuthorityOriginalNpcRouteWorld>,
    references: AuthorityRuntimeReferences,
    ground: AuthoritySourceGroundOrder,
  ): AuthorityStaticReferenceQueries {
    return new AuthorityStaticReferenceQueries({
      references,
      order: ground,
      currentMap: () => {
        const value = owner.deref()
        check(value, 'route query owner expired')
        return value.#scope().map.id!
      },
    })
  }
  #scope(): AuthorityOriginalNpcRouteWorldOptions {
    check(this.#options && planningOwnerHas.call(owners, this), 'route owner expired')
    return this.#options
  }
  /** Identity only: safe while the genuine World is constructing or reserved.
   * Current Source execution/read policy remains a separate owner review. */
  assertBindings(expected: AuthorityOriginalNpcRouteWorldOptions): void {
    check(owners.has(this), 'genuine live route owner required')
    const o = this.#scope(),
      d = data(expected, ownKeys)
    for (const key of ownKeys) check(d[key] === o[key], 'route binding differs: ' + key)
  }
  /** Called by the genuine Server only after its finite Source policy exists. */
  bindPlanningServer(server: AuthorityServer): void {
    check(
      !this.#planningServer && !this.#registration && !this.#reading && !this.#reviewing && this.#pending.size === 0,
      'planning Server binder is one-shot and quiescent',
    )
    const { captureAuthorityServerNpcPlanningServices, disposeAuthorityServerNpcPlanningServices } =
        require('./AuthorityServer') as typeof import('./AuthorityServer'),
      cap = captureAuthorityServerNpcPlanningServices(server, this, this.#scope())
    try {
      this.#planningServer = new WeakRef(server)
    } finally {
      disposeAuthorityServerNpcPlanningServices(server, cap)
    }
  }
  /** One bounded live native prefix. Null means use the complete atomic
   * planner; no weighted query, clock or budget is owned by this method. */
  tryAdjacentNativePath(
    input: OriginalGreedyPathRequest,
    draft: ScriptTransactionDraft,
  ): OriginalRunPlannerResult | null {
    const engine = this.#engine
    check(engine, 'route engine capture expired')
    assertDraft.call(engine, draft)
    return draft.guard(() => {
      const request = nativePathRequest(input)
      if (Math.max(Math.abs(request.from[0] - request.target[0]), Math.abs(request.from[1] - request.target[1])) > 1)
        return null
      return this.#operation(draft, (work, host) => {
        const o = this.#scope(),
          mover = this.#mover(),
          row = this.#read(work, mover)
        check(
          equal(request.actor, mover) &&
            row.pose.mapId === o.map.id &&
            row.pose.location[1] === request.from[0] &&
            row.pose.location[0] === request.from[1],
          'native adjacent prefix requires this actual mover and current LOCATION',
        )
        let deferredPortal = false
        // A script-capable Portal query is not speculatively executed. Its
        // blocked probe value is never accepted; the whole result is deferred.
        const probe = {
            ...host,
            portalBlocks: () => {
              deferredPortal = true
              return true
            },
          },
          nil = Object.freeze({ low: 0, high: 0 }),
          packed = (p: readonly [number, number]) => Object.freeze({ low: p[0], high: p[1] }),
          pair = (p: OriginalObjectHandle) => Object.freeze([p.low, p.high]) as readonly [number, number],
          terrain = (p: readonly [number, number], ignore: boolean) => {
            covered.call(o.ground, { mapId: o.map.id!, location: [p[1], p[0]] })
            return readOriginalRouteTerrainBlocked(o.terrain, o.map.id!, [p[1], p[0]], ignore ? 1 : 0)
          },
          prefix = findOriginalRunPathPrefix(request, {
            greedy: {
              directionToward: (from, target) => originalSpellRotationBetween(packed(from), packed(target)),
              adjacent: (from, direction) => {
                check(this.#geometry, 'route geometry ended')
                const next = originalSpellLocationInDirection(packed(from), direction, this.#geometry)
                check(next, 'adjacent native step exceeds current map limits')
                return pair(next)
              },
              collisionFlags: originalActorCollisionFlags,
              terrainBlocked: terrain,
              collision: (actor, from, direction, flags) => {
                check(equal(actor, mover), 'another greedy mover was supplied')
                return originalActorCollisionBlocked(
                  { mover, location: packed(from), rotation: direction, flags },
                  probe,
                )
              },
              restrictionObject: at => firstOriginalActorRestriction(packed(at), probe) ?? nil,
              objectRestricts: (actor, target) => {
                check(equal(actor, mover), 'another restriction mover was supplied')
                return originalActorObjectRestricts(mover, target, probe)
              },
              specialRestriction: at => firstOriginalActorSpecialRestriction(packed(at), probe) ?? nil,
            },
            destinationBlocked: at => Number(this.#destinationBlocked(work, probe, packed(at))),
          })
        return deferredPortal || prefix.needsWeighted ? null : prefix.path
      })
    })
  }
  planNativePath(
    request: OriginalGreedyPathRequest,
    budget: OriginalNpcPlanningBudget,
    policy: OriginalNpcPlanningPolicy,
    draft: ScriptTransactionDraft,
  ): OriginalNpcPlanningSearchResult | undefined {
    if (!this.#planningServer) return undefined
    const server = this.#planningServer.deref()
    check(server, 'actual planning Server expired')
    return this.#operation(draft, work => {
      check(work.planning.length === 0, 'only one atomic native search per actual Queue draft is admitted')
      const image = captureAuthorityOriginalNpcPlanningImage(this, server, this.#scope(), draft)
      work.planning.push(image)
      return image.search(request, budget, policy)
    })
  }
  /** The fixed Queue provider calls this after Motion/placement's last
   * callback and before the first write. No Source reviewer runs here. */
  assertPlanningInstall(draft: ScriptTransactionDraft): void {
    this.#scope()
    const work = planningWeakGet.call(this.#drafts, draft) as ReadSet | undefined
    // Rotation/continuation boundaries can own a genuine physical step without
    // performing a new Route read. Their Queue/Motion pairing is checked by the
    // private fence; there is no fresh planning image to accept in this case.
    if (!work) return
    check(
      !this.#registration &&
        !this.#reading &&
        !this.#reviewing &&
        work.sealed &&
        work.phase === 'applied' &&
        planningMapGet.call(this.#pending, work.token) === work,
      'planning install requires actual applied Route work',
    )
    for (let index = 0; index < work.planning.length; index++) work.planning[index]!.assert()
  }
  bindPlanningGroundRewind(draft: ScriptTransactionDraft, prepared: PreparedSourceGroundOrder): void {
    const work = this.#drafts.get(draft)
    if (!work) return
    check(
      work.sealed && work.phase === 'prepared' && !this.#reading && !this.#reviewing,
      'Ground rewind binds only actual sealed Route preparation',
    )
    assertAuthoritySourceGroundPreparedRouteRead(this.#scope().ground, prepared, work.orderRevision)
    check(!work.groundJournal || work.groundJournal === prepared, 'Route Ground journal was already bound')
    work.groundJournal = prepared
    for (const image of work.planning) image.bindGroundRewind(prepared)
  }
  #bindings(): AuthorityEditorSpellAdmissionWorld {
    const o = this.#scope(),
      editor = readAuthorityOriginalNpcRouteEditor(o.world, o)
    check(!this.#editor || this.#editor === editor, 'actual World Editor was replaced')
    editorBindings(editor, { ...o, sources: o.sources })
    groundWorld.call(o.ground, o.manager, o.maps, o.references)
    assertOriginalGroundSources(o.sources)
    assertAuthorityOriginalNpcRoutePlannerBindings(o.planner, { ...o, groundSources: o.sources })
    assertOriginalPortalRouteBindings(o.portals, o)
    return editor
  }
  /** Read-only same-owner reservation; no registry/actor fact is adopted here. */
  reserveRegistration(expected: AuthorityOriginalNpcRouteWorldOptions): PreparedAuthorityOriginalNpcRouteRegistration {
    check(
      !this.#registration && !this.#reading && !this.#reviewing && this.#pending.size === 0,
      'finish Route reads before registration',
    )
    capturedRoute_assertBindings.call(this, expected)
    this.#bindings()
    check(
      this.#queries && this.#geometry && this.#editor && this.#queries.diagnostics().activeQueries === 0,
      'actual quiescent Route query owner required',
    )
    const token = Object.freeze({})
    this.#registration = {
      token,
      options: this.#scope(),
      queries: this.#queries,
      geometry: this.#geometry,
      editor: this.#editor,
      phase: 'prepared',
    }
    return AuthorityOriginalNpcRouteWorld.#registrationReceipt(new WeakRef(this), token)
  }
  /** The actual World completing operation authorizes this one reservation;
   * ordinary Route readers remain closed while registration is preparing. */
  reserveRegistrationPrefix(
    expected: AuthorityOriginalNpcRouteWorldOptions,
    prefix: AuthorityOriginalSourceRegistrationPrefix,
    operation: AuthorityOriginalSourceRegistrationOperation,
  ): PreparedAuthorityOriginalNpcRouteRegistration {
    const o = this.#scope(),
      review = <T>(body: () => T): T =>
        reviewAuthorityOriginalSourceRegistrationSupplier(o.world, prefix, operation, body)
    check(
      !this.#registration && !this.#reading && !this.#reviewing && this.#pending.size === 0,
      'finish Route reads before native registration',
    )
    capturedRoute_assertBindings.call(this, expected)
    const editor = review(() => readAuthorityOriginalSourceRegistrationRouteEditor(o.world, prefix, operation, this, o))
    check(!this.#editor || this.#editor === editor, 'actual World Editor was replaced')
    review(() => editorBindings(editor, { ...o, sources: o.sources }))
    review(() => groundWorld.call(o.ground, o.manager, o.maps, o.references))
    review(() => assertOriginalGroundSources(o.sources))
    review(() => assertAuthorityOriginalNpcRoutePlannerBindings(o.planner, { ...o, groundSources: o.sources }))
    review(() => assertOriginalPortalRouteBindings(o.portals, o))
    check(
      this.#queries && this.#geometry && this.#editor && review(() => this.#queries!.diagnostics()).activeQueries === 0,
      'actual quiescent Route query owner required',
    )
    const token = Object.freeze({})
    this.#registration = {
      token,
      options: o,
      queries: this.#queries,
      geometry: this.#geometry,
      editor: this.#editor,
      phase: 'prepared',
    }
    return AuthorityOriginalNpcRouteWorld.#registrationReceipt(new WeakRef(this), token)
  }
  static #registrationReceipt(
    owner: WeakRef<AuthorityOriginalNpcRouteWorld>,
    token: object,
  ): PreparedAuthorityOriginalNpcRouteRegistration {
    let terminal = false
    const step = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard'
        | 'finishPublication',
    ) => {
      if (terminal) {
        check(operation === 'discard', 'Route registration receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'Route registration owner expired')
      value.#registrationStep(token, operation)
      if (
        operation === 'rollbackComplete' ||
        operation === 'finishPublication' ||
        (operation === 'discard' && !value.#registration)
      )
        terminal = true
    }
    return Object.freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      rollbackComplete: () => step('rollbackComplete'),
      publish: () => step('publish'),
      discard: () => step('discard'),
      finishPublication: () => step('finishPublication'),
    })
  }
  #registrationStep(
    token: object,
    operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard'
      | 'finishPublication',
  ): void {
    const w = this.#registration
    check(
      w &&
        w.token === token &&
        this.#scope() === w.options &&
        this.#queries === w.queries &&
        this.#geometry === w.geometry &&
        this.#editor === w.editor &&
        !this.#reading &&
        !this.#reviewing &&
        this.#pending.size === 0 &&
        w.queries.diagnostics().activeQueries === 0,
      'Route registration prefix changed',
    )
    if (operation === 'preflightApply' || operation === 'apply') {
      check(w.phase === 'prepared', 'Route registration apply replay')
      if (operation === 'apply') w.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Route registration is not reversible')
      return
    }
    if (operation === 'rollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Route registration undo replay')
      w.phase = 'undone'
      return
    }
    if (operation === 'publish') {
      check(w.phase === 'applied', 'Route registration not applied')
      w.phase = 'published'
      return
    }
    if (operation === 'rollbackComplete') {
      check(w.phase === 'undone', 'Route registration requires actual outer undo')
      this.#registration = null
      return
    }
    if (operation === 'finishPublication') {
      check(w.phase === 'published', 'Route registration publication incomplete')
      this.#registration = null
      return
    }
    if (w.phase === 'published') return // actual generation publication owns release
    check(w.phase !== 'applied', 'finish Route registration before discard')
    if (w.phase === 'prepared') this.#registration = null
  }
  #mover(): OriginalObjectHandle {
    const o = this.#scope(),
      h = handleFor.call(o.references, o.actor)
    check(h, 'current selected NPC reference required')
    return h
  }
  #execution(h: OriginalObjectHandle): AuthorityEntity {
    const o = this.#scope(),
      value = resolve.call(o.references, h)
    check(
      value &&
        value.entity.map === o.map &&
        (routeOwnedRegistry(o.manager.entities)
          ? routeOwnedGet(o.manager.entities, value.entity.id)
          : Map.prototype.get.call(o.manager.entities, value.entity.id)) === value.entity,
      'current same-world executable allocation required',
    )
    return value.entity
  }
  /** Borrow the paired Static owner without Source or binding providers.
   * The caller must immediately capture its own read scope, then perform the
   * full stationary/binding review and retire only that invocation's token. */
  readStaticQueries(draft: ScriptTransactionDraft): AuthorityStaticReferenceQueries {
    const engine = this.#engine
    check(engine, 'route engine capture expired')
    stationaryApply(assertDraft, engine, [draft])
    check(
      stationaryApply(planningOwnerHas, owners, [this]) &&
        this.#options &&
        !this.#disposed &&
        !this.#registration &&
        !this.#reading &&
        !this.#reviewing &&
        this.#queries,
      'static owner borrow requires a genuine quiescent Route lifecycle',
    )
    return this.#queries
  }
  /** Detached diagnostic counters only. No draft, query or Source permission. */
  readRevisionDiagnostics(expected: AuthorityOriginalNpcRouteWorldOptions): OriginalNpcRouteRevisionCounters {
    const options = this.#options,
      queries = this.#queries,
      engine = this.#engine
    check(
      routeRevisionApply(planningOwnerHas, owners, [this]) &&
        options &&
        queries &&
        engine &&
        !this.#disposed &&
        !this.#registration &&
        !this.#reading &&
        !this.#reviewing &&
        routeRevisionApply(routeRevisionMapSize, this.#pending, []) === 0,
      'diagnostics require a live quiescent Route owner',
    )
    for (let i = 0; i < ownKeys.length; i++) {
      const key = ownKeys[i]!
      check(
        routeRevisionData(options, key) === routeRevisionData(expected, key),
        'diagnostic Route tuple changed: ' + key,
      )
    }
    check(
      routeRevisionData(options.scripts, 'engine') === engine &&
        routeRevisionData(options.scripts, 'disposed') === false &&
        routeRevisionData(engine, 'disposed') === false,
      'diagnostic Script owner expired',
    )
    check(routeRevisionApply(routeRevisionStatus, queries, []).disposed === false, 'diagnostic Static owner disposed')
    const value = routeRevisionApply(routeRevisionRead, queries, []) as OriginalNpcRouteRevisionCounters
    check(
      this.#options === options && this.#queries === queries && this.#engine === engine && !this.#disposed,
      'diagnostic Route owner changed',
    )
    return value
  }
  /** Read-only same-candidate Script pose/Off fence. It reuses the complete
   * native stationary roster guard without creating Route Work, path, budget,
   * placement, scheduler or movement authority. */
  assertStationaryDraft(draft: ScriptTransactionDraft): void {
    const engine = this.#engine
    check(engine, 'route engine capture expired')
    assertDraft.call(engine, draft)
    check(
      !this.#registration && !this.#reading && !this.#reviewing,
      'stationary read is nonreentrant or registration is outstanding',
    )
    this.#reading = true
    try {
      draft.guard(() => {
        this.#bindings()
        this.#stageGuard(draft)
      })
    } finally {
      this.#reading = false
    }
  }
  #stageGuard(draft: ScriptTransactionDraft): void {
    const o = this.#scope()
    scriptsWorld.call(o.scripts, o.player, draft)
    const expected: ScriptStationaryObjectState[] = []
    for (const actor of (routeOwnedRegistry(o.manager.entities)
      ? routeOwnedValues(o.manager.entities)
      : Map.prototype.values.call(o.manager.entities)) as Iterable<AuthorityEntity>) {
      if (actor.map !== o.map || (actor.base.type !== 'Pc' && actor.base.type !== 'Npc')) continue
      const ids = actor === o.player ? [o.player.id, o.player.sourcePath] : [actor.sourcePath],
        x = actor.base.location.x,
        y = actor.base.location.y,
        off = actor.scriptOff ?? actor.base.flags.has('Off'),
        allocation = allocationFor.call(o.references, actor)
      check(allocation && allocation.actor === actor, 'stationary critter has no current retained allocation')
      // A rewind retains future copy graphs as inert allocations, outside the
      // restored script universe. Active Off actors still require the normal
      // candidate-Off check; only attested inactive allocations are omitted.
      if (!allocation.row.active) {
        check(off === true, 'inactive stationary allocation must remain Off')
        continue
      }
      for (const id of new Set(ids)) expected.push({ id, mapId: o.map.id!, location: [x, y], off })
    }
    assertAuthorityStationaryObjectStates(o.scripts, o.player, draft, expected)
  }
  #work(draft: ScriptTransactionDraft): ReadSet {
    const old = this.#drafts.get(draft)
    if (old) {
      check(!old.sealed && old.phase === 'prepared', 'route draft has been sealed or undone')
      return old
    }
    check(this.#pending.size === 0, 'another route draft is outstanding')
    const o = this.#scope(),
      work: ReadSet = {
        token: Object.freeze({}),
        draft,
        registry: o.manager.entities,
        revision: refRevision.call(o.references),
        orderRevision: orderRevision.call(o.ground),
        resourceEpoch: readAuthorityResourceRevision(o.resources).split('/')[0]!,
        rows: new Map(),
        buckets: new Map(),
        checks: new Map(),
        planning: [],
        sealed: false,
        phase: 'prepared',
      }
    this.#drafts.set(draft, work)
    this.#pending.set(work.token, work)
    // Abandoned preparation must release too. This is a read reservation only;
    // the actual final reviewer is separately placed immediately before Motion.
    const owner = new WeakRef(this),
      token = work.token
    draft.enlist(AuthorityOriginalNpcRouteWorld.#abandon(owner, token))
    return work
  }
  static #abandon(owner: WeakRef<AuthorityOriginalNpcRouteWorld>, token: object): PreparedScriptParticipant {
    const sealed = () => {
      const value = owner.deref()
      check(value, 'route receipt owner expired')
      const work = value.#pending.get(token)
      check(work?.sealed, 'route common finalizer was not installed')
    }
    return {
      preflightApply: sealed,
      apply: sealed,
      rollback() {},
      publish() {},
      discard() {
        const value = owner.deref()
        if (!value) return
        const work = value.#pending.get(token)
        if (!work) return
        check(work.phase !== 'applied', 'undo applied route read before abandon')
        if (work.phase === 'undone') {
          const beforeEpoch = work.orderRevision
          for (const image of work.planning) image.rewind()
          if (work.groundJournal)
            work.orderRevision = readAuthoritySourceGroundPreparedRouteRollbackRevision(
              value.#scope().ground,
              work.groundJournal,
              beforeEpoch,
            )
          else if (work.planning.length) work.orderRevision = orderRevision.call(value.#scope().ground)
          value.#review(work, true)
        }
        value.#release(work)
      },
    }
  }
  #read(work: ReadSet, h: OriginalObjectHandle): SourceGroundRow {
    const o = this.#scope(),
      r = groundRead.call(o.ground, h),
      k = key(h),
      before = work.rows.get(k),
      now = signature(r)
    check(!before || before === now, 'reached source row changed within route preparation')
    work.rows.set(k, now)
    return r
  }
  #acquire(work: ReadSet, at: OriginalObjectHandle, mask: Mask): AuthorityStaticReferenceQuery {
    check(this.#queries, 'route queries ended')
    const p = location(at),
      q = queryAuthorityStaticReferenceRouteLocation(this.#queries, p, mask)
    try {
      const rows = handlesAuthorityStaticReferenceRouteQuery(this.#queries, q),
        k = JSON.stringify([p.low, p.high, mask]),
        s = JSON.stringify(rows),
        previous = work.buckets.get(k)
      check(!previous || previous.signature === s, 'reached loaded bucket changed during planning')
      work.buckets.set(k, { location: p, mask, signature: s })
      return q
    } catch (error) {
      try {
        cleanupAuthorityStaticReferenceRouteQuery(this.#queries, q)
      } catch (release) {
        throw new AggregateError([error, release], 'Route materialization and cleanup failed')
      }
      throw error
    }
  }
  #list(at: OriginalObjectHandle, mask: Mask): readonly OriginalObjectHandle[] {
    check(this.#queries, 'route queries ended')
    const q = queryAuthorityStaticReferenceRouteLocation(this.#queries, at, mask)
    let result: readonly OriginalObjectHandle[] | undefined,
      primary: unknown,
      failed = false
    try {
      result = handlesAuthorityStaticReferenceRouteQuery(this.#queries, q)
    } catch (error) {
      failed = true
      primary = error
    }
    try {
      cleanupAuthorityStaticReferenceRouteQuery(this.#queries, q)
    } catch (error) {
      if (failed) throw new AggregateError([primary, error], 'Route query and cleanup failed')
      throw error
    }
    if (failed) throw primary
    return result!
  }
  #finishQuery<T>(token: AuthorityStaticReferenceQuery, action: () => T): T {
    check(this.#queries, 'route queries ended')
    let value: T | undefined,
      primary: unknown,
      failed = false
    try {
      value = action()
    } catch (error) {
      failed = true
      primary = error
    }
    try {
      cleanupAuthorityStaticReferenceRouteQuery(this.#queries, token)
    } catch (error) {
      if (failed) throw new AggregateError([primary, error], 'Route read and cleanup failed')
      throw error
    }
    if (failed) throw primary
    return value!
  }
  #host(
    work: ReadSet,
    draft: ScriptTransactionDraft,
  ): OriginalActorCollisionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery> {
    const o = this.#scope(),
      fact = (h: OriginalObjectHandle) => this.#read(work, h),
      editor = this.#bindings(),
      add = (k: string, read: () => unknown) => {
        const value = read(),
          expected = JSON.stringify(value)
        check(typeof expected === 'string', 'reached native fact is undefined')
        const old = work.checks.get(k)
        if (!old)
          work.checks.set(k, () =>
            check(JSON.stringify(read()) === expected, 'reached ' + k + ' changed before Motion'),
          )
        return value
      }
    return {
      queryLocation: (at, mask) => this.#acquire(work, at, mask),
      handles: q => {
        check(this.#queries, 'route queries ended')
        return handlesAuthorityStaticReferenceRouteQuery(this.#queries, q)
      },
      cleanupQuery: q => {
        check(this.#queries, 'route queries ended')
        cleanupAuthorityStaticReferenceRouteQuery(this.#queries, q)
      },
      objectType: h => fact(h).facts.type,
      objectFlags: h => fact(h).facts.baseFlags,
      currentArt: h => {
        const row = fact(h)
        check(row.facts.type === 0 || row.facts.type === 1, 'actual Wall/Portal required')
        return uint(row.facts.currentArtId)
      },
      artRotation: aid => {
        check(aid >>> 28 === 1 || aid >>> 28 === 3, 'native Wall/Portal family required')
        return (aid >>> 11) & 7
      },
      wallPiece: aid => {
        check(aid >>> 28 === 1, 'native Wall family required')
        return (aid >>> 14) & 63
      },
      portalDamage: aid => {
        check(aid >>> 28 === 3, 'native Portal family required')
        return aid & 0x200
      },
      spellFlags: h => {
        fact(h)
        return add('spell:' + key(h), () => spellFlags(editor, h)) as number
      },
      portalOpen: h => {
        const row = fact(h),
          state = add('portal:' + key(h), () => portalState(editor, h)) as { rawId: number; open: boolean }
        check(state.rawId === row.facts.currentArtId, 'Door/ground current word differs')
        return state.open
      },
      portalBlocks: (mover, h, dir) => {
        check(equal(mover, this.#mover()), 'another mover was supplied')
        fact(h)
        const target = this.#execution(h),
          result = portalPermission.call(o.portals, o.actor, target, dir, draft, o.player)
        this.#stageGuard(draft)
        return result !== 0
      },
      isDead: h => {
        fact(h)
        const actor = this.#execution(h),
          id = actor === o.player ? o.player.id : actor.sourcePath,
          value = readAuthorityResourceActor(o.resources, actor, draft),
          expected = value.life === 'dead',
          before = readAuthorityResourceActor(o.resources, actor).life === 'dead'
        work.checks.set('life:' + key(h), rewound => {
          this.#execution(h)
          const actual = rewound
            ? readAuthorityResourceActor(o.resources, actor)
            : resourceDraft.call(o.resources, id, work.draft)
          check((actual.life === 'dead') === (rewound ? before : expected), 'reached canonical life changed')
        })
        return expected
      },
      locationInDirection: (at, dir) => {
        check(this.#geometry, 'route geometry ended')
        return originalSpellLocationInDirection(at, dir, this.#geometry)
      },
      leader: h => {
        check(equal(h, this.#mover()), 'restriction mover differs')
        const candidate = leader.call(o.social, o.actor.sourcePath, draft),
          committed = leader.call(o.social, o.actor.sourcePath)
        check(candidate === committed, 'pending party topology has no admitted route prefix')
        work.checks.set('leader', () =>
          check(leader.call(o.social, o.actor.sourcePath) === candidate, 'reached PC leader changed before Motion'),
        )
        if (candidate === null) return null
        const actor = [
            ...((routeOwnedRegistry(o.manager.entities)
              ? routeOwnedValues(o.manager.entities)
              : Map.prototype.values.call(o.manager.entities)) as Iterable<AuthorityEntity>),
          ].find(a => a.id === candidate || a.sourcePath === candidate),
          result = actor && handleFor.call(o.references, actor)
        check(result && actor === o.player, 'actual controlled PC leader reference required')
        return result
      },
      restrictionMode: () => fail('PC-led restriction mode/4BD430 is not enrolled'),
      pcLedRestriction: () => fail('native4BD430 is not enrolled'),
      hasGoal: (h, goal) => {
        fact(h)
        check(goal === 0x4b || goal === 0x4d, 'only native Scenery fire queries4B/4D are admitted')
        add('sceneryGoals:' + key(h), () => {
          const value = sceneryBootstrap(editor, h)
          check(
            (value.initialFlags & 0x10) === 0 && (value.currentFlags & 0x10) === 0,
            'reached IsFire Scenery requires genuine goal4D owner',
          )
          check(
            [...value.fore, ...value.back, ...value.underlay].every(word => word === 0xffffffff),
            'Source Scenery requires literal nativeEMPTY initial overlays',
          )
          assertAuthorityOriginalNpcRouteSceneryGoalPolicy(o.world, o)
          return value
        })
        return 0
      },
    }
  }
  #operation<T>(
    draft: ScriptTransactionDraft,
    action: (work: ReadSet, host: OriginalActorCollisionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery>) => T,
  ): T {
    check(
      !this.#registration && !this.#reading && !this.#reviewing,
      'route query is nonreentrant or registration is outstanding',
    )
    this.#reading = true
    try {
      const o = this.#scope(),
        engine = this.#engine
      check(engine, 'route engine capture expired')
      assertDraft.call(engine, draft)
      return draft.guard(() => {
        this.#bindings()
        this.#stageGuard(draft)
        readAuthorityOriginalNpcPlannerInputs(o.planner, draft)
        const work = this.#work(draft),
          result = action(work, this.#host(work, draft))
        this.#stageGuard(draft)
        this.#review(work)
        return result
      })
    } finally {
      this.#reading = false
    }
  }
  #referenceRevision(work: ReadSet): boolean {
    const o = this.#scope()
    return (
      refRevision.call(o.references) === work.revision ||
      matchesAuthorityOriginalNpcRunCapturedRouteRevision(
        o.world,
        this,
        o.actor,
        work.draft,
        o.references,
        work.revision,
      )
    )
  }
  #review(work: ReadSet, rewound = false): void {
    for (const image of work.planning) image.assert(rewound)
    const o = this.#scope()
    this.#bindings()
    check(
      readAuthorityResourceRevision(o.resources).split('/')[0] === work.resourceEpoch,
      'route Resource epoch changed',
    )
    check(
      o.manager.entities === work.registry &&
        this.#referenceRevision(work) &&
        orderRevision.call(o.ground) === work.orderRevision,
      'route registry/reference/linked-order prefix changed',
    )
    for (const [h, s] of work.rows) {
      const [low, high] = h.split(':').map(Number)
      check(
        signature(groundRead.call(o.ground, { low: low!, high: high! })) === s,
        'reached source row changed before Motion',
      )
    }
    for (const b of work.buckets.values())
      check(
        JSON.stringify(this.#list(b.location, b.mask)) === b.signature,
        'reached ordered bucket changed before Motion',
      )
    for (const read of work.checks.values()) read(rewound)
    for (const image of work.planning) image.review(rewound)
    this.#bindings()
    check(
      o.manager.entities === work.registry &&
        this.#referenceRevision(work) &&
        orderRevision.call(o.ground) === work.orderRevision,
      'route world changed during terminal review',
    )
    for (const image of work.planning) image.assert(rewound)
  }
  /** Exact425130/425840 for actual goal8:0 and a real loose Source Item
   * already carrying NoBlock400. The clear-bit setter domain remains closed;
   * no overlay, arbitrary entity/handle or generic collision verdict is used. */
  pickupNear(permit: AuthorityOriginalNpcPickupRouteRead, draft: ScriptTransactionDraft): 0 | 1 {
    const operand = readAuthorityOriginalNpcPickupRouteOperand(this, permit, draft)
    //4B96F0 reads logical LOCATION only; goal15 supplies literal0 via42BEA0.
    if (operand.from.low !== operand.location.low || operand.from.high !== operand.location.high) return 0
    //4257E0 precedes4D7110. Read before entering Route's nonreentrant spatial
    // operation, because its genuine Source flag proof itself uses Route.
    const flags = readAuthorityOriginalNpcPickupRouteCollisionFlags(this, permit, draft)
    return this.#operation(draft, (work, host) => {
      const observed = <T>(body: () => T) => reviewAuthorityOriginalNpcPickupRouteSupplier(this, permit, draft, body),
        now = readAuthorityOriginalNpcPickupRouteOperand(this, permit, draft),
        o = this.#scope(),
        actor = observed(() => this.#read(work, now.actor)),
        target = observed(() => this.#read(work, now.target))
      check(
        equal(now.actor, this.#mover()) &&
          actor.pose.mapId === o.map.id &&
          actor.pose.location[1] === now.from.low &&
          actor.pose.location[0] === now.from.high &&
          target.pose.mapId === o.map.id &&
          target.pose.location[1] === now.location.low &&
          target.pose.location[0] === now.location.high &&
          target.facts.type >= 5 &&
          target.facts.type <= 14 &&
          (target.facts.baseFlags & 0x1400) === 0x400,
        'actual loose NoBlock Source target/LOCATION required',
      )
      observed(() => covered.call(o.ground, { mapId: o.map.id!, location: [now.location.high, now.location.low] }))
      if (
        observed(() =>
          readOriginalRouteTerrainBlocked(o.terrain, o.map.id!, [now.location.high, now.location.low], 0),
        ) !== 0
      )
        return 0
      // Every reached existing collision host leaf retains its actual native
      // owner and the pending Route read-set. The additional operand fence
      // closes before/after each call; it never replaces a leaf execution.
      const cleanup = (token: AuthorityStaticReferenceQuery): void => {
          // A prior operand fault must never prevent release of an acquired
          // actual Static query. Always execute cleanup, then independently
          // close this callback's Raw/Manager operand, preserving both faults.
          let failed = false,
            fault: unknown
          try {
            host.cleanupQuery(token)
          } catch (error) {
            failed = true
            fault = error
          }
          try {
            observed(() => undefined)
          } catch (error) {
            if (failed) throw pickupRouteFaults(fault, error, 'pickup Route cleanup and independent close failed')
            throw error
          }
          if (failed) throw fault
        },
        acquire = (
          at: OriginalObjectHandle,
          mask: Parameters<typeof host.queryLocation>[1],
        ): AuthorityStaticReferenceQuery => {
          let token: AuthorityStaticReferenceQuery | undefined
          try {
            return observed(() => {
              token = host.queryLocation(at, mask)
              return token
            })
          } catch (error) {
            if (token)
              try {
                cleanup(token)
              } catch (release) {
                throw pickupRouteFaults(error, release, 'pickup Route acquisition fence and cleanup failed')
              }
            throw error
          }
        },
        wrapped: OriginalActorCollisionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery> = {
          queryLocation: acquire,
          handles: (...args) => observed(() => host.handles(...args)),
          cleanupQuery: cleanup,
          objectType: (...args) => observed(() => host.objectType(...args)),
          objectFlags: (...args) => observed(() => host.objectFlags(...args)),
          currentArt: (...args) => observed(() => host.currentArt(...args)),
          artRotation: (...args) => observed(() => host.artRotation(...args)),
          wallPiece: (...args) => observed(() => host.wallPiece(...args)),
          portalDamage: (...args) => observed(() => host.portalDamage(...args)),
          spellFlags: (...args) => observed(() => host.spellFlags(...args)),
          portalOpen: (...args) => observed(() => host.portalOpen(...args)),
          portalBlocks: (...args) => observed(() => host.portalBlocks(...args)),
          isDead: (...args) => observed(() => host.isDead(...args)),
          locationInDirection: (...args) => observed(() => host.locationInDirection(...args)),
          leader: (...args) => observed(() => host.leader(...args)),
          restrictionMode: (...args) => observed(() => host.restrictionMode(...args)),
          pcLedRestriction: (...args) => observed(() => host.pcLedRestriction(...args)),
          hasGoal: (...args) => observed(() => host.hasGoal(...args)),
        },
        result = originalActorCollisionTraversal(
          {
            mover: now.actor,
            location: now.from,
            rotation: originalSpellRotationBetween(now.from, now.location),
            flags,
          },
          wrapped,
        )
      if (result.status !== 0 || result.blocker !== null) {
        check(result.blockerClass !== null, '425840 native blocker class scratch is indeterminate')
        if (result.blockerClass === 0) return 0
      }
      return 1
    })
  }
  collision(
    input: AuthorityOriginalNpcRouteCollision,
    draft: ScriptTransactionDraft,
  ): OriginalActorCollisionResult<OriginalObjectHandle> {
    return this.#operation(draft, (_w, host) => {
      const d = data(input, ['location', 'rotation', 'flags'])
      return originalActorCollisionTraversal(
        { mover: this.#mover(), location: location(d.location), rotation: uint(d.rotation), flags: uint(d.flags) },
        host,
      )
    })
  }
  collisionBlocked(
    input: AuthorityOriginalNpcRouteCollision,
    draft: ScriptTransactionDraft,
  ): Readonly<{ blocked: 0 | 1; softPenalty: 0 | 1 }> {
    return this.#operation(draft, (_w, host) => {
      const d = data(input, ['location', 'rotation', 'flags'])
      return originalActorCollisionBlocked(
        { mover: this.#mover(), location: location(d.location), rotation: uint(d.rotation), flags: uint(d.flags) },
        host,
      )
    })
  }
  terrainBlocked(input: OriginalActorCollisionLocation, ignore: 0 | 1, draft: ScriptTransactionDraft): 0 | 1 {
    return this.#operation(draft, () => {
      const o = this.#scope(),
        at = location(input)
      covered.call(o.ground, { mapId: o.map.id!, location: [at.high, at.low] })
      return readOriginalRouteTerrainBlocked(o.terrain, o.map.id!, [at.high, at.low], ignore)
    })
  }
  terrainSlippery(input: OriginalActorCollisionLocation, draft: ScriptTransactionDraft): 0 | 8 {
    return this.#operation(draft, () => {
      const o = this.#scope(),
        at = location(input)
      covered.call(o.ground, { mapId: o.map.id!, location: [at.high, at.low] })
      return readOriginalRouteTerrainSlippery(o.terrain, o.map.id!, [at.high, at.low])
    })
  }
  adjacent(
    input: OriginalActorCollisionLocation,
    direction: number,
    draft: ScriptTransactionDraft,
  ): OriginalObjectHandle | null {
    return this.#operation(draft, () => {
      check(this.#geometry, 'route geometry ended')
      return originalSpellLocationInDirection(location(input), direction, this.#geometry)
    })
  }
  selectedObjectFlags(draft: ScriptTransactionDraft): number {
    return this.#operation(draft, work => this.#read(work, this.#mover()).facts.baseFlags)
  }
  selectedSpellFlags(draft: ScriptTransactionDraft): number {
    return this.#operation(draft, work => {
      const h = this.#mover()
      this.#read(work, h)
      const editor = this.#bindings(),
        value = spellFlags(editor, h)
      work.checks.set('selectedSpell', () =>
        check(spellFlags(editor, h) === value, 'selected Spell flags changed before Motion'),
      )
      return value
    })
  }
  /** Scalar selected-actor purpose only: no equipment/terrain/bucket verdict.
   * Full spatial and finalized-world reviews below remain unchanged. */
  readSelectedRunFacts(draft: ScriptTransactionDraft): Readonly<{
    handle: OriginalObjectHandle
    type: number
    baseFlags: number
    spellFlags: number
    critterFlags: number
    critterFlags2: number
  }> {
    check(
      !this.#registration && !this.#reading && !this.#reviewing,
      'route query is nonreentrant or registration is outstanding',
    )
    this.#reading = true
    try {
      const o = this.#scope(),
        engine = this.#engine
      check(engine, 'route engine capture expired')
      assertDraft.call(engine, draft)
      return draft.guard(() => {
        this.#bindings()
        this.#selectedFactsStageGuard(draft)
        const work = this.#work(draft),
          h = this.#mover(),
          editor = this.#bindings()
        this.#read(work, h)
        const read = () => {
          const actor = this.#execution(h),
            part = actor.critter,
            flags = part?.flags,
            storage = flags ? Object.getOwnPropertyDescriptor(flags, '_set') : undefined,
            set = storage?.value
          check(
            actor === o.actor &&
              flags instanceof Flags &&
              storage &&
              Object.hasOwn(storage, 'value') &&
              types.isSet(set) &&
              !types.isProxy(set),
            'actual selected Critter flag storage required',
          )
          // Native DA uses all32 bits; DB declares27. Unknown DB bits remain
          // rejected by the format reader, including when enumerating names.
          const primary = projectOriginalFlags('CRITTER_FLAGS', -1),
            secondary = projectOriginalFlags('CRITTER_FLAGS2', 0x07ffffff)
          let a = 0,
            b = 0
          for (const name of Set.prototype.values.call(set) as Iterable<string>) {
            const x = primary.indexOf(name),
              y = secondary.indexOf(name)
            check(x >= 0 || y >= 0, 'unknown selected native Critter flag')
            check(x < 0 || y < 0, 'ambiguous primary/secondary Critter flag name')
            if (x >= 0) a = (a | (2 ** x)) >>> 0
            if (y >= 0) b = (b | (2 ** y)) >>> 0
          }
          const row = groundRead.call(o.ground, h),
            spell = spellFlags(editor, h),
            after = Object.getOwnPropertyDescriptor(flags, '_set')
          check(
            actor.critter === part &&
              part?.flags === flags &&
              after?.value === set &&
              after?.get === storage.get &&
              after?.set === storage.set &&
              after?.writable === storage.writable &&
              after?.enumerable === storage.enumerable &&
              after?.configurable === storage.configurable,
            'selected Critter storage changed during native flag read',
          )
          return Object.freeze({
            handle: h,
            type: row.facts.type,
            baseFlags: row.facts.baseFlags,
            spellFlags: spell,
            critterFlags: a,
            critterFlags2: b,
          })
        }
        const result = read(),
          expected = JSON.stringify(result)
        work.checks.set('selectedRunFacts', () =>
          check(JSON.stringify(read()) === expected, 'selected native run facts changed before Motion'),
        )
        this.#selectedFactsStageGuard(draft)
        // Keep passive fences around selected live replays and terminal bindings.
        // Every spatial operation and the common finalizer still review all
        // reached rows/buckets/checks with their original live providers.
        for (const image of work.planning) image.assert()
        this.#selectedFactsPrefix(work)
        this.#read(work, h)
        check(JSON.stringify(read()) === expected, 'selected native run facts changed during scalar review')
        for (const image of work.planning) image.assert()
        this.#selectedFactsPrefix(work)
        for (const image of work.planning) image.assert()
        return result
      })
    } finally {
      this.#reading = false
    }
  }
  #selectedFactsStageGuard(draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      actor = o.actor
    scriptsWorld.call(o.scripts, o.player, draft)
    const allocation = allocationFor.call(o.references, actor)
    check(
      allocation &&
        allocation.actor === actor &&
        allocation.row.active &&
        actor.map === o.map &&
        actor.base.type === 'Npc' &&
        (routeOwnedRegistry(o.manager.entities)
          ? routeOwnedGet(o.manager.entities, actor.id)
          : Map.prototype.get.call(o.manager.entities, actor.id)) === actor,
      'selected scalar facts require the actual active NPC allocation',
    )
    assertAuthorityStationaryObjectStates(o.scripts, o.player, draft, [
      {
        id: actor.sourcePath,
        mapId: o.map.id!,
        location: [actor.base.location.x, actor.base.location.y],
        off: actor.scriptOff ?? actor.base.flags.has('Off'),
      },
    ])
  }
  #selectedFactsPrefix(work: ReadSet): void {
    const o = this.#scope()
    this.#bindings()
    check(
      readAuthorityResourceRevision(o.resources).split('/')[0] === work.resourceEpoch,
      'route Resource epoch changed',
    )
    check(
      o.manager.entities === work.registry &&
        this.#referenceRevision(work) &&
        orderRevision.call(o.ground) === work.orderRevision,
      'route registry/reference/linked-order prefix changed',
    )
  }
  terrainSoundType(input: OriginalActorCollisionLocation, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      const o = this.#scope(),
        at = location(input)
      covered.call(o.ground, { mapId: o.map.id!, location: [at.high, at.low] })
      return readOriginalRouteTerrainSoundType(o.terrain, o.map.id!, [at.high, at.low])
    })
  }
  firstRestriction(at: OriginalActorCollisionLocation, draft: ScriptTransactionDraft): OriginalObjectHandle | null {
    return this.#operation(draft, (_w, host) => firstOriginalActorRestriction(location(at), host))
  }
  objectRestricts(target: OriginalObjectHandle, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, (_w, host) => originalActorObjectRestricts(this.#mover(), location(target), host))
  }
  firstSpecialRestriction(
    at: OriginalActorCollisionLocation,
    draft: ScriptTransactionDraft,
  ): OriginalObjectHandle | null {
    return this.#operation(draft, (_w, host) => firstOriginalActorSpecialRestriction(location(at), host))
  }
  #destinationBlocked(
    work: ReadSet,
    host: OriginalActorCollisionHost<OriginalObjectHandle, AuthorityStaticReferenceQuery>,
    at: OriginalActorCollisionLocation,
  ): boolean {
    const token = this.#acquire(work, location(at), 0x1800c)
    return this.#finishQuery(token, () => {
      for (const h of host.handles(token)) {
        if (host.objectFlags(h) & 0x400) continue
        const type = host.objectType(h)
        if ((type !== 15 && type !== 16) || !host.isDead(h)) return true
      }
      return false
    })
  }
  destinationBlocked(at: OriginalActorCollisionLocation, draft: ScriptTransactionDraft): boolean {
    return this.#operation(draft, (work, host) => this.#destinationBlocked(work, host, at))
  }
  /** Complete ordinary4273B0. Queries stay in native Wall1 then Portal2
   * order, with acquired lifetimes and exact raw Wall CURRENT_AID fields.
   * A matched seam may legitimately have no Portal target. */
  runSceneryContext(
    at: OriginalActorCollisionLocation,
    direction: number,
    draft: ScriptTransactionDraft,
  ): Readonly<{ matched: 0 | 1; target: OriginalObjectHandle | null }> {
    return this.#operation(draft, (work, host) =>
      queryOriginalActorScenery<OriginalObjectHandle>(location(at), uint(direction), {
        withObjects: (point, mask, body) => {
          const q = this.#acquire(work, point, mask)
          return this.#finishQuery(q, () => body(host.handles(q)))
        },
        currentArt: h => {
          const row = this.#read(work, h)
          check(row.facts.type === 0, 'Wall query returned another native type')
          const aid = uint(row.facts.currentArtId)
          check(aid >>> 28 === 1, 'native Wall ART family required')
          return aid
        },
        validatePortal: h => {
          check(this.#read(work, h).facts.type === 1, 'Portal query returned another native type')
        },
        locationInDirection: (point, dir) => host.locationInDirection(point, dir),
      }),
    )
  }
  #trapAbsent(work: ReadSet, h: OriginalObjectHandle, draft: ScriptTransactionDraft): AuthorityEntity {
    const o = this.#scope(),
      actor = this.#execution(h),
      editor = this.#bindings()
    this.#read(work, h)
    trapSourceAbsent(editor, h)
    requireAuthorityNpcTrapUseAbsent(o.scripts, actor.sourcePath, o.actor, o.player, draft)
    work.checks.set('trapAbsent:' + key(h), () => {
      check(this.#execution(h) === actor, 'Trap allocation changed')
      trapSourceAbsent(editor, h)
      assertAuthorityNpcTrapUseAbsent(o.scripts, actor.sourcePath, o.actor, o.player)
    })
    return actor
  }
  /** Pure numeric4F0ED0 with the actual Source current-PC allocation and saved
   * draft RNG. at/currentAid are supplied only by Queue's private Work claim;
   * direct trusted-local use is not an independent Source step capability. */
  runFootstepLookup(
    input: Readonly<{ location: OriginalActorCollisionLocation; currentAid: number }>,
    draft: ScriptTransactionDraft,
  ): number {
    return this.#operation(draft, work => {
      const o = this.#scope(),
        d = data(input, ['location', 'currentAid']),
        at = location(d.location),
        aid = uint(d.currentAid),
        mover = this.#mover(),
        selected = this.#read(work, mover),
        pc = handleFor.call(o.references, o.player)
      check(
        selected.facts.type === 16 &&
          o.player.id === '0' &&
          o.player.sourcePath === '16086.json' &&
          o.player.base.type === 'Pc' &&
          o.player.base.prototype === 16086 &&
          pc,
        'actual selected Source NPC/current PC16086 required',
      )
      check(this.#execution(pc) === o.player, 'actual current PC allocation required')
      const player = this.#read(work, pc)
      check(player.facts.type === 15, 'actual current PC native type required')
      check(draft.randomProfile() === 'original-lcg15-v1', 'native saved LCG required')
      return lookupOriginalActorSound(
        {
          guard: action => draft.guard(action),
          objectType: id => {
            check(id === o.actor.sourcePath, 'another sound actor supplied')
            return selected.facts.type
          },
          currentPc: () => o.player.id,
          objectFlags: id => {
            check(id === o.player.id, 'another current PC supplied')
            return player.facts.baseFlags
          },
          currentAid: id => {
            check(id === o.actor.sourcePath, 'another sound AID supplied')
            return aid
          },
          location: id => {
            check(id === o.actor.sourcePath, 'another sound pose supplied')
            return at
          },
          terrainSoundType: tile => {
            covered.call(o.ground, { mapId: o.map.id!, location: [tile.high, tile.low] })
            return readOriginalRouteTerrainSoundType(o.terrain, o.map.id!, [tile.high, tile.low])
          },
          random: (minimum, maximum) => draft.random(minimum, maximum),
        },
        o.actor.sourcePath,
        7,
      )
    })
  }
  /**4305D0 center prefix: first actual ordered Trap only; the absent Use1
   * default still marks trapped. No-slip is closed; reached skill/slip refuses. */
  runCenterEffects(
    at: OriginalActorCollisionLocation,
    draft: ScriptTransactionDraft,
  ): Readonly<{ trapped: boolean; slipped: boolean }> {
    const facts = this.readSelectedRunFacts(draft)
    return this.#operation(draft, work => {
      const o = this.#scope(),
        point = location(at)
      let trapped = false
      if ((facts.spellFlags & 6) !== 0) return Object.freeze({ trapped: false, slipped: false })
      const q = this.#acquire(work, point, 0x20000)
      this.#finishQuery(q, () => {
        const h = handlesAuthorityStaticReferenceRouteQuery(this.#queries!, q)[0]
        if (!h) return
        const trap = this.#trapAbsent(work, h, draft)
        void invokeAuthorityNpcTrapUse(o.scripts, trap.sourcePath, o.actor, o.player, draft)
        trapped = true
      })
      if ((facts.critterFlags2 & 0x1000) !== 0) return Object.freeze({ trapped, slipped: false })
      covered.call(o.ground, { mapId: o.map.id!, location: [point.high, point.low] })
      if (readOriginalRouteTerrainSlippery(o.terrain, o.map.id!, [point.high, point.low]) === 0)
        return Object.freeze({ trapped, slipped: false })
      return fail('reached native slippery center requires actual NPC skill1 and435A90 fall owner')
    })
  }
  /**427110 ordinary branches, preserving near-end alive-target writes and
   * later Trap order. The eligible Trap leaf refuses
   * only when reached;425760 uses actual terrain/collision owners. */
  runNextTileInterrupt(
    input: Readonly<{
      location: OriginalActorCollisionLocation
      direction: number
      pathFlags: number
      index: number
      count: number
      slotFlags: number
      slot400Flags: number | null
    }>,
    draft: ScriptTransactionDraft,
  ): Readonly<{ interrupted: 0 | 1; blocker?: OriginalObjectHandle }> {
    return this.#operation(draft, (work, host) => {
      const d = data(input, ['location', 'direction', 'pathFlags', 'index', 'count', 'slotFlags', 'slot400Flags']),
        at = location(d.location),
        direction = uint(d.direction),
        flags = uint(d.pathFlags),
        index = uint(d.index),
        count = uint(d.count),
        slot = uint(d.slotFlags)
      check(direction < 8 && index <= 200 && count <= 200, 'actual bounded native path/cursor required')
      if (flags & 2) return Object.freeze({ interrupted: 0 })
      const next = host.locationInDirection(at, direction)
      if (next === null) return Object.freeze({ interrupted: 0 })
      if (count - 2 < index) {
        const q = this.#acquire(work, next, 0x18000),
          blocker = this.#finishQuery(q, () => {
            for (const h of host.handles(q)) {
              const row = this.#read(work, h)
              check(row.facts.type === 15 || row.facts.type === 16, 'critter query returned another native type')
              if (!host.isDead(h)) return h
            }
            return null
          })
        if (blocker !== null) return Object.freeze({ interrupted: 1, blocker })
      }
      if (slot & 0x400) {
        //425760:4257E0 writes collision flags only. Its second output/local
        // remains the explicit initialized0 passed to4D7110, not a fallback.
        const collisionFlags = uint(d.slot400Flags)
        check(collisionFlags <= 3, '4257E0 collision flags0..3 required')
        const o = this.#scope()
        covered.call(o.ground, { mapId: o.map.id!, location: [next.high, next.low] })
        if (readOriginalRouteTerrainBlocked(o.terrain, o.map.id!, [next.high, next.low], 0) !== 0)
          return Object.freeze({ interrupted: 1 })
        if (
          originalActorCollisionBlocked(
            { mover: this.#mover(), location: at, rotation: direction, flags: collisionFlags },
            host,
          ).blocked !== 0
        )
          return Object.freeze({ interrupted: 1 })
      } else check(d.slot400Flags === null, 'unused slot400 flags must be absent as null')
      if (index < count) {
        const q = this.#acquire(work, next, 0x20000)
        this.#finishQuery(q, () => {
          for (const h of host.handles(q)) {
            this.#read(work, h)
            if (originalActorObjectRestricts(this.#mover(), h, host) === 0) this.#trapAbsent(work, h, draft)
          }
        })
      }
      return Object.freeze({ interrupted: 0 })
    })
  }
  /** Required position in the actual common composer: immediately BEFORE Motion. */
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcRouteRead | undefined {
    check(!this.#reading && !this.#reviewing, 'route finalization is nonreentrant')
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    check(!work.sealed && work.phase === 'prepared', 'route finalizer replay')
    this.#review(work)
    work.sealed = true
    return AuthorityOriginalNpcRouteWorld.#receipt(new WeakRef(this), work.token)
  }
  static #receipt(
    owner: WeakRef<AuthorityOriginalNpcRouteWorld>,
    token: object,
  ): PreparedAuthorityOriginalNpcRouteRead {
    let terminal = false
    const step = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (terminal) {
        check(op === 'discard', 'route receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'route receipt owner expired')
      value.#phase(token, op)
      if (op === 'publish' || op === 'discard') terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #phase(
    token: object,
    op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    check(!this.#reading && !this.#reviewing, 'route phase is nonreentrant')
    this.#reviewing = true
    try {
      const work = this.#pending.get(token)
      check(work && work.sealed, 'route receipt expired')
      if (op === 'discard') {
        check(work.phase !== 'applied', 'undo applied route receipt first')
        if (work.phase === 'undone') return
        this.#release(work)
        return
      }
      if (op === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'route rollback replay')
        work.phase = 'undone'
        return
      }
      if (op === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'route is not reversible')
        this.#bindings()
        return
      }
      if (op === 'publish') {
        check(work.phase === 'applied', 'route was not applied')
        this.#bindings()
        this.#release(work)
        return
      }
      check(work.phase === 'prepared', 'route phase is not prepared')
      this.#review(work)
      if (op === 'apply') work.phase = 'applied'
    } finally {
      this.#reviewing = false
    }
  }
  #release(work: ReadSet): void {
    const errors: unknown[] = []
    for (const image of work.planning)
      try {
        image.dispose()
      } catch (error) {
        errors.push(error)
      }
    work.planning.length = 0
    this.#pending.delete(work.token)
    this.#drafts.delete(work.draft)
    work.rows.clear()
    work.buckets.clear()
    work.checks.clear()
    if (errors.length) throw new AggregateError(errors, 'Route planning cleanup failed')
  }
  assertCanDispose(): void {
    check(
      planningOwnerHas.call(disposalOwners, this) &&
        (planningOwnerHas.call(owners, this) || this.#disposed) &&
        !this.#registration &&
        !this.#reading &&
        !this.#reviewing &&
        this.#pending.size === 0,
      'finish route reads and outer rollback before disposal',
    )
  }
  dispose(): void {
    check(
      !this.#registration && !this.#reading && !this.#reviewing && this.#pending.size === 0,
      'finish route reads and outer rollback before disposal',
    )
    owners.delete(this)
    this.#planningServer = null
    this.#engine = null
    this.#queries?.dispose()
    this.#queries = null
    this.#geometry = null
    this.#editor = null
    this.#options = null
    this.#disposed = true
  }
}

const bindPlanningServer = AuthorityOriginalNpcRouteWorld.prototype.bindPlanningServer,
  planNativePath = AuthorityOriginalNpcRouteWorld.prototype.planNativePath,
  planningInstall = AuthorityOriginalNpcRouteWorld.prototype.assertPlanningInstall,
  bindGroundRewind = AuthorityOriginalNpcRouteWorld.prototype.bindPlanningGroundRewind
export function bindAuthorityOriginalNpcRoutePlanningServer(
  owner: AuthorityOriginalNpcRouteWorld,
  server: AuthorityServer,
): void {
  bindPlanningServer.call(owner, server)
}
export function planAuthorityOriginalNpcRouteNativePath(
  owner: AuthorityOriginalNpcRouteWorld,
  request: OriginalGreedyPathRequest,
  budget: OriginalNpcPlanningBudget,
  policy: OriginalNpcPlanningPolicy,
  draft: ScriptTransactionDraft,
): OriginalNpcPlanningSearchResult | undefined {
  return planNativePath.call(owner, request, budget, policy, draft)
}
export function assertAuthorityOriginalNpcRoutePlanningInstall(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
): void {
  planningInstall.call(owner, draft)
}
export function bindAuthorityOriginalNpcRoutePlanningGroundRewind(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
  prepared: PreparedSourceGroundOrder,
): void {
  bindGroundRewind.call(owner, draft, prepared)
}

// These declarations are safe imports for the genuine Queue. Capture only
// after this class is initialized; callers must not invoke during evaluation.
const capturedRoute_collision = AuthorityOriginalNpcRouteWorld.prototype.collision
export function readAuthorityOriginalNpcRouteCollision(
  owner: AuthorityOriginalNpcRouteWorld,
  input: Parameters<AuthorityOriginalNpcRouteWorld['collision']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['collision']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['collision']> {
  return capturedRoute_collision.call(owner, input, draft)
}
const capturedRoute_collisionBlocked = AuthorityOriginalNpcRouteWorld.prototype.collisionBlocked
export function readAuthorityOriginalNpcRouteCollisionBlocked(
  owner: AuthorityOriginalNpcRouteWorld,
  input: Parameters<AuthorityOriginalNpcRouteWorld['collisionBlocked']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['collisionBlocked']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['collisionBlocked']> {
  return capturedRoute_collisionBlocked.call(owner, input, draft)
}
const capturedRoute_adjacent = AuthorityOriginalNpcRouteWorld.prototype.adjacent
export function readAuthorityOriginalNpcRouteAdjacent(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['adjacent']>[0],
  direction: Parameters<AuthorityOriginalNpcRouteWorld['adjacent']>[1],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['adjacent']>[2],
): ReturnType<AuthorityOriginalNpcRouteWorld['adjacent']> {
  return capturedRoute_adjacent.call(owner, location, direction, draft)
}
const capturedRoute_terrainBlocked = AuthorityOriginalNpcRouteWorld.prototype.terrainBlocked
export function readAuthorityOriginalNpcRouteTerrainBlocked(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['terrainBlocked']>[0],
  ignore: Parameters<AuthorityOriginalNpcRouteWorld['terrainBlocked']>[1],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['terrainBlocked']>[2],
): ReturnType<AuthorityOriginalNpcRouteWorld['terrainBlocked']> {
  return capturedRoute_terrainBlocked.call(owner, location, ignore, draft)
}
const capturedRoute_terrainSlippery = AuthorityOriginalNpcRouteWorld.prototype.terrainSlippery
export function readAuthorityOriginalNpcRouteTerrainSlippery(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['terrainSlippery']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['terrainSlippery']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['terrainSlippery']> {
  return capturedRoute_terrainSlippery.call(owner, location, draft)
}
const capturedRoute_terrainSoundType = AuthorityOriginalNpcRouteWorld.prototype.terrainSoundType
export function readAuthorityOriginalNpcRouteTerrainSoundType(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['terrainSoundType']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['terrainSoundType']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['terrainSoundType']> {
  return capturedRoute_terrainSoundType.call(owner, location, draft)
}
const capturedRoute_firstRestriction = AuthorityOriginalNpcRouteWorld.prototype.firstRestriction
export function readAuthorityOriginalNpcRouteFirstRestriction(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['firstRestriction']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['firstRestriction']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['firstRestriction']> {
  return capturedRoute_firstRestriction.call(owner, location, draft)
}
const capturedRoute_objectRestricts = AuthorityOriginalNpcRouteWorld.prototype.objectRestricts
export function readAuthorityOriginalNpcRouteObjectRestricts(
  owner: AuthorityOriginalNpcRouteWorld,
  target: Parameters<AuthorityOriginalNpcRouteWorld['objectRestricts']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['objectRestricts']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['objectRestricts']> {
  return capturedRoute_objectRestricts.call(owner, target, draft)
}
const capturedRoute_firstSpecialRestriction = AuthorityOriginalNpcRouteWorld.prototype.firstSpecialRestriction
export function readAuthorityOriginalNpcRouteFirstSpecialRestriction(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['firstSpecialRestriction']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['firstSpecialRestriction']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['firstSpecialRestriction']> {
  return capturedRoute_firstSpecialRestriction.call(owner, location, draft)
}
const capturedRoute_destinationBlocked = AuthorityOriginalNpcRouteWorld.prototype.destinationBlocked
export function readAuthorityOriginalNpcRouteDestinationBlocked(
  owner: AuthorityOriginalNpcRouteWorld,
  location: Parameters<AuthorityOriginalNpcRouteWorld['destinationBlocked']>[0],
  draft: Parameters<AuthorityOriginalNpcRouteWorld['destinationBlocked']>[1],
): ReturnType<AuthorityOriginalNpcRouteWorld['destinationBlocked']> {
  return capturedRoute_destinationBlocked.call(owner, location, draft)
}
const capturedRoute_selectedObjectFlags = AuthorityOriginalNpcRouteWorld.prototype.selectedObjectFlags
export function readAuthorityOriginalNpcRouteSelectedObjectFlags(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: Parameters<AuthorityOriginalNpcRouteWorld['selectedObjectFlags']>[0],
): ReturnType<AuthorityOriginalNpcRouteWorld['selectedObjectFlags']> {
  return capturedRoute_selectedObjectFlags.call(owner, draft)
}
const capturedRoute_selectedSpellFlags = AuthorityOriginalNpcRouteWorld.prototype.selectedSpellFlags
export function readAuthorityOriginalNpcRouteSelectedSpellFlags(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: Parameters<AuthorityOriginalNpcRouteWorld['selectedSpellFlags']>[0],
): ReturnType<AuthorityOriginalNpcRouteWorld['selectedSpellFlags']> {
  return capturedRoute_selectedSpellFlags.call(owner, draft)
}
const capturedRoute_readSelectedRunFacts = AuthorityOriginalNpcRouteWorld.prototype.readSelectedRunFacts
export function readAuthorityOriginalNpcRouteSelectedRunFacts(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: Parameters<AuthorityOriginalNpcRouteWorld['readSelectedRunFacts']>[0],
): ReturnType<AuthorityOriginalNpcRouteWorld['readSelectedRunFacts']> {
  return capturedRoute_readSelectedRunFacts.call(owner, draft)
}
const capturedRoute_prepareFinalizedWorld = AuthorityOriginalNpcRouteWorld.prototype.prepareFinalizedWorld
export function prepareAuthorityOriginalNpcRouteFinalizedWorld(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: Parameters<AuthorityOriginalNpcRouteWorld['prepareFinalizedWorld']>[0],
): ReturnType<AuthorityOriginalNpcRouteWorld['prepareFinalizedWorld']> {
  return capturedRoute_prepareFinalizedWorld.call(owner, draft)
}

const runSceneryContext = AuthorityOriginalNpcRouteWorld.prototype.runSceneryContext,
  runNextTileInterrupt = AuthorityOriginalNpcRouteWorld.prototype.runNextTileInterrupt
export function readAuthorityOriginalNpcRouteRunSceneryContext(
  owner: AuthorityOriginalNpcRouteWorld,
  at: Parameters<AuthorityOriginalNpcRouteWorld['runSceneryContext']>[0],
  direction: number,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRouteWorld['runSceneryContext']> {
  return runSceneryContext.call(owner, at, direction, draft)
}
export function readAuthorityOriginalNpcRouteRunNextTileInterrupt(
  owner: AuthorityOriginalNpcRouteWorld,
  input: Parameters<AuthorityOriginalNpcRouteWorld['runNextTileInterrupt']>[0],
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRouteWorld['runNextTileInterrupt']> {
  return runNextTileInterrupt.call(owner, input, draft)
}

const capturedRoute_assertBindings = AuthorityOriginalNpcRouteWorld.prototype.assertBindings
/** Captured identity-only bridge; no World/provider/draft callback. */
export function assertAuthorityOriginalNpcRouteBindings(
  owner: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): void {
  capturedRoute_assertBindings.call(owner, expected)
}

const capturedRoute_runFootstepLookup = AuthorityOriginalNpcRouteWorld.prototype.runFootstepLookup,
  capturedRoute_runCenterEffects = AuthorityOriginalNpcRouteWorld.prototype.runCenterEffects
export function lookupAuthorityOriginalNpcRouteFootstep(
  owner: AuthorityOriginalNpcRouteWorld,
  input: Parameters<AuthorityOriginalNpcRouteWorld['runFootstepLookup']>[0],
  draft: ScriptTransactionDraft,
): number {
  return capturedRoute_runFootstepLookup.call(owner, input, draft)
}
export function runAuthorityOriginalNpcRouteCenterEffects(
  owner: AuthorityOriginalNpcRouteWorld,
  at: OriginalActorCollisionLocation,
  draft: ScriptTransactionDraft,
): Readonly<{ trapped: boolean; slipped: boolean }> {
  return capturedRoute_runCenterEffects.call(owner, at, draft)
}

const reserveRouteRegistration = AuthorityOriginalNpcRouteWorld.prototype.reserveRegistration
export function reserveAuthorityOriginalNpcRouteRegistration(
  owner: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): PreparedAuthorityOriginalNpcRouteRegistration {
  return reserveRouteRegistration.call(owner, expected)
}

const routeDisposePreflight = AuthorityOriginalNpcRouteWorld.prototype.assertCanDispose
export function assertAuthorityOriginalNpcRouteCanDispose(owner: AuthorityOriginalNpcRouteWorld): void {
  routeDisposePreflight.call(owner)
}

const tryAdjacentNativePath = AuthorityOriginalNpcRouteWorld.prototype.tryAdjacentNativePath
export function tryAuthorityOriginalNpcRouteAdjacentNativePath(
  owner: AuthorityOriginalNpcRouteWorld,
  request: OriginalGreedyPathRequest,
  draft: ScriptTransactionDraft,
): OriginalRunPlannerResult | null {
  return tryAdjacentNativePath.call(owner, request, draft)
}

const stationaryApply = Reflect.apply,
  assertStationaryDraft = AuthorityOriginalNpcRouteWorld.prototype.assertStationaryDraft
export function assertAuthorityOriginalNpcRouteStationaryDraft(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
): void {
  stationaryApply(assertStationaryDraft, owner, [draft])
}
const readStaticQueries = AuthorityOriginalNpcRouteWorld.prototype.readStaticQueries
export function readAuthorityOriginalNpcRouteStaticQueries(
  owner: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
): AuthorityStaticReferenceQueries {
  return stationaryApply(readStaticQueries, owner, [draft])
}

const routePickupNear = AuthorityOriginalNpcRouteWorld.prototype.pickupNear,
  pickupRouteApply = Reflect.apply
export function readAuthorityOriginalNpcRoutePickupNear(
  owner: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return pickupRouteApply(routePickupNear, owner, [permit, draft])
}

const reserveRouteRegistrationPrefix = AuthorityOriginalNpcRouteWorld.prototype.reserveRegistrationPrefix
export function reserveAuthorityOriginalNpcRouteRegistrationPrefix(
  owner: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
): PreparedAuthorityOriginalNpcRouteRegistration {
  return reserveRouteRegistrationPrefix.call(owner, expected, prefix, operation)
}

const routeRevisionDiagnostics = AuthorityOriginalNpcRouteWorld.prototype.readRevisionDiagnostics
export function readAuthorityOriginalNpcRouteRevisionDiagnostics(
  owner: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): OriginalNpcRouteRevisionCounters {
  return routeRevisionApply(routeRevisionDiagnostics, owner, [expected])
}
