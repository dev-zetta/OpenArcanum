import { readAuthorityOriginalNativePortalOperands } from './AuthorityOriginalSpellWorld'
import { notifyAuthorityOriginalNativeAttack } from './AuthorityOriginalSpellWorld'
import {
  invokeAuthorityOriginalNativeMeleeEvent,
  applyAuthorityOriginalNativeMeleeDamage,
  renderAuthorityOriginalNativeMeleeHit,
} from './AuthorityOriginalSpellWorld'
import { rollOriginalWeaponDamage } from '../combat/OriginalRangedAttack'
import { originalWeaponDamageRange } from '../combat/OriginalWeaponDamage'
import { readAuthorityResourceSourceNpcDamageBonus } from './AuthorityResources'
import { originalHitEffects } from '../combat/OriginalHitEffects'
import { setOriginalUseObjectRange, copyOriginalUseObjectTarget } from './OriginalUseObject'
import { sourceNpcPortalApproachCount } from './SourceNpcPortalApproach'
import { queueAuthorityOriginalSourcePortal } from './AuthorityOriginalSpellWorld'
import { stageAuthorityOriginalNativeRunningFatigue } from './AuthorityOriginalSpellWorld'
import {
  readAuthorityNpcRecipientCleanupPolicy,
  readAuthorityNpcRecipientCleanupMotionContent,
  resetAuthorityOriginalNativeFleeMode,
  readAuthorityOriginalNativeFleeResetWordClaim,
} from './AuthorityOriginalSpellWorld'
import {
  isAuthorityOriginalRecipientFleeCleanup,
  readAuthorityOriginalAttackPayloadPlanningRollbackPhase,
} from './AuthorityOriginalAttackPayload'
import { readAuthorityResourceOriginalNpcFatigueState } from './AuthorityResources'
import {
  requestOriginalNativeMove,
  prepareOriginalNativeRunTo,
  completeOriginalNativeRunTo,
} from './OriginalNativeMoveRequest'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from './OriginalActorRotation'
import {
  reserveAuthorityOriginalAttackProjectilePresentation,
  stageAuthorityOriginalAttackProjectileArt,
} from './AuthorityOriginalSpellWorld'
import { refreshOriginalPointObjectColor, originalObjectBrightness24 } from './OriginalObjectColor'
import { originalWeaponRange } from '../combat/OriginalWeaponRange'
import { maintainOriginalNpcDefenderEquipment } from './OriginalNpcDefenderEquipment'
import { readAuthorityOriginalNativeActorEquipmentBindings } from './AuthorityOriginalSpellWorld'
import { readAuthorityAmmoOwnerIdentity } from './AuthorityAmmo'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../combat/OriginalCritterPerception'
import { readAuthorityOriginalSourceAttackPerceptionRay } from './AuthorityOriginalSpellWorld'
import {
  processOriginalRangedReleaseWithImpact,
  type OriginalRangedReleaseHost,
  type OriginalProjectileStart,
} from '../combat/OriginalRangedAttack'
import {
  assertAuthorityProjectileBirthOwner,
  createAuthorityProjectileBirth,
  stageAuthorityProjectileCombatWord,
  stageAuthorityProjectileWeapon,
  prepareAuthorityProjectileCurrentArt,
  readAuthorityPendingProjectile,
} from './AuthorityProjectileBirths'
import {
  originalRangedProcessingAllowed,
  originalDefaultRangedSceneryAid,
  startOriginalCombatProjectile,
} from '../combat/OriginalProjectileLifecycle'
import { originalProjectileTrajectoryDirection } from '../combat/OriginalProjectileTrajectory'
import { orientOriginalProjectileArt } from '../combat/OriginalProjectileArt'
import {
  originalItemAdjustedMagicValue,
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../combat/OriginalArmorClass'
import { originalTalkDistance } from '../dialogue/OriginalDialogueRange'
import { readAuthorityOriginalPcArmorClass, type OriginalPcArmorClassReading } from './AuthorityOriginalPcArmorClass'
import { startOriginalAttackWeaponEyeCandy } from '../combat/OriginalAttackWeaponEffects'
import { readOriginalWeaponEyeCandyEntry, readOriginalWeaponProjectileSpeed } from './OriginalWeaponEyeCandyContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import { requestOriginalFidget } from '../combat/OriginalFidget'
import {
  beginOriginalFidgetAnimation,
  updateOriginalFidgetAnimation,
  continueOriginalFidgetAnimation,
} from '../combat/OriginalFidgetAnimation'
import { continueOriginalActorAfterInterrupt } from '../combat/OriginalActorPostInterrupt'
import {
  originalCritterCanAct,
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterHasInvertedVision,
} from '../../shared/scripting/OriginalCritterConditions'
import {
  enterOriginalCombatMode,
  readOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../combat/OriginalCombatMode'
import { originalAttackFaceTarget, originalAttackFaceFleeTarget } from '../combat/OriginalAttackFaceTarget'
import {
  originalAttackStopFlee,
  refreshOriginalNpcFleeAi,
  type OriginalNpcFleeRefreshHost,
} from '../combat/OriginalNpcFleeStop'
import { readOriginalNpcThreatMode } from '../combat/OriginalNpcImpactReaction'
import { interruptOriginalActorGoalsOfType, decideOriginalActorGoalInterrupt } from './OriginalActorGoalSlots'
import {
  originalCurrentAidWeapon,
  originalCurrentAidAnimation,
  originalCurrentAidSize,
  originalCurrentAidRotation,
  originalCurrentAidAnimationChange,
  withOriginalCritterAidRotation,
} from '../../shared/entity/OriginalCurrentAid'
import type { AuthorityOriginalNpcPlanningReservation } from './AuthorityOriginalNpcPlanningImage'
import {
  assertAuthorityOriginalProjectilePlanningRegistration,
  type AuthorityOriginalProjectileRegistration,
  type AuthorityOriginalAttackPlanningServices,
} from './AuthorityOriginalSpellWorld'
import { types } from 'node:util'
import { originalAttackFleePath } from '../combat/OriginalAttackFleePath'
import { originalCurrentWeaponHitPoints, originalMaximumWeaponHitPoints } from '../combat/OriginalWeaponCondition'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../combat/OriginalCriticalEffects'
import {
  readAuthorityOriginalNativeSoundPolicy,
  stageAuthorityOriginalNativePcDodge,
} from './AuthorityOriginalSpellWorld'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type Entity from '../../shared/entity/Entity'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from './AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalAttackRangedEnvironment,
  useAuthorityOriginalSourceAttackFate,
  readAuthorityOriginalSourceAttackPcDodge,
  readAuthorityOriginalSourceNativeObjectColor,
  stageAuthorityOriginalSourceNativeObjectColor,
  readAuthorityOriginalSourceNativeLightAmbient,
  readAuthorityOriginalSourceAttackNativePointLight,
  readAuthorityOriginalAttackWeaponEyeCandyContent,
  stageAuthorityOriginalSourcePcCombatWord,
  readAuthorityOriginalSourcePcCombatArt,
  readAuthorityOriginalSourceActorWords,
  readAuthorityOriginalSourceCombatState,
  stageAuthorityOriginalSourceCombatState,
  readAuthorityOriginalAttackProcessingMode,
  readAuthorityOriginalAttackActionMode,
  readAuthorityOriginalAttackMotionContent,
  stopAuthorityOriginalAttackAction,
  searchAuthorityOriginalAttackNativePath,
  captureAuthorityOriginalAttackPlanningServices,
  readAuthorityOriginalSourceAttackInputOwners,
  readAuthorityOriginalSourceAttackNativeOwners,
  assertAuthorityOriginalSourceAttackNativeMetadata,
  traceAuthorityOriginalSourceAttackNativeRay,
  readAuthorityOriginalSourceAttackCurrentAidOwner,
  assertAuthorityOriginalAttackPresentationBindings,
  stageAuthorityOriginalAttackWordPresentation,
  stageAuthorityOriginalAttackOffsetPresentation,
  stageAuthorityOriginalAttackLocationPresentation,
  stageAuthorityOriginalAttackMutationPresentation,
  stageAuthorityOriginalAttackFrameInvalidation,
  stageAuthorityOriginalAttackCrossingRefresh,
} from './AuthorityOriginalSpellWorld'
import AuthorityRuntimeReferences, {
  reserveAuthorityPendingProjectileReference,
  readAuthorityPendingProjectileReference,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type PreparedRuntimeReferences,
} from './AuthorityRuntimeReferences'
import { readAuthorityOriginalSourceAttackRestoreOwners } from './AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceMoveAdmission,
  readAuthorityOriginalSourceAttackTargetPcLeader,
} from './AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import { readAuthorityPartyPlacementPhysical, type PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readOriginalNativeCombatCheckpoint } from './OriginalNativeCombatCheckpoint'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcMotionTerms,
  readAuthorityResourceSourceNpcPerception,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourcePcConstitution,
} from './AuthorityResources'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from './AuthoritySourceGroundOrder'
import AuthorityOriginalSourceAttackInputs, {
  assertAuthorityOriginalSourceAttackInputBindings,
  assertAuthorityOriginalSourceAttackInputMetadata,
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  readAuthorityOriginalSourceAttackMovementTerms,
  captureAuthorityOriginalSourceAttackPlanningData,
  assertAuthorityOriginalSourceAttackPlanningData,
  releaseAuthorityOriginalSourceAttackPlanningData,
  type AuthorityOriginalSourceAttackPlanningData,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from './AuthorityOriginalSourceAttackInputs'
import {
  readAuthorityOriginalAttackRequest,
  captureAuthorityOriginalAttackPayloadRequestPlanningWork,
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  captureAuthorityOriginalAttackPayloadPlanningWork,
  assertAuthorityOriginalAttackPayloadPlanningWork,
  releaseAuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackRequest,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackPort,
  type AuthorityOriginalAttackRequestReading,
  type AuthorityOriginalAttackCallbackReading,
} from './AuthorityOriginalAttackPayload'
import {
  originalAttackNextTileInterrupt,
  originalAttackSlot400Interrupt,
  type OriginalAttackNextTileHost,
} from '../combat/OriginalAttackNextTile'
import {
  originalAttackUpdateMove,
  originalAttackCleanupMovement,
  originalAttackReachedCenter,
  originalAttackContinueMovement,
  originalAttackNextCritterFrame,
  type OriginalAttackMoveUpdateHost,
} from '../combat/OriginalAttackMoveUpdate'
import { originalAttackBeginMove, type OriginalAttackMoveBeginHost } from '../combat/OriginalAttackMoveBegin'
import { originalAttackSelectMoveAnimation, originalAttackMoveFrameInterval } from '../combat/OriginalAttackMoveTiming'
import { originalEffectiveCritterSpeed } from '../../shared/character/OriginalCritterSpeed'
import { foldOriginalResourceEffects } from '../../shared/character/OriginalCritterResources'
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellRotationBetween,
} from './OriginalSpellGeometry'
import {
  withAuthorityRawPlanningExecutionIdentities,
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  assertOriginalSourceAttackMotionContentPlanningMetadata,
  readBoundOriginalSourceAttackMotionClip,
  validateBoundOriginalSourceAttackMotionArt,
  type OriginalSourceAttackMotionContent,
} from './OriginalSourceAttackMotionContent'
import { lookupOriginalActorSound } from './OriginalActorSound'
import { originalInventoryItemWeight } from '../trade/OriginalInventoryGrid'
import {
  readOriginalRouteTerrainBlocked,
  readOriginalRouteTerrainSoundType,
  readOriginalRouteTerrainSlippery,
} from './OriginalItemBirthTerrain'
import {
  originalActorCollisionFlags,
  originalActorCollisionBlocked,
  originalActorCollisionTraversal,
  originalActorCollisionPortalBlocker,
  type OriginalActorCollisionHost,
} from './OriginalActorCollision'
import { queryOriginalActorScenery, originalActorSceneryArtRotation } from './OriginalActorScenery'
import { originalAttackCleanup } from '../combat/OriginalAttackCleanup'
import {
  selectOriginalAttackAid,
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
  type OriginalAttackCallbacksHost,
} from '../combat/OriginalAttackCallbacks'
import { canContinueOriginalAttack } from '../combat/OriginalAttackContinuation'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
  originalAttackApproachSound,
  originalAttackUsesRangedWeapon,
} from '../combat/OriginalAttackApproach'
import { originalAttackNearCollision } from '../combat/OriginalAttackNearCollision'
import {
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
  type OriginalAttackBeginHost,
  type OriginalAttackUpdateHost,
} from '../combat/OriginalAttackAnimation'
import { originalAttackCostFromWeaponSpeed } from '../combat/OriginalAttackCost'
import {
  originalAttackPlanApproach,
  originalAttackUpdateApproachTarget,
  type OriginalAttackPathData,
} from '../combat/OriginalAttackPath'
import { originalMoveNearObjectPath, originalMoveTarget } from '../combat/OriginalMoveNearPath'
import { prepareOriginalActorPath } from '../combat/OriginalActorPathParameters'
import { originalAttackProbePath, originalAttackLocationPath } from '../combat/OriginalAttackProbePath'
import { initializeOriginalAttackPath } from '../combat/OriginalAttackPathInitialization'
import { originalSocialActor, originalSocialInt, assertOriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import type { AuthorityOriginalAttackPlannerReservation } from './AuthorityOriginalAttackPlannerInputs'
import {
  originalAttackTargetAlive,
  originalAttackFinish,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackAutoRepeat,
} from '../combat/OriginalAttackCallbacks'
import { selectOriginalActorAnimation } from '../combat/OriginalActorAnimationSelection'
import AuthorityAmmo from './AuthorityAmmo'
import { releaseOriginalAttackFromFrame } from '../combat/OriginalAttackRelease'
import { resolveOriginalAttack, type OriginalAttackResolutionHost } from '../combat/OriginalAttackResolution'
import {
  readAuthorityResourceSourceCombatSkillTerms,
  readAuthorityResourceSourceSpecialFold,
} from './AuthorityResources'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
  originalSourceBackstabLevel,
} from '../combat/OriginalSourceCombatSkill'
import { qualifiesOriginalBackstab } from '../combat/OriginalAttackBackstab'
import { processOriginalMeleeAttack } from '../combat/OriginalMeleeAttack'
import { originalImpactSound } from '../combat/OriginalImpactSound'
import {
  performOriginalCombatSkill,
  type OriginalCombatSkillHost,
  type OriginalCombatSkillContext,
} from '../combat/OriginalCombatSkill'
import { readAuthorityResourceSourceAptitudeTerms } from './AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../combat/OriginalSourceAptitude'
import { readOriginalRouteTerrainAptitudeAdjustment } from './OriginalItemBirthTerrain'
import {
  originalAttackWeaponSkill,
  originalAttackReleaseSound,
  originalAttackAmmoType,
  originalAttackItemFailureChance,
  originalAttackInterferenceChance,
  type OriginalAttackItemHost,
} from '../combat/OriginalAttackItem'
import { initializeOriginalCombatContext, type OriginalCombatContextHost } from '../combat/OriginalAttackAnimation'
import type { OriginalCombatContext, OriginalCombatObjectId } from '../combat/OriginalCombatContext'
import { readOriginalAttackReleaseScope, readOriginalAttackGoalTable } from './OriginalAttackGoalRun'

const readNativeAmmoAmount = AuthorityAmmo.prototype.amount,
  consumeNativeAmmo = AuthorityAmmo.prototype.consume
type WorldOwners = ReturnType<typeof readAuthorityOriginalSourceAttackInputOwners>
interface OriginalConstitutionSaveReading {
  readonly id: string
  readonly current: number
  readonly maximum: number
  readonly minimum: number
  readonly roll: number
  readonly modifier: number
  readonly saved: boolean
}
export interface AuthorityOriginalAttackNativeBindings extends WorldOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly inputs: AuthorityOriginalSourceAttackInputs
  readonly actor: AuthorityEntity
  readonly engine: ScriptEngine
}
export interface AuthorityOriginalAttackNativeActorState {
  readonly currentAid: number
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly spellFlags: number
  readonly screenOffset: readonly [number, number]
  readonly location: Readonly<{ low: number; high: number }>
  readonly revision: number
}
interface ActorWork {
  draft: ScriptTransactionDraft | null
  readonly options: WeakRef<AuthorityOriginalAttackNativeBindings>
  readonly before: AuthorityOriginalAttackNativeActorState
  after: AuthorityOriginalAttackNativeActorState
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  guardApplied: boolean
}
interface ActorRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalAttackNativeBindings
  readonly placement: PreparedPartyPlacement
  readonly motionContent: OriginalSourceAttackMotionContent
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly after: AuthorityOriginalAttackNativeActorState
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly registry: ReadonlyMap<string, Entity>
  readonly beforeHandle: Readonly<{ low: number; high: number }>
  readonly afterHandle: Readonly<{ low: number; high: number }>
  readonly beforeEpoch: string
  readonly afterEpoch: string
  phase: 'prepared' | 'applied' | 'undone'
}
export type AuthorityOriginalAttackActorWrite =
  | 'rawCurrentAid'
  | 'currentAid'
  | 'critterFlags'
  | 'critterFlags2'
  | 'spellFlags'
  | 'screenOffset'
  | 'location'
  | 'locationPose'
type ActorWrite = AuthorityOriginalAttackActorWrite
export interface AuthorityOriginalAttackNativeMutation {
  readonly field: ActorWrite
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly after: AuthorityOriginalAttackNativeActorState
}
interface ActiveMutation extends AuthorityOriginalAttackNativeMutation {
  readonly token: AuthorityOriginalAttackCallback
  readonly draft: ScriptTransactionDraft
  readonly work: ActorWork
}
declare const nativePlanningCaptureBrand: unique symbol
/** Read-only actual callback/Work/Source capture. A route and complete world
 * planning image are independent requirements; this grants no actor setter. */
export interface AuthorityOriginalAttackPlanningCapture {
  readonly [nativePlanningCaptureBrand]: true
}
export interface AuthorityOriginalAttackNativeCrossingClaim {
  readonly capture: AuthorityOriginalAttackPlanningCapture
  readonly services: AuthorityOriginalAttackPlanningServices
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly location: Readonly<{ low: number; high: number }>
  readonly screenOffset: readonly [number, number]
  readonly actorFlags: number
}
interface PlanningCapture {
  readonly origin: 'callback' | 'request'
  readonly owner: WeakRef<AuthorityOriginalAttackNative>
  readonly options: WeakRef<AuthorityOriginalAttackNativeBindings>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly candidate: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly allocation: WeakRef<EntitySpatialAllocationStamp>
  readonly inputs: WeakRef<AuthorityOriginalSourceAttackInputs>
  readonly source: AuthorityOriginalSourceAttackPlanningData
  readonly payload: AuthorityOriginalAttackPayloadPlanningWork
  artwork: AuthorityOriginalCurrentAidAttackPlanningState | null
  services: AuthorityOriginalAttackPlanningServices | null
  moveQueries: { assert(rewound: boolean): void; dispose(): void }[]
  images: AuthorityOriginalNpcPlanningReservation[]
  sceneImage: AuthorityOriginalNpcPlanningReservation | null
  sceneryImage: AuthorityOriginalNpcPlanningReservation | null
  collisionImage: AuthorityOriginalNpcPlanningReservation | null
  movementImage: AuthorityOriginalNpcPlanningReservation | null
  nextTileImage: AuthorityOriginalNpcPlanningReservation | null
  parameters: AuthorityOriginalAttackPlannerReservation | null
  movementRaw: AuthorityRawPlanningData | null
  motionContent: OriginalSourceAttackMotionContent | null
}
interface PlanningCursor {
  readonly cap: AuthorityOriginalAttackPlanningCapture
  readonly scope: AuthorityOriginalSourceAttackReadScope
  readonly draft: ScriptTransactionDraft
}
const nativePlanning = new WeakMap<AuthorityOriginalAttackPlanningCapture, PlanningCapture>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  NativeSet = Set,
  planningAdd = Set.prototype.add,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach,
  planningSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!
type Invocation = AuthorityOriginalAttackRequestReading | AuthorityOriginalAttackCallbackReading
const NativeWeakRef = WeakRef,
  nativeDeref = WeakRef.prototype.deref,
  apply = Reflect.apply,
  freeze = Object.freeze,
  defineTerm = Object.defineProperty,
  assertDraft = ScriptEngine.prototype.assertDraft,
  referenceResolve = AuthorityRuntimeReferences.prototype.resolve,
  referenceHandle = AuthorityRuntimeReferences.prototype.handleFor,
  groundRows = AuthoritySourceGroundOrder.prototype.queryLoadedRows,
  groundRevision = AuthoritySourceGroundOrder.prototype.queryRevision,
  captureMoveScript = ScriptEngine.prototype.captureNativePlanningState,
  assertMoveScript = ScriptEngine.prototype.assertNativePlanningState,
  metadataMoveScript = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  releaseMoveScript = ScriptEngine.prototype.releaseNativePlanningState
function fail(operation: string): never {
  throw Object.assign(new Error('Original Source attack: ' + operation), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function i32(n: unknown): number {
  check(
    typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff,
    'signed32 native operand required',
  )
  return n
}
function word(n: unknown): number {
  check(
    typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0xffffffff,
    'native DWORD operand required',
  )
  return n >>> 0
}

export interface OriginalNativePortalDecision {
  readonly actorId: string
  readonly portalId: string
  readonly handle: Readonly<{ low: number; high: number }>
  readonly clockNative: number
  readonly goal: number
  readonly row: number
  readonly callback: number
  readonly result: 0 | 1
  readonly permissionCode: number | null
}
/** Genuine Source operation owner, paired by the actual World with one shared
 * payload. The immutable loader fields remain provenance. Current actor words
 * belong here; Source input DTOs and numeric goal scopes cannot write them.
 * Unsupported reached native operations fault the real ScriptDraft. */
export default class AuthorityOriginalAttackNative {
  #options: AuthorityOriginalAttackNativeBindings | null
  #state: AuthorityOriginalAttackNativeActorState | null
  #pending: ActorWork | null = null
  #restore: ActorRestore | null = null
  #restoreReservation: object | null = null
  #restoreTransitioning = false
  readonly #retiredRestores = new WeakSet<object>()
  #runningFatigueWrite: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly claim: Readonly<{ actor: AuthorityEntity; beforeDamage: number; requestedDamage: number }>
  } | null = null
  #mutation: ActiveMutation | null = null
  #recipientMutation: {
    world: AuthorityOriginalSpellWorld
    draft: ScriptTransactionDraft
    work: ActorWork
    mutation: AuthorityOriginalAttackNativeMutation
  } | null = null
  #recipientCombatMutation: {
    world: AuthorityOriginalSpellWorld
    draft: ScriptTransactionDraft
    work: ActorWork
    mutation: AuthorityOriginalAttackNativeMutation
  } | null = null
  #allocation: EntitySpatialAllocationStamp | null = null
  readonly #planningCaps = new NativeSet<AuthorityOriginalAttackPlanningCapture>()
  readonly #releaseReadings = new WeakMap<ScriptTransactionDraft, object>()
  #lastReleaseDiagnostic: Readonly<{
    flags: number
    skill: number
    damage: readonly number[]
    totalDamage: number
    skills: readonly Readonly<{
      kind: 'chance' | 'training'
      id: string
      skill: number
      packed: number
      level: number
      training: number
      chance: number
    }>[]
    rolls: readonly Readonly<{ low: number; high: number; value: number }>[]
    armor: readonly Readonly<{ id: string; value: number }>[]
    lighting: readonly Readonly<{ kind: string; value: number }>[]
    constitutionSaves: readonly OriginalConstitutionSaveReading[]
  }> | null = null
  #meleeCriticalResolver: (() => void) | null = null
  #projectileStart: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly request: Readonly<OriginalProjectileStart>
    readonly context: OriginalCombatContext
    readonly target: AuthorityEntity
  } | null = null
  #releaseNotification: Readonly<{
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    context: OriginalCombatContext
    actor: AuthorityEntity
    target: AuthorityEntity
    loudness: 0 | 1 | 2
  }> | null = null
  #meleeOperation: Readonly<{
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    context: OriginalCombatContext
    actor: AuthorityEntity
    target: AuthorityEntity
    originalTarget: AuthorityEntity
    criticalMiss: boolean
    operation: 'event' | 'damage' | 'effects'
    event?: Readonly<{
      triggererId: OriginalCombatObjectId
      attacheeId: OriginalCombatObjectId
      extraId: OriginalCombatObjectId
      slot: number
      argument: number
    }>
  }> | null = null
  #planningCursor: PlanningCursor | null = null
  #planningCaptured = 0
  #planningReleased = 0
  #planningPreflights = 0
  #planningRewinds = 0
  #active = 0
  #busy = false
  #frameWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly cap: AuthorityOriginalAttackPlanningCapture
    phase: 'advance' | 'invalidate'
  } | null = null
  #crossingWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly claim: AuthorityOriginalAttackNativeCrossingClaim
    phase: 'check' | 'write' | 'refresh'
  } | null = null
  #retiring: AuthorityOriginalSourceAttackInputs | null = null
  #portalDecisions: readonly OriginalNativePortalDecision[] = freeze([])
  #portalUseWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly cap: AuthorityOriginalAttackPlanningCapture
    readonly draft: ScriptTransactionDraft
    readonly portal: AuthorityEntity
  } | null = null
  constructor(world: AuthorityOriginalSpellWorld, inputs: AuthorityOriginalSourceAttackInputs) {
    const o = readAuthorityOriginalSourceAttackInputOwners(world)
    assertAuthorityOriginalSourceAttackInputBindings(inputs, world)
    const initial = withAuthorityOriginalSourceAttackInputs(inputs, undefined, s => ({
      actor: s.actor(),
      location: s.location(s.actor()),
      currentAid: word(s.intField(s.actor(), 1)),
      critterFlags: word(s.intField(s.actor(), 0xda)),
      critterFlags2: word(s.intField(s.actor(), 0xdb)),
      spellFlags: word(s.intField(s.actor(), 0x14)),
      screenOffset: freeze([i32(s.intField(s.actor(), 3)), i32(s.intField(s.actor(), 4))]) as readonly [number, number],
    }))
    check(initial.actor !== o.player, 'Source NPC operation owner requires its actual non-controlled actor')
    this.#options = freeze({ ...o, world, inputs, actor: initial.actor, engine: o.scripts.engine })
    this.#state = freeze({
      currentAid: initial.currentAid,
      critterFlags: initial.critterFlags,
      critterFlags2: initial.critterFlags2,
      spellFlags: initial.spellFlags,
      screenOffset: initial.screenOffset,
      location: freeze({ low: word(initial.location.low), high: word(initial.location.high) }),
      revision: 0,
    })
    this.#allocation = captureManagerSpatialAllocation(o.manager, initial.actor as unknown as Entity)
  }
  readBindings(): AuthorityOriginalAttackNativeBindings {
    check(this.#options, 'retired native Source operation owner')
    return this.#options
  }
  lastReleaseDiagnostic(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    const o = this.#options
    check(
      o && o.world === world && o.actor === actor && !this.#busy && this.#active === 0,
      'actual quiescent Native attack diagnostic owner required',
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    return this.#lastReleaseDiagnostic
  }
  meleeOperationClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ) {
    const active = this.#meleeOperation,
      o = this.#options,
      cursor = this.#planningCursor
    check(
      active &&
        o &&
        cursor &&
        o.world === world &&
        cursor.draft === draft &&
        active.token === token &&
        active.draft === draft &&
        this.#active > 0 &&
        this.#busy,
      'actual in-progress melee release operation required',
    )
    const read = readAuthorityOriginalAttackCallback(token, this, world, draft)
    assertAuthorityOriginalAttackMutationCallback(token, this, world, draft)
    check(
      read.port === 'release' &&
        read.context?.frame.goal === 19 &&
        read.context.state.currentState === 7 &&
        read.context.state.process?.phase === 'callback' &&
        read.actor === o.actor &&
        active.actor === o.actor &&
        read.target === active.originalTarget &&
        cursor.scope.actor() === o.actor &&
        cursor.scope.target() === active.originalTarget &&
        active.context.originalTargetId === active.originalTarget.sourcePath &&
        (active.target === active.originalTarget ||
          (active.criticalMiss && active.target === o.actor && (active.context.flags & 8) !== 0)) &&
        active.context.attackerId === o.actor.sourcePath &&
        active.context.targetId === active.target.sourcePath &&
        (active.operation === 'event' || (active.context.flags & 2) !== 0) &&
        (active.context.flags & 0x200) === 0,
      `melee release operation Source tuple changed: ${active.operation}, flags=${active.context.flags >>> 0}, damageFlags=${active.context.damageFlags >>> 0}, attacker=${active.context.attackerId}, target=${active.context.targetId}, selected=${active.target.sourcePath}`,
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
    check(
      this.#meleeOperation === active && this.#planningCursor === cursor && this.#options === o,
      'melee release operation lifetime changed',
    )
    return active
  }
  resolveMeleeCritical(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): void {
    const claim = apply(nativeMeleeOperationClaim, this, [world, token, draft]) as ReturnType<
        AuthorityOriginalAttackNative['meleeOperationClaim']
      >,
      o = this.#options,
      resolver = this.#meleeCriticalResolver
    check(
      o &&
        claim.operation === 'damage' &&
        (claim.context.flags & 4) !== 0 &&
        ((claim.criticalMiss && claim.target === o.actor) ||
          (claim.target === o.player && claim.originalTarget === o.player)) &&
        resolver,
      'actual selected melee critical transformation required',
    )
    resolver()
    check(
      apply(nativeMeleeOperationClaim, this, [world, token, draft]) === claim &&
        this.#meleeCriticalResolver === resolver,
      'self-hit critical transformation expired',
    )
  }
  meleeField(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    actor: AuthorityEntity,
    field: number,
  ): number {
    apply(nativeMeleeOperationClaim, this, [world, token, draft])
    return this.#field(this.#planningCursor!.scope, actor, field, draft)
  }
  /** Only the notification currently called by this selected release grants
   * access to the World notification route. A context-shaped packet does not. */
  releaseNotificationClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ) {
    const active = this.#releaseNotification,
      o = this.#options,
      cursor = this.#planningCursor
    check(
      active &&
        o &&
        cursor &&
        o.world === world &&
        cursor.draft === draft &&
        active.token === token &&
        active.draft === draft &&
        this.#active > 0 &&
        this.#busy,
      'actual in-progress release notification required',
    )
    const read = readAuthorityOriginalAttackCallback(token, this, world, draft)
    assertAuthorityOriginalAttackMutationCallback(token, this, world, draft)
    check(
      read.port === 'release' &&
        read.context?.frame.goal === 19 &&
        read.context.state.currentState === 7 &&
        read.context.state.process?.phase === 'callback' &&
        read.actor === o.actor &&
        active.actor === o.actor &&
        read.target === active.target &&
        cursor.scope.actor() === o.actor &&
        cursor.scope.target() === active.target &&
        active.context.attackerId === o.actor.sourcePath &&
        active.context.targetId === active.target.sourcePath,
      'release notification Source tuple changed',
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
    check(
      this.#releaseNotification === active && this.#planningCursor === cursor && this.#options === o,
      'release notification lifetime changed',
    )
    return active
  }
  /** A startup DATA packet is not target authority. Only the exact packet
   * currently emitted by this release can select the retained PC or the
   * attacker retargeted by the completed critical-miss resolver. */
  projectileStartRecipient(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    request: Readonly<OriginalProjectileStart>,
    draft: ScriptTransactionDraft,
  ): AuthorityEntity {
    const active = this.#projectileStart,
      o = this.#options
    const cursor = this.#planningCursor
    check(
      active &&
        o &&
        cursor &&
        cursor.draft === draft &&
        o.world === world &&
        active.token === token &&
        active.draft === draft &&
        active.request === request &&
        this.#active > 0 &&
        this.#busy,
      'actual in-progress projectile startup required',
    )
    const read = readAuthorityOriginalAttackCallback(token, this, world, draft)
    check(
      read.port === 'release' &&
        read.actor === o.actor &&
        read.target &&
        (read.target === o.player || read.target === cursor.scope.target()) &&
        active.context.targetId === active.target.sourcePath &&
        request.targetId === active.target.sourcePath &&
        request.sourceId === o.actor.sourcePath &&
        request.weaponId === active.context.weaponId,
      'projectile startup recipient changed',
    )
    // This is inside the real Source review. Its operation-time modifier
    // reads are retained until the enclosing transaction closes; recursively
    // entering the quiescent factory composition here is invalid. Join the
    // private identities and live Source ports instead. The enclosing #with
    // still performs its complete opening and independent closing reviews.
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
    check(
      cursor.scope.actor() === o.actor && cursor.scope.target() === read.target,
      'projectile startup Source tuple changed',
    )
    check(
      this.#projectileStart === active &&
        this.#options === o &&
        this.#planningCursor === cursor &&
        active.context.targetId === active.target.sourcePath,
      'projectile startup lifetime changed',
    )
    return active.target
  }
  #owners() {
    const o = this.readBindings(),
      actual = readAuthorityOriginalSourceAttackNativeOwners(o.world, this)
    for (const key of [
      'manager',
      'map',
      'player',
      'scripts',
      'resources',
      'references',
      'ownership',
      'catalog',
    ] as const)
      check(actual[key] === o[key], 'Source native world binding changed: ' + key)
    check(actual.realtime === true, 'native Source attack requires its actual realtime policy')
    assertAuthorityOriginalSourceAttackInputBindings(o.inputs, o.world)
    return actual
  }
  #candidate(draft?: ScriptTransactionDraft): AuthorityOriginalAttackNativeActorState {
    const o = this.#options,
      state = this.#state,
      w = this.#pending
    check(o && state, 'Source actor state unavailable')
    if (draft === undefined) return state
    check(
      !this.#restore && !this.#restoreReservation && !this.#restoreTransitioning,
      'Native actor is reserved for restore',
    )
    check(
      !w || (w.draft === draft && (w.phase === 'preparing' || w.phase === 'sealed')),
      'actor state belongs to another pending or installed receipt',
    )
    // The finalizing key is authenticated by the Engine's private host scope,
    // never by reviving a revoked public draft or accepting a phase DTO.
    let active = false
    try {
      apply(assertDraft, o.engine, [draft])
      active = true
    } catch {}
    if (!active) assertScriptFinalizingDraft(o.engine, draft)
    check(this.#options === o && this.#state === state && this.#pending === w, 'Source actor candidate prefix changed')
    return w ? w.after : state
  }
  /** Callback-free immutable state identity. No draft returns the installed
   * committed view even while a receipt exists, for actual Ground/Light undo. */
  peekActorState(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeActorState {
    const o = this.#options
    check(o && world === o.world && actor === o.actor, 'foreign Native state metadata operands')
    const stamp = this.#allocation
    check(stamp, 'Native allocation metadata retired')
    assertManagerSpatialAllocation(o.manager, stamp, actor as unknown as Entity)
    const value = this.#candidate(draft)
    check(this.#options === o && this.#allocation === stamp, 'Native state metadata retired')
    return value
  }
  /** Immutable peer observation for the controlled PC's planner. This is a
   * passive allocation/state conjunct, not a Native callback or Input grant.
   * The enclosing CurrentAid reservation owns the genuine Engine execution. */
  assertPcPlanningPeer(
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    state: AuthorityOriginalAttackNativeActorState,
  ): void {
    const o = this.#options,
      stamp = this.#allocation
    check(
      o &&
        stamp &&
        world === o.world &&
        parent === o.player &&
        state === this.#state &&
        !this.#pending &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#busy &&
        this.#active === 0,
      'quiescent actual PC planning peer required',
    )
    const owners = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalSourcePcPlanningOwners(world, parent)
    check(
      owners.peerNative === this && owners.manager === o.manager && owners.references === o.references,
      'actual controlled PC/Native peer pair required',
    )
    assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
    check(
      this.#options === o && this.#allocation === stamp && this.#state === state && !this.#pending,
      'PC observed Native peer changed',
    )
  }
  /** Detached completed callback inspection, valid only in its genuine draft.
   * No actor write, Source admission or execution capability is granted. */
  releaseReading(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): object | null {
    const o = this.#options
    check(o && o.world === world && !this.#busy && this.#active === 0, 'actual completed Native release owner required')
    apply(assertDraft, o.engine, [draft])
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    return (apply(planningGet, this.#releaseReadings, [draft]) as object | undefined) ?? null
  }
  finalizedReleaseReading(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): object {
    const o = this.#options
    check(o && o.world === world && !this.#busy && this.#active === 0, 'actual completed Native release required')
    assertScriptFinalizingDraft(o.engine, draft)
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    const value = apply(planningGet, this.#releaseReadings, [draft]) as object | undefined
    check(value, 'actual completed firing callback reading required')
    return value
  }
  currentMutation(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeMutation {
    const o = this.#options,
      m = this.#mutation,
      w = this.#pending
    check(
      o &&
        m &&
        w &&
        world === o.world &&
        m.token === token &&
        m.draft === draft &&
        m.work === w &&
        apply(nativeDeref, w.options, []) === o &&
        w.phase === 'preparing' &&
        w.after === m.after &&
        this.#state === w.before &&
        this.#busy &&
        this.#active > 0,
      'actual selected private Native mutation required',
    )
    const stamp = this.#allocation
    check(stamp, 'Native mutation allocation retired')
    assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
    check(this.#options === o && this.#mutation === m && this.#pending === w, 'Native mutation metadata retired')
    return freeze({ field: m.field, before: m.before, after: m.after })
  }
  /**4AABE0 reached by the other NPC's genuine release callback. The World
   * supplies its active exact before/after claim; callers supply no word. */
  stageRecipientStatus(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#options
    check(
      o &&
        o.world === world &&
        !this.#busy &&
        this.#active === 0 &&
        !this.#mutation &&
        !this.#recipientMutation &&
        !this.#recipientCombatMutation,
      'actual idle paired Native recipient required',
    )
    apply(assertDraft, o.engine, [draft])
    const routes = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    draft.guard(() => {
      const claim = routes.readAuthorityNpcRecipientNativeStatusClaim(world, this, draft),
        before = this.#candidate(draft),
        next = word(claim.after)
      check(
        claim.actor === o.actor &&
          claim.before === before.critterFlags &&
          next !== before.critterFlags &&
          ((next ^ before.critterFlags) & ~0x4010) === 0 &&
          (next & 0x4010) !== 0x4010,
        'exact original recipient flee/surrender word required',
      )
      assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
      assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
      const w = this.#work(draft),
        after = freeze({ ...before, critterFlags: next, revision: w.before.revision + 1 }),
        mutation: AuthorityOriginalAttackNativeMutation = freeze({ field: 'critterFlags', before, after }),
        active = { world, draft, work: w, mutation }
      check(w.after === before && this.#options === o, 'Native recipient status prefix changed')
      w.after = after
      this.#recipientMutation = active
      try {
        routes.stageAuthorityNpcRecipientNativeStatusPresentation(world, this, draft)
        const close = routes.readAuthorityNpcRecipientNativeStatusClaim(world, this, draft)
        check(
          close.actor === claim.actor &&
            close.source === claim.source &&
            close.before === claim.before &&
            close.after === claim.after &&
            this.#recipientMutation === active &&
            this.#pending === w &&
            w.phase === 'preparing' &&
            w.after === after &&
            this.#state === w.before &&
            this.#options === o,
          'Native recipient status invocation changed',
        )
      } finally {
        this.#recipientMutation = null
      }
    })
  }
  recipientStatusMutation(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeMutation {
    const o = this.#options,
      active = this.#recipientMutation,
      w = this.#pending
    check(
      o &&
        o.world === world &&
        active &&
        active.world === world &&
        active.draft === draft &&
        w &&
        active.work === w &&
        w.draft === draft &&
        w.phase === 'preparing' &&
        w.after === active.mutation.after &&
        this.#state === w.before &&
        !this.#busy &&
        this.#active === 0,
      'actual transient Native recipient status mutation required',
    )
    const stamp = this.#allocation
    check(stamp, 'Native recipient allocation retired')
    assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
    return active.mutation
  }
  /** The other actor's real melee release owns this combat-mode operation.
   * There is no Native VM callback and callers cannot supply a field or word. */
  stageRecipientCombat(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#options
    check(
      o &&
        o.world === world &&
        !this.#busy &&
        this.#active === 0 &&
        !this.#mutation &&
        !this.#recipientMutation &&
        !this.#recipientCombatMutation,
      'actual idle Native combat recipient required',
    )
    apply(assertDraft, o.engine, [draft])
    const routes = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    draft.guard(() => {
      const claim = routes.readAuthorityNpcRecipientCombatClaim(world, this, draft),
        before = this.#candidate(draft),
        field = claim.field,
        next = word(claim.after)
      check(
        claim.actor === o.actor &&
          claim.before === before[field] &&
          (field === 'critterFlags' || field === 'critterFlags2' || field === 'currentAid'),
        'exact Native recipient combat word required',
      )
      if (claim.operation === 'exit-bit')
        check(
          field === 'critterFlags' && next === (before.critterFlags & ~0x40000) >>> 0,
          'actual combat-exit bit clear required',
        )
      else if (claim.operation === 'unlock-target')
        check(
          field === 'critterFlags2' && next === (before.critterFlags2 & ~0x200000) >>> 0,
          'actual target-unlock bit clear required',
        )
      else
        check(
          (claim.operation === 'install-aid' && field === 'currentAid') ||
            (claim.operation === 'mode-flags' && field === 'critterFlags'),
          'known recipient combat operation required',
        )
      assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
      assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
      const w = this.#work(draft),
        after = freeze({ ...before, [field]: next, revision: w.before.revision + 1 }),
        mutation: AuthorityOriginalAttackNativeMutation = freeze({ field, before, after }),
        active = { world, draft, work: w, mutation }
      check(w.after === before && this.#options === o, 'Native recipient combat prefix changed')
      w.after = after
      this.#recipientCombatMutation = active
      try {
        routes.stageAuthorityNpcRecipientCombatPresentation(world, this, draft)
        const close = routes.readAuthorityNpcRecipientCombatClaim(world, this, draft)
        check(
          close.actor === claim.actor &&
            close.source === claim.source &&
            close.field === field &&
            close.operation === claim.operation &&
            close.before === claim.before &&
            close.after === claim.after &&
            this.#recipientCombatMutation === active &&
            this.#pending === w &&
            w.phase === 'preparing' &&
            w.after === after &&
            this.#state === w.before &&
            this.#options === o,
          'Native recipient combat invocation changed',
        )
      } finally {
        this.#recipientCombatMutation = null
      }
    })
  }
  recipientCombatMutation(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeMutation {
    const o = this.#options,
      active = this.#recipientCombatMutation,
      w = this.#pending
    check(
      o &&
        o.world === world &&
        active &&
        active.world === world &&
        active.draft === draft &&
        w &&
        active.work === w &&
        w.draft === draft &&
        w.phase === 'preparing' &&
        w.after === active.mutation.after &&
        this.#state === w.before &&
        !this.#busy &&
        this.#active === 0 &&
        !this.#recipientMutation,
      'actual transient Native recipient combat mutation required',
    )
    const stamp = this.#allocation
    check(stamp, 'Native recipient combat allocation retired')
    assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
    return active.mutation
  }
  readActorState(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalAttackNativeActorState {
    const o = this.#options,
      before = this.#state,
      pending = this.#pending,
      after = pending?.after
    check(o && actor === o.actor && before, 'foreign Source actor word request')
    this.#owners()
    const value = this.#candidate(draft)
    assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
    check(
      this.#options === o && this.#state === before && this.#pending === pending && pending?.after === after,
      'Native state read changed during Source providers',
    )
    return value
  }
  /** Only the real4AF170 mode0 role can stage this selected callback's word.
   * No incoming flag value or substitute recipient invocation is accepted. */
  stageFleeReset(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#options
    check(
      o &&
        o.world === world &&
        this.#busy &&
        this.#active > 0 &&
        this.#planningCursor?.draft === draft &&
        !this.#mutation &&
        !this.#recipientMutation &&
        !this.#recipientCombatMutation,
      'actual active Native flee-reset callback required',
    )
    this.#owners()
    const claim = readAuthorityOriginalNativeFleeResetWordClaim(world, this, token, draft),
      before = this.#candidate(draft)
    check(
      claim.actor === o.actor &&
        claim.before === before.critterFlags &&
        claim.after === (claim.before & 0xffffbfef) >>> 0,
      'actual original mode0 DA mutation required',
    )
    this.#stage(token, draft, 'critterFlags', claim.after)
    const close = readAuthorityOriginalNativeFleeResetWordClaim(world, this, token, draft)
    check(
      close.actor === claim.actor &&
        close.before === claim.before &&
        close.after === claim.after &&
        this.#candidate(draft).critterFlags === claim.after,
      'Native flee-reset word changed during staging',
    )
  }
  #reviewWork(w: ActorWork, phase: ActorWork['phase'], applying = false): void {
    const o = this.#options
    check(
      o &&
        this.#pending === w &&
        apply(nativeDeref, w.options, []) === o &&
        w.phase === phase &&
        this.#state === (phase === 'applied' ? w.after : w.before),
      'Native actor reservation/state/phase changed',
    )
    if (applying) {
      assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
      assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
    }
    // Existing owned state can still undo during stop. This private pair has
    // no stopped/public-provider rule and cannot authorize a fresh operation.
    const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world)
    assertAuthorityOriginalAttackPresentationBindings(o.world, this, aid, o.actor, o.references)
    check(
      this.#options === o &&
        this.#pending === w &&
        apply(nativeDeref, w.options, []) === o &&
        w.phase === phase &&
        this.#state === (phase === 'applied' ? w.after : w.before),
      'Native actor receipt changed during metadata close',
    )
  }
  #releaseWork(w: ActorWork, published: boolean): void {
    check(
      this.#pending === w && (published ? w.phase === 'applied' : w.phase !== 'applied'),
      'undo Native actor state before release',
    )
    check(
      this.#options === apply(nativeDeref, w.options, []) && this.#state === (published ? w.after : w.before),
      'Native actor release prefix changed',
    )
    w.phase = published ? 'published' : 'discarded'
    w.draft = null
    this.#pending = null
  }
  #work(draft: ScriptTransactionDraft): ActorWork {
    const o = this.#options
    check(o, 'Native actor owner retired')
    apply(assertDraft, o.engine, [draft])
    const old = this.#pending
    if (old) {
      check(old.draft === draft && old.phase === 'preparing', 'another Native actor candidate is pending')
      return old
    }
    const before = this.#state
    check(
      before &&
        Number.isSafeInteger(before.revision) &&
        before.revision >= 0 &&
        before.revision < Number.MAX_SAFE_INTEGER,
      'Native actor revision exhausted',
    )
    const w: ActorWork = {
      draft,
      options: new NativeWeakRef(o),
      before,
      after: before,
      phase: 'preparing',
      guardApplied: false,
    }
    this.#pending = w
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => this.#reviewWork(w, 'sealed', true),
        apply: () => {
          this.#reviewWork(w, 'sealed', true)
          w.guardApplied = true
        },
        rollback() {},
        publish() {},
        discard: () => {
          if (this.#pending === w) this.#releaseWork(w, false)
        },
      })
    } catch (error) {
      this.#pending = null
      throw error
    }
    return w
  }
  /** Only actual native callback implementations may call this private writer.
   * There is no exported field/patch setter and readonly callbacks do not write. */
  #stage(
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    field: ActorWrite,
    value:
      | number
      | readonly [number, number]
      | Readonly<{ low: number; high: number }>
      | AuthorityOriginalAttackNativeCrossingClaim,
  ): void {
    const o = this.#options
    check(o, 'Native actor owner retired')
    apply(assertDraft, o.engine, [draft])
    draft.guard(() => {
      assertAuthorityOriginalAttackMutationCallback(token, this, o.world, draft)
      check(this.#options === o && this.#busy && this.#active > 0, 'Native actor write requires this active operation')
      assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
      const w = this.#work(draft),
        before = w.after
      let after: AuthorityOriginalAttackNativeActorState
      if (field === 'locationPose') {
        const crossing = this.#crossingWork
        check(
          crossing &&
            crossing.token === token &&
            crossing.draft === draft &&
            crossing.phase === 'write' &&
            crossing.claim === value &&
            crossing.claim.before === before,
          'atomic LOCATION/OFFSET requires actual crossing producer',
        )
        after = freeze({
          ...before,
          location: crossing.claim.location,
          screenOffset: crossing.claim.screenOffset,
          revision: w.before.revision + 1,
        })
      } else if (field === 'location') {
        check(
          value && typeof value === 'object' && !types.isProxy(value) && !Array.isArray(value),
          'Native packed LOCATION DATA required',
        )
        const low = Object.getOwnPropertyDescriptor(value, 'low'),
          high = Object.getOwnPropertyDescriptor(value, 'high')
        check(
          low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value'),
          'Native packed LOCATION halves required',
        )
        after = freeze({
          ...before,
          location: freeze({ low: word(low.value), high: word(high.value) }),
          revision: w.before.revision + 1,
        })
      } else if (field === 'screenOffset') {
        check(Array.isArray(value) && !types.isProxy(value) && value.length === 2, 'Native screen offset pair required')
        const x = Object.getOwnPropertyDescriptor(value, '0'),
          y = Object.getOwnPropertyDescriptor(value, '1')
        check(x && y && Object.hasOwn(x, 'value') && Object.hasOwn(y, 'value'), 'Native screen offset DATA required')
        after = freeze({
          ...before,
          screenOffset: freeze([i32(x.value), i32(y.value)]) as readonly [number, number],
          revision: w.before.revision + 1,
        })
      } else {
        check(
          field === 'rawCurrentAid' ||
            field === 'currentAid' ||
            field === 'critterFlags' ||
            field === 'critterFlags2' ||
            field === 'spellFlags',
          'known Native actor field required',
        )
        if (field === 'rawCurrentAid')
          check(
            this.#frameWork?.token === token && this.#frameWork.draft === draft && this.#frameWork.phase === 'advance',
            'direct CURRENT_AID requires actual frame advance',
          )
        after = freeze({
          ...before,
          [field === 'rawCurrentAid' ? 'currentAid' : field]: word(value),
          revision: w.before.revision + 1,
        })
      }
      check(!this.#mutation, 'Native private writer is nonreentrant')
      w.after = after
      const mutation: ActiveMutation = freeze({ field, before, after, token, draft, work: w })
      this.#mutation = mutation
      try {
        stageAuthorityOriginalAttackMutationPresentation(o.world, this, token, draft)
        assertAuthorityOriginalAttackMutationCallback(token, this, o.world, draft)
        check(
          this.#options === o &&
            this.#pending === w &&
            w.phase === 'preparing' &&
            w.after === after &&
            this.#state === w.before &&
            this.#mutation === mutation,
          'Native actor write prefix changed during presentation staging',
        )
      } finally {
        if (this.#mutation === mutation) this.#mutation = null
      }
    })
  }
  #capturePlanning(
    token: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest,
    draft: ScriptTransactionDraft,
    request = false,
  ): AuthorityOriginalAttackPlanningCapture {
    const o = this.#options,
      state = this.#state,
      allocation = this.#allocation
    check(o && state && allocation && this.#busy && this.#active > 0, 'actual active Native callback required')
    const candidate = this.#candidate(draft),
      payload = request
        ? captureAuthorityOriginalAttackPayloadRequestPlanningWork(
            token as AuthorityOriginalAttackRequest,
            this,
            o.world,
            draft,
          )
        : captureAuthorityOriginalAttackPayloadPlanningWork(
            token as AuthorityOriginalAttackCallback,
            this,
            o.world,
            draft,
          )
    let source: AuthorityOriginalSourceAttackPlanningData | undefined
    try {
      source = captureAuthorityOriginalSourceAttackPlanningData(o.inputs, o.world, draft)
      const cap = freeze({}) as AuthorityOriginalAttackPlanningCapture,
        row: PlanningCapture = {
          origin: request ? 'request' : 'callback',
          owner: new NativeWeakRef(this),
          options: new NativeWeakRef(o),
          draft: new NativeWeakRef(draft),
          state: new NativeWeakRef(state),
          candidate: new NativeWeakRef(candidate),
          allocation: new NativeWeakRef(allocation),
          inputs: new NativeWeakRef(o.inputs),
          source,
          payload,
          artwork: null,
          parameters: null,
          services: null,
          moveQueries: [],
          images: [],
          sceneImage: null,
          sceneryImage: null,
          collisionImage: null,
          movementImage: null,
          nextTileImage: null,
          movementRaw: null,
          motionContent: null,
        }
      apply(planningSet, nativePlanning, [cap, row])
      apply(planningAdd, this.#planningCaps, [cap])
      this.#planningCaptured++
      try {
        draft.enlist(AuthorityOriginalAttackNative.#planningReceipt(new NativeWeakRef(this), new NativeWeakRef(cap)))
      } catch (error) {
        this.#releasePlanning(cap)
        throw error
      }
      return cap
    } catch (error) {
      if (source) releaseAuthorityOriginalSourceAttackPlanningData(o.inputs, source)
      releaseAuthorityOriginalAttackPayloadPlanningWork(payload)
      throw error
    }
  }
  #planningRow(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): PlanningCapture {
    const row =
      cap && typeof cap === 'object' && !types.isProxy(cap)
        ? (apply(planningGet, nativePlanning, [cap]) as PlanningCapture | undefined)
        : undefined
    check(
      row && apply(nativeDeref, row.owner, []) === this && apply(nativeDeref, row.draft, []) === draft,
      'foreign or retired Native planning capture',
    )
    return row
  }
  #planningMetadata(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    rewound: boolean,
  ): PlanningCapture {
    const row = this.#planningRow(cap, draft),
      o = this.#options,
      state = apply(nativeDeref, row.state, []) as AuthorityOriginalAttackNativeActorState | undefined
    check(
      o &&
        state &&
        apply(nativeDeref, row.options, []) === o &&
        apply(nativeDeref, row.allocation, []) === this.#allocation &&
        apply(nativeDeref, row.inputs, []) === o.inputs,
      'Native planning private tuple retired',
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
    assertAuthorityOriginalAttackPayloadPlanningWork(row.payload, this, o.world, draft, rewound)
    const work = this.#pending
    check(
      this.#state === state ||
        (!rewound &&
          work &&
          work.draft === draft &&
          work.before === state &&
          work.phase === 'applied' &&
          this.#state === work.after),
      'Native planning committed state changed outside its actual Work',
    )
    if (work)
      check(
        work.draft === draft &&
          work.before === state &&
          (rewound
            ? work.phase === 'undone' || work.phase === 'discarded'
            : work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied'),
        'Native planning belongs to another actor candidate',
      )
    const allocation = this.#allocation
    check(allocation, 'Native planning allocation retired')
    assertManagerSpatialAllocation(o.manager, allocation, o.actor as unknown as Entity)
    check(this.#options === o && this.#planningRow(cap, draft) === row, 'Native planning metadata retired during close')
    return row
  }
  assertPlanningData(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    check(phase === 'pre-motion' || phase === 'outer-undo', 'known Native planning comparison phase required')
    const row = this.#planningMetadata(cap, draft, phase === 'outer-undo'),
      o = this.#options
    check(o, 'Native planning owner retired')
    assertAuthorityOriginalSourceAttackPlanningData(o.inputs, row.source, o.world, draft)
    if (row.movementRaw) assertAuthorityRawPlanningData(row.movementRaw)
    if (row.motionContent) assertOriginalSourceAttackMotionContentPlanningMetadata(row.motionContent, o.world, o.inputs)
    if (row.services) {
      const server = apply(nativeDeref, row.services.server, [])
      check(server, 'actual Native service owner expired')
      row.services.assert(server, row.services.token, this, cap, draft, phase)
    }
    for (const query of row.moveQueries) query.assert(phase === 'outer-undo')
    for (const image of row.images) {
      if (phase === 'outer-undo') image.rewind()
      else image.assert()
    }
    if (row.parameters) {
      if (phase === 'outer-undo') row.parameters.assertBeforeEngineUndo()
      else row.parameters.assertPreMotion()
    }
    if (row.artwork) {
      const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world),
        routes = planningArtworkRoutes()
      if (phase === 'outer-undo')
        routes.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(row.artwork, aid, this, cap, draft)
      else routes.assertAuthorityOriginalCurrentAidAttackPlanningState(row.artwork, aid, this, cap, draft, phase)
    }
    check(
      this.#planningMetadata(cap, draft, phase === 'outer-undo') === row,
      'Native planning Source close changed its private Work',
    )
  }
  activePlanning(draft: ScriptTransactionDraft): AuthorityOriginalAttackPlanningCapture {
    const cursor = this.#planningCursor
    check(
      cursor && cursor.draft === draft && this.#busy && this.#active > 0,
      'actual current Native planning body required',
    )
    this.#planningRow(cursor.cap, draft)
    return cursor.cap
  }
  planningOrigin(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): 'callback' | 'request' {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual active Native planning origin required')
    return this.#planningMetadata(cap, draft, false).origin
  }
  /** Retain the actual subsequent request's Ground transaction for outer undo.
   * World supplies its private finalization claim; callers supply no receipt. */
  bindRequestPlanningGroundRewind(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#options
    check(
      o && o.world === world && !this.#busy && this.#active === 0,
      'actual completed Native request planner required',
    )
    const ground = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalRequestPlanningGround(world, this, draft)
    apply(Set.prototype.forEach, this.#planningCaps, [
      (cap: AuthorityOriginalAttackPlanningCapture) => {
        const row = this.#planningRow(cap, draft)
        if (row.origin !== 'request') return
        this.#planningMetadata(cap, draft, false)
        check(
          row.images.every(image => image === row.sceneImage),
          'request Ground rewind requires its actual retained complete scene image',
        )
        for (const image of row.images) image.bindGroundRewind(ground)
      },
    ])
  }
  /** A completed45DA20 callback can change the PC's Ground word even when
   * the attacking NPC has no physical setter in that boundary. The actual
   * World supplies this exact joined Ground receipt, never replacement data. */
  bindPcDeathPlanningGroundRewind(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#options
    check(o && o.world === world && !this.#busy && this.#active === 0, 'actual completed Native death planner required')
    const ground = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcDeathPlanningGround(world, this, draft)
    apply(Set.prototype.forEach, this.#planningCaps, [
      (cap: AuthorityOriginalAttackPlanningCapture) => {
        const row = this.#planningRow(cap, draft)
        if (row.origin !== 'callback') return
        this.#planningMetadata(cap, draft, false)
        check(
          row.images.every(image => image === row.sceneImage),
          'PC death Ground rewind requires its actual complete scene image',
        )
        for (const image of row.images) image.bindGroundRewind(ground)
      },
    ])
  }
  bindProjectileGroundRewind(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalProjectileRegistration,
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    ground: PreparedSourceGroundOrder,
    references: PreparedRuntimeReferences,
  ): void {
    const o = this.#options
    check(o && o.world === world, 'actual paired Native projectile owner required')
    assertAuthorityOriginalProjectilePlanningRegistration(world, grant, this, cap, draft)
    const row = this.#planningMetadata(cap, draft, false)
    check(
      row.images.every(image => image === row.sceneImage),
      'projectile registration requires its actual retained scene image',
    )
    apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
    for (const image of row.images) image.bindGroundRewind(ground, references)
  }
  #planningSource<T>(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
  ): T {
    const cursor = this.#planningCursor,
      o = this.#options
    check(
      o && cursor && cursor.cap === cap && cursor.draft === draft && this.#busy && this.#active > 0,
      'Native planning terms require their original active Source body',
    )
    apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
    return withAuthorityOriginalSourceAttackActiveInputs(o.inputs, o.world, draft, scope => {
      check(scope === cursor.scope, 'Native planning Source body changed')
      const value = body(scope)
      apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
      return value
    })
  }
  /** Actual immutable candidate at this callback's capture point. Reading it
   * requires the original body; retained verification uses private identities. */
  planningActorState(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeActorState {
    const cursor = this.#planningCursor
    check(
      cursor && cursor.cap === cap && cursor.draft === draft && this.#busy && this.#active > 0,
      'actual Native planning state body required',
    )
    const row = this.#planningMetadata(cap, draft, false),
      candidate = apply(nativeDeref, row.candidate, []) as AuthorityOriginalAttackNativeActorState | undefined
    check(
      candidate && this.#candidate(draft) === candidate,
      'Native candidate changed before its planning capture was consumed',
    )
    return candidate
  }
  assertPlanningActorState(
    cap: AuthorityOriginalAttackPlanningCapture,
    state: AuthorityOriginalAttackNativeActorState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    check(phase === 'pre-motion' || phase === 'outer-undo', 'known Native candidate comparison phase required')
    const row = this.#planningMetadata(cap, draft, phase === 'outer-undo')
    check(apply(nativeDeref, row.candidate, []) === state, 'foreign Native planning candidate identity')
  }
  #actorTerms(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    const o = this.#options
    check(o, 'Native planning actor owner retired')
    const actor = scope.actor(),
      resources = scope.resources(),
      id = Object.getOwnPropertyDescriptor(actor, 'id'),
      path = Object.getOwnPropertyDescriptor(actor, 'sourcePath')
    check(
      actor === o.actor && id && path && Object.hasOwn(id, 'value') && Object.hasOwn(path, 'value'),
      'actual Native planning actor DATA required',
    )
    const type = scope.intField(actor, 0x14f)
    check(type === 16, 'actual Source NPC planning type required')
    return freeze({
      actorId: id.value as string,
      sourcePath: path.value as string,
      prototypeId: o.actor.base.prototype,
      resourceProfile: resources.profile,
      strength: readAuthorityResourceSourceNpcStrength(o.resources, actor, draft),
      baseFire: scope.intArrayField(actor, 0x1f, 1),
    })
  }
  planningActorTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return this.#planningSource(cap, draft, scope => this.#actorTerms(scope, draft))
  }
  #equipmentTerms(scope: AuthorityOriginalSourceAttackReadScope, slot: AuthorityOriginalSourceAttackWornSlot) {
    const item = scope.worn(slot)
    if (item === null) return freeze({ slot, itemId: null, type: null })
    const id = Object.getOwnPropertyDescriptor(item, 'sourcePath')
    check(id && Object.hasOwn(id, 'value'), 'actual Native planning equipment DATA required')
    const type = scope.intField(item, 0x14f),
      base = freeze({ slot, itemId: id.value as string, type: item.base.type })
    if (type !== 7) return base
    check(item.base.type === 'Armor', 'native type7 must be actual Source Armor')
    return freeze({
      ...base,
      magicTechComplexity: scope.intField(item, 0x60),
      fire: scope.intArrayField(item, 0x9a, 1),
      magicFire: scope.intArrayField(item, 0x9b, 1),
    })
  }
  planningEquipmentTerms(
    cap: AuthorityOriginalAttackPlanningCapture,
    slot: AuthorityOriginalSourceAttackWornSlot,
    draft: ScriptTransactionDraft,
  ) {
    return this.#planningSource(cap, draft, scope => this.#equipmentTerms(scope, slot))
  }
  /** One fixed read-only operation, in native slot order. Source scope keeps
   * every first-match holder/field proof; full Native/world checks surround
   * the operation and remain enlisted through commit/undo. No caller callback
   * or cached world verdict is accepted. */
  #equipmentSetTerms(scope: AuthorityOriginalSourceAttackReadScope) {
    const rows: ReturnType<AuthorityOriginalAttackNative['planningEquipmentTerms']>[] = []
    for (let i = 0; i < 9; i++) {
      const row = this.#equipmentTerms(scope, (1000 + i) as AuthorityOriginalSourceAttackWornSlot)
      // Preserve the old planner's first unsupported Armor boundary before
      // asking a later slot. Individual field reads stay in their order.
      if (row.type === 'Armor')
        check(
          'magicTechComplexity' in row && i32(row.magicTechComplexity) === 0,
          'Armor complexity requires the complete native aptitude owner',
        )
      defineTerm(rows, i, {
        __proto__: null,
        value: row,
        writable: false,
        enumerable: true,
        configurable: false,
      } as PropertyDescriptor)
    }
    return freeze(rows)
  }
  planningEquipmentSetTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return this.#planningSource(cap, draft, scope => this.#equipmentSetTerms(scope))
  }
  /** Fixed actor-then-equipment read set. All scoped Source observations stay
   * enlisted; one pair of complete Native/world fences surrounds this leaf. */
  planningMovementTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    const cursor = this.#planningCursor,
      o = this.#options
    check(
      o && cursor && cursor.cap === cap && cursor.draft === draft && this.#busy && this.#active > 0,
      'fixed movement terms require the actual Native body',
    )
    apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
    const result = readAuthorityOriginalSourceAttackMovementTerms(o.inputs, o.world, this, cap, draft)
    apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
    return result
  }
  #planningArtwork(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalCurrentAidAttackPlanningState {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual current Native artwork body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.artwork) {
      const o = this.#options
      check(o, 'Native artwork owner retired')
      const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world)
      row.artwork = planningArtworkRoutes().captureAuthorityOriginalCurrentAidAttackPlanningState(aid, this, cap, draft)
    }
    apply(nativePlanningAssert, this, [cap, draft, 'pre-motion'])
    return row.artwork
  }
  #planningParameters(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackPlannerReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual current Native parameter body required')
    const row = this.#planningMetadata(cap, draft, false),
      before = row.parameters
    before?.assertPreMotion()
    const next = planningInputCapture()(this, cap, draft)
    try {
      before?.assertPreMotion()
    } catch (error) {
      next.dispose()
      throw error
    }
    row.parameters = next
    before?.dispose()
    return next
  }
  /** Only the actual active Native body can acquire this read-only role set.
   * The mandatory guard retains it through commit/undo and releases it. */
  planningWorldServices(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native planning body required')
    const row = this.#planningMetadata(cap, draft, false),
      o = this.#options
    check(o, 'Native owner expired')
    if (!row.services) row.services = captureAuthorityOriginalAttackPlanningServices(o.world, this, cap, draft)
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native planning Server expired')
    return row.services.read(server, row.services.token, this, cap, draft)
  }
  /** One actual Native body's read-only scene image supplies both ray
   * membership and later path search. Its full fences remain enlisted. */
  planningWorldImage(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPlanningReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native scene image body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.sceneImage) {
      const image = planningSceneImageFactory()(this, cap, draft)
      row.images.push(image)
      row.sceneImage = image
    }
    // Borrow only the opaque operation receipt. Its search/ray/scenery ports
    // validate before consuming facts, and the mandatory Native receipt still
    // asserts this image at transaction apply/undo. No fact read occurs here.
    return row.sceneImage
  }
  #planningSceneryImage(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPlanningReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native scenery body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.sceneryImage) {
      const image = planningSceneryRoutes().captureAuthorityOriginalAttackSceneryPlanningImage(this, cap, draft)
      row.images.push(image)
      row.sceneryImage = image
    }
    return row.sceneryImage
  }
  #planningCollisionImage(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPlanningReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native collision body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.collisionImage) {
      const image = planningSceneryRoutes().captureAuthorityOriginalAttackCollisionPlanningImage(this, cap, draft)
      row.images.push(image)
      row.collisionImage = image
    }
    return row.collisionImage
  }
  #planningNextTileImage(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPlanningReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native next-tile body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.nextTileImage) {
      const image = planningSceneryRoutes().captureAuthorityOriginalAttackNextTilePlanningImage(this, cap, draft)
      row.images.push(image)
      row.nextTileImage = image
    }
    return row.nextTileImage
  }
  #planningMovementImage(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcPlanningReservation {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native movement geometry body required')
    const row = this.#planningMetadata(cap, draft, false)
    if (!row.movementImage) {
      const image = planningSceneryRoutes().captureAuthorityOriginalAttackMovementPlanningImage(this, cap, draft)
      row.images.push(image)
      row.movementImage = image
    }
    return row.movementImage
  }
  /** Ground's passive structural proof accepts only an actually current or
   * actually rewound private Work. This reports metadata phase, not a full
   * Script-state verdict or any operation permission. */
  planningGroundPhase(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    state: AuthorityOriginalAttackNativeActorState,
  ): 'pre-motion' | 'outer-undo' {
    let normal: unknown
    try {
      this.#planningMetadata(cap, draft, false)
      apply(nativePlanningStateAssert, this, [cap, state, draft, 'pre-motion'])
      return 'pre-motion'
    } catch (error) {
      normal = error
    }
    try {
      this.#planningMetadata(cap, draft, true)
      apply(nativePlanningStateAssert, this, [cap, state, draft, 'outer-undo'])
      return 'outer-undo'
    } catch (error) {
      throw new AggregateError([normal, error], 'Ground Native capture has neither actual private phase')
    }
  }
  assertPlanningWorldServices(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const row = this.#planningMetadata(cap, draft, phase === 'outer-undo')
    check(row.services, 'actual retained Native planning services required')
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native planning Server expired')
    row.services.assert(server, row.services.token, this, cap, draft, phase)
  }
  assertPlanningSceneryGoalPolicy(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const row = this.#planningMetadata(cap, draft, phase === 'outer-undo')
    check(row.services, 'actual retained Native Scenery service required')
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native Scenery Server expired')
    row.services.scenery(server, row.services.token, this, cap, draft, phase)
  }
  #releasePlanning(cap: AuthorityOriginalAttackPlanningCapture): void {
    const row =
      cap && typeof cap === 'object' && !types.isProxy(cap)
        ? (apply(planningGet, nativePlanning, [cap]) as PlanningCapture | undefined)
        : undefined
    if (!row) return
    check(apply(nativeDeref, row.owner, []) === this, 'foreign Native planning capture release')
    apply(planningDelete, nativePlanning, [cap])
    apply(planningRemove, this.#planningCaps, [cap])
    this.#planningReleased++
    const errors: unknown[] = [],
      inputs = apply(nativeDeref, row.inputs, []) as AuthorityOriginalSourceAttackInputs | undefined
    for (let i = row.moveQueries.length - 1; i >= 0; i--)
      try {
        row.moveQueries[i]!.dispose()
      } catch (error) {
        errors.push(error)
      }
    row.moveQueries.length = 0
    for (let i = row.images.length - 1; i >= 0; i--)
      try {
        row.images[i]!.dispose()
      } catch (error) {
        errors.push(error)
      }
    row.images.length = 0
    row.sceneImage = null
    row.sceneryImage = null
    row.collisionImage = null
    row.movementImage = null
    row.nextTileImage = null
    try {
      if (row.services) {
        const server = apply(nativeDeref, row.services.server, [])
        if (server) row.services.dispose(server, row.services.token)
        row.services = null
      }
    } catch (error) {
      errors.push(error)
    }
    try {
      row.parameters?.dispose()
      row.parameters = null
    } catch (error) {
      errors.push(error)
    }
    try {
      if (row.movementRaw) disposeAuthorityRawPlanningData(row.movementRaw)
      row.movementRaw = null
      row.motionContent = null
    } catch (error) {
      errors.push(error)
    }
    try {
      row.artwork?.dispose()
      row.artwork = null
    } catch (error) {
      errors.push(error)
    }
    try {
      if (inputs) releaseAuthorityOriginalSourceAttackPlanningData(inputs, row.source)
    } catch (error) {
      errors.push(error)
    }
    try {
      releaseAuthorityOriginalAttackPayloadPlanningWork(row.payload)
    } catch (error) {
      errors.push(error)
    }
    if (errors.length) throw new AggregateError(errors, 'Native planning capture retirement failed')
  }
  planningDiagnostics(): Readonly<{
    captured: number
    released: number
    open: number
    preflights: number
    rewinds: number
  }> {
    return freeze({
      captured: this.#planningCaptured,
      released: this.#planningReleased,
      open: apply(planningSize, this.#planningCaps, []) as number,
      preflights: this.#planningPreflights,
      rewinds: this.#planningRewinds,
    })
  }
  static #planningReceipt(
    owner: WeakRef<AuthorityOriginalAttackNative>,
    cap: WeakRef<AuthorityOriginalAttackPlanningCapture>,
  ) {
    const step = (name: 'preflightApply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined,
        key = apply(nativeDeref, cap, []) as AuthorityOriginalAttackPlanningCapture | undefined
      if (!self || !key) {
        check(name === 'discard' || name === 'publish', 'Native planning receipt expired')
        return
      }
      const row = apply(planningGet, nativePlanning, [key]) as PlanningCapture | undefined
      if (!row) {
        check(name === 'discard' || name === 'publish', 'Native planning capture already retired')
        return
      }
      if (name === 'discard' || name === 'publish') {
        self.#releasePlanning(key)
        return
      }
      const draft = apply(nativeDeref, row.draft, []) as ScriptTransactionDraft | undefined
      check(draft, 'Native planning receipt draft expired')
      if (name === 'preflightRollback') {
        self.#planningMetadata(key, draft, false)
        return
      }
      let phase: 'pre-motion' | 'outer-undo' = 'pre-motion'
      if (name === 'rollback') {
        const o = self.#options
        check(o, 'Native planning owner retired')
        // A ray always has Payload and Common Work, even without an actor write.
        if (readAuthorityOriginalAttackPayloadPlanningRollbackPhase(row.payload, self, o.world, draft) === 'rewound')
          phase = 'outer-undo'
        else {
          const work = self.#pending
          if (work)
            check(
              work.phase === 'sealed' &&
                self.#state === work.before &&
                apply(nativeDeref, work.options, []) === o &&
                work.draft === draft,
              'actual uninstalled Native prefix required',
            )
        }
      }
      apply(nativePlanningAssert, self, [key, draft, phase])
      if (name === 'preflightApply') self.#planningPreflights++
      else self.#planningRewinds++
    }
    return freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply() {},
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #with<T>(
    invocation: Invocation,
    draft: ScriptTransactionDraft,
    body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
    token?: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest,
    retainRequest = false,
    planningRequest = false,
    recipientCleanup = false,
  ): T {
    const o = this.readBindings()
    apply(assertDraft, o.engine, [draft])
    this.#owners()
    check(
      !retainRequest ||
        ('movement' in invocation &&
          (token === undefined ||
            (planningRequest && (invocation.retreatDistance !== null || invocation.portalPermission !== null)))),
      'only this request may retain its private invocation',
    )
    check(
      !planningRequest ||
        (retainRequest &&
          'retreatDistance' in invocation &&
          (invocation.retreatDistance !== null) !== (invocation.portalPermission !== null)),
      'actual request planning invocation required',
    )
    check(
      !recipientCleanup || (token && 'context' in invocation && !retainRequest && !planningRequest),
      'recipient cleanup requires its actual callback',
    )
    const recipient = recipientCleanup
      ? readAuthorityNpcRecipientCleanupPolicy(o.world, this, token as AuthorityOriginalAttackCallback, draft)
      : null
    if (recipient) check(recipient.actor === o.actor, 'recipient cleanup Source actor differs')
    check(
      !this.#busy && !this.#recipientMutation && invocation.actor === o.actor,
      'foreign or nested Source attack operation',
    )
    const beforeState = this.#state
    this.#active++
    this.#busy = true
    try {
      let result: T | undefined,
        failed = false,
        fault: unknown
      try {
        const operation = (scope: AuthorityOriginalSourceAttackReadScope) => {
          let value: T | undefined,
            bodyFailed = false,
            bodyFault: unknown
          let cap: AuthorityOriginalAttackPlanningCapture | undefined
          try {
            check(scope.actor() === o.actor, 'Source actor allocation changed')
            if (recipient)
              check(
                scope.target() === recipient.source,
                'recipient cleanup must borrow its actual primary attacker view',
              )
            //A sibling cancellation consumes the already-open primary view.
            //It owns no planner and must not retain/dispose its parent's DATA.
            if (!recipient && token && (('context' in invocation && invocation.context) || planningRequest)) {
              cap = this.#capturePlanning(token, draft, planningRequest)
              check(!this.#planningCursor, 'Native planning body is not reentrant')
              this.#planningCursor = { cap, scope, draft }
            }
            value = body(scope)
          } catch (error) {
            bodyFailed = true
            bodyFault = error
          } finally {
            this.#planningCursor = null
            if (bodyFailed && cap) this.#releasePlanning(cap)
          }
          if (!retainRequest) invocation.close()
          try {
            this.#owners()
            apply(assertDraft, o.engine, [draft])
          } catch (error) {
            if (bodyFailed)
              throw new AggregateError([bodyFault, error], 'Native operation and closing Source owners failed')
            throw error
          }
          if (bodyFailed) throw bodyFault
          return value as T
        }
        result = recipient
          ? withAuthorityOriginalSourceAttackActiveInputs(o.inputs, o.world, draft, operation)
          : withAuthorityOriginalSourceAttackInputs(o.inputs, draft, operation, invocation.target ?? o.player)
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        check(
          this.#options === o && this.#state === beforeState,
          'native Source owner was retired or replaced during a provider',
        )
        assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
        apply(assertDraft, o.engine, [draft])
        check(
          this.#options === o && this.#state === beforeState,
          'native Source owner was retired or replaced during closing providers',
        )
      } catch (error) {
        if (failed)
          throw new AggregateError([fault, error], 'Native operation and independent Source owner close failed')
        throw error
      }
      if (failed) throw fault
      return result as T
    } finally {
      if (!retainRequest) invocation.close()
      this.#busy = false
      this.#active--
      if (!this.#active && this.#retiring) {
        const inputs = this.#retiring
        this.#retiring = null
        inputs.dispose()
      }
    }
  }
  #field(
    scope: AuthorityOriginalSourceAttackReadScope,
    entity: AuthorityEntity,
    field: number,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.readBindings(),
      state = this.#candidate(draft)
    if (entity === o.actor) {
      if (field === 1) return state.currentAid
      if (field === 3) return state.screenOffset[0]
      if (field === 4) return state.screenOffset[1]
      if (field === 0xda) return state.critterFlags
      if (field === 0xdb) return state.critterFlags2
      if (field === 0x14) return state.spellFlags
      if (field === 0x13) {
        const raw = word(scope.intField(entity, field))
        return ((raw & ~2) | (draft.objectIsOff(entity.sourcePath) ? 2 : 0)) >>> 0
      }
    }
    return scope.intField(entity, field)
  }
  #activeActor(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): 0 | 1 {
    const actor = this.readBindings().actor
    return originalCritterCanAct(actor, {
      guard: body => draft.guard(body),
      objectFlags: entity => {
        check(entity === actor, 'actual native active actor required')
        return this.#field(scope, actor, 0x13, draft)
      },
      objectType: entity => this.#field(scope, entity, 0x14f, draft),
      critterFlags: entity => this.#field(scope, entity, 0xda, draft),
      spellFlags: entity => this.#field(scope, entity, 0x14, draft),
      currentHp: entity => scope.resources(entity).hitPoints,
      currentFatigue: entity => scope.resources(entity).fatiguePoints,
    })
  }
  #weaponSpeed(
    scope: AuthorityOriginalSourceAttackReadScope,
    weapon: ItemEntity | null,
    draft: ScriptTransactionDraft,
  ): number {
    if (weapon === null) return 10
    const actor = this.readBindings().actor,
      field = (id: AuthorityEntity, n: number) => this.#field(scope, id, n, draft)
    let speed = i32(field(weapon, 0x78))
    //61590 first calls the actual61520/field60 getter. Nonzero complexity
    // reaches a separate native aptitude getter and is not a guessed zero.
    check(
      i32(field(weapon, 0x60)) === 0,
      'reached weapon magic/tech speed adjustment requires its Source aptitude getter',
    )
    let skill: number
    if (word(field(weapon, 0x14f)) !== 5) skill = 3
    else if (word(field(weapon, 0x70)) & 0x40) skill = 3
    else {
      const complexity = i32(field(weapon, 0x60))
      check(word(field(weapon, 0x14f)) === 5, 'native ammunition getter requires its actual Weapon')
      const ammo = i32(field(weapon, 0x7d))
      if (complexity < 0) {
        const type = i32(field(weapon, 0x79))
        skill = type > 2 && (ammo === 1 || ammo === 2 || ammo === 3) ? 13 : ammo !== 0 ? 2 : 0
      } else skill = ammo !== 0 ? 2 : 0
    }
    check(skill === 0 || skill === 2, 'reached throwing/firearms native training requires its complete Source getter')
    //4C60C0 repeats14F for NPCs, then4072D0 DD/skill. Tier is bits6..7.
    const first = word(field(actor, 0x14f)),
      critter = first === 15 || word(field(actor, 0x14f)) === 16
    if (critter && skill === 2)
      check(
        (word(field(actor, 0xda)) & 0x2000800c) === 0,
        'natural attack training requires its native level/effect threshold owners',
      )
    const tier = critter ? (i32(scope.intArrayField(actor, 0xdd, skill)) >> 6) & 3 : 0
    if (tier > 0) speed = (speed + 5) | 0
    return (i32(field(weapon, 0x77)) + speed) | 0
  }
  #pathCanOpenDoors(scope: AuthorityOriginalSourceAttackReadScope): 0 | 1 {
    const o = this.readBindings(),
      packetId = i32(scope.intField(o.actor, 0x11a))
    assertOriginalSocialCatalog(o.catalog)
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      packet = o.catalog.aiPackets.rows.find(row => row.id === packetId)
    check(
      originalSocialInt(source, 'NPC_AI_DATA') === packetId && packet && packet.values.length === 17,
      'actual complete Source AI packet required',
    )
    return i32(packet.values[16]) === 0 ? 0 : 1
  }
  #pathIsBiped(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): 1 {
    const o = this.readBindings(),
      aid = word(this.#field(scope, o.actor, 1, draft))
    check(aid >>> 28 === 2, 'reached45F570 non-Critter subtype requires its genuine owner')
    return 1
  }
  #pathConcealed(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
    const o = this.readBindings(),
      type = this.#field(scope, o.actor, 0x14f, draft)
    return type === 15 || type === 16 ? word(this.#field(scope, o.actor, 0xda, draft)) & 1 : 0
  }
  #prepareNativePath(
    scope: AuthorityOriginalSourceAttackReadScope,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    request: OriginalAttackPathData,
    mode: 0 | 1,
  ): 0 | 1 {
    const o = this.readBindings()
    check(
      request.sourceId === o.actor.sourcePath && (mode === 0 || mode === 1),
      'actual native425BF0 source and mode required',
    )
    const result = prepareOriginalActorPath(word(request.flags), mode, {
      guard: body => draft.guard(body),
      actorPresent: () => true,
      objectType: () => this.#field(scope, o.actor, 0x14f, draft),
      spellFlags: () => this.#field(scope, o.actor, 0x14, draft),
      canOpenDoors: () => this.#pathCanOpenDoors(scope),
      isBiped: () => this.#pathIsBiped(scope, draft),
      concealed: () => this.#pathConcealed(scope, draft),
      effectiveProwling: () => fail('reached425BF0 concealed effective skill6 requires its genuine owner'),
      fireResistance: () => this.#planningParameters(capture, draft).reading.fireResistance,
      effectiveStrength: () => this.#planningParameters(capture, draft).reading.strength,
      inCombat: () => (word(this.#field(scope, o.actor, 0xda, draft)) >>> 18) & 1,
    })
    request.flags = result.flags
    return result.nativeReturn
  }
  #findNativePath(
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    request: OriginalAttackPathData,
    capacity: number,
    directionOffset: 0 | 1 = 0,
  ): number {
    const o = this.readBindings(),
      row = this.#planningMetadata(capture, draft, false)
    check(row.parameters && request.sourceId === o.actor.sourcePath, 'actual prepared Native path parameters required')
    apply(nativeWorldServices, this, [capture, draft])
    const mover = apply(referenceHandle, o.references, [o.actor])
    check(mover, 'actual Native mover handle required')
    const searched = searchAuthorityOriginalAttackNativePath(
      o.world,
      this,
      capture,
      {
        actor: mover,
        from: [request.from.low, request.from.high],
        target: [request.target.low, request.target.high],
        flags: word(request.flags),
        maximumSteps: word(request.maximumSteps),
      },
      draft,
    )
    let retained = false
    for (const image of row.images) if (image === searched.image) retained = true
    if (!retained) row.images.push(searched.image)
    const result = searched.result.path
    check(
      result.writtenDirections.length + directionOffset <= capacity,
      'Native solver exceeded its actual output extent',
    )
    for (let index = 0; index < result.writtenDirections.length; index++) {
      const direction = result.writtenDirections[index]!
      check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native direction byte required')
      request.directions[index + directionOffset] = direction
    }
    request.partialCount = word(result.partialCount)
    return word(result.count)
  }
  #rootHeaderCZero(read: Invocation, id: string): boolean {
    const goal = read.commonGoal(id)
    if (!goal) return false
    check(
      goal.rootGoal === 2 ||
        goal.rootGoal === 4 ||
        goal.rootGoal === 5 ||
        goal.rootGoal === 6 ||
        goal.rootGoal === 7 ||
        goal.rootGoal === 8 ||
        goal.rootGoal === 11 ||
        goal.rootGoal === 12 ||
        goal.rootGoal === 38 ||
        goal.rootGoal === 49 ||
        goal.rootGoal === 50 ||
        goal.rootGoal === 18 ||
        goal.rootGoal === 19 ||
        goal.rootGoal === 53 ||
        goal.rootGoal === 61 ||
        goal.rootGoal === 79 ||
        goal.rootGoal === 80,
      'reached foreign native root header query requires its defining payload',
    )
    return readOriginalAttackGoalTable(goal.rootGoal).header[3] === 0
  }
  #moveBlocker(
    scope: AuthorityOriginalSourceAttackReadScope,
    read: AuthorityOriginalAttackRequestReading,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.readBindings(),
      owners = this.#owners()
    if (this.#rootHeaderCZero(read, read.actorId))
      return freeze({ nativeReturn: 0, sourceId: read.actorId, blockerId: null })
    const location = scope.location(o.actor),
      before = apply(groundRevision, owners.ground, []) as number,
      rows = apply(groundRows, owners.ground, [
        { mapId: owners.map.id, location: [location.high, location.low] },
        0x18000,
        3,
      ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
    let living = 0
    for (const row of rows) {
      const resolved = apply(referenceResolve, o.references, [row.handle])
      check(
        resolved?.entity === o.actor,
        'reached another same-tile native Critter requires its admitted Source death predicate',
      )
      const hp = scope.resources()
      check(
        hp.life === 'conscious' && hp.hitPoints > 0,
        'reached native same-tile death predicate requires its Source state',
      )
      if (!this.#rootHeaderCZero(read, read.actorId)) living++
    }
    check(apply(groundRevision, owners.ground, []) === before, 'Source loaded-list prefix changed')
    check(living <= 1, 'reached native multiple-Critter move negotiation requires its complete Source callbacks')
    return freeze({ nativeReturn: 0, sourceId: read.actorId, blockerId: null })
  }
  #ray(
    target: AuthorityEntity,
    at: Readonly<{ low: number; high: number }>,
    draft: ScriptTransactionDraft,
  ): Readonly<{ value: number; objectId: OriginalCombatObjectId }> {
    const o = this.readBindings()
    const h = apply(referenceHandle, o.references, [target]) as ReturnType<AuthorityRuntimeReferences['handleFor']>,
      targetId = target.sourcePath
    check(h && !targetId.startsWith('native-reference-handle:'), 'actual native target reference and identity required')
    this.#planningArtwork(apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture, draft)
    const value = traceAuthorityOriginalSourceAttackNativeRay(o.world, this, target, at, draft)
    if (value.blocker === null) return freeze({ value: i32(value.cost), objectId: null })
    if (h.low === value.blocker.low && h.high === value.blocker.high)
      return freeze({ value: i32(value.cost), objectId: targetId })
    // A distinct genuine native handle is only an opaque comparison token.
    // No post-ray supplier runs, and this does not resolve or grant an actor.
    return freeze({
      value: i32(value.cost),
      objectId: 'native-reference-handle:' + value.blocker.low + ':' + value.blocker.high,
    })
  }
  /** Actual4294F0 shared by root admission and unchanged-target maintenance.
   * Its temporary probe stays separate from the real common path bank. */
  #queryContinuation(
    scope: AuthorityOriginalSourceAttackReadScope,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.readBindings(),
      sourceId = o.actor.sourcePath,
      targetId = target.sourcePath
    check(target === scope.target(), 'actual selected Source continuation target required')
    const known = new Map<string, AuthorityEntity>([
        [sourceId, o.actor],
        [targetId, target],
      ]),
      entity = (id: OriginalCombatObjectId) => {
        check(id !== null && known.has(id), 'foreign native continuation object')
        return known.get(id)!
      },
      field = (id: OriginalCombatObjectId, key: number) => this.#field(scope, entity(id), key, draft),
      location = (id: OriginalCombatObjectId) => scope.location(entity(id)),
      obstruction = (id: OriginalCombatObjectId, at: Readonly<{ low: number; high: number }>) => {
        check(entity(id) === o.actor, 'foreign native continuation ray source')
        return this.#ray(target, at, draft)
      }
    return canContinueOriginalAttack(sourceId, targetId, {
      guard: body => draft.guard(body),
      assertionFailed: (_address, _line, expression) => fail('native assertion: ' + expression),
      sourceActive: id => {
        check(entity(id) === o.actor, 'foreign native active actor')
        return this.#activeActor(scope, draft)
      },
      intField: field,
      isDead: id => (originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
      location,
      obstruction: (id, at) => freeze({ blockerId: obstruction(id, at).objectId }),
      probePath: (source, to, initial, mode) => {
        check(
          source === sourceId &&
            mode === 1 &&
            initial.field00 === 0 &&
            initial.fieldD0 === 0 &&
            initial.fieldD4 === 0 &&
            initial.fieldD8 === 0 &&
            initial.fieldE0 === 0 &&
            initial.fieldE4 === 0,
          'actual4294F0 initialized local probe required',
        )
        const capture = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture
        return originalAttackProbePath({
          guard: body => draft.guard(body),
          sourceId: () => source,
          targetLocation: () => to,
          flags: () => mode,
          location,
          intField: field,
          canOpenDoors: id => {
            check(entity(id) === o.actor, 'foreign local probe actor')
            return this.#pathCanOpenDoors(scope)
          },
          isBiped: id => {
            check(entity(id) === o.actor, 'foreign local probe actor')
            return this.#pathIsBiped(scope, draft)
          },
          concealed: id => {
            check(entity(id) === o.actor, 'foreign local probe actor')
            return this.#pathConcealed(scope, draft)
          },
          effectiveSneak: () => fail('reached426560 concealed skill6 requires its genuine owner'),
          nextLocation: (from, rotation) => this.#moveAdjacent(capture, draft, from, rotation),
          pathCollisionFlags: originalActorCollisionFlags,
          terrainUnavailable: at => {
            const services = apply(nativeWorldServices, this, [capture, draft]) as ReturnType<
              AuthorityOriginalAttackNative['planningWorldServices']
            >
            return readOriginalRouteTerrainBlocked(
              services.terrain,
              this.#moveMapId(capture, draft),
              [at.high, at.low],
              0,
            )
          },
          collides: (id, from, rotation, flags) => {
            check(entity(id) === o.actor, 'actual local-probe mover required')
            return this.#probeCollision(capture, draft, from, rotation, flags)
          },
          preparePath: (request, mode) => this.#prepareNativePath(scope, capture, draft, request, mode),
          findPath: request => this.#findNativePath(capture, draft, request, 200, request.directionOffset),
          isPc: id => (field(id, 0x14f) === 15 ? 1 : 0),
          stopAction: () => stopAuthorityOriginalAttackAction(o.world, this, capture, draft),
          assertionFailed: (_address, _line, expression) => fail('native probe assertion: ' + expression),
        })
      },
    })
  }
  /**426560's one-step43FD70 preamble uses the same retained complete
   * Native image as the preceding ray and following private path search.
   * It does not borrow Portal-only440700 flags5 or an ordinary Run owner. */
  #probeCollision(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    rotation: number,
    flags: number,
  ): 0 | 1 {
    check(
      rotation === originalActorSceneryArtRotation(this.#candidate(draft).currentAid),
      'actual noncentered Source probe rotation required',
    )
    return this.#actorCollision(cap, draft, at, rotation, flags)
  }
  /**43FD70 at the actual actor LOCATION, shared by426560 and425760. The
   * direction remains the caller's native operand, including path-byte mode. */
  #actorCollision(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    rotation: number,
    flags: number,
    movement = false,
  ): 0 | 1 {
    const o = this.readBindings(),
      state = this.#candidate(draft),
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      image = movement
        ? this.#planningMovementImage(cap, draft)
        : (apply(nativeWorldImage, this, [cap, draft]) as AuthorityOriginalNpcPlanningReservation),
      ports = planningSceneryRoutes(),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      mover = apply(referenceHandle, o.references, [o.actor])
    check(
      editor &&
        mover &&
        at.low === state.location.low &&
        at.high === state.location.high &&
        Number.isInteger(rotation) &&
        rotation >= 0 &&
        rotation <= 7,
      'actual Source actor collision operands required',
    )
    const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
      fact = (handle: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal') =>
        movement
          ? ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, facet)
          : ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, handle, facet),
      review = () => ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, mover, at),
      host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
        queryLocation: (point, mask) => {
          check(mask === 3 || mask === 0x3801f, 'actual43FD70 loaded query mask required')
          const rows = movement
              ? ports.queryAuthorityOriginalAttackCollisionGround(image, editor, owners.ground, draft, point, mask)
              : ports.queryAuthorityOriginalAttackRayGround(image, editor, owners.ground, draft, point, mask),
            lease = freeze({})
          leases.set(lease, rows)
          return lease
        },
        handles: lease => {
          const rows = leases.get(lease)
          check(rows, 'actual noncentered probe query borrow required')
          return rows
        },
        cleanupQuery: lease => {
          check(leases.delete(lease), 'noncentered probe query borrow already released')
        },
        objectType: handle => fact(handle, 'base').type,
        currentArt: handle => {
          const v = fact(handle, 'base')
          check((v.type === 0 || v.type === 1) && v.currentArt !== null, 'actual probe Wall/Portal word required')
          return v.currentArt
        },
        artRotation: originalActorSceneryArtRotation,
        wallPiece: aid => {
          check(aid >>> 28 === 1, 'actual probe Wall ART required')
          return (aid >>> 14) & 63
        },
        spellFlags: handle => fact(handle, 'spell').spellFlags!,
        portalDamage: aid => {
          check(aid >>> 28 === 3, 'actual probe Portal ART required')
          return aid & 0x200
        },
        portalOpen: handle => fact(handle, 'portal').portalOpen!,
        objectFlags: handle => fact(handle, 'flags').flags,
        isDead: handle => {
          if (movement)
            return ports.readAuthorityOriginalAttackMovementLife(image, editor, owners.ground, draft, handle)
          const v = ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, handle, 'life')
          check((v.type === 15 || v.type === 16) && v.dead !== null, 'actual probe Critter life required')
          return v.dead
        },
        locationInDirection: (point, direction) => this.#moveAdjacent(cap, draft, point, direction),
        portalBlocks: (who, portal, direction) => {
          check(who.low === mover.low && who.high === mover.high, 'actual Native collision mover required')
          return (
            ports.readAuthorityOriginalAttackPortalPermission(
              image,
              editor,
              owners.ground,
              draft,
              portal,
              direction,
            ) !== 0
          )
        },
        leader: () => fail('43FD70 does not query a leader'),
        restrictionMode: () => fail('43FD70 does not read restriction mode'),
        pcLedRestriction: () => fail('43FD70 does not invoke4BD430'),
        hasGoal: () => fail('43FD70 does not query Scenery goals'),
      }
    review()
    let result:
        | ReturnType<typeof originalActorCollisionBlocked<Readonly<{ low: number; high: number }>, object>>
        | undefined,
      failed = false,
      fault: unknown
    try {
      result = originalActorCollisionBlocked({ mover, location: at, rotation, flags }, host)
      check(leases.size === 0, 'noncentered probe leaked a query borrow')
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Noncentered probe and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    check(result, 'actual noncentered collision result required')
    return result.blocked
  }
  /**425840 uses the same genuine Native image as the parent distance/route.
   * For mask400,43D0E0/43D280 change only the target flag bit; their147 mask
   * is0, with no Ground, Off, Light or collision-list write. Keep this bracket
   * invocation-local: no script or yield observes it and no flag is published.
   * Server presentation has no original Win32 invalidation rectangles. */
  #nearCollision(
    scope: AuthorityOriginalSourceAttackReadScope,
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    target: AuthorityEntity,
    from: Readonly<{ low: number; high: number }>,
    to: Readonly<{ low: number; high: number }>,
    rotation: number,
    portalUse?: AuthorityOriginalAttackCallbackReading,
  ): 0 | 1 {
    const o = this.readBindings(),
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      image = portalUse
        ? this.#planningMovementImage(cap, draft)
        : (apply(nativeWorldImage, this, [cap, draft]) as AuthorityOriginalNpcPlanningReservation),
      ports = planningSceneryRoutes(),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      mover = apply(referenceHandle, o.references, [o.actor]),
      destination = apply(referenceHandle, o.references, [target])
    check(editor && mover && destination, 'actual selected Native collision tuple required')
    if (portalUse) {
      const context = portalUse.context
      check(
        context &&
          target.base.type === 'Portal' &&
          ((portalUse.port === 'portalUse' &&
            context.frame.goal === 12 &&
            context.state.currentState === 5 &&
            context.frame.block?.low === destination.low &&
            context.frame.block.high === destination.high) ||
            (portalUse.port === 'nearTarget' &&
              ((context.frame.goal === 38 && context.state.currentState === 1) ||
                (context.frame.goal === 8 && context.state.currentState === 0)) &&
              context.frame.target.low === destination.low &&
              context.frame.target.high === destination.high)),
        'actual selected Native Portal approach/Use collision required',
      )
    } else check(target === scope.target(), 'actual selected Native near-target tuple required')
    const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
      same = (a: Readonly<{ low: number; high: number }>, b: Readonly<{ low: number; high: number }>) =>
        a.low === b.low && a.high === b.high,
      fact = (h: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal' | 'life') =>
        portalUse
          ? {
              ...ports.readAuthorityOriginalAttackCollisionFact(
                image,
                editor,
                owners.ground,
                draft,
                h,
                facet === 'life' ? 'base' : facet,
              ),
              dead:
                facet === 'life'
                  ? ports.readAuthorityOriginalAttackMovementLife(image, editor, owners.ground, draft, h)
                  : null,
            }
          : ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, h, facet),
      review = () =>
        portalUse
          ? ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, mover, from)
          : ports.assertAuthorityOriginalAttackRayImage(image, editor, owners.ground, draft, mover, destination)
    review()
    check(
      same(fact(mover, 'base').location, from) &&
        same(fact(destination, 'base').location, to) &&
        rotation === originalSpellRotationBetween(from, to),
      'actual captured near-target LOCATION/direction required',
    )
    let originalFlags: number | undefined, targetFlags: number | undefined
    const host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
      queryLocation: (at, mask) => {
        check(mask === 3 || mask === 0x3801f, 'actual near-target43FDC0 query mask required')
        const rows = portalUse
            ? ports.queryAuthorityOriginalAttackCollisionGround(image, editor, owners.ground, draft, at, mask)
            : ports.queryAuthorityOriginalAttackRayGround(image, editor, owners.ground, draft, at, mask),
          lease = freeze({})
        leases.set(lease, rows)
        return lease
      },
      handles: lease => {
        const rows = leases.get(lease)
        check(rows, 'actual near-target query borrow required')
        return rows
      },
      cleanupQuery: lease => {
        check(leases.delete(lease), 'near-target query borrow already released')
      },
      objectType: h => fact(h, 'base').type,
      currentArt: h => {
        const v = fact(h, 'base')
        check((v.type === 0 || v.type === 1) && v.currentArt !== null, 'actual near-target Wall/Portal AID required')
        return v.currentArt
      },
      artRotation: originalActorSceneryArtRotation,
      wallPiece: aid => {
        check(aid >>> 28 === 1, 'actual near-target Wall ART required')
        return (aid >>> 14) & 63
      },
      spellFlags: h => fact(h, 'spell').spellFlags!,
      portalDamage: aid => {
        check(aid >>> 28 === 3, 'actual near-target Portal ART required')
        return aid & 0x200
      },
      portalOpen: h => fact(h, 'portal').portalOpen!,
      objectFlags: h => {
        if (!same(h, destination)) return fact(h, 'flags').flags
        check(targetFlags !== undefined, 'near-target flag bracket was not acquired')
        return targetFlags
      },
      isDead: h => {
        const v = fact(h, 'life')
        check((v.type === 15 || v.type === 16) && v.dead !== null, 'actual near-target Critter life required')
        return v.dead
      },
      locationInDirection: (at, direction) => this.#moveAdjacent(cap, draft, at, direction),
      portalBlocks: (who, portal, direction) => {
        check(who.low === mover.low && who.high === mover.high, 'actual Native collision mover required')
        return (
          ports.readAuthorityOriginalAttackPortalPermission(image, editor, owners.ground, draft, portal, direction) !==
          0
        )
      },
      leader: () => fail('43FDC0 does not query a leader'),
      restrictionMode: () => fail('43FDC0 does not read restriction mode'),
      pcLedRestriction: () => fail('43FDC0 does not invoke4BD430'),
      hasGoal: () => fail('43FDC0 does not query Scenery goals'),
    }
    let result: 0 | 1 | undefined,
      failed = false,
      fault: unknown
    try {
      result = originalAttackNearCollision({
        guard: body => draft.guard(body),
        collisionFlags: () => {
          let flags = (word(this.#field(scope, o.actor, 0x14, draft)) & 0x20000) !== 0 ? 3 : 0
          if (this.#pathCanOpenDoors(scope) === 0) flags |= 1
          check(this.#pathIsBiped(scope, draft) === 1, 'selected Critter45F570 must be biped')
          return flags
        },
        terrainBlocked: () =>
          readOriginalRouteTerrainBlocked(services.terrain, this.#moveMapId(cap, draft), [to.high, to.low], 0),
        targetFlags: () => {
          check(originalFlags === undefined, 'near-target flag bracket replay')
          return (targetFlags = originalFlags = fact(destination, 'flags').flags)
        },
        setTargetNoBlock: () => {
          check(targetFlags !== undefined, 'near-target flag bracket missing')
          targetFlags = (targetFlags | 0x400) >>> 0
        },
        clearTargetNoBlock: () => {
          check(targetFlags !== undefined, 'near-target flag bracket missing')
          targetFlags = (targetFlags & ~0x400) >>> 0
        },
        traverse: flags => {
          const r = originalActorCollisionTraversal({ mover, location: from, rotation, flags }, host)
          return freeze({ status: r.status, hasBlocker: r.blocker !== null, blockerClass: r.blockerClass })
        },
      })
      check(leases.size === 0, 'near-target collision leaked a query borrow')
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      check(targetFlags === originalFlags, 'near-target NoBlock bracket was not restored')
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Near-target collision and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    return result!
  }
  #sourceAptitude(
    scope: AuthorityOriginalSourceAttackReadScope,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): Readonly<{ value: number; sectorAdjustment: number }> {
    const o = this.readBindings(),
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture
    check(
      actor === o.actor || actor === o.player || actor === scope.target(),
      'actual native aptitude operand required',
    )
    const terms = readAuthorityResourceSourceAptitudeTerms(o.resources, actor, draft)
    let sectorAdjustment: number | undefined
    const value = evaluateOriginalSourceAptitude(terms, () => {
      const at = scope.location(actor),
        services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
          AuthorityOriginalAttackNative['planningWorldServices']
        >
      check(typeof o.map.id === 'string', 'actual Source aptitude map ID required')
      return (sectorAdjustment = readOriginalRouteTerrainAptitudeAdjustment(services.terrain, o.map.id, [
        at.high,
        at.low,
      ]))
    })
    check(sectorAdjustment !== undefined, 'actual loaded Source aptitude sector required')
    return freeze({ value, sectorAdjustment })
  }
  #weaponRange(scope: AuthorityOriginalSourceAttackReadScope, item: ItemEntity, draft: ScriptTransactionDraft): number {
    const o = this.readBindings()
    return originalWeaponRange({
      objectType: () => this.#field(scope, item, 0x14f, draft),
      field: key => this.#field(scope, item, key, draft),
      complexity: () => this.#field(scope, item, 0x60, draft),
      wearerType: () => this.#field(scope, o.actor, 0x14f, draft),
      aptitude: () => this.#sourceAptitude(scope, o.actor, draft).value,
    })
  }
  #npcArmorClass(
    scope: AuthorityOriginalSourceAttackReadScope,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): OriginalPcArmorClassReading {
    const o = this.readBindings()
    check(target !== o.player && target === scope.target(), 'actual selected NPC armor target required')
    const held = new Map<string, ItemEntity>(),
      worn: { slot: number; id: string; armor: boolean; ordinary?: number; magic?: number; adjusted?: number }[] = []
    let base: number | undefined, foldedBase: number | undefined, derivedAdjustment: number | undefined
    const entity = (id: string) => {
        const item = held.get(id)
        check(item, 'actual first-match NPC worn item required')
        return item
      },
      source = () => scope.npcArmorSource(target),
      field = (id: string, key: number) => this.#field(scope, entity(id), key, draft)
    const value = originalCritterArmorClass({
      guard: body => draft.guard(body),
      baseArmorClass: () => (base = source().base),
      worn: slot => {
        const item = scope.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
        if (!item) return null
        held.set(item.sourcePath, item)
        worn.push({ slot, id: item.sourcePath, armor: false })
        return item.sourcePath
      },
      objectType: id => {
        const type = field(id, 0x14f)
        worn[worn.length - 1]!.armor = type === 7
        return type
      },
      armorAdjustment: id => (worn[worn.length - 1]!.ordinary = i32(field(id, 0x98))),
      armorMagicAdjustment: id => (worn[worn.length - 1]!.magic = i32(field(id, 0x99))),
      adjustedMagicValue: (id, input) => {
        const adjusted = originalItemAdjustedMagicValue(
          {
            complexity: () => field(id, 0x60),
            wearerType: () => this.#field(scope, target, 0x14f, draft),
            aptitude: () => this.#sourceAptitude(scope, target, draft).value,
          },
          input,
        )
        worn[worn.length - 1]!.adjusted = adjusted
        return adjusted
      },
      foldArmorEffects: input => (foldedBase = foldOriginalResourceEffects(input, 10, source().effects)),
      effectiveArmorAdjustment: () => (derivedAdjustment = originalNpcArmorClassStat(source())),
    })
    check(
      base !== undefined && foldedBase !== undefined && derivedAdjustment !== undefined,
      'actual NPC armor calculation incomplete',
    )
    return freeze({ value, base, foldedBase, derivedAdjustment, worn: freeze(worn.map(row => freeze({ ...row }))) })
  }
  #targetPerception(
    token: AuthorityOriginalAttackCallback,
    scope: AuthorityOriginalSourceAttackReadScope,
    observer: AuthorityEntity,
    subject: AuthorityEntity,
    kind: 'sight' | 'hearing',
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.readBindings()
    check(
      observer === scope.target() && observer !== o.player && subject === o.actor,
      'actual selected NPC observer and attacker required',
    )
    const entity = (id: OriginalCombatObjectId) => {
        check(id === observer.sourcePath || id === subject.sourcePath, 'foreign perception actor')
        return id === observer.sourcePath ? observer : subject
      },
      field = (id: OriginalCombatObjectId, key: number) => this.#field(scope, entity(id), key, draft),
      missing = (operation: string): never =>
        fail('reached Native perception ' + operation + ' requires its genuine Source owner'),
      trace = (a: OriginalCombatObjectId, b: OriginalCombatObjectId, mode: 'sight' | 'hearing') => {
        check(entity(a) === observer && entity(b) === subject, 'actual reversed perception pair required')
        return readAuthorityOriginalSourceAttackPerceptionRay(o.world, this, token, observer, subject, mode, draft)
      },
      host: OriginalCritterPerceptionHost = {
        guard: body => draft.guard(body),
        critterFlags: id => field(id, 0xda),
        objectFlags: id => field(id, 0x13),
        spellFlags: id => field(id, 0x14),
        unconscious: id =>
          originalCritterIsUnconscious(entity(id), {
            guard: body => draft.guard(body),
            objectType: who => this.#field(scope, who, 0x14f, draft),
            critterFlags: who => this.#field(scope, who, 0xda, draft),
            currentFatigue: who => scope.resources(who).fatiguePoints,
          }),
        minimumPerception: () => missing('4B0EE0 invisible-target minimum PE'),
        facesTarget: (a, b) =>
          originalCritterFacesDirection(
            originalSpellRotationBetween(scope.location(entity(a)), scope.location(entity(b))),
            originalCurrentAidRotation(word(field(a, 1))),
          ),
        perception: id => readAuthorityResourceSourceNpcPerception(o.resources, entity(id), draft),
        prowling: id => {
          const type = field(id, 0x14f)
          return (type === 15 || type === 16) && (word(field(id, 0xda)) & 1) !== 0
        },
        prowlingChance: () => missing('4C62E0 Prowling chance'),
        prowlingModifier: () => missing('4C8430 Prowling modifier'),
        distance: (a, b) => {
          const from = scope.location(entity(a)),
            to = scope.location(entity(b)),
            x = BigInt(from.low) - BigInt(to.low),
            y = BigInt(from.high) - BigInt(to.high),
            dx = x < 0n ? -x : x,
            dy = y < 0n ? -y : y
          return dx > dy ? dx : dy
        },
        sightRay: (a, b) => {
          const ray = trace(a, b, 'sight')
          return { cost: ray.cost, blocked: ray.blocker !== null }
        },
        hearingAdjustment: index => {
          check(index === 0, 'only original release hearing adjustment0 is selected')
          return 0
        }, // same immutable5B50C0 cell minus itself
        soundPathCost: (a, b) => trace(a, b, 'hearing').cost,
      }
    return kind === 'sight'
      ? originalCritterSightDistance(observer.sourcePath, subject.sourcePath, host)
      : originalCritterHearingDistance(observer.sourcePath, subject.sourcePath, 0, host)
  }
  #animation(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
    const aid = word(this.#field(scope, this.readBindings().actor, 1, draft))
    check(aid >>> 28 === 2, 'reached non-Critter native animation getter requires its defining codec')
    return (aid >>> 6) & 31
  }
  request(token: AuthorityOriginalAttackRequest, draft: ScriptTransactionDraft): number {
    check(
      !this.#restore && !this.#restoreReservation && !this.#restoreTransitioning,
      'Native actor is reserved for restore',
    )
    const o = this.readBindings(),
      read = readAuthorityOriginalAttackRequest(token, this, o.world, draft)
    try {
      return draft.guard(() => {
        if (read.portalPermission !== null)
          return this.#with(
            read,
            draft,
            () => {
              check(
                read.target === null &&
                  !read.flee &&
                  !read.idle &&
                  read.movement === null &&
                  read.retreatDistance === null &&
                  read.equipmentKind === null,
                'actual standalone Portal query required',
              )
              const portal = read.portalPermission!.portal,
                handle = apply(referenceHandle, o.references, [portal])
              check(
                handle && apply(referenceResolve, o.references, [handle])?.entity === portal,
                'Portal query requires its actual current Reference',
              )
              const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                image = this.#planningMovementImage(cap, draft),
                owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
                services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
                  AuthorityOriginalAttackNative['planningWorldServices']
                >,
                editor = apply(nativeDeref, services.editor, [])
              check(editor, 'actual Native Portal Editor required')
              const code = planningSceneryRoutes().readAuthorityOriginalAttackPortalPermission(
                image,
                editor,
                owners.ground,
                draft,
                handle,
                read.portalPermission!.rotation,
              )
              read.completePortalPermission(code)
              return code
            },
            token,
            true,
            true,
          )
        if (read.useObject !== null)
          return this.#with(read, draft, scope => {
            check(
              read.target === null &&
                !read.flee &&
                !read.idle &&
                read.movement === null &&
                read.retreatDistance === null &&
                read.equipmentKind === null,
              'actual standalone UseObject request required',
            )
            const target = read.useObject!,
              handle = apply(referenceHandle, o.references, [target])
            check(
              handle && apply(referenceResolve, o.references, [handle])?.entity === target,
              'UseObject requires its actual Portal Reference',
            )
            check(target.base.type === 'Portal' && target.map === o.map, 'UseObject requires an actual same-map Portal')
            if (this.#activeActor(scope, draft) === 0) return 0
            const policy = this.#owners()
            check(
              policy.realtime === true &&
                !policy.actionAccountingActive &&
                !policy.localTurnActorEnabled &&
                policy.legacyNetworkFlags === 0,
              'active or legacy UseObject requires its defining owner',
            )
            check(
              readOriginalCombatMode(read.actorId, {
                guard: body => draft.guard(body),
                intField: (id, key) => {
                  check(id === read.actorId, 'actual Portal interaction actor required')
                  return this.#field(scope, o.actor, key, draft)
                },
              }) === 0,
              'combat Portal interaction requires its original constructor policy',
            )
            if ((word(this.#field(scope, o.actor, 0x14, draft)) & 0x20000) !== 0) return 0
            return readAuthorityOriginalSourceMoveAdmission(o.world, this, draft)
          })
        if (read.flee)
          return this.#with(read, draft, scope => {
            check(
              read.target &&
                read.movement === null &&
                !read.idle &&
                read.retreatDistance === null &&
                read.equipmentKind === null,
              'actual standalone434980 request required',
            )
            if (this.#activeActor(scope, draft) === 0) return 0
            const policy = this.#owners()
            check(
              policy.realtime === true &&
                !policy.actionAccountingActive &&
                !policy.localTurnActorEnabled &&
                policy.legacyNetworkFlags === 0,
              'active or legacy flee admission requires its defining action owner',
            )
            return 1
          })
        if (read.equipmentKind !== null)
          return this.#with(read, draft, scope => {
            const bindings = readAuthorityOriginalNativeActorEquipmentBindings(o.world, this, draft),
              current = () => {
                const fresh = readAuthorityOriginalNativeActorEquipmentBindings(o.world, this, draft)
                for (const key of [
                  'sources',
                  'manager',
                  'map',
                  'actor',
                  'player',
                  'scripts',
                  'ownership',
                  'resources',
                  'metadata',
                  'ammunition',
                  'motionContent',
                ] as const)
                  check(fresh[key] === bindings[key], 'Native equipment owner changed')
                check(
                  scope.actor() === o.actor && bindings.actor === o.actor,
                  'actual Native equipment Source actor required',
                )
              }
            current()
            readAuthorityAmmoOwnerIdentity(bindings.ammunition, o.ownership)
            const result = maintainOriginalNpcDefenderEquipment(
              { ...bindings, references: o.references },
              draft,
              read.equipmentKind!,
              read.target,
              {
                assertCurrent: current,
                read: scope,
                unsupported: operation =>
                  fail('reached Native equipment ' + operation + ' requires its genuine operation owner'),
                ammoQuantity: type => {
                  current()
                  return apply(readNativeAmmoAmount, bindings.ammunition, [o.actor.sourcePath, type, draft]) as number
                },
                artValidity: aid => {
                  current()
                  return validateBoundOriginalSourceAttackMotionArt(bindings.motionContent, o.world, o.inputs, aid)
                },
              },
            )
            read.completeEquipment(result)
            return 1
          })
        if (read.retreatDistance !== null)
          return this.#with(
            read,
            draft,
            scope => {
              check(
                read.target && scope.target() === read.target && scope.actor() === o.actor,
                'actual retreat query actor/target required',
              )
              const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                actor = apply(referenceHandle, o.references, [o.actor])
              check(actor, 'actual retreat mover Reference required')
              const from = scope.location(o.actor),
                target = scope.location(read.target),
                request = freeze({
                  actor: freeze({ ...actor }),
                  from: freeze([from.low, from.high] as const),
                  target: freeze([target.low, target.high] as const),
                  flags: 0x800,
                  maximumSteps: 100,
                  retreatDistance: read.retreatDistance!,
                }),
                searched = searchAuthorityOriginalAttackNativePath(o.world, this, cap, request, draft),
                result = searched.result.path
              check(result.target && result.flags !== undefined, 'actual rewritten retreat packet required')
              read.completeRetreatPlanning({ ...result, target: result.target, flags: result.flags })
              return result.count === 0 ? 0 : 1
            },
            token,
            true,
            true,
          )
        const known = new Map<string, AuthorityEntity>([[read.actorId, o.actor]])
        if (read.target && read.targetId) known.set(read.targetId, read.target)
        const entity = (id: OriginalCombatObjectId) => {
            check(id !== null && known.has(id), 'native request object is outside the actual Source invocation')
            return known.get(id)!
          },
          unavailable = (): never => fail('reached native request operation has no Source binding'),
          host = (scope: AuthorityOriginalSourceAttackReadScope) =>
            ({
              guard: <T>(body: () => T) => draft.guard(body),
              equippedWeapon: (id: OriginalCombatObjectId, slot: 1004) => {
                check(entity(id) === o.actor, 'foreign native wield actor')
                const item = scope.worn(slot)
                if (item) known.set(item.sourcePath, item)
                return item?.sourcePath ?? null
              },
              intField: (id: OriginalCombatObjectId, field: number) => this.#field(scope, entity(id), field, draft),
              attackCost: (id: OriginalCombatObjectId) => {
                check(entity(id) === o.actor, 'foreign native attack cost actor')
                const weapon = scope.worn(1004),
                  speed = this.#weaponSpeed(scope, weapon, draft)
                return originalAttackCostFromWeaponSpeed(speed)
              },
              canStart: (id: OriginalCombatObjectId, _cost: number) => {
                check(entity(id) === o.actor, 'foreign native AP actor')
                if (this.#activeActor(scope, draft) === 0) return 0
                check(this.#owners().realtime === true, 'actual realtime AP bypass required')
                return 1
              },
              prepareGoal: (id: OriginalCombatObjectId, goal: 18) => read.prepareGoal(entity(id).sourcePath, goal),
              setGoalTarget: (goal: object, id: OriginalCombatObjectId) => read.setGoalTarget(goal, id),
              setGoalSound: (goal: object, sound: number) => read.setGoalSound(goal, sound),
              goalConflicts: (id: OriginalCombatObjectId, goal: object) =>
                read.goalConflicts(entity(id).sourcePath, goal),
              moveBlocker: (id: OriginalCombatObjectId) => {
                check(entity(id) === o.actor, 'foreign native blocker actor')
                return this.#moveBlocker(scope, read, draft)
              },
              canInterrupt: () => fail('request interruption must run between Source read scopes'),
              addGoal: (goal: object) => {
                if (read.addGoal(goal) === 0) return 0
                check(o.actor !== o.player, 'reached local-PC460280 requires its native Source UI owner')
                check(this.#owners().realtime === true, 'actual realtime registration route required')
                return read.completeGoalAdd(goal)
              },
              clearActorGoal: (id: OriginalCombatObjectId) => read.clearActorGoal(entity(id).sourcePath),
              multiplayerFlags: () => {
                check(this.#owners().legacyNetworkFlags === 0, 'actual original-offline rule policy required')
                return 0
              },
              fatigueCurrent: (id: OriginalCombatObjectId) => {
                check(entity(id) === o.actor, 'foreign native fatigue actor')
                return i32(scope.resources().fatiguePoints)
              },
              enableLastGoalRunning: () => {
                const goal = read.lastGoal()
                check(goal, 'native last-added slot unavailable')
                const category = i32(scope.encumbrance())
                check(category >= 0 && category <= 6, 'native carrying category required')
                if (category < 4) read.setLastGoalFlags((goal.flags | 0x40) >>> 0)
              },
              assertionFailed: (_address: unknown, _line: unknown, expression: string) =>
                fail('native assertion: ' + expression),
              checkRemove: unavailable,
              remove: unavailable,
              throwGoal: unavailable,
              location: unavailable,
              pleaseMove: unavailable,
              alwaysRun: unavailable,
            }) as unknown as OriginalAttackCallbacksHost
        const preparation = this.#with(
          read,
          draft,
          scope => {
            if (read.idle)
              return requestOriginalFidget(read.actorId, {
                guard: body => draft.guard(body),
                legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
                objectType: id => {
                  check(id === read.actorId, 'actual Native idle request actor required')
                  return this.#field(scope, o.actor, 0x14f, draft)
                },
                assertionFailed: () => fail('native fidget type assertion'),
                canStart: (id, cost) => {
                  check(id === read.actorId && cost === 0, 'actual zero-cost Native fidget admission required')
                  if (this.#activeActor(scope, draft) === 0) return 0
                  check(
                    this.#owners().localTurnActorEnabled === false && !this.#owners().actionAccountingActive,
                    'active Native fidget accounting requires its defining owner',
                  )
                  return 1
                },
                isFidgeting: id => {
                  check(id === read.actorId, 'actual idle query subject required')
                  return read.isFidgeting(id)
                },
                hasMainGoal: id => {
                  check(id === read.actorId, 'actual main query subject required')
                  return read.hasMainGoal(id)
                },
                currentAid: id => {
                  check(id === read.actorId, 'actual idle current ART subject required')
                  return this.#field(scope, o.actor, 1, draft)
                },
                artAnimation: aid => originalCurrentAidAnimation(word(aid)),
                prepareGoal: (id, goal) => {
                  check(id === read.actorId, 'actual Native initialized idle subject required')
                  return read.prepareFidgetGoal(id, goal)
                },
                addGoal: goal => read.addFidgetGoal(goal),
              })
            if (read.movement?.goalType === 4)
              return prepareOriginalNativeRunTo(read.actorId, read.movement.location, {
                guard: body => draft.guard(body),
                admit: id => {
                  check(id === read.actorId, 'actual run-to actor required')
                  if (this.#activeActor(scope, draft) === 0) return 0
                  return readAuthorityOriginalSourceMoveAdmission(o.world, this, draft)
                },
                compatibleGoal: id => {
                  check(id === read.actorId, 'actual run-to query actor required')
                  return read.compatibleMovement()
                },
                goalLocation: goal => read.movementLocation(goal),
                retarget: (goal, at) => read.retargetMovement(goal, at),
                enableExistingRunning: goal => read.enableExistingRunning(goal),
                prepareGoal: (id, goal) => read.prepareGoal(id, goal),
                setGoalLocation: (goal, at) => read.setMovementLocation(goal, at),
                addGoal: goal => (read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal)),
              })
            if (read.movement)
              return requestOriginalNativeMove(read.actorId, read.movement.location, read.movement.value, {
                guard: body => draft.guard(body),
                admit: id => {
                  check(id === read.actorId, 'actual movement actor required')
                  if (this.#activeActor(scope, draft) === 0) return 0
                  return readAuthorityOriginalSourceMoveAdmission(o.world, this, draft)
                },
                compatibleGoal: id => {
                  check(id === read.actorId, 'actual movement query actor required')
                  return read.compatibleMovement()
                },
                goalLocation: goal => read.movementLocation(goal),
                retarget: (goal, at) => read.retargetMovement(goal, at),
                prepareGoal: (id, goal) => read.prepareGoal(id, goal),
                setGoalLocation: (goal, at) => read.setMovementLocation(goal, at),
                setGoalValue: (goal, value) => read.setMovementValue(goal, value),
                addGoal: goal => (read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal)),
              })
            return prepareOriginalAttackGoalRequest(host(scope), read.actorId, read.targetId, read.soundId)
          },
          undefined,
          true,
        )
        if (typeof preparation === 'number') return preparation
        if (preparation.kind === 'run-interrupt') {
          check(preparation.actorId === read.actorId, 'actual prepared run-to actor required')
          const interrupted = read.canInterrupt(read.actorId, 3, 0, 0)
          return this.#with(
            read,
            draft,
            () =>
              completeOriginalNativeRunTo(preparation, interrupted, goal =>
                read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal),
              ),
            undefined,
            true,
          )
        }
        if (preparation.kind === 'completed') return preparation.value
        check(preparation.attacker === read.actorId, 'actual prepared attack request actor required')
        //424070 may synchronously run cleanup callbacks. No Source input cursor
        // or Native read body survives across that operation.
        const interrupted = read.canInterrupt(read.actorId, 3, 0, 0)
        return this.#with(
          read,
          draft,
          scope => completeOriginalAttackGoalRequest(host(scope), preparation, interrupted),
          undefined,
          true,
        )
      })
    } finally {
      read.close()
    }
  }
  #sceneryContext(
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.context &&
        (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
      'actual native movement frame required',
    )
    const context = read.context,
      aid = word(this.#field(scope, o.actor, 1, draft)),
      at = scope.location(o.actor),
      path = read.readScratch().path
    let direction: number
    if ((word(path.flags) & 1) === 0) {
      check(
        Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
        'actual path byte index required',
      )
      const byte = path.directions[path.index]!
      check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual path byte required')
      direction = (byte << 24) >> 24
    } else direction = originalActorSceneryArtRotation(aid)
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      image = this.#planningSceneryImage(cap, draft),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      ports = planningSceneryRoutes()
    check(editor, 'actual Native scenery Editor expired')
    const review = () =>
      ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at)
    review()
    let result:
        | ReturnType<typeof queryOriginalActorScenery<{ readonly low: number; readonly high: number }>>
        | undefined,
      failed = false,
      fault: unknown
    try {
      result = queryOriginalActorScenery<Readonly<{ low: number; high: number }>>(at, direction, {
        withObjects: (point, mask, body) =>
          body(ports.queryAuthorityOriginalAttackSceneryGround(image, editor, owners.ground, draft, point, mask)),
        currentArt: handle => {
          const fact = ports.readAuthorityOriginalAttackSceneryFact(image, editor, owners.ground, draft, handle)
          check(fact.type === 0 && fact.currentArt !== null, 'actual Source Wall AID required')
          return fact.currentArt
        },
        validatePortal: handle => {
          check(
            ports.readAuthorityOriginalAttackSceneryFact(image, editor, owners.ground, draft, handle).type === 1,
            'actual Source Portal required',
          )
        },
        locationInDirection: (point, dir) =>
          ports.stepAuthorityOriginalAttackSceneryLocation(image, editor, owners.ground, draft, point, dir),
      })
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Native scenery and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    check(result, 'actual Native scenery result required')
    if (result.matched) context.frame.block = result.target
    return result.matched
  }
  #classifyBlocker(
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.context &&
        (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
      'actual Native blocker movement frame required',
    )
    const context = read.context,
      aid = word(this.#field(scope, o.actor, 1, draft)),
      at = scope.location(o.actor),
      path = read.readScratch().path
    let direction: number
    if ((word(path.flags) & 1) === 0) {
      check(
        Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
        'actual blocker path byte index required',
      )
      const byte = path.directions[path.index]!
      check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual blocker path byte required')
      direction = (byte << 24) >> 24
    } else direction = originalActorSceneryArtRotation(aid)
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      image = this.#planningCollisionImage(cap, draft),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      ports = planningSceneryRoutes()
    check(editor, 'actual Native collision Editor expired')
    const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
      fact = (h: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal') =>
        ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, h, facet),
      review = () =>
        ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at),
      host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
        queryLocation: (point, mask) => {
          check(mask === 3 || mask === 0x3801f, 'actual440700 query mask required')
          const rows = ports.queryAuthorityOriginalAttackCollisionGround(
              image,
              editor,
              owners.ground,
              draft,
              point,
              mask,
            ),
            lease = freeze({})
          leases.set(lease, rows)
          return lease
        },
        handles: lease => {
          const rows = leases.get(lease)
          check(rows, 'expired Native collision query borrow')
          return rows
        },
        cleanupQuery: lease => {
          check(leases.delete(lease), 'Native collision query borrow already released')
        },
        objectType: h => fact(h, 'base').type,
        currentArt: h => {
          const f = fact(h, 'base')
          check((f.type === 0 || f.type === 1) && f.currentArt !== null, 'actual collision Wall/Portal AID required')
          return f.currentArt
        },
        artRotation: originalActorSceneryArtRotation,
        wallPiece: aid => {
          check(aid >>> 28 === 1, 'actual collision Wall ART required')
          return (aid >>> 14) & 63
        },
        spellFlags: h => fact(h, 'spell').spellFlags!,
        portalDamage: aid => {
          check(aid >>> 28 === 3, 'actual collision Portal ART required')
          return aid & 0x200
        },
        portalOpen: h => fact(h, 'portal').portalOpen!,
        objectFlags: h => fact(h, 'flags').flags,
        locationInDirection: (point, dir) =>
          ports.stepAuthorityOriginalAttackSceneryLocation(image, editor, owners.ground, draft, point, dir),
        isDead: () => fail('native440700 flags5 unexpectedly reached death'),
        portalBlocks: () => fail('native440700 flags5 unexpectedly reached Portal permission'),
        leader: () => fail('native440700 does not query a leader'),
        restrictionMode: () => fail('native440700 does not query restriction mode'),
        pcLedRestriction: () => fail('native440700 does not query PC-led restriction'),
        hasGoal: () => fail('native440700 does not query Scenery goals'),
      }
    review()
    let result:
        | ReturnType<typeof originalActorCollisionPortalBlocker<Readonly<{ low: number; high: number }>, object>>
        | undefined,
      failed = false,
      fault: unknown
    try {
      result = originalActorCollisionPortalBlocker(
        { mover: context.frame.self, location: at, rotation: direction, flags: 0 },
        host,
      )
      check(leases.size === 0, 'Native collision query borrow leaked')
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Native collision and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    check(result, 'actual Native blocker result required')
    if (result.matched) {
      check(result.blocker, 'actual Portal blocker required')
      context.frame.block = result.blocker
    }
    return result.matched
  }
  /** Real selected4272E0/OPEN11/AttemptOpen12 operands. The Portal is the
   * retained frame's block selector3, never the paired combat Source target. */
  #portalDecision(
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    name:
      | 'blockerInteractable'
      | 'portalValid'
      | 'portalPermissionProbe'
      | 'portalActorPermission'
      | 'portalPermissionFeedback'
      | 'portalPostUsePermission',
  ): 0 | 1 {
    const context = read.context,
      o = this.readBindings(),
      callbacks = {
        blockerInteractable: 0x4284f0,
        portalValid: 0x4284a0,
        portalPermissionProbe: 0x428750,
        portalActorPermission: 0x428690,
        portalPermissionFeedback: 0x4287e0,
        portalPostUsePermission: 0x428550,
      }
    check(
      context &&
        readOriginalAttackGoalTable(context.frame.goal).rows[context.state.currentState]?.callback === callbacks[name],
      'actual selected Portal decision row required',
    )
    const row = readOriginalAttackGoalTable(context.frame.goal).rows[context.state.currentState]!,
      handle = row.params[0] === 1 ? context.frame.target : context.frame.block
    if (!handle || (handle.low === 0 && handle.high === 0)) {
      check(
        name === 'portalValid' || name === 'blockerInteractable',
        'native Portal assertion: doorObj != OBJ_HANDLE_NULL',
      )
      return 0
    }
    if (name === 'portalActorPermission' && this.#pathCanOpenDoors(scope) === 0) return 0
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      image = this.#planningMovementImage(cap, draft),
      ports = planningSceneryRoutes(),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      at = scope.location(o.actor)
    check(editor, 'actual Native Portal Editor required')
    const review = () =>
        ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at),
      fact = (facet: 'base' | 'flags' | 'portal') =>
        ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, facet)
    review()
    let result: 0 | 1 = 0,
      permissionCode: number | null = null,
      failed = false,
      fault: unknown
    try {
      const flags = name === 'portalActorPermission' ? 0 : fact('flags').flags
      if (name === 'portalValid') result = (flags & 3) === 0 && fact('base').type === 1 ? 1 : 0
      else if (name === 'blockerInteractable') {
        if ((flags & 3) === 0 && !fact('portal').portalOpen) {
          const portal = apply(referenceResolve, o.references, [handle])?.entity
          check(portal, 'actual Portal Reference allocation required')
          result = read.commonGoal(portal.sourcePath) === null ? 1 : 0
        }
      } else if (name === 'portalActorPermission' || (flags & 3) === 0) {
        const direction = originalSpellRotationBetween(at, fact('base').location),
          code = ports.readAuthorityOriginalAttackPortalPermission(
            image,
            editor,
            owners.ground,
            draft,
            handle,
            direction,
          )
        permissionCode = code
        if (name === 'portalPermissionFeedback')
          result = 0 // Native4287E0 ignores the permission result.
        else if (name === 'portalPermissionProbe') result = code !== 0 ? 1 : 0
        else {
          result = code === 0 ? 1 : 0
          if (name === 'portalPostUsePermission' && code !== 0)
            check(
              services.soundPresentation === 'server-muted-v1',
              'actual native locked-feedback presentation policy required',
            )
        }
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Native Portal decision and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    const portal = apply(referenceResolve, o.references, [handle])?.entity,
      clockNative = context.state.process?.animationMs
    check(portal && clockNative !== undefined, 'actual Portal decision allocation and event clock required')
    this.#stagePortalDecision(
      draft,
      freeze({
        actorId: read.actorId,
        portalId: portal.sourcePath,
        handle: freeze({ ...handle }),
        clockNative,
        goal: context.frame.goal,
        row: context.state.currentState + 1,
        callback: callbacks[name],
        result,
        permissionCode,
      }),
    )
    return result
  }
  /** Session diagnostics contain scalar committed observations only. Never
   * inspect an active Source transaction or publish a rolled-back decision. */
  #stagePortalDecision(draft: ScriptTransactionDraft, row: OriginalNativePortalDecision): void {
    const expected = this.#options
    check(expected, 'live Native decision owner required')
    let applied = false,
      closed = false
    const before = () => check(!closed && this.#options === expected, 'Portal decision diagnostic lifetime changed')
    draft.enlist({
      preflightApply: before,
      apply: () => {
        before()
        applied = true
      },
      rollback: () => {
        applied = false
        closed = true
      },
      publish: () => {
        before()
        check(applied, 'committed Portal decision required')
        this.#portalDecisions = freeze([...this.#portalDecisions.slice(-63), row])
        applied = false
        closed = true
      },
      discard: () => {
        check(!applied, 'rollback diagnostic before disposal')
        closed = true
      },
    })
  }
  /** The Use capability exists only during the actual selected428A10 call.
   * Immutable path searches and independent permission reads cannot mint it. */
  assertPortalUsePlanning(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    portal: AuthorityEntity,
  ): void {
    const work = this.#portalUseWork,
      o = this.readBindings()
    check(
      work &&
        work.cap === cap &&
        work.draft === draft &&
        work.portal === portal &&
        apply(nativePlanningActive, this, [draft]) === cap,
      'actual selected Native Portal Use scope required',
    )
    const read = readAuthorityOriginalAttackCallback(work.token, this, o.world, draft),
      context = read.context,
      resolved = context?.frame.block && apply(referenceResolve, o.references, [context.frame.block])?.entity
    check(
      read.port === 'portalUse' &&
        context?.frame.goal === 12 &&
        context.state.currentState === 5 &&
        resolved === portal &&
        readOriginalAttackGoalTable(12).rows[5]?.callback === 0x428a10,
      'Native Portal Use selection changed',
    )
  }
  #portalUse(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const context = read.context,
      o = this.readBindings()
    check(
      read.port === 'portalUse' &&
        context?.frame.goal === 12 &&
        context.state.currentState === 5 &&
        !this.#portalUseWork,
      'actual selected428A10 required',
    )
    const handle = context.frame.block,
      portal = handle && apply(referenceResolve, o.references, [handle])?.entity,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture
    check(handle && portal?.base.type === 'Portal', 'actual selected Portal Reference required')
    //4B7CD0(actor,2) returns1 without a debit in the original realtime mode.
    check(
      readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
      'active Portal Use action accounting unsupported',
    )
    this.#field(scope, o.actor, 0x14, draft) // Native reads actor Spell flags before geometry.
    const image = this.#planningMovementImage(cap, draft),
      ports = planningSceneryRoutes(),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
      editor = apply(nativeDeref, services.editor, []) as object | undefined,
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      at = scope.location(o.actor)
    check(editor, 'actual Native Portal Use Editor required')
    const review = () =>
      ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at)
    review()
    let result: 0 | 1 = 0,
      failed = false,
      fault: unknown
    try {
      const target = ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, 'base')
      check(target.type === 1, 'actual Use target must remain Portal')
      const direction = originalSpellRotationBetween(at, target.location)
      if (this.#nearCollision(scope, cap, draft, portal, at, target.location, direction, read) === 0) {
        this.#portalUseWork = { token, cap, draft, portal }
        try {
          result =
            ports.readAuthorityOriginalAttackPortalUse(image, editor, owners.ground, draft, handle, direction) !== 0
              ? 1
              : 0
        } finally {
          this.#portalUseWork = null
        }
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Native Portal Use and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    const clockNative = context.state.process?.animationMs
    check(clockNative !== undefined, 'actual Portal Use event clock required')
    this.#stagePortalDecision(
      draft,
      freeze({
        actorId: read.actorId,
        portalId: portal.sourcePath,
        handle: freeze({ ...handle }),
        clockNative,
        goal: 12,
        row: 6,
        callback: 0x428a10,
        result,
        permissionCode: null,
      }),
    )
    return result
  }
  portalDecisionHistory(world: AuthorityOriginalSpellWorld): readonly OriginalNativePortalDecision[] {
    const o = this.#options
    check(o && o.world === world && !this.#active && !this.#busy, 'quiescent genuine Native Portal history required')
    readAuthorityOriginalSourceAttackNativeOwners(world, this)
    return this.#portalDecisions
  }
  #nextTile(
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.context &&
        (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
      'actual Native next-tile frame required',
    )
    const context = read.context,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      ports = planningSceneryRoutes(),
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>()
    let at: Readonly<{ low: number; high: number }> | undefined,
      review: (() => void) | undefined,
      editor: object | undefined,
      image: AuthorityOriginalNpcPlanningReservation | undefined
    const geometry = () => {
        check(at, 'actual4270B0 LOCATION read must precede queries')
        if (!image) {
          image =
            read.slotFlags() & 0x400 ? this.#planningMovementImage(cap, draft) : this.#planningNextTileImage(cap, draft)
          const services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
            AuthorityOriginalAttackNative['planningWorldServices']
          >
          editor = apply(nativeDeref, services.editor, []) as object | undefined
          check(editor, 'actual next-tile Editor expired')
          const captured = image,
            owner = editor,
            location = at
          review = () =>
            ports.assertAuthorityOriginalAttackSceneryImage(
              captured,
              owner,
              owners.ground,
              draft,
              context.frame.self,
              location,
            )
          review()
        }
        return image
      },
      host: OriginalAttackNextTileHost<Readonly<{ low: number; high: number }>, object> = {
        guard: body => draft.guard(body),
        actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
        assertionFailed: (_line, expression) => fail('native next-tile assertion: ' + expression),
        location: () => {
          at = scope.location(o.actor)
          return at
        },
        currentAid: () => this.#field(scope, o.actor, 1, draft),
        pathFlags: () => read.readScratch().path.flags,
        pathIndex: () => read.readScratch().path.index,
        pathCount: () => read.readScratch().path.count,
        pathByte: index => {
          const p = read.readScratch().path
          check(
            Number.isInteger(index) && index >= 0 && index < p.directions.length,
            'actual next-tile path byte required',
          )
          const value = p.directions[index]!
          check(
            Number.isInteger(value) && value >= 0 && value <= 255,
            'actual next-tile unsigned path storage required',
          )
          return (value << 24) >> 24
        },
        artRotation: originalActorSceneryArtRotation,
        adjacent: (point, direction) => this.#moveAdjacent(cap, draft, point, direction),
        queryLocation: (point, mask) => {
          const captured = geometry()
          check(editor, 'actual next-tile Editor required')
          const rows = ports.queryAuthorityOriginalAttackNextTileGround(
              captured,
              editor,
              owners.ground,
              draft,
              point,
              mask,
            ),
            lease = freeze({})
          leases.set(lease, rows)
          return lease
        },
        handles: lease => {
          const rows = leases.get(lease)
          check(rows, 'expired next-tile query borrow')
          return rows
        },
        cleanupQuery: lease => {
          check(leases.delete(lease), 'next-tile query borrow already released')
        },
        isDead: handle => {
          check(at && editor, 'actual queried near-end Source required')
          const life = apply(nativeWorldImage, this, [cap, draft]) as AuthorityOriginalNpcPlanningReservation
          ports.assertAuthorityOriginalAttackSceneryImage(life, editor, owners.ground, draft, context.frame.self, at)
          const fact = ports.readAuthorityOriginalAttackRayFact(life, editor, owners.ground, draft, handle, 'life')
          check((fact.type === 15 || fact.type === 16) && fact.dead !== null, 'actual near-end Source life unavailable')
          ports.assertAuthorityOriginalAttackSceneryImage(life, editor, owners.ground, draft, context.frame.self, at)
          return fact.dead ? 1 : 0
        },
        setBlocker: handle => {
          context.frame.block = handle
        },
        slotFlags: () => read.slotFlags(),
        slot400Interrupt: (from, next, direction) => this.#slot400Interrupt(scope, cap, draft, from, next, direction),
        objectRestricts: () => fail('reached427110 Trap4BBFE0 requires its complete native restriction owner'),
        trapEligible: () => fail('reached427110 Trap4BBE40 requires its complete native eligibility owner'),
      }
    let result: number | undefined,
      failed = false,
      fault: unknown
    try {
      result = originalAttackNextTileInterrupt(host)
      check(leases.size === 0, 'Native next-tile query borrow leaked')
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      review?.()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Native next-tile and independent Source close failed')
      throw error
    }
    if (failed) throw fault
    check(result === 0 || result === 1, 'actual next-tile result required')
    return result
  }
  #slot400Interrupt(
    scope: AuthorityOriginalSourceAttackReadScope,
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    next: Readonly<{ low: number; high: number }>,
    direction: number,
  ): 0 | 1 {
    const o = this.readBindings()
    return originalAttackSlot400Interrupt(
      {
        guard: body => draft.guard(body),
        actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
        canOpenDoors: () => this.#pathCanOpenDoors(scope),
        isBiped: () => this.#pathIsBiped(scope, draft),
        terrainBlocked: (point, flags) => {
          check(flags === 0, '425760 terrain local must remain zero')
          const services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
            AuthorityOriginalAttackNative['planningWorldServices']
          >
          return readOriginalRouteTerrainBlocked(
            services.terrain,
            this.#moveMapId(cap, draft),
            [point.high, point.low],
            flags,
          )
        },
        collides: (point, rotation, flags) => this.#actorCollision(cap, draft, point, rotation, flags, true),
      },
      at,
      next,
      direction,
    )
  }
  /**40DA50/40D9F0 use the same legacy local-PC handle. The authoritative
   * headless World explicitly owns NULL, independently of its attack target. */
  #localPc(draft: ScriptTransactionDraft): null {
    const state = readAuthorityOriginalSourceCombatState(this.readBindings().world, draft)
    check(
      state.profile === 'authoritative-headless-native-audio-disabled-v1' && state.nativeLocalPc === null,
      'actual headless native local-PC owner required',
    )
    return state.nativeLocalPc
  }
  #moveSpeed(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
    const o = this.readBindings(),
      terms = () => readAuthorityResourceSourceNpcMotionTerms(o.resources, o.actor, draft)
    return originalEffectiveCritterSpeed({
      guard: body => draft.guard(body),
      objectType: () => this.#field(scope, o.actor, 0x14f, draft),
      effectiveDexterity: () => terms().dexterity,
      queryControlledPcSpellFlag: mask => {
        check(mask === 0x04000000 && this.#localPc(draft) === null, 'actual headless458A80 query required')
        return 0
      },
      actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
      actorCritterFlags: () => this.#field(scope, o.actor, 0xda, draft),
      foldSpeedEffects: value => foldOriginalResourceEffects(value, 11, terms().speedEffects),
      minimumSpeed: () => terms().minimumSpeed,
      maximumSpeed: () => terms().maximumSpeed,
    })
  }
  #fidget(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
    name: 'beginFidget' | 'updateFidget' | 'continueFidget' | 'debitFidget',
  ): number {
    const context = read.context,
      rows = { beginFidget: 2, updateFidget: 1, continueFidget: 4, debitFidget: 3 }
    check(
      context?.frame.goal === 2 &&
        context.state.currentState === rows[name] &&
        context.state.process?.phase === 'callback' &&
        read.target === null,
      'actual selected Native goal2 callback required',
    )
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      actor = (id: OriginalCombatObjectId) => check(id === read.actorId, 'actual Native fidget operand required'),
      field = (id: OriginalCombatObjectId, key: number) => {
        actor(id)
        return this.#field(scope, o.actor, key, draft)
      },
      missing = () => fail('reached Native fidget assertion or unavailable ART/audio backend'),
      anchor = () => {
        check(
          scope.target() === o.player && this.#field(scope, o.player, 0x14f, draft) === 15,
          'actual World-controlled PC anchor required',
        )
        return o.player.sourcePath
      },
      distance = (id: OriginalCombatObjectId, target: OriginalCombatObjectId) => {
        actor(id)
        check(target === o.player.sourcePath, 'actual controlled PC distance operand required')
        const a = scope.location(o.actor),
          b = scope.location(o.player)
        return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
      },
      common = {
        guard: <T>(body: () => T) => draft.guard(body),
        sourceId: () => read.actorId,
        intField: field,
        slotFlags: () => read.slotFlags(),
        setSlotFlags: (value: number) => read.setSlotFlags(value),
        assertion: missing,
        debugBreak: missing,
        reportNullGoal: missing,
      }
    if (name === 'beginFidget')
      return beginOriginalFidgetAnimation({
        ...common,
        animationArgument: () => {
          check(context.frame.animationAid !== undefined, 'actual initialized goal2 frame48 required')
          return context.frame.animationAid | 0
        },
        partyAnchor: anchor,
        distance,
        setArtFrame: (aid, frame) => {
          check(frame === 0, 'actual fidget frame-zero argument required')
          return (word(aid) & ~0x7c000) >>> 0
        },
        critterAnimation: aid => originalCurrentAidAnimation(word(aid)),
        installAid: (id, aid) => {
          actor(id)
          if ((word(field(id, 0x13)) & 1) === 0) this.#stage(token, draft, 'currentAid', aid)
        },
        artInfo: aid => {
          const clip = this.#moveClip(cap, draft, aid)
          return { status: 0, fps: clip.rawFps }
        },
        setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        reportArtFailure: missing,
      })
    if (name === 'updateFidget')
      return updateOriginalFidgetAnimation({
        ...common,
        artInfo: aid => {
          const clip = this.#moveClip(cap, draft, aid)
          return { status: 0, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
        },
        artFrame: aid => (word(aid) >>> 14) & 31,
        advanceArtFrame: id => {
          actor(id)
          this.#advanceMotionFrame(token, scope, cap, draft, o)
        },
        artType: aid => word(aid) >>> 28,
        voice: (id, kind) =>
          lookupOriginalActorSound(
            {
              guard: body => draft.guard(body),
              objectType: who => field(who, 0x14f),
              currentPc: () => this.#localPc(draft),
              objectFlags: who => field(who, 0x13),
              soundEffect: who => field(who, 0x21),
            },
            id,
            kind,
          ),
        playVoice: (sound, enabled, id) => {
          actor(id)
          check(
            enabled === 1 && sound === -1 && this.#localPc(draft) === null,
            'positive Native fidget voice requires its presentation owner',
          )
          return -1
        },
      })
    if (name === 'continueFidget')
      return continueOriginalFidgetAnimation({
        guard: body => draft.guard(body),
        sourceId: () => read.actorId,
        inCombatMode: id => {
          actor(id)
          return readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field })
        },
        intField: field,
        partyAnchor: anchor,
        distance,
        assertion: missing,
        debugBreak: missing,
      })
    //433270 still charges literal4 after its ignored controlled-PC comparison.
    //4B7CD0 returns before AP reads under this actual disabled World policy.
    check(
      this.#localPc(draft) === null &&
        this.#owners().localTurnActorEnabled === false &&
        !this.#owners().actionAccountingActive,
      'active Native fidget debit4 requires its defining owner',
    )
    return 1
  }
  #moveClip(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, aid: number) {
    const o = this.readBindings(),
      row = this.#planningMetadata(cap, draft, false)
    if (!row.motionContent) row.motionContent = readAuthorityOriginalAttackMotionContent(o.world, this, cap, draft)
    return readBoundOriginalSourceAttackMotionClip(row.motionContent, o.world, o.inputs, aid)
  }
  #moveGeometry(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    const o = this.readBindings(),
      row = this.#planningMetadata(cap, draft, false)
    if (!row.movementRaw) row.movementRaw = createAuthorityRawPlanningData()
    const width = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'width'),
      height = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'height')
    check(
      typeof width === 'number' &&
        typeof height === 'number' &&
        Number.isSafeInteger(width) &&
        Number.isSafeInteger(height) &&
        width > 0 &&
        height > 0 &&
        width <= 0x1ffffff &&
        height <= 0x1ffffff,
      'actual Native move map dimensions required',
    )
    assertAuthorityRawPlanningData(row.movementRaw)
    return {
      mode: 'isometric' as const,
      origin: { x: 0n, y: 0n },
      limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
      zoom: 1,
    }
  }
  #moveAdjacent(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    direction: number,
  ) {
    return originalSpellLocationInDirection(at, direction, this.#moveGeometry(cap, draft))
  }
  #normalizeMove(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    offset: Readonly<{ x: number; y: number }>,
  ) {
    const geometry = this.#moveGeometry(cap, draft),
      screen = originalSpellLocationXY(at, geometry),
      x = BigInt.asIntN(64, screen.x + BigInt((i32(offset.x) + 40) | 0)),
      y = BigInt.asIntN(64, screen.y + BigInt((i32(offset.y) + 20) | 0)),
      location = originalSpellLocationAt({ x, y }, geometry)
    if (location === null || (location.low === at.low && location.high === at.high))
      return freeze({ changed: 0 as const, location: at, offset })
    const next = originalSpellLocationXY(location, geometry)
    return freeze({
      changed: 1 as const,
      location,
      offset: freeze({
        x: Number(BigInt.asIntN(32, x - next.x - 40n)),
        y: Number(BigInt.asIntN(32, y - next.y - 20n)),
      }),
    })
  }
  /** The MMORPG server owns motion and canonical147 invalidation. Pixel bounds,
   * viewport clipping and redraw belong to each client's renderer. Actual pose
   * publication below is the frame invalidation, not an invented Win32 rect. */
  #advanceMotionFrame(
    token: AuthorityOriginalAttackCallback,
    scope: AuthorityOriginalSourceAttackReadScope,
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): void {
    check(!this.#frameWork, 'Native frame advancement is nonreentrant')
    if (word(this.#field(scope, o.actor, 0x13, draft)) & 1) return
    const frame = { token, draft, cap, phase: 'advance' as 'advance' | 'invalidate' }
    this.#frameWork = frame
    try {
      const aid = word(this.#field(scope, o.actor, 1, draft)),
        clip = this.#moveClip(cap, draft, aid),
        next = originalAttackNextCritterFrame(aid, clip.framesPerRotation)
      if (next === aid) return
      // A later43E770 may need retained Server terrain/tile services. Capture
      // their actual pre-write actor identity now; post-write Source reads may
      // review that capsule but cannot mint a new planning identity.
      apply(nativeWorldServices, this, [cap, draft])
      this.#stage(token, draft, 'rawCurrentAid', next)
      const direction = (next >>> 11) & 7,
        index = (next >>> 14) & 31,
        delta = clip.motions[direction]?.[index]
      check(delta && delta.length === 2, 'actual byte-backed next-frame motion required')
      const dx = i32(delta[0]),
        dy = i32(delta[1])
      if (dx || dy) {
        const x = i32(this.#field(scope, o.actor, 3, draft)),
          y = i32(this.#field(scope, o.actor, 4, draft))
        this.#stage(token, draft, 'screenOffset', [(x + dx) | 0, (y + dy) | 0])
      }
      frame.phase = 'invalidate'
      stageAuthorityOriginalAttackFrameInvalidation(o.world, this, token, draft)
    } finally {
      if (this.#frameWork === frame) this.#frameWork = null
    }
  }
  framePresentationClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalAttackNativeActorState {
    const f = this.#frameWork,
      o = this.#options
    check(
      f &&
        o &&
        f.token === token &&
        f.draft === draft &&
        f.phase === 'invalidate' &&
        world === o.world &&
        this.#busy &&
        this.#active > 0,
      'actual private Native frame invalidation required',
    )
    assertAuthorityOriginalAttackMutationCallback(token, this, world, draft)
    check(apply(nativePlanningActive, this, [draft]) === f.cap, 'Native frame capture changed')
    return this.#candidate(draft)
  }
  crossingClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    phase: 'check' | 'refresh',
  ): AuthorityOriginalAttackNativeCrossingClaim {
    const o = this.#options,
      c = this.#crossingWork
    check(
      o &&
        o.world === world &&
        this.#busy &&
        this.#active > 0 &&
        c &&
        c.token === token &&
        c.draft === draft &&
        c.phase === phase,
      'actual active Native crossing phase required',
    )
    assertAuthorityOriginalAttackMutationCallback(token, this, world, draft)
    check(
      apply(nativePlanningActive, this, [draft]) === c.claim.capture &&
        this.#planningMetadata(c.claim.capture, draft, false).services === c.claim.services,
      'actual crossing planning service capsule required',
    )
    return c.claim
  }
  crossingPlanningClaim(
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'check' | 'refresh' = 'check',
  ): AuthorityOriginalAttackNativeCrossingClaim {
    const c = this.#crossingWork,
      o = this.#options
    check(c && o && c.claim.capture === capture, 'actual current Native crossing capture required')
    return this.crossingClaim(o.world, c.token, draft, phase)
  }
  #setMovementLocation(
    token: AuthorityOriginalAttackCallback,
    scope: AuthorityOriginalSourceAttackReadScope,
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
    at: Readonly<{ low: number; high: number }>,
    offset: Readonly<{ x: number; y: number }>,
  ): void {
    const flags = word(this.#field(scope, o.actor, 0x13, draft))
    if (flags & 1) return
    const before = this.#candidate(draft),
      location = freeze({ low: word(at.low), high: word(at.high) }),
      screenOffset = freeze([i32(offset.x), i32(offset.y)]) as readonly [number, number]
    if (location.low === before.location.low && location.high === before.location.high) {
      this.#stage(token, draft, 'screenOffset', screenOffset)
      return
    }
    // Text/floater relocation needs its actual client presentation event. Do
    // not silently drop it or manufacture an original Win32 viewport here.
    check((flags & 0x200008) === 0, '43E770 text/floater notification requires its presentation owner')
    check(!this.#crossingWork, 'Native crossing is nonreentrant')
    apply(nativeWorldServices, this, [cap, draft])
    const services = this.#planningMetadata(cap, draft, false).services
    check(services, 'actual Native crossing services required')
    const claim = freeze({ capture: cap, services, before, location, screenOffset, actorFlags: flags }),
      crossing = { token, draft, claim, phase: 'check' as 'check' | 'write' | 'refresh' }
    this.#crossingWork = crossing
    try {
      stageAuthorityOriginalAttackCrossingRefresh(o.world, this, token, draft, 'check')
      crossing.phase = 'write'
      this.#stage(token, draft, 'locationPose', claim)
      crossing.phase = 'refresh'
      stageAuthorityOriginalAttackCrossingRefresh(o.world, this, token, draft, 'refresh')
    } finally {
      if (this.#crossingWork === crossing) this.#crossingWork = null
    }
  }
  #moveMapId(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): string {
    const o = this.readBindings(),
      row = this.#planningMetadata(cap, draft, false)
    if (!row.movementRaw) row.movementRaw = createAuthorityRawPlanningData()
    const id = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'id')
    check(typeof id === 'string' && id.length > 0, 'actual Native movement map identity required')
    assertAuthorityRawPlanningData(row.movementRaw)
    return id
  }
  /** Current-tile4407C0 read, not a NextTile/path-search capability. This
   * reads the maintained loaded bucket, retains actual ordered handles and
   * rechecks its read set through the Native transaction, including undo.
   * No Ground write, execution object or caller-supplied query is granted. */
  #moveTrapQuery(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
  ) {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native movement query body required')
    const o = this.readBindings(),
      row = this.#planningMetadata(cap, draft, false),
      state = this.#candidate(draft),
      owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, this),
      services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >
    check(
      at.low === state.location.low && at.high === state.location.high && services.queryExclusionMask === 3,
      'actual current movement LOCATION and normal exclusion required',
    )
    const tile = freeze({
        mapId: this.#moveMapId(cap, draft),
        location: freeze([at.high, at.low]) as readonly [number, number],
      }),
      script = apply(captureMoveScript, o.engine, [draft]) as ReturnType<ScriptEngine['captureNativePlanningState']>
    let disposed = false
    const dispose = () => {
      if (!disposed) {
        disposed = true
        apply(releaseMoveScript, o.engine, [script.proof])
      }
    }
    try {
      check(
        !script.values.pendingTravel && !script.values.pendingRegistration,
        'movement Trap query cannot mix travel or registration',
      )
      const epoch = apply(groundRevision, owners.ground, []) as number,
        read = () =>
          apply(groundRows, owners.ground, [tile, 0x20000, 0]) as ReturnType<
            AuthoritySourceGroundOrder['queryLoadedRows']
          >,
        before = read(),
        off = new Map(script.values.off)
      for (const item of before) {
        const reference = apply(referenceResolve, o.references, [item.handle]),
          entity = reference?.entity
        if (entity) {
          const value = off.get(entity.sourcePath)
          check(
            value === undefined || value === ((item.facts.baseFlags & 2) !== 0),
            'candidate Trap Off requires installed Ground state',
          )
        }
      }
      const assert = (rewound: boolean) => {
        check(!disposed, 'movement Trap query disposed')
        const current = readAuthorityOriginalSourceAttackNativeOwners(o.world, this)
        check(current.ground === owners.ground && current.map === owners.map, 'movement Trap query owner changed')
        if (rewound) apply(metadataMoveScript, o.engine, [script.proof, draft])
        else {
          apply(assertMoveScript, o.engine, [script.proof, draft])
          check(apply(groundRevision, owners.ground, []) === epoch, 'movement Trap query Ground prefix changed')
        }
        const after = read()
        check(after.length === before.length, 'movement Trap query membership changed')
        for (let i = 0; i < before.length; i++) {
          const a = before[i]!,
            b = after[i]!
          check(
            a.key === b.key &&
              a.incarnation === b.incarnation &&
              a.handle.low === b.handle.low &&
              a.handle.high === b.handle.high &&
              a.facts.baseFlags === b.facts.baseFlags,
            'movement Trap query ordered facts changed',
          )
        }
      }
      assert(false)
      row.moveQueries.push({ assert, dispose })
      return freeze(before.filter(item => (item.facts.baseFlags & 3) === 0).map(item => item.handle))
    } catch (error) {
      dispose()
      throw error
    }
  }
  runningFatigueClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#options,
      m = this.#runningFatigueWrite
    check(
      o && m && world === o.world && m.token === token && m.draft === draft && this.#busy && this.#active > 0,
      'actual Native running-fatigue producer required',
    )
    assertAuthorityOriginalAttackMutationCallback(token, this, world, draft)
    const read = readAuthorityOriginalAttackCallback(token, this, world, draft),
      c = read.context
    check(
      c &&
        c.state.process?.phase === 'callback' &&
        ((read.port === 'moveUpdate' &&
          (c.frame.goal === 5 || c.frame.goal === 61 || c.frame.goal === 80) &&
          c.state.currentState === 2) ||
          (read.port === 'updateMoveTarget' && c.frame.goal === 61 && c.state.currentState === 4) ||
          (read.port === 'updateApproachTarget' && c.frame.goal === 80 && c.state.currentState === 4)) &&
        c.depth > 0 &&
        c.frame.word === 0 &&
        (read.slotFlags() & 0x40) !== 0,
      'actual430FC0 counter-reset callback required',
    )
    check(this.#options === o && this.#runningFatigueWrite === m, 'running-fatigue producer expired')
    return m.claim
  }
  #setRunningFatigue(
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    value: number,
    before: number,
  ): number {
    const o = this.readBindings()
    check(
      !this.#runningFatigueWrite && i32(value) === ((i32(before) + 1) | 0),
      'actual native running increment required',
    )
    const m = freeze({ token, draft, claim: freeze({ actor: o.actor, beforeDamage: before, requestedDamage: value }) })
    this.#runningFatigueWrite = m
    try {
      return stageAuthorityOriginalNativeRunningFatigue(o.world, this, token, draft)
    } finally {
      if (this.#runningFatigueWrite === m) this.#runningFatigueWrite = null
    }
  }
  /**430FC0 at its actual selected call sites. No fabricated moveUpdate
   * callback is used by4254C0/425590; fatigue claims retain that real caller. */
  #continueMovement(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): 0 | 1 {
    const context = read.context
    check(
      context &&
        context.state.process?.phase === 'callback' &&
        ((read.port === 'moveUpdate' &&
          (context.frame.goal === 5 || context.frame.goal === 61 || context.frame.goal === 80) &&
          context.state.currentState === 2) ||
          (read.port === 'updateMoveTarget' && context.frame.goal === 61 && context.state.currentState === 4) ||
          (read.port === 'updateApproachTarget' && context.frame.goal === 80 && context.state.currentState === 4)),
      'actual selected430FC0 caller required',
    )
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      fatigue = { before: undefined as number | undefined }
    return originalAttackContinueMovement({
      guard: body => draft.guard(body),
      actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
      assertionFailed: (_line, expression) => fail('native crossing-cost assertion: ' + expression),
      stackDepth: () => context.depth,
      slotFlags: () => read.slotFlags(),
      setSlotFlags: flags => read.setSlotFlags(flags),
      currentFatigue: () => scope.resources().fatiguePoints,
      currentAid: () => this.#field(scope, o.actor, 1, draft),
      setWalkAnimation: (aid, animation) => {
        const value = word(aid)
        check(value >>> 28 === 2 && animation === 1, 'actual Critter walk animation required')
        return ((value & ~(31 << 6)) | (1 << 6)) >>> 0
      },
      setCurrentAid: aid => this.#stage(token, draft, 'currentAid', aid),
      usesRunningFatigue: () => {
        const type = this.#field(scope, o.actor, 0x14f, draft)
        return type === 15 || type === 16 ? (word(this.#field(scope, o.actor, 0xda, draft)) >>> 18) & 1 : 0
      },
      counter: () => i32(context.frame.word | 0),
      setCounter: value => {
        context.frame.word = word(value)
      },
      critterFlags: () => this.#field(scope, o.actor, 0xda, draft),
      critterFlags2: () => this.#field(scope, o.actor, 0xdb, draft),
      fatigueDamage: () => {
        check(this.#field(scope, o.actor, 0x14f, draft) === 16, 'actual Native NPC45D550 actor required')
        return (fatigue.before = readAuthorityResourceOriginalNpcFatigueState(
          o.resources,
          o.actor,
          draft,
        ).fatigueDamage)
      },
      setFatigueDamage: value => {
        check(fatigue.before !== undefined, 'actual observed Native fatigue damage required')
        return this.#setRunningFatigue(token, draft, value, fatigue.before)
      },
      spendEffort: cost => {
        check(cost === 1 || cost === 2, 'actual crossing effort required')
        check(
          readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
          'active crossing4B7CD0 accounting unsupported',
        )
        return 1
      },
      setVerticalOffset: value => {
        check(
          value === 0 && (this.#candidate(draft).spellFlags & 2) === 0,
          'Floating vertical presentation requires its separate client/goal owner',
        )
      },
      interrupt: () => fail('reached44E2C0 crossing-cost interruption requires its genuine owner'),
    })
  }
  #moveUpdate(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.context &&
        (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
      'actual Native movement-update frame required',
    )
    const context = read.context,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      missing = (name: string): never =>
        fail('reached move-update ' + name + ' requires its complete genuine operation owner'),
      critterWord = (aid: number) => {
        const value = word(aid)
        check(value >>> 28 === 2, 'actual Source motion requires Critter ART')
        return value
      },
      animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
      setAnimation = (aid: number, value: number) => {
        check(Number.isInteger(value) && value >= 0 && value <= 31, 'actual native animation required')
        return ((critterWord(aid) & ~(31 << 6)) | (value << 6)) >>> 0
      },
      pathByte = (index: number) => {
        const p = read.readScratch().path
        check(
          Number.isInteger(index) && index >= 0 && index < p.directions.length,
          'actual movement-update path byte required',
        )
        const n = p.directions[index]!
        check(Number.isInteger(n) && n >= 0 && n <= 255, 'actual unsigned path storage required')
        return (n << 24) >> 24
      },
      queries = new Map<object, readonly object[]>(),
      random = (minimum: number, maximum: number) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual native LCG required')
        return draft.random(minimum, maximum)
      },
      terrain = () => {
        const services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
          AuthorityOriginalAttackNative['planningWorldServices']
        >
        return services.terrain
      },
      h: OriginalAttackMoveUpdateHost<object, object> = {
        guard: body => draft.guard(body),
        actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
        assertionFailed: (_line, expression) => fail('native movement-update assertion: ' + expression),
        abortMissingFloatingGoal: () => missing('floating goal44 assertion termination'),
        isPc: () => (this.#field(scope, o.actor, 0x14f, draft) === 15 ? 1 : 0),
        slotFlags: () => read.slotFlags(),
        setSlotFlags: flags => read.setSlotFlags(flags),
        location: () => scope.location(o.actor),
        currentAid: () => this.#field(scope, o.actor, 1, draft),
        animation,
        pathByte,
        pathIndex: () => read.readScratch().path.index,
        pathCount: () => read.readScratch().path.count,
        setPathIndex: index => {
          const scratch = read.readScratch()
          read.stageScratch({ ...scratch, path: { ...scratch.path, index } })
        },
        pathFlags: () => read.readScratch().path.flags,
        setPathFlags: flags => {
          const scratch = read.readScratch()
          read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
        },
        pathFrom: () => read.readScratch().path.from,
        legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
        distance: () => missing('4B96F0 legacy desync distance'),
        logDesyncDistance: () => missing('legacy distance diagnostic'),
        logDesyncPath: () => missing('legacy path diagnostic'),
        pathLocationAt: () => missing('437C50 desync location'),
        logDesyncInterrupt: () => missing('legacy interruption diagnostic'),
        concealed: () => this.#pathConcealed(scope, draft),
        setAnimation,
        setFrame: (aid, value) => {
          check(value === 0, 'native frame zero required')
          return (critterWord(aid) & ~(31 << 14)) >>> 0
        },
        setDirection: (aid, direction) => {
          check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native rotation required')
          return ((critterWord(aid) & ~(7 << 11)) | (direction << 11)) >>> 0
        },
        setCurrentAid: aid => {
          if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0) this.#stage(token, draft, 'currentAid', aid)
        },
        teleport: () => missing('4EDF20 legacy desync relocation'),
        interrupt: () => missing('44E2C0 movement interruption'),
        selectMove: (aid, run) =>
          originalAttackSelectMoveAnimation(
            {
              guard: body => draft.guard(body),
              concealed: () => this.#pathConcealed(scope, draft),
              concealmentTier: skill => {
                const type = this.#field(scope, o.actor, 0x14f, draft)
                return type === 15 || this.#field(scope, o.actor, 0x14f, draft) === 16
                  ? (i32(scope.intArrayField(o.actor, 0xdd, skill)) >> 6) & 3
                  : 0
              },
              stackDepth: () => context.depth,
              currentFatigue: () => scope.resources().fatiguePoints,
              setAnimation,
              clearRunRequest: () => read.setSlotFlags((read.slotFlags() & ~0x40) >>> 0),
            },
            aid,
            run,
          ).aid,
        actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
        floatingGoalHeight: () => missing('44E5F0 Floating goal44'),
        setVerticalOffset: value => {
          check(
            value === 0 && (this.#candidate(draft).spellFlags & 2) === 0,
            'Floating vertical presentation requires its separate client/goal owner',
          )
        },
        advanceArtFrame: () => this.#advanceMotionFrame(token, scope, cap, draft, o),
        offsetX: () => this.#field(scope, o.actor, 3, draft),
        offsetY: () => this.#field(scope, o.actor, 4, draft),
        invisible: () => {
          const type = this.#field(scope, o.actor, 0x14f, draft)
          return type === 15 || this.#field(scope, o.actor, 0x14f, draft) === 16
            ? (word(this.#field(scope, o.actor, 0xda, draft)) & 0x2000800c) !== 0
              ? 1
              : 0
            : 0
        },
        clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
        artFrame: aid => (critterWord(aid) >>> 14) & 31,
        footstepSound: kind =>
          lookupOriginalActorSound(
            {
              guard: body => draft.guard(body),
              objectType: id => {
                check(id === read.actorId, 'actual moving Source sound actor required')
                return this.#field(scope, o.actor, 0x14f, draft)
              },
              currentPc: () => this.#localPc(draft),
              objectFlags: () => missing('sound flags without an actual local-PC allocation'),
              currentAid: id => {
                check(id === read.actorId, 'actual Source sound current word required')
                return word(this.#field(scope, o.actor, 1, draft))
              },
              location: id => {
                check(id === read.actorId, 'actual Source sound LOCATION required')
                return scope.location(o.actor)
              },
              terrainSoundType: at =>
                readOriginalRouteTerrainSoundType(terrain(), this.#moveMapId(cap, draft), [at.high, at.low]),
              random,
            },
            read.actorId,
            kind,
          ),
        playFootstep: (sound, mode) => {
          check(
            Number.isInteger(sound) && sound >= -0x80000000 && sound <= 0x7fffffff && mode === 1,
            'actual movement sound operands required',
          )
          check(
            readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
            'Native footstep playback requires its actual presentation owner',
          )
        },
        reachedCenter: originalAttackReachedCenter,
        extraTarget: () => read.readScratch().extraTarget,
        setExtraTarget: extraTarget => read.stageScratch({ ...read.readScratch(), extraTarget }),
        adjacent: (at, direction) => this.#moveAdjacent(cap, draft, at, direction),
        queryLocation: (at, mask) => {
          check(mask === 0x20000, 'actual movement Trap mask required')
          const rows = this.#moveTrapQuery(cap, draft, at),
            query = freeze({})
          queries.set(query, rows)
          return query
        },
        handles: query => {
          const rows = queries.get(query)
          check(rows, 'actual open movement Trap query required')
          return rows
        },
        cleanupQuery: query => {
          check(queries.delete(query), 'actual open movement Trap query cleanup required')
        },
        invokeTrapUse: () => missing('41980 Trap Use1'),
        actorCritterFlags2: () => this.#field(scope, o.actor, 0xdb, draft),
        slipperyTerrain: at =>
          readOriginalRouteTerrainSlippery(terrain(), this.#moveMapId(cap, draft), [at.high, at.low]),
        effectiveDexterity: () => readAuthorityResourceSourceNpcMotionTerms(o.resources, o.actor, draft).dexterity,
        random,
        previousAid: () => {
          check(context.frame.previousWord !== undefined, 'actual native frame50 original word required')
          return word(context.frame.previousWord)
        },
        resetScreenOffset: (x, y) => {
          check(
            x === 0 && y === 0 && (this.#candidate(draft).spellFlags & 2) === 0,
            'Floating reset requires its actual vertical owner',
          )
          if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0)
            this.#stage(token, draft, 'screenOffset', [0, 0])
        },
        fall: () => missing('435A90 fall action'),
        stackDepth: () => context.depth,
        currentFatigue: () => scope.resources().fatiguePoints,
        requestEffort: effort => {
          check(effort === 1 || effort === 2, 'actual native effort required')
          check(
            readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
            'active movement effort accounting unsupported',
          )
          return 1
        },
        normalizeLocation: (at, offset) => this.#normalizeMove(cap, draft, at, offset),
        setLocation: (at, offset) => this.#setMovementLocation(token, scope, cap, draft, o, at, offset),
        replicateMove: () => missing('5295F0 legacy movement replication'),
        cameraCoordinates: () => missing('4B8940 PC camera coordinates'),
        cameraHorizontalLimit: () => missing('00596038 camera bound'),
        cameraVerticalLimit: () => missing('00596030 camera bound'),
        panCamera: () => missing('4B8CE0 PC camera'),
        stopMotion: () => this.#continueMovement(token, read, scope, draft, o),
        clipLookupFailed: () => missing('ART lookup-failure logging'),
        setPauseTime: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        pauseTime: () => read.readScratch().frameIntervalMs,
        actorType: () => this.#field(scope, o.actor, 0x14f, draft),
        frameInterval: () =>
          originalAttackMoveFrameInterval({
            guard: body => draft.guard(body),
            clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
            artType: aid => word(aid) >>> 28,
            actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
            bodyType: aid => (critterWord(aid) >>> 24) & 7,
            animation,
            creatureType: aid => critterWord(aid) & 15,
            effectiveSpeed: () => this.#moveSpeed(scope, draft),
            currentAid: () => this.#field(scope, o.actor, 1, draft),
          }),
        setFrameInterval: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      }
    try {
      return originalAttackUpdateMove(h)
    } finally {
      check(queries.size === 0, 'movement Trap query leaked its borrow')
    }
  }
  /**44E4D0 at the genuine selected goal52 callback. World's existing query
   * proves this Native profile has one same-subject allocation; unknown or
   * multiple owners still fault. A current slot is MARKED, never synchronously
   * freed underneath its executing callback.423D10 owns the following cleanup. */
  #clearSelectedFlee(read: AuthorityOriginalAttackCallbackReading, draft: ScriptTransactionDraft): 0 | 1 {
    const context = read.context,
      event = read.event
    check(
      context &&
        context.frame.goal === 52 &&
        context.state.frames[0]?.goal === 25 &&
        context.state.process?.origin === 'event' &&
        context.state.process.phase === 'callback' &&
        ((read.port === 'stopFleeAction' && context.state.currentState === 6) ||
          (read.port === 'planFlee' &&
            context.state.currentState === 4 &&
            (read.readScratch().path.flags & 0x20) !== 0)) &&
        event?.continuation &&
        event.key === read.cell.key &&
        event.lane === 'attack' &&
        event.subject === read.actorId &&
        read.cell.subject === read.actorId,
      'actual selected stop or positive partial flee callback required',
    )
    const slots = () => {
      const found = read.commonGoal(read.actorId)
      check(
        found &&
          found.cell.key === read.cell.key &&
          found.cell.slot === read.cell.slot &&
          found.cell.generation === read.cell.generation &&
          found.cell.allocationSerial === read.cell.allocationSerial &&
          found.flags === read.slotFlags() &&
          found.depth === context.depth &&
          found.rootGoal === 25 &&
          found.currentGoal === 52,
        'actual current flee allocation and mutable frame required',
      )
      return [
        {
          slot: found.cell.slot,
          idSlot: found.cell.slot,
          flags: found.flags,
          goalDepth: found.depth,
          actor: context.state.frames[0]!.self,
          rootGoal: found.rootGoal,
          currentGoal: found.currentGoal,
        },
      ]
    }
    return interruptOriginalActorGoalsOfType(context.frame.self, 25, -1, [], {
      guard: body => draft.guard(body),
      slots,
      interrupt: (requested, priority) => {
        const current = slots()[0]!
        check(
          priority === 6 &&
            requested.slot === current.slot &&
            requested.flags === current.flags &&
            requested.goalDepth === current.goalDepth &&
            requested.rootGoal === current.rootGoal &&
            requested.currentGoal === current.currentGoal,
          'actual matching flee interruption row required',
        )
        const h = readOriginalAttackGoalTable(52).header,
          decision = decideOriginalActorGoalInterrupt(current, priority, 0, read.cell.slot, [
            { goal: 52, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] },
          ])
        check(
          decision.action === 'mark-current' && decision.nativeReturn === 1,
          'selected flee interruption must mark its own executing slot',
        )
        read.setSlotFlags(decision.flags)
        return decision.nativeReturn
      },
    })
  }
  #fleeRefreshHost(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): OriginalNpcFleeRefreshHost {
    const actor = (id: string | null) => check(id === read.actorId, 'actual Native flee refresh actor required')
    return {
      guard: body => draft.guard(body),
      intField: (id, field) => {
        actor(id)
        return this.#field(scope, o.actor, field, draft)
      },
      reactionMode: id => {
        actor(id)
        return readOriginalNpcThreatMode(
          {
            guard: body => draft.guard(body),
            intField: (who, field) => {
              actor(who)
              return this.#field(scope, o.actor, field, draft)
            },
          },
          id,
        )
      },
      resetReactionMode: id => {
        actor(id)
        resetAuthorityOriginalNativeFleeMode(o.world, this, token, draft)
      },
      clearGoalType: (id, goal, replacement) => {
        actor(id)
        check(goal === 25 && replacement === -1, 'actual4AF170 clear-goal tuple required')
        return this.#clearSelectedFlee(read, draft)
      },
      setCritterFlags: (id, value) => {
        actor(id)
        check(
          word(value) === (word(this.#field(scope, o.actor, 0xda, draft)) | 0x8000000) >>> 0,
          'actual4AF1D0 AI-refresh flag required',
        )
        this.#stage(token, draft, 'critterFlags', value)
      },
    }
  }
  #moveBegin(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.context &&
        (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
      'actual Native movement-start frame required',
    )
    const context = read.context,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      critterWord = (aid: number) => {
        const value = word(aid)
        check(value >>> 28 === 2, 'actual Source motion requires its sealed Critter ART family')
        return value
      },
      animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
      setAnimation = (aid: number, value: number) => {
        check(Number.isInteger(value) && value >= 0 && value <= 31, 'native animation index required')
        return ((critterWord(aid) & ~(31 << 6)) | (value << 6)) >>> 0
      },
      unsupported = (name: string): never =>
        fail('reached movement-start ' + name + ' requires its genuine native owner'),
      host: OriginalAttackMoveBeginHost = {
        guard: body => draft.guard(body),
        slotFlags: () => read.slotFlags(),
        setSlotFlags: value => read.setSlotFlags(value),
        actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
        assertionFailed: (_line, expression) => fail('native movement-start assertion: ' + expression),
        actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
        actorType: () => this.#field(scope, o.actor, 0x14f, draft),
        actorCritterFlags: () => this.#field(scope, o.actor, 0xda, draft),
        currentAid: () => this.#field(scope, o.actor, 1, draft),
        animation,
        concealed: () => this.#pathConcealed(scope, draft),
        setAnimation,
        storePreviousAid: aid => {
          context.frame.previousWord = word(aid)
        },
        selectMove: (aid, run) =>
          originalAttackSelectMoveAnimation(
            {
              guard: body => draft.guard(body),
              concealed: () => this.#pathConcealed(scope, draft),
              concealmentTier: skill => {
                const type = this.#field(scope, o.actor, 0x14f, draft)
                return type === 15 || this.#field(scope, o.actor, 0x14f, draft) === 16
                  ? (i32(scope.intArrayField(o.actor, 0xdd, skill)) >> 6) & 3
                  : 0
              },
              stackDepth: () => context.depth,
              currentFatigue: () => scope.resources().fatiguePoints,
              setAnimation,
              clearRunRequest: () => read.setSlotFlags((read.slotFlags() & ~0x40) >>> 0),
            },
            aid,
            run,
          ),
        requestEffort: effort => {
          check(effort === 1 || effort === 2, 'actual selected movement effort required')
          check(
            readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
            'active movement effort accounting unsupported',
          )
          return 1
        },
        interrupt: () => unsupported('effort interruption'),
        actionMode: () => {
          check(
            readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
            'active movement action mode unsupported',
          )
          return 0
        },
        pathByte: index => {
          const p = read.readScratch().path
          check(
            Number.isInteger(index) && index >= 0 && index < p.directions.length,
            'actual movement path byte required',
          )
          const v = p.directions[index]!
          check(Number.isInteger(v) && v >= 0 && v <= 255, 'actual unsigned path storage required')
          return (v << 24) >> 24
        },
        pathFlags: () => read.readScratch().path.flags,
        pathIndex: () => read.readScratch().path.index,
        pathCount: () => read.readScratch().path.count,
        setPathIndex: index => {
          const scratch = read.readScratch()
          read.stageScratch({ ...scratch, path: { ...scratch.path, index } })
        },
        setPathFlags: flags => {
          const scratch = read.readScratch()
          read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
        },
        setDirection: (aid, direction) => {
          check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native move direction required')
          return ((critterWord(aid) & ~(7 << 11)) | (direction << 11)) >>> 0
        },
        setFrame: (aid, frame) => {
          check(frame === 0, 'native move frame zero required')
          return (critterWord(aid) & ~(31 << 14)) >>> 0
        },
        setCurrentAid: aid => {
          //425760 follows this write in42E9B0. Retain its real pre-write
          //Server/scene identity now, as frame advancement does. A changed
          //art word cannot mint a replacement planning identity later.
          if (read.slotFlags() & 0x400) {
            apply(nativeWorldServices, this, [cap, draft])
            this.#planningMovementImage(cap, draft)
          }
          this.#stage(token, draft, 'currentAid', aid)
        },
        location: () => scope.location(o.actor),
        adjacent: (at, direction) => this.#moveAdjacent(cap, draft, at, direction),
        setExtraTarget: extraTarget => read.stageScratch({ ...read.readScratch(), extraTarget }),
        artRotation: originalActorSceneryArtRotation,
        nextTileInterrupt: (at, next, direction) => this.#slot400Interrupt(scope, cap, draft, at, next, direction),
        clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
        clipLookupFailed: () => unsupported('ART lookup-failure logging'),
        setPauseTime: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        pauseTime: () => read.readScratch().frameIntervalMs,
        frameInterval: () =>
          originalAttackMoveFrameInterval({
            guard: body => draft.guard(body),
            clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
            artType: aid => word(aid) >>> 28,
            actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
            bodyType: aid => (critterWord(aid) >>> 24) & 7,
            animation,
            creatureType: aid => critterWord(aid) & 15,
            effectiveSpeed: () => this.#moveSpeed(scope, draft),
            currentAid: () => this.#field(scope, o.actor, 1, draft),
          }),
        setFrameInterval: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        remainingActionPoints: () => unsupported('turn action points'),
        stopMotion: () => unsupported('turn430FC0'),
        shouldStopAtLocation: () => unsupported('turn427110'),
        setLocation: () => unsupported('turn43E770'),
        setFrameTarget: () => unsupported('turn frame LOCATION'),
        setGoalLocation: () => unsupported('turn slot LOCATION'),
      }
    return originalAttackBeginMove(host)
  }
  #releaseAttack(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.port === 'release' &&
        read.context?.frame.goal === 19 &&
        read.context.state.currentState === 7 &&
        read.context.state.process?.phase === 'callback' &&
        read.target &&
        read.target === scope.target() &&
        read.targetId === read.target.sourcePath,
      'actual selected42A630 actor/target release required',
    )
    readOriginalAttackReleaseScope(read.context)
    const selectedTarget = read.target,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      known = new Map<string, AuthorityEntity>([
        [read.actorId, o.actor],
        [read.targetId, selectedTarget],
      ]),
      entity = (id: OriginalCombatObjectId) => {
        check(id !== null && known.has(id), 'actual selected release operand required')
        return known.get(id)!
      },
      samePair = (source: OriginalCombatObjectId, target: OriginalCombatObjectId) =>
        check(source === read.actorId && target === read.targetId, 'actual Source release pair required'),
      field = (id: OriginalCombatObjectId, key: number) => this.#field(scope, entity(id), key, draft),
      services = () =>
        apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
          AuthorityOriginalAttackNative['planningWorldServices']
        >,
      item: OriginalAttackItemHost = { guard: body => draft.guard(body), intField: field },
      releaseReading = () =>
        context
          ? freeze({
              context: freeze({ ...context, damage: freeze([...context.damage]) }),
              ammoConsumed,
              soundId,
              notificationReadings: freeze([...notificationReadings]),
              aptitudeReadings: freeze([...aptitudeReadings]),
              skillReadings: freeze([...skillReadings]),
              armorClassReadings: freeze([...armorClassReadings]),
              perceptionReadings: freeze([...perceptionReadings]),
              rangedModifierReadings: freeze([...rangedModifierReadings]),
              skillRandomReadings: freeze([...skillRandomReadings]),
              specialEffectReadings: freeze([...specialEffectReadings]),
              constitutionSaves: freeze([...constitutionSaveReadings]),
              skillResultReadings: freeze([...skillResultReadings]),
              fateReadings: freeze([...fateReadings]),
              rangedReleaseReadings: freeze([...rangedReleaseReadings]),
              projectileReadings: freeze([...projectileReadings]),
              pendingProjectileReadings: freeze([...pendingProjectileReadings]),
              projectileGoalReadings: freeze([...projectileGoalReadings]),
              projectileOperandReadings: freeze([...projectileOperandReadings]),
              projectileWeaponReadings: freeze([...projectileWeaponReadings]),
              projectileSubmissionReadings: freeze([...projectileSubmissionReadings]),
              weaponEffectReadings: freeze([...weaponEffectReadings]),
              projectileTrajectoryReadings: freeze([...projectileTrajectoryReadings]),
              projectileArtReadings: freeze([...projectileArtReadings]),
              projectileArtPreparationReadings: freeze([...projectileArtPreparationReadings]),
              projectilePresentationReadings: freeze([...projectilePresentationReadings]),
            })
          : null,
      missing = (name: string): never => {
        throw Object.assign(
          new Error('Original Source attack release: ' + name + ' requires its genuine operation owner'),
          { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK', nativeAttackRelease: releaseReading() },
        )
      }
    const notificationReadings: ReturnType<typeof notifyAuthorityOriginalNativeAttack>[] = []
    const aptitudeReadings: Readonly<{ id: string; value: number; sectorAdjustment: number }>[] = [],
      aptitude = (id: string) => {
        const reading = this.#sourceAptitude(scope, entity(id), draft)
        aptitudeReadings.push(freeze({ id, ...reading }))
        return reading.value
      }
    const armorClassReadings: Readonly<{ id: string; reading: OriginalPcArmorClassReading }>[] = []
    const perceptionReadings: Readonly<{
      observer: OriginalCombatObjectId
      subject: OriginalCombatObjectId
      kind: 'sight' | 'hearing'
      value: number
    }>[] = []
    const perceive = (observer: OriginalCombatObjectId, subject: OriginalCombatObjectId, kind: 'sight' | 'hearing') => {
      const value = this.#targetPerception(token, scope, entity(observer), entity(subject), kind, draft)
      perceptionReadings.push(freeze({ observer, subject, kind, value }))
      return value
    }
    const rangedModifierReadings: Readonly<{
      kind: 'distance' | 'range' | 'perception' | 'ray' | 'pointLight' | 'objectColor' | 'brightness' | 'invertedVision'
      value: number
      blocker?: string | null
      word?: number
      id?: OriginalCombatObjectId
    }>[] = []
    const fateReadings: Readonly<{ id: string; reading: ReturnType<typeof useAuthorityOriginalSourceAttackFate> }>[] =
      []
    const rangedReleaseReadings: Readonly<{
      operation: string
      value?: number
      id?: OriginalCombatObjectId
      location?: Readonly<{ low: number; high: number }>
    }>[] = []
    const projectileReadings: ReturnType<typeof readAuthorityPendingProjectile>[] = [],
      createdProjectiles = new Set<string>(),
      createdProjectilePresentations = new Map<
        string,
        ReturnType<typeof reserveAuthorityOriginalAttackProjectilePresentation>
      >(),
      createdProjectileReferences = new Map<string, ReturnType<typeof reserveAuthorityPendingProjectileReference>>(),
      pendingProjectileReadings: Readonly<{ reference: ReturnType<typeof readAuthorityPendingProjectileReference> }>[] =
        [],
      projectileGoalReadings: Readonly<{
        id: string
        data: ReturnType<AuthorityOriginalAttackCallbackReading['readProjectileGoal']>
      }>[] = []
    const weaponEffectReadings: Readonly<{
      component: 1
      contextFlags: number
      sourceId: string
      targetId: string
      weaponId: string
      basicPrototype: number
      index: number
      rotation: number
      empty: true
      nativeReturn: 0
    }>[] = []
    const projectileSubmissionReadings: ReturnType<
      AuthorityOriginalAttackCallbackReading['readProjectileGoalSubmission']
    >[] = []
    const projectileOperandReadings: Readonly<{
        id: string
        data: ReturnType<AuthorityOriginalAttackCallbackReading['readProjectileGoal']>
      }>[] = [],
      projectileWeaponReadings: Readonly<{ basicPrototype: number; key: number; value: number | null }>[] = []
    const projectileTrajectoryReadings: Readonly<{
      from: Readonly<{ low: number; high: number }>
      to: Readonly<{ low: number; high: number }>
      direction: number
      precision: 53
      profile: string
    }>[] = []
    const projectileArtReadings: Readonly<{
      beforeAid: number
      direction: number
      aid: number
      numberRangeExceeded: boolean
    }>[] = []
    const projectilePresentationReadings: ReturnType<typeof stageAuthorityOriginalAttackProjectileArt>[] = []
    const projectileArtPreparationReadings: NonNullable<ReturnType<typeof prepareAuthorityProjectileCurrentArt>>[] = []
    const skillResultReadings: Readonly<{ id: string; skill: number; nativeReturn: number; flags: number }>[] = []
    const specialEffectReadings: Readonly<{
      id: string
      reading: ReturnType<typeof readAuthorityResourceSourceSpecialFold>
    }>[] = []
    const constitutionSaveReadings: OriginalConstitutionSaveReading[] = []
    const skillRandomReadings: Readonly<{ low: number; high: number; value: number }>[] = []
    const skillReadings: Readonly<{
        kind: 'chance' | 'training'
        id: string
        skill: number
        packed: number
        level: number
        training: number
        chance: number
      }>[] = [],
      skillFacts = (id: string, skill: number) => {
        if (entity(id) === o.player) {
          check(skill === 1, 'only current Source PC Dodge is admitted')
          return readAuthorityOriginalSourceAttackPcDodge(o.world, this, o.player, draft)
        }
        const who = entity(id)
        check(who === o.actor || who === read.target, 'actual selected NPC combat skill owner required')
        const selected = readOriginalCombatSkillId(skill),
          terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, who, selected, draft)
        check(
          i32(scope.intArrayField(who, 0xdd, selected)) === terms.packed,
          'current Source combat skill catalog/metadata differs',
        )
        const facts = originalSourceCombatSkillFacts(
          terms,
          selected === 2 && (word(field(id, 0xda)) & 0x2000800c) !== 0,
        )
        return freeze({ ...facts, chance: originalNpcCombatSkillChance(facts) })
      },
      recordSkill = (kind: 'chance' | 'training', id: string, skill: number) => {
        const facts = skillFacts(id, skill),
          chance = facts.chance
        skillReadings.push(
          freeze({ kind, id, skill, packed: facts.packed, level: facts.level, training: facts.training, chance }),
        )
        return kind === 'chance' ? chance : facts.training
      },
      unavailable = (name: string): never => missing('4C8430 ' + name),
      skillHost: OriginalCombatSkillHost = {
        guard: body => draft.guard(body),
        processingMode: () => readAuthorityOriginalAttackProcessingMode(o.world, this, cap, draft),
        chance: value => recordSkill('chance', value.userId, value.skill),
        training: (id, skill) => recordSkill('training', id, skill),
        objectType: id => field(id, 0x14f),
        intField: field,
        location: id => scope.location(entity(id)),
        effectiveStat: (id, stat) => {
          check(entity(id) === o.actor, 'actual NPC combat skill stat owner required')
          if (stat === 0) return readAuthorityResourceSourceNpcStrength(o.resources, o.actor, draft)
          if (stat === 5) {
            const value = readAuthorityResourceSourceNpcPerception(o.resources, o.actor, draft)
            rangedModifierReadings.push(freeze({ kind: 'perception', value }))
            return value
          }
          return unavailable('effective stat' + stat)
        },
        skillLevel: () => unavailable('backstab level'),
        adjustMagicValue: (itemId, actorId, value) => {
          entity(itemId)
          check(entity(actorId) === o.actor, 'actual item skill aptitude actor required')
          return originalItemAdjustedMagicValue(
            {
              complexity: () => field(itemId, 0x60),
              wearerType: () => field(actorId, 0x14f),
              aptitude: () => aptitude(actorId!),
            },
            value,
          )
        },
        weaponMinimumStrength: (itemId, actorId) => {
          check(entity(actorId) === o.actor && field(itemId, 0x14f) === 5, 'actual weapon strength operands required')
          const magic = field(itemId, 0x7c)
          check(field(itemId, 0x60) === 0, 'nonzero weapon strength aptitude requires461590 owner')
          const value = (magic + field(itemId, 0x7b)) | 0,
            flags = word(field(itemId, 0x70))
          if (flags & 8) return value
          const shield = scope.worn(1005)
          return flags & 4 ? (shield ? (value + 4) | 0 : value) : shield ? value : (value - 2) | 0
        },
        unconscious: id =>
          originalCritterIsUnconscious(entity(id), {
            guard: body => draft.guard(body),
            objectType: who => field(who.sourcePath, 0x14f),
            critterFlags: who => field(who.sourcePath, 0xda),
            currentFatigue: who => scope.resources(who).fatiguePoints,
          }),
        detectTarget: (observer, subject) => perceive(observer, subject, 'sight'),
        perceiveTarget: (observer, subject) => perceive(observer, subject, 'hearing'),
        hitLocationPenalty: () => unavailable('4B5F30 aimed hit location'),
        armorClass: id => {
          const target = entity(id)
          check(target === read.target, 'actual selected armor target required')
          const reading =
            target === o.player
              ? readAuthorityOriginalPcArmorClass(
                  {
                    manager: o.manager,
                    map: o.map,
                    player: o.player,
                    engine: o.engine,
                    resources: o.resources,
                    ownership: o.ownership,
                  },
                  draft,
                  () => aptitude(id),
                )
              : this.#npcArmorClass(scope, target, draft)
          armorClassReadings.push(freeze({ id, reading }))
          return reading.value
        },
        tileDistance: (from, to) => {
          const value = originalTalkDistance([from.low, from.high], [to.low, to.high])
          rangedModifierReadings.push(freeze({ kind: 'distance', value }))
          return value
        },
        weaponRange: (id, actorId, throwing) => {
          check(entity(actorId) === o.actor, 'actual range wielder required')
          if (throwing) return unavailable('4622A0 effective item weight')
          const value = this.#weaponRange(scope, entity(id) as ItemEntity, draft)
          rangedModifierReadings.push(freeze({ kind: 'range', value }))
          return value
        },
        ray: (id, at) => {
          check(
            entity(id) === o.actor &&
              context?.targetId === read.targetId &&
              at.low === context.targetLocation?.low &&
              at.high === context.targetLocation?.high,
            'actual combat skill ray operands required',
          )
          const value = this.#ray(selectedTarget, at, draft)
          rangedModifierReadings.push(freeze({ kind: 'ray', value: value.value, blocker: value.objectId }))
          return freeze({ blocker: value.objectId, penalty: value.value })
        },
        light: (id, at) => {
          check(
            entity(id) === read.target &&
              at !== undefined &&
              context?.targetId === read.targetId &&
              at.low === context.targetLocation?.low &&
              at.high === context.targetLocation?.high,
            'actual selected object-light target required',
          )
          const before = readAuthorityOriginalSourceNativeObjectColor(o.world, this, read.target, draft),
            after =
              before.word & 0x02000000
                ? { ...before, refreshed: false }
                : refreshOriginalPointObjectColor({
                    renderWord: () => before.word,
                    color: () => before.color,
                    blitFlags: () => field(id, 9) >>> 0,
                    objectFlags: () => field(id, 0x13) >>> 0,
                    objectType: () => field(id, 0x14f),
                    writeAlpha: () => unavailable('442520 alpha13F state owner'),
                    fadeMask: () => unavailable('442520 fade-mask owner'),
                    pointColor: () => {
                      const reading = readAuthorityOriginalSourceAttackNativePointLight(
                        o.world,
                        this,
                        selectedTarget,
                        at,
                        draft,
                      )
                      check(reading, 'native selected point query failed without color')
                      rangedModifierReadings.push(freeze({ kind: 'pointLight', value: reading.rgb }))
                      return {
                        rgb: reading.rgb,
                        outdoor: readAuthorityOriginalSourceNativeLightAmbient(o.world, this, draft).outdoor,
                      }
                    },
                    // Explicit headless policy: no renderer debug force-single-color switch.
                    forceSingleColor: () => false,
                  })
          if (before.word !== after.word || before.color !== after.color)
            stageAuthorityOriginalSourceNativeObjectColor(o.world, this, read.target, draft, before, after)
          rangedModifierReadings.push(freeze({ kind: 'objectColor', value: after.color ?? -1, word: after.word }))
          check(after.color !== null, 'valid object color cache lacks its admitted145 value')
          const brightness = originalObjectBrightness24(after.color)
          rangedModifierReadings.push(freeze({ kind: 'brightness', value: brightness, word: after.word }))
          return brightness
        },
        invertedVision: id => {
          const value = originalCritterHasInvertedVision(id, {
            guard: body => draft.guard(body),
            objectType: who => field(who, 0x14f),
            pcBackground: who => field(who, 0x101),
            critterFlags2: who => field(who, 0xdb),
          })
          rangedModifierReadings.push(freeze({ kind: 'invertedVision', id, value: value ? 1 : 0 }))
          return value
        },
        currentItemHitPoints: id =>
          originalCurrentWeaponHitPoints({ guard: body => draft.guard(body), intField: field }, id),
        maximumItemHitPoints: id =>
          originalMaximumWeaponHitPoints({ guard: body => draft.guard(body), intField: field }, id),
        foldSpecial: (id, special, value) => {
          const reading = readAuthorityResourceSourceSpecialFold(o.resources, entity(id), special, value, draft)
          specialEffectReadings.push(freeze({ id, reading }))
          return reading.value
        },
        roll: (low, high) => {
          check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved combat skill RNG required')
          const value = draft.random(low, high)
          skillRandomReadings.push(freeze({ low, high, value }))
          return value
        },
      },
      invokeSkill = (value: Readonly<OriginalCombatSkillContext>) => {
        const result = performOriginalCombatSkill(skillHost, value)
        skillResultReadings.push(freeze({ id: value.userId, skill: value.skill, ...result }))
        return result
      }
    const projectileOwner = () => {
        const owner = services().projectiles?.deref()
        if (!owner) return missing('ranged release projectile birth5028 content')
        assertAuthorityProjectileBirthOwner(owner, o.manager, o.engine, o.ownership)
        return owner
      },
      projectile = (id: string) => {
        check(createdProjectiles.has(id), 'actual projectile created by this release required')
        return projectileOwner()
      },
      rangedRead = (operation: string, value: number, id?: OriginalCombatObjectId) => {
        rangedReleaseReadings.push(freeze({ operation, value, ...(id === undefined ? {} : { id }) }))
        return value
      },
      ranged: OriginalRangedReleaseHost = {
        guard: body => draft.guard(body),
        random: (low, high) => {
          check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved ranged-release RNG required')
          return draft.random(low, high)
        },
        objectType: id => {
          const type = rangedRead('objectType', field(id, 0x14f), id)
          return type === 5
            ? 'Weapon'
            : type === 15
              ? 'Pc'
              : type === 16
                ? 'Npc'
                : missing('ranged release object type' + type)
        },
        currentAid: id => rangedRead('currentAid', field(id, 1) >>> 0, id),
        aidRotation: aid => rangedRead('aidRotation', originalActorSceneryArtRotation(aid)),
        location: id => {
          const at = scope.location(entity(id))
          rangedReleaseReadings.push(freeze({ operation: 'location', id, location: freeze({ ...at }) }))
          return at
        },
        weaponMissileAid: id => rangedRead('weaponMissileAid', field(id, 0x7f) >>> 0, id),
        weaponFlags: id => rangedRead('weaponFlags', field(id, 0x70) >>> 0, id),
        makeSceneryAid: () => rangedRead('makeSceneryAid', originalDefaultRangedSceneryAid()),
        skillLevel: (id, skill) => {
          check(id !== null, 'actual ranged skill source required')
          return rangedRead('skillLevel', skillFacts(id, skill).level, id)
        },
        trainingLevel: (id, skill) => {
          check(id !== null, 'actual ranged training source required')
          return rangedRead('trainingLevel', recordSkill('training', id, skill), id)
        },
        distance: () => missing('ranged release signed64 scatter distance'),
        locationInRange: () => missing('ranged release scatter location'),
        processingAllowed: () => {
          const environment = readAuthorityOriginalAttackRangedEnvironment(o.world, this, cap, draft),
            allowed = originalRangedProcessingAllowed(environment.multiplayerFlags, environment.activeThreads)
          rangedRead('processingAllowed', allowed ? 1 : 0)
          return allowed
        },
        multiplayerFlags: () =>
          rangedRead(
            'multiplayerFlags',
            readAuthorityOriginalAttackRangedEnvironment(o.world, this, cap, draft).multiplayerFlags,
          ),
        createProjectile: (basicPrototype, at) => {
          check(basicPrototype === 5028, 'actual24F0 basic projectile prototype required')
          rangedReleaseReadings.push(
            freeze({ operation: 'createProjectile', value: basicPrototype, location: freeze({ ...at }) }),
          )
          check(o.actor.map.id, 'actual projectile Source map ID required')
          const id = createAuthorityProjectileBirth(
            projectileOwner(),
            basicPrototype,
            o.actor.map.id,
            [at.high, at.low],
            draft,
          )
          createdProjectileReferences.set(
            id,
            reserveAuthorityPendingProjectileReference(o.references, projectileOwner(), id, draft),
          )
          createdProjectiles.add(id)
          createdProjectilePresentations.set(
            id,
            reserveAuthorityOriginalAttackProjectilePresentation(o.world, this, cap, projectileOwner(), id, draft),
          )
          return id
        },
        setProjectileDamageFlags: (id, value) =>
          stageAuthorityProjectileCombatWord(projectile(id), id, 'flagsCombatDamage', value, draft),
        setProjectileHitLocation: (id, value) =>
          stageAuthorityProjectileCombatWord(projectile(id), id, 'hitLoc', value, draft),
        setProjectileWeapon: (id, weaponId) =>
          stageAuthorityProjectileWeapon(
            projectile(id),
            id,
            weaponId === null ? null : (entity(weaponId) as ItemEntity),
            draft,
          ),
        setBlitFlags: () => missing('projectile blit flags'),
        critterFlags2: id => field(id, 0xdb),
        setCritterFlags2: (id, value) => {
          check(entity(id) === o.actor, 'actual returning weapon actor required')
          this.#stage(token, draft, 'critterFlags2', value)
        },
        setProjectileFlags: (id, value) =>
          stageAuthorityProjectileCombatWord(projectile(id), id, 'flagsCombat', value, draft),
        startProjectile: request => {
          check(
            request.sourceId === read.actorId &&
              request.targetId === context?.targetId &&
              request.weaponId === context?.weaponId,
            'actual selected projectile startup operands required',
          )
          const target =
            request.targetId === read.targetId
              ? read.target
              : request.targetId === read.actorId && criticalMissResolved
                ? o.actor
                : null
          check(
            context && target && context.originalTargetId === read.targetId,
            'projectile recipient requires the actual original target or resolved critical-miss attacker',
          )
          check(this.#projectileStart === null, 'projectile startup cannot reenter')
          const owner = projectile(request.projectileId)
          projectileReadings.push(readAuthorityPendingProjectile(owner, request.projectileId, draft))
          const reference = createdProjectileReferences.get(request.projectileId)
          check(reference, 'actual constructor-issued projectile Reference required')
          const reading = readAuthorityPendingProjectileReference(o.references, reference, draft)
          pendingProjectileReadings.push(freeze({ reference: reading }))
          services()
          //24F0 ignores435870's status. Keep this void mutation boundary;
          //returning its scalar would violate the release host contract.
          const startup = { token, draft, request, context, target }
          this.#projectileStart = startup
          try {
            startOriginalCombatProjectile(
              {
                guard: body => draft.guard(body),
                interrupt: (id, p, s, f) => {
                  check(id === request.projectileId, 'actual projectile interruption subject required')
                  return read.interruptProjectile(id, reference, cap, p, s, f)
                },
                initializeGoal: (id, goal) => {
                  check(id === request.projectileId, 'actual projectile constructor subject required')
                  const frame = read.prepareProjectileGoal(id, reference, cap, goal)
                  if (frame) projectileGoalReadings.push(freeze({ id, data: read.readProjectileGoal(frame) }))
                  return frame
                },
                location: id => scope.location(entity(id)),
                trajectoryDirection: (from, to) => {
                  const numeric = readAuthorityOriginalAttackRangedEnvironment(o.world, this, cap, draft).trajectory,
                    direction = originalProjectileTrajectoryDirection(from, to, numeric.projection, numeric.precision)
                  projectileTrajectoryReadings.push(
                    freeze({
                      from: freeze({ ...from }),
                      to: freeze({ ...to }),
                      direction,
                      precision: numeric.precision,
                      profile: numeric.profile,
                    }),
                  )
                  services()
                  return direction
                },
                orientMissileAid: (beforeAid, direction) => {
                  services()
                  const oriented = orientOriginalProjectileArt(beforeAid, direction)
                  projectileArtReadings.push(freeze({ beforeAid, direction, ...oriented }))
                  services()
                  return oriented.aid
                },
                setCurrentAid: (id, aid) => {
                  check(id === request.projectileId, 'actual pending projectile CurrentAid subject required')
                  services()
                  const presentation = createdProjectilePresentations.get(id)
                  check(presentation, 'actual constructor-issued projectile presentation required')
                  const reading = stageAuthorityOriginalAttackProjectileArt(
                    o.world,
                    this,
                    cap,
                    presentation,
                    projectile(id),
                    id,
                    aid,
                    draft,
                  )
                  projectilePresentationReadings.push(reading)
                  if (reading.preparation) projectileArtPreparationReadings.push(reading.preparation)
                  services()
                },
                currentAid: id => field(id, 1) >>> 0,
                aidRotation: originalActorSceneryArtRotation,
                writeGoalOperands: (frame, operands) => {
                  check(operands === request, 'actual startup operands required')
                  read.writeProjectileGoalOperands(frame, operands)
                  projectileOperandReadings.push(
                    freeze({ id: request.projectileId, data: read.readProjectileGoal(frame) }),
                  )
                },
                objectType: id => field(id, 0x14f),
                weaponBasicPrototype: id => {
                  check(id === request.weaponId, 'actual startup weapon required')
                  const weapon = entity(id) as ItemEntity,
                    facts = scope.weapon(weapon)
                  check(facts && facts.prototypeId === weapon.base.prototype, 'actual Source weapon prototype required')
                  return facts.prototypeId - 20
                },
                weaponProjectileValue: key => {
                  services()
                  const weapon = entity(request.weaponId) as ItemEntity,
                    facts = scope.weapon(weapon)
                  check(facts, 'actual startup weapon facts required')
                  const basicPrototype = facts.prototypeId - 20
                  check(
                    key === ((Math.imul(basicPrototype, 5) - 0x75bf) | 0),
                    'actual startup weapon component key required',
                  )
                  const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, this, token, draft),
                    value = readOriginalWeaponProjectileSpeed(content, key)
                  projectileWeaponReadings.push(freeze({ basicPrototype, key, value }))
                  services()
                  return value
                },
                setGoalWeaponValue: (frame, value) => {
                  read.setProjectileGoalWeaponValue(frame, value)
                  projectileOperandReadings.push(
                    freeze({ id: request.projectileId, data: read.readProjectileGoal(frame) }),
                  )
                },
                submitGoal: (frame, output) => {
                  check(output === 0x5a1908, 'actual projectile AnimID output required')
                  const result = read.submitProjectileGoal(frame)
                  if (result === 1) projectileSubmissionReadings.push(read.readProjectileGoalSubmission(frame))
                  return result
                },
              },
              request,
            )
          } finally {
            this.#projectileStart = null
          }
        },
      }
    let context: OriginalCombatContext | undefined,
      ammoConsumed: boolean | undefined,
      soundId: number | undefined,
      resolvedReturn: number | undefined,
      criticalMissResolved = false
    const critical: OriginalCriticalEffectsHost = {
      guard: body => draft.guard(body),
      multiplayerFlags: () => readAuthorityOriginalAttackRangedEnvironment(o.world, this, cap, draft).multiplayerFlags,
      intField: field,
      location: id => scope.location(entity(id)),
      adjustedMagicValue: (weapon, actor, value) => {
        entity(weapon)
        check(entity(actor) === o.actor, 'actual critical-effect aptitude wielder required')
        return originalItemAdjustedMagicValue(
          {
            complexity: () => field(weapon, 0x60),
            wearerType: () => field(actor, 0x14f),
            aptitude: () => aptitude(actor!),
          },
          value,
        )
      },
      foldSpecial: (id, special, value) => {
        check(id !== null, 'actual critical-effect stat source required')
        const reading = readAuthorityResourceSourceSpecialFold(o.resources, entity(id), special, value, draft)
        specialEffectReadings.push(freeze({ id, reading }))
        return reading.value
      },
      random: (low, high) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved critical-effect RNG required')
        return draft.random(low, high)
      },
      //465CA0 reads the visual-effect field7D, NOT a prototype number.
      weaponVisualEffectId: id => (id === null ? 10000 : field(id, 0x14f) === 5 ? field(id, 0x7d) : 10000),
      worn: (id, slot) => {
        const who = entity(id)
        check(
          who === o.actor || (who === selectedTarget && who === o.player),
          'actual critical recipient equipment owner required',
        )
        const selected = who === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
        if (selected) known.set(selected.sourcePath, selected)
        return selected?.sourcePath ?? null
      },
      savingThrow: (id, stat, modifier) => {
        const who = entity(id),
          pc = who === o.player && who === selectedTarget
        check(stat === 2 && (who === o.actor || pc), 'actual selected Source Constitution save required')
        let current = 0,
          maximum = 0,
          minimum = 0,
          roll = 0
        const saved = originalConstitutionSavingThrow(
          {
            guard: body => draft.guard(body),
            currentConstitution: () =>
              (current = pc
                ? readAuthorityResourceSourcePcConstitution(o.resources, who, 'current', draft)
                : readAuthorityResourceSourceNpcConstitution(o.resources, o.actor, draft)),
            maximumConstitution: () => {
              if (pc) return (maximum = readAuthorityResourceSourcePcConstitution(o.resources, who, 'maximum', draft))
              const race = scope.intArrayField(o.actor, 0xdc, 27)
              return (maximum = race === 1 || race === 6 ? 21 : race === 10 ? 22 : 20)
            },
            minimumConstitution: () =>
              (minimum = pc ? readAuthorityResourceSourcePcConstitution(o.resources, who, 'minimum', draft) : 1),
            random: (low, high) => {
              check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved Constitution RNG required')
              return (roll = draft.random(low, high))
            },
          },
          modifier,
        )
        // Diagnostic scalars only: no repeated stat/RNG queries and no entity
        // references. Publication follows the successful gameplay transaction.
        constitutionSaveReadings.push(freeze({ id: who.sourcePath, current, maximum, minimum, roll, modifier, saved }))
        return saved
      },
      effectCount: () => missing('critical effect50 count owner'),
    }
    const initializer: OriginalCombatContextHost = {
      guard: body => draft.guard(body),
      intField: field,
      selectWeapon: id => {
        check(entity(id) === o.actor, 'actual Source release weapon owner required')
        const weapon = scope.worn(1004)
        if (weapon) known.set(weapon.sourcePath, weapon)
        return weapon?.sourcePath ?? null
      },
      weaponSkill: id => originalAttackWeaponSkill(item, id),
      weaponRange: (id, source) => {
        check(entity(source) === o.actor, 'actual release weapon-range source required')
        return id === null ? 1 : this.#weaponRange(scope, entity(id) as ItemEntity, draft)
      },
      location: id => scope.location(entity(id)),
      query45F9D0: (from, to) => {
        samePair(from, to)
        return qualifiesOriginalBackstab(
          {
            guard: body => draft.guard(body),
            backstabLevel: id => {
              check(entity(id) === o.actor, 'actual Source release Backstab actor required')
              const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, o.actor, 4, draft)
              check(
                terms.packed === scope.intArrayField(o.actor, 0xdd, 4),
                'actual Source release Backstab packed word required',
              )
              return originalSourceBackstabLevel(terms)
            },
            targetDetectsSource: () => missing('45EFF0 release Backstab detection'),
            selectWeapon: () => missing('release Backstab weapon owner'),
            itemAid: () => missing('release Backstab item ART'),
            artWeapon: () => missing('5044F0 release Backstab weapon kind'),
            backstabTraining: () => missing('4C60C0 release Backstab training'),
          },
          from,
          to,
        )
      },
      query4AF260: () => missing('4AF260 sneak attack query'),
      query4AF470: () => missing('4AF470 sneak attack query'),
    }
    const melee = (value: OriginalCombatContext) => {
      check(value === context, 'actual selected melee release context required')
      processOriginalMeleeAttack(
        {
          guard: body => draft.guard(body),
          objectType: id => field(id, 0x14f),
          itemSound: (weapon, source, target, event) => {
            check(
              entity(source) === o.actor &&
                target === value.targetId &&
                (entity(target) === selectedTarget || (criticalMissResolved && entity(target) === o.actor)) &&
                weapon === value.weaponId,
              'actual melee release weapon and recipient required',
            )
            return (soundId = originalImpactSound(
              {
                guard: body => draft.guard(body),
                intField: field,
                worn: (id, slot) => {
                  check(id === target && slot === 1006, 'actual melee sound target armor required')
                  const armor = entity(id) === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
                  if (armor) known.set(armor.sourcePath, armor)
                  return armor?.sourcePath ?? null
                },
                effectiveItemWeight: (id, attacker) => {
                  check(
                    id === value.weaponId && entity(attacker) === o.actor && field(id, 0x14f) === 5,
                    'actual melee impact weapon weight required',
                  )
                  const base = field(id, 0x59),
                    raw = field(id, 0x5a),
                    adjusted = originalItemAdjustedMagicValue(
                      {
                        complexity: () => field(id, 0x60),
                        wearerType: () => field(attacker, 0x14f),
                        aptitude: () => aptitude(attacker!),
                      },
                      raw,
                    )
                  return originalInventoryItemWeight({
                    type: 'Weapon',
                    baseWeight: base,
                    effectiveMagicWeightAdjustment: adjusted,
                    ammoQuantity: null,
                  })
                },
                lookupSound: () => {
                  check(
                    readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
                    'actual melee muted sound lookup required',
                  )
                  return 16
                },
                random: (low, high) => {
                  check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved melee sound RNG required')
                  return draft.random(low, high)
                },
              },
              weapon,
              source,
              target,
              event,
            ))
          },
          playSound: (id, volume, source) => {
            check(
              id === soundId &&
                volume === 1 &&
                (entity(source) === o.actor || ((value.flags & 6) === 6 && source === value.targetId)) &&
                readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
              'actual muted melee release audio required',
            )
            return -1
          },
          runNpcAi: () => missing('4A84F0 melee target NPC AI'),
          objectEvent: (triggererId, attacheeId, extraId, slot, argument) => {
            check(context && !this.#meleeOperation, 'nonreentrant melee event required')
            this.#meleeOperation = freeze({
              token,
              draft,
              context,
              actor: o.actor,
              target: entity(context.targetId),
              originalTarget: selectedTarget,
              criticalMiss: criticalMissResolved,
              operation: 'event',
              event: freeze({ triggererId, attacheeId, extraId, slot, argument }),
            })
            try {
              invokeAuthorityOriginalNativeMeleeEvent(o.world, this, token, draft)
            } finally {
              this.#meleeOperation = null
            }
          },
          prepareCritical: packet => {
            check(packet === value, 'actual melee damage-roll context required')
            rollOriginalWeaponDamage(
              {
                guard: body => draft.guard(body),
                objectType: id => {
                  const kind = field(id, 0x14f)
                  return kind === 15
                    ? 'Pc'
                    : kind === 16
                      ? 'Npc'
                      : kind === 5
                        ? 'Weapon'
                        : missing('melee damage object type')
                },
                critterFlags: id => field(id, 0xda),
                critterFlags2: id => field(id, 0xdb),
                spellFlags: id => field(id, 0x14),
                skillLevel: (id, skill) => {
                  check(entity(id) === o.actor && skill === 4, 'actual melee Backstab damage skill required')
                  return originalSourceBackstabLevel(
                    readAuthorityResourceSourceCombatSkillTerms(o.resources, o.actor, 4, draft),
                  )
                },
                random: (low, high) => {
                  check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved melee damage RNG required')
                  return draft.random(low, high)
                },
                weaponDamage: (weapon, attacker, channel, skill, scaleMask) => {
                  check(
                    attacker === read.actorId && weapon === value.weaponId,
                    'actual melee damage weapon/source required',
                  )
                  return originalWeaponDamageRange(
                    {
                      guard: body => draft.guard(body),
                      intField: field,
                      intArrayField: (id, key, index) => scope.intArrayField(entity(id), key, index),
                      damageBonus: id => {
                        check(entity(id) === o.actor, 'actual melee Strength bonus actor required')
                        return readAuthorityResourceSourceNpcDamageBonus(o.resources, o.actor, draft)
                      },
                      meleeDamagePercent: id => {
                        check(entity(id) === o.actor, 'actual4C6510 melee actor required')
                        return 100
                      },
                      worn: (id, slot) => {
                        check(entity(id) === o.actor, 'actual unarmed gloves actor required')
                        const item = scope.worn(slot)
                        if (item) known.set(item.sourcePath, item)
                        return item?.sourcePath ?? null
                      },
                      hasNaturalAttacks: id => {
                        const who = entity(id),
                          type = field(id, 0x14f)
                        return (type === 15 || type === 16) && (field(who.sourcePath, 0xda) & 0x2000800c) !== 0 ? 1 : 0
                      },
                      naturalAttackDamage: (id, index) => scope.intArrayField(entity(id), 0x12f, index),
                      effectiveItemWeight: () => missing('melee thrown-item weight'),
                      adjustedMagicValue: (id, from, amount) => {
                        check(entity(from) === o.actor, 'actual melee item aptitude actor required')
                        return originalItemAdjustedMagicValue(
                          {
                            complexity: () => field(id, 0x60),
                            wearerType: () => field(from, 0x14f),
                            aptitude: () => aptitude(from!),
                          },
                          amount,
                        )
                      },
                    },
                    weapon,
                    attacker,
                    channel,
                    skill,
                    scaleMask,
                  )
                },
              },
              packet,
            )
          },
          applyDamage: packet => {
            check(packet === value && !this.#meleeOperation, 'actual nonreentrant melee damage context required')
            this.#meleeOperation = freeze({
              token,
              draft,
              context: packet,
              actor: o.actor,
              target: entity(packet.targetId),
              originalTarget: selectedTarget,
              criticalMiss: criticalMissResolved,
              operation: 'damage',
            })
            this.#meleeCriticalResolver = () => resolveOriginalCriticalHitEffects(critical, packet)
            try {
              applyAuthorityOriginalNativeMeleeDamage(o.world, this, token, draft)
            } finally {
              this.#meleeCriticalResolver = null
              this.#meleeOperation = null
            }
          },
          actorSound: (id, selector) => {
            check(id === value.targetId && selector === 0, 'actual melee critical recipient sound required')
            return (soundId = lookupOriginalActorSound(
              {
                guard: body => draft.guard(body),
                objectType: who => field(who, 0x14f),
                currentPc: () => this.#localPc(draft),
                objectFlags: who => field(who, 0x13),
                soundEffect: who => field(who, 0x21),
              },
              id,
              selector,
            ))
          },
          spellFlags: id => field(id, 0x14),
          initializeContext: () => missing('melee fire-retaliation context'),
        },
        value,
      )
    }
    const resolver: OriginalAttackResolutionHost = {
      guard: body => draft.guard(body),
      objectType: id => {
        const value = field(id, 0x14f)
        return value === 15
          ? 'Pc'
          : value === 16
            ? 'Npc'
            : value === 5
              ? 'Weapon'
              : missing('resolution object type' + value)
      },
      random: (low, high) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved original release RNG required')
        return draft.random(low, high)
      },
      consumeAmmo: (weapon, source, count, destroyAll) => {
        check(
          entity(source) === o.actor && count === 1 && destroyAll === false,
          'actual4B65D0 release operands required',
        )
        const owner = services().ammunition.deref()
        check(owner, 'actual Server ammunition owner expired')
        const selected = weapon === null ? null : entity(weapon)
        ammoConsumed = apply(consumeNativeAmmo, owner, [
          selected?.id ?? null,
          o.actor.id,
          count,
          destroyAll,
          draft,
        ]) as boolean
        return ammoConsumed
      },
      itemSound: (weapon, source, target, event) => {
        samePair(source, target)
        soundId = originalAttackReleaseSound(item, weapon, event)
        return soundId
      },
      playSound: (id, volume, source) => {
        check(
          id === soundId &&
            volume === 1 &&
            entity(source) === o.actor &&
            readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
          'actual muted Source release audio required',
        )
        return -1
      },
      weaponMissileAid: id => field(id, 0x7f),
      weaponLoudness: id =>
        id === null ? 1 : field(id, 0x14f) === 5 ? (field(id, 0x70) & 1 ? 2 : field(id, 0x70) & 2 ? 0 : 1) : 1,
      itemAptitudeCriticalFailureChance: (weapon, source) => {
        entity(source)
        return originalAttackItemFailureChance(item, weapon, source!, aptitude)
      },
      rangedBlocker: (source, at) => {
        check(
          entity(source) === o.actor &&
            context &&
            at.low === context.targetLocation?.low &&
            at.high === context.targetLocation?.high,
          'actual release ray target required',
        )
        const ray = this.#ray(selectedTarget, at, draft)
        return ray.objectId
      },
      itemTargetInterferenceChance: (weapon, source, target) => {
        check(source !== null && target !== null, 'actual interference critters required')
        return originalAttackInterferenceChance(item, weapon, source, target, aptitude)
      },
      itemMagicTechComplexity: id => field(id, 0x60),
      sceneryLinkedObject: () => missing('scenery linkage'),
      redirectSceneryTarget: () => missing('scenery redirection'),
      handleInsufficientAmmo: () => missing('PC insufficient ammunition'),
      handleNpcInsufficientAmmo: () => missing('NPC insufficient ammunition'),
      notifyAttackLoudness: (source, target, loudness, redirected) => {
        samePair(source, target)
        check(
          context && !this.#releaseNotification && !redirected && (loudness === 0 || loudness === 1 || loudness === 2),
          'actual nonreentrant release notification operands required',
        )
        const claim = freeze({ token, draft, context, actor: o.actor, target: selectedTarget, loudness })
        this.#releaseNotification = claim
        try {
          notificationReadings.push(notifyAuthorityOriginalNativeAttack(o.world, this, token, draft))
        } finally {
          this.#releaseNotification = null
        }
      },
      invokeAttackSkill: value => {
        samePair(value.userId, value.targetId)
        return invokeSkill({ ...value, userId: read.actorId, skill: readOriginalCombatSkillId(value.skill) })
      },
      invokeDodge: id => {
        entity(id)
        return invokeSkill({
          userId: id,
          targetId: null,
          weaponId: null,
          targetLocation: { low: 0, high: 0 },
          skill: 1,
          hitLocation: undefined,
          flags: 0,
          difficulty: 0,
        })
      },
      showDodge: id => {
        check(context && id === context.targetId, 'actual Native Dodge recipient required')
        if (entity(id) === o.player) stageAuthorityOriginalNativePcDodge(o.world, this, token, draft)
      },
      trainingLevel: (id, skill) => {
        check(id !== null && id === context?.targetId && skill === 1, 'actual Native Dodge training recipient required')
        return recordSkill('training', id, skill)
      },
      useFate: (id, choice) => {
        check(entity(id) === o.player, 'actual Source PC Fate user required')
        const reading = useAuthorityOriginalSourceAttackFate(o.world, this, token, o.player, choice, draft)
        fateReadings.push(freeze({ id, reading }))
        return reading.nativeReturn
      },
      processCriticalMiss: value => {
        check(value === context, 'actual critical-miss release context required')
        resolveOriginalCriticalMiss(critical, value)
        criticalMissResolved = true
      },
      processMelee: melee,
      processRanged: value => {
        check(value === context, 'actual ranged release context required')
        processOriginalRangedReleaseWithImpact(ranged, value, () => missing('ranged impact'))
      },
      notifyAttackEffects: (value, source, target, component) => {
        check(
          value === context && source === read.actorId && target === read.actorId && component === 1,
          'actual release context and4377C0 source/target/component required',
        )
        let selected: ItemEntity | null = null,
          basicPrototype: number | null = null
        return startOriginalAttackWeaponEyeCandy(
          source,
          target,
          component,
          {
            guard: body => draft.guard(body),
            objectType: id => field(id, 0x14f),
            equippedWeapon: (id, slot) => {
              check(entity(id) === o.actor && slot === 1004, 'actual weapon-effect equipped owner required')
              const weapon = scope.worn(slot)
              if (weapon) known.set(weapon.sourcePath, weapon)
              return weapon?.sourcePath ?? null
            },
            currentAid: id => {
              check(entity(id) === o.actor, 'actual release effect AID owner required')
              return field(id, 1) >>> 0
            },
            basicPrototype: id => {
              const weapon = entity(id) as ItemEntity,
                facts = scope.weapon(weapon)
              check(facts && facts.prototypeId === weapon.base.prototype, 'actual release effect weapon required')
              selected = weapon
              return (basicPrototype = facts.prototypeId - 20)
            },
            artRotation: originalActorSceneryArtRotation,
            assertion: () => missing('release weapon-effect assertion'),
            effect: (to, index, rotation, which) => {
              check(
                entity(to) === o.actor && which === 1 && selected && basicPrototype !== null,
                'actual release effect request required',
              )
              if (field(to, 0x13) & 1) return 0
              check(
                readAuthorityOriginalSourceCombatState(o.world, draft).nativeEffectFilterEnabled === 0,
                'active legacy release effect target filter unsupported',
              )
              const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, this, token, draft),
                definition = readOriginalWeaponEyeCandyEntry(content, basicPrototype, which)
              check(definition.id === index, 'release effect index differs from captured weapon prototype')
              if (definition.text !== null && definition.text !== '')
                return missing('populated4377C0 release weapon eye candy')
              weaponEffectReadings.push(
                freeze({
                  component: 1,
                  contextFlags: context!.flags,
                  sourceId: read.actorId,
                  targetId: read.actorId,
                  weaponId: selected.sourcePath,
                  basicPrototype,
                  index,
                  rotation,
                  empty: true,
                  nativeReturn: 0,
                }),
              )
              return 0
            },
          },
          value,
        )
      },
      processTaunts: value => {
        const notification = notificationReadings.at(-1)
        check(
          value === context &&
            notification?.policy === 'authoritative-client-commanded-pc-combat-v1' &&
            notification.combatTaunts === false,
          'actual headless release taunt policy required',
        )
      },
      hitFx: value => {
        check(value === context, 'actual selected hit-effects context required')
        if (value.flags & 2) {
          check(!this.#meleeOperation, 'nonreentrant melee hit presentation required')
          this.#meleeOperation = freeze({
            token,
            draft,
            context: value,
            actor: o.actor,
            target: entity(value.targetId),
            originalTarget: selectedTarget,
            criticalMiss: criticalMissResolved,
            operation: 'effects',
          })
          try {
            return renderAuthorityOriginalNativeMeleeHit(o.world, this, token, draft)
          } finally {
            this.#meleeOperation = null
          }
        }
        return originalHitEffects(
          {
            guard: body => draft.guard(body),
            objectType: id => field(id, 0x14f),
            weaponEffect: () => missing('hit weapon effect'),
            zeroDamageEffect: () => missing('zero-damage spell effect'),
            damageEffect: () => missing('damage animation effect'),
          },
          value,
        )
      },
    }
    const result = releaseOriginalAttackFromFrame({
      guard: body => draft.guard(body),
      sourceId: () => read.actorId,
      targetId: () => read.targetId,
      frameHitLocation: () => read.context!.frame.hitLocation,
      targetFlags: id => {
        check(entity(id) === read.target, 'actual release target flags required')
        return field(id, 0x13)
      },
      initializeContext: (source, target) => {
        samePair(source, target)
        check(!context, 'one actual release context required')
        return (context = initializeOriginalCombatContext(
          { targetLocation: undefined, difficulty: undefined },
          source,
          target,
          initializer,
        ))
      },
      resolveContext: value => {
        check(value === context, 'actual release context identity required')
        return (resolvedReturn = resolveOriginalAttack(resolver, value))
      },
      assertion: () => missing('release assertion'),
      debugBreak: () => missing('release debug break'),
    })
    const reading = releaseReading()
    if (reading) {
      check(
        !apply(planningGet, this.#releaseReadings, [draft]),
        'one completed Native release reading per actual draft required',
      )
      const value = freeze({ ...reading, callbackReturn: result, resolvedReturn }),
        owner = new NativeWeakRef(this)
      apply(planningSet, this.#releaseReadings, [draft, value])
      const clear = () => {
        const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined
        if (self && apply(planningGet, self.#releaseReadings, [draft]) === value)
          apply(planningDelete, self.#releaseReadings, [draft])
      }
      const diagnostic = freeze({
        flags: context!.flags,
        skill: context!.skill,
        damage: freeze([...context!.damage]),
        totalDamage: context!.totalDamage,
        skills: freeze([...skillReadings]),
        rolls: freeze([...skillRandomReadings]),
        armor: freeze(armorClassReadings.map(({ id, reading }) => freeze({ id, value: reading.value }))),
        lighting: freeze(rangedModifierReadings.map(({ kind, value }) => freeze({ kind, value }))),
        constitutionSaves: freeze([...constitutionSaveReadings]),
      })
      try {
        draft.enlist({
          apply() {},
          rollback: clear,
          discard: clear,
          publish: () => {
            check(this.#options === o, 'Native diagnostic owner retired before publication')
            this.#lastReleaseDiagnostic = diagnostic
            clear()
          },
        })
      } catch (error) {
        clear()
        throw error
      }
    }
    return result
  }
  #updateAttack(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.port === 'updateAttack' &&
        read.context?.frame.goal === 19 &&
        readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x432990 &&
        read.target &&
        read.target === scope.target() &&
        read.targetId === read.target.sourcePath,
      'actual selected432990 actor/target callback required',
    )
    const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      known = new Map<string, AuthorityEntity>([
        [read.actorId, o.actor],
        [read.targetId, read.target],
      ]),
      entity = (id: OriginalCombatObjectId) => {
        check(id !== null && known.has(id), 'actual attack-update operand required')
        return known.get(id)!
      },
      actor = (id: OriginalCombatObjectId) => check(entity(id) === o.actor, 'actual attack-update actor required'),
      critterAid = (aid: number) => {
        check([2, 12, 13].includes(word(aid) >>> 28), 'actual critter-family update ART required')
        return word(aid)
      },
      unavailable = (name: string): never =>
        fail('reached Source updateAttack ' + name + ' requires its genuine operation owner'),
      host: OriginalAttackUpdateHost = {
        guard: body => draft.guard(body),
        sourceId: () => read.actorId,
        frameTargetId: () => read.targetId,
        intField: (id, field) => this.#field(scope, entity(id), field, draft),
        artInfo: aid => {
          const clip = this.#moveClip(cap, draft, aid)
          return { status: 0, fps: clip.rawFps, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
        },
        slotFlags: () => read.slotFlags(),
        setSlotFlags: value => read.setSlotFlags(value),
        artFrame: aid => (critterAid(aid) >>> 14) & 31,
        //502700 is a query. It does not reset or reinstall the final ART.
        finishArt: aid => word(aid) >>> 28,
        combatMode: () => readAuthorityOriginalAttackActionMode(o.world, this, cap, draft),
        artWeapon: aid => originalCurrentAidWeapon(word(aid)),
        equippedWeapon: (id, slot) => {
          actor(id)
          check(slot === 1004, 'actual attack-update weapon slot required')
          const item = scope.worn(slot)
          if (item) known.set(item.sourcePath, item)
          return item?.sourcePath ?? null
        },
        weaponAmmoType: id =>
          originalAttackAmmoType(
            {
              guard: body => draft.guard(body),
              intField: (operand, key) => this.#field(scope, entity(operand), key, draft),
            },
            id,
          ),
        ammoQuantity: (id, type) => {
          actor(id)
          const services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
              AuthorityOriginalAttackNative['planningWorldServices']
            >,
            owner = apply(nativeDeref, services.ammunition, []) as AuthorityAmmo | undefined
          check(owner, 'actual repeat ammunition owner expired')
          return apply(readNativeAmmoAmount, owner, [o.actor.id, type, draft]) as number
        },
        repeatAdmission: (source, target) => {
          actor(source)
          return this.#queryContinuation(scope, entity(target), draft)
        },
        setArtFrame: (aid, frame) => {
          check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'native update frame required')
          return ((critterAid(aid) & ~0x7c000) | (frame << 14)) >>> 0
        },
        setArtRotation: withOriginalCritterAidRotation,
        rotationTo: (source, target) => {
          actor(source)
          check(entity(target) === read.target, 'actual update repeat target required')
          const a = scope.location(o.actor),
            b = scope.location(read.target)
          return originalSpellRotationBetween(a, b)
        },
        installAid: (id, aid) => {
          actor(id)
          if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0) this.#stage(token, draft, 'currentAid', aid)
        },
        advanceArtFrame: id => {
          actor(id)
          this.#advanceMotionFrame(token, scope, cap, draft, o)
        },
        frameIntervalMs: () => read.readScratch().frameIntervalMs,
        setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        adjustTiming: (id, mode) => {
          actor(id)
          check(mode === 1, 'actual432990 dirty-timing mode required')
          const frameIntervalMs = originalAttackMoveFrameInterval({
            guard: body => draft.guard(body),
            clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
            artType: aid => word(aid) >>> 28,
            actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
            bodyType: aid => (critterAid(aid) >>> 24) & 7,
            animation: aid => (critterAid(aid) >>> 6) & 31,
            creatureType: aid => critterAid(aid) & 15,
            effectiveSpeed: () => this.#moveSpeed(scope, draft),
            currentAid: () => this.#field(scope, o.actor, 1, draft),
          })
          read.stageScratch({ ...read.readScratch(), frameIntervalMs })
        },
        weaponSpeed: (id, source) => {
          actor(source)
          return this.#weaponSpeed(scope, id === null ? null : (entity(id) as ItemEntity), draft)
        },
        reportArtFailure: () => unavailable('ART failure diagnostic'),
        assertion: () => unavailable('native assertion'),
        debugBreak: () => unavailable('native debug break'),
      }
    return updateOriginalAttackAnimation(host)
  }
  #beginAttack(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
    o: AuthorityOriginalAttackNativeBindings,
  ): number {
    check(
      read.port === 'beginAttack' &&
        read.context?.frame.goal === 19 &&
        readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x432700 &&
        read.target &&
        read.target === scope.target() &&
        read.targetId === read.target.sourcePath,
      'actual selected432700 actor/target invocation required',
    )
    const context = read.context,
      cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
      known = new Map<string, AuthorityEntity>([
        [read.actorId, o.actor],
        [read.targetId, read.target],
      ]),
      entity = (id: OriginalCombatObjectId) => {
        check(id !== null && known.has(id), 'foreign native begin-attack operand')
        return known.get(id)!
      },
      actor = (id: OriginalCombatObjectId) => {
        check(entity(id) === o.actor, 'actual Source begin-attack actor required')
      },
      critterAid = (aid: number) => {
        const value = word(aid)
        check(value >>> 28 === 2, 'begin-attack art requires its actual Critter supplier')
        return value
      },
      equipped = (id: OriginalCombatObjectId, slot: number) => {
        actor(id)
        check(Number.isInteger(slot) && slot >= 1000 && slot <= 1008, 'actual begin-attack worn slot required')
        const item = scope.worn(slot as AuthorityOriginalSourceAttackWornSlot)
        if (item) known.set(item.sourcePath, item)
        return item?.sourcePath ?? null
      },
      random = (minimum: number, maximum: number) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved native RNG required')
        return draft.random(minimum, maximum)
      },
      stageTrigger = (id: OriginalCombatObjectId) => {
        let low = 0,
          high = 0
        if (id !== null) {
          actor(id)
          const handle = apply(referenceHandle, o.references, [o.actor]) as ReturnType<
            AuthorityRuntimeReferences['handleFor']
          >
          check(handle, 'actual Source item-trigger Reference required')
          low = handle.low
          high = handle.high
        }
        stageAuthorityOriginalSourceCombatState(o.world, this, token, 'itemTriggerSourceLow', low, draft)
        stageAuthorityOriginalSourceCombatState(o.world, this, token, 'itemTriggerSourceHigh', high, draft)
      },
      unavailable = (name: string): never =>
        fail('reached Source beginAttack ' + name + ' requires its genuine operation owner'),
      host: OriginalAttackBeginHost = {
        guard: body => draft.guard(body),
        sourceId: () => read.actorId,
        frameTargetId: () => read.targetId,
        animationArgument: () => {
          check(context.frame.animationAid !== undefined, 'actual original current-frame48 attack AID required')
          return word(context.frame.animationAid)
        },
        intField: (id, field) => this.#field(scope, entity(id), field, draft),
        attackCost: (id, target) => {
          actor(id)
          check(entity(target) === read.target, 'actual selected begin-attack target required')
          const speed = this.#weaponSpeed(scope, scope.worn(1004), draft)
          return originalAttackCostFromWeaponSpeed(speed)
        },
        debitActionPoints: (id, cost) => {
          actor(id)
          check(Number.isInteger(cost), 'actual native attack cost required')
          check(
            readAuthorityOriginalAttackActionMode(o.world, this, cap, draft) === 0,
            'active native turn action accounting unsupported',
          )
          return 1
        },
        resetGoalState: () => unavailable('44E2C0 goal reset'),
        installAid: (id, aid) => {
          actor(id)
          if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0) this.#stage(token, draft, 'currentAid', aid)
        },
        setArtFrame: (aid, frame) => {
          check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'native attack frame required')
          return ((critterAid(aid) & ~(31 << 14)) | (frame << 14)) >>> 0
        },
        artInfo: aid => {
          const clip = this.#moveClip(cap, draft, aid)
          return { status: 0, fps: clip.rawFps, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
        },
        frameIntervalMs: () => read.readScratch().frameIntervalMs,
        setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
        adjustTiming: (id, mode) => {
          actor(id)
          check(mode === 0, 'actual432700 timing mode required')
          const frameIntervalMs = originalAttackMoveFrameInterval({
            guard: body => draft.guard(body),
            clipFramesPerSecond: aid => this.#moveClip(cap, draft, aid).rawFps,
            artType: aid => word(aid) >>> 28,
            actorSpellFlags: () => this.#field(scope, o.actor, 0x14, draft),
            bodyType: aid => (critterAid(aid) >>> 24) & 7,
            animation: aid => (critterAid(aid) >>> 6) & 31,
            creatureType: aid => critterAid(aid) & 15,
            effectiveSpeed: () => this.#moveSpeed(scope, draft),
            currentAid: () => this.#field(scope, o.actor, 1, draft),
          })
          read.stageScratch({ ...read.readScratch(), frameIntervalMs })
        },
        equippedWeapon: equipped,
        weaponSpeed: (id, source) => {
          actor(source)
          return this.#weaponSpeed(scope, id === null ? null : (entity(id) as ItemEntity), draft)
        },
        has40D9F0: id => {
          actor(id)
          check(
            readAuthorityOriginalSourceCombatState(o.world, draft).nativeLocalPc === null,
            'actual headless native local-PC policy required',
          )
          return 0
        },
        stage43D280: () => unavailable('43D280 spatial NoBlock clear'),
        slotFlags: () => read.slotFlags(),
        setSlotFlags: value => read.setSlotFlags(value),
        random,
        voice: (id, kind) => {
          actor(id)
          check(kind === 4, 'actual attack voice selector required')
          return lookupOriginalActorSound(
            {
              guard: body => draft.guard(body),
              objectType: who => this.#field(scope, entity(who), 0x14f, draft),
              currentPc: () => this.#localPc(draft),
              objectFlags: () => unavailable('sound flags without an actual local-PC allocation'),
              soundEffect: who => {
                actor(who)
                return this.#field(scope, o.actor, 0x21, draft)
              },
            },
            id!,
            kind,
          )
        },
        playVoice: (sound, enabled, id) => {
          actor(id)
          check(enabled === 1 && Number.isInteger(sound), 'actual native voice playback operands required')
          check(
            readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
            'native attack voice playback requires its actual presentation owner',
          )
          return -1
        },
        notify4CBD40: (source, target) => {
          actor(source)
          check(entity(target) === read.target, 'actual selected item-trigger target required')
          notifyOriginalAttackEquipment(source, target, {
            guard: body => draft.guard(body),
            objectType: id => this.#field(scope, entity(id), 0x14f, draft),
            setTriggerSource: stageTrigger,
            equippedItem: equipped,
            notifyItem: (item, id, to, mask) => {
              actor(id)
              check(
                entity(to) === read.target && mask === 0x400000,
                'actual selected equipped item attack trigger required',
              )
              const selected = entity(item)
              check(
                selected !== o.actor && selected !== o.player && selected !== read.target,
                'actual held item required',
              )
              check(this.#owners().legacyNetworkFlags === 0, 'actual original-offline item-trigger branch required')
              //4CB830 returns immediately at the first10000. Other spells need
              // their complete selected spell-definition/chance/execution owner.
              if (this.#field(scope, selected, 100, draft) !== 10000) unavailable('4CB830 equipped-item spell trigger')
              stageTrigger(null)
            },
          })
        },
        stage4377C0: (first, id, to, component) => {
          actor(id)
          check(
            first === null && entity(to) === o.actor && component === 0,
            'actual432700 null-context weapon effect required',
          )
          return startOriginalAttackWeaponEyeCandy(id, to, component, {
            guard: body => draft.guard(body),
            objectType: who => this.#field(scope, entity(who), 0x14f, draft),
            equippedWeapon: equipped,
            currentAid: who => {
              actor(who)
              return this.#field(scope, o.actor, 1, draft)
            },
            basicPrototype: who => {
              const facts = scope.weapon(entity(who) as ItemEntity)
              check(facts, 'actual Source Weapon prototype required')
              return facts.prototypeId - 20
            },
            artRotation: aid => (critterAid(aid) >>> 11) & 7,
            assertion: () => unavailable('native weapon-effect assertion'),
            effect: (target, index, rotation, which) => {
              check(
                entity(target) === o.actor &&
                  which === 0 &&
                  Number.isInteger(rotation) &&
                  rotation >= 0 &&
                  rotation <= 7,
                'actual weapon-effect target/rotation required',
              )
              if (word(this.#field(scope, o.actor, 0x13, draft)) & 1) return 0
              check(
                readAuthorityOriginalSourceCombatState(o.world, draft).nativeEffectFilterEnabled === 0,
                'active legacy weapon-effect target filter unsupported',
              )
              const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, this, token, draft),
                weapon = scope.worn(1004)
              check(weapon, 'actual Source weapon required for effect definition')
              const facts = scope.weapon(weapon)
              check(facts, 'actual Source Weapon prototype required')
              const basic = facts.prototypeId - 20,
                definition = readOriginalWeaponEyeCandyEntry(content, basic, which)
              check(definition.id === index, 'native weapon-effect index differs from actual captured prototype')
              if (definition.text === null || definition.text === '') return 0
              return unavailable('populated4377C0 weapon eye candy')
            },
          })
        },
        reportArtFailure: () => unavailable('ART failure diagnostic'),
        assertion: () => unavailable('native assertion'),
        debugBreak: () => unavailable('native debug break'),
      }
    return beginOriginalAttackAnimation(host)
  }
  #selectAttack(
    token: AuthorityOriginalAttackCallback,
    read: AuthorityOriginalAttackCallbackReading,
    scope: AuthorityOriginalSourceAttackReadScope,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.readBindings()
    check(
      read.context?.frame.goal === 19 &&
        read.target &&
        read.target === scope.target() &&
        read.targetId === read.target.sourcePath,
      'actual selected goal19 Source target attack selection required',
    )
    const known = new Map<string, AuthorityEntity>([
        [read.actorId, o.actor],
        [read.targetId, read.target],
      ]),
      entity = (id: OriginalCombatObjectId) => {
        check(id !== null && known.has(id), 'actual Source combat operand required')
        return known.get(id)!
      },
      field = (id: OriginalCombatObjectId, key: Parameters<typeof scope.intField>[1]) =>
        this.#field(scope, entity(id), key, draft),
      missing =
        (name: string) =>
        (..._args: unknown[]): never =>
          fail('reached Source combat ' + name + ' requires its complete native operation owner'),
      state = () => readAuthorityOriginalSourceCombatState(o.world, draft),
      stage = (key: Parameters<typeof stageAuthorityOriginalSourceCombatState>[3], value: number) =>
        stageAuthorityOriginalSourceCombatState(o.world, this, token, key, value, draft),
      critterAid = (aid: number) => {
        check([2, 12, 13].includes(word(aid) >>> 28), 'actual critter-family combat ART required')
        return word(aid)
      },
      activate = (id: OriginalCombatObjectId) => {
        const before = activeCombatActor
        activeCombatActor = entity(id)
        try {
          return enterOriginalCombatMode(id, combat)
        } finally {
          activeCombatActor = before
        }
      },
      capture = () => apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture
    let activeCombatActor: AuthorityEntity | undefined
    const combat: OriginalCombatModeHost = {
      guard: body => draft.guard(body),
      intField: field,
      setIntField: (id, key, value) => {
        check(key === 0xda, 'actual combat-mode flag write required')
        const who = entity(id)
        if (who === o.actor) this.#stage(token, draft, 'critterFlags', value)
        else {
          check(who === o.player, 'actual target PC combat flag required')
          stage('pcCritterFlags', value)
        }
        check(
          readAuthorityOriginalSourceActorWords(o.world, o.resources, who, draft).critterFlags === word(value),
          'canonical Source combat word must match its actual writer',
        )
      },
      isLocalPc: id => {
        entity(id)
        check(
          state().profile === 'authoritative-headless-native-audio-disabled-v1' && state().nativeLocalPc === null,
          'actual headless local-PC policy required',
        )
        return 0
      },
      isDead: id => (id === null ? 1 : originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
      canAct: id =>
        originalCritterCanAct(entity(id), {
          guard: body => draft.guard(body),
          objectFlags: who => {
            check(who !== null, 'actual combat action actor required')
            return this.#field(scope, who, 0x13, draft)
          },
          objectType: who => this.#field(scope, who, 0x14f, draft),
          critterFlags: who => this.#field(scope, who, 0xda, draft),
          spellFlags: who => this.#field(scope, who, 0x14, draft),
          currentHp: who => scope.resources(who).hitPoints,
          currentFatigue: who => scope.resources(who).fatiguePoints,
        }),
      hasLegacyAuthority: () => {
        check(this.#owners().legacyNetworkFlags === 0, 'actual offline4A2BA0 authority branch required')
        return 1
      },
      legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
      nativeObjectIdentity: missing('native object identity'),
      replicateCombatToggle: missing('legacy toggle packet'),
      turnBasedMode: () => {
        check(this.#owners().realtime === true, 'actual realtime combat mode required')
        return 0
      },
      artAnimation: aid => originalCurrentAidAnimation(word(aid)),
      setArtAnimation: missing('leave-mode art animation'),
      setArtWeapon: (aid, weapon) => {
        const source = critterAid(aid)
        check(
          Number.isInteger(weapon) && weapon >= 0 && weapon <= 14,
          'combat weapon value needs full native diagnostics',
        )
        return ((source & 0xfffffff0) | weapon) >>> 0
      },
      setArtShield: withOriginalCombatShield,
      beforeLocalTurnStart: missing('local turn start'),
      localTurnStart: missing('local turn start'),
      notifyLocalTurnStart: missing('local turn callback'),
      localTurnActorEnabled: missing('local turn actor'),
      stageLocalTurnActor: missing('local turn actor'),
      unlockAiTarget: missing('AI target unlock'),
      notifyLocalTurnEnd: missing('local turn end'),
      finishLocalTurnEnd: missing('local turn end'),
      stopCombatMusic: missing('combat music stop'),
      stage43D0E0: missing('invisible combat effect'),
      combatMusicActive: () => state().musicActive,
      musicChannelActive: channel => state().musicChannels[channel],
      musicChannelPosition: missing('active native audio channel position'),
      setMusicResume: (channel, position) => stage(channel === 0 ? 'musicResume0' : 'musicResume1', position),
      selectMusicList: list => {
        check(list === 25 && state().audioInitialized === 0, 'headless41BAC0 initialization guard required')
      },
      setCombatMusicActive: active => stage('musicActive', active),
      random: (minimum, maximum) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual original combat music RNG required')
        return draft.random(minimum, maximum)
      },
      startCombatTrack: (track, zero) => {
        check(
          track >= 1 && track <= 6 && zero === 0 && state().musicDisabled === 1,
          'headless41C3D0 disabled-music guard required',
        )
        return 0xffffffff
      },
      setCombatTrackHandle: handle => stage('trackHandle', handle),
      startCombatLoop: zero => {
        check(zero === 0 && state().musicDisabled === 1, 'headless41C450 disabled-music guard required')
        return 0xffffffff
      },
      setCombatLoopHandle: handle => stage('loopHandle', handle),
      equippedItem: (id, slot) => {
        const actor = entity(id)
        check(actor === o.actor || actor === o.player, 'actual selected equipment critter required')
        const item = actor === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
        if (item) known.set(item.sourcePath, item)
        return item?.sourcePath ?? null
      },
      itemAidWeapon: originalItemCombatWeapon,
      reportInvalidItemArt: missing('invalid item art diagnostic'),
      artInfo: aid => {
        check(activeCombatActor === o.actor || activeCombatActor === o.player, 'actual combat-mode ART actor required')
        const clip =
          activeCombatActor === o.player
            ? readAuthorityOriginalSourcePcCombatArt(o.world, this, token, word(aid), draft)
            : this.#moveClip(capture(), draft, word(aid))
        return { status: 0, frameCount: clip.framesPerRotation }
      },
      artFrame: aid => (critterAid(aid) >>> 14) & 31,
      setArtFrame: (aid, frame) => {
        check(frame === 0, 'native zero combat frame required')
        return (critterAid(aid) & ~0x7c000) >>> 0
      },
      installAid: (id, aid) => {
        const actor = entity(id)
        if (actor === o.actor) this.#stage(token, draft, 'currentAid', aid)
        else {
          check(actor === o.player, 'actual selected combat PC required')
          stageAuthorityOriginalSourcePcCombatWord(o.world, this, token, word(aid), draft)
        }
      },
      notifyLocalCombatMode: missing('local combat UI'),
      refreshLocalCombat: missing('local combat UI'),
      startFidget: id =>
        requestOriginalFidget(id, {
          guard: body => draft.guard(body),
          legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
          objectType: who => field(who, 0x14f),
          assertionFailed: missing('fidget assertion'),
          canStart: (who, cost) => {
            const actor = entity(who)
            check((actor === o.actor || actor === o.player) && cost === 0, 'actual fidget critter/cost required')
            if ((actor === o.actor ? this.#activeActor(scope, draft) : combat.canAct(who)) === 0) return 0
            check(
              readAuthorityOriginalAttackActionMode(o.world, this, capture(), draft) === 0,
              'active fidget action accounting unsupported',
            )
            return 1
          },
          isFidgeting: who => {
            const actor = entity(who)
            check(actor === o.actor || actor === o.player, 'actual fidget query critter required')
            return read.isFidgeting(who!)
          },
          hasMainGoal: who => {
            const actor = entity(who)
            check(actor === o.actor || actor === o.player, 'actual main-goal query critter required')
            return read.hasMainGoal(who!)
          },
          currentAid: who => field(who, 1),
          artAnimation: aid => originalCurrentAidAnimation(word(aid)),
          prepareGoal: (who, goal) => {
            const actor = entity(who)
            check(actor === o.actor || actor === o.player, 'actual initialized fidget actor required')
            return read.prepareFidgetGoal(who!, goal)
          },
          addGoal: goal => read.addFidgetGoal(goal),
        }),
      isFidgeting: missing('4234F0 fidget query'),
      stopFidget: missing('424070 fidget stop'),
      notifyCombatEffect: missing('456E60 combat effect'),
      reportCombatArtFailure: missing('combat art diagnostic'),
    }
    return selectOriginalAttackAid({
      guard: body => draft.guard(body),
      sourceId: () => read.actorId,
      targetId: () => read.targetId,
      assertionFailed: missing('selection assertion'),
      activateCombat: activate,
      isPc: id => (id !== null && field(id, 0x14f) === 15 ? 1 : 0),
      pcLeader: id => {
        check(entity(id) === read.target, 'actual selected NPC leader operand required')
        const leader = readAuthorityOriginalSourceAttackTargetPcLeader(o.world, this, read.target, draft)
        if (leader !== null) return missing('NPC target PC-leader execution')()
        return null
      },
      isDead: combat.isDead,
      intField: field,
      artAnimation: combat.artAnimation,
      equippedWeapon: (id, slot) => combat.equippedItem(id, slot),
      artSize: aid => originalCurrentAidSize(word(aid)),
      combatMode: id => readOriginalCombatMode(id, combat),
      setArtFrame: combat.setArtFrame,
      setArtAnimation: (aid, animation) => {
        const change = originalCurrentAidAnimationChange(word(aid), animation)
        check(!change.rangeExceeded, 'reached native animation range diagnostic requires its actual owner')
        return change.aid
      },
      artExists: aid =>
        validateBoundOriginalSourceAttackMotionArt(
          readAuthorityOriginalAttackMotionContent(o.world, this, capture(), draft),
          o.world,
          o.inputs,
          word(aid),
        ),
      installAid: combat.installAid,
      writeFrameAnimationAid: aid => {
        check(read.context, 'actual current attack frame required')
        read.context.frame.animationAid = word(aid)
      },
      debugMissingArtHeader: missing('missing art diagnostic'),
      artType: missing('502700 art type'),
      debugMissingArtNumber: missing('missing art number'),
      artNumber: missing('502710 art number'),
      debugMissingArtSpecies: missing('missing art species'),
      artSpecies: missing('503F20 art species'),
      artWeapon: missing('5040D0 art weapon'),
    })
  }
  execute(
    token: AuthorityOriginalAttackCallback,
    name: AuthorityOriginalAttackPort,
    draft: ScriptTransactionDraft,
  ): number | void {
    check(
      !this.#restore && !this.#restoreReservation && !this.#restoreTransitioning,
      'Native actor is reserved for restore',
    )
    const o = this.readBindings(),
      read = readAuthorityOriginalAttackCallback(token, this, o.world, draft),
      recipient = isAuthorityOriginalRecipientFleeCleanup(token, this, o.world, draft)
    return draft.guard(() =>
      withAuthorityRawPlanningExecutionIdentities(() =>
        this.#with(
          read,
          draft,
          scope => {
            check(read.port === name, 'native callback name differs from actual selected VM operation')
            if (name === 'selectAttack') return this.#selectAttack(token, read, scope, draft)
            if (name === 'nextTileInterrupt') return this.#nextTile(read, scope, draft, o)
            if (name === 'moveUpdate') return this.#moveUpdate(token, read, scope, draft, o)
            if (name === 'moveBegin') return this.#moveBegin(token, read, scope, draft, o)
            if (name === 'portalUse') return this.#portalUse(token, read, scope, draft)
            if (name === 'portalCanClose')
              return (
                require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
              ).canAuthorityOriginalSourcePortalClose(o.world, this, token, draft)
            if (name === 'setUseRange' || name === 'copyUseTarget') {
              assertAuthorityOriginalAttackMutationCallback(token, this, o.world, draft)
              const c = read.context
              check(
                c?.frame.goal === 38 && c.state.currentState === (name === 'setUseRange' ? 0 : 4),
                'actual selected UseObject operand callback required',
              )
              const target = apply(referenceResolve, o.references, [c.frame.target])?.entity
              check(target?.base.type === 'Portal', 'actual retained UseObject Portal Reference required')
              if (name === 'copyUseTarget') return copyOriginalUseObjectTarget(c.frame, c.frame.target)
              const operands = readAuthorityOriginalNativePortalOperands(o.world, this, token, draft)
              operands.review()
              const result = setOriginalUseObjectRange(c.frame, {
                guard: body => draft.guard(body),
                source: () => c.frame.self,
                target: () => c.frame.target,
                objectType: () => operands.type,
                assertionFailed: (_line, expression) => fail('native UseObject assertion: ' + expression),
              })
              operands.review()
              return result
            }
            if (name === 'queuePortalAnimation') return queueAuthorityOriginalSourcePortal(o.world, this, token, draft)
            if (
              name === 'blockerInteractable' ||
              name === 'portalValid' ||
              name === 'portalPermissionProbe' ||
              name === 'portalActorPermission' ||
              name === 'portalPermissionFeedback' ||
              name === 'portalPostUsePermission'
            )
              return this.#portalDecision(read, scope, draft, name)
            if (name === 'legacyNetworkFlags') {
              const flags = this.#owners().legacyNetworkFlags
              check(flags === 0, 'actual original-offline delay policy required')
              return flags
            }
            if (name === 'randomDelayMs') {
              check(
                this.#owners().legacyNetworkFlags === 0 && draft.randomProfile() === 'original-lcg15-v1',
                'actual original-offline saved RNG required',
              )
              return draft.random(0, 300)
            }
            if (name === 'enableRunning') {
              check(
                read.context &&
                  (read.context.frame.goal === 4 || read.context.frame.goal === 25) &&
                  read.context.state.currentState === 0,
                'actual42B940 goal4/25 row required',
              )
              const category = i32(scope.encumbrance())
              check(category >= 0 && category <= 6, 'actual Native carrying category required')
              if (category > 3) return 0
              read.setSlotFlags((read.slotFlags() | 0x40) >>> 0)
              return 1
            }
            if (name === 'planRunningLocation') {
              check(
                read.context?.frame.goal === 4 && read.context.state.currentState === 5,
                'actual426040 goal4 row required',
              )
              check(
                this.#owners().legacyNetworkFlags === 0 && this.#field(scope, o.actor, 0x14f, draft) === 16,
                'actual offline Native NPC path producer required',
              )
              const context = read.context,
                cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                to = context.frame.targetTile,
                scratch = structuredClone(read.readScratch()),
                path = scratch.path
              path.ownerDepth = context.depth
              read.stageScratch(scratch)
              check(to, 'actual initialized run-to LOCATION required')
              if ((to.low === 0 && to.high === 0) || (to.low & to.high) === -1) return 0
              const actor = (id: OriginalCombatObjectId) =>
                  check(id === read.actorId, 'actual Native run-path actor required'),
                result = originalAttackLocationPath(
                  {
                    guard: body => draft.guard(body),
                    sourceId: () => read.actorId,
                    targetLocation: () => to,
                    flags: () => (read.slotFlags() & 0x400 ? 0x78 : 0),
                    location: id => {
                      actor(id)
                      return scope.location(o.actor)
                    },
                    intField: (id, key) => {
                      actor(id)
                      return this.#field(scope, o.actor, key, draft)
                    },
                    canOpenDoors: id => {
                      actor(id)
                      return this.#pathCanOpenDoors(scope)
                    },
                    isBiped: id => {
                      actor(id)
                      return this.#pathIsBiped(scope, draft)
                    },
                    concealed: id => {
                      actor(id)
                      return this.#pathConcealed(scope, draft)
                    },
                    effectiveSneak: () => fail('reached426560 run-path concealed skill6 requires its genuine owner'),
                    nextLocation: (from, direction) => this.#moveAdjacent(cap, draft, from, direction),
                    pathCollisionFlags: originalActorCollisionFlags,
                    terrainUnavailable: at => {
                      const services = apply(nativeWorldServices, this, [cap, draft]) as ReturnType<
                        AuthorityOriginalAttackNative['planningWorldServices']
                      >
                      return readOriginalRouteTerrainBlocked(
                        services.terrain,
                        this.#moveMapId(cap, draft),
                        [at.high, at.low],
                        0,
                      )
                    },
                    collides: (id, from, direction, flags) => {
                      actor(id)
                      return this.#probeCollision(cap, draft, from, direction, flags)
                    },
                    preparePath: (request, mode) => {
                      check(request.directions === path.directions, 'same actual common run-path buffer required')
                      return this.#prepareNativePath(scope, cap, draft, request, mode)
                    },
                    findPath: request => {
                      check(request.directions === path.directions, 'same actual common run-path output required')
                      return this.#findNativePath(cap, draft, request, path.capacity, request.directionOffset)
                    },
                    isPc: id => {
                      actor(id)
                      return 0
                    },
                    stopAction: id => {
                      actor(id)
                      stopAuthorityOriginalAttackAction(o.world, this, cap, draft)
                    },
                    assertionFailed: (_address, _line, expression) => fail('native run-path assertion: ' + expression),
                  },
                  path,
                )
              read.stageScratch(scratch)
              return result
            }
            if (name === 'planFlee') {
              check(
                read.context?.frame.goal === 52 &&
                  read.context.state.currentState === 4 &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual426A80 recipient flee operands required',
              )
              check(this.#owners().legacyNetworkFlags === 0, 'actual offline recipient flee path required')
              const context = read.context,
                target = read.target,
                cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                scratch = structuredClone(read.readScratch()),
                path = scratch.path,
                entity = (id: OriginalCombatObjectId) => {
                  check(id === read.actorId || id === read.targetId, 'actual flee actor/target required')
                  return id === read.actorId ? o.actor : target
                }
              const result = originalAttackFleePath(
                {
                  guard: body => draft.guard(body),
                  sourceId: () => read.actorId,
                  targetId: () => read.targetId,
                  legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
                  clientPath: () => fail('native flee client-path owner required'),
                  range: () => context.frame.rangeData,
                  depth: () => context.depth,
                  slotFlags: () => read.slotFlags(),
                  intField: (id, key) => this.#field(scope, entity(id), key, draft),
                  location: id => scope.location(entity(id)),
                  direction: originalSpellRotationBetween,
                  nextLocation: (from, direction) => this.#moveAdjacent(cap, draft, from, direction),
                  setFrameTarget: at => {
                    context.frame.targetTile = freeze({ ...at })
                  },
                  preparePath: (request, mode) => {
                    check(request.directions === path.directions, 'actual common flee bank required')
                    return this.#prepareNativePath(scope, cap, draft, request, mode)
                  },
                  findPath: request => {
                    check(request.directions === path.directions, 'actual common flee output required')
                    return this.#findNativePath(cap, draft, request, path.capacity, request.directionOffset)
                  },
                  artRotation: originalActorSceneryArtRotation,
                  withRotation: withOriginalCritterAidRotation,
                  installAid: (id, aid) => {
                    check(entity(id) === o.actor, 'actual noncentered flee ART actor required')
                    if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0)
                      this.#stage(token, draft, 'currentAid', aid)
                  },
                  isPc: id => (this.#field(scope, entity(id), 0x14f, draft) === 15 ? 1 : 0),
                  stopAction: id => {
                    check(entity(id) === o.actor, 'actual flee-stop actor required')
                    stopAuthorityOriginalAttackAction(o.world, this, cap, draft)
                  },
                  refreshAi: () => {
                    read.stageScratch(scratch)
                    refreshOriginalNpcFleeAi(this.#fleeRefreshHost(token, read, scope, draft, o), read.actorId)
                  },
                },
                path,
              )
              read.stageScratch(scratch)
              return result
            }
            if (name === 'beginAttack') return this.#beginAttack(token, read, scope, draft, o)
            if (name === 'updateAttack') return this.#updateAttack(token, read, scope, draft, o)
            if (name === 'release') return this.#releaseAttack(token, read, scope, draft, o)
            if (name === 'stopFleeAction') {
              check(
                read.context?.frame.goal === 52 && read.context.state.currentState === 6,
                'actual4293D0 flee stop callback required',
              )
              return originalAttackStopFlee({
                ...this.#fleeRefreshHost(token, read, scope, draft, o),
                sourceId: () => read.actorId,
                assertionFailed: (_line, expression) => fail('native flee-stop assertion: ' + expression),
              })
            }
            if (name === 'faceTarget' || name === 'faceFleeTarget') {
              const flee = name === 'faceFleeTarget'
              check(
                read.context &&
                  read.context.frame.goal === (flee ? 52 : 19) &&
                  readOriginalAttackGoalTable(read.context.frame.goal).rows[read.context.state.currentState]
                    ?.callback === (flee ? 0x42c240 : 0x42c0f0) &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual selected faceTarget operands required',
              )
              const context = read.context,
                target = read.target,
                capture = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                row = this.#planningMetadata(capture, draft, false),
                known = (id: OriginalCombatObjectId) => {
                  check(id === read.actorId || id === read.targetId, 'foreign faceTarget operand')
                  return id === read.actorId ? o.actor : target
                }
              return (flee ? originalAttackFaceFleeTarget : originalAttackFaceTarget)({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                assertionFailed: (_line, expression) => fail('native faceTarget assertion: ' + expression),
                intField: (id, field) => this.#field(scope, known(id), field, draft),
                location: id => scope.location(known(id)),
                direction: originalSpellRotationBetween,
                withRotation: withOriginalCritterAidRotation,
                artExists: aid => {
                  if (!row.motionContent)
                    row.motionContent = readAuthorityOriginalAttackMotionContent(o.world, this, capture, draft)
                  return validateBoundOriginalSourceAttackMotionArt(row.motionContent, o.world, o.inputs, aid)
                },
                installAid: (id, aid) => {
                  check(known(id) === o.actor, 'actual faceTarget actor required')
                  if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0)
                    this.#stage(token, draft, 'currentAid', aid)
                },
                storeFrameAid: aid => {
                  context.frame.animationAid = word(aid)
                },
              })
            }
            if (name === 'planLocation') {
              check(
                read.context?.frame.goal === 7 && read.context.state.currentState === 4,
                'actual427730 goal7 row required',
              )
              const context = read.context,
                cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                to = context.frame.targetTile,
                scratch = structuredClone(read.readScratch()),
                path = scratch.path,
                from = scope.location(o.actor)
              check(to, 'actual initialized movement LOCATION required')
              path.ownerDepth = context.depth
              read.stageScratch(scratch)
              if ((to.low === 0 && to.high === 0) || (to.low === 0xffffffff && to.high === 0xffffffff)) return 0
              const maximum = initializeOriginalAttackPath(path, from, to)
              read.stageScratch(scratch)
              for (const initial of (read.slotFlags() & 0x4000) !== 0 ? [1] : [0, 1]) {
                const request: OriginalAttackPathData = {
                  sourceId: read.actorId,
                  from,
                  target: to,
                  maximumSteps: maximum,
                  directions: path.directions,
                  flags: initial,
                }
                const ready = this.#prepareNativePath(scope, cap, draft, request, 1),
                  count = ready ? this.#findNativePath(cap, draft, request, path.capacity) : 0
                path.count = count
                path.from = request.from
                path.target = request.target
                read.stageScratch(scratch)
                if (count !== 0) {
                  path.index = 0
                  path.flags = (path.flags & ~3) >>> 0
                  read.stageScratch(scratch)
                  return 1
                }
              }
              stopAuthorityOriginalAttackAction(o.world, this, cap, draft)
              return 0
            }
            if (name === 'selectPathTurn') {
              check(
                read.context &&
                  ((read.context.frame.goal === 7 && read.context.state.currentState === 5) ||
                    (read.context.frame.goal === 4 && read.context.state.currentState === 6)),
                'actual42C610 movement row required',
              )
              const direction = read.readScratch().path.directions[0]
              check(
                Number.isInteger(direction) && direction! >= 0 && direction! <= 7,
                'actual first native path direction required',
              )
              read.context.frame.turnDirection = direction!
              return 1
            }
            if (name === 'turnUpdate' || name === 'cleanupTurn') {
              check(
                read.context?.frame.goal === 53 && read.context.frame.turnDirection !== undefined,
                'actual Native turn frame78 required',
              )
              const context = read.context,
                cap = recipient
                  ? null
                  : (apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture),
                actor = (id: string) => check(id === read.actorId, 'actual turn actor required')
              const h = {
                guard: <T>(body: () => T) => draft.guard(body),
                spellFlags: (id: string) => {
                  actor(id)
                  return word(this.#field(scope, o.actor, 0x14, draft))
                },
                objectType: (id: string) => {
                  actor(id)
                  return this.#field(scope, o.actor, 0x14f, draft)
                },
                critterFlags: (id: string) => {
                  actor(id)
                  return word(this.#field(scope, o.actor, 0xda, draft))
                },
                currentAid: (id: string) => {
                  actor(id)
                  return word(this.#field(scope, o.actor, 1, draft))
                },
                combatMode: () => readAuthorityOriginalAttackActionMode(o.world, this, cap!, draft),
                isActiveActor: () => {
                  return fail('active turn actor requires its actual action-accounting owner')
                },
                rotationMode: (id: string) => {
                  actor(id)
                  check(
                    readAuthorityOriginalAttackActionMode(o.world, this, cap!, draft) === 0,
                    'active4B8040 mode requires its actual owner',
                  )
                  return 0
                },
                withRotation: withOriginalCritterAidRotation,
                validateArt: (aid: number) =>
                  validateBoundOriginalSourceAttackMotionArt(
                    recipient
                      ? readAuthorityNpcRecipientCleanupMotionContent(o.world, this, token, draft)
                      : readAuthorityOriginalAttackMotionContent(o.world, this, cap!, draft),
                    o.world,
                    o.inputs,
                    aid,
                  ),
                setCurrentAid: (id: string, aid: number) => {
                  actor(id)
                  this.#stage(token, draft, 'currentAid', aid)
                },
                storeGoalAid: (aid: number) => {
                  context.frame.animationAid = word(aid)
                },
              }
              return (name === 'cleanupTurn' ? cleanupOriginalActorRotation : stepOriginalActorRotation)(
                h,
                read.actorId,
                context.frame.turnDirection!,
              ).nativeReturn
            }
            if (name === 'updateLocationPath') {
              check(read.context?.frame.goal === 5, 'actual425430 location movement frame required')
              const scratch = structuredClone(read.readScratch())
              if ((scratch.path.flags & 12) === 0) return 0
              check(
                readAuthorityOriginalAttackActionMode(
                  o.world,
                  this,
                  apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                  draft,
                ) === 0,
                'active movement accounting unsupported',
              )
              scratch.path.flags = ((scratch.path.flags & ~4) | 1) >>> 0
              let flags = read.slotFlags() & ~0x30
              if (scratch.path.flags & 8) flags |= 2
              read.setSlotFlags(flags >>> 0)
              read.stageScratch(scratch)
              return 1
            }
            if (name === 'atTargetLocation') {
              check(
                read.context &&
                  ((read.context.frame.goal === 6 && read.context.state.currentState === 0) ||
                    (read.context.frame.goal === 7 && read.context.state.currentState === 0) ||
                    (read.context.frame.goal === 4 && read.context.state.currentState === 1)),
                'actual native6 target LOCATION comparison row required',
              )
              const target = read.context.frame.targetTile
              check(target, 'original recovered selector5 LOCATION was not initialized')
              return originalAttackAtTargetLocation({
                guard: body => draft.guard(body),
                targetLocation: () => target,
                sourceId: () => read.actorId,
                location: id => {
                  check(id === read.actorId, 'foreign native LOCATION actor')
                  return scope.location(o.actor)
                },
                assertionFailed: (_address, _line, expression) => fail('native LOCATION assertion: ' + expression),
              })
            }
            if (name === 'pathPause')
              return readAuthorityOriginalAttackActionMode(
                o.world,
                this,
                apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                draft,
              ) === 0
                ? 1
                : 0
            if (name === 'usesRangedWeapon') {
              check(read.context?.frame.goal === 79, 'actual Goal79 weapon-range selector required')
              let selected: ItemEntity | null = null
              return originalAttackUsesRangedWeapon({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                selectWeapon: id => {
                  check(id === read.actorId, 'foreign native approach weapon actor')
                  selected = scope.worn(1004)
                  return selected?.sourcePath ?? null
                },
                weaponRange: (id, sourceId) => {
                  check(
                    sourceId === read.actorId && selected && id === selected.sourcePath,
                    'actual selected native approach weapon required',
                  )
                  return this.#weaponRange(scope, selected, draft)
                },
                assertionFailed: (_address, _line, expression) =>
                  fail('native approach weapon assertion: ' + expression),
              })
            }
            if (name === 'rangedTail') {
              check(
                read.context?.frame.goal === 19 &&
                  readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x42a930,
                'actual selected42A930 tail required',
              )
              let weapon: ItemEntity | null = null
              const actor = (id: OriginalCombatObjectId) =>
                check(id === read.actorId, 'actual ranged-tail source required')
              return originalAttackIsRanged({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                assertionFailed: () => fail('native ranged-tail assertion'),
                intField: (id, key) => {
                  actor(id)
                  return this.#field(scope, o.actor, key, draft)
                },
                selectedCombatWeapon: id => {
                  actor(id)
                  weapon = scope.worn(1004)
                  return weapon?.sourcePath ?? null
                },
                weaponRange: (id, source) => {
                  actor(source)
                  check(id === (weapon?.sourcePath ?? null), 'actual ranged-tail selected weapon required')
                  return weapon ? this.#weaponRange(scope, weapon, draft) : 1
                },
              })
            }
            if (name === 'standing') {
              const c = read.context
              check(
                c?.frame.goal === 19 &&
                  readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42bd40,
                'actual selected42BD40 standing callback required',
              )
              const argument = readOriginalAttackGoalTable(19).rows[c.state.currentState]!.argument,
                cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                actor = (id: string) => check(id === read.actorId, 'actual standing actor required'),
                missing = (operation: string): never =>
                  fail('Source attack standing ' + operation + ' requires its complete native operation owner')
              check(argument === 0, 'actual standing table animation0 required')
              return selectOriginalActorAnimation({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                animationArgument: () => argument,
                currentAid: id => {
                  actor(id)
                  return this.#field(scope, o.actor, 1, draft)
                },
                setArtAnimation: (aid, animation) => {
                  check(animation === argument, 'actual standing animation argument required')
                  const changed = originalCurrentAidAnimationChange(word(aid), animation)
                  check(!changed.rangeExceeded, 'standing animation exceeds original ART range')
                  return changed.aid
                },
                setArtFrame: (aid, frame) => {
                  check(frame === 0, 'actual standing frame0 required')
                  return (word(aid) & 0xfff83fff) >>> 0
                },
                artExists: aid =>
                  validateBoundOriginalSourceAttackMotionArt(
                    readAuthorityOriginalAttackMotionContent(o.world, this, cap, draft),
                    o.world,
                    o.inputs,
                    aid,
                  ),
                installAid: (id, aid) => {
                  actor(id)
                  if ((word(this.#field(scope, o.actor, 0x13, draft)) & 1) === 0)
                    this.#stage(token, draft, 'currentAid', aid)
                },
                writeFrameAnimationAid: aid => {
                  c.frame.animationAid = word(aid)
                },
                artInfo: aid => {
                  const clip = this.#moveClip(cap, draft, aid)
                  return { status: 0, fps: clip.rawFps }
                },
                setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
                reportArtFailure: () => missing('ART metadata diagnostic'),
                assertionFailed: () => missing('assertion'),
                debugBreak: () => missing('debug break'),
              })
            }
            if (name === 'repeatAttack') {
              const c = read.context,
                target = read.target
              check(
                c?.frame.goal === 19 &&
                  target &&
                  target === scope.target() &&
                  readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x429760,
                'actual selected429760 repeat callback required',
              )
              const entity = (id: OriginalCombatObjectId) => {
                  check(id === read.actorId || id === read.targetId, 'actual repeat actor/target required')
                  return id === read.actorId ? o.actor : target
                },
                field = (id: OriginalCombatObjectId, key: number) => this.#field(scope, entity(id), key, draft),
                missing = (operation: string): never =>
                  fail('Source attack repeat ' + operation + ' requires its complete native operation owner')
              return originalAttackAutoRepeat({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                assertionFailed: () => missing('assertion'),
                combatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }),
                isPc: id => (field(id, 0x14f) === 15 ? 1 : 0),
                autoAttack: () => missing('controlled PC input policy'),
                intField: field,
                isDead: id => (originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
                isBusted: () => missing('busted target'),
                slotFlags: () => read.slotFlags(),
                turnBased: () => {
                  check(
                    this.#owners().realtime === true && !this.#owners().actionAccountingActive,
                    'actual realtime repeat accounting required',
                  )
                  return 0
                },
                setPathWordCE0: () => missing('PC repeat path reset'),
                setSlotFlags: () => missing('PC repeat flags'),
              })
            }
            if (name === 'rawInterruptMode') {
              check(this.#owners().realtime === true, 'actual source idle interrupt policy required')
              return 0
            }
            if (name === 'budgetInterrupt') {
              assertAuthorityOriginalAttackMutationCallback(token, this, o.world, draft)
              const c = read.context,
                p = c?.state.process
              check(
                c && p?.origin === 'budget' && p.phase === 'callback' && p.callbacks === 101,
                'actual423560 callback-budget transition required',
              )
              const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture
              //423560:4B7C90, clear5A5978,44E2C0(actual slot,6). The kernel's
              //private budget origin represents that cleared current index; its
              //following phases own cancellation, reverse cleanup and physical free.
              //The queue reservation remains real until those phases retire it.
              stopAuthorityOriginalAttackAction(o.world, this, cap, draft)
              return
            }
            if (name === 'afterInterrupt') {
              continueOriginalActorAfterInterrupt({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                objectType: id => {
                  check(id === read.actorId, 'actual Native post-interrupt actor required')
                  return this.#field(scope, o.actor, 0x14f, draft)
                },
                localTurnActorEnabled: () => Number(this.#owners().localTurnActorEnabled),
                combatMode: id => {
                  check(id === read.actorId, 'actual Native post-interrupt combat subject required')
                  return readOriginalCombatMode(id, {
                    guard: body => draft.guard(body),
                    intField: (_id, key) => this.#field(scope, o.actor, key, draft),
                  })
                },
                critterFlags2: id => {
                  check(id === read.actorId, 'actual Native post-interrupt DB subject required')
                  return this.#field(scope, o.actor, 0xdb, draft)
                },
                startFidget: id => {
                  check(id === read.actorId, 'actual Native idle continuation actor required')
                  read.deferNativeFidget()
                },
              })
              return
            }
            if (
              name === 'beginFidget' ||
              name === 'updateFidget' ||
              name === 'continueFidget' ||
              name === 'debitFidget'
            )
              return this.#fidget(token, read, scope, draft, o, name)
            if (name === 'debitMotion') {
              const c = read.context
              check(
                c &&
                  c.state.process?.phase === 'callback' &&
                  readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === 0x433270 &&
                  (c.frame.self.low !== 0 || c.frame.self.high !== 0),
                'actual selected433270 mover required',
              )
              // The table argument1 is ignored:433270 calls40D9F0 on its slot
              // operand, discards that comparison, then4B7CD0(self,4).
              check(
                this.#localPc(draft) === null &&
                  this.#owners().localTurnActorEnabled === false &&
                  !this.#owners().actionAccountingActive,
                'active Native motion debit4 requires its defining owner',
              )
              return 1
            }
            if (name === 'cleanupMotion') {
              check(
                read.context &&
                  (read.context.frame.goal === 5 || read.context.frame.goal === 61 || read.context.frame.goal === 80) &&
                  readOriginalAttackGoalTable(read.context.frame.goal).rows[14]!.callback === 0x430f20,
                'actual movement cleanup frame required',
              )
              const context = read.context,
                capture = recipient
                  ? null
                  : (apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture)
              return originalAttackCleanupMovement({
                guard: body => draft.guard(body),
                actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
                assertionFailed: (_line, expression) => fail('native movement cleanup assertion: ' + expression),
                reportAnimationStatistics: () =>
                  fail('native movement cleanup statistics requires its genuine diagnostic owner'),
                slotFlags: () => read.slotFlags(),
                processingMode: () =>
                  recipient
                    ? readAuthorityNpcRecipientCleanupPolicy(o.world, this, token, draft).processingMode
                    : readAuthorityOriginalAttackProcessingMode(o.world, this, capture!, draft),
                currentAid: () => this.#field(scope, o.actor, 1, draft),
                pathOwnerDepth: () => read.readScratch().path.ownerDepth,
                stackDepth: () => context.state.frames.length - 1,
                pathFlags: () => read.readScratch().path.flags,
                setPathFlags: flags => {
                  const scratch = read.readScratch()
                  read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
                },
              })
            }
            if (name === 'cleanupRoot') {
              check(
                read.context && readOriginalAttackGoalTable(read.context.frame.goal).rows[14]!.callback === 0x42b090,
                'actual original root cleanup row required',
              )
              const capture = recipient
                  ? null
                  : (apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture),
                actor = o.actor,
                sameActor = (id: OriginalCombatObjectId) => {
                  check(id === read.actorId, 'foreign Native cleanup actor')
                  return actor
                }
              return originalAttackCleanup({
                guard: body => draft.guard(body),
                processingMode: () =>
                  recipient
                    ? readAuthorityNpcRecipientCleanupPolicy(o.world, this, token, draft).processingMode
                    : readAuthorityOriginalAttackProcessingMode(o.world, this, capture!, draft),
                legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
                sourceId: () => read.actorId,
                slotFlags: () => read.slotFlags(),
                intField: (id, field) => this.#field(scope, sameActor(id), field, draft),
                concealed: id => {
                  const entity = sameActor(id),
                    type = this.#field(scope, entity, 0x14f, draft)
                  return type === 15 || type === 16 ? this.#field(scope, entity, 0xda, draft) & 1 : 0
                },
                setCurrentAid: (id, aid) => {
                  const entity = sameActor(id)
                  if ((word(this.#field(scope, entity, 0x13, draft)) & 1) === 0)
                    this.#stage(token, draft, 'currentAid', aid)
                },
                setScreenOffset: (id, x, y) => {
                  const entity = sameActor(id)
                  check(x === 0 && y === 0, 'actual cleanup zero offset required')
                  if ((word(this.#field(scope, entity, 0x13, draft)) & 1) === 0)
                    this.#stage(token, draft, 'screenOffset', [x, y])
                },
                sendLegacyUpdate: () => fail('legacy network cleanup requires its native packet owner'),
                assertionFailed: (_address, _line, expression) => fail('native cleanup assertion: ' + expression),
              })
            }
            if (name === 'finish')
              return originalAttackFinish({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                assertionFailed: (_address, _line, expression) => fail('native assertion: ' + expression),
              })
            if (name === 'targetValid') {
              check(
                read.context?.frame.goal === 18 && read.target && read.targetId,
                'actual parent18 target callback required',
              )
              const target = read.target
              check(
                target === scope.target() && read.targetId === target.sourcePath,
                'native target getter requires its current admitted Source role',
              )
              const nativeType = () => scope.intField(target, 0x14f),
                dead = () => (originalCritterIsDead(scope.resources(target).hitPoints) ? 1 : 0)
              return originalAttackTargetAlive({
                guard: body => draft.guard(body),
                sourceId: () => read.targetId,
                intField: () => nativeType(),
                isDead: dead,
              })
            }
            if (name === 'needsGetUp') {
              if (word(this.#field(scope, o.actor, 0x13, draft)) & 3) return 0
              const type = word(this.#field(scope, o.actor, 0x14f, draft))
              return (type === 15 || type === 16) && this.#animation(scope, draft) === 7 ? 1 : 0
            }
            if (name === 'concealed') {
              const type = word(this.#field(scope, o.actor, 0x14f, draft))
              if ((type !== 15 && type !== 16) || this.#animation(scope, draft) !== 5) return 0
              return word(this.#field(scope, o.actor, 0x14f, draft)) === 15 ? 0 : 1
            }
            if (name === 'planNearObject' || name === 'updateMoveTarget') {
              const context = read.context,
                o = this.readBindings()
              check(
                context &&
                  (name === 'planNearObject'
                    ? context.frame.goal === 8 && context.state.currentState === 4
                    : context.frame.goal === 61 && context.state.currentState === 4),
                'actual selected MoveNear path callback required',
              )
              const handle = context.frame.target,
                target = apply(referenceResolve, o.references, [handle])?.entity
              check(
                target?.base.type === 'Portal',
                'Native MoveNear currently requires its actual retained Portal target',
              )
              const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                operands = readAuthorityOriginalNativePortalOperands(o.world, this, token, draft),
                location = (id: OriginalCombatObjectId) => {
                  check(
                    id === read.actorId || id === target.sourcePath,
                    'actual MoveNear Source actor/Portal LOCATION required',
                  )
                  return id === read.actorId ? scope.location(o.actor) : operands.location
                },
                scratch = structuredClone(read.readScratch()),
                path = scratch.path,
                guard = <T>(body: () => T): T =>
                  draft.guard(() => {
                    operands.review()
                    const result = body()
                    operands.review()
                    return result
                  })
              let result: 0 | 1
              if (name === 'planNearObject')
                result = originalMoveNearObjectPath({
                  guard,
                  sourceId: () => read.actorId,
                  targetId: () => target.sourcePath,
                  assertionFailed: (_address, _line, expression) => fail('native MoveNear assertion: ' + expression),
                  legacyNetworkFlags: () => {
                    check(this.#owners().legacyNetworkFlags === 0, 'actual offline MoveNear policy required')
                    return 0
                  },
                  clientPath: () => fail('client-owned paths are unavailable on this authoritative server'),
                  path: () => path,
                  stackDepth: () => context.depth,
                  targetFlags: () => operands.flags,
                  frameRange: () => i32(context.frame.rangeData),
                  targetType: () => operands.type,
                  setTargetOff: () => fail('MoveNear temporary Off requires its separate non-Portal target owner'),
                  clearTargetOff: () => fail('MoveNear temporary Off requires its separate non-Portal target owner'),
                  location,
                  initializePath: (actual, a, b, source) => {
                    check(actual === path && source === read.actorId, 'actual MoveNear common path bank required')
                    const maximum = initializeOriginalAttackPath(path, a, b)
                    read.stageScratch(scratch)
                    return maximum
                  },
                  setFrameTarget: to => {
                    context.frame.targetTile = freeze({ low: word(to.low), high: word(to.high) })
                  },
                  frameTarget: () => context.frame.targetTile,
                  slotFlags: () => read.slotFlags(),
                  preparePath: (request, mode) => {
                    check(mode === 1 && request.directions === path.directions, 'actual MoveNear mode1 buffer required')
                    return this.#prepareNativePath(scope, cap, draft, request, mode)
                  },
                  findPath: request => {
                    check(request.directions === path.directions, 'actual MoveNear common path output required')
                    if ((request.flags & 1) === 0) return this.#findNativePath(cap, draft, request, path.capacity)
                    // This server NPC Portal task omits the destination object, not
                    // the surrounding Wall edges. Search the actual complete route
                    // first; trim only a batch that reaches the retained Portal.
                    const complete = { ...request, flags: (request.flags & ~1) >>> 0 },
                      count = this.#findNativePath(cap, draft, complete, path.capacity)
                    request.partialCount = complete.partialCount
                    return sourceNpcPortalApproachCount(request.from, request.target, count, request.directions)
                  },
                  isPc: id => {
                    check(id === read.actorId, 'actual MoveNear source type required')
                    return this.#field(scope, o.actor, 0x14f, draft) === 15 ? 1 : 0
                  },
                  stopAction: () => stopAuthorityOriginalAttackAction(o.world, this, cap, draft),
                  replicatePath: () => fail('offline MoveNear cannot replicate through an unbound network service'),
                })
              else
                result = originalMoveTarget({
                  guard,
                  targetId: () => target.sourcePath,
                  location,
                  frameTarget: () => context.frame.targetTile,
                  path: () => path,
                  cleanupMotion: () => this.#continueMovement(token, read, scope, draft, o),
                  stackDepth: () => context.state.frames.length - 1,
                  frameField90: () => context.frame.word,
                  setFrameField90: (index, value) => {
                    check(
                      Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                      'actual MoveNear parent frame90 required',
                    )
                    context.state.frames[index]!.word = word(value)
                  },
                  slotFlags: () => read.slotFlags(),
                  setSlotFlags: value => read.setSlotFlags(value),
                  legacyNetworkFlags: () => {
                    check(this.#owners().legacyNetworkFlags === 0, 'actual offline moving-target policy required')
                    return 0
                  },
                })
              read.stageScratch(scratch)
              return result
            }
            if (name === 'planApproach') {
              check(
                read.context?.frame.goal === 79 &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual selected Goal79 Source target planning operands required',
              )
              const capture = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                image = this.#planningArtwork(capture, draft),
                context = read.context,
                target = read.target,
                scratch = structuredClone(read.readScratch()),
                path = scratch.path,
                known = (id: OriginalCombatObjectId) => {
                  check(id === read.actorId || id === read.targetId, 'actual approach actor/target required')
                  return id === read.actorId ? o.actor : target
                }
              const result = originalAttackPlanApproach({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                assertionFailed: (_address, _line, expression) => fail('native approach assertion: ' + expression),
                legacyNetworkFlags: () => {
                  check(this.#owners().legacyNetworkFlags === 0, 'actual original-offline path policy required')
                  return 0
                },
                clientPath: () => fail('client-owned original paths are unavailable on this authoritative server'),
                path: () => path,
                stackDepth: () => context.depth,
                targetFlags: id => this.#field(scope, known(id), 0x13, draft),
                frameRange: () => i32(context.frame.rangeData),
                location: id => scope.location(known(id)),
                initializePath: (path, from, to, source) => {
                  check(path === scratch.path && source === read.actorId, 'same actual common path bank required')
                  const maximum = initializeOriginalAttackPath(path, from, to)
                  read.stageScratch(scratch)
                  return maximum
                },
                setFrameTarget: to => {
                  context.frame.targetTile = freeze({ low: word(to.low), high: word(to.high) })
                },
                slotFlags: () => read.slotFlags(),
                preparePath: (request, mode) => {
                  check(
                    mode === 0 && request.directions === path.directions,
                    'actual common native425BF0 mode0 buffer required',
                  )
                  return this.#prepareNativePath(scope, capture, draft, request, mode)
                },
                findPath: request => {
                  check(request.directions === path.directions, 'actual common Native path output required')
                  return this.#findNativePath(capture, draft, request, path.capacity)
                },
                isPc: id => (this.#field(scope, known(id), 0x14f, draft) === 15 ? 1 : 0),
                stopAction: () => stopAuthorityOriginalAttackAction(o.world, this, capture, draft),
                replicatePath: () => fail('offline Source path cannot replicate through an unbound network service'),
                frameTarget: () => context.frame.targetTile,
              })
              read.stageScratch(scratch)
              return result
            }
            if (name === 'updateApproachTarget') {
              check(
                read.context?.frame.goal === 80 &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual Goal80 Source target maintenance required',
              )
              const context = read.context,
                target = read.target,
                scratch = structuredClone(read.readScratch())
              let selected: ItemEntity | null = null
              const result = originalAttackUpdateApproachTarget({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                path: () => scratch.path,
                frameTarget: () => context.frame.targetTile,
                location: id => {
                  check(id === read.actorId || id === read.targetId, 'foreign native maintenance LOCATION')
                  return scope.location(id === read.actorId ? o.actor : target)
                },
                continuation: (source, destination) => {
                  check(
                    source === read.actorId && destination === read.targetId,
                    'actual maintenance continuation pair required',
                  )
                  return this.#queryContinuation(scope, target, draft)
                },
                ray: (source, at) => {
                  check(source === read.actorId, 'actual maintenance ray source required')
                  const ray = this.#ray(target, at, draft)
                  return freeze({ difficulty: ray.value, blockerId: ray.objectId })
                },
                selectWeapon: source => {
                  check(source === read.actorId, 'actual maintenance weapon actor required')
                  selected = scope.worn(1004)
                  return selected?.sourcePath ?? null
                },
                weaponRange: (weapon, source) => {
                  check(
                    source === read.actorId && selected && weapon === selected.sourcePath,
                    'actual maintenance selected weapon required',
                  )
                  return this.#weaponRange(scope, selected, draft)
                },
                stackDepth: () => context.state.frames.length - 1,
                setFrameRange: (index, value) => {
                  check(
                    Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                    'actual ancestor frame range required',
                  )
                  context.state.frames[index]!.rangeData = i32(value)
                },
                cleanupMotion: () => this.#continueMovement(token, read, scope, draft, o),
                frameField90: () => context.frame.word,
                setFrameField90: (index, value) => {
                  check(
                    Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                    'actual parent frame90 required',
                  )
                  context.state.frames[index]!.word = word(value)
                },
                slotFlags: () => read.slotFlags(),
                setSlotFlags: value => read.setSlotFlags(value),
                legacyNetworkFlags: () => {
                  check(this.#owners().legacyNetworkFlags === 0, 'actual original-offline maintenance policy required')
                  return 0
                },
              })
              read.stageScratch(scratch)
              return result
            }
            if (name === 'classifyBlocker') return this.#classifyBlocker(read, scope, draft, o)
            if (name === 'sceneryContext') return this.#sceneryContext(read, scope, draft, o)
            if (name === 'approachSound') {
              check(read.context?.frame.goal === 79, 'actual selected Goal79 sound callback required')
              const context = read.context
              return originalAttackApproachSound({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                assertionFailed: (_address, _line, expression) =>
                  fail('native approach sound assertion: ' + expression),
                soundId: () => i32(context.frame.soundId),
                playSound: (id, repeat, source) => {
                  check(
                    id === context.frame.soundId && repeat === 1 && source === read.actorId,
                    'actual current-frame Source sound operands required',
                  )
                  // Original41B930 tests audio before LOCATION/volume/playback.
                  // This is the actual Server's immutable muted policy, not a Run
                  // owner, guessed sound handle or caller-supplied audio verdict.
                  check(
                    readAuthorityOriginalNativeSoundPolicy(o.world, this, draft) === 'server-muted-v1',
                    'reached native audio playback requires its actual operation owner',
                  )
                  return -1
                },
                stackDepth: () => context.state.frames.length - 1,
                setFrameSound: (index, id) => {
                  check(
                    Number.isInteger(index) && index >= 0 && index < context.state.frames.length && id === -1,
                    'actual active frame sound write required',
                  )
                  context.state.frames[index]!.soundId = id
                },
              })
            }
            if (name === 'nearTarget' && (read.context?.frame.goal === 38 || read.context?.frame.goal === 8)) {
              const context = read.context,
                handle = context.frame.target,
                target = apply(referenceResolve, o.references, [handle])?.entity
              check(
                ((context.frame.goal === 38 && context.state.currentState === 1) ||
                  (context.frame.goal === 8 && context.state.currentState === 0)) &&
                  target?.base.type === 'Portal',
                'actual selected UseObject/MoveNear near-target Portal required',
              )
              const cap = apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                operands = readAuthorityOriginalNativePortalOperands(o.world, this, token, draft),
                from = scope.location(o.actor),
                to = operands.location
              operands.review()
              const result = originalAttackNearTarget({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => target.sourcePath,
                rangeData: () => i32(context.frame.rangeData),
                location: id => {
                  check(id === read.actorId || id === target.sourcePath, 'foreign UseObject LOCATION')
                  return id === read.actorId ? from : to
                },
                distance: (a, b) => {
                  const dx = BigInt(a.low) - BigInt(b.low),
                    dy = BigInt(a.high) - BigInt(b.high),
                    x = dx < 0n ? -dx : dx,
                    y = dy < 0n ? -dy : dy
                  return x > y ? x : y
                },
                rotation: (a, b, id) => {
                  check(id === target.sourcePath, 'actual UseObject direction target required')
                  return originalSpellRotationBetween(a, b)
                },
                collision: (id, a, b, direction) => {
                  check(id === read.actorId, 'actual UseObject mover required')
                  return this.#nearCollision(scope, cap, draft, target, a, b, direction, read)
                },
                assertionFailed: (_address, _line, expression) =>
                  fail('native UseObject approach assertion: ' + expression),
              })
              operands.review()
              return result
            }
            if (name === 'nearTarget') {
              check(
                read.context &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual selected Source approach operand required',
              )
              const target = read.target,
                context = read.context
              return originalAttackNearTarget({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                rangeData: () => i32(context.frame.rangeData),
                location: id => {
                  check(id === read.actorId || id === read.targetId, 'foreign native approach LOCATION')
                  return scope.location(id === read.actorId ? o.actor : target)
                },
                distance: (from, to) => {
                  const x = BigInt(from.low) - BigInt(to.low),
                    y = BigInt(from.high) - BigInt(to.high),
                    ax = x < 0n ? -x : x,
                    ay = y < 0n ? -y : y
                  return ax > ay ? ax : ay
                },
                //4B8D50 consumes only the two packed LOCATIONs; the recovered
                // caller's extra target words are not offset/actor parameters.
                rotation: (from, to, id) => {
                  check(id === read.targetId, 'actual selected direction target required')
                  return originalSpellRotationBetween(from, to)
                },
                collision: (id, from, to, rotation) => {
                  check(id === read.actorId, 'actual selected near-target mover required')
                  return this.#nearCollision(
                    scope,
                    apply(nativePlanningActive, this, [draft]) as AuthorityOriginalAttackPlanningCapture,
                    draft,
                    target,
                    from,
                    to,
                    rotation,
                  )
                },
                assertionFailed: (_address, _line, expression) => fail('native approach assertion: ' + expression),
              })
            }
            if (name === 'continuation' || name === 'inAttackRange') {
              check(
                read.context &&
                  read.target &&
                  read.target === scope.target() &&
                  read.targetId === read.target.sourcePath,
                'actual selected Source continuation/range operand required',
              )
              const target = read.target,
                known = new Map<string, AuthorityEntity>([
                  [read.actorId, o.actor],
                  [read.targetId, target],
                ])
              const entity = (id: OriginalCombatObjectId) => {
                  check(id !== null && known.has(id), 'foreign native continuation/range object')
                  return known.get(id)!
                },
                field = (id: OriginalCombatObjectId, key: number) => this.#field(scope, entity(id), key, draft),
                location = (id: OriginalCombatObjectId) => scope.location(entity(id)),
                obstruction = (id: OriginalCombatObjectId, at: Readonly<{ low: number; high: number }>) => {
                  check(entity(id) === o.actor, 'foreign native ray source')
                  return this.#ray(target, at, draft)
                }
              if (name === 'continuation')
                return originalAttackContinuation({
                  guard: body => draft.guard(body),
                  sourceId: () => read.actorId,
                  targetId: () => read.targetId,
                  queryContinuation: (sourceId, targetId) => (
                    check(
                      sourceId === read.actorId && targetId === read.targetId,
                      'actual root continuation pair required',
                    ),
                    this.#queryContinuation(scope, target, draft)
                  ),
                  turnBased: () => {
                    check(this.#owners().realtime === true, 'actual realtime continuation policy required')
                    return 0
                  },
                  endTurn: () => fail('reached native end-turn requires its Source combat owner'),
                })
              return admitOriginalAttackRange(read.actorId, read.targetId, {
                guard: body => draft.guard(body),
                intField: field,
                location,
                selectWeapon: id => {
                  check(entity(id) === o.actor, 'foreign native selected weapon actor')
                  const item = scope.worn(1004)
                  if (item) known.set(item.sourcePath, item)
                  return item?.sourcePath ?? null
                },
                weaponRange: (id, sourceId) => {
                  check(entity(sourceId) === o.actor, 'foreign native range actor')
                  return this.#weaponRange(scope, entity(id) as ItemEntity, draft)
                },
                distance: (a, b) => {
                  const x = BigInt(a.low) - BigInt(b.low),
                    y = BigInt(a.high) - BigInt(b.high),
                    ax = x < 0n ? -x : x,
                    ay = y < 0n ? -y : y
                  return ax > ay ? ax : ay
                },
                obstruction,
                assertion: (_address, _line, role) => fail('native range assertion: ' + role),
                debugBreak: () => fail('native range debug break'),
              })
            }
            fail('reached Source attack callback ' + name + ' requires its complete native operation owner')
          },
          token,
          false,
          false,
          recipient,
        ),
      ),
    )
  }
  /** Component of a Source restore, not a public save loader. Physical
   * placement, References and Resources are supplied by their genuine outer
   * participants; saved words never grant a Source writer or allocation. */
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    image: unknown,
    placement: PreparedPartyPlacement,
    motionContent: OriginalSourceAttackMotionContent,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#busy &&
        this.#active === 0 &&
        !this.#frameWork &&
        !this.#crossingWork &&
        !this.#planningCursor &&
        apply(planningSize, this.#planningCaps, []) === 0,
      'quiescent Native actor required for restore',
    )
    const token = freeze({})
    this.#restoreReservation = token
    try {
      const o = this.#options,
        before = this.#state,
        stamp = this.#allocation
      check(o && before && stamp, 'Native restore owner retired')
      const enginePhase = Object.getOwnPropertyDescriptor(o.engine, 'phase'),
        engineDisposed = Object.getOwnPropertyDescriptor(o.engine, 'disposed')
      check(
        enginePhase &&
          Object.hasOwn(enginePhase, 'value') &&
          enginePhase.value === 'idle' &&
          engineDisposed &&
          Object.hasOwn(engineDisposed, 'value') &&
          engineDisposed.value === false,
        'Native restoration requires the actual idle engine',
      )
      assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
      const expected = readAuthorityOriginalSourceAttackRestoreOwners(o.world, this),
        r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      check(
        r.mode === 'restore' &&
          r.references === o.references &&
          r.beforeRegistry === o.manager.entities &&
          r.beforeResourceEpoch !== r.resourceEpoch,
        'Native restore requires the actual new Resource generation',
      )
      assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
      // Authenticate private World/Input/Native roles before Source suppliers.
      const actual = readAuthorityOriginalSourceAttackNativeOwners(o.world, this)
      for (const key of [
        'manager',
        'map',
        'player',
        'scripts',
        'resources',
        'references',
        'ownership',
        'catalog',
      ] as const)
        check(actual[key] === o[key], 'Native restore Source tuple changed')
      assertAuthorityOriginalSourceAttackInputBindings(o.inputs, o.world)
      const saved = readOriginalNativeCombatCheckpoint(image)
      check(
        saved.sourceActorId === o.actor.sourcePath && saved.playerId === o.player.sourcePath,
        'Native restore actor identities differ',
      )
      const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
          r.allocations,
          o.references,
          o.manager,
          r.registry,
          o.actor,
          'before',
          r.registration,
        ),
        savedReference = saved.references.find(row => row.id === saved.sourceActorId),
        beforeHandle = apply(referenceHandle, o.references, [o.actor]) as Readonly<{ low: number; high: number }> | null
      check(
        selected?.actor === o.actor &&
          selected.row.active &&
          savedReference &&
          beforeHandle &&
          selected.row.handle.low === savedReference.handle.low &&
          selected.row.handle.high === savedReference.handle.high,
        'Native restore requires its active genuine saved Reference',
      )
      // Resolve the word against actual sealed ART bytes, never saved ECS data.
      readBoundOriginalSourceAttackMotionClip(motionContent, o.world, o.inputs, saved.actorWords.currentAid)
      const work: ActorRestore = {
        token,
        generation,
        expected,
        options: o,
        placement,
        motionContent,
        before,
        after: saved.actorWords,
        beforeRegistry: r.beforeRegistry,
        registry: r.registry,
        beforeHandle: freeze({ ...beforeHandle }),
        afterHandle: freeze({ ...selected.row.handle }),
        beforeEpoch: r.beforeResourceEpoch,
        afterEpoch: r.resourceEpoch,
        phase: 'prepared',
      }
      check(this.#restorePlacement(work) === 'prepared', 'Native restore requires prepared physical placement')
      assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
      check(
        this.#restoreReservation === token &&
          !this.#restore &&
          !this.#pending &&
          this.#options === o &&
          this.#state === before &&
          this.#allocation === stamp,
        'Native actor changed during restore preparation',
      )
      this.#restore = work
    } finally {
      if (this.#restoreReservation === token) this.#restoreReservation = null
    }
    const owner = new NativeWeakRef(this),
      step = (operation: NativeRestoreOperation) => {
        const value = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined
        check(value, 'Native restore owner expired')
        value.#restoreStep(token, operation)
      }
    return freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      rollbackComplete: () => step('rollbackComplete'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #restorePlacement(work: ActorRestore): ReturnType<typeof readAuthorityPartyPlacementPhysical>['phase'] {
    const value = readAuthorityPartyPlacementPhysical(work.placement),
      o = work.options
    let selected: (typeof value.rows)[number] | undefined
    for (const row of value.rows)
      if (row.entity === o.actor) {
        check(!selected, 'duplicate Native physical restore row')
        selected = row
      }
    check(
      selected &&
        selected.source === o.map &&
        selected.destination === o.map &&
        selected.origin[0] === work.before.location.high &&
        selected.origin[1] === work.before.location.low &&
        selected.position[0] === work.after.location.high &&
        selected.position[1] === work.after.location.low,
      'Native restore lost its actual physical placement',
    )
    return value.phase
  }
  /** Metadata-only physical prefix for Source readers during outer apply/undo.
   * Logical actor words and actual placement deliberately have separate phases. */
  restorePhysicalPose(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
  ): AuthorityOriginalAttackNativeActorState | null {
    const o = this.#options
    check(o && o.world === world && o.actor === actor, 'foreign Native restore pose operands')
    const work = this.#restore
    if (!work) return null
    check(
      work.options === o && this.#state === (work.phase === 'applied' ? work.after : work.before),
      'Native restore pose prefix changed',
    )
    const phase = this.#restorePlacement(work)
    check(phase !== 'failed', 'Native restore physical placement failed')
    return phase === 'applied' ? work.after : work.before
  }
  #restoreStep(token: object, operation: NativeRestoreOperation): void {
    check(!this.#restoreTransitioning && !this.#restoreReservation, 'Native restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      const w = this.#restore
      if (!w) {
        check(operation === 'discard' && this.#retiredRestores.has(token), 'Native restore expired')
        return
      }
      check(w.token === token && this.#options === w.options, 'foreign Native restore')
      const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
          const o = w.options,
            r = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase),
            after = phase === 'installed' || phase === 'publication',
            physical = this.#restorePlacement(w)
          check(
            r.mode === 'restore' &&
              r.references === o.references &&
              r.beforeRegistry === w.beforeRegistry &&
              r.registry === w.registry &&
              r.beforeResourceEpoch === w.beforeEpoch &&
              r.resourceEpoch === w.afterEpoch,
            'Native restore generation changed',
          )
          check(
            after ? physical === 'applied' : phase === 'before' ? physical === 'prepared' : physical === 'rolled-back',
            'Native restore physical phase differs',
          )
          if (phase === 'before' || phase === 'installed') {
            const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
              r.allocations,
              o.references,
              o.manager,
              r.registry,
              o.actor,
              phase,
              r.registration,
            )
            check(
              row?.actor === o.actor &&
                row.row.active &&
                row.row.handle.low === w.afterHandle.low &&
                row.row.handle.high === w.afterHandle.high,
              'Native restore candidate Reference changed',
            )
          } else {
            const handle = after ? w.afterHandle : w.beforeHandle,
              row = apply(referenceResolve, o.references, [handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>
            check(row?.entity === o.actor, 'Native restore installed Reference changed')
          }
          const stamp = this.#allocation
          check(stamp, 'Native restore allocation retired')
          assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
          if (operation === 'preflightApply' || operation === 'apply' || operation === 'publish')
            assertOriginalSourceAttackMotionContentPlanningMetadata(w.motionContent, o.world, o.inputs)
          assertAuthorityOriginalSourceAttackNativeMetadata(o.world, this)
          check(
            this.#restore === w &&
              this.#options === o &&
              this.#state === (w.phase === 'applied' ? w.after : w.before) &&
              !this.#pending &&
              !this.#busy &&
              this.#active === 0 &&
              apply(planningSize, this.#planningCaps, []) === 0,
            'Native restore private prefix changed',
          )
        },
        release = () => {
          this.#retiredRestores.add(token)
          this.#restore = null
        }
      if (operation === 'preflightApply') {
        check(w.phase === 'prepared', 'Native restore apply replay')
        review('before')
        return
      }
      if (operation === 'apply') {
        check(w.phase === 'prepared', 'Native restore apply replay')
        review('installed')
        this.#state = w.after
        w.phase = 'applied'
        return
      }
      if (operation === 'preflightRollback') {
        check(w.phase !== 'undone', 'Native restore undo replay')
        if (w.phase === 'applied') review('installed')
        return
      }
      if (operation === 'rollback') {
        check(w.phase !== 'undone', 'Native restore undo replay')
        if (w.phase === 'applied') review('installed')
        this.#state = w.before
        w.phase = 'undone'
        return
      }
      if (operation === 'rollbackComplete') {
        check(w.phase === 'undone', 'Native restore outer undo required')
        review('rollback-complete')
        release()
        return
      }
      if (operation === 'publish') {
        check(w.phase === 'applied', 'Native restore publication before apply')
        review('publication')
        release()
        return
      }
      if (w.phase === 'undone') return // Keep reservation until the physical outer undo completes.
      check(w.phase === 'prepared', 'undo Native restore before discard')
      // No logical Native words were installed. The outer host may already
      // have installed physical placement/Resources before a derived failure;
      // release this unused reservation without reading those changing owners.
      check(
        this.#state === w.before &&
          !this.#pending &&
          !this.#busy &&
          this.#active === 0 &&
          apply(planningSize, this.#planningCaps, []) === 0,
        'prepared Native restore prefix changed',
      )
      release()
    } finally {
      this.#restoreTransitioning = false
    }
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedScriptParticipant | undefined {
    check(
      !this.#restore && !this.#restoreReservation && !this.#restoreTransitioning,
      'Native actor is reserved for restore',
    )
    const o = this.#options
    check(o, 'Native actor owner retired')
    assertScriptFinalizingDraft(o.engine, draft)
    const w = this.#pending
    if (!w) return undefined
    check(
      w.draft === draft && !this.#busy && this.#active === 0,
      'finish the actual Native operation before finalizing actor state',
    )
    this.#reviewWork(w, 'preparing', true)
    check(w.after !== w.before && w.after.revision === w.before.revision + 1, 'real Native actor write required')
    w.phase = 'sealed'
    return AuthorityOriginalAttackNative.#prepared(new NativeWeakRef(this), new NativeWeakRef(w))
  }
  #actorReceipt(
    w: ActorWork,
    name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    if (name === 'discard') {
      if (this.#pending === w) this.#releaseWork(w, false)
      return
    }
    if (name === 'publish') {
      check(this.#pending === w && w.phase === 'applied', 'Native actor publication replay')
      this.#releaseWork(w, true)
      return
    }
    if (name === 'preflightApply' || name === 'apply') {
      this.#reviewWork(w, 'sealed', true)
      if (name === 'apply') {
        check(w.guardApplied, 'actual enlisted Native actor guard required')
        this.#state = w.after
        w.phase = 'applied'
      }
      return
    }
    check(w.phase === 'sealed' || w.phase === 'applied', 'Native actor undo replay')
    this.#reviewWork(w, w.phase)
    if (name === 'rollback') {
      this.#state = w.before
      w.phase = 'undone'
    }
  }
  static #prepared(owner: WeakRef<AuthorityOriginalAttackNative>, work: WeakRef<ActorWork>): PreparedScriptParticipant {
    let retired = false
    const call = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (retired) {
        check(name === 'discard', 'Native actor receipt was already retired')
        return
      }
      const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined,
        w = apply(nativeDeref, work, []) as ActorWork | undefined
      if (name === 'discard' && (!self || !w)) {
        retired = true
        return
      }
      check(self && w, 'Native actor receipt owner or work expired')
      self.#actorReceipt(w, name)
      if (name === 'publish' || name === 'discard') retired = true
    }
    return freeze({
      rollbackBarrier: true,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  assertCanDispose(): void {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        this.#active >= 0 &&
        !this.#pending &&
        (this.#active > 0 || apply(planningSize, this.#planningCaps, []) === 0),
      'finish or discard the reversible Native actor/read receipts before disposal',
    )
  }
  dispose(): void {
    if (!this.#options) return
    apply(nativeCanDispose, this, [])
    const inputs = this.#options.inputs,
      manager = this.#options.manager,
      stamp = this.#allocation
    this.#options = null
    this.#state = null
    this.#allocation = null
    this.#portalDecisions = freeze([])
    if (stamp) disposeManagerSpatialAllocation(manager, stamp)
    if (this.#active) this.#retiring = inputs
    else inputs.dispose()
  }
}
type NativeRestoreOperation =
  'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'rollbackComplete' | 'publish' | 'discard'
const nativeBindings = AuthorityOriginalAttackNative.prototype.readBindings,
  nativeState = AuthorityOriginalAttackNative.prototype.readActorState,
  nativePeek = AuthorityOriginalAttackNative.prototype.peekActorState,
  nativeRequest = AuthorityOriginalAttackNative.prototype.request,
  nativeExecute = AuthorityOriginalAttackNative.prototype.execute,
  nativeFinalize = AuthorityOriginalAttackNative.prototype.prepareFinalizedWorld,
  nativeCanDispose = AuthorityOriginalAttackNative.prototype.assertCanDispose,
  nativeDispose = AuthorityOriginalAttackNative.prototype.dispose
const nativeRestore = AuthorityOriginalAttackNative.prototype.prepareRestoreBinding,
  nativeRestorePose = AuthorityOriginalAttackNative.prototype.restorePhysicalPose
export function prepareAuthorityOriginalAttackNativeRestore(
  owner: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['prepareRestoreBinding']>
): PreparedAuthorityOriginalSourceBinding {
  return apply(nativeRestore, owner, args)
}
export function readAuthorityOriginalAttackNativeRestorePhysicalPose(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalAttackNativeActorState | null {
  return apply(nativeRestorePose, owner, [world, actor])
}
export function readAuthorityOriginalAttackNativeBindings(
  owner: AuthorityOriginalAttackNative,
): AuthorityOriginalAttackNativeBindings {
  return apply(nativeBindings, owner, [])
}
const nativePortalHistory = AuthorityOriginalAttackNative.prototype.portalDecisionHistory
export function readAuthorityOriginalNativePortalDecisions(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
): readonly OriginalNativePortalDecision[] {
  return apply(nativePortalHistory, owner, [world])
}
export function readAuthorityOriginalAttackNativeActorState(
  owner: AuthorityOriginalAttackNative,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativeState, owner, [actor, draft])
}
export function requestAuthorityOriginalAttackNative(
  owner: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackRequest,
  draft: ScriptTransactionDraft,
): number {
  return apply(nativeRequest, owner, [token, draft])
}
export function executeAuthorityOriginalAttackNative(
  owner: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  name: AuthorityOriginalAttackPort,
  draft: ScriptTransactionDraft,
): number | void {
  return apply(nativeExecute, owner, [token, name, draft])
}
export function prepareAuthorityOriginalAttackNativeFinalizedWorld(
  owner: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedScriptParticipant | undefined {
  return apply(nativeFinalize, owner, [draft])
}
export function assertAuthorityOriginalAttackNativeCanDispose(owner: AuthorityOriginalAttackNative): void {
  apply(nativeCanDispose, owner, [])
}
export function disposeAuthorityOriginalAttackNative(owner: AuthorityOriginalAttackNative): void {
  apply(nativeDispose, owner, [])
}

export function peekAuthorityOriginalAttackNativeActorState(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativePeek, owner, [world, actor, draft])
}

const nativeMutation = AuthorityOriginalAttackNative.prototype.currentMutation
/** Only the actual in-progress private writer owns this immutable transition.
 * It expires before the writer returns; returned DATA is never a setter grant. */
export function readAuthorityOriginalAttackNativeCurrentMutation(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeMutation, owner, [world, token, draft])
}

const nativeRecipientStatus = AuthorityOriginalAttackNative.prototype.stageRecipientStatus,
  nativeRecipientStatusMutation = AuthorityOriginalAttackNative.prototype.recipientStatusMutation
export function stageAuthorityOriginalNpcRecipientStatus(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRecipientStatus, native, [world, draft])
}
export function readAuthorityOriginalNpcRecipientStatusMutation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeRecipientStatusMutation, native, [world, draft])
}

type PlanningArtworkRoutes = Pick<
  typeof import('./AuthorityOriginalCurrentAid'),
  | 'captureAuthorityOriginalCurrentAidAttackPlanningState'
  | 'assertAuthorityOriginalCurrentAidAttackPlanningState'
  | 'assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo'
>
let artworkRoutes: Readonly<PlanningArtworkRoutes> | undefined
function planningArtworkRoutes(): Readonly<PlanningArtworkRoutes> {
  if (!artworkRoutes) {
    const m = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    artworkRoutes = freeze({
      captureAuthorityOriginalCurrentAidAttackPlanningState: m.captureAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningState: m.assertAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo:
        m.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
    })
  }
  return artworkRoutes
}
const nativePlanningState = AuthorityOriginalAttackNative.prototype.planningActorState,
  nativePlanningStateAssert = AuthorityOriginalAttackNative.prototype.assertPlanningActorState
export function readAuthorityOriginalAttackNativePlanningActorState(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativePlanningState, owner, [cap, draft])
}
export function assertAuthorityOriginalAttackNativePlanningActorState(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  state: AuthorityOriginalAttackNativeActorState,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativePlanningStateAssert, owner, [cap, state, draft, phase])
}
const nativePlanningActive = AuthorityOriginalAttackNative.prototype.activePlanning,
  nativePlanningAssert = AuthorityOriginalAttackNative.prototype.assertPlanningData,
  nativePlanningActor = AuthorityOriginalAttackNative.prototype.planningActorTerms,
  nativePlanningEquipment = AuthorityOriginalAttackNative.prototype.planningEquipmentTerms,
  nativePlanningDiagnostics = AuthorityOriginalAttackNative.prototype.planningDiagnostics
export function readAuthorityOriginalAttackNativeActivePlanning(
  owner: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlanningCapture {
  return apply(nativePlanningActive, owner, [draft])
}
export function assertAuthorityOriginalAttackNativePlanningData(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativePlanningAssert, owner, [cap, draft, phase])
}
export function readAuthorityOriginalAttackNativePlanningActorTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningActorTerms']> {
  return apply(nativePlanningActor, owner, [cap, draft])
}
const nativePlanningMovementTerms = AuthorityOriginalAttackNative.prototype.planningMovementTerms
export function readAuthorityOriginalAttackNativePlanningMovementTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningMovementTerms']> {
  return apply(nativePlanningMovementTerms, owner, [cap, draft])
}
const nativePlanningEquipmentSet = AuthorityOriginalAttackNative.prototype.planningEquipmentSetTerms
export function readAuthorityOriginalAttackNativePlanningEquipmentSetTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningEquipmentSetTerms']> {
  return apply(nativePlanningEquipmentSet, owner, [cap, draft])
}
export function readAuthorityOriginalAttackNativePlanningEquipmentTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  slot: AuthorityOriginalSourceAttackWornSlot,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningEquipmentTerms']> {
  return apply(nativePlanningEquipment, owner, [cap, slot, draft])
}
export function readAuthorityOriginalAttackNativePlanningDiagnostics(
  owner: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalAttackNative['planningDiagnostics']> {
  return apply(nativePlanningDiagnostics, owner, [])
}

let plannerCapture:
  | typeof import('./AuthorityOriginalAttackPlannerInputs')['captureAuthorityOriginalAttackPlannerInputs']
  | undefined
function planningInputCapture(): NonNullable<typeof plannerCapture> {
  plannerCapture ??= (
    require('./AuthorityOriginalAttackPlannerInputs') as typeof import('./AuthorityOriginalAttackPlannerInputs')
  ).captureAuthorityOriginalAttackPlannerInputs
  return plannerCapture
}

const nativeWorldServices = AuthorityOriginalAttackNative.prototype.planningWorldServices
export function readAuthorityOriginalAttackNativePlanningWorldServices(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningWorldServices']> {
  return apply(nativeWorldServices, owner, [capture, draft])
}

const nativeAssertWorldServices = AuthorityOriginalAttackNative.prototype.assertPlanningWorldServices
export function assertAuthorityOriginalAttackNativePlanningWorldServices(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativeAssertWorldServices, owner, [capture, draft, phase])
}

const nativeGroundPhase = AuthorityOriginalAttackNative.prototype.planningGroundPhase
export function readAuthorityOriginalAttackNativePlanningGroundPhase(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  state: AuthorityOriginalAttackNativeActorState,
): 'pre-motion' | 'outer-undo' {
  return apply(nativeGroundPhase, owner, [capture, draft, state])
}

const nativeSceneryPolicy = AuthorityOriginalAttackNative.prototype.assertPlanningSceneryGoalPolicy
export function assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativeSceneryPolicy, owner, [capture, draft, phase])
}

let nativeSceneImageFactory:
  | typeof import('./AuthorityOriginalNpcPlanningImage').captureAuthorityOriginalAttackPlanningImage
  | undefined
function planningSceneImageFactory(): NonNullable<typeof nativeSceneImageFactory> {
  nativeSceneImageFactory ??= (
    require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
  ).captureAuthorityOriginalAttackPlanningImage
  return nativeSceneImageFactory
}
const nativeWorldImage = AuthorityOriginalAttackNative.prototype.planningWorldImage
export function readAuthorityOriginalAttackNativePlanningWorldImage(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return apply(nativeWorldImage, owner, [capture, draft])
}

type NativeSceneryRoutes = Pick<
  typeof import('./AuthorityOriginalNpcPlanningImage'),
  | 'assertAuthorityOriginalAttackRayImage'
  | 'queryAuthorityOriginalAttackRayGround'
  | 'captureAuthorityOriginalAttackNextTilePlanningImage'
  | 'queryAuthorityOriginalAttackNextTileGround'
  | 'readAuthorityOriginalAttackRayFact'
  | 'assertAuthorityOriginalAttackSceneryImage'
  | 'queryAuthorityOriginalAttackSceneryGround'
  | 'readAuthorityOriginalAttackSceneryFact'
  | 'stepAuthorityOriginalAttackSceneryLocation'
  | 'captureAuthorityOriginalAttackSceneryPlanningImage'
  | 'captureAuthorityOriginalAttackMovementPlanningImage'
  | 'captureAuthorityOriginalAttackCollisionPlanningImage'
  | 'queryAuthorityOriginalAttackCollisionGround'
  | 'readAuthorityOriginalAttackCollisionFact'
  | 'readAuthorityOriginalAttackMovementLife'
  | 'readAuthorityOriginalAttackPortalPermission'
  | 'readAuthorityOriginalAttackPortalUse'
>
let nativeSceneryRoutes: Readonly<NativeSceneryRoutes> | undefined
function planningSceneryRoutes(): Readonly<NativeSceneryRoutes> {
  if (!nativeSceneryRoutes) {
    const m = require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
    nativeSceneryRoutes = freeze({
      assertAuthorityOriginalAttackRayImage: m.assertAuthorityOriginalAttackRayImage,
      queryAuthorityOriginalAttackRayGround: m.queryAuthorityOriginalAttackRayGround,
      captureAuthorityOriginalAttackNextTilePlanningImage: m.captureAuthorityOriginalAttackNextTilePlanningImage,
      queryAuthorityOriginalAttackNextTileGround: m.queryAuthorityOriginalAttackNextTileGround,
      readAuthorityOriginalAttackRayFact: m.readAuthorityOriginalAttackRayFact,
      captureAuthorityOriginalAttackMovementPlanningImage: m.captureAuthorityOriginalAttackMovementPlanningImage,
      captureAuthorityOriginalAttackCollisionPlanningImage: m.captureAuthorityOriginalAttackCollisionPlanningImage,
      queryAuthorityOriginalAttackCollisionGround: m.queryAuthorityOriginalAttackCollisionGround,
      readAuthorityOriginalAttackCollisionFact: m.readAuthorityOriginalAttackCollisionFact,
      readAuthorityOriginalAttackMovementLife: m.readAuthorityOriginalAttackMovementLife,
      readAuthorityOriginalAttackPortalPermission: m.readAuthorityOriginalAttackPortalPermission,
      readAuthorityOriginalAttackPortalUse: m.readAuthorityOriginalAttackPortalUse,
      captureAuthorityOriginalAttackSceneryPlanningImage: m.captureAuthorityOriginalAttackSceneryPlanningImage,
      assertAuthorityOriginalAttackSceneryImage: m.assertAuthorityOriginalAttackSceneryImage,
      queryAuthorityOriginalAttackSceneryGround: m.queryAuthorityOriginalAttackSceneryGround,
      readAuthorityOriginalAttackSceneryFact: m.readAuthorityOriginalAttackSceneryFact,
      stepAuthorityOriginalAttackSceneryLocation: m.stepAuthorityOriginalAttackSceneryLocation,
    })
  }
  return nativeSceneryRoutes
}

const nativeFramePresentationClaim = AuthorityOriginalAttackNative.prototype.framePresentationClaim
export function readAuthorityOriginalAttackNativeFramePresentationClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativeFramePresentationClaim, native, [world, token, draft])
}

const nativeCrossingClaim = AuthorityOriginalAttackNative.prototype.crossingClaim,
  nativeCrossingPlanningClaim = AuthorityOriginalAttackNative.prototype.crossingPlanningClaim
export function readAuthorityOriginalAttackNativeCrossingClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalAttackNativeCrossingClaim {
  return apply(nativeCrossingClaim, native, [world, token, draft, phase])
}
export function readAuthorityOriginalAttackNativeCrossingPlanningClaim(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh' = 'check',
): AuthorityOriginalAttackNativeCrossingClaim {
  return apply(nativeCrossingPlanningClaim, native, [capture, draft, phase])
}

const nativeReleaseReading = AuthorityOriginalAttackNative.prototype.releaseReading
export function readAuthorityOriginalAttackNativeReleaseReading(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): object | null {
  return apply(nativeReleaseReading, native, [world, draft])
}

const nativeFinalizedReleaseReading = AuthorityOriginalAttackNative.prototype.finalizedReleaseReading
export function readAuthorityOriginalAttackNativeFinalizedRelease(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): object {
  return apply(nativeFinalizedReleaseReading, native, [world, draft])
}

const nativeProjectileGroundRewind = AuthorityOriginalAttackNative.prototype.bindProjectileGroundRewind
export function bindAuthorityOriginalAttackNativeProjectileGroundRewind(
  native: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['bindProjectileGroundRewind']>
): void {
  apply(nativeProjectileGroundRewind, native, args)
}

const nativeProjectileStartRecipient = AuthorityOriginalAttackNative.prototype.projectileStartRecipient
export function readAuthorityOriginalAttackNativeProjectileRecipient(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  request: Readonly<OriginalProjectileStart>,
  draft: ScriptTransactionDraft,
): AuthorityEntity {
  return apply(nativeProjectileStartRecipient, native, [world, token, request, draft])
}

const nativeRunningFatigueClaim = AuthorityOriginalAttackNative.prototype.runningFatigueClaim
export function readAuthorityOriginalAttackNativeRunningFatigueClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['runningFatigueClaim']> {
  return apply(nativeRunningFatigueClaim, native, [world, token, draft])
}
const nativeReleaseNotificationClaim = AuthorityOriginalAttackNative.prototype.releaseNotificationClaim
export function readAuthorityOriginalNativeReleaseNotification(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['releaseNotificationClaim']> {
  return apply(nativeReleaseNotificationClaim, native, [world, token, draft])
}
const nativeMeleeOperationClaim = AuthorityOriginalAttackNative.prototype.meleeOperationClaim
export function readAuthorityOriginalNativeMeleeOperation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['meleeOperationClaim']> {
  return apply(nativeMeleeOperationClaim, native, [world, token, draft])
}
const nativeMeleeCritical = AuthorityOriginalAttackNative.prototype.resolveMeleeCritical,
  nativeMeleeField = AuthorityOriginalAttackNative.prototype.meleeField
export function resolveAuthorityOriginalNativeMeleeCritical(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  return apply(nativeMeleeCritical, native, [world, token, draft])
}
export function readAuthorityOriginalNativeMeleeField(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
  field: number,
): number {
  return apply(nativeMeleeField, native, [world, token, draft, actor, field])
}
const nativeReleaseDiagnostic = AuthorityOriginalAttackNative.prototype.lastReleaseDiagnostic
export function readAuthorityOriginalNativeAttackDiagnostic(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): ReturnType<AuthorityOriginalAttackNative['lastReleaseDiagnostic']> {
  return apply(nativeReleaseDiagnostic, native, [world, actor])
}

const nativePlanningOrigin = AuthorityOriginalAttackNative.prototype.planningOrigin
export function readAuthorityOriginalAttackNativePlanningOrigin(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 'callback' | 'request' {
  return apply(nativePlanningOrigin, native, [capture, draft])
}

const nativeRequestGroundRewind = AuthorityOriginalAttackNative.prototype.bindRequestPlanningGroundRewind
const nativePcDeathGroundRewind = AuthorityOriginalAttackNative.prototype.bindPcDeathPlanningGroundRewind
export function bindAuthorityOriginalPcDeathPlanningGroundRewind(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativePcDeathGroundRewind, native, [world, draft])
}
export function bindAuthorityOriginalAttackRequestPlanningGroundRewind(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRequestGroundRewind, native, [world, draft])
}

const nativeRecipientCombatStage = AuthorityOriginalAttackNative.prototype.stageRecipientCombat,
  nativeRecipientCombatRead = AuthorityOriginalAttackNative.prototype.recipientCombatMutation
export function stageAuthorityOriginalNpcRecipientCombat(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRecipientCombatStage, native, [world, draft])
}
export function readAuthorityOriginalNpcRecipientCombatMutation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeRecipientCombatRead, native, [world, draft])
}

const nativeFleeResetStage = AuthorityOriginalAttackNative.prototype.stageFleeReset
export function stageAuthorityOriginalNativeFleeReset(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeFleeResetStage, native, [world, token, draft])
}

const nativePortalUsePlanning = AuthorityOriginalAttackNative.prototype.assertPortalUsePlanning
export function assertAuthorityOriginalAttackPortalUsePlanning(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  portal: AuthorityEntity,
): void {
  apply(nativePortalUsePlanning, owner, [cap, draft, portal])
}

const nativePcPlanningPeerAssert = AuthorityOriginalAttackNative.prototype.assertPcPlanningPeer
export function assertAuthorityOriginalPcPlanningPeer(
  owner: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['assertPcPlanningPeer']>
): void {
  apply(nativePcPlanningPeerAssert, owner, args)
}
