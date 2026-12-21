import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readAuthorityOriginalPcKnockdownAidWork,
} from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityOriginalPcStrikeAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityResourceOriginalNpcDeath,
  readAuthorityResourceOriginalPcDeath,
} from '../AuthorityResources'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  readAuthorityOriginalPcCombatCommandAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalPcCombatExitAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  type OriginalProjectileGoalContext,
} from '../OriginalProjectileGoalRun'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  readOriginalCombatMode,
} from '../../combat/OriginalCombatMode'
import {
  beginOriginalStunAnimation,
  updateOriginalStunAnimation,
  finishOriginalStunCycle,
  cleanupOriginalStunAnimation,
  type OriginalStunAnimationHost,
} from '../../combat/OriginalStun'
import {
  stepOriginalStunGoalRun,
  type OriginalStunGoalContext,
  type OriginalStunGoalHost,
} from '../OriginalStunGoalRun'
import {
  requestOriginalFidget,
} from '../../combat/OriginalFidget'
import {
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  stepOriginalFidgetGoalRun,
  interruptOriginalFidgetGoalRun,
  type OriginalFidgetGoalContext,
  type OriginalFidgetGoalHost,
} from '../OriginalFidgetGoalRun'
import {
  beginOriginalFidgetAnimation,
  updateOriginalFidgetAnimation,
  continueOriginalFidgetAnimation,
  type OriginalFidgetBeginHost,
  type OriginalFidgetUpdateHost,
} from '../../combat/OriginalFidgetAnimation'
import {
  originalAttackNextCritterFrame,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackCleanup,
  originalAttackStandingWord,
} from '../../combat/OriginalAttackCleanup'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import {
  type OriginalSourceCombatState,
} from '../OriginalSourceActorWords'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import AuthorityOriginalAttackNative, {
  bindAuthorityOriginalAttackRequestPlanningGroundRewind,
} from '../AuthorityOriginalAttackNative'

