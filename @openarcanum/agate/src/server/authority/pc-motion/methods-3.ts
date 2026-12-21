import { readAuthorityOriginalPcKnockdownFrame } from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import { readAuthorityOriginalPcStrikeFrame } from '../AuthorityOriginalCurrentAid'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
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
} from '../../../shared/ai/OriginalLocomotion'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import { createPcMotionBenchmarkStore, type PcMotionStateStore } from '../AuthorityPcMotionState'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceRevision,
  readAuthorityResourceOriginalPcDeath,
  assertAuthorityResourceOriginalPcDyingVetoReading,
} from '../AuthorityResources'
import {
  captureAuthorityResourcePlanningLife,
  reviewAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
  type AuthorityResourcePlanningLifeProof,
} from '../AuthorityResources'
import AuthorityRuntimeReferences, { readAuthorityRuntimeReferenceCandidateMember } from '../AuthorityRuntimeReferences'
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
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalPcMotionInputs, {
  readAuthorityOriginalPcMotionInputs,
  type AuthorityOriginalPcMotionInputReading,
  assertAuthorityOriginalPcMotionInputBindings as inputBindings,
} from '../AuthorityOriginalPcMotionInputs'
import {
  assertOriginalPcMotionContentBindings,
  readOriginalPcMotionClip,
  readOriginalPcMovementArt,
  readOriginalPcVaultArt,
  readOriginalPcVaultDelta,
  type OriginalPcMotionContent,
} from '../OriginalPcMotionContent'
import {
  selectOriginalVaultAnimation,
  faceOriginalVaultPath,
  beginOriginalVault,
  updateOriginalVault,
  crossOriginalVault,
  finishOriginalVault,
  type OriginalVaultHost,
} from '../../combat/OriginalVault'
import { readOriginalAttackGoalTable } from '../OriginalAttackGoalRun'
import { originalFollowerDirection, originalFollowerRotation } from '../OriginalFollowerPolicy'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from '../OriginalActorRotation'
import { withOriginalCritterAidRotation } from '../../../shared/entity/OriginalCurrentAid'
import { readOriginalPcCombatStandArt, readOriginalPcUnarmedStandArt } from '../OriginalPcMotionContent'
import { preparePartyPlacement, type PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import type { ObjectLightSourceFrameOperation, AuthorityObjectLightPrefixCursor } from '../AuthorityObjectLights'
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
import type { AuthorityOriginalPcActionMotionStep } from '../AuthorityOriginalSpellWorld'
import type { OriginalAnimationCellView, OriginalAnimationSavedCell } from '../OriginalAnimationScheduler'
import { originalAttackBeginMove, type OriginalAttackMoveBeginHost } from '../../combat/OriginalAttackMoveBegin'
import { originalAttackSelectMoveAnimation, originalAttackMoveFrameInterval } from '../../combat/OriginalAttackMoveTiming'
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  originalSpellLocationAt,
} from '../OriginalSpellGeometry'
import {
  originalAttackNextCritterFrame,
  originalAttackReachedCenter,
  originalAttackUpdateMove,
  originalAttackContinueMovement,
  type OriginalAttackMoveUpdateHost,
} from '../../combat/OriginalAttackMoveUpdate'
import { originalAttackCleanup, originalAttackStandingWord } from '../../combat/OriginalAttackCleanup'
import { lookupOriginalActorSound } from '../OriginalActorSound'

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
} from '../AuthorityRawPlanningData'

/** Owned physical presentation for the genuine common61 lane. Its scheduler
 * owns timing/path progress; this is not an ordinary public route segment. */
