import { readAuthorityOriginalPcKnockdownFrame } from './AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import { readAuthorityOriginalPcStrikeFrame } from './AuthorityOriginalCurrentAid'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  advanceOriginalLocomotionFrame,
  createOriginalLocomotionState,
  finishOriginalLocomotion,
  originalLocomotionPose,
  startOriginalLocomotion,
  stopOriginalLocomotion,
  validateOriginalLocomotionProfile,
  type OriginalLocomotionProfile,
  type OriginalLocomotionState,
  type OriginalPoint,
  type OriginalDirection,
  type OriginalSourcePose,
} from '../../shared/ai/OriginalLocomotion'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import { createPcMotionBenchmarkStore, type PcMotionStateStore } from './AuthorityPcMotionState'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceRevision,
  readAuthorityResourceOriginalPcDeath,
  assertAuthorityResourceOriginalPcDyingVetoReading,
} from './AuthorityResources'
import {
  captureAuthorityResourcePlanningLife,
  reviewAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
  type AuthorityResourcePlanningLifeProof,
} from './AuthorityResources'
import AuthorityRuntimeReferences, { readAuthorityRuntimeReferenceCandidateMember } from './AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalPcStandFrame,
  readAuthorityOriginalPcStunFrame,
  readAuthorityOriginalPcDeathFrame,
  peekAuthorityOriginalCurrentAid,
  readOriginalPcCurrentAidSnapshot,
  readAuthorityOriginalPcAidMap,
  prepareAuthorityOriginalPcAidPlacement,
  bindAuthorityOriginalPcMotionContent as bindContent,
  stageAuthorityOriginalPcMotionFrame as writeFrame,
  stageAuthorityOriginalPcStandDirection as writeStand,
  stageAuthorityOriginalPcActionWord as writeItemUseWord,
} from './AuthorityOriginalCurrentAid'
import AuthorityOriginalPcMotionInputs, {
  readAuthorityOriginalPcMotionInputs,
  type AuthorityOriginalPcMotionInputReading,
  assertAuthorityOriginalPcMotionInputBindings as inputBindings,
} from './AuthorityOriginalPcMotionInputs'
import {
  assertOriginalPcMotionContentBindings,
  readOriginalPcMotionClip,
  readOriginalPcMovementArt,
  readOriginalPcVaultArt,
  readOriginalPcVaultDelta,
  type OriginalPcMotionContent,
} from './OriginalPcMotionContent'
import {
  selectOriginalVaultAnimation,
  faceOriginalVaultPath,
  beginOriginalVault,
  updateOriginalVault,
  crossOriginalVault,
  finishOriginalVault,
  type OriginalVaultHost,
} from '../combat/OriginalVault'
import { readOriginalAttackGoalTable } from './OriginalAttackGoalRun'
import { originalFollowerDirection, originalFollowerRotation } from './OriginalFollowerPolicy'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from './OriginalActorRotation'
import { withOriginalCritterAidRotation } from '../../shared/entity/OriginalCurrentAid'
import { readOriginalPcCombatStandArt, readOriginalPcUnarmedStandArt } from './OriginalPcMotionContent'
import { preparePartyPlacement, type PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'
import type { ObjectLightSourceFrameOperation, AuthorityObjectLightPrefixCursor } from './AuthorityObjectLights'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PreparedAuthoritySpatialMoves,
} from './AuthoritySpatialOperations'
import type { AuthorityEntity, AuthorityMap, Position } from './AuthorityTypes'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type { AuthorityOriginalPcActionMotionStep } from './AuthorityOriginalSpellWorld'
import type { OriginalAnimationCellView, OriginalAnimationSavedCell } from './OriginalAnimationScheduler'
import { originalAttackBeginMove, type OriginalAttackMoveBeginHost } from '../combat/OriginalAttackMoveBegin'
import { originalAttackSelectMoveAnimation, originalAttackMoveFrameInterval } from '../combat/OriginalAttackMoveTiming'
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  originalSpellLocationAt,
} from './OriginalSpellGeometry'
import {
  originalAttackNextCritterFrame,
  originalAttackReachedCenter,
  originalAttackUpdateMove,
  originalAttackContinueMovement,
  type OriginalAttackMoveUpdateHost,
} from '../combat/OriginalAttackMoveUpdate'
import { originalAttackCleanup, originalAttackStandingWord } from '../combat/OriginalAttackCleanup'
import { lookupOriginalActorSound } from './OriginalActorSound'

export interface AuthorityOriginalPcMotionOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly currentAid: AuthorityOriginalCurrentAid
  readonly inputs: AuthorityOriginalPcMotionInputs
  readonly content: OriginalPcMotionContent
}
export interface OriginalPcMotionSnapshot {
  readonly profile: 'selected-source-pc16086-private-walk-v1'
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly nativeMotion?: OriginalPcActionMotionPose
}
/** JSON facts only, including the last accepted offset after interruption.
 * Direction belongs to CurrentAid; no route, deadline or capability is saved. */
export interface OriginalPcMotionIdleCheckpoint {
  readonly version: 2
  readonly profile: 'selected-source-pc16086-idle-checkpoint-v2'
  readonly contentIdentity: string
  readonly mapId: string
  readonly sourcePath: '16086.json'
  readonly revision: number
  readonly location: OriginalPoint
  readonly screenOffset: OriginalPoint
}
/** Physical facts for a retained common action. Saved cells are DATA, not
 * keys: World restoration must supply the newly allocated common cell. */
