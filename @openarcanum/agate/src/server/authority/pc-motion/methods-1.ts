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
  assertDraft,
  check,
  clock,
  freeze,
  handleFor,
  hasTravel,
  pcOwnedRegistryGet,
  pcOwnedRegistryMetadata,
  planningAdd,
  planningAssertEngine,
  planningCap,
  planningCaptureEngine,
  planningDescriptor,
  planningGet,
  planningLive,
  planningReleaseEngine,
  planningSame,
  planningSet,
  planningStates,
  planningTarget,
  planningTuple,
  planningWeak,
  projectedWord,
  resolve,
  resourceEpoch,
  same,
  sameRunInputs,
  valid,
  word,
  type ActionCrossingStep,
  type ActionWordStep,
  type AuthorityOriginalPcMotionPlanningBindings,
  type AuthorityOriginalPcMotionPlanningState,
  type PlanningState,
} from './support'
import {
  pcAttackPlanningRoutes,
  planningMetadataEngine,
  targetInputMotionHasOwn,
  targetInputMotionIsProxy,
  type ReceiptOperation,
} from '../AuthorityOriginalPcMotion'

export function _m_capturePlanningState(_self: AuthorityOriginalPcMotion, 
  expected: AuthorityOriginalPcMotionPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcMotionPlanningState {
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
          actor: new WeakRef(o.player),
          offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
          currentAid: null,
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
      runEnabled: _self._p_runEnabled,
    })
    planningAdd.call(_self._p_planningCaps, cap)
    return cap
  } catch (error) {
    if (proof) planningReleaseEngine.call(engine, proof)
    planningRawDispose(raw)
    throw error
  }
}

export function _m_assertPlanningBeforeEngineUndo(_self: AuthorityOriginalPcMotion, 
  cap: AuthorityOriginalPcMotionPlanningState,
  draft: ScriptTransactionDraft,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  nativeState: AuthorityOriginalAttackNativeActorState,
): void {
  const o = _self._p_scope(),
    n = pcAttackPlanningRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  n.assertAuthorityOriginalAttackNativePlanningActorState(native, capture, nativeState, draft, 'outer-undo')
  check(
    n.readAuthorityOriginalAttackPlanningOwners(b.world, native).pcMotion === _self &&
      b.manager === o.manager &&
      b.player === o.player &&
      b.scripts === o.scripts,
    'actual Native/PC inner undo pair required',
  )
  _self._p_assertPlanningState(cap, draft, 'outer-undo', false)
}

export function _m__p_assertPlanningState(_self: AuthorityOriginalPcMotion, 
  cap: AuthorityOriginalPcMotionPlanningState,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
  fullScript: boolean,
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
  ]
  for (let index = 0; index < roots.length; index++)
    check(
      roots[index] === (state.roots[index] === null ? null : planningLive(state.roots[index]!)),
      'planning motion private prefix changed',
    )
  const registration = _self._p_registration,
    nativeJoin = registration?.native
  if (nativeJoin) {
    check(
      nativeJoin.draft === draft &&
        (registration.phase === 'prepared' || (phase === 'outer-undo' && registration.phase === 'undone')),
      'planning motion registration belongs to another draft or phase',
    )
    const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    api.assertAuthorityOriginalProjectileMotionRegistration(
      nativeJoin.world,
      nativeJoin.grant,
      _self,
      registration.generation,
      draft,
      registration.phase === 'undone' ? 'rollback-complete' : 'before',
    )
  }
  check(
    _self._p_planningEngine === planningLive(state.engine) &&
      _self._p_epoch === state.epoch &&
      _self._p_runEnabled === state.runEnabled &&
      !_self._p_transitioning &&
      (!_self._p_registration || nativeJoin) &&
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
  if (fullScript) planningAssertEngine.call(_self._p_planningEngine!, state.engineProof, draft, phase === 'outer-undo')
  else planningMetadataEngine.call(_self._p_planningEngine!, state.engineProof, draft)
}

export function _m_assertBindings(_self: AuthorityOriginalPcMotion, 
  expected: Pick<
    AuthorityOriginalPcMotionOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
  >,
): void {
  const o = _self._p_scope()
  check(
    o.manager === expected.manager &&
      o.map === expected.map &&
      o.player === expected.player &&
      o.scripts === expected.scripts &&
      o.resources === expected.resources &&
      o.references === expected.references,
    'motion owner belongs to another source world/service tuple',
  )
}

export function _m_assertTargetInputMetadata(_self: AuthorityOriginalPcMotion, 
  expected: Pick<
    AuthorityOriginalPcMotionOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
  >,
  world?: AuthorityOriginalSpellWorld,
  draft?: ScriptTransactionDraft,
): void {
  const o = _self._p_scope()
  check(
    expected && typeof expected === 'object' && !targetInputMotionIsProxy(expected),
    'actual target input metadata tuple required',
  )
  const keys = ['manager', 'map', 'player', 'scripts', 'resources', 'references'] as const
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index]!,
      before = planningDescriptor(o, key),
      after = planningDescriptor(expected, key)
    check(
      before && after && targetInputMotionHasOwn(after, 'value') && after.value === before.value,
      'target input motion owner tuple differs',
    )
  }
  check(
    !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'stationary target input cannot consume an independent pending PC pose',
  )
  if (_self._p_pending) {
    check(
      world && draft && (_self._p_stationaryTurnDraft(world, draft) || _self._p_stationaryCleanupDraft(world, draft)),
      'stationary target input cannot consume an independent pending PC pose',
    )
    assertDraft.call(o.scripts.engine, draft)
  }
}

export function _m__p_stationaryTurnDraft(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
  const work = _self._p_drafts.get(draft)
  if (
    !work ||
    work !== _self._p_pending ||
    work.phase !== 'preparing' ||
    work.stationaryTurn?.world.deref() !== world ||
    work.before !== _self._p_state ||
    !same(work.before.location, work.after.location) ||
    !same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset) ||
    ((work.beforeWord ^ work.afterWord) & ~0x3800) !== 0
  )
    return false
  _self._p_stopped(work.before)
  _self._p_stopped(work.after)
  return true
}