import {
  readOriginalActorGoalPriority,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import Manager, {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  initializeOriginalActorGoalData,
  createOriginalAttackRequestFrame,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalTable,
} from '../OriginalAttackGoalRun'
import {
  hasAuthorityOriginalPcMotionDraft,
} from '../AuthorityOriginalPcMotion'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import {
  prepareAuthorityWorldCommit,
} from '../AuthorityWorldCommit'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalPcDeathAidWork,
  readAuthorityOriginalPcStunAidWork,
  stageAuthorityOriginalPcFidgetCleanup,
  stageAuthorityOriginalPcFidgetAdvance,
  stageAuthorityOriginalPcFidgetReset,
  readAuthorityOriginalPcFidgetAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  applyOriginalCorpseFlags,
  ORIGINAL_HEADLESS_CORPSE_VIEWPORT,
} from '../../combat/OriginalCorpseFlags'
import type Flags from '../../../shared/Flags'
import {
  bindAuthorityOriginalPcDeathPlanningGroundRewind,
} from '../AuthorityOriginalAttackNative'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import {
  readOriginalNpcMovementSnapshot,
  type OriginalNpcMovementSnapshot,
} from '../OriginalNpcMovementCheckpoint'
export { readOriginalNpcMovementSnapshot, type OriginalNpcMovementSnapshot } from '../OriginalNpcMovementCheckpoint'
import type { captureContentIdentity } from '../ContentIdentity'
import AuthorityOriginalPcMotionInputs, {
  readAuthorityOriginalPcMotionInputs,
  prepareAuthorityOriginalPcInputRegistration as prepareInputRegistration,
  prepareAuthorityOriginalPcInputRestore as prepareInputRestore,
} from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion, {
  assertAuthorityOriginalNpcMotionBindings,
  readOriginalNpcMotionIdleCheckpoint,
  type OriginalNpcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalNpcMotion,
  type OriginalNpcMotionRotationResult,
  readOriginalNpcMotionQueuedCheckpoint,
  snapshotAuthorityOriginalNpcQueuedMotion,
  prepareAuthorityOriginalNpcQueuedMotionRestore,
  type OriginalNpcMotionQueuedCheckpoint,
} from '../AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  captureOriginalPcMotionContentReader,
  loadOriginalPcMotionContent,
  assertOriginalPcMotionContentBindings,
  readOriginalPcCombatStandArt,
  readOriginalPcCombatStandDelta,
  readOriginalPcStunArt,
  readOriginalPcStunDelta,
  readOriginalPcDeathArt,
  readOriginalPcDeathDelta,
  type OriginalPcMotionContent,
  type OriginalPcMotionContentReader,
} from '../OriginalPcMotionContent'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  assertAuthorityOriginalNpcRunQueueBindings,
  initializeAuthorityOriginalNpcRunQueue,
  hasAuthorityOriginalNpcRunRetainedPickupTarget,
  reserveAuthorityOriginalNpcRunRegistrationPrefix,
  completeAuthorityOriginalNpcRunRegistrationPrefix,
  reviewAuthorityOriginalNpcRunRegistrationPrefix,
  captureAuthorityOriginalNpcRunRegistrationOperands,
  reserveAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRegistration,
  disposeAuthorityOriginalNpcRunQueue,
  prepareAuthorityOriginalNpcRunQueueFinalizedWorld,
  readAuthorityOriginalNpcRunQueueStatus,
  assertAuthorityOriginalNpcRunQueueGoalPolicy,
  readAuthorityOriginalNpcRunGoalSlot,
  readAuthorityOriginalNpcRunMotionIntrinsics,
  captureAuthorityOriginalNpcRunMotionCapsule,
  assertAuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueInitialState,
  type AuthorityOriginalNpcRunQueuePolicy,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunMotionIntrinsics,
  notifyAuthorityOriginalNpcRunInventoryChanged,
  isAuthorityOriginalNpcRunInventoryFlags,
  isAuthorityOriginalNpcRunEquipmentFlags,
  isAuthorityOriginalNpcRunControlRequest,
  isAuthorityOriginalNpcRunPickupRequest,
  isAuthorityOriginalNpcRunPickupEffect,
  type PreparedAuthorityOriginalNpcRunQueue,
  type AuthorityOriginalNpcRunSchedulerRegistration,
  bindAuthorityOriginalNpcRunAnimationScheduler,
  stepAuthorityOriginalNpcRunSharedEvent,
  readAuthorityOriginalNpcRunSharedExternal,
  stepAuthorityOriginalNpcRunSharedExternal,
  requestAuthorityOriginalNpcMoveNearShared,
  requestAuthorityOriginalNpcPickupShared,
  interruptAuthorityOriginalNpcRunUnselectedShared,
  readAuthorityOriginalNpcPickupTargetForCapture,
  readAuthorityOriginalNpcPickupRegistrationCaptureInputs,
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  type AuthorityOriginalNpcPickupTarget,
  readAuthorityOriginalNpcRunPrioritySlot,
  readAuthorityOriginalNpcRunQueueActorPriority,
} from '../AuthorityOriginalNpcRunQueue'
import {
  snapshotAuthorityOriginalNpcRunShared,
  prepareAuthorityOriginalNpcRunSharedRestore,
  readAuthorityOriginalNpcRunRestoreState,
  readOriginalNpcRunSharedSnapshot,
  type OriginalNpcRunSharedSnapshot,
} from '../AuthorityOriginalNpcRunQueue'
import {
  assertAuthorityOriginalNpcMotionRunQueueBindings,
  bindAuthorityOriginalNpcMotionRunQueue,
  hasAuthorityOriginalNpcNativeRunDraftOperations,
  assertAuthorityOriginalNpcMotionCanDispose,
} from '../AuthorityOriginalNpcMotion'
import { assertAuthorityOriginalNpcPlannerCanDispose } from '../AuthorityOriginalNpcPlannerInputs'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalNpcRouteCanDispose,
  assertAuthorityOriginalNpcRouteBindings,
  prepareAuthorityOriginalNpcRouteFinalizedWorld,
  reserveAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRead,
} from '../AuthorityOriginalNpcRouteWorld'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  animationApply,
  animationAssertDraft,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakGet,
  check,
  npcAppend,
  npcCaptureLive,
  type AnimationWork,
  type CommittedProjectile,
  type DeathCell,
  type FidgetCell,
  type NpcAttackSubmission,
  type PcFidgetInterruption,
  type StunCell,
} from './support'
import {
  attackNativeOwners,
  attackPositionInvalidate,
  attackPresentationGroundRead,
  attackPresentationLightFrame,
  attackPresentationLightPrefix,
  attackPresentationPoolFinalize,
  attackSpatialPrepare,
  fidgetCapture,
  fidgetPeek,
  pcCombatCommandServices,
  pcCombatExit,
  pcStrikeServices,
  sourceCombatRead,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_stepPcStun(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft) {
  _self._p_pcStunContext(w, f, draft)
  const { options: o, owned } = _self._p_scope()
  let retired = false
  const missing = (name: string): never => {
      throw Object.assign(new Error('Original PC stun: ' + name + ' requires its defining owner'), {
        code: 'UNSUPPORTED_ORIGINAL_PC_STUN',
      })
    },
    live = (c?: OriginalStunGoalContext) => {
      if (!retired) _self._p_pcStunContext(w, f, draft, c)
      else
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft &&
            !w.stunsAfter.includes(f) &&
            !w.plan.cells().some(row => row.key === f.common.key) &&
            w.plan.view().inFlight === null,
          'actual PC stun retirement required',
        )
    },
    current = () => {
      live()
      return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
    },
    same = (id: string | null) => {
      live()
      check(id === f.actorId, 'actual PC stun callback actor required')
    },
    flags = () => {
      live()
      return _self.sourceActorWords(o.resources, o.player, draft).critterFlags
    },
    setFlags = (value: number) => {
      live()
      check(
        Number.isInteger(value) &&
          value >= 0 &&
          value <= 0xffffffff &&
          (value ^ flags()) === 0x20 &&
          (value & 0x20) === 0,
        'PC stun callback may only clear its actual stun flag',
      )
      w.combatAfter = animationFreeze({ ...w.combatAfter, pcCritterFlags: value })
    },
    body = (c: OriginalStunGoalContext, operation: 'begin' | 'update' | 'cleanup'): number => {
      live(c)
      check(!_self._p_pcStunInvocation, 'PC stun callbacks are nonreentrant')
      const token = animationFreeze({})
      _self._p_pcStunInvocation = animationFreeze({ token, work: w, cell: f, context: c, draft })
      try {
        if (operation === 'cleanup')
          return cleanupOriginalStunAnimation(
            {
              guard: fn => draft.guard(fn),
              mapClearing: () => {
                live(c)
                check(_self._p_attackProcessingGate.value === 0, 'actual active map required')
                return false
              },
              multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              assertion: () => missing('cleanup assertion'),
              debugBreak: () => missing('cleanup debug break'),
              slotFlags: () => c.state.flags,
              objectType: id => {
                same(id)
                return 15
              },
              currentAid: id => {
                same(id)
                return current()
              },
              concealed: id => {
                same(id)
                return (flags() & 1) !== 0
              },
              setIdleAnimation: (aid, animation) => {
                check(aid === current() && animation === 0, 'concealed stun cleanup requires its actual ART owner')
                return (aid & ~0x7c0) >>> 0
              },
              setFrame: (aid, frame) => {
                check(frame === 0, 'actual zero cleanup frame required')
                return (aid & ~0x7c000) >>> 0
              },
              setCurrentAid: (id, aid) => {
                same(id)
                _self._p_stagePcStunWord(aid, draft, 'cleanup')
              },
              resetScreenOffset: (id, x, y) => {
                same(id)
                check(
                  x === 0 && y === 0 && w.pcStunPresentation[0]?.cleanup,
                  'actual PC stun centered cleanup required',
                )
                const state = readOriginalSpellActorState(o.resources, o.player, draft)
                check((state.objectFlags & 0x200008) === 0, 'PC stun floater offset needs its actual owner')
                animationApply(attackPositionInvalidate, o.overlayLights, [o.player, draft])
              },
              critterFlags: id => {
                same(id)
                return flags()
              },
              setCritterFlags: (id, value) => {
                same(id)
                setFlags(value)
              },
              notifyRemote: () => missing('legacy stun cleanup packet'),
            },
            f.actorId,
          )
        const host: OriginalStunAnimationHost = {
          guard: fn => draft.guard(fn),
          assertion: () => missing('animation assertion'),
          debugBreak: () => missing('animation debug break'),
          currentAid: id => {
            same(id)
            return current()
          },
          setAnimation: (aid, animation) => {
            check(aid === current() && animation === 23, 'actual original Stunned selector required')
            return ((aid & ~0x7c0) | (23 << 6)) >>> 0
          },
          setFrame: (aid, frame) => {
            check(frame === 0, 'actual stun frame0 required')
            return (aid & ~0x7c000) >>> 0
          },
          setCurrentAid: (id, aid) => {
            same(id)
            _self._p_stagePcStunWord(aid, draft, 'begin')
          },
          spellFlags: id => {
            same(id)
            return _self.sourceActorWords(o.resources, o.player, draft).spellFlags
          },
          objectType: id => {
            same(id)
            return 15
          },
          critterFlags: id => {
            same(id)
            return flags()
          },
          artAnimation: originalCurrentAidAnimation,
          artFrame: aid => (aid >>> 14) & 31,
          clip: aid => {
            live(c)
            check(aid === current(), 'actual current PC stun clip required')
            const art = readOriginalPcStunArt(_self._p_pcMotionContent!, aid)
            return animationFreeze({
              framesPerSecond: art.rawFps,
              frameCount: art.framesPerRotation,
              actionFrame: art.actionFrame,
            })
          },
          setFrameInterval: value => {
            live(c)
            w.plan.stageStunFrameInterval(f.common.key, value)
            c.state.frameIntervalMs = value
          },
          slotFlags: () => c.state.flags,
          setSlotFlags: value => {
            c.state.flags = value
          },
          failedClip: () => missing('verified Stunned lookup failure'),
          lastFrameQuery: aid => {
            check(aid === current() && aid >>> 28 === 2, 'actual terminal Stunned type query required')
          },
          incrementCurrentAid: id => {
            same(id)
            _self._p_stagePcStunWord(
              ((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0,
              draft,
              'advance',
            )
          },
        }
        return operation === 'begin'
          ? beginOriginalStunAnimation(host, f.actorId)
          : updateOriginalStunAnimation(host, f.actorId)
      } finally {
        _self._p_pcStunInvocation = null
      }
    },
    host: OriginalStunGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: id => {
        same(id)
      },
      validate: live,
      recover: (c, row) => {
        live(c)
        check(row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8), 'actual stun operands required')
        return 1
      },
      beginAnimation: c => body(c, 'begin'),
      updateAnimation: c => body(c, 'update'),
      needsGetUp: c => {
        live(c)
        const facts = readOriginalSpellActorState(o.resources, o.player, draft)
        return (facts.objectFlags & 3) === 0 && originalCurrentAidAnimation(current()) === 7 ? 1 : 0
      },
      needsUnconceal: c => {
        live(c)
        return 0
      }, //40DA20 is true for this actual PC, so426E80 cannot request child54.
      finishCycle: c =>
        finishOriginalStunCycle(
          {
            guard: fn => draft.guard(fn),
            assertion: () => missing('cycle assertion'),
            debugBreak: () => missing('cycle debug break'),
            multiplayerFlags: () => {
              live(c)
              return _self._p_attackRangedEnvironment.multiplayerFlags
            },
            turnBased: () => {
              live(c)
              check(
                o.realtime === true && !_self._p_attackActionAccounting.active,
                'actual realtime stun cycle required',
              )
              return false
            },
            cycles: () => c.state.cycles,
            setCycles: value => {
              c.state.cycles = value
            },
            critterFlags: id => {
              same(id)
              return flags()
            },
            setCritterFlags: (id, value) => {
              same(id)
              setFlags(value)
            },
          },
          f.actorId,
        ),
      debitAction: (c, cost) => {
        live(c)
        check(
          cost === 4 && !_self._p_impactPcPolicy.localTurnActorEnabled,
          'actual disabled local-turn accounting required',
        )
        return 1
      },
      cleanupRoot: (c, arg) => {
        check(arg === 1, 'actual cleanup table argument required')
        return body(c, 'cleanup')
      },
      resetPathOnTerminate: c => {
        live(c)
        w.plan.resetStunPathOnTerminate(f.common.key)
      },
      rawInterruptMode: id => {
        same(id)
        check(_self._p_attackProcessingGate.value === 0, 'actual PC stun processing policy required')
        return 0
      },
      cancelAnimationEvents: id => {
        same(id)
        w.plan.cancelEvents(f.common.key)
      },
      freeSlot: id => {
        same(id)
      },
      afterInterrupt: id => {
        same(id)
        check(
          !f.state.active && f.state.process?.phase === 'post-interrupt',
          'actual PC stun post-interrupt phase required',
        )
        w.plan.finishEvent(f.common.key)
        w.plan.release(f.common.key)
        w.stunsAfter = animationFreeze(w.stunsAfter.filter(row => row !== f))
        retired = true
        live()
        let data: OriginalInitializedActorGoalData | null = null
        continueOriginalActorAfterInterrupt({
          guard: fn => draft.guard(fn),
          sourceId: () => f.actorId,
          objectType: () => 15,
          localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
          combatMode: () => Number((flags() & 0x40000) !== 0),
          critterFlags2: () => _self.sourceActorWords(o.resources, o.player, draft).critterFlags2,
          startFidget: who => {
            same(who)
            requestOriginalFidget(who, {
              guard: fn => draft.guard(fn),
              legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              objectType: () => 15,
              assertionFailed: () => missing('post-stun idle assertion'),
              canStart: () => {
                const state = readOriginalSpellActorState(o.resources, o.player, draft),
                  r = readAuthorityResourceActor(o.resources, o.player, draft)
                return originalCritterCanAct(o.player, {
                  guard: fn => draft.guard(fn),
                  objectFlags: () => state.objectFlags,
                  objectType: () => 15,
                  critterFlags: flags,
                  spellFlags: () => state.spellFlags,
                  currentHp: () => r.hitPoints,
                  currentFatigue: () => r.fatiguePoints,
                })
              },
              isFidgeting: () => Number(w.fidgetsAfter.some(row => row.actor.deref() === o.player)),
              hasMainGoal: () => Number(w.plan.cells(o.player.sourcePath).length > 0),
              currentAid: current,
              artAnimation: originalCurrentAidAnimation,
              prepareGoal: (_id, goal) => {
                live()
                data = initializeOriginalActorGoalData(f.data.self, goal)
                return data
              },
              addGoal: goal => {
                live()
                check(goal === data && data, 'actual initialized post-stun idle required')
                return _self._p_registerFidget(w, o.player, data, draft)
              },
            })
          },
        })
      },
      budgetInterrupt: () => missing('callback budget interruption'),
    }
  const process = f.state.process,
    result = stepOriginalStunGoalRun(
      f.state,
      process?.animationNative ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  if (result.status === 'ended') {
    check(retired && !result.state.active && !result.state.process, 'PC stun completion requires physical retirement')
    live()
  } else {
    check(
      !retired && (result.status === 'continued' || result.status === 'scheduled'),
      'actual PC stun continuation required',
    )
    w.stunsAfter = animationFreeze(
      w.stunsAfter.map(row => (row === f ? animationFreeze({ ...f, state: result.state }) : row)),
    )
    if (result.status === 'scheduled') {
      w.plan.schedule(f.common.key, result.state.dueNative)
      w.plan.finishEvent(f.common.key)
    }
  }
  return animationFreeze({ status: result.status, operation: result.operation })
}

export function _m__p_releasePcStuns(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published: boolean): void {
  const failures: unknown[] = []
  for (const row of w.newStuns)
    if (!published || !w.stunsAfter.some(next => next.stamp === row.stamp))
      try {
        _self._p_disposeActorPlanningAllocation(row)
      } catch (error) {
        npcAppend(failures, error)
      }
  w.newStuns.length = 0
  if (published)
    for (const row of w.stunsBefore)
      if (!w.stunsAfter.some(next => next.stamp === row.stamp))
        try {
          _self._p_disposeActorPlanningAllocation(row)
        } catch (error) {
          npcAppend(failures, error)
        }
  if (failures.length) throw new AggregateError(failures, 'PC stun allocation lifetime release failed')
}

export function _m_sourcePcStunStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  animationApply(attackNativeOwners, _self, [native])
  check(!_self._p_animationWork && !_self._p_animationRestore, 'PC stun status requires completed commit')
  const cells = readOriginalAnimationSchedulerCells(_self._p_animation!)
  return animationFreeze(
    _self._p_stuns
      .filter(f => f.actor.deref() === _self._p_scope().options.player)
      .map(f => {
        _self._p_assertPcStun(f, cells)
        return animationFreeze({
          actorId: f.actorId,
          slot: f.common.slot,
          generation: f.common.generation,
          allocationSerial: f.common.allocationSerial,
          state: f.state,
        })
      }),
  )
}

