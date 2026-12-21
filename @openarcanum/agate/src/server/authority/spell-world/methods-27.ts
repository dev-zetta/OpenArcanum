import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalPcCorpse from '../AuthorityOriginalPcCorpse'
import type AuthorityOriginalNpcCorpse from '../AuthorityOriginalNpcCorpse'
import {
  readAuthorityResourceOriginalNpcDeath,
} from '../AuthorityResources'
import {
  createOriginalNpcReactionState,
} from '../OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  createOriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import {
  readAuthorityRuntimeReferenceCandidateSelectedMember,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalAttackPayload, {
  prepareAuthorityOriginalAttackRegistration,
  assertAuthorityOriginalAttackPayloadCanDispose,
  disposeAuthorityOriginalAttackPayload,
} from '../AuthorityOriginalAttackPayload'
import {
  assertAuthorityOriginalAttackNativeCanDispose,
  disposeAuthorityOriginalAttackNative,
} from '../AuthorityOriginalAttackNative'

import {
  disposeOriginalPickupCounter,
} from '../OriginalPickupCounter'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import AuthorityOriginalNpcAgenda from '../AuthorityOriginalNpcAgenda'
import {
  type AuthorityOriginalNpcEquipmentOwnershipRestore,
} from '../AuthorityOriginalNpcEquipment'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
} from '../AuthorityOriginalNpcScriptMovement'
import {
  type OriginalSocialNpcEquipmentRestore,
} from '../OriginalConversationState'
import type {
  Transaction,
} from '../AuthorityTypes'
import {
  assertAuthorityOriginalNpcMotionInputsCanDispose,
} from '../AuthorityOriginalNpcMotionInputs'
import type Entity from '../../../shared/entity/Entity'
import Manager, {
  disposeManagerSpatialAllocation,
  captureManagerPlanningAllocationFromLease,
  readManagerNativeRegistration,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningMap,
  recordAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  readOriginalAnimationSchedulerClock,
  readOriginalAnimationSchedulerCells,
  disposeOriginalAnimationScheduler,
} from '../OriginalAnimationScheduler'
import {
  disposeAuthorityOriginalPcMotion as disposeMotion,
  prepareAuthorityOriginalPcMotionRegistration as prepareMotionRegistration,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type {
  StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  assertAuthorityRuntimeReferenceRegistrationUniverse,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
} from '../AuthorityRuntimeReferences'
import {
  type PreparedRuntimeReferences,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from '../AuthorityRuntimeReferences'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  prepareAuthorityOriginalSourceRegistration,
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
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
  NpcOwnerMap,
  animationApply,
  animationFreeze,
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  budgetDispose,
  check,
  disposeNpcMotion,
  normalAsync,
  normalBaseFlagNames,
  normalData,
  normalDiscardPromise,
  normalFreeze,
  normalHasOwn,
  normalOwn,
  normalPerformMapInvocation,
  normalPromise,
  normalProxy,
  normalReadMapInvocation,
  normalSame,
  npcAppend,
  npcBindingGroup,
  npcCaptureErrorAppend,
  npcCaptureErrors,
  npcCaptureSetSize,
  npcClear,
  npcOwnerEach,
  npcOwnerGet,
  npcRunKeys,
  npcRunOptions,
  npcSize,
  prepareNpcInputRegistration,
  prepareNpcRegistration,
  type AnimationRegistration,
  type AnimationWork,
  type AuthorityOriginalNpcRouteBindings,
  type AuthorityOriginalSourceRegistrationOperation,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSpellWorldRegistrationContext,
  type DamageCell,
  type DeathCell,
  type FidgetCell,
  type Key,
  type NormalRegistrationFrame,
  type NormalRegistrationPrefix,
  type NpcAttackSubmission,
  type NpcMotionOwner,
  type NpcRun,
  type Operation,
  type PreparedAuthorityOriginalSpellWorld,
  type Restore,
} from './support'
import {
  npcMovementDisposeCheck,
  projectileAllocationLease,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_bloodRegistrationWork(_self: AuthorityOriginalSpellWorld, generation: AuthorityOriginalSourceRestoreGeneration): AnimationWork | null {
  const r = animationApply(animationWeakGet, _self._p_animationRegistrations, [generation]) as
      | AnimationRegistration
      | undefined,
    w = r?.work
  if (!w) return null
  const corpse = _self._p_restore?.generation === generation ? _self._p_restore.corpseLifecycle : undefined
  if (corpse) {
    corpse.destroyed()
    const { options: o } = _self._p_scope(),
      death = w.npcDeathBefore,
      after = w.npcDeathAfter,
      focus = _self._p_npcFocusCompletions.get(w) ?? []
    let approved = death,
      focusChain = true
    for (const completion of focus) {
      if (completion.before !== approved) focusChain = false
      approved = completion.after
    }
    const unchangedDeath =
        death &&
        after &&
        focusChain &&
        after === approved &&
        after.actorId === death.actorId &&
        after.killerId === death.killerId &&
        after.result === death.result &&
        after.goal === death.goal &&
        after.corpseApplied === death.corpseApplied,
      actualNpc =
        corpse.actor !== o.player &&
        corpse.actor === o.target &&
        _self._p_sourceAttack &&
        death &&
        (w.phase === 'applied' || w.phase === 'published' ? after : death) === _self._p_npcDeath &&
        unchangedDeath &&
        death.actorId === o.target.sourcePath &&
        death.corpseApplied &&
        death.goal &&
        !death.goal.state.active &&
        !death.goal.state.process &&
        death.result.outcome === 'completed' &&
        readAuthorityResourceOriginalNpcDeath(o.resources, o.target)?.result === death.result
    // The lifecycle above is supplied only by the actual finalizing PC/NPC
    // corpse owner in this registration. NPC loot can create a junk pile;
    // preserve its real completed death and every existing native payload.
    // The only permitted metadata changes are the exact private chain from
    // authenticated focus dispatch/discard callbacks in this same Work.
    const unchangedPayloads =
      (corpse.actor === o.player || actualNpc) &&
      w.bloodAfter === w.bloodBefore &&
      !w.bloodMotions.length &&
      !w.newBlood.length &&
      w.projectileStatesAfter === w.projectileStatesBefore &&
      w.damageAfter === w.damageBefore &&
      w.npcAttacksAfter === w.npcAttacksBefore &&
      w.deathsAfter === w.deathsBefore &&
      w.stunsAfter === w.stunsBefore &&
      w.fidgetsAfter === w.fidgetsBefore &&
      w.pcActionsAfter === w.pcActionsBefore &&
      w.portalsAfter === w.portalsBefore &&
      w.combatAfter === w.combatBefore &&
      w.npcMemoryAfter === w.npcMemoryBefore &&
      w.npcReactionAfter === w.npcReactionBefore &&
      w.npcExperienceAfter === w.npcExperienceBefore &&
      w.adapters.spell === null &&
      w.adapters.turn === null &&
      w.adapters.attack === null &&
      npcSize(w.adapters.run) === 0 &&
      !w.projectileSubmissions.length &&
      !w.npcAttackSubmissions.length &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcDeathPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length)
    if (!unchangedPayloads)
      check(
        false,
        'corpse registration requires its unchanged native payloads: ' +
          JSON.stringify({
            controlled: corpse.actor === o.player,
            declared: corpse.actor === o.target,
            actualNpc: !!actualNpc,
            committedNpc: death === _self._p_npcDeath,
            npcUnchanged: !!unchangedDeath,
            npcFocusCompletions: focus.length,
            npcComplete: !!death?.corpseApplied,
            npcInactive: !!death?.goal && !death.goal.state.active && !death.goal.state.process,
            blood: w.bloodAfter === w.bloodBefore,
            bloodMotions: w.bloodMotions.length,
            newBlood: w.newBlood.length,
            projectiles: w.projectileStatesAfter === w.projectileStatesBefore,
            damage: w.damageAfter === w.damageBefore,
            npcAttacks: w.npcAttacksAfter === w.npcAttacksBefore,
            deaths: w.deathsAfter === w.deathsBefore,
            stuns: w.stunsAfter === w.stunsBefore,
            fidgets: w.fidgetsAfter === w.fidgetsBefore,
            itemUses: w.pcActionsAfter === w.pcActionsBefore,
            portals: w.portalsAfter === w.portalsBefore,
            combat: w.combatAfter === w.combatBefore,
            memory: w.npcMemoryAfter === w.npcMemoryBefore,
            reaction: w.npcReactionAfter === w.npcReactionBefore,
            experience: w.npcExperienceAfter === w.npcExperienceBefore,
            spellAdapter: !!w.adapters.spell,
            turnAdapter: !!w.adapters.turn,
            attackAdapter: !!w.adapters.attack,
            runAdapters: npcSize(w.adapters.run),
            projectileSubmissions: w.projectileSubmissions.length,
            npcAttackSubmissions: w.npcAttackSubmissions.length,
            attackPresentation: !!w.attackPresentation,
            pcPresentations:
              w.pcAttackPresentation.length +
              w.pcFidgetPresentation.length +
              w.pcCombatExitPresentation.length +
              w.pcDeathPresentation.length +
              (w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
          }),
      )
    const cells = w.receipt?.cells ?? w.plan.cells()
    check(
      cells.length === w.beforeCells.length &&
        w.beforeCells.every(before =>
          cells.some(
            c =>
              c.key === before.key &&
              c.lane === before.lane &&
              c.subject === before.subject &&
              c.slot === before.slot &&
              c.generation === before.generation &&
              c.allocationSerial === before.allocationSerial,
          ),
        ),
      'corpse registration changed an existing common allocation',
    )
    return w
  }
  const origin = w.deathBloodOrigin,
    pcDeathJoin =
      !!origin &&
      !!origin.common &&
      w.deathsBefore.includes(origin) &&
      origin.state.active &&
      origin.state.currentState === 6 &&
      origin.state.process?.phase === 'callback' &&
      w.before.inFlight?.slot === origin.common.slot &&
      w.before.inFlight.generation === origin.common.generation &&
      w.before.inFlight.allocationSerial === origin.common.allocationSerial &&
      w.deathsAfter.length === w.deathsBefore.length &&
      w.deathsBefore.every((before, index) => {
        const after = w.deathsAfter[index]
        return before === origin
          ? after?.common === before.common &&
              after.stamp === before.stamp &&
              after.data === before.data &&
              after.state.active &&
              after.state.currentState === 6 &&
              after.state.process?.phase === 'control'
          : after === before
      })
  const npcBefore = w.npcDeathBefore,
    npcAfter = w.npcDeathAfter,
    npcDeathJoin =
      !!origin &&
      !!origin.common &&
      npcBefore?.goal === origin &&
      origin.state.active &&
      origin.state.currentState === 6 &&
      origin.state.process?.phase === 'callback' &&
      w.before.inFlight?.slot === origin.common.slot &&
      w.before.inFlight.generation === origin.common.generation &&
      w.before.inFlight.allocationSerial === origin.common.allocationSerial &&
      npcAfter?.actorId === npcBefore.actorId &&
      npcAfter.result === npcBefore.result &&
      npcAfter.corpseApplied === npcBefore.corpseApplied &&
      npcAfter.focusRequests === npcBefore.focusRequests &&
      npcAfter.goal?.common === origin.common &&
      npcAfter.goal.stamp === origin.stamp &&
      npcAfter.goal.data === origin.data &&
      npcAfter.goal.state.active &&
      npcAfter.goal.state.currentState === 6 &&
      npcAfter.goal.state.process?.phase === 'control',
    deathJoin = pcDeathJoin || npcDeathJoin
  check(origin === null || deathJoin, 'blood registration requires its actual selected death42FED0 callback')
  const admitted = w.bloodAfter.slice(w.bloodBefore.length)
  check(
    admitted.length > 0 &&
      w.bloodBefore.every((b, i) => w.bloodAfter[i] === b) &&
      (w.phase === 'published' ||
        w.undoneRevision !== null ||
        (admitted.length === w.newBlood.length && admitted.every((b, i) => w.newBlood[i] === b))) &&
      w.bloodMotions.length === 0 &&
      [...w.bloodStatesBefore].every(([b, state]) => w.bloodStatesAfter.get(b) === state) &&
      [...w.bloodStatesAfter].every(
        ([b, state]) => w.bloodStatesBefore.has(b) || (admitted.includes(b) && state.goal === b.initialState),
      ) &&
      w.adapters.spell === null &&
      w.adapters.turn === null &&
      w.adapters.attack === null &&
      npcSize(w.adapters.run) === 0 &&
      !w.projectileSubmissions.length &&
      !w.npcAttackSubmissions.length &&
      w.projectileStatesAfter === w.projectileStatesBefore &&
      w.damageAfter === w.damageBefore &&
      w.npcAttacksAfter === w.npcAttacksBefore &&
      (w.npcDeathAfter === w.npcDeathBefore || npcDeathJoin) &&
      (w.deathsAfter === w.deathsBefore || pcDeathJoin) &&
      w.stunsAfter === w.stunsBefore &&
      w.fidgetsAfter === w.fidgetsBefore &&
      w.pcActionsAfter === w.pcActionsBefore &&
      w.portalsAfter === w.portalsBefore &&
      w.combatAfter === w.combatBefore &&
      w.npcMemoryAfter === w.npcMemoryBefore &&
      w.npcReactionAfter === w.npcReactionBefore &&
      w.npcExperienceAfter === w.npcExperienceBefore &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcDeathPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length),
    'Native registration only admits the actual blood constructor common prefix',
  )
  const cells = w.receipt?.cells ?? w.plan.cells()
  check(
    cells.length === w.beforeCells.length + admitted.length &&
      w.beforeCells.every(before =>
        cells.some(
          c =>
            c.key === before.key &&
            c.lane === before.lane &&
            c.subject === before.subject &&
            c.slot === before.slot &&
            c.generation === before.generation &&
            c.allocationSerial === before.allocationSerial,
        ),
      ),
    'blood constructor changed an existing common allocation',
  )
  if (w.undoneRevision !== null)
    check(
      w.undoneRevision === _self._p_animationRevision &&
        _self._p_blood === w.bloodBefore &&
        _self._p_bloodStates === w.bloodStatesBefore,
      'actual rewound blood constructor required',
    )
  else for (const blood of admitted) _self._p_assertBloodCell(blood, cells, w)
  return w
}

export function _m_readNativeRegistration(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const w = _self._p_restore,
    pair = _self._p_sourceAttack
  check(
    w && w.generation === generation && pair?.payload === payload && !_self._p_projectileRegistration,
    'actual Native Source registration required',
  )
  const animation = _self._p_bloodRegistrationWork(generation)
  check(
    !_self._p_animationWork || _self._p_animationWork === animation,
    'actual quiescent or blood-constructor Native registration required',
  )
  const source = readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase)
  check(source.mode === 'registration', 'native operand renewal requires same-epoch registration')
  return source
}