export function _m__p_stationaryCleanupDraft(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
  const work = _self._p_drafts.get(draft)
  if (
    work &&
    work === _self._p_pending &&
    work.phase === 'preparing' &&
    work.dialogueCleanup?.world.deref() === world &&
    work.before === _self._p_state &&
    same(work.before.location, work.after.location) &&
    same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset)
  ) {
    check(
      work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run',
      'dialogue cleanup lost its actual moving prefix',
    )
    _self._p_stopped(work.after)
    return true
  }
  if (
    !work ||
    work !== _self._p_pending ||
    work.phase !== 'preparing' ||
    work.actionCleanup?.world.deref() !== world ||
    work.before !== _self._p_state ||
    work.before.locomotion.mode !== null ||
    work.after.nativeMotion !== undefined ||
    !same(work.before.location, work.after.location) ||
    (work.before.nativeMotion && work.before.nativeMotion.cell.key !== work.actionCleanup.cell)
  )
    return false
  _self._p_idle(work.after)
  return true
}

export function _m__p_baseLive(_self: AuthorityOriginalPcMotion, 
  expectedRegistry = _self._p_registry,
  expectedEpoch = _self._p_epoch,
  expectedHandle = _self._p_handle,
  expectedMap?: AuthorityMap,
): AuthorityOriginalPcMotionOptions {
  const o = _self._p_scope(),
    registry = expectedRegistry,
    lease = _self._p_lease,
    base = _self._p_base,
    offset = _self._p_offset
  const map = expectedMap ?? readAuthorityOriginalPcAidMap(o.currentAid, o.player)
  check(registry && lease && base && offset, 'world owner disposed')
  check(
    lease.isCurrent() &&
      o.manager.entities === registry &&
      (pcOwnedRegistryMetadata(registry)
        ? pcOwnedRegistryGet(registry, '0')
        : Map.prototype.get.call(registry, '0')) === o.player &&
      o.player.base === base &&
      o.player.map === map &&
      o.player.id === '0' &&
      o.player.sourcePath === '16086.json' &&
      (map.entityManager as unknown) === o.manager &&
      Map.prototype.get.call(o.maps, map.id) === map,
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
  const current = handleFor.call(o.references, o.player)
  check(
    current &&
      expectedHandle &&
      current.low === expectedHandle.low &&
      current.high === expectedHandle.high &&
      resolve.call(o.references, current)?.entity === o.player,
    'controlled reference allocation changed',
  )
  assertOriginalPcMotionContentBindings(o.content, o)
  inputBindings(o.inputs, o.manager, o.map, o.player, o.currentAid)
  return o
}

export function _m__p_profile(_self: AuthorityOriginalPcMotion, 
  reading: AuthorityOriginalPcMotionInputReading,
  weapon: 0 | 1 = (reading.currentAid & 1) as 0 | 1,
): OriginalLocomotionProfile {
  const o = _self._p_scope()
  return validateOriginalLocomotionProfile({
    semantics: 'reviewed-ordinary-critter-v1',
    bodyType: reading.bodyType,
    speed: reading.speed,
    clips: {
      walk: readOriginalPcMotionClip(o.content, 'walk', weapon),
      run: readOriginalPcMotionClip(o.content, 'run', weapon),
    },
  })
}

export function _m__p_inputs(_self: AuthorityOriginalPcMotion, 
  draft?: ScriptTransactionDraft,
  stationaryObservation = false,
  nativeCleanup = false,
  allowCommittedWalkRead = false,
): AuthorityOriginalPcMotionInputReading {
  const o = _self._p_baseLive(),
    reading = readAuthorityOriginalPcMotionInputs(o.inputs, draft, allowCommittedWalkRead)
  const retainedUnconscious =
    (stationaryObservation || nativeCleanup) &&
    (reading.run?.life ?? readAuthorityResourceActor(o.resources, o.player, draft).life) === 'unconscious' &&
    (
      require('../AuthorityResources') as typeof import('../AuthorityResources')
    ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft)
  const retainedDying =
    stationaryObservation &&
    (reading.run?.life ?? readAuthorityResourceActor(o.resources, o.player, draft).life) === 'dead'
  if (retainedDying) {
    // Completed default death and a Dying veto remain observable while
    // physically stationary. Movement writers still use the conscious-only
    // inputs below, never this read-only path.
    ;(require('../AuthorityResources') as typeof import('../AuthorityResources')).readAuthorityResourceOriginalPcDeath(
      o.resources,
      o.player,
      draft,
    )
    _self._p_idle(_self._p_state)
  }
  if (reading.run) {
    // The genuine Run-enabled input owner reads Resource and carrying before
    // its terminal primary/word fences. Do not add another actor callback.
    check(
      (reading.run.life === 'conscious' && reading.run.fatiguePoints > 0) || retainedDying || retainedUnconscious,
      'conscious or genuinely exhausted Source PC required',
    )
  } else {
    const resources = readAuthorityResourceActor(o.resources, o.player, draft)
    check(
      resources.profile === 'original-pc64' &&
        (resources.life === 'conscious' || retainedDying || retainedUnconscious),
      'conscious or genuinely exhausted Source PC required',
    )
  }
  _self._p_baseLive()
  check(
    peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === reading.currentAid,
    'motion inputs changed after actor review',
  )
  return reading
}

export function _m__p_reviewPrefix(_self: AuthorityOriginalPcMotion, work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
  check(
    _self._p_pending === work &&
      work.phase === phase &&
      _self._p_state === (phase === 'applied' ? work.after : work.before),
    'motion prefix was superseded',
  )
  if (work.storageRevision !== undefined) {
    const expected = work.storageRevision + (phase === 'applied' && work.before !== work.after ? 1 : 0)
    check(_self._p_stateStore?.revision === expected, 'motion store revision was superseded')
  }
  const state = phase === 'applied' ? work.after : work.before
  check((state.locomotion.mode === 'run') === state.runRequested, 'accepted Run request/gait changed')
  check(!state.runRequested || work.reading.run, 'accepted Run lost its genuine input capability')
  _self._p_at(state)
  if (input) {
    const reading = _self._p_inputs(
      undefined,
      false,
      !!work.before.nativeMotion || work.fatigue?.after.run?.life === 'unconscious',
    )
    let expected = work.reading
    if (work.fatigue) {
      const draft = work.fatigue.draft.deref()
      check(draft, 'player fatigue draft expired')
      const status = reviewAuthorityResourcePlanningLife(work.fatigue.proof, _self._p_scope().resources, draft).phase
      if (status === 'applying' || status === 'applied' || status === 'published') expected = work.fatigue.after
    }
    check(
      reading.speed === work.reading.speed &&
        reading.dexterity === work.reading.dexterity &&
        reading.bodyType === work.reading.bodyType &&
        reading.currentAid === (phase === 'applied' ? work.afterWord : work.beforeWord) &&
        sameRunInputs(reading, expected),
      'motion inputs changed before common commit',
    )
  }
}

export function _m__p_review(_self: AuthorityOriginalPcMotion, work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
  _self._p_reviewPrefix(work, phase, input)
  if (work.nativeCrossing) {
    const cross = work.nativeCrossing
    check(
      work.before.nativeMotion &&
        same(work.after.location, cross.location) &&
        same(work.after.locomotion.screenOffset, cross.offset),
      'native PC crossing lost its exact final pose',
    )
    cross.review()
  }
  work.nativeCenter?.review()
  if (phase === 'sealed') {
    work.placement?.preflightApply()
    if (!same(work.before.location, work.after.location) && !work.nativeCrossing)
      check(_self._p_crossingAllowed(work, work.before.location, work.after.location), 'current crossing became blocked')
  }
}

export function _m_sourceOffset(_self: AuthorityOriginalPcMotion, actor: AuthorityEntity): OriginalPoint | null {
  const o = _self._p_scope()
  if (actor !== o.player) return null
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
      after ? reading.pcMap : reading.beforePcMap,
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
  const work = _self._p_registration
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
      _self._p_registration === work &&
        _self._p_options === work.options &&
        _self._p_state === work.state &&
        _self._p_lease === work.lease &&
        _self._p_handle === work.handle,
      'motion registration offset changed during review',
    )
  return _self._p_state.locomotion.screenOffset
}

