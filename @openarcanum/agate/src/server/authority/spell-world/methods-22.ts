import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readOriginalPcKnockdownArt,
} from '../OriginalPcMotionContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcAttackArt,
} from '../OriginalPcMotionContent'
import {
  readAuthorityPcCorpseDeathNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityNpcCorpseDeathNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityResourceOriginalNpcDeath,
  readAuthorityResourceOriginalPcDeath,
  readAuthorityResourcePreparedPcDeath,
} from '../AuthorityResources'
import {
  readOriginalPcVaultArt,
  readOriginalPcMovementArt,
} from '../OriginalPcMotionContent'
import AuthorityBloodBirths, {
  readAuthorityBloodSourceMember,
  readAuthorityCommittedBloodArt,
  readAuthorityBloodRestoreImage,
  snapshotAuthorityBloodBodies,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import {
  readAuthorityBloodBirthNotification,
} from '../AuthorityRuntimeReferences'
import {
  patchOriginalBloodGoalArt,
} from '../OriginalActorGoalData'
import {
  type OriginalProjectileGoalState,
} from '../OriginalProjectileGoalRun'
import {
  readOriginalDamageEyeCandyNativeFacts,
} from '../OriginalAnimEyeCandyContent'
import {
  decodeOriginalEyeCandyArtId,
  setOriginalEyeCandyArtScale,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileBirthOwner,
  assertAuthorityProjectileReferenceBindings,
  snapshotAuthorityProjectileBodies,
  readAuthorityProjectileRestoreImage,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import {
  readOriginalNativeCombatCheckpoint,
  type OriginalBloodGoalCheckpoint,
  type OriginalNativeCombatCheckpoint,
  type OriginalNativeCombatReference,
} from '../OriginalNativeCombatCheckpoint'
import {
  validateOriginalNpcReactionEnrollment,
  readOriginalNpcReactionState,
  type OriginalNpcReactionState,
} from '../OriginalNpcReactionState'
import {
  readOriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  originalSocialInt,
  originalSocialActor,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  readAuthorityResourcePreparedNpcDeath,
} from '../AuthorityResources'
import {
  readAuthorityOriginalAttackPayloadStatus,
  snapshotAuthorityOriginalAttackPayload,
  prepareAuthorityOriginalAttackPayloadRestore,
  assertAuthorityOriginalAttackPayloadCanDispose,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeActorState,
  assertAuthorityOriginalAttackNativeCanDispose,
} from '../AuthorityOriginalAttackNative'

import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
} from '../OriginalNpcCombatArtContent'
import type Entity from '../../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  captureManagerPlanningAllocationFromLease,
  type EntitySpatialAllocationStamp,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
  checkpointOriginalAnimationScheduler,
  type OriginalAnimationCellView,
  type OriginalAnimationSavedCell,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  type OriginalPortalSourceMetadata,
} from '../DoorInteractions'
import {
  readOriginalPortalArtInfo,
} from '../OriginalPortalArtContent'
import {
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  snapshotAuthorityOriginalNativePcMotion,
} from '../AuthorityOriginalPcMotion'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateMember,
} from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalNativePcAid,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalSourcePcFateCheckpoint,
} from '../AuthorityOriginalSpellHealModifiers'
import type Flags from '../../../shared/Flags'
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
  animationReferenceHandle,
  animationReferenceResolve,
  check,
  nativeBloodImageKey,
  nativeBodyImageKey,
  nativePortalSource,
  npcAppend,
  npcCaptureLive,
  npcSize,
  type AnimationRestore,
  type BloodCell,
  type BloodRuntimeState,
  type Casting,
  type CommittedProjectile,
  type DamageCell,
  type DeathCell,
  type FidgetCell,
  type NativeAttackRestore,
  type NativeGoalRosters,
  type NativePortalRecord,
  type NpcAttackCell,
  type NpcDeathRuntime,
  type NpcKnockdownCell,
  type Operation,
  type PcActionCell,
  type Restore,
  type StunCell,
} from './support'
import {
  attackNativeMetadata,
  attackNativeOwners,
  fidgetCapture,
  nativeAttackRestoreRead,
  npcCorpseOwner,
  pcCorpseOwner,
  projectileAllocationLease,
  sourceAttackTargetInputMetadataRead,
} from '../AuthorityOriginalSpellWorld'