export function _m__p_pcFidgetContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  f: FidgetCell,
  draft: ScriptTransactionDraft,
  c?: OriginalFidgetGoalContext,
  external?: PcFidgetInterruption,
): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w && w.draft.deref() === draft && w.phase === 'preparing' && !_self._p_animationRestore,
    'actual preparing PC fidget Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertFidget(f, w.plan.cells())
  check(
    _self._p_findFidget(w.fidgetsAfter, f.common.key) === f &&
      f.actor.deref() === o.player &&
      f.actorId === o.player.sourcePath,
    'actual registered PC fidget allocation required',
  )
  const event = w.plan.view().inFlight
  if (external) {
    check(
      _self._p_pcFidgetInterruption === external &&
        external.work === w &&
        external.draft === draft &&
        external.key === f.common.key &&
        external.stamp === f.stamp &&
        (!event ||
          event.slot !== f.common.slot ||
          event.generation !== f.common.generation ||
          event.allocationSerial !== f.common.allocationSerial),
      'actual noncurrent PC fidget interruption required',
    )
    check(
      f.state.process?.origin === 'external' &&
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(f.state.process.phase),
      'actual external PC cleanup continuation required',
    )
  } else
    check(
      event &&
        event.slot === f.common.slot &&
        event.generation === f.common.generation &&
        event.allocationSerial === f.common.allocationSerial,
      'actual selected PC fidget event required',
    )
  const resources = readAuthorityResourceActor(o.resources, o.player, draft)
  check(
    resources.profile === 'original-pc64' && _self._p_pcMotion && _self._p_pcMotionContent,
    'actual PC resource/motion/content owners required',
  )
  if (c)
    check(
      c.data === c.state.data &&
        c.data.goalType === 2 &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high &&
        c.state.actorId === f.actorId,
      'actual initialized PC fidget frame required',
    )
}

export function _m__p_interruptPcFidget(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      f.actor.deref() === o.player &&
      !_self._p_pcFidgetInterruption &&
      !_self._p_pcFidgetInvocation,
    'actual exclusive PC constructor interruption required',
  )
  _self._p_assertFidget(f, w.plan.cells())
  check(
    !f.state.process && (f.state.flags & 0x8000) === 0,
    'PC in-flight or detached-pose interruption requires its defining owner',
  )
  const external: PcFidgetInterruption = animationFreeze({ work: w, draft, key: f.common.key, stamp: f.stamp }),
    next = animationFreeze({ ...f, state: interruptOriginalFidgetGoalRun(f.state, w.plan.view().clockNative) })
  _self._p_pcFidgetInterruption = external
  w.fidgetsAfter = animationFreeze(w.fidgetsAfter.map(row => (row === f ? next : row)))
  try {
    for (let count = 0; count < 8; count++) {
      const row = _self._p_findFidget(w.fidgetsAfter, f.common.key)
      check(row, 'actual PC cleanup continuation missing')
      const result = _self._p_stepPcFidget(w, row, draft, external)
      if (result.status === 'ended') return
      check(result.status === 'continued', 'PC interruption cannot schedule a new fidget event')
    }
    check(false, 'bounded PC cleanup did not finish')
  } finally {
    _self._p_pcFidgetInterruption = null
  }
}

export function _m_sourcePcFidgetAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const claim = _self._p_pcFidgetAidClaim,
    invocation = _self._p_pcFidgetInvocation,
    { options: o, owned } = _self._p_scope()
  check(
    claim &&
      invocation &&
      claim.owner === owner &&
      owned.aid === owner &&
      claim.token === token &&
      invocation.token === token &&
      claim.draft === draft &&
      invocation.draft === draft &&
      claim.work === invocation.work &&
      claim.cell === invocation.cell,
    'actual transient PC fidget reset claim required',
  )
  _self._p_pcFidgetContext(claim.work, claim.cell, draft, invocation.context, invocation.external)
  const process = invocation.context.state.process
  check(
    (claim.operation === 'cleanup'
      ? invocation.external && process?.origin === 'external' && process.phase === 'reverse-cleanup'
      : invocation.context.state.currentState === (claim.operation === 'reset' ? 2 : 1) &&
        process?.phase === 'callback') && _self._p_pcMotionContent === claim.content,
    'actual goal2 callback/content required',
  )
  check(
    claim.operation !== 'advance'
      ? claim.afterWord === (claim.beforeWord & ~0x7c000) >>> 0
      : claim.afterWord ===
          originalAttackNextCritterFrame(
            claim.beforeWord,
            readOriginalPcCombatStandArt(claim.content, claim.beforeWord).framesPerRotation,
          ),
    'actual semantic PC fidget frame required',
  )
  return animationFreeze({
    operation: claim.operation,
    actor: o.player,
    content: claim.content,
    cell: claim.cell.common.key as object,
    beforeWord: claim.beforeWord,
    afterWord: claim.afterWord,
    combatExit:
      _self._p_pcCombatExitInvocation?.work === claim.work && claim.operation === 'cleanup'
        ? animationFreeze({ ...claim.work.pcCombatExit! })
        : null,
    combatCommand:
      _self._p_pcCombatCommandInvocation?.work === claim.work &&
      !_self._p_pcCombatCommandInvocation.command.enabled &&
      claim.operation === 'cleanup'
        ? animationFreeze({ token: _self._p_pcCombatCommandInvocation.command.token })
        : null,
  })
}

export function _m__p_stagePcFidgetReset(_self: AuthorityOriginalSpellWorld, 
  aid: number,
  draft: ScriptTransactionDraft,
  operation: 'reset' | 'advance' | 'cleanup' = 'reset',
): void {
  const invocation = _self._p_pcFidgetInvocation,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    invocation && invocation.draft === draft && content && !_self._p_pcFidgetAidClaim,
    'actual unreserved PC fidget reset callback required',
  )
  const { work: w, cell: f, context: c, token } = invocation
  _self._p_pcFidgetContext(w, f, draft, c, invocation.external)
  _self._p_assertPcStationaryPose(draft)
  const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
  check(
    Number.isInteger(aid) &&
      aid >= 0 &&
      aid <= 0xffffffff &&
      aid ===
        (operation !== 'advance'
          ? (beforeWord & ~0x7c000) >>> 0
          : originalAttackNextCritterFrame(
              beforeWord,
              readOriginalPcCombatStandArt(content, beforeWord).framesPerRotation,
            )),
    'PC fidget must derive from its actual current word',
  )
  if (operation === 'advance') {
    const delta = readOriginalPcCombatStandDelta(content, aid)
    check(delta[0] === 0 && delta[1] === 0, 'nonzero PC fidget frame delta requires its physical offset owner')
  }
  const commandExit = _self._p_pcCombatCommandInvocation?.work === w && !_self._p_pcCombatCommandInvocation.command.enabled
  if (operation === 'cleanup' && (_self._p_pcCombatExitInvocation?.work === w || commandExit))
    readOriginalPcUnarmedStandArt(content, aid)
  else readOriginalPcCombatStandArt(content, aid)
  const claim = animationFreeze({
    operation,
    owner: owned.aid,
    token,
    work: w,
    cell: f,
    content,
    beforeWord,
    afterWord: aid,
    draft,
  })
  _self._p_pcFidgetAidClaim = claim
  try {
    check(
      (operation === 'reset'
        ? stageAuthorityOriginalPcFidgetReset
        : operation === 'advance'
          ? stageAuthorityOriginalPcFidgetAdvance
          : stageAuthorityOriginalPcFidgetCleanup)(owned.aid, _self, token, draft),
      'destroyed PC cannot install fidget ART',
    )
  } finally {
    _self._p_pcFidgetAidClaim = null
  }
  const actual = readAuthorityOriginalPcFidgetAidWork(owned.aid, _self, draft)
  check(
    actual &&
      actual.cell === f.common.key &&
      actual.beforeWord ===
        (commandExit
          ? w.pcCombatCommand!.beforeWord
          : _self._p_pcCombatExitInvocation?.work === w
            ? w.pcCombatExit!.beforeWord
            : beforeWord) &&
      actual.afterWord === aid,
    'canonical PC fidget word Work differs',
  )
  check(
    w.pcFidgetPresentation.length === 0 &&
      !w.pcAttackPresentation.length &&
      (!w.attackPresentation || _self._p_pcCombatExitInvocation?.work === w),
    'PC fidget reset requires its own frame or exact exit composition',
  )
  w.pcFidgetPresentation = animationFreeze([
    animationFreeze({
      beforeWord,
      afterWord: aid,
      cell: f.common.key as object,
      semantic: operation !== 'advance',
      ...(operation === 'cleanup' ? { cleanup: true } : {}),
      ...(_self._p_pcCombatExitInvocation?.work === w
        ? { nativeStepsBefore: w.attackPresentation?.steps.length ?? 0 }
        : {}),
    }),
  ])
  if (!_self._p_sourceAttack && !w.pcCombatCommand)
    w.pcStationaryServices = (
      require('../AuthorityServer') as typeof import('../AuthorityServer')
    ).readAuthorityServerPcCombatModeServices(_self._p_pcCombatServer!.deref()!, _self, o.player, draft, 'fidget')
}