export function _m__p_projectedWord(_self: AuthorityOriginalPcMotion, state: State, current: number): boolean {
  if (projectedWord(state, current)) return true
  if (state.nativeMotion) return false
  const o = _self._p_scope()
  if (state.locomotion.mode !== null || state.locomotion.frame !== 0) return false
  if (readAuthorityOriginalPcKnockdownFrame(o.currentAid, o.player, current)) return true
  if (readAuthorityOriginalPcStrikeFrame(o.currentAid, o.player, current)) return true
  if (
    (current & ~0x7c001) === (word(state.locomotion) & ~0x7c001) &&
    readAuthorityOriginalPcStandFrame(o.currentAid, o.player, current)
  )
    return true
  return (
    (current & ~0x7c7c1) === (word(state.locomotion) & ~0x7c7c1) &&
    !!(
      readAuthorityOriginalPcStunFrame(o.currentAid, o.player, current) ||
      readAuthorityOriginalPcDeathFrame(o.currentAid, o.player, current)
    )
  )
}

export function _m__p_projection(_self: AuthorityOriginalPcMotion): { state: State; reading: AuthorityOriginalPcMotionInputReading } {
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
      reading = _self._p_inputs(undefined, true)
    _self._p_at(state)
    check(
      _self._p_state === state && _self._p_projectedWord(state, reading.currentAid),
      'motion state and genuine PC word differ',
    )
    return { state, reading }
  } finally {
    _self._p_transitioning = false
  }
}

export function _m__p_stopped(_self: AuthorityOriginalPcMotion, state: State): void {
  const motion = state.locomotion
  check(
    !state.nativeMotion &&
      motion.mode === null &&
      motion.frame === 0 &&
      motion.dueGameMs === null &&
      motion.segmentTarget === null &&
      !motion.awaitingCenter &&
      !state.runRequested &&
      !state.segmentCompleted,
    'stopped idle PC checkpoint required',
  )
}

export function _m_idleCheckpointSnapshot(_self: AuthorityOriginalPcMotion): OriginalPcMotionIdleCheckpoint {
  const { state, reading } = _self._p_projection(),
    o = _self._p_scope()
  _self._p_stopped(state)
  const image = readOriginalPcMotionIdleCheckpoint({
    version: 2,
    profile: 'selected-source-pc16086-idle-checkpoint-v2',
    contentIdentity: o.content.identity,
    mapId: readAuthorityOriginalPcAidMap(o.currentAid, o.player).id,
    sourcePath: '16086.json',
    revision: state.revision,
    location: state.location,
    screenOffset: state.locomotion.screenOffset,
  })
  // The last query is the captured pure current-word fence; never accept a
  // state read before a provider changed the source word or this prefix.
  // Stationary combat ART belongs to CurrentAid; locomotion owns the stopped
  // physical pose. Projection has authenticated that independent word.
  check(
    _self._p_state === state && peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === reading.currentAid,
    'idle checkpoint changed during capture',
  )
  return image
}

export function _m_nativeCheckpointSnapshot(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): OriginalPcMotionNativeCheckpoint {
  _self._p_scope()
  check(
    !_self._p_restore && !_self._p_restoreReservation && !_self._p_registration && !_self._p_registrationReservation,
    'finish native PC motion binding before capture',
  )
  const owners = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalAttackPlanningOwners(world, native)
  check(owners.pcMotion === _self, 'actual Native PC motion owner required')
  const { state, reading } = _self._p_projection(),
    o = _self._p_scope(),
    pose = state.nativeMotion
  let image: OriginalPcMotionNativeCheckpoint
  if (pose) {
    const motion = state.locomotion,
      cell = pose.cell
    check(
      motion.mode === null &&
        motion.frame === 0 &&
        motion.dueGameMs === null &&
        motion.segmentTarget === null &&
        !motion.awaitingCenter &&
        !state.runRequested &&
        !state.segmentCompleted,
      'native checkpoint cannot borrow an ordinary route',
    )
    check(o.map.id, 'native checkpoint map identity required')
    image = Object.freeze({
      version: 1,
      profile: 'selected-source-pc16086-native-checkpoint-v1',
      contentIdentity: o.content.identity,
      mapId: o.map.id,
      sourcePath: '16086.json',
      revision: state.revision,
      location: state.location,
      screenOffset: motion.screenOffset,
      locomotionDirection: motion.direction,
      cell: Object.freeze({
        slot: cell.slot,
        generation: cell.generation,
        allocationSerial: cell.allocationSerial,
        lane: cell.lane,
        subject: cell.subject,
      }),
      word: pose.word,
      frameIntervalMs: pose.frameIntervalMs,
      frameStartGameMs: pose.frameStartGameMs,
    })
  } else {
    _self._p_idle(state)
    image = readOriginalPcMotionIdleCheckpoint({
      version: 2,
      profile: 'selected-source-pc16086-idle-checkpoint-v2',
      contentIdentity: o.content.identity,
      mapId: readAuthorityOriginalPcAidMap(o.currentAid, o.player).id,
      sourcePath: '16086.json',
      revision: state.revision,
      location: state.location,
      screenOffset: state.locomotion.screenOffset,
    })
  }
  check(
    _self._p_state === state && peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === reading.currentAid,
    'native PC motion changed during capture',
  )
  return image
}

