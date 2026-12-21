import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityNpcCorpseDeathNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityResourceOriginalNpcDeath,
} from '../AuthorityResources'
import {
  assertAuthoritySourceDeathSpellCleanupExcluded,
} from '../AuthorityOriginalSpellCasting'
import {
  resumeOriginalWaitingFollower,
} from '../../combat/OriginalCritterRemoval'
import {
  scheduleOriginalCorpseDecay,
  scheduleOriginalCombatFocusWipe,
} from '../../combat/OriginalCritterDeath'
import {
  readOriginalCalendarDateTimeAtElapsed,
} from '../OriginalCalendar'
import {
  originalItemDecayGameSeconds,
} from '../AuthorityOriginalItemDecay'
import {
  readOriginalNpcThreatState,
} from '../../combat/OriginalNpcImpactReaction'
import {
  ensureOriginalNpcReactionActor,
  readOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  readAuthorityNativeNpcDeathClaim,
  type AuthorityNativeNpcDeathResult,
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import {
  readOriginalCombatMode,
  leaveOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import {
  requestOriginalFidget,
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  disposeOriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  originalSocialInt,
  originalSocialActor,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import {
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackWornSlot,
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
} from '../../combat/OriginalFidgetAnimation'
import {
  originalAttackNextCritterFrame,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackCleanup,
} from '../../combat/OriginalAttackCleanup'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import {
  interruptAuthorityOriginalActorDeathTurn,
  acceptsAuthorityOriginalActorDeathTurnRead,
  stageAuthorityOriginalActorDeath,
  acceptsAuthorityOriginalActorDeathRead,
  stageAuthorityOriginalActorCombatExit,
  acceptsAuthorityOriginalActorCombatExitRead,
  stageAuthorityOriginalActorAttackOffset,
} from '../AuthorityOriginalActorAnimation'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'

import AuthorityOriginalActorAnimation, {
  stageAuthorityOriginalActorAttackBody,
} from '../AuthorityOriginalActorAnimation'
import {
  assertAuthoritySourceActorNoActiveEffects,
} from '../AuthorityEyeCandyPool'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
} from '../OriginalNpcCombatArtContent'
import {
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  type OriginalAnimationCellKey,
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
import {
  interruptOriginalAttackGoalRun,
} from '../OriginalAttackGoalRun'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  requestOriginalDeathAnimation,
  processOriginalCritterDeath,
} from '../../combat/OriginalCritterDeath'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  createOriginalDeathGoalRun,
  type OriginalDeathGoalContext,
} from '../OriginalDeathGoalRun'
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
  type DeathCell,
  type FidgetCell,
  type NpcFidgetInterruption,
} from './support'
import {
  attackNativeOwners,
  fidgetCapture,
  fidgetDestroyed,
  fidgetPeek,
  npcCorpseOwner,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_afterNpcAnimationInterrupt(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  read: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  selected: () => void,
  missing: (name: string) => (...args: unknown[]) => never,
): void {
  selected()
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && actor === o.target, 'actual captured post-interrupt defender required')
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, actual =>
    check(actual === read && actual.target() === actor, 'actual post-interrupt Source inputs required'),
  )
  const canAct = () =>
    originalCritterCanAct(actor, {
      guard: body => draft.guard(body),
      objectFlags: e => read.intField(e!, 0x13),
      objectType: e => read.intField(e, 0x14f),
      critterFlags: e => read.intField(e, 0xda),
      spellFlags: e => read.intField(e, 0x14),
      currentHp: e => read.resources(e).hitPoints,
      currentFatigue: e => read.resources(e).fatiguePoints,
    })
  const source = (who: string | null) => {
      selected()
      check(who === actor.sourcePath, 'actual defender post-interrupt actor required')
    },
    field = (who: string | null, key: Parameters<typeof read.intField>[1]) => {
      source(who)
      return read.intField(actor, key)
    }
  continueOriginalActorAfterInterrupt({
    guard: body => draft.guard(body),
    sourceId: () => actor.sourcePath,
    objectType: who => field(who, 0x14f),
    localTurnActorEnabled: () => {
      selected()
      const policy = _self._p_impactPcPolicy
      check(
        policy.profile === 'authoritative-client-commanded-pc-combat-v1' && policy.localTurnActorEnabled === false,
        'actual disabled local-turn actor policy required',
      )
      return Number(policy.localTurnActorEnabled)
    },
    combatMode: who => readOriginalCombatMode(who, { guard: body => draft.guard(body), intField: field }),
    critterFlags2: who => field(who, 0xdb),
    startFidget: who => {
      source(who)
      let prepared: Readonly<{ value: object; data: OriginalInitializedActorGoalData }> | null = null,
        submitted = false
      const query = (kind: 'fidget' | 'main') => {
        selected()
        const q = _self._p_defenderGoalSlots(w, actor),
          headers = q.headers.some(row => row.goal === 2) ? q.headers : [...q.headers, ORIGINAL_FIDGET_GOAL_HEADER]
        return (
          kind === 'fidget'
            ? findOriginalActorCompatibleGoal(q.slots, q.handle, 2, headers)
            : findOriginalActorHeader8ZeroGoal(q.slots, q.handle, headers)
        )
          ? 1
          : 0
      }
      requestOriginalFidget(who, {
        guard: body => draft.guard(body),
        legacyNetworkFlags: () => {
          selected()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        objectType: id => field(id, 0x14f),
        assertionFailed: missing('defender fidget type assertion'),
        canStart: (id, cost) => {
          source(id)
          check(cost === 0, 'actual zero-cost fidget gate required')
          if (!canAct()) return 0
          check(
            _self._p_impactPcPolicy.localTurnActorEnabled === false,
            'defender fidget turn gate requires its defining owner',
          )
          return 1
        },
        isFidgeting: id => {
          source(id)
          return query('fidget')
        },
        hasMainGoal: id => {
          source(id)
          return query('main')
        },
        currentAid: id => field(id, 1),
        artAnimation: originalCurrentAidAnimation,
        prepareGoal: (id, goal) => {
          source(id)
          check(goal === 2 && !prepared, 'actual once-only defender goal2 initialization required')
          if (w.plan.view().inFlight !== null)
            return missing('physical retirement before defender fidget constructor')()
          const q = _self._p_defenderGoalSlots(w, actor),
            data = initializeOriginalActorGoalData(q.handle, goal)
          const admitted = interruptOriginalActorGoalSlots(
            q.handle,
            ORIGINAL_FIDGET_GOAL_HEADER.priority,
            ORIGINAL_FIDGET_GOAL_HEADER.header8,
            1,
            {
              guard: body => draft.guard(body),
              slots: () => {
                selected()
                return _self._p_defenderGoalSlots(w, actor).slots
              },
              interrupt: (slot, priority) => {
                selected()
                const actual = _self._p_defenderGoalSlots(w, actor),
                  current = actual.slots.find(row => row.slot === slot.slot)
                check(
                  current &&
                    current.flags === slot.flags &&
                    current.goalDepth === slot.goalDepth &&
                    current.currentGoal === slot.currentGoal &&
                    current.rootGoal === slot.rootGoal &&
                    w.plan.view().inFlight === null &&
                    o.realtime === true,
                  'actual post-retirement defender arbitration slot required',
                )
                const decision = decideOriginalActorGoalInterrupt(current, priority, 0, -1, actual.headers)
                if (decision.action === 'keep-header8') return decision.nativeReturn
                if (decision.nativeReturn === 0) return 0
                return missing('defender fidget constructor interruption')()
              },
            },
          )
          if (!admitted) return null
          selected()
          prepared = animationFreeze({ value: animationFreeze({}), data })
          return prepared.value
        },
        addGoal: value => {
          selected()
          check(
            prepared && prepared.value === value && !submitted,
            'actual same-invocation defender fidget DATA required',
          )
          submitted = true
          return _self._p_registerFidget(w, actor, prepared.data, draft)
        },
      })
      selected()
    },
  })
  selected()
}

