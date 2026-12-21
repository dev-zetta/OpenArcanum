import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import type {
  OriginalNpcRotationArtContent,
} from '../OriginalNpcRotationArtContent'
import {
  readAuthorityOriginalFollowerTurnActor,
} from '../AuthorityOriginalFollowerAi'
// SPDX-License-Identifier: GPL-3.0-or-later
import type CharacterProgression from '../CharacterProgression'
import {
  readTechnicalDegrees,
  type TechnicalDisciplineId,
} from '../../../shared/character/CharacterDisciplines'
import type {
  CharacterSkillId,
} from '../../../shared/character/CharacterSkills'
import {
  assertOriginalCharacterDisciplineBaseline,
} from '../OriginalCharacterSkillProfile'
import {
  readAuthorityNpcDestructionInputProjection,
} from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import {
  readAuthorityResourceOriginalNpcDeath,
} from '../AuthorityResources'
import {
  readOriginalSourceActorState,
} from '../OriginalSpellActorState'
import {
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialActor,
} from '../../dialogue/OriginalSocialCatalog'
import {
  originalSocialIntCell,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalSocialCampaignPrimaryStats,
} from '../OriginalConversationState'
import {
  createHash as expertiseSourceHash,
} from 'node:crypto'
import {
  originalEncumbranceLevel as effectEncumbranceLevel,
} from '../../../shared/character/OriginalEncumbrance'
import {
  withAuthorityOriginalSourceAttackInputs,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  readOriginalNpcBodyPose,
} from '../../../shared/render/OriginalNpcBodyPose'
import {
  readOriginalNpcLifecycle,
  type OriginalNpcLifecycle,
} from '../../../shared/render/OriginalNpcLifecycle'
import {
  readOriginalActorAnimationCheckpointWords,
} from '../OriginalActorAnimationPose'
import {
  readAuthorityOriginalAttackPayloadSlot,
  notifyAuthorityOriginalAttackInventory,
} from '../AuthorityOriginalAttackPayload'

