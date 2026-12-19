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
import type { AuthorityOriginalPcActionMotionClaim } from './AuthorityOriginalSpellWorld'
interface ActionCrossingStep {
  readonly world: AuthorityOriginalSpellWorld
  readonly token: AuthorityOriginalPcActionMotionStep
  readonly draft: ScriptTransactionDraft
  readonly work: Work
  readonly claim: AuthorityOriginalPcActionCrossingClaim
  phase: 'check' | 'write' | 'refresh'
}
interface ActionWordStep {
  readonly world: AuthorityOriginalSpellWorld
  readonly token: AuthorityOriginalPcActionMotionStep
  readonly draft: ScriptTransactionDraft
  readonly work: Work
  claim: AuthorityOriginalPcActionWordClaim
}
interface RegistrationBinding {
  readonly native?: {
    readonly world: import('./AuthorityOriginalSpellWorld').default
    readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
    readonly draft: ScriptTransactionDraft
  }
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalPcMotionOptions
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly afterRegistry: ReadonlyMap<string, Entity>
  readonly state: State
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly handle: ReturnType<AuthorityRuntimeReferences['handleFor']>
  phase: 'prepared' | 'applied' | 'undone'
}
interface RestoreBinding {
  readonly nativeWorld?: AuthorityOriginalSpellWorld
  readonly beforeDead: boolean
  readonly afterDead: boolean
  readonly beforeUnconscious: boolean
  readonly afterUnconscious: boolean
  readonly beforeWord: number
  readonly afterWord: number
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalPcMotionOptions
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly afterRegistry: ReadonlyMap<string, Entity>
  readonly before: State
  readonly after: State
  readonly beforeEpoch: string
  readonly afterEpoch: string
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly beforeHandle: NonNullable<ReturnType<AuthorityRuntimeReferences['handleFor']>>
  readonly afterHandle: NonNullable<ReturnType<AuthorityRuntimeReferences['handleFor']>>
  phase: 'prepared' | 'applied' | 'undone'
}
const pcOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  pcOwnedRegistryGet = registryMapGet,
  pcOwnedRegistryValues = registryMapValues
const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  hasTravel = ScriptEngine.prototype.hasPendingTravel,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  flagHas = Flags.prototype.has,
  reservationApply = Reflect.apply,
  clock = Object.getOwnPropertyDescriptor(ScriptEngine.prototype, 'clockMs')!.get!
