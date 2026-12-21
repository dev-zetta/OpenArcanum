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
  flagHas,
  freeze,
  hasTravel,
  pcOwnedRegistryMetadata,
  pcOwnedRegistryValues,
  reservationApply,
  resourceEpoch,
  same,
  sameRunInputs,
  selectOriginalPcOrdinaryRun,
  valid,
  word,
  type ActionCrossingStep,
} from './support'
import {
  assertAuthorityOriginalPcCombatCommandPose,
  type ReceiptOperation,
} from '../AuthorityOriginalPcMotion'

export function _m_stageSourceActionMoveUpdate(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    o = _self._p_scope(),
    c = claim.context
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual PC61 physical binding required: ' + key)
  claim.review()
  check(
    (c.frame.goal === 61 || (claim.action === 'pc-move' && c.frame.goal === 5)) && c.state.currentState === 2,
    'actual selected PC4305D0 required',
  )
  return _self._p_stage(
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
          const before = _self._p_inputs(draft),
            result = claim.setFatigueDamage(value),
            after = _self._p_inputs(draft, false, true)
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
          _self._p_writeItemUseWord(work, world, token, draft, operation, aid)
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
          _self._p_writeItemUseWord(work, world, token, draft, 'offset-invalidate', work.afterWord)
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
            !_self._p_actionCenter && same(work.before.location, work.after.location),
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
                  _self._p_actionCenter === step &&
                    _self._p_pending === work &&
                    _self._p_transitioning &&
                    work.phase === 'preparing',
                  'PC center invocation expired',
                )
                claim.review()
              },
            }),
          }
          _self._p_actionCenter = step
          try {
            const result = claim.center(operation)
            work.nativeCenter = Object.freeze({ review: claim.positionReview, release: claim.releasePosition })
            return result
          } finally {
            if (_self._p_actionCenter === step) _self._p_actionCenter = null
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
            _self._p_writeItemUseWord(work, world, token, draft, 'frame-invalidate', next)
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
              (fields.objectFlags & 0x200008) === 0 && !_self._p_actionCrossing && !work.nativeCrossing,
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
                    _self._p_actionCrossing === crossing &&
                      _self._p_pending === work &&
                      _self._p_transitioning &&
                      work.phase === 'preparing',
                    'PC crossing invocation expired',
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
      _self._p_review(work, 'preparing')
      return result
    },
    { native: true },
  )
}

export function _m_stageSourceActionMoveBegin(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcActionMotionStep(token, world, _self, draft),
    o = _self._p_scope(),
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
  return _self._p_stage(
    draft,
    work => {
      claim.review()
      check(initial.type === 15, 'actual Source PC movement actor required')
      if (work.before.nativeMotion)
        check(
          work.before.nativeMotion.cell.key === claim.common.key,
          'PC61 physical pose belongs to another common allocation',
        )
      else _self._p_idle(work.before)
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
      _self._p_review(work, 'preparing')
      return result
    },
    { native: true },
  )
}

export function _m_stageBeginSegment(_self: AuthorityOriginalPcMotion, target: OriginalPoint, draft: ScriptTransactionDraft, runRequested = false): boolean {
  return _self._p_stage(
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
          _self._p_profile(work.reading),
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
        writeFrame(_self._p_scope().currentAid, _self._p_scope().content, selection.gait, direction, 0, draft),
        'Destroyed source PC cannot begin motion',
      )
      _self._p_review(work, 'preparing')
      return true
    },
    { allowCommittedWalkRead: runRequested === false },
  )
}

export function _m__p_interrupt(_self: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft): boolean {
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
    })
    work.afterWord = word(locomotion, work.beforeWord & 1)
    check(
      writeStand(_self._p_scope().currentAid, locomotion.direction, draft),
      'Destroyed source PC cannot interrupt motion',
    )
    _self._p_review(work, 'preparing')
    return true
  })
}

