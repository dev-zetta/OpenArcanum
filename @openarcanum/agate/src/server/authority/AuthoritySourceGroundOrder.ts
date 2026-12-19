import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from './AuthorityOriginalCurrentAid'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataJson,
} from './AuthorityCallbackFreeMetadata'
import { isOriginalSourceHistoryMetadataCallbackFree } from './OriginalSourceHistory'
import { isAuthorityEditorSpatialMetadataCallbackFree } from './AuthorityEditorSpatialOrder'
import {
  captureOriginalSourceHistoryPlanningLifetime,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from './OriginalSourceHistory'
import {
  captureAuthorityEditorSpatialOrderPlanningLifetime,
  assertAuthorityEditorSpatialOrderPlanningLifetime,
  disposeAuthorityEditorSpatialOrderPlanningLifetime,
  type AuthorityEditorSpatialOrderPlanningLifetime,
} from './AuthorityEditorSpatialOrder'

import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import GameMap from '../../shared/map/GameMap'
import Entity from '../../shared/entity/Entity'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import Manager, {
  beginManagerPlanningAllocationCohort,
  includeManagerPlanningAllocationCohort,
  sealManagerPlanningAllocationCohort,
  assertManagerPlanningAllocationCohort,
  disposeManagerPlanningAllocationCohort,
  readManagerEntityAllocationLeaseCurrent,
  type EntityPlanningAllocationCohort,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceRouteCapture,
} from './AuthorityStaticReferenceQueries'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  reviewAuthorityRuntimeReferenceRoutePrefix,
  assertBoundAuthorityRuntimeReferenceRoutePrefix,
  revokeBoundAuthorityRuntimeReferenceRoutePrefix,
  isAuthorityRuntimeReferenceRoutePrefixEnvironmentCurrent,
  matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision,
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferencePlanningPopulationForGroundCapture,
  assertAuthorityRuntimeReferencePlanningPopulation,
  captureAuthorityRuntimeReferencePlanningGroundHistory,
  assertAuthorityRuntimeReferencePlanningGroundHistoryChildren,
  type AuthorityRuntimeReferencePlanningPopulation,
  assertAuthorityRuntimeReferencePlanningRewindCandidate,
  assertAuthorityRuntimeReferencePlanningRewindJoin,
  type AuthorityRuntimeReferencePlanningRewind,
  assertAuthorityRuntimeReferenceSpatialView,
  readAuthorityRuntimeReferenceSpatialSnapshot,
  readAuthorityRuntimeReferenceSpatialMember,
  type AuthorityRuntimeReferenceSpatialView,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import { reviewRetainedAuthorityGroundPopulation } from './AuthorityRuntimeReferences'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'
import { readAuthorityPartyPlacementGroundStep } from './AuthorityPartyPlacementPhysical'
import {
  readOriginalSourceHistory,
  type OriginalSourceHistory,
  type OriginalSourceHistoryObject,
} from './OriginalSourceHistory'
import { readAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from './AuthorityEditorSpatialOrder'
import { type OriginalRuntimeInitialRows } from './OriginalRuntimeReferences'
import {
  insertOriginalGroundObject,
  originalGroundObjectOrderKey,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from './OriginalGroundObjectOrder'
import { sameAuthorityWorld } from './AuthorityWorldScope'

import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  createAuthorityLookupPlanningData,
  readAuthorityLookupPlanningOwn,
  readAuthorityLookupPlanningField,
  readAuthorityLookupPlanningPoint,
  readAuthorityLookupPlanningRecord,
  recordAuthorityLookupPlanningMap,
  pinAuthorityLookupPlanningAccessor,
  pinAuthorityLookupPlanningPrototype,
  assertAuthorityLookupPlanningData,
  disposeAuthorityLookupPlanningData,
  withAuthorityLookupPlanningIdentityBorrow,
  type AuthorityLookupPlanningData,
} from './AuthorityRawPlanningData'

type Point = readonly [number, number]
type AllocationRowReader = AuthorityRuntimeReferences['allocationRow']
export interface SourceGroundTile {
  readonly mapId: string
  readonly location: Point
}
export interface SourceGroundSector {
  readonly mapId: string
  readonly sector: Point
}
interface LoadedMove {
  readonly handle: OriginalObjectHandle
  readonly tile: SourceGroundTile
  readonly facts: OriginalGroundOrderObject
}
export interface SourceGroundFactsWrite {
  readonly handle: OriginalObjectHandle
  readonly facts: OriginalGroundOrderObject
}
export interface SourceGroundInsertion {
  readonly actor: AuthorityEntity
  /** Explicit modern acquisition order, after the certified source baseline.
   * Neither pose, Inventory, ground nor final registry order creates links. */
  readonly loaded: SourceGroundTile | null
  readonly find: SourceGroundSector | null
}
export type SourceGroundEvent =
  | {
      readonly kind: 'loaded-insert' | 'loaded-move'
      readonly handle: OriginalObjectHandle
      readonly tile: SourceGroundTile
      readonly screenOffset?: Point
      readonly facts?: OriginalGroundOrderObject
    }
  | { readonly kind: 'loaded-unlink' | 'find-detach'; readonly handle: OriginalObjectHandle }
  | {
      readonly kind: 'find-attach' | 'find-relocate' | 'pose'
      readonly handle: OriginalObjectHandle
      readonly pose: SourceGroundTile
    }
  | { readonly kind: 'facts'; readonly handle: OriginalObjectHandle; readonly facts: OriginalGroundOrderObject }
  | {
      readonly kind: 'admit'
      readonly handle: OriginalObjectHandle
      readonly pose: SourceGroundTile
      readonly facts?: OriginalGroundOrderObject
    }
  | { readonly kind: 'retire'; readonly handle: OriginalObjectHandle }
export interface SourceGroundRow {
  /** Mutable registry key, distinct from both original row key and source path. */
  readonly key: string
  readonly sourceRowKey: string | null
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
  readonly executable: boolean
  readonly pose: SourceGroundTile
  readonly facts: OriginalGroundOrderObject
  readonly loaded: SourceGroundTile | null
  readonly find: SourceGroundSector | null
}
/** A finite live Route bucket acquisition. This attests physical roster/pose
 * completeness and selected ordering, never unselected ordering providers. */
export interface AuthoritySourceGroundRouteQuery {
  readonly profile: 'authority-source-ground-route-query-v1'
  readonly version: 1
}
declare const routePrefixOperationBrand: unique symbol
export interface AuthoritySourceGroundRoutePrefixOperation {
  readonly [routePrefixOperationBrand]: true
}
export interface AuthoritySourceGroundRoutePrefixMetadata {
  readonly references: AuthorityRuntimeReferences
  readonly manager: Manager
  readonly actor: AuthorityEntity
  readonly handle: OriginalObjectHandle
  readonly lease: EntityAllocationLease
  readonly includeActivePose: boolean
}
interface RoutePrefixWork {
  readonly owner: WeakRef<AuthoritySourceGroundOrder>
  readonly parent: RoutePrefixWork | null
  readonly operation: AuthoritySourceGroundRoutePrefixOperation
  scope: Scope | null
  state: State | null
  query: AuthoritySourceGroundRouteQuery | null
  entry: Entry | null
  readonly epoch: number
  closed: RouteLeaseClose | null
  readonly includeActivePose: boolean
  metadata: AuthoritySourceGroundRoutePrefixMetadata | null
  fields: readonly Readonly<{ key: string; descriptor: PropertyDescriptor }>[]
  active: boolean
  called: boolean
  native: boolean
  failed: boolean
  fault: unknown
  providerFailureClosed: boolean
  value: AuthorityEntity | null
}
/** Invocation-owned output only; never exposed to a provider or retained. */
interface RouteLeaseClose {
  atLease: boolean
}
interface RouteQueryProof {
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly epoch: number
  readonly raw: AuthorityLookupPlanningData
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly manager: WeakRef<Manager>
  readonly cohort: EntityPlanningAllocationCohort
}
export interface SourceGroundSnapshot {
  readonly format: 'openarcanum-authority-source-ground-order'
  readonly version: 2
  readonly profile: 'source-loaded-links-v1'
  readonly identity: string
  readonly coverage: readonly SourceGroundSector[]
  readonly rows: readonly {
    readonly key: string
    readonly sourceRowKey: string | null
    readonly incarnation: number
    readonly handle: OriginalObjectHandle
    readonly active: boolean
    readonly pose: SourceGroundTile | null
    readonly screenOffset: Point | null
    readonly ordering: string | null
  }[]
  readonly loaded: readonly { readonly tile: SourceGroundTile; readonly keys: readonly string[] }[]
  readonly find: readonly { readonly sector: SourceGroundSector; readonly keys: readonly string[] }[]
}
export interface PreparedSourceGroundOrder {
  preflight(after?: boolean): void
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}

export interface AuthoritySourceGroundPlanningImage {
  readonly profile: 'authority-source-ground-planning-image-v1'
  readonly version: 1
}
export type AuthoritySourceGroundPlanningWord =
  Readonly<{ available: true; value: number }> | Readonly<{ available: false }>
export interface AuthoritySourceGroundPlanningRaw {
  readonly storedBaseFlags: number
  readonly effectiveBaseFlags: number
  readonly scriptOff: boolean | null
  readonly terrainWading: boolean | null
  /** Raw imported vector only; an actual NPC/PC/AI offset owner must supply
   * its own scalar projection. This field is NOT an authoritative fallback. */
  readonly baseOffset: Point
  readonly visualRawAid: number | null
  readonly sceneryFlags: AuthoritySourceGroundPlanningWord
  readonly spellFlags: AuthoritySourceGroundPlanningWord
  readonly portalFlags: AuthoritySourceGroundPlanningWord
}
export interface AuthoritySourceGroundPlanningRow {
  readonly key: string
  readonly sourceRowKey: string | null
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
  readonly typeId: number
  readonly prototypeId: number
  readonly active: boolean
  readonly executable: boolean
  readonly actorIndex: number | null
  readonly pose: SourceGroundTile | null
  readonly loaded: SourceGroundTile | null
  readonly find: SourceGroundSector | null
  readonly recordedScreenOffset: Point | null
  readonly ordering: string | null
  readonly raw: AuthoritySourceGroundPlanningRaw | null
}
export interface AuthoritySourceGroundPlanningRows {
  readonly rows: readonly AuthoritySourceGroundPlanningRow[]
  readonly coverage: readonly SourceGroundSector[]
  readonly loaded: readonly Readonly<{ tile: SourceGroundTile; keys: readonly string[] }>[]
  readonly find: readonly Readonly<{ sector: SourceGroundSector; keys: readonly string[] }>[]
}
/** One complete passive review supplies both joined immutable projections. */
export interface AuthoritySourceGroundPlanningSnapshot {
  readonly value: AuthoritySourceGroundPlanningRows
  readonly actors: readonly WeakRef<AuthorityEntity>[]
}

export interface AuthoritySourceGroundPlanningRewind {
  readonly profile: 'authority-source-ground-planning-rewind-v1'
  readonly version: 1
}
interface GroundPlanningRewind {
  readonly old: AuthoritySourceGroundPlanningImage
  readonly before: WeakRef<State>
  readonly beforeEpoch: number
  readonly allocations?: AuthorityRuntimeReferenceCandidate
  readonly reference?: AuthorityRuntimeReferencePlanningRewind
  phase: 'prepared' | 'applied' | 'rolled-back' | 'discarded' | 'published' | 'rebased' | 'disposed'
  appliedEpoch: number
  rollbackEpoch: number
  next?: AuthoritySourceGroundPlanningImage
}
const planningPreparedGround = new WeakMap<
  object,
  { readonly owner: WeakRef<AuthoritySourceGroundOrder>; readonly token: object }
>()

/** An indexed, immutable CAPTURED planning seed. This is not a live-world
 * approval, an execution/allocation capability or an activated writer lane.
 * Its existing parent image and Reference population/view remain borrowed;
 * the enclosing planning reservation retains every full closing fence. */
export interface AuthoritySourceGroundCanonicalSnapshot {
  readonly profile: 'authority-source-ground-canonical-snapshot-v1'
  readonly version: 1
}
interface CanonicalGroundSnapshot {
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly epoch: number
  readonly image: WeakRef<AuthoritySourceGroundPlanningImage>
  readonly imageBinding: WeakRef<GroundPlanningImage>
  readonly population: WeakRef<AuthorityRuntimeReferencePlanningPopulation>
  readonly references: WeakRef<AuthorityRuntimeReferenceSpatialView>
  readonly value: AuthoritySourceGroundPlanningRows
  readonly actors: readonly WeakRef<AuthorityEntity>[]
  readonly seed: AuthoritySourceGroundPlanningSnapshot
  readonly rows: Map<string, AuthoritySourceGroundPlanningRow>
  readonly handles: Map<string, AuthoritySourceGroundPlanningRow>
  readonly loaded: Map<string, readonly string[]>
  readonly find: Map<string, readonly string[]>
  readonly coverage: Set<string>
  readonly maps: Map<string, Readonly<{ width: number; height: number }>>
}
const canonicalApply = Reflect.apply,
  canonicalGet = Map.prototype.get,
  canonicalSet = Map.prototype.set,
  canonicalHas = Set.prototype.has,
  canonicalAdd = Set.prototype.add,
  canonicalWeakGet = WeakMap.prototype.get,
  canonicalWeakSet = WeakMap.prototype.set,
  canonicalWeakDelete = WeakMap.prototype.delete,
  canonicalDeref = WeakRef.prototype.deref,
  canonicalFreeze = Object.freeze,
  canonicalDefine = Object.defineProperty,
  canonicalInteger = Number.isInteger,
  canonicalFloor = Math.floor,
  canonicalWeakRef = WeakRef,
  canonicalMapConstructor = Map,
  canonicalSetConstructor = Set,
  canonicalWeakMapConstructor = WeakMap
const canonicalHandleKey = (low: number, high: number) => low + ':' + high
const canonicalAddressKey = (mapId: string, x: number, y: number) => mapId.length + ':' + mapId + ':' + x + ':' + y
function canonicalLive<T extends object>(value: WeakRef<T>): T {
  const result = canonicalApply(canonicalDeref, value, []) as T | undefined
  check(result, 'canonical captured snapshot parent expired')
  return result
}
function canonicalAppend<T>(rows: T[], value: T): void {
  canonicalDefine(rows, rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function canonicalDword(value: number): boolean {
  return typeof value === 'number' && canonicalInteger(value) && value >= 0 && value <= 0xffffffff
}

interface GroundPlanningImage {
  canonicalLive: boolean
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly revision: WeakRef<object>
  readonly epoch: number
  readonly child:
    | Readonly<{ kind: 'history' | 'history-joined'; value: OriginalSourceHistoryPlanningLifetime }>
    | Readonly<{ kind: 'editor'; value: AuthorityEditorSpatialOrderPlanningLifetime }>
  readonly population: AuthorityRuntimeReferencePlanningPopulation
  readonly raw: AuthorityRawPlanningData
  readonly rowRecipes: readonly AuthorityRawPlanningData[]
  readonly value: AuthoritySourceGroundPlanningRows
  readonly actors: readonly WeakRef<AuthorityEntity>[]
}
const routeGetDescriptor = Object.getOwnPropertyDescriptor,
  routeHasOwn = Object.hasOwn,
  routeIsProxy = types.isProxy
const routeApply = Reflect.apply,
  routeForEach = Map.prototype.forEach,
  routeFreeze = Object.freeze,
  routeWeakRef = WeakRef,
  routeGetPrototype = Object.getPrototypeOf,
  routeMapGet = Map.prototype.get,
  routeMapSet = Map.prototype.set,
  routeMapDelete = Map.prototype.delete,
  routeObjectIs = Object.is,
  routeSet = Set,
  routeSetHas = Set.prototype.has,
  routeInteger = Number.isInteger,
  routeSafeInteger = Number.isSafeInteger
const routeStringify = JSON.stringify,
  routeSetPrototype = Object.setPrototypeOf,
  routeMapHas = Map.prototype.has,
  routeIsArray = Array.isArray
// Dense private arrays have no inherited toJSON/iterator provider. These keys
// are byte-equivalent to tkey/skey for the same primitive map and coordinates.
const routeAddressKey = (mapId: string, x: number, y: number) => routeStringify(routeSetPrototype([mapId, x, y], null))
// Eligibility only: no field getter, Proxy trap or caller-supplied proof runs.
// These descriptors live only until the unchanged ordinary gap reads finish.
function routeOwnData(target: object, key: string): PropertyDescriptor | undefined {
  const descriptor = routeGetDescriptor(target, key)
  return descriptor && routeHasOwn(descriptor, 'value') ? descriptor : undefined
}
function routeLeaseGapData(entry: Entry, allocation: AuthorityRuntimeReferenceCandidateRow | null): boolean {
  if (
    !entry ||
    typeof entry !== 'object' ||
    routeIsProxy(entry) ||
    !allocation ||
    typeof allocation !== 'object' ||
    routeIsProxy(allocation)
  )
    return false
  const row = routeOwnData(allocation, 'row')
  if (!row || !routeOwnData(allocation, 'actor')) return false
  const value = row.value
  if (!value || typeof value !== 'object' || routeIsProxy(value)) return false
  return !!(
    routeOwnData(value, 'key') &&
    routeOwnData(value, 'incarnation') &&
    routeOwnData(value, 'typeId') &&
    routeOwnData(value, 'prototypeId') &&
    routeOwnData(value, 'active') &&
    routeOwnData(entry, 'actor') &&
    routeOwnData(entry, 'key') &&
    routeOwnData(entry, 'incarnation') &&
    routeOwnData(entry, 'typeId') &&
    routeOwnData(entry, 'prototypeId') &&
    routeOwnData(entry, 'active') &&
    routeOwnData(entry, 'lease')
  )
}
// Defining-owner ephemeral operations. Metadata is not a registry, Source or
// allocation verdict; Ref independently proves its complete original reader.
const routePrefixWork = new WeakMap<object, RoutePrefixWork>(),
  routePrefixWeakGet = WeakMap.prototype.get,
  routePrefixWeakSet = WeakMap.prototype.set,
  routePrefixWeakDelete = WeakMap.prototype.delete,
  routePrefixDefine = Object.defineProperty,
  routePrefixError = Error,
  routePrefixAggregate = AggregateError,
  routePrefixIterator = Symbol.iterator,
  routePrefixObject = Object.prototype,
  routePrefixErrorPrototype = Error.prototype,
  routePrefixIsInteger = Number.isInteger,
  routePrefixNativeTarget = readPrototypeNativeComponentGetTarget,
  routePrefixEnvironment = isAuthorityRuntimeReferenceRoutePrefixEnvironmentCurrent,
  routePrefixReferenceReview = reviewAuthorityRuntimeReferenceRoutePrefix,
  routePrefixReferenceAssert = assertBoundAuthorityRuntimeReferenceRoutePrefix,
  routePrefixReferenceRevoke = revokeBoundAuthorityRuntimeReferenceRoutePrefix
const routePrefixUnavailable = Symbol('route-prefix-unavailable')
function routePrefixObjectLike(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function')
}
function routePrefixProtocol(detail: string): Error {
  const error = new routePrefixError('Authority source ground order: ' + detail)
  routePrefixDefine(error, 'code', {
    __proto__: null,
    value: 'UNSUPPORTED_SOURCE_GROUND_ORDER',
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
  return error
}
function routePrefixFaults(primary: unknown, closing: unknown): AggregateError {
  const values = [primary, closing]
  routePrefixDefine(values, routePrefixIterator, {
    __proto__: null,
    value: () => {
      let index = 0
      return { next: () => (index < 2 ? { value: values[index++], done: false } : { value: undefined, done: true }) }
    },
    configurable: false,
  } as PropertyDescriptor)
  return new routePrefixAggregate(values, 'Route prefix and passive pose review failed')
}
function routePrefixOrdinaryField(value: object, key: PropertyKey): unknown {
  let at: object | null = value
  for (let depth = 0; at !== null && depth < 32; depth++) {
    if (routeIsProxy(at)) return routePrefixUnavailable
    const descriptor = routeGetDescriptor(at, key)
    if (descriptor) return routeHasOwn(descriptor, 'value') ? descriptor.value : routePrefixUnavailable
    at = routeGetPrototype(at)
  }
  return at === null ? undefined : routePrefixUnavailable
}
/** Match the actual original component get trap, including own undefined and
 * object-only _prototype fallback. Unknown JS prototype Proxies decline. */
function routePrefixField(value: unknown, key: PropertyKey, depth = 0): unknown {
  if (!routePrefixObjectLike(value) || depth >= 32) return routePrefixUnavailable
  if (!routeIsProxy(value)) return routePrefixOrdinaryField(value, key)
  const target = routePrefixNativeTarget(value)
  if (!target) return routePrefixUnavailable
  const own = routePrefixOrdinaryField(target, key)
  if (own === routePrefixUnavailable || own !== undefined) return own
  const inherited = routePrefixOrdinaryField(target, '_prototype')
  if (inherited === routePrefixUnavailable) return inherited
  return inherited !== null && typeof inherited === 'object' ? routePrefixField(inherited, key, depth + 1) : undefined
}
function routePrefixParser(): boolean {
  // The shared Ref proof admits descriptor+lexical globals and actual util/types
  // before any original Ground parser or semantic error may execute.
  if (!routePrefixEnvironment()) return false
  if (
    routeGetPrototype(routePrefixErrorPrototype) !== routePrefixObject ||
    routeGetPrototype(routePrefixObject) !== null
  )
    return false
  for (const object of [routePrefixErrorPrototype, routePrefixObject]) {
    const code = routeGetDescriptor(object, 'code')
    if (code && (!routeHasOwn(code, 'value') || code.writable !== true)) return false
  }
  return true
}
function routePrefixPointData(value: unknown): boolean {
  if (!value || typeof value !== 'object' || routeIsProxy(value) || !routeIsArray(value)) return false
  const length = routeOwnData(value, 'length'),
    x = routeOwnData(value, '0'),
    y = routeOwnData(value, '1')
  return (
    length?.value === 2 &&
    !!x &&
    !!y &&
    typeof x.value === 'number' &&
    typeof y.value === 'number' &&
    routePrefixIsInteger(x.value) &&
    routePrefixIsInteger(y.value) &&
    x.value >= -0x80000000 &&
    x.value <= 0x7fffffff &&
    y.value >= -0x80000000 &&
    y.value <= 0x7fffffff
  )
}
function routePrefixSameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor): boolean {
  return (
    !!a &&
    routeHasOwn(a, 'value') &&
    a.value === b.value &&
    a.writable === b.writable &&
    a.enumerable === b.enumerable &&
    a.configurable === b.configurable
  )
}
const PLANNING_ROWS_PER_RECIPE = 64
const planningDeref = WeakRef.prototype.deref,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete,
  planningMapGet = Map.prototype.get,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  planningParse = JSON.parse,
  planningStringify = JSON.stringify,
  planningFreeze = Object.freeze,
  planningMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
const PORTAL = 'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky'.split(' ')
const SPELL =
  'Invisible Floating BodyOfAir BodyOfEarth BodyOfFire BodyOfWater DetectingMagic DetectingAlignment DetectingTraps DetectingInvisible Shielded AntiMagicShell BondsOfMagic FullReflection Summoned Illusion Stoned Polymorphed Mirrored Shrunk Passwalled WaterWalking MagneticInversion Charmed Entangled SpokenWithDead TempusFugit MindControlled Drunk Enshrouded Familiar HardenedHands'.split(
    ' ',
  )
const unavailablePlanningWord: AuthoritySourceGroundPlanningWord = Object.freeze({ available: false })
const planningTileKey = (tile: SourceGroundTile) =>
  '[' + planningStringify(tile.mapId) + ',' + tile.location[0] + ',' + tile.location[1] + ']'
const planningSectorKey = (sector: SourceGroundSector) =>
  '[' + planningStringify(sector.mapId) + ',' + sector.sector[0] + ',' + sector.sector[1] + ']'
function planningTile(raw: AuthorityRawPlanningData, value: SourceGroundTile | null): SourceGroundTile | null {
  if (value === null) return null
  readAuthorityRawPlanningRecord(raw, value)
  const location = readAuthorityRawPlanningArray(raw, value.location)
  check(location.length === 2, 'planning tile requires coordinate pair')
  return Object.freeze({
    mapId: value.mapId,
    location: Object.freeze([location[0] as number, location[1] as number]) as Point,
  })
}
function planningSector(raw: AuthorityRawPlanningData, value: SourceGroundSector | null): SourceGroundSector | null {
  if (value === null) return null
  readAuthorityRawPlanningRecord(raw, value)
  const sector = readAuthorityRawPlanningArray(raw, value.sector)
  check(sector.length === 2, 'planning sector requires coordinate pair')
  return Object.freeze({
    mapId: value.mapId,
    sector: Object.freeze([sector[0] as number, sector[1] as number]) as Point,
  })
}

interface Entry {
  readonly key: string
  readonly sourceRowKey: string | null
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
  readonly typeId: number
  readonly prototypeId: number
  readonly source: OriginalSourceHistoryObject | null
  readonly actor: WeakRef<Entity> | null
  readonly active: boolean
  readonly lease: import('../../shared/entity/Manager').EntityAllocationLease | null
  readonly pose: SourceGroundTile | null
  readonly screenOffset: Point | null
  readonly ordering: string | null
  readonly loaded: SourceGroundTile | null
  readonly find: SourceGroundSector | null
}
interface State {
  readonly entries: Map<string, Entry>
  readonly handles: Map<string, string>
  readonly loaded: Map<string, readonly string[]>
  readonly find: Map<string, readonly string[]>
  revision: object
}
interface WalkOffsetDelta {
  readonly entryKey: string
  readonly beforeEntry: Entry
  readonly afterEntry: Entry
  readonly loadedChanges: readonly {
    readonly tileKey: string
    readonly before: readonly string[] | undefined
    readonly after: readonly string[] | undefined
  }[]
}
interface Candidate {
  walkOffset?: {
    readonly roster: AuthorityRosterVersion
    readonly referenceEpoch: number
    readonly tileKeys: readonly string[]
    readonly delta: WalkOffsetDelta
    preflighted: boolean
  }
  planningRewinds?: Set<GroundPlanningRewind>
  singleMove?: true
  playerStepPreflight?: boolean
  playerPlacement?: { readonly placement: PreparedPartyPlacement; readonly mover: Entry }
  readonly before: State
  after: State
  readonly epoch: number
  readonly offsets: Map<string, Point>
  readonly facts: Map<string, OriginalGroundOrderObject>
  allocations?: AuthorityRuntimeReferenceCandidate
  registry?: ReadonlyMap<string, Entity>
  members?: ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow>
  memberHandles?: ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow>
  events: number
  factEvents?: number
  readonly kind: 'journal' | 'restore'
  status: 'open' | 'sealed' | 'applied'
  appliedEpoch: number
}
interface ReadJournal {
  readonly token: object
  readonly scope: WeakRef<Scope>
  readonly candidate: WeakRef<Candidate>
  readonly before: WeakRef<State>
  readonly revision: WeakRef<object>
  readonly beforeEpoch: number
  readonly allocations: WeakRef<AuthorityRuntimeReferenceCandidate> | null
  readonly registry: WeakRef<ReadonlyMap<string, Entity>> | null
  phase: 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  appliedEpoch: number
  rollbackEpoch: number
}
interface Scope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly references: AuthorityRuntimeReferences
  readonly history?: OriginalSourceHistory
  readonly editor?: AuthorityEditorSpatialOrder
  readonly initialRows: OriginalRuntimeInitialRows
  readonly mapRows: readonly {
    readonly id: string
    readonly map: AuthorityMap
    readonly width: number
    readonly height: number
    readonly region: AuthorityMap['loadedSectorRegion']
    readonly regionSignature: string
    readonly immutableRegion: boolean
  }[]
  readonly sourceOffset?: (actor: AuthorityEntity) => Point | null
  readonly sourceCurrentAid?: (actor: AuthorityEntity) => number | null
  readonly prototypeKeys: ReadonlySet<string>
}
const FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const SCENERY =
  'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
    ' ',
  )
const LIMIT = 100000,
  BUCKET = 4096
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority source ground order: ${detail}`), {
    code: 'UNSUPPORTED_SOURCE_GROUND_ORDER',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const hkey = (handle: OriginalObjectHandle) => `${handle.low}:${handle.high}`
const tkey = (tile: SourceGroundTile) => JSON.stringify([tile.mapId, ...tile.location])
const skey = (sector: SourceGroundSector) => JSON.stringify([sector.mapId, ...sector.sector])
const sectorAt = (tile: SourceGroundTile): SourceGroundSector =>
  Object.freeze({
    mapId: tile.mapId,
    sector: Object.freeze([Math.floor(tile.location[0] / 64), Math.floor(tile.location[1] / 64)]) as Point,
  })
const sameHandle = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
const samePose = (a: SourceGroundTile, b: SourceGroundTile) =>
  a.mapId === b.mapId && a.location[0] === b.location[0] && a.location[1] === b.location[1]
const sectorContains = (sector: SourceGroundSector, tile: SourceGroundTile) =>
  sector.mapId === tile.mapId &&
  sector.sector[0] === Math.floor(tile.location[0] / 64) &&
  sector.sector[1] === Math.floor(tile.location[1] / 64)
const regionIsFrozen = Object.isFrozen
function matchesRegionSignature(row: Scope['mapRows'][number]): boolean {
  const json = JSON,
    stringify = json.stringify,
    region = row.region
  // The live map has already returned this exact region. A frozen rectangle
  // has no changing JSON fields, but an inherited hook can still appear.
  if (row.immutableRegion && stringify === routeStringify && (region === null || !('toJSON' in region!))) return true
  return routeApply(stringify, json, [region]) === row.regionSignature
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own data required',
  )
  check(Reflect.ownKeys(value).length === keys.length, 'unexpected data fields')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    check(field && Object.hasOwn(field, 'value'), 'own data field required')
    result[key] = field.value
  }
  return result
}
function array(value: unknown, limit = LIMIT): readonly unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= limit &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense array required',
  )
  for (let i = 0; i < value.length; i++) {
    const field = Object.getOwnPropertyDescriptor(value, String(i))
    check(field && Object.hasOwn(field, 'value'), 'own array data required')
  }
  return value
}
function signedCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}
function point(value: unknown): Point {
  const values = array(value, 2)
  check(values.length === 2 && values.every(signedCoordinate), 'signed32 coordinate pair required')
  return Object.freeze([values[0] as number, values[1] as number])
}
function handle(value: unknown): OriginalObjectHandle {
  const row = data(value, ['low', 'high'])
  check(
    [row.low, row.high].every(v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff) &&
      (row.low !== 0 || row.high !== 0),
    'nonzero handle required',
  )
  return Object.freeze({ low: row.low as number, high: row.high as number })
}
function bits(value: Iterable<string>, names: readonly string[]): number {
  let word = 0
  for (const name of value) {
    const index = names.indexOf(name)
    check(index >= 0, `unknown current flag ${name}`)
    word = (word | (2 ** index)) >>> 0
  }
  return word
}
function copy(state: State): State {
  return {
    entries: new Map(state.entries),
    handles: new Map(state.handles),
    loaded: new Map(state.loaded),
    find: new Map(state.find),
    revision: state.revision,
  }
}
function ordering(facts: OriginalGroundOrderObject): string {
  return JSON.stringify([
    facts.type,
    facts.baseFlags & 4,
    facts.type === 3 && (facts.baseFlags & 4) !== 0 ? (facts.sceneryFlags ?? 0) & 0x200 : 0,
    ...originalGroundObjectOrderKey(facts),
  ])
}

/** Maintained already-loaded links. The source certificate supplies exact
 * arrays, not a sortable census. An explicit editor boundary instead supplies
 * observed modern initial acquisitions; it grants no native read/cache history.
 * New lifetimes require a genuine prepared
 * reference universe plus ordered admission/link/retirement operations.
 * Sector acquisition and unjournaled physical moves remain unsupported,
 * rather than silently reconstructed from current ECS.
 * Source-only rows return real metadata handles but never execution grants. */
export default class AuthoritySourceGroundOrder {
  readonly identity: string
  readonly profile = 'source-loaded-links-v1' as const
  #scope: Scope | null
  #coverage = new Map<string, SourceGroundSector>()
  #state: State
  #epoch = 0
  #pending = new Map<object, Candidate>()
  #retired = new WeakSet<object>()
  #readJournalCandidates = new canonicalWeakMapConstructor<Candidate, ReadJournal>()
  #readJournalReceipts = new canonicalWeakMapConstructor<PreparedSourceGroundOrder, ReadJournal>()
  #planningRewinds = new WeakMap<object, GroundPlanningRewind>()
  #planningImages = new WeakMap<object, GroundPlanningImage>()
  #planningOpen = new Set<AuthoritySourceGroundPlanningImage>()
  #canonicalRetiring = false
  #canonicalSnapshots = new canonicalWeakMapConstructor<
    AuthoritySourceGroundCanonicalSnapshot,
    CanonicalGroundSnapshot
  >()
  #routeQueries = new Map<AuthoritySourceGroundRouteQuery, RouteQueryProof>()
  #factDtos = new WeakMap<Entry, OriginalGroundOrderObject>()
  #factOrders = new WeakMap<OriginalGroundOrderObject, string>()

  constructor(
    options: {
      manager: Manager
      maps: ReadonlyMap<string, AuthorityMap>
      references: AuthorityRuntimeReferences
      initialRows: OriginalRuntimeInitialRows
      modernInsertions: readonly SourceGroundInsertion[]
      sourceOffset?: (actor: AuthorityEntity) => Point | null
      sourceCurrentAid?: (actor: AuthorityEntity) => number | null
    } & ({ history: OriginalSourceHistory; editor?: never } | { editor: AuthorityEditorSpatialOrder; history?: never }),
  ) {
    check(
      options.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0 &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps) &&
        options.maps.size > 0 &&
        options.maps.size <= 64,
      'real authoritative world and runtime registry required',
    )
    check(
      options.sourceOffset === undefined ||
        (typeof options.sourceOffset === 'function' &&
          !types.isProxy(options.sourceOffset) &&
          !types.isAsyncFunction(options.sourceOffset)),
      'synchronous offset reader required',
    )
    check(
      options.sourceCurrentAid === undefined ||
        (typeof options.sourceCurrentAid === 'function' &&
          !types.isProxy(options.sourceCurrentAid) &&
          !types.isAsyncFunction(options.sourceCurrentAid)),
      'synchronous current-AID reader required',
    )
    const mapRows = [...options.maps].map(([id, map]) => {
      check(
        map.id === id &&
          map.entityManager === (options.manager as unknown) &&
          Number.isSafeInteger(map.width) &&
          map.width > 0 &&
          Number.isSafeInteger(map.height) &&
          map.height > 0,
        'canonical finite map geometry required',
      )
      const width = map.width,
        height = map.height,
        region = map.loadedSectorRegion
      const json = JSON,
        stringify = json.stringify,
        serializedRegion = map.loadedSectorRegion
      const immutableRegion =
        region === serializedRegion &&
        stringify === routeStringify &&
        (region === null ||
          (typeof region === 'object' &&
            callbackFreeMetadataJson(region) &&
            regionIsFrozen(region) &&
            !('toJSON' in region)))
      const regionSignature = routeApply(stringify, json, [serializedRegion]) as string
      return { id, map, width, height, region, regionSignature, immutableRegion }
    })
    check(
      mapRows.every(row => sameAuthorityWorld(mapRows[0]!.map, row.map)),
      'maps must share one canonical world',
    )
    check(!!options.history !== !!options.editor, 'exactly one genuine initial link boundary required')
    const boundary = options.history ?? options.editor!,
      historyMaps = options.history
        ? readOriginalSourceHistory(options.history, options.initialRows, options.manager)
        : readAuthorityEditorSpatialOrder(options.editor!, options.initialRows, options.manager),
      prototypeKeys = new Set(options.initialRows.rows.filter(row => row.kind === 'prototype').map(row => row.key))
    this.#scope = {
      manager: options.manager,
      maps: options.maps,
      mapRows,
      references: options.references,
      history: options.history,
      editor: options.editor,
      initialRows: options.initialRows,
      sourceOffset: options.sourceOffset,
      sourceCurrentAid: options.sourceCurrentAid,
      prototypeKeys,
    }
    const snapshot = options.references.snapshot(),
      active = snapshot.rows.filter(row => row.active && !(row.sourceRowKey && prototypeKeys.has(row.sourceRowKey)))
    check(
      snapshot.rows.every(row => row.active || row.memberKey === null),
      'inactive retained execution allocations require lifecycle admission',
    )
    const sources = new Map<string, AuthorityRuntimeReferenceRow>()
    for (const row of active)
      if (row.sourceRowKey) {
        check(!sources.has(row.sourceRowKey), 'duplicate source allocation row')
        sources.set(row.sourceRowKey, row)
      }
    const state: State = {
      entries: new Map(),
      handles: new Map(),
      loaded: new Map(),
      find: new Map(),
      revision: options.references.allocationRevision(),
    }
    this.#state = state
    const sourceKeys = new Map<string, string>()
    for (const source of boundary.objects) {
      const row = sources.get(source.key)
      check(
        row &&
          row.mapId === source.mapId &&
          row.typeId === source.type &&
          row.prototypeId === source.prototypeId &&
          row.rawObjectId === source.rawObjectId,
        'source history differs from genuine runtime row',
      )
      const pose = this.#tile({ mapId: source.mapId, location: source.location }),
        execution = options.references.resolve(row.handle)
      const entry = this.#entry(row, source, pose, execution?.entity ?? null)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
      sourceKeys.set(source.key, entry.key)
      this.#review(entry, true)
    }
    check(sources.size === sourceKeys.size, 'history omits a source runtime row')
    for (const map of historyMaps) {
      check(options.maps.has(map.mapId), 'source map is outside this world')
      for (const sector of map.sectors) {
        const address = this.#sector({ mapId: map.mapId, sector: sector.sector }),
          key = skey(address)
        check(!this.#coverage.has(key), 'duplicate source sector coverage')
        this.#coverage.set(key, address)
        for (const bucket of sector.loaded) {
          const tile = this.#tile({ mapId: map.mapId, location: bucket.location }),
            keys = bucket.rows.map(key => {
              const current = sourceKeys.get(key)
              check(current, 'unknown source loaded row')
              return current
            })
          check(!state.loaded.has(tkey(tile)) && keys.length <= BUCKET, 'duplicate or oversized source loaded bucket')
          state.loaded.set(tkey(tile), Object.freeze(keys))
          for (const key of keys) {
            const entry = state.entries.get(key)!
            check(entry.pose && !entry.loaded && samePose(entry.pose, tile), 'source loaded membership differs')
            state.entries.set(key, { ...entry, loaded: tile })
          }
        }
      }
      for (const bucket of map.find) {
        const address = this.#sector({ mapId: map.mapId, sector: bucket.sector })
        // The coverage roster records empty supplied sectors independently.
        if (bucket.rows.length === 0) continue
        const keys = bucket.rows.map(key => {
          const current = sourceKeys.get(key)
          check(current, 'unknown source Find row')
          return current
        })
        check(!state.find.has(skey(address)) && keys.length <= BUCKET, 'duplicate or oversized source Find bucket')
        state.find.set(skey(address), Object.freeze(keys))
        for (const key of keys) {
          const entry = state.entries.get(key)!
          check(
            entry.pose && !entry.find && skey(sectorAt(entry.pose)) === skey(address),
            'source Find membership differs',
          )
          state.entries.set(key, { ...entry, find: address })
        }
      }
    }
    check(this.#coverage.size <= 4096, 'aggregate source loaded coverage exceeds admission bound')
    // Complete geometry is attested only for exact supplied SECs, including
    // empty SECs. An extra eager geometry sector is not an empty object proof.
    for (const row of mapRows) {
      const region = row.region
      check(
        region &&
          Number.isInteger(region.x) &&
          Number.isInteger(region.y) &&
          Number.isInteger(region.width) &&
          region.width > 0 &&
          Number.isInteger(region.height) &&
          region.height > 0 &&
          region.width * region.height <= 4096,
        'explicit complete already-loaded region required',
      )
      let count = 0
      for (let y = region.y; y < region.y + region.height; y++)
        for (let x = region.x; x < region.x + region.width; x++) {
          check(
            this.#coverage.has(skey({ mapId: row.id, sector: [x, y] })),
            'loaded geometry lacks a source SEC supplier',
          )
          count++
        }
      check(
        [...this.#coverage.values()].filter(sector => sector.mapId === row.id).length === count,
        'source sector lies outside loaded geometry',
      )
    }
    const modernKeys = new Set<string>(),
      modernIdentity: unknown[] = []
    for (const input of array(options.modernInsertions)) {
      const item = data(input, ['actor', 'loaded', 'find']),
        actor = item.actor as AuthorityEntity,
        currentHandle = options.references.handleFor(actor),
        row = currentHandle ? active.find(row => sameHandle(row.handle, currentHandle)) : undefined
      check(
        row && row.sourceRowKey === null && !modernKeys.has(row.key),
        'modern insertion requires a unique genuine non-source actor',
      )
      const execution = options.references.resolve(row.handle)
      check(execution && execution.entity === actor, 'modern insertion allocation differs')
      const pose = this.#pose(actor),
        entry = this.#entry(row, null, pose, actor)
      modernKeys.add(row.key)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
      if (item.find !== null) {
        const address = this.#sector(item.find)
        check(skey(address) === skey(sectorAt(pose)), 'modern Find address differs from pose')
        this.#attach(state, entry.key, address)
      }
      if (item.loaded !== null) {
        const address = this.#tile(item.loaded)
        check(samePose(address, pose), 'modern loaded address differs from pose')
        this.#insert(state, entry.key, address)
      }
      modernIdentity.push([row.key, item.loaded, item.find])
    }
    check(
      state.entries.size <= LIMIT &&
        active.length === state.entries.size &&
        active.every(row => state.entries.has(row.key)),
      'explicit initial acquisition omits an active runtime allocation or exceeds admission bound',
    )
    this.identity = createHash('sha256')
      .update(
        JSON.stringify([
          this.profile,
          boundary.identity,
          options.references.identity,
          [...this.#coverage.values()],
          modernIdentity,
        ]),
      )
      .digest('hex')
    this.#validate(state)
  }

  #markPlanningRewind(candidate: Candidate, phase: GroundPlanningRewind['phase']): void {
    const rows = candidate.planningRewinds
    if (!rows) return
    for (const row of rows) {
      if (
        row.phase === 'rebased' ||
        row.phase === 'disposed' ||
        row.phase === 'rolled-back' ||
        row.phase === 'published'
      )
        continue
      row.phase = phase
      if (phase === 'applied') row.appliedEpoch = this.#epoch
      if (phase === 'rolled-back') row.rollbackEpoch = this.#epoch
    }
  }
  preparePlanningRewind(
    old: AuthoritySourceGroundPlanningImage,
    prepared: PreparedSourceGroundOrder,
    reference?: AuthorityRuntimeReferencePlanningRewind,
  ): AuthoritySourceGroundPlanningRewind {
    planningImageAssert.call(this, old)
    const join =
        prepared && typeof prepared === 'object'
          ? (planningWeakGet.call(planningPreparedGround, prepared) as
              | { owner: WeakRef<AuthoritySourceGroundOrder>; token: object }
              | undefined)
          : undefined,
      candidate =
        join && planningDeref.call(join.owner) === this
          ? (planningMapGet.call(this.#pending, join.token) as Candidate | undefined)
          : undefined,
      image = planningWeakGet.call(this.#planningImages, old) as GroundPlanningImage | undefined,
      scope = this.#planningLive()
    check(!planningWeakGet.call(groundPcImages, old), 'read-only PC planning cannot authorize a Ground rewind')
    check(
      candidate &&
        image &&
        candidate.status === 'sealed' &&
        candidate.before === planningDeref.call(image.state) &&
        candidate.epoch === image.epoch &&
        candidate.before === this.#state &&
        candidate.epoch === this.#epoch,
      'planning Ground rewind requires exact genuine prepared prefix',
    )
    if (candidate.allocations)
      check(reference, 'planning Ground allocation generation requires its genuine reference rewind')
    if (reference)
      assertAuthorityRuntimeReferencePlanningRewindCandidate(
        scope.references,
        reference,
        image.population,
        candidate.allocations,
      )
    const cap: AuthoritySourceGroundPlanningRewind = Object.freeze({
        profile: 'authority-source-ground-planning-rewind-v1',
        version: 1,
      }),
      binding: GroundPlanningRewind = {
        old,
        before: new WeakRef(candidate.before),
        beforeEpoch: candidate.epoch,
        allocations: candidate.allocations,
        reference,
        phase: 'prepared',
        appliedEpoch: -1,
        rollbackEpoch: -1,
      }
    candidate.planningRewinds ??= new Set()
    candidate.planningRewinds.add(binding)
    planningWeakSet.call(this.#planningRewinds, cap, binding)
    return cap
  }
  rebasePlanningAfterRewind(
    receipt: AuthoritySourceGroundPlanningRewind,
    population?: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningImage {
    const binding =
        receipt && typeof receipt === 'object'
          ? (planningWeakGet.call(this.#planningRewinds, receipt) as GroundPlanningRewind | undefined)
          : undefined,
      scope = this.#planningLive(true),
      image = binding
        ? (planningWeakGet.call(this.#planningImages, binding.old) as GroundPlanningImage | undefined)
        : undefined
    check(
      binding &&
        image &&
        binding.phase === 'rolled-back' &&
        binding.rollbackEpoch === this.#epoch &&
        planningDeref.call(binding.before) === this.#state &&
        planningDeref.call(image.state) === this.#state &&
        planningDeref.call(image.scope) === scope &&
        planningDeref.call(image.revision) === this.#state.revision &&
        image.epoch === binding.beforeEpoch,
      'planning Ground rebase requires its actual completed rollback epoch',
    )
    let nextPopulation: AuthorityRuntimeReferencePlanningPopulation
    if (binding.reference) {
      check(population, 'planning Ground requires the actual renewed reference population')
      assertAuthorityRuntimeReferencePlanningRewindJoin(
        scope.references,
        binding.reference,
        image.population,
        population,
        binding.allocations,
      )
      nextPopulation = population
    } else {
      check(
        population === undefined || population === image.population,
        'planning stable-Refs rewind cannot replace population',
      )
      assertAuthorityRuntimeReferencePlanningPopulation(scope.references, image.population)
      nextPopulation = image.population
    }
    // Exact original physical/flag/word/admission DATA must have returned.
    // No fresh values or caller-supplied offsets can stand in for that proof.
    this.#assertPlanningImageData(image, scope)
    const next: AuthoritySourceGroundPlanningImage = Object.freeze({
      profile: 'authority-source-ground-planning-image-v1',
      version: 1,
    })
    planningWeakSet.call(this.#planningImages, next, { ...image, population: nextPopulation, epoch: this.#epoch })
    const native = planningWeakGet.call(groundNativeImages, binding.old)
    if (native) planningWeakSet.call(groundNativeImages, next, native)
    image.canonicalLive = false
    planningWeakDelete.call(this.#planningImages, binding.old)
    this.#planningOpen.delete(binding.old)
    this.#planningOpen.add(next)
    binding.next = next
    binding.phase = 'rebased'
    return next
  }
  disposePlanningRewind(receipt: AuthoritySourceGroundPlanningRewind): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this.#planningRewinds, receipt) as GroundPlanningRewind | undefined)
        : undefined
    if (!binding) return
    binding.phase = 'disposed'
    planningWeakDelete.call(this.#planningRewinds, receipt)
  }

  assertPlanningCurrentAidProvider(provider: ((actor: AuthorityEntity) => number | null) | null): void {
    const scope = this.#scope
    check(
      scope && scope.sourceCurrentAid === (provider ?? undefined),
      'planning current-AID provider belongs to another live owner',
    )
  }
  /** Dynamic Source words require the actual Native/World/service/AID join;
   * raw authored fields remain baseline DATA, not current-word permission. */
  capturePlanningImageForAttack(
    population: AuthorityRuntimeReferencePlanningPopulation,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    aid: AuthorityOriginalCurrentAidAttackPlanningState,
    draft: ScriptTransactionDraft,
  ): AuthoritySourceGroundPlanningImage {
    const scope = this.#planningLive(true),
      n = groundNativeRoutes(),
      b = n.readAuthorityOriginalAttackNativeBindings(native)
    check(
      n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
      'actual active Native Ground capture required',
    )
    n.assertAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft, 'pre-motion')
    const physical = n.readAuthorityOriginalSourceAttackNativeOwners(b.world, native),
      state = n.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft)
    check(
      physical.ground === this && physical.manager === scope.manager && physical.maps === scope.maps,
      'actual Native Ground owner pair required',
    )
    n.assertAuthorityOriginalCurrentAidAttackPlanningState(
      aid,
      physical.currentAid,
      native,
      capture,
      draft,
      'pre-motion',
    )
    const supplement: GroundNativePlanning = {
      native: new WeakRef(native),
      capture: new WeakRef(capture),
      state: new WeakRef(state),
      aid: new WeakRef(aid),
      aidOwner: new WeakRef(physical.currentAid),
      draft: new WeakRef(draft),
    }
    return this.#capturePlanningImage(population, !!scope.history, supplement)
  }
  /** PC-owned read-only image. Dynamic peer words come from the actual
   * CurrentAid observation, independently of Native callback capabilities. */
  capturePlanningImageForPc(
    population: AuthorityRuntimeReferencePlanningPopulation,
    server: import('./AuthorityServer').AuthorityServer,
    services: import('./AuthorityServer').AuthorityServerPcPlanningServices,
    world: import('./AuthorityOriginalSpellWorld').default,
    parent: AuthorityEntity,
    aid: import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState,
    draft: ScriptTransactionDraft,
  ): AuthoritySourceGroundPlanningImage {
    const scope = this.#planningLive(true),
      r = pcGroundRoutes(),
      w = r.readAuthorityOriginalSourcePcPlanningOwners(world, parent),
      physical = r.readAuthorityServerPcPlanningServices(server, services, world, parent, draft)
    check(
      physical.ground === this && w.manager === scope.manager && w.maps === scope.maps,
      'actual PC Ground owner pair required',
    )
    r.assertAuthorityOriginalCurrentAidPcPlanningState(w.currentAid, aid, world, parent, draft, 'pre-motion')
    const pc: GroundPcPlanning = {
      server: new WeakRef(server),
      services,
      world: new WeakRef(world),
      player: new WeakRef(parent),
      aid: new WeakRef(aid),
      draft: new WeakRef(draft),
    }
    return this.#capturePlanningImage(population, !!scope.history, null, pc)
  }
  assertPlanningOffsetProvider(provider: ((actor: AuthorityEntity) => Point | null) | undefined): void {
    const scope = this.#scope
    check(scope && scope.sourceOffset === provider, 'planning source offset provider belongs to another live owner')
  }
  #planningLive(capture = false): Scope {
    const scope = this.#scope
    check(
      scope && (!capture || planningMapSize.call(this.#pending) === 0),
      'planning image requires quiescent source links',
    )
    return scope
  }
  /** Raw structural capture only. Caller performs the complete callbackful
   * validateCurrent/reference/Source reviews outside, followed by pure assert. */
  capturePlanningImage(population: AuthorityRuntimeReferencePlanningPopulation): AuthoritySourceGroundPlanningImage {
    return this.#capturePlanningImage(population, false)
  }
  /** NPC reservations use the actual retained ordering owner. Editor-order
   * worlds keep the original generic proof; no caller flag selects sharing. */
  capturePlanningImageForNpc(
    population: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningImage {
    const scope = this.#planningLive(true)
    return this.#capturePlanningImage(population, !!scope.history)
  }
  /** Explicit Source-only joined entry. The old generic capture contract is unchanged. */
  capturePlanningImageWithReferenceHistory(
    population: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningImage {
    return this.#capturePlanningImage(population, true)
  }
  #capturePlanningImage(
    population: AuthorityRuntimeReferencePlanningPopulation,
    joinedHistory: boolean,
    native: GroundNativePlanning | null = null,
    pc: GroundPcPlanning | null = null,
  ): AuthoritySourceGroundPlanningImage {
    const scope = this.#planningLive(true),
      state = this.#state,
      refs = readAuthorityRuntimeReferencePlanningPopulationForGroundCapture(scope.references, population),
      raw = createAuthorityRawPlanningData(),
      rowRecipes: AuthorityRawPlanningData[] = []
    // The raw planner snapshots authored words. Dynamic word owners require a
    // dedicated planning supplement before this callback-free proof can admit them.
    check(!scope.sourceCurrentAid || native || pc, 'dynamic current-AID planning supplement is unavailable')
    let minted: AuthoritySourceGroundPlanningImage | undefined, child: GroundPlanningImage['child'] | undefined
    try {
      child = scope.history
        ? joinedHistory
          ? {
              kind: 'history-joined',
              value: captureAuthorityRuntimeReferencePlanningGroundHistory(
                scope.references,
                population,
                scope.history,
                scope.initialRows,
                scope.manager,
              ),
            }
          : {
              kind: 'history',
              value: captureOriginalSourceHistoryPlanningLifetime(scope.history, scope.initialRows, scope.manager),
            }
        : (check(!joinedHistory, 'joined planning Ground requires Source history'),
          check(scope.editor, 'planning editor Source boundary unavailable'),
          {
            kind: 'editor',
            value: captureAuthorityEditorSpatialOrderPlanningLifetime(scope.editor, scope.initialRows, scope.manager),
          })
      const entries = readAuthorityRawPlanningMap(raw, state.entries),
        handles = readAuthorityRawPlanningMap(raw, state.handles),
        loaded = readAuthorityRawPlanningMap(raw, state.loaded),
        find = readAuthorityRawPlanningMap(raw, state.find),
        coverage = readAuthorityRawPlanningMap(raw, this.#coverage),
        maps = readAuthorityRawPlanningMap(raw, scope.maps),
        byKey = new Map<string, (typeof refs.rows)[number]>(),
        actorIndex = new Map<unknown, number>()
      readAuthorityRawPlanningRecord(raw, state)
      readAuthorityRawPlanningRecord(raw, scope)
      check(
        entries.length <= LIMIT && handles.length === entries.length && maps.length === scope.mapRows.length,
        'planning private Ground maps changed',
      )
      for (let i = 0; i < refs.rows.length; i++) byKey.set(refs.rows[i]!.row.key, refs.rows[i]!)
      for (let i = 0; i < refs.actors.length; i++) {
        const actor = planningDeref.call(refs.actors[i]!)
        check(actor, 'planning reference actor expired')
        actorIndex.set(actor, i)
      }
      for (let i = 0; i < scope.mapRows.length; i++) {
        const row = scope.mapRows[i]!,
          map = row.map,
          world = readAuthorityRawPlanningOwn(raw, map, 'world')
        check(
          planningMapGet.call(scope.maps, row.id) === map &&
            readAuthorityRawPlanningOwn(raw, map, 'id') === row.id &&
            readAuthorityRawPlanningOwn(raw, map, 'width') === row.width &&
            readAuthorityRawPlanningOwn(raw, map, 'height') === row.height &&
            readAuthorityRawPlanningOwn(raw, map, 'loadedSectorRegion') === row.region,
          'planning canonical geometry changed',
        )
        const ownManager = readAuthorityRawPlanningOwn(raw, map, 'entityManager')
        if (ownManager !== undefined) check(ownManager === scope.manager, 'planning map manager DATA changed')
        else {
          check(
            Object.getPrototypeOf(map) === GameMap.prototype,
            'planning map manager requires the exact known getter prototype',
          )
          pinAuthorityRawPlanningAccessor(raw, GameMap.prototype, 'entityManager', planningMapManager)
          check(
            readAuthorityRawPlanningOwn(raw, world, 'entityManager') === scope.manager,
            'planning world manager DATA changed',
          )
        }
        if (row.region) readAuthorityRawPlanningRecord(raw, row.region)
      }
      const rows: AuthoritySourceGroundPlanningRow[] = [],
        allActors = new Set<number>()
      // Per-entry DATA is partitioned without changing the exact root Maps,
      // full row order or the complete passive assertion boundary.
      for (let i = 0; i < entries.length; i++) {
        if (i % PLANNING_ROWS_PER_RECIPE === 0) rowRecipes.push(createAuthorityRawPlanningData())
        const entryRaw = rowRecipes[rowRecipes.length - 1]!
        const [key, unknownEntry] = entries[i]!,
          entry = unknownEntry as Entry,
          reference = byKey.get(entry.key)
        readAuthorityRawPlanningRecord(entryRaw, entry)
        readAuthorityRawPlanningRecord(entryRaw, entry.handle)
        check(
          key === entry.key &&
            reference &&
            reference.row.incarnation === entry.incarnation &&
            sameHandle(reference.row.handle, entry.handle) &&
            reference.row.typeId === entry.typeId &&
            reference.row.prototypeId === entry.prototypeId &&
            reference.row.active === entry.active &&
            reference.row.sourceRowKey === entry.sourceRowKey &&
            planningMapGet.call(state.handles, hkey(entry.handle)) === entry.key,
          'planning linked reference row changed',
        )
        if (!entry.actor && !entry.source) {
          check(
            !entry.active &&
              reference.actorIndex === null &&
              !entry.pose &&
              !entry.loaded &&
              !entry.find &&
              !entry.screenOffset &&
              entry.ordering === null,
            'planning inactive history retains execution facts',
          )
          rows.push(
            Object.freeze({
              key: entry.key,
              sourceRowKey: entry.sourceRowKey,
              incarnation: entry.incarnation,
              handle: Object.freeze({ low: entry.handle.low, high: entry.handle.high }),
              typeId: entry.typeId,
              prototypeId: entry.prototypeId,
              active: false,
              executable: false,
              actorIndex: null,
              pose: null,
              loaded: null,
              find: null,
              recordedScreenOffset: null,
              ordering: null,
              raw: null,
            }),
          )
          continue
        }
        let index: number | null = null,
          storedBaseFlags: number,
          effectiveBaseFlags: number,
          scriptOff: boolean | null = null,
          terrainWading: boolean | null = null,
          baseOffset: Point,
          visualRawAid: number | null,
          sceneryFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord,
          spellFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord,
          portalFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord
        if (entry.actor) {
          const actor = planningDeref.call(entry.actor) as AuthorityEntity | undefined
          check(actor, 'planning linked allocation expired')
          const found = actorIndex.get(actor)
          check(
            found !== undefined && reference.actorIndex === found && !allActors.has(found),
            'planning actor join changed',
          )
          index = found
          allActors.add(found)
          const base = readAuthorityRawPlanningOwn(entryRaw, actor, 'base'),
            map = readAuthorityRawPlanningOwn(entryRaw, actor, 'map'),
            location = readAuthorityRawPlanningPoint(
              entryRaw,
              readAuthorityRawPlanningField(entryRaw, base, 'location'),
            ),
            mapRow = scope.mapRows.find(row => row.map === map)
          check(mapRow, 'planning current actor map is foreign')
          if (entry.active)
            check(
              entry.pose &&
                mapRow.id === entry.pose.mapId &&
                location[0] === entry.pose.location[0] &&
                location[1] === entry.pose.location[1],
              'planning unjournaled physical movement',
            )
          storedBaseFlags = readAuthorityRawPlanningFlags(
            entryRaw,
            readAuthorityRawPlanningField(entryRaw, base, 'flags'),
            FLAGS,
          )
          effectiveBaseFlags = storedBaseFlags
          const off = readAuthorityRawPlanningField(entryRaw, actor, 'scriptOff'),
            wading = readAuthorityRawPlanningField(entryRaw, actor, 'terrainWading')
          check(off === undefined || typeof off === 'boolean', 'planning script Off DATA must be boolean')
          check(wading === undefined || typeof wading === 'boolean', 'planning terrain Wading DATA must be boolean')
          if (typeof off === 'boolean') {
            scriptOff = off
            effectiveBaseFlags = (off ? effectiveBaseFlags | 2 : effectiveBaseFlags & ~2) >>> 0
          }
          if (typeof wading === 'boolean') {
            terrainWading = wading
            effectiveBaseFlags = (wading ? effectiveBaseFlags | 0x20000 : effectiveBaseFlags & ~0x20000) >>> 0
          }
          baseOffset = readAuthorityRawPlanningPoint(entryRaw, readAuthorityRawPlanningField(entryRaw, base, 'offset'))
          const visual = readAuthorityRawPlanningOwn(entryRaw, actor, 'visual'),
            classes = visual === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, visual, 'classes'),
            current = classes === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, classes, 'current'),
            aid = current === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, current, 'rawId')
          if (visual !== undefined) readAuthorityRawPlanningField(entryRaw, visual, 'getCurrent')
          check(
            aid === undefined || (typeof aid === 'number' && Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff),
            'planning current raw AID is not uint32',
          )
          visualRawAid = aid === undefined ? null : (aid as number)
          const scenery = readAuthorityRawPlanningOwn(entryRaw, actor, 'scenery'),
            spell = readAuthorityRawPlanningOwn(entryRaw, actor, 'spell'),
            portal = readAuthorityRawPlanningOwn(entryRaw, actor, 'portal')
          if (entry.typeId === 3) {
            check(scenery, 'planning Scenery requires flags component')
            sceneryFlags = Object.freeze({
              available: true,
              value: readAuthorityRawPlanningFlags(
                entryRaw,
                readAuthorityRawPlanningField(entryRaw, scenery, 'flags'),
                SCENERY,
              ),
            })
          }
          if (spell !== undefined)
            spellFlags = Object.freeze({
              available: true,
              value: readAuthorityRawPlanningFlags(
                entryRaw,
                readAuthorityRawPlanningField(entryRaw, spell, 'flags'),
                SPELL,
              ),
            })
          if (portal !== undefined) {
            portalFlags = Object.freeze({
              available: true,
              value: readAuthorityRawPlanningFlags(
                entryRaw,
                readAuthorityRawPlanningField(entryRaw, portal, 'flags'),
                PORTAL,
              ),
            })
            readAuthorityRawPlanningField(entryRaw, portal, 'keyID')
            readAuthorityRawPlanningField(entryRaw, portal, 'keyUseSupported')
          }
        } else {
          check(reference.actorIndex === null && entry.source, 'planning metadata row lacks genuine source facts')
          const source = entry.source
          readAuthorityRawPlanningRecord(entryRaw, source)
          storedBaseFlags = source.baseFlags
          effectiveBaseFlags = storedBaseFlags
          baseOffset = point(readAuthorityRawPlanningArray(entryRaw, source.screenOffset))
          visualRawAid = source.currentArtId
          if (entry.typeId === 3) {
            check(source.sceneryFlags !== undefined, 'planning source Scenery flags missing')
            sceneryFlags = Object.freeze({ available: true, value: source.sceneryFlags })
          }
        }
        const recorded = entry.screenOffset ? point(readAuthorityRawPlanningArray(entryRaw, entry.screenOffset)) : null
        rows.push(
          Object.freeze({
            key: entry.key,
            sourceRowKey: entry.sourceRowKey,
            incarnation: entry.incarnation,
            handle: Object.freeze({ low: entry.handle.low, high: entry.handle.high }),
            typeId: entry.typeId,
            prototypeId: entry.prototypeId,
            active: entry.active,
            executable: index !== null,
            actorIndex: index,
            pose: planningTile(entryRaw, entry.pose),
            loaded: planningTile(entryRaw, entry.loaded),
            find: planningSector(entryRaw, entry.find),
            recordedScreenOffset: recorded,
            ordering: entry.ordering,
            raw: Object.freeze({
              storedBaseFlags,
              effectiveBaseFlags,
              scriptOff,
              terrainWading,
              baseOffset,
              visualRawAid,
              sceneryFlags,
              spellFlags,
              portalFlags,
            }),
          }),
        )
      }
      check(allActors.size === refs.actors.length, 'planning Ground omits an inactive or active registered allocation')
      const coverageRows: SourceGroundSector[] = [],
        loadedRows: { tile: SourceGroundTile; keys: readonly string[] }[] = [],
        findRows: { sector: SourceGroundSector; keys: readonly string[] }[] = []
      for (let i = 0; i < coverage.length; i++) {
        const [key, value] = coverage[i]!,
          sector = planningSector(raw, value as SourceGroundSector)!
        check(key === planningSectorKey(sector), 'planning coverage key changed')
        coverageRows.push(sector)
      }
      for (let i = 0; i < loaded.length; i++) {
        const [key, value] = loaded[i]!,
          keys = readAuthorityRawPlanningArray(raw, value)
        check(typeof key === 'string' && keys.length <= BUCKET, 'planning loaded bucket invalid')
        const parsed = planningParse(key) as [string, number, number],
          tile = Object.freeze({ mapId: parsed[0], location: Object.freeze([parsed[1], parsed[2]]) as Point })
        check(planningTileKey(tile) === key, 'planning loaded key is noncanonical')
        loadedRows.push(Object.freeze({ tile, keys: Object.freeze(keys as string[]) }))
      }
      for (let i = 0; i < find.length; i++) {
        const [key, value] = find[i]!,
          keys = readAuthorityRawPlanningArray(raw, value)
        check(typeof key === 'string' && keys.length <= BUCKET, 'planning Find bucket invalid')
        const parsed = planningParse(key) as [string, number, number],
          sector = Object.freeze({ mapId: parsed[0], sector: Object.freeze([parsed[1], parsed[2]]) as Point })
        check(planningSectorKey(sector) === key, 'planning Find key is noncanonical')
        findRows.push(Object.freeze({ sector, keys: Object.freeze(keys as string[]) }))
      }
      const cap: AuthoritySourceGroundPlanningImage = Object.freeze({
          profile: 'authority-source-ground-planning-image-v1',
          version: 1,
        }),
        binding: GroundPlanningImage = {
          canonicalLive: false,
          scope: new WeakRef(scope),
          state: new WeakRef(state),
          revision: new WeakRef(state.revision),
          epoch: this.#epoch,
          child,
          population,
          raw,
          rowRecipes: Object.freeze(rowRecipes),
          value: Object.freeze({
            rows: Object.freeze(rows),
            coverage: Object.freeze(coverageRows),
            loaded: Object.freeze(loadedRows),
            find: Object.freeze(findRows),
          }),
          actors: refs.actors,
        }
      planningWeakSet.call(this.#planningImages, cap, binding)
      if (native) planningWeakSet.call(groundNativeImages, cap, native)
      if (pc) planningWeakSet.call(groundPcImages, cap, pc)
      this.#planningOpen.add(cap)
      minted = cap
      planningImageAssert.call(this, cap)
      binding.canonicalLive = true
      return cap
    } catch (error) {
      if (minted) {
        planningWeakDelete.call(this.#planningImages, minted)
        this.#planningOpen.delete(minted)
      }
      if (child && child.kind !== 'editor') disposeOriginalSourceHistoryPlanningLifetime(child.value)
      else if (child) disposeAuthorityEditorSpatialOrderPlanningLifetime(child.value)
      disposeAuthorityRawPlanningData(raw)
      for (let i = 0; i < rowRecipes.length; i++) disposeAuthorityRawPlanningData(rowRecipes[i]!)
      throw error
    }
  }
  assertPlanningImage(
    cap: AuthoritySourceGroundPlanningImage,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): void {
    const scope = this.#planningLive(),
      binding =
        cap && typeof cap === 'object'
          ? (planningWeakGet.call(this.#planningImages, cap) as GroundPlanningImage | undefined)
          : undefined
    check(
      binding &&
        planningDeref.call(binding.scope) === scope &&
        planningDeref.call(binding.state) === this.#state &&
        planningDeref.call(binding.revision) === this.#state.revision &&
        binding.epoch === this.#epoch,
      'foreign, disposed or changed planning Ground image',
    )
    const native = planningWeakGet.call(groundNativeImages, cap) as GroundNativePlanning | undefined
    if (native) assertGroundNativePlanning(native)
    const pc = planningWeakGet.call(groundPcImages, cap) as GroundPcPlanning | undefined
    if (pc) assertGroundPcPlanning(this, pc)
    if (expectedPopulation !== undefined)
      check(binding.population === expectedPopulation, 'planning Ground image belongs to another reference population')
    assertAuthorityRuntimeReferencePlanningPopulation(scope.references, binding.population)
    if (binding.child.kind === 'history-joined') {
      this.#assertPlanningImageRaw(binding)
      check(scope.history, 'planning Source history boundary changed')
      assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
        scope.references,
        binding.population,
        binding.child.value,
        scope.history,
        scope.initialRows,
        scope.manager,
      )
    } else this.#assertPlanningImageData(binding, scope)
  }
  #assertPlanningImageRaw(binding: GroundPlanningImage): void {
    assertAuthorityRawPlanningData(binding.raw)
    for (let i = 0; i < binding.rowRecipes.length; i++) assertAuthorityRawPlanningData(binding.rowRecipes[i]!)
  }
  /** Generic and rewind paths ALWAYS retain the full History Map review. */
  #assertPlanningImageData(binding: GroundPlanningImage, scope: Scope): void {
    this.#assertPlanningImageRaw(binding)
    if (binding.child.kind !== 'editor') {
      check(scope.history, 'planning Source history boundary changed')
      assertOriginalSourceHistoryPlanningLifetime(binding.child.value, scope.history, scope.initialRows, scope.manager)
    } else {
      check(scope.editor, 'planning Source editor boundary changed')
      assertAuthorityEditorSpatialOrderPlanningLifetime(
        binding.child.value,
        scope.editor,
        scope.initialRows,
        scope.manager,
      )
    }
  }
  readPlanningImage(cap: AuthoritySourceGroundPlanningImage): AuthoritySourceGroundPlanningRows {
    planningImageAssert.call(this, cap)
    return (planningWeakGet.call(this.#planningImages, cap) as GroundPlanningImage).value
  }
  readPlanningActors(cap: AuthoritySourceGroundPlanningImage): readonly WeakRef<AuthorityEntity>[] {
    planningImageAssert.call(this, cap)
    return (planningWeakGet.call(this.#planningImages, cap) as GroundPlanningImage).actors
  }
  readPlanningSnapshot(
    cap: AuthoritySourceGroundPlanningImage,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningSnapshot {
    planningImageAssert.call(this, cap, expectedPopulation)
    const binding = planningWeakGet.call(this.#planningImages, cap) as GroundPlanningImage
    return planningFreeze({ value: binding.value, actors: binding.actors })
  }
  disposePlanningImage(cap: AuthoritySourceGroundPlanningImage): void {
    const binding =
      cap && typeof cap === 'object'
        ? (canonicalApply(canonicalWeakGet, this.#planningImages, [cap]) as GroundPlanningImage | undefined)
        : undefined
    if (!binding) return
    binding.canonicalLive = false
    if (binding.child.kind !== 'editor') disposeOriginalSourceHistoryPlanningLifetime(binding.child.value)
    else disposeAuthorityEditorSpatialOrderPlanningLifetime(binding.child.value)
    disposeAuthorityRawPlanningData(binding.raw)
    for (let i = 0; i < binding.rowRecipes.length; i++) disposeAuthorityRawPlanningData(binding.rowRecipes[i]!)
    planningWeakDelete.call(this.#planningImages, cap)
    this.#planningOpen.delete(cap)
  }

  /** Reuse the exact already-acquired full seed. No new Source walk, offset
   * supplier or ART provider runs here, and no live writer lane is activated. */
  captureCanonicalSnapshot(
    image: AuthoritySourceGroundPlanningImage,
    population: AuthorityRuntimeReferencePlanningPopulation,
    referenceView: AuthorityRuntimeReferenceSpatialView,
  ): AuthoritySourceGroundCanonicalSnapshot {
    const scope = this.#scope,
      state = this.#state,
      epoch = this.#epoch,
      binding =
        image && typeof image === 'object'
          ? (canonicalApply(canonicalWeakGet, this.#planningImages, [image]) as GroundPlanningImage | undefined)
          : undefined
    check(
      !this.#canonicalRetiring &&
        scope &&
        binding &&
        binding.canonicalLive &&
        canonicalLive(binding.scope) === scope &&
        canonicalLive(binding.state) === state &&
        binding.epoch === epoch &&
        canonicalLive(binding.revision) === state.revision &&
        binding.population === population,
      'foreign, disposed or changed canonical seed image',
    )
    assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
    const ref = readAuthorityRuntimeReferenceSpatialSnapshot(
        scope.references,
        referenceView,
        scope.manager,
        scope.maps,
      ),
      rows = new canonicalMapConstructor<string, AuthoritySourceGroundPlanningRow>(),
      handles = new canonicalMapConstructor<string, AuthoritySourceGroundPlanningRow>(),
      loaded = new canonicalMapConstructor<string, readonly string[]>(),
      find = new canonicalMapConstructor<string, readonly string[]>(),
      coverage = new canonicalSetConstructor<string>(),
      maps = new canonicalMapConstructor<string, Readonly<{ width: number; height: number }>>()
    check(
      binding && binding.population === population && ref.allocationRevision === state.revision,
      'canonical seed Reference/Ground revision differs',
    )
    const value = binding.value
    for (let index = 0; index < value.rows.length; index++) {
      const row = value.rows[index]!,
        member = readAuthorityRuntimeReferenceSpatialMember(
          scope.references,
          referenceView,
          scope.manager,
          scope.maps,
          row.handle,
        )
      check(
        member &&
          member.row.key === row.key &&
          member.row.sourceRowKey === row.sourceRowKey &&
          member.row.incarnation === row.incarnation &&
          member.row.active === row.active &&
          member.row.typeId === row.typeId &&
          member.row.prototypeId === row.prototypeId &&
          member.row.handle.low === row.handle.low &&
          member.row.handle.high === row.handle.high,
        'canonical seed allocation differs',
      )
      const actor = row.actorIndex === null ? null : canonicalLive(binding.actors[row.actorIndex]!),
        referenceActor = member.actor ? (canonicalLive(member.actor) as unknown as AuthorityEntity) : null
      check(
        actor === referenceActor &&
          !canonicalApply(canonicalGet, rows, [row.key]) &&
          !canonicalApply(canonicalGet, handles, [canonicalHandleKey(row.handle.low, row.handle.high)]),
        'canonical seed actor or key differs',
      )
      canonicalApply(canonicalSet, rows, [row.key, row])
      canonicalApply(canonicalSet, handles, [canonicalHandleKey(row.handle.low, row.handle.high), row])
    }
    for (let index = 0; index < value.coverage.length; index++) {
      const sector = value.coverage[index]!
      canonicalApply(canonicalAdd, coverage, [canonicalAddressKey(sector.mapId, sector.sector[0], sector.sector[1])])
    }
    for (let index = 0; index < scope.mapRows.length; index++) {
      const map = scope.mapRows[index]!
      canonicalApply(canonicalSet, maps, [map.id, canonicalFreeze({ width: map.width, height: map.height })])
    }
    for (let index = 0; index < value.loaded.length; index++) {
      const bucket = value.loaded[index]!,
        key = canonicalAddressKey(bucket.tile.mapId, bucket.tile.location[0], bucket.tile.location[1])
      check(!canonicalApply(canonicalGet, loaded, [key]), 'duplicate canonical loaded bucket')
      for (let at = 0; at < bucket.keys.length; at++) {
        const row = canonicalApply(canonicalGet, rows, [bucket.keys[at]!]) as
          | AuthoritySourceGroundPlanningRow
          | undefined
        check(
          row && row.active && row.raw && row.loaded && samePose(row.loaded, bucket.tile),
          'canonical loaded bucket row differs',
        )
      }
      canonicalApply(canonicalSet, loaded, [key, bucket.keys])
    }
    for (let index = 0; index < value.find.length; index++) {
      const bucket = value.find[index]!,
        key = canonicalAddressKey(bucket.sector.mapId, bucket.sector.sector[0], bucket.sector.sector[1])
      check(!canonicalApply(canonicalGet, find, [key]), 'duplicate canonical Find bucket')
      for (let at = 0; at < bucket.keys.length; at++) {
        const row = canonicalApply(canonicalGet, rows, [bucket.keys[at]!]) as
          | AuthoritySourceGroundPlanningRow
          | undefined
        check(
          row &&
            row.active &&
            row.find &&
            row.find.mapId === bucket.sector.mapId &&
            row.find.sector[0] === bucket.sector.sector[0] &&
            row.find.sector[1] === bucket.sector.sector[1],
          'canonical Find bucket row differs',
        )
      }
      canonicalApply(canonicalSet, find, [key, bucket.keys])
    }
    // All data below came from the genuine already-frozen parent. This new
    // captured-snapshot lane intentionally leaves full physical/raw closing
    // assertions to the original planning reservation, including before search.
    assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
    check(
      !this.#canonicalRetiring &&
        binding.canonicalLive &&
        this.#scope === scope &&
        this.#state === state &&
        this.#epoch === epoch &&
        canonicalApply(canonicalWeakGet, this.#planningImages, [image]) === binding,
      'canonical seed changed while indexing',
    )
    const cap: AuthoritySourceGroundCanonicalSnapshot = canonicalFreeze({
      profile: 'authority-source-ground-canonical-snapshot-v1',
      version: 1,
    })
    canonicalApply(canonicalWeakSet, this.#canonicalSnapshots, [
      cap,
      {
        scope: new canonicalWeakRef(scope),
        state: new canonicalWeakRef(state),
        epoch,
        image: new canonicalWeakRef(image),
        imageBinding: new canonicalWeakRef(binding),
        population: new canonicalWeakRef(population),
        references: new canonicalWeakRef(referenceView),
        value,
        actors: binding.actors,
        seed: canonicalFreeze({ value, actors: binding.actors }),
        rows,
        handles,
        loaded,
        find,
        coverage,
        maps,
      },
    ])
    return cap
  }
  #canonical(cap: AuthoritySourceGroundCanonicalSnapshot): CanonicalGroundSnapshot {
    const binding =
      cap && typeof cap === 'object'
        ? (canonicalApply(canonicalWeakGet, this.#canonicalSnapshots, [cap]) as CanonicalGroundSnapshot | undefined)
        : undefined
    check(binding && !this.#canonicalRetiring, 'foreign, disposing or disposed canonical captured snapshot')
    const scope = canonicalLive(binding.scope),
      image = canonicalLive(binding.image),
      parent = canonicalLive(binding.imageBinding),
      population = canonicalLive(binding.population),
      referenceView = canonicalLive(binding.references)
    check(
      parent.canonicalLive &&
        this.#scope === scope &&
        this.#state === canonicalLive(binding.state) &&
        this.#epoch === binding.epoch &&
        canonicalApply(canonicalWeakGet, this.#planningImages, [image]) === parent &&
        parent.population === population,
      'canonical captured snapshot parent or Ground epoch changed',
    )
    assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
    return binding
  }
  /** Private generation/lifetime only. This makes no mutable ECS/raw verdict. */
  assertCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): void {
    this.#canonical(cap)
  }
  readCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): AuthoritySourceGroundPlanningRows {
    return this.#canonical(cap).value
  }
  readCanonicalSeed(cap: AuthoritySourceGroundCanonicalSnapshot): AuthoritySourceGroundPlanningSnapshot {
    return this.#canonical(cap).seed
  }
  #canonicalMember(binding: CanonicalGroundSnapshot, row: AuthoritySourceGroundPlanningRow): void {
    const scope = canonicalLive(binding.scope),
      member = readAuthorityRuntimeReferenceSpatialMember(
        scope.references,
        canonicalLive(binding.references),
        scope.manager,
        scope.maps,
        row.handle,
      )
    check(
      member &&
        member.row.key === row.key &&
        member.row.incarnation === row.incarnation &&
        member.row.active === row.active,
      'canonical selected allocation expired',
    )
    const actor = row.actorIndex === null ? null : canonicalLive(binding.actors[row.actorIndex]!),
      referenceActor = member.actor ? (canonicalLive(member.actor) as unknown as AuthorityEntity) : null
    check(actor === referenceActor, 'canonical selected actor expired')
  }
  readCanonicalRow(
    cap: AuthoritySourceGroundCanonicalSnapshot,
    low: number,
    high: number,
  ): AuthoritySourceGroundPlanningRow | null {
    const binding = this.#canonical(cap)
    check(
      canonicalDword(low) && canonicalDword(high) && (low !== 0 || high !== 0),
      'canonical selected handle requires two nonzero-domain DWORDs',
    )
    const row = canonicalApply(canonicalGet, binding.handles, [canonicalHandleKey(low, high)]) as
      | AuthoritySourceGroundPlanningRow
      | undefined
    if (!row) return null
    this.#canonicalMember(binding, row)
    return row
  }
  #canonicalAddress(binding: CanonicalGroundSnapshot, mapId: string, x: number, y: number, sector: boolean): string {
    check(
      typeof mapId === 'string' &&
        typeof x === 'number' &&
        typeof y === 'number' &&
        canonicalInteger(x) &&
        canonicalInteger(y) &&
        x >= 0 &&
        y >= 0 &&
        x <= 0x7fffffff &&
        y <= 0x7fffffff,
      'canonical address requires scalar coordinates',
    )
    const map = canonicalApply(canonicalGet, binding.maps, [mapId]) as
      | Readonly<{ width: number; height: number }>
      | undefined
    check(
      map && x < map.width * (sector ? 1 : 64) && y < map.height * (sector ? 1 : 64),
      'canonical address is outside its captured map',
    )
    const sx = sector ? x : canonicalFloor(x / 64),
      sy = sector ? y : canonicalFloor(y / 64)
    check(
      canonicalApply(canonicalHas, binding.coverage, [canonicalAddressKey(mapId, sx, sy)]),
      'canonical query lacks captured loaded coverage',
    )
    return canonicalAddressKey(mapId, x, y)
  }
  queryCanonicalLoadedRows(
    cap: AuthoritySourceGroundCanonicalSnapshot,
    mapId: string,
    x: number,
    y: number,
    typeMask: number,
    exclusionMask = 3,
  ): readonly AuthoritySourceGroundPlanningRow[] {
    const binding = this.#canonical(cap)
    check(
      canonicalDword(typeMask) && typeMask <= 0x3ffff && canonicalDword(exclusionMask),
      'canonical query masks are outside native domains',
    )
    const key = this.#canonicalAddress(binding, mapId, x, y, false),
      keys = canonicalApply(canonicalGet, binding.loaded, [key]) as readonly string[] | undefined,
      result: AuthoritySourceGroundPlanningRow[] = []
    if (keys)
      for (let index = 0; index < keys.length; index++) {
        const row = canonicalApply(canonicalGet, binding.rows, [keys[index]!]) as AuthoritySourceGroundPlanningRow
        this.#canonicalMember(binding, row)
        if ((typeMask & (1 << row.typeId)) !== 0 && (row.raw!.effectiveBaseFlags & exclusionMask) === 0)
          canonicalAppend(result, row)
      }
    return canonicalFreeze(result)
  }
  queryCanonicalFindRows(
    cap: AuthoritySourceGroundCanonicalSnapshot,
    mapId: string,
    x: number,
    y: number,
  ): readonly AuthoritySourceGroundPlanningRow[] {
    const binding = this.#canonical(cap),
      key = this.#canonicalAddress(binding, mapId, x, y, true),
      keys = canonicalApply(canonicalGet, binding.find, [key]) as readonly string[] | undefined,
      result: AuthoritySourceGroundPlanningRow[] = []
    if (keys)
      for (let index = 0; index < keys.length; index++) {
        const row = canonicalApply(canonicalGet, binding.rows, [keys[index]!]) as AuthoritySourceGroundPlanningRow
        this.#canonicalMember(binding, row)
        canonicalAppend(result, row)
      }
    return canonicalFreeze(result)
  }
  disposeCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): void {
    if (cap && typeof cap === 'object') canonicalApply(canonicalWeakDelete, this.#canonicalSnapshots, [cap])
  }

  #live(): Scope {
    const scope = this.#scope
    check(scope, 'disposed source ground order')
    check(
      scope.maps.size === scope.mapRows.length &&
        scope.manager.gameEngine.options.headless === true &&
        scope.manager.systems.size === 0 &&
        scope.mapRows.every(
          row =>
            scope.maps.get(row.id) === row.map &&
            row.map.id === row.id &&
            row.map.entityManager === (scope.manager as unknown) &&
            row.map.width === row.width &&
            row.map.height === row.height &&
            row.map.loadedSectorRegion === row.region &&
            matchesRegionSignature(row),
        ),
      'world geometry or allocation changed',
    )
    if (scope.history) readOriginalSourceHistory(scope.history, scope.initialRows, scope.manager)
    else {
      check(scope.editor, 'editor initial link boundary unavailable')
      readAuthorityEditorSpatialOrder(scope.editor, scope.initialRows, scope.manager)
    }
    return scope
  }
  #tile(value: unknown): SourceGroundTile {
    const input = data(value, ['mapId', 'location']),
      map = typeof input.mapId === 'string' ? this.#scope?.maps.get(input.mapId) : undefined,
      location = point(input.location)
    check(
      map && location[0] >= 0 && location[1] >= 0 && location[0] < map.width * 64 && location[1] < map.height * 64,
      'tile outside canonical world',
    )
    return Object.freeze({ mapId: input.mapId as string, location })
  }
  #sector(value: unknown): SourceGroundSector {
    const input = data(value, ['mapId', 'sector']),
      map = typeof input.mapId === 'string' ? this.#scope?.maps.get(input.mapId) : undefined,
      sector = point(input.sector)
    check(
      map && sector[0] >= 0 && sector[1] >= 0 && sector[0] < map.width && sector[1] < map.height,
      'sector outside canonical world',
    )
    return Object.freeze({ mapId: input.mapId as string, sector })
  }
  #covered(tile: SourceGroundTile): void {
    check(this.#coverage.has(skey(sectorAt(tile))), 'query requires complete already-loaded source coverage')
  }
  /** Exact service pairing only; this does not select a current map, enumerate
   * the world, or turn a raw handle into an execution capability. */
  assertReferences(references: AuthorityRuntimeReferences): void {
    check(this.#live().references === references, 'source ground order belongs to different runtime references')
  }
  /** Current callback topology only. Never substitutes for #live, Raw,
   * allocation, Source or lifetime validation. Unknown shapes use old fences. */
  canShareRoutePairingClose(
    query: AuthoritySourceGroundRouteQuery,
    references: AuthorityRuntimeReferences,
    pairing: unknown,
  ): boolean {
    const proof = routeApply(routeMapGet, this.#routeQueries, [query]) as RouteQueryProof | undefined,
      scope = this.#scope
    if (
      !proof ||
      !scope ||
      pairing !== routeOriginalPairing ||
      routeApply(planningDeref, proof.scope, []) !== scope ||
      routeApply(planningDeref, proof.state, []) !== this.#state ||
      proof.epoch !== this.#epoch ||
      !callbackFreeMetadataGlobals()
    )
      return false
    const actualReferences = callbackFreeMetadataOwn(scope, 'references'),
      maps = callbackFreeMetadataOwn(scope, 'maps'),
      manager = callbackFreeMetadataOwn(scope, 'manager'),
      rows = callbackFreeMetadataOwn(scope, 'mapRows'),
      history = callbackFreeMetadataOwn(scope, 'history'),
      editor = callbackFreeMetadataOwn(scope, 'editor'),
      initial = callbackFreeMetadataOwn(scope, 'initialRows')
    if (
      !actualReferences ||
      actualReferences.value !== references ||
      !maps ||
      !manager ||
      !rows ||
      !history ||
      !editor ||
      !initial ||
      !callbackFreeMetadataMap(maps.value, true)
    )
      return false
    const engine = callbackFreeMetadataOwn(manager.value, 'gameEngine'),
      systems = callbackFreeMetadataOwn(manager.value, 'systems'),
      options = engine && callbackFreeMetadataOwn(engine.value, 'options')
    if (
      !engine ||
      !systems ||
      !options ||
      !callbackFreeMetadataOwn(options.value, 'headless') ||
      !callbackFreeMetadataMap(systems.value, false)
    )
      return false
    const count = callbackFreeMetadataArray(rows.value)
    if (count === null) return false
    for (let i = 0; i < count; i++) {
      const entry = callbackFreeMetadataOwn(rows.value, routeString(i)),
        row = entry?.value
      const id = callbackFreeMetadataOwn(row, 'id'),
        map = callbackFreeMetadataOwn(row, 'map'),
        width = callbackFreeMetadataOwn(row, 'width'),
        height = callbackFreeMetadataOwn(row, 'height'),
        region = callbackFreeMetadataOwn(row, 'region'),
        signature = callbackFreeMetadataOwn(row, 'regionSignature')
      if (
        !id ||
        !map ||
        !width ||
        !height ||
        !region ||
        !signature ||
        !callbackFreeMetadataOwn(map.value, 'id') ||
        !callbackFreeMetadataOwn(map.value, 'width') ||
        !callbackFreeMetadataOwn(map.value, 'height') ||
        !callbackFreeMetadataOwn(map.value, 'loadedSectorRegion') ||
        !callbackFreeMetadataJson(region.value)
      )
        return false
      const direct = callbackFreeMetadataOwn(map.value, 'entityManager')
      if (!direct) {
        if (!callbackFreeMetadataAccessor(map.value, 'entityManager', planningMapManager)) return false
        const world = callbackFreeMetadataOwn(map.value, 'world')
        if (!world || !callbackFreeMetadataOwn(world.value, 'entityManager')) return false
      }
    }
    return history.value
      ? isOriginalSourceHistoryMetadataCallbackFree(
          history.value,
          initial.value as OriginalRuntimeInitialRows,
          manager.value as Manager,
        )
      : !!editor.value &&
          isAuthorityEditorSpatialMetadataCallbackFree(
            editor.value,
            initial.value as OriginalRuntimeInitialRows,
            manager.value as Manager,
          )
  }
  /** Geometry/source admission only; this does not enumerate or grant a query. */
  assertCovered(tile: SourceGroundTile): void {
    this.#live()
    this.#covered(this.#tile(tile))
  }
  #pose(actor: AuthorityEntity): SourceGroundTile {
    return this.#tile({ mapId: actor.map.id, location: [actor.base.location.x, actor.base.location.y] })
  }
  #matchesPhysicalPose(actor: AuthorityEntity, entry: Entry): boolean {
    const mapId = actor.map.id,
      x = actor.base.location.x,
      y = actor.base.location.y,
      map = typeof mapId === 'string' ? this.#scope?.maps.get(mapId) : undefined
    check(signedCoordinate(x) && signedCoordinate(y), 'signed32 coordinate pair required')
    check(map && x >= 0 && y >= 0 && x < map.width * 64 && y < map.height * 64, 'tile outside canonical world')
    const expected = entry.pose
    check(expected, 'unjournaled physical movement')
    return mapId === expected.mapId && x === expected.location[0] && y === expected.location[1]
  }
  /** A null result keeps the original pose-provider and allocation sequence. */
  #plainPhysicalPose(actor: AuthorityEntity, entry: Entry, scope: Scope): boolean | null {
    const map = routePrefixField(actor, 'map'),
      base = routePrefixField(actor, 'base'),
      location = routePrefixField(base, 'location'),
      mapId = routePrefixField(map, 'id'),
      x = routePrefixField(location, 'x'),
      y = routePrefixField(location, 'y'),
      width = routePrefixField(map, 'width'),
      height = routePrefixField(map, 'height'),
      pose = routePrefixField(entry, 'pose'),
      expected = routePrefixField(pose, 'location'),
      expectedMap = routePrefixField(pose, 'mapId'),
      expectedX = routePrefixField(expected, '0'),
      expectedY = routePrefixField(expected, '1')
    if (
      typeof mapId !== 'string' ||
      typeof expectedMap !== 'string' ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !routePrefixIsInteger(x) ||
      !routePrefixIsInteger(y) ||
      x < 0 ||
      y < 0 ||
      x > 0x7fffffff ||
      y > 0x7fffffff ||
      typeof expectedX !== 'number' ||
      typeof expectedY !== 'number' ||
      typeof width !== 'number' ||
      typeof height !== 'number' ||
      routePrefixField(scope.maps, 'get') !== routeMapGet ||
      routeApply(routeMapGet, scope.maps, [mapId]) !== map
    )
      return null
    check(x >= 0 && y >= 0 && x < width * 64 && y < height * 64, 'tile outside canonical world')
    return mapId === expectedMap && x === expectedX && y === expectedY
  }
  #entry(
    row: AuthorityRuntimeReferenceRow,
    source: OriginalSourceHistoryObject | null,
    pose: SourceGroundTile | null,
    actor: AuthorityEntity | null,
    candidate?: Candidate,
  ): Entry {
    check(actor === null || actor instanceof Entity, 'real execution allocation required')
    const allocated = actor as unknown as Entity | null,
      lease =
        allocated && this.#scope!.manager.entities.get(allocated.id) === allocated
          ? this.#scope!.manager.captureEntityAllocation(allocated)
          : null
    if (!row.active)
      return {
        key: row.key,
        sourceRowKey: row.sourceRowKey,
        incarnation: row.incarnation,
        handle: row.handle,
        typeId: row.typeId,
        prototypeId: row.prototypeId,
        source,
        actor: actor ? new WeakRef(actor as unknown as Entity) : null,
        lease,
        active: false,
        pose: null,
        loaded: null,
        find: null,
        screenOffset: null,
        ordering: null,
      }
    check(pose, 'active allocation requires an explicit pose')
    const entry: Entry = {
        key: row.key,
        sourceRowKey: row.sourceRowKey,
        incarnation: row.incarnation,
        handle: row.handle,
        typeId: row.typeId,
        prototypeId: row.prototypeId,
        source,
        actor: actor ? new WeakRef(actor as unknown as Entity) : null,
        pose,
        loaded: null,
        find: null,
        lease,
        active: true,
        screenOffset: Object.freeze([0, 0]) as Point,
        ordering: '',
      },
      facts = this.#facts(entry, undefined, candidate)
    if (source)
      check(
        ordering(facts) === ordering(source) &&
          facts.screenOffset[0] === source.screenOffset[0] &&
          facts.screenOffset[1] === source.screenOffset[1],
        'initial current ordering fields differ from source history',
      )
    return { ...entry, screenOffset: facts.screenOffset, ordering: ordering(facts) }
  }
  #review(
    entry: Entry,
    physical: boolean,
    candidate?: Candidate,
    plainPose = false,
    readAllocation?: AllocationRowReader,
  ): AuthorityEntity | null {
    const scope = this.#live(),
      share =
        physical &&
        plainPose &&
        routeOwnData(entry, 'actor')?.value &&
        AuthorityRuntimeReferences.isOrdinaryGroundAllocationReader(
          scope.references,
          routePrefixField(scope.references, 'allocationRow'),
        ) &&
        routeOwnData(entry, 'active') &&
        routeOwnData(entry, 'pose') &&
        routeOwnData(entry, 'lease'),
      pending = candidate?.members?.get(entry.key),
      provisional =
        pending && sameHandle(pending.row.handle, entry.handle) && pending.row.incarnation === entry.incarnation,
      allocation = provisional
        ? pending
        : readAllocation
          ? readAllocation(entry.handle)
          : scope.references.allocationRow(entry.handle),
      actor = entry.actor?.deref() as AuthorityEntity | undefined
    check(
      allocation &&
        allocation.row.key === entry.key &&
        sameHandle(allocation.row.handle, entry.handle) &&
        allocation.row.sourceRowKey === entry.sourceRowKey &&
        allocation.row.incarnation === entry.incarnation &&
        allocation.row.typeId === entry.typeId &&
        allocation.row.prototypeId === entry.prototypeId &&
        (provisional || allocation.row.active === entry.active),
      'linked allocation or active epoch changed',
    )
    if (entry.actor) {
      const currentLease =
        share && actor && entry.lease
          ? readManagerEntityAllocationLeaseCurrent(scope.manager, actor as unknown as Entity, entry.lease)
          : null
      check(
        actor && allocation.actor === actor && (!entry.lease || (currentLease ?? entry.lease.isCurrent())),
        'linked allocation expired',
      )
      if (physical && entry.active) {
        const passivePose = currentLease === true ? this.#plainPhysicalPose(actor, entry, scope) : null
        check(passivePose ?? (entry.pose && this.#matchesPhysicalPose(actor, entry)), 'unjournaled physical movement')
        const current = passivePose === null ? this.#facts(entry) : this.#actorFacts(entry, actor)
        check(
          entry.screenOffset &&
            current.screenOffset[0] === entry.screenOffset[0] &&
            current.screenOffset[1] === entry.screenOffset[1],
          'unjournaled screen offset mutation',
        )
        check(
          (this.#factOrders.get(current) ?? ordering(current)) === entry.ordering,
          'unjournaled ordering input mutation',
        )
      }
      return actor
    }
    check((entry.source || !entry.active) && allocation.actor === null, 'metadata-only row became executable')
    return null
  }
  #facts(entry: Entry, offset?: Point, candidate?: Candidate): OriginalGroundOrderObject {
    const actor = this.#review(entry, false, candidate)
    if (!actor) {
      check(entry.source, 'inactive allocation has no ordering facts')
      return Object.freeze({ ...entry.source, id: entry.key })
    }
    return this.#actorFacts(entry, actor, offset)
  }
  #actorFacts(entry: Entry, actor: AuthorityEntity, offset?: Point): OriginalGroundOrderObject {
    let baseFlags = bits(actor.base.flags, FLAGS)
    if (typeof actor.scriptOff === 'boolean') baseFlags = (actor.scriptOff ? baseFlags | 2 : baseFlags & ~2) >>> 0
    if (typeof actor.terrainWading === 'boolean')
      baseFlags = (actor.terrainWading ? baseFlags | 0x20000 : baseFlags & ~0x20000) >>> 0
    if (entry.typeId === 3) check(actor.scenery?.flags, 'current Scenery ordering requires an explicit flags component')
    const supplied = offset ?? this.#scope!.sourceOffset?.(actor),
      current = actor.visual?.getCurrent(),
      canonicalAid = this.#scope!.sourceCurrentAid?.(actor)
    check(
      canonicalAid == null || (Number.isSafeInteger(canonicalAid) && canonicalAid >= 0 && canonicalAid <= 0xffffffff),
      'canonical current AID must be uint32 or absent',
    )
    check(
      supplied != null || actor.base.offset,
      'current screen offset requires an explicit field or authoritative reader',
    )
    const suppliedPoint = supplied == null ? null : point(supplied),
      x = suppliedPoint ? suppliedPoint[0] : actor.base.offset!.x,
      y = suppliedPoint ? suppliedPoint[1] : actor.base.offset!.y
    if (!suppliedPoint) check(signedCoordinate(x) && signedCoordinate(y), 'signed32 coordinate pair required')
    const currentArtId =
        canonicalAid ??
        current?.rawId ??
        (entry.source && entry.typeId !== 0 && entry.typeId !== 1 ? entry.source.currentArtId : null),
      sceneryFlags = entry.typeId === 3 ? bits(actor.scenery!.flags, SCENERY) : undefined,
      previous = this.#factDtos.get(entry)
    // Reuse only an immutable DTO after ALL current allocation, flags, offset
    // supplier, visual and point reads above have completed. No live verdict
    // or callback-spanning world/pose validation result is retained.
    if (
      previous &&
      previous.id === entry.key &&
      Object.is(previous.type, entry.typeId) &&
      Object.is(previous.baseFlags, baseFlags) &&
      Object.is(previous.screenOffset[0], x) &&
      Object.is(previous.screenOffset[1], y) &&
      Object.is(previous.currentArtId, currentArtId) &&
      Object.is(previous.sceneryFlags, sceneryFlags)
    )
      return previous
    const screenOffset = suppliedPoint ?? Object.freeze([x, y] as const)
    const facts = Object.freeze({
        id: entry.key,
        type: entry.typeId,
        baseFlags,
        screenOffset,
        currentArtId,
        ...(sceneryFlags === undefined ? {} : { sceneryFlags }),
      }),
      order = ordering(facts)
    this.#factDtos.set(entry, facts)
    this.#factOrders.set(facts, order)
    return facts
  }
  #captureReadJournal(prepared: PreparedSourceGroundOrder, token: object): void {
    const candidate = routeApply(routeMapGet, this.#pending, [token]) as Candidate | undefined,
      scope = this.#scope
    if (!candidate || routeIsProxy(candidate) || !scope) return
    const before = routeOwnData(candidate, 'before'),
      epoch = routeOwnData(candidate, 'epoch'),
      kind = routeOwnData(candidate, 'kind'),
      status = routeOwnData(candidate, 'status'),
      allocations = routeOwnData(candidate, 'allocations'),
      registry = routeOwnData(candidate, 'registry'),
      revision = routeOwnData(this.#state, 'revision')
    if (
      before?.value !== this.#state ||
      epoch?.value !== this.#epoch ||
      kind?.value !== 'journal' ||
      status?.value !== 'sealed' ||
      !revision ||
      !revision.value ||
      typeof revision.value !== 'object'
    )
      return
    const proof: ReadJournal = {
      token,
      scope: new routeWeakRef(scope),
      candidate: new routeWeakRef(candidate),
      before: new routeWeakRef(this.#state),
      revision: new routeWeakRef(revision.value),
      beforeEpoch: this.#epoch,
      allocations:
        allocations?.value && typeof allocations.value === 'object' ? new routeWeakRef(allocations.value) : null,
      registry: registry?.value && typeof registry.value === 'object' ? new routeWeakRef(registry.value) : null,
      phase: 'sealed',
      appliedEpoch: -1,
      rollbackEpoch: -1,
    }
    routeApply(planningWeakSet, this.#readJournalCandidates, [candidate, proof])
    routeApply(planningWeakSet, this.#readJournalReceipts, [prepared, proof])
  }
  #markReadJournal(candidate: Candidate, phase: ReadJournal['phase']): void {
    const proof = routeApply(planningWeakGet, this.#readJournalCandidates, [candidate]) as ReadJournal | undefined
    if (!proof) return
    if (phase === 'discarded' && (proof.phase === 'undone' || proof.phase === 'published')) return
    proof.phase = phase
    if (phase === 'applied') proof.appliedEpoch = this.#epoch
    if (phase === 'undone') proof.rollbackEpoch = this.#epoch
  }
  #referenceRevision(scope: Scope, state: State, observed: object): boolean {
    if (observed === state.revision) return true
    if (state !== this.#state) return false
    let matched = false
    routeApply(routeForEach, this.#pending, [
      (candidate: Candidate) => {
        const proof = routeApply(planningWeakGet, this.#readJournalCandidates, [candidate]) as ReadJournal | undefined
        if (
          matched ||
          !proof ||
          proof.phase !== 'sealed' ||
          routeApply(planningDeref, proof.scope, []) !== scope ||
          routeApply(planningDeref, proof.before, []) !== state ||
          proof.beforeEpoch !== this.#epoch ||
          routeApply(planningDeref, proof.revision, []) !== state.revision ||
          routeApply(planningDeref, proof.candidate, []) !== candidate ||
          routeApply(routeMapGet, this.#pending, [proof.token]) !== candidate ||
          routeIsProxy(candidate)
        )
          return
        const before = routeOwnData(candidate, 'before'),
          epoch = routeOwnData(candidate, 'epoch'),
          kind = routeOwnData(candidate, 'kind'),
          status = routeOwnData(candidate, 'status'),
          allocations = routeOwnData(candidate, 'allocations'),
          registry = routeOwnData(candidate, 'registry'),
          current = !routeIsProxy(scope.manager)
            ? (readOwnedRegistryProperty(scope.manager, 'entities') ??
              callbackFreeMetadataOwn(scope.manager, 'entities')?.value)
            : undefined,
          a = proof.allocations
            ? (routeApply(planningDeref, proof.allocations, []) as AuthorityRuntimeReferenceCandidate | undefined)
            : undefined,
          r = proof.registry
            ? (routeApply(planningDeref, proof.registry, []) as ReadonlyMap<string, Entity> | undefined)
            : undefined
        if (
          before?.value !== state ||
          epoch?.value !== this.#epoch ||
          kind?.value !== 'journal' ||
          status?.value !== 'sealed' ||
          !a ||
          !r ||
          allocations?.value !== a ||
          registry?.value !== r ||
          current !== r
        )
          return
        matched = matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision(
          scope.references,
          a,
          scope.manager,
          r,
          state.revision,
          observed,
        )
      },
    ])
    return matched
  }
  assertPreparedRouteRead(prepared: PreparedSourceGroundOrder, expectedEpoch: number): void {
    const proof = routeApply(planningWeakGet, this.#readJournalReceipts, [prepared]) as ReadJournal | undefined,
      candidate = proof && (routeApply(planningDeref, proof.candidate, []) as Candidate | undefined)
    check(
      proof &&
        candidate &&
        proof.phase === 'sealed' &&
        routeApply(routeMapGet, this.#pending, [proof.token]) === candidate &&
        routeApply(planningDeref, proof.scope, []) === this.#scope &&
        routeApply(planningDeref, proof.before, []) === this.#state &&
        proof.beforeEpoch === expectedEpoch &&
        this.#epoch === expectedEpoch &&
        routeApply(planningDeref, proof.revision, []) === this.#state.revision,
      'Route requires its genuine prepared Ground before-State/epoch',
    )
  }
  readPreparedRouteRollbackRevision(prepared: PreparedSourceGroundOrder, expectedEpoch: number): number {
    const proof = routeApply(planningWeakGet, this.#readJournalReceipts, [prepared]) as ReadJournal | undefined
    check(
      proof &&
        routeApply(planningDeref, proof.scope, []) === this.#scope &&
        routeApply(planningDeref, proof.before, []) === this.#state &&
        routeApply(planningDeref, proof.revision, []) === this.#state.revision &&
        proof.beforeEpoch === expectedEpoch &&
        ((proof.phase === 'undone' && proof.rollbackEpoch === this.#epoch) ||
          (proof.phase === 'discarded' && proof.appliedEpoch === -1 && this.#epoch === proof.beforeEpoch)),
      'Route Ground rebase requires its actual completed undo or uninstalled discard',
    )
    return this.#epoch
  }
  #validate(
    state: State,
    requireRevision = true,
    splice?: Map<string, OriginalGroundOrderObject | null>,
    plainPose = false,
    readAllocation?: AllocationRowReader,
  ): void {
    const scope = this.#live()
    if (requireRevision)
      check(
        this.#referenceRevision(scope, state, scope.references.allocationRevision()),
        'runtime allocation table changed without a link journal',
      )
    const registrySize = scope.manager.entities.size
    let actors = 0
    for (const entry of state.entries.values()) if (entry.actor !== null) actors++
    check(registrySize === actors, 'execution registry membership changed without acquisition admission')
    for (const entry of state.entries.values()) {
      this.#review(entry, true, undefined, plainPose, readAllocation)
      if (entry.loaded) {
        this.#covered(entry.loaded)
        check(
          entry.active && entry.pose && samePose(entry.loaded, entry.pose),
          'loaded membership differs from physical pose',
        )
      }
      if (entry.find)
        check(
          entry.active && entry.pose && sectorContains(entry.find, entry.pose),
          'Find membership differs from physical sector',
        )
      if (!entry.active)
        check(
          entry.pose === null && entry.screenOffset === null && entry.ordering === null && !entry.loaded && !entry.find,
          'inactive history cannot retain links or physical execution state',
        )
      if (splice?.has(entry.key)) this.#captureSpliceFacts(entry, splice)
    }
  }
  #captureSpliceFacts(entry: Entry, splice: Map<string, OriginalGroundOrderObject | null>): void {
    // The preceding physical review refreshed the executable DTO. Metadata
    // rows supply their original ordering data directly.
    const facts = entry.actor
      ? this.#factDtos.get(entry)
      : entry.source && Object.freeze({ ...entry.source, id: entry.key })
    check(entry.loaded && facts, 'audited splice requires a loaded row with ordering facts')
    splice.set(entry.key, facts)
  }
  #poseGuard(state: State): void {
    // A query into the NEW tile must detect an omitted old link too. Reviewing
    // only that tile's bucket would silently return an incomplete empty list.
    // This scans selected execution poses, not the full source metadata graph
    // or registry snapshots; allocation-table identity handles additions/ABA.
    const scope = this.#scope!
    let actors = 0
    for (const entry of state.entries.values())
      if (entry.actor) {
        actors++
        this.#review(entry, true)
      }
    check(scope.manager.entities.size === actors, 'execution registry membership changed without acquisition admission')
  }
  #routePrefixCurrent: RoutePrefixWork | null = null
  #routePrefixExecuting: RoutePrefixWork | null = null
  #routePrefixNative = 0
  #routePrefixFallback = 0
  #routePrefixFaults = 0
  #routePrefixRevoke(work: RoutePrefixWork): void {
    if (!work.native) return
    work.native = false
    if (this.#routePrefixExecuting === work) this.#routePrefixExecuting = null
    if (work.metadata) routePrefixReferenceRevoke(work.metadata.references, work.operation)
  }
  #routePoseCapture(): AuthoritySourceGroundRouteQuery {
    const scope = this.#scope,
      state = this.#state,
      epoch = this.#epoch
    check(scope, 'disposed source ground order')
    let minted: AuthoritySourceGroundRouteQuery | undefined
    const raw = createAuthorityLookupPlanningData()
    let cohort: EntityPlanningAllocationCohort | undefined,
      allocationCount = 0
    try {
      const registry = readAuthorityLookupPlanningOwn(raw, scope.manager, 'entities') as ReadonlyMap<string, Entity>,
        memberCount = recordAuthorityLookupPlanningMap(raw, registry)
      cohort = beginManagerPlanningAllocationCohort(scope.manager, registry)
      recordAuthorityLookupPlanningMap(raw, scope.maps)
      for (let i = 0; i < scope.mapRows.length; i++) {
        const row = scope.mapRows[i]!,
          map = row.map,
          world = readAuthorityLookupPlanningOwn(raw, map, 'world')
        check(
          routeApply(planningMapGet, scope.maps, [row.id]) === map &&
            readAuthorityLookupPlanningOwn(raw, map, 'id') === row.id &&
            readAuthorityLookupPlanningOwn(raw, map, 'width') === row.width &&
            readAuthorityLookupPlanningOwn(raw, map, 'height') === row.height &&
            readAuthorityLookupPlanningOwn(raw, map, 'loadedSectorRegion') === row.region,
          'route physical map geometry changed',
        )
        const ownManager = readAuthorityLookupPlanningOwn(raw, map, 'entityManager')
        if (ownManager !== undefined) check(ownManager === scope.manager, 'route physical map manager changed')
        else {
          check(routeGetPrototype(map) === GameMap.prototype, 'route physical map manager requires known getter')
          pinAuthorityLookupPlanningPrototype(raw, map, GameMap.prototype)
          pinAuthorityLookupPlanningAccessor(raw, GameMap.prototype, 'entityManager', planningMapManager)
          check(
            readAuthorityLookupPlanningOwn(raw, world, 'entityManager') === scope.manager,
            'route physical world manager changed',
          )
        }
        if (row.region) readAuthorityLookupPlanningRecord(raw, row.region)
      }
      // Private Ground entries supply the execution roster; the complete native
      // registry recipe and the exact original-lease cohort independently close it.
      routeApply(routeForEach, state.entries, [
        (entry: Entry) => {
          if (!entry.actor) return
          const actor = routeApply(planningDeref, entry.actor, []) as Entity | undefined
          check(actor, 'route physical allocation expired')
          const id = readAuthorityLookupPlanningOwn(raw, actor, 'id'),
            owner = readAuthorityLookupPlanningOwn(raw, actor, 'manager')
          check(
            typeof id === 'string' && owner === scope.manager && registryMapGet(registry, id) === actor,
            'route physical identity or registry membership changed',
          )
          check(entry.lease, 'route requires an installed original allocation lease')
          includeManagerPlanningAllocationCohort(scope.manager, cohort!, actor, entry.lease)
          allocationCount++
          const base = readAuthorityLookupPlanningOwn(raw, actor, 'base'),
            map = readAuthorityLookupPlanningOwn(raw, actor, 'map'),
            at = readAuthorityLookupPlanningPoint(raw, readAuthorityLookupPlanningField(raw, base, 'location'))
          let mapId: string | undefined
          for (let i = 0; i < scope.mapRows.length; i++) if (scope.mapRows[i]!.map === map) mapId = scope.mapRows[i]!.id
          check(mapId !== undefined, 'route physical actor map is foreign')
          if (entry.active)
            check(
              entry.pose &&
                mapId === entry.pose.mapId &&
                at[0] === entry.pose.location[0] &&
                at[1] === entry.pose.location[1],
              'route unjournaled physical movement',
            )
        },
      ])
      check(memberCount === allocationCount, 'route execution registry membership changed without admission')
      sealManagerPlanningAllocationCohort(scope.manager, cohort)
      const cap: AuthoritySourceGroundRouteQuery = routeFreeze({
        profile: 'authority-source-ground-route-query-v1',
        version: 1,
      })
      routeApply(routeMapSet, this.#routeQueries, [
        cap,
        {
          scope: new routeWeakRef(scope),
          state: new routeWeakRef(state),
          epoch,
          raw,
          registry: new routeWeakRef(registry),
          manager: new routeWeakRef(scope.manager),
          cohort,
        },
      ])
      minted = cap
      this.#assertRouteQuery(cap)
      return cap
    } catch (error) {
      try {
        if (minted) this.#disposeRouteQuery(minted)
        else this.#routeDisposeParts(scope.manager, cohort, raw)
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'Route pose capture and cleanup failed')
      }
      throw error
    }
  }
  /** Passive defining-owner check only; every invocation rereads actual DATA
   * before the private cohort's irreversible lifetime revocation check.
   * No successful verdict survives a callback. */
  #assertRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    const proof = routeApply(routeMapGet, this.#routeQueries, [query]) as RouteQueryProof | undefined,
      scope = this.#scope
    check(
      proof &&
        scope &&
        routeApply(planningDeref, proof.scope, []) === scope &&
        routeApply(planningDeref, proof.state, []) === this.#state &&
        proof.epoch === this.#epoch,
      'foreign, expired or superseded Route query',
    )
    assertAuthorityLookupPlanningData(proof.raw)
    const registry = routeApply(planningDeref, proof.registry, []) as ReadonlyMap<string, Entity> | undefined
    check(registry, 'route physical registry expired')
    assertManagerPlanningAllocationCohort(scope.manager, proof.cohort, registry)
  }
  #routeObserve<T>(query: AuthoritySourceGroundRouteQuery, read: () => T): T {
    const work = this.#routePrefixExecuting
    if (work && work.native && work.query === query) this.#routePrefixRevoke(work)
    this.#assertRouteQuery(query)
    return this.#routeProviderAfter(query, read)
  }
  /** Only the fixed synchronous sequences below share an adjacent boundary.
   * Their defining-owner gaps use private DATA or captured Raw DATA operations;
   * every real provider still closes before any next provider can execute. */
  #routeProviderAfter<T>(query: AuthoritySourceGroundRouteQuery, read: () => T): T {
    let value: T | undefined,
      primary: unknown,
      failed = false
    try {
      value = read()
    } catch (error) {
      primary = error
      failed = true
    }
    const work = this.#routePrefixExecuting
    if (work && work.native && work.active && work.query === query) {
      if (!failed)
        try {
          routePrefixReferenceAssert(work.metadata!.references, work.operation)
        } catch (error) {
          primary = error
          failed = true
        }
      if (!failed) return value!
      work.providerFailureClosed = true
      this.#routePrefixRevoke(work)
    }
    try {
      this.#assertRouteQuery(query)
    } catch (error) {
      if (failed) throw new AggregateError([primary, error], 'Route provider and passive pose review failed')
      throw error
    }
    if (failed) throw primary
    return value!
  }
  #routeLeaseCurrent(
    entry: Entry,
    query: AuthoritySourceGroundRouteQuery,
    closed: RouteLeaseClose,
    adjacent: boolean,
  ): boolean {
    // The actual allocation provider has already closed. Only proven getter-free
    // own DATA plus native deref/strict comparisons can share that boundary.
    const current = adjacent
      ? this.#routeProviderAfter(query, () => entry.lease!.isCurrent())
      : this.#routeObserve(query, () => entry.lease!.isCurrent())
    // The caller owns this record. Only a completed real lease callback AND its
    // fresh closing proof can share the immediately adjacent next boundary.
    closed.atLease = true
    return current
  }
  #routePrefix(
    entry: Entry,
    query: AuthoritySourceGroundRouteQuery,
    closed: RouteLeaseClose,
    includeActivePose: boolean,
  ): AuthorityEntity | null {
    const scope = this.#routeObserve(query, () => this.#live()),
      parent = this.#routePrefixCurrent,
      operation = routeFreeze({}) as AuthoritySourceGroundRoutePrefixOperation,
      work: RoutePrefixWork = {
        owner: new routeWeakRef(this),
        parent,
        operation,
        scope,
        state: this.#state,
        query,
        entry,
        epoch: this.#epoch,
        closed,
        includeActivePose,
        metadata: null,
        fields: [],
        active: true,
        called: false,
        native: false,
        failed: false,
        fault: undefined,
        providerFailureClosed: false,
        value: null,
      }
    routeApply(routePrefixWeakSet, routePrefixWork, [operation, work])
    this.#routePrefixCurrent = work
    try {
      const references = routeOwnData(scope, 'references')
      if (references) routePrefixReferenceReview(references.value as AuthorityRuntimeReferences, operation)
      else performAuthoritySourceGroundRoutePrefix(operation, false)
      if (work.failed) throw work.fault
      if (!work.called) throw routePrefixProtocol('ordinary Route prefix must execute exactly once')
      return work.value
    } catch (error) {
      if (this.#routePrefixFaults < 0x1fffffffffffff) this.#routePrefixFaults++
      throw error
    } finally {
      this.#routePrefixRevoke(work)
      work.active = false
      if (this.#routePrefixCurrent === work) this.#routePrefixCurrent = parent
      routeApply(routePrefixWeakDelete, routePrefixWork, [operation])
      work.scope = null
      work.state = null
      work.query = null
      work.entry = null
      work.closed = null
      work.metadata = null
      work.fields = []
      work.value = null
      work.fault = undefined
    }
  }
  readRoutePrefixMetadata(
    operation: AuthoritySourceGroundRoutePrefixOperation,
  ): AuthoritySourceGroundRoutePrefixMetadata | null {
    const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined
    try {
      if (
        !work ||
        !work.active ||
        !work.scope ||
        !work.state ||
        this.#routePrefixCurrent !== work ||
        !routePrefixParser() ||
        work.scope !== this.#scope ||
        work.state !== this.#state ||
        work.epoch !== this.#epoch ||
        !work.query ||
        !work.entry
      )
        return null
      const proof = routeApply(routeMapGet, this.#routeQueries, [work.query]) as RouteQueryProof | undefined,
        scope = work.scope,
        entry = work.entry
      if (
        !proof ||
        routeApply(planningDeref, proof.scope, []) !== scope ||
        routeApply(planningDeref, proof.state, []) !== work.state ||
        proof.epoch !== work.epoch ||
        routeIsProxy(entry)
      )
        return null
      const fields: Readonly<{ key: string; descriptor: PropertyDescriptor }>[] = [],
        names = ['key', 'incarnation', 'typeId', 'prototypeId', 'active', 'actor', 'lease', 'handle', 'pose']
      for (let index = 0; index < names.length; index++) {
        const key = names[index]!,
          descriptor = routeOwnData(entry, key)
        if (!descriptor) return null
        canonicalAppend(fields, { key, descriptor })
      }
      const value = (name: string) => {
          for (let i = 0; i < fields.length; i++) if (fields[i]!.key === name) return fields[i]!.descriptor.value
          return undefined
        },
        references = routeOwnData(scope, 'references')?.value,
        manager = routeOwnData(scope, 'manager')?.value,
        entries = routeOwnData(work.state!, 'entries')?.value,
        key = value('key'),
        actorRef = value('actor'),
        lease = value('lease'),
        handle = value('handle'),
        active = value('active')
      if (
        !references ||
        !manager ||
        typeof key !== 'string' ||
        routeApply(routeMapGet, entries, [key]) !== entry ||
        typeof active !== 'boolean' ||
        !actorRef ||
        typeof actorRef !== 'object' ||
        !lease ||
        typeof lease !== 'object' ||
        !handle ||
        typeof handle !== 'object'
      )
        return null
      const actor = routeApply(planningDeref, actorRef, []) as AuthorityEntity | undefined
      if (!actor || routeIsProxy(actor)) return null
      if (work.includeActivePose && active) {
        const pose = value('pose')
        if (
          !pose ||
          typeof pose !== 'object' ||
          routeIsProxy(pose) ||
          typeof routeOwnData(pose, 'mapId')?.value !== 'string' ||
          !routePrefixPointData(routeOwnData(pose, 'location')?.value)
        )
          return null
        const map = routePrefixField(actor, 'map'),
          base = routePrefixField(actor, 'base'),
          location = routePrefixField(base, 'location'),
          mapId = routePrefixField(map, 'id'),
          x = routePrefixField(location, 'x'),
          y = routePrefixField(location, 'y')
        if (
          typeof mapId !== 'string' ||
          mapId.length === 0 ||
          typeof x !== 'number' ||
          typeof y !== 'number' ||
          !routePrefixIsInteger(x) ||
          !routePrefixIsInteger(y) ||
          x < 0 ||
          x > 0x7fffffff ||
          y < 0 ||
          y > 0x7fffffff
        )
          return null
        const maps = routeOwnData(scope, 'maps')?.value
        if (!callbackFreeMetadataMap(maps, true) || routeApply(routeMapGet, maps, [mapId]) !== map) return null
        const width = routeOwnData(map as object, 'width')?.value,
          height = routeOwnData(map as object, 'height')?.value
        if (
          typeof width !== 'number' ||
          typeof height !== 'number' ||
          !routeSafeInteger(width) ||
          !routeSafeInteger(height) ||
          width < 1 ||
          height < 1 ||
          !routeSafeInteger(width * 64) ||
          !routeSafeInteger(height * 64)
        )
          return null
      }
      if (work.metadata) {
        const metadata = work.metadata
        if (
          metadata.references !== references ||
          metadata.manager !== manager ||
          metadata.actor !== actor ||
          metadata.handle !== handle ||
          metadata.lease !== lease ||
          work.fields.length !== fields.length
        )
          return null
        for (let i = 0; i < fields.length; i++)
          if (
            work.fields[i]!.key !== fields[i]!.key ||
            !routePrefixSameDescriptor(fields[i]!.descriptor, work.fields[i]!.descriptor)
          )
            return null
        return metadata
      }
      work.fields = fields
      return (work.metadata = routeFreeze({
        references,
        manager,
        actor,
        handle,
        lease,
        includeActivePose: work.includeActivePose,
      }) as AuthoritySourceGroundRoutePrefixMetadata)
    } catch {
      return null
    }
  }
  performRoutePrefix(operation: AuthoritySourceGroundRoutePrefixOperation, native: boolean): void {
    const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined
    if (
      !work ||
      !work.active ||
      this.#routePrefixCurrent !== work ||
      !work.scope ||
      !work.query ||
      !work.entry ||
      !work.closed ||
      typeof native !== 'boolean'
    )
      throw routePrefixProtocol('foreign or expired ordinary Route prefix')
    if (work.called) {
      if (!work.failed) {
        work.failed = true
        work.fault = routePrefixProtocol('ordinary Route prefix must execute exactly once')
      }
      throw work.fault
    }
    work.called = true
    let failed = false,
      fault: unknown
    try {
      if (native) {
        if (!work.metadata) throw routePrefixProtocol('ordinary Route prefix has no native metadata')
        work.native = true
        routePrefixReferenceAssert(work.metadata.references, operation)
        this.#routePrefixExecuting = work
        if (this.#routePrefixNative < 0x1fffffffffffff) this.#routePrefixNative++
      } else if (this.#routePrefixFallback < 0x1fffffffffffff) this.#routePrefixFallback++
      const entry = work.entry,
        query = work.query,
        closed = work.closed,
        actor = this.#routeActorBody(entry, query, closed, work.scope)
      if (work.includeActivePose) {
        let ownEligibility = false
        if (actor && closed.atLease && !routeIsProxy(entry)) {
          const active = routeGetDescriptor(entry, 'active'),
            pose = routeGetDescriptor(entry, 'pose')
          if (
            active &&
            routeHasOwn(active, 'value') &&
            typeof active.value === 'boolean' &&
            pose &&
            routeHasOwn(pose, 'value')
          ) {
            ownEligibility = true
            // Only eligibility uses copied DATA. The original fresh entry.pose read
            // AFTER the provider is retained: that callback may replace Entry data.
            if (active.value)
              check(
                pose.value &&
                  samePose(
                    this.#routeProviderAfter(query, () => this.#pose(actor)),
                    entry.pose!,
                  ),
                'unjournaled physical movement',
              )
          }
        }
        // Accessors, Proxies and absent/nonboolean eligibility keep the full fence.
        if (!ownEligibility && actor && entry.active)
          check(
            entry.pose &&
              samePose(
                this.#routeObserve(query, () => this.#pose(actor)),
                entry.pose,
              ),
            'unjournaled physical movement',
          )
      }
      if (work.failed) throw work.fault
      work.value = actor
    } catch (error) {
      failed = true
      fault = error
      if (!work.failed) {
        work.failed = true
        work.fault = error
      }
    } finally {
      this.#routePrefixRevoke(work)
    }
    // Unknown callbacks cannot borrow either permission during this close.
    // Provider faults already attempted the exact original close. Semantic
    // failures outside a provider still need the native run's full close.
    if (native && (!failed || !work.providerFailureClosed)) {
      try {
        this.#assertRouteQuery(work.query)
      } catch (error) {
        if (failed) fault = routePrefixFaults(fault, error)
        else {
          failed = true
          fault = error
        }
        if (!work.failed) {
          work.failed = true
          work.fault = error
        }
      }
    }
    if (failed) throw fault
  }
  routePrefixDiagnostics(): Readonly<{ native: number; fallback: number; faults: number }> {
    return routeFreeze({
      native: this.#routePrefixNative,
      fallback: this.#routePrefixFallback,
      faults: this.#routePrefixFaults,
    })
  }
  #routeActor(entry: Entry, query: AuthoritySourceGroundRouteQuery, closed: RouteLeaseClose): AuthorityEntity | null {
    return this.#routePrefix(entry, query, closed, false)
  }
  #routeActorBody(
    entry: Entry,
    query: AuthoritySourceGroundRouteQuery,
    closed: RouteLeaseClose,
    scope: Scope,
  ): AuthorityEntity | null {
    const allocation = this.#routeProviderAfter(query, () => scope.references.allocationRow(entry.handle)),
      adjacent = routeLeaseGapData(entry, allocation),
      actor = entry.actor ? (routeApply(planningDeref, entry.actor, []) as AuthorityEntity | undefined) : undefined
    check(
      allocation &&
        allocation.row.key === entry.key &&
        allocation.row.incarnation === entry.incarnation &&
        allocation.row.typeId === entry.typeId &&
        allocation.row.prototypeId === entry.prototypeId &&
        allocation.row.active === entry.active,
      'linked allocation or active epoch changed',
    )
    if (entry.actor) {
      check(
        actor &&
          allocation.actor === actor &&
          (!entry.lease || this.#routeLeaseCurrent(entry, query, closed, adjacent)),
        'linked allocation expired',
      )
      return actor
    }
    check((entry.source || !entry.active) && allocation.actor === null, 'metadata-only row became executable')
    return null
  }
  #routeCheckedFacts(entry: Entry, query: AuthoritySourceGroundRouteQuery): OriginalGroundOrderObject {
    const closed: RouteLeaseClose = { atLease: false },
      actor = this.#routePrefix(entry, query, closed, true)
    const facts = this.#routeFacts(entry, query)
    if (actor && entry.active) {
      check(
        entry.screenOffset &&
          facts.screenOffset[0] === entry.screenOffset[0] &&
          facts.screenOffset[1] === entry.screenOffset[1],
        'unjournaled screen offset mutation',
      )
      check(
        (routeApply(planningWeakGet, this.#factOrders, [facts]) ?? ordering(facts)) === entry.ordering,
        'unjournaled ordering input mutation',
      )
    }
    // This immutable value is materialized immediately; no later provider is
    // invoked and no successful verdict is stored or reused across callbacks.
    return facts
  }
  /** Only fixed defining-owner DATA selectors are supplied here. No callback,
   * recipe or successful verdict is retained across a gameplay provider. */
  #routeData<T>(read: (raw: AuthorityRawPlanningData) => T): T {
    const raw = createAuthorityRawPlanningData()
    try {
      return read(raw)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  #routeFacts(entry: Entry, query: AuthoritySourceGroundRouteQuery): OriginalGroundOrderObject {
    const closed: RouteLeaseClose = { atLease: false },
      actor = this.#routeActor(entry, query, closed)
    if (!actor) {
      check(entry.source, 'inactive allocation has no ordering facts')
      return routeFreeze({ ...entry.source, id: entry.key })
    }
    const base = this.#routeData(raw => readAuthorityRawPlanningOwn(raw, actor, 'base')) as AuthorityEntity['base']
    // Actor return, the private receipt and captured Raw own-base selection are
    // callback-free. Missing leases retain the original full opening fence.
    let baseFlags = closed.atLease
      ? this.#routeProviderAfter(query, () => bits(base.flags, FLAGS))
      : this.#routeObserve(query, () => bits(base.flags, FLAGS))
    const entryType = this.#routeData(raw => {
      const off = readAuthorityRawPlanningField(raw, actor, 'scriptOff'),
        wading = readAuthorityRawPlanningField(raw, actor, 'terrainWading')
      if (typeof off === 'boolean') baseFlags = (off ? baseFlags | 2 : baseFlags & ~2) >>> 0
      if (typeof wading === 'boolean') baseFlags = (wading ? baseFlags | 0x20000 : baseFlags & ~0x20000) >>> 0
      return readAuthorityRawPlanningOwn(raw, entry, 'typeId')
    })
    check(
      typeof entryType === 'number' && routeInteger(entryType) && entryType >= 0 && entryType <= 17,
      'Route entry type requires native integer0..17 DATA',
    )
    if (entryType === 3)
      check(
        this.#routeData(raw => {
          const scenery = readAuthorityRawPlanningOwn(raw, actor, 'scenery')
          return scenery && readAuthorityRawPlanningField(raw, scenery, 'flags')
        }),
        'current Scenery ordering requires an explicit flags component',
      )
    // The flags observer above supplies the initial closing proof. Exposed
    // Entry.typeId is selected as getter-free own DATA; only fixed Raw reads,
    // disposal and scalar checks intervene. Every real provider still closes.
    const scope = this.#scope!,
      supplied = scope.sourceOffset ? this.#routeProviderAfter(query, () => scope.sourceOffset!(actor)) : undefined,
      visual = this.#routeData(raw => readAuthorityRawPlanningOwn(raw, actor, 'visual')),
      getCurrent =
        visual == null ? undefined : this.#routeData(raw => readAuthorityRawPlanningField(raw, visual, 'getCurrent')),
      current =
        visual == null
          ? undefined
          : this.#routeProviderAfter(query, () => routeApply(getCurrent as Function, visual, [])),
      canonicalAid = scope.sourceCurrentAid
        ? this.#routeProviderAfter(query, () => scope.sourceCurrentAid!(actor))
        : undefined
    check(
      canonicalAid == null || (routeSafeInteger(canonicalAid) && canonicalAid >= 0 && canonicalAid <= 0xffffffff),
      'canonical current AID must be uint32 or absent',
    )
    const screenOffset = this.#routeData(raw => {
        if (supplied == null) {
          const offset = readAuthorityRawPlanningField(raw, base, 'offset')
          check(offset, 'current screen offset requires an explicit field or authoritative reader')
          return readAuthorityRawPlanningPoint(raw, offset)
        }
        const values = readAuthorityRawPlanningArray(raw, supplied)
        check(values.length === 2, 'signed32 coordinate pair required')
        for (let index = 0; index < 2; index++) {
          const value = values[index]
          check(
            typeof value === 'number' && routeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
            'signed32 coordinate pair required',
          )
        }
        return routeFreeze([values[0] as number, values[1] as number]) as Point
      }),
      currentArtId =
        canonicalAid ??
        (current == null ? undefined : this.#routeData(raw => readAuthorityRawPlanningField(raw, current, 'rawId'))) ??
        (entry.source && entry.typeId !== 0 && entry.typeId !== 1 ? entry.source.currentArtId : null),
      sceneryFlags =
        entry.typeId === 3 ? this.#routeObserve(query, () => bits(actor.scenery!.flags, SCENERY)) : undefined,
      previous = routeApply(planningWeakGet, this.#factDtos, [entry]) as OriginalGroundOrderObject | undefined
    if (
      previous &&
      previous.id === entry.key &&
      routeObjectIs(previous.type, entry.typeId) &&
      routeObjectIs(previous.baseFlags, baseFlags) &&
      routeObjectIs(previous.screenOffset[0], screenOffset[0]) &&
      routeObjectIs(previous.screenOffset[1], screenOffset[1]) &&
      routeObjectIs(previous.currentArtId, currentArtId) &&
      routeObjectIs(previous.sceneryFlags, sceneryFlags)
    )
      return previous
    const facts = routeFreeze({
        id: entry.key,
        type: entry.typeId,
        baseFlags,
        screenOffset,
        currentArtId: currentArtId as number | null,
        ...(sceneryFlags === undefined ? {} : { sceneryFlags }),
      }),
      order = ordering(facts)
    routeApply(planningWeakSet, this.#factDtos, [entry, facts])
    routeApply(planningWeakSet, this.#factOrders, [facts, order])
    return facts
  }
  /** Only an actual same-world Static capture may select this narrower
   * physical-completeness purpose. Public queryLoadedRows remains unchanged. */
  captureRouteQuery(queries: AuthorityStaticReferenceQueries): AuthoritySourceGroundRouteQuery {
    check(this.#scope, 'disposed source ground order')
    assertAuthorityStaticReferenceRouteCapture(queries, this, this.#scope.references)
    return this.#routePoseCapture()
  }
  queryRouteRows(
    query: AuthoritySourceGroundRouteQuery,
    input: SourceGroundTile,
    typeMask: number,
  ): readonly SourceGroundRow[] {
    check(
      typeMask === 1 ||
        typeMask === 2 ||
        typeMask === 3 ||
        typeMask === 0x3801f ||
        typeMask === 8 ||
        typeMask === 0x20000 ||
        typeMask === 0x18000 ||
        typeMask === 0x1800c ||
        typeMask === 0x7fe0 ||
        typeMask === 4 ||
        typeMask === 0x10000,
      'only finite native Route masks are admitted',
    )
    const scope = this.#routeObserve(query, () => this.#live()),
      state = this.#state
    check(
      this.#referenceRevision(
        scope,
        state,
        this.#routeProviderAfter(query, () => scope.references.allocationRevision()),
      ),
      'runtime allocation table changed without a link journal',
    )
    const tile = this.#routeProviderAfter(query, () => this.#tile(input))
    this.#covered(tile)
    const keys = (routeApply(routeMapGet, state.loaded, [tkey(tile)]) as readonly string[] | undefined) ?? [],
      rows: SourceGroundRow[] = []
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index]!,
        entry = routeApply(routeMapGet, state.entries, [key]) as Entry,
        facts = this.#routeCheckedFacts(entry, query)
      check(
        entry.active && entry.pose && entry.loaded && samePose(entry.loaded, tile),
        'loaded bucket membership differs',
      )
      canonicalAppend(
        rows,
        routeFreeze({
          key,
          sourceRowKey: entry.sourceRowKey,
          incarnation: entry.incarnation,
          handle: entry.handle,
          executable: entry.actor !== null,
          pose: entry.pose,
          facts,
          loaded: entry.loaded,
          find: entry.find,
        }),
      )
    }
    const facts: OriginalGroundOrderObject[] = []
    for (let index = 0; index < rows.length; index++) canonicalAppend(facts, rows[index]!.facts)
    const selected = new routeSet(queryOriginalLoadedGroundObjects(facts, typeMask, 3)),
      result: SourceGroundRow[] = []
    for (let index = 0; index < rows.length; index++)
      if (routeApply(routeSetHas, selected, [rows[index]!.key])) canonicalAppend(result, rows[index]!)
    this.#assertRouteQuery(query)
    check(
      this.#referenceRevision(
        scope,
        state,
        this.#routeProviderAfter(query, () => scope.references.allocationRevision()),
      ),
      'allocation table changed during Route materialization',
    )
    return routeFreeze(result)
  }
  /** One native bounded rectangle, in high/low then canonical bucket order.
   * Empty buckets require only private native-map reads; every nonempty bucket
   * keeps the unchanged single-cell providers, selector and closing proofs. */
  queryRouteRectangleRows(
    query: AuthoritySourceGroundRouteQuery,
    firstInput: SourceGroundTile,
    lastInput: SourceGroundTile,
    typeMask: number,
  ): readonly SourceGroundRow[] {
    check(
      typeMask === 1 ||
        typeMask === 2 ||
        typeMask === 3 ||
        typeMask === 0x3801f ||
        typeMask === 8 ||
        typeMask === 0x20000 ||
        typeMask === 0x18000 ||
        typeMask === 0x1800c ||
        typeMask === 0x7fe0 ||
        typeMask === 4 ||
        typeMask === 0x10000,
      'only finite native Route masks are admitted',
    )
    const scope = this.#routeObserve(query, () => this.#live()),
      state = this.#state
    check(
      this.#referenceRevision(
        scope,
        state,
        this.#routeProviderAfter(query, () => scope.references.allocationRevision()),
      ),
      'runtime allocation table changed without a link journal',
    )
    const corner = (input: SourceGroundTile) => {
        const value = this.#routeProviderAfter(query, () => this.#tile(input))
        return this.#routeData(raw => {
          const mapId = readAuthorityRawPlanningOwn(raw, value, 'mapId'),
            at = readAuthorityRawPlanningArray(raw, readAuthorityRawPlanningOwn(raw, value, 'location'))
          check(typeof mapId === 'string' && at.length === 2, 'Route rectangle requires canonical map/tuple DATA')
          const high = at[0],
            low = at[1]
          check(
            typeof high === 'number' &&
              routeInteger(high) &&
              high >= -0x80000000 &&
              high <= 0x7fffffff &&
              typeof low === 'number' &&
              routeInteger(low) &&
              low >= -0x80000000 &&
              low <= 0x7fffffff,
            'Route rectangle requires signed32 tuple DATA',
          )
          return { mapId, high, low }
        })
      },
      first = corner(firstInput),
      last = corner(lastInput),
      width = last.low - first.low + 1,
      height = last.high - first.high + 1
    check(
      first.mapId === last.mapId && width >= 1 && width <= 21 && height >= 1 && height <= 21,
      'native Route rectangle must be inclusive and at most21 by21',
    )
    const result: SourceGroundRow[] = []
    for (let high = first.high; high <= last.high; high++)
      for (let low = first.low; low <= last.low; low++) {
        check(
          routeApply(routeMapHas, this.#coverage, [
            routeAddressKey(first.mapId, canonicalFloor(high / 64), canonicalFloor(low / 64)),
          ]),
          'query requires complete already-loaded source coverage',
        )
        const keys = routeApply(routeMapGet, state.loaded, [routeAddressKey(first.mapId, high, low)]) as
          | readonly string[]
          | undefined
        if (keys === undefined) continue
        check(!routeIsProxy(keys) && routeIsArray(keys), 'Route rectangle bucket must be an actual DATA array')
        const length = routeGetDescriptor(keys, 'length')
        check(
          length &&
            routeHasOwn(length, 'value') &&
            typeof length.value === 'number' &&
            routeSafeInteger(length.value) &&
            length.value >= 0,
          'Route rectangle bucket length requires own DATA',
        )
        if (length.value === 0) continue
        const tile = routeFreeze({ mapId: first.mapId, location: routeFreeze([high, low]) as Point }),
          rows = routeApply(routeRowsQuery, this, [query, tile, typeMask]) as readonly SourceGroundRow[]
        for (let index = 0; index < rows.length; index++) canonicalAppend(result, rows[index]!)
      }
    check(
      this.#referenceRevision(
        scope,
        state,
        this.#routeProviderAfter(query, () => scope.references.allocationRevision()),
      ),
      'allocation table changed during Route rectangle materialization',
    )
    return routeFreeze(result)
  }
  #disposeRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    const proof = routeApply(routeMapGet, this.#routeQueries, [query]) as RouteQueryProof | undefined
    if (!proof) return
    routeApply(routeMapDelete, this.#routeQueries, [query])
    const manager = routeApply(planningDeref, proof.manager, []) as Manager | undefined
    this.#routeDisposeParts(manager, proof.cohort, proof.raw)
  }
  #routeDisposeParts(
    manager: Manager | undefined,
    cohort: EntityPlanningAllocationCohort | undefined,
    raw: AuthorityLookupPlanningData,
  ): void {
    const errors: unknown[] = []
    if (manager && cohort)
      try {
        disposeManagerPlanningAllocationCohort(manager, cohort)
      } catch (error) {
        canonicalAppend(errors, error)
      }
    try {
      disposeAuthorityLookupPlanningData(raw)
    } catch (error) {
      canonicalAppend(errors, error)
    }
    if (errors.length) throw new AggregateError(errors, 'Route pose proof cleanup failed')
  }
  /** The actual acquired query owns this synchronous identity-only scope.
   * Ordinary assertions still read every physical and private lifetime fact. */
  withRouteQueryIdentityBorrow<T>(query: AuthoritySourceGroundRouteQuery, body: () => T): T {
    const proof = routeApply(routeMapGet, this.#routeQueries, [query]) as RouteQueryProof | undefined,
      scope = this.#scope
    check(
      proof &&
        scope &&
        routeApply(planningDeref, proof.scope, []) === scope &&
        routeApply(planningDeref, proof.state, []) === this.#state &&
        proof.epoch === this.#epoch,
      'foreign, expired or superseded Route identity scope',
    )
    return withAuthorityLookupPlanningIdentityBorrow(proof.raw, body)
  }
  assertRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    this.#assertRouteQuery(query)
  }
  disposeRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    this.#disposeRouteQuery(query)
  }
  /** Resource bookkeeping only, including after disposal/staleness. */
  routeQueryCount(): number {
    return routeApply(planningMapSize, this.#routeQueries, []) as number
  }
  #known(state: State, input: unknown, candidate?: Candidate): Entry {
    const value = handle(input),
      key = state.handles.get(hkey(value)),
      entry = key ? state.entries.get(key) : undefined
    if (entry && sameHandle(entry.handle, value)) return entry
    // Actor logs seal against the FINAL inactive incarnation. Authenticate its
    // exact actor/key as an alias for still-linked before-world operations;
    // this does not make the inactive handle executable or skip retirement.
    const final = candidate?.memberHandles?.get(hkey(value)),
      before = final ? state.entries.get(final.row.key) : undefined
    check(
      final && !final.row.active && before?.active && before.actor?.deref() === final.actor,
      'unadmitted or stale link handle',
    )
    return before
  }
  #prefixFacts(entry: Entry, candidate?: Candidate, offset?: Point): OriginalGroundOrderObject {
    const captured = candidate?.facts.get(entry.key),
      facts = captured
        ? Object.freeze({ ...captured, ...(offset ? { screenOffset: offset } : {}) })
        : this.#facts(entry, offset, candidate)
    originalGroundObjectOrderKey(facts)
    return facts
  }
  #detachedFacts(entry: Entry, value: unknown): OriginalGroundOrderObject {
    check(value && typeof value === 'object' && !types.isProxy(value), 'detached own ordering facts required')
    const fields = data(value, [
        'id',
        'type',
        'baseFlags',
        'screenOffset',
        'currentArtId',
        ...(Object.hasOwn(value, 'sceneryFlags') ? ['sceneryFlags'] : []),
      ]),
      facts = Object.freeze({
        id: entry.key,
        type: fields.type as number,
        baseFlags: fields.baseFlags as number,
        screenOffset: point(fields.screenOffset),
        currentArtId: fields.currentArtId as number | null,
        ...(Object.hasOwn(fields, 'sceneryFlags') ? { sceneryFlags: fields.sceneryFlags as number } : {}),
      })
    check(facts.type === entry.typeId, 'operation facts cannot change the genuine allocation type')
    originalGroundObjectOrderKey(facts)
    check(
      entry.typeId !== 3 || Object.hasOwn(fields, 'sceneryFlags'),
      'operation Scenery facts require the complete flags word',
    )
    return facts
  }
  #acceptFacts(state: State, entry: Entry, facts: OriginalGroundOrderObject, candidate: Candidate): void {
    candidate.facts.set(entry.key, facts)
    candidate.offsets.set(entry.key, facts.screenOffset)
    state.entries.set(entry.key, { ...entry, screenOffset: facts.screenOffset, ordering: ordering(facts) })
  }
  #insert(
    state: State,
    key: string,
    tile: SourceGroundTile,
    offset?: Point,
    candidate?: Candidate,
    splice?: ReadonlyMap<string, OriginalGroundOrderObject | null>,
  ): void {
    this.#covered(tile)
    const entry = state.entries.get(key)!
    check(!entry.loaded, 'duplicate loaded link')
    const bucket = (state.loaded.get(tkey(tile)) ?? []).map(key => {
        if (!splice) return this.#prefixFacts(state.entries.get(key)!, candidate, candidate?.offsets.get(key))
        const facts = splice.get(key)
        check(facts, 'destination link is absent from the live splice audit')
        return facts
      }),
      facts = this.#prefixFacts(entry, candidate, offset),
      inserted = insertOriginalGroundObject(bucket, facts).map(row => row.id)
    state.loaded.set(tkey(tile), Object.freeze(inserted))
    state.entries.set(key, {
      ...entry,
      pose: tile,
      loaded: tile,
      screenOffset: facts.screenOffset,
      ordering: ordering(facts),
    })
  }
  #attach(state: State, key: string, address: SourceGroundSector): void {
    const entry = state.entries.get(key)!,
      previous = state.find.get(skey(address)) ?? []
    check(!entry.find && previous.length < BUCKET, 'duplicate or oversized Find link')
    state.find.set(skey(address), Object.freeze([key, ...previous]))
    state.entries.set(key, { ...entry, find: address })
  }
  #unlink(state: State, key: string, kind: 'loaded' | 'find'): void {
    const entry = state.entries.get(key)!,
      address = entry[kind]
    check(address, `${kind} unlink requires membership`)
    const bucketKey = kind === 'loaded' ? tkey(address as SourceGroundTile) : skey(address as SourceGroundSector),
      buckets = state[kind],
      next = buckets.get(bucketKey)!.filter(other => other !== key)
    if (next.length) buckets.set(bucketKey, Object.freeze(next))
    else buckets.delete(bucketKey)
    state.entries.set(key, { ...entry, [kind]: null })
  }
  #candidate(token: object, create = false): Candidate {
    check(
      token && typeof token === 'object' && !types.isProxy(token) && !this.#retired.has(token),
      'fresh journal token required',
    )
    let candidate = this.#pending.get(token)
    if (!candidate && create) {
      this.#validate(this.#state)
      candidate = this.#openCandidate(token)
    }
    check(
      candidate && candidate.status === 'open' && candidate.epoch === this.#epoch && candidate.before === this.#state,
      'stale or sealed link journal',
    )
    return candidate
  }

  #openCandidate(token: object): Candidate {
    check(this.#pending.size < 64, 'too many link journals')
    const candidate: Candidate = {
      before: this.#state,
      after: copy(this.#state),
      epoch: this.#epoch,
      offsets: new Map(),
      facts: new Map(),
      events: 0,
      kind: 'journal',
      status: 'open',
      appliedEpoch: -1,
    }
    this.#pending.set(token, candidate)
    return candidate
  }

  /** Prepare one same-sector splice using detached ordering data from its
   * full before-state scan. The ordinary participant still validates each
   * live phase independently. */
  prepareLoadedMove(input: LoadedMove): PreparedSourceGroundOrder {
    return this.#prepareLoadedMove(input, false)
  }

  /** Standalone player steps collect the destination order during preparation.
   * A matching reversible placement lets preflight review only the mover.
   * Apply still reviews the entire roster after the physical step. */
  prepareLoadedPlayerStep(input: LoadedMove, placement?: PreparedPartyPlacement): PreparedSourceGroundOrder {
    return this.#prepareLoadedMove(input, true, placement)
  }

  prepareLoadedWalkOffset(input: LoadedMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    return this.#prepareLoadedMove(input, false, undefined, roster)
  }

  /** The selected player can cross one tile inside its loaded sector. Review
   * both affected buckets before/after application; publication checks versions. */
  prepareLoadedWalkTile(input: LoadedMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    return this.#prepareLoadedMove(input, false, undefined, roster, true)
  }

  #prepareLoadedMove(
    input: LoadedMove,
    auditAtPreflight: boolean,
    placement?: PreparedPartyPlacement,
    roster?: AuthorityRosterVersion,
    walkTile = false,
  ): PreparedSourceGroundOrder {
    const scope = this.#live(),
      before = this.#state,
      epoch = this.#epoch,
      referenceEpoch = scope.references.allocationEpoch,
      fields = data(input, ['handle', 'tile', 'facts']),
      entry = this.#known(before, fields.handle),
      tile = this.#tile(fields.tile),
      facts = this.#detachedFacts(entry, fields.facts)
    check(
      entry.active && entry.actor && entry.loaded && sectorContains(sectorAt(entry.loaded), tile),
      'single loaded move requires the same covered sector',
    )
    this.#covered(tile)
    if (roster) {
      roster.assertCurrent(scope.manager)
      check(
        entry.actor.deref() === roster.registry.get('0') &&
          entry.pose &&
          samePose(entry.pose, entry.loaded) &&
          (walkTile
            ? !samePose(entry.loaded, tile) &&
              Math.abs(entry.loaded.location[0] - tile.location[0]) <= 1 &&
              Math.abs(entry.loaded.location[1] - tile.location[1]) <= 1
            : samePose(entry.loaded, tile)),
        'Walk local move requires the controlled owner on its admitted source tile',
      )
      this.#review(entry, true, undefined, true)
    }
    const splice = new Map<string, OriginalGroundOrderObject | null>()
    for (const key of before.loaded.get(tkey(tile)) ?? []) if (key !== entry.key) splice.set(key, null)
    if (auditAtPreflight || roster) {
      for (const key of splice.keys()) {
        const occupant = before.entries.get(key)
        check(occupant, 'destination link lost its allocation')
        this.#review(occupant, true, undefined, true)
        this.#captureSpliceFacts(occupant, splice)
      }
    } else this.#validate(before, true, splice, true)
    const revision = scope.references.allocationRevision()
    if (roster) {
      roster.assertCurrent(scope.manager)
      check(
        revision === before.revision && scope.references.allocationEpoch === referenceEpoch,
        'Walk offset allocation table changed',
      )
    }
    check(
      scope === this.#live() &&
        before === this.#state &&
        epoch === this.#epoch &&
        this.#referenceRevision(scope, before, revision),
      'loaded move audit was superseded',
    )
    const token = {}
    if (roster) {
      check(this.#pending.size < 64, 'too many link journals')
      const fromKey = tkey(entry.loaded!),
        toKey = tkey(tile)
      const beforeFromBucket = before.loaded.get(fromKey),
        beforeToBucket = toKey === fromKey ? beforeFromBucket : before.loaded.get(toKey)
      check(beforeFromBucket, 'loaded unlink requires membership')
      const remainingFrom = beforeFromBucket.filter(other => other !== entry.key)
      const destKeys = toKey === fromKey ? remainingFrom : (beforeToBucket ?? [])
      const bucket = destKeys.map(key => {
        const other = splice.get(key)
        check(other, 'destination link is absent from the live splice audit')
        return other
      })
      const inserted = Object.freeze(insertOriginalGroundObject(bucket, facts).map(row => row.id))
      const afterEntry: Entry = {
        ...entry,
        pose: tile,
        loaded: tile,
        screenOffset: facts.screenOffset,
        ordering: ordering(facts),
      }
      const loadedChanges =
        fromKey === toKey
          ? [{ tileKey: toKey, before: beforeToBucket, after: inserted }]
          : [
              {
                tileKey: fromKey,
                before: beforeFromBucket,
                after: remainingFrom.length ? Object.freeze(remainingFrom) : undefined,
              },
              { tileKey: toKey, before: beforeToBucket, after: inserted },
            ]
      const delta: WalkOffsetDelta = { entryKey: entry.key, beforeEntry: entry, afterEntry, loadedChanges }
      const after: State = {
        entries: before.entries,
        handles: before.handles,
        loaded: before.loaded,
        find: before.find,
        revision: before.revision,
      }
      const candidate: Candidate = {
        before,
        after,
        epoch,
        offsets: new Map([[entry.key, facts.screenOffset]]),
        facts: new Map([[entry.key, facts]]),
        events: 1,
        kind: 'journal',
        status: 'open',
        appliedEpoch: -1,
        singleMove: true,
        walkOffset: {
          roster,
          referenceEpoch,
          tileKeys: walkTile ? [fromKey, toKey] : [toKey],
          delta,
          preflighted: false,
        },
      }
      this.#pending.set(token, candidate)
      try {
        return this.#sealCandidate(token, candidate)
      } catch (error) {
        this.discard(token)
        throw error
      }
    }
    const candidate = this.#openCandidate(token)
    try {
      candidate.singleMove = true
      if (auditAtPreflight) candidate.playerStepPreflight = false
      if (placement && readOwnedRegistryProperty(scope.manager, 'entities')) {
        const physical = readAuthorityPartyPlacementGroundStep(placement),
          row = physical?.rows[0]
        if (
          physical?.phase === 'prepared' &&
          row &&
          row.entity === (entry.actor.deref() as unknown) &&
          scope.maps.get(tile.mapId) === row.source &&
          row.source === row.destination &&
          samePose(entry.loaded, { mapId: tile.mapId, location: row.origin }) &&
          samePose(tile, { mapId: tile.mapId, location: row.position })
        ) {
          candidate.playerPlacement = { placement, mover: entry }
        }
      }
      candidate.events = 1
      this.#acceptFacts(candidate.after, entry, facts, candidate)
      this.#unlink(candidate.after, entry.key, 'loaded')
      this.#insert(candidate.after, entry.key, tile, undefined, candidate, splice)
      return this.#sealCandidate(token, candidate)
    } catch (error) {
      this.discard(token)
      throw error
    }
  }

  /** Bind one genuine final allocation universe before translating the ordered
   * semantic journal. Merely appearing in this universe creates no links. */
  begin(token: object, allocations: AuthorityRuntimeReferenceCandidate, registry: ReadonlyMap<string, Entity>): void {
    const scope = this.#live(),
      rows = readAuthorityRuntimeReferenceCandidate(allocations, scope.references, scope.manager, registry),
      candidate = this.#candidate(token, true)
    check(!candidate.allocations && candidate.events === 0, 'allocation candidate must be bound before journal events')
    const members = new Map(rows.map(member => [member.row.key, member]))
    check(members.size === rows.length && rows.length <= LIMIT, 'ambiguous candidate allocation universe')
    candidate.allocations = allocations
    candidate.registry = registry
    candidate.members = members
    candidate.memberHandles = new Map(rows.map(member => [hkey(member.row.handle), member]))
  }

  stage(token: object, input: SourceGroundEvent): void {
    this.#live()
    const candidate = this.#candidate(token, true)
    try {
      check(input && typeof input === 'object' && !types.isProxy(input), 'own link event required')
      const kindField = Object.getOwnPropertyDescriptor(input, 'kind')
      check(kindField && Object.hasOwn(kindField, 'value'), 'own event kind required')
      const kind = kindField.value
      check(
        [
          'loaded-insert',
          'loaded-move',
          'loaded-unlink',
          'find-attach',
          'find-relocate',
          'find-detach',
          'pose',
          'facts',
          'admit',
          'retire',
        ].includes(kind),
        'unknown link event',
      )
      const withTile = kind === 'loaded-insert' || kind === 'loaded-move',
        withPose = ['find-attach', 'find-relocate', 'pose', 'admit'].includes(kind),
        withFacts = kind === 'facts' || ((withTile || kind === 'admit') && Object.hasOwn(input, 'facts')),
        fields = [
          'kind',
          'handle',
          ...(withTile ? ['tile'] : []),
          ...(withPose ? ['pose'] : []),
          ...(withFacts ? ['facts'] : []),
          ...(withTile && Object.hasOwn(input, 'screenOffset') ? ['screenOffset'] : []),
        ],
        event = data(input, fields),
        state = candidate.after
      check(candidate.events++ < 400000, 'link journal admission bound exceeded')
      if (kind === 'admit') {
        check(candidate.members, 'new allocation admission requires a genuine prepared universe')
        const h = handle(event.handle),
          member = candidate.memberHandles!.get(hkey(h)),
          before = member ? state.entries.get(member.row.key) : undefined
        check(
          member &&
            member.actor &&
            member.row.sourceRowKey === null &&
            (!before || (!before.active && !before.loaded && !before.find)),
          'admission requires a genuine new or renewed execution allocation',
        )
        if (before) state.handles.delete(hkey(before.handle))
        const entry = this.#entry(
          { ...member.row, active: true },
          null,
          this.#tile(event.pose),
          member.actor,
          candidate,
        )
        check(!state.handles.has(hkey(entry.handle)), 'duplicate candidate handle')
        state.entries.set(entry.key, entry)
        state.handles.set(hkey(entry.handle), entry.key)
        if (withFacts) this.#acceptFacts(state, entry, this.#detachedFacts(entry, event.facts), candidate)
        return
      }
      const entry = this.#known(state, event.handle, candidate)
      check(entry.actor && entry.active, 'metadata-only or inactive links cannot receive execution writes')
      this.#review(entry, false, candidate)
      if (kind === 'retire') {
        const member = candidate.members?.get(entry.key)
        check(
          member &&
            entry.sourceRowKey === null &&
            !entry.loaded &&
            !entry.find &&
            (!member.row.active ||
              member.row.incarnation !== entry.incarnation ||
              !sameHandle(member.row.handle, entry.handle)),
          'retirement requires detached links and a genuine ended allocation lifetime',
        )
        state.handles.delete(hkey(entry.handle))
        candidate.facts.delete(entry.key)
        candidate.offsets.delete(entry.key)
        if (member.row.active) state.entries.delete(entry.key)
        else {
          const inactive = this.#entry(member.row, null, null, member.actor, candidate)
          state.entries.set(entry.key, inactive)
          state.handles.set(hkey(inactive.handle), inactive.key)
        }
        return
      }
      if (kind === 'facts') {
        this.#acceptFacts(state, entry, this.#detachedFacts(entry, event.facts), candidate)
        candidate.factEvents = (candidate.factEvents ?? 0) + 1
        return
      }
      if (withFacts) this.#acceptFacts(state, entry, this.#detachedFacts(entry, event.facts), candidate)
      if (withTile) {
        const tile = this.#tile(event.tile),
          offset = event.screenOffset === undefined ? undefined : point(event.screenOffset)
        check(kind === 'loaded-move' ? !!entry.loaded : !entry.loaded, 'loaded insertion/move membership mismatch')
        if (entry.loaded) this.#unlink(state, entry.key, 'loaded')
        if (offset) candidate.offsets.set(entry.key, offset)
        this.#insert(state, entry.key, tile, offset ?? candidate.offsets.get(entry.key), candidate)
      } else if (kind === 'loaded-unlink' || kind === 'find-detach')
        this.#unlink(state, entry.key, kind === 'loaded-unlink' ? 'loaded' : 'find')
      else {
        const pose = this.#tile(event.pose),
          address = sectorAt(pose)
        if (kind !== 'pose') {
          check(kind === 'find-relocate' ? !!entry.find : !entry.find, 'Find insertion/relocation membership mismatch')
          if (!entry.find || skey(entry.find) !== skey(address)) {
            if (entry.find) this.#unlink(state, entry.key, 'find')
            this.#attach(state, entry.key, address)
          }
        }
        state.entries.set(entry.key, { ...state.entries.get(entry.key)!, pose })
      }
    } catch (error) {
      this.discard(token)
      throw error
    }
  }
  membership(
    input: OriginalObjectHandle,
    token?: object,
  ): Readonly<{ loaded: SourceGroundTile | null; find: SourceGroundSector | null }> {
    const state = token ? this.#candidate(token).after : this.#state
    if (!token) this.#validate(state)
    const entry = this.#known(state, input)
    return Object.freeze({ loaded: entry.loaded, find: entry.find })
  }
  /** Row-local maintained state, including active allocations with no links.
   * This is not a complete bucket query or an Entity execution capability. */
  read(input: OriginalObjectHandle): SourceGroundRow {
    const scope = this.#live(),
      state = this.#state
    check(
      this.#referenceRevision(scope, state, scope.references.allocationRevision()),
      'runtime allocation table changed without a link journal',
    )
    const entry = this.#known(state, input)
    check(entry.active && entry.pose, 'inactive history has no physical ground row')
    this.#review(entry, true)
    return Object.freeze({
      key: entry.key,
      sourceRowKey: entry.sourceRowKey,
      incarnation: entry.incarnation,
      handle: entry.handle,
      executable: entry.actor !== null,
      pose: entry.pose,
      facts: this.#facts(entry),
      loaded: entry.loaded,
      find: entry.find,
    })
  }
  queryLoadedRows(input: SourceGroundTile, typeMask: number, exclusionMask = 3): readonly SourceGroundRow[] {
    this.#live()
    const state = this.#state
    check(
      this.#referenceRevision(this.#scope!, state, this.#scope!.references.allocationRevision()),
      'runtime allocation table changed without a link journal',
    )
    this.#poseGuard(state)
    const tile = this.#tile(input)
    this.#covered(tile)
    const rows = (state.loaded.get(tkey(tile)) ?? []).map(key => {
        const entry = state.entries.get(key)!
        this.#review(entry, true)
        check(
          entry.active && entry.pose && entry.loaded && samePose(entry.loaded, tile),
          'loaded bucket membership differs',
        )
        return Object.freeze({
          key,
          sourceRowKey: entry.sourceRowKey,
          incarnation: entry.incarnation,
          handle: entry.handle,
          executable: entry.actor !== null,
          pose: entry.pose,
          facts: this.#facts(entry),
          loaded: entry.loaded,
          find: entry.find,
        })
      }),
      selected = new Set(
        queryOriginalLoadedGroundObjects(
          rows.map(row => row.facts),
          typeMask,
          exclusionMask,
        ),
      )
    return Object.freeze(rows.filter(row => selected.has(row.key)))
  }
  queryLoaded(input: SourceGroundTile, typeMask: number, exclusionMask = 3): readonly OriginalObjectHandle[] {
    return Object.freeze(this.queryLoadedRows(input, typeMask, exclusionMask).map(row => row.handle))
  }
  /** Read-only same-world join for internal draft query consumers. This grants
   * no journal token, allocation, loaded membership or execution object. */
  assertWorld(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, references: AuthorityRuntimeReferences): void {
    const scope = this.#live()
    check(
      scope.manager === manager && scope.maps === maps && scope.references === references,
      'foreign draft query world',
    )
  }
  queryRevision(): number {
    this.#live()
    return this.#epoch
  }
  queryFind(input: SourceGroundSector): readonly OriginalObjectHandle[] {
    const state = this.#state
    this.#live()
    check(
      this.#referenceRevision(this.#scope!, state, this.#scope!.references.allocationRevision()),
      'runtime allocation table changed without a link journal',
    )
    this.#poseGuard(state)
    const address = this.#sector(input)
    // An unloaded Find partition is metadata, not proof that its SEC was read.
    check(this.#coverage.has(skey(address)), 'Find query requires complete already-loaded source coverage')
    return Object.freeze(
      (state.find.get(skey(address)) ?? []).map(key => {
        const entry = state.entries.get(key)!
        this.#review(entry, true)
        return entry.handle
      }),
    )
  }
  validateCurrent(): void {
    this.#validate(this.#state)
  }
  /** Read-only diagnostic digest of the complete maintained link storage.
   * No Source/Entity provider is dispatched and no validation verdict is
   * cached. This is neither a save nor a planning/allocation capability;
   * live operations still run their full fresh preflight/apply/undo guards. */
  diagnosticStateFingerprint(): string {
    check(this.#scope && groundDiagnosticGlobals(), 'live callback-free Ground diagnostics required')
    const state = this.#state,
      hash = groundDiagnosticHash('sha256'),
      put = (value: unknown) => {
        hash.update(groundDiagnosticJson(value))
        hash.update('\n')
      }
    put(['source-ground-storage-v1'])
    groundDiagnosticApply(groundDiagnosticEach, state.entries, [
      (entry: Entry) =>
        put([
          entry.key,
          entry.sourceRowKey,
          entry.incarnation,
          entry.handle.low,
          entry.handle.high,
          entry.typeId,
          entry.prototypeId,
          entry.active,
          entry.pose,
          entry.screenOffset,
          entry.ordering,
          entry.loaded,
          entry.find,
        ]),
    ])
    groundDiagnosticApply(groundDiagnosticEach, state.handles, [
      (value: string, key: string) => put(['handle', key, value]),
    ])
    groundDiagnosticApply(groundDiagnosticEach, state.loaded, [
      (keys: readonly string[], key: string) => put(['loaded', key, keys]),
    ])
    groundDiagnosticApply(groundDiagnosticEach, state.find, [
      (keys: readonly string[], key: string) => put(['find', key, keys]),
    ])
    check(this.#state === state && this.#scope, 'Ground changed during diagnostics')
    return hash.digest('hex')
  }
  snapshot(): SourceGroundSnapshot {
    this.#validate(this.#state)
    const state = this.#state
    return Object.freeze({
      format: 'openarcanum-authority-source-ground-order',
      version: 2,
      profile: this.profile,
      identity: this.identity,
      coverage: Object.freeze([...this.#coverage.values()]),
      rows: Object.freeze(
        [...state.entries.values()].map(entry =>
          Object.freeze({
            key: entry.key,
            sourceRowKey: entry.sourceRowKey,
            incarnation: entry.incarnation,
            handle: entry.handle,
            active: entry.active,
            pose: entry.pose,
            screenOffset: entry.screenOffset,
            ordering: entry.ordering,
          }),
        ),
      ),
      loaded: Object.freeze(
        [...state.loaded.values()].map(keys => Object.freeze({ tile: state.entries.get(keys[0]!)!.loaded!, keys })),
      ),
      find: Object.freeze(
        [...state.find.values()].map(keys => Object.freeze({ sector: state.entries.get(keys[0]!)!.find!, keys })),
      ),
    })
  }
  #matchMembers(state: State, members: ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow>): void {
    const prototypeKeys = this.#scope!.prototypeKeys,
      expected = [...members.values()].filter(
        member => !member.row.sourceRowKey || !prototypeKeys.has(member.row.sourceRowKey),
      )
    check(
      state.entries.size <= LIMIT && expected.length === state.entries.size,
      'candidate allocation universe requires explicit admission/retirement',
    )
    for (const { row, actor } of expected) {
      const entry = state.entries.get(row.key)
      check(
        entry &&
          entry.incarnation === row.incarnation &&
          sameHandle(entry.handle, row.handle) &&
          entry.active === row.active &&
          entry.sourceRowKey === row.sourceRowKey &&
          entry.typeId === row.typeId &&
          entry.prototypeId === row.prototypeId &&
          (entry.actor?.deref() ?? null) === actor,
        'candidate allocation lifetime or activation requires explicit admission/retirement',
      )
    }
  }
  #installedMembers(): ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow> {
    const scope = this.#scope!,
      rows = scope.references.snapshot().rows,
      members = new Map<string, AuthorityRuntimeReferenceCandidateRow>()
    for (const row of rows) {
      const current = scope.references.allocationRow(row.handle)
      check(current, 'current allocation disappeared')
      members.set(row.key, current)
    }
    return members
  }
  prepare(token: object): PreparedSourceGroundOrder {
    try {
      const candidate = this.#candidate(token, true)
      this.#validate(candidate.before)
      return this.#sealCandidate(token, candidate)
    } catch (error) {
      this.discard(token)
      throw error
    }
  }
  /** Facts-only callers can stage a detached batch without consulting any
   * physical providers. Review the entire before state once before sealing.
   * Preflight and the after-state review still read the live population. */
  prepareFacts(writes: readonly SourceGroundFactsWrite[]): PreparedSourceGroundOrder {
    this.#live()
    check(
      Array.isArray(writes) &&
        !types.isProxy(writes) &&
        writes.length > 0 &&
        writes.length <= LIMIT &&
        Reflect.ownKeys(writes).length === writes.length + 1,
      'bounded dense facts batch required',
    )
    const token = {},
      candidate = this.#openCandidate(token)
    try {
      const state = candidate.after
      for (let index = 0; index < writes.length; index++) {
        const property = Object.getOwnPropertyDescriptor(writes, String(index))
        check(property && Object.hasOwn(property, 'value'), 'own facts write required')
        const write = data(property.value, ['handle', 'facts']),
          entry = this.#known(state, write.handle)
        check(entry.actor && entry.active, 'metadata-only or inactive links cannot receive execution writes')
        this.#acceptFacts(state, entry, this.#detachedFacts(entry, write.facts), candidate)
      }
      candidate.factEvents = candidate.events = writes.length
      this.#validate(candidate.before)
      return this.#sealCandidate(token, candidate)
    } catch (error) {
      this.discard(token)
      throw error
    }
  }
  #sealCandidate(token: object, candidate: Candidate): PreparedSourceGroundOrder {
    if (candidate.allocations) {
      const scope = this.#scope!
      assertAuthorityRuntimeReferenceCandidate(
        candidate.allocations,
        scope.references,
        scope.manager,
        candidate.registry!,
        'before',
      )
      this.#matchMembers(candidate.after, candidate.members!)
    }
    const entriesToReview = candidate.walkOffset
      ? [candidate.walkOffset.delta.afterEntry]
      : candidate.after.entries.values()
    for (const entry of entriesToReview) {
      // Unchanged links belong to the complete before-state audit. A player
      // step requires that audit at preflight before its candidate can apply.
      if (!candidate.allocations && !candidate.walkOffset && candidate.before.entries.get(entry.key) === entry) continue
      if (entry.loaded) {
        this.#covered(entry.loaded)
        check(
          entry.active && entry.pose && samePose(entry.loaded, entry.pose),
          'candidate loaded link differs from final pose',
        )
      }
      if (entry.find)
        check(
          entry.active && entry.pose && sectorContains(entry.find, entry.pose),
          'candidate Find link differs from final pose',
        )
      if (!entry.active)
        check(
          !entry.loaded && !entry.find && entry.pose === null && entry.screenOffset === null && entry.ordering === null,
          'inactive history cannot retain executable state or links',
        )
    }
    check(
      this.#pending.get(token) === candidate && candidate.before === this.#state && candidate.epoch === this.#epoch,
      'prepared link journal was superseded',
    )
    candidate.status = 'sealed'
    return AuthoritySourceGroundOrder.#facade(this, token, candidate.playerStepPreflight === undefined)
  }
  /** Restore direct arrays against exact genuine final allocation lifetimes.
   * A prepared reference restore may additionally retain omitted future rows,
   * but only as inactive/unlinked history. Reference and physical restore apply
   * first; this metadata rolls back before either outer participant rewinds. */
  prepareRestore(
    input: unknown,
    options?: {
      readonly allocations: AuthorityRuntimeReferenceCandidate
      readonly registry: ReadonlyMap<string, Entity>
    },
  ): PreparedSourceGroundOrder {
    this.#validate(this.#state)
    const scope = this.#scope!,
      candidate: Candidate = {
        before: this.#state,
        after: copy(this.#state),
        epoch: this.#epoch,
        offsets: new Map(),
        facts: new Map(),
        events: 0,
        kind: 'restore',
        status: 'sealed',
        appliedEpoch: -1,
      }
    if (options) {
      const fields = data(options, ['allocations', 'registry']),
        registry = fields.registry as ReadonlyMap<string, Entity>,
        allocations = fields.allocations as AuthorityRuntimeReferenceCandidate,
        rows = readAuthorityRuntimeReferenceCandidate(allocations, scope.references, scope.manager, registry)
      candidate.allocations = allocations
      candidate.registry = registry
      candidate.members = new Map(rows.map(row => [row.row.key, row]))
      candidate.memberHandles = new Map(rows.map(row => [hkey(row.row.handle), row]))
    }
    const members = candidate.members ?? this.#installedMembers()
    const saved = data(input, ['format', 'version', 'profile', 'identity', 'coverage', 'rows', 'loaded', 'find'])
    check(
      saved.format === 'openarcanum-authority-source-ground-order' &&
        saved.version === 2 &&
        saved.profile === this.profile &&
        saved.identity === this.identity,
      'saved source ground profile or identity differs',
    )
    const coverage = array(saved.coverage, 4096).map(value => this.#sector(value))
    check(
      coverage.length === this.#coverage.size &&
        new Set(coverage.map(skey)).size === coverage.length &&
        coverage.every(value => this.#coverage.has(skey(value))),
      'saved loaded coverage differs',
    )
    const state: State = {
        entries: new Map(),
        handles: new Map(),
        loaded: new Map(),
        find: new Map(),
        revision: this.#state.revision,
      },
      sourceRows = new Map((scope.history ?? scope.editor!).objects.map(row => [row.key, row]))
    const seen = new Set<string>()
    for (const value of array(saved.rows)) {
      const row = data(value, [
          'key',
          'sourceRowKey',
          'incarnation',
          'handle',
          'active',
          'pose',
          'screenOffset',
          'ordering',
        ]),
        member = typeof row.key === 'string' ? members.get(row.key) : undefined,
        current = handle(row.handle),
        source = member?.row.sourceRowKey ? (sourceRows.get(member.row.sourceRowKey) ?? null) : null
      check(
        member &&
          (!member.row.sourceRowKey || !scope.prototypeKeys.has(member.row.sourceRowKey)) &&
          !seen.has(member.row.key) &&
          row.sourceRowKey === member.row.sourceRowKey &&
          row.incarnation === member.row.incarnation &&
          sameHandle(member.row.handle, current) &&
          row.active === member.row.active,
        'saved allocation key, incarnation or handle differs',
      )
      const active = member.row.active,
        pose = active ? this.#tile(row.pose) : null,
        screenOffset = active ? point(row.screenOffset) : null
      check(
        active
          ? typeof row.ordering === 'string' && row.ordering.length <= 256
          : row.pose === null && row.screenOffset === null && row.ordering === null,
        'saved inactive history or ordering signature differs',
      )
      if (source && member.actor === null)
        check(
          pose &&
            screenOffset &&
            samePose({ mapId: source.mapId, location: source.location }, pose) &&
            ordering(source) === row.ordering &&
            source.screenOffset[0] === screenOffset[0] &&
            source.screenOffset[1] === screenOffset[1],
          'saved metadata-only source pose or ordering differs',
        )
      const actor = member.actor as unknown as Entity | null,
        lease =
          actor && scope.manager.entities.get(actor.id) === actor ? scope.manager.captureEntityAllocation(actor) : null,
        entry: Entry = {
          key: member.row.key,
          sourceRowKey: member.row.sourceRowKey,
          incarnation: member.row.incarnation,
          handle: member.row.handle,
          active,
          typeId: member.row.typeId,
          prototypeId: member.row.prototypeId,
          source,
          actor: actor ? new WeakRef(actor) : null,
          lease,
          pose,
          screenOffset,
          ordering: active ? (row.ordering as string) : null,
          loaded: null,
          find: null,
        }
      seen.add(entry.key)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
    }
    for (const member of members.values())
      if (
        (!member.row.sourceRowKey || !scope.prototypeKeys.has(member.row.sourceRowKey)) &&
        !seen.has(member.row.key)
      ) {
        check(!member.row.active && member.row.sourceRowKey === null, 'saved allocation universe is incomplete')
        const entry = this.#entry(member.row, null, null, member.actor, candidate)
        state.entries.set(entry.key, entry)
        state.handles.set(hkey(entry.handle), entry.key)
      }
    this.#matchMembers(state, members)
    for (const value of array(saved.loaded)) {
      const row = data(value, ['tile', 'keys']),
        tile = this.#tile(row.tile)
      this.#covered(tile)
      const keys = array(row.keys, BUCKET).map(key => {
        check(typeof key === 'string' && state.entries.has(key), 'unknown saved loaded row')
        return key
      })
      check(keys.length > 0 && !state.loaded.has(tkey(tile)), 'duplicate or empty saved loaded bucket')
      for (const key of keys) {
        const entry = state.entries.get(key)!
        check(
          entry.active && entry.pose && !entry.loaded && samePose(entry.pose, tile),
          'duplicate or misplaced saved loaded row',
        )
        state.entries.set(key, { ...entry, loaded: tile })
      }
      state.loaded.set(tkey(tile), Object.freeze(keys))
    }
    for (const value of array(saved.find)) {
      const row = data(value, ['sector', 'keys']),
        address = this.#sector(row.sector),
        keys = array(row.keys, BUCKET).map(key => {
          check(typeof key === 'string' && state.entries.has(key), 'unknown saved Find row')
          return key
        })
      check(keys.length > 0 && !state.find.has(skey(address)), 'duplicate or empty saved Find bucket')
      for (const key of keys) {
        const entry = state.entries.get(key)!
        check(
          entry.active && entry.pose && !entry.find && skey(sectorAt(entry.pose)) === skey(address),
          'duplicate or misplaced saved Find row',
        )
        state.entries.set(key, { ...entry, find: address })
      }
      state.find.set(skey(address), Object.freeze(keys))
    }
    for (const entry of state.entries.values())
      if (entry.source && !entry.actor) {
        const before = this.#state.entries.get(entry.key)!
        check(
          (entry.loaded === null) === (before.loaded === null) &&
            (entry.find === null) === (before.find === null) &&
            (!entry.loaded || samePose(entry.loaded, before.loaded!)) &&
            (!entry.find || skey(entry.find) === skey(before.find!)),
          'saved metadata-only source links differ',
        )
      }
    for (const kind of ['loaded', 'find'] as const)
      for (const [address, keys] of state[kind]) {
        const metadata = keys.filter(key => !state.entries.get(key)!.actor),
          before = (this.#state[kind].get(address) ?? []).filter(key => !this.#state.entries.get(key)!.actor)
        check(JSON.stringify(metadata) === JSON.stringify(before), 'saved metadata-only source order differs')
      }
    const token = Object.freeze({})
    check(this.#pending.size < 64, 'too many link journals')
    candidate.after = state
    this.#pending.set(token, candidate)
    return AuthoritySourceGroundOrder.#facade(this, token)
  }
  static #facade(owner: AuthoritySourceGroundOrder, token: object, capturePlanning = true): PreparedSourceGroundOrder {
    const weak = new WeakRef(owner),
      call = (operation: 'preflight' | 'apply' | 'undo' | 'preflightUndo' | 'publish' | 'discard') => {
        const service = weak.deref()
        if (!service && operation === 'discard') return
        check(service, 'expired source ground service')
        service.#operation(token, operation)
      }
    const prepared = Object.freeze({
      preflight: (after = false) => call(after ? 'preflightUndo' : 'preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightUndo'),
      rollback: () => call('undo'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
    if (capturePlanning) {
      planningWeakSet.call(planningPreparedGround, prepared, { owner: weak, token })
      owner.#captureReadJournal(prepared, token)
    }
    return prepared
  }
  #reviewWalkOffset(token: object, candidate: Candidate, phase?: 'before' | 'after'): void {
    const scope = this.#live(),
      { roster, referenceEpoch, tileKeys, delta } = candidate.walkOffset!
    const applied = candidate.status === 'applied'
    const assertVersion = () => {
      check(
        scope.references.allocationRevision() === candidate.before.revision &&
          scope.references.allocationEpoch === referenceEpoch,
        'Walk offset allocation table changed',
      )
      roster.assertCurrent(scope.manager)
      check(
        this.#scope === scope &&
          this.#pending.get(token) === candidate &&
          this.#state === (applied ? candidate.after : candidate.before) &&
          this.#epoch === (applied ? candidate.appliedEpoch : candidate.epoch),
        'Walk offset Ground state changed',
      )
    }
    assertVersion()
    if (!phase) return
    const virtualAfter = phase === 'after' && !applied
    for (const tileKey of tileKeys) {
      const bucket = virtualAfter
        ? delta.loadedChanges.find(change => change.tileKey === tileKey)?.after
        : this.#state.loaded.get(tileKey)
      for (const key of bucket ?? []) {
        const entry = virtualAfter && key === delta.entryKey ? delta.afterEntry : this.#state.entries.get(key)!
        this.#review(entry, true, undefined, true)
      }
    }
    assertVersion()
  }
  #operation(token: object, operation: 'preflight' | 'apply' | 'undo' | 'preflightUndo' | 'publish' | 'discard'): void {
    if (operation === 'discard') {
      this.discard(token)
      return
    }
    const scope = this.#live(),
      candidate = this.#pending.get(token)
    check(candidate, 'retired source ground participant')
    if (candidate.walkOffset) {
      if (operation === 'preflight') {
        check(candidate.status === 'sealed', 'Walk offset is not prepared')
        candidate.walkOffset.preflighted = false
        this.#reviewWalkOffset(token, candidate, 'before')
        candidate.walkOffset.preflighted = true
      } else if (operation === 'apply') {
        check(
          candidate.status === 'sealed' && candidate.walkOffset.preflighted,
          'Walk offset requires Ground preflight',
        )
        this.#reviewWalkOffset(token, candidate, 'after')
        const { delta } = candidate.walkOffset
        this.#state.entries.set(delta.entryKey, delta.afterEntry)
        for (const change of delta.loadedChanges) {
          if (change.after !== undefined) this.#state.loaded.set(change.tileKey, change.after)
          else this.#state.loaded.delete(change.tileKey)
        }
        this.#state = candidate.after
        candidate.status = 'applied'
        candidate.appliedEpoch = ++this.#epoch
        this.#markReadJournal(candidate, 'applied')
        for (const other of this.#pending.keys()) if (other !== token) this.discard(other)
      } else if (operation === 'publish') {
        check(candidate.status === 'applied', 'Walk offset is not installed')
        this.#reviewWalkOffset(token, candidate)
        this.#markReadJournal(candidate, 'published')
        this.discard(token)
      } else if (candidate.status === 'applied') {
        this.#reviewWalkOffset(token, candidate, 'after')
        if (operation === 'undo') {
          const { delta } = candidate.walkOffset
          this.#state.entries.set(delta.entryKey, delta.beforeEntry)
          for (const change of delta.loadedChanges) {
            if (change.before !== undefined) this.#state.loaded.set(change.tileKey, change.before)
            else this.#state.loaded.delete(change.tileKey)
          }
          this.#state = candidate.before
          this.#epoch++
          this.#markReadJournal(candidate, 'undone')
          this.discard(token)
        }
      } else if (operation === 'undo') this.discard(token)
      return
    }
    if (operation === 'publish') {
      check(
        candidate.status === 'applied' && candidate.appliedEpoch === this.#epoch,
        'unapplied or superseded publication',
      )
      this.#markPlanningRewind(candidate, 'published')
      this.#markReadJournal(candidate, 'published')
      this.discard(token)
      return
    }
    if (operation === 'preflightUndo' || operation === 'undo') {
      // A rejected after-state audit has not installed Ground links. The
      // enclosing world commit can discard this candidate and undo placement.
      if (
        operation === 'preflightUndo' &&
        candidate.playerPlacement &&
        candidate.status === 'sealed' &&
        this.#state === candidate.before &&
        this.#epoch === candidate.epoch
      )
        return
      check(
        candidate.status === 'applied'
          ? this.#state === candidate.after && this.#epoch === candidate.appliedEpoch
          : operation === 'undo' &&
              candidate.status === 'sealed' &&
              this.#state === candidate.before &&
              this.#epoch === candidate.epoch,
        'source ground rollback was superseded',
      )
      if (operation === 'preflightUndo') {
        this.#validate(candidate.after)
        return
      }
      if (candidate.status === 'applied') {
        this.#validate(candidate.after)
        this.#state = candidate.before
        this.#epoch++
      }
      this.#markPlanningRewind(candidate, 'rolled-back')
      this.#markReadJournal(candidate, 'undone')
      this.discard(token)
      return
    }
    check(
      candidate.status === 'sealed' && candidate.before === this.#state && candidate.epoch === this.#epoch,
      'source ground candidate was superseded',
    )
    if (operation === 'preflight') {
      const playerStep = candidate.playerStepPreflight !== undefined
      if (playerStep) candidate.playerStepPreflight = false
      if (candidate.playerPlacement) {
        const { placement, mover } = candidate.playerPlacement
        check(
          readAuthorityPartyPlacementGroundStep(placement)?.phase === 'prepared' &&
            scope.references.allocationRevision() === candidate.before.revision,
          'player step lost its prepared placement or allocation table',
        )
        this.#review(mover, true, undefined, true)
      } else this.#validate(candidate.before, true, undefined, candidate.singleMove)
      if (candidate.allocations)
        assertAuthorityRuntimeReferenceCandidate(
          candidate.allocations,
          scope.references,
          scope.manager,
          candidate.registry!,
          'before',
        )
      if (playerStep) {
        check(
          this.#pending.get(token) === candidate && candidate.before === this.#state && candidate.epoch === this.#epoch,
          'player step preflight was superseded',
        )
        candidate.playerStepPreflight = true
      }
      return
    }
    check(candidate.playerStepPreflight !== false, 'player step requires Ground preflight')
    const retained =
      candidate.kind === 'journal' &&
      !candidate.allocations &&
      scope.references.allocationRevision() === candidate.before.revision
    if (candidate.playerPlacement)
      check(
        retained && readAuthorityPartyPlacementGroundStep(candidate.playerPlacement.placement)?.phase === 'applied',
        'player step lost its installed placement or allocation table',
      )
    // A facts-only journal keeps the same actor and link roster. As with a
    // retained player step, Ground's after-state scan can review the live
    // allocations while References checks membership and cache coverage.
    const factsOnly = candidate.factEvents === candidate.events
    const combined =
      retained &&
      (candidate.playerStepPreflight === true || factsOnly) &&
      reviewRetainedAuthorityGroundPopulation(scope.references, read =>
        this.#validate(candidate.after, false, undefined, candidate.singleMove, read),
      )
    if (retained) {
      // A journal without a bound allocation candidate can only change links
      // and facts. With the same table, validate the installed population in
      // place and check every existing lease against the physical after-state.
      if (!combined) scope.references.assertCurrentAllocationPopulation()
    } else {
      const members = candidate.allocations
        ? new Map(
            readAuthorityRuntimeReferenceCandidate(
              candidate.allocations,
              scope.references,
              scope.manager,
              candidate.registry!,
              'installed',
            ).map(member => [member.row.key, member]),
          )
        : this.#installedMembers()
      this.#matchMembers(candidate.after, members)
      // Leases for staged allocations can only be captured after the actual
      // common registration and reference participant are installed.
      const entries = new Map<string, Entry>()
      for (const entry of candidate.after.entries.values()) {
        const actor = members.get(entry.key)!.actor as unknown as Entity | null
        entries.set(entry.key, { ...entry, lease: actor ? scope.manager.captureEntityAllocation(actor) : null })
      }
      candidate.after = { ...candidate.after, entries }
    }
    if (!combined) this.#validate(candidate.after, false, undefined, retained && candidate.singleMove)
    for (const [key, offset] of candidate.offsets) {
      const facts = this.#facts(candidate.after.entries.get(key)!)
      check(
        facts.screenOffset[0] === offset[0] && facts.screenOffset[1] === offset[1],
        'candidate screen offset was not installed',
      )
    }
    const revision = scope.references.allocationRevision()
    if (retained) check(revision === candidate.before.revision, 'runtime allocation table changed during link apply')
    candidate.after.revision = revision
    this.#state = candidate.after
    candidate.status = 'applied'
    candidate.appliedEpoch = ++this.#epoch
    this.#markPlanningRewind(candidate, 'applied')
    this.#markReadJournal(candidate, 'applied')
    for (const other of this.#pending.keys()) if (other !== token) this.discard(other)
  }
  discard(token: object): void {
    const candidate = this.#pending.get(token)
    if (candidate) {
      this.#markPlanningRewind(candidate, 'discarded')
      this.#markReadJournal(candidate, 'discarded')
    }
    if (this.#pending.delete(token)) this.#retired.add(token)
  }
  dispose(): void {
    if (this.#scope) {
      const routeErrors: unknown[] = []
      routeApply(routeForEach, this.#routeQueries, [
        (_proof: RouteQueryProof, query: AuthoritySourceGroundRouteQuery) => {
          try {
            this.#disposeRouteQuery(query)
          } catch (error) {
            canonicalAppend(routeErrors, error)
          }
        },
      ])
      this.#canonicalRetiring = true
      this.#canonicalSnapshots = new canonicalWeakMapConstructor()
      for (const cap of this.#planningOpen) planningImageDispose.call(this, cap)
      for (const token of this.#pending.keys()) this.#retired.add(token)
      this.#pending.clear()
      this.#coverage.clear()
      this.#state.entries.clear()
      this.#state.handles.clear()
      this.#state.loaded.clear()
      this.#state.find.clear()
      this.#factDtos = new WeakMap()
      this.#factOrders = new WeakMap()
      this.#scope = null
      if (routeErrors.length) throw new AggregateError(routeErrors, 'Ground Route query disposal failed')
    }
  }
}

const planningImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImage,
  planningImageAssert = AuthoritySourceGroundOrder.prototype.assertPlanningImage,
  planningImageRead = AuthoritySourceGroundOrder.prototype.readPlanningImage,
  planningActorsRead = AuthoritySourceGroundOrder.prototype.readPlanningActors,
  planningSnapshotRead = AuthoritySourceGroundOrder.prototype.readPlanningSnapshot,
  planningImageDispose = AuthoritySourceGroundOrder.prototype.disposePlanningImage
export function captureAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningImageCapture.call(owner, population)
}
export function assertAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): void {
  planningImageAssert.call(owner, image, expectedPopulation)
}
export function readAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): AuthoritySourceGroundPlanningRows {
  return planningImageRead.call(owner, image)
}
export function readAuthoritySourceGroundPlanningActors(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): readonly WeakRef<AuthorityEntity>[] {
  return planningActorsRead.call(owner, image)
}
export function readAuthoritySourceGroundPlanningSnapshot(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningSnapshot {
  return planningSnapshotRead.call(owner, image, expectedPopulation)
}
export function disposeAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): void {
  planningImageDispose.call(owner, image)
}

const planningOffsetProviderAssert = AuthoritySourceGroundOrder.prototype.assertPlanningOffsetProvider
export function assertAuthoritySourceGroundPlanningOffsetProvider(
  owner: AuthoritySourceGroundOrder,
  provider: ((actor: AuthorityEntity) => Point | null) | undefined,
): void {
  planningOffsetProviderAssert.call(owner, provider)
}

const groundRewindPrepare = AuthoritySourceGroundOrder.prototype.preparePlanningRewind,
  groundRewindRebase = AuthoritySourceGroundOrder.prototype.rebasePlanningAfterRewind,
  groundRewindDispose = AuthoritySourceGroundOrder.prototype.disposePlanningRewind
export function prepareAuthoritySourceGroundPlanningRewind(
  owner: AuthoritySourceGroundOrder,
  old: AuthoritySourceGroundPlanningImage,
  prepared: PreparedSourceGroundOrder,
  reference?: AuthorityRuntimeReferencePlanningRewind,
): AuthoritySourceGroundPlanningRewind {
  return groundRewindPrepare.call(owner, old, prepared, reference)
}
export function rebaseAuthoritySourceGroundPlanningAfterRewind(
  owner: AuthoritySourceGroundOrder,
  receipt: AuthoritySourceGroundPlanningRewind,
  population?: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return groundRewindRebase.call(owner, receipt, population)
}
export function disposeAuthoritySourceGroundPlanningRewind(
  owner: AuthoritySourceGroundOrder,
  receipt: AuthoritySourceGroundPlanningRewind,
): void {
  groundRewindDispose.call(owner, receipt)
}

const planningJoinedImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageWithReferenceHistory,
  planningJoinedApply = Reflect.apply
export function captureAuthoritySourceGroundPlanningImageWithReferenceHistory(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(planningJoinedImageCapture, owner, [population])
}

const planningNpcImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageForNpc
export function captureAuthoritySourceGroundPlanningImageForNpc(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(planningNpcImageCapture, owner, [population])
}

const canonicalSnapshotCapture = AuthoritySourceGroundOrder.prototype.captureCanonicalSnapshot,
  canonicalSnapshotAssert = AuthoritySourceGroundOrder.prototype.assertCanonicalSnapshot,
  canonicalSnapshotRead = AuthoritySourceGroundOrder.prototype.readCanonicalSnapshot,
  canonicalSeedRead = AuthoritySourceGroundOrder.prototype.readCanonicalSeed,
  canonicalRowRead = AuthoritySourceGroundOrder.prototype.readCanonicalRow,
  canonicalLoadedQuery = AuthoritySourceGroundOrder.prototype.queryCanonicalLoadedRows,
  canonicalFindQuery = AuthoritySourceGroundOrder.prototype.queryCanonicalFindRows,
  canonicalSnapshotDispose = AuthoritySourceGroundOrder.prototype.disposeCanonicalSnapshot
export function captureAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  population: AuthorityRuntimeReferencePlanningPopulation,
  references: AuthorityRuntimeReferenceSpatialView,
): AuthoritySourceGroundCanonicalSnapshot {
  return canonicalApply(canonicalSnapshotCapture, owner, [image, population, references])
}
export function assertAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): void {
  canonicalApply(canonicalSnapshotAssert, owner, [cap])
}
export function readAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): AuthoritySourceGroundPlanningRows {
  return canonicalApply(canonicalSnapshotRead, owner, [cap])
}
export function readAuthoritySourceGroundCanonicalRow(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  low: number,
  high: number,
): AuthoritySourceGroundPlanningRow | null {
  return canonicalApply(canonicalRowRead, owner, [cap, low, high])
}
export function queryAuthoritySourceGroundCanonicalLoadedRows(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
  typeMask: number,
  exclusionMask = 3,
): readonly AuthoritySourceGroundPlanningRow[] {
  return canonicalApply(canonicalLoadedQuery, owner, [cap, mapId, x, y, typeMask, exclusionMask])
}
export function queryAuthoritySourceGroundCanonicalFindRows(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
): readonly AuthoritySourceGroundPlanningRow[] {
  return canonicalApply(canonicalFindQuery, owner, [cap, mapId, x, y])
}
export function disposeAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): void {
  canonicalApply(canonicalSnapshotDispose, owner, [cap])
}

export function readAuthoritySourceGroundCanonicalSeed(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): AuthoritySourceGroundPlanningSnapshot {
  return canonicalApply(canonicalSeedRead, owner, [cap])
}

const routeQueryCapture = AuthoritySourceGroundOrder.prototype.captureRouteQuery,
  routeRowsQuery = AuthoritySourceGroundOrder.prototype.queryRouteRows,
  routeQueryAssert = AuthoritySourceGroundOrder.prototype.assertRouteQuery,
  routeQueryDispose = AuthoritySourceGroundOrder.prototype.disposeRouteQuery,
  routeQueryCount = AuthoritySourceGroundOrder.prototype.routeQueryCount
const routeRectangleRowsQuery = AuthoritySourceGroundOrder.prototype.queryRouteRectangleRows,
  routeIdentityBorrow = AuthoritySourceGroundOrder.prototype.withRouteQueryIdentityBorrow
export function withAuthoritySourceGroundRouteIdentityBorrow<T>(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  body: () => T,
): T {
  return routeApply(routeIdentityBorrow, owner, [query, body]) as T
}
export function captureAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  queries: AuthorityStaticReferenceQueries,
): AuthoritySourceGroundRouteQuery {
  return routeApply(routeQueryCapture, owner, [queries])
}
export function queryAuthoritySourceGroundRouteRows(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  tile: SourceGroundTile,
  mask: number,
): readonly SourceGroundRow[] {
  return routeApply(routeRowsQuery, owner, [query, tile, mask])
}
export function queryAuthoritySourceGroundRouteRectangleRows(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  first: SourceGroundTile,
  last: SourceGroundTile,
  mask: number,
): readonly SourceGroundRow[] {
  return routeApply(routeRectangleRowsQuery, owner, [query, first, last, mask])
}
export function assertAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
): void {
  routeApply(routeQueryAssert, owner, [query])
}
export function disposeAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
): void {
  routeApply(routeQueryDispose, owner, [query])
}
export function readAuthoritySourceGroundRouteQueryCount(owner: AuthoritySourceGroundOrder): number {
  return routeApply(routeQueryCount, owner, [])
}

const routeString = String,
  routeOriginalPairing = AuthoritySourceGroundOrder.prototype.assertReferences,
  routePairingInspect = AuthoritySourceGroundOrder.prototype.canShareRoutePairingClose
export function canShareAuthoritySourceGroundRoutePairingClose(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  references: AuthorityRuntimeReferences,
  pairing: unknown,
): boolean {
  try {
    return routeApply(routePairingInspect, owner, [query, references, pairing]) as boolean
  } catch {
    return false
  }
}

const routeJournalAssert = AuthoritySourceGroundOrder.prototype.assertPreparedRouteRead,
  routeJournalRollback = AuthoritySourceGroundOrder.prototype.readPreparedRouteRollbackRevision
export function assertAuthoritySourceGroundPreparedRouteRead(
  owner: AuthoritySourceGroundOrder,
  prepared: PreparedSourceGroundOrder,
  expectedEpoch: number,
): void {
  routeApply(routeJournalAssert, owner, [prepared, expectedEpoch])
}
export function readAuthoritySourceGroundPreparedRouteRollbackRevision(
  owner: AuthoritySourceGroundOrder,
  prepared: PreparedSourceGroundOrder,
  expectedEpoch: number,
): number {
  return routeApply(routeJournalRollback, owner, [prepared, expectedEpoch])
}

const routePrefixRead = AuthoritySourceGroundOrder.prototype.readRoutePrefixMetadata,
  routePrefixPerform = AuthoritySourceGroundOrder.prototype.performRoutePrefix
export function readAuthoritySourceGroundRoutePrefixMetadata(
  operation: AuthoritySourceGroundRoutePrefixOperation,
): AuthoritySourceGroundRoutePrefixMetadata | null {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined,
    owner = work ? (routeApply(planningDeref, work.owner, []) as AuthoritySourceGroundOrder | undefined) : undefined
  return owner
    ? (routeApply(routePrefixRead, owner, [operation]) as AuthoritySourceGroundRoutePrefixMetadata | null)
    : null
}
export function performAuthoritySourceGroundRoutePrefix(
  operation: AuthoritySourceGroundRoutePrefixOperation,
  native: boolean,
): void {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined,
    owner = work ? (routeApply(planningDeref, work.owner, []) as AuthoritySourceGroundOrder | undefined) : undefined
  if (!owner) throw routePrefixProtocol('foreign or expired ordinary Route prefix')
  routeApply(routePrefixPerform, owner, [operation, native])
}

interface GroundNativePlanning {
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly aid: WeakRef<AuthorityOriginalCurrentAidAttackPlanningState>
  readonly aidOwner: WeakRef<import('./AuthorityOriginalCurrentAid').default>
  readonly draft: WeakRef<ScriptTransactionDraft>
}
const groundNativeImages = new WeakMap<AuthoritySourceGroundPlanningImage, GroundNativePlanning>()
let nativeGroundRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        | 'readAuthorityOriginalAttackNativeBindings'
        | 'readAuthorityOriginalAttackNativeActivePlanning'
        | 'readAuthorityOriginalAttackNativePlanningActorState'
        | 'assertAuthorityOriginalAttackNativePlanningWorldServices'
        | 'readAuthorityOriginalAttackNativePlanningGroundPhase'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalSourceAttackNativeOwners'> &
        Pick<
          typeof import('./AuthorityOriginalCurrentAid'),
          | 'assertAuthorityOriginalCurrentAidAttackPlanningState'
          | 'assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo'
        >
    >
  | undefined
function groundNativeRoutes() {
  if (!nativeGroundRoutes) {
    const n = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      a = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    nativeGroundRoutes = Object.freeze({
      readAuthorityOriginalAttackNativeBindings: n.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: n.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningActorState: n.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningWorldServices:
        n.assertAuthorityOriginalAttackNativePlanningWorldServices,
      readAuthorityOriginalAttackNativePlanningGroundPhase: n.readAuthorityOriginalAttackNativePlanningGroundPhase,
      readAuthorityOriginalSourceAttackNativeOwners: w.readAuthorityOriginalSourceAttackNativeOwners,
      assertAuthorityOriginalCurrentAidAttackPlanningState: a.assertAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo:
        a.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
    })
  }
  return nativeGroundRoutes
}
function assertGroundNativePlanning(row: GroundNativePlanning): void {
  const native = planningDeref.call(row.native) as AuthorityOriginalAttackNative | undefined,
    capture = planningDeref.call(row.capture) as AuthorityOriginalAttackPlanningCapture | undefined,
    state = planningDeref.call(row.state) as AuthorityOriginalAttackNativeActorState | undefined,
    aid = planningDeref.call(row.aid) as AuthorityOriginalCurrentAidAttackPlanningState | undefined,
    owner = planningDeref.call(row.aidOwner) as import('./AuthorityOriginalCurrentAid').default | undefined,
    draft = planningDeref.call(row.draft) as ScriptTransactionDraft | undefined
  check(native && capture && state && aid && owner && draft, 'Native Ground supplement lifetime expired')
  const n = groundNativeRoutes(),
    phase = n.readAuthorityOriginalAttackNativePlanningGroundPhase(native, capture, draft, state)
  n.assertAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft, phase)
  if (phase === 'outer-undo')
    n.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(aid, owner, native, capture, draft)
  else n.assertAuthorityOriginalCurrentAidAttackPlanningState(aid, owner, native, capture, draft, phase)
}
interface GroundPcPlanning {
  readonly server: WeakRef<import('./AuthorityServer').AuthorityServer>
  readonly services: import('./AuthorityServer').AuthorityServerPcPlanningServices
  readonly world: WeakRef<import('./AuthorityOriginalSpellWorld').default>
  readonly player: WeakRef<AuthorityEntity>
  readonly aid: WeakRef<import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState>
  readonly draft: WeakRef<ScriptTransactionDraft>
}
const groundPcImages = new WeakMap<AuthoritySourceGroundPlanningImage, GroundPcPlanning>()
let pcGroundApi:
  | Readonly<
      Pick<typeof import('./AuthorityServer'), 'readAuthorityServerPcPlanningServices'> &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalSourcePcPlanningOwners'> &
        Pick<typeof import('./AuthorityOriginalCurrentAid'), 'assertAuthorityOriginalCurrentAidPcPlanningState'>
    >
  | undefined
function pcGroundRoutes() {
  if (!pcGroundApi) {
    const s = require('./AuthorityServer') as typeof import('./AuthorityServer'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      a = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    pcGroundApi = Object.freeze({
      readAuthorityServerPcPlanningServices: s.readAuthorityServerPcPlanningServices,
      readAuthorityOriginalSourcePcPlanningOwners: w.readAuthorityOriginalSourcePcPlanningOwners,
      assertAuthorityOriginalCurrentAidPcPlanningState: a.assertAuthorityOriginalCurrentAidPcPlanningState,
    })
  }
  return pcGroundApi
}
function assertGroundPcPlanning(owner: AuthoritySourceGroundOrder, row: GroundPcPlanning): void {
  const server = planningDeref.call(row.server) as import('./AuthorityServer').AuthorityServer | undefined,
    world = planningDeref.call(row.world) as import('./AuthorityOriginalSpellWorld').default | undefined,
    player = planningDeref.call(row.player) as AuthorityEntity | undefined,
    aid = planningDeref.call(row.aid) as
      | import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState
      | undefined,
    draft = planningDeref.call(row.draft) as ScriptTransactionDraft | undefined
  check(server && world && player && aid && draft, 'PC Ground observation expired')
  const r = pcGroundRoutes(),
    physical = r.readAuthorityServerPcPlanningServices(server, row.services, world, player, draft),
    w = r.readAuthorityOriginalSourcePcPlanningOwners(world, player)
  check(physical.ground === owner, 'PC Ground physical owner changed')
  r.assertAuthorityOriginalCurrentAidPcPlanningState(w.currentAid, aid, world, player, draft, 'pre-motion')
}
const groundPcImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageForPc
export function captureAuthoritySourceGroundPlanningImageForPc(
  owner: AuthoritySourceGroundOrder,
  ...args: Parameters<AuthoritySourceGroundOrder['capturePlanningImageForPc']>
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(groundPcImageCapture, owner, args)
}
const groundAttackImage = AuthoritySourceGroundOrder.prototype.capturePlanningImageForAttack,
  groundAidProvider = AuthoritySourceGroundOrder.prototype.assertPlanningCurrentAidProvider
export function captureAuthoritySourceGroundPlanningImageForAttack(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  aid: AuthorityOriginalCurrentAidAttackPlanningState,
  draft: ScriptTransactionDraft,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(groundAttackImage, owner, [population, native, capture, aid, draft])
}
export function assertAuthoritySourceGroundPlanningCurrentAidProvider(
  owner: AuthoritySourceGroundOrder,
  provider: ((actor: AuthorityEntity) => number | null) | null,
): void {
  planningJoinedApply(groundAidProvider, owner, [provider])
}

const groundDiagnosticHash = createHash,
  groundDiagnosticJson = JSON.stringify,
  groundDiagnosticEach = Map.prototype.forEach,
  groundDiagnosticApply = Reflect.apply
const groundDiagnosticObject = Object.prototype,
  groundDiagnosticArray = Array.prototype,
  groundDiagnosticDescriptor = Object.getOwnPropertyDescriptor,
  groundDiagnosticPrototype = Object.getPrototypeOf,
  groundDiagnosticOwn = Object.hasOwn
function groundDiagnosticGlobals(): boolean {
  if (!callbackFreeMetadataGlobals() || groundDiagnosticPrototype(groundDiagnosticArray) !== groundDiagnosticObject)
    return false
  const a = groundDiagnosticDescriptor(groundDiagnosticObject, 'toJSON'),
    b = groundDiagnosticDescriptor(groundDiagnosticArray, 'toJSON')
  return (
    (!a || (groundDiagnosticOwn(a, 'value') && a.value === undefined)) &&
    (!b || (groundDiagnosticOwn(b, 'value') && b.value === undefined))
  )
}
