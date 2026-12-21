import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  type OriginalSourcePcTurnCheckpoint,
} from '../OriginalSourcePcTurnCheckpoint'
import type AuthorityOriginalFollowerAi from '../AuthorityOriginalFollowerAi'
import {
  originalNpcScriptRotation,
} from '../OriginalNpcScriptRotation'
import {
  readAuthorityOriginalFollowerTurnActor,
  prepareAuthorityOriginalFollowerTurnPose,
} from '../AuthorityOriginalFollowerAi'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcAttackArt,
} from '../OriginalPcMotionContent'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  readOriginalSourceActorState,
} from '../OriginalSpellActorState'
import {
  withAuthorityOriginalSourceAttackInputs,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  acceptsAuthorityOriginalActorCriticalTurnRead,
  stageAuthorityOriginalActorScriptRotation,
} from '../AuthorityOriginalActorAnimation'
import {
  type OriginalSourcePcFidgetCheckpoint,
} from '../OriginalSourcePcCombatCheckpoint'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  stepAuthorityOriginalAttackPayload,
  prepareAuthorityOriginalAttackPayloadFinalizedWorld,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  prepareAuthorityOriginalAttackNativeFinalizedWorld,
} from '../AuthorityOriginalAttackNative'

import AuthorityOriginalActorAnimation, {
  type PreparedAuthorityOriginalActorAnimation,
  bindAuthorityOriginalActorAnimationSharedScheduler,
  stepAuthorityOriginalActorAnimationSharedEvent,
  readAuthorityOriginalActorPresentationOperations,
} from '../AuthorityOriginalActorAnimation'
import {
  bindAuthorityOriginalCurrentAidActorAnimation,
  bindAuthorityOriginalNpcMotionAid as bindNpcAid,
  prepareAuthorityOriginalPcAidWorld as preparePcAid,
} from '../AuthorityOriginalCurrentAid'
import {
  bindAuthorityOriginalEditorActorAnimation,
  readAuthorityOriginalEditorSpeechFacing,
  bindAuthorityOriginalEditorNpcMotion as bindNpcEditor,
  bindAuthorityOriginalEditorPcMotion as bindEditorMotion,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  assertOriginalNpcMotionContentBindings,
  assertOriginalNpcMotionRotationWord,
  type OriginalNpcMotionContent,
} from '../OriginalNpcMotionContent'
import {
  assertOriginalNativeNpcArtActor,
  type OriginalNativeNpcArtContent,
} from '../OriginalActorArtContent'
import type {
  PreparedScriptParticipant,
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  type PreparedAuthorityNpcPlanningBudgetRestore,
} from '../AuthorityOriginalNpcPlanningBudget'
import {
  assertScriptFinalizingDraft,
  readScriptFinalizingObjectOff,
} from '../../../shared/scripting/ScriptEngine'
import {
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  snapshotOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerRestore,
  checkpointOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerCheckpointRestore,
  type OriginalAnimationSchedulerCheckpoint,
  type PreparedOriginalAnimationScheduler,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationReference,
} from '../OriginalNotificationReferences'
import {
  types,
} from 'node:util'
import AuthorityOriginalPcMotion, {
  type PreparedAuthorityOriginalPcMotion,
  prepareAuthorityOriginalPcMotionWorld as prepareMotion,
  disposeAuthorityOriginalPcMotion as disposeMotion,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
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
import {
  prepareAuthorityRuntimeReferenceCapturesCommit,
  type PreparedRuntimeReferenceCaptures,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  assertAuthoritySourceSceneryEffectTargetsExcluded,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
  stepAuthorityOriginalCastingAnimationSharedEvent,
} from '../AuthorityOriginalSpellCasting'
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
  animationPrepareHostDraft,
  animationWeakGet,
  budgetRestore,
  budgetSeal,
  check,
  nativePortalProjection,
  npcAppend,
  npcChanged,
  npcClear,
  npcSize,
  pairNpcInputs,
  sameStandaloneDeathCell,
  type AnimationRegistration,
  type AnimationRestore,
  type Casting,
  type DamageCell,
  type NpcMotionOwner,
  type Operation,
  type StandalonePcCheckpoint,
} from './support'
import {
  attackNativeMetadata,
  attackPresentationParticipant,
  pcCombatExit,
  readAuthoritySourceNpcBodyOwners,
} from '../AuthorityOriginalSpellWorld'