export function _m__p_stepPcFidget(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, external?: PcFidgetInterruption) {
  _self._p_pcFidgetContext(w, f, draft, undefined, external)
  const { options: o, owned } = _self._p_scope(),
    unsupported = (name: string): never => {
      throw Object.assign(new Error('Original PC fidget: ' + name + ' requires its defining operation owner'), {
        code: 'UNSUPPORTED_ORIGINAL_FIDGET',
      })
    }
  const host: OriginalFidgetGoalHost = {
    guard: body => draft.guard(body),
    validateActor: id => {
      check(id === f.actorId, 'actual PC fidget subject required')
      _self._p_pcFidgetContext(w, f, draft, undefined, external)
    },
    validate: c => _self._p_pcFidgetContext(w, f, draft, c, external),
    recover: (c, row) => {
      _self._p_pcFidgetContext(w, f, draft, c, external)
      check(
        row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8),
        'supported actual fidget operands required',
      )
      for (let i = 0; i < 5; i++) {
        const low = f.data.knownWords[2 + i * 2],
          high = f.data.knownWords[3 + i * 2]
        check(low !== undefined && high !== undefined, 'initialized object operand words required')
        if (low !== 0 || high !== 0)
          check(
            animationApply(animationReferenceResolve, o.references, [animationFreeze({ low, high })])?.entity ===
              o.player && i === 0,
            'actual fidget reference operand changed',
          )
      }
      return 1
    },
    beginAnimation: c => {
      check(!_self._p_pcFidgetInvocation, 'PC fidget callbacks are nonreentrant')
      const token = animationFreeze({})
      _self._p_pcFidgetInvocation = animationFreeze({ token, work: w, cell: f, context: c, draft })
      const current = () => {
          _self._p_pcFidgetContext(w, f, draft, c, external)
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        },
        sameId = (id: string | null) => check(id === f.actorId, 'actual PC fidget operation actor required')
      const animation: OriginalFidgetBeginHost = {
        guard: body => draft.guard(body),
        sourceId: () => f.actorId,
        animationArgument: () => {
          const value = c.data.knownWords[0x12]
          check(value !== undefined, 'actual initialized frame48 operand required')
          return value
        },
        slotFlags: () => c.state.flags,
        setSlotFlags: value => {
          c.state.flags = value
        },
        setFrameIntervalMs: value => {
          w.plan.stageFidgetFrameInterval(f.common.key, value)
          c.state.frameIntervalMs = value
        },
        // This authoritative single-PC Source World owns its current PC;
        // headless nativeLocalPc is the separate legacy UI/audio selector.
        partyAnchor: () => {
          _self._p_pcFidgetContext(w, f, draft, c, external)
          return o.player.sourcePath
        },
        distance: (first, second) => {
          sameId(first)
          sameId(second)
          _self._p_pcFidgetContext(w, f, draft, c, external)
          return 0n
        },
        intField: (id, field) => {
          sameId(id)
          _self._p_pcFidgetContext(w, f, draft, c, external)
          if (field === 1) return current()
          if (field === 0x14f) return 15
          const words = _self.sourceActorWords(o.resources, o.player, draft)
          return field === 0x14 ? words.spellFlags : field === 0xda ? words.critterFlags : words.critterFlags2
        },
        setArtFrame: (aid, frame) => {
          check(frame === 0 && aid === current(), 'actual frame-zero PC ART operand required')
          return (aid & ~0x7c000) >>> 0
        },
        critterAnimation: aid => originalCurrentAidAnimation(aid),
        installAid: (id, aid) => {
          sameId(id)
          _self._p_stagePcFidgetReset(aid, draft)
        },
        artInfo: aid => {
          _self._p_pcFidgetContext(w, f, draft, c, external)
          check(aid === current(), 'actual installed PC fidget ART required')
          const clip = readOriginalPcCombatStandArt(_self._p_pcMotionContent!, aid)
          return { status: 0, fps: clip.rawFps }
        },
        assertion: () => unsupported('begin assertion'),
        debugBreak: () => unsupported('debug break'),
        reportNullGoal: () => unsupported('null goal diagnostic'),
        reportArtFailure: () => unsupported('ART failure diagnostic'),
      }
      try {
        return beginOriginalFidgetAnimation(animation)
      } finally {
        _self._p_pcFidgetInvocation = null
      }
    },
    updateAnimation: c => {
      check(!_self._p_pcFidgetInvocation, 'PC fidget callbacks are nonreentrant')
      const token = animationFreeze({})
      _self._p_pcFidgetInvocation = animationFreeze({ token, work: w, cell: f, context: c, draft })
      const current = () => {
          _self._p_pcFidgetContext(w, f, draft, c, external)
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        },
        sameId = (id: string | null) => check(id === f.actorId, 'actual PC fidget update actor required')
      const animation: OriginalFidgetUpdateHost = {
        guard: body => draft.guard(body),
        sourceId: () => f.actorId,
        slotFlags: () => c.state.flags,
        setSlotFlags: value => {
          c.state.flags = value
        },
        intField: (id, field) => {
          sameId(id)
          _self._p_pcFidgetContext(w, f, draft, c, external)
          if (field === 1) return current()
          if (field === 0x14f) return 15
          const words = _self.sourceActorWords(o.resources, o.player, draft)
          check(field === 0x14 || field === 0xda, 'actual fidget update field required')
          return field === 0x14 ? words.spellFlags : words.critterFlags
        },
        artInfo: aid => {
          check(aid === current(), 'actual PC fidget update ART required')
          const clip = readOriginalPcCombatStandArt(_self._p_pcMotionContent!, aid)
          return { status: 0, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
        },
        artFrame: aid => {
          check(aid === current(), 'actual PC fidget frame operand required')
          return (aid >>> 14) & 31
        },
        advanceArtFrame: id => {
          sameId(id)
          const aid = current(),
            clip = readOriginalPcCombatStandArt(_self._p_pcMotionContent!, aid)
          _self._p_stagePcFidgetReset(originalAttackNextCritterFrame(aid, clip.framesPerRotation), draft, 'advance')
        },
        artType: aid => aid >>> 28,
        voice: (id, kind) => {
          sameId(id)
          _self._p_pcFidgetContext(w, f, draft, c, external)
          check(
            kind === 3 &&
              (animationApply(sourceCombatRead, _self, [draft]) as OriginalSourceCombatState).nativeLocalPc === null,
            'actual headless local-PC voice selector required',
          )
          //4F0ED0 returns-1 before SOUND_EFFECT21 or RNG when40DA50
          //has no legacy local-PC handle, as in this authoritative server.
          return -1
        },
        playVoice: (sound, enabled, id) => {
          sameId(id)
          _self._p_pcFidgetContext(w, f, draft, c, external)
          const pair = _self._p_sourceAttack,
            server = pair && npcCaptureLive(pair.server)
          const policy = pair
            ? (check(server, 'actual Native sound Server required'), pair.readSoundPolicy(server, _self, pair.actor))
            : _self._p_pcCombatOwners().soundPresentation
          check(
            sound === -1 &&
              enabled === 1 &&
              policy === 'server-muted-v1' &&
              _self.sourceCombatState(draft).nativeLocalPc === null,
            'actual absent/muted Source fidget voice required',
          )
          return -1
        },
        assertion: () => unsupported('update assertion'),
        debugBreak: () => unsupported('debug break'),
        reportNullGoal: () => unsupported('null goal diagnostic'),
      }
      try {
        return updateOriginalFidgetAnimation(animation)
      } finally {
        _self._p_pcFidgetInvocation = null
      }
    },
    keepRunning: c => {
      _self._p_pcFidgetContext(w, f, draft, c, external)
      const same = (id: string | null) => {
        check(id === f.actorId, 'actual PC fidget continuation actor required')
        _self._p_pcFidgetContext(w, f, draft, c, external)
      }
      return continueOriginalFidgetAnimation({
        guard: body => draft.guard(body),
        sourceId: () => f.actorId,
        inCombatMode: id => {
          same(id)
          return readOriginalCombatMode(id, {
            guard: body => draft.guard(body),
            intField: (_id, key) => {
              same(_id)
              if (key === 0x14f) return 15
              check(key === 0xda, 'native combat flags required')
              return _self.sourceActorWords(o.resources, o.player, draft).critterFlags
            },
          })
        },
        intField: (id, key) => {
          same(id)
          check(key === 0xdb, 'native fidget continuation flags required')
          return _self.sourceActorWords(o.resources, o.player, draft).critterFlags2
        },
        partyAnchor: () => {
          _self._p_pcFidgetContext(w, f, draft, c, external)
          return o.player.sourcePath
        },
        distance: (a, b) => {
          same(a)
          same(b)
          return 0n
        },
        assertion: () => unsupported('continuation assertion'),
        debugBreak: () => unsupported('continuation debug break'),
      })
    },
    debitAction: () => unsupported('action debit'),
    cleanupRoot: (c, arg) => {
      _self._p_pcFidgetContext(w, f, draft, c, external)
      check(
        external &&
          arg === 1 &&
          c.state.process?.origin === 'external' &&
          c.state.process.phase === 'reverse-cleanup' &&
          (c.state.flags & 0x8000) === 0,
        'actual external PC root cleanup required',
      )
      check(
        _self._p_pcMotion && !hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft) && !_self._p_pcFidgetInvocation,
        'actual unreserved centered PC cleanup pose required',
      )
      _self._p_assertPcStationaryPose(draft)
      const token = animationFreeze({})
      _self._p_pcFidgetInvocation = animationFreeze({ token, work: w, cell: f, context: c, draft, external })
      const selected = () => _self._p_pcFidgetContext(w, f, draft, c, external),
        same = (id: string | null) => {
          selected()
          check(id === f.actorId, 'actual PC cleanup operand required')
        },
        current = () => {
          selected()
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        }
      try {
        return originalAttackCleanup({
          guard: body => draft.guard(body),
          processingMode: () => {
            selected()
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
              'actual PC cleanup processing policy required',
            )
            return _self._p_attackProcessingGate.value
          },
          legacyNetworkFlags: () => {
            selected()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          sourceId: () => f.actorId,
          slotFlags: () => {
            selected()
            return c.state.flags
          },
          intField: (id, key) => {
            same(id)
            if (key === 1) return current()
            check(
              readAuthorityResourceActor(o.resources, o.player, draft).profile === 'original-pc64',
              'actual PC cleanup resource family required',
            )
            return 15
          },
          concealed: id => {
            same(id)
            const value = _self.sourceActorWords(o.resources, o.player, draft).critterFlags & 1
            if (value) return unsupported('concealed PC cleanup artwork')
            return value
          },
          setCurrentAid: (id, aid) => {
            same(id)
            check(aid === originalAttackStandingWord(current(), 0), 'actual PC cleanup standing word required')
            _self._p_stagePcFidgetReset(aid, draft, 'cleanup')
          },
          setScreenOffset: (id, x, y) => {
            same(id)
            check(
              x === 0 && y === 0 && w.pcFidgetPresentation.length === 1 && w.pcFidgetPresentation[0]!.cleanup,
              'actual centered PC cleanup offset setter required',
            )
            const facts = readOriginalSpellActorState(o.resources, o.player, draft)
            check(
              (facts.objectFlags & 0x200008) === 0,
              'PC cleanup text/floater position hooks require their actual owners',
            )
            animationApply(attackPositionInvalidate, o.overlayLights, [o.player, draft])
          },
          sendLegacyUpdate: () => unsupported('legacy PC cleanup packet'),
          assertionFailed: () => unsupported('PC cleanup assertion'),
        })
      } finally {
        _self._p_pcFidgetInvocation = null
      }
    },
    resetPathOnTerminate: () => unsupported('path reset'),
    rawInterruptMode: id => {
      _self._p_pcFidgetContext(w, f, draft, undefined, external)
      check(external && id === f.actorId && o.realtime === true, 'actual realtime PC external cleanup required')
      return 0
    },
    cancelAnimationEvents: id => {
      _self._p_pcFidgetContext(w, f, draft, undefined, external)
      check(
        external && id === f.actorId && f.state.process?.phase === 'cancel-events',
        'actual PC external event cancellation required',
      )
      w.plan.cancelEvents(f.common.key)
    },
    freeSlot: id => {
      _self._p_pcFidgetContext(w, f, draft, undefined, external)
      check(
        external && id === f.actorId && f.state.process?.phase === 'finish',
        'actual PC external slot retirement required',
      )
    },
    afterInterrupt: () => unsupported('post-interrupt'),
    budgetInterrupt: () => unsupported('callback-budget interrupt'),
  }
  const result = stepOriginalFidgetGoalRun(
    f.state,
    f.state.process?.animationNative ?? w.plan.view().clockNative,
    f.state.process?.scheduleBase ?? 'current',
    host,
  )
  if (external && result.status === 'ended') {
    check(
      !result.state.active && result.state.flags === 0 && result.state.process === null,
      'actual completed PC external cleanup required',
    )
    w.plan.release(f.common.key)
    w.fidgetsAfter = animationFreeze(w.fidgetsAfter.filter(row => row !== f))
    return result
  }
  check(
    result.status === 'continued' || (!external && result.status === 'scheduled'),
    'reached PC fidget termination requires its complete lifetime owner',
  )
  const next = animationFreeze({ ...f, state: result.state }),
    after: FidgetCell[] = []
  for (const row of w.fidgetsAfter) npcAppend(after, row === f ? next : row)
  w.fidgetsAfter = animationFreeze(after)
  if (result.status === 'scheduled') {
    w.plan.schedule(f.common.key, result.state.dueNative)
    w.plan.finishEvent(f.common.key)
  }
  return result
}