export function _m_sourcePose(_self: AuthorityOriginalPcMotion): OriginalSourcePose {
  const { state, reading } = _self._p_projection()
  if (state.nativeMotion) {
    const native = state.nativeMotion,
      animation = (native.word >>> 6) & 31,
      interval = native.frameIntervalMs
    check(
      (animation === 1 || animation === 6 || animation === 13) && interval > 0,
      'actual admitted PC movement presentation required',
    )
    return Object.freeze({
      screenOffset: state.locomotion.screenOffset,
      direction: ((native.word >>> 11) & 7) as OriginalDirection,
      animation: Object.freeze({
        mode: animation === 13 ? ('vault' as const) : animation === 1 ? ('walk' as const) : ('run' as const),
        frame: (native.word >>> 14) & 31,
        frameDurationMs: interval,
        elapsedFrameMs: Math.min(
          interval - 1,
          Math.max(0, Math.floor((clock.call(_self._p_scope().scripts.engine) - native.frameStartGameMs) / 8)),
        ),
      }),
    })
  }
  // An idle Stand consumes no locomotion clip. Its own captured artwork can
  // remain available even when weapon1 movement has no reviewed fallback.
  const o = _self._p_scope(),
    pose = originalLocomotionPose(
      state.locomotion,
      clock.call(o.scripts.engine),
      _self._p_profile(reading, state.locomotion.mode === null ? 0 : ((reading.currentAid & 1) as 0 | 1)),
    ),
    strike = readAuthorityOriginalPcStrikeFrame(o.currentAid, o.player, reading.currentAid)
  const knockdown = readAuthorityOriginalPcKnockdownFrame(o.currentAid, o.player, reading.currentAid)
  if (knockdown)
    return Object.freeze({ ...pose, direction: ((reading.currentAid >>> 11) & 7) as OriginalDirection, knockdown })
  if (strike)
    return Object.freeze({
      ...pose,
      direction: ((reading.currentAid >>> 11) & 7) as OriginalDirection,
      attack: strike,
    })
  const stand = readAuthorityOriginalPcStandFrame(o.currentAid, o.player, reading.currentAid)
  if (stand) return Object.freeze({ ...pose, stand })
  const stunned = readAuthorityOriginalPcStunFrame(o.currentAid, o.player, reading.currentAid)
  if (stunned) return Object.freeze({ ...pose, stunned })
  const death = readAuthorityOriginalPcDeathFrame(o.currentAid, o.player, reading.currentAid)
  return death ? Object.freeze({ ...pose, death }) : pose
}

