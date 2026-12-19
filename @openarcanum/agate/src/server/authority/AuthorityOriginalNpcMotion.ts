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

interface State {
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly currentAid: number
  readonly native: boolean
}
interface Work {
  readonly before: State
  after: State
  readonly reading: AuthorityOriginalNpcMotionInputReading
  readonly beforeWord: number
  afterWord: number
  readonly clock: number
  phase: 'preparing' | 'sealed' | 'applied' | 'published' | 'undone' | 'discarded'
  receiptApplied: boolean
  placement?: PreparedPartyPlacement
  rotation?: true
  native?: {
    readonly step: AuthorityOriginalNpcRunStep
    readonly draft: ScriptTransactionDraft
    readonly opcode: AuthorityOriginalNpcRunOpcode
    effect?: Readonly<{
      kind: OriginalNpcRunMotionEffectKind
      location: OriginalRunNativePoint
      currentAid: number
      frameOffset: OriginalPoint
    }>
  }
  nativeSteps?: readonly Readonly<{
    step: AuthorityOriginalNpcRunStep
    draft: ScriptTransactionDraft
    opcode: AuthorityOriginalNpcRunOpcode
  }>[]
  cleanupChain?: object
}
interface RegistrationBinding {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalNpcMotionOptions
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly afterRegistry: ReadonlyMap<string, Entity>
  readonly state: State
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly handle: ReturnType<AuthorityRuntimeReferences['handleFor']>
  phase: 'prepared' | 'applied' | 'undone'
}
interface RestoreBinding {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalNpcMotionOptions
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly afterRegistry: ReadonlyMap<string, Entity>
  readonly before: State
  readonly after: State
  readonly beforeEpoch: string
  readonly afterEpoch: string
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly beforeHandle: NonNullable<ReturnType<AuthorityRuntimeReferences['handleFor']>>
  readonly afterHandle: NonNullable<ReturnType<AuthorityRuntimeReferences['handleFor']>>
  readonly queued: boolean
  phase: 'prepared' | 'applied' | 'undone'
}
const queueCapsuleDeref = WeakRef.prototype.deref
const npcOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  npcOwnedRegistryGet = registryMapGet,
  npcOwnedRegistryValues = registryMapValues
const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  hasTravel = ScriptEngine.prototype.hasPendingTravel,
  inputBindings = AuthorityOriginalNpcMotionInputs.prototype.assertBindings,
  invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  flagHas = Flags.prototype.has,
  clock = Object.getOwnPropertyDescriptor(ScriptEngine.prototype, 'clockMs')!.get!
