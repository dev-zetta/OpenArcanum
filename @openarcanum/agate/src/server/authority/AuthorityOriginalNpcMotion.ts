// SPDX-License-Identifier: GPL-3.0-or-later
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
import type { OriginalNpcMotionSnapshot } from './OriginalNpcMotionSnapshot'
export type { OriginalNpcMotionSnapshot } from './OriginalNpcMotionSnapshot'
import {
  advanceOriginalLocomotionFrame,
  createOriginalLocomotionState,
  finishOriginalLocomotion,
  originalLocomotionPose,
  originalLocomotionReachedCenter,
  originalLocomotionFrameDurationMs,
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
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import AuthorityRuntimeReferences, { readAuthorityRuntimeReferenceCandidateMember } from './AuthorityRuntimeReferences'
import AuthorityObjectLights from './AuthorityObjectLights'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import AuthorityOriginalNpcMotionInputs, {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcMotionItemFlagsInputs,
  type AuthorityOriginalNpcMotionInputReading,
} from './AuthorityOriginalNpcMotionInputs'
import {
  assertOriginalNpcMotionContentBindings,
  assertOriginalNpcMotionContentSource,
  assertOriginalNpcMotionRotationWord,
  readOriginalNpcMotionStandingTiming,
  readOriginalNpcMotionClip,
  type OriginalNpcMotionContent,
} from './OriginalNpcMotionContent'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import type {
  AuthorityOriginalNpcRunStep,
  AuthorityOriginalNpcRunOpcode,
  AuthorityOriginalNpcRunStepView,
  AuthorityOriginalNpcRunMotionCapsule,
  AuthorityOriginalNpcRunMotionIntrinsics,
} from './AuthorityOriginalNpcRunQueue'
import type { OriginalRunNativePoint } from './OriginalQueuedRun'
import { planOriginalActorRotation } from './OriginalActorRotation'
import { originalFollowerDirection, originalFollowerRotation } from './OriginalFollowerPolicy'
import {
  preparePartyPlacement,
  applyPartyPlacementWithOriginalNpcPlanningFence,
  type PreparedPartyPlacement,
} from './AuthorityPartyPlacement'
import type { ObjectLightPopulationOperation } from './AuthorityObjectLights'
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

interface OriginalNpcRunQueueBinding {
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly capsule: AuthorityOriginalNpcRunMotionCapsule
  readonly provider: AuthorityOriginalNpcRunMotionIntrinsics
}

export interface AuthorityOriginalNpcMotionOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly actor: AuthorityEntity
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly lights: AuthorityObjectLights
  readonly catalog: OriginalSocialCatalog
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly content: OriginalNpcMotionContent
}
/** JSON facts only. The private standing word is serialized with this
 * image; it includes only the admitted standing word; no route, deadline, handle, Resource epoch or capability is serialized. */
export interface OriginalNpcMotionIdleCheckpoint {
  readonly version: 1
  readonly profile: 'selected-source-npc17106-idle-checkpoint-v1'
  readonly contentIdentity: string
  readonly mapId: string
  readonly sourcePath: string
  readonly currentAid: number
  readonly revision: number
  readonly location: OriginalPoint
}
/** Strict own-DATA parser. This validates an image, never an actor or binding. */
export function readOriginalNpcMotionIdleCheckpoint(input: unknown): OriginalNpcMotionIdleCheckpoint {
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
    'currentAid',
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
    point = values.get('location'),
    sourcePath = values.get('sourcePath'),
    currentAid = values.get('currentAid')
  check(
    values.get('version') === 1 && values.get('profile') === 'selected-source-npc17106-idle-checkpoint-v1',
    'selected idle checkpoint profile required',
  )
  check(
    typeof sourcePath === 'string' &&
      sourcePath.length > 0 &&
      sourcePath.length <= 1024 &&
      !/[\x00-\x1f\x7f]/.test(sourcePath) &&
      typeof currentAid === 'number' &&
      Number.isInteger(currentAid) &&
      currentAid >= 0 &&
      currentAid <= 0xffffffff &&
      currentAid >>> 28 === 2 &&
      ((currentAid >>> 6) & 31) === 0 &&
      ((currentAid >>> 14) & 31) === 0,
    'selected NPC source/standing word required',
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
  return Object.freeze({
    version: 1,
    profile: 'selected-source-npc17106-idle-checkpoint-v1',
    contentIdentity: identity,
    mapId,
    sourcePath,
    currentAid,
    revision,
    location: Object.freeze([x.value, y.value]) as OriginalPoint,
  })
}
/** JSON-only full committed physical lane image. Native Queue/Core process,
 * action counters, event ownership and runtime keys are restored separately by
 * the genuine World. This image grants no callback, actor or Source authority. */
export interface OriginalNpcMotionQueuedCheckpoint {
  readonly version: 1
  readonly profile: 'selected-source-npc17106-queued-motion-checkpoint-v1'
  readonly contentIdentity: string
  readonly mapId: string
  readonly sourcePath: string
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly currentAid: number
  readonly native: boolean
}
function checkpointData(input: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    input !== null &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)),
    'plain queued motion checkpoint DATA required',
  )
  check(Reflect.ownKeys(input).length === keys.length, 'exact queued motion checkpoint fields required')
  const out = Object.create(null) as Record<string, unknown>
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(input, key)
    check(d && Object.hasOwn(d, 'value'), 'queued motion checkpoint own DATA required')
    out[key] = d.value
  }
  return out
}
function checkpointPoint(input: unknown, signed = false): OriginalPoint {
  check(
    !types.isProxy(input) &&
      Array.isArray(input) &&
      Object.getPrototypeOf(input) === Array.prototype &&
      Reflect.ownKeys(input).length === 3 &&
      Object.getOwnPropertyDescriptor(input, 'length')?.value === 2,
    'queued motion checkpoint exact point required',
  )
  const a = Object.getOwnPropertyDescriptor(input, '0'),
    b = Object.getOwnPropertyDescriptor(input, '1'),
    low = signed ? -0x80000000 : 0
  check(
    a &&
      b &&
      Object.hasOwn(a, 'value') &&
      Object.hasOwn(b, 'value') &&
      Number.isSafeInteger(a.value) &&
      Number.isSafeInteger(b.value) &&
      a.value >= low &&
      a.value <= 0x7fffffff &&
      b.value >= low &&
      b.value <= 0x7fffffff,
    'queued motion checkpoint point DATA/range required',
  )
  return Object.freeze([a.value, b.value]) as OriginalPoint
}
/** Strict own-DATA decode only. Deadline is retained exactly: a native queued
 * callback uses its accepted process clock, not the current Script clock. The
 * actual World must join this physical image to its restored Queue/Core lane. */