import {
  readOriginalPickupCounter,
} from '../OriginalPickupCounter'
import AuthorityOriginalActorAnimation, {
  prepareAuthorityOriginalActorAnimationSharedRestore,
  prepareAuthorityOriginalActorAnimationSharedRegistration,
} from '../AuthorityOriginalActorAnimation'
import {
  readAuthorityOriginalEditorSpeechFacing,
  assertAuthorityOriginalEditorBindings as assertEditor,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityOriginalNpcTurnInputs,
  readAuthorityOriginalNpcTurnRegistrationInputs,
  readAuthorityOriginalNpcTurnItemFlagsInputs,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  assertOriginalNpcMotionContentBindings,
  assertOriginalNpcMotionContentSource,
} from '../OriginalNpcMotionContent'
import {
  assertAuthoritySourceActorPoseEffects,
  assertAuthoritySourceActorPresentationEffects,
} from '../AuthorityEyeCandyPool'
import {
  assertOriginalNativeNpcArtActor,
} from '../OriginalActorArtContent'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
} from '../OriginalNpcCombatArtContent'
import {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
} from '../AuthorityAi'
import {
  type OriginalQueuedTurnRequestResult,
  type OriginalRunNativePoint,
} from '../OriginalQueuedRun'
import {
  readOriginalActorGoalPriority,
  findOriginalActorHeader8ZeroGoal,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  OwnershipTerrainFlags,
} from '../InventoryOwnership'
import InventoryOwnership from '../InventoryOwnership'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../../shared/entity/Manager'
import {
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import {
  readOriginalAttackGoalState,
} from '../OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import AuthorityOriginalPcMotion, {
  assertAuthorityOriginalPcInventoryPose,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import type Flags from '../../../shared/Flags'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import AuthorityEyeCandyPool, {
  assertAuthoritySourceSceneryEffectTargetsExcluded,
  assertAuthoritySourceActorEffectTargetsExcluded,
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
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting, {
  assertAuthoritySourceCastingActorGoalsExcluded,
  notifyAuthorityOriginalCastingInventoryChanged,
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
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakGet,
  check,
  inventoryPcIdle,
  inventorySpeedGrant,
  npcAppend,
  npcChanged,
  npcCohortRunPolicy,
  npcPriorityHeaders,
  npcRunKeys,
  npcRunOptions,
  npcRunPolicy,
  npcSize,
  pairNpcInputs,
  prepareNpcInputRegistration,
  prepareNpcInputRestore,
  type AnimationRegistration,
  type AuthorityOriginalInventoryNoGoalReading,
  type AuthorityOriginalInventorySpeedBindings,
  type AuthorityOriginalInventorySpeedReading,
  type AuthorityOriginalNpcRouteBindings,
  type AuthorityOriginalPcExpertiseSource,
  type AuthorityOriginalSpellWorldOptions,
  type Casting,
  type NpcRun,
} from './support'
import {
  assertNpcRunQueue,
  assertSpeechFacingWriters,
  attackNativeMetadata,
  attackNativeOwners,
  disposeNpcRunWorld,
  npcCorpseOwner,
  planningWorldDescriptor,
  planningWorldFreeze,
  planningWorldKeys,
  planningWorldPrototype,
  readAuthoritySourceNpcBodyOwners,
  readNpcRouteEditor,
} from '../AuthorityOriginalSpellWorld'

export function _m_reviewActorAnimationActor(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  id: string,
  draft?: ScriptTransactionDraft,
  purpose: 'turn' | 'presentation' = 'turn',
) {
  const actual = _self.readActorAnimationOwners(owner),
    { options: o, owned } = _self._p_scope(),
    row = _self._p_actorRotationEnrollments.get(id)
  check(
    o.realtime === true && o.admission instanceof AuthorityEditorSpellAdmissionWorld,
    'actual realtime mode0 Editor policy required',
  )
  check(
    row &&
      row.actor.sourcePath === id &&
      row.actor.map === o.map &&
      o.manager.entities.get(row.actor.id) === (row.actor as unknown as Entity),
    'retired actor animation allocation',
  )
  if (row.kind === 'follower') {
    check(
      !_self._p_sourceAttack && _self._p_animation && npcSize(_self._p_npcMotions) === 0 && row.server.deref(),
      'follower queue lost its exclusive noncombat writer profile',
    )
    const reading = readAuthorityOriginalFollowerTurnActor(row.owner, _self, id, draft)
    check(
      reading.server === row.server.deref() &&
        reading.actor === row.actor &&
        reading.content === row.content &&
        reading.metadata === row.metadata,
      'follower queue Source tuple changed',
    )
    if (owner.hasRetainedTurn(id, draft))
      check(reading.facts.canTurn, 'active follower turn acquired a competing goal or unsupported physical state')
    assertAuthoritySourceCastingActorGoalsExcluded(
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
      row.actor,
    )
    assertAuthoritySourceActorEffectTargetsExcluded(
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
      row.actor,
    )
    return Object.freeze({ ...row, facts: reading.facts })
  }
  if (row.kind === 'source-defender') {
    const server = row.server.deref()
    check(server, 'Source NPC body Server expired')
    const b = readAuthoritySourceNpcBodyOwners(server, _self, row.actor)
    check(
      b.content === row.content &&
        b.metadata === row.metadata &&
        b.manager === o.manager &&
        b.map === o.map &&
        b.resources === o.resources &&
        b.casting === _self._p_casting &&
        b.pool === owned.pool,
      'Source NPC body owners changed',
    )
    assertOriginalNativeNpcArtActor(row.content, {
      manager: o.manager,
      map: o.map,
      actor: row.actor,
      metadata: row.metadata,
    })
    const activity = readAuthorityAiActivity(captureAuthorityAiActivity(b.ai, row.actor), b.ai)
    check(
      !activity.managed &&
        !activity.originalFollowActive &&
        !activity.movement &&
        !activity.pendingDoor &&
        !activity.selection &&
        !activity.combatTargetId &&
        !activity.fault,
      'Source NPC body acquired a competing AI writer',
    )
    assertAuthoritySourceCastingActorGoalsExcluded(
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
      row.actor,
    )
    const policy = {
      profile: 'selected-source-salve-current-words-v1' as const,
      maps: o.maps,
      currentAid: owned.aid,
      resources: o.resources,
      scripts: o.scripts,
      lights: o.overlayLights,
    }
    // The current-words pool has a closed target set. Other enrolled bodies
    // can move independently once the pool proves it cannot target them.
    if (row.actor !== o.target) assertAuthoritySourceActorEffectTargetsExcluded(owned.pool, o.map, policy, row.actor)
    else if (purpose === 'presentation')
      assertAuthoritySourceActorPresentationEffects(owned.pool, o.map, policy, row.actor)
    else assertAuthoritySourceActorPoseEffects(owned.pool, o.map, policy, row.actor)
    const state = readOriginalSourceActorState(o.resources, row.actor, draft),
      words = _self.sourceActorWords(o.resources, row.actor, draft),
      r = readAuthorityResourceActor(o.resources, row.actor, draft)
    const canTurn =
      originalCritterCanAct(row.actor, {
        guard: body => (draft ? draft.guard(body) : body()),
        objectFlags: () => state.objectFlags,
        objectType: () => 16,
        critterFlags: () => words.critterFlags,
        spellFlags: () => words.spellFlags,
        currentHp: () => r.hitPoints,
        currentFatigue: () => r.fatiguePoints,
      }) !== 0
    return animationFreeze({
      ...row,
      facts: animationFreeze({
        type: 16,
        spellFlags: words.spellFlags,
        critterFlags: words.critterFlags,
        critterFlags2: words.critterFlags2,
        combatMode: (words.critterFlags >>> 18) & 1,
        activeActor: true,
        rotationMode: 0,
        canTurn,
      }),
    })
  }
  if (row.kind === 'native-impact') {
    const pair = _self._p_sourceAttack
    check(pair && row.inputs === pair.inputs && row.actor === o.target, 'defender lost its Native input role')
    _self._p_nativeRotationRoster(pair.native)
    animationApply(attackNativeMetadata, _self, [pair.native])
    const selected = _self.sourceAttackTargetInputMetadata(pair.inputs, row.actor)
    check(selected.metadata === row.metadata, 'Native defender metadata replaced')
    assertOriginalNativeNpcArtActor(row.content, {
      manager: o.manager,
      map: o.map,
      actor: row.actor,
      metadata: row.metadata,
    })
    const services = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
        AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
      >,
      activity = readAuthorityAiActivity(captureAuthorityAiActivity(services.ai, row.actor), services.ai)
    check(
      !activity.managed &&
        !activity.originalFollowActive &&
        !activity.movement &&
        !activity.pendingDoor &&
        !activity.selection &&
        !activity.combatTargetId &&
        !activity.fault,
      'defender acquired a competing AI writer',
    )
    assertAuthoritySourceCastingActorGoalsExcluded(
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
      row.actor,
    )
    const effectPolicy = {
      profile: 'selected-source-salve-current-words-v1' as const,
      maps: o.maps,
      currentAid: owned.aid,
      resources: o.resources,
      scripts: o.scripts,
      lights: o.overlayLights,
    }
    if (purpose === 'presentation') {
      check(
        draft === undefined && !_self._p_animationWork && !_self._p_animationRestore,
        'body presentation cannot borrow an actor mutation draft',
      )
      assertAuthoritySourceActorPresentationEffects(owned.pool, o.map, effectPolicy, row.actor)
    } else {
      check(purpose === 'turn', 'known actor review purpose required')
      assertAuthoritySourceActorPoseEffects(owned.pool, o.map, effectPolicy, row.actor)
    }
    const inspect = (read: AuthorityOriginalSourceAttackReadScope) => {
      const actor = row.actor,
        critterFlags = read.intField(actor, 0xda) >>> 0,
        critterFlags2 = read.intField(actor, 0xdb) >>> 0,
        spellFlags = read.intField(actor, 0x14) >>> 0
      const canTurn =
        originalCritterCanAct(actor, {
          guard: body => (draft ? draft.guard(body) : body()),
          objectFlags: a => read.intField(a!, 0x13),
          objectType: a => read.intField(a, 0x14f),
          critterFlags: () => critterFlags,
          spellFlags: () => spellFlags,
          currentHp: a => read.resources(a).hitPoints,
          currentFatigue: a => read.resources(a).fatiguePoints,
        }) !== 0
      check(_self._p_attackActionAccounting.active === false, 'actual Native realtime turn gate required')
      return animationFreeze({
        type: 16,
        spellFlags,
        critterFlags,
        critterFlags2,
        combatMode: (critterFlags >>> 18) & 1,
        activeActor: true,
        rotationMode: 0,
        canTurn,
      })
    }
    check(
      Number(Boolean(_self._p_pcStrikeRecipientFacing)) +
        Number(Boolean(_self._p_npcImpactFacing)) +
        Number(Boolean(_self._p_npcImmediateAiInputs)) +
        Number(Boolean(_self._p_defenderFacing)) +
        Number(Boolean(_self._p_defenderSelectionWord)) +
        Number(Boolean(_self._p_defenderAttackBodyWord)) +
        Number(Boolean(_self._p_defenderCombatExitWord)) +
        Number(Boolean(_self._p_defenderKnockdownWord)) +
        Number(Boolean(_self._p_defenderStunWord)) +
        Number(Boolean(_self._p_defenderDeathWord)) +
        Number(Boolean(_self._p_npcDeathTurnInterrupt)) <=
        1,
      'Native defender input leases overlap',
    )
    const attackFacing =
      _self._p_defenderFacing ??
      _self._p_defenderSelectionWord ??
      _self._p_defenderAttackBodyWord ??
      _self._p_defenderCombatExitWord ??
      _self._p_defenderKnockdownWord ??
      _self._p_defenderStunWord ??
      _self._p_defenderDeathWord ??
      _self._p_npcDeathTurnInterrupt
    const facing = _self._p_npcImpactFacing ?? _self._p_npcImmediateAiInputs
    let facts: ReturnType<typeof inspect>
    if (_self._p_pcStrikeRecipientFacing) {
      const claim = _self._p_pcStrikeRecipientFacing
      check(
        claim.owner === owner &&
          claim.actor === row.actor &&
          claim.draft === draft &&
          claim.work === _self._p_animationWork,
        'actual PC release recipient turn required',
      )
      claim.validate()
      facts = inspect(claim.read)
      claim.validate()
      check(_self._p_pcStrikeRecipientFacing === claim, 'PC release turn lease expired')
    } else if (attackFacing) {
      check(
        attackFacing.owner === owner &&
          attackFacing.actor === row.actor &&
          attackFacing.draft === draft &&
          attackFacing.work === _self._p_animationWork &&
          attackFacing.work.phase === 'preparing',
        'foreign or expired defender attack-facing inputs',
      )
      attackFacing.validate()
      facts = inspect(attackFacing.read)
      attackFacing.validate()
      check(
        _self._p_defenderFacing === attackFacing ||
          _self._p_defenderSelectionWord === attackFacing ||
          _self._p_defenderAttackBodyWord === attackFacing ||
          _self._p_defenderCombatExitWord === attackFacing ||
          _self._p_defenderKnockdownWord === attackFacing ||
          _self._p_defenderStunWord === attackFacing ||
          _self._p_defenderDeathWord === attackFacing ||
          _self._p_npcDeathTurnInterrupt === attackFacing,
        'defender attack-word input lease changed',
      )
    } else if (facing) {
      check(
        facing.owner === owner &&
          facing.actor === row.actor &&
          facing.draft === draft &&
          facing.work === _self._p_animationWork &&
          facing.work.phase === 'preparing',
        'foreign or expired projectile-facing input lease',
      )
      _self._p_projectileContext(facing.work, facing.projectile, facing.draft)
      facts = inspect(facing.read)
      _self._p_projectileContext(facing.work, facing.projectile, facing.draft)
      check(
        _self._p_npcImpactFacing === facing || _self._p_npcImmediateAiInputs === facing,
        'projectile actor-input lease changed',
      )
    } else facts = withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, inspect, row.actor)
    return animationFreeze({ ...row, facts })
  }
  pairNpcInputs.call(row.inputs, o.manager, o.map, o.player, row.actor, o.scripts, o.resources)
  assertOriginalNpcMotionContentBindings(row.content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor: row.actor,
    scripts: o.scripts,
    catalog: o.catalog,
  })
  assertOriginalNpcMotionContentSource(row.content)
  const generation = _self._p_restore?.generation,
    registration = generation
      ? (animationApply(animationWeakGet, _self._p_animationRegistrations, [generation]) as
          | AnimationRegistration
          | undefined)
      : undefined
  if (registration)
    check(
      _self._p_restore!.phase === 'prepared' &&
        registration.work &&
        registration.work === _self._p_animationWork &&
        registration.work.adapters.turn !== null &&
        registration.work.draft.deref() === registration.draft?.deref(),
      'actor review requires its actual prepared registration draft',
    )
  const flags = _self._p_actorItemFlags,
    flagsInput = flags?.inputs.has(row.inputs)
  if (flagsInput) {
    const w = _self._p_animationWork
    check(
      flags!.phase === 'prepared' &&
        w &&
        w.adapters.turn !== null &&
        flags!.draft.deref() === w.draft.deref() &&
        (!draft || draft === w.draft.deref()),
      'actor review requires its exact prepared item Flags draft',
    )
  }
  const lifetime = _self._p_npcDestructionOwner?.deref(),
    projection = lifetime
      ? readAuthorityNpcDestructionInputProjection(lifetime, _self, row.inputs, row.actor, draft)
      : null
  const reading = registration
    ? readAuthorityOriginalNpcTurnRegistrationInputs(row.inputs, row.actor, generation!)
    : flagsInput
      ? readAuthorityOriginalNpcTurnItemFlagsInputs(row.inputs, row.actor, flags!.draft.deref()!)
      : projection
        ? (
            require('../AuthorityOriginalNpcMotionInputs') as typeof import('../AuthorityOriginalNpcMotionInputs')
          ).readAuthorityNpcDestructionTurnInputs(row.inputs, lifetime!, _self, row.actor, draft)
        : readAuthorityOriginalNpcTurnInputs(row.inputs, row.actor, draft)
  check(reading.actorId === id, 'actor Input identity differs')
  if (_self._p_enrollingActor !== id) {
    const server = _self._p_actorAnimationServer?.deref(),
      read = _self._p_actorAnimationServerRead
    check(server && read, 'actor animation Source factory has not been bound')
    const roles = read(server)
    for (const key of ['manager', 'maps', 'map', 'player', 'scripts', 'resources', 'references'] as const)
      check(roles[key] === actual[key], 'actor animation factory tuple changed')
    check(
      roles.world === _self &&
        roles.casting === _self._p_casting &&
        roles.pool === owned.pool &&
        roles.admission === o.admission,
      'actor animation Source owners changed',
    )
    const activity = readAuthorityAiActivity(captureAuthorityAiActivity(roles.ai, row.actor), roles.ai)
    check(
      !activity.managed &&
        !activity.originalFollowActive &&
        !activity.movement &&
        !activity.pendingDoor &&
        !activity.selection &&
        !activity.combatTargetId &&
        !activity.fault,
      'actor acquired a competing AI writer',
    )
  }
  assertAuthoritySourceCastingActorGoalsExcluded(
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
    row.actor,
  )
  assertAuthoritySourceActorEffectTargetsExcluded(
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
    row.actor,
  )
  return Object.freeze({
    ...row,
    facts: Object.freeze({
      type: 16,
      spellFlags: 0,
      critterFlags: 0,
      critterFlags2: 0,
      combatMode: 0,
      activeActor: true,
      rotationMode: 0,
      canTurn:
        !projection?.destroyed &&
        !projection?.off &&
        reading.life === 'conscious' &&
        reading.hitPoints > 0 &&
        reading.fatiguePoints > 0,
    }),
  })
}

