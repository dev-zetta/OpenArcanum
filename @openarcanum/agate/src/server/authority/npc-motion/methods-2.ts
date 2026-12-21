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
  check,
  freeze,
  resourceEpoch,
  same,
  valid,
} from './support'

export function _m__p_prepareMotionRestore(_self: AuthorityOriginalNpcMotion, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  image: unknown,
  queuedLocation?: OriginalPoint,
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
    'quiescent motion required for restore',
  )
  const token = Object.freeze({})
  _self._p_restoreReservation = token
  try {
    const o = _self._p_baseLive(),
      before = _self._p_state,
      registry = _self._p_registry!,
      lease = _self._p_lease!,
      beforeHandle = _self._p_handle!
    if (queuedLocation) {
      _self._p_runBinding()
      _self._p_queuedState(before)
    } else _self._p_idle(before)
    _self._p_at(before)
    check(
      _self._p_word() === (queuedLocation ? before.currentAid : _self._p_motionWord(before.locomotion)),
      'live restore word differs',
    )
    const saved = queuedLocation
      ? readOriginalNpcMotionQueuedCheckpoint(image)
      : readOriginalNpcMotionIdleCheckpoint(image)
    if (queuedLocation)
      check(same(saved.location, queuedLocation), 'queued checkpoint must match genuine prospective actor LOCATION')
    check(
      saved.contentIdentity === o.content.identity &&
        saved.mapId === o.map.id &&
        saved.sourcePath === o.content.sourcePath &&
        valid(saved.location) &&
        saved.location[0] < o.map.width * 64 &&
        saved.location[1] < o.map.height * 64,
      'idle checkpoint content/map/location differs',
    )
    const expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    check(
      reading.mode === 'restore' &&
        reading.beforeRegistry === registry &&
        reading.beforeResourceEpoch === _self._p_epoch &&
        reading.resourceEpoch !== reading.beforeResourceEpoch,
      'motion restore requires the genuine NEW Resource epoch',
    )
    const resources = readAuthorityResourceActor(o.resources, o.actor, undefined, reading.preparedResources)
    check(
      resources.profile === _self._p_resourceProfile() && resources.life === 'conscious' && resources.fatiguePoints > 0,
      'idle restore requires admitted conscious source Resources and positive Run fatigue',
    )
    const selected = readAuthorityRuntimeReferenceCandidateMember(
      reading.allocations,
      o.references,
      o.manager,
      reading.registry,
      o.actor,
      'before',
    )
    check(
      selected?.actor === o.actor && selected.row.active,
      'idle restore requires active genuine candidate allocation',
    )
    const afterHandle = Object.freeze({ ...selected.row.handle }),
      queued = queuedLocation ? readOriginalNpcMotionQueuedCheckpoint(saved) : null,
      after = queued
        ? freeze({
            revision: queued.revision,
            location: queued.location,
            runRequested: queued.runRequested,
            locomotion: queued.locomotion,
            segmentCompleted: queued.segmentCompleted,
            currentAid: queued.currentAid,
            native: queued.native,
          })
        : freeze({
            revision: saved.revision,
            location: saved.location,
            runRequested: false,
            locomotion: createOriginalLocomotionState(((saved.currentAid >>> 11) & 7) as OriginalDirection),
            segmentCompleted: false,
            currentAid: saved.currentAid,
            native: false,
          })
    if (queued) _self._p_queuedState(after)
    else _self._p_idle(after)
    _self._p_at(before)
    check(
      _self._p_word() === (queuedLocation ? before.currentAid : _self._p_motionWord(before.locomotion)) &&
        _self._p_restoreReservation === token &&
        !_self._p_restore &&
        !_self._p_pending &&
        _self._p_options === o &&
        _self._p_state === before &&
        _self._p_registry === registry &&
        _self._p_lease === lease &&
        _self._p_handle === beforeHandle,
      'motion changed during restore preparation',
    )
    _self._p_restore = {
      token,
      generation,
      expected,
      options: o,
      beforeRegistry: registry,
      afterRegistry: reading.registry as ReadonlyMap<string, Entity>,
      before,
      after,
      beforeEpoch: _self._p_epoch,
      afterEpoch: reading.resourceEpoch,
      lease,
      beforeHandle,
      afterHandle,
      queued: queuedLocation !== undefined,
      phase: 'prepared',
    }
  } finally {
    if (_self._p_restoreReservation === token) _self._p_restoreReservation = null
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
      value._p_restoreStep(token, operation)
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

export function _m__p_restoreStep(_self: AuthorityOriginalNpcMotion, 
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
  check(!_self._p_transitioning && !_self._p_restoreTransitioning, 'motion restore transition is nonreentrant')
  _self._p_restoreTransitioning = true
  try {
    const work = _self._p_restore
    if (!work) {
      check(operation === 'discard' && _self._p_retiredRestores.has(token), 'motion restore expired')
      return
    }
    check(work.token === token && _self._p_options === work.options, 'foreign motion restore')
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
          after = phase === 'installed' || phase === 'publication',
          state = after ? work.after : work.before,
          registry = after ? work.afterRegistry : work.beforeRegistry,
          epoch = after ? work.afterEpoch : work.beforeEpoch,
          handle = after ? work.afterHandle : work.beforeHandle
        check(
          r.mode === 'restore' &&
            r.beforeRegistry === work.beforeRegistry &&
            r.registry === work.afterRegistry &&
            r.beforeResourceEpoch === work.beforeEpoch &&
            r.resourceEpoch === work.afterEpoch,
          'motion restore generation changed',
        )
        const resources = readAuthorityResourceActor(
          work.options.resources,
          work.options.actor,
          undefined,
          phase === 'before' || phase === 'installed' ? r.preparedResources : undefined,
        )
        check(
          resources.profile === _self._p_resourceProfile() &&
            resources.life === 'conscious' &&
            resources.fatiguePoints > 0,
          'idle restore Resource admission changed',
        )
        _self._p_baseLive(registry, epoch, handle)
        const installed = work.phase === 'applied'
        check(
          _self._p_restore === work &&
            _self._p_options === work.options &&
            !_self._p_pending &&
            _self._p_state === (installed ? work.after : work.before) &&
            _self._p_registry === (installed ? work.afterRegistry : work.beforeRegistry) &&
            _self._p_epoch === (installed ? work.afterEpoch : work.beforeEpoch) &&
            _self._p_handle === (installed ? work.afterHandle : work.beforeHandle) &&
            _self._p_lease === work.lease,
          'motion restore private prefix changed',
        )
        if (work.queued) {
          _self._p_runBinding()
          _self._p_queuedState(state)
        } else _self._p_idle(state)
        check(
          work.options.actor.base.location.x === state.location[0] &&
            work.options.actor.base.location.y === state.location[1],
          'motion restore physical location differs',
        )
      },
      release = () => {
        _self._p_retiredRestores.add(token)
        _self._p_restore = null
      }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'motion restore no longer prepared')
      review('before')
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'motion restore apply is terminal')
      review('installed')
      _self._p_registry = work.afterRegistry
      _self._p_epoch = work.afterEpoch
      _self._p_handle = work.afterHandle
      _self._p_state = work.after
      work.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'motion restore undo is terminal')
      if (work.phase === 'applied') review('installed')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'motion restore undo is terminal')
      if (work.phase === 'applied') review('installed')
      _self._p_registry = work.beforeRegistry
      _self._p_epoch = work.beforeEpoch
      _self._p_handle = work.beforeHandle
      _self._p_state = work.before
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'motion outer restore rollback not pending')
      review('rollback-complete')
      check(_self._p_word() === work.before.currentAid, 'rolled-back motion word differs')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied motion restore publication')
      try {
        review('publication')
        check(_self._p_word() === work.after.currentAid, 'restored motion word differs')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return
    check(work.phase === 'prepared', 'finish motion restore before discard')
    release()
  } finally {
    _self._p_restoreTransitioning = false
  }
}

export function _m__p_assertCanDispose(_self: AuthorityOriginalNpcMotion): void {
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
    'finish motion transaction before disposal',
  )
}

export function _m_dispose(_self: AuthorityOriginalNpcMotion): void {
  _self._p_assertCanDispose()
  _self._p_releasePlanningStates()
  _self._p_planningEngine = null
  _self._p_runQueueBinding = null
  _self._p_options = null
  _self._p_registry = null
  _self._p_lease = null
  _self._p_base = null
  _self._p_offset = null
  _self._p_handle = null
  _self._p_offsetFields = []
  _self._p_drafts = new WeakMap()
  _self._p_readDrafts = new WeakSet()
  _self._p_readTokens.clear()
}