export function _m_nativeCombatCheckpoint(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  births: AuthorityProjectileBirths,
): OriginalNativeCombatCheckpoint {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair && pair.native === native, 'actual paired Source checkpoint owner required')
  const quiescent = () => {
    check(
      !_self._p_animationWork &&
        !_self._p_animationRestore &&
        !_self._p_animationDraining &&
        !_self._p_animationFailure &&
        !_self._p_loadingPcMotion &&
        !_self._p_preparing &&
        !_self._p_restore &&
        !_self._p_transitioning,
      'finish Source combat transaction before checkpoint capture',
    )
    assertAuthorityOriginalAttackNativeCanDispose(native)
  }
  quiescent()
  // Authenticate the real World/Native/Server tuple before any body supplier.
  animationApply(attackNativeOwners, _self, [native])
  const server = npcCaptureLive(pair.server)
  check(
    server && pair.readProjectileBirths(server, _self, pair.actor) === births,
    'actual paired projectile factory required even for an empty checkpoint',
  )
  assertAuthorityProjectileBirthOwner(births, o.manager, o.scripts.engine, o.ownership)
  assertAuthorityProjectileReferenceBindings(births, o.manager, o.maps)
  const bloodOwner = _self._p_bloodServer ? _self._p_bloodServices().owner : null
  check(!_self._p_blood.length || bloodOwner, 'actual blood body owner required')
  const pcDeath =
      readAuthorityResourceActor(o.resources, o.player).life === 'dead' ? _self.sourcePcDeathCheckpoint(native) : null,
    npcDeath = _self.sourceNpcDeathCheckpoint(native),
    npcDeathOwner = _self._p_npcDeath
  return _self._p_read(() => {
    quiescent()
    const { core, cells } = _self._p_animationCommitted(),
      revision = _self._p_animationRevision,
      blood = _self._p_blood,
      bloodStates = _self._p_bloodStates,
      pcActions = _self._p_pcActions,
      npcAttacks = _self._p_npcAttackCells,
      portals = _self._p_portalRecords,
      stuns = _self._p_stuns,
      fidgets = _self._p_fidgets,
      projectiles = _self._p_projectiles,
      states = _self._p_projectileStates,
      damage = _self._p_damageCells,
      combat = _self._p_sourceCombat,
      npcImpactMemory = _self._p_npcImpactMemory,
      npcReactions = _self._p_npcReactions,
      npcExperience = _self._p_npcExperience,
      attack = snapshotAuthorityOriginalAttackPayload(pair.payload),
      actorWords = readAuthorityOriginalAttackNativeActorState(native, pair.actor),
      pc = peekAuthorityOriginalNativePcAid(_self._p_scope().owned.aid, _self, native),
      pcMotion = snapshotAuthorityOriginalNativePcMotion(_self._p_pcMotion!, _self, native),
      scheduler = checkpointOriginalAnimationScheduler(core),
      projectileBodies = snapshotAuthorityProjectileBodies(births),
      bloodBodies = bloodOwner ? snapshotAuthorityBloodBodies(bloodOwner) : null,
      references: OriginalNativeCombatReference[] = []
    const remember = (handle: Readonly<{ low: number; high: number }>, id?: string) => {
      if (handle.low === 0 && handle.high === 0) return
      const r = animationApply(animationReferenceResolve, o.references, [handle])
      check(r && (!id || r.entity.sourcePath === id), 'saved native operand lost its actual Reference')
      const roundtrip = animationApply(animationReferenceHandle, o.references, [r.entity])
      check(
        roundtrip && roundtrip.low === handle.low && roundtrip.high === handle.high,
        'saved native operand Reference differs',
      )
      if (!references.some(v => v.handle.low === handle.low && v.handle.high === handle.high))
        references.push(
          animationFreeze({
            id: r.entity.sourcePath,
            handle: animationFreeze({ low: handle.low, high: handle.high }),
          }),
        )
    }
    const actor = (e: AuthorityEntity) => {
      const h = animationApply(animationReferenceHandle, o.references, [e])
      check(h, 'checkpoint actor Reference required')
      remember(h, e.sourcePath)
    }
    const data = (d: OriginalInitializedActorGoalData) => {
      remember(d.self)
      for (const k of [4, 6, 8, 10]) remember({ low: d.knownWords[k]!, high: d.knownWords[k + 1]! })
    }
    const notifications = (rows: readonly OriginalNotificationWrites[]) => {
      for (const n of rows) remember(n.currentHandle)
    }
    const cell = (c: OriginalAnimationCellView) =>
      animationFreeze({
        slot: c.slot,
        generation: c.generation,
        allocationSerial: c.allocationSerial,
        lane: c.lane,
        subject: c.subject,
      })
    actor(pair.actor)
    actor(o.player)
    for (const row of _self._p_actorRotationEnrollments.values()) actor(row.actor)
    remember({ low: combat.itemTriggerSourceLow, high: combat.itemTriggerSourceHigh })
    if (attack.goal) {
      for (const r of attack.goal.operands) remember(r.handle, r.id)
      for (const f of attack.goal.state.frames) {
        remember(f.self)
        remember(f.target)
        if (f.block) remember(f.block)
        if (f.scratch) remember(f.scratch)
        if (f.parent) remember(f.parent)
      }
    }
    const savedPcAttacks = pcActions.map(row => {
      _self._p_assertPcAction(row, cells)
      data(row.data)
      notifications(row.notifications)
      const operands = row.pins.map(pin => {
          const actor = pin.actor.deref()
          check(actor, 'retained PC action operand expired')
          remember(pin.handle, actor.sourcePath)
          return animationFreeze({ id: actor.sourcePath, handle: pin.handle })
        }),
        target = row.pins
          .find(pin => pin.handle.low === row.data.knownWords[4] && pin.handle.high === row.data.knownWords[5])
          ?.actor.deref()
      check(
        row.kind === 'item-use' ||
          target === o.target ||
          (!target && row.data.knownWords[4] === 0 && row.data.knownWords[5] === 0),
        'actual retained PC action target required',
      )
      return {
        cell: cell(row.common),
        state: row.state,
        targetId: target?.sourcePath ?? null,
        initialData: row.data,
        notifications: row.notifications,
        operands,
      }
    })
    const knockdownOwner = _self._p_npcKnockdown,
      npcKnockdown = knockdownOwner
        ? (() => {
            const row = knockdownOwner
            _self._p_assertNpcKnockdown(row, cells)
            data(row.data)
            notifications(row.notifications)
            for (const frame of row.state.frames) remember(frame.self)
            return {
              cell: cell(row.common),
              state: row.state,
              initialData: row.data,
              notifications: row.notifications,
              initialDueNative: row.dueNative,
            }
          })()
        : null
    const savedNpcAttacks = npcAttacks.map(row => {
      _self._p_assertNpcAttackCell(row, cells)
      data(row.data)
      notifications(row.notifications)
      for (const frame of row.state.frames) {
        remember(frame.self)
        remember(frame.target)
      }
      return {
        cell: cell(row.common),
        state: row.state,
        targetId: row.pins[1]!.actor.deref()!.sourcePath,
        initialData: row.data,
        notifications: row.notifications,
        initialDueNative: row.dueNative,
      }
    })
    const savedPortals = _self._p_portalImages(portals, cells)
    for (const p of portals) actor(p.source.entity)
    for (const p of savedPortals)
      for (const c of p.cells) {
        data(c.initialData)
        notifications(c.notifications)
      }
    const savedStuns = stuns.map(f => {
      _self._p_assertStun(f, cells)
      if (f.actor.deref() === o.player) {
        check(_self._p_pcMotionContent, 'native PC stun content missing')
        readOriginalPcStunArt(_self._p_pcMotionContent, ((pc.word & ~0x7c7c0) | (23 << 6)) >>> 0)
      } else {
        const e = _self._p_actorRotationEnrollments.get(f.actorId)
        check(e && isOriginalNpcCombatArtContent(e.content), 'NPC stun capture content missing')
        readOriginalNpcCombatArtClip(
          e.content,
          (originalCurrentAidAnimationChange(_self._p_actorAnimation!.readPose(o.target)!.currentAid, 23).aid &
            ~0x7c000) >>>
            0,
        )
      }
      data(f.data)
      data(f.state.data)
      notifications(f.notifications)
      return {
        cell: cell(f.common),
        state: f.state,
        initialData: f.data,
        notifications: f.notifications,
        initialDueNative: f.dueNative,
      }
    })
    const savedFidgets = fidgets.map(f => {
      _self._p_assertFidget(f, cells)
      data(f.data)
      data(f.state.data)
      notifications(f.notifications)
      return {
        cell: cell(f.common),
        state: f.state,
        initialData: f.data,
        notifications: f.notifications,
        initialDueNative: f.dueNative,
      }
    })
    const savedProjectiles = projectiles.map(p => {
      check(npcCaptureLive(p.owner) === births, 'projectile belongs to another body owner')
      _self._p_assertCommittedProjectile(p, cells)
      const state = _self._p_projectileState(p)
      data(p.data)
      data(p.initialState.data)
      data(state.data)
      notifications(p.notifications)
      return {
        cell: p.common && cells.some(c => c.key === p.common!.key) ? cell(p.common) : null,
        state,
        initialState: p.initialState,
        initialData: p.data,
        notifications: p.notifications,
        initialDueNative: p.dueNative,
      }
    })
    const savedBlood = blood.map(b => {
      check(b.owner.deref() === bloodOwner, 'blood belongs to another body owner')
      _self._p_assertBloodCell(b, cells)
      const state = _self._p_bloodState(b)
      data(b.data)
      data(b.initialState.data)
      data(state.data)
      notifications(b.notifications)
      return {
        cell: state.active && b.common ? cell(b.common) : null,
        state,
        initialState: b.initialState,
        initialData: b.data,
        notifications: b.notifications,
        decays: _self._p_bloodRuntime(b).decays,
      }
    })
    const savedDamage = damage.map(d => {
      _self._p_assertDamageCell(d, cells)
      remember(d.state.data.self)
      notifications(d.notifications)
      return { cell: cell(d.common), state: d.state, effectId: d.effectId, notifications: d.notifications }
    })
    if (pcDeath?.goal) {
      data(pcDeath.goal.initialData)
      data(pcDeath.goal.state.data)
      notifications(pcDeath.goal.notifications)
    }
    if (npcDeath?.goal) {
      data(npcDeath.goal.initialData)
      data(npcDeath.goal.state.data)
      notifications(npcDeath.goal.notifications)
    }
    for (const b of projectileBodies.bodies)
      if (b.parentWeaponId && !references.some(r => r.id === b.parentWeaponId)) {
        let weapon: AuthorityEntity | undefined
        for (const e of o.manager.entities.values())
          if (e.sourcePath === b.parentWeaponId) {
            check(!weapon, 'ambiguous projectile weapon identity')
            weapon = e as unknown as AuthorityEntity
          }
        check(weapon, 'projectile parent weapon allocation required')
        actor(weapon)
      }
    const pcStun = pc.stunCell
      ? cells.find(c => c.key === pc.stunCell && c.lane === 'stun' && c.subject === o.player.sourcePath)
      : null
    check(
      !pc.stunCell || (pcStun && stuns.some(row => row.common.key === pcStun.key)),
      'native PC stun word lost its actual common payload',
    )
    const pcStrike = pc.strikeCell
      ? cells.find(c => c.key === pc.strikeCell && c.lane === 'attack' && c.subject === o.player.sourcePath)
      : null
    const pcKnockdown =
      pc.knockdownCell && !pc.prone
        ? cells.find(c => c.key === pc.knockdownCell && c.lane === 'knockdown' && c.subject === o.player.sourcePath)
        : null
    check(!pc.knockdownCell || pcKnockdown || pc.prone, 'PC knockdown lost its actual common cell or retired origin')
    check(
      !pc.strikeCell || (pcStrike && pcActions.some(row => row.kind === 'attack' && row.common.key === pcStrike.key)),
      'native PC strike word lost its actual common payload',
    )
    const pcFidget = pc.fidgetCell
      ? cells.find(c => c.key === pc.fidgetCell && c.lane === 'fidget' && c.subject === o.player.sourcePath)
      : null
    for (const row of npcImpactMemory.actors)
      for (const id of [row.id, row.lastAttackerId, ...row.hostileIds])
        if (id !== null && !references.some(r => r.id === id)) {
          let member: AuthorityEntity | undefined
          for (const e of o.manager.entities.values())
            if (e.sourcePath === id) {
              check(!member, 'ambiguous NPC memory Reference')
              member = e as unknown as AuthorityEntity
            }
          check(member, 'NPC memory lost its live Source Reference')
          actor(member)
        }
    for (const row of npcReactions.actors)
      for (const id of [row.id, row.combatFocusId, row.fleeingFromId])
        if (id !== null && !references.some(r => r.id === id)) {
          let member: AuthorityEntity | undefined
          for (const e of o.manager.entities.values())
            if (e.sourcePath === id) {
              check(!member, 'ambiguous reaction Reference')
              member = e as unknown as AuthorityEntity
            }
          check(member, 'reaction lost its live Reference')
          actor(member)
        }
    for (const row of npcExperience.actors)
      if (!references.some(r => r.id === row.id)) {
        let member: AuthorityEntity | undefined
        for (const e of o.manager.entities.values())
          if (e.sourcePath === row.id) {
            check(!member, 'ambiguous experience Reference')
            member = e as unknown as AuthorityEntity
          }
        check(member, 'experience lost its live Reference')
        actor(member)
      }
    if (pc.actionMotionCell)
      check(
        pcMotion.profile === 'selected-source-pc16086-native-checkpoint-v1' &&
          pcMotion.cell &&
          cells.find(c => c.key === pc.actionMotionCell)?.slot === pcMotion.cell.slot,
        'PC Vault word lost its defining physical motion allocation',
      )
    const result = readOriginalNativeCombatCheckpoint({
      version: 25,
      profile: 'original-native-combat-checkpoint-v25',
      sourceActorId: pair.actorId,
      playerId: o.player.sourcePath,
      pcFateFlags: readAuthorityOriginalSourcePcFateCheckpoint(_self._p_scope().owned.modifiers),
      actorWords,
      combat,
      pcAid: {
        currentAid: pc.word,
        revision: pc.revision,
        prone: pc.prone !== null,
        fidget: pcFidget ? cell(pcFidget) : null,
        stun: pcStun ? cell(pcStun) : null,
        strike: pcStrike ? cell(pcStrike) : null,
        knockdown: pc.prone ?? (pcKnockdown ? cell(pcKnockdown) : null),
      },
      pcMotion,
      damageCatalogIdentity: _self._p_damageContent?.identity ?? null,
      projectileDelayMs: _self._p_projectileDefaultDelay,
      pcDeath,
      npcDeath,
      npcKnockdown,
      scheduler,
      references,
      npcImpactMemory,
      npcReactions,
      npcExperience,
      attack,
      pcAttacks: savedPcAttacks,
      npcAttacks: savedNpcAttacks,
      portals: savedPortals,
      stuns: savedStuns,
      fidgets: savedFidgets,
      projectiles: savedProjectiles,
      damage: savedDamage,
      projectileBodies,
      blood: savedBlood,
      bloodBodies,
    })
    check(
      _self._p_npcDeath === npcDeathOwner && _self._p_npcKnockdown === knockdownOwner,
      'NPC death/knockdown changed during Native capture',
    )
    quiescent()
    check(
      _self._p_blood === blood &&
        _self._p_bloodStates === bloodStates &&
        _self._p_sourceAttack === pair &&
        _self._p_animation === core &&
        _self._p_animationRevision === revision &&
        _self._p_pcActions === pcActions &&
        _self._p_npcAttackCells === npcAttacks &&
        _self._p_portalRecords === portals &&
        _self._p_stuns === stuns &&
        _self._p_fidgets === fidgets &&
        _self._p_projectiles === projectiles &&
        _self._p_projectileStates === states &&
        _self._p_damageCells === damage &&
        _self._p_sourceCombat === combat &&
        _self._p_npcImpactMemory === npcImpactMemory &&
        _self._p_npcReactions === npcReactions &&
        _self._p_npcExperience === npcExperience,
      'native checkpoint changed during capture',
    )
    animationApply(attackNativeOwners, _self, [native])
    check(
      pair.readProjectileBirths(server, _self, pair.actor) === births,
      'native checkpoint projectile factory changed during capture',
    )
    check(
      readAuthorityOriginalAttackPayloadStatus(pair.payload).revision === attack.revision &&
        readAuthorityOriginalAttackNativeActorState(native, pair.actor) === actorWords,
      'native checkpoint owner changed during capture',
    )
    const pcAfter = peekAuthorityOriginalNativePcAid(_self._p_scope().owned.aid, _self, native)
    check(
      pcAfter.word === pc.word &&
        pcAfter.revision === pc.revision &&
        pcAfter.fidgetCell === pc.fidgetCell &&
        pcAfter.stunCell === pc.stunCell &&
        pcAfter.strikeCell === pc.strikeCell &&
        pcAfter.knockdownCell === pc.knockdownCell &&
        pcAfter.prone === pc.prone &&
        pcAfter.actionMotionCell === pc.actionMotionCell,
      'native PC word changed during capture',
    )
    check(
      JSON.stringify(snapshotAuthorityOriginalNativePcMotion(_self._p_pcMotion!, _self, native)) ===
        JSON.stringify(pcMotion),
      'native PC motion changed during capture',
    )
    if (bloodOwner)
      check(
        _self._p_bloodServices().owner === bloodOwner &&
          bloodBodies &&
          nativeBloodImageKey(snapshotAuthorityBloodBodies(bloodOwner)) === nativeBloodImageKey(bloodBodies),
        'blood checkpoint body owner changed',
      )
    for (const r of references) remember(r.handle, r.id)
    return result
  })
}

