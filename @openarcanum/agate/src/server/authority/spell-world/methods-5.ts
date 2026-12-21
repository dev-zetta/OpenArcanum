import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  peekAuthorityOriginalSourcePcFatigueAid,
} from '../AuthorityOriginalCurrentAid'
import {
  requestOriginalGetUp,
  requestOriginalKnockdown,
  runOriginalKnockdownWornHooks,
} from '../../combat/OriginalKnockdown'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcAttackArt,
} from '../OriginalPcMotionContent'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  patchOriginalGetUpGoalArt,
} from '../OriginalActorGoalData'
import {
  stageAuthorityOriginalPcCombatCommandAid,
} from '../AuthorityOriginalCurrentAid'
import {
  originalAttackCostFromWeaponSpeed,
} from '../../combat/OriginalAttackCost'
import {
  runOriginalNpcImmediateAi,
  type OriginalNpcImmediateAiHost,
} from '../OriginalNpcAgenda'
import {
  readOriginalSocialNativeEquipmentFlags,
} from '../OriginalConversationState'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  readOriginalNpcThreatState,
} from '../../combat/OriginalNpcImpactReaction'
import {
  readOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  effectiveOriginalDamageResistance,
} from '../../../shared/character/OriginalCritterDamage'
import {
  prepareOriginalActorPath,
} from '../../combat/OriginalActorPathParameters'
import type AuthorityScripts from '../AuthorityScripts'
import {
  enterOriginalCombatMode,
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
  originalCritterIsSleeping,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  disposeOriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  originalHitEffects,
} from '../../combat/OriginalHitEffects'
import {
  originalDamageEffects,
} from '../../combat/OriginalDamageEffects'
import {
  startOriginalAttackWeaponEyeCandy,
} from '../../combat/OriginalAttackWeaponEffects'
import {
  originalActorSceneryArtRotation,
} from '../OriginalActorScenery'
import {
  readOriginalWeaponEyeCandyEntry,
} from '../OriginalWeaponEyeCandyContent'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  bindOriginalSourceActorWordWorld,
  type OriginalSourceCombatState,
} from '../OriginalSourceActorWords'
import {
  readAuthorityOriginalNativeMeleeField,
} from '../AuthorityOriginalAttackNative'
import {
  readAuthorityResourceOriginalPcDamageState,
} from '../AuthorityResources'
import {
  applyAuthoritySourcePcRunningFatigue,
  readAuthoritySourcePcFatigueClaim,
  readAuthoritySourcePcRecoveryWakeClaim,
  readAuthoritySourcePcHealingClaim,
  assertAuthoritySourcePcScriptDamageCoordinator,
  type AuthorityPcFatigueOperation,
} from '../AuthoritySourcePcScriptDamage'
import {
  invokeAuthorityNativeSelfMeleeCombat,
} from '../AuthorityScripts'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import {
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import {
  type default as AuthorityNativeRunningFatigue,
} from '../AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeActivePlanning,
} from '../AuthorityOriginalAttackNative'

import {
  readOriginalActorGoalPriority,
  findOriginalActorCompatibleGoal,
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import {
  readInventoryNativePlanningHeld,
} from '../InventoryOwnership'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalState,
  readOriginalAttackGoalTable,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import {
  requestOriginalItemUse,
} from '../OriginalItemUseRequest'
import AuthorityOriginalPcMotion, {
  assertAuthorityOriginalPcActionConstructorPose,
  assertAuthorityOriginalPcCombatStandPose,
  hasAuthorityOriginalPcMotionDraft,
} from '../AuthorityOriginalPcMotion'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
  readAuthorityResourcePc64ResistanceSource,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalRegisteredPcWord,
  peekAuthorityOriginalNativePcAid,
  readAuthorityOriginalCurrentAid,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalSourcePcDodge,
  readAuthorityOriginalSourcePcMelee,
  readAuthorityOriginalSourcePcLockpick,
} from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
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
  check,
  fail,
  npcCaptureLive,
  npcSize,
  type AnimationWork,
  type PcActionCell,
  type PcCombatCommand,
} from './support'
import {
  attackNativeMetadata,
  attackNativeOwners,
  fidgetDestroyed,
  pcCombatCommandServices,
  pcCombatExit,
  pcCombatModeStatus,
  sourceCombatRead,
  sourcePcUnarmedAttackParameters,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_runNativeSelfMeleeAi(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage'),
    actor = s.pair.actor
  check(
    s.claim.criticalMiss && s.claim.target === actor && !_self._p_nativeSelfMeleeAi,
    'actual exclusive self-hit AI required',
  )
  const invocation = {
    native,
    token,
    draft,
    claim: s.claim,
    focus: null as AuthorityEntity | null,
    slot: null as 15 | 16 | null,
  }
  _self._p_nativeSelfMeleeAi = invocation
  try {
    withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
      const live = () => {
          s.current()
          check(_self._p_nativeSelfMeleeAi === invocation, 'self-hit AI expired')
        },
        missing = (name: string): never => {
          throw Object.assign(new Error('Original Native self-hit AI: ' + name + ' requires its defining owner'), {
            code: 'UNSUPPORTED_ORIGINAL_NATIVE_SELF_HIT_AI',
          })
        },
        entity = (id: string) => {
          live()
          if (id === actor.sourcePath) return actor
          if (id === s.o.player.sourcePath || id === s.o.player.id) return s.o.player
          return missing('external focus/leader Reference')
        },
        handle = (id: string | null) => {
          if (id === null) return null
          const who = entity(id),
            h = animationApply(animationReferenceHandle, s.o.references, [who])
          check(
            h && animationApply(animationReferenceResolve, s.o.references, [h])?.entity === who,
            'actual self-hit AI Reference required',
          )
          return animationFreeze({ low: h.low, high: h.high })
        },
        field = (id: string | null, key: number) => {
          check(id !== null, 'actual self-hit AI field actor required')
          const who = entity(id)
          return who === actor
            ? readAuthorityOriginalNativeMeleeField(native, _self, token, draft, who, key)
            : read.intField(who, key)
        },
        self = handle(actor.sourcePath)!,
        npcFlags = () => {
          live()
          return readOriginalSocialNativeEquipmentFlags(s.o.social, _self, actor, draft)
        },
        ai: OriginalNpcImmediateAiHost = {
          guard: body => draft.guard(body),
          assertCurrent: live,
          defaultAiEnabled: () => {
            live()
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
                s.o.realtime === true,
              'actual self-hit AI processing policy required',
            )
            const flags = _self._p_attackRangedEnvironment.multiplayerFlags
            return _self._p_attackProcessingGate.value === 0 && ((flags & 1) === 0 || (flags & 2) !== 0)
          },
          context: () => {
            const state = readOriginalNpcThreatState(
                {
                  guard: body => draft.guard(body),
                  intField: (id, key) => (key === 0x118 ? npcFlags() : field(id, key)),
                  objectField: (_id, key) => {
                    const row = readOriginalNpcReactionActor(s.w.npcReactionAfter, actor.sourcePath)
                    return key === 0xe6 ? row.fleeingFromId : row.combatFocusId
                  },
                },
                actor.sourcePath,
              ),
              cap = captureOriginalSocialCombatLinks(
                s.o.social,
                { map: s.o.map, player: s.o.player, catalog: s.o.catalog, engine: s.o.scripts.engine },
                draft,
                actor.sourcePath,
              )
            let leader: string | null
            try {
              leader = readOriginalSocialCombatLinks(s.o.social, cap, draft).leaderId
            } finally {
              disposeOriginalSocialPlanningLeader(s.o.social, cap)
            }
            invocation.focus = state.focus === null ? null : entity(state.focus)
            return {
              actor: self,
              target: handle(state.focus),
              state: state.mode as 0 | 1 | 2 | 3,
              action: 0,
              spell: 10000,
              category: -1,
              item: null,
              leader: handle(leader),
              targetMode: -1,
            }
          },
          preEquipment: state => {
            live()
            check(state.actor.low === self.low && state.actor.high === self.high, 'actual self-hit AI actor required')
            if (originalCritterIsDead(read.resources(actor).hitPoints)) return false
            if (
              !originalCritterIsSleeping(actor, {
                guard: body => draft.guard(body),
                objectType: who => field(who.sourcePath, 0x14f),
                critterFlags: who => field(who.sourcePath, 0xda),
              }) &&
              (field(actor.sourcePath, 0x13) & 0x102) !== 0
            )
              return false
            const pc = _self.sourceCombatState(draft).nativeLocalPc
            if (pc !== null && (field(pc, 0x13) & 2) !== 0) return false
            if ((field(actor.sourcePath, 0x14) & 0x10000) !== 0) return false
            const flags = field(actor.sourcePath, 0xda) >>> 0,
              interlocutor = readOriginalSocialCurrentInterlocutor(s.o.social, actor.sourcePath, draft)
            if (interlocutor !== null) {
              if (pc === interlocutor && state.state !== 0 && state.state !== 3) missing('interlocutor UI callback')
              return false
            }
            check(!_self._p_attackActionAccounting.active, 'self-hit AI active-turn actor needs its actual action owner')
            if ((flags & 0x40000) !== 0)
              for (const slot of [16, 15] as const) {
                live()
                invocation.slot = slot
                try {
                  invokeAuthorityNativeSelfMeleeCombat(s.o.scripts, _self, draft)
                } finally {
                  invocation.slot = null
                }
              }
            const q = _self._p_primaryGoalSlots(s.w, actor, draft)
            if (readOriginalActorGoalPriority(q.slots, self, q.headers) > 2) return false
            return missing('lower-priority eligibility and injury recovery')
          },
          readNpcFlags: () => npcFlags(),
          maintain: () => missing('equipment maintenance'),
          writeNpcFlags: () => missing('equipment flags'),
          postEquipment: () => missing('post-equipment eligibility'),
          recovery: () => missing('recovery'),
          consumables: () => missing('consumables'),
          targets: () => missing('target selection'),
          dispatch: () => missing('action dispatch'),
        }
      runOriginalNpcImmediateAi(ai)
      live()
    })
  } finally {
    _self._p_nativeSelfMeleeAi = null
  }
}

