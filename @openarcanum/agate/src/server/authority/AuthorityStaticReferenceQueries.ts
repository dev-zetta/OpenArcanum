// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import AuthorityRuntimeReferences, {
  canShareAuthorityRuntimeReferenceAllocationRevisionClose,
} from './AuthorityRuntimeReferences'
import { canShareAuthoritySourceGroundRoutePairingClose } from './AuthoritySourceGroundOrder'
import AuthoritySourceGroundOrder, {
  captureAuthoritySourceGroundRouteQuery,
  queryAuthoritySourceGroundRouteRows,
  queryAuthoritySourceGroundRouteRectangleRows,
  assertAuthoritySourceGroundRouteQuery,
  disposeAuthoritySourceGroundRouteQuery,
  withAuthoritySourceGroundRouteIdentityBorrow,
  type AuthoritySourceGroundRouteQuery,
} from './AuthoritySourceGroundOrder'
import type { OriginalPermanentIdLookupLocation } from './OriginalPermanentIdLookup'

/** Opaque acquired-query lifetime. Serialized/caller-created rows cannot mint
 * this token, and a returned handle does not grant an Entity allocation. */
export interface AuthorityStaticReferenceQuery {
  readonly profile: 'authority-static-reference-query-v1'
  readonly version: 1
}
/** Distinct finite Route read token; never a legacy global-query proof. */
export interface AuthorityStaticReferenceRouteQuery {
  readonly profile: 'authority-static-reference-route-query-v1'
  readonly version: 1
}
/** Invocation-owned physical read scope. It never exposes Ground's private cap
 * and is distinct from a materialized native query's selected members. */
export interface AuthorityStaticReferenceRouteScope {
  readonly profile: 'authority-static-reference-route-scope-v1'
  readonly version: 1
}
export interface AuthorityStaticReferenceQueryDiagnostics {
  readonly disposed: boolean
  readonly activeQueries: number
  readonly queriesCreated: number
  readonly queriesCleaned: number
  readonly sectorPins: number
}
export class AuthorityStaticReferenceQueryError extends Error {
  readonly code = 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY'
  constructor(detail: string) {
    super(`Authority static reference query: ${detail}`)
    this.name = 'AuthorityStaticReferenceQueryError'
  }
}
const fail = (detail: string): never => {
  throw new AuthorityStaticReferenceQueryError(detail)
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const MAX_QUERIES = 4096
function ownData(input: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)),
    'plain own query data required',
  )
  check(
    Reflect.ownKeys(input).every(key => typeof key === 'string' && (keys.includes(key) || optional.includes(key))),
    'unexpected query data fields',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of [...keys, ...optional.filter(key => Object.hasOwn(input, key))]) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key)
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'query fields must be own data')
    result[key] = descriptor.value
  }
  return result
}
function words(input: unknown): OriginalObjectHandle {
  const row = ownData(input, ['low', 'high'])
  check(uint(row.low) && uint(row.high), 'native LOCATION/handle words must be unsigned DWORDs')
  return Object.freeze({ low: row.low, high: row.high })
}
const keyOf = (handle: OriginalObjectHandle): string => `${handle.low}:${handle.high}`
interface QueryMember {
  readonly key: string
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
}
interface QueryState {
  readonly revision: object
  readonly members: ReadonlyMap<string, QueryMember>
  readonly handles: readonly OriginalObjectHandle[]
  readonly sector: string
}
interface RouteQueryState extends QueryState {
  readonly groundQuery: AuthoritySourceGroundRouteQuery
}
interface RouteScopeState {
  readonly revision: object
  readonly groundQuery: AuthoritySourceGroundRouteQuery
}
const routeApply = Reflect.apply,
  routeMapCtor = Map,
  routeMapHas = Map.prototype.has,
  routeMapGet = Map.prototype.get,
  routeMapSet = Map.prototype.set,
  routeMapDelete = Map.prototype.delete,
  routeMapClear = Map.prototype.clear,
  routeMapValues = Map.prototype.values,
  routeMapNext = Object.getPrototypeOf(new Map().values()).next,
  routeMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  routeOwnerHas = WeakMap.prototype.has,
  routeFreeze = Object.freeze,
  routeDefine = Object.defineProperty,
  routeOwn = Object.getOwnPropertyDescriptor,
  routeHasOwn = Object.hasOwn
function routeCount(map: Map<AuthorityStaticReferenceRouteQuery, RouteQueryState>): number {
  return routeApply(routeMapSize, map, []) as number
}

interface Scope {
  readonly references: AuthorityRuntimeReferences
  readonly order: AuthoritySourceGroundOrder
  readonly assertOrderReferences: (references: AuthorityRuntimeReferences) => void
  readonly currentMap?: () => string
}
const owners = new WeakMap<object, (references: AuthorityRuntimeReferences) => void>()
/** Genuine constructor/private-scope review. instanceof and a shadowed public
 * method cannot mint a query owner for native global-cache lookup. */
export function assertAuthorityStaticReferenceQueries(
  value: unknown,
  references: AuthorityRuntimeReferences,
): asserts value is AuthorityStaticReferenceQueries {
  check(value && typeof value === 'object' && !types.isProxy(value), 'genuine static query owner required')
  const assert = owners.get(value)
  check(assert, 'genuine static query owner required')
  assert(references)
}

