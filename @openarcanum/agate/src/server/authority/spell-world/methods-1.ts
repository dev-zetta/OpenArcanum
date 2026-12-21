import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  evaluateOriginalDialogueAdmission,
  type OriginalDialogueAdmissionCode,
} from '../../dialogue/OriginalDialogueAdmission'
import {
  readOriginalNpcThreatMode,
} from '../../combat/OriginalNpcImpactReaction'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityResourcePhysicalActorWords,
} from '../AuthorityResources'
import {
  originalNpcTargetEligible,
  originalNpcTargetVisible,
} from '../OriginalNpcTargetDecision'
import {
  evaluateOriginalNpcHostility,
  type OriginalNpcHostilityReason,
} from '../OriginalNpcHostility'
import {
  readOriginalSocialNpcAgendaStat,
  readOriginalSocialNpcAgendaReaction,
} from '../OriginalConversationState'
import {
  readOriginalSourceActorState,
} from '../OriginalSpellActorState'
import {
  readOriginalNpcThreatState,
} from '../../combat/OriginalNpcImpactReaction'
import {
  changeOriginalNpcCombatMode,
} from '../../combat/OriginalNpcCombatMode'
import {
  readOriginalNpcExperienceState,
  readOriginalNpcExperienceActor,
  type OriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  invokeAuthorityNpcCombatEvent,
} from '../AuthorityScripts'
import {
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  type AuthorityNativeNpcDamageApplication,
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import type AuthorityScripts from '../AuthorityScripts'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialActor,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  stageOriginalSocialNpcWitnessFlags,
} from '../OriginalConversationState'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  readAuthorityOriginalActorOwnedTurn,
} from '../AuthorityOriginalActorAnimation'
import {
  type OriginalSourceActorWords,
} from '../OriginalSourceActorWords'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackPayload, {
  readAuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeActivePlanning,
  peekAuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'

import {
  interruptAuthorityOriginalActorAnimation,
} from '../AuthorityOriginalActorAnimation'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  readOriginalAnimationSchedulerCells,
} from '../OriginalAnimationScheduler'
import {
  readOriginalAttackGoalTable,
  readOriginalAttackReleaseScope,
} from '../OriginalAttackGoalRun'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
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
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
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
  npcCaptureLive,
  type AuthorityOriginalSpellWorldOptions,
  type Restore,
} from './support'
import {
  attackNativeMetadata,
  attackNativeOwners,
  attackPresentationInvalidate,
  npcRecipientCleanupPolicyRead,
  npcRecipientCombatRead,
  npcRecipientStatusClaim,
  readAuthorityOriginalSourceAttackTargetPcLeader,
  sourceExperienceValidate,
  sourceNpcNativeAdmission,
} from '../AuthorityOriginalSpellWorld'

export function _m_sourceAttackInputOwners(_self: AuthorityOriginalSpellWorld): Readonly<
  Pick<
    AuthorityOriginalSpellWorldOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'ownership' | 'catalog'
  >
> {
  const { options: o } = _self._p_scope()
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    ownership: o.ownership,
    catalog: o.catalog,
  })
}

export function _m_sourceDefenderInputBindings(_self: AuthorityOriginalSpellWorld, server: AuthorityServer, target: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(
    !_self._p_restore && !_self._p_animationRestore && !_self._p_nativeAttackRestore && !_self._p_transitioning,
    'Source restore reserves defender reads',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const b = (
    require('../AuthorityServer') as typeof import('../AuthorityServer')
  ).readAuthorityServerSourceDefenderInputBindings(server, _self, target, draft)
  for (const key of [
    'manager',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'ownership',
    'social',
  ] as const)
    check(b[key] === o[key], 'Source defender World owner differs: ' + key)
  return animationFreeze({ ...b, catalog: o.catalog, currentAid: owned.aid })
}

export function _m_validateNpcExperience(_self: AuthorityOriginalSpellWorld, input: unknown): OriginalNpcExperienceState | null {
  _self._p_scope()
  if (!_self._p_npcExperienceEnrolled || _self._p_sourceAttack) {
    check(input === null || input === undefined, 'unexpected Source experience checkpoint')
    return null
  }
  _self._p_pcCombatOwners()
  const parsed = readOriginalNpcExperienceState(input),
    seeds = _self._p_npcExperienceInitial.actors
  check(
    parsed.actors.length === seeds.length && parsed.actors.every((row, index) => row.id === seeds[index]!.id),
    'Source experience checkpoint enrollment differs',
  )
  return parsed
}

export function _m__p_prepareNpcExperienceRestore(_self: AuthorityOriginalSpellWorld, input: unknown, work: Restore): PreparedAuthorityOriginalSourceBinding | null {
  const after = animationApply(sourceExperienceValidate, _self, [input]) as OriginalNpcExperienceState | null
  if (!after) return null
  const before = _self._p_npcExperience,
    owner = new WeakRef(_self)
  let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
  const current = () => {
      const world = owner.deref()
      check(world && world._p_restore === work, 'Source experience restore owner expired')
      return world
    },
    beforeApply = () => {
      check(
        phase === 'prepared' && current()._p_npcExperience === before,
        'Source experience restore before-state changed',
      )
    }
  return animationFreeze({
    preflightApply: beforeApply,
    apply: () => {
      beforeApply()
      current()._p_npcExperience = after
      phase = 'applied'
    },
    preflightRollback: () => {
      check(
        (phase === 'prepared' || phase === 'applied') &&
          current()._p_npcExperience === (phase === 'applied' ? after : before),
        'Source experience restore rollback prefix changed',
      )
    },
    rollback: () => {
      check(
        (phase === 'prepared' || phase === 'applied') &&
          current()._p_npcExperience === (phase === 'applied' ? after : before),
        'Source experience restore rollback prefix changed',
      )
      current()._p_npcExperience = before
      phase = 'undone'
    },
    rollbackComplete: () => {
      check(
        phase === 'undone' && current()._p_npcExperience === before,
        'Source experience restore outer rewind incomplete',
      )
    },
    publish: () => {
      check(
        phase === 'applied' && current()._p_npcExperience === after,
        'Source experience restore publication prefix changed',
      )
      phase = 'published'
    },
    discard: () => {
      if (phase === 'discarded' || phase === 'published' || phase === 'undone') return
      check(phase === 'prepared', 'undo Source experience restore before discarding')
      phase = 'discarded'
    },
  })
}

export function _m_sourceDialogueInputOwners(_self: AuthorityOriginalSpellWorld): Readonly<
  Pick<
    AuthorityOriginalSpellWorldOptions,
    'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'catalog' | 'social'
  >
> {
  const { options: o } = _self._p_scope()
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    catalog: o.catalog,
    social: o.social,
  })
}

export function _m_sourceAttackTargetInputMetadata(_self: AuthorityOriginalSpellWorld, inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && pair.inputs === inputs && target === o.target,
    'actual paired input and shared Source NPC target required',
  )
  const server = npcCaptureLive(pair.server)
  check(server, 'Source target Server retired')
  const read = (require('../AuthorityServer') as typeof import('../AuthorityServer'))
    .readAuthorityOriginalSourceAttackTargetMetadata
  const metadata = read(server, _self, pair.actor, target)
  check(_self._p_sourceAttack === pair && _self._p_scope().options === o, 'Source target World changed')
  return animationFreeze({ actor: target, metadata })
}

export function _m_nativeTargetHeldGold(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): void {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope(),
    server = pair && npcCaptureLive(pair.server)
  check(
    pair && pair.inputs === inputs && o.target === target && server,
    'actual Native target Gold Source input tuple required',
  )
  ;(require('../AuthorityServer') as typeof import('../AuthorityServer')).readAuthorityNativeTargetHeldGold(
    server,
    _self,
    inputs,
    target,
    item,
    draft,
  )
}

export function _m_nativeTargetOrdinaryHeldWeight(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): number {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope(),
    server = pair && npcCaptureLive(pair.server)
  check(
    pair && pair.inputs === inputs && o.target === target && server,
    'actual Native target ordinary inventory input tuple required',
  )
  return (
    require('../AuthorityServer') as typeof import('../AuthorityServer')
  ).readAuthorityNativeTargetOrdinaryHeldWeight(server, _self, inputs, target, item, draft)
}