export function _m__p_npcFidgetContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  f: FidgetCell,
  draft: ScriptTransactionDraft,
  c?: OriginalFidgetGoalContext,
  external?: NpcFidgetInterruption,
): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = f.actor.deref(),
    enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
  check(
    pair &&
      actor === o.target &&
      enrollment?.kind === 'native-impact' &&
      enrollment.actor === actor &&
      enrollment.inputs === pair.inputs &&
      _self._p_actorAnimation,
    'actual enrolled defender fidget owner required',
  )
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      !_self._p_animationRestore &&
      _self._p_findFidget(w.fidgetsAfter, f.common.key) === f,
    'actual preparing defender fidget Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertFidget(f, w.plan.cells())
  const event = w.plan.view().inFlight
  if (external) {
    external.validate()
    check(external.key === f.common.key && external.stamp === f.stamp, 'actual external fidget allocation required')
    if (external.kind === 'projectile') {
      _self._p_projectileContext(w, external.projectile, draft, external.context)
      check(
        external.projectile.common!.key !== f.common.key &&
          event &&
          event.slot === external.projectile.common!.slot &&
          event.generation === external.projectile.common!.generation &&
          event.allocationSerial === external.projectile.common!.allocationSerial,
        'actual same-request projectile/fidget interruption required',
      )
    } else if (external.kind === 'pc-strike') {
      const ai = _self._p_pcStrikeAi,
        pc = _self._p_pcStrikeInvocation
      check(
        ai &&
          ai === external.token &&
          ai.work === w &&
          ai.draft === draft &&
          ai.actor === actor &&
          ai.source === o.player &&
          pc &&
          pc.work === w &&
          pc.draft === draft &&
          pc.context?.frame.goal === 19 &&
          pc.context.state.currentState === 7 &&
          event &&
          event.slot === pc.cell.common.slot &&
          event.generation === pc.cell.common.generation &&
          event.allocationSerial === pc.cell.common.allocationSerial &&
          event.slot !== f.common.slot,
        'actual same-request PC release/fidget interruption required',
      )
    } else if (external.kind === 'knockdown' || external.kind === 'stun') {
      const request = _self._p_npcCriticalRequest,
        pc = _self._p_pcStrikeInvocation
      check(
        request &&
          request.kind === external.kind &&
          request.token === external.token &&
          request.work === w &&
          request.draft === draft &&
          request.actor === actor &&
          request.read === external.read &&
          pc?.context?.frame.goal === 19 &&
          pc.context.state.currentState === 7 &&
          event &&
          event.slot === pc.cell.common.slot &&
          event.generation === pc.cell.common.generation &&
          event.allocationSerial === pc.cell.common.allocationSerial &&
          event.slot !== f.common.slot,
        'actual same-request critical knockdown/fidget interruption required',
      )
    } else if (external.kind === 'combat-exit') {
      const inv = _self._p_defenderCombatExitInvocation
      check(
        inv &&
          inv.token === external.token &&
          inv.work === w &&
          inv.draft === draft &&
          inv.read === external.read &&
          (!event || event.slot !== f.common.slot),
        'actual same-request combat exit/fidget interruption required',
      )
    } else {
      const inv = _self._p_npcDefaultDeath
      check(
        inv &&
          inv.token === external.token &&
          inv.work === w &&
          inv.draft === draft &&
          inv.actor === actor &&
          _self._p_npcDamageApplicationInvocation?.read === external.read &&
          (!event || event.slot !== f.common.slot),
        'actual same-request NPC death/fidget interruption required',
      )
    }
    check(
      f.state.process?.origin === 'external' &&
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(f.state.process.phase),
      'actual external fidget cleanup phase required',
    )
  } else
    check(
      event &&
        event.slot === f.common.slot &&
        event.generation === f.common.generation &&
        event.allocationSerial === f.common.allocationSerial &&
        (f.state.process?.eventNative ?? f.state.dueNative) === event.dueNative,
      'actual selected defender fidget event required',
    )
  if (c)
    check(
      c.data === c.state.data &&
        c.data.goalType === 2 &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high &&
        c.state.actorId === f.actorId,
      'actual initialized defender fidget frame required',
    )
}