export function _m__p_prepareNativeCombatRestore(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  input: unknown,
  budgetImage: unknown,
  projectileRestore?: AuthorityProjectileBirthRestore,
  bloodRestore?: AuthorityBloodBirthRestore,
  parent?: Restore,
): PreparedAuthorityOriginalSourceBinding {
  check(
    !_self._p_nativeAttackRestore &&
      !_self._p_nativeAttackRestorePreparing &&
      !_self._p_nativeAttackRestoreTransitioning &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      !_self._p_animationDraining &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      (parent
        ? _self._p_preparing === parent.token && parent.generation === generation && !parent.nativeCombat
        : !_self._p_preparing) &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'quiescent World required for native attack restore',
  )
  const token = animationFreeze({})
  _self._p_nativeAttackRestorePreparing = token
  let work: NativeAttackRestore | null = null
  try {
    const { options: o } = _self._p_scope(),
      pair = _self._p_sourceAttack
    check(pair && pair.native === native, 'actual paired Native required for attack restore')
    assertAuthorityOriginalAttackNativeCanDispose(native)
    assertAuthorityOriginalAttackPayloadCanDispose(pair.payload)
    animationApply(attackNativeMetadata, _self, [native])
    const source = readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), 'before')
    check(
      source.mode === 'restore' && source.references === o.references && source.beforeRegistry === o.manager.entities,
      'actual Source restore generation required',
    )
    const enginePhase = Object.getOwnPropertyDescriptor(o.scripts.engine, 'phase')
    check(
      enginePhase && Object.hasOwn(enginePhase, 'value') && enginePhase.value === 'idle',
      'native attack restore requires idle Scripts',
    )
    animationApply(attackNativeOwners, _self, [native])
    const image = readOriginalNativeCombatCheckpoint(input)
    check(
      image.sourceActorId === pair.actorId && image.playerId === o.player.sourcePath,
      'native attack restore actors differ',
    )
    check(source.preparedResources, 'actual prepared Source Resource restoration required')
    const restoredDeath = readAuthorityResourcePreparedPcDeath(o.resources, o.player, source.preparedResources)
    const fatigueResource = require('../AuthorityResources') as typeof import('../AuthorityResources'),
      restoredUnconscious = fatigueResource.hasAuthorityResourceOriginalPcUnconscious(
        o.resources,
        o.player,
        undefined,
        source.preparedResources,
      )
    if (restoredUnconscious)
      check(
        image.pcAttacks.every(row => row.cell.lane === 'knockdown') &&
          image.pcMotion.profile === 'selected-source-pc16086-idle-checkpoint-v2',
        'unconscious Native restore requires its actual settled physical pose',
      )
    check(
      !image.pcAid.prone ||
        restoredUnconscious ||
        (restoredDeath?.result.outcome === 'vetoed' && restoredDeath.lowFatigue),
      'completed prone body requires actual unconscious Resources',
    )
    check(
      image.pcDeath
        ? restoredDeath &&
            image.pcDeath.playerId === o.player.id &&
            restoredDeath.clockMs === image.pcDeath.clockMs &&
            restoredDeath.healthDamage === image.pcDeath.healthDamage &&
            restoredDeath.healthSequence === image.pcDeath.healthSequence &&
            restoredDeath.lowFatigue === image.pcDeath.lowFatigue &&
            restoredDeath.healthDamageAtDeath === image.pcDeath.healthDamageAtDeath &&
            restoredDeath.maxHitPointsAtDeath === image.pcDeath.maxHitPointsAtDeath &&
            restoredDeath.maxHitPoints === image.pcDeath.maxHitPoints &&
            JSON.stringify(restoredDeath.result) === JSON.stringify(image.pcDeath.result)
        : restoredDeath === null,
      'native PC death image differs from its actual prepared Resource owner',
    )
    if (image.pcDeath?.result.outcome === 'completed')
      check(
        (image.pcDeath.result.decay === null) ===
          ((originalSocialInt(originalSocialActor(o.catalog, o.player.sourcePath), 'CRITTER_FLAGS2') & 0x40) !== 0),
        'PC corpse decay request differs from original Source flags',
      )
    const restoredNpcDeath = readAuthorityResourcePreparedNpcDeath(o.resources, o.target, source.preparedResources)
    check(
      image.npcDeath
        ? restoredNpcDeath &&
            restoredNpcDeath.clockMs === image.npcDeath.clockMs &&
            restoredNpcDeath.healthDamage === image.npcDeath.healthDamage &&
            restoredNpcDeath.healthSequence === image.npcDeath.healthSequence &&
            restoredNpcDeath.healthDamageAtDeath === image.npcDeath.healthDamageAtDeath &&
            restoredNpcDeath.maxHitPointsAtDeath === image.npcDeath.maxHitPointsAtDeath &&
            restoredNpcDeath.maxHitPoints === image.npcDeath.maxHitPoints &&
            JSON.stringify(restoredNpcDeath.result) === JSON.stringify(image.npcDeath.result)
        : restoredNpcDeath === null,
      'NPC death image differs from its actual prepared Resource owner',
    )
    if (image.npcDeath) {
      const saved = image.npcDeath,
        enrollment = _self._p_actorRotationEnrollments.get(saved.actorId)
      check(
        saved.actorId === o.target.sourcePath &&
          saved.prototypeId === Number(o.target.base.prototype) &&
          enrollment?.kind === 'native-impact' &&
          enrollment.actor === o.target &&
          isOriginalNpcCombatArtContent(enrollment.content) &&
          saved.contentIdentity === enrollment.content.identity &&
          saved.sourceAid === enrollment.content.sourceAid,
        'NPC death restore lost its exact declared Source content',
      )
      const clip = readOriginalNpcCombatArtClip(enrollment.content, saved.currentAid)
      if (saved.corpseApplied)
        check(
          ((saved.currentAid >>> 14) & 31) === clip.framesPerRotation - 1,
          'NPC corpse requires its actual terminal original ART frame',
        )
      if (saved.goal && (saved.goal.state.flags & 0x10 || saved.corpseApplied))
        check(
          saved.goal.state.frameIntervalMs === Math.trunc(1000 / clip.rawFps),
          'saved NPC death interval differs from actual original ART',
        )
      if (saved.result.outcome === 'completed') {
        const actor = originalSocialActor(o.catalog, saved.actorId)
        check(
          (saved.result.decay === null) === ((originalSocialInt(actor, 'CRITTER_FLAGS2') & 0x40) !== 0),
          'NPC corpse decay differs from original Source flags',
        )
        check(
          (saved.result.focus === null) === (originalSocialInt(actor, 'FLAGS') >>> 31 !== 0),
          'NPC initial focus request differs from original Source flags',
        )
      }
    }
    const npcMemory = readOriginalNpcImpactMemory(image.npcImpactMemory),
      enrolled = _self._p_npcImpactMemoryInitial.actors
    check(
      npcMemory.actors.length === enrolled.length &&
        npcMemory.actors.every((row, index) => row.id === enrolled[index]!.id),
      'native NPC memory enrollment differs',
    )
    const npcReactions = readOriginalNpcReactionState(image.npcReactions),
      reactionSeeds = _self._p_npcReactionsInitial.actors
    const sourceSeeds = new Map<string, import('../OriginalNpcReactionState').OriginalNpcReactionRow>(),
      combatActors = new Set<string>(),
      focusOnlyActors = new Set<string>()
    for (const row of npcReactions.actors) {
      const ref = image.references.find(ref => ref.id === row.id)
      check(ref, 'reaction actor requires saved Reference')
      const actual = animationApply(animationReferenceResolve, o.references, [ref.handle])?.entity
      if (!reactionSeeds.some(seed => seed.id === row.id)) {
        check(actual && actual.base.type === 'Npc', 'extra reaction actor must be an actual Source NPC')
        const source = originalSocialActor(o.catalog, row.id)
        check(
          source.role === 'source' &&
            source.type === 'Npc' &&
            source.prototype === actual.base.prototype &&
            actual.sourcePath === row.id,
          'reaction actor Source domain differs',
        )
        sourceSeeds.set(row.id, {
          id: row.id,
          critterFlags: originalSocialInt(source, 'CRITTER_FLAGS') >>> 0,
          combatFocusId: originalSocialReference(source, 'NPC_COMBAT_FOCUS'),
          fleeingFromId: originalSocialReference(source, 'CRITTER_FLEEING_FROM'),
        })
        if (actual === pair.actor) focusOnlyActors.add(row.id)
      }
      const enrollment = _self._p_actorRotationEnrollments.get(row.id)
      if (enrollment?.kind === 'native-impact' && isOriginalNpcCombatArtContent(enrollment.content))
        combatActors.add(row.id)
    }
    validateOriginalNpcReactionEnrollment(
      npcReactions,
      reactionSeeds,
      sourceSeeds,
      combatActors,
      focusOnlyActors,
      new Set(
        image.stuns
          .filter(row => row.state.actorId === o.target.sourcePath && combatActors.has(row.state.actorId))
          .map(row => row.state.actorId),
      ),
    )
    const npcExperience = readOriginalNpcExperienceState(image.npcExperience),
      experienceSeeds = _self._p_npcExperienceInitial.actors
    check(
      npcExperience.actors.length === experienceSeeds.length &&
        npcExperience.actors.every((row, index) => row.id === experienceSeeds[index]!.id),
      'native NPC experience enrollment differs',
    )
    // The DATA codec resolves saved handles; it cannot enroll a new target.
    // Reject an unrelated recipient before asking the body factory to stage
    // any reconstruction. The restored roster repeats this check against
    // the installed, genuine Reference allocations below.
    for (const projectile of image.projectiles) {
      const words = projectile.initialData.knownWords,
        recipient = image.references.find(row => row.handle.low === words[4] && row.handle.high === words[5])
      check(recipient, 'native projectile restore recipient Reference required')
      if (recipient.id !== o.player.sourcePath && recipient.id !== pair.actorId) {
        animationApply(sourceAttackTargetInputMetadataRead, _self, [pair.inputs, o.target])
        check(
          recipient.id === o.target.sourcePath,
          'native projectile restore recipient is outside the declared Source actors',
        )
      }
    }
    for (const row of image.stuns) {
      if (row.state.actorId === o.player.sourcePath) {
        check(_self._p_pcMotionContent, 'native PC stun restore content required')
        readOriginalPcStunArt(_self._p_pcMotionContent, ((image.pcAid.currentAid & ~0x7c7c0) | (23 << 6)) >>> 0)
      } else {
        check(row.state.actorId === o.target.sourcePath, 'actual declared NPC stun restore required')
        const e = _self._p_actorRotationEnrollments.get(row.state.actorId)
        check(e && isOriginalNpcCombatArtContent(e.content), 'NPC stun restore content required')
        readOriginalNpcCombatArtClip(
          e.content,
          (originalCurrentAidAnimationChange(e.content.sourceAid, 23).aid & ~0x7c000) >>> 0,
        )
      }
    }
    if (image.pcAid.knockdown) {
      check(_self._p_pcMotionContent, 'actual knockdown restore content required')
      const clip = readOriginalPcKnockdownArt(_self._p_pcMotionContent, image.pcAid.currentAid)
      if (image.pcAid.prone)
        check(
          ((image.pcAid.currentAid >>> 14) & 31) === clip.framesPerRotation - 1,
          'prone restore requires completed FallDown artwork',
        )
    }
    if (image.pcMotion.profile === 'selected-source-pc16086-native-checkpoint-v1') {
      check(_self._p_pcMotionContent, 'actual PC motion restore content required')
      if (originalCurrentAidAnimation(image.pcAid.currentAid) === 13)
        readOriginalPcVaultArt(_self._p_pcMotionContent, image.pcAid.currentAid)
      else readOriginalPcMovementArt(_self._p_pcMotionContent, image.pcAid.currentAid)
    } else if (image.pcAid.currentAid & 1 && !image.pcAid.knockdown) {
      check(_self._p_pcMotionContent, 'native PC combat restore content required')
      if (image.pcAid.stun) readOriginalPcStunArt(_self._p_pcMotionContent, image.pcAid.currentAid)
      else if (image.pcAid.strike && originalCurrentAidAnimation(image.pcAid.currentAid) !== 0)
        readOriginalPcAttackArt(_self._p_pcMotionContent, image.pcAid.currentAid)
      else readOriginalPcCombatStandArt(_self._p_pcMotionContent, image.pcAid.currentAid)
    }
    let projectileOwner: AuthorityProjectileBirths | null = null
    if (_self._p_projectiles.length || image.projectiles.length || projectileRestore) {
      const server = npcCaptureLive(pair.server)
      check(server, 'native projectile restore Server expired')
      projectileOwner = pair.readProjectileBirths(server, _self, pair.actor)
      check(projectileOwner, 'actual native projectile factory required')
      check(projectileRestore, 'native projectile history requires genuine body restoration')
      const bodies = readAuthorityProjectileRestoreImage(
        projectileOwner,
        projectileRestore,
        o.manager,
        source.registry,
      )
      check(
        nativeBodyImageKey(bodies) === nativeBodyImageKey(image.projectileBodies),
        'native goal/body restore images differ',
      )
    }
    const bloodOwner = _self._p_bloodServer ? _self._p_bloodServices().owner : null
    check(!!bloodOwner === (image.bloodBodies !== null), 'native blood restore body catalog presence differs')
    if (bloodOwner) {
      check(bloodRestore && image.bloodBodies, 'native blood history requires genuine body restoration')
      const bodies = readAuthorityBloodRestoreImage(bloodOwner, bloodRestore, o.manager, source.registry)
      check(
        nativeBloodImageKey(bodies) === nativeBloodImageKey(image.bloodBodies),
        'native blood goal/body images differ',
      )
    }
    if (image.damage.length) {
      const content = _self._p_damageContent
      check(content && content.identity === image.damageCatalogIdentity, 'native damage restore catalog differs')
      _self._p_assertDamageOverlayBinding(_self._p_scope().owned.pool, _self._p_damageOverlayGrant, content)
      for (const row of image.damage) {
        const definition = content.definition(row.state.data.definitionId)
        check(definition, 'native damage restore definition missing')
        const facts = readOriginalDamageEyeCandyNativeFacts(content, row.state.data.definitionId),
          art = decodeOriginalEyeCandyArtId(row.state.data.artWord)
        check(
          (art.scale === 1 || art.scale === 3 || art.scale === 4) &&
            row.state.data.artWord === setOriginalEyeCandyArtScale(facts.foreWord, art.scale),
          'native damage restore ART differs',
        )
      }
    }
    check(
      _self._p_npcRows().length === 0 && npcSize(_self._p_npcRuns) === 0,
      'NPC motion restore must join its defining owners',
    )
    const beforeCells = readOriginalAnimationSchedulerCells(_self._p_animation!)
    _self._p_nativeRotationRoster(native)
    const ownedTurn = (c: { lane: string; subject: string }) =>
      c.lane === 'turn' &&
      _self._p_actorAnimation &&
      _self._p_actorRotationEnrollments.get(c.subject)?.kind === 'native-impact'
    // Only the complete Source restore composes the separate Casting/run
    // payload below. A standalone Native restore cannot borrow spell cells.
    const ownedSpell = (c: { lane: string; subject: string }) =>
      c.lane === 'spell' && parent && _self._p_casting && c.subject === o.player.sourcePath
    check(
      beforeCells.every(
        c =>
          [
            'attack',
            'pc-move',
            'pc-turn',
            'knockdown',
            'item-use',
            'fidget',
            'stun',
            'death',
            'projectile',
            'blood',
            'damage',
            'portal',
          ].includes(c.lane) ||
          ownedTurn(c) ||
          ownedSpell(c),
      ) &&
        image.scheduler.cells.every(
          c =>
            [
              'attack',
              'pc-move',
              'pc-turn',
              'knockdown',
              'item-use',
              'fidget',
              'stun',
              'death',
              'projectile',
              'blood',
              'damage',
              'portal',
            ].includes(c.lane) ||
            ownedTurn(c) ||
            ownedSpell(c),
        ),
      'other common animation lanes require their defining restore owners',
    )
    for (const row of _self._p_pcActions) _self._p_assertPcAction(row, beforeCells)
    for (const row of _self._p_stuns) _self._p_assertStun(row, beforeCells)
    for (const row of _self._p_deaths) _self._p_assertPcDeath(row, beforeCells)
    if (_self._p_npcDeath?.goal) _self._p_assertNpcDeath(_self._p_npcDeath.goal, beforeCells)
    for (const row of _self._p_fidgets) _self._p_assertFidget(row, beforeCells)
    for (const row of _self._p_damageCells) _self._p_assertDamageCell(row, beforeCells)
    for (const row of _self._p_projectiles) _self._p_assertCommittedProjectile(row, beforeCells)
    for (const row of _self._p_blood) _self._p_assertBloodCell(row, beforeCells)
    const candidates = readAuthorityRuntimeReferenceCandidate(
        source.allocations,
        o.references,
        o.manager,
        source.registry,
      ),
      references: NativeAttackRestore['references'][number][] = []
    for (const saved of image.references) {
      let entity: AuthorityEntity | null = null
      for (const row of candidates)
        if (row.actor && row.actor.sourcePath === saved.id) {
          check(entity === null, 'duplicate native saved Source identity')
          check(
            row.row.active && row.row.handle.low === saved.handle.low && row.row.handle.high === saved.handle.high,
            'native saved Reference handle differs',
          )
          entity = row.actor
        }
      check(entity && entity.map === o.map, 'native saved operand has no active genuine candidate')
      npcAppend(references, animationFreeze({ id: saved.id, actor: entity, handle: saved.handle }))
    }
    for (const row of [
      ...npcMemory.actors.map(row => [row.id, row.lastAttackerId, ...row.hostileIds]),
      ...npcReactions.actors.map(row => [row.id, row.combatFocusId, row.fleeingFromId]),
    ])
      for (const id of row)
        if (id !== null) {
          const member = references.find(reference => reference.id === id)?.actor
          check(
            member && (member.base.type === 'Npc' || member.base.type === 'Pc'),
            'native NPC memory requires actual creature References',
          )
        }
    for (const row of image.npcAttacks) {
      check(
        row.state.actorId === o.target.sourcePath &&
          _self._p_actorRotationEnrollments.get(row.state.actorId)?.kind === 'native-impact',
        'restored defender attack is outside its real enrollment',
      )
    }
    const actorLeases = new Map<AuthorityEntity, ReturnType<Manager['captureEntityAllocation']>>()
    // Fidget/damage/Portal retain their actual registered actor. Newly reconstructed
    // projectile bodies are still staged here; their genuine spatial token
    // is captured only after the final registration has been installed.
    for (const row of image.fidgets) {
      const actor = references.find(ref => ref.id === row.state.actorId)?.actor
      check(
        actor &&
          (actor === o.player ||
            (actor === o.target && _self._p_actorRotationEnrollments.get(row.state.actorId)?.kind === 'native-impact')),
        'restored fidget requires its actual PC/defender enrollment',
      )
      if (!actorLeases.has(actor))
        actorLeases.set(
          actor,
          animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
            Manager['captureEntityAllocation']
          >,
        )
    }
    for (const row of image.stuns) {
      const actor = references.find(ref => ref.id === row.state.actorId)?.actor
      check(
        actor === o.player ||
          (actor === o.target && _self._p_actorRotationEnrollments.get(actor.sourcePath)?.kind === 'native-impact'),
        'restored stun requires its actual controlled PC or declared NPC allocation',
      )
      if (!actorLeases.has(actor))
        actorLeases.set(
          actor,
          animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
            Manager['captureEntityAllocation']
          >,
        )
    }
    if (image.pcDeath?.goal && !actorLeases.has(o.player))
      actorLeases.set(
        o.player,
        animationApply(projectileAllocationLease, o.manager, [o.player]) as ReturnType<
          Manager['captureEntityAllocation']
        >,
      )
    if (image.npcDeath?.goal && !actorLeases.has(o.target))
      actorLeases.set(
        o.target,
        animationApply(projectileAllocationLease, o.manager, [o.target]) as ReturnType<
          Manager['captureEntityAllocation']
        >,
      )
    if (image.npcKnockdown) {
      const saved = image.npcKnockdown
      check(
        saved.state.actorId === o.target.sourcePath &&
          _self._p_actorRotationEnrollments.get(saved.state.actorId)?.kind === 'native-impact',
        'NPC knockdown restore requires its actual defender enrollment',
      )
      if (!actorLeases.has(o.target))
        actorLeases.set(
          o.target,
          animationApply(projectileAllocationLease, o.manager, [o.target]) as ReturnType<
            Manager['captureEntityAllocation']
          >,
        )
    }
    for (const row of image.damage) {
      const actor = references.find(ref => ref.id === row.state.actorId)?.actor
      check(actor && actor === _self._p_damageActor(row.state.actorId), 'restored damage actor lease required')
      if (!actorLeases.has(actor))
        actorLeases.set(
          actor,
          animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
            Manager['captureEntityAllocation']
          >,
        )
    }
    for (const row of image.portals) {
      const actor = references.find(ref => ref.id === row.id)?.actor,
        source =
          actor && _self._p_portalDoors
            ? (animationApply(nativePortalSource, _self._p_portalDoors, [
                row.id,
                actor.map,
              ]) as OriginalPortalSourceMetadata | null)
            : null
      check(
        actor && actor.base.type === 'Portal' && source?.entity === actor && source.rawId === row.originalAid,
        'restored Portal requires its actual Source allocation',
      )
      if (!actorLeases.has(actor))
        actorLeases.set(
          actor,
          animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
            Manager['captureEntityAllocation']
          >,
        )
    }
    for (const row of image.pcAttacks) {
      check(
        row.state.actorId === o.player.sourcePath &&
          (row.cell.lane === 'item-use' || row.targetId === null || row.targetId === o.target.sourcePath),
        'restored PC action operands differ from actual Source actors',
      )
      for (const operand of row.operands) {
        const reference = references.find(ref => ref.id === operand.id),
          actor = reference?.actor
        check(
          actor && reference.handle.low === operand.handle.low && reference.handle.high === operand.handle.high,
          'restored PC action needs its actual Reference allocation lease',
        )
        if (!actorLeases.has(actor))
          actorLeases.set(
            actor,
            animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
              Manager['captureEntityAllocation']
            >,
          )
      }
    }
    for (const row of image.npcAttacks)
      for (const handle of [
        row.initialData.self,
        { low: row.initialData.knownWords[4]!, high: row.initialData.knownWords[5]! },
      ]) {
        const actor = references.find(ref => ref.handle.low === handle.low && ref.handle.high === handle.high)?.actor
        check(actor, 'restored defender operand lease required')
        if (!actorLeases.has(actor))
          actorLeases.set(
            actor,
            animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
              Manager['captureEntityAllocation']
            >,
          )
      }
    work = {
      token,
      generation,
      native,
      payload: pair.payload,
      image,
      references: animationFreeze(references),
      beforeCombat: _self._p_sourceCombat,
      beforeNpcMemory: _self._p_npcImpactMemory,
      afterNpcMemory: npcMemory,
      beforeNpcReactions: _self._p_npcReactions,
      afterNpcReactions: npcReactions,
      beforeNpcExperience: _self._p_npcExperience,
      afterNpcExperience: npcExperience,
      overlayPublished: false,
      beforeRosters: {
        pcActions: _self._p_pcActions,
        deaths: _self._p_deaths,
        npcKnockdown: _self._p_npcKnockdown,
        npcDeath: _self._p_npcDeath,
        blood: _self._p_blood,
        bloodStates: _self._p_bloodStates,
        portals: _self._p_portalRecords,
        npcAttacks: _self._p_npcAttackCells,
        stuns: _self._p_stuns,
        fidgets: _self._p_fidgets,
        damage: _self._p_damageCells,
        projectiles: _self._p_projectiles,
        states: _self._p_projectileStates,
        delay: _self._p_projectileDefaultDelay,
      },
      bloodOwner,
      bloodRestore,
      projectileOwner,
      projectileRestore,
      actorLeases,
      afterRosters: null,
      rostersApplied: false,
      deathKey: image.pcDeath?.goal ? animationFreeze({}) : null,
      npcDeathKey: image.npcDeath?.goal ? animationFreeze({}) : null,
      restoredNpcDeath,
      corpseFlags: null,
      corpseStarted: false,
      common: null,
      attack: null,
      commonStarted: false,
      attackStarted: false,
      phase: 'prepared',
    }
    _self._p_nativeAttackRestore = work
    work.common = _self._p_prepareAnimationRestore(image.scheduler, generation, budgetImage)
    const deathCell = image.pcDeath?.goal?.cell
    if (deathCell) {
      const restored = _self._p_animationRestore!.receipt.cells.find(
        c =>
          c.slot === deathCell.slot &&
          c.generation === deathCell.generation &&
          c.allocationSerial === deathCell.allocationSerial &&
          c.lane === 'death',
      )
      check(restored, 'actual restored death allocation missing')
      work.deathKey = restored.key
    }
    const npcDeathCell = image.npcDeath?.goal?.cell
    if (npcDeathCell) {
      const restored = _self._p_animationRestore!.receipt.cells.find(
        c =>
          c.slot === npcDeathCell.slot &&
          c.generation === npcDeathCell.generation &&
          c.allocationSerial === npcDeathCell.allocationSerial &&
          c.lane === 'death' &&
          c.subject === image.npcDeath!.actorId,
      )
      check(restored, 'actual restored NPC death allocation missing')
      work.npcDeathKey = restored.key
    }
    work.corpseFlags = _self._p_prepareCorpseFlagsRestore(work)
    work.attack = prepareAuthorityOriginalAttackPayloadRestore(pair.payload, generation)
    animationApply(attackNativeMetadata, _self, [native])
    check(
      _self._p_nativeAttackRestore === work &&
        _self._p_nativeAttackRestorePreparing === token &&
        _self._p_sourceAttack === pair,
      'native attack restore changed during preparation',
    )
  } catch (error) {
    const errors: unknown[] = [error]
    if (work) {
      for (const child of [work.attack, work.common, work.corpseFlags])
        try {
          child?.discard()
        } catch (fault) {
          npcAppend(errors, fault)
        }
      const pending = _self._p_animationRestore as AnimationRestore | null
      if (pending?.generation === generation) {
        pending.budget?.discard()
        _self._p_animationRestore = null
      }
      _self._p_nativeAttackRestore = null
    }
    if (errors.length > 1) throw new AggregateError(errors, 'native attack restore preparation cleanup failed')
    throw error
  } finally {
    if (_self._p_nativeAttackRestorePreparing === token) _self._p_nativeAttackRestorePreparing = null
  }
  const owner = new WeakRef(_self),
    step = (operation: Operation | 'rollbackComplete') => {
      const value = owner.deref()
      check(value, 'native attack restore World expired')
      value._p_nativeAttackRestoreStep(token, operation)
    }
  return animationFreeze({
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    rollbackComplete: () => step('rollbackComplete'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m_nativeAttackRestoreReading(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const w = _self._p_nativeAttackRestore,
    pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(
    w &&
      pair &&
      w.native === native &&
      pair.native === native &&
      pair.payload === w.payload &&
      w.generation === generation,
    'actual native attack restore owner required',
  )
  const source = readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase),
    common = _self._p_animationRestoreReading(generation, _self._p_animationOwners(), phase)
  check(
    source.references === o.references &&
      _self._p_sourceCombat === (w.phase === 'applied' ? w.image.combat : w.beforeCombat) &&
      _self._p_npcImpactMemory === (w.phase === 'applied' ? w.afterNpcMemory : w.beforeNpcMemory) &&
      _self._p_npcReactions === (w.phase === 'applied' ? w.afterNpcReactions : w.beforeNpcReactions) &&
      _self._p_npcExperience === (w.phase === 'applied' ? w.afterNpcExperience : w.beforeNpcExperience),
    'native attack restore combat/memory prefix changed',
  )
  _self._p_nativeRosterPrefix(w)
  animationApply(attackNativeMetadata, _self, [native])
  return animationFreeze({ source, image: w.image.attack, references: w.references, ...common })
}

export function _m_nativeCombatRestoreState(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: 'installed' | 'rollback-complete',
) {
  const r = animationApply(nativeAttackRestoreRead, _self, [native, generation, phase]) as ReturnType<
      AuthorityOriginalSpellWorld['nativeAttackRestoreReading']
    >,
    w = _self._p_nativeAttackRestore!
  if (phase === 'installed') _self._p_verifyRestoredNativeRosters(w)
  else check(w.phase === 'undone' && !w.rostersApplied, 'native roster outer undo required')
  const cell = (row: OriginalAnimationCellView): OriginalAnimationSavedCell =>
    animationFreeze({
      slot: row.slot,
      generation: row.generation,
      allocationSerial: row.allocationSerial,
      lane: row.lane,
      subject: row.subject,
    })
  return animationFreeze({
    ...r,
    portals: _self._p_portalImages(_self._p_portalRecords, r.cells),
    pcAttacks: animationFreeze(
      _self._p_pcActions.map(row => {
        const target = row.pins
          .find(pin => pin.handle.low === row.data.knownWords[4] && pin.handle.high === row.data.knownWords[5])
          ?.actor.deref()
        check(
          row.kind === 'item-use' ||
            target === _self._p_scope().options.target ||
            (!target && row.data.knownWords[4] === 0 && row.data.knownWords[5] === 0),
          'actual retained PC restore target required',
        )
        return animationFreeze({
          cell: cell(row.common),
          state: row.state,
          targetId: target?.sourcePath ?? null,
          initialData: row.data,
          notifications: row.notifications,
          operands: animationFreeze(
            row.pins.map(pin => {
              const actor = pin.actor.deref()
              check(actor, 'restored PC action operand expired')
              return animationFreeze({ id: actor.sourcePath, handle: pin.handle })
            }),
          ),
        })
      }),
    ),
    npcAttacks: animationFreeze(
      _self._p_npcAttackCells.map(row => {
        const target = row.pins[1]?.actor.deref()
        check(
          target && (target === _self._p_sourceAttack?.actor || target === _self._p_scope().options.player),
          'actual retained defender restore target required',
        )
        return animationFreeze({
          cell: cell(row.common),
          state: row.state,
          targetId: target.sourcePath,
          initialData: row.data,
          notifications: row.notifications,
          initialDueNative: row.dueNative,
        })
      }),
    ),
    stuns: animationFreeze(
      _self._p_stuns.map(row =>
        animationFreeze({
          cell: cell(row.common),
          state: row.state,
          initialData: row.data,
          notifications: row.notifications,
          initialDueNative: row.dueNative,
        }),
      ),
    ),
    fidgets: animationFreeze(
      _self._p_fidgets.map(row =>
        animationFreeze({
          cell: cell(row.common),
          state: row.state,
          initialData: row.data,
          notifications: row.notifications,
          initialDueNative: row.dueNative,
        }),
      ),
    ),
    projectiles: animationFreeze(
      _self._p_projectiles.map(row =>
        animationFreeze({
          cell: row.common && r.cells.some(c => c.key === row.common!.key) ? cell(row.common) : null,
          state: _self._p_projectileState(row),
          initialState: row.initialState,
          initialData: row.data,
          notifications: row.notifications,
          initialDueNative: row.dueNative,
        }),
      ),
    ),
    blood: animationFreeze(
      _self._p_blood.map(row =>
        animationFreeze({
          cell: _self._p_bloodState(row).active && row.common ? cell(row.common) : null,
          state: _self._p_bloodState(row),
          initialState: row.initialState,
          initialData: row.data,
          notifications: row.notifications,
          decays: _self._p_bloodRuntime(row).decays,
        }),
      ),
    ),
    damage: animationFreeze(
      _self._p_damageCells.map(row =>
        animationFreeze({
          cell: cell(row.common),
          state: row.state,
          effectId: row.effectId,
          notifications: row.notifications,
        }),
      ),
    ),
  })
}

export function _m__p_prepareCorpseFlagsRestore(_self: AuthorityOriginalSpellWorld, w: NativeAttackRestore): PreparedAuthoritySpatialMoves {
  const pc = _self._p_prepareCorpseFlagsMember(w, false)
  let npc: PreparedAuthoritySpatialMoves
  try {
    npc = _self._p_prepareCorpseFlagsMember(w, true)
  } catch (error) {
    pc.discard()
    throw error
  }
  return animationFreeze({
    preflightApply: () => {
      pc.preflightApply()
      npc.preflightApply()
    },
    apply: () => {
      pc.apply()
      npc.apply()
    },
    preflightRollback: () => {
      npc.preflightRollback()
      pc.preflightRollback()
    },
    rollback: () => {
      npc.rollback()
      pc.rollback()
    },
    publish: () => {
      pc.publish?.()
      npc.publish?.()
    },
    discard: () => {
      npc.discard()
      pc.discard()
    },
  })
}

export function _m__p_prepareCorpseFlags(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  actor: AuthorityEntity,
  afterCorpse: boolean,
  reviewOwner: () => boolean,
  npcDeath?: NpcDeathRuntime,
): PreparedAuthoritySpatialMoves {
  const { options: o, owned } = _self._p_scope(),
    source = readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), 'before'),
    npc = actor !== o.player,
    base = actor.base,
    flags = base.flags as Flags,
    set = flags._set,
    prototypeId = String(base.prototype),
    prototype = o.manager.prototypes.get(prototypeId),
    row = originalSocialActor(o.catalog, actor.sourcePath),
    baseline = projectOriginalFlags('FLAGS', originalSocialInt(row, 'FLAGS') >>> 0),
    lease = animationApply(corpseAllocation, o.manager, [actor as unknown as Entity]) as ReturnType<
      Manager['captureEntityAllocation']
    >,
    values = Set.prototype.values,
    clear = Set.prototype.clear,
    add = Set.prototype.add,
    remove = Set.prototype.delete,
    list = (value: Set<string>) => Array.from(animationApply(values, value, []) as IterableIterator<string>),
    overlay = (name: string) => name === 'HasOverlays' || name === 'HasUnderlays',
    body = (names: readonly string[]) => names.filter(name => !overlay(name) && name !== 'Destroyed'),
    assertOverlay = () => {
      // Standalone restore joins the regular Pool receipt. Only the paired
      // damage owner also exposes its private overlay readback.
      if (!_self._p_sourceAttack) return
      const bits = animationApply(corpseOverlayBits, owned.pool, [_self, _self._p_damageOverlayGrant, actor]) as number
      check(
        set.has('HasOverlays') === !!(bits & 0x8000) && set.has('HasUnderlays') === !!(bits & 0x10000),
        'PC overlay flags lost their defining owner',
      )
    }
  check(
    source.mode === 'restore' &&
      reviewOwner() &&
      prototype &&
      (npc
        ? row.role === 'source' && row.type === 'Npc' && row.prototype === Number(base.prototype)
        : row.role === 'controlled-prototype' &&
          row.prototype === 16086 &&
          !baseline.includes('Flat') &&
          !baseline.includes('NoBlock')),
    'actual Source corpse restore baseline required',
  )
  const prototypeFlags = prototype.base.flags,
    prototypeSet = prototypeFlags._set,
    beforeWhole = list(set),
    before = body(beforeWhole),
    prototypeBefore = JSON.stringify(list(prototypeSet)),
    flat = before.includes('Flat'),
    noBlock = before.includes('NoBlock'),
    beforeCorpse = npc ? npcDeath?.corpseApplied === true : flat,
    expected = [...new Set([...baseline, ...(beforeCorpse ? ['Flat', 'NoBlock'] : [])])],
    after = before.filter(name => name !== 'Flat' && name !== 'NoBlock')
  assertOverlay()
  check(
    set !== prototypeSet &&
      (npc || flat === noBlock) &&
      before.length === expected.length &&
      expected.every(name => before.includes(name)),
    'instance flags differ from Source plus the admitted corpse delta',
  )
  if (!npc)
    check(
      list(prototypeSet).length === baseline.length && baseline.every(name => prototypeSet.has(name)),
      'PC prototype flags differ from genuine Source',
    )
  if (beforeCorpse)
    check(
      npc
        ? readAuthorityResourceOriginalNpcDeath(o.resources, actor)?.result === npcDeath?.result
        : readAuthorityResourceOriginalPcDeath(o.resources, actor).outcome === 'completed',
      'live corpse flags lost their actual death owner',
    )
  for (const name of ['Flat', 'NoBlock']) if (afterCorpse || baseline.includes(name)) after.push(name)
  let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
  const review = (expected: readonly string[]) => {
      check(
        reviewOwner() &&
          lease.isCurrent() &&
          actor.base === base &&
          String(base.prototype) === prototypeId &&
          base.flags === flags &&
          flags._set === set,
        'PC corpse restore allocation prefix changed',
      )
      check(
        o.manager.prototypes.get(prototypeId) === prototype &&
          prototype.base.flags === prototypeFlags &&
          prototypeFlags._set === prototypeSet &&
          JSON.stringify(list(prototypeSet)) === prototypeBefore,
        'PC corpse restore prototype prefix changed',
      )
      check(
        body(list(set)).length === expected.length && expected.every(name => set.has(name)),
        'PC corpse restore body FLAGS prefix changed',
      )
    },
    install = () => {
      for (const name of ['Flat', 'NoBlock'])
        if (after.includes(name)) animationApply(add, set, [name])
        else animationApply(remove, set, [name])
    }
  // The overlay store separately owns HasOverlays/HasUnderlays and may change
  // them later in the same restore. Own only404; never overwrite those bits.
  return animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'PC corpse restore replay')
      review(before)
    },
    apply: () => {
      check(phase === 'prepared', 'PC corpse restore replay')
      review(before)
      phase = 'applied'
      install()
    },
    preflightRollback: () => {
      check(phase !== 'closed', 'PC corpse restore closed')
      review(phase === 'applied' ? after : before)
    },
    rollback: () => {
      check(phase !== 'closed', 'PC corpse restore closed')
      review(phase === 'applied' ? after : before)
      if (phase === 'applied') {
        check(
          beforeWhole.filter(overlay).every(name => set.has(name)) &&
            list(set).filter(overlay).length === beforeWhole.filter(overlay).length,
          'undo overlay owner before corpse flags',
        )
        for (const name of ['Flat', 'NoBlock']) animationApply(before.includes(name) ? add : remove, set, [name])
      }
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'PC corpse restore publication requires apply')
      review(after)
      assertOverlay()
      phase = 'closed'
    },
    discard: () => {
      check(phase !== 'applied', 'undo PC corpse restore before discard')
      phase = 'closed'
    },
  })
}

