import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readOriginalPcKnockdownArt,
} from '../OriginalPcMotionContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityPcCorpseDeathNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityNpcCorpseDraftDestroyed,
} from '../AuthorityOriginalNpcCorpse'
import {
  assertAuthorityOriginalPcCombatExitPose,
  assertAuthorityOriginalPcDeathPose,
} from '../AuthorityOriginalPcMotion'
import {
  readAuthoritySourcePcDeathClaim,
  type AuthoritySourcePcDeathResult,
} from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityResourceFinalizingOriginalNpcDeath,
  readAuthorityResourceOriginalNpcDeath,
} from '../AuthorityResources'
import {
  assertAuthoritySourceDeathSpellCleanupExcluded,
} from '../AuthorityOriginalSpellCasting'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  stageAuthorityOriginalPcCombatExitAid,
  readAuthorityOriginalPcCombatExitAidWork,
  readAuthorityOriginalPcCombatExitBody,
} from '../AuthorityOriginalCurrentAid'
import {
  scheduleOriginalCorpseDecay,
  scheduleOriginalCombatFocusWipe,
  expireOriginalCombatFocus,
} from '../../combat/OriginalCritterDeath'
import {
  readOriginalCalendarDateTimeAtElapsed,
} from '../OriginalCalendar'
import {
  originalItemDecayGameSeconds,
} from '../AuthorityOriginalItemDecay'
import {
  createAuthorityBloodBirth,
  setAuthorityPendingBloodOffset,
} from '../AuthorityBloodBirths'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  readOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  readAuthorityNativeNpcDeathClaim,
} from '../AuthorityNativeNpcDamage'
import {
  readOriginalCombatMode,
  leaveOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import {
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  stageOriginalSocialNativeDeathLeader,
} from '../OriginalConversationState'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import {
  withAuthorityOriginalSourceAttackInputs,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidArmor,
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'

import {
  assertAuthoritySourceActorNoActiveEffects,
} from '../AuthorityEyeCandyPool'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
  validateOriginalNpcCombatArt,
} from '../OriginalNpcCombatArtContent'
import {
  findOriginalActorCompatibleGoal,
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
  ScriptCombatFocusEvent,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  assertScriptFinalizingDraft,
  assertScriptHostEventDispatch,
  assertScriptHostEventDiscard,
  readScriptFinalizingCorpseDecayEvents,
  readScriptFinalizingCombatFocusEvents,
  readScriptFinalizingGameClock,
} from '../../../shared/scripting/ScriptEngine'
import {
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  patchOriginalDeathGoalAnimation,
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import AuthorityOriginalPcMotion, {
  assertAuthorityOriginalPcCombatStandPose,
} from '../AuthorityOriginalPcMotion'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid, {
  stageAuthorityOriginalPcDeathHandoff,
  peekAuthorityOriginalNativePcAid,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  requestOriginalDeathAnimation,
  processOriginalCritterDeath,
} from '../../combat/OriginalCritterDeath'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  selectOriginalDeathArt,
  beginOriginalDeathAnimation,
  updateOriginalDeathAnimation,
  applyOriginalDeathEffects,
  finishOriginalDeathAnimation,
  cleanupOriginalDeathAnimation,
  type OriginalDeathAnimationHost,
} from '../../combat/OriginalDeathAnimation'
import {
  createOriginalDeathGoalRun,
  stepOriginalDeathGoalRun,
  type OriginalDeathGoalContext,
  type OriginalDeathGoalHost,
} from '../OriginalDeathGoalRun'
import {
  readOriginalRouteTerrainBlocked,
} from '../OriginalItemBirthTerrain'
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
  type AuthorityOriginalSpellWorldOptions,
  type DeathCell,
  type NpcDeathRuntime,
} from './support'
import {
  attackNativeMetadata,
  attackNativeOwners,
  attackPresentationGroundRead,
  fidgetCapture,
  fidgetDestroyed,
  fidgetPeek,
  npcCorpseOwner,
  pcCombatExit,
  pcCorpseOwner,
  readAuthorityOriginalProjectileImpactDamageOwners,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_stepNpcDeath(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = o.target,
    enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
  check(
    pair &&
      enrollment?.kind === 'native-impact' &&
      enrollment.actor === actor &&
      isOriginalNpcCombatArtContent(enrollment.content),
    'actual NPC death ART/Source owners required',
  )
  const content = enrollment.content
  let retired = false,
    reading: AuthorityOriginalSourceAttackReadScope | null = null
  const missing = (name: string): never => {
      throw Object.assign(new Error('Original NPC death animation: ' + name + ' requires its defining owner'), {
        code: 'UNSUPPORTED_ORIGINAL_NPC_DEATH',
      })
    },
    live = (c?: OriginalDeathGoalContext) => {
      if (!retired) _self._p_npcDeathContext(w, f, draft, c)
      else
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.npcDeathAfter?.goal === f &&
            !w.plan.cells().some(row => row.key === f.key) &&
            w.plan.view().inFlight === null,
          'actual NPC death retirement required',
        )
    },
    same = (id: string | null) => {
      live()
      check(id === f.actorId, 'actual NPC death callback actor required')
    },
    current = (): number => withRead(read => read.intField(actor, 1) >>> 0),
    withRead = <T>(body: (read: AuthorityOriginalSourceAttackReadScope) => T): T => {
      live()
      if (reading) return body(reading)
      const result = withAuthorityOriginalSourceAttackInputs(
        pair.inputs,
        draft,
        read => {
          check(read.target() === actor, 'actual NPC death Source target required')
          reading = read
          try {
            return body(read)
          } finally {
            reading = null
          }
        },
        actor,
      )
      live()
      return result
    },
    location = () => withRead(read => read.location(actor)),
    terrain = (at: Readonly<{ low: number; high: number }>, ignore: 0) => {
      const expected = location()
      check(
        at.low === expected.low && at.high === expected.high && ignore === 0,
        'actual NPC death terrain operands required',
      )
      return readOriginalRouteTerrainBlocked(_self._p_npcDeathTerrain(), o.map.id!, [at.high, at.low], ignore)
    },
    clip = (aid: number) => {
      live()
      const value = readOriginalNpcCombatArtClip(content, aid)
      return animationFreeze({
        framesPerSecond: value.rawFps,
        frameCount: value.framesPerRotation,
        actionFrame: value.actionFrame,
      })
    },
    assertions = { assertion: () => missing('native assertion'), debugBreak: () => missing('native debug break') },
    invoke = (
      c: OriginalDeathGoalContext,
      operation: 'select' | 'begin' | 'update' | 'effects' | 'finish' | 'cleanup',
    ): number => {
      live(c)
      check(!_self._p_npcDeathInvocation, 'NPC death callbacks are nonreentrant')
      _self._p_npcDeathInvocation = animationFreeze({ work: w, cell: f, context: c, draft })
      try {
        if (operation === 'select')
          return withRead(read =>
            selectOriginalDeathArt(
              {
                guard: fn => draft.guard(fn),
                ...assertions,
                requestedAnimation: () => c.data.knownWords[30]!,
                controlledPc: () => o.player.sourcePath,
                pcFlags: id => {
                  check(id === o.player.sourcePath, 'actual controlled PC death-selection flags required')
                  return read.controlledPcFlags()
                },
                forceNormalDeath: () => _self._p_pcDeathPolicy.forceNormalDeath,
                leaveCombatMode: id => {
                  same(id)
                  _self._p_leaveDefenderCombatMode(pair.native, draft, read, () => live(c))
                },
                currentAid: id => {
                  same(id)
                  return read.intField(actor, 1) >>> 0
                },
                setAnimation: (aid, animation) => ((aid & ~0x7c0) | ((animation & 31) << 6)) >>> 0,
                setFrame: (aid, frame) => {
                  check(frame === 0, 'actual NPC death selected frame0 required')
                  return (aid & ~0x7c000) >>> 0
                },
                artMissing: aid => validateOriginalNpcCombatArt(content, aid),
                missingDeathArt: () => missing('uncaptured death ART fallback'),
                failedSelection: () => missing('death ART selection failure'),
                setCurrentAid: (id, aid) => {
                  same(id)
                  _self._p_stageNpcDeathWord(w, f, c, draft, read, 'select', aid)
                },
                setFrameAid: aid => {
                  check(aid === current(), 'actual selected NPC death frame ART required')
                  c.state.frameAid = aid
                },
              },
              f.actorId,
            ),
          )
        if (operation === 'begin' || operation === 'update')
          return withRead(read => {
            const host: OriginalDeathAnimationHost = {
              guard: fn => draft.guard(fn),
              ...assertions,
              nullGoalWarning: () => missing('null goal warning'),
              objectType: id => {
                same(id)
                return read.intField(actor, 0x14f)
              },
              currentAid: id => {
                same(id)
                return read.intField(actor, 1) >>> 0
              },
              artAnimation: originalCurrentAidAnimation,
              artFrame: aid => (aid >>> 14) & 31,
              operandAid: () => c.state.frameAid,
              setFrame: (aid, frame) => {
                check(frame === 0, 'actual NPC death begin frame0 required')
                return (aid & ~0x7c000) >>> 0
              },
              actorSound: (id, selector) => {
                same(id)
                return lookupOriginalActorSound(
                  {
                    guard: fn => draft.guard(fn),
                    objectType: () => read.intField(actor, 0x14f),
                    currentPc: () => _self.sourceCombatState(draft).nativeLocalPc,
                    objectFlags: () => read.intField(actor, 0x13),
                    soundEffect: () => read.intField(actor, 0x21),
                  },
                  id,
                  selector,
                )
              },
              playSound: (_sound, volume, id) => {
                same(id)
                const server = npcCaptureLive(pair.server)
                check(
                  server && volume === 1 && pair.readSoundPolicy(server, _self, pair.actor) === 'server-muted-v1',
                  'actual muted NPC death audio required',
                )
                return -1
              },
              setCurrentAid: (id, aid) => {
                same(id)
                _self._p_stageNpcDeathWord(w, f, c, draft, read, 'begin', aid)
              },
              clip,
              failedClip: () => missing('captured clip lookup failed'),
              setFrameInterval: value => {
                live(c)
                w.plan.stageDeathFrameInterval(f.common!.key, value)
                c.state.frameIntervalMs = value
              },
              slotFlags: () => c.state.flags,
              setSlotFlags: value => {
                c.state.flags = value
              },
              lastFrameQuery: aid => {
                check(aid === current() && [2, 12, 13].includes(aid >>> 28), 'actual terminal NPC death ART required')
              },
              incrementCurrentAid: id => {
                same(id)
                _self._p_stageNpcDeathWord(
                  w,
                  f,
                  c,
                  draft,
                  read,
                  'advance',
                  ((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0,
                )
              },
            }
            return operation === 'begin'
              ? beginOriginalDeathAnimation(host, f.actorId)
              : updateOriginalDeathAnimation(host, f.actorId)
          })
        if (operation === 'effects')
          return applyOriginalDeathEffects(
            {
              guard: fn => draft.guard(fn),
              ...assertions,
              location: id => {
                same(id)
                return location()
              },
              terrainBlocked: terrain,
              applyBloodEffect: id => {
                same(id)
                _self._p_applyNpcDeathBlood(w, f, draft)
              },
            },
            f.actorId,
          )
        if (operation === 'finish')
          return finishOriginalDeathAnimation(
            {
              guard: fn => draft.guard(fn),
              ...assertions,
              slotFlags: () => c.state.flags,
              isDead: id => {
                same(id)
                return Number(originalCritterIsDead(readAuthorityResourceActor(o.resources, actor, draft).hitPoints))
              },
              applyObjectFlags: (id, mask) => {
                same(id)
                check(mask === 0x404, 'actual NPC corpse404 required')
                _self._p_stageNpcCorpse(w, f, draft)
              },
              multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              isControlledPc: id => {
                same(id)
                check(
                  _self.sourceCombatState(draft).nativeLocalPc === null,
                  'actual headless local-PC selector required',
                )
                return 0
              },
              notifyLocalPcDeath: () => missing('local PC death UI'),
              triggerVictimWornDeathEffects: (killer, id) => {
                same(id)
                check(killer === null, 'actual animation finish worn-death null killer required')
                withRead(read => {
                  for (let slot = 1000; slot <= 1008; slot++) {
                    const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
                    if (item)
                      check(
                        read.intField(item, 100) === 10000,
                        'NPC finish worn spell requires its actual caster owner',
                      )
                  }
                })
              },
            },
            f.actorId,
          )
        return withRead(read =>
          cleanupOriginalDeathAnimation(
            {
              guard: fn => draft.guard(fn),
              ...assertions,
              slotFlags: () => c.state.flags,
              mapClearing: () => {
                live(c)
                check(_self._p_attackProcessingGate.value === 0, 'actual active NPC death map required')
                return 0
              },
              currentAid: id => {
                same(id)
                return read.intField(actor, 1) >>> 0
              },
              clip,
              artFrame: aid => (aid >>> 14) & 31,
              setFrame: (aid, frame) => ((aid & ~0x7c000) | ((frame & 31) << 14)) >>> 0,
              setCurrentAid: (id, aid) => {
                same(id)
                _self._p_stageNpcDeathWord(w, f, c, draft, read, 'cleanup', aid)
              },
              location: id => {
                same(id)
                return read.location(actor)
              },
              terrainBlocked: terrain,
              destroyActor: () => missing('blocked-terrain destruction'),
            },
            f.actorId,
          ),
        )
      } finally {
        _self._p_npcDeathInvocation = null
      }
    },
    host: OriginalDeathGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: id => same(id),
      validate: live,
      recover: (c, row) => {
        live(c)
        check(
          row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8),
          'actual NPC death operands required',
        )
        return 1
      },
      selectDeathArt: c => invoke(c, 'select'),
      beginAnimation: c => invoke(c, 'begin'),
      updateAnimation: c => invoke(c, 'update'),
      applyDeathEffects: c => invoke(c, 'effects'),
      finishDeath: c => invoke(c, 'finish'),
      needsGetUp: c => {
        live(c)
        return withRead(read =>
          Number(
            (read.intField(actor, 0x13) & 3) === 0 &&
              originalCurrentAidAnimation(read.intField(actor, 1) >>> 0) === 7,
          ),
        )
      },
      needsUnconceal: c => {
        live(c)
        check(
          (_self.sourceActorWords(o.resources, actor, draft).critterFlags & 1) === 0,
          'concealed NPC death needs its actual unconceal owner',
        )
        return 0
      },
      debitAction: (c, cost) => {
        live(c)
        check(
          cost === 4 && !_self._p_impactPcPolicy.localTurnActorEnabled,
          'actual disabled local NPC death accounting required',
        )
        return 1
      },
      cleanupRoot: (c, arg) => {
        check(arg === 1, 'actual death cleanup argument required')
        return invoke(c, 'cleanup')
      },
      resetPathOnTerminate: c => {
        live(c)
        w.plan.resetDeathPathOnTerminate(f.common!.key)
      },
      rawInterruptMode: id => {
        same(id)
        check(_self._p_attackProcessingGate.value === 0, 'actual NPC death processing policy required')
        return 0
      },
      cancelAnimationEvents: id => {
        same(id)
        w.plan.cancelEvents(f.common!.key)
      },
      freeSlot: id => same(id),
      afterInterrupt: id => {
        same(id)
        w.plan.finishEvent(f.common!.key)
        w.plan.release(f.common!.key)
        retired = true
        live()
        continueOriginalActorAfterInterrupt({
          guard: fn => draft.guard(fn),
          sourceId: () => f.actorId,
          objectType: () => 16,
          localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
          combatMode: () => Number((_self.sourceActorWords(o.resources, actor, draft).critterFlags & 0x40000) !== 0),
          critterFlags2: () => _self.sourceActorWords(o.resources, actor, draft).critterFlags2,
          startFidget: () => missing('post-death idle construction'),
        })
      },
      budgetInterrupt: () => missing('callback-budget interruption'),
    }
  const process = f.state.process,
    result = stepOriginalDeathGoalRun(
      f.state,
      process?.animationNative ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  check(
    result.status === 'continued' || result.status === 'scheduled' || result.status === 'ended',
    'actual NPC death continuation required',
  )
  if (result.status === 'ended')
    check(retired && !result.state.active && !result.state.process, 'actual NPC death slot retirement required')
  else check(!retired, 'live NPC death retired its slot')
  w.npcDeathAfter = animationFreeze({ ...w.npcDeathAfter!, goal: animationFreeze({ ...f, state: result.state }) })
  if (result.status === 'scheduled') {
    w.plan.schedule(f.common!.key, result.state.dueNative)
    w.plan.finishEvent(f.common!.key)
  }
  return animationFreeze({ status: result.status, operation: result.operation })
}

export function _m__p_applyNpcDeathBlood(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft): void {
  _self._p_npcDeathContext(w, f, draft)
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && _self._p_npcDeathInvocation?.cell === f, 'actual NPC death blood callback required')
  if (_self._p_pcDeathPolicy.forceNormalDeath !== 0) return
  const captured = withAuthorityOriginalSourceAttackInputs(
    pair.inputs,
    draft,
    read => {
      check(read.target() === o.target && read.intField(o.target, 0x14f) === 16, 'actual NPC blood target required')
      const da = read.intField(o.target, 0xda) >>> 0,
        db = read.intField(o.target, 0xdb) >>> 0,
        spell = read.intField(o.target, 0x14) >>> 0
      if ((da & 0x20000004) !== 0 || (db & 0x400) !== 0 || (spell & 0x10000) !== 0) return null
      return animationFreeze({ at: read.location(o.target), aid: read.intField(o.target, 1) >>> 0 })
    },
    o.target,
  )
  if (!captured) return
  check(
    _self._p_attackRangedEnvironment.multiplayerFlags === 0 && _self._p_pcDeathPolicy.staticBlood === 0,
    'actual offline animated NPC blood policy required',
  )
  const { at, aid } = captured,
    services = _self._p_bloodServices(),
    handle = animationApply(animationReferenceHandle, o.references, [o.target])
  check(handle, 'actual NPC blood Reference required')
  const ground = animationApply(attackPresentationGroundRead, services.ground, [handle])
  check(
    ground.pose.location[0] === at.high && ground.pose.location[1] === at.low,
    'actual NPC blood location required',
  )
  check(!w.deathBloodOrigin, 'one actual blood constructor per death callback required')
  w.deathBloodOrigin = f
  const blood = createAuthorityBloodBirth(services.owner, 4028, o.map.id!, [at.high, at.low], draft)
  setAuthorityPendingBloodOffset(services.owner, blood, ground.facts.screenOffset, draft)
  originalCurrentAidArmor(aid)
  check(
    _self.requestBloodAnimation(services.owner, blood, draft) === 1,
    'NPC blood animation allocation failure requires its destruction owner',
  )
  check(_self.requestBloodDecay(services.owner, blood, draft) === 1, 'actual NPC blood decay request required')
}