export function _m_stageDialogueInterruption(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const claim = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthoritySourceDialogueWalkingClaim(world, _self, token, draft),
    o = _self._p_scope()
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(claim.bindings[key] === o[key], 'actual dialogue walking binding required: ' + key)
  claim.review()
  const result = _self._p_interrupt(draft),
    work = _self._p_drafts.get(draft)!
  work.dialogueCleanup = Object.freeze({ world: new WeakRef(world) })
  claim.review()
  return result
}

export function _m_assertDialoguePose(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_scope(),
    actual = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthoritySourceDialoguePcMotionOwners(world, _self, draft)
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'currentAid'] as const)
    check(actual[key] === o[key], 'actual Source dialogue motion tuple required: ' + key)
  check(actual.pcInputs === o.inputs, 'actual Source dialogue motion inputs required')
  assertDraft.call(o.scripts.engine, draft)
  if (actual.combatCommand) {
    // The dialogue is consuming its already-staged original combat exit.
    // Review that command's pending word instead of a committed projection.
    assertAuthorityOriginalPcCombatCommandPose(_self, world, actual.combatCommand, draft)
    const aid = peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
    check((aid & 0x7c7c1) === 0, 'dialogue combat exit requires unarmed Stand/frame0')
    readOriginalPcUnarmedStandArt(o.content, aid)
    return
  }
  const work = _self._p_drafts.get(draft)
  if (work) {
    check(
      _self._p_stationaryCleanupDraft(world, draft) || _self._p_stationaryTurnDraft(world, draft),
      'dialogue pose requires its actual stationary cleanup or turn',
    )
    _self._p_stopped(work.after)
    check(
      peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === work.afterWord &&
        (work.afterWord & 0x7c7c0) === 0,
      'actual dialogue Stand/frame0 required',
    )
  } else {
    const { state } = _self._p_projection()
    _self._p_stopped(state)
    check(
      (peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) & 0x7c7c0) === 0,
      'actual dialogue standing word required',
    )
  }
}

export function _m_stageContinueSegment(_self: AuthorityOriginalPcMotion, target: OriginalPoint, draft: ScriptTransactionDraft): boolean {
  return _self._p_stage(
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
          _self._p_profile(work.reading),
          target,
        )
      work.after = freeze({ ...work.before, revision: work.before.revision + 1, locomotion, segmentCompleted: false })
      work.afterWord = word(locomotion, work.beforeWord & 1)
      check(
        writeFrame(_self._p_scope().currentAid, _self._p_scope().content, gait, direction, locomotion.frame, draft),
        'Destroyed source PC cannot continue motion',
      )
      _self._p_review(work, 'preparing')
      return true
    },
    { allowCommittedWalkRead: _self._p_state.locomotion.mode === 'walk' },
  )
}

export function _m__p_cellAllowed(_self: AuthorityOriginalPcMotion, point: OriginalPoint): boolean {
  const o = _self._p_baseLive(),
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

export function _m__p_reserved(_self: AuthorityOriginalPcMotion, work: Work, point: OriginalPoint): boolean {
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
    _self._p_reviewPrefix(work, phase, true)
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

export function _m__p_crossingAllowed(_self: AuthorityOriginalPcMotion, work: Work, from: OriginalPoint, to: OriginalPoint): boolean {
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
    clear = () => points.every(point => _self._p_cellAllowed(point))
  if (!clear()) return false
  // Unknown observations cannot change an earlier corner and repair it in a
  // later observation. Recheck every consumed cell after each full close.
  if (work.reservation)
    for (const point of points) {
      if (_self._p_reserved(work, point) || !clear()) return false
    }
  return true
}

export function _m_stageFrame(_self: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft, isReserved?: OriginalPcMotionReservation): OriginalPcMotionFrameResult {
  check(isReserved === undefined || typeof isReserved === 'function', 'reservation observation must be a function')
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
    !hasTravel.call(o.scripts.engine, draft, o.player.id),
    'pending travel must cancel through its host before motion',
  )
  const state = _self._p_state,
    now = draft.gameClockMs()
  // The common interpreter drives the genuine native pose. An ordinary
  // server tick must not advance it a second time as a public route segment.
  if (state.nativeMotion) {
    check(
      _self._p_projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)),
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
      _self._p_projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)),
      'motion state and genuine PC word differ',
    )
    return Object.freeze({
      status: state.locomotion.mode === null || state.locomotion.segmentTarget === null ? 'idle' : 'not-due',
      crossings: 0,
      segmentCompleted: state.segmentCompleted,
    })
  }
  return _self._p_stage(
    draft,
    work => {
      work.reservation = isReserved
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
      })
      work.afterWord = word(result.state, work.beforeWord & 1)
      check(
        result.state.mode === 'walk' || result.state.mode === 'run',
        'advanced frame requires genuine active gait',
      )
      check(
        writeFrame(
          _self._p_scope().currentAid,
          _self._p_scope().content,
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
      _self._p_review(work, 'preparing')
      return Object.freeze({
        status: 'advanced' as const,
        crossings: result.transitions.length,
        segmentCompleted: result.segmentCompleted,
      })
    },
    { allowCommittedWalkRead: state.locomotion.mode === 'walk' },
  )
}