export interface OriginalPcMotionActiveCheckpoint {
  readonly version: 1
  readonly profile: 'selected-source-pc16086-native-checkpoint-v1'
  readonly contentIdentity: string
  readonly mapId: string
  readonly sourcePath: '16086.json'
  readonly revision: number
  readonly location: OriginalPoint
  readonly screenOffset: OriginalPoint
  readonly locomotionDirection: OriginalDirection
  readonly cell: OriginalAnimationSavedCell
  readonly word: number
  readonly frameIntervalMs: number
  readonly frameStartGameMs: number
}
export type OriginalPcMotionNativeCheckpoint = OriginalPcMotionIdleCheckpoint | OriginalPcMotionActiveCheckpoint
/** Strict own-DATA parser. This validates an image, never an actor or binding. */
export function readOriginalPcMotionIdleCheckpoint(input: unknown): OriginalPcMotionIdleCheckpoint {
  check(
    input !== null &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)),
    'plain idle checkpoint image required',
  )
  const keys = [
    'version',
    'profile',
    'contentIdentity',
    'mapId',
    'sourcePath',
    'revision',
    'location',
    'screenOffset',
  ] as const
  check(Reflect.ownKeys(input).length === keys.length, 'exact idle checkpoint fields required')
  const values = new Map<PropertyKey, unknown>()
  for (const key of keys) {
    const row = Object.getOwnPropertyDescriptor(input, key)
    check(row && Object.hasOwn(row, 'value'), 'idle checkpoint DATA required')
    values.set(key, row.value)
  }
  const identity = values.get('contentIdentity'),
    mapId = values.get('mapId'),
    revision = values.get('revision'),
    point = values.get('location')
  check(
    values.get('version') === 2 &&
      values.get('profile') === 'selected-source-pc16086-idle-checkpoint-v2' &&
      values.get('sourcePath') === '16086.json',
    'selected idle checkpoint profile required',
  )
  check(
    typeof identity === 'string' &&
      /^[a-f0-9]{64}$/.test(identity) &&
      typeof mapId === 'string' &&
      mapId.length > 0 &&
      mapId.length <= 256 &&
      mapId.trim() === mapId &&
      !/[\x00-\x1f\x7f]/.test(mapId) &&
      typeof revision === 'number' &&
      Number.isSafeInteger(revision) &&
      revision >= 0,
    'idle checkpoint identity/revision required',
  )
  check(
    Array.isArray(point) &&
      !types.isProxy(point) &&
      Object.getPrototypeOf(point) === Array.prototype &&
      Reflect.ownKeys(point).length === 3 &&
      Object.getOwnPropertyDescriptor(point, 'length')?.value === 2,
    'idle checkpoint location tuple required',
  )
  const x = Object.getOwnPropertyDescriptor(point, '0'),
    y = Object.getOwnPropertyDescriptor(point, '1')
  check(
    x && y && Object.hasOwn(x, 'value') && Object.hasOwn(y, 'value') && valid([x.value, y.value]),
    'idle checkpoint location DATA required',
  )
  const offset = values.get('screenOffset')
  check(
    Array.isArray(offset) &&
      !types.isProxy(offset) &&
      Object.getPrototypeOf(offset) === Array.prototype &&
      Reflect.ownKeys(offset).length === 3 &&
      Object.getOwnPropertyDescriptor(offset, 'length')?.value === 2,
    'idle checkpoint offset tuple required',
  )
  const ox = Object.getOwnPropertyDescriptor(offset, '0'),
    oy = Object.getOwnPropertyDescriptor(offset, '1')
  check(
    ox &&
      oy &&
      Object.hasOwn(ox, 'value') &&
      Object.hasOwn(oy, 'value') &&
      [ox.value, oy.value].every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff),
    'idle checkpoint signed offset DATA required',
  )
  return Object.freeze({
    version: 2,
    profile: 'selected-source-pc16086-idle-checkpoint-v2',
    contentIdentity: identity,
    mapId,
    sourcePath: '16086.json',
    revision,
    location: Object.freeze([x.value, y.value]) as OriginalPoint,
    screenOffset: Object.freeze([ox.value, oy.value]) as OriginalPoint,
  })
}
/** Obstacle observation only; no actor, draft or native authority is passed. */
export type OriginalPcMotionReservation = (point: OriginalPoint) => boolean
export interface OriginalPcMotionFrameResult {
  readonly status: 'not-due' | 'blocked' | 'advanced' | 'idle'
  readonly crossings: number
  readonly segmentCompleted: boolean
}
export interface PreparedAuthorityOriginalPcMotion extends PreparedAuthoritySpatialMoves {
  /** Transient plans for the SAME common References/Ground/Light commit. Their
   * DTOs grant no allocation or permission, and expire with this participant. */
  readonly movementOperations: readonly AuthoritySpatialMove[]
  readonly lightOperations: readonly ObjectLightSourceFrameOperation[]
  readonly walkOffset: boolean
}
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'

/** Owned physical presentation for the genuine common61 lane. Its scheduler
 * owns timing/path progress; this is not an ordinary public route segment. */