export function _m_nativeSelfMeleeCombatClaim(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, draft: ScriptTransactionDraft) {
  _self._p_scope()
  const active = _self._p_nativeSelfMeleeAi
  check(
    active && active.draft === draft && (active.slot === 15 || active.slot === 16),
    'actual self-hit combat hook required',
  )
  const s = _self._p_nativeMeleeSource(active.native, active.token, draft, 'damage')
  check(
    s.claim === active.claim && s.claim.criticalMiss && s.claim.target === s.pair.actor && s.o.scripts === scripts,
    'actual self-hit combat Script owner required',
  )
  return animationFreeze({ actor: s.pair.actor, triggerer: active.focus, player: s.o.player, slot: active.slot })
}

export function _m_nativeSelfMeleeDamageClaim(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  owner: AuthorityNativeRunningFatigue,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  _self._p_scope()
  const active = _self._p_nativeSelfMeleeDamage
  check(
    active && active.native === native && active.owner === owner && active.token === token && active.draft === draft,
    'actual active Native self-hit resource application required',
  )
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage')
  check(
    s.claim === active.claim && s.claim.target === s.pair.actor && s.claim.criticalMiss,
    'actual self-hit resource recipient changed',
  )
  return animationFreeze({
    actor: s.pair.actor,
    context: s.claim.context,
    prepared: active.prepared,
    critterFlags: active.critterFlags,
  })
}

export function _m_renderNativeMeleeHit(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): number {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'effects'),
    packet = s.claim.context,
    recipient = s.claim.target
  return withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
    const recipientField = (key: number) =>
        recipient === s.pair.actor
          ? readAuthorityOriginalNativeMeleeField(native, _self, token, draft, recipient, key)
          : read.intField(recipient, key),
      missing = (operation: string): never => {
        throw Object.assign(
          new Error('Original Native melee hit: ' + operation + ' requires its genuine operation owner'),
          { code: 'UNSUPPORTED_ORIGINAL_NATIVE_MELEE_HIT' },
        )
      },
      statusEffects = (id: string, value: OriginalCombatContext) => {
        s.current()
        check(id === recipient.sourcePath && value === packet, 'actual melee status-effects target required')
        const flags = recipientField(0x14) >>> 0
        if (flags & 0x1400400) missing('459A30 active damage-status spell')
        if (read.basicPrototype(recipient) === 0x6ae9 && packet.totalDamage === 0)
          missing('459A30 prototype6AE9 zero-damage effect')
      }
    const weapon = read.worn(1004)
    check(packet.weaponId === (weapon?.sourcePath ?? null), 'actual melee hit-effect weapon required')
    const effectWeapon = (id: string | null) => {
      check(weapon && id === weapon.sourcePath, 'actual melee hit-effect item required')
      s.current()
      return weapon
    }
    return originalHitEffects(
      {
        guard: body => draft.guard(body),
        objectType: id => {
          s.current()
          check(id === recipient.sourcePath, 'actual melee hit target required')
          return recipientField(0x14f)
        },
        weaponEffect: (value, source, target, component) => {
          check(
            value === packet && source === packet.weaponId && target === recipient.sourcePath && component === 3,
            'actual melee impact component required',
          )
          return startOriginalAttackWeaponEyeCandy(
            source,
            target,
            component,
            {
              guard: body => draft.guard(body),
              objectType: id => read.intField(effectWeapon(id), 0x14f),
              equippedWeapon: () => missing('weapon impact equipped lookup'),
              basicPrototype: id => {
                const facts = read.weapon(effectWeapon(id))
                check(facts, 'actual melee weapon prototype required')
                return facts.prototypeId - 20
              },
              currentAid: id => read.intField(effectWeapon(id), 1) >>> 0,
              artRotation: originalActorSceneryArtRotation,
              assertion: () => missing('weapon impact assertion'),
              effect: (to, index, _rotation, which) => {
                s.current()
                check(to === target && which === 3 && weapon, 'actual melee impact weapon component required')
                if ((recipientField(0x13) & 1) !== 0) return 0
                check(
                  _self.sourceCombatState(draft).nativeEffectFilterEnabled === 0,
                  'legacy melee impact filter requires its owner',
                )
                const server = npcCaptureLive(s.pair.server)
                check(server, 'actual melee content Server required')
                const content = s.pair.readWeaponContent(server, _self, s.pair.actor),
                  facts = read.weapon(weapon)
                check(content && facts, 'actual melee weapon content required')
                const definition = readOriginalWeaponEyeCandyEntry(content, facts.prototypeId - 20, which)
                check(definition.id === index, 'actual melee impact effect index differs')
                if (definition.text !== null && definition.text !== '') missing('populated weapon impact effect')
                return 0
              },
            },
            value,
          )
        },
        zeroDamageEffect: statusEffects,
        damageEffect: (id, kind, unused, value) => {
          s.current()
          check(
            id === recipient.sourcePath && unused === 0 && value === packet,
            'actual melee damage-effect context required',
          )
          originalDamageEffects(
            {
              guard: body => draft.guard(body),
              processingMode: () => {
                s.current()
                return _self._p_attackProcessingGate.value
              },
              intField: (who, field) => {
                s.current()
                if (field === 0xfd) {
                  check(who === s.o.player.sourcePath, 'actual controlled PC effect field required')
                  return read.controlledPcFlags()
                }
                check(who === recipient.sourcePath, 'actual melee damage-effect actor required')
                return recipientField(field)
              },
              controlledPc: () => s.o.player.sourcePath,
              violenceFilter: () => _self._p_impactPcPolicy.violenceFilter,
              allocate: request => {
                s.current()
                check(
                  request.targetId === id &&
                    request.list === 'anim' &&
                    request.animate === 1 &&
                    request.duplicateLimit === 3 &&
                    request.requestedScale === 4 &&
                    request.flags === 0 &&
                    request.cause === -1,
                  'actual melee damage descriptor required',
                )
                _self._p_allocateDamageEffect(s.w, request, draft, s.current)
              },
              statusEffects,
            },
            id,
            kind,
            packet,
          )
          s.current()
        },
      },
      packet,
    )
  })
}

export function _m_sourceAttackNativePcDodge(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
  >
  check(target === owners.player, 'actual Source Native PC Dodge allocation required')
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  //40DA50 and40D9F0 share the legacy local-PC handle. This Source server's
  // existing explicit headless policy has no such handle; an authoritative
  // controlled character alone must not acquire local difficulty scaling.
  check(
    (animationApply(sourceCombatRead, _self, [draft]) as OriginalSourceCombatState).nativeLocalPc === null,
    'actual headless PC skill policy required',
  )
  const { options: o, owned } = _self._p_scope(),
    reading = readAuthorityOriginalSourcePcDodge(owned.modifiers, target, draft)
  animationApply(attackNativeOwners, _self, [native])
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  check(_self._p_options === o && _self._p_owned === owned, 'Source Native PC skill owner retired during read')
  return reading
}

export function _m_sourcePcLockpickSkill(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual Source PC skill actor required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const handle = animationApply(animationReferenceHandle, o.references, [parent]),
    before = handle && animationApply(animationReferenceResolve, o.references, [handle])
  check(
    handle && before?.entity === parent && !animationApply(fidgetDestroyed, o.references, [handle]),
    'actual live Source PC skill Reference required',
  )
  check(_self.sourceCombatState(draft).nativeLocalPc === null, 'actual headless PC skill policy required')
  const reading = readAuthorityOriginalSourcePcLockpick(owned.modifiers, parent, draft),
    after = animationApply(animationReferenceResolve, o.references, [handle])
  check(
    _self._p_options === o &&
      _self._p_owned === owned &&
      after?.entity === parent &&
      after.incarnation === before.incarnation,
    'Source PC skill owner or Reference changed during read',
  )
  return reading
}