export function _m__p_nativeRosterPrefix(_self: AuthorityOriginalSpellWorld, w: NativeAttackRestore): void {
  const value = w.rostersApplied ? w.afterRosters! : w.beforeRosters
  check(
    _self._p_npcImpactMemory === (w.phase === 'applied' ? w.afterNpcMemory : w.beforeNpcMemory) &&
      _self._p_npcReactions === (w.phase === 'applied' ? w.afterNpcReactions : w.beforeNpcReactions) &&
      _self._p_npcExperience === (w.phase === 'applied' ? w.afterNpcExperience : w.beforeNpcExperience),
    'native restore memory prefix changed',
  )
  check(
    _self._p_pcActions === value.pcActions &&
      _self._p_deaths === value.deaths &&
      _self._p_npcKnockdown === value.npcKnockdown &&
      _self._p_npcDeath === value.npcDeath &&
      _self._p_blood === value.blood &&
      _self._p_bloodStates === value.bloodStates &&
      _self._p_portalRecords === value.portals &&
      _self._p_npcAttackCells === value.npcAttacks &&
      _self._p_stuns === value.stuns &&
      _self._p_fidgets === value.fidgets &&
      _self._p_damageCells === value.damage &&
      _self._p_projectiles === value.projectiles &&
      _self._p_projectileStates === value.states &&
      _self._p_projectileDefaultDelay === value.delay,
    'native restore roster prefix changed',
  )
}