export function _m_stageFinishSegment(_self: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft): boolean {
  return _self._p_stage(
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
        writeStand(_self._p_scope().currentAid, locomotion.direction, draft),
        'Destroyed source PC cannot finish motion',
      )
      _self._p_review(work, 'preparing')
      return true
    },
    { allowCommittedWalkRead: _self._p_state.locomotion.mode === 'walk' },
  )
}

export function _m_assertInventoryPose(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_scope(),
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    actual = api.readAuthorityOriginalSourcePcPlanningOwners(world, o.player)
  check(
    actual.pcMotion === _self && actual.pcInputs === o.inputs && actual.currentAid === o.currentAid,
    'actual native PC inventory pose tuple required',
  )
  assertDraft.call(o.scripts.engine, draft)
  const { state } = _self._p_projection()
  check(state.locomotion.mode === null, 'inventory cannot notify independent PC movement')
  if (state.nativeMotion) {
    const rows = api.readAuthorityOriginalSourcePcMoveStatus(world, o.player, draft)
    check(
      rows.some(
        row => row.cell.key === state.nativeMotion!.cell.key && row.state.active && (row.state.flags & 3) === 1,
      ),
      'native PC inventory pose lost its actual movement allocation',
    )
  } else _self._p_idle(state)
  check(
    _self._p_state === state && api.readAuthorityOriginalSourcePcPlanningOwners(world, o.player).pcMotion === _self,
    'native PC inventory pose owner changed',
  )
}

export function _m_prepareCenteredPlacement(_self: AuthorityOriginalPcMotion, placement: PreparedPartyPlacement): PreparedPartyPlacement {
  const { state: before, reading } = _self._p_projection(),
    scope = _self._p_scope()
  _self._p_idle(before)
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
      !_self._p_pending &&
        !_self._p_restore &&
        !_self._p_restoreReservation &&
        !_self._p_restoreTransitioning &&
        !_self._p_registration &&
        !_self._p_registrationReservation &&
        !_self._p_registrationTransitioning &&
        _self._p_state === state,
      'centered travel motion prefix was superseded',
    )
    _self._p_at(state)
    const inputs = _self._p_inputs()
    check(
      inputs.currentAid === currentAid && currentAid === word(state.locomotion, (currentAid & 1) as 0 | 1),
      'centered travel requires the current standing PC word',
    )
    const live = readAuthorityPartyPlacementPhysical(placement)
    check(
      live.phase === phase && live.rows === physical.rows && _self._p_state === state,
      'centered travel physical placement was superseded',
    )
  }
  const run = (operation: () => void) => {
    check(!_self._p_transitioning, 'motion placement is nonreentrant')
    _self._p_transitioning = true
    try {
      operation()
    } finally {
      _self._p_transitioning = false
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
        _self._p_state = after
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
          _self._p_state = before
          installed = false
        }
      }),
  })
}