export function _m_sourcePcPathParameters(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, flags: number, mode: 0 | 1, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual Source PC path actor required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      Number.isInteger(flags) && flags >= 0 && flags <= 0xffffffff && (mode === 0 || mode === 1),
      'PC path DWORD flags and mode0/1 required',
    )
    const inputs = _self._p_pcMotionInputs
    check(inputs && _self._p_pcMotion, 'actual loaded PC motion inputs required')
    const handle = animationApply(animationReferenceHandle, o.references, [parent]),
      reference = handle && animationApply(animationReferenceResolve, o.references, [handle])
    check(
      handle && reference?.entity === parent && !animationApply(fidgetDestroyed, o.references, [handle]),
      'actual live Source PC path Reference required',
    )
    const before = readAuthorityOriginalPcMotionInputs(inputs, draft),
      combat = _self.sourceCombatState(draft),
      words = _self.sourceActorWords(o.resources, parent, draft),
      raw = createAuthorityRawPlanningData()
    let fireResistance: number | undefined
    try {
      const result = prepareOriginalActorPath(flags, mode, {
        guard: body => draft.guard(body),
        actorPresent: () => true,
        objectType: () => 15,
        spellFlags: () => words.spellFlags,
        //45F550->4AEB10 returns1 immediately for the genuine PC type15.
        canOpenDoors: () => 1,
        isBiped: () => {
          check(before.currentAid >>> 28 === 2, 'actual PC Critter family required')
          return 1
        },
        concealed: () => words.critterFlags & 1,
        effectiveProwling: () => fail('concealed PC path requires its effective Prowling owner'),
        fireResistance: () => {
          const held = readInventoryNativePlanningHeld(o.ownership, raw, parent, draft)
          for (const item of held.items)
            if (item.invLocation >= 1000 && item.invLocation <= 1008) {
              const base = readAuthorityRawPlanningField(raw, item.entity, 'base')
              check(
                readAuthorityRawPlanningField(raw, base, 'type') !== 'Armor',
                'PC path worn Armor requires its actual resistance owner',
              )
            }
          const source = readAuthorityResourcePc64ResistanceSource(o.resources, parent, 1, draft)
          fireResistance = effectiveOriginalDamageResistance({
            resistanceType: 1,
            base: source.base,
            armor: [],
            effects: source.effects,
          })
          assertAuthorityRawPlanningData(raw)
          return fireResistance
        },
        effectiveStrength: () => before.strength,
        inCombat: () => (words.critterFlags >>> 18) & 1,
      })
      const after = readAuthorityOriginalPcMotionInputs(inputs, draft),
        current = animationApply(animationReferenceResolve, o.references, [handle])
      assertAuthorityRawPlanningData(raw)
      check(
        _self._p_options === o &&
          _self._p_owned === owned &&
          _self._p_pcMotionInputs === inputs &&
          _self.sourceCombatState(draft) === combat &&
          current?.entity === parent &&
          current.incarnation === reference.incarnation &&
          after.currentAid === before.currentAid &&
          after.strength === before.strength &&
          after.dexterity === before.dexterity &&
          after.speed === before.speed,
        'Source PC path inputs changed during read',
      )
      return animationFreeze({
        profile: 'source-pc16086-path-parameters-v1' as const,
        ...result,
        collisionFlags: words.spellFlags & 0x20000 ? 3 : 0,
        strength: before.strength,
        ...(fireResistance === undefined ? {} : { fireResistance }),
      })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  })
}

export function _m_sourcePcUnarmedAttackParameters(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual Source PC attack actor required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    const inputs = _self._p_pcMotionInputs,
      content = _self._p_pcMotionContent
    check(inputs && content && _self._p_pcMotion, 'actual loaded PC motion, inputs and attack content required')
    check(
      o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
        _self.sourceCombatState(draft).nativeLocalPc === null,
      'actual realtime headless PC attack policy required',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: parent,
      currentAid: owned.aid,
    })
    const self = animationApply(animationReferenceHandle, o.references, [parent]),
      reference = self && animationApply(animationReferenceResolve, o.references, [self])
    check(
      self && reference?.entity === parent && !animationApply(fidgetDestroyed, o.references, [self]),
      'actual live PC attack Reference required',
    )
    const raw = createAuthorityRawPlanningData()
    try {
      const before = readAuthorityOriginalPcMotionInputs(inputs, draft),
        resources = readAuthorityResourceActor(o.resources, parent, draft),
        combat = _self.sourceCombatState(draft),
        words = _self.sourceActorWords(o.resources, parent, draft),
        source = readOriginalSpellActorState(o.resources, parent, draft),
        held = readInventoryNativePlanningHeld(o.ownership, raw, parent, draft)
      check(
        resources.profile === 'original-pc64' &&
          source.type === 15 &&
          held.actor === parent &&
          held.ownerId === parent.sourcePath,
        'actual Source PC attack resource/inventory owners required',
      )
      // 4649C0 must inspect the complete actual inventory. This initial
      // profile proves NULL weapon/worn slots, not missing item metadata.
      check(
        held.items.every(item => item.invLocation < 1000 || item.invLocation > 1008),
        'PC unarmed attack requires its actual inventory without worn equipment',
      )
      const melee = readAuthorityOriginalSourcePcMelee(owned.modifiers, parent, draft),
        canAct = originalCritterCanAct(parent, {
          guard: body => draft.guard(body),
          objectFlags: () => source.objectFlags,
          objectType: () => 15,
          critterFlags: () => words.critterFlags,
          spellFlags: () => words.spellFlags,
          currentHp: () => resources.hitPoints,
          currentFatigue: () => resources.fatiguePoints,
        }),
        highAid = ((before.currentAid & ~0x7c7cf) | 1 | (20 << 6)) >>> 0,
        lowAid = ((before.currentAid & ~0x7c7cf) | 1 | (21 << 6)) >>> 0,
        high = readOriginalPcAttackArt(content, highAid),
        low = readOriginalPcAttackArt(content, lowAid),
        finalMelee = readAuthorityOriginalSourcePcMelee(owned.modifiers, parent, draft),
        finalResources = readAuthorityResourceActor(o.resources, parent, draft),
        finalHeld = readInventoryNativePlanningHeld(o.ownership, raw, parent, draft),
        after = readAuthorityOriginalPcMotionInputs(inputs, draft),
        finalSource = readOriginalSpellActorState(o.resources, parent, draft),
        current = animationApply(animationReferenceResolve, o.references, [self])
      assertAuthorityRawPlanningData(raw)
      check(
        _self._p_options === o &&
          _self._p_owned === owned &&
          _self._p_pcMotionInputs === inputs &&
          _self._p_pcMotionContent === content &&
          _self.sourceCombatState(draft) === combat &&
          current?.entity === parent &&
          current.incarnation === reference.incarnation &&
          after.currentAid === before.currentAid &&
          after.strength === before.strength &&
          after.dexterity === before.dexterity &&
          after.speed === before.speed &&
          finalMelee.packed === melee.packed &&
          finalMelee.level === melee.level &&
          finalMelee.training === melee.training &&
          finalMelee.chance === melee.chance &&
          finalResources.hitPoints === resources.hitPoints &&
          finalResources.fatiguePoints === resources.fatiguePoints &&
          finalResources.life === resources.life &&
          finalSource.objectFlags === source.objectFlags &&
          finalSource.type === source.type &&
          finalHeld.inventoryIndex === held.inventoryIndex &&
          finalHeld.items.length === held.items.length &&
          finalHeld.items.every((item, i) => {
            const prior = held.items[i]!
            return (
              item.entity === prior.entity &&
              item.id === prior.id &&
              item.slot === prior.slot &&
              item.invLocation === prior.invLocation
            )
          }),
        'Source PC attack inputs changed during read',
      )
      // Supplied465CF0(NULL, actor) returns10 before any training query;
      // 429960 uses range1 for NULL weapon. AP mutation is separate.
      const weaponSpeed = 10 as const
      return animationFreeze({
        profile: 'source-pc16086-unarmed-attack-inputs-v1' as const,
        actorId: parent.sourcePath,
        currentAid: before.currentAid,
        strength: before.strength,
        dexterity: before.dexterity,
        speed: before.speed,
        life: resources.life,
        hitPoints: resources.hitPoints,
        fatiguePoints: resources.fatiguePoints,
        canAct,
        melee,
        weaponId: null,
        weaponSpeed,
        range: 1 as const,
        actionCost: originalAttackCostFromWeaponSpeed(weaponSpeed),
        contentIdentity: content.identity,
        high: animationFreeze({ aid: highAid, art: high }),
        low: animationFreeze({ aid: lowAid, art: low }),
      })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  })
}

export function _m__p_sourcePcMeleeParameters(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
  const base = _self.sourcePcUnarmedAttackParameters(parent, draft)
  const weapon = _self.hasSourcePcDaggerArt()
    ? (_self._p_pcCombatServer?.deref()?.sourcePcEquippedDagger(_self, draft) ?? null)
    : null
  const weaponSpeed = weapon?.integers.WEAPON_SPEED_FACTOR ?? base.weaponSpeed
  return {
    ...base,
    weapon,
    weaponId: weapon?.objectId ?? null,
    weaponSpeed,
    range: weapon?.integers.WEAPON_RANGE ?? base.range,
    actionCost: originalAttackCostFromWeaponSpeed(weaponSpeed),
  }
}