export function readOriginalNpcMotionQueuedCheckpoint(input: unknown): OriginalNpcMotionQueuedCheckpoint {
  const d = checkpointData(input, [
      'version',
      'profile',
      'contentIdentity',
      'mapId',
      'sourcePath',
      'revision',
      'location',
      'runRequested',
      'locomotion',
      'segmentCompleted',
      'currentAid',
      'native',
    ]),
    m = checkpointData(d.locomotion, [
      'version',
      'mode',
      'direction',
      'frame',
      'dueGameMs',
      'screenOffset',
      'awaitingCenter',
      'segmentTarget',
    ])
  check(
    d.version === 1 && d.profile === 'selected-source-npc17106-queued-motion-checkpoint-v1',
    'selected queued motion checkpoint profile required',
  )
  check(
    typeof d.contentIdentity === 'string' &&
      /^[a-f0-9]{64}$/.test(d.contentIdentity) &&
      typeof d.mapId === 'string' &&
      d.mapId.length > 0 &&
      d.mapId.length <= 256 &&
      d.mapId.trim() === d.mapId &&
      !/[\x00-\x1f\x7f]/.test(d.mapId) &&
      typeof d.sourcePath === 'string' &&
      d.sourcePath.length > 0 &&
      d.sourcePath.length <= 1024 &&
      !/[\x00-\x1f\x7f]/.test(d.sourcePath),
    'queued motion checkpoint source/content/map identity required',
  )
  check(
    typeof d.revision === 'number' &&
      Number.isSafeInteger(d.revision) &&
      d.revision >= 0 &&
      typeof d.runRequested === 'boolean' &&
      typeof d.segmentCompleted === 'boolean' &&
      typeof d.native === 'boolean',
    'queued motion checkpoint revision/flags required',
  )
  check(
    typeof d.currentAid === 'number' &&
      Number.isInteger(d.currentAid) &&
      d.currentAid >= 0 &&
      d.currentAid <= 0xffffffff &&
      d.currentAid >>> 28 === 2,
    'queued motion checkpoint selected current word required',
  )
  check(
    m.version === 1 &&
      (m.mode === null || m.mode === 'walk' || m.mode === 'run') &&
      typeof m.direction === 'number' &&
      Number.isInteger(m.direction) &&
      m.direction >= 0 &&
      m.direction <= 7 &&
      typeof m.frame === 'number' &&
      Number.isInteger(m.frame) &&
      m.frame >= 0 &&
      m.frame <= 31 &&
      typeof m.awaitingCenter === 'boolean',
    'queued motion checkpoint locomotion shape required',
  )
  const animation = (d.currentAid >>> 6) & 31,
    location = checkpointPoint(d.location),
    screenOffset = checkpointPoint(m.screenOffset, true),
    segmentTarget = m.segmentTarget === null ? null : checkpointPoint(m.segmentTarget)
  check(
    (animation === 0 || animation === 1 || animation === 6) &&
      ((d.currentAid >>> 11) & 7) === m.direction &&
      (animation !== 0 || ((d.currentAid >>> 14) & 31) === 0),
    'queued motion checkpoint gait/direction differs from current word',
  )
  if (m.mode === null)
    check(
      m.frame === 0 && m.dueGameMs === null && !m.awaitingCenter && segmentTarget === null,
      'queued motion checkpoint inactive kinematic phase required',
    )
  else
    check(
      typeof m.dueGameMs === 'number' &&
        Number.isSafeInteger(m.dueGameMs) &&
        m.dueGameMs >= 0 &&
        animation === (m.mode === 'walk' ? 1 : 6) &&
        ((d.currentAid >>> 14) & 31) === m.frame &&
        (!m.awaitingCenter || segmentTarget !== null) &&
        (segmentTarget !== null || d.segmentCompleted === true),
      'queued motion checkpoint active word/deadline differs',
    )
  check(
    d.native ? !d.segmentCompleted : (m.mode === 'run') === d.runRequested,
    'queued motion checkpoint native/ordinary phase differs',
  )
  if (d.segmentCompleted)
    check(
      m.mode !== null && !m.awaitingCenter && segmentTarget === null,
      'queued motion checkpoint completed segment phase differs',
    )
  return Object.freeze({
    version: 1,
    profile: 'selected-source-npc17106-queued-motion-checkpoint-v1',
    contentIdentity: d.contentIdentity,
    mapId: d.mapId,
    sourcePath: d.sourcePath,
    revision: d.revision,
    location,
    runRequested: d.runRequested,
    locomotion: Object.freeze({
      version: 1 as const,
      mode: m.mode,
      direction: m.direction as OriginalDirection,
      frame: m.frame,
      dueGameMs: m.dueGameMs as number | null,
      screenOffset,
      awaitingCenter: m.awaitingCenter,
      segmentTarget,
    }),
    segmentCompleted: d.segmentCompleted,
    currentAid: d.currentAid,
    native: d.native,
  })
}
export interface OriginalNpcMotionRotationResult {
  readonly status: 'at-target' | 'written'
  readonly nativeReturn: 0 | 1
  readonly currentAid: number
}
/** Numeric callback writes for the SAME genuine Queue candidate. currentAid is
 * owned by Motion; only rotation writes frame.word(+48), only begin captures
 * originalWord(+50). These facts confer no capability outside the step. */