export function _m_npcDeathStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o } = _self._p_scope()
  check(!_self._p_animationWork && !_self._p_animationRestore, 'NPC death observation requires completed commit')
  const row = _self._p_npcDeath
  if (!row) return null
  const actual = readAuthorityResourceOriginalNpcDeath(o.resources, o.target)
  check(actual && actual.result === row.result, 'NPC death observation lost its Resource owner')
  return animationFreeze({
    actorId: row.actorId,
    killerId: row.killerId,
    result: row.result,
    corpseApplied: row.corpseApplied,
    focusRequests: row.focusRequests,
    goal: row.goal
      ? animationFreeze({
          state: row.goal.state,
          cell:
            row.goal.common && (row.goal.state.active || row.goal.state.process !== null)
              ? animationFreeze({
                  slot: row.goal.common.slot,
                  generation: row.goal.common.generation,
                  allocationSerial: row.goal.common.allocationSerial,
                })
              : null,
        })
      : null,
  })
}

export function _m_validateNpcDeathQueues(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  const w = _self._p_animationWork,
    row = w?.draft.deref() === draft ? w.npcDeathAfter : _self._p_npcDeath,
    focus = readScriptFinalizingCombatFocusEvents(o.scripts.engine, draft)
  if (!row) {
    check(focus.length === 0, 'Type26 requires its actual NPC death lifecycle owner')
    return
  }
  const actual = readAuthorityResourceFinalizingOriginalNpcDeath(o.resources, o.target, draft)
  check(
    actual && actual.result === row.result && row.actorId === o.target.sourcePath,
    'NPC death queues require the completed Resource kernel',
  )
  const corpse = readScriptFinalizingCorpseDecayEvents(o.scripts.engine, draft).filter(
      value => value.event.holderId === row.actorId,
    ),
    requests = row.focusRequests
  check(focus.length === requests.length, 'NPC combat-focus queue lost its actual requests')
  const ordered = [...focus].sort((a, b) => a.dueMs - b.dueMs),
    expected = [...requests].sort((a, b) => a.dueMs - b.dueMs)
  for (let i = 0; i < ordered.length; i++) {
    const event = ordered[i]!,
      request = expected[i]!
    check(
      event.event.holderId === row.actorId &&
        event.event.nativeType === 26 &&
        event.event.scheduledAtSeconds === request.scheduledAtSeconds &&
        event.dueMs === request.dueMs,
      'NPC combat-focus queue differs from its defining request',
    )
    check(
      _self._p_npcDeathCalendar() &&
        originalItemDecayGameSeconds(
          readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), request.dueMs - 600000),
        ) === request.scheduledAtSeconds,
      'NPC combat-focus clock differs from native game seconds',
    )
  }
  if (row.result.outcome === 'vetoed') {
    check(requests.length === 0 && corpse.length === 0, 'Dying veto cannot retain default NPC death timers')
    return
  }
  const decay = row.result.decay
  const consumed = _self._p_sourceAttack ? (_self.npcCorpseOwner()?.consumed(draft) ?? false) : false
  // Gameplay draft methods are revoked before finalization. Read the exact
  // Script candidate clock through its authenticated finalization observer;
  // Resources may still retain the preceding accepted frame's clock.
  if (consumed)
    check(
      decay &&
        decay.dueMs <= readScriptFinalizingGameClock(o.scripts.engine, draft) &&
        row.corpseApplied &&
        row.goal &&
        !row.goal.state.active &&
        !row.goal.state.process,
      'consumed NPC corpse lost its due ended death',
    )
  check(corpse.length === (decay === null || consumed ? 0 : 1), 'NPC corpse queue lost its actual initial request')
  if (decay && !consumed) {
    const event = corpse[0]!
    check(
      event.event.nativeType === 24 &&
        event.event.scheduledAtSeconds === decay.scheduledAtSeconds &&
        event.dueMs === decay.dueMs,
      'NPC corpse queue differs from its defining request',
    )
    check(
      originalItemDecayGameSeconds(
        readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), decay.dueMs - 86400000),
      ) === decay.scheduledAtSeconds,
      'NPC corpse clock differs from native game seconds',
    )
  }
}