function fail(detail: string): never {
  throw Object.assign(new Error(`Original PC motion: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_PC_MOTION' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const same = (a: OriginalPoint, b: OriginalPoint) => a[0] === b[0] && a[1] === b[1]
const valid = (p: unknown): p is OriginalPoint =>
  Array.isArray(p) && p.length === 2 && p.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff)
const word = (s: OriginalLocomotionState, weapon = 0) =>
  (0x28000000 |
    weapon |
    ((s.mode === 'walk' ? 1 : s.mode === 'run' ? 6 : 0) << 6) |
    (s.direction << 11) |
    (s.frame << 14)) >>>
  0
// Aid owns equipment. Motion authenticates its kinematics against that genuine
// current selection; captured content proves the weapon1 visual fallback.
const projectedWord = (state: State, current: number) =>
  state.nativeMotion ? current === state.nativeMotion.word : current === word(state.locomotion, current & 1)
const freeze = (state: State): State =>
  Object.freeze({
    ...state,
    location: Object.freeze([...state.location]) as OriginalPoint,
    locomotion: Object.freeze({
      ...state.locomotion,
      screenOffset: Object.freeze([...state.locomotion.screenOffset]) as OriginalPoint,
      segmentTarget: state.locomotion.segmentTarget
        ? (Object.freeze([...state.locomotion.segmentTarget]) as OriginalPoint)
        : null,
    }),
  })
function resourceEpoch(resources: AuthorityResources): string {
  return readAuthorityResourceRevision(resources).split('/')[0]!
}
/** Pure native436AB0 request gate +42EDC0 ordinary positive-fatigue gait.
 * Only the selected empty-flag realtime branch is represented. This arithmetic
 * does not authenticate an actor, inventory, current Resource or permission. */
export function selectOriginalPcOrdinaryRun(
  runRequested: boolean,
  fatiguePoints: number,
  encumbrance: number,
): Readonly<{ runRequested: boolean; gait: 'walk' | 'run' }> {
  check(
    typeof runRequested === 'boolean' &&
      Number.isInteger(fatiguePoints) &&
      fatiguePoints >= -0x80000000 &&
      fatiguePoints <= 0x7fffffff &&
      Number.isInteger(encumbrance) &&
      encumbrance >= 0 &&
      encumbrance <= 6,
    'ordinary Run request, signed fatigue and native encumbrance0..6 required',
  )
  const accepted = runRequested && encumbrance < 4 && fatiguePoints > 0
  return Object.freeze({ runRequested: accepted, gait: accepted ? 'run' : 'walk' })
}
const sameRunInputs = (a: AuthorityOriginalPcMotionInputReading, b: AuthorityOriginalPcMotionInputReading) =>
  a.run === undefined
    ? b.run === undefined
    : b.run !== undefined &&
      a.run.life === b.run.life &&
      a.run.fatiguePoints === b.run.fatiguePoints &&
      a.run.encumbrance === b.run.encumbrance &&
      a.run.weight === b.run.weight &&
      a.run.capacity === b.run.capacity

/** One private ordinary Walk/Run segment over genuine source ART. This owns the
 * accepted native offset and kernel state; Aid alone owns CURRENT_AID. Imported
 * Visual/Base.offset remain immutable supplier evidence. No path planner,
 * general fatigue/combat scheduler, door opening, actor replacement, moving restore image or
 * Server command is enabled by this private slice.
 *
 * A genuine Script draft stages ONE begin/frame/finish operation. The host must
 * put this participant BEFORE References/Ground/Lights and the Aid participant
 * in ONE common world commit; derived undo precedes physical/offset rewind.
 * Every logical crossing is checked, including even-direction partial tiles.
 */

/** Private scalar supplement only. Ground/Source/Inputs full boundary reviews
 * remain mandatory; these weak rows are never kernel authority. */
export type AuthorityOriginalPcMotionPlanningBindings = Pick<
  AuthorityOriginalPcMotionOptions,
  'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'currentAid' | 'inputs'
>
export interface AuthorityOriginalPcMotionPlanningState {
  readonly profile: 'original-pc-motion-planning-state-v1'
  readonly row: Readonly<{ actor: WeakRef<AuthorityEntity>; offset: readonly [number, number]; currentAid: null }>
  dispose(): void
}
interface PlanningState {
  readonly owner: WeakRef<AuthorityOriginalPcMotion>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: WeakRef<ScriptEngine>
  readonly engineProof: ScriptNativePlanningState
  readonly raw: PlanningRaw
  readonly caps: WeakRef<Set<object>>
  readonly roots: readonly (WeakRef<object> | null)[]
  readonly epoch: string
  readonly runEnabled: boolean
}
const planningStates = new WeakMap<AuthorityOriginalPcMotionPlanningState, PlanningState>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  planningDeref = WeakRef.prototype.deref,
  planningAdd = Set.prototype.add,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach,
  planningDescriptor = Object.getOwnPropertyDescriptor,
  planningPrototype = Object.getPrototypeOf,
  planningKeys = Reflect.ownKeys,
  planningCaptureEngine = ScriptEngine.prototype.captureNativePlanningState,
  planningAssertEngine = ScriptEngine.prototype.assertNativePlanningState,
  planningReleaseEngine = ScriptEngine.prototype.releaseNativePlanningState
function planningWeak(value: object | null): WeakRef<object> | null {
  return value === null ? null : new WeakRef(value)
}
function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
const planningStructureTarget = Prototype.componentStructureTarget
function planningTarget(input: object): object {
  if (!types.isProxy(input)) return input
  check(planningDescriptor(WeakMap.prototype, 'get')?.value === planningGet, 'loader private WeakMap intrinsic changed')
  const target = planningStructureTarget.call(Prototype, input)
  check(target && !types.isProxy(target), 'unbranded planning proxy refused')
  return target
}
function planningSame(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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

function planningTuple(input: object, options: object): void {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      (planningPrototype(input) === Object.prototype || planningPrototype(input) === null) &&
      planningKeys(input).length <= 32,
    'plain bounded planning supplier tuple required',
  )
  const keys = ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid', 'inputs'] as const
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index]!,
      before = planningDescriptor(options, key),
      after = planningDescriptor(input, key)
    check(
      before && after && Object.hasOwn(after, 'value') && after.value === before.value,
      'planning owner belongs to another supplier tuple',
    )
  }
}
function releasePlanningState(cap: AuthorityOriginalPcMotionPlanningState): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined
  if (!state) return
  planningDelete.call(planningStates, cap)
  try {
    const engine = planningLive(state.engine)
    if (engine) planningReleaseEngine.call(engine, state.engineProof)
  } finally {
    planningRawDispose(state.raw)
    const caps = planningLive(state.caps)
    if (caps) planningRemove.call(caps, cap)
  }
}
function planningCap(row: AuthorityOriginalPcMotionPlanningState['row']): AuthorityOriginalPcMotionPlanningState {
  const cap: AuthorityOriginalPcMotionPlanningState = Object.freeze({
    profile: 'original-pc-motion-planning-state-v1',
    row,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

export default class AuthorityOriginalPcMotion {
  #planningCaps = new Set<object>()
  #planningEngine: ScriptEngine | null = null
  readonly profile = 'selected-source-pc16086-private-walk-v1' as const
  #options: AuthorityOriginalPcMotionOptions | null
  #plainState?: State
  readonly #stateStore?: PcMotionStateStore<State>
  get #state(): State {
    return this.#stateStore?.read() ?? this.#plainState!
  }
  set #state(next: State) {
    this.#installState(next, this.#stateStore?.revision)
  }
  #installState(next: State, expectedRevision?: number): void {
    if (this.#stateStore) this.#stateStore.write(next, expectedRevision!)
    else this.#plainState = next
  }
  #registry: ReadonlyMap<string, Entity> | null
  #lease: ReturnType<Manager['captureEntityAllocation']> | null
  #epoch: string
  #runEnabled = false
  #base: AuthorityEntity['base'] | null
  #offset: NonNullable<AuthorityEntity['base']['offset']> | null
  #offsetFields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }[] = []
  #handle: ReturnType<AuthorityRuntimeReferences['handleFor']> | null
  #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #pending: Work | null = null
  #transitioning = false
  #actionWord: ActionWordStep | null = null
  #actionCrossing: ActionCrossingStep | null = null
  #actionCenter: ActionCenterStep | null = null
  #registration: RegistrationBinding | null = null
  #registrationReservation: object | null = null
  #registrationTransitioning = false
  #retiredRegistrations = new WeakSet<object>()
  #restore: RestoreBinding | null = null
  #restoreReservation: object | null = null
  #restoreTransitioning = false
  #retiredRestores = new WeakSet<object>()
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
    this.#options = Object.freeze({ ...options })
    this.#registry = options.manager.entities
    this.#lease = allocation.call(options.manager, options.player as unknown as Entity)
    this.#epoch = resourceEpoch(options.resources)
    this.#base = options.player.base
    const offset = this.#base.offset
    check(offset && offset.x === 0 && offset.y === 0, 'initial controlled source center required')
    this.#offset = offset
    // Pin the known supplier chains only. Motion never writes this offset.
    for (const [object, key] of [
      [this.#base, 'offset'],
      [offset, 'x'],
      [offset, 'y'],
    ] as const) {
      let node: object | null = object,
        depth = 0
      while (node) {
        check(depth++ < 16, 'bounded supplier offset inheritance required')
        const descriptor = Object.getOwnPropertyDescriptor(node, key)
        check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source offset DATA required')
        this.#offsetFields.push({ object: node, key, descriptor })
        node = Object.getPrototypeOf(node)
      }
    }
    inputBindings(options.inputs, options.manager, options.map, options.player, options.currentAid)
    assertOriginalPcMotionContentBindings(options.content, options)
    const reading = readAuthorityOriginalPcMotionInputs(options.inputs)
    this.#runEnabled = reading.run !== undefined
    check((reading.currentAid & ~0x3800) >>> 0 === 0x28000000, 'initial genuine standing PC required')
    this.#handle = handleFor.call(options.references, options.player)
    check(this.#handle, 'controlled source execution allocation required')
    const initial = freeze({
      revision: 0,
      location: [options.player.base.location.x, options.player.base.location.y],
      locomotion: createOriginalLocomotionState(((reading.currentAid >>> 11) & 7) as OriginalDirection),
      runRequested: false,
      segmentCompleted: false,
    })
    this.#stateStore = createPcMotionBenchmarkStore(initial)
    if (!this.#stateStore) this.#plainState = initial
    this.#baseLive()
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
    this.#planningEngine = planningEngine.value
  }

  /** Full actor/Source reviews happen outside this raw span. The only called
   * authority intrinsic here is the Engine's candidate-only draft mint. */
  capturePlanningState(
    expected: AuthorityOriginalPcMotionPlanningBindings,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalPcMotionPlanningState {
    const o = this.#scope(),
      engine = this.#planningEngine
    check(
      engine &&
        !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'quiescent planning motion owner required',
    )
    planningTuple(expected, o)
    const raw = planningRawCreate()
    let proof: ScriptNativePlanningState | undefined
    try {
      check(planningRawOwn(raw, o.scripts, 'engine') === engine, 'planning Engine identity changed')
      for (let index = 0; index < this.#offsetFields.length; index++) {
        const edge = this.#offsetFields[index]!
        check(
          planningSame(edge.descriptor, planningDescriptor(planningTarget(edge.object), edge.key)),
          'admitted source offset descriptor changed',
        )
        planningRawOwn(raw, edge.object, edge.key)
      }
      const state = this.#state,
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
          this.#options,
          this.#state,
          this.#registry,
          this.#lease,
          this.#base,
          this.#offset,
          this.#offsetFields,
          this.#handle,
        ] as const,
        roots: (WeakRef<object> | null)[] = []
      for (let index = 0; index < values.length; index++) roots[index] = planningWeak(values[index]!)
      planningSet.call(planningStates, cap, {
        owner: new WeakRef(this),
        draft: new WeakRef(draft),
        engine: new WeakRef(engine),
        engineProof: proof,
        raw,
        caps: new WeakRef(this.#planningCaps),
        roots,
        epoch: this.#epoch,
        runEnabled: this.#runEnabled,
      })
      planningAdd.call(this.#planningCaps, cap)
      return cap
    } catch (error) {
      if (proof) planningReleaseEngine.call(engine, proof)
      planningRawDispose(raw)
      throw error
    }
  }
  assertPlanningState(
    cap: AuthorityOriginalPcMotionPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    this.#assertPlanningState(cap, draft, phase, true)
  }
  assertPlanningBeforeEngineUndo(
    cap: AuthorityOriginalPcMotionPlanningState,
    draft: ScriptTransactionDraft,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    nativeState: AuthorityOriginalAttackNativeActorState,
  ): void {
    const o = this.#scope(),
      n = pcAttackPlanningRoutes(),
      b = n.readAuthorityOriginalAttackNativeBindings(native)
    n.assertAuthorityOriginalAttackNativePlanningActorState(native, capture, nativeState, draft, 'outer-undo')
    check(
      n.readAuthorityOriginalAttackPlanningOwners(b.world, native).pcMotion === this &&
        b.manager === o.manager &&
        b.player === o.player &&
        b.scripts === o.scripts,
      'actual Native/PC inner undo pair required',
    )
    this.#assertPlanningState(cap, draft, 'outer-undo', false)
  }
  #assertPlanningState(
    cap: AuthorityOriginalPcMotionPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
    fullScript: boolean,
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined
    check(
      state &&
        planningLive(state.owner) === this &&
        planningLive(state.draft) === draft &&
        (phase === 'pre-motion' || phase === 'outer-undo'),
      'foreign or expired planning motion state',
    )
    const roots = [
      this.#options,
      this.#state,
      this.#registry,
      this.#lease,
      this.#base,
      this.#offset,
      this.#offsetFields,
      this.#handle,
    ]
    for (let index = 0; index < roots.length; index++)
      check(
        roots[index] === (state.roots[index] === null ? null : planningLive(state.roots[index]!)),
        'planning motion private prefix changed',
      )
    const registration = this.#registration,
      nativeJoin = registration?.native
    if (nativeJoin) {
      check(
        nativeJoin.draft === draft &&
          (registration.phase === 'prepared' || (phase === 'outer-undo' && registration.phase === 'undone')),
        'planning motion registration belongs to another draft or phase',
      )
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      api.assertAuthorityOriginalProjectileMotionRegistration(
        nativeJoin.world,
        nativeJoin.grant,
        this,
        registration.generation,
        draft,
        registration.phase === 'undone' ? 'rollback-complete' : 'before',
      )
    }
    check(
      this.#planningEngine === planningLive(state.engine) &&
        this.#epoch === state.epoch &&
        this.#runEnabled === state.runEnabled &&
        !this.#transitioning &&
        (!this.#registration || nativeJoin) &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'planning motion private prefix changed',
    )
    const work = planningGet.call(this.#drafts, draft) as Work | undefined
    if (phase === 'pre-motion')
      check(
        work
          ? this.#pending === work &&
              work.before === this.#state &&
              (work.phase === 'preparing' || work.phase === 'sealed')
          : this.#pending === null,
        'planning motion belongs to another pending work',
      )
    else
      check(
        this.#pending === null &&
          (!work || (work.before === this.#state && (work.phase === 'undone' || work.phase === 'discarded'))),
        'planning motion is not fully rewound',
      )
    planningRawAssert(state.raw)
    if (fullScript) planningAssertEngine.call(this.#planningEngine!, state.engineProof, draft, phase === 'outer-undo')
    else planningMetadataEngine.call(this.#planningEngine!, state.engineProof, draft)
  }
  #releasePlanningStates(): void {
    planningEach.call(this.#planningCaps, (cap: object) =>
      releasePlanningState(cap as AuthorityOriginalPcMotionPlanningState),
    )
  }
  #scope(): AuthorityOriginalPcMotionOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  /** Private identity pairing for a genuine downstream host. This reads no
   * stats, current word, mutable snapshot or provider during derived phases. */
  assertBindings(
    expected: Pick<
      AuthorityOriginalPcMotionOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
    >,
  ): void {
    const o = this.#scope()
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
  /** Metadata-only stationary target boundary. A completed World-owned53
   * rotation may be observed in its SAME draft. Independent motion remains
   * excluded; this does not read Source/current pose or permit movement. */
  assertTargetInputMetadata(
    expected: Pick<
      AuthorityOriginalPcMotionOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
    >,
    world?: AuthorityOriginalSpellWorld,
    draft?: ScriptTransactionDraft,
  ): void {
    const o = this.#scope()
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
      !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'stationary target input cannot consume an independent pending PC pose',
    )
    if (this.#pending) {
      check(
        world && draft && (this.#stationaryTurnDraft(world, draft) || this.#stationaryCleanupDraft(world, draft)),
        'stationary target input cannot consume an independent pending PC pose',
      )
      assertDraft.call(o.scripts.engine, draft)
    }
  }
  #stationaryTurnDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    const work = this.#drafts.get(draft)
    if (
      !work ||
      work !== this.#pending ||
      work.phase !== 'preparing' ||
      work.stationaryTurn?.world.deref() !== world ||
      work.before !== this.#state ||
      !same(work.before.location, work.after.location) ||
      !same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset) ||
      ((work.beforeWord ^ work.afterWord) & ~0x3800) !== 0
    )
      return false
    this.#stopped(work.before)
    this.#stopped(work.after)
    return true
  }
  #stationaryCleanupDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    const work = this.#drafts.get(draft)
    if (
      work &&
      work === this.#pending &&
      work.phase === 'preparing' &&
      work.dialogueCleanup?.world.deref() === world &&
      work.before === this.#state &&
      same(work.before.location, work.after.location) &&
      same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset)
    ) {
      check(
        work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run',
        'dialogue cleanup lost its actual moving prefix',
      )
      this.#stopped(work.after)
      return true
    }
    if (
      !work ||
      work !== this.#pending ||
      work.phase !== 'preparing' ||
      work.actionCleanup?.world.deref() !== world ||
      work.before !== this.#state ||
      work.before.locomotion.mode !== null ||
      work.after.nativeMotion !== undefined ||
      !same(work.before.location, work.after.location) ||
      (work.before.nativeMotion && work.before.nativeMotion.cell.key !== work.actionCleanup.cell)
    )
      return false
    this.#idle(work.after)
    return true
  }
  hasStationaryCleanupDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    return this.#stationaryCleanupDraft(world, draft)
  }
  /** Defining World finalizer metadata, before the actual motion receipt seals.
   * No Source/provider read, receipt, actor admission or write is returned. */
  hasStationaryTurnDraft(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
    this.#scope()
    return this.#stationaryTurnDraft(world, draft)
  }
  #baseLive(
    expectedRegistry = this.#registry,
    expectedEpoch = this.#epoch,
    expectedHandle = this.#handle,
    expectedMap?: AuthorityMap,
  ): AuthorityOriginalPcMotionOptions {
    const o = this.#scope(),
      registry = expectedRegistry,
      lease = this.#lease,
      base = this.#base,
      offset = this.#offset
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
    for (const row of this.#offsetFields) {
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
  #profile(
    reading: AuthorityOriginalPcMotionInputReading,
    weapon: 0 | 1 = (reading.currentAid & 1) as 0 | 1,
  ): OriginalLocomotionProfile {
    const o = this.#scope()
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
  #inputs(
    draft?: ScriptTransactionDraft,
    stationaryObservation = false,
    nativeCleanup = false,
    allowCommittedWalkRead = false,
  ): AuthorityOriginalPcMotionInputReading {
    const o = this.#baseLive(),
      reading = readAuthorityOriginalPcMotionInputs(o.inputs, draft, allowCommittedWalkRead)
    const retainedUnconscious =
      (stationaryObservation || nativeCleanup) &&
      (reading.run?.life ?? readAuthorityResourceActor(o.resources, o.player, draft).life) === 'unconscious' &&
      (
        require('./AuthorityResources') as typeof import('./AuthorityResources')
      ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft)
    const retainedDying =
      stationaryObservation &&
      (reading.run?.life ?? readAuthorityResourceActor(o.resources, o.player, draft).life) === 'dead'
    if (retainedDying) {
      // Completed default death and a Dying veto remain observable while
      // physically stationary. Movement writers still use the conscious-only
      // inputs below, never this read-only path.
      ;(require('./AuthorityResources') as typeof import('./AuthorityResources')).readAuthorityResourceOriginalPcDeath(
        o.resources,
        o.player,
        draft,
      )
      this.#idle(this.#state)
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
    this.#baseLive()
    check(
      peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === reading.currentAid,
      'motion inputs changed after actor review',
    )
    return reading
  }
  #at(state: State): void {
    const o = this.#baseLive()
    check(
      o.player.base.location.x === state.location[0] && o.player.base.location.y === state.location[1],
      'accepted physical location changed',
    )
  }
  #reviewPrefix(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
    check(
      this.#pending === work &&
        work.phase === phase &&
        this.#state === (phase === 'applied' ? work.after : work.before),
      'motion prefix was superseded',
    )
    if (work.storageRevision !== undefined) {
      const expected = work.storageRevision + (phase === 'applied' && work.before !== work.after ? 1 : 0)
      check(this.#stateStore?.revision === expected, 'motion store revision was superseded')
    }
    const state = phase === 'applied' ? work.after : work.before
    check((state.locomotion.mode === 'run') === state.runRequested, 'accepted Run request/gait changed')
    check(!state.runRequested || work.reading.run, 'accepted Run lost its genuine input capability')
    this.#at(state)
    if (input) {
      const reading = this.#inputs(
        undefined,
        false,
        !!work.before.nativeMotion || work.fatigue?.after.run?.life === 'unconscious',
      )
      let expected = work.reading
      if (work.fatigue) {
        const draft = work.fatigue.draft.deref()
        check(draft, 'player fatigue draft expired')
        const status = reviewAuthorityResourcePlanningLife(work.fatigue.proof, this.#scope().resources, draft).phase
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
  #review(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
    this.#reviewPrefix(work, phase, input)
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
        check(this.#crossingAllowed(work, work.before.location, work.after.location), 'current crossing became blocked')
    }
  }
  /** Pure host offset dispatcher used by Ground/Lights inside common apply.
   * It does not recurse through ordinary Aid/Inputs stat snapshots. */
  sourceOffset(actor: AuthorityEntity): OriginalPoint | null {
    const o = this.#scope()
    if (actor !== o.player) return null
    check(!this.#restoreReservation && !this.#restoreTransitioning, 'motion restore offset is quarantined')
    const restored = this.#restore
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
      this.#baseLive(
        after ? restored.afterRegistry : restored.beforeRegistry,
        after ? restored.afterEpoch : restored.beforeEpoch,
        after ? restored.afterHandle : restored.beforeHandle,
        after ? reading.pcMap : reading.beforePcMap,
      )
      check(
        restored.phase === ownerPhase &&
          this.#restore === restored &&
          this.#options === restored.options &&
          this.#state === (after ? restored.after : restored.before) &&
          this.#registry === (after ? restored.afterRegistry : restored.beforeRegistry) &&
          this.#epoch === (after ? restored.afterEpoch : restored.beforeEpoch) &&
          this.#lease === restored.lease,
        'motion restore offset changed during review',
      )
      return this.#state.locomotion.screenOffset
    }
    check(
      !this.#registrationReservation && !this.#registrationTransitioning,
      'motion registration offset is quarantined',
    )
    const work = this.#registration
    if (work?.phase === 'undone') {
      // Backend/Pool tails review the real Light offset before Motion releases
      // its own quarantine. Only the fully rewound outer registry/reference
      // generation can read this retained offset; ordinary reads remain closed.
      check(
        o.manager.entities === work.beforeRegistry && this.#registry === work.beforeRegistry,
        'motion registration offset is quarantined until outer rewind',
      )
      const reading = readAuthorityOriginalSourceRestore(work.generation, work.expected, 'rollback-complete')
      check(
        reading.mode === 'registration' &&
          reading.beforeRegistry === work.beforeRegistry &&
          reading.registry === work.afterRegistry &&
          reading.beforeResourceEpoch === this.#epoch &&
          reading.resourceEpoch === this.#epoch,
        'motion registration offset generation differs',
      )
    }
    this.#baseLive()
    if (work)
      check(
        this.#registration === work &&
          this.#options === work.options &&
          this.#state === work.state &&
          this.#lease === work.lease &&
          this.#handle === work.handle,
        'motion registration offset changed during review',
      )
    return this.#state.locomotion.screenOffset
  }
  #projectedWord(state: State, current: number): boolean {
    if (projectedWord(state, current)) return true
    if (state.nativeMotion) return false
    const o = this.#scope()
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
  #projection(): { state: State; reading: AuthorityOriginalPcMotionInputReading } {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'motion registration reserves ordinary reads',
    )
    check(!this.#pending && !this.#transitioning, 'motion snapshot requires a completed common commit')
    this.#transitioning = true
    try {
      const state = this.#state,
        reading = this.#inputs(undefined, true)
      this.#at(state)
      check(
        this.#state === state && this.#projectedWord(state, reading.currentAid),
        'motion state and genuine PC word differ',
      )
      return { state, reading }
    } finally {
      this.#transitioning = false
    }
  }
  /** Ordinary query reader for an exactly paired source admission owner.
   * Return the genuine Aid value, never a word reconstructed from public pose.
   * Pending common work refuses; offset-only derived phases use sourceOffset. */
  sourceCurrentAid(actor: AuthorityEntity): number | null {
    const o = this.#scope()
    if (actor !== o.player) return null
    const { state, reading } = this.#projection(),
      current = peekAuthorityOriginalCurrentAid(o.currentAid, o.player)
    check(this.#state === state && current === reading.currentAid, 'motion word changed during ordinary source query')
    return current
  }
  snapshot(): OriginalPcMotionSnapshot {
    const { state } = this.#projection()
    return Object.freeze({ profile: this.profile, ...structuredClone(state) })
  }
  #stopped(state: State): void {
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
  #idle(state: State): void {
    this.#stopped(state)
    check(
      state.locomotion.screenOffset[0] === 0 && state.locomotion.screenOffset[1] === 0,
      'centered idle PC pose required',
    )
  }
  idleCheckpointSnapshot(): OriginalPcMotionIdleCheckpoint {
    const { state, reading } = this.#projection(),
      o = this.#scope()
    this.#stopped(state)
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
      this.#state === state && peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === reading.currentAid,
      'idle checkpoint changed during capture',
    )
    return image
  }
  nativeCheckpointSnapshot(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
  ): OriginalPcMotionNativeCheckpoint {
    this.#scope()
    check(
      !this.#restore && !this.#restoreReservation && !this.#registration && !this.#registrationReservation,
      'finish native PC motion binding before capture',
    )
    const owners = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalAttackPlanningOwners(world, native)
    check(owners.pcMotion === this, 'actual Native PC motion owner required')
    const { state, reading } = this.#projection(),
      o = this.#scope(),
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
      this.#idle(state)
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
      this.#state === state && peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === reading.currentAid,
      'native PC motion changed during capture',
    )
    return image
  }
  sourcePose(): OriginalSourcePose {
    const { state, reading } = this.#projection()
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
            Math.max(0, Math.floor((clock.call(this.#scope().scripts.engine) - native.frameStartGameMs) / 8)),
          ),
        }),
      })
    }
    // An idle Stand consumes no locomotion clip. Its own captured artwork can
    // remain available even when weapon1 movement has no reviewed fallback.
    const o = this.#scope(),
      pose = originalLocomotionPose(
        state.locomotion,
        clock.call(o.scripts.engine),
        this.#profile(reading, state.locomotion.mode === null ? 0 : ((reading.currentAid & 1) as 0 | 1)),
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
  #work(draft: ScriptTransactionDraft, native = false, allowCommittedWalkRead = false): Work {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'motion registration reserves frame operations',
    )
    const o = this.#baseLive()
    assertDraft.call(o.scripts.engine, draft)
    check(!this.#pending && !this.#drafts.has(draft), 'one motion operation per genuine draft required')
    check(native || !this.#state.nativeMotion, 'native PC item-use owns this physical pose')
    check(this.#state.revision < Number.MAX_SAFE_INTEGER, 'motion revision exhausted')
    check(
      !hasTravel.call(o.scripts.engine, draft, o.player.id),
      'pending travel must cancel through its host before motion',
    )
    const pose = draft.stationaryObjectPose(o.player.id)
    check(pose.mapId === o.player.map.id && same(pose.location, this.#state.location), 'motion draft pose differs')
    const beforeWord = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
    check(
      projectedWord(this.#state, beforeWord),
      'motion state and genuine PC word differ; retire active fidget before movement',
    )
    const work: Work = {
      before: this.#state,
      after: this.#state,
      reading: null as unknown as AuthorityOriginalPcMotionInputReading,
      beforeWord,
      afterWord: beforeWord,
      clock: draft.gameClockMs(),
      phase: 'preparing',
      receiptApplied: false,
      storageRevision: this.#stateStore?.revision,
    }
    // Reserve before callback-bearing instantaneous inputs. A provider cannot
    // prepare another frame or replace the prefix we are about to consume.
    this.#pending = work
    this.#drafts.set(draft, work)
    try {
      const reading = this.#inputs(draft, false, native, allowCommittedWalkRead)
      check(reading.currentAid === work.beforeWord, 'motion state and genuine PC word differ')
      Object.defineProperty(work, 'reading', { value: reading, writable: false, enumerable: true, configurable: false })
      const owner = new WeakRef(this),
        step = (operation: ReceiptOperation) => {
          const value = owner.deref()
          check(value, 'motion owner expired')
          value.#receipt(work, operation)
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
      this.#close(work, 'discarded')
      throw error
    }
  }
  #stage<T>(
    draft: ScriptTransactionDraft,
    action: (work: Work) => T,
    options: {
      native?: true
      cleanup?: Readonly<{ world: AuthorityOriginalSpellWorld; cell: object }>
      allowCommittedWalkRead?: boolean
    } = {},
  ): T {
    const { native = false, cleanup, allowCommittedWalkRead = false } = options
    check(!this.#transitioning, 'motion operation is nonreentrant')
    this.#transitioning = true
    try {
      assertDraft.call(this.#scope().scripts.engine, draft)
      return draft.guard(() => {
        const prior = this.#drafts.get(draft)
        if (prior && cleanup) {
          check(
            this.#pending === prior &&
              prior.phase === 'preparing' &&
              prior.actionCleanup?.world.deref() === cleanup.world &&
              prior.actionCleanup.cell === cleanup.cell,
            'PC reverse cleanup requires its exact World/common motion work',
          )
          this.#review(prior, 'preparing')
          return action(prior)
        }
        const work = this.#work(draft, native, allowCommittedWalkRead)
        if (cleanup) work.actionCleanup = Object.freeze({ world: new WeakRef(cleanup.world), cell: cleanup.cell })
        return action(work)
      })
    } finally {
      this.#transitioning = false
    }
  }
  itemUseWordClaim(
    world: AuthorityOriginalSpellWorld,
    aid: AuthorityOriginalCurrentAid,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalPcActionWordClaim {
    const step = this.#actionWord
    check(
      step &&
        step.world === world &&
        step.token === token &&
        step.draft === draft &&
        this.#transitioning &&
        this.#pending === step.work &&
        this.#drafts.get(draft) === step.work,
      'actual active PC item-use word step required',
    )
    check(this.#scope().currentAid === aid, 'actual paired PC item-use word owner required')
    step.claim.review()
    return step.claim
  }
  /** Only the genuine World53 callback/cleanup supplies this rotation. Keep
   * canonical Aid and the PC motion pose in one reversible transaction. */
  stageSourceTurnRotation(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): 0 | 1 {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcTurnMotionClaim,
      claim = read(world, this, token, draft),
      o = this.#scope()
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(claim.bindings[key] === o[key], 'actual PC turn motion binding required: ' + key)
    return this.#stage(draft, work => {
      claim.review()
      this.#stopped(work.before)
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
  /** Keep the motion owner's idle direction synchronized when a strike turns
   * in place. The same animation commit owns the canonical ART word. */
  stageSourceStrikeFacing(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcStrikeAidClaim
    const claim = read(world, o.currentAid, token, draft)
    check(
      claim.actor === o.player &&
        claim.content === o.content &&
        claim.operation === 'facing' &&
        ((claim.beforeWord ^ claim.afterWord) & ~0x3800) === 0,
      'actual PC strike facing required',
    )
    this.#stage(draft, work => {
      this.#idle(work.before)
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
  itemUseCrossingClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
    phase: 'check' | 'refresh',
  ): AuthorityOriginalPcActionCrossingClaim {
    const step = this.#actionCrossing
    check(
      step &&
        step.world === world &&
        step.token === token &&
        step.draft === draft &&
        step.phase === phase &&
        this.#transitioning &&
        this.#pending === step.work &&
        this.#drafts.get(draft) === step.work,
      'actual active PC item-use crossing required',
    )
    step.claim.review()
    return step.claim
  }
  itemUseCenterClaim(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
    operation: AuthorityOriginalPcCenterOperation,
  ): AuthorityOriginalPcActionCenterClaim {
    const step = this.#actionCenter
    check(
      step &&
        step.world === world &&
        step.token === token &&
        step.draft === draft &&
        step.operation === operation &&
        this.#transitioning &&
        this.#pending === step.work &&
        this.#drafts.get(draft) === step.work,
      'actual active PC movement center required',
    )
    step.claim.review()
    return step.claim
  }
  nativeFrameTrace(
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ location: OriginalPoint; offset: OriginalPoint }>[] {
    const work = this.#drafts.get(draft)
    check(work && this.#pending === work && work.phase === 'preparing', 'actual preparing PC frame trace required')
    assertDraft.call(this.#scope().scripts.engine, draft)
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
  hasNativeCenterDraft(draft: ScriptTransactionDraft): boolean {
    const work = this.#drafts.get(draft)
    check(work && this.#pending === work && work.phase === 'preparing', 'actual preparing PC center trace required')
    assertDraft.call(this.#scope().scripts.engine, draft)
    return work.nativeCenter !== undefined // Diagnostic only; not a center capability.
  }
  #writeItemUseWord(
    work: Work,
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
    operation: AuthorityOriginalPcActionWordClaim['operation'],
    word: number,
  ): void {
    check(!this.#actionWord, 'PC item-use word step is nonreentrant')
    if (operation === 'position-invalidate' || operation === 'position-sync')
      check(
        this.#actionCrossing?.work === work && this.#actionCrossing.phase === 'refresh',
        'actual PC position-refresh word tail required',
      )
    const o = this.#scope(),
      source = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      step: ActionWordStep = {
        world,
        token,
        draft,
        work,
        claim: null as unknown as AuthorityOriginalPcActionWordClaim,
      },
      review = () => {
        check(
          this.#actionWord === step &&
            this.#transitioning &&
            this.#pending === work &&
            work.phase === 'preparing' &&
            this.#drafts.get(draft) === work &&
            this.#options === o,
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
    this.#actionWord = step
    try {
      review()
      check(
        writeItemUseWord(o.currentAid, this, world, token, draft),
        'Destroyed PC cannot write its native movement frame',
      )
      review()
    } finally {
      if (this.#actionWord === step) this.#actionWord = null
    }
  }
  /** A movement-owned53 rotates the actual common body while retaining its
   * current gait, animation frame and offset. */
  stageSourceActionTurn(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      o = this.#scope(),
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
    return this.#stage(
      draft,
      work => {
        if (work.before.nativeMotion)
          check(work.before.nativeMotion.cell.key === claim.common.key, 'path turn must retain its own native PC body')
        else this.#idle(work.before)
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
                this.#writeItemUseWord(work, world, token, draft, 'semantic', aid)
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
        this.#review(work, 'preparing')
        return result
      },
      { native: true, cleanup: cleanup ? { world, cell: claim.common.key } : undefined },
    )
  }
  stageSourceActionVault(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      o = this.#scope(),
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
    return this.#stage(
      draft,
      work => {
        if (work.before.nativeMotion)
          check(work.before.nativeMotion.cell.key === claim.common.key, 'PC Vault cannot adopt another common pose')
        else this.#idle(work.before)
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
            this.#writeItemUseWord(work, world, token, draft, operation, aid)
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
            this.#writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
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
              this.#writeItemUseWord(work, world, token, draft, 'frame-invalidate', next)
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
                (fields.objectFlags & 0x200008) === 0 && !this.#actionCrossing && !work.nativeCrossing,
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
                      this.#actionCrossing === crossing &&
                        this.#pending === work &&
                        this.#transitioning &&
                        work.phase === 'preparing',
                      'PC Vault crossing invocation expired',
                    )
                    claim.review()
                  },
                }),
              }
              this.#actionCrossing = crossing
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
                  this.#writeItemUseWord(work, world, token, draft, 'position-sync', work.afterWord)
                this.#writeItemUseWord(work, world, token, draft, 'position-invalidate', work.afterWord)
              } finally {
                if (this.#actionCrossing === crossing) this.#actionCrossing = null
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
        this.#review(work, 'preparing')
        return result
      },
      { native: true },
    )
  }
  /**42B090 under the retained action cleanup invocation. The native kernel
   * owns equal-word semantic reset and zero-offset invalidation as well. */
  stageSourceActionCleanup(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      o = this.#scope(),
      c = claim.context
    check(claim.operation === 'cleanup', 'actual PC42B090 cleanup invocation required')
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(claim.bindings[key] === o[key], 'actual PC cleanup physical binding required: ' + key)
    claim.review()
    return this.#stage(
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
            this.#writeItemUseWord(work, world, token, draft, 'semantic', aid)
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
            this.#writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
          },
          sendLegacyUpdate: () => check(false, 'legacy PC cleanup requires its packet owner'),
          assertionFailed: () => check(false, 'native PC cleanup NULL actor'),
        })
        claim.review()
        this.#review(work, 'preparing')
        return result
      },
      { native: true, cleanup: { world, cell: claim.common.key } },
    )
  }
  /**4305D0 over the actual common61 bank and physical PC owner. Reached
   * position hooks must join their defining transaction before a crossing. */
  stageSourceActionMoveUpdate(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      o = this.#scope(),
      c = claim.context
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(claim.bindings[key] === o[key], 'actual PC61 physical binding required: ' + key)
    claim.review()
    check(
      (c.frame.goal === 61 || (claim.action === 'pc-move' && c.frame.goal === 5)) && c.state.currentState === 2,
      'actual selected PC4305D0 required',
    )
    return this.#stage(
      draft,
      work => {
        check(work.before.nativeMotion?.cell.key === claim.common.key, 'PC61 update must own its genuine common pose')
        const unsupported = (operation: string): never => {
            throw Object.assign(
              new Error('Original PC item-use motion: ' + operation + ' requires its defining owner'),
              { code: 'UNSUPPORTED_SOURCE_PC_ITEM_USE', operation, goal: 61, row: 2, callback: 0x4305d0 },
            )
          },
          critterWord = (aid: number) => {
            check(
              Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 2,
              'actual PC Critter ART required',
            )
            return aid >>> 0
          },
          animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
          setAnimation = (aid: number, value: number) => {
            check(Number.isInteger(value) && value >= 0 && value < 32, 'native PC animation required')
            return ((critterWord(aid) & ~0x7c0) | (value << 6)) >>> 0
          },
          clip = (aid: number) => {
            const kind = animation(aid)
            check(
              (aid & ~0x7ffc0) === (work.beforeWord & ~0x7ffc0) && (kind === 1 || kind === 6),
              'actual PC movement body/equipment/gait required',
            )
            return readOriginalPcMotionClip(o.content, kind === 1 ? 'walk' : 'run', (aid & 1) as 0 | 1)
          },
          fatigue = (value: number) => {
            check(!work.fatigue, 'one actual running debit per player motor update required')
            claim.review()
            const before = this.#inputs(draft),
              result = claim.setFatigueDamage(value),
              after = this.#inputs(draft, false, true)
            check(
              before.run &&
                after.run &&
                result === value &&
                after.run.fatiguePoints === before.run.fatiguePoints - 1 &&
                sameRunInputs(before, {
                  ...after,
                  run: { ...after.run, life: before.run.life, fatiguePoints: before.run.fatiguePoints },
                }) &&
                before.speed === after.speed &&
                before.dexterity === after.dexterity &&
                before.bodyType === after.bodyType,
              'actual one-point player fatigue transition required',
            )
            const captured = captureAuthorityResourcePlanningLife(o.resources, draft, [o.player])
            work.fatigue = Object.freeze({ proof: captured.proof, draft: new WeakRef(draft), after })
            return result
          },
          pathByte = (index: number) => {
            const path = claim.readScratch().path
            check(
              Number.isInteger(index) && index >= 0 && index < path.directions.length,
              'actual PC movement path byte index required',
            )
            const n = path.directions[index]!
            check(Number.isInteger(n) && n >= 0 && n <= 255, 'actual PC unsigned path storage required')
            return (n << 24) >> 24
          },
          at = () => Object.freeze({ low: work.after.location[1], high: work.after.location[0] }),
          installWord = (aid: number, operation: 'raw-frame' | 'semantic') => {
            this.#writeItemUseWord(work, world, token, draft, operation, aid)
            work.afterWord = aid
            const kind = animation(aid),
              native = work.before.nativeMotion!
            if (kind === 0) {
              const locomotion = createOriginalLocomotionState(((aid >>> 11) & 7) as OriginalDirection)
              work.after = freeze({
                revision: work.before.revision + 1,
                location: work.after.location,
                runRequested: false,
                locomotion,
                segmentCompleted: false,
              })
            } else {
              clip(aid)
              work.after = freeze({
                ...work.after,
                revision: work.before.revision + 1,
                nativeMotion: Object.freeze({ ...native, word: aid, frameStartGameMs: work.clock }),
              })
            }
          },
          offset = (x: number, y: number) => {
            check(
              (claim.actorState().objectFlags & 0x200008) === 0,
              '4423E0 text/floater offset requires its presentation owner',
            )
            check(
              Number.isInteger(x) &&
                Number.isInteger(y) &&
                x >= -0x80000000 &&
                x <= 0x7fffffff &&
                y >= -0x80000000 &&
                y <= 0x7fffffff,
              'actual PC signed32 screen offset required',
            )
            work.after = freeze({
              ...work.after,
              revision: work.before.revision + 1,
              locomotion: { ...work.after.locomotion, screenOffset: Object.freeze([x, y]) as OriginalPoint },
            })
            ;(work.nativePoses ??= []).push(Object.freeze({ state: work.after, prefix: claim.posePrefix() }))
            this.#writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
          },
          geometry = {
            mode: 'isometric' as const,
            origin: { x: 0n, y: 0n },
            limits: { x: BigInt(o.map.height) * 64n, y: BigInt(o.map.width) * 64n },
            zoom: 1 as const,
          },
          queries = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
          center = (
            operation: AuthorityOriginalPcCenterOperation,
            trap: Readonly<{ low: number; high: number }> | null = null,
          ) => {
            check(
              !this.#actionCenter && same(work.before.location, work.after.location),
              'actual nonreentrant current-tile PC center required',
            )
            const step: ActionCenterStep = {
              world,
              token,
              draft,
              work,
              operation,
              claim: Object.freeze({
                bindings: claim.bindings,
                cell: claim.common,
                location: at(),
                trap,
                review: () => {
                  check(
                    this.#actionCenter === step &&
                      this.#pending === work &&
                      this.#transitioning &&
                      work.phase === 'preparing',
                    'PC center invocation expired',
                  )
                  claim.review()
                },
              }),
            }
            this.#actionCenter = step
            try {
              const result = claim.center(operation)
              work.nativeCenter = Object.freeze({ review: claim.positionReview, release: claim.releasePosition })
              return result
            } finally {
              if (this.#actionCenter === step) this.#actionCenter = null
            }
          },
          h: OriginalAttackMoveUpdateHost<object, object> = {
            guard: body => draft.guard(body),
            actorPresent: () => c.frame.self.low !== 0 || c.frame.self.high !== 0,
            assertionFailed: (_line, expression) => unsupported('assertion ' + expression),
            abortMissingFloatingGoal: () => unsupported('floating goal44 termination'),
            isPc: () => {
              claim.presentation()
              return 0
            },
            slotFlags: () => c.state.flags,
            setSlotFlags: flags => {
              claim.review()
              c.state.flags = flags
            },
            location: at,
            currentAid: () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
            animation,
            pathByte,
            pathIndex: () => claim.readScratch().path.index,
            pathCount: () => claim.readScratch().path.count,
            setPathIndex: index => {
              const s = claim.readScratch()
              claim.stageScratch({ ...s, path: { ...s.path, index } })
            },
            pathFlags: () => claim.readScratch().path.flags,
            setPathFlags: flags => {
              const s = claim.readScratch()
              claim.stageScratch({ ...s, path: { ...s.path, flags } })
            },
            pathFrom: () => claim.readScratch().path.from,
            legacyNetworkFlags: () => {
              claim.realtime()
              return 0
            },
            distance: () => unsupported('legacy distance'),
            logDesyncDistance: () => unsupported('legacy diagnostic'),
            logDesyncPath: () => unsupported('legacy path diagnostic'),
            pathLocationAt: () => unsupported('legacy path repair'),
            logDesyncInterrupt: () => unsupported('legacy interruption'),
            concealed: () => claim.actorState().critterFlags & 1,
            setAnimation,
            setFrame: (aid, frame) => {
              check(frame === 0, 'native frame-zero required')
              return (critterWord(aid) & ~0x7c000) >>> 0
            },
            setDirection: (aid, direction) => {
              check(Number.isInteger(direction) && direction >= 0 && direction < 8, 'native PC direction required')
              return ((critterWord(aid) & ~0x3800) | (direction << 11)) >>> 0
            },
            setCurrentAid: aid => {
              if ((claim.actorState().objectFlags & 1) === 0) installWord(aid, 'semantic')
            },
            teleport: () => unsupported('legacy relocation'),
            interrupt: () => unsupported('movement interruption'),
            selectMove: (aid, run) =>
              originalAttackSelectMoveAnimation(
                {
                  guard: body => draft.guard(body),
                  concealed: () => claim.actorState().critterFlags & 1,
                  concealmentTier: () => unsupported('concealment skill6'),
                  stackDepth: () => c.depth,
                  currentFatigue: () => readAuthorityResourceActor(o.resources, o.player, draft).fatiguePoints,
                  setAnimation,
                  clearRunRequest: () => {
                    c.state.flags = (c.state.flags & ~0x40) >>> 0
                  },
                },
                aid,
                run,
              ).aid,
            actorSpellFlags: () => claim.actorState().spellFlags,
            floatingGoalHeight: () => unsupported('floating goal44'),
            setVerticalOffset: value => {
              check(
                value === 0 && (claim.actorState().spellFlags & 2) === 0,
                'floating PC presentation requires its vertical owner',
              )
            },
            advanceArtFrame: () => {
              if (claim.actorState().objectFlags & 1) return
              const aid = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
                source = clip(aid),
                direction = (aid >>> 11) & 7,
                next = originalAttackNextCritterFrame(aid, source.motions[direction]!.length)
              if (next === aid) return
              installWord(next, 'raw-frame')
              const delta = source.motions[direction]![(next >>> 14) & 31]!
              if (delta[0] || delta[1])
                offset(
                  (work.after.locomotion.screenOffset[0] + delta[0]) | 0,
                  (work.after.locomotion.screenOffset[1] + delta[1]) | 0,
                )
              this.#writeItemUseWord(work, world, token, draft, 'frame-invalidate', next)
            },
            offsetX: () => work.after.locomotion.screenOffset[0],
            offsetY: () => work.after.locomotion.screenOffset[1],
            invisible: () => ((claim.actorState().critterFlags & 0x2000800c) !== 0 ? 1 : 0),
            clipFramesPerSecond: aid => clip(aid).rawFps,
            artFrame: aid => (critterWord(aid) >>> 14) & 31,
            footstepSound: kind =>
              lookupOriginalActorSound(
                {
                  guard: body => draft.guard(body),
                  objectType: () => claim.actorState().type,
                  currentPc: () => {
                    claim.presentation()
                    return null
                  },
                  objectFlags: () => unsupported('local-PC sound flags'),
                },
                o.player.sourcePath,
                kind,
              ),
            playFootstep: (sound, mode) => {
              check(
                Number.isInteger(sound) && sound >= -0x80000000 && sound <= 0x7fffffff && mode === 1,
                'actual PC footstep operands required',
              )
              claim.presentation()
            },
            reachedCenter: originalAttackReachedCenter,
            extraTarget: () => claim.readScratch().extraTarget,
            setExtraTarget: extraTarget => claim.stageScratch({ ...claim.readScratch(), extraTarget }),
            adjacent: (point, direction) => originalSpellLocationInDirection(point, direction, geometry),
            queryLocation: (point, mask) => {
              check(
                mask === 0x20000 && point.low === at().low && point.high === at().high,
                'actual current PC center Trap query required',
              )
              const rows = center('query')
              check(Array.isArray(rows), 'actual PC center handles required')
              const query = Object.freeze({})
              queries.set(query, rows)
              return query
            },
            handles: query => {
              const rows = queries.get(query)
              check(rows, 'actual open PC Trap borrow required')
              return rows
            },
            cleanupQuery: query => {
              check(queries.delete(query), 'actual open PC Trap release required')
            },
            invokeTrapUse: (trap, event) => {
              const first = [...queries.values()].find(rows => rows[0] === trap)?.[0]
              check(first && event === 1, 'actual first PC center Trap Use1 required')
              center('use', first)
            },
            actorCritterFlags2: () => claim.actorState().critterFlags2,
            slipperyTerrain: point => {
              check(point.low === at().low && point.high === at().high, 'actual PC center slippery LOCATION required')
              const result = center('slippery')
              check(result === 0 || result === 8, 'actual PC terrain flag8 required')
              return result
            },
            effectiveDexterity: () => work.reading.dexterity,
            random: (min, max) => {
              check(draft.randomProfile() === 'original-lcg15-v1', 'actual native PC LCG required')
              return draft.random(min, max)
            },
            previousAid: () => {
              check(c.frame.previousWord !== undefined, 'actual PC frame50 required')
              return c.frame.previousWord
            },
            resetScreenOffset: (x, y) => offset(x, y),
            fall: () => unsupported('fall action'),
            stackDepth: () => c.depth,
            currentFatigue: () => readAuthorityResourceActor(o.resources, o.player, draft).fatiguePoints,
            requestEffort: effort => {
              check(effort === 1 || effort === 2, 'native PC effort required')
              claim.realtime()
              return 1
            },
            normalizeLocation: (point, screenOffset) => {
              const screen = originalSpellLocationXY(point, geometry),
                x = BigInt.asIntN(64, screen.x + BigInt((screenOffset.x + 40) | 0)),
                y = BigInt.asIntN(64, screen.y + BigInt((screenOffset.y + 20) | 0)),
                location = originalSpellLocationAt({ x, y }, geometry)
              if (!location || (location.low === point.low && location.high === point.high))
                return Object.freeze({ changed: 0 as const, location: point, offset: screenOffset })
              const next = originalSpellLocationXY(location, geometry)
              return Object.freeze({
                changed: 1 as const,
                location,
                offset: Object.freeze({
                  x: Number(BigInt.asIntN(32, x - next.x - 40n)),
                  y: Number(BigInt.asIntN(32, y - next.y - 20n)),
                }),
              })
            },
            setLocation: (point, screen) => {
              const fields = claim.actorState()
              if (fields.objectFlags & 1) return
              if (point.low === work.after.location[1] && point.high === work.after.location[0]) {
                offset(screen.x, screen.y)
                return
              }
              check(
                (fields.objectFlags & 0x200008) === 0 && !this.#actionCrossing && !work.nativeCrossing,
                'actual non-text single PC crossing required',
              )
              const entry = work.after,
                location = Object.freeze([point.high, point.low]) as OriginalPoint,
                targetOffset = Object.freeze([screen.x, screen.y]) as OriginalPoint
              check(
                valid(location) &&
                  Math.max(Math.abs(location[0] - entry.location[0]), Math.abs(location[1] - entry.location[1])) === 1,
                'native normalization must supply one actual adjacent PC tile',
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
                      this.#actionCrossing === crossing &&
                        this.#pending === work &&
                        this.#transitioning &&
                        work.phase === 'preparing',
                      'PC crossing invocation expired',
                    )
                    claim.review()
                  },
                }),
              }
              this.#actionCrossing = crossing
              try {
                claim.crossing('check')
                crossing.phase = 'write'
                work.after = freeze({
                  ...work.after,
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
                  this.#writeItemUseWord(work, world, token, draft, 'position-sync', work.afterWord)
                this.#writeItemUseWord(work, world, token, draft, 'position-invalidate', work.afterWord)
              } finally {
                if (this.#actionCrossing === crossing) this.#actionCrossing = null
              }
            },
            replicateMove: () => unsupported('legacy movement replication'),
            cameraCoordinates: () => unsupported('local-PC camera'),
            cameraHorizontalLimit: () => unsupported('camera horizontal bound'),
            cameraVerticalLimit: () => unsupported('camera vertical bound'),
            panCamera: () => unsupported('camera pan'),
            stopMotion: () =>
              originalAttackContinueMovement({
                guard: body => draft.guard(body),
                actorPresent: () => c.frame.self.low !== 0 || c.frame.self.high !== 0,
                assertionFailed: () => unsupported('movement-cost assertion'),
                stackDepth: () => c.depth,
                slotFlags: () => c.state.flags,
                setSlotFlags: flags => {
                  c.state.flags = flags
                },
                currentFatigue: () => readAuthorityResourceActor(o.resources, o.player, draft).fatiguePoints,
                currentAid: () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
                setWalkAnimation: setAnimation,
                setCurrentAid: aid => installWord(aid, 'semantic'),
                usesRunningFatigue: () => ((claim.actorState().critterFlags & 0x40000) !== 0 ? 1 : 0),
                counter: () => c.frame.word,
                setCounter: value => {
                  c.frame.word = value
                },
                critterFlags: () => claim.actorState().critterFlags,
                critterFlags2: () => claim.actorState().critterFlags2,
                fatigueDamage: () => claim.fatigueDamage(),
                setFatigueDamage: fatigue,
                spendEffort: cost => {
                  check(cost === 1 || cost === 2, 'actual PC movement cost required')
                  claim.realtime()
                  return 1
                },
                setVerticalOffset: () => {
                  check((claim.actorState().spellFlags & 2) === 0, 'floating PC movement cost requires its owner')
                },
                interrupt: () => unsupported('movement-cost interruption'),
              }),
            clipLookupFailed: () => unsupported('ART failure'),
            setPauseTime: frameIntervalMs => claim.stageScratch({ ...claim.readScratch(), frameIntervalMs }),
            pauseTime: () => claim.readScratch().frameIntervalMs,
            actorType: () => claim.actorState().type,
            frameInterval: () =>
              originalAttackMoveFrameInterval({
                guard: body => draft.guard(body),
                clipFramesPerSecond: aid => clip(aid).rawFps,
                artType: aid => critterWord(aid) >>> 28,
                actorSpellFlags: () => claim.actorState().spellFlags,
                bodyType: aid => (critterWord(aid) >>> 24) & 7,
                animation,
                creatureType: aid => critterWord(aid) & 15,
                effectiveSpeed: () => work.reading.speed,
                currentAid: () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
              }),
            setFrameInterval: frameIntervalMs => claim.stageScratch({ ...claim.readScratch(), frameIntervalMs }),
          }
        const result = originalAttackUpdateMove(h)
        check(queries.size === 0, 'PC movement Trap borrow leaked')
        if (work.after.nativeMotion)
          work.after = freeze({
            ...work.after,
            nativeMotion: Object.freeze({
              ...work.after.nativeMotion,
              frameIntervalMs: claim.readScratch().frameIntervalMs,
            }),
          })
        claim.review()
        this.#review(work, 'preparing')
        return result
      },
      { native: true },
    )
  }
  /**42E9B0 over the actual common61 frame. This owns only the physical PC
   * prefix; the defining World retains the interpreter, path bank and clock. */
  stageSourceActionMoveBegin(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcActionMotionStep(token, world, this, draft),
      o = this.#scope(),
      c = claim.context
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(claim.bindings[key] === o[key], 'actual PC61 physical binding required: ' + key)
    claim.review()
    check(claim.common.lane === claim.action, 'native movement action/common lane differs')
    assertDraft.call(o.scripts.engine, draft)
    // Native fast exits precede all actor/input/artwork operations. They must
    // not reserve a second physical operation or invent a no-op Aid receipt.
    if (c.state.flags & 0x100) return 0
    if (c.state.flags & 0x20) {
      c.state.flags = (c.state.flags | 0x10) >>> 0
      return 1
    }
    const initial = claim.actorState()
    if (initial.spellFlags & 0x10000) return 0
    if ((initial.type === 15 || initial.type === 16) && (initial.critterFlags & 0x60) !== 0) return 0
    return this.#stage(
      draft,
      work => {
        claim.review()
        check(initial.type === 15, 'actual Source PC movement actor required')
        if (work.before.nativeMotion)
          check(
            work.before.nativeMotion.cell.key === claim.common.key,
            'PC61 physical pose belongs to another common allocation',
          )
        else this.#idle(work.before)
        const unsupported = (operation: string): never => {
            throw Object.assign(
              new Error('Original PC item-use motion: ' + operation + ' requires its defining owner'),
              {
                code: 'UNSUPPORTED_SOURCE_PC_ITEM_USE',
                operation,
                goal: c.frame.goal,
                row: c.state.currentState,
                callback: 0x42e9b0,
              },
            )
          },
          critterWord = (aid: number) => {
            check(
              Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 2,
              'actual PC Critter ART word required',
            )
            return aid >>> 0
          },
          animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
          setAnimation = (aid: number, value: number) => {
            check(Number.isInteger(value) && value >= 0 && value <= 31, 'native PC animation index required')
            return ((critterWord(aid) & ~0x7c0) | (value << 6)) >>> 0
          },
          clip = (aid: number) => {
            const value = critterWord(aid),
              kind = animation(value)
            check(
              (value & ~0x7ffc0) === (work.beforeWord & ~0x7ffc0) && (kind === 1 || kind === 6),
              'PC61 motion must retain its actual body/equipment and admitted gait',
            )
            return readOriginalPcMotionClip(o.content, kind === 1 ? 'walk' : 'run', (value & 1) as 0 | 1)
          },
          pathByte = (index: number) => {
            claim.review()
            const path = claim.readScratch().path
            check(
              Number.isInteger(index) && index >= 0 && index < path.directions.length,
              'actual PC61 path byte index required',
            )
            const value = path.directions[index]!
            check(Number.isInteger(value) && value >= 0 && value <= 255, 'actual PC61 unsigned path storage required')
            return (value << 24) >> 24
          },
          host: OriginalAttackMoveBeginHost = {
            guard: body => draft.guard(body),
            slotFlags: () => {
              claim.review()
              return c.state.flags
            },
            setSlotFlags: value => {
              claim.review()
              c.state.flags = value
            },
            actorPresent: () => {
              claim.review()
              return c.frame.self.low !== 0 || c.frame.self.high !== 0
            },
            assertionFailed: (_line, expression) => unsupported('assertion ' + expression),
            actorSpellFlags: () => claim.actorState().spellFlags,
            actorType: () => claim.actorState().type,
            actorCritterFlags: () => claim.actorState().critterFlags,
            currentAid: () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
            animation,
            concealed: () => claim.actorState().critterFlags & 1,
            setAnimation,
            storePreviousAid: aid => {
              claim.review()
              c.frame.previousWord = critterWord(aid)
            },
            selectMove: (aid, run) =>
              originalAttackSelectMoveAnimation(
                {
                  guard: body => draft.guard(body),
                  concealed: () => claim.actorState().critterFlags & 1,
                  concealmentTier: () => unsupported('concealment skill6'),
                  stackDepth: () => c.depth,
                  currentFatigue: () => {
                    const value = readAuthorityResourceActor(o.resources, o.player, draft)
                    check(value.profile === 'original-pc64', 'actual PC fatigue owner required')
                    return value.fatiguePoints
                  },
                  setAnimation,
                  clearRunRequest: () => {
                    claim.review()
                    c.state.flags = (c.state.flags & ~0x40) >>> 0
                  },
                },
                aid,
                run,
              ),
            requestEffort: effort => {
              check(effort === 1 || effort === 2, 'actual PC61 movement effort required')
              claim.realtime()
              return 1
            },
            interrupt: () => unsupported('effort interruption'),
            actionMode: () => {
              claim.realtime()
              return 0
            },
            pathByte,
            pathFlags: () => claim.readScratch().path.flags,
            pathIndex: () => claim.readScratch().path.index,
            pathCount: () => claim.readScratch().path.count,
            setPathIndex: index => {
              const scratch = claim.readScratch()
              claim.stageScratch({ ...scratch, path: { ...scratch.path, index } })
            },
            setPathFlags: flags => {
              const scratch = claim.readScratch()
              claim.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
            },
            setDirection: (aid, direction) => {
              check(
                Number.isInteger(direction) && direction >= 0 && direction < 8,
                'native PC movement direction required',
              )
              return ((critterWord(aid) & ~0x3800) | (direction << 11)) >>> 0
            },
            setFrame: (aid, frame) => {
              check(frame === 0, 'native PC movement frame zero required')
              return (critterWord(aid) & ~0x7c000) >>> 0
            },
            setCurrentAid: aid => {
              claim.review()
              clip(aid)
              if (c.state.flags & 0x400) unsupported('moveBegin next-tile prefix')
              const kind = animation(aid),
                direction = (aid >>> 11) & 7,
                frame = (aid >>> 14) & 31
              check(
                writeFrame(o.currentAid, o.content, kind === 1 ? 'walk' : 'run', direction, frame, draft),
                'Destroyed PC cannot install movement artwork',
              )
              check(
                peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === aid,
                'native PC semantic writer differs from selected42E9B0 word',
              )
              work.afterWord = aid
              work.after = freeze({
                ...work.before,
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
            location: () => {
              claim.review()
              return Object.freeze({ low: work.before.location[1], high: work.before.location[0] })
            },
            adjacent: (at, direction) =>
              originalSpellLocationInDirection(at, direction, {
                mode: 'isometric',
                origin: { x: 0n, y: 0n },
                limits: { x: BigInt(o.map.height) * 64n, y: BigInt(o.map.width) * 64n },
                zoom: 1,
              }),
            setExtraTarget: extraTarget => claim.stageScratch({ ...claim.readScratch(), extraTarget }),
            artRotation: aid => (critterWord(aid) >>> 11) & 7,
            nextTileInterrupt: () => unsupported('moveBegin next-tile prefix'),
            clipFramesPerSecond: aid => clip(aid).rawFps,
            clipLookupFailed: () => unsupported('ART lookup failure'),
            setPauseTime: frameIntervalMs => claim.stageScratch({ ...claim.readScratch(), frameIntervalMs }),
            pauseTime: () => claim.readScratch().frameIntervalMs,
            frameInterval: () =>
              originalAttackMoveFrameInterval({
                guard: body => draft.guard(body),
                clipFramesPerSecond: aid => clip(aid).rawFps,
                artType: aid => critterWord(aid) >>> 28,
                actorSpellFlags: () => claim.actorState().spellFlags,
                bodyType: aid => (critterWord(aid) >>> 24) & 7,
                animation,
                creatureType: aid => critterWord(aid) & 15,
                effectiveSpeed: () => work.reading.speed,
                currentAid: () => peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
              }),
            setFrameInterval: frameIntervalMs => claim.stageScratch({ ...claim.readScratch(), frameIntervalMs }),
            remainingActionPoints: () => unsupported('turn action points'),
            stopMotion: () => unsupported('turn stopMotion'),
            shouldStopAtLocation: () => unsupported('turn location test'),
            setLocation: () => unsupported('turn LOCATION write'),
            setFrameTarget: () => unsupported('turn frame LOCATION'),
            setGoalLocation: () => unsupported('turn slot LOCATION'),
          }
        const result = originalAttackBeginMove(host)
        if (work.after.nativeMotion) {
          const frameIntervalMs = claim.readScratch().frameIntervalMs
          check(frameIntervalMs > 0, 'PC61 movement with unwritten native timing requires its continuation owner')
          work.after = freeze({
            ...work.after,
            nativeMotion: Object.freeze({ ...work.after.nativeMotion, frameIntervalMs }),
          })
        }
        claim.review()
        this.#review(work, 'preparing')
        return result
      },
      { native: true },
    )
  }
  stageBeginSegment(target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false): boolean {
    return this.#stage(
      draft,
      work => {
        check(typeof runRequested === 'boolean', 'Run request must be a boolean')
        check(!runRequested || work.reading.run, 'Run request requires genuine source carrying and Resource inputs')
        check(
          valid(target) &&
            Math.max(Math.abs(target[0] - work.before.location[0]), Math.abs(target[1] - work.before.location[1])) ===
              1,
          'one adjacent source segment required',
        )
        // Only this owner can supply an idle offset: initial/finished center or
        // a previously accepted interrupted frame. No caller offset is adopted.
        check(work.before.locomotion.mode === null, 'begin requires owner-authenticated idle motion')
        const selection = runRequested
            ? selectOriginalPcOrdinaryRun(true, work.reading.run!.fatiguePoints, work.reading.run!.encumbrance)
            : { runRequested: false, gait: 'walk' as const },
          direction = originalFollowerRotation(
            originalFollowerDirection([...work.before.location] as Position, [...target] as Position),
          ) as OriginalDirection,
          locomotion = startOriginalLocomotion(
            work.before.locomotion,
            selection.gait,
            direction,
            work.clock,
            this.#profile(work.reading),
            target,
          )
        work.after = freeze({
          ...work.before,
          revision: work.before.revision + 1,
          locomotion,
          runRequested: selection.runRequested,
          segmentCompleted: false,
        })
        work.afterWord = word(locomotion, work.beforeWord & 1)
        check(
          writeFrame(this.#scope().currentAid, this.#scope().content, selection.gait, direction, 0, draft),
          'Destroyed source PC cannot begin motion',
        )
        this.#review(work, 'preparing')
        return true
      },
      { allowCommittedWalkRead: runRequested === false },
    )
  }
  /** Host route cancellation/blocking interrupts conscious active Walk/Run.
   * Unlike normal finish, stop keeps the last ACCEPTED source offset. The
   * deadline and old segment are retired atomically with Stand/frame0; neither
   * future clock reads nor a stale route can advance the interrupted phase. */
  stageInterrupt(draft: ScriptTransactionDraft): boolean {
    return this.#interrupt(draft)
  }
  #interrupt(draft: ScriptTransactionDraft): boolean {
    return this.#stage(draft, work => {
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
      })
      work.afterWord = word(locomotion, work.beforeWord & 1)
      check(
        writeStand(this.#scope().currentAid, locomotion.direction, draft),
        'Destroyed source PC cannot interrupt motion',
      )
      this.#review(work, 'preparing')
      return true
    })
  }
  /** The genuine Source dialogue invocation joins the host's route retirement.
   * Only that transient World claim can authorize a pending pose for facing. */
  stageDialogueInterruption(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthoritySourceDialogueWalkingClaim(world, this, token, draft),
      o = this.#scope()
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(claim.bindings[key] === o[key], 'actual dialogue walking binding required: ' + key)
    claim.review()
    const result = this.#interrupt(draft),
      work = this.#drafts.get(draft)!
    work.dialogueCleanup = Object.freeze({ world: new WeakRef(world) })
    claim.review()
    return result
  }
  assertDialoguePose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      actual = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthoritySourceDialoguePcMotionOwners(world, this, draft)
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
      check(actual[key] === o[key], 'actual Source dialogue motion tuple required: ' + key)
    check(actual.pcInputs === o.inputs, 'actual Source dialogue motion inputs required')
    assertDraft.call(o.scripts.engine, draft)
    if (actual.combatCommand) {
      // The dialogue is consuming its already-staged original combat exit.
      // Review that command's pending word instead of a committed projection.
      assertAuthorityOriginalPcCombatCommandPose(this, world, actual.combatCommand, draft)
      const aid = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
      check((aid & 0x7c7c1) === 0, 'dialogue combat exit requires unarmed Stand/frame0')
      readOriginalPcUnarmedStandArt(o.content, aid)
      return
    }
    const work = this.#drafts.get(draft)
    if (work) {
      check(
        this.#stationaryCleanupDraft(world, draft) || this.#stationaryTurnDraft(world, draft),
        'dialogue pose requires its actual stationary cleanup or turn',
      )
      this.#stopped(work.after)
      check(
        peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === work.afterWord &&
          (work.afterWord & 0x7c7c0) === 0,
        'actual dialogue Stand/frame0 required',
      )
    } else {
      const { state } = this.#projection()
      this.#stopped(state)
      check(
        (peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) & 0x7c7c0) === 0,
        'actual dialogue standing word required',
      )
    }
  }
  /** Native straight continuation retains frame/deadline/overshoot. A turn
   * is allowed only after the previous segment's actual center callback. */
  stageContinueSegment(target: OriginalPoint, draft: ScriptTransactionDraft): boolean {
    return this.#stage(
      draft,
      work => {
        check(
          work.before.segmentCompleted &&
            (work.before.locomotion.mode === 'walk' || work.before.locomotion.mode === 'run') &&
            !work.before.locomotion.awaitingCenter &&
            work.before.locomotion.segmentTarget === null,
          'continue requires genuine target-center completion',
        )
        check(
          valid(target) &&
            Math.max(Math.abs(target[0] - work.before.location[0]), Math.abs(target[1] - work.before.location[1])) ===
              1,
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
            this.#profile(work.reading),
            target,
          )
        work.after = freeze({ ...work.before, revision: work.before.revision + 1, locomotion, segmentCompleted: false })
        work.afterWord = word(locomotion, work.beforeWord & 1)
        check(
          writeFrame(this.#scope().currentAid, this.#scope().content, gait, direction, locomotion.frame, draft),
          'Destroyed source PC cannot continue motion',
        )
        this.#review(work, 'preparing')
        return true
      },
      { allowCommittedWalkRead: this.#state.locomotion.mode === 'walk' },
    )
  }
  #cellAllowed(point: OriginalPoint): boolean {
    const o = this.#baseLive(),
      map = o.player.map
    check(valid(point) && point[0] < map.width * 64 && point[1] < map.height * 64, 'crossing outside canonical map')
    const region = map.loadedSectorRegion
    check(
      region &&
        Math.floor(point[0] / 64) >= region.x &&
        Math.floor(point[0] / 64) < region.x + region.width &&
        Math.floor(point[1] / 64) >= region.y &&
        Math.floor(point[1] / 64) < region.y + region.height,
      'crossing requires genuinely loaded source sector',
    )
    const tile = map.getTile(point[0], point[1])
    if (!tile?.type || tile.blocked) return false
    const registry = o.manager.entities
    for (const actor of (pcOwnedRegistryMetadata(registry)
      ? pcOwnedRegistryValues(registry)
      : Map.prototype.values.call(registry)) as IterableIterator<AuthorityEntity>) {
      if (
        actor === o.player ||
        actor.map !== map ||
        actor.base.location.x !== point[0] ||
        actor.base.location.y !== point[1] ||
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
  #reserved(work: Work, point: OriginalPoint): boolean {
    const reservation = work.reservation
    if (!reservation) return false
    const before = work.before,
      after = work.after,
      phase = work.phase,
      operand = Object.freeze([point[0], point[1]]) as OriginalPoint
    check(phase === 'preparing' || phase === 'sealed', 'reservation observation requires active frame work')
    const review = () => {
      check(
        work.before === before && work.after === after && work.phase === phase && work.reservation === reservation,
        'reservation changed its accepted crossing contract',
      )
      this.#reviewPrefix(work, phase, true)
      check(
        work.before === before && work.after === after && work.phase === phase && work.reservation === reservation,
        'reservation changed its accepted crossing contract',
      )
    }
    review()
    let value: unknown,
      failure: unknown,
      failed = false
    try {
      value = reservationApply(reservation, undefined, [operand])
      check(typeof value === 'boolean', 'reservation observation must return a synchronous boolean')
    } catch (error) {
      failed = true
      failure = error
    }
    try {
      review()
    } catch (error) {
      if (!failed) {
        failed = true
        failure = error
      }
    }
    if (failed) throw failure
    return value === true
  }
  #crossingAllowed(work: Work, from: OriginalPoint, to: OriginalPoint): boolean {
    const state = work.before,
      dx = to[0] - from[0],
      dy = to[1] - from[1]
    // 4B9420 normalizes the authentic ART offset, including odd-direction
    // orthogonal drift. It does not constrain that result to the planned tile.
    check(
      same(from, state.location) &&
        state.locomotion.segmentTarget !== null &&
        !state.locomotion.awaitingCenter &&
        (state.locomotion.mode === 'walk' || state.locomotion.mode === 'run') &&
        Math.max(Math.abs(dx), Math.abs(dy)) === 1,
      'kernel crossing differs from its accepted native unit frame',
    )
    const points: readonly OriginalPoint[] = Object.freeze(
        (dx && dy ? [[from[0], to[1]], [to[0], from[1]], to] : [to]).map(
          point => Object.freeze([...point]) as OriginalPoint,
        ),
      ),
      clear = () => points.every(point => this.#cellAllowed(point))
    if (!clear()) return false
    // Unknown observations cannot change an earlier corner and repair it in a
    // later observation. Recheck every consumed cell after each full close.
    if (work.reservation)
      for (const point of points) {
        if (this.#reserved(work, point) || !clear()) return false
      }
    return true
  }
  stageFrame(draft: ScriptTransactionDraft, isReserved?: OriginalPcMotionReservation): OriginalPcMotionFrameResult {
    check(isReserved === undefined || typeof isReserved === 'function', 'reservation observation must be a function')
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'motion registration reserves frame operations',
    )
    check(!this.#transitioning, 'motion operation is nonreentrant')
    const o = this.#baseLive()
    assertDraft.call(o.scripts.engine, draft)
    check(!this.#pending && !this.#drafts.has(draft), 'one motion operation per genuine draft required')
    check(
      !hasTravel.call(o.scripts.engine, draft, o.player.id),
      'pending travel must cancel through its host before motion',
    )
    const state = this.#state,
      now = draft.gameClockMs()
    // The common interpreter drives the genuine native pose. An ordinary
    // server tick must not advance it a second time as a public route segment.
    if (state.nativeMotion) {
      check(
        this.#projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)),
        'native PC pose and canonical word differ',
      )
      return Object.freeze({ status: 'idle', crossings: 0, segmentCompleted: false })
    }
    if (
      state.locomotion.mode === null ||
      state.locomotion.segmentTarget === null ||
      state.locomotion.dueGameMs! > now
    ) {
      // No frame operation means no motion receipt or world/population rebuild.
      // This is a fresh pure generation/current-word review, not graph caching.
      check(
        this.#projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)),
        'motion state and genuine PC word differ',
      )
      return Object.freeze({
        status: state.locomotion.mode === null || state.locomotion.segmentTarget === null ? 'idle' : 'not-due',
        crossings: 0,
        segmentCompleted: state.segmentCompleted,
      })
    }
    return this.#stage(
      draft,
      work => {
        work.reservation = isReserved
        const result = advanceOriginalLocomotionFrame(
          work.before.locomotion,
          work.before.location,
          work.clock,
          this.#profile(work.reading),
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
          if (!this.#crossingAllowed(work, crossing.from, crossing.to))
            return Object.freeze({ status: 'blocked' as const, crossings: 0, segmentCompleted: false })
        work.after = freeze({
          revision: work.before.revision + 1,
          location: result.location,
          runRequested: work.before.runRequested,
          locomotion: result.state,
          segmentCompleted: result.segmentCompleted,
        })
        work.afterWord = word(result.state, work.beforeWord & 1)
        check(
          result.state.mode === 'walk' || result.state.mode === 'run',
          'advanced frame requires genuine active gait',
        )
        check(
          writeFrame(
            this.#scope().currentAid,
            this.#scope().content,
            result.state.mode,
            result.state.direction,
            result.state.frame,
            draft,
          ),
          'Destroyed source PC cannot advance motion',
        )
        if (
          result.state.mode === 'walk' &&
          result.transitions.length === 0 &&
          !same(work.before.locomotion.screenOffset, result.state.screenOffset)
        )
          work.walkOffset = true
        this.#review(work, 'preparing')
        return Object.freeze({
          status: 'advanced' as const,
          crossings: result.transitions.length,
          segmentCompleted: result.segmentCompleted,
        })
      },
      { allowCommittedWalkRead: state.locomotion.mode === 'walk' },
    )
  }
  stageFinishSegment(draft: ScriptTransactionDraft): boolean {
    return this.#stage(
      draft,
      work => {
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
        })
        work.afterWord = word(locomotion, work.beforeWord & 1)
        check(
          writeStand(this.#scope().currentAid, locomotion.direction, draft),
          'Destroyed source PC cannot finish motion',
        )
        this.#review(work, 'preparing')
        return true
      },
      { allowCommittedWalkRead: this.#state.locomotion.mode === 'walk' },
    )
  }
  /** Read-only inventory notification fence. A moving body is admitted only
   * through its actual World/common allocation; independent Walk stays out. */
  assertInventoryPose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      actual = api.readAuthorityOriginalSourcePcPlanningOwners(world, o.player)
    check(
      actual.pcMotion === this && actual.pcInputs === o.inputs && actual.currentAid === o.currentAid,
      'actual native PC inventory pose tuple required',
    )
    assertDraft.call(o.scripts.engine, draft)
    const { state } = this.#projection()
    check(state.locomotion.mode === null, 'inventory cannot notify independent PC movement')
    if (state.nativeMotion) {
      const rows = api.readAuthorityOriginalSourcePcMoveStatus(world, o.player, draft)
      check(
        rows.some(
          row => row.cell.key === state.nativeMotion!.cell.key && row.state.active && (row.state.flags & 3) === 1,
        ),
        'native PC inventory pose lost its actual movement allocation',
      )
    } else this.#idle(state)
    check(
      this.#state === state && api.readAuthorityOriginalSourcePcPlanningOwners(world, o.player).pcMotion === this,
      'native PC inventory pose owner changed',
    )
  }
  assertCombatStandPose(): void {
    const { state } = this.#projection()
    this.#idle(state)
  }
  /** Script travel borrows the genuine party placement for a centered PC.
   * The same receipt owns both the physical move and the private motion pose. */
  prepareCenteredPlacement(placement: PreparedPartyPlacement): PreparedPartyPlacement {
    const { state: before, reading } = this.#projection(),
      scope = this.#scope()
    this.#idle(before)
    const physical = readAuthorityPartyPlacementPhysical(placement),
      row = physical.rows.find(value => value.entity === scope.player)
    check(
      physical.phase === 'prepared' &&
        row?.source === readAuthorityOriginalPcAidMap(scope.currentAid, scope.player) &&
        same(row.origin, before.location),
      'centered travel requires the actual PC placement',
    )
    const boundPlacement = prepareAuthorityOriginalPcAidPlacement(scope.currentAid, placement)
    const { currentAid } = reading
    const after =
      row.source === row.destination && same(row.position, before.location)
        ? before
        : freeze({ ...before, revision: before.revision + 1, location: row.position })
    check(Number.isSafeInteger(after.revision), 'motion revision exhausted')
    let installed = false
    const review = (state: State, phase: 'prepared' | 'applied') => {
      check(
        !this.#pending &&
          !this.#restore &&
          !this.#restoreReservation &&
          !this.#restoreTransitioning &&
          !this.#registration &&
          !this.#registrationReservation &&
          !this.#registrationTransitioning &&
          this.#state === state,
        'centered travel motion prefix was superseded',
      )
      this.#at(state)
      const inputs = this.#inputs()
      check(
        inputs.currentAid === currentAid && currentAid === word(state.locomotion, (currentAid & 1) as 0 | 1),
        'centered travel requires the current standing PC word',
      )
      const live = readAuthorityPartyPlacementPhysical(placement)
      check(
        live.phase === phase && live.rows === physical.rows && this.#state === state,
        'centered travel physical placement was superseded',
      )
    }
    const run = (operation: () => void) => {
      check(!this.#transitioning, 'motion placement is nonreentrant')
      this.#transitioning = true
      try {
        operation()
      } finally {
        this.#transitioning = false
      }
    }
    review(before, 'prepared')
    return Object.freeze({
      movementOperations: placement.movementOperations,
      preflightApply: () =>
        run(() => {
          review(before, 'prepared')
          boundPlacement.preflightApply()
        }),
      apply: () =>
        run(() => {
          review(before, 'prepared')
          boundPlacement.apply()
          this.#state = after
          installed = true
        }),
      preflightRollback: () =>
        run(() => {
          if (installed) review(after, 'applied')
          boundPlacement.preflightRollback()
        }),
      rollback: () =>
        run(() => {
          if (installed) review(after, 'applied')
          boundPlacement.rollback()
          if (installed) {
            this.#state = before
            installed = false
          }
        }),
    })
  }
  assertActionConstructorPose(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      owners = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalSourcePcPlanningOwners(world, o.player)
    check(
      owners.pcMotion === this && owners.currentAid === o.currentAid && owners.pcInputs === o.inputs,
      'actual PC action constructor owners required',
    )
    assertDraft.call(o.scripts.engine, draft)
    const work = this.#drafts.get(draft)
    check(
      work &&
        work === this.#pending &&
        work.phase === 'preparing' &&
        !this.#transitioning &&
        (work.actionCleanup?.world.deref() === world || work.stationaryTurn?.world.deref() === world),
      'PC constructor requires its same-World native cleanup or stationary turn',
    )
    this.#idle(work.after)
    check(
      peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === work.afterWord &&
        (work.afterWord & 0x7c7c0) === 0,
      'actual centered native cleanup word required',
    )
  }
  /** Physical review only during the genuine PC command's pending AID tape.
   * Public Stand projections still cannot observe a preparing candidate. */
  assertCombatCommandPose(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): void {
    const o = this.#scope(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    api.assertAuthorityOriginalPcCombatCommandBinding(world, o.currentAid, token, draft)
    const owners = api.readAuthorityOriginalPcCombatCommandMotion(world, o.currentAid, token, draft)
    check(
      owners.motion === this && owners.inputs === o.inputs && owners.actor === o.player,
      'actual PC command motion owner required',
    )
    check(
      !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'PC command cannot consume an independent motion candidate',
    )
    this.#baseLive()
    this.#idle(this.#state)
    this.#at(this.#state)
    const work = (
      require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    ).readAuthorityOriginalPcCombatCommandAidWork(o.currentAid, world, draft)
    check(
      work && work.cell === token && work.afterWord === peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
      'actual pending PC command word required for physical review',
    )
  }
  /** A dead stationary PC still participates in the common clock. This is a
   * physical/read-only check, deliberately separate from conscious movement. */
  assertStationaryDeathClock(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#scope(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    if (native) {
      const actual = api.readAuthorityOriginalAttackPlanningOwners(world, native)
      check(
        actual.pcMotion === this && actual.currentAid === o.currentAid && actual.pcInputs === o.inputs,
        'actual Native stationary death clock pairing required',
      )
    } else {
      const actual = api.readAuthorityOriginalPcCombatInputOwners(world)
      check(
        actual.motion === this && actual.currentAid === o.currentAid && actual.inputs === o.inputs,
        'actual standalone stationary death clock pairing required',
      )
    }
    assertDraft.call(o.scripts.engine, draft)
    readAuthorityResourceOriginalPcDeath(o.resources, o.player, draft)
    check(
      !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'stationary death clock cannot consume independent motion work',
    )
    this.#baseLive()
    this.#idle(this.#state)
    this.#at(this.#state)
  }
  assertDeathPose(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: object,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#scope(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    api.assertAuthorityOriginalPcDeathBinding(world, o.currentAid, native, token, draft)
    check(
      api.readAuthorityOriginalAttackPlanningOwners(world, native).pcMotion === this,
      'actual paired PC motion owner required for death',
    )
    check(
      !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'PC death cannot consume independent motion work',
    )
    this.#baseLive()
    this.#idle(this.#state)
    this.#at(this.#state)
  }
  /** Physical-only stationary review during the exact World-owned exit.
   * Pending AID candidates stay unavailable to ordinary/public pose readers. */
  assertCombatExitPose(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: object,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#scope(),
      api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    api.assertAuthorityOriginalPcCombatExitBinding(world, o.currentAid, native, token, draft)
    const actual = api.readAuthorityOriginalAttackPlanningOwners(world, native)
    check(actual.pcMotion === this, 'actual paired PC motion owner required for combat exit')
    check(
      !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning,
      'PC exit cannot consume an independent motion candidate',
    )
    this.#baseLive()
    this.#idle(this.#state)
    this.#at(this.#state)
    const work = (
      require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    ).readAuthorityOriginalPcCombatExitAidWork(o.currentAid, world, draft)
    check(
      work && work.cell === token && work.afterWord === peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
      'actual pending exit word required for stationary physical review',
    )
  }
  hasDraftOperations(draft: ScriptTransactionDraft): boolean {
    this.#baseLive()
    const work = this.#drafts.get(draft)
    if (!work) return false
    this.#review(work, 'preparing')
    return true
  }
  #movements(work: Work): readonly AuthoritySpatialMove[] {
    const o = this.#scope(),
      map = readAuthorityOriginalPcAidMap(o.currentAid, o.player)
    check(work.phase === 'sealed', 'sealed common motion plan required')
    if (work.nativePoses) {
      let previous = work.before
      return Object.freeze(
        work.nativePoses.map(note => {
          const next = note.state,
            move = copyAuthoritySpatialMove({
              actor: o.player,
              from: { map, location: previous.location, offset: previous.locomotion.screenOffset },
              to: { map, location: next.location, offset: next.locomotion.screenOffset },
              reason: 'original-frame',
            })
          previous = next
          return move
        }),
      )
    }
    if (
      same(work.before.location, work.after.location) &&
      same(work.before.locomotion.screenOffset, work.after.locomotion.screenOffset)
    )
      return Object.freeze([])
    return Object.freeze([
      copyAuthoritySpatialMove({
        actor: o.player,
        from: { map, location: work.before.location, offset: work.before.locomotion.screenOffset },
        to: { map, location: work.after.location, offset: work.after.locomotion.screenOffset },
        reason:
          work.after.nativeMotion || work.before.nativeMotion || work.after.locomotion.mode
            ? 'original-frame'
            : 'original-center',
      }),
    ])
  }
  #lightOperations(work: Work): readonly ObjectLightSourceFrameOperation[] {
    if (work.nativePoses)
      return Object.freeze(
        this.#movements(work).map((move, index) =>
          same(move.from.location, move.to.location)
            ? Object.freeze({
                kind: 'offset' as const,
                actor: move.actor,
                offset: move.to.offset,
                prefix: work.nativePoses![index]!.prefix,
              })
            : Object.freeze({
                kind: 'move' as const,
                actor: move.actor,
                mapId: move.to.map.id!,
                location: move.to.location,
                offset: move.to.offset,
                prefix: work.nativePoses![index]!.prefix,
              }),
        ),
      )
    return Object.freeze(
      this.#movements(work).map(move =>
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
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthorityOriginalPcMotion | undefined {
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    this.#review(work, 'preparing')
    const o = this.#scope()
    if (!same(work.before.location, work.after.location))
      work.placement = preparePartyPlacement([
        {
          entity: o.player,
          destination: o.player.map,
          position: [...work.after.location] as Position,
          sourceOffset: work.before.locomotion.screenOffset,
        },
      ])
    work.phase = 'sealed'
    const owner = new WeakRef(this),
      step = (operation: ReceiptOperation) => {
        const value = owner.deref()
        check(value, 'motion owner expired')
        value.#world(work, operation)
      }
    return Object.freeze({
      rollbackBarrier: true,
      walkOffset: work.walkOffset === true,
      get movementOperations() {
        const value = owner.deref()
        check(value, 'motion owner expired')
        return value.#movements(work)
      },
      get lightOperations() {
        const value = owner.deref()
        check(value, 'motion owner expired')
        return value.#lightOperations(work)
      },
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #close(work: Work, phase: 'published' | 'undone' | 'discarded'): void {
    if (work.fatigue) {
      discardAuthorityResourcePlanningLife(work.fatigue.proof, this.#scope().resources)
      work.fatigue = undefined
    }
    work.nativeCrossing?.release()
    work.nativeCenter?.release()
    work.nativeCrossing = undefined
    work.nativeCenter = undefined
    work.nativePoses = undefined
    work.phase = phase
    work.placement = undefined
    work.reservation = undefined
    if (this.#pending === work) this.#pending = null
  }
  #receipt(work: Work, operation: ReceiptOperation): void {
    check(!this.#transitioning, 'motion operation is nonreentrant')
    this.#transitioning = true
    try {
      if (operation === 'preflightApply' || operation === 'apply') {
        this.#review(work, 'sealed')
        if (operation === 'apply') work.receiptApplied = true
        return
      }
      if (operation === 'preflightRollback') {
        if (work.phase === 'applied') {
          this.#review(work, 'applied')
          work.placement?.preflightRollback()
        }
        return
      }
      if (operation === 'rollback') {
        check(work.phase !== 'applied', 'undo the common motion participant first')
        if (work.phase !== 'published') this.#close(work, 'undone')
        return
      }
      if (operation === 'publish') {
        check(work.receiptApplied, 'motion draft receipt was not installed')
        this.#review(work, 'applied', true)
        return
      }
      check(work.phase !== 'applied', 'undo motion before draft release')
      if (!['published', 'undone', 'discarded'].includes(work.phase)) this.#close(work, 'discarded')
    } finally {
      this.#transitioning = false
    }
  }
  #world(work: Work, operation: ReceiptOperation): void {
    check(!this.#transitioning, 'motion operation is nonreentrant')
    this.#transitioning = true
    try {
      if (operation === 'preflightApply' || operation === 'apply') {
        this.#review(work, 'sealed', true)
        if (operation === 'apply') {
          check(work.receiptApplied, 'motion requires its genuine draft receipt')
          if (work.placement) {
            work.placement.apply()
            work.placementApplied = true
          }
          if (work.before !== work.after) this.#installState(work.after, work.storageRevision)
          work.phase = 'applied'
        }
        return
      }
      if (operation === 'preflightRollback') {
        if (work.phase === 'applied') this.#review(work, 'applied')
        if (work.placementApplied) work.placement!.preflightRollback()
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'sealed' || work.phase === 'applied', 'motion undo is terminal')
        if (work.phase === 'applied') this.#review(work, 'applied')
        if (work.placementApplied) work.placement!.rollback()
        if (work.phase === 'applied' && work.before !== work.after) this.#state = work.before
        this.#close(work, 'undone')
        return
      }
      if (operation === 'publish') {
        this.#review(work, 'applied', true)
        this.#close(work, 'published')
        return
      }
      if (['published', 'undone', 'discarded'].includes(work.phase)) return
      check(work.phase !== 'applied', 'undo motion before common release')
      this.#close(work, 'discarded')
    } finally {
      this.#transitioning = false
    }
  }
  /** Same allocation/Resource epoch only. Registration never changes the
   * accepted native state, phase, due debt, private offset or current word.
   * Install before Ground/Light so their real offset callbacks see the new
   * registry. Normal gameplay remains reserved until reverse publication. */
  prepareRegistrationBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    native?: {
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
      readonly draft: ScriptTransactionDraft
    },
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'quiescent motion required for registration',
    )
    const token = Object.freeze({})
    this.#registrationReservation = token
    try {
      const o = this.#baseLive(),
        state = this.#state,
        registry = this.#registry!,
        lease = this.#lease!,
        handle = this.#handle!,
        expected = {
          manager: o.manager,
          map: o.map,
          player: o.player,
          target,
          resources: o.resources,
          scripts: o.scripts,
        },
        reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      if (native) {
        const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        api.assertAuthorityOriginalProjectileMotionRegistration(
          native.world,
          native.grant,
          this,
          generation,
          native.draft,
        )
      }
      check(
        reading.mode === 'registration' &&
          reading.beforeRegistry === registry &&
          reading.beforeResourceEpoch === this.#epoch &&
          reading.resourceEpoch === this.#epoch,
        'motion requires a same-epoch current-registry registration',
      )
      this.#baseLive()
      check(
        this.#projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player)),
        'motion registration current word differs',
      )
      check(
        this.#registrationReservation === token &&
          !this.#registration &&
          !this.#pending &&
          this.#state === state &&
          this.#registry === registry &&
          this.#lease === lease &&
          this.#handle === handle,
        'motion changed during registration preparation',
      )
      this.#registration = {
        ...(native ? { native } : {}),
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
      if (this.#registrationReservation === token) this.#registrationReservation = null
    }
    const owner = new WeakRef(this),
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
        value.#registrationStep(token, operation)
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
  #registrationStep(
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
    check(!this.#transitioning && !this.#registrationTransitioning, 'motion registration transition is nonreentrant')
    this.#registrationTransitioning = true
    try {
      const work = this.#registration
      if (!work) {
        check(operation === 'discard' && this.#retiredRegistrations.has(token), 'motion registration expired')
        return
      }
      check(work.token === token && this.#options === work.options, 'foreign motion registration')
      const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
          const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
            after = phase === 'installed' || phase === 'publication',
            registry = after ? work.afterRegistry : work.beforeRegistry
          check(
            r.mode === 'registration' &&
              r.resourceEpoch === this.#epoch &&
              r.beforeResourceEpoch === this.#epoch &&
              r.beforeRegistry === work.beforeRegistry &&
              r.registry === work.afterRegistry,
            'motion registration generation changed',
          )
          this.#baseLive(registry)
          check(
            this.#registration === work &&
              this.#options === work.options &&
              !this.#pending &&
              this.#state === work.state &&
              this.#lease === work.lease &&
              this.#handle === work.handle &&
              this.#registry === (work.phase === 'applied' ? work.afterRegistry : work.beforeRegistry),
            'motion registration state/allocation changed during review',
          )
          check(
            work.options.player.base.location.x === work.state.location[0] &&
              work.options.player.base.location.y === work.state.location[1],
            'motion registration accepted location changed',
          )
        },
        release = () => {
          this.#retiredRegistrations.add(token)
          this.#registration = null
        }
      if (operation === 'preflightApply') {
        check(work.phase === 'prepared', 'motion registration no longer prepared')
        review('before')
        return
      }
      if (operation === 'apply') {
        check(work.phase === 'prepared', 'motion registration apply is terminal')
        review('installed')
        this.#registry = work.afterRegistry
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
        this.#registry = work.beforeRegistry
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
      this.#registrationTransitioning = false
    }
  }
  /** Restore only a saved idle phase on the same genuine owner/allocation.
   * The outer coordinator installs Resources/References then generation before
   * this participant, and releases only after complete outer rollback. */
  prepareNativeRestoreBinding(
    world: AuthorityOriginalSpellWorld,
    generation: AuthorityOriginalSourceRestoreGeneration,
  ): PreparedAuthorityOriginalSourceBinding {
    this.#scope()
    const reading = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalNativePcMotionRestore(world, this, generation, 'before')
    return Reflect.apply(sourceMotionRestore, this, [generation, reading.target, undefined, undefined, world])
  }
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    image: unknown,
    pcAidImage: unknown,
    nativeWorld?: AuthorityOriginalSpellWorld,
    stationaryWorld?: AuthorityOriginalSpellWorld,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'quiescent motion required for restore',
    )
    const token = Object.freeze({})
    this.#restoreReservation = token
    try {
      const o = this.#baseLive(),
        before = this.#state,
        registry = this.#registry!,
        lease = this.#lease!,
        beforeHandle = this.#handle!
      if (!nativeWorld || !before.nativeMotion) this.#stopped(before)
      this.#at(before)
      const beforeWord = peekAuthorityOriginalCurrentAid(o.currentAid, o.player)
      const native = nativeWorld
        ? (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalNativePcMotionRestore(nativeWorld, this, generation, 'before')
        : null
      const stationary = stationaryWorld
        ? (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalSourcePcStationaryRestore(stationaryWorld, this, generation)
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
              this.#projectedWord(before, beforeWord)
          : stationary
            ? this.#projectedWord(before, beforeWord)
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
          reading.beforeResourceEpoch === this.#epoch &&
          reading.resourceEpoch !== reading.beforeResourceEpoch,
        'motion restore requires the genuine NEW Resource epoch',
      )
      const resources = readAuthorityResourceActor(o.resources, o.player, undefined, reading.preparedResources)
      const afterDead = !!(native?.death ?? stationary?.death),
        beforeDead = readAuthorityResourceActor(o.resources, o.player).life === 'dead'
      const fatigue = require('./AuthorityResources') as typeof import('./AuthorityResources'),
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
              : resources.life === 'conscious' && (!this.#runEnabled || resources.fatiguePoints > 0)) &&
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
      this.#at(before)
      check(
        peekAuthorityOriginalCurrentAid(o.currentAid, o.player) === beforeWord &&
          this.#restoreReservation === token &&
          !this.#restore &&
          !this.#pending &&
          this.#options === o &&
          this.#state === before &&
          this.#registry === registry &&
          this.#lease === lease &&
          this.#handle === beforeHandle,
        'motion changed during restore preparation',
      )
      this.#restore = {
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
        beforeEpoch: this.#epoch,
        afterEpoch: reading.resourceEpoch,
        lease,
        beforeHandle,
        afterHandle,
        phase: 'prepared',
      }
    } finally {
      if (this.#restoreReservation === token) this.#restoreReservation = null
    }
    const owner = new WeakRef(this),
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
        value.#restoreStep(token, operation)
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
  #restoreStep(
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
    check(!this.#transitioning && !this.#restoreTransitioning, 'motion restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      const work = this.#restore
      if (!work) {
        check(operation === 'discard' && this.#retiredRestores.has(token), 'motion restore expired')
        return
      }
      check(work.token === token && this.#options === work.options, 'foreign motion restore')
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
                  : resources.life === 'conscious' && (!this.#runEnabled || resources.fatiguePoints > 0)),
            'idle restore Resource admission changed',
          )
          this.#baseLive(registry, epoch, handle, after ? r.pcMap : r.beforePcMap)
          const installed = work.phase === 'applied'
          check(
            this.#restore === work &&
              this.#options === work.options &&
              !this.#pending &&
              this.#state === (installed ? work.after : work.before) &&
              this.#registry === (installed ? work.afterRegistry : work.beforeRegistry) &&
              this.#epoch === (installed ? work.afterEpoch : work.beforeEpoch) &&
              this.#handle === (installed ? work.afterHandle : work.beforeHandle) &&
              this.#lease === work.lease,
            'motion restore private prefix changed',
          )
          if (!state.nativeMotion) this.#stopped(state)
          else if (after) {
            check(work.nativeWorld, 'native motion restore World required')
            const active = (
              require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
            ).readAuthorityOriginalNativePcMotionRestore(work.nativeWorld, this, work.generation, phase).motion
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
          this.#retiredRestores.add(token)
          this.#restore = null
        }
      if (operation === 'preflightApply') {
        check(work.phase === 'prepared', 'motion restore no longer prepared')
        review('before')
        return
      }
      if (operation === 'apply') {
        check(work.phase === 'prepared', 'motion restore apply is terminal')
        review('installed')
        this.#registry = work.afterRegistry
        this.#epoch = work.afterEpoch
        this.#handle = work.afterHandle
        this.#state = work.after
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
        this.#registry = work.beforeRegistry
        this.#epoch = work.beforeEpoch
        this.#handle = work.beforeHandle
        this.#state = work.before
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
      this.#restoreTransitioning = false
    }
  }
  dispose(): void {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#transitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'finish motion transaction before disposal',
    )
    this.#releasePlanningStates()
    this.#planningEngine = null
    this.#options = null
    this.#registry = null
    this.#lease = null
    this.#base = null
    this.#offset = null
    this.#handle = null
    this.#offsetFields = []
    this.#drafts = new WeakMap()
  }
}
type ReceiptOperation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'

const motionBindings = AuthorityOriginalPcMotion.prototype.assertBindings
export function assertAuthorityOriginalPcMotionBindings(
  owner: AuthorityOriginalPcMotion,
  expected: Pick<
    AuthorityOriginalPcMotionOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references'
  >,
): void {
  motionBindings.call(owner, expected)
}

const targetInputMotionMetadata = AuthorityOriginalPcMotion.prototype.assertTargetInputMetadata,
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
const stationaryTurnDraft = AuthorityOriginalPcMotion.prototype.hasStationaryTurnDraft
export function hasAuthorityOriginalPcStationaryTurnDraft(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return targetInputMotionApply(stationaryTurnDraft, owner, [world, draft])
}

const capturePlanningMotion = AuthorityOriginalPcMotion.prototype.capturePlanningState,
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
const sourceMotionPrepare = AuthorityOriginalPcMotion.prototype.prepareFinalizedWorld,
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
const nativeMotionSnapshot = AuthorityOriginalPcMotion.prototype.nativeCheckpointSnapshot,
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

const planningMetadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  pcPlanningInner = AuthorityOriginalPcMotion.prototype.assertPlanningBeforeEngineUndo
let pcAttackRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        'readAuthorityOriginalAttackNativeBindings' | 'assertAuthorityOriginalAttackNativePlanningActorState'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalAttackPlanningOwners'>
    >
  | undefined
function pcAttackPlanningRoutes() {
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

const sourceCombatPose = AuthorityOriginalPcMotion.prototype.assertCombatStandPose,
  sourceMotionHasDraft = AuthorityOriginalPcMotion.prototype.hasDraftOperations
const sourceDialoguePose = AuthorityOriginalPcMotion.prototype.assertDialoguePose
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
const sourceActionMotionMoveBegin = AuthorityOriginalPcMotion.prototype.stageSourceActionMoveBegin
const stationaryDeathClock = AuthorityOriginalPcMotion.prototype.assertStationaryDeathClock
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
const sourceActionMotionMoveUpdate = AuthorityOriginalPcMotion.prototype.stageSourceActionMoveUpdate,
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
const sourceActionMotionCrossingClaim = AuthorityOriginalPcMotion.prototype.itemUseCrossingClaim
export function readAuthorityOriginalPcActionCrossingClaim(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalPcActionCrossingClaim {
  return Reflect.apply(sourceActionMotionCrossingClaim, owner, [world, token, draft, phase])
}
const sourceActionMotionCenterClaim = AuthorityOriginalPcMotion.prototype.itemUseCenterClaim
export function readAuthorityOriginalPcActionCenterClaim(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  operation: AuthorityOriginalPcCenterOperation,
): AuthorityOriginalPcActionCenterClaim {
  return Reflect.apply(sourceActionMotionCenterClaim, owner, [world, token, draft, operation])
}
const sourceActionMotionCleanup = AuthorityOriginalPcMotion.prototype.stageSourceActionCleanup
const sourceActionVault = AuthorityOriginalPcMotion.prototype.stageSourceActionVault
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
const pcNativeFrameTrace = AuthorityOriginalPcMotion.prototype.nativeFrameTrace
export function readAuthorityOriginalPcNativeFrameTrace(
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalPcMotion['nativeFrameTrace']> {
  return Reflect.apply(pcNativeFrameTrace, owner, [draft])
}
const pcNativeCenterDraft = AuthorityOriginalPcMotion.prototype.hasNativeCenterDraft
export function hasAuthorityOriginalPcNativeCenterDraft(
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(pcNativeCenterDraft, owner, [draft])
}

const combatExitPose = AuthorityOriginalPcMotion.prototype.assertCombatExitPose
const combatCommandPose = AuthorityOriginalPcMotion.prototype.assertCombatCommandPose
export function assertAuthorityOriginalPcCombatCommandPose(
  owner: AuthorityOriginalPcMotion,
  ...args: Parameters<AuthorityOriginalPcMotion['assertCombatCommandPose']>
): void {
  Reflect.apply(combatCommandPose, owner, args)
}
const deathPose = AuthorityOriginalPcMotion.prototype.assertDeathPose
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

const pcTurnRotation = AuthorityOriginalPcMotion.prototype.stageSourceTurnRotation
const pcActionTurn = AuthorityOriginalPcMotion.prototype.stageSourceActionTurn,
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

const stationaryCleanupDraft = AuthorityOriginalPcMotion.prototype.hasStationaryCleanupDraft
export function hasAuthorityOriginalPcStationaryCleanupDraft(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return targetInputMotionApply(stationaryCleanupDraft, owner, [world, draft])
}

const inventoryPose = AuthorityOriginalPcMotion.prototype.assertInventoryPose
export function assertAuthorityOriginalPcInventoryPose(
  owner: AuthorityOriginalPcMotion,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  return targetInputMotionApply(inventoryPose, owner, [world, draft])
}
