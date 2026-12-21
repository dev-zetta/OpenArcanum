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
import type { AuthorityOriginalPcActionMotionClaim } from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'

export interface ActionCrossingStep {
  readonly world: AuthorityOriginalSpellWorld
  readonly token: AuthorityOriginalPcActionMotionStep
  readonly draft: ScriptTransactionDraft
  readonly work: Work
  readonly claim: AuthorityOriginalPcActionCrossingClaim
  phase: 'check' | 'write' | 'refresh'
}
export interface ActionWordStep {
  readonly world: AuthorityOriginalSpellWorld
  readonly token: AuthorityOriginalPcActionMotionStep
  readonly draft: ScriptTransactionDraft
  readonly work: Work
  claim: AuthorityOriginalPcActionWordClaim
}
export interface RegistrationBinding {
  readonly native?: {
    readonly world: import('../AuthorityOriginalSpellWorld').default
    readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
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
export interface RestoreBinding {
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
export const pcOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  pcOwnedRegistryGet = registryMapGet,
  pcOwnedRegistryValues = registryMapValues
export const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  hasTravel = ScriptEngine.prototype.hasPendingTravel,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  flagHas = Flags.prototype.has,
  reservationApply = Reflect.apply,
  clock = Object.getOwnPropertyDescriptor(ScriptEngine.prototype, 'clockMs')!.get!
export function fail(detail: string): never {
  throw Object.assign(new Error(`Original PC motion: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_PC_MOTION' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export const same = (a: OriginalPoint, b: OriginalPoint) => a[0] === b[0] && a[1] === b[1]
export const valid = (p: unknown): p is OriginalPoint =>
  Array.isArray(p) && p.length === 2 && p.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff)
export const word = (s: OriginalLocomotionState, weapon = 0) =>
  (0x28000000 |
    weapon |
    ((s.mode === 'walk' ? 1 : s.mode === 'run' ? 6 : 0) << 6) |
    (s.direction << 11) |
    (s.frame << 14)) >>>
  0
// Aid owns equipment. Motion authenticates its kinematics against that genuine
// current selection; captured content proves the weapon1 visual fallback.
export const projectedWord = (state: State, current: number) =>
  state.nativeMotion ? current === state.nativeMotion.word : current === word(state.locomotion, current & 1)
export const freeze = (state: State): State =>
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
export function resourceEpoch(resources: AuthorityResources): string {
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
export const sameRunInputs = (a: AuthorityOriginalPcMotionInputReading, b: AuthorityOriginalPcMotionInputReading) =>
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
export interface PlanningState {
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
export const planningStates = new WeakMap<AuthorityOriginalPcMotionPlanningState, PlanningState>(),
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
export function planningWeak(value: object | null): WeakRef<object> | null {
  return value === null ? null : new WeakRef(value)
}
export function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
export const planningStructureTarget = Prototype.componentStructureTarget
export function planningTarget(input: object): object {
  if (!types.isProxy(input)) return input
  check(planningDescriptor(WeakMap.prototype, 'get')?.value === planningGet, 'loader private WeakMap intrinsic changed')
  const target = planningStructureTarget.call(Prototype, input)
  check(target && !types.isProxy(target), 'unbranded planning proxy refused')
  return target
}
export function planningSame(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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

export function planningTuple(input: object, options: object): void {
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
export function releasePlanningState(cap: AuthorityOriginalPcMotionPlanningState): void {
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
export function planningCap(row: AuthorityOriginalPcMotionPlanningState['row']): AuthorityOriginalPcMotionPlanningState {
  const cap: AuthorityOriginalPcMotionPlanningState = Object.freeze({
    profile: 'original-pc-motion-planning-state-v1',
    row,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