export function _m_dispatchNpcCombatFocus(_self: AuthorityOriginalSpellWorld, event: Readonly<ScriptCombatFocusEvent>, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  assertScriptHostEventDispatch(o.scripts.engine, draft, event)
  draft.guard(() => {
    const w = _self._p_animationDraft(draft),
      row = w.npcDeathAfter
    check(
      pair &&
        row &&
        row.actorId === event.holderId &&
        event.kind === 'original-combat-focus' &&
        event.nativeType === 26,
      'actual NPC death focus event required',
    )
    const actual = readAuthorityResourceOriginalNpcDeath(o.resources, o.target, draft)
    check(actual && actual.result === row.result, 'NPC focus event lost its actual death Resource owner')
    const index = row.focusRequests.findIndex(
      value => value.scheduledAtSeconds === event.scheduledAtSeconds && value.dueMs <= draft.gameClockMs(),
    )
    check(index >= 0, 'NPC focus event lost its actual request')
    const remaining = row.focusRequests.filter((_, i) => i !== index)
    const result = expireOriginalCombatFocus(
      {
        guard: fn => draft.guard(fn),
        isDead: id => {
          check(id === row.actorId, 'actual focus holder required')
          return Number(originalCritterIsDead(readAuthorityResourceActor(o.resources, o.target, draft).hitPoints))
        },
        combatFocus: id => {
          check(id === row.actorId, 'actual focus holder required')
          return readOriginalNpcReactionActor(w.npcReactionAfter, id).combatFocusId
        },
        distance: (id, focus) => {
          check(
            id === row.actorId && focus === pair.actor.sourcePath,
            'focus distance requires the actual retained Source pair',
          )
          return withAuthorityOriginalSourceAttackInputs(
            pair.inputs,
            draft,
            read => {
              check(read.target() === o.target, 'actual dead focus holder Source required')
              const a = read.location(o.target),
                b = read.location(pair.actor)
              return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
            },
            o.target,
          )
        },
        reschedule: id =>
          scheduleOriginalCombatFocusWipe(
            {
              guard: fn => draft.guard(fn),
              isPrototype: () => 0,
              gameSeconds: () =>
                originalItemDecayGameSeconds(
                  readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), draft.gameClockMs()),
                ),
              schedule: (next, delay) => {
                check(
                  id === row.actorId && next.victim === id && delay === 600000,
                  'actual repeated NPC focus request required',
                )
                draft.enqueueHostEvent(
                  {
                    kind: 'original-combat-focus',
                    nativeType: 26,
                    holderId: id,
                    scheduledAtSeconds: next.scheduledAtSeconds,
                  },
                  delay,
                )
                remaining.push(
                  animationFreeze({
                    scheduledAtSeconds: next.scheduledAtSeconds,
                    dueMs: draft.gameClockMs() + delay,
                  }),
                )
                return 1
              },
            },
            id,
          ),
        setCombatFocus: (id, value) => {
          check(id === row.actorId && value === null, 'actual expired NPC focus clear required')
          w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, id, { combatFocusId: null })
        },
      },
      event.holderId,
    )
    check(result === 1, 'actual NPC focus callback return required')
    _self._p_completeNpcFocus(w, row, remaining)
  })
}

export function _m_discardNpcCombatFocus(_self: AuthorityOriginalSpellWorld, event: Readonly<ScriptCombatFocusEvent>, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  assertScriptHostEventDiscard(o.scripts.engine, draft, event)
  draft.guard(() => {
    const owner = _self.npcCorpseOwner()
    check(
      owner &&
        readAuthorityNpcCorpseDraftDestroyed(owner, draft) &&
        event.kind === 'original-combat-focus' &&
        event.nativeType === 26 &&
        event.holderId === o.target.sourcePath,
      'actual destroyed NPC focus tombstone required',
    )
    const w = _self._p_animationDraft(draft),
      row = w.npcDeathAfter,
      resource = readAuthorityResourceOriginalNpcDeath(o.resources, o.target, draft)
    check(row && resource?.result === row.result, 'discarded NPC focus lost its actual death owner')
    const index = row.focusRequests.findIndex(
      value => value.scheduledAtSeconds === event.scheduledAtSeconds && value.dueMs <= draft.gameClockMs(),
    )
    check(index >= 0, 'discarded NPC focus lost its actual request')
    _self._p_completeNpcFocus(
      w,
      row,
      row.focusRequests.filter((_, i) => i !== index),
    )
  })
}

export function _m__p_completeNpcFocus(_self: AuthorityOriginalSpellWorld, 
  work: AnimationWork,
  before: NpcDeathRuntime,
  requests: readonly NpcDeathRuntime['focusRequests'][number][],
): void {
  check(
    work.npcDeathAfter === before && _self._p_animationWork === work && work.phase === 'preparing',
    'actual current NPC focus completion required',
  )
  const after = animationFreeze({ ...before, focusRequests: animationFreeze(requests) })
  let completions = _self._p_npcFocusCompletions.get(work)
  if (!completions) {
    completions = []
    _self._p_npcFocusCompletions.set(work, completions)
  }
  completions.push(animationFreeze({ before, after }))
  work.npcDeathAfter = after
}

export function _m__p_stageNpcDeathLeader(_self: AuthorityOriginalSpellWorld, 
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  check(!_self._p_npcDeathLeaderWrite, 'NPC death leader writes are nonreentrant')
  _self._p_npcDeathLeaderWrite = animationFreeze({ social, actor, draft })
  try {
    stageOriginalSocialNativeDeathLeader(social, _self, actor, draft)
  } finally {
    _self._p_npcDeathLeaderWrite = null
  }
}