export function _m_pcCombatModeStatus(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft?: ScriptTransactionDraft): Readonly<{ enabled: boolean }> | null {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual controlled PC combat observer required')
  if (!_self._p_pcCombatModeAvailable || !_self._p_pcMotionContent || !_self._p_pcMotion || !_self._p_pcCombatServer) return null
  assertOriginalPcMotionContentBindings(_self._p_pcMotionContent, {
    manager: o.manager,
    map: o.map,
    player: parent,
    currentAid: owned.aid,
  })
  const work = _self._p_restore
  if (work && draft === undefined) {
    check(
      work.phase === 'applied' &&
        work.generation &&
        work.applied.has(work.last) &&
        !_self._p_preparing &&
        !_self._p_transitioning,
      'complete applied Source registry required for private combat mode projection',
    )
    return _self._p_normalOperation(work, () => {
      readAuthorityOriginalRegisteredPcWord(owned.aid, work.generation!, parent)
      return animationFreeze({ enabled: (_self.sourceCombatState().pcCritterFlags & 0x40000) !== 0 })
    })
  }
  readAuthorityOriginalCurrentAid(owned.aid, parent, draft)
  return animationFreeze({ enabled: (_self.sourceCombatState(draft).pcCritterFlags & 0x40000) !== 0 })
}