export function _m__p_installNativeRosters(_self: AuthorityOriginalSpellWorld, value: NativeGoalRosters): void {
  _self._p_pcActions = value.pcActions
  _self._p_deaths = value.deaths
  _self._p_npcKnockdown = value.npcKnockdown
  _self._p_npcDeath = value.npcDeath
  _self._p_blood = value.blood
  _self._p_bloodStates = value.bloodStates
  _self._p_portalRecords = value.portals
  _self._p_npcAttackCells = value.npcAttacks
  _self._p_stuns = value.stuns
  _self._p_fidgets = value.fidgets
  _self._p_damageCells = value.damage
  _self._p_projectiles = value.projectiles
  _self._p_projectileStates = value.states
  _self._p_projectileDefaultDelay = value.delay
}

export function _m__p_disposeNativeRosters(_self: AuthorityOriginalSpellWorld, value: NativeGoalRosters): void {
  const errors: unknown[] = []
  for (const row of [...value.pcActions, ...value.npcAttacks])
    for (const pin of row.pins)
      try {
        _self._p_disposeActorPlanningAllocation(pin)
      } catch (error) {
        npcAppend(errors, error)
      }
  for (const row of [
    ...value.deaths,
    ...(value.npcDeath?.goal ? [value.npcDeath.goal] : []),
    ...(value.npcKnockdown ? [value.npcKnockdown] : []),
    ...value.stuns,
    ...value.fidgets,
    ...value.damage,
  ])
    try {
      _self._p_disposeActorPlanningAllocation(row)
    } catch (error) {
      npcAppend(errors, error)
    }
  for (const row of [...value.projectiles, ...value.blood])
    try {
      disposeManagerSpatialAllocation(_self._p_options!.manager, row.stamp)
    } catch (error) {
      npcAppend(errors, error)
    }
  if (errors.length) throw new AggregateError(errors, 'native restored roster release failed')
}