export function _m_npcDeathLeaderClaim(_self: AuthorityOriginalSpellWorld, 
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): Readonly<{ previousLeader: null }> {
  const inv = _self._p_npcDefaultDeath,
    claim = _self._p_npcDeathLeaderWrite,
    { options: o } = _self._p_scope()
  check(
    inv &&
      claim &&
      inv.actor === actor &&
      actor === o.target &&
      o.social === social &&
      claim.social === social &&
      claim.actor === actor &&
      claim.draft === draft &&
      inv.draft === draft,
    'actual transient NPC death leader setter required',
  )
  readAuthorityNativeNpcDeathClaim(inv.coordinator, _self, inv.native, inv.token, draft)
  return animationFreeze({ previousLeader: null })
}

export function _m_processPcDeath(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative | null,
  coordinator: AuthoritySourcePcScriptDamage,
  token: object,
  draft: ScriptTransactionDraft,
): AuthoritySourcePcDeathResult {
  if (native) animationApply(attackNativeOwners, _self, [native])
  else _self._p_pcCombatOwners()
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      (native ? pair?.native === native : !pair) && !_self._p_pcDefaultDeath && _self._p_casting,
      'actual unreserved PC death runtime required',
    )
    const server = pair ? npcCaptureLive(pair.server) : _self._p_pcCombatServer?.deref()
    check(
      server &&
        (pair
          ? pair.readDamageCoordinator(server, _self, pair.actor)
          : server.readSourcePcFatigueCoordinator(_self, o.player)) === coordinator,
      'actual factory PC damage owner required',
    )
    const claim = readAuthoritySourcePcDeathClaim(coordinator, _self, native, token, draft)
    check(claim.actor === o.player && claim.resources === o.resources, 'actual PC death Resource tuple required')
    if (!native) {
      const striker = _self._p_pcStrikeInvocation,
        wearer = striker?.targetRead?.actor()
      check(wearer && wearer.sourcePath === claim.killer, 'actual Electrical Shield wearer required')
      _self.assertIndependentNpcMelee(wearer, draft)
      check(server.pcCorpseOwner(_self), 'standalone death requires its corpse owner')
    }
    const inv = animationFreeze({ native, coordinator, token, draft })
    _self._p_pcDefaultDeath = inv
    let second: number | null = null,
      decay: AuthoritySourcePcDeathResult['decay'] = null
    const live = () => {
        check(_self._p_pcDefaultDeath === inv, 'PC death invocation ended')
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      },
      same = (id: string) => {
        live()
        check(id === o.player.sourcePath, 'actual PC death operand required')
      },
      missing =
        (name: string) =>
        (..._args: unknown[]): never => {
          live()
          throw Object.assign(new Error('Original PC death: ' + name + ' requires its defining owner'), {
            code: 'UNSUPPORTED_ORIGINAL_PC_DEATH',
          })
        },
      seconds = () => {
        live()
        const calendar = _self._p_bloodServices().calendar
        check(calendar, 'actual PC death Calendar required')
        return originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(calendar, draft.gameClockMs()))
      }
    try {
      const outcome = processOriginalCritterDeath(
        {
          guard: fn => draft.guard(fn),
          trimPendingEffects: id => {
            same(id)
            claim.trim()
          },
          objectEvent: (triggerer, attachee, extra, event, arg) => {
            same(attachee)
            check(
              triggerer === claim.killer && extra === null && event === 12 && arg === 0,
              'actual PC Dying12 operands required',
            )
            return claim.hook()
          },
          intField: (id, field) => {
            same(id)
            if (field === 0x13) return claim.flags()
            if (field === 0x14f) return 15
            if (field === 0xdb) return _self.sourceActorWords(o.resources, o.player, draft).critterFlags2
            return missing('NPC experience field')()
          },
          setIntField: (id, field, value) => {
            same(id)
            check(
              field === 0xf4 && second === null && value >= 0 && value < 60,
              'actual once-only PC death second required',
            )
            second = value
          },
          leaveCombatMode: id => {
            same(id)
            const w = _self._p_animationWork
            if (!native) {
              check(w && w === _self._p_pcStrikeInvocation?.work, 'standalone death must exit during the actual strike')
              w.combatAfter = animationFreeze({
                ...w.combatAfter,
                pcCritterFlags: w.combatAfter.pcCritterFlags & ~0x40000,
              })
              return
            }
            if (w?.activeProjectileMotion || w?.projectileMotions.length || w?.attackPresentation) {
              const row = w.activeProjectileMotion,
                impact = row?.impact,
                body = peekAuthorityOriginalNativePcAid(owned.aid, _self, native),
                resources = readAuthorityResourceActor(o.resources, o.player, draft)
              check(
                row &&
                  impact?.applying &&
                  w.projectileMotions.length === 1 &&
                  w.projectileMotions[0] === row &&
                  !w.attackPresentation &&
                  resources.life === 'dead' &&
                  claim.killer === impact.context.field30Id,
                'mixed projectile death requires its actual victim',
              )
              readAuthorityOriginalProjectileImpactDamageOwners(_self, native, coordinator, impact.context, draft)
              const fall = w.pcActionsAfter.find(action => action.common.key === body.knockdownCell)
              if (fall) _self._p_assertPcAction(fall, w.plan.cells())
              const animation = originalCurrentAidAnimation(body.word),
                goal = fall?.state.frames.at(-1)?.goal
              check(
                (resources.fatiguePoints < 1 &&
                  animation === 7 &&
                  (body.prone !== null ||
                    (fall?.kind === 'knockdown' && fall.state.frames.length === 1 && goal === 62))) ||
                  (resources.fatiguePoints > 0 &&
                    body.prone === null &&
                    fall?.kind === 'knockdown' &&
                    fall.state.frames.length === 1 &&
                    goal === 63 &&
                    (animation === 7 || animation === 8)),
                'projectile death requires its actual fallen or recovering owner',
              )
            }
            _self.leavePcCombatMode(native, draft)
          },
          secondWithinMinute: () => {
            live()
            const calendar = _self._p_bloodServices().calendar
            check(calendar, 'actual PC death Calendar required')
            return (
              Math.floor(
                (readOriginalCalendarDateTimeAtElapsed(calendar, draft.gameClockMs()).milliseconds >>> 0) / 1000,
              ) % 60
            )
          },
          stopSpells: id => {
            same(id)
            check(
              (_self.sourceActorWords(o.resources, o.player, draft).spellFlags & 0x4000) === 0,
              'inventory spill on death needs its actual spell-list writer',
            )
            assertAuthoritySourceDeathSpellCleanupExcluded(
              _self._p_casting!,
              owned.backend,
              {
                manager: o.manager,
                map: o.map,
                player: o.player,
                scripts: o.scripts,
                references: o.references,
                resources: o.resources,
              },
              o.player,
              draft,
            )
            assertAuthoritySourceActorNoActiveEffects(
              owned.pool,
              o.map,
              {
                profile: 'selected-source-salve-current-words-v1',
                maps: o.maps,
                currentAid: owned.aid,
                resources: o.resources,
                scripts: o.scripts,
                lights: o.overlayLights,
              },
              o.player,
            )
          },
          refreshTurnBasedActor: id => {
            same(id)
            check(
              o.realtime === true &&
                !_self._p_attackActionAccounting.active &&
                !_self._p_impactPcPolicy.localTurnActorEnabled,
              'actual disabled local-turn actor required',
            )
          },
          pcDeath: id => {
            same(id)
            check(
              _self._p_attackRangedEnvironment.multiplayerFlags === 0,
              'legacy network PC inventory death requires its defining owner',
            )
          },
          currentAid: id => {
            same(id)
            return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
          },
          artWeapon: aid => aid & 7,
          setArtWeapon: (aid, weapon) => {
            check(!native && weapon === 0, 'only the standalone strike can defer its weapon reset')
            return (aid & ~15) >>> 0
          },
          setCurrentAid: (id, aid) => {
            same(id)
            check(
              !native && aid === (peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft) & ~15) >>> 0,
              'the retiring strike owns the deferred weapon reset',
            )
          },
          requestDeathAnimation: (id, animation) => {
            same(id)
            return native
              ? _self.requestPcDeathAnimation(native, animation, draft)
              : _self._p_queueStandalonePcDeath(animation, draft)
          },
          scheduleCorpseDecay: id => {
            same(id)
            check(decay === null, 'once-only PC corpse timer required')
            return scheduleOriginalCorpseDecay(
              {
                guard: fn => draft.guard(fn),
                isPrototype: () => 0,
                objectType: () => 15,
                gameSeconds: seconds,
                schedule: (event, delay) => {
                  check(delay === 86400000, 'actual critter one-day decay required')
                  draft.enqueueHostEvent(
                    {
                      kind: 'original-corpse-decay',
                      nativeType: 24,
                      holderId: o.player.id,
                      scheduledAtSeconds: event.scheduledAtSeconds,
                    },
                    delay,
                  )
                  decay = animationFreeze({
                    scheduledAtSeconds: event.scheduledAtSeconds,
                    dueMs: draft.gameClockMs() + delay,
                  })
                  return 1
                },
              },
              id,
            )
          },
          setHitPointDamage: (id, amount) => {
            same(id)
            check(amount === 32000, 'actual death HP tail required')
            return claim.hpTail()
          },
          triggerVictimWornDeathEffects: (killer, id) => {
            same(id)
            check(killer === claim.killer && killer !== null, 'actual killer wear operand required')
            claim.worn()
          },
          scheduleCombatFocusWipe: missing('NPC focus timer'),
          setCombatFocus: missing('NPC focus'),
          notifyNpcKilled: missing('NPC killed'),
          pcLeader: missing('NPC leader'),
          awardExperience: missing('NPC experience'),
          recordKill: missing('NPC kill record'),
          adjustKillReputation: missing('NPC kill reputation'),
          withFollowers: missing('NPC followers'),
          leader: missing('NPC leader'),
          removeFollower: missing('NPC follower removal'),
          updateNpcLeader: missing('NPC leader refresh'),
          refreshNpcAi: missing('NPC AI refresh'),
        },
        o.player.sourcePath,
        claim.killer,
        claim.animation,
      )
      check(outcome === 'vetoed' || outcome === 'completed', 'destroyed PC needs its full Source destruction owner')
      return animationFreeze({ outcome, second, decay })
    } finally {
      if (_self._p_pcDefaultDeath === inv) _self._p_pcDefaultDeath = null
    }
  })
}