export function _m_prepareAnimationFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
  actorFrame?: PreparedAuthorityOriginalActorAnimation,
): PreparedAuthoritySpatialMoves | undefined {
  const w = _self._p_animationWork
  if (!w) return undefined
  const engine = _self._p_scope().options.scripts.engine
  assertScriptFinalizingDraft(engine, draft)
  check(
    w.draft.deref() === draft && w.phase === 'preparing' && _self._p_animationRevision === w.beforeRevision,
    'actual animation draft prefix required',
  )
  check(
    w.projectileSubmissions.length === 0 ||
      (_self._p_projectileRegistration?.work === w && _self._p_projectileRegistration.bindingsPrepared),
    'projectile Source constructor admission requires its actual joined registration',
  )
  check(
    w.npcAttackSubmissions.every(row => row.joined),
    'NPC attack registration requires its actual executing/persistent payload join',
  )
  // A word/clock receipt also uses the turn adapter without registering a
  // turn. Enrollment is no active-goal proof.42C440/42C650 own their actual
  // life gates;43EB30 rejects Destroyed(bit0), not Off(bit1). An Off roster
  // member must not veto unrelated work or its own legitimate cleanup word.
  if (w.budgetWork) w.budget = budgetSeal.call(_self._p_npcPlanningBudget!, draft)
  const attack = _self._p_sourceAttack
  let notificationCaptureReceipt: PreparedRuntimeReferenceCaptures | undefined,
    nativeReceipt: PreparedScriptParticipant | undefined,
    attackReceipt: PreparedScriptParticipant | undefined,
    attackFrame: PreparedAuthoritySpatialMoves | undefined,
    portalFrame: PreparedAuthoritySpatialMoves | undefined,
    pcAid: PreparedAuthoritySpatialMoves | undefined,
    pcStrikeFacing: PreparedAuthorityOriginalPcMotion | undefined,
    receipt: PreparedOriginalAnimationScheduler
  try {
    check(!actorFrame || _self._p_actorAnimation, 'combined actor frame requires its actual animation owner')
    const actorPresentation = actorFrame
      ? readAuthorityOriginalActorPresentationOperations(_self._p_actorAnimation!, _self, draft, actorFrame)
      : []
    check(
      !actorFrame || (actorPresentation.length > 0 && w.projectileMotions.some(row => row.presentationChanged)),
      'combined actor receipt requires actual projectile and defender pose changes',
    )
    nativeReceipt = attack ? prepareAuthorityOriginalAttackNativeFinalizedWorld(attack.native, draft) : undefined
    attackReceipt = attack ? prepareAuthorityOriginalAttackPayloadFinalizedWorld(attack.payload, draft) : undefined
    attackFrame =
      _self._p_preparePcCorpse(w, draft) ??
      _self._p_prepareNpcCorpse(w, draft) ??
      _self._p_prepareBloodFrame(w, draft) ??
      _self._p_prepareProjectileMotion(w, draft, actorPresentation) ??
      _self._p_prepareAttackPresentation(w, draft)
    if (w.pcStrikePresentation.length) attackFrame = _self._p_preparePcStrikePresentation(w, draft)
    else if (w.pcCombatCommand) attackFrame = _self._p_preparePcCombatCommandPresentation(w, draft)
    else if (w.pcCombatExitPresentation.length) {
      if (!w.attackPresentation && !w.projectileMotions.some(row => row.changed))
        attackFrame = _self._p_preparePcStationaryPresentation(w, draft, 'combat-exit')
    } else if (w.pcFidgetPresentation.length) attackFrame = _self._p_preparePcStationaryPresentation(w, draft, 'fidget')
    if (w.pcDeathPresentation.length && !w.projectileMotions.some(row => row.changed))
      attackFrame = _self._p_preparePcStationaryPresentation(w, draft, 'death')
    if (w.pcStunPresentation.length) attackFrame = _self._p_preparePcStationaryPresentation(w, draft, 'stun')
    if (w.pcKnockdownPresentation.length && !w.projectileMotions.some(row => row.changed))
      attackFrame = _self._p_preparePcStationaryPresentation(w, draft, 'knockdown')
    if (
      w.pcStrikePresentation.length ||
      w.pcCombatCommandPresentation.length ||
      w.pcAttackPresentation.length ||
      w.pcFidgetPresentation.length ||
      w.pcCombatExitPresentation.length ||
      w.pcDeathPresentation.length ||
      w.pcStunPresentation.length ||
      w.pcKnockdownPresentation.length
    ) {
      pcAid = preparePcAid(_self._p_scope().owned.aid, draft)
      check(pcAid, 'Source PC presentation requires its actual canonical word receipt')
    }
    if (w.pcStrikePresentation.some(step => step.facing)) {
      pcStrikeFacing = prepareMotion(_self._p_pcMotion!, draft)
      check(
        pcStrikeFacing && pcStrikeFacing.movementOperations.length === 0,
        'PC strike facing must retain its actual stationary pose',
      )
    }
    for (const row of w.npcAttacksAfter) {
      _self._p_assertNpcAttackCell(row, w.plan.cells())
      check(
        !readScriptFinalizingObjectOff(engine, draft, row.common.subject),
        'defender attack cannot commit an Off Source actor',
      )
    }
    for (const row of w.pcActionsAfter) _self._p_assertPcAction(row, w.plan.cells())
    for (const f of w.deathsAfter) _self._p_assertPcDeath(f, w.plan.cells())
    if (w.npcDeathAfter?.goal) _self._p_assertNpcDeath(w.npcDeathAfter.goal, w.plan.cells())
    for (const f of w.stunsAfter) _self._p_assertStun(f, w.plan.cells())
    for (const f of w.fidgetsAfter) _self._p_assertFidget(f, w.plan.cells())
    for (const damage of w.damageAfter) _self._p_assertDamageCell(damage, w.plan.cells())
    if (w.portalsAfter !== w.portalsBefore) {
      check(_self._p_portalDoors, 'actual Portal projection owner required')
      portalFrame = animationApply(nativePortalProjection, _self._p_portalDoors, [_self, draft])
    }
    if (w.pcActionCaptures) {
      check(
        w.pcActionsAfter.length === 1 &&
          !w.projectileSubmissions.length &&
          !w.npcAttackSubmissions.length &&
          w.adapters.spell === null &&
          w.adapters.turn === null &&
          (w.adapters.attack === null ||
            (w.pcTheftTurn &&
              w.pcTheftTurn.actor === _self._p_sourceAttack?.actor &&
              w.plan.cells(w.pcTheftTurn.actor.sourcePath).length === (w.pcTheftTurn.key === null ? 0 : 1) &&
              w.plan
                .cells(w.pcTheftTurn.actor.sourcePath)
                .every(cell => cell.lane === 'attack' && cell.key === w.pcTheftTurn!.key))) &&
          npcSize(w.adapters.run) === 0 &&
          w.damageAfter === w.damageBefore &&
          w.npcAttacksAfter === w.npcAttacksBefore &&
          w.portalsAfter === w.portalsBefore &&
          w.projectileStatesAfter === w.projectileStatesBefore,
        'PC notification capture needs its actual admitted theft turn constructor',
      )
      notificationCaptureReceipt = prepareAuthorityRuntimeReferenceCapturesCommit(
        _self._p_scope().options.references,
        w.pcActionCaptures,
      )
    }
    if (w.portalCaptures) {
      check(
        !w.pcActionCaptures &&
          w.portalCaptureCells.length > 0 &&
          w.portalCaptures.references.length === 5 * w.portalCaptureCells.length &&
          !w.projectileSubmissions.length &&
          !w.npcAttackSubmissions.length &&
          w.adapters.spell === null &&
          w.adapters.turn === null &&
          npcSize(w.adapters.run) === 0 &&
          w.damageAfter === w.damageBefore &&
          w.npcAttacksAfter === w.npcAttacksBefore &&
          w.deathsAfter === w.deathsBefore &&
          w.stunsAfter === w.stunsBefore &&
          w.fidgetsAfter === w.fidgetsBefore &&
          w.projectileStatesAfter === w.projectileStatesBefore &&
          !actorFrame &&
          !attackFrame &&
          !pcAid,
        'Portal notification capture requires its actual constructor-only prefix',
      )
      for (const cell of w.portalCaptureCells)
        check(
          w.portalsAfter.some(record => record.cells.includes(cell)) &&
            w.plan.cells().some(row => row.key === cell.common.key && row.lane === 'portal'),
          'Portal capture lost its genuine common payload',
        )
      for (const record of w.portalsAfter) {
        const before = w.portalsBefore.find(row => row.source.entity === record.source.entity),
          added = w.portalCaptureCells.filter(cell => record.cells.includes(cell))
        check(
          record.cells.length === (before?.cells.length ?? 0) + added.length &&
            (!before ||
              (record.source === before.source &&
                record.lease === before.lease &&
                record.currentAid === before.currentAid &&
                record.setFlags === before.setFlags &&
                record.clearFlags === before.clearFlags &&
                record.renderClearMask === before.renderClearMask &&
                record.revision === before.revision &&
                before.cells.every((cell, index) => record.cells[index] === cell))),
          'Portal capture changed an existing physical payload',
        )
      }
      check(
        w.portalsBefore.every(before => w.portalsAfter.some(record => record.source.entity === before.source.entity)),
        'Portal ctor removed another allocation',
      )
      notificationCaptureReceipt = prepareAuthorityRuntimeReferenceCapturesCommit(
        _self._p_scope().options.references,
        w.portalCaptures,
      )
    }
    for (const blood of w.bloodAfter) _self._p_assertBloodCell(blood, w.plan.cells(), w)
    receipt = w.plan.seal()
  } catch (error) {
    const failures: unknown[] = [error]
    const prepared = [
      nativeReceipt,
      attackReceipt,
      actorFrame,
      pcStrikeFacing,
      pcAid,
      attackFrame,
      portalFrame,
      notificationCaptureReceipt,
    ]
    for (let i = prepared.length - 1; i >= 0; i--)
      try {
        prepared[i]?.discard?.()
      } catch (cause) {
        npcAppend(failures, cause)
      }
    try {
      w.budget?.discard()
    } catch (cause) {
      npcAppend(failures, cause)
    }
    if (failures.length > 1) throw new AggregateError(failures, 'Source Attack/common preparation release failed')
    throw error
  }
  w.receipt = receipt
  w.phase = 'sealed'
  const weak = new WeakRef(_self)
  const call = (op: Operation) => {
    const self = weak.deref()
    if (!self && op === 'discard') return
    check(self && self._p_animationWork === w, 'animation receipt expired')
    if (op === 'discard') {
      check(w.phase !== 'applied', 'undo or publish animation receipt first')
      receipt.discard()
      w.budget?.discard()
      const published = w.phase === 'published'
      if (!published) w.phase = 'discarded'
      self._p_releaseNpcAttackSubmissions(w, published)
      self._p_releaseDamageAllocations(w, published)
      self._p_releaseNewFidgets(w, published)
      self._p_releaseNewBlood(w, published)
      self._p_releasePcStuns(w, published)
      self._p_releaseNpcDeaths(w, published)
      self._p_releaseNpcKnockdowns(w, published)
      self._p_releaseDeaths(w, published)
      self._p_releasePcActions(w, published)
      w.adapters.spell = null
      w.adapters.turn = null
      w.adapters.attack = null
      w.attackPresentation = null
      w.pcDeathPresentation = animationFreeze([])
      w.pcStunPresentation = animationFreeze([])
      w.pcKnockdownPresentation = animationFreeze([])
      w.pcCombatExit = null
      w.pcCombatExitPresentation = animationFreeze([])
      w.pcFidgetPresentation = animationFreeze([])
      w.pcAttackPresentation = animationFreeze([])
      w.attackPhysical = null
      npcClear(w.adapters.run)
      if (self._p_projectileRegistration?.work === w) self._p_projectileRegistration = null
      self._p_animationWork = null
      return
    }
    if (op === 'preflightApply' || op === 'apply') {
      check(
        w.phase === 'sealed' &&
          self._p_animationRevision === w.beforeRevision &&
          self._p_npcImpactMemory === w.npcMemoryBefore &&
          self._p_npcReactions === w.npcReactionBefore &&
          self._p_npcExperience === w.npcExperienceBefore &&
          self._p_npcKnockdown === w.npcKnockdownBefore &&
          self._p_npcDeath === w.npcDeathBefore &&
          self._p_sourceCombat === w.combatBefore &&
          self._p_deaths === w.deathsBefore &&
          self._p_stuns === w.stunsBefore &&
          self._p_fidgets === w.fidgetsBefore &&
          self._p_pcActions === w.pcActionsBefore &&
          self._p_npcAttackCells === w.npcAttacksBefore &&
          self._p_portalRecords === w.portalsBefore &&
          self._p_damageCells === w.damageBefore &&
          self._p_blood === w.bloodBefore &&
          self._p_bloodStates === w.bloodStatesBefore &&
          self._p_projectileStates === w.projectileStatesBefore &&
          self._p_projectileDefaultDelay === w.projectileDelayBefore,
        'animation candidate changed',
      )
      for (const row of w.npcAttacksAfter) self._p_assertNpcAttackCell(row, receipt.cells)
      if (w.npcKnockdownAfter) self._p_assertNpcKnockdown(w.npcKnockdownAfter, receipt.cells)
      for (const f of w.stunsAfter) self._p_assertStun(f, receipt.cells)
      for (const f of w.fidgetsAfter) self._p_assertFidget(f, receipt.cells)
      for (const row of w.pcActionsAfter) self._p_assertPcAction(row, receipt.cells)
      receipt.preflightApply()
      w.budget?.preflightApply()
      if (op === 'apply') {
        receipt.apply()
        w.budget?.apply()
        self._p_npcExternalOrder = w.externalAfter
        self._p_sourceCombat = w.combatAfter
        self._p_npcImpactMemory = w.npcMemoryAfter
        self._p_npcReactions = w.npcReactionAfter
        self._p_npcExperience = w.npcExperienceAfter
        self._p_npcKnockdown = w.npcKnockdownAfter
        self._p_npcDeath = w.npcDeathAfter
        self._p_deaths = w.deathsAfter
        self._p_stuns = w.stunsAfter
        self._p_fidgets = w.fidgetsAfter
        self._p_pcActions = w.pcActionsAfter
        self._p_npcAttackCells = w.npcAttacksAfter
        self._p_portalRecords = w.portalsAfter
        self._p_damageCells = w.damageAfter
        self._p_blood = w.bloodAfter
        self._p_bloodStates = w.bloodStatesAfter
        self._p_projectileStates = w.projectileStatesAfter
        self._p_projectileDefaultDelay = w.projectileDelayAfter
        w.appliedRevision = self._p_animationNextRevision()
        w.phase = 'applied'
      }
      return
    }
    if (op === 'publish') {
      check(
        w.phase === 'applied' &&
          self._p_animationRevision === w.appliedRevision &&
          self._p_npcImpactMemory === w.npcMemoryAfter &&
          self._p_npcReactions === w.npcReactionAfter &&
          self._p_npcExperience === w.npcExperienceAfter &&
          self._p_npcKnockdown === w.npcKnockdownAfter &&
          self._p_npcDeath === w.npcDeathAfter &&
          self._p_sourceCombat === w.combatAfter &&
          self._p_deaths === w.deathsAfter &&
          self._p_stuns === w.stunsAfter &&
          self._p_fidgets === w.fidgetsAfter &&
          self._p_pcActions === w.pcActionsAfter &&
          self._p_npcAttackCells === w.npcAttacksAfter &&
          self._p_portalRecords === w.portalsAfter &&
          self._p_damageCells === w.damageAfter &&
          self._p_blood === w.bloodAfter &&
          self._p_bloodStates === w.bloodStatesAfter &&
          self._p_projectileStates === w.projectileStatesAfter &&
          self._p_projectileDefaultDelay === w.projectileDelayAfter,
        'animation publication prefix changed',
      )
      receipt.publish()
      w.budget?.publish()
      w.phase = 'published'
      return
    }
    check(
      (w.phase === 'sealed' || w.phase === 'applied') &&
        self._p_npcImpactMemory === (w.phase === 'applied' ? w.npcMemoryAfter : w.npcMemoryBefore) &&
        self._p_npcReactions === (w.phase === 'applied' ? w.npcReactionAfter : w.npcReactionBefore) &&
        self._p_npcExperience === (w.phase === 'applied' ? w.npcExperienceAfter : w.npcExperienceBefore) &&
        self._p_npcKnockdown === (w.phase === 'applied' ? w.npcKnockdownAfter : w.npcKnockdownBefore) &&
        self._p_npcDeath === (w.phase === 'applied' ? w.npcDeathAfter : w.npcDeathBefore) &&
        self._p_sourceCombat === (w.phase === 'applied' ? w.combatAfter : w.combatBefore) &&
        self._p_deaths === (w.phase === 'applied' ? w.deathsAfter : w.deathsBefore) &&
        self._p_stuns === (w.phase === 'applied' ? w.stunsAfter : w.stunsBefore) &&
        self._p_fidgets === (w.phase === 'applied' ? w.fidgetsAfter : w.fidgetsBefore) &&
        self._p_pcActions === (w.phase === 'applied' ? w.pcActionsAfter : w.pcActionsBefore) &&
        self._p_npcAttackCells === (w.phase === 'applied' ? w.npcAttacksAfter : w.npcAttacksBefore) &&
        self._p_portalRecords === (w.phase === 'applied' ? w.portalsAfter : w.portalsBefore) &&
        self._p_damageCells === (w.phase === 'applied' ? w.damageAfter : w.damageBefore) &&
        self._p_blood === (w.phase === 'applied' ? w.bloodAfter : w.bloodBefore) &&
        self._p_bloodStates === (w.phase === 'applied' ? w.bloodStatesAfter : w.bloodStatesBefore) &&
        self._p_projectileStates === (w.phase === 'applied' ? w.projectileStatesAfter : w.projectileStatesBefore) &&
        self._p_projectileDefaultDelay === (w.phase === 'applied' ? w.projectileDelayAfter : w.projectileDelayBefore),
      'animation undo replay',
    )
    receipt.preflightRollback()
    w.budget?.preflightRollback()
    if (op === 'rollback') {
      w.budget?.rollback()
      receipt.rollback()
      self._p_npcExternalOrder = w.externalBefore
      self._p_sourceCombat = w.combatBefore
      self._p_npcImpactMemory = w.npcMemoryBefore
      self._p_npcReactions = w.npcReactionBefore
      self._p_npcExperience = w.npcExperienceBefore
      self._p_npcKnockdown = w.npcKnockdownBefore
      self._p_npcDeath = w.npcDeathBefore
      self._p_deaths = w.deathsBefore
      self._p_stuns = w.stunsBefore
      self._p_fidgets = w.fidgetsBefore
      self._p_pcActions = w.pcActionsBefore
      self._p_npcAttackCells = w.npcAttacksBefore
      self._p_portalRecords = w.portalsBefore
      self._p_damageCells = w.damageBefore
      self._p_blood = w.bloodBefore
      self._p_bloodStates = w.bloodStatesBefore
      self._p_projectileStates = w.projectileStatesBefore
      self._p_projectileDefaultDelay = w.projectileDelayBefore
      w.undoneRevision = self._p_animationNextRevision()
      w.phase = 'undone'
      if (w.pcCombatExit) {
        const draft = w.draft.deref()
        check(draft, 'actual PC exit undo Draft expired')
        self._p_pcCombatExitRewinds.set(
          draft,
          animationFreeze({
            token: w.pcCombatExit.token,
            native: w.pcCombatExit.native,
            revision: w.undoneRevision,
            combat: w.combatBefore,
            fidgets: w.fidgetsBefore,
            deaths: w.deathsBefore,
          }),
        )
      }
    }
  }
  const common: PreparedAuthoritySpatialMoves = animationFreeze({
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => {
      const self = weak.deref()
      if (self && self._p_animationWork === w) call('discard')
    },
  })
  if (
    !nativeReceipt &&
    !attackReceipt &&
    !attackFrame &&
    !pcAid &&
    !actorFrame &&
    !portalFrame &&
    !notificationCaptureReceipt
  )
    return common
  const joined: PreparedAuthoritySpatialMoves[] = []
  if (notificationCaptureReceipt) {
    const captured = notificationCaptureReceipt
    npcAppend(
      joined,
      animationFreeze({
        preflightApply: () => captured.preflightApply(),
        apply: () => captured.apply(),
        preflightRollback: () => captured.preflightRollback(),
        rollback: () => captured.rollback(),
        publish: () => captured.publish(),
        discard: () => captured.discard(),
      }),
    )
  }
  if (nativeReceipt) npcAppend(joined, attackPresentationParticipant(nativeReceipt))
  if (attackReceipt) npcAppend(joined, attackPresentationParticipant(attackReceipt))
  // Common publication must remain observable while Payload/Native release
  // their real grants. Its work is discarded only after every derived release.
  npcAppend(joined, animationFreeze({ ...common, discard() {} }))
  if (actorFrame) npcAppend(joined, actorFrame)
  if (pcStrikeFacing) npcAppend(joined, pcStrikeFacing)
  if (pcAid) npcAppend(joined, pcAid)
  if (attackFrame) npcAppend(joined, attackFrame)
  if (portalFrame) npcAppend(joined, portalFrame)
  const commit = prepareAuthorityWorldCommit(joined)
  let phase: 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
  const release = (operation: 'publish' | 'discard') => {
    const failures: unknown[] = []
    try {
      commit[operation]()
    } catch (error) {
      npcAppend(failures, error)
    }
    try {
      common.discard()
    } catch (error) {
      npcAppend(failures, error)
    }
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) throw new AggregateError(failures, 'Source Attack/common publication release failed')
  }
  return animationFreeze({
    rollbackBarrier: true,
    preflightApply() {
      commit.preflightApply()
    },
    apply() {
      check(phase === 'prepared', 'Source Attack/common apply replay')
      phase = 'applying'
      commit.apply()
      phase = 'applied'
    },
    preflightRollback() {
      commit.preflightRollback()
    },
    rollback() {
      commit.rollback()
      phase = 'undone'
      common.discard()
    },
    publish() {
      check(phase === 'applied', 'Source Attack/common publication replay')
      phase = 'published'
      release('publish')
    },
    discard() {
      if (phase === 'undone' || phase === 'published' || phase === 'discarded') return
      check(phase === 'prepared', 'undo Source Attack/common before discard')
      phase = 'discarded'
      release('discard')
    },
  })
}

