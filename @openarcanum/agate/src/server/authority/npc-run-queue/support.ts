// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { AuthorityEntity } from '../AuthorityTypes'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import type {
  AuthorityOriginalNpcEquipmentExpected,
  AuthorityOriginalNpcEquipmentPickupCompletion,
} from '../AuthorityOriginalNpcEquipment'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import Prototype from '../../../shared/entity/Prototype'
import Entity from '../../../shared/entity/Entity'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntityPlanningAllocationStamp,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership from '../InventoryOwnership'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from '../OriginalNotificationReferences'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidateRow,
} from '../AuthorityRuntimeReferences'
import type AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'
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
} from '../AuthorityOriginalNpcMotion'
import {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcRunInputs,
} from '../AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcPlannerInputs } from '../AuthorityOriginalNpcPlannerInputs'
import OriginalConversationState from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  captureAuthorityOriginalEmptyRegistrationClock,
  assertAuthorityOriginalEmptyRegistrationClock,
  type AuthorityOriginalEmptyRegistrationClock,
} from '../AuthorityOriginalSpellCasting'
import type AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerCheckpoint,
} from '../OriginalAnimationScheduler'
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
} from '../AuthorityOriginalNpcRouteWorld'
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
} from '../AuthorityOriginalSpellWorld'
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
} from '../OriginalQueuedRun'
import { findOriginalRunPath, type OriginalRunPlannerHost } from '../OriginalRunPlanner'
import type {
  AuthorityNpcPlanningBudgetReading,
  AuthorityNpcPlanningBudgetCheckpoint,
  OriginalNpcPlanningBudgetImage,
  OriginalNpcPlanningBudgetState,
} from '../AuthorityOriginalNpcPlanningBudget'
import { originalActorCollisionFlags } from '../OriginalActorCollision'
import { originalSpellRotationBetween } from '../OriginalSpellGeometry'
import type AuthorityOriginalNpcRunQueue from '../AuthorityOriginalNpcRunQueue'
import { stepAssert } from '../AuthorityOriginalNpcRunQueue'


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
export const pickupRetainedHasOwn = Object.hasOwn,
  pickupRegistryIsMap = types.isMap,
  pickupRegistryIsProxy = types.isProxy,
  pickupRegistryFreeze = Object.freeze
export const pickupBaseFlagNames = pickupRegistryFreeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  pickupItemFlagNames = pickupRegistryFreeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff))
export type PickupRegistry = ReadonlyMap<string, Entity>
/** Only the defining-owner slot admits its known accessor. Unknown accessors
 * retain the old refusal; exact before/candidate identity remains external. */
export function pickupManagerRegistry(manager: unknown): PickupRegistry | undefined {
  if (!manager || typeof manager !== 'object' || pickupRegistryIsProxy(manager)) return undefined
  const owned = readOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (owned) return owned
  const field = checkpointDescriptor(manager, 'entities')
  return field && pickupRetainedHasOwn(field, 'value') ? field.value : undefined
}
export function pickupActualRegistry(registry: unknown): registry is PickupRegistry {
  return (
    !!registry &&
    typeof registry === 'object' &&
    !pickupRegistryIsProxy(registry) &&
    (pickupRegistryIsMap(registry) || readOwnedRegistryGenerationMetadata(registry) !== null)
  )
}
export interface PickupRestoreRegistries {
  readonly before: PickupRegistry
  readonly candidate: PickupRegistry
}
/** A privately retained real Queue operand, never a saved handle claim.
 * The identity recipe deliberately excludes mutable LOCATION/parent/flags. */