export function _m__p_stageNpcCorpse(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      _self._p_npcDeathInvocation?.cell === f &&
      _self._p_npcDeathInvocation.work === w &&
      w.phase === 'preparing' &&
      !w.npcCorpse,
    'actual once-only NPC corpse callback required',
  )
  check(
    w.npcDeathAfter?.goal === f &&
      readAuthorityResourceOriginalNpcDeath(o.resources, o.target, draft)?.result === w.npcDeathAfter.result &&
      w.npcDeathAfter.result.outcome === 'completed',
    'actual default NPC death required for corpse flags',
  )
  const actor = o.target,
    base = actor.base,
    flags = base.flags as Flags,
    set = flags._set,
    prototypeId = String(base.prototype),
    prototype = o.manager.prototypes.get(prototypeId)
  check(prototype, 'actual NPC prototype allocation required')
  const prototypeFlags = prototype.base.flags,
    prototypeSet = prototypeFlags._set,
    lease = animationApply(corpseAllocation, o.manager, [actor as unknown as Entity]) as ReturnType<
      Manager['captureEntityAllocation']
    >,
    values = Set.prototype.values,
    clear = Set.prototype.clear,
    add = Set.prototype.add,
    list = (s: Set<string>) => Array.from(animationApply(values, s, []) as IterableIterator<string>),
    before = list(set),
    prototypeBefore = JSON.stringify(list(prototypeSet)),
    actual = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    handle = animationApply(animationReferenceHandle, o.references, [actor])
  check(
    set instanceof Set && prototypeSet instanceof Set && set !== prototypeSet && handle,
    'instance-owned corpse FLAGS and actual Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, actual.ground, [handle]),
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    renderWord = animationApply(corpseRenderRead, o.overlayLights.renderState, [actor]) as number
  let from = animationFreeze({
      map: o.map,
      location: current.pose.location,
      offset: current.facts.screenOffset,
      parent: null,
      facts: current.facts,
    }),
    word = current.facts.baseFlags,
    render = renderWord,
    reordered = false,
    invalidations = 0,
    writeCount = 0
  check(
    current.facts.type === 16 &&
      current.pose.mapId === o.map.id &&
      current.facts.currentArtId === _self._p_actorAnimation!.readPose(actor, draft)!.currentAid,
    'actual current NPC corpse Ground prefix required',
  )
  // This authoritative backend has an explicitly empty native viewport.
  //43DFD0 rejects the location before ART/cache reads. The graphical client
  // owns its separate rendering; these three native invalidations are empty.
  applyOriginalCorpseFlags({
    guard: fn => draft.guard(fn),
    flags: () => word,
    setFlags: next => {
      const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, baseFlags: next }) })
      npcAppend(
        operations,
        animationFreeze({ kind: writeCount++ === 0 ? ('flat' as const) : ('facts' as const), actor, from, to }),
      )
      from = to
      word = next
    },
    renderFlags: () => render,
    setRenderFlags: next => {
      check(next === renderWord, 'corpse404 preserves147')
      animationApply(corpseRenderFlags, o.overlayLights, [actor, draft])
      render = next
    },
    rectangle: () => {
      check(
        ORIGINAL_HEADLESS_CORPSE_VIEWPORT.width === 0 && ORIGINAL_HEADLESS_CORPSE_VIEWPORT.height === 0,
        'explicit empty native viewport required',
      )
      return animationFreeze([0, 0, 0, 0] as const)
    },
    invalidate: rect => {
      check(
        rect.every(v => v === 0),
        'actual empty native viewport required',
      )
      invalidations++
    },
    reorderLoaded: () => {
      check(!reordered, 'once-only loaded corpse reorder required')
      reordered = true
    },
  })
  check(
    writeCount === 2 && reordered && invalidations === 3 && word === (current.facts.baseFlags | 0x404) >>> 0,
    'complete native corpse flag sequence required',
  )
  const after = [...before]
  for (const name of ['Flat', 'NoBlock']) if (!after.includes(name)) after.push(name)
  let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
  const live = () => {
      check(
        lease.isCurrent() &&
          actor.base === base &&
          String(base.prototype) === prototypeId &&
          base.flags === flags &&
          flags._set === set &&
          o.manager.prototypes.get(prototypeId) === prototype &&
          prototype.base.flags === prototypeFlags &&
          prototypeFlags._set === prototypeSet &&
          JSON.stringify(list(prototypeSet)) === prototypeBefore,
        'NPC corpse physical lifetime or prototype changed',
      )
    },
    review = (expected: readonly string[]) => {
      live()
      check(JSON.stringify(list(set)) === JSON.stringify(expected), 'NPC corpse FLAGS changed outside its writer')
    },
    install = (members: readonly string[]) => {
      animationApply(clear, set, [])
      for (const name of members) animationApply(add, set, [name])
    }
  const physical: PreparedAuthoritySpatialMoves = animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'corpse receipt already used')
      review(before)
    },
    apply: () => {
      check(phase === 'prepared', 'corpse receipt already used')
      review(before)
      phase = 'applied'
      install(after)
    },
    preflightRollback: () => {
      check(phase !== 'closed', 'corpse receipt closed')
      review(phase === 'applied' ? after : before)
    },
    rollback: () => {
      check(phase !== 'closed', 'corpse receipt closed')
      review(phase === 'applied' ? after : before)
      if (phase === 'applied') install(before)
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'corpse publication requires apply')
      review(after)
      phase = 'closed'
    },
    discard: () => {
      check(phase === 'prepared' || phase === 'closed', 'applied corpse receipt must roll back')
      phase = 'closed'
    },
  })
  w.npcCorpse = animationFreeze({ physical, operations: animationFreeze(operations), renderWord })
  w.npcDeathAfter = animationFreeze({ ...w.npcDeathAfter!, corpseApplied: true })
}