export interface OriginalPcActionMotionPose {
  readonly profile: 'original-pc-action-motion-v1'
  readonly cell: OriginalAnimationCellView
  readonly word: number
  readonly frameIntervalMs: number
  readonly frameStartGameMs: number
}
interface State {
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly nativeMotion?: OriginalPcActionMotionPose
}
interface Work {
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
import type { AuthorityOriginalPcActionMotionClaim } from '../AuthorityOriginalSpellWorld'
import AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'
import {
  allocation,
  check,
  freeze,
  resourceEpoch,
  valid,
  word,
} from './support'

export function _m_prepareRestoreBinding(_self: AuthorityOriginalPcMotion, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  image: unknown,
  pcAidImage: unknown,
  nativeWorld?: AuthorityOriginalSpellWorld,
  stationaryWorld?: AuthorityOriginalSpellWorld,
): PreparedAuthorityOriginalSourceBinding {
  check(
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
    if (!nativeWorld || !before.nativeMotion) _self._p_stopped(before)
    _self._p_at(before)
    const beforeWord = peekAuthorityOriginalCurrentAid(o.currentAid, o.player)
    const native = nativeWorld
      ? (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalNativePcMotionRestore(nativeWorld, _self, generation, 'before')
      : null
    const stationary = stationaryWorld
      ? (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalSourcePcStationaryRestore(stationaryWorld, _self, generation)
      : null
    check(
      !stationary || (!native && pcAidImage === undefined && stationary.motion === image),
      'standalone PC restore requires its actual World image',
    )
    check(
      native
        ? image === undefined &&
            pcAidImage === undefined &&
            target === native.target &&
            _self._p_projectedWord(before, beforeWord)
        : stationary
          ? _self._p_projectedWord(before, beforeWord)
          : beforeWord === word(before.locomotion),
      'live idle restore word differs',
    )
    const saved = native ? native.image : readOriginalPcMotionIdleCheckpoint(image),
      aid = native
        ? { currentAid: native.word }
        : stationary
          ? { currentAid: stationary.word }
          : readOriginalPcCurrentAidSnapshot(pcAidImage)
    const expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target,
        resources: o.resources,
        scripts: o.scripts,
      },
      reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    const geometry = reading.pcMap ?? o.map
    check(
      saved.contentIdentity === o.content.identity &&
        saved.mapId === geometry.id &&
        valid(saved.location) &&
        saved.location[0] < geometry.width * 64 &&
        saved.location[1] < geometry.height * 64,
      'idle checkpoint content/map/location differs',
    )
    check(
      reading.mode === 'restore' &&
        reading.beforeRegistry === registry &&
        reading.beforeResourceEpoch === _self._p_epoch &&
        reading.resourceEpoch !== reading.beforeResourceEpoch,
      'motion restore requires the genuine NEW Resource epoch',
    )
    const resources = readAuthorityResourceActor(o.resources, o.player, undefined, reading.preparedResources)
    const afterDead = !!(native?.death ?? stationary?.death),
      beforeDead = readAuthorityResourceActor(o.resources, o.player).life === 'dead'
    const fatigue = require('../AuthorityResources') as typeof import('../AuthorityResources'),
      beforeUnconscious = !!nativeWorld && fatigue.hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player),
      afterUnconscious =
        !!nativeWorld &&
        fatigue.hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, undefined, reading.preparedResources)
    if (beforeDead) readAuthorityResourceOriginalPcDeath(o.resources, o.player)
    check(
      resources.profile === 'original-pc64' &&
        (afterDead
          ? resources.life === 'dead'
          : afterUnconscious
            ? !!nativeWorld && resources.life === 'unconscious'
            : resources.life === 'conscious' && (!_self._p_runEnabled || resources.fatiguePoints > 0)) &&
        (!beforeDead || nativeWorld || stationary),
      'idle restore requires admitted Source Resources and actual death provenance',
    )
    const selected = readAuthorityRuntimeReferenceCandidateMember(
      reading.allocations,
      o.references,
      o.manager,
      reading.registry,
      o.player,
      'before',
    )
    check(
      selected?.actor === o.player && selected.row.active,
      'idle restore requires active genuine candidate allocation',
    )
    const active = saved.profile === 'selected-source-pc16086-native-checkpoint-v1' ? saved : null
    check(!active || native?.motion, 'active motion requires its actual World restore allocation')
    const afterHandle = Object.freeze({ ...selected.row.handle }),
      after = freeze({
        revision: saved.revision,
        location: saved.location,
        runRequested: false,
        locomotion: createOriginalLocomotionState(
          active ? active.locomotionDirection : (((aid.currentAid >>> 11) & 7) as OriginalDirection),
          saved.screenOffset,
        ),
        segmentCompleted: false,
        ...(native?.motion ? { nativeMotion: native.motion } : {}),
      })
    _self._p_at(before)
    check(
      peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === beforeWord &&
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
      ...(nativeWorld ? { nativeWorld } : {}),
      options: o,
      beforeRegistry: registry,
      afterRegistry: reading.registry as ReadonlyMap<string, Entity>,
      before,
      after,
      beforeWord,
      afterWord: aid.currentAid,
      beforeDead,
      afterDead,
      beforeUnconscious,
      afterUnconscious,
      beforeEpoch: _self._p_epoch,
      afterEpoch: reading.resourceEpoch,
      lease,
      beforeHandle,
      afterHandle,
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

export function _m__p_restoreStep(_self: AuthorityOriginalPcMotion, 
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
          work.options.player,
          undefined,
          phase === 'before' || phase === 'installed' ? r.preparedResources : undefined,
        )
        const dead = phase === 'rollback-complete' ? work.beforeDead : work.afterDead
        const unconscious = phase === 'rollback-complete' ? work.beforeUnconscious : work.afterUnconscious
        check(
          resources.profile === 'original-pc64' &&
            (dead
              ? resources.life === 'dead'
              : unconscious
                ? !!work.nativeWorld && resources.life === 'unconscious'
                : resources.life === 'conscious' && (!_self._p_runEnabled || resources.fatiguePoints > 0)),
          'idle restore Resource admission changed',
        )
        _self._p_baseLive(registry, epoch, handle, after ? r.pcMap : r.beforePcMap)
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
        if (!state.nativeMotion) _self._p_stopped(state)
        else if (after) {
          check(work.nativeWorld, 'native motion restore World required')
          const active = (
            require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalNativePcMotionRestore(work.nativeWorld, _self, work.generation, phase).motion
          check(
            active &&
              state.nativeMotion.cell === active.cell &&
              state.nativeMotion.word === active.word &&
              state.nativeMotion.frameIntervalMs === active.frameIntervalMs &&
              state.nativeMotion.frameStartGameMs === active.frameStartGameMs,
            'native motion restore allocation changed',
          )
        }
        check(
          work.options.player.base.location.x === state.location[0] &&
            work.options.player.base.location.y === state.location[1],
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
      check(
        peekAuthorityOriginalCurrentAid(work.options.currentAid, work.options.player) === work.beforeWord,
        'rolled-back motion word differs',
      )
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied motion restore publication')
      try {
        review('publication')
        check(
          peekAuthorityOriginalCurrentAid(work.options.currentAid, work.options.player) === work.afterWord,
          'restored motion word differs',
        )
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

export function _m_dispose(_self: AuthorityOriginalPcMotion): void {
  check(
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
  _self._p_releasePlanningStates()
  _self._p_planningEngine = null
  _self._p_options = null
  _self._p_registry = null
  _self._p_lease = null
  _self._p_base = null
  _self._p_offset = null
  _self._p_handle = null
  _self._p_offsetFields = []
  _self._p_drafts = new WeakMap()
}