export function _m__p_stepNpcFidget(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, external?: NpcFidgetInterruption) {
  _self._p_npcFidgetContext(w, f, draft, undefined, external)
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack!,
    actor = f.actor.deref()!
  let retired = false
  const live = (c?: OriginalFidgetGoalContext) => {
      if (!retired) _self._p_npcFidgetContext(w, f, draft, c, external)
      else {
        check(
          _self._p_animationWork === w &&
            w.draft.deref() === draft &&
            w.phase === 'preparing' &&
            !_self._p_animationRestore &&
            actor === o.target &&
            !w.fidgetsAfter.includes(f) &&
            !w.plan.cells().some(row => row.key === f.common.key) &&
            w.plan.view().inFlight === null,
          'actual same-invocation fidget retirement required',
        )
        check(
          !f.state.active &&
            f.state.flags === 0 &&
            f.state.process?.phase === 'post-interrupt' &&
            f.state.process.origin === 'event',
          'actual captured fidget post-interrupt state required',
        )
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
        _self._p_assertFidgetOperands(f)
      }
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original defender fidget: ' + name + ' requires its defining Source owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_FIDGET',
          npcFidget: animationFreeze({
            actorId: f.actorId,
            slot: f.common.slot,
            generation: f.common.generation,
            allocationSerial: f.common.allocationSerial,
            row: f.state.currentState,
            operation: name,
          }),
        })
      },
    withRead = <T>(body: (read: AuthorityOriginalSourceAttackReadScope) => T): T => {
      live()
      const use = (read: AuthorityOriginalSourceAttackReadScope) => {
          check(
            read.actor() === pair.actor && read.target() === actor,
            'actual defender fidget Source tuple required',
          )
          return body(read)
        },
        result =
          external && external.kind !== 'projectile'
            ? use(external.read)
            : withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, use, actor)
      live()
      return result
    },
    anchor = () => {
      live()
      check(_self._p_pcMotion && _self._p_pcMotionContent, 'actual World-controlled PC anchor owner required')
      // Source World interest follows its controlled PC. The legacy local-PC
      // selector remains a separate headless audio/UI policy, never a process
      // global gameplay anchor. Both LOCATIONs are actual consumed reads.
      const point = withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, read => {
        check(
          read.target() === o.player && read.intField(o.player, 0x14f) === 15,
          'actual controlled Source PC anchor required',
        )
        return animationFreeze({ id: o.player.sourcePath, location: read.location(o.player) })
      })
      live()
      return point
    },
    body = (c: OriginalFidgetGoalContext, phase: 'begin' | 'update' | 'cleanup'): number => {
      const selected = () => {
        live(c)
        check(
          phase === 'cleanup'
            ? ['forward-cleanup', 'reverse-cleanup'].includes(c.state.process?.phase ?? '')
            : c.state.process?.phase === 'callback' && c.state.currentState === (phase === 'begin' ? 2 : 1),
          'actual selected NPC fidget callback required',
        )
      }
      selected()
      const party = phase === 'begin' ? anchor() : null
      return withRead(read => {
        const owner = _self._p_actorAnimation!,
          enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
        check(
          enrollment?.kind === 'native-impact' &&
            enrollment.actor === actor &&
            isOriginalNpcCombatArtContent(enrollment.content),
          'actual defender fidget ART enrollment required',
        )
        const content = enrollment.content,
          source = (id: string | null) => {
            selected()
            check(id === f.actorId, 'actual NPC fidget operand required')
          },
          field = (id: string | null, key: Parameters<typeof read.intField>[1]) => {
            source(id)
            return read.intField(actor, key)
          },
          word = (aid: number) => {
            selected()
            check(
              Number.isInteger(aid) && aid >= -0x80000000 && aid <= 0xffffffff && [2, 12, 13].includes(aid >>> 28),
              'actual critter-family fidget word required',
            )
            return aid >>> 0
          },
          clip = (aid: number) => readOriginalNpcCombatArtClip(content, word(aid)),
          write = (id: string | null, aid: number, offset?: readonly [number, number]) => {
            source(id)
            if (field(id, 0x13) & 1) return
            check(
              !_self._p_defenderAttackBodyWord &&
                !_self._p_defenderSelectionWord &&
                !_self._p_defenderFacing &&
                !_self._p_npcImpactFacing &&
                !_self._p_npcImmediateAiInputs,
              'actual exclusive NPC fidget pose writer required',
            )
            const grant = animationFreeze({})
            _self._p_defenderAttackBodyWord = animationFreeze({
              grant,
              owner,
              actor,
              word: word(aid),
              ...(offset ? { screenOffset: offset } : {}),
              draft,
              read,
              work: w,
              validate: selected,
            })
            try {
              if (offset) stageAuthorityOriginalActorAttackOffset(owner, _self, grant, draft)
              else stageAuthorityOriginalActorAttackBody(owner, _self, grant, draft)
            } finally {
              _self._p_defenderAttackBodyWord = null
            }
          },
          localPc = () => {
            selected()
            const state = _self.sourceCombatState(draft)
            check(
              state.profile === 'authoritative-headless-native-audio-disabled-v1' && state.nativeLocalPc === null,
              'actual headless NPC fidget audio policy required',
            )
            return state.nativeLocalPc
          },
          common = {
            guard: <T>(fn: () => T) => draft.guard(fn),
            sourceId: () => f.actorId,
            intField: field,
            slotFlags: () => {
              selected()
              return c.state.flags
            },
            setSlotFlags: (value: number) => {
              selected()
              check(Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'native fidget flags required')
              c.state.flags = value
            },
            assertion: missing('NPC fidget assertion'),
            debugBreak: missing('NPC fidget debug break'),
            reportNullGoal: missing('NPC fidget null goal'),
          }
        if (phase === 'begin')
          return beginOriginalFidgetAnimation({
            ...common,
            animationArgument: () => {
              selected()
              const value = c.data.knownWords[0x12]
              check(value !== undefined, 'actual initialized fidget animation operand required')
              return value
            },
            partyAnchor: () => {
              selected()
              check(party, 'actual consumed PC anchor required')
              return party.id
            },
            distance: (from, to) => {
              source(from)
              check(party && to === party.id, 'actual fidget party-anchor distance required')
              const at = read.location(actor)
              return BigInt(Math.max(Math.abs(at.low - party.location.low), Math.abs(at.high - party.location.high)))
            },
            setArtFrame: (aid, frame) => {
              check(frame === 0, 'actual fidget frame-zero argument required')
              return (word(aid) & ~0x7c000) >>> 0
            },
            critterAnimation: aid => originalCurrentAidAnimation(word(aid)),
            installAid: write,
            artInfo: aid => {
              const value = clip(aid)
              return { status: 0, fps: value.rawFps }
            },
            setFrameIntervalMs: value => {
              selected()
              w.plan.stageFidgetFrameInterval(f.common.key, value)
              c.state.frameIntervalMs = value
            },
            reportArtFailure: missing('NPC fidget ART failure'),
          })
        if (phase === 'update')
          return updateOriginalFidgetAnimation({
            ...common,
            artInfo: aid => {
              const value = clip(aid)
              return { status: 0, frameCount: value.framesPerRotation, actionFrame: value.actionFrame }
            },
            artFrame: aid => (word(aid) >>> 14) & 31,
            artType: aid => word(aid) >>> 28,
            advanceArtFrame: id => {
              source(id)
              if (field(id, 0x13) & 1) return
              const aid = word(field(id, 1)),
                value = clip(aid),
                next = originalAttackNextCritterFrame(aid, value.framesPerRotation)
              if (next === aid) return
              const delta = value.motions[(next >>> 11) & 7]?.[(next >>> 14) & 31]
              check(delta && delta.length === 2, 'actual fidget next-frame motion required')
              if (delta[0] !== 0 || delta[1] !== 0) return missing('43F7F0 NPC fidget nonzero frame motion')()
              // Same canonical147 bit27 invalidation and real Ground word tape
              // as the supplied43F7F0 raw frame write; no client redraw authority.
              write(id, next)
            },
            voice: (id, kind) => {
              source(id)
              check(kind === 3, 'native fidget voice3 required')
              return lookupOriginalActorSound(
                {
                  guard: fn => draft.guard(fn),
                  objectType: who => field(who, 0x14f),
                  currentPc: localPc,
                  objectFlags: who => field(who, 0x13),
                  soundEffect: who => field(who, 0x21),
                },
                id,
                kind,
              )
            },
            playVoice: (sound, enabled, id) => {
              source(id)
              const server = npcCaptureLive(pair.server)
              check(
                server &&
                  enabled === 1 &&
                  sound === -1 &&
                  localPc() === null &&
                  pair.readSoundPolicy(server, _self, pair.actor) === 'server-muted-v1',
                'actual absent/muted NPC fidget voice required',
              )
              return -1
            },
          })
        return originalAttackCleanup({
          guard: fn => draft.guard(fn),
          processingMode: () => {
            selected()
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
              'actual fidget cleanup processing gate required',
            )
            return _self._p_attackProcessingGate.value
          },
          legacyNetworkFlags: () => {
            selected()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          sourceId: () => f.actorId,
          slotFlags: () => c.state.flags,
          intField: field,
          concealed: id => {
            const type = field(id, 0x14f)
            return type === 15 || type === 16 ? field(id, 0xda) & 1 : 0
          },
          setCurrentAid: write,
          setScreenOffset: (id, x, y) => {
            source(id)
            check(x === 0 && y === 0, 'actual fidget cleanup zero offset required')
            if (field(id, 0x13) & 1) return
            check(
              (field(id, 0x14) & 2) === 0 && (field(id, 0x13) & 0x200008) === 0,
              'NPC fidget offset hooks require their defining owners',
            )
            write(id, field(id, 1), animationFreeze([x, y]) as readonly [number, number])
          },
          sendLegacyUpdate: missing('NPC fidget cleanup legacy packet'),
          assertionFailed: missing('NPC fidget cleanup assertion'),
        })
      })
    },
    host: OriginalFidgetGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: id => {
        check(id === f.actorId, 'actual defender fidget subject required')
        live()
      },
      validate: live,
      recover: (c, row) => {
        live(c)
        check(
          row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8),
          'actual defender fidget operands required',
        )
        for (let i = 0; i < 5; i++) {
          const low = c.data.knownWords[2 + i * 2],
            high = c.data.knownWords[3 + i * 2]
          check(low !== undefined && high !== undefined, 'initialized defender fidget handles required')
          if (i === 0)
            check(
              animationApply(animationReferenceResolve, o.references, [animationFreeze({ low, high })])?.entity ===
                f.actor.deref(),
              'defender fidget self Reference changed',
            )
          else check(low === 0 && high === 0, 'defender fidget extra operands require their defining owner')
        }
        return 1
      },
      beginAnimation: c => body(c, 'begin'),
      updateAnimation: c => body(c, 'update'),
      keepRunning: c => {
        const selected = () => {
          live(c)
          check(
            c.state.process?.phase === 'callback' && c.state.currentState === 4,
            'actual4298D0 fidget callback required',
          )
        }
        selected()
        let party: ReturnType<typeof anchor> | null = null
        return continueOriginalFidgetAnimation({
          guard: fn => draft.guard(fn),
          sourceId: () => f.actorId,
          inCombatMode: id => {
            check(id === f.actorId, 'actual fidget continuation actor required')
            selected()
            return withRead(read =>
              readOriginalCombatMode(id, {
                guard: fn => draft.guard(fn),
                intField: (who, key) => {
                  check(who === f.actorId, 'actual continuation field actor required')
                  return read.intField(actor, key)
                },
              }),
            )
          },
          intField: (id, key) => {
            check(id === f.actorId && key === 0xdb, 'actual fidget continuation flags required')
            selected()
            return withRead(read => read.intField(actor, key))
          },
          partyAnchor: () => {
            selected()
            party = anchor()
            return party.id
          },
          distance: (id, to) => {
            selected()
            check(id === f.actorId && party && to === party.id, 'actual lazy fidget continuation anchor required')
            const at = withRead(read => read.location(actor))
            return BigInt(Math.max(Math.abs(at.low - party.location.low), Math.abs(at.high - party.location.high)))
          },
          assertion: missing('fidget continuation assertion'),
          debugBreak: missing('fidget continuation debug break'),
        })
      },
      debitAction: (c, cost) => {
        live(c)
        check(
          cost === 4 && c.state.process?.phase === 'callback' && c.state.currentState === 3,
          'actual433270 cost4 callback required',
        )
        //40D9F0 compares the real slot actor to the legacy selected PC. Its
        //75 00 branch never skips4B7CD0. That routine returns1 before AP reads
        //when the actual5FC22C local-turn policy is disabled.
        const state = _self.sourceCombatState(draft)
        check(
          state.nativeLocalPc === null &&
            _self._p_impactPcPolicy.localTurnActorEnabled === false &&
            !_self._p_attackActionAccounting.active,
          'active fidget AP accounting requires its defining owner',
        )
        return 1
      },
      cleanupRoot: (c, arg) => {
        check(arg === 1, 'actual fidget cleanup table argument required')
        return body(c, 'cleanup')
      },
      resetPathOnTerminate: c => {
        live(c)
        check(c.state.process?.phase === 'terminate', 'actual fidget path termination required')
        w.plan.resetFidgetPathOnTerminate(f.common.key)
      },
      rawInterruptMode: id => {
        live()
        check(
          id === f.actorId && o.realtime === true && !_self._p_animationRestore,
          'actual realtime fidget cleanup mode required',
        )
        return 0
      },
      cancelAnimationEvents: id => {
        live()
        check(
          id === f.actorId && f.state.process?.phase === 'cancel-events',
          'actual fidget event cancellation required',
        )
        w.plan.cancelEvents(f.common.key)
      },
      freeSlot: id => {
        live()
        check(id === f.actorId && f.state.process?.phase === 'finish', 'actual fidget logical free required')
      },
      afterInterrupt: id => {
        live()
        check(
          id === f.actorId && !retired && !f.state.active && f.state.process?.phase === 'post-interrupt',
          'actual fidget post-interrupt capture required',
        )
        w.plan.finishEvent(f.common.key)
        w.plan.release(f.common.key)
        w.fidgetsAfter = animationFreeze(w.fidgetsAfter.filter(row => row !== f))
        retired = true
        live()
        withRead(read => _self._p_afterNpcAnimationInterrupt(w, actor, read, draft, live, missing))
      },
      budgetInterrupt: missing('callback budget'),
    }
  const process = f.state.process,
    result = stepOriginalFidgetGoalRun(
      f.state,
      process?.animationNative ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  if (result.status === 'ended') {
    if (external) {
      live()
      check(
        !retired && !result.state.active && result.state.flags === 0 && result.state.process === null,
        'actual external fidget completion required',
      )
      // Cancel/free this exact noncurrent allocation, leaving the original
      // selected projectile event and its pending damage/RNG transaction.
      w.plan.release(f.common.key)
      w.fidgetsAfter = animationFreeze(w.fidgetsAfter.filter(row => row !== f))
      external.validate()
    } else {
      check(
        retired && !result.state.active && result.state.process === null,
        'fidget completion requires its actual retirement and post tail',
      )
      live()
    }
  } else {
    check(
      !retired && (result.status === 'continued' || (!external && result.status === 'scheduled')),
      'actual live fidget continuation required',
    )
    const next = animationFreeze({ ...f, state: result.state })
    w.fidgetsAfter = animationFreeze(w.fidgetsAfter.map(row => (row === f ? next : row)))
    if (result.status === 'scheduled') {
      w.plan.schedule(f.common.key, result.state.dueNative)
      w.plan.finishEvent(f.common.key)
    }
  }
  return result
}

