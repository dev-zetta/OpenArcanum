import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  copyOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  readAuthorityObjectLightSeedPopulationOperationMetadata as lightPopulationMetadata,
  isAuthorityObjectLightSeedPopulationOperationNative as lightPopulationNative,
  performAuthorityObjectLightSeedPopulationLoop as lightPopulationPerform,
  performAuthorityObjectLightSeedPopulationCurrentOriginalRow as lightPopulationOriginalRow,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
} from '../AuthorityObjectLights'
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
} from '../AuthorityObjectLightSeeds'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalSourceHistoryPlanningLifetime,
  captureOriginalSourceHistoryPlanningChild,
  assertOriginalSourceHistoryPlanningChildLifetimes,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from '../OriginalSourceHistory'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from '../OriginalRuntimeReferences'

import { createHash, randomBytes } from 'node:crypto'
import { types } from 'node:util'
import type ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  readAuthorityPendingBloodAllocation,
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import { readAuthorityPendingProjectileAllocation } from '../AuthorityProjectileBirths'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import {
  contributeAuthorityAllocationDraft,
  readAuthorityAllocationFinalCandidate,
  readAuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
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
import Entity from '../../../shared/entity/Entity'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  captureFixedAllocationRegistryCheck,
  captureFixedAllocationOwnedRegistryCheck,
  isFixedAllocationStructureIdentityCallbackFree,
  type AuthorityFixedAllocationStructure,
} from '../AuthorityFixedAllocationStructure'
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
} from '../../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import {
  bindOriginalRuntimeInitialRowReview,
  readOriginalRuntimeInitialRows,
  readOriginalStaticTemporaryIds,
  type OriginalStaticTemporaryIds,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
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
} from '../AuthorityReferenceUniverse'
import {
  hasCommittedAuthorityReferenceRoster,
  reviewRetainedAuthorityReferenceRoster,
  type RetainedAuthorityReferenceMember,
} from '../AuthorityReferenceUniverse'
import {
  captureOriginalNotificationWrites,
  type OriginalNotificationWrites,
  captureOriginalNotificationReference,
  recaptureOriginalNotificationReference,
  validateOriginalNotificationReference,
  type OriginalNotificationReference,
  type OriginalNotificationValidation,
} from '../OriginalNotificationReferences'
import { getOriginalCurrentObjectId, originalObjectIdStaticDomain } from '../OriginalCurrentObjectId'
import {
  isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  readOriginalSourceHistoryTemporaryId,
  readOriginalSourceHistoryCache,
  type OriginalSourceHistory,
} from '../OriginalSourceHistory'
import { lookupOriginalPermanentId, type OriginalPermanentIdLookupReport } from '../OriginalPermanentIdLookup'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceQueries,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthoritySourceGroundRoutePrefixMetadata,
  performAuthoritySourceGroundRoutePrefix,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRoutePrefixMetadata,
} from '../AuthoritySourceGroundOrder'

import Utils from '../../../shared/misc/Utils'
import GameMap from '../../../shared/map/GameMap'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataWeakMap,
} from '../AuthorityCallbackFreeMetadata'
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
} from '../AuthorityRawPlanningData'
import type AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import { captureOnlyAssert } from '../AuthorityRuntimeReferences'


export const PROFILE = 'world-live-reference-registry-v1' as const,
  CODEC = 'modern-object-id-v1' as const
export const LIMIT = 100000,
  NULL_HANDLE = Object.freeze({ low: 0, high: 0 })
