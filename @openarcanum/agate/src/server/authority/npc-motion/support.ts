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
import type AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'


export interface State {
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly currentAid: number
  readonly native: boolean
}
export interface Work {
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
export interface RegistrationBinding {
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
export interface RestoreBinding {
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
export const queueCapsuleDeref = WeakRef.prototype.deref
export const npcOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  npcOwnedRegistryGet = registryMapGet,
  npcOwnedRegistryValues = registryMapValues
export const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  hasTravel = ScriptEngine.prototype.hasPendingTravel,
  inputBindings = AuthorityOriginalNpcMotionInputs.prototype.assertBindings,
  invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  flagHas = Flags.prototype.has,
  clock = Object.getOwnPropertyDescriptor(ScriptEngine.prototype, 'clockMs')!.get!
export function fail(detail: string): never {
  throw Object.assign(new Error(`Original NPC motion: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_NPC_MOTION' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export const same = (a: OriginalPoint, b: OriginalPoint) => a[0] === b[0] && a[1] === b[1]
export const valid = (p: unknown): p is OriginalPoint =>
  Array.isArray(p) && p.length === 2 && p.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff)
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
export const sameInputs = (a: AuthorityOriginalNpcMotionInputReading, b: AuthorityOriginalNpcMotionInputReading) =>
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
export interface PlanningState {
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
export interface PlanningInstallFence {
  readonly owner: WeakRef<AuthorityOriginalNpcMotion>
  readonly work: WeakRef<Work>
  readonly placement: WeakRef<PreparedPartyPlacement> | null
  readonly step: WeakRef<AuthorityOriginalNpcRunStep>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly capsule: WeakRef<AuthorityOriginalNpcRunMotionCapsule>
  readonly provider: WeakRef<AuthorityOriginalNpcRunMotionIntrinsics>
  used: boolean
}
export const planningInstallFences = new WeakMap<AuthorityOriginalNpcMotionPlanningInstallFence, PlanningInstallFence>()

export const planningStates = new WeakMap<AuthorityOriginalNpcMotionPlanningState, PlanningState>(),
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
export function releasePlanningState(cap: AuthorityOriginalNpcMotionPlanningState): void {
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
export function planningCap(row: AuthorityOriginalNpcMotionPlanningState['row']): AuthorityOriginalNpcMotionPlanningState {
  const cap: AuthorityOriginalNpcMotionPlanningState = Object.freeze({
    profile: 'original-npc-motion-planning-state-v1',
    row,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