export function _m_readActorAnimationRestoreEnrollment(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  id: string,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
) {
  _self.readActorAnimationOwners(owner)
  const { options: o } = _self._p_scope()
  check(
    _self._p_preparing && !_self._p_restore && !_self._p_transitioning,
    'actual prepared World restore/registration required',
  )
  for (const key of ['manager', 'map', 'player', 'target', 'resources', 'scripts'] as const)
    check(expected[key] === o[key], 'foreign actor restore generation owner: ' + key)
  const reading = readAuthorityOriginalSourceRestore(generation, expected, 'before'),
    row = _self._p_actorRotationEnrollments.get(id)
  check(
    row &&
      reading.references === o.references &&
      reading.beforeRegistry === o.manager.entities &&
      registryMapGet(reading.beforeRegistry, row.actor.id) === (row.actor as unknown as Entity) &&
      registryMapGet(reading.registry, row.actor.id) === (row.actor as unknown as Entity),
    'actual retained actor allocation is absent from the genuine restore candidate',
  )
  check(row.actor.sourcePath === id && row.actor.map === o.map, 'retired or foreign actor restore enrollment')
  if (row.kind === 'follower') {
    check(!_self._p_sourceAttack && row.server.deref(), 'follower restore lost its noncombat Source owner')
    const rotation = require('../OriginalNpcRotationArtContent') as typeof import('../OriginalNpcRotationArtContent')
    rotation.assertOriginalNpcRotationArtActor(row.content, {
      manager: o.manager,
      map: o.map,
      actor: row.actor,
      metadata: row.metadata,
    })
    return row
  }
  if (row.kind === 'source-defender') {
    const server = row.server.deref()
    check(server, 'Source NPC body restore Server expired')
    const b = readAuthoritySourceNpcBodyOwners(server, _self, row.actor)
    check(b.content === row.content && b.metadata === row.metadata, 'Source NPC body restore content changed')
    assertOriginalNativeNpcArtActor(row.content, {
      manager: o.manager,
      map: o.map,
      actor: row.actor,
      metadata: row.metadata,
    })
    return row
  }
  if (row.kind === 'native-impact') {
    const pair = _self._p_sourceAttack
    check(
      pair && pair.inputs === row.inputs && row.actor === o.target,
      'actual retained Native defender restore role required',
    )
    animationApply(attackNativeMetadata, _self, [pair.native])
    const selected = _self.sourceAttackTargetInputMetadata(pair.inputs, row.actor)
    check(selected.metadata === row.metadata, 'defender restore metadata differs')
    assertOriginalNativeNpcArtActor(row.content, {
      manager: o.manager,
      map: o.map,
      actor: row.actor,
      metadata: row.metadata,
    })
    return row
  }
  pairNpcInputs.call(row.inputs, o.manager, o.map, o.player, row.actor, o.scripts, o.resources)
  assertOriginalNpcMotionContentBindings(row.content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor: row.actor,
    scripts: o.scripts,
    catalog: o.catalog,
  })
  assertOriginalNpcMotionContentSource(row.content)
  return row
}

export function _m_readActorAnimationExternalSlots(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
): readonly Readonly<{ slot: number; actorId: string; active: boolean; header8: number | null }>[] {
  _self.readActorAnimationOwners(owner)
  if (_self._p_animation) {
    const w = _self._p_animationWork,
      cells = w
        ? w.phase === 'preparing'
          ? w.plan.cells()
          : w.receipt!.cells
        : readOriginalAnimationSchedulerCells(_self._p_animation)
    return animationFreeze(
      cells
        .filter(c => c.lane !== 'turn')
        .map(c => animationFreeze({ slot: c.slot, actorId: c.subject, active: true, header8: null })),
    )
  }
  const rows = _self._p_npcRows(),
    out: { slot: number; actorId: string; active: boolean; header8: null }[] = []
  for (let i = 0; i < rows.length; i++) {
    const run = rows[i]!.run
    if (!run) continue
    const s = readAuthorityOriginalNpcRunGoalSlot(run.queue, _self, null)
    check(run.orderedSlot.profile === 'fresh-source-lukan-complete-goal-writers-v1', 'legacy slot policy required')
    npcAppend(
      out,
      Object.freeze({
        slot: run.orderedSlot.slot,
        actorId: run.options.actor.sourcePath,
        active: s.active,
        header8: null,
      }),
    )
  }
  return Object.freeze(out)
}

export function _m_assertInventorySpeedBindings(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalInventorySpeedBindings): void {
  const { options: o } = _self._p_scope()
  check(
    expected &&
      typeof expected === 'object' &&
      !types.isProxy(expected) &&
      o.manager === expected.manager &&
      o.ownership === expected.ownership &&
      o.references === expected.references &&
      o.scripts.engine === expected.engine,
    'inventory notification belongs to another Source world',
  )
}

export function _m_capturePcExpertiseSource(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, resources: AuthorityResources): AuthorityOriginalPcExpertiseSource {
  const { options: o } = _self._p_scope()
  check(resources === o.resources && actor === o.player, 'expertise Source tuple belongs to another world')
  const source = originalSocialActor(o.catalog, o.player.sourcePath)
  check(
    resources === o.resources &&
      actor === o.player &&
      actor.id === '0' &&
      source.type === 'Pc' &&
      source.prototype === 16086 &&
      source.role === 'controlled-prototype' &&
      originalSocialInt(source, 'PC_BACKGROUND') === 0,
    'expertise requires the actual neutral Source PC16086 and Resource owner',
  )
  const lease = o.manager.captureEntityAllocation(actor as unknown as Entity),
    sourceIdentity = o.manager.sourceDocumentIdentity(actor as unknown as Entity),
    prototype = o.manager.prototypes.get('16086'),
    prototypeIdentity = prototype && o.manager.sourceDocumentIdentity(prototype)
  check(sourceIdentity && prototypeIdentity && prototype, 'expertise requires original allocation documents')
  const degrees = Object.freeze(
    Array.from({ length: 8 }, (_, index) => {
      const cell = originalSocialIntCell(source, 'CRITTER_SPELL_TECH_IDX', 17 + index)
      check(
        cell.kind === 'value' && Number.isInteger(cell.value) && cell.value >= 0 && cell.value <= 7,
        'explicit original learned degree required',
      )
      return cell.value
    }),
  )
  const identity = expertiseSourceHash('sha256')
    .update(JSON.stringify([source.source, source.prototypeSource, sourceIdentity, prototypeIdentity, degrees]))
    .digest('hex')
  const validate = () => {
    const current = _self._p_scope().options
    check(
      current === o &&
        actor === o.player &&
        lease.isCurrent() &&
        o.manager.entities.get(actor.id) === (actor as unknown) &&
        o.manager.prototypes.get('16086') === prototype &&
        o.manager.sourceDocumentIdentity(actor as unknown as Entity) === sourceIdentity &&
        o.manager.sourceDocumentIdentity(prototype) === prototypeIdentity,
      'expertise Source allocation or world changed',
    )
    assertOriginalSocialCatalog(o.catalog)
    check(
      originalSocialActor(o.catalog, actor.sourcePath) === source &&
        readAuthorityResourceActor(o.resources, actor).profile === 'original-pc64',
      'expertise Source resource identity differs',
    )
  }
  validate()
  return animationFreeze({ identity, degrees, validate })
}

export function _m_readPcExpertiseStat(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, stat: 0 | 4, draft?: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope()
  check(actor === o.player && (stat === 0 || stat === 4) && o.social, 'actual Source PC primary stat owner required')
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const read = () => {
    const bindings = {
      map: o.map,
      player: o.player,
      catalog: o.catalog,
      progression: o.progression,
      campaign: o.campaign,
      engine: o.scripts.engine,
    }
    const before = readOriginalSocialCampaignPrimaryStats(o.social!, bindings, draft),
      after = readOriginalSocialCampaignPrimaryStats(o.social!, bindings, draft)
    check(
      _self._p_scope().options === o &&
        before.length === 8 &&
        before.every((v, i) => v === after[i]) &&
        readAuthorityResourceActor(o.resources, actor, draft).profile === 'original-pc64',
      'Source primary state changed during expertise read',
    )
    const value = after[stat]!
    check(Number.isInteger(value) && value >= 1 && value <= 20, 'Source Human primary stat exceeds its native bounds')
    return value
  }
  return draft ? draft.guard(read) : read()
}

export function _m_readPcEffectCarryState(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope()
  check(actor === o.player, 'effect carry query requires the actual controlled PC')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  //45F790 reads461410 weight and4B0490 Carry, not CURRENT_AID. Borrowing
  // movement inputs here would reserve unrelated AID reads and prevent a
  // genuine later junk-pile registration in this same item transaction.
  const inventory = InventoryOwnership.prototype.actorInventory.call(o.ownership, draft),
    strength = _self.readPcExpertiseStat(actor, 0, draft)
  check(
    inventory.code === undefined && inventory.ownerId === actor.sourcePath && inventory.carrying?.supported,
    'effect carry query requires actual current native held weights',
  )
  const { weight, capacity } = inventory.carrying
  check(
    Number.isInteger(weight) && weight >= 0 && weight <= 0x7fffffff && capacity === strength * 500,
    'effect carry query exceeds admitted ordinary Source capacity',
  )
  return effectEncumbranceLevel(weight, capacity)
}

export function _m_readCritterEffectCarryState(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  if (actor === o.player) return _self.readPcEffectCarryState(actor, draft)
  check(
    readAuthorityResourceActor(o.resources, actor, draft).profile.startsWith('original-npc'),
    'actual admitted Source NPC resources required',
  )
  const pair = _self._p_sourceAttack,
    bindings = pair?.actor === actor ? _self.nativeActorEquipmentBindings(pair.native, draft) : null,
    strength = AuthorityResources.prototype.readSourceNpcStrength.call(o.resources, actor, draft),
    capacity = AuthorityResources.prototype.readSourceNpcCarryCapacity.call(o.resources, actor, draft),
    weight = InventoryOwnership.prototype.nativeOwnerWeight.call(
      o.ownership,
      actor,
      draft,
      bindings ? { sources: bindings.sources, metadata: bindings.metadata } : undefined,
    )
  check(
    Number.isInteger(strength) &&
      strength > 0 &&
      Number.isInteger(capacity) &&
      capacity > 0 &&
      Number.isInteger(weight) &&
      weight >= 0 &&
      weight <= 0x7fffffff,
    'verified Source NPC carry operands required',
  )
  check(_self._p_scope().options === o, 'Source effect carry world changed')
  return effectEncumbranceLevel(weight, capacity)
}

