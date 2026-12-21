// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../../shared/entity/OwnedRegistryGeneration'
import Manager from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { OriginalNpcMotionSnapshot } from '../OriginalNpcMotionSnapshot'
export type { OriginalNpcMotionSnapshot } from '../OriginalNpcMotionSnapshot'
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
} from '../../../shared/ai/OriginalLocomotion'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import AuthorityRuntimeReferences, { readAuthorityRuntimeReferenceCandidateMember } from '../AuthorityRuntimeReferences'
import AuthorityObjectLights from '../AuthorityObjectLights'
import type { OriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import AuthorityOriginalNpcMotionInputs, {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcMotionItemFlagsInputs,
  type AuthorityOriginalNpcMotionInputReading,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  assertOriginalNpcMotionContentBindings,
  assertOriginalNpcMotionContentSource,
  assertOriginalNpcMotionRotationWord,
  readOriginalNpcMotionStandingTiming,
  readOriginalNpcMotionClip,
  type OriginalNpcMotionContent,
} from '../OriginalNpcMotionContent'
import type AuthorityOriginalNpcRunQueue from '../AuthorityOriginalNpcRunQueue'
import type {
  AuthorityOriginalNpcRunStep,
  AuthorityOriginalNpcRunOpcode,
  AuthorityOriginalNpcRunStepView,
  AuthorityOriginalNpcRunMotionCapsule,
  AuthorityOriginalNpcRunMotionIntrinsics,
} from '../AuthorityOriginalNpcRunQueue'
import type { OriginalRunNativePoint } from '../OriginalQueuedRun'
import { planOriginalActorRotation } from '../OriginalActorRotation'
import { originalFollowerDirection, originalFollowerRotation } from '../OriginalFollowerPolicy'
import {
  preparePartyPlacement,
  applyPartyPlacementWithOriginalNpcPlanningFence,
  type PreparedPartyPlacement,
} from '../AuthorityPartyPlacement'
import type { ObjectLightPopulationOperation } from '../AuthorityObjectLights'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import type { AuthorityEntity, AuthorityMap, Position } from '../AuthorityTypes'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'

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
} from '../AuthorityRawPlanningData'
import AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'
import {
  allocation,
  assertDraft,
  check,
  clock,
  fail,
  flagHas,
  freeze,
  handleFor,
  hasTravel,
  inputBindings,
  invalidateWord,
  npcOwnedRegistryGet,
  npcOwnedRegistryMetadata,
  npcOwnedRegistryValues,
  planningAdd,
  planningAssertEngine,
  planningCap,
  planningCaptureEngine,
  planningDescriptor,
  planningGet,
  planningInstallFences,
  planningLive,
  planningReleaseEngine,
  planningSame,
  planningSet,
  planningStates,
  planningTarget,
  planningTuple,
  planningWeak,
  queueCapsuleDeref,
  resolve,
  resourceEpoch,
  same,
  sameInputs,
  selectOriginalNpcOrdinaryRun,
  valid,
  type AuthorityOriginalNpcMotionPlanningBindings,
  type AuthorityOriginalNpcMotionPlanningInstallFence,
  type AuthorityOriginalNpcMotionPlanningState,
  type PlanningInstallFence,
  type PlanningState,
  type State,
  type Work,
} from './support'
import {
  assertMotionPlanningInstallFence,
  sourceOffsetReader,
  type ReceiptOperation,
} from '../AuthorityOriginalNpcMotion'