function fail(detail: string): never {
  throw Object.assign(new Error(`Original NPC motion: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_NPC_MOTION' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const same = (a: OriginalPoint, b: OriginalPoint) => a[0] === b[0] && a[1] === b[1]
const valid = (p: unknown): p is OriginalPoint =>
  Array.isArray(p) && p.length === 2 && p.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff)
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
export function selectOriginalNpcOrdinaryRun(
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
const sameInputs = (a: AuthorityOriginalNpcMotionInputReading, b: AuthorityOriginalNpcMotionInputReading) =>
  a.profile === b.profile &&
  a.actorId === b.actorId &&
  a.sourcePath === b.sourcePath &&
  a.bodyType === b.bodyType &&
  a.strength === b.strength &&
  a.dexterity === b.dexterity &&
  a.speed === b.speed &&
  a.life === b.life &&
  a.fatiguePoints === b.fatiguePoints &&
  a.hitPoints === b.hitPoints &&
  a.encumbrance === b.encumbrance &&
  a.weight === b.weight &&
  a.capacity === b.capacity

/** One private ordinary Walk/Run segment over genuine source ART. This owns the
 * accepted native offset and kernel state; this same private State owns CURRENT_AID. Imported
 * Visual/Base.offset remain immutable supplier evidence. No path planner,
 * general fatigue/combat scheduler, door opening, actor replacement, moving restore image or
 * Server command is enabled by this private slice.
 *
 * A genuine Script draft stages ONE begin/frame/finish operation. The host must
 * put this participant BEFORE References/Ground/Lights in ONE common world commit; derived undo precedes physical/offset rewind.
 * Every logical crossing is checked, including even-direction partial tiles.
 */

/** Private scalar supplement only. Ground/Source/Inputs full boundary reviews
 * remain mandatory; these weak rows are never kernel authority. */
export type AuthorityOriginalNpcMotionPlanningBindings = Pick<
  AuthorityOriginalNpcMotionOptions,
  'manager' | 'map' | 'player' | 'actor' | 'scripts' | 'resources' | 'references' | 'inputs'
>
export interface AuthorityOriginalNpcMotionPlanningState {
  readonly profile: 'original-npc-motion-planning-state-v1'
  readonly row: Readonly<{ actor: WeakRef<AuthorityEntity>; offset: readonly [number, number]; currentAid: number }>
  dispose(): void
}
interface PlanningState {
  readonly owner: WeakRef<AuthorityOriginalNpcMotion>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: WeakRef<ScriptEngine>
  readonly engineProof: ScriptNativePlanningState
  readonly raw: PlanningRaw
  readonly caps: WeakRef<Set<object>>
  readonly roots: readonly (WeakRef<object> | null)[]
  readonly epoch: string
}

declare const planningInstallFenceBrand: unique symbol
/** Ephemeral actual-apply token. No constructor or public mint function exists. */
export interface AuthorityOriginalNpcMotionPlanningInstallFence {
  readonly [planningInstallFenceBrand]: true
}
interface PlanningInstallFence {
  readonly owner: WeakRef<AuthorityOriginalNpcMotion>
  readonly work: WeakRef<Work>
  readonly placement: WeakRef<PreparedPartyPlacement> | null
  readonly step: WeakRef<AuthorityOriginalNpcRunStep>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly capsule: WeakRef<AuthorityOriginalNpcRunMotionCapsule>
  readonly provider: WeakRef<AuthorityOriginalNpcRunMotionIntrinsics>
  used: boolean
}
const planningInstallFences = new WeakMap<AuthorityOriginalNpcMotionPlanningInstallFence, PlanningInstallFence>()

const planningStates = new WeakMap<AuthorityOriginalNpcMotionPlanningState, PlanningState>(),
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
  const keys = ['manager', 'map', 'player', 'actor', 'scripts', 'resources', 'references', 'inputs'] as const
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
function releasePlanningState(cap: AuthorityOriginalNpcMotionPlanningState): void {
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
function planningCap(row: AuthorityOriginalNpcMotionPlanningState['row']): AuthorityOriginalNpcMotionPlanningState {
  const cap: AuthorityOriginalNpcMotionPlanningState = Object.freeze({
    profile: 'original-npc-motion-planning-state-v1',
    row,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

export default class AuthorityOriginalNpcMotion {
  #planningCaps = new Set<object>()
  #planningInstall: { readonly fence: AuthorityOriginalNpcMotionPlanningInstallFence; readonly work: Work } | null =
    null
  #planningEngine: ScriptEngine | null = null
  #runQueueBinding: OriginalNpcRunQueueBinding | null = null
  readonly profile = 'selected-source-npc17106-private-walk-v1' as const
  #options: AuthorityOriginalNpcMotionOptions | null
  #state: State
  #registry: ReadonlyMap<string, Entity> | null
  #lease: ReturnType<Manager['captureEntityAllocation']> | null
  #epoch: string
  #base: AuthorityEntity['base'] | null
  #offset: NonNullable<AuthorityEntity['base']['offset']> | null
  #offsetFields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined }[] = []
  #handle: ReturnType<AuthorityRuntimeReferences['handleFor']> | null
  #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #readDrafts = new WeakSet<ScriptTransactionDraft>()
  #readTokens = new Set<object>()
  #pending: Work | null = null
  #transitioning = false
  #registration: RegistrationBinding | null = null
  #registrationReservation: object | null = null
  #registrationTransitioning = false
  #retiredRegistrations = new WeakSet<object>()
  #restore: RestoreBinding | null = null
  #restoreReservation: object | null = null
  #restoreTransitioning = false
  #retiredRestores = new WeakSet<object>()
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
    this.#options = Object.freeze({ ...options })
    this.#registry = options.manager.entities
    this.#lease = allocation.call(options.manager, options.actor as unknown as Entity)
    this.#epoch = resourceEpoch(options.resources)
    this.#base = options.actor.base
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
    this.#handle = handleFor.call(options.references, options.actor)
    check(this.#handle, 'controlled source execution allocation required')
    this.#state = freeze({
      revision: 0,
      location: [options.actor.base.location.x, options.actor.base.location.y],
      locomotion: createOriginalLocomotionState(((options.content.sourceAid >>> 11) & 7) as OriginalDirection),
      runRequested: false,
      segmentCompleted: false,
      currentAid: options.content.sourceAid,
      native: false,
    })
    this.#baseLive()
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
    expected: AuthorityOriginalNpcMotionPlanningBindings,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcMotionPlanningState {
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
            actor: new WeakRef(o.actor),
            offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
            currentAid: state.currentAid,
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
          this.#runQueueBinding,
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
    cap: AuthorityOriginalNpcMotionPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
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
      this.#runQueueBinding,
    ]
    for (let index = 0; index < roots.length; index++)
      check(
        roots[index] === (state.roots[index] === null ? null : planningLive(state.roots[index]!)),
        'planning motion private prefix changed',
      )
    const installing = this.#planningInstall,
      installWork = installing?.work,
      actualInstall =
        phase === 'pre-motion' &&
        installWork !== undefined &&
        installWork === this.#pending &&
        installWork.phase === 'sealed' &&
        installWork.receiptApplied &&
        installWork.before === this.#state
    check(
      this.#planningEngine === planningLive(state.engine) &&
        this.#epoch === state.epoch &&
        (!this.#transitioning || actualInstall) &&
        !this.#registration &&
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
    planningAssertEngine.call(this.#planningEngine!, state.engineProof, draft, phase === 'outer-undo')
  }

  #installPlanningFence(work: Work): AuthorityOriginalNpcMotionPlanningInstallFence {
    const native = work.native,
      binding = this.#runBinding()
    check(
      native &&
        this.#transitioning &&
        !this.#planningInstall &&
        this.#pending === work &&
        work.phase === 'sealed' &&
        work.receiptApplied &&
        this.#state === work.before,
      'actual sealed native apply required for planning fence',
    )
    const fence = Object.freeze({}) as AuthorityOriginalNpcMotionPlanningInstallFence
    planningSet.call(planningInstallFences, fence, {
      owner: new WeakRef(this),
      work: new WeakRef(work),
      placement: work.placement ? new WeakRef(work.placement) : null,
      step: new WeakRef(native.step),
      draft: new WeakRef(native.draft),
      capsule: new WeakRef(binding.capsule),
      provider: new WeakRef(binding.provider),
      used: false,
    })
    this.#planningInstall = { fence, work }
    return fence
  }
  assertPlanningInstallFence(
    fence: AuthorityOriginalNpcMotionPlanningInstallFence,
    placement?: PreparedPartyPlacement,
  ): void {
    const state = planningGet.call(planningInstallFences, fence) as PlanningInstallFence | undefined,
      active = this.#planningInstall,
      work = active?.work,
      binding = this.#runBinding()
    check(
      state &&
        planningLive(state.owner) === this &&
        active?.fence === fence &&
        work &&
        planningLive(state.work) === work &&
        !state.used &&
        this.#transitioning &&
        this.#pending === work &&
        work.phase === 'sealed' &&
        work.receiptApplied &&
        this.#state === work.before &&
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
    binding.provider.planningInstall(binding.capsule, work.native.step, this, work.native.draft)
  }
  #closePlanningInstallFence(fence: AuthorityOriginalNpcMotionPlanningInstallFence): void {
    planningDelete.call(planningInstallFences, fence)
    if (this.#planningInstall?.fence === fence) this.#planningInstall = null
  }
  #releasePlanningStates(): void {
    planningEach.call(this.#planningCaps, (cap: object) =>
      releasePlanningState(cap as AuthorityOriginalNpcMotionPlanningState),
    )
  }
  #scope(): AuthorityOriginalNpcMotionOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #motionWord(s: OriginalLocomotionState): number {
    const base = this.#scope().content.sourceAid & ~((31 << 6) | (7 << 11) | (31 << 14))
    return (
      (base | ((s.mode === 'walk' ? 1 : s.mode === 'run' ? 6 : 0) << 6) | (s.direction << 11) | (s.frame << 14)) >>> 0
    )
  }
  #resourceProfile() {
    return this.#scope().content.prototypeId === 17106 ? 'original-npc84-64' : 'original-npc85-71'
  }
  /** Cold same-allocation word for canonical AID enrollment, not a caller word. */
  initialCurrentAid(actor: AuthorityEntity): number {
    const o = this.#baseLive(),
      s = this.#state
    check(
      actor === o.actor && s.revision === 0 && s.currentAid === o.content.sourceAid,
      'initial genuine motion word required',
    )
    this.#idle(s)
    return o.content.sourceAid
  }
  /** Private identity pairing for a genuine downstream host. This reads no
   * stats, current word, mutable snapshot or provider during derived phases. */
  assertBindings(
    expected: Pick<
      AuthorityOriginalNpcMotionOptions,
      'manager' | 'map' | 'player' | 'actor' | 'scripts' | 'resources' | 'references'
    > & { readonly inputs?: AuthorityOriginalNpcMotionInputs },
  ): void {
    const o = this.#scope()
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
  #baseLive(
    expectedRegistry = this.#registry,
    expectedEpoch = this.#epoch,
    expectedHandle = this.#handle,
  ): AuthorityOriginalNpcMotionOptions {
    const o = this.#scope(),
      registry = expectedRegistry,
      lease = this.#lease,
      base = this.#base,
      offset = this.#offset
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
  /** Trusted one-use private-World setup only. Frozen shape is not Source
   * authority: the genuine World independently authenticates the Queue capsule
   * brand and retained exact tuple before every Source native entry/finalizer. */
  bindRunQueue(
    queue: AuthorityOriginalNpcRunQueue,
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this.#scope()
    check(
      !this.#runQueueBinding &&
        !this.#pending &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning &&
        !this.#transitioning &&
        this.#readTokens.size === 0,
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
    this.#runQueueBinding = Object.freeze({ queue, capsule, provider })
  }
  /** Identity only: World separately invokes the genuine Queue capsule reader. */
  assertRunQueueBindings(
    queue: AuthorityOriginalNpcRunQueue,
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this.#scope()
    const bound = this.#runQueueBinding
    check(
      bound && bound.queue === queue && bound.capsule === capsule && bound.provider === provider,
      'native Queue binding belongs to another private World tuple',
    )
  }
  #runBinding(): OriginalNpcRunQueueBinding {
    this.#scope()
    check(this.#runQueueBinding, 'native Queue provider has not been bound by the private World')
    return this.#runQueueBinding
  }
  #assertNativeStep(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
    phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
  ): void {
    const b = this.#runBinding()
    b.provider.assertStep(b.capsule, step, this, draft, opcode, phase)
  }
  #readNativeStep(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
  ): AuthorityOriginalNpcRunStepView {
    const b = this.#runBinding()
    return b.provider.readStep(b.capsule, step, this, draft, opcode)
  }
  #nativeAdjacent(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
    direction: number,
  ): OriginalRunNativePoint | null {
    const b = this.#runBinding()
    return b.provider.adjacent(b.capsule, step, this, draft, location, direction)
  }
  #nativeEffort(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    cost: number,
    kind: 'begin' | 'center' | 'crossing',
  ): 1 {
    const b = this.#runBinding()
    return b.provider.effort(b.capsule, step, this, draft, cost, kind)
  }
  #nativeCenter(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    location: OriginalRunNativePoint,
  ): Readonly<{ trapped: boolean; slipped: boolean }> {
    const b = this.#runBinding()
    return b.provider.center(b.capsule, step, this, draft, location)
  }
  #nativeFootstep(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): void {
    const b = this.#runBinding()
    b.provider.footstep(b.capsule, step, this, draft)
  }
  #nativeSlip(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): void {
    const b = this.#runBinding()
    b.provider.slip(b.capsule, step, this, draft)
  }
  #profile(reading: AuthorityOriginalNpcMotionInputReading): OriginalLocomotionProfile {
    const o = this.#scope()
    return validateOriginalLocomotionProfile({
      semantics: 'reviewed-ordinary-critter-v1',
      bodyType: reading.bodyType,
      speed: reading.speed,
      clips: { walk: readOriginalNpcMotionClip(o.content, 'walk'), run: readOriginalNpcMotionClip(o.content, 'run') },
    })
  }
  #inputs(
    draft?: ScriptTransactionDraft,
    itemFlagsDraft?: ScriptTransactionDraft,
  ): AuthorityOriginalNpcMotionInputReading {
    const o = this.#baseLive(),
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
    this.#baseLive()
    return reading
  }
  #at(state: State): void {
    const o = this.#baseLive()
    check(
      o.actor.base.location.x === state.location[0] && o.actor.base.location.y === state.location[1],
      'accepted physical location changed',
    )
  }
  #review(work: Work, phase: 'preparing' | 'sealed' | 'applied', input = false): void {
    check(
      this.#pending === work &&
        work.phase === phase &&
        this.#state === (phase === 'applied' ? work.after : work.before),
      'motion prefix was superseded',
    )
    const state = phase === 'applied' ? work.after : work.before
    if (!state.native)
      check((state.locomotion.mode === 'run') === state.runRequested, 'accepted Run request/gait changed')
    if (state.locomotion.mode !== null)
      check(state.currentAid === this.#motionWord(state.locomotion), 'active native frame/current word differ')
    check(((state.currentAid >>> 11) & 7) === state.locomotion.direction, 'native word/kinematic direction differ')
    if (work.native) {
      check(
        work.nativeSteps?.length && work.nativeSteps.at(-1)?.step === work.native.step,
        'native Motion history lost its latest step',
      )
      for (const native of work.nativeSteps)
        this.#assertNativeStep(native.step, native.draft, native.opcode, phase === 'preparing' ? 'live' : phase)
    }
    this.#at(state)
    if (input) {
      const reading = this.#inputs(undefined, work.native?.draft)
      check(sameInputs(reading, work.reading), 'motion inputs changed before common commit')
    }
    if (work.rotation && work.afterWord !== work.beforeWord)
      assertOriginalNpcMotionRotationWord(this.#scope().content, work.afterWord)
    if (phase === 'sealed') {
      work.placement?.preflightApply()
      if (!work.native && !same(work.before.location, work.after.location))
        check(this.#crossingAllowed(work, work.before.location, work.after.location), 'current crossing became blocked')
    }
  }
  /** Pure host offset dispatcher used by Ground/Lights inside common apply.
   * It does not recurse through ordinary Aid/Inputs stat snapshots. */
  sourceOffset(actor: AuthorityEntity): OriginalPoint | null {
    const o = this.#scope()
    if (actor !== o.actor) return null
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
    const work = this.#registration,
      ownerPhase = work?.phase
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
        work.phase === ownerPhase &&
          this.#registration === work &&
          this.#options === work.options &&
          this.#state === work.state &&
          this.#lease === work.lease &&
          this.#handle === work.handle,
        'motion registration offset changed during review',
      )
    return this.#state.locomotion.screenOffset
  }
  /** Pure derived-phase read: the same exact generation/phase rules as offset.
   * Ordinary input queries use readCurrentAid; this never invokes Resources. */
  peekCurrentAid(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    expectedGeneration?: AuthorityOriginalSourceRestoreGeneration,
  ): number | null {
    if (actor !== this.#scope().actor) return null
    if (expectedGeneration)
      check(
        this.#restore?.generation === expectedGeneration || this.#registration?.generation === expectedGeneration,
        'NPC word requires the same genuine source generation',
      )
    const state = this.#state,
      offset = sourceOffsetReader.call(this, actor),
      current = this.#word(draft)
    check(offset !== null && this.#state === state, 'NPC word state changed during pure read')
    return current
  }
  /** Fresh actor/input read plus a genuine draft lifetime receipt. */
  readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number | null {
    const o = this.#scope()
    if (actor !== o.actor) return null
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#registration &&
        !this.#registrationReservation &&
        !this.#registrationTransitioning,
      'NPC binding reserves ordinary word reads',
    )
    if (!draft) return this.sourceCurrentAid(actor)
    assertDraft.call(o.scripts.engine, draft)
    this.#inputs(draft)
    if (!this.#readDrafts.has(draft)) {
      this.#readDrafts.add(draft)
      const token = Object.freeze({}),
        owner = new WeakRef(this),
        registry = this.#registry,
        epoch = this.#epoch,
        handle = this.#handle
      this.#readTokens.add(token)
      let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
      const review = () => {
          const value = owner.deref()
          check(value && phase !== 'closed' && value.#readTokens.has(token), 'NPC word read expired')
          value.#baseLive(registry, epoch, handle)
        },
        close = () => {
          const value = owner.deref()
          if (value) value.#readTokens.delete(token)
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
    return this.peekCurrentAid(actor, draft)
  }
  #word(draft?: ScriptTransactionDraft): number {
    const o = this.#baseLive()
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const work = draft ? this.#drafts.get(draft) : undefined
    if (work) {
      check(
        this.#pending === work &&
          (work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied') &&
          this.#state === (work.phase === 'applied' ? work.after : work.before),
        'motion word prefix expired',
      )
      return work.afterWord
    }
    return this.#state.currentAid
  }
  #projection(): { state: State; reading: AuthorityOriginalNpcMotionInputReading } {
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
        reading = this.#inputs()
      this.#at(state)
      check(this.#state === state && this.#word() === state.currentAid, 'motion state and genuine NPC word differ')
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
    if (actor !== o.actor) return null
    const { state } = this.#projection(),
      current = this.#word()
    check(this.#state === state && current === state.currentAid, 'motion word changed during ordinary source query')
    return current
  }
  snapshot(): OriginalNpcMotionSnapshot {
    const { state } = this.#projection(),
      { native: _native, ...facts } = structuredClone(state)
    return Object.freeze({ profile: this.profile, ...facts })
  }
  #idle(state: State, standing = true): void {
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
        (state.currentAid & ~0x3800) >>> 0 === (this.#scope().content.sourceAid & ~0x3800) >>> 0,
        'idle checkpoint requires captured Standing/frame0',
      )
  }
  idleCheckpointSnapshot(): OriginalNpcMotionIdleCheckpoint {
    const { state } = this.#projection(),
      o = this.#scope()
    this.#idle(state)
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
    check(this.#state === state && this.#word() === state.currentAid, 'idle checkpoint changed during capture')
    return image
  }
  /** Full physical image only while the actual private Queue capsule is
   * retained. No step token, native process, action accounting or key is minted. */
  queuedCheckpointSnapshot(): OriginalNpcMotionQueuedCheckpoint {
    this.#runBinding()
    const { state, reading } = this.#projection(),
      o = this.#scope()
    this.#queuedState(state)
    const image = readOriginalNpcMotionQueuedCheckpoint({
      version: 1,
      profile: 'selected-source-npc17106-queued-motion-checkpoint-v1',
      contentIdentity: o.content.identity,
      mapId: o.map.id,
      sourcePath: o.content.sourcePath,
      ...state,
    })
    const closing = this.#inputs()
    check(sameInputs(reading, closing), 'queued motion inputs changed during capture')
    this.#baseLive()
    this.#runBinding()
    check(this.#state === state && this.#word() === state.currentAid, 'queued motion checkpoint changed during capture')
    return image
  }
  #queuedState(state: State): void {
    const o = this.#scope()
    assertOriginalNpcMotionRotationWord(o.content, state.currentAid)
    check(
      ((state.currentAid >>> 11) & 7) === state.locomotion.direction,
      'queued motion current word/kinematic direction differs',
    )
    if (state.locomotion.mode !== null)
      check(state.currentAid === this.#motionWord(state.locomotion), 'queued motion active frame/current word differs')
  }
  sourcePose(): OriginalSourcePose {
    const { state, reading } = this.#projection()
    const profile = this.#profile(reading),
      pose = originalLocomotionPose(state.locomotion, clock.call(this.#scope().scripts.engine), profile)
    if (state.locomotion.mode !== null) {
      check(state.currentAid === this.#motionWord(state.locomotion), 'active pose/current word differ')
      return pose
    }
    const animation = (state.currentAid >>> 6) & 31
    if (animation === 0) return pose
    check(animation === 1 || animation === 6, 'inactive native visual gait required')
    assertOriginalNpcMotionRotationWord(this.#scope().content, state.currentAid)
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
  #work(draft: ScriptTransactionDraft): Work {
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
    check(this.#state.revision < Number.MAX_SAFE_INTEGER, 'motion revision exhausted')
    check(
      !hasTravel.call(o.scripts.engine, draft, o.actor.sourcePath),
      'pending travel must cancel through its host before motion',
    )
    const pose = draft.stationaryObjectPose(o.actor.sourcePath)
    check(pose.mapId === o.map.id && same(pose.location, this.#state.location), 'motion draft pose differs')
    const work: Work = {
      before: this.#state,
      after: this.#state,
      reading: null as unknown as AuthorityOriginalNpcMotionInputReading,
      beforeWord: this.#state.currentAid,
      afterWord: this.#state.currentAid,
      clock: draft.gameClockMs(),
      phase: 'preparing',
      receiptApplied: false,
    }
    // Reserve before callback-bearing instantaneous inputs. A provider cannot
    // prepare another frame or replace the prefix we are about to consume.
    this.#pending = work
    this.#drafts.set(draft, work)
    try {
      const reading = this.#inputs(draft)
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
  #stage<T>(draft: ScriptTransactionDraft, action: (work: Work) => T, native = false): T {
    check(!this.#runQueueBinding || native, 'bound native Queue owns NPC motion operations')
    check(!this.#transitioning, 'motion operation is nonreentrant')
    this.#transitioning = true
    try {
      assertDraft.call(this.#scope().scripts.engine, draft)
      return draft.guard(() => action(this.#work(draft)))
    } finally {
      this.#transitioning = false
    }
  }
  /** Trusted SourceWorld plumbing, not a ScriptGame/native-mode grant. The
   * genuine World endpoint owns explicit realtime mode0 and wraps every common
   * phase. A retarget may retain a genuine completed segment's gait/frame,
   * deadline and offset. A segment still in flight cannot be reinterpreted as
   * this goal35 boundary. The caller owns the raw30 continuation, which the
   * ordinary native animation queue scales to240 game milliseconds. */
  stageRotationStep(requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
    return this.#rotate(requested, draft, false)
  }
  /** Distinct42C650 cleanup: exact target, native1 also when already equal.
   * This preserves the current word's animation/frame and accepted offset.
   * Root42B090's Standing/frame0/offset0 cleanup is a different operation. */
  stageRotationCleanup(requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
    return this.#rotate(requested, draft, true)
  }
  #rotate(requested: number, draft: ScriptTransactionDraft, cleanup: boolean): OriginalNpcMotionRotationResult {
    return this.#stage(draft, work => {
      const before = work.before,
        motion = before.locomotion
      if (motion.mode === null) this.#idle(before, false)
      else
        check(
          before.segmentCompleted && !motion.awaitingCenter && motion.segmentTarget === null,
          'rotation requires centered idle or genuine target-center completion',
        )
      work.rotation = true
      const plan = planOriginalActorRotation(motion.direction, requested, cleanup ? 'cleanup' : 'ordinary')
      if (plan.next === null) {
        this.#review(work, 'preparing')
        return Object.freeze({ status: 'at-target', nativeReturn: plan.nativeReturn, currentAid: work.beforeWord })
      }
      const selected = ((work.beforeWord & ~0x3800) | (plan.next << 11)) >>> 0
      assertOriginalNpcMotionRotationWord(this.#scope().content, selected)
      const locomotion = Object.freeze({ ...motion, direction: plan.next as OriginalDirection })
      work.after = freeze({ ...work.before, revision: work.before.revision + 1, locomotion, currentAid: selected })
      work.afterWord = selected
      if (locomotion.mode !== null)
        check(this.#motionWord(locomotion) === selected, 'rotation must preserve every nonrotation word bit')
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return Object.freeze({ status: 'written', nativeReturn: plan.nativeReturn, currentAid: selected })
    })
  }
  hasRotationDraftOperations(draft: ScriptTransactionDraft): boolean {
    const work = this.#drafts.get(draft)
    if (!work) return false
    this.#review(work, 'preparing')
    return work.rotation === true
  }
  /** Passive Source-finalizer observation; the actual World must reject any
   * native work when no exact privately owned Queue/capsule is installed. */
  hasNativeRunDraftOperations(draft: ScriptTransactionDraft): boolean {
    const work = this.#drafts.get(draft)
    if (!work) return false
    check(
      this.#pending === work && (work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied'),
      'native Motion draft prefix was superseded',
    )
    return work.native !== undefined
  }

  stageBeginSegment(target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false): boolean {
    return this.#stage(draft, work => {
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
          this.#profile(work.reading),
          target,
        )
      work.after = freeze({
        ...work.before,
        revision: work.before.revision + 1,
        locomotion,
        runRequested: selection.runRequested,
        segmentCompleted: false,
        currentAid: this.#motionWord(locomotion),
        native: false,
      })
      work.afterWord = this.#motionWord(locomotion)
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return true
    })
  }
  /** Host route cancellation/blocking interrupts conscious active Walk/Run.
   * Unlike normal finish, stop keeps the last ACCEPTED source offset. The
   * deadline and old segment are retired atomically with Stand/frame0; neither
   * future clock reads nor a stale route can advance the interrupted phase. */
  stageInterrupt(draft: ScriptTransactionDraft): boolean {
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
        currentAid: this.#motionWord(locomotion),
        native: false,
      })
      work.afterWord = this.#motionWord(locomotion)
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return true
    })
  }
  /** Native straight continuation retains frame/deadline/overshoot. A turn
   * is allowed only after the previous segment's actual center callback. */
  stageContinueSegment(target: OriginalPoint, draft: ScriptTransactionDraft): boolean {
    return this.#stage(draft, work => {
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
          this.#profile(work.reading),
          target,
        )
      work.after = freeze({
        ...work.before,
        revision: work.before.revision + 1,
        locomotion,
        segmentCompleted: false,
        currentAid: this.#motionWord(locomotion),
        native: false,
      })
      work.afterWord = this.#motionWord(locomotion)
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return true
    })
  }
  #crossingAllowed(work: Work, from: OriginalPoint, to: OriginalPoint): boolean {
    const o = this.#baseLive(),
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
  stageFrame(draft: ScriptTransactionDraft): OriginalNpcMotionFrameResult {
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
      !hasTravel.call(o.scripts.engine, draft, o.actor.sourcePath),
      'pending travel must cancel through its host before motion',
    )
    const state = this.#state,
      now = draft.gameClockMs()
    if (
      state.locomotion.mode === null ||
      state.locomotion.segmentTarget === null ||
      state.locomotion.dueGameMs! > now
    ) {
      // No frame operation means no motion receipt or world/population rebuild.
      // This is a fresh pure generation/current-word review, not graph caching.
      check(this.#word(draft) === state.currentAid, 'motion state and genuine NPC word differ')
      return Object.freeze({
        status: state.locomotion.mode === null || state.locomotion.segmentTarget === null ? 'idle' : 'not-due',
        crossings: 0,
        segmentCompleted: state.segmentCompleted,
      })
    }
    return this.#stage(draft, work => {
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
        currentAid: this.#motionWord(result.state),
        native: false,
      })
      work.afterWord = this.#motionWord(result.state)
      check(result.state.mode === 'walk' || result.state.mode === 'run', 'advanced frame requires genuine active gait')
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return Object.freeze({
        status: 'advanced' as const,
        crossings: result.transitions.length,
        segmentCompleted: result.segmentCompleted,
      })
    })
  }
  stageFinishSegment(draft: ScriptTransactionDraft): boolean {
    return this.#stage(draft, work => {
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
        currentAid: this.#motionWord(locomotion),
        native: false,
      })
      work.afterWord = this.#motionWord(locomotion)
      invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      this.#review(work, 'preparing')
      return true
    })
  }
  /** This method has no raw-path or raw-word overload. The private genuine
   * Queue mints the step only when its closed callback is actually reached. */
  stageNativeRunBegin(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, '0042E9B0', (work, view) => {
      let slotFlags = view.slotFlags >>> 0
      if (slotFlags & 0x100) return this.#nativeResult(work, view, 0)
      if (slotFlags & 0x20) {
        check(work.before.locomotion.mode !== null, 'native begun slot lost its physical phase')
        const locomotion = { ...work.before.locomotion, dueGameMs: this.#nativeDue(view, 1) }
        this.#nativeAfter(work, work.before.location, locomotion, work.beforeWord, Boolean(slotFlags & 0x40))
        return this.#nativeResult(work, view, 1, { slotFlags: (slotFlags | 0x10) >>> 0 })
      }
      if (view.spellFlags & 0x10000) return this.#nativeResult(work, view, 0)
      // Genuine Inputs freshly proves conscious, positiveFT and empty Critter
      // flags. Other source profiles must not silently enter this branch.
      const originalWord = work.beforeWord,
        animation = (originalWord >>> 6) & 31,
        gait = view.depth > 0 && Boolean(slotFlags & 0x40) ? 'run' : 'walk',
        profile = this.#profile(work.reading),
        rotation = this.#nativeDirection(view.path.directions, 0)
      check(
        this.#nativeEffort(step, draft, gait === 'run' ? 1 : 2, 'begin') === 1,
        'native realtime begin effort refused',
      )
      let selected =
        ((originalWord & ~((31 << 6) | (7 << 11))) | ((gait === 'run' ? 6 : 1) << 6) | (rotation << 11)) >>> 0
      if (animation !== (gait === 'run' ? 6 : 1)) selected = (selected & ~(31 << 14)) >>> 0
      assertOriginalNpcMotionRotationWord(this.#scope().content, selected)
      const location = this.#nativePoint(work.before.location),
        next = this.#nativeAdjacent(step, draft, location, rotation)
      if (next === null) {
        // Native has already installed the word when adjacency fails. There is
        // no accepted physical batch/deadline yet; root cleanup remains next.
        this.#nativeAfter(
          work,
          work.before.location,
          createOriginalLocomotionState(rotation, work.before.locomotion.screenOffset),
          selected,
          false,
        )
        return this.#nativeResult(work, view, 0, { originalWord })
      }
      check((slotFlags & 0x400) === 0, 'native400 next-tile interrupt requires its closed Queue continuation')
      const interval = originalLocomotionFrameDurationMs(profile, gait) * (view.spellFlags & 0x80000 ? 2 : 1),
        locomotion: OriginalLocomotionState = {
          version: 1,
          mode: gait,
          direction: rotation,
          frame: (selected >>> 14) & 31,
          dueGameMs: this.#nativeDue(view, 1),
          screenOffset: work.before.locomotion.screenOffset,
          awaitingCenter: false,
          segmentTarget: this.#nativeSource(next),
        }
      this.#nativeAfter(work, work.before.location, locomotion, selected, Boolean(slotFlags & 0x40))
      return this.#nativeResult(work, view, 1, {
        slotFlags: (slotFlags | 0x30) >>> 0,
        pathFlags: (view.path.flags & ~3) >>> 0,
        pathIndex: 0,
        extraTarget: rotation % 2 === 0 ? next : null,
        frameIntervalMs: interval,
        originalWord,
      })
    })
  }
  /** Exact ordinary4305D0 batch callback: frame, center/cursor, internal turn
   * and original-animation restoration all belong to ONE physical Work. */
  stageNativeRunUpdate(step: AuthorityOriginalNpcRunStep, draft: ScriptTransactionDraft): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, '004305D0', (work, view) => {
      let slotFlags = (view.slotFlags | 0x100000) >>> 0,
        pathFlags = view.path.flags >>> 0,
        pathIndex = view.path.index,
        extraTarget = view.extraTarget,
        interval = view.frameIntervalMs,
        localWord = work.beforeWord
      const before = work.before,
        motion = before.locomotion,
        animation = (localWord >>> 6) & 31
      if (animation === 0) return this.#nativeResult(work, view, 0, { slotFlags })
      check(animation === 1 || animation === 6, 'native move requires byte-backed ordinary Walk/Run')
      check(
        motion.mode !== null &&
          motion.frame === ((before.currentAid >>> 14) & 31) &&
          Boolean(pathFlags & 2) === motion.awaitingCenter,
        'native queue cursor/word/physical phase differ',
      )
      const direction = this.#nativeDirection(view.path.directions, pathIndex),
        profile = this.#profile(work.reading),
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
        this.#nativeEffect(work, 'footstep', location, currentAid, offset, () => this.#nativeFootstep(step, draft))
      if (awaiting) {
        if (originalLocomotionReachedCenter({ direction, screenOffset: offset })) {
          pathFlags = (pathFlags & ~2) >>> 0
          awaiting = false
          if (extraTarget === null || same(location, this.#nativeSource(extraTarget))) {
            pathIndex++
            // Native reads padding direction BEFORE count/end test.
            const nextDirection = this.#nativeDirection(view.path.directions, pathIndex)
            if (nextDirection % 2 === 0) {
              extraTarget = this.#nativeAdjacent(step, draft, this.#nativePoint(location), nextDirection)
              if (extraTarget === null) pathIndex = view.path.count + 1
            } else extraTarget = null
            // Native zeros only a STACK copy of Y here. Actual postframe
            // overshoot is retained unless end/turn calls430490 below.
            const center = this.#nativeEffect(work, 'center', location, currentAid, frameOffset, () =>
              this.#nativeCenter(step, draft, this.#nativePoint(location)),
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
              this.#nativeAfter(
                work,
                location,
                createOriginalLocomotionState(((currentAid >>> 11) & 7) as OriginalDirection),
                currentAid,
                false,
              )
              if (center.slipped)
                this.#nativeEffect(work, 'slip', location, currentAid, [0, 0], () => this.#nativeSlip(step, draft))
              return this.#nativeResult(work, view, nativeReturn, { slotFlags, pathFlags, pathIndex, extraTarget })
            }
            if (nextDirection !== direction) {
              offset = [0, 0]
              currentAid = ((localWord & ~0x3800) | (nextDirection << 11)) >>> 0
              assertOriginalNpcMotionRotationWord(this.#scope().content, currentAid)
            }
            slotFlags = (slotFlags & ~0x10) >>> 0
            check(
              this.#nativeEffort(step, draft, view.depth > 0 && slotFlags & 0x40 ? 1 : 2, 'center') === 1,
              'native realtime center effort refused',
            )
            target = this.#nativeSegmentTarget(location, nextDirection)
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
            this.#nativeEffort(step, draft, view.depth > 0 && slotFlags & 0x40 ? 1 : 2, 'crossing') === 1,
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
          dueGameMs: this.#nativeDue(view, interval),
          screenOffset: offset,
          awaitingCenter: awaiting,
          segmentTarget: target ?? this.#nativeSegmentTarget(location, ((currentAid >>> 11) & 7) as OriginalDirection),
        }
      this.#nativeAfter(work, location, locomotion, currentAid, Boolean(slotFlags & 0x40))
      return this.#nativeResult(work, view, nativeReturn, {
        slotFlags,
        pathFlags,
        pathIndex,
        extraTarget,
        frameIntervalMs: interval,
      })
    })
  }
  /**430F20 deliberately discards its composed Stand. It NEVER installs it. */
  stageNativeRunMoveCleanup(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
  ): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, '00430F20', (work, view) => {
      if (view.slotFlags & 0x8000) return this.#nativeResult(work, view, 0)
      // Compose/validate the discarded word without changing currentAid.
      assertOriginalNpcMotionRotationWord(this.#scope().content, (work.afterWord & ~((31 << 6) | (31 << 14))) >>> 0)
      const pathFlags =
        view.path.ownerDepth === view.depth || view.path.ownerDepth === view.depth - 1
          ? (view.path.flags | 1) >>> 0
          : view.path.flags
      return this.#nativeResult(work, view, 1, { pathFlags })
    })
  }
  /**42B090 cleanup operates on the actual accepted offset, even midflight.
   * It installs Stand/frame0/offset0 at CURRENT LOCATION, never target snap. */
  stageNativeRunRootCleanup(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
  ): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, '0042B090', (work, view) => {
      if (view.slotFlags & 0x8000) return this.#nativeResult(work, view, 0)
      const selected = (work.afterWord & ~((31 << 6) | (31 << 14))) >>> 0
      assertOriginalNpcMotionRotationWord(this.#scope().content, selected)
      this.#nativeAfter(
        work,
        work.after.location,
        createOriginalLocomotionState(((selected >>> 11) & 7) as OriginalDirection),
        selected,
        false,
      )
      return this.#nativeResult(work, view, 1)
    })
  }
  /**42BD40 for the genuine Queue16:1 opcode grant. That frozen row supplies
   * literal animation0; inherited frame.opaque7 is not its argument. Preserve
   * LOCATION/accepted offset/rotation and retire only derived locomotion. */
  stageNativePickupFinish(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
  ): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, '0042BD40', (work, view) => {
      check(
        view.frame.goal === 16 && view.process.origin === 'event' && view.process.phase === 'callback',
        'pickup final ART requires the actual goal16 event callback',
      )
      const selected = (work.beforeWord & ~((31 << 6) | (31 << 14))) >>> 0
      assertOriginalNpcMotionRotationWord(this.#scope().content, selected)
      this.#nativeAfter(work, work.before.location, stopOriginalLocomotion(work.before.locomotion), selected, false)
      // #nativeAfter invalidates changed words; 43EB30 still invalidates once
      // when the installed Standing word equals the previous word.
      if (selected === work.beforeWord) invalidateWord.call(this.#scope().lights, this.#scope().actor, draft)
      const timing = readOriginalNpcMotionStandingTiming(this.#scope().content, selected)
      return this.#nativeResult(work, view, 1, { word: selected, frameIntervalMs: timing.frameIntervalMs })
    })
  }
  /** Queue-only35 rotation preserves any already accepted offset/gait/frame.
   * Standalone SourceWorld rotation endpoints keep their narrower admission. */
  stageNativeRunRotation(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    cleanup: boolean,
  ): OriginalNpcMotionRunResult {
    return this.#nativeStage(step, draft, cleanup ? '0042C650' : '0042C440', (work, view) => {
      if (view.spellFlags & 0x10000) return this.#nativeResult(work, view, 0)
      const requested = view.frame.rotation
      check(Number.isInteger(requested) && requested! >= 0 && requested! <= 7, 'native rotation target required')
      const before = work.after,
        plan = planOriginalActorRotation((before.currentAid >>> 11) & 7, requested!, cleanup ? 'cleanup' : 'ordinary')
      if (plan.next === null) return this.#nativeResult(work, view, plan.nativeReturn)
      const selected = ((before.currentAid & ~0x3800) | (plan.next << 11)) >>> 0
      assertOriginalNpcMotionRotationWord(this.#scope().content, selected)
      const locomotion = { ...before.locomotion, direction: plan.next as OriginalDirection }
      this.#nativeAfter(work, before.location, locomotion, selected, before.runRequested)
      return this.#nativeResult(work, view, plan.nativeReturn, { word: selected })
    })
  }
  /** Captured intrinsic for the Queue's concrete effect functions. An arbitrary
   * location/word tuple does not create this claim: only the actual current
   * private Work can expose it synchronously at its reached native call point. */
  readNativeRunEffect(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    kind: OriginalNpcRunMotionEffectKind,
  ): OriginalNpcRunMotionEffect {
    const work = this.#drafts.get(draft),
      binding = work?.native
    check(
      work &&
        this.#pending === work &&
        work.phase === 'preparing' &&
        binding?.step === step &&
        binding.draft === draft &&
        binding.opcode === '004305D0' &&
        binding.effect?.kind === kind,
      'native physical effect was not reached by this Work',
    )
    assertDraft.call(this.#scope().scripts.engine, draft)
    this.#assertNativeStep(step, draft, binding.opcode, 'live')
    return binding.effect
  }
  #nativeEffect<T>(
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
      location: this.#nativePoint(location),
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
        work.native === binding && binding.effect === effect && this.#pending === work && work.phase === 'preparing',
        'native effect changed its physical Work',
      )
      return result
    } finally {
      if (binding.effect === effect) binding.effect = undefined
    }
  }
  #nativeStage(
    step: AuthorityOriginalNpcRunStep,
    draft: ScriptTransactionDraft,
    opcode: AuthorityOriginalNpcRunOpcode,
    action: (work: Work, view: AuthorityOriginalNpcRunStepView) => OriginalNpcMotionRunResult,
  ): OriginalNpcMotionRunResult {
    check(!this.#transitioning, 'motion operation is nonreentrant')
    this.#transitioning = true
    try {
      assertDraft.call(this.#scope().scripts.engine, draft)
      return draft.guard(() => {
        const view = this.#readNativeStep(step, draft, opcode),
          old = this.#drafts.get(draft)
        check(
          Number.isInteger(view.spellFlags) && view.spellFlags >= 0 && view.spellFlags <= 0xffffffff,
          'genuine current spellFlags word required',
        )
        if (old) {
          check(
            view.cleanupChain !== null &&
              old.cleanupChain === view.cleanupChain &&
              this.#pending === old &&
              old.phase === 'preparing' &&
              old.native &&
              old.nativeSteps &&
              old.nativeSteps.length < 8 &&
              view.process.origin === 'external' &&
              view.process.phase === 'reverse-cleanup' &&
              ['00430F20', '0042B090', '0042C650'].includes(opcode),
            'only the same genuine reverse-cleanup chain may reuse Motion Work',
          )
          this.#review(old, 'preparing')
        }
        const work = old ?? this.#work(draft)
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
        this.#review(work, 'preparing')
        return result
      })
    } finally {
      this.#transitioning = false
    }
  }
  #nativeAfter(
    work: Work,
    location: OriginalPoint,
    locomotion: OriginalLocomotionState,
    currentAid: number,
    runRequested: boolean,
  ): void {
    assertOriginalNpcMotionRotationWord(this.#scope().content, currentAid)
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
    if (currentAid !== previousWord) invalidateWord.call(this.#scope().lights, this.#scope().actor, work.native!.draft)
  }
  #nativeResult(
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
  #nativeDirection(buffer: readonly number[], index: number): OriginalDirection {
    const value = buffer[index]
    check(
      Number.isInteger(index) && index >= 0 && Number.isInteger(value) && value! >= 0 && value! <= 7,
      'actual retained native direction byte required',
    )
    return value as OriginalDirection
  }
  #nativePoint(point: OriginalPoint): OriginalRunNativePoint {
    return Object.freeze({ low: point[1], high: point[0] })
  }
  #nativeSource(point: OriginalRunNativePoint): OriginalPoint {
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
  #nativeSegmentTarget(location: OriginalPoint, direction: OriginalDirection): OriginalPoint {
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
  #nativeDue(view: AuthorityOriginalNpcRunStepView, rawDelay: number): number {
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
    this.#baseLive()
    const work = this.#drafts.get(draft)
    if (!work) return false
    this.#review(work, 'preparing')
    return true
  }
  #movements(work: Work): readonly AuthoritySpatialMove[] {
    const o = this.#scope()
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
  #lightOperations(work: Work): readonly ObjectLightPopulationOperation[] {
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
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcMotion | undefined {
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    this.#review(work, 'preparing')
    const o = this.#scope()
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
    const owner = new WeakRef(this),
      step = (operation: ReceiptOperation) => {
        const value = owner.deref()
        check(value, 'motion owner expired')
        value.#world(work, operation)
      }
    return Object.freeze({
      rollbackBarrier: true,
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
    work.phase = phase
    work.placement = undefined
    work.native = undefined
    work.nativeSteps = undefined
    work.cleanupChain = undefined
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
          if (work.native) {
            const fence = this.#installPlanningFence(work)
            try {
              if (work.placement) applyPartyPlacementWithOriginalNpcPlanningFence(work.placement, fence)
              else assertMotionPlanningInstallFence.call(this, fence)
            } finally {
              this.#closePlanningInstallFence(fence)
            }
          } else work.placement?.apply()
          this.#state = work.after
          work.phase = 'applied'
        }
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
        check(work.phase === 'sealed' || work.phase === 'applied', 'motion undo is terminal')
        if (work.phase === 'applied') {
          this.#review(work, 'applied')
          work.placement?.rollback()
          this.#state = work.before
        }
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
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      this.#readTokens.size === 0 &&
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
      check(
        reading.mode === 'registration' &&
          reading.beforeRegistry === registry &&
          reading.beforeResourceEpoch === this.#epoch &&
          reading.resourceEpoch === this.#epoch,
        'motion requires a same-epoch current-registry registration',
      )
      this.#baseLive()
      check(this.#word() === state.currentAid, 'motion registration current word differs')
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
            work.options.actor.base.location.x === work.state.location[0] &&
              work.options.actor.base.location.y === work.state.location[1],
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
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    image: unknown,
  ): PreparedAuthorityOriginalSourceBinding {
    return this.#prepareMotionRestore(generation, target, image)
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
    this.#runBinding()
    return this.#prepareMotionRestore(generation, target, image, checkpointPoint(location))
  }
  #prepareMotionRestore(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    image: unknown,
    queuedLocation?: OriginalPoint,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      this.#readTokens.size === 0 &&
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
      if (queuedLocation) {
        this.#runBinding()
        this.#queuedState(before)
      } else this.#idle(before)
      this.#at(before)
      check(
        this.#word() === (queuedLocation ? before.currentAid : this.#motionWord(before.locomotion)),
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
          reading.beforeResourceEpoch === this.#epoch &&
          reading.resourceEpoch !== reading.beforeResourceEpoch,
        'motion restore requires the genuine NEW Resource epoch',
      )
      const resources = readAuthorityResourceActor(o.resources, o.actor, undefined, reading.preparedResources)
      check(
        resources.profile === this.#resourceProfile() && resources.life === 'conscious' && resources.fatiguePoints > 0,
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
      if (queued) this.#queuedState(after)
      else this.#idle(after)
      this.#at(before)
      check(
        this.#word() === (queuedLocation ? before.currentAid : this.#motionWord(before.locomotion)) &&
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
        options: o,
        beforeRegistry: registry,
        afterRegistry: reading.registry as ReadonlyMap<string, Entity>,
        before,
        after,
        beforeEpoch: this.#epoch,
        afterEpoch: reading.resourceEpoch,
        lease,
        beforeHandle,
        afterHandle,
        queued: queuedLocation !== undefined,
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
            work.options.actor,
            undefined,
            phase === 'before' || phase === 'installed' ? r.preparedResources : undefined,
          )
          check(
            resources.profile === this.#resourceProfile() &&
              resources.life === 'conscious' &&
              resources.fatiguePoints > 0,
            'idle restore Resource admission changed',
          )
          this.#baseLive(registry, epoch, handle)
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
          if (work.queued) {
            this.#runBinding()
            this.#queuedState(state)
          } else this.#idle(state)
          check(
            work.options.actor.base.location.x === state.location[0] &&
              work.options.actor.base.location.y === state.location[1],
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
        check(this.#word() === work.before.currentAid, 'rolled-back motion word differs')
        release()
        return
      }
      if (operation === 'publish') {
        check(work.phase === 'applied', 'unapplied motion restore publication')
        try {
          review('publication')
          check(this.#word() === work.after.currentAid, 'restored motion word differs')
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
  #assertCanDispose(): void {
    check(
      this.#readTokens.size === 0 &&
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
  }
  /** Pure preflight: the World calls this before retiring the paired Queue. */
  assertCanDispose(): void {
    this.#assertCanDispose()
  }
  dispose(): void {
    this.#assertCanDispose()
    this.#releasePlanningStates()
    this.#planningEngine = null
    this.#runQueueBinding = null
    this.#options = null
    this.#registry = null
    this.#lease = null
    this.#base = null
    this.#offset = null
    this.#handle = null
    this.#offsetFields = []
    this.#drafts = new WeakMap()
    this.#readDrafts = new WeakSet()
    this.#readTokens.clear()
  }
}
type ReceiptOperation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'

const motionBindings = AuthorityOriginalNpcMotion.prototype.assertBindings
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
const currentAidReader = AuthorityOriginalNpcMotion.prototype.readCurrentAid
export function readAuthorityOriginalNpcCurrentAid(
  owner: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  return currentAidReader.call(owner, actor, draft)
}

// Pure Source admission/derived readers retain their original semantics.
// These deferred function declarations also break Editor's eager Motion edge.
const sourceOffsetReader = AuthorityOriginalNpcMotion.prototype.sourceOffset,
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

const nativeRunEffect = AuthorityOriginalNpcMotion.prototype.readNativeRunEffect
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
const nativeRunBegin = AuthorityOriginalNpcMotion.prototype.stageNativeRunBegin,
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
const nativeAidPeek = AuthorityOriginalNpcMotion.prototype.peekCurrentAid,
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

const bindNativeRunQueue = AuthorityOriginalNpcMotion.prototype.bindRunQueue,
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

const hasNativeRunDraft = AuthorityOriginalNpcMotion.prototype.hasNativeRunDraftOperations
export function hasAuthorityOriginalNpcNativeRunDraftOperations(
  owner: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): boolean {
  return hasNativeRunDraft.call(owner, draft)
}

const capturePlanningMotion = AuthorityOriginalNpcMotion.prototype.capturePlanningState,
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

const assertMotionPlanningInstallFence = AuthorityOriginalNpcMotion.prototype.assertPlanningInstallFence
export function assertAuthorityOriginalNpcMotionPlanningInstallFence(
  fence: AuthorityOriginalNpcMotionPlanningInstallFence,
  placement?: PreparedPartyPlacement,
): void {
  const state = planningGet.call(planningInstallFences, fence) as PlanningInstallFence | undefined,
    owner = state && planningLive(state.owner)
  check(owner, 'foreign or expired planning install fence')
  assertMotionPlanningInstallFence.call(owner, fence, placement)
}