export function _m__p_work(_self: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft, native = false, allowCommittedWalkRead = false): Work {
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
  check(native || !_self._p_state.nativeMotion, 'native PC item-use owns this physical pose')
  check(_self._p_state.revision < Number.MAX_SAFE_INTEGER, 'motion revision exhausted')
  check(
    !hasTravel.call(o.scripts.engine, draft, o.player.id),
    'pending travel must cancel through its host before motion',
  )
  const pose = draft.stationaryObjectPose(o.player.id)
  check(pose.mapId === o.player.map.id && same(pose.location, _self._p_state.location), 'motion draft pose differs')
  const beforeWord = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
  check(
    projectedWord(_self._p_state, beforeWord),
    'motion state and genuine PC word differ; retire active fidget before movement',
  )
  const work: Work = {
    before: _self._p_state,
    after: _self._p_state,
    reading: null as unknown as AuthorityOriginalPcMotionInputReading,
    beforeWord,
    afterWord: beforeWord,
    clock: draft.gameClockMs(),
    phase: 'preparing',
    receiptApplied: false,
    storageRevision: _self._p_stateStore?.revision,
  }
  // Reserve before callback-bearing instantaneous inputs. A provider cannot
  // prepare another frame or replace the prefix we are about to consume.
  _self._p_pending = work
  _self._p_drafts.set(draft, work)
  try {
    const reading = _self._p_inputs(draft, false, native, allowCommittedWalkRead)
    check(reading.currentAid === work.beforeWord, 'motion state and genuine PC word differ')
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

export function _m__p_stage<T>(_self: AuthorityOriginalPcMotion, 
  draft: ScriptTransactionDraft,
  action: (work: Work) => T,
  options: {
    native?: true
    cleanup?: Readonly<{ world: AuthorityOriginalSpellWorld; cell: object }>
    allowCommittedWalkRead?: boolean
  } = {},
): T {
  const { native = false, cleanup, allowCommittedWalkRead = false } = options
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  _self._p_transitioning = true
  try {
    assertDraft.call(_self._p_scope().scripts.engine, draft)
    return draft.guard(() => {
      const prior = _self._p_drafts.get(draft)
      if (prior && cleanup) {
        check(
          _self._p_pending === prior &&
            prior.phase === 'preparing' &&
            prior.actionCleanup?.world.deref() === cleanup.world &&
            prior.actionCleanup.cell === cleanup.cell,
          'PC reverse cleanup requires its exact World/common motion work',
        )
        _self._p_review(prior, 'preparing')
        return action(prior)
      }
      const work = _self._p_work(draft, native, allowCommittedWalkRead)
      if (cleanup) work.actionCleanup = Object.freeze({ world: new WeakRef(cleanup.world), cell: cleanup.cell })
      return action(work)
    })
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_itemUseWordClaim(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  aid: AuthorityOriginalCurrentAid,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcActionWordClaim {
  const step = _self._p_actionWord
  check(
    step &&
      step.world === world &&
      step.token === token &&
      step.draft === draft &&
      _self._p_transitioning &&
      _self._p_pending === step.work &&
      _self._p_drafts.get(draft) === step.work,
    'actual active PC item-use word step required',
  )
  check(_self._p_scope().currentAid === aid, 'actual paired PC item-use word owner required')
  step.claim.review()
  return step.claim
}

export function _m_stageSourceTurnRotation(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): 0 | 1 {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcTurnMotionClaim,
    claim = read(world, _self, token, draft),
    o = _self._p_scope()
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual PC turn motion binding required: ' + key)
  return _self._p_stage(draft, work => {
    claim.review()
    _self._p_stopped(work.before)
    check(
      work.beforeWord === claim.beforeWord &&
        (work.beforeWord & 0x7c7c0) === 0 &&
        claim.afterWord === ((work.beforeWord & ~0x3800) | (claim.direction << 11)) >>> 0,
      'PC turn must preserve its actual standing body/equipment/frame',
    )
    check(writeStand(o.currentAid, claim.direction, draft), 'Destroyed PC cannot rotate')
    work.afterWord = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
    check(work.afterWord === claim.afterWord, 'PC turn canonical word differs')
    work.after = freeze({
      ...work.after,
      revision: work.before.revision + 1,
      locomotion: { ...work.after.locomotion, direction: claim.direction },
    })
    claim.review()
    work.stationaryTurn = Object.freeze({ world: new WeakRef(world) })
    return 1
  })
}

export function _m_stageSourceStrikeFacing(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): void {
  const o = _self._p_scope(),
    read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcStrikeAidClaim
  const claim = read(world, o.currentAid, token, draft)
  check(
    claim.actor === o.player &&
      claim.content === o.content &&
      claim.operation === 'facing' &&
      ((claim.beforeWord ^ claim.afterWord) & ~0x3800) === 0,
    'actual PC strike facing required',
  )
  _self._p_stage(draft, work => {
    _self._p_idle(work.before)
    check(work.beforeWord === claim.beforeWord, 'PC strike facing lost its initial word')
    const direction = ((claim.afterWord >>> 11) & 7) as OriginalDirection
    work.afterWord = claim.afterWord
    work.after = freeze({
      ...work.before,
      revision: work.before.revision + 1,
      locomotion: { ...work.before.locomotion, direction },
    })
  })
}

export function _m_itemUseCrossingClaim(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalPcActionCrossingClaim {
  const step = _self._p_actionCrossing
  check(
    step &&
      step.world === world &&
      step.token === token &&
      step.draft === draft &&
      step.phase === phase &&
      _self._p_transitioning &&
      _self._p_pending === step.work &&
      _self._p_drafts.get(draft) === step.work,
    'actual active PC item-use crossing required',
  )
  step.claim.review()
  return step.claim
}

export function _m_itemUseCenterClaim(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  operation: AuthorityOriginalPcCenterOperation,
): AuthorityOriginalPcActionCenterClaim {
  const step = _self._p_actionCenter
  check(
    step &&
      step.world === world &&
      step.token === token &&
      step.draft === draft &&
      step.operation === operation &&
      _self._p_transitioning &&
      _self._p_pending === step.work &&
      _self._p_drafts.get(draft) === step.work,
    'actual active PC movement center required',
  )
  step.claim.review()
  return step.claim
}

export function _m_nativeFrameTrace(_self: AuthorityOriginalPcMotion, 
  draft: ScriptTransactionDraft,
): readonly Readonly<{ location: OriginalPoint; offset: OriginalPoint }>[] {
  const work = _self._p_drafts.get(draft)
  check(work && _self._p_pending === work && work.phase === 'preparing', 'actual preparing PC frame trace required')
  assertDraft.call(_self._p_scope().scripts.engine, draft)
  // Diagnostic scalars only; prefix cursors, Work and common keys stay private.
  return Object.freeze(
    (work.nativePoses ?? []).map(row =>
      Object.freeze({
        location: Object.freeze([...row.state.location]) as OriginalPoint,
        offset: Object.freeze([...row.state.locomotion.screenOffset]) as OriginalPoint,
      }),
    ),
  )
}

export function _m__p_writeItemUseWord(_self: AuthorityOriginalPcMotion, 
  work: Work,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  operation: AuthorityOriginalPcActionWordClaim['operation'],
  word: number,
): void {
  check(!_self._p_actionWord, 'PC item-use word step is nonreentrant')
  if (operation === 'position-invalidate' || operation === 'position-sync')
    check(
      _self._p_actionCrossing?.work === work && _self._p_actionCrossing.phase === 'refresh',
      'actual PC position-refresh word tail required',
    )
  const o = _self._p_scope(),
    source = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    step: ActionWordStep = {
      world,
      token,
      draft,
      work,
      claim: null as unknown as AuthorityOriginalPcActionWordClaim,
    },
    review = () => {
      check(
        _self._p_actionWord === step &&
          _self._p_transitioning &&
          _self._p_pending === work &&
          work.phase === 'preparing' &&
          _self._p_drafts.get(draft) === work &&
          _self._p_options === o,
        'PC item-use word invocation expired',
      )
      source.review()
      check(
        source.operation === 'cleanup'
          ? operation === 'semantic' || operation === 'offset-invalidate'
          : source.operation === 'vault'
            ? source.context.frame.goal === 14
            : source.operation === 'turn'
              ? operation === 'semantic' && source.context.frame.goal === 53
              : source.operation === 'update' &&
                (source.context.frame.goal === 61 ||
                  (source.action === 'pc-move' && source.context.frame.goal === 5)) &&
                source.context.state.currentState === 2,
        'actual selected PC native word step required',
      )
    }
  step.claim = Object.freeze({
    operation,
    word,
    vault: source.operation === 'vault',
    previousWord: peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
    content: o.content,
    cell: source.common,
    review,
  })
  _self._p_actionWord = step
  try {
    review()
    check(
      writeItemUseWord(o.currentAid, _self, world, token, draft),
      'Destroyed PC cannot write its native movement frame',
    )
    review()
  } finally {
    if (_self._p_actionWord === step) _self._p_actionWord = null
  }
}

export function _m_stageSourceActionTurn(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    o = _self._p_scope(),
    c = claim.context,
    cleanup = c.state.process?.phase !== 'callback'
  claim.review()
  check(
    claim.action === 'pc-move' &&
      claim.operation === 'turn' &&
      c.frame.goal === 53 &&
      c.frame.turnDirection !== undefined,
    'actual movement-owned53 rotation required',
  )
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual PC movement-turn binding required: ' + key)
  return _self._p_stage(
    draft,
    work => {
      if (work.before.nativeMotion)
        check(work.before.nativeMotion.cell.key === claim.common.key, 'path turn must retain its own native PC body')
      else _self._p_idle(work.before)
      const current = () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
        missing = (): never => {
          throw Error('Active PC path turn requires its original turn-accounting owner')
        },
        result = (cleanup ? cleanupOriginalActorRotation : stepOriginalActorRotation)(
          {
            guard: body => draft.guard(body),
            spellFlags: () => claim.actorState().spellFlags,
            objectType: () => 15,
            critterFlags: () => claim.actorState().critterFlags,
            currentAid: current,
            combatMode: () => {
              claim.realtime()
              return 0
            },
            isActiveActor: missing,
            rotationMode: () => {
              claim.realtime()
              return 0
            },
            withRotation: withOriginalCritterAidRotation,
            validateArt: aid => {
              const kind = (aid >>> 6) & 31
              if (kind === 0) (aid & 1 ? readOriginalPcCombatStandArt : readOriginalPcUnarmedStandArt)(o.content, aid)
              else readOriginalPcMovementArt(o.content, aid)
              return 0
            },
            setCurrentAid: (_id, aid) => {
              const before = current()
              check(((before ^ aid) & ~0x3800) === 0, 'path rotation must preserve actual body, equipment and frame')
              _self._p_writeItemUseWord(work, world, token, draft, 'semantic', aid)
              work.afterWord = aid
              const native = work.after.nativeMotion
              work.after = freeze({
                ...work.after,
                revision: work.before.revision + 1,
                locomotion: { ...work.after.locomotion, direction: ((aid >>> 11) & 7) as OriginalDirection },
                ...(native ? { nativeMotion: Object.freeze({ ...native, word: aid }) } : {}),
              })
            },
            storeGoalAid: aid => {
              claim.review()
              c.frame.animationAid = aid
            },
          },
          o.player.sourcePath,
          c.frame.turnDirection!,
        ).nativeReturn
      claim.review()
      _self._p_review(work, 'preparing')
      return result
    },
    { native: true, cleanup: cleanup ? { world, cell: claim.common.key } : undefined },
  )
}

export function _m_stageSourceActionVault(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    o = _self._p_scope(),
    c = claim.context
  claim.review()
  check(
    claim.operation === 'vault' && c.frame.goal === 14 && c.state.process?.phase === 'callback',
    'actual selected PC Vault invocation required',
  )
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual PC Vault physical binding required: ' + key)
  const row = readOriginalAttackGoalTable(14).rows[c.state.currentState]!,
    callback = row.callback
  return _self._p_stage(
    draft,
    work => {
      if (work.before.nativeMotion)
        check(work.before.nativeMotion.cell.key === claim.common.key, 'PC Vault cannot adopt another common pose')
      else _self._p_idle(work.before)
      const unsupported = (operation: string): never => {
          throw Object.assign(new Error('Original PC Vault: ' + operation + ' requires its defining owner'), {
            code: 'UNSUPPORTED_SOURCE_PC_VAULT',
            operation,
            goal: 14,
            row: c.state.currentState,
            callback,
          })
        },
        current = () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
        source = (id: string | null) => {
          claim.review()
          check(id === o.player.sourcePath, 'actual PC Vault source required')
        },
        word = (aid: number) => {
          check(
            Number.isInteger(aid) &&
              aid >= 0 &&
              aid <= 0xffffffff &&
              aid >>> 28 === 2 &&
              (aid & ~0x7ffc0) === (work.beforeWord & ~0x7ffc0),
            'PC Vault must retain its genuine body/equipment',
          )
          return aid >>> 0
        },
        animation = (aid: number) => (word(aid) >>> 6) & 31,
        setAnimation = (aid: number, kind: number) => {
          check(Number.isInteger(kind) && kind >= 0 && kind < 32, 'native PC animation required')
          return ((word(aid) & ~0x7c0) | (kind << 6)) >>> 0
        },
        info = (aid: number) =>
          animation(aid) === 13 ? readOriginalPcVaultArt(o.content, aid) : readOriginalPcMovementArt(o.content, aid),
        install = (aid: number, operation: 'semantic' | 'raw-frame' = 'semantic') => {
          const kind = animation(aid)
          check(
            kind === 0 || kind === 1 || kind === 6 || kind === 13,
            'admitted PC Vault/Walk/Run/Stand word required',
          )
          if (kind !== 0) info(aid)
          _self._p_writeItemUseWord(work, world, token, draft, operation, aid)
          work.afterWord = aid
          if (kind === 0) {
            const locomotion = createOriginalLocomotionState(
              ((aid >>> 11) & 7) as OriginalDirection,
              work.after.locomotion.screenOffset,
            )
            work.after = freeze({
              revision: work.before.revision + 1,
              location: work.after.location,
              runRequested: false,
              locomotion,
              segmentCompleted: false,
            })
          } else
            work.after = freeze({
              ...work.after,
              revision: work.before.revision + 1,
              nativeMotion: Object.freeze({
                profile: 'original-pc-action-motion-v1',
                cell: claim.common,
                word: aid,
                frameIntervalMs: claim.readScratch().frameIntervalMs,
                frameStartGameMs: work.clock,
              }),
            })
        },
        offset = (x: number, y: number) => {
          const fields = claim.actorState()
          if (fields.objectFlags & 1) return
          check(
            (fields.objectFlags & 0x200008) === 0,
            'PC Vault offset text/floater hooks require their actual owners',
          )
          check(
            Number.isInteger(x) &&
              Number.isInteger(y) &&
              x >= -0x80000000 &&
              x <= 0x7fffffff &&
              y >= -0x80000000 &&
              y <= 0x7fffffff,
            'actual signed32 PC Vault offset required',
          )
          work.after = freeze({
            ...work.after,
            revision: work.before.revision + 1,
            locomotion: { ...work.after.locomotion, screenOffset: Object.freeze([x, y]) as OriginalPoint },
          })
          ;(work.nativePoses ??= []).push(Object.freeze({ state: work.after, prefix: claim.posePrefix() }))
          _self._p_writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
        },
        at = () => Object.freeze({ low: work.after.location[1], high: work.after.location[0] }),
        geometry = {
          mode: 'isometric' as const,
          origin: { x: 0n, y: 0n },
          limits: { x: BigInt(o.map.height) * 64n, y: BigInt(o.map.width) * 64n },
          zoom: 1 as const,
        },
        h: OriginalVaultHost = {
          guard: body => draft.guard(body),
          sourceId: () => o.player.sourcePath,
          assertion: (_address, _line, expression) => unsupported('assertion ' + expression),
          debugBreak: () => unsupported('native debug break'),
          warning: kind => unsupported(kind),
          intField: (id, field) => {
            source(id)
            const state = claim.actorState()
            switch (field) {
              case 1:
                return current()
              case 3:
                return work.after.locomotion.screenOffset[0]
              case 4:
                return work.after.locomotion.screenOffset[1]
              case 0x14:
                return state.spellFlags
              case 0xda:
                return state.critterFlags
              case 0x14f:
                return state.type
            }
          },
          isBiped: () => unsupported('unselected biped query'),
          rotationTo: () => unsupported('unselected Portal rotation'),
          permission: () => unsupported('unselected Portal permission'),
          animationArgument: () => {
            check(c.frame.animationAid !== undefined, 'PC Vault requires its actual initialized frame48')
            return c.frame.animationAid
          },
          setAnimation,
          setFrame: (aid, frame) => {
            check(frame === 0, 'actual native frame zero required')
            return (word(aid) & ~0x7c000) >>> 0
          },
          setRotation: (aid, rotation) => {
            check(Number.isInteger(rotation) && rotation >= 0 && rotation < 8, 'accepted PC Vault direction required')
            return ((word(aid) & ~0x3800) | (rotation << 11)) >>> 0
          },
          artExists: aid => {
            info(aid)
            return 0
          },
          artInfo: aid => {
            const art = info(aid)
            return Object.freeze({
              status: 0,
              fps: art.rawFps,
              actionFrame: art.actionFrame,
              frameCount: art.framesPerRotation,
            })
          },
          artAnimation: animation,
          artFrame: aid => (word(aid) >>> 14) & 31,
          installAid: (id, aid) => {
            source(id)
            if ((claim.actorState().objectFlags & 1) === 0) install(aid)
          },
          storeFrameAid: aid => {
            c.frame.animationAid = word(aid)
          },
          setFrameIntervalMs: frameIntervalMs => claim.stageScratch({ ...claim.readScratch(), frameIntervalMs }),
          slotFlags: () => c.state.flags,
          setSlotFlags: flags => {
            claim.review()
            c.state.flags = flags
          },
          touch40D9F0: id => {
            source(id)
            claim.presentation()
            return 0
          },
          advanceArtFrame: id => {
            source(id)
            if (claim.actorState().objectFlags & 1) return
            const aid = current(),
              count = info(aid).framesPerRotation,
              next = originalAttackNextCritterFrame(aid, count)
            if (next === aid) return
            install(next, 'raw-frame')
            const delta =
              animation(next) === 13
                ? readOriginalPcVaultDelta(o.content, next)
                : readOriginalPcMotionClip(o.content, animation(next) === 1 ? 'walk' : 'run', (next & 1) as 0 | 1)
                    .motions[(next >>> 11) & 7]![(next >>> 14) & 31]!
            if (delta[0] || delta[1])
              offset(
                (work.after.locomotion.screenOffset[0] + delta[0]) | 0,
                (work.after.locomotion.screenOffset[1] + delta[1]) | 0,
              )
            _self._p_writeItemUseWord(work, world, token, draft, 'frame-invalidate', next)
          },
          finishArt: aid => {
            word(aid)
          },
          location: id => {
            source(id)
            return at()
          },
          pathIndex: () => claim.readScratch().path.index,
          pathCount: () => claim.readScratch().path.count,
          setPathIndex: index => {
            const scratch = claim.readScratch()
            claim.stageScratch({ ...scratch, path: { ...scratch.path, index } })
          },
          pathByte: index => {
            const path = claim.readScratch().path
            check(
              Number.isInteger(index) && index >= 0 && index < path.directions.length,
              'actual PC Vault path byte index required',
            )
            return path.directions[index]!
          },
          adjacent: (point, direction) => {
            const location = originalSpellLocationInDirection(point, direction, geometry)
            return Object.freeze({ result: location ? 1 : 0, ...(location ? { location } : {}) })
          },
          // Native LOCATION0 is the scheduler bank's null sentinel, never an
          // authored target at the map origin.
          storeExtraTarget: target =>
            claim.stageScratch({
              ...claim.readScratch(),
              extraTarget: target.low === 0 && target.high === 0 ? null : target,
            }),
          setScreenOffset: (id, x, y) => {
            source(id)
            // This Source owner has no Floating writer;005DE6E4 remains zero.
            // A floating actor must join that actual vertical owner first.
            check(
              (claim.actorState().spellFlags & 2) === 0,
              '430490 Floating lift requires its actual vertical owner',
            )
            offset(x, y)
          },
          setPosition: (id, point, x, y) => {
            source(id)
            const fields = claim.actorState()
            if (fields.objectFlags & 1) return
            if (point.low === work.after.location[1] && point.high === work.after.location[0]) {
              offset(x, y)
              return
            }
            check(
              (fields.objectFlags & 0x200008) === 0 && !_self._p_actionCrossing && !work.nativeCrossing,
              'actual single PC Vault crossing required',
            )
            const entry = work.after,
              location = Object.freeze([point.high, point.low]) as OriginalPoint,
              targetOffset = Object.freeze([x, y]) as OriginalPoint
            check(
              valid(location) &&
                Math.max(Math.abs(location[0] - entry.location[0]), Math.abs(location[1] - entry.location[1])) === 1,
              'native Vault must cross one actual adjacent tile',
            )
            const crossing: ActionCrossingStep = {
              world,
              token,
              draft,
              work,
              phase: 'check',
              claim: Object.freeze({
                bindings: claim.bindings,
                cell: claim.common,
                from: entry.location,
                location: Object.freeze({ ...point }),
                offset: targetOffset,
                actorFlags: fields.objectFlags,
                review: () => {
                  check(
                    _self._p_actionCrossing === crossing &&
                      _self._p_pending === work &&
                      _self._p_transitioning &&
                      work.phase === 'preparing',
                    'PC Vault crossing invocation expired',
                  )
                  claim.review()
                },
              }),
            }
            _self._p_actionCrossing = crossing
            try {
              claim.crossing('check')
              crossing.phase = 'write'
              work.after = freeze({
                ...work.after,
                revision: work.before.revision + 1,
                location,
                locomotion: { ...work.after.locomotion, screenOffset: targetOffset },
              })
              ;(work.nativePoses ??= []).push(Object.freeze({ state: work.after, prefix: claim.posePrefix() }))
              work.nativeCrossing = Object.freeze({
                entry,
                location,
                offset: targetOffset,
                review: claim.positionReview,
                release: claim.releasePosition,
              })
              crossing.phase = 'refresh'
              claim.crossing('refresh')
              if (entry.location[0] >>> 6 !== location[0] >>> 6 || entry.location[1] >>> 6 !== location[1] >>> 6)
                _self._p_writeItemUseWord(work, world, token, draft, 'position-sync', work.afterWord)
              _self._p_writeItemUseWord(work, world, token, draft, 'position-invalidate', work.afterWord)
            } finally {
              if (_self._p_actionCrossing === crossing) _self._p_actionCrossing = null
            }
          },
        }
      let result: 0 | 1
      switch (callback) {
        case 0x42bd40:
          result = selectOriginalVaultAnimation(row.argument, h)
          break
        case 0x42c780:
          result = faceOriginalVaultPath(h)
          break
        case 0x42d7d0:
          result = beginOriginalVault(h)
          break
        case 0x42d910:
          result = updateOriginalVault(h)
          break
        case 0x42f000:
          result = crossOriginalVault(h)
          break
        case 0x42f140:
          result = finishOriginalVault(h)
          break
        default:
          return unsupported('unselected Vault callback')
      }
      if (work.after.nativeMotion) {
        const frameIntervalMs = claim.readScratch().frameIntervalMs
        check(frameIntervalMs > 0, 'PC Vault requires its native ART timing')
        work.after = freeze({
          ...work.after,
          nativeMotion: Object.freeze({ ...work.after.nativeMotion, frameIntervalMs }),
        })
      }
      claim.review()
      _self._p_review(work, 'preparing')
      return result
    },
    { native: true },
  )
}

export function _m_stageSourceActionCleanup(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    o = _self._p_scope(),
    c = claim.context
  check(claim.operation === 'cleanup', 'actual PC42B090 cleanup invocation required')
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual PC cleanup physical binding required: ' + key)
  claim.review()
  return _self._p_stage(
    draft,
    work => {
      check(
        !work.before.nativeMotion || work.before.nativeMotion.cell.key === claim.common.key,
        'PC cleanup cannot retire another common pose',
      )
      const same = (id: string | null) => {
          claim.review()
          check(id === o.player.sourcePath, 'actual PC cleanup actor required')
        },
        current = () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
      const result = originalAttackCleanup({
        guard: body => draft.guard(body),
        processingMode: () => claim.processingMode(),
        legacyNetworkFlags: () => {
          claim.realtime()
          return 0
        },
        sourceId: () => o.player.sourcePath,
        slotFlags: () => c.state.flags,
        intField: (id, field) => {
          same(id)
          if (field === 1) return current()
          check(field === 0x14f, 'actual PC cleanup field required')
          return claim.actorState().type
        },
        concealed: id => {
          same(id)
          const hidden = claim.actorState().critterFlags & 1
          check(hidden === 0, 'concealed PC cleanup requires its actual artwork owner')
          return hidden
        },
        setCurrentAid: (id, aid) => {
          same(id)
          check(aid === originalAttackStandingWord(current(), 0), 'actual PC cleanup standing word required')
          if (claim.actorState().objectFlags & 1) return
          _self._p_writeItemUseWord(work, world, token, draft, 'semantic', aid)
          work.afterWord = aid
          const locomotion = createOriginalLocomotionState(((aid >>> 11) & 7) as OriginalDirection)
          work.after = freeze({
            revision: work.before.revision + 1,
            location: work.after.location,
            runRequested: false,
            locomotion: { ...locomotion, screenOffset: work.after.locomotion.screenOffset },
            segmentCompleted: false,
          })
        },
        setScreenOffset: (id, x, y) => {
          same(id)
          check(x === 0 && y === 0, 'actual native PC cleanup zero offset required')
          const flags = claim.actorState().objectFlags
          if (flags & 1) return
          check((flags & 0x200008) === 0, 'PC cleanup text/floater offset requires its presentation owner')
          work.after = freeze({
            ...work.after,
            locomotion: { ...work.after.locomotion, screenOffset: Object.freeze([0, 0]) as OriginalPoint },
          })
          ;(work.nativePoses ??= []).push(Object.freeze({ state: work.after, prefix: claim.posePrefix() }))
          _self._p_writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
        },
        sendLegacyUpdate: () => check(false, 'legacy PC cleanup requires its packet owner'),
        assertionFailed: () => check(false, 'native PC cleanup NULL actor'),
      })
      claim.review()
      _self._p_review(work, 'preparing')
      return result
    },
    { native: true, cleanup: { world, cell: claim.common.key } },
  )
}