export function _m_readPcTechnicalState(_self: AuthorityOriginalSpellWorld, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ degrees: readonly number[]; technologyPoints: number }> | null {
  const { options: o } = _self._p_scope()
  check(actor === o.player && o.progression.actor === o.player, 'actual Source technical progression actor required')
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  if (!o.progression.disciplineRules) return null
  const actual: typeof import('../CharacterProgression') = require('../CharacterProgression')
  const read = () => {
    _self.readPcExpertiseStat(actor, 4, draft)
    assertOriginalCharacterDisciplineBaseline(o.catalog, o.progression.disciplineRules!)
    actual.default.prototype.validateCurrent.call(o.progression)
    const state = actual.default.prototype.stateForDraft.call(o.progression, draft),
      source = originalSocialActor(o.catalog, actor.sourcePath),
      technology = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 23)
    check(
      state?.disciplines &&
        state.skills &&
        o.progression.skillRules &&
        technology.kind === 'value' &&
        technology.value === o.progression.skillRules.baseline.technologyPoints,
      'Source raw technology baseline differs from canonical skills',
    )
    check(_self._p_scope().options === o && !state.creation, 'Source technical progression lifetime changed')
    return animationFreeze({
      degrees: readTechnicalDegrees(state.disciplines),
      technologyPoints: state.skills.technologyPoints,
    })
  }
  return draft ? draft.guard(read) : read()
}

export function _m_assertPcSchematicAction(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(actor === o.player && _self.readPcTechnicalState(actor, draft), 'actual Source technical actor required')
    check(
      readAuthorityResourceActor(o.resources, actor, draft).life === 'conscious',
      'schematic crafting requires a conscious character',
    )
    check(_self._p_pcMotion, 'schematic crafting requires its actual PC pose owner')
    inventoryPcIdle.call(_self._p_pcMotion)
    check(_self._p_scope().options === o, 'Source crafting world changed during admission')
  })
}

export function _m_stagePcTechnicalPurchase(_self: AuthorityOriginalSpellWorld, 
  actor: AuthorityEntity,
  kind: 'discipline' | 'skill',
  id: string,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(_self.readPcTechnicalState(actor, draft), 'Source technical writer is unavailable')
    if (_self._p_pcMotion) inventoryPcIdle.call(_self._p_pcMotion)
    const actual: typeof import('../CharacterProgression') = require('../CharacterProgression')
    if (kind === 'discipline')
      actual.default.prototype.stageDisciplinePurchase.call(o.progression, draft, id as TechnicalDisciplineId)
    else {
      check(kind === 'skill', 'known technical purchase required')
      actual.default.prototype.stageSkillPurchase.call(o.progression, draft, id as CharacterSkillId)
    }
    check(_self._p_scope().options === o, 'Source technical world changed during purchase')
  })
}

export function _m_assertInventoryNoAnimationGoal(_self: AuthorityOriginalSpellWorld, 
  expected: AuthorityOriginalInventorySpeedBindings,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalInventoryNoGoalReading {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      expected &&
        typeof expected === 'object' &&
        !types.isProxy(expected) &&
        o.manager === expected.manager &&
        o.ownership === expected.ownership &&
        o.references === expected.references &&
        o.scripts.engine === expected.engine,
      'inventory notification belongs to another Source world',
    )
    check(
      actor &&
        typeof actor === 'object' &&
        !types.isProxy(actor) &&
        o.manager.entities.get(actor.id) === (actor as unknown as Entity) &&
        (actor as unknown as Entity).manager === o.manager &&
        _self._p_animation &&
        !_self._p_animationRestore &&
        !_self._p_preparing &&
        !_self._p_transitioning,
      'current actor and actual unreserved common animation owner required',
    )
    const registry = o.manager.entities,
      sourceId = actor.sourcePath,
      runtimeId = actor.id,
      base = actor.base,
      allocation = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, registry),
      core = _self._p_animation,
      epoch = _self._p_animationEpoch,
      revision = _self._p_animationRevision,
      work = _self._p_animationWork
    let cells: readonly OriginalAnimationCellView[] = [],
      failed = false,
      fault: unknown,
      reading: AuthorityOriginalInventoryNoGoalReading | undefined
    const selected = () => {
        check(
          _self._p_options === o &&
            _self._p_animation === core &&
            _self._p_animationEpoch === epoch &&
            !_self._p_animationRestore &&
            !_self._p_preparing &&
            !_self._p_transitioning &&
            o.manager.entities === registry &&
            actor.id === runtimeId &&
            actor.sourcePath === sourceId &&
            actor.base === base,
          'inventory animation world or selected allocation changed',
        )
        assertManagerPlanningAllocation(o.manager, allocation, actor as unknown as Entity, registry)
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      },
      current = () => {
        selected()
        check(
          _self._p_animationRevision === revision && _self._p_animationWork === work,
          'inventory animation prefix changed',
        )
        if (work) {
          check(
            work.draft.deref() === draft && work.phase === 'preparing' && work.beforeRevision === revision,
            'inventory notification requires the actual preparing common draft',
          )
          return work.plan.cells()
        }
        return readOriginalAnimationSchedulerCells(core)
      },
      reference = () => {
        const handle = animationApply(animationReferenceHandle, o.references, [actor]),
          resolved = handle ? animationApply(animationReferenceResolve, o.references, [handle]) : null
        check(
          handle &&
            resolved?.entity === actor &&
            resolved.handle.low === handle.low &&
            resolved.handle.high === handle.high,
          'inventory notification requires the actual active native object',
        )
        selected()
        return handle
      },
      noSubject = (input: readonly OriginalAnimationCellView[]) => {
        check(input.length <= 216, 'common physical pool overflow')
        for (let i = 0; i < input.length; i++) {
          const cell = input[i]!
          check(
            cell.subject !== sourceId,
            'inventory speed recalculation reached a matching native goal; its real bit80 payload adapter is unavailable',
          )
        }
      }
    try {
      const before = reference()
      cells = current()
      noSubject(cells)
      // Source providers may allocate/cancel goals; finish them before the
      // final callback-free private-cell close of this one native query.
      _self._p_scope()
      const after = reference()
      check(
        before.low === after.low && before.high === after.high,
        'inventory actor handle changed during Source close',
      )
      const tail = current()
      check(tail.length === cells.length, 'inventory common slot roster changed during Source close')
      for (let i = 0; i < tail.length; i++) {
        const a = tail[i]!,
          b = cells[i]!
        check(
          a.key === b.key &&
            a.slot === b.slot &&
            a.generation === b.generation &&
            a.allocationSerial === b.allocationSerial &&
            a.lane === b.lane &&
            a.subject === b.subject,
          'inventory common slot identity changed during Source close',
        )
      }
      noSubject(tail)
      reading = animationFreeze({ nativeReturn: 0, capacity: 216, allocated: tail.length })
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      disposeManagerPlanningAllocation(o.manager, allocation)
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Inventory no-goal query and allocation cleanup failed')
      throw error
    }
    if (failed) throw fault
    return reading!
  })
}

export function _m__p_inventoryRunRecipient(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity): boolean {
  _self._p_scope()
  const row = _self._p_npcRow(actor),
    run = row?.run
  if (!run) return false
  check(
    _self._p_npcMovementMode === 'cohort' &&
      run.phase === 'ready' &&
      run.orderedSlot.profile === 'shared-source-complete-goal-writers-v2' &&
      run.policy.profile === 'source-critter-native-run-mode0-v1',
    'inventory recipient requires the genuine generic common Run writer',
  )
  _self._p_npcRunWriterPolicy(run)
  return true
}