export function _m_nativePcUnconsciousResourceRestore(_self: AuthorityOriginalSpellWorld, 
  resources: AuthorityResources,
  player: AuthorityEntity,
  raw: unknown,
  clockMs: number,
  character: unknown,
) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && resources === o.resources && player === o.player, 'actual unconsciousness Resource pairing required')
  animationApply(attackNativeMetadata, _self, [pair.native])
  const server = npcCaptureLive(pair.server)
  check(server, 'actual unconsciousness Server required')
  const image = (
    require('../AuthorityServer') as typeof import('../AuthorityServer')
  ).readAuthorityServerPcUnconsciousResourceRestore(
    server,
    _self,
    pair.native,
    resources,
    player,
    raw,
    clockMs,
    character,
  )
  check(image.playerId === player.sourcePath, 'saved unconsciousness requires its exact controlled actor')
  return animationFreeze({ image, coordinator: pair.readDamageCoordinator(server, _self, pair.actor) })
}

export function _m_nativePcDeathResourceRestore(_self: AuthorityOriginalSpellWorld, 
  resources: AuthorityResources,
  player: AuthorityEntity,
  raw: unknown,
  clockMs: number,
  character: unknown,
) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(resources === o.resources && player === o.player, 'actual PC death Resource/World tuple required')
  if (pair) animationApply(attackNativeOwners, _self, [pair.native])
  else _self._p_pcCombatOwners()
  const server = pair ? npcCaptureLive(pair.server) : _self._p_pcCombatServer?.deref()
  check(server, 'actual PC death restore Server required')
  const module = require('../AuthorityServer') as typeof import('../AuthorityServer'),
    death = module.readAuthorityServerPcDeathResourceRestore(
      server,
      _self,
      pair?.native ?? null,
      resources,
      player,
      raw,
      clockMs,
      character,
    ),
    coordinator = pair
      ? pair.readDamageCoordinator(server, _self, pair.actor)
      : module.readAuthoritySourcePcFatigueCoordinator(server, _self, player)
  check(death.actorId === player.sourcePath && death.playerId === player.id, 'PC death restore actor differs')
  return animationFreeze({ death, coordinator })
}

export function _m_nativeNpcDeathResourceRestore(_self: AuthorityOriginalSpellWorld, resources: AuthorityResources, raw: unknown, clockMs: number, character: unknown) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && resources === o.resources, 'actual NPC death Resource/World tuple required')
  animationApply(attackNativeOwners, _self, [pair.native])
  const server = npcCaptureLive(pair.server)
  check(server, 'actual NPC death restore Server required')
  const routes = require('../AuthorityServer') as typeof import('../AuthorityServer'),
    request = routes.readAuthorityServerNpcDeathResourceRestore(
      server,
      _self,
      pair.native,
      resources,
      raw,
      clockMs,
      character,
    ),
    coordinator = routes.readAuthorityNativeNpcDamageCoordinator(server, _self, o.target),
    pcCoordinator = pair.readDamageCoordinator(server, _self, pair.actor)
  check(request.npcDeath.actorId === o.target.sourcePath, 'NPC death restore actor differs')
  return animationFreeze({ ...request, actor: o.target, coordinator, pcCoordinator })
}

export function _m_assertPcDeathBinding(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const inv = _self._p_pcDefaultDeath,
    { owned } = _self._p_scope()
  check(
    inv && owned.aid === owner && inv.native === native && inv.token === token && inv.draft === draft,
    'actual transient PC death binding required',
  )
  readAuthoritySourcePcDeathClaim(inv.coordinator, _self, native, token, draft)
}

export function _m_leavePcCombatMode(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): void {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    content = _self._p_pcMotionContent
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(
      pair && pair.native === native && content && _self._p_pcMotion && !_self._p_pcCombatExitInvocation,
      'actual unreserved Source PC combat exit required',
    )
    const field = (id: string | null, key: Parameters<OriginalCombatModeHost['intField']>[1]): number => {
      check(id === o.player.sourcePath, 'actual controlled PC combat operand required')
      if (key === 1) return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
      if (key === 0x14f) {
        check(o.player.base.type === 'Pc', 'actual controlled Source PC type required')
        return 15
      }
      if (key === 0xda || key === 0xdb || key === 0x14) {
        const words = _self.sourceActorWords(o.resources, o.player, draft)
        return key === 0xda ? words.critterFlags : key === 0xdb ? words.critterFlags2 : words.spellFlags
      }
      return withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, read => {
        check(read.target() === o.player, 'actual PC Source field reader required')
        return read.intField(o.player, key)
      })
    }
    if (readOriginalCombatMode(o.player.sourcePath, { guard: fn => draft.guard(fn), intField: field }) === 0) return
    check(
      o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual realtime offline PC combat exit required',
    )
    _self._p_assertPcStationaryPose(draft)
    const w = _self._p_animationDraft(draft),
      token = animationFreeze({}),
      beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
    check(
      !w.pcCombatExit &&
        !w.pcAttackPresentation.length &&
        !w.pcFidgetPresentation.length &&
        !w.pcCombatExitPresentation.length &&
        !w.pcDeathPresentation.length &&
        !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length) &&
        (!w.attackPresentation || w.adapters.attack),
      'PC exit requires its actual ordered Native animation prefix',
    )
    w.pcCombatExit = animationFreeze({ token, native, beforeWord })
    _self._p_pcCombatExitInvocation = animationFreeze({ work: w, draft, token })
    const live = () => {
        check(
          _self._p_pcCombatExitInvocation?.work === w &&
            _self._p_pcCombatExitInvocation.token === token &&
            _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft,
          'actual selected PC combat exit lifetime required',
        )
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      },
      same = (id: string | null) => {
        live()
        check(id === o.player.sourcePath, 'actual PC combat exit actor required')
      },
      missing =
        (name: string) =>
        (..._args: unknown[]): never => {
          live()
          throw Object.assign(new Error('Original PC combat exit: ' + name + ' requires its defining owner'), {
            code: 'UNSUPPORTED_ORIGINAL_PC_COMBAT_EXIT',
          })
        },
      art = (aid: number) => {
        live()
        check(
          Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 2,
          'actual PC combat exit ART operand required',
        )
        return aid >>> 0
      },
      self = animationApply(animationReferenceHandle, o.references, [o.player]),
      slots = () => {
        live()
        check(
          self && animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
          'actual PC idle Reference required',
        )
        return w.plan.cells(o.player.sourcePath).map(cell => {
          check(cell.lane === 'fidget', 'PC combat exit reached another animation owner')
          const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
          check(f && f.actor.deref() === o.player, 'actual PC exit idle allocation required')
          _self._p_assertFidget(f, w.plan.cells())
          return animationFreeze({
            slot: cell.slot,
            idSlot: cell.slot,
            flags: f.state.flags,
            goalDepth: f.state.active ? 0 : -1,
            actor: self,
            rootGoal: f.state.active ? 2 : -1,
            currentGoal: f.state.active ? 2 : -1,
          })
        })
      }
    const host: OriginalCombatModeHost = {
      guard: fn => draft.guard(fn),
      intField: field,
      setIntField: (id, key, value) => {
        same(id)
        const flags = field(id, key)
        check(
          key === 0xda && value === (flags & ~0x40000) >>> 0,
          'only the reached PC combat exit bit write is admitted',
        )
        w.combatAfter = animationFreeze({ ...w.combatAfter, pcCritterFlags: value })
      },
      isLocalPc: id => {
        same(id)
        check(_self.sourceCombatState(draft).nativeLocalPc === null, 'actual headless local-PC selector required')
        return 0
      },
      isDead: id => {
        same(id)
        return originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints) ? 1 : 0
      },
      canAct: id => {
        same(id)
        const resources = readAuthorityResourceActor(o.resources, o.player, draft)
        return originalCritterCanAct(o.player, {
          guard: fn => draft.guard(fn),
          objectFlags: () => {
            const state = readOriginalSpellActorState(o.resources, o.player, draft)
            return state.objectFlags
          },
          objectType: () => field(id, 0x14f),
          critterFlags: () => field(id, 0xda),
          spellFlags: () => field(id, 0x14),
          currentHp: () => resources.hitPoints,
          currentFatigue: () => resources.fatiguePoints,
        })
      },
      hasLegacyAuthority: () => {
        live()
        check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline PC authority required')
        return 1
      },
      legacyNetworkFlags: () => {
        live()
        return _self._p_attackRangedEnvironment.multiplayerFlags
      },
      nativeObjectIdentity: missing('legacy identity'),
      replicateCombatToggle: missing('legacy packet'),
      turnBasedMode: () => {
        live()
        check(o.realtime === true && !_self._p_attackActionAccounting.active, 'actual realtime exit mode required')
        return 0
      },
      artAnimation: aid => originalCurrentAidAnimation(art(aid)),
      setArtAnimation: (aid, animation) => {
        check(animation === 0, 'actual exit Stand0 required')
        const next = originalCurrentAidAnimationChange(art(aid), animation)
        check(!next.rangeExceeded, 'exit ART range diagnostic required')
        return next.aid
      },
      setArtWeapon: (aid, weapon) => {
        check(weapon === 0, 'actual exit Unarmed selector required')
        return (art(aid) & ~15) >>> 0
      },
      setArtShield: withOriginalCombatShield,
      beforeLocalTurnStart: missing('local turn start'),
      localTurnStart: missing('local turn start'),
      notifyLocalTurnStart: missing('local turn start'),
      localTurnActorEnabled: missing('local turn actor'),
      stageLocalTurnActor: missing('local turn actor'),
      unlockAiTarget: id => {
        same(id)
        check(field(id, 0x14f) === 15, 'actual PC type required for4AFC70 early return')
      },
      notifyLocalTurnEnd: missing('local turn end'),
      finishLocalTurnEnd: missing('local turn end'),
      stopCombatMusic: missing('local music stop'),
      stage43D0E0: missing('invisible actor effect'),
      combatMusicActive: missing('combat music entry'),
      musicChannelActive: missing('combat music entry'),
      musicChannelPosition: missing('combat music entry'),
      setMusicResume: missing('combat music entry'),
      selectMusicList: missing('combat music entry'),
      setCombatMusicActive: missing('combat music entry'),
      random: missing('combat music RNG'),
      startCombatTrack: missing('combat music entry'),
      setCombatTrackHandle: missing('combat music entry'),
      startCombatLoop: missing('combat music entry'),
      setCombatLoopHandle: missing('combat music entry'),
      equippedItem: missing('combat entry equipment'),
      itemAidWeapon: originalItemCombatWeapon,
      reportInvalidItemArt: missing('combat entry invalid ART'),
      artInfo: aid => {
        const clip = _self._p_pcCombatExitArt((art(aid) & ~0x7c000) >>> 0, draft)
        return { status: 0, frameCount: clip.framesPerRotation }
      },
      artFrame: aid => (art(aid) >>> 14) & 31,
      setArtFrame: (aid, frame) => {
        check(frame === 0, 'actual exit frame-zero required')
        return (art(aid) & ~0x7c000) >>> 0
      },
      installAid: (id, aid) => {
        same(id)
        if ((readOriginalSpellActorState(o.resources, o.player, draft).objectFlags & 1) === 0)
          _self._p_stagePcCombatExitAid(art(aid), draft)
      },
      notifyLocalCombatMode: missing('local combat UI'),
      refreshLocalCombat: missing('local combat UI'),
      startFidget: missing('combat entry idle'),
      isFidgeting: id => {
        same(id)
        const death = _self._p_pcDefaultDeath
        if (death) {
          readAuthoritySourcePcDeathClaim(death.coordinator, _self, native, death.token, draft)
          const q = _self._p_pcGoalSlots(w, draft)
          return findOriginalActorCompatibleGoal(q.slots, self!, 2, q.headers) ? 1 : 0
        }
        return findOriginalActorCompatibleGoal(slots(), self!, 2, [ORIGINAL_FIDGET_GOAL_HEADER]) ? 1 : 0
      },
      stopFidget: (id, priority, first, second) => {
        same(id)
        check(priority === 3 && first === 0 && second === 0, 'actual combat-exit idle interruption operands required')
        interruptOriginalActorGoalSlots(self!, priority, first, second, {
          guard: fn => draft.guard(fn),
          legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          slots,
          interrupt: (slot, p) => {
            live()
            const f = w.fidgetsAfter.find(row => row.common.slot === slot.slot && row.actor.deref() === o.player)
            check(f, 'actual PC exit idle member required')
            const decision = decideOriginalActorGoalInterrupt(slot, p, 0, w.plan.view().inFlight?.slot ?? -1, [
              ORIGINAL_FIDGET_GOAL_HEADER,
            ])
            if (decision.nativeReturn === 0) return 0
            if (decision.action === 'keep-header8') return 1
            _self._p_interruptPcFidget(w, f, draft)
            return 1
          },
        })
      },
      notifyCombatEffect: missing('combat mode worn effect'),
      reportCombatArtFailure: missing('combat ART diagnostic'),
    }
    try {
      leaveOriginalCombatMode(o.player.sourcePath, host)
      live()
    } finally {
      _self._p_pcCombatExitInvocation = null
    }
  })
}