export function _m__p_captureAnimationRegistration(_self: AuthorityOriginalSpellWorld, draft?: ScriptTransactionDraft): AnimationRegistration {
  const core = _self._p_animation
  check(core && !_self._p_animationRestore, 'animation restore reserves registration')
  const work = _self._p_animationWork
  if (work) {
    check(
      draft && work.draft.deref() === draft && work.phase === 'preparing',
      'registration must name its actual animation draft',
    )
    return {
      work,
      draft: new WeakRef(draft),
      epoch: _self._p_animationEpoch,
      revision: _self._p_animationRevision,
      view: work.plan.view(),
      cells: work.plan.cells(),
    }
  }
  if (draft) assertScriptFinalizingDraft(_self._p_scope().options.scripts.engine, draft)
  return {
    work: null,
    draft: draft ? new WeakRef(draft) : null,
    epoch: _self._p_animationEpoch,
    revision: _self._p_animationRevision,
    view: readOriginalAnimationSchedulerView(core),
    cells: readOriginalAnimationSchedulerCells(core),
  }
}

export function _m__p_animationRegistrationReading(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  draft?: ScriptTransactionDraft,
) {
  const source = readAuthorityOriginalSourceRestore(generation, expected, phase),
    r = animationApply(animationWeakGet, _self._p_animationRegistrations, [generation]) as
      | AnimationRegistration
      | undefined
  check(
    source.mode === 'registration' && r && r.epoch === _self._p_animationEpoch,
    'actual animation registration generation required',
  )
  check((r.draft?.deref() ?? undefined) === draft, 'registration belongs to another actual Script draft')
  const w = r.work
  if (!w) {
    check(
      !_self._p_animationWork && _self._p_animationRevision === r.revision,
      'registered committed animation prefix changed',
    )
    return { snapshot: r.view, cells: r.cells }
  }
  if (phase === 'rollback-complete') {
    check(
      w.undoneRevision !== null && _self._p_animationRevision === w.undoneRevision,
      'common animation undo must precede Source registration rewind',
    )
    return { snapshot: w.before, cells: w.beforeCells }
  }
  if (phase === 'before')
    check(
      _self._p_animationWork === w &&
        (((w.phase === 'preparing' || w.phase === 'sealed') && _self._p_animationRevision === w.beforeRevision) ||
          (w.phase === 'applied' && _self._p_animationRevision === w.appliedRevision)),
      'animation registration before prefix changed',
    )
  else
    check(
      (w.phase === 'applied' || w.phase === 'published') && _self._p_animationRevision === w.appliedRevision,
      'animation registration installed prefix changed',
    )
  return {
    snapshot: w.phase === 'preparing' ? w.plan.view() : w.receipt!.view,
    cells: w.phase === 'preparing' ? w.plan.cells() : w.receipt!.cells,
  }
}

