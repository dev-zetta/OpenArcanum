import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from '../AuthorityOriginalCurrentAid'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataJson,
} from '../AuthorityCallbackFreeMetadata'
import { isOriginalSourceHistoryMetadataCallbackFree } from '../OriginalSourceHistory'
import { isAuthorityEditorSpatialMetadataCallbackFree } from '../AuthorityEditorSpatialOrder'
import {
  captureOriginalSourceHistoryPlanningLifetime,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from '../OriginalSourceHistory'
import {
  captureAuthorityEditorSpatialOrderPlanningLifetime,
  assertAuthorityEditorSpatialOrderPlanningLifetime,
  disposeAuthorityEditorSpatialOrderPlanningLifetime,
  type AuthorityEditorSpatialOrderPlanningLifetime,
} from '../AuthorityEditorSpatialOrder'

import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import GameMap from '../../../shared/map/GameMap'
import Entity from '../../../shared/entity/Entity'
import { readPrototypeNativeComponentGetTarget } from '../../../shared/entity/Prototype'
import { readOwnedRegistryProperty, registryMapGet } from '../../../shared/entity/OwnedRegistryGeneration'
import Manager, {
  beginManagerPlanningAllocationCohort,
  includeManagerPlanningAllocationCohort,
  sealManagerPlanningAllocationCohort,
  assertManagerPlanningAllocationCohort,
  disposeManagerPlanningAllocationCohort,
  readManagerEntityAllocationLeaseCurrent,
  type EntityPlanningAllocationCohort,
  type EntityAllocationLease,
} from '../../../shared/entity/Manager'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceRouteCapture,
} from '../AuthorityStaticReferenceQueries'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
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
} from '../AuthorityRuntimeReferences'
import { reviewRetainedAuthorityGroundPopulation } from '../AuthorityRuntimeReferences'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import type { AuthorityRosterVersion } from '../AuthorityRosterVersion'
import { readAuthorityPartyPlacementGroundStep } from '../AuthorityPartyPlacementPhysical'
import {
  readOriginalSourceHistory,
  type OriginalSourceHistory,
  type OriginalSourceHistoryObject,
} from '../OriginalSourceHistory'
import { readAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from '../AuthorityEditorSpatialOrder'
import { type OriginalRuntimeInitialRows } from '../OriginalRuntimeReferences'
import {
  insertOriginalGroundObject,
  originalGroundObjectOrderKey,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from '../OriginalGroundObjectOrder'
import { sameAuthorityWorld } from '../AuthorityWorldScope'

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
} from '../AuthorityRawPlanningData'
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
} from '../AuthorityRawPlanningData'
import type AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'