export type OriginalNpcRunMotionEffectKind = 'center' | 'footstep' | 'slip'
export interface OriginalNpcRunMotionEffect {
  readonly kind: OriginalNpcRunMotionEffectKind
  readonly location: OriginalRunNativePoint
  readonly currentAid: number
  readonly frameOffset: OriginalPoint
}
export interface OriginalNpcMotionRunResult {
  readonly nativeReturn: 0 | 1
  readonly slotFlags: number
  readonly pathFlags: number
  readonly pathIndex: number
  readonly extraTarget: OriginalRunNativePoint | null
  readonly currentAid: number
  readonly frameIntervalMs: number
  readonly runCounter: number
  readonly originalWord?: number
  readonly word?: number
}
export interface OriginalNpcMotionFrameResult {
  readonly status: 'not-due' | 'blocked' | 'advanced' | 'idle'
  readonly crossings: number
  readonly segmentCompleted: boolean
}
export interface PreparedAuthorityOriginalNpcMotion extends PreparedAuthoritySpatialMoves {
  /** Transient plans for the SAME common References/Ground/Light commit. Their
   * DTOs grant no allocation or permission, and expire with this participant. */
  readonly movementOperations: readonly AuthoritySpatialMove[]
  readonly lightOperations: readonly ObjectLightPopulationOperation[]
}
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'
import {
  allocation,
  assertDraft,
  check,
  clock,
  freeze,
  handleFor,
  inputBindings,
  planningDelete,
  planningDescriptor,
  planningEach,
  planningGet,
  planningInstallFences,
  planningLive,
  releasePlanningState,
  resourceEpoch,
  same,
  type AuthorityOriginalNpcMotionPlanningBindings,
  type AuthorityOriginalNpcMotionPlanningInstallFence,
  type AuthorityOriginalNpcMotionPlanningState,
  type PlanningInstallFence,
  type RegistrationBinding,
  type RestoreBinding,
  type State,
  type Work,
  valid,
} from './npc-motion/support'
import {
  _m_capturePlanningState as _capturePlanningStateImpl,
  _m_assertPlanningState as _assertPlanningStateImpl,
  _m__p_installPlanningFence as __p_installPlanningFenceImpl,
  _m_assertPlanningInstallFence as _assertPlanningInstallFenceImpl,
  _m_assertBindings as _assertBindingsImpl,
  _m__p_baseLive as __p_baseLiveImpl,
  _m_bindRunQueue as _bindRunQueueImpl,
  _m_assertRunQueueBindings as _assertRunQueueBindingsImpl,
  _m__p_inputs as __p_inputsImpl,
  _m__p_review as __p_reviewImpl,
  _m_sourceOffset as _sourceOffsetImpl,
  _m_peekCurrentAid as _peekCurrentAidImpl,
  _m_readCurrentAid as _readCurrentAidImpl,
  _m__p_word as __p_wordImpl,
  _m__p_projection as __p_projectionImpl,
  _m__p_idle as __p_idleImpl,
  _m_idleCheckpointSnapshot as _idleCheckpointSnapshotImpl,
  _m_queuedCheckpointSnapshot as _queuedCheckpointSnapshotImpl,
  _m_sourcePose as _sourcePoseImpl,
  _m__p_work as __p_workImpl,
  _m__p_rotate as __p_rotateImpl,
  _m_stageBeginSegment as _stageBeginSegmentImpl,
  _m_stageInterrupt as _stageInterruptImpl,
  _m_stageContinueSegment as _stageContinueSegmentImpl,
  _m__p_crossingAllowed as __p_crossingAllowedImpl,
  _m_stageFrame as _stageFrameImpl,
  _m_stageFinishSegment as _stageFinishSegmentImpl,
  _m_stageNativeRunBegin as _stageNativeRunBeginImpl,
  _m_stageNativeRunUpdate as _stageNativeRunUpdateImpl,
  _m_stageNativeRunMoveCleanup as _stageNativeRunMoveCleanupImpl,
  _m_stageNativeRunRootCleanup as _stageNativeRunRootCleanupImpl,
  _m_stageNativePickupFinish as _stageNativePickupFinishImpl,
  _m_stageNativeRunRotation as _stageNativeRunRotationImpl,
  _m_readNativeRunEffect as _readNativeRunEffectImpl,
  _m__p_nativeEffect as __p_nativeEffectImpl,
  _m__p_nativeStage as __p_nativeStageImpl,
  _m__p_nativeAfter as __p_nativeAfterImpl,
  _m__p_nativeResult as __p_nativeResultImpl,
  _m__p_nativeSource as __p_nativeSourceImpl,
  _m__p_nativeSegmentTarget as __p_nativeSegmentTargetImpl,
  _m__p_movements as __p_movementsImpl,
  _m__p_lightOperations as __p_lightOperationsImpl,
  _m_prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  _m__p_receipt as __p_receiptImpl,
  _m__p_world as __p_worldImpl,
  _m_prepareRegistrationBinding as _prepareRegistrationBindingImpl,
  _m__p_registrationStep as __p_registrationStepImpl,
} from './npc-motion/methods-1'
import {
  _m__p_prepareMotionRestore as __p_prepareMotionRestoreImpl,
  _m__p_restoreStep as __p_restoreStepImpl,
  _m__p_assertCanDispose as __p_assertCanDisposeImpl,
  _m_dispose as _disposeImpl,
} from './npc-motion/methods-2'
export {
  selectOriginalNpcOrdinaryRun,
  type AuthorityOriginalNpcMotionPlanningBindings,
  type AuthorityOriginalNpcMotionPlanningInstallFence,
  type AuthorityOriginalNpcMotionPlanningState,
} from './npc-motion/support'

