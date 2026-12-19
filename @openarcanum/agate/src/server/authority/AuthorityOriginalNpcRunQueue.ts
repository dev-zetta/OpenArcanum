// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { AuthorityEntity } from './AuthorityTypes'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalInventorySpeedGrant } from './AuthorityOriginalInventorySpeed'
import type {
  AuthorityOriginalNpcEquipmentExpected,
  AuthorityOriginalNpcEquipmentPickupCompletion,
} from './AuthorityOriginalNpcEquipment'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import Prototype from '../../shared/entity/Prototype'
import Entity from '../../shared/entity/Entity'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntityPlanningAllocationStamp,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership from './InventoryOwnership'
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import type AuthorityOriginalNpcMotion from './AuthorityOriginalNpcMotion'
import {
  type OriginalNpcMotionRunResult,
  readAuthorityOriginalNpcRunMotionEffect,
  stageAuthorityOriginalNpcRunBegin,
  stageAuthorityOriginalNpcRunUpdate,
  stageAuthorityOriginalNpcRunMoveCleanup,
  stageAuthorityOriginalNpcRunRootCleanup,
  stageAuthorityOriginalNpcRunRotation,
  stageAuthorityOriginalNpcPickupFinish,
  readAuthorityOriginalNpcCurrentAid,
} from './AuthorityOriginalNpcMotion'
import {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcRunInputs,
} from './AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcPlannerInputs } from './AuthorityOriginalNpcPlannerInputs'
import OriginalConversationState from './OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import type AuthorityOriginalNpcRouteWorld from './AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  captureAuthorityOriginalEmptyRegistrationClock,
  assertAuthorityOriginalEmptyRegistrationClock,
  type AuthorityOriginalEmptyRegistrationClock,
} from './AuthorityOriginalSpellCasting'
import type AuthorityOriginalSpellCasting from './AuthorityOriginalSpellCasting'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerCheckpoint,
} from './OriginalAnimationScheduler'
import {
  type AuthorityOriginalNpcRouteWorldOptions,
  reserveAuthorityOriginalNpcRouteRegistration,
  reserveAuthorityOriginalNpcRouteRegistrationPrefix,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  readAuthorityOriginalNpcRoutePickupNear as routePickupNear,
  readAuthorityOriginalNpcRouteCollision as routeCollision,
  readAuthorityOriginalNpcRouteCollisionBlocked as routeBlocked,
  readAuthorityOriginalNpcRouteAdjacent as routeAdjacent,
  readAuthorityOriginalNpcRouteTerrainBlocked as routeTerrain,
  readAuthorityOriginalNpcRouteFirstRestriction as routeRestriction,
  readAuthorityOriginalNpcRouteObjectRestricts as routeRestricts,
  readAuthorityOriginalNpcRouteFirstSpecialRestriction as routeSpecial,
  readAuthorityOriginalNpcRouteDestinationBlocked as routeDestination,
  readAuthorityOriginalNpcRouteSelectedObjectFlags as routeBaseFlags,
  assertAuthorityOriginalNpcRoutePlanningInstall as routePlanningInstall,
  planAuthorityOriginalNpcRouteNativePath as routeNativePath,
  tryAuthorityOriginalNpcRouteAdjacentNativePath as routeAdjacentNativePath,
  readAuthorityOriginalNpcRouteSelectedRunFacts as routeRunFacts,
  readAuthorityOriginalNpcRouteRunSceneryContext as routeSceneryContext,
  readAuthorityOriginalNpcRouteRunNextTileInterrupt as routeNextTileInterrupt,
  lookupAuthorityOriginalNpcRouteFootstep as routeFootstep,
  runAuthorityOriginalNpcRouteCenterEffects as routeCenter,
} from './AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalSourceRegistrationQueuePrefix,
  assertAuthorityOriginalSourceRegistrationQueueWorld,
  assertAuthorityOriginalSourceRegistrationOperation,
  reviewAuthorityOriginalSourceRegistrationCurrentSupplier,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationOperation,
  assertAuthorityOriginalNpcRunQueueWorld,
  readAuthorityOriginalNpcRunQueueInitialState,
  readAuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunRegistrationEnabled,
  readAuthorityOriginalNpcRunCombatMode,
  readAuthorityOriginalNpcPickupCounter,
  appendAuthorityOriginalNpcRunRegistrationCaptures,
  accountAuthorityOriginalNpcRun,
  arbitrateAuthorityOriginalNpcRunPriority,
  presentAuthorityOriginalNpcRunMutedSound,
  readAuthorityOriginalNpcRunCasting,
  readAuthorityOriginalNpcRunActorPriority,
  assertAuthorityOriginalNpcRunSchedulerBinding,
  readAuthorityOriginalNpcRunSchedulerWork,
  readAuthorityOriginalNpcRunSchedulerClock as worldSchedulerClock,
  captureAuthorityOriginalNpcRunSchedulerRegistration,
  assertAuthorityOriginalNpcRunSchedulerRegistration,
  readAuthorityOriginalNpcRunSchedulerSnapshot,
  readAuthorityOriginalNpcRunSchedulerRestore,
} from './AuthorityOriginalSpellWorld'
import {
  createOriginalQueuedRunState,
  validateOriginalRunScratch,
  validateOriginalQueuedRunState,
  requestOriginalQueuedRun,
  requestOriginalQueuedMoveNear,
  interruptOriginalQueuedRun,
  stepOriginalQueuedRun,
  type OriginalQueuedRunState,
  type OriginalRunContext,
  type OriginalRunNativePoint,
  type OriginalRunPath,
  type OriginalRunScratch,
  type OriginalQueuedRunHost,
} from './OriginalQueuedRun'
import { findOriginalRunPath, type OriginalRunPlannerHost } from './OriginalRunPlanner'
import type {
  AuthorityNpcPlanningBudgetReading,
  AuthorityNpcPlanningBudgetCheckpoint,
  OriginalNpcPlanningBudgetImage,
  OriginalNpcPlanningBudgetState,
} from './AuthorityOriginalNpcPlanningBudget'
import { originalActorCollisionFlags } from './OriginalActorCollision'
import { originalSpellRotationBetween } from './OriginalSpellGeometry'

/** Identity-only options. No caller-selected callback/host is accepted. World
 * must privately pair this exact owner before initialize can read cold state. */
export type AuthorityOriginalNpcRunQueueOptions = AuthorityOriginalNpcRouteWorldOptions & {
  readonly route: AuthorityOriginalNpcRouteWorld
}
export type AuthorityOriginalNpcRunQueuePhase =
  'initialize' | 'live' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
export interface AuthorityOriginalNpcRunQueueInitialState {
  readonly profile: 'fresh-source-npc-cold-run-slot-zero-buffer-v2' | 'fresh-source-npc-cold-run-buffer-v3'
  readonly path: OriginalRunPath
  readonly extraTarget: OriginalRunNativePoint | null
  readonly frameIntervalMs: number
}
/** Explicit per-world native-global policy. Nullable default delay refuses a
 * reached -3 control; ordinary mode0 is not an assertion about machine globals. */
export interface AuthorityOriginalNpcRunQueuePolicy {
  readonly version: 1
  readonly profile: 'selected-source-lukan-native-run-mode0-v1' | 'source-critter-native-run-mode0-v1'
  readonly mode: 0
  readonly executionFlags: 0
  readonly rawCleanupMode: 0
  readonly rawInterruptMode: 0
  readonly actionAccounting: 'source-npc-inactive-action-accounting-v1'
  readonly defaultDelayMs: number | null
  readonly npcSearchCountLimit: 10
  readonly npcSearchElapsedLimit: 250
}
export type AuthorityOriginalNpcRunOpcode =
  '0042E9B0' | '004305D0' | '00430F20' | '0042B090' | '0042C440' | '0042C650' | '0042BD40'
/** Opaque constructor preparation. A copied handle/lineage DTO cannot mint
 * this private Queue/draft claim. It expires with its actual transaction. */
declare const pickupTargetBrand: unique symbol
export interface AuthorityOriginalNpcPickupTarget {
  readonly [pickupTargetBrand]: true
}
/** Deterministic owned scratch policy, NOT recovered retail stack padding.
 * Include this profile in behavior/content identity when Source15 is enabled. */
export const ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE =
  'modern-zeroed-goal15-registration-saved-slots-v1' as const
export interface OriginalNpcPickupTargetLineage {
  readonly sourcePath: string
  readonly key: string
  readonly sourceRowKey: string
  readonly memberKey: string | null
  readonly originKind: string
  readonly originKey: string
  readonly rawObjectId: string
  readonly mapId: string
  readonly typeId: number
  readonly prototypeId: number
  readonly incarnation: number
}
/** Trusted World plumbing only. Runtime handle remains separate from native
 * LOCATION and saved24-byte ObjectID. This view is never checkpoint input. */
export interface AuthorityOriginalNpcPickupTargetView {
  readonly entity: AuthorityEntity
  readonly handle: OriginalObjectHandle
  readonly lineage: OriginalNpcPickupTargetLineage
}
export interface AuthorityOriginalNpcPickupCaptureInputs extends AuthorityOriginalNpcPickupTargetView {
  readonly scratchProfile: typeof ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE
  readonly previousSaved: readonly Uint8Array[]
}
const pickupRetainedHasOwn = Object.hasOwn,
  pickupRegistryIsMap = types.isMap,
  pickupRegistryIsProxy = types.isProxy,
  pickupRegistryFreeze = Object.freeze
const pickupBaseFlagNames = pickupRegistryFreeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  pickupItemFlagNames = pickupRegistryFreeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff))
type PickupRegistry = ReadonlyMap<string, Entity>
/** Only the defining-owner slot admits its known accessor. Unknown accessors
 * retain the old refusal; exact before/candidate identity remains external. */
function pickupManagerRegistry(manager: unknown): PickupRegistry | undefined {
  if (!manager || typeof manager !== 'object' || pickupRegistryIsProxy(manager)) return undefined
  const owned = readOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (owned) return owned
  const field = checkpointDescriptor(manager, 'entities')
  return field && pickupRetainedHasOwn(field, 'value') ? field.value : undefined
}
function pickupActualRegistry(registry: unknown): registry is PickupRegistry {
  return (
    !!registry &&
    typeof registry === 'object' &&
    !pickupRegistryIsProxy(registry) &&
    (pickupRegistryIsMap(registry) || readOwnedRegistryGenerationMetadata(registry) !== null)
  )
}
interface PickupRestoreRegistries {
  readonly before: PickupRegistry
  readonly candidate: PickupRegistry
}
/** A privately retained real Queue operand, never a saved handle claim.
 * The identity recipe deliberately excludes mutable LOCATION/parent/flags. */
interface RetainedPickupTarget {
  readonly entity: WeakRef<AuthorityEntity>
  readonly handle: OriginalObjectHandle
  readonly lineage: OriginalNpcPickupTargetLineage
  readonly allocation: EntitySpatialAllocationStamp
  readonly raw: AuthorityRawPlanningData
  readonly registry: WeakRef<PickupRegistry>
  readonly notifications: readonly OriginalNotificationReference[]
}
export interface OriginalNpcPickupSavedTarget {
  readonly profile: typeof ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE
  readonly lineage: OriginalNpcPickupTargetLineage
  /** Saved40-byte fields only. No runtime currentHandle is serialized. */
  readonly slots: readonly OriginalNotificationReference['saved'][]
}
declare const pickupEffectBrand: unique symbol
export interface AuthorityOriginalNpcPickupEffect {
  readonly [pickupEffectBrand]: true
}
export interface AuthorityOriginalNpcPickupEffectOperand {
  readonly actor: AuthorityEntity
  readonly item: AuthorityEntity
  readonly actorId: string
  readonly itemId: string
  readonly registry: ReadonlyMap<string, Entity>
}
export interface AuthorityOriginalNpcPickupEffectFinalized extends AuthorityOriginalNpcPickupEffectOperand {
  readonly nativeReturn: 0 | 1
  readonly notified: boolean
  readonly location: number | null
}
interface PickupEffectRecord {
  readonly owner: WeakRef<AuthorityOriginalNpcEquipment>
  readonly item: WeakRef<AuthorityEntity>
  readonly itemId: string
  readonly actorId: string
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly beforeFlags: number
  nativeReturn: 0 | 1 | null
  notified: boolean
  location: number | null
}
interface PickupEffectBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>
  readonly equipment: WeakRef<AuthorityOriginalNpcEquipment>
  readonly work: object
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly context: OriginalRunContext
  readonly target: RetainedPickupTarget
  readonly record: PickupEffectRecord
  readonly raw: AuthorityRawPlanningData
  readonly permit: AuthorityOriginalNpcPickupEffect
  readonly engine: WeakRef<ScriptEngine>
  planning: ScriptNativePlanningState | null
  executing: boolean
}
const pickupEffects = new WeakMap<AuthorityOriginalNpcPickupEffect, PickupEffectBinding>()
declare const pickupRouteReadBrand: unique symbol
/** Private callback permit only; no handle/DTO can mint a Route read. */
export interface AuthorityOriginalNpcPickupRouteRead {
  readonly [pickupRouteReadBrand]: true
}
export interface AuthorityOriginalNpcPickupRouteOperand {
  readonly actor: OriginalObjectHandle
  readonly target: OriginalObjectHandle
  readonly from: OriginalRunNativePoint
  readonly location: OriginalRunNativePoint
  readonly range: 0
  readonly baseFlags: number
}
interface PickupRouteReadBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>
  readonly work: object
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly context: OriginalRunContext
  readonly purpose: 'near' | 'plan'
  readonly target: RetainedPickupTarget
  readonly raw: AuthorityRawPlanningData
  readonly baseFlags: number
  readonly permit: AuthorityOriginalNpcPickupRouteRead
  readonly engine: WeakRef<ScriptEngine>
  planning: ScriptNativePlanningState | null
  executing: boolean
}
const pickupRouteReads = new WeakMap<AuthorityOriginalNpcPickupRouteRead, PickupRouteReadBinding>(),
  pickupRouteFlags = Object.freeze(
    'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
      ' ',
    ),
  ),
  pickupRouteFreeze = Object.freeze,
  pickupRoutePlanningCapture = ScriptEngine.prototype.captureNativePlanningState,
  pickupRoutePlanningAssert = ScriptEngine.prototype.assertNativePlanningState,
  pickupRoutePlanningRelease = ScriptEngine.prototype.releaseNativePlanningState
interface PickupTargetPin {
  readonly work: object
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly actor: WeakRef<AuthorityEntity>
  readonly handle: OriginalObjectHandle
  readonly lineage: OriginalNpcPickupTargetLineage
  readonly registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities']
  readonly allocation: EntityPlanningAllocationStamp
  readonly raw: AuthorityRawPlanningData
  readonly referenceRevision: object
  capturing: boolean
  scratch?: { readonly profile: typeof ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE; slots: Uint8Array[] }
}
const pickupPinGet = WeakMap.prototype.get,
  pickupPinSet = WeakMap.prototype.set,
  pickupPinDelete = WeakMap.prototype.delete,
  pickupSetAdd = Set.prototype.add,
  pickupSetClear = Set.prototype.clear,
  pickupWeakDeref = WeakRef.prototype.deref,
  pickupSlotBytes = Uint8Array,
  pickupArrayMap = Array.prototype.map
function pickupLive<T extends object>(ref: WeakRef<T>): T | undefined {
  return sharedApply(pickupWeakDeref, ref, [])
}
const pickupErrorDefine = Object.defineProperty,
  pickupErrorIterator: typeof Symbol.iterator = Symbol.iterator,
  pickupErrorAggregate = AggregateError
function pickupErrorAppend(errors: unknown[], value: unknown): void {
  pickupErrorDefine(errors, errors.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function pickupErrors(errors: readonly unknown[], message: string): AggregateError {
  const iterable = {
    __proto__: null,
    [pickupErrorIterator]() {
      let index = 0
      return {
        __proto__: null,
        next() {
          return index < errors.length
            ? { __proto__: null, value: errors[index++], done: false as const }
            : { __proto__: null, value: undefined, done: true as const }
        },
      }
    },
  }
  return new pickupErrorAggregate(iterable, message)
}
declare const runStepBrand: unique symbol
/** Private runtime brand lives in steps, never in the apparent object shape. */
export interface AuthorityOriginalNpcRunStep {
  readonly [runStepBrand]: true
}
export interface AuthorityOriginalNpcRunStepView {
  readonly actorId: string
  readonly depth: number
  readonly slotFlags: number
  readonly spellFlags: number
  readonly path: Readonly<OriginalRunPath>
  readonly frame: Readonly<OriginalRunContext['frame']>
  readonly extraTarget: OriginalRunNativePoint | null
  readonly frameIntervalMs: number
  readonly process: NonNullable<OriginalQueuedRunState['process']>
  /** Minted by the SAME private Work; never accepted from a caller DTO. */
  readonly cleanupChain: object | null
}
declare const runMotionCapsuleBrand: unique symbol
/** Opaque per-Queue token. Runtime storage retains only a weak owner. Its
 * private Queue identity and the real World pairing, not this shape, authorize. */
export interface AuthorityOriginalNpcRunMotionCapsule {
  readonly [runMotionCapsuleBrand]: true
}
export interface AuthorityOriginalNpcRunMotionIntrinsics {
  readonly planningInstall: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ) => void
  readonly readStep: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
  ) => AuthorityOriginalNpcRunStepView
  readonly assertStep: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
    phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
  ) => void
  readonly adjacent: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
    direction: number,
  ) => OriginalRunNativePoint | null
  readonly effort: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    cost: number,
    kind: 'begin' | 'center' | 'crossing',
  ) => 1
  readonly center: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
  ) => Readonly<{ trapped: boolean; slipped: boolean }>
  readonly footstep: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ) => void
  readonly slip: (
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ) => void
}
export interface AuthorityOriginalNpcRunQueueStatus {
  readonly initialized: boolean
  readonly active: boolean
  readonly processing: boolean
  readonly pending: boolean
  readonly dueAnimationMs: number | null
  readonly goals: readonly number[]
}
export interface PreparedAuthorityOriginalNpcRunQueue extends PreparedScriptParticipant {
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
  /** Call only AFTER all outer Script/Resource/physical undo. */
  rollbackComplete(): void
}
export interface PreparedAuthorityOriginalNpcRunRegistration extends PreparedAuthorityOriginalSourceBinding {
  bindGeneration(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity): void
  finishPublication(): void
}
/** Finite genuine World adapter; only Queue's private World grant obtains it. */
export interface AuthorityOriginalNpcRunSchedulerWork {
  readonly clock: OriginalAnimationClock
  /** Actual World/Core proof for the recurring-HB boundary, not actor idleness. */
  assertAgendaInterruptBoundary(): void
  captureSearchBudget(): AuthorityNpcPlanningBudgetReading
  replaceSearchBudget(reading: AuthorityNpcPlanningBudgetReading, value: OriginalNpcPlanningBudgetState): void
  beginSearchBudget(): Readonly<{ admitted: boolean; finish?: () => void }>
  checkpointSearchBudget(): AuthorityNpcPlanningBudgetCheckpoint
  releaseSearchBudgetCheckpoint(checkpoint: AuthorityNpcPlanningBudgetCheckpoint): void
  rewindSearchBudget(checkpoint: AuthorityNpcPlanningBudgetCheckpoint): void
  assertInstalledSearchBudget(): void
  allocate(actorId: string): OriginalAnimationCellView | null
  cell(key: OriginalAnimationCellKey): OriginalAnimationCellView
  readScratch(key: OriginalAnimationCellKey): OriginalRunScratch
  stageScratch(key: OriginalAnimationCellKey, value: OriginalRunScratch): void
  schedule(key: OriginalAnimationCellKey, dueNative: number): number
  cancelEvents(key: OriginalAnimationCellKey): number
  release(key: OriginalAnimationCellKey): void
  selected(): OriginalAnimationDispatch | null
  finishEvent(key: OriginalAnimationCellKey): void
  reserveExternalCleanup(): void
  releaseExternalCleanup(): void
}
declare const runSchedulerRegistrationBrand: unique symbol
export interface AuthorityOriginalNpcRunSchedulerRegistration {
  readonly [runSchedulerRegistrationBrand]: true
}

/** JSON data only. Null preserves native frame scratch which is undefined in
 * the interpreter; opaque common keys, callbacks and owners are never saved. */
export interface OriginalNpcRunSavedFrame
  extends Omit<OriginalRunContext['frame'], 'rotation' | 'word' | 'originalWord'> {
  readonly rotation: number | null
  readonly word: number | null
  readonly originalWord: number | null
}
export interface OriginalNpcRunSavedState extends Omit<OriginalQueuedRunState, 'frames'> {
  readonly frames: OriginalNpcRunSavedFrame[]
}
export interface OriginalNpcRunSharedSnapshot {
  readonly version: 1 | 2
  readonly profile: 'source-npc-run-shared-checkpoint-v1' | 'source-npc-run-shared-pickup-checkpoint-v1'
  readonly actorId: string
  readonly pickupTarget?: OriginalNpcPickupSavedTarget
  readonly policy: AuthorityOriginalNpcRunQueuePolicy
  readonly state: OriginalNpcRunSavedState
  readonly localGeneration: number
  readonly pump: AuthorityOriginalNpcRunPumpCell
  /** Modern persistence: elapsed downtime is excluded from the search window. */
  readonly budget: Readonly<{ ageMs: number | null; count: number; elapsed: number }>
  readonly partial: number
  readonly cell: Readonly<{ slot: number; generation: number; allocationSerial: number }> | null
}
export interface AuthorityOriginalNpcRunSchedulerReading {
  readonly snapshot: OriginalAnimationSchedulerCheckpoint
  readonly cells: readonly OriginalAnimationCellView[]
  readonly policy: AuthorityOriginalNpcRunQueuePolicy
  readonly budget: OriginalNpcPlanningBudgetImage
}
export interface PreparedAuthorityOriginalNpcRunRestore extends PreparedAuthorityOriginalSourceBinding {
  finishPublication(): void
}
interface QueueCheckpointRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly before: OriginalQueuedRunState
  readonly beforeTarget: RetainedPickupTarget | null
  afterTarget: RetainedPickupTarget | null
  readonly beforePump: AuthorityOriginalNpcRunPumpCell
  readonly beforeGeneration: number
  readonly beforeBudget: SearchBudget
  readonly beforePartial: number
  readonly beforeCell: OriginalAnimationCellView | null
  after: OriginalQueuedRunState | null
  afterPump: AuthorityOriginalNpcRunPumpCell | null
  afterGeneration: number
  afterBudget: SearchBudget | null
  afterPartial: number
  afterCell: OriginalAnimationCellView | null
  image: OriginalNpcRunSharedSnapshot | null
  registries: PickupRestoreRegistries | null
  phase: 'preparing' | 'prepared' | 'applied' | 'undone' | 'published'
}

interface QueueRegistrationPrefix {
  readonly source: AuthorityOriginalSourceRegistrationPrefix
  readonly beforeTarget: RetainedPickupTarget | null
  afterTarget: RetainedPickupTarget | null
  readonly cell: OriginalAnimationCellView | null
  registries: PickupRestoreRegistries | null
  shared: AuthorityOriginalNpcRunSchedulerRegistration | null
  casting: AuthorityOriginalSpellCasting | null
  clock: AuthorityOriginalEmptyRegistrationClock | null
  complete: boolean
  completing: boolean
  binding: boolean
}
interface QueueRegistrationTerminal {
  readonly phase: 'published' | 'undone' | 'discarded'
  readonly source: WeakRef<AuthorityOriginalSourceRegistrationPrefix>
  readonly options: WeakRef<AuthorityOriginalNpcRunQueueOptions>
  readonly state: WeakRef<OriginalQueuedRunState>
  readonly pump: WeakRef<AuthorityOriginalNpcRunPumpCell>
  readonly budget: WeakRef<SearchBudget>
  readonly generation: number
  readonly partial: number
  readonly cell: WeakRef<OriginalAnimationCellView> | null
  readonly target: WeakRef<RetainedPickupTarget> | null
  readonly registry: WeakRef<PickupRegistry>
}
const RegistrationPrefixWeakRef = WeakRef,
  RegistrationPrefixWeakMap = WeakMap,
  RegistrationPrefixWeakSet = WeakSet,
  RegistrationPrefixError = Error,
  registrationPrefixHas = WeakSet.prototype.has,
  registrationPrefixAdd = WeakSet.prototype.add
const registrationPrefixReceipts = new RegistrationPrefixWeakMap<
  PreparedAuthorityOriginalNpcRunRegistration,
  { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
>()
interface QueueRegistration {
  readonly token: object
  readonly options: AuthorityOriginalNpcRunQueueOptions
  readonly state: OriginalQueuedRunState
  readonly pump: AuthorityOriginalNpcRunPumpCell
  readonly slotGeneration: number
  readonly budget: SearchBudget
  readonly partial: number
  readonly registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities']
  readonly casting: AuthorityOriginalSpellCasting | null
  readonly clock: AuthorityOriginalEmptyRegistrationClock | null
  readonly shared: AuthorityOriginalNpcRunSchedulerRegistration | null
  route: PreparedAuthorityOriginalNpcRouteRegistration | null
  generation: AuthorityOriginalSourceRestoreGeneration | null
  expected: AuthorityOriginalSourceRestoreOwners | null
  readonly prefix?: QueueRegistrationPrefix
  phase: 'prepared' | 'applied' | 'undone' | 'published'
}
interface AiShape {
  readonly fields: {
    readonly object: object
    readonly key: PropertyKey
    readonly descriptor: PropertyDescriptor | undefined
  }[]
  readonly nodes: readonly [object, object | null][]
}
interface SourceAi {
  readonly prototype: 17106 | 17262
  readonly body: 0 | 3
  readonly ordinaryProfile: 'source-human-lukan84-64' | 'source-halfogre-hench85-71'
  readonly id: number
  readonly packet: OriginalSocialCatalog['aiPackets']['rows'][number]
  readonly shape: AiShape
}
interface SearchBudget {
  window: number
  initialized: boolean
  count: number
  elapsed: number
}
/** Queue lane diagnostics; bound common Core alone owns physical allocation,
 * event selection and clock. These counters do not claim global ownership. */
export interface AuthorityOriginalNpcRunPumpCell {
  readonly generation: number
  readonly activeCount: 0 | 1
  readonly queuedType2: 0 | 1
  readonly scheduled: number
  readonly consumed: number
  readonly cancelled: number
  readonly cancelCalls: number
  readonly freed: number
  readonly budgetInterrupts: number
  readonly cancellationGeneration: number | null
}
const coldPumpCell = (): AuthorityOriginalNpcRunPumpCell =>
  Object.freeze({
    generation: 0,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 0,
    consumed: 0,
    cancelled: 0,
    cancelCalls: 0,
    freed: 0,
    budgetInterrupts: 0,
    cancellationGeneration: null,
  })
interface Work {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  readonly before: OriginalQueuedRunState
  after: OriginalQueuedRunState
  readonly beforeBudget: SearchBudget
  budget: SearchBudget
  readonly beforePartial: number
  partial: number
  readonly beforeGeneration: number
  generation: number
  readonly beforePump: AuthorityOriginalNpcRunPumpCell
  pump: AuthorityOriginalNpcRunPumpCell
  scheduler: AuthorityOriginalNpcRunSchedulerWork | null
  readonly beforeCell: OriginalAnimationCellView | null
  cell: OriginalAnimationCellView | null
  readonly pickupTargets: Set<AuthorityOriginalNpcPickupTarget>
  readonly beforeTarget: RetainedPickupTarget | null
  afterTarget: RetainedPickupTarget | null
  readonly steps: Set<AuthorityOriginalNpcRunStep>
  phase: 'preparing' | 'sealed' | 'applied' | 'undone'
  receiptApplied: boolean
  started: boolean
  operation: 'read' | 'equipment-flags' | 'inventory-flags' | 'request' | 'step' | 'interrupt' | 'priority-interrupt'
  pickupRequest: boolean
  result: unknown
  cleanup: Readonly<{ token: object; depth: number }> | null
  cleanupComplete: boolean
  equipment: Readonly<{
    owner: WeakRef<AuthorityOriginalNpcEquipment>
    expected: AuthorityOriginalNpcEquipmentExpected
    notified: OriginalQueuedRunState
  }> | null
  equipmentReceipt: PreparedAuthorityOriginalNpcRunQueue | null
  inventory: Readonly<{ grants: Set<AuthorityOriginalInventorySpeedGrant>; notified: OriginalQueuedRunState }> | null
  inventoryReceipt: PreparedAuthorityOriginalNpcRunQueue | null
  controlReceipt: PreparedAuthorityOriginalNpcRunQueue | null
  pickupEffect: PickupEffectRecord | null
  pickupEffectReceipt: PreparedAuthorityOriginalNpcRunQueue | null
}
interface StepBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>
  readonly work: object
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly step: AuthorityOriginalNpcRunStep
  readonly cleanupChain: object | null
  readonly context: OriginalRunContext
  readonly opcode: AuthorityOriginalNpcRunOpcode
  readonly spellFlags: number
  executing: boolean
}
const steps = new WeakMap<AuthorityOriginalNpcRunStep, StepBinding>(),
  retired = new WeakSet<object>(),
  owners = new WeakSet<object>(),
  planningWeakGet = WeakMap.prototype.get,
  planningMapGet = Map.prototype.get,
  planningOwnerHas = WeakSet.prototype.has,
  planningSetHas = Set.prototype.has,
  planningSetEach = Set.prototype.forEach,
  planningSetSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
  planningDeref = WeakRef.prototype.deref,
  componentStructureTarget = Prototype.componentStructureTarget,
  assertDraft = ScriptEngine.prototype.assertDraft,
  sharedApply = Reflect.apply,
  now = performance.now.bind(performance),
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  interlocutor = OriginalConversationState.prototype.currentInterlocutor
const equipmentFreeze = Object.freeze,
  EquipmentWeakRef = WeakRef
let equipmentPickupExecuteRead:
    | typeof import('./AuthorityOriginalNpcEquipment').executeAuthorityOriginalNpcEquipmentPickupEffect
    | undefined,
  equipmentPickupCompletionRead:
    | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentPickupCompletion
    | undefined
function equipmentPickupExecute(
  ...args: Parameters<typeof import('./AuthorityOriginalNpcEquipment').executeAuthorityOriginalNpcEquipmentPickupEffect>
) {
  const read = (equipmentPickupExecuteRead ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).executeAuthorityOriginalNpcEquipmentPickupEffect)
  return read(...args)
}
function equipmentPickupCompletion(
  ...args: Parameters<
    typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentPickupCompletion
  >
) {
  const read = (equipmentPickupCompletionRead ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentPickupCompletion)
  return read(...args)
}
const InventoryGrantSet = Set
let inventorySpeedGrantRead:
    | typeof import('./AuthorityOriginalInventorySpeed').assertAuthorityOriginalInventorySpeedGrant
    | undefined,
  inventorySpeedGrantRetain:
    | typeof import('./AuthorityOriginalInventorySpeed').retainAuthorityOriginalInventorySpeedGrant
    | undefined,
  inventorySpeedGrantRelease:
    | typeof import('./AuthorityOriginalInventorySpeed').releaseAuthorityOriginalInventorySpeedGrant
    | undefined
function inventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  staging = false,
): void {
  const read = (inventorySpeedGrantRead ??= (
    require('./AuthorityOriginalInventorySpeed') as typeof import('./AuthorityOriginalInventorySpeed')
  ).assertAuthorityOriginalInventorySpeedGrant)
  sharedApply(read, undefined, [grant, world, actor, draft, staging])
}
function retainInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  const retain = (inventorySpeedGrantRetain ??= (
    require('./AuthorityOriginalInventorySpeed') as typeof import('./AuthorityOriginalInventorySpeed')
  ).retainAuthorityOriginalInventorySpeedGrant)
  sharedApply(retain, undefined, [grant, world, actor, draft, work])
}
function releaseInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  const release = (inventorySpeedGrantRelease ??= (
    require('./AuthorityOriginalInventorySpeed') as typeof import('./AuthorityOriginalInventorySpeed')
  ).releaseAuthorityOriginalInventorySpeedGrant)
  sharedApply(release, undefined, [grant, world, actor, draft, work])
}
let equipmentEnrollmentRead:
  | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentRead ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
const optionKeys = [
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
  'route',
] as const
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC Run queue: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_RUN_QUEUE' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function missing(leaf: string): never {
  return fail('reached Source hook is not yet bound: ' + leaf)
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous native authority required')
  }
  return value
}
function integer(value: unknown, min = 0, max = 0xffffffff): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max,
    'bounded native scalar required',
  )
  return value
}
const signed = (n: unknown) => integer(n, -0x80000000, 0x7fffffff),
  clock = () => Math.floor(now()) >>> 0
function point(value: OriginalRunNativePoint): OriginalRunNativePoint {
  check(value && typeof value === 'object' && !types.isProxy(value), 'native LOCATION required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  check(
    low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value') && Reflect.ownKeys(value).length === 2,
    'LOCATION requires exact own DATA',
  )
  return Object.freeze({ low: integer(low.value), high: integer(high.value) })
}
const pair = (p: OriginalRunNativePoint) => [p.low, p.high] as const,
  fromPair = (p: readonly [number, number]) => point({ low: p[0], high: p[1] }),
  same = (a: OriginalRunNativePoint, b: OriginalRunNativePoint) => a.low === b.low && a.high === b.high
function frozen<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const row of Object.values(value)) frozen(row)
    Object.freeze(value)
  }
  return value
}
function proof(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
): { owner: AuthorityOriginalNpcRunQueue; binding: StepBinding } {
  const binding = steps.get(step),
    owner = binding?.owner.deref()
  check(
    binding && owner && binding.draft.deref() === draft && binding.opcode === opcode,
    'unreviewed/foreign/expired native physical step',
  )
  stepAssert.call(owner, binding, motion, draft, 'live')
  return { owner, binding }
}

const checkpointDescriptor = Object.getOwnPropertyDescriptor,
  checkpointKeys = Reflect.ownKeys,
  checkpointPrototype = Object.getPrototypeOf,
  checkpointDefine = Object.defineProperty,
  checkpointCreate = Object.create,
  checkpointArray = Array.isArray