export function _m_setPcCombatMode(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, enabled: boolean, draft: ScriptTransactionDraft): boolean {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player && typeof enabled === 'boolean', 'actual PC combat command actor and boolean required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(!_self._p_pcCombatCommandReservation && !_self._p_pcCombatCommandInvocation, 'PC combat command is nonreentrant')
  const token = animationFreeze({})
  _self._p_pcCombatCommandReservation = token
  try {
    return draft.guard(() => {
      const status = _self.pcCombatModeStatus(parent, draft)
      check(status, 'captured Source PC combat command is unavailable')
      const inputs = _self.sourcePcUnarmedAttackParameters(parent, draft),
        content = _self._p_pcMotionContent!
      if (status.enabled === enabled) return false
      if (enabled && inputs.canAct === 0)
        throw Object.assign(new Error('The character cannot enter combat now'), { code: 'ATTACK_UNAVAILABLE' })
      const w = _self._p_animationDraft(draft)
      check(
        !w.accepted &&
          !w.pcCombatCommand &&
          !w.pcCombatExit &&
          w.adapters.attack === null &&
          w.adapters.spell === null &&
          w.adapters.turn === null &&
          npcSize(w.adapters.run) === 0 &&
          !w.attackPresentation &&
          !w.pcAttackPresentation.length &&
          !w.pcFidgetPresentation.length &&
          !w.pcDeathPresentation.length &&
          !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
        'PC combat command needs a separate, unaccepted animation transaction',
      )
      const cells = w.plan.cells(parent.sourcePath)
      if (cells.some(cell => cell.lane !== 'fidget'))
        throw Object.assign(new Error('Finish the current player action before changing combat mode'), {
          code: 'BUSY',
        })
      _self._p_assertPcStationaryPose(draft)
      const self = animationApply(animationReferenceHandle, o.references, [parent])
      check(
        self && animationApply(animationReferenceResolve, o.references, [self])?.entity === parent,
        'actual PC command Reference required',
      )
      const server = _self._p_pcCombatServer?.deref()
      check(server && _self._p_pcCombatOwners().player === parent, 'actual PC command Server expired')
      const command: PcCombatCommand = animationFreeze({
        token,
        actor: new WeakRef(parent),
        content,
        enabled,
        beforeWord: inputs.currentAid,
      })
      w.pcCombatCommand = command
      _self._p_pcCombatCommandInvocation = animationFreeze({ work: w, draft, command })
      const live = () => {
          check(
            _self._p_pcCombatCommandReservation === token &&
              _self._p_pcCombatCommandInvocation?.command === command &&
              _self._p_animationWork === w &&
              w.pcCombatCommand === command &&
              w.phase === 'preparing' &&
              w.draft.deref() === draft,
            'actual PC command invocation expired',
          )
          animationApply(animationAssertDraft, o.scripts.engine, [draft])
        },
        same = (id: string | null) => {
          live()
          check(id === parent.sourcePath, 'actual PC combat command operand required')
        },
        missing =
          (name: string) =>
          (..._args: unknown[]): never => {
            live()
            throw Object.assign(new Error('Original PC combat command: ' + name + ' requires its defining owner'), {
              code: 'UNSUPPORTED_ORIGINAL_PC_COMBAT_COMMAND',
            })
          },
        current = () => {
          live()
          return peekAuthorityOriginalCurrentAid(owned.aid, parent, draft)
        },
        field = (id: string | null, key: Parameters<OriginalCombatModeHost['intField']>[1]): number => {
          same(id)
          if (key === 1) return current()
          if (key === 0x14f) {
            const source = readOriginalSpellActorState(o.resources, parent, draft)
            check(source.type === 15, 'actual Source PC type required')
            return source.type
          }
          const words = _self.sourceActorWords(o.resources, parent, draft)
          if (key === 0xda) return words.critterFlags
          if (key === 0xdb) return words.critterFlags2
          if (key === 0x14) return words.spellFlags
          return missing('unadmitted PC field ' + key)()
        },
        slots = () => {
          live()
          return w.plan.cells(parent.sourcePath).map(cell => {
            const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
            check(cell.lane === 'fidget' && f && f.actor.deref() === parent, 'actual PC idle common member required')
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
      let data: OriginalInitializedActorGoalData | null = null
      const host: OriginalCombatModeHost = {
        guard: body => draft.guard(body),
        intField: field,
        setIntField: (id, key, value) => {
          same(id)
          check(
            key === 0xda &&
              value === (enabled ? (field(id, key) | 0x40000) >>> 0 : (field(id, key) & ~0x40000) >>> 0),
            'actual PC command combat-bit transition required',
          )
          w.combatAfter = animationFreeze({ ...w.combatAfter, pcCritterFlags: value })
        },
        isLocalPc: id => {
          same(id)
          check(_self.sourceCombatState(draft).nativeLocalPc === null, 'actual headless PC identity required')
          return 0
        },
        isDead: id => {
          same(id)
          return originalCritterIsDead(readAuthorityResourceActor(o.resources, parent, draft).hitPoints) ? 1 : 0
        },
        canAct: id => {
          same(id)
          return _self.sourcePcUnarmedAttackParameters(parent, draft).canAct
        },
        hasLegacyAuthority: () => {
          live()
          check(
            o.realtime === true && _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'actual authoritative offline PC policy required',
          )
          return 1
        },
        legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
        nativeObjectIdentity: missing('legacy identity'),
        replicateCombatToggle: missing('legacy packet'),
        turnBasedMode: () => {
          live()
          check(!_self._p_attackActionAccounting.active && o.realtime === true, 'actual realtime PC command required')
          return 0
        },
        artAnimation: originalCurrentAidAnimation,
        setArtAnimation: (aid, animation) => {
          live()
          check(animation === 0, 'actual PC exit Stand0 required')
          return originalCurrentAidAnimationChange(aid, animation).aid
        },
        setArtWeapon: (aid, weapon) => {
          live()
          check((weapon === 0 || weapon === 1) && aid >>> 28 === 2, 'actual PC0/1 weapon selector required')
          return ((aid & ~15) | weapon) >>> 0
        },
        setArtShield: withOriginalCombatShield,
        beforeLocalTurnStart: missing('local turn'),
        localTurnStart: missing('local turn'),
        notifyLocalTurnStart: missing('local turn'),
        localTurnActorEnabled: missing('local turn'),
        stageLocalTurnActor: missing('local turn'),
        unlockAiTarget: id => {
          same(id)
          check(field(id, 0x14f) === 15, 'PC4AFC70 early return required')
        },
        notifyLocalTurnEnd: missing('local turn'),
        finishLocalTurnEnd: missing('local turn'),
        stopCombatMusic: missing('local music'),
        stage43D0E0: missing('invisible status'),
        combatMusicActive: () => {
          live()
          return _self.sourceCombatState(draft).musicActive
        },
        musicChannelActive: missing('NPC music'),
        musicChannelPosition: missing('NPC music'),
        setMusicResume: missing('NPC music'),
        selectMusicList: missing('NPC music'),
        setCombatMusicActive: missing('NPC music'),
        random: missing('NPC music RNG'),
        startCombatTrack: missing('NPC music'),
        setCombatTrackHandle: missing('NPC music'),
        startCombatLoop: missing('NPC music'),
        setCombatLoopHandle: missing('NPC music'),
        equippedItem: (id, slot) => {
          same(id)
          check(slot === 1004 || slot === 1005, 'actual PC worn slot required')
          _self.sourcePcUnarmedAttackParameters(parent, draft)
          return null
        },
        itemAidWeapon: originalItemCombatWeapon,
        reportInvalidItemArt: missing('invalid item art'),
        artInfo: aid => {
          live()
          const clip = (enabled ? readOriginalPcCombatStandArt : readOriginalPcUnarmedStandArt)(
            content,
            (aid & ~0x7c000) >>> 0,
          )
          return { status: 0, frameCount: clip.framesPerRotation }
        },
        artFrame: aid => (aid >>> 14) & 31,
        setArtFrame: (aid, frame) => {
          live()
          check(frame === 0, 'actual PC command frame reset required')
          return (aid & ~0x7c000) >>> 0
        },
        installAid: (id, aid) => {
          same(id)
          _self._p_stagePcCombatCommandAid(aid, draft)
        },
        notifyLocalCombatMode: missing('local UI callback'),
        refreshLocalCombat: missing('local UI callback'),
        startFidget: id => {
          same(id)
          requestOriginalFidget(id, {
            guard: body => draft.guard(body),
            legacyNetworkFlags: host.legacyNetworkFlags,
            objectType: () => field(id, 0x14f),
            assertionFailed: missing('idle type assertion'),
            canStart: (_who, cost) => {
              check(cost === 0, 'actual zero-cost PC idle request required')
              return host.canAct(id)
            },
            isFidgeting: () =>
              Number(!!findOriginalActorCompatibleGoal(slots(), self, 2, [ORIGINAL_FIDGET_GOAL_HEADER])),
            hasMainGoal: () => Number(w.plan.cells(parent.sourcePath).length > 0),
            currentAid: current,
            artAnimation: originalCurrentAidAnimation,
            prepareGoal: (_who, goal) => {
              live()
              check(goal === 2 && !data, 'actual initialized PC idle2 required')
              data = initializeOriginalActorGoalData(self, goal)
              return data
            },
            addGoal: goal => {
              live()
              check(data && goal === data, 'actual prepared PC idle data required')
              return _self._p_registerFidget(w, parent, data, draft)
            },
          })
        },
        isFidgeting: id => {
          same(id)
          return findOriginalActorCompatibleGoal(slots(), self, 2, [ORIGINAL_FIDGET_GOAL_HEADER]) ? 1 : 0
        },
        stopFidget: (id, priority, first, second) => {
          same(id)
          check(priority === 3 && first === 0 && second === 0, 'actual PC idle interruption operands required')
          interruptOriginalActorGoalSlots(self, priority, first, second, {
            guard: body => draft.guard(body),
            legacyNetworkFlags: host.legacyNetworkFlags,
            slots,
            interrupt: (slot, p) => {
              const f = w.fidgetsAfter.find(f => f.actor.deref() === parent && f.common.slot === slot.slot)
              check(f, 'actual PC idle interruption member required')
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
        notifyCombatEffect: missing('worn combat effect'),
        reportCombatArtFailure: missing('verified PC combat ART failure'),
      }
      try {
        w.pcCombatCommandServices = (
          require('../AuthorityServer') as typeof import('../AuthorityServer')
        ).readAuthorityServerPcCombatModeServices(server, _self, parent, draft)
        ;(enabled ? enterOriginalCombatMode : leaveOriginalCombatMode)(parent.sourcePath, host)
        live()
        check(
          _self.pcCombatModeStatus(parent, draft)?.enabled === enabled && w.pcCombatCommandPresentation.length === 2,
          'complete original PC command required',
        )
        return true
      } finally {
        _self._p_pcCombatCommandInvocation = null
        _self._p_pcCombatCommandAidClaim = null
      }
    })
  } finally {
    _self._p_pcCombatCommandReservation = null
    _self._p_pcCombatCommandInvocation = null
    _self._p_pcCombatCommandAidClaim = null
  }
}

export function _m_assertPcCombatCommandBinding(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft): void {
  const { options: o, owned } = _self._p_scope(),
    w = _self._p_animationWork,
    command = w?.pcCombatCommand
  check(
    owned.aid === owner &&
      w &&
      w.draft.deref() === draft &&
      ['preparing', 'sealed', 'applied'].includes(w.phase) &&
      command?.token === token &&
      command.actor.deref() === o.player &&
      command.content === _self._p_pcMotionContent,
    'actual World PC combat command binding required',
  )
}

export function _m_assertPcCombatCommandServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    parent === o.player &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.pcCombatCommand?.actor.deref() === parent,
    'actual PC command physical-service invocation required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
}

export function _m_bindPcCombatServer(_self: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  const { options: o } = _self._p_scope()
  check(
    !_self._p_pcCombatServer &&
      !_self._p_animationWork &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent,
    'quiescent unbound PC combat factory required',
  )
  const actual = _self._p_pcCombatServerRead(server, _self)
  for (const key of ['manager', 'maps', 'map', 'player', 'scripts', 'resources', 'references', 'ownership'] as const)
    check(actual[key] === o[key], 'PC combat factory differs: ' + key)
  const experience = createOriginalNpcExperienceState(
    actual.experienceSeeds.map(({ actor, metadata }) => {
      check(
        actor !== o.player &&
          actor.map === o.map &&
          metadata.actorSource.typeId === 16 &&
          metadata.actorSource.sourcePath === actor.sourcePath,
        'Source experience actor differs',
      )
      return { id: actor.sourcePath, experiencePool: metadata.actorSource.fields.NPC_EXPERIENCE_POOL as number }
    }),
  )
  _self._p_pcCombatServer = new WeakRef(server)
  _self._p_pcCombatServerOwners = actual
  _self._p_npcExperience = experience
  _self._p_npcExperienceInitial = experience
  _self._p_npcExperienceEnrolled = true
  bindOriginalSourceActorWordWorld(_self, o.resources)
}

export function _m_assertPcFidgetServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    parent === o.player &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      _self._p_pcFidgetInvocation?.work === w &&
      w.pcFidgetPresentation.length === 1 &&
      !w.pcCombatCommand &&
      !w.pcCombatExit,
    'actual PC fidget physical-service invocation required',
  )
  _self._p_pcCombatOwners()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
}

export function _m_assertPcKnockdownServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork,
    inv = _self._p_pcKnockdownInvocation,
    wake = _self._p_pcRecoveryWake
  check(
    parent === o.player &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.pcKnockdownPresentation.length === 1 &&
      ((inv?.work === w && inv.draft === draft && w.pcKnockdownPresentation[0]!.cell === inv.cell.common.key) ||
        (wake?.work === w &&
          wake.draft === draft &&
          w.pcActionsAfter.some(
            row => row.data.goalType === 63 && row.common.key === w.pcKnockdownPresentation[0]!.cell,
          ))) &&
      !w.pcCombatCommand &&
      !w.pcCombatExit,
    'actual PC knockdown physical-service invocation required',
  )
  if (!inv) wake!.review()
  _self._p_pcCombatOwners()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
}

export function _m_sourcePcCombatCommandAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  _self.assertPcCombatCommandBinding(owner, token, draft)
  const inv = _self._p_pcCombatCommandInvocation,
    claim = _self._p_pcCombatCommandAidClaim,
    { options: o } = _self._p_scope()
  check(
    inv &&
      inv.draft === draft &&
      inv.command.token === token &&
      claim?.owner === owner &&
      inv.work === _self._p_animationWork,
    'actual transient PC combat command AID invocation required',
  )
  return animationFreeze({ ...claim, actor: o.player, content: inv.command.content, enabled: inv.command.enabled })
}

export function _m__p_stagePcCombatCommandAid(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft): void {
  const inv = _self._p_pcCombatCommandInvocation,
    { options: o, owned } = _self._p_scope()
  check(
    inv && inv.draft === draft && !_self._p_pcCombatCommandAidClaim,
    'actual unreserved PC combat command install required',
  )
  const { work: w, command } = inv,
    beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
  check(
    w.pcCombatCommandPresentation.length < 2 && !w.pcFidgetPresentation.length,
    'actual ordered PC command word prefix required',
  )
  let expected = withOriginalCombatShield(((beforeWord & ~15) | (command.enabled ? 1 : 0)) >>> 0, 0)
  if (!command.enabled && w.pcCombatCommandPresentation.length === 0) {
    const clip = readOriginalPcUnarmedStandArt(command.content, (expected & ~0x7c000) >>> 0)
    if (((expected >>> 14) & 31) >= clip.framesPerRotation) expected = (expected & ~0x7c000) >>> 0
  }
  check(aid === expected, 'PC command must install its actual original transformation')
  _self._p_pcCombatCommandAidClaim = animationFreeze({ owner: owned.aid, beforeWord, afterWord: aid })
  try {
    check(
      stageAuthorityOriginalPcCombatCommandAid(owned.aid, _self, command.token, draft),
      'destroyed PC cannot install command ART',
    )
  } finally {
    _self._p_pcCombatCommandAidClaim = null
  }
  w.pcCombatCommandPresentation = animationFreeze([
    ...w.pcCombatCommandPresentation,
    animationFreeze({ beforeWord, afterWord: aid, cell: command.token }),
  ])
}

export function _m_requestPcItemUse(_self: AuthorityOriginalSpellWorld, 
  parent: AuthorityEntity,
  item: ItemEntity | null,
  target: AuthorityEntity | null,
  skill: number,
  adjustment: number,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual Source PC item-use actor required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const unsupported = (operation: string): never => {
      throw Object.assign(new Error('Original Source PC item-use: ' + operation + ' requires its defining owner'), {
        code: 'UNSUPPORTED_SOURCE_PC_ITEM_USE',
        operation,
      })
    },
    nullHandle = animationFreeze({ low: 0, high: 0 }),
    handle = (entity: AuthorityEntity) => {
      const h = animationApply(animationReferenceHandle, o.references, [entity]),
        r = h && animationApply(animationReferenceResolve, o.references, [h])
      check(h && r?.entity === entity, 'actual item-use operand Reference required')
      return h
    },
    self = handle(parent)
  //4352C0 returns on a NULL target before actor admission or tool access.
  if (target === null) {
    const unreachable = () => unsupported('NULL-target request port')
    return requestOriginalItemUse(self, nullHandle, nullHandle, skill, adjustment, {
      guard: body => draft.guard(body),
      canStart: unreachable,
      prepareGoal: unreachable,
      addGoal: unreachable,
      markLastGoal: unreachable,
      objectType: unreachable,
      multiplayerFlags: unreachable,
      currentFatigue: unreachable,
      alwaysRun: unreachable,
      enableLastGoalRunning: unreachable,
    })
  }
  const to = handle(target),
    tool = item === null ? nullHandle : handle(item),
    w = _self._p_animationDraft(draft)
  let prepared: OriginalInitializedActorGoalData | null = null,
    last: PcActionCell | null = null
  const live = () => {
      check(
        _self._p_options === o &&
          _self._p_animationWork === w &&
          w.draft.deref() === draft &&
          w.phase === 'preparing' &&
          !_self._p_animationRestore,
        'actual preparing PC item-use World required',
      )
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
      check(
        animationApply(animationReferenceResolve, o.references, [self])?.entity === parent &&
          animationApply(animationReferenceResolve, o.references, [to])?.entity === target &&
          (item === null || animationApply(animationReferenceResolve, o.references, [tool])?.entity === item),
        'item-use operand Reference changed',
      )
    },
    replaceFlags = (mask: number) => {
      live()
      check(
        last && w.pcActionsAfter.includes(last) && w.plan.cell(last.common.key).key === last.common.key,
        '436ED0 requires the actual last inserted AnimID',
      )
      const next = animationFreeze({
        ...last,
        state: readOriginalAttackGoalState({ ...last.state, flags: (last.state.flags | mask) >>> 0 }),
      })
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(row => (row === last ? next : row)))
      last = next
    }
  return requestOriginalItemUse(self, tool, to, skill, adjustment, {
    guard: body => draft.guard(body),
    canStart: (actor, cost) => {
      live()
      check(actor.low === self.low && actor.high === self.high && cost === 4, 'actual PC item-use cost4 required')
      const facts = readOriginalSpellActorState(o.resources, parent, draft),
        words = _self.sourceActorWords(o.resources, parent, draft),
        resources = readAuthorityResourceActor(o.resources, parent, draft)
      check(facts.type === 15 && resources.profile === 'original-pc64', 'actual Source PC resource owner required')
      const same = (entity: AuthorityEntity | null) =>
          check(entity === parent, 'actual PC admission operand required'),
        allowed = originalCritterCanAct(parent, {
          guard: body => draft.guard(body),
          objectFlags: entity => {
            same(entity)
            return facts.objectFlags
          },
          objectType: entity => {
            same(entity)
            return facts.type
          },
          critterFlags: entity => {
            same(entity)
            return words.critterFlags
          },
          spellFlags: entity => {
            same(entity)
            return words.spellFlags
          },
          currentHp: entity => {
            same(entity)
            return resources.hitPoints
          },
          currentFatigue: entity => {
            same(entity)
            return resources.fatiguePoints
          },
        })
      if (allowed !== 0)
        check(
          _self._p_attackActionAccounting.active === false && o.realtime === true,
          'active PC action accounting requires its defining owner',
        )
      live()
      return allowed
    },
    prepareGoal: (actor, goal) => {
      live()
      check(
        goal === 40 && actor.low === self.low && actor.high === self.high,
        'actual PC goal40 constructor required',
      )
      prepared = _self._p_preparePcActionGoal(w, parent, 40, draft)
      return prepared
    },
    addGoal: data => {
      live()
      check(
        prepared && data.goalType === 40 && data.self.low === self.low && data.self.high === self.high,
        'actual prepared PC constructor required',
      )
      const cell = _self._p_registerPcAction(w, parent, data, draft)
      if (!cell) return 0
      last = cell
      return 1
    },
    markLastGoal: () => replaceFlags(0x4000),
    objectType: actor => {
      live()
      check(actor.low === self.low && actor.high === self.high, 'actual item-use PC type operand required')
      return readOriginalSpellActorState(o.resources, parent, draft).type
    },
    alwaysRun: actor => {
      live()
      check(
        actor.low === self.low &&
          actor.high === self.high &&
          _self.sourceCombatState(draft).nativeLocalPc === null &&
          _self._p_pcActionPolicy.profile === 'headless-pc-action-registration-v1',
        'actual headless PC run preference required',
      )
      return _self._p_pcActionPolicy.alwaysRun ? 1 : 0
    },
    multiplayerFlags: () => unsupported('NPC legacy run policy'),
    currentFatigue: () => unsupported('NPC fatigue run policy'),
    enableLastGoalRunning: () => unsupported('PC running preference'),
  })
}

export function _m__p_preparePcActionGoal(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  parent: AuthorityEntity,
  goal: 4 | 7 | 18 | 40,
  draft: ScriptTransactionDraft,
): OriginalInitializedActorGoalData | null {
  const { options: o } = _self._p_scope(),
    self = animationApply(animationReferenceHandle, o.references, [parent])
  check(
    parent === o.player && self && animationApply(animationReferenceResolve, o.references, [self])?.entity === parent,
    'actual PC action constructor Reference required',
  )
  //434B00 uses44D500: initialize without arbitration, then perform its
  //priority3 request scan after duplicate/blocker checks.4352C0 uses44D4E0,
  //whose44D3B0 flag1 performs the constructor's own forced scan here.
  const initial = initializeOriginalActorGoalData(self, goal)
  if (goal === 18 || goal === 4) return initial
  const table = readOriginalAttackGoalTable(goal)
  if (_self._p_arbitratePcAction(w, parent, table.header[1]!, table.header[2]!, 1, draft) === 0) return null
  _self._p_assertPcActionConstructorPose(w, draft)
  return initial
}

export function _m__p_assertPcActionConstructorPose(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): void {
  check(_self._p_pcMotion, 'actual PC pose owner required')
  if (hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft)) {
    assertAuthorityOriginalPcActionConstructorPose(_self._p_pcMotion, _self, draft)
    return
  }
  if (w.pcFidgetPresentation.length)
    check(
      w.pcFidgetPresentation.length === 1 &&
        w.pcFidgetPresentation[0]!.cleanup === true &&
        !w.fidgetsAfter.some(row => row.actor.deref() === _self._p_scope().options.player),
      'actual completed centered PC fidget cleanup required',
    )
  else assertAuthorityOriginalPcCombatStandPose(_self._p_pcMotion)
}