export function _m_capturePlanningState(_self: AuthorityOriginalNpcMotion, 
  expected: AuthorityOriginalNpcMotionPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionPlanningState {
  const o = _self._p_scope(),
    engine = _self._p_planningEngine
  check(
    engine &&
      !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'quiescent planning motion owner required',
  )
  planningTuple(expected, o)
  const raw = planningRawCreate()
  let proof: ScriptNativePlanningState | undefined
  try {
    check(planningRawOwn(raw, o.scripts, 'engine') === engine, 'planning Engine identity changed')
    for (let index = 0; index < _self._p_offsetFields.length; index++) {
      const edge = _self._p_offsetFields[index]!
      check(
        planningSame(edge.descriptor, planningDescriptor(planningTarget(edge.object), edge.key)),
        'admitted source offset descriptor changed',
      )
      planningRawOwn(raw, edge.object, edge.key)
    }
    const state = _self._p_state,
      offset = state.locomotion.screenOffset
    check(
      offset.length === 2 &&
        Number.isInteger(offset[0]) &&
        Number.isInteger(offset[1]) &&
        offset[0] >= -0x80000000 &&
        offset[0] <= 0x7fffffff &&
        offset[1] >= -0x80000000 &&
        offset[1] <= 0x7fffffff,
      'signed32 private planning offset required',
    )
    proof = planningCaptureEngine.call(engine, draft).proof
    const cap = planningCap(
        Object.freeze({
          actor: new WeakRef(o.actor),
          offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
          currentAid: state.currentAid,
        }),
      ),
      values = [
        _self._p_options,
        _self._p_state,
        _self._p_registry,
        _self._p_lease,
        _self._p_base,
        _self._p_offset,
        _self._p_offsetFields,
        _self._p_handle,
        _self._p_runQueueBinding,
      ] as const,
      roots: (WeakRef<object> | null)[] = []
    for (let index = 0; index < values.length; index++) roots[index] = planningWeak(values[index]!)
    planningSet.call(planningStates, cap, {
      owner: new WeakRef(_self),
      draft: new WeakRef(draft),
      engine: new WeakRef(engine),
      engineProof: proof,
      raw,
      caps: new WeakRef(_self._p_planningCaps),
      roots,
      epoch: _self._p_epoch,
    })
    planningAdd.call(_self._p_planningCaps, cap)
    return cap
  } catch (error) {
    if (proof) planningReleaseEngine.call(engine, proof)
    planningRawDispose(raw)
    throw error
  }
}

export function _m_assertPlanningState(_self: AuthorityOriginalNpcMotion, 
  cap: AuthorityOriginalNpcMotionPlanningState,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined
  check(
    state &&
      planningLive(state.owner) === _self &&
      planningLive(state.draft) === draft &&
      (phase === 'pre-motion' || phase === 'outer-undo'),
    'foreign or expired planning motion state',
  )
  const roots = [
    _self._p_options,
    _self._p_state,
    _self._p_registry,
    _self._p_lease,
    _self._p_base,
    _self._p_offset,
    _self._p_offsetFields,
    _self._p_handle,
    _self._p_runQueueBinding,
  ]
  for (let index = 0; index < roots.length; index++)
    check(
      roots[index] === (state.roots[index] === null ? null : planningLive(state.roots[index]!)),
      'planning motion private prefix changed',
    )
  const installing = _self._p_planningInstall,
    installWork = installing?.work,
    actualInstall =
      phase === 'pre-motion' &&
      installWork !== undefined &&
      installWork === _self._p_pending &&
      installWork.phase === 'sealed' &&
      installWork.receiptApplied &&
      installWork.before === _self._p_state
  check(
    _self._p_planningEngine === planningLive(state.engine) &&
      _self._p_epoch === state.epoch &&
      (!_self._p_transitioning || actualInstall) &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'planning motion private prefix changed',
  )
  const work = planningGet.call(_self._p_drafts, draft) as Work | undefined
  if (phase === 'pre-motion')
    check(
      work
        ? _self._p_pending === work &&
            work.before === _self._p_state &&
            (work.phase === 'preparing' || work.phase === 'sealed')
        : _self._p_pending === null,
      'planning motion belongs to another pending work',
    )
  else
    check(
      _self._p_pending === null &&
        (!work || (work.before === _self._p_state && (work.phase === 'undone' || work.phase === 'discarded'))),
      'planning motion is not fully rewound',
    )
  planningRawAssert(state.raw)
  planningAssertEngine.call(_self._p_planningEngine!, state.engineProof, draft, phase === 'outer-undo')
}

export function _m__p_installPlanningFence(_self: AuthorityOriginalNpcMotion, work: Work): AuthorityOriginalNpcMotionPlanningInstallFence {
  const native = work.native,
    binding = _self._p_runBinding()
  check(
    native &&
      _self._p_transitioning &&
      !_self._p_planningInstall &&
      _self._p_pending === work &&
      work.phase === 'sealed' &&
      work.receiptApplied &&
      _self._p_state === work.before,
    'actual sealed native apply required for planning fence',
  )
  const fence = Object.freeze({}) as AuthorityOriginalNpcMotionPlanningInstallFence
  planningSet.call(planningInstallFences, fence, {
    owner: new WeakRef(_self),
    work: new WeakRef(work),
    placement: work.placement ? new WeakRef(work.placement) : null,
    step: new WeakRef(native.step),
    draft: new WeakRef(native.draft),
    capsule: new WeakRef(binding.capsule),
    provider: new WeakRef(binding.provider),
    used: false,
  })
  _self._p_planningInstall = { fence, work }
  return fence
}

export function _m_assertPlanningInstallFence(_self: AuthorityOriginalNpcMotion, 
  fence: AuthorityOriginalNpcMotionPlanningInstallFence,
  placement?: PreparedPartyPlacement,
): void {
  const state = planningGet.call(planningInstallFences, fence) as PlanningInstallFence | undefined,
    active = _self._p_planningInstall,
    work = active?.work,
    binding = _self._p_runBinding()
  check(
    state &&
      planningLive(state.owner) === _self &&
      active?.fence === fence &&
      work &&
      planningLive(state.work) === work &&
      !state.used &&
      _self._p_transitioning &&
      _self._p_pending === work &&
      work.phase === 'sealed' &&
      work.receiptApplied &&
      _self._p_state === work.before &&
      work.native &&
      work.placement === placement &&
      (state.placement === null ? placement === undefined : planningLive(state.placement) === placement) &&
      planningLive(state.step) === work.native.step &&
      planningLive(state.draft) === work.native.draft &&
      planningLive(state.capsule) === binding.capsule &&
      planningLive(state.provider) === binding.provider,
    'foreign, expired, replayed or misplaced planning install fence',
  )
  state.used = true
  // Fixed genuine Queue intrinsic; Root Queue owns the raw Route image tail.
  binding.provider.planningInstall(binding.capsule, work.native.step, _self, work.native.draft)
}

export function _m_assertBindings(_self: AuthorityOriginalNpcMotion, 
  expected: Pick<
    AuthorityOriginalNpcMotionOptions,
    'manager' | 'map' | 'player' | 'actor' | 'scripts' | 'resources' | 'references'
  > & { readonly inputs?: AuthorityOriginalNpcMotionInputs },
): void {
  const o = _self._p_scope()
  check(
    o.manager === expected.manager &&
      o.map === expected.map &&
      o.player === expected.player &&
      o.actor === expected.actor &&
      o.scripts === expected.scripts &&
      o.resources === expected.resources &&
      o.references === expected.references &&
      (!Object.hasOwn(expected, 'inputs') || o.inputs === expected.inputs),
    'motion owner belongs to another source world/service tuple or input owner',
  )
}

export function _m__p_baseLive(_self: AuthorityOriginalNpcMotion, 
  expectedRegistry = _self._p_registry,
  expectedEpoch = _self._p_epoch,
  expectedHandle = _self._p_handle,
): AuthorityOriginalNpcMotionOptions {
  const o = _self._p_scope(),
    registry = expectedRegistry,
    lease = _self._p_lease,
    base = _self._p_base,
    offset = _self._p_offset
  check(registry && lease && base && offset, 'world owner disposed')
  check(
    lease.isCurrent() &&
      o.manager.entities === registry &&
      (npcOwnedRegistryMetadata(registry)
        ? npcOwnedRegistryGet(registry, o.actor.id)
        : Map.prototype.get.call(registry, o.actor.id)) === o.actor &&
      o.actor.base === base &&
      o.actor.map === o.map &&
      o.actor.sourcePath === o.content.sourcePath &&
      base.type === 'Npc' &&
      base.prototype === o.content.prototypeId &&
      (o.map.entityManager as unknown) === o.manager &&
      Map.prototype.get.call(o.maps, o.map.id) === o.map,
    'controlled allocation/map registry changed',
  )
  for (const row of _self._p_offsetFields) {
    const now = Object.getOwnPropertyDescriptor(row.object, row.key),
      old = row.descriptor
    check(
      old === undefined
        ? now === undefined
        : now &&
            now.value === old.value &&
            now.get === old.get &&
            now.set === old.set &&
            now.writable === old.writable &&
            now.configurable === old.configurable &&
            now.enumerable === old.enumerable,
      'immutable supplier offset changed',
    )
  }
  check(base.offset === offset && offset.x === 0 && offset.y === 0, 'immutable supplier offset changed')
  check(
    resourceEpoch(o.resources) === expectedEpoch && readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map,
    'source Resource/Script generation changed',
  )
  const current = handleFor.call(o.references, o.actor)
  check(
    current &&
      expectedHandle &&
      current.low === expectedHandle.low &&
      current.high === expectedHandle.high &&
      resolve.call(o.references, current)?.entity === o.actor,
    'controlled reference allocation changed',
  )
  assertOriginalNpcMotionContentBindings(o.content, o)
  assertOriginalNpcMotionContentSource(o.content)
  inputBindings.call(o.inputs, o.manager, o.map, o.player, o.actor, o.scripts, o.resources)
  return o
}

export function _m_bindRunQueue(_self: AuthorityOriginalNpcMotion, 
  queue: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  _self._p_scope()
  check(
    !_self._p_runQueueBinding &&
      !_self._p_pending &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_transitioning &&
      _self._p_readTokens.size === 0,
    'native Queue binding is one-use and requires idle private setup',
  )
  check(
    queue &&
      typeof queue === 'object' &&
      !types.isProxy(queue) &&
      capsule &&
      typeof capsule === 'object' &&
      !types.isProxy(capsule) &&
      Object.isFrozen(capsule),
    'actual retained Queue/capsule objects required',
  )
  const owner = Object.getOwnPropertyDescriptor(capsule, 'owner')
  check(
    Reflect.ownKeys(capsule).length === 1 && owner && Object.hasOwn(owner, 'value') && !types.isProxy(owner.value),
    'capsule owner must be own weak DATA',
  )
  let actual: unknown
  try {
    actual = queueCapsuleDeref.call(owner.value)
  } catch {
    check(false, 'capsule owner must be an actual WeakRef')
  }
  check(actual === queue, 'capsule belongs to another retained Queue')
  const keys = [
    'readStep',
    'assertStep',
    'adjacent',
    'effort',
    'center',
    'footstep',
    'slip',
    'planningInstall',
  ] as const
  check(
    provider &&
      typeof provider === 'object' &&
      !types.isProxy(provider) &&
      Object.isFrozen(provider) &&
      Reflect.ownKeys(provider).length === keys.length,
    'fixed frozen native Queue intrinsic bundle required',
  )
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(provider, key)
    check(d && Object.hasOwn(d, 'value') && typeof d.value === 'function', 'native Queue intrinsic must be own DATA')
  }
  _self._p_runQueueBinding = Object.freeze({ queue, capsule, provider })
}

export function _m_assertRunQueueBindings(_self: AuthorityOriginalNpcMotion, 
  queue: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  _self._p_scope()
  const bound = _self._p_runQueueBinding
  check(
    bound && bound.queue === queue && bound.capsule === capsule && bound.provider === provider,
    'native Queue binding belongs to another private World tuple',
  )
}

export function _m__p_inputs(_self: AuthorityOriginalNpcMotion, 
  draft?: ScriptTransactionDraft,
  itemFlagsDraft?: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading {
  const o = _self._p_baseLive(),
    reading =
      (itemFlagsDraft
        ? readAuthorityOriginalNpcMotionItemFlagsInputs(o.inputs, o.actor, itemFlagsDraft)
        : undefined) ?? readAuthorityOriginalNpcMotionInputs(o.inputs, o.actor, draft)
  check(
    reading.profile === 'selected-source-npc17106-17262-motion-inputs-v1' &&
      reading.bodyType === o.content.bodyType &&
      reading.sourcePath === o.content.sourcePath &&
      reading.life === 'conscious' &&
      reading.fatiguePoints > 0,
    'conscious positive-fatigue Source NPC required',
  )
  _self._p_baseLive()
  return reading
}

export function _m__p_review(_self: AuthorityOriginalNpcMotion, work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
  check(
    _self._p_pending === work &&
      work.phase === phase &&
      _self._p_state === (phase === 'applied' ? work.after : work.before),
    'motion prefix was superseded',
  )
  const state = phase === 'applied' ? work.after : work.before
  if (!state.native)
    check((state.locomotion.mode === 'run') === state.runRequested, 'accepted Run request/gait changed')
  if (state.locomotion.mode !== null)
    check(state.currentAid === _self._p_motionWord(state.locomotion), 'active native frame/current word differ')
  check(((state.currentAid >>> 11) & 7) === state.locomotion.direction, 'native word/kinematic direction differ')
  if (work.native) {
    check(
      work.nativeSteps?.length && work.nativeSteps.at(-1)?.step === work.native.step,
      'native Motion history lost its latest step',
    )
    for (const native of work.nativeSteps)
      _self._p_assertNativeStep(native.step, native.draft, native.opcode, phase === 'preparing' ? 'live' : phase)
  }
  _self._p_at(state)
  if (input) {
    const reading = _self._p_inputs(undefined, work.native?.draft)
    check(sameInputs(reading, work.reading), 'motion inputs changed before common commit')
  }
  if (work.rotation && work.afterWord !== work.beforeWord)
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, work.afterWord)
  if (phase === 'sealed') {
    work.placement?.preflightApply()
    if (!work.native && !same(work.before.location, work.after.location))
      check(_self._p_crossingAllowed(work, work.before.location, work.after.location), 'current crossing became blocked')
  }
}