export function _m_stageInventorySpeedChanged(_self: AuthorityOriginalSpellWorld, 
  grant: AuthorityOriginalInventorySpeedGrant,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalInventorySpeedReading {
  inventorySpeedGrant(grant, _self, actor, draft, true)
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const attack = _self._p_sourceAttack
  if (attack && actor === attack.actor && readAuthorityOriginalAttackPayloadSlot(attack.payload, draft)) {
    const w = _self._p_animationWork
    check(
      w && w.draft.deref() === draft && w.phase === 'preparing',
      'inventory Attack requires its actual release Work',
    )
    return draft.guard(() => {
      const slot = readAuthorityOriginalAttackPayloadSlot(attack.payload, draft)
      check(slot, 'inventory Attack release payload missing')
      notifyAuthorityOriginalAttackInventory(attack.payload, grant, actor, draft)
      inventorySpeedGrant(grant, _self, actor, draft, true)
      check(_self._p_sourceAttack === attack && _self._p_animationWork === w, 'inventory Attack owner changed')
      return animationFreeze({ nativeReturn: 1 as const, capacity: 216 as const, allocated: w.plan.cells().length })
    })
  }
  return draft.guard(() => {
    check(
      actor &&
        typeof actor === 'object' &&
        !types.isProxy(actor) &&
        o.manager.entities.get(actor.id) === (actor as unknown as Entity) &&
        (actor as unknown as Entity).manager === o.manager &&
        _self._p_animation &&
        !_self._p_animationRestore &&
        !_self._p_preparing &&
        !_self._p_transitioning &&
        !_self._p_loadingPcMotion,
      'current actor and actual unreserved common animation owner required',
    )
    // Enlist the defining movement payload before callback-bearing pose
    // reads. Header selection and436F30 must retain this same Work prefix.
    if (actor === o.player && _self._p_pcMotion) {
      if (!_self._p_animationWork && _self._p_pcActions.some(row => row.kind === 'pc-move')) _self._p_animationDraft(draft)
      if (_self._p_sourceAttack) assertAuthorityOriginalPcInventoryPose(_self._p_pcMotion, _self, draft)
      else inventoryPcIdle.call(_self._p_pcMotion)
    }
    const motion = _self._p_npcRow(actor)
    check(
      !motion || (motion.run && _self._p_inventoryRunRecipient(actor)),
      'inventory speed notification cannot skip its independent NPC motion owner',
    )
    const registry = o.manager.entities,
      sourceId = actor.sourcePath,
      runtimeId = actor.id,
      base = actor.base,
      allocation = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, registry),
      core = _self._p_animation,
      epoch = _self._p_animationEpoch,
      revision = _self._p_animationRevision,
      work = _self._p_animationWork,
      pcMotion = _self._p_pcMotion,
      motionRoot = _self._p_npcMotions
    let cells: readonly OriginalAnimationCellView[] = [],
      failed = false,
      fault: unknown,
      reading: AuthorityOriginalInventorySpeedReading | undefined
    const selected = () => {
        check(
          _self._p_options === o &&
            _self._p_animation === core &&
            _self._p_animationEpoch === epoch &&
            !_self._p_animationRestore &&
            !_self._p_preparing &&
            !_self._p_transitioning &&
            !_self._p_loadingPcMotion &&
            _self._p_pcMotion === pcMotion &&
            _self._p_npcMotions === motionRoot &&
            _self._p_npcRow(actor) === motion &&
            o.manager.entities === registry &&
            actor.id === runtimeId &&
            actor.sourcePath === sourceId &&
            actor.base === base,
          'inventory animation world or selected allocation changed',
        )
        assertManagerPlanningAllocation(o.manager, allocation, actor as unknown as Entity, registry)
        if (actor === o.player && pcMotion) {
          if (_self._p_sourceAttack) assertAuthorityOriginalPcInventoryPose(pcMotion, _self, draft)
          else inventoryPcIdle.call(pcMotion)
        }
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
        inventorySpeedGrant(grant, _self, actor, draft, true)
      },
      current = () => {
        selected()
        check(
          _self._p_animationRevision === revision && _self._p_animationWork === work,
          'inventory animation prefix changed',
        )
        if (work) {
          check(
            work.draft.deref() === draft && work.phase === 'preparing' && work.beforeRevision === revision,
            'inventory notification requires the actual preparing common draft',
          )
          return work.plan.cells()
        }
        return readOriginalAnimationSchedulerCells(core)
      },
      reference = () => {
        const handle = animationApply(animationReferenceHandle, o.references, [actor]),
          resolved = handle ? animationApply(animationReferenceResolve, o.references, [handle]) : null
        check(
          handle &&
            resolved?.entity === actor &&
            resolved.handle.low === handle.low &&
            resolved.handle.high === handle.high,
          'inventory notification requires the actual active native object',
        )
        selected()
        return handle
      },
      matching = (input: readonly OriginalAnimationCellView[]): NpcRun | OriginalAnimationCellKey | null => {
        check(input.length <= 216, 'common physical pool overflow')
        let actual: OriginalAnimationCellView | null = null
        if (actor === o.player || actor === o.target) {
          const query =
              actor === o.player ? _self._p_pcGoalSlots(work, draft) : _self._p_defenderGoalSlots(work, actor, draft),
            slot = findOriginalActorHeader8ZeroGoal(query.slots, query.handle, query.headers)
          if (!slot) return null
          actual = input.find(cell => cell.slot === slot.slot) ?? null
          check(
            actual && actual.subject === sourceId,
            'inventory selected header8-zero root requires its defining writer',
          )
          if (actual.lane === 'spell') {
            check(
              actor === o.player && _self._p_casting,
              'inventory spell recipient requires its actual PC Casting owner',
            )
            return actual.key
          }
          if (actual.lane === 'pc-move') {
            const row = work?.pcActionsAfter.find(row => row.common.key === actual!.key)
            check(
              actor === o.player && row?.kind === 'pc-move',
              'inventory movement recipient requires its actual PC payload',
            )
            _self._p_assertPcAction(row, input)
            return actual.key
          }
          check(actual.lane === 'run', 'inventory selected header8-zero root requires its defining writer')
        } else
          for (let i = 0; i < input.length; i++) {
            const cell = input[i]!
            if (cell.subject !== sourceId) continue
            check(
              cell.lane === 'run' && !actual,
              'inventory speed recalculation reached an unsupported same-subject animation writer',
            )
            actual = cell
          }
        if (!actual) return null
        const run = _self._p_npcRow(actor)?.run
        check(
          run && _self._p_inventoryRunRecipient(actor),
          'inventory notification requires the exact generic Run owner',
        )
        assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
        const slot = readAuthorityOriginalNpcRunGoalSlot(run.queue, _self, draft),
          cell = slot.commonCell
        check(
          cell &&
            cell.key === actual.key &&
            cell.slot === actual.slot &&
            cell.generation === actual.generation &&
            cell.allocationSerial === actual.allocationSerial &&
            cell.subject === sourceId &&
            cell.lane === 'run',
          'inventory native payload/common allocation differs',
        )
        return run
      }
    try {
      const before = reference()
      cells = current()
      const recipient = matching(cells)
      let notified = false
      if (recipient) {
        if ('profile' in recipient) {
          const cell = cells.find(row => row.key === recipient)
          check(cell, 'actual speed recipient disappeared')
          if (cell.lane === 'pc-move') {
            const row = work?.pcActionsAfter.find(row => row.common.key === cell.key)
            check(work && row?.kind === 'pc-move', 'actual PC movement speed writer disappeared')
            _self._p_assertPcAction(row, cells)
            inventorySpeedGrant(grant, _self, actor, draft, true)
            work.pcActionsAfter = animationFreeze(
              work.pcActionsAfter.map(current =>
                current === row
                  ? animationFreeze({
                      ...row,
                      state: readOriginalAttackGoalState({ ...row.state, flags: (row.state.flags | 0x80) >>> 0 }),
                    })
                  : current,
              ),
            )
          } else {
            check(_self._p_casting && cell.lane === 'spell', 'actual spell speed recipient disappeared')
            notifyAuthorityOriginalCastingInventoryChanged(
              _self._p_casting,
              _self,
              _self._p_scope().owned.backend,
              grant,
              actor,
              cell,
              draft,
            )
          }
          notified = true
        } else notified = notifyAuthorityOriginalNpcRunInventoryChanged(recipient.queue, grant, draft)
      }
      _self._p_scope()
      const after = reference()
      check(
        before.low === after.low && before.high === after.high,
        'inventory actor handle changed during Source close',
      )
      const tail = current()
      check(tail.length === cells.length, 'inventory common slot roster changed during Source close')
      for (let i = 0; i < tail.length; i++) {
        const a = tail[i]!,
          b = cells[i]!
        check(
          a.key === b.key &&
            a.slot === b.slot &&
            a.generation === b.generation &&
            a.allocationSerial === b.allocationSerial &&
            a.lane === b.lane &&
            a.subject === b.subject,
          'inventory common slot identity changed during Source close',
        )
      }
      check(matching(tail) === recipient, 'inventory selected native speed writer changed')
      selected()
      reading = animationFreeze({ nativeReturn: notified ? 1 : 0, capacity: 216, allocated: tail.length })
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      disposeManagerPlanningAllocation(o.manager, allocation)
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Inventory notification and allocation cleanup failed')
      throw error
    }
    if (failed) throw fault
    return reading!
  })
}

export function _m_stageIndependentNpcHit(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, coordinator: unknown, draft: ScriptTransactionDraft): void {
  const owner = _self._p_actorAnimation
  check(
    owner && _self._p_actorRotationEnrollments.get(actor.sourcePath)?.kind === 'source-defender',
    'independent NPC hit requires its body owner',
  )
  const { options: o } = _self._p_scope()
  const { assertAuthoritySourceNpcResourceCoordinator } =
    require('../AuthoritySourceNpcResources') as typeof import('../AuthoritySourceNpcResources')
  assertAuthoritySourceNpcResourceCoordinator(coordinator, o.resources, actor, draft)
  _self.cancelActorAnimations(actor.sourcePath, draft)
  owner.stageSourceNpcHit(_self, actor, draft)
}

export function _m_independentNpcHitFrameChanged(_self: AuthorityOriginalSpellWorld, before: number): boolean {
  const after = _self.independentNpcHitClock()
  const owner = _self._p_actorAnimation
  if (!owner || before === after) return false
  for (const row of _self._p_actorRotationEnrollments.values()) {
    if (row.kind !== 'source-defender' || !isOriginalNpcCombatArtContent(row.content)) continue
    const start = owner.readHitStart(row.actor)
    if (start === undefined) continue
    const prior = _self._p_independentNpcHitFrame(row.content, row.initialCurrentAid, start, before)
    const next = _self._p_independentNpcHitFrame(row.content, row.initialCurrentAid, start, after)
    if (prior?.aid !== next?.aid) return true
  }
  return false
}

export function _m_interruptActorAnimation(_self: AuthorityOriginalSpellWorld, 
  actorId: string,
  priority: number,
  secondary: number,
  forced: number,
  draft: ScriptTransactionDraft,
): number {
  if (_self._p_actorAnimation) return _self._p_actorAnimation.interrupt(actorId, priority, secondary, forced, draft)
  const { options: o, owned } = _self._p_scope()
  check(priority === 3 && secondary === 0 && forced === 1, 'unbound bootstrap supports only speech outer priority3')
  const actor = [...o.manager.entities.values()].find(v => v.sourcePath === actorId) as unknown as
    | AuthorityEntity
    | undefined
  check(actor && _self._p_casting, 'actual bootstrap speech actor required')
  _self.assertSpeechFacingWriters({ ...o, casting: _self._p_casting, pool: owned.pool }, actor)
  o.scripts.engine.assertDraft(draft)
  return 1
}