export function _m__p_arbitratePcAction(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  parent: AuthorityEntity,
  priority: number,
  secondary: number,
  forced: 0 | 1,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope(),
    self = animationApply(animationReferenceHandle, o.references, [parent])
  check(
    parent === o.player && self && animationApply(animationReferenceResolve, o.references, [self])?.entity === parent,
    'actual PC arbitration Reference required',
  )
  const live = () => {
      check(
        _self._p_animationWork === w && w.draft.deref() === draft && w.phase === 'preparing',
        'actual PC action construction required',
      )
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
    },
    unsupported = (name: string): never => {
      throw Object.assign(new Error('Original PC action constructor: ' + name + ' requires its defining owner'), {
        code: 'UNSUPPORTED_SOURCE_PC_ACTION',
      })
    }
  const view = () => {
      live()
      return _self._p_pcGoalSlots(w, draft)
    },
    slots = () => view().slots
  return interruptOriginalActorGoalSlots(self, priority, secondary, forced, {
    guard: body => draft.guard(body),
    legacyNetworkFlags: () => {
      live()
      check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline PC request policy required')
      return _self._p_attackRangedEnvironment.multiplayerFlags
    },
    slots,
    interrupt: (slot, priority) => {
      live()
      const actual = slots().find(row => row.slot === slot.slot),
        cell = w.plan.cells(parent.sourcePath).find(row => row.slot === slot.slot)
      check(
        actual &&
          cell &&
          actual.flags === slot.flags &&
          actual.rootGoal === slot.rootGoal &&
          actual.currentGoal === slot.currentGoal,
        'actual PC live arbitration slot required',
      )
      const event = w.plan.view().inFlight,
        decision = decideOriginalActorGoalInterrupt(actual, priority, 0, event?.slot ?? -1, view().headers)
      if (decision.nativeReturn === 0) return 0
      if (decision.action === 'keep-header8') return 1
      if (decision.action !== 'cancel-and-cleanup') return unsupported('current PC callback interruption')
      const action = w.pcActionsAfter.find(row => row.common.key === cell.key)
      if (action) {
        if (action.kind === 'pc-move') _self._p_cancelPcMoveCell(w, action, draft)
        else if (action.kind === 'pc-turn') _self._p_cancelPcTurnCell(w, action, draft)
        else if (action.kind === 'attack') _self._p_cancelPcAttackCell(w, action, draft)
        else if (action.kind === 'knockdown' && _self._p_pcRecoveryWake?.work === w)
          _self._p_interruptPcAction(w, action, draft)
        else return unsupported(action.kind + ' cleanup')
      } else {
        const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
        check(f && f.actor.deref() === parent, 'actual PC fidget cancellation required')
        _self._p_interruptPcFidget(w, f, draft)
      }
      live()
      return 1
    },
  })
}

export function _m__p_pcFatigueOwners(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null) {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  if (native) check(pair?.native === native, 'actual paired Native fatigue World required')
  else {
    check(!pair, 'standalone fatigue cannot replace the installed Native owner')
    _self._p_pcCombatOwners()
  }
  // Fatigue owns a player lifecycle, not a path query. Preserve the Native
  // pairing and standalone factory without imposing search-only restrictions.
  return animationFreeze({ server: pair?.server ?? _self._p_pcCombatServer! })
}