export function _m__p_prepareRestoredNativeRosters(_self: AuthorityOriginalSpellWorld, w: NativeAttackRestore): NativeGoalRosters {
  const { options: o } = _self._p_scope(),
    r = _self._p_animationRestoreReading(w.generation, _self._p_animationOwners(), 'installed'),
    planning: EntityPlanningAllocationStamp[] = [],
    spatial: EntitySpatialAllocationStamp[] = []
  const actorFor = (id: string, handle: Readonly<{ low: number; high: number }>): AuthorityEntity => {
      const row = w.references.find(value => value.id === id)
      check(
        row && row.handle.low === handle.low && row.handle.high === handle.high,
        'native restored actor Reference differs',
      )
      const member = readAuthorityRuntimeReferenceCandidateMember(
        readAuthorityOriginalSourceRestore(w.generation, _self._p_animationOwners(), 'installed').allocations,
        o.references,
        o.manager,
        o.manager.entities,
        row.actor,
        'installed',
      )
      check(
        member?.actor === row.actor &&
          member.row.active &&
          member.row.handle.low === handle.low &&
          member.row.handle.high === handle.high,
        'native restored actor is not installed',
      )
      return row.actor
    },
    commonFor = (saved: OriginalAnimationSavedCell): OriginalAnimationCellView => {
      const cell = r.cells.find(
        cell =>
          cell.slot === saved.slot &&
          cell.generation === saved.generation &&
          cell.allocationSerial === saved.allocationSerial &&
          cell.lane === saved.lane &&
          cell.subject === saved.subject,
      )
      check(cell, 'actual restored native scheduler allocation missing')
      return cell
    },
    stampFor = (actor: AuthorityEntity) => {
      const lease = w.actorLeases.get(actor)
      check(lease, 'native restored actor has no genuine allocation lease')
      const stamp = captureManagerPlanningAllocationFromLease(
        o.manager,
        actor as unknown as Entity,
        o.manager.entities,
        lease,
      )
      npcAppend(planning, stamp)
      return stamp
    }
  try {
    if (w.projectileOwner) {
      const actual = readAuthorityProjectileRestoreImage(
        w.projectileOwner,
        w.projectileRestore!,
        o.manager,
        o.manager.entities,
      )
      check(
        nativeBodyImageKey(actual) === nativeBodyImageKey(w.image.projectileBodies),
        'native body image changed before roster installation',
      )
    }
    const pcActions = w.image.pcAttacks.map(saved => {
      const actor = actorFor(saved.state.actorId, saved.initialData.self)
      check(actor === o.player, 'restored PC attack requires the actual controlled player')
      const pins: PcActionCell['pins'][number][] = [],
        to = animationFreeze({ low: saved.initialData.knownWords[4]!, high: saved.initialData.knownWords[5]! }),
        notifications: OriginalNotificationWrites[] = []
      for (let index = 2; index <= 10; index += 2)
        npcAppend(
          notifications,
          animationApply(fidgetCapture, o.references, [
            animationFreeze({
              low: saved.initialData.knownWords[index]!,
              high: saved.initialData.knownWords[index + 1]!,
            }),
          ]),
        )
      check(
        JSON.stringify(notifications) === JSON.stringify(saved.notifications),
        'PC attack notifications differ from actual restored References',
      )
      for (const operand of saved.operands) {
        const member = actorFor(operand.id, operand.handle)
        npcAppend(
          pins,
          animationFreeze({ actor: new WeakRef(member), stamp: stampFor(member), handle: operand.handle }),
        )
      }
      return animationFreeze({
        kind:
          saved.initialData.goalType === 4 || saved.initialData.goalType === 7
            ? 'pc-move'
            : saved.initialData.goalType === 53
              ? 'pc-turn'
              : saved.initialData.goalType === 62 || saved.initialData.goalType === 63
                ? 'knockdown'
                : saved.initialData.goalType === 40
                  ? 'item-use'
                  : 'attack',
        common: commonFor(saved.cell),
        data: saved.initialData,
        state: saved.state,
        pins: animationFreeze(pins),
        notifications: saved.notifications,
      }) as PcActionCell
    })
    const npcAttacks = w.image.npcAttacks.map(saved => {
      const self = saved.initialData.self,
        to = animationFreeze({ low: saved.initialData.knownWords[4]!, high: saved.initialData.knownWords[5]! }),
        actor = actorFor(saved.state.actorId, self),
        target = actorFor(saved.targetId, to)
      check(
        actor === o.target &&
          (saved.targetId === o.player.sourcePath
            ? target === o.player
            : saved.targetId === _self._p_sourceAttack?.actorId && target === _self._p_sourceAttack.actor),
        'restored defender tuple differs',
      )
      return animationFreeze({
        common: commonFor(saved.cell),
        data: saved.initialData,
        state: saved.state,
        activeGoals: _self._p_npcAttackContributions(saved.initialData, saved.state),
        pins: animationFreeze([
          animationFreeze({ actor: new WeakRef(actor), stamp: stampFor(actor), handle: self }),
          animationFreeze({ actor: new WeakRef(target), stamp: stampFor(target), handle: to }),
        ]),
        notifications: saved.notifications,
        dueNative: saved.initialDueNative,
      }) as NpcAttackCell
    })
    const savedKnockdown = w.image.npcKnockdown,
      npcKnockdown = savedKnockdown
        ? (() => {
            const actor = actorFor(savedKnockdown.state.actorId, savedKnockdown.initialData.self)
            check(actor === o.target, 'NPC knockdown restore needs its actual declared defender')
            return animationFreeze({
              state: savedKnockdown.state,
              common: commonFor(savedKnockdown.cell),
              actor: new WeakRef(actor),
              actorId: actor.sourcePath,
              stamp: stampFor(actor),
              data: savedKnockdown.initialData,
              notifications: savedKnockdown.notifications,
              dueNative: savedKnockdown.initialDueNative,
            }) as NpcKnockdownCell
          })()
        : null
    const stuns = w.image.stuns.map(saved => {
      const actor = actorFor(saved.state.actorId, saved.initialData.self)
      check(
        actor === o.player ||
          (actor === o.target && _self._p_actorRotationEnrollments.get(actor.sourcePath)?.kind === 'native-impact'),
        'native stun restore requires its actual PC/defender',
      )
      return animationFreeze({
        state: saved.state,
        common: commonFor(saved.cell),
        actor: new WeakRef(actor),
        actorId: saved.state.actorId,
        stamp: stampFor(actor),
        data: saved.initialData,
        notifications: saved.notifications,
        dueNative: saved.initialDueNative,
      }) as StunCell
    })
    const savedDeath = w.image.pcDeath?.goal,
      deaths: DeathCell[] = []
    if (savedDeath) {
      const actor = actorFor(w.image.playerId, savedDeath.initialData.self)
      check(actor === o.player && w.deathKey, 'actual PC death restore actor/key required')
      const notifications: OriginalNotificationWrites[] = []
      for (let i = 2; i <= 10; i += 2)
        npcAppend(
          notifications,
          i === 2 && actor.base.flags.has('Destroyed')
            ? readAuthorityPcCorpseDeathNotification(o.references, _self.pcCorpseOwner()!, actor)
            : animationApply(fidgetCapture, o.references, [
                animationFreeze({
                  low: savedDeath.initialData.knownWords[i]!,
                  high: savedDeath.initialData.knownWords[i + 1]!,
                }),
              ]),
        )
      check(
        JSON.stringify(notifications) === JSON.stringify(savedDeath.notifications),
        'PC death notifications differ from actual restored References',
      )
      const common = savedDeath.cell ? commonFor(savedDeath.cell) : null
      check(!common || common.key === w.deathKey, 'PC death current-AID/common binding differs')
      npcAppend(
        deaths,
        animationFreeze({
          state: savedDeath.state,
          key: w.deathKey,
          common,
          actor: new WeakRef(actor),
          actorId: w.image.playerId,
          stamp: stampFor(actor),
          data: savedDeath.initialData,
          notifications: savedDeath.notifications,
          dueNative: savedDeath.initialDueNative,
          ...(w.image.pcDeath!.fallOrigin ? { fallOrigin: w.image.pcDeath!.fallOrigin } : {}),
        }),
      )
    }
    let npcDeath: NpcDeathRuntime | null = null
    if (w.image.npcDeath) {
      const saved = w.image.npcDeath,
        g = saved.goal
      check(w.restoredNpcDeath, 'actual prepared NPC death Resource result required')
      let goal: DeathCell | null = null
      if (g) {
        const actor = actorFor(saved.actorId, g.initialData.self)
        check(actor === o.target && w.npcDeathKey, 'actual NPC death restore actor/key required')
        const notifications: OriginalNotificationWrites[] = []
        for (let i = 2; i <= 10; i += 2)
          npcAppend(
            notifications,
            i === 2 && actor.base.flags.has('Destroyed')
              ? readAuthorityNpcCorpseDeathNotification(o.references, _self.npcCorpseOwner()!, actor)
              : animationApply(fidgetCapture, o.references, [
                  animationFreeze({ low: g.initialData.knownWords[i]!, high: g.initialData.knownWords[i + 1]! }),
                ]),
          )
        check(
          JSON.stringify(notifications) === JSON.stringify(g.notifications),
          'NPC death notifications differ from actual restored References',
        )
        const common = g.cell ? commonFor(g.cell) : null
        check(!common || common.key === w.npcDeathKey, 'NPC death common binding differs')
        goal = animationFreeze({
          state: g.state,
          key: w.npcDeathKey,
          common,
          actor: new WeakRef(actor),
          actorId: saved.actorId,
          stamp: stampFor(actor),
          data: g.initialData,
          notifications: g.notifications,
          dueNative: g.initialDueNative,
        })
      }
      npcDeath = animationFreeze({
        actorId: saved.actorId,
        killerId: saved.killerId,
        result: w.restoredNpcDeath.result,
        goal,
        corpseApplied: saved.corpseApplied,
        focusRequests: saved.focusRequests,
      })
    }
    const fidgets = w.image.fidgets.map(saved => {
        const actor = actorFor(saved.state.actorId, saved.state.data.self)
        check(
          actor === o.player ||
            (actor === o.target && _self._p_actorRotationEnrollments.get(saved.state.actorId)?.kind === 'native-impact'),
          'native fidget restore requires its actual PC/defender',
        )
        return animationFreeze({
          state: saved.state,
          common: commonFor(saved.cell),
          actor: new WeakRef(actor),
          actorId: saved.state.actorId,
          stamp: stampFor(actor),
          data: saved.initialData,
          notifications: saved.notifications,
          dueNative: saved.initialDueNative,
        }) as FidgetCell
      }),
      damage = w.image.damage.map(saved => {
        const actor = actorFor(saved.state.actorId, saved.state.data.self)
        check(actor === _self._p_damageActor(saved.state.actorId), 'native damage restore requires its declared actor')
        return animationFreeze({
          state: saved.state,
          common: commonFor(saved.cell),
          actor: new WeakRef(actor),
          actorId: saved.state.actorId,
          stamp: stampFor(actor),
          effectId: saved.effectId,
          notifications: saved.notifications,
        }) as DamageCell
      }),
      states = new NpcOwnerMap<CommittedProjectile, OriginalProjectileGoalState>(),
      projectiles = w.image.projectiles.map(saved => {
        check(w.projectileOwner, 'native projectile restore requires its actual body factory')
        const actor = actorFor(saved.state.actorId, saved.state.data.self),
          stamp = captureManagerSpatialAllocation(o.manager, actor as unknown as Entity)
        npcAppend(spatial, stamp)
        const row: CommittedProjectile = animationFreeze({
          owner: new WeakRef(w.projectileOwner),
          initialState: saved.initialState,
          common: saved.cell ? commonFor(saved.cell) : null,
          actor: new WeakRef(actor),
          stamp,
          data: saved.initialData,
          notifications: saved.notifications,
          dueNative: saved.initialDueNative,
        })
        states.set(row, saved.state)
        return row
      })
    if (w.bloodOwner) {
      const actual = readAuthorityBloodRestoreImage(w.bloodOwner, w.bloodRestore!, o.manager, o.manager.entities)
      check(
        w.image.bloodBodies && nativeBloodImageKey(actual) === nativeBloodImageKey(w.image.bloodBodies),
        'native blood body image changed before installation',
      )
    }
    const bloodStates = new NpcOwnerMap<BloodCell, BloodRuntimeState>(),
      blood = w.image.blood.map(saved => {
        check(w.bloodOwner, 'native blood restore requires its actual body factory')
        const row = _self._p_restoreBloodCell(
          w.bloodOwner,
          actorFor(saved.state.actorId, saved.initialData.self),
          saved,
          saved.cell ? commonFor(saved.cell) : null,
          spatial,
        )
        bloodStates.set(row, animationFreeze({ goal: saved.state, decays: saved.decays }))
        return row
      })
    const portals = w.image.portals.map(saved => {
      const ref = w.references.find(ref => ref.id === saved.id)
      check(ref, 'canonical Portal Reference required')
      const actor = actorFor(saved.id, ref.handle),
        doors = _self._p_portalDoors,
        art = _self._p_portalArt
      check(
        doors && art && actor.base.type === 'Portal' && actor.map === o.map,
        'saved Portal has no actual owner/content',
      )
      const source = animationApply(nativePortalSource, doors, [
        saved.id,
        actor.map,
      ]) as OriginalPortalSourceMetadata | null
      check(source && source.entity === actor && source.rawId === saved.originalAid, 'saved Portal source differs')
      const info = readOriginalPortalArtInfo(art, saved.currentAid)
      check(((saved.currentAid >>> 14) & 31) < info.frameCount, 'saved Portal frame exceeds actual ART')
      const cells = saved.cells.map(savedCell => {
        const data = savedCell.initialData,
          notifications: OriginalNotificationWrites[] = []
        for (let index = 2; index <= 10; index += 2)
          npcAppend(
            notifications,
            animationApply(fidgetCapture, o.references, [
              animationFreeze({ low: data.knownWords[index]!, high: data.knownWords[index + 1]! }),
            ]),
          )
        check(
          JSON.stringify(notifications) === JSON.stringify(savedCell.notifications),
          'saved Portal notifications differ from actual References',
        )
        return animationFreeze({
          common: commonFor(savedCell.cell),
          state: savedCell.state,
          data,
          notifications: savedCell.notifications,
          activeGoals: savedCell.activeGoals,
        })
      })
      const lease = w.actorLeases.get(actor)
      check(lease, 'saved Portal needs its genuine allocation lease')
      const record: NativePortalRecord = animationFreeze({
        source,
        lease,
        currentAid: saved.currentAid,
        setFlags: saved.setFlags,
        clearFlags: saved.clearFlags,
        renderClearMask: saved.renderClearMask,
        revision: saved.revision,
        cells: animationFreeze(cells),
      })
      _self._p_reviewPortal(record)
      return record
    })
    return {
      pcActions: animationFreeze(pcActions),
      deaths: animationFreeze(deaths),
      npcDeath,
      npcKnockdown,
      blood: animationFreeze(blood),
      bloodStates,
      portals: animationFreeze(portals),
      npcAttacks: animationFreeze(npcAttacks),
      stuns: animationFreeze(stuns),
      fidgets: animationFreeze(fidgets),
      damage: animationFreeze(damage),
      projectiles: animationFreeze(projectiles),
      states,
      delay: w.image.projectileDelayMs,
    }
  } catch (error) {
    const errors: unknown[] = [error]
    for (const stamp of planning)
      try {
        disposeManagerPlanningAllocation(o.manager, stamp)
      } catch (fault) {
        npcAppend(errors, fault)
      }
    for (const stamp of spatial)
      try {
        disposeManagerSpatialAllocation(o.manager, stamp)
      } catch (fault) {
        npcAppend(errors, fault)
      }
    if (errors.length > 1) throw new AggregateError(errors, 'native roster construction cleanup failed')
    throw error
  }
}