export function _m_assertPcCombatExitBinding(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const { owned } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    owned.aid === owner &&
      _self._p_sourceAttack?.native === native &&
      w &&
      w.draft.deref() === draft &&
      ['preparing', 'sealed', 'applied'].includes(w.phase) &&
      w.pcCombatExit?.token === token &&
      w.pcCombatExit.native === native,
    'actual World PC combat exit binding required',
  )
}

export function _m_assertPcCombatExitRewoundBinding(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const { owned } = _self._p_scope(),
    w = _self._p_animationWork,
    undo = _self._p_pcCombatExitRewinds.get(draft)
  // Engine's earlier planning participants rewind after the composed World
  // receipt has discarded its animation Work. Keep only this privately
  // minted read-only undo journal until that actual Draft is released.
  const facts = {
    owner: owned.aid === owner,
    pair: _self._p_sourceAttack?.native === native,
    journal: !!undo,
    phase: !w || (w.draft.deref() === draft && w.phase === 'undone'),
    token: undo?.token === token,
    native: undo?.native === native,
    revision: undo?.revision === _self._p_animationRevision,
    combat: _self._p_sourceCombat === undo?.combat,
    fidgets: _self._p_fidgets === undo?.fidgets,
    deaths: _self._p_deaths === undo?.deaths,
    closed: !_self._p_pcCombatExitInvocation && !_self._p_pcDefaultDeath,
  }
  check(
    Object.values(facts).every(Boolean),
    'actual fully rewound World PC combat exit binding required: ' +
      Object.entries(facts)
        .filter(([, valid]) => !valid)
        .map(([key]) => key)
        .join(','),
  )
}

export function _m_sourcePcCombatExitAidClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
) {
  _self.assertPcCombatExitBinding(owner, native, token, draft)
  const inv = _self._p_pcCombatExitInvocation,
    claim = _self._p_pcCombatExitAidClaim,
    { options: o } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv &&
      inv.token === token &&
      inv.draft === draft &&
      inv.work === _self._p_animationWork &&
      claim &&
      claim.owner === owner &&
      content &&
      peekAuthorityOriginalCurrentAid(owner, o.player, draft) === claim.beforeWord,
    'actual transient PC combat exit AID invocation required',
  )
  const animation = originalCurrentAidAnimation(claim.afterWord),
    fallen = animation === 7 || animation === 8,
    body = fallen ? readAuthorityOriginalPcCombatExitBody(_self._p_scope().owned.aid, _self, native, token, draft) : null
  if (fallen) _self._p_pcCombatExitArt(claim.afterWord, draft)
  return animationFreeze({ ...claim, actor: o.player, content, knockdownCell: body?.knockdownCell ?? null })
}

export function _m__p_pcCombatExitArt(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent!
  const animation = originalCurrentAidAnimation(aid)
  if (animation !== 7 && animation !== 8) return readOriginalPcUnarmedStandArt(content, aid)
  const death = _self._p_pcDefaultDeath,
    w = _self._p_animationWork,
    pair = _self._p_sourceAttack!
  check(w?.pcCombatExit, 'actual combat-exit body read required')
  const body = readAuthorityOriginalPcCombatExitBody(owned.aid, _self, pair.native, w.pcCombatExit.token, draft)
  check(
    death &&
      death.draft === draft &&
      death.native === pair.native &&
      w?.phase === 'preparing' &&
      w.draft.deref() === draft &&
      originalCurrentAidAnimation(body.word) === animation &&
      body.knockdownCell &&
      (aid & 1) === 0 &&
      readAuthorityResourceActor(o.resources, o.player, draft).life === 'dead',
    'fallen combat exit requires its actual default-death body',
  )
  readAuthoritySourcePcDeathClaim(death.coordinator, _self, pair.native, death.token, draft)
  const fall = w.pcActionsAfter.find(row => row.common.key === body.knockdownCell)
  if (fall) _self._p_assertPcAction(fall, w.plan.cells())
  const goal = fall?.state.frames.at(-1)?.goal
  check(
    (body.prone !== null && animation === 7) ||
      (fall?.kind === 'knockdown' &&
        fall.state.frames.length === 1 &&
        ((goal === 62 && animation === 7) || (goal === 63 && (animation === 7 || animation === 8)))),
    'fallen combat exit lost its actual62/63 owner',
  )
  return readOriginalPcKnockdownArt(content, aid)
}

export function _m__p_stagePcCombatExitAid(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft): void {
  const inv = _self._p_pcCombatExitInvocation,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv && inv.draft === draft && content && !_self._p_pcCombatExitAidClaim,
    'actual unreserved PC combat exit install required',
  )
  const w = inv.work,
    exit = w.pcCombatExit,
    beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
  check(
    exit &&
      exit.token === inv.token &&
      w.pcCombatExitPresentation.length < 2 &&
      !w.pcFidgetPresentation.length &&
      (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) === 0,
    'actual ordered exit AID prefix required',
  )
  let expectedWord = beforeWord
  if (w.pcCombatExitPresentation.length === 0) {
    const animation = originalCurrentAidAnimation(expectedWord)
    if (animation === 20 || animation === 21) expectedWord = originalCurrentAidAnimationChange(expectedWord, 0).aid
    expectedWord = withOriginalCombatShield((expectedWord & ~15) >>> 0, 0)
    const clip = _self._p_pcCombatExitArt((expectedWord & ~0x7c000) >>> 0, draft)
    if (((expectedWord >>> 14) & 31) >= clip.framesPerRotation) expectedWord = (expectedWord & ~0x7c000) >>> 0
  } else expectedWord = withOriginalCombatShield((expectedWord & ~15) >>> 0, 0)
  check(aid === expectedWord, 'PC exit AID must equal the original ordered transformation')
  _self._p_pcCombatExitAidClaim = animationFreeze({ owner: owned.aid, beforeWord, afterWord: aid, expectedWord })
  try {
    check(
      stageAuthorityOriginalPcCombatExitAid(owned.aid, _self, exit.native, exit.token, draft),
      'destroyed PC cannot install combat exit ART',
    )
  } finally {
    _self._p_pcCombatExitAidClaim = null
  }
  const actual = readAuthorityOriginalPcCombatExitAidWork(owned.aid, _self, draft)
  check(actual?.afterWord === aid && actual.beforeWord === exit.beforeWord, 'actual canonical exit AID work required')
  w.pcCombatExitPresentation = animationFreeze([
    ...w.pcCombatExitPresentation,
    animationFreeze({
      beforeWord,
      afterWord: aid,
      cell: exit.token,
      nativeStepsBefore: w.attackPresentation?.steps.length ?? 0,
    }),
  ])
}