export function _m__p_prepareNpcCorpse(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  const corpse = w.npcCorpse
  if (!corpse) return undefined
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      !w.attackPresentation &&
      !w.pcDeathPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
    'corpse flags require their separate actual callback',
  )
  const actual = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    participants: PreparedAuthoritySpatialMoves[] = [corpse.physical]
  try {
    npcAppend(participants, animationApply(attackSpatialPrepare, actual.spatial, [corpse.operations]))
    npcAppend(
      participants,
      animationApply(attackPresentationLightFrame, o.overlayLights, [
        { references: o.references, registry: o.manager.entities, draft, operations: [] },
      ]),
    )
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    for (let i = participants.length - 1; i >= 0; i--) participants[i]!.discard()
    throw error
  }
}

export function _m__p_stagePcCorpse(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    _self._p_pcDeathInvocation?.cell === f &&
      _self._p_pcDeathInvocation.work === w &&
      w.phase === 'preparing' &&
      !w.pcCorpse,
    'actual once-only PC corpse callback required',
  )
  check(
    readAuthorityResourceOriginalPcDeath(o.resources, o.player, draft).outcome === 'completed',
    'actual default PC death required for corpse flags',
  )
  const actor = o.player,
    base = actor.base,
    flags = base.flags as Flags,
    set = flags._set,
    prototypeId = String(base.prototype),
    prototype = o.manager.prototypes.get(prototypeId)
  check(prototype, 'actual PC prototype allocation required')
  const prototypeFlags = prototype.base.flags,
    prototypeSet = prototypeFlags._set,
    lease = animationApply(corpseAllocation, o.manager, [actor as unknown as Entity]) as ReturnType<
      Manager['captureEntityAllocation']
    >,
    values = Set.prototype.values,
    clear = Set.prototype.clear,
    add = Set.prototype.add,
    list = (s: Set<string>) => Array.from(animationApply(values, s, []) as IterableIterator<string>),
    before = list(set),
    prototypeBefore = JSON.stringify(list(prototypeSet)),
    actual = pair
      ? (animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
          AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
        >)
      : _self._p_pcCombatOwners(),
    handle = animationApply(animationReferenceHandle, o.references, [actor])
  check(
    set instanceof Set && prototypeSet instanceof Set && set !== prototypeSet && handle,
    'instance-owned corpse FLAGS and actual Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, actual.ground, [handle]),
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    renderWord = animationApply(corpseRenderRead, o.overlayLights.renderState, [actor]) as number
  let from = animationFreeze({
      map: o.map,
      location: current.pose.location,
      offset: current.facts.screenOffset,
      parent: null,
      facts: current.facts,
    }),
    word = current.facts.baseFlags,
    render = renderWord,
    reordered = false,
    invalidations = 0,
    writeCount = 0
  check(
    current.facts.type === 15 &&
      current.pose.mapId === o.map.id &&
      current.facts.currentArtId === peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, actor, draft),
    'actual current PC corpse Ground prefix required',
  )
  // This authoritative backend has an explicitly empty native viewport.
  //43DFD0 rejects the location before ART/cache reads. The graphical client
  // owns its separate rendering; these three native invalidations are empty.
  applyOriginalCorpseFlags({
    guard: fn => draft.guard(fn),
    flags: () => word,
    setFlags: next => {
      const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, baseFlags: next }) })
      npcAppend(
        operations,
        animationFreeze({ kind: writeCount++ === 0 ? ('flat' as const) : ('facts' as const), actor, from, to }),
      )
      from = to
      word = next
    },
    renderFlags: () => render,
    setRenderFlags: next => {
      check(next === renderWord, 'corpse404 preserves147')
      animationApply(corpseRenderFlags, o.overlayLights, [actor, draft])
      render = next
    },
    rectangle: () => {
      check(
        ORIGINAL_HEADLESS_CORPSE_VIEWPORT.width === 0 && ORIGINAL_HEADLESS_CORPSE_VIEWPORT.height === 0,
        'explicit empty native viewport required',
      )
      return animationFreeze([0, 0, 0, 0] as const)
    },
    invalidate: rect => {
      check(
        rect.every(v => v === 0),
        'actual empty native viewport required',
      )
      invalidations++
    },
    reorderLoaded: () => {
      check(!reordered, 'once-only loaded corpse reorder required')
      reordered = true
    },
  })
  check(
    writeCount === 2 && reordered && invalidations === 3 && word === (current.facts.baseFlags | 0x404) >>> 0,
    'complete native corpse flag sequence required',
  )
  const after = [...before]
  for (const name of ['Flat', 'NoBlock']) if (!after.includes(name)) after.push(name)
  let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
  const live = () => {
      check(
        lease.isCurrent() &&
          actor.base === base &&
          String(base.prototype) === prototypeId &&
          base.flags === flags &&
          flags._set === set &&
          o.manager.prototypes.get(prototypeId) === prototype &&
          prototype.base.flags === prototypeFlags &&
          prototypeFlags._set === prototypeSet &&
          JSON.stringify(list(prototypeSet)) === prototypeBefore,
        'PC corpse physical lifetime or prototype changed',
      )
    },
    review = (expected: readonly string[]) => {
      live()
      check(JSON.stringify(list(set)) === JSON.stringify(expected), 'PC corpse FLAGS changed outside its writer')
    },
    install = (members: readonly string[]) => {
      animationApply(clear, set, [])
      for (const name of members) animationApply(add, set, [name])
    }
  const physical: PreparedAuthoritySpatialMoves = animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'corpse receipt already used')
      review(before)
    },
    apply: () => {
      check(phase === 'prepared', 'corpse receipt already used')
      review(before)
      phase = 'applied'
      install(after)
    },
    preflightRollback: () => {
      check(phase !== 'closed', 'corpse receipt closed')
      review(phase === 'applied' ? after : before)
    },
    rollback: () => {
      check(phase !== 'closed', 'corpse receipt closed')
      review(phase === 'applied' ? after : before)
      if (phase === 'applied') install(before)
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'corpse publication requires apply')
      review(after)
      phase = 'closed'
    },
    discard: () => {
      check(phase === 'prepared' || phase === 'closed', 'applied corpse receipt must roll back')
      phase = 'closed'
    },
  })
  w.pcCorpse = animationFreeze({ physical, operations: animationFreeze(operations), renderWord })
}

export function _m__p_preparePcCorpse(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  const corpse = w.pcCorpse
  if (!corpse) return undefined
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    !w.attackPresentation &&
      !w.pcDeathPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
    'corpse flags require their separate actual callback',
  )
  const actual = pair
      ? (animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
          AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
        >)
      : _self._p_pcCombatOwners(),
    participants: PreparedAuthoritySpatialMoves[] = [corpse.physical]
  try {
    npcAppend(participants, animationApply(attackSpatialPrepare, actual.spatial, [corpse.operations]))
    npcAppend(
      participants,
      animationApply(attackPresentationLightFrame, o.overlayLights, [
        { references: o.references, registry: o.manager.entities, draft, operations: [] },
      ]),
    )
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    for (let i = participants.length - 1; i >= 0; i--) participants[i]!.discard()
    throw error
  }
}

export function _m__p_preparePcStrikePresentation(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves {
  const { options: o, owned } = _self._p_scope(),
    word = readAuthorityOriginalPcStrikeAidWork(owned.aid, _self, draft),
    tape = w.pcStrikePresentation
  check(
    word &&
      tape.length > 0 &&
      tape.every(step => step.cell === word.cell) &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatCommand &&
      !w.pcCombatExitPresentation.length &&
      !w.pcDeathPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
    'actual separate PC strike presentation required',
  )
  const services = w.pcStrikeServices
  check(services, 'actual retained PC strike physical services required')
  const handle = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === o.player,
    'actual PC strike physical Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, services.ground, [handle]),
    first = tape[0]!,
    last = tape[tape.length - 1]!
  check(
    current.facts.currentArtId === first.beforeWord &&
      word.beforeWord === first.beforeWord &&
      word.afterWord === last.afterWord &&
      peekAuthorityOriginalCurrentAid(owned.aid, o.player) === first.beforeWord,
    'PC strike Ground/current-word before prefix differs',
  )
  check(
    current.facts.screenOffset[0] === 0 && current.facts.screenOffset[1] === 0,
    'actual centered PC strike pose required',
  )
  let from = animationFreeze({
    map: o.map,
    location: current.pose.location,
    offset: current.facts.screenOffset,
    parent: null,
    facts: current.facts,
  })
  const operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    participants: PreparedAuthoritySpatialMoves[] = []
  for (const entry of tape) {
    check(from.facts.currentArtId === entry.beforeWord, 'ordered PC strike word tape differs')
    const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, currentArtId: entry.afterWord }) })
    npcAppend(operations, animationFreeze({ kind: 'facts' as const, actor: o.player, from, to }))
    from = to
  }
  try {
    services.review()
    npcAppend(participants, animationApply(attackSpatialPrepare, services.spatial, [operations]))
    //43EB30 invalidates even an equal semantic install.43F7F0 writes
    //the frame directly; it must not mint a semantic light invalidation.
    if (tape.some(step => step.semantic)) {
      check(
        animationApply(attackPresentationLightPrefix, o.overlayLights, [draft]),
        'PC strike semantic installs require their actual light invalidation',
      )
      npcAppend(
        participants,
        animationApply(attackPresentationLightFrame, o.overlayLights, [
          {
            references: o.references,
            registry: o.manager.entities,
            draft,
            operations: tape.some(step => step.cleanup)
              ? [{ kind: 'offset', actor: o.player, offset: animationFreeze([0, 0]) }]
              : [],
          },
        ]),
      )
    }
    const pool = animationApply(attackPresentationPoolFinalize, owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    const errors: unknown[] = [error]
    for (let i = participants.length - 1; i >= 0; i--)
      try {
        participants[i]!.discard()
      } catch (cause) {
        npcAppend(errors, cause)
      }
    if (errors.length > 1) throw new AggregateError(errors, 'PC strike physical preparation failed')
    throw error
  }
}