export function _m_leaveDefenderCombatMode(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): void {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(
      pair && pair.native === native && !_self._p_npcDefaultDeath && !_self._p_npcDamageApplicationInvocation,
      'ordinary defender combat exit requires its own invocation',
    )
    withAuthorityOriginalSourceAttackInputs(
      pair.inputs,
      draft,
      read =>
        _self._p_leaveDefenderCombatMode(native, draft, read, () => {
          check(
            _self._p_sourceAttack === pair &&
              _self._p_options === o &&
              !_self._p_npcDefaultDeath &&
              !_self._p_npcDamageApplicationInvocation,
            'ordinary defender combat exit expired',
          )
          animationApply(animationAssertDraft, o.scripts.engine, [draft])
        }),
      o.target,
    )
  })
}

export function _m__p_leaveDefenderCombatMode(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
  validate: () => void,
): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = o.target,
    owner = _self._p_actorAnimation,
    enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  validate()
  check(
    pair &&
      pair.native === native &&
      owner &&
      enrollment?.kind === 'native-impact' &&
      enrollment.actor === actor &&
      enrollment.inputs === pair.inputs &&
      read.target() === actor,
    'actual enrolled defender combat exit tuple required',
  )
  const field = (id: string | null, key: Parameters<OriginalCombatModeHost['intField']>[1]) => {
    validate()
    check(id === actor.sourcePath, 'actual defender combat exit operand required')
    return read.intField(actor, key)
  }
  if (readOriginalCombatMode(actor.sourcePath, { guard: fn => draft.guard(fn), intField: field }) === 0) return
  check(
    isOriginalNpcCombatArtContent(enrollment.content) &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'actual catalog-backed realtime offline defender combat exit required',
  )
  const content = enrollment.content,
    w = _self._p_animationDraft(draft)
  let installs = 0
  const live = () => {
      validate()
      check(
        _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft &&
          _self._p_actorAnimation === owner &&
          _self._p_actorRotationEnrollments.get(actor.sourcePath) === enrollment,
        'defender combat exit Work expired',
      )
    },
    same = (id: string | null) => {
      live()
      check(id === actor.sourcePath, 'actual defender combat exit actor required')
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original defender combat exit: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_COMBAT_EXIT',
        })
      },
    word = (aid: number) => {
      live()
      check(
        Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && [2, 12, 13].includes(aid >>> 28),
        'actual critter-family combat exit word required',
      )
      return aid
    },
    slots = () => {
      live()
      return _self._p_defenderGoalSlots(w, actor)
    },
    host: OriginalCombatModeHost = {
      guard: fn => draft.guard(fn),
      intField: field,
      setIntField: (id, key, value) => {
        same(id)
        const before = readOriginalNpcReactionActor(w.npcReactionAfter, actor.sourcePath)
        check(
          key === 0xda && value === (before.critterFlags & ~0x40000) >>> 0,
          'only the actual defender combat exit bit is writable',
        )
        w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, actor.sourcePath, {
          critterFlags: value,
        })
        check(field(id, key) >>> 0 === value, 'canonical defender combat exit flag differs')
      },
      isLocalPc: id => {
        same(id)
        check(
          _self.sourceCombatState(draft).nativeLocalPc === null,
          'actual headless defender local-PC selector required',
        )
        return 0
      },
      isDead: id => {
        same(id)
        return Number(originalCritterIsDead(read.resources(actor).hitPoints))
      },
      canAct: id => {
        same(id)
        const r = read.resources(actor)
        return originalCritterCanAct(actor, {
          guard: fn => draft.guard(fn),
          objectFlags: () => read.intField(actor, 0x13),
          objectType: () => field(id, 0x14f),
          critterFlags: () => field(id, 0xda),
          spellFlags: () => field(id, 0x14),
          currentHp: () => r.hitPoints,
          currentFatigue: () => r.fatiguePoints,
        })
      },
      hasLegacyAuthority: () => {
        live()
        check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline defender authority required')
        return 1
      },
      legacyNetworkFlags: () => {
        live()
        return _self._p_attackRangedEnvironment.multiplayerFlags
      },
      nativeObjectIdentity: missing('legacy identity'),
      replicateCombatToggle: missing('legacy combat packet'),
      turnBasedMode: () => {
        live()
        check(o.realtime === true && !_self._p_attackActionAccounting.active, 'actual realtime defender exit required')
        return 0
      },
      artAnimation: aid => originalCurrentAidAnimation(word(aid)),
      setArtAnimation: (aid, animation) => {
        check(animation === 0, 'actual Stand0 exit operand required')
        const result = originalCurrentAidAnimationChange(word(aid), animation)
        check(!result.rangeExceeded, 'exit ART range diagnostic required')
        return result.aid
      },
      setArtWeapon: (aid, weapon) => {
        check(weapon === 0, 'actual Unarmed0 exit operand required')
        return (word(aid) & ~15) >>> 0
      },
      setArtShield: withOriginalCombatShield,
      unlockAiTarget: id => {
        same(id)
        check(
          field(id, 0x14f) === 16 && (field(id, 0xdb) & 0x200000) === 0,
          '4AFC70 set target-lock requires its actual flag owner',
        )
      },
      beforeLocalTurnStart: missing('local turn start'),
      localTurnStart: missing('local turn start'),
      notifyLocalTurnStart: missing('local turn start'),
      localTurnActorEnabled: missing('local actor'),
      stageLocalTurnActor: missing('local actor'),
      notifyLocalTurnEnd: missing('local turn end'),
      finishLocalTurnEnd: missing('local turn end'),
      stopCombatMusic: missing('local music'),
      stage43D0E0: missing('invisible actor effect'),
      combatMusicActive: missing('combat entry music'),
      musicChannelActive: missing('combat entry music'),
      musicChannelPosition: missing('combat entry music'),
      setMusicResume: missing('combat entry music'),
      selectMusicList: missing('combat entry music'),
      setCombatMusicActive: missing('combat entry music'),
      random: missing('combat entry RNG'),
      startCombatTrack: missing('combat entry music'),
      setCombatTrackHandle: missing('combat entry music'),
      startCombatLoop: missing('combat entry music'),
      setCombatLoopHandle: missing('combat entry music'),
      equippedItem: missing('combat entry equipment'),
      itemAidWeapon: originalItemCombatWeapon,
      reportInvalidItemArt: missing('combat entry ART diagnostic'),
      artInfo: aid => {
        const clip = readOriginalNpcCombatArtClip(content, (word(aid) & ~0x7c000) >>> 0)
        return { status: 0, frameCount: clip.framesPerRotation }
      },
      artFrame: aid => (word(aid) >>> 14) & 31,
      setArtFrame: (aid, frame) => {
        check(frame === 0, 'actual exit frame0 operand required')
        return (word(aid) & ~0x7c000) >>> 0
      },
      installAid: (id, aid) => {
        same(id)
        if ((read.intField(actor, 0x13) & 1) !== 0) return
        check(
          installs < 2 &&
            !_self._p_defenderCombatExitWord &&
            !_self._p_defenderSelectionWord &&
            !_self._p_defenderAttackBodyWord &&
            !_self._p_defenderFacing &&
            !_self._p_npcImpactFacing &&
            !_self._p_npcImmediateAiInputs,
          'actual exclusive defender combat exit writer required',
        )
        let expected = field(id, 1) >>> 0
        if (installs === 0) {
          const animation = originalCurrentAidAnimation(expected)
          if (animation === 20 || animation === 21) expected = originalCurrentAidAnimationChange(expected, 0).aid
          expected = withOriginalCombatShield((expected & ~15) >>> 0, 0)
          const clip = readOriginalNpcCombatArtClip(content, (expected & ~0x7c000) >>> 0)
          if (((expected >>> 14) & 31) >= clip.framesPerRotation) expected = (expected & ~0x7c000) >>> 0
        } else expected = withOriginalCombatShield((expected & ~15) >>> 0, 0)
        check(word(aid) === expected, 'defender exit word differs from the ordered native transformation')
        const grant = animationFreeze({})
        _self._p_defenderCombatExitWord = animationFreeze({
          grant,
          owner,
          actor,
          word: aid,
          draft,
          read,
          work: w,
          validate: live,
        })
        try {
          stageAuthorityOriginalActorCombatExit(owner, _self, grant, draft)
          installs++
        } finally {
          _self._p_defenderCombatExitWord = null
        }
      },
      notifyLocalCombatMode: missing('local combat UI'),
      refreshLocalCombat: missing('local combat UI'),
      startFidget: missing('combat entry idle'),
      isFidgeting: id => {
        same(id)
        const q = slots(),
          headers = q.headers.some(h => h.goal === 2) ? q.headers : [...q.headers, ORIGINAL_FIDGET_GOAL_HEADER]
        return Number(!!findOriginalActorCompatibleGoal(q.slots, q.handle, 2, headers))
      },
      stopFidget: (id, priority, first, second) => {
        same(id)
        check(
          priority === 3 && first === 0 && second === 0,
          'actual defender exit idle interruption operands required',
        )
        _self._p_interruptDefenderExitFidget(w, actor, draft, live)
      },
      notifyCombatEffect: missing('worn combat effect'),
      reportCombatArtFailure: missing('combat ART diagnostic'),
    }
  check(!_self._p_defenderCombatExitInvocation, 'defender combat exit is nonreentrant')
  _self._p_defenderCombatExitInvocation = animationFreeze({ token: animationFreeze({}), work: w, draft, read })
  try {
    leaveOriginalCombatMode(actor.sourcePath, host)
    live()
  } finally {
    _self._p_defenderCombatExitInvocation = null
  }
}

export function _m_readDefenderCombatExitWordClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number }> {
  const claim = _self._p_defenderCombatExitWord
  check(
    claim && claim.owner === owner && claim.grant === grant && claim.draft === draft,
    'actual active defender combat exit word claim required',
  )
  claim.validate()
  check(
    _self._p_actorAnimation === owner && claim.work === _self._p_animationWork,
    'defender combat exit word owner changed',
  )
  return animationFreeze({ actor: claim.actor, word: claim.word })
}

export function _m__p_interruptDefenderExitFidget(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  validate: () => void,
): void {
  const inv = _self._p_defenderCombatExitInvocation
  check(inv && inv.work === w && inv.draft === draft, 'actual defender combat exit interruption required')
  const event = w.plan.view().inFlight,
    selected = () => {
      validate()
      check(_self._p_defenderCombatExitInvocation === inv, 'defender exit interruption expired')
      const now = w.plan.view().inFlight
      check(
        event
          ? now &&
              now.eventId === event.eventId &&
              now.slot === event.slot &&
              now.generation === event.generation &&
              now.allocationSerial === event.allocationSerial &&
              now.dueNative === event.dueNative
          : now === null,
        'defender idle cleanup changed the enclosing event',
      )
    },
    q = _self._p_defenderGoalSlots(w, actor)
  interruptOriginalActorGoalSlots(q.handle, 3, 0, 0, {
    guard: fn => draft.guard(fn),
    legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
    slots: () => {
      selected()
      return _self._p_defenderGoalSlots(w, actor).slots
    },
    interrupt: (slot, priority) => {
      selected()
      const actual = _self._p_defenderGoalSlots(w, actor),
        row = actual.slots.find(row => row.slot === slot.slot),
        cell = w.plan.cells(actor.sourcePath).find(row => row.slot === slot.slot)
      check(
        row &&
          cell &&
          row.flags === slot.flags &&
          row.goalDepth === slot.goalDepth &&
          row.rootGoal === slot.rootGoal &&
          row.currentGoal === slot.currentGoal,
        'actual live defender exit idle slot required',
      )
      const decision = decideOriginalActorGoalInterrupt(row, priority, 0, event?.slot ?? -1, actual.headers)
      if (decision.action === 'keep-header8' || decision.nativeReturn === 0) return decision.nativeReturn
      check(
        cell.lane === 'fidget' && decision.action === 'cancel-and-cleanup',
        'combat exit interruption requires its defining goal cleanup owner',
      )
      const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
      check(
        f && f.actor.deref() === actor && f.state.process === null,
        'actual quiescent defender exit idle required',
      )
      const state = interruptOriginalFidgetGoalRun(f.state, w.plan.view().clockNative)
      check(state.flags === decision.flags, 'actual exit idle interruption flags required')
      w.fidgetsAfter = animationFreeze(
        w.fidgetsAfter.map(row => (row === f ? animationFreeze({ ...f, state }) : row)),
      )
      const intent: NpcFidgetInterruption = animationFreeze({
        kind: 'combat-exit',
        key: f.common.key,
        stamp: f.stamp,
        token: inv.token,
        read: inv.read,
        validate: selected,
      })
      for (let n = 0; ; n++) {
        selected()
        check(n < 128, 'defender exit idle cleanup callback limit reached')
        const current = _self._p_findFidget(w.fidgetsAfter, f.common.key)
        check(
          current && current.stamp === f.stamp && current.actor.deref() === actor,
          'actual retained defender exit idle allocation required',
        )
        const result = _self._p_stepNpcFidget(w, current, draft, intent)
        selected()
        if (result.status === 'ended') {
          check(!_self._p_findFidget(w.fidgetsAfter, f.common.key), 'completed exit idle retains its allocation')
          return 1
        }
        check(result.status === 'continued', 'external exit idle cleanup must finish without scheduling')
      }
    },
  })
}

export function _m_acceptsDefenderCombatExitWordRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender combat exit Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorCombatExitRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m_processNpcDeath(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: AuthorityNativeNpcDamage,
  token: object,
  draft: ScriptTransactionDraft,
): AuthorityNativeNpcDeathResult {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    application = _self._p_npcDamageApplicationInvocation
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      pair &&
        pair.native === native &&
        application &&
        application.coordinator === coordinator &&
        application.draft === draft &&
        _self._p_casting &&
        !_self._p_npcDefaultDeath,
      'actual nonreentrant defender death runtime required',
    )
    const server = npcCaptureLive(pair.server)
    check(server, 'actual defender death Server required')
    const routes = require('../AuthorityServer') as typeof import('../AuthorityServer'),
      claim = readAuthorityNativeNpcDeathClaim(coordinator, _self, native, token, draft)
    check(
      claim.actor === o.target &&
        claim.attacker === pair.actor &&
        claim.resources === o.resources &&
        routes.readAuthorityNativeNpcDamageCoordinator(server, _self, claim.actor) === coordinator,
      'actual factory defender death tuple required',
    )
    _self._p_projectileContext(application.work, application.projectile, draft)
    const inv = animationFreeze({ native, coordinator, token, draft, actor: claim.actor, work: application.work }),
      read = application.read
    _self._p_npcDefaultDeath = inv
    check(!inv.work.npcDeathAfter, 'defender already has an actual death lifecycle')
    let second: number | null = null,
      decay: AuthorityNativeNpcDeathResult['decay'] = null,
      focus: AuthorityNativeNpcDeathResult['focus'] = null,
      goal: DeathCell | null = null
    const live = () => {
        check(
          _self._p_npcDefaultDeath === inv && _self._p_npcDamageApplicationInvocation === application,
          'defender death invocation ended',
        )
        _self._p_projectileContext(inv.work, application.projectile, draft)
        readAuthorityNativeNpcDeathClaim(coordinator, _self, native, token, draft)
      },
      same = (id: string) => {
        live()
        check(id === claim.actor.sourcePath, 'actual defender death operand required')
      },
      entity = (id: string) => {
        live()
        const actor = id === claim.actor.sourcePath ? claim.actor : id === pair.actor.sourcePath ? pair.actor : null
        check(actor, 'actual defender death Source actor required')
        return actor
      },
      field = (id: string, key: number) => read.intField(entity(id), key),
      links = (actor: AuthorityEntity) => {
        live()
        const social = o.social,
          cap = captureOriginalSocialCombatLinks(
            social,
            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            actor.sourcePath,
          )
        let open = true
        const close = () => {
          if (open) {
            open = false
            disposeOriginalSocialPlanningLeader(social, cap)
          }
        }
        try {
          const value = readOriginalSocialCombatLinks(social, cap, draft)
          draft.enlist({
            preflightApply: () => {
              check(open, 'defender death Social view expired')
              check(
                JSON.stringify(readOriginalSocialCombatLinks(social, cap, draft)) === JSON.stringify(value),
                'defender death party links changed',
              )
            },
            apply() {},
            rollback: close,
            publish: close,
            discard: close,
          })
          return value
        } catch (error) {
          close()
          throw error
        }
      },
      seedReaction = () => {
        live()
        const source = originalSocialActor(o.catalog, claim.actor.sourcePath)
        check(source.type === 'Npc' && source.role === 'source', 'actual defender reaction Source required')
        inv.work.npcReactionAfter = ensureOriginalNpcReactionActor(inv.work.npcReactionAfter, {
          id: claim.actor.sourcePath,
          critterFlags: originalSocialInt(source, 'CRITTER_FLAGS') >>> 0,
          combatFocusId: originalSocialReference(source, 'NPC_COMBAT_FOCUS'),
          fleeingFromId: originalSocialReference(source, 'CRITTER_FLEEING_FROM'),
        })
      },
      missing =
        (name: string) =>
        (..._args: unknown[]): never => {
          live()
          throw Object.assign(new Error('Original NPC death: ' + name + ' requires its defining owner'), {
            code: 'UNSUPPORTED_ORIGINAL_NPC_DEATH',
          })
        }
    try {
      const outcome = processOriginalCritterDeath(
        {
          guard: fn => draft.guard(fn),
          trimPendingEffects: id => {
            same(id)
            check((field(id, 0x13) & 0x200000) === 0, 'NPC pending effects require the actual4D5620 trim writer')
          },
          objectEvent: (triggerer, attachee, extra, event, arg) => {
            same(attachee)
            check(
              triggerer === claim.killer && extra === null && event === 12 && arg === 0,
              'actual defender Dying12 operands required',
            )
            const key = claim.actor.sourcePath + '#12',
              attached = draft.attachmentBinding(key)
            return attached
              ? Number(
                  draft.invoke({
                    scriptId: attached.scriptId,
                    attachmentId: key,
                    attachmentPoint: 12,
                    triggererId: triggerer,
                    attacheeId: attachee,
                    extraId: null,
                    playerId: o.player.id,
                  }),
                )
              : 1
          },
          intField: field,
          setIntField: (id, key, value) => {
            same(id)
            check(
              key === 0xf4 && second === null && value >= 0 && value < 60,
              'actual once-only defender death second required',
            )
            second = value
          },
          leaveCombatMode: id => {
            same(id)
            _self._p_leaveDefenderCombatMode(native, draft, read, live)
          },
          secondWithinMinute: () => {
            live()
            const calendar = _self._p_npcDeathCalendar()
            check(calendar, 'actual NPC death Calendar required')
            return (
              Math.floor(
                (readOriginalCalendarDateTimeAtElapsed(calendar, draft.gameClockMs()).milliseconds >>> 0) / 1000,
              ) % 60
            )
          },
          stopSpells: id => {
            same(id)
            check((field(id, 0x14) & 0x4000) === 0, 'NPC death inventory spill requires its actual spell-list writer')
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
              claim.actor,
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
              claim.actor,
            )
          },
          refreshTurnBasedActor: id => {
            same(id)
            check(
              o.realtime === true && !_self._p_attackActionAccounting.active,
              'actual realtime defender death turn owner required',
            )
          },
          scheduleCombatFocusWipe: id => {
            same(id)
            check(focus === null, 'once-only initial combat-focus request required')
            scheduleOriginalCombatFocusWipe(
              {
                guard: fn => draft.guard(fn),
                isPrototype: () => Number(read.intField(claim.actor, 0x13) >>> 31),
                gameSeconds: () =>
                  originalItemDecayGameSeconds(
                    readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), draft.gameClockMs()),
                  ),
                schedule: (event, delay) => {
                  same(event.victim)
                  check(event.nativeType === 26 && delay === 600000, 'actual defender focus request required')
                  draft.enqueueHostEvent(
                    {
                      kind: 'original-combat-focus',
                      nativeType: 26,
                      holderId: claim.actor.sourcePath,
                      scheduledAtSeconds: event.scheduledAtSeconds,
                    },
                    delay,
                  )
                  focus = animationFreeze({
                    scheduledAtSeconds: event.scheduledAtSeconds,
                    dueMs: draft.gameClockMs() + delay,
                    killerId: claim.killer,
                  })
                  return 1
                },
              },
              id,
            )
          },
          setCombatFocus: (id, value) => {
            same(id)
            check(value === claim.killer, 'actual killer focus required')
            if (value !== null) entity(value)
            seedReaction()
            inv.work.npcReactionAfter = updateOriginalNpcReactionActor(inv.work.npcReactionAfter, id, {
              combatFocusId: value,
            })
          },
          notifyNpcKilled: (id, killer) => {
            same(id)
            check(killer === claim.killer, 'actual killed-notification killer required')
            seedReaction()
            //4AF170 resets mode2 only, then scans native root/current Goal25.
            const state = readOriginalNpcReactionActor(inv.work.npcReactionAfter, id),
              mode = readOriginalNpcThreatState(
                {
                  guard: fn => draft.guard(fn),
                  intField: (_id, key) => field(id, key),
                  objectField: (_id, key) => (key === 0xe6 ? state.fleeingFromId : state.combatFocusId),
                },
                id,
              )
            check(mode.mode !== 2, 'killed fleeing actor requires its complete4AABE0 reset owner')
            const slots = _self._p_defenderGoalSlots(inv.work, claim.actor)
            check(
              !slots.slots.some(row => row.rootGoal === 25 || row.currentGoal === 25),
              'killed Goal25 requires its actual clear-goal interruption owner',
            )
            //4AA8C0 resumes waiting followers before later death cleanup.
            // This actual unled profile reaches its early return; the shared
            // kernel must not turn an unsupported party writer into a no-op.
            resumeOriginalWaitingFollower(
              {
                guard: fn => draft.guard(fn),
                objectType: who => {
                  same(who)
                  return field(who, 0x14f)
                },
                multiplayerFlags: () => {
                  live()
                  const flags = _self._p_attackRangedEnvironment.multiplayerFlags
                  check(flags === 0, 'killed follower notification requires its offline party profile')
                  return flags
                },
                leader: who => {
                  same(who)
                  const leader = links(claim.actor).leaderId
                  check(leader === null, 'killed follower notification requires its actual party owner')
                  return leader
                },
                npcFlags: who => {
                  same(who)
                  return field(who, 0x118) >>> 0
                },
                recruitmentReason: missing('waiting follower recruitment'),
                setNpcFlags: missing('waiting follower flag write'),
                setLeader: missing('waiting follower leader write'),
                cancelWaitingEvents: missing('waiting follower event17 cancellation'),
                recruitFollower: missing('waiting follower rejoin'),
              },
              id,
              1,
            )
            if (killer !== null)
              check(field(killer, 0x14f) !== 15, 'PC killer witness reaction requires its ordered Ground/AI writer')
          },
          pcLeader: id => {
            const actor = entity(id),
              leader = links(actor).pcLeaderId
            check(leader === null, 'kill credit requires its actual PC experience/reputation owner')
            return null
          },
          awardExperience: missing('kill experience'),
          recordKill: missing('kill record'),
          adjustKillReputation: missing('kill reputation'),
          withFollowers: missing('kill follower notifications'),
          leader: id => {
            same(id)
            return links(claim.actor).leaderId
          },
          removeFollower: missing('victim follower removal'),
          updateNpcLeader: (id, previous) => {
            same(id)
            check(previous === null, 'changed victim leader requires its complete party writer')
            _self._p_stageNpcDeathLeader(o.social, claim.actor, draft)
          },
          refreshNpcAi: id => {
            same(id)
            check(
              field(id, 0x14f) === 16 && (field(id, 0x118) & 0x100000) === 0,
              'NPC AI cache decrement requires its defining count owner',
            )
          },
          pcDeath: missing('unreached PC death'),
          currentAid: id => {
            same(id)
            return field(id, 1)
          },
          artWeapon: aid => aid & 15,
          setArtWeapon: (aid, weapon) => {
            live()
            check(weapon === 0, 'actual death Unarmed0 required')
            return (aid & ~15) >>> 0
          },
          setCurrentAid: missing('death weapon install after combat exit'),
          requestDeathAnimation: (id, animation) => {
            same(id)
            check(animation === claim.animation && !goal, 'actual once-only NPC death animation required')
            goal = _self._p_registerNpcDeath(inv.work, claim.actor, animation, draft, read, live)
            return goal ? 1 : 0
          },
          scheduleCorpseDecay: id => {
            same(id)
            check(decay === null, 'once-only initial corpse request required')
            return scheduleOriginalCorpseDecay(
              {
                guard: fn => draft.guard(fn),
                isPrototype: () => Number(read.intField(claim.actor, 0x13) >>> 31),
                objectType: () => field(id, 0x14f),
                gameSeconds: () =>
                  originalItemDecayGameSeconds(
                    readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), draft.gameClockMs()),
                  ),
                schedule: (event, delay) => {
                  same(event.victim)
                  check(event.nativeType === 24 && delay === 86400000, 'actual defender corpse request required')
                  draft.enqueueHostEvent(
                    {
                      kind: 'original-corpse-decay',
                      nativeType: 24,
                      holderId: id,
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
            check(amount === 32000, 'actual defender death absolute HP tail required')
            return claim.hpTail()
          },
          triggerVictimWornDeathEffects: (killer, id) => {
            same(id)
            check(killer === claim.killer && killer !== null, 'actual defender worn-death killer required')
            for (let slot = 1000; slot <= 1008; slot++) {
              const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
              if (item)
                check(read.intField(item, 100) === 10000, 'NPC worn death spells require their actual caster owner')
            }
          },
        },
        claim.actor.sourcePath,
        claim.killer,
        claim.animation,
      )
      check(outcome === 'vetoed' || outcome === 'completed', 'destroyed defender needs its actual destruction owner')
      const result = animationFreeze({ outcome, second, decay, focus })
      inv.work.npcDeathAfter = animationFreeze({
        actorId: claim.actor.sourcePath,
        killerId: claim.killer,
        result,
        goal,
        corpseApplied: false,
        focusRequests: animationFreeze(focus ? [focus] : []),
      })
      return result
    } finally {
      if (_self._p_npcDefaultDeath === inv) _self._p_npcDefaultDeath = null
    }
  })
}