export interface OriginalPcActionMotionPose {
  readonly profile: 'original-pc-action-motion-v1'
  readonly cell: OriginalAnimationCellView
  readonly word: number
  readonly frameIntervalMs: number
  readonly frameStartGameMs: number
}
export interface State {
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly nativeMotion?: OriginalPcActionMotionPose
}
export interface Work {
  readonly before: State
  after: State
  readonly reading: AuthorityOriginalPcMotionInputReading
  readonly beforeWord: number
  afterWord: number
  readonly clock: number
  phase: 'preparing' | 'sealed' | 'applied' | 'published' | 'undone' | 'discarded'
  receiptApplied: boolean
  readonly storageRevision?: number
  placement?: PreparedPartyPlacement
  placementApplied?: boolean
  walkOffset?: true
  reservation?: OriginalPcMotionReservation
  nativePoses?: { readonly state: State; readonly prefix: AuthorityObjectLightPrefixCursor }[]
  actionCleanup?: Readonly<{ world: WeakRef<AuthorityOriginalSpellWorld>; cell: object }>
  stationaryTurn?: Readonly<{ world: WeakRef<AuthorityOriginalSpellWorld> }>
  dialogueCleanup?: Readonly<{ world: WeakRef<AuthorityOriginalSpellWorld> }>
  nativeCrossing?: {
    readonly entry: State
    readonly location: OriginalPoint
    readonly offset: OriginalPoint
    readonly review: () => void
    readonly release: () => void
  }
  nativeCenter?: { readonly review: () => void; readonly release: () => void }
  fatigue?: Readonly<{
    proof: AuthorityResourcePlanningLifeProof
    draft: WeakRef<ScriptTransactionDraft>
    after: AuthorityOriginalPcMotionInputReading
  }>
}
export interface AuthorityOriginalPcActionWordClaim {
  readonly vault: boolean
  readonly operation:
    | 'raw-frame'
    | 'semantic'
    | 'offset-invalidate'
    | 'frame-invalidate'
    | 'position-invalidate'
    | 'position-sync'
  readonly word: number
  readonly previousWord: number
  readonly content: OriginalPcMotionContent
  readonly cell: OriginalAnimationCellView
  review(): void
}
export interface AuthorityOriginalPcActionCrossingClaim {
  readonly bindings: AuthorityOriginalPcActionMotionClaim['bindings']
  readonly cell: OriginalAnimationCellView
  readonly from: OriginalPoint
  readonly location: Readonly<{ low: number; high: number }>
  readonly offset: OriginalPoint
  readonly actorFlags: number
  review(): void
}
export type AuthorityOriginalPcCenterOperation = 'query' | 'slippery' | 'use'
export interface AuthorityOriginalPcActionCenterClaim {
  readonly bindings: AuthorityOriginalPcActionMotionClaim['bindings']
  readonly cell: OriginalAnimationCellView
  readonly location: Readonly<{ low: number; high: number }>
  readonly trap: Readonly<{ low: number; high: number }> | null
  review(): void
}
interface ActionCenterStep {
  readonly world: AuthorityOriginalSpellWorld
  readonly token: AuthorityOriginalPcActionMotionStep
  readonly draft: ScriptTransactionDraft
  readonly work: Work
  readonly operation: AuthorityOriginalPcCenterOperation
  readonly claim: AuthorityOriginalPcActionCenterClaim
}
import type { AuthorityOriginalPcActionMotionClaim } from './AuthorityOriginalSpellWorld'
import {
  allocation,
  assertDraft,
  check,
  clock,
  freeze,
  handleFor,
  planningDescriptor,
  planningEach,
  releasePlanningState,
  resourceEpoch,
  same,
  word,
  type ActionCrossingStep,
  type ActionWordStep,
  type AuthorityOriginalPcMotionPlanningBindings,
  type AuthorityOriginalPcMotionPlanningState,
  type RegistrationBinding,
  type RestoreBinding,
  valid,
} from './pc-motion/support'
import {
  _m_capturePlanningState as _capturePlanningStateImpl,
  _m_assertPlanningBeforeEngineUndo as _assertPlanningBeforeEngineUndoImpl,
  _m__p_assertPlanningState as __p_assertPlanningStateImpl,
  _m_assertBindings as _assertBindingsImpl,
  _m_assertTargetInputMetadata as _assertTargetInputMetadataImpl,
  _m__p_stationaryTurnDraft as __p_stationaryTurnDraftImpl,
  _m__p_stationaryCleanupDraft as __p_stationaryCleanupDraftImpl,
  _m__p_baseLive as __p_baseLiveImpl,
  _m__p_profile as __p_profileImpl,
  _m__p_inputs as __p_inputsImpl,
  _m__p_reviewPrefix as __p_reviewPrefixImpl,
  _m__p_review as __p_reviewImpl,
  _m_sourceOffset as _sourceOffsetImpl,
  _m__p_projectedWord as __p_projectedWordImpl,
  _m__p_projection as __p_projectionImpl,
  _m__p_stopped as __p_stoppedImpl,
  _m_idleCheckpointSnapshot as _idleCheckpointSnapshotImpl,
  _m_nativeCheckpointSnapshot as _nativeCheckpointSnapshotImpl,
  _m_sourcePose as _sourcePoseImpl,
  _m__p_work as __p_workImpl,
  _m__p_stage as __p_stageImpl,
  _m_itemUseWordClaim as _itemUseWordClaimImpl,
  _m_stageSourceTurnRotation as _stageSourceTurnRotationImpl,
  _m_stageSourceStrikeFacing as _stageSourceStrikeFacingImpl,
  _m_itemUseCrossingClaim as _itemUseCrossingClaimImpl,
  _m_itemUseCenterClaim as _itemUseCenterClaimImpl,
  _m_nativeFrameTrace as _nativeFrameTraceImpl,
  _m__p_writeItemUseWord as __p_writeItemUseWordImpl,
  _m_stageSourceActionTurn as _stageSourceActionTurnImpl,
  _m_stageSourceActionVault as _stageSourceActionVaultImpl,
  _m_stageSourceActionCleanup as _stageSourceActionCleanupImpl,
} from './pc-motion/methods-1'
import {
  _m_stageSourceActionMoveUpdate as _stageSourceActionMoveUpdateImpl,
  _m_stageSourceActionMoveBegin as _stageSourceActionMoveBeginImpl,
  _m_stageBeginSegment as _stageBeginSegmentImpl,
  _m__p_interrupt as __p_interruptImpl,
  _m_stageDialogueInterruption as _stageDialogueInterruptionImpl,
  _m_assertDialoguePose as _assertDialoguePoseImpl,
  _m_stageContinueSegment as _stageContinueSegmentImpl,
  _m__p_cellAllowed as __p_cellAllowedImpl,
  _m__p_reserved as __p_reservedImpl,
  _m__p_crossingAllowed as __p_crossingAllowedImpl,
  _m_stageFrame as _stageFrameImpl,
  _m_stageFinishSegment as _stageFinishSegmentImpl,
  _m_assertInventoryPose as _assertInventoryPoseImpl,
  _m_prepareCenteredPlacement as _prepareCenteredPlacementImpl,
  _m_assertActionConstructorPose as _assertActionConstructorPoseImpl,
  _m_assertCombatCommandPose as _assertCombatCommandPoseImpl,
  _m_assertStationaryDeathClock as _assertStationaryDeathClockImpl,
  _m_assertDeathPose as _assertDeathPoseImpl,
  _m_assertCombatExitPose as _assertCombatExitPoseImpl,
  _m__p_movements as __p_movementsImpl,
  _m__p_lightOperations as __p_lightOperationsImpl,
  _m_prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  _m__p_close as __p_closeImpl,
  _m__p_receipt as __p_receiptImpl,
  _m__p_world as __p_worldImpl,
  _m_prepareRegistrationBinding as _prepareRegistrationBindingImpl,
  _m__p_registrationStep as __p_registrationStepImpl,
} from './pc-motion/methods-2'
import {
  _m_prepareRestoreBinding as _prepareRestoreBindingImpl,
  _m__p_restoreStep as __p_restoreStepImpl,
  _m_dispose as _disposeImpl,
} from './pc-motion/methods-3'
export {
  selectOriginalPcOrdinaryRun,
  type AuthorityOriginalPcMotionPlanningBindings,
  type AuthorityOriginalPcMotionPlanningState,
} from './pc-motion/support'