export default class AuthorityOriginalNpcMotion {
  _p_planningCaps = new Set<object>()
  _p_planningInstall: { readonly fence: AuthorityOriginalNpcMotionPlanningInstallFence; readonly work: Work } | null =
    null
  _p_planningEngine: ScriptEngine | null = null
  _p_runQueueBinding: OriginalNpcRunQueueBinding | null = null
  readonly profile = 'selected-source-npc17106-private-walk-v1' as const
  _p_options: AuthorityOriginalNpcMotionOptions | null
  _p_state: State
  _p_registry: ReadonlyMap<string, Entity> | null
  _p_lease: ReturnType<Manager['captureEntityAllocation']> | null
  _p_epoch: string
  _p_base: AuthorityEntity['base'] | null
  _p_offset: NonNullable<AuthorityEntity['base']['offset']> | null
  _p_offsetFields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }[] = []
  _p_handle: ReturnType<AuthorityRuntimeReferences['handleFor']> | null
  _p_drafts = new WeakMap<ScriptTransactionDraft, Work>()
  _p_readDrafts = new WeakSet<ScriptTransactionDraft>()
  _p_readTokens = new Set<object>()
  _p_pending: Work | null = null
  _p_transitioning = false
  _p_registration: RegistrationBinding | null = null
  _p_registrationReservation: object | null = null
  _p_registrationTransitioning = false
  _p_retiredRegistrations = new WeakSet<object>()
  _p_restore: RestoreBinding | null = null
  _p_restoreReservation: object | null = null
  _p_restoreTransitioning = false
  _p_retiredRestores = new WeakSet<object>()
  constructor(options: AuthorityOriginalNpcMotionOptions) {
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps) &&
        options.actor instanceof Entity &&
        !types.isProxy(options.actor) &&
        options.player instanceof Entity &&
        !types.isProxy(options.player) &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.lights instanceof AuthorityObjectLights &&
        options.inputs instanceof AuthorityOriginalNpcMotionInputs,
      'genuine source world services required',
    )
    this._p_options = Object.freeze({ ...options })
    this._p_registry = options.manager.entities
    this._p_lease = allocation.call(options.manager, options.actor as unknown as Entity)
    this._p_epoch = resourceEpoch(options.resources)
    this._p_base = options.actor.base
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
    inputBindings.call(
      options.inputs,
      options.manager,
      options.map,
      options.player,
      options.actor,
      options.scripts,
      options.resources,
    )
    assertOriginalNpcMotionContentBindings(options.content, options)
    const reading = readAuthorityOriginalNpcMotionInputs(options.inputs, options.actor)
    check(
      reading.profile === 'selected-source-npc17106-17262-motion-inputs-v1' &&
        reading.bodyType === options.content.bodyType,
      'initial genuine Source body family required',
    )
    this._p_handle = handleFor.call(options.references, options.actor)
    check(this._p_handle, 'controlled source execution allocation required')
    this._p_state = freeze({
      revision: 0,
      location: [options.actor.base.location.x, options.actor.base.location.y],
      locomotion: createOriginalLocomotionState(((options.content.sourceAid >>> 11) & 7) as OriginalDirection),
      runRequested: false,
      segmentCompleted: false,
      currentAid: options.content.sourceAid,
      native: false,
    })
    this._p_baseLive()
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
  capturePlanningState(expected: AuthorityOriginalNpcMotionPlanningBindings, draft: ScriptTransactionDraft) {
    return _capturePlanningStateImpl(this, expected, draft)
  }
  assertPlanningState(cap: AuthorityOriginalNpcMotionPlanningState, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') {
    return _assertPlanningStateImpl(this, cap, draft, phase)
  }

  _p_installPlanningFence(work: Work) {
    return __p_installPlanningFenceImpl(this, work)
  }
  assertPlanningInstallFence(fence: AuthorityOriginalNpcMotionPlanningInstallFence, placement?: PreparedPartyPlacement) {
    return _assertPlanningInstallFenceImpl(this, fence, placement)
  }
  _p_closePlanningInstallFence(fence: AuthorityOriginalNpcMotionPlanningInstallFence): void {
    planningDelete.call(planningInstallFences, fence)
    if (this._p_planningInstall?.fence === fence) this._p_planningInstall = null
  }
  _p_releasePlanningStates(): void {
    planningEach.call(this._p_planningCaps, (cap: object) =>
      releasePlanningState(cap as AuthorityOriginalNpcMotionPlanningState),
    )
  }
  _p_scope(): AuthorityOriginalNpcMotionOptions {
    check(this._p_options, 'world owner disposed')
    return this._p_options
  }
  _p_motionWord(s: OriginalLocomotionState): number {
    const base = this._p_scope().content.sourceAid & ~((31 << 6) | (7 << 11) | (31 << 14))
    return (
      (base | ((s.mode === 'walk' ? 1 : s.mode === 'run' ? 6 : 0) << 6) | (s.direction << 11) | (s.frame << 14)) >>> 0
    )
  }
  _p_resourceProfile() {
    return this._p_scope().content.prototypeId === 17106 ? 'original-npc84-64' : 'original-npc85-71'
  }
  /** Cold same-allocation word for canonical AID enrollment, not a caller word. */
  initialCurrentAid(actor: AuthorityEntity): number {
    const o = this._p_baseLive(),
      s = this._p_state
    check(
      actor === o.actor && s.revision === 0 && s.currentAid === o.content.sourceAid,
      'initial genuine motion word required',
    )
    this._p_idle(s)
    return o.content.sourceAid
  }
  /** Private identity pairing for a genuine downstream host. This reads no
   * stats, current word, mutable snapshot or provider during derived phases. */
  assertBindings(expected: Pick<
      AuthorityOriginalNpcMotionOptions,
      'manager' | 'map' | 'player' | 'actor' | 'scripts' | 'resources' | 'references'
    > & { readonly inputs?: AuthorityOriginalNpcMotionInputs }) {
    return _assertBindingsImpl(this, expected)
  }
  _p_baseLive(expectedRegistry = this._p_registry, expectedEpoch = this._p_epoch, expectedHandle = this._p_handle) {
    return __p_baseLiveImpl(this, expectedRegistry, expectedEpoch, expectedHandle)
  }
  /** Trusted one-use private-World setup only. Frozen shape is not Source
   * authority: the genuine World independently authenticates the Queue capsule
   * brand and retained exact tuple before every Source native entry/finalizer. */
  bindRunQueue(queue: AuthorityOriginalNpcRunQueue, capsule: AuthorityOriginalNpcRunMotionCapsule, provider: AuthorityOriginalNpcRunMotionIntrinsics) {
    return _bindRunQueueImpl(this, queue, capsule, provider)
  }
  /** Identity only: World separately invokes the genuine Queue capsule reader. */
  assertRunQueueBindings(queue: AuthorityOriginalNpcRunQueue, capsule: AuthorityOriginalNpcRunMotionCapsule, provider: AuthorityOriginalNpcRunMotionIntrinsics) {
    return _assertRunQueueBindingsImpl(this, queue, capsule, provider)
  }
  _p_runBinding(): OriginalNpcRunQueueBinding {
    this._p_scope()
    check(this._p_runQueueBinding, 'native Queue provider has not been bound by the private World')
    return this._p_runQueueBinding
  }
  _p_assertNativeStep(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
    phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
  ): void {
    const b = this._p_runBinding()
    b.provider.assertStep(b.capsule, step, this, draft, opcode, phase)
  }
  _p_readNativeStep(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
  ): AuthorityOriginalNpcRunStepView {
    const b = this._p_runBinding()
    return b.provider.readStep(b.capsule, step, this, draft, opcode)
  }
  _p_nativeAdjacent(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
    direction: number,
  ): OriginalRunNativePoint | null {
    const b = this._p_runBinding()
    return b.provider.adjacent(b.capsule, step, this, draft, location, direction)
  }
  _p_nativeEffort(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    cost: number,
    kind: 'begin' | 'center' | 'crossing',
  ): 1 {
    const b = this._p_runBinding()
    return b.provider.effort(b.capsule, step, this, draft, cost, kind)
  }
  _p_nativeCenter(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
  ): Readonly<{ trapped: boolean; slipped: boolean }> {
    const b = this._p_runBinding()
    return b.provider.center(b.capsule, step, this, draft, location)
  }
  _p_nativeFootstep(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): void {
    const b = this._p_runBinding()
    b.provider.footstep(b.capsule, step, this, draft)
  }
  _p_nativeSlip(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): void {
    const b = this._p_runBinding()
    b.provider.slip(b.capsule, step, this, draft)
  }
  _p_profile(reading: AuthorityOriginalNpcMotionInputReading): OriginalLocomotionProfile {
    const o = this._p_scope()
    return validateOriginalLocomotionProfile({
      semantics: 'reviewed-ordinary-critter-v1',
      bodyType: reading.bodyType,
      speed: reading.speed,
      clips: { walk: readOriginalNpcMotionClip(o.content, 'walk'), run: readOriginalNpcMotionClip(o.content, 'run') },
    })
  }
  _p_inputs(draft?: ScriptTransactionDraft, itemFlagsDraft?: ScriptTransactionDraft) {
    return __p_inputsImpl(this, draft, itemFlagsDraft)
  }
  _p_at(state: State): void {
    const o = this._p_baseLive()
    check(
      o.actor.base.location.x === state.location[0] && o.actor.base.location.y === state.location[1],
      'accepted physical location changed',
    )
  }
  _p_review(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false) {
    return __p_reviewImpl(this, work, phase, input)
  }
  /** Pure host offset dispatcher used by Ground/Lights inside common apply.
   * It does not recurse through ordinary Aid/Inputs stat snapshots. */
  sourceOffset(actor: AuthorityEntity) {
    return _sourceOffsetImpl(this, actor)
  }
  /** Pure derived-phase read: the same exact generation/phase rules as offset.
   * Ordinary input queries use readCurrentAid; this never invokes Resources. */
  peekCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft, expectedGeneration?: AuthorityOriginalSourceRestoreGeneration) {
    return _peekCurrentAidImpl(this, actor, draft, expectedGeneration)
  }
  /** Fresh actor/input read plus a genuine draft lifetime receipt. */
  readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readCurrentAidImpl(this, actor, draft)
  }
  _p_word(draft?: ScriptTransactionDraft) {
    return __p_wordImpl(this, draft)
  }
  _p_projection() {
    return __p_projectionImpl(this)
  }
  /** Ordinary query reader for an exactly paired source admission owner.
   * Return the genuine Aid value, never a word reconstructed from public pose.
   * Pending common work refuses; offset-only derived phases use sourceOffset. */
  sourceCurrentAid(actor: AuthorityEntity): number | null {
    const o = this._p_scope()
    if (actor !== o.actor) return null
    const { state } = this._p_projection(),
      current = this._p_word()
    check(this._p_state === state && current === state.currentAid, 'motion word changed during ordinary source query')
    return current
  }
  snapshot(): OriginalNpcMotionSnapshot {
    const { state } = this._p_projection(),
      { native: _native, ...facts } = structuredClone(state)
    return Object.freeze({ profile: this.profile, ...facts })
  }
  _p_idle(state: State, standing = true) {
    return __p_idleImpl(this, state, standing)
  }
  idleCheckpointSnapshot() {
    return _idleCheckpointSnapshotImpl(this)
  }
  /** Full physical image only while the actual private Queue capsule is
   * retained. No step token, native process, action accounting or key is minted. */
  queuedCheckpointSnapshot() {
    return _queuedCheckpointSnapshotImpl(this)
  }
  _p_queuedState(state: State): void {
    const o = this._p_scope()
    assertOriginalNpcMotionRotationWord(o.content, state.currentAid)
    check(
      ((state.currentAid >>> 11) & 7) === state.locomotion.direction,
      'queued motion current word/kinematic direction differs',
    )
    if (state.locomotion.mode !== null)
      check(state.currentAid === this._p_motionWord(state.locomotion), 'queued motion active frame/current word differs')
  }
  sourcePose() {
    return _sourcePoseImpl(this)
  }
  _p_work(draft: ScriptTransactionDraft) {
    return __p_workImpl(this, draft)
  }
  _p_stage<T>(draft: ScriptTransactionDraft, action: (work: Work) => T, native = false): T {
    check(!this._p_runQueueBinding || native, 'bound native Queue owns NPC motion operations')
    check(!this._p_transitioning, 'motion operation is nonreentrant')
    this._p_transitioning = true
    try {
      assertDraft.call(this._p_scope().scripts.engine, draft)
      return draft.guard(() => action(this._p_work(draft)))
    } finally {
      this._p_transitioning = false
    }
  }
  /** Trusted SourceWorld plumbing, not a ScriptGame/native-mode grant. The
   * genuine World endpoint owns explicit realtime mode0 and wraps every common
   * phase. A retarget may retain a genuine completed segment's gait/frame,
   * deadline and offset. A segment still in flight cannot be reinterpreted as
   * this goal35 boundary. The caller owns the raw30 continuation, which the
   * ordinary native animation queue scales to240 game milliseconds. */
  stageRotationStep(requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
    return this._p_rotate(requested, draft, false)
  }
  /** Distinct42C650 cleanup: exact target, native1 also when already equal.
   * This preserves the current word's animation/frame and accepted offset.
   * Root42B090's Standing/frame0/offset0 cleanup is a different operation. */
  stageRotationCleanup(requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
    return this._p_rotate(requested, draft, true)
  }
  _p_rotate(requested: number, draft: ScriptTransactionDraft, cleanup: boolean) {
    return __p_rotateImpl(this, requested, draft, cleanup)
  }
  hasRotationDraftOperations(draft: ScriptTransactionDraft): boolean {
    const work = this._p_drafts.get(draft)
    if (!work) return false
    this._p_review(work, 'preparing')
    return work.rotation === true
  }
  /** Passive Source-finalizer observation; the actual World must reject any
   * native work when no exact privately owned Queue/capsule is installed. */
  hasNativeRunDraftOperations(draft: ScriptTransactionDraft): boolean {
    const work = this._p_drafts.get(draft)
    if (!work) return false
    check(
      this._p_pending === work && (work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied'),
      'native Motion draft prefix was superseded',
    )
    return work.native !== undefined
  }

  stageBeginSegment(target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false) {
    return _stageBeginSegmentImpl(this, target, draft, runRequested)
  }
  /** Host route cancellation/blocking interrupts conscious active Walk/Run.
   * Unlike normal finish, stop keeps the last ACCEPTED source offset. The
   * deadline and old segment are retired atomically with Stand/frame0; neither
   * future clock reads nor a stale route can advance the interrupted phase. */
  stageInterrupt(draft: ScriptTransactionDraft) {
    return _stageInterruptImpl(this, draft)
  }
  /** Native straight continuation retains frame/deadline/overshoot. A turn
   * is allowed only after the previous segment's actual center callback. */
  stageContinueSegment(target: OriginalPoint, draft: ScriptTransactionDraft) {
    return _stageContinueSegmentImpl(this, target, draft)
  }
  _p_crossingAllowed(work: Work, from: OriginalPoint, to: OriginalPoint) {
    return __p_crossingAllowedImpl(this, work, from, to)
  }
  stageFrame(draft: ScriptTransactionDraft) {
    return _stageFrameImpl(this, draft)
  }
  stageFinishSegment(draft: ScriptTransactionDraft) {
    return _stageFinishSegmentImpl(this, draft)
  }
  /** This method has no raw-path or raw-word overload. The private genuine
   * Queue mints the step only when its closed callback is actually reached. */
  stageNativeRunBegin(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft) {
    return _stageNativeRunBeginImpl(this, step, draft)
  }
  /** Exact ordinary4305D0 batch callback: frame, center/cursor, internal turn
   * and original-animation restoration all belong to ONE physical Work. */
  stageNativeRunUpdate(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft) {
    return _stageNativeRunUpdateImpl(this, step, draft)
  }
  /**430F20 deliberately discards its composed Stand. It NEVER installs it. */
  stageNativeRunMoveCleanup(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft) {
    return _stageNativeRunMoveCleanupImpl(this, step, draft)
  }
  /**42B090 cleanup operates on the actual accepted offset, even midflight.
   * It installs Stand/frame0/offset0 at CURRENT LOCATION, never target snap. */
  stageNativeRunRootCleanup(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft) {
    return _stageNativeRunRootCleanupImpl(this, step, draft)
  }
  /**42BD40 for the genuine Queue16:1 opcode grant. That frozen row supplies
   * literal animation0; inherited frame.opaque7 is not its argument. Preserve
   * LOCATION/accepted offset/rotation and retire only derived locomotion. */
  stageNativePickupFinish(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft) {
    return _stageNativePickupFinishImpl(this, step, draft)
  }
  /** Queue-only35 rotation preserves any already accepted offset/gait/frame.
   * Standalone SourceWorld rotation endpoints keep their narrower admission. */
  stageNativeRunRotation(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft, cleanup: boolean) {
    return _stageNativeRunRotationImpl(this, step, draft, cleanup)
  }
  /** Captured intrinsic for the Queue's concrete effect functions. An arbitrary
   * location/word tuple does not create this claim: only the actual current
   * private Work can expose it synchronously at its reached native call point. */
  readNativeRunEffect(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft, kind: OriginalNpcRunMotionEffectKind) {
    return _readNativeRunEffectImpl(this, step, draft, kind)
  }
  _p_nativeEffect<T>(work: Work, kind: OriginalNpcRunMotionEffectKind, location: OriginalPoint, currentAid: number, frameOffset: OriginalPoint, body: () => T) {
    return __p_nativeEffectImpl(this, work, kind, location, currentAid, frameOffset, body)
  }
  _p_nativeStage(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft, opcode: AuthorityOriginalNpcRunOpcode, action: (work: Work, view: AuthorityOriginalNpcRunStepView) => OriginalNpcMotionRunResult) {
    return __p_nativeStageImpl(this, step, draft, opcode, action)
  }
  _p_nativeAfter(work: Work, location: OriginalPoint, locomotion: OriginalLocomotionState, currentAid: number, runRequested: boolean) {
    return __p_nativeAfterImpl(this, work, location, locomotion, currentAid, runRequested)
  }
  _p_nativeResult(work: Work, view: AuthorityOriginalNpcRunStepView, nativeReturn: 0 | 1, changes: Partial<Omit<OriginalNpcMotionRunResult, 'nativeReturn' | 'currentAid'>> = {}) {
    return __p_nativeResultImpl(this, work, view, nativeReturn, changes)
  }
  _p_nativeDirection(buffer: readonly number[], index: number): OriginalDirection {
    const value = buffer[index]
    check(
      Number.isInteger(index) && index >= 0 && Number.isInteger(value) && value! >= 0 && value! <= 7,
      'actual retained native direction byte required',
    )
    return value as OriginalDirection
  }
  _p_nativePoint(point: OriginalPoint): OriginalRunNativePoint {
    return Object.freeze({ low: point[1], high: point[0] })
  }
  _p_nativeSource(point: OriginalRunNativePoint) {
    return __p_nativeSourceImpl(this, point)
  }
  _p_nativeSegmentTarget(location: OriginalPoint, direction: OriginalDirection) {
    return __p_nativeSegmentTargetImpl(this, location, direction)
  }
  _p_nativeDue(view: AuthorityOriginalNpcRunStepView, rawDelay: number): number {
    const process = view.process,
      base = process.scheduleBase === 'current' ? process.animationMs : process.eventMs,
      due = base + rawDelay * 8
    check(
      Number.isSafeInteger(rawDelay) && rawDelay >= 1 && Number.isSafeInteger(due) && due >= 0,
      'native accepted animation deadline overflow',
    )
    return due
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
  _p_close(work: Work, phase: 'published' | 'undone' | 'discarded'): void {
    work.phase = phase
    work.placement = undefined
    work.native = undefined
    work.nativeSteps = undefined
    work.cleanupChain = undefined
    if (this._p_pending === work) this._p_pending = null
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
  prepareRegistrationBinding(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity) {
    return _prepareRegistrationBindingImpl(this, generation, target)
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
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    image: unknown,
  ): PreparedAuthorityOriginalSourceBinding {
    return this._p_prepareMotionRestore(generation, target, image)
  }
  /** Active queued restore is selected only by the real World Run binding.
   * The caller's location is a checked prospective physical placement, never
   * a provider/grant; installed review requires that exact real actor LOCATION. */
  prepareQueuedRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    image: unknown,
    location: OriginalPoint,
  ): PreparedAuthorityOriginalSourceBinding {
    this._p_runBinding()
    return this._p_prepareMotionRestore(generation, target, image, checkpointPoint(location))
  }
  _p_prepareMotionRestore(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity, image: unknown, queuedLocation?: OriginalPoint) {
    return __p_prepareMotionRestoreImpl(this, generation, target, image, queuedLocation)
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
  _p_assertCanDispose() {
    return __p_assertCanDisposeImpl(this)
  }
  /** Pure preflight: the World calls this before retiring the paired Queue. */
  assertCanDispose(): void {
    this._p_assertCanDispose()
  }
  dispose() {
    return _disposeImpl(this)
  }
}
export type ReceiptOperation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'

export const motionBindings = AuthorityOriginalNpcMotion.prototype.assertBindings
export function assertAuthorityOriginalNpcMotionBindings(
  owner: AuthorityOriginalNpcMotion,
  expected: Pick<
    AuthorityOriginalNpcMotionOptions,
    'manager' | 'map' | 'player' | 'actor' | 'scripts' | 'resources' | 'references'
  > & { readonly inputs?: AuthorityOriginalNpcMotionInputs },
): void {
  motionBindings.call(owner, expected)
}

// Capture after class initialization. Queue imports this function without
// touching the Motion constructor during the reciprocal module initialization.
export const currentAidReader = AuthorityOriginalNpcMotion.prototype.readCurrentAid
export function readAuthorityOriginalNpcCurrentAid(
  owner: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  return currentAidReader.call(owner, actor, draft)
}

// Pure Source admission/derived readers retain their original semantics.
// These deferred function declarations also break Editor's eager Motion edge.
export const sourceOffsetReader = AuthorityOriginalNpcMotion.prototype.sourceOffset,
  sourceAidReader = AuthorityOriginalNpcMotion.prototype.sourceCurrentAid
export function readAuthorityOriginalNpcSourceOffset(
  owner: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
): OriginalPoint | null {
  return sourceOffsetReader.call(owner, actor)
}
export function readAuthorityOriginalNpcSourceCurrentAid(
  owner: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
): number | null {
  return sourceAidReader.call(owner, actor)
}

export const nativeRunEffect = AuthorityOriginalNpcMotion.prototype.readNativeRunEffect
export function readAuthorityOriginalNpcRunMotionEffect(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
  kind: OriginalNpcRunMotionEffectKind,
): OriginalNpcRunMotionEffect {
  return nativeRunEffect.call(owner, step, draft, kind)
}

// Capture only after the class is initialized. Queue imports these function
// declarations and a TYPE-only Motion class; it never reads this prototype
// during its module evaluation through Motion -> Queue -> Motion.
export const nativeRunBegin = AuthorityOriginalNpcMotion.prototype.stageNativeRunBegin,
  nativeRunUpdate = AuthorityOriginalNpcMotion.prototype.stageNativeRunUpdate,
  nativeRunMoveCleanup = AuthorityOriginalNpcMotion.prototype.stageNativeRunMoveCleanup,
  nativeRunRootCleanup = AuthorityOriginalNpcMotion.prototype.stageNativeRunRootCleanup,
  nativePickupFinish = AuthorityOriginalNpcMotion.prototype.stageNativePickupFinish,
  nativeRunRotation = AuthorityOriginalNpcMotion.prototype.stageNativeRunRotation
export function stageAuthorityOriginalNpcRunBegin(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return nativeRunBegin.call(owner, step, draft)
}
export function stageAuthorityOriginalNpcRunUpdate(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return nativeRunUpdate.call(owner, step, draft)
}
export function stageAuthorityOriginalNpcRunMoveCleanup(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return nativeRunMoveCleanup.call(owner, step, draft)
}
export function stageAuthorityOriginalNpcRunRootCleanup(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return nativeRunRootCleanup.call(owner, step, draft)
}
export function stageAuthorityOriginalNpcPickupFinish(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return nativePickupFinish.call(owner, step, draft)
}
export function stageAuthorityOriginalNpcRunRotation(
  owner: AuthorityOriginalNpcMotion,
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
  cleanup: boolean,
): OriginalNpcMotionRunResult {
  return nativeRunRotation.call(owner, step, draft, cleanup)
}

// Complete deferred consumer bridge. Consumers import function declarations;
// captured class intrinsics are touched only after this class has initialized.
export const nativeAidPeek = AuthorityOriginalNpcMotion.prototype.peekCurrentAid,
  nativePrepareWorld = AuthorityOriginalNpcMotion.prototype.prepareFinalizedWorld,
  nativeRotationStep = AuthorityOriginalNpcMotion.prototype.stageRotationStep,
  nativeRotationCleanup = AuthorityOriginalNpcMotion.prototype.stageRotationCleanup,
  nativeHasRotation = AuthorityOriginalNpcMotion.prototype.hasRotationDraftOperations,
  nativeIdleCheckpoint = AuthorityOriginalNpcMotion.prototype.idleCheckpointSnapshot,
  nativeQueuedCheckpoint = AuthorityOriginalNpcMotion.prototype.queuedCheckpointSnapshot,
  nativeQueuedRestore = AuthorityOriginalNpcMotion.prototype.prepareQueuedRestoreBinding,
  nativePrepareRegistration = AuthorityOriginalNpcMotion.prototype.prepareRegistrationBinding,
  nativePrepareRestore = AuthorityOriginalNpcMotion.prototype.prepareRestoreBinding,
  nativeDispose = AuthorityOriginalNpcMotion.prototype.dispose,
  nativeCanDispose = AuthorityOriginalNpcMotion.prototype.assertCanDispose
export function peekAuthorityOriginalNpcCurrentAid(
  owner: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  expectedGeneration?: AuthorityOriginalSourceRestoreGeneration,
): number | null {
  return nativeAidPeek.call(owner, actor, draft, expectedGeneration)
}
export function prepareAuthorityOriginalNpcMotionFinalizedWorld(
  owner: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcMotion | undefined {
  return nativePrepareWorld.call(owner, draft)
}
export function stageAuthorityOriginalNpcRotationStep(
  owner: AuthorityOriginalNpcMotion,
  requested: number,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRotationResult {
  return nativeRotationStep.call(owner, requested, draft)
}
export function stageAuthorityOriginalNpcRotationCleanup(
  owner: AuthorityOriginalNpcMotion,
  requested: number,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRotationResult {
  return nativeRotationCleanup.call(owner, requested, draft)
}
export function hasAuthorityOriginalNpcRotationDraftOperations(
  owner: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return nativeHasRotation.call(owner, draft)
}
export function readAuthorityOriginalNpcIdleCheckpoint(
  owner: AuthorityOriginalNpcMotion,
): OriginalNpcMotionIdleCheckpoint {
  return nativeIdleCheckpoint.call(owner)
}
export function snapshotAuthorityOriginalNpcQueuedMotion(
  owner: AuthorityOriginalNpcMotion,
): OriginalNpcMotionQueuedCheckpoint {
  return nativeQueuedCheckpoint.call(owner)
}
export function prepareAuthorityOriginalNpcQueuedMotionRestore(
  owner: AuthorityOriginalNpcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  image: unknown,
  location: OriginalPoint,
): PreparedAuthorityOriginalSourceBinding {
  return nativeQueuedRestore.call(owner, generation, target, image, location)
}
export function prepareAuthorityOriginalNpcMotionRegistration(
  owner: AuthorityOriginalNpcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
): PreparedAuthorityOriginalSourceBinding {
  return nativePrepareRegistration.call(owner, generation, target)
}
export function prepareAuthorityOriginalNpcMotionRestore(
  owner: AuthorityOriginalNpcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  image: unknown,
): PreparedAuthorityOriginalSourceBinding {
  return nativePrepareRestore.call(owner, generation, target, image)
}
export function disposeAuthorityOriginalNpcMotion(owner: AuthorityOriginalNpcMotion): void {
  nativeDispose.call(owner)
}
export function assertAuthorityOriginalNpcMotionCanDispose(owner: AuthorityOriginalNpcMotion): void {
  nativeCanDispose.call(owner)
}

export const bindNativeRunQueue = AuthorityOriginalNpcMotion.prototype.bindRunQueue,
  assertNativeRunQueue = AuthorityOriginalNpcMotion.prototype.assertRunQueueBindings
export function bindAuthorityOriginalNpcMotionRunQueue(
  owner: AuthorityOriginalNpcMotion,
  queue: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  bindNativeRunQueue.call(owner, queue, capsule, provider)
}
export function assertAuthorityOriginalNpcMotionRunQueueBindings(
  owner: AuthorityOriginalNpcMotion,
  queue: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  assertNativeRunQueue.call(owner, queue, capsule, provider)
}

export const hasNativeRunDraft = AuthorityOriginalNpcMotion.prototype.hasNativeRunDraftOperations
export function hasAuthorityOriginalNpcNativeRunDraftOperations(
  owner: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return hasNativeRunDraft.call(owner, draft)
}

export const capturePlanningMotion = AuthorityOriginalNpcMotion.prototype.capturePlanningState,
  assertPlanningMotion = AuthorityOriginalNpcMotion.prototype.assertPlanningState
export function captureAuthorityOriginalNpcMotionPlanningState(
  owner: AuthorityOriginalNpcMotion,
  expected: AuthorityOriginalNpcMotionPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionPlanningState {
  return capturePlanningMotion.call(owner, expected, draft)
}
export function assertAuthorityOriginalNpcMotionPlanningState(
  cap: AuthorityOriginalNpcMotionPlanningState,
  owner: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertPlanningMotion.call(owner, cap, draft, phase)
}

export const assertMotionPlanningInstallFence = AuthorityOriginalNpcMotion.prototype.assertPlanningInstallFence
export function assertAuthorityOriginalNpcMotionPlanningInstallFence(
  fence: AuthorityOriginalNpcMotionPlanningInstallFence,
  placement?: PreparedPartyPlacement,
): void {
  const state = planningGet.call(planningInstallFences, fence) as PlanningInstallFence | undefined,
    owner = state && planningLive(state.owner)
  check(owner, 'foreign or expired planning install fence')
  assertMotionPlanningInstallFence.call(owner, fence, placement)
}