export type Point = readonly [number, number]
export type AllocationRowReader = AuthorityRuntimeReferences['allocationRow']
export interface SourceGroundTile {
  readonly mapId: string
  readonly location: Point
}
export interface SourceGroundSector {
  readonly mapId: string
  readonly sector: Point
}
export interface LoadedMove {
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
export interface RoutePrefixWork {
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
export interface RouteLeaseClose {
  atLease: boolean
}
export interface RouteQueryProof {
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
export interface GroundPlanningRewind {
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
export const planningPreparedGround = new WeakMap<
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
export interface CanonicalGroundSnapshot {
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
export const canonicalApply = Reflect.apply,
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
export const canonicalHandleKey = (low: number, high: number) => low + ':' + high
export const canonicalAddressKey = (mapId: string, x: number, y: number) => mapId.length + ':' + mapId + ':' + x + ':' + y
export function canonicalLive<T extends object>(value: WeakRef<T>): T {
  const result = canonicalApply(canonicalDeref, value, []) as T | undefined
  check(result, 'canonical captured snapshot parent expired')
  return result
}
export function canonicalAppend<T>(rows: T[], value: T): void {
  canonicalDefine(rows, rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
export function canonicalDword(value: number): boolean {
  return typeof value === 'number' && canonicalInteger(value) && value >= 0 && value <= 0xffffffff
}

export interface GroundPlanningImage {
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
export const routeGetDescriptor = Object.getOwnPropertyDescriptor,
  routeHasOwn = Object.hasOwn,
  routeIsProxy = types.isProxy
export const routeApply = Reflect.apply,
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
export const routeStringify = JSON.stringify,
  routeSetPrototype = Object.setPrototypeOf,
  routeMapHas = Map.prototype.has,
  routeIsArray = Array.isArray
// Dense private arrays have no inherited toJSON/iterator provider. These keys
// are byte-equivalent to tkey/skey for the same primitive map and coordinates.
export const routeAddressKey = (mapId: string, x: number, y: number) => routeStringify(routeSetPrototype([mapId, x, y], null))
// Eligibility only: no field getter, Proxy trap or caller-supplied proof runs.
// These descriptors live only until the unchanged ordinary gap reads finish.
export function routeOwnData(target: object, key: string): PropertyDescriptor | undefined {
  const descriptor = routeGetDescriptor(target, key)
  return descriptor && routeHasOwn(descriptor, 'value') ? descriptor : undefined
}
export function routeLeaseGapData(entry: Entry, allocation: AuthorityRuntimeReferenceCandidateRow | null): boolean {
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
export const routePrefixWork = new WeakMap<object, RoutePrefixWork>(),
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
export const routePrefixUnavailable = Symbol('route-prefix-unavailable')
export function routePrefixObjectLike(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function')
}
export function routePrefixProtocol(detail: string): Error {
  const error = new routePrefixError('Authority source ground order: ' + detail)
  routePrefixDefine(error, 'code', {
    __proto__: null,
    value: 'UNSUPPORTED_SOURCE_GROUND_ORDER',
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
  return error
}
export function routePrefixFaults(primary: unknown, closing: unknown): AggregateError {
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
export function routePrefixOrdinaryField(value: object, key: PropertyKey): unknown {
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
export function routePrefixField(value: unknown, key: PropertyKey, depth = 0): unknown {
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
export function routePrefixParser(): boolean {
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
export function routePrefixPointData(value: unknown): boolean {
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
export function routePrefixSameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor): boolean {
  return (
    !!a &&
    routeHasOwn(a, 'value') &&
    a.value === b.value &&
    a.writable === b.writable &&
    a.enumerable === b.enumerable &&
    a.configurable === b.configurable
  )
}
export const PLANNING_ROWS_PER_RECIPE = 64
export const planningDeref = WeakRef.prototype.deref,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete,
  planningMapGet = Map.prototype.get,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  planningParse = JSON.parse,
  planningStringify = JSON.stringify,
  planningFreeze = Object.freeze,
  planningMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
export const PORTAL = 'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky'.split(' ')
export const SPELL =
  'Invisible Floating BodyOfAir BodyOfEarth BodyOfFire BodyOfWater DetectingMagic DetectingAlignment DetectingTraps DetectingInvisible Shielded AntiMagicShell BondsOfMagic FullReflection Summoned Illusion Stoned Polymorphed Mirrored Shrunk Passwalled WaterWalking MagneticInversion Charmed Entangled SpokenWithDead TempusFugit MindControlled Drunk Enshrouded Familiar HardenedHands'.split(
    ' ',
  )
export const unavailablePlanningWord: AuthoritySourceGroundPlanningWord = Object.freeze({ available: false })
export const planningTileKey = (tile: SourceGroundTile) =>
  '[' + planningStringify(tile.mapId) + ',' + tile.location[0] + ',' + tile.location[1] + ']'
export const planningSectorKey = (sector: SourceGroundSector) =>
  '[' + planningStringify(sector.mapId) + ',' + sector.sector[0] + ',' + sector.sector[1] + ']'
export function planningTile(raw: AuthorityRawPlanningData, value: SourceGroundTile | null): SourceGroundTile | null {
  if (value === null) return null
  readAuthorityRawPlanningRecord(raw, value)
  const location = readAuthorityRawPlanningArray(raw, value.location)
  check(location.length === 2, 'planning tile requires coordinate pair')
  return Object.freeze({
    mapId: value.mapId,
    location: Object.freeze([location[0] as number, location[1] as number]) as Point,
  })
}
export function planningSector(raw: AuthorityRawPlanningData, value: SourceGroundSector | null): SourceGroundSector | null {
  if (value === null) return null
  readAuthorityRawPlanningRecord(raw, value)
  const sector = readAuthorityRawPlanningArray(raw, value.sector)
  check(sector.length === 2, 'planning sector requires coordinate pair')
  return Object.freeze({
    mapId: value.mapId,
    sector: Object.freeze([sector[0] as number, sector[1] as number]) as Point,
  })
}

export interface Entry {
  readonly key: string
  readonly sourceRowKey: string | null
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
  readonly typeId: number
  readonly prototypeId: number
  readonly source: OriginalSourceHistoryObject | null
  readonly actor: WeakRef<Entity> | null
  readonly active: boolean
  readonly lease: import('../../../shared/entity/Manager').EntityAllocationLease | null
  readonly pose: SourceGroundTile | null
  readonly screenOffset: Point | null
  readonly ordering: string | null
  readonly loaded: SourceGroundTile | null
  readonly find: SourceGroundSector | null
}
export interface State {
  readonly entries: Map<string, Entry>
  readonly handles: Map<string, string>
  readonly loaded: Map<string, readonly string[]>
  readonly find: Map<string, readonly string[]>
  revision: object
}
export interface WalkOffsetDelta {
  readonly entryKey: string
  readonly beforeEntry: Entry
  readonly afterEntry: Entry
  readonly loadedChanges: readonly {
    readonly tileKey: string
    readonly before: readonly string[] | undefined
    readonly after: readonly string[] | undefined
  }[]
}
export interface Candidate {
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
export interface ReadJournal {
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
export interface Scope {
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
export const FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
export const SCENERY =
  'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
    ' ',
  )
export const LIMIT = 100000,
  BUCKET = 4096
export const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority source ground order: ${detail}`), {
    code: 'UNSUPPORTED_SOURCE_GROUND_ORDER',
  })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export const hkey = (handle: OriginalObjectHandle) => `${handle.low}:${handle.high}`
export const tkey = (tile: SourceGroundTile) => JSON.stringify([tile.mapId, ...tile.location])
export const skey = (sector: SourceGroundSector) => JSON.stringify([sector.mapId, ...sector.sector])
export const sectorAt = (tile: SourceGroundTile): SourceGroundSector =>
  Object.freeze({
    mapId: tile.mapId,
    sector: Object.freeze([Math.floor(tile.location[0] / 64), Math.floor(tile.location[1] / 64)]) as Point,
  })
export const sameHandle = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
export const samePose = (a: SourceGroundTile, b: SourceGroundTile) =>
  a.mapId === b.mapId && a.location[0] === b.location[0] && a.location[1] === b.location[1]
export const sectorContains = (sector: SourceGroundSector, tile: SourceGroundTile) =>
  sector.mapId === tile.mapId &&
  sector.sector[0] === Math.floor(tile.location[0] / 64) &&
  sector.sector[1] === Math.floor(tile.location[1] / 64)
export const regionIsFrozen = Object.isFrozen
export function matchesRegionSignature(row: Scope['mapRows'][number]): boolean {
  const json = JSON,
    stringify = json.stringify,
    region = row.region
  // The live map has already returned this exact region. A frozen rectangle
  // has no changing JSON fields, but an inherited hook can still appear.
  if (row.immutableRegion && stringify === routeStringify && (region === null || !('toJSON' in region!))) return true
  return routeApply(stringify, json, [region]) === row.regionSignature
}
export function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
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
export function array(value: unknown, limit = LIMIT): readonly unknown[] {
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
export function signedCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}
export function point(value: unknown): Point {
  const values = array(value, 2)
  check(values.length === 2 && values.every(signedCoordinate), 'signed32 coordinate pair required')
  return Object.freeze([values[0] as number, values[1] as number])
}
export function handle(value: unknown): OriginalObjectHandle {
  const row = data(value, ['low', 'high'])
  check(
    [row.low, row.high].every(v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff) &&
      (row.low !== 0 || row.high !== 0),
    'nonzero handle required',
  )
  return Object.freeze({ low: row.low as number, high: row.high as number })
}
export function bits(value: Iterable<string>, names: readonly string[]): number {
  let word = 0
  for (const name of value) {
    const index = names.indexOf(name)
    check(index >= 0, `unknown current flag ${name}`)
    word = (word | (2 ** index)) >>> 0
  }
  return word
}
export function copy(state: State): State {
  return {
    entries: new Map(state.entries),
    handles: new Map(state.handles),
    loaded: new Map(state.loaded),
    find: new Map(state.find),
    revision: state.revision,
  }
}
export function ordering(facts: OriginalGroundOrderObject): string {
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