export function _m__p_prepareNativeRegistration(_self: AuthorityOriginalSpellWorld, work: Restore): PreparedAuthorityOriginalSourceBinding | undefined {
  const pair = _self._p_sourceAttack
  if (!pair || _self._p_projectileRegistration) return undefined // Firing has its own exact collecting registration owner.
  const generation = work.generation!,
    source = _self.readNativeRegistration(pair.payload, generation, 'before'),
    o = _self._p_scope().options,
    npcAttacks = _self._p_npcAttackCells,
    deaths = _self._p_deaths,
    npcDeath = _self._p_npcDeath,
    fidgets = _self._p_fidgets,
    itemUses = _self._p_pcActions,
    damage = _self._p_damageCells,
    projectiles = _self._p_projectiles,
    epoch = _self._p_animationEpoch,
    revision = _self._p_animationRevision,
    bloodWork = _self._p_bloodRegistrationWork(generation),
    cells = bloodWork?.beforeCells ?? readOriginalAnimationSchedulerCells(_self._p_animation!),
    payload = prepareAuthorityOriginalAttackRegistration(pair.payload, generation)
  const rows: {
    goal: FidgetCell | DeathCell | DamageCell | NpcAttackSubmission['pins'][number]
    actor: AuthorityEntity
    lease: ReturnType<Manager['captureEntityAllocation']>
    before: { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> } | undefined
    after: { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> } | undefined
  }[] = []
  const actors = () => {
    if (npcDeath?.goal) _self._p_assertNpcDeath(npcDeath.goal, cells)
    for (const row of deaths) _self._p_assertPcDeath(row, cells)
    for (const row of itemUses) _self._p_assertPcAction(row, cells)
    for (const row of npcAttacks) _self._p_assertNpcAttackCell(row, cells)
    for (const f of fidgets) _self._p_assertFidget(f, cells)
    for (const d of damage) _self._p_assertDamageCell(d, cells)
    for (const p of projectiles) _self._p_assertCommittedProjectile(p, cells)
  }
  try {
    actors()
    for (const goal of [
      ...deaths,
      ...(npcDeath?.goal ? [npcDeath.goal] : []),
      ...fidgets,
      ...damage,
      ...itemUses.flatMap(row => row.pins),
      ...npcAttacks.flatMap(row => row.pins),
    ]) {
      const actor = goal.actor.deref()
      check(actor, 'retained native animation actor expired')
      const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
        source.allocations,
        o.references,
        o.manager,
        source.registry,
        actor,
        'before',
        source.registration,
      )
      check(
        selected?.actor === actor && selected.row.active,
        'retained native actor is absent from actual registration',
      )
      npcAppend(rows, {
        goal,
        actor,
        lease: animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
          Manager['captureEntityAllocation']
        >,
        before: animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [
          goal.stamp,
        ]) as (typeof rows)[number]['before'],
        after: undefined,
      })
    }
  } catch (error) {
    payload.discard()
    throw error
  }
  let applied = false,
    undone = false,
    terminal = false
  const close = (phase: AuthorityOriginalSourceRestorePhase) => {
    check(
      !terminal &&
        _self._p_sourceAttack === pair &&
        _self._p_npcDeath ===
          (bloodWork && (bloodWork.phase === 'applied' || bloodWork.phase === 'published')
            ? bloodWork.npcDeathAfter
            : npcDeath) &&
        _self._p_deaths ===
          (bloodWork && (bloodWork.phase === 'applied' || bloodWork.phase === 'published')
            ? bloodWork.deathsAfter
            : deaths) &&
        _self._p_npcAttackCells === npcAttacks &&
        _self._p_fidgets === fidgets &&
        _self._p_pcActions === itemUses &&
        _self._p_damageCells === damage &&
        _self._p_projectiles === projectiles &&
        _self._p_animationEpoch === epoch &&
        (_self._p_animationRevision === revision ||
          (bloodWork && [bloodWork.appliedRevision, bloodWork.undoneRevision].includes(_self._p_animationRevision))),
      'retained native registration roster changed',
    )
    const s = _self.readNativeRegistration(pair.payload, generation, phase)
    check(
      s.registry === source.registry && s.beforeRegistry === source.beforeRegistry,
      'native registry generation changed',
    )
    return s
  }
  const rewind = () => {
    for (const row of rows) {
      if (row.before) animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [row.goal.stamp, row.before])
      else animationApply(animationWeakDelete, _self._p_actorPlanningRegistrations, [row.goal.stamp])
      if (row.after) disposeManagerPlanningAllocation(o.manager, row.after.stamp)
      row.after = undefined
    }
  }
  return animationFreeze({
    preflightApply: () => {
      check(!applied && !undone, 'native registry apply replay')
      close('before')
      actors()
      payload.preflightApply()
    },
    apply: () => {
      check(!applied && !undone, 'native registry apply replay')
      const s = close('installed')
      try {
        payload.apply()
        for (const row of rows)
          row.after = {
            registry: s.registry,
            stamp: captureManagerPlanningAllocationFromLease(
              o.manager,
              row.actor as unknown as Entity,
              s.registry,
              row.lease,
            ),
          }
        for (const row of rows)
          animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [row.goal.stamp, row.after!])
        actors()
        applied = true
      } catch (error) {
        rewind()
        payload.rollback()
        undone = true
        throw error
      }
    },
    preflightRollback: () => {
      if (applied) {
        close('installed')
        actors()
        payload.preflightRollback()
      }
    },
    rollback: () => {
      check(!terminal, 'native registry undo after release')
      if (undone) return
      if (applied) {
        close('installed')
        actors()
        rewind()
      }
      payload.rollback()
      applied = false
      undone = true
    },
    rollbackComplete: () => {
      check(undone, 'native registry outer undo required')
      close('rollback-complete')
      actors()
      payload.rollbackComplete()
      terminal = true
    },
    publish: () => {
      check(applied && !undone, 'native registry publication before apply')
      close('publication')
      actors()
      payload.publish()
      for (const row of rows) disposeManagerPlanningAllocation(o.manager, row.before?.stamp ?? row.goal.stamp)
      terminal = true
    },
    discard: () => {
      if (terminal || undone) return
      check(!applied, 'undo native registry before discard')
      payload.discard()
      terminal = true
    },
  })
}