export function _m_requestActorAnimationTurn(_self: AuthorityOriginalSpellWorld, 
  actorId: string | null,
  requested: number,
  draft: ScriptTransactionDraft,
): OriginalQueuedTurnRequestResult {
  if (_self._p_actorAnimation) return _self._p_actorAnimation.requestTurn(actorId, requested, draft)
  const { options: o, owned } = _self._p_scope()
  o.scripts.engine.assertDraft(draft)
  if (actorId === null)
    return Object.freeze({ status: 'null-actor', nativeReturn: 0, registered: false, scheduled: false, state: null })
  check(
    o.admission instanceof AuthorityEditorSpellAdmissionWorld &&
      Number.isInteger(requested) &&
      requested >= 0 &&
      requested <= 7,
    'actual unbound speech actor/rotation required',
  )
  const actor = [...o.manager.entities.values()].find(v => v.sourcePath === actorId) as unknown as
    | AuthorityEntity
    | undefined
  check(actor && _self._p_casting, 'current bootstrap speech actor required')
  _self.assertSpeechFacingWriters({ ...o, casting: _self._p_casting, pool: owned.pool }, actor)
  const facts = readAuthorityOriginalEditorSpeechFacing(o.admission, actor, o.player)
  check(((facts.speakerWord >>> 11) & 7) === requested, 'turn-required actor has no enrolled animation owner')
  return Object.freeze({ status: 'at-target', nativeReturn: 1, registered: false, scheduled: false, state: null })
}

export function _m_readActorAnimationBody(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
  const { options: o } = _self._p_scope(),
    owner = _self._p_actorAnimation
  check(!_self._p_animationWork && !_self._p_animationRestore, 'finish the actual actor commit before body publication')
  if (!owner) return null
  const row = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  if (
    !row ||
    (row.kind !== 'native-impact' && row.kind !== 'source-defender') ||
    !isOriginalNpcCombatArtContent(row.content)
  )
    return null
  check(
    row.actor === actor && actor.map === o.map && o.manager.entities.get(actor.id) === (actor as unknown as Entity),
    'defender public body lost its actual allocation',
  )
  _self.reviewActorAnimationActor(owner, actor.sourcePath, undefined, 'presentation')
  const pose = owner.readPose(actor)
  check(pose, 'defender public body lost its canonical current word')
  const content = row.content,
    start = row.kind === 'source-defender' ? owner.readHitStart(actor) : undefined
  const hit =
    start === undefined
      ? null
      : _self._p_independentNpcHitFrame(content, pose.currentAid, start, _self.independentNpcHitClock())
  const clip = hit?.clip ?? readOriginalNpcCombatArtClip(content, pose.currentAid)
  const body = readOriginalNpcBodyPose({
    version: 1,
    profile: 'source-npc-body-v1',
    contentIdentity: content.identity,
    sourceAid: content.sourceAid,
    prototypeId: actor.base.prototype,
    resourcePath: clip.resourcePath,
    currentAid: hit?.aid ?? pose.currentAid,
    screenOffset: pose.screenOffset,
    frameCount: clip.framesPerRotation,
    actionFrame: clip.actionFrame,
    sourceFps: clip.rawFps,
  })
  check(
    _self._p_actorAnimation === owner &&
      _self._p_actorRotationEnrollments.get(actor.sourcePath) === row &&
      owner.readWord(actor) === pose.currentAid,
    'defender body changed during publication',
  )
  return body
}

export function _m_readActorAnimationLifecycle(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity): OriginalNpcLifecycle | null {
  const { options: o } = _self._p_scope(),
    enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  check(
    !_self._p_animationWork && !_self._p_animationRestore,
    'finish the actual actor commit before lifecycle publication',
  )
  if (!enrollment) return null
  if (enrollment.kind === 'follower') return null
  if (enrollment.kind === 'source-defender') {
    check(_self._p_actorAnimation && enrollment.actor === actor, 'Source NPC body lost its canonical word owner')
    _self.reviewActorAnimationActor(_self._p_actorAnimation, actor.sourcePath, undefined, 'presentation')
    const resource = readAuthorityResourceActor(o.resources, actor),
      state = readOriginalSourceActorState(o.resources, actor)
    check(
      resource.life === 'conscious' && (state.objectFlags & 1) === 0,
      'Source NPC lifecycle needs its actual death/status owner',
    )
    return readOriginalNpcLifecycle({ life: resource.life, corpseApplied: false, destroyed: false })
  }
  if (enrollment.kind === 'motion') {
    const owner = _self._p_npcDestructionOwner?.deref()
    if (!owner) return null
    return (
      require('../AuthorityOriginalNpcDestruction') as typeof import('../AuthorityOriginalNpcDestruction')
    ).readAuthorityNpcDestructionLifecycle(owner, actor)
  }
  check(
    _self._p_actorAnimation &&
      enrollment.actor === actor &&
      actor === o.target &&
      actor.map === o.map &&
      o.manager.entities.get(actor.id) === (actor as unknown as Entity),
    'NPC lifecycle lost its genuine Source allocation',
  )
  const resource = readAuthorityResourceActor(o.resources, actor),
    death = _self._p_npcDeath,
    actual = readAuthorityResourceOriginalNpcDeath(o.resources, actor)
  check(
    death ? death.actorId === actor.sourcePath && actual?.result === death.result : actual === null,
    'NPC lifecycle lost its private Resource/death join',
  )
  const corpseApplied = death?.corpseApplied ?? false
  if (corpseApplied)
    check(
      resource.life === 'dead' &&
        death?.result.outcome === 'completed' &&
        actor.base.flags.has('Flat') &&
        actor.base.flags.has('NoBlock'),
      'NPC corpse marker differs from its committed physical state',
    )
  const destroyed = _self.npcCorpseOwner()?.destroyed() ?? false
  check(actor.base.flags.has('Destroyed') === destroyed, 'NPC destruction lost its corpse lifecycle owner')
  return readOriginalNpcLifecycle({ life: resource.life, corpseApplied, destroyed })
}