export function _m__p_restoreBloodCell(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityBloodBirths,
  actor: AuthorityEntity,
  saved: OriginalBloodGoalCheckpoint,
  common: OriginalAnimationCellView | null,
  spatial: EntitySpatialAllocationStamp[],
): BloodCell {
  const o = _self._p_scope().options,
    member = readAuthorityBloodSourceMember(owner, actor)
  check(member?.active && actor.base.type === 'Scenery', 'actual installed blood Source lineage required')
  member.assertCurrent()
  const initial = patchOriginalBloodGoalArt(
    initializeOriginalActorGoalData(saved.initialData.self, 0),
    (member.template.fields.CURRENT_AID as number) >>> 0,
  )
  check(
    initial.nativeByteLength === saved.initialData.nativeByteLength &&
      initial.goalType === saved.initialData.goalType &&
      initial.self.low === saved.initialData.self.low &&
      initial.self.high === saved.initialData.self.high &&
      Object.keys(initial.knownWords).every(
        k => initial.knownWords[Number(k)] === saved.initialData.knownWords[Number(k)],
      ),
    'saved blood initialized DATA differs from its canonical constructor',
  )
  const notifications: OriginalNotificationWrites[] = [
    readAuthorityBloodBirthNotification(o.references, owner, actor),
  ]
  for (let i = 4; i <= 10; i += 2)
    npcAppend(
      notifications,
      animationApply(fidgetCapture, o.references, [
        animationFreeze({ low: saved.initialData.knownWords[i]!, high: saved.initialData.knownWords[i + 1]! }),
      ]),
    )
  check(
    notifications.length === saved.notifications.length &&
      notifications.every((n, i) => {
        const other = saved.notifications[i]!
        return (
          n.currentHandle.low === other.currentHandle.low &&
          n.currentHandle.high === other.currentHandle.high &&
          Object.keys(n.knownBytes).length === Object.keys(other.knownBytes).length &&
          Object.keys(n.knownBytes).every(k => n.knownBytes[Number(k)] === other.knownBytes[Number(k)])
        )
      }),
    'blood notifications differ from actual restored birth References',
  )
  const art = readAuthorityCommittedBloodArt(owner, actor)
  if (saved.state.flags & 0x10)
    check(
      art.fps > 0 && saved.state.frameIntervalMs === Math.floor(1000 / art.fps),
      'blood animation interval differs from actual ART',
    )
  const stamp = captureManagerSpatialAllocation(o.manager, actor as unknown as Entity)
  npcAppend(spatial, stamp)
  return animationFreeze({
    owner: new WeakRef(owner),
    actor: new WeakRef(actor),
    stamp,
    common,
    data: saved.initialData,
    initialState: saved.initialState,
    notifications: saved.notifications,
    assertMember: member.assertCurrent,
  })
}