export function _m__p_normalNative(_self: AuthorityOriginalSpellWorld, w: NormalRegistrationPrefix): void {
  check(
    _self._p_normalRegistration === w &&
      _self._p_options === w.options &&
      _self._p_owned === w.owned &&
      _self._p_npcMotions === w.root,
    'normal registration native owner changed',
  )
  const current = normalData(w.options.manager, 'entities')
  check(current === w.beforeRegistry || current === w.registry, 'normal registration current registry is foreign')
  const reading = readManagerNativeRegistration(w.options.manager, w.registration, w.registry)
  check(
    reading.beforeRegistry === w.beforeRegistry &&
      reading.entityRegistry === w.registry &&
      current ===
        (reading.phase === 'prepared' || reading.phase === 'finished'
          ? reading.beforeRegistry
          : reading.entityRegistry),
    'normal registration private Manager prefix changed',
  )
  if (w.references)
    assertAuthorityRuntimeReferenceRegistrationUniverse(w.options.references, w.references, w.registration)
  else
    check(
      reading.phase === 'prepared' && current === w.beforeRegistry,
      'normal registration factory requires the actual before registry',
    )
  if (w.work)
    check(
      _self._p_restore === w.work ||
        (_self._p_preparing === w.token && !_self._p_restore && w.work.phase === 'prepared') ||
        w.terminal !== null,
      'normal registration lost its genuine Source work',
    )
  else check(_self._p_preparing === w.token && !w.terminal, 'normal registration preparation reservation expired')
  for (let i = 0; i < w.queues.length; i++) {
    const row = w.queues[i]!
    if (row.receipt) reviewAuthorityOriginalNpcRunRegistrationPrefix(row.queue, row.receipt)
  }
}

export function _m_hasRetainedNpcPickupTarget(_self: AuthorityOriginalSpellWorld): boolean {
  check(_self._p_options && _self._p_owned, 'Source World owner is disposed or uninitialized')
  let retained = false
  animationApply(npcOwnerEach, _self._p_npcRuns, [
    (run: NpcRun, queue: AuthorityOriginalNpcRunQueue) => {
      const options = normalData(run, 'options'),
        actor = normalData(options, 'actor'),
        row = animationApply(npcOwnerGet, _self._p_npcMotions, [actor]) as NpcMotionOwner | undefined
      check(
        normalData(run, 'queue') === queue &&
          normalData(run, 'phase') === 'ready' &&
          row &&
          normalData(row, 'actor') === actor &&
          normalData(row, 'run') === run,
        'retained pickup query requires actual enrolled Queue owners',
      )
      if (hasAuthorityOriginalNpcRunRetainedPickupTarget(queue)) retained = true
    },
  ])
  return retained
}

export function _m_prepareRegistrationPrefix(_self: AuthorityOriginalSpellWorld, 
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
): AuthorityOriginalSourceRegistrationPrefix {
  check(
    !_self._p_normalRegistration &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0 &&
      (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0,
    'another Source transaction reserves normal registration',
  )
  const { options, owned } = _self._p_scope(),
    reading = readManagerNativeRegistration(options.manager, registration, registry)
  check(
    reading.phase === 'prepared' &&
      normalData(options.manager, 'entities') === reading.beforeRegistry &&
      reading.beforeRegistry !== registry,
    'normal registration needs a genuine allocating before prefix',
  )
  const roster = _self._p_npcRows(),
    cap = normalFreeze({}) as AuthorityOriginalSourceRegistrationPrefix,
    token = normalFreeze({}),
    w: NormalRegistrationPrefix = {
      cap,
      token,
      options,
      owned,
      roster,
      root: _self._p_npcMotions,
      registration,
      registry,
      beforeRegistry: reading.beforeRegistry,
      queues: [],
      references: null,
      work: null,
      frame: null,
      terminal: null,
      completing: false,
      completed: false,
    }
  _self._p_normalRegistration = w
  _self._p_preparing = token
  try {
    for (let i = 0; i < roster.length; i++) {
      const run = roster[i]!.run
      if (run) {
        const row = {
          queue: run.queue,
          options: run.options,
          receipt: null as PreparedAuthorityOriginalNpcRunRegistration | null,
        }
        npcAppend(w.queues, row)
        row.receipt = reserveAuthorityOriginalNpcRunRegistrationPrefix(run.queue, _self, cap)
      }
    }
    _self._p_normalNative(w)
    return cap
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = w.queues.length - 1; i >= 0; i--)
      try {
        w.queues[i]!.receipt?.discard()
      } catch (fault) {
        npcCaptureErrorAppend(failures, fault)
      }
    _self._p_normalRegistration = null
    if (_self._p_preparing === token) _self._p_preparing = null
    if (failures.length > 1) throw npcCaptureErrors(failures, 'normal registration native reservation cleanup failed')
    throw error
  }
}

export function _m_assertRegistrationQueuePrefix(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): void {
  const w = _self._p_normalPrefix(cap)
  let found = false
  for (let i = 0; i < w.queues.length; i++) {
    const row = w.queues[i]!
    if (row.queue === queue) {
      found = true
      for (let j = 0; j < npcRunKeys.length; j++) {
        const key = npcRunKeys[j]!
        check(
          normalData(expected, key) === normalData(row.options, key),
          'normal registration Queue owner tuple differs',
        )
      }
    }
  }
  check(found, 'normal registration Queue is outside the genuine roster')
}

export function _m_assertRegistrationQueueWorld(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): void {
  const w = _self._p_normalPrefix(cap)
  check(
    w.frame?.active &&
      w.completing &&
      !w.work &&
      !w.terminal &&
      _self._p_preparing === w.token &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'normal registration Queue semantic completion requires its actual operation',
  )
  _self.assertRegistrationQueuePrefix(cap, queue, expected)
  const run = _self._p_runForQueue(queue),
    options = npcRunOptions(expected)
  check(
    run && run.queue === queue && run.phase === 'ready',
    'normal registration Queue is not the actual ready owner',
  )
  check(
    run.accounting.version === 1 &&
      run.accounting.profile === 'source-npc-inactive-action-accounting-v1' &&
      run.accounting.active === false,
    'NPC action-accounting policy changed',
  )
  for (const key of npcRunKeys) check(run.options[key] === options[key], 'foreign normal registration NPC supplier')
  const review = <T>(body: () => T) => _self.reviewRegistrationCurrentSupplier(cap, body)
  review(() => _self._p_npcRotationMode0(options.actor))
  review(() => assertAuthorityOriginalNpcRunQueueBindings(queue, run.options))
  review(() => assertAuthorityOriginalNpcRunMotionCapsule(queue, run.capsule, run.options.motion, _self, run.provider))
  review(() => assertAuthorityOriginalNpcMotionRunQueueBindings(run.options.motion, queue, run.capsule, run.provider))
  const status = review(() => readAuthorityOriginalNpcRunQueueStatus(queue, _self))
  check(status.initialized, 'normal registration Queue is not initialized')
  review(() => _self._p_npcRunWriterPolicy(run))
}

export function _m_readRegistrationRouteEditor(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): AuthorityEditorSpellAdmissionWorld {
  _self.assertRegistrationOperation(cap, operation)
  const w = _self._p_normalPrefix(cap)
  check(
    w.completing &&
      !w.work &&
      !w.terminal &&
      _self._p_preparing === w.token &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'normal registration Route proof requires the actual completing operation',
  )
  const actor = normalData(expected, 'actor') as AuthorityEntity
  let selected: (typeof w.queues)[number] | undefined
  for (let i = 0; i < w.queues.length; i++) {
    const row = w.queues[i]!
    if (row.options.actor === actor && row.options.route === route) selected = row
  }
  check(selected, 'normal registration Route is not owned by the genuine Queue prefix')
  const o = w.options
  for (const key of [
    'manager',
    'maps',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'ownership',
    'social',
    'catalog',
  ] as const)
    check(normalData(expected, key) === o[key], 'normal registration Route belongs to another Source tuple')
  check(
    normalData(expected, 'inputs') === selected.options.inputs &&
      normalData(expected, 'motion') === selected.options.motion &&
      _self._p_npcRow(actor)?.inputs === selected.options.inputs,
    'normal registration Route motion/input owner changed',
  )
  const motion = _self.reviewRegistrationCurrentSupplier(cap, () => _self._p_npcRotationMode0(actor))
  check(motion === selected.options.motion, 'normal registration Route rotation owner changed')
  return o.admission as AuthorityEditorSpellAdmissionWorld
}