export function _m_assertActionConstructorPose(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_scope(),
    owners = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalSourcePcPlanningOwners(world, o.player)
  check(
    owners.pcMotion === _self && owners.currentAid === o.currentAid && owners.pcInputs === o.inputs,
    'actual PC action constructor owners required',
  )
  assertDraft.call(o.scripts.engine, draft)
  const work = _self._p_drafts.get(draft)
  check(
    work &&
      work === _self._p_pending &&
      work.phase === 'preparing' &&
      !_self._p_transitioning &&
      (work.actionCleanup?.world.deref() === world || work.stationaryTurn?.world.deref() === world),
    'PC constructor requires its same-World native cleanup or stationary turn',
  )
  _self._p_idle(work.after)
  check(
    peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === work.afterWord &&
      (work.afterWord & 0x7c7c0) === 0,
    'actual centered native cleanup word required',
  )
}

export function _m_assertCombatCommandPose(_self: AuthorityOriginalPcMotion, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): void {
  const o = _self._p_scope(),
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  api.assertAuthorityOriginalPcCombatCommandBinding(world, o.currentAid, token, draft)
  const owners = api.readAuthorityOriginalPcCombatCommandMotion(world, o.currentAid, token, draft)
  check(
    owners.motion === _self && owners.inputs === o.inputs && owners.actor === o.player,
    'actual PC command motion owner required',
  )
  check(
    !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'PC command cannot consume an independent motion candidate',
  )
  _self._p_baseLive()
  _self._p_idle(_self._p_state)
  _self._p_at(_self._p_state)
  const work = (
    require('../AuthorityOriginalCurrentAid') as typeof import('../AuthorityOriginalCurrentAid')
  ).readAuthorityOriginalPcCombatCommandAidWork(o.currentAid, world, draft)
  check(
    work && work.cell === token && work.afterWord === peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
    'actual pending PC command word required for physical review',
  )
}

export function _m_assertStationaryDeathClock(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative | null,
  draft: ScriptTransactionDraft,
): void {
  const o = _self._p_scope(),
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  if (native) {
    const actual = api.readAuthorityOriginalAttackPlanningOwners(world, native)
    check(
      actual.pcMotion === _self && actual.currentAid === o.currentAid && actual.pcInputs === o.inputs,
      'actual Native stationary death clock pairing required',
    )
  } else {
    const actual = api.readAuthorityOriginalPcCombatInputOwners(world)
    check(
      actual.motion === _self && actual.currentAid === o.currentAid && actual.inputs === o.inputs,
      'actual standalone stationary death clock pairing required',
    )
  }
  assertDraft.call(o.scripts.engine, draft)
  readAuthorityResourceOriginalPcDeath(o.resources, o.player, draft)
  check(
    !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'stationary death clock cannot consume independent motion work',
  )
  _self._p_baseLive()
  _self._p_idle(_self._p_state)
  _self._p_at(_self._p_state)
}

export function _m_assertDeathPose(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const o = _self._p_scope(),
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  api.assertAuthorityOriginalPcDeathBinding(world, o.currentAid, native, token, draft)
  check(
    api.readAuthorityOriginalAttackPlanningOwners(world, native).pcMotion === _self,
    'actual paired PC motion owner required for death',
  )
  check(
    !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'PC death cannot consume independent motion work',
  )
  _self._p_baseLive()
  _self._p_idle(_self._p_state)
  _self._p_at(_self._p_state)
}

export function _m_assertCombatExitPose(_self: AuthorityOriginalPcMotion, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const o = _self._p_scope(),
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  api.assertAuthorityOriginalPcCombatExitBinding(world, o.currentAid, native, token, draft)
  const actual = api.readAuthorityOriginalAttackPlanningOwners(world, native)
  check(actual.pcMotion === _self, 'actual paired PC motion owner required for combat exit')
  check(
    !_self._p_pending &&
      !_self._p_transitioning &&
      !_self._p_registration &&
      !_self._p_registrationReservation &&
      !_self._p_registrationTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning,
    'PC exit cannot consume an independent motion candidate',
  )
  _self._p_baseLive()
  _self._p_idle(_self._p_state)
  _self._p_at(_self._p_state)
  const work = (
    require('../AuthorityOriginalCurrentAid') as typeof import('../AuthorityOriginalCurrentAid')
  ).readAuthorityOriginalPcCombatExitAidWork(o.currentAid, world, draft)
  check(
    work && work.cell === token && work.afterWord === peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft),
    'actual pending exit word required for stationary physical review',
  )
}