export function _m__p_assertPcStationaryPose(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const command = _self._p_animationWork?.draft.deref() === draft ? _self._p_animationWork.pcCombatCommand : null
  if (command) {
    ;(
      require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion')
    ).assertAuthorityOriginalPcCombatCommandPose(_self._p_pcMotion!, _self, command.token, draft)
    return
  }
  const death = _self._p_pcDefaultDeath
  if (death?.native && death.draft === draft) {
    assertAuthorityOriginalPcDeathPose(_self._p_pcMotion!, _self, death.native, death.token, draft)
    return
  }
  const exit = _self._p_animationWork?.draft.deref() === draft ? _self._p_animationWork.pcCombatExit : null
  if (exit) assertAuthorityOriginalPcCombatExitPose(_self._p_pcMotion!, _self, exit.native, exit.token, draft)
  else assertAuthorityOriginalPcCombatStandPose(_self._p_pcMotion!)
}

export function _m_requestPcDeathAnimation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  animation: number,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      content &&
        _self._p_pcMotion &&
        o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual offline Source PC death owners required',
    )
    check(
      animation === 7 || animation === 17 || animation === 18 || animation === 19,
      'captured original PC death animation required',
    )
    const before = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
      words = _self.sourceActorWords(o.resources, o.player, draft)
    check(
      (before & 7) === 0 && (words.critterFlags & 0x40000) === 0,
      'PC death request must first complete its actual combat exit',
    )
    _self._p_assertPcStationaryPose(draft)
    readOriginalPcDeathArt(content, ((before & ~0x7c7c0) | (animation << 6)) >>> 0)
    const self = animationApply(animationReferenceHandle, o.references, [o.player])
    check(
      self && animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
      'actual PC death Reference required',
    )
    const w = _self._p_animationDraft(draft)
    let data: OriginalInitializedActorGoalData | null = null
    return requestOriginalDeathAnimation(
      {
        guard: body => draft.guard(body),
        initialize: (id, goal) => {
          check(
            id === o.player.sourcePath && goal === 31 && !data,
            'actual once-only initialized PC death31 required',
          )
          data = initializeOriginalActorGoalData(self, 31)
          return 1
        },
        setAnimationOperand: value => {
          check(data && value === animation, 'actual PC death operand required')
          data = patchOriginalDeathGoalAnimation(data, value)
        },
        register: output => {
          check(output === 0x5a1908 && data, 'actual original death output owner required')
          return _self._p_registerPcDeath(w, data, draft)
        },
      },
      o.player.sourcePath,
      animation,
    )
  })
}

export function _m__p_queueStandalonePcDeath(_self: AuthorityOriginalSpellWorld, animation: number, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o } = _self._p_scope(),
    strike = _self._p_pcStrikeInvocation,
    content = _self._p_pcMotionContent
  check(
    _self._p_pcDefaultDeath?.native === null &&
      strike &&
      strike.draft === draft &&
      strike.context?.frame.goal === 19 &&
      content,
    'actual standalone death requires its retiring strike',
  )
  const w = strike.work,
    self = strike.cell.data.self
  check(
    !w.deathsAfter.length &&
      w.plan.cells(o.player.sourcePath).length === 1 &&
      w.plan.cells(o.player.sourcePath)[0]?.key === strike.cell.common.key,
    'standalone death requires the selected strike as the only player goal',
  )
  check(
    (w.combatAfter.pcCritterFlags & 0x40000) === 0 && animation === 7,
    'actual standalone electrical death animation required',
  )
  const current = peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, o.player, draft)
  readOriginalPcDeathArt(content, ((current & ~0x7c7cf) | (animation << 6)) >>> 0)
  let data: OriginalInitializedActorGoalData | null = null
  return requestOriginalDeathAnimation(
    {
      guard: body => draft.guard(body),
      initialize: (id, goal) => {
        check(id === o.player.sourcePath && goal === 31 && !data, 'actual initialized standalone death31 required')
        data = initializeOriginalActorGoalData(self, goal)
        return 1
      },
      setAnimationOperand: value => {
        check(data && value === animation, 'actual standalone death operand required')
        data = patchOriginalDeathGoalAnimation(data, value)
      },
      register: output => {
        check(output === 0x5a1908 && data, 'actual standalone death output required')
        const cell = _self._p_allocatePcDeath(w, data)
        check(cell, 'standalone death animation allocation exhausted')
        return 1
      },
    },
    o.player.sourcePath,
    animation,
  )
}

export function _m__p_registerPcDeath(_self: AuthorityOriginalSpellWorld, w: AnimationWork, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    content &&
      data.goalType === 31 &&
      data.knownWords[30] !== undefined &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing',
    'actual initialized PC death31 registration required',
  )
  check(
    animationApply(animationReferenceResolve, o.references, [data.self])?.entity === o.player,
    'actual PC death self required',
  )
  if (animationApply(fidgetDestroyed, o.references, [data.self])) return 0
  const inv = _self._p_pcDefaultDeath,
    pair = _self._p_sourceAttack!,
    body =
      w.pcCombatExit && [7, 8].includes(originalCurrentAidAnimation(w.pcCombatExit.beforeWord))
        ? readAuthorityOriginalPcCombatExitBody(
            _self._p_scope().owned.aid,
            _self,
            pair.native,
            w.pcCombatExit.token,
            draft,
          )
        : peekAuthorityOriginalNativePcAid(_self._p_scope().owned.aid, _self, pair.native),
    previousCell = body.knockdownCell,
    bodyWord = peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, o.player, draft)
  if (w.pcCombatExit)
    check(
      w.pcCombatExit.native === pair.native &&
        w.pcCombatExit.beforeWord === body.word &&
        w.pcCombatExitPresentation.length === 2 &&
        w.pcCombatExitPresentation[1]!.afterWord === bodyWord,
      'death inheritance requires its complete combat-exit prefix',
    )
  else check(bodyWord === body.word, 'death inheritance requires the actual current body')
  let fallOrigin: DeathCell['fallOrigin']
  if (previousCell) {
    check(
      inv?.draft === draft && inv.native === pair.native,
      'knockdown death requires the actual default-death invocation',
    )
    readAuthoritySourcePcDeathClaim(inv.coordinator, _self, inv.native, inv.token, draft)
    const action = w.pcActionsAfter.find(row => row.common.key === previousCell),
      animation = originalCurrentAidAnimation(bodyWord)
    if (action) _self._p_assertPcAction(action, w.plan.cells())
    //62 can replace its frame with63 while retaining initialized62 DATA.
    // The current frame owns cleanup; constructor history cannot decide
    // whether death inherits FallDown or first performs GetUp's42B090.
    const currentGoal = action?.state.frames.at(-1)?.goal
    if (body.prone || (action?.kind === 'knockdown' && currentGoal === 62)) {
      const fall = body.prone ?? action?.common
      check(
        animation === 7 && fall && fall.lane === 'knockdown' && fall.subject === o.player.sourcePath,
        'actual prior FallDown allocation required',
      )
      fallOrigin = animationFreeze({
        cell: animationFreeze({
          slot: fall.slot,
          generation: fall.generation,
          allocationSerial: fall.allocationSerial,
          lane: fall.lane,
          subject: fall.subject,
        }),
        aid: bodyWord,
      })
    } else
      check(
        action?.kind === 'knockdown' && currentGoal === 63 && (animation === 7 || animation === 8),
        'actual pending or running GetUp allocation required',
      )
  }
  const query = () => _self._p_pcGoalSlots(w, draft)
  if (
    !interruptOriginalActorGoalSlots(data.self, 5, 0, 0, {
      guard: body => draft.guard(body),
      legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
      slots: () => query().slots,
      interrupt: (slot, priority) => {
        const q = query(),
          current = q.slots.find(row => row.slot === slot.slot)
        check(
          current && current.flags === slot.flags && current.rootGoal === slot.rootGoal,
          'PC death arbitration changed',
        )
        const decision = decideOriginalActorGoalInterrupt(
          current,
          priority,
          0,
          w.plan.view().inFlight?.slot ?? -1,
          q.headers,
        )
        if (decision.nativeReturn === 0) return 0
        if (decision.action === 'keep-header8') return 1
        const action = w.pcActionsAfter.find(row => row.common.slot === slot.slot)
        if (action) {
          // An initialized62 has no CurrentAid binding until its begin callback.
          // Its null cleanup still retires the real slot and its queued event;
          // death31 must then select ART from Stand, not inherit a fallen body.
          const pendingFall =
            previousCell === null &&
            body.prone === null &&
            action.kind === 'knockdown' &&
            action.data.goalType === 62 &&
            action.state.flags === 1 &&
            action.state.currentState === 0 &&
            action.state.process === null &&
            action.state.frames.length === 1 &&
            action.state.frames[0]!.goal === 62 &&
            action.state.frames[0]!.animationAid === undefined &&
            originalCurrentAidAnimation(body.word) === 0 &&
            ((body.word >>> 14) & 31) === 0
          check(
            action.kind === 'knockdown' &&
              (action.common.key === previousCell || pendingFall) &&
              (action.data.goalType === 62 || action.data.goalType === 63) &&
              !_self._p_pcDeathCleanup,
            'actual default-death knockdown cleanup required',
          )
          if (pendingFall) {
            check(
              inv?.draft === draft &&
                inv.native === pair.native &&
                readAuthorityResourceActor(o.resources, o.player, draft).life === 'dead',
              'pending FallDown cleanup requires its actual default-death invocation',
            )
            readAuthoritySourcePcDeathClaim(inv.coordinator, _self, inv.native, inv.token, draft)
          }
          _self._p_pcDeathCleanup = animationFreeze({ work: w, draft, before: action })
          try {
            _self._p_interruptPcAction(w, action, draft)
          } finally {
            _self._p_pcDeathCleanup = null
          }
        } else {
          const f = w.fidgetsAfter.find(row => row.common.slot === slot.slot && row.actor.deref() === o.player)
          check(f, 'actual PC death idle member required')
          _self._p_interruptPcFidget(w, f, draft)
        }
        return 1
      },
    })
  )
    return 0
  // Goal63 owns42B090 even before its begin callback. Its cleanup writes
  // Stand/frame0, so death31 must select its own ART rather than inherit7.
  if (previousCell && !fallOrigin) {
    const word = peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, o.player, draft)
    check(
      originalCurrentAidAnimation(word) === 0 && ((word >>> 14) & 31) === 0,
      'default death requires completed GetUp standing cleanup',
    )
  }
  const remaining = query()
  for (const slot of remaining.slots)
    if ((slot.flags & 3) === 1 && slot.goalDepth >= 0)
      check(
        decideOriginalActorGoalInterrupt(slot, 5, 0, w.plan.view().inFlight?.slot ?? -1, remaining.headers).action ===
          'keep-header8',
        'death insertion requires independent secondary goals',
      )
  const cell = _self._p_allocatePcDeath(w, data, fallOrigin)
  if (!cell) return 0
  if (fallOrigin) {
    check(previousCell && !_self._p_pcDeathHandoff, 'actual unreserved fallen death handoff required')
    const token = animationFreeze({})
    _self._p_pcDeathHandoff = animationFreeze({ token, work: w, cell, draft, previousCell, word: bodyWord })
    try {
      check(
        stageAuthorityOriginalPcDeathHandoff(_self._p_scope().owned.aid, _self, token, draft),
        'destroyed PC cannot inherit a death body',
      )
    } finally {
      _self._p_pcDeathHandoff = null
    }
    w.pcDeathPresentation = animationFreeze([
      animationFreeze({ beforeWord: bodyWord, afterWord: bodyWord, cell: cell.key as object, semantic: false }),
    ])
  }
  return 1
}