export function _m_assertCastingAnimationRegistration(_self: AuthorityOriginalSpellWorld, 
  casting: AuthorityOriginalSpellCasting,
  proof: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  grant: object,
): void {
  _self._p_animationOwner('spell', casting, grant)
  const p = animationApply(animationWeakGet, _self._p_animationRegistrationProofs, [proof]) as
      | AnimationRegistration
      | undefined,
    r = animationApply(animationWeakGet, _self._p_animationRegistrations, [generation]) as
      | AnimationRegistration
      | undefined
  check(
    p && r && p.work === r.work && p.epoch === r.epoch && p.revision === r.revision,
    'foreign or stale private animation registration proof',
  )
  const actual = _self._p_animationRegistrationReading(generation, expected, phase, p.draft?.deref()),
    before =
      phase === 'rollback-complete' && p.work
        ? { snapshot: p.work.before, cells: p.work.beforeCells }
        : { snapshot: p.view, cells: p.cells }
  check(
    JSON.stringify(actual.snapshot) === JSON.stringify(before.snapshot) &&
      actual.cells.length === before.cells.length &&
      actual.cells.every((c, i) => c.key === before.cells[i]!.key),
    'actual registered clock, events or allocation keys changed',
  )
}

export function _m__p_animationRestoreReading(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const source = readAuthorityOriginalSourceRestore(generation, expected, phase),
    r = _self._p_animationRestore
  check(source.mode === 'restore' && r && r.generation === generation, 'actual common animation restore required')
  if (phase === 'rollback-complete') {
    check(r.phase === 'undone' && _self._p_animationEpoch === r.beforeEpoch, 'actual common animation rewind required')
    return { snapshot: r.before, cells: r.beforeCells }
  }
  check(
    phase === 'before'
      ? r.phase === 'prepared'
      : _self._p_animationEpoch === r.afterEpoch &&
          (r.phase === 'applied' || (phase === 'publication' && r.phase === 'published')),
    'common animation restore phase differs',
  )
  return { snapshot: r.after, cells: r.receipt.cells }
}

export function _m_castingAnimationRestore(_self: AuthorityOriginalSpellWorld, 
  casting: AuthorityOriginalSpellCasting,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  grant: object,
) {
  _self._p_animationOwner('spell', casting, grant)
  const r = _self._p_animationRestoreReading(generation, expected, phase)
  return animationFreeze({
    ...r,
    subject: (parent: OriginalNotificationReference) => {
      _self._p_animationOwner('spell', casting, grant)
      return _self._p_animationSubject(parent, generation, phase)
    },
  })
}

export function _m_actorAnimationSchedulerRestore(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  grant: object,
  draft?: ScriptTransactionDraft,
) {
  _self._p_animationOwner('turn', owner, grant)
  return animationFreeze(
    _self._p_animationRegistrations.has(generation)
      ? _self._p_animationRegistrationReading(generation, expected, phase, draft)
      : _self._p_animationRestoreReading(generation, expected, phase),
  )
}