export function _m_npcImpactSocialEnrollment(_self: AuthorityOriginalSpellWorld, social: AuthorityOriginalSpellWorldOptions['social']) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && o.social === social, 'actual paired Native/Social World required')
  const server = npcCaptureLive(pair.server)
  check(server, 'NPC impact Server retired')
  const read = (require('../AuthorityServer') as typeof import('../AuthorityServer'))
      .findAuthorityOriginalSourceAttackTargetMetadata,
    metadata = read(server, _self, pair.actor, o.target)
  if (!metadata) return null
  const sourceFlags = metadata.actorSource.fields.NPC_FLAGS
  check(
    typeof sourceFlags === 'number' &&
      Number.isInteger(sourceFlags) &&
      sourceFlags >= 0 &&
      sourceFlags <= 0xffffffff &&
      metadata.actorSource.sourcePath === o.target.sourcePath,
    'actual NPC impact Source flag word required',
  )
  check(_self._p_sourceAttack === pair && _self._p_options === o, 'NPC impact World changed')
  return animationFreeze({ actor: o.target, metadata, sourceFlags })
}

export function _m_nativeEquipmentSocialEnrollment(_self: AuthorityOriginalSpellWorld, social: AuthorityOriginalSpellWorldOptions['social']) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && social === o.social, 'actual Native equipment/Social World required')
  const server = npcCaptureLive(pair.server)
  check(server, 'Native equipment Server retired')
  const factory = require('../AuthorityServer') as typeof import('../AuthorityServer'),
    metadata = factory.readAuthorityOriginalSourceAttackInitialMetadata(server, _self, pair.actor),
    sourceFlags = metadata.actorSource.fields.NPC_FLAGS
  check(
    typeof sourceFlags === 'number' &&
      Number.isInteger(sourceFlags) &&
      sourceFlags >= 0 &&
      sourceFlags <= 0xffffffff &&
      metadata.actorSource.sourcePath === pair.actor.sourcePath,
    'actual Native actor Source flag word required',
  )
  check(_self._p_sourceAttack === pair && _self._p_options === o, 'Native equipment World changed')
  return animationFreeze({ actor: pair.actor, metadata, sourceFlags })
}

export function _m_nativeEquipmentFlagClaim(_self: AuthorityOriginalSpellWorld, 
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    ai = _self._p_nativeMeleeAi,
    claim = _self._p_npcImpactFlagClaim,
    work = _self._p_animationWork
  check(
    pair &&
      social === o.social &&
      actor === pair.actor &&
      ai &&
      ai.actor === actor &&
      ai.source === o.target &&
      ai.draft === draft &&
      ai.work === work &&
      work &&
      work.phase === 'preparing' &&
      work.draft.deref() === draft &&
      claim &&
      claim.social === social &&
      claim.actor === actor &&
      claim.draft === draft &&
      (claim.operation === 'equipment-all' || claim.operation === 'equipment-weapon'),
    'actual completed Native recipient equipment claim required',
  )
  ai.validate()
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read =>
    check(
      read.actor() === actor && read.target() === ai.source,
      'Native recipient must retain its own primary Source view',
    ),
  )
  return animationFreeze({
    before: claim.before,
    after: claim.after,
    kind: claim.operation === 'equipment-all' ? ('all' as const) : ('weapon' as const),
  })
}

export function _m_npcImpactFlagClaim(_self: AuthorityOriginalSpellWorld, 
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_npcImpactFlagClaim,
    work = _self._p_animationWork,
    pair = _self._p_sourceAttack
  check(
    pair &&
      claim &&
      claim.social === social &&
      social === o.social &&
      claim.actor === actor &&
      actor === o.target &&
      claim.draft === draft &&
      work &&
      work.phase === 'preparing' &&
      work.draft.deref() === draft &&
      work.activeProjectileMotion,
    'active actual projectile NPC flag claim required',
  )
  _self._p_projectileContext(work, work.activeProjectileMotion.projectile, draft)
  if (
    claim.operation === 'equipment-all' ||
    claim.operation === 'equipment-weapon' ||
    claim.operation === 'tactical-throw'
  )
    check(
      _self._p_npcImmediateAiInputs?.draft === draft &&
        _self._p_npcImmediateAiInputs.actor === actor &&
        _self._p_npcImmediateAiInputs.work === work,
      'AI flag clear requires the actual immediate AI invocation',
    )
  check(_self._p_npcImpactFlagClaim === claim, 'NPC impact flag claim expired')
  return animationFreeze({ before: claim.before, after: claim.after, operation: claim.operation })
}

export function _m_npcWitnessFlagClaim(_self: AuthorityOriginalSpellWorld, 
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const pcAi = _self._p_pcStrikeAi
  if (pcAi?.flag) {
    const { options: o } = _self._p_scope(),
      inv = _self._p_pcStrikeInvocation,
      flag = pcAi.flag
    check(
      inv?.context &&
        pcAi.work === inv.work &&
        pcAi.draft === draft &&
        inv.draft === draft &&
        pcAi.actor === actor &&
        actor === o.target &&
        social === o.social &&
        pcAi.slot === null,
      'actual PC release AI flag operation required',
    )
    pcAi.validate()
    readOriginalAttackReleaseScope(inv.context)
    if (flag.operation === 'tactical-throw')
      check(
        pcAi.tactical && flag.after === (flag.before & 0xbfffffff) >>> 0,
        'actual PC release tactical-throw flag clear required',
      )
    else
      check(
        pcAi.equipment &&
          flag.operation === (pcAi.equipment.kind === 'all' ? 'equipment-all' : 'equipment-weapon') &&
          flag.after === (flag.before & ~(pcAi.equipment.kind === 'all' ? 0xc0 : 0x80)) >>> 0,
        'actual completed PC release equipment sweep required',
      )
    return animationFreeze({ ...flag })
  }
  const retaliation = _self._p_nativeRetaliation
  if (retaliation) {
    const { options: o } = _self._p_scope()
    check(
      social === o.social && actor === retaliation.actor && draft === retaliation.draft && retaliation.flag,
      'actual Native retaliation flag claim required',
    )
    retaliation.validate()
    return animationFreeze({ ...retaliation.flag })
  }
  const reset = _self._p_nativeFleeReset
  if (reset) {
    const { options: o } = _self._p_scope()
    check(
      social === o.social &&
        reset.actor === actor &&
        reset.draft === draft &&
        reset.flag &&
        reset.word === null &&
        reset.slot === null,
      'actual Native flee-reset NPC flag claim required',
    )
    reset.validate()
    return animationFreeze({ ...reset.flag })
  }
  const { options: o } = _self._p_scope(),
    mode = _self._p_npcWitnessMode
  check(
    mode && social === o.social && mode.actor === actor && mode.draft === draft && mode.flag,
    'actual witness combat-mode flag claim required',
  )
  mode.validate()
  return animationFreeze({ ...mode.flag })
}

export function _m_npcRecipientNativeStatusClaim(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    mode = _self._p_npcWitnessMode,
    w = _self._p_animationWork
  check(
    pair &&
      pair.native === native &&
      mode &&
      mode.actor === pair.actor &&
      mode.source === o.target &&
      mode.draft === draft &&
      mode.nativeStatus &&
      mode.flag === null &&
      mode.slot === null &&
      w &&
      mode.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft,
    'actual release recipient Native status invocation required',
  )
  mode.validate()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return animationFreeze({ actor: mode.actor, source: mode.source, ...mode.nativeStatus })
}