export interface RetainedPickupTarget {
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
export interface PickupEffectRecord {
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
export interface PickupEffectBinding {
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
export const pickupEffects = new WeakMap<AuthorityOriginalNpcPickupEffect, PickupEffectBinding>()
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
export interface PickupRouteReadBinding {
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
export const pickupRouteReads = new WeakMap<AuthorityOriginalNpcPickupRouteRead, PickupRouteReadBinding>(),
  pickupRouteFlags = Object.freeze(
    'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
      ' ',
    ),
  ),
  pickupRouteFreeze = Object.freeze,
  pickupRoutePlanningCapture = ScriptEngine.prototype.captureNativePlanningState,
  pickupRoutePlanningAssert = ScriptEngine.prototype.assertNativePlanningState,
  pickupRoutePlanningRelease = ScriptEngine.prototype.releaseNativePlanningState
export interface PickupTargetPin {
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
export const pickupPinGet = WeakMap.prototype.get,
  pickupPinSet = WeakMap.prototype.set,
  pickupPinDelete = WeakMap.prototype.delete,
  pickupSetAdd = Set.prototype.add,
  pickupSetClear = Set.prototype.clear,
  pickupWeakDeref = WeakRef.prototype.deref,
  pickupSlotBytes = Uint8Array,
  pickupArrayMap = Array.prototype.map
export function pickupLive<T extends object>(ref: WeakRef<T>): T | undefined {
  return sharedApply(pickupWeakDeref, ref, [])
}
export const pickupErrorDefine = Object.defineProperty,
  pickupErrorIterator: typeof Symbol.iterator = Symbol.iterator,
  pickupErrorAggregate = AggregateError
export function pickupErrorAppend(errors: unknown[], value: unknown): void {
  pickupErrorDefine(errors, errors.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
export function pickupErrors(errors: readonly unknown[], message: string): AggregateError {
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
export interface QueueCheckpointRestore {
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

export interface QueueRegistrationPrefix {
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
export interface QueueRegistrationTerminal {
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
export const RegistrationPrefixWeakRef = WeakRef,
  RegistrationPrefixWeakMap = WeakMap,
  RegistrationPrefixWeakSet = WeakSet,
  RegistrationPrefixError = Error,
  registrationPrefixHas = WeakSet.prototype.has,
  registrationPrefixAdd = WeakSet.prototype.add
export const registrationPrefixReceipts = new RegistrationPrefixWeakMap<
  PreparedAuthorityOriginalNpcRunRegistration,
  { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
>()
export interface QueueRegistration {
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
export interface AiShape {
  readonly fields: {
    readonly object: object
    readonly key: PropertyKey
    readonly descriptor: PropertyDescriptor | undefined
  }[]
  readonly nodes: readonly [object, object | null][]
}
export interface SourceAi {
  readonly prototype: 17106 | 17262
  readonly body: 0 | 3
  readonly ordinaryProfile: 'source-human-lukan84-64' | 'source-halfogre-hench85-71'
  readonly id: number
  readonly packet: OriginalSocialCatalog['aiPackets']['rows'][number]
  readonly shape: AiShape
}
export interface SearchBudget {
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
export const coldPumpCell = (): AuthorityOriginalNpcRunPumpCell =>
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
export interface Work {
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
export interface StepBinding {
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
export const steps = new WeakMap<AuthorityOriginalNpcRunStep, StepBinding>(),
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
export const equipmentFreeze = Object.freeze,
  EquipmentWeakRef = WeakRef
export let equipmentPickupExecuteRead:
    | typeof import('../AuthorityOriginalNpcEquipment').executeAuthorityOriginalNpcEquipmentPickupEffect
    | undefined,
  equipmentPickupCompletionRead:
    | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentPickupCompletion
    | undefined
export function equipmentPickupExecute(
  ...args: Parameters<typeof import('../AuthorityOriginalNpcEquipment').executeAuthorityOriginalNpcEquipmentPickupEffect>
) {
  const read = (equipmentPickupExecuteRead ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).executeAuthorityOriginalNpcEquipmentPickupEffect)
  return read(...args)
}
export function equipmentPickupCompletion(
  ...args: Parameters<
    typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentPickupCompletion
  >
) {
  const read = (equipmentPickupCompletionRead ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentPickupCompletion)
  return read(...args)
}
export const InventoryGrantSet = Set
export let inventorySpeedGrantRead:
    | typeof import('../AuthorityOriginalInventorySpeed').assertAuthorityOriginalInventorySpeedGrant
    | undefined,
  inventorySpeedGrantRetain:
    | typeof import('../AuthorityOriginalInventorySpeed').retainAuthorityOriginalInventorySpeedGrant
    | undefined,
  inventorySpeedGrantRelease:
    | typeof import('../AuthorityOriginalInventorySpeed').releaseAuthorityOriginalInventorySpeedGrant
    | undefined
export function inventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  staging = false,
): void {
  const read = (inventorySpeedGrantRead ??= (
    require('../AuthorityOriginalInventorySpeed') as typeof import('../AuthorityOriginalInventorySpeed')
  ).assertAuthorityOriginalInventorySpeedGrant)
  sharedApply(read, undefined, [grant, world, actor, draft, staging])
}
export function retainInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  const retain = (inventorySpeedGrantRetain ??= (
    require('../AuthorityOriginalInventorySpeed') as typeof import('../AuthorityOriginalInventorySpeed')
  ).retainAuthorityOriginalInventorySpeedGrant)
  sharedApply(retain, undefined, [grant, world, actor, draft, work])
}
export function releaseInventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  work: object,
): void {
  const release = (inventorySpeedGrantRelease ??= (
    require('../AuthorityOriginalInventorySpeed') as typeof import('../AuthorityOriginalInventorySpeed')
  ).releaseAuthorityOriginalInventorySpeedGrant)
  sharedApply(release, undefined, [grant, world, actor, draft, work])
}
export let equipmentEnrollmentRead:
  | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
export function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentRead ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
export const optionKeys = [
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
export function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC Run queue: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_RUN_QUEUE' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function missing(leaf: string): never {
  return fail('reached Source hook is not yet bound: ' + leaf)
}
export function sync<T>(value: T): T {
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
export function integer(value: unknown, min = 0, max = 0xffffffff): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max,
    'bounded native scalar required',
  )
  return value
}
export const signed = (n: unknown) => integer(n, -0x80000000, 0x7fffffff),
  clock = () => Math.floor(now()) >>> 0
export function point(value: OriginalRunNativePoint): OriginalRunNativePoint {
  check(value && typeof value === 'object' && !types.isProxy(value), 'native LOCATION required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  check(
    low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value') && Reflect.ownKeys(value).length === 2,
    'LOCATION requires exact own DATA',
  )
  return Object.freeze({ low: integer(low.value), high: integer(high.value) })
}
export const pair = (p: OriginalRunNativePoint) => [p.low, p.high] as const,
  fromPair = (p: readonly [number, number]) => point({ low: p[0], high: p[1] }),
  same = (a: OriginalRunNativePoint, b: OriginalRunNativePoint) => a.low === b.low && a.high === b.high
export function frozen<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const row of Object.values(value)) frozen(row)
    Object.freeze(value)
  }
  return value
}
export function proof(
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

export const checkpointDescriptor = Object.getOwnPropertyDescriptor,
  checkpointKeys = Reflect.ownKeys,
  checkpointPrototype = Object.getPrototypeOf,
  checkpointDefine = Object.defineProperty,
  checkpointCreate = Object.create,
  checkpointArray = Array.isArray
export function savedRecord(input: unknown, names: readonly string[]): Record<string, unknown> {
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
export function savedList(input: unknown, maximum: number): unknown[] {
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
export function savedBoolean(input: unknown): boolean {
  check(typeof input === 'boolean', 'saved Run boolean required')
  return input
}
export function savedText(input: unknown): string {
  check(
    typeof input === 'string' && input.length > 0 && input.length <= 2048 && !/[\x00-\x1f\x7f]/.test(input),
    'saved Run actor/reference identity required',
  )
  return input
}
export function savedPolicy(input: unknown): AuthorityOriginalNpcRunQueuePolicy {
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

export function savedState(input: unknown, pickup = false): OriginalNpcRunSavedState {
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
export function decodeSavedRunState(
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
export function encodeSavedRunState(s: OriginalQueuedRunState): OriginalNpcRunSavedState {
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
export function savedPump(input: unknown, state: OriginalQueuedRunState, generation: number): AuthorityOriginalNpcRunPumpCell {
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

export function savedPickupTarget(input: unknown): OriginalNpcPickupSavedTarget {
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

export function sameDescriptor(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
export function pinAi(shape: AiShape, object: object, key: PropertyKey): unknown {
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
export function reviewAi(shape: AiShape): void {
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