export function _m_sourceOffset(_self: AuthorityOriginalNpcMotion, actor: AuthorityEntity): OriginalPoint | null {
  const o = _self._p_scope()
  if (actor !== o.actor) return null
  check(!_self._p_restoreReservation && !_self._p_restoreTransitioning, 'motion restore offset is quarantined')
  const restored = _self._p_restore
  if (restored) {
    const ownerPhase = restored.phase,
      phase = ownerPhase === 'prepared' ? 'before' : ownerPhase === 'applied' ? 'installed' : 'rollback-complete',
      reading = readAuthorityOriginalSourceRestore(restored.generation, restored.expected, phase),
      after = restored.phase === 'applied'
    check(
      reading.mode === 'restore' &&
        reading.beforeRegistry === restored.beforeRegistry &&
        reading.registry === restored.afterRegistry &&
        reading.beforeResourceEpoch === restored.beforeEpoch &&
        reading.resourceEpoch === restored.afterEpoch,
      'motion restore offset generation differs',
    )
    _self._p_baseLive(
      after ? restored.afterRegistry : restored.beforeRegistry,
      after ? restored.afterEpoch : restored.beforeEpoch,
      after ? restored.afterHandle : restored.beforeHandle,
    )
    check(
      restored.phase === ownerPhase &&
        _self._p_restore === restored &&
        _self._p_options === restored.options &&
        _self._p_state === (after ? restored.after : restored.before) &&
        _self._p_registry === (after ? restored.afterRegistry : restored.beforeRegistry) &&
        _self._p_epoch === (after ? restored.afterEpoch : restored.beforeEpoch) &&
        _self._p_lease === restored.lease,
      'motion restore offset changed during review',
    )
    return _self._p_state.locomotion.screenOffset
  }
  check(
    !_self._p_registrationReservation && !_self._p_registrationTransitioning,
    'motion registration offset is quarantined',
  )
  const work = _self._p_registration,
    ownerPhase = work?.phase
  if (work?.phase === 'undone') {
    // Backend/Pool tails review the real Light offset before Motion releases
    // its own quarantine. Only the fully rewound outer registry/reference
    // generation can read this retained offset; ordinary reads remain closed.
    check(
      o.manager.entities === work.beforeRegistry && _self._p_registry === work.beforeRegistry,
      'motion registration offset is quarantined until outer rewind',
    )
    const reading = readAuthorityOriginalSourceRestore(work.generation, work.expected, 'rollback-complete')
    check(
      reading.mode === 'registration' &&
        reading.beforeRegistry === work.beforeRegistry &&
        reading.registry === work.afterRegistry &&
        reading.beforeResourceEpoch === _self._p_epoch &&
        reading.resourceEpoch === _self._p_epoch,
      'motion registration offset generation differs',
    )
  }
  _self._p_baseLive()
  if (work)
    check(
      work.phase === ownerPhase &&
        _self._p_registration === work &&
        _self._p_options === work.options &&
        _self._p_state === work.state &&
        _self._p_lease === work.lease &&
        _self._p_handle === work.handle,
      'motion registration offset changed during review',
    )
  return _self._p_state.locomotion.screenOffset
}

export function _m_peekCurrentAid(_self: AuthorityOriginalNpcMotion, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  expectedGeneration?: AuthorityOriginalSourceRestoreGeneration,
): number | null {
  if (actor !== _self._p_scope().actor) return null
  if (expectedGeneration)
    check(
      _self._p_restore?.generation === expectedGeneration || _self._p_registration?.generation === expectedGeneration,
      'NPC word requires the same genuine source generation',
    )
  const state = _self._p_state,
    offset = sourceOffsetReader.call(_self, actor),
    current = _self._p_word(draft)
  check(offset !== null && _self._p_state === state, 'NPC word state changed during pure read')
  return current
}

export function _m_readCurrentAid(_self: AuthorityOriginalNpcMotion, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number | null {
  const o = _self._p_scope()
  if (actor !== o.actor) return null
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning,
    'NPC binding reserves ordinary word reads',
  )
  if (!draft) return _self.sourceCurrentAid(actor)
  assertDraft.call(o.scripts.engine, draft)
  _self._p_inputs(draft)
  if (!_self._p_readDrafts.has(draft)) {
    _self._p_readDrafts.add(draft)
    const token = Object.freeze({}),
      owner = new WeakRef(_self),
      registry = _self._p_registry,
      epoch = _self._p_epoch,
      handle = _self._p_handle
    _self._p_readTokens.add(token)
    let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
    const review = () => {
        const value = owner.deref()
        check(value && phase !== 'closed' && value._p_readTokens.has(token), 'NPC word read expired')
        value._p_baseLive(registry, epoch, handle)
      },
      close = () => {
        const value = owner.deref()
        if (value) value._p_readTokens.delete(token)
        phase = 'closed'
      }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: review,
        apply: () => {
          review()
          phase = 'applied'
        },
        preflightRollback: () => {
          if (phase === 'applied') review()
        },
        rollback: () => {
          if (phase === 'applied') review()
          close()
        },
        publish: () => {
          check(phase === 'applied', 'NPC word read was not installed')
          try {
            review()
          } finally {
            close()
          }
        },
        discard: () => {
          check(phase !== 'applied', 'undo NPC word read first')
          close()
        },
      })
    } catch (error) {
      close()
      throw error
    }
  }
  return _self.peekCurrentAid(actor, draft)
}

export function _m__p_word(_self: AuthorityOriginalNpcMotion, draft?: ScriptTransactionDraft): number {
  const o = _self._p_baseLive()
  if (draft) assertDraft.call(o.scripts.engine, draft)
  const work = draft ? _self._p_drafts.get(draft) : undefined
  if (work) {
    check(
      _self._p_pending === work &&
        (work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied') &&
        _self._p_state === (work.phase === 'applied' ? work.after : work.before),
      'motion word prefix expired',
    )
    return work.afterWord
  }
  return _self._p_state.currentAid
}

export function _m__p_projection(_self: AuthorityOriginalNpcMotion): { state: State; reading: AuthorityOriginalNpcMotionInputReading } {
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning,
    'motion registration reserves ordinary reads',
  )
  check(!_self._p_pending && !_self._p_transitioning, 'motion snapshot requires a completed common commit')
  _self._p_transitioning = true
  try {
    const state = _self._p_state,
      reading = _self._p_inputs()
    _self._p_at(state)
    check(_self._p_state === state && _self._p_word() === state.currentAid, 'motion state and genuine NPC word differ')
    return { state, reading }
  } finally {
    _self._p_transitioning = false
  }
}

export function _m__p_idle(_self: AuthorityOriginalNpcMotion, state: State, standing = true): void {
  const motion = state.locomotion
  check(
    motion.mode === null &&
      motion.frame === 0 &&
      motion.dueGameMs === null &&
      motion.segmentTarget === null &&
      !motion.awaitingCenter &&
      motion.screenOffset[0] === 0 &&
      motion.screenOffset[1] === 0 &&
      !state.runRequested &&
      !state.segmentCompleted,
    'centered idle NPC checkpoint required',
  )
  if (standing)
    check(
      (state.currentAid & ~0x3800) >>> 0 === (_self._p_scope().content.sourceAid & ~0x3800) >>> 0,
      'idle checkpoint requires captured Standing/frame0',
    )
}

export function _m_idleCheckpointSnapshot(_self: AuthorityOriginalNpcMotion): OriginalNpcMotionIdleCheckpoint {
  const { state } = _self._p_projection(),
    o = _self._p_scope()
  _self._p_idle(state)
  const image = readOriginalNpcMotionIdleCheckpoint({
    version: 1,
    profile: 'selected-source-npc17106-idle-checkpoint-v1',
    contentIdentity: o.content.identity,
    mapId: o.map.id,
    sourcePath: o.content.sourcePath,
    currentAid: state.currentAid,
    revision: state.revision,
    location: state.location,
  })
  // The last query is the captured pure current-word fence; never accept a
  // state read before a provider changed the source word or this prefix.
  check(_self._p_state === state && _self._p_word() === state.currentAid, 'idle checkpoint changed during capture')
  return image
}