export function _m__p_pcMovementFatigue(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  payload: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
  value: number,
  review: () => void,
): number {
  review()
  const { options: o } = _self._p_scope(),
    native = _self._p_sourceAttack?.native ?? null,
    owners = _self._p_pcFatigueOwners(native)
  check(
    _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      w.pcActionsAfter.includes(payload) &&
      !_self._p_pcRunningFatigueInvocation &&
      c.depth > 0 &&
      (c.frame.goal === 5 || c.frame.goal === 61) &&
      c.frame.word === 0 &&
      (c.state.flags & 0x40) !== 0,
    'actual player running-fatigue cost callback required',
  )
  check(
    (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) !== 0,
    'native running fatigue requires actual combat mode',
  )
  const server = npcCaptureLive(owners.server)
  check(server, 'actual player running-fatigue Server required')
  const owner = (
      require('../AuthorityServer') as typeof import('../AuthorityServer')
    ).readAuthoritySourcePcFatigueCoordinator(server, _self, o.player),
    before = readAuthorityResourceOriginalPcDamageState(o.resources, o.player, draft)
  check(
    Number.isInteger(value) &&
      value >= -0x80000000 &&
      value <= 0x7fffffff &&
      value === ((before.fatigueDamage + 1) | 0),
    'actual player430FC0 damage operand required',
  )
  const token = animationFreeze({}),
    operation = animationFreeze({
      token,
      native,
      owner,
      draft,
      beforeDamage: before.fatigueDamage,
      requestedDamage: value,
      work: w,
      payload,
      context: c,
      review,
    })
  _self._p_pcRunningFatigueInvocation = operation
  try {
    return applyAuthoritySourcePcRunningFatigue(owner, _self, native, token, draft)
  } finally {
    check(_self._p_pcRunningFatigueInvocation === operation, 'player fatigue invocation replaced')
    _self._p_pcRunningFatigueInvocation = null
  }
}

export function _m_pcRunningFatigueClaim(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative | null,
  owner: AuthoritySourcePcScriptDamage,
  token: object,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    operation = _self._p_pcRunningFatigueInvocation,
    pair = _self._p_sourceAttack
  check(
    operation &&
      operation.native === native &&
      operation.owner === owner &&
      operation.token === token &&
      operation.draft === draft,
    'actual active player fatigue operation required',
  )
  const review = () => {
    check(
      _self._p_pcRunningFatigueInvocation === operation && _self._p_sourceAttack === pair,
      'player fatigue operation expired',
    )
    _self._p_pcFatigueOwners(native)
    operation.review()
  }
  review()
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    beforeDamage: operation.beforeDamage,
    requestedDamage: operation.requestedDamage,
    review,
  })
}

export function _m_assertPcUnconsciousClock(_self: AuthorityOriginalSpellWorld, 
  motion: AuthorityOriginalPcMotion,
  native: AuthorityOriginalAttackNative | null,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope()
  _self._p_pcFatigueOwners(native)
  check(motion === _self._p_pcMotion, 'actual player unconscious clock owners required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  if (native) animationApply(attackNativeMetadata, _self, [native])
  check(
    (
      require('../AuthorityResources') as typeof import('../AuthorityResources')
    ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft),
    'actual completed unconsciousness setter required',
  )
  const w = _self._p_animationWork
  check(
    !w || (w.draft.deref() === draft && w.phase === 'preparing'),
    'unconscious clock cannot borrow another animation draft',
  )
  const rows = w ? w.pcActionsAfter : _self._p_pcActions
  check(
    rows.every(row => row.kind === 'knockdown' || (row.kind === 'pc-move' && (row.state.flags & 3) === 3)),
    'unconscious clock requires defining cleanup of any old PC action',
  )
}

export function _m_pcFatigueOperation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative | null,
  owner: AuthoritySourcePcScriptDamage,
  token: object,
  operation: AuthorityPcFatigueOperation,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  _self._p_pcFatigueOwners(native)
  const claim = readAuthoritySourcePcFatigueClaim(owner, _self, native, token, operation, draft)
  check(
    claim.player === o.player &&
      claim.manager === o.manager &&
      claim.map === o.map &&
      claim.scripts === o.scripts &&
      claim.resources === o.resources &&
      claim.ownership === o.ownership,
    'actual fatigue World tuple required',
  )
  const live = () => {
    claim.review()
    _self._p_pcFatigueOwners(native)
    check(
      _self._p_sourceAttack === pair &&
        o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual realtime fatigue transition required',
    )
    const r = readAuthorityResourceOriginalPcDamageState(o.resources, o.player, draft)
    check(
      r.fatigueDamage === claim.damage &&
        r.life === 'unconscious' &&
        (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 4) === 0,
      'actual nonimmune unconscious PC required',
    )
  }
  live()
  if (operation === 'spells') {
    check(_self._p_casting, 'actual spell-bank owner required')
    AuthorityOriginalSpellCasting.prototype.assertSourceUnconsciousSpellsExcluded.call(
      _self._p_casting,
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
  } else if (operation === 'worn') {
    // 4CBBF0 visits the current worn items even for exhaustion with no
    // attacker. The verified dagger's empty first spell takes 4CB830's
    // early return, clearing the trigger source without casting.
    runOriginalKnockdownWornHooks(
      {
        guard: body => draft.guard(body),
        objectType: id => {
          live()
          check(id === o.player.sourcePath, 'actual worn victim required')
          return 15
        },
        worn: (id, slot) => {
          live()
          check(id === o.player.sourcePath, 'actual fatigue worn victim required')
          const raw = createAuthorityRawPlanningData()
          try {
            const item = readInventoryNativePlanningHeld(o.ownership, raw, o.player, draft).items.find(
              item => item.invLocation === slot,
            )
            assertAuthorityRawPlanningData(raw)
            return item?.id ?? null
          } finally {
            disposeAuthorityRawPlanningData(raw)
          }
        },
        itemEffect: (id, wearer, other, mask) => {
          live()
          check(
            wearer === o.player.sourcePath && other === null && mask === 0x8000000,
            'actual exhaustion item trigger required',
          )
          const dagger = _self._p_pcCombatServer?.deref()?.sourcePcEquippedDagger(_self, draft)
          check(
            dagger?.objectId === id && dagger.integers.ITEM_SPELL_1 === 10000,
            'unconscious worn item requires its actual trigger writer',
          )
          const w = _self._p_animationDraft(draft)
          w.combatAfter = animationFreeze({
            ..._self.sourceCombatState(draft),
            itemTriggerSourceLow: 0,
            itemTriggerSourceHigh: 0,
          })
        },
      },
      null,
      o.player.sourcePath,
    )
  } else if (operation === 'end-turn') {
    //4B7C90 returns before changing accounting when there is no local turn.
    check(
      !_self._p_impactPcPolicy.localTurnActorEnabled && _self._p_sourceCombat.nativeLocalPc === null,
      'actual inactive local-turn owner required',
    )
  } else {
    check(operation === 'knockdown' && _self._p_pcMotion && _self._p_pcMotionContent, 'actual PC knockdown owners required')
    const w = _self._p_animationDraft(draft),
      running = _self._p_pcRunningFatigueInvocation,
      self = animationApply(animationReferenceHandle, o.references, [o.player])
    check(self, 'actual fatigue PC Reference required')
    if (running)
      check(
        running.owner === owner && running.native === native && running.work === w && running.draft === draft,
        'actual same running fatigue caller required',
      )
    const view = () => {
        live()
        const q = _self._p_pcGoalSlots(w, draft)
        if (!running) return q
        running.review()
        const c = running.context,
          row = running.payload
        return {
          ...q,
          slots: q.slots.map(slot =>
            slot.slot === row.common.slot
              ? animationFreeze({
                  ...slot,
                  flags: c.state.flags,
                  goalDepth: c.state.frames.length - 1,
                  rootGoal: c.state.frames[0]!.goal,
                  currentGoal: c.frame.goal,
                })
              : slot,
          ),
        }
      },
      interrupt = (priority: number, secondary: number, forced: 0 | 1) =>
        interruptOriginalActorGoalSlots(self, priority, secondary, forced, {
          guard: body => draft.guard(body),
          legacyNetworkFlags: () => {
            live()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          slots: () => view().slots,
          interrupt: (slot, p) => {
            const q = view(),
              actual = q.slots.find(row => row.slot === slot.slot),
              cell = w.plan.cells(o.player.sourcePath).find(row => row.slot === slot.slot)
            check(actual && cell, 'actual fatigue arbitration member required')
            const result = decideOriginalActorGoalInterrupt(
              actual,
              p,
              0,
              w.plan.view().inFlight?.slot ?? -1,
              q.headers,
            )
            if (result.nativeReturn === 0 || result.action === 'keep-header8') return result.nativeReturn
            if (result.action === 'mark-current') {
              check(
                running &&
                  running.payload.common.key === cell.key &&
                  running.context.state.frames.includes(running.context.frame),
                'actual executing running cell required for deferred cleanup',
              )
              running.context.state.flags = result.flags
              return 1
            }
            check(result.action === 'cancel-and-cleanup', 'actual noncurrent fatigue cleanup required')
            const row = w.pcActionsAfter.find(row => row.common.key === cell.key)
            if (row) {
              if (row.kind === 'pc-move') _self._p_cancelPcMoveCell(w, row, draft)
              else if (row.kind === 'pc-turn') _self._p_cancelPcTurnCell(w, row, draft)
              else if (row.kind === 'attack') _self._p_cancelPcAttackCell(w, row, draft)
              else if (row.kind === 'knockdown') {
                check(
                  !_self._p_pcFatigueCleanup && !_self._p_pcIncomingKnockdown && !_self._p_pcRecoveryWake,
                  'actual unreserved fatigue cleanup required',
                )
                const cleanup = animationFreeze({ work: w, draft, before: row, review: live })
                _self._p_pcFatigueCleanup = cleanup
                try {
                  _self._p_interruptPcAction(w, row, draft)
                } finally {
                  _self._p_pcFatigueCleanup = null
                }
              } else check(false, 'fatigue interruption needs its ' + row.kind + ' cleanup owner')
            } else {
              const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
              check(f && f.actor.deref() === o.player, 'actual PC fidget cleanup required')
              _self._p_interruptPcFidget(w, f, draft)
            }
            live()
            return 1
          },
        })
    let data: OriginalInitializedActorGoalData | null = null
    requestOriginalKnockdown(
      {
        guard: body => draft.guard(body),
        currentAid: id => {
          live()
          check(id === o.player.sourcePath, 'actual fatigue PC required')
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        },
        artAnimation: originalCurrentAidAnimation,
        dead: id => {
          live()
          check(id === o.player.sourcePath, 'actual fatigue PC required')
          return originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints)
        },
        interrupt: (_id, priority) => interrupt(priority, 0, 0),
        initialize: (_id, goal) => {
          live()
          check(goal === 62 && !data, 'actual fatigue62 initializer required')
          data = initializeOriginalActorGoalData(self, 62)
          const h = readOriginalAttackGoalTable(62).header
          return interrupt(h[1]!, h[2]!, 1)
        },
        register: () => {
          live()
          check(data, 'actual initialized fatigue62 DATA required')
          return _self._p_registerPcAction(w, o.player, data, draft) ? 1 : 0
        },
      },
      o.player.sourcePath,
    )
  }
  live()
}

export function _m_pcHealingTail(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative | null,
  owner: AuthoritySourcePcScriptDamage,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    claim = readAuthoritySourcePcHealingClaim(owner, _self, native, token, draft)
  _self._p_pcFatigueOwners(native)
  check(
    claim.player === o.player &&
      claim.manager === o.manager &&
      claim.map === o.map &&
      claim.scripts === o.scripts &&
      claim.resources === o.resources &&
      claim.ownership === o.ownership,
    'actual healing World tuple required',
  )
  claim.review()
  check(
    o.realtime === true &&
      !_self._p_impactPcPolicy.localTurnActorEnabled &&
      !_self._p_attackActionAccounting.active &&
      _self._p_sourceCombat.nativeLocalPc === null,
    '4B80E0 healing requires its inactive local-turn owner',
  )
  claim.review()
}

export function _m_assertPcDamageWakeBody(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  owner: AuthoritySourcePcScriptDamage,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired Native damage wake World required')
  const server = npcCaptureLive(pair.server)
  check(
    server && pair.readDamageCoordinator(server, _self, pair.actor) === owner,
    'actual Source damage wake coordinator required',
  )
  assertAuthoritySourcePcScriptDamageCoordinator(owner, o.resources, o.player, draft)
  const resources = require('../AuthorityResources') as typeof import('../AuthorityResources')
  check(
    readAuthorityResourceActor(o.resources, o.player, draft).life === 'unconscious' &&
      resources.hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft),
    'actual unconscious PC damage operation required',
  )
  const w = _self._p_animationDraft(draft),
    rows = w.pcActionsAfter.filter(row => row.kind === 'knockdown'),
    row = rows[0]
  check(
    rows.length === 1 &&
      row &&
      row.data.goalType === 62 &&
      row.state.active &&
      (row.state.flags & 3) === 1 &&
      row.state.frames.length === 1 &&
      row.state.frames[0]!.goal === 62 &&
      row.state.process === null &&
      w.plan.view().inFlight === null,
    'direct damage wake requires a pending or running FallDown',
  )
  _self._p_assertPcAction(row, w.plan.cells())
  const body = peekAuthorityOriginalNativePcAid(owned.aid, _self, native),
    running = (row.state.flags & 0x10) !== 0
  check(
    body.prone === null &&
      (running
        ? body.knockdownCell === row.common.key && originalCurrentAidAnimation(body.word) === 7
        : body.knockdownCell === null &&
          originalCurrentAidAnimation(body.word) === 0 &&
          ((body.word >>> 14) & 0x1f) === 0),
    'direct damage wake requires the actual FallDown body',
  )
}