export default class AuthorityOriginalPcMotion {
  _p_planningCaps = new Set<object>()
  _p_planningEngine: ScriptEngine | null = null
  readonly profile = 'selected-source-pc16086-private-walk-v1' as const
  _p_options: AuthorityOriginalPcMotionOptions | null
  _p_plainState?: State
  readonly _p_stateStore?: PcMotionStateStore<State>
  get _p_state(): State {
    return this._p_stateStore?.read() ?? this._p_plainState!
  }
  set _p_state(next: State) {
    this._p_installState(next, this._p_stateStore?.revision)
  }
  _p_installState(next: State, expectedRevision?: number): void {
    if (this._p_stateStore) this._p_stateStore.write(next, expectedRevision!)
    else this._p_plainState = next
  }
  _p_registry: ReadonlyMap<string, Entity> | null
  _p_lease: ReturnType<Manager['captureEntityAllocation']> | null
  _p_epoch: string
  _p_runEnabled = false
  _p_base: AuthorityEntity['base'] | null
  _p_offset: NonNullable<AuthorityEntity['base']['offset']> | null
  _p_offsetFields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }[] = []
  _p_handle: ReturnType<AuthorityRuntimeReferences['handleFor']> | null
  _p_drafts = new WeakMap<ScriptTransactionDraft, Work>()
  _p_pending: Work | null = null
  _p_transitioning = false
  _p_actionWord: ActionWordStep | null = null
  _p_actionCrossing: ActionCrossingStep | null = null
  _p_actionCenter: ActionCenterStep | null = null
  _p_registration: RegistrationBinding | null = null
  _p_registrationReservation: object | null = null
  _p_registrationTransitioning = false
  _p_retiredRegistrations = new WeakSet<object>()
  _p_restore: RestoreBinding | null = null
  _p_restoreReservation: object | null = null
  _p_restoreTransitioning = false
  _p_retiredRestores = new WeakSet<object>()
  constructor(options: AuthorityOriginalPcMotionOptions) {
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps) &&
        options.player instanceof Entity &&
        !types.isProxy(options.player) &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.currentAid instanceof AuthorityOriginalCurrentAid &&
        options.inputs instanceof AuthorityOriginalPcMotionInputs,
      'genuine source world services required',
    )
    this._p_options = Object.freeze({ ...options })
    this._p_registry = options.manager.entities
    this._p_lease = allocation.call(options.manager, options.player as unknown as Entity)
    this._p_epoch = resourceEpoch(options.resources)
    this._p_base = options.player.base
    const offset = this._p_base.offset
    check(offset && offset.x === 0 && offset.y === 0, 'initial controlled source center required')
    this._p_offset = offset
    // Pin the known supplier chains only. Motion never writes this offset.
    for (const [object, key] of [
      [this._p_base, 'offset'],
      [offset, 'x'],
      [offset, 'y'],
    ] as const) {
      let node: object | null = object,
        depth = 0
      while (node) {
        check(depth++ < 16, 'bounded supplier offset inheritance required')
        const descriptor = Object.getOwnPropertyDescriptor(node, key)
        check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source offset DATA required')
        this._p_offsetFields.push({ object: node, key, descriptor })
        node = Object.getPrototypeOf(node)
      }
    }
    inputBindings(options.inputs, options.manager, options.map, options.player, options.currentAid)
    assertOriginalPcMotionContentBindings(options.content, options)
    const reading = readAuthorityOriginalPcMotionInputs(options.inputs)
    this._p_runEnabled = reading.run !== undefined
    check((reading.currentAid & ~0x3800) >>> 0 === 0x28000000, 'initial genuine standing PC required')
    this._p_handle = handleFor.call(options.references, options.player)
    check(this._p_handle, 'controlled source execution allocation required')
    const initial = freeze({
      revision: 0,
      location: [options.player.base.location.x, options.player.base.location.y],
      locomotion: createOriginalLocomotionState(((reading.currentAid >>> 11) & 7) as OriginalDirection),
      runRequested: false,
      segmentCompleted: false,
    })
    this._p_stateStore = createPcMotionBenchmarkStore(initial)
    if (!this._p_stateStore) this._p_plainState = initial
    this._p_baseLive()
    bindContent(options.currentAid, options.content)
    const planningEngine = planningDescriptor(options.scripts, 'engine')
    check(
      planningEngine &&
        Object.hasOwn(planningEngine, 'value') &&
        planningEngine.value instanceof ScriptEngine &&
        !types.isProxy(planningEngine.value),
      'genuine planning Engine DATA identity required',
    )
    check(
      readAuthorityScriptsBindingMap(options.scripts, options.player) === options.map &&
        planningDescriptor(options.scripts, 'engine')?.value === planningEngine.value,
      'planning Engine changed after genuine Script binding review',
    )
    this._p_planningEngine = planningEngine.value
  }

  /** Full actor/Source reviews happen outside this raw span. The only called
   * authority intrinsic here is the Engine's candidate-only draft mint. */
  capturePlanningState(expected: AuthorityOriginalPcMotionPlanningBindings, draft: ScriptTransactionDraft) {
    return _capturePlanningStateImpl(this, expected, draft)
  }
  assertPlanningState(
    cap: AuthorityOriginalPcMotionPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    this._p_assertPlanningState(cap, draft, phase, true)
  }
  assertPlanningBeforeEngineUndo(cap: AuthorityOriginalPcMotionPlanningState, draft: ScriptTransactionDraft, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, nativeState: AuthorityOriginalAttackNativeActorState) {
    return _assertPlanningBeforeEngineUndoImpl(this, cap, draft, native, capture, nativeState)
  }
  _p_assertPlanningState(cap: AuthorityOriginalPcMotionPlanningState, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo', fullScript: boolean) {
    return __p_assertPlanningStateImpl(this, cap, draft, phase, fullScript)
  }
  _p_releasePlanningStates(): void {
    planningEach.call(this._p_planningCaps, (cap: object) =>
      releasePlanningState(cap as AuthorityOriginalPcMotionPlanningState),
    )
  }
  _p_scope(): AuthorityOriginalPcMotionOptions {
    check(this._p_options, 'world owner disposed')
    return this._p_options
  }
  /** Private identity pairing for a genuine downstream host. This reads no
   * stats, current word, mutable snapshot or provider during derived phases. */
  assertBindings(expected: Pick<
      AuthorityOriginalPcMotionOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
    >) {
    return _assertBindingsImpl(this, expected)
  }
  /** Metadata-only stationary target boundary. A completed World-owned53
   * rotation may be observed in its SAME draft. Independent motion remains
   * excluded; this does not read Source/current pose or permit movement. */
  assertTargetInputMetadata(expected: Pick<
      AuthorityOriginalPcMotionOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
    >, world?: AuthorityOriginalSpellWorld, draft?: ScriptTransactionDraft) {
    return _assertTargetInputMetadataImpl(this, expected, world, draft)
  }
  _p_stationaryTurnDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return __p_stationaryTurnDraftImpl(this, world, draft)
  }
  _p_stationaryCleanupDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return __p_stationaryCleanupDraftImpl(this, world, draft)
  }
  hasStationaryCleanupDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    this._p_scope()
    return this._p_stationaryCleanupDraft(world, draft)
  }
  /** Defining World finalizer metadata, before the actual motion receipt seals.
   * No Source/provider read, receipt, actor admission or write is returned. */
  hasStationaryTurnDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    this._p_scope()
    return this._p_stationaryTurnDraft(world, draft)
  }
  _p_baseLive(expectedRegistry = this._p_registry, expectedEpoch = this._p_epoch, expectedHandle = this._p_handle, expectedMap?: AuthorityMap) {
    return __p_baseLiveImpl(this, expectedRegistry, expectedEpoch, expectedHandle, expectedMap)
  }
  _p_profile(reading: AuthorityOriginalPcMotionInputReading, weapon: 0 | 1 = (reading.currentAid & 1) as 0 | 1) {
    return __p_profileImpl(this, reading, weapon)
  }
  _p_inputs(draft?: ScriptTransactionDraft, stationaryObservation = false, nativeCleanup = false, allowCommittedWalkRead = false) {
    return __p_inputsImpl(this, draft, stationaryObservation, nativeCleanup, allowCommittedWalkRead)
  }
  _p_at(state: State): void {
    const o = this._p_baseLive()
    check(
      o.player.base.location.x === state.location[0] && o.player.base.location.y === state.location[1],
      'accepted physical location changed',
    )
  }
  _p_reviewPrefix(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false) {
    return __p_reviewPrefixImpl(this, work, phase, input)
  }
  _p_review(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false) {
    return __p_reviewImpl(this, work, phase, input)
  }
  /** Pure host offset dispatcher used by Ground/Lights inside common apply.
   * It does not recurse through ordinary Aid/Inputs stat snapshots. */
  sourceOffset(actor: AuthorityEntity) {
    return _sourceOffsetImpl(this, actor)
  }
  _p_projectedWord(state: State, current: number) {
    return __p_projectedWordImpl(this, state, current)
  }
  _p_projection(): { state: State; reading: AuthorityOriginalPcMotionInputReading } {
    return __p_projectionImpl(this)
  }
  /** Ordinary query reader for an exactly paired source admission owner.
   * Return the genuine Aid value, never a word reconstructed from public pose.
   * Pending common work refuses; offset-only derived phases use sourceOffset. */
  sourceCurrentAid(actor: AuthorityEntity): number | null {
    const o = this._p_scope()
    if (actor !== o.player) return null
    const { state, reading } = this._p_projection(),
      current = peekAuthorityOriginalCurrentAid(o.currentAid, o.player)
    check(this._p_state === state && current === reading.currentAid, 'motion word changed during ordinary source query')
    return current
  }
  snapshot(): OriginalPcMotionSnapshot {
    const { state } = this._p_projection()
    return Object.freeze({ profile: this.profile, ...structuredClone(state) })
  }
  _p_stopped(state: State) {
    return __p_stoppedImpl(this, state)
  }
  _p_idle(state: State): void {
    this._p_stopped(state)
    check(
      state.locomotion.screenOffset[0] === 0 && state.locomotion.screenOffset[1] === 0,
      'centered idle PC pose required',
    )
  }
  idleCheckpointSnapshot() {
    return _idleCheckpointSnapshotImpl(this)
  }
  nativeCheckpointSnapshot(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
    return _nativeCheckpointSnapshotImpl(this, world, native)
  }
  sourcePose() {
    return _sourcePoseImpl(this)
  }
  _p_work(draft: ScriptTransactionDraft, native = false, allowCommittedWalkRead = false): Work {
    return __p_workImpl(this, draft, native, allowCommittedWalkRead)
  }
  _p_stage<T>(draft: ScriptTransactionDraft, action: (work: Work) => T, options: {
      native?: true
      cleanup?: Readonly<{ world: AuthorityOriginalSpellWorld; cell: object }>
      allowCommittedWalkRead?: boolean
    } = {}) {
    return __p_stageImpl(this, draft, action, options)
  }
  itemUseWordClaim(world: AuthorityOriginalSpellWorld, aid: AuthorityOriginalCurrentAid, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _itemUseWordClaimImpl(this, world, aid, token, draft)
  }
  /** Only the genuine World53 callback/cleanup supplies this rotation. Keep
   * canonical Aid and the PC motion pose in one reversible transaction. */
  stageSourceTurnRotation(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourceTurnRotationImpl(this, world, token, draft)
  }
  /** Keep the motion owner's idle direction synchronized when a strike turns
   * in place. The same animation commit owns the canonical ART word. */
  stageSourceStrikeFacing(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourceStrikeFacingImpl(this, world, token, draft)
  }
  itemUseCrossingClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft, phase: 'check' | 'refresh') {
    return _itemUseCrossingClaimImpl(this, world, token, draft, phase)
  }
  itemUseCenterClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft, operation: AuthorityOriginalPcCenterOperation) {
    return _itemUseCenterClaimImpl(this, world, token, draft, operation)
  }
  nativeFrameTrace(draft: ScriptTransactionDraft) {
    return _nativeFrameTraceImpl(this, draft)
  }
  hasNativeCenterDraft(draft: ScriptTransactionDraft): boolean {
    const work = this._p_drafts.get(draft)
    check(work && this._p_pending === work && work.phase === 'preparing', 'actual preparing PC center trace required')
    assertDraft.call(this._p_scope().scripts.engine, draft)
    return work.nativeCenter !== undefined // Diagnostic only; not a center capability.
  }
  _p_writeItemUseWord(work: Work, world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft, operation: AuthorityOriginalPcActionWordClaim['operation'], word: number) {
    return __p_writeItemUseWordImpl(this, work, world, token, draft, operation, word)
  }
  /** A movement-owned53 rotates the actual common body while retaining its
   * current gait, animation frame and offset. */
  stageSourceActionTurn(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stageSourceActionTurnImpl(this, world, token, draft)
  }
  stageSourceActionVault(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stageSourceActionVaultImpl(this, world, token, draft)
  }
  /**42B090 under the retained action cleanup invocation. The native kernel
   * owns equal-word semantic reset and zero-offset invalidation as well. */
  stageSourceActionCleanup(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stageSourceActionCleanupImpl(this, world, token, draft)
  }
  /**4305D0 over the actual common61 bank and physical PC owner. Reached
   * position hooks must join their defining transaction before a crossing. */
  stageSourceActionMoveUpdate(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stageSourceActionMoveUpdateImpl(this, world, token, draft)
  }
  /**42E9B0 over the actual common61 frame. This owns only the physical PC
   * prefix; the defining World retains the interpreter, path bank and clock. */
  stageSourceActionMoveBegin(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stageSourceActionMoveBeginImpl(this, world, token, draft)
  }
  stageBeginSegment(target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false) {
    return _stageBeginSegmentImpl(this, target, draft, runRequested)
  }
  /** Host route cancellation/blocking interrupts conscious active Walk/Run.
   * Unlike normal finish, stop keeps the last ACCEPTED source offset. The
   * deadline and old segment are retired atomically with Stand/frame0; neither
   * future clock reads nor a stale route can advance the interrupted phase. */
  stageInterrupt(draft: ScriptTransactionDraft): boolean {
    return this._p_interrupt(draft)
  }
  _p_interrupt(draft: ScriptTransactionDraft) {
    return __p_interruptImpl(this, draft)
  }
  /** The genuine Source dialogue invocation joins the host's route retirement.
   * Only that transient World claim can authorize a pending pose for facing. */
  stageDialogueInterruption(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageDialogueInterruptionImpl(this, world, token, draft)
  }
  assertDialoguePose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _assertDialoguePoseImpl(this, world, draft)
  }
  /** Native straight continuation retains frame/deadline/overshoot. A turn
   * is allowed only after the previous segment's actual center callback. */
  stageContinueSegment(target: OriginalPoint, draft: ScriptTransactionDraft) {
    return _stageContinueSegmentImpl(this, target, draft)
  }
  _p_cellAllowed(point: OriginalPoint) {
    return __p_cellAllowedImpl(this, point)
  }
  _p_reserved(work: Work, point: OriginalPoint) {
    return __p_reservedImpl(this, work, point)
  }
  _p_crossingAllowed(work: Work, from: OriginalPoint, to: OriginalPoint) {
    return __p_crossingAllowedImpl(this, work, from, to)
  }
  stageFrame(draft: ScriptTransactionDraft, isReserved?: OriginalPcMotionReservation) {
    return _stageFrameImpl(this, draft, isReserved)
  }
  stageFinishSegment(draft: ScriptTransactionDraft) {
    return _stageFinishSegmentImpl(this, draft)
  }
  /** Read-only inventory notification fence. A moving body is admitted only
   * through its actual World/common allocation; independent Walk stays out. */
  assertInventoryPose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _assertInventoryPoseImpl(this, world, draft)
  }
  assertCombatStandPose(): void {
    const { state } = this._p_projection()
    this._p_idle(state)
  }
  /** Script travel borrows the genuine party placement for a centered PC.
   * The same receipt owns both the physical move and the private motion pose. */
  prepareCenteredPlacement(placement: PreparedPartyPlacement) {
    return _prepareCenteredPlacementImpl(this, placement)
  }
  assertActionConstructorPose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _assertActionConstructorPoseImpl(this, world, draft)
  }
  /** Physical review only during the genuine PC command's pending AID tape.
   * Public Stand projections still cannot observe a preparing candidate. */
  assertCombatCommandPose(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _assertCombatCommandPoseImpl(this, world, token, draft)
  }
  /** A dead stationary PC still participates in the common clock. This is a
   * physical/read-only check, deliberately separate from conscious movement. */
  assertStationaryDeathClock(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null, draft: ScriptTransactionDraft) {
    return _assertStationaryDeathClockImpl(this, world, native, draft)
  }
  assertDeathPose(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) {
    return _assertDeathPoseImpl(this, world, native, token, draft)
  }
  /** Physical-only stationary review during the exact World-owned exit.
   * Pending AID candidates stay unavailable to ordinary/public pose readers. */
  assertCombatExitPose(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) {
    return _assertCombatExitPoseImpl(this, world, native, token, draft)
  }
  hasDraftOperations(draft: ScriptTransactionDraft): boolean {
    this._p_baseLive()
    const work = this._p_drafts.get(draft)
    if (!work) return false
    this._p_review(work, 'preparing')
    return true
  }
  _p_movements(work: Work) {
    return __p_movementsImpl(this, work)
  }
  _p_lightOperations(work: Work) {
    return __p_lightOperationsImpl(this, work)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  _p_close(work: Work, phase: 'published' | 'undone' | 'discarded') {
    return __p_closeImpl(this, work, phase)
  }
  _p_receipt(work: Work, operation: ReceiptOperation) {
    return __p_receiptImpl(this, work, operation)
  }
  _p_world(work: Work, operation: ReceiptOperation) {
    return __p_worldImpl(this, work, operation)
  }
  /** Same allocation/Resource epoch only. Registration never changes the
   * accepted native state, phase, due debt, private offset or current word.
   * Install before Ground/Light so their real offset callbacks see the new
   * registry. Normal gameplay remains reserved until reverse publication. */
  prepareRegistrationBinding(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity, native?: {
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
      readonly draft: ScriptTransactionDraft
    }) {
    return _prepareRegistrationBindingImpl(this, generation, target, native)
  }
  _p_registrationStep(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_registrationStepImpl(this, token, operation)
  }
  /** Restore only a saved idle phase on the same genuine owner/allocation.
   * The outer coordinator installs Resources/References then generation before
   * this participant, and releases only after complete outer rollback. */
  prepareNativeRestoreBinding(
    world: AuthorityOriginalSpellWorld,
    generation: AuthorityOriginalSourceRestoreGeneration,
  ): PreparedAuthorityOriginalSourceBinding {
    this._p_scope()
    const reading = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalNativePcMotionRestore(world, this, generation, 'before')
    return Reflect.apply(sourceMotionRestore, this, [generation, reading.target, undefined, undefined, world])
  }
  prepareRestoreBinding(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity, image: unknown, pcAidImage: unknown, nativeWorld?: AuthorityOriginalSpellWorld, stationaryWorld?: AuthorityOriginalSpellWorld) {
    return _prepareRestoreBindingImpl(this, generation, target, image, pcAidImage, nativeWorld, stationaryWorld)
  }
  _p_restoreStep(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_restoreStepImpl(this, token, operation)
  }
  dispose() {
    return _disposeImpl(this)
  }
}
export type ReceiptOperation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'