export function _m_queuedCheckpointSnapshot(_self: AuthorityOriginalNpcMotion): OriginalNpcMotionQueuedCheckpoint {
  _self._p_runBinding()
  const { state, reading } = _self._p_projection(),
    o = _self._p_scope()
  _self._p_queuedState(state)
  const image = readOriginalNpcMotionQueuedCheckpoint({
    version: 1,
    profile: 'selected-source-npc17106-queued-motion-checkpoint-v1',
    contentIdentity: o.content.identity,
    mapId: o.map.id,
    sourcePath: o.content.sourcePath,
    ...state,
  })
  const closing = _self._p_inputs()
  check(sameInputs(reading, closing), 'queued motion inputs changed during capture')
  _self._p_baseLive()
  _self._p_runBinding()
  check(_self._p_state === state && _self._p_word() === state.currentAid, 'queued motion checkpoint changed during capture')
  return image
}

export function _m_sourcePose(_self: AuthorityOriginalNpcMotion): OriginalSourcePose {
  const { state, reading } = _self._p_projection()
  const profile = _self._p_profile(reading),
    pose = originalLocomotionPose(state.locomotion, clock.call(_self._p_scope().scripts.engine), profile)
  if (state.locomotion.mode !== null) {
    check(state.currentAid === _self._p_motionWord(state.locomotion), 'active pose/current word differ')
    return pose
  }
  const animation = (state.currentAid >>> 6) & 31
  if (animation === 0) return pose
  check(animation === 1 || animation === 6, 'inactive native visual gait required')
  assertOriginalNpcMotionRotationWord(_self._p_scope().content, state.currentAid)
  const gait = animation === 1 ? 'walk' : 'run'
  return Object.freeze({
    ...pose,
    animation: Object.freeze({
      mode: gait,
      frame: (state.currentAid >>> 14) & 31,
      frameDurationMs: originalLocomotionFrameDurationMs(profile, gait),
      elapsedFrameMs: 0,
    }),
  })
}

export function _m__p_work(_self: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft): Work {
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning,
    'motion registration reserves frame operations',
  )
  const o = _self._p_baseLive()
  assertDraft.call(o.scripts.engine, draft)
  check(!_self._p_pending && !_self._p_drafts.has(draft), 'one motion operation per genuine draft required')
  check(_self._p_state.revision < Number.MAX_SAFE_INTEGER, 'motion revision exhausted')
  check(
    !hasTravel.call(o.scripts.engine, draft, o.actor.sourcePath),
    'pending travel must cancel through its host before motion',
  )
  const pose = draft.stationaryObjectPose(o.actor.sourcePath)
  check(pose.mapId === o.map.id && same(pose.location, _self._p_state.location), 'motion draft pose differs')
  const work: Work = {
    before: _self._p_state,
    after: _self._p_state,
    reading: null as unknown as AuthorityOriginalNpcMotionInputReading,
    beforeWord: _self._p_state.currentAid,
    afterWord: _self._p_state.currentAid,
    clock: draft.gameClockMs(),
    phase: 'preparing',
    receiptApplied: false,
  }
  // Reserve before callback-bearing instantaneous inputs. A provider cannot
  // prepare another frame or replace the prefix we are about to consume.
  _self._p_pending = work
  _self._p_drafts.set(draft, work)
  try {
    const reading = _self._p_inputs(draft)
    Object.defineProperty(work, 'reading', { value: reading, writable: false, enumerable: true, configurable: false })
    const owner = new WeakRef(_self),
      step = (operation: ReceiptOperation) => {
        const value = owner.deref()
        check(value, 'motion owner expired')
        value._p_receipt(work, operation)
      }
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
    return work
  } catch (error) {
    _self._p_close(work, 'discarded')
    throw error
  }
}

export function _m__p_rotate(_self: AuthorityOriginalNpcMotion, requested: number, draft: ScriptTransactionDraft, cleanup: boolean): OriginalNpcMotionRotationResult {
  return _self._p_stage(draft, work => {
    const before = work.before,
      motion = before.locomotion
    if (motion.mode === null) _self._p_idle(before, false)
    else
      check(
        before.segmentCompleted && !motion.awaitingCenter && motion.segmentTarget === null,
        'rotation requires centered idle or genuine target-center completion',
      )
    work.rotation = true
    const plan = planOriginalActorRotation(motion.direction, requested, cleanup ? 'cleanup' : 'ordinary')
    if (plan.next === null) {
      _self._p_review(work, 'preparing')
      return Object.freeze({ status: 'at-target', nativeReturn: plan.nativeReturn, currentAid: work.beforeWord })
    }
    const selected = ((work.beforeWord & ~0x3800) | (plan.next << 11)) >>> 0
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, selected)
    const locomotion = Object.freeze({ ...motion, direction: plan.next as OriginalDirection })
    work.after = freeze({ ...work.before, revision: work.before.revision + 1, locomotion, currentAid: selected })
    work.afterWord = selected
    if (locomotion.mode !== null)
      check(_self._p_motionWord(locomotion) === selected, 'rotation must preserve every nonrotation word bit')
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return Object.freeze({ status: 'written', nativeReturn: plan.nativeReturn, currentAid: selected })
  })
}

export function _m_stageBeginSegment(_self: AuthorityOriginalNpcMotion, target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false): boolean {
  return _self._p_stage(draft, work => {
    check(typeof runRequested === 'boolean', 'Run request must be a boolean')
    check(
      valid(target) &&
        Math.max(Math.abs(target[0] - work.before.location[0]), Math.abs(target[1] - work.before.location[1])) === 1,
      'one adjacent source segment required',
    )
    // Only this owner can supply an idle offset: initial/finished center or
    // a previously accepted interrupted frame. No caller offset is adopted.
    check(work.before.locomotion.mode === null, 'begin requires owner-authenticated idle motion')
    const selection = runRequested
        ? selectOriginalNpcOrdinaryRun(true, work.reading.fatiguePoints, work.reading.encumbrance)
        : { runRequested: false, gait: 'walk' as const },
      direction = originalFollowerRotation(
        originalFollowerDirection([...work.before.location] as Position, [...target] as Position),
      ) as OriginalDirection,
      locomotion = startOriginalLocomotion(
        work.before.locomotion,
        selection.gait,
        direction,
        work.clock,
        _self._p_profile(work.reading),
        target,
      )
    work.after = freeze({
      ...work.before,
      revision: work.before.revision + 1,
      locomotion,
      runRequested: selection.runRequested,
      segmentCompleted: false,
      currentAid: _self._p_motionWord(locomotion),
      native: false,
    })
    work.afterWord = _self._p_motionWord(locomotion)
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return true
  })
}

export function _m_stageInterrupt(_self: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft): boolean {
  return _self._p_stage(draft, work => {
    check(
      work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run',
      'interrupt requires conscious active Walk/Run',
    )
    const locomotion = stopOriginalLocomotion(work.before.locomotion)
    work.after = freeze({
      ...work.before,
      revision: work.before.revision + 1,
      locomotion,
      runRequested: false,
      segmentCompleted: false,
      currentAid: _self._p_motionWord(locomotion),
      native: false,
    })
    work.afterWord = _self._p_motionWord(locomotion)
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return true
  })
}