export function _m__p_allocatePcDeath(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  data: OriginalInitializedActorGoalData,
  fallOrigin?: DeathCell['fallOrigin'],
): DeathCell | null {
  const { options: o } = _self._p_scope(),
    key = w.plan.allocate('death', o.player.sourcePath)
  if (!key) return null
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    stamp = captureManagerPlanningAllocation(o.manager, o.player as unknown as Entity, o.manager.entities)
    const notifications: OriginalNotificationWrites[] = []
    for (let i = 0; i < 5; i++) {
      const low = data.knownWords[2 + i * 2],
        high = data.knownWords[3 + i * 2]
      check(low !== undefined && high !== undefined, 'death notification initialized handle required')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const state = createOriginalDeathGoalRun(
        o.player.sourcePath,
        data,
        w.plan.view().clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      cell: DeathCell = animationFreeze({
        state,
        key,
        common: w.plan.cell(key),
        actor: new WeakRef(o.player),
        actorId: o.player.sourcePath,
        stamp,
        data,
        notifications: animationFreeze(notifications),
        dueNative: state.dueNative,
        ...(fallOrigin ? { fallOrigin } : {}),
      })
    w.plan.schedule(key, state.dueNative)
    npcAppend(w.newDeaths, cell)
    stamp = undefined
    w.deathsAfter = animationFreeze([...w.deathsAfter, cell])
    _self._p_assertPcDeath(cell, w.plan.cells())
    return cell
  } catch (error) {
    if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
    throw error
  }
}

export function _m_sourcePcDeathHandoffClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const handoff = _self._p_pcDeathHandoff,
    inv = _self._p_pcDefaultDeath,
    { options: o, owned } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    handoff &&
      inv &&
      owned.aid === owner &&
      handoff.token === token &&
      handoff.work === w &&
      handoff.draft === draft &&
      inv.draft === draft &&
      w?.phase === 'preparing' &&
      handoff.cell.fallOrigin,
    'actual fallen death constructor handoff required',
  )
  readAuthoritySourcePcDeathClaim(inv.coordinator, _self, inv.native, inv.token, draft)
  _self._p_assertPcDeath(handoff.cell, w.plan.cells())
  check(
    readAuthorityResourceActor(o.resources, o.player, draft).life === 'dead' &&
      !w.pcActionsAfter.some(row => row.common.key === handoff.previousCell) &&
      peekAuthorityOriginalCurrentAid(owner, o.player, draft) === handoff.word,
    'actual retired FallDown and unchanged dead body required',
  )
  return animationFreeze({
    actor: o.player,
    content: _self._p_pcMotionContent!,
    cell: handoff.cell.key,
    previousCell: handoff.previousCell,
    word: handoff.word,
    combatExit: w.pcCombatExit,
  })
}

export function _m__p_assertPcDeath(_self: AuthorityOriginalSpellWorld, f: DeathCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(row => row.key === f.key),
    ended = !f.state.active && !f.state.process
  check(
    actor === o.player && f.actorId === o.player.sourcePath && f.state.actorId === f.actorId,
    'actual PC death actor required',
  )
  if (ended) check(!cell, 'completed death retains its common allocation')
  else
    check(
      f.common &&
        cell &&
        cell.lane === 'death' &&
        cell.subject === f.actorId &&
        cell.slot === f.common!.slot &&
        cell.generation === f.common!.generation &&
        cell.allocationSerial === f.common!.allocationSerial,
      'actual PC death/common allocation required',
    )
  check(
    f.data.goalType === 31 &&
      f.state.data.goalType === 31 &&
      f.state.data.self.low === f.data.self.low &&
      f.state.data.self.high === f.data.self.high &&
      f.state.data.knownWords[30] === f.data.knownWords[30] &&
      f.notifications.length === 5,
    'actual PC death operands required',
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
    'PC death actor Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const handle = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      saved = f.notifications[i]!,
      actual =
        i === 0 && actor.base.flags.has('Destroyed')
          ? readAuthorityPcCorpseDeathNotification(o.references, _self.pcCorpseOwner()!, actor)
          : (animationApply(fidgetPeek, o.references, [handle]) as OriginalNotificationWrites)
    check(
      saved.currentHandle.low === handle.low && saved.currentHandle.high === handle.high,
      'PC death notification handle changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(saved.knownBytes).length &&
        keys.every(key => actual.knownBytes[Number(key)] === saved.knownBytes[Number(key)]),
      'PC death notification Source changed',
    )
  }
}

export function _m__p_pcDeathContext(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft, c?: OriginalDeathGoalContext): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      !_self._p_animationRestore &&
      w.deathsAfter.includes(f),
    'actual selected PC death Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertPcDeath(f, w.plan.cells())
  const e = w.plan.view().inFlight
  check(
    e &&
      e.slot === f.common!.slot &&
      e.generation === f.common!.generation &&
      e.allocationSerial === f.common!.allocationSerial,
    'actual selected PC death event required',
  )
  check(
    _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      readAuthorityResourceActor(o.resources, o.player, draft).profile === 'original-pc64',
    'actual PC death Source owners required',
  )
  if (c)
    check(
      c.data === c.state.data &&
        c.data.goalType === 31 &&
        c.state.actorId === f.actorId &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high,
      'actual PC death callback operands required',
    )
}

export function _m_sourcePcDeathAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const q = _self._p_pcDeathAidClaim,
    inv = _self._p_pcDeathInvocation,
    { options: o, owned } = _self._p_scope()
  check(
    q &&
      inv &&
      q.owner === owner &&
      owned.aid === owner &&
      q.token === token &&
      inv.token === token &&
      q.draft === draft &&
      inv.draft === draft &&
      q.work === inv.work &&
      q.cell === inv.cell,
    'actual transient PC death word claim required',
  )
  _self._p_pcDeathContext(q.work, q.cell, draft, inv.context)
  const c = inv.context
  check(
    q.operation === 'cleanup'
      ? c.state.process?.phase === 'forward-cleanup' || c.state.process?.phase === 'reverse-cleanup'
      : c.state.process?.phase === 'callback' &&
          c.state.currentState === (q.operation === 'select' ? 4 : q.operation === 'begin' ? 5 : 1),
    'actual PC death word callback required',
  )
  check(q.content === _self._p_pcMotionContent, 'actual captured PC death content required')
  return animationFreeze({
    operation: q.operation,
    actor: o.player,
    content: q.content,
    cell: q.cell.key,
    beforeWord: q.beforeWord,
    afterWord: q.afterWord,
    expectedWord: q.expectedWord,
  })
}