export function _m_requestPcRecoveryGetUp(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative | null,
  owner: AuthoritySourcePcScriptDamage,
  token: object,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    claim = readAuthoritySourcePcRecoveryWakeClaim(owner, _self, native, token, draft)
  _self._p_pcFatigueOwners(native)
  check(
    claim.player === o.player &&
      claim.manager === o.manager &&
      claim.map === o.map &&
      claim.resources === o.resources &&
      claim.scripts === o.scripts &&
      claim.ownership === o.ownership &&
      !_self._p_pcRecoveryWake,
    'actual unreserved recovery World tuple required',
  )
  const w = _self._p_animationDraft(draft),
    live = () => {
      claim.review()
      check(
        _self._p_sourceAttack === pair &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft,
        'recovery World changed',
      )
    },
    same = (id: string) => {
      live()
      check(id === o.player.sourcePath, 'actual recovering player required')
    }
  let data: OriginalInitializedActorGoalData | null = null
  const wake = {
    work: w,
    draft,
    review: live,
    bodyCell: null as object | null,
    fall: null as PcActionCell | null,
    prone: false,
    word: null as number | null,
    retired: false,
  }
  _self._p_pcRecoveryWake = wake
  try {
    return requestOriginalGetUp(
      {
        guard: fn => draft.guard(fn),
        canStart: (id, cost) => {
          same(id)
          check(
            cost === 0 &&
              o.realtime === true &&
              !_self._p_attackActionAccounting.active &&
              !_self._p_impactPcPolicy.localTurnActorEnabled &&
              _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'actual realtime4348E0 branch required',
          )
          const s = readOriginalSpellActorState(o.resources, o.player, draft),
            r = readAuthorityResourceActor(o.resources, o.player, draft),
            words = _self.sourceActorWords(o.resources, o.player, draft)
          return originalCritterCanAct(o.player, {
            guard: fn => draft.guard(fn),
            objectFlags: () => s.objectFlags,
            objectType: () => s.type,
            critterFlags: () => words.critterFlags,
            spellFlags: () => words.spellFlags,
            currentHp: () => r.hitPoints,
            currentFatigue: () => r.fatiguePoints,
          })
        },
        currentAid: id => {
          same(id)
          check(wake.word === null, 'GetUp must capture its original word once')
          const body = native
            ? peekAuthorityOriginalNativePcAid(owned.aid, _self, native)
            : peekAuthorityOriginalSourcePcFatigueAid(owned.aid, _self)
          wake.word = body.word
          wake.bodyCell = body.knockdownCell
          wake.prone = body.prone !== null
          wake.fall =
            !wake.prone && body.knockdownCell
              ? (w.pcActionsAfter.find(row => row.common.key === body.knockdownCell) ?? null)
              : null
          return body.word
        },
        artAnimation: originalCurrentAidAnimation,
        initialize: (id, goal) => {
          same(id)
          check(
            goal === 63 &&
              !data &&
              wake.bodyCell &&
              (wake.prone ||
                (wake.fall?.kind === 'knockdown' &&
                  wake.fall.data.goalType === 62 &&
                  wake.fall.state.frames.length === 1 &&
                  wake.fall.state.frames[0]!.goal === 62)),
            'actual new GetUp constructor and FallDown owner required',
          )
          const self = animationApply(animationReferenceHandle, o.references, [o.player])
          check(self, 'actual recovery Reference required')
          data = initializeOriginalActorGoalData(self, goal)
          const h = readOriginalAttackGoalTable(goal).header
          return _self._p_arbitratePcAction(w, o.player, h[1]!, h[2]!, 1, draft)
        },
        withAnimation: (aid, animation) => {
          live()
          return originalCurrentAidAnimationChange(aid, animation).aid
        },
        setAnimationOperand: aid => {
          live()
          check(data, 'actual initialized GetUp DATA required')
          data = patchOriginalGetUpGoalArt(data, aid)
        },
        register: () => {
          live()
          check(
            data &&
              wake.bodyCell &&
              (wake.prone || (wake.fall && wake.retired)) &&
              peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft) === wake.word,
            'actual initialized GetUp DATA and completed interruption required',
          )
          const row = _self._p_registerPcAction(w, o.player, data, draft)
          if (!row) return 0
          _self._p_transferPcProneWord(w, row, draft, 'handoff', wake.bodyCell)
          return 1
        },
      },
      o.player.sourcePath,
    )
  } finally {
    _self._p_pcRecoveryWake = null
  }
}