export function _m_stageContinueSegment(_self: AuthorityOriginalNpcMotion, target: OriginalPoint, draft: ScriptTransactionDraft): boolean {
  return _self._p_stage(draft, work => {
    check(
      work.before.segmentCompleted &&
        (work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run') &&
        !work.before.locomotion.awaitingCenter &&
        work.before.locomotion.segmentTarget === null,
      'continue requires genuine target-center completion',
    )
    check(
      valid(target) &&
        Math.max(Math.abs(target[0] - work.before.location[0]), Math.abs(target[1] - work.before.location[1])) === 1,
      'one adjacent source segment required',
    )
    const direction = originalFollowerRotation(
        originalFollowerDirection([...work.before.location] as Position, [...target] as Position),
      ) as OriginalDirection,
      gait = work.before.locomotion.mode,
      locomotion = startOriginalLocomotion(
        work.before.locomotion,
        gait,
        direction,
        work.clock,
        _self._p_profile(work.reading),
        target,
      )
    work.after = freeze({
      ...work.before,
      revision: work.before.revision + 1,
      locomotion,
      segmentCompleted: false,
      currentAid: _self._p_motionWord(locomotion),
      native: false,
    })
    work.afterWord = _self._p_motionWord(locomotion)
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return true
  })
}

export function _m__p_crossingAllowed(_self: AuthorityOriginalNpcMotion, work: Work, from: OriginalPoint, to: OriginalPoint): boolean {
  const o = _self._p_baseLive(),
    target = work.before.locomotion.segmentTarget!
  // The current tile may already be an intermediate crossing. Keep the
  // original segment rectangle using its retained target and direction.
  const vector = originalFollowerDirection(
      [0, 0],
      (
        [
          [-1, -1],
          [0, -1],
          [1, -1],
          [1, 0],
          [1, 1],
          [0, 1],
          [-1, 1],
          [-1, 0],
        ] as Position[]
      )[work.before.locomotion.direction]!,
    ),
    origin: [number, number] = [target[0] - vector[0], target[1] - vector[1]]
  check(
    to.every(
      (value, axis) => value >= Math.min(origin[axis], target[axis]) && value <= Math.max(origin[axis], target[axis]),
    ) &&
      Math.abs(target[0] - to[0]) + Math.abs(target[1] - to[1]) <
        Math.abs(target[0] - from[0]) + Math.abs(target[1] - from[1]),
    'kernel crossing left its accepted adjacent segment',
  )
  check(valid(to) && to[0] < o.map.width * 64 && to[1] < o.map.height * 64, 'crossing outside canonical map')
  const region = o.map.loadedSectorRegion
  check(
    region &&
      Math.floor(to[0] / 64) >= region.x &&
      Math.floor(to[0] / 64) < region.x + region.width &&
      Math.floor(to[1] / 64) >= region.y &&
      Math.floor(to[1] / 64) < region.y + region.height,
    'crossing requires genuinely loaded source sector',
  )
  const tile = o.map.getTile(to[0], to[1])
  if (!tile?.type || tile.blocked) return false
  // Explicit modern collision policy over CURRENT registered occupancy. It
  // does not manufacture native loaded order or open a closed door.
  const registry = o.manager.entities
  for (const actor of (npcOwnedRegistryMetadata(registry)
    ? npcOwnedRegistryValues(registry)
    : Map.prototype.values.call(registry)) as IterableIterator<AuthorityEntity>) {
    if (
      actor === o.actor ||
      actor.map !== o.map ||
      actor.base.location.x !== to[0] ||
      actor.base.location.y !== to[1] ||
      !['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(actor.base.type)
    )
      continue
    check(actor instanceof Entity && actor.base.flags instanceof Flags, 'current blocker allocation/flags required')
    const flags = actor.base.flags
    if (
      (actor.scriptOff ?? flagHas.call(flags, 'Off')) ||
      flagHas.call(flags, 'Destroyed') ||
      flagHas.call(flags, 'Inventory') ||
      actor.combatLife === 'dead'
    )
      continue
    if (actor.base.type === 'Portal' && typeof actor.portalOpen === 'boolean') {
      if (actor.portalOpen) continue
      return false
    }
    if (!flagHas.call(flags, 'NoBlock')) return false
  }
  return true
}

export function _m_stageFrame(_self: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft): OriginalNpcMotionFrameResult {
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning,
    'motion registration reserves frame operations',
  )
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  const o = _self._p_baseLive()
  assertDraft.call(o.scripts.engine, draft)
  check(!_self._p_pending && !_self._p_drafts.has(draft), 'one motion operation per genuine draft required')
  check(
    !hasTravel.call(o.scripts.engine, draft, o.actor.sourcePath),
    'pending travel must cancel through its host before motion',
  )
  const state = _self._p_state,
    now = draft.gameClockMs()
  if (
    state.locomotion.mode === null ||
    state.locomotion.segmentTarget === null ||
    state.locomotion.dueGameMs! > now
  ) {
    // No frame operation means no motion receipt or world/population rebuild.
    // This is a fresh pure generation/current-word review, not graph caching.
    check(_self._p_word(draft) === state.currentAid, 'motion state and genuine NPC word differ')
    return Object.freeze({
      status: state.locomotion.mode === null || state.locomotion.segmentTarget === null ? 'idle' : 'not-due',
      crossings: 0,
      segmentCompleted: state.segmentCompleted,
    })
  }
  return _self._p_stage(draft, work => {
    const result = advanceOriginalLocomotionFrame(
      work.before.locomotion,
      work.before.location,
      work.clock,
      _self._p_profile(work.reading),
    )
    if (!result.advanced)
      return Object.freeze({
        status:
          work.before.locomotion.mode === null || work.before.locomotion.segmentTarget === null
            ? ('idle' as const)
            : ('not-due' as const),
        crossings: 0,
        segmentCompleted: work.before.segmentCompleted,
      })
    for (const crossing of result.transitions)
      if (!_self._p_crossingAllowed(work, crossing.from, crossing.to))
        return Object.freeze({ status: 'blocked' as const, crossings: 0, segmentCompleted: false })
    work.after = freeze({
      revision: work.before.revision + 1,
      location: result.location,
      runRequested: work.before.runRequested,
      locomotion: result.state,
      segmentCompleted: result.segmentCompleted,
      currentAid: _self._p_motionWord(result.state),
      native: false,
    })
    work.afterWord = _self._p_motionWord(result.state)
    check(result.state.mode === 'walk' || result.state.mode === 'run', 'advanced frame requires genuine active gait')
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return Object.freeze({
      status: 'advanced' as const,
      crossings: result.transitions.length,
      segmentCompleted: result.segmentCompleted,
    })
  })
}

export function _m_stageFinishSegment(_self: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft): boolean {
  return _self._p_stage(draft, work => {
    check(
      work.before.segmentCompleted &&
        (work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run') &&
        !work.before.locomotion.awaitingCenter &&
        work.before.locomotion.segmentTarget === null,
      'finish requires genuine target-center completion',
    )
    const locomotion = finishOriginalLocomotion(work.before.locomotion)
    work.after = freeze({
      ...work.before,
      revision: work.before.revision + 1,
      locomotion,
      runRequested: false,
      segmentCompleted: false,
      currentAid: _self._p_motionWord(locomotion),
      native: false,
    })
    work.afterWord = _self._p_motionWord(locomotion)
    invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    _self._p_review(work, 'preparing')
    return true
  })
}

export function _m_stageNativeRunBegin(_self: AuthorityOriginalNpcMotion, step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, '0042E9B0', (work, view) => {
    let slotFlags = view.slotFlags >>> 0
    if (slotFlags & 0x100) return _self._p_nativeResult(work, view, 0)
    if (slotFlags & 0x20) {
      check(work.before.locomotion.mode !== null, 'native begun slot lost its physical phase')
      const locomotion = { ...work.before.locomotion, dueGameMs: _self._p_nativeDue(view, 1) }
      _self._p_nativeAfter(work, work.before.location, locomotion, work.beforeWord, Boolean(slotFlags & 0x40))
      return _self._p_nativeResult(work, view, 1, { slotFlags: (slotFlags | 0x10) >>> 0 })
    }
    if (view.spellFlags & 0x10000) return _self._p_nativeResult(work, view, 0)
    // Genuine Inputs freshly proves conscious, positiveFT and empty Critter
    // flags. Other source profiles must not silently enter this branch.
    const originalWord = work.beforeWord,
      animation = (originalWord >>> 6) & 31,
      gait = view.depth > 0 && Boolean(slotFlags & 0x40) ? 'run' : 'walk',
      profile = _self._p_profile(work.reading),
      rotation = _self._p_nativeDirection(view.path.directions, 0)
    check(
      _self._p_nativeEffort(step, draft, gait === 'run' ? 1 : 2, 'begin') === 1,
      'native realtime begin effort refused',
    )
    let selected =
      ((originalWord & ~((31 << 6) | (7 << 11))) | ((gait === 'run' ? 6 : 1) << 6) | (rotation << 11)) >>> 0
    if (animation !== (gait === 'run' ? 6 : 1)) selected = (selected & ~(31 << 14)) >>> 0
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, selected)
    const location = _self._p_nativePoint(work.before.location),
      next = _self._p_nativeAdjacent(step, draft, location, rotation)
    if (next === null) {
      // Native has already installed the word when adjacency fails. There is
      // no accepted physical batch/deadline yet; root cleanup remains next.
      _self._p_nativeAfter(
        work,
        work.before.location,
        createOriginalLocomotionState(rotation, work.before.locomotion.screenOffset),
        selected,
        false,
      )
      return _self._p_nativeResult(work, view, 0, { originalWord })
    }
    check((slotFlags & 0x400) === 0, 'native400 next-tile interrupt requires its closed Queue continuation')
    const interval = originalLocomotionFrameDurationMs(profile, gait) * (view.spellFlags & 0x80000 ? 2 : 1),
      locomotion: OriginalLocomotionState = {
        version: 1,
        mode: gait,
        direction: rotation,
        frame: (selected >>> 14) & 31,
        dueGameMs: _self._p_nativeDue(view, 1),
        screenOffset: work.before.locomotion.screenOffset,
        awaitingCenter: false,
        segmentTarget: _self._p_nativeSource(next),
      }
    _self._p_nativeAfter(work, work.before.location, locomotion, selected, Boolean(slotFlags & 0x40))
    return _self._p_nativeResult(work, view, 1, {
      slotFlags: (slotFlags | 0x30) >>> 0,
      pathFlags: (view.path.flags & ~3) >>> 0,
      pathIndex: 0,
      extraTarget: rotation % 2 === 0 ? next : null,
      frameIntervalMs: interval,
      originalWord,
    })
  })
}