export function _m__p_prepareActorAnimationBinding(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  image: unknown,
  clock: Readonly<{ clockNative: number; pumpRemainder: number }>,
  ownershipFlags?: OwnershipTerrainFlags,
  mode: 'restore' | 'registration' = 'restore',
  preparedRegistry?: PreparedAuthorityOriginalSourceBinding,
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalSourceBinding | null {
  if (!_self._p_actorAnimation) {
    check(image === null || image === undefined, 'unbound world refuses actor animation snapshot')
    return null
  }
  const { options: o } = _self._p_scope(),
    expected = {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target,
      resources: o.resources,
      scripts: o.scripts,
    },
    children: PreparedAuthorityOriginalSourceBinding[] = []
  let registry: PreparedAuthorityOriginalSourceBinding | undefined
  try {
    // Decode/validate the saved native state before Input owners reserve their
    // ordinary reads. Then bind the SAME Inputs to the actual new generation.
    const death = mode === 'restore' ? _self._p_nativeAttackRestore?.image.npcDeath : null
    if (death) {
      const word = readOriginalActorAnimationCheckpointWords(image).find(row => row.actorId === death.actorId)
      check(
        word && word.currentAid === death.currentAid && word.contentIdentity === death.contentIdentity,
        'NPC death and actor word restore images differ',
      )
    }
    registry =
      preparedRegistry ??
      (_self._p_animation
        ? mode === 'restore'
          ? prepareAuthorityOriginalActorAnimationSharedRestore(_self._p_actorAnimation, image, generation, expected)
          : prepareAuthorityOriginalActorAnimationSharedRegistration(
              _self._p_actorAnimation,
              generation,
              expected,
              draft,
            )
        : _self._p_actorAnimation.prepareRestore(image, generation, expected, clock))
    for (const row of _self._p_actorRotationEnrollments.values())
      if (row.kind === 'motion')
        children.push(
          (mode === 'restore' ? prepareNpcInputRestore : prepareNpcInputRegistration).call(
            row.inputs,
            generation,
            target,
            ownershipFlags,
          ),
        )
    children.push(registry)
  } catch (error) {
    const failures: unknown[] = [error]
    for (const child of [...children].reverse())
      try {
        child.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (registry && !children.includes(registry))
      try {
        registry.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Actor animation binding preparation cleanup failed')
    throw error
  }
  let started = 0,
    phase: 'prepared' | 'applied' | 'undone' | 'published' = 'prepared'
  return Object.freeze({
    preflightApply() {
      check(phase === 'prepared', 'actor binding replay')
      for (const c of children) c.preflightApply()
    },
    apply() {
      check(phase === 'prepared', 'actor binding apply replay')
      for (const c of children) {
        started++
        c.apply()
      }
      phase = 'applied'
    },
    preflightRollback() {
      for (let i = started - 1; i >= 0; i--) children[i]!.preflightRollback()
    },
    rollback() {
      for (let i = started - 1; i >= 0; i--) children[i]!.rollback()
      phase = 'undone'
    },
    rollbackComplete() {
      check(phase === 'undone', 'actual actor binding rewind required')
      for (let i = 0; i < children.length; i++) {
        if (i < started) children[i]!.rollbackComplete()
        else children[i]!.discard()
      }
      phase = 'published'
    },
    publish() {
      check(phase === 'applied', 'actor binding publication before apply')
      for (let i = children.length - 1; i >= 0; i--) children[i]!.publish()
      phase = 'published'
    },
    discard() {
      if (phase === 'undone') return
      const failures: unknown[] = []
      for (let i = children.length - 1; i >= 0; i--)
        try {
          children[i]!.discard()
        } catch (error) {
          failures.push(error)
        }
      if (failures.length) throw new AggregateError(failures, 'Actor animation binding release failed')
    },
  })
}

export function _m_bindNpcRunQueue(_self: AuthorityOriginalSpellWorld, input: AuthorityOriginalNpcRunQueueOptions): AuthorityOriginalNpcRunQueue {
  check(
    !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      _self._p_reads === 0 &&
      !_self._p_npcEnrollmentClosed,
    'startup quiescent NPC Queue enrollment required',
  )
  const options = npcRunOptions(input),
    row = _self._p_npcRow(options.actor),
    motion = _self._p_npcRotationMode0(options.actor)
  check(row && !row.run, 'movement actor already has its one Queue payload')
  readNpcRouteEditor.call(_self, options)
  check(options.world === _self && options.motion === motion, 'NPC run must use the retained World and Motion')
  const { route, ...routeOptions } = options
  assertAuthorityOriginalNpcRouteBindings(route, routeOptions)
  const queue = new AuthorityOriginalNpcRunQueue(options),
    provider = readAuthorityOriginalNpcRunMotionIntrinsics(),
    capsule = captureAuthorityOriginalNpcRunMotionCapsule(queue, motion, _self),
    grant = {}
  const run: NpcRun = {
    queue,
    grant,
    policy: _self._p_npcMovementMode === 'cohort' ? npcCohortRunPolicy : npcRunPolicy,
    options,
    capsule,
    provider,
    orderedSlot: _self._p_animation
      ? animationFreeze({ profile: 'shared-source-complete-goal-writers-v2' as const })
      : Object.freeze({ profile: 'fresh-source-lukan-complete-goal-writers-v1', slot: 0 }),
    phase: 'initializing',
    accounting: Object.freeze({ version: 1, profile: 'source-npc-inactive-action-accounting-v1', active: false }),
  }
  check(_self._p_animation || npcSize(_self._p_npcMotions) === 1, 'movement cohort requires the common scheduler')
  _self._p_npcMotions = npcChanged(_self._p_npcMotions, options.actor, animationFreeze({ ...row, run }))
  _self._p_npcRuns = npcChanged(_self._p_npcRuns, queue, run)
  _self._p_transitioning = true
  let failed = true
  try {
    if (_self._p_animation) bindAuthorityOriginalNpcRunAnimationScheduler(queue, _self, grant)
    bindAuthorityOriginalNpcMotionRunQueue(motion, queue, capsule, provider)
    initializeAuthorityOriginalNpcRunQueue(queue)
    check(
      _self._p_runForQueue(queue) === run && readAuthorityOriginalNpcRunQueueStatus(queue, _self).initialized,
      'NPC run cold initialization did not finish',
    )
    run.phase = 'ready'
    failed = false
    return queue
  } finally {
    _self._p_transitioning = false
    if (failed) disposeNpcRunWorld.call(_self)
  }
}

export function _m_assertNpcRunQueue(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft | null,
  phase: AuthorityOriginalNpcRunQueuePhase,
): void {
  _self._p_scope()
  const run = _self._p_runForQueue(queue),
    options = npcRunOptions(expected)
  check(
    ['initialize', 'live', 'sealed', 'applied', 'undone', 'published', 'discarded'].includes(phase),
    'invalid NPC run phase',
  )
  check(run && run.queue === queue, 'NPC queue is not owned by this Source World')
  check(
    run.accounting.version === 1 &&
      run.accounting.profile === 'source-npc-inactive-action-accounting-v1' &&
      run.accounting.active === false,
    'NPC action-accounting policy changed',
  )
  for (const key of npcRunKeys) check(run.options[key] === options[key], 'foreign NPC run supplier')
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'Source restore or ordinary read reserves NPC run ownership',
  )
  check(
    !_self._p_transitioning ||
      (run.phase === 'initializing' && phase === 'initialize') ||
      (draft !== null && draft === _self._p_npcRunFinalizingDraft),
    'unrelated Source transition reserves NPC run ownership',
  )
  _self._p_npcRotationMode0(options.actor)
  assertAuthorityOriginalNpcRunQueueBindings(queue, run.options)
  assertAuthorityOriginalNpcRunMotionCapsule(queue, run.capsule, run.options.motion, _self, run.provider)
  assertAuthorityOriginalNpcMotionRunQueueBindings(run.options.motion, queue, run.capsule, run.provider)
  const status = readAuthorityOriginalNpcRunQueueStatus(queue, _self)
  if (phase === 'initialize')
    check(
      run.phase === 'initializing' && !status.initialized && !status.pending && draft === null,
      'invalid NPC cold binding phase',
    )
  else {
    check(run.phase === 'ready' && status.initialized, 'NPC run is not ready')
    _self._p_npcRunWriterPolicy(run)
    if (phase !== 'live')
      check(draft !== null && status.pending, 'passive NPC run receipt lacks its actual pending draft')
  }
}

export function _m_assertSpeechFacingWriters(_self: AuthorityOriginalSpellWorld, 
  expected: Pick<
    AuthorityOriginalSpellWorldOptions,
    'manager' | 'maps' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'social' | 'admission'
  > & { readonly casting: AuthorityOriginalSpellCasting; readonly pool: AuthorityEyeCandyPool },
  actor: AuthorityEntity,
): void {
  const { options: o, owned } = _self._p_scope(),
    casting = _self._p_casting
  check(
    _self._p_speechFacingBootstrap.profile === 'fresh-source-unimported-speech-goals-v1' &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      npcSize(_self._p_npcMotions) === 0 &&
      npcSize(_self._p_npcRuns) === 0,
    'speech facing requires the fresh unimported no-NPC-motion writer profile',
  )
  for (const key of [
    'manager',
    'maps',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'social',
    'admission',
  ] as const)
    check(expected[key] === o[key], 'foreign speech world supplier: ' + key)
  check(
    casting &&
      casting === expected.casting &&
      owned.pool === expected.pool &&
      o.pcMotion?.profile === 'selected-source-pc16086-private-walk-v1' &&
      Object.getPrototypeOf(o.admission) === AuthorityEditorSpellAdmissionWorld.prototype,
    'actual Source editor/casting/pool owners required',
  )
  assertEditor(o.admission as AuthorityEditorSpellAdmissionWorld, o.manager, o.map, o.player, o.scripts, o.resources)
  check(
    actor !== o.player &&
      actor !== o.target &&
      actor.map === o.map &&
      actor.base.type === 'Npc' &&
      actor.base.prototype === 17106,
    'selected Source Lukan facing actor required',
  )
  assertAuthoritySourceCastingActorGoalsExcluded(
    casting,
    owned.backend,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      references: o.references,
      resources: o.resources,
    },
    actor,
  )
  assertAuthoritySourceActorEffectTargetsExcluded(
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
    actor,
  )
  check(
    _self._p_options === o &&
      _self._p_owned === owned &&
      _self._p_casting === casting &&
      npcSize(_self._p_npcMotions) === 0 &&
      npcSize(_self._p_npcRuns) === 0 &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning,
    'Source speech writer policy changed during review',
  )
}

export function _m__p_npcRunWriterPolicy(_self: AuthorityOriginalSpellWorld, run: NpcRun): void {
  const { options: o, owned } = _self._p_scope(),
    actor = run.options.actor
  check(
    run.orderedSlot.profile === 'shared-source-complete-goal-writers-v2'
      ? _self._p_animation &&
          _self._p_castingAnimationGrant &&
          run.grant &&
          _self._p_speechFacingBootstrap.profile === 'fresh-source-unimported-speech-goals-v1' &&
          !_self._p_actorRotationEnrollments.has(actor.sourcePath)
      : run.orderedSlot.slot === 0,
    'unknown Source goal-writer policy',
  )
  check(
    _self._p_casting &&
      _self._p_npcRow(actor)?.run === run &&
      actor !== o.player &&
      actor !== o.target &&
      actor.base?.type === 'Npc',
    'actual Source movement writer exclusion required',
  )
  assertAuthoritySourceCastingActorGoalsExcluded(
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
    actor,
  )
  assertAuthoritySourceActorEffectTargetsExcluded(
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
    actor,
  )
  assertAuthorityOriginalNpcRunQueueGoalPolicy(run.queue, _self, actor)
}

export function _m_arbitrateNpcRunPriority(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  actorId: string,
  priority: 2,
  secondary: 0,
  forced: 1,
  draft: ScriptTransactionDraft,
): 1 {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  const run = _self._p_runForQueue(queue)
  check(
    actorId === run.options.actor.sourcePath && priority === 2 && secondary === 0 && forced === 1,
    'actual424070 Source priority arguments required',
  )
  const slot = readAuthorityOriginalNpcRunGoalSlot(queue, _self, draft)
  check(
    slot.requesting &&
      !slot.active &&
      !slot.processing &&
      slot.generation === slot.candidateGeneration &&
      (run.orderedSlot.profile === 'shared-source-complete-goal-writers-v2'
        ? slot.slot === null && slot.commonCell === null
        : slot.slot === run.orderedSlot.slot),
    'initial priority arbitration requires the actual inactive allocation',
  )
  if (_self._p_animation) {
    const work = _self._p_animationWork
    check(
      work?.draft.deref() === draft && work.phase === 'preparing' && work.plan.cells(actorId).length === 0,
      'the complete common writer set contains a competing actor allocation',
    )
  }
  return 1
}

export function _m_readNpcActorPriority(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): number {
  _self._p_scope()
  const run = _self._p_npcRow(actor)?.run
  check(
    _self._p_npcMovementMode === 'cohort' &&
      run &&
      run.phase === 'ready' &&
      _self._p_animation &&
      actor === run.options.actor &&
      run.policy.profile === 'source-critter-native-run-mode0-v1',
    'priority requires the actual generic Source movement actor',
  )
  assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
  return readAuthorityOriginalNpcRunQueueActorPriority(run.queue, _self, actor, draft)
}

export function _m_readNpcRunActorPriority(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalNpcRunQueuePhase,
): number {
  assertNpcRunQueue.call(_self, queue, expected, draft, phase)
  const run = _self._p_runForQueue(queue),
    { options: o } = _self._p_scope(),
    core = _self._p_animationRunOwner(queue, expected, run.grant)
  check(
    _self._p_npcMovementMode === 'cohort' &&
      core &&
      !_self._p_animationRestore &&
      run.phase === 'ready' &&
      run.orderedSlot.profile === 'shared-source-complete-goal-writers-v2' &&
      run.policy.profile === 'source-critter-native-run-mode0-v1',
    'priority requires the paired generic common goal owner',
  )
  const actor = run.options.actor,
    handle = animationApply(animationReferenceHandle, o.references, [actor]),
    resolved = handle ? animationApply(animationReferenceResolve, o.references, [handle]) : null
  check(
    handle &&
      resolved?.entity === actor &&
      resolved.handle.low === handle.low &&
      resolved.handle.high === handle.high,
    'priority requires its actual current Reference actor',
  )
  const work = _self._p_animationWork
  let cells: readonly OriginalAnimationCellView[]
  if (!work) cells = readOriginalAnimationSchedulerCells(core)
  else {
    check(work.draft.deref() === draft, 'priority belongs to another common animation draft')
    if (work.phase === 'preparing') {
      check(_self._p_animationRevision === work.beforeRevision, 'priority common prefix changed')
      cells = work.plan.cells()
    } else if (work.phase === 'sealed' || work.phase === 'applied' || work.phase === 'published') {
      check(
        work.receipt &&
          _self._p_animationRevision === (work.phase === 'sealed' ? work.beforeRevision : work.appliedRevision),
        'priority common receipt changed',
      )
      cells = work.receipt.cells
    } else {
      check(
        work.phase === 'undone' && _self._p_animationRevision === work.undoneRevision,
        'priority common rewind changed',
      )
      cells = work.beforeCells
    }
  }
  const q = readAuthorityOriginalNpcRunPrioritySlot(queue, _self, draft, phase)
  check(q.actor === actor, 'priority Queue actor changed')
  let actual: OriginalAnimationCellView | null = null
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]!
    if (cell.subject !== actor.sourcePath) continue
    check(cell.lane === 'run' && !actual, 'priority reached an unknown same-subject goal owner')
    actual = cell
  }
  if (q.cell) {
    const c = q.cell
    check(
      actual &&
        actual.key === c.key &&
        actual.slot === c.slot &&
        actual.generation === c.generation &&
        actual.allocationSerial === c.allocationSerial &&
        c.lane === 'run' &&
        c.subject === actor.sourcePath,
      'priority private payload/common allocation differs',
    )
  } else check(!actual && !q.active, 'priority has an unowned common allocation')
  const slots: OriginalActorGoalSlot[] = []
  if (actual) {
    // Native idSlot is live only while this genuine Queue payload owns its
    // allocated frame stack. A retained post-free Core tail is NOT eligible.
    npcAppend(
      slots,
      animationFreeze({
        slot: actual.slot,
        idSlot: q.active ? actual.slot : -1,
        flags: q.flags,
        goalDepth: q.depth,
        actor: animationFreeze({ low: handle.low, high: handle.high }),
        rootGoal: q.rootGoal,
        currentGoal: q.currentGoal,
      }),
    )
  }
  return readOriginalActorGoalPriority(slots, { low: handle.low, high: handle.high }, npcPriorityHeaders)
}