export const joinedRegistrationPhase = readManagerNativeRegistrationPhase
export const selectedRegistrationLifetime = Manager.prototype.assertStagedRegistrationLifetime
export const NAMES = [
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
export const nativeType = (name: string) => (name === 'Keyring' ? 12 : NAMES.indexOf(name))
export const MODERN = [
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
export const HISTORICAL = ['npc-copy', 'item-birth', 'container-birth', 'gold-birth', 'projectile-birth', 'blood-birth']
export const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority runtime references: ${detail}`), { code: 'UNSUPPORTED_RUNTIME_REFERENCE' })
}
export const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
export const uint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
export const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
export const positive = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
export const nonzero = (h: OriginalObjectHandle) => h.low !== 0 || h.high !== 0
export const handleKey = (h: OriginalObjectHandle) => `${h.low}:${h.high}`
export const allocationHandleFrozen = Object.isFrozen
export const allocationHandleFreeze = Object.freeze
export const allocationHandleDescriptor = Object.getOwnPropertyDescriptor
export const cacheMemoArrayFrom = Array.from
export function text(v: unknown): string {
  check(
    typeof v === 'string' && v.length > 0 && v.length <= 8192 && !/[\x00-\x1f\x7f]/.test(v),
    'bounded identity required',
  )
  return v
}
export function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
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
export function handle(v: unknown): OriginalObjectHandle {
  const d = data(v, ['low', 'high'])
  check(uint(d.low) && uint(d.high), 'unsigned handle required')
  return Object.freeze({ low: d.low, high: d.high })
}
export function namespace(v: unknown): string {
  check(typeof v === 'string' && /^[a-f0-9]{32}$/.test(v) && !/^0+$/.test(v), 'nonzero modern world namespace required')
  return v
}
export function rawId(v: unknown): string {
  check(typeof v === 'string' && /^[a-f0-9]{48}$/.test(v), 'exact original ObjectID bytes required')
  decodeOriginalObjectId(Buffer.from(v, 'hex'))
  return v
}
export const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object,
  arrayKind = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!,
  arrayLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!,
  arrayOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!,
  arrayBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
export function idBytes(input: unknown): Buffer {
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
export function savedReferenceBytes(input: unknown): Buffer {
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
export function cacheKey(raw: string): string {
  return cacheKeyFromBytes(Buffer.from(raw, 'hex'))
}
export function cacheKeyFromBytes(bytes: Buffer): string {
  const tag = bytes.readInt16LE()
  return `${tag}:${tag === 1 ? bytes.subarray(8, 12).toString('hex') : tag === 2 || tag === 3 ? bytes.subarray(8).toString('hex') : ''}`
}
export function modernId(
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
export type PendingBirthKind = 'projectile' | 'blood'
export type PendingBirthReference = AuthorityPendingProjectileReference | AuthorityPendingBloodReference
export type PendingBirthAllocation =
  ReturnType<typeof readAuthorityPendingProjectileAllocation> | ReturnType<typeof readAuthorityPendingBloodAllocation>
export interface PendingBirthReferenceRow {
  readonly kind: PendingBirthKind
  readonly owner: WeakRef<AuthorityProjectileBirths | AuthorityBloodBirths>
  readonly entity: WeakRef<Entity>
  readonly id: string
  readonly assertCurrent: () => void
  readonly row: AuthorityRuntimeReferenceRow
}
export interface PendingBirthReferenceScope {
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
export interface CandidateCapture {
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
export const allocationCandidates = new WeakMap<object, CandidateCapture>()
export function candidateCapture(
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
export const captureOnlyJoins = new WeakMap<object, { owner: WeakRef<AuthorityRuntimeReferences>; token: object }>()
export const captureOwnDescriptor = Object.getOwnPropertyDescriptor,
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
export const preparedCaptureJoins = new WeakMap<object, (batch: AuthorityRuntimeCaptureBatch) => void>()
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
export interface PopulationExpected {
  readonly actor: WeakRef<Entity>
  readonly key: string
  readonly incarnation: number
  readonly low: number
  readonly high: number
  readonly handleKey: string
  readonly immutableRow?: AuthorityRuntimeReferenceRow
}
export interface PopulationReview {
  readonly state: WeakRef<State>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly expected: readonly PopulationExpected[]
  roster?: RetainedPopulationRoster
}
export type FixedPopulationChecks = WeakMap<AuthorityFixedAllocationStructure, () => boolean>
export interface RetainedPopulationRoster {
  readonly members: readonly RetainedAuthorityReferenceMember[]
  readonly late: readonly RetainedPopulationCheck[]
  readonly fixedIds: number
}
export interface RetainedPopulationCheck {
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
export interface ReferencePlanningRewind {
  readonly old: AuthorityRuntimeReferencePlanningPopulation
  readonly before: WeakRef<State>
  readonly beforeEpoch: number
  readonly allocations: AuthorityRuntimeReferenceCandidate
  phase: 'prepared' | 'applied' | 'rolled-back' | 'discarded' | 'published' | 'rebased' | 'disposed'
  appliedEpoch: number
  rollbackEpoch: number
  next?: AuthorityRuntimeReferencePlanningPopulation
}
export const planningPreparedReferences = new WeakMap<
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
export interface SpatialView {
  readonly scope: WeakRef<Scope>
  readonly state: WeakRef<State>
  readonly parent: AuthorityRuntimeReferencePlanningPopulation
  readonly parentRecord: PlanningPopulation
  readonly generation: number
  readonly value: AuthorityRuntimeReferenceSpatialSnapshot
  readonly byHandle: Map<string, number>
  readonly allocations: readonly (EntitySpatialAllocationStamp | null)[]
}
export const spatialApply = Reflect.apply,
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
export function spatialCell<T>(array: T[], index: number, value: T): void {
  const descriptor = spatialCreate(null) as PropertyDescriptor
  descriptor.value = value
  descriptor.writable = true
  descriptor.enumerable = true
  descriptor.configurable = true
  spatialDefine(array, `${index}`, descriptor)
}
export function spatialHandleKey(value: unknown): string {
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

export interface PlanningPopulation {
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
export const PLANNING_ROWS_PER_RECIPE = 64
export const planningApply = Reflect.apply
export const planningWeakGet = WeakMap.prototype.get,
  planningWeakSet = WeakMap.prototype.set,
  planningWeakDelete = WeakMap.prototype.delete,
  planningDeref = WeakRef.prototype.deref,
  planningMapGet = Map.prototype.get,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!

export interface Binding {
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
export interface Entry {
  readonly row: AuthorityRuntimeReferenceRow
  readonly binding: Binding | null
  current: AuthorityRuntimeCurrentObjectState
}
export interface CacheIdentity {
  readonly entry: Entry
  readonly raw: string
  readonly key: string | null
  readonly prototype: boolean
  exactCache?: OwnedRegistryGenerationToken
  exactHandle?: OriginalObjectHandle
}
export interface CacheCoverageMemo {
  readonly rows: (CacheIdentity | undefined)[]
  busy: boolean
}
export type AllocationRowReader = (handle: OriginalObjectHandle) => AuthorityRuntimeReferenceCandidateRow | null
export interface GroundPopulationReview {
  readonly state: State
  readonly epoch: number
  readonly reviewed: Set<Entry>
}
export interface CacheEntry {
  readonly rawObjectId: string
  readonly handle: OriginalObjectHandle
  readonly immutableHandleKey: string | undefined
}
export interface State {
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
export interface Scope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly mapRows: readonly (readonly [string, AuthorityMap])[]
  readonly sourceRows?: OriginalRuntimeInitialRows
  readonly sourceHistory?: OriginalSourceHistory
  readonly sourceCache: ReadonlyMap<string, Readonly<{ mapId: string; rawObjectId: string }>>
  readonly currentMap?: () => { readonly mapId: string; readonly nativeMapId: number }
}
export interface Candidate {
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
export type CaptureField = 'destroyed' | 'dynamic' | 'location' | 'map'
export interface CaptureFact {
  readonly handle: OriginalObjectHandle
  readonly field: CaptureField
  readonly value: string
}
export interface CaptureWork {
  readonly before: State
  readonly after: State
  readonly baselineEpoch: number
  readonly facts: CaptureFact[]
  readonly references: readonly OriginalNotificationReference[]
  readonly beforeReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null
  report: Readonly<{ reason: string; key: string; rawObjectId: string }> | null | undefined
}
export interface CaptureCommitImage {
  readonly currents: readonly Readonly<{ entry: Entry; current: AuthorityRuntimeCurrentObjectState }>[]
  readonly cache: State['cache']
  readonly cacheEntries: State['cacheEntries']
  readonly cacheOrdered: State['cacheOrdered']
  readonly cacheInsertions: State['cacheInsertions']
  readonly report: CaptureWork['beforeReport']
}
export interface JoinedCaptureUniverseWork {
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
export interface RegisteredUniverseWork {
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
export interface JoinedCaptureSupplierFrame {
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
export type RegistrationNativeMapContext = {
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
export interface RegistrationNativeMapRead {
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
export const joinedGlobal = globalThis,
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
export const joinedApply = Reflect.apply,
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
export interface RegistrationLightSeedPopulationRead {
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
export interface RegistrationInstallBindingsRun {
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
export interface RegistrationFixedInstalledBindingRun {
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
export interface RegistrationFixedRollbackBindingRun {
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
export interface RegistrationFixedBindingRun {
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
export interface RegistrationFixedUniverseRead {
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
export interface RegistrationFixedCurrentBinding {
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
export interface CurrentRevisionSelection {
  readonly state: State
  readonly scope: Scope
  readonly registry: ReadonlyMap<string, Entity>
  readonly tokens: WeakMap<State, object>
}
export interface RegistrationFixedCurrentRevision {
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
export interface CurrentAllocationSelection {
  readonly state: State
  readonly binding: Binding
  readonly entry: Entry
  readonly scope: Scope
  readonly pool: OriginalObjectPool
  readonly low: number
  readonly high: number
}
export interface RegistrationFixedCurrentAllocation {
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
export interface SelectedAllocationSelection {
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
export interface RegistrationFixedSelectedAllocation {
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
export const joinedManagerProxyMatches = matchesManagerNativeRegistrationProxyCheck,
  joinedSelectedLeaseMetadata = isManagerEntityAllocationLeaseCallbackFree
export const joinedCurrentUtil = require('node:util') as typeof import('node:util'),
  joinedCurrentTypes = types,
  joinedCurrentPoolValidity = isOriginalObjectPoolValidHandleCallbackFree,
  joinedCurrentCreate = Object.create,
  joinedCurrentObjectPrototype = Object.prototype
export function joinedCurrentParserDispatch(): boolean {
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
export function joinedCurrentSpreadImage(row: unknown, current: unknown): object | null {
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
export const joinedArrayPrototype = Array.prototype,
  joinedMapEntries = Map.prototype[Symbol.iterator],
  joinedMapValues = Map.prototype.values,
  joinedArrayValues = Array.prototype[Symbol.iterator],
  joinedArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  joinedMapIteratorPrototype = Object.getPrototypeOf(new Map().values()),
  joinedArrayIteratorNext = joinedArrayIteratorPrototype.next,
  joinedMapIteratorNext = joinedMapIteratorPrototype.next,
  joinedIteratorIdentity = Object.getPrototypeOf(joinedArrayIteratorPrototype)[Symbol.iterator]
export const joinedCaptureBaseFlagNames = joinedFreeze(projectOriginalFlags('FLAGS', 0x7fffffff))
export const joinedAllocationCandidates = new JoinedWeakMap<object, CandidateCapture>(),
  joinedAllocationKinds = new JoinedWeakSet<object>(),
  joinedPreparedReferences = new JoinedWeakMap<
    object,
    { readonly owner: WeakRef<AuthorityRuntimeReferences>; readonly token: object }
  >()
export const registrationNativeMapRequests = new JoinedWeakMap<
  object,
  { readonly owner: WeakRef<AuthorityRuntimeReferences>; readonly nonce: object }
>()
export function joinedCheck(value: unknown, detail: string): asserts value {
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
export function discardJoinedPromise(value: object): void {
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
export function joinedFaults(first: unknown, second: unknown): AggregateError {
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
export function joinedValue(object: unknown, key: PropertyKey): unknown {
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
export function joinedRegistryBrand(map: unknown): boolean {
  return readOwnedRegistryGenerationMetadata(map) !== null || joinedIsMap(map)
}
export function joinedRegistryDispatch(map: ReadonlyMap<unknown, unknown>): boolean {
  return (
    readOwnedRegistryGenerationMetadata(map) !== null ||
    (!joinedIsProxy(map) && joinedIsMap(map) && joinedDataLookup(map, 'get') === joinedMapGet)
  )
}
export function joinedManagerRegistryIs(manager: object, registry: ReadonlyMap<string, Entity>): boolean {
  if (joinedIsProxy(manager)) return false
  const owned = readOwnedRegistryProperty(manager, 'entities')
  if (owned) return owned === registry
  const descriptor = joinedOwn(manager, 'entities')
  return !!descriptor && joinedHasOwn(descriptor, 'value') && descriptor.value === registry
}
export function joinedSameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
export const joinedEnvironment: readonly Readonly<{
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
export function assertJoinedEnvironment(): void {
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
export function revisionMethodIs(input: unknown, key: PropertyKey, expected: unknown): boolean {
  for (let depth = 0; depth < 32; depth++) {
    if (!input || (typeof input !== 'object' && typeof input !== 'function') || joinedIsProxy(input)) return false
    const d = joinedOwn(input, key)
    if (d) return joinedHasOwn(d, 'value') && d.value === expected
    input = joinedProto(input)
    if (input === null) return expected === undefined
  }
  return false
}
export function joinedDataLookup(object: object, key: PropertyKey): unknown {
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
export function joinedFixedIteratorDispatch(iterator?: object, next?: Function): boolean {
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
export function sameJoinedSnapshot(a: State['snapshot'], b: State['snapshot']): boolean {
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

export const routePrefixMetadata = readAuthoritySourceGroundRoutePrefixMetadata,
  routePrefixPerform = performAuthoritySourceGroundRoutePrefix,
  routePrefixMember = isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree,
  routePrefixHistory = isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  routePrefixOwnedRegistry = readOwnedRegistryProperty
export interface RouteNativePrefixSelection {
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
export function routePrefixSameOwn(input: unknown, key: PropertyKey, expected: unknown): boolean {
  if (!input || typeof input !== 'object' || joinedIsProxy(input)) return false
  const field = joinedOwn(input, key)
  return !!field && joinedHasOwn(field, 'value') && field.value === expected
}
/** Same fresh environment checks as the joined builder, with no throwing
 * semantic validator during admission and no cached successful verdict. */
export function routePrefixEnvironmentCurrent(): boolean {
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

export interface CaptureCommitWork {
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