export function _m_stageNativeRunUpdate(_self: AuthorityOriginalNpcMotion, step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, '004305D0', (work, view) => {
    let slotFlags = (view.slotFlags | 0x100000) >>> 0,
      pathFlags = view.path.flags >>> 0,
      pathIndex = view.path.index,
      extraTarget = view.extraTarget,
      interval = view.frameIntervalMs,
      localWord = work.beforeWord
    const before = work.before,
      motion = before.locomotion,
      animation = (localWord >>> 6) & 31
    if (animation === 0) return _self._p_nativeResult(work, view, 0, { slotFlags })
    check(animation === 1 || animation === 6, 'native move requires byte-backed ordinary Walk/Run')
    check(
      motion.mode !== null &&
        motion.frame === ((before.currentAid >>> 14) & 31) &&
        Boolean(pathFlags & 2) === motion.awaitingCenter,
      'native queue cursor/word/physical phase differ',
    )
    const direction = _self._p_nativeDirection(view.path.directions, pathIndex),
      profile = _self._p_profile(work.reading),
      gait = animation === 1 ? 'walk' : 'run',
      frames = profile.clips[gait].motions[(before.currentAid >>> 11) & 7]!,
      frame = (motion.frame + 1) % frames.length
    check(direction === motion.direction, 'native current path direction differs from actual word')
    slotFlags = (slotFlags | 0x10) >>> 0
    if (slotFlags & 0x40 && animation !== 6 && view.depth > 0) localWord = ((localWord & ~(31 << 6)) | (6 << 6)) >>> 0
    check((view.spellFlags & 6) === 0, 'native Floating/BodyOfAir branches require separate Source policy')
    let currentAid = ((before.currentAid & ~(31 << 14)) | (frame << 14)) >>> 0,
      offset: OriginalPoint =
        currentAid === before.currentAid
          ? motion.screenOffset
          : [motion.screenOffset[0] + frames[frame]![0], motion.screenOffset[1] + frames[frame]![1]],
      location: OriginalPoint = before.location,
      target = motion.segmentTarget,
      awaiting = Boolean(pathFlags & 2),
      nativeReturn: 0 | 1 = 1
    check(
      offset.every(value => Number.isSafeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff),
      'native ART offset overflow',
    )
    const frameOffset = offset
    // Uses the local PRE-frame word, even though currentAid above advanced.
    if (((localWord >>> 14) & 31) === 3 || ((localWord >>> 14) & 31) === 8)
      _self._p_nativeEffect(work, 'footstep', location, currentAid, offset, () => _self._p_nativeFootstep(step, draft))
    if (awaiting) {
      if (originalLocomotionReachedCenter({ direction, screenOffset: offset })) {
        pathFlags = (pathFlags & ~2) >>> 0
        awaiting = false
        if (extraTarget === null || same(location, _self._p_nativeSource(extraTarget))) {
          pathIndex++
          // Native reads padding direction BEFORE count/end test.
          const nextDirection = _self._p_nativeDirection(view.path.directions, pathIndex)
          if (nextDirection % 2 === 0) {
            extraTarget = _self._p_nativeAdjacent(step, draft, _self._p_nativePoint(location), nextDirection)
            if (extraTarget === null) pathIndex = view.path.count + 1
          } else extraTarget = null
          // Native zeros only a STACK copy of Y here. Actual postframe
          // overshoot is retained unless end/turn calls430490 below.
          const center = _self._p_nativeEffect(work, 'center', location, currentAid, frameOffset, () =>
            _self._p_nativeCenter(step, draft, _self._p_nativePoint(location)),
          )
          check(
            typeof center.trapped === 'boolean' && typeof center.slipped === 'boolean',
            'native center result required',
          )
          if (center.trapped) {
            pathIndex = view.path.count
            pathFlags = (pathFlags | 8) >>> 0
          }
          if (center.slipped) pathIndex = view.path.count
          if (pathIndex >= view.path.count) {
            const originalWord = view.frame.originalWord
            check(
              typeof originalWord === 'number' &&
                Number.isInteger(originalWord) &&
                originalWord >= 0 &&
                originalWord <= 0xffffffff,
              'captured native original word required',
            )
            const originalAnimation = (originalWord >>> 6) & 31
            check(
              originalAnimation === 0 || originalAnimation === 1 || originalAnimation === 6,
              'native original animation not admitted',
            )
            currentAid = ((localWord & ~((31 << 6) | (31 << 14))) | (originalAnimation << 6)) >>> 0
            offset = [0, 0]
            slotFlags = (slotFlags & ~0x30) >>> 0
            nativeReturn = 0
            _self._p_nativeAfter(
              work,
              location,
              createOriginalLocomotionState(((currentAid >>> 11) & 7) as OriginalDirection),
              currentAid,
              false,
            )
            if (center.slipped)
              _self._p_nativeEffect(work, 'slip', location, currentAid, [0, 0], () => _self._p_nativeSlip(step, draft))
            return _self._p_nativeResult(work, view, nativeReturn, { slotFlags, pathFlags, pathIndex, extraTarget })
          }
          if (nextDirection !== direction) {
            offset = [0, 0]
            currentAid = ((localWord & ~0x3800) | (nextDirection << 11)) >>> 0
            assertOriginalNpcMotionRotationWord(_self._p_scope().content, currentAid)
          }
          slotFlags = (slotFlags & ~0x10) >>> 0
          check(
            _self._p_nativeEffort(step, draft, view.depth > 0 && slotFlags & 0x40 ? 1 : 2, 'center') === 1,
            'native realtime center effort refused',
          )
          target = _self._p_nativeSegmentTarget(location, nextDirection)
        }
      }
    } else {
      // Exact4B9420 arithmetic. Source[x,y] is native[high,low]. No modern
      // Manager enumeration/collision or adjacent-segment completion is used.
      const halfX = Math.floor(offset[0] / 2),
        dx = Math.floor((20 + offset[1] + halfX) / 40),
        dy = Math.floor((20 + offset[1] - halfX) / 40)
      if (dx || dy) {
        location = [location[0] + dx, location[1] + dy]
        check(valid(location), 'native logical crossing outside supported source coordinates')
        offset = [offset[0] - 40 * (dx - dy), offset[1] - 20 * (dx + dy)]
        pathFlags = (pathFlags | 2) >>> 0
        awaiting = true
        // Genuine Inputs' fresh emptyCritterFlags excludes4B3D50 bit18, hence
        // the runCounter/FT damage branch. PositiveFT excludes gait downgrade.
        check(
          _self._p_nativeEffort(step, draft, view.depth > 0 && slotFlags & 0x40 ? 1 : 2, 'crossing') === 1,
          'native realtime crossing effort refused',
        )
      }
    }
    if (slotFlags & 0x80) {
      interval =
        originalLocomotionFrameDurationMs(profile, ((currentAid >>> 6) & 31) === 6 ? 'run' : 'walk') *
        (view.spellFlags & 0x80000 ? 2 : 1)
      slotFlags = (slotFlags & ~0x80) >>> 0
    }
    const selectedGait = ((currentAid >>> 6) & 31) === 6 ? 'run' : 'walk',
      locomotion: OriginalLocomotionState = {
        version: 1,
        mode: selectedGait,
        direction: ((currentAid >>> 11) & 7) as OriginalDirection,
        frame: (currentAid >>> 14) & 31,
        dueGameMs: _self._p_nativeDue(view, interval),
        screenOffset: offset,
        awaitingCenter: awaiting,
        segmentTarget: target ?? _self._p_nativeSegmentTarget(location, ((currentAid >>> 11) & 7) as OriginalDirection),
      }
    _self._p_nativeAfter(work, location, locomotion, currentAid, Boolean(slotFlags & 0x40))
    return _self._p_nativeResult(work, view, nativeReturn, {
      slotFlags,
      pathFlags,
      pathIndex,
      extraTarget,
      frameIntervalMs: interval,
    })
  })
}

export function _m_stageNativeRunMoveCleanup(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, '00430F20', (work, view) => {
    if (view.slotFlags & 0x8000) return _self._p_nativeResult(work, view, 0)
    // Compose/validate the discarded word without changing currentAid.
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, (work.afterWord & ~((31 << 6) | (31 << 14))) >>> 0)
    const pathFlags =
      view.path.ownerDepth === view.depth || view.path.ownerDepth === view.depth - 1
        ? (view.path.flags | 1) >>> 0
        : view.path.flags
    return _self._p_nativeResult(work, view, 1, { pathFlags })
  })
}