export function _m_assertRegistrationGeneration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  context: import('../AuthorityOriginalSourceRestore').AuthorityOriginalSourceRegistrationContext,
): void {
  const w = _self._p_normalPrefix(cap)
  check(
    w.frame?.active && w.references && w.work && !w.terminal,
    'normal registration generation requires its actual preparation',
  )
  for (const key of ['manager', 'map', 'player', 'target', 'resources', 'scripts'] as const)
    check(normalData(context, key) === w.options[key], 'normal registration generation has foreign Source owners')
  check(
    normalData(context, 'registration') === w.registration &&
      normalData(context, 'registry') === w.registry &&
      normalData(context, 'references') === w.options.references &&
      normalData(context, 'allocations') === normalData(w.references, 'allocations'),
    'normal registration generation has foreign prepared inputs',
  )
}

export function _m_reviewRegistrationSupplier<T>(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
  body: () => T,
): T {
  _self.assertRegistrationOperation(cap, operation)
  const w = _self._p_normalPrefix(cap),
    f = w.frame!
  check(w.completed || w.completing, 'normal registration semantic prefix is incomplete')
  check(
    typeof body === 'function' && !normalProxy(body) && !normalAsync(body),
    'normal registration supplier must be synchronous',
  )
  const close = () => {
    const errors: unknown[] = []
    try {
      assertAuthorityRawPlanningData(f.raw)
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
    try {
      _self._p_normalNative(w)
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw npcCaptureErrors(errors, 'normal registration independent supplier closes failed')
  }
  try {
    close()
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      result = body()
      if (normalPromise(result)) {
        normalDiscardPromise(result)
        check(false, 'normal registration supplier returned a Promise')
      }
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed) throw npcCaptureErrors([fault, error], 'normal registration supplier and closes failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  } catch (error) {
    if (!f.failed) {
      f.failed = true
      f.fault = error
    }
    throw error
  }
}

export function _m__p_registrationNativeMap(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
): unknown {
  const w = _self._p_normalPrefix(cap),
    f = w.frame
  check(
    f && f.active && f.operation === operation && f.review,
    'normal registration native Map operation is absent or expired',
  )
  if (f.failed) throw f.fault
  const errors: unknown[] = []
  let kind:
    | 'map'
    | 'light-seed-population-run'
    | 'fixed-install-bindings-run'
    | 'fixed-installed-binding-run'
    | 'fixed-rollback-binding-run'
    | 'fixed-binding-run'
    | 'fixed-current-binding'
    | 'fixed-current-allocation'
    | 'fixed-selected-allocation'
    | 'fixed-current-revision'
    | 'fixed-universe-read'
    | undefined
  try {
    const invocation = normalReadMapInvocation(request),
      actualKind = normalData(invocation, 'kind')
    check(
      actualKind === 'map' ||
        actualKind === 'light-seed-population-run' ||
        actualKind === 'fixed-install-bindings-run' ||
        actualKind === 'fixed-installed-binding-run' ||
        actualKind === 'fixed-rollback-binding-run' ||
        actualKind === 'fixed-binding-run' ||
        actualKind === 'fixed-current-binding' ||
        actualKind === 'fixed-current-allocation' ||
        actualKind === 'fixed-selected-allocation' ||
        actualKind === 'fixed-current-revision' ||
        actualKind === 'fixed-universe-read',
      'normal registration native request kind is unsupported',
    )
    kind = actualKind
    check(
      normalData(invocation, 'owner') === w.options.references &&
        normalData(invocation, 'registration') === w.registration &&
        normalData(invocation, 'registry') === w.registry &&
        normalData(invocation, 'review') === f.review,
      'normal registration native Map invocation belongs to another frame',
    )
    const preparing = normalData(invocation, 'preparing')
    check(
      typeof preparing === 'boolean' &&
        (preparing
          ? w.completed && !w.references && !w.work && !w.terminal && normalData(invocation, 'prepared') === null
          : !!w.references && normalData(invocation, 'prepared') === w.references && (w.completed || w.completing)),
      'normal registration native Map invocation has a foreign preparation phase',
    )
    check(
      kind === 'map' || kind === 'fixed-universe-read' || preparing === false,
      'normal registration fixed binding operation requires its actual prepared receipt',
    )
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  // Each independent owner closes even when the other refused, including an
  // actual thrown undefined. No unknown callback occurs before fixed perform.
  try {
    assertAuthorityRawPlanningData(f.raw)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  try {
    _self._p_normalNative(w)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  if (errors.length) {
    const fault =
      errors.length === 1
        ? errors[0]
        : npcCaptureErrors(errors, 'normal registration native Map independent prechecks failed')
    if (!f.failed) {
      f.failed = true
      f.fault = fault
    }
    throw fault
  }
  if (kind === 'map') {
    try {
      const result = normalPerformMapInvocation(request)
      if (normalPromise(result)) {
        normalDiscardPromise(result)
        check(false, 'normal registration native Map returned a Promise')
      }
      return result
    } catch (error) {
      if (!f.failed) {
        f.failed = true
        f.fault = error
      }
      throw error
    }
  }
  let result: unknown,
    failed = false,
    fault: unknown
  try {
    result = normalPerformMapInvocation(request)
    if (normalPromise(result)) {
      normalDiscardPromise(result)
      check(false, 'normal registration fixed binding operation returned a Promise')
    }
  } catch (error) {
    failed = true
    fault = error
  }
  const post: unknown[] = []
  if (f.failed) npcCaptureErrorAppend(post, f.fault)
  if (failed && (!f.failed || !normalSame(f.fault, fault))) npcCaptureErrorAppend(post, fault)
  // A fixed run never borrows the Map path's post-close omission. Both
  // owners still close after a thrown/returned result or a Promise refusal.
  try {
    assertAuthorityRawPlanningData(f.raw)
  } catch (error) {
    npcCaptureErrorAppend(post, error)
  }
  try {
    _self._p_normalNative(w)
  } catch (error) {
    npcCaptureErrorAppend(post, error)
  }
  if (post.length) {
    const failure =
      post.length === 1
        ? post[0]
        : npcCaptureErrors(post, 'normal registration fixed binding operation and independent postchecks failed')
    if (!f.failed) {
      f.failed = true
      f.fault = failure
    }
    throw failure
  }
  return result
}

export function _m_withRegistrationSuppliers<T>(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  body: (
    operation: AuthorityOriginalSourceRegistrationOperation,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
  ) => T,
): T {
  const w = _self._p_normalPrefix(cap)
  check(
    !w.frame && typeof body === 'function' && !normalProxy(body) && !normalAsync(body),
    'normal registration operation is nonreentrant and synchronous',
  )
  _self._p_normalNative(w)
  const raw = createAuthorityRawPlanningData(),
    operation = normalFreeze({}) as AuthorityOriginalSourceRegistrationOperation,
    f: NormalRegistrationFrame = { operation, raw, review: null, failed: false, fault: undefined, active: true }
  w.frame = f
  let result: T | undefined,
    failed = false,
    fault: unknown
  try {
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      o = w.options
    const registry = field(o.manager, 'entities')
    recordAuthorityRawPlanningMap(raw, registry)
    if (registry !== w.registry) recordAuthorityRawPlanningMap(raw, w.registry)
    readAuthorityRawPlanningMap(raw, field(o.manager, 'prototypes'))
    const engine = field(o.manager, 'gameEngine')
    field(field(engine, 'options'), 'headless')
    readAuthorityRawPlanningMap(raw, field(o.manager, 'systems'))
    field(o.scripts, 'engine')
    field(o.scripts, 'bindingMap')
    field(o.scripts, 'fixedObjects')
    field(o.scripts, 'disposed')
    for (const actor of [o.player, o.target]) {
      field(actor, 'id')
      field(actor, 'manager')
      field(actor, 'map')
      field(actor, 'sourcePath')
      const base = field(actor, 'base')
      field(base, 'type')
      field(base, 'prototype')
      const location = field(base, 'location'),
        offset = field(base, 'offset')
      field(location, 'x')
      field(location, 'y')
      field(offset, 'x')
      field(offset, 'y')
      readAuthorityRawPlanningFlags(raw, field(base, 'flags'), normalBaseFlagNames)
      field(actor, 'scriptOff')
      field(actor, 'terrainWading')
    }

    for (let i = 0; i < w.queues.length; i++) {
      const row = w.queues[i]!
      check(row.receipt, 'normal registration Queue reservation incomplete')
      captureAuthorityOriginalNpcRunRegistrationOperands(row.queue, row.receipt, raw)
    }
    _self._p_normalNative(w)
    assertAuthorityRawPlanningData(raw)
    const review: AuthorityRuntimeReferenceCaptureSupplierReview = <V>(
      supplier: () => V,
      request?: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    ): V =>
      request === undefined
        ? _self.reviewRegistrationSupplier(cap, operation, supplier)
        : (_self._p_registrationNativeMap(cap, operation, request) as V)
    f.review = review
    result = body(operation, review)
    if (normalPromise(result)) {
      normalDiscardPromise(result)
      check(false, 'normal registration operation returned a Promise')
    }
  } catch (error) {
    failed = true
    fault = error
  }
  const errors: unknown[] = []
  if (f.failed) npcCaptureErrorAppend(errors, f.fault)
  if (failed && (!f.failed || !normalSame(f.fault, fault))) npcCaptureErrorAppend(errors, fault)
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  try {
    _self._p_normalNative(w)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  f.active = false
  f.review = null
  f.fault = undefined
  w.frame = null
  disposeAuthorityRawPlanningData(raw)
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw npcCaptureErrors(errors, 'normal registration operation and independent closes failed')
  return result as T
}

export function _m_bindRegistrationReferences(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  references: PreparedRuntimeReferences,
): void {
  const w = _self._p_normalPrefix(cap)
  check(
    w.frame?.active && w.completed && !w.references && !w.work && !w.terminal,
    'normal registration References bind is one-use',
  )
  assertAuthorityRuntimeReferenceRegistrationUniverse(w.options.references, references, w.registration)
  w.references = references
  _self._p_normalNative(w)
}

export function _m_completeRegistrationPrefix(_self: AuthorityOriginalSpellWorld, cap: AuthorityOriginalSourceRegistrationPrefix): void {
  const w = _self._p_normalPrefix(cap)
  check(
    w.frame?.active && !w.work && !w.completing && !w.completed && !w.terminal,
    'normal registration semantic completion is nonreentrant',
  )
  w.completing = true
  try {
    for (let i = 0; i < w.queues.length; i++) {
      const row = w.queues[i]!
      check(row.receipt, 'normal registration Queue receipt missing')
      completeAuthorityOriginalNpcRunRegistrationPrefix(row.queue, row.receipt, w.frame.operation)
    }
    _self._p_normalNative(w)
    w.completed = true
  } finally {
    w.completing = false
  }
}

export function _m_disposeRegistrationPrefix(_self: AuthorityOriginalSpellWorld, cap: AuthorityOriginalSourceRegistrationPrefix): void {
  const w = _self._p_normalPrefix(cap)
  check(!w.frame, 'finish the active normal registration operation before release')
  check(
    w.terminal !== null || !w.work,
    'normal registration must finish publication or full outer rollback before release',
  )
  const reading = readManagerNativeRegistration(w.options.manager, w.registration, w.registry),
    current = normalData(w.options.manager, 'entities')
  if (w.terminal === 'published')
    check(
      reading.phase === 'published' && current === w.registry,
      'normal registration publication is not physically terminal',
    )
  else if (w.terminal === 'complete')
    check(
      reading.phase === 'finished' && reading.completion === 'rolled-back' && current === w.beforeRegistry,
      'normal registration physical undo must finish before release',
    )
  else
    check(
      (reading.phase === 'prepared' || reading.phase === 'finished') && current === w.beforeRegistry,
      'normal registration preparation cannot release an installed registry',
    )
  const failures: unknown[] = []
  for (let i = w.queues.length - 1; i >= 0; i--)
    try {
      w.queues[i]!.receipt?.discard()
    } catch (error) {
      npcCaptureErrorAppend(failures, error)
    }
  if (failures.length) throw npcCaptureErrors(failures, 'normal registration Queue release failed')
  for (let i = 0; i < w.queues.length; i++) w.queues[i]!.receipt = null
  if (_self._p_preparing === w.token) _self._p_preparing = null
  _self._p_normalRegistration = null
}

export function _m_prepareRegistration(_self: AuthorityOriginalSpellWorld, 
  context: AuthorityOriginalSpellWorldRegistrationContext,
  prefix?: AuthorityOriginalSourceRegistrationPrefix,
): PreparedAuthorityOriginalSpellWorld {
  if (prefix) return _self._p_prepareNormalRegistration(context, prefix)
  check(
    (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0,
    'actual NPC capture prefix reserves Source registration',
  )
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const rows = _self._p_npcRows(),
    root = _self._p_npcMotions,
    runChildren: PreparedAuthorityOriginalNpcRunRegistration[] = [],
    motionChildren: PreparedAuthorityOriginalSourceBinding[] = [],
    inputChildren: PreparedAuthorityOriginalSourceBinding[] = []
  try {
    for (let i = 0; i < rows.length; i++) {
      const run = rows[i]!.run
      if (run) npcAppend(runChildren, reserveAuthorityOriginalNpcRunRegistration(run.queue, _self, context.draft))
    }
  } catch (error) {
    for (let i = runChildren.length - 1; i >= 0; i--) runChildren[i]!.discard()
    throw error
  }
  const reservedRun = npcBindingGroup(runChildren),
    token = Object.freeze({})
  _self._p_preparing = token
  const work: Restore = {
    token,
    generation: null,
    animation: null,
    binding: null,
    inputs: null,
    motion: null,
    npcInputs: null,
    npcMotion: null,
    npcRun: reservedRun,
    actorAnimation: null,
    words: null,
    runs: null,
    casting: null,
    phase: 'prepared',
    tail: 0,
    started: new Set(),
    applied: new Set(),
    last: 'words',
  }
  try {
    check(
      context && context.references && context.registry && context.registration,
      'genuine prepared registry context required',
    )
    const { options: o, owned } = _self._p_scope()
    owned.backend.validate()
    const pcStance =
      !_self._p_sourceAttack && _self._p_pcCombatServer && _self._p_fidgets.length > 0
        ? _self._p_sourcePcCombatCheckpoint()
        : undefined
    work.generation = prepareAuthorityOriginalSourceRegistration({
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      references: o.references,
      allocations: context.references.allocations,
      registry: context.registry,
      registration: context.registration,
      scripts: o.scripts,
    })
    if (_self._p_animation)
      animationApply(animationWeakSet, _self._p_animationRegistrations, [
        work.generation,
        _self._p_captureAnimationRegistration(context.draft),
      ])
    for (let i = 0; i < runChildren.length; i++) runChildren[i]!.bindGeneration(work.generation, o.target)
    if (o.pcMotion) {
      check(_self._p_pcMotion && _self._p_pcMotionInputs, 'runtime PC owners must be loaded before registration')
      work.motion = prepareMotionRegistration(
        _self._p_pcMotion,
        work.generation,
        o.target,
        _self._p_projectileRegistration
          ? { world: _self, grant: _self._p_projectileRegistration.cap, draft: _self._p_projectileRegistration.draft }
          : undefined,
      )
      work.inputs = prepareInputRegistration(_self._p_pcMotionInputs, work.generation, o.target)
    }
    for (let i = 0; i < rows.length; i++)
      npcAppend(motionChildren, prepareNpcRegistration.call(rows[i]!.motion, work.generation, o.target))
    work.npcMotion = npcBindingGroup(motionChildren)
    const inputOwners = new Set<AuthorityOriginalNpcMotionInputs>()
    for (let i = 0; i < rows.length; i++) {
      const inputs = rows[i]!.inputs
      if (!inputOwners.has(inputs)) {
        inputOwners.add(inputs)
        npcAppend(
          inputChildren,
          prepareNpcInputRegistration.call(inputs, work.generation, o.target, context.ownershipFlags),
        )
      }
    }
    work.npcInputs = npcBindingGroup(inputChildren)
    if (_self._p_actorAnimation) {
      const image = _self._p_animation ? null : _self._p_actorAnimation.snapshot(),
        clock =
          _self._p_animationWork?.phase === 'preparing'
            ? _self._p_animationWork.plan.view()
            : _self._p_animation
              ? readOriginalAnimationSchedulerClock(_self._p_animation)
              : image!
      work.actorAnimation = _self._p_prepareActorAnimationBinding(
        work.generation,
        o.target,
        image,
        clock,
        context.ownershipFlags,
        'registration',
        undefined,
        context.draft,
      )
    }
    work.words = owned.pool.prepareCurrentWordRegistration(
      work.generation,
      context.pcCorpse || context.npcCorpse || context.npcDestruction ? context.draft : undefined,
    )
    work.binding = owned.backend.prepareRestoreBinding(
      work.generation,
      undefined,
      _self._p_projectileRegistration
        ? { world: _self, grant: _self._p_projectileRegistration.cap, draft: _self._p_projectileRegistration.draft }
        : undefined,
      undefined,
      context.pcCorpse ? { world: _self, owner: context.pcCorpse, draft: context.draft! } : undefined,
      context.npcCorpse ? { world: _self, owner: context.npcCorpse, draft: context.draft! } : undefined,
    )
    if (context.pcCorpse)
      work.corpseLifecycle = (
        require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
      ).readAuthorityPcCorpseOverlayLifecycle(context.pcCorpse, owned.pool, _self, context.draft!)
    if (context.npcCorpse) {
      check(!context.pcCorpse, 'one actual corpse registration frame required')
      work.corpseLifecycle = (
        require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse')
      ).readAuthorityNpcCorpseOverlayLifecycle(context.npcCorpse, owned.pool, _self, context.draft!)
    }
    check(
      _self._p_preparing === token &&
        !_self._p_restore &&
        _self._p_options === o &&
        _self._p_owned === owned &&
        _self._p_npcMotions === root,
      'source world changed during registry preparation',
    )
    _self._p_restore = work
    work.nativeRegistry = _self._p_prepareNativeRegistration(work)
    if (!_self._p_sourceAttack && (_self._p_pcActions.length || _self._p_deaths.length || pcStance))
      work.pcTurns =
        _self._p_deaths.length ||
        _self._p_pcActions.some(row => row.kind === 'pc-move' || row.kind === 'knockdown' || row.kind === 'attack')
          ? _self._p_prepareSourcePcActionRegistration(work.generation)
          : _self._p_prepareSourcePcStationaryBinding(work.generation, _self._p_sourcePcTurns(), false, pcStance)
    return o.pcMotion || rows.length || work.actorAnimation || work.nativeRegistry
      ? _self._p_receipt(
          work,
          ['binding', 'words'],
          [
            'generation',
            ...(work.nativeRegistry ? (['nativeRegistry'] as const) : []),
            ...(work.pcTurns ? (['pcTurns'] as const) : []),
            ...(o.pcMotion ? (['inputs', 'motion'] as const) : []),
            ...(rows.length ? (['npcInputs', 'npcMotion'] as const) : []),
            ...(work.npcRun ? (['npcRun'] as const) : []),
            ...(work.actorAnimation ? (['actorAnimation'] as const) : []),
          ],
        )
      : _self._p_receipt(work, ['generation', 'binding', 'words'])
  } catch (error) {
    const failures: unknown[] = [error],
      cleanup: ({ discard(): void } | null | undefined)[] = [
        work.binding,
        work.words,
        work.actorAnimation,
        work.npcRun,
        work.npcInputs,
        work.npcMotion,
        work.inputs,
        work.motion,
        work.pcTurns,
        work.nativeRegistry,
        work.animation,
        work.generation,
      ]
    if (!work.npcMotion) for (let i = motionChildren.length - 1; i >= 0; i--) npcAppend(cleanup, motionChildren[i]!)
    if (!work.npcInputs) for (let i = inputChildren.length - 1; i >= 0; i--) npcAppend(cleanup, inputChildren[i]!)
    for (let i = 0; i < cleanup.length; i++)
      try {
        cleanup[i]?.discard()
      } catch (failure) {
        failures.push(failure)
      }
    _self._p_release(work)
    if (failures.length > 1) throw new AggregateError(failures, 'Source registry preparation cleanup failed')
    throw error
  } finally {
    if (_self._p_preparing === token) _self._p_preparing = null
  }
}

export function _m__p_prepareNormalRegistration(_self: AuthorityOriginalSpellWorld, 
  context: AuthorityOriginalSpellWorldRegistrationContext,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): PreparedAuthorityOriginalSpellWorld {
  const prefixWork = _self._p_normalPrefix(prefix)
  check(context && typeof context === 'object' && !normalProxy(context), 'normal registration context requires DATA')
  const draft = normalOwn(context, 'draft')
  check(
    prefixWork.frame?.active &&
      prefixWork.completed &&
      prefixWork.references === normalData(context, 'references') &&
      prefixWork.registration === normalData(context, 'registration') &&
      prefixWork.registry === normalData(context, 'registry') &&
      !prefixWork.work &&
      (!draft || (normalHasOwn(draft, 'value') && draft.value === undefined)),
    'normal registration consumes its exact draftless preparation',
  )
  const ownership = normalOwn(context, 'ownershipFlags')
  check(!ownership || normalHasOwn(ownership, 'value'), 'normal registration ownership context requires DATA')
  _self._p_normalNative(prefixWork)
  const rows = prefixWork.roster,
    root = _self._p_npcMotions,
    runChildren: PreparedAuthorityOriginalNpcRunRegistration[] = [],
    motionChildren: PreparedAuthorityOriginalSourceBinding[] = [],
    inputChildren: PreparedAuthorityOriginalSourceBinding[] = []
  for (let i = 0; i < prefixWork.queues.length; i++) {
    const row = prefixWork.queues[i]!
    check(row.receipt, 'normal registration Queue reservation expired')
    npcAppend(runChildren, row.receipt)
  }
  const reservedRun = npcBindingGroup(runChildren),
    token = prefixWork.token
  const work: Restore = {
    normalPrefix: prefixWork,
    token,
    generation: null,
    animation: null,
    binding: null,
    inputs: null,
    motion: null,
    npcInputs: null,
    npcMotion: null,
    npcRun: reservedRun,
    actorAnimation: null,
    words: null,
    runs: null,
    casting: null,
    phase: 'prepared',
    tail: 0,
    started: new Set(),
    applied: new Set(),
    last: 'words',
  }
  prefixWork.work = work
  try {
    check(
      context && context.references && context.registry && context.registration,
      'genuine prepared registry context required',
    )
    const { options: o, owned } = _self._p_scope()
    owned.backend.validate()
    const pcStance =
      !_self._p_sourceAttack && _self._p_pcCombatServer && _self._p_fidgets.length > 0
        ? _self._p_sourcePcCombatCheckpoint()
        : undefined
    work.generation = prepareAuthorityOriginalSourceRegistration(
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target: o.target,
        resources: o.resources,
        references: o.references,
        allocations: context.references.allocations,
        registry: context.registry,
        registration: context.registration,
        scripts: o.scripts,
      },
      { world: _self, prefix },
    )
    if (_self._p_animation)
      animationApply(animationWeakSet, _self._p_animationRegistrations, [
        work.generation,
        _self._p_captureAnimationRegistration(context.draft),
      ])
    for (let i = 0; i < runChildren.length; i++) runChildren[i]!.bindGeneration(work.generation, o.target)
    if (o.pcMotion) {
      check(_self._p_pcMotion && _self._p_pcMotionInputs, 'runtime PC owners must be loaded before registration')
      work.motion = prepareMotionRegistration(
        _self._p_pcMotion,
        work.generation,
        o.target,
        _self._p_projectileRegistration
          ? { world: _self, grant: _self._p_projectileRegistration.cap, draft: _self._p_projectileRegistration.draft }
          : undefined,
      )
      work.inputs = prepareInputRegistration(_self._p_pcMotionInputs, work.generation, o.target)
    }
    for (let i = 0; i < rows.length; i++)
      npcAppend(motionChildren, prepareNpcRegistration.call(rows[i]!.motion, work.generation, o.target))
    work.npcMotion = npcBindingGroup(motionChildren)
    const inputOwners = new Set<AuthorityOriginalNpcMotionInputs>()
    for (let i = 0; i < rows.length; i++) {
      const inputs = rows[i]!.inputs
      if (!inputOwners.has(inputs)) {
        inputOwners.add(inputs)
        npcAppend(
          inputChildren,
          prepareNpcInputRegistration.call(inputs, work.generation, o.target, context.ownershipFlags),
        )
      }
    }
    work.npcInputs = npcBindingGroup(inputChildren)
    if (_self._p_actorAnimation) {
      const image = _self._p_animation ? null : _self._p_actorAnimation.snapshot(),
        clock =
          _self._p_animationWork?.phase === 'preparing'
            ? _self._p_animationWork.plan.view()
            : _self._p_animation
              ? readOriginalAnimationSchedulerClock(_self._p_animation)
              : image!
      work.actorAnimation = _self._p_prepareActorAnimationBinding(
        work.generation,
        o.target,
        image,
        clock,
        context.ownershipFlags,
        'registration',
        undefined,
        context.draft,
      )
    }
    work.words = owned.pool.prepareCurrentWordRegistration(work.generation)
    work.binding = owned.backend.prepareRestoreBinding(
      work.generation,
      undefined,
      _self._p_projectileRegistration
        ? { world: _self, grant: _self._p_projectileRegistration.cap, draft: _self._p_projectileRegistration.draft }
        : undefined,
    )
    check(
      _self._p_preparing === token &&
        !_self._p_restore &&
        _self._p_options === o &&
        _self._p_owned === owned &&
        _self._p_npcMotions === root,
      'source world changed during registry preparation',
    )
    _self._p_restore = work
    work.nativeRegistry = _self._p_prepareNativeRegistration(work)
    if (!_self._p_sourceAttack && (_self._p_pcActions.length || _self._p_deaths.length || pcStance))
      work.pcTurns =
        _self._p_deaths.length ||
        _self._p_pcActions.some(row => row.kind === 'pc-move' || row.kind === 'knockdown' || row.kind === 'attack')
          ? _self._p_prepareSourcePcActionRegistration(work.generation)
          : _self._p_prepareSourcePcStationaryBinding(work.generation, _self._p_sourcePcTurns(), false, pcStance)
    return o.pcMotion || rows.length || work.actorAnimation || work.nativeRegistry
      ? _self._p_receipt(
          work,
          ['binding', 'words'],
          [
            'generation',
            ...(work.nativeRegistry ? (['nativeRegistry'] as const) : []),
            ...(work.pcTurns ? (['pcTurns'] as const) : []),
            ...(o.pcMotion ? (['inputs', 'motion'] as const) : []),
            ...(rows.length ? (['npcInputs', 'npcMotion'] as const) : []),
            ...(work.npcRun ? (['npcRun'] as const) : []),
            ...(work.actorAnimation ? (['actorAnimation'] as const) : []),
          ],
        )
      : _self._p_receipt(work, ['generation', 'binding', 'words'])
  } catch (error) {
    const failures: unknown[] = [error],
      cleanup: ({ discard(): void } | null | undefined)[] = [
        work.binding,
        work.words,
        work.actorAnimation,
        work.npcRun,
        work.npcInputs,
        work.npcMotion,
        work.inputs,
        work.motion,
        work.pcTurns,
        work.nativeRegistry,
        work.animation,
        work.generation,
      ]
    if (!work.npcMotion) for (let i = motionChildren.length - 1; i >= 0; i--) npcAppend(cleanup, motionChildren[i]!)
    if (!work.npcInputs) for (let i = inputChildren.length - 1; i >= 0; i--) npcAppend(cleanup, inputChildren[i]!)
    for (let i = 0; i < cleanup.length; i++)
      try {
        cleanup[i]?.discard()
      } catch (failure) {
        npcCaptureErrorAppend(failures, failure)
      }
    _self._p_release(work)
    if (failures.length > 1) throw new AggregateError(failures, 'Source registry preparation cleanup failed')
    throw error
  } finally {
    if (_self._p_preparing === token) _self._p_preparing = null
  }
}

export function _m__p_receipt(_self: AuthorityOriginalSpellWorld, work: Restore, keys: readonly Key[], beforeKeys: readonly Key[] = []): PreparedAuthorityOriginalSpellWorld {
  const order = Object.freeze([...beforeKeys, ...keys])
  const owner = new WeakRef(_self),
    participant = (key: Key): PreparedAuthoritySpatialMoves =>
      Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => call(key, 'preflightApply'),
        apply: () => call(key, 'apply'),
        preflightRollback: () => call(key, 'preflightRollback'),
        rollback: () => call(key, 'rollback'),
        publish: () => call(key, 'publish'),
        discard: () => call(key, 'discard'),
      }),
    call = (key: Key, operation: Operation) => {
      const live = owner.deref()
      if (!live && operation === 'discard') return
      check(live, 'source world expired')
      live._p_normalOperation(work, () => live._p_step(work, key, operation, order))
    },
    participants = Object.freeze(keys.map(participant))
  return Object.freeze({
    participants,
    ...(beforeKeys.length ? { beforeDerived: Object.freeze(beforeKeys.map(participant)) } : {}),
    rollbackComplete: () => {
      const live = owner.deref()
      check(live, 'source world expired')
      live._p_normalOperation(work, () => live._p_tail(work))
    },
    discard: () => {
      const live = owner.deref()
      if (live) live._p_normalOperation(work, () => live._p_discard(work))
    },
  })
}

export function _m_assertNpcEquipmentRestore(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: Transaction,
  proof: object,
): void {
  const current = _self._p_npcEquipmentRestore
  check(
    current &&
      current.owner === owner &&
      current.token === token &&
      current.generation === generation &&
      current.transaction === transaction &&
      current.proof === proof &&
      current.work.generation === generation &&
      current.root.world === _self &&
      (_self._p_restore === current.work || _self._p_preparing === current.work.token),
    'not the actual pending Source equipment restore',
  )
}

export function _m_assertNpcAgendaRestore(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalNpcAgenda,
  root: AuthorityOriginalNpcScriptMovementRoot,
  token: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: Transaction,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AuthorityOriginalSourceRestorePhase,
): void {
  const current = _self._p_npcAgendaRestore
  check(
    ['before', 'installed', 'publication', 'rollback-complete'].includes(phase) &&
      current &&
      current.owner === owner &&
      current.root === root &&
      current.token === token &&
      current.generation === generation &&
      current.transaction === transaction &&
      current.proof === proof &&
      current.work.generation === generation &&
      root.world === _self &&
      (_self._p_restore === current.work || _self._p_preparing === current.work.token),
    'not the actual pending Source agenda restore',
  )
  // Social applies before Source installation and undoes after Source undo.
  // Input independently authenticates its own SourceGeneration phase.
}

export function _m__p_release(_self: AuthorityOriginalSpellWorld, work: Restore): void {
  if (work.normalPrefix) {
    if (work.phase === 'prepared' && work.started.size === 0) work.phase = 'discarded'
    check(
      ['published', 'complete', 'discarded'].includes(work.phase),
      'normal registration release requires an actual terminal Source phase',
    )
    work.normalPrefix.terminal = work.phase as 'published' | 'complete' | 'discarded'
  }
  if (_self._p_npcAgendaRestore?.work === work) _self._p_npcAgendaRestore = null
  if (_self._p_npcEquipmentRestore?.work === work) _self._p_npcEquipmentRestore = null
  if (_self._p_animationRestore?.generation === work.generation) {
    _self._p_animationRestore.budget?.discard()
    _self._p_animationRestore = null
  }
  work.npcExperience = null
  work.pcTurns = null
  work.generation = null
  work.animation = null
  work.nativeCombat = null
  work.nativeActor = null
  work.binding = null
  work.inputs = null
  work.motion = null
  work.npcInputs = null
  work.npcMotion = null
  work.npcRun = null
  work.actorAnimation = null
  work.words = null
  work.runs = null
  work.casting = null
  if (_self._p_restore === work) _self._p_restore = null
}

export function _m__p_step(_self: AuthorityOriginalSpellWorld, work: Restore, key: Key, operation: Operation, order: readonly Key[]): void {
  _self._p_enter(() => {
    if (operation === 'discard' && !work[key] && ['published', 'complete', 'discarded'].includes(work.phase)) return
    _self._p_scope()
    check(_self._p_restore === work, 'source world restore expired')
    const value = work[key]
    check(value, 'source world participant expired')
    if ((operation === 'preflightRollback' || operation === 'rollback') && !work.started.has(key)) return
    // Native goals install before derived readers, but release only after
    // their real PC/actor/Pool bindings have published in reverse order.
    // The SAME common scheduler receipt remains reserved until generation.
    if (key === 'nativeCombat' && operation === 'publish') {
      check(
        work.phase === 'applied' && work.applied.has(key),
        'native parent publication before complete installation',
      )
      return
    }
    if (key === 'nativeCombat' && operation === 'discard' && work.phase === 'applied') return
    if (
      (key === 'nativeActor' || key === 'nativeCombat' || key === 'nativeRegistry') &&
      operation === 'discard' &&
      work.phase === 'undone' &&
      work.started.has('generation') &&
      !work.started.has(key)
    ) {
      value.rollback()
      work.started.add(key)
      return
    }
    // Common rollback releases unstarted participants too. Once generation
    // began, an unstarted Queue receipt is still PREPARED and its discard
    // would release Route/Queue before the actual outer registry/resource undo.
    // The real #tail owns that prepared release after every outer rewind.
    if (
      (key === 'npcRun' || key === 'actorAnimation' || key === 'animation') &&
      operation === 'discard' &&
      work.phase === 'undone' &&
      work.started.has('generation') &&
      !work.started.has(key)
    )
      return
    if (operation === 'apply') {
      check(
        order.slice(0, order.indexOf(key)).every(prior => work.applied.has(prior)),
        'source binding participants require their exact prepared order',
      )
      work.started.add(key)
      if (key === 'generation') work.phase = 'installing'
    }
    if (key === 'generation' && operation === 'discard' && work.phase === 'published')
      work.npcRun?.finishPublication?.()
    if (key === 'generation' && operation === 'publish' && work.nativeCombat) {
      check(
        work.phase === 'applied' && work.applied.has('nativeActor'),
        'native parent publication requires every actor participant',
      )
      work.nativeCombat.publish()
      work.nativeCombat.discard()
      work.nativeCombat = null
    }
    const method = value[operation]
    check(typeof method === 'function', 'genuine source participant method unavailable')
    method.call(value)
    if (operation === 'apply') {
      work.applied.add(key)
      if (key === work.last) work.phase = 'applied'
    }
    if (operation === 'rollback' && key === 'generation') work.phase = 'undone'
    if (operation === 'publish' && key === 'generation') work.phase = 'published'
    // The common composer discards each participant immediately after its
    // reverse publication. Undone release intentionally keeps all tail proofs.
    if (operation === 'discard' && key === 'generation' && work.phase === 'published') _self._p_release(work)
    else if (operation === 'discard' && key === 'generation' && work.phase === 'prepared') _self._p_releasePrepared(work)
  })
}

export function _m__p_tail(_self: AuthorityOriginalSpellWorld, work: Restore): void {
  _self._p_enter(() => {
    const { owned } = _self._p_scope()
    if (work.phase === 'discarded' || work.phase === 'complete') {
      check(!_self._p_restore, 'another source restoration is active')
      owned.backend.validate()
      return
    }
    if (work.phase === 'prepared') {
      check(_self._p_restore === work, 'source world restore expired')
      _self._p_releasePrepared(work)
      owned.backend.validate()
      return
    }
    check(_self._p_restore === work && work.phase === 'undone', 'source world outer rollback is not pending')
    if (work.tail === 0) {
      if (work.started.has('binding')) work.binding!.rollbackComplete()
      else work.binding!.discard()
      work.tail = 1
    }
    if (work.tail === 1) {
      if (work.started.has('words')) work.words!.rollbackComplete()
      else work.words!.discard()
      work.tail = 2
    }
    if (work.tail === 2) {
      if (work.inputs) {
        if (work.started.has('inputs')) work.inputs.rollbackComplete()
        else work.inputs.discard()
      }
      work.tail = 3
    }
    if (work.tail === 3) {
      if (work.motion) {
        if (work.started.has('motion')) work.motion.rollbackComplete()
        else work.motion.discard()
      }
      work.tail = 4
    }
    if (work.tail === 4) {
      if (work.npcInputs) {
        if (work.started.has('npcInputs')) work.npcInputs.rollbackComplete()
        else work.npcInputs.discard()
      }
      work.tail = 5
    }
    if (work.tail === 5) {
      if (work.npcMotion) {
        if (work.started.has('npcMotion')) work.npcMotion.rollbackComplete()
        else work.npcMotion.discard()
      }
      work.tail = 6
    }
    if (work.tail === 6) {
      if (work.npcRun) {
        if (work.started.has('npcRun')) work.npcRun.rollbackComplete()
        else work.npcRun.discard()
      }
      work.tail = 7
    }
    if (work.tail === 7) {
      if (work.actorAnimation) {
        if (work.started.has('actorAnimation')) work.actorAnimation.rollbackComplete()
        else work.actorAnimation.discard()
      }
      work.tail = 8
    }
    if (work.tail === 8) {
      if (work.nativeActor) {
        if (work.started.has('nativeActor')) work.nativeActor.rollbackComplete()
        else work.nativeActor.discard()
      }
      work.tail = 9
    }
    if (work.tail === 9) {
      if (work.nativeCombat) {
        if (work.started.has('nativeCombat')) work.nativeCombat.rollbackComplete()
        else work.nativeCombat.discard()
      }
      work.tail = 10
    }
    if (work.tail === 10) {
      if (work.animation) {
        if (work.started.has('animation')) work.animation.rollbackComplete()
        else work.animation.discard()
      }
      work.tail = 11
    }
    if (work.tail === 11) {
      if (work.nativeRegistry) {
        if (work.started.has('nativeRegistry')) work.nativeRegistry.rollbackComplete()
        else work.nativeRegistry.discard()
      }
      work.tail = 12
    }
    if (work.tail === 12) {
      if (work.pcTurns) {
        if (work.started.has('pcTurns')) work.pcTurns.rollbackComplete()
        else work.pcTurns.discard()
      }
      work.tail = 13
    }
    if (work.tail === 13) {
      if (work.npcExperience) {
        if (work.started.has('npcExperience')) work.npcExperience.rollbackComplete()
        else work.npcExperience.discard()
      }
      work.generation!.rollbackComplete()
      work.tail = 14
    }
    owned.backend.validate()
    work.phase = 'complete'
    work.words!.discard()
    work.generation!.discard()
    _self._p_release(work)
  })
}

export function _m__p_discard(_self: AuthorityOriginalSpellWorld, work: Restore): void {
  _self._p_enter(() => {
    if (['published', 'complete', 'discarded'].includes(work.phase)) {
      if (work.phase === 'published') work.npcRun?.finishPublication?.()
      _self._p_release(work)
      return
    }
    check(_self._p_restore === work, 'source world restore expired')
    if (work.phase === 'undone') return // Outer rewind/tail is still mandatory.
    check(work.phase === 'prepared', 'undo installed source world before discard')
    _self._p_releasePrepared(work)
  })
}

export function _m__p_releasePrepared(_self: AuthorityOriginalSpellWorld, work: Restore): void {
  const failures: unknown[] = []
  for (const value of [
    work.npcExperience,
    work.casting,
    work.runs,
    work.words,
    work.binding,
    work.actorAnimation,
    work.npcRun,
    work.npcInputs,
    work.npcMotion,
    work.inputs,
    work.motion,
    work.nativeActor,
    work.nativeCombat,
    work.nativeRegistry,
    work.pcTurns,
    work.animation,
    work.generation,
  ])
    try {
      value?.discard()
    } catch (error) {
      failures.push(error)
    }
  if (failures.length) throw new AggregateError(failures, 'Source spell world release failed')
  work.phase = 'discarded'
  _self._p_release(work)
}

export function _m_assertNpcMovementCanDispose(_self: AuthorityOriginalSpellWorld): void {
  if (_self._p_sourceAttack) {
    assertAuthorityOriginalAttackPayloadCanDispose(_self._p_sourceAttack.payload)
    assertAuthorityOriginalAttackNativeCanDispose(_self._p_sourceAttack.native)
  }
  check(!_self._p_normalRegistration, 'finish normal Source registration before movement disposal')
  check(
    (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0,
    'finish actual NPC capture draft before disposal',
  )
  check(
    !_self._p_transitioning &&
      !_self._p_preparing &&
      !_self._p_restore &&
      _self._p_reads === 0 &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      !_self._p_animationDraining &&
      !_self._p_actorItemFlags,
    'finish actual Source/common movement transactions before disposal',
  )
  const rows = _self._p_npcRows(),
    inputs = new Set<AuthorityOriginalNpcMotionInputs>()
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    if (!inputs.has(row.inputs)) {
      assertAuthorityOriginalNpcMotionInputsCanDispose(row.inputs)
      inputs.add(row.inputs)
    }
    assertAuthorityOriginalNpcMotionCanDispose(row.motion)
    if (row.run) {
      const status = readAuthorityOriginalNpcRunQueueStatus(row.run.queue, _self)
      check(!status.pending, 'finish every Queue/registration before disposing any movement owner')
      assertAuthorityOriginalNpcRouteCanDispose(row.run.options.route)
      assertAuthorityOriginalNpcPlannerCanDispose(row.run.options.planner)
    }
  }
  for (const row of _self._p_actorRotationEnrollments.values())
    if (row.kind === 'motion' && !inputs.has(row.inputs)) {
      assertAuthorityOriginalNpcMotionInputsCanDispose(row.inputs)
      inputs.add(row.inputs)
    }
}

export function _m_dispose(_self: AuthorityOriginalSpellWorld): void {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing && !_self._p_nativeAttackRestoreTransitioning,
    'finish native attack restore before World disposal',
  )
  check(
    (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0,
    'finish actual NPC capture draft before World disposal',
  )
  npcMovementDisposeCheck.call(_self)
  if (_self._p_npcKnockdown) _self._p_disposeActorPlanningAllocation(_self._p_npcKnockdown)
  _self._p_npcKnockdown = null
  if (_self._p_npcDeath?.goal) _self._p_disposeActorPlanningAllocation(_self._p_npcDeath.goal)
  _self._p_npcDeath = null
  for (const b of _self._p_blood) disposeManagerSpatialAllocation(_self._p_options!.manager, b.stamp)
  _self._p_blood = animationFreeze([])
  npcClear(_self._p_bloodStates)
  _self._p_bloodServer = null
  _self._p_bloodServiceReader = null
  _self._p_bloodServiceIdentity = null
  for (const row of _self._p_deaths) _self._p_disposeActorPlanningAllocation(row)
  _self._p_deaths = animationFreeze([])
  for (const row of _self._p_stuns) _self._p_disposeActorPlanningAllocation(row)
  _self._p_stuns = animationFreeze([])
  for (const row of _self._p_pcActions) for (const pin of row.pins) _self._p_disposeActorPlanningAllocation(pin)
  _self._p_pcActions = animationFreeze([])
  _self._p_portalRecords = animationFreeze([])
  _self._p_portalDoors = null
  _self._p_portalArt = null
  for (const row of _self._p_npcAttackCells) for (const pin of row.pins) _self._p_disposeActorPlanningAllocation(pin)
  _self._p_npcAttackCells = animationFreeze([])
  for (const damage of _self._p_damageCells) _self._p_disposeActorPlanningAllocation(damage)
  _self._p_damageCells = animationFreeze([])
  _self._p_damageContent = null
  for (const f of _self._p_fidgets) _self._p_disposeActorPlanningAllocation(f)
  for (const p of _self._p_projectiles) disposeManagerSpatialAllocation(_self._p_options!.manager, p.stamp)
  _self._p_projectiles = animationFreeze([])
  npcClear(_self._p_projectileStates)
  _self._p_projectileDefaultDelay = null
  _self._p_fidgets = animationFreeze([])
  if (_self._p_sourceAttack) {
    assertAuthorityOriginalAttackPayloadCanDispose(_self._p_sourceAttack.payload)
    assertAuthorityOriginalAttackNativeCanDispose(_self._p_sourceAttack.native)
    disposeAuthorityOriginalAttackPayload(_self._p_sourceAttack.payload)
    disposeAuthorityOriginalAttackNative(_self._p_sourceAttack.native)
    _self._p_sourceAttack = null
  }
  _self._p_npcImpactMemory = createOriginalNpcImpactMemory()
  _self._p_npcImpactMemoryInitial = _self._p_npcImpactMemory
  _self._p_npcReactions = createOriginalNpcReactionState()
  _self._p_npcReactionsInitial = _self._p_npcReactions
  _self._p_npcExperience = createOriginalNpcExperienceState()
  _self._p_npcExperienceInitial = _self._p_npcExperience
  disposeOriginalPickupCounter(_self._p_pickupCounter.counter)
  const rows = _self._p_npcRows(),
    inputs = new Set<AuthorityOriginalNpcMotionInputs>()
  for (let i = 0; i < rows.length; i++) inputs.add(rows[i]!.inputs)
  for (const row of _self._p_actorRotationEnrollments.values()) if (row.kind === 'motion') inputs.add(row.inputs)
  _self._p_actorAnimation?.dispose()
  _self._p_actorAnimation = null
  _self._p_actorRotationEnrollments.clear()
  _self._p_actorAnimationServer = null
  _self._p_actorAnimationServerRead = null
  for (let i = 0; i < rows.length; i++) if (rows[i]!.run) disposeAuthorityOriginalNpcRunQueue(rows[i]!.run!.queue)
  for (let i = 0; i < rows.length; i++) disposeNpcMotion.call(rows[i]!.motion)
  for (const input of inputs) input.dispose()
  _self._p_npcMotions = new NpcOwnerMap()
  _self._p_npcRuns = new NpcOwnerMap()
  _self._p_npcExternalOrder = animationFreeze([])
  _self._p_npcSnapshotBudget = null
  _self._p_npcEnrollmentClosed = true
  _self._p_casting = null
  _self._p_npcRouteSourceServer = null
  _self._p_npcRouteSourceProof = null
  if (_self._p_animation) disposeOriginalAnimationScheduler(_self._p_animation)
  if (_self._p_npcPlanningBudget) budgetDispose.call(_self._p_npcPlanningBudget)
  _self._p_npcPlanningBudget = null
  _self._p_animation = null
  _self._p_castingAnimationGrant = null
  _self._p_actorAnimationGrant = null
  _self._p_pcCombatExitRewinds = new WeakMap()
  _self._p_pcCombatModeAvailable = false
  _self._p_pcCombatServer = null
  _self._p_pcCombatServerOwners = null
  _self._p_pcCombatCommandReservation = null
  _self._p_pcCombatCommandInvocation = null
  _self._p_pcCombatCommandAidClaim = null
  if (_self._p_pcMotion) disposeMotion(_self._p_pcMotion)
  _self._p_pcMotion = null
  _self._p_pcMotionInputs?.dispose()
  _self._p_pcMotionInputs = null
  const owned = _self._p_owned,
    pcMotionContent = _self._p_pcMotionContent
  _self._p_owned = null
  _self._p_options = null
  _self._p_pcMotionContent = null
  _self._p_loadingPcMotion = null
  _self._p_pcMotionReader?.dispose()
  _self._p_pcMotionReader = null
  pcMotionContent?.dispose()
  owned?.backend.dispose()
  owned?.pool.clear()
  owned?.modifiers.dispose()
  owned?.aid.dispose()
}