export function _m_stageNpcRecipientNativeStatusPresentation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): void {
  const claim = animationApply(npcRecipientStatusClaim, _self, [native, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['npcRecipientNativeStatusClaim']
    >,
    w = _self._p_animationWork!
  const mutation = (
      require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
    ).readAuthorityOriginalNpcRecipientStatusMutation(native, _self, draft),
    prior = w.attackPresentation?.steps,
    previous = prior?.at(-1)?.after ?? peekAuthorityOriginalAttackNativeActorState(native, _self, claim.actor)
  check(
    !w.attackStaging &&
      mutation.field === 'critterFlags' &&
      mutation.before === previous &&
      mutation.before.critterFlags === claim.before &&
      mutation.after.critterFlags === claim.after &&
      peekAuthorityOriginalAttackNativeActorState(native, _self, claim.actor, draft) === mutation.after,
    'actual ordered recipient Native status mutation required',
  )
  const steps = [...(prior ?? []), mutation]
  check(steps.length <= 4096, 'bounded Native status transition tape required')
  w.attackPresentation = animationFreeze({ ...w.attackPresentation, steps: animationFreeze(steps) })
}

export function _m_npcRecipientCombatClaim(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    ai = _self._p_nativeMeleeAi,
    w = _self._p_animationWork
  check(
    pair &&
      pair.native === native &&
      ai &&
      ai.actor === pair.actor &&
      ai.source === o.target &&
      ai.draft === draft &&
      ai.slot === null &&
      ai.combat &&
      w &&
      ai.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft,
    'actual melee recipient combat operation required',
  )
  ai.validate()
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read =>
    check(
      read.actor() === ai.actor && read.target() === ai.source,
      'recipient combat must retain its actual primary Source view',
    ),
  )
  return animationFreeze({ actor: ai.actor, source: ai.source, ...ai.combat })
}

export function _m_stageNpcRecipientCombatPresentation(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): void {
  const claim = animationApply(npcRecipientCombatRead, _self, [native, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['npcRecipientCombatClaim']
    >,
    { options: o } = _self._p_scope(),
    w = _self._p_animationWork!,
    mutation = (
      require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
    ).readAuthorityOriginalNpcRecipientCombatMutation(native, _self, draft),
    prior = w.attackPresentation?.steps,
    previous = prior?.at(-1)?.after ?? peekAuthorityOriginalAttackNativeActorState(native, _self, claim.actor)
  check(
    !w.attackStaging &&
      mutation.field === claim.field &&
      mutation.before === previous &&
      mutation.before[claim.field] === claim.before &&
      mutation.after[claim.field] === claim.after &&
      peekAuthorityOriginalAttackNativeActorState(native, _self, claim.actor, draft) === mutation.after,
    'actual ordered Native recipient combat mutation required',
  )
  w.attackStaging = true
  try {
    if (claim.field === 'currentAid')
      animationApply(attackPresentationInvalidate, o.overlayLights, [claim.actor, draft])
    const close = animationApply(npcRecipientCombatRead, _self, [native, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['npcRecipientCombatClaim']
    >
    check(
      close.field === claim.field &&
        close.operation === claim.operation &&
        close.before === claim.before &&
        close.after === claim.after &&
        _self._p_animationWork === w,
      'Native recipient combat presentation changed',
    )
    const steps = [...(prior ?? []), mutation]
    check(steps.length <= 4096, 'bounded Native recipient combat tape required')
    w.attackPresentation = animationFreeze({ ...w.attackPresentation, steps: animationFreeze(steps) })
  } finally {
    w.attackStaging = false
  }
}

export function _m__p_recipientFleeInvocation(_self: AuthorityOriginalSpellWorld, payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    ai = _self._p_nativeMeleeAi,
    w = _self._p_animationWork
  check(
    pair &&
      pair.payload === payload &&
      ai &&
      ai.actor === pair.actor &&
      ai.source === o.target &&
      ai.draft === draft &&
      ai.slot === null &&
      ai.combat === null &&
      ai.fleeRequest &&
      w &&
      ai.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft,
    'actual admitted melee recipient flee request required',
  )
  ai.validate()
  const event = w.plan.peekDue(),
    cell = event ? w.plan.cells(ai.source.sourcePath).find(c => c.key === event.key) : null
  check(
    event?.continuation &&
      event.lane === 'attack' &&
      event.subject === ai.source.sourcePath &&
      cell &&
      cell.lane === event.lane &&
      cell.subject === event.subject,
    'recipient cleanup must retain the other actor selected attack',
  )
  return animationFreeze({
    actor: ai.actor,
    source: ai.source,
    selected: event,
    selectedCell: cell,
    processingMode: _self._p_attackProcessingGate.value,
    legacyNetworkFlags: _self._p_attackRangedEnvironment.multiplayerFlags,
  })
}

export function _m_npcRecipientCleanupPolicy(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired recipient cleanup Native required')
  const routes = require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
  check(
    routes.isAuthorityOriginalRecipientFleeCleanup(token, native, _self, draft),
    'actual recipient cancellation callback required',
  )
  return _self._p_recipientFleeInvocation(pair.payload, draft)
}

export function _m_npcRecipientCleanupMotionContent(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const before = animationApply(npcRecipientCleanupPolicyRead, _self, [native, token, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['npcRecipientCleanupPolicy']
    >,
    pair = _self._p_sourceAttack!,
    server = npcCaptureLive(pair.server)
  check(server, 'actual recipient cleanup motion Server expired')
  const content = pair.readMotionContent(server, _self, pair.actor)
  const after = animationApply(npcRecipientCleanupPolicyRead, _self, [native, token, draft]) as ReturnType<
    AuthorityOriginalSpellWorld['npcRecipientCleanupPolicy']
  >
  check(
    content &&
      _self._p_sourceAttack === pair &&
      after.actor === before.actor &&
      after.source === before.source &&
      after.selected.key === before.selected.key &&
      after.selected.eventId === before.selected.eventId,
    'recipient cleanup content owner changed',
  )
  return content
}

export function _m_npcCombatScriptClaim(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, draft: ScriptTransactionDraft) {
  const pcAi = _self._p_pcStrikeAi
  if (pcAi && pcAi.slot !== null) {
    const { options: o } = _self._p_scope(),
      inv = _self._p_pcStrikeInvocation
    check(
      inv &&
        inv.context &&
        o.scripts === scripts &&
        pcAi.work === _self._p_animationWork &&
        pcAi.work === inv.work &&
        pcAi.draft === draft &&
        inv.draft === draft &&
        pcAi.actor === o.target &&
        (pcAi.source === o.player || pcAi.source === null) &&
        !_self._p_npcWitnessMode,
      'actual PC release recipient AI combat hook required',
    )
    pcAi.validate()
    readOriginalAttackReleaseScope(inv.context)
    return animationFreeze({ actor: pcAi.actor, source: pcAi.source, player: o.player, slot: pcAi.slot })
  }
  const selfAi = _self._p_npcSelfMeleeAi
  if (selfAi) {
    const { options: o } = _self._p_scope(),
      w = _self._p_animationWork
    check(
      w &&
        o.scripts === scripts &&
        selfAi.actor === o.target &&
        selfAi.work === w &&
        w.phase === 'preparing' &&
        selfAi.draft === draft &&
        (selfAi.slot === 15 || selfAi.slot === 16),
      'actual secondary self-hit combat script invocation required',
    )
    selfAi.validate()
    _self._p_assertNpcAttackCell(selfAi.row, w.plan.cells())
    return animationFreeze({ actor: selfAi.actor, source: selfAi.source, player: o.player, slot: selfAi.slot })
  }
  const reset = _self._p_nativeFleeReset
  if (reset) {
    const { options: o } = _self._p_scope()
    check(
      o.scripts === scripts &&
        reset.draft === draft &&
        reset.slot === 14 &&
        reset.flag === null &&
        reset.word === null,
      'actual Native flee-reset ExitCombat invocation required',
    )
    reset.validate()
    return animationFreeze({ actor: reset.actor, source: null, player: o.player, slot: reset.slot })
  }
  const native = _self._p_nativeMeleeAi
  if (native) {
    const { options: o } = _self._p_scope(),
      pair = _self._p_sourceAttack
    check(
      pair &&
        native.actor === pair.actor &&
        native.source === o.target &&
        native.work === _self._p_animationWork &&
        native.draft === draft &&
        o.scripts === scripts &&
        (native.slot === 15 || native.slot === 16) &&
        !_self._p_npcWitnessMode &&
        !_self._p_npcModeInvocation &&
        !_self._p_npcAiCombatInvocation,
      'actual Native recipient AI combat script invocation required',
    )
    native.validate()
    return animationFreeze({ actor: native.actor, source: native.source, player: o.player, slot: native.slot })
  }
  const witness = _self._p_npcWitnessMode
  if (witness) {
    const { options: o } = _self._p_scope()
    check(
      o.scripts === scripts &&
        witness.draft === draft &&
        (witness.slot === 13 || witness.slot === 14) &&
        !_self._p_npcModeInvocation &&
        !_self._p_npcAiCombatInvocation,
      'actual witness combat script invocation required',
    )
    witness.validate()
    return animationFreeze({ actor: witness.actor, source: witness.source, player: o.player, slot: witness.slot })
  }
  const { options: o } = _self._p_scope(),
    mode = _self._p_npcModeInvocation,
    ai = _self._p_npcAiCombatInvocation,
    claim = mode ?? ai,
    pair = _self._p_sourceAttack
  check(
    pair &&
      claim &&
      !(mode && ai) &&
      o.scripts === scripts &&
      claim.draft === draft &&
      claim.actor === o.target &&
      claim.source === pair.actor,
    'actual NPC combat script invocation required',
  )
  if (ai) {
    ai.validate()
    check(
      (ai.slot === 15 || ai.slot === 16) &&
        _self._p_npcImmediateAiInputs?.work === ai.work &&
        _self._p_npcImmediateAiInputs.draft === draft &&
        _self._p_npcImmediateAiInputs.actor === ai.actor,
      'actual immediate-AI combat hook required',
    )
  } else check(mode && (mode.slot === 13 || mode.slot === 14), 'actual NPC mode script slot required')
  _self._p_projectileContext(claim.work, claim.projectile, draft)
  check(claim.slot !== null, 'active native combat slot required')
  return animationFreeze({ actor: claim.actor, source: claim.source, player: o.player, slot: claim.slot })
}

export function _m_resetNativeFleeMode(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    pair &&
      pair.native === native &&
      w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      w.adapters.attack &&
      !_self._p_nativeFleeReset &&
      !_self._p_npcWitnessMode &&
      !_self._p_nativeMeleeAi &&
      !_self._p_npcModeInvocation &&
      !_self._p_npcAiCombatInvocation,
    'actual selected Native flee reset required',
  )
  const selected = () => {
    check(
      _self._p_sourceAttack === pair &&
        _self._p_animationWork === w &&
        w.phase === 'preparing' &&
        w.draft.deref() === draft,
      'Native flee reset World work expired',
    )
    const read = readAuthorityOriginalAttackCallback(token, native, _self, draft),
      c = read.context,
      event = read.event,
      actual = w.plan.peekDue(),
      cell = w.plan.cells(pair.actor.sourcePath).find(row => row.key === read.cell.key)
    check(
      c &&
        c.frame.goal === 52 &&
        c.state.frames[0]?.goal === 25 &&
        c.state.process?.origin === 'event' &&
        c.state.process.phase === 'callback' &&
        ((read.port === 'stopFleeAction' && c.state.currentState === 6) ||
          (read.port === 'planFlee' && c.state.currentState === 4 && (read.readScratch().path.flags & 0x20) !== 0)) &&
        event?.continuation &&
        event.key === read.cell.key &&
        event.subject === pair.actor.sourcePath &&
        event.lane === 'attack' &&
        actual?.key === event.key &&
        actual.eventId === event.eventId &&
        cell &&
        cell.slot === read.cell.slot &&
        cell.generation === read.cell.generation &&
        cell.allocationSerial === read.cell.allocationSerial,
      'actual mode2 flee-refresh callback and common allocation required',
    )
    readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  }
  selected()
  const reset = {
    work: w,
    draft,
    native,
    token,
    actor: pair.actor,
    validate: () => {
      check(_self._p_nativeFleeReset === reset, 'Native flee reset invocation expired')
      selected()
    },
    slot: null as 14 | null,
    flag: null as { before: number; after: number } | null,
    word: null as { before: number; after: number } | null,
  }
  _self._p_nativeFleeReset = reset
  try {
    withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
      const live = () => {
          reset.validate()
          check(read.actor() === pair.actor, 'actual primary Native flee actor required')
        },
        actor = (id: string | null) => {
          live()
          check(id === pair.actor.sourcePath, 'actual Native reset actor required')
          return pair.actor
        },
        missing = (name: string): never => {
          live()
          throw Object.assign(new Error('Original Native flee reset: unexpected mode0 operation ' + name), {
            code: 'UNSUPPORTED_ORIGINAL_NPC_COMBAT_MODE',
          })
        }
      const result = changeOriginalNpcCombatMode(
        {
          guard: body => draft.guard(body),
          multiplayerFlags: () => {
            live()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          intField: (id, key) => {
            const who = actor(id)
            check(
              key === 0x13 || key === 0xdb || key === 0x16 || key === 0xda || key === 0x118,
              'actual mode0 field required',
            )
            return read.intField(who, key)
          },
          setIntField: (id, key, value) => {
            const who = actor(id),
              before = read.intField(who, key) >>> 0,
              after = value >>> 0
            check(
              reset.word === null && reset.flag === null && reset.slot === null,
              'Native reset effects are nonreentrant',
            )
            if (key === 0xda) {
              check(after === (before & 0xffffbfef) >>> 0, 'actual4AABE0 mode0 DA clear required')
              reset.word = { before, after }
              try {
                ;(
                  require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
                ).stageAuthorityOriginalNativeFleeReset(native, _self, token, draft)
              } finally {
                reset.word = null
              }
            } else {
              check(
                [
                  (before & 0xefffffff) >>> 0,
                  (before & 0xfffffffe) >>> 0,
                  ((before & 0xfffffffe) | 0x1000000) >>> 0,
                ].includes(after),
                'actual mode0 NPC flag transition required',
              )
              reset.flag = { before, after }
              try {
                stageOriginalSocialNpcWitnessFlags(o.social, _self, who, draft)
              } finally {
                reset.flag = null
              }
            }
            live()
            check(
              read.intField(who, key) >>> 0 === after,
              'mode0 flag write was not observed in its primary Source view',
            )
          },
          combatScript: (id, source, event) => {
            actor(id)
            check(
              source === null && event === 14 && reset.slot === null && reset.word === null && reset.flag === null,
              'actual mode0 NULL-source ExitCombat call required',
            )
            reset.slot = 14
            try {
              invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
            } finally {
              reset.slot = null
            }
            live()
          },
          setObjectField: () => missing('focus writer'),
          leader: () => missing('leader query'),
          leaderHasTrait: () => missing('leader trait'),
          combatAiEnabled: () => missing('combat enable'),
          speechCallbackEnabled: () => missing('speech callback'),
          canAct: () => missing('action eligibility'),
          surrenderSpeech: () => missing('surrender speech'),
          stopCombat: () => missing('combat exit'),
          actorSound: () => missing('sound output'),
          reaction: () => missing('reaction'),
          hostilityThreshold: () => missing('hostility threshold'),
          adjustReaction: () => missing('reaction adjustment'),
        },
        pair.actor.sourcePath,
        0,
        null,
        false,
      )
      live()
      check(result.mode === 0 && result.soundId === null, 'actual mode0 reset completion required')
    })
  } finally {
    _self._p_nativeFleeReset = null
  }
}

export function _m_nativeFleeResetWordClaim(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    reset = _self._p_nativeFleeReset
  check(
    pair &&
      pair.native === native &&
      reset &&
      reset.native === native &&
      reset.token === token &&
      reset.draft === draft &&
      reset.actor === pair.actor &&
      reset.word &&
      reset.flag === null &&
      reset.slot === null,
    'actual Native mode0 word operation required',
  )
  reset.validate()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return animationFreeze({ actor: reset.actor, ...reset.word })
}

export function _m_npcDamageScriptClaim(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_npcDamageInvocation,
    pair = _self._p_sourceAttack
  check(
    pair &&
      claim &&
      o.scripts === scripts &&
      claim.draft === draft &&
      claim.actor === o.target &&
      claim.source === pair.actor,
    'actual NPC damage script invocation required',
  )
  _self._p_projectileContext(claim.work, claim.projectile, draft)
  const operation = claim.work.activeProjectileMotion?.impact
  check(
    operation && operation.applying && operation.context === claim.context,
    'actual initialized NPC damage context required',
  )
  return animationFreeze({ actor: claim.actor, source: claim.source, player: o.player })
}

export function _m_nativeNpcDamageClaim(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: AuthorityNativeNpcDamage,
  context: OriginalCombatContext,
  prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_npcDamageApplicationInvocation,
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      claim &&
      claim.coordinator === coordinator &&
      claim.context === context &&
      claim.prepared === prepared &&
      claim.draft === draft,
    'actual initialized Native defender damage application required',
  )
  const review = () => {
    check(
      _self._p_npcDamageApplicationInvocation === claim && _self._p_sourceAttack === pair,
      'Native defender damage application expired',
    )
    _self._p_projectileContext(claim.work, claim.projectile, draft)
    check(
      claim.work.activeProjectileMotion?.impact?.applying === true &&
        claim.work.activeProjectileMotion.impact.context === context,
      'actual applying NPC impact required',
    )
  }
  review()
  let settersCompleted = false
  return animationFreeze({
    actor: o.target,
    attacker: pair.actor,
    critterFlags: claim.critterFlags,
    readPcLeader: () => {
      review()
      return readAuthorityOriginalSourceAttackTargetPcLeader(_self, native, o.target, draft)
    },
    afterSetters: (application: AuthorityNativeNpcDamageApplication) => {
      review()
      check(!settersCompleted, 'once-only defender HP/FT/Poison completion required')
      settersCompleted = true
      claim.afterSetters(application)
    },
  })
}

export function _m_sourceNpcExperience(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && pair.inputs === inputs && target === o.target && target !== pair.actor,
    'actual declared NPC experience reader required',
  )
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  readAuthorityResourceActor(o.resources, target, draft)
  const work = _self._p_animationWork,
    state =
      draft && work?.draft.deref() === draft && ['preparing', 'sealed'].includes(work.phase)
        ? work.npcExperienceAfter
        : _self._p_npcExperience
  return readOriginalNpcExperienceActor(state, target.sourcePath).experiencePool
}

export function _m_sourceAttackTargetPcLeader(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): string | null {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair && pair.native === native, 'actual paired Native target leader reader required')
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, scope =>
    check(
      scope.target() === target && scope.intField(target, 0x14f) === 16,
      'actual selected NPC target leader read required',
    ),
  )
  check(owners.player === o.player, 'Native target leader belongs to another World')
  const social = o.social,
    capture = () =>
      captureOriginalSocialCombatLinks(
        social,
        { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
        draft,
        target.sourcePath,
      )
  let cap = capture(),
    open = true
  const close = () => {
    if (open) {
      open = false
      disposeOriginalSocialPlanningLeader(social, cap)
    }
  }
  try {
    const read = () => {
      check(open && _self._p_sourceAttack === pair && _self._p_scope().options === o, 'Native target leader view expired')
      return readOriginalSocialCombatLinks(social, cap, draft).pcLeaderId
    }
    const leader = read()
    const work = _self._p_animationWork,
      motion = work?.activeProjectileMotion
    if (work && motion && work.draft.deref() === draft && work.phase === 'preparing') {
      const prior = motion.withSocialChange,
        refresh = (write: () => void) => {
          _self._p_projectileContext(work, motion.projectile, draft)
          const before = readOriginalSocialCombatLinks(social, cap, draft)
          check(open && before.pcLeaderId === leader, 'Native target leader view expired before Social transition')
          close()
          write()
          cap = capture()
          open = true
          check(
            JSON.stringify(readOriginalSocialCombatLinks(social, cap, draft)) === JSON.stringify(before),
            'Native target party links changed during Social transition',
          )
        }
      motion.withSocialChange = write => (prior ? prior(() => refresh(write)) : refresh(write))
    }
    draft.enlist({
      preflightApply: () => {
        check(read() === leader, 'Native target PC leader changed')
      },
      apply() {},
      rollback: close,
      publish: close,
      discard: close,
    })
    return leader === o.player.id ? o.player.sourcePath : leader
  } catch (error) {
    close()
    throw error
  }
}

export function _m_sourceActorWords(_self: AuthorityOriginalSpellWorld, 
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceActorWords {
  const { options: o } = _self._p_scope()
  check(resources === o.resources, 'Source words require their actual Resource owner')
  const reading = readAuthorityResourceActor(resources, actor, draft)
  check(reading.profile !== 'owned-combat', 'Source words require a genuine Source resource actor')
  if (actor === o.player)
    return animationFreeze({
      critterFlags: _self.sourceCombatState(draft).pcCritterFlags,
      critterFlags2: 0,
      spellFlags: 0,
    })
  const attack = _self._p_sourceAttack
  if (attack && actor === attack.actor) {
    const state = peekAuthorityOriginalAttackNativeActorState(attack.native, _self, actor, draft)
    return animationFreeze({
      critterFlags: state.critterFlags,
      critterFlags2: state.critterFlags2,
      spellFlags: state.spellFlags,
    })
  }
  const reaction =
    draft &&
    _self._p_animationWork?.draft.deref() === draft &&
    ['preparing', 'sealed'].includes(_self._p_animationWork.phase)
      ? _self._p_animationWork.npcReactionAfter
      : _self._p_npcReactions
  const state = reaction.actors.find(row => row.id === actor.sourcePath)
  if (state) return animationFreeze({ critterFlags: state.critterFlags, critterFlags2: 0, spellFlags: 0 })
  // Other admitted actors retain their actual physical Source words, including
  // Sogg's NoFlee and current Social C2 markers. A neutral default loses them.
  return readAuthorityResourcePhysicalActorWords(o.resources, actor, draft)
}

export function _m_pcTheftScriptClaim(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, draft: ScriptTransactionDraft) {
  const claim = _self._p_pcTheftHook,
    { options: o } = _self._p_scope()
  check(claim && scripts === o.scripts && claim.draft === draft, 'actual selected PC theft hook required')
  claim.validate()
  return animationFreeze({
    actor: claim.actor,
    source: o.player,
    target: claim.target,
    player: o.player,
    slot: 11 as const,
  })
}

export function _m_pcTheftTurnClaim(_self: AuthorityOriginalSpellWorld, payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    claim = _self._p_pcTheftResponse,
    w = _self._p_animationWork
  check(
    pair &&
      pair.payload === payload &&
      claim &&
      claim.actor === pair.actor &&
      claim.source === o.player &&
      claim.draft === draft &&
      claim.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      claim.turnDirection !== null,
    'actual PC theft recipient turn constructor required',
  )
  claim.validate()
  const state = peekAuthorityOriginalAttackNativeActorState(pair.native, _self, claim.actor, draft),
    canAct = claim.canAct()
  check(
    o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'actual realtime theft facing policy required',
  )
  claim.validate()
  return animationFreeze({
    actor: claim.actor,
    source: claim.source,
    requested: claim.turnDirection,
    rotation: (state.currentAid >>> 11) & 7,
    canAct,
    clockNative: w.plan.view().clockNative,
  })
}

export function _m_npcResponseState(_self: AuthorityOriginalSpellWorld) {
  _self._p_scope()
  check(
    (!_self._p_animationWork || _self._p_animationWork.phase === 'applied') &&
      !_self._p_nativeAttackRestore &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_transitioning,
    'committed NPC response observation required',
  )
  return animationFreeze({ memory: _self._p_npcImpactMemory, reactions: _self._p_npcReactions })
}

export function _m_prepareSourceDialogueNpcAdmission(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalDialogueAdmissionCode {
  const { options: o, owned } = _self._p_scope()
  check(
    listener === o.player &&
      !_self._p_dialogueAdmission &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Source NPC dialogue admission required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, listener, draft, (review, prepareHybridInterruption) => {
      // Preserve the defining Native defender owner when that role exists.
      // Other Source NPCs never borrow its inputs or impersonate its target.
      const pair = _self._p_sourceAttack
      if (pair && speaker === o.target)
        return animationApply(sourceNpcNativeAdmission, _self, [server, pair.native, speaker, listener, draft])
      const core = _self._p_animation,
        revision = _self._p_animationRevision
      check(
        core && o.realtime === true && _self._p_attackRangedEnvironment.multiplayerFlags === 0,
        'Source NPC admission requires its actual offline common scheduler',
      )
      _self._p_dialogueAdmission = true
      const prefix = () => {
          const now = _self._p_scope()
          check(
            now.options === o &&
              now.owned === owned &&
              _self._p_animation === core &&
              !_self._p_restore &&
              !_self._p_animationRestore &&
              !_self._p_nativeAttackRestore &&
              !_self._p_transitioning,
            'Source NPC dialogue input owner changed',
          )
        },
        live = () => {
          check(_self._p_dialogueAdmission, 'Source NPC dialogue invocation expired')
          prefix()
          review()
        },
        same = (id: string) => {
          live()
          check(id === speaker.sourcePath, 'actual Source dialogue speaker required')
        },
        state = () => {
          live()
          const value = readOriginalSourceActorState(o.resources, speaker, draft)
          live()
          return value
        },
        npcFlags = () => {
          live()
          const cap = captureOriginalSocialCombatLinks(
            o.social,
            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            speaker.sourcePath,
          )
          try {
            const flags = readOriginalSocialCombatNpcFlags(o.social, cap, draft)
            live()
            return flags.npcFlags
          } finally {
            disposeOriginalSocialPlanningLeader(o.social, cap)
          }
        },
        query = () => {
          live()
          const work = _self._p_animationWork
          check(
            !work || (work.phase === 'preparing' && work.draft.deref() === draft),
            'Source dialogue requires its current animation draft',
          )
          const handle = animationApply(animationReferenceHandle, o.references, [speaker])
          check(
            handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === speaker,
            'Source dialogue Reference allocation changed',
          )
          const slots: OriginalActorGoalSlot[] = [],
            headers: OriginalActorGoalHeader[] = [],
            cells = work ? work.plan.cells() : readOriginalAnimationSchedulerCells(core)
          for (const cell of cells.filter(row => row.subject === speaker.sourcePath)) {
            check(
              cell.lane === 'turn' && _self._p_actorAnimation,
              'Source dialogue interruption requires the defining ' + cell.lane + ' goal owner',
            )
            const slot = readAuthorityOriginalActorOwnedTurn(_self._p_actorAnimation, _self, cell.key, draft)
            check(
              slot.slot === cell.slot && slot.actor.low === handle.low && slot.actor.high === handle.high,
              'Source dialogue turn/Common allocation differs',
            )
            slots.push(slot)
          }
          if (slots.length) {
            const h = readOriginalAttackGoalTable(53).header
            headers.push(
              animationFreeze({
                goal: 53,
                priority: h[1]!,
                header8: h[2]!,
                aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
              }),
            )
          }
          return { handle, slots, headers, cells }
        }
      try {
        const result = evaluateOriginalDialogueAdmission(
          {
            guard: body => draft.guard(body),
            objectFlags: id => {
              same(id)
              return state().objectFlags
            },
            objectType: id => {
              same(id)
              return state().type
            },
            critterFlags: id => {
              same(id)
              return state().critterFlags
            },
            spellFlags: id => {
              same(id)
              return state().spellFlags
            },
            hasActiveSpell: (id, definition) => {
              same(id)
              check(_self._p_casting, 'actual Source casting owner required')
              animationApply(_self._p_sourceDialogueSpellAbsent, _self._p_casting, [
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
              live()
              return false
            },
            currentHitPoints: id => {
              same(id)
              return state().resources.hitPoints
            },
            currentFatigue: id => {
              same(id)
              return state().resources.fatiguePoints
            },
            aiMode: id => {
              same(id)
              return readOriginalNpcThreatMode(
                {
                  guard: body => draft.guard(body),
                  intField: (_id, key) => (key === 0xda ? state().critterFlags : npcFlags()),
                },
                id,
              )
            },
            interrupt: (id, priority, secondary, forced) => {
              same(id)
              check(
                priority === 2 && secondary === 0 && forced === 0,
                'actual4AD800 priority2/secondary0/forced0 required',
              )
              prepareHybridInterruption()
              const initial = query()
              if (initial.slots.length === 0) {
                draft.enlist({
                  preflightApply: () => {
                    prefix()
                    check(_self._p_animationRevision === revision, 'empty Source dialogue scheduler prefix changed')
                  },
                  apply() {},
                  rollback() {},
                })
                return 1
              }
              return interruptOriginalActorGoalSlots(initial.handle, priority, secondary, forced, {
                guard: body => draft.guard(body),
                legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                slots: () => query().slots,
                interrupt: (slot, p) => {
                  const current = query(),
                    actual = current.slots.find(row => row.slot === slot.slot),
                    cell = current.cells.find(row => row.subject === speaker.sourcePath && row.slot === slot.slot),
                    work = _self._p_animationWork
                  check(
                    actual &&
                      cell &&
                      actual.flags === slot.flags &&
                      actual.goalDepth === slot.goalDepth &&
                      actual.currentGoal === slot.currentGoal &&
                      actual.rootGoal === slot.rootGoal,
                    'Source dialogue physical interruption slot changed',
                  )
                  const decision = decideOriginalActorGoalInterrupt(
                    actual,
                    p,
                    0,
                    work?.plan.view().inFlight?.slot ?? -1,
                    current.headers,
                  )
                  if (decision.nativeReturn === 0 || decision.action === 'keep-header8') return decision.nativeReturn
                  check(
                    decision.action === 'cancel-and-cleanup' && cell.lane === 'turn' && _self._p_actorAnimation,
                    'Source dialogue interruption requires its defining continuation owner',
                  )
                  const accepted = interruptAuthorityOriginalActorAnimation(
                    _self._p_actorAnimation,
                    speaker.sourcePath,
                    p,
                    0,
                    0,
                    draft,
                  )
                  live()
                  check(
                    !query().cells.some(row => row.key === cell.key),
                    'Source dialogue turn cleanup retained its allocation',
                  )
                  return accepted
                },
              }) as 0 | 1
            },
            currentInterlocutor: id => {
              same(id)
              const current = readOriginalSocialCurrentInterlocutor(o.social, id, draft)
              live()
              return current
            },
            sameObject: (left, right) => {
              live()
              const canonical = (id: string) => (id === listener.sourcePath ? listener.id : id)
              return canonical(left) === canonical(right)
            },
          },
          speaker.sourcePath,
          listener.id,
        )
        live()
        draft.enlist({ preflightApply: prefix, apply() {}, rollback() {} })
        return result
      } finally {
        _self._p_dialogueAdmission = false
      }
    }),
  )
}

export function _m_prepareNativeDialogueAdmission(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalDialogueAdmissionCode {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      speaker === o.target &&
      listener === o.player &&
      !_self._p_dialogueAdmission &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue admission tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  return draft.guard(() => {
    _self._p_dialogueAdmission = true
    const live = () => {
        const now = _self._p_scope()
        check(
          _self._p_dialogueAdmission &&
            _self._p_sourceAttack === pair &&
            now.options === o &&
            now.owned === owned &&
            speaker === o.target &&
            listener === o.player,
          'Native dialogue admission owner changed',
        )
      },
      same = (id: string) => {
        live()
        check(id === speaker.sourcePath, 'actual dialogue speaker required')
      },
      read = <T>(body: (scope: AuthorityOriginalSourceAttackReadScope) => T): T => {
        live()
        const value = withAuthorityOriginalSourceAttackInputs(
          pair.inputs,
          draft,
          scope => {
            check(
              scope.target() === speaker && scope.actor() === pair.actor,
              'actual dialogue Source Input pair required',
            )
            return body(scope)
          },
          speaker,
        )
        live()
        return value
      }
    try {
      return evaluateOriginalDialogueAdmission(
        {
          guard: body => draft.guard(body),
          objectFlags: id => {
            same(id)
            return read(scope => scope.intField(speaker, 0x13))
          },
          objectType: id => {
            same(id)
            return read(scope => scope.intField(speaker, 0x14f))
          },
          critterFlags: id => {
            same(id)
            return read(scope => scope.intField(speaker, 0xda))
          },
          spellFlags: id => {
            same(id)
            return read(scope => scope.intField(speaker, 0x14))
          },
          hasActiveSpell: (id, definition) => {
            same(id)
            check(_self._p_casting, 'actual Source casting owner required')
            AuthorityOriginalSpellCasting.prototype.assertDialogueSpellAbsent.call(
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
              definition,
              draft,
            )
            live()
            return false
          },
          currentHitPoints: id => {
            same(id)
            return read(scope => scope.resources(speaker).hitPoints)
          },
          currentFatigue: id => {
            same(id)
            return read(scope => scope.resources(speaker).fatiguePoints)
          },
          aiMode: id => {
            same(id)
            return read(scope =>
              readOriginalNpcThreatMode(
                { guard: body => draft.guard(body), intField: (_actor, field) => scope.intField(speaker, field) },
                id,
              ),
            )
          },
          interrupt: (id, priority, secondary, forced) => {
            same(id)
            check(priority === 2 && secondary === 0 && forced === 0, 'actual4AD800 interruption arguments required')
            const core = _self._p_animation,
              revision = _self._p_animationRevision,
              existing = _self._p_animationWork
            check(core && !_self._p_animationRestore, 'actual complete common animation registry required')
            if (
              !(existing ? existing.plan.cells() : readOriginalAnimationSchedulerCells(core)).some(
                cell => cell.subject === id,
              )
            ) {
              draft.enlist({
                preflightApply: () => {
                  const now = _self._p_scope()
                  check(
                    now.options === o &&
                      now.owned === owned &&
                      _self._p_sourceAttack === pair &&
                      _self._p_animation === core &&
                      _self._p_animationRevision === revision,
                    'empty dialogue priority registry prefix changed',
                  )
                },
                apply() {},
                rollback() {},
              })
              return 1
            }
            const work = _self._p_animationDraft(draft),
              initial = _self._p_defenderGoalSlots(work, speaker)
            return interruptOriginalActorGoalSlots(initial.handle, priority, secondary, forced, {
              guard: body => draft.guard(body),
              legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              slots: () => {
                live()
                return _self._p_defenderGoalSlots(work, speaker).slots
              },
              interrupt: (slot, p) => {
                live()
                const query = _self._p_defenderGoalSlots(work, speaker),
                  actual = query.slots.find(row => row.slot === slot.slot),
                  cell = work.plan.cells(id).find(row => row.slot === slot.slot),
                  event = work.plan.view().inFlight
                check(
                  actual &&
                    cell &&
                    actual.flags === slot.flags &&
                    actual.goalDepth === slot.goalDepth &&
                    actual.currentGoal === slot.currentGoal &&
                    actual.rootGoal === slot.rootGoal,
                  'dialogue interruption physical slot changed',
                )
                const decision = decideOriginalActorGoalInterrupt(actual, p, 0, event?.slot ?? -1, query.headers)
                if (decision.nativeReturn === 0 || decision.action === 'keep-header8') return decision.nativeReturn
                check(
                  cell.lane === 'turn' && decision.action === 'cancel-and-cleanup' && _self._p_actorAnimation,
                  'dialogue interruption requires its defining ' + cell.lane + ' cleanup owner',
                )
                const result = interruptAuthorityOriginalActorAnimation(_self._p_actorAnimation, id, p, 0, 0, draft)
                live()
                check(
                  !work.plan.cells(id).some(row => row.key === cell.key),
                  'dialogue turn interruption retained its allocation',
                )
                return result
              },
            }) as 0 | 1
          },
          currentInterlocutor: id => {
            same(id)
            const value = readOriginalSocialCurrentInterlocutor(o.social, id, draft)
            live()
            return value
          },
          sameObject: (left, right) => {
            live()
            const canonical = (id: string) => (id === o.player.sourcePath ? o.player.id : id)
            return canonical(left) === canonical(right)
          },
        },
        speaker.sourcePath,
        listener.id,
      )
    } finally {
      _self._p_dialogueAdmission = false
    }
  })
}

export function _m_readSourceDialogueHostility(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalNpcHostilityReason {
  const { options: o, owned } = _self._p_scope()
  check(
    listener === o.player &&
      !_self._p_dialogueHostility &&
      !_self._p_dialogueAdmission &&
      !_self._p_dialogueActors &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Source dialogue hostility owner required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, listener, draft, review => {
      const current = (who: AuthorityEntity) => {
          review()
          check(who === speaker || who === listener, 'actual Source hostility actor required')
          return readOriginalSourceActorState(o.resources, who, draft)
        },
        npcFlags = (who: AuthorityEntity) => {
          current(who)
          check(who === speaker, 'actual Source NPC flags required')
          const cap = captureOriginalSocialCombatLinks(
            o.social,
            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            speaker.sourcePath,
          )
          try {
            return readOriginalSocialCombatNpcFlags(o.social, cap, draft).npcFlags
          } finally {
            disposeOriginalSocialPlanningLeader(o.social, cap)
          }
        }
      return _self._p_readDialogueHostility(speaker, listener, draft, {
        review,
        prefix: () => {
          const now = _self._p_scope()
          check(now.options === o && now.owned === owned, 'Source hostility World prefix changed')
        },
        life: who => current(who).resources,
        at: who => current(who).location,
        field: (who, key) => {
          const state = current(who)
          if (key === 0x13) return state.objectFlags
          if (key === 0x14f) return state.type
          if (key === 0xda) return state.critterFlags
          if (key === 0x14) return state.spellFlags
          if (key === 0x118) return npcFlags(who)
          const source = originalSocialActor(o.catalog, who.sourcePath)
          if (key === 0x16) return source.prototype
          if (key === 0x11a) {
            check(who === speaker && source.type === 'Npc', 'actual Source NPC AI packet required')
            return originalSocialInt(source, 'NPC_AI_DATA')
          }
          throw Error('Source dialogue hostility requires its defining field ' + key.toString(16) + ' owner')
        },
      })
    }),
  )
}

export function _m_readNativeDialogueHostility(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalNpcHostilityReason {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      speaker === o.target &&
      listener === o.player &&
      !_self._p_dialogueHostility &&
      !_self._p_dialogueAdmission &&
      !_self._p_dialogueActors &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue hostility tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  const read = <T>(who: AuthorityEntity, body: (scope: AuthorityOriginalSourceAttackReadScope) => T): T =>
      withAuthorityOriginalSourceAttackInputs(
        pair.inputs,
        draft,
        scope => {
          check(
            scope.target() === who && scope.actor() === pair.actor,
            'actual dialogue hostility Source pair required',
          )
          return body(scope)
        },
        who,
      ),
    review = () => {
      check(
        _self._p_sourceAttack === pair && speaker === o.target && listener === o.player,
        'Native dialogue hostility owner changed',
      )
    }
  return _self._p_readDialogueHostility(speaker, listener, draft, {
    review,
    prefix: review,
    field: (who, key) => read(who, scope => scope.intField(who, key)),
    life: who => read(who, scope => scope.resources(who)),
    at: who => read(who, scope => scope.location(who)),
  })
}

export function _m__p_readDialogueHostility(_self: AuthorityOriginalSpellWorld, 
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
  ports: Readonly<{
    review(): void
    prefix(): void
    field(who: AuthorityEntity, key: number): number
    life(who: AuthorityEntity): Readonly<{ hitPoints: number; fatiguePoints: number }>
    at(who: AuthorityEntity): Readonly<{ low: number; high: number }>
  }>,
): OriginalNpcHostilityReason {
  const { options: o, owned } = _self._p_scope()
  return draft.guard(() => {
    _self._p_dialogueHostility = true
    const missing = (name: string): never => {
        throw Error('Original dialogue hostility requires ' + name)
      },
      live = () => {
        const now = _self._p_scope()
        check(
          _self._p_dialogueHostility && now.options === o && now.owned === owned && listener === o.player,
          'dialogue hostility owner changed',
        )
        ports.review()
      },
      selected = (who: AuthorityEntity) => {
        live()
        check(who === speaker || who === listener, 'actual dialogue hostility actor required')
        return who
      },
      id = (who: AuthorityEntity) => (selected(who) === listener ? listener.id : speaker.sourcePath),
      resolve = (key: string | null): AuthorityEntity | null => {
        live()
        if (key === null) return null
        if (key === listener.id || key === listener.sourcePath) return listener
        if (key === speaker.sourcePath) return speaker
        return missing('the current party/focus actor ' + key)
      },
      field = (who: AuthorityEntity, key: number) => {
        selected(who)
        const value = ports.field(who, key)
        live()
        return value
      },
      life = (who: AuthorityEntity) => {
        selected(who)
        const value = ports.life(who)
        live()
        return value
      },
      at = (who: AuthorityEntity) => {
        selected(who)
        const value = ports.at(who)
        live()
        return value
      },
      links = (who: AuthorityEntity) => {
        const cap = captureOriginalSocialCombatLinks(
          o.social,
          { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
          draft,
          id(who),
        )
        try {
          live()
          return readOriginalSocialCombatLinks(o.social, cap, draft)
        } finally {
          disposeOriginalSocialPlanningLeader(o.social, cap)
        }
      },
      stat = (who: AuthorityEntity, index: 4 | 19) => {
        const value = readOriginalSocialNpcAgendaStat(o.social, id(who), index, draft)
        live()
        return value
      },
      threat = (who: AuthorityEntity) => {
        check(selected(who) === speaker, 'actual NPC threat-state reader required')
        const w = _self._p_animationWork,
          state =
            w && w.draft.deref() === draft && ['preparing', 'sealed'].includes(w.phase)
              ? w.npcReactionAfter
              : _self._p_npcReactions,
          current = state.actors.find(row => row.id === speaker.sourcePath),
          source = originalSocialActor(o.catalog, speaker.sourcePath)
        const result = readOriginalNpcThreatState(
          {
            guard: body => draft.guard(body),
            intField: (_id, key) => field(who, key),
            objectField: (_id, key) =>
              current
                ? key === 0xe6
                  ? current.fleeingFromId
                  : current.combatFocusId
                : originalSocialReference(source, key === 0xe6 ? 'CRITTER_FLEEING_FROM' : 'NPC_COMBAT_FOCUS'),
          },
          speaker.sourcePath,
        )
        live()
        return animationFreeze({ mode: result.mode, focus: resolve(result.focus) })
      }
    try {
      const result = evaluateOriginalNpcHostility(
        {
          guard: body => draft.guard(body),
          eligible: (observer, target) =>
            originalNpcTargetEligible(
              {
                guard: body => draft.guard(body),
                intField: field,
                leader: who => resolve(links(who).leaderId),
                dead: who => originalCritterIsDead(life(who).hitPoints),
                unconscious: who =>
                  originalCritterIsUnconscious(who, {
                    guard: body => draft.guard(body),
                    objectType: a => field(a, 0x14f),
                    critterFlags: a => field(a, 0xda),
                    currentFatigue: a => life(a).fatiguePoints,
                  }),
                nearbyTarget: () => missing('4AB460 unconscious target alternatives'),
                visible: (a, b) =>
                  originalNpcTargetVisible(
                    {
                      intField: field,
                      targetException: () => missing('44E830 invisible target exceptions'),
                      combatModeActive: who => {
                        const type = field(who, 0x14f)
                        return (type === 15 || type === 16) && (field(who, 0xda) & 0x40000) !== 0
                      },
                    },
                    a,
                    b,
                  ),
                intelligence: who => stat(who, 4),
                destroyedNoncritter: () => missing('43F630 noncritter destruction'),
                distance: (a, b) => {
                  const first = at(a),
                    second = at(b)
                  return BigInt(Math.max(Math.abs(first.low - second.low), Math.abs(first.high - second.high)))
                },
                sneaking: who => {
                  const type = field(who, 0x14f)
                  return (type === 15 || type === 16) && (field(who, 0xda) & 1) !== 0
                },
                prowlingTraining: () => missing('4C60C0 Prowling training'),
                perceptionBlocked: () => missing('4AF260 concealed-target perception'),
              },
              observer,
              target,
            ),
          pcLeader: who => resolve(links(who).pcLeaderId),
          intField: field,
          willKillOnSight: (target, observer) => {
            check(
              selected(observer) === speaker && selected(target) === listener,
              'actual WillKos22 actor order required',
            )
            //441980 invokes the observer's event22. A previous nested hook may
            //have removed/replaced it, so committed peekBinding is insufficient.
            const binding = draft.attachmentBinding(speaker.sourcePath + '#22')
            if (binding === null) {
              live()
              return true
            }
            const result = draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: binding.id,
              attachmentPoint: 22,
              triggererId: listener.id,
              attacheeId: speaker.sourcePath,
              playerId: listener.id,
            })
            live()
            return result
          },
          threat,
          killOnSightExempt: () => missing('45D110 KOS allegiance'),
          packet: who => {
            selected(who)
            const packetId = field(who, 0x11a)
            assertOriginalSocialCatalog(o.catalog)
            const row = o.catalog.aiPackets.rows.find(row => row.id === packetId)
            check(row, 'actual Source hostility AI packet required')
            return row.values
          },
          reaction: (observer, target) => {
            check(
              selected(observer) === speaker && selected(target) === listener,
              'actual hostility reaction pair required',
            )
            const value = readOriginalSocialNpcAgendaReaction(o.social, speaker.sourcePath, draft)
            live()
            return value
          },
          alignment: who => stat(who, 19),
          fooledByDecoy: (observer, target) =>
            !originalCritterIsDead(life(target).hitPoints) && stat(observer, 4) < 5 && field(target, 0x16) === 0x1a3f,
          threatensObserver: () => missing('4AE3A0 fighting-target allegiance'),
          classification: () => missing('45D010 classification'),
          monstrous: () => missing('45F730 monster target'),
          leader: who => resolve(links(who).leaderId),
          followedThreatHandled: () => missing('4ADCC0 fighting-target party propagation'),
        },
        speaker,
        listener,
      )
      live()
      draft.enlist({
        preflightApply: () => {
          const now = _self._p_scope()
          check(now.options === o && now.owned === owned, 'dialogue hostility owner prefix changed')
          ports.prefix()
        },
        apply() {},
        rollback() {},
      })
      return result
    } finally {
      _self._p_dialogueHostility = false
    }
  })
}

export function _m_assertNativeDialogueVicinityServices(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    _self._p_dialogueCombatExit &&
      pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      player === o.player,
    'actual active Native dialogue vicinity read required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
}

export function _m_canSourceDialoguePlayerExitCombat(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope()
  check(
    player === o.player && _self._p_pcMotion && _self._p_pcMotionContent && !_self._p_sourceDialogueCombatExit,
    'actual unreserved Source combat-exit reader required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() =>
    _self._p_sourceDialoguePlayerScope(server, _self, player, draft, review => {
      const invocation = { token: animationFreeze({}), server, player, draft }
      _self._p_sourceDialogueCombatExit = invocation
      try {
        review()
        const result = _self._p_canDialoguePlayerExitCombat(server, player, draft, null, invocation.token)
        review()
        return result
      } finally {
        _self._p_sourceDialogueCombatExit = null
      }
    }),
  )
}

export function _m_assertSourceDialogueVicinityServices(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  token: object,
): void {
  const invocation = _self._p_sourceDialogueCombatExit
  _self._p_scope()
  check(
    _self._p_dialogueCombatExit &&
      invocation &&
      invocation.server === server &&
      invocation.player === player &&
      invocation.draft === draft &&
      invocation.token === token,
    'actual active Source dialogue vicinity read required',
  )
  animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
}

export function _m_canNativeDialoguePlayerExitCombat(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      player === o.player &&
      !_self._p_dialogueCombatExit &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue combat-exit tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  return _self._p_canDialoguePlayerExitCombat(server, player, draft, native, null)
}