export function _m_stageNativeRunRootCleanup(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, '0042B090', (work, view) => {
    if (view.slotFlags & 0x8000) return _self._p_nativeResult(work, view, 0)
    const selected = (work.afterWord & ~((31 << 6) | (31 << 14))) >>> 0
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, selected)
    _self._p_nativeAfter(
      work,
      work.after.location,
      createOriginalLocomotionState(((selected >>> 11) & 7) as OriginalDirection),
      selected,
      false,
    )
    return _self._p_nativeResult(work, view, 1)
  })
}

export function _m_stageNativePickupFinish(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, '0042BD40', (work, view) => {
    check(
      view.frame.goal === 16 && view.process.origin === 'event' && view.process.phase === 'callback',
      'pickup final ART requires the actual goal16 event callback',
    )
    const selected = (work.beforeWord & ~((31 << 6) | (31 << 14))) >>> 0
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, selected)
    _self._p_nativeAfter(work, work.before.location, stopOriginalLocomotion(work.before.locomotion), selected, false)
    // #nativeAfter invalidates changed words; 43EB30 still invalidates once
    // when the installed Standing word equals the previous word.
    if (selected === work.beforeWord) invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, draft)
    const timing = readOriginalNpcMotionStandingTiming(_self._p_scope().content, selected)
    return _self._p_nativeResult(work, view, 1, { word: selected, frameIntervalMs: timing.frameIntervalMs })
  })
}

export function _m_stageNativeRunRotation(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
  cleanup: boolean,
): OriginalNpcMotionRunResult {
  return _self._p_nativeStage(step, draft, cleanup ? '0042C650' : '0042C440', (work, view) => {
    if (view.spellFlags & 0x10000) return _self._p_nativeResult(work, view, 0)
    const requested = view.frame.rotation
    check(Number.isInteger(requested) && requested! >= 0 && requested! <= 7, 'native rotation target required')
    const before = work.after,
      plan = planOriginalActorRotation((before.currentAid >>> 11) & 7, requested!, cleanup ? 'cleanup' : 'ordinary')
    if (plan.next === null) return _self._p_nativeResult(work, view, plan.nativeReturn)
    const selected = ((before.currentAid & ~0x3800) | (plan.next << 11)) >>> 0
    assertOriginalNpcMotionRotationWord(_self._p_scope().content, selected)
    const locomotion = { ...before.locomotion, direction: plan.next as OriginalDirection }
    _self._p_nativeAfter(work, before.location, locomotion, selected, before.runRequested)
    return _self._p_nativeResult(work, view, plan.nativeReturn, { word: selected })
  })
}

export function _m_readNativeRunEffect(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
  kind: OriginalNpcRunMotionEffectKind,
): OriginalNpcRunMotionEffect {
  const work = _self._p_drafts.get(draft),
    binding = work?.native
  check(
    work &&
      _self._p_pending === work &&
      work.phase === 'preparing' &&
      binding?.step === step &&
      binding.draft === draft &&
      binding.opcode === '004305D0' &&
      binding.effect?.kind === kind,
    'native physical effect was not reached by this Work',
  )
  assertDraft.call(_self._p_scope().scripts.engine, draft)
  _self._p_assertNativeStep(step, draft, binding.opcode, 'live')
  return binding.effect
}

export function _m__p_nativeEffect<T>(_self: AuthorityOriginalNpcMotion, 
  work: Work,
  kind: OriginalNpcRunMotionEffectKind,
  location: OriginalPoint,
  currentAid: number,
  frameOffset: OriginalPoint,
  body: () => T,
): T {
  const binding = work.native
  check(binding && !binding.effect, 'native physical effect is nonreentrant')
  const effect = Object.freeze({
    kind,
    location: _self._p_nativePoint(location),
    currentAid,
    frameOffset: Object.freeze([...frameOffset]) as OriginalPoint,
  })
  binding.effect = effect
  try {
    const result = body()
    if (
      result &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result as object, 'then') === 'function'
    ) {
      void Promise.resolve(result).catch(() => {})
      fail('native physical effect must be synchronous')
    }
    check(
      work.native === binding && binding.effect === effect && _self._p_pending === work && work.phase === 'preparing',
      'native effect changed its physical Work',
    )
    return result
  } finally {
    if (binding.effect === effect) binding.effect = undefined
  }
}

export function _m__p_nativeStage(_self: AuthorityOriginalNpcMotion, 
  step: AuthorityOriginalNpcRunStep,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
  action: (work: Work, view: AuthorityOriginalNpcRunStepView) => OriginalNpcMotionRunResult,
): OriginalNpcMotionRunResult {
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  _self._p_transitioning = true
  try {
    assertDraft.call(_self._p_scope().scripts.engine, draft)
    return draft.guard(() => {
      const view = _self._p_readNativeStep(step, draft, opcode),
        old = _self._p_drafts.get(draft)
      check(
        Number.isInteger(view.spellFlags) && view.spellFlags >= 0 && view.spellFlags <= 0xffffffff,
        'genuine current spellFlags word required',
      )
      if (old) {
        check(
          view.cleanupChain !== null &&
            old.cleanupChain === view.cleanupChain &&
            _self._p_pending === old &&
            old.phase === 'preparing' &&
            old.native &&
            old.nativeSteps &&
            old.nativeSteps.length < 8 &&
            view.process.origin === 'external' &&
            view.process.phase === 'reverse-cleanup' &&
            ['00430F20', '0042B090', '0042C650'].includes(opcode),
          'only the same genuine reverse-cleanup chain may reuse Motion Work',
        )
        _self._p_review(old, 'preparing')
      }
      const work = old ?? _self._p_work(draft)
      if (view.cleanupChain !== null) {
        check(
          view.process.origin === 'external' &&
            view.process.phase === 'reverse-cleanup' &&
            ['00430F20', '0042B090', '0042C650'].includes(opcode),
          'initial cleanup chain must be a reached reverse leaf',
        )
        work.cleanupChain = view.cleanupChain
      }
      work.native = { step, draft, opcode }
      work.nativeSteps = Object.freeze([...(work.nativeSteps ?? []), Object.freeze({ step, draft, opcode })])
      const result = action(work, view)
      _self._p_review(work, 'preparing')
      return result
    })
  } finally {
    _self._p_transitioning = false
  }
}

export function _m__p_nativeAfter(_self: AuthorityOriginalNpcMotion, 
  work: Work,
  location: OriginalPoint,
  locomotion: OriginalLocomotionState,
  currentAid: number,
  runRequested: boolean,
): void {
  assertOriginalNpcMotionRotationWord(_self._p_scope().content, currentAid)
  check(valid(location), 'native physical Source location required')
  const previousWord = work.afterWord
  work.after = freeze({
    revision: work.before.revision + 1,
    location,
    locomotion,
    currentAid,
    runRequested,
    segmentCompleted: false,
    native: true,
  })
  work.afterWord = currentAid
  if (currentAid !== previousWord) invalidateWord.call(_self._p_scope().lights, _self._p_scope().actor, work.native!.draft)
}

export function _m__p_nativeResult(_self: AuthorityOriginalNpcMotion, 
  work: Work,
  view: AuthorityOriginalNpcRunStepView,
  nativeReturn: 0 | 1,
  changes: Partial<Omit<OriginalNpcMotionRunResult, 'nativeReturn' | 'currentAid'>> = {},
): OriginalNpcMotionRunResult {
  return Object.freeze({
    nativeReturn,
    slotFlags: view.slotFlags,
    pathFlags: view.path.flags,
    pathIndex: view.path.index,
    extraTarget: view.extraTarget,
    currentAid: work.afterWord,
    frameIntervalMs: view.frameIntervalMs,
    runCounter: view.frame.runCounter,
    ...changes,
  })
}

export function _m__p_nativeSource(_self: AuthorityOriginalNpcMotion, point: OriginalRunNativePoint): OriginalPoint {
  check(
    point &&
      Number.isSafeInteger(point.low) &&
      Number.isSafeInteger(point.high) &&
      point.low >= 0 &&
      point.high >= 0 &&
      point.low <= 0x7fffffff &&
      point.high <= 0x7fffffff,
    'native point outside supported Source coordinates',
  )
  return Object.freeze([point.high, point.low]) as OriginalPoint
}

export function _m__p_nativeSegmentTarget(_self: AuthorityOriginalNpcMotion, location: OriginalPoint, direction: OriginalDirection): OriginalPoint {
  // Kinematic witness only. Authority comes from the Queue's actual full
  // planned path and its concrete adjacent/query ports, never this tuple.
  const [low, high] = (
    [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [1, 0],
      [1, -1],
      [0, -1],
    ] as const
  )[direction]
  const target: OriginalPoint = [location[0] + high, location[1] + low]
  check(valid(target), 'native kinematic target outside supported Source coordinates')
  return target
}