export function _m__p_movements(_self: AuthorityOriginalPcMotion, work: Work): readonly AuthoritySpatialMove[] {
  const o = _self._p_scope(),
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

export function _m__p_lightOperations(_self: AuthorityOriginalPcMotion, work: Work): readonly ObjectLightSourceFrameOperation[] {
  if (work.nativePoses)
    return Object.freeze(
      _self._p_movements(work).map((move, index) =>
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

export function _m_prepareFinalizedWorld(_self: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft): PreparedAuthorityOriginalPcMotion | undefined {
  const work = _self._p_drafts.get(draft)
  if (!work) return undefined
  _self._p_review(work, 'preparing')
  const o = _self._p_scope()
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
  const owner = new WeakRef(_self),
    step = (operation: ReceiptOperation) => {
      const value = owner.deref()
      check(value, 'motion owner expired')
      value._p_world(work, operation)
    }
  return Object.freeze({
    rollbackBarrier: true,
    walkOffset: work.walkOffset === true,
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

export function _m__p_close(_self: AuthorityOriginalPcMotion, work: Work, phase: 'published' | 'undone' | 'discarded'): void {
  if (work.fatigue) {
    discardAuthorityResourcePlanningLife(work.fatigue.proof, _self._p_scope().resources)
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
  if (_self._p_pending === work) _self._p_pending = null
}

export function _m__p_receipt(_self: AuthorityOriginalPcMotion, work: Work, operation: ReceiptOperation): void {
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

export function _m__p_world(_self: AuthorityOriginalPcMotion, work: Work, operation: ReceiptOperation): void {
  check(!_self._p_transitioning, 'motion operation is nonreentrant')
  _self._p_transitioning = true
  try {
    if (operation === 'preflightApply' || operation === 'apply') {
      _self._p_review(work, 'sealed', true)
      if (operation === 'apply') {
        check(work.receiptApplied, 'motion requires its genuine draft receipt')
        if (work.placement) {
          work.placement.apply()
          work.placementApplied = true
        }
        if (work.before !== work.after) _self._p_installState(work.after, work.storageRevision)
        work.phase = 'applied'
      }
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') _self._p_review(work, 'applied')
      if (work.placementApplied) work.placement!.preflightRollback()
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'sealed' || work.phase === 'applied', 'motion undo is terminal')
      if (work.phase === 'applied') _self._p_review(work, 'applied')
      if (work.placementApplied) work.placement!.rollback()
      if (work.phase === 'applied' && work.before !== work.after) _self._p_state = work.before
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

export function _m_prepareRegistrationBinding(_self: AuthorityOriginalPcMotion, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  native?: {
    readonly world: import('../AuthorityOriginalSpellWorld').default
    readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
    readonly draft: ScriptTransactionDraft
  },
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
    if (native) {
      const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
      api.assertAuthorityOriginalProjectileMotionRegistration(
        native.world,
        native.grant,
        _self,
        generation,
        native.draft,
      )
    }
    check(
      reading.mode === 'registration' &&
        reading.beforeRegistry === registry &&
        reading.beforeResourceEpoch === _self._p_epoch &&
        reading.resourceEpoch === _self._p_epoch,
      'motion requires a same-epoch current-registry registration',
    )
    _self._p_baseLive()
    check(
      _self._p_projectedWord(state, peekAuthorityOriginalCurrentAid(o.currentAid, o.player)),
      'motion registration current word differs',
    )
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

export function _m__p_registrationStep(_self: AuthorityOriginalPcMotion, 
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
          work.options.player.base.location.x === work.state.location[0] &&
            work.options.player.base.location.y === work.state.location[1],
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