export function _m__p_verifyRestoredNativeRosters(_self: AuthorityOriginalSpellWorld, w: NativeAttackRestore): void {
  _self._p_nativeRosterPrefix(w)
  check(w.rostersApplied && w.afterRosters, 'native rosters not installed')
  const cells = _self._p_animationRestore!.receipt.cells
  if (_self._p_npcKnockdown) _self._p_assertNpcKnockdown(_self._p_npcKnockdown, cells)
  _self._p_portalImages(_self._p_portalRecords, cells)
  for (const row of _self._p_pcActions) _self._p_assertPcAction(row, cells)
  for (const row of _self._p_npcAttackCells) _self._p_assertNpcAttackCell(row, cells)
  for (const row of _self._p_stuns) _self._p_assertStun(row, cells)
  for (const row of _self._p_deaths) _self._p_assertPcDeath(row, cells)
  if (_self._p_npcDeath?.goal) _self._p_assertNpcDeath(_self._p_npcDeath.goal, cells)
  for (const row of _self._p_fidgets) _self._p_assertFidget(row, cells)
  for (const row of _self._p_damageCells) _self._p_assertDamageCell(row, cells)
  for (const row of _self._p_projectiles) _self._p_assertCommittedProjectile(row, cells)
  for (const row of _self._p_blood) _self._p_assertBloodCell(row, cells)
}