function savedRecord(input: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(checkpointPrototype(input)) &&
      checkpointKeys(input).length === names.length,
    'exact saved Run DATA record required',
  )
  const out: Record<string, unknown> = checkpointCreate(null)
  for (let i = 0; i < names.length; i++) {
    const name = names[i]!,
      d = checkpointDescriptor(input, name)
    check(d && Object.hasOwn(d, 'value'), 'saved Run accessor or missing field')
    checkpointDefine(out, name, { value: d.value, enumerable: true })
  }
  return out
}
function savedList(input: unknown, maximum: number): unknown[] {
  check(
    checkpointArray(input) && !types.isProxy(input) && checkpointPrototype(input) === Array.prototype,
    'saved Run dense DATA array required',
  )
  const n = checkpointDescriptor(input, 'length')?.value
  integer(n, 0, maximum)
  check(checkpointKeys(input).length === n + 1, 'saved Run array extras or holes')
  const out: unknown[] = []
  for (let i = 0; i < n; i++) {
    const d = checkpointDescriptor(input, String(i))
    check(d && Object.hasOwn(d, 'value'), 'saved Run array accessor or hole')
    checkpointDefine(out, String(i), { value: d.value, enumerable: true, configurable: true, writable: true })
  }
  return out
}
function savedBoolean(input: unknown): boolean {
  check(typeof input === 'boolean', 'saved Run boolean required')
  return input
}
function savedText(input: unknown): string {
  check(
    typeof input === 'string' && input.length > 0 && input.length <= 2048 && !/[\x00-\x1f\x7f]/.test(input),
    'saved Run actor/reference identity required',
  )
  return input
}
function savedPolicy(input: unknown): AuthorityOriginalNpcRunQueuePolicy {
  const p = savedRecord(input, [
    'version',
    'profile',
    'mode',
    'executionFlags',
    'rawCleanupMode',
    'rawInterruptMode',
    'actionAccounting',
    'defaultDelayMs',
    'npcSearchCountLimit',
    'npcSearchElapsedLimit',
  ])
  check(
    p.version === 1 &&
      (p.profile === 'selected-source-lukan-native-run-mode0-v1' ||
        p.profile === 'source-critter-native-run-mode0-v1') &&
      p.mode === 0 &&
      p.executionFlags === 0 &&
      p.rawCleanupMode === 0 &&
      p.rawInterruptMode === 0 &&
      p.actionAccounting === 'source-npc-inactive-action-accounting-v1' &&
      p.defaultDelayMs === null &&
      p.npcSearchCountLimit === 10 &&
      p.npcSearchElapsedLimit === 250,
    'saved Run policy differs from supported Source action/global profile',
  )
  return frozen(p) as unknown as AuthorityOriginalNpcRunQueuePolicy
}

/** Pure numeric persistence helpers; these grant no Source operation or clock.
 * An initialized zero anchor is distinct from the old uninitialized sentinel. */
export function captureOriginalNpcRunSearchBudget(
  input: Readonly<{ window: number; initialized: boolean; count: number; elapsed: number }>,
  nowDword: number,
): OriginalNpcRunSharedSnapshot['budget'] {
  const b = savedRecord(input, ['window', 'initialized', 'count', 'elapsed']),
    initialized = savedBoolean(b.initialized),
    window = integer(b.window),
    at = integer(nowDword)
  const count = signed(b.count),
    elapsed = signed(b.elapsed)
  check(initialized || (count === 0 && elapsed === 0), 'uninitialized Run search history differs')
  return Object.freeze({ ageMs: initialized ? (at - window) | 0 : null, count, elapsed })
}
export function restoreOriginalNpcRunSearchBudget(
  input: OriginalNpcRunSharedSnapshot['budget'],
  nowDword: number,
): Readonly<{ window: number; initialized: boolean; count: number; elapsed: number }> {
  const b = savedRecord(input, ['ageMs', 'count', 'elapsed']),
    at = integer(nowDword),
    age = b.ageMs === null ? null : signed(b.ageMs),
    count = signed(b.count),
    elapsed = signed(b.elapsed)
  check(age !== null || (count === 0 && elapsed === 0), 'uninitialized saved Run search history differs')
  return Object.freeze({ window: age === null ? 0 : (at - age) >>> 0, initialized: age !== null, count, elapsed })
}

function savedState(input: unknown, pickup = false): OriginalNpcRunSavedState {
  const s = savedRecord(input, [
      'actorId',
      'active',
      'flags',
      'currentState',
      'frames',
      'path',
      'extraTarget',
      'frameIntervalMs',
      'dueAnimationMs',
      'process',
    ]),
    p = savedRecord(s.path, [
      'flags',
      'directions',
      'index',
      'count',
      'ownerDepth',
      'from',
      'target',
      'maximumSteps',
      'maximumLimit',
      'capacity',
    ]),
    directions = savedList(p.directions, 200).map(n => integer(n, -128, 255)),
    frames = savedList(s.frames, 8).map(value => {
      const f = savedRecord(value, [
        'goal',
        'target',
        'opaque7',
        'blocker',
        'rotation',
        'word',
        'originalWord',
        'runCounter',
      ])
      check(
        (pickup ? [5, 6, 7, 8, 15, 16, 53, 55, 61] : [5, 6, 7, 53, 55]).includes(f.goal as number),
        'saved Run native goal outside supported tables',
      )
      return {
        goal: f.goal,
        target: point(f.target as OriginalRunNativePoint),
        opaque7: signed(f.opaque7),
        blocker: f.blocker === null ? null : savedText(f.blocker),
        rotation: f.rotation === null ? null : integer(f.rotation, -1, 7),
        word: f.word === null ? null : integer(f.word),
        originalWord: f.originalWord === null ? null : integer(f.originalWord),
        runCounter: signed(f.runCounter),
      }
    })
  check(p.capacity === 200 && directions.length === 200, 'saved Run complete native path bank200 required')
  let process: OriginalQueuedRunState['process'] = null
  if (s.process !== null) {
    const q = savedRecord(s.process, [
      'origin',
      'phase',
      'callbacks',
      'animationMs',
      'eventMs',
      'scheduleBase',
      'control',
      'delay',
      'yielding',
      'cleanupIndex',
      'reverseChecked',
    ])
    check(
      ['event', 'budget', 'external'].includes(q.origin as string) &&
        [
          'callback',
          'control',
          'pop-cleanup',
          'pop',
          'forward-cleanup',
          'terminate',
          'cancel-events',
          'reverse-cleanup',
          'finish',
          'post-interrupt',
          'schedule',
        ].includes(q.phase as string) &&
        ['current', 'previous-event'].includes(q.scheduleBase as string),
      'saved Run process identity required',
    )
    process = {
      origin: q.origin,
      phase: q.phase,
      callbacks: integer(q.callbacks, 0, 101),
      animationMs: integer(q.animationMs, 0, Number.MAX_SAFE_INTEGER),
      eventMs: integer(q.eventMs, 0, Number.MAX_SAFE_INTEGER),
      scheduleBase: q.scheduleBase,
      control: integer(q.control),
      delay: integer(q.delay),
      yielding: savedBoolean(q.yielding),
      cleanupIndex: integer(q.cleanupIndex, -1, 7),
      reverseChecked: savedBoolean(q.reverseChecked),
    } as NonNullable<OriginalQueuedRunState['process']>
  }
  const image = {
    actorId: savedText(s.actorId),
    active: savedBoolean(s.active),
    flags: integer(s.flags),
    currentState: integer(s.currentState, 0, 11),
    frames,
    path: {
      flags: integer(p.flags),
      directions,
      index: integer(p.index, 0, 200),
      count: integer(p.count, 0, 200),
      ownerDepth: integer(p.ownerDepth, -1, 7),
      from: point(p.from as OriginalRunNativePoint),
      target: point(p.target as OriginalRunNativePoint),
      maximumSteps: integer(p.maximumSteps, 0, 200),
      maximumLimit: integer(p.maximumLimit, 0, 200),
      capacity: 200,
    },
    extraTarget: s.extraTarget === null ? null : point(s.extraTarget as OriginalRunNativePoint),
    frameIntervalMs: integer(s.frameIntervalMs),
    dueAnimationMs: integer(s.dueAnimationMs, 0, Number.MAX_SAFE_INTEGER),
    process,
  } as OriginalNpcRunSavedState
  // Exact ordinary structural validator, after all untrusted properties have
  // been decoded as own DATA. It creates no Source or scheduler capability.
  decodeSavedRunState(image)
  check(
    image.active ? Boolean(image.flags & 1) : image.flags === 0 && frames.length === 0,
    'saved Run active flag/stack lifetime differs',
  )
  if (frames.length)
    check(
      pickup ? frames[0]!.goal === 15 : frames[0]!.goal === 55 || frames[0]!.goal === 7,
      'saved Source root differs from its native target policy',
    )
  if (process) {
    if (process.phase === 'post-interrupt')
      check(!image.active && process.origin === 'event', 'saved post-free Run continuation must be inactive event work')
    if (
      ['callback', 'control', 'pop-cleanup', 'pop', 'forward-cleanup', 'terminate', 'schedule'].includes(process.phase)
    )
      check(frames.length > 0, 'saved Run live phase lost its current frame')
    if (process.phase === 'forward-cleanup')
      check(
        process.cleanupIndex >= 0 && process.cleanupIndex < frames.length,
        'saved Run forward cleanup cursor differs',
      )
    if (process.phase === 'reverse-cleanup')
      check(
        process.cleanupIndex >= -1 && process.cleanupIndex < frames.length,
        'saved Run reverse cleanup cursor differs',
      )
    if (process.origin === 'external' || process.origin === 'budget')
      check(
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(process.phase),
        'saved external/budget cleanup phase differs',
      )
    if (process.origin === 'external') check(process.callbacks === 0, 'saved external cleanup cannot invent callbacks')
    if (process.origin === 'budget')
      check(process.callbacks === 101, 'saved native budget interruption must retain callback101')
    if (process.origin === 'event') check(process.callbacks <= 100, 'saved event callback count differs')
  } else check(!image.active || frames.length > 0, 'saved scheduled Run lost its root frame')
  if (frames.length) {
    const top = frames[frames.length - 1]!,
      rows =
        top.goal === 5
          ? 12
          : top.goal === 6
            ? 3
            : top.goal === 7
              ? 7
              : top.goal === 53
                ? 1
                : top.goal === 8
                  ? 6
                  : top.goal === 15
                    ? 10
                    : top.goal === 16
                      ? 2
                      : top.goal === 61
                        ? 12
                        : 8
    check(image.currentState < rows, 'saved Run state index outside actual current goal table')
  }
  return frozen(image)
}
function decodeSavedRunState(
  s: OriginalNpcRunSavedState,
  target: OriginalObjectHandle | null = null,
): OriginalQueuedRunState {
  const pickup = s.frames[0]?.goal === 15
  return validateOriginalQueuedRunState({
    ...s,
    frames: s.frames.map(f => ({
      ...f,
      ...(pickup ? { objectTarget: target } : {}),
      rotation: f.rotation === null ? undefined : f.rotation,
      word: f.word === null ? undefined : f.word,
      originalWord: f.originalWord === null ? undefined : f.originalWord,
    })),
  } as OriginalQueuedRunState)
}
function encodeSavedRunState(s: OriginalQueuedRunState): OriginalNpcRunSavedState {
  return savedState(
    {
      ...s,
      frames: s.frames.map(f => {
        const { objectTarget: _runtimeHandle, ...saved } = f
        return {
          ...saved,
          rotation: f.rotation === undefined ? null : f.rotation,
          word: f.word === undefined ? null : f.word,
          originalWord: f.originalWord === undefined ? null : f.originalWord,
        }
      }),
    },
    s.frames[0]?.goal === 15,
  )
}
function savedPump(input: unknown, state: OriginalQueuedRunState, generation: number): AuthorityOriginalNpcRunPumpCell {
  const p = savedRecord(input, [
    'generation',
    'activeCount',
    'queuedType2',
    'scheduled',
    'consumed',
    'cancelled',
    'cancelCalls',
    'freed',
    'budgetInterrupts',
    'cancellationGeneration',
  ])
  const result = {
    generation: integer(p.generation, 0, Number.MAX_SAFE_INTEGER),
    activeCount: integer(p.activeCount, 0, 1),
    queuedType2: integer(p.queuedType2, 0, 1),
    scheduled: integer(p.scheduled, 0, Number.MAX_SAFE_INTEGER),
    consumed: integer(p.consumed, 0, Number.MAX_SAFE_INTEGER),
    cancelled: integer(p.cancelled, 0, Number.MAX_SAFE_INTEGER),
    cancelCalls: integer(p.cancelCalls, 0, Number.MAX_SAFE_INTEGER),
    freed: integer(p.freed, 0, Number.MAX_SAFE_INTEGER),
    budgetInterrupts: integer(p.budgetInterrupts, 0, Number.MAX_SAFE_INTEGER),
    cancellationGeneration: p.cancellationGeneration === null ? null : integer(p.cancellationGeneration, 1, generation),
  } as AuthorityOriginalNpcRunPumpCell
  check(
    result.generation === generation &&
      result.activeCount === Number(state.active) &&
      result.scheduled === result.consumed + result.cancelled + result.queuedType2 &&
      result.freed <= generation &&
      result.activeCount === generation - result.freed,
    'saved Run generation/lifetime/event conservation differs',
  )
  if (!state.process) check(result.queuedType2 === result.activeCount, 'saved quiescent Run event differs')
  else if (state.process.origin !== 'external' || state.process.phase !== 'cancel-events')
    check(result.queuedType2 === 0, 'saved running event remains locally queued')
  return frozen(result)
}
/** Strict data parser only. Actual restore additionally joins genuine Source
 * generation, retained Queue/Route/Motion and freshly minted common keys. */
export function readOriginalNpcRunSharedSnapshot(input: unknown): OriginalNpcRunSharedSnapshot {
  check(input && typeof input === 'object' && !types.isProxy(input), 'saved shared Run DATA required')
  const pickup = checkpointDescriptor(input, 'pickupTarget') !== undefined,
    x = savedRecord(input, [
      'version',
      'profile',
      'actorId',
      'policy',
      'state',
      'localGeneration',
      'pump',
      'budget',
      'partial',
      'cell',
      ...(pickup ? ['pickupTarget'] : []),
    ])
  check(
    pickup
      ? x.version === 2 && x.profile === 'source-npc-run-shared-pickup-checkpoint-v1'
      : x.version === 1 && x.profile === 'source-npc-run-shared-checkpoint-v1',
    'saved shared Run profile required',
  )
  const pickupTarget = pickup ? savedPickupTarget(x.pickupTarget) : undefined
  const actorId = savedText(x.actorId),
    state = savedState(x.state, pickup),
    localGeneration = integer(x.localGeneration, 0, Number.MAX_SAFE_INTEGER),
    pump = savedPump(x.pump, decodeSavedRunState(state), localGeneration),
    b = savedRecord(x.budget, ['ageMs', 'count', 'elapsed'])
  check(state.actorId === actorId, 'saved Run actor differs')
  restoreOriginalNpcRunSearchBudget(b as unknown as OriginalNpcRunSharedSnapshot['budget'], 0)
  let cell: OriginalNpcRunSharedSnapshot['cell'] = null
  if (x.cell !== null) {
    const c = savedRecord(x.cell, ['slot', 'generation', 'allocationSerial'])
    cell = frozen({
      slot: integer(c.slot, 0, 215),
      generation: integer(c.generation, 1, Number.MAX_SAFE_INTEGER),
      allocationSerial: integer(c.allocationSerial, 0, Number.MAX_SAFE_INTEGER),
    })
  }
  check((cell !== null) === (state.active || state.process !== null), 'saved Run common allocation lifetime differs')
  check(
    !pickupTarget || (state.active && state.frames[0]?.goal === 15),
    'saved pickup binding requires its active genuine root15',
  )
  return frozen({
    version: pickup ? 2 : 1,
    profile: pickup ? 'source-npc-run-shared-pickup-checkpoint-v1' : 'source-npc-run-shared-checkpoint-v1',
    ...(pickupTarget ? { pickupTarget } : {}),
    actorId,
    policy: savedPolicy(x.policy),
    state,
    localGeneration,
    pump,
    budget: { ageMs: b.ageMs === null ? null : signed(b.ageMs), count: signed(b.count), elapsed: signed(b.elapsed) },
    partial: integer(x.partial),
    cell,
  })
}

function savedPickupTarget(input: unknown): OriginalNpcPickupSavedTarget {
  const t = savedRecord(input, ['profile', 'lineage', 'slots']),
    l = savedRecord(t.lineage, [
      'sourcePath',
      'key',
      'sourceRowKey',
      'memberKey',
      'originKind',
      'originKey',
      'rawObjectId',
      'mapId',
      'typeId',
      'prototypeId',
      'incarnation',
    ])
  check(t.profile === ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE, 'saved pickup scratch policy differs')
  const lineage: OriginalNpcPickupTargetLineage = Object.freeze({
      sourcePath: savedText(l.sourcePath),
      key: savedText(l.key),
      sourceRowKey: savedText(l.sourceRowKey),
      memberKey: l.memberKey === null ? null : savedText(l.memberKey),
      originKind: savedText(l.originKind),
      originKey: savedText(l.originKey),
      rawObjectId: savedText(l.rawObjectId),
      mapId: savedText(l.mapId),
      typeId: integer(l.typeId, 5, 14),
      prototypeId: integer(l.prototypeId),
      incarnation: integer(l.incarnation, 1, Number.MAX_SAFE_INTEGER),
    }),
    slots = savedList(t.slots, 5).map(
      value => copyOriginalNotificationReference({ currentHandle: { low: 0, high: 0 }, saved: value }).saved,
    )
  check(
    /^[a-f0-9]{48}$/.test(lineage.rawObjectId) && slots.length === 5,
    'complete original pickup lineage and five saved slots required',
  )
  check(
    slots[0]!.rawObjectId.slice(0, 4) !== '0000' && slots[1]!.rawObjectId.slice(0, 4) !== '0000',
    'saved pickup actor and target ObjectIDs must be nonnull',
  )
  for (let index = 2; index < 5; index++) {
    const n = slots[index]!
    check(
      n.rawObjectId.slice(0, 4) === '0000' && n.location.low === 0 && n.location.high === 0 && n.mapId === 0,
      'saved pickup unused parameters must retain native null captures',
    )
  }
  return frozen({ profile: ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE, lineage, slots })
}

function sameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
function pinAi(shape: AiShape, object: object, key: PropertyKey): unknown {
  const walk = (node: object, key: PropertyKey, depth: number): void => {
    check(
      depth < 16 &&
        shape.fields.length < 128 &&
        shape.nodes.length < 64 &&
        (!types.isProxy(node) || componentStructureTarget.call(Prototype, node) !== null),
      'bounded genuine source NPC AI DATA chain required',
    )
    if (!shape.nodes.some(([row]) => row === node))
      (shape.nodes as [object, object | null][]).push([node, Object.getPrototypeOf(node)])
    if (shape.fields.some(row => row.object === node && row.key === key)) return
    const descriptor = Object.getOwnPropertyDescriptor(node, key)
    check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source NPC AI field must be DATA')
    shape.fields.push({ object: node, key, descriptor })
    const parent = Object.getPrototypeOf(node) as object | null
    if (parent) walk(parent, key, depth + 1)
    if (key !== '_prototype') walk(node, '_prototype', depth + 1)
    const source = Object.getOwnPropertyDescriptor(node, '_prototype')?.value
    if (source && typeof source === 'object') walk(source, key, depth + 1)
  }
  walk(object, key, 0)
  return Reflect.get(object, key)
}
function reviewAi(shape: AiShape): void {
  for (const row of shape.fields)
    check(
      sameDescriptor(row.descriptor, Object.getOwnPropertyDescriptor(row.object, row.key)),
      'captured source NPC AI DATA changed',
    )
  for (const [node, parent] of shape.nodes)
    check(Object.getPrototypeOf(node) === parent, 'captured source NPC AI prototype changed')
}

/** Queue/state owner only. The real World/Route/Motion finalizer and reached
 * Source ports are mandatory companions; construction grants no SCR RunTo. */
