import { authorityProfile } from '../../shared/profiler/runtime'
import {
  copyOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../shared/entity/OwnedRegistryGeneration'
import {
  readAuthorityObjectLightSeedPopulationOperationMetadata as lightPopulationMetadata,
  isAuthorityObjectLightSeedPopulationOperationNative as lightPopulationNative,
  performAuthorityObjectLightSeedPopulationLoop as lightPopulationPerform,
  performAuthorityObjectLightSeedPopulationCurrentOriginalRow as lightPopulationOriginalRow,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
} from './AuthorityObjectLights'
import {
  prepareAuthorityObjectLightSeedNativeRow as seedPrepareRow,
  readAuthorityObjectLightSeedNativeRowMetadata as seedRowMetadata,
  performAuthorityObjectLightSeedNativeRow as seedPerformRow,
  disposeAuthorityObjectLightSeedNativeRow as seedDisposeRow,
  readAuthorityObjectLightSeedFactsTailMetadata as seedTailMetadata,
  performAuthorityObjectLightSeedFactsTail as seedPerformTail,
  isAuthorityObjectLightSeedSelectedResultMetadataCurrent as seedSelectedData,
  type AuthorityObjectLightSeedNativeRow,
  type AuthorityObjectLightSeedFactsTail,
} from './AuthorityObjectLightSeeds'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalSourceHistoryPlanningLifetime,
  captureOriginalSourceHistoryPlanningChild,
  assertOriginalSourceHistoryPlanningChildLifetimes,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from './OriginalSourceHistory'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from './OriginalRuntimeReferences'

import { createHash, randomBytes } from 'node:crypto'
import { types } from 'node:util'
import type ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  readAuthorityPendingBloodAllocation,
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
} from './AuthorityBloodBirths'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import { readAuthorityPendingProjectileAllocation } from './AuthorityProjectileBirths'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import {
  contributeAuthorityAllocationDraft,
  readAuthorityAllocationFinalCandidate,
  readAuthorityItemFinalCandidate,
} from './AuthorityItemTransactions'
import {
  OriginalObjectPool,
  isOriginalObjectPoolValidHandleCallbackFree,
  type OriginalObjectHandle,
  type OriginalObjectPoolState,
} from '@openarcanum/original-formats/maps/OriginalObjectPool'
import {
  OriginalPermanentIdCache,
  compareOriginalObjectIds,
} from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import { decodeOriginalObjectId } from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Entity from '../../shared/entity/Entity'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  captureFixedAllocationRegistryCheck,
  captureFixedAllocationOwnedRegistryCheck,
  isFixedAllocationStructureIdentityCallbackFree,
  type AuthorityFixedAllocationStructure,
} from './AuthorityFixedAllocationStructure'
import Manager, {
  matchesManagerNativeRegistrationProxyCheck,
  isManagerEntityAllocationLeaseCallbackFree,
  reviewManagerNativeRegistrationPreflight,
  readManagerNativeRegistrationPhase,
  assertManagerNativeRegistrationEntity,
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityPlanningAllocationStamp,
  type EntityPlanningSourceDocumentStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import {
  bindOriginalRuntimeInitialRowReview,
  readOriginalRuntimeInitialRows,
  readOriginalStaticTemporaryIds,
  type OriginalStaticTemporaryIds,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import {
  isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree,
  isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree,
  reviewAuthorityReferenceUniverseInitialMemberNative,
  reviewAuthorityReferenceSupplier,
  callAuthorityReferenceSupplier,
  type AuthorityReferenceUniverseSupplierReview,
  captureAuthorityReferenceUniversePlanningStamp,
  reobserveAuthorityReferenceUniversePlanningRegistry,
  assertAuthorityReferenceUniversePlanningStamp,
  disposeAuthorityReferenceUniversePlanningStamp,
  type AuthorityReferenceUniversePlanningStamp,
  assertAuthorityReferenceUniversePopulationTail,
  readAuthorityReferenceUniverse,
  readAuthorityReferenceUniverseNative,
  type AuthorityReferenceUniverse,
  type AuthorityReferenceUniverseMember,
} from './AuthorityReferenceUniverse'
import {
  hasCommittedAuthorityReferenceRoster,
  reviewRetainedAuthorityReferenceRoster,
  type RetainedAuthorityReferenceMember,
} from './AuthorityReferenceUniverse'
import {
  captureOriginalNotificationWrites,
  type OriginalNotificationWrites,
  captureOriginalNotificationReference,
  recaptureOriginalNotificationReference,
  validateOriginalNotificationReference,
  type OriginalNotificationReference,
  type OriginalNotificationValidation,
} from './OriginalNotificationReferences'
import { getOriginalCurrentObjectId, originalObjectIdStaticDomain } from './OriginalCurrentObjectId'
import {
  isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  readOriginalSourceHistoryTemporaryId,
  readOriginalSourceHistoryCache,
  type OriginalSourceHistory,
} from './OriginalSourceHistory'
import { lookupOriginalPermanentId, type OriginalPermanentIdLookupReport } from './OriginalPermanentIdLookup'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceQueries,
} from './AuthorityStaticReferenceQueries'
import {
  readAuthoritySourceGroundRoutePrefixMetadata,
  performAuthoritySourceGroundRoutePrefix,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRoutePrefixMetadata,
} from './AuthoritySourceGroundOrder'

import Utils from '../../shared/misc/Utils'
import GameMap from '../../shared/map/GameMap'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataWeakMap,
} from './AuthorityCallbackFreeMetadata'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

const PROFILE = 'world-live-reference-registry-v1' as const,
  CODEC = 'modern-object-id-v1' as const
const LIMIT = 100000,
  NULL_HANDLE = Object.freeze({ low: 0, high: 0 })
const joinedRegistrationPhase = readManagerNativeRegistrationPhase
const selectedRegistrationLifetime = Manager.prototype.assertStagedRegistrationLifetime
const NAMES = [
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
]
const nativeType = (name: string) => (name === 'Keyring' ? 12 : NAMES.indexOf(name))
const MODERN = [
  'controlled',
  'initial-modern',
  'startup',
  'npc-copy',
  'item-birth',
  'container-birth',
  'gold-birth',
  'projectile-birth',
  'blood-birth',
]
const HISTORICAL = ['npc-copy', 'item-birth', 'container-birth', 'gold-birth', 'projectile-birth', 'blood-birth']
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority runtime references: ${detail}`), { code: 'UNSUPPORTED_RUNTIME_REFERENCE' })
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
const uint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const nonzero = (h: OriginalObjectHandle) => h.low !== 0 || h.high !== 0
const handleKey = (h: OriginalObjectHandle) => `${h.low}:${h.high}`
const allocationHandleFrozen = Object.isFrozen
const allocationHandleFreeze = Object.freeze
const allocationHandleDescriptor = Object.getOwnPropertyDescriptor
const cacheMemoArrayFrom = Array.from
function text(v: unknown): string {
  check(
    typeof v === 'string' && v.length > 0 && v.length <= 8192 && !/[\x00-\x1f\x7f]/.test(v),
    'bounded identity required',
  )
  return v
}
function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    v && typeof v === 'object' && !types.isProxy(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v)),
    'plain own data required',
  )
  check(Reflect.ownKeys(v).length === keys.length, 'unexpected data keys')
  const out: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(v, key)
    check(d && Object.hasOwn(d, 'value'), 'missing own data')
    out[key] = d.value
  }
  return out
}
function handle(v: unknown): OriginalObjectHandle {
  const d = data(v, ['low', 'high'])
  check(uint(d.low) && uint(d.high), 'unsigned handle required')
  return Object.freeze({ low: d.low, high: d.high })
}
function namespace(v: unknown): string {
  check(typeof v === 'string' && /^[a-f0-9]{32}$/.test(v) && !/^0+$/.test(v), 'nonzero modern world namespace required')
  return v
}
function rawId(v: unknown): string {
  check(typeof v === 'string' && /^[a-f0-9]{48}$/.test(v), 'exact original ObjectID bytes required')
  decodeOriginalObjectId(Buffer.from(v, 'hex'))
  return v
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object,
  arrayKind = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!,
  arrayLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!,
  arrayOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!,
  arrayBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function idBytes(input: unknown): Buffer {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      arrayKind.call(input) === 'Uint8Array' &&
      arrayLength.call(input) === 24,
    'exact ObjectID byte array required',
  )
  const buffer = arrayBuffer.call(input) as ArrayBuffer
  check(!types.isSharedArrayBuffer(buffer), 'shared ObjectID bytes are unsupported')
  return Buffer.from(Buffer.from(buffer, arrayOffset.call(input) as number, 24))
}
function savedReferenceBytes(input: unknown): Buffer {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      arrayKind.call(input) === 'Uint8Array' &&
      arrayLength.call(input) === 40,
    'exact saved reference bytes required',
  )
  const buffer = arrayBuffer.call(input) as ArrayBuffer
  check(!types.isSharedArrayBuffer(buffer), 'shared saved reference bytes are unsupported')
  return Buffer.from(Buffer.from(buffer, arrayOffset.call(input) as number, 40))
}
function cacheKey(raw: string): string {
  return cacheKeyFromBytes(Buffer.from(raw, 'hex'))
}
function cacheKeyFromBytes(bytes: Buffer): string {
  const tag = bytes.readInt16LE()
  return `${tag}:${tag === 1 ? bytes.subarray(8, 12).toString('hex') : tag === 2 || tag === 3 ? bytes.subarray(8).toString('hex') : ''}`
}
function modernId(
  world: string,
  row: Pick<AuthorityRuntimeReferenceRow, 'key' | 'originKind' | 'originKey' | 'incarnation'>,
): string {
  const bytes = Buffer.alloc(24),
    digest = createHash('sha256')
      .update(JSON.stringify([CODEC, world, row.key, row.originKind, row.originKey, row.incarnation]))
      .digest()
  bytes.writeInt16LE(2)
  digest.copy(bytes, 8, 0, 16)
  check(!bytes.subarray(8).every(value => value === 0), 'modern identity digest exhausted')
  return bytes.toString('hex')
}
export interface AuthorityRuntimeCurrentObjectState {
  readonly currentObjectId: string
  readonly currentIdOrigin: 'source' | typeof CODEC | 'position'
  readonly temporaryId: number | null
  /** This profile owns the current-ID getter's dirty byte only. */
  readonly modified: 0 | 1
}
export interface AuthorityRuntimeReferenceRow extends AuthorityRuntimeCurrentObjectState {
  readonly key: string
  readonly memberKey: string | null
  readonly originKind: string
  readonly originKey: string
  readonly sourceRowKey: string | null
  readonly mapId: string
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly active: boolean
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
  readonly rawObjectId: string
}
/** Collecting-draft Reference pool reservation. The opaque token grants no
 * live registry execution, Source admission or goal-slot authority. */
export interface AuthorityPendingProjectileReference {
  readonly profile: 'authority-pending-projectile-reference-v1'
  readonly version: 1
}
export interface AuthorityPendingBloodReference {
  readonly profile: 'authority-pending-blood-reference-v1'
  readonly version: 1
}
type PendingBirthKind = 'projectile' | 'blood'
type PendingBirthReference = AuthorityPendingProjectileReference | AuthorityPendingBloodReference
type PendingBirthAllocation =
  ReturnType<typeof readAuthorityPendingProjectileAllocation> | ReturnType<typeof readAuthorityPendingBloodAllocation>
interface PendingBirthReferenceRow {
  readonly kind: PendingBirthKind
  readonly owner: WeakRef<AuthorityProjectileBirths | AuthorityBloodBirths>
  readonly entity: WeakRef<Entity>
  readonly id: string
  readonly assertCurrent: () => void
  readonly row: AuthorityRuntimeReferenceRow
}
interface PendingBirthReferenceScope {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: WeakRef<ScriptEngine>
  readonly transactions: WeakRef<AuthorityItemTransactions>
  readonly before: State
  readonly pool: OriginalObjectPool
  readonly rows: Map<string, PendingBirthReferenceRow>
  nextIncarnation: number
  phase: 'collecting' | 'sealed' | 'applied' | 'published' | 'discarded'
  registration?: StagedEntityRegistration
}
/** Private modern persistence. Native pool mechanics are reused with an
 * explicit seed; neither namespace nor order attests original bootstrap. */
export interface AuthorityRuntimeReferenceSnapshot {
  readonly format: 'openarcanum-authority-runtime-references'
  readonly version: 2
  readonly profile: typeof PROFILE
  readonly codec: typeof CODEC
  readonly identity: string
  readonly namespace: string
  readonly nextIncarnation: number
  readonly pool: OriginalObjectPoolState
  readonly rows: readonly AuthorityRuntimeReferenceRow[]
  readonly cacheInsertions: readonly AuthorityRuntimeReferenceCacheInsertion[]
}
/** Explicit reconstruction journal, not inferred native bootstrap chronology.
 * source-commuted certifies the final distinct-key instance mapping only;
 * modern-initial/activation identify the existing modern allocation policy.
 * Table reconstruction preserves the first equivalent key's24 bytes. */
export interface AuthorityRuntimeReferenceCacheInsertion {
  readonly key: string
  readonly incarnation: number
  readonly rawObjectId: string
  readonly handle: OriginalObjectHandle
  readonly origin: 'modern-initial' | 'modern-activation' | 'current-id' | 'source-commuted' | 'positional-recovery'
}
export interface AuthorityRuntimeReferenceLookup {
  readonly handle: OriginalObjectHandle
  readonly key: string
  readonly executable: boolean
}
export interface AuthorityRuntimeReferenceExecution extends AuthorityRuntimeReferenceLookup {
  readonly entity: AuthorityEntity
  readonly incarnation: number
  readonly mapId: string
  readonly typeId: number
  readonly prototypeId: number
}
/** Opaque final-universe authority, not a serializable row or execution grant.
 * Only this registry's genuine prepared participant can mint it. */
export interface AuthorityRuntimeReferenceCandidate {
  readonly profile: 'prepared-reference-allocations-v1'
  readonly version: 1
}
export interface AuthorityRuntimeReferenceCandidateRow {
  readonly row: AuthorityRuntimeReferenceRow
  /** May be staged or inactive. Never dispatch through this value: its exact
   * phase, registration and activation are reviewed by the minted reader. */
  readonly actor: AuthorityEntity | null
}
export type AuthorityRuntimeReferenceCandidatePhase = 'before' | 'installed'
interface CandidateCapture {
  readonly owner: WeakRef<AuthorityRuntimeReferences>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  review(
    phase: AuthorityRuntimeReferenceCandidatePhase,
    materialize: boolean,
  ): readonly AuthorityRuntimeReferenceCandidateRow[]
  member(
    actor: AuthorityEntity,
    phase: AuthorityRuntimeReferenceCandidatePhase,
  ): AuthorityRuntimeReferenceCandidateRow | null
  selectedMember(
    actor: AuthorityEntity,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    registration?: StagedEntityRegistration,
  ): AuthorityRuntimeReferenceCandidateRow | null
  key(key: string, phase: AuthorityRuntimeReferenceCandidatePhase): AuthorityRuntimeReferenceCandidateRow | null
}
const allocationCandidates = new WeakMap<object, CandidateCapture>()
function candidateCapture(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): CandidateCapture {
  // WeakMap admission precedes every property read/callback on caller input.
  const special = value && typeof value === 'object' && joinedApply(joinedWeakHas, joinedAllocationKinds, [value])
  const binding =
    value && typeof value === 'object'
      ? special
        ? (joinedApply(joinedWeakGet, joinedAllocationCandidates, [value]) as CandidateCapture | undefined)
        : allocationCandidates.get(value)
      : undefined
  check(
    binding &&
      binding.owner.deref() === references &&
      binding.manager.deref() === manager &&
      binding.registry.deref() === registry,
    'unminted, foreign or expired allocation candidate',
  )
  return binding
}
export function readAuthorityRuntimeReferenceCandidate(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  phase: AuthorityRuntimeReferenceCandidatePhase = 'before',
): readonly AuthorityRuntimeReferenceCandidateRow[] {
  return candidateCapture(value, references, manager, registry).review(phase, true)
}
export function assertAuthorityRuntimeReferenceCandidate(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  phase: AuthorityRuntimeReferenceCandidatePhase = 'before',
): void {
  candidateCapture(value, references, manager, registry).review(phase, false)
}
/** Review one exact candidate allocation without rescanning the complete
 * universe. This does not certify population coverage; batch owners still
 * perform their full review once per phase before using an indexed roster. */
export function readAuthorityRuntimeReferenceCandidateMember(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  actor: AuthorityEntity,
  phase: AuthorityRuntimeReferenceCandidatePhase = 'before',
): AuthorityRuntimeReferenceCandidateRow | null {
  return candidateCapture(value, references, manager, registry).member(actor, phase)
}
/** Selected allocation facts only, never whole-registration or roster approval.
 * Full batch/commit readers remain mandatory before any derived state writes. */
export function readAuthorityRuntimeReferenceCandidateSelectedMember(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  actor: AuthorityEntity,
  phase: AuthorityRuntimeReferenceCandidatePhase = 'before',
  registration?: StagedEntityRegistration,
): AuthorityRuntimeReferenceCandidateRow | null {
  return candidateCapture(value, references, manager, registry).selectedMember(actor, phase, registration)
}
/** Indexed detached row lookup, including historical rows with no ECS actor.
 * As with the member reader, the batch owner reviews the full universe once
 * per phase. A matching key grants neither execution nor a live source item. */
export function readAuthorityRuntimeReferenceCandidateKey(
  value: AuthorityRuntimeReferenceCandidate,
  references: AuthorityRuntimeReferences,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  key: string,
  phase: AuthorityRuntimeReferenceCandidatePhase = 'before',
): AuthorityRuntimeReferenceCandidateRow | null {
  const binding = candidateCapture(value, references, manager, registry)
  return binding.key(text(key), phase)
}
export interface PreparedRuntimeReferences {
  readonly allocations: AuthorityRuntimeReferenceCandidate
  preflight(): void
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  /** Capture only after this exact candidate installs. Lazy current-ID/cache
   * writes belong to its reversible state, including completed prefixes of a
   * capture which throws. This grants no queue or handler execution. */
  capture(input: OriginalObjectHandle, previousSaved: Uint8Array): OriginalNotificationReference
  recapture(input: OriginalNotificationReference): OriginalNotificationReference
  /** Release candidate handles only; published state remains installed. */
  discard(): void
}
export interface AuthorityRuntimeCaptureRequest {
  readonly handle: OriginalObjectHandle
  readonly previousSaved: Uint8Array
}
/** References captured from a genuine live prefix. Its private state includes
 * lazy ObjectID/cache changes and must join the final universe transaction.
 * The detached reference values alone grant no allocation or execution. */
export interface AuthorityRuntimeCaptureBatch {
  readonly profile: 'prepared-reference-captures-v1'
  readonly references: readonly OriginalNotificationReference[]
}
/** A metadata-only native443EB0 commit. Allocation/activation, the live
 * Universe, pool and Source generation remain owned by their existing owners. */
declare const registrationNativeMapRequestBrand: unique symbol
/** One active Reference-owned native read. No receiver, key or approval is
 * carried by this token, and retained tokens expire before the call returns. */
export interface AuthorityRuntimeReferenceRegistrationNativeMapRequest {
  readonly [registrationNativeMapRequestBrand]: true
}
export type AuthorityRuntimeReferenceCaptureSupplierReview = <T>(
  body: () => T,
  request?: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
) => T
export interface AuthorityRuntimeReferenceRegistrationNativeMapInvocation {
  readonly kind:
    | 'map'
    | 'light-seed-population-run'
    | 'fixed-install-bindings-run'
    | 'fixed-installed-binding-run'
    | 'fixed-rollback-binding-run'
    | 'fixed-binding-run'
    | 'fixed-current-binding'
    | 'fixed-current-allocation'
    | 'fixed-selected-allocation'
    | 'fixed-current-revision'
    | 'fixed-universe-read'
  readonly owner: AuthorityRuntimeReferences
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly review: AuthorityRuntimeReferenceCaptureSupplierReview
  readonly preparing: boolean
  readonly prepared: PreparedRuntimeReferences | null
}
export interface PreparedRuntimeReferenceCaptures {
  preflightApply(review?: AuthorityRuntimeReferenceCaptureSupplierReview): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export type AuthorityRuntimeCaptureCommitPhase = 'before' | 'installed' | 'rollback-complete'
/** Only the joined universe owner has a terminal publication attestation. */
export type AuthorityRuntimeCapturedUniversePhase = AuthorityRuntimeCaptureCommitPhase | 'published'
const captureOnlyJoins = new WeakMap<object, { owner: WeakRef<AuthorityRuntimeReferences>; token: object }>()
const captureOwnDescriptor = Object.getOwnPropertyDescriptor,
  captureHasOwn = Object.hasOwn,
  captureFreeze = Object.freeze,
  captureIsProxy = types.isProxy,
  captureMapEach = Map.prototype.forEach,
  captureMapSet = Map.prototype.set,
  captureMapDelete = Map.prototype.delete,
  captureWeakSet = WeakMap.prototype.set,
  captureDefine = Object.defineProperty
/** Exact private join; deliberately performs no Source/provider callback. */
export function assertAuthorityRuntimeReferenceCapturesCommitJoined(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferenceCaptures,
  batch: AuthorityRuntimeCaptureBatch,
  phase: AuthorityRuntimeCaptureCommitPhase,
): void {
  const b =
    prepared && typeof prepared === 'object'
      ? (planningApply(planningWeakGet, captureOnlyJoins, [prepared]) as
          | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
          | undefined)
      : undefined
  check(b && planningApply(planningDeref, b.owner, []) === owner, 'foreign or unminted capture-only join')
  planningApply(captureOnlyAssert, owner, [b.token, batch, phase])
}
const preparedCaptureJoins = new WeakMap<object, (batch: AuthorityRuntimeCaptureBatch) => void>()
/** Authenticate this exact prepared participant's capture prefix, before or
 * after installation. The proof expires at publication/discard; revoking the
 * batch's unjoined read token does not undo an already prepared join. */
export function assertAuthorityRuntimeReferenceCapturesJoined(
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
): void {
  const review = prepared && typeof prepared === 'object' ? preparedCaptureJoins.get(prepared) : undefined
  check(review, 'unminted prepared capture join')
  review(batch)
}
/** Opaque expected roster only. Every assertion performs a new complete
 * population review; this token contains no cached validation or authority. */
export interface AuthorityRuntimeReferencePopulationReview {
  readonly profile: 'authority-runtime-reference-population-review-v1'
  readonly version: 1
}
interface PopulationExpected {
  readonly actor: WeakRef<Entity>
  readonly key: string
  readonly incarnation: number
  readonly low: number
  readonly high: number
  readonly handleKey: string
  readonly immutableRow?: AuthorityRuntimeReferenceRow
}
interface PopulationReview {
  readonly state: WeakRef<State>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly expected: readonly PopulationExpected[]
  roster?: RetainedPopulationRoster
}
type FixedPopulationChecks = WeakMap<AuthorityFixedAllocationStructure, () => boolean>
interface RetainedPopulationRoster {
  readonly members: readonly RetainedAuthorityReferenceMember[]
  readonly late: readonly RetainedPopulationCheck[]
  readonly fixedIds: number
}
interface RetainedPopulationCheck {
  readonly entity: WeakRef<Entity>
  readonly checkId: boolean
  readonly sourceRowKey: string | undefined
}

/** Callback-free complete roster image. Full lineage/cache/name reviews remain
 * mandatory outside this structural image; this token grants no execution. */
export interface AuthorityRuntimeReferencePlanningPopulation {
  readonly profile: 'authority-runtime-reference-planning-population-v1'
  readonly version: 1
}
export interface AuthorityRuntimeReferencePlanningRow {
  readonly row: AuthorityRuntimeReferenceRow
  readonly actorIndex: number | null
}
export interface AuthorityRuntimeReferencePlanningRows {
  readonly rows: readonly AuthorityRuntimeReferencePlanningRow[]
  readonly actors: readonly WeakRef<AuthorityEntity>[]
}

export interface AuthorityRuntimeReferencePlanningRewind {
  readonly profile: 'authority-runtime-reference-planning-rewind-v1'
  readonly version: 1
}
interface ReferencePlanningRewind {
  readonly old: AuthorityRuntimeReferencePlanningPopulation
  readonly before: WeakRef<State>
  readonly beforeEpoch: number
  readonly allocations: AuthorityRuntimeReferenceCandidate
  phase: 'prepared' | 'applied' | 'rolled-back' | 'discarded' | 'published' | 'rebased' | 'disposed'
  appliedEpoch: number
  rollbackEpoch: number
  next?: AuthorityRuntimeReferencePlanningPopulation
}
const planningPreparedReferences = new WeakMap<
  object,
  { readonly owner: WeakRef<AuthorityRuntimeReferences>; readonly token: object }
>()

/** Allocation-only immutable seed. Current-ID/cache projections deliberately do
 * not belong to this spatial snapshot and are never refreshed by these reads. */
export type AuthorityRuntimeReferenceSpatialRow = Omit<
  AuthorityRuntimeReferenceRow,
  keyof AuthorityRuntimeCurrentObjectState
>
export interface AuthorityRuntimeReferenceSpatialMember {
  readonly row: AuthorityRuntimeReferenceSpatialRow
  readonly actor: WeakRef<AuthorityEntity> | null
}
export interface AuthorityRuntimeReferenceSpatialSnapshot {
  readonly generation: number
  readonly allocationRevision: object
  readonly rows: readonly AuthorityRuntimeReferenceSpatialMember[]
}
/** Private snapshot lifetime only; no Source, projection or execution approval. */
export interface AuthorityRuntimeReferenceSpatialView {
  readonly profile: 'authority-runtime-reference-spatial-view-v1'
  readonly version: 1
}
interface SpatialView {
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly parent: AuthorityRuntimeReferencePlanningPopulation
  readonly parentRecord: PlanningPopulation
  readonly generation: number
  readonly value: AuthorityRuntimeReferenceSpatialSnapshot
  readonly byHandle: Map<string, number>
  readonly allocations: readonly (EntitySpatialAllocationStamp | null)[]
}
const spatialApply = Reflect.apply,
  spatialFreeze = Object.freeze,
  spatialCreate = Object.create,
  spatialDefine = Object.defineProperty,
  spatialDescriptor = Object.getOwnPropertyDescriptor,
  spatialKeys = Reflect.ownKeys,
  spatialPrototype = Object.getPrototypeOf,
  spatialObjectPrototype = Object.prototype,
  spatialHasOwn = Object.hasOwn,
  spatialInteger = Number.isInteger,
  spatialSafeInteger = Number.isSafeInteger,
  spatialIsProxy = types.isProxy,
  SpatialWeakRef = WeakRef,
  SpatialWeakMap = WeakMap,
  SpatialMap = Map,
  SpatialArray = Array,
  spatialDeref = WeakRef.prototype.deref,
  spatialWeakGet = WeakMap.prototype.get,
  spatialWeakSet = WeakMap.prototype.set,
  spatialWeakDelete = WeakMap.prototype.delete,
  spatialMapGet = Map.prototype.get,
  spatialMapSet = Map.prototype.set,
  spatialMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function spatialCell<T>(array: T[], index: number, value: T): void {
  const descriptor = spatialCreate(null) as PropertyDescriptor
  descriptor.value = value
  descriptor.writable = true
  descriptor.enumerable = true
  descriptor.configurable = true
  spatialDefine(array, `${index}`, descriptor)
}
function spatialHandleKey(value: unknown): string {
  check(value && typeof value === 'object' && !spatialIsProxy(value), 'spatial handle requires plain own data')
  const prototype = spatialPrototype(value),
    low = spatialDescriptor(value, 'low'),
    high = spatialDescriptor(value, 'high')
  check(
    (prototype === spatialObjectPrototype || prototype === null) &&
      spatialKeys(value).length === 2 &&
      low &&
      high &&
      spatialHasOwn(low, 'value') &&
      spatialHasOwn(high, 'value') &&
      typeof low.value === 'number' &&
      spatialInteger(low.value) &&
      low.value >= 0 &&
      low.value <= 0xffffffff &&
      typeof high.value === 'number' &&
      spatialInteger(high.value) &&
      high.value >= 0 &&
      high.value <= 0xffffffff,
    'spatial handle requires unsigned own DATA words',
  )
  return `${low.value}:${high.value}`
}

interface PlanningPopulation {
  spatialLive: boolean
  readonly spatialGeneration: number
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly epoch: number
  readonly history?: OriginalSourceHistoryPlanningLifetime
  readonly initialRows?: OriginalRuntimeInitialRowsPlanningLifetime
  readonly universe: AuthorityReferenceUniversePlanningStamp
  readonly raw: AuthorityRawPlanningData
  readonly rowRecipes: readonly AuthorityRawPlanningData[]
  readonly value: AuthorityRuntimeReferencePlanningRows
  readonly allocations: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningAllocationStamp }[]
  readonly documents: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningSourceDocumentStamp }[]
}
const PLANNING_ROWS_PER_RECIPE = 64
const planningApply = Reflect.apply
const planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete,
  planningDeref = WeakRef.prototype.deref,
  planningMapGet = Map.prototype.get,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!

interface Binding {
  readonly entity: Entity
  readonly member: AuthorityReferenceUniverseMember
  readonly base: Entity['base']
  readonly basePrototype: unknown
  readonly prototype: unknown
  readonly type: string
  readonly prototypeId: number
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly parts: readonly { readonly name: string; readonly value: unknown; readonly prototype: unknown }[]
  readonly id: string
  readonly sourcePath: string
  lease: EntityAllocationLease | null
  readonly structure: AuthorityFixedAllocationStructure | null
}
interface Entry {
  readonly row: AuthorityRuntimeReferenceRow
  readonly binding: Binding | null
  current: AuthorityRuntimeCurrentObjectState
}
interface CacheIdentity {
  readonly entry: Entry
  readonly raw: string
  readonly key: string | null
  readonly prototype: boolean
  exactCache?: OwnedRegistryGenerationToken
  exactHandle?: OriginalObjectHandle
}
interface CacheCoverageMemo {
  readonly rows: (CacheIdentity | undefined)[]
  busy: boolean
}
type AllocationRowReader = (handle: OriginalObjectHandle) => AuthorityRuntimeReferenceCandidateRow | null
interface GroundPopulationReview {
  readonly state: State
  readonly epoch: number
  readonly reviewed: Set<Entry>
}
interface CacheEntry {
  readonly rawObjectId: string
  readonly handle: OriginalObjectHandle
  readonly immutableHandleKey: string | undefined
}
interface State {
  readonly pool: OriginalObjectPool
  readonly entries: ReadonlyMap<string, Entry>
  readonly handles: ReadonlyMap<string, Entry>
  readonly actors: ReadonlyMap<Entity, Entry>
  readonly activeActorCount: number
  cache: OriginalPermanentIdCache
  cacheInsertions: readonly AuthorityRuntimeReferenceCacheInsertion[]
  cacheEntries: ReadonlyMap<string, CacheEntry>
  cacheOrdered: readonly CacheEntry[] | null
  readonly registry: ReadonlyMap<string, Entity>
  readonly universe: AuthorityReferenceUniverse
  readonly snapshot: Omit<AuthorityRuntimeReferenceSnapshot, 'rows' | 'cacheInsertions'>
}
interface Scope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly mapRows: readonly (readonly [string, AuthorityMap])[]
  readonly sourceRows?: OriginalRuntimeInitialRows
  readonly sourceHistory?: OriginalSourceHistory
  readonly sourceCache: ReadonlyMap<string, Readonly<{ mapId: string; rawObjectId: string }>>
  readonly currentMap?: () => { readonly mapId: string; readonly nativeMapId: number }
}
interface Candidate {
  planningRewinds?: Set<ReferencePlanningRewind>
  readonly before: State
  after: State
  readonly baselineEpoch: number
  readonly registration?: StagedEntityRegistration
  readonly universe: AuthorityReferenceUniverse
  readonly registry: ReadonlyMap<string, Entity>
  readonly strictMaps: boolean
  readonly allocations: AuthorityRuntimeReferenceCandidate
  applied: boolean
  appliedEpoch: number
  preflighted: boolean
  published: boolean
  readonly captures?: CaptureWork
  readonly captureBatch?: AuthorityRuntimeCaptureBatch
  readonly joinedToken?: object
  readonly registrationToken?: object
}
type CaptureField = 'destroyed' | 'dynamic' | 'location' | 'map'
interface CaptureFact {
  readonly handle: OriginalObjectHandle
  readonly field: CaptureField
  readonly value: string
}
interface CaptureWork {
  readonly before: State
  readonly after: State
  readonly baselineEpoch: number
  readonly facts: CaptureFact[]
  readonly references: readonly OriginalNotificationReference[]
  readonly beforeReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null
  report: Readonly<{ reason: string; key: string; rawObjectId: string }> | null | undefined
}
interface CaptureCommitImage {
  readonly currents: readonly Readonly<{ entry: Entry; current: AuthorityRuntimeCurrentObjectState }>[]
  readonly cache: State['cache']
  readonly cacheEntries: State['cacheEntries']
  readonly cacheOrdered: State['cacheOrdered']
  readonly cacheInsertions: State['cacheInsertions']
  readonly report: CaptureWork['beforeReport']
}
interface JoinedCaptureUniverseWork {
  readonly token: object
  readonly batch: AuthorityRuntimeCaptureBatch
  readonly scope: WeakRef<Scope>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly before: WeakRef<State>
  after: WeakRef<State>
  readonly beforeReport: CaptureWork['beforeReport']
  readonly afterReport: CaptureWork['beforeReport']
  phase: 'prepared' | 'applied' | 'rollback-complete' | 'published'
  epoch: number
  spatialGeneration: number
  operating: boolean
}
interface RegisteredUniverseWork {
  readonly token: object
  readonly registration: WeakRef<StagedEntityRegistration>
  readonly scope: WeakRef<Scope>
  readonly manager: WeakRef<Manager>
  readonly beforeRegistry: WeakRef<ReadonlyMap<string, Entity>>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly before: WeakRef<State>
  after: WeakRef<State>
  phase: 'prepared' | 'applied' | 'rollback-complete' | 'published'
  epoch: number
  spatialGeneration: number
  operating: boolean
}
interface JoinedCaptureSupplierFrame {
  readonly token: object
  readonly review: AuthorityRuntimeReferenceCaptureSupplierReview
  readonly reviewSuspended: (body: () => void) => void
  failed(): boolean
  fault(): unknown
  latch(error: unknown): void
  close(): void
}
// The internal reviewer contract supplies only (body, request), never a private
// Context receiver. Bound functions retain their own explicitly bound this.
type RegistrationNativeMapContext = {
  nativeMapProtocol: boolean
  readonly frame: JoinedCaptureSupplierFrame
  readonly review: AuthorityRuntimeReferenceCaptureSupplierReview
  readonly manager: Manager
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly beforeRegistry: ReadonlyMap<string, Entity>
} & (
  | {
      readonly kind: 'preparing'
      readonly nonce: object
      readonly before: State
      readonly epoch: number
      readonly spatialGeneration: number
    }
  | { readonly kind: 'prepared'; readonly prepared: PreparedRuntimeReferences; readonly work: RegisteredUniverseWork }
)
interface RegistrationNativeMapRead {
  readonly kind: 'map'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  map: ReadonlyMap<unknown, unknown> | null
  key: unknown
  executed: boolean
  duplicate: boolean
  value: unknown
}
const joinedGlobal = globalThis,
  joinedLexical = {
    Object,
    Reflect,
    Map,
    Set,
    WeakMap,
    WeakSet,
    WeakRef,
    Array,
    String,
    Number,
    JSON,
    Buffer,
    Symbol,
    Math,
    Promise,
    globalThis,
  },
  JoinedError = Error,
  joinedAssign = Object.assign,
  joinedSameValue = Object.is,
  joinedPromise = Promise,
  joinedPromiseProto = Promise.prototype,
  joinedPromiseThen = Promise.prototype.then,
  joinedSpecies = Symbol.species,
  joinedPromiseSpecies = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  joinedMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get
const joinedApply = Reflect.apply,
  joinedOwn = Object.getOwnPropertyDescriptor,
  joinedKeys = Reflect.ownKeys,
  joinedProto = Object.getPrototypeOf,
  joinedFreeze = Object.freeze,
  joinedDefine = Object.defineProperty,
  joinedIsProxy = types.isProxy,
  joinedIsAsync = types.isAsyncFunction,
  joinedIsPromise = types.isPromise,
  JoinedMap = Map,
  JoinedWeakRef = WeakRef,
  JoinedWeakMap = WeakMap,
  JoinedWeakSet = WeakSet,
  joinedMapGet = Map.prototype.get,
  joinedMapSet = Map.prototype.set,
  joinedMapDelete = Map.prototype.delete,
  joinedMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  joinedMapEach = Map.prototype.forEach,
  joinedWeakGet = WeakMap.prototype.get,
  joinedWeakSet = WeakMap.prototype.set,
  joinedWeakDelete = WeakMap.prototype.delete,
  joinedWeakAdd = WeakSet.prototype.add,
  joinedWeakHas = WeakSet.prototype.has,
  joinedSetEach = Set.prototype.forEach,
  joinedDeref = WeakRef.prototype.deref,
  joinedHasOwn = Object.hasOwn,
  joinedArray = Array.isArray,
  joinedIsMap = types.isMap,
  JoinedAggregate = AggregateError,
  joinedIterator = Symbol.iterator
export type AuthorityRuntimeReferenceBoundLightSeedOperation = AuthorityObjectLightSeedPopulationOperation
interface RegistrationLightSeedPopulationRead {
  readonly kind: 'light-seed-population-run'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: Extract<RegistrationNativeMapContext, { kind: 'prepared' }>
  operation: AuthorityObjectLightSeedPopulationOperation | null
  candidate: Candidate | null
  scope: Scope | null
  state: State | null
  readonly epoch: number
  readonly spatialGeneration: number
  readonly phase: 'before' | 'installed'
  row: AuthorityObjectLightSeedNativeRow | null
  rowEnabled: boolean
  revision: RegistrationFixedCurrentRevision | null
  tail: AuthorityObjectLightSeedFactsTail | null
  tailBodyExecuting: boolean
  ordinaryNonce: object | null
  ordinaryKind: 'row' | 'tail' | null
  ordinaryCalled: boolean
  native: boolean
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationInstallBindingsRun {
  readonly kind: 'fixed-install-bindings-run'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  candidate: Candidate | null
  scope: Scope | null
  state: State | null
  after: State | null
  registry: ReadonlyMap<string, Entity> | null
  universe: AuthorityReferenceUniverse | null
  entries: Map<string, Entry> | null
  readonly strictMaps: boolean
  iterator: Iterator<[string, Entry]> | null
  next: Function | null
  pair: [string, Entry] | null
  entry: Entry | null
  binding: Binding | null
  done: boolean
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationFixedInstalledBindingRun {
  readonly kind: 'fixed-installed-binding-run'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  candidate: Candidate | null
  scope: Scope | null
  state: State | null
  binding: Binding | null
  iterator: Iterator<Entry> | null
  next: Function | null
  entry: Entry | null
  done: boolean
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationFixedRollbackBindingRun {
  readonly kind: 'fixed-rollback-binding-run'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  candidate: Candidate | null
  scope: Scope | null
  iterator: Iterator<Entry> | null
  next: Function | null
  entry: Entry | null
  done: boolean
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationFixedBindingRun {
  readonly kind: 'fixed-binding-run'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  candidate: Candidate | null
  scope: Scope | null
  iterator: Iterator<Entry> | null
  next: Function | null
  entry: Entry | null
  done: boolean
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationFixedUniverseRead {
  readonly kind: 'fixed-universe-read'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  universe: AuthorityReferenceUniverse | null
  registry: ReadonlyMap<string, Entity> | null
  scope: Scope | null
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface RegistrationFixedCurrentBinding {
  readonly kind: 'fixed-current-binding'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  state: State | null
  binding: Binding | null
  scope: Scope | null
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface CurrentRevisionSelection {
  readonly state: State
  readonly scope: Scope
  readonly registry: ReadonlyMap<string, Entity>
  readonly tokens: WeakMap<State, object>
}
interface RegistrationFixedCurrentRevision {
  readonly kind: 'fixed-current-revision'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  state: State | null
  scope: Scope | null
  registry: ReadonlyMap<string, Entity> | null
  tokens: WeakMap<State, object> | null
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface CurrentAllocationSelection {
  readonly state: State
  readonly binding: Binding
  readonly entry: Entry
  readonly scope: Scope
  readonly pool: OriginalObjectPool
  readonly low: number
  readonly high: number
}
interface RegistrationFixedCurrentAllocation {
  readonly kind: 'fixed-current-allocation'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  state: State | null
  binding: Binding | null
  entry: Entry | null
  scope: Scope | null
  pool: OriginalObjectPool | null
  input: OriginalObjectHandle | null
  readonly low: number
  readonly high: number
  executed: boolean
  duplicate: boolean
  value: unknown
}
interface SelectedAllocationSelection {
  readonly candidate: Candidate
  readonly before: State
  readonly after: State
  readonly state: State
  readonly scope: Scope
  readonly entry: Entry
  readonly binding: Binding
  readonly registry: ReadonlyMap<string, Entity>
  readonly universe: AuthorityReferenceUniverse
  readonly actor: AuthorityEntity
  readonly registration: StagedEntityRegistration
  readonly lease: EntityAllocationLease
}
interface RegistrationFixedSelectedAllocation {
  readonly kind: 'fixed-selected-allocation'
  readonly request: AuthorityRuntimeReferenceRegistrationNativeMapRequest
  readonly nonce: object
  readonly context: RegistrationNativeMapContext
  token: object | null
  candidate: Candidate | null
  before: State | null
  after: State | null
  state: State | null
  scope: Scope | null
  entry: Entry | null
  binding: Binding | null
  registry: ReadonlyMap<string, Entity> | null
  universe: AuthorityReferenceUniverse | null
  actor: AuthorityEntity | null
  registration: StagedEntityRegistration | null
  lease: EntityAllocationLease | null
  readonly phase: AuthorityRuntimeReferenceCandidatePhase
  executed: boolean
  duplicate: boolean
  value: unknown
}
const joinedManagerProxyMatches = matchesManagerNativeRegistrationProxyCheck,
  joinedSelectedLeaseMetadata = isManagerEntityAllocationLeaseCallbackFree
const joinedCurrentUtil = require('node:util') as typeof import('node:util'),
  joinedCurrentTypes = types,
  joinedCurrentPoolValidity = isOriginalObjectPoolValidHandleCallbackFree,
  joinedCurrentCreate = Object.create,
  joinedCurrentObjectPrototype = Object.prototype
function joinedCurrentParserDispatch(): boolean {
  const exported = joinedOwn(joinedCurrentUtil, 'types'),
    classifier = joinedOwn(joinedCurrentTypes, 'isProxy')
  if (
    !exported ||
    !joinedHasOwn(exported, 'value') ||
    exported.value !== joinedCurrentTypes ||
    !classifier ||
    !joinedHasOwn(classifier, 'value') ||
    classifier.value !== joinedIsProxy
  )
    return false
  return types === joinedCurrentTypes
}
/** Fresh structural instructions for the exact object-spread projection.
 * This image is local to one admission; no world result survives the call. */
function joinedCurrentSpreadImage(row: unknown, current: unknown): object | null {
  const image = joinedCurrentCreate(null) as object,
    records = [row, current]
  for (let record = 0; record < records.length; record++) {
    const value = records[record]
    if (!value || typeof value !== 'object' || joinedIsProxy(value)) return null
    const keys = joinedKeys(value)
    if (keys.length > 64) return null
    for (let at = 0; at < keys.length; at++) {
      const key = keys[at]!,
        field = joinedOwn(value, key)
      if (!field || !joinedHasOwn(field, 'value')) return null
      if (field.enumerable)
        joinedDefine(image, key, {
          __proto__: null,
          value: field.value,
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
    }
  }
  return image
}
const joinedArrayPrototype = Array.prototype,
  joinedMapEntries = Map.prototype[Symbol.iterator],
  joinedMapValues = Map.prototype.values,
  joinedArrayValues = Array.prototype[Symbol.iterator],
  joinedArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  joinedMapIteratorPrototype = Object.getPrototypeOf(new Map().values()),
  joinedArrayIteratorNext = joinedArrayIteratorPrototype.next,
  joinedMapIteratorNext = joinedMapIteratorPrototype.next,
  joinedIteratorIdentity = Object.getPrototypeOf(joinedArrayIteratorPrototype)[Symbol.iterator]
const joinedCaptureBaseFlagNames = joinedFreeze(projectOriginalFlags('FLAGS', 0x7fffffff))
const joinedAllocationCandidates = new JoinedWeakMap<object, CandidateCapture>(),
  joinedAllocationKinds = new JoinedWeakSet<object>(),
  joinedPreparedReferences = new JoinedWeakMap<
    object,
    { readonly owner: WeakRef<AuthorityRuntimeReferences>; readonly token: object }
  >()
const registrationNativeMapRequests = new JoinedWeakMap<
  object,
  { readonly owner: WeakRef<AuthorityRuntimeReferences>; readonly nonce: object }
>()
function joinedCheck(value: unknown, detail: string): asserts value {
  if (!value) {
    const error = new JoinedError('Authority runtime references: ' + detail)
    joinedDefine(error, 'code', {
      __proto__: null,
      value: 'UNSUPPORTED_RUNTIME_REFERENCE',
      enumerable: true,
      configurable: true,
    } as PropertyDescriptor)
    throw error
  }
}
function discardJoinedPromise(value: object): void {
  if (!joinedIsPromise(value) || joinedProto(value) !== joinedPromiseProto) return
  const own = joinedOwn(value, 'constructor'),
    base = joinedOwn(joinedPromiseProto, 'constructor'),
    species = joinedOwn(joinedPromise, joinedSpecies)
  if (
    (!own || (joinedHasOwn(own, 'value') && own.value === joinedPromise)) &&
    base &&
    joinedHasOwn(base, 'value') &&
    base.value === joinedPromise &&
    species &&
    joinedHasOwn(species, 'get') &&
    species.get === joinedPromiseSpecies
  )
    joinedApply(joinedPromiseThen, value, [undefined, () => {}])
}
function joinedFaults(first: unknown, second: unknown): AggregateError {
  const values = [first, second]
  joinedDefine(values, joinedIterator, {
    __proto__: null,
    value: () => {
      let index = 0
      return { next: () => (index < 2 ? { value: values[index++], done: false } : { value: undefined, done: true }) }
    },
    configurable: false,
  } as PropertyDescriptor)
  return new JoinedAggregate(values, 'Joined capture supplier and native dispatch close failed')
}
function joinedValue(object: unknown, key: PropertyKey): unknown {
  joinedCheck(
    object && (typeof object === 'object' || typeof object === 'function') && !joinedIsProxy(object),
    'joined native DATA object required',
  )
  const d = joinedOwn(object, key)
  if (d && joinedHasOwn(d, 'value')) return d.value
  const owned = readOwnedRegistryProperty(object, key)
  joinedCheck(owned, 'joined native own DATA field required')
  return owned
}
function joinedRegistryBrand(map: unknown): boolean {
  return readOwnedRegistryGenerationMetadata(map) !== null || joinedIsMap(map)
}
function joinedRegistryDispatch(map: ReadonlyMap<unknown, unknown>): boolean {
  return (
    readOwnedRegistryGenerationMetadata(map) !== null ||
    (!joinedIsProxy(map) && joinedIsMap(map) && joinedDataLookup(map, 'get') === joinedMapGet)
  )
}
function joinedManagerRegistryIs(manager: object, registry: ReadonlyMap<string, Entity>): boolean {
  if (joinedIsProxy(manager)) return false
  const owned = readOwnedRegistryProperty(manager, 'entities')
  if (owned) return owned === registry
  const descriptor = joinedOwn(manager, 'entities')
  return !!descriptor && joinedHasOwn(descriptor, 'value') && descriptor.value === registry
}
function joinedSameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  const data = joinedHasOwn(a, 'value')
  return (
    data === joinedHasOwn(b, 'value') &&
    a.enumerable === b.enumerable &&
    a.configurable === b.configurable &&
    (data ? a.value === b.value && a.writable === b.writable : a.get === b.get && a.set === b.set)
  )
}
// This new owner preserves the existing build/provider sequence. Refuse an
// ambient method replacement before it can observe a private construction
// receiver, then recheck after each actual supplier. No semantic verdict is
// retained and legacy no-scope callers keep their existing behavior.
const joinedEnvironment: readonly Readonly<{
  object: object
  key: PropertyKey
  descriptor: PropertyDescriptor | undefined
}>[] = (() => {
  const rows: Readonly<{ object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }>[] = []
  const add = (object: object, key: PropertyKey) =>
    joinedDefine(rows, rows.length, {
      __proto__: null,
      value: joinedFreeze({ object, key, descriptor: joinedOwn(object, key) }),
      enumerable: true,
    } as PropertyDescriptor)
  for (const key of [
    'Object',
    'Reflect',
    'Map',
    'Set',
    'WeakMap',
    'WeakSet',
    'WeakRef',
    'Array',
    'String',
    'Number',
    'JSON',
    'Buffer',
    'Symbol',
    'Math',
    'Promise',
    'globalThis',
    'Error',
    'AggregateError',
  ])
    add(joinedGlobal, key)
  for (const [object, names] of [
    [
      Object,
      [
        'freeze',
        'keys',
        'getOwnPropertyDescriptor',
        'getPrototypeOf',
        'hasOwn',
        'is',
        'assign',
        'create',
        'defineProperty',
      ],
    ],
    [Reflect, ['get', 'ownKeys', 'apply']],
    [Array, ['isArray', 'from']],
    [Number, ['isInteger', 'isSafeInteger']],
    [JSON, ['stringify']],
    [Math, ['floor', 'min', 'max', 'abs']],
    [Buffer, ['from', 'alloc']],
    [Entity, ['componentToName']],
    [Utils, ['camelCase']],
  ] as const)
    for (const key of names) add(object, key)
  for (const object of [
    Map.prototype,
    Set.prototype,
    WeakMap.prototype,
    WeakSet.prototype,
    WeakRef.prototype,
    Array.prototype,
    String.prototype,
    OriginalObjectPool,
    OriginalObjectPool.prototype,
    OriginalPermanentIdCache.prototype,
  ])
    for (const key of joinedKeys(object)) add(object, key)
  add(Object.prototype, 'toJSON')
  add(Array.prototype, 'toJSON')
  add(Entity, Symbol.hasInstance)
  add(Function.prototype, Symbol.hasInstance)
  add(Array, Symbol.species)
  add(Promise, Symbol.species)
  for (const key of joinedKeys(Error.prototype)) add(Error.prototype, key)
  add(Error.prototype, 'code')
  return joinedFreeze(rows)
})()
function assertJoinedEnvironment(): void {
  for (let index = 0; index < joinedEnvironment.length; index++) {
    const row = joinedEnvironment[index]!
    joinedCheck(
      joinedSameDescriptor(joinedOwn(row.object, row.key), row.descriptor),
      'joined native construction dispatch changed',
    )
  }
  // Descriptor-first checks above make global property resolution callback-free;
  // the actual identifiers still need strict identity because a lexical global
  // can shadow an unchanged global object property. These reads invoke no coercion.
  joinedCheck(
    Object === joinedLexical.Object &&
      Reflect === joinedLexical.Reflect &&
      Map === joinedLexical.Map &&
      Set === joinedLexical.Set &&
      WeakMap === joinedLexical.WeakMap &&
      WeakSet === joinedLexical.WeakSet &&
      WeakRef === joinedLexical.WeakRef &&
      Array === joinedLexical.Array &&
      String === joinedLexical.String &&
      Number === joinedLexical.Number &&
      JSON === joinedLexical.JSON &&
      Buffer === joinedLexical.Buffer &&
      Symbol === joinedLexical.Symbol &&
      Math === joinedLexical.Math &&
      Promise === joinedLexical.Promise &&
      globalThis === joinedGlobal &&
      Error === JoinedError &&
      AggregateError === JoinedAggregate,
    'joined lexical construction dispatch changed',
  )
}
// Topology inspection only. A missing/unknown DATA member returns false;
// no inspected getter, iterator or method executes during admission.
function revisionMethodIs(input: unknown, key: PropertyKey, expected: unknown): boolean {
  for (let depth = 0; depth < 32; depth++) {
    if (!input || (typeof input !== 'object' && typeof input !== 'function') || joinedIsProxy(input)) return false
    const d = joinedOwn(input, key)
    if (d) return joinedHasOwn(d, 'value') && d.value === expected
    input = joinedProto(input)
    if (input === null) return expected === undefined
  }
  return false
}
function joinedDataLookup(object: object, key: PropertyKey): unknown {
  let value: object | null = object
  for (let depth = 0; value; depth++) {
    joinedCheck(depth < 16 && !joinedIsProxy(value), 'bounded joined DATA dispatch required')
    const d = joinedOwn(value, key)
    if (d) {
      joinedCheck(joinedHasOwn(d, 'value'), 'joined dispatch accessor is unsupported')
      return d.value
    }
    value = joinedProto(value)
  }
  return undefined
}
// No inspected iterator/accessor is invoked. The original loop keeps its one
// native iterator record; return lookup remains live for abrupt completion.
function joinedFixedIteratorDispatch(iterator?: object, next?: Function): boolean {
  try {
    if (
      joinedDataLookup(joinedArrayPrototype, joinedIterator) !== joinedArrayValues ||
      joinedDataLookup(joinedArrayIteratorPrototype, 'next') !== joinedArrayIteratorNext ||
      joinedDataLookup(joinedMapIteratorPrototype, 'next') !== joinedMapIteratorNext ||
      joinedDataLookup(joinedArrayIteratorPrototype, joinedIterator) !== joinedIteratorIdentity ||
      joinedDataLookup(joinedMapIteratorPrototype, joinedIterator) !== joinedIteratorIdentity ||
      joinedDataLookup(joinedArrayIteratorPrototype, 'return') !== undefined ||
      joinedDataLookup(joinedMapIteratorPrototype, 'return') !== undefined
    )
      return false
    return (
      !iterator ||
      (!joinedIsProxy(iterator) &&
        joinedProto(iterator) === joinedMapIteratorPrototype &&
        next === joinedMapIteratorNext &&
        joinedDataLookup(iterator, 'next') === joinedMapIteratorNext &&
        joinedDataLookup(iterator, joinedIterator) === joinedIteratorIdentity &&
        joinedDataLookup(iterator, 'return') === undefined)
    )
  } catch {
    return false
  }
}
function sameJoinedSnapshot(a: State['snapshot'], b: State['snapshot']): boolean {
  for (const key of ['format', 'version', 'profile', 'codec', 'identity', 'namespace', 'nextIncarnation'] as const)
    if (joinedValue(a, key) !== joinedValue(b, key)) return false
  const p = joinedValue(a, 'pool'),
    q = joinedValue(b, 'pool')
  for (const key of ['version', 'nextGeneration', 'capacity', 'freeCapacity', 'liveCount'] as const)
    if (joinedValue(p, key) !== joinedValue(q, key)) return false
  for (const key of ['headers', 'freeIndices'] as const) {
    const x = joinedValue(p, key),
      y = joinedValue(q, key)
    joinedCheck(
      joinedArray(x) && joinedArray(y) && !joinedIsProxy(x) && !joinedIsProxy(y),
      'private joined pool arrays required',
    )
    const n = joinedValue(x, 'length')
    if (n !== joinedValue(y, 'length') || typeof n !== 'number' || n > LIMIT) return false
    for (let i = 0; i < n; i++) if (joinedValue(x, '' + i) !== joinedValue(y, '' + i)) return false
  }
  const x = joinedValue(p, 'requestedHandle'),
    y = joinedValue(q, 'requestedHandle')
  return joinedValue(x, 'low') === joinedValue(y, 'low') && joinedValue(x, 'high') === joinedValue(y, 'high')
}

const routePrefixMetadata = readAuthoritySourceGroundRoutePrefixMetadata,
  routePrefixPerform = performAuthoritySourceGroundRoutePrefix,
  routePrefixMember = isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree,
  routePrefixHistory = isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  routePrefixOwnedRegistry = readOwnedRegistryProperty
interface RouteNativePrefixSelection {
  readonly operation: AuthoritySourceGroundRoutePrefixOperation
  readonly metadata: AuthoritySourceGroundRoutePrefixMetadata
  readonly scope: Scope
  readonly state: State
  readonly entry: Entry
  readonly binding: Binding
  readonly registry: ReadonlyMap<string, Entity>
  readonly row: unknown
  readonly current: unknown
  readonly member: AuthorityReferenceUniverseMember
  readonly pool: OriginalObjectPool
  readonly low: number
  readonly high: number
  readonly manager: Manager
  readonly maps: unknown
  readonly mapRows: unknown
  readonly sourceRows: unknown
  readonly history: unknown
  readonly sourceCache: unknown
  readonly currentMap: unknown
  readonly handles: unknown
  readonly actors: unknown
  readonly rowHandle: unknown
  readonly epoch: number
  readonly spatialGeneration: number
}
function routePrefixSameOwn(input: unknown, key: PropertyKey, expected: unknown): boolean {
  if (!input || typeof input !== 'object' || joinedIsProxy(input)) return false
  const field = joinedOwn(input, key)
  return !!field && joinedHasOwn(field, 'value') && field.value === expected
}
/** Same fresh environment checks as the joined builder, with no throwing
 * semantic validator during admission and no cached successful verdict. */
function routePrefixEnvironmentCurrent(): boolean {
  for (let index = 0; index < joinedEnvironment.length; index++) {
    const row = joinedEnvironment[index]!
    if (!joinedSameDescriptor(joinedOwn(row.object, row.key), row.descriptor)) return false
  }
  return (
    Object === joinedLexical.Object &&
    Reflect === joinedLexical.Reflect &&
    Map === joinedLexical.Map &&
    Set === joinedLexical.Set &&
    WeakMap === joinedLexical.WeakMap &&
    WeakSet === joinedLexical.WeakSet &&
    WeakRef === joinedLexical.WeakRef &&
    Array === joinedLexical.Array &&
    String === joinedLexical.String &&
    Number === joinedLexical.Number &&
    JSON === joinedLexical.JSON &&
    Buffer === joinedLexical.Buffer &&
    Symbol === joinedLexical.Symbol &&
    Math === joinedLexical.Math &&
    Promise === joinedLexical.Promise &&
    globalThis === joinedGlobal &&
    Error === JoinedError &&
    AggregateError === JoinedAggregate
  )
}

interface CaptureCommitWork {
  readonly token: object
  readonly batch: AuthorityRuntimeCaptureBatch
  readonly captures: CaptureWork
  readonly state: State
  readonly scope: Scope
  readonly manager: Manager
  readonly baselineEpoch: number
  readonly spatialGeneration: number
  readonly before: CaptureCommitImage
  readonly after: CaptureCommitImage
  readonly changed: boolean
  phase: 'prepared' | 'applied' | 'rollback-complete'
  preflighted: boolean
  reviewing: boolean
  epoch: number
}
/** Mutable execution registry. Source metadata never becomes an Entity grant.
 * The roster owns lineage/activation truth; Manager leases own allocations.
 * Prepared callbacks retain only a weak service pointer plus scalar token. */
export default class AuthorityRuntimeReferences {
  readonly identity: string
  #scope: Scope | null
  // Immutable source-only SEC counters. No native cache/Find history follows
  // from this narrower certificate; current IDs remain lazily initialized.
  readonly #staticTemporaryIds = new Map<string, number>()
  #state: State | null = null
  #epoch = 0
  #spatialGeneration = 0
  #spatialViews = new SpatialWeakMap<object, SpatialView>()
  #pending = new Map<object, Candidate>()
  #birthScopes = new WeakMap<ScriptTransactionDraft, PendingBirthReferenceScope>()
  #birthPending = new Set<PendingBirthReferenceScope>()
  #birthTokens = new WeakMap<
    PendingBirthReference,
    { scope: WeakRef<PendingBirthReferenceScope>; row: WeakRef<PendingBirthReferenceRow> }
  >()
  // Issued provisional identities never alias after cancellation/retry. These
  // are private lifetime serials, not gameplay RNG or a committed pool write.
  #birthGenerationFloor = 1
  #birthIncarnationFloor = 1
  #retired = new WeakSet<object>()
  #poolNext = new WeakMap<OriginalObjectPool, number>()
  #allocationTokens = new WeakMap<State, object>()
  readonly #installedHandleKeys = new WeakMap<OriginalObjectHandle, string>()
  readonly #cacheCoverageMemos = new JoinedWeakMap<State, CacheCoverageMemo>()
  #routeNativePrefix: RouteNativePrefixSelection | null = null
  #allocationRowProjections = new WeakMap<
    Entry,
    {
      readonly row: AuthorityRuntimeReferenceRow
      readonly current: AuthorityRuntimeCurrentObjectState
      readonly value: AuthorityRuntimeReferenceCandidateRow
    }
  >()
  #populationReviews = new WeakMap<AuthorityRuntimeReferencePopulationReview, PopulationReview>()
  readonly #populationFixedChecks = new JoinedWeakMap<State, FixedPopulationChecks>()
  #planningRewinds = new WeakMap<object, ReferencePlanningRewind>()
  #planningPopulations = new WeakMap<object, PlanningPopulation>()
  #planningOpen = new Set<AuthorityRuntimeReferencePlanningPopulation>()
  #populationBusy = false
  #objectIdBusy = false
  #nativeLookupBusy = false
  #lastObjectIdReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null = null
  #lastLookupReport: Readonly<{ reason: OriginalPermanentIdLookupReport; rawObjectId: string }> | null = null
  #captureBatches = new WeakMap<object, CaptureWork>()
  #captureCommit: CaptureCommitWork | null = null
  #captureScopeManager: Manager | null = null
  #captureCommitPreparing = false
  #captureCommits = new Map<object, CaptureCommitWork>()
  #joinedUniverses = new JoinedMap<object, JoinedCaptureUniverseWork>()
  // Allocating registration is a distinct role. It never carries a CAP batch
  // and cannot grant the unchanged-allocation Route/Ground exemptions.
  #registrationUniverses = new JoinedMap<object, RegisteredUniverseWork>()
  #registrationPreparing = false
  #joinedPreparing = false
  #joinedFrame: JoinedCaptureSupplierFrame | null = null
  #joinedSupplierDepth = 0
  #registrationNativeMapContext: RegistrationNativeMapContext | null = null
  #registrationNativeMapRead: RegistrationNativeMapRead | null = null
  #registrationInstallBindingsRun: RegistrationInstallBindingsRun | null = null
  #registrationInstallBindingsExecuting: RegistrationInstallBindingsRun | null = null
  #registrationFixedInstalledBindingRun: RegistrationFixedInstalledBindingRun | null = null
  #registrationFixedInstalledBindingExecuting: RegistrationFixedInstalledBindingRun | null = null
  #registrationFixedRollbackBindingRun: RegistrationFixedRollbackBindingRun | null = null
  #registrationFixedRollbackBindingExecuting: RegistrationFixedRollbackBindingRun | null = null
  #registrationFixedBindingRun: RegistrationFixedBindingRun | null = null
  #registrationFixedBindingExecuting: RegistrationFixedBindingRun | null = null
  #registrationFixedUniverseRead: RegistrationFixedUniverseRead | null = null
  #registrationFixedCurrentBinding: RegistrationFixedCurrentBinding | null = null
  #registrationFixedCurrentBindingExecuting: RegistrationFixedCurrentBinding | null = null
  #registrationFixedCurrentAllocation: RegistrationFixedCurrentAllocation | null = null
  #registrationFixedCurrentAllocationExecuting: RegistrationFixedCurrentAllocation | null = null
  #registrationFixedSelectedAllocation: RegistrationFixedSelectedAllocation | null = null
  #registrationFixedSelectedAllocationExecuting: RegistrationFixedSelectedAllocation | null = null
  #registrationFixedCurrentRevision: RegistrationFixedCurrentRevision | null = null
  #registrationFixedCurrentRevisionExecuting: RegistrationFixedCurrentRevision | null = null
  #joinedScopeRaw: AuthorityRawPlanningData | null = null
  #joinedBindingRaw: AuthorityRawPlanningData | null = null
  constructor(options: {
    manager: Manager
    maps: ReadonlyMap<string, AuthorityMap>
    universe: AuthorityReferenceUniverse
    initialRows?: OriginalRuntimeInitialRows
    sourceHistory?: OriginalSourceHistory
    staticTemporaryIds?: OriginalStaticTemporaryIds
    contentIdentity?: string
    namespace?: string
    currentMap?: () => { readonly mapId: string; readonly nativeMapId: number }
  }) {
    check(
      options.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'real headless Manager required',
    )
    const mapRows = [...options.maps]
    check(
      mapRows.length > 0 &&
        mapRows.length <= 64 &&
        new Set(mapRows.map(row => row[1])).size === mapRows.length &&
        mapRows.every(
          ([id, map]) =>
            id === map.id &&
            map.entityManager === (options.manager as unknown) &&
            sameAuthorityWorld(mapRows[0]![1], map),
        ),
      'canonical world maps required',
    )
    check(
      options.currentMap === undefined ||
        (typeof options.currentMap === 'function' &&
          !types.isProxy(options.currentMap) &&
          !types.isAsyncFunction(options.currentMap)),
      'synchronous current-map capability required',
    )
    const sourceCache = new Map<string, Readonly<{ mapId: string; rawObjectId: string }>>()
    if (options.staticTemporaryIds) {
      check(
        options.initialRows && !options.sourceHistory,
        'static TEMP_ID certificate requires exact initial rows and a single history policy',
      )
      for (const row of readOriginalStaticTemporaryIds(
        options.staticTemporaryIds,
        options.initialRows,
        options.manager,
      ))
        this.#staticTemporaryIds.set(row.key, row.temporaryId)
    }
    this.#scope = {
      manager: options.manager,
      maps: options.maps,
      mapRows,
      sourceRows: options.initialRows,
      sourceHistory: options.sourceHistory,
      sourceCache,
      currentMap: options.currentMap,
    }
    // Retain the genuine initial identity before currentMap can observe its
    // method receiver. The escaped Scope is never its own authority for this.
    this.#captureScopeManager = this.#scope.manager
    const joinedScopeRaw = createAuthorityRawPlanningData()
    try {
      for (const key of ['manager', 'maps', 'mapRows', 'sourceRows', 'sourceHistory', 'sourceCache', 'currentMap'])
        readAuthorityRawPlanningOwn(joinedScopeRaw, this.#scope, key)
      const joinedRows = readAuthorityRawPlanningArray(joinedScopeRaw, this.#scope.mapRows)
      check(joinedRows.length <= 64, 'bounded joined map topology required')
      for (let i = 0; i < joinedRows.length; i++) readAuthorityRawPlanningArray(joinedScopeRaw, joinedRows[i])
      this.#joinedScopeRaw = joinedScopeRaw
    } catch {
      disposeAuthorityRawPlanningData(joinedScopeRaw)
    } // legacy admission is unchanged; the new joined mode remains unavailable
    if (options.sourceHistory) {
      check(options.initialRows, 'source history requires admitted initial rows')
      const certificate = readOriginalSourceHistoryCache(options.sourceHistory, options.initialRows, options.manager)
      for (const map of certificate.maps)
        for (const operation of [...map.mobile, ...map.sectors.flatMap(sector => sector.insertions)]) {
          if (operation.operation !== 'insert' || operation.rowKey === null) continue
          const row = reviewOriginalRuntimeInitialRow(options.initialRows, operation.rowKey)
          check(
            row.mapId === map.mapId &&
              row.kind !== 'prototype' &&
              row.rawObjectId === operation.rawObjectId &&
              decodeOriginalObjectId(Buffer.from(operation.rawObjectId, 'hex')).kind === 'guid',
            'source cache certificate differs from exact initial row',
          )
          const previous = sourceCache.get(row.key)
          check(
            !previous || (previous.mapId === map.mapId && previous.rawObjectId === operation.rawObjectId),
            'conflicting source cache certificate',
          )
          sourceCache.set(row.key, Object.freeze({ mapId: map.mapId, rawObjectId: operation.rawObjectId }))
        }
    }
    const rows = this.#members(options.universe, options.manager.entities),
      world = namespace(options.namespace ?? randomBytes(16).toString('hex'))
    const identityParts: unknown[] = [
      PROFILE,
      CODEC,
      text(options.contentIdentity ?? options.universe.identity),
      options.initialRows?.identity ?? null,
      options.sourceHistory?.identity ?? null,
      mapRows.map(row => row[0]),
    ]
    if (options.staticTemporaryIds) identityParts.push(options.staticTemporaryIds.identity)
    this.identity = createHash('sha256').update(JSON.stringify(identityParts)).digest('hex')
    const built = this.#build(null, options.manager.entities, options.universe, rows, world)
    this.#state = this.#installBindings(built)
  }
  #assertBirthScope(work: PendingBirthReferenceScope): void {
    const scope = this.#scope
    check(
      scope && this.#birthPending.has(work) && work.phase !== 'discarded' && work.phase !== 'published',
      'expired pending birth Reference scope',
    )
    const registration = work.registration,
      current = this.#state
    check(
      current &&
        (current === work.before ||
          (work.phase === 'applied' && registration && current.registry === registration.entityRegistry)),
      'pending birth allocation table changed',
    )
    if (registration) {
      const transactions = work.transactions.deref(),
        draft = work.draft.deref(),
        read = () => {
          const token = transactions && draft ? readAuthorityAllocationFinalCandidate(transactions, draft) : null
          return token && transactions ? readAuthorityItemFinalCandidate(token, transactions) : null
        },
        view = this.#joinedFrame ? reviewAuthorityReferenceSupplier(this.#joinedFrame.review, read) : read()
      check(
        view && view.registration === registration && view.draft === draft,
        'pending birth lost its actual final coordinator candidate',
      )
    } else
      check(
        work.phase === 'collecting' && scope.manager.entities === work.before.registry,
        'collecting birth registry changed',
      )
    for (const r of work.rows.values()) {
      const entity = r.entity.deref()
      check(entity && r.owner.deref(), 'pending birth allocation expired')
      if (this.#joinedFrame) reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () => r.assertCurrent())
      else r.assertCurrent()
      check(work.pool.isValidHandle(r.row.handle), 'pending birth pool slot expired')
      if (current !== work.before) {
        const live = current.entries.get(r.row.key)
        check(
          live?.binding?.entity === entity &&
            live.row.rawObjectId === r.row.rawObjectId &&
            live.row.handle.low === r.row.handle.low &&
            live.row.handle.high === r.row.handle.high,
          'installed birth Reference differs from its reservation',
        )
      }
    }
  }
  #discardBirthScope(work: PendingBirthReferenceScope): void {
    if (work.phase === 'discarded' || work.phase === 'published') return
    check(work.phase !== 'applied', 'undo birth Reference metadata before discard')
    work.phase = 'discarded'
    this.#birthPending.delete(work)
    const draft = work.draft.deref()
    if (draft) this.#birthScopes.delete(draft)
    work.rows.clear()
  }
  reserveProjectileReference(
    owner: AuthorityProjectileBirths,
    id: string,
    draft: ScriptTransactionDraft,
  ): AuthorityPendingProjectileReference {
    const scope = this.#scope
    check(scope, 'disposed Reference owner')
    const proof = readAuthorityPendingProjectileAllocation(owner, id, draft, scope.manager, scope.maps)
    return draft.guard(() => {
      const { work, row } = this.#reserveBirthReference('projectile', owner, id, draft, proof)
      const token = Object.freeze({
        profile: 'authority-pending-projectile-reference-v1' as const,
        version: 1 as const,
      })
      this.#birthTokens.set(token, { scope: new WeakRef(work), row: new WeakRef(row) })
      return token
    })
  }
  reserveBloodReference(
    owner: AuthorityBloodBirths,
    id: string,
    draft: ScriptTransactionDraft,
  ): AuthorityPendingBloodReference {
    const scope = this.#scope
    check(scope, 'disposed Reference owner')
    const proof = readAuthorityPendingBloodAllocation(owner, id, draft, scope.manager, scope.maps)
    return draft.guard(() => {
      const { work, row } = this.#reserveBirthReference('blood', owner, id, draft, proof)
      const token = Object.freeze({ profile: 'authority-pending-blood-reference-v1' as const, version: 1 as const })
      this.#birthTokens.set(token, { scope: new WeakRef(work), row: new WeakRef(row) })
      return token
    })
  }
  /** One actual pool fork and monotonic reservation domain for every birth
   * kind in this draft. The two defining owner routes above stay separate. */
  #reserveBirthReference(
    kind: PendingBirthKind,
    owner: AuthorityProjectileBirths | AuthorityBloodBirths,
    id: string,
    draft: ScriptTransactionDraft,
    proof: PendingBirthAllocation,
  ) {
    const scope = this.#scope
    check(scope, 'disposed Reference owner')
    const before = this.#current()
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        !this.#registrationPreparing &&
        !this.#joinedFrame &&
        this.#pending.size === 0,
      'pending birth requires the actual collecting Reference prefix',
    )
    let work = this.#birthScopes.get(draft)
    if (!work) {
      check(this.#birthPending.size === 0, 'another birth Reference draft is pending')
      const pool = OriginalObjectPool.fromSnapshot(
        {
          ...before.snapshot.pool,
          nextGeneration: Math.max(before.snapshot.pool.nextGeneration, this.#birthGenerationFloor),
        },
        { maxSlots: LIMIT },
      )
      work = {
        draft: new WeakRef(draft),
        engine: new WeakRef(proof.engine),
        transactions: new WeakRef(proof.transactions),
        before,
        pool,
        rows: new Map(),
        nextIncarnation: Math.max(before.snapshot.nextIncarnation, this.#birthIncarnationFloor),
        phase: 'collecting',
      }
      this.#birthScopes.set(draft, work)
      this.#birthPending.add(work)
      const weakOwner = new WeakRef(this),
        weakWork = new WeakRef(work),
        actual = () => {
          const s = weakOwner.deref(),
            w = weakWork.deref()
          check(s && w, 'expired birth Reference contributor')
          return { s, w }
        }
      try {
        contributeAuthorityAllocationDraft(proof.transactions, proof.engine, scope.manager, draft, {
          allocations: () => {
            const { s, w } = actual()
            s.#assertBirthScope(w)
            return []
          },
          preflight: () => {
            const { s, w } = actual()
            s.#assertBirthScope(w)
          },
          seal: registration => {
            const { s, w } = actual()
            check(w.phase === 'collecting', 'pending birth Reference already sealed')
            s.#assertBirthScope(w)
            w.registration = registration
            w.phase = 'sealed'
            return {
              preflight() {
                const { s, w } = actual()
                s.#assertBirthScope(w)
              },
              apply() {
                const { s, w } = actual()
                s.#assertBirthScope(w)
                check(w.phase === 'sealed', 'birth Reference metadata apply is one-use')
                w.phase = 'applied'
              },
              rollback() {
                const { s, w } = actual()
                s.#assertBirthScope(w)
                if (w.phase === 'applied') w.phase = 'sealed'
              },
            }
          },
          validateCurrent: () => {
            const { s, w } = actual()
            s.#assertBirthScope(w)
          },
          discard: () => {
            const { s, w } = actual()
            s.#discardBirthScope(w)
          },
          publish: () => {
            const { s, w } = actual()
            s.#assertBirthScope(w)
            check(w.phase === 'applied' && s.#state !== w.before, 'birth References must install before publication')
            w.phase = 'published'
            s.#birthPending.delete(w)
            const d = w.draft.deref()
            if (d) s.#birthScopes.delete(d)
          },
        })
      } catch (error) {
        this.#discardBirthScope(work)
        throw error
      }
    }
    check(
      work.phase === 'collecting' &&
        work.before === before &&
        work.engine.deref() === proof.engine &&
        work.transactions.deref() === proof.transactions,
      'foreign or sealed pending birth Reference draft',
    )
    this.#assertBirthScope(work)
    const prior = work.rows.get(id)
    if (prior) {
      check(
        prior.entity.deref() === proof.entity && prior.owner.deref() === owner && prior.kind === kind,
        'pending birth identity replaced',
      )
      return { work, row: prior }
    }
    check(
      positive(work.nextIncarnation) && work.nextIncarnation < Number.MAX_SAFE_INTEGER,
      'pending birth incarnation domain exhausted',
    )
    const originKey = createHash('sha256')
        .update(
          JSON.stringify([
            proof.member.declaration,
            proof.member.template.contentIdentity,
            proof.member.template.sourceSha256,
          ]),
        )
        .digest('hex'),
      memberKey = createHash('sha256')
        .update(JSON.stringify([kind + '-birth', originKey]))
        .digest('hex'),
      key = 'modern:' + memberKey,
      incarnation = work.nextIncarnation++,
      h = this.#allocate(work.pool)
    this.#birthGenerationFloor = Math.max(this.#birthGenerationFloor, work.pool.snapshot().nextGeneration)
    this.#birthIncarnationFloor = Math.max(this.#birthIncarnationFloor, work.nextIncarnation)
    const base = {
        key,
        memberKey,
        originKind: kind + '-birth',
        originKey,
        sourceRowKey: null,
        mapId: proof.member.declaration.mapId,
        type: kind === 'projectile' ? 'Projectile' : 'Scenery',
        typeId: kind === 'projectile' ? 4 : 3,
        prototypeId: kind === 'projectile' ? 5048 : 4048,
        active: true,
        incarnation,
        handle: h,
      },
      rawObjectId = modernId(before.snapshot.namespace, base),
      current = this.#initialCurrent(rawObjectId, null, proof.entity as unknown as AuthorityEntity),
      row: PendingBirthReferenceRow = {
        kind,
        owner: new WeakRef(owner),
        entity: new WeakRef(proof.entity),
        id,
        assertCurrent: proof.member.assertCurrent,
        row: Object.freeze({ ...base, ...current, rawObjectId }),
      }
    check(!before.entries.has(key), 'birth Reference identity already exists')
    work.rows.set(id, row)
    this.#assertBirthScope(work)
    return { work, row }
  }
  #pendingBirth(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
    const binding = token && typeof token === 'object' ? this.#birthTokens.get(token) : undefined,
      work = binding?.scope.deref(),
      row = binding?.row.deref(),
      scope = this.#scope
    check(
      work &&
        row &&
        scope &&
        row.kind === kind &&
        work.phase === 'collecting' &&
        work.draft.deref() === draft &&
        work.rows.get(row.id) === row,
      'foreign or expired pending ' + kind + ' Reference',
    )
    const owner = row.owner.deref()
    check(owner, 'pending ' + kind + ' owner expired')
    // Kind and owner are private data minted together only after the matching
    // defining owner route authenticates its actual allocation. No duck typing.
    const proof =
      row.kind === 'blood'
        ? readAuthorityPendingBloodAllocation(owner as AuthorityBloodBirths, row.id, draft, scope.manager, scope.maps)
        : readAuthorityPendingProjectileAllocation(
            owner as AuthorityProjectileBirths,
            row.id,
            draft,
            scope.manager,
            scope.maps,
          )
    check(
      proof.entity === row.entity.deref() &&
        proof.engine === work.engine.deref() &&
        proof.transactions === work.transactions.deref(),
      'pending ' + kind + ' Reference owner tuple changed',
    )
    this.#assertBirthScope(work)
    return { work, row, proof }
  }
  readPendingProjectileReference(token: AuthorityPendingProjectileReference, draft: ScriptTransactionDraft) {
    return this.#readPendingBirth('projectile', token, draft)
  }
  readPendingBloodReference(token: AuthorityPendingBloodReference, draft: ScriptTransactionDraft) {
    return this.#readPendingBirth('blood', token, draft)
  }
  #readPendingBirth(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
    const { row } = this.#pendingBirth(kind, token, draft)
    return Object.freeze({
      row: row.row,
      registered: false as const,
      executable: false as const,
      pendingPoolLifetimeVerified: true as const,
    })
  }
  assertPendingProjectileReferenceOwner(
    token: AuthorityPendingProjectileReference,
    draft: ScriptTransactionDraft,
    owner: AuthorityProjectileBirths,
    id: string,
  ): void {
    this.#assertPendingBirthOwner('projectile', token, draft, owner, id)
  }
  assertPendingBloodReferenceOwner(
    token: AuthorityPendingBloodReference,
    draft: ScriptTransactionDraft,
    owner: AuthorityBloodBirths,
    id: string,
  ): void {
    this.#assertPendingBirthOwner('blood', token, draft, owner, id)
  }
  #assertPendingBirthOwner(
    kind: PendingBirthKind,
    token: PendingBirthReference,
    draft: ScriptTransactionDraft,
    owner: AuthorityProjectileBirths | AuthorityBloodBirths,
    id: string,
  ): void {
    const { row } = this.#pendingBirth(kind, token, draft)
    check(
      row.owner.deref() === owner && row.id === id,
      'pending ' + kind + ' Reference belongs to another birth owner or object',
    )
  }
  capturePendingProjectileGoalNotification(
    token: AuthorityPendingProjectileReference,
    draft: ScriptTransactionDraft,
  ): OriginalNotificationWrites {
    return this.#capturePendingBirthGoalNotification('projectile', token, draft)
  }
  capturePendingBloodGoalNotification(
    token: AuthorityPendingBloodReference,
    draft: ScriptTransactionDraft,
  ): OriginalNotificationWrites {
    return this.#capturePendingBirthGoalNotification('blood', token, draft)
  }
  #capturePendingBirthGoalNotification(
    kind: PendingBirthKind,
    token: PendingBirthReference,
    draft: ScriptTransactionDraft,
  ): OriginalNotificationWrites {
    const current = () => this.#pendingBirth(kind, token, draft),
      selected = current(),
      facts = () => {
        const p = current()
        check(p.row === selected.row, 'pending ' + kind + ' selection changed')
        return p
      },
      captured = captureOriginalNotificationWrites(selected.row.row.handle, {
        flags: () => {
          const p = facts()
          return p.proof.destroyed ? 1 : 0
        },
        objectId: () => {
          const p = facts()
          return Buffer.from(p.row.row.currentObjectId, 'hex')
        },
        isStatic: () => {
          const p = facts()
          return originalObjectIdStaticDomain(p.row.row.typeId) && !p.proof.dynamic
        },
        location: () => {
          const p = facts(),
            at = p.proof.member.declaration.location
          return { low: at[1], high: at[0] }
        },
        currentMap: () => {
          facts()
          const map = this.#map()
          check(map.mapId === selected.row.row.mapId, 'pending ' + kind + ' capture uses another active map')
          facts()
          return map.nativeMapId
        },
      })
    facts()
    return captured
  }
  #birthBuildScope(
    before: State | null,
    registration?: StagedEntityRegistration,
  ): PendingBirthReferenceScope | undefined {
    if (this.#birthPending.size === 0) return undefined
    check(this.#birthPending.size === 1 && before, 'pending birth Reference prefix is ambiguous')
    const work = [...this.#birthPending][0]!
    check(
      work.phase === 'sealed' && work.before === before && work.registration === registration,
      'finish the actual birth allocation coordinator before rebuilding References',
    )
    this.#assertBirthScope(work)
    return work
  }
  #live(): Scope {
    if (
      !this.#registrationInstallBindingsExecuting &&
      !this.#registrationFixedInstalledBindingExecuting &&
      !this.#registrationFixedRollbackBindingExecuting &&
      !this.#registrationFixedBindingExecuting &&
      !this.#registrationFixedCurrentBindingExecuting &&
      !this.#registrationFixedCurrentAllocationExecuting &&
      !this.#registrationFixedSelectedAllocationExecuting &&
      !this.#registrationFixedCurrentRevisionExecuting &&
      (this.#joinedPreparing ||
        this.#registrationPreparing ||
        joinedApply(joinedMapSize, this.#joinedUniverses, []) !== 0 ||
        joinedApply(joinedMapSize, this.#registrationUniverses, []) !== 0)
    )
      this.#assertJoinedNativeDispatch()
    const scope = this.#scope
    check(scope, 'disposed registry')
    check(
      scope.manager.gameEngine.options.headless === true &&
        scope.manager.systems.size === 0 &&
        scope.maps.size === scope.mapRows.length &&
        scope.mapRows.every(
          ([id, map]) =>
            (this.#joinedFrame ? this.#joinedMapValue(scope.maps, id) : scope.maps.get(id)) === map &&
            map.id === id &&
            map.entityManager === (scope.manager as unknown),
        ),
      'world map registry was superseded',
    )
    if (scope.sourceRows && (!scope.sourceHistory || this.#joinedFrame)) {
      if (
        this.#joinedFrame &&
        !this.#registrationInstallBindingsExecuting &&
        !this.#registrationFixedInstalledBindingExecuting &&
        !this.#registrationFixedRollbackBindingExecuting &&
        !this.#registrationFixedBindingExecuting &&
        !this.#registrationFixedCurrentBindingExecuting &&
        !this.#registrationFixedCurrentAllocationExecuting &&
        !this.#registrationFixedSelectedAllocationExecuting &&
        !this.#registrationFixedCurrentRevisionExecuting
      )
        reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
          readOriginalRuntimeInitialRows(scope.sourceRows!, scope.manager),
        )
      else readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager)
    }
    if (scope.sourceHistory) {
      const initialRows = scope.sourceRows
      check(initialRows, 'source history requires admitted initial rows')
      if (this.#joinedFrame) {
        check(initialRows.rows.length > 0, 'source history requires admitted initial rows')
        reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
          readOriginalSourceHistoryTemporaryId(scope.sourceHistory!, scope.sourceRows!, scope.sourceRows!.rows[0]!.key),
        )
        reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
          readOriginalSourceHistoryCache(scope.sourceHistory!, scope.sourceRows!, scope.manager),
        )
      } else {
        // The cache reader already checks the exact History, initial rows,
        // Manager and source proof. No TEMP_ID is consumed by this guard.
        readOriginalSourceHistoryCache(scope.sourceHistory, initialRows, scope.manager)
        check(initialRows.rows.length > 0, 'source history requires admitted initial rows')
      }
    }
    return scope
  }
  #members(
    universe: AuthorityReferenceUniverse,
    registry: ReadonlyMap<string, Entity>,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): readonly AuthorityReferenceUniverseMember[] {
    supplierReview = this.#joinedFrame?.review ?? supplierReview
    const scope = this.#live(),
      context = this.#registrationNativeMapContext
    if (
      context &&
      context.nativeMapProtocol &&
      joinedManagerProxyMatches(joinedIsProxy) &&
      context.frame === this.#joinedFrame &&
      !context.frame.failed() &&
      this.#joinedSupplierDepth === 0 &&
      !this.#registrationFixedUniverseRead &&
      !this.#registrationFixedBindingExecuting &&
      !this.#registrationFixedCurrentBindingExecuting &&
      scope.sourceRows &&
      !scope.sourceHistory &&
      isOriginalRuntimeInitialRowsMetadataCallbackFree(scope.sourceRows, scope.manager) &&
      joinedFixedIteratorDispatch()
    )
      return this.#reviewFixedUniverse(universe, registry, scope)
    return this.#membersBody(universe, registry, scope, supplierReview, false)
  }
  #membersBody(
    universe: AuthorityReferenceUniverse,
    registry: ReadonlyMap<string, Entity>,
    scope: Scope,
    supplierReview: AuthorityRuntimeReferenceCaptureSupplierReview | undefined,
    native: boolean,
  ): readonly AuthorityReferenceUniverseMember[] {
    const members = supplierReview
      ? native
        ? readAuthorityReferenceUniverseNative(universe, scope.manager, registry, supplierReview)
        : readAuthorityReferenceUniverse(universe, scope.manager, registry, supplierReview)
      : readAuthorityReferenceUniverse(universe, scope.manager, registry)
    check(members.length <= LIMIT && members.length === registry.size, 'complete bounded roster required')
    const keys = new Set<string>(),
      entities = new Set<Entity>()
    for (const member of members) {
      text(member.key)
      text(member.lineage.key)
      check(
        !keys.has(member.key) &&
          !entities.has(member.entity) &&
          typeof member.active === 'boolean' &&
          typeof member.assertCurrent === 'function',
        'ambiguous roster member',
      )
      keys.add(member.key)
      entities.add(member.entity)
      check(
        (this.#joinedFrame ? this.#joinedMapValue(registry, member.entity.id) : registry.get(member.entity.id)) ===
          member.entity &&
          (member.lineage.kind === 'initial-source' || MODERN.includes(member.lineage.kind)),
        'unreviewed lineage kind',
      )
      if (member.lineage.kind === 'initial-source') {
        check(scope.sourceRows && member.lineage.sourceRowKey, 'source member requires minted initial rows')
        if (
          native &&
          supplierReview &&
          isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
            member,
            universe,
            scope.manager,
            registry,
            supplierReview,
          ) &&
          isOriginalRuntimeInitialRowMetadataCallbackFree(
            scope.sourceRows,
            member.lineage.sourceRowKey,
            member.entity as unknown as AuthorityEntity,
            scope.manager,
          )
        )
          reviewOriginalRuntimeInitialRow(
            scope.sourceRows,
            member.lineage.sourceRowKey,
            member.entity as unknown as AuthorityEntity,
          )
        else if (supplierReview)
          reviewAuthorityReferenceSupplier(supplierReview, () =>
            reviewOriginalRuntimeInitialRow(
              scope.sourceRows!,
              member.lineage.sourceRowKey!,
              member.entity as unknown as AuthorityEntity,
            ),
          )
        else
          reviewOriginalRuntimeInitialRow(
            scope.sourceRows,
            member.lineage.sourceRowKey,
            member.entity as unknown as AuthorityEntity,
          )
        check(member.active, 'initial source cannot become an invented inactive birth')
      } else check(member.lineage.sourceRowKey === undefined, 'modern lineage may not claim original bytes')
    }
    return members
  }
  #joinedMapValue<K, V>(map: ReadonlyMap<K, V>, key: K): V | undefined {
    const context = this.#registrationNativeMapContext
    if (
      this.#registrationInstallBindingsExecuting ||
      this.#registrationFixedInstalledBindingExecuting ||
      this.#registrationFixedRollbackBindingExecuting ||
      this.#registrationFixedBindingExecuting ||
      this.#registrationFixedCurrentBindingExecuting ||
      this.#registrationFixedCurrentAllocationExecuting ||
      this.#registrationFixedSelectedAllocationExecuting ||
      this.#registrationFixedCurrentRevisionExecuting
    ) {
      const executing =
        this.#registrationInstallBindingsExecuting ??
        this.#registrationFixedInstalledBindingExecuting ??
        this.#registrationFixedRollbackBindingExecuting ??
        this.#registrationFixedCurrentRevisionExecuting ??
        this.#registrationFixedSelectedAllocationExecuting ??
        this.#registrationFixedCurrentAllocationExecuting ??
        this.#registrationFixedCurrentBindingExecuting ??
        this.#registrationFixedBindingExecuting!
      joinedCheck(
        executing.context === context && joinedRegistryBrand(map) && !joinedIsProxy(map) && joinedRegistryDispatch(map),
        'fixed binding run native Map path changed',
      )
      return registryMapGet(map, key) as V | undefined
    }
    if (!context || this.#joinedSupplierDepth !== 0)
      return this.#joinedFrame
        ? callAuthorityReferenceSupplier<V | undefined>(this.#joinedFrame.review, map, 'get', [key])
        : map.get(key)
    const frame = context.frame
    try {
      if (frame.failed()) throw frame.fault()
      // Unknown DATA providers retain the ordinary full supplier path. A
      // descriptor lookup cannot dispatch an accessor or Proxy to select this
      // native operation. All caller operand evaluation has already finished.
      if (!joinedRegistryBrand(map) || joinedIsProxy(map) || !joinedRegistryDispatch(map))
        return callAuthorityReferenceSupplier<V | undefined>(frame.review, map, 'get', [key])
      joinedCheck(!this.#registrationNativeMapRead, 'native registration Map read is nonreentrant')
      const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
        nonce = joinedFreeze({}),
        read: RegistrationNativeMapRead = {
          kind: 'map',
          request,
          nonce,
          context,
          map: map as ReadonlyMap<unknown, unknown>,
          key,
          executed: false,
          duplicate: false,
          value: undefined,
        }
      this.#registrationNativeMapRead = read
      try {
        joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
        let failed = false,
          fault: unknown,
          fallbackCalled = false
        try {
          // A generic reviewer ignores the request and runs this fixed fallback
          // under its existing full pre/post checks. Only the defining World
          // recognizes a genuine request and invokes the same fixed primitive.
          joinedApply(context.review, undefined, [
            () => {
              fallbackCalled = true
              return performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) as V | undefined
            },
            request,
          ])
          if (frame.failed()) throw frame.fault()
          joinedCheck(read.executed && !read.duplicate, 'native registration Map operation must execute exactly once')
          if (joinedIsPromise(read.value)) {
            discardJoinedPromise(read.value)
            joinedCheck(false, 'joined supplier requires a synchronous result')
          }
          if (!fallbackCalled) context.nativeMapProtocol = true
        } catch (error) {
          failed = true
          fault = error
          frame.latch(error)
        }
        try {
          this.#assertJoinedNativeDispatch()
        } catch (error) {
          frame.latch(error)
          if (failed) fault = joinedFaults(fault, error)
          else {
            failed = true
            fault = error
          }
        }
        if (failed) throw fault
        return read.value as V | undefined
      } finally {
        read.map = null
        read.key = undefined
        read.value = undefined
        this.#registrationNativeMapRead = null
        joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
      }
    } catch (error) {
      frame.latch(error)
      throw error
    }
  }
  #registrationNativeMapInvocation(
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ):
    | RegistrationNativeMapRead
    | RegistrationLightSeedPopulationRead
    | RegistrationInstallBindingsRun
    | RegistrationFixedInstalledBindingRun
    | RegistrationFixedRollbackBindingRun
    | RegistrationFixedBindingRun
    | RegistrationFixedCurrentBinding
    | RegistrationFixedCurrentAllocation
    | RegistrationFixedSelectedAllocation
    | RegistrationFixedCurrentRevision
    | RegistrationFixedUniverseRead {
    const read =
        this.#registrationNativeMapRead?.request === request
          ? this.#registrationNativeMapRead
          : this.#lightSeedPopulationRead?.request === request
            ? this.#lightSeedPopulationRead
            : this.#registrationInstallBindingsRun?.request === request
              ? this.#registrationInstallBindingsRun
              : this.#registrationFixedInstalledBindingRun?.request === request
                ? this.#registrationFixedInstalledBindingRun
                : this.#registrationFixedRollbackBindingRun?.request === request
                  ? this.#registrationFixedRollbackBindingRun
                  : this.#registrationFixedBindingRun?.request === request
                    ? this.#registrationFixedBindingRun
                    : this.#registrationFixedCurrentBinding?.request === request
                      ? this.#registrationFixedCurrentBinding
                      : this.#registrationFixedCurrentAllocation?.request === request
                        ? this.#registrationFixedCurrentAllocation
                        : this.#registrationFixedSelectedAllocation?.request === request
                          ? this.#registrationFixedSelectedAllocation
                          : this.#registrationFixedCurrentRevision?.request === request
                            ? this.#registrationFixedCurrentRevision
                            : this.#registrationFixedUniverseRead,
      context = this.#registrationNativeMapContext,
      frame = this.#joinedFrame
    try {
      joinedCheck(
        read &&
          context &&
          read.context === context &&
          read.request === request &&
          read.nonce === nonce &&
          frame === context.frame &&
          this.#joinedSupplierDepth === 0 &&
          !this.#joinedPreparing,
        'native Map request is foreign, expired or outside its actual registration frame',
      )
      if (frame.failed()) throw frame.fault()
      joinedCheck(
        read.kind === 'map' || read.kind === 'fixed-current-revision' || joinedManagerProxyMatches(joinedIsProxy),
        'native registration cached Proxy classifier is unsupported',
      )
      joinedCheck(
        !read.executed &&
          !read.duplicate &&
          (read.kind === 'map'
            ? read.map
            : read.kind === 'light-seed-population-run'
              ? read.operation && read.scope && read.state && read.candidate
              : read.kind === 'fixed-install-bindings-run'
                ? read.candidate &&
                  read.scope &&
                  read.state &&
                  read.after &&
                  read.registry &&
                  read.universe &&
                  read.entries &&
                  read.pair &&
                  read.iterator &&
                  read.next
                : read.kind === 'fixed-binding-run' ||
                    read.kind === 'fixed-rollback-binding-run' ||
                    read.kind === 'fixed-installed-binding-run'
                  ? read.entry && read.candidate && read.scope && read.iterator && read.next
                  : read.kind === 'fixed-current-binding'
                    ? read.state && read.binding && read.scope
                    : read.kind === 'fixed-current-allocation'
                      ? read.state && read.binding && read.entry && read.scope && read.pool && read.input
                      : read.kind === 'fixed-selected-allocation'
                        ? read.token &&
                          read.candidate &&
                          read.before &&
                          read.after &&
                          read.state &&
                          read.binding &&
                          read.entry &&
                          read.scope &&
                          read.actor &&
                          read.registration &&
                          read.registry &&
                          read.universe &&
                          read.lease
                        : read.kind === 'fixed-current-revision'
                          ? read.state && read.scope && read.registry && read.tokens
                          : read.universe && read.registry && read.scope),
        'native Map request was already consumed',
      )
      if (
        read.kind === 'fixed-install-bindings-run' ||
        read.kind === 'fixed-binding-run' ||
        read.kind === 'fixed-rollback-binding-run' ||
        read.kind === 'fixed-installed-binding-run'
      )
        joinedCheck(
          joinedFixedIteratorDispatch(read.iterator!, read.next!),
          'fixed binding run iterator dispatch changed',
        )
      if (
        read.kind === 'fixed-current-binding' ||
        read.kind === 'fixed-current-allocation' ||
        read.kind === 'fixed-selected-allocation' ||
        read.kind === 'fixed-current-revision' ||
        read.kind === 'fixed-universe-read'
      )
        joinedCheck(joinedFixedIteratorDispatch(), 'fixed registration iterator dispatch changed')
      this.#assertJoinedNativeDispatch()
      if (context.kind === 'preparing') {
        joinedCheck(
          this.#registrationPreparing &&
            frame.token === context.nonce &&
            this.#state === context.before &&
            this.#epoch === context.epoch &&
            this.#spatialGeneration === context.spatialGeneration &&
            this.#captureScopeManager === context.manager &&
            context.before.registry === context.beforeRegistry,
          'native Map preparation invocation changed',
        )
        joinedCheck(
          joinedValue(context.manager, 'entities') === context.beforeRegistry &&
            readManagerNativeRegistrationPhase(context.manager, context.registration, context.registry) === 'prepared',
          'native Map preparation lost its actual Manager prefix',
        )
      } else {
        joinedCheck(
          !this.#registrationPreparing &&
            joinedApply(joinedMapGet, this.#registrationUniverses, [frame.token]) === context.work &&
            this.#registrationWork(context.prepared) === context.work &&
            joinedApply(joinedDeref, context.work.registration, []) === context.registration &&
            joinedApply(joinedDeref, context.work.registry, []) === context.registry,
          'native Map request lost its actual prepared receipt',
        )
        this.#assertRegistrationUniverseState(context.prepared, context.registration)
      }
      return read
    } catch (error) {
      frame?.latch(error)
      throw error
    }
  }
  readRegistrationNativeMapInvocation(
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): AuthorityRuntimeReferenceRegistrationNativeMapInvocation {
    const read = this.#registrationNativeMapInvocation(request, nonce),
      context = read.context
    return joinedFreeze({
      kind: read.kind,
      owner: this,
      registration: context.registration,
      registry: context.registry,
      review: context.review,
      preparing: context.kind === 'preparing',
      prepared: context.kind === 'prepared' ? context.prepared : null,
    })
  }
  performRegistrationNativeMapInvocation(
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): unknown {
    const frame = this.#joinedFrame
    try {
      const read = this.#registrationNativeMapInvocation(request, nonce)
      if (read.kind === 'light-seed-population-run') return this.#performLightSeedPopulation(read, true)
      if (read.kind === 'fixed-install-bindings-run') return this.#performInstallBindingsRun(read, true)
      if (read.kind === 'fixed-installed-binding-run') return this.#performFixedInstalledBindingRun(read, true)
      if (read.kind === 'fixed-rollback-binding-run') return this.#performFixedRollbackBindingRun(read, true)
      if (read.kind === 'fixed-binding-run') return this.#performFixedBindingRun(read, true)
      if (read.kind === 'fixed-current-binding') return this.#performFixedCurrentBinding(read, true)
      if (read.kind === 'fixed-current-allocation') return this.#performFixedCurrentAllocation(read, true)
      if (read.kind === 'fixed-selected-allocation') return this.#performFixedSelectedAllocation(read, true)
      if (read.kind === 'fixed-current-revision') return this.#performFixedCurrentRevision(read, true)
      if (read.kind === 'fixed-universe-read') return this.#performFixedUniverseRead(read, true)
      // Recheck after any observer code; a prior read of the invocation is
      // never an approval to perform it later. This corridor has no callback.
      joinedCheck(
        read.map && joinedRegistryBrand(read.map) && !joinedIsProxy(read.map) && joinedRegistryDispatch(read.map),
        'native Map request receiver or DATA dispatch changed',
      )
      read.executed = true
      read.value = registryMapGet(read.map, read.key)
      return read.value
    } catch (error) {
      const read =
        this.#registrationNativeMapRead?.request === request
          ? this.#registrationNativeMapRead
          : this.#lightSeedPopulationRead?.request === request
            ? this.#lightSeedPopulationRead
            : this.#registrationInstallBindingsRun?.request === request
              ? this.#registrationInstallBindingsRun
              : this.#registrationFixedInstalledBindingRun?.request === request
                ? this.#registrationFixedInstalledBindingRun
                : this.#registrationFixedRollbackBindingRun?.request === request
                  ? this.#registrationFixedRollbackBindingRun
                  : this.#registrationFixedBindingRun?.request === request
                    ? this.#registrationFixedBindingRun
                    : this.#registrationFixedCurrentBinding?.request === request
                      ? this.#registrationFixedCurrentBinding
                      : this.#registrationFixedCurrentAllocation?.request === request
                        ? this.#registrationFixedCurrentAllocation
                        : this.#registrationFixedSelectedAllocation?.request === request
                          ? this.#registrationFixedSelectedAllocation
                          : this.#registrationFixedCurrentRevision?.request === request
                            ? this.#registrationFixedCurrentRevision
                            : this.#registrationFixedUniverseRead
      if (read?.request === request && read.executed) read.duplicate = true
      frame?.latch(error)
      throw error
    }
  }
  #joinedBindingData(member: AuthorityReferenceUniverseMember): AuthorityRawPlanningData {
    const raw = createAuthorityRawPlanningData()
    try {
      const entity = joinedValue(member, 'entity') as Entity,
        old = joinedApply(joinedMapGet, this.#state!.actors, [entity]) as Entry | undefined
      joinedCheck(
        old?.binding || this.#registrationPreparing,
        'joined binding requires its actual existing allocation or allocating registration',
      )
      for (const key of ['manager', 'map', 'id', 'sourcePath', 'base', 'components'])
        readAuthorityRawPlanningField(raw, entity, key)
      const base = readAuthorityRawPlanningField(raw, entity, 'base')
      for (const key of ['type', 'prototype', '_prototype']) readAuthorityRawPlanningField(raw, base, key)
      readAuthorityRawPlanningArray(raw, readAuthorityRawPlanningField(raw, entity, 'components'))
      if (old?.binding) {
        for (let i = 0; i < old.binding.parts.length; i++) {
          const part = readAuthorityRawPlanningField(raw, entity, old.binding.parts[i]!.name)
          if (part && typeof part === 'object') readAuthorityRawPlanningField(raw, part, '_prototype')
        }
      } else {
        // The construction dispatch is pinned above. Read all constructor
        // operands as DATA before the first new allocation provider runs.
        const list = joinedValue(entity, 'components') as readonly (string | Function)[]
        for (let i = 0; i < list.length; i++) {
          const token = joinedValue(list, '' + i)
          joinedCheck(
            typeof token === 'string' || (typeof token === 'function' && !joinedIsProxy(token)),
            'native component constructor DATA required',
          )
          if (typeof token === 'function') {
            joinedDataLookup(token, 'componentName')
            joinedDataLookup(token, 'name')
          }
          const name = Entity.componentToName(token as Parameters<typeof Entity.componentToName>[0]),
            part = readAuthorityRawPlanningField(raw, entity, name)
          if (part && typeof part === 'object') readAuthorityRawPlanningField(raw, part, '_prototype')
        }
      }
      return raw
    } catch (error) {
      disposeAuthorityRawPlanningData(raw)
      throw error
    }
  }
  #binding(
    member: AuthorityReferenceUniverseMember,
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
  ): Binding {
    if (!this.#joinedFrame) return this.#bindingBody(member, registry, registration)
    check(!this.#joinedBindingRaw, 'joined binding metadata is nonreentrant')
    const raw = this.#joinedBindingData(member)
    this.#joinedBindingRaw = raw
    let result: Binding | undefined,
      failed = false,
      fault: unknown
    try {
      result = this.#bindingBody(member, registry, registration)
      const entity = result.entity,
        manager = this.#scope!.manager
      if (
        this.#registrationPreparing ||
        joinedApply(joinedMapGet, this.#registrationUniverses, [this.#joinedFrame.token])
      ) {
        // A staged allocation deliberately has no current-registry lease. Its
        // genuine Manager allocation token and exact candidate membership are
        // independent of when physical registration installs the new Map.
        if (!result.lease) {
          joinedCheck(registration, 'staged Reference binding requires its actual registration')
          assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
        }
        const stamp = reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
          captureManagerSpatialAllocation(manager, entity),
        )
        try {
          assertManagerSpatialAllocation(manager, stamp, entity)
          joinedCheck(registryMapGet(registry, result.id) === entity, 'registered candidate membership changed')
        } finally {
          disposeManagerSpatialAllocation(manager, stamp)
        }
        if (result.lease)
          joinedCheck(
            callAuthorityReferenceSupplier<boolean>(this.#joinedFrame.review, result.lease, 'isCurrent', []),
            'existing registered lease expired',
          )
      } else {
        check(result.lease, 'unchanged joined allocation requires its genuine current lease')
        const stamp = reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
          captureManagerPlanningAllocationFromLease(manager, entity, registry, result!.lease!),
        )
        try {
          assertManagerPlanningAllocation(manager, stamp, entity, registry)
        } finally {
          disposeManagerPlanningAllocation(manager, stamp)
        }
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      assertAuthorityRawPlanningData(raw)
    } catch (error) {
      if (failed) throw joinedFaults(fault, error)
      throw error
    } finally {
      this.#joinedBindingRaw = null
      disposeAuthorityRawPlanningData(raw)
    }
    if (failed) throw fault
    return result!
  }
  #bindingBody(
    member: AuthorityReferenceUniverseMember,
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
  ): Binding {
    const scope = this.#live(),
      entity = member.entity,
      base = entity.base,
      typeId = nativeType(base?.type)
    if (this.#joinedFrame) {
      const components = joinedValue(entity, 'components')
      check(
        joinedArray(components) &&
          !joinedIsProxy(components) &&
          joinedProto(components) === Array.prototype &&
          joinedDataLookup(components, 'map') === Array.prototype.map &&
          joinedDataLookup(components, Symbol.iterator) === Array.prototype[Symbol.iterator],
        'joined component dispatch must remain native DATA',
      )
      for (let i = 0; i < components.length; i++) {
        const token = joinedValue(components, '' + i)
        check(
          typeof token === 'string' || (typeof token === 'function' && !joinedIsProxy(token)),
          'joined component token must be native constructor DATA',
        )
        if (typeof token === 'function') {
          joinedDataLookup(token, 'componentName')
          joinedDataLookup(token, 'name')
        }
      }
    }
    check(
      entity instanceof Entity &&
        entity.manager === scope.manager &&
        (this.#joinedFrame ? this.#joinedMapValue(registry, entity.id) : registry.get(entity.id)) === entity &&
        typeId >= 0 &&
        positive(base.prototype),
      'real native-type allocation required',
    )
    const prototype = this.#joinedFrame
      ? this.#joinedMapValue(scope.manager.prototypes, String(base.prototype))
      : scope.manager.prototypes.get(String(base.prototype))
    check(prototype, 'canonical prototype required')
    const staged = registration?.entities.includes(entity) === true
    return {
      entity,
      member,
      base,
      basePrototype: Reflect.get(base, '_prototype'),
      prototype,
      type: base.type,
      prototypeId: base.prototype,
      components: entity.components,
      tokens: [...entity.components],
      parts: entity.components.map(token => {
        const name = Entity.componentToName(token),
          value: unknown = Reflect.get(entity, name)
        return {
          name,
          value,
          prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
        }
      }),
      id: entity.id,
      sourcePath: entity.sourcePath,
      lease: staged
        ? null
        : this.#joinedFrame
          ? callAuthorityReferenceSupplier<EntityAllocationLease>(
              this.#joinedFrame.review,
              scope.manager,
              'captureEntityAllocation',
              [entity],
            )
          : scope.manager.captureEntityAllocation(entity),
      structure: staged ? null : getFixedAllocationStructure(scope.manager, entity),
    }
  }
  #checkBinding(
    binding: Binding,
    review: boolean,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
    retainedRegistry?: ReadonlyMap<string, Entity>,
  ): void {
    if (review && this.#registrationInstallBindingsExecuting) {
      joinedCheck(this.#registrationInstallBindingsExecuting.binding === binding, 'install bindings row changed')
      this.#checkBindingBody(binding, true, supplierReview)
      return
    }
    if (review && this.#registrationFixedInstalledBindingExecuting) {
      joinedCheck(
        this.#registrationFixedInstalledBindingExecuting.binding === binding,
        'fixed installed binding changed',
      )
      this.#checkBindingBody(binding, true, supplierReview)
      return
    }
    if (this.#registrationFixedSelectedAllocationExecuting) {
      joinedCheck(
        this.#registrationFixedSelectedAllocationExecuting.binding === binding,
        'fixed selected binding changed',
      )
      this.#checkBindingBody(binding, review, supplierReview)
      return
    }
    if (review && this.#registrationFixedCurrentAllocationExecuting) {
      this.#checkBindingBody(binding, true, supplierReview)
      return
    }
    if (review && this.#fixedCurrentBindingEligible(binding)) return this.#reviewFixedCurrentBinding(binding)
    this.#checkBindingBody(binding, review, supplierReview, retainedRegistry)
  }
  #checkBindingBody(
    binding: Binding,
    review: boolean,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
    retainedRegistry?: ReadonlyMap<string, Entity>,
  ): void {
    supplierReview = this.#joinedFrame?.review ?? supplierReview
    const scope = this.#live(),
      e = binding.entity
    if (binding.structure) assertFixedAllocationStructureIdentity(binding.structure, scope.manager, e)
    else
      check(
        e.manager === scope.manager &&
          e.id === binding.id &&
          e.sourcePath === binding.sourcePath &&
          e.base === binding.base &&
          e.base.type === binding.type &&
          e.base.prototype === binding.prototypeId &&
          Reflect.get(e.base, '_prototype') === binding.basePrototype &&
          (this.#joinedFrame
            ? this.#joinedMapValue(scope.manager.prototypes, String(e.base.prototype))
            : scope.manager.prototypes.get(String(e.base.prototype))) === binding.prototype &&
          e.components === binding.components &&
          e.components.length === binding.tokens.length &&
          e.components.every((token, index) => token === binding.tokens[index]) &&
          binding.parts.every(part => {
            const value: unknown = Reflect.get(e, part.name)
            return (
              value === part.value &&
              (!value || typeof value !== 'object' || Reflect.get(value, '_prototype') === part.prototype)
            )
          }),
        'allocation or component identity was superseded',
      )
    if (binding.lease && !binding.structure)
      check(
        supplierReview
          ? callAuthorityReferenceSupplier<boolean>(supplierReview, binding.lease, 'isCurrent', [])
          : binding.lease.isCurrent(),
        'allocation lease expired',
      )
    if (review) {
      const epoch = this.#epoch
      if (supplierReview) {
        check(!captureIsProxy(binding), 'reference capture binding must retain DATA identity')
        const member = captureOwnDescriptor(binding, 'member')
        check(member && captureHasOwn(member, 'value'), 'reference capture member must be own DATA')
        const executing =
          this.#registrationInstallBindingsExecuting ??
          this.#registrationFixedInstalledBindingExecuting ??
          this.#registrationFixedSelectedAllocationExecuting ??
          this.#registrationFixedCurrentBindingExecuting ??
          this.#registrationFixedCurrentAllocationExecuting
        if (executing) {
          const state = executing.state
          joinedCheck(
            state &&
              executing.binding === binding &&
              state === this.#state &&
              executing.context.frame.review === supplierReview,
            'fixed current member invocation changed',
          )
          if (executing.kind === 'fixed-selected-allocation' || executing.kind === 'fixed-install-bindings-run') {
            joinedCheck(
              executing.candidate &&
                executing.universe === executing.candidate.universe &&
                executing.registry === executing.candidate.registry,
              'fixed selected member candidate changed',
            )
            reviewAuthorityReferenceUniverseInitialMemberNative(
              member.value as AuthorityReferenceUniverseMember,
              executing.universe!,
              scope.manager,
              executing.registry!,
              supplierReview,
            )
          } else
            reviewAuthorityReferenceUniverseInitialMemberNative(
              member.value as AuthorityReferenceUniverseMember,
              state.universe,
              scope.manager,
              state.registry,
              supplierReview,
            )
        } else callAuthorityReferenceSupplier<void>(supplierReview, member.value, 'assertCurrent', [supplierReview])
      } else if (retainedRegistry) binding.member.assertCurrent(undefined, retainedRegistry)
      else binding.member.assertCurrent()
      check(
        epoch === this.#epoch &&
          e.map &&
          (this.#joinedFrame ? this.#joinedMapValue(scope.maps, e.map.id!) : scope.maps.get(e.map.id!)) === e.map,
        'reentrant lineage mutation or foreign current map',
      )
    }
  }
  /** Selected CURRENT binding only. Pool/handle and row-projection operations
   * remain outside this kernel and retain their ordinary defining owners. */
  #fixedCurrentBindingEligible(binding: Binding, requireProtocol = true): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    const context = this.#registrationNativeMapContext,
      frame = this.#joinedFrame,
      scope = this.#scope,
      state = this.#state
    try {
      if (
        !context ||
        context.kind !== 'prepared' ||
        (requireProtocol && !context.nativeMapProtocol) ||
        !frame ||
        frame !== context.frame ||
        frame.failed() ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedBindingExecuting ||
        this.#registrationFixedCurrentBindingExecuting ||
        this.#registrationFixedCurrentAllocationExecuting ||
        this.#registrationFixedSelectedAllocationExecuting ||
        !scope ||
        !state
      )
        return false
      // The native guard itself traverses actual pairs; inspect that dispatch
      // before entering it, then authenticate the real prepared operation.
      if (!joinedFixedIteratorDispatch()) return false
      this.#assertJoinedNativeDispatch()
      if (
        this.#registrationWork(context.prepared) !== context.work ||
        joinedApply(joinedMapGet, this.#registrationUniverses, [frame.token]) !== context.work
      )
        return false
      this.#assertRegistrationUniverseState(context.prepared, context.registration)
      const manager = joinedValue(scope, 'manager') as Manager,
        registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
        universe = joinedValue(state, 'universe') as AuthorityReferenceUniverse,
        history = joinedValue(scope, 'sourceHistory'),
        sourceRows = joinedValue(scope, 'sourceRows'),
        actors = joinedValue(state, 'actors'),
        entity = joinedValue(binding, 'entity') as Entity,
        structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember
      if (
        manager !== context.manager ||
        history ||
        joinedValue(manager, 'entities') !== registry ||
        !joinedIsMap(actors) ||
        joinedIsProxy(actors) ||
        !structure
      )
        return false
      const entry = joinedApply(joinedMapGet, actors, [entity]) as Entry | undefined
      if (
        !entry ||
        joinedValue(entry, 'binding') !== binding ||
        joinedValue(member, 'entity') !== entity ||
        joinedValue(member, 'key') !== joinedValue(joinedValue(entry, 'row'), 'memberKey')
      )
        return false
      if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return false
      for (let i = 0; i < rows; i++) {
        const pair = joinedValue(mapRows, '' + i)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return false
      }
      return (
        isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
        isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(member, universe, manager, registry, frame.review)
      )
    } catch {
      return false
    }
  }
  /** Projection dispatch only. All source values are reread fresh; this
   * neither caches a world verdict nor returns the private projection table. */
  #currentAllocationProjectionData(entry: Entry, binding: Binding): boolean {
    const table = this.#allocationRowProjections
    if (
      joinedIsProxy(table) ||
      joinedDataLookup(table, 'get') !== joinedWeakGet ||
      joinedDataLookup(table, 'set') !== joinedWeakSet
    )
      return false
    const previous = joinedApply(joinedWeakGet, table, [entry]) as unknown,
      row = joinedValue(entry, 'row'),
      current = joinedValue(entry, 'current'),
      image = joinedCurrentSpreadImage(row, current)
    if (!image) return false
    if (previous !== undefined && previous !== null) {
      const savedRow = joinedValue(previous, 'row'),
        savedCurrent = joinedValue(previous, 'current')
      if (savedRow === row && savedCurrent === current) {
        const value = joinedValue(previous, 'value'),
          keys = value && typeof value === 'object' && !joinedIsProxy(value) ? joinedKeys(value) : null
        if (
          !keys ||
          keys.length !== 2 ||
          keys[0] !== 'row' ||
          keys[1] !== 'actor' ||
          joinedValue(value, 'actor') !== joinedValue(binding, 'entity')
        )
          return false
        const actual = joinedValue(value, 'row')
        if (!actual || typeof actual !== 'object' || joinedIsProxy(actual)) return false
        const expectedKeys = joinedKeys(image),
          actualKeys = joinedKeys(actual)
        if (actualKeys.length !== expectedKeys.length) return false
        for (let i = 0; i < expectedKeys.length; i++) {
          const key = expectedKeys[i]!,
            field = joinedOwn(actual, key),
            wanted = joinedOwn(image, key)!
          if (
            actualKeys[i] !== key ||
            !field ||
            !joinedHasOwn(field, 'value') ||
            !joinedSameValue(field.value, wanted.value)
          )
            return false
        }
      }
    }
    return true
  }
  #fixedCurrentRevisionSelection(): CurrentRevisionSelection | null {
    try {
      const context = this.#registrationNativeMapContext,
        frame = this.#joinedFrame,
        scope = this.#scope,
        state = this.#state
      if (
        !context ||
        context.kind !== 'prepared' ||
        !frame ||
        frame !== context.frame ||
        frame.failed() ||
        !scope ||
        !state ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedBindingExecuting ||
        this.#registrationFixedCurrentBindingExecuting ||
        this.#registrationFixedCurrentAllocationExecuting ||
        this.#registrationFixedSelectedAllocationExecuting ||
        this.#registrationFixedCurrentRevisionExecuting
      )
        return null
      if (!joinedFixedIteratorDispatch()) return null
      this.#assertJoinedNativeDispatch()
      if (
        this.#registrationWork(context.prepared) !== context.work ||
        joinedApply(joinedMapGet, this.#registrationUniverses, [frame.token]) !== context.work
      )
        return null
      // The actual owner keeps prepared/applied/published/rollback-complete
      // policy. Revision reads grant no Candidate or lifecycle adoption.
      this.#assertRegistrationUniverseState(context.prepared, context.registration)
      const manager = joinedValue(scope, 'manager') as Manager,
        registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
        history = joinedValue(scope, 'sourceHistory'),
        sourceRows = joinedValue(scope, 'sourceRows')
      if (
        manager !== context.manager ||
        history ||
        joinedValue(manager, 'entities') !== registry ||
        !joinedRegistryBrand(registry) ||
        joinedIsProxy(registry)
      )
        return null
      if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return null
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return null
      for (let index = 0; index < rows; index++) {
        const pair = joinedValue(mapRows, '' + index)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return null
      }
      const tokens = this.#allocationTokens
      if (
        joinedIsProxy(tokens) ||
        joinedDataLookup(tokens, 'get') !== joinedWeakGet ||
        joinedDataLookup(tokens, 'set') !== joinedWeakSet
      )
        return null
      // Native brand only; no token is retained as an admission verdict.
      // Existing tokens can originate from the real spatial snapshot path.
      joinedApply(joinedWeakGet, tokens, [state])
      return { state, scope, registry, tokens }
    } catch {
      return null
    }
  }
  #performFixedCurrentRevision(read: RegistrationFixedCurrentRevision, native: boolean): unknown {
    joinedCheck(
      read.context.kind === 'prepared' &&
        read.state &&
        read.scope &&
        read.registry &&
        read.tokens &&
        read.state === this.#state &&
        read.scope === this.#scope &&
        !read.executed &&
        !read.duplicate,
      'fixed current revision requires its actual State lookup',
    )
    if (native) {
      const selected = this.#fixedCurrentRevisionSelection()
      joinedCheck(
        selected &&
          selected.state === read.state &&
          selected.scope === read.scope &&
          selected.registry === read.registry &&
          selected.tokens === read.tokens,
        'fixed current revision callback-free admission changed',
      )
    }
    read.executed = true
    if (native) this.#registrationFixedCurrentRevisionExecuting = read
    try {
      read.value = this.#allocationRevisionBody()
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedCurrentRevisionExecuting = null
    }
    return undefined
  }
  static #fixedCurrentRevisionFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current revision fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-revision', 'fixed current revision fallback request changed')
      return self.#performFixedCurrentRevision(actual, false)
    }
  }
  #reviewFixedCurrentRevision(selected: CurrentRevisionSelection): object {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedCurrentRevision,
      'fixed current revision is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedCurrentRevision = {
        kind: 'fixed-current-revision',
        request,
        nonce,
        context,
        ...selected,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedCurrentRevision = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedCurrentRevisionFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request]),
          promised = joinedIsPromise(result),
          actualPromise = joinedIsPromise(read.value)
        if (promised) discardJoinedPromise(result)
        if (actualPromise) discardJoinedPromise(read.value as object)
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed current revision must execute exactly once')
        if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(
          read.state === this.#state &&
            read.scope === this.#scope &&
            joinedValue(read.state, 'registry') === read.registry &&
            joinedValue(context.manager, 'entities') === read.registry,
          'fixed current revision changed its actual State/registry',
        )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return read.value as object
    } finally {
      read.state = null
      read.scope = null
      read.registry = null
      read.tokens = null
      read.value = undefined
      this.#registrationFixedCurrentRevisionExecuting = null
      this.#registrationFixedCurrentRevision = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #fixedCurrentAllocationSelection(input: OriginalObjectHandle): CurrentAllocationSelection | null {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return null
    try {
      const context = this.#registrationNativeMapContext,
        state = this.#state,
        scope = this.#scope
      if (
        !context ||
        context.kind !== 'prepared' ||
        !state ||
        !scope ||
        this.#registrationFixedCurrentAllocationExecuting ||
        this.#joinedSupplierDepth !== 0
      )
        return null
      if (!joinedFixedIteratorDispatch()) return null
      this.#assertJoinedNativeDispatch()
      if (!joinedCurrentParserDispatch() || !input || typeof input !== 'object' || joinedIsProxy(input)) return null
      const prototype = joinedProto(input)
      if (prototype !== joinedCurrentObjectPrototype && prototype !== null) return null
      const keys = joinedKeys(input)
      if (keys.length !== 2) return null
      const low = joinedValue(input, 'low'),
        high = joinedValue(input, 'high')
      if (typeof low !== 'number' || typeof high !== 'number' || !uint(low) || !uint(high) || (low === 0 && high === 0))
        return null
      const handles = joinedValue(state, 'handles')
      if (!joinedIsMap(handles) || joinedIsProxy(handles) || joinedDataLookup(handles, 'get') !== joinedMapGet)
        return null
      const entry = joinedApply(joinedMapGet, handles, [low + ':' + high]) as Entry | undefined
      if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding || !this.#fixedCurrentBindingEligible(binding, false)) return null
      const entity = joinedValue(binding, 'entity'),
        actors = joinedValue(state, 'actors')
      if (joinedApply(joinedMapGet, actors, [entity]) !== entry) return null
      const handle = joinedValue(joinedValue(entry, 'row'), 'handle')
      if (joinedValue(handle, 'low') !== low || joinedValue(handle, 'high') !== high) return null
      const pool = joinedValue(state, 'pool') as OriginalObjectPool,
        method = joinedDataLookup(pool, 'isValidHandle')
      if (!joinedCurrentPoolValidity(pool, method, input) || !this.#currentAllocationProjectionData(entry, binding))
        return null
      return { state, scope, binding, entry, pool, low, high }
    } catch {
      return null
    }
  }
  #performFixedCurrentAllocation(read: RegistrationFixedCurrentAllocation, native: boolean): unknown {
    const input = read.input
    joinedCheck(
      read.context.kind === 'prepared' &&
        input &&
        read.state === this.#state &&
        read.scope === this.#scope &&
        !read.executed &&
        !read.duplicate,
      'fixed current allocation requires its actual current lookup',
    )
    if (native) {
      const selected = this.#fixedCurrentAllocationSelection(input)
      joinedCheck(
        selected &&
          selected.state === read.state &&
          selected.scope === read.scope &&
          selected.binding === read.binding &&
          selected.entry === read.entry &&
          selected.pool === read.pool &&
          selected.low === read.low &&
          selected.high === read.high,
        'fixed current allocation callback-free admission changed',
      )
    }
    read.executed = true
    if (native) this.#registrationFixedCurrentAllocationExecuting = read
    try {
      read.value = this.#allocationRowBody(input)
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedCurrentAllocationExecuting = null
    }
    return undefined
  }
  static #fixedCurrentAllocationFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current allocation fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-allocation', 'fixed current allocation fallback request changed')
      return self.#performFixedCurrentAllocation(actual, false)
    }
  }
  #reviewFixedCurrentAllocation(
    input: OriginalObjectHandle,
    selected: CurrentAllocationSelection,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedCurrentAllocation,
      'fixed current allocation is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedCurrentAllocation = {
        kind: 'fixed-current-allocation',
        request,
        nonce,
        context,
        ...selected,
        input,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedCurrentAllocation = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedCurrentAllocationFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request]),
          promised = joinedIsPromise(result),
          actualPromise = joinedIsPromise(read.value)
        if (promised) discardJoinedPromise(result)
        if (actualPromise) discardJoinedPromise(read.value as object)
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed current allocation must execute exactly once')
        if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(read.state === this.#state, 'fixed current allocation changed its current State')
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return read.value as AuthorityRuntimeReferenceCandidateRow | null
    } finally {
      read.state = null
      read.binding = null
      read.entry = null
      read.scope = null
      read.pool = null
      read.input = null
      read.value = undefined
      this.#registrationFixedCurrentAllocationExecuting = null
      this.#registrationFixedCurrentAllocation = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #performFixedCurrentBinding(read: RegistrationFixedCurrentBinding, native: boolean): unknown {
    const binding = read.binding
    joinedCheck(
      read.context.kind === 'prepared' &&
        binding &&
        read.scope === this.#scope &&
        read.state === this.#state &&
        !read.executed &&
        !read.duplicate,
      'fixed current binding requires its actual current State',
    )
    // Direct perform cannot enter an unknown provider after its World preclose.
    // The separately supplied thunk retains the complete original reviewed path.
    if (native)
      joinedCheck(this.#fixedCurrentBindingEligible(binding), 'fixed current binding callback-free admission changed')
    read.executed = true
    if (native) this.#registrationFixedCurrentBindingExecuting = read
    try {
      this.#checkBindingBody(binding, true)
    } finally {
      this.#registrationFixedCurrentBindingExecuting = null
    }
    read.value = undefined
    return undefined
  }
  static #fixedCurrentBindingFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current binding fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-binding', 'fixed current binding fallback request changed')
      return self.#performFixedCurrentBinding(actual, false)
    }
  }
  #reviewFixedCurrentBinding(binding: Binding): void {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedCurrentBinding,
      'fixed current binding is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedCurrentBinding = {
        kind: 'fixed-current-binding',
        request,
        nonce,
        context,
        state: this.#state,
        binding,
        scope: this.#scope,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedCurrentBinding = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedCurrentBindingFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request]),
          promised = joinedIsPromise(result)
        // Consume an ordinary rejected Promise even when an earlier request
        // fault or omitted perform remains the primary synchronous refusal.
        if (promised) discardJoinedPromise(result)
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'native fixed current binding must execute exactly once')
        if (promised) joinedCheck(false, 'joined supplier requires a synchronous result')
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(read.state === this.#state, 'fixed current binding changed its current State')
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      // The full native/Scope/BindingRaw postclose is independent of the
      // preceding phase attestation, including when that attestation fails.
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
    } finally {
      read.state = null
      read.binding = null
      read.scope = null
      read.value = undefined
      this.#registrationFixedCurrentBindingExecuting = null
      this.#registrationFixedCurrentBinding = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  /** A named complete roster read. Unknown row providers and every Map read
   * retain their original independently fenced paths inside this operation. */
  #performFixedUniverseRead(read: RegistrationFixedUniverseRead, native: boolean): unknown {
    const { universe, registry, scope, context } = read
    joinedCheck(
      universe && registry && scope && scope === this.#scope && !read.executed && !read.duplicate,
      'fixed Universe read operands changed',
    )
    joinedCheck(joinedFixedIteratorDispatch() && !scope.sourceHistory, 'fixed Universe read dispatch changed')
    read.executed = true
    try {
      read.value = this.#membersBody(universe, registry, scope, context.frame.review, native)
      return read.value
    } catch (error) {
      context.frame.latch(error)
      throw error
    }
  }
  static #fixedUniverseFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed Universe fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-universe-read', 'fixed Universe fallback request changed')
      return self.#performFixedUniverseRead(actual, false)
    }
  }
  #reviewFixedUniverse(
    universe: AuthorityReferenceUniverse,
    registry: ReadonlyMap<string, Entity>,
    scope: Scope,
  ): readonly AuthorityReferenceUniverseMember[] {
    const context = this.#registrationNativeMapContext!
    joinedCheck(!this.#registrationFixedUniverseRead, 'fixed Universe read is nonreentrant')
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedUniverseRead = {
        kind: 'fixed-universe-read',
        request,
        nonce,
        context,
        universe,
        registry,
        scope,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedUniverseRead = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedUniverseFallback(new JoinedWeakRef(this), request, nonce),
          result = joinedApply(context.review, undefined, [fallback, request]),
          promised = joinedIsPromise(result)
        if (promised) discardJoinedPromise(result)
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed Universe read must execute exactly once')
        if (promised) joinedCheck(false, 'joined supplier requires a synchronous result')
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      // Reauthenticate the exact context after callbacks; execution state is
      // independent of request consumption, including returned/thrown undefined.
      try {
        joinedCheck(
          this.#registrationNativeMapContext === context &&
            this.#joinedFrame === context.frame &&
            this.#scope === scope,
          'fixed Universe registration frame changed',
        )
        if (context.kind === 'prepared')
          joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        else
          joinedCheck(
            this.#registrationPreparing &&
              this.#state === context.before &&
              this.#epoch === context.epoch &&
              this.#spatialGeneration === context.spatialGeneration &&
              joinedValue(context.manager, 'entities') === context.beforeRegistry &&
              readManagerNativeRegistrationPhase(context.manager, context.registration, context.registry) ===
                'prepared',
            'fixed Universe preparation changed',
          )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return read.value as readonly AuthorityReferenceUniverseMember[]
    } finally {
      read.universe = null
      read.registry = null
      read.scope = null
      read.value = undefined
      this.#registrationFixedUniverseRead = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #allocate(pool: OriginalObjectPool, forbidden?: ReadonlySet<string>): OriginalObjectHandle {
    let generation = this.#poolNext.get(pool)
    if (generation === undefined) {
      generation = pool.snapshot().nextGeneration
      this.#poolNext.set(pool, generation)
    }
    for (let attempts = 0; attempts <= LIMIT; attempts++) {
      // The native primitive wraps; this modern execution domain instead
      // expires before wrap can make an old live-notification handle current.
      check(generation < 0x7fffff, 'modern reference generation domain exhausted')
      const h = pool.allocate()
      check(h && nonzero(h), 'registry allocation bound exhausted')
      generation++
      this.#poolNext.set(pool, generation)
      if (!forbidden?.has(handleKey(h))) return h
      pool.release(h)
    }
    return fail('modern future handle collision bound exhausted')
  }
  #rowBinding(
    member: AuthorityReferenceUniverseMember,
    pool: OriginalObjectPool,
    world: string,
    next: { value: number },
    before?: Entry,
    registration?: StagedEntityRegistration,
    registry = this.#live().manager.entities as ReadonlyMap<string, Entity>,
    forbidden?: ReadonlySet<string>,
  ): Entry {
    const binding = this.#binding(member, registry, registration),
      source = member.lineage.sourceRowKey,
      key = source ? `source:${source}` : `modern:${member.key}`
    const same =
      before?.binding?.entity === binding.entity &&
      (before.binding.lease
        ? this.#joinedFrame
          ? callAuthorityReferenceSupplier<boolean>(this.#joinedFrame.review, before.binding.lease, 'isCurrent', [])
          : before.binding.lease.isCurrent()
        : undefined) === true &&
      before.row.active === member.active &&
      before.row.originKind === member.lineage.kind &&
      before.row.originKey === member.lineage.key &&
      before.row.memberKey === member.key
    if (before && !same) {
      check(!source, 'source allocation cannot be rebound')
      pool.release(before.row.handle)
    }
    const incarnation = same ? before!.row.incarnation : next.value++,
      h = same ? before!.row.handle : this.#allocate(pool, forbidden)
    check(
      h && nonzero(h) && positive(incarnation) && Number.isSafeInteger(next.value),
      'registry allocation bound exhausted',
    )
    const rowBase = {
      key,
      memberKey: member.key,
      originKind: member.lineage.kind,
      originKey: member.lineage.key,
      sourceRowKey: source ?? null,
      mapId: before?.row.mapId ?? binding.entity.map?.id ?? this.#live().mapRows[0]![0],
      type: binding.base.type,
      typeId: nativeType(binding.base.type),
      prototypeId: binding.base.prototype,
      active: member.active,
      incarnation,
      handle: h,
    }
    const original = source
      ? (this.#joinedFrame
          ? reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
              reviewOriginalRuntimeInitialRow(
                this.#live().sourceRows!,
                source,
                binding.entity as unknown as AuthorityEntity,
              ),
            )
          : reviewOriginalRuntimeInitialRow(
              this.#live().sourceRows!,
              source,
              binding.entity as unknown as AuthorityEntity,
            )
        ).rawObjectId
      : undefined
    const rawObjectId = original ?? modernId(world, rowBase),
      current = same
        ? before!.current
        : this.#initialCurrent(rawObjectId, source ?? null, binding.entity as unknown as AuthorityEntity)
    return { row: Object.freeze({ ...rowBase, rawObjectId, ...current }), binding, current }
  }
  #initialCurrent(
    rawObjectId: string,
    sourceRowKey: string | null,
    actor?: AuthorityEntity,
  ): AuthorityRuntimeCurrentObjectState {
    const scope = this.#live(),
      temporaryId =
        sourceRowKey && scope.sourceHistory
          ? this.#joinedFrame
            ? reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
                readOriginalSourceHistoryTemporaryId(scope.sourceHistory!, scope.sourceRows!, sourceRowKey, actor),
              )
            : readOriginalSourceHistoryTemporaryId(scope.sourceHistory, scope.sourceRows!, sourceRowKey, actor)
          : sourceRowKey
            ? ((joinedApply(joinedMapGet, this.#staticTemporaryIds, [sourceRowKey]) as number | undefined) ?? null)
            : null
    check(temporaryId === null || sint(temporaryId), 'source TEMP_ID is outside signed32')
    return Object.freeze({
      currentObjectId: rawObjectId,
      currentIdOrigin: sourceRowKey ? 'source' : CODEC,
      temporaryId,
      modified: 0,
    })
  }
  #build(
    before: State | null,
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    members: readonly AuthorityReferenceUniverseMember[],
    world: string,
    registration?: StagedEntityRegistration,
  ): State {
    const scope = this.#live(),
      births = this.#birthBuildScope(before, registration),
      consumedBirths = new Set<string>(),
      pool = before
        ? OriginalObjectPool.fromSnapshot(births?.pool.snapshot() ?? before.snapshot.pool, { maxSlots: LIMIT })
        : new OriginalObjectPool({ initialGeneration: 1, maxSlots: LIMIT }),
      entries = new Map<string, Entry>(),
      next = { value: births?.nextIncarnation ?? before?.snapshot.nextIncarnation ?? 1 }
    for (const row of scope.sourceRows
      ? this.#joinedFrame
        ? reviewAuthorityReferenceSupplier(this.#joinedFrame.review, () =>
            readOriginalRuntimeInitialRows(scope.sourceRows!, scope.manager),
          )
        : readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager)
      : []) {
      const key = `source:${row.key}`,
        previous = before?.entries.get(key)
      if (previous) entries.set(key, previous)
      else {
        const h = this.#allocate(pool)
        const current = this.#initialCurrent(row.rawObjectId, row.key)
        entries.set(key, {
          row: Object.freeze({
            ...current,
            key,
            memberKey: null,
            originKind: 'source-metadata',
            originKey: row.key,
            sourceRowKey: row.key,
            mapId: row.mapId,
            type: row.type,
            typeId: row.typeId,
            prototypeId: row.prototypeId,
            active: true,
            incarnation: next.value++,
            handle: h,
            rawObjectId: row.rawObjectId,
          }),
          binding: null,
          current,
        })
      }
    }
    for (const member of members) {
      const key = member.lineage.sourceRowKey ? `source:${member.lineage.sourceRowKey}` : `modern:${member.key}`,
        previous = before?.entries.get(key) ?? entries.get(key)
      const reserved = births?.rows.get(member.entity.sourcePath)
      if (reserved) {
        const row = reserved.row
        check(
          !previous &&
            reserved.entity.deref() === member.entity &&
            member.active &&
            member.lineage.kind === row.originKind &&
            row.originKind === reserved.kind + '-birth' &&
            key === row.key &&
            member.key === row.memberKey &&
            member.lineage.key === row.originKey,
          'final birth lineage differs from the actual pending reservation',
        )
        entries.set(key, {
          row,
          binding: this.#binding(member, registry, registration),
          current: Object.freeze({
            currentObjectId: row.currentObjectId,
            currentIdOrigin: row.currentIdOrigin,
            temporaryId: row.temporaryId,
            modified: row.modified,
          }),
        })
        consumedBirths.add(reserved.id)
        continue
      }
      // A freshly minted source slot becomes executable without reallocating
      // the slot; its initial exact allocation reviewer supplies the grant.
      if (!before && member.lineage.sourceRowKey && previous) {
        const binding = this.#binding(member, registry, registration)
        entries.set(key, {
          row: Object.freeze({
            ...previous.row,
            memberKey: member.key,
            originKind: member.lineage.kind,
            originKey: member.lineage.key,
          }),
          binding,
          current: previous.current,
        })
      } else entries.set(key, this.#rowBinding(member, pool, world, next, previous, registration, registry))
    }
    check(
      !births || consumedBirths.size === births.rows.size,
      'final Reference universe omitted a pending birth allocation',
    )
    if (before)
      for (const [key, entry] of before.entries)
        if (!entries.has(key)) {
          check(
            !entry.row.active && entry.row.sourceRowKey === null && HISTORICAL.includes(entry.row.originKind),
            'active/source allocation was omitted',
          )
          entries.set(key, { row: entry.row, binding: null, current: entry.current })
        }
    const sourceMembers = new Set(
      members.map(member => member.lineage.sourceRowKey).filter(value => value !== undefined),
    )
    for (const row of scope.sourceRows ? readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager) : [])
      if (row.sourcePath !== null) check(sourceMembers.has(row.key), 'selected source allocation missing from roster')
    const insertions = before ? [...before.cacheInsertions] : []
    for (const entry of entries.values())
      if (
        entry.row.active &&
        (!before || before.entries.get(entry.row.key)?.row.incarnation !== entry.row.incarnation)
      ) {
        const oid = decodeOriginalObjectId(Buffer.from(entry.current.currentObjectId, 'hex'))
        if (oid.kind === 'guid' || oid.kind === 'prototype' || oid.kind === 'position')
          insertions.push(
            Object.freeze({
              key: entry.row.key,
              incarnation: entry.row.incarnation,
              rawObjectId: entry.current.currentObjectId,
              handle: entry.row.handle,
              origin: before
                ? 'modern-activation'
                : this.#certifiedCache(entry.row.sourceRowKey, entry.current.currentObjectId)
                  ? 'source-commuted'
                  : 'modern-initial',
            }),
          )
      }
    return this.#stateValue(pool, entries, registry, universe, world, next.value, insertions)
  }
  #certifiedCache(sourceRowKey: string | null, rawObjectId: string): boolean {
    const scope = this.#live(),
      row = sourceRowKey === null ? undefined : scope.sourceCache.get(sourceRowKey)
    // Certification belongs to immutable source origin, not the actor's later
    // physical map. A move does not rewrite its current ID or cached aliases.
    return (
      !!row &&
      row.rawObjectId === rawObjectId &&
      scope.sourceRows !== undefined &&
      reviewOriginalRuntimeInitialRow(scope.sourceRows, sourceRowKey!).mapId === row.mapId
    )
  }
  #stateValue(
    pool: OriginalObjectPool,
    entries: ReadonlyMap<string, Entry>,
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    world: string,
    nextIncarnation: number,
    cacheInsertions: readonly AuthorityRuntimeReferenceCacheInsertion[],
  ): State {
    check(entries.size <= LIMIT && positive(nextIncarnation), 'registry bound exceeded')
    const poolState = pool.snapshot()
    check(
      poolState.headers.every(header => header >>> 8 < poolState.nextGeneration),
      'modern reference generation domain exhausted',
    )
    entries = new Map([...entries].map(([key, entry]) => [key, { ...entry }]))
    const handles = new Map<string, Entry>(),
      actors = new Map<Entity, Entry>(),
      cache = new OriginalPermanentIdCache({ isValidHandle: h => this.#valid(state, h, true) })
    let activeActorCount = 0
    for (const entry of entries.values()) {
      const handle = entry.row.handle
      check(pool.isValidHandle(handle), 'row handle missing or duplicated')
      const key = handleKey(handle)
      check(!handles.has(key), 'row handle missing or duplicated')
      handles.set(key, entry)
      if (!types.isProxy(handle) && allocationHandleFrozen(handle)) this.#installedHandleKeys.set(handle, key)
      if (entry.binding) {
        check(!actors.has(entry.binding.entity), 'duplicate execution allocation')
        actors.set(entry.binding.entity, entry)
        if (entry.row.active) activeActorCount++
      }
    }
    const state: State = {
      pool,
      entries,
      handles,
      actors,
      activeActorCount,
      cache,
      cacheEntries: new Map(),
      cacheOrdered: null,
      cacheInsertions: Object.freeze([...cacheInsertions]),
      registry,
      universe,
      snapshot: Object.freeze({
        format: 'openarcanum-authority-runtime-references',
        version: 2,
        profile: PROFILE,
        codec: CODEC,
        identity: this.identity,
        namespace: world,
        nextIncarnation,
        pool: poolState,
      }),
    }
    check(cacheInsertions.length <= LIMIT, 'cache insertion journal bound exceeded')
    const keys = new Map<string, AuthorityRuntimeReferenceCacheInsertion>(),
      applied: AuthorityRuntimeReferenceCacheInsertion[] = []
    for (const insertion of cacheInsertions) {
      const fingerprint = cacheKey(insertion.rawObjectId),
        equal = keys.get(fingerprint)
      if (equal && handleKey(equal.handle) !== handleKey(insertion.handle)) {
        const a = entries.get(equal.key),
          b = entries.get(insertion.key),
          oid = decodeOriginalObjectId(Buffer.from(insertion.rawObjectId, 'hex'))
        if (oid.kind === 'prototype' && a?.row.sourceRowKey && b?.row.sourceRowKey) {
          const source = this.#live().sourceRows!,
            x = reviewOriginalRuntimeInitialRow(source, a.row.sourceRowKey),
            y = reviewOriginalRuntimeInitialRow(source, b.row.sourceRowKey)
          check(
            x.kind === 'prototype' &&
              y.kind === 'prototype' &&
              x.prototypeId === y.prototypeId &&
              x.sourceSha256 === y.sourceSha256,
            'conflicting global prototype cache identity',
          )
          continue
        }
        check(equal.key === insertion.key, 'ambiguous global permanent ID')
      }
      this.#cacheSet(state, insertion.rawObjectId, insertion.handle)
      applied.push(insertion)
      keys.set(fingerprint, insertion)
    }
    state.cacheInsertions = Object.freeze(applied)
    this.#assertCacheCoverage(state)
    check(
      poolState.liveCount === entries.size && pool.walk().length === entries.size,
      'pool does not exactly cover registry rows',
    )
    if (!this.#joinedFrame && readOwnedRegistryGenerationMetadata(registry)) {
      state.cacheEntries = copyOwnedRegistryGeneration(state.cacheEntries)
    }
    return state
  }
  #samePrototype(a: Entry, b: Entry): boolean {
    if (a.binding || b.binding || !a.row.sourceRowKey || !b.row.sourceRowKey) return false
    const source = this.#live().sourceRows!,
      x = reviewOriginalRuntimeInitialRow(source, a.row.sourceRowKey),
      y = reviewOriginalRuntimeInitialRow(source, b.row.sourceRowKey)
    return (
      x.kind === 'prototype' &&
      y.kind === 'prototype' &&
      x.prototypeId === y.prototypeId &&
      x.sourceSha256 === y.sourceSha256
    )
  }
  #assertCacheCoverage(state: State, reuseIdentities = false, profileReuse = false): void {
    let memo: CacheCoverageMemo | undefined
    if (reuseIdentities) {
      memo = joinedApply(joinedWeakGet, this.#cacheCoverageMemos, [state]) as CacheCoverageMemo | undefined
      if (!memo) {
        // Native array construction defines every indexed slot as own DATA.
        // Occupancy within one State is bounded by its allocation table.
        const length = joinedApply(joinedMapSize, state.entries, []) as number
        const rows = joinedApply(cacheMemoArrayFrom, joinedLexical.Array, [
          { __proto__: null, length },
          () => undefined,
        ]) as (CacheIdentity | undefined)[]
        memo = { rows, busy: false }
        joinedApply(joinedWeakSet, this.#cacheCoverageMemos, [state, memo])
      }
      // A cache provider may invoke another review. It gets its own live
      // traversal and cannot edit the outer review's ordered scratch rows.
      if (memo.busy) memo = undefined
      else memo.busy = true
    }
    try {
      this.#reviewCacheCoverage(state, reuseIdentities, memo?.rows, profileReuse)
    } finally {
      if (memo) memo.busy = false
    }
  }
  #reviewCacheCoverage(
    state: State,
    reuseIdentities: boolean,
    rows: (CacheIdentity | undefined)[] | undefined,
    profileReuse: boolean,
  ): void {
    // The handle index is built from these same private rows and is never
    // edited. An exact issued handle needs no second index lookup. Aliases
    // and replaced readers still go through the live target lookup.
    const canUseExactHandle = () =>
      revisionMethodIs(state.handles, 'get', joinedMapGet) &&
      revisionMethodIs(state.pool, 'isValidHandle', populationPoolValid) &&
      (readOwnedRegistryGenerationMetadata(state.cacheEntries) !== null ||
        revisionMethodIs(state.cacheEntries, 'get', joinedMapGet))
    let direct = reuseIdentities && canUseExactHandle()
    const cacheAtStart = state.cacheEntries,
      stamp = direct ? readOwnedRegistryGenerationMetadata(cacheAtStart)?.stamp : undefined
    let index = 0,
      reused = 0
    for (const entry of state.entries.values())
      if (entry.row.active) {
        const raw = entry.current.currentObjectId,
          ordinal = index++
        let identity = rows && ordinal < rows.length ? rows[ordinal] : undefined
        if (identity?.entry !== entry || identity.raw !== raw) {
          const bytes = Buffer.from(raw, 'hex'),
            { kind } = decodeOriginalObjectId(bytes)
          identity = {
            entry,
            raw,
            key: kind === 'guid' || kind === 'position' || kind === 'prototype' ? cacheKeyFromBytes(bytes) : null,
            prototype: kind === 'prototype',
            exactCache: undefined,
            exactHandle: undefined,
          }
          if (rows && ordinal < rows.length) rows[ordinal] = identity
        }
        if (identity.key === null) continue
        const expected = entry.row.handle
        // Only reuse the exact immutable mapping. A live pool slot can still
        // expire. Current-ID writes and generation replacement are reobserved.
        if (
          direct &&
          stamp &&
          identity.exactCache === stamp &&
          identity.exactHandle === expected &&
          state.cacheEntries === cacheAtStart
        ) {
          check(state.pool.isValidHandle(expected), 'active current ID is missing its exact cache mapping')
          reused++
          continue
        }
        const liveCache = state.cacheEntries,
          cacheEntry = liveCache.get(identity.key),
          cached = cacheEntry?.handle
        if (direct && cacheEntry?.immutableHandleKey !== undefined && cached === expected) {
          check(state.pool.isValidHandle(cached), 'active current ID is missing its exact cache mapping')
          if (
            stamp &&
            liveCache === cacheAtStart &&
            !joinedIsProxy(cacheEntry) &&
            allocationHandleFrozen(cacheEntry) &&
            callbackFreeMetadataOwn(cacheEntry, 'handle')?.value === expected &&
            callbackFreeMetadataOwn(cacheEntry, 'immutableHandleKey')
          ) {
            identity.exactCache = stamp
            identity.exactHandle = expected
          }
          continue
        }
        const target = cacheEntry && state.handles.get(cacheEntry.immutableHandleKey ?? handleKey(cacheEntry.handle))
        check(
          cached &&
            target &&
            target.row.active &&
            state.pool.isValidHandle(cached) &&
            ((cached.low === expected.low && cached.high === expected.high) ||
              (identity.prototype && this.#samePrototype(entry, target))),
          'active current ID is missing its exact cache mapping',
        )
        if (direct) direct = canUseExactHandle()
      }
    if (rows && rows.length > index) rows.length = index
    if (profileReuse) authorityProfile.counter('references', 'Reused exact current ID mappings', reused, 'count')
  }
  #cacheSet(state: State, rawObjectId: string, h: OriginalObjectHandle): void {
    const fingerprint = cacheKey(rawObjectId),
      before = state.cacheEntries.get(fingerprint)
    state.cache.set(Buffer.from(rawObjectId, 'hex'), h)
    // Only own, frozen words can keep their key across population audits.
    let immutableHandleKey: string | undefined
    if (!types.isProxy(h) && allocationHandleFrozen(h)) {
      const low = allocationHandleDescriptor(h, 'low'),
        high = allocationHandleDescriptor(h, 'high')
      if (
        low &&
        high &&
        joinedHasOwn(low, 'value') &&
        joinedHasOwn(high, 'value') &&
        uint(low.value) &&
        uint(high.value)
      ) {
        immutableHandleKey = `${low.value}:${high.value}`
      }
    }
    const entry = Object.freeze({ rawObjectId: before?.rawObjectId ?? rawObjectId, handle: h, immutableHandleKey })
    const cache = state.cacheEntries
    if (readOwnedRegistryGenerationMetadata(cache)) {
      state.cacheEntries = copyOwnedRegistryGeneration(cache, [fingerprint, entry])
    } else {
      ;(cache as Map<string, CacheEntry>).set(fingerprint, entry)
    }
    state.cacheOrdered = null
  }
  #installBindings(state: State, strictMaps = false, candidate?: Candidate): State {
    const scope = this.#live(),
      entries = new Map<string, Entry>()
    if (!candidate || !this.#reviewInstallBindings(candidate, scope, state, entries, strictMaps))
      for (const [key, entry] of state.entries) {
        const b = entry.binding
        if (!b) {
          entries.set(key, entry)
          continue
        }
        this.#checkBinding(b, true)
        check(
          (this.#joinedFrame
            ? this.#joinedMapValue(scope.manager.entities, b.id)
            : scope.manager.entities.get(b.id)) === b.entity &&
            b.entity.map &&
            (this.#joinedFrame
              ? this.#joinedMapValue(scope.maps, b.entity.map.id!)
              : scope.maps.get(b.entity.map.id!)) === b.entity.map,
          'final execution map or registration missing',
        )
        check(!strictMaps || entry.row.mapId === b.entity.map.id, 'restored physical map differs from saved registry')
        b.lease ??= this.#joinedFrame
          ? callAuthorityReferenceSupplier<EntityAllocationLease>(
              this.#joinedFrame.review,
              scope.manager,
              'captureEntityAllocation',
              [b.entity],
            )
          : scope.manager.captureEntityAllocation(b.entity)
        entries.set(key, {
          row: Object.freeze({ ...entry.row, mapId: b.entity.map.id! }),
          binding: b,
          current: entry.current,
        })
      }
    return this.#stateValue(
      state.pool,
      entries,
      state.registry,
      state.universe,
      state.snapshot.namespace,
      state.snapshot.nextIncarnation,
      state.cacheInsertions,
    )
  }
  #valid(
    state: State,
    value: OriginalObjectHandle,
    review: boolean,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): boolean {
    if (!nonzero(value)) return true
    const entry = state.handles.get(handleKey(value))
    if (!entry || !entry.row.active || !state.pool.isValidHandle(value)) return false
    if (entry.binding) {
      if (supplierReview) this.#checkBinding(entry.binding, review, supplierReview)
      else {
        try {
          this.#checkBinding(entry.binding, review)
        } catch {
          return false
        }
      }
    }
    return true
  }
  #current(): State {
    const scope = this.#live(),
      state = this.#state
    check(state && scope.manager.entities === state.registry, 'current registry was superseded')
    return state
  }
  /** Changes on allocation installation and undo, even when the table is restored. */
  get allocationEpoch(): number {
    return this.#epoch
  }

  /** Opaque allocation-table revision. Current-ID getter writes do not replace
   * the allocation table; callers cannot inspect or mutate private state. */
  allocationRevision(): object {
    if (this.#lightSeedPopulationRead?.rowEnabled) return this.#readBoundLightSeedRevision()
    joinedCheck(!this.#registrationFixedCurrentRevisionExecuting, 'fixed current revision is nonreentrant')
    const selected = this.#registrationFixedCurrentRevision ? null : this.#fixedCurrentRevisionSelection()
    return selected ? this.#reviewFixedCurrentRevision(selected) : this.#allocationRevisionBody()
  }
  /** Only the existing ordinary allocationRevision call may share its
   * immediately preceding passive Ground close. The call still executes all
   * original liveness/Source checks; this is neither a revision nor a verdict
   * cache. Active registration/light supplier paths and unknown dispatch keep
   * their original full provider boundary. */
  static canShareAllocationRevisionClose(input: unknown): boolean {
    if (!input || typeof input !== 'object' || joinedIsProxy(input) || !(#scope in input)) return false
    const self = input,
      scope = self.#scope,
      state = self.#state
    if (
      !scope ||
      !state ||
      self.#captureScopeManager === null ||
      self.#joinedFrame ||
      self.#joinedPreparing ||
      self.#registrationPreparing ||
      self.#registrationNativeMapContext ||
      self.#registrationNativeMapRead ||
      self.#registrationFixedCurrentRevision ||
      self.#registrationFixedCurrentRevisionExecuting ||
      self.#lightSeedPopulationRead ||
      joinedApply(joinedMapSize, self.#joinedUniverses, []) !== 0 ||
      joinedApply(joinedMapSize, self.#registrationUniverses, []) !== 0 ||
      !revisionMethodIs(self, 'allocationRevision', ordinaryAllocationRevision) ||
      !callbackFreeMetadataGlobals()
    )
      return false
    // The existing token must already exist, so the original read never enters
    // its lazy Object.freeze/WeakMap.set branch in this shared success path.
    const token = callbackFreeMetadataWeakMap(self.#allocationTokens, state)
    if (!token || typeof token !== 'object') return false
    const manager = callbackFreeMetadataOwn(scope, 'manager'),
      maps = callbackFreeMetadataOwn(scope, 'maps'),
      rows = callbackFreeMetadataOwn(scope, 'mapRows'),
      source = callbackFreeMetadataOwn(scope, 'sourceRows'),
      history = callbackFreeMetadataOwn(scope, 'sourceHistory')
    if (
      !manager ||
      manager.value !== self.#captureScopeManager ||
      !maps ||
      !rows ||
      !source ||
      !history ||
      history.value ||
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
    const registry =
      readOwnedRegistryProperty(manager.value, 'entities') ?? callbackFreeMetadataOwn(manager.value, 'entities')?.value
    if (!registry || callbackFreeMetadataOwn(state, 'registry')?.value !== registry) return false
    if (source.value && !isOriginalRuntimeInitialRowsMetadataCallbackFree(source.value, manager.value as Manager))
      return false
    // #live uses native every plus pair destructuring. Keep both dispatches
    // exact; inspecting DATA arrays alone would not prove their iterators.
    if (
      !revisionMethodIs(joinedArrayIteratorPrototype, 'next', joinedArrayIteratorNext) ||
      !revisionMethodIs(joinedArrayIteratorPrototype, joinedIterator, joinedIteratorIdentity) ||
      !revisionMethodIs(joinedArrayIteratorPrototype, 'return', undefined)
    )
      return false
    const count = callbackFreeMetadataArray(rows.value)
    if (count === null) return false
    for (let i = 0; i < count; i++) {
      const pair = callbackFreeMetadataOwn(rows.value, '' + i)?.value
      if (callbackFreeMetadataArray(pair) !== 2 || !revisionMethodIs(pair, joinedIterator, joinedArrayValues))
        return false
      const map = callbackFreeMetadataOwn(pair, '1')?.value
      if (!callbackFreeMetadataOwn(pair, '0') || !callbackFreeMetadataOwn(map, 'id')) return false
      const direct = callbackFreeMetadataOwn(map, 'entityManager')
      if (direct) {
        if (direct.value !== manager.value) return false
      } else {
        if (!callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager)) return false
        const world = callbackFreeMetadataOwn(map, 'world')
        if (!world || callbackFreeMetadataOwn(world.value, 'entityManager')?.value !== manager.value) return false
      }
    }
    return true
  }
  /** Identity-only read of an ALREADY minted allocation-table token. This
   * performs no #current/#live/Source/History supplier and mints no token.
   * Callers retain full allocationRevision validation after every provider;
   * only their closed synchronous body may compare this passive metadata. */
  static isAllocationTableMetadataCurrent(input: unknown, expected: unknown): boolean {
    if (
      !input ||
      typeof input !== 'object' ||
      joinedIsProxy(input) ||
      !(#scope in input) ||
      !expected ||
      typeof expected !== 'object' ||
      joinedIsProxy(expected)
    )
      return false
    const self = input,
      scope = self.#scope,
      state = self.#state,
      manager = self.#captureScopeManager
    if (
      !scope ||
      !state ||
      !manager ||
      joinedIsProxy(manager) ||
      callbackFreeMetadataOwn(scope, 'manager')?.value !== manager
    )
      return false
    const token = joinedApply(joinedWeakGet, self.#allocationTokens, [state])
    if (!token || token !== expected) return false
    const registry =
      readOwnedRegistryProperty(manager, 'entities') ?? callbackFreeMetadataOwn(manager, 'entities')?.value
    return !!registry && callbackFreeMetadataOwn(state, 'registry')?.value === registry
  }
  #allocationRevisionBody(): object {
    const state = this.#current()
    let token = this.#allocationTokens.get(state)
    if (!token) {
      token = Object.freeze({})
      this.#allocationTokens.set(state, token)
    }
    return token
  }
  /** Lifetime-reviewed allocation metadata, including inert future history.
   * Only resolve() grants active execution; this reader never initializes IDs. */
  allocationRow(input: OriginalObjectHandle): AuthorityRuntimeReferenceCandidateRow | null {
    return this.#allocationRow(input)
  }
  static isOrdinaryGroundAllocationReader(owner: AuthorityRuntimeReferences, reader: unknown): boolean {
    if (
      !(#scope in owner) ||
      !owner.#scope ||
      reader !== populationAllocationRow ||
      owner.#joinedFrame ||
      owner.#joinedPreparing ||
      owner.#registrationPreparing ||
      owner.#routeNativePrefix
    )
      return false
    const pool = owner.#state?.pool
    return (
      !!pool &&
      !(joinedIsProxy(pool) || joinedOwn(pool, 'isValidHandle')) &&
      joinedProto(pool) === OriginalObjectPool.prototype &&
      joinedOwn(OriginalObjectPool.prototype, 'isValidHandle')?.value === populationPoolValid
    )
  }
  /** Same metadata review by the actual retained entity identity. An inactive
   * future allocation remains inspectable without becoming executable. */
  allocationFor(entity: AuthorityEntity): AuthorityRuntimeReferenceCandidateRow | null {
    const state = this.#current(),
      entry = state.actors.get(entity as unknown as Entity)
    return entry ? this.#allocationRow(entry.row.handle) : null
  }

  static isOrdinaryRoutePrefixOwner(value: unknown): boolean {
    return value !== null && (typeof value === 'object' || typeof value === 'function') && #scope in value
  }

  /** One ordinary CURRENT route prefix only. This is distinct from prepared
   * registration operations; the actual original readers execute unchanged. */
  #routePrefixSelection(
    operation: AuthoritySourceGroundRoutePrefixOperation,
    metadata: AuthoritySourceGroundRoutePrefixMetadata,
  ): RouteNativePrefixSelection | null {
    try {
      if (
        !routePrefixEnvironmentCurrent() ||
        !joinedCurrentParserDispatch() ||
        !joinedFixedIteratorDispatch() ||
        !joinedManagerProxyMatches(joinedIsProxy)
      )
        return null
      const scope = this.#scope,
        state = this.#state
      if (
        !scope ||
        !state ||
        this.#joinedFrame ||
        this.#joinedPreparing ||
        this.#registrationPreparing ||
        this.#joinedSupplierDepth !== 0 ||
        joinedApply(joinedMapSize, this.#joinedUniverses, []) !== 0 ||
        joinedApply(joinedMapSize, this.#registrationUniverses, []) !== 0
      )
        return null
      const manager = joinedValue(scope, 'manager') as Manager,
        registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
        actor = joinedValue(metadata, 'actor') as Entity,
        input = joinedValue(metadata, 'handle') as OriginalObjectHandle,
        lease = joinedValue(metadata, 'lease') as EntityAllocationLease
      if (
        joinedValue(metadata, 'references') !== this ||
        joinedValue(metadata, 'manager') !== manager ||
        manager !== this.#captureScopeManager ||
        !joinedManagerRegistryIs(manager, registry) ||
        !joinedRegistryDispatch(registry) ||
        joinedDataLookup(this, 'allocationRow') !== populationAllocationRow
      )
        return null
      // Scope can escape as an old currentMap receiver; every slot must remain own DATA.
      const sourceCache = joinedValue(scope, 'sourceCache'),
        currentMap = joinedValue(scope, 'currentMap')
      const engine = joinedValue(manager, 'gameEngine'),
        options = joinedValue(engine, 'options'),
        systems = joinedValue(manager, 'systems'),
        maps = joinedValue(scope, 'maps'),
        mapRows = joinedValue(scope, 'mapRows')
      if (
        joinedValue(options, 'headless') !== true ||
        !callbackFreeMetadataMap(systems, false) ||
        !callbackFreeMetadataMap(maps, true)
      )
        return null
      const count = callbackFreeMetadataArray(mapRows)
      if (count === null) return null
      for (let index = 0; index < count; index++) {
        const pair = joinedValue(mapRows, '' + index)
        if (
          !pair ||
          typeof pair !== 'object' ||
          callbackFreeMetadataArray(pair) !== 2 ||
          joinedDataLookup(pair, joinedIterator) !== joinedArrayValues
        )
          return null
        const map = joinedValue(pair, '1')
        if (!map || typeof map !== 'object' || joinedIsProxy(map)) return null
        const direct = joinedOwn(map, 'entityManager')
        if (direct) {
          if (!joinedHasOwn(direct, 'value')) return null
        } else if (
          !callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager) ||
          !callbackFreeMetadataOwn(joinedValue(map, 'world'), 'entityManager')
        )
          return null
        if (!callbackFreeMetadataOwn(map, 'id')) return null
      }
      const sourceRows = joinedValue(scope, 'sourceRows') as OriginalRuntimeInitialRows | undefined,
        history = joinedValue(scope, 'sourceHistory') as OriginalSourceHistory | undefined
      if (!sourceRows || !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return null
      if (history) {
        const rows = joinedValue(sourceRows, 'rows')
        if (!joinedArray(rows) || joinedIsProxy(rows)) return null
        const length = joinedValue(rows, 'length')
        if (typeof length !== 'number' || !Number.isSafeInteger(length) || length <= 0) return null
        const first = joinedValue(rows, '0'),
          key = joinedValue(first, 'key')
        if (!routePrefixHistory(history, sourceRows, manager, key)) return null
      }
      if (!input || typeof input !== 'object' || joinedIsProxy(input)) return null
      const prototype = joinedProto(input),
        keys = joinedKeys(input),
        low = joinedValue(input, 'low'),
        high = joinedValue(input, 'high')
      if (
        (prototype !== joinedCurrentObjectPrototype && prototype !== null) ||
        keys.length !== 2 ||
        !uint(low) ||
        !uint(high) ||
        (low === 0 && high === 0)
      )
        return null
      const handles = joinedValue(state, 'handles'),
        actors = joinedValue(state, 'actors')
      if (
        !joinedIsMap(handles) ||
        joinedIsProxy(handles) ||
        joinedDataLookup(handles, 'get') !== joinedMapGet ||
        !joinedIsMap(actors) ||
        joinedIsProxy(actors) ||
        joinedDataLookup(actors, 'get') !== joinedMapGet
      )
        return null
      const entry = joinedApply(joinedMapGet, handles, [low + ':' + high]) as Entry | undefined
      if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding || joinedValue(binding, 'entity') !== actor || joinedApply(joinedMapGet, actors, [actor]) !== entry)
        return null
      const row = joinedValue(entry, 'row'),
        current = joinedValue(entry, 'current')
      if (!row || typeof row !== 'object' || joinedIsProxy(row)) return null
      // These are the actual public projection fields consumed by Ground's
      // old gap check. Presence must not depend on a constructor freeze hook.
      const required = ['key', 'incarnation', 'typeId', 'prototypeId', 'active'] as const
      for (let index = 0; index < required.length; index++) {
        const field = joinedOwn(row, required[index]!)
        if (!field || !joinedHasOwn(field, 'value') || field.enumerable !== true) return null
      }
      const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
        universe = joinedValue(state, 'universe') as AuthorityReferenceUniverse,
        rowHandle = joinedValue(row, 'handle')
      if (
        !structure ||
        joinedValue(rowHandle, 'low') !== low ||
        joinedValue(rowHandle, 'high') !== high ||
        !isFixedAllocationStructureIdentityCallbackFree(structure, manager, actor) ||
        !routePrefixMember(member, universe, manager, registry) ||
        !joinedSelectedLeaseMetadata(manager, actor, lease)
      )
        return null
      const pool = joinedValue(state, 'pool') as OriginalObjectPool,
        method = joinedDataLookup(pool, 'isValidHandle')
      if (!joinedCurrentPoolValidity(pool, method, input) || !this.#currentAllocationProjectionData(entry, binding))
        return null
      return {
        operation,
        metadata,
        scope,
        state,
        entry,
        binding,
        registry,
        row,
        current,
        member,
        pool,
        low,
        high,
        manager,
        maps,
        mapRows,
        sourceRows,
        history,
        sourceCache,
        currentMap,
        handles,
        actors,
        rowHandle,
        epoch: this.#epoch,
        spatialGeneration: this.#spatialGeneration,
      }
    } catch {
      return null
    }
  }

  #routePrefixCurrent(selected: RouteNativePrefixSelection): boolean {
    if (
      selected.scope !== this.#scope ||
      selected.state !== this.#state ||
      selected.epoch !== this.#epoch ||
      selected.spatialGeneration !== this.#spatialGeneration
    )
      return false
    const fresh = this.#routePrefixSelection(selected.operation, selected.metadata)
    return (
      !!fresh &&
      fresh.metadata === selected.metadata &&
      fresh.scope === selected.scope &&
      fresh.state === selected.state &&
      fresh.entry === selected.entry &&
      fresh.binding === selected.binding &&
      fresh.registry === selected.registry &&
      fresh.handles === selected.handles &&
      fresh.actors === selected.actors &&
      fresh.rowHandle === selected.rowHandle &&
      fresh.row === selected.row &&
      fresh.current === selected.current &&
      fresh.member === selected.member &&
      fresh.pool === selected.pool &&
      fresh.low === selected.low &&
      fresh.high === selected.high &&
      fresh.manager === selected.manager &&
      fresh.maps === selected.maps &&
      fresh.mapRows === selected.mapRows &&
      fresh.sourceRows === selected.sourceRows &&
      fresh.history === selected.history &&
      fresh.sourceCache === selected.sourceCache &&
      fresh.currentMap === selected.currentMap &&
      fresh.epoch === selected.epoch &&
      fresh.spatialGeneration === selected.spatialGeneration
    )
  }
  /** Only the already-admitted synchronous body can reach this guard. The
   * original validators are read-only apart from the private projection memo.
   * No environment/topology verdict is reused across an ordinary boundary. */
  #routePrefixInteriorCurrent(selected: RouteNativePrefixSelection): boolean {
    if (
      this.#routeNativePrefix !== selected ||
      selected.scope !== this.#scope ||
      selected.state !== this.#state ||
      selected.epoch !== this.#epoch ||
      selected.spatialGeneration !== this.#spatialGeneration ||
      this.#joinedFrame ||
      this.#joinedPreparing ||
      this.#registrationPreparing ||
      this.#joinedSupplierDepth !== 0
    )
      return false
    try {
      if (
        !routePrefixSameOwn(selected.scope, 'manager', selected.manager) ||
        !routePrefixSameOwn(selected.scope, 'maps', selected.maps) ||
        !routePrefixSameOwn(selected.scope, 'mapRows', selected.mapRows) ||
        !routePrefixSameOwn(selected.scope, 'sourceRows', selected.sourceRows) ||
        !routePrefixSameOwn(selected.scope, 'sourceHistory', selected.history) ||
        !routePrefixSameOwn(selected.scope, 'sourceCache', selected.sourceCache) ||
        !routePrefixSameOwn(selected.scope, 'currentMap', selected.currentMap) ||
        !routePrefixSameOwn(selected.state, 'registry', selected.registry) ||
        !routePrefixSameOwn(selected.state, 'pool', selected.pool) ||
        !routePrefixSameOwn(selected.state, 'handles', selected.handles) ||
        !routePrefixSameOwn(selected.state, 'actors', selected.actors) ||
        !routePrefixSameOwn(selected.entry, 'binding', selected.binding) ||
        !routePrefixSameOwn(selected.entry, 'row', selected.row) ||
        !routePrefixSameOwn(selected.entry, 'current', selected.current) ||
        !routePrefixSameOwn(selected.binding, 'entity', selected.metadata.actor) ||
        !routePrefixSameOwn(selected.binding, 'member', selected.member) ||
        !routePrefixSameOwn(selected.row, 'handle', selected.rowHandle) ||
        !routePrefixSameOwn(selected.rowHandle, 'low', selected.low) ||
        !routePrefixSameOwn(selected.rowHandle, 'high', selected.high) ||
        !routePrefixSameOwn(selected.metadata.handle, 'low', selected.low) ||
        !routePrefixSameOwn(selected.metadata.handle, 'high', selected.high) ||
        joinedApply(joinedMapGet, selected.handles, [selected.low + ':' + selected.high]) !== selected.entry ||
        joinedApply(joinedMapGet, selected.actors, [selected.metadata.actor]) !== selected.entry
      )
        return false
      const registry = joinedOwn(selected.manager, 'entities')
      return registry && joinedHasOwn(registry, 'value')
        ? registry.value === selected.registry
        : routePrefixOwnedRegistry(selected.manager, 'entities') === selected.registry
    } catch {
      return false
    }
  }
  assertBoundRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation): void {
    const selected = this.#routeNativePrefix
    joinedCheck(selected && selected.operation === operation, 'ordinary Route prefix is foreign, expired or superseded')
    joinedCheck(this.#routePrefixInteriorCurrent(selected), 'ordinary Route prefix admission changed')
  }
  revokeBoundRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation): void {
    if (this.#routeNativePrefix?.operation === operation) this.#routeNativePrefix = null
  }
  reviewRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation): void {
    const metadata = routePrefixMetadata(operation),
      selected = !this.#routeNativePrefix && metadata ? this.#routePrefixSelection(operation, metadata) : null
    if (!selected) {
      routePrefixPerform(operation, false)
      return
    }
    this.#routeNativePrefix = selected
    let failed = false,
      fault: unknown
    try {
      try {
        routePrefixPerform(operation, true)
      } catch (error) {
        failed = true
        fault = error
      }
      // Revoke even when the performer itself refuses before its own cleanup.
      // Ground also revokes before every ordinary passive-pose closing recipe.
      if (this.#routeNativePrefix === selected) this.#routeNativePrefix = null
      // Both permissions are off. Ground's canonical DATA and Ref's full
      // fresh admission are independent exits, including after a body fault.
      try {
        joinedCheck(
          routePrefixMetadata(operation) === selected.metadata,
          'ordinary Route prefix Ground metadata changed',
        )
      } catch (error) {
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        joinedCheck(this.#routePrefixCurrent(selected), 'ordinary Route prefix changed its current owner')
      } catch (error) {
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
    } finally {
      if (this.#routeNativePrefix === selected) this.#routeNativePrefix = null
    }
  }

  #allocationRow(input: OriginalObjectHandle): AuthorityRuntimeReferenceCandidateRow | null {
    joinedCheck(
      !this.#registrationFixedCurrentAllocationExecuting && !this.#registrationFixedSelectedAllocationExecuting,
      'fixed current allocation is nonreentrant',
    )
    // A generic fallback may perform old nested reads; only a fresh top-level
    // operation schedules this exact owner request. No protocol warmup needed.
    const selected = this.#registrationFixedCurrentAllocation ? null : this.#fixedCurrentAllocationSelection(input)
    return selected ? this.#reviewFixedCurrentAllocation(input, selected) : this.#allocationRowBody(input)
  }
  #allocationRowBody(
    input: OriginalObjectHandle,
    ground?: GroundPopulationReview,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const state = this.#current()
    if (ground)
      check(state === ground.state && this.#epoch === ground.epoch, 'Ground allocation population was superseded')
    // Only handles from an admitted reference table can reuse their words.
    // The current table, pool generation and binding are still reviewed below.
    const installedKey =
      !this.#joinedFrame && !this.#routeNativePrefix ? this.#installedHandleKeys.get(input) : undefined
    const installed = installedKey === undefined ? undefined : state.handles.get(installedKey)
    const useInstalled =
      installed !== undefined &&
      installed.row.handle === input &&
      allocationHandleDescriptor(Object, 'freeze')?.value === allocationHandleFreeze
    const h = useInstalled ? input : handle(input),
      entry = useInstalled ? installed : state.handles.get(handleKey(h))
    if (!nonzero(h) || !entry || !state.pool.isValidHandle(h)) return null
    if (entry.binding) {
      this.#checkBinding(entry.binding, true, undefined, ground?.state.registry)
      if (ground) {
        check(state.actors.get(entry.binding.entity) === entry, 'Ground row differs from the installed actor table')
        ground.reviewed.add(entry)
      }
    }
    // Memoize immutable projection only, AFTER every live allocation review.
    // Current-ID writes replace current; universe changes replace Entry.
    const previous = this.#allocationRowProjections.get(entry)
    if (previous?.row === entry.row && previous.current === entry.current) return previous.value
    const value = Object.freeze({
      row: Object.freeze({ ...entry.row, ...entry.current }),
      actor: entry.binding ? (entry.binding.entity as unknown as AuthorityEntity) : null,
    })
    this.#allocationRowProjections.set(entry, { row: entry.row, current: entry.current, value })
    return value
  }
  #reviewCurrentPopulation(work?: PopulationReview): State {
    const state = this.#current(),
      scope = this.#scope!
    const rosterSpan = work ? authorityProfile.begin('references', 'Review Universe roster') : undefined
    let retained: RetainedPopulationRoster | undefined
    try {
      if (
        work &&
        !this.#joinedFrame &&
        !this.#registrationNativeMapContext &&
        readOwnedRegistryProperty(scope.manager, 'entities') === state.registry
      ) {
        if (
          work.roster &&
          reviewRetainedAuthorityReferenceRoster(
            state.universe,
            scope.manager,
            state.registry,
            scope.maps,
            scope.sourceRows,
            work.roster.members,
          )
        ) {
          retained = work.roster
        } else {
          const members = this.#members(state.universe, state.registry)
          if (
            !work.roster &&
            hasCommittedAuthorityReferenceRoster(
              state.universe,
              scope.manager,
              state.registry,
              scope.maps,
              scope.sourceRows,
            )
          ) {
            const roster: RetainedAuthorityReferenceMember[] = [],
              late: RetainedPopulationCheck[] = []
            let fixedIds = 0
            for (const member of members) {
              const entity = new WeakRef(member.entity),
                { sourceRowKey } = member.lineage
              roster.push(
                Object.freeze({
                  entity,
                  key: member.key,
                  active: member.active,
                  kind: member.lineage.kind,
                  lineageKey: member.lineage.key,
                  sourceRowKey,
                }),
              )
              // The admitted fixed structure locks the ID slot. The owned
              // registry's exact generation locks its membership. Source lease
              // and map checks are still live, even for these fixed allocations.
              const checkId = !state.actors.get(member.entity)?.binding?.structure
              if (!checkId) fixedIds++
              if (checkId || sourceRowKey !== undefined) late.push(Object.freeze({ entity, checkId, sourceRowKey }))
            }
            work.roster = Object.freeze({ members: Object.freeze(roster), late: Object.freeze(late), fixedIds })
          }
        }
      } else this.#members(state.universe, state.registry)
    } finally {
      authorityProfile.end(rosterSpan)
    }
    if (retained) {
      authorityProfile.counter('references', 'Skipped late registry lookups', retained.fixedIds, 'count')
      authorityProfile.counter(
        'references',
        'Skipped late roster rows',
        retained.members.length - retained.late.length,
        'count',
      )
      const { manager, sourceRows } = scope
      let reviewSource: ReturnType<typeof bindOriginalRuntimeInitialRowReview> | undefined
      let reusedSourceOwners = 0
      const tailSpan = authorityProfile.begin('references', 'Review retained roster changes')
      try {
        // Preserve the review order. Later suppliers can change an earlier
        // mutable ID, map relationship or Source allocation after its read.
        const rows = retained.late
        for (let index = 0; index < rows.length; index++) {
          const row = rows[index]!,
            entity = row.entity.deref()
          check(
            entity && (!row.checkId || state.registry.get(entity.id) === entity),
            'retained roster membership changed',
          )
          if (row.sourceRowKey !== undefined) {
            check(sourceRows, 'retained initial Source rows expired')
            if (row.checkId) {
              reviewOriginalRuntimeInitialRow(sourceRows, row.sourceRowKey, entity as unknown as AuthorityEntity)
            } else {
              reviewSource ??= bindOriginalRuntimeInitialRowReview(sourceRows, manager)
              reviewSource(row.sourceRowKey, entity as unknown as AuthorityEntity)
              reusedSourceOwners++
            }
          }
        }
      } finally {
        authorityProfile.end(tailSpan)
      }
      authorityProfile.counter(
        'references',
        'Reused late Source owner bindings',
        Math.max(0, reusedSourceOwners - 1),
        'count',
      )
    }
    const cacheSpan = work ? authorityProfile.begin('references', 'Review current ID cache') : undefined
    try {
      this.#assertCacheCoverage(state, !this.#joinedFrame, !!work)
    } finally {
      authorityProfile.end(cacheSpan)
    }
    return state
  }
  /** Complete fresh membership, lineage and current-cache review, without a
   * detached snapshot projection. No approval is retained between calls. */
  assertCurrentAllocationPopulation(): void {
    this.#reviewCurrentPopulation()
  }

  /** A retained Ground scan can supply all live member reviews
   * for this invocation. Registry and cache checks remain independent. */
  reviewRetainedGroundPopulation(audit: (read: AllocationRowReader) => void): boolean {
    const scope = this.#scope,
      state = this.#state
    if (!scope || !state || this.#populationBusy || this.#registrationNativeMapContext) return false
    const { manager, maps, sourceRows } = scope,
      registry = state.registry
    try {
      if (
        readOwnedRegistryProperty(manager, 'entities') !== registry ||
        !AuthorityRuntimeReferences.isOrdinaryGroundAllocationReader(this, joinedDataLookup(this, 'allocationRow')) ||
        joinedDataLookup(this, 'assertCurrentAllocationPopulation') !== populationCurrentAllocationReview ||
        !hasCommittedAuthorityReferenceRoster(state.universe, manager, registry, maps, sourceRows)
      )
        return false
    } catch {
      return false
    }

    const review: GroundPopulationReview = { state, epoch: this.#epoch, reviewed: new Set() }
    check(state.actors.size === registry.size, 'Ground allocation population differs from the sealed roster')
    let read: AllocationRowReader | null = handle => {
      check(
        this.allocationRow === populationAllocationRow &&
          !this.#joinedFrame &&
          !this.#registrationNativeMapContext &&
          !this.#routeNativePrefix,
        'Ground allocation reader changed during population review',
      )
      return this.#allocationRowBody(handle, review)
    }
    this.#populationBusy = true
    try {
      check(this.#current() === state, 'Ground allocation population was superseded')
      assertAuthorityReferenceUniversePopulationTail(state.universe, manager, registry)
      this.#assertCacheCoverage(state, true)
      audit(handle => {
        check(read, 'Ground allocation review is closed')
        return read(handle)
      })
      check(review.reviewed.size === state.actors.size, 'Ground audit did not review the complete actor population')
      this.#live()
      assertAuthorityReferenceUniversePopulationTail(state.universe, manager, registry)
      check(
        this.#scope === scope &&
          this.#state === state &&
          this.#epoch === review.epoch &&
          scope.manager === manager &&
          scope.maps === maps &&
          scope.sourceRows === sourceRows &&
          readOwnedRegistryProperty(manager, 'entities') === registry,
        'Ground allocation population was superseded',
      )
      return true
    } finally {
      read = null
      this.#populationBusy = false
    }
  }

  #markPlanningRewind(candidate: Candidate, phase: ReferencePlanningRewind['phase']): void {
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
    old: AuthorityRuntimeReferencePlanningPopulation,
    prepared: PreparedRuntimeReferences,
  ): AuthorityRuntimeReferencePlanningRewind {
    planningPopulationAssert.call(this, old)
    const join =
        prepared && typeof prepared === 'object'
          ? (planningWeakGet.call(planningPreparedReferences, prepared) as
              | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
              | undefined)
          : undefined,
      candidate =
        join && planningDeref.call(join.owner) === this
          ? (planningMapGet.call(this.#pending, join.token) as Candidate | undefined)
          : undefined,
      image = planningWeakGet.call(this.#planningPopulations, old) as PlanningPopulation | undefined
    check(
      candidate &&
        image &&
        !candidate.applied &&
        !candidate.published &&
        candidate.before === planningDeref.call(image.state) &&
        candidate.baselineEpoch === image.epoch &&
        this.#state === candidate.before &&
        this.#epoch === candidate.baselineEpoch,
      'planning rewind requires exact genuine prepared reference prefix',
    )
    const cap: AuthorityRuntimeReferencePlanningRewind = Object.freeze({
        profile: 'authority-runtime-reference-planning-rewind-v1',
        version: 1,
      }),
      binding: ReferencePlanningRewind = {
        old,
        before: new WeakRef(candidate.before),
        beforeEpoch: candidate.baselineEpoch,
        allocations: candidate.allocations,
        phase: 'prepared',
        appliedEpoch: -1,
        rollbackEpoch: -1,
      }
    candidate.planningRewinds ??= new Set()
    candidate.planningRewinds.add(binding)
    planningWeakSet.call(this.#planningRewinds, cap, binding)
    return cap
  }
  assertPlanningRewindCandidate(
    receipt: AuthorityRuntimeReferencePlanningRewind,
    old: AuthorityRuntimeReferencePlanningPopulation,
    allocations?: AuthorityRuntimeReferenceCandidate,
  ): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this.#planningRewinds, receipt) as ReferencePlanningRewind | undefined)
        : undefined
    check(
      binding &&
        binding.phase === 'prepared' &&
        binding.old === old &&
        (!allocations || binding.allocations === allocations) &&
        planningDeref.call(binding.before) === this.#state &&
        binding.beforeEpoch === this.#epoch,
      'planning reference rewind candidate is foreign or no longer prepared',
    )
    planningPopulationAssert.call(this, old)
  }
  rebasePlanningAfterRewind(
    receipt: AuthorityRuntimeReferencePlanningRewind,
  ): AuthorityRuntimeReferencePlanningPopulation {
    const binding =
        receipt && typeof receipt === 'object'
          ? (planningWeakGet.call(this.#planningRewinds, receipt) as ReferencePlanningRewind | undefined)
          : undefined,
      { scope, state } = this.#planningLive(true),
      image = binding
        ? (planningWeakGet.call(this.#planningPopulations, binding.old) as PlanningPopulation | undefined)
        : undefined
    check(
      binding &&
        image &&
        binding.phase === 'rolled-back' &&
        binding.rollbackEpoch === this.#epoch &&
        planningDeref.call(binding.before) === state &&
        planningDeref.call(image.state) === state &&
        planningDeref.call(image.scope) === scope &&
        image.epoch === binding.beforeEpoch,
      'planning reference rebase requires its actual completed rollback epoch',
    )
    // All original DATA/source/allocation dependencies must have returned.
    // Only the exact monotonic owner epoch is renewed by this genuine receipt.
    this.#assertPlanningPopulationData(image, scope, state)
    const next: AuthorityRuntimeReferencePlanningPopulation = Object.freeze({
      profile: 'authority-runtime-reference-planning-population-v1',
      version: 1,
    })
    planningWeakSet.call(this.#planningPopulations, next, {
      ...image,
      spatialLive: true,
      spatialGeneration: this.#spatialGeneration,
      epoch: this.#epoch,
    })
    image.spatialLive = false
    planningWeakDelete.call(this.#planningPopulations, binding.old)
    this.#planningOpen.delete(binding.old)
    this.#planningOpen.add(next)
    binding.next = next
    binding.phase = 'rebased'
    return next
  }
  assertPlanningRewindJoin(
    receipt: AuthorityRuntimeReferencePlanningRewind,
    old: AuthorityRuntimeReferencePlanningPopulation,
    next: AuthorityRuntimeReferencePlanningPopulation,
    allocations?: AuthorityRuntimeReferenceCandidate,
  ): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this.#planningRewinds, receipt) as ReferencePlanningRewind | undefined)
        : undefined
    check(
      binding &&
        binding.phase === 'rebased' &&
        binding.old === old &&
        binding.next === next &&
        (!allocations || binding.allocations === allocations) &&
        binding.rollbackEpoch === this.#epoch &&
        planningDeref.call(binding.before) === this.#state,
      'planning reference rewind join is foreign or superseded',
    )
    planningPopulationAssert.call(this, next)
  }
  disposePlanningRewind(receipt: AuthorityRuntimeReferencePlanningRewind): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this.#planningRewinds, receipt) as ReferencePlanningRewind | undefined)
        : undefined
    if (!binding) return
    binding.phase = 'disposed'
    planningWeakDelete.call(this.#planningRewinds, receipt)
  }

  #planningLive(capture = false): { scope: Scope; state: State } {
    const scope = this.#scope,
      state = this.#state
    check(
      scope &&
        state &&
        (!capture || planningApply(planningMapSize, this.#pending, []) === 0) &&
        !this.#populationBusy &&
        !this.#objectIdBusy &&
        !this.#nativeLookupBusy,
      'planning population requires quiescent current references',
    )
    return { scope, state }
  }
  #spatialParent(population: AuthorityRuntimeReferencePlanningPopulation): {
    scope: Scope
    state: State
    parent: PlanningPopulation
  } {
    const scope = this.#scope,
      state = this.#state,
      parent =
        population && typeof population === 'object'
          ? (spatialApply(spatialWeakGet, this.#planningPopulations, [population]) as PlanningPopulation | undefined)
          : undefined
    check(
      scope &&
        state &&
        parent &&
        parent.spatialLive &&
        spatialApply(spatialDeref, parent.scope, []) === scope &&
        spatialApply(spatialDeref, parent.state, []) === state &&
        spatialApply(spatialDeref, parent.manager, []) === scope.manager &&
        spatialApply(spatialDeref, parent.registry, []) === state.registry &&
        parent.spatialGeneration === this.#spatialGeneration,
      'spatial view parent population is foreign, disposed or superseded',
    )
    return { scope, state, parent }
  }
  captureSpatialView(
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    population: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthorityRuntimeReferenceSpatialView {
    const { scope, state, parent } = this.#spatialParent(population)
    check(
      scope.manager === manager &&
        scope.maps === maps &&
        spatialApply(spatialMapSize, this.#pending, []) === 0 &&
        !this.#populationBusy &&
        !this.#objectIdBusy &&
        !this.#nativeLookupBusy &&
        spatialSafeInteger(this.#spatialGeneration),
      'spatial view requires its exact quiescent manager/maps tuple',
    )
    const count = parent.value.rows.length,
      members = new SpatialArray<AuthorityRuntimeReferenceSpatialMember>(count),
      allocations = new SpatialArray<EntitySpatialAllocationStamp | null>(count),
      byHandle = new SpatialMap<string, number>()
    let complete = 0
    try {
      for (let i = 0; i < count; i++) {
        const seed = parent.value.rows[i]!,
          row = seed.row,
          actor = seed.actorIndex === null ? null : parent.value.actors[seed.actorIndex]!
        check(actor === null || spatialApply(spatialDeref, actor, []), 'spatial seed allocation expired')
        const allocation =
          actor === null
            ? null
            : captureManagerSpatialAllocation(manager, spatialApply(spatialDeref, actor, []) as Entity)
        spatialCell(allocations, i, allocation)
        complete = i + 1
        const projection: AuthorityRuntimeReferenceSpatialRow = spatialFreeze({
          key: row.key,
          memberKey: row.memberKey,
          originKind: row.originKind,
          originKey: row.originKey,
          sourceRowKey: row.sourceRowKey,
          mapId: row.mapId,
          type: row.type,
          typeId: row.typeId,
          prototypeId: row.prototypeId,
          active: row.active,
          incarnation: row.incarnation,
          handle: spatialFreeze({ low: row.handle.low, high: row.handle.high }),
          rawObjectId: row.rawObjectId,
        })
        spatialCell(members, i, spatialFreeze({ row: projection, actor }))
        spatialApply(spatialMapSet, byHandle, [`${row.handle.low}:${row.handle.high}`, i])
      }
      let allocationRevision = spatialApply(spatialWeakGet, this.#allocationTokens, [state]) as object | undefined
      if (!allocationRevision) {
        allocationRevision = {}
        spatialApply(spatialWeakSet, this.#allocationTokens, [state, allocationRevision])
      }
      const value: AuthorityRuntimeReferenceSpatialSnapshot = spatialFreeze({
          generation: this.#spatialGeneration,
          allocationRevision,
          rows: spatialFreeze(members),
        }),
        cap: AuthorityRuntimeReferenceSpatialView = spatialFreeze({
          profile: 'authority-runtime-reference-spatial-view-v1',
          version: 1,
        })
      spatialApply(spatialWeakSet, this.#spatialViews, [
        cap,
        {
          scope: new SpatialWeakRef(scope),
          state: new SpatialWeakRef(state),
          parent: population,
          parentRecord: parent,
          generation: this.#spatialGeneration,
          value,
          byHandle,
          allocations: spatialFreeze(allocations),
        } satisfies SpatialView,
      ])
      return cap
    } catch (error) {
      for (let i = 0; i < complete; i++) {
        const stamp = allocations[i]
        if (stamp) disposeManagerSpatialAllocation(manager, stamp)
      }
      throw error
    }
  }
  #spatialView(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): SpatialView {
    const saved =
      view && typeof view === 'object'
        ? (spatialApply(spatialWeakGet, this.#spatialViews, [view]) as SpatialView | undefined)
        : undefined
    check(saved, 'spatial view is foreign or disposed')
    const { scope, state, parent } = this.#spatialParent(saved.parent)
    check(
      scope.manager === manager &&
        scope.maps === maps &&
        (expectedPopulation === undefined || expectedPopulation === saved.parent) &&
        parent === saved.parentRecord &&
        spatialApply(spatialDeref, saved.scope, []) === scope &&
        spatialApply(spatialDeref, saved.state, []) === state &&
        saved.generation === this.#spatialGeneration,
      'spatial view allocation generation or owner tuple changed',
    )
    return saved
  }
  assertSpatialView(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): void {
    this.#spatialView(view, manager, maps, expectedPopulation)
  }
  readSpatialSnapshot(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
  ): AuthorityRuntimeReferenceSpatialSnapshot {
    return this.#spatialView(view, manager, maps).value
  }
  readSpatialMember(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    handle: OriginalObjectHandle,
  ): AuthorityRuntimeReferenceSpatialMember | null {
    const saved = this.#spatialView(view, manager, maps),
      index = spatialApply(spatialMapGet, saved.byHandle, [spatialHandleKey(handle)]) as number | undefined
    if (index === undefined) return null
    const member = saved.value.rows[index]!,
      stamp = saved.allocations[index]
    if (member.actor !== null) {
      const actor = spatialApply(spatialDeref, member.actor, []) as Entity | undefined
      check(actor && stamp, 'spatial member allocation expired')
      assertManagerSpatialAllocation(manager, stamp, actor)
    }
    return member
  }
  disposeSpatialView(view: AuthorityRuntimeReferenceSpatialView): void {
    const saved =
      view && typeof view === 'object'
        ? (spatialApply(spatialWeakGet, this.#spatialViews, [view]) as SpatialView | undefined)
        : undefined
    if (!saved) return
    spatialApply(spatialWeakDelete, this.#spatialViews, [view])
    const scope = spatialApply(spatialDeref, saved.scope, []) as Scope | undefined
    if (scope)
      for (let i = 0; i < saved.allocations.length; i++) {
        const stamp = saved.allocations[i]
        if (stamp) disposeManagerSpatialAllocation(scope.manager, stamp)
      }
  }

  capturePlanningPopulation(): AuthorityRuntimeReferencePlanningPopulation {
    const { scope, state } = this.#planningLive(true),
      raw = createAuthorityRawPlanningData(),
      universe = captureAuthorityReferenceUniversePlanningStamp(state.universe, scope.manager, state.registry),
      allocations: { actor: WeakRef<Entity>; stamp: EntityPlanningAllocationStamp }[] = [],
      documents: { actor: WeakRef<Entity>; stamp: EntityPlanningSourceDocumentStamp }[] = [],
      actors: WeakRef<AuthorityEntity>[] = [],
      rows: AuthorityRuntimeReferencePlanningRow[] = [],
      rowRecipes: AuthorityRawPlanningData[] = []
    let minted: AuthorityRuntimeReferencePlanningPopulation | undefined,
      initialRows: OriginalRuntimeInitialRowsPlanningLifetime | undefined,
      history: OriginalSourceHistoryPlanningLifetime | undefined
    try {
      if (scope.sourceRows)
        initialRows = captureOriginalRuntimeInitialRowsPlanningLifetime(scope.sourceRows, scope.manager)
      if (scope.sourceHistory) {
        check(scope.sourceRows, 'planning reference Source history requires initial rows')
        history = captureOriginalSourceHistoryPlanningLifetime(scope.sourceHistory, scope.sourceRows, scope.manager)
      }
      check(
        readAuthorityRawPlanningOwn(raw, scope.manager, 'entities') === state.registry,
        'planning registry identity changed',
      )
      const registryCount = reobserveAuthorityReferenceUniversePlanningRegistry(
          universe,
          state.universe,
          scope.manager,
          state.registry,
        ),
        entries = readAuthorityRawPlanningMap(raw, state.entries),
        handles = readAuthorityRawPlanningMap(raw, state.handles),
        actorEntries = readAuthorityRawPlanningMap(raw, state.actors),
        maps = readAuthorityRawPlanningMap(raw, scope.maps),
        prototypeMap = readAuthorityRawPlanningOwn(raw, scope.manager, 'prototypes')
      readAuthorityRawPlanningRecord(raw, state)
      readAuthorityRawPlanningRecord(raw, scope)
      readAuthorityRawPlanningMap(raw, state.cacheEntries)
      const insertions = readAuthorityRawPlanningArray(raw, state.cacheInsertions)
      for (let i = 0; i < insertions.length; i++) {
        const row = insertions[i] as AuthorityRuntimeReferenceCacheInsertion
        readAuthorityRawPlanningRecord(raw, row)
        readAuthorityRawPlanningRecord(raw, row.handle)
      }
      if (state.cacheOrdered) {
        const ordered = readAuthorityRawPlanningArray(raw, state.cacheOrdered)
        for (let i = 0; i < ordered.length; i++) {
          const row = ordered[i] as { handle: OriginalObjectHandle }
          readAuthorityRawPlanningRecord(raw, row)
          readAuthorityRawPlanningRecord(raw, row.handle)
        }
      }
      check(
        entries.length <= LIMIT && handles.length === entries.length && maps.length === scope.mapRows.length,
        'planning private roster shape changed',
      )
      const byPrototype = new Map<unknown, unknown>()
      const prototypes = readAuthorityRawPlanningMap(raw, prototypeMap)
      for (let i = 0; i < prototypes.length; i++) byPrototype.set(prototypes[i]![0], prototypes[i]![1])
      readAuthorityRawPlanningOwn(raw, Entity, 'componentToName')
      readAuthorityRawPlanningField(raw, Utils, 'camelCase')
      const seenDocuments = new Set<Entity>()
      const document = (actor: Entity) => {
        if (seenDocuments.has(actor)) return
        seenDocuments.add(actor)
        documents.push({ actor: new WeakRef(actor), stamp: captureManagerPlanningSourceDocument(scope.manager, actor) })
      }
      // Each ordered row is still captured exactly once; the root recipe
      // retains complete State/Map/registry membership independently.
      for (let i = 0; i < entries.length; i++) {
        if (i % PLANNING_ROWS_PER_RECIPE === 0) rowRecipes.push(createAuthorityRawPlanningData())
        const entryRaw = rowRecipes[rowRecipes.length - 1]!
        const [key, unknownEntry] = entries[i]!,
          entry = unknownEntry as Entry,
          row = entry.row
        readAuthorityRawPlanningRecord(entryRaw, entry)
        readAuthorityRawPlanningRecord(entryRaw, row)
        readAuthorityRawPlanningRecord(entryRaw, entry.current)
        readAuthorityRawPlanningRecord(entryRaw, row.handle)
        check(
          typeof key === 'string' &&
            key === row.key &&
            planningMapGet.call(state.handles, handleKey(row.handle)) === entry,
          'planning handles differ from entries',
        )
        let actorIndex: number | null = null
        if (entry.binding) {
          const binding = entry.binding,
            actor = binding.entity
          readAuthorityRawPlanningRecord(entryRaw, binding)
          check(
            readAuthorityRawPlanningOwn(entryRaw, actor, 'id') === binding.id &&
              readAuthorityRawPlanningOwn(entryRaw, actor, 'sourcePath') === binding.sourcePath &&
              readAuthorityRawPlanningOwn(entryRaw, actor, 'manager') === scope.manager &&
              readAuthorityRawPlanningOwn(entryRaw, actor, 'base') === binding.base &&
              readAuthorityRawPlanningOwn(entryRaw, actor, 'components') === binding.components,
            'planning allocation aliases changed',
          )
          check(
            readAuthorityRawPlanningField(entryRaw, binding.base, 'type') === binding.type &&
              readAuthorityRawPlanningField(entryRaw, binding.base, 'prototype') === binding.prototypeId &&
              readAuthorityRawPlanningField(entryRaw, binding.base, '_prototype') === binding.basePrototype &&
              byPrototype.get(String(binding.prototypeId)) === binding.prototype,
            'planning canonical prototype changed',
          )
          readAuthorityRawPlanningArray(entryRaw, binding.tokens)
          readAuthorityRawPlanningArray(entryRaw, binding.parts)
          const tokens = readAuthorityRawPlanningArray(entryRaw, binding.components)
          check(tokens.length === binding.tokens.length, 'planning component order changed')
          for (let j = 0; j < tokens.length; j++) {
            check(tokens[j] === binding.tokens[j], 'planning component token changed')
            readAuthorityRawPlanningOwn(entryRaw, tokens[j], 'componentName')
            readAuthorityRawPlanningOwn(entryRaw, tokens[j], 'name')
          }
          for (let j = 0; j < binding.parts.length; j++) {
            const part = binding.parts[j]!
            readAuthorityRawPlanningRecord(entryRaw, part)
            check(
              readAuthorityRawPlanningOwn(entryRaw, actor, part.name) === part.value,
              'planning component alias changed',
            )
            if (part.value && typeof part.value === 'object')
              check(
                readAuthorityRawPlanningField(entryRaw, part.value, '_prototype') === part.prototype,
                'planning component prototype changed',
              )
          }
          check(planningMapGet.call(state.actors, actor) === entry, 'planning actor table changed')
          allocations.push({
            actor: new WeakRef(actor),
            stamp: captureManagerPlanningAllocation(scope.manager, actor, state.registry),
          })
          document(actor)
          document(binding.prototype as Entity)
          actorIndex = actors.length
          actors.push(new WeakRef(actor as unknown as AuthorityEntity))
        }
        rows.push(
          Object.freeze({
            row: Object.freeze({
              ...row,
              ...entry.current,
              handle: Object.freeze({ low: row.handle.low, high: row.handle.high }),
            }),
            actorIndex,
          }),
        )
      }
      check(
        registryCount === actors.length && actorEntries.length === actors.length,
        'planning complete inactive/active allocation coverage changed',
      )
      const cap: AuthorityRuntimeReferencePlanningPopulation = Object.freeze({
          profile: 'authority-runtime-reference-planning-population-v1',
          version: 1,
        }),
        binding: PlanningPopulation = {
          spatialLive: false,
          spatialGeneration: this.#spatialGeneration,
          scope: new WeakRef(scope),
          state: new WeakRef(state),
          manager: new WeakRef(scope.manager),
          registry: new WeakRef(state.registry),
          epoch: this.#epoch,
          history,
          initialRows,
          universe,
          raw,
          rowRecipes: Object.freeze(rowRecipes),
          value: Object.freeze({ rows: Object.freeze(rows), actors: Object.freeze(actors) }),
          allocations: Object.freeze(allocations),
          documents: Object.freeze(documents),
        }
      planningWeakSet.call(this.#planningPopulations, cap, binding)
      this.#planningOpen.add(cap)
      minted = cap
      planningPopulationAssert.call(this, cap)
      binding.spatialLive = true
      return cap
    } catch (error) {
      if (minted) {
        planningWeakDelete.call(this.#planningPopulations, minted)
        this.#planningOpen.delete(minted)
      }
      if (history) disposeOriginalSourceHistoryPlanningLifetime(history)
      if (initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(initialRows)
      disposeAuthorityReferenceUniversePlanningStamp(universe)
      disposeAuthorityRawPlanningData(raw)
      for (let i = 0; i < rowRecipes.length; i++) disposeAuthorityRawPlanningData(rowRecipes[i]!)
      for (let i = 0; i < allocations.length; i++)
        disposeManagerPlanningAllocation(scope.manager, allocations[i]!.stamp)
      for (let i = 0; i < documents.length; i++)
        disposeManagerPlanningSourceDocument(scope.manager, documents[i]!.stamp)
      throw error
    }
  }
  #planningGroundHistory(
    population: AuthorityRuntimeReferencePlanningPopulation,
    history: OriginalSourceHistory,
    rows: OriginalRuntimeInitialRows,
    manager: Manager,
    capture: boolean,
  ): OriginalSourceHistoryPlanningLifetime {
    const binding =
        population && typeof population === 'object'
          ? (planningApply(planningWeakGet, this.#planningPopulations, [population]) as PlanningPopulation | undefined)
          : undefined,
      { scope, state } = this.#planningLive(capture)
    check(
      binding &&
        planningApply(planningDeref, binding.scope, []) === scope &&
        planningApply(planningDeref, binding.state, []) === state &&
        binding.epoch === this.#epoch &&
        planningApply(planningDeref, binding.registry, []) === state.registry,
      'foreign, expired or changed planning population',
    )
    check(
      scope.manager === manager && scope.sourceHistory === history && scope.sourceRows === rows && binding.history,
      'planning Ground history belongs to another population',
    )
    return binding.history
  }
  /** New named one-use Source join. Generic Ground captures stay independent. */
  capturePlanningGroundHistory(
    population: AuthorityRuntimeReferencePlanningPopulation,
    history: OriginalSourceHistory,
    rows: OriginalRuntimeInitialRows,
    manager: Manager,
  ): OriginalSourceHistoryPlanningLifetime {
    const parent = this.#planningGroundHistory(population, history, rows, manager, true)
    return captureOriginalSourceHistoryPlanningChild(parent, history, rows, manager)
  }
  /** Partial child-lifetime tail only; never a population/Map approval. */
  assertPlanningGroundHistoryChildren(
    population: AuthorityRuntimeReferencePlanningPopulation,
    child: OriginalSourceHistoryPlanningLifetime,
    history: OriginalSourceHistory,
    rows: OriginalRuntimeInitialRows,
    manager: Manager,
  ): void {
    const parent = this.#planningGroundHistory(population, history, rows, manager, false)
    assertOriginalSourceHistoryPlanningChildLifetimes(parent, child, history, rows, manager)
  }
  assertPlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation, capture = false): void {
    const binding =
        cap && typeof cap === 'object'
          ? (planningApply(planningWeakGet, this.#planningPopulations, [cap]) as PlanningPopulation | undefined)
          : undefined,
      { scope, state } = this.#planningLive(capture)
    check(
      binding &&
        planningApply(planningDeref, binding.scope, []) === scope &&
        planningApply(planningDeref, binding.state, []) === state &&
        binding.epoch === this.#epoch &&
        planningApply(planningDeref, binding.registry, []) === state.registry,
      'foreign, expired or changed planning population',
    )
    this.#assertPlanningPopulationData(binding, scope, state)
  }
  #assertPlanningPopulationData(binding: PlanningPopulation, scope: Scope, state: State): void {
    assertAuthorityReferenceUniversePlanningStamp(binding.universe, state.universe, scope.manager, state.registry)
    assertAuthorityRawPlanningData(binding.raw)
    for (let i = 0; i < binding.rowRecipes.length; i++) assertAuthorityRawPlanningData(binding.rowRecipes[i]!)
    if (scope.sourceHistory) {
      check(binding.history && scope.sourceRows, 'planning reference Source history lifetime missing')
      assertOriginalSourceHistoryPlanningLifetime(binding.history, scope.sourceHistory, scope.sourceRows, scope.manager)
    } else check(!binding.history, 'planning reference Source history changed')
    if (scope.sourceRows) {
      check(binding.initialRows, 'planning reference Source lifetime is missing')
      assertOriginalRuntimeInitialRowsPlanningLifetime(binding.initialRows, scope.sourceRows, scope.manager)
    } else check(!binding.initialRows, 'planning reference Source lifetime changed')
    for (let i = 0; i < binding.allocations.length; i++) {
      const row = binding.allocations[i]!,
        actor = planningApply(planningDeref, row.actor, [])
      check(actor, 'planning allocation expired')
      assertManagerPlanningAllocation(scope.manager, row.stamp, actor, state.registry)
    }
    for (let i = 0; i < binding.documents.length; i++) {
      const row = binding.documents[i]!,
        actor = planningApply(planningDeref, row.actor, [])
      check(actor, 'planning source document expired')
      assertManagerPlanningSourceDocument(scope.manager, row.stamp, actor)
    }
  }
  /** Ground capture needs one fresh FULL review with the stricter pending
   * gate. No public dispatch can mutate facts between that review and value. */
  readPlanningPopulationForGroundCapture(
    cap: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthorityRuntimeReferencePlanningRows {
    planningApply(planningPopulationAssert, this, [cap, true])
    return (planningApply(planningWeakGet, this.#planningPopulations, [cap]) as PlanningPopulation).value
  }
  readPlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation): AuthorityRuntimeReferencePlanningRows {
    planningPopulationAssert.call(this, cap)
    return (planningWeakGet.call(this.#planningPopulations, cap) as PlanningPopulation).value
  }
  disposePlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation): void {
    const binding =
      cap && typeof cap === 'object'
        ? (planningWeakGet.call(this.#planningPopulations, cap) as PlanningPopulation | undefined)
        : undefined
    if (!binding) return
    binding.spatialLive = false
    if (binding.history) disposeOriginalSourceHistoryPlanningLifetime(binding.history)
    if (binding.initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(binding.initialRows)
    disposeAuthorityReferenceUniversePlanningStamp(binding.universe)
    disposeAuthorityRawPlanningData(binding.raw)
    for (let i = 0; i < binding.rowRecipes.length; i++) disposeAuthorityRawPlanningData(binding.rowRecipes[i]!)
    const manager = planningDeref.call(binding.manager)
    if (manager) {
      for (let i = 0; i < binding.allocations.length; i++)
        disposeManagerPlanningAllocation(manager, binding.allocations[i]!.stamp)
      for (let i = 0; i < binding.documents.length; i++)
        disposeManagerPlanningSourceDocument(manager, binding.documents[i]!.stamp)
    }
    planningWeakDelete.call(this.#planningPopulations, cap)
    this.#planningOpen.delete(cap)
  }

  assertCurrentPopulation(): void {
    this.#reviewCurrentPopulation()
  }
  /** Mint only a weak complete active-executable roster recipe. Input accessors
   * and partial/light-only subsets are not accepted. */
  createPopulationReview(
    expected: readonly { readonly actor: AuthorityEntity; readonly key: string; readonly incarnation: number }[],
  ): AuthorityRuntimeReferencePopulationReview {
    check(!this.#populationBusy, 'population review is nonreentrant')
    check(
      Array.isArray(expected) &&
        !types.isProxy(expected) &&
        Object.getPrototypeOf(expected) === Array.prototype &&
        expected.length <= LIMIT &&
        Reflect.ownKeys(expected).length === expected.length + 1,
      'bounded dense population data required',
    )
    const state = this.#current(),
      manager = this.#scope!.manager,
      actors = new Set<Entity>(),
      keys = new Set<string>(),
      rows: PopulationExpected[] = []
    let fixedChecks: FixedPopulationChecks | undefined
    if (
      !this.#joinedFrame &&
      !this.#registrationNativeMapContext &&
      manager === this.#captureScopeManager &&
      readOwnedRegistryProperty(manager, 'entities') === state.registry
    ) {
      fixedChecks = joinedApply(joinedWeakGet, this.#populationFixedChecks, [state]) as
        | FixedPopulationChecks
        | undefined
      if (!fixedChecks) {
        fixedChecks = new JoinedWeakMap()
        joinedApply(joinedWeakSet, this.#populationFixedChecks, [state, fixedChecks])
      }
    }
    for (let index = 0; index < expected.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(expected, String(index))
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'population own row data required')
      const value = data(descriptor.value, ['actor', 'key', 'incarnation']),
        actor = value.actor as Entity
      check(
        actor instanceof Entity &&
          !types.isProxy(actor) &&
          typeof value.key === 'string' &&
          positive(value.incarnation) &&
          !actors.has(actor) &&
          !keys.has(value.key),
        'invalid or duplicate population expectation',
      )
      const entry = state.actors.get(actor)
      check(
        entry?.binding &&
          entry.row.active &&
          entry.row.key === value.key &&
          entry.row.incarnation === value.incarnation,
        'population expectation differs from current allocation',
      )
      const row = entry.row,
        handle = row.handle,
        structure = entry.binding.structure
      if (fixedChecks && structure && !joinedApply(joinedWeakGet, fixedChecks, [structure])) {
        const review = captureFixedAllocationOwnedRegistryCheck(structure, manager, actor, state.registry)
        if (review) joinedApply(joinedWeakSet, fixedChecks, [structure, review])
      }
      // Exact frozen DATA keeps these immutable facts across reads. The actor,
      // both indexes, pool header and physical allocation still need live joins.
      const immutableRow =
        fixedChecks &&
        structure &&
        !joinedIsProxy(row) &&
        allocationHandleFrozen(row) &&
        callbackFreeMetadataOwn(row, 'active') &&
        callbackFreeMetadataOwn(row, 'key') &&
        callbackFreeMetadataOwn(row, 'incarnation') &&
        callbackFreeMetadataOwn(row, 'handle') &&
        !joinedIsProxy(handle) &&
        allocationHandleFrozen(handle) &&
        callbackFreeMetadataOwn(handle, 'low') &&
        callbackFreeMetadataOwn(handle, 'high')
          ? row
          : undefined
      actors.add(actor)
      keys.add(value.key)
      rows.push(
        Object.freeze({
          actor: new WeakRef(actor),
          key: value.key,
          incarnation: value.incarnation,
          low: handle.low,
          high: handle.high,
          handleKey: handleKey(handle),
          immutableRow,
        }),
      )
    }
    check(rows.length === state.activeActorCount, 'complete active executable population required')
    const work: PopulationReview = {
      state: new WeakRef(state),
      registry: new WeakRef(state.registry),
      expected: Object.freeze(rows),
    }
    this.#assertPopulationReview(work)
    const recipe: AuthorityRuntimeReferencePopulationReview = Object.freeze({
      profile: 'authority-runtime-reference-population-review-v1',
      version: 1,
    })
    this.#populationReviews.set(recipe, work)
    return recipe
  }
  assertPopulationReview(recipe: AuthorityRuntimeReferencePopulationReview): void {
    const profileSpan = authorityProfile.begin('references', 'Population review')
    try {
      const work = recipe && typeof recipe === 'object' ? this.#populationReviews.get(recipe) : undefined
      check(work, 'unminted or foreign population review')
      this.#assertPopulationReview(work)
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  capturePopulationFixedAllocationCheck(
    recipe: AuthorityRuntimeReferencePopulationReview,
    actor: Entity,
    structure: AuthorityFixedAllocationStructure,
  ): (() => boolean) | null {
    const work = joinedApply(joinedWeakGet, this.#populationReviews, [recipe]) as PopulationReview | undefined,
      state = this.#state,
      scope = this.#scope
    if (!work || !scope || !state || work.state.deref() !== state || work.registry.deref() !== state.registry)
      return null
    const entry = state.actors.get(actor)
    if (!entry?.row.active || entry.binding?.structure !== structure) return null
    return captureFixedAllocationRegistryCheck(structure, scope.manager, actor, state.registry)
  }
  #assertPopulationReview(work: PopulationReview): void {
    check(!this.#populationBusy, 'population review is nonreentrant')
    this.#populationBusy = true
    try {
      const scope = this.#live(),
        state = work.state.deref(),
        registry = work.registry.deref(),
        epoch = this.#epoch
      check(
        state &&
          registry &&
          this.#state === state &&
          state.registry === registry &&
          scope.manager.entities === registry,
        'population review is stale',
      )
      check(
        this.#reviewCurrentPopulation(work) === state && this.#scope === scope && this.#epoch === epoch,
        'population changed during complete review',
      )
      // Activation changes install a new State. Current-ID writes retain the
      // actor index and activation bits, so the live per-owner joins below
      // already cover every active allocation in this exact State.
      check(state.activeActorCount === work.expected.length, 'complete active executable population changed')
      const bindingSpan = authorityProfile.begin('references', 'Review active allocation joins')
      const fixedChecks =
        this.#joinedFrame || this.#registrationNativeMapContext
          ? undefined
          : (joinedApply(joinedWeakGet, this.#populationFixedChecks, [state]) as FixedPopulationChecks | undefined)
      let reusedRows = 0,
        ownedChecks = 0
      try {
        let liveChecked = false
        const verifiedMaps = new Set<object>()
        for (let expectedIndex = 0; expectedIndex < work.expected.length; expectedIndex++) {
          const expected = work.expected[expectedIndex]!
          const actor = expected.actor.deref(),
            entry = actor && state.actors.get(actor),
            binding = entry?.binding,
            row = entry?.row,
            h = row?.handle
          const sameRow = fixedChecks !== undefined && row !== undefined && row === expected.immutableRow
          check(
            actor &&
              binding &&
              h &&
              (sameRow ||
                (row.active &&
                  row.key === expected.key &&
                  row.incarnation === expected.incarnation &&
                  h.low === expected.low &&
                  h.high === expected.high)) &&
              state.entries.get(expected.key) === entry &&
              state.handles.get(expected.handleKey) === entry &&
              populationPoolValid.call(state.pool, h),
            'population allocation join changed',
          )
          if (sameRow) reusedRows++
          const kind = binding.member.lineage.kind
          const initial = kind === 'initial-source' || kind === 'controlled' || kind === 'initial-modern'
          if (initial && binding.structure && !this.#joinedFrame) {
            if (!liveChecked) {
              this.#live()
              liveChecked = true
            }
            const map = actor.map
            if (map && verifiedMaps.has(map)) {
              const fixedCheck =
                fixedChecks && binding.entity === actor && scope.manager === this.#captureScopeManager
                  ? (joinedApply(joinedWeakGet, fixedChecks, [binding.structure]) as (() => boolean) | undefined)
                  : undefined
              if (fixedCheck?.()) ownedChecks++
              else assertFixedAllocationStructureIdentity(binding.structure, scope.manager, actor)
              continue
            }
            const mapId = map && !types.isProxy(map) ? allocationHandleDescriptor(map, 'id') : undefined
            if (mapId && joinedHasOwn(mapId, 'value') && typeof mapId.value === 'string') {
              // The protected actor's map slot and the map ID are own data.
              // Validate lifetime once after the canonical map lookup. Other
              // rows retain the earlier review and the readback after suppliers.
              check(populationMapGet.call(scope.maps, mapId.value) === map, 'population current map changed')
              verifiedMaps.add(map)
              const fixedCheck =
                fixedChecks && binding.entity === actor && scope.manager === this.#captureScopeManager
                  ? (joinedApply(joinedWeakGet, fixedChecks, [binding.structure]) as (() => boolean) | undefined)
                  : undefined
              if (fixedCheck?.()) ownedChecks++
              else assertFixedAllocationStructureIdentity(binding.structure, scope.manager, actor)
              continue
            }
          }
          liveChecked = false
          verifiedMaps.clear()
          this.#checkBinding(binding, false)
          if (!initial) {
            // Preserve both genuine lineage/host reviews, including a host which
            // disposes after its first stale-active return. No own shadow grants.
            const found = populationHandleFor.call(this, actor as unknown as AuthorityEntity),
              allocation = found && populationAllocationRow.call(this, found)
            check(
              found &&
                found.low === h.low &&
                found.high === h.high &&
                allocation?.actor === (actor as unknown as AuthorityEntity) &&
                allocation.row.key === expected.key &&
                allocation.row.incarnation === expected.incarnation &&
                allocation.row.active,
              'dynamic population allocation expired',
            )
          }
          // Immediate semantic readback catches a binding/lineage callback which
          // changed this allocation after its earlier comparison. It uses only
          // the fixed identities already captured by Binding, with no graph,
          // descriptor witness array or cross-call approval.
          this.#readbackPopulationBinding(binding, scope)
        }
      } finally {
        authorityProfile.end(bindingSpan)
      }
      authorityProfile.counter('references', 'Reused immutable active row facts', reusedRows, 'count')
      authorityProfile.counter('references', 'State-owned active allocation checks', ownedChecks, 'count')
      // These lifetime/Map checks follow every lineage/lease callback. They do
      // not repeat all member reviews or reuse an earlier successful result.
      this.#live()
      assertAuthorityReferenceUniversePopulationTail(state.universe, scope.manager, registry)
      check(
        this.#scope === scope &&
          this.#state === state &&
          this.#epoch === epoch &&
          joinedManagerRegistryIs(scope.manager, registry),
        'population review was superseded',
      )
    } finally {
      this.#populationBusy = false
    }
  }
  #readbackPopulationBinding(binding: Binding, scope: Scope): void {
    if (binding.structure) {
      const actor = binding.entity
      check(
        actor.map && populationMapGet.call(scope.maps, actor.map.id!) === actor.map,
        'population current map changed',
      )
      assertFixedAllocationStructureIdentity(binding.structure, scope.manager, binding.entity)
      return
    }
    const actor = binding.entity,
      base = binding.base,
      components = binding.components
    check(
      actor.manager === scope.manager &&
        actor.id === binding.id &&
        actor.sourcePath === binding.sourcePath &&
        actor.base === base &&
        actor.components === components,
      'population entity data changed',
    )
    check(
      base.type === binding.type &&
        base.prototype === binding.prototypeId &&
        Reflect.get(base, '_prototype') === binding.basePrototype,
      'population base data changed',
    )
    check(
      components.length === binding.tokens.length &&
        components.every((token, index) => token === binding.tokens[index]),
      'population component list changed',
    )
    for (const part of binding.parts) {
      const value: unknown = Reflect.get(actor, part.name)
      check(value === part.value, 'population named component changed')
      check(
        !value || typeof value !== 'object' || Reflect.get(value, '_prototype') === part.prototype,
        'population component alias changed',
      )
    }
    check(actor.map && populationMapGet.call(scope.maps, actor.map.id!) === actor.map, 'population current map changed')
    check(
      populationMapGet.call(scope.manager.prototypes, String(binding.prototypeId)) === binding.prototype,
      'population canonical prototype changed',
    )
  }
  snapshot(): AuthorityRuntimeReferenceSnapshot {
    const state = this.#reviewCurrentPopulation()
    return Object.freeze({
      ...state.snapshot,
      rows: Object.freeze([...state.entries.values()].map(entry => Object.freeze({ ...entry.row, ...entry.current }))),
      cacheInsertions: state.cacheInsertions,
    })
  }
  isValidHandle(input: OriginalObjectHandle): boolean {
    const state = this.#current()
    return this.#valid(state, handle(input), true)
  }
  handleFor(entity: AuthorityEntity): OriginalObjectHandle | null {
    const state = this.#current(),
      entry = state.actors.get(entity as unknown as Entity)
    return entry && this.#valid(state, entry.row.handle, true) ? entry.row.handle : null
  }
  resolve(input: OriginalObjectHandle): AuthorityRuntimeReferenceExecution | null {
    return this.#resolve(input)
  }
  #resolve(input: OriginalObjectHandle): AuthorityRuntimeReferenceExecution | null {
    const state = this.#current(),
      h = handle(input),
      entry = state.handles.get(handleKey(h))
    if (!nonzero(h) || !entry?.binding || !this.#valid(state, h, true)) return null
    return Object.freeze({
      handle: entry.row.handle,
      key: entry.row.key,
      executable: true,
      entity: entry.binding.entity as unknown as AuthorityEntity,
      incarnation: entry.row.incarnation,
      mapId: entry.binding.entity.map.id!,
      typeId: entry.row.typeId,
      prototypeId: entry.row.prototypeId,
    })
  }
  lookupCurrent(input: Uint8Array, mapId?: string): AuthorityRuntimeReferenceLookup | null {
    const state = this.#current(),
      map = mapId ?? this.#map().mapId
    check(this.#live().maps.has(text(map)), 'lookup map is outside this world')
    const raw = idBytes(input)
    decodeOriginalObjectId(raw)
    const h = state.cache.lookupCached(raw)
    if (!h) return null
    const entry = state.handles.get(handleKey(h))
    if (!entry || !this.#valid(state, h, true) || (entry.binding && entry.binding.entity.map.id !== map)) return null
    return Object.freeze({ handle: entry.row.handle, key: entry.row.key, executable: entry.binding !== null })
  }
  /** Native004E50E0 global-cache/recovery semantics. Unlike lookupCurrent,
   * a valid cached handle is not constrained to the active map. A returned
   * metadata handle still requires resolve() before any ECS execution. */
  lookupNative(input: Uint8Array, queries: AuthorityStaticReferenceQueries): OriginalObjectHandle | null {
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'capture-only commit reserves native lookup/cache mutation',
    )
    assertAuthorityStaticReferenceQueries(queries, this)
    this.#current()
    check(!this.#nativeLookupBusy && !this.#objectIdBusy, 'native reference lookup is nonreentrant')
    this.#nativeLookupBusy = true
    try {
      return lookupOriginalPermanentId(input, {
        cacheLookup: raw =>
          this.#current().cacheEntries.get(cacheKey(Buffer.from(raw).toString('hex')))?.handle ?? null,
        isValidHandle: h => this.isValidHandle(h),
        editor: () => false,
        currentMap: () => this.#map().nativeMapId,
        queryLocation: (location, mask) => queries.queryLocation(location, mask),
        acquiredSectorCount: query => queries.acquiredSectorCount(query),
        handles: query => queries.handles(query),
        readTemporaryId: h => queries.readTemporaryId(h),
        cleanupQuery: query => queries.cleanupQuery(query),
        cacheInsert: (raw, h) => {
          const state = this.#current(),
            entry = state.handles.get(handleKey(h)),
            bytes = Buffer.from(raw)
          check(
            entry &&
              this.#valid(state, h, true) &&
              entry.row.sourceRowKey &&
              originalObjectIdStaticDomain(entry.row.typeId) &&
              entry.current.temporaryId !== null &&
              bytes.readInt16LE() === 3 &&
              bytes.readInt32LE(16) === entry.current.temporaryId,
            'positional recovery requires the exact live source TEMP_ID',
          )
          check(state.cacheInsertions.length < LIMIT, 'cache insertion journal bound exceeded')
          const insertion = Object.freeze({
            key: entry.row.key,
            incarnation: entry.row.incarnation,
            rawObjectId: bytes.toString('hex'),
            handle: entry.row.handle,
            origin: 'positional-recovery' as const,
          })
          // Native cache writes are an immediate prefix, not rolled back by
          // notification cancellation or a later refresh failure.
          const previous = state.cacheEntries.get(cacheKey(insertion.rawObjectId)),
            target = previous && state.handles.get(handleKey(previous.handle))
          check(
            !target || target.row.key === entry.row.key || !this.#valid(state, target.row.handle, true),
            'positional alias would overwrite another live allocation',
          )
          this.#cacheSet(state, insertion.rawObjectId, h)
          state.cacheInsertions = Object.freeze([...state.cacheInsertions, insertion])
          this.#epoch++
          this.#releaseSuperseded()
        },
        report: (reason, raw) => {
          this.#lastLookupReport = Object.freeze({ reason, rawObjectId: Buffer.from(raw).toString('hex') })
        },
      })
    } finally {
      this.#nativeLookupBusy = false
    }
  }
  /** Saved-reference recovery performs its warmup query and cleanup before
   * permanent-ID lookup, which may acquire a second distinct query. */
  validateNotification(
    input: OriginalNotificationReference,
    queries: AuthorityStaticReferenceQueries,
    options: { readonly clearingObjects: boolean; readonly force?: boolean },
  ): OriginalNotificationValidation {
    this.#current()
    assertAuthorityStaticReferenceQueries(queries, this)
    check(
      options &&
        typeof options === 'object' &&
        !types.isProxy(options) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(options)),
      'explicit map-clearing lifecycle required',
    )
    const keys = Reflect.ownKeys(options)
    check(
      keys.length >= 1 && keys.length <= 2 && keys.every(key => key === 'clearingObjects' || key === 'force'),
      'unexpected notification lifecycle options',
    )
    const clearing = Object.getOwnPropertyDescriptor(options, 'clearingObjects'),
      force = Object.getOwnPropertyDescriptor(options, 'force')
    check(
      clearing &&
        Object.hasOwn(clearing, 'value') &&
        typeof clearing.value === 'boolean' &&
        (!force || (Object.hasOwn(force, 'value') && typeof force.value === 'boolean')),
      'explicit own map-clearing lifecycle required',
    )
    return validateOriginalNotificationReference(
      input,
      {
        clearingObjects: () => clearing.value,
        isValidHandle: h => this.isValidHandle(h),
        flags: h => queries.flags(h),
        currentMap: () => this.#map().nativeMapId,
        warmupLocation: (location, mask) => {
          check(mask === 0x3ffff, 'unexpected notification warmup mask')
          const query = queries.queryLocation(location, mask)
          queries.cleanupQuery(query)
        },
        lookup: raw => this.lookupNative(raw, queries),
      },
      force === undefined ? {} : { force: force.value },
    )
  }
  currentNativeMap(): { readonly mapId: string; readonly nativeMapId: number } {
    return Object.freeze(this.#map())
  }
  lookupDiagnostics(): Readonly<{
    lastReport: Readonly<{ reason: OriginalPermanentIdLookupReport; rawObjectId: string }> | null
  }> {
    this.#live()
    return Object.freeze({ lastReport: this.#lastLookupReport })
  }
  #map(supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview): {
    readonly mapId: string
    readonly nativeMapId: number
  } {
    const scope = this.#live()
    if (!supplierReview) check(scope.currentMap, 'native current-map binding is unavailable')
    const result: unknown = supplierReview
      ? callAuthorityReferenceSupplier(supplierReview, scope, 'currentMap', [])
      : scope.currentMap!()
    const row = data(result, ['mapId', 'nativeMapId'])
    check(
      typeof row.mapId === 'string' && scope.maps.has(row.mapId) && uint(row.nativeMapId),
      'verified native current-map word required',
    )
    return { mapId: row.mapId, nativeMapId: row.nativeMapId }
  }
  #savedCurrent(row: AuthorityRuntimeReferenceRow): AuthorityRuntimeCurrentObjectState {
    return Object.freeze({
      currentObjectId: row.currentObjectId,
      currentIdOrigin: row.currentIdOrigin,
      temporaryId: row.temporaryId,
      modified: row.modified,
    })
  }
  #validateCurrentRow(row: AuthorityRuntimeReferenceRow, world: string): void {
    check(
      (row.temporaryId === null || sint(row.temporaryId)) && (row.modified === 0 || row.modified === 1),
      'invalid current-ID state',
    )
    const current = Buffer.from(row.currentObjectId, 'hex'),
      source = Buffer.from(row.rawObjectId, 'hex')
    check(current.subarray(2, 8).equals(source.subarray(2, 8)), 'current ID changed source padding')
    if (row.currentIdOrigin === 'source')
      check(
        row.sourceRowKey !== null && row.currentObjectId === row.rawObjectId,
        'source current ID differs from immutable bytes',
      )
    else if (row.currentIdOrigin === CODEC) {
      const expected = Buffer.from(modernId(world, row), 'hex')
      source.copy(expected, 2, 2, 8)
      check(
        row.currentObjectId === expected.toString('hex') &&
          (!row.sourceRowKey || (source.readInt16LE() === 0 && row.modified === 1)),
        'modern current-ID codec differs',
      )
    } else if (row.currentIdOrigin === 'position') {
      check(
        row.sourceRowKey !== null &&
          originalObjectIdStaticDomain(row.typeId) &&
          source.readInt16LE() === 0 &&
          current.readInt16LE() === 3 &&
          row.modified === 1 &&
          row.temporaryId !== null &&
          current.readInt32LE(16) === row.temporaryId,
        'invalid initialized positional ID',
      )
    } else fail('unknown current-ID provenance')
    if (row.sourceRowKey && this.#live().sourceHistory) {
      const expected = readOriginalSourceHistoryTemporaryId(
        this.#live().sourceHistory!,
        this.#live().sourceRows!,
        row.sourceRowKey,
      )
      check(row.temporaryId === expected, 'saved TEMP_ID differs from admitted source history')
    } else
      check(
        row.temporaryId ===
          (row.sourceRowKey
            ? ((joinedApply(joinedMapGet, this.#staticTemporaryIds, [row.sourceRowKey]) as number | undefined) ?? null)
            : null),
        'TEMP_ID requires its exact admitted source counter',
      )
  }
  #restoreInsertions(
    input: unknown,
    entries: ReadonlyMap<string, Entry>,
    pool: OriginalObjectPool,
    world: string,
  ): readonly AuthorityRuntimeReferenceCacheInsertion[] {
    check(
      Array.isArray(input) &&
        !types.isProxy(input) &&
        Object.getPrototypeOf(input) === Array.prototype &&
        input.length <= LIMIT &&
        Reflect.ownKeys(input).length === input.length + 1,
      'bounded dense cache insertion journal required',
    )
    const result: AuthorityRuntimeReferenceCacheInsertion[] = [],
      targets = new Map([...entries.values()].map(entry => [handleKey(entry.row.handle), entry]))
    for (let index = 0; index < input.length; index++) {
      const own = Object.getOwnPropertyDescriptor(input, String(index))
      check(own && Object.hasOwn(own, 'value'), 'own cache insertion required')
      const d = data(own.value, ['key', 'incarnation', 'rawObjectId', 'handle', 'origin']),
        row = entries.get(text(d.key)),
        h = handle(d.handle),
        raw = rawId(d.rawObjectId)
      check(
        row &&
          positive(d.incarnation) &&
          nonzero(h) &&
          ['modern-initial', 'modern-activation', 'current-id', 'source-commuted', 'positional-recovery'].includes(
            d.origin as string,
          ),
        'unadmitted cache insertion',
      )
      if (d.origin === 'source-commuted')
        check(
          this.#certifiedCache(row.row.sourceRowKey, raw) && raw === row.row.rawObjectId,
          'source cache commutation capability is unavailable for this exact row',
        )
      if (d.origin === 'current-id')
        check(
          row.row.sourceRowKey &&
            Buffer.from(row.row.rawObjectId, 'hex').readInt16LE() === 0 &&
            raw === row.current.currentObjectId &&
            row.current.currentIdOrigin !== 'source',
          'unadmitted getter cache insertion',
        )
      if (d.origin === 'positional-recovery')
        check(
          row.row.sourceRowKey &&
            originalObjectIdStaticDomain(row.row.typeId) &&
            row.current.temporaryId !== null &&
            Buffer.from(raw, 'hex').readInt16LE() === 3 &&
            Buffer.from(raw, 'hex').readInt32LE(16) === row.current.temporaryId &&
            d.incarnation === row.row.incarnation,
          'unadmitted positional recovery cache insertion',
        )
      const target = targets.get(handleKey(h))
      check(
        !pool.isValidHandle(h) ||
          !target?.row.active ||
          (target.row.key === row.row.key && target.row.incarnation === d.incarnation),
        'cached alias points at a different live allocation',
      )
      if (d.incarnation === row.row.incarnation) {
        check(
          handleKey(h) === handleKey(row.row.handle),
          'current cache insertion handle differs from its exact allocation',
        )
        check(
          d.origin === 'positional-recovery' || raw === row.current.currentObjectId || raw === row.row.rawObjectId,
          'cache key differs from admitted row ID',
        )
      } else {
        check(!row.row.sourceRowKey && d.incarnation < row.row.incarnation, 'source cache incarnation differs')
        check(
          raw === modernId(world, { ...row.row, incarnation: d.incarnation }),
          'stale modern cache ID differs from codec',
        )
      }
      check(
        ['guid', 'prototype', 'position'].includes(decodeOriginalObjectId(Buffer.from(raw, 'hex')).kind),
        'uncacheable current ID',
      )
      result.push(
        Object.freeze({
          key: row.row.key,
          incarnation: d.incarnation,
          rawObjectId: raw,
          handle: h,
          origin: d.origin as AuthorityRuntimeReferenceCacheInsertion['origin'],
        }),
      )
    }
    return Object.freeze(result)
  }
  objectState(input: OriginalObjectHandle): AuthorityRuntimeCurrentObjectState {
    const state = this.#current(),
      h = handle(input),
      entry = state.handles.get(handleKey(h))
    check(entry && this.#valid(state, h, true), 'inactive or stale current-ID allocation')
    return entry.current
  }
  #captureBaseline(work: CaptureWork): void {
    const state = this.#current()
    check(state === work.before && this.#epoch === work.baselineEpoch, 'capture prefix was superseded')
  }
  #captureEntry(
    work: CaptureWork,
    subject: OriginalObjectHandle,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): Entry & { binding: Binding } {
    this.#captureBaseline(work)
    const entry = work.after.handles.get(handleKey(subject))
    check(
      nonzero(subject) && entry?.binding && this.#valid(work.after, subject, true, supplierReview),
      'capture prefix requires a current executable allocation',
    )
    check(
      (this.#joinedFrame
        ? this.#joinedMapValue(work.before.registry, entry.binding.id)
        : work.before.registry.get(entry.binding.id)) === entry.binding.entity,
      'capture allocation registry changed',
    )
    return entry as Entry & { binding: Binding }
  }
  #captureField(
    work: CaptureWork,
    subject: OriginalObjectHandle,
    field: CaptureField,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): string {
    this.#captureBaseline(work)
    if (field === 'map') {
      const map = this.#map(supplierReview)
      return JSON.stringify([map.mapId, map.nativeMapId])
    }
    const actor = this.#captureEntry(work, subject, supplierReview).binding.entity
    if (this.#joinedFrame) {
      const review = this.#joinedFrame.review
      if (field === 'destroyed' || field === 'dynamic') {
        // Source Flags may be a loader-branded structural proxy. Read its
        // native backing word through the existing defining Raw owner; never
        // dispatch an arbitrary Proxy getter or Flags.has method.
        const word = reviewAuthorityReferenceSupplier(review, () => {
          const raw = createAuthorityRawPlanningData()
          try {
            const base = readAuthorityRawPlanningField(raw, actor, 'base'),
              flags = readAuthorityRawPlanningField(raw, base, 'flags'),
              value = readAuthorityRawPlanningFlags(raw, flags, joinedCaptureBaseFlagNames)
            assertAuthorityRawPlanningData(raw)
            return value
          } finally {
            disposeAuthorityRawPlanningData(raw)
          }
        })
        return (word & (field === 'destroyed' ? 1 : 0x2000)) !== 0 ? '1' : '0'
      }
      const p = actor.base.location,
        read = (key: 'x' | 'y') => reviewAuthorityReferenceSupplier(review, () => p[key])
      check(uint(read('x')) && uint(read('y')), 'native captured LOCATION requires DWORDs')
      return JSON.stringify([read('y'), read('x')])
    }
    if (field === 'destroyed') return actor.base.flags.has('Destroyed') ? '1' : '0'
    if (field === 'dynamic') return actor.base.flags.has('Dynamic') ? '1' : '0'
    const p = actor.base.location
    check(uint(p.x) && uint(p.y), 'native captured LOCATION requires DWORDs')
    return JSON.stringify([p.y, p.x])
  }
  #recordCaptureField(
    work: CaptureWork,
    subject: OriginalObjectHandle,
    field: CaptureField,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): string {
    check(work.facts.length < LIMIT, 'capture read journal exhausted')
    const value = this.#captureField(work, subject, field, supplierReview)
    work.facts.push(Object.freeze({ handle: subject, field, value }))
    return value
  }
  #reviewCaptures(work: CaptureWork, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview): void {
    this.#captureBaseline(work)
    for (const fact of work.facts)
      check(
        this.#captureField(work, fact.handle, fact.field, supplierReview) === fact.value,
        'capture input changed before commit',
      )
  }
  #captureWork(
    value: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): CaptureWork {
    const work = value && typeof value === 'object' ? this.#captureBatches.get(value) : undefined
    check(work, 'foreign, copied or discarded capture prefix')
    this.#reviewCaptures(work, supplierReview)
    return work
  }
  assertCaptures(
    value: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): void {
    this.#captureWork(value, supplierReview)
  }
  discardCaptures(value: AuthorityRuntimeCaptureBatch): void {
    if (value && typeof value === 'object') this.#captureBatches.delete(value)
  }
  /** Commit native lazy-ID/cache writes without replacing the allocation table.
   * Constructor frames already own real pending Queue/Motion work; no new
   * registration or Source generation may be invented around those owners. */
  prepareCapturesCommit(
    batch: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): PreparedRuntimeReferenceCaptures {
    const scope = this.#scope,
      manager = this.#captureScopeManager,
      managerSlot = scope && captureOwnDescriptor(scope, 'manager')
    check(
      scope &&
        manager &&
        !captureIsProxy(manager) &&
        managerSlot &&
        captureHasOwn(managerSlot, 'value') &&
        managerSlot.value === manager,
      'capture-only Scope Manager must retain its original own DATA identity',
    )
    check(
      !this.#captureCommitPreparing &&
        !this.#captureCommit &&
        !this.#joinedPreparing &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0 &&
        !this.#objectIdBusy &&
        !this.#nativeLookupBusy &&
        planningApply(planningMapSize, this.#pending, []) === 0,
      'capture-only commit requires its quiescent allocation owner',
    )
    this.#captureCommitPreparing = true
    try {
      const captures = this.#captureWork(batch, supplierReview),
        state = captures.before,
        after = captures.after,
        beforeCurrents: CaptureCommitImage['currents'][number][] = [],
        afterCurrents: CaptureCommitImage['currents'][number][] = []
      check(
        state.registry === after.registry &&
          state.universe === after.universe &&
          state.entries.size === after.entries.size &&
          JSON.stringify(state.snapshot) === JSON.stringify(after.snapshot),
        'capture-only prefix changed allocation/activation history',
      )
      planningApply(captureMapEach, state.entries, [
        (entry: Entry, key: string) => {
          const next = planningApply(planningMapGet, after.entries, [key]) as Entry | undefined
          check(
            next && next.row === entry.row && next.binding === entry.binding,
            'capture-only prefix changed an allocation binding',
          )
          if (next.current !== entry.current) {
            captureDefine(beforeCurrents, beforeCurrents.length, {
              __proto__: null,
              value: captureFreeze({ entry, current: entry.current }),
              writable: true,
              enumerable: true,
              configurable: true,
            } as PropertyDescriptor)
            captureDefine(afterCurrents, afterCurrents.length, {
              __proto__: null,
              value: captureFreeze({ entry, current: next.current }),
              writable: true,
              enumerable: true,
              configurable: true,
            } as PropertyDescriptor)
          }
        },
      ])
      const image = (
        value: State,
        currents: CaptureCommitImage['currents'],
        report: CaptureCommitImage['report'],
      ): CaptureCommitImage =>
        captureFreeze({
          currents: captureFreeze(currents),
          cache: value.cache,
          cacheEntries: value.cacheEntries,
          cacheOrdered: value.cacheOrdered,
          cacheInsertions: value.cacheInsertions,
          report,
        })
      const before = image(state, beforeCurrents, this.#lastObjectIdReport),
        report = captures.report === undefined ? this.#lastObjectIdReport : captures.report
      let sameJournal = state.cacheInsertions.length === after.cacheInsertions.length
      for (let i = 0; sameJournal && i < state.cacheInsertions.length; i++)
        sameJournal = state.cacheInsertions[i] === after.cacheInsertions[i]
      const changed = afterCurrents.length !== 0 || !sameJournal || report !== this.#lastObjectIdReport,
        token = captureFreeze({}),
        work: CaptureCommitWork = {
          token,
          batch,
          captures,
          state,
          scope,
          manager,
          baselineEpoch: this.#epoch,
          spatialGeneration: this.#spatialGeneration,
          changed,
          before,
          after: changed ? image(after, afterCurrents, report) : before,
          phase: 'prepared',
          preflighted: false,
          reviewing: false,
          epoch: this.#epoch,
        }
      this.#reviewCaptures(captures, supplierReview)
      check(
        !this.#captureCommit && planningApply(planningMapSize, this.#pending, []) === 0,
        'capture-only preparation acquired another allocation writer',
      )
      const closedManager = captureOwnDescriptor(scope, 'manager')
      check(
        this.#scope === scope &&
          this.#captureScopeManager === manager &&
          closedManager &&
          captureHasOwn(closedManager, 'value') &&
          closedManager.value === manager,
        'capture-only Scope Manager changed during preparation',
      )
      this.#captureCommit = work
      planningApply(captureMapSet, this.#captureCommits, [token, work])
      return AuthorityRuntimeReferences.#captureCommitReceipt(new WeakRef(this), token)
    } finally {
      this.#captureCommitPreparing = false
    }
  }
  /** This lexical scope retains only a weak owner and scalar token. In
   * particular it cannot retain the preparation's detached State/row arrays. */
  static #captureCommitReceipt(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
  ): PreparedRuntimeReferenceCaptures {
    const call = (
        operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
        supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
      ) => {
        const value = planningApply(planningDeref, owner, []) as AuthorityRuntimeReferences | undefined
        if (!value) {
          check(operation === 'discard', 'capture-only owner expired')
          return
        }
        value.#captureCommitOperation(token, operation, supplierReview)
      },
      prepared: PreparedRuntimeReferenceCaptures = captureFreeze({
        preflightApply: (review?: AuthorityRuntimeReferenceCaptureSupplierReview) => call('preflightApply', review),
        apply: () => call('apply'),
        preflightRollback: () => call('preflightRollback'),
        rollback: () => call('rollback'),
        publish: () => call('publish'),
        discard: () => call('discard'),
      })
    planningApply(captureWeakSet, captureOnlyJoins, [prepared, { owner, token }])
    return prepared
  }
  /** Only captured platform calls and private DATA in the accepted join. */
  assertCapturesCommit(
    token: object,
    batch: AuthorityRuntimeCaptureBatch,
    phase: AuthorityRuntimeCaptureCommitPhase,
  ): void {
    check(phase === 'before' || phase === 'installed' || phase === 'rollback-complete', 'invalid capture-only phase')
    const work = planningApply(planningMapGet, this.#captureCommits, [token]) as CaptureCommitWork | undefined,
      scope = this.#scope
    check(
      work &&
        work.batch === batch &&
        scope === work.scope &&
        this.#captureScopeManager === work.manager &&
        this.#state === work.state &&
        this.#spatialGeneration === work.spatialGeneration &&
        this.#epoch === work.epoch,
      'foreign, expired or superseded capture-only commit',
    )
    check(
      work.phase === (phase === 'before' ? 'prepared' : phase === 'installed' ? 'applied' : 'rollback-complete') &&
        (phase === 'rollback-complete' ? this.#captureCommit === null : this.#captureCommit === work),
      'capture-only join phase differs',
    )
    const managerSlot = captureOwnDescriptor(work.scope, 'manager')
    check(
      managerSlot &&
        captureHasOwn(managerSlot, 'value') &&
        managerSlot.value === work.manager &&
        !captureIsProxy(work.manager),
      'capture-only Scope Manager own DATA identity changed',
    )
    check(joinedManagerRegistryIs(work.manager, work.state.registry), 'capture-only registry identity changed')
    const image = phase === 'installed' ? work.after : work.before,
      state = work.state
    check(
      state.cache === image.cache &&
        state.cacheEntries === image.cacheEntries &&
        state.cacheOrdered === image.cacheOrdered &&
        state.cacheInsertions === image.cacheInsertions &&
        this.#lastObjectIdReport === image.report,
      'capture-only cache projection changed',
    )
    for (let i = 0; i < image.currents.length; i++) {
      const row = image.currents[i]!
      check(row.entry.current === row.current, 'capture-only current ObjectID projection changed')
    }
  }
  #captureCommitOperation(
    token: object,
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): void {
    const work = planningApply(planningMapGet, this.#captureCommits, [token]) as CaptureCommitWork | undefined
    if (operation === 'discard' && !work) return
    check(work && !work.reviewing, 'capture-only receipt expired or is reentrant')
    if (operation === 'discard') {
      check(work.phase !== 'applied', 'applied capture-only writes require rollback or publication')
      if (this.#captureCommit === work) this.#captureCommit = null
      planningApply(captureMapDelete, this.#captureCommits, [token])
      return
    }
    const phase = work.phase === 'applied' ? 'installed' : work.phase === 'prepared' ? 'before' : 'rollback-complete'
    planningApply(captureOnlyAssert, this, [token, work.batch, phase])
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'capture-only apply is one use')
      work.preflighted = false
      work.reviewing = true
      try {
        this.#members(work.state.universe, work.state.registry, supplierReview)
        this.#reviewCaptures(work.captures, supplierReview)
      } finally {
        work.reviewing = false
      }
      planningApply(captureOnlyAssert, this, [token, work.batch, 'before'])
      work.preflighted = true
      return
    }
    if (operation === 'preflightRollback') return
    const install = (image: CaptureCommitImage) => {
      if (!work.changed) return
      for (let i = 0; i < image.currents.length; i++) {
        const row = image.currents[i]!
        row.entry.current = row.current
      }
      const state = work.state
      state.cache = image.cache
      state.cacheEntries = image.cacheEntries
      state.cacheOrdered = image.cacheOrdered
      state.cacheInsertions = image.cacheInsertions
      this.#lastObjectIdReport = image.report
      this.#epoch++
      work.epoch = this.#epoch
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared' && work.preflighted, 'capture-only apply requires prior preflight')
      install(work.after)
      work.phase = 'applied'
      return
    }
    if (operation === 'rollback') {
      check(work.phase !== 'rollback-complete', 'capture-only rollback is one use')
      if (work.phase === 'applied') install(work.before)
      work.phase = 'rollback-complete'
      this.#captureCommit = null
      return
    }
    check(operation === 'publish' && work.phase === 'applied', 'capture-only publication requires installed writes')
    this.#captureCommit = null
    planningApply(captureMapDelete, this.#captureCommits, [token])
  }
  /** Execute443EB0/current-ID reads against a detached registry overlay. All
   * lazy IDs, dirty bytes, cache writes and diagnostics commit only with the
   * final prepared universe. Earlier results remain available to the caller
   * while staging item destruction; capture is never deferred until Destroyed. */
  prepareCaptures(
    requests: readonly AuthorityRuntimeCaptureRequest[],
    prior?: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): AuthorityRuntimeCaptureBatch {
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'capture-only commit reserves the native reference prefix',
    )
    check(!this.#objectIdBusy && !this.#nativeLookupBusy, 'capture prefix is nonreentrant')
    const before = this.#current(),
      previous = prior === undefined ? undefined : this.#captureWork(prior, supplierReview)
    check(
      Array.isArray(requests) &&
        !types.isProxy(requests) &&
        Object.getPrototypeOf(requests) === Array.prototype &&
        requests.length <= 4096 &&
        Reflect.ownKeys(requests).length === requests.length + 1,
      'bounded dense capture requests required',
    )
    check((previous?.references.length ?? 0) + requests.length <= 4096, 'capture prefix request bound exceeded')
    const copied = Array.from({ length: requests.length }, (_, index) => {
      const property = Object.getOwnPropertyDescriptor(requests, String(index))
      check(property && Object.hasOwn(property, 'value'), 'capture request must be own data')
      const row = data(property.value, ['handle', 'previousSaved'])
      return { handle: handle(row.handle), saved: savedReferenceBytes(row.previousSaved) }
    })
    const source = previous?.after ?? before,
      after = this.#stateValue(
        OriginalObjectPool.fromSnapshot(source.snapshot.pool, { maxSlots: LIMIT }),
        source.entries,
        source.registry,
        source.universe,
        source.snapshot.namespace,
        source.snapshot.nextIncarnation,
        source.cacheInsertions,
      ),
      work: CaptureWork = {
        before,
        after,
        baselineEpoch: this.#epoch,
        facts: previous ? [...previous.facts] : [],
        references: [],
        beforeReport: previous ? previous.beforeReport : this.#lastObjectIdReport,
        report: previous?.report,
      }
    const result: OriginalNotificationReference[] = [...(previous?.references ?? [])]
    for (const request of copied)
      result.push(
        captureOriginalNotificationReference(request.handle, request.saved as Uint8Array, {
          flags: h => (this.#recordCaptureField(work, h, 'destroyed', supplierReview) === '1' ? 1 : 0),
          objectId: h => this.#readCurrentObjectId(h, undefined, undefined, work, supplierReview),
          isStatic: h => {
            const entry = this.#captureEntry(work, h, supplierReview)
            return (
              originalObjectIdStaticDomain(entry.row.typeId) &&
              this.#recordCaptureField(work, h, 'dynamic', supplierReview) === '0'
            )
          },
          location: h => {
            const words = JSON.parse(this.#recordCaptureField(work, h, 'location', supplierReview)) as [number, number]
            return { low: words[0], high: words[1] }
          },
          currentMap: () => {
            const words = JSON.parse(this.#recordCaptureField(work, NULL_HANDLE, 'map', supplierReview)) as [
              string,
              number,
            ]
            return words[1]
          },
        }),
      )
    // Failed preparation never publishes any completed prefix. The old token
    // remains usable when an appended request fails.
    const complete: CaptureWork = { ...work, references: Object.freeze(result) }
    const cap: AuthorityRuntimeCaptureBatch = Object.freeze({
      profile: 'prepared-reference-captures-v1',
      references: complete.references,
    })
    this.#reviewCaptures(complete, supplierReview)
    this.#captureBatches.set(cap, complete)
    return cap
  }
  #currentMutation(token?: object): Candidate | undefined {
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'capture-only commit reserves current-ID mutation',
    )
    return token === undefined ? undefined : this.#candidateState(token, 'installed')
  }
  #finishCurrentMutation(candidate: Candidate | undefined, token?: object): void {
    this.#epoch++
    if (candidate) candidate.appliedEpoch = this.#epoch
    this.#releaseSuperseded(token)
  }
  #changeCurrent(h: OriginalObjectHandle, change: Partial<AuthorityRuntimeCurrentObjectState>, token?: object): void {
    const candidate = this.#currentMutation(token)
    const state = this.#current(),
      entry = state.handles.get(handleKey(h))
    check(entry?.binding && this.#valid(state, h, true), 'inactive or stale current-ID allocation')
    entry.current = Object.freeze({ ...entry.current, ...change })
    this.#finishCurrentMutation(candidate, token)
  }
  /** Mutable00407EF0 overlay. Source records never change. Generated GUIDs use
   * the named modern codec; no native GUID-generation algorithm is claimed. */
  // Native reverse-cache miss returns an uninitialized local union after
  // writing TAG0. Requiring caller bytes avoids inventing its22 unknown bytes.
  currentObjectId(input: OriginalObjectHandle, reverseMiss?: Uint8Array): Uint8Array {
    return this.#readCurrentObjectId(input, reverseMiss)
  }
  #readCurrentObjectId(
    input: OriginalObjectHandle,
    reverseMiss?: Uint8Array,
    token?: object,
    work?: CaptureWork,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): Uint8Array {
    if (work) this.#captureBaseline(work)
    else this.#currentMutation(token)
    const miss = reverseMiss === undefined ? null : idBytes(reverseMiss),
      h = handle(input)
    this.#current()
    check(!this.#objectIdBusy && !this.#nativeLookupBusy, 'current-ID host is nonreentrant')
    this.#objectIdBusy = true
    const state = () => (work ? work.after : this.#current()),
      execution = (subject: OriginalObjectHandle) => {
        if (work) {
          const entry = this.#captureEntry(work, subject, supplierReview)
          return { entity: entry.binding.entity, typeId: entry.row.typeId }
        }
        this.#currentMutation(token)
        const row = this.#resolve(subject)
        check(row, 'metadata-only, inactive or stale subject cannot read a current ID')
        return row
      },
      current = (subject: OriginalObjectHandle) => {
        execution(subject)
        return state().handles.get(handleKey(subject))!
      },
      change = (subject: OriginalObjectHandle, value: Partial<AuthorityRuntimeCurrentObjectState>) => {
        if (work) {
          const entry = current(subject)
          entry.current = Object.freeze({ ...entry.current, ...value })
        } else this.#changeCurrent(subject, value, token)
      }
    try {
      return getOriginalCurrentObjectId(h, {
        isValidHandle: subject => this.#valid(state(), subject, true, supplierReview),
        reverseLookup: subject => {
          const value = state(),
            entries = (value.cacheOrdered ??= Object.freeze(
              [...value.cacheEntries.values()].sort((a, b) =>
                compareOriginalObjectIds(Buffer.from(a.rawObjectId, 'hex'), Buffer.from(b.rawObjectId, 'hex')),
              ),
            ))
          const found = entries.find(entry => handleKey(entry.handle) === handleKey(subject))
          if (found) return Buffer.from(found.rawObjectId, 'hex')
          check(miss, 'reverse cache miss requires explicit previously unwritten bytes')
          const raw = Buffer.from(miss)
          raw.writeInt16LE(0)
          return raw
        },
        lockObjectId: subject => Buffer.from(current(subject).current.currentObjectId, 'hex'),
        unlock: subject => {
          execution(subject)
        },
        writeObjectId: (subject, raw) => {
          const entry = current(subject),
            tag = Buffer.from(raw).readInt16LE()
          change(subject, {
            currentObjectId: Buffer.from(raw).toString('hex'),
            currentIdOrigin: tag === 3 ? 'position' : CODEC,
          })
          check(entry.binding, 'exact current allocation required')
        },
        editor: () => false,
        initializeGuid: previous => {
          const entry = current(h),
            raw = Buffer.from(modernId(state().snapshot.namespace, entry.row), 'hex')
          Buffer.from(previous).copy(raw, 2, 2, 8)
          return raw
        },
        cacheInsert: (raw, subject) => {
          const candidate = work ? undefined : this.#currentMutation(token),
            value = state(),
            entry = current(subject)
          check(value.cacheInsertions.length < LIMIT, 'cache insertion journal bound exceeded')
          const insertion = Object.freeze({
            key: entry.row.key,
            incarnation: entry.row.incarnation,
            rawObjectId: Buffer.from(raw).toString('hex'),
            handle: entry.row.handle,
            origin: 'current-id' as const,
          })
          this.#cacheSet(value, insertion.rawObjectId, subject)
          value.cacheInsertions = Object.freeze([...value.cacheInsertions, insertion])
          if (!work) this.#finishCurrentMutation(candidate, token)
        },
        writeModified: (subject, value) => change(subject, { modified: value }),
        isValidObjectId: raw => {
          const kind = Buffer.from(raw).readInt16LE()
          return kind >= 0 && kind < 4
        },
        typeId: subject => execution(subject).typeId,
        flags: subject =>
          work
            ? this.#recordCaptureField(work, subject, 'dynamic', supplierReview) === '1'
              ? 0x2000
              : 0
            : execution(subject).entity.base.flags.has('Dynamic')
              ? 0x2000
              : 0,
        location: subject => {
          if (work) {
            const words = JSON.parse(this.#recordCaptureField(work, subject, 'location', supplierReview)) as [
              number,
              number,
            ]
            return { low: words[0], high: words[1] }
          }
          const p = execution(subject).entity.base.location
          check(uint(p.x) && uint(p.y), 'native current LOCATION requires DWORDs')
          return { low: p.y, high: p.x }
        },
        temporaryId: subject => {
          const value = current(subject).current.temporaryId
          check(value !== null, 'native lazy ObjectID initialization requires admitted TEMP_ID history')
          return value
        },
        currentMap: () =>
          work
            ? (JSON.parse(this.#recordCaptureField(work, NULL_HANDLE, 'map', supplierReview)) as [string, number])[1]
            : this.#map().nativeMapId,
        report: (reason, subject, raw) => {
          const entry = current(subject),
            report = Object.freeze({ reason, key: entry.row.key, rawObjectId: Buffer.from(raw).toString('hex') })
          if (work) work.report = report
          else this.#lastObjectIdReport = report
        },
      })
    } finally {
      this.#objectIdBusy = false
    }
  }
  objectIdDiagnostics(): Readonly<{
    lastReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null
  }> {
    this.#live()
    return Object.freeze({ lastReport: this.#lastObjectIdReport })
  }
  #captureHost(token?: object) {
    const execution = (h: OriginalObjectHandle) => {
      this.#currentMutation(token)
      const row = this.#resolve(h)
      check(row, 'metadata-only, inactive or stale subject cannot be captured')
      return row
    }
    return {
      flags: (h: OriginalObjectHandle) => (execution(h).entity.base.flags.has('Destroyed') ? 1 : 0),
      objectId: (h: OriginalObjectHandle) => this.#readCurrentObjectId(h, undefined, token),
      isStatic: (h: OriginalObjectHandle) => {
        const row = execution(h)
        // Exact0043D990: Container/Projectile/Pc/Npc and items5..14 are
        // always mobile. Other types consult current FLAGS Dynamic0x2000.
        return originalObjectIdStaticDomain(row.typeId) && !row.entity.base.flags.has('Dynamic')
      },
      location: (h: OriginalObjectHandle) => {
        const p = execution(h).entity.base.location
        check(uint(p.x) && uint(p.y), 'native captured LOCATION requires DWORDs')
        return { low: p.y, high: p.x }
      },
      currentMap: () => this.#map().nativeMapId,
    }
  }
  /** Fresh goal registration has unknown native stack bytes, not a zero image. */
  captureGoalNotification(input: OriginalObjectHandle): OriginalNotificationWrites {
    this.#current()
    return captureOriginalNotificationWrites(handle(input), this.#captureHost())
  }
  /** Validate stored goal0 registration against its immutable birth identity.
   * Recapturing current Destroyed flags would instead write the destroyed-slot
   * sentinel and corrupt the original notification. This route writes no IDs,
   * cache entries or Source state, and grants no callback dispatch authority. */
  peekBloodBirthGoalNotification(owner: AuthorityBloodBirths, actor: AuthorityEntity): OriginalNotificationWrites {
    const scope = this.#live()
    assertAuthorityBloodReferenceBindings(owner, scope.manager, scope.maps)
    const member = readAuthorityBloodReferenceMember(owner, actor, scope.manager, scope.maps)
    check(member?.active, 'actual retained blood birth required for notification validation')
    member.assertCurrent()
    const state = this.#current(),
      entry = state.actors.get(actor as unknown as Entity)
    check(
      entry &&
        entry.binding?.entity === (actor as unknown) &&
        entry.row.originKind === 'blood-birth' &&
        entry.row.typeId === 3 &&
        entry.row.prototypeId === 4048 &&
        this.#valid(state, entry.row.handle, true),
      'actual installed blood Reference required',
    )
    check(
      !(member.template.sourceRaw.Base!.flags as string[]).includes('Destroyed'),
      'destroyed blood prototype requires its defining birth profile',
    )
    const map = this.#map()
    check(
      map.mapId === member.declaration.mapId && entry.row.mapId === map.mapId,
      'blood birth notification map differs',
    )
    const result = captureOriginalNotificationWrites(entry.row.handle, {
      flags: () => 0,
      objectId: () => Buffer.from(entry.row.rawObjectId, 'hex'),
      isStatic: () => false,
      location: () => fail('dynamic blood birth never reads static LOCATION'),
      currentMap: () => map.nativeMapId,
    })
    member.assertCurrent()
    check(this.#current() === state, 'blood notification Reference state changed')
    return result
  }
  peekPcCorpseDeathNotification(
    owner: import('./AuthorityOriginalPcCorpse').default,
    actor: AuthorityEntity,
  ): OriginalNotificationWrites {
    const binding = (
        require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
      ).readAuthorityPcCorpseHistory(owner, this, actor),
      state = this.#current(),
      entry = state.actors.get(actor as unknown as Entity)
    check(
      binding.references === this &&
        entry &&
        entry.binding?.entity === (actor as unknown) &&
        entry.row.originKind === 'controlled' &&
        entry.row.typeId === 15 &&
        entry.row.prototypeId === 16086 &&
        this.#valid(state, entry.row.handle, true),
      'actual retained PC Reference required',
    )
    const raw = Buffer.from(entry.current.currentObjectId, 'hex')
    decodeOriginalObjectId(raw)
    check(raw.readInt16LE() !== 0, 'death notification requires its already initialized PC identity')
    const result = captureOriginalNotificationWrites(entry.row.handle, {
      flags: () => 0,
      objectId: () => raw,
      isStatic: () => false,
      location: () => fail('PC death history never reads static LOCATION'),
      currentMap: () => this.#map().nativeMapId,
    })
    check(this.#current() === state, 'PC death Reference changed')
    return result
  }
  peekNpcCorpseDeathNotification(
    owner: import('./AuthorityOriginalNpcCorpse').default,
    actor: AuthorityEntity,
  ): OriginalNotificationWrites {
    const binding = (
        require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
      ).readAuthorityNpcCorpseHistory(owner, this, actor),
      state = this.#current(),
      entry = state.actors.get(actor as unknown as Entity)
    check(
      binding.references === this &&
        binding.actor === actor &&
        entry &&
        entry.binding?.entity === (actor as unknown) &&
        entry.row.originKind === 'initial-source' &&
        entry.row.typeId === 16 &&
        entry.row.prototypeId === actor.base.prototype &&
        entry.row.sourceRowKey !== null &&
        this.#valid(state, entry.row.handle, true),
      'actual retained initial NPC Reference required',
    )
    const raw = Buffer.from(entry.current.currentObjectId, 'hex')
    decodeOriginalObjectId(raw)
    check(raw.readInt16LE() !== 0, 'NPC death notification requires its initialized Source identity')
    const result = captureOriginalNotificationWrites(entry.row.handle, {
      flags: () => 0,
      objectId: () => raw,
      isStatic: () => false,
      location: () => fail('NPC death history never reads static LOCATION'),
      currentMap: () => this.#map().nativeMapId,
    })
    check(this.#current() === state, 'NPC death Reference changed')
    return result
  }
  /** Validate an existing critter goal against its already initialized ID.
   * This is a pure projection, not a second443EB0/current-ID getter call.
   * In particular it may run while another lane reserves a capture commit. */
  peekCritterGoalNotification(input: OriginalObjectHandle): OriginalNotificationWrites {
    this.#current()
    const h = handle(input),
      execution = () => {
        const row = this.#resolve(h)
        check(
          row && (row.typeId === 15 || row.typeId === 16),
          'actual live critter Reference required for notification validation',
        )
        return row
      }
    return captureOriginalNotificationWrites(h, {
      flags: () => (execution().entity.base.flags.has('Destroyed') ? 1 : 0),
      objectId: () => {
        execution()
        const entry = this.#current().handles.get(handleKey(h))
        check(entry, 'actual critter current ID required')
        const raw = Buffer.from(entry.current.currentObjectId, 'hex')
        decodeOriginalObjectId(raw)
        check(raw.readInt16LE() !== 0, 'critter notification ID must already be initialized')
        return raw
      },
      isStatic: () => {
        execution()
        return false
      },
      location: () => fail('mobile critter notification never reads a static location'),
      currentMap: () => this.#map().nativeMapId,
    })
  }
  /** Passive FLAGS projection for prepared object reviews. Reading Destroyed
   * neither initializes an ObjectID nor mutates the reverse cache, and remains
   * valid while a genuine capture-only receipt reserves those metadata writes. */
  peekDestroyed(input: OriginalObjectHandle): boolean {
    const state = this.#current(),
      epoch = this.#epoch,
      h = handle(input),
      row = this.#resolve(h)
    check(row, 'metadata-only, inactive or stale subject cannot read Destroyed')
    const raw = createAuthorityRawPlanningData()
    try {
      const base = readAuthorityRawPlanningField(raw, row.entity, 'base'),
        flags = readAuthorityRawPlanningField(raw, base, 'flags'),
        bits = readAuthorityRawPlanningFlags(raw, flags, joinedCaptureBaseFlagNames)
      assertAuthorityRawPlanningData(raw)
      check(this.#current() === state && this.#epoch === epoch, 'Destroyed read changed its Reference allocation')
      return (bits & 1) !== 0
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  isDestroyed(input: OriginalObjectHandle): boolean {
    this.#current()
    return (this.#captureHost().flags(handle(input)) & 1) !== 0
  }
  capture(input: OriginalObjectHandle, previousSaved: Uint8Array): OriginalNotificationReference {
    this.#current()
    return captureOriginalNotificationReference(handle(input), previousSaved, this.#captureHost())
  }
  recapture(input: OriginalNotificationReference): OriginalNotificationReference {
    this.#current()
    return recaptureOriginalNotificationReference(input, this.#captureHost())
  }
  #captureCandidate(
    token: object,
    input: OriginalObjectHandle | OriginalNotificationReference,
    previousSaved?: Uint8Array,
  ): OriginalNotificationReference {
    const candidate = this.#candidateState(token, 'installed')
    check(!candidate.joinedToken, 'joined universe cannot append captures after its native prefix was sealed')
    check(!this.#objectIdBusy && !this.#nativeLookupBusy, 'candidate capture host is nonreentrant')
    const result =
      previousSaved === undefined
        ? recaptureOriginalNotificationReference(input as OriginalNotificationReference, this.#captureHost(token))
        : captureOriginalNotificationReference(input as OriginalObjectHandle, previousSaved, this.#captureHost(token))
    this.#candidateState(token, 'installed')
    return result
  }
  /** Genuine unchanged-allocation ItemCandidate + native capture owner. The
   * full build/provider path still runs; only one actual Reference candidate
   * owns both the universe and cumulative ObjectID/cache prefix. */
  prepareCapturedUniverse(
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    registration: StagedEntityRegistration,
    batch: AuthorityRuntimeCaptureBatch,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): PreparedRuntimeReferences {
    joinedCheck(
      !this.#joinedPreparing &&
        !this.#joinedFrame &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0 &&
        !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        joinedApply(joinedMapSize, this.#pending, []) === 0 &&
        !this.#objectIdBusy &&
        !this.#nativeLookupBusy,
      'joined capture universe requires its quiescent Reference owner',
    )
    const scope = this.#scope,
      manager = this.#captureScopeManager,
      managerSlot = scope && joinedOwn(scope, 'manager')
    joinedCheck(
      scope &&
        manager &&
        managerSlot &&
        joinedHasOwn(managerSlot, 'value') &&
        managerSlot.value === manager &&
        !joinedIsProxy(manager) &&
        joinedRegistryBrand(registry) &&
        !joinedIsProxy(registry),
      'joined actual native Scope/Manager registry required',
    )
    joinedCheck(joinedManagerRegistryIs(manager, registry), 'joined capture universe may not adopt a registry')
    joinedCheck(registration && !joinedIsProxy(registration), 'joined actual unchanged registration required')
    const entities = joinedValue(registration, 'entities')
    joinedCheck(
      joinedArray(entities) && !joinedIsProxy(entities) && joinedValue(entities, 'length') === 0,
      'joined capture universe permits zero actual allocations only',
    )
    this.#assertJoinedNativeDispatch()
    this.#joinedPreparing = true
    const nonce = joinedFreeze({}),
      frame = AuthorityRuntimeReferences.#joinedSupplierFrame(new JoinedWeakRef(this), nonce, review)
    this.#joinedFrame = frame
    let prepared: PreparedRuntimeReferences | undefined
    try {
      reviewAuthorityReferenceSupplier(frame.review, () =>
        joinedApply(selectedRegistrationLifetime, manager, [registration, registry, 'before']),
      )
      const captures = this.#captureWork(batch, frame.review),
        before = this.#current()
      joinedCheck(
        captures.before === before && this.#lastObjectIdReport === captures.beforeReport,
        'joined capture prefix is not the actual current universe/diagnostic boundary',
      )
      const members = this.#members(universe, registry, frame.review),
        after = this.#build(captures.after, registry, universe, members, before.snapshot.namespace, registration)
      this.#assertJoinedUnchanged(before, after, captures)
      this.#reviewCaptures(captures, frame.review)
      assertJoinedEnvironment()
      joinedCheck(
        this.#scope === scope &&
          this.#captureScopeManager === manager &&
          joinedApply(joinedMapSize, this.#pending, []) === 0 &&
          joinedValue(manager, 'entities') === registry,
        'joined preparation changed its native owner or registry',
      )
      prepared = this.#prepare(before, after, universe, registry, registration, false, captures, batch, true)
      const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
        | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
        | undefined
      joinedCheck(
        binding && joinedApply(joinedDeref, binding.owner, []) === this,
        'actual joined Reference receipt required',
      )
      const work: JoinedCaptureUniverseWork = {
        token: binding.token,
        batch,
        scope: new JoinedWeakRef(scope),
        manager: new JoinedWeakRef(manager),
        registry: new JoinedWeakRef(registry),
        before: new JoinedWeakRef(before),
        after: new JoinedWeakRef(after),
        beforeReport: this.#lastObjectIdReport,
        afterReport: captures.report === undefined ? this.#lastObjectIdReport : captures.report,
        phase: 'prepared',
        epoch: this.#epoch,
        spatialGeneration: this.#spatialGeneration,
        operating: false,
      }
      joinedApply(joinedMapSet, this.#joinedUniverses, [binding.token, work])
      return prepared
    } catch (error) {
      if (prepared)
        try {
          prepared.discard()
        } catch (cleanup) {
          throw joinedFaults(error, cleanup)
        }
      throw error
    } finally {
      frame.close()
      this.#joinedFrame = null
      this.#joinedPreparing = false
    }
  }
  #assertJoinedNativeDispatch(): void {
    assertJoinedEnvironment()
    joinedCheck(this.#joinedScopeRaw, 'joined native Scope metadata expired')
    assertAuthorityRawPlanningData(this.#joinedScopeRaw)
    if (this.#joinedBindingRaw) assertAuthorityRawPlanningData(this.#joinedBindingRaw)
    const scope = this.#scope,
      manager = this.#captureScopeManager
    joinedCheck(scope && manager, 'joined native Scope expired')
    const engine = callbackFreeMetadataOwn(manager, 'gameEngine'),
      systems = callbackFreeMetadataOwn(manager, 'systems'),
      options = engine && callbackFreeMetadataOwn(engine.value, 'options'),
      headless = options && callbackFreeMetadataOwn(options.value, 'headless')
    joinedCheck(
      engine &&
        systems &&
        options &&
        headless?.value === true &&
        callbackFreeMetadataMap(systems.value, false) &&
        callbackFreeMetadataMap(scope.maps, true),
      'joined headless Map receiver path must be callback-free',
    )
    const count = callbackFreeMetadataArray(scope.mapRows)
    joinedCheck(count !== null && count <= 64, 'joined native mapRows every/DATA path changed')
    for (let i = 0; i < count; i++) {
      const pair = callbackFreeMetadataOwn(scope.mapRows, '' + i)?.value
      joinedCheck(callbackFreeMetadataArray(pair) === 2, 'joined native map pair changed')
      const id = callbackFreeMetadataOwn(pair, '0')?.value,
        map = callbackFreeMetadataOwn(pair, '1')?.value,
        mapId = callbackFreeMetadataOwn(map, 'id'),
        direct = callbackFreeMetadataOwn(map, 'entityManager')
      joinedCheck(mapId && mapId.value === id, 'joined map ID DATA path changed')
      if (direct) joinedCheck(direct.value === manager, 'joined map manager DATA changed')
      else {
        joinedCheck(
          callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager),
          'joined map manager getter changed',
        )
        const world = callbackFreeMetadataOwn(map, 'world'),
          actual = world && callbackFreeMetadataOwn(world.value, 'entityManager')
        joinedCheck(actual && actual.value === manager, 'joined map manager transitive DATA changed')
      }
    }
    for (const [object, key, expected] of [
      [this.#pending, 'get', joinedMapGet],
      [this.#pending, 'set', joinedMapSet],
      [this.#pending, 'delete', joinedMapDelete],
      [this.#pending, Symbol.iterator, Map.prototype[Symbol.iterator]],
      [this.#retired, 'has', WeakSet.prototype.has],
      [this.#retired, 'add', WeakSet.prototype.add],
    ] as const) {
      const own = joinedOwn(object, key)
      joinedCheck(
        !own || (joinedHasOwn(own, 'value') && own.value === expected),
        'joined private native dispatch changed',
      )
    }
  }
  static #joinedSupplierFrame(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    input: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): JoinedCaptureSupplierFrame {
    joinedCheck(
      typeof input === 'function' && !joinedIsProxy(input) && !joinedIsAsync(input),
      'fresh synchronous joined supplier review required',
    )
    let observer: AuthorityRuntimeReferenceCaptureSupplierReview | undefined = input,
      active = true,
      failed = false,
      fault: unknown
    const latch = (error: unknown) => {
      if (!failed) {
        failed = true
        fault = error
      }
    }
    const review: AuthorityRuntimeReferenceCaptureSupplierReview = <T>(body: () => T): T => {
      try {
        const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
        joinedCheck(
          active && observer && self && self.#joinedFrame?.token === token,
          'joined supplier scope is expired',
        )
        if (failed) throw fault
        self.#assertJoinedNativeDispatch()
        let result: T | undefined,
          bodyFailed = false,
          bodyFault: unknown
        try {
          result = reviewAuthorityReferenceSupplier(observer, () => {
            self.#joinedSupplierDepth++
            try {
              return body()
            } finally {
              self.#joinedSupplierDepth--
            }
          })
        } catch (error) {
          bodyFailed = true
          bodyFault = error
        }
        try {
          self.#assertJoinedNativeDispatch()
        } catch (error) {
          if (bodyFailed) throw joinedFaults(bodyFault, error)
          throw error
        }
        if (bodyFailed) throw bodyFault
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
        return result as T
      } catch (error) {
        latch(error)
        throw error
      }
    }
    // Owned tails need sticky exact-once faults and observer Promise rejection.
    // The legacy review contract stays unchanged for its existing callers.
    const reviewSuspended = (body: () => void): void => {
      let actualBody: (() => void) | undefined = body,
        invocationActive = true,
        called = false
      try {
        const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
        joinedCheck(
          active && observer && self && self.#joinedFrame?.token === token,
          'suspended supplier scope is expired',
        )
        if (failed) throw fault
        self.#assertJoinedNativeDispatch()
        let bodyFailed = false,
          bodyFault: unknown
        try {
          const observed = observer(() => {
            try {
              if (failed) throw fault
              joinedCheck(
                invocationActive && !called && actualBody,
                'suspended supplier must execute exactly once synchronously',
              )
              const current = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
              joinedCheck(
                active && current && current.#joinedFrame?.token === token,
                'suspended supplier scope is expired',
              )
              called = true
              current.#assertJoinedNativeDispatch()
              current.#joinedSupplierDepth++
              try {
                actualBody()
              } finally {
                current.#joinedSupplierDepth--
              }
            } catch (error) {
              latch(error)
              throw fault
            }
          })
          if (joinedIsPromise(observed)) {
            discardJoinedPromise(observed)
            joinedCheck(false, 'suspended supplier returned a Promise')
          }
          if (failed) throw fault
          joinedCheck(called, 'suspended supplier must execute exactly once synchronously')
        } catch (error) {
          bodyFailed = true
          bodyFault = error
          latch(error)
        }
        try {
          self.#assertJoinedNativeDispatch()
        } catch (error) {
          if (bodyFailed) throw joinedFaults(bodyFault, error)
          throw error
        }
        if (bodyFailed) throw bodyFault
        if (failed) throw fault
      } catch (error) {
        latch(error)
        throw error
      } finally {
        invocationActive = false
        actualBody = undefined
      }
    }
    return joinedFreeze({
      token,
      review,
      reviewSuspended,
      failed: () => failed,
      fault: () => fault,
      latch,
      close() {
        active = false
        observer = undefined
        fault = undefined
      },
    })
  }
  withCapturedUniverse<T>(
    prepared: PreparedRuntimeReferences,
    batch: AuthorityRuntimeCaptureBatch,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
    body: () => T,
  ): T {
    const binding =
        prepared && typeof prepared === 'object'
          ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
              | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
              | undefined)
          : undefined,
      work =
        binding && joinedApply(joinedDeref, binding.owner, []) === this
          ? (joinedApply(joinedMapGet, this.#joinedUniverses, [binding.token]) as JoinedCaptureUniverseWork | undefined)
          : undefined
    joinedCheck(
      work && work.batch === batch && !this.#joinedPreparing && !this.#joinedFrame && this.#joinedSupplierDepth === 0,
      'foreign, expired or reentrant joined universe scope',
    )
    joinedCheck(
      typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
      'synchronous joined metadata operation required',
    )
    const phase = () =>
      work.phase === 'prepared'
        ? 'before'
        : work.phase === 'applied'
          ? 'installed'
          : work.phase === 'published'
            ? 'published'
            : 'rollback-complete'
    joinedApply(capturedUniverseAssert, this, [prepared, batch, phase()])
    this.#assertJoinedNativeDispatch()
    const frame = AuthorityRuntimeReferences.#joinedSupplierFrame(new JoinedWeakRef(this), work.token, review)
    this.#joinedFrame = frame
    let value: T | undefined,
      bodyFailed = false,
      bodyFault: unknown,
      firstFailed = false,
      firstFault: unknown
    const errors: unknown[] = [],
      append = (error: unknown) =>
        joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
    try {
      value = body()
      if (joinedIsPromise(value)) {
        discardJoinedPromise(value)
        joinedCheck(false, 'joined metadata operation must finish synchronously')
      }
    } catch (error) {
      bodyFailed = true
      bodyFault = error
    }
    firstFailed = frame.failed()
    firstFault = frame.fault()
    if (firstFailed) append(firstFault)
    if (bodyFailed && (!firstFailed || !joinedSameValue(firstFault, bodyFault))) append(bodyFault)
    try {
      joinedApply(capturedUniverseAssert, this, [prepared, batch, phase()])
    } catch (error) {
      append(error)
    }
    try {
      this.#assertJoinedNativeDispatch()
    } catch (error) {
      let repeated = false
      for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) repeated = true
      if (!repeated) append(error)
    }
    frame.close()
    this.#joinedFrame = null
    if (errors.length === 1) throw errors[0]
    if (errors.length) {
      let result = errors[0]
      for (let i = 1; i < errors.length; i++) result = joinedFaults(result, errors[i])
      throw result
    }
    return value as T
  }
  assertCapturedUniverse(
    prepared: PreparedRuntimeReferences,
    batch: AuthorityRuntimeCaptureBatch,
    phase: AuthorityRuntimeCapturedUniversePhase,
  ): void {
    try {
      const binding =
          prepared && typeof prepared === 'object'
            ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
                | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
                | undefined)
            : undefined,
        work =
          binding && joinedApply(joinedDeref, binding.owner, []) === this
            ? (joinedApply(joinedMapGet, this.#joinedUniverses, [binding.token]) as
                | JoinedCaptureUniverseWork
                | undefined)
            : undefined
      joinedCheck(
        work &&
          work.batch === batch &&
          (phase === 'before' || phase === 'installed' || phase === 'rollback-complete' || phase === 'published') &&
          work.phase ===
            (phase === 'before'
              ? 'prepared'
              : phase === 'installed'
                ? 'applied'
                : phase === 'published'
                  ? 'published'
                  : 'rollback-complete'),
        'foreign, expired or wrong-phase joined capture universe',
      )
      const scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
        manager = joinedApply(joinedDeref, work.manager, []) as Manager | undefined,
        registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity> | undefined,
        state = joinedApply(
          joinedDeref,
          phase === 'installed' || phase === 'published' ? work.after : work.before,
          [],
        ) as State | undefined
      joinedCheck(
        scope &&
          manager &&
          registry &&
          state &&
          this.#scope === scope &&
          this.#captureScopeManager === manager &&
          this.#state === state &&
          this.#epoch === work.epoch &&
          this.#spatialGeneration === work.spatialGeneration,
        'joined native Reference prefix changed',
      )
      const actual = joinedOwn(manager, 'entities'),
        slot = joinedOwn(scope, 'manager')
      joinedCheck(
        slot &&
          joinedHasOwn(slot, 'value') &&
          slot.value === manager &&
          joinedManagerRegistryIs(manager, registry) &&
          state.registry === registry,
        'joined native registry identity changed',
      )
      joinedCheck(
        this.#lastObjectIdReport ===
          (phase === 'installed' || phase === 'published' ? work.afterReport : work.beforeReport),
        'joined ObjectID diagnostic prefix changed',
      )
    } catch (error) {
      this.#joinedFrame?.latch(error)
      throw error
    }
  }
  /** A Route revision may cross ONLY this active unchanged-allocation join.
   * Public revision tokens retain their original State identity semantics. */
  assertCapturedUniverseBeforeRevision(
    prepared: PreparedRuntimeReferences,
    batch: AuthorityRuntimeCaptureBatch,
    expected: object,
  ): void {
    try {
      const binding =
          prepared && typeof prepared === 'object'
            ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
                | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
                | undefined)
            : undefined,
        work =
          binding && joinedApply(joinedDeref, binding.owner, []) === this
            ? (joinedApply(joinedMapGet, this.#joinedUniverses, [binding.token]) as
                | JoinedCaptureUniverseWork
                | undefined)
            : undefined,
        frame = this.#joinedFrame
      joinedCheck(
        work &&
          work.batch === batch &&
          frame?.token === work.token &&
          this.#joinedSupplierDepth === 0 &&
          !this.#joinedPreparing,
        'Route revision requires its active actual joined Reference scope',
      )
      if (frame.failed()) throw frame.fault()
      joinedCheck(
        work.phase === 'prepared' || work.phase === 'applied' || work.phase === 'rollback-complete',
        'Route revision requires a live joined plan phase',
      )
      const phase = work.phase === 'prepared' ? 'before' : work.phase === 'applied' ? 'installed' : 'rollback-complete'
      joinedApply(capturedUniverseAssert, this, [prepared, batch, phase])
      this.#assertJoinedNativeDispatch()
      const before = joinedApply(joinedDeref, work.before, []) as State | undefined,
        token = before && joinedApply(joinedWeakGet, this.#allocationTokens, [before])
      joinedCheck(
        token && typeof token === 'object' && token === expected,
        'Route revision is not the exact joined before-State token',
      )
    } catch (error) {
      this.#joinedFrame?.latch(error)
      throw error
    }
  }
  /** A genuine sealed Ground journal can read its before links only during
   * the installed phase of the exact unchanged-allocation joined candidate. */
  matchesCapturedGroundBeforeRevision(
    allocations: AuthorityRuntimeReferenceCandidate,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    expected: object,
    observed: object,
  ): boolean {
    const frame = this.#joinedFrame
    if (!frame || this.#joinedPreparing || this.#joinedSupplierDepth !== 0) return false
    const work = joinedApply(joinedMapGet, this.#joinedUniverses, [frame.token]) as
        | JoinedCaptureUniverseWork
        | undefined,
      candidate = joinedApply(joinedMapGet, this.#pending, [frame.token]) as Candidate | undefined,
      binding = joinedApply(joinedWeakGet, joinedAllocationCandidates, [allocations]) as CandidateCapture | undefined
    if (
      !work ||
      work.phase !== 'applied' ||
      !candidate ||
      candidate.joinedToken !== work.token ||
      candidate.allocations !== allocations ||
      !binding ||
      joinedApply(joinedDeref, binding.owner, []) !== this ||
      joinedApply(joinedDeref, binding.manager, []) !== manager ||
      joinedApply(joinedDeref, binding.registry, []) !== registry
    )
      return false
    try {
      if (frame.failed()) throw frame.fault()
      this.#assertJoinedNativeDispatch()
      const scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
        before = joinedApply(joinedDeref, work.before, []) as State | undefined,
        after = joinedApply(joinedDeref, work.after, []) as State | undefined,
        actual = joinedOwn(manager, 'entities'),
        slot = scope && joinedOwn(scope, 'manager'),
        oldToken = before && joinedApply(joinedWeakGet, this.#allocationTokens, [before]),
        currentToken = after && joinedApply(joinedWeakGet, this.#allocationTokens, [after])
      joinedCheck(
        scope &&
          before &&
          after &&
          this.#scope === scope &&
          this.#captureScopeManager === manager &&
          joinedApply(joinedDeref, work.manager, []) === manager &&
          joinedApply(joinedDeref, work.registry, []) === registry &&
          this.#state === after &&
          this.#epoch === work.epoch &&
          this.#spatialGeneration === work.spatialGeneration &&
          candidate.applied &&
          !candidate.published &&
          candidate.after === after &&
          candidate.before === before,
        'Ground journal joined Reference phase changed',
      )
      joinedCheck(
        joinedManagerRegistryIs(manager, registry) &&
          slot &&
          joinedHasOwn(slot, 'value') &&
          slot.value === manager &&
          before.registry === registry &&
          after.registry === registry &&
          this.#lastObjectIdReport === work.afterReport,
        'Ground journal joined native registry changed',
      )
      joinedCheck(
        oldToken &&
          typeof oldToken === 'object' &&
          oldToken === expected &&
          currentToken &&
          typeof currentToken === 'object' &&
          currentToken === observed,
        'Ground journal requires exact before and observed current revision tokens',
      )
      return true
    } catch (error) {
      frame.latch(error)
      throw error
    }
  }
  #joinedReview(candidate: Candidate): AuthorityRuntimeReferenceCaptureSupplierReview | undefined {
    const frame = this.#joinedFrame,
      found = candidate.registrationToken
        ? (joinedApply(joinedMapGet, this.#registrationUniverses, [candidate.registrationToken]) as
            | RegisteredUniverseWork
            | undefined)
        : (joinedApply(joinedMapGet, this.#joinedUniverses, [candidate.joinedToken]) as
            | JoinedCaptureUniverseWork
            | undefined)
    if (!candidate.joinedToken && !candidate.registrationToken) return this.#joinedFrame?.review
    joinedCheck(
      found && frame?.token === found.token && this.#joinedSupplierDepth === 0,
      'joined candidate reader requires its fresh actual supplier scope',
    )
    const selected = this.#registrationFixedSelectedAllocationExecuting
    if (selected)
      joinedCheck(
        candidate === selected.candidate &&
          selected.context.kind === 'prepared' &&
          found === selected.context.work &&
          frame === selected.context.frame &&
          this.#state === selected.state &&
          candidate.before === selected.before &&
          candidate.after === selected.after &&
          candidate.universe === selected.universe &&
          candidate.registry === selected.registry,
        'fixed selected candidate reader changed its exact owned context',
      )
    else this.#assertJoinedNativeDispatch()
    return frame.review
  }
  #assertJoinedUnchanged(before: State, after: State, captures: CaptureWork): void {
    joinedCheck(
      before.registry === after.registry &&
        sameJoinedSnapshot(before.snapshot, after.snapshot) &&
        joinedApply(joinedMapSize, before.entries, []) === joinedApply(joinedMapSize, after.entries, []),
      'joined universe changed allocation/activation history',
    )
    joinedApply(joinedMapEach, before.entries, [
      (entry: Entry, key: string) => {
        const next = joinedApply(joinedMapGet, after.entries, [key]) as Entry | undefined,
          source = joinedApply(joinedMapGet, captures.after.entries, [key]) as Entry | undefined
        joinedCheck(
          next && source && next.current === source.current && !!next.binding === !!entry.binding,
          'joined current-ID prefix or binding membership changed',
        )
        for (const name of [
          'key',
          'memberKey',
          'originKind',
          'originKey',
          'sourceRowKey',
          'mapId',
          'type',
          'typeId',
          'prototypeId',
          'active',
          'incarnation',
          'rawObjectId',
        ] as const)
          joinedCheck(next.row[name] === entry.row[name], 'joined allocation row changed')
        joinedCheck(
          next.row.handle.low === entry.row.handle.low && next.row.handle.high === entry.row.handle.high,
          'joined native handle changed',
        )
        if (entry.binding) {
          const a = entry.binding,
            b = next.binding!
          for (const name of [
            'entity',
            'base',
            'basePrototype',
            'prototype',
            'type',
            'prototypeId',
            'components',
            'id',
            'sourcePath',
            'structure',
          ] as const)
            joinedCheck(a[name] === b[name], 'joined allocation binding identity changed')
          joinedCheck(
            a.tokens.length === b.tokens.length && a.parts.length === b.parts.length,
            'joined component count changed',
          )
          for (let i = 0; i < a.tokens.length; i++)
            joinedCheck(a.tokens[i] === b.tokens[i], 'joined component token changed')
          for (let i = 0; i < a.parts.length; i++) {
            const x = a.parts[i]!,
              y = b.parts[i]!
            joinedCheck(
              x.name === y.name && x.value === y.value && x.prototype === y.prototype,
              'joined component part changed',
            )
          }
        }
      },
    ])
  }
  /** Prepare the ordinary allocating table under a fresh native registration
   * supplier scope. This does not grant unchanged-allocation CAP authority. */
  prepareRegistrationUniverse(
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    registration: StagedEntityRegistration,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): PreparedRuntimeReferences {
    joinedCheck(
      !this.#registrationPreparing &&
        !this.#joinedPreparing &&
        !this.#joinedFrame &&
        joinedApply(joinedMapSize, this.#registrationUniverses, []) === 0 &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0 &&
        !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        joinedApply(joinedMapSize, this.#pending, []) === 0 &&
        !this.#objectIdBusy &&
        !this.#nativeLookupBusy,
      'registration universe requires its quiescent Reference owner',
    )
    this.#assertJoinedNativeDispatch()
    const scope = this.#scope!,
      manager = this.#captureScopeManager!,
      before = this.#state!,
      beforeRegistry = joinedValue(manager, 'entities') as ReadonlyMap<string, Entity>
    joinedCheck(
      before && before.registry === beforeRegistry && registry !== beforeRegistry,
      'allocating registration requires its actual new registry',
    )
    joinedCheck(
      readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared',
      'allocating registration is not prepared',
    )
    joinedCheck(
      !this.#registrationNativeMapContext && !this.#registrationNativeMapRead,
      'native Map registration preparation is nonreentrant',
    )
    this.#registrationPreparing = true
    const frame = AuthorityRuntimeReferences.#joinedSupplierFrame(new JoinedWeakRef(this), joinedFreeze({}), review)
    this.#joinedFrame = frame
    this.#registrationNativeMapContext = {
      nativeMapProtocol: false,
      kind: 'preparing',
      nonce: frame.token,
      frame,
      review,
      manager,
      registration,
      registry,
      beforeRegistry,
      before,
      epoch: this.#epoch,
      spatialGeneration: this.#spatialGeneration,
    }
    let prepared: PreparedRuntimeReferences | undefined
    try {
      const members = this.#members(universe, registry, frame.review),
        after = this.#build(before, registry, universe, members, before.snapshot.namespace, registration)
      joinedCheck(
        readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared' &&
          this.#state === before &&
          joinedValue(manager, 'entities') === beforeRegistry,
        'registration preparation changed its native owner',
      )
      prepared = this.#prepare(
        before,
        after,
        universe,
        registry,
        registration,
        false,
        undefined,
        undefined,
        false,
        true,
      )
      const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
        | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
        | undefined
      joinedCheck(
        binding && joinedApply(joinedDeref, binding.owner, []) === this,
        'actual allocating Reference receipt required',
      )
      const work: RegisteredUniverseWork = {
        token: binding.token,
        registration: new JoinedWeakRef(registration),
        scope: new JoinedWeakRef(scope),
        manager: new JoinedWeakRef(manager),
        beforeRegistry: new JoinedWeakRef(beforeRegistry),
        registry: new JoinedWeakRef(registry),
        before: new JoinedWeakRef(before),
        after: new JoinedWeakRef(after),
        phase: 'prepared',
        epoch: this.#epoch,
        spatialGeneration: this.#spatialGeneration,
        operating: false,
      }
      joinedApply(joinedMapSet, this.#registrationUniverses, [binding.token, work])
      if (frame.failed()) throw frame.fault()
      return prepared
    } catch (error) {
      // All pre-install cleanup is independent of the failed observer. The
      // actual registration owner still must unwind its physical allocation.
      if (prepared) {
        const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
          | { token: object }
          | undefined
        if (binding) {
          const c = joinedApply(joinedMapGet, this.#pending, [binding.token]) as Candidate | undefined
          joinedApply(joinedMapDelete, this.#pending, [binding.token])
          joinedApply(joinedMapDelete, this.#registrationUniverses, [binding.token])
          if (c) joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
        }
      }
      throw error
    } finally {
      this.#registrationNativeMapContext = null
      frame.close()
      this.#joinedFrame = null
      this.#registrationPreparing = false
    }
  }
  #registrationWork(prepared: PreparedRuntimeReferences): RegisteredUniverseWork {
    const binding =
        prepared && typeof prepared === 'object'
          ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
              | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
              | undefined)
          : undefined,
      work =
        binding && joinedApply(joinedDeref, binding.owner, []) === this
          ? (joinedApply(joinedMapGet, this.#registrationUniverses, [binding.token]) as
              | RegisteredUniverseWork
              | undefined)
          : undefined
    joinedCheck(work, 'foreign or expired allocating Reference universe')
    return work
  }
  #assertRegistrationUniverseState(prepared: PreparedRuntimeReferences, registration: StagedEntityRegistration): void {
    try {
      const work = this.#registrationWork(prepared),
        scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
        manager = joinedApply(joinedDeref, work.manager, []) as Manager | undefined,
        registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity> | undefined,
        beforeRegistry = joinedApply(joinedDeref, work.beforeRegistry, []) as ReadonlyMap<string, Entity> | undefined,
        state = joinedApply(
          joinedDeref,
          work.phase === 'applied' || work.phase === 'published' ? work.after : work.before,
          [],
        ) as State | undefined
      joinedCheck(
        scope &&
          manager &&
          registry &&
          beforeRegistry &&
          state &&
          joinedApply(joinedDeref, work.registration, []) === registration &&
          this.#scope === scope &&
          this.#captureScopeManager === manager &&
          this.#state === state &&
          this.#epoch === work.epoch &&
          this.#spatialGeneration === work.spatialGeneration,
        'allocating Reference native phase changed',
      )
      const phase = joinedRegistrationPhase(manager, registration, registry)
      joinedCheck(
        work.phase === 'prepared'
          ? phase === 'prepared' || phase === 'applied'
          : work.phase === 'applied'
            ? phase === 'applied' || phase === 'published'
            : work.phase === 'rollback-complete'
              ? phase === 'applied' || phase === 'finished'
              : phase === 'published',
        'Reference and physical registration phases differ',
      )
      joinedCheck(
        state.registry === (work.phase === 'applied' || work.phase === 'published' ? registry : beforeRegistry),
        'allocating Reference state registry changed',
      )
    } catch (error) {
      this.#joinedFrame?.latch(error)
      throw error
    }
  }
  assertRegistrationUniverse(prepared: PreparedRuntimeReferences, registration: StagedEntityRegistration): void {
    this.#assertRegistrationUniverseState(prepared, registration)
    try {
      this.#assertJoinedNativeDispatch()
    } catch (error) {
      this.#joinedFrame?.latch(error)
      throw error
    }
  }
  withRegistrationUniverse<T>(
    prepared: PreparedRuntimeReferences,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
    body: () => T,
  ): T {
    const work = this.#registrationWork(prepared),
      registration = joinedApply(joinedDeref, work.registration, []) as StagedEntityRegistration | undefined
    joinedCheck(
      registration &&
        !this.#registrationPreparing &&
        !this.#joinedPreparing &&
        !this.#joinedFrame &&
        this.#joinedSupplierDepth === 0,
      'foreign or reentrant allocating Reference operation',
    )
    joinedCheck(
      typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
      'synchronous registration metadata operation required',
    )
    this.assertRegistrationUniverse(prepared, registration)
    joinedCheck(
      !this.#registrationNativeMapContext && !this.#registrationNativeMapRead,
      'native Map registration operation is nonreentrant',
    )
    const frame = AuthorityRuntimeReferences.#joinedSupplierFrame(new JoinedWeakRef(this), work.token, review)
    this.#joinedFrame = frame
    const manager = joinedApply(joinedDeref, work.manager, []) as Manager,
      registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity>,
      beforeRegistry = joinedApply(joinedDeref, work.beforeRegistry, []) as ReadonlyMap<string, Entity>
    this.#registrationNativeMapContext = {
      nativeMapProtocol: false,
      kind: 'prepared',
      frame,
      review,
      manager,
      registration,
      registry,
      beforeRegistry,
      prepared,
      work,
    }
    let value: T | undefined,
      bodyFailed = false,
      bodyFault: unknown
    const errors: unknown[] = [],
      append = (error: unknown) => {
        for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) return
        joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
      }
    try {
      value = body()
      if (joinedIsPromise(value)) {
        discardJoinedPromise(value)
        joinedCheck(false, 'registration operation must finish synchronously')
      }
    } catch (error) {
      bodyFailed = true
      bodyFault = error
    }
    if (frame.failed()) append(frame.fault())
    if (bodyFailed) append(bodyFault)
    try {
      this.assertRegistrationUniverse(prepared, registration)
    } catch (error) {
      append(error)
    }
    this.#registrationNativeMapContext = null
    frame.close()
    this.#joinedFrame = null
    if (errors.length === 1) throw errors[0]
    if (errors.length) {
      let result = errors[0]
      for (let i = 1; i < errors.length; i++) result = joinedFaults(result, errors[i])
      throw result
    }
    return value as T
  }
  /** Pure admission for the genuine normal-registration spatial reader.
   * Candidate DATA or a caller-supplied reviewer cannot open this domain. */
  assertRegistrationCandidateScope(
    allocations: AuthorityRuntimeReferenceCandidate,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    registration: StagedEntityRegistration,
  ): void {
    const frame = this.#joinedFrame
    try {
      this.#assertJoinedNativeDispatch()
      let work: RegisteredUniverseWork | undefined, candidate: Candidate | undefined
      joinedApply(joinedMapEach, this.#registrationUniverses, [
        (row: RegisteredUniverseWork) => {
          const c = joinedApply(joinedMapGet, this.#pending, [row.token]) as Candidate | undefined
          if (c?.allocations === allocations) {
            work = row
            candidate = c
          }
        },
      ])
      joinedCheck(
        work &&
          candidate &&
          frame?.token === work.token &&
          this.#joinedSupplierDepth === 0 &&
          !this.#registrationPreparing &&
          !this.#joinedPreparing &&
          !work.operating,
        'spatial reader requires the active actual allocating Reference candidate',
      )
      if (frame.failed()) throw frame.fault()
      joinedCheck(
        work.phase === 'prepared' &&
          candidate.registrationToken === work.token &&
          candidate.registration === registration &&
          candidate.registry === registry &&
          !candidate.applied &&
          this.#state === candidate.before &&
          this.#epoch === candidate.baselineEpoch &&
          this.#epoch === work.epoch &&
          this.#spatialGeneration === work.spatialGeneration,
        'spatial Reference candidate is not its exact prepared native phase',
      )
      joinedCheck(
        joinedApply(joinedDeref, work.manager, []) === manager &&
          this.#captureScopeManager === manager &&
          joinedApply(joinedDeref, work.registry, []) === registry &&
          joinedApply(joinedDeref, work.registration, []) === registration,
        'spatial Reference candidate belongs to another native tuple',
      )
      joinedCheck(
        readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared',
        'spatial Reference candidate requires its actual prepared Manager registration',
      )
    } catch (error) {
      frame?.latch(error)
      throw error
    }
  }
  /** Use only within the current actual allocating operation. Forward this
   * separately into defining owners; it never opens or retains a new scope. */
  reviewRegistrationCurrentSupplier<T>(prepared: PreparedRuntimeReferences, body: () => T): T {
    const work = this.#registrationWork(prepared),
      frame = this.#joinedFrame
    joinedCheck(
      frame?.token === work.token && !this.#registrationPreparing && !this.#joinedPreparing,
      'registration supplier has no active actual Reference operation',
    )
    joinedCheck(
      typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
      'fresh synchronous registration supplier required',
    )
    if (frame.failed()) throw frame.fault()
    return frame.review(body)
  }
  #registrationOperation(
    work: RegisteredUniverseWork,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
  ): void {
    const token = work.token,
      candidate = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
    if (operation === 'discard') {
      joinedCheck(
        !work.operating && !this.#joinedFrame && this.#joinedSupplierDepth === 0 && work.phase !== 'applied',
        'allocating Reference discard requires its independent completed boundary',
      )
      if (candidate) {
        if (candidate.planningRewinds)
          joinedApply(joinedSetEach, candidate.planningRewinds, [
            (row: ReferencePlanningRewind) => {
              if (
                row.phase !== 'rebased' &&
                row.phase !== 'disposed' &&
                row.phase !== 'rolled-back' &&
                row.phase !== 'published'
              )
                row.phase = 'discarded'
            },
          ])
        joinedApply(joinedMapDelete, this.#pending, [token])
        joinedApply(joinedWeakAdd, this.#retired, [token])
        joinedApply(joinedWeakDelete, joinedAllocationCandidates, [candidate.allocations])
      }
      joinedApply(joinedMapDelete, this.#registrationUniverses, [token])
      if (candidate && !candidate.applied && candidate.universe !== candidate.before.universe) {
        const dispose = joinedValue(candidate.universe, 'dispose')
        joinedCheck(typeof dispose === 'function', 'native registration universe disposer required')
        joinedApply(dispose, candidate.universe, [])
      }
      return
    }
    const frame = this.#joinedFrame
    joinedCheck(
      frame?.token === token && !work.operating && this.#joinedSupplierDepth === 0,
      'allocating Reference phase requires its fresh actual supplier scope',
    )
    if (frame.failed()) throw frame.fault()
    joinedCheck(candidate && candidate.registrationToken === token, 'allocating Reference candidate was retired')
    work.operating = true
    if (operation === 'preflight') candidate.preflighted = false
    try {
      this.#operationBody(token, operation)
    } catch (error) {
      frame.latch(error)
      throw error
    } finally {
      work.operating = false
      if (operation === 'apply' && candidate.applied) {
        work.after = new JoinedWeakRef(candidate.after)
        work.phase = 'applied'
      } else if (operation === 'rollback' && !joinedApply(joinedMapGet, this.#pending, [token]))
        work.phase = 'rollback-complete'
      else if (operation === 'publish' && candidate.published) work.phase = 'published'
      work.epoch = this.#epoch
      work.spatialGeneration = this.#spatialGeneration
    }
  }

  prepareUniverse(
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    registration?: StagedEntityRegistration,
    captures?: AuthorityRuntimeCaptureBatch,
  ): PreparedRuntimeReferences {
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        !this.#registrationPreparing &&
        joinedApply(joinedMapSize, this.#registrationUniverses, []) === 0 &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'capture-only commit reserves the allocation table',
    )
    check(!this.#objectIdBusy && !this.#nativeLookupBusy, 'current-ID host is nonreentrant')
    const before = this.#current(),
      scope = this.#live()
    if (registration) scope.manager.assertStagedRegistration(registration)
    const members = this.#members(universe, registry)
    check(!registration || registration.entityRegistry === registry, 'foreign staged registry')
    const work = captures === undefined ? undefined : this.#captureWork(captures)
    return this.#prepare(
      before,
      this.#build(work?.after ?? before, registry, universe, members, before.snapshot.namespace, registration),
      universe,
      registry,
      registration,
      false,
      work,
      captures,
    )
  }
  #prepare(
    before: State,
    after: State,
    universe: AuthorityReferenceUniverse,
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
    strictMaps = false,
    captures?: CaptureWork,
    captureBatch?: AuthorityRuntimeCaptureBatch,
    joined = false,
    registered = false,
  ): PreparedRuntimeReferences {
    const native = joined || registered,
      token = native ? joinedFreeze({}) : {},
      owner = native ? new JoinedWeakRef(this) : new WeakRef(this),
      scope = this.#live(),
      allocations = AuthorityRuntimeReferences.#allocationCandidate(owner, token, scope.manager, registry, native)
    const candidate: Candidate = {
      before,
      after,
      baselineEpoch: this.#epoch,
      registration,
      universe,
      registry,
      strictMaps,
      allocations,
      captures,
      captureBatch,
      ...(joined ? { joinedToken: token } : registered ? { registrationToken: token } : {}),
      applied: false,
      appliedEpoch: -1,
      preflighted: false,
      published: false,
    }
    if (native) joinedApply(joinedMapSet, this.#pending, [token, candidate])
    else this.#pending.set(token, candidate)
    return AuthorityRuntimeReferences.#prepared(owner, token, allocations, native)
  }
  static #allocationCandidate(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    joined = false,
  ): AuthorityRuntimeReferenceCandidate {
    const shape: AuthorityRuntimeReferenceCandidate = { profile: 'prepared-reference-allocations-v1', version: 1 },
      cap = joined ? joinedFreeze(shape) : Object.freeze(shape)
    const binding: CandidateCapture = {
      owner,
      manager: joined ? new JoinedWeakRef(manager) : new WeakRef(manager),
      registry: joined ? new JoinedWeakRef(registry) : new WeakRef(registry),
      review(phase, materialize) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service.#joinedCandidateRead(token, () => service.#candidateRows(token, phase, materialize))
          : service.#candidateRows(token, phase, materialize)
      },
      member(actor, phase) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service.#joinedCandidateRead(token, () => service.#candidateMember(token, phase, actor))
          : service.#candidateMember(token, phase, actor)
      },
      selectedMember(actor, phase, registration) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service.#joinedCandidateRead(token, () =>
              service.#candidateSelectedMember(token, phase, actor, registration),
            )
          : service.#candidateSelectedMember(token, phase, actor, registration)
      },
      key(key, phase) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service.#joinedCandidateRead(token, () => service.#candidateKey(token, phase, key))
          : service.#candidateKey(token, phase, key)
      },
    }
    if (joined) {
      joinedApply(joinedWeakSet, joinedAllocationCandidates, [cap, binding])
      joinedApply(joinedWeakAdd, joinedAllocationKinds, [cap])
    } else allocationCandidates.set(cap, binding)
    return cap
  }
  #joinedCandidateRead<T>(token: object, body: () => T): T {
    const frame = this.#joinedFrame
    if (frame?.token === token) {
      if (frame.failed()) throw frame.fault()
      try {
        return body()
      } catch (error) {
        frame.latch(error)
        throw error
      }
    }
    return body()
  }
  #candidateState(token: object, phase: AuthorityRuntimeReferenceCandidatePhase): Candidate {
    const retained = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
    if (retained?.joinedToken || retained?.registrationToken) this.#joinedReview(retained)
    const scope = this.#live(),
      c = retained?.joinedToken || retained?.registrationToken ? retained : this.#pending.get(token)
    check(c && (phase === 'before' || phase === 'installed'), 'expired allocation candidate or invalid phase')
    if (phase === 'before')
      check(
        !c.applied &&
          this.#state === c.before &&
          this.#epoch === c.baselineEpoch &&
          scope.manager.entities === c.before.registry,
        'allocation candidate was superseded',
      )
    else
      check(
        c.applied &&
          !c.published &&
          this.#state === c.after &&
          this.#epoch === c.appliedEpoch &&
          scope.manager.entities === c.registry,
        'allocation candidate is not installed',
      )
    this.#joinedReview(c)
    if (c.registration) {
      if (c.registrationToken)
        reviewManagerNativeRegistrationPreflight(scope.manager, c.registration, c.registry, this.#joinedFrame!.review)
      else if (this.#joinedFrame)
        callAuthorityReferenceSupplier<void>(this.#joinedFrame.review, scope.manager, 'assertStagedRegistration', [
          c.registration,
        ])
      else scope.manager.assertStagedRegistration(c.registration)
    }
    return c
  }
  #candidateMember(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    actor: AuthorityEntity,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const c = this.#candidateState(token, phase),
      entry = c.after.actors.get(actor as unknown as Entity)
    if (!entry?.binding) return null
    const binding = entry.binding
    this.#checkBinding(binding, phase === 'installed')
    check(
      binding.entity === (actor as unknown) &&
        (this.#joinedFrame ? this.#joinedMapValue(c.registry, binding.id) : c.registry.get(binding.id)) ===
          binding.entity,
      'candidate allocation identity differs',
    )
    if (binding.lease)
      check(
        this.#joinedFrame
          ? callAuthorityReferenceSupplier<boolean>(this.#joinedFrame.review, binding.lease, 'isCurrent', [])
          : binding.lease.isCurrent(),
        'candidate allocation lease expired',
      )
    else {
      check(phase === 'before' && c.registration, 'candidate allocation lacks registered lifetime')
      c.registrationToken
        ? assertManagerNativeRegistrationEntity(this.#live().manager, c.registration, c.registry, binding.entity)
        : this.#live().manager.assertStagedEntityRegistration(binding.entity, c.registration)
    }
    return Object.freeze({
      row: Object.freeze({ ...entry.row, ...entry.current }),
      actor: binding.entity as unknown as AuthorityEntity,
    })
  }
  /** Named selected candidate only. Current State and candidate before/after
   * remain distinct roles throughout physical registration. */
  #fixedSelectedAllocationSelection(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    actor: AuthorityEntity,
    registration?: StagedEntityRegistration,
  ): SelectedAllocationSelection | null {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return null
    try {
      const context = this.#registrationNativeMapContext,
        frame = this.#joinedFrame,
        scope = this.#scope,
        state = this.#state
      if (
        !context ||
        context.kind !== 'prepared' ||
        !frame ||
        frame !== context.frame ||
        frame.failed() ||
        !scope ||
        !state ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedBindingExecuting ||
        this.#registrationFixedCurrentBindingExecuting ||
        this.#registrationFixedCurrentAllocationExecuting ||
        this.#registrationFixedSelectedAllocationExecuting
      )
        return null
      if (
        (phase !== 'before' && phase !== 'installed') ||
        token !== frame.token ||
        registration !== context.registration ||
        !actor ||
        typeof actor !== 'object' ||
        joinedIsProxy(actor) ||
        !joinedFixedIteratorDispatch()
      )
        return null
      this.#assertJoinedNativeDispatch()
      if (
        this.#registrationWork(context.prepared) !== context.work ||
        joinedApply(joinedMapGet, this.#registrationUniverses, [token]) !== context.work
      )
        return null
      joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
      const candidate = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
      if (
        !candidate ||
        joinedDataLookup(candidate, 'joinedToken') !== undefined ||
        joinedValue(candidate, 'registrationToken') !== token ||
        joinedValue(candidate, 'registration') !== registration ||
        joinedValue(candidate, 'registry') !== context.registry
      )
        return null
      const before = joinedValue(candidate, 'before') as State,
        after = joinedValue(candidate, 'after') as State,
        registry = joinedValue(candidate, 'registry') as ReadonlyMap<string, Entity>,
        universe = joinedValue(candidate, 'universe') as AuthorityReferenceUniverse,
        manager = joinedValue(scope, 'manager') as Manager,
        history = joinedValue(scope, 'sourceHistory'),
        sourceRows = joinedValue(scope, 'sourceRows'),
        applied = joinedValue(candidate, 'applied'),
        published = joinedValue(candidate, 'published'),
        managerRegistry = joinedValue(manager, 'entities'),
        managerPhase = readManagerNativeRegistrationPhase(manager, registration, registry)
      if (
        manager !== context.manager ||
        history ||
        !sourceRows ||
        typeof applied !== 'boolean' ||
        typeof published !== 'boolean'
      )
        return null
      if (phase === 'before') {
        if (
          applied ||
          state !== before ||
          this.#epoch !== joinedValue(candidate, 'baselineEpoch') ||
          managerRegistry !== joinedValue(before, 'registry') ||
          managerPhase !== 'prepared'
        )
          return null
      } else if (
        !applied ||
        published ||
        state !== after ||
        this.#epoch !== joinedValue(candidate, 'appliedEpoch') ||
        managerRegistry !== registry ||
        (managerPhase !== 'applied' && managerPhase !== 'published')
      )
        return null
      const actors = joinedValue(after, 'actors')
      if (
        !joinedIsMap(actors) ||
        joinedIsProxy(actors) ||
        joinedDataLookup(actors, 'get') !== joinedMapGet ||
        !joinedRegistryBrand(registry) ||
        joinedIsProxy(registry) ||
        !joinedRegistryDispatch(registry)
      )
        return null
      const entry = joinedApply(joinedMapGet, actors, [actor]) as Entry | undefined
      if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding || joinedValue(binding, 'entity') !== actor) return null
      const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
        lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
        row = joinedValue(entry, 'row'),
        source = joinedValue(row, 'sourceRowKey'),
        lineage = joinedValue(member, 'lineage')
      if (
        !structure ||
        !lease ||
        typeof source !== 'string' ||
        joinedValue(lineage, 'kind') !== 'initial-source' ||
        joinedValue(lineage, 'sourceRowKey') !== source ||
        joinedValue(member, 'entity') !== actor ||
        joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
      )
        return null
      if (
        registryMapGet(registry, joinedValue(binding, 'id')) !== actor ||
        !joinedCurrentSpreadImage(row, joinedValue(entry, 'current'))
      )
        return null
      return isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager) &&
        isFixedAllocationStructureIdentityCallbackFree(structure, manager, actor as unknown as Entity) &&
        joinedSelectedLeaseMetadata(manager, actor as unknown as Entity, lease) &&
        isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(member, universe, manager, registry, frame.review)
        ? { candidate, before, after, state, scope, entry, binding, registry, universe, actor, registration, lease }
        : null
    } catch {
      return null
    }
  }
  #fixedSelectedAllocationLease(binding: Binding): boolean {
    const read = this.#registrationFixedSelectedAllocationExecuting,
      lease = binding.lease
    joinedCheck(
      read &&
        read.binding === binding &&
        read.entry &&
        read.candidate &&
        read.candidate.after === read.after &&
        read.entry.binding === binding &&
        read.state === this.#state &&
        lease &&
        lease === read.lease,
      'fixed selected lease invocation changed',
    )
    // Same actual semantic method; only its precisely proved wrapper is absent.
    joinedCheck(
      joinedManagerProxyMatches(joinedIsProxy) &&
        joinedSelectedLeaseMetadata(read.context.manager, binding.entity, lease),
      'fixed selected lease provider metadata changed',
    )
    return lease.isCurrent()
  }
  #performFixedSelectedAllocation(read: RegistrationFixedSelectedAllocation, native: boolean): unknown {
    const token = read.token,
      actor = read.actor,
      registration = read.registration
    joinedCheck(
      read.context.kind === 'prepared' &&
        token &&
        actor &&
        registration &&
        read.state === this.#state &&
        read.scope === this.#scope &&
        !read.executed &&
        !read.duplicate,
      'fixed selected allocation requires its actual candidate lookup',
    )
    if (native) {
      const selected = this.#fixedSelectedAllocationSelection(token, read.phase, actor, registration)
      joinedCheck(
        selected &&
          selected.candidate === read.candidate &&
          selected.before === read.before &&
          selected.after === read.after &&
          selected.state === read.state &&
          selected.scope === read.scope &&
          selected.entry === read.entry &&
          selected.binding === read.binding &&
          selected.registry === read.registry &&
          selected.universe === read.universe &&
          selected.lease === read.lease,
        'fixed selected allocation callback-free admission changed',
      )
    }
    read.executed = true
    if (native) this.#registrationFixedSelectedAllocationExecuting = read
    try {
      read.value = this.#candidateSelectedMemberBody(token, read.phase, actor, registration)
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedSelectedAllocationExecuting = null
    }
    return undefined
  }
  static #fixedSelectedAllocationFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed selected allocation fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-selected-allocation', 'fixed selected allocation fallback request changed')
      return self.#performFixedSelectedAllocation(actual, false)
    }
  }
  #reviewFixedSelectedAllocation(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    selected: SelectedAllocationSelection,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedSelectedAllocation,
      'fixed selected allocation is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedSelectedAllocation = {
        kind: 'fixed-selected-allocation',
        request,
        nonce,
        context,
        token,
        phase,
        ...selected,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedSelectedAllocation = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedSelectedAllocationFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request]),
          promised = joinedIsPromise(result),
          actualPromise = joinedIsPromise(read.value)
        if (promised) discardJoinedPromise(result)
        if (actualPromise) discardJoinedPromise(read.value as object)
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed selected allocation must execute exactly once')
        if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(
          read.state === this.#state &&
            read.candidate === joinedApply(joinedMapGet, this.#pending, [token]) &&
            read.candidate?.before === read.before &&
            read.candidate?.after === read.after,
          'fixed selected allocation changed its actual candidate',
        )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return read.value as AuthorityRuntimeReferenceCandidateRow | null
    } finally {
      read.token = null
      read.candidate = null
      read.before = null
      read.after = null
      read.state = null
      read.scope = null
      read.entry = null
      read.binding = null
      read.registry = null
      read.universe = null
      read.actor = null
      read.registration = null
      read.lease = null
      read.value = undefined
      this.#registrationFixedSelectedAllocationExecuting = null
      this.#registrationFixedSelectedAllocation = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #candidateSelectedState(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    registration?: StagedEntityRegistration,
  ): Candidate {
    const retained = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
    if (retained?.joinedToken || retained?.registrationToken) this.#joinedReview(retained)
    const scope = this.#live(),
      c = retained?.joinedToken || retained?.registrationToken ? retained : this.#pending.get(token)
    check(c && (phase === 'before' || phase === 'installed'), 'expired allocation candidate or invalid phase')
    this.#joinedReview(c)
    if (phase === 'before')
      check(
        !c.applied &&
          this.#state === c.before &&
          this.#epoch === c.baselineEpoch &&
          scope.manager.entities === c.before.registry,
        'allocation candidate was superseded',
      )
    else
      check(
        c.applied &&
          !c.published &&
          this.#state === c.after &&
          this.#epoch === c.appliedEpoch &&
          scope.manager.entities === c.registry,
        'allocation candidate is not installed',
      )
    check(c.registration === registration, 'selected candidate registration differs')
    if (registration) {
      if (c.registrationToken) {
        const actual = readManagerNativeRegistrationPhase(scope.manager, registration, c.registry)
        check(
          phase === 'before' ? actual === 'prepared' : actual === 'applied' || actual === 'published',
          'selected native registration phase differs',
        )
      } else selectedRegistrationLifetime.call(scope.manager, registration, c.registry, phase)
    }
    return c
  }
  #candidateSelectedMember(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    actor: AuthorityEntity,
    registration?: StagedEntityRegistration,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    joinedCheck(!this.#registrationFixedSelectedAllocationExecuting, 'fixed selected allocation is nonreentrant')
    const selected = this.#registrationFixedSelectedAllocation
      ? null
      : this.#fixedSelectedAllocationSelection(token, phase, actor, registration)
    return selected
      ? this.#reviewFixedSelectedAllocation(token, phase, selected)
      : this.#candidateSelectedMemberBody(token, phase, actor, registration)
  }
  #candidateSelectedMemberBody(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    actor: AuthorityEntity,
    registration?: StagedEntityRegistration,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const c = this.#candidateSelectedState(token, phase, registration),
      entry = c.after.actors.get(actor as unknown as Entity)
    if (!entry?.binding) return null
    const binding = entry.binding
    this.#checkBinding(binding, phase === 'installed')
    check(
      binding.entity === (actor as unknown) &&
        (this.#joinedFrame ? this.#joinedMapValue(c.registry, binding.id) : c.registry.get(binding.id)) ===
          binding.entity,
      'candidate allocation identity differs',
    )
    if (binding.lease)
      check(
        this.#registrationFixedSelectedAllocationExecuting
          ? this.#fixedSelectedAllocationLease(binding)
          : this.#joinedFrame
            ? callAuthorityReferenceSupplier<boolean>(this.#joinedFrame.review, binding.lease, 'isCurrent', [])
            : binding.lease.isCurrent(),
        'candidate allocation lease expired',
      )
    else {
      check(phase === 'before' && registration, 'candidate allocation lacks registered lifetime')
      c.registrationToken
        ? assertManagerNativeRegistrationEntity(this.#live().manager, registration, c.registry, binding.entity)
        : this.#live().manager.assertStagedEntityRegistration(binding.entity, registration)
    }
    check(
      this.#candidateSelectedState(token, phase, registration) === c,
      'selected candidate changed during its allocation review',
    )
    return Object.freeze({
      row: Object.freeze({ ...entry.row, ...entry.current }),
      actor: binding.entity as unknown as AuthorityEntity,
    })
  }
  #candidateKey(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    key: string,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const c = this.#candidateState(token, phase),
      entry = c.after.entries.get(key)
    if (!entry) return null
    if (entry.binding) {
      const member = this.#candidateMember(token, phase, entry.binding.entity as unknown as AuthorityEntity)
      check(member?.row.key === key, 'candidate indexed allocation identity differs')
      return member
    }
    return Object.freeze({ row: Object.freeze({ ...entry.row, ...entry.current }), actor: null })
  }
  #candidateRowCheck(c: Candidate, scope: Scope, entry: Entry, phase: AuthorityRuntimeReferenceCandidatePhase): void {
    if (entry.binding) {
      const binding = entry.binding
      this.#checkBinding(binding, phase === 'installed')
      if (binding.lease)
        check(
          (this.#registrationFixedInstalledBindingExecuting
            ? this.#fixedInstalledBindingLease(binding)
            : this.#registrationFixedBindingExecuting
              ? binding.lease.isCurrent()
              : this.#joinedFrame
                ? callAuthorityReferenceSupplier<boolean>(this.#joinedFrame.review, binding.lease, 'isCurrent', [])
                : binding.lease.isCurrent()) &&
            (this.#joinedFrame ? this.#joinedMapValue(c.registry, binding.id) : c.registry.get(binding.id)) ===
              binding.entity,
          'candidate allocation lease expired',
        )
      else {
        check(phase === 'before' && c.registration, 'candidate allocation lacks registered lifetime')
        c.registrationToken
          ? assertManagerNativeRegistrationEntity(scope.manager, c.registration, c.registry, binding.entity)
          : scope.manager.assertStagedEntityRegistration(binding.entity, c.registration)
      }
    }
  }
  /** Installed candidate reads retain the original true binding/member/lease
   * order; only contiguous native initial Source rows share a boundary. */
  /** Full original installation row, including output construction. Only
   * this owned row operation may use the prepared-before/candidate-map split. */
  #installBindingRow(scope: Scope, entries: Map<string, Entry>, strictMaps: boolean, key: string, entry: Entry): void {
    const b = entry.binding
    if (!b) {
      entries.set(key, entry)
      return
    }
    this.#checkBinding(b, true)
    check(
      (this.#joinedFrame ? this.#joinedMapValue(scope.manager.entities, b.id) : scope.manager.entities.get(b.id)) ===
        b.entity &&
        b.entity.map &&
        (this.#joinedFrame ? this.#joinedMapValue(scope.maps, b.entity.map.id!) : scope.maps.get(b.entity.map.id!)) ===
          b.entity.map,
      'final execution map or registration missing',
    )
    check(!strictMaps || entry.row.mapId === b.entity.map.id, 'restored physical map differs from saved registry')
    b.lease ??= this.#joinedFrame
      ? callAuthorityReferenceSupplier<EntityAllocationLease>(
          this.#joinedFrame.review,
          scope.manager,
          'captureEntityAllocation',
          [b.entity],
        )
      : scope.manager.captureEntityAllocation(b.entity)
    entries.set(key, {
      row: Object.freeze({ ...entry.row, mapId: b.entity.map.id! }),
      binding: b,
      current: entry.current,
    })
  }
  #installBindingPair(scope: Scope, entries: Map<string, Entry>, strictMaps: boolean, pair: [string, Entry]): void {
    const [key, entry] = pair
    this.#installBindingRow(scope, entries, strictMaps, key, entry)
  }
  #installBindingsRunScope(
    c: Candidate,
    scope: Scope,
    state: State,
    entries: Map<string, Entry>,
    strictMaps: boolean,
    iterator?: Iterator<[string, Entry]>,
    next?: Function,
  ): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const context = this.#registrationNativeMapContext,
        frame = this.#joinedFrame
      if (
        !context ||
        context.kind !== 'prepared' ||
        !context.nativeMapProtocol ||
        context.frame !== frame ||
        frame.failed() ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationInstallBindingsExecuting
      )
        return false
      if (
        context.work.phase !== 'prepared' ||
        !context.work.operating ||
        !c.preflighted ||
        c.applied ||
        c.published ||
        c.registrationToken !== context.work.token ||
        c.registration !== context.registration ||
        c.registry !== context.registry ||
        c.after !== state ||
        c.after.registry !== context.registry ||
        c.universe !== state.universe ||
        strictMaps !== c.strictMaps ||
        this.#state !== c.before ||
        this.#epoch !== c.baselineEpoch ||
        this.#scope !== scope
      )
        return false
      if (
        joinedApply(joinedMapGet, this.#pending, [context.work.token]) !== c ||
        !joinedFixedIteratorDispatch(iterator, next)
      )
        return false
      this.#assertJoinedNativeDispatch()
      joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
      const manager = joinedValue(scope, 'manager') as Manager,
        sourceRows = joinedValue(scope, 'sourceRows')
      if (
        manager !== context.manager ||
        joinedValue(scope, 'sourceHistory') ||
        !sourceRows ||
        !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager) ||
        joinedValue(manager, 'entities') !== c.registry ||
        readManagerNativeRegistrationPhase(manager, context.registration, c.registry) !== 'applied'
      )
        return false
      if (
        !joinedRegistryBrand(c.registry) ||
        joinedIsProxy(c.registry) ||
        !joinedRegistryDispatch(c.registry) ||
        !joinedIsMap(state.entries) ||
        joinedIsProxy(state.entries) ||
        joinedDataLookup(state.entries, joinedIterator) !== joinedMapEntries ||
        !joinedIsMap(state.actors) ||
        joinedIsProxy(state.actors) ||
        joinedDataLookup(state.actors, 'get') !== joinedMapGet
      )
        return false
      if (!joinedIsMap(entries) || joinedIsProxy(entries) || joinedDataLookup(entries, 'set') !== joinedMapSet)
        return false
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return false
      for (let i = 0; i < rows; i++) {
        const pair = joinedValue(mapRows, '' + i)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return false
      }
      return true
    } catch {
      return false
    }
  }
  #installBindingsRunRow(c: Candidate, scope: Scope, state: State, pair: [string, Entry]): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      if (callbackFreeMetadataArray(pair) !== 2 || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
      const key = joinedValue(pair, '0'),
        entry = joinedValue(pair, '1') as Entry,
        binding = joinedValue(entry, 'binding') as Binding | null
      if (typeof key !== 'string' || !binding || joinedApply(joinedMapGet, state.entries, [key]) !== entry) return false
      const manager = joinedValue(scope, 'manager') as Manager,
        entity = joinedValue(binding, 'entity') as Entity,
        structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
        lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
        row = joinedValue(entry, 'row'),
        source = joinedValue(row, 'sourceRowKey'),
        lineage = joinedValue(member, 'lineage'),
        id = joinedValue(binding, 'id'),
        map = joinedValue(entity, 'map'),
        mapId = map && joinedValue(map, 'id')
      if (
        !structure ||
        !lease ||
        typeof id !== 'string' ||
        typeof mapId !== 'string' ||
        joinedValue(row, 'key') !== key ||
        typeof source !== 'string' ||
        joinedValue(lineage, 'kind') !== 'initial-source' ||
        joinedValue(lineage, 'sourceRowKey') !== source ||
        joinedValue(member, 'entity') !== entity ||
        joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
      )
        return false
      if (
        registryMapGet(c.registry, id) !== entity ||
        joinedApply(joinedMapGet, state.actors, [entity]) !== entry ||
        joinedApply(joinedMapGet, scope.maps, [mapId]) !== map ||
        !joinedCurrentSpreadImage(row, row)
      )
        return false
      // entry.current is copied by identity, never inspected as a projection.
      joinedValue(entry, 'current')
      return (
        isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
        isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
        isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
          member,
          c.universe,
          manager,
          c.registry,
          this.#joinedFrame!.review,
        )
      )
    } catch {
      return false
    }
  }
  #performInstallBindingsRun(read: RegistrationInstallBindingsRun, native: boolean): unknown {
    joinedCheck(
      read.context.kind === 'prepared' &&
        read.candidate &&
        read.scope &&
        read.state &&
        read.after &&
        read.registry &&
        read.universe &&
        read.entries &&
        read.iterator &&
        read.next &&
        read.pair &&
        !read.executed &&
        !read.duplicate,
      'install bindings run requires its actual candidate cursor',
    )
    if (native)
      joinedCheck(
        this.#installBindingsRunScope(
          read.candidate,
          read.scope,
          read.after,
          read.entries,
          read.strictMaps,
          read.iterator,
          read.next,
        ) && this.#installBindingsRunRow(read.candidate, read.scope, read.after, read.pair),
        'install bindings callback-free admission changed',
      )
    read.executed = true
    if (native) this.#registrationInstallBindingsExecuting = read
    try {
      do {
        if (native) {
          read.entry = joinedValue(read.pair, '1') as Entry
          read.binding = joinedValue(read.entry, 'binding') as Binding
        }
        this.#installBindingPair(read.scope, read.entries, read.strictMaps, read.pair)
        const step = joinedApply(read.next, read.iterator, []) as IteratorResult<[string, Entry]>
        if (step.done) {
          read.done = true
          read.pair = null
          break
        }
        read.pair = step.value
      } while (native && this.#installBindingsRunRow(read.candidate, read.scope, read.after, read.pair))
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationInstallBindingsExecuting = null
    }
    read.value = undefined
    return undefined
  }
  static #installBindingsRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired install bindings fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-install-bindings-run', 'install bindings fallback request changed')
      return self.#performInstallBindingsRun(actual, false)
    }
  }
  #reviewInstallBindingsRun(
    c: Candidate,
    scope: Scope,
    state: State,
    entries: Map<string, Entry>,
    strictMaps: boolean,
    pair: [string, Entry],
    iterator: Iterator<[string, Entry]>,
    next: Function,
  ): { pair: [string, Entry] | null; done: boolean } {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationInstallBindingsRun,
      'install bindings run is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationInstallBindingsRun = {
        kind: 'fixed-install-bindings-run',
        request,
        nonce,
        context,
        candidate: c,
        scope,
        state: c.before,
        after: state,
        registry: c.registry,
        universe: c.universe,
        entries,
        strictMaps,
        pair,
        entry: null,
        binding: null,
        iterator,
        next,
        done: false,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationInstallBindingsRun = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#installBindingsRunFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request])
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'install bindings run must execute exactly once')
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(
          this.#scope === scope &&
            this.#state === c.before &&
            this.#epoch === c.baselineEpoch &&
            !c.applied &&
            !c.published &&
            c.after === state &&
            joinedValue(context.manager, 'entities') === c.registry,
          'install bindings prepared candidate prefix changed',
        )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return { pair: read.pair, done: read.done }
    } finally {
      read.candidate = null
      read.scope = null
      read.state = null
      read.after = null
      read.registry = null
      read.universe = null
      read.entries = null
      read.pair = null
      read.entry = null
      read.binding = null
      read.iterator = null
      read.next = null
      read.value = undefined
      this.#registrationInstallBindingsExecuting = null
      this.#registrationInstallBindingsRun = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #reviewInstallBindings(
    c: Candidate,
    scope: Scope,
    state: State,
    entries: Map<string, Entry>,
    strictMaps: boolean,
  ): boolean {
    if (!this.#installBindingsRunScope(c, scope, state, entries, strictMaps)) return false
    // These are the original Map GetIterator and captured next. Each actual
    // pair still executes the original Array destructuring in the row helper.
    const iterator = state.entries[Symbol.iterator](),
      next = iterator.next
    let step = joinedApply(next, iterator, []) as IteratorResult<[string, Entry]>
    while (!step.done) {
      try {
        if (
          this.#installBindingsRunScope(c, scope, state, entries, strictMaps, iterator, next) &&
          this.#installBindingsRunRow(c, scope, state, step.value)
        ) {
          const result = this.#reviewInstallBindingsRun(
            c,
            scope,
            state,
            entries,
            strictMaps,
            step.value,
            iterator,
            next,
          )
          if (result.done) break
          step = { done: false, value: result.pair! }
        } else {
          this.#installBindingPair(scope, entries, strictMaps, step.value)
          step = joinedApply(next, iterator, []) as IteratorResult<[string, Entry]>
        }
      } catch (error) {
        try {
          const close = iterator.return
          if (close !== undefined && close !== null) joinedApply(close, iterator, [])
        } catch {}
        throw error
      }
    }
    return true
  }
  #installedBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const context = this.#registrationNativeMapContext,
        frame = this.#joinedFrame
      if (
        !context ||
        context.kind !== 'prepared' ||
        !context.nativeMapProtocol ||
        context.frame !== frame ||
        frame.failed() ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedInstalledBindingExecuting
      )
        return false
      if (
        context.work.phase !== 'applied' ||
        !c.applied ||
        c.published ||
        c.registrationToken !== context.work.token ||
        c.registration !== context.registration ||
        c.registry !== context.registry ||
        c.after.registry !== context.registry ||
        this.#state !== c.after ||
        this.#epoch !== c.appliedEpoch ||
        this.#scope !== scope
      )
        return false
      if (
        joinedApply(joinedMapGet, this.#pending, [context.work.token]) !== c ||
        !joinedFixedIteratorDispatch(iterator, next)
      )
        return false
      this.#assertJoinedNativeDispatch()
      joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
      const manager = joinedValue(scope, 'manager') as Manager,
        sourceRows = joinedValue(scope, 'sourceRows')
      if (
        manager !== context.manager ||
        joinedValue(scope, 'sourceHistory') ||
        joinedValue(manager, 'entities') !== c.registry ||
        !joinedRegistryBrand(c.registry) ||
        joinedIsProxy(c.registry) ||
        !joinedRegistryDispatch(c.registry) ||
        !joinedIsMap(c.after.entries) ||
        joinedIsProxy(c.after.entries) ||
        joinedDataLookup(c.after.entries, 'values') !== joinedMapValues ||
        !joinedIsMap(c.after.actors) ||
        joinedIsProxy(c.after.actors) ||
        joinedDataLookup(c.after.actors, 'get') !== joinedMapGet ||
        c.after.universe !== c.universe
      )
        return false
      if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return false
      for (let i = 0; i < rows; i++) {
        const pair = joinedValue(mapRows, '' + i)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return false
      }
      return true
    } catch {
      return false
    }
  }
  #installedBindingRunRow(c: Candidate, scope: Scope, entry: Entry): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding) return false
      const manager = joinedValue(scope, 'manager') as Manager,
        entity = joinedValue(binding, 'entity') as Entity,
        structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
        lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
        row = joinedValue(entry, 'row'),
        source = joinedValue(row, 'sourceRowKey'),
        lineage = joinedValue(member, 'lineage'),
        id = joinedValue(binding, 'id')
      if (
        !structure ||
        !lease ||
        typeof id !== 'string' ||
        typeof source !== 'string' ||
        joinedValue(lineage, 'kind') !== 'initial-source' ||
        joinedValue(lineage, 'sourceRowKey') !== source ||
        joinedValue(member, 'entity') !== entity ||
        joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
      )
        return false
      if (registryMapGet(c.registry, id) !== entity || joinedApply(joinedMapGet, c.after.actors, [entity]) !== entry)
        return false
      return (
        isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
        isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
        isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
          member,
          c.universe,
          manager,
          c.registry,
          this.#joinedFrame!.review,
        )
      )
    } catch {
      return false
    }
  }
  #fixedInstalledBindingLease(binding: Binding): boolean {
    const read = this.#registrationFixedInstalledBindingExecuting,
      lease = binding.lease
    joinedCheck(
      read &&
        read.candidate &&
        read.state === this.#state &&
        read.state === read.candidate.after &&
        read.binding === binding &&
        read.entry?.binding === binding &&
        lease,
      'fixed installed native lease invocation changed',
    )
    joinedCheck(
      joinedManagerProxyMatches(joinedIsProxy) &&
        isManagerEntityAllocationLeaseCallbackFree(read.context.manager, binding.entity, lease),
      'fixed installed native lease provider changed',
    )
    return lease.isCurrent()
  }
  #performFixedInstalledBindingRun(read: RegistrationFixedInstalledBindingRun, native: boolean): unknown {
    joinedCheck(
      read.context.kind === 'prepared' &&
        read.candidate &&
        read.scope &&
        read.iterator &&
        read.next &&
        read.entry &&
        !read.executed &&
        !read.duplicate,
      'fixed installed binding run requires its actual installed cursor',
    )
    if (native)
      joinedCheck(
        this.#installedBindingRunScope(read.candidate, read.scope, read.iterator, read.next) &&
          this.#installedBindingRunRow(read.candidate, read.scope, read.entry),
        'fixed installed binding callback-free admission changed',
      )
    read.executed = true
    if (native) this.#registrationFixedInstalledBindingExecuting = read
    try {
      do {
        if (native) read.binding = joinedValue(read.entry, 'binding') as Binding
        this.#candidateRowCheck(read.candidate, read.scope, read.entry, 'installed')
        const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
        if (step.done) {
          read.done = true
          read.entry = null
          break
        }
        read.entry = step.value
      } while (native && this.#installedBindingRunRow(read.candidate, read.scope, read.entry))
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedInstalledBindingExecuting = null
    }
    read.value = undefined
    return undefined
  }
  static #installedBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired installed binding fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-installed-binding-run', 'installed binding fallback request changed')
      return self.#performFixedInstalledBindingRun(actual, false)
    }
  }
  #reviewFixedInstalledBindingRun(
    c: Candidate,
    scope: Scope,
    entry: Entry,
    iterator: Iterator<Entry>,
    next: Function,
  ): { entry: Entry | null; done: boolean } {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedInstalledBindingRun,
      'fixed installed binding run is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedInstalledBindingRun = {
        kind: 'fixed-installed-binding-run',
        request,
        nonce,
        context,
        candidate: c,
        scope,
        state: c.after,
        binding: null,
        entry,
        iterator,
        next,
        done: false,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedInstalledBindingRun = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#installedBindingRunFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request])
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed installed binding run must execute exactly once')
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(
          this.#scope === scope &&
            this.#state === c.after &&
            this.#epoch === c.appliedEpoch &&
            c.applied &&
            !c.published &&
            joinedValue(context.manager, 'entities') === c.registry,
          'fixed installed binding installed prefix changed',
        )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return { entry: read.entry, done: read.done }
    } finally {
      read.candidate = null
      read.scope = null
      read.state = null
      read.binding = null
      read.entry = null
      read.iterator = null
      read.next = null
      read.value = undefined
      this.#registrationFixedInstalledBindingExecuting = null
      this.#registrationFixedInstalledBindingRun = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #reviewInstalledBindings(c: Candidate, scope: Scope): boolean {
    if (!this.#installedBindingRunScope(c, scope)) return false
    // The original values() and captured next execute in the original order.
    // Unsupported metadata takes the byte-exact old for-of below instead.
    const iterator = c.after.entries.values(),
      next = iterator.next
    let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
    while (!step.done) {
      try {
        if (
          this.#installedBindingRunScope(c, scope, iterator, next) &&
          this.#installedBindingRunRow(c, scope, step.value)
        ) {
          const result = this.#reviewFixedInstalledBindingRun(c, scope, step.value, iterator, next)
          if (result.done) break
          step = { done: false, value: result.entry! }
        } else {
          this.#candidateRowCheck(c, scope, step.value, 'installed')
          step = joinedApply(next, iterator, []) as IteratorResult<Entry>
        }
      } catch (error) {
        try {
          const close = iterator.return
          if (close !== undefined && close !== null) joinedApply(close, iterator, [])
        } catch {}
        throw error
      }
    }
    return true
  }
  #rollbackBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const context = this.#registrationNativeMapContext,
        frame = this.#joinedFrame
      if (
        !context ||
        context.kind !== 'prepared' ||
        !context.nativeMapProtocol ||
        context.frame !== frame ||
        frame.failed() ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedRollbackBindingExecuting
      )
        return false
      if (
        context.work.phase !== 'applied' ||
        !c.applied ||
        c.published ||
        c.registrationToken !== context.work.token ||
        c.registration !== context.registration ||
        c.registry !== context.registry ||
        c.after.registry !== context.registry ||
        this.#state !== c.after ||
        this.#epoch !== c.appliedEpoch ||
        this.#scope !== scope
      )
        return false
      if (
        joinedApply(joinedMapGet, this.#pending, [context.work.token]) !== c ||
        !joinedFixedIteratorDispatch(iterator, next)
      )
        return false
      this.#assertJoinedNativeDispatch()
      joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
      const manager = joinedValue(scope, 'manager') as Manager,
        sourceRows = joinedValue(scope, 'sourceRows')
      if (
        manager !== context.manager ||
        joinedValue(scope, 'sourceHistory') ||
        joinedValue(manager, 'entities') !== c.registry ||
        !joinedIsMap(c.after.entries) ||
        joinedIsProxy(c.after.entries) ||
        joinedDataLookup(c.after.entries, 'values') !== joinedMapValues
      )
        return false
      if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return false
      for (let i = 0; i < rows; i++) {
        const pair = joinedValue(mapRows, '' + i)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return false
      }
      return true
    } catch {
      return false
    }
  }
  #rollbackBindingRunRow(scope: Scope, entry: Entry): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding) return false
      const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        entity = joinedValue(binding, 'entity') as Entity,
        manager = joinedValue(scope, 'manager') as Manager
      // The original false checker does not call a lease for fixed bindings.
      // No ordinary lease or member/assertCurrent callback is approved here.
      return !!structure && isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity)
    } catch {
      return false
    }
  }
  #rollbackBindingEntry(entry: Entry): void {
    if (entry.binding) this.#checkBinding(entry.binding, false)
  }
  #performFixedRollbackBindingRun(read: RegistrationFixedRollbackBindingRun, native: boolean): unknown {
    joinedCheck(
      read.context.kind === 'prepared' &&
        read.candidate &&
        read.scope &&
        read.iterator &&
        read.next &&
        read.entry &&
        !read.executed &&
        !read.duplicate,
      'fixed rollback binding run requires its actual installed cursor',
    )
    if (native)
      joinedCheck(
        this.#rollbackBindingRunScope(read.candidate, read.scope, read.iterator, read.next) &&
          this.#rollbackBindingRunRow(read.scope, read.entry),
        'fixed rollback binding callback-free admission changed',
      )
    read.executed = true
    if (native) this.#registrationFixedRollbackBindingExecuting = read
    try {
      do {
        this.#rollbackBindingEntry(read.entry)
        const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
        if (step.done) {
          read.done = true
          read.entry = null
          break
        }
        read.entry = step.value
      } while (native && this.#rollbackBindingRunRow(read.scope, read.entry))
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedRollbackBindingExecuting = null
    }
    read.value = undefined
    return undefined
  }
  static #rollbackBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired rollback binding fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-rollback-binding-run', 'rollback binding fallback request changed')
      return self.#performFixedRollbackBindingRun(actual, false)
    }
  }
  #reviewFixedRollbackBindingRun(
    c: Candidate,
    scope: Scope,
    entry: Entry,
    iterator: Iterator<Entry>,
    next: Function,
  ): { entry: Entry | null; done: boolean } {
    const context = this.#registrationNativeMapContext!
    joinedCheck(
      context.kind === 'prepared' && !this.#registrationFixedRollbackBindingRun,
      'fixed rollback binding run is nonreentrant',
    )
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedRollbackBindingRun = {
        kind: 'fixed-rollback-binding-run',
        request,
        nonce,
        context,
        candidate: c,
        scope,
        entry,
        iterator,
        next,
        done: false,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedRollbackBindingRun = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#rollbackBindingRunFallback(
            new JoinedWeakRef(this),
            request,
            nonce,
          ),
          result = joinedApply(context.review, undefined, [fallback, request])
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'fixed rollback binding run must execute exactly once')
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        joinedApply(registrationUniverseAssert, this, [context.prepared, context.registration])
        joinedCheck(
          this.#scope === scope &&
            this.#state === c.after &&
            this.#epoch === c.appliedEpoch &&
            c.applied &&
            !c.published &&
            joinedValue(context.manager, 'entities') === c.registry,
          'fixed rollback binding installed prefix changed',
        )
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return { entry: read.entry, done: read.done }
    } finally {
      read.candidate = null
      read.scope = null
      read.entry = null
      read.iterator = null
      read.next = null
      read.value = undefined
      this.#registrationFixedRollbackBindingExecuting = null
      this.#registrationFixedRollbackBindingRun = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #reviewRollbackBindings(c: Candidate, scope: Scope): boolean {
    if (!this.#rollbackBindingRunScope(c, scope)) return false
    // The original values() and captured next execute in the original order.
    // Unsupported metadata takes the byte-exact old for-of below instead.
    const iterator = c.after.entries.values(),
      next = iterator.next
    let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
    while (!step.done) {
      try {
        if (this.#rollbackBindingRunScope(c, scope, iterator, next) && this.#rollbackBindingRunRow(scope, step.value)) {
          const result = this.#reviewFixedRollbackBindingRun(c, scope, step.value, iterator, next)
          if (result.done) break
          step = { done: false, value: result.entry! }
        } else {
          this.#rollbackBindingEntry(step.value)
          step = joinedApply(next, iterator, []) as IteratorResult<Entry>
        }
      } catch (error) {
        try {
          const close = iterator.return
          if (close !== undefined && close !== null) joinedApply(close, iterator, [])
        } catch {}
        throw error
      }
    }
    return true
  }
  #fixedBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    const context = this.#registrationNativeMapContext
    try {
      if (
        !context ||
        context.kind !== 'prepared' ||
        !context.nativeMapProtocol ||
        context.frame !== this.#joinedFrame ||
        context.frame.failed() ||
        this.#joinedSupplierDepth !== 0 ||
        this.#registrationPreparing ||
        this.#joinedPreparing ||
        this.#registrationFixedBindingExecuting
      )
        return false
      if (
        context.work.phase !== 'prepared' ||
        c.applied ||
        c.published ||
        c.registrationToken !== context.work.token ||
        c.registration !== context.registration ||
        c.registry !== context.registry ||
        c.before.registry !== context.beforeRegistry ||
        this.#scope !== scope
      )
        return false
      if (!joinedFixedIteratorDispatch(iterator, next)) return false
      this.#assertJoinedNativeDispatch()
      const manager = joinedValue(scope, 'manager') as Manager,
        sourceRows = joinedValue(scope, 'sourceRows'),
        history = joinedValue(scope, 'sourceHistory')
      if (
        manager !== context.manager ||
        history ||
        joinedValue(context.manager, 'entities') !== context.beforeRegistry ||
        !joinedRegistryBrand(c.registry) ||
        joinedIsProxy(c.registry) ||
        !joinedRegistryDispatch(c.registry) ||
        !joinedIsMap(c.after.entries) ||
        joinedIsProxy(c.after.entries) ||
        joinedDataLookup(c.after.entries, 'values') !== joinedMapValues
      )
        return false
      if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
      const mapRows = joinedValue(scope, 'mapRows'),
        rows = callbackFreeMetadataArray(mapRows)
      if (rows === null) return false
      for (let i = 0; i < rows; i++) {
        const pair = joinedValue(mapRows, '' + i)
        if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
          return false
      }
      return true
    } catch {
      return false
    }
  }
  #fixedBindingRunRow(c: Candidate, scope: Scope, entry: Entry): boolean {
    if (!joinedManagerProxyMatches(joinedIsProxy)) return false
    try {
      const binding = joinedValue(entry, 'binding') as Binding | null
      if (!binding) return false
      const manager = joinedValue(scope, 'manager') as Manager,
        entity = joinedValue(binding, 'entity') as Entity,
        lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
        structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
        id = joinedValue(binding, 'id')
      return (
        !!lease &&
        !!structure &&
        typeof id === 'string' &&
        registryMapGet(c.registry, id) === entity &&
        isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
        isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity)
      )
    } catch {
      return false
    }
  }
  #fixedBindingRunEligible(
    c: Candidate,
    scope: Scope,
    entry: Entry,
    iterator?: Iterator<Entry>,
    next?: Function,
  ): boolean {
    return this.#fixedBindingRunScope(c, scope, iterator, next) && this.#fixedBindingRunRow(c, scope, entry)
  }
  #performFixedBindingRun(read: RegistrationFixedBindingRun, native: boolean): unknown {
    joinedCheck(
      read.context.kind === 'prepared' &&
        read.context.work.phase === 'prepared' &&
        read.candidate &&
        read.scope &&
        read.iterator &&
        read.next &&
        read.entry &&
        !read.executed &&
        !read.duplicate,
      'fixed binding run requires its actual prepared-before cursor',
    )
    // Direct perform never falls through to an unknown provider. The thunk
    // below is the distinct original-path fallback and consumes just one row.
    if (native)
      joinedCheck(
        this.#fixedBindingRunEligible(read.candidate, read.scope, read.entry, read.iterator, read.next),
        'fixed binding run callback-free admission changed',
      )
    read.executed = true
    if (native) this.#registrationFixedBindingExecuting = read
    try {
      do {
        this.#candidateRowCheck(read.candidate, read.scope, read.entry, 'before')
        const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
        if (step.done) {
          read.done = true
          read.entry = null
          break
        }
        read.entry = step.value
        // With no caller code between rows, only the next consumed row needs
        // fresh DATA, fixed-identity and genuine ordinary-lease inspection.
      } while (native && this.#fixedBindingRunRow(read.candidate, read.scope, read.entry))
    } finally {
      this.#registrationFixedBindingExecuting = null
    }
    read.value = undefined
    return undefined
  }
  static #fixedBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed binding fallback owner')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-binding-run', 'fixed binding fallback request changed')
      return self.#performFixedBindingRun(actual, false)
    }
  }
  #reviewFixedBindingRun(
    c: Candidate,
    scope: Scope,
    entry: Entry,
    iterator: Iterator<Entry>,
    next: Function,
  ): { entry: Entry | null; done: boolean } {
    const context = this.#registrationNativeMapContext!
    joinedCheck(context.kind === 'prepared' && !this.#registrationFixedBindingRun, 'fixed binding run is nonreentrant')
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationFixedBindingRun = {
        kind: 'fixed-binding-run',
        request,
        nonce,
        context,
        candidate: c,
        scope,
        entry,
        iterator,
        next,
        done: false,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#registrationFixedBindingRun = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#fixedBindingRunFallback(new JoinedWeakRef(this), request, nonce),
          result = joinedApply(context.review, undefined, [fallback, request])
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'native fixed binding run must execute exactly once')
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      try {
        this.#assertJoinedNativeDispatch()
      } catch (error) {
        context.frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return { entry: read.entry, done: read.done }
    } finally {
      read.candidate = null
      read.scope = null
      read.entry = null
      read.iterator = null
      read.next = null
      read.value = undefined
      this.#registrationFixedBindingExecuting = null
      this.#registrationFixedBindingRun = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  #candidateRows(
    token: object,
    phase: AuthorityRuntimeReferenceCandidatePhase,
    materialize: boolean,
  ): readonly AuthorityRuntimeReferenceCandidateRow[] {
    const c = this.#candidateState(token, phase),
      scope = this.#live()
    this.#members(c.universe, c.registry)
    const context = this.#registrationNativeMapContext
    if (phase === 'installed' && this.#reviewInstalledBindings(c, scope)) {
    } else if (
      phase === 'before' &&
      context?.kind === 'prepared' &&
      context.nativeMapProtocol &&
      joinedFixedIteratorDispatch() &&
      joinedIsMap(c.after.entries) &&
      !joinedIsProxy(c.after.entries) &&
      joinedDataLookup(c.after.entries, 'values') === joinedMapValues
    ) {
      // GetIterator captures next once, exactly as the original for-of. Native
      // lookahead is consumed only after the preceding row's original checks.
      const iterator = c.after.entries.values(),
        next = iterator.next
      let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
      while (!step.done) {
        try {
          if (this.#fixedBindingRunEligible(c, scope, step.value, iterator, next)) {
            const result = this.#reviewFixedBindingRun(c, scope, step.value, iterator, next)
            if (result.done) break
            step = { done: false, value: result.entry! }
          } else {
            this.#candidateRowCheck(c, scope, step.value, phase)
            step = joinedApply(next, iterator, []) as IteratorResult<Entry>
          }
        } catch (error) {
          // IteratorClose still executes its current return provider. As for
          // for-of with a thrown completion, that original fault wins.
          try {
            const close = iterator.return
            if (close !== undefined && close !== null) joinedApply(close, iterator, [])
          } catch {}
          throw error
        }
      }
    } else for (const entry of c.after.entries.values()) this.#candidateRowCheck(c, scope, entry, phase)
    return materialize
      ? Object.freeze(
          [...c.after.entries.values()].map(entry =>
            Object.freeze({
              row: Object.freeze({ ...entry.row, ...entry.current }),
              actor: entry.binding ? (entry.binding.entity as unknown as AuthorityEntity) : null,
            }),
          ),
        )
      : Object.freeze([])
  }
  static #prepared(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    allocations: AuthorityRuntimeReferenceCandidate,
    joined = false,
  ): PreparedRuntimeReferences {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish') => {
      const service = owner.deref()
      check(service, 'expired prepared registry')
      service.#operation(token, operation)
    }
    const capture = (input: OriginalObjectHandle | OriginalNotificationReference, previousSaved?: Uint8Array) => {
      const service = owner.deref()
      check(service, 'expired prepared registry')
      return service.#captureCandidate(token, input, previousSaved)
    }
    const value = {
      allocations,
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      discard: () => call('discard'),
      publish: () => call('publish'),
      capture: (input: OriginalObjectHandle, previousSaved: Uint8Array) => capture(input, previousSaved),
      recapture: (input: OriginalNotificationReference) => capture(input),
    }
    const prepared = joined ? joinedFreeze(value) : Object.freeze(value)
    if (joined) {
      joinedApply(joinedWeakSet, joinedPreparedReferences, [prepared, { owner, token }])
      joinedApply(joinedWeakSet, planningPreparedReferences, [
        prepared,
        { owner: new JoinedWeakRef(joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences), token },
      ])
    } else planningWeakSet.call(planningPreparedReferences, prepared, { owner, token })
    const join = (batch: AuthorityRuntimeCaptureBatch) => {
      const service = owner.deref()
      check(service, 'expired prepared capture owner')
      const c = service.#pending.get(token)
      check(c && c.captures && c.captureBatch === batch, 'foreign or expired prepared capture join')
      service.#candidateState(token, c.applied ? 'installed' : 'before')
    }
    if (joined) joinedApply(joinedWeakSet, preparedCaptureJoins, [prepared, join])
    else preparedCaptureJoins.set(prepared, join)
    return prepared
  }
  #releaseSuperseded(keep?: object): void {
    const expired = new Set<AuthorityReferenceUniverse>()
    for (const [token, candidate] of this.#pending)
      if (
        token !== keep &&
        (candidate.applied
          ? candidate.after !== this.#state || candidate.appliedEpoch !== this.#epoch
          : candidate.before !== this.#state || candidate.baselineEpoch !== this.#epoch)
      ) {
        this.#pending.delete(token)
        this.#retired.add(token)
        allocationCandidates.delete(candidate.allocations)
        expired.add(candidate.before.universe)
        expired.add(candidate.universe)
      }
    const retained = new Set<AuthorityReferenceUniverse>()
    if (this.#state) retained.add(this.#state.universe)
    for (const candidate of this.#pending.values()) {
      retained.add(candidate.before.universe)
      retained.add(candidate.universe)
    }
    for (const universe of expired) if (!retained.has(universe)) universe.dispose()
  }
  #operation(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
  ): void {
    const registration = joinedApply(joinedMapGet, this.#registrationUniverses, [token]) as
      | RegisteredUniverseWork
      | undefined
    if (registration) {
      this.#registrationOperation(registration, operation)
      return
    }
    const work = joinedApply(joinedMapGet, this.#joinedUniverses, [token]) as JoinedCaptureUniverseWork | undefined
    if (!work) {
      this.#operationBody(token, operation)
      return
    }
    if (operation === 'discard') {
      joinedCheck(
        !work.operating && this.#joinedSupplierDepth === 0 && !this.#joinedFrame,
        'joined discard requires its independent native cleanup boundary',
      )
      joinedCheck(work.phase !== 'applied', 'undo or publish joined Reference writes before discard')
      const c = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
      if (c) {
        if (c.planningRewinds)
          joinedApply(joinedSetEach, c.planningRewinds, [
            (row: ReferencePlanningRewind) => {
              if (
                row.phase !== 'rebased' &&
                row.phase !== 'disposed' &&
                row.phase !== 'rolled-back' &&
                row.phase !== 'published'
              )
                row.phase = 'discarded'
            },
          ])
        joinedApply(joinedMapDelete, this.#pending, [token])
        joinedApply(joinedWeakAdd, this.#retired, [token])
        joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
      }
      joinedApply(joinedMapDelete, this.#joinedUniverses, [token])
      if (c && !c.applied && c.universe !== c.before.universe) {
        const dispose = joinedValue(c.universe, 'dispose')
        joinedCheck(typeof dispose === 'function', 'genuine joined universe disposer required')
        joinedApply(dispose, c.universe, [])
      }
      return
    }
    const frame = this.#joinedFrame
    if (frame?.token === token && frame.failed()) throw frame.fault()
    try {
      this.#assertJoinedNativeDispatch()
      joinedCheck(!work.operating && this.#joinedSupplierDepth === 0, 'joined Reference phase is nonreentrant')
      joinedCheck(this.#joinedFrame?.token === token, 'joined Reference phase requires its fresh actual supplier scope')
      const candidate = joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined
      joinedCheck(candidate && candidate.joinedToken === token, 'joined Reference candidate was retired')
      if (operation === 'preflight') candidate.preflighted = false
      work.operating = true
      try {
        this.#operationBody(token, operation)
      } catch (error) {
        this.#joinedFrame?.latch(error)
        throw error
      } finally {
        work.operating = false
        if (operation === 'apply' && candidate.applied) {
          work.after = new JoinedWeakRef(candidate.after)
          work.phase = 'applied'
        } else if (operation === 'rollback' && !joinedApply(joinedMapGet, this.#pending, [token]))
          work.phase = 'rollback-complete'
        else if (operation === 'publish' && candidate.published) work.phase = 'published'
        work.epoch = this.#epoch
        work.spatialGeneration = this.#spatialGeneration
      }
    } catch (error) {
      if (frame?.token === token) frame.latch(error)
      throw error
    }
  }
  #operationBody(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
  ): void {
    if (operation === 'discard' && (!this.#scope || this.#retired.has(token))) return
    const scope = this.#live(),
      c = this.#joinedFrame
        ? (joinedApply(joinedMapGet, this.#pending, [token]) as Candidate | undefined)
        : this.#pending.get(token)
    check(c, 'expired prepared registry')
    if (operation === 'discard') {
      this.#markPlanningRewind(c, 'discarded')
      this.#pending.delete(token)
      this.#retired.add(token)
      c.joinedToken || c.registrationToken
        ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
        : allocationCandidates.delete(c.allocations)
      if (!c.applied && c.universe !== c.before.universe) c.universe.dispose()
      return
    }
    if (operation === 'preflight') {
      check(
        !c.applied && this.#state === c.before && this.#epoch === c.baselineEpoch,
        'prepared registry was superseded',
      )
      this.#members(c.before.universe, c.before.registry)
      this.#members(c.universe, c.registry)
      c.registration &&
        (c.registrationToken
          ? reviewManagerNativeRegistrationPreflight(
              scope.manager,
              c.registration,
              c.registry,
              this.#joinedFrame!.review,
            )
          : this.#joinedFrame
            ? callAuthorityReferenceSupplier<void>(this.#joinedFrame.review, c.registration, 'preflight', [])
            : c.registration.preflight())
      for (const entry of c.before.entries.values()) if (entry.binding) this.#checkBinding(entry.binding, false)
      if (c.captures) this.#reviewCaptures(c.captures)
      c.preflighted = true
      return
    }
    if (operation === 'apply') {
      check(
        c.preflighted &&
          !c.applied &&
          this.#state === c.before &&
          this.#epoch === c.baselineEpoch &&
          scope.manager.entities === c.registry,
        'registry apply requires prior preflight and final registration',
      )
      // Old lineage callbacks may expire when preceding birth metadata applies.
      // Their exact allocations must still be current; review only NEW scope.
      for (const entry of c.before.entries.values()) if (entry.binding) this.#checkBinding(entry.binding, false)
      this.#members(c.universe, c.registry)
      c.registration &&
        (c.registrationToken
          ? reviewManagerNativeRegistrationPreflight(
              scope.manager,
              c.registration,
              c.registry,
              this.#joinedFrame!.review,
            )
          : this.#joinedFrame
            ? callAuthorityReferenceSupplier<void>(this.#joinedFrame.review, c.registration, 'preflight', [])
            : c.registration.preflight())
      c.after = this.#installBindings(c.after, c.strictMaps, c)
      this.#state = c.after
      this.#spatialGeneration++
      if (c.captures?.report !== undefined) this.#lastObjectIdReport = c.captures.report
      this.#epoch++
      c.applied = true
      c.appliedEpoch = this.#epoch
      this.#markPlanningRewind(c, 'applied')
      this.#releaseSuperseded(token)
      return
    }
    if (operation === 'publish') {
      check(
        c.applied && !c.published && this.#state === c.after && this.#epoch === c.appliedEpoch,
        'registry publication was superseded',
      )
      c.published = true
      this.#markPlanningRewind(c, 'published')
      try {
        if (this.#joinedFrame)
          callAuthorityReferenceSupplier<void>(this.#joinedFrame.review, c.universe, 'publish', [
            this.#joinedFrame.review,
          ])
        else c.universe.publish()
      } finally {
        // ScriptEngine publishes without subsequently discarding. A retained
        // participant must keep only its scalar token, even if publication
        // reports a terminal failure. The installed universe remains owned.
        this.#pending.delete(token)
        this.#retired.add(token)
        c.joinedToken || c.registrationToken
          ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
          : allocationCandidates.delete(c.allocations)
        if (c.before.universe !== c.universe) c.before.universe.dispose()
      }
      return
    }
    check(!c.published, 'published registry cannot roll back')
    if (!c.applied) {
      if (operation === 'rollback') {
        this.#markPlanningRewind(c, 'rolled-back')
        this.#pending.delete(token)
        this.#retired.add(token)
        c.joinedToken || c.registrationToken
          ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
          : allocationCandidates.delete(c.allocations)
      }
      return
    }
    check(
      this.#state === c.after && this.#epoch === c.appliedEpoch && scope.manager.entities === c.registry,
      'registry rollback was superseded',
    )
    if (!this.#reviewRollbackBindings(c, scope))
      for (const entry of c.after.entries.values()) if (entry.binding) this.#checkBinding(entry.binding, false)
    if (operation === 'rollback') {
      this.#state = c.before
      this.#spatialGeneration++
      if (c.captures?.report !== undefined) this.#lastObjectIdReport = c.captures.beforeReport
      this.#epoch++
      this.#markPlanningRewind(c, 'rolled-back')
      this.#pending.delete(token)
      this.#retired.add(token)
      c.joinedToken || c.registrationToken
        ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
        : allocationCandidates.delete(c.allocations)
      if (c.universe !== c.before.universe) c.universe.dispose()
    }
  }
  prepareRestore(
    input: unknown,
    registry: ReadonlyMap<string, Entity>,
    universe: AuthorityReferenceUniverse,
    registration?: StagedEntityRegistration,
  ): PreparedRuntimeReferences {
    check(this.#birthPending.size === 0, 'pending projectile or blood References reserve restore')
    check(
      !this.#captureCommit &&
        !this.#captureCommitPreparing &&
        !this.#joinedPreparing &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'capture-only commit reserves restore',
    )
    check(!this.#objectIdBusy && !this.#nativeLookupBusy, 'current-ID host is nonreentrant')
    const before = this.#current(),
      scope = this.#live()
    if (registration) scope.manager.assertStagedRegistration(registration)
    const d = data(input, [
      'format',
      'version',
      'profile',
      'codec',
      'identity',
      'namespace',
      'nextIncarnation',
      'pool',
      'rows',
      'cacheInsertions',
    ])
    check(
      d.format === 'openarcanum-authority-runtime-references' &&
        d.version === 2 &&
        d.profile === PROFILE &&
        d.codec === CODEC &&
        d.identity === this.identity,
      'checkpoint identity differs',
    )
    const world = namespace(d.namespace)
    check(positive(d.nextIncarnation), 'invalid incarnation counter')
    check(
      Array.isArray(d.rows) &&
        !types.isProxy(d.rows) &&
        Object.getPrototypeOf(d.rows) === Array.prototype &&
        d.rows.length <= LIMIT &&
        Reflect.ownKeys(d.rows).length === d.rows.length + 1,
      'bounded dense checkpoint rows required',
    )
    let pool = OriginalObjectPool.fromSnapshot(d.pool as OriginalObjectPoolState, { maxSlots: LIMIT })
    const p = pool.snapshot()
    check(
      !nonzero(p.requestedHandle) &&
        new Set(p.freeIndices).size === p.freeIndices.length &&
        p.freeIndices.every(index => p.headers[index] === 0x50),
      'unsafe native requested/free-prefix state is outside modern registry admission',
    )
    const members = this.#members(universe, registry),
      byKey = new Map(
        members.map(member => [
          member.lineage.sourceRowKey ? `source:${member.lineage.sourceRowKey}` : `modern:${member.key}`,
          member,
        ]),
      ),
      entries = new Map<string, Entry>()
    for (let index = 0; index < d.rows.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(d.rows, String(index))
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'own checkpoint row data required')
      const r = data(descriptor.value, [
        'key',
        'memberKey',
        'originKind',
        'originKey',
        'sourceRowKey',
        'mapId',
        'type',
        'typeId',
        'prototypeId',
        'active',
        'incarnation',
        'handle',
        'rawObjectId',
        'currentObjectId',
        'currentIdOrigin',
        'temporaryId',
        'modified',
      ])
      const row: AuthorityRuntimeReferenceRow = Object.freeze({
        key: text(r.key),
        memberKey: r.memberKey === null ? null : text(r.memberKey),
        originKind: text(r.originKind),
        originKey: text(r.originKey),
        sourceRowKey: r.sourceRowKey === null ? null : text(r.sourceRowKey),
        mapId: text(r.mapId),
        type: text(r.type),
        typeId: r.typeId as number,
        prototypeId: r.prototypeId as number,
        active: r.active as boolean,
        incarnation: r.incarnation as number,
        handle: handle(r.handle),
        rawObjectId: rawId(r.rawObjectId),
        currentObjectId: rawId(r.currentObjectId),
        currentIdOrigin: r.currentIdOrigin as AuthorityRuntimeCurrentObjectState['currentIdOrigin'],
        temporaryId: r.temporaryId as number | null,
        modified: r.modified as 0 | 1,
      })
      check(
        !entries.has(row.key) &&
          scope.maps.has(row.mapId) &&
          typeof row.active === 'boolean' &&
          positive(row.incarnation) &&
          row.incarnation < d.nextIncarnation &&
          Number.isInteger(row.typeId) &&
          nativeType(row.type) === row.typeId &&
          uint(row.prototypeId) &&
          row.prototypeId > 0,
        'invalid checkpoint row identity',
      )
      this.#validateCurrentRow(row, world)
      const member = byKey.get(row.key)
      if (row.sourceRowKey) {
        check(scope.sourceRows && row.key === `source:${row.sourceRowKey}`, 'unreviewed source checkpoint row')
        const original = reviewOriginalRuntimeInitialRow(scope.sourceRows, row.sourceRowKey)
        check(
          row.rawObjectId === original.rawObjectId &&
            row.typeId === original.typeId &&
            row.prototypeId === original.prototypeId &&
            row.active,
          'source bytes/identity changed',
        )
        check(
          original.sourcePath === null
            ? member === undefined &&
                row.memberKey === null &&
                row.originKind === 'source-metadata' &&
                row.originKey === original.key &&
                row.mapId === original.mapId
            : !!member,
          'missing or forged selected/source metadata allocation',
        )
      } else
        check(
          MODERN.includes(row.originKind) &&
            row.key === `modern:${row.memberKey}` &&
            row.rawObjectId === modernId(world, row),
          'modern codec or lineage changed',
        )
      if (member) {
        check(
          row.memberKey === member.key &&
            row.originKind === member.lineage.kind &&
            row.originKey === member.lineage.key &&
            row.active === member.active,
          'saved activation/lineage differs from genuine roster',
        )
        const b = this.#binding(member, registry, registration)
        check(b.base.type === row.type && b.base.prototype === row.prototypeId, 'saved type/prototype changed')
        entries.set(row.key, { row, binding: b, current: this.#savedCurrent(row) })
        byKey.delete(row.key)
      } else {
        check(
          row.sourceRowKey !== null || (!row.active && HISTORICAL.includes(row.originKind)),
          'missing active execution row',
        )
        entries.set(row.key, { row, binding: null, current: this.#savedCurrent(row) })
      }
    }
    const historical = [...before.entries.values()].filter(
      entry => !entries.has(entry.row.key) && !byKey.has(entry.row.key),
    )
    for (const entry of historical)
      check(
        !entry.row.active && entry.row.sourceRowKey === null && HISTORICAL.includes(entry.row.originKind),
        'restore omitted an active/source allocation',
      )
    const appending = byKey.size > 0 || historical.length > 0,
      forbidden = appending ? new Set(before.handles.keys()) : undefined,
      next = { value: appending ? Math.max(d.nextIncarnation, before.snapshot.nextIncarnation) : d.nextIncarnation }
    if (appending) {
      // Saved rows/headers remain exact. Only omitted genuine future epochs
      // allocate above the current timeline, so repeated rewinds do not replay
      // a future handle or its modern permanent ID.
      pool = OriginalObjectPool.fromSnapshot(
        { ...p, nextGeneration: Math.max(p.nextGeneration, before.snapshot.pool.nextGeneration) },
        { maxSlots: LIMIT },
      )
    }
    for (const member of byKey.values()) {
      check(
        !member.active && HISTORICAL.includes(member.lineage.kind),
        'checkpoint omitted an active/source roster member',
      )
      const entry = this.#rowBinding(member, pool, world, next, undefined, registration, registry, forbidden)
      entries.set(entry.row.key, entry)
    }
    for (const entry of historical) {
      const base = { ...entry.row, incarnation: next.value++, handle: this.#allocate(pool, forbidden) }
      check(Number.isSafeInteger(next.value), 'registry incarnation bound exhausted')
      const rawObjectId = modernId(world, base),
        current = this.#initialCurrent(rawObjectId, null)
      entries.set(base.key, { row: Object.freeze({ ...base, rawObjectId, ...current }), binding: null, current })
    }
    for (const source of scope.sourceRows ? readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager) : [])
      check(entries.has(`source:${source.key}`), 'checkpoint omitted source metadata')
    registration?.preflight()
    check(!registration || registration.entityRegistry === registry, 'foreign restore registration')
    return this.#prepare(
      before,
      this.#stateValue(
        pool,
        entries,
        registry,
        universe,
        world,
        next.value,
        this.#restoreInsertions(d.cacheInsertions, entries, pool, world),
      ),
      universe,
      registry,
      registration,
      true,
    )
  }
  dispose(): void {
    check(this.#birthPending.size === 0, 'finish the actual projectile or blood Reference draft before disposal')
    if (!this.#scope) return
    check(
      !this.#objectIdBusy &&
        !this.#nativeLookupBusy &&
        !this.#captureCommitPreparing &&
        !this.#captureCommit?.reviewing &&
        !this.#joinedPreparing &&
        !this.#registrationPreparing &&
        !this.#joinedFrame &&
        joinedApply(joinedMapSize, this.#registrationUniverses, []) === 0 &&
        joinedApply(joinedMapSize, this.#joinedUniverses, []) === 0,
      'reference operation is in progress',
    )
    this.#spatialGeneration++
    this.#spatialViews = new SpatialWeakMap()
    for (const cap of this.#planningOpen) planningPopulationDispose.call(this, cap)
    const universes = new Set<AuthorityReferenceUniverse>()
    if (this.#state) universes.add(this.#state.universe)
    for (const candidate of this.#pending.values()) {
      universes.add(candidate.before.universe)
      universes.add(candidate.universe)
      allocationCandidates.delete(candidate.allocations)
    }
    if (this.#joinedScopeRaw) {
      disposeAuthorityRawPlanningData(this.#joinedScopeRaw)
      this.#joinedScopeRaw = null
    }
    this.#pending.clear()
    this.#retired = new WeakSet()
    this.#captureBatches = new WeakMap()
    this.#captureCommit = null
    this.#captureScopeManager = null
    this.#captureCommits.clear()
    this.#populationReviews = new WeakMap()
    this.#allocationRowProjections = new WeakMap()
    this.#state = null
    this.#scope = null
    this.#lastObjectIdReport = null
    this.#lastLookupReport = null
    this.#epoch++
    for (const universe of universes) universe.dispose()
  }

  #lightSeedPopulationRead: RegistrationLightSeedPopulationRead | null = null
  #lightSeedPopulationScope(
    read: RegistrationLightSeedPopulationRead,
  ): AuthorityObjectLightSeedPopulationOperationMetadata {
    const context = this.#registrationNativeMapContext,
      frame = this.#joinedFrame,
      scope = this.#scope,
      c = read.candidate
    joinedCheck(
      read.operation &&
        read.scope &&
        read.state &&
        c &&
        context === read.context &&
        context.kind === 'prepared' &&
        frame === context.frame &&
        scope === read.scope &&
        this.#state === read.state &&
        this.#epoch === read.epoch &&
        this.#spatialGeneration === read.spatialGeneration,
      'light seed population Reference scope changed',
    )
    joinedCheck(
      this.#joinedSupplierDepth === 0 &&
        !this.#registrationPreparing &&
        !this.#joinedPreparing &&
        joinedManagerProxyMatches(joinedIsProxy),
      'light seed population is outside its native registration frame',
    )
    const info = lightPopulationMetadata(read.operation)
    joinedCheck(
      info.active &&
        info.references === this &&
        info.manager === context.manager &&
        info.registry === context.registry &&
        info.registration === context.registration &&
        info.allocations === c.allocations &&
        info.phase === read.phase,
      'light seed population owner tuple changed',
    )
    joinedCheck(
      joinedApply(joinedMapGet, this.#pending, [context.work.token]) === c &&
        c.registrationToken === context.work.token &&
        c.registration === context.registration &&
        c.registry === context.registry &&
        !c.published,
      'light seed population lost its actual candidate',
    )
    joinedCheck(joinedValue(scope, 'manager') === context.manager, 'light seed population Scope manager changed')
    if (read.phase === 'before')
      joinedCheck(
        !c.applied &&
          context.work.phase === 'prepared' &&
          this.#state === c.before &&
          this.#epoch === c.baselineEpoch &&
          joinedValue(context.manager, 'entities') === context.beforeRegistry,
        'light seed before phase changed',
      )
    else
      joinedCheck(
        c.applied &&
          context.work.phase === 'applied' &&
          this.#state === c.after &&
          this.#epoch === c.appliedEpoch &&
          joinedValue(context.manager, 'entities') === context.registry,
        'light seed installed phase changed',
      )
    return info
  }
  #lightSeedNoOtherPermissions(): void {
    joinedCheck(
      !this.#registrationInstallBindingsExecuting &&
        !this.#registrationFixedInstalledBindingExecuting &&
        !this.#registrationFixedRollbackBindingExecuting &&
        !this.#registrationFixedBindingExecuting &&
        !this.#registrationFixedCurrentBindingExecuting &&
        !this.#registrationFixedCurrentAllocationExecuting &&
        !this.#registrationFixedSelectedAllocationExecuting &&
        !this.#registrationFixedCurrentRevisionExecuting,
      'light seed operation cannot inherit another native permission',
    )
  }
  #lightSeedClearPermissions(read: RegistrationLightSeedPopulationRead): void {
    read.rowEnabled = false
    read.revision = null
    this.#registrationInstallBindingsExecuting = null
    this.#registrationFixedInstalledBindingExecuting = null
    this.#registrationFixedRollbackBindingExecuting = null
    this.#registrationFixedBindingExecuting = null
    this.#registrationFixedCurrentBindingExecuting = null
    this.#registrationFixedCurrentAllocationExecuting = null
    this.#registrationFixedSelectedAllocationExecuting = null
    this.#registrationFixedCurrentRevisionExecuting = null
  }
  #lightSeedPost(read: RegistrationLightSeedPopulationRead, failed: boolean, fault: unknown): void {
    const errors: unknown[] = [],
      append = (error: unknown) => {
        for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) return
        joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
      }
    if (read.context.frame.failed()) append(read.context.frame.fault())
    if (failed) append(fault)
    // Owner metadata remains independently readable after a failed row.
    try {
      this.#lightSeedPopulationScope(read)
    } catch (error) {
      append(error)
    }
    try {
      this.#assertJoinedNativeDispatch()
    } catch (error) {
      append(error)
    }
    try {
      joinedApply(registrationUniverseAssert, this, [read.context.prepared, read.context.registration])
    } catch (error) {
      append(error)
    }
    if (errors.length) {
      let error = errors[0]
      for (let i = 1; i < errors.length; i++) error = joinedFaults(error, errors[i])
      read.context.frame.latch(error)
      throw error
    }
  }
  readLightSeedPopulation(operation: AuthorityObjectLightSeedPopulationOperation): void {
    const context = this.#registrationNativeMapContext,
      scope = this.#scope,
      state = this.#state
    if (context?.frame.failed()) throw context.frame.fault()
    // Startup/restore/custom providers retain the original loop. Nothing in
    // this route grants a row permission or changes an ordinary reader result.
    if (!context || context.kind !== 'prepared' || !scope || !state || this.#joinedSupplierDepth !== 0) {
      lightPopulationPerform(operation, false)
      return
    }
    joinedCheck(!this.#lightSeedPopulationRead, 'light seed population is nonreentrant')
    this.#lightSeedNoOtherPermissions()
    const c = joinedApply(joinedMapGet, this.#pending, [context.work.token]) as Candidate | undefined,
      info = lightPopulationMetadata(operation)
    if (
      !c ||
      !lightPopulationNative(operation) ||
      info.references !== this ||
      info.manager !== context.manager ||
      info.registry !== context.registry ||
      info.allocations !== c.allocations ||
      info.registration !== context.registration
    ) {
      lightPopulationPerform(operation, false)
      return
    }
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationLightSeedPopulationRead = {
        kind: 'light-seed-population-run',
        request,
        nonce,
        context,
        operation,
        candidate: c,
        scope,
        state,
        epoch: this.#epoch,
        spatialGeneration: this.#spatialGeneration,
        phase: info.phase,
        row: null,
        rowEnabled: false,
        revision: null,
        tail: null,
        tailBodyExecuting: false,
        ordinaryNonce: null,
        ordinaryKind: null,
        ordinaryCalled: false,
        native: false,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    this.#lightSeedPopulationRead = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(this), nonce }])
      let failed = false,
        fault: unknown
      try {
        const fallback = AuthorityRuntimeReferences.#lightSeedLoopFallback(new JoinedWeakRef(this), request, nonce),
          result = joinedApply(context.review, undefined, [fallback, request])
        if (context.frame.failed()) throw context.frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'light seed population must execute exactly once')
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'light seed population returned a Promise')
        }
      } catch (error) {
        failed = true
        fault = error
        context.frame.latch(error)
      }
      this.#lightSeedPost(read, failed, fault)
    } finally {
      this.#lightSeedClearPermissions(read)
      read.operation = null
      read.candidate = null
      read.scope = null
      read.state = null
      read.row = null
      read.tail = null
      read.value = undefined
      this.#lightSeedPopulationRead = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  }
  static #lightSeedLoopFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'light seed fallback owner expired')
      const actual = self.#registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'light-seed-population-run', 'light seed fallback request changed')
      return self.#performLightSeedPopulation(actual, false)
    }
  }
  static #lightSeedOrdinaryBody(
    owner: WeakRef<AuthorityRuntimeReferences>,
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    nonce: object,
  ): () => void {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'ordinary light seed owner expired')
      self.#performLightSeedOrdinaryBody(operation, nonce)
    }
  }
  #performLightSeedOrdinaryBody(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, nonce: object): void {
    const read = this.#lightSeedPopulationRead
    try {
      if (read?.operation === operation && read.context.frame.failed()) throw read.context.frame.fault()
      joinedCheck(
        read &&
          read.operation === operation &&
          read.native &&
          read.executed &&
          read.ordinaryNonce === nonce &&
          !read.ordinaryCalled &&
          this.#joinedFrame === read.context.frame &&
          (read.ordinaryKind === 'row' ? this.#joinedSupplierDepth === 0 : this.#joinedSupplierDepth > 0) &&
          !read.rowEnabled &&
          !read.revision,
        'ordinary light seed body is absent or consumed',
      )
      this.#lightSeedNoOtherPermissions()
      read.ordinaryCalled = true
      if (read.ordinaryKind === 'row') {
        joinedCheck(!read.row && !read.tail, 'ordinary light seed row inherited native operands')
        this.#lightSeedPost(read, false, undefined)
        lightPopulationOriginalRow(operation)
        return
      }
      joinedCheck(
        read.ordinaryKind === 'tail' && read.row && read.tail,
        'ordinary light seed tail lost its actual operands',
      )
      read.tailBodyExecuting = true
      try {
        seedPerformTail(read.tail)
      } finally {
        read.tailBodyExecuting = false
      }
    } catch (error) {
      if (read?.operation === operation && read.ordinaryNonce === nonce) read.context.frame.latch(error)
      throw error
    }
  }
  #performLightSeedPopulation(read: RegistrationLightSeedPopulationRead, native: boolean): void {
    joinedCheck(read.operation && !read.executed && !read.duplicate, 'light seed population is already consumed')
    this.#lightSeedPopulationScope(read)
    this.#lightSeedNoOtherPermissions()
    if (native)
      joinedCheck(lightPopulationNative(read.operation), 'light seed population iterator/owner admission changed')
    read.executed = true
    read.native = native
    try {
      lightPopulationPerform(read.operation, native)
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      read.native = false
      this.#lightSeedClearPermissions(read)
    }
  }
  #boundLightSeed(
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    row?: AuthorityObjectLightSeedNativeRow,
  ): { read: RegistrationLightSeedPopulationRead; info: AuthorityObjectLightSeedPopulationOperationMetadata } {
    const read = this.#lightSeedPopulationRead
    joinedCheck(
      read && read.operation === operation && read.executed && read.native && (!row || read.row === row),
      'light seed row is foreign or expired',
    )
    if (read.context.frame.failed()) throw read.context.frame.fault()
    const info = this.#lightSeedPopulationScope(read)
    joinedCheck(
      info.looping && info.currentRow && info.seed && info.input,
      'light seed row has no actual private population cursor',
    )
    return { read, info }
  }
  assertBoundLightSeedRow(
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    row: AuthorityObjectLightSeedNativeRow,
  ): void {
    const { read, info } = this.#boundLightSeed(operation, row),
      source = seedRowMetadata(row)
    joinedCheck(
      source.seed === info.seed &&
        source.input === info.input &&
        source.actor === info.input!.actor &&
        source.manager === info.manager &&
        source.references === this &&
        source.registry === info.registry &&
        source.allocations === info.allocations &&
        source.registration === info.registration &&
        source.phase === info.phase &&
        !source.failed,
      'light seed Source row belongs to another private population',
    )
    const state = read.state!,
      entry = joinedApply(joinedMapGet, read.candidate!.after.actors, [source.actor]) as Entry | undefined
    joinedCheck(
      entry &&
        joinedValue(entry.row, 'key') === source.key &&
        joinedValue(entry.row, 'incarnation') === source.incarnation,
      'light seed Source key/incarnation changed',
    )
    joinedCheck(
      joinedIsMap(source.maps) && !joinedIsProxy(source.maps) && joinedDataLookup(source.maps, 'get') === joinedMapGet,
      'light seed maps require native DATA dispatch',
    )
    const mapRows = joinedValue(read.scope!, 'mapRows'),
      count = callbackFreeMetadataArray(mapRows)
    joinedCheck(
      count !== null && joinedApply(joinedMapSize, source.maps, []) === count,
      'light seed map count differs from Reference world',
    )
    for (let i = 0; i < count; i++) {
      const pair = joinedValue(mapRows, '' + i),
        id = joinedValue(pair, '0'),
        map = joinedValue(pair, '1')
      joinedCheck(joinedApply(joinedMapGet, source.maps, [id]) === map, 'light seed maps differ from Reference world')
    }
    joinedCheck(state === this.#state, 'light seed current state changed')
  }
  reviewBoundLightSeedPopulationRow(operation: AuthorityRuntimeReferenceBoundLightSeedOperation): void {
    const { read, info } = this.#boundLightSeed(operation)
    this.#lightSeedNoOtherPermissions()
    joinedCheck(!read.row && !read.rowEnabled && !read.tail, 'light seed rows cannot overlap')
    const row = seedPrepareRow(info.seed!, info.input!)
    if (!row) {
      let failed = false,
        fault: unknown
      this.#lightSeedClearPermissions(read)
      const nonce = joinedFreeze({})
      read.ordinaryNonce = nonce
      read.ordinaryKind = 'row'
      read.ordinaryCalled = false
      // The original selected-candidate reader requires a top-level entry.
      // Keep that depth and independently validate before observer/body/after.
      try {
        this.#lightSeedPost(read, false, undefined)
        const result = joinedApply(read.context.review, undefined, [
          AuthorityRuntimeReferences.#lightSeedOrdinaryBody(new JoinedWeakRef(this), operation, nonce),
        ])
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'ordinary light seed row returned a Promise')
        }
        joinedCheck(read.ordinaryCalled, 'ordinary light seed row was omitted')
      } catch (error) {
        failed = true
        fault = error
        read.context.frame.latch(error)
      } finally {
        read.ordinaryNonce = null
        read.ordinaryKind = null
      }
      this.#lightSeedPost(read, failed, fault)
      return
    }
    read.row = row
    try {
      this.assertBoundLightSeedRow(operation, row)
      const selection = this.#fixedCurrentRevisionSelection()
      joinedCheck(selection, 'light seed revision dispatch is unsupported')
      read.revision = {
        ...selection,
        kind: 'fixed-current-revision',
        context: read.context,
        request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
        nonce: joinedFreeze({}),
        executed: false,
        duplicate: false,
        value: undefined,
      }
      read.rowEnabled = true
      seedPerformRow(row, operation)
      const source = seedRowMetadata(row)
      joinedCheck(source.performed && !source.active && !source.failed, 'light seed original reader did not finish')
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#lightSeedClearPermissions(read)
      read.row = null
      seedDisposeRow(row)
    }
  }
  #readBoundLightSeedRevision(): object {
    const read = this.#lightSeedPopulationRead
    joinedCheck(
      read && read.operation && read.row && read.rowEnabled && read.revision,
      'light seed revision has no bound row',
    )
    this.assertBoundLightSeedRow(read.operation, read.row)
    const source = seedRowMetadata(read.row),
      view = read.revision
    joinedCheck(
      source.active &&
        source.performed &&
        source.enabled &&
        view.state === this.#state &&
        view.scope === this.#scope &&
        view.registry === joinedValue(read.context.manager, 'entities') &&
        view.tokens === this.#allocationTokens &&
        joinedDataLookup(view.tokens, 'get') === joinedWeakGet &&
        joinedDataLookup(view.tokens, 'set') === joinedWeakSet,
      'light seed original revision inputs changed',
    )
    this.#lightSeedNoOtherPermissions()
    this.#registrationFixedCurrentRevisionExecuting = view
    try {
      return this.#allocationRevisionBody()
    } catch (error) {
      read.context.frame.latch(error)
      throw error
    } finally {
      this.#registrationFixedCurrentRevisionExecuting = null
    }
  }
  readBoundLightSeedSelectedRow(
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    row: AuthorityObjectLightSeedNativeRow,
  ): AuthorityRuntimeReferenceCandidateRow | null {
    const read = this.#lightSeedPopulationRead
    joinedCheck(read, 'light seed selected row is absent')
    this.#lightSeedClearPermissions(read)
    this.assertBoundLightSeedRow(operation, row)
    const source = seedRowMetadata(row)
    joinedCheck(
      source.active && !source.enabled && source.performed,
      'light seed Source permission was not suspended before selected read',
    )
    let failed = false,
      fault: unknown,
      result: AuthorityRuntimeReferenceCandidateRow | null = null
    try {
      result = readAuthorityRuntimeReferenceCandidateSelectedMember(
        source.allocations,
        this,
        source.manager,
        source.registry,
        source.actor,
        source.phase,
        source.registration,
      )
    } catch (error) {
      failed = true
      fault = error
      read.context.frame.latch(error)
    }
    this.#lightSeedPost(read, failed, fault)
    joinedCheck(seedSelectedData(row, result), 'light seed selected output has unsupported metadata')
    this.assertBoundLightSeedRow(operation, row)
    const selection = this.#fixedCurrentRevisionSelection()
    joinedCheck(selection, 'light seed revision continuation changed')
    read.revision = {
      ...selection,
      kind: 'fixed-current-revision',
      context: read.context,
      request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce: joinedFreeze({}),
      executed: false,
      duplicate: false,
      value: undefined,
    }
    read.rowEnabled = true
    return result
  }
  assertBoundLightSeedFactsTail(
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    row: AuthorityObjectLightSeedNativeRow,
    tail: AuthorityObjectLightSeedFactsTail,
  ): void {
    const read = this.#lightSeedPopulationRead
    if (read?.context.frame.failed()) throw read.context.frame.fault()
    joinedCheck(
      read &&
        read.operation === operation &&
        read.row === row &&
        read.tail === tail &&
        read.tailBodyExecuting &&
        this.#joinedSupplierDepth > 0 &&
        !read.rowEnabled &&
        !read.revision,
      'light seed facts tail is outside its ordinary body',
    )
    this.#lightSeedNoOtherPermissions()
    const meta = seedTailMetadata(tail)
    joinedCheck(
      meta.active && meta.row === row && meta.operation === operation,
      'light seed facts tail belongs to another row',
    )
  }
  reviewBoundLightSeedFactsTail(
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    row: AuthorityObjectLightSeedNativeRow,
    tail: AuthorityObjectLightSeedFactsTail,
  ): void {
    const read = this.#lightSeedPopulationRead
    joinedCheck(read, 'light seed facts tail is absent')
    this.#lightSeedClearPermissions(read)
    this.assertBoundLightSeedRow(operation, row)
    const source = seedRowMetadata(row),
      meta = seedTailMetadata(tail)
    joinedCheck(
      source.active &&
        source.performed &&
        !source.enabled &&
        meta.active &&
        !meta.called &&
        meta.row === row &&
        meta.operation === operation &&
        !read.tail,
      'light seed facts tail suspension changed',
    )
    read.tail = tail
    let failed = false,
      fault: unknown
    const nonce = joinedFreeze({})
    read.ordinaryNonce = nonce
    read.ordinaryKind = 'tail'
    read.ordinaryCalled = false
    try {
      try {
        const result = read.context.frame.reviewSuspended(
          AuthorityRuntimeReferences.#lightSeedOrdinaryBody(new JoinedWeakRef(this), operation, nonce),
        )
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'light seed facts tail returned a Promise')
        }
        joinedCheck(read.ordinaryCalled && seedTailMetadata(tail).called, 'light seed facts tail was omitted')
      } catch (error) {
        failed = true
        fault = error
        read.context.frame.latch(error)
      } finally {
        read.ordinaryNonce = null
        read.ordinaryKind = null
      }
      this.#lightSeedPost(read, failed, fault)
      this.assertBoundLightSeedRow(operation, row)
      const selection = this.#fixedCurrentRevisionSelection()
      joinedCheck(selection, 'light seed revision after tail changed')
      read.revision = {
        ...selection,
        kind: 'fixed-current-revision',
        context: read.context,
        request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
        nonce: joinedFreeze({}),
        executed: false,
        duplicate: false,
        value: undefined,
      }
      read.rowEnabled = true
    } finally {
      read.tailBodyExecuting = false
      read.tail = null
    }
  }
  latchBoundLightSeedFault(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, fault: unknown): void {
    const read = this.#lightSeedPopulationRead
    if (read?.operation === operation) read.context.frame.latch(fault)
  }
}
export interface OriginalLightSeedReferenceMethods {
  readonly handleFor: AuthorityRuntimeReferences['handleFor']
  readonly allocationRow: AuthorityRuntimeReferences['allocationRow']
  readonly allocationRevision: AuthorityRuntimeReferences['allocationRevision']
  readonly mapManagerGetter: Function
  readonly createPopulationReview: AuthorityRuntimeReferences['createPopulationReview']
  readonly assertPopulationReview: AuthorityRuntimeReferences['assertPopulationReview']
  readonly capturePopulationFixedAllocationCheck: AuthorityRuntimeReferences['capturePopulationFixedAllocationCheck']
}
const originalLightSeedReferenceMethods: OriginalLightSeedReferenceMethods = joinedFreeze({
  handleFor: AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow: AuthorityRuntimeReferences.prototype.allocationRow,
  allocationRevision: AuthorityRuntimeReferences.prototype.allocationRevision,
  mapManagerGetter: joinedMapManager!,
  createPopulationReview: AuthorityRuntimeReferences.prototype.createPopulationReview,
  assertPopulationReview: AuthorityRuntimeReferences.prototype.assertPopulationReview,
  capturePopulationFixedAllocationCheck: AuthorityRuntimeReferences.prototype.capturePopulationFixedAllocationCheck,
})
export function readOriginalLightSeedReferenceMethods(): OriginalLightSeedReferenceMethods {
  return originalLightSeedReferenceMethods
}
const lightPopulationRead = AuthorityRuntimeReferences.prototype.readLightSeedPopulation,
  lightBoundRow = AuthorityRuntimeReferences.prototype.reviewBoundLightSeedPopulationRow,
  lightAssertRow = AuthorityRuntimeReferences.prototype.assertBoundLightSeedRow,
  lightSelected = AuthorityRuntimeReferences.prototype.readBoundLightSeedSelectedRow,
  lightFactsTail = AuthorityRuntimeReferences.prototype.reviewBoundLightSeedFactsTail,
  lightAssertFactsTail = AuthorityRuntimeReferences.prototype.assertBoundLightSeedFactsTail,
  lightProtocolLatch = AuthorityRuntimeReferences.prototype.latchBoundLightSeedFault
function lightSeedProtocolFault(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  fault: unknown,
): never {
  try {
    joinedApply(lightProtocolLatch, refs, [operation, fault])
  } catch {}
  throw fault
}
export function latchBoundLightSeedFault(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  fault: unknown,
): void {
  joinedApply(lightProtocolLatch, refs, [operation, fault])
}
export function reviewAuthorityRuntimeReferenceLightSeedPopulation(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityObjectLightSeedPopulationOperation,
): void {
  try {
    joinedApply(lightPopulationRead, refs, [operation])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function reviewBoundLightSeedPopulationRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
): void {
  try {
    joinedApply(lightBoundRow, refs, [operation])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function assertBoundLightSeedRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): void {
  try {
    joinedApply(lightAssertRow, refs, [operation, row])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function readBoundLightSeedSelectedRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): AuthorityRuntimeReferenceCandidateRow | null {
  try {
    return joinedApply(lightSelected, refs, [operation, row]) as AuthorityRuntimeReferenceCandidateRow | null
  } catch (error) {
    return lightSeedProtocolFault(refs, operation, error)
  }
}
export function reviewBoundLightSeedFactsTail(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  try {
    joinedApply(lightFactsTail, refs, [operation, row, tail])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function assertBoundLightSeedFactsTail(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  try {
    joinedApply(lightAssertFactsTail, refs, [operation, row, tail])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}

const populationHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  populationAllocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  populationCurrentAllocationReview = AuthorityRuntimeReferences.prototype.assertCurrentAllocationPopulation,
  populationPoolValid = OriginalObjectPool.prototype.isValidHandle,
  populationMapGet = Map.prototype.get

const planningPopulationCapture = AuthorityRuntimeReferences.prototype.capturePlanningPopulation,
  planningPopulationRead = AuthorityRuntimeReferences.prototype.readPlanningPopulation,
  planningPopulationAssert = AuthorityRuntimeReferences.prototype.assertPlanningPopulation,
  planningPopulationDispose = AuthorityRuntimeReferences.prototype.disposePlanningPopulation
export function captureAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
): AuthorityRuntimeReferencePlanningPopulation {
  return planningPopulationCapture.call(owner)
}
export function readAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferencePlanningRows {
  return planningPopulationRead.call(owner, cap)
}
export function assertAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
  capture = false,
): void {
  planningApply(planningPopulationAssert, owner, [cap, capture])
}
export function disposeAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): void {
  planningPopulationDispose.call(owner, cap)
}

const referenceRewindPrepare = AuthorityRuntimeReferences.prototype.preparePlanningRewind,
  referenceRewindCandidate = AuthorityRuntimeReferences.prototype.assertPlanningRewindCandidate,
  referenceRewindRebase = AuthorityRuntimeReferences.prototype.rebasePlanningAfterRewind,
  referenceRewindJoin = AuthorityRuntimeReferences.prototype.assertPlanningRewindJoin,
  referenceRewindDispose = AuthorityRuntimeReferences.prototype.disposePlanningRewind
export function prepareAuthorityRuntimeReferencePlanningRewind(
  owner: AuthorityRuntimeReferences,
  old: AuthorityRuntimeReferencePlanningPopulation,
  prepared: PreparedRuntimeReferences,
): AuthorityRuntimeReferencePlanningRewind {
  return referenceRewindPrepare.call(owner, old, prepared)
}
export function assertAuthorityRuntimeReferencePlanningRewindCandidate(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  referenceRewindCandidate.call(owner, receipt, old, allocations)
}
export function rebaseAuthorityRuntimeReferencePlanningAfterRewind(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
): AuthorityRuntimeReferencePlanningPopulation {
  return referenceRewindRebase.call(owner, receipt)
}
export function assertAuthorityRuntimeReferencePlanningRewindJoin(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  next: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  referenceRewindJoin.call(owner, receipt, old, next, allocations)
}
export function disposeAuthorityRuntimeReferencePlanningRewind(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
): void {
  referenceRewindDispose.call(owner, receipt)
}

const planningGroundHistoryCapture = AuthorityRuntimeReferences.prototype.capturePlanningGroundHistory,
  planningGroundHistoryChildren = AuthorityRuntimeReferences.prototype.assertPlanningGroundHistoryChildren
export function captureAuthorityRuntimeReferencePlanningGroundHistory(
  owner: AuthorityRuntimeReferences,
  population: AuthorityRuntimeReferencePlanningPopulation,
  history: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistoryPlanningLifetime {
  return planningApply(planningGroundHistoryCapture, owner, [population, history, rows, manager])
}
export function assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
  owner: AuthorityRuntimeReferences,
  population: AuthorityRuntimeReferencePlanningPopulation,
  child: OriginalSourceHistoryPlanningLifetime,
  history: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  planningApply(planningGroundHistoryChildren, owner, [population, child, history, rows, manager])
}

const planningGroundCaptureRead = AuthorityRuntimeReferences.prototype.readPlanningPopulationForGroundCapture
export function readAuthorityRuntimeReferencePlanningPopulationForGroundCapture(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferencePlanningRows {
  return planningApply(planningGroundCaptureRead, owner, [cap])
}

const referenceSpatialCapture = AuthorityRuntimeReferences.prototype.captureSpatialView,
  referenceSpatialAssert = AuthorityRuntimeReferences.prototype.assertSpatialView,
  referenceSpatialSnapshot = AuthorityRuntimeReferences.prototype.readSpatialSnapshot,
  referenceSpatialMember = AuthorityRuntimeReferences.prototype.readSpatialMember,
  referenceSpatialDispose = AuthorityRuntimeReferences.prototype.disposeSpatialView
export function captureAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferenceSpatialView {
  return spatialApply(referenceSpatialCapture, owner, [manager, maps, population])
}
export function assertAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): void {
  spatialApply(referenceSpatialAssert, owner, [view, manager, maps, expectedPopulation])
}
export function readAuthorityRuntimeReferenceSpatialSnapshot(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): AuthorityRuntimeReferenceSpatialSnapshot {
  return spatialApply(referenceSpatialSnapshot, owner, [view, manager, maps])
}
export function readAuthorityRuntimeReferenceSpatialMember(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  handle: OriginalObjectHandle,
): AuthorityRuntimeReferenceSpatialMember | null {
  return spatialApply(referenceSpatialMember, owner, [view, manager, maps, handle])
}
export function disposeAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
): void {
  spatialApply(referenceSpatialDispose, owner, [view])
}

const captureOnlyPrepare = AuthorityRuntimeReferences.prototype.prepareCapturesCommit,
  captureOnlyAssert = AuthorityRuntimeReferences.prototype.assertCapturesCommit
export function prepareAuthorityRuntimeReferenceCapturesCommit(
  owner: AuthorityRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferenceCaptures {
  return planningApply(captureOnlyPrepare, owner, supplierReview ? [batch, supplierReview] : [batch])
}

const capturedGroundBeforeRevision = AuthorityRuntimeReferences.prototype.matchesCapturedGroundBeforeRevision
const capturedUniverseBeforeRevision = AuthorityRuntimeReferences.prototype.assertCapturedUniverseBeforeRevision
const capturedUniversePrepare = AuthorityRuntimeReferences.prototype.prepareCapturedUniverse,
  capturedUniverseWith = AuthorityRuntimeReferences.prototype.withCapturedUniverse,
  capturedUniverseAssert = AuthorityRuntimeReferences.prototype.assertCapturedUniverse
export function prepareAuthorityRuntimeReferenceCapturedUniverse(
  owner: AuthorityRuntimeReferences,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  return joinedApply(capturedUniversePrepare, owner, [registry, universe, registration, batch, review])
}
export function withAuthorityRuntimeReferenceCapturedUniverse<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  return joinedApply(capturedUniverseWith, owner, [prepared, batch, review, body])
}
export function assertAuthorityRuntimeReferenceCapturedUniverseJoined(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  phase: AuthorityRuntimeCapturedUniversePhase,
): void {
  joinedApply(capturedUniverseAssert, owner, [prepared, batch, phase])
}
export function assertAuthorityRuntimeReferenceCapturedUniverseBeforeRevision(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  expected: object,
): void {
  joinedApply(capturedUniverseBeforeRevision, owner, [prepared, batch, expected])
}

export function matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision(
  owner: AuthorityRuntimeReferences,
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  expected: object,
  observed: object,
): boolean {
  return joinedApply(capturedGroundBeforeRevision, owner, [allocations, manager, registry, expected, observed])
}

const registrationUniversePrepare = AuthorityRuntimeReferences.prototype.prepareRegistrationUniverse,
  registrationUniverseWith = AuthorityRuntimeReferences.prototype.withRegistrationUniverse,
  registrationUniverseAssert = AuthorityRuntimeReferences.prototype.assertRegistrationUniverse
export function prepareAuthorityRuntimeReferenceRegistrationUniverse(
  owner: AuthorityRuntimeReferences,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  return joinedApply(registrationUniversePrepare, owner, [registry, universe, registration, review])
}
export function withAuthorityRuntimeReferenceRegistrationUniverse<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  return joinedApply(registrationUniverseWith, owner, [prepared, review, body])
}
export function assertAuthorityRuntimeReferenceRegistrationUniverse(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  registration: StagedEntityRegistration,
): void {
  joinedApply(registrationUniverseAssert, owner, [prepared, registration])
}

const registrationUniverseCurrentSupplier = AuthorityRuntimeReferences.prototype.reviewRegistrationCurrentSupplier
export function reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  body: () => T,
): T {
  return joinedApply(registrationUniverseCurrentSupplier, owner, [prepared, body])
}

const projectileReferenceReserve = AuthorityRuntimeReferences.prototype.reserveProjectileReference,
  projectileReferenceRead = AuthorityRuntimeReferences.prototype.readPendingProjectileReference,
  projectileReferenceAssertOwner = AuthorityRuntimeReferences.prototype.assertPendingProjectileReferenceOwner,
  projectileReferenceCapture = AuthorityRuntimeReferences.prototype.capturePendingProjectileGoalNotification
export function reserveAuthorityPendingProjectileReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['reserveProjectileReference']>
): AuthorityPendingProjectileReference {
  return joinedApply(projectileReferenceReserve, owner, args)
}
export function readAuthorityPendingProjectileReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['readPendingProjectileReference']>
): ReturnType<AuthorityRuntimeReferences['readPendingProjectileReference']> {
  return joinedApply(projectileReferenceRead, owner, args)
}
export function assertAuthorityPendingProjectileReferenceOwner(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['assertPendingProjectileReferenceOwner']>
): void {
  joinedApply(projectileReferenceAssertOwner, owner, args)
}
export function captureAuthorityPendingProjectileGoalNotification(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['capturePendingProjectileGoalNotification']>
): OriginalNotificationWrites {
  return joinedApply(projectileReferenceCapture, owner, args)
}

const registrationNativeMapRead = AuthorityRuntimeReferences.prototype.readRegistrationNativeMapInvocation,
  registrationNativeMapPerform = AuthorityRuntimeReferences.prototype.performRegistrationNativeMapInvocation
function registrationNativeMapRequestOwner(request: AuthorityRuntimeReferenceRegistrationNativeMapRequest): {
  owner: AuthorityRuntimeReferences
  nonce: object
} {
  const binding =
      request && typeof request === 'object'
        ? (joinedApply(joinedWeakGet, registrationNativeMapRequests, [request]) as
            | { owner: WeakRef<AuthorityRuntimeReferences>; nonce: object }
            | undefined)
        : undefined,
    owner = binding
      ? (joinedApply(joinedDeref, binding.owner, []) as AuthorityRuntimeReferences | undefined)
      : undefined
  joinedCheck(binding && owner, 'unminted or expired native registration Map request')
  return { owner, nonce: binding.nonce }
}
export function readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
): AuthorityRuntimeReferenceRegistrationNativeMapInvocation {
  const binding = registrationNativeMapRequestOwner(request)
  return joinedApply(registrationNativeMapRead, binding.owner, [request, binding.nonce])
}
export function performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
): unknown {
  const binding = registrationNativeMapRequestOwner(request)
  return joinedApply(registrationNativeMapPerform, binding.owner, [request, binding.nonce])
}

const registrationCandidateScopeAssert = AuthorityRuntimeReferences.prototype.assertRegistrationCandidateScope
export function assertAuthorityRuntimeReferenceRegistrationCandidateScope(
  owner: AuthorityRuntimeReferences,
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  registration: StagedEntityRegistration,
): void {
  joinedApply(registrationCandidateScopeAssert, owner, [allocations, manager, registry, registration])
}

const routePrefixOwner = AuthorityRuntimeReferences.isOrdinaryRoutePrefixOwner,
  routePrefixReview = AuthorityRuntimeReferences.prototype.reviewRoutePrefixOperation,
  routePrefixAssert = AuthorityRuntimeReferences.prototype.assertBoundRoutePrefixOperation,
  routePrefixRevoke = AuthorityRuntimeReferences.prototype.revokeBoundRoutePrefixOperation
const groundPopulationReview = AuthorityRuntimeReferences.prototype.reviewRetainedGroundPopulation
export function reviewRetainedAuthorityGroundPopulation(
  owner: AuthorityRuntimeReferences,
  audit: (read: AllocationRowReader) => void,
): boolean {
  return joinedApply(groundPopulationReview, owner, [audit])
}
export function reviewAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  // An unknown DATA receiver keeps the exact original public allocation read.
  // The private brand test has no Proxy trap or public method dispatch.
  if (!joinedApply(routePrefixOwner, undefined, [owner])) {
    routePrefixPerform(operation, false)
    return
  }
  joinedApply(routePrefixReview, owner, [operation])
}
export function assertBoundAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  joinedApply(routePrefixAssert, owner, [operation])
}

/** Admission metadata only; executes no caller/provider and grants no scope. */
export function isAuthorityRuntimeReferenceRoutePrefixEnvironmentCurrent(): boolean {
  try {
    return routePrefixEnvironmentCurrent() && joinedCurrentParserDispatch() && joinedFixedIteratorDispatch()
  } catch {
    return false
  }
}

export function revokeBoundAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  joinedApply(routePrefixRevoke, owner, [operation])
}

// Capture the defining implementation, rather than a mutable public wrapper.
const ordinaryAllocationRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  allocationRevisionTopology = AuthorityRuntimeReferences.canShareAllocationRevisionClose
export function canShareAuthorityRuntimeReferenceAllocationRevisionClose(owner: unknown): boolean {
  return allocationRevisionTopology(owner)
}

// Captured defining implementation. The boolean grants no Source, registry
// membership, allocation lifetime, draft, operation or mutation permission.
const allocationTableMetadataCurrent = AuthorityRuntimeReferences.isAllocationTableMetadataCurrent
export function isAuthorityRuntimeReferenceAllocationTableMetadataCurrent(owner: unknown, expected: unknown): boolean {
  return joinedApply(allocationTableMetadataCurrent, undefined, [owner, expected]) as boolean
}

const bloodReferenceReserve = AuthorityRuntimeReferences.prototype.reserveBloodReference,
  bloodReferenceRead = AuthorityRuntimeReferences.prototype.readPendingBloodReference,
  bloodReferenceAssertOwner = AuthorityRuntimeReferences.prototype.assertPendingBloodReferenceOwner,
  bloodReferenceCapture = AuthorityRuntimeReferences.prototype.capturePendingBloodGoalNotification
export function reserveAuthorityPendingBloodReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['reserveBloodReference']>
): AuthorityPendingBloodReference {
  return joinedApply(bloodReferenceReserve, owner, args)
}
export function readAuthorityPendingBloodReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['readPendingBloodReference']>
): ReturnType<AuthorityRuntimeReferences['readPendingBloodReference']> {
  return joinedApply(bloodReferenceRead, owner, args)
}
export function assertAuthorityPendingBloodReferenceOwner(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['assertPendingBloodReferenceOwner']>
): void {
  joinedApply(bloodReferenceAssertOwner, owner, args)
}
export function captureAuthorityPendingBloodGoalNotification(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['capturePendingBloodGoalNotification']>
): OriginalNotificationWrites {
  return joinedApply(bloodReferenceCapture, owner, args)
}

const bloodBirthNotification = AuthorityRuntimeReferences.prototype.peekBloodBirthGoalNotification
export function readAuthorityBloodBirthNotification(
  references: AuthorityRuntimeReferences,
  owner: AuthorityBloodBirths,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(bloodBirthNotification, references, [owner, actor])
}

const pcCorpseDeathNotification = AuthorityRuntimeReferences.prototype.peekPcCorpseDeathNotification
export function readAuthorityPcCorpseDeathNotification(
  references: AuthorityRuntimeReferences,
  owner: import('./AuthorityOriginalPcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(pcCorpseDeathNotification, references, [owner, actor])
}

const npcCorpseDeathNotification = AuthorityRuntimeReferences.prototype.peekNpcCorpseDeathNotification
export function readAuthorityNpcCorpseDeathNotification(
  references: AuthorityRuntimeReferences,
  owner: import('./AuthorityOriginalNpcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(npcCorpseDeathNotification, references, [owner, actor])
}