export const motionBindings = AuthorityOriginalPcMotion.prototype.assertBindings
export function assertAuthorityOriginalPcMotionBindings(
  owner: AuthorityOriginalPcMotion,
  expected: Pick<
    AuthorityOriginalPcMotionOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
  >,
): void {
  motionBindings.call(owner, expected)
}

export const targetInputMotionMetadata = AuthorityOriginalPcMotion.prototype.assertTargetInputMetadata,
  targetInputMotionApply = Reflect.apply,
  targetInputMotionIsProxy = types.isProxy,
  targetInputMotionHasOwn = Object.hasOwn
/** Private liveness/identity/pending-work fence only; no Source verdict or
 * current-position/operation grant is returned to the caller. */
export function assertAuthorityOriginalPcMotionTargetInputMetadata(
  owner: AuthorityOriginalPcMotion,
  expected: Pick<
    AuthorityOriginalPcMotionOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
  >,
  world?: AuthorityOriginalSpellWorld,
  draft?: ScriptTransactionDraft,
): void {
  targetInputMotionApply(targetInputMotionMetadata, owner, [expected, world, draft])
}
export const stationaryTurnDraft = AuthorityOriginalPcMotion.prototype.hasStationaryTurnDraft
export function hasAuthorityOriginalPcStationaryTurnDraft(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return targetInputMotionApply(stationaryTurnDraft, owner, [world, draft])
}