export function _m__p_preparePcCombatCommandPresentation(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves {
  const { options: o, owned } = _self._p_scope(),
    command = w.pcCombatCommand,
    word = readAuthorityOriginalPcCombatCommandAidWork(owned.aid, _self, draft)
  check(
    command &&
      word &&
      word.cell === command.token &&
      w.pcCombatCommandPresentation.length === 2 &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcDeathPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
    'actual complete separate PC command presentation required',
  )
  check(
    w.pcFidgetPresentation.every(step => !command.enabled && step.cleanup),
    'only the actual exit idle cleanup may follow PC command installs',
  )
  const services = w.pcCombatCommandServices
  check(services, 'actual retained PC command physical services required')
  const handle = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === o.player,
    'actual PC command physical Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, services.ground, [handle]),
    tape: readonly Readonly<{ beforeWord: number; afterWord: number; cell: object; cleanup?: boolean }>[] = [
      ...w.pcCombatCommandPresentation,
      ...w.pcFidgetPresentation,
    ],
    first = tape[0]!,
    last = tape[tape.length - 1]!
  check(
    current.facts.currentArtId === first.beforeWord &&
      word.beforeWord === first.beforeWord &&
      word.afterWord === last.afterWord &&
      peekAuthorityOriginalCurrentAid(owned.aid, o.player) === first.beforeWord,
    'PC command Ground/current-word before prefix differs',
  )
  check(
    current.facts.screenOffset[0] === 0 && current.facts.screenOffset[1] === 0,
    'actual centered PC command pose required',
  )
  let from = animationFreeze({
    map: o.map,
    location: current.pose.location,
    offset: current.facts.screenOffset,
    parent: null,
    facts: current.facts,
  })
  const operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    participants: PreparedAuthoritySpatialMoves[] = []
  for (const entry of tape) {
    check(from.facts.currentArtId === entry.beforeWord, 'ordered PC command word tape differs')
    const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, currentArtId: entry.afterWord }) })
    npcAppend(operations, animationFreeze({ kind: 'facts' as const, actor: o.player, from, to }))
    from = to
  }
  try {
    services.review()
    npcAppend(participants, animationApply(attackSpatialPrepare, services.spatial, [operations]))
    check(
      animationApply(attackPresentationLightPrefix, o.overlayLights, [draft]),
      'PC command installs require their actual light invalidation',
    )
    npcAppend(
      participants,
      animationApply(attackPresentationLightFrame, o.overlayLights, [
        {
          references: o.references,
          registry: o.manager.entities,
          draft,
          operations: last.cleanup ? [{ kind: 'offset', actor: o.player, offset: animationFreeze([0, 0]) }] : [],
        },
      ]),
    )
    const pool = animationApply(attackPresentationPoolFinalize, owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    const errors: unknown[] = [error]
    for (let i = participants.length - 1; i >= 0; i--)
      try {
        participants[i]!.discard()
      } catch (cause) {
        npcAppend(errors, cause)
      }
    if (errors.length > 1) throw new AggregateError(errors, 'PC command physical preparation failed')
    throw error
  }
}

export function _m__p_preparePcStationaryPresentation(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
  kind: 'fidget' | 'stun' | 'death' | 'combat-exit' | 'knockdown',
): PreparedAuthoritySpatialMoves {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    exit = kind === 'combat-exit',
    tape = exit
      ? [...w.pcCombatExitPresentation, ...w.pcFidgetPresentation]
      : kind === 'death'
        ? w.pcDeathPresentation
        : kind === 'fidget'
          ? w.pcFidgetPresentation
          : kind === 'knockdown'
            ? w.pcKnockdownPresentation
            : w.pcStunPresentation,
    word = exit
      ? readAuthorityOriginalPcCombatExitAidWork(owned.aid, _self, draft)
      : (kind === 'death'
          ? readAuthorityOriginalPcDeathAidWork
          : kind === 'fidget'
            ? readAuthorityOriginalPcFidgetAidWork
            : kind === 'knockdown'
              ? readAuthorityOriginalPcKnockdownAidWork
              : readAuthorityOriginalPcStunAidWork)(owned.aid, _self, draft)
  check(
    (pair || ((kind === 'fidget' || kind === 'knockdown' || kind === 'death') && _self._p_pcCombatServer)) &&
      word &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length,
    'actual separate PC stationary presentation required',
  )
  if (exit)
    check(
      w.pcCombatExit &&
        word.cell === w.pcCombatExit.token &&
        w.pcCombatExitPresentation.length === 2 &&
        w.pcFidgetPresentation.length <= 1 &&
        w.pcFidgetPresentation.every(step => step.cleanup) &&
        !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length) &&
        !w.pcDeathPresentation.length,
      'actual complete combat exit presentation required',
    )
  else
    check(
      tape.length === 1 && word.cell === tape[0]!.cell && !w.pcCombatExitPresentation.length,
      'actual selected PC callback presentation required',
    )
  const actual = pair
      ? (animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
          AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
        >)
      : kind === 'death'
        ? _self._p_pcCombatOwners()
        : w.pcStationaryServices,
    handle = animationApply(animationReferenceHandle, o.references, [o.player])
  check(actual, 'actual retained PC stationary physical services required')
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === o.player,
    'actual PC stationary presentation Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, actual.ground, [handle]),
    first = tape[0]!,
    last = tape[tape.length - 1]!
  check(
    current.facts.currentArtId === first.beforeWord &&
      word.beforeWord === first.beforeWord &&
      word.afterWord === last.afterWord &&
      peekAuthorityOriginalCurrentAid(owned.aid, o.player) === first.beforeWord,
    'PC stationary Ground/canonical before prefix differs',
  )
  if (last.cleanup)
    check(
      current.facts.screenOffset[0] === 0 && current.facts.screenOffset[1] === 0,
      'PC cleanup requires its actual already-centered physical offset',
    )
  let from = animationFreeze({
    map: o.map,
    location: current.pose.location,
    offset: current.facts.screenOffset,
    parent: null,
    facts: current.facts,
  })
  const operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    participants: PreparedAuthoritySpatialMoves[] = []
  for (const entry of tape) {
    check(from.facts.currentArtId === entry.beforeWord, 'ordered PC stationary AID tape differs')
    const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, currentArtId: entry.afterWord }) })
    npcAppend(operations, animationFreeze({ kind: 'facts' as const, actor: o.player, from, to }))
    from = to
  }
  try {
    const ground = animationApply(attackSpatialPrepare, actual.spatial, [operations]) as PreparedSourceGroundOrder
    npcAppend(participants, ground)
    if (exit && w.adapters.attack) {
      check(pair, 'actual Native combat-exit presentation required')
      check(!_self._p_requestPlanningGround, 'PC exit Ground finalization is nonreentrant')
      const claim = { work: w, native: pair.native, draft, ground }
      _self._p_requestPlanningGround = claim
      try {
        bindAuthorityOriginalAttackRequestPlanningGroundRewind(pair.native, _self, draft)
        if (w.newDeaths.length) bindAuthorityOriginalPcDeathPlanningGroundRewind(pair.native, _self, draft)
      } finally {
        if (_self._p_requestPlanningGround === claim) _self._p_requestPlanningGround = null
      }
    }
    //42CC80 advances through43F7F0, a direct frame write. Only43EB30
    //begin/cleanup installs own semantic light invalidation.
    const semantic =
      exit ||
      (kind === 'knockdown'
        ? w.pcKnockdownPresentation.some(step => step.semantic)
        : kind === 'fidget'
          ? w.pcFidgetPresentation.some(step => step.semantic)
          : kind === 'stun'
            ? w.pcStunPresentation.some(step => step.semantic)
            : w.pcDeathPresentation.some(step => step.semantic))
    if (semantic) {
      check(
        animationApply(attackPresentationLightPrefix, o.overlayLights, [draft]),
        'PC stationary equal-word install requires its actual light invalidation',
      )
      npcAppend(
        participants,
        animationApply(attackPresentationLightFrame, o.overlayLights, [
          {
            references: o.references,
            registry: o.manager.entities,
            draft,
            operations: last.cleanup ? [{ kind: 'offset', actor: o.player, offset: animationFreeze([0, 0]) }] : [],
          },
        ]),
      )
    }
    const pool = animationApply(attackPresentationPoolFinalize, owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = participants.length - 1; i >= 0; i--)
      try {
        participants[i]!.discard()
      } catch (cause) {
        npcAppend(failures, cause)
      }
    if (failures.length > 1)
      throw new AggregateError(failures, 'PC stationary presentation preparation cleanup failed')
    throw error
  }
}

export function _m__p_assertFidget(_self: AuthorityOriginalSpellWorld, f: FidgetCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(c => c.key === f.common.key)
  check(
    actor &&
      actor.sourcePath === f.actorId &&
      cell &&
      cell.slot === f.common.slot &&
      cell.generation === f.common.generation &&
      cell.allocationSerial === f.common.allocationSerial &&
      cell.lane === 'fidget' &&
      cell.subject === f.actorId,
    'fidget payload/common allocation changed',
  )
  _self._p_assertFidgetOperands(f)
}

export function _m__p_assertFidgetOperands(_self: AuthorityOriginalSpellWorld, f: FidgetCell): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref()
  check(
    actor &&
      actor.sourcePath === f.actorId &&
      f.state.actorId === f.actorId &&
      f.data.goalType === 2 &&
      f.state.data.self.low === f.data.self.low &&
      f.state.data.self.high === f.data.self.high &&
      f.notifications.length === 5,
    'actual captured fidget operands required',
  )
  assertManagerPlanningAllocation(
    o.manager,
    (
      animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [f.stamp]) as
        | { stamp: EntityPlanningAllocationStamp }
        | undefined
    )?.stamp ?? f.stamp,
    actor as unknown as Entity,
    o.manager.entities,
  )
  check(
    animationApply(animationReferenceResolve, o.references, [f.data.self])?.entity === actor,
    'fidget actor Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const handle = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      notification = f.notifications[i]!,
      actual = animationApply(fidgetPeek, o.references, [handle]) as OriginalNotificationWrites
    check(
      notification.currentHandle.low === handle.low && notification.currentHandle.high === handle.high,
      'fidget notification operand changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(notification.knownBytes).length &&
        keys.every(key => actual.knownBytes[Number(key)] === notification.knownBytes[Number(key)]),
      'fidget notification differs from its actual Source identity',
    )
  }
}