export default class AuthorityOriginalNpcRunQueue {
  get profile(): 'selected-source-lukan-native-run-queue-v1' | 'source-critter-native-run-queue-v1' {
    return this.#ai?.prototype === 17262
      ? 'source-critter-native-run-queue-v1'
      : 'selected-source-lukan-native-run-queue-v1'
  }
  #checkpointRestore: QueueCheckpointRestore | null = null
  #options: AuthorityOriginalNpcRunQueueOptions | null
  #state: OriginalQueuedRunState | null = null
  #slotGeneration = 0
  #motionCapsule: AuthorityOriginalNpcRunMotionCapsule | null = null
  #ai: SourceAi | null = null
  #pump: AuthorityOriginalNpcRunPumpCell = coldPumpCell()
  #sharedGrant: object | null = null
  #sharedCell: OriginalAnimationCellView | null = null
  #registration: QueueRegistration | null = null
  #registrationPrefixRetired = new RegistrationPrefixWeakMap<object, QueueRegistrationTerminal>()
  #registrationPrefixSources = new RegistrationPrefixWeakSet<AuthorityOriginalSourceRegistrationPrefix>()
  /** partial is a dispatcher diagnostic, NOT persisted native slot/path+24. */
  #budget: SearchBudget = { window: 0, initialized: false, count: 0, elapsed: 0 }
  #partial = 0
  #pending: Work | null = null
  #pickupTargetPins = new WeakMap<AuthorityOriginalNpcPickupTarget, PickupTargetPin>()
  #retainedTarget: RetainedPickupTarget | null = null
  #pickupRouteRead: PickupRouteReadBinding | null = null
  #pickupEffectRead: PickupEffectBinding | null = null
  #pickupEquipment: Readonly<{
    owner: WeakRef<AuthorityOriginalNpcEquipment>
    expected: AuthorityOriginalNpcEquipmentExpected
  }> | null = null
  #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #busy = false
  #callback: StepBinding | null = null
  constructor(input: AuthorityOriginalNpcRunQueueOptions) {
    check(
      input &&
        typeof input === 'object' &&
        !types.isProxy(input) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(input)) &&
        Reflect.ownKeys(input).length === optionKeys.length,
      'exact actual Source supplier tuple required',
    )
    const copy: Record<string, unknown> = {}
    for (const key of optionKeys) {
      const d = Object.getOwnPropertyDescriptor(input, key)
      check(d && Object.hasOwn(d, 'value'), 'queue supplier tuple must be own DATA')
      copy[key] = d.value
    }
    this.#options = Object.freeze(copy) as unknown as AuthorityOriginalNpcRunQueueOptions
    owners.add(this)
  }
  bindAnimationScheduler(world: AuthorityOriginalNpcRunQueueOptions['world'], grant: object): void {
    const o = this.#scope()
    check(
      o.world === world &&
        grant &&
        typeof grant === 'object' &&
        !this.#sharedGrant &&
        !this.#state &&
        !this.#pending &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        this.#slotGeneration === 0,
      'fresh actual Queue scheduler binding required',
    )
    assertAuthorityOriginalNpcRunSchedulerBinding(world, this, o, grant)
    this.#sharedGrant = grant
  }
  usesSharedScheduler(world: AuthorityOriginalNpcRunQueueOptions['world']): boolean {
    check(this.#scope().world === world, 'foreign Queue scheduler owner')
    return this.#sharedGrant !== null
  }
  readSharedClock(world: AuthorityOriginalNpcRunQueueOptions['world']): OriginalAnimationClock | null {
    const o = this.#scope()
    check(o.world === world, 'foreign Queue clock owner')
    if (!this.#sharedGrant) return null
    const value = worldSchedulerClock(world, this, o, this.#sharedGrant)
    check(value, 'actual bound Core clock required')
    return value
  }
  /** Finite committed-state route observation. No process/cell/grant escapes;
   * the actual World clock proof authenticates the retained bound owner pair. */
  readSharedExternal(world: AuthorityOriginalNpcRunQueueOptions['world']): boolean {
    const o = this.#scope(),
      grant = this.#sharedGrant,
      state = this.#state
    check(
      o.world === world &&
        grant &&
        state &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending,
      'quiescent actual shared Run owner required',
    )
    worldSchedulerClock(world, this, o, grant)
    check(
      this.#scope() === o &&
        this.#sharedGrant === grant &&
        this.#state === state &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending,
      'shared Run observation prefix changed',
    )
    this.#reviewPump(state, this.#pump, this.#slotGeneration)
    const external = state.process?.origin === 'external'
    check(!external || (state.active && this.#sharedCell !== null), 'external Run cleanup lost its active allocation')
    return external
  }
  #scope(): AuthorityOriginalNpcRunQueueOptions {
    check(this.#options && planningOwnerHas.call(owners, this), 'queue owner expired')
    return this.#options
  }
  #world(draft: ScriptTransactionDraft | null, phase: AuthorityOriginalNpcRunQueuePhase): void {
    const o = this.#scope()
    if (this.#ai) this.#reviewAi()
    sync(assertAuthorityOriginalNpcRunQueueWorld(o.world, this, o, draft, phase))
    check(this.#options === o, 'Source World changed during queue proof')
    if (this.#ai) this.#reviewAi()
  }
  /** Private-World setup plumbing. This token alone grants no Source operation;
   * genuine World must retain the same Queue/Motion/provider/capsule tuple. */
  captureMotionCapsule(
    motion: AuthorityOriginalNpcMotion,
    world: AuthorityOriginalNpcRunQueueOptions['world'],
  ): AuthorityOriginalNpcRunMotionCapsule {
    const o = this.#scope()
    check(
      !this.#checkpointRestore &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        o.motion === motion &&
        o.world === world,
      'Motion capsule belongs to another private owner or active transaction',
    )
    if (this.#motionCapsule) return this.#motionCapsule
    return (this.#motionCapsule = Object.freeze({
      owner: new WeakRef(this),
    }) as unknown as AuthorityOriginalNpcRunMotionCapsule)
  }
  #checkMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    const o = this.#scope()
    check(
      this.#motionCapsule === capsule && o.motion === motion && provider === capturedRunMotionIntrinsics,
      'foreign/copied/expired native Motion capsule or provider',
    )
  }
  reviewMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this.#checkMotionCapsule(capsule, motion, provider)
  }
  /** Called only by Motion's genuine installation fence after its last
   * callback. Deliberately performs no callbackful World/Source review. */
  planningInstall(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    step: AuthorityOriginalNpcRunStep,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ): void {
    this.#checkMotionCapsule(capsule, motion, capturedRunMotionIntrinsics)
    const o = this.#scope(),
      w = this.#pending,
      b = planningWeakGet.call(steps, step) as StepBinding | undefined
    check(
      !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        w &&
        w.phase === 'applied' &&
        w.receiptApplied &&
        w.started &&
        w.draft === draft &&
        planningWeakGet.call(this.#drafts, draft) === w &&
        this.#state === w.after &&
        this.#slotGeneration === w.generation &&
        this.#pump === w.pump &&
        this.#budget === (w.scheduler ? w.beforeBudget : w.budget) &&
        this.#partial === w.partial &&
        (w.cleanup
          ? w.cleanupComplete && planningSetSize.call(w.steps) >= 1 && planningSetSize.call(w.steps) <= w.cleanup.depth
          : planningSetSize.call(w.steps) === 1) &&
        planningSetHas.call(w.steps, step) &&
        b &&
        planningDeref.call(b.owner) === this &&
        b.work === w.token &&
        planningDeref.call(b.draft) === draft &&
        !b.executing &&
        b.step === step &&
        b.cleanupChain === (w.cleanup?.token ?? null),
      'planning install requires the actual applied Queue step',
    )
    if (w.cleanup) {
      // Accepted native install path: only captured platform calls and private
      // DATA. Do not invoke Source/World/provider callbacks in this fence.
      let last: AuthorityOriginalNpcRunStep | undefined
      sharedApply(planningSetEach, w.steps, [
        (token: AuthorityOriginalNpcRunStep) => {
          const prior = sharedApply(planningWeakGet, steps, [token]) as StepBinding | undefined
          check(
            prior &&
              prior.step === token &&
              sharedApply(planningDeref, prior.owner, []) === this &&
              prior.work === w.token &&
              sharedApply(planningDeref, prior.draft, []) === draft &&
              !prior.executing &&
              prior.cleanupChain === w.cleanup!.token,
            'native install lost an earlier authenticated cleanup step',
          )
          last = token
        },
      ])
      check(last === step, 'native install must use the last actual cleanup leaf')
    }
    w.scheduler?.assertInstalledSearchBudget()
    routePlanningInstall(o.route, draft)
  }
  /** Identity-only to avoid recursion through World's actual policy checker. */
  assertMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this.#checkMotionCapsule(capsule, motion, provider)
    check(this.#scope().world === world, 'native Motion capsule belongs to another World')
  }
  initialize(): void {
    check(
      !this.#checkpointRestore && !this.#state && !this.#pending && !this.#busy && this.#motionCapsule,
      'queue cold binding requires the one-use private Motion capsule',
    )
    this.#busy = true
    try {
      this.#world(null, 'initialize')
      const o = this.#scope(),
        initial = sync(readAuthorityOriginalNpcRunQueueInitialState(o.world, this, o))
      check(
        initial.profile ===
          (this.#sharedGrant ? 'fresh-source-npc-cold-run-buffer-v3' : 'fresh-source-npc-cold-run-slot-zero-buffer-v2'),
        'genuine cold-buffer proof required',
      )
      const p = initial.path
      check(
        p.flags === 1 &&
          p.capacity === 200 &&
          p.index === 0 &&
          p.count === 0 &&
          p.maximumSteps === 0 &&
          p.maximumLimit === 0 &&
          p.ownerDepth === 0 &&
          p.directions.length === 200 &&
          p.directions.every(value => value === 0) &&
          p.from.low === 0 &&
          p.from.high === 0 &&
          p.target.low === 0 &&
          p.target.high === 0 &&
          initial.extraTarget === null,
        'Source cold-slot initialization differs',
      )
      const state = createOriginalQueuedRunState(
        o.actor.sourcePath,
        p,
        integer(initial.frameIntervalMs),
        initial.extraTarget,
      )
      this.#captureAi()
      this.#world(null, 'initialize')
      this.#state = state
    } finally {
      this.#busy = false
    }
  }
  assertBindings(expected: AuthorityOriginalNpcRunQueueOptions): void {
    const o = this.#scope()
    for (const key of optionKeys) check(o[key] === expected[key], 'queue supplier belongs to another world')
  }
  /** Numeric observation only. It is never a serialized/restore capability. */
  inspect(): Readonly<{ state: OriginalQueuedRunState; partialCount: number; pending: boolean }> {
    check(
      !this.#checkpointRestore && !this.#registration && !this.#busy && !this.#pending,
      'queue ordinary observation while a transaction is outstanding',
    )
    this.#world(null, 'live')
    check(this.#state, 'queue was not initialized')
    return frozen({ state: structuredClone(this.#state), partialCount: this.#partial, pending: this.#pending !== null })
  }
  /** Numeric diagnostics only; no serialized Source or restore capability. */
  /** Native dispatch metadata only. This never validates Source services or
   * lends a retained target; held16 is intentionally included by pointer. */
  hasRetainedPickupTarget(): boolean {
    check(this.#options && this.#state, 'native retained-target dispatch requires a live initialized Queue')
    return this.#retainedTarget !== null
  }
  readPumpCell(): AuthorityOriginalNpcRunPumpCell {
    check(
      !this.#checkpointRestore && !this.#registration && !this.#busy && !this.#pending,
      'Queue pump observation while a transaction is outstanding',
    )
    this.#world(null, 'live')
    check(this.#state, 'Queue was not initialized')
    this.#reviewPump(this.#state, this.#pump, this.#slotGeneration)
    return this.#pump
  }
  /** Pure identity/numeric observation for World's PRIVATE pairing/barrier.
   * It must not call back into World and cannot approve a Source operation. */
  readWorldStatus(world: AuthorityOriginalNpcRunQueueOptions['world']): AuthorityOriginalNpcRunQueueStatus {
    check(this.#scope().world === world, 'queue status belongs to another World')
    const s = this.#state
    return Object.freeze({
      initialized: s !== null,
      active: s?.active ?? false,
      processing: s?.process !== null && s?.process !== undefined,
      pending: this.#pending !== null || this.#registration !== null || this.#checkpointRestore !== null,
      dueAnimationMs: s?.dueAnimationMs ?? null,
      goals: Object.freeze(s?.frames.map(row => row.goal) ?? []),
    })
  }
  /** Identity-only finite writer proof. No World or draft callback. */
  assertGoalPolicy(world: AuthorityOriginalNpcRunQueueOptions['world'], actor: AuthorityEntity): void {
    const o = this.#scope()
    check(o.world === world && o.actor === actor, 'goal policy belongs to another Queue/actor')
    const rows = [
      [this.#state, this.#retainedTarget],
      [this.#pending?.before, this.#pending?.beforeTarget],
      [this.#pending?.after, this.#pending?.afterTarget],
      [this.#checkpointRestore?.before, this.#checkpointRestore?.beforeTarget],
      [this.#checkpointRestore?.after, this.#checkpointRestore?.afterTarget],
    ] as const
    for (let index = 0; index < rows.length; index++) {
      const state = rows[index]![0],
        target = rows[index]![1]
      if (state) {
        check(state.actorId === actor.sourcePath, 'Queue actor writer changed')
        this.#ownedFrames(state, target ?? null)
      }
    }
  }
  /** Actual committed and same-draft candidate slot identity. */
  readGoalSlot(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    draft: ScriptTransactionDraft | null,
  ): Readonly<{
    slot: number | null
    commonCell?: OriginalAnimationCellView | null
    generation: number
    candidateGeneration: number
    active: boolean
    processing: boolean
    requesting: boolean
  }> {
    const o = this.#scope()
    check(o.world === world, 'slot identity belongs to another World')
    const work = this.#pending
    check(!work || work.draft === draft, 'slot identity belongs to another pending draft')
    const state = work?.after ?? this.#state
    check(state, 'slot identity requires cold initialization')
    if (!this.#sharedGrant)
      return Object.freeze({
        slot: 0,
        generation: this.#slotGeneration,
        candidateGeneration: work?.generation ?? this.#slotGeneration,
        active: state.active,
        processing: state.process !== null,
        requesting: !!work && this.#busy && work.phase === 'preparing' && work.operation === 'request',
      })
    const cell = work ? work.cell : this.#sharedCell
    return Object.freeze({
      slot: cell?.slot ?? null,
      commonCell: cell,
      generation: this.#slotGeneration,
      candidateGeneration: work?.generation ?? this.#slotGeneration,
      active: state.active,
      processing: state.process !== null,
      requesting: !!work && this.#busy && work.phase === 'preparing' && work.operation === 'request',
    })
  }
  /** Defining-owner numeric metadata only. World joins this exact private
   * payload to the actual common allocation before deriving native idSlot. */
  readPrioritySlot(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    draft: ScriptTransactionDraft,
    phase: AuthorityOriginalNpcRunQueuePhase,
  ): Readonly<{
    actor: AuthorityEntity
    cell: OriginalAnimationCellView | null
    active: boolean
    flags: number
    depth: number
    rootGoal: number
    currentGoal: number
  }> {
    const o = this.#scope(),
      work = this.#pending
    check(
      o.world === world && this.#sharedGrant && work && work.draft === draft,
      'priority requires the actual bound Queue/draft',
    )
    check(work.phase === (phase === 'live' ? 'preparing' : phase), 'priority requires its actual Queue receipt phase')
    check(!this.#checkpointRestore && !this.#registration, 'Queue registration is outstanding')
    const undone = work.phase === 'undone',
      state = undone ? work.before : work.after
    check(state.actorId === o.actor.sourcePath, 'priority lost its actual Queue subject')
    this.#reviewPump(state, undone ? work.beforePump : work.pump, undone ? work.beforeGeneration : work.generation)
    check(
      state.active
        ? (state.flags & 1) !== 0 && state.frames.length > 0
        : state.flags === 0 && state.frames.length === 0,
      'priority payload lifetime differs',
    )
    this.#ownedFrames(state, undone ? work.beforeTarget : work.afterTarget)
    const cell = undone ? work.beforeCell : work.cell
    check(!state.active || cell, 'active priority payload lost its common allocation')
    return Object.freeze({
      actor: o.actor,
      cell,
      active: state.active,
      flags: state.flags,
      depth: state.frames.length - 1,
      rootGoal: state.frames[0]?.goal ?? -1,
      currentGoal: state.frames[state.frames.length - 1]?.goal ?? -1,
    })
  }
  /** A read reserves this Queue's ordinary prefix, but does not begin Core or
   * budget work. The first real operation promotes the same enlisted guard. */
  readActorPriority(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): number {
    check(!this.#busy, 'native Queue operation is nonreentrant')
    const o = this.#live(draft)
    check(
      o.world === world && o.actor === actor && this.#sharedGrant,
      'priority requires the actual bound Source actor',
    )
    check(
      readAuthorityOriginalNpcRunQueuePolicy(world, this, o, draft).profile === 'source-critter-native-run-mode0-v1',
      'priority requires the actual generic Source policy',
    )
    this.#busy = true
    try {
      return draft.guard(() => {
        const work = this.#work(draft, 'read'),
          result = readAuthorityOriginalNpcRunActorPriority(world, this, o, draft, 'live')
        this.#world(draft, 'live')
        check(this.#pending === work && work.phase === 'preparing', 'priority candidate changed during review')
        return result
      })
    } finally {
      this.#busy = false
    }
  }
  #equipmentOwner(
    owner: AuthorityOriginalNpcEquipment,
    expected: AuthorityOriginalNpcEquipmentExpected,
  ): AuthorityOriginalNpcEquipmentExpected {
    const o = this.#scope(),
      view = equipmentEnrollment(owner, expected)
    check(
      view.root.world === o.world && view.owners.queue === this && view.owners.options.actor === o.actor,
      'equipment notification requires its actual Source Queue/owner',
    )
    for (const key of optionKeys)
      check(view.owners.options[key] === o[key], 'equipment notification Source supplier changed: ' + key)
    return equipmentFreeze({ root: view.root, actor: view.owners.options.actor, metadata: view.metadata })
  }
  /** Native436FA0 -> 436F30: only the actual allocated actor slot receives
   * bit80. No scheduler, search budget, scratch, event or Motion operation. */
  notifyEquipmentChanged(
    owner: AuthorityOriginalNpcEquipment,
    expected: AuthorityOriginalNpcEquipmentExpected,
    draft: ScriptTransactionDraft,
  ): void {
    check(!this.#busy, 'native Queue operation is nonreentrant')
    const o = this.#live(draft)
    this.#busy = true
    try {
      const supplied = this.#equipmentOwner(owner, expected)
      check(
        this.#sharedGrant &&
          readAuthorityOriginalNpcRunQueuePolicy(o.world, this, o, draft).profile ===
            'source-critter-native-run-mode0-v1',
        'equipment notification requires the genuine generic common Queue',
      )
      draft.guard(() => {
        const old = this.#drafts.get(draft)
        check(
          !old || old.operation === 'read' || old.operation === 'equipment-flags',
          'equipment notification cannot mix with a native boundary',
        )
        let work = this.#work(draft, 'read')
        // This joins the exact common key/generation/serial and Reference actor,
        // including retained post-free cells and unknown same-subject owners.
        readAuthorityOriginalNpcRunActorPriority(o.world, this, o, draft, 'live')
        const actualExpected = this.#equipmentOwner(owner, supplied)
        // Actual423300/44D2F0/340 excludes marked allocated tails (flags2).
        // Do not substitute a positive priority: a priority0 header is eligible.
        if (!work.after.active || (work.after.flags & 2) !== 0) {
          this.#world(draft, 'live')
          return
        }
        check(
          work.cell && (work.after.frames[0]?.goal === 7 || work.after.frames[0]?.goal === 0x37),
          'equipment notification reached an unowned allocated root',
        )
        if (work.operation === 'equipment-flags') {
          const saved = work.equipment,
            actual = saved && sharedApply(planningDeref, saved.owner, [])
          check(
            actual === owner &&
              saved?.expected.root === actualExpected.root &&
              saved.expected.actor === actualExpected.actor &&
              saved.expected.metadata === actualExpected.metadata,
            'equipment notification owner changed within its draft',
          )
        } else {
          const after = equipmentFreeze({ ...work.before, flags: (work.before.flags | 0x80) >>> 0 }),
            equipment = equipmentFreeze({
              owner: new EquipmentWeakRef(owner),
              expected: actualExpected,
              notified: after,
            })
          work = this.#work(draft, 'equipment-flags')
          work.equipment = equipment
          work.after = after
        }
        this.#world(draft, 'live')
        check(
          this.#pending === work && work.phase === 'preparing',
          'equipment Queue candidate changed during Source review',
        )
        this.#reviewPump(work.after, work.pump, work.generation)
        readAuthorityOriginalNpcRunActorPriority(o.world, this, o, draft, 'live')
      })
    } finally {
      this.#busy = false
    }
  }
  /**436FA0/436F30 with a distinct defining Effects grant. Only the real
   * selected common Run slot changes; timing is consumed later by4305D0. */
  notifyInventoryChanged(grant: AuthorityOriginalInventorySpeedGrant, draft: ScriptTransactionDraft): boolean {
    check(!this.#busy, 'native Queue operation is nonreentrant')
    const selected = this.#options
    check(selected, 'inventory notification Queue disposed')
    inventorySpeedGrant(grant, selected.world, selected.actor, draft, true)
    const o = this.#live(draft)
    this.#busy = true
    try {
      return draft.guard(() => {
        check(
          this.#sharedGrant &&
            readAuthorityOriginalNpcRunQueuePolicy(o.world, this, o, draft).profile ===
              'source-critter-native-run-mode0-v1',
          'inventory notification requires the genuine generic common Queue',
        )
        const old = this.#drafts.get(draft)
        check(
          !old || old.operation === 'read' || old.operation === 'inventory-flags',
          'inventory notification cannot mix with another native boundary',
        )
        let work = this.#work(draft, 'read')
        readAuthorityOriginalNpcRunActorPriority(o.world, this, o, draft, 'live')
        inventorySpeedGrant(grant, o.world, o.actor, draft, true)
        if (!work.after.active || (work.after.flags & 2) !== 0) {
          this.#world(draft, 'live')
          return false
        }
        check(
          work.cell && (work.after.frames[0]?.goal === 7 || work.after.frames[0]?.goal === 0x37),
          'inventory notification reached an unowned allocated root',
        )
        if (work.operation === 'inventory-flags') {
          const saved = work.inventory
          check(saved, 'inventory notification prefix missing')
          // Native duplicate calls remain distinct Effects calls. Both genuine
          // invocation grants must still belong to this exact actor/draft.
          sharedApply(planningSetEach, saved.grants, [
            (selected: AuthorityOriginalInventorySpeedGrant) => inventorySpeedGrant(selected, o.world, o.actor, draft),
          ])
          retainInventorySpeedGrant(grant, o.world, o.actor, draft, work.token)
          sharedApply(pickupSetAdd, saved.grants, [grant])
        } else {
          const after = equipmentFreeze({ ...work.before, flags: (work.before.flags | 0x80) >>> 0 }),
            grants = new InventoryGrantSet<AuthorityOriginalInventorySpeedGrant>()
          // Attach the hold to the existing enlisted read guard BEFORE a
          // callback-bearing promotion. Failed promotion still releases it.
          retainInventorySpeedGrant(grant, o.world, o.actor, draft, work.token)
          sharedApply(pickupSetAdd, grants, [grant])
          work.inventory = equipmentFreeze({ grants, notified: after })
          work = this.#work(draft, 'inventory-flags')
          work.after = after
        }
        this.#world(draft, 'live')
        check(
          this.#pending === work && work.phase === 'preparing',
          'inventory Queue candidate changed during Source review',
        )
        this.#reviewPump(work.after, work.pump, work.generation)
        readAuthorityOriginalNpcRunActorPriority(o.world, this, o, draft, 'live')
        inventorySpeedGrant(grant, o.world, o.actor, draft, true)
        return true
      })
    } finally {
      this.#busy = false
    }
  }
  isInventoryFlags(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    const work = this.#pending
    return (
      !!work &&
      work.draft === draft &&
      this.#drafts.get(draft) === work &&
      work.phase === 'sealed' &&
      work.operation === 'inventory-flags' &&
      work.inventoryReceipt === prepared
    )
  }
  /** Metadata-only exact receipt identity; no caller tags or DTO capability. */
  isEquipmentFlags(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    const work = this.#pending
    return (
      !!work &&
      work.draft === draft &&
      this.#drafts.get(draft) === work &&
      work.phase === 'sealed' &&
      work.operation === 'equipment-flags' &&
      work.equipmentReceipt === prepared
    )
  }
  /** Exact sealed request receipt. World independently proves no Route/Motion row. */
  isControlRequest(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    const work = this.#pending
    return (
      !!work &&
      work.draft === draft &&
      this.#drafts.get(draft) === work &&
      work.phase === 'sealed' &&
      (work.operation === 'request' || (work.operation === 'priority-interrupt' && work.pickupRequest)) &&
      work.controlReceipt === prepared
    )
  }
  /** Exact native4356C0 entry, including ordinary refusal. This classifier
   * retains its genuine cleanup Motion; it grants no plain control-only or
   * mixed ItemCandidate admission. World/Server must compose those owners. */
  isPickupRequest(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    const work = this.#pending
    return (
      !!work &&
      work.draft === draft &&
      this.#drafts.get(draft) === work &&
      work.phase === 'sealed' &&
      work.pickupRequest &&
      (work.operation === 'request' || work.operation === 'priority-interrupt') &&
      work.controlReceipt === prepared
    )
  }
  #live(draft: ScriptTransactionDraft): AuthorityOriginalNpcRunQueueOptions {
    check(!this.#checkpointRestore && !this.#registration, 'Queue registration is outstanding')
    const o = this.#scope()
    assertDraft.call(o.scripts.engine, draft)
    this.#world(draft, 'live')
    check(this.#state, 'queue was not initialized')
    return o
  }
  /** Reserve before World creates the actual generation. No source state is
   * copied or adopted; retained Queue/event pointers must stay identical. */
  reserveRegistration(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    draft?: ScriptTransactionDraft,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    const o = this.#scope()
    check(
      o.world === world &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        this.#state &&
        this.#state.process === null,
      'finish actual native process and Work before registration',
    )
    check(!this.#retainedTarget, 'retained pickup target requires explicit registration rebind owner')
    this.#world(null, 'live')
    this.#reviewPump(this.#state, this.#pump, this.#slotGeneration)
    const shared = this.#sharedGrant
      ? captureAuthorityOriginalNpcRunSchedulerRegistration(world, this, o, this.#sharedGrant, draft)
      : null
    check(!this.#sharedGrant || shared, 'bound Queue requires actual common registration proof')
    const casting = shared ? null : readAuthorityOriginalNpcRunCasting(world, this, o),
      clock = casting ? captureAuthorityOriginalEmptyRegistrationClock(casting) : null,
      token = Object.freeze({}),
      w: QueueRegistration = {
        token,
        options: o,
        state: this.#state,
        pump: this.#pump,
        slotGeneration: this.#slotGeneration,
        budget: this.#budget,
        partial: this.#partial,
        registry: o.manager.entities,
        casting,
        clock,
        shared,
        route: null,
        generation: null,
        expected: null,
        phase: 'prepared',
      }
    this.#registration = w
    try {
      const { route: _route, ...expected } = o
      w.route = reserveAuthorityOriginalNpcRouteRegistration(o.route, expected)
      return AuthorityOriginalNpcRunQueue.#registrationReceipt(new WeakRef(this), token)
    } catch (error) {
      w.route?.discard()
      this.#registration = null
      throw error
    }
  }
  static #registrationReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    let terminal = false
    const call = (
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
        check(operation === 'discard', 'Queue registration receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'Queue registration owner expired')
      value.#registrationStep(token, operation)
      if (
        operation === 'rollbackComplete' ||
        operation === 'finishPublication' ||
        (operation === 'discard' && !value.#registration)
      )
        terminal = true
    }
    return Object.freeze({
      bindGeneration: (g: AuthorityOriginalSourceRestoreGeneration, t: AuthorityEntity) => {
        const value = owner.deref()
        check(value && !terminal, 'Queue registration expired')
        value.#bindRegistration(token, g, t)
      },
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      rollbackComplete: () => call('rollbackComplete'),
      publish: () => call('publish'),
      discard: () => call('discard'),
      finishPublication: () => call('finishPublication'),
    })
  }
  /** Native bootstrap only. The genuine World prefix owns the registration;
   * semantic World/scheduler/Route suppliers are deferred to its fresh scope. */
  reserveRegistrationPrefix(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    source: AuthorityOriginalSourceRegistrationPrefix,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    const o = this.#options
    check(o && o.world === world, 'foreign native Queue registration prefix')
    assertAuthorityOriginalSourceRegistrationQueuePrefix(world, source, this, o)
    check(
      !sharedApply(registrationPrefixHas, this.#registrationPrefixSources, [source]),
      'Queue prefix source is one-use',
    )
    check(
      !this.#checkpointRestore &&
        !this.#registration &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        this.#state &&
        this.#state.process === null,
      'finish actual native process and Work before registration',
    )
    const actual = pickupManagerRegistry(o.manager)
    check(pickupActualRegistry(actual), 'native committed Manager registry required')
    const token = pickupRegistryFreeze({}),
      prefix: QueueRegistrationPrefix = {
        source,
        beforeTarget: this.#retainedTarget,
        afterTarget: null,
        cell: this.#sharedCell,
        registries: null,
        shared: null,
        casting: null,
        clock: null,
        complete: false,
        completing: false,
        binding: false,
      },
      w: QueueRegistration = {
        token,
        options: o,
        state: this.#state,
        pump: this.#pump,
        slotGeneration: this.#slotGeneration,
        budget: this.#budget,
        partial: this.#partial,
        registry: actual as AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
        casting: null,
        clock: null,
        shared: null,
        route: null,
        generation: null,
        expected: null,
        prefix,
        phase: 'prepared',
      }
    this.#registration = w
    sharedApply(registrationPrefixAdd, this.#registrationPrefixSources, [source])
    try {
      this.#nativeRegistrationPrefix(w)
      const receipt = AuthorityOriginalNpcRunQueue.#prefixRegistrationReceipt(
        new RegistrationPrefixWeakRef(this),
        token,
      )
      sharedApply(pickupPinSet, registrationPrefixReceipts, [
        receipt,
        { owner: new RegistrationPrefixWeakRef(this), token },
      ])
      return receipt
    } catch (error) {
      this.#registration = null
      throw error
    }
  }
  static #prefixRegistrationReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    let terminal = false
    const call = (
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
        check(operation === 'discard', 'Queue registration receipt is terminal')
        return
      }
      const value = pickupLive(owner)
      check(value, 'Queue registration prefix owner expired')
      value.#registrationPrefixStep(token, operation)
      if (
        operation === 'rollbackComplete' ||
        operation === 'finishPublication' ||
        (operation === 'discard' && !value.#registration)
      )
        terminal = true
    }
    return pickupRegistryFreeze({
      bindGeneration: (generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity) => {
        const value = pickupLive(owner)
        check(value && !terminal, 'Queue registration prefix owner expired')
        const work = value.#registration
        check(work?.prefix && work.token === token, 'Queue registration prefix generation expired')
        value.#bindRegistrationPrefix(work, generation, target)
      },
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      rollbackComplete: () => call('rollbackComplete'),
      publish: () => call('publish'),
      discard: () => call('discard'),
      finishPublication: () => call('finishPublication'),
    })
  }
  #registrationReceiptPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration): QueueRegistration {
    const role = sharedApply(pickupPinGet, registrationPrefixReceipts, [receipt]) as
        | { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
        | undefined,
      w = this.#registration
    check(
      role && pickupLive(role.owner) === this && w?.prefix && w.token === role.token,
      'foreign or expired actual Queue registration prefix receipt',
    )
    return w
  }
  #nativeRegistrationPrefix(w: QueueRegistration): void {
    const p = w.prefix
    check(
      p &&
        this.#registration === w &&
        this.#options === w.options &&
        !this.#checkpointRestore &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        this.#state === w.state &&
        this.#pump === w.pump &&
        this.#slotGeneration === w.slotGeneration &&
        this.#budget === w.budget &&
        this.#partial === w.partial &&
        this.#sharedCell === p.cell &&
        w.state.process === null &&
        this.#retainedTarget === (w.phase === 'applied' || w.phase === 'published' ? p.afterTarget : p.beforeTarget),
      'native retained Queue registration prefix changed',
    )
    const errors: unknown[] = []
    for (let index = 0; index < 2; index++) {
      const target = index === 0 ? p.beforeTarget : p.afterTarget
      if (target)
        try {
          this.#targetData(target)
        } catch (error) {
          pickupErrorAppend(errors, error)
        }
    }
    const actual = pickupManagerRegistry(w.options.manager),
      pair = p.registries
    if (!(actual && (pair ? actual === pair.before || actual === pair.candidate : actual === w.registry)))
      pickupErrorAppend(
        errors,
        new RegistrationPrefixError('native Queue registration left its exact registry quarantine'),
      )
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'Queue registration independent native operand closes failed')
  }
  #terminalRegistrationPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration): QueueRegistrationTerminal {
    const role = sharedApply(pickupPinGet, registrationPrefixReceipts, [receipt]) as
        | { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
        | undefined,
      terminal =
        role && pickupLive(role.owner) === this
          ? (sharedApply(pickupPinGet, this.#registrationPrefixRetired, [role.token]) as
              | QueueRegistrationTerminal
              | undefined)
          : undefined,
      o = terminal && pickupLive(terminal.options),
      source = terminal && pickupLive(terminal.source),
      target = terminal?.target ? pickupLive(terminal.target) : null,
      registry = terminal && pickupLive(terminal.registry),
      actual = o && pickupManagerRegistry(o.manager)
    check(
      terminal &&
        o &&
        source &&
        this.#options === o &&
        !this.#registration &&
        !this.#checkpointRestore &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        this.#state === pickupLive(terminal.state) &&
        this.#pump === pickupLive(terminal.pump) &&
        this.#budget === pickupLive(terminal.budget) &&
        this.#slotGeneration === terminal.generation &&
        this.#partial === terminal.partial &&
        this.#sharedCell === (terminal.cell ? pickupLive(terminal.cell) : null) &&
        this.#retainedTarget === target &&
        (!terminal.target || target) &&
        actual &&
        actual === registry,
      'terminal Queue registration prefix changed',
    )
    assertAuthorityOriginalSourceRegistrationQueuePrefix(o.world, source, this, o)
    if (target) this.#targetData(target)
    return terminal
  }
  reviewRegistrationPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration): void {
    if (!this.#registration) {
      this.#terminalRegistrationPrefix(receipt)
      return
    }
    const w = this.#registrationReceiptPrefix(receipt)
    assertAuthorityOriginalSourceRegistrationQueuePrefix(w.options.world, w.prefix!.source, this, w.options)
    this.#nativeRegistrationPrefix(w)
  }
  captureRegistrationOperands(
    receipt: PreparedAuthorityOriginalNpcRunRegistration,
    raw: AuthorityRawPlanningData,
  ): void {
    this.reviewRegistrationPrefix(receipt)
    const w = this.#registration,
      p = w?.prefix,
      terminal = !w ? this.#terminalRegistrationPrefix(receipt) : null,
      target = p
        ? w!.phase === 'applied' || w!.phase === 'published'
          ? p.afterTarget
          : p.beforeTarget
        : terminal?.target
          ? pickupLive(terminal.target)
          : null
    if (target) {
      const entity = this.#targetData(target),
        field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
        base = field(entity, 'base'),
        item = field(entity, 'item'),
        entityKeys = ['manager', 'id', 'sourcePath', 'map', 'scriptOff'] as const,
        baseKeys = ['type', 'prototype'] as const,
        itemKeys = ['parent', 'invLocation'] as const
      for (let index = 0; index < entityKeys.length; index++) field(entity, entityKeys[index]!)
      for (let index = 0; index < baseKeys.length; index++) field(base, baseKeys[index]!)
      readAuthorityRawPlanningPoint(raw, field(base, 'location'))
      readAuthorityRawPlanningPoint(raw, field(base, 'offset'))
      readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupBaseFlagNames)
      for (let index = 0; index < itemKeys.length; index++) field(item, itemKeys[index]!)
      readAuthorityRawPlanningFlags(raw, field(item, 'flags'), pickupItemFlagNames)
    }
    this.reviewRegistrationPrefix(receipt)
  }
  #registrationSupplier<T>(w: QueueRegistration, body: () => T): T {
    check(w.prefix, 'actual early Queue prefix required')
    return reviewAuthorityOriginalSourceRegistrationCurrentSupplier(w.options.world, w.prefix.source, body)
  }
  completeRegistrationPrefix(
    receipt: PreparedAuthorityOriginalNpcRunRegistration,
    operation: AuthorityOriginalSourceRegistrationOperation,
  ): void {
    const w = this.#registrationReceiptPrefix(receipt),
      p = w.prefix!,
      o = w.options
    assertAuthorityOriginalSourceRegistrationOperation(o.world, p.source, operation)
    this.#nativeRegistrationPrefix(w)
    check(
      w.phase === 'prepared' && !p.complete && !p.completing && !p.binding && !w.generation && !w.route,
      'Queue registration semantic completion is one-use',
    )
    p.completing = true
    try {
      if (this.#ai) this.#registrationSupplier(w, () => this.#reviewAi())
      this.#registrationSupplier(w, () =>
        assertAuthorityOriginalSourceRegistrationQueueWorld(o.world, p.source, this, o),
      )
      if (this.#ai) this.#registrationSupplier(w, () => this.#reviewAi())
      this.#registrationSupplier(w, () => this.#reviewPump(w.state, w.pump, w.slotGeneration))
      p.shared = this.#sharedGrant
        ? this.#registrationSupplier(w, () =>
            captureAuthorityOriginalNpcRunSchedulerRegistration(o.world, this, o, this.#sharedGrant!),
          )
        : null
      check(!this.#sharedGrant || p.shared, 'bound Queue requires actual common registration proof')
      p.casting = p.shared
        ? null
        : this.#registrationSupplier(w, () => readAuthorityOriginalNpcRunCasting(o.world, this, o))
      p.clock = p.casting
        ? this.#registrationSupplier(w, () => captureAuthorityOriginalEmptyRegistrationClock(p.casting!))
        : null
      const { route: _route, ...expected } = o
      w.route = this.#registrationSupplier(w, () =>
        reserveAuthorityOriginalNpcRouteRegistrationPrefix(o.route, expected, p.source, operation),
      )
      this.#nativeRegistrationPrefix(w)
      p.complete = true
    } finally {
      p.completing = false
    }
  }
  #disposeRegistrationTarget(target: RetainedPickupTarget | null): void {
    if (!target) return
    const errors: unknown[] = [],
      o = this.#options
    check(o, 'Queue target owner expired')
    try {
      disposeManagerSpatialAllocation(o.manager, target.allocation)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      disposeAuthorityRawPlanningData(target.raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'Queue registration target resource disposal failed')
  }
  #sameRegistrationNotices(a: RetainedPickupTarget, b: RetainedPickupTarget): void {
    check(
      a.notifications.length === 5 && b.notifications.length === 5,
      'registration needs its original five saved fields',
    )
    for (let i = 0; i < 5; i++) {
      const x = a.notifications[i]!,
        y = b.notifications[i]!,
        p = x.saved,
        q = y.saved
      check(
        x.currentHandle.low === y.currentHandle.low &&
          x.currentHandle.high === y.currentHandle.high &&
          p.rawObjectId === q.rawObjectId &&
          p.location.low === q.location.low &&
          p.location.high === q.location.high &&
          p.mapId === q.mapId &&
          p.reservedTail === q.reservedTail,
        'registration changed a native saved40-byte notification',
      )
    }
  }
  #mintRegistrationTarget(
    w: QueueRegistration,
    source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
  ): RetainedPickupTarget | null {
    const p = w.prefix!,
      old = p.beforeTarget
    if (!old) return null
    check(
      this.#registration === w &&
        p.binding &&
        p.registries &&
        source.mode === 'registration' &&
        source.registry === p.registries.candidate &&
        !p.afterTarget,
      'only actual unpublished registration target may be rebound',
    )
    const entity = this.#targetData(old),
      raw = createAuthorityRawPlanningData()
    let allocation: EntitySpatialAllocationStamp | null = null
    try {
      allocation = captureManagerSpatialAllocation(w.options.manager, entity as unknown as Entity)
      const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
      check(
        field(entity, 'manager') === w.options.manager &&
          field(entity, 'map') === w.options.map &&
          field(entity, 'sourcePath') === old.lineage.sourcePath,
        'registration target identity changed',
      )
      field(entity, 'id')
      const base = field(entity, 'base')
      field(base, 'type')
      field(base, 'prototype')
      field(entity, 'item')
      const target: RetainedPickupTarget = pickupRegistryFreeze({
        entity: new RegistrationPrefixWeakRef(entity),
        handle: pickupRegistryFreeze({ ...old.handle }),
        lineage: old.lineage,
        raw,
        allocation,
        registry: new RegistrationPrefixWeakRef(source.registry),
        notifications: pickupRegistryFreeze(
          sharedApply(pickupArrayMap, old.notifications, [
            (row: OriginalNotificationReference) => copyOriginalNotificationReference(row),
          ]) as OriginalNotificationReference[],
        ),
      })
      p.afterTarget = target
      this.#targetData(target)
      this.#sameRegistrationNotices(old, target)
      check(
        target !== old && target.raw !== old.raw && target.allocation !== old.allocation,
        'registration target must own distinct identity resources',
      )
      return target
    } catch (error) {
      p.afterTarget = null
      const errors: unknown[] = []
      pickupErrorAppend(errors, error)
      if (allocation)
        try {
          disposeManagerSpatialAllocation(w.options.manager, allocation)
        } catch (fault) {
          pickupErrorAppend(errors, fault)
        }
      try {
        disposeAuthorityRawPlanningData(raw)
      } catch (fault) {
        pickupErrorAppend(errors, fault)
      }
      if (errors.length === 1) throw errors[0]
      throw pickupErrors(errors, 'registration target mint and independent cleanup failed')
    }
  }
  #assertRegistrationTarget(
    w: QueueRegistration,
    source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
    phase: AuthorityOriginalSourceRestorePhase,
  ): void {
    const p = w.prefix!,
      old = p.beforeTarget,
      target = phase === 'rollback-complete' ? old : p.afterTarget,
      o = w.options
    if (!old) {
      check(!target && !p.afterTarget, 'registration invented a retained target')
      return
    }
    check(target, 'registration target rebind is incomplete')
    this.#sameRegistrationNotices(old, target)
    const row =
      phase === 'before' || phase === 'installed'
        ? this.#registrationSupplier(w, () =>
            readAuthorityRuntimeReferenceCandidateKey(
              source.allocations,
              o.references,
              o.manager,
              source.registry,
              old.lineage.key,
              phase,
            ),
          )
        : this.#registrationSupplier(w, () => sharedApply(pickupAllocationRow, o.references, [target.handle]))
    check(row, 'actual registration target row expired')
    this.#lineage(row, target)
    check(
      row.row.currentObjectId === old.notifications[1]!.saved.rawObjectId,
      'registration changed target current24-byte ObjectID',
    )
    const handle = this.#registrationSupplier(w, () => sharedApply(handleFor, o.references, [o.actor])),
      live = handle
        ? this.#registrationSupplier(w, () => sharedApply(pickupAllocationRow, o.references, [handle]))
        : null,
      actor =
        phase === 'before' || phase === 'installed'
          ? live
            ? this.#registrationSupplier(w, () =>
                readAuthorityRuntimeReferenceCandidateKey(
                  source.allocations,
                  o.references,
                  o.manager,
                  source.registry,
                  live.row.key,
                  phase,
                ),
              )
            : null
          : live,
      notice = old.notifications[0]!
    check(
      actor?.actor === o.actor &&
        actor.row.active &&
        actor.row.handle.low === notice.currentHandle.low &&
        actor.row.handle.high === notice.currentHandle.high &&
        actor.row.currentObjectId === notice.saved.rawObjectId,
      'registration changed original Queue actor/handle/current24-byte ObjectID',
    )
    this.#nativeRegistrationPrefix(w)
  }
  #bindRegistrationPrefix(
    w: QueueRegistration,
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
  ): void {
    const p = w.prefix!,
      o = w.options
    this.#nativeRegistrationPrefix(w)
    check(
      w.phase === 'prepared' && p.complete && !p.completing && !p.binding && !w.generation && !w.expected,
      'completed Queue prefix binds its generation once',
    )
    const expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      r = this.#registrationSupplier(w, () => readAuthorityOriginalSourceRestore(generation, expected, 'before'))
    check(
      r.mode === 'registration' &&
        r.references === o.references &&
        r.beforeRegistry === w.registry &&
        r.registry !== w.registry &&
        r.beforeResourceEpoch === r.resourceEpoch,
      'Queue needs its actual allocating Source registration generation',
    )
    const actual = pickupManagerRegistry(o.manager)
    check(
      actual &&
        actual === r.beforeRegistry &&
        (!p.beforeTarget || pickupLive(p.beforeTarget.registry) === r.beforeRegistry),
      'registration must bind on its exact original Manager registry',
    )
    p.registries = pickupRegistryFreeze({ before: r.beforeRegistry, candidate: r.registry })
    w.generation = generation
    w.expected = expected
    p.binding = true
    try {
      this.#mintRegistrationTarget(w, r)
      this.#assertRegistrationTarget(w, r, 'before')
      this.#registrationSemanticReview(w, r, 'before')
    } catch (error) {
      const doomed = p.afterTarget
      p.afterTarget = null
      try {
        this.#disposeRegistrationTarget(doomed)
      } catch (fault) {
        throw pickupErrors([error, fault], 'registration target binding and cleanup failed')
      }
      throw error
    } finally {
      p.binding = false
    }
  }
  #registrationSemanticReview(
    w: QueueRegistration,
    r: ReturnType<typeof readAuthorityOriginalSourceRestore>,
    phase: AuthorityOriginalSourceRestorePhase,
  ): void {
    const p = w.prefix!,
      o = w.options
    check(
      w.generation &&
        w.expected &&
        p.complete &&
        r.mode === 'registration' &&
        r.beforeRegistry === w.registry &&
        r.references === o.references &&
        r.beforeResourceEpoch === r.resourceEpoch &&
        p.registries?.before === r.beforeRegistry &&
        p.registries.candidate === r.registry,
      'actual Queue registration generation changed',
    )
    if (p.shared) {
      check(this.#sharedGrant, 'shared Queue grant expired')
      this.#registrationSupplier(w, () =>
        assertAuthorityOriginalNpcRunSchedulerRegistration(
          o.world,
          this,
          o,
          p.shared!,
          w.generation!,
          w.expected!,
          phase,
          this.#sharedGrant!,
        ),
      )
    } else {
      check(p.casting && p.clock, 'legacy Queue registration clock absent')
      this.#registrationSupplier(w, () =>
        assertAuthorityOriginalEmptyRegistrationClock(p.casting!, p.clock!, w.generation!, w.expected!, phase),
      )
    }
    this.#nativeRegistrationPrefix(w)
  }
  #registrationPrefixStep(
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
    const w = this.#registration,
      p = w?.prefix,
      retired = sharedApply(pickupPinGet, this.#registrationPrefixRetired, [token]) as
        | QueueRegistrationTerminal
        | undefined
    if (!p) {
      check(
        retired &&
          (operation === 'discard' ||
            (operation === 'finishPublication' && retired.phase === 'published') ||
            (operation === 'rollbackComplete' && retired.phase === 'undone')),
        'Queue registration prefix is expired',
      )
      return
    }
    check(w && w.token === token, 'foreign Queue registration prefix')
    const finish = (phase: 'published' | 'undone' | 'discarded', doomed: RetainedPickupTarget | null) => {
      const errors: unknown[] = []
      try {
        this.#disposeRegistrationTarget(doomed)
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      const selected = phase === 'published' ? p.afterTarget : p.beforeTarget,
        registry = phase === 'published' ? p.registries?.candidate : w.registry
      check(registry, 'terminal registration registry absent')
      const terminal: QueueRegistrationTerminal = {
        phase,
        source: new RegistrationPrefixWeakRef(p.source),
        options: new RegistrationPrefixWeakRef(w.options),
        state: new RegistrationPrefixWeakRef(w.state),
        pump: new RegistrationPrefixWeakRef(w.pump),
        budget: new RegistrationPrefixWeakRef(w.budget),
        generation: w.slotGeneration,
        partial: w.partial,
        cell: p.cell ? new RegistrationPrefixWeakRef(p.cell) : null,
        target: selected ? new RegistrationPrefixWeakRef(selected) : null,
        registry: new RegistrationPrefixWeakRef(registry),
      }
      sharedApply(pickupPinSet, this.#registrationPrefixRetired, [token, terminal])
      p.afterTarget = phase === 'undone' || phase === 'discarded' ? null : p.afterTarget
      p.registries = null
      this.#registration = null
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw pickupErrors(errors, 'Queue registration terminal disposal failed')
    }
    if (operation === 'discard') {
      check(w.phase !== 'applied', 'finish Queue registration before discard')
      if (w.phase === 'published' || w.phase === 'undone') return
      const errors: unknown[] = []
      try {
        w.route?.discard()
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      try {
        finish('discarded', p.afterTarget)
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw pickupErrors(errors, 'Queue registration preparation release failed')
      return
    }
    this.#nativeRegistrationPrefix(w)
    check(p.complete && w.generation && w.expected && w.route, 'Queue registration prefix is not complete')
    const review = (phase: AuthorityOriginalSourceRestorePhase) => {
      const r = this.#registrationSupplier(w, () =>
        readAuthorityOriginalSourceRestore(w.generation!, w.expected!, phase),
      )
      this.#registrationSemanticReview(w, r, phase)
      this.#assertRegistrationTarget(w, r, phase)
    }
    if (operation === 'preflightApply') {
      check(w.phase === 'prepared', 'Queue registration apply replay')
      review('before')
      this.#registrationSupplier(w, () => w.route!.preflightApply())
      return
    }
    if (operation === 'apply') {
      check(w.phase === 'prepared', 'Queue registration apply replay')
      review('installed')
      this.#registrationSupplier(w, () => w.route!.apply())
      this.#retainedTarget = p.afterTarget
      w.phase = 'applied'
      this.#nativeRegistrationPrefix(w)
      return
    }
    if (operation === 'preflightRollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration is not reversible')
      this.#registrationSupplier(w, () => w.route!.preflightRollback())
      return
    }
    if (operation === 'rollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration undo replay')
      this.#registrationSupplier(w, () => w.route!.rollback())
      this.#retainedTarget = p.beforeTarget
      w.phase = 'undone'
      this.#nativeRegistrationPrefix(w)
      return
    }
    if (operation === 'publish') {
      check(w.phase === 'applied', 'Queue registration was not applied')
      review('publication')
      this.#registrationSupplier(w, () => w.route!.publish())
      w.phase = 'published'
      return
    }
    if (operation === 'finishPublication') {
      check(w.phase === 'published', 'finish actual Queue registration publication')
      review('publication')
      this.#registrationSupplier(w, () => w.route!.finishPublication())
      finish('published', p.beforeTarget)
      return
    }
    check(w.phase === 'undone', 'Queue registration requires completed outer undo')
    review('rollback-complete')
    this.#registrationSupplier(w, () => w.route!.rollbackComplete())
    finish('undone', p.afterTarget)
  }
  #registrationPrefix(token: object): QueueRegistration {
    const w = this.#registration
    check(
      w &&
        w.token === token &&
        this.#scope() === w.options &&
        !this.#busy &&
        !this.#callback &&
        !this.#pending &&
        this.#state === w.state &&
        this.#pump === w.pump &&
        this.#slotGeneration === w.slotGeneration &&
        this.#budget === w.budget &&
        this.#partial === w.partial &&
        w.state.process === null,
      'retained Queue registration prefix changed',
    )
    this.#reviewPump(w.state, w.pump, w.slotGeneration)
    this.#reviewAi()
    return w
  }
  #bindRegistration(
    token: object,
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
  ): void {
    const w = this.#registrationPrefix(token),
      o = w.options
    check(w.phase === 'prepared' && !w.generation && !w.expected, 'Queue registration generation is one-use')
    const expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    check(
      r.mode === 'registration' &&
        r.references === o.references &&
        r.beforeRegistry === w.registry &&
        r.beforeResourceEpoch === r.resourceEpoch,
      'Queue requires its actual same-epoch Source registration',
    )
    if (w.shared) {
      check(this.#sharedGrant, 'shared Queue grant expired')
      assertAuthorityOriginalNpcRunSchedulerRegistration(
        o.world,
        this,
        o,
        w.shared,
        generation,
        expected,
        'before',
        this.#sharedGrant,
      )
    } else {
      check(w.casting && w.clock, 'legacy Queue clock proof absent')
      assertAuthorityOriginalEmptyRegistrationClock(w.casting, w.clock, generation, expected, 'before')
    }
    w.generation = generation
    w.expected = expected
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
    const w = this.#registrationPrefix(token),
      route = w.route
    check(route, 'Queue Route reservation is missing')
    const review = (phase: AuthorityOriginalSourceRestorePhase) => {
      check(w.generation && w.expected, 'Queue registration generation missing')
      const r = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
      check(
        r.mode === 'registration' &&
          r.beforeRegistry === w.registry &&
          r.references === w.options.references &&
          r.beforeResourceEpoch === r.resourceEpoch,
        'Queue registration generation changed',
      )
      if (w.shared) {
        check(this.#sharedGrant, 'shared Queue grant expired')
        assertAuthorityOriginalNpcRunSchedulerRegistration(
          w.options.world,
          this,
          w.options,
          w.shared,
          w.generation,
          w.expected,
          phase,
          this.#sharedGrant,
        )
      } else {
        check(w.casting && w.clock, 'legacy Queue clock proof absent')
        assertAuthorityOriginalEmptyRegistrationClock(w.casting, w.clock, w.generation, w.expected, phase)
      }
    }
    if (operation === 'preflightApply') {
      check(w.phase === 'prepared', 'Queue registration apply replay')
      review('before')
      route.preflightApply()
      return
    }
    if (operation === 'apply') {
      check(w.phase === 'prepared', 'Queue registration apply replay')
      review('installed')
      route.apply()
      w.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration is not reversible')
      route.preflightRollback()
      return
    }
    if (operation === 'rollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration undo replay')
      route.rollback()
      w.phase = 'undone'
      return
    }
    if (operation === 'publish') {
      check(w.phase === 'applied', 'Queue registration was not applied')
      review('publication')
      route.publish()
      w.phase = 'published'
      return
    }
    if (operation === 'finishPublication') {
      check(w.phase === 'published', 'finish actual Queue registration publication')
      review('publication')
      if (!w.shared) {
        check(w.casting, 'legacy Casting owner absent')
        readAuthorityOriginalSpellCastingEmptyClock(w.casting)
      }
      review('publication')
      route.finishPublication()
      this.#registration = null
      return
    }
    if (operation === 'rollbackComplete') {
      check(w.phase === 'undone', 'Queue registration requires completed outer undo')
      review('rollback-complete')
      route.rollbackComplete()
      this.#registration = null
      return
    }
    if (w.phase === 'published') return // the generation's final discard owns release
    check(w.phase !== 'applied', 'finish Queue registration before discard')
    route.discard()
    if (w.phase === 'prepared') this.#registration = null
  }

  #checkpointReading(
    reading: AuthorityOriginalNpcRunSchedulerReading,
    state: OriginalQueuedRunState,
    pump: AuthorityOriginalNpcRunPumpCell,
    generation: number,
    cell: OriginalAnimationCellView | null,
  ): void {
    const o = this.#scope(),
      s = reading.snapshot
    savedPolicy(reading.policy)
    this.#reviewAi()
    this.#reviewPump(state, pump, generation)
    check(
      s &&
        s.version === 1 &&
        s.profile === 'original-animation-scheduler-v1' &&
        (s.phase === 'idle' || s.phase === 'pumping'),
      'actual common Run checkpoint required',
    )
    check(reading.cells.length === s.cells.length, 'common Run key/image census differs')
    let runs = 0
    for (let i = 0; i < reading.cells.length; i++) {
      const actual = reading.cells[i]!
      let found = false
      for (let n = 0; n < s.cells.length; n++) {
        const row = s.cells[n]!
        if (row.slot === actual.slot) {
          check(
            row.generation === actual.generation &&
              row.allocationSerial === actual.allocationSerial &&
              row.lane === actual.lane &&
              row.subject === actual.subject,
            'common Run key/image identity differs',
          )
          found = true
        }
      }
      check(found, 'common Run key outside saved image')
      if (actual.lane === 'run' && actual.subject === o.actor.sourcePath) {
        runs++
        check(
          cell &&
            actual.key === cell.key &&
            actual.slot === cell.slot &&
            actual.generation === cell.generation &&
            actual.allocationSerial === cell.allocationSerial,
          'actual shared Run cell differs',
        )
      }
    }
    check(
      state.actorId === o.actor.sourcePath &&
        runs === Number(cell !== null) &&
        Boolean(cell) === (state.active || state.process !== null),
      'shared Run allocation/subject census differs',
    )
    const ownInFlight =
      cell !== null &&
      s.inFlight !== null &&
      s.inFlight.slot === cell.slot &&
      s.inFlight.generation === cell.generation &&
      s.inFlight.allocationSerial === cell.allocationSerial
    check(
      pump.scheduled <= s.scheduled &&
        pump.consumed <= s.consumed + Number(ownInFlight) &&
        pump.cancelled <= s.cancelled,
      'Run event history exceeds common ledger',
    )
    if (!cell) return
    // Queue generations count this actor's lifetimes; Core generations count
    // reuse of each physical slot. Neither orders or bounds the other.
    const scratch = s.physicalScratch[cell.slot]
    check(scratch, 'shared Run physical bank missing')
    const a = state.path,
      b = scratch.path
    for (const name of ['flags', 'index', 'count', 'ownerDepth', 'maximumSteps', 'maximumLimit', 'capacity'] as const)
      check(a[name] === b[name], 'shared Run path bank scalar differs')
    check(
      same(a.from, b.from) &&
        same(a.target, b.target) &&
        a.directions.length === 200 &&
        b.directions.length === 200 &&
        state.frameIntervalMs === scratch.frameIntervalMs &&
        (state.extraTarget === null
          ? scratch.extraTarget === null
          : scratch.extraTarget !== null && same(state.extraTarget, scratch.extraTarget)),
      'shared Run path bank point/interval differs',
    )
    for (let i = 0; i < 200; i++) check(a.directions[i] === b.directions[i], 'shared Run retained path byte differs')
    const matches = (e: Readonly<{ slot: number; generation: number; allocationSerial: number }>) =>
      e.slot === cell.slot && e.generation === cell.generation && e.allocationSerial === cell.allocationSerial
    let queued = 0
    for (let i = 0; i < s.main.length; i++) {
      const e = s.main[i]!
      if (matches(e)) {
        check(e.dueNative === state.dueAnimationMs, 'shared Run MAIN deadline differs')
        queued++
      }
    }
    for (let i = 0; i < s.pending.length; i++) {
      const e = s.pending[i]!
      if (matches(e)) {
        check(e.dueNative === state.dueAnimationMs, 'shared Run PENDING deadline differs')
        queued++
      }
    }
    const current = s.inFlight !== null && matches(s.inFlight),
      p = state.process
    check(queued === pump.queuedType2, 'shared Run queued event conservation differs')
    if (p) {
      check(
        p.animationMs <= s.clockNative && p.scheduleBase === 'current',
        'saved Run process must retain actual Source current-event-base policy',
      )
      if (p.origin === 'external') {
        check(
          !current && p.callbacks === 0 && state.active && p.eventMs === state.dueAnimationMs,
          'external cleanup must retain its unselected active allocation',
        )
      } else {
        check(
          s.phase === 'pumping' &&
            current &&
            p.animationMs === s.clockNative &&
            p.eventMs <= p.animationMs &&
            p.eventMs === s.inFlight!.dueNative &&
            queued === 0,
          'Run process lost exact common in-flight event',
        )
        check(
          p.origin === 'budget' ? p.callbacks === 101 && pump.budgetInterrupts > 0 : p.callbacks <= 100,
          'Run callback budget origin differs',
        )
      }
    } else check(!current && state.active && queued === 1, 'scheduled Run must own exactly one unpopped common event')
  }
  #restorePrefix(token: object): QueueCheckpointRestore {
    const w = this.#checkpointRestore
    check(
      w && w.token === token && !this.#pending && !this.#registration && !this.#callback && !this.#busy,
      'actual Queue restore is nonreentrant',
    )
    const after = w.phase === 'applied' || w.phase === 'published'
    check(
      this.#state === (after ? w.after : w.before) &&
        this.#pump === (after ? w.afterPump : w.beforePump) &&
        this.#slotGeneration === (after ? w.afterGeneration : w.beforeGeneration) &&
        this.#budget === (after ? w.afterBudget : w.beforeBudget) &&
        this.#partial === (after ? w.afterPartial : w.beforePartial) &&
        this.#sharedCell === (after ? w.afterCell : w.beforeCell) &&
        this.#retainedTarget === (after ? w.afterTarget : w.beforeTarget),
      'Queue restore private prefix changed',
    )
    this.#reviewAi()
    return w
  }
  /** Native DATA-only allowance: the actual generation authenticated this
   * pair. Logical Queue undo precedes outer Manager/References undo, so either
   * exact Map may still be installed while the private reservation exists. */
  #bindPickupRestoreRegistries(
    w: QueueCheckpointRestore,
    source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
  ): void {
    const o = this.#scope(),
      before = source.beforeRegistry,
      candidate = source.registry
    check(
      this.#checkpointRestore === w &&
        source.mode === 'restore' &&
        source.references === o.references &&
        pickupActualRegistry(before) &&
        pickupActualRegistry(candidate),
      'genuine Source restore registry pair required',
    )
    if (w.registries) {
      check(
        w.registries.before === before && w.registries.candidate === candidate,
        'Source restore registry pair changed',
      )
      return
    }
    const actual = pickupManagerRegistry(o.manager)
    check(
      w.phase === 'preparing' &&
        actual &&
        actual === before &&
        (!w.beforeTarget || pickupLive(w.beforeTarget.registry) === before),
      'restore must begin on the exact committed target registry',
    )
    w.registries = pickupRegistryFreeze({ before, candidate })
  }
  #pickupRestoreRegistryTail(w: QueueCheckpointRestore, which: 'before' | 'candidate'): void {
    const pair = w.registries,
      actual = pickupManagerRegistry(this.#scope().manager),
      target = which === 'before' ? w.beforeTarget : w.afterTarget
    check(
      this.#checkpointRestore === w &&
        pair &&
        actual &&
        actual === pair[which] &&
        (!target || pickupLive(target.registry) === pair[which]),
      'complete outer Source restore before retiring target registry quarantine',
    )
    if (target) this.#targetData(target)
  }
  #restoreReading(
    w: QueueCheckpointRestore,
    phase: AuthorityOriginalSourceRestorePhase,
  ): AuthorityOriginalNpcRunSchedulerReading {
    const o = this.#scope()
    check(this.#sharedGrant, 'shared Run restore grant expired')
    const source = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
    check(source.mode === 'restore' && source.references === o.references, 'actual same-owner Source restore required')
    this.#bindPickupRestoreRegistries(w, source)
    return readAuthorityOriginalNpcRunSchedulerRestore(
      o.world,
      this,
      o,
      w.generation,
      w.expected,
      phase,
      this.#sharedGrant,
    )
  }
  snapshotShared(): OriginalNpcRunSharedSnapshot {
    check(
      this.#sharedGrant &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#pending &&
        !this.#busy &&
        !this.#callback &&
        this.#state,
      'shared Run checkpoint requires quiescent committed Queue',
    )
    this.#busy = true
    try {
      const o = this.#scope(),
        state = this.#state,
        cell = this.#sharedCell,
        reading = readAuthorityOriginalNpcRunSchedulerSnapshot(o.world, this, o, this.#sharedGrant)
      this.#checkpointReading(reading, state, this.#pump, this.#slotGeneration, cell)
      const target = this.#retainedTarget,
        pickupTarget = target ? this.#savedRetainedTarget(target) : undefined
      const image = readOriginalNpcRunSharedSnapshot({
        version: target ? 2 : 1,
        profile: target ? 'source-npc-run-shared-pickup-checkpoint-v1' : 'source-npc-run-shared-checkpoint-v1',
        ...(pickupTarget ? { pickupTarget } : {}),
        actorId: o.actor.sourcePath,
        policy: reading.policy,
        state: encodeSavedRunState(state),
        localGeneration: this.#slotGeneration,
        pump: this.#pump,
        budget: reading.budget,
        partial: this.#partial,
        cell: cell ? { slot: cell.slot, generation: cell.generation, allocationSerial: cell.allocationSerial } : null,
      })
      check(this.#state === state && this.#sharedCell === cell, 'Queue changed while capturing checkpoint')
      return image
    } finally {
      this.#busy = false
    }
  }
  checkpointState(): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
    const image = this.snapshotShared(),
      o = this.#scope()
    check(this.#sharedGrant, 'shared Run grant expired')
    const reading = readAuthorityOriginalNpcRunSchedulerSnapshot(o.world, this, o, this.#sharedGrant)
    return Object.freeze({
      state: decodeSavedRunState(image.state, this.#retainedTarget?.handle ?? null),
      clock: Object.freeze({
        clockNative: reading.snapshot.clockNative,
        pumpRemainder: reading.snapshot.pumpRemainder,
      }),
    })
  }
  prepareSharedRestore(
    input: unknown,
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
  ): PreparedAuthorityOriginalNpcRunRestore {
    check(
      this.#sharedGrant &&
        !this.#checkpointRestore &&
        !this.#registration &&
        !this.#pending &&
        !this.#busy &&
        !this.#callback &&
        this.#state,
      'finish Queue work before shared Run restore',
    )
    const token = Object.freeze({}),
      w: QueueCheckpointRestore = {
        token,
        generation,
        expected,
        before: this.#state,
        beforeTarget: this.#retainedTarget,
        afterTarget: null,
        beforePump: this.#pump,
        beforeGeneration: this.#slotGeneration,
        beforeBudget: this.#budget,
        beforePartial: this.#partial,
        beforeCell: this.#sharedCell,
        after: null,
        afterPump: null,
        afterGeneration: 0,
        afterBudget: null,
        afterPartial: 0,
        afterCell: null,
        image: null,
        registries: null,
        phase: 'preparing',
      }
    this.#checkpointRestore = w
    try {
      const reading = this.#restoreReading(w, 'before'),
        image = readOriginalNpcRunSharedSnapshot(input),
        target = image.pickupTarget ? this.#restorePickupTarget(w, image.pickupTarget, 'before') : null,
        after = decodeSavedRunState(image.state, target?.handle ?? null)
      w.afterTarget = target
      check(image.actorId === this.#scope().actor.sourcePath, 'saved Run actor is not this retained Source allocation')
      let cell: OriginalAnimationCellView | null = null
      if (image.cell)
        for (let i = 0; i < reading.cells.length; i++) {
          const row = reading.cells[i]!
          if (row.slot === image.cell.slot) {
            check(
              row.generation === image.cell.generation &&
                row.allocationSerial === image.cell.allocationSerial &&
                row.lane === 'run' &&
                row.subject === image.actorId,
              'saved Run requires exact genuine restored common key',
            )
            cell = row
          }
        }
      check((cell !== null) === (image.cell !== null), 'saved Run common key absent')
      savedPolicy(reading.policy)
      for (const key of [
        'version',
        'profile',
        'mode',
        'executionFlags',
        'rawCleanupMode',
        'rawInterruptMode',
        'actionAccounting',
        'defaultDelayMs',
        'npcSearchCountLimit',
        'npcSearchElapsedLimit',
      ] as const)
        check(image.policy[key] === reading.policy[key], 'saved Run policy changed')
      this.#checkpointReading(reading, after, image.pump, image.localGeneration, cell)
      check(
        image.budget.ageMs === reading.budget.ageMs &&
          image.budget.count === reading.budget.count &&
          image.budget.elapsed === reading.budget.elapsed,
        'saved Queue budget differs from its world-owned restore',
      )
      w.after = after
      w.afterPump = image.pump
      w.afterGeneration = image.localGeneration
      w.afterBudget = w.beforeBudget
      w.afterPartial = image.partial
      w.afterCell = cell
      w.image = image
      w.phase = 'prepared'
      return AuthorityOriginalNpcRunQueue.#checkpointReceipt(new WeakRef(this), token)
    } catch (error) {
      if (w.afterTarget && w.afterTarget !== w.beforeTarget) this.#disposeRetainedTarget(w.afterTarget)
      this.#checkpointRestore = null
      throw error
    }
  }
  restoreState(
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
    phase: AuthorityOriginalSourceRestorePhase,
  ): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
    const w = this.#checkpointRestore
    check(w && w.generation === generation, 'actual prepared Queue restore required')
    for (const key of ['manager', 'map', 'player', 'target', 'resources', 'scripts'] as const)
      check(w.expected[key] === expected[key], 'Queue restore belongs to another Source tuple')
    this.#restorePrefix(w.token)
    check(w.phase !== 'preparing', 'Queue restore decoding unfinished')
    const reading = this.#restoreReading(w, phase),
      before = phase === 'rollback-complete',
      state = before ? w.before : w.after!,
      pump = before ? w.beforePump : w.afterPump!,
      local = before ? w.beforeGeneration : w.afterGeneration,
      cell = before ? w.beforeCell : w.afterCell
    if (before) check(w.phase === 'undone', 'Queue outer rewind not complete')
    this.#checkpointReading(reading, state, pump, local, cell)
    return Object.freeze({
      state,
      clock: Object.freeze({
        clockNative: reading.snapshot.clockNative,
        pumpRemainder: reading.snapshot.pumpRemainder,
      }),
    })
  }
  static #checkpointReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRestore {
    let terminal = false
    const perform = (
      op:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'publish'
        | 'discard'
        | 'rollbackComplete'
        | 'finishPublication',
    ) => {
      if (terminal) {
        check(op === 'discard', 'Queue checkpoint receipt is terminal')
        return
      }
      const self = owner.deref()
      check(self, 'Queue checkpoint owner expired')
      self.#checkpointStep(token, op)
      if (!self.#checkpointRestore) terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => perform('preflightApply'),
      apply: () => perform('apply'),
      preflightRollback: () => perform('preflightRollback'),
      rollback: () => perform('rollback'),
      publish: () => perform('publish'),
      discard: () => perform('discard'),
      rollbackComplete: () => perform('rollbackComplete'),
      finishPublication: () => perform('finishPublication'),
    })
  }
  #checkpointStep(
    token: object,
    op:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'publish'
      | 'discard'
      | 'rollbackComplete'
      | 'finishPublication',
  ): void {
    const w = this.#restorePrefix(token)
    check(w.after && w.afterPump && w.afterBudget && w.image, 'Queue restore is not prepared')
    if (
      w.image.pickupTarget &&
      (op === 'preflightApply' || op === 'apply' || op === 'publish' || op === 'finishPublication')
    )
      this.#assertRestoredPickupTarget(
        w,
        w.image.pickupTarget,
        op === 'preflightApply' ? 'before' : op === 'apply' ? 'installed' : 'publication',
      )
    if (op === 'preflightApply' || op === 'apply') {
      check(w.phase === 'prepared', 'Queue checkpoint apply replay')
      const reading = this.#restoreReading(w, op === 'apply' ? 'installed' : 'before')
      this.#checkpointReading(reading, w.after, w.afterPump, w.afterGeneration, w.afterCell)
      if (op === 'apply') {
        this.#state = w.after
        this.#pump = w.afterPump
        this.#slotGeneration = w.afterGeneration
        this.#budget = w.afterBudget
        this.#partial = w.afterPartial
        this.#sharedCell = w.afterCell
        this.#retainedTarget = w.afterTarget
        w.phase = 'applied'
      }
      return
    }
    if (op === 'preflightRollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue checkpoint undo replay')
      return
    }
    // Logical rewind runs under genuine private receipt quarantine. Earlier
    // Source/Resource/Manager records have not necessarily been rewound yet.
    if (op === 'rollback') {
      check(w.phase === 'prepared' || w.phase === 'applied', 'Queue checkpoint rollback replay')
      this.#state = w.before
      this.#pump = w.beforePump
      this.#slotGeneration = w.beforeGeneration
      this.#budget = w.beforeBudget
      this.#partial = w.beforePartial
      this.#sharedCell = w.beforeCell
      this.#retainedTarget = w.beforeTarget
      w.phase = 'undone'
      return
    }
    if (op === 'publish') {
      check(w.phase === 'applied', 'Queue checkpoint publication before apply')
      this.#checkpointReading(
        this.#restoreReading(w, 'publication'),
        w.after,
        w.afterPump,
        w.afterGeneration,
        w.afterCell,
      )
      w.phase = 'published'
      return
    }
    if (op === 'finishPublication') {
      check(w.phase === 'published', 'Queue checkpoint requires actual Source publication')
      this.#checkpointReading(
        this.#restoreReading(w, 'publication'),
        w.after,
        w.afterPump,
        w.afterGeneration,
        w.afterCell,
      )
      this.#pickupRestoreRegistryTail(w, 'candidate')
      if (w.beforeTarget && w.beforeTarget !== w.afterTarget) this.#disposeRetainedTarget(w.beforeTarget)
      this.#checkpointRestore = null
      return
    }
    if (op === 'rollbackComplete') {
      check(w.phase === 'undone', 'Queue checkpoint requires actual outer rewind')
      this.#checkpointReading(
        this.#restoreReading(w, 'rollback-complete'),
        w.before,
        w.beforePump,
        w.beforeGeneration,
        w.beforeCell,
      )
      this.#pickupRestoreRegistryTail(w, 'before')
      if (w.afterTarget && w.afterTarget !== w.beforeTarget) this.#disposeRetainedTarget(w.afterTarget)
      this.#checkpointRestore = null
      return
    }
    check(w.phase === 'prepared' || w.phase === 'published', 'complete Queue checkpoint apply/undo before release')
    if (w.phase === 'prepared') {
      this.#pickupRestoreRegistryTail(w, 'before')
      if (w.afterTarget && w.afterTarget !== w.beforeTarget) this.#disposeRetainedTarget(w.afterTarget)
      this.#checkpointRestore = null
    }
  }

  /** Prepare from the ACTUAL current initial Source Item allocation. This
   * does not admit pickup, allocate a goal or initialize a saved raw handle.
   * Held items are legitimate native constructor arguments too; selector20's
   * future held-LOCATION writer is a separate owner, not borrowed here. */
  preparePickupTarget(target: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalNpcPickupTarget {
    check(!this.#busy, 'native pickup target preparation is nonreentrant')
    this.#live(draft)
    check(this.#sharedGrant && target instanceof Entity && !types.isProxy(target), 'actual Source Item target required')
    this.#busy = true
    try {
      return draft.guard(() => this.#preparePickupTarget(this.#work(draft, 'read'), target))
    } finally {
      this.#busy = false
    }
  }
  /** Reached by4356C0 only AFTER eligibility, priority3 arbitration and the
   * successful real common allocator. A refused actor/allocation never reads
   * target Reference/Ground/Ownership providers or mints a target capability. */
  #preparePickupTarget(work: Work, target: AuthorityEntity): AuthorityOriginalNpcPickupTarget {
    const o = this.#scope(),
      draft = work.draft
    check(
      this.#busy &&
        this.#pending === work &&
        work.phase === 'preparing' &&
        this.#sharedGrant &&
        target instanceof Entity &&
        !types.isProxy(target),
      'actual preparing Source Item target required',
    )
    const raw = createAuthorityRawPlanningData()
    let stamp: EntityPlanningAllocationStamp | undefined,
      retained = false
    try {
      const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
      check(
        field(target, 'manager') === o.manager && field(target, 'map') === o.map,
        'target belongs to another Source world',
      )
      const id = field(target, 'id'),
        sourcePath = field(target, 'sourcePath'),
        part = field(target, 'item'),
        base = field(target, 'base')
      field(base, 'type')
      field(base, 'prototype')
      field(part, 'parent')
      field(part, 'invLocation')
      check(
        typeof id === 'string' && typeof sourcePath === 'string' && sourcePath.length > 0,
        'current Item target identity required',
      )
      stamp = captureManagerPlanningAllocation(o.manager, target, o.manager.entities)
      const observed = <T>(body: () => T): T => this.#observePickupTarget(raw, stamp!, target, o.manager.entities, body)
      const handle = observed(() => sharedApply(pickupHandleFor, o.references, [target])),
        member = handle ? observed(() => sharedApply(pickupAllocationRow, o.references, [handle])) : null,
        execution = handle ? observed(() => sharedApply(pickupResolve, o.references, [handle])) : null
      check(
        handle &&
          member?.actor === target &&
          execution?.entity === target &&
          member.row.active &&
          member.row.sourceRowKey !== null &&
          member.row.mapId === o.map.id &&
          member.row.typeId >= 5 &&
          member.row.typeId <= 14,
        'target requires actual initial Source Item Reference lineage',
      )
      const row = member.row,
        ground = observed(() => sharedApply(pickupGroundRead, o.ground, [handle])),
        view = observed(() => sharedApply(pickupItemView, o.ownership, [sourcePath, draft]))
      check(
        ground.executable &&
          ground.key === row.key &&
          ground.sourceRowKey === row.sourceRowKey &&
          ground.incarnation === row.incarnation &&
          ground.handle.low === handle.low &&
          ground.handle.high === handle.high &&
          ground.pose.mapId === o.map.id &&
          ground.facts.type === row.typeId,
        'target differs from genuine current Ground/Reference allocation',
      )
      check(
        view?.entity === target && !view.destroyed && view.map === o.map,
        'target lacks actual current Ownership allocation',
      )
      const lineage: OriginalNpcPickupTargetLineage = Object.freeze({
          sourcePath,
          key: row.key,
          sourceRowKey: row.sourceRowKey!,
          memberKey: row.memberKey,
          originKind: row.originKind,
          originKey: row.originKey,
          rawObjectId: row.rawObjectId,
          mapId: row.mapId,
          typeId: row.typeId,
          prototypeId: row.prototypeId,
          incarnation: row.incarnation,
        }),
        cap = Object.freeze({}) as AuthorityOriginalNpcPickupTarget,
        pin: PickupTargetPin = {
          work: work.token,
          draft: new WeakRef(draft),
          actor: new WeakRef(target),
          handle: Object.freeze({ low: handle.low, high: handle.high }),
          lineage,
          registry: o.manager.entities,
          allocation: stamp,
          raw,
          referenceRevision: observed(() => sharedApply(pickupReferenceRevision, o.references, [])),
          capturing: false,
        }
      sharedApply(pickupPinSet, this.#pickupTargetPins, [cap, pin])
      sharedApply(pickupSetAdd, work.pickupTargets, [cap])
      retained = true
      this.#reviewPickupTarget(work, cap)
      this.#world(draft, 'live')
      return cap
    } finally {
      if (!retained) {
        if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
        disposeAuthorityRawPlanningData(raw)
      }
    }
  }
  #closePickupTarget(
    raw: AuthorityRawPlanningData,
    allocation: EntityPlanningAllocationStamp,
    entity: AuthorityEntity,
    registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
  ): void {
    const errors: unknown[] = []
    try {
      assertAuthorityRawPlanningData(raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      assertManagerPlanningAllocation(this.#scope().manager, allocation, entity as unknown as Entity, registry)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'pickup target independent DATA and allocation closes failed')
  }
  #observePickupTarget<T>(
    raw: AuthorityRawPlanningData,
    allocation: EntityPlanningAllocationStamp,
    entity: AuthorityEntity,
    registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
    body: () => T,
  ): T {
    this.#closePickupTarget(raw, allocation, entity, registry)
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      value = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      this.#closePickupTarget(raw, allocation, entity, registry)
    } catch (error) {
      if (failed) throw pickupErrors([fault, error], 'pickup target provider and independent closes failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
  #reviewPickupTargetData(
    work: Work,
    cap: AuthorityOriginalNpcPickupTarget,
  ): Readonly<{ pin: PickupTargetPin; entity: AuthorityEntity }> {
    const o = this.#scope(),
      pin = sharedApply(pickupPinGet, this.#pickupTargetPins, [cap]) as PickupTargetPin | undefined,
      entity = pin ? pickupLive(pin.actor) : undefined
    check(
      pin &&
        entity &&
        this.#pending === work &&
        pin.work === work.token &&
        pickupLive(pin.draft) === work.draft &&
        sharedApply(planningSetHas, work.pickupTargets, [cap]),
      'foreign, copied, expired or different-draft pickup target',
    )
    this.#closePickupTarget(pin.raw, pin.allocation, entity, pin.registry)
    return { pin, entity }
  }
  #reviewPickupTarget(work: Work, cap: AuthorityOriginalNpcPickupTarget): AuthorityOriginalNpcPickupTargetView {
    const o = this.#scope(),
      { pin, entity } = this.#reviewPickupTargetData(work, cap),
      observed = <T>(body: () => T): T => this.#observePickupTarget(pin.raw, pin.allocation, entity, pin.registry, body)
    check(
      observed(() => sharedApply(pickupReferenceRevision, o.references, [])) === pin.referenceRevision,
      'pickup target Reference allocation table changed',
    )
    const member = observed(() => sharedApply(pickupAllocationRow, o.references, [pin.handle])),
      resolved = observed(() => sharedApply(pickupResolve, o.references, [pin.handle])),
      row = member?.row,
      old = pin.lineage
    check(
      member?.actor === entity &&
        resolved?.entity === entity &&
        row?.active &&
        row.key === old.key &&
        row.sourceRowKey === old.sourceRowKey &&
        row.memberKey === old.memberKey &&
        row.originKind === old.originKind &&
        row.originKey === old.originKey &&
        row.rawObjectId === old.rawObjectId &&
        row.mapId === old.mapId &&
        row.typeId === old.typeId &&
        row.prototypeId === old.prototypeId &&
        row.incarnation === old.incarnation &&
        row.handle.low === pin.handle.low &&
        row.handle.high === pin.handle.high,
      'pickup target current Reference lineage changed',
    )
    this.#closePickupTarget(pin.raw, pin.allocation, entity, pin.registry)
    return Object.freeze({ entity, handle: pin.handle, lineage: pin.lineage })
  }
  readPickupTargetForCapture(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    cap: AuthorityOriginalNpcPickupTarget,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPickupTargetView {
    check(this.#scope().world === world, 'foreign pickup target World')
    const work = sharedApply(planningWeakGet, this.#drafts, [draft]) as Work | undefined
    check(
      work && this.#pending === work && work.phase === 'preparing',
      'pickup target requires its actual preparing Queue draft',
    )
    return this.#reviewPickupTarget(work, cap)
  }
  readPickupRegistrationCaptureInputs(
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    cap: AuthorityOriginalNpcPickupTarget,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPickupCaptureInputs {
    check(this.#scope().world === world, 'foreign registration scratch World')
    const work = sharedApply(planningWeakGet, this.#drafts, [draft]) as Work | undefined
    check(
      work && this.#pending === work && work.phase === 'preparing',
      'registration scratch requires its actual preparing Queue draft',
    )
    const view = this.#reviewPickupTarget(work, cap),
      pin = sharedApply(pickupPinGet, this.#pickupTargetPins, [cap]) as PickupTargetPin
    check(
      this.#busy && pin.capturing && pin.scratch?.profile === ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
      'actual private registration scratch capture required',
    )
    return Object.freeze({
      ...view,
      scratchProfile: pin.scratch.profile,
      previousSaved: Object.freeze(
        sharedApply(pickupArrayMap, pin.scratch.slots, [
          (slot: Uint8Array) => new pickupSlotBytes(slot),
        ]) as Uint8Array[],
      ),
    })
  }
  /** The REAL443EB0 sub-operation for upcoming44D730 registration: captures
   * actor, target and three null parameters in World's one cumulative prefix.
   * This returns actual notifications, never a scheduling/registration ack.
   * Future constructor must call it only after successful native allocation. */
  capturePickupRegistrationObjects(
    cap: AuthorityOriginalNpcPickupTarget,
    draft: ScriptTransactionDraft,
  ): readonly OriginalNotificationReference[] {
    check(!this.#busy, 'native pickup capture is nonreentrant')
    const o = this.#live(draft)
    this.#busy = true
    try {
      return draft.guard(() => {
        const work = sharedApply(planningWeakGet, this.#drafts, [draft]) as Work | undefined
        check(work && work.phase === 'preparing', 'prepare actual pickup target before capture')
        return this.#capturePickupRegistration(work, cap)
      })
    } finally {
      this.#busy = false
    }
  }
  #capturePickupRegistration(
    work: Work,
    cap: AuthorityOriginalNpcPickupTarget,
  ): readonly OriginalNotificationReference[] {
    const o = this.#scope(),
      draft = work.draft
    this.#reviewPickupTarget(work, cap)
    const pin = sharedApply(pickupPinGet, this.#pickupTargetPins, [cap]) as PickupTargetPin
    check(!pin.capturing, 'registration scratch capture is nonreentrant')
    pin.scratch ??= {
      profile: ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
      slots: [
        new pickupSlotBytes(40),
        new pickupSlotBytes(40),
        new pickupSlotBytes(40),
        new pickupSlotBytes(40),
        new pickupSlotBytes(40),
      ],
    }
    pin.capturing = true
    try {
      const result = appendAuthorityOriginalNpcRunRegistrationCaptures(o.world, this, o, cap, draft)
      check(result.length === 5, 'native registration must retain all five captured slots')
      // Keep the actual private saved bytes for subsequent construction/copy
      // capture.443EB0 preserves union/padding bytes it does not overwrite.
      for (let index = 0; index < 5; index++) {
        const saved = result[index]!.saved,
          bytes = Buffer.alloc(40)
        Buffer.from(saved.rawObjectId, 'hex').copy(bytes)
        bytes.writeUInt32LE(saved.location.low, 24)
        bytes.writeUInt32LE(saved.location.high, 28)
        bytes.writeUInt32LE(saved.mapId, 32)
        Buffer.from(saved.reservedTail, 'hex').copy(bytes, 36)
        pin.scratch.slots[index] = new Uint8Array(bytes)
      }
      this.#reviewPickupTarget(work, cap)
      this.#world(draft, 'live')
      return result
    } finally {
      pin.capturing = false
    }
  }
  #targetData(target: RetainedPickupTarget): AuthorityEntity {
    const o = this.#options,
      entity = pickupLive(target.entity),
      errors: unknown[] = []
    check(o && sharedApply(planningOwnerHas, owners, [this]), 'queue owner expired')
    check(entity, 'retained Source pickup allocation expired')
    try {
      assertAuthorityRawPlanningData(target.raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      assertManagerSpatialAllocation(o.manager, target.allocation, entity as unknown as Entity)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      const registry = pickupManagerRegistry(o.manager),
        id = checkpointDescriptor(entity, 'id'),
        expected = pickupLive(target.registry),
        restore = this.#checkpointRestore,
        registration = this.#registration?.prefix,
        pair = restore?.registries ?? registration?.registries,
        transition =
          !!pair &&
          (restore
            ? (restore.beforeTarget === target && expected === pair.before) ||
              (restore.afterTarget === target && expected === pair.candidate)
            : !!registration &&
              ((registration.beforeTarget === target && expected === pair.before) ||
                (registration.afterTarget === target && expected === pair.candidate)))
      check(
        registry &&
          expected &&
          (transition ? registry === pair!.before || registry === pair!.candidate : registry === expected),
        'retained pickup exact Manager registry identity changed',
      )
      check(
        id &&
          pickupRetainedHasOwn(id, 'value') &&
          (readOwnedRegistryGenerationMetadata(registry) !== null
            ? registryMapGet(registry, id.value)
            : sharedApply(planningMapGet, registry, [id.value])) === entity,
        'retained pickup current registry membership changed',
      )
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'retained pickup independent identity closes failed')
    return entity
  }
  #observeRetainedTarget<T>(target: RetainedPickupTarget, body: () => T): T {
    this.#targetData(target)
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      result = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      this.#targetData(target)
    } catch (error) {
      if (failed) throw pickupErrors([fault, error], 'retained target supplier and identity closes failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  }
  #lineage(row: AuthorityRuntimeReferenceCandidateRow, target: RetainedPickupTarget): void {
    const old = target.lineage,
      entity = this.#targetData(target),
      r = row.row
    check(
      row.actor === entity &&
        r.active &&
        r.key === old.key &&
        r.sourceRowKey === old.sourceRowKey &&
        r.memberKey === old.memberKey &&
        r.originKind === old.originKind &&
        r.originKey === old.originKey &&
        r.rawObjectId === old.rawObjectId &&
        r.mapId === old.mapId &&
        r.typeId === old.typeId &&
        r.prototypeId === old.prototypeId &&
        r.incarnation === old.incarnation &&
        r.handle.low === target.handle.low &&
        r.handle.high === target.handle.high,
      'retained pickup Source lineage changed',
    )
  }
  #reviewRetainedTarget(target: RetainedPickupTarget): AuthorityEntity {
    const o = this.#scope(),
      entity = this.#targetData(target),
      row = this.#observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [target.handle])),
      resolved = this.#observeRetainedTarget(target, () => sharedApply(pickupResolve, o.references, [target.handle]))
    check(row && resolved?.entity === entity, 'retained pickup live handle expired')
    this.#lineage(row, target)
    return entity
  }
  #mintRetainedTarget(
    view: AuthorityOriginalNpcPickupTargetView,
    notifications: readonly OriginalNotificationReference[],
    restore?: QueueCheckpointRestore,
  ): RetainedPickupTarget {
    const o = this.#scope(),
      pair = restore?.registries
    if (restore)
      check(
        this.#checkpointRestore === restore && restore.phase === 'preparing' && pair && !restore.afterTarget,
        'only actual unpublished Source restore may remint a target',
      )
    const registry = restore ? pair!.candidate : pickupManagerRegistry(o.manager)
    check(pickupActualRegistry(registry), 'actual committed or authenticated candidate registry required')
    const entity = view.entity,
      raw = createAuthorityRawPlanningData(),
      allocation = captureManagerSpatialAllocation(o.manager, entity as unknown as Entity)
    try {
      const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
      check(
        field(entity, 'manager') === o.manager &&
          field(entity, 'map') === o.map &&
          field(entity, 'sourcePath') === view.lineage.sourcePath,
        'retained pickup identity differs from this Source world',
      )
      field(entity, 'id')
      const base = field(entity, 'base')
      field(base, 'type')
      field(base, 'prototype')
      field(entity, 'item')
      const target: RetainedPickupTarget = pickupRegistryFreeze({
        entity: new WeakRef(entity),
        handle: pickupRegistryFreeze({ ...view.handle }),
        lineage: view.lineage,
        raw,
        allocation,
        registry: new WeakRef(registry),
        notifications: pickupRegistryFreeze(
          sharedApply(pickupArrayMap, notifications, [
            (row: OriginalNotificationReference) => copyOriginalNotificationReference(row),
          ]) as OriginalNotificationReference[],
        ),
      })
      // Publish only into this PRIVATE preparation slot before self-review;
      // copied DTOs and arbitrary registry arguments have no such path.
      if (restore) restore.afterTarget = target
      this.#targetData(target)
      return target
    } catch (error) {
      if (restore) restore.afterTarget = null
      disposeManagerSpatialAllocation(o.manager, allocation)
      disposeAuthorityRawPlanningData(raw)
      throw error
    }
  }
  #disposeRetainedTarget(target: RetainedPickupTarget | null): void {
    if (target) {
      disposeManagerSpatialAllocation(this.#scope().manager, target.allocation)
      disposeAuthorityRawPlanningData(target.raw)
    }
  }
  #ownedFrames(state: OriginalQueuedRunState, target: RetainedPickupTarget | null): void {
    if (target) {
      this.#targetData(target)
      check(state.active && state.frames[0]?.goal === 15, 'private pickup operand lost its genuine active root15')
      for (let index = 0; index < state.frames.length; index++) {
        const frame = state.frames[index]!
        check(
          (frame.goal === 5 ||
            frame.goal === 6 ||
            frame.goal === 7 ||
            frame.goal === 8 ||
            frame.goal === 15 ||
            frame.goal === 16 ||
            frame.goal === 53 ||
            frame.goal === 55 ||
            frame.goal === 61) &&
            frame.objectTarget?.low === target.handle.low &&
            frame.objectTarget?.high === target.handle.high,
          'pickup frame differs from private inherited target',
        )
      }
    } else {
      check(state.frames[0]?.goal !== 15, 'numeric goal15 lacks retained Source target authority')
      for (let index = 0; index < state.frames.length; index++) {
        const frame = state.frames[index]!
        check(
          (frame.goal === 5 || frame.goal === 6 || frame.goal === 7 || frame.goal === 53 || frame.goal === 55) &&
            !pickupRetainedHasOwn(frame, 'objectTarget'),
          'Queue escaped its ordinary five-goal writer policy',
        )
      }
    }
  }
  #savedRetainedTarget(target: RetainedPickupTarget): OriginalNpcPickupSavedTarget {
    this.#reviewRetainedTarget(target)
    return savedPickupTarget({
      profile: ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
      lineage: target.lineage,
      slots: sharedApply(pickupArrayMap, target.notifications, [
        (row: OriginalNotificationReference) => row.saved,
      ]) as OriginalNotificationReference['saved'][],
    })
  }
  #restorePickupTarget(
    w: QueueCheckpointRestore,
    saved: OriginalNpcPickupSavedTarget,
    phase: 'before',
  ): RetainedPickupTarget {
    const o = this.#scope(),
      source = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
    this.#bindPickupRestoreRegistries(w, source)
    const row = readAuthorityRuntimeReferenceCandidateKey(
      source.allocations,
      o.references,
      o.manager,
      source.registry,
      saved.lineage.key,
      phase,
    )
    check(
      source.mode === 'restore' &&
        source.references === o.references &&
        row?.actor &&
        row.row.active &&
        row.row.sourceRowKey !== null,
      'saved pickup requires actual restored initial Source Item',
    )
    const oldActorHandle = sharedApply(handleFor, o.references, [o.actor]),
      oldActor = oldActorHandle ? sharedApply(pickupAllocationRow, o.references, [oldActorHandle]) : null,
      actor = oldActor
        ? readAuthorityRuntimeReferenceCandidateKey(
            source.allocations,
            o.references,
            o.manager,
            source.registry,
            oldActor.row.key,
            phase,
          )
        : null
    check(actor?.actor === o.actor, 'actual restored Queue actor required')
    const actorHandle = actor.row.handle
    const notices = sharedApply(pickupArrayMap, saved.slots, [
        (slot: OriginalNotificationReference['saved'], index: number) =>
          copyOriginalNotificationReference({
            currentHandle: index === 0 ? actorHandle : index === 1 ? row.row.handle : { low: 0, high: 0 },
            saved: slot,
          }),
      ]) as OriginalNotificationReference[],
      target = this.#mintRetainedTarget(
        { entity: row.actor, handle: row.row.handle, lineage: saved.lineage },
        notices,
        w,
      )
    try {
      this.#lineage(row, target)
      this.#assertRestoredPickupTargetRow(w, saved, target, source, phase)
      return target
    } catch (error) {
      w.afterTarget = null
      this.#disposeRetainedTarget(target)
      throw error
    }
  }
  #assertRestoredPickupTargetRow(
    w: QueueCheckpointRestore,
    saved: OriginalNpcPickupSavedTarget,
    target: RetainedPickupTarget,
    source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
    phase: 'before' | 'installed' | 'publication',
  ): void {
    const o = this.#scope(),
      row =
        phase === 'publication'
          ? this.#observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [target.handle]))
          : this.#observeRetainedTarget(target, () =>
              readAuthorityRuntimeReferenceCandidateKey(
                source.allocations,
                o.references,
                o.manager,
                source.registry,
                saved.lineage.key,
                phase,
              ),
            )
    check(row, 'restored pickup target is absent from genuine Reference candidate')
    this.#lineage(row, target)
    check(
      row.row.currentObjectId === saved.slots[1]!.rawObjectId,
      'saved target24-byte current ObjectID differs from restored allocation',
    )
    const liveActorHandle = this.#observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor])),
      liveActor = liveActorHandle
        ? this.#observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [liveActorHandle]))
        : null,
      actor =
        phase === 'publication'
          ? liveActor
          : liveActor
            ? this.#observeRetainedTarget(target, () =>
                readAuthorityRuntimeReferenceCandidateKey(
                  source.allocations,
                  o.references,
                  o.manager,
                  source.registry,
                  liveActor.row.key,
                  phase,
                ),
              )
            : null
    check(
      actor?.actor === o.actor &&
        actor.row.handle.low === target.notifications[0]!.currentHandle.low &&
        actor.row.handle.high === target.notifications[0]!.currentHandle.high &&
        actor.row.currentObjectId === saved.slots[0]!.rawObjectId,
      'saved actor24-byte current ObjectID differs from restored Queue subject',
    )
    check(
      target.notifications.length === 5 &&
        target.notifications[1]!.currentHandle.low === row.row.handle.low &&
        target.notifications[1]!.currentHandle.high === row.row.handle.high,
      'restored pickup notifications were not genuinely reminted',
    )
  }
  #assertRestoredPickupTarget(
    w: QueueCheckpointRestore,
    saved: OriginalNpcPickupSavedTarget,
    phase: 'before' | 'installed' | 'publication',
  ): void {
    const target = w.afterTarget
    check(target, 'actual restored pickup operand missing')
    const source = this.#observeRetainedTarget(target, () =>
      readAuthorityOriginalSourceRestore(w.generation, w.expected, phase),
    )
    this.#bindPickupRestoreRegistries(w, source)
    this.#assertRestoredPickupTargetRow(w, saved, target, source, phase)
  }
  /** Actual4356C0/44D3B0/44D730 constructor in the existing common owner.
   * No Host admission is enabled by exporting this trusted World endpoint. */
  requestPickupShared(target: AuthorityEntity | null, draft: ScriptTransactionDraft): 0 | 1 {
    check(this.#sharedGrant, 'pickup requires actual common Run ownership')
    if (target === null) return 0
    return this.#operation(
      draft,
      'priority-interrupt',
      work => {
        const o = this.#scope(),
          scheduler = work.scheduler
        check(scheduler, 'pickup requires actual common draft')
        scheduler.assertAgendaInterruptBoundary()
        this.#policy(work)
        check(
          readAuthorityOriginalNpcRunCombatMode(o.world, this, o, draft) === 0,
          'native combat-active pickup constructor is unsupported',
        )
        //4348E0(actor,4): genuine4B6D70 reads private005FC22C above. The
        // admitted ordinary45D790 branches are freshly proved, not generic NPC.
        const r = this.#input(work),
          flags = routeBaseFlags(o.route, draft)
        this.#emptyFlags(work)
        if ((flags & 3) !== 0 || r.life !== 'conscious') return 0
        check(o.actor.base.type === 'Npc', '4356C0 bounded native type16 producer required')
        if (readAuthorityOriginalNpcPickupCounter(o.world, this, o, draft) === 0) return 0
        const interrupted = this.#interruptUnselected(work, 3)
        if (interrupted === 0)
          check(
            !work.after.active && !work.after.process && work.cell === null,
            'priority3 refused a represented genuine header',
          )
        //44D3B0 arbitration completed BEFORE target assignment and allocation.
        this.#work(draft, 'request')
        check(!work.after.active && work.cell === null, 'pickup requires completed synchronous cleanup')
        //44D730 ordinary disabled/Base.flags1 gate BEFORE allocator/captures.
        if (
          readAuthorityOriginalNpcRunRegistrationEnabled(o.world, this, o, draft) === 0 ||
          (routeBaseFlags(o.route, draft) & 1) !== 0
        )
          return 0
        const host = this.#host(work),
          acquired = host.acquireRunSlot!(o.actor.sourcePath)
        if (acquired === null) return 0 // preserve already-completed native cleanup
        const cap = this.#preparePickupTarget(work, target),
          view = this.#reviewPickupTarget(work, cap),
          due = integer(scheduler.clock.clockNative + 5, 0, Number.MAX_SAFE_INTEGER),
          //44D730 copies the newly constructed frame BEFORE its five443EB0
          //captures. Private pending DATA is not executable until its real target
          //binding/capture prefix joins below; no Source capability comes from it.
          state = validateOriginalQueuedRunState({
            ...acquired,
            active: true,
            flags: 1,
            currentState: 0,
            frames: [
              {
                goal: 15,
                objectTarget: view.handle,
                target: { low: 0, high: 0 },
                opaque7: -1,
                blocker: null,
                rotation: -1,
                word: 0xffffffff,
                originalWord: 0xffffffff,
                runCounter: 0,
              },
            ],
            dueAnimationMs: due,
          }),
          notices = this.#capturePickupRegistration(work, cap),
          binding = this.#mintRetainedTarget(view, notices)
        work.afterTarget = binding
        check(
          work.generation < Number.MAX_SAFE_INTEGER && work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
          'fresh pickup lifetime counter differs',
        )
        work.generation++
        work.pump = Object.freeze({
          ...work.pump,
          generation: work.generation,
          activeCount: 1,
          queuedType2: 1,
          scheduled: this.#count(work.pump.scheduled),
          cancellationGeneration: null,
        })
        work.after = state
        host.goalAdded({ state, frame: state.frames[0]!, depth: 0 })
        const cell = this.#pickupAllocatedCell(work)
        const event = scheduler.schedule(cell.key, due)
        integer(event, 1, Number.MAX_SAFE_INTEGER)
        //436ED0 is VOID: event registration above owns success.436D50(flags0)
        //adds only slot4000/path0; it is not another scheduling acknowledgement.
        work.after = validateOriginalQueuedRunState({ ...work.after, flags: (work.after.flags | 0x4000) >>> 0 })
        return 1
      },
      true,
    )
  }
  /** Read the real private allocation AFTER GoalAdd. No callback/provider
   * occurs here; the earlier pre-allocation null proof is intentionally not
   * reused across the actual allocator's mutation of this same Work. */
  #pickupAllocatedCell(work: Work): OriginalAnimationCellView {
    check(
      this.#busy &&
        this.#pending === work &&
        work.phase === 'preparing' &&
        work.operation === 'request' &&
        work.scheduler &&
        work.after.active &&
        work.after.frames[0]?.goal === 15 &&
        work.afterTarget,
      'actual prepared pickup allocation required',
    )
    const cell = work.cell
    check(cell, 'real pickup allocation missing')
    return cell
  }
  #pickupRouteClose(binding: PickupRouteReadBinding): void {
    const errors: unknown[] = []
    try {
      assertAuthorityRawPlanningData(binding.raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      this.#targetData(binding.target)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    // Passive private candidate DATA proof: no host supplier/draft operation
    // or instruction charge. Changes to candidateOff, bound attachment-ID membership or pending travel/registration refuse
    // this bounded callback; GF/custom data remain outside this reservation.
    if (binding.planning)
      try {
        const engine = pickupLive(binding.engine),
          draft = pickupLive(binding.draft)
        check(engine && draft, 'pickup Route script candidate owner expired')
        sharedApply(pickupRoutePlanningAssert, engine, [binding.planning, draft])
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
    if (errors.length === 1) throw errors[0]
    if (errors.length)
      throw pickupErrors(errors, 'pickup Route independent operand, allocation and script candidate closes failed')
  }
  #pickupRouteObserve<T>(binding: PickupRouteReadBinding, body: () => T): T {
    this.#pickupRouteClose(binding)
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      value = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      this.#pickupRouteClose(binding)
    } catch (error) {
      if (failed) throw pickupErrors([fault, error], 'pickup Route supplier and independent closes failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
  #pickupRouteBinding(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ binding: PickupRouteReadBinding; work: Work }> {
    const b = sharedApply(pickupPinGet, pickupRouteReads, [permit]) as PickupRouteReadBinding | undefined,
      w = this.#pending,
      o = this.#scope(),
      c = b?.context
    check(
      b &&
        pickupLive(b.owner) === this &&
        b === this.#pickupRouteRead &&
        b.executing &&
        pickupLive(b.draft) === draft &&
        w &&
        w.token === b.work &&
        w.draft === draft &&
        w.phase === 'preparing' &&
        this.#busy &&
        !this.#checkpointRestore &&
        !this.#registration &&
        o.route === route &&
        w.afterTarget === b.target &&
        c &&
        c.state.actorId === o.actor.sourcePath &&
        c.state.frames[c.depth] === c.frame &&
        c.frame.goal === 8 &&
        c.state.currentState === (b.purpose === 'near' ? 0 : 4) &&
        c.state.frames[0]?.goal === 15 &&
        c.frame.objectTarget?.low === b.target.handle.low &&
        c.frame.objectTarget?.high === b.target.handle.high,
      'foreign, copied, revoked or wrong-callback pickup Route permit',
    )
    this.#pickupRouteClose(b)
    return { binding: b, work: w }
  }
  readPickupRouteOperand(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPickupRouteOperand {
    const { binding: b, work } = this.#pickupRouteBinding(permit, route, draft),
      o = this.#scope(),
      target = b.target,
      observed = <T>(body: () => T) => this.#pickupRouteObserve(b, body),
      row = observed(() => sharedApply(pickupAllocationRow, o.references, [target.handle])),
      resolved = observed(() => sharedApply(pickupResolve, o.references, [target.handle]))
    check(row && resolved?.entity === pickupLive(target.entity), 'pickup Route target live handle expired')
    this.#lineage(row, target)
    const actor = observed(() => sharedApply(handleFor, o.references, [o.actor]))
    check(actor, 'pickup Route actual Source mover handle required')
    const from = observed(() => draft.stationaryObjectPose(o.actor.sourcePath)),
      at = observed(() => draft.stationaryObjectPose(target.lineage.sourcePath))
    check(from.mapId === o.map.id && at.mapId === o.map.id, 'pickup Route operand left its bound map')
    check(signed(b.context.frame.opaque7) === 0, 'pickup Route only captured native radius0 is enrolled')
    this.#pickupRouteClose(b)
    return pickupRouteFreeze({
      actor,
      target: target.handle,
      from: point({ low: from.location[1], high: from.location[0] }),
      location: point({ low: at.location[1], high: at.location[0] }),
      range: 0,
      baseFlags: b.baseFlags,
    })
  }
  readPickupRouteCollisionFlags(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
  ): number {
    const { binding, work } = this.#pickupRouteBinding(permit, route, draft)
    check(binding.purpose === 'near', 'collision flags require actual425130 callback')
    return this.#pickupRouteObserve(binding, () => this.#slot400Flags(work))
  }
  reviewPickupRouteSupplier<T>(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    const { binding } = this.#pickupRouteBinding(permit, route, draft)
    return this.#pickupRouteObserve(binding, body)
  }
  #withPickupRoute<T>(
    work: Work,
    c: OriginalRunContext,
    target: RetainedPickupTarget,
    purpose: 'near' | 'plan',
    body: (permit: AuthorityOriginalNpcPickupRouteRead) => T,
  ): T {
    check(
      !this.#pickupRouteRead && this.#pending === work && work.afterTarget === target,
      'pickup Route callback is nonreentrant',
    )
    const o = this.#scope(),
      raw = createAuthorityRawPlanningData(),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      entity = this.#targetData(target),
      permit = pickupRouteFreeze({}) as AuthorityOriginalNpcPickupRouteRead,
      engine = o.scripts.engine
    let binding: PickupRouteReadBinding | undefined,
      value: T | undefined,
      failed = false,
      fault: unknown
    try {
      check(
        field(entity, 'manager') === o.manager && field(entity, 'map') === o.map,
        'pickup Route target belongs to another world',
      )
      const base = field(entity, 'base'),
        part = field(entity, 'item'),
        flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupRouteFlags)
      const scriptOff = field(entity, 'scriptOff')
      field(entity, 'terrainWading')
      readAuthorityRawPlanningPoint(raw, field(base, 'location'))
      // This same invocation recipe closes BOTH consumed LOCATION operands.
      // No physical callback runs inside an approach read; later motion has
      // its own genuine Queue/Motion participant and cannot reuse this proof.
      check(
        field(o.actor, 'manager') === o.manager && field(o.actor, 'map') === o.map,
        'pickup Route mover belongs to another world',
      )
      const moverBase = field(o.actor, 'base')
      readAuthorityRawPlanningPoint(raw, field(moverBase, 'location'))
      field(o.actor, 'scriptOff')
      field(o.actor, 'terrainWading')
      check(field(o.scripts, 'engine') === engine, 'pickup Route requires its actual Script engine DATA binding')
      const parent = field(part, 'parent')
      field(part, 'invLocation')
      if ((flags & 0x1000) !== 0 || parent !== null) missing('44DD80 selector20 authentic held target LOCATION writer')
      if ((flags & 0x400) === 0) missing('425840 genuine temporary Base.NoBlock400 setter and restoration owner')
      binding = {
        owner: new WeakRef(this),
        work: work.token,
        draft: new WeakRef(work.draft),
        context: c,
        purpose,
        target,
        raw,
        baseFlags: flags,
        permit,
        engine: new WeakRef(engine),
        planning: null,
        executing: true,
      }
      sharedApply(pickupPinSet, pickupRouteReads, [permit, binding])
      this.#pickupRouteRead = binding
      this.#pickupRouteBinding(permit, o.route, work.draft)
      // One genuine effective-Off read at admission, including earlier nested
      // Script writes. Repeated closes use the sanctioned passive proof below,
      // not a charged objectIsOff call or cached permission from a prior tick.
      binding.planning = sharedApply(pickupRoutePlanningCapture, engine, [work.draft]).proof
      this.#pickupRouteClose(binding)
      const off = this.#pickupRouteObserve(binding, () => work.draft.objectIsOff(target.lineage.sourcePath))
      if ((flags & 3) !== 0 || scriptOff === true || off !== false)
        missing('pickup Route visible loose NoBlock target: Off/Destroyed domain is not enrolled')
      value = this.#pickupRouteObserve(binding, () => body(permit))
    } catch (error) {
      failed = true
      fault = error
    } finally {
      // No proof/review remains live after the callback, including an initial
      // refusal or thrown undefined. Attempt each private cleanup independently.
      const errors: unknown[] = []
      if (binding) {
        binding.executing = false
        if (this.#pickupRouteRead === binding) this.#pickupRouteRead = null
        try {
          sharedApply(pickupPinDelete, pickupRouteReads, [permit])
        } catch (error) {
          pickupErrorAppend(errors, error)
        }
        if (binding.planning)
          try {
            sharedApply(pickupRoutePlanningRelease, engine, [binding.planning])
          } catch (error) {
            pickupErrorAppend(errors, error)
          }
        binding.planning = null
      }
      try {
        disposeAuthorityRawPlanningData(raw)
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      if (errors.length) {
        if (failed) {
          const all: unknown[] = []
          pickupErrorAppend(all, fault)
          for (let index = 0; index < errors.length; index++) pickupErrorAppend(all, errors[index])
          throw pickupErrors(all, 'pickup Route body and independent private cleanup failed')
        }
        if (errors.length === 1) throw errors[0]
        throw pickupErrors(errors, 'pickup Route independent private cleanup failed')
      }
    }
    if (failed) throw fault
    return value as T
  }
  #planPickupRoute(work: Work, c: OriginalRunContext, permit: AuthorityOriginalNpcPickupRouteRead): 0 | 1 {
    const o = this.#scope(),
      observed = <T>(body: () => T) => this.reviewPickupRouteSupplier(permit, o.route, work.draft, body),
      v = this.readPickupRouteOperand(permit, o.route, work.draft)
    check(observed(() => this.#policy(work)).mode === 0, '427990 only owned ordinary native mode0 is enrolled')
    c.state.path.ownerDepth = c.depth
    if ((v.baseFlags & 3) !== 0) return 0
    const maximum = observed(() => this.#routeLimit(c, v.from, v.location))
    c.frame.target = point(v.location)
    // Actual loose Item types5..14 and literal radius0 avoid427990's special
    // temporary Off2/decrement and range retry branches. Initial is exactly0,
    // including when the constructor set slot4000.
    const flags = observed(() => this.#pathFlags(work, 0, 1))
    let count = 0
    if (flags !== null) {
      const result = observed(() => this.#findRoute(work, v.from, v.location, flags, maximum))
      count = integer(result.count, 0, 8)
      check(
        Array.isArray(result.writtenDirections) && result.writtenDirections.length <= c.state.path.capacity,
        '427990 output exceeds actual native buffer',
      )
      for (let index = 0; index < result.writtenDirections.length; index++)
        c.state.path.directions[index] = integer(result.writtenDirections[index], 0, 7)
    }
    c.state.path.count = count
    c.state.path.from = point(v.from)
    c.state.path.target = point(v.location)
    if (count > 0) {
      c.state.path.index = 0
      c.state.path.flags = (c.state.path.flags & 0xfffffffc) >>> 0
      return 1
    }
    // Exact40DA20 is type14f==15. This genuine Source producer is16, so
    //4B7C90's existing owned inactive-accounting return is reached on failure.
    const facts = observed(() => routeRunFacts(o.route, work.draft))
    check(facts.type === 16, '427990 failed path requires genuine Source NPC16')
    observed(() => this.#account(work, 'stop', 0))
    return 0
  }
  /** Once-only genuine Server startup enrollment, after existing Equipment
   * roles have joined. A caller's callback or similar tuple grants nothing. */
  bindPickupEquipment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected): void {
    check(
      !this.#pickupEquipment &&
        !this.#pending &&
        !this.#busy &&
        !this.#registration &&
        !this.#checkpointRestore &&
        this.#state &&
        this.#sharedGrant,
      'fresh quiescent actual pickup Equipment binding required',
    )
    const actual = this.#equipmentOwner(owner, expected)
    this.#pickupEquipment = { owner: new EquipmentWeakRef(owner), expected: actual }
  }
  #pickupEffectBinding(
    permit: AuthorityOriginalNpcPickupEffect,
    owner: AuthorityOriginalNpcEquipment,
    draft: ScriptTransactionDraft,
  ): PickupEffectBinding {
    const b = sharedApply(pickupPinGet, pickupEffects, [permit]) as PickupEffectBinding | undefined,
      w = this.#pending,
      enrollment = this.#pickupEquipment
    check(
      b &&
        b.executing &&
        this.#pickupEffectRead === b &&
        pickupLive(b.owner) === this &&
        enrollment &&
        pickupLive(enrollment.owner) === owner &&
        pickupLive(b.equipment) === owner &&
        w &&
        w.token === b.work &&
        w.draft === draft &&
        pickupLive(b.draft) === draft &&
        w.phase === 'preparing' &&
        w.operation === 'step' &&
        this.#busy &&
        w.pickupEffect === b.record &&
        w.afterTarget === b.target,
      'foreign, copied, expired or different-invocation pickup effect',
    )
    check(
      b.context.state.actorId === this.#scope().actor.sourcePath &&
        b.context.state.active &&
        (b.context.state.flags & 3) === 1 &&
        b.context.state.frames[0]?.goal === 15 &&
        b.context.frame.goal === 16 &&
        b.context.depth > 0 &&
        b.context.state.frames[b.context.depth] === b.context.frame &&
        b.context.state.currentState === 0 &&
        b.context.state.process?.origin === 'event' &&
        b.context.state.process.phase === 'callback',
      'actual event-owned goal16:0 effect required',
    )
    return b
  }
  #closePickupEffect(b: PickupEffectBinding): void {
    const failures: unknown[] = []
    try {
      assertAuthorityRawPlanningData(b.raw)
    } catch (error) {
      pickupErrorAppend(failures, error)
    }
    try {
      this.#targetData(b.target)
    } catch (error) {
      pickupErrorAppend(failures, error)
    }
    try {
      const engine = pickupLive(b.engine),
        draft = pickupLive(b.draft)
      check(engine && draft && b.planning, 'pickup effect no-hooks planning scope expired')
      sharedApply(pickupRoutePlanningAssert, engine, [b.planning, draft])
    } catch (error) {
      pickupErrorAppend(failures, error)
    }
    if (failures.length === 1) throw failures[0]
    if (failures.length) throw pickupErrors(failures, 'pickup effect independent raw and target closes failed')
  }
  #observePickupEffect<T>(b: PickupEffectBinding, body: () => T): T {
    this.#closePickupEffect(b)
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      result = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      this.#closePickupEffect(b)
    } catch (error) {
      if (failed) throw pickupErrors([fault, error], 'pickup effect provider and independent closes failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  }
  readPickupEffectOperand(
    owner: AuthorityOriginalNpcEquipment,
    permit: AuthorityOriginalNpcPickupEffect,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPickupEffectOperand {
    const b = this.#pickupEffectBinding(permit, owner, draft),
      o = this.#scope()
    this.#closePickupEffect(b)
    const item = this.#targetData(b.target),
      registry = pickupLive(b.target.registry)
    check(registry, 'pickup effect committed registry expired')
    return pickupRegistryFreeze({
      actor: o.actor,
      item,
      actorId: o.actor.sourcePath,
      itemId: b.target.lineage.sourcePath,
      registry,
    })
  }
  reviewPickupEffectSupplier<T>(
    owner: AuthorityOriginalNpcEquipment,
    permit: AuthorityOriginalNpcPickupEffect,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    const b = this.#pickupEffectBinding(permit, owner, draft)
    check(typeof body === 'function', 'synchronous pickup effect supplier required')
    return this.#observePickupEffect(b, body)
  }
  /** Only the real Equipment owner can mint this completion token, while its
   * private insertion proof is still inserted and CheckWield has been read. */
  notifyPickupInsertion(
    owner: AuthorityOriginalNpcEquipment,
    expected: AuthorityOriginalNpcEquipmentExpected,
    permit: AuthorityOriginalNpcPickupEffect,
    completion: AuthorityOriginalNpcEquipmentPickupCompletion,
    draft: ScriptTransactionDraft,
  ): void {
    const b = this.#pickupEffectBinding(permit, owner, draft),
      enrollment = this.#pickupEquipment!,
      record = b.record
    check(
      expected.root === enrollment.expected.root &&
        expected.actor === enrollment.expected.actor &&
        expected.metadata === enrollment.expected.metadata &&
        !record.notified,
      'pickup completion owner changed or repeated',
    )
    const actual = this.#observePickupEffect(b, () =>
        equipmentPickupCompletion(owner, expected, this, permit, completion, draft),
      ),
      item = this.#targetData(b.target)
    check(
      actual.actor === this.#scope().actor && actual.item === item,
      'pickup completion lost the exact current actor/item',
    )
    const location = integer(actual.location, 0, 0x7fffffff)
    // This is OriginalQueuedRun's actual callback copy, not the older Work
    // boundary that its returned state will replace after the leaf returns.
    b.context.state.flags = (b.context.state.flags | 0x80) >>> 0
    record.notified = true
    record.location = location
    this.#closePickupEffect(b)
  }
  #pickupEffect(work: Work, c: OriginalRunContext, target: RetainedPickupTarget): 0 | 1 {
    check(
      !this.#pickupEffectRead &&
        !work.pickupEffect &&
        work.operation === 'step' &&
        work.scheduler &&
        c.frame.goal === 16 &&
        c.state.currentState === 0 &&
        c.state.process?.origin === 'event' &&
        c.state.process.phase === 'callback',
      'actual single goal16:0 event callback required',
    )
    const o = this.#scope(),
      raw = createAuthorityRawPlanningData()
    let binding: PickupEffectBinding | null = null,
      failed = false,
      fault: unknown
    try {
      const item = this.#targetData(target),
        field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
        actorBase = field(o.actor, 'base'),
        base = field(item, 'base'),
        part = field(item, 'item')
      field(o.actor, 'manager')
      field(o.actor, 'map')
      field(o.actor, 'id')
      field(o.actor, 'sourcePath')
      readAuthorityRawPlanningPoint(raw, field(actorBase, 'location'))
      const flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupRouteFlags)
      field(item, 'scriptOff')
      field(part, 'parent')
      field(part, 'invLocation')
      readAuthorityRawPlanningPoint(raw, field(base, 'location'))
      const enrollment = this.#pickupEquipment,
        owner = enrollment && pickupLive(enrollment.owner)
      check(enrollment && owner, 'actual Source Equipment pickup owner is not enrolled')
      const engine = o.scripts.engine
      check(field(o.scripts, 'engine') === engine, 'actual pickup effect Script engine DATA required')
      const permit = pickupRegistryFreeze({}) as AuthorityOriginalNpcPickupEffect,
        record: PickupEffectRecord = {
          owner: new EquipmentWeakRef(owner),
          item: new WeakRef(item),
          itemId: target.lineage.sourcePath,
          actorId: o.actor.sourcePath,
          registry: new WeakRef(pickupLive(target.registry)!),
          beforeFlags: c.state.flags,
          nativeReturn: null,
          notified: false,
          location: null,
        },
        b: PickupEffectBinding = {
          owner: new WeakRef(this),
          equipment: new EquipmentWeakRef(owner),
          work: work.token,
          draft: new WeakRef(work.draft),
          context: c,
          target,
          record,
          raw,
          permit,
          engine: new WeakRef(engine),
          planning: null,
          executing: true,
        }
      work.pickupEffect = record
      binding = b
      this.#pickupEffectRead = b
      sharedApply(pickupPinSet, pickupEffects, [permit, b])
      // This first effect role is explicitly NO-HOOKS. Its exact Off/bound-ID/
      // pending travel/registration stamp may stay fixed, while native decay
      // timers and Social CheckWield legitimately change outside that stamp.
      // Root's actual hook dispatcher separately refuses every reached hook.
      b.planning = sharedApply(pickupRoutePlanningCapture, engine, [work.draft]).proof
      this.#closePickupEffect(b)
      const off = this.#observePickupEffect(b, () => work.draft.objectIsOff(target.lineage.sourcePath))
      check(typeof off === 'boolean', 'genuine effective pickup Off boolean required')
      // Original field13 includes the authoritative current Script overlay.
      // Candidate Off has precedence over a stored/earlier overlay, including
      // false clearing an original stored Off bit. Nothing reaches counter,
      // cost or transfer on this exact42A9B0 early return.
      const effectiveFlags = ((flags & ~2) | (off ? 2 : 0)) >>> 0
      if ((effectiveFlags & 3) !== 0) {
        work.pickupEffect = null
        return 0
      }
      const returned = this.#observePickupEffect(b, () =>
        equipmentPickupExecute(owner, enrollment.expected, this, permit, work.draft),
      )
      check(returned === 0 || returned === 1, 'actual native pickup effect return required')
      record.nativeReturn = returned
      check(
        record.notified === (returned === 1) &&
          c.state.flags === (record.beforeFlags | (record.notified ? 0x80 : 0)) >>> 0,
        'native pickup result/completion/actual callback flags differ',
      )
      return returned
    } catch (error) {
      failed = true
      fault = error
      throw error
    } finally {
      const errors: unknown[] = []
      if (binding) {
        binding.executing = false
        if (this.#pickupEffectRead === binding) this.#pickupEffectRead = null
        try {
          sharedApply(pickupPinDelete, pickupEffects, [binding.permit])
        } catch (error) {
          pickupErrorAppend(errors, error)
        }
        if (binding.planning)
          try {
            const engine = pickupLive(binding.engine)
            check(engine, 'pickup effect Script owner expired at release')
            sharedApply(pickupRoutePlanningRelease, engine, [binding.planning])
          } catch (error) {
            pickupErrorAppend(errors, error)
          }
        binding.planning = null
      }
      try {
        disposeAuthorityRawPlanningData(raw)
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      if (errors.length) {
        if (failed) {
          const all: unknown[] = []
          pickupErrorAppend(all, fault)
          for (let index = 0; index < errors.length; index++) pickupErrorAppend(all, errors[index])
          throw pickupErrors(all, 'pickup effect body and independent private cleanup failed')
        }
        if (errors.length === 1) throw errors[0]
        throw pickupErrors(errors, 'pickup effect independent private cleanup failed')
      }
    }
  }
  #reviewPickupEffect(work: Work): void {
    const e = work.pickupEffect
    if (!e) return
    const owner = this.#pickupEquipment,
      item = work.afterTarget && this.#targetData(work.afterTarget),
      registry = work.afterTarget && pickupLive(work.afterTarget.registry)
    check(
      !this.#pickupEffectRead &&
        work.operation === 'step' &&
        work.scheduler &&
        owner &&
        pickupLive(owner.owner) === pickupLive(e.owner) &&
        pickupLive(e.item) === item &&
        pickupLive(e.registry) === registry &&
        registry === this.#scope().manager.entities &&
        e.actorId === this.#scope().actor.sourcePath &&
        e.itemId === work.afterTarget?.lineage.sourcePath,
      'sealed pickup effect retained owner/target/registry differs',
    )
    check(
      (e.nativeReturn === 0 || e.nativeReturn === 1) &&
        e.notified === (e.nativeReturn === 1) &&
        (e.notified ? e.location !== null : e.location === null) &&
        work.after.flags === (e.beforeFlags | (e.notified ? 0x80 : 0)) >>> 0 &&
        work.after.frames.at(-1)?.goal === 16 &&
        work.after.currentState === 0 &&
        work.after.process?.phase === 'control',
      'pickup effect result lost its exact callback/control boundary',
    )
  }
  isPickupEffect(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    const w = this.#pending
    return (
      !!w &&
      w.draft === draft &&
      w.phase === 'sealed' &&
      w.operation === 'step' &&
      w.pickupEffect !== null &&
      w.pickupEffectReceipt === prepared
    )
  }
  readPickupEffect(
    prepared: PreparedAuthorityOriginalNpcRunQueue,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPickupEffectFinalized {
    const w = this.#pending
    check(
      w &&
        w.draft === draft &&
        w.phase === 'sealed' &&
        w.operation === 'step' &&
        w.pickupEffect !== null &&
        w.pickupEffectReceipt === prepared,
      'actual sealed pickup effect receipt required',
    )
    this.#reviewPickupEffect(w)
    const e = w.pickupEffect!,
      item = this.#targetData(w.afterTarget!),
      registry = pickupLive(e.registry)
    check(registry, 'sealed pickup registry expired')
    return pickupRegistryFreeze({
      actor: this.#scope().actor,
      item,
      actorId: e.actorId,
      itemId: e.itemId,
      registry,
      nativeReturn: e.nativeReturn!,
      notified: e.notified,
      location: e.location,
    })
  }
  #pickupHost(work: Work): NonNullable<OriginalQueuedRunHost['pickup']> {
    const o = this.#scope(),
      current = (c: OriginalRunContext, review = true): RetainedPickupTarget => {
        const target = work.afterTarget
        check(
          target &&
            this.#pending === work &&
            work.phase === 'preparing' &&
            this.#busy &&
            c.state.actorId === o.actor.sourcePath &&
            c.state.frames[c.depth] === c.frame &&
            c.state.frames[0]?.goal === 15 &&
            c.frame.objectTarget?.low === target.handle.low &&
            c.frame.objectTarget?.high === target.handle.high,
          'pickup callback requires its actual retained common frame',
        )
        if (review) this.#reviewRetainedTarget(target)
        return target
      }
    return {
      resolveArguments: (c, row) => {
        const target = current(c),
          argument = (selector: number): import('./OriginalQueuedRun').OriginalRunPickupArgument => {
            if (selector < 0) return Object.freeze({ kind: 'unused' })
            if (selector === 0) {
              const handle = this.#observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor]))
              check(handle, 'actual Source Queue subject required')
              return Object.freeze({ kind: 'object', value: handle })
            }
            if (selector === 1) return Object.freeze({ kind: 'object', value: target.handle })
            if (selector === 33) return Object.freeze({ kind: 'location', value: Object.freeze({ low: 0, high: 0 }) })
            if (selector === 32) {
              const view = this.#observeRetainedTarget(target, () =>
                sharedApply(pickupItemView, o.ownership, [target.lineage.sourcePath, work.draft]),
              )
              check(
                view && view.entity === pickupLive(target.entity) && !view.destroyed,
                'current initial Source Item required',
              )
              if (view.parent !== null) missing('44DD80 selector20 authentic held target LOCATION writer')
              const pose = work.draft.stationaryObjectPose(target.lineage.sourcePath)
              check(pose.mapId === o.map.id, 'pickup target left bound map')
              return Object.freeze({
                kind: 'location',
                value: point({ low: pose.location[1], high: pose.location[0] }),
              })
            }
            return missing('44DD80 reached selector' + selector.toString(16))
          }
        return Object.freeze({ first: argument(row.firstSelector), second: argument(row.secondSelector) })
      },
      targetLocation: (c, handle) => {
        const target = current(c)
        check(handle.low === target.handle.low && handle.high === target.handle.high, 'foreign4254C0 target')
        const pose = work.draft.stationaryObjectPose(target.lineage.sourcePath)
        check(pose.mapId === o.map.id, 'pickup target left bound map')
        return point({ low: pose.location[1], high: pose.location[0] })
      },
      nearObject: c => {
        const target = current(c, false)
        return this.#withPickupRoute(work, c, target, 'near', permit => routePickupNear(o.route, permit, work.draft))
      },
      planObjectRoute: c => {
        const target = current(c, false)
        return this.#withPickupRoute(work, c, target, 'plan', permit => this.#planPickupRoute(work, c, permit))
      },
      pickupEffect: c => this.#pickupEffect(work, c, current(c)),
      pickupFinalize: c => {
        current(c)
        check(c.frame.goal === 16 && c.state.currentState === 1, 'actual16:1 finalStanding callback required')
        return this.#physical(work, c, '0042BD40')
      },
      isControlledSlotActor: c => {
        const target = current(c),
          actor = this.#observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor])),
          controlled = this.#observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.player]))
        check(actor && controlled, 'actual controlled handle predicate required')
        return Number(actor.low === controlled.low && actor.high === controlled.high)
      },
      debitPop4: c => {
        current(c)
        check(
          c.frame.goal === 61 && c.state.currentState === 9 && c.state.process?.phase === 'callback',
          'actual61:9 cost4 callback required',
        )
        return this.#account(work, 'debit', 4)
      },
    }
  }

  /** Continue ONLY the actual4356C0 entry after this draft's genuine
   * maintenance notification or earlier movement request. The existing Work,
   * common scheduler, cell, counters and effects remain its authority. Public
   * interrupt/step entries retain the ordinary one-boundary rule. */
  #pickupRequestWork(draft: ScriptTransactionDraft): Work {
    const old = this.#drafts.get(draft)
    check(!old?.pickupRequest, 'one actual pickup constructor per genuine draft required')
    if (!old || old.operation === 'read') {
      const work = this.#work(draft, 'priority-interrupt')
      work.pickupRequest = true
      return work
    }
    this.#live(draft)
    check(
      this.#busy &&
        this.#pending === old &&
        old.phase === 'preparing' &&
        (old.operation === 'equipment-flags' || old.operation === 'request'),
      'pickup continuation requires genuine same-draft maintenance or request Work',
    )
    check(
      this.#sharedGrant &&
        !old.after.process &&
        !old.cleanup &&
        !old.cleanupComplete &&
        sharedApply(planningSetSize, old.steps, []) === 0 &&
        !old.pickupEffect,
      'pickup continuation cannot adopt a physical callback or earlier cleanup',
    )
    if (old.equipment) this.#reviewEquipment(old)
    if (old.operation === 'equipment-flags') {
      check(
        old.after === old.equipment!.notified && !old.scheduler && old.budget === old.beforeBudget,
        'passive equipment prefix changed before pickup',
      )
      const o = this.#scope(),
        scheduler = readAuthorityOriginalNpcRunSchedulerWork(o.world, this, o, draft, this.#sharedGrant)
      check(scheduler, 'bound Queue requires actual common pickup draft adapter')
      old.scheduler = scheduler
      old.budget = { ...old.beforeBudget }
    } else check(old.scheduler, 'earlier genuine request lost its common draft adapter')
    old.operation = 'priority-interrupt'
    old.pickupRequest = true
    return old
  }

  #work(draft: ScriptTransactionDraft, operation: Work['operation']): Work {
    this.#live(draft)
    const old = this.#drafts.get(draft)
    if (old) {
      check(this.#pending === old && old.phase === 'preparing', 'another native queue transaction is outstanding')
      if (operation === 'read') return old
      const equipmentRequest = old.operation === 'equipment-flags' && operation === 'request',
        afterCleanup =
          old.operation === 'priority-interrupt' &&
          operation === 'request' &&
          !old.after.active &&
          !old.after.process &&
          old.cell === null &&
          (!old.cleanup || old.cleanupComplete)
      check(
        old.operation === 'read' ||
          equipmentRequest ||
          afterCleanup ||
          (operation === 'request' && old.operation === 'request') ||
          (operation === 'equipment-flags' && old.operation === 'equipment-flags') ||
          (operation === 'inventory-flags' && old.operation === 'inventory-flags'),
        'one native boundary per draft; only repeated request retargets or completed synchronous cleanup may compose',
      )
      if (old.operation === 'read' || equipmentRequest || afterCleanup) {
        // A8570's live-slot notification precedes ACDB0's first real request.
        // Preserve that exact metadata prefix; step/interrupt remain refused.
        if (equipmentRequest) {
          this.#reviewEquipment(old)
          check(old.after === old.equipment!.notified, 'equipment notification prefix changed before request')
        }
        const o = this.#scope(),
          passive = operation === 'equipment-flags' || operation === 'inventory-flags',
          scheduler =
            !passive && this.#sharedGrant
              ? readAuthorityOriginalNpcRunSchedulerWork(o.world, this, o, draft, this.#sharedGrant)
              : null
        check(passive || !this.#sharedGrant || scheduler, 'bound Queue requires actual common draft adapter')
        old.scheduler = scheduler
        old.budget = passive ? old.beforeBudget : { ...old.beforeBudget }
        old.operation = operation
      }
      return old
    }
    check(!this.#pending, 'another native queue transaction is outstanding')
    const before = this.#state!,
      token = Object.freeze({}),
      o = this.#scope(),
      passive = operation === 'read' || operation === 'equipment-flags' || operation === 'inventory-flags',
      scheduler =
        !passive && this.#sharedGrant
          ? readAuthorityOriginalNpcRunSchedulerWork(o.world, this, o, draft, this.#sharedGrant)
          : null
    check(passive || !this.#sharedGrant || scheduler, 'bound Queue requires actual common draft adapter')
    const work: Work = {
      token,
      draft,
      before,
      after: before,
      beforeBudget: this.#budget,
      budget: passive ? this.#budget : { ...this.#budget },
      beforePartial: this.#partial,
      partial: this.#partial,
      beforeGeneration: this.#slotGeneration,
      generation: this.#slotGeneration,
      beforePump: this.#pump,
      pump: this.#pump,
      scheduler,
      beforeCell: this.#sharedCell,
      cell: this.#sharedCell,
      pickupTargets: new Set(),
      beforeTarget: this.#retainedTarget,
      afterTarget: this.#retainedTarget,
      steps: new Set(),
      phase: 'preparing',
      receiptApplied: false,
      started: false,
      operation,
      pickupRequest: false,
      result: undefined,
      equipment: null,
      equipmentReceipt: null,
      inventory: null,
      inventoryReceipt: null,
      controlReceipt: null,
      pickupEffect: null,
      pickupEffectReceipt: null,
      cleanup: null,
      cleanupComplete: false,
    }
    this.#pending = work
    this.#drafts.set(draft, work)
    try {
      draft.enlist(AuthorityOriginalNpcRunQueue.#receipt(new WeakRef(this), token, false))
    } catch (error) {
      this.#release(work)
      throw error
    }
    return work
  }
  #operation<T>(
    draft: ScriptTransactionDraft,
    operation: Exclude<Work['operation'], 'read' | 'equipment-flags' | 'inventory-flags'>,
    action: (work: Work) => T,
    pickupRequest = false,
  ): T {
    check(!this.#busy, 'native Queue operation is nonreentrant')
    this.#live(draft)
    this.#busy = true
    try {
      return draft.guard(() => {
        check(
          !pickupRequest || operation === 'priority-interrupt',
          'actual pickup continuation requires its priority3 constructor entry',
        )
        const work = pickupRequest ? this.#pickupRequestWork(draft) : this.#work(draft, operation),
          before = {
            after: work.after,
            pump: work.pump,
            generation: work.generation,
            budget: { ...work.budget },
            partial: work.partial,
            result: work.result,
            cell: work.cell,
            target: work.afterTarget,
            effect: work.pickupEffect,
          },
          budgetCheckpoint = work.scheduler?.checkpointSearchBudget()
        try {
          const result = sync(action(work))
          this.#stageScratch(work)
          this.#world(draft, 'live')
          check(this.#pending === work && work.phase === 'preparing', 'queue candidate changed during callback')
          this.#reviewPump(work.after, work.pump, work.generation)
          if (budgetCheckpoint) work.scheduler!.releaseSearchBudgetCheckpoint(budgetCheckpoint)
          work.result = result
          return result
        } catch (error) {
          // A reached callback may throw AFTER dequeue/counter preparation. Restore
          // the private candidate prefix before Engine discards actual enlisted
          // participants; never replace the original fault with a false pump proof.
          work.after = before.after
          work.pump = before.pump
          work.generation = before.generation
          work.budget = before.budget
          work.partial = before.partial
          work.result = before.result
          work.cell = before.cell
          if (work.afterTarget !== before.target && work.afterTarget !== work.beforeTarget)
            this.#disposeRetainedTarget(work.afterTarget)
          work.afterTarget = before.target
          work.pickupEffect = before.effect
          if (budgetCheckpoint) work.scheduler!.rewindSearchBudget(budgetCheckpoint)
          throw error
        }
      })
    } finally {
      this.#callback = null
      this.#busy = false
    }
  }
  #stageScratch(work: Work): void {
    if (work.scheduler && work.cell)
      work.scheduler.stageScratch(work.cell.key, {
        path: work.after.path,
        extraTarget: work.after.extraTarget,
        frameIntervalMs: work.after.frameIntervalMs,
      })
  }
  #request(
    work: Work,
    target: OriginalRunNativePoint,
    opaque7: number,
    animationMs: number,
    kind: 'run' | 'move-near' = 'run',
  ): boolean {
    const accepted = work.scheduler
      ? work.scheduler.clock.clockNative
      : integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
    if (work.scheduler && work.after.active) {
      check(work.cell, 'active Run lost common allocation')
      const c = work.scheduler.cell(work.cell.key)
      check(
        c.slot === work.cell.slot &&
          c.generation === work.cell.generation &&
          c.allocationSerial === work.cell.allocationSerial &&
          c.lane === 'run' &&
          c.subject === work.after.actorId,
        'retarget common allocation differs',
      )
    }
    const result = (kind === 'move-near' ? requestOriginalQueuedMoveNear : requestOriginalQueuedRun)(
      work.after,
      point(target),
      signed(opaque7),
      accepted,
      this.#host(work, kind),
    )
    if (result.accepted && !work.after.active) {
      check(work.generation < Number.MAX_SAFE_INTEGER, 'native slot generation exhausted')
      work.generation++
      check(
        work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
        'fresh Queue request still owns a prior event/slot',
      )
      work.pump = Object.freeze({
        ...work.pump,
        generation: work.generation,
        activeCount: 1,
        queuedType2: 1,
        scheduled: this.#count(work.pump.scheduled),
        cancellationGeneration: null,
      })
      if (work.scheduler) {
        check(work.cell, 'common Run allocation missing')
        work.scheduler.schedule(work.cell.key, result.state.dueAnimationMs)
      }
    }
    work.after = result.state
    return result.accepted
  }
  request(
    target: OriginalRunNativePoint,
    opaque7: number,
    animationMs: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    check(!this.#sharedGrant, 'bound Queue requires genuine shared request')
    return this.#operation(draft, 'request', work => this.#request(work, target, opaque7, animationMs))
  }
  requestShared(target: OriginalRunNativePoint, opaque7: number, draft: ScriptTransactionDraft): boolean {
    check(this.#sharedGrant, 'Queue common scheduler not bound')
    return this.#operation(draft, 'request', work => {
      check(work.scheduler, 'shared Run draft absent')
      return this.#request(work, target, opaque7, work.scheduler.clock.clockNative)
    })
  }
  /**4341C0 on the genuine current Source actor. Native goal7 does not enable
   * running; compatible7/55 retargets retain root/opaque/history and deadline. */
  requestMoveNearShared(target: OriginalRunNativePoint, opaque7: 1 | 3, draft: ScriptTransactionDraft): boolean {
    check(this.#sharedGrant, 'goal7 requires the genuine common Queue owner')
    check(opaque7 === 1 || opaque7 === 3, 'actual recurring standpoint/waypoint operand required')
    return this.#operation(draft, 'request', work => {
      check(work.scheduler, 'shared goal7 draft absent')
      return this.#request(work, target, opaque7, work.scheduler.clock.clockNative, 'move-near')
    })
  }
  interrupt(animationMs: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, 'interrupt', work => {
      const scheduler = work.scheduler,
        accepted = scheduler ? scheduler.clock.clockNative : integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
      if (scheduler && work.after.active) {
        const cell = work.cell
        check(cell, 'active Run lost common allocation')
        const actual = scheduler.cell(cell.key)
        check(
          actual.key === cell.key &&
            actual.slot === cell.slot &&
            actual.generation === cell.generation &&
            actual.allocationSerial === cell.allocationSerial &&
            actual.lane === 'run' &&
            actual.subject === work.after.actorId,
          'Run interrupt allocation generation differs',
        )
        const selected = scheduler.selected()
        if (selected?.key === cell.key) {
          check(
            selected.continuation &&
              selected.lane === 'run' &&
              selected.subject === work.after.actorId &&
              selected.dueNative === (work.after.process?.eventMs ?? work.after.dueAnimationMs),
            'actual Run interrupt in-flight event required',
          )
          // Current native work observes termination at its existing boundary.
          // Retain the selected event, process clock/budget and local dequeue count.
          this.#input(work)
          this.#policy(work)
          work.after = Object.freeze({ ...work.after, flags: (work.after.flags | 2) >>> 0 })
          return
        }
      }
      const before = work.after.process
      work.after = interruptOriginalQueuedRun(work.after, accepted, this.#host(work))
      if (scheduler && before?.origin !== 'external' && work.after.process?.origin === 'external')
        scheduler.reserveExternalCleanup()
    })
  }
  /** Exact unselected44E2C0 prerequisite for the existing five-goal Source
   * payload. Every admitted native current header is priority2/header8=0
   * (accepted retail5/6/7/53/55); priority0/1 ordinarily refuses without marking.
   * Actual Core must be between pumps, as it is before recurring HB. This is
   * deliberately NOT the selected-slot mark2/multiple-payload constructor.
   * All cancellation/cleanup/free effects remain in this one genuine draft. */
  interruptUnselectedShared(priority: number, draft: ScriptTransactionDraft): 0 | 1 {
    check(this.#sharedGrant, 'synchronous interruption requires actual common Queue ownership')
    integer(priority, 0, 6)
    return this.#operation(draft, 'priority-interrupt', work => this.#interruptUnselected(work, priority))
  }
  #interruptUnselected(work: Work, priority: number): 0 | 1 {
    const scheduler = work.scheduler
    check(scheduler, 'actual common interruption draft required')
    scheduler.assertAgendaInterruptBoundary()
    this.#input(work)
    this.#policy(work)
    if (!work.after.active) {
      check(!work.after.process && work.cell === null, 'inactive interruption retained a common payload')
      return 0
    }
    check(
      !work.after.process && work.cell && work.after.frames.length > 0,
      'synchronous interruption needs an unselected quiescent payload',
    )
    const cell = work.cell,
      actual = scheduler.cell(cell.key)
    check(
      actual.key === cell.key &&
        actual.slot === cell.slot &&
        actual.generation === cell.generation &&
        actual.allocationSerial === cell.allocationSerial &&
        actual.lane === 'run' &&
        actual.subject === work.after.actorId,
      'synchronous interruption allocation generation differs',
    )
    // Exact current headers, not root233D0 priority or generic actor type.
    this.#ownedFrames(work.after, work.afterTarget)
    const current = work.after.frames.at(-1)!.goal,
      headerPriority = current === 15 || current === 16 ? 3 : 2
    if (priority < headerPriority) return 0
    check(!work.cleanup && work.steps.size === 0, 'one synchronous cleanup chain per genuine draft required')
    work.cleanup = Object.freeze({ token: Object.freeze({}), depth: work.after.frames.length })
    work.cleanupComplete = false
    work.after = interruptOriginalQueuedRun(work.after, scheduler.clock.clockNative, this.#host(work))
    // cancel, at most8 reverse frame rows (including empty rows), transition
    // to finish, and free. The bound is structural, never a raised game cap.
    for (let count = 0; work.after.process !== null; count++) {
      check(
        count < work.cleanup.depth + 3 &&
          work.after.process.origin === 'external' &&
          ['cancel-events', 'reverse-cleanup', 'finish'].includes(work.after.process.phase),
        'synchronous interruption escaped native reverse cleanup',
      )
      this.#step(work, scheduler.clock.clockNative, 'current')
    }
    check(
      !work.after.active && work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
      'synchronous native free did not finish',
    )
    this.#stageScratch(work)
    scheduler.release(cell.key)
    work.cell = null
    work.cleanupComplete = true
    scheduler.assertAgendaInterruptBoundary()
    return 1
  }

  #step(
    work: Work,
    animationMs: number,
    scheduleBase: 'current' | 'previous-event',
  ): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    const accepted = integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
    this.#reviewPump(work.after, work.pump, work.generation)
    if (work.after.active && !work.after.process && work.after.dueAnimationMs <= accepted) {
      check(work.pump.queuedType2 === 1, 'due Queue event was not retained')
      work.pump = Object.freeze({ ...work.pump, queuedType2: 0, consumed: this.#count(work.pump.consumed) })
    }
    const result = stepOriginalQueuedRun(work.after, accepted, scheduleBase, this.#host(work))
    work.after = result.state
    if (result.operation === 'schedule') {
      check(
        work.after.active && work.after.process === null && work.pump.activeCount === 1 && work.pump.queuedType2 === 0,
        'native schedule did not replace exactly one consumed event',
      )
      work.pump = Object.freeze({ ...work.pump, queuedType2: 1, scheduled: this.#count(work.pump.scheduled) })
      if (work.scheduler) {
        check(work.cell, 'common Run schedule lost allocation')
        work.scheduler.schedule(work.cell.key, work.after.dueAnimationMs)
      }
    }
    return Object.freeze({ status: result.status, operation: result.operation })
  }
  step(
    animationMs: number,
    scheduleBase: 'current' | 'previous-event',
    draft: ScriptTransactionDraft,
  ): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    check(!this.#sharedGrant, 'bound Queue requires actual shared selection')
    return this.#operation(draft, 'step', work => this.#step(work, animationMs, scheduleBase))
  }
  stepShared(
    draft: ScriptTransactionDraft,
  ): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    check(this.#sharedGrant, 'Queue common scheduler not bound')
    return this.#operation(draft, 'step', work => {
      const scheduler = work.scheduler,
        cell = work.cell
      check(scheduler, 'shared Run draft absent')
      if (!work.after.active && !work.after.process) {
        check(cell === null, 'inactive Run retained common allocation')
        return Object.freeze({ status: 'inactive' as const, operation: null })
      }
      check(cell, 'active Run lost common allocation')
      const actual = scheduler.cell(cell.key)
      check(
        actual.slot === cell.slot &&
          actual.generation === cell.generation &&
          actual.allocationSerial === cell.allocationSerial &&
          actual.lane === 'run' &&
          actual.subject === work.after.actorId,
        'Run allocation generation differs',
      )
      const selected = scheduler.selected(),
        process = work.after.process
      check(process?.origin !== 'external', 'external Run cleanup requires its dedicated unselected route')
      check(
        selected &&
          selected.continuation &&
          selected.key === cell.key &&
          selected.lane === 'run' &&
          selected.subject === work.after.actorId &&
          selected.dueNative === (process?.eventMs ?? work.after.dueAnimationMs),
        'actual Run in-flight event required',
      )
      const result = this.#step(
        work,
        process?.animationMs ?? scheduler.clock.clockNative,
        process?.scheduleBase ?? 'current',
      )
      if (work.after.process === null) {
        if (selected) scheduler.finishEvent(cell.key)
        if (!work.after.active) {
          this.#stageScratch(work)
          scheduler.release(cell.key)
          work.cell = null
        }
      }
      return result
    })
  }
  /** External44E2C0 cleanup owns no popped event. Drive one retained process
   * boundary while its MAIN event remains available for exact cancellation. */
  stepSharedExternal(
    draft: ScriptTransactionDraft,
  ): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    check(this.#sharedGrant, 'Queue common scheduler not bound')
    return this.#operation(draft, 'step', work => {
      const scheduler = work.scheduler,
        cell = work.cell,
        process = work.after.process
      check(
        scheduler && cell && work.after.active && process?.origin === 'external',
        'actual active external Run cleanup required',
      )
      const actual = scheduler.cell(cell.key)
      check(
        actual.key === cell.key &&
          actual.slot === cell.slot &&
          actual.generation === cell.generation &&
          actual.allocationSerial === cell.allocationSerial &&
          actual.lane === 'run' &&
          actual.subject === work.after.actorId,
        'external Run allocation generation differs',
      )
      check(scheduler.selected() === null, 'external Run cleanup cannot interleave an in-flight event')
      const result = this.#step(work, process.animationMs, process.scheduleBase)
      if (work.after.process === null) {
        check(!work.after.active, 'external Run cleanup ended without freeing its allocation')
        this.#stageScratch(work)
        scheduler.release(cell.key)
        scheduler.releaseExternalCleanup()
        work.cell = null
      }
      return result
    })
  }
  #count(before: number): number {
    return integer(before + 1, 1, Number.MAX_SAFE_INTEGER)
  }
  #reviewPump(state: OriginalQueuedRunState, pump: AuthorityOriginalNpcRunPumpCell, generation: number): void {
    check(
      pump.generation === generation && pump.activeCount === Number(state.active),
      'Queue pump slot/generation differs from actual native state',
    )
    integer(pump.queuedType2, 0, 1)
    for (const n of [
      pump.scheduled,
      pump.consumed,
      pump.cancelled,
      pump.cancelCalls,
      pump.freed,
      pump.budgetInterrupts,
    ])
      integer(n, 0, Number.MAX_SAFE_INTEGER)
    check(
      pump.scheduled === pump.consumed + pump.cancelled + pump.queuedType2,
      'Queue type2 event conservation differs',
    )
    check(pump.freed <= generation && pump.activeCount === generation - pump.freed, 'Queue active/free counter differs')
    if (pump.cancellationGeneration !== null) integer(pump.cancellationGeneration, 1, generation)
    if (!state.process) check(pump.queuedType2 === pump.activeCount, 'idle native Queue event differs')
    else if (state.process.origin !== 'external' || state.process.phase !== 'cancel-events')
      check(pump.queuedType2 === 0, 'already executing native event is still queued')
  }
  #pumpCallback(work: Work, phase: 'cancel-events' | 'finish'): NonNullable<OriginalQueuedRunState['process']> {
    check(
      this.#busy &&
        this.#pending === work &&
        work.phase === 'preparing' &&
        (work.operation === 'step' ||
          (work.operation === 'priority-interrupt' && work.cleanup && !work.cleanupComplete)),
      'pump callback requires actual active Queue step',
    )
    const p = work.after.process
    check(
      p &&
        p.phase === phase &&
        work.after.active &&
        work.pump.activeCount === 1 &&
        work.pump.generation === work.generation,
      'pump callback phase/slot differs',
    )
    this.#world(work.draft, 'live')
    return p
  }
  #cancelEvents(work: Work, id: string): void {
    check(id === this.#scope().actor.sourcePath, 'foreign Queue cancellation')
    this.#pumpCallback(work, 'cancel-events')
    const p = work.pump
    check(p.cancellationGeneration !== work.generation, 'same Queue generation cancelled twice')
    if (work.scheduler) {
      check(work.cell, 'common Run cancellation lost allocation')
      check(work.scheduler.cancelEvents(work.cell.key) === p.queuedType2, 'Run/common queued cancellation differs')
    }
    work.pump = Object.freeze({
      ...p,
      queuedType2: 0,
      cancelled: p.cancelled + p.queuedType2,
      cancelCalls: this.#count(p.cancelCalls),
      cancellationGeneration: work.generation,
    })
  }
  #freeSlot(work: Work, id: string): void {
    check(id === this.#scope().actor.sourcePath, 'foreign Queue free')
    this.#pumpCallback(work, 'finish')
    const p = work.pump
    check(
      p.queuedType2 === 0 && p.cancellationGeneration === work.generation,
      'Queue free requires its actual same-generation cancellation acknowledgement',
    )
    work.pump = Object.freeze({ ...p, activeCount: 0, freed: this.#count(p.freed) })
    work.afterTarget = null
  }
  #budgetInterrupt(work: Work, c: OriginalRunContext): void {
    const p = work.after.process,
      q = c.state.process
    check(
      this.#busy &&
        this.#pending === work &&
        work.phase === 'preparing' &&
        work.operation === 'step' &&
        p &&
        p.phase === 'callback' &&
        p.callbacks === 100 &&
        q &&
        q.phase === 'callback' &&
        q.callbacks === 101 &&
        q.origin === 'budget',
      'budget interrupt requires the actual retained one-hundred-callback process',
    )
    check(
      c.state.actorId === this.#scope().actor.sourcePath &&
        c.state.active &&
        c.depth === c.state.frames.length - 1 &&
        c.state.frames[c.depth] === c.frame &&
        q.animationMs === p.animationMs &&
        q.eventMs === p.eventMs &&
        q.scheduleBase === p.scheduleBase &&
        work.pump.activeCount === 1 &&
        work.pump.queuedType2 === 0,
      'budget process/slot identity differs',
    )
    this.#world(work.draft, 'live')
    work.pump = Object.freeze({ ...work.pump, budgetInterrupts: this.#count(work.pump.budgetInterrupts) })
  }
  #policy(work: Work): AuthorityOriginalNpcRunQueuePolicy {
    const o = this.#scope(),
      p = sync(readAuthorityOriginalNpcRunQueuePolicy(o.world, this, o, work.draft))
    check(
      p.version === 1 &&
        (p.profile === 'selected-source-lukan-native-run-mode0-v1' ||
          p.profile === 'source-critter-native-run-mode0-v1') &&
        p.mode === 0 &&
        p.executionFlags === 0 &&
        p.rawCleanupMode === 0 &&
        p.rawInterruptMode === 0 &&
        p.actionAccounting === 'source-npc-inactive-action-accounting-v1' &&
        p.npcSearchCountLimit === 10 &&
        p.npcSearchElapsedLimit === 250,
      'explicit genuine ordinary native-global policy required',
    )
    if (p.defaultDelayMs !== null) integer(p.defaultDelayMs)
    return p
  }
  #captureAi(): void {
    const o = this.#scope()
    assertOriginalSocialCatalog(o.catalog)
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      id = originalSocialInt(source, 'NPC_AI_DATA')
    const ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath),
      human =
        source.prototype === 17106 &&
        ordinary.profile === 'source-human-lukan84-64' &&
        ordinary.effectIds.length === 2 &&
        ordinary.effectIds[0] === 84 &&
        ordinary.effectIds[1] === 64,
      halfOgre =
        source.prototype === 17262 &&
        ordinary.profile === 'source-halfogre-hench85-71' &&
        ordinary.effectIds.length === 2 &&
        ordinary.effectIds[0] === 85 &&
        ordinary.effectIds[1] === 71
    check(
      source.type === 'Npc' &&
        source.role === 'source' &&
        source.mapId === o.map.id &&
        (human || halfOgre) &&
        o.actor.base.prototype === source.prototype,
      'actual checked Human/HalfOgre NPC source required',
    )
    const packet = o.catalog.aiPackets.rows.find(row => row.id === id)
    check(packet && packet.values.length === 17, 'complete captured source NPC AI packet required')
    const shape: AiShape = { fields: [], nodes: [] },
      component = pinAi(shape, o.actor, 'npc')
    check(component && typeof component === 'object', 'actual NPC component required')
    check(pinAi(shape, component, 'aiData') === id, 'runtime NPC AI data differs from retained native source')
    this.#ai = {
      prototype: source.prototype as 17106 | 17262,
      body: human ? 0 : 3,
      ordinaryProfile: ordinary.profile as SourceAi['ordinaryProfile'],
      id,
      packet,
      shape,
    }
    this.#reviewAi()
  }
  #reviewAi(): void {
    const o = this.#scope(),
      a = this.#ai
    check(a, 'initial source NPC AI proof absent')
    assertOriginalSocialCatalog(o.catalog)
    reviewAi(a.shape)
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath)
    check(
      source.type === 'Npc' &&
        source.role === 'source' &&
        source.mapId === o.map.id &&
        source.prototype === a.prototype &&
        o.actor.base.prototype === a.prototype &&
        ordinary.profile === a.ordinaryProfile,
      'captured NPC source family changed',
    )
    check(
      originalSocialInt(source, 'NPC_AI_DATA') === a.id &&
        o.catalog.aiPackets.rows.find(row => row.id === a.id) === a.packet &&
        o.actor.npc?.aiData === a.id,
      'same captured AI packet/source/runtime join required',
    )
    reviewAi(a.shape)
  }
  /** Exact425BF0 for the current Source profile. Actual native AI packet last
   * DWORD replaces45F550->4AEB10->4AAA60; never the derived AiPackets boolean.
   * Reached unsupported type12/concealment is refused, not made humanoid/zero. */
  #pathFlags(work: Work, initial: 0 | 1, second: 1): number | null {
    check((initial === 0 || initial === 1) && second === 1, 'actual427730 path flag arguments required')
    const o = this.#scope()
    this.#input(work)
    const facts = routeRunFacts(o.route, work.draft)
    check(facts.type === 16, 'actual selected NPC native type required')
    const spell = integer(facts.spellFlags),
      critter = integer(facts.critterFlags)
    if (spell & 0x1000000) return null
    let flags: number = initial
    this.#reviewAi()
    const packet = this.#ai!.packet
    if (signed(packet.values[16]) === 0) flags |= 2
    const aid = readAuthorityOriginalNpcCurrentAid(o.motion, o.actor, work.draft)
    check(aid !== null, 'actual selected NPC current AID required')
    //45F570 returns true immediately for native ART type2 (Critter), including
    // both checked Human and HalfOgre bodies. Type12 needs real503F20.
    check(integer(aid) >>> 28 === 2, 'non-Critter AID requires complete native45F570 subtype authority')
    if (critter & 1) missing('425BF0 concealed effective skill6 training candidate')
    const planner = readAuthorityOriginalNpcPlannerInputs(o.planner, work.draft)
    if (planner.avoidFire) flags |= 0x400
    if ((critter & 0x40000) === 0) flags |= 0x10
    this.#reviewAi()
    this.#world(work.draft, 'live')
    return flags >>> 0
  }
  #input(work: Work) {
    const o = this.#scope()
    this.#live(work.draft)
    const result = readAuthorityOriginalNpcRunInputs(o.inputs, o.actor, work.draft)
    check(this.#ai && result.bodyType === this.#ai.body, 'paired NPC Input body family changed')
    return result
  }
  // Only native carrying/speed consumers may use this complete Ownership query.
  // Keep it fresh at the reached host leaf; the flag/life reader grants none of
  // its reciprocal inventory, weight or encumbrance permission.
  #movementInput(work: Work) {
    const o = this.#scope()
    this.#live(work.draft)
    const result = readAuthorityOriginalNpcMotionInputs(o.inputs, o.actor, work.draft)
    check(this.#ai && result.bodyType === this.#ai.body, 'paired NPC Input body family changed')
    return result
  }
  #emptyFlags(work: Work): Readonly<{ spellFlags: 0; critterFlags: 0; critterFlags2: 0 }> {
    const r = this.#input(work)
    check(
      r.profile === 'selected-source-npc17106-17262-run-inputs-v1',
      'reviewed ordinary empty Spell/Critter flag proof required',
    )
    // Captured Input #flagSnapshot freshly requires both controlled Spell and
    // merged DA/DB Critter Sets EMPTY and reserves their passive exact recipes.
    // These zeros derive from that concrete invariant, not Base.flags or DTO shape.
    return Object.freeze({ spellFlags: 0, critterFlags: 0, critterFlags2: 0 })
  }
  #aid(work: Work): number {
    const o = this.#scope(),
      value = readAuthorityOriginalNpcCurrentAid(o.motion, o.actor, work.draft)
    check(value !== null, 'actual selected NPC current AID required')
    return integer(value)
  }
  #account(work: Work, operation: 'admit' | 'debit' | 'stop', cost: number): 1 {
    this.#policy(work)
    const o = this.#scope(),
      result = accountAuthorityOriginalNpcRun(o.world, this, o, work.draft, operation, cost)
    this.#live(work.draft)
    check(result === 1, 'owned inactive action-accounting policy refused')
    return result
  }
  /**430FC0: only the actual Source Input's positive fatigue + empty DA proof
   * eliminates gait downgrade and running-fatigue writes. Accounting remains
   * an independent World policy, checked after those native branches. */
  #runCost(work: Work, context: OriginalRunContext): 1 {
    // The internal dispatcher works on its own copy until it returns the next
    // candidate. Only its private host closure or a branded physical step can
    // reach this method; work.after is still the previous boundary here.
    check(
      context.state.actorId === this.#scope().actor.sourcePath && context.state.frames[context.depth] === context.frame,
      'actual run-cost frame required',
    )
    let cost = 2
    if (context.depth > 0 && (context.state.flags & 0x40) !== 0) {
      const input = this.#input(work),
        flags = this.#emptyFlags(work)
      check(input.fatiguePoints > 0, 'running fatigue downgrade is not implemented')
      check((flags.critterFlags & 0x40000) === 0, 'running fatigue-counter accounting is not implemented')
      cost = 1
    }
    return this.#account(work, 'debit', cost)
  }
  #direction(work: Work, c: OriginalRunContext): number {
    //427110/427640 read CURRENT_AID even when the path-byte branch wins.
    const aid = this.#aid(work)
    return (c.state.path.flags & 1) !== 0
      ? (aid >>> 11) & 7
      : integer(c.state.path.directions[c.state.path.index], 0, 7)
  }
  /**4257E0's sole written output: actual native collision bits0/1.
   * Its fourth supplied argument is unused;425760's terrain local stays0. */
  #slot400Flags(work: Work): number {
    const o = this.#scope()
    this.#input(work)
    const facts = routeRunFacts(o.route, work.draft)
    check(facts.type === 16, 'actual selected source NPC required')
    let flags = (integer(facts.spellFlags) & 0x20000) !== 0 ? 3 : 0
    this.#reviewAi()
    if (signed(this.#ai!.packet.values[16]) === 0) flags |= 1
    //45F570 has an exact type2 Critter early true branch; no subtype/default.
    check(this.#aid(work) >>> 28 === 2, 'slot400 non-Critter requires actual native45F570 subtype authority')
    this.#reviewAi()
    this.#world(work.draft, 'live')
    return flags
  }
  #nextTile(work: Work, c: OriginalRunContext): number {
    const o = this.#scope(),
      p = work.draft.stationaryObjectPose(o.actor.sourcePath)
    check(p.mapId === o.map.id, 'selected NPC left bound map')
    const result = routeNextTileInterrupt(
      o.route,
      {
        location: { low: p.location[1], high: p.location[0] },
        direction: this.#direction(work, c),
        pathFlags: c.state.path.flags,
        index: c.state.path.index,
        count: c.state.path.count,
        slotFlags: c.state.flags,
        slot400Flags: (c.state.flags & 0x400) !== 0 && (c.state.path.flags & 2) === 0 ? this.#slot400Flags(work) : null,
      },
      work.draft,
    )
    if (Object.hasOwn(result, 'blocker')) {
      check(result.blocker, 'actual nonnull near-end blocker write required')
      c.frame.blocker = this.#scriptId(result.blocker)
    }
    return result.interrupted
  }
  #host(work: Work, requestKind: 'run' | 'move-near' = 'run'): OriginalQueuedRunHost {
    const o = this.#scope(),
      requireActor = (id: string) => check(id === o.actor.sourcePath, 'foreign native mover'),
      unsupported = (leaf: string): never => missing(leaf)
    return {
      ...(work.afterTarget ? { pickup: this.#pickupHost(work) } : {}),
      guard: <T>(body: () => T) => work.draft.guard(body),
      validateActor: id => {
        requireActor(id)
        this.#input(work)
      },
      executionFlags: () => this.#policy(work).executionFlags,
      mode: () => this.#policy(work).mode,
      rawCleanupMode: () => this.#policy(work).rawCleanupMode,
      rawInterruptMode: () => this.#policy(work).rawInterruptMode,
      admitRun: id => {
        requireActor(id)
        const flags = routeBaseFlags(o.route, work.draft),
          r = this.#input(work)
        this.#emptyFlags(work)
        if (flags & 3 || r.life !== 'conscious') return 0
        //45D790 also rejects Spell10000; its Source Input proof is empty.
        this.#emptyFlags(work)
        if (interlocutor.call(o.social, id, work.draft) !== null) return 0
        //44E830 ignores flags2 current cells. Native admission is tested first;
        // this one-payload Source owner must not retarget an ineligible cell or
        // invent the second payload required by that still-unsupported lifetime.
        if (requestKind === 'move-near' && work.after.active)
          check((work.after.flags & 2) === 0, 'marked current goal7 request needs a second native payload owner')
        return 1
      },
      interruptPriority: (id, priority, secondary, forced) => {
        requireActor(id)
        return arbitrateAuthorityOriginalNpcRunPriority(o.world, this, o, id, priority, secondary, forced, work.draft)
      },
      ...(work.scheduler
        ? {
            acquireRunSlot: (id: string) => {
              requireActor(id)
              check(
                work.operation === 'request' && !work.after.active && work.cell === null,
                'fresh common Run allocation required',
              )
              const scheduler = work.scheduler!
              const cell = scheduler.allocate(id)
              if (!cell) return null
              check(cell.lane === 'run' && cell.subject === id, 'foreign common Run allocation')
              work.cell = cell
              // The actual common allocator resets ownerDepth/maxSteps in this
              // physical cell. Never carry Queue's last actor-local path across it.
              const scratch = validateOriginalRunScratch(scheduler.readScratch(cell.key))
              check(
                scratch.path.ownerDepth === -1 && scratch.path.maximumSteps === 0,
                'native common allocation scratch reset differs',
              )
              return createOriginalQueuedRunState(id, scratch.path, scratch.frameIntervalMs, scratch.extraTarget)
            },
          }
        : {}),
      encumbrance: id => {
        requireActor(id)
        return this.#movementInput(work).encumbrance
      },
      location: id => {
        requireActor(id)
        const p = work.draft.stationaryObjectPose(id)
        check(p.mapId === o.map.id, 'mover left bound map')
        return point({ low: p.location[1], high: p.location[0] })
      },
      prone: () => {
        const facts = routeRunFacts(o.route, work.draft)
        if (facts.baseFlags & 3) return 0
        check(facts.type === 16, 'actual selected NPC required')
        return Number(((this.#aid(work) >>> 6) & 31) === 7)
      },
      concealedNonPc: () => {
        const facts = routeRunFacts(o.route, work.draft)
        check(facts.type === 16, 'actual selected NPC required')
        return Number(((this.#aid(work) >>> 6) & 31) === 5)
      },
      isPc: id => {
        requireActor(id)
        this.#input(work)
        check(o.actor.base.type === 'Npc', 'selected source NPC required')
        return 0
      },
      rotation: id => {
        requireActor(id)
        return (this.#aid(work) >>> 11) & 7
      },
      routeLimit: (context, from, target) => this.#routeLimit(context, from, target),
      pathFlags: (_id, initial, second) => {
        requireActor(_id)
        return this.#pathFlags(work, initial, second)
      },
      findRoute: (id, from, target, flags, maximum) => {
        requireActor(id)
        return this.#findRoute(work, from, target, flags, maximum)
      },
      stopAction: id => {
        requireActor(id)
        this.#account(work, 'stop', 0)
      },
      rotate: (context, cleanup) => this.#physical(work, context, cleanup ? '0042C650' : '0042C440'),
      nextTileInterrupt: context => this.#nextTile(work, context),
      sceneryContext: (context, direction) => {
        this.#aid(work)
        const p = work.draft.stationaryObjectPose(o.actor.sourcePath)
        check(p.mapId === o.map.id, 'selected NPC left bound map')
        const result = routeSceneryContext(o.route, { low: p.location[1], high: p.location[0] }, direction, work.draft)
        return Object.freeze({ matched: result.matched, target: result.target ? this.#scriptId(result.target) : null })
      },
      classifyBlocker: (context, direction) => {
        const at = work.draft.stationaryObjectPose(o.actor.sourcePath),
          result = routeCollision(
            o.route,
            { location: { low: at.location[1], high: at.location[0] }, rotation: direction, flags: 5 },
            work.draft,
          )
        if (result.blocker) check(result.blockerClass !== null, 'native blocker class scratch is indeterminate')
        return Object.freeze({
          target: result.blocker ? this.#scriptId(result.blocker) : null,
          classification: result.blockerClass ?? 0,
        })
      },
      blockerInteractable: () => unsupported('4284F0 actual blocker profile predicate'),
      interactionAllowed: () => unsupported('4288A0 current humanoid/4AEB70 blocker permission'),
      moveBegin: context => this.#physical(work, context, '0042E9B0'),
      moveUpdate: context => this.#physical(work, context, '004305D0'),
      runCost: context => this.#runCost(work, context),
      discardedStandWord: (id, context) => {
        requireActor(id)
        this.#physical(work, context, '00430F20')
      },
      cleanupRoot: context => this.#physical(work, context, '0042B090'),
      defaultDelayMs: () => {
        const p = this.#policy(work)
        check(p.defaultDelayMs !== null, 'reached native default-delay policy is unbound')
        return p.defaultDelayMs
      },
      randomDelayMs: (a, b) => {
        check(work.draft.randomProfile() === 'original-lcg15-v1', 'actual original saved RNG required')
        return work.draft.random(a, b)
      },
      goalAdded: context => {
        check(
          context.depth >= 0 && context.depth < 8 && context.state.frames[context.depth] === context.frame,
          'actual native frame addition required',
        )
        this.#world(work.draft, 'live')
      },
      goalRemoved: context => {
        check(
          context.depth >= 0 && context.state.frames[context.depth] === context.frame,
          'actual native frame removal required',
        )
        this.#world(work.draft, 'live')
      },
      cancelAnimationEvents: id => this.#cancelEvents(work, id),
      freeSlot: id => this.#freeSlot(work, id),
      afterInterrupt: () => {
        this.#emptyFlags(work)
        const facts = routeRunFacts(o.route, work.draft)
        check(facts.type === 16, 'actual selected NPC required')
        if ((facts.critterFlags & 0x40000) === 0 && (facts.critterFlags2 & 2) === 0) return
        unsupported('4B4320 reached editor-global/conceal435BD0 owner')
      },
      budgetInterrupt: context => this.#budgetInterrupt(work, context),
    }
  }
  #routeLimit(c: OriginalRunContext, from: OriginalRunNativePoint, target: OriginalRunNativePoint): number {
    const p = c.state.path,
      capacity = integer(p.capacity, 1, 4096),
      distance = Math.max(Math.abs(from.low - target.low), Math.abs(from.high - target.high))
    let maximum = signed(p.maximumSteps),
      limit = signed(p.maximumLimit)
    if (maximum < 0) maximum = 0
    if (maximum === 0) {
      maximum = distance * 4 + 5
      if (limit > capacity) limit = capacity
    } else {
      maximum += 5
      if (limit < maximum) {
        if (limit < 1) {
          limit = Math.min(capacity, distance * 4 + 5)
          if (limit < maximum) {
            if (limit < 1) limit = capacity
            else maximum = limit
          }
        } else maximum = limit
      }
    }
    p.maximumSteps = Math.min(capacity, integer(maximum, 0, 0x7fffffff))
    p.maximumLimit = integer(limit, 0, capacity)
    return p.maximumSteps
  }
  #scriptId(handle: OriginalObjectHandle): string {
    const o = this.#scope(),
      row = resolve.call(o.references, handle)
    check(row && row.entity.map === o.map, 'blocker allocation expired')
    return row.entity.sourcePath ?? row.entity.id
  }
  #findRoute(
    work: Work,
    from: OriginalRunNativePoint,
    target: OriginalRunNativePoint,
    flags: number,
    maximumSteps: number,
  ) {
    const o = this.#scope(),
      mover = handleFor.call(o.references, o.actor)
    check(mover, 'actual mover handle required')
    readAuthorityOriginalNpcPlannerInputs(o.planner, work.draft)
    const policy = this.#policy(work),
      request = { actor: mover, from: pair(from), target: pair(target), flags, maximumSteps },
      adjacentPath = routeAdjacentNativePath(o.route, request, work.draft)
    if (adjacentPath) {
      check(this.#pending === work && work.phase === 'preparing', 'Queue changed during adjacent native planning')
      work.partial = adjacentPath.partialCount
      return Object.freeze({ count: adjacentPath.count, writtenDirections: adjacentPath.writtenDirections })
    }
    const budgetReading = work.scheduler?.captureSearchBudget(),
      atomic = routeNativePath(
        o.route,
        request,
        budgetReading?.value ?? work.budget,
        { npcSearchCountLimit: policy.npcSearchCountLimit, npcSearchElapsedLimit: policy.npcSearchElapsedLimit },
        work.draft,
      )
    if (atomic) {
      check(this.#pending === work && work.phase === 'preparing', 'Queue changed during atomic planning')
      const nextBudget = { ...atomic.budget, initialized: atomic.budget.initialized ?? atomic.budget.window !== 0 }
      if (budgetReading) work.scheduler!.replaceSearchBudget(budgetReading, nextBudget)
      else work.budget = nextBudget
      work.partial = atomic.path.partialCount
      return Object.freeze({ count: atomic.path.count, writtenDirections: atomic.path.writtenDirections })
    }
    const nullHandle = Object.freeze({ low: 0, high: 0 }),
      adjacent = (p: readonly [number, number], d: number) => routeAdjacent(o.route, fromPair(p), d, work.draft),
      restriction = (p: readonly [number, number]) => routeRestriction(o.route, fromPair(p), work.draft) ?? nullHandle,
      special = (p: readonly [number, number]) => routeSpecial(o.route, fromPair(p), work.draft) ?? nullHandle
    const common = {
      collisionFlags: originalActorCollisionFlags,
      terrainBlocked: (p: readonly [number, number], ignore: boolean) =>
        routeTerrain(o.route, fromPair(p), ignore ? 1 : 0, work.draft),
      restrictionObject: restriction,
      objectRestricts: (_a: OriginalObjectHandle, h: OriginalObjectHandle) => routeRestricts(o.route, h, work.draft),
      specialRestriction: special,
    }
    const host: OriginalRunPlannerHost = {
      greedy: {
        ...common,
        directionToward: (a, b) => originalSpellRotationBetween(fromPair(a), fromPair(b)),
        adjacent: (p, d) => {
          const r = adjacent(p, d)
          check(r, 'greedy native adjacent outside Source coverage')
          return pair(r)
        },
        collision: (_a, p, d, f) => routeBlocked(o.route, { location: fromPair(p), rotation: d, flags: f }, work.draft),
      },
      weighted: {
        ...common,
        beginSearch: () => this.#beginSearch(work),
        adjacent: (p, d) => {
          const r = adjacent(p, d)
          return r ? pair(r) : null
        },
        collision: (_a, p, d, f) => {
          const r = routeCollision(o.route, { location: fromPair(p), rotation: d, flags: f }, work.draft)
          if (r.blocker && (d & 1) !== 0)
            check(r.blockerClass !== null, 'native blocker class scratch is indeterminate')
          return {
            status: r.status,
            blocker: r.blocker ?? nullHandle,
            classification: r.blockerClass ?? 0,
            softPenalty: r.softPenalty,
          }
        },
        lightValue: () => missing('4D9240 actual source light numeric query'),
      },
      destinationBlocked: p => Number(routeDestination(o.route, fromPair(p), work.draft)),
    }
    const result = findOriginalRunPath(
      { actor: mover, from: pair(from), target: pair(target), flags, maximumSteps },
      host,
    )
    work.partial = result.partialCount
    return Object.freeze({ count: result.count, writtenDirections: result.writtenDirections })
  }
  #beginSearch(work: Work): Readonly<{ admitted: boolean; finish?: () => void }> {
    if (work.scheduler) return work.scheduler.beginSearchBudget()
    const policy = this.#policy(work),
      b = work.budget,
      t = clock()
    if (!b.initialized || ((t - b.window) | 0) > 999) {
      b.window = t
      b.initialized = true
      b.count = 0
      b.elapsed = 0
    }
    if (b.count > policy.npcSearchCountLimit || b.elapsed > policy.npcSearchElapsedLimit)
      return Object.freeze({ admitted: false })
    b.count = (b.count + 1) | 0
    const start = clock()
    let complete = false
    return Object.freeze({
      admitted: true,
      finish: () => {
        check(!complete && this.#pending === work && work.phase === 'preparing', 'search clock receipt expired')
        complete = true
        if (start !== 0) b.elapsed = (b.elapsed + ((clock() - start) | 0)) | 0
      },
    })
  }
  #physical(work: Work, context: OriginalRunContext, opcode: AuthorityOriginalNpcRunOpcode): number {
    const chain = work.cleanup
    if (opcode === '0042BD40')
      check(
        work.operation === 'step' &&
          !chain &&
          context.depth > 0 &&
          context.state.frames[0]?.goal === 15 &&
          context.frame.goal === 16 &&
          context.state.frames[context.depth] === context.frame &&
          context.state.currentState === 1 &&
          context.state.process?.origin === 'event' &&
          context.state.process.phase === 'callback',
        '42BD40 requires actual root15/child16:1 event row with native literal0',
      )
    check(
      this.#pending === work && work.phase === 'preparing' && !this.#callback,
      'actual physical callback requires its current private Work',
    )
    if (chain)
      check(
        work.operation === 'priority-interrupt' &&
          !work.cleanupComplete &&
          work.steps.size < chain.depth &&
          context.state.process?.origin === 'external' &&
          context.state.process.phase === 'reverse-cleanup' &&
          ['00430F20', '0042B090', '0042C650'].includes(opcode),
        'only actual ordered reverse-cleanup leaves may chain',
      )
    else check(work.steps.size === 0, 'one actual physical callback per native boundary')
    this.#live(work.draft)
    const o = this.#scope(),
      flags = this.#emptyFlags(work),
      step = Object.freeze({}) as AuthorityOriginalNpcRunStep,
      binding: StepBinding = {
        owner: new WeakRef(this),
        work: work.token,
        draft: new WeakRef(work.draft),
        step,
        cleanupChain: chain?.token ?? null,
        context,
        opcode,
        spellFlags: flags.spellFlags,
        executing: true,
      }
    steps.set(step, binding)
    work.steps.add(step)
    this.#callback = binding
    try {
      const result = sync(
        opcode === '0042E9B0'
          ? stageAuthorityOriginalNpcRunBegin(o.motion, step, work.draft)
          : opcode === '004305D0'
            ? stageAuthorityOriginalNpcRunUpdate(o.motion, step, work.draft)
            : opcode === '00430F20'
              ? stageAuthorityOriginalNpcRunMoveCleanup(o.motion, step, work.draft)
              : opcode === '0042B090'
                ? stageAuthorityOriginalNpcRunRootCleanup(o.motion, step, work.draft)
                : opcode === '0042BD40'
                  ? stageAuthorityOriginalNpcPickupFinish(o.motion, step, work.draft)
                  : stageAuthorityOriginalNpcRunRotation(o.motion, step, work.draft, opcode === '0042C650'),
      )
      this.#installMotionResult(context, result)
      this.#world(work.draft, 'live')
      return result.nativeReturn
    } finally {
      binding.executing = false
      if (this.#callback === binding) this.#callback = null
    }
  }
  #installMotionResult(c: OriginalRunContext, r: OriginalNpcMotionRunResult): void {
    check(
      r && typeof r === 'object' && !types.isProxy(r) && [0, 1].includes(r.nativeReturn),
      'genuine synchronous Motion result required',
    )
    c.state.flags = integer(r.slotFlags)
    c.state.path.flags = integer(r.pathFlags)
    c.state.path.index = integer(r.pathIndex, 0, c.state.path.capacity)
    c.state.extraTarget = r.extraTarget === null ? null : point(r.extraTarget)
    c.state.frameIntervalMs = integer(r.frameIntervalMs)
    c.frame.runCounter = signed(r.runCounter)
    integer(r.currentAid)
    if (Object.hasOwn(r, 'originalWord')) {
      check(c.frame === c.state.frames[c.depth], 'native frame superseded')
      c.frame.originalWord = integer(r.originalWord)
    }
    if (Object.hasOwn(r, 'word')) c.frame.word = integer(r.word)
  }
  assertStep(
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
  ): void {
    const o = this.#scope(),
      w = this.#pending
    check(
      o.motion === motion &&
        b.draft.deref() === draft &&
        w &&
        w.token === b.work &&
        w.draft === draft &&
        sharedApply(planningSetHas, w.steps, [b.step]) &&
        sharedApply(planningWeakGet, steps, [b.step]) === b,
      'native step belongs to another owner/candidate',
    )
    if (b.cleanupChain !== null)
      check(
        w.cleanup?.token === b.cleanupChain &&
          w.steps.size >= 1 &&
          w.steps.size <= w.cleanup.depth &&
          (phase === 'live' || w.cleanupComplete),
        'reverse-cleanup step lost its complete actual chain',
      )
    else check(w.steps.size === 1 && !w.cleanup, 'ordinary physical step cannot join a cleanup chain')
    if (phase === 'live')
      check(w.phase === 'preparing' || w.phase === 'sealed', 'native step is no longer preparing/sealed')
    else if (phase === 'sealed') check(w.phase === 'sealed' || w.phase === 'applied', 'native step is not sealed')
    else if (phase === 'applied') check(w.phase === 'applied', 'native step was not installed')
    else fail('native step is terminal')
    this.#world(draft, w.phase === 'preparing' ? 'live' : w.phase)
  }
  #reviewExecutingStep(
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ): OriginalRunContext {
    stepAssert.call(this, b, motion, draft, 'live')
    check(b.executing && this.#callback === b, 'native step read outside its reached callback')
    this.#live(draft)
    const c = b.context
    check(c.state.process && c.state.frames[c.depth] === c.frame, 'actual native process/current frame required')
    return c
  }
  readStep(
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcRunStepView {
    const c = this.#reviewExecutingStep(b, motion, draft)
    return Object.freeze({
      ...frozen(
        structuredClone({
          actorId: c.state.actorId,
          depth: c.depth,
          slotFlags: c.state.flags,
          spellFlags: b.spellFlags,
          path: c.state.path,
          frame: c.frame,
          extraTarget: c.state.extraTarget,
          frameIntervalMs: c.state.frameIntervalMs,
          process: c.state.process!,
        }),
      ),
      cleanupChain: b.cleanupChain,
    })
  }
  adjacent(
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    at: OriginalRunNativePoint,
    direction: number,
  ): OriginalRunNativePoint | null {
    this.#reviewExecutingStep(b, motion, draft)
    const o = this.#scope(),
      r = routeAdjacent(o.route, point(at), integer(direction, 0, 7), draft)
    this.#live(draft)
    return r === null ? null : point(r)
  }
  effort(
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    cost: number,
    kind: 'begin' | 'center' | 'crossing',
  ): 1 {
    const context = this.#reviewExecutingStep(b, motion, draft),
      work = this.#pending!
    check(cost === 1 || cost === 2, 'native realtime effort cost required')
    check(['begin', 'center', 'crossing'].includes(kind), 'actual effort kind required')
    const expected = context.depth > 0 && (context.state.flags & 0x40) !== 0 ? 1 : 2
    check(cost === expected, 'physical effort cost disagrees with actual native slot')
    if (kind === 'crossing') return this.#runCost(work, b.context)
    return this.#account(work, 'admit', cost)
  }
  effect(
    step: AuthorityOriginalNpcRunStep,
    b: StepBinding,
    motion: AuthorityOriginalNpcMotion,
    draft: ScriptTransactionDraft,
    kind: 'center' | 'footstep' | 'slip',
    at?: OriginalRunNativePoint,
  ): Readonly<{ trapped: boolean; slipped: boolean }> | void {
    this.#reviewExecutingStep(b, motion, draft)
    const claim = readAuthorityOriginalNpcRunMotionEffect(motion, step, draft, kind)
    check(
      claim.kind === kind && (!at || same(point(at), point(claim.location))),
      'effect requires exact actual private Motion Work claim',
    )
    const o = this.#scope()
    if (kind === 'center') {
      const result = routeCenter(o.route, claim.location, draft)
      this.#world(draft, 'live')
      return result
    }
    if (kind === 'footstep') {
      const soundId = routeFootstep(o.route, { location: claim.location, currentAid: claim.currentAid }, draft)
      // Numeric lookup (including saved RNG) precedes explicit headless playback.
      presentAuthorityOriginalNpcRunMutedSound(o.world, this, o, draft, soundId)
      this.#world(draft, 'live')
      return
    }
    return missing('435A90 actual native slip/fall owner')
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcRunQueue | undefined {
    check(
      !this.#checkpointRestore && !this.#busy && !this.#callback,
      'finish native callback before common preparation',
    )
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    check(this.#pending === work && work.phase === 'preparing', 'native Queue finalizer replay')
    this.#review(work, 'live')
    work.phase = 'sealed'
    if (work.operation === 'read') return undefined
    const receipt = AuthorityOriginalNpcRunQueue.#receipt(new WeakRef(this), work.token, true)
    if (work.operation === 'equipment-flags') work.equipmentReceipt = receipt
    if (work.operation === 'inventory-flags') work.inventoryReceipt = receipt
    if (work.operation === 'request' || work.pickupRequest) work.controlReceipt = receipt
    if (work.pickupEffect) work.pickupEffectReceipt = receipt
    return receipt
  }
  #reviewEquipment(work: Work): void {
    const saved = work.equipment,
      owner = saved && sharedApply(planningDeref, saved.owner, [])
    check(saved && owner, 'equipment Queue owner expired')
    this.#equipmentOwner(owner as AuthorityOriginalNpcEquipment, saved.expected)
    const b = work.before,
      a = saved.notified
    check(
      b.active &&
        (b.flags & 3) === 1 &&
        a.active &&
        a.flags === (b.flags | 0x80) >>> 0 &&
        a.actorId === b.actorId &&
        a.currentState === b.currentState &&
        a.frames === b.frames &&
        a.path === b.path &&
        a.extraTarget === b.extraTarget &&
        a.frameIntervalMs === b.frameIntervalMs &&
        a.dueAnimationMs === b.dueAnimationMs &&
        a.process === b.process,
      'equipment notification prefix acquired an unrelated effect',
    )
    const pickup = work.pickupRequest && (work.operation === 'priority-interrupt' || work.operation === 'request')
    check(
      work.operation === 'equipment-flags' || work.operation === 'request' || pickup,
      'equipment metadata crossed a different native boundary',
    )
    if (work.operation !== 'equipment-flags') {
      //436FA0 notified the OLD common allocation. Real synchronous reverse
      //cleanup frees that slot; a fresh44D730 goal15 starts at native flags1.
      //The maintenance/Social effects remain in this same actual transaction.
      if (pickup && work.cleanupComplete)
        check(
          work.cleanup &&
            (work.after.active ? work.after.frames[0]?.goal === 15 : !work.after.process && work.cell === null),
          'equipment notification may retire only through completed genuine pickup cleanup',
        )
      else
        check(
          work.after.active && (work.after.flags & 0x80) !== 0,
          'request lost its preceding native equipment notification',
        )
    }
  }
  #review(work: Work, phase: AuthorityOriginalNpcRunQueuePhase): void {
    check(this.#pending === work && this.#drafts.get(work.draft) === work, 'native queue prefix was superseded')
    check(
      this.#state === (phase === 'applied' ? work.after : work.before) &&
        this.#slotGeneration === (phase === 'applied' ? work.generation : work.beforeGeneration) &&
        this.#pump === (phase === 'applied' ? work.pump : work.beforePump) &&
        this.#sharedCell === (phase === 'applied' ? work.cell : work.beforeCell) &&
        this.#retainedTarget === (phase === 'applied' ? work.afterTarget : work.beforeTarget),
      'installed Queue prefix/generation/pump/allocation differs',
    )
    this.#reviewPump(work.after, work.pump, work.generation)
    this.#reviewPump(work.before, work.beforePump, work.beforeGeneration)
    this.#world(work.draft, phase)
    this.#ownedFrames(work.before, work.beforeTarget)
    this.#ownedFrames(work.after, work.afterTarget)
    if (work.equipment) this.#reviewEquipment(work)
    this.#reviewPickupEffect(work)
    if (work.operation === 'equipment-flags') {
      check(work.after === work.equipment!.notified, 'equipment metadata prefix changed')
      const b = work.before,
        a = work.after
      check(
        b.active &&
          (b.flags & 3) === 1 &&
          a.active &&
          a.flags === (b.flags | 0x80) >>> 0 &&
          a.actorId === b.actorId &&
          a.currentState === b.currentState &&
          a.frames === b.frames &&
          a.path === b.path &&
          a.extraTarget === b.extraTarget &&
          a.frameIntervalMs === b.frameIntervalMs &&
          a.dueAnimationMs === b.dueAnimationMs &&
          a.process === b.process &&
          work.budget === work.beforeBudget &&
          work.pump === work.beforePump &&
          work.cell === work.beforeCell &&
          work.generation === work.beforeGeneration &&
          work.partial === work.beforePartial &&
          !work.scheduler &&
          sharedApply(planningSetSize, work.steps, []) === 0 &&
          (phase === 'applied' ? work.started : phase === 'undone' || !work.started),
        'equipment flag Work acquired an unrelated effect',
      )
      readAuthorityOriginalNpcRunActorPriority(this.#scope().world, this, this.#scope(), work.draft, phase)
    }
    if (work.operation === 'inventory-flags') {
      const saved = work.inventory,
        o = this.#scope()
      check(saved && work.after === saved.notified, 'inventory notification prefix changed')
      check(sharedApply(planningSetSize, saved.grants, []) > 0, 'inventory notification lost its actual grant')
      sharedApply(planningSetEach, saved.grants, [
        (grant: AuthorityOriginalInventorySpeedGrant) => inventorySpeedGrant(grant, o.world, o.actor, work.draft),
      ])
      const b = work.before,
        a = work.after
      check(
        b.active &&
          (b.flags & 3) === 1 &&
          a.active &&
          a.flags === (b.flags | 0x80) >>> 0 &&
          a.actorId === b.actorId &&
          a.currentState === b.currentState &&
          a.frames === b.frames &&
          a.path === b.path &&
          a.extraTarget === b.extraTarget &&
          a.frameIntervalMs === b.frameIntervalMs &&
          a.dueAnimationMs === b.dueAnimationMs &&
          a.process === b.process &&
          work.budget === work.beforeBudget &&
          work.pump === work.beforePump &&
          work.cell === work.beforeCell &&
          work.generation === work.beforeGeneration &&
          work.partial === work.beforePartial &&
          !work.scheduler &&
          !work.equipment &&
          sharedApply(planningSetSize, work.steps, []) === 0 &&
          (phase === 'applied' ? work.started : phase === 'undone' || !work.started),
        'inventory notification acquired an unrelated native effect',
      )
      readAuthorityOriginalNpcRunActorPriority(o.world, this, o, work.draft, phase)
    }
    // Preparation caps grant no execution after sealing. Keep passive phases
    // native-only; the real World CAP join owns Reference table membership.
    sharedApply(planningSetEach, work.pickupTargets, [
      (cap: AuthorityOriginalNpcPickupTarget) => this.#reviewPickupTargetData(work, cap),
    ])
    if (work.operation === 'read') {
      check(
        work.after === work.before &&
          work.budget === work.beforeBudget &&
          work.pump === work.beforePump &&
          work.cell === work.beforeCell &&
          work.generation === work.beforeGeneration &&
          work.partial === work.beforePartial &&
          !work.scheduler &&
          !work.started &&
          sharedApply(planningSetSize, work.steps, []) === 0,
        'readonly priority Work acquired effects',
      )
      readAuthorityOriginalNpcRunActorPriority(this.#scope().world, this, this.#scope(), work.draft, phase)
    }
  }
  static #receipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
    common: boolean,
  ): PreparedAuthorityOriginalNpcRunQueue {
    let terminal = false
    const step = (
      op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
    ) => {
      if (terminal || retired.has(token)) {
        check(op === 'discard', 'Queue receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'Queue receipt owner expired')
      value.#phase(token, common, op)
      // An undone common discard intentionally preserves outer quarantine.
      // Only actual release (or this guard's completed publication) is terminal.
      if (retired.has(token) || (!common && op === 'publish')) terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
      rollbackComplete: () => step('rollbackComplete'),
    })
  }
  #phase(
    token: object,
    common: boolean,
    op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
  ): void {
    check(!this.#busy && !this.#callback, 'Queue phase is nonreentrant')
    this.#busy = true
    try {
      const w = this.#pending
      check(w && w.token === token, 'Queue receipt expired')
      if (w.operation === 'read') {
        check(!common, 'readonly priority has no common mutation participant')
        if (op === 'preflightApply' || op === 'apply') {
          check(w.phase === 'sealed', 'Queue common finalizer was omitted')
          this.#review(w, 'sealed')
          if (op === 'apply') {
            w.receiptApplied = true
            w.phase = 'applied'
          }
          return
        }
        if (op === 'preflightRollback') {
          this.#review(
            w,
            w.phase === 'applied'
              ? 'applied'
              : w.phase === 'undone'
                ? 'undone'
                : w.phase === 'sealed'
                  ? 'sealed'
                  : 'live',
          )
          return
        }
        if (op === 'rollback') {
          check(w.phase !== 'undone', 'readonly Queue undo replay')
          this.#review(w, w.phase === 'applied' ? 'applied' : w.phase === 'sealed' ? 'sealed' : 'live')
          w.phase = 'undone'
          return
        }
        if (op === 'publish') {
          check(w.phase === 'applied', 'readonly priority was not applied')
          this.#review(w, 'applied')
          this.#world(w.draft, 'published')
          this.#release(w)
          return
        }
        if (op === 'rollbackComplete') {
          check(w.phase === 'undone', 'readonly Queue tail requires actual undo')
          this.#review(w, 'undone')
          this.#release(w)
          return
        }
        check(w.phase !== 'applied', 'undo readonly priority before release')
        this.#review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
        this.#release(w)
        return
      }
      if (!common) {
        if (op === 'preflightApply' || op === 'apply') {
          check(w.phase === 'sealed', 'Queue common finalizer was omitted')
          this.#review(w, 'sealed')
          if (op === 'apply') w.receiptApplied = true
          return
        }
        if (op === 'preflightRollback') {
          this.#review(
            w,
            w.phase === 'applied'
              ? 'applied'
              : w.phase === 'undone'
                ? 'undone'
                : w.phase === 'sealed'
                  ? 'sealed'
                  : 'live',
          )
          return
        }
        if (op === 'rollback') {
          check(w.phase !== 'applied', 'undo common Queue state first')
          this.#review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
          return
        }
        if (op === 'publish') {
          check(w.phase === 'applied', 'Queue common state was not installed')
          this.#review(w, 'applied')
          return
        }
        check(op === 'discard', 'abandonment guard has no explicit rollback tail')
        check(w.phase !== 'applied', 'undo Queue before abandonment release')
        this.#review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
        this.#release(w)
        return
      }
      if (op === 'preflightApply' || op === 'apply') {
        check(w.phase === 'sealed', 'Queue common phase replay')
        this.#review(w, 'sealed')
        if (op === 'apply') {
          check(w.receiptApplied, 'Queue requires its genuine enlisted guard')
          w.started = true
          this.#state = w.after
          this.#slotGeneration = w.generation
          this.#pump = w.pump
          this.#sharedCell = w.cell
          if (!w.scheduler) this.#budget = w.budget
          this.#partial = w.partial
          this.#retainedTarget = w.afterTarget
          w.phase = 'applied'
        }
        return
      }
      if (op === 'preflightRollback') {
        this.#review(
          w,
          w.phase === 'applied'
            ? 'applied'
            : w.phase === 'undone'
              ? 'undone'
              : w.phase === 'sealed'
                ? 'sealed'
                : 'live',
        )
        return
      }
      if (op === 'rollback') {
        check(w.phase === 'sealed' || w.phase === 'applied', 'Queue undo replay')
        if (w.phase === 'applied') {
          this.#review(w, 'applied')
          this.#state = w.before
          this.#slotGeneration = w.beforeGeneration
          this.#pump = w.beforePump
          this.#sharedCell = w.beforeCell
          if (!w.scheduler) this.#budget = w.beforeBudget
          this.#partial = w.beforePartial
          this.#retainedTarget = w.beforeTarget
        }
        w.phase = 'undone'
        return
      }
      if (op === 'publish') {
        check(w.phase === 'applied', 'Queue was not installed')
        this.#review(w, 'applied')
        this.#world(w.draft, 'published')
        this.#release(w)
        return
      }
      if (op === 'rollbackComplete') {
        check(w.phase === 'undone', 'Queue tail requires actual undo')
        this.#review(w, 'undone')
        this.#release(w)
        return
      }
      check(w.phase !== 'applied', 'undo Queue before common release')
      if (w.phase === 'undone') return // outer tail or enlisted discard owns final rewind proof
      this.#review(w, w.phase === 'sealed' ? 'sealed' : 'live')
      this.#release(w)
    } finally {
      this.#busy = false
    }
  }
  #release(work: Work): void {
    if (work.inventory) {
      const o = this.#options
      check(o, 'inventory grant Queue disposed before release')
      sharedApply(planningSetEach, work.inventory.grants, [
        (grant: AuthorityOriginalInventorySpeedGrant) =>
          releaseInventorySpeedGrant(grant, o.world, o.actor, work.draft, work.token),
      ])
      sharedApply(pickupSetClear, work.inventory.grants, [])
      work.inventory = null
      work.inventoryReceipt = null
    }
    work.pickupEffect = null
    work.pickupEffectReceipt = null
    const disposed = work.phase === 'applied' ? work.beforeTarget : work.afterTarget
    if (disposed && disposed !== this.#retainedTarget) this.#disposeRetainedTarget(disposed)
    sharedApply(planningSetEach, work.pickupTargets, [
      (cap: AuthorityOriginalNpcPickupTarget) => {
        const pin = sharedApply(pickupPinGet, this.#pickupTargetPins, [cap]) as PickupTargetPin | undefined
        if (pin) {
          disposeManagerPlanningAllocation(this.#scope().manager, pin.allocation)
          disposeAuthorityRawPlanningData(pin.raw)
          sharedApply(pickupPinDelete, this.#pickupTargetPins, [cap])
        }
      },
    ])
    sharedApply(pickupSetClear, work.pickupTargets, [])
    retired.add(work.token)
    for (const token of work.steps) steps.delete(token)
    work.steps.clear()
    this.#drafts.delete(work.draft)
    if (this.#pending === work) this.#pending = null
  }
  dispose(): void {
    check(
      !this.#checkpointRestore && !this.#registration && !this.#busy && !this.#callback && !this.#pending,
      'finish Queue/outer rollback before disposal',
    )
    this.#disposeRetainedTarget(this.#retainedTarget)
    this.#retainedTarget = null
    owners.delete(this)
    this.#motionCapsule = null
    this.#options = null
    this.#state = null
    this.#slotGeneration = 0
    this.#pump = coldPumpCell()
    this.#sharedCell = null
    this.#sharedGrant = null
    this.#ai = null
    this.#pickupEquipment = null
    this.#budget = { window: 0, initialized: false, count: 0, elapsed: 0 }
    this.#partial = 0
  }
}

const sharedBind = AuthorityOriginalNpcRunQueue.prototype.bindAnimationScheduler,
  sharedMode = AuthorityOriginalNpcRunQueue.prototype.usesSharedScheduler,
  sharedRequest = AuthorityOriginalNpcRunQueue.prototype.requestShared,
  sharedMoveNear = AuthorityOriginalNpcRunQueue.prototype.requestMoveNearShared,
  sharedStep = AuthorityOriginalNpcRunQueue.prototype.stepShared,
  sharedClock = AuthorityOriginalNpcRunQueue.prototype.readSharedClock,
  sharedExternal = AuthorityOriginalNpcRunQueue.prototype.readSharedExternal,
  sharedExternalStep = AuthorityOriginalNpcRunQueue.prototype.stepSharedExternal
export function bindAuthorityOriginalNpcRunAnimationScheduler(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  grant: object,
): void {
  sharedApply(sharedBind, owner, [world, grant])
}
export function readAuthorityOriginalNpcRunSharedBinding(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): boolean {
  return sharedApply(sharedMode, owner, [world])
}
export function readAuthorityOriginalNpcRunSharedClock(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): OriginalAnimationClock | null {
  return sharedApply(sharedClock, owner, [world])
}
export function requestAuthorityOriginalNpcRunShared(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: number,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(sharedRequest, owner, [target, opaque7, draft])
}
export function requestAuthorityOriginalNpcMoveNearShared(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: 1 | 3,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(sharedMoveNear, owner, [target, opaque7, draft])
}
export function stepAuthorityOriginalNpcRunSharedEvent(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['stepShared']> {
  return sharedApply(sharedStep, owner, [draft])
}
export function readAuthorityOriginalNpcRunSharedExternal(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): boolean {
  return sharedApply(sharedExternal, owner, [world])
}
export function stepAuthorityOriginalNpcRunSharedExternal(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['stepSharedExternal']> {
  return sharedApply(sharedExternalStep, owner, [draft])
}

const queuePumpCell = AuthorityOriginalNpcRunQueue.prototype.readPumpCell,
  queueStatus = AuthorityOriginalNpcRunQueue.prototype.readWorldStatus,
  stepRead = AuthorityOriginalNpcRunQueue.prototype.readStep,
  stepAssert = AuthorityOriginalNpcRunQueue.prototype.assertStep,
  stepAdjacent = AuthorityOriginalNpcRunQueue.prototype.adjacent,
  stepEffort = AuthorityOriginalNpcRunQueue.prototype.effort,
  stepEffect = AuthorityOriginalNpcRunQueue.prototype.effect

export function readAuthorityOriginalNpcRunStep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
): AuthorityOriginalNpcRunStepView {
  const p = proof(step, motion, draft, opcode)
  return stepRead.call(p.owner, p.binding, motion, draft)
}
export function assertAuthorityOriginalNpcRunStep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
  phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
): void {
  const b = steps.get(step),
    owner = b?.owner.deref()
  check(b && owner && b.opcode === opcode, 'unreviewed/expired physical step')
  stepAssert.call(owner, b, motion, draft, phase)
}
export function readAuthorityOriginalNpcRunAdjacent(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
  direction: number,
): OriginalRunNativePoint | null {
  const b = steps.get(step)
  check(b, 'unreviewed physical step')
  const p = proof(step, motion, draft, b.opcode)
  return stepAdjacent.call(p.owner, p.binding, motion, draft, location, direction)
}
export function reviewAuthorityOriginalNpcRunEffort(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  cost: number,
  kind: 'begin' | 'center' | 'crossing',
): 1 {
  const b = steps.get(step)
  check(b, 'unreviewed physical step')
  const p = proof(step, motion, draft, b.opcode)
  return stepEffort.call(p.owner, p.binding, motion, draft, cost, kind)
}
export function reviewAuthorityOriginalNpcRunCenter(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
): Readonly<{ trapped: boolean; slipped: boolean }> {
  const p = proof(step, motion, draft, '004305D0')
  return stepEffect.call(p.owner, step, p.binding, motion, draft, 'center', location) as Readonly<{
    trapped: boolean
    slipped: boolean
  }>
}
export function stageAuthorityOriginalNpcRunFootstep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  const p = proof(step, motion, draft, '004305D0')
  stepEffect.call(p.owner, step, p.binding, motion, draft, 'footstep')
}
export function stageAuthorityOriginalNpcRunSlip(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  const p = proof(step, motion, draft, '004305D0')
  stepEffect.call(p.owner, step, p.binding, motion, draft, 'slip')
}

export function readAuthorityOriginalNpcRunPumpCell(
  owner: AuthorityOriginalNpcRunQueue,
): AuthorityOriginalNpcRunPumpCell {
  return queuePumpCell.call(owner)
}

export function readAuthorityOriginalNpcRunQueueStatus(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): AuthorityOriginalNpcRunQueueStatus {
  return queueStatus.call(owner, world)
}

// Provider-owned post-class capsule bridge. Motion imports these TYPES only;
// World obtains this exact frozen bundle after module evaluation. No global
// provider registry, supplied callbacks or mint-from-DTO path exists.
const queueCapsuleCapture = AuthorityOriginalNpcRunQueue.prototype.captureMotionCapsule,
  queueCapsuleReview = AuthorityOriginalNpcRunQueue.prototype.reviewMotionCapsule,
  queueCapsuleAssert = AuthorityOriginalNpcRunQueue.prototype.assertMotionCapsule,
  capsuleDeref = WeakRef.prototype.deref,
  queuePlanningInstall = AuthorityOriginalNpcRunQueue.prototype.planningInstall,
  capsuleFrozen = Object.isFrozen,
  capsuleKeys = Reflect.ownKeys,
  capsuleDescriptor = Object.getOwnPropertyDescriptor,
  capsuleHasOwn = Object.hasOwn,
  capsuleProxy = types.isProxy
function motionCapsuleOwner(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  motion: AuthorityOriginalNpcMotion,
): AuthorityOriginalNpcRunQueue {
  check(
    capsule &&
      typeof capsule === 'object' &&
      !capsuleProxy(capsule) &&
      capsuleFrozen(capsule) &&
      capsuleKeys(capsule).length === 1,
    'genuine opaque Motion capsule required',
  )
  const d = capsuleDescriptor(capsule, 'owner')
  check(d && capsuleHasOwn(d, 'value') && !capsuleProxy(d.value), 'Motion capsule requires own weak owner')
  let owner: AuthorityOriginalNpcRunQueue | undefined
  try {
    owner = capsuleDeref.call(d.value) as AuthorityOriginalNpcRunQueue | undefined
  } catch {
    fail('Motion capsule owner is not a genuine WeakRef')
  }
  check(owner, 'Motion capsule owner expired')
  queueCapsuleReview.call(owner, capsule, motion, capturedRunMotionIntrinsics)
  return owner
}
function motionCapsuleStep(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
): void {
  const owner = motionCapsuleOwner(capsule, motion)
  check(steps.get(step)?.owner.deref() === owner, 'physical step belongs to another retained Queue capsule')
}
function readStepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
): AuthorityOriginalNpcRunStepView {
  motionCapsuleStep(capsule, step, motion)
  return readAuthorityOriginalNpcRunStep(step, motion, draft, opcode)
}
function assertStepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
  phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
): void {
  motionCapsuleStep(capsule, step, motion)
  assertAuthorityOriginalNpcRunStep(step, motion, draft, opcode, phase)
}
function adjacentWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
  direction: number,
): OriginalRunNativePoint | null {
  motionCapsuleStep(capsule, step, motion)
  return readAuthorityOriginalNpcRunAdjacent(step, motion, draft, location, direction)
}
function effortWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  cost: number,
  kind: 'begin' | 'center' | 'crossing',
): 1 {
  motionCapsuleStep(capsule, step, motion)
  return reviewAuthorityOriginalNpcRunEffort(step, motion, draft, cost, kind)
}
function centerWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
): Readonly<{ trapped: boolean; slipped: boolean }> {
  motionCapsuleStep(capsule, step, motion)
  return reviewAuthorityOriginalNpcRunCenter(step, motion, draft, location)
}
function footstepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  motionCapsuleStep(capsule, step, motion)
  stageAuthorityOriginalNpcRunFootstep(step, motion, draft)
}
function slipWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  motionCapsuleStep(capsule, step, motion)
  stageAuthorityOriginalNpcRunSlip(step, motion, draft)
}
function planningInstallWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  queuePlanningInstall.call(motionCapsuleOwner(capsule, motion), capsule, step, motion, draft)
}
const capturedRunMotionIntrinsics: AuthorityOriginalNpcRunMotionIntrinsics = Object.freeze({
  readStep: readStepWithCapsule,
  assertStep: assertStepWithCapsule,
  adjacent: adjacentWithCapsule,
  effort: effortWithCapsule,
  center: centerWithCapsule,
  footstep: footstepWithCapsule,
  slip: slipWithCapsule,
  planningInstall: planningInstallWithCapsule,
})
export function readAuthorityOriginalNpcRunMotionIntrinsics(): AuthorityOriginalNpcRunMotionIntrinsics {
  return capturedRunMotionIntrinsics
}
export function captureAuthorityOriginalNpcRunMotionCapsule(
  owner: AuthorityOriginalNpcRunQueue,
  motion: AuthorityOriginalNpcMotion,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): AuthorityOriginalNpcRunMotionCapsule {
  return queueCapsuleCapture.call(owner, motion, world)
}
export function assertAuthorityOriginalNpcRunMotionCapsule(
  owner: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  motion: AuthorityOriginalNpcMotion,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  queueCapsuleAssert.call(owner, capsule, motion, world, provider)
}

// Remaining World calls use invocation-only captured exports as well.
const initializeRunQueue = AuthorityOriginalNpcRunQueue.prototype.initialize,
  assertRunQueueBindings = AuthorityOriginalNpcRunQueue.prototype.assertBindings,
  disposeRunQueue = AuthorityOriginalNpcRunQueue.prototype.dispose,
  prepareRunQueueWorld = AuthorityOriginalNpcRunQueue.prototype.prepareFinalizedWorld,
  requestRunQueue = AuthorityOriginalNpcRunQueue.prototype.request,
  stepRunQueue = AuthorityOriginalNpcRunQueue.prototype.step,
  interruptRunQueue = AuthorityOriginalNpcRunQueue.prototype.interrupt,
  interruptUnselectedRunQueue = AuthorityOriginalNpcRunQueue.prototype.interruptUnselectedShared,
  inspectRunQueue = AuthorityOriginalNpcRunQueue.prototype.inspect
export function interruptAuthorityOriginalNpcRunUnselectedShared(
  owner: AuthorityOriginalNpcRunQueue,
  priority: number,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return interruptUnselectedRunQueue.call(owner, priority, draft)
}
export function initializeAuthorityOriginalNpcRunQueue(owner: AuthorityOriginalNpcRunQueue): void {
  initializeRunQueue.call(owner)
}
export function assertAuthorityOriginalNpcRunQueueBindings(
  owner: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): void {
  assertRunQueueBindings.call(owner, expected)
}
export function disposeAuthorityOriginalNpcRunQueue(owner: AuthorityOriginalNpcRunQueue): void {
  disposeRunQueue.call(owner)
}
export function prepareAuthorityOriginalNpcRunQueueFinalizedWorld(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcRunQueue | undefined {
  return prepareRunQueueWorld.call(owner, draft)
}
export function requestAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: number,
  animationMs: number,
  draft: ScriptTransactionDraft,
): boolean {
  return requestRunQueue.call(owner, target, opaque7, animationMs, draft)
}
export function stepAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  animationMs: number,
  scheduleBase: 'current' | 'previous-event',
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['step']> {
  return stepRunQueue.call(owner, animationMs, scheduleBase, draft)
}
export function interruptAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  animationMs: number,
  draft: ScriptTransactionDraft,
): void {
  interruptRunQueue.call(owner, animationMs, draft)
}
export function inspectAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
): ReturnType<AuthorityOriginalNpcRunQueue['inspect']> {
  return inspectRunQueue.call(owner)
}
const queueHasRetainedPickupTarget = AuthorityOriginalNpcRunQueue.prototype.hasRetainedPickupTarget
export function hasAuthorityOriginalNpcRunRetainedPickupTarget(owner: AuthorityOriginalNpcRunQueue): boolean {
  return sharedApply(queueHasRetainedPickupTarget, owner, [])
}

const queueGoalPolicy = AuthorityOriginalNpcRunQueue.prototype.assertGoalPolicy,
  queueGoalSlot = AuthorityOriginalNpcRunQueue.prototype.readGoalSlot
export function assertAuthorityOriginalNpcRunQueueGoalPolicy(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
): void {
  queueGoalPolicy.call(owner, world, actor)
}
export function readAuthorityOriginalNpcRunGoalSlot(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft | null,
): ReturnType<AuthorityOriginalNpcRunQueue['readGoalSlot']> {
  return queueGoalSlot.call(owner, world, draft)
}

const reserveQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.reserveRegistrationPrefix,
  completeQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.completeRegistrationPrefix,
  reviewQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.reviewRegistrationPrefix,
  captureQueueRegistrationOperands = AuthorityOriginalNpcRunQueue.prototype.captureRegistrationOperands
export function reserveAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): PreparedAuthorityOriginalNpcRunRegistration {
  return sharedApply(reserveQueueRegistrationPrefix, owner, [world, prefix])
}
export function completeAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  operation: AuthorityOriginalSourceRegistrationOperation,
): void {
  sharedApply(completeQueueRegistrationPrefix, owner, [receipt, operation])
}
export function reviewAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
): void {
  sharedApply(reviewQueueRegistrationPrefix, owner, [receipt])
}
export function captureAuthorityOriginalNpcRunRegistrationOperands(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  raw: AuthorityRawPlanningData,
): void {
  sharedApply(captureQueueRegistrationOperands, owner, [receipt, raw])
}
const reserveQueueRegistration = AuthorityOriginalNpcRunQueue.prototype.reserveRegistration
export function reserveAuthorityOriginalNpcRunRegistration(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcRunRegistration {
  return reserveQueueRegistration.call(owner, world, draft)
}

const runCheckpointSnapshot = AuthorityOriginalNpcRunQueue.prototype.snapshotShared,
  runCheckpointRestore = AuthorityOriginalNpcRunQueue.prototype.prepareSharedRestore,
  runCheckpointState = AuthorityOriginalNpcRunQueue.prototype.checkpointState,
  runRestoreState = AuthorityOriginalNpcRunQueue.prototype.restoreState
export function snapshotAuthorityOriginalNpcRunShared(
  owner: AuthorityOriginalNpcRunQueue,
): OriginalNpcRunSharedSnapshot {
  return sharedApply(runCheckpointSnapshot, owner, [])
}
export function prepareAuthorityOriginalNpcRunSharedRestore(
  owner: AuthorityOriginalNpcRunQueue,
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): PreparedAuthorityOriginalNpcRunRestore {
  return sharedApply(runCheckpointRestore, owner, [input, generation, expected])
}
export function readAuthorityOriginalNpcRunCheckpointState(
  owner: AuthorityOriginalNpcRunQueue,
): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  return sharedApply(runCheckpointState, owner, [])
}
export function readAuthorityOriginalNpcRunRestoreState(
  owner: AuthorityOriginalNpcRunQueue,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  return sharedApply(runRestoreState, owner, [generation, expected, phase])
}

const queuePrioritySlot = AuthorityOriginalNpcRunQueue.prototype.readPrioritySlot,
  queueActorPriority = AuthorityOriginalNpcRunQueue.prototype.readActorPriority
export function readAuthorityOriginalNpcRunPrioritySlot(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalNpcRunQueuePhase,
): ReturnType<AuthorityOriginalNpcRunQueue['readPrioritySlot']> {
  return sharedApply(queuePrioritySlot, owner, [world, draft, phase])
}
export function readAuthorityOriginalNpcRunQueueActorPriority(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sharedApply(queueActorPriority, owner, [world, actor, draft])
}

const controlRequest = AuthorityOriginalNpcRunQueue.prototype.isControlRequest
export function isAuthorityOriginalNpcRunControlRequest(
  queue: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(controlRequest, queue, [prepared, draft])
}
const pickupRequest = AuthorityOriginalNpcRunQueue.prototype.isPickupRequest
/** Exact sealed constructor entry only; no caller boolean or cleanup DTO. */
export function isAuthorityOriginalNpcRunPickupRequest(
  queue: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(pickupRequest, queue, [prepared, draft])
}
const inventoryChanged = AuthorityOriginalNpcRunQueue.prototype.notifyInventoryChanged,
  inventoryReceipt = AuthorityOriginalNpcRunQueue.prototype.isInventoryFlags
export function notifyAuthorityOriginalNpcRunInventoryChanged(
  owner: AuthorityOriginalNpcRunQueue,
  grant: AuthorityOriginalInventorySpeedGrant,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(inventoryChanged, owner, [grant, draft])
}
export function isAuthorityOriginalNpcRunInventoryFlags(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(inventoryReceipt, owner, [prepared, draft])
}
const equipmentChanged = AuthorityOriginalNpcRunQueue.prototype.notifyEquipmentChanged,
  equipmentReceipt = AuthorityOriginalNpcRunQueue.prototype.isEquipmentFlags
export function notifyAuthorityOriginalNpcRunEquipmentChanged(
  owner: AuthorityOriginalNpcRunQueue,
  ...args: Parameters<AuthorityOriginalNpcRunQueue['notifyEquipmentChanged']>
): void {
  sharedApply(equipmentChanged, owner, args)
}
export function isAuthorityOriginalNpcRunEquipmentFlags(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(equipmentReceipt, owner, [prepared, draft])
}

const pickupHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  pickupResolve = AuthorityRuntimeReferences.prototype.resolve,
  pickupAllocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  pickupReferenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  pickupGroundRead = AuthoritySourceGroundOrder.prototype.read,
  pickupItemView = InventoryOwnership.prototype.itemView,
  pickupPrepareTarget = AuthorityOriginalNpcRunQueue.prototype.preparePickupTarget,
  pickupReadTarget = AuthorityOriginalNpcRunQueue.prototype.readPickupTargetForCapture,
  pickupCaptureInputs = AuthorityOriginalNpcRunQueue.prototype.readPickupRegistrationCaptureInputs,
  pickupCaptureObjects = AuthorityOriginalNpcRunQueue.prototype.capturePickupRegistrationObjects
export function prepareAuthorityOriginalNpcPickupTarget(
  owner: AuthorityOriginalNpcRunQueue,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupTarget {
  return sharedApply(pickupPrepareTarget, owner, [target, draft])
}
export function readAuthorityOriginalNpcPickupTargetForCapture(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupTargetView {
  return sharedApply(pickupReadTarget, owner, [world, cap, draft])
}
export function readAuthorityOriginalNpcPickupRegistrationCaptureInputs(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupCaptureInputs {
  return sharedApply(pickupCaptureInputs, owner, [world, cap, draft])
}
export function captureAuthorityOriginalNpcPickupRegistrationObjects(
  owner: AuthorityOriginalNpcRunQueue,
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): readonly OriginalNotificationReference[] {
  return sharedApply(pickupCaptureObjects, owner, [cap, draft])
}

const pickupRequestShared = AuthorityOriginalNpcRunQueue.prototype.requestPickupShared
/** Real4356C0 entry into the existing common Run owner. Source agenda still
 * does not call this until geometry/effect/final ART/content identity compose. */
export function requestAuthorityOriginalNpcPickupShared(
  queue: AuthorityOriginalNpcRunQueue,
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return sharedApply(pickupRequestShared, queue, [target, draft])
}

const queuePickupRouteRead = AuthorityOriginalNpcRunQueue.prototype.readPickupRouteOperand,
  queuePickupRouteFlags = AuthorityOriginalNpcRunQueue.prototype.readPickupRouteCollisionFlags,
  queuePickupRouteReview = AuthorityOriginalNpcRunQueue.prototype.reviewPickupRouteSupplier
function pickupRouteOwner(permit: AuthorityOriginalNpcPickupRouteRead): AuthorityOriginalNpcRunQueue {
  const binding = sharedApply(pickupPinGet, pickupRouteReads, [permit]) as PickupRouteReadBinding | undefined,
    owner = binding ? pickupLive(binding.owner) : undefined
  check(owner && binding?.executing, 'foreign, copied or revoked pickup Route permit')
  return owner
}
export function readAuthorityOriginalNpcPickupRouteOperand(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupRouteOperand {
  return sharedApply(queuePickupRouteRead, pickupRouteOwner(permit), [permit, route, draft])
}
export function readAuthorityOriginalNpcPickupRouteCollisionFlags(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
): number {
  return sharedApply(queuePickupRouteFlags, pickupRouteOwner(permit), [permit, route, draft])
}
export function reviewAuthorityOriginalNpcPickupRouteSupplier<T>(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return sharedApply(queuePickupRouteReview, pickupRouteOwner(permit), [permit, route, draft, body])
}

const pickupBindEquipment = AuthorityOriginalNpcRunQueue.prototype.bindPickupEquipment,
  pickupReadEffect = AuthorityOriginalNpcRunQueue.prototype.readPickupEffectOperand,
  pickupEffectSupplier = AuthorityOriginalNpcRunQueue.prototype.reviewPickupEffectSupplier,
  pickupNotifyInsertion = AuthorityOriginalNpcRunQueue.prototype.notifyPickupInsertion,
  pickupEffectIsSealed = AuthorityOriginalNpcRunQueue.prototype.isPickupEffect,
  pickupEffectReadSealed = AuthorityOriginalNpcRunQueue.prototype.readPickupEffect
function pickupEffectOwner(
  expected: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
): AuthorityOriginalNpcRunQueue {
  const binding = sharedApply(pickupPinGet, pickupEffects, [permit]) as PickupEffectBinding | undefined,
    owner = binding && pickupLive(binding.owner)
  check(owner && owner === expected && binding?.executing, 'foreign, copied or revoked pickup effect permit')
  return owner
}
export function bindAuthorityOriginalNpcPickupEquipment(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): void {
  sharedApply(pickupBindEquipment, owner, [equipment, expected])
}
export function readAuthorityOriginalNpcPickupEffectOperand(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectOperand {
  return sharedApply(pickupReadEffect, pickupEffectOwner(owner, permit), [equipment, permit, draft])
}
export function reviewAuthorityOriginalNpcPickupEffectSupplier<T>(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return sharedApply(pickupEffectSupplier, pickupEffectOwner(owner, permit), [equipment, permit, draft, body])
}
export function notifyAuthorityOriginalNpcPickupInsertionCompleted(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  permit: AuthorityOriginalNpcPickupEffect,
  completion: AuthorityOriginalNpcEquipmentPickupCompletion,
  draft: ScriptTransactionDraft,
): void {
  sharedApply(pickupNotifyInsertion, pickupEffectOwner(owner, permit), [equipment, expected, permit, completion, draft])
}
export function isAuthorityOriginalNpcRunPickupEffect(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(pickupEffectIsSealed, owner, [prepared, draft])
}
export function readAuthorityOriginalNpcRunPickupEffect(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectFinalized {
  return sharedApply(pickupEffectReadSealed, owner, [prepared, draft])
}