export function _m__p_prepareAnimationRestore(_self: AuthorityOriginalSpellWorld, 
  value: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  budgetImage?: unknown,
  externalAfter: readonly AuthorityOriginalNpcRunQueue[] = animationFreeze([]),
  pcTurns: readonly OriginalSourcePcTurnCheckpoint[] = animationFreeze([]),
  pcFidgets: readonly OriginalSourcePcFidgetCheckpoint[] = animationFreeze([]),
  death?: Extract<StandalonePcCheckpoint, { version: 4 }>,
): PreparedAuthorityOriginalSourceBinding {
  const core = _self._p_animation
  check(core && !_self._p_animationWork && !_self._p_animationRestore, 'quiescent common animation restore required')
  const native = _self._p_nativeAttackRestore,
    continuation =
      Boolean(native && native.generation === generation) ||
      _self._p_npcMovementMode === 'cohort' ||
      npcSize(_self._p_npcRuns) > 0,
    before = continuation ? checkpointOriginalAnimationScheduler(core) : snapshotOriginalAnimationScheduler(core),
    beforeCells = readOriginalAnimationSchedulerCells(core),
    receipt = continuation
      ? prepareOriginalAnimationSchedulerCheckpointRestore(core, value)
      : prepareOriginalAnimationSchedulerRestore(core, value),
    v = receipt.view
  let budget: PreparedAuthorityNpcPlanningBudgetRestore | null = null
  try {
    if (native || _self._p_npcMovementMode === 'cohort' || npcSize(_self._p_npcRuns)) {
      check(_self._p_npcPlanningBudget, 'actual world planning budget required')
      budget = budgetRestore.call(_self._p_npcPlanningBudget, budgetImage)
    }
    if (!continuation)
      check(
        v.phase === 'idle' && v.inFlight === null && v.pending.length === 0,
        'idle parsed common animation image required',
      )
    const deathCells = death ? _self._p_assertStandaloneDeathScheduler(death, v) : []
    for (let i = 0; i < receipt.cells.length; i++) {
      const c = receipt.cells[i]!
      check(
        native
          ? _self._p_sourceAttack?.payload === native.payload &&
              ((c.lane === 'attack' && c.subject === native.image.sourceActorId) ||
                ((c.lane === 'attack' ||
                  c.lane === 'knockdown' ||
                  c.lane === 'item-use' ||
                  c.lane === 'pc-turn' ||
                  c.lane === 'pc-move') &&
                  _self._p_pcMotion &&
                  c.subject === _self._p_options!.player.sourcePath &&
                  native.image.pcAttacks.some(
                    row =>
                      row.cell.lane === c.lane &&
                      row.cell.subject === c.subject &&
                      row.cell.slot === c.slot &&
                      row.cell.generation === c.generation &&
                      row.cell.allocationSerial === c.allocationSerial,
                  )) ||
                (c.lane === 'knockdown' &&
                  _self._p_actorRotationEnrollments.get(c.subject)?.kind === 'native-impact' &&
                  native.image.npcKnockdown?.state.actorId === c.subject &&
                  native.image.npcKnockdown.cell.subject === c.subject &&
                  native.image.npcKnockdown.cell.slot === c.slot &&
                  native.image.npcKnockdown.cell.generation === c.generation &&
                  native.image.npcKnockdown.cell.allocationSerial === c.allocationSerial) ||
                (c.lane === 'attack' &&
                  _self._p_actorRotationEnrollments.get(c.subject)?.kind === 'native-impact' &&
                  native.image.npcAttacks.some(
                    row =>
                      row.cell.subject === c.subject &&
                      row.cell.slot === c.slot &&
                      row.cell.generation === c.generation &&
                      row.cell.allocationSerial === c.allocationSerial,
                  )) ||
                (c.lane === 'portal' &&
                  native.image.portals.some(
                    row => row.id === c.subject && row.cells.some(p => p.cell.slot === c.slot),
                  )) ||
                (c.lane === 'fidget' &&
                  native.image.fidgets.some(row => row.cell.slot === c.slot && row.cell.subject === c.subject)) ||
                (c.lane === 'stun' &&
                  native.image.stuns.some(
                    row =>
                      row.cell.slot === c.slot &&
                      row.cell.subject === c.subject &&
                      row.cell.generation === c.generation &&
                      row.cell.allocationSerial === c.allocationSerial,
                  )) ||
                (c.lane === 'death' &&
                  c.subject === native.image.playerId &&
                  native.image.pcDeath?.goal?.cell?.slot === c.slot &&
                  native.image.pcDeath.goal.cell.subject === c.subject &&
                  native.image.pcDeath.goal.cell.generation === c.generation &&
                  native.image.pcDeath.goal.cell.allocationSerial === c.allocationSerial) ||
                (c.lane === 'death' &&
                  native.image.npcDeath?.actorId === c.subject &&
                  native.image.npcDeath.goal?.cell?.slot === c.slot &&
                  native.image.npcDeath.goal.cell.generation === c.generation &&
                  native.image.npcDeath.goal.cell.allocationSerial === c.allocationSerial) ||
                (c.lane === 'damage' &&
                  native.image.damage.some(row => row.cell.slot === c.slot && row.cell.subject === c.subject)) ||
                (c.lane === 'projectile' &&
                  native.image.projectiles.some(
                    row => row.cell?.slot === c.slot && row.cell.subject === c.subject,
                  )) ||
                (c.lane === 'blood' &&
                  native.bloodOwner === _self._p_bloodServices().owner &&
                  native.bloodRestore &&
                  native.image.blood.some(
                    row =>
                      row.cell?.slot === c.slot &&
                      row.cell.subject === c.subject &&
                      row.cell.generation === c.generation &&
                      row.cell.allocationSerial === c.allocationSerial,
                  )) ||
                (c.lane === 'turn' &&
                  _self._p_actorAnimation &&
                  _self._p_actorRotationEnrollments.get(c.subject)?.kind === 'native-impact') ||
                (c.lane === 'spell' && _self._p_casting && c.subject === _self._p_options!.player.sourcePath))
          : c.lane === 'death' || c.lane === 'blood'
            ? deathCells.some(row => sameStandaloneDeathCell(row, c))
            : c.lane === 'fidget'
              ? _self._p_pcMotion &&
                _self._p_pcCombatServer &&
                pcFidgets.some(
                  row =>
                    row.cell.subject === c.subject &&
                    row.cell.slot === c.slot &&
                    row.cell.generation === c.generation &&
                    row.cell.allocationSerial === c.allocationSerial,
                )
              : c.lane === 'pc-turn'
                ? _self._p_pcMotion &&
                  pcTurns.some(
                    row =>
                      row.cell.subject === c.subject &&
                      row.cell.slot === c.slot &&
                      row.cell.generation === c.generation &&
                      row.cell.allocationSerial === c.allocationSerial,
                  )
                : c.lane === 'spell'
                  ? _self._p_casting
                  : c.lane === 'turn'
                    ? _self._p_actorAnimation
                    : c.lane === 'run'
                      ? _self._p_runForSubject(c.subject)
                      : null,
        'saved animation lane/subject has no genuine owner',
      )
    }
    check(_self._p_nextAnimationEpoch < Number.MAX_SAFE_INTEGER, 'animation lifetime exhausted')
    const r: AnimationRestore = {
      generation,
      receipt,
      budget,
      before,
      beforeCells,
      after: animationFreeze(v) as OriginalAnimationSchedulerCheckpoint,
      beforeEpoch: _self._p_animationEpoch,
      afterEpoch: _self._p_nextAnimationEpoch++,
      externalBefore: _self._p_npcExternalOrder,
      externalAfter,
      phase: 'prepared',
    }
    _self._p_animationRestore = r
    const weak = new WeakRef(_self)
    const step = (op: Operation | 'rollbackComplete') => {
      const self = weak.deref()
      if (!self && op === 'discard') return
      check(self && self._p_animationRestore === r, 'common animation restore expired')
      // Reverse publication discards Core before Source generation publishes.
      // Keep its published proof until the held Queue/Route release finishes.
      if (op === 'discard') {
        if (r.phase === 'undone' || r.phase === 'published') return
        check(r.phase !== 'applied', 'rewind common animation before release')
        receipt.discard()
        budget?.discard()
        r.phase = 'discarded'
        return
      }
      if (op === 'preflightApply' || op === 'apply') {
        check(r.phase === 'prepared', 'common restore apply replay')
        readAuthorityOriginalSourceRestore(
          generation,
          self._p_animationOwners(),
          op === 'apply' ? 'installed' : 'before',
        )
        receipt.preflightApply()
        budget?.preflightApply()
        if (op === 'apply') {
          receipt.apply()
          budget?.apply()
          self._p_npcExternalOrder = r.externalAfter
          self._p_animationEpoch = r.afterEpoch
          self._p_animationNextRevision()
          r.phase = 'applied'
        }
        return
      }
      if (op === 'preflightRollback' || op === 'rollback') {
        check(r.phase === 'prepared' || r.phase === 'applied', 'common restore undo replay')
        receipt.preflightRollback()
        budget?.preflightRollback()
        if (op === 'rollback') {
          budget?.rollback()
          receipt.rollback()
          self._p_npcExternalOrder = r.externalBefore
          self._p_animationEpoch = r.beforeEpoch
          self._p_animationNextRevision()
          r.phase = 'undone'
        }
        return
      }
      if (op === 'publish') {
        check(r.phase === 'applied', 'common restore publication before apply')
        readAuthorityOriginalSourceRestore(generation, self._p_animationOwners(), 'publication')
        receipt.publish()
        budget?.publish()
        r.phase = 'published'
        return
      }
      check(r.phase === 'undone', 'actual common restore undo required')
      readAuthorityOriginalSourceRestore(generation, self._p_animationOwners(), 'rollback-complete')
      receipt.discard()
    }
    return animationFreeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
      rollbackComplete: () => step('rollbackComplete'),
    })
  } catch (error) {
    budget?.discard()
    receipt.discard()
    throw error
  }
}