export function _m__p_releaseNewFidgets(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published: boolean): void {
  const manager = _self._p_options!.manager,
    failures: unknown[] = []
  for (let i = 0; i < w.newFidgets.length; i++) {
    const f = w.newFidgets[i]!
    let keep = false
    if (published)
      for (let j = 0; j < w.fidgetsAfter.length; j++) if (w.fidgetsAfter[j]!.stamp === f.stamp) keep = true
    if (keep) continue
    try {
      _self._p_disposeActorPlanningAllocation(f)
    } catch (error) {
      npcAppend(failures, error)
    }
  }
  w.newFidgets.length = 0
  if (published)
    for (const row of w.fidgetsBefore)
      if (!w.fidgetsAfter.some(after => after.stamp === row.stamp))
        try {
          _self._p_disposeActorPlanningAllocation(row)
        } catch (error) {
          npcAppend(failures, error)
        }
  if (failures.length) throw new AggregateError(failures, 'Fidget allocation lifetime release failed')
}

export function _m__p_stageNpcAttackSubmission(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  p: CommittedProjectile,
  draft: ScriptTransactionDraft,
  c: OriginalProjectileGoalContext,
  actor: AuthorityEntity,
  target: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
  read: AuthorityOriginalSourceAttackReadScope,
): NpcAttackSubmission | null {
  const scope = _self._p_projectileContext(w, p, draft, c),
    o = scope.options,
    impact = w.activeProjectileMotion?.impact
  check(
    impact?.applying &&
      impact.context &&
      actor === o.target &&
      target === scope.pair.actor &&
      scope.recipient === actor &&
      !_self._p_npcImmediateAiInputs &&
      !_self._p_npcImpactFacing,
    'actual resumed defender registration operation required',
  )
  withAuthorityOriginalSourceAttackActiveInputs(scope.pair.inputs, _self, draft, active =>
    check(
      active === read && active.actor() === target && active.target() === actor,
      'actual selected defender registration inputs required',
    ),
  )
  return _self._p_allocateNpcAttackSubmission(w, draft, actor, target, data, read)
}

export function _m__p_stagePcImpactNpcAttackSubmission(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
  target: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
  read: AuthorityOriginalSourceAttackReadScope,
): NpcAttackSubmission | null {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    inv = _self._p_pcStrikeAi
  check(
    pair &&
      inv &&
      inv.work === w &&
      inv.draft === draft &&
      inv.actor === actor &&
      actor === o.target &&
      target === o.player &&
      inv.source === target &&
      inv.slot === null &&
      !inv.tactical,
    'actual selected PC-impact counterattack registration required',
  )
  inv.validate()
  _self.assertPcStrikeServices(target, draft)
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, active =>
    check(
      active === read && active.actor() === pair.actor && active.target() === actor,
      'actual NPC metadata tuple required for PC counterattack',
    ),
  )
  return _self._p_allocateNpcAttackSubmission(w, draft, actor, target, data, read)
}

export function _m__p_allocateNpcAttackSubmission(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
  target: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
  read: AuthorityOriginalSourceAttackReadScope,
): NpcAttackSubmission | null {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      actor === o.target &&
      (target === pair.actor || target === o.player) &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing',
    'actual preparing NPC attack allocation required',
  )
  check(
    o.realtime === true &&
      !_self._p_animationRestore &&
      _self._p_attackActionAccounting.active === false &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'defender turn/legacy registration requires its own owner',
  )
  check(
    data.goalType === 18 && read.intField(actor, 0x14f) === 16 && actor !== o.player,
    'actual NPC Attack18 registration required',
  )
  //40D9F0 compares the legacy local-PC handle. The authoritative headless
  //World has no such handle; object type alone does not decide this branch.
  check(
    (animationApply(sourceCombatRead, _self, [draft]) as OriginalSourceCombatState).nativeLocalPc === null,
    'defender registration needs the actual local-PC notification owner',
  )
  if ((read.intField(actor, 0x13) & 1) !== 0) return null
  const frame = createOriginalAttackRequestFrame(data),
    header = readOriginalAttackGoalTable(18).header
  check(
    animationApply(animationReferenceResolve, o.references, [frame.self])?.entity === actor &&
      animationApply(animationReferenceResolve, o.references, [frame.target])?.entity === target,
    'defender registration operand References changed',
  )
  check(
    header[1] === 3 && header[2] === 0 && header[4] === 0 && data.knownWords[0x1c] === 0,
    'actual nonexcluded Attack18 active-goal contribution required',
  )
  const remaining = _self._p_defenderGoalSlots(w, actor)
  check(
    remaining.slots.every(row => {
      const header = remaining.headers.find(header => header.goal === row.rootGoal)
      return (row.flags & 3) === 1 && row.goalDepth >= 0 && header && header.header8 !== 0
    }),
    'defender prior primary goals require their actual completed interruption',
  )
  const key = w.plan.allocate('attack', actor.sourcePath)
  if (!key) return null
  const pins: NpcAttackSubmission['pins'][number][] = [],
    notifications: OriginalNotificationWrites[] = []
  try {
    for (const [entity, handle] of [
      [actor, frame.self],
      [target, frame.target],
    ] as const) {
      const stamp = captureManagerPlanningAllocation(o.manager, entity as unknown as Entity, o.manager.entities)
      npcAppend(
        pins,
        animationFreeze({
          actor: new WeakRef(entity),
          stamp,
          handle: animationFreeze({ low: handle.low, high: handle.high }),
        }),
      )
    }
    //44D730 copies DATA before the five ordered notification captures.
    for (let i = 0; i < 5; i++) {
      const low = data.knownWords[2 + i * 2],
        high = data.knownWords[3 + i * 2]
      check(low !== undefined && high !== undefined, 'defender notification requires initialized handle words')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const view = w.plan.view(),
      state = createOriginalAttackGoalRun(
        actor.sourcePath,
        frame,
        view.clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      eventId = w.plan.schedule(key, state.dueNative)
    const row: NpcAttackSubmission = {
      common: w.plan.cell(key),
      data,
      state,
      pins: animationFreeze(pins),
      notifications: animationFreeze(notifications),
      dueNative: state.dueNative,
      eventId,
      clockNative: view.clockNative,
      activeGoalContribution: 1,
      queue: view.phase === 'pumping' ? 'pending' : 'main',
      joined: false,
    }
    _self._p_assertNpcAttackSubmission(w, row, draft)
    npcAppend(w.npcAttackSubmissions, row)
    return row
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = pins.length - 1; i >= 0; i--)
      try {
        disposeManagerPlanningAllocation(o.manager, pins[i]!.stamp)
      } catch (cause) {
        npcAppend(failures, cause)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Defender registration allocation cleanup failed')
    throw error
  }
}

export function _m__p_assertNpcAttackSubmission(_self: AuthorityOriginalSpellWorld, w: AnimationWork, row: NpcAttackSubmission, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    cell = w.plan.cell(row.common.key),
    view = w.plan.view(),
    state = row.state,
    frame = state.frames[0]
  check(
    _self._p_animationWork === w && w.draft.deref() === draft && w.phase === 'preparing',
    'actual preparing defender attack submission required',
  )
  check(
    cell.lane === 'attack' &&
      cell.subject === row.common.subject &&
      cell.slot === row.common.slot &&
      cell.generation === row.common.generation &&
      cell.allocationSerial === row.common.allocationSerial,
    'defender common allocation changed',
  )
  check(
    row.pins.length === 2 &&
      row.notifications.length === 5 &&
      row.data.goalType === 18 &&
      state.actorId === cell.subject &&
      state.active &&
      state.currentState === 0 &&
      state.frames.length === 1 &&
      frame?.goal === 18 &&
      state.process === null &&
      (state.flags === 1 || state.flags === 0x41) &&
      state.dueNative === row.dueNative &&
      row.dueNative === row.clockNative + 5,
    'defender initial payload changed',
  )
  for (let i = 0; i < row.pins.length; i++) {
    const pin = row.pins[i]!,
      actor = pin.actor.deref(),
      handle = i === 0 ? frame.self : frame.target
    check(
      actor &&
        handle.low === pin.handle.low &&
        handle.high === pin.handle.high &&
        animationApply(animationReferenceResolve, o.references, [pin.handle])?.entity === actor,
      'defender retained operand Reference changed',
    )
    assertManagerPlanningAllocation(o.manager, pin.stamp, actor as unknown as Entity, o.manager.entities)
    if (i === 0) check(actor.sourcePath === cell.subject && actor === o.target, 'defender allocation subject changed')
    else check(actor === _self._p_sourceAttack?.actor || actor === o.player, 'defender allocation victim changed')
  }
  const event = (row.queue === 'pending' ? view.pending : view.main).find(e => e.eventId === row.eventId)
  check(
    event &&
      event.slot === cell.slot &&
      event.generation === cell.generation &&
      event.allocationSerial === cell.allocationSerial &&
      event.dueNative === row.dueNative,
    'defender registration event changed',
  )
}

export function _m__p_defenderGoalPriority(_self: AuthorityOriginalSpellWorld, w: AnimationWork, actor: AuthorityEntity): number | null {
  const { options: o } = _self._p_scope()
  check(actor === o.target, 'actual declared defender priority actor required')
  const cells = w.plan.cells(actor.sourcePath)
  if (
    !cells.some(
      cell =>
        cell.lane === 'attack' ||
        cell.lane === 'knockdown' ||
        cell.lane === 'stun' ||
        cell.lane === 'damage' ||
        cell.lane === 'fidget' ||
        cell.lane === 'death' ||
        cell.lane === 'turn',
    )
  )
    return null
  const { slots, handle, headers } = _self._p_defenderGoalSlots(w, actor)
  return readOriginalActorGoalPriority(slots, handle, headers)
}