export function _m_requestNpcAgendaMove(_self: AuthorityOriginalSpellWorld, 
  actor: AuthorityEntity,
  target: OriginalRunNativePoint,
  opaque7: 1 | 3,
  draft: ScriptTransactionDraft,
): boolean {
  _self._p_scope()
  const run = _self._p_npcRow(actor)?.run
  check(
    run && run.phase === 'ready' && _self._p_animation && actor === run.options.actor,
    'goal7 requires the actual bound Source movement actor',
  )
  check(opaque7 === 1 || opaque7 === 3, 'actual recurring standpoint/waypoint operand required')
  assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
  return requestAuthorityOriginalNpcMoveNearShared(run.queue, target, opaque7, draft)
}

export function _m_requestNpcPickup(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, target: AuthorityEntity | null, draft: ScriptTransactionDraft): 0 | 1 {
  _self._p_scope()
  const run = _self._p_npcRow(actor)?.run
  check(
    run &&
      run.phase === 'ready' &&
      _self._p_animation &&
      actor === run.options.actor &&
      _self._p_npcMovementMode === 'cohort' &&
      run.policy.profile === 'source-critter-native-run-mode0-v1',
    'pickup requires actual generic Source common owner',
  )
  assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
  return requestAuthorityOriginalNpcPickupShared(run.queue, target, draft)
}

export function _m_arbitrateNpcAgendaPickupPriority(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
  _self._p_scope()
  const run = _self._p_npcRow(actor)?.run
  check(
    run &&
      run.phase === 'ready' &&
      _self._p_animation &&
      actor === run.options.actor &&
      _self._p_npcMovementMode === 'cohort' &&
      run.policy.profile === 'source-critter-native-run-mode0-v1',
    'pickup priority requires the actual generic Source movement actor',
  )
  assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
  const result = interruptAuthorityOriginalNpcRunUnselectedShared(run.queue, 3, draft)
  // No live slot is native424070 success, while44E2C0 itself returns0 for an
  // inactive AnimID. The actual private Queue distinguishes that case.
  if (result === 0) {
    const slot = readAuthorityOriginalNpcRunGoalSlot(run.queue, _self, draft)
    check(
      !slot.active && !slot.processing && slot.commonCell === null,
      'priority3 unexpectedly refused an owned priority2 frame',
    )
  }
  return 1
}

export function _m_readNpcRunQueueInitialState(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): AuthorityOriginalNpcRunQueueInitialState {
  assertNpcRunQueue.call(_self, queue, expected, null, 'initialize')
  // A fresh Source model has no imported original animation slots. This is
  // an explicit zero-filled cold-slot profile, not native save restoration.
  return {
    profile: _self._p_animation
      ? 'fresh-source-npc-cold-run-buffer-v3'
      : 'fresh-source-npc-cold-run-slot-zero-buffer-v2',
    path: {
      flags: 1,
      capacity: 200,
      index: 0,
      count: 0,
      maximumSteps: 0,
      maximumLimit: 0,
      ownerDepth: 0,
      from: { low: 0, high: 0 },
      target: { low: 0, high: 0 },
      directions: Array<number>(200).fill(0),
    },
    extraTarget: null,
    frameIntervalMs: 0,
  }
}

export function _m_readNpcRunRegistrationEnabled(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  readOriginalPickupCounter(_self._p_pickupCounter.counter)
  check(
    _self._p_npcRegistrationPolicy.profile === 'fresh-source-animation-registration-enabled-v1' &&
      _self._p_npcRegistrationPolicy.disabled === false,
    'unsupported Source registration-disable policy',
  )
  return 1
}

export function _m_readNpcRunCombatMode(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): 0 {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  const policy = _self._p_runForQueue(queue).accounting
  check(
    policy.profile === 'source-npc-inactive-action-accounting-v1' && policy.active === false,
    'actual native combat-active constructor is unsupported',
  )
  return 0
}

export function _m_accountNpcRun(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  operation: 'admit' | 'debit' | 'stop',
  cost: number,
): 1 {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  check(operation === 'admit' || operation === 'debit' || operation === 'stop', 'invalid NPC accounting operation')
  check(
    operation === 'stop' ? cost === 0 : cost === 1 || cost === 2 || (operation === 'debit' && cost === 4),
    'invalid NPC accounting cost',
  )
  const policy = _self._p_runForQueue(queue).accounting
  check(policy.active === false, 'active native action accounting is not implemented')
  return 1
}

export function _m_readNpcRouteEditor(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalNpcRouteBindings): AuthorityEditorSpellAdmissionWorld {
  check(
    !_self._p_preparing &&
      !_self._p_restore &&
      (!_self._p_transitioning || _self._p_npcRunFinalizingDraft !== null) &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const { options: o } = _self._p_scope(),
    motion = _self._p_npcRotationMode0(expected.actor)
  check(
    o.manager === expected.manager &&
      o.maps === expected.maps &&
      o.map === expected.map &&
      o.player === expected.player &&
      o.scripts === expected.scripts &&
      o.resources === expected.resources &&
      o.references === expected.references &&
      o.ownership === expected.ownership &&
      o.social === expected.social &&
      o.catalog === expected.catalog &&
      _self._p_npcRow(expected.actor)?.inputs === expected.inputs &&
      motion === expected.motion,
    'NPC route adapter belongs to another source world or motion/input owner',
  )
  return o.admission as AuthorityEditorSpellAdmissionWorld
}

export function _m_readNpcPlanningOwners(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalNpcRouteBindings): Readonly<{
  pcMotion: AuthorityOriginalPcMotion | null
  npcMotion: AuthorityOriginalNpcMotion | null
  currentAid: AuthorityOriginalCurrentAid
  pcInputs: AuthorityOriginalPcMotionInputs | null
  currentAidContent: AuthorityOriginalSpellWorldOptions['lightContent']
}> {
  check(
    expected &&
      typeof expected === 'object' &&
      !types.isProxy(expected) &&
      (planningWorldPrototype(expected) === Object.prototype || planningWorldPrototype(expected) === null) &&
      planningWorldKeys(expected).length <= 32,
    'plain bounded planning route tuple required',
  )
  check(
    _self._p_options &&
      _self._p_owned &&
      !_self._p_preparing &&
      !_self._p_restore &&
      (!_self._p_transitioning || _self._p_npcRunFinalizingDraft !== null) &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'planning source world is disposed or quarantined',
  )
  const o = _self._p_options,
    keys = [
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
    ] as const
  for (let index = 0; index < keys.length; index++) {
    const before = planningWorldDescriptor(o, keys[index]!),
      after = planningWorldDescriptor(expected, keys[index]!)
    check(
      before && after && Object.hasOwn(after, 'value') && after.value === before.value,
      'planning owner belongs to another world tuple',
    )
  }
  const selectedRow = _self._p_npcRow(Object.getOwnPropertyDescriptor(expected, 'actor')?.value),
    selected = [
      ['actor', selectedRow?.actor],
      ['inputs', selectedRow?.inputs],
      ['motion', selectedRow?.motion],
    ] as const
  for (let index = 0; index < selected.length; index++) {
    const [key, value] = selected[index]!,
      field = planningWorldDescriptor(expected, key)
    check(
      value && field && Object.hasOwn(field, 'value') && field.value === value,
      'planning owner belongs to another NPC tuple',
    )
  }
  return planningWorldFreeze({
    pcMotion: _self._p_pcMotion,
    npcMotion: selectedRow!.motion,
    currentAid: _self._p_owned.aid,
    pcInputs: _self._p_pcMotionInputs,
    currentAidContent: o.lightContent,
  })
}

export function _m_assertNpcRouteSceneryEffectTargetsExcluded(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalNpcRouteBindings): void {
  readNpcRouteEditor.call(_self, expected)
  const { options: o, owned } = _self._p_scope()
  assertAuthoritySourceSceneryEffectTargetsExcluded(owned.pool, o.map, {
    profile: 'selected-source-salve-current-words-v1',
    maps: o.maps,
    currentAid: owned.aid,
    resources: o.resources,
    scripts: o.scripts,
    lights: o.overlayLights,
  })
}