/** The locked loaded-list branch of004407C0 for notification recovery3FFFF,
 * positional fallback2000B, spell traversal3/3801F and the exact admitted route
 * Wall1/Portal2/critter18000 queries. Source arrays
 * and operation journals have already established these exact loaded buckets.
 * This is not a cache-miss loader, Find enumeration, eviction implementation,
 * or a current-roster-to-spatial-list conversion.
 *
 * Native query construction snapshots matching linked handles while retaining
 * a sector lock;004410E0 frees its nodes, unlocks the saved sector and decrements
 * the query count. Here detached scalar arrays and opaque query tokens model
 * that acquired lifetime over the admitted already-loaded region. A covered
 * empty bucket still acquires one sector. Unsupported/out-of-bounds requests
 * reject before token creation: native warning/early-return counter underflow
 * outside this admission is not reproduced. Diagnostic counts therefore count
 * successfully materialized queries, not arbitrary native global storage.
 */
export default class AuthorityStaticReferenceQueries {
  #scope: Scope | null
  readonly #queries = new Map<AuthorityStaticReferenceQuery, QueryState>()
  readonly #pins = new Map<string, number>()
  readonly #routeQueries = new routeMapCtor<AuthorityStaticReferenceRouteQuery, RouteQueryState>()
  readonly #routeScopes = new routeMapCtor<AuthorityStaticReferenceRouteScope, RouteScopeState>()
  #routeCapturing = false
  readonly #pairingFunction: unknown
  readonly #pairingCallback: (references: AuthorityRuntimeReferences) => void
  #routePairingShared = 0
  #routePairingFallback = 0
  #routePairingFaults = 0
  #created = 0
  #cleaned = 0
  constructor(input: {
    readonly references: AuthorityRuntimeReferences
    readonly order: AuthoritySourceGroundOrder
    /** A trusted canonical map selector for loaded-list consumers that do not
     * need a native MapList word. Numeric saved-ID recovery stays in References. */
    readonly currentMap?: () => string
  }) {
    const options = ownData(input, ['references', 'order'], ['currentMap'])
    check(
      !types.isProxy(options.references) &&
        options.references instanceof AuthorityRuntimeReferences &&
        !types.isProxy(options.order) &&
        options.order instanceof AuthoritySourceGroundOrder,
      'genuine reference and source-order services required',
    )
    check(
      options.currentMap === undefined ||
        (typeof options.currentMap === 'function' &&
          !types.isProxy(options.currentMap) &&
          !types.isAsyncFunction(options.currentMap) &&
          !types.isGeneratorFunction(options.currentMap)),
      'synchronous current-map selector required',
    )
    // Resolve the genuine prototype function lazily here, after module
    // initialization. Invoking it reaches Ground's actual private #live even
    // if a caller shadows the public method on a prototype-shaped fake.
    const assertOrder = AuthoritySourceGroundOrder.prototype.assertReferences,
      order = options.order,
      references = options.references,
      assertOrderReferences = (value: AuthorityRuntimeReferences) => Reflect.apply(assertOrder, order, [value])
    assertOrderReferences(references)
    this.#pairingFunction = assertOrder
    this.#pairingCallback = assertOrderReferences
    this.#scope = {
      references,
      order,
      assertOrderReferences,
      currentMap: options.currentMap as (() => string) | undefined,
    }
    owners.set(this, value => this.#assertReferences(value))
  }
  #live(): Scope {
    check(this.#scope, 'disposed static reference queries')
    return this.#scope
  }
  /** Pairing is independent of the current-map getter, because004E50E0's valid
   * global cache hit must return before any editor or map gate. */
  #assertReferences(references: AuthorityRuntimeReferences): void {
    const scope = this.#live()
    check(references === scope.references, 'query service belongs to different runtime references')
    scope.assertOrderReferences(references)
  }
  assertReferences(references: AuthorityRuntimeReferences): void {
    this.#assertReferences(references)
  }
  queryLocation(
    input: OriginalPermanentIdLookupLocation,
    mask: 0x3ffff | 0x2000b | 1 | 2 | 3 | 0x3801f | 8 | 0x20000 | 0x18000 | 0x1800c,
  ): AuthorityStaticReferenceQuery {
    const location = words(input),
      scope = this.#live()
    check(
      mask === 0x3ffff ||
        mask === 0x2000b ||
        mask === 1 ||
        mask === 2 ||
        mask === 3 ||
        mask === 0x3801f ||
        mask === 8 ||
        mask === 0x20000 ||
        mask === 0x18000 ||
        mask === 0x1800c,
      'only proved locked query masks are admitted',
    )
    this.#assertReferences(scope.references)
    check(
      this.#queries.size +
        routeCount(this.#routeQueries) +
        (routeApply(routeMapSize, this.#routeScopes, []) as number) <
        MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
      'modern active-query admission limit exceeded',
    )
    const mapId = scope.currentMap ? scope.currentMap() : scope.references.currentNativeMap().mapId
    check(typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024, 'canonical current map is unavailable')
    // Original LOCATION[x,y] becomes runtime[y,x] exactly once.
    const tile = { mapId, location: Object.freeze([location.high, location.low]) as readonly [number, number] }
    scope.order.assertCovered(tile)
    const revision = scope.references.allocationRevision(),
      rows = scope.order.queryLoadedRows(tile, mask, 3)
    check(scope.references.allocationRevision() === revision, 'allocation table changed during query materialization')
    const members = new Map(
        rows.map(row => [
          keyOf(row.handle),
          Object.freeze({ key: row.key, incarnation: row.incarnation, handle: words(row.handle) }),
        ]),
      ),
      handles = Object.freeze([...members.values()].map(row => row.handle)),
      sector = `${mapId}:${Math.floor(location.high / 64)},${Math.floor(location.low / 64)}`,
      token: AuthorityStaticReferenceQuery = Object.freeze({
        profile: 'authority-static-reference-query-v1',
        version: 1,
      })
    check(
      routeApply(routeMapSize, this.#queries, []) +
        routeCount(this.#routeQueries) +
        (routeApply(routeMapSize, this.#routeScopes, []) as number) <
        MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
      'modern active-query admission changed during legacy materialization',
    )
    this.#queries.set(token, { revision, members, handles, sector })
    this.#pins.set(sector, (this.#pins.get(sector) ?? 0) + 1)
    this.#created++
    return token
  }
  /** Metadata-only authorization for Ground's distinct read-only capture. */
  assertRouteCapture(ground: AuthoritySourceGroundOrder, references: AuthorityRuntimeReferences): void {
    const scope = this.#live()
    check(
      scope.order === ground && scope.references === references && this.#routeCapturing,
      'no actual same-world read-purpose capture is active',
    )
  }
  queryRouteLocation(
    input: OriginalPermanentIdLookupLocation,
    mask: 1 | 2 | 3 | 0x3801f | 8 | 0x20000 | 0x18000 | 0x1800c,
  ): AuthorityStaticReferenceRouteQuery {
    const scope = this.#live()
    check(!this.#routeCapturing, 'Route cap capture is nonreentrant')
    check(
      mask === 1 ||
        mask === 2 ||
        mask === 3 ||
        mask === 0x3801f ||
        mask === 8 ||
        mask === 0x20000 ||
        mask === 0x18000 ||
        mask === 0x1800c,
      'only finite Route masks are admitted',
    )
    check(
      routeApply(routeMapSize, this.#queries, []) +
        routeCount(this.#routeQueries) +
        (routeApply(routeMapSize, this.#routeScopes, []) as number) <
        MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
      'modern active-query admission limit exceeded',
    )
    let captured: AuthoritySourceGroundRouteQuery | undefined
    try {
      // No map selector, full Source or allocation provider runs before this
      // genuine passive whole-world DATA baseline exists.
      this.#routeCapturing = true
      try {
        captured = captureAuthoritySourceGroundRouteQuery(scope.order, this)
      } finally {
        this.#routeCapturing = false
      }
      this.#routeFence(captured, () => this.#assertReferences(scope.references))
      const at = this.#routeProviderAfter(captured, scope, () => words(input)),
        mapId = this.#routeProviderAfter(captured, scope, () =>
          scope.currentMap ? scope.currentMap() : scope.references.currentNativeMap().mapId,
        )
      check(
        typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024,
        'canonical current map is unavailable',
      )
      const tile = routeFreeze({ mapId, location: routeFreeze([at.high, at.low]) as readonly [number, number] }),
        revision = this.#routeFence(captured, () => scope.references.allocationRevision()),
        rows = this.#routeGroundRows(captured, scope, tile, mask),
        after = this.#routeProviderAfter(captured, scope, () => scope.references.allocationRevision())
      check(after === revision, 'allocation table changed during Route query materialization')
      const members = new routeMapCtor<string, QueryMember>(),
        list: OriginalObjectHandle[] = []
      for (let index = 0; index < rows.length; index++) {
        const row = rows[index]!,
          h = routeFreeze({ low: row.handle.low, high: row.handle.high }),
          key = keyOf(h)
        check(!routeApply(routeMapHas, members, [key]), 'duplicate materialized Route handle')
        routeApply(routeMapSet, members, [key, routeFreeze({ key: row.key, incarnation: row.incarnation, handle: h })])
        routeDefine(list, index, {
          __proto__: null,
          value: h,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
      }
      const sector = mapId + ':' + Math.floor(at.high / 64) + ',' + Math.floor(at.low / 64),
        token: AuthorityStaticReferenceRouteQuery = routeFreeze({
          profile: 'authority-static-reference-route-query-v1',
          version: 1,
        })
      assertAuthoritySourceGroundRouteQuery(scope.order, captured)
      check(this.#scope === scope, 'Static query scope ended before token installation')
      check(
        routeApply(routeMapSize, this.#queries, []) +
          routeCount(this.#routeQueries) +
          (routeApply(routeMapSize, this.#routeScopes, []) as number) <
          MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
        'modern active-query admission changed during materialization',
      )
      routeApply(routeMapSet, this.#routeQueries, [
        token,
        { revision, members, handles: routeFreeze(list), sector, groundQuery: captured },
      ])
      routeApply(routeMapSet, this.#pins, [
        sector,
        ((routeApply(routeMapGet, this.#pins, [sector]) as number | undefined) ?? 0) + 1,
      ])
      this.#created++
      return token
    } catch (error) {
      this.#routeCapturing = false
      if (captured)
        try {
          disposeAuthoritySourceGroundRouteQuery(scope.order, captured)
        } catch (cleanup) {
          throw new AggregateError([error, cleanup], 'Route query materialization and cleanup failed')
        }
      throw error
    }
  }
  /** Capture a passive invocation scope through the genuine defining-owner
   * bracket. No caller receives a Ground token or can mint capture authority. */
  captureRouteScope(): AuthorityStaticReferenceRouteScope {
    const scope = this.#live()
    check(!this.#routeCapturing, 'Route scope capture is nonreentrant')
    check(
      routeApply(routeMapSize, this.#queries, []) +
        routeCount(this.#routeQueries) +
        (routeApply(routeMapSize, this.#routeScopes, []) as number) <
        MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
      'modern active-query admission limit exceeded',
    )
    let captured: AuthoritySourceGroundRouteQuery | undefined
    try {
      this.#routeCapturing = true
      try {
        captured = captureAuthoritySourceGroundRouteQuery(scope.order, this)
      } finally {
        this.#routeCapturing = false
      }
      this.#routeFence(captured, () => this.#assertReferences(scope.references))
      const revision = this.#routeProviderAfter(captured, scope, () => scope.references.allocationRevision())
      check(this.#scope === scope, 'Static query scope ended during capture')
      check(
        routeApply(routeMapSize, this.#queries, []) +
          routeCount(this.#routeQueries) +
          (routeApply(routeMapSize, this.#routeScopes, []) as number) <
          MAX_QUERIES && this.#created < Number.MAX_SAFE_INTEGER,
        'modern active-query admission changed during scope capture',
      )
      const token: AuthorityStaticReferenceRouteScope = routeFreeze({
        profile: 'authority-static-reference-route-scope-v1',
        version: 1,
      })
      routeApply(routeMapSet, this.#routeScopes, [token, { revision, groundQuery: captured }])
      this.#created++
      return token
    } catch (error) {
      this.#routeCapturing = false
      if (captured)
        try {
          disposeAuthoritySourceGroundRouteQuery(scope.order, captured)
        } catch (cleanup) {
          throw new AggregateError([error, cleanup], 'Route scope capture and cleanup failed')
        }
      throw error
    }
  }
  #routeScope(token: AuthorityStaticReferenceRouteScope): Readonly<{ scope: Scope; state: RouteScopeState }> {
    const scope = this.#live(),
      state = routeApply(routeMapGet, this.#routeScopes, [token]) as RouteScopeState | undefined
    check(state, 'foreign, disposed or forged Route read scope')
    this.#routePairingFence(state.groundQuery, scope)
    const revision = this.#routeRevisionAfterPairing(state.groundQuery, scope)
    check(revision === state.revision, 'Route scope allocation table was superseded')
    return { scope, state }
  }
  /** Scope-owned metadata borrowing only, never a current-world verdict. */
  withRouteScopeIdentityBorrow<T>(token: AuthorityStaticReferenceRouteScope, body: () => T): T {
    const scope = this.#live(),
      state = routeApply(routeMapGet, this.#routeScopes, [token]) as RouteScopeState | undefined
    check(state, 'foreign, disposed or forged Route identity scope')
    return withAuthoritySourceGroundRouteIdentityBorrow(scope.order, state.groundQuery, body)
  }
  assertRouteScope(token: AuthorityStaticReferenceRouteScope): void {
    this.#routeScope(token)
  }
  routeScopeRows(
    token: AuthorityStaticReferenceRouteScope,
    input: OriginalPermanentIdLookupLocation,
    mask: 1 | 2 | 3 | 4 | 8 | 0x3801f | 0x20000 | 0x18000 | 0x1800c | 0x7fe0 | 0x10000,
  ): ReturnType<typeof queryAuthoritySourceGroundRouteRows> {
    const { scope, state } = this.#routeScope(token)
    check(
      mask === 1 ||
        mask === 2 ||
        mask === 3 ||
        mask === 4 ||
        mask === 8 ||
        mask === 0x3801f ||
        mask === 0x20000 ||
        mask === 0x18000 ||
        mask === 0x1800c ||
        mask === 0x7fe0 ||
        mask === 0x10000,
      'only finite Route read-scope masks are admitted',
    )
    const at = this.#routeProviderAfter(state.groundQuery, scope, () => words(input)),
      mapId = this.#routeProviderAfter(state.groundQuery, scope, () =>
        scope.currentMap ? scope.currentMap() : scope.references.currentNativeMap().mapId,
      )
    check(typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024, 'canonical current map is unavailable')
    const tile = routeFreeze({ mapId, location: routeFreeze([at.high, at.low]) as readonly [number, number] }),
      rows = this.#routeGroundRows(state.groundQuery, scope, tile, mask),
      after = this.#routeProviderAfter(state.groundQuery, scope, () => scope.references.allocationRevision())
    check(after === state.revision, 'allocation table changed during scoped Route materialization')
    return rows
  }
  /** One bounded native query; the Ground owner retains all nonempty-cell
   * providers while its empty-cell traversal contains no semantic callbacks. */
  routeScopeRectangleRows(
    token: AuthorityStaticReferenceRouteScope,
    firstInput: OriginalPermanentIdLookupLocation,
    lastInput: OriginalPermanentIdLookupLocation,
    mask: 1 | 2 | 3 | 4 | 8 | 0x3801f | 0x20000 | 0x18000 | 0x1800c | 0x7fe0 | 0x10000,
  ): ReturnType<typeof queryAuthoritySourceGroundRouteRectangleRows> {
    const { scope, state } = this.#routeScope(token)
    check(
      mask === 1 ||
        mask === 2 ||
        mask === 3 ||
        mask === 4 ||
        mask === 8 ||
        mask === 0x3801f ||
        mask === 0x20000 ||
        mask === 0x18000 ||
        mask === 0x1800c ||
        mask === 0x7fe0 ||
        mask === 0x10000,
      'only finite Route read-scope masks are admitted',
    )
    const first = this.#routeProviderAfter(state.groundQuery, scope, () => words(firstInput)),
      last = this.#routeProviderAfter(state.groundQuery, scope, () => words(lastInput)),
      mapId = this.#routeProviderAfter(state.groundQuery, scope, () =>
        scope.currentMap ? scope.currentMap() : scope.references.currentNativeMap().mapId,
      )
    check(typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024, 'canonical current map is unavailable')
    const from = routeFreeze({ mapId, location: routeFreeze([first.high, first.low]) as readonly [number, number] }),
      to = routeFreeze({ mapId, location: routeFreeze([last.high, last.low]) as readonly [number, number] }),
      rows = this.#routeGroundRectangleRows(state.groundQuery, scope, from, to, mask),
      after = this.#routeProviderAfter(state.groundQuery, scope, () => scope.references.allocationRevision())
    check(after === state.revision, 'allocation table changed during scoped Route rectangle materialization')
    return rows
  }
  /** Metadata-only teardown also succeeds after a provider or world refusal.
   * A foreign token grants no cleanup access to another owner's private cap. */
  disposeRouteScope(token: AuthorityStaticReferenceRouteScope): void {
    const state = routeApply(routeMapGet, this.#routeScopes, [token]) as RouteScopeState | undefined
    if (!state) return
    routeApply(routeMapDelete, this.#routeScopes, [token])
    this.#cleaned++
    const scope = this.#scope
    if (scope) disposeAuthoritySourceGroundRouteQuery(scope.order, state.groundQuery)
  }
  /** A selected allocation review may execute real binding providers. Keep the
   * passive global pose fence on both sides, including exceptional returns. */
  #routeFence<T>(query: AuthoritySourceGroundRouteQuery, body: () => T): T {
    const scope = this.#live()
    assertAuthoritySourceGroundRouteQuery(scope.order, query)
    return this.#routeProviderAfter(query, scope, body)
  }
  /** Keep the real pairing/#live call. Its successful no-callback path can
   * share the opening proof; unknown topology and ALL faults keep old closes. */
  #routePairingFence(query: AuthoritySourceGroundRouteQuery, scope: Scope): void {
    // currentMap is invoked as a method, so its receiver Scope may escape.
    // Mutable Scope data cannot authenticate its own original callback.
    const order = routeOwn(scope, 'order'),
      references = routeOwn(scope, 'references'),
      callback = routeOwn(scope, 'assertOrderReferences')
    // Latch before opening: an escaped Ground.manager getter can execute at
    // its closing cohort leaf and restore its own DATA after mutating a pose.
    const shared =
      !!order &&
      routeHasOwn(order, 'value') &&
      !!references &&
      routeHasOwn(references, 'value') &&
      !!callback &&
      routeHasOwn(callback, 'value') &&
      callback.value === this.#pairingCallback &&
      canShareAuthoritySourceGroundRoutePairingClose(order.value, query, references.value, this.#pairingFunction)
    assertAuthoritySourceGroundRouteQuery(scope.order, query)
    if (!shared) {
      if (this.#routePairingFallback < 0x1fffffffffffff) this.#routePairingFallback++
      this.#routeProviderAfter(query, scope, () => this.#assertReferences(scope.references))
      return
    }
    try {
      this.#assertReferences(scope.references)
    } catch (error) {
      if (this.#routePairingFaults < 0x1fffffffffffff) this.#routePairingFaults++
      // Do not enter routeProviderAfter again: an error constructor can have
      // ended Static's lifetime. Both old independent closing attempts remain.
      const errors: unknown[] = [],
        append = (value: unknown) =>
          routeDefine(errors, errors.length, {
            __proto__: null,
            value,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
      append(error)
      try {
        assertAuthoritySourceGroundRouteQuery(scope.order, query)
      } catch (closing) {
        append(closing)
      }
      try {
        check(this.#scope === scope, 'Static query scope ended during provider')
      } catch (closing) {
        append(closing)
      }
      if (errors.length === 1) throw errors[0]
      throw new AggregateError(errors, 'Route provider or closing lifetime/pose review failed')
    }
    check(this.#scope === scope, 'Static query scope ended during provider')
    if (this.#routePairingShared < 0x1fffffffffffff) this.#routePairingShared++
  }
  routePairingDiagnostics(): Readonly<{ shared: number; fallback: number; faults: number }> {
    return routeFreeze({
      shared: this.#routePairingShared,
      fallback: this.#routePairingFallback,
      faults: this.#routePairingFaults,
    })
  }
  #routeRevisionShared = 0
  #routeRevisionFallback = 0
  #routeRevisionFaults = 0
  /** The preceding pairing operation already owns a fresh passive Ground
   * close. Only exact ordinary defining-owner revision dispatch can share it;
   * it still runs once, and every failure retains both independent closes. */
  #routeRevisionAfterPairing(query: AuthoritySourceGroundRouteQuery, scope: Scope): object {
    const references = routeOwn(scope, 'references')
    if (
      !references ||
      !routeHasOwn(references, 'value') ||
      !canShareAuthorityRuntimeReferenceAllocationRevisionClose(references.value)
    ) {
      if (this.#routeRevisionFallback < 0x1fffffffffffff) this.#routeRevisionFallback++
      return this.#routeProviderAfter(query, scope, () => scope.references.allocationRevision())
    }
    let value: object
    try {
      value = scope.references.allocationRevision()
    } catch (primary) {
      if (this.#routeRevisionFaults < 0x1fffffffffffff) this.#routeRevisionFaults++
      const errors: unknown[] = [],
        append = (error: unknown) =>
          routeDefine(errors, errors.length, {
            __proto__: null,
            value: error,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
      append(primary)
      try {
        assertAuthoritySourceGroundRouteQuery(scope.order, query)
      } catch (error) {
        append(error)
      }
      try {
        check(this.#scope === scope, 'Static query scope ended during provider')
      } catch (error) {
        append(error)
      }
      if (errors.length === 1) throw errors[0]
      throw new AggregateError(errors, 'Route provider or closing lifetime/pose review failed')
    }
    check(this.#scope === scope, 'Static query scope ended during provider')
    if (this.#routeRevisionShared < 0x1fffffffffffff) this.#routeRevisionShared++
    return value
  }
  routeRevisionDiagnostics(): Readonly<{ shared: number; fallback: number; faults: number }> {
    return routeFreeze({
      shared: this.#routeRevisionShared,
      fallback: this.#routeRevisionFallback,
      faults: this.#routeRevisionFaults,
    })
  }
  /** Only fixed synchronous sequences share the preceding fresh boundary.
   * No provider, returned DTO read or other external dispatch may lie in a gap. */
  #routeProviderAfter<T>(query: AuthoritySourceGroundRouteQuery, scope: Scope, body: () => T): T {
    check(this.#scope === scope, 'Static query scope ended before provider')
    let value: T | undefined,
      failed = false,
      primary: unknown
    try {
      value = body()
    } catch (error) {
      failed = true
      primary = error
    }
    // Ground does not own Static's lifetime. Attempt BOTH closing reviews,
    // even when the provider or passive Ground fence throws.
    let groundFailed = false,
      groundError: unknown,
      staticFailed = false,
      staticError: unknown
    try {
      assertAuthoritySourceGroundRouteQuery(scope.order, query)
    } catch (error) {
      groundFailed = true
      groundError = error
    }
    try {
      check(this.#scope === scope, 'Static query scope ended during provider')
    } catch (error) {
      staticFailed = true
      staticError = error
    }
    if (!failed && !groundFailed && !staticFailed) return value!
    // The successful bracket needs no retained error list or append closure.
    // Failure bits distinguish an actual thrown undefined from a successful read.
    const errors: unknown[] = [],
      append = (error: unknown) =>
        routeDefine(errors, errors.length, {
          __proto__: null,
          value: error,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
    if (failed) append(primary)
    if (groundFailed) append(groundError)
    if (staticFailed) append(staticError)
    if (errors.length === 1) throw errors[0]
    throw new AggregateError(errors, 'Route provider or closing lifetime/pose review failed')
  }
  /** This exact captured Ground call owns fresh Raw entry and successful exit.
   * On ANY throw, keep our independent Raw and Static closing attempts: Ground
   * can fail in ordering/coverage outside its inner observed providers. */
  #routeGroundRows(
    query: AuthoritySourceGroundRouteQuery,
    scope: Scope,
    tile: Parameters<typeof queryAuthoritySourceGroundRouteRows>[2],
    mask: Parameters<typeof queryAuthoritySourceGroundRouteRows>[3],
  ): ReturnType<typeof queryAuthoritySourceGroundRouteRows> {
    check(this.#scope === scope, 'Static query scope ended before provider')
    let value: ReturnType<typeof queryAuthoritySourceGroundRouteRows> | undefined,
      failed = false,
      primary: unknown
    try {
      value = queryAuthoritySourceGroundRouteRows(scope.order, query, tile, mask)
    } catch (error) {
      failed = true
      primary = error
    }
    if (!failed) {
      check(this.#scope === scope, 'Static query scope ended during provider')
      return value!
    }
    const errors: unknown[] = [],
      append = (error: unknown) =>
        routeDefine(errors, errors.length, {
          __proto__: null,
          value: error,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
    append(primary)
    try {
      assertAuthoritySourceGroundRouteQuery(scope.order, query)
    } catch (error) {
      append(error)
    }
    try {
      check(this.#scope === scope, 'Static query scope ended during provider')
    } catch (error) {
      append(error)
    }
    if (errors.length === 1) throw errors[0]
    throw new AggregateError(errors, 'Route provider or closing lifetime/pose review failed')
  }
  #routeGroundRectangleRows(
    query: AuthoritySourceGroundRouteQuery,
    scope: Scope,
    first: Parameters<typeof queryAuthoritySourceGroundRouteRectangleRows>[2],
    last: Parameters<typeof queryAuthoritySourceGroundRouteRectangleRows>[3],
    mask: Parameters<typeof queryAuthoritySourceGroundRouteRectangleRows>[4],
  ): ReturnType<typeof queryAuthoritySourceGroundRouteRectangleRows> {
    check(this.#scope === scope, 'Static query scope ended before provider')
    let value: ReturnType<typeof queryAuthoritySourceGroundRouteRectangleRows> | undefined,
      failed = false,
      primary: unknown
    try {
      value = queryAuthoritySourceGroundRouteRectangleRows(scope.order, query, first, last, mask)
    } catch (error) {
      failed = true
      primary = error
    }
    if (!failed) {
      check(this.#scope === scope, 'Static query scope ended during provider')
      return value!
    }
    const errors: unknown[] = [],
      append = (error: unknown) =>
        routeDefine(errors, errors.length, {
          __proto__: null,
          value: error,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
    append(primary)
    try {
      assertAuthoritySourceGroundRouteQuery(scope.order, query)
    } catch (error) {
      append(error)
    }
    try {
      check(this.#scope === scope, 'Static query scope ended during provider')
    } catch (error) {
      append(error)
    }
    if (errors.length === 1) throw errors[0]
    throw new AggregateError(errors, 'Route rectangle provider or closing lifetime/pose review failed')
  }
  routeHandles(token: AuthorityStaticReferenceRouteQuery): readonly OriginalObjectHandle[] {
    const scope = this.#live(),
      state = routeApply(routeMapGet, this.#routeQueries, [token]) as RouteQueryState | undefined
    check(state, 'foreign, cleaned or forged Route query token')
    this.#routeFence(state.groundQuery, () => this.#assertReferences(scope.references))
    const revision = this.#routeProviderAfter(state.groundQuery, scope, () => scope.references.allocationRevision())
    check(revision === state.revision, 'materialized Route allocation table was superseded')
    const iterator = routeApply(routeMapValues, state.members, [])
    for (;;) {
      const next = routeApply(routeMapNext, iterator, []) as IteratorResult<QueryMember, undefined>
      if (next.done) break
      const member = next.value
      const current = this.#routeFence(state.groundQuery, () => scope.references.allocationRow(member.handle))
      check(
        current &&
          current.row.active &&
          current.row.key === member.key &&
          current.row.incarnation === member.incarnation,
        'materialized Route allocation expired',
      )
    }
    assertAuthoritySourceGroundRouteQuery(scope.order, state.groundQuery)
    return state.handles
  }
  cleanupRouteQuery(token: AuthorityStaticReferenceRouteQuery): void {
    const scope = this.#live(),
      state = routeApply(routeMapGet, this.#routeQueries, [token]) as RouteQueryState | undefined
    check(state, 'foreign, cleaned or forged Route query token')
    const pins = routeApply(routeMapGet, this.#pins, [state.sector]) as number | undefined
    check(pins && pins > 0, 'query sector pin bookkeeping changed')
    // Release the actual acquired cap even after a provider/map/allocation
    // failure; cleanup never turns a stale token into fresh read authority.
    disposeAuthoritySourceGroundRouteQuery(scope.order, state.groundQuery)
    routeApply(routeMapDelete, this.#routeQueries, [token])
    if (pins === 1) routeApply(routeMapDelete, this.#pins, [state.sector])
    else routeApply(routeMapSet, this.#pins, [state.sector, pins - 1])
    this.#cleaned++
  }
  #query(token: AuthorityStaticReferenceQuery, review: boolean): QueryState {
    const scope = this.#live(),
      state = this.#queries.get(token)
    check(state, 'foreign, cleaned or forged query token')
    if (review) {
      this.#assertReferences(scope.references)
      check(
        scope.references.allocationRevision() === state.revision,
        'materialized query allocation table was superseded',
      )
      for (const member of state.members.values()) {
        const current = scope.references.allocationRow(member.handle)
        check(
          current &&
            current.row.active &&
            current.row.key === member.key &&
            current.row.incarnation === member.incarnation,
          'materialized query allocation expired',
        )
      }
    }
    return state
  }
  acquiredSectorCount(token: AuthorityStaticReferenceQuery): number {
    this.#query(token, false)
    return 1
  }
  handles(token: AuthorityStaticReferenceQuery): readonly OriginalObjectHandle[] {
    return this.#query(token, true).handles
  }
  readTemporaryId(input: OriginalObjectHandle): number {
    const handle = words(input),
      scope = this.#live(),
      key = keyOf(handle)
    let admitted: QueryMember | null = null
    for (const query of this.#queries.values()) {
      const member = query.members.get(key)
      if (!member) continue
      this.#assertReferences(scope.references)
      check(
        scope.references.allocationRevision() === query.revision,
        'materialized query allocation table was superseded',
      )
      admitted = member
      break
    }
    check(admitted, 'TEMP_ID read requires a live materialized query member')
    const current = scope.references.allocationRow(handle)
    check(
      current &&
        current.row.active &&
        current.row.key === admitted.key &&
        current.row.incarnation === admitted.incarnation,
      'materialized query allocation expired',
    )
    const temporaryId = scope.references.objectState(handle).temporaryId
    check(sint(temporaryId), 'query member has no genuine TEMP_ID history')
    return temporaryId
  }
  flags(input: OriginalObjectHandle): number {
    const handle = words(input),
      scope = this.#live()
    this.#assertReferences(scope.references)
    // read() reviews allocation/pose/source facts. Its metadata-only result is
    // deliberately not resolved into an Entity execution capability.
    return scope.order.read(handle).facts.baseFlags
  }
  cleanupQuery(token: AuthorityStaticReferenceQuery): void {
    // Do not consult the current allocation table/map here: a query acquired
    // before a superseding registration must still release its own nodes/pin.
    const state = this.#query(token, false),
      pins = this.#pins.get(state.sector)
    check(pins && pins > 0, 'query sector pin bookkeeping changed')
    this.#queries.delete(token)
    if (pins === 1) this.#pins.delete(state.sector)
    else this.#pins.set(state.sector, pins - 1)
    this.#cleaned++
  }
  diagnostics(): AuthorityStaticReferenceQueryDiagnostics {
    let pins = 0
    const iterator = routeApply(routeMapValues, this.#pins, [])
    for (;;) {
      const next = routeApply(routeMapNext, iterator, []) as IteratorResult<number, undefined>
      if (next.done) break
      pins += next.value
    }
    return routeFreeze({
      disposed: this.#scope === null,
      activeQueries:
        (routeApply(routeMapSize, this.#queries, []) as number) +
        routeCount(this.#routeQueries) +
        (routeApply(routeMapSize, this.#routeScopes, []) as number),
      queriesCreated: this.#created,
      queriesCleaned: this.#cleaned,
      sectorPins: pins,
    })
  }
  dispose(): void {
    const scope = this.#scope,
      errors: unknown[] = [],
      iterator = routeApply(routeMapValues, this.#routeQueries, [])
    for (;;) {
      const next = routeApply(routeMapNext, iterator, []) as IteratorResult<RouteQueryState, undefined>
      if (next.done) break
      if (scope)
        try {
          disposeAuthoritySourceGroundRouteQuery(scope.order, next.value.groundQuery)
        } catch (error) {
          routeDefine(errors, errors.length, {
            __proto__: null,
            value: error,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        }
    }
    const scopes = routeApply(routeMapValues, this.#routeScopes, [])
    for (;;) {
      const next = routeApply(routeMapNext, scopes, []) as IteratorResult<RouteScopeState, undefined>
      if (next.done) break
      if (scope)
        try {
          disposeAuthoritySourceGroundRouteQuery(scope.order, next.value.groundQuery)
        } catch (error) {
          routeDefine(errors, errors.length, {
            __proto__: null,
            value: error,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        }
    }
    routeApply(routeMapClear, this.#routeScopes, [])
    routeApply(routeMapClear, this.#routeQueries, [])
    this.#routeCapturing = false
    routeApply(routeMapClear, this.#queries, [])
    routeApply(routeMapClear, this.#pins, [])
    this.#scope = null
    if (errors.length) throw new AggregateError(errors, 'Static Route query disposal failed')
  }
}

const routeCaptureAssert = AuthorityStaticReferenceQueries.prototype.assertRouteCapture,
  routeQueryLocation = AuthorityStaticReferenceQueries.prototype.queryRouteLocation,
  routeQueryHandles = AuthorityStaticReferenceQueries.prototype.routeHandles,
  routeQueryCleanup = AuthorityStaticReferenceQueries.prototype.cleanupRouteQuery
export function assertAuthorityStaticReferenceRouteCapture(
  owner: AuthorityStaticReferenceQueries,
  ground: AuthoritySourceGroundOrder,
  references: AuthorityRuntimeReferences,
): void {
  check(routeApply(routeOwnerHas, owners, [owner]), 'genuine static query owner required')
  routeApply(routeCaptureAssert, owner, [ground, references])
}
export function queryAuthorityStaticReferenceRouteLocation(
  owner: AuthorityStaticReferenceQueries,
  input: OriginalPermanentIdLookupLocation,
  mask: 1 | 2 | 3 | 0x3801f | 8 | 0x20000 | 0x18000 | 0x1800c,
): AuthorityStaticReferenceRouteQuery {
  check(routeApply(routeOwnerHas, owners, [owner]), 'genuine static query owner required')
  return routeApply(routeQueryLocation, owner, [input, mask])
}
export function handlesAuthorityStaticReferenceRouteQuery(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteQuery,
): readonly OriginalObjectHandle[] {
  check(routeApply(routeOwnerHas, owners, [owner]), 'genuine static query owner required')
  return routeApply(routeQueryHandles, owner, [token])
}
export function cleanupAuthorityStaticReferenceRouteQuery(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteQuery,
): void {
  check(routeApply(routeOwnerHas, owners, [owner]), 'genuine static query owner required')
  routeApply(routeQueryCleanup, owner, [token])
}

const captureRouteScope = AuthorityStaticReferenceQueries.prototype.captureRouteScope,
  assertRouteScope = AuthorityStaticReferenceQueries.prototype.assertRouteScope,
  routeScopeRows = AuthorityStaticReferenceQueries.prototype.routeScopeRows,
  disposeRouteScope = AuthorityStaticReferenceQueries.prototype.disposeRouteScope,
  routeScopeIdentityBorrow = AuthorityStaticReferenceQueries.prototype.withRouteScopeIdentityBorrow
export function withAuthorityStaticReferenceRouteIdentityBorrow<T>(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteScope,
  body: () => T,
): T {
  return routeApply(routeScopeIdentityBorrow, owner, [token, body]) as T
}
export function captureAuthorityStaticReferenceRouteScope(
  owner: AuthorityStaticReferenceQueries,
): AuthorityStaticReferenceRouteScope {
  return routeApply(captureRouteScope, owner, [])
}
export function assertAuthorityStaticReferenceRouteScope(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteScope,
): void {
  routeApply(assertRouteScope, owner, [token])
}
export function queryAuthorityStaticReferenceRouteScopeRows(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteScope,
  input: OriginalPermanentIdLookupLocation,
  mask: 1 | 2 | 3 | 4 | 8 | 0x3801f | 0x20000 | 0x18000 | 0x1800c | 0x7fe0 | 0x10000,
): ReturnType<typeof queryAuthoritySourceGroundRouteRows> {
  return routeApply(routeScopeRows, owner, [token, input, mask])
}
const routeScopeRectangleRows = AuthorityStaticReferenceQueries.prototype.routeScopeRectangleRows
export function queryAuthorityStaticReferenceRouteScopeRectangleRows(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteScope,
  first: OriginalPermanentIdLookupLocation,
  last: OriginalPermanentIdLookupLocation,
  mask: 1 | 2 | 3 | 4 | 8 | 0x3801f | 0x20000 | 0x18000 | 0x1800c | 0x7fe0 | 0x10000,
): ReturnType<typeof queryAuthoritySourceGroundRouteRectangleRows> {
  return routeApply(routeScopeRectangleRows, owner, [token, first, last, mask])
}
export function disposeAuthorityStaticReferenceRouteScope(
  owner: AuthorityStaticReferenceQueries,
  token: AuthorityStaticReferenceRouteScope,
): void {
  routeApply(disposeRouteScope, owner, [token])
}

const routePairingDiagnostics = AuthorityStaticReferenceQueries.prototype.routePairingDiagnostics
export function readAuthorityStaticReferenceRoutePairingDiagnostics(
  owner: AuthorityStaticReferenceQueries,
): Readonly<{ shared: number; fallback: number; faults: number }> {
  return routeApply(routePairingDiagnostics, owner, []) as Readonly<{
    shared: number
    fallback: number
    faults: number
  }>
}