export const capturePlanningMotion = AuthorityOriginalPcMotion.prototype.capturePlanningState,
  assertPlanningMotion = AuthorityOriginalPcMotion.prototype.assertPlanningState
export function captureAuthorityOriginalPcMotionPlanningState(
  owner: AuthorityOriginalPcMotion,
  expected: AuthorityOriginalPcMotionPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcMotionPlanningState {
  return capturePlanningMotion.call(owner, expected, draft)
}
export function assertAuthorityOriginalPcMotionPlanningState(
  cap: AuthorityOriginalPcMotionPlanningState,
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertPlanningMotion.call(owner, cap, draft, phase)
}

// Keep intrinsic capture beside the initialized class. The current-AID,
// editor and shared actor registry modules may load in either order.
export const sourceMotionPrepare = AuthorityOriginalPcMotion.prototype.prepareFinalizedWorld,
  sourceMotionDispose = AuthorityOriginalPcMotion.prototype.dispose,
  sourceMotionRegistration = AuthorityOriginalPcMotion.prototype.prepareRegistrationBinding,
  sourceMotionRestore = AuthorityOriginalPcMotion.prototype.prepareRestoreBinding,
  sourceMotionSnapshot = AuthorityOriginalPcMotion.prototype.idleCheckpointSnapshot,
  sourceMotionOffset = AuthorityOriginalPcMotion.prototype.sourceOffset,
  sourceMotionAid = AuthorityOriginalPcMotion.prototype.sourceCurrentAid
export function prepareAuthorityOriginalPcMotionWorld(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['prepareFinalizedWorld']>
): ReturnType<AuthorityOriginalPcMotion['prepareFinalizedWorld']> {
  return Reflect.apply(sourceMotionPrepare, owner, args)
}
export function disposeAuthorityOriginalPcMotion(owner: AuthorityOriginalPcMotion): void {
  sourceMotionDispose.call(owner)
}
export function prepareAuthorityOriginalPcMotionRegistration(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['prepareRegistrationBinding']>
): ReturnType<AuthorityOriginalPcMotion['prepareRegistrationBinding']> {
  return Reflect.apply(sourceMotionRegistration, owner, args)
}
export function prepareAuthorityOriginalPcMotionRestore(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['prepareRestoreBinding']>
): ReturnType<AuthorityOriginalPcMotion['prepareRestoreBinding']> {
  return Reflect.apply(sourceMotionRestore, owner, args)
}
export function snapshotAuthorityOriginalPcMotion(owner: AuthorityOriginalPcMotion): OriginalPcMotionIdleCheckpoint {
  return sourceMotionSnapshot.call(owner)
}
export const nativeMotionSnapshot = AuthorityOriginalPcMotion.prototype.nativeCheckpointSnapshot,
  nativeMotionRestore = AuthorityOriginalPcMotion.prototype.prepareNativeRestoreBinding
export function snapshotAuthorityOriginalNativePcMotion(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): OriginalPcMotionNativeCheckpoint {
  return Reflect.apply(nativeMotionSnapshot, owner, [world, native])
}
export function prepareAuthorityOriginalNativePcMotionRestore(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  return Reflect.apply(nativeMotionRestore, owner, [world, generation])
}
export function readAuthorityOriginalPcMotionOffset(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['sourceOffset']>
): ReturnType<AuthorityOriginalPcMotion['sourceOffset']> {
  return Reflect.apply(sourceMotionOffset, owner, args)
}
export function readAuthorityOriginalPcMotionAid(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['sourceCurrentAid']>
): ReturnType<AuthorityOriginalPcMotion['sourceCurrentAid']> {
  return Reflect.apply(sourceMotionAid, owner, args)
}

export const planningMetadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  pcPlanningInner = AuthorityOriginalPcMotion.prototype.assertPlanningBeforeEngineUndo
export let pcAttackRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        'readAuthorityOriginalAttackNativeBindings' | 'assertAuthorityOriginalAttackNativePlanningActorState'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalAttackPlanningOwners'>
    >
  | undefined
export function pcAttackPlanningRoutes() {
  if (!pcAttackRoutes) {
    const n = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    pcAttackRoutes = Object.freeze({
      readAuthorityOriginalAttackNativeBindings: n.readAuthorityOriginalAttackNativeBindings,
      assertAuthorityOriginalAttackNativePlanningActorState: n.assertAuthorityOriginalAttackNativePlanningActorState,
      readAuthorityOriginalAttackPlanningOwners: w.readAuthorityOriginalAttackPlanningOwners,
    })
  }
  return pcAttackRoutes
}
export function assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo(
  cap: AuthorityOriginalPcMotionPlanningState,
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  state: AuthorityOriginalAttackNativeActorState,
): void {
  Reflect.apply(pcPlanningInner, owner, [cap, draft, native, capture, state])
}

export const sourceCombatPose = AuthorityOriginalPcMotion.prototype.assertCombatStandPose,
  sourceMotionHasDraft = AuthorityOriginalPcMotion.prototype.hasDraftOperations
export const sourceDialoguePose = AuthorityOriginalPcMotion.prototype.assertDialoguePose
export function assertAuthoritySourceDialoguePcPose(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  Reflect.apply(sourceDialoguePose, owner, [world, draft])
}
export function assertAuthorityOriginalPcCombatStandPose(owner: AuthorityOriginalPcMotion): void {
  sourceCombatPose.call(owner)
}
export function hasAuthorityOriginalPcMotionDraft(
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return sourceMotionHasDraft.call(owner, draft)
}
export const sourceActionMotionMoveBegin = AuthorityOriginalPcMotion.prototype.stageSourceActionMoveBegin
export const stationaryDeathClock = AuthorityOriginalPcMotion.prototype.assertStationaryDeathClock
export function assertAuthorityOriginalPcStationaryDeathClock(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative | null,
  draft: ScriptTransactionDraft,
): void {
  Reflect.apply(stationaryDeathClock, owner, [world, native, draft])
}
export function stageAuthorityOriginalPcActionMoveBegin(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return Reflect.apply(sourceActionMotionMoveBegin, owner, [world, token, draft])
}
export const sourceActionMotionMoveUpdate = AuthorityOriginalPcMotion.prototype.stageSourceActionMoveUpdate,
  sourceActionMotionWordClaim = AuthorityOriginalPcMotion.prototype.itemUseWordClaim
export function stageAuthorityOriginalPcActionMoveUpdate(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return Reflect.apply(sourceActionMotionMoveUpdate, owner, [world, token, draft])
}
export function readAuthorityOriginalPcActionWordClaim(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  aid: AuthorityOriginalCurrentAid,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcActionWordClaim {
  return Reflect.apply(sourceActionMotionWordClaim, owner, [world, aid, token, draft])
}
export const sourceActionMotionCrossingClaim = AuthorityOriginalPcMotion.prototype.itemUseCrossingClaim
export function readAuthorityOriginalPcActionCrossingClaim(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalPcActionCrossingClaim {
  return Reflect.apply(sourceActionMotionCrossingClaim, owner, [world, token, draft, phase])
}
export const sourceActionMotionCenterClaim = AuthorityOriginalPcMotion.prototype.itemUseCenterClaim
export function readAuthorityOriginalPcActionCenterClaim(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  operation: AuthorityOriginalPcCenterOperation,
): AuthorityOriginalPcActionCenterClaim {
  return Reflect.apply(sourceActionMotionCenterClaim, owner, [world, token, draft, operation])
}
export const sourceActionMotionCleanup = AuthorityOriginalPcMotion.prototype.stageSourceActionCleanup
export const sourceActionVault = AuthorityOriginalPcMotion.prototype.stageSourceActionVault
export function stageAuthorityOriginalPcActionVault(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return Reflect.apply(sourceActionVault, owner, [world, token, draft])
}
export function stageAuthorityOriginalPcActionCleanup(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return Reflect.apply(sourceActionMotionCleanup, owner, [world, token, draft])
}
export const pcNativeFrameTrace = AuthorityOriginalPcMotion.prototype.nativeFrameTrace
export function readAuthorityOriginalPcNativeFrameTrace(
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalPcMotion['nativeFrameTrace']> {
  return Reflect.apply(pcNativeFrameTrace, owner, [draft])
}
export const pcNativeCenterDraft = AuthorityOriginalPcMotion.prototype.hasNativeCenterDraft
export function hasAuthorityOriginalPcNativeCenterDraft(
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(pcNativeCenterDraft, owner, [draft])
}

export const combatExitPose = AuthorityOriginalPcMotion.prototype.assertCombatExitPose
export const combatCommandPose = AuthorityOriginalPcMotion.prototype.assertCombatCommandPose
export function assertAuthorityOriginalPcCombatCommandPose(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['assertCombatCommandPose']>
): void {
  Reflect.apply(combatCommandPose, owner, args)
}
export const deathPose = AuthorityOriginalPcMotion.prototype.assertDeathPose
export function assertAuthorityOriginalPcDeathPose(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['assertDeathPose']>
): void {
  Reflect.apply(deathPose, owner, args)
}
export function assertAuthorityOriginalPcCombatExitPose(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['assertCombatExitPose']>
): void {
  Reflect.apply(combatExitPose, owner, args)
}

export const pcTurnRotation = AuthorityOriginalPcMotion.prototype.stageSourceTurnRotation
export const pcActionTurn = AuthorityOriginalPcMotion.prototype.stageSourceActionTurn,
  pcActionConstructorPose = AuthorityOriginalPcMotion.prototype.assertActionConstructorPose
export function stageAuthorityOriginalPcActionTurn(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['stageSourceActionTurn']>
): 0 | 1 {
  return Reflect.apply(pcActionTurn, owner, args)
}
export function assertAuthorityOriginalPcActionConstructorPose(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['assertActionConstructorPose']>
): void {
  Reflect.apply(pcActionConstructorPose, owner, args)
}
export function stageAuthorityOriginalPcTurnRotation(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['stageSourceTurnRotation']>
): 0 | 1 {
  return Reflect.apply(pcTurnRotation, owner, args)
}

export const stationaryCleanupDraft = AuthorityOriginalPcMotion.prototype.hasStationaryCleanupDraft
export function hasAuthorityOriginalPcStationaryCleanupDraft(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return targetInputMotionApply(stationaryCleanupDraft, owner, [world, draft])
}

export const inventoryPose = AuthorityOriginalPcMotion.prototype.assertInventoryPose
export function assertAuthorityOriginalPcInventoryPose(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  return targetInputMotionApply(inventoryPose, owner, [world, draft])
}