export function _m__p_stepAnimationEvent(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
  return draft.guard(() => {
    const w = _self._p_animationDraft(draft),
      view = w.plan.view()
    check(view.phase === 'pumping', 'accept common animation clock before selecting an event')
    const next = w.plan.peekDue()
    if (!next || (!view.inFlight && view.pumpEvents >= 501)) return null
    check(next.lane !== 'heal', 'standalone Heal event has no owner in this Spell World')
    if (next.lane === 'portal') {
      const p = w.portalsAfter.find(p => p.cells.some(c => c.common.key === next.key)),
        c = p?.cells.find(c => c.common.key === next.key)
      check(p && c, 'selected Portal payload absent')
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepPortal(w, p, c, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'blood') {
      const b = w.bloodAfter.find(b => b.common?.key === next.key)
      check(b, 'selected blood has no actual Source payload')
      _self._p_assertBloodCell(b, w.plan.cells(), w)
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepBlood(w, b, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'projectile') {
      const p = _self._p_projectiles.find(p => p.common?.key === next.key)
      check(p, 'selected projectile has no actual committed payload')
      _self._p_projectileContext(w, p, draft)
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepProjectile(w, p, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'item-use' || next.lane === 'pc-move') {
      const row = w.pcActionsAfter.find(row => row.common.key === next.key)
      check(row, 'selected PC item-use has no actual payload')
      _self._p_assertPcAction(row, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepPcItemUse(w, row, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'knockdown' && next.subject === _self._p_options!.player.sourcePath) {
      const row = w.pcActionsAfter.find(row => row.kind === 'knockdown' && row.common.key === next.key)
      check(row, 'selected PC knockdown payload absent')
      _self._p_assertPcAction(row, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepPcKnockdown(w, row, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'death') {
      const pc = w.deathsAfter.find(row => row.key === next.key),
        npc = w.npcDeathAfter?.goal,
        f = pc ?? (npc?.key === next.key ? npc : null)
      check(f, 'selected death payload absent')
      if (pc) _self._p_assertPcDeath(f, w.plan.cells())
      else _self._p_assertNpcDeath(f, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = pc ? _self._p_stepPcDeath(w, f, draft) : _self._p_stepNpcDeath(w, f, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'stun') {
      const f = w.stunsAfter.find(row => row.common.key === next.key)
      check(f, 'selected stun payload absent')
      _self._p_assertStun(f, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result =
          f.actor.deref() === _self._p_scope().options.player
            ? _self._p_stepPcStun(w, f, draft)
            : _self._p_stepNpcStun(w, f, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'fidget') {
      const f = _self._p_findFidget(w.fidgetsAfter, next.key)
      check(f, 'selected fidget payload absent')
      _self._p_assertFidget(f, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result =
          f.actor.deref() === _self._p_options!.player
            ? _self._p_stepPcFidget(w, f, draft)
            : _self._p_stepNpcFidget(w, f, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'damage') {
      let cell: DamageCell | undefined
      for (let i = 0; i < w.damageAfter.length; i++)
        if (w.damageAfter[i]!.common.key === next.key) cell = w.damageAfter[i]
      check(cell, 'selected damage payload absent')
      _self._p_assertDamageCell(cell, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepDamageEffect(w, cell, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'pc-turn') {
      const row = w.pcActionsAfter.find(row => row.kind === 'pc-turn' && row.common.key === next.key)
      check(row, 'selected PC turn payload absent')
      _self._p_assertPcAction(row, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepPcTurn(w, row, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'attack' && next.subject === _self._p_options!.player.sourcePath) {
      const row = w.pcActionsAfter.find(row => row.kind === 'attack' && row.common.key === next.key)
      check(row, 'selected PC attack has no actual payload')
      _self._p_assertPcAction(row, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepPcStrike(w, row, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'knockdown') {
      const f = w.npcKnockdownAfter
      check(f && f.common.key === next.key, 'selected NPC knockdown payload absent')
      _self._p_assertNpcKnockdown(f, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepNpcKnockdown(w, f, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    if (next.lane === 'attack' && next.subject !== _self._p_sourceAttack?.actorId) {
      const row = w.npcAttacksAfter.find(cell => cell.common.key === next.key)
      check(row, 'selected defender has no actual attack payload')
      _self._p_assertNpcAttackCell(row, w.plan.cells())
      const dispatch = w.plan.takeDue(next.eventId),
        result = _self._p_stepNpcAttack(w, row, draft)
      return animationFreeze({
        lane: dispatch.lane,
        subject: dispatch.subject,
        eventId: dispatch.eventId,
        dueNative: dispatch.dueNative,
        continuation: next.continuation,
        result,
      })
    }
    const dispatch = w.plan.takeDue(next.eventId)
    const result =
      dispatch.lane === 'spell'
        ? (check(_self._p_casting, 'selected spell owner expired'),
          stepAuthorityOriginalCastingAnimationSharedEvent(_self._p_casting, draft))
        : dispatch.lane === 'turn'
          ? (check(_self._p_actorAnimation, 'selected turn owner expired'),
            stepAuthorityOriginalActorAnimationSharedEvent(_self._p_actorAnimation, draft))
          : dispatch.lane === 'attack'
            ? (check(
                _self._p_sourceAttack && _self._p_sourceAttack.actor.sourcePath === dispatch.subject,
                'selected Attack owner expired',
              ),
              stepAuthorityOriginalAttackPayload(_self._p_sourceAttack.payload, draft))
            : (() => {
                const run = _self._p_runForSubject(dispatch.subject)
                check(run, 'selected run subject has no actual owner')
                return stepAuthorityOriginalNpcRunSharedEvent(run.queue, draft)
              })()
    return animationFreeze({
      lane: dispatch.lane,
      subject: dispatch.subject,
      eventId: dispatch.eventId,
      dueNative: dispatch.dueNative,
      continuation: next.continuation,
      result,
    })
  })
}

export function _m__p_commitAnimationBoundary(_self: AuthorityOriginalSpellWorld, body: (draft: ScriptTransactionDraft) => void, scriptId: string): void {
  const { options: o } = _self._p_scope(),
    tx = animationPrepareHostDraft.call(o.scripts.engine, body, { scriptId, line: 0 })
  try {
    tx.commit()
  } catch (error) {
    tx.rollback()
    throw error
  }
  tx.flushEffects()
  check(tx.publicationErrors.length === 0, 'animation boundary publication failed')
}

export async function _m_loadPcMotionContent(_self: AuthorityOriginalSpellWorld, capture: ReturnType<typeof captureContentIdentity>): Promise<string> {
  check(
    !_self._p_loadingPcMotion &&
      !_self._p_pcMotionContent &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      _self._p_reads === 0,
    'PC motion content loading requires an unreserved world and occurs once',
  )
  const token = Object.freeze({})
  _self._p_loadingPcMotion = token
  let inputs: AuthorityOriginalPcMotionInputs | undefined,
    reader: OriginalPcMotionContentReader | undefined,
    content: OriginalPcMotionContent | undefined,
    motion: AuthorityOriginalPcMotion | undefined
  try {
    const { options: o, owned } = _self._p_scope(),
      live = () =>
        check(
          _self._p_loadingPcMotion === token &&
            _self._p_options === o &&
            _self._p_owned === owned &&
            !_self._p_preparing &&
            !_self._p_restore &&
            !_self._p_transitioning,
          'world changed during PC motion content loading',
        )
    owned.backend.validate()
    live()
    reader = captureOriginalPcMotionContentReader(capture, o.manager.assetLoader)
    _self._p_pcMotionReader = reader
    inputs = new AuthorityOriginalPcMotionInputs({
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      currentAid: owned.aid,
      social: o.social,
      catalog: o.catalog,
      campaign: o.campaign,
      progression: o.progression,
      ...(o.pcMotion
        ? { run: { profile: 'selected-source-pc16086-empty-flags-run-v1' as const, ownership: o.ownership } }
        : {}),
    })
    live()
    content = await loadOriginalPcMotionContent({
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: owned.aid,
      reader,
      inputs,
      lightContent: o.lightContent,
    })
    live()
    owned.backend.validate()
    live()
    if (o.pcMotion) {
      motion = new AuthorityOriginalPcMotion({
        manager: o.manager,
        maps: o.maps,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        currentAid: owned.aid,
        inputs,
        content,
      })
      if (o.admission instanceof AuthorityEditorSpellAdmissionWorld) bindEditorMotion(o.admission, motion)
      // No callback-bearing review after this install. Motion construction
      // already authenticates the exact source/input/content/Aid tuple.
      _self._p_pcMotionInputs = inputs
      inputs = undefined
      _self._p_pcMotion = motion
      motion = undefined
    }
    let combatModeAvailable = false
    try {
      readOriginalPcAttackArt(content, 0x28000501)
      readOriginalPcAttackArt(content, 0x28000541)
      readOriginalPcUnarmedStandArt(content, 0x28000000)
      combatModeAvailable = true
    } catch (error) {
      if (
        !(error instanceof Error && error.message.includes('PC attack animation or requested frame is unavailable'))
      )
        throw error
    }
    _self._p_pcCombatModeAvailable = combatModeAvailable
    _self._p_pcMotionContent = content
    content = undefined
    return _self._p_pcMotionContent.identity
  } catch (error) {
    // If the final composition fails after Aid bound the genuine content,
    // retire the capsule instead of offering a retry over a poisoned owner.
    if (motion) {
      disposeMotion(motion)
      motion = undefined
      _self.dispose()
    }
    throw error
  } finally {
    try {
      inputs?.dispose()
    } finally {
      reader?.dispose()
      content?.dispose()
      if (_self._p_pcMotionReader === reader) _self._p_pcMotionReader = null
      if (_self._p_loadingPcMotion === token) _self._p_loadingPcMotion = null
    }
  }
}

export function _m_bindNpcMotion(_self: AuthorityOriginalSpellWorld, 
  motion: AuthorityOriginalNpcMotion,
  inputs: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  config?: Readonly<{ profile: 'source-critter-motion-v1' }>,
): void {
  check(
    !_self._p_sourceAttack || _self._p_sourceAttack.actor !== actor,
    'Source Attack owns this actor current-word/common payload',
  )
  check(
    !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      _self._p_reads === 0 &&
      !_self._p_npcEnrollmentClosed &&
      npcSize(_self._p_npcRuns) === 0,
    'startup quiescent movement enrollment required',
  )
  if (config !== undefined)
    check(
      config &&
        typeof config === 'object' &&
        !types.isProxy(config) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(config)) &&
        Reflect.ownKeys(config).length === 1 &&
        Object.getOwnPropertyDescriptor(config, 'profile')?.value === 'source-critter-motion-v1' &&
        Object.hasOwn(Object.getOwnPropertyDescriptor(config, 'profile')!, 'value'),
      'exact generic movement enrollment DATA required',
    )
  const mode = config ? 'cohort' : 'legacy',
    rows = _self._p_npcRows()
  check(
    (_self._p_npcMovementMode === null || _self._p_npcMovementMode === mode) &&
      rows.length < 128 &&
      (mode === 'cohort' || rows.length === 0) &&
      !_self._p_npcRow(actor) &&
      !_self._p_actorRotationEnrollments.has(actor.sourcePath),
    'duplicate, conflicting or mixed movement enrollment',
  )
  for (let i = 0; i < rows.length; i++)
    check(
      rows[i]!.actor !== actor && rows[i]!.actor.sourcePath !== actor.sourcePath && rows[i]!.motion !== motion,
      'movement owner/allocation already enrolled',
    )
  const { options: o, owned } = _self._p_scope()
  owned.backend.validate()
  assertAuthorityOriginalNpcMotionBindings(motion, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    inputs,
  })
  pairNpcInputs.call(inputs, o.manager, o.map, o.player, actor, o.scripts, o.resources)
  const row: NpcMotionOwner = animationFreeze({ actor, motion, inputs, run: null })
  _self._p_npcMotions = npcChanged(_self._p_npcMotions, actor, row)
  _self._p_npcMovementMode = mode
  try {
    bindNpcAid(owned.aid, motion, actor, o.references)
    if (o.admission instanceof AuthorityEditorSpellAdmissionWorld) bindNpcEditor(o.admission, motion, actor)
  } catch (error) {
    _self.dispose()
    throw error
  }
}

export function _m_enrollActorAnimationRotation(_self: AuthorityOriginalSpellWorld, 
  actor: AuthorityEntity,
  inputs: AuthorityOriginalNpcMotionInputs,
  content: OriginalNpcMotionContent,
): void {
  check(
    !_self._p_sourceAttack || _self._p_sourceAttack.actor !== actor,
    'Source Attack owns this actor current-word/common payload',
  )
  check(
    !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      !_self._p_enrollingActor &&
      _self._p_reads === 0,
    'quiescent actor animation enrollment required',
  )
  const { options: o, owned } = _self._p_scope(),
    id = actor.sourcePath
  check(
    typeof id === 'string' &&
      id.length > 0 &&
      !_self._p_actorRotationEnrollments.has(id) &&
      actor !== o.player &&
      !_self._p_npcRow(actor),
    'exclusive actor current-word provider required',
  )
  check(
    o.realtime === true && o.admission instanceof AuthorityEditorSpellAdmissionWorld && _self._p_casting && o.pcMotion,
    'genuine realtime Source Editor/Casting profile required',
  )
  pairNpcInputs.call(inputs, o.manager, o.map, o.player, actor, o.scripts, o.resources)
  assertOriginalNpcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor,
    scripts: o.scripts,
    catalog: o.catalog,
  })
  const facts = readAuthorityOriginalEditorSpeechFacing(o.admission, actor, o.player),
    offset = actor.base.offset
  check(
    facts.speakerType === 16 &&
      offset &&
      Number.isInteger(offset.x) &&
      Number.isInteger(offset.y) &&
      Math.abs(offset.x) <= 0x7fffffff &&
      Math.abs(offset.y) <= 0x7fffffff,
    'native NPC word/offset required',
  )
  assertOriginalNpcMotionRotationWord(content, facts.speakerWord)
  const row = {
    kind: 'motion' as const,
    actor,
    inputs,
    content,
    initialCurrentAid: facts.speakerWord,
    screenOffset: Object.freeze([offset.x, offset.y]) as readonly [number, number],
  }
  _self._p_actorRotationEnrollments.set(id, row)
  _self._p_enrollingActor = id
  if (!_self._p_actorAnimation) {
    _self._p_actorAnimation = new AuthorityOriginalActorAnimation(_self)
    if (_self._p_animation) {
      _self._p_actorAnimationGrant = {}
      bindAuthorityOriginalActorAnimationSharedScheduler(_self._p_actorAnimation, _self._p_actorAnimationGrant)
    }
  }
  try {
    _self._p_actorAnimation.enroll(id)
    bindAuthorityOriginalCurrentAidActorAnimation(owned.aid, _self._p_actorAnimation, actor, o.references)
    bindAuthorityOriginalEditorActorAnimation(o.admission, _self._p_actorAnimation, actor)
  } catch (error) {
    _self._p_enrollingActor = null
    _self.dispose()
    throw error
  } finally {
    _self._p_enrollingActor = null
  }
}

export function _m_enrollNativeTargetRotation(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, content: OriginalNativeNpcArtContent): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      _self._p_animation &&
      _self._p_casting &&
      !_self._p_actorAnimation &&
      !_self._p_actorRotationEnrollments.size &&
      !_self._p_animationWork &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_enrollingActor,
    'cold exclusive Native target rotation enrollment required',
  )
  animationApply(attackNativeMetadata, _self, [native])
  const selected = _self.sourceAttackTargetInputMetadata(pair.inputs, o.target)
  assertOriginalNativeNpcArtActor(content, {
    manager: o.manager,
    map: o.map,
    actor: o.target,
    metadata: selected.metadata,
  })
  const facts = withAuthorityOriginalSourceAttackInputs(
      pair.inputs,
      undefined,
      read => {
        check(
          read.target() === o.target && read.intField(o.target, 0x14f) === 16,
          'actual declared NPC defender required',
        )
        return { word: read.intField(o.target, 1) >>> 0, location: read.location(o.target) }
      },
      o.target,
    ),
    offset = o.target.base.offset
  check(
    offset && Number.isInteger(offset.x) && Number.isInteger(offset.y) && facts.word === content.sourceAid,
    'actual defender current word/offset required',
  )
  const row = {
    kind: 'native-impact' as const,
    actor: o.target,
    inputs: pair.inputs,
    metadata: selected.metadata,
    content,
    initialCurrentAid: facts.word,
    screenOffset: animationFreeze([offset.x, offset.y]) as readonly [number, number],
  }
  _self._p_actorRotationEnrollments.set(o.target.sourcePath, row)
  _self._p_enrollingActor = o.target.sourcePath
  try {
    _self._p_actorAnimation = new AuthorityOriginalActorAnimation(_self)
    _self._p_actorAnimationGrant = {}
    bindAuthorityOriginalActorAnimationSharedScheduler(_self._p_actorAnimation, _self._p_actorAnimationGrant)
    _self._p_actorAnimation.enroll(o.target.sourcePath)
    bindAuthorityOriginalCurrentAidActorAnimation(owned.aid, _self._p_actorAnimation, o.target, o.references)
  } catch (error) {
    _self._p_enrollingActor = null
    _self.dispose()
    throw error
  } finally {
    _self._p_enrollingActor = null
  }
}

export function _m_enrollSourceNpcBody(_self: AuthorityOriginalSpellWorld, server: AuthorityServer, actor: AuthorityEntity, content: OriginalNativeNpcArtContent): void {
  const b = readAuthoritySourceNpcBodyOwners(server, _self, actor),
    { options: o, owned } = _self._p_scope()
  check(
    b.content === content &&
      b.manager === o.manager &&
      b.map === o.map &&
      b.player === o.player &&
      b.scripts === o.scripts &&
      b.resources === o.resources &&
      b.references === o.references &&
      b.casting === _self._p_casting &&
      b.pool === owned.pool,
    'actual Source NPC body World tuple required',
  )
  check(
    !_self._p_sourceAttack &&
      _self._p_animation &&
      _self._p_casting &&
      o.pcMotion &&
      o.realtime === true &&
      !_self._p_animationWork &&
      !_self._p_restore &&
      !_self._p_preparing &&
      !_self._p_enrollingActor &&
      !_self._p_npcRow(actor) &&
      !_self._p_actorRotationEnrollments.has(actor.sourcePath),
    'cold exclusive Source NPC body enrollment required',
  )
  assertOriginalNativeNpcArtActor(content, { manager: o.manager, map: o.map, actor, metadata: b.metadata })
  check(
    readAuthorityResourceActor(o.resources, actor).life === 'conscious' &&
      (readOriginalSourceActorState(o.resources, actor).objectFlags & 1) === 0,
    'initial live conscious Source NPC body required',
  )
  const offset = actor.base.offset
  check(
    actor !== o.player && offset && Number.isInteger(offset.x) && Number.isInteger(offset.y),
    'actual initial NPC offset required',
  )
  _self._p_actorRotationEnrollments.set(actor.sourcePath, {
    kind: 'source-defender',
    actor,
    content,
    metadata: b.metadata,
    server: new WeakRef(server),
    initialCurrentAid: content.sourceAid,
    screenOffset: animationFreeze([offset.x, offset.y]),
  })
  _self._p_enrollingActor = actor.sourcePath
  try {
    if (!_self._p_actorAnimation) {
      _self._p_actorAnimation = new AuthorityOriginalActorAnimation(_self)
      _self._p_actorAnimationGrant = {}
      bindAuthorityOriginalActorAnimationSharedScheduler(_self._p_actorAnimation, _self._p_actorAnimationGrant)
    }
    _self._p_actorAnimation.enroll(actor.sourcePath)
    bindAuthorityOriginalCurrentAidActorAnimation(owned.aid, _self._p_actorAnimation, actor, o.references)
  } catch (error) {
    _self.dispose()
    throw error
  } finally {
    _self._p_enrollingActor = null
  }
}

export function _m_setSourceNpcScriptRotation(_self: AuthorityOriginalSpellWorld, actorId: string, requested: number, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(
    _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'SCR133 legacy replication requires its separate native transport owner',
  )
  const row = _self._p_actorRotationEnrollments.get(actorId),
    owner = _self._p_actorAnimation
  check(
    row?.kind === 'source-defender' && owner && !_self._p_sourceNpcScriptRotation,
    'SCR133 requires its actual independent NPC word owner',
  )
  _self.reviewActorAnimationActor(owner, actorId, draft)
  const actor = row.actor,
    state = readOriginalSourceActorState(o.resources, actor, draft)
  if (state.objectFlags & 1) return // 43EB30's destroyed-object gate.
  const before = owner.readWord(actor, draft)
  check(before !== null, 'actual NPC script word required')
  const grant = animationFreeze({}),
    word = originalNpcScriptRotation(before, requested)
  _self._p_sourceNpcScriptRotation = animationFreeze({ grant, owner, actor, word, draft })
  try {
    stageAuthorityOriginalActorScriptRotation(owner, _self, grant, draft)
  } finally {
    _self._p_sourceNpcScriptRotation = null
  }
}

export function _m_readSourceNpcScriptRotationClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
) {
  const c = _self._p_sourceNpcScriptRotation,
    { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(
    c &&
      c.owner === owner &&
      c.grant === grant &&
      c.draft === draft &&
      _self._p_actorAnimation === owner &&
      _self._p_actorRotationEnrollments.get(c.actor.sourcePath)?.kind === 'source-defender',
    'actual active NPC script rotation claim required',
  )
  return c
}

export function _m_readNpcCriticalTurnClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) {
  const c = _self._p_npcCriticalTurnInterrupt,
    request = _self._p_npcCriticalRequest
  check(
    c &&
      request &&
      c.owner === owner &&
      c.grant === grant &&
      c.draft === draft &&
      c.work === request.work &&
      c.actor === request.actor &&
      request.draft === draft &&
      _self._p_actorAnimation === owner &&
      _self._p_pcStrikeDamage?.context === request.context,
    'actual active PC critical turn grant required',
  )
  c.validate()
  return animationFreeze({ actor: c.actor, key: c.key, priority: c.priority })
}

export function _m_acceptsNpcCriticalTurnRead(_self: AuthorityOriginalSpellWorld, 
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
    'actual critical-turn Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorCriticalTurnRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m_enrollFollowerRotation(_self: AuthorityOriginalSpellWorld, server: AuthorityServer, owner: AuthorityOriginalFollowerAi, id: string): void {
  const { options: o } = _self._p_scope()
  check(
    o.realtime === true &&
      o.pcMotion?.profile === 'selected-source-pc16086-private-walk-v1' &&
      _self._p_animation &&
      _self._p_casting &&
      !_self._p_sourceAttack &&
      !_self._p_actorRotationEnrollments.has(id) &&
      [..._self._p_actorRotationEnrollments.values()].every(row => row.kind === 'source-defender') &&
      npcSize(_self._p_npcMotions) === 0 &&
      !_self._p_animationWork &&
      !_self._p_restore &&
      !_self._p_transitioning,
    'cold noncombat Source follower turn enrollment required',
  )
  const reading = readAuthorityOriginalFollowerTurnActor(owner, _self, id)
  check(
    reading.server === server &&
      reading.actor.map === o.map &&
      reading.actor.base.prototype === 17256 &&
      reading.word === reading.content.sourceAid &&
      reading.facts.canTurn,
    'actual initial healthy Sogg standing pose required',
  )
  _self._p_actorRotationEnrollments.set(id, {
    kind: 'follower',
    owner,
    server: new WeakRef(server),
    actor: reading.actor,
    metadata: reading.metadata,
    content: reading.content,
    initialCurrentAid: reading.word,
    screenOffset: reading.offset,
  })
  _self._p_enrollingActor = id
  try {
    if (!_self._p_actorAnimation) {
      _self._p_actorAnimation = new AuthorityOriginalActorAnimation(_self)
      _self._p_actorAnimationGrant = {}
      bindAuthorityOriginalActorAnimationSharedScheduler(_self._p_actorAnimation, _self._p_actorAnimationGrant)
    }
    _self._p_actorAnimation.enroll(id)
  } catch (error) {
    _self.dispose()
    throw error
  } finally {
    _self._p_enrollingActor = null
  }
}

export function _m_assertFollowerSpeechSpellAbsent(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
  definition: 58,
  draft: ScriptTransactionDraft,
): void {
  const row = _self._p_actorRotationEnrollments.get(id)
  check(row?.kind === 'follower' && row.owner === owner, 'actual follower speech actor required')
  const { options: o, owned } = _self._p_scope()
  check(_self._p_casting, 'actual follower speech casting owner required')
  animationApply(AuthorityOriginalSpellCasting.prototype.assertDialogueSpellAbsent, _self._p_casting, [
    owned.backend,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      references: o.references,
      resources: o.resources,
    },
    definition,
    draft,
  ])
}

export function _m_readFollowerTurnSeed(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  id: string,
  draft: ScriptTransactionDraft,
): number | null {
  check(owner === _self._p_actorAnimation, 'actual follower queue owner required')
  const row = _self._p_actorRotationEnrollments.get(id)
  if (row?.kind !== 'follower') return null
  const reading = readAuthorityOriginalFollowerTurnActor(row.owner, _self, id, draft)
  check(reading.facts.canTurn, 'follower turn request requires its available idle pose')
  return reading.word
}

export function _m_prepareFollowerTurnPoses(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  draft: ScriptTransactionDraft,
): readonly PreparedScriptParticipant[] {
  check(
    owner === _self._p_actorAnimation && !_self._p_followerTurnPoseClaim,
    'actual nonreentrant follower queue pose owner required',
  )
  const words = owner.readFinalizedPoseWords(draft)
  const prepared: PreparedScriptParticipant[] = []
  try {
    for (const word of words) {
      const row = _self._p_actorRotationEnrollments.get(word.actorId)
      if (row?.kind === 'follower') {
        _self._p_followerTurnPoseClaim = Object.freeze({
          owner: row.owner,
          id: word.actorId,
          word: word.currentAid,
          draft,
        })
        try {
          const pose = prepareAuthorityOriginalFollowerTurnPose(row.owner, _self, word.actorId, word.currentAid, draft)
          if (pose) prepared.push(pose)
        } finally {
          _self._p_followerTurnPoseClaim = null
        }
      }
    }
    return Object.freeze(prepared)
  } catch (error) {
    for (const row of prepared.reverse()) row.discard?.()
    throw error
  }
}

export function _m_assertFollowerTurnPoseClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
  word: number,
  draft: ScriptTransactionDraft,
): void {
  const c = _self._p_followerTurnPoseClaim
  check(
    c &&
      c.owner === owner &&
      c.id === id &&
      c.word === word &&
      c.draft === draft &&
      _self._p_animationWork?.phase === 'preparing' &&
      _self._p_animationWork.draft.deref() === draft,
    'actual shared queued-turn pose tape required',
  )
}

export function _m__p_nativeRotationRoster(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): void {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair && pair.native === native, 'actual Native rotation roster required')
  for (const [id, row] of _self._p_actorRotationEnrollments)
    check(
      row.kind === 'native-impact' &&
        row.actor === o.target &&
        id === o.target.sourcePath &&
        row.inputs === pair.inputs &&
        _self._p_actorAnimation,
      'Native world has a competing actor rotation writer',
    )
  check(_self._p_actorRotationEnrollments.size <= 1, 'one separately declared defender rotation owner required')
}

export function _m_assertNativeTargetRotationPlanning(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && _self._p_actorAnimation === owner && owned.aid === aid && actor === o.target,
    'actual Native defender artwork planning tuple required',
  )
  _self._p_nativeRotationRoster(native)
  const rows = [..._self._p_actorRotationEnrollments.values()]
  check(
    rows.length === 1 &&
      rows[0]!.kind === 'native-impact' &&
      rows[0]!.actor === actor &&
      rows[0]!.inputs === pair.inputs,
    'actual sole defender word role required',
  )
}

export function _m_assertPcRotationPlanning(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  aid: AuthorityOriginalCurrentAid,
  actors: readonly AuthorityEntity[],
): void {
  const { owned } = _self._p_scope()
  _self._p_pcCombatOwners()
  const observed = [..._self._p_actorRotationEnrollments.values()].filter(row => row.kind !== 'follower')
  check(
    !_self._p_sourceAttack &&
      _self._p_actorAnimation === owner &&
      owned.aid === aid &&
      _self._p_npcRows().length === 0 &&
      actors.length === observed.length,
    'actual independent PC artwork roster required',
  )
  for (const row of observed)
    check(
      row.kind !== 'native-impact' && actors.includes(row.actor),
      'PC artwork roster contains a foreign enrollment',
    )
}

export function _m_assertPcLocationSceneryGoalPolicy(_self: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  const { options: o, owned } = _self._p_scope()
  _self._p_pcCombatOwners()
  check(
    !_self._p_sourceAttack && _self._p_pcCombatServer?.deref() === server && _self._p_npcRows().length === 0 && _self._p_casting,
    'actual independent PC Scenery World required',
  )
  for (const row of _self._p_actorRotationEnrollments.values())
    check(row.kind !== 'native-impact', 'PC Scenery writer roster changed')
  assertAuthoritySourceSceneryEffectTargetsExcluded(owned.pool, o.map, {
    profile: 'selected-source-salve-current-words-v1',
    maps: o.maps,
    currentAid: owned.aid,
    resources: o.resources,
    scripts: o.scripts,
    lights: o.overlayLights,
  })
  castingGoalPolicy(_self._p_casting, owned.backend)
}

export function _m_bindActorAnimationSourceServer(_self: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  check(
    _self._p_actorAnimation && !_self._p_actorAnimationServer && !_self._p_preparing && !_self._p_restore && !_self._p_transitioning,
    'unbound genuine actor animation owner required',
  )
  const read = (require('../AuthorityServer') as typeof import('../AuthorityServer'))
      .readAuthorityOriginalSpeechFacingOwners,
    o = read(server)
  check(o.world === _self, 'foreign actor animation Source Server')
  _self._p_actorAnimationServer = new WeakRef(server)
  _self._p_actorAnimationServerRead = read
  for (const id of _self._p_actorRotationEnrollments.keys()) _self.reviewActorAnimationActor(_self._p_actorAnimation, id)
}

export function _m_readActorAnimationOwners(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalActorAnimation) {
  const { options: o, owned } = _self._p_scope()
  check(owner === _self._p_actorAnimation && _self._p_casting, 'foreign actor animation owner')
  return Object.freeze({
    manager: o.manager,
    maps: o.maps,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    currentAid: owned.aid,
    lights: o.overlayLights,
    casting: _self._p_casting,
    legacyNetworkFlags: _self._p_attackRangedEnvironment.multiplayerFlags,
  })
}