export function _m__p_interruptDefenderForDeath(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
  validate: () => void,
): number {
  const inv = _self._p_npcDefaultDeath
  check(
    inv && inv.work === w && inv.actor === actor && inv.draft === draft,
    'actual NPC death priority5 request required',
  )
  const event = w.plan.view().inFlight,
    live = () => {
      validate()
      check(_self._p_npcDefaultDeath === inv, 'NPC death interruption expired')
      const now = w.plan.view().inFlight
      check(
        event
          ? now &&
              now.eventId === event.eventId &&
              now.slot === event.slot &&
              now.generation === event.generation &&
              now.allocationSerial === event.allocationSerial &&
              now.dueNative === event.dueNative
          : now === null,
        'NPC death cleanup changed its enclosing event',
      )
    },
    q = _self._p_defenderGoalSlots(w, actor)
  return interruptOriginalActorGoalSlots(q.handle, 5, 0, 0, {
    guard: fn => draft.guard(fn),
    legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
    slots: () => {
      live()
      return _self._p_defenderGoalSlots(w, actor).slots
    },
    interrupt: (slot, priority) => {
      live()
      const actual = _self._p_defenderGoalSlots(w, actor),
        selected = actual.slots.find(row => row.slot === slot.slot),
        cell = w.plan.cells(actor.sourcePath).find(row => row.slot === slot.slot)
      check(
        selected &&
          cell &&
          selected.flags === slot.flags &&
          selected.goalDepth === slot.goalDepth &&
          selected.rootGoal === slot.rootGoal &&
          selected.currentGoal === slot.currentGoal,
        'actual live NPC death priority slot required',
      )
      const decision = decideOriginalActorGoalInterrupt(selected, priority, 0, event?.slot ?? -1, actual.headers)
      if (decision.action === 'keep-header8' || decision.nativeReturn === 0) return decision.nativeReturn
      check(
        decision.action === 'cancel-and-cleanup',
        'NPC death current-slot interruption requires its defining owner',
      )
      if (cell.lane === 'turn') {
        const owner = _self._p_actorAnimation
        check(owner && !_self._p_npcDeathTurnInterrupt, 'actual nonreentrant death turn owner required')
        const grant = animationFreeze({})
        _self._p_npcDeathTurnInterrupt = animationFreeze({
          grant,
          owner,
          actor,
          key: cell.key,
          draft,
          read,
          work: w,
          validate: live,
        })
        try {
          return interruptAuthorityOriginalActorDeathTurn(owner, _self, grant, draft)
        } finally {
          _self._p_npcDeathTurnInterrupt = null
        }
      }
      if (cell.lane === 'attack') {
        const before = w.npcAttacksAfter.find(row => row.common.key === cell.key)
        check(before && before.state.process === null, 'actual quiescent defender attack interruption required')
        const state = interruptOriginalAttackGoalRun(before.state, w.plan.view().clockNative)
        check(state.flags === decision.flags, 'actual NPC death attack interruption flags required')
        w.npcAttacksAfter = animationFreeze(
          w.npcAttacksAfter.map(row => (row === before ? animationFreeze({ ...before, state }) : row)),
        )
        for (let n = 0; ; n++) {
          live()
          check(n < 256, 'NPC death attack cleanup callback limit reached')
          const current = w.npcAttacksAfter.find(row => row.common.key === cell.key)
          check(current && current.pins === before.pins, 'actual retained attack interruption allocation required')
          const result = _self._p_stepNpcAttack(w, current, draft, { token: inv.token, read, validate: live })
          live()
          if (result.status === 'ended') {
            check(
              !w.npcAttacksAfter.some(row => row.common.key === cell.key),
              'completed death attack cleanup retains its payload',
            )
            return 1
          }
          check(result.status === 'continued', 'NPC death external attack cleanup must not schedule')
        }
      }
      check(cell.lane === 'fidget', 'NPC death interruption requires its defining goal cleanup owner')
      const before = _self._p_findFidget(w.fidgetsAfter, cell.key)
      check(before && before.state.process === null, 'actual quiescent death idle interruption required')
      const state = interruptOriginalFidgetGoalRun(before.state, w.plan.view().clockNative)
      check(state.flags === decision.flags, 'actual NPC death idle interruption flags required')
      w.fidgetsAfter = animationFreeze(
        w.fidgetsAfter.map(row => (row === before ? animationFreeze({ ...before, state }) : row)),
      )
      const intent: NpcFidgetInterruption = animationFreeze({
        kind: 'npc-death',
        key: cell.key,
        stamp: before.stamp,
        token: inv.token,
        read,
        validate: live,
      })
      for (let n = 0; ; n++) {
        live()
        check(n < 128, 'NPC death idle cleanup callback limit reached')
        const current = _self._p_findFidget(w.fidgetsAfter, cell.key)
        check(
          current && current.stamp === before.stamp,
          'actual retained death idle interruption allocation required',
        )
        const result = _self._p_stepNpcFidget(w, current, draft, intent)
        live()
        if (result.status === 'ended') {
          check(!_self._p_findFidget(w.fidgetsAfter, cell.key), 'completed death idle cleanup retains its payload')
          return 1
        }
        check(result.status === 'continued', 'NPC death external idle cleanup must not schedule')
      }
    },
  })
}

export function _m_npcDeathTurnClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; key: OriginalAnimationCellKey }> {
  const claim = _self._p_npcDeathTurnInterrupt,
    inv = _self._p_npcDefaultDeath
  check(
    claim &&
      inv &&
      claim.owner === owner &&
      claim.grant === grant &&
      claim.draft === draft &&
      claim.work === inv.work &&
      claim.actor === inv.actor &&
      inv.draft === draft,
    'actual active NPC death turn grant required',
  )
  claim.validate()
  check(_self._p_actorAnimation === owner, 'NPC death turn owner changed')
  return animationFreeze({ actor: claim.actor, key: claim.key })
}

export function _m_acceptsNpcDeathTurnRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender death-turn Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorDeathTurnRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m__p_registerNpcDeath(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  animation: number,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
  validate: () => void,
): DeathCell | null {
  const { options: o } = _self._p_scope(),
    inv = _self._p_npcDefaultDeath,
    enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  validate()
  check(
    inv &&
      inv.work === w &&
      inv.draft === draft &&
      inv.actor === actor &&
      actor === o.target &&
      enrollment?.kind === 'native-impact' &&
      isOriginalNpcCombatArtContent(enrollment.content),
    'actual defender death constructor required',
  )
  check(
    [7, 17, 18, 19].includes(animation) &&
      (read.intField(actor, 1) & 15) === 0 &&
      (read.intField(actor, 0xda) & 0x40000) === 0,
    'defender death must complete combat exit first',
  )
  readOriginalNpcCombatArtClip(
    enrollment.content,
    (((read.intField(actor, 1) >>> 0) & ~0x7c7c0) | (animation << 6)) >>> 0,
  )
  const self = animationApply(animationReferenceHandle, o.references, [actor])
  check(
    self && animationApply(animationReferenceResolve, o.references, [self])?.entity === actor,
    'actual defender death Reference required',
  )
  let data: OriginalInitializedActorGoalData | null = null,
    created: DeathCell | null = null
  requestOriginalDeathAnimation(
    {
      guard: fn => draft.guard(fn),
      initialize: (id, type) => {
        validate()
        check(id === actor.sourcePath && type === 31 && !data, 'once-only initialized NPC death31 required')
        data = initializeOriginalActorGoalData(self, 31)
        return 1
      },
      setAnimationOperand: value => {
        validate()
        check(data && value === animation, 'actual NPC death animation operand required')
        data = patchOriginalDeathGoalAnimation(data, value)
      },
      register: output => {
        validate()
        check(output === 0x5a1908 && data, 'actual NPC death output and initialized DATA required')
        if (animationApply(fidgetDestroyed, o.references, [self])) return 0
        if (!_self._p_interruptDefenderForDeath(w, actor, draft, read, validate)) return 0
        const key = w.plan.allocate('death', actor.sourcePath)
        if (!key) return 0
        let stamp: EntityPlanningAllocationStamp | undefined
        try {
          stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
          const notifications: OriginalNotificationWrites[] = []
          for (let i = 0; i < 5; i++) {
            const low = data.knownWords[2 + i * 2],
              high = data.knownWords[3 + i * 2]
            check(low !== undefined && high !== undefined, 'actual NPC death notification operand required')
            npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
          }
          const state = createOriginalDeathGoalRun(
            actor.sourcePath,
            data,
            w.plan.view().clockNative,
            w.plan.readScratch(key).frameIntervalMs,
          )
          created = animationFreeze({
            state,
            key,
            common: w.plan.cell(key),
            actor: new WeakRef(actor),
            actorId: actor.sourcePath,
            stamp,
            data,
            notifications: animationFreeze(notifications),
            dueNative: state.dueNative,
          })
          w.plan.schedule(key, state.dueNative)
          npcAppend(w.newNpcDeaths, created)
          stamp = undefined
          _self._p_assertNpcDeath(created, w.plan.cells())
          return 1
        } catch (error) {
          if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
          throw error
        }
      },
    },
    actor.sourcePath,
    animation,
  )
  return created
}

export function _m__p_assertNpcDeath(_self: AuthorityOriginalSpellWorld, f: DeathCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(row => row.key === f.key),
    ended = !f.state.active && !f.state.process
  check(
    actor === o.target &&
      actor !== o.player &&
      actor.base.type === 'Npc' &&
      f.actorId === actor.sourcePath &&
      f.state.actorId === f.actorId,
    'actual defender death actor required',
  )
  if (ended) check(!cell, 'completed NPC death retains its allocation')
  else
    check(
      f.common &&
        cell &&
        cell.lane === 'death' &&
        cell.subject === f.actorId &&
        cell.slot === f.common.slot &&
        cell.generation === f.common.generation &&
        cell.allocationSerial === f.common.allocationSerial,
      'actual NPC death/common allocation required',
    )
  check(
    f.data.goalType === 31 &&
      f.state.data.goalType === 31 &&
      f.state.data.self.low === f.data.self.low &&
      f.state.data.self.high === f.data.self.high &&
      f.state.data.knownWords[30] === f.data.knownWords[30] &&
      f.notifications.length === 5,
    'actual NPC death initialized operands required',
  )
  const registration = animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [f.stamp]) as
    | { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> }
    | undefined
  try {
    assertManagerPlanningAllocation(
      o.manager,
      registration?.stamp ?? f.stamp,
      actor as unknown as Entity,
      o.manager.entities,
    )
  } catch (error) {
    throw new Error(
      'NPC death allocation at state ' +
        f.state.currentState +
        ' phase ' +
        (f.state.process?.phase ?? 'idle') +
        '; renewed registry ' +
        (registration ? registration.registry === o.manager.entities : 'absent'),
      { cause: error },
    )
  }
  check(
    animationApply(animationReferenceResolve, o.references, [f.data.self])?.entity === actor,
    'defender death Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const handle = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      saved = f.notifications[i]!,
      actual =
        i === 0 && actor.base.flags.has('Destroyed')
          ? readAuthorityNpcCorpseDeathNotification(o.references, _self.npcCorpseOwner()!, actor)
          : (animationApply(fidgetPeek, o.references, [handle]) as OriginalNotificationWrites)
    check(
      saved.currentHandle.low === handle.low && saved.currentHandle.high === handle.high,
      'NPC death notification handle changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(saved.knownBytes).length &&
        keys.every(key => actual.knownBytes[Number(key)] === saved.knownBytes[Number(key)]),
      'NPC death notification Source changed',
    )
  }
}

export function _m__p_npcDeathContext(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft, c?: OriginalDeathGoalContext): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      !_self._p_animationRestore &&
      w.npcDeathAfter?.goal === f,
    'actual selected NPC death Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertNpcDeath(f, w.plan.cells())
  const event = w.plan.view().inFlight
  check(
    event &&
      f.common &&
      event.slot === f.common.slot &&
      event.generation === f.common.generation &&
      event.allocationSerial === f.common.allocationSerial,
    'actual selected NPC death event required',
  )
  const actual = readAuthorityResourceOriginalNpcDeath(o.resources, o.target, draft)
  check(
    actual && actual.result === w.npcDeathAfter.result && actual.result.outcome === 'completed',
    'NPC death callback requires the completed Resource kernel',
  )
  if (c)
    check(
      c.data === c.state.data &&
        c.data.goalType === 31 &&
        c.state.actorId === f.actorId &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high,
      'actual NPC death callback operands required',
    )
}

export function _m__p_stageNpcDeathWord(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  f: DeathCell,
  c: OriginalDeathGoalContext,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
  operation: 'select' | 'begin' | 'advance' | 'cleanup',
  aid: number,
): void {
  _self._p_npcDeathContext(w, f, draft, c)
  const { options: o } = _self._p_scope(),
    owner = _self._p_actorAnimation,
    enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
  check(
    owner &&
      _self._p_npcDeathInvocation?.cell === f &&
      _self._p_npcDeathInvocation.context === c &&
      !_self._p_defenderDeathWord &&
      enrollment?.kind === 'native-impact' &&
      enrollment.actor === o.target &&
      isOriginalNpcCombatArtContent(enrollment.content),
    'actual transient NPC death word callback required',
  )
  check(
    operation === 'cleanup'
      ? ['forward-cleanup', 'reverse-cleanup'].includes(c.state.process?.phase ?? '')
      : c.state.process?.phase === 'callback' &&
          c.state.currentState === (operation === 'select' ? 4 : operation === 'begin' ? 5 : 1),
    'actual NPC death word phase required',
  )
  const before = read.intField(o.target, 1) >>> 0,
    content = enrollment.content,
    expected =
      operation === 'select'
        ? ((before & ~0x7c7c0) | (c.data.knownWords[30]! << 6)) >>> 0
        : operation === 'begin'
          ? c.state.frameAid
          : operation === 'advance'
            ? ((before & ~0x7c000) | ((((before >>> 14) & 31) + 1) << 14)) >>> 0
            : ((before & ~0x7c000) |
                ((readOriginalNpcCombatArtClip(content, before).framesPerRotation - 1) << 14)) >>>
              0
  check(aid === expected, 'NPC death word differs from its original operation')
  const clip = readOriginalNpcCombatArtClip(content, aid),
    delta = clip.motions[(aid >>> 11) & 7]?.[(aid >>> 14) & 31]
  check(delta && delta[0] === 0 && delta[1] === 0, 'NPC death frame motion needs its complete physical offset owner')
  const grant = animationFreeze({}),
    validate = () => _self._p_npcDeathContext(w, f, draft, c)
  _self._p_defenderDeathWord = animationFreeze({
    grant,
    owner,
    actor: o.target,
    word: aid,
    draft,
    read,
    work: w,
    validate,
  })
  try {
    stageAuthorityOriginalActorDeath(owner, _self, grant, draft)
  } finally {
    _self._p_defenderDeathWord = null
  }
}

export function _m_readDefenderDeathWordClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number }> {
  const claim = _self._p_defenderDeathWord
  check(
    claim && claim.owner === owner && claim.grant === grant && claim.draft === draft,
    'actual active NPC death word claim required',
  )
  claim.validate()
  check(_self._p_actorAnimation === owner && claim.work === _self._p_animationWork, 'NPC death word owner changed')
  return animationFreeze({ actor: claim.actor, word: claim.word })
}

export function _m_acceptsDefenderDeathWordRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender death Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorDeathRead(owner, _self, actor, draft, observed, current)
  )
}