export function _m__p_movements(_self: AuthorityOriginalNpcMotion, work: Work): readonly AuthoritySpatialMove[] {
  const o = _self._p_scope()
  check(work.phase === 'sealed', 'sealed common motion plan required')
  if (
    same(work.before.location, work.after.location) &&
    same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset)
  )
    return Object.freeze([])
  return Object.freeze([
    copyAuthoritySpatialMove({
      actor: o.actor,
      from: { map: o.map, location: work.before.location, offset: work.before.locomotion.screenOffset },
      to: { map: o.map, location: work.after.location, offset: work.after.locomotion.screenOffset },
      reason: work.after.locomotion.mode ? 'original-frame' : 'original-center',
    }),
  ])
}

export function _m__p_lightOperations(_self: AuthorityOriginalNpcMotion, work: Work): readonly ObjectLightPopulationOperation[] {
  return Object.freeze(
    _self._p_movements(work).map(move =>
      same(move.from.location, move.to.location)
        ? Object.freeze({ kind: 'offset' as const, actor: move.actor, offset: move.to.offset })
        : Object.freeze({
            kind: 'move' as const,
            actor: move.actor,
            mapId: move.to.map.id!,
            location: move.to.location,
            offset: move.to.offset,
          }),
    ),
  )
}

export function _m_prepareFinalizedWorld(_self: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcMotion | undefined {
  const work = _self._p_drafts.get(draft)
  if (!work) return undefined
  _self._p_review(work, 'preparing')
  const o = _self._p_scope()
  if (!same(work.before.location, work.after.location))
    work.placement = preparePartyPlacement([
      {
        entity: o.actor,
        destination: o.map,
        position: [...work.after.location] as Position,
        sourceOffset: work.before.locomotion.screenOffset,
      },
    ])
  work.phase = 'sealed'
  const owner = new WeakRef(_self),
    step = (operation: ReceiptOperation) => {
      const value = owner.deref()
      check(value, 'motion owner expired')
      value._p_world(work, operation)
    }
  return Object.freeze({
    rollbackBarrier: true,
    get movementOperations() {
      const value = owner.deref()
      check(value, 'motion owner expired')
      return value._p_movements(work)
    },
    get lightOperations() {
      const value = owner.deref()
      check(value, 'motion owner expired')
      return value._p_lightOperations(work)
    },
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_receipt(_self: AuthorityOriginalNpcMotion, work: Work, operation: ReceiptOperation): void {
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  _self._p_transitioning = true
  try {
    if (operation === 'preflightApply' || operation === 'apply') {
      _self._p_review(work, 'sealed')
      if (operation === 'apply') work.receiptApplied = true
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') {
        _self._p_review(work, 'applied')
        work.placement?.preflightRollback()
      }
      return
    }
    if (operation === 'rollback') {
      check(work.phase !== 'applied', 'undo the common motion participant first')
      if (work.phase !== 'published') _self._p_close(work, 'undone')
      return
    }
    if (operation === 'publish') {
      check(work.receiptApplied, 'motion draft receipt was not installed')
      _self._p_review(work, 'applied', true)
      return
    }
    check(work.phase !== 'applied', 'undo motion before draft release')
    if (!['published', 'undone', 'discarded'].includes(work.phase)) _self._p_close(work, 'discarded')
  } finally {
    _self._p_transitioning = false
  }
}

export function _m__p_world(_self: AuthorityOriginalNpcMotion, work: Work, operation: ReceiptOperation): void {
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  _self._p_transitioning = true
  try {
    if (operation === 'preflightApply' || operation === 'apply') {
      _self._p_review(work, 'sealed', true)
      if (operation === 'apply') {
        check(work.receiptApplied, 'motion requires its genuine draft receipt')
        if (work.native) {
          const fence = _self._p_installPlanningFence(work)
          try {
            if (work.placement) applyPartyPlacementWithOriginalNpcPlanningFence(work.placement, fence)
            else assertMotionPlanningInstallFence.call(_self, fence)
          } finally {
            _self._p_closePlanningInstallFence(fence)
          }
        } else work.placement?.apply()
        _self._p_state = work.after
        work.phase = 'applied'
      }
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') {
        _self._p_review(work, 'applied')
        work.placement?.preflightRollback()
      }
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'sealed' || work.phase === 'applied', 'motion undo is terminal')
      if (work.phase === 'applied') {
        _self._p_review(work, 'applied')
        work.placement?.rollback()
        _self._p_state = work.before
      }
      _self._p_close(work, 'undone')
      return
    }
    if (operation === 'publish') {
      _self._p_review(work, 'applied', true)
      _self._p_close(work, 'published')
      return
    }
    if (['published', 'undone', 'discarded'].includes(work.phase)) return
    check(work.phase !== 'applied', 'undo motion before common release')
    _self._p_close(work, 'discarded')
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_prepareRegistrationBinding(_self: AuthorityOriginalNpcMotion, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
): PreparedAuthorityOriginalSourceBinding {
  check(
    _self._p_readTokens.size === 0 &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning,
    'quiescent motion required for registration',
  )
  const token = Object.freeze({})
  _self._p_registrationReservation = token
  try {
    const o = _self._p_baseLive(),
      state = _self._p_state,
      registry = _self._p_registry!,
      lease = _self._p_lease!,
      handle = _self._p_handle!,
      expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    check(
      reading.mode === 'registration' &&
        reading.beforeRegistry === registry &&
        reading.beforeResourceEpoch === _self._p_epoch &&
        reading.resourceEpoch === _self._p_epoch,
      'motion requires a same-epoch current-registry registration',
    )
    _self._p_baseLive()
    check(_self._p_word() === state.currentAid, 'motion registration current word differs')
    check(
      _self._p_registrationReservation === token &&
        !_self._p_registration &&
        !_self._p_pending &&
        _self._p_state === state &&
        _self._p_registry === registry &&
        _self._p_lease === lease &&
        _self._p_handle === handle,
      'motion changed during registration preparation',
    )
    _self._p_registration = {
      token,
      generation,
      expected,
      options: o,
      beforeRegistry: registry,
      afterRegistry: reading.registry as ReadonlyMap<string, Entity>,
      state,
      lease,
      handle,
      phase: 'prepared',
    }
  } finally {
    if (_self._p_registrationReservation === token) _self._p_registrationReservation = null
  }
  const owner = new WeakRef(_self),
    step = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard',
    ) => {
      const value = owner.deref()
      check(value, 'motion owner expired')
      value._p_registrationStep(token, operation)
    }
  return Object.freeze({
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    rollbackComplete: () => step('rollbackComplete'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_registrationStep(_self: AuthorityOriginalNpcMotion, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard',
): void {
  check(!_self._p_transitioning && !_self._p_registrationTransitioning, 'motion registration transition is nonreentrant')
  _self._p_registrationTransitioning = true
  try {
    const work = _self._p_registration
    if (!work) {
      check(operation === 'discard' && _self._p_retiredRegistrations.has(token), 'motion registration expired')
      return
    }
    check(work.token === token && _self._p_options === work.options, 'foreign motion registration')
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
          after = phase === 'installed' || phase === 'publication',
          registry = after ? work.afterRegistry : work.beforeRegistry
        check(
          r.mode === 'registration' &&
            r.resourceEpoch === _self._p_epoch &&
            r.beforeResourceEpoch === _self._p_epoch &&
            r.beforeRegistry === work.beforeRegistry &&
            r.registry === work.afterRegistry,
          'motion registration generation changed',
        )
        _self._p_baseLive(registry)
        check(
          _self._p_registration === work &&
            _self._p_options === work.options &&
            !_self._p_pending &&
            _self._p_state === work.state &&
            _self._p_lease === work.lease &&
            _self._p_handle === work.handle &&
            _self._p_registry === (work.phase === 'applied' ? work.afterRegistry : work.beforeRegistry),
          'motion registration state/allocation changed during review',
        )
        check(
          work.options.actor.base.location.x === work.state.location[0] &&
            work.options.actor.base.location.y === work.state.location[1],
          'motion registration accepted location changed',
        )
      },
      release = () => {
        _self._p_retiredRegistrations.add(token)
        _self._p_registration = null
      }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'motion registration no longer prepared')
      review('before')
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'motion registration apply is terminal')
      review('installed')
      _self._p_registry = work.afterRegistry
      work.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'motion registration undo is terminal')
      if (work.phase === 'applied') review('installed')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'motion registration undo is terminal')
      if (work.phase === 'applied') review('installed')
      _self._p_registry = work.beforeRegistry
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'motion outer rollback not pending')
      review('rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied motion registration publication')
      try {
        review('publication')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return
    check(work.phase === 'prepared', 'finish motion registration before discard')
    release()
  } finally {
    _self._p_registrationTransitioning = false
  }
}
