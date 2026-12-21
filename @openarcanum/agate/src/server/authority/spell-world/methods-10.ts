import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  isOriginalPcActionStack,
} from '../OriginalPcActionStack'
import {
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  notifyOriginalCombatImpact,
  ORIGINAL_IMPACT_ALERT_RADII,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  notifyOriginalNpcImpactTarget,
  rememberOriginalNpcHostileGroup,
  reactOriginalNpcToThreat,
  readOriginalNpcThreatState,
  readOriginalNpcGroupStrength,
  shouldOriginalNpcFlee,
  type OriginalNpcThreatReactionHost,
} from '../../combat/OriginalNpcImpactReaction'
import {
  originalNpcHpPercentage,
} from '../OriginalNpcRecovery'
import {
  changeOriginalNpcCombatMode,
  type OriginalNpcCombatModeHost,
} from '../../combat/OriginalNpcCombatMode'
import {
  ensureOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  invokeAuthorityNpcCombatEvent,
  invokeAuthorityPcTheftWitnessEvent,
} from '../AuthorityScripts'
import {
  requestOriginalFidget,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterIsSleeping,
  originalCritterCanAct,
  originalCritterHasInvertedVision,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  originalSocialInt,
  originalSocialActor,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalNpcImpactMemoryActor,
  writeOriginalNpcLastAttacker,
  appendOriginalNpcHostility,
} from '../OriginalNpcImpactMemory'
import {
  originalAttackNextTileInterrupt,
  type OriginalAttackNextTileHost,
} from '../../combat/OriginalAttackNextTile'
import {
  refreshOriginalPortalObjectColor,
  originalObjectBrightness24,
} from '../OriginalObjectColor'
import {
  notifyOriginalTheftWitnesses,
} from '../../combat/OriginalTheftNotification'
import {
  readOriginalCombatGroup,
  readOriginalLeaderGroupStrength,
} from '../OriginalPartyGroup'
import {
  captureAuthorityStaticReferenceRouteScope,
  assertAuthorityStaticReferenceRouteScope,
  queryAuthorityStaticReferenceRouteScopeRectangleRows,
  disposeAuthorityStaticReferenceRouteScope,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthorityResourceSourceSpecialFold,
  readAuthorityResourceSourceNpcPerception,
} from '../AuthorityResources'
import {
  stageOriginalSocialNpcWitnessFlags,
} from '../OriginalConversationState'
import {
  readOriginalNpcWitnessField,
} from '../OriginalNpcWitnessFields'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
  readAuthorityResourcePlanningSourcePerception,
} from '../AuthorityResources'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../../combat/OriginalCritterPerception'
import {
  readOriginalRouteTerrainExterior,
} from '../OriginalItemBirthTerrain'
import {
  originalActorSceneryArtRotation,
} from '../OriginalActorScenery'
import {
  originalAttackCleanupMovement,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from '../AuthorityOriginalNpcPlanningImage'
import {
  originalMoveNearObjectPath,
  originalMoveTarget,
} from '../../combat/OriginalMoveNearPath'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
} from '../../combat/OriginalAttackApproach'
import {
  initializeOriginalAttackPath,
} from '../../combat/OriginalAttackPathInitialization'
import {
  originalAttackLocationPath,
} from '../../combat/OriginalAttackProbePath'
import {
  originalActorCollisionFlags,
} from '../OriginalActorCollision'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import AuthorityOriginalAttackPayload, {
  type AuthorityOriginalAttackCommonGoal,
} from '../AuthorityOriginalAttackPayload'
import {
  peekAuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'

import {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
} from '../AuthorityAi'
import type Entity from '../../../shared/entity/Entity'
import {
  readInventoryNativePlanningItemParent,
} from '../InventoryOwnership'
import {
  performOriginalItemUse,
} from '../OriginalItemUseCallback'
import {
  performOriginalLockpickSkill,
} from '../OriginalLockpickSkill'
import {
  readSourceObjectLockFlags,
} from '../AuthoritySourceObjectLocks'
import {
  originalObjectLockedFlags,
} from '../OriginalObjectLocks'
import {
  readOriginalObjectLockSource,
  prepareOriginalObjectLockSourceReview,
} from '../OriginalObjectLockContent'
import {
  readAuthorityEditorPcItemPointLightInputs,
} from '../AuthorityEditorSpellAdmissionWorld'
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
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import {
  type OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import {
  hasAuthorityOriginalPcMotionDraft,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcLevel,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  type AuthorityRuntimeCaptureBatch,
} from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalSourcePcLockpick,
  performAuthorityOriginalSourcePcFate,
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
  normalBaseFlagNames,
  npcAppend,
  npcCaptureLive,
  pcUseDiscardCaptures,
  pcUsePrepareCaptures,
  type AnimationWork,
  type AuthorityOriginalDefenderRayScene,
  type PcActionCell,
  type PcAttackCancellation,
} from './support'
import {
  attackLightAmbientRead,
  attackNativeOwners,
  attackObjectColorRead,
  attackObjectColorStage,
  attackPerceptionTrace,
  attackPointLightRead,
  attackWorldGoal,
  fidgetDestroyed,
  impactGroundRevision,
  impactReferenceRevision,
  impactReferenceRow,
  pcItemBlitFlagNames,
  pcItemScriptAssert,
  pcItemScriptCapture,
  pcItemScriptRelease,
  pcItemSetJammed,
  pcItemSetLocked,
  sourcePcPathParameters,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_stepPcItemUse(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  payload: PcActionCell,
  draft: ScriptTransactionDraft,
  external?: PcAttackCancellation,
) {
  const { options: o, owned } = _self._p_scope(),
    common = payload.common,
    sourceId = o.player.sourcePath,
    moving = payload.kind === 'pc-move'
  const stageScratch = (value: OriginalAnimationPhysicalScratch) =>
    moving ? w.plan.stageScratch(common.key, value) : w.plan.stageItemUseScratch(common.key, value)
  let current: OriginalAttackGoalContext | null = null,
    image: AuthorityOriginalNpcPlanningReservation | null = null,
    geometryClose: (() => void) | null = null,
    geometryEnded = false,
    closed = false,
    retired = false,
    pins = payload.pins
  const live = () => {
      check(
        !closed && _self._p_animationWork === w && w.phase === 'preparing' && w.draft.deref() === draft,
        'actual preparing PC item-use callback required',
      )
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
      if (retired) {
        check(
          !w.pcActionsAfter.includes(payload) &&
            !w.plan.cells().some(cell => cell.key === common.key) &&
            (external || (w.plan.view().inFlight === null && payload.state.process?.phase === 'post-interrupt')),
          'actual same-invocation PC action retirement required',
        )
        return
      }
      check(w.pcActionsAfter.includes(payload), 'actual retained PC item-use payload required')
      if (external) {
        const event = w.plan.view().inFlight
        check(
          moving &&
            _self._p_pcMoveCancellation === external &&
            external.work === w &&
            external.draft === draft &&
            external.before.common === common &&
            (!event ||
              event.slot !== common.slot ||
              event.generation !== common.generation ||
              event.allocationSerial !== common.allocationSerial),
          'actual noncurrent PC movement cleanup required',
        )
      } else {
        const selected = w.plan.peekDue()
        check(
          selected?.continuation &&
            selected.key === common.key &&
            selected.lane === payload.kind &&
            selected.subject === sourceId,
          'actual selected PC action event required',
        )
      }
      _self._p_assertPcAction(payload, w.plan.cells())
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        throw Object.assign(new Error('Original Source PC item-use: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_SOURCE_PC_ITEM_USE',
          operation: name,
          actorId: sourceId,
          goal: current?.frame.goal,
          row: current?.state.currentState,
          callback: current
            ? readOriginalAttackGoalTable(current.frame.goal).rows[current.state.currentState]?.callback
            : undefined,
        })
      },
    validate = (c: OriginalAttackGoalContext) => {
      live()
      check(
        c.frame === c.state.frames[c.depth] &&
          c.state.actorId === sourceId &&
          c.frame.self.low === payload.data.self.low &&
          c.frame.self.high === payload.data.self.high,
        'actual PC item-use numeric context required',
      )
      current = c
    },
    routes = () =>
      require('../AuthorityOriginalNpcPlanningImage') as typeof import('../AuthorityOriginalNpcPlanningImage'),
    geometry = () => {
      live()
      check(!geometryEnded, 'PC item callback cannot reopen its retired planning image')
      if (image) return image
      check(
        w.pcActionCaptures === null && _self._p_pcMotion && !hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft),
        'planning callback cannot mix a new capture or PC motion prefix',
      )
      const value = routes().captureAuthorityOriginalPcPlanningImage(_self, o.player, draft)
      image = value
      let open = true
      const close = () => {
          if (open) {
            open = false
            value.dispose()
          }
        },
        review = () => {
          if (!open) return
          check(
            _self._p_animationWork === w &&
              (w.phase === 'preparing' || w.phase === 'sealed' || w.phase === 'applied') &&
              _self._p_pcMotion &&
              !hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft),
            'PC path observation cannot adopt another motion prefix',
          )
          check(
            w.portalsAfter === w.portalsBefore &&
              w.deathsAfter === w.deathsBefore &&
              w.stunsAfter === w.stunsBefore &&
              w.fidgetsAfter === w.fidgetsBefore &&
              w.npcAttacksAfter === w.npcAttacksBefore &&
              w.damageAfter === w.damageBefore &&
              w.bloodAfter === w.bloodBefore &&
              w.bloodStatesAfter === w.bloodStatesBefore &&
              w.projectileStatesAfter === w.projectileStatesBefore &&
              w.attackPresentation === null &&
              w.pcAttackPresentation.length === 0 &&
              w.pcFidgetPresentation.length === 0,
            'PC planning boundary must retain the other physical lanes',
          )
          value.review()
        }
      geometryClose = () => {
        review()
        close()
        image = null
        geometryEnded = true
      }
      try {
        draft.enlist({
          rollbackBarrier: true,
          preflightApply: review,
          apply: review,
          rollback() {},
          publish: close,
          discard: close,
        })
      } catch (error) {
        close()
        throw error
      }
      return value
    },
    fact = (handle: Readonly<{ low: number; high: number }>) =>
      routes().readAuthorityOriginalPcPlanningFact(geometry(), _self, o.player, draft, handle),
    collisionFlags = (c: OriginalAttackGoalContext) => {
      validate(c)
      const words = _self.sourceActorWords(o.resources, o.player, draft),
        aid = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
      //4257E0 reads Spell14,45F550 and45F570 only. The genuine PC15
      //bypasses the NPC AI packet and its declared Critter2 body is biped.
      check(
        aid >>> 28 === 2 && readOriginalSpellActorState(o.resources, o.player, draft).type === 15,
        'actual PC biped collision actor required',
      )
      return words.spellFlags & 0x20000 ? 3 : 0
    },
    retainBlocker = (handle: Readonly<{ low: number; high: number }>) => {
      if (pins.some(pin => pin.handle.low === handle.low && pin.handle.high === handle.high)) return
      fact(handle)
      const actor = animationApply(animationReferenceResolve, o.references, [handle])?.entity
      check(actor, 'reached PC blocker requires its actual allocated Reference')
      const pin = animationFreeze({
        actor: new WeakRef(actor),
        stamp: captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities),
        handle,
      })
      npcAppend(w.newPcActionPins, pin)
      pins = animationFreeze([...pins, pin])
    },
    movementGeometry = (c: OriginalAttackGoalContext, kind: 'scenery' | 'blocker') => {
      validate(c)
      check(c.frame.goal === 61 || (moving && c.frame.goal === 5), 'actual PC MoveNear movement frame required')
      //427640/4272E0 read the signed path byte unless path flag1 selects
      //the current artwork rotation. Keep that native branch and byte index.
      const path = w.plan.readScratch(common.key).path,
        source = fact(c.frame.self)
      let direction: number
      if ((path.flags & 1) === 0) {
        check(
          Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
          'actual PC movement path byte index required',
        )
        const byte = path.directions[path.index]!
        check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual PC movement path byte required')
        direction = (byte << 24) >> 24
      } else {
        check(source.currentArt !== null, 'actual PC movement current artwork required')
        direction = originalActorSceneryArtRotation(source.currentArt)
      }
      const result = routes().queryAuthorityOriginalPcMovementGeometry(
        geometry(),
        _self,
        o.player,
        draft,
        kind,
        direction,
      )
      if (result.matched) {
        const handle = result.target
        if (handle) retainBlocker(handle)
        c.frame.block = handle
      }
      return result.matched
    },
    nextTile = (c: OriginalAttackGoalContext): 0 | 1 => {
      validate(c)
      check(
        (c.frame.goal === 61 || (moving && c.frame.goal === 5)) &&
          c.state.currentState === 1 &&
          readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === 0x4270b0,
        'actual selected PC4270B0 required',
      )
      const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
        host: OriginalAttackNextTileHost<Readonly<{ low: number; high: number }>, object> = {
          guard: body => draft.guard(body),
          actorPresent: () => c.frame.self.low !== 0 || c.frame.self.high !== 0,
          assertionFailed: (_line, expression) => fail('PC next-tile assertion: ' + expression),
          location: () => fact(c.frame.self).location,
          currentAid: () => peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
          pathFlags: () => w.plan.readScratch(common.key).path.flags,
          pathIndex: () => w.plan.readScratch(common.key).path.index,
          pathCount: () => w.plan.readScratch(common.key).path.count,
          pathByte: index => {
            const path = w.plan.readScratch(common.key).path
            check(
              Number.isInteger(index) && index >= 0 && index < path.directions.length,
              'actual PC next-tile path byte index required',
            )
            const value = path.directions[index]!
            check(
              Number.isInteger(value) && value >= 0 && value <= 255,
              'actual PC next-tile unsigned path storage required',
            )
            return (value << 24) >> 24
          },
          artRotation: originalActorSceneryArtRotation,
          adjacent: (at, direction) =>
            originalSpellLocationInDirection(at, direction, {
              mode: 'isometric',
              origin: { x: 0n, y: 0n },
              limits: { x: BigInt(o.map.height) * 64n, y: BigInt(o.map.width) * 64n },
              zoom: 1,
            }),
          queryLocation: (at, mask) => {
            const rows = routes().queryAuthorityOriginalPcNextTileGround(geometry(), _self, o.player, draft, at, mask),
              lease = animationFreeze({})
            leases.set(lease, rows)
            return lease
          },
          handles: lease => {
            const rows = leases.get(lease)
            check(rows, 'actual PC next-tile query borrow required')
            return rows
          },
          cleanupQuery: lease => {
            check(leases.delete(lease), 'PC next-tile query borrow already released')
          },
          isDead: handle => {
            const value = fact(handle)
            check(
              (value.type === 15 || value.type === 16) && value.dead !== null,
              'actual PC next-tile creature life required',
            )
            return value.dead ? 1 : 0
          },
          setBlocker: handle => {
            retainBlocker(handle)
            c.frame.block = handle
          },
          slotFlags: () => c.state.flags,
          slot400Interrupt: missing('427110 slot400 terrain and collision'),
          objectRestricts: missing('427110 Trap4BBFE0 restriction'),
          trapEligible: missing('427110 Trap4BBE40 eligibility'),
        }
      const result = originalAttackNextTileInterrupt(host)
      check(leases.size === 0, 'PC next-tile query borrow leaked')
      return result
    },
    motionStep = (c: OriginalAttackGoalContext, begin: boolean, cleanup = false): 0 | 1 =>
      _self._p_stepPcActionMotion(w, payload, c, draft, begin, cleanup, validate),
    movementCleanup = (c: OriginalAttackGoalContext): 0 | 1 => {
      validate(c)
      const phase = c.state.process?.phase
      check(
        (c.frame.goal === 61 || (moving && c.frame.goal === 5)) &&
          (phase === 'pop-cleanup' ||
            phase === 'second-pop-cleanup' ||
            phase === 'forward-cleanup' ||
            phase === 'reverse-cleanup'),
        'actual PC430F20 caller required',
      )
      check(
        readOriginalAttackGoalTable(c.frame.goal).rows[14]!.callback === 0x430f20 &&
          _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
        'actual PC movement cleanup policy required',
      )
      return originalAttackCleanupMovement({
        guard: body => draft.guard(body),
        actorPresent: () => c.frame.self.low !== 0 || c.frame.self.high !== 0,
        assertionFailed: () => fail('PC movement cleanup NULL actor'),
        reportAnimationStatistics: () => fail('PC cleanup statistics requires its diagnostic owner'),
        slotFlags: () => c.state.flags,
        processingMode: () => _self._p_attackProcessingGate.value,
        currentAid: () => peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
        pathOwnerDepth: () => w.plan.readScratch(common.key).path.ownerDepth,
        stackDepth: () => c.depth,
        pathFlags: () => w.plan.readScratch(common.key).path.flags,
        setPathFlags: flags => {
          const scratch = w.plan.readScratch(common.key)
          stageScratch({ ...scratch, path: { ...scratch.path, flags } })
        },
      })
    },
    findPath = (
      c: OriginalAttackGoalContext,
      path: OriginalAnimationPhysicalScratch['path'],
      request: import('../../combat/OriginalAttackProbePath').OriginalAttackProbeRequest,
      origin?: import('../AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcProbeOrigin | null,
    ) => {
      check(
        request.sourceId === sourceId && request.directions === path.directions,
        'actual PC common path output required',
      )
      const input = {
          actor: c.frame.self,
          from: [request.from.low, request.from.high] as const,
          target: [request.target.low, request.target.high] as const,
          flags: request.flags,
          maximumSteps: request.maximumSteps,
        },
        budget = { window: 0, count: 0, elapsed: 0 },
        policy = { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 },
        offset = request.directionOffset ?? 0
      check(offset === 0 || (offset === 1 && origin), 'actual PC path offset origin required')
      const result = offset
        ? routes().searchAuthorityOriginalPcOffsetProbe(
            geometry(),
            _self,
            o.player,
            draft,
            origin!,
            input,
            budget,
            policy,
          )
        : geometry().search(input, budget, policy)
      check(
        result.path.writtenDirections.length + offset <= path.capacity,
        'PC common path output exceeds its native bank',
      )
      for (let i = 0; i < result.path.writtenDirections.length; i++)
        path.directions[i + offset] = result.path.writtenDirections[i]!
      request.partialCount = result.path.partialCount
      return result.path.count
    },
    locationCallbacks: Pick<
      OriginalAttackGoalHost,
      | 'atTargetLocation'
      | 'pathPause'
      | 'planLocation'
      | 'planRunningLocation'
      | 'enableRunning'
      | 'selectPathTurn'
      | 'turnUpdate'
      | 'cleanupTurn'
      | 'updateLocationPath'
    > = {
      atTargetLocation: c => {
        validate(c)
        check(
          moving && (c.frame.goal === 4 || c.frame.goal === 7 || c.frame.goal === 6),
          'actual PC LOCATION goal required',
        )
        const at = c.frame.targetTile
        check(at, 'actual PC goal target LOCATION required')
        return originalAttackAtTargetLocation({
          guard: body => draft.guard(body),
          sourceId: () => sourceId,
          targetLocation: () => at,
          location: id => {
            check(id === sourceId, 'actual PC LOCATION actor required')
            return fact(c.frame.self).location
          },
          assertionFailed: missing('LOCATION assertion'),
        })
      },
      pathPause: c => {
        validate(c)
        check(
          moving && !_self._p_attackActionAccounting.active && _self._p_sourceCombat.nativeLocalPc === null,
          'actual realtime PC path pause required',
        )
        return 1
      },
      enableRunning: c => {
        validate(c)
        check(moving && c.frame.goal === 4 && c.state.currentState === 0, 'actual PC Run4 enable callback required')
        const inputs = readAuthorityOriginalPcMotionInputs(_self._p_pcMotionInputs!, draft)
        check(inputs.run, 'genuine PC carrying/Run inputs required')
        if (inputs.run.encumbrance > 3) return 0
        c.state.flags = (c.state.flags | 0x40) >>> 0
        return 1
      },
      planLocation: c => {
        validate(c)
        check(moving && c.frame.goal === 7 && c.state.currentState === 4, 'actual PC427730 required')
        const to = c.frame.targetTile,
          scratch = structuredClone(w.plan.readScratch(common.key)),
          path = scratch.path,
          from = fact(c.frame.self).location
        check(to, 'actual Walk7 LOCATION required')
        path.ownerDepth = c.depth
        stageScratch(scratch)
        if ((to.low === 0 && to.high === 0) || (to.low === 0xffffffff && to.high === 0xffffffff)) return 0
        const maximum = initializeOriginalAttackPath(path, from, to)
        for (const flags of c.state.flags & 0x4000 ? [1] : [0, 1]) {
          const request = {
              sourceId,
              from,
              target: to,
              maximumSteps: maximum,
              directions: path.directions,
              flags,
              directionOffset: 0 as const,
              partialCount: 0,
            },
            prepared = _self.sourcePcPathParameters(o.player, flags, 1, draft)
          request.flags = prepared.flags
          path.count = prepared.nativeReturn ? findPath(c, path, request) : 0
          path.from = request.from
          path.target = request.target
          if (path.count) {
            path.index = 0
            path.flags = (path.flags & ~3) >>> 0
            stageScratch(scratch)
            return 1
          }
        }
        //427730's failure calls4B7C90 only when40DA20 says non-PC.
        stageScratch(scratch)
        return 0
      },
      planRunningLocation: c => {
        validate(c)
        check(moving && c.frame.goal === 4 && c.state.currentState === 5, 'actual PC426040 required')
        const to = c.frame.targetTile,
          scratch = structuredClone(w.plan.readScratch(common.key)),
          path = scratch.path,
          source = fact(c.frame.self)
        check(to && source.currentArt !== null, 'actual Run4 LOCATION and PC ART required')
        path.ownerDepth = c.depth
        stageScratch(scratch)
        if ((to.low === 0 && to.high === 0) || (to.low === 0xffffffff && to.high === 0xffffffff)) return 0
        let step: import('../AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcProbeNext | null = null,
          origin: import('../AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcProbeOrigin | null = null
        const result = originalAttackLocationPath(
          {
            guard: body => draft.guard(body),
            sourceId: () => sourceId,
            targetLocation: () => to,
            flags: () => (c.state.flags & 0x400 ? 0x78 : 0),
            location: () => source.location,
            intField: (_id, key) =>
              key === 3
                ? source.offset[0]
                : key === 4
                  ? source.offset[1]
                  : key === 1
                    ? source.currentArt!
                    : key === 0x14
                      ? _self.sourceActorWords(o.resources, o.player, draft).spellFlags
                      : missing('run path field ' + key)(),
            canOpenDoors: () => 1,
            isBiped: () => {
              check(source.currentArt! >>> 28 === 2, 'actual PC biped required')
              return 1
            },
            concealed: () => _self.sourceActorWords(o.resources, o.player, draft).critterFlags & 1,
            effectiveSneak: missing('run concealed skill6'),
            nextLocation: (_at, direction) => {
              step = routes().readAuthorityOriginalPcProbeNext(geometry(), _self, o.player, draft)
              check(step.rotation === direction, 'actual PC path probe direction required')
              return step.next
            },
            pathCollisionFlags: originalActorCollisionFlags,
            terrainUnavailable: at => {
              check(
                step?.next && step.terrainBlocked !== null && at.low === step.next.low && at.high === step.next.high,
                'actual PC run probe terrain required',
              )
              return step.terrainBlocked
            },
            collides: (_id, _at, _direction, flags) => {
              const r = routes().queryAuthorityOriginalPcProbeCollision(geometry(), _self, o.player, draft, flags)
              origin = r.origin
              return r.blocked
            },
            preparePath: (request, mode) => {
              const p = _self.sourcePcPathParameters(o.player, request.flags, mode, draft)
              request.flags = p.flags
              return p.nativeReturn
            },
            findPath: request => findPath(c, path, request, origin),
            isPc: () => 1,
            stopAction: missing('non-PC run stop'),
            assertionFailed: missing('run path assertion'),
          },
          path,
        )
        stageScratch(scratch)
        return result
      },
      selectPathTurn: c => {
        validate(c)
        check(moving && (c.frame.goal === 4 || c.frame.goal === 7), 'actual PC path turn selector required')
        const n = w.plan.readScratch(common.key).path.directions[0]
        check(n !== undefined && n >= 0 && n <= 7, 'actual first PC path direction required')
        c.frame.turnDirection = n
        return 1
      },
      turnUpdate: c => _self._p_stepPcActionMotion(w, payload, c, draft, 'turn', false, validate),
      cleanupTurn: c => _self._p_stepPcActionMotion(w, payload, c, draft, 'turn', true, validate),
      updateLocationPath: c => {
        validate(c)
        check(moving && c.frame.goal === 5, 'actual PC425430 required')
        const scratch = w.plan.readScratch(common.key)
        if ((scratch.path.flags & 12) === 0) return 0
        check(!_self._p_attackActionAccounting.active, 'active PC path update needs its accounting owner')
        const flags = ((scratch.path.flags & ~4) | 1) >>> 0
        stageScratch({ ...scratch, path: { ...scratch.path, flags } })
        c.state.flags = ((c.state.flags & ~0x30) | (flags & 8 ? 2 : 0)) >>> 0
        return 1
      },
    },
    target = (c: OriginalAttackGoalContext) => {
      validate(c)
      const pin = payload.pins.find(
          pin => pin.handle.low === c.frame.target.low && pin.handle.high === c.frame.target.high,
        ),
        actor = pin?.actor.deref()
      check(actor, 'retained PC item-use target required')
      const value = fact(c.frame.target)
      check(value.type === 1, 'PC MoveNear non-Portal target requires its temporary Off owner')
      return { actor, fact: value }
    },
    portalCallbacks = _self._p_pcActionPortalCallbacks(w, payload, draft, validate, () => pins, geometry),
    host: OriginalAttackGoalHost = {
      ...portalCallbacks,
      ..._self._p_pcActionVaultCallbacks(w, payload, draft, validate),
      targetValid: missing('targetValid'),
      continuation: missing('continuation'),
      inAttackRange: missing('inAttackRange'),
      ...locationCallbacks,
      planApproach: missing('planApproach'),
      approachSound: missing('approachSound'),
      usesRangedWeapon: missing('usesRangedWeapon'),
      updateApproachTarget: missing('updateApproachTarget'),
      nextTileInterrupt: nextTile,
      moveUpdate: c => motionStep(c, false),
      debitMotion: c => {
        validate(c)
        check(
          (c.frame.goal === 61 || (moving && c.frame.goal === 5)) &&
            c.state.process?.phase === 'callback' &&
            readOriginalAttackGoalTable(61).rows[c.state.currentState]?.callback === 0x433270,
          'actual selected PC433270 required',
        )
        const state = _self.sourceCombatState(draft)
        check(
          state.nativeLocalPc === null &&
            _self._p_impactPcPolicy.localTurnActorEnabled === false &&
            !_self._p_attackActionAccounting.active,
          'active PC movement debit4 requires its defining owner',
        )
        return 1
      },
      interactionAllowed: portalCallbacks.interactionAllowed,
      cleanupMotion: movementCleanup,
      legacyNetworkFlags: id => {
        live()
        check(
          id === sourceId &&
            o.realtime === true &&
            _self._p_sourceCombat.nativeLocalPc === null &&
            _self._p_attackRangedEnvironment.multiplayerFlags === 0,
          'actual headless PC legacy network policy required',
        )
        return _self._p_attackRangedEnvironment.multiplayerFlags
      },
      randomDelayMs: (id, minimum, maximum) => {
        live()
        check(
          id === sourceId && minimum === 0 && maximum === 300 && draft.randomProfile() === 'original-lcg15-v1',
          'actual PC native schedule LCG0..300 required',
        )
        return draft.random(minimum, maximum)
      },
      updateAttack: missing('updateAttack'),
      faceTarget: missing('faceTarget'),
      selectAttack: missing('selectAttack'),
      beginAttack: missing('beginAttack'),
      release: missing('release'),
      rangedTail: missing('rangedTail'),
      standing: missing('standing'),
      finish: missing('finish'),
      repeatAttack: missing('repeatAttack'),
      cleanupRoot: c => motionStep(c, false, true),
      guard: <T>(body: () => T) => draft.guard(body),
      validateActor: id => {
        check(id === sourceId, 'actual PC item-use actor required')
        live()
      },
      validate,
      performItemUse: c => {
        validate(c)
        check(
          c.frame.goal === 40 &&
            c.state.currentState === 2 &&
            c.state.process?.phase === 'callback' &&
            readOriginalAttackGoalTable(40).rows[2]!.callback === 0x428e10,
          'actual selected PC428E10 required',
        )
        const raw = createAuthorityRawPlanningData(),
          nullHandle = animationFreeze({ low: 0, high: 0 }),
          tool = () => c.frame.scratch ?? nullHandle,
          frameWord = (index: number) => {
            validate(c)
            const value = c.frame.nativeWords?.[index]
            check(value !== undefined, 'actual initialized PC item-use frame DWORD required')
            return value
          }
        type Capture = Readonly<{
          id: string | null
          currentHandle: Readonly<{ low: number; high: number }>
          knownBytes: Readonly<Record<number, number>>
        }>
        const captured = new Map<Capture, AuthorityEntity | null>(),
          offReads: { id: string; off: boolean }[] = [],
          trace: { captures: Capture[]; rolls: number[]; [key: string]: unknown } = { captures: [], rolls: [] }
        _self._p_pcItemReadings.set(draft, trace)
        const operand = (h: Readonly<{ low: number; high: number }>) => {
            validate(c)
            if (h.low === 0 && h.high === 0) return null
            const pin = pins.find(pin => pin.handle.low === h.low && pin.handle.high === h.high),
              actor = pin?.actor.deref(),
              reference = animationApply(animationReferenceResolve, o.references, [h])
            check(actor && reference?.entity === actor, 'actual retained PC item callback operand required')
            return actor
          },
          rawField = (actor: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, actor, key),
          rawFlags = (actor: AuthorityEntity) =>
            readAuthorityRawPlanningFlags(raw, rawField(rawField(actor, 'base'), 'flags'), normalBaseFlagNames),
          flags = (h: Readonly<{ low: number; high: number }>) => {
            const actual = fact(h),
              actor = operand(h)
            check(actor, 'actual nonnull item flag operand required')
            const bits = rawFlags(actor),
              id = actor === o.player ? actor.id : actor.sourcePath,
              off = draft.objectIsOff(id)
            rawField(actor, 'scriptOff')
            check(
              ((bits & ~2) | (off ? 2 : 0)) >>> 0 === actual.flags,
              'PC item consumed flags differ from actual planning observation',
            )
            offReads.push({ id, off })
            return actual.flags
          },
          capture = (h: Readonly<{ low: number; high: number }>): Capture => {
            validate(c)
            assertAuthorityRawPlanningData(raw)
            // Full planning ends at the effect boundary. Retain its reached
            // flag/Off/ownership operands independently, not a stale cache
            // snapshot across the Reference owner's own metadata writes.
            geometryClose?.()
            geometryClose = null
            geometryEnded = true
            const actor = operand(h),
              previous = w.pcActionCaptures,
              next = animationApply(pcUsePrepareCaptures, o.references, [
                [{ handle: h, previousSaved: new Uint8Array(40) }],
                previous ?? undefined,
                <T>(body: () => T): T => {
                  validate(c)
                  assertAuthorityRawPlanningData(raw)
                  try {
                    return body()
                  } finally {
                    assertAuthorityRawPlanningData(raw)
                    validate(c)
                  }
                },
              ]) as AuthorityRuntimeCaptureBatch
            w.pcActionCaptures = next
            if (previous) animationApply(pcUseDiscardCaptures, o.references, [previous])
            const reference = next.references.at(-1)!,
              saved = reference.saved,
              bytes = Buffer.alloc(36),
              knownBytes: Record<number, number> = Object.create(null)
            Buffer.from(saved.rawObjectId, 'hex').copy(bytes)
            bytes.writeUInt32LE(saved.location.low, 24)
            bytes.writeUInt32LE(saved.location.high, 28)
            bytes.writeUInt32LE(saved.mapId, 32)
            const destroyed = actor !== null && animationApply(fidgetDestroyed, o.references, [h]),
              all = actor !== null && !destroyed
            for (let at = 0; at < 36; at++)
              if (all || at < 2 || at >= 24 || (destroyed && at >= 8 && at < 12)) knownBytes[at] = bytes[at]!
            const value = animationFreeze({
              id: actor?.sourcePath ?? null,
              currentHandle: reference.currentHandle,
              knownBytes: animationFreeze(knownBytes),
            })
            captured.set(value, actor)
            trace.captures.push(value)
            validate(c)
            return value
          }
        let retained = false,
          proof: import('../../../shared/scripting/ScriptEngine').ScriptNativePlanningState | undefined,
          ownership: { item: ItemEntity; found: 0 | 1; parent: AuthorityEntity | null } | null = null
        try {
          const result = performOriginalItemUse({
            guard: body => draft.guard(body),
            source: () => c.frame.self,
            target: () => c.frame.target,
            item: tool,
            skill: () => frameWord(0x1a) | 0,
            adjustment: () => c.frame.word | 0,
            frameFlags: () => frameWord(0x1c),
            objectFlags: flags,
            itemOwner: handle => {
              validate(c)
              const pin = pins.find(pin => pin.handle.low === handle.low && pin.handle.high === handle.high),
                item = pin?.actor.deref()
              check(item && item !== o.player && item.item, 'actual retained item-use tool required')
              const result = readInventoryNativePlanningItemParent(o.ownership, raw, item as ItemEntity, draft)
              assertAuthorityRawPlanningData(raw)
              validate(c)
              ownership = { item: item as ItemEntity, ...result }
              if (result.parent === null) return animationFreeze({ found: result.found, owner: nullHandle })
              const owner = animationApply(animationReferenceHandle, o.references, [result.parent]),
                reference = owner && animationApply(animationReferenceResolve, o.references, [owner])
              check(owner && reference?.entity === result.parent, 'actual canonical item parent Reference required')
              return animationFreeze({ found: result.found, owner })
            },
            captureObject: capture,
            invokeSkill: request => {
              validate(c)
              check(
                captured.has(request.user) && captured.has(request.target) && captured.has(request.item),
                'actual same-invocation captured item context required',
              )
              const user = captured.get(request.user),
                to = captured.get(request.target),
                item = captured.get(request.item)
              check(
                user === o.player && to && to === operand(c.frame.target),
                'actual captured PC skill user and target required',
              )
              if (request.skill !== 14) return missing('item-use skill ' + request.skill)()
              if (item !== null) return missing('skill14 non-NULL tool profile')()
              const server = npcCaptureLive(_self._p_sourceAttack!.server)
              check(server, 'actual PC item-skill Server required')
              const api = require('../AuthorityServer') as typeof import('../AuthorityServer'),
                services = api.readAuthorityServerPcItemSkillServices(server, _self, o.player, draft),
                selected = () => {
                  validate(c)
                  services.review()
                  assertAuthorityRawPlanningData(raw)
                },
                source = readOriginalObjectLockSource(services.content, to)
              try {
                check(
                  source && source.typeId === 1 && to.base.type === 'Portal',
                  'actual byte-backed skill14 Portal target required',
                )
                draft.enlist(prepareOriginalObjectLockSourceReview(services.content, to))
                const words = () => _self.sourceActorWords(o.resources, o.player, draft),
                  skill = () => {
                    selected()
                    return readAuthorityOriginalSourcePcLockpick(owned.modifiers, o.player, draft)
                  },
                  location = () => {
                    selected()
                    const pose = draft.stationaryObjectPose(to.sourcePath),
                      base = rawField(to, 'base'),
                      x = rawField(rawField(base, 'location'), 'x'),
                      y = rawField(rawField(base, 'location'), 'y')
                    check(
                      !pose || (pose.mapId === to.map.id && pose.location[0] === x && pose.location[1] === y),
                      'item skill requires committed target pose',
                    )
                    return animationFreeze({ low: y as number, high: x as number })
                  },
                  light = (id: string, at: Readonly<{ low: number; high: number }>) => {
                    selected()
                    check(id === to.sourcePath, 'actual skill light target required')
                    const lights = o.overlayLights,
                      before = animationApply(attackObjectColorRead, lights, [to, draft]) as ReturnType<
                        AuthorityObjectLights['readObjectColor']
                      >
                    const after =
                      before.word & 0x02000000
                        ? before
                        : refreshOriginalPortalObjectColor({
                            renderWord: () => before.word,
                            color: () => before.color,
                            blitFlags: () =>
                              readAuthorityRawPlanningFlags(
                                raw,
                                rawField(rawField(rawField(to, 'visual'), 'render'), 'flags'),
                                pcItemBlitFlagNames,
                              ),
                            objectFlags: () => {
                              const bits = rawFlags(to)
                              return ((bits & ~2) | (draft.objectIsOff(to.sourcePath) ? 2 : 0)) >>> 0
                            },
                            objectType: () => 1,
                            writeAlpha: missing('skill14 alpha13F'),
                            fadeMask: missing('skill14 fade-mask'),
                            forceSingleColor: () => false,
                            pointColor: () => {
                              selected()
                              check(
                                !_self._p_pcItemLight && o.admission instanceof AuthorityEditorSpellAdmissionWorld,
                                'actual PC item point-light owner required',
                              )
                              const grant = animationFreeze({}),
                                scene: AuthorityOriginalDefenderRayScene = animationFreeze({
                                  actor: o.player,
                                  target: to,
                                  ground: services.ground,
                                  references: o.references,
                                  mapId: o.map.id!,
                                  targetLocation: animationFreeze({ ...at }),
                                })
                              _self._p_pcItemLight = animationFreeze({ grant, draft, scene, validate: selected })
                              try {
                                const input = readAuthorityEditorPcItemPointLightInputs(
                                    o.admission,
                                    _self,
                                    grant,
                                    draft,
                                  ),
                                  exterior = readOriginalRouteTerrainExterior(services.terrain, o.map.id!, [
                                    input.at.high,
                                    input.at.low,
                                  ]),
                                  point = animationApply(attackPointLightRead, lights, [
                                    o.map.id!,
                                    input.at,
                                    input.offset,
                                    input.geometry,
                                    exterior,
                                    draft,
                                  ]) as ReturnType<AuthorityObjectLights['readPointLight']>
                                check(point, 'actual PC item point-light sample required')
                                return {
                                  rgb: point.rgb,
                                  outdoor: (
                                    animationApply(attackLightAmbientRead, lights, []) as ReturnType<
                                      AuthorityObjectLights['readAmbient']
                                    >
                                  ).outdoor,
                                }
                              } finally {
                                _self._p_pcItemLight = null
                              }
                            },
                          })
                    if (before.word !== after.word || before.color !== after.color)
                      animationApply(attackObjectColorStage, lights, [to, draft, before, after])
                    check(after.color !== null, 'valid skill14 object color cache required')
                    const brightness = originalObjectBrightness24(after.color)
                    trace.light = { before, after, brightness }
                    return brightness
                  }
                const notifyTheft = (failed: 0 | 1, mode: 0): void => {
                  selected()
                  check(mode === 0, 'actual skill14 theft loudness0 required')
                  const pair = _self._p_sourceAttack!,
                    known = new Map<string, AuthorityEntity>([
                      [o.player.sourcePath, o.player],
                      [to.sourcePath, to],
                    ]),
                    members = new Map<string, ReturnType<AuthoritySourceGroundOrder['read']>>(),
                    readonlyLives = new Map<
                      AuthorityEntity,
                      ReturnType<typeof captureAuthorityResourcePlanningLife>
                    >(),
                    observed: {
                      nearby: string[]
                      perception: { witness: string; kind: string; value: number }[]
                      hooks: { witness: string; scriptId: string | null; nativeReturn: 0 | 1 }[]
                      result?: unknown
                    } = { nearby: [], perception: [], hooks: [] }
                  trace.theft = observed
                  const actor = (id: string | null) => {
                      selected()
                      check(id !== null && known.has(id), 'actual reached theft operand required')
                      return known.get(id)!
                    },
                    nativeBefore = peekAuthorityOriginalAttackNativeActorState(pair.native, _self, pair.actor),
                    wordState = (who: AuthorityEntity) => {
                      selected()
                      if (who === o.player) return _self.sourceActorWords(o.resources, who, draft)
                      check(members.has(who.sourcePath), 'actual enumerated theft NPC required')
                      if (who === pair.actor)
                        return peekAuthorityOriginalAttackNativeActorState(pair.native, _self, who, draft)
                      check(
                        !_self._p_npcRow(who) && !_self._p_actorRotationEnrollments.has(who.sourcePath),
                        'theft witness requires its independent animation owner',
                      )
                      const own = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
                          AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
                        >,
                        activity = captureAuthorityAiActivity(own.ai, who)
                      check(
                        !readAuthorityAiActivity(activity, own.ai).managed,
                        'theft witness acquired an AI word writer',
                      )
                      draft.enlist({
                        preflightApply: () =>
                          check(!readAuthorityAiActivity(activity, own.ai).managed, 'theft witness AI role changed'),
                        apply() {},
                        rollback() {},
                      })
                      return {
                        critterFlags: readOriginalNpcWitnessField(raw, who, 0xda) >>> 0,
                        spellFlags: readOriginalNpcWitnessField(raw, who, 0x14) >>> 0,
                      }
                    },
                    at = (who: AuthorityEntity) => {
                      const base = rawField(who, 'base'),
                        point = rawField(base, 'location'),
                        high = rawField(point, 'x'),
                        low = rawField(point, 'y')
                      check(
                        typeof high === 'number' &&
                          typeof low === 'number' &&
                          Number.isInteger(high) &&
                          Number.isInteger(low),
                        'actual theft LOCATION required',
                      )
                      if (who === pair.actor) {
                        const state = peekAuthorityOriginalAttackNativeActorState(pair.native, _self, who, draft)
                        check(
                          state.location.high === high && state.location.low === low,
                          'theft witness Native pose differs',
                        )
                      }
                      return { high, low }
                    },
                    readonlyLife = (who: AuthorityEntity) => {
                      selected()
                      let value = readonlyLives.get(who)
                      if (!value) {
                        value = captureAuthorityResourcePlanningLife(o.resources, draft, [who])
                        let open = true
                        const held = value,
                          close = () => {
                            if (open) {
                              open = false
                              discardAuthorityResourcePlanningLife(held.proof, o.resources)
                            }
                          }
                        try {
                          check(
                            held.rows[0]?.status === 'source-readonly',
                            'actual unbound theft Source life required',
                          )
                          draft.enlist({
                            preflightApply: () => {
                              check(open, 'theft life reservation expired')
                              assertAuthorityResourcePlanningLife(held.proof, o.resources, draft)
                            },
                            apply() {},
                            rollback: close,
                            publish: close,
                            discard: close,
                          })
                          readonlyLives.set(who, held)
                        } catch (error) {
                          close()
                          throw error
                        }
                      }
                      const row = value.rows[0]!
                      check(row.status === 'source-readonly', 'actual readonly theft life row required')
                      return { capture: value, row }
                    },
                    life = (who: AuthorityEntity) => {
                      selected()
                      return who === pair.actor || who === o.player
                        ? readAuthorityResourceActor(o.resources, who, draft)
                        : readonlyLife(who).row
                    },
                    perception = (
                      id: string | null,
                      subject: string | null,
                      kind: 'sight' | 'hearing',
                      volume: 0 | 1 | 2,
                    ): number => {
                      const witness = actor(id),
                        user = actor(subject)
                      check(
                        members.has(witness.sourcePath) && user === o.player,
                        'actual theft perception pair required',
                      )
                      const flags = (a: string | null) => wordState(actor(a)).critterFlags,
                        terms = () =>
                          witness === pair.actor
                            ? {
                                perception: readAuthorityResourceSourceNpcPerception(o.resources, witness, draft),
                                ...readAuthorityResourceActor(o.resources, witness, draft),
                              }
                            : readAuthorityResourcePlanningSourcePerception(
                                o.resources,
                                readonlyLife(witness).capture.proof,
                                draft,
                                witness,
                              ),
                        ray = (kind: 'sight' | 'hearing') => {
                          selected()
                          check(
                            o.admission instanceof AuthorityEditorSpellAdmissionWorld,
                            'actual theft Editor geometry required',
                          )
                          const value = attackPerceptionTrace(
                            o.admission,
                            { parent: witness, target: user, kind, terrain: services.terrain },
                            draft,
                          )
                          selected()
                          return value
                        },
                        host: OriginalCritterPerceptionHost = {
                          guard: body => draft.guard(body),
                          critterFlags: flags,
                          spellFlags: a => wordState(actor(a)).spellFlags,
                          objectFlags: a => {
                            const who = actor(a),
                              bits = rawFlags(who)
                            return (
                              ((bits & ~2) |
                                (draft.objectIsOff(who === o.player ? who.id : who.sourcePath) ? 2 : 0)) >>>
                              0
                            )
                          },
                          unconscious: a => {
                            check(actor(a) === witness, 'actual theft fatigue observer required')
                            return originalCritterIsUnconscious(witness, {
                              guard: body => draft.guard(body),
                              objectType: () => 16,
                              critterFlags: () => flags(a),
                              currentFatigue: () => terms().fatiguePoints,
                            })
                          },
                          minimumPerception: a => {
                            check(actor(a) === witness, 'actual theft Perception observer required')
                            return terms().perception > 19 ? 1 : 0
                          },
                          perception: a => {
                            check(actor(a) === witness, 'actual theft Perception observer required')
                            return terms().perception
                          },
                          facesTarget: (a, b) => {
                            check(actor(a) === witness && actor(b) === user, 'actual theft facing pair required')
                            const aid =
                              witness === pair.actor
                                ? peekAuthorityOriginalAttackNativeActorState(pair.native, _self, witness, draft)
                                    .currentAid
                                : members.get(witness.sourcePath)!.facts.currentArtId
                            check(aid !== null && aid >>> 28 === 2, 'actual theft Critter current ART required')
                            return originalCritterFacesDirection(
                              originalSpellRotationBetween(at(witness), at(user)),
                              (aid >>> 11) & 7,
                            )
                          },
                          prowling: a => (flags(a) & 1) !== 0,
                          prowlingChance: missing('theft Prowling chance'),
                          prowlingModifier: missing('theft Prowling modifier'),
                          distance: (a, b) => {
                            const first = at(actor(a)),
                              second = at(actor(b))
                            return BigInt(
                              Math.max(Math.abs(first.low - second.low), Math.abs(first.high - second.high)),
                            )
                          },
                          sightRay: () => {
                            const value = ray('sight')
                            return { cost: value.cost, blocked: value.blocker !== null }
                          },
                          soundPathCost: () => ray('hearing').cost,
                          hearingAdjustment: index => {
                            check(index === volume, 'actual theft hearing loudness required')
                            return ORIGINAL_IMPACT_ALERT_RADII[volume] - ORIGINAL_IMPACT_ALERT_RADII[0]
                          },
                        }
                      const value =
                        kind === 'sight'
                          ? originalCritterSightDistance(id, subject, host)
                          : originalCritterHearingDistance(id, subject, volume, host)
                      observed.perception.push({ witness: witness.sourcePath, kind, value })
                      return value
                    }
                  draft.enlist({
                    preflightApply: () =>
                      check(
                        peekAuthorityOriginalAttackNativeActorState(pair.native, _self, pair.actor) === nativeBefore,
                        'theft witness Native state changed before commit',
                      ),
                    apply() {},
                    rollback() {},
                  })
                  const withNearby = (
                    center: string | null,
                    radius: number,
                    visit: (ids: readonly string[]) => void,
                  ): void => {
                    const centerActor = actor(center)
                    check(
                      Number.isInteger(radius) && radius >= 0 && radius <= 10,
                      'actual theft query radius required',
                    )
                    const point = at(centerActor),
                      ground = services.ground,
                      queries = services.queries
                    check(queries, 'actual Source theft spatial query owner required')
                    const scope = captureAuthorityStaticReferenceRouteScope(queries),
                      revision = animationApply(impactGroundRevision, ground, []),
                      references = animationApply(impactReferenceRevision, o.references, []),
                      ids: string[] = [],
                      pins: { stamp: EntityPlanningAllocationStamp; actor: AuthorityEntity }[] = []
                    let retained = false,
                      closed = false
                    const close = () => {
                        if (!closed) {
                          closed = true
                          try {
                            disposeAuthorityStaticReferenceRouteScope(queries, scope)
                          } finally {
                            for (const pin of pins) disposeManagerPlanningAllocation(o.manager, pin.stamp)
                          }
                        }
                      },
                      review = () => {
                        check(
                          !closed &&
                            _self._p_animationWork === w &&
                            _self._p_options === o &&
                            animationApply(impactGroundRevision, ground, []) === revision &&
                            animationApply(impactReferenceRevision, o.references, []) === references,
                          'theft query world changed',
                        )
                        assertAuthorityStaticReferenceRouteScope(queries, scope)
                        for (const [id, row] of members) {
                          const who = known.get(id)!,
                            member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                              AuthorityRuntimeReferences['allocationRow']
                            >
                          check(
                            member?.actor === who &&
                              member.row.active &&
                              member.row.key === row.key &&
                              member.row.incarnation === row.incarnation,
                            'theft witness allocation changed',
                          )
                        }
                        for (const pin of pins)
                          assertManagerPlanningAllocation(
                            o.manager,
                            pin.stamp,
                            pin.actor as unknown as Entity,
                            o.manager.entities,
                          )
                      }
                    try {
                      const rows = queryAuthorityStaticReferenceRouteScopeRectangleRows(
                        queries,
                        scope,
                        { high: point.high - radius, low: point.low - radius },
                        { high: point.high + radius, low: point.low + radius },
                        0x10000,
                      )
                      for (const row of rows) {
                        const member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                            AuthorityRuntimeReferences['allocationRow']
                          >,
                          who = member?.actor
                        check(
                          who &&
                            member.row.active &&
                            member.row.key === row.key &&
                            row.facts.type === 16 &&
                            member.row.typeId === 16,
                          'actual loaded theft NPC required',
                        )
                        if (!members.has(who.sourcePath)) {
                          known.set(who.sourcePath, who)
                          members.set(who.sourcePath, row)
                          pins.push({
                            stamp: captureManagerPlanningAllocation(
                              o.manager,
                              who as unknown as Entity,
                              o.manager.entities,
                            ),
                            actor: who,
                          })
                        }
                        check(ids.length < 100000, 'bounded theft query required')
                        ids.push(who.sourcePath)
                      }
                      review()
                      draft.enlist({
                        rollbackBarrier: true,
                        preflightApply: review,
                        apply: review,
                        preflightRollback: review,
                        rollback: close,
                        publish: close,
                        discard: close,
                      })
                      retained = true
                      visit(animationFreeze(ids))
                      selected()
                    } finally {
                      if (!retained) close()
                    }
                  }
                  const notifyAttack = (
                    from: string | null,
                    target: string | null,
                    volume: 0 | 1 | 2,
                    flags: 0,
                  ): void => {
                    const recipient = actor(target)
                    check(
                      actor(from) === o.player &&
                        recipient === pair.actor &&
                        volume === 0 &&
                        flags === 0 &&
                        !_self._p_pcTheftResponse &&
                        !_self._p_npcWitnessMode,
                      'actual selected PC theft response pair required',
                    )
                    const response: {
                      stage: string
                      turn?: unknown
                      memory?: unknown
                      reaction?: unknown
                      mode?: unknown
                      alarms: unknown[]
                    } = { stage: '4A9650', alarms: [] }
                    Object.assign(observed, { response })
                    const invocation = {
                      work: w,
                      draft,
                      actor: recipient,
                      source: o.player,
                      validate: selected,
                      canAct: () => canAct(target),
                      turnDirection: null as number | null,
                    }
                    _self._p_pcTheftResponse = invocation
                    const social = o.social,
                      caps = new Map<
                        string,
                        {
                          cap: OriginalSocialPlanningLeader
                          open: boolean
                          before: ReturnType<typeof readOriginalSocialCombatLinks>
                        }
                      >(),
                      canonical = (id: string) => (id === o.player.id ? o.player.sourcePath : id),
                      link = (id: string | null) => {
                        selected()
                        check(id !== null, 'actual theft Social identity required')
                        const key = canonical(id),
                          prior = caps.get(key)
                        if (prior?.open) return prior
                        const cap = captureOriginalSocialCombatLinks(
                            social,
                            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
                            draft,
                            key === o.player.sourcePath ? o.player.id : key,
                          ),
                          before = readOriginalSocialCombatLinks(social, cap, draft),
                          row = { cap, open: true, before },
                          close = () => {
                            if (row.open) {
                              row.open = false
                              disposeOriginalSocialPlanningLeader(social, row.cap)
                            }
                          }
                        try {
                          draft.enlist({
                            preflightApply: () => {
                              check(
                                _self._p_options === o && _self._p_animationWork === w && w.phase === 'sealed' && row.open,
                                'theft party view expired',
                              )
                              check(
                                JSON.stringify(readOriginalSocialCombatLinks(social, row.cap, draft)) ===
                                  JSON.stringify(before),
                                'theft party links changed',
                              )
                            },
                            apply() {},
                            rollback: close,
                            publish: close,
                            discard: close,
                          })
                          caps.set(key, row)
                          return row
                        } catch (error) {
                          close()
                          throw error
                        }
                      },
                      links = (id: string | null) => {
                        const row = link(id),
                          value = readOriginalSocialCombatLinks(social, row.cap, draft)
                        return {
                          leaderId: value.leaderId === null ? null : canonical(value.leaderId),
                          pcLeaderId: value.pcLeaderId === null ? null : canonical(value.pcLeaderId),
                          followerIds: value.followerIds.map(canonical),
                        }
                      },
                      npcFlags = (id: string | null) => {
                        const row = link(id)
                        return readOriginalSocialCombatNpcFlags(social, row.cap, draft).npcFlags
                      },
                      changeSocial = (body: () => void) => {
                        const old = [...caps.entries()]
                        for (const [, row] of old) {
                          check(row.open, 'theft Social prefix expired')
                          row.open = false
                          disposeOriginalSocialPlanningLeader(social, row.cap)
                        }
                        body()
                        for (const [key, row] of old) {
                          row.cap = captureOriginalSocialCombatLinks(
                            social,
                            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
                            draft,
                            key === o.player.sourcePath ? o.player.id : key,
                          )
                          row.open = true
                          check(
                            JSON.stringify(readOriginalSocialCombatLinks(social, row.cap, draft)) ===
                              JSON.stringify(row.before),
                            'theft flag transition changed party links',
                          )
                        }
                      },
                      field = (id: string | null, key: number): number => {
                        const who = actor(id)
                        if (key === 0x14f) return who === o.player ? 15 : 16
                        if (key === 0xda) return wordState(who).critterFlags | 0
                        if (key === 0x14) return wordState(who).spellFlags | 0
                        if (key === 0xdb)
                          return who === o.player
                            ? _self.sourceActorWords(o.resources, who, draft).critterFlags2 | 0
                            : peekAuthorityOriginalAttackNativeActorState(pair.native, _self, who, draft)
                                .critterFlags2 | 0
                        if (key === 0x118) return npcFlags(id) | 0
                        if (key === 0x13) {
                          const bits = rawFlags(who)
                          return (
                            (bits & ~2) | (draft.objectIsOff(who === o.player ? who.id : who.sourcePath) ? 2 : 0) | 0
                          )
                        }
                        if (key === 0x16) return rawField(rawField(who, 'base'), 'nameIndex') as number
                        if (key === 0x124) return readOriginalNpcWitnessField(raw, who, key)
                        if (key === 0x11a) return rawField(rawField(who, 'npc'), 'aiData') as number
                        return missing('theft response field ' + key)()
                      },
                      stageFlags = (id: string | null, value: number, operation?: 'clear-override') => {
                        check(
                          actor(id) === recipient && !_self._p_npcWitnessMode,
                          'actual theft NPC flag target required',
                        )
                        const before = npcFlags(id),
                          mode = {
                            work: w,
                            draft,
                            actor: recipient,
                            source: o.player,
                            validate: selected,
                            slot: null,
                            flag: { before, after: value >>> 0, operation },
                            nativeStatus: null,
                          }
                        _self._p_npcWitnessMode = mode
                        try {
                          changeSocial(() => stageOriginalSocialNpcWitnessFlags(social, _self, recipient, draft))
                        } finally {
                          _self._p_npcWitnessMode = null
                        }
                      },
                      packet = () => {
                        const index = field(target, 0x11a),
                          row = o.catalog.aiPackets.rows.find(row => row.id === index)
                        check(row && row.values.length === 17, 'actual theft AI packet required')
                        return row.values
                      },
                      memory = () => {
                        selected()
                        check(_self._p_npcImpactMemory === w.npcMemoryBefore, 'theft memory prefix changed')
                        return readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, recipient.sourcePath)
                      },
                      reaction = () => {
                        memory()
                        if (memory().hostileIds.includes(o.player.sourcePath)) {
                          response.reaction = { operation: '4AFB30', hostile: true, value: 0 }
                          return 0
                        }
                        return missing('theft4C0D00 non-hostile reaction')()
                      },
                      groupHost = {
                        guard: <T>(body: () => T) => draft.guard(body),
                        objectType: (id: string) => {
                          link(id)
                          return id === o.player.sourcePath ? 15 : 16
                        },
                        pcGroup: (id: string) => {
                          check(
                            id === o.player.sourcePath && _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                            'actual offline PC party group required',
                          )
                          return animationFreeze([id])
                        },
                        directFollowers: (id: string) => links(id).followerIds,
                        effectiveLevel: (id: string) => {
                          if (id === o.player.sourcePath) {
                            const value = o.progression.stateForDraft(draft)
                            check(value && !value.creation, 'actual canonical PC level required')
                            return value.level
                          }
                          return readAuthorityResourceSourceNpcLevel(o.resources, actor(id), draft)
                        },
                      },
                      canAct = (id: string | null) => {
                        const who = actor(id),
                          r = life(who)
                        check('fatiguePoints' in r, 'actual theft recipient fatigue required')
                        return (
                          originalCritterCanAct(who, {
                            guard: body => draft.guard(body),
                            objectType: () => field(id, 0x14f),
                            objectFlags: () => field(id, 0x13),
                            critterFlags: () => field(id, 0xda),
                            spellFlags: () => field(id, 0x14),
                            currentHp: () => r.hitPoints,
                            currentFatigue: () => r.fatiguePoints,
                          }) !== 0
                        )
                      },
                      threat = (id: string | null, incoming: string | null): void => {
                        check(
                          actor(id) === recipient && actor(incoming) === o.player && !_self._p_npcWitnessMode,
                          'actual theft threat pair required',
                        )
                        response.stage = '4AA620'
                        const seed = () => {
                            const source = originalSocialActor(o.catalog, recipient.sourcePath)
                            check(
                              source.role === 'source' &&
                                source.type === 'Npc' &&
                                source.prototype === recipient.base.prototype,
                              'actual theft reaction Source required',
                            )
                            return animationFreeze({
                              id: recipient.sourcePath,
                              critterFlags: originalSocialInt(source, 'CRITTER_FLAGS') >>> 0,
                              combatFocusId: originalSocialReference(source, 'NPC_COMBAT_FOCUS'),
                              fleeingFromId: originalSocialReference(source, 'CRITTER_FLEEING_FROM'),
                            })
                          },
                          current = () =>
                            w.npcReactionAfter.actors.find(row => row.id === recipient.sourcePath) ?? seed(),
                          ensure = () => {
                            check(_self._p_npcReactions === w.npcReactionBefore, 'theft reaction prefix changed')
                            w.npcReactionAfter = ensureOriginalNpcReactionActor(w.npcReactionAfter, seed())
                          },
                          native: OriginalNpcThreatReactionHost = {
                            guard: body => draft.guard(body),
                            isDead: who => originalCritterIsDead(life(actor(who)).hitPoints),
                            currentState: who => {
                              check(actor(who) === recipient, 'actual theft threat state actor required')
                              return readOriginalNpcThreatState(
                                {
                                  guard: body => draft.guard(body),
                                  intField: field,
                                  objectField: (_id, key) =>
                                    key === 0xe6 ? current().fleeingFromId : current().combatFocusId,
                                },
                                who,
                              )
                            },
                            preferredTarget: missing('theft existing-focus selection'),
                            focusOutOfRange: missing('theft existing-focus pursuit'),
                            canAct,
                            speakSurrenderResponse: missing('theft surrender speech'),
                            requestSurrenderResponse: missing('theft surrender goal25'),
                            selectThreatResponse: (who, source) => {
                              check(
                                actor(who) === recipient && actor(source) === o.player,
                                'actual theft response actor required',
                              )
                              const flee = shouldOriginalNpcFlee(
                                {
                                  guard: body => draft.guard(body),
                                  critterFlags: a => field(a, 0xda),
                                  spellFlags: a => field(a, 0x14),
                                  packet: () => ({
                                    ownHealthThreshold: packet()[0]!,
                                    groupStrengthDifference: packet()[1]!,
                                    groupLevelDifference: packet()[2]!,
                                    targetHealthThreshold: packet()[3]!,
                                  }),
                                  healthRating: a => {
                                    const r = life(actor(a))
                                    return originalNpcHpPercentage(r.hitPoints, r.maxHitPoints)
                                  },
                                  groupStrength: a =>
                                    readOriginalNpcGroupStrength(
                                      {
                                        guard: body => draft.guard(body),
                                        objectType: groupHost.objectType,
                                        leader: host.leader,
                                        effectiveLevel: a => {
                                          check(a !== null, 'actual theft level actor required')
                                          return groupHost.effectiveLevel(a)
                                        },
                                        leaderGroup: a => {
                                          check(a !== null, 'actual theft group leader required')
                                          return readOriginalLeaderGroupStrength(groupHost, a)
                                        },
                                      },
                                      a,
                                    ),
                                },
                                who,
                                source,
                              )
                              const mode = {
                                work: w,
                                draft,
                                actor: recipient,
                                source: o.player,
                                validate: selected,
                                slot: null as 13 | 14 | null,
                                flag: null as { before: number; after: number } | null,
                                nativeStatus: null,
                              }
                              _self._p_npcWitnessMode = mode
                              const modeHost: OriginalNpcCombatModeHost = {
                                guard: body => draft.guard(body),
                                multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                                intField: field,
                                setIntField: (id, key, value) => {
                                  check(actor(id) === recipient, 'actual theft mode word actor required')
                                  if (key === 0xda) {
                                    check(
                                      value === field(id, key) >>> 0,
                                      'theft flee/surrender word requires its Native owner',
                                    )
                                    return
                                  }
                                  const before = npcFlags(id)
                                  mode.flag = { before, after: value >>> 0 }
                                  try {
                                    changeSocial(() =>
                                      stageOriginalSocialNpcWitnessFlags(social, _self, recipient, draft),
                                    )
                                  } finally {
                                    mode.flag = null
                                  }
                                },
                                setObjectField: (id, key, value) => {
                                  check(
                                    actor(id) === recipient && value === o.player.sourcePath,
                                    'actual theft mode focus required',
                                  )
                                  ensure()
                                  w.npcReactionAfter = updateOriginalNpcReactionActor(
                                    w.npcReactionAfter,
                                    recipient.sourcePath,
                                    key === 0xe6 ? { fleeingFromId: value } : { combatFocusId: value },
                                  )
                                },
                                leader: host.leader,
                                leaderHasTrait: missing('theft leader trait7'),
                                combatAiEnabled: () => {
                                  selected()
                                  check(o.realtime === true, 'actual realtime theft combat AI required')
                                  return true
                                },
                                speechCallbackEnabled: () => false,
                                canAct,
                                surrenderSpeech: missing('theft surrender callback'),
                                stopCombat: missing('theft combat stop'),
                                combatScript: (id, from, event) => {
                                  check(
                                    actor(id) === recipient && actor(from) === o.player && mode.slot === null,
                                    'actual theft combat script required',
                                  )
                                  mode.slot = event
                                  try {
                                    invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
                                  } finally {
                                    mode.slot = null
                                  }
                                },
                                actorSound: missing('theft combat sound'),
                                reaction,
                                hostilityThreshold: () => packet()[10]!,
                                adjustReaction: missing('theft combat reaction writer'),
                              }
                              try {
                                response.mode = changeOriginalNpcCombatMode(
                                  modeHost,
                                  who,
                                  flee ? 2 : 1,
                                  source,
                                  false,
                                )
                              } finally {
                                _self._p_npcWitnessMode = null
                              }
                            },
                            addTurnBasedActor: () => {
                              selected()
                              check(
                                !_self._p_attackActionAccounting.active,
                                'actual realtime theft threat insertion required',
                              )
                            },
                          }
                        reactOriginalNpcToThreat(native, id, incoming)
                      },
                      host: OriginalImpactNotificationHost = {
                        guard: body => draft.guard(body),
                        intField: field,
                        isDead: id => originalCritterIsDead(life(actor(id)).hitPoints),
                        isSleeping: id =>
                          originalCritterIsSleeping(actor(id), {
                            guard: body => draft.guard(body),
                            objectType: () => field(id, 0x14f),
                            critterFlags: () => field(id, 0xda),
                          }),
                        wake: missing('theft4AD0B0 wake'),
                        multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                        leader: id => links(id).leaderId,
                        pcLeader: id => links(id).pcLeaderId,
                        isResting: id => (field(id, 0xda) & 1) !== 0,
                        stopPartyResting: missing('theft45EE30 party rest'),
                        followers: id => links(id).followerIds,
                        notifyFollower: missing('theft4A9C00 follower response'),
                        notifyNpcFromObject: missing('theft noncritter response'),
                        setNpcFlags: (id, value) => stageFlags(id, value, 'clear-override'),
                        notifyPcCallback: missing('theft PC notification'),
                        isCombatMode: missing('theft PC combat query'),
                        enterCombat: missing('theft PC combat entry'),
                        localTurnActorEnabled: missing('theft PC local turn'),
                        stageLocalTurnActor: missing('theft PC local turn actor'),
                        hasHeader8ZeroGoal: missing('theft PC goal query'),
                        isFirstGoalRootIdle: missing('theft PC idle query'),
                        autoAttack: missing('theft PC autoattack'),
                        hasGoal19: missing('theft PC autoattack goal'),
                        startAutoAttack: missing('theft PC autoattack start'),
                        distance: (a, b) => {
                          const x = at(actor(a)),
                            y = at(actor(b))
                          return Math.max(Math.abs(x.high - y.high), Math.abs(x.low - y.low))
                        },
                        nearbyNpcs: (center, radius) => {
                          let ids: readonly string[] | null = null
                          withNearby(center, radius, values => {
                            ids = values
                          })
                          check(ids, 'actual theft alarm enumeration required')
                          response.alarms.push({ center, radius, ids })
                          return ids
                        },
                        notifyNearbyNpc: (id, from, to) => {
                          const bits = npcFlags(id),
                            leader = (bits & 8) !== 0 ? null : links(id).leaderId
                          if (id === from || id === to || leader === from || leader === to) return
                          return missing('theft4A9F10 additional witness response')()
                        },
                        notifyNpcTarget: (id, source, type, quiet) => {
                          check(
                            actor(id) === recipient && actor(source) === o.player && type === 15 && quiet === 0,
                            'actual theft PC-to-NPC tail required',
                          )
                          response.stage = 'NPC target tail'
                          notifyOriginalNpcImpactTarget(
                            {
                              guard: body => draft.guard(body),
                              direction: (a, b) => originalSpellRotationBetween(at(actor(a)), at(actor(b))),
                              requestFacing: (id, direction) => {
                                check(actor(id) === recipient, 'actual theft facing recipient required')
                                invocation.turnDirection = direction
                                try {
                                  const result = (
                                    require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
                                  ).requestAuthorityOriginalPcTheftTurn(pair.payload, _self, draft)
                                  response.turn = result
                                  const goal = animationApply(attackWorldGoal, _self, [
                                    pair.payload,
                                    recipient.sourcePath,
                                    draft,
                                  ]) as AuthorityOriginalAttackCommonGoal | null
                                  check(
                                    !result.registered || goal?.rootGoal === 53,
                                    'actual registered theft turn53 required',
                                  )
                                  w.pcTheftTurn = animationFreeze({
                                    actor: recipient,
                                    key: goal?.cell.key ?? null,
                                    registered: result.registered,
                                  })
                                  return result.nativeReturn
                                } finally {
                                  invocation.turnDirection = null
                                }
                              },
                              leader: host.leader,
                              areAllies: missing('theft allied response'),
                              setLastAttacker: (id, source) => {
                                check(
                                  actor(id) === recipient && actor(source) === o.player,
                                  'actual theft last-attacker pair required',
                                )
                                memory()
                                w.npcMemoryAfter = writeOriginalNpcLastAttacker(w.npcMemoryAfter, id!, source)
                                response.memory = w.npcMemoryAfter
                              },
                              rememberHostileGroup: (id, source) => {
                                check(
                                  actor(id) === recipient && actor(source) === o.player,
                                  'actual theft hostility pair required',
                                )
                                rememberOriginalNpcHostileGroup(
                                  {
                                    guard: body => draft.guard(body),
                                    objectType: groupHost.objectType,
                                    pcLeader: host.pcLeader,
                                    groupMembers: anchor => {
                                      check(anchor !== null, 'actual theft party anchor required')
                                      return readOriginalCombatGroup(groupHost, anchor)
                                    },
                                    hostileEntries: () => memory().hostileIds,
                                    appendHostile: (_id, index, subject) => {
                                      check(subject !== null, 'actual theft hostility member required')
                                      link(subject)
                                      memory()
                                      w.npcMemoryAfter = appendOriginalNpcHostility(
                                        w.npcMemoryAfter,
                                        id!,
                                        index,
                                        subject,
                                      )
                                    },
                                    refreshTurnBasedActor: () => {
                                      selected()
                                      check(
                                        !_self._p_attackActionAccounting.active,
                                        'actual realtime hostility refresh required',
                                      )
                                    },
                                  },
                                  id,
                                  source,
                                )
                                response.memory = w.npcMemoryAfter
                              },
                              reactionPacket: () => ({
                                leaderHitReactionDelta: packet()[9]!,
                                hostilityReactionThreshold: packet()[10]!,
                              }),
                              reaction,
                              adjustReaction: missing('theft4C0DE0 impact reaction writer'),
                              leaderInjuryResponse: missing('theft leader injury response'),
                              hasFollowers: id => links(id).followerIds.length !== 0,
                              random: (a, b) => draft.random(a, b),
                              canAct,
                              speechCallbackEnabled: () => false,
                              speakLeaderInjury: missing('theft leader injury speech'),
                              speakJilted: missing('theft jilt speech'),
                              npcFlags,
                              setNpcFlags: (id, value) => stageFlags(id, value),
                              reactToThreat: threat,
                            },
                            id,
                            source,
                            type,
                            quiet,
                          )
                        },
                      }
                    try {
                      notifyOriginalCombatImpact(host, from, target, volume, flags)
                      response.stage = 'complete'
                    } finally {
                      _self._p_pcTheftResponse = null
                    }
                  }
                  observed.result = notifyOriginalTheftWitnesses(
                    {
                      guard: body => draft.guard(body),
                      objectType: id => {
                        const who = actor(id)
                        return who === o.player ? 15 : who === to ? source.typeId : 16
                      },
                      pcLeader: missing('theft NPC recursive PC leader'),
                      notifyNpc: id => {
                        check(actor(id) === to, 'actual theft lock target required')
                        return source.fields.notifyNpc.value
                      },
                      withNearbyNpcs: (center, radius, mask, visit) => {
                        check(
                          actor(center) === to && radius === 10 && mask === 0x10000,
                          'actual theft query operands required',
                        )
                        withNearby(center, radius, ids => {
                          observed.nearby = [...ids]
                          visit(ids)
                        })
                      },
                      name: id => {
                        const value = rawField(rawField(actor(id), 'base'), 'nameIndex')
                        check(typeof value === 'number' && Number.isInteger(value), 'actual theft NAME required')
                        return value
                      },
                      socialClass: id => readOriginalNpcWitnessField(raw, actor(id), 0x128),
                      isDead: id => originalCritterIsDead(life(actor(id)).hitPoints),
                      spellFlags: id => wordState(actor(id)).spellFlags,
                      sightDistance: (a, b) => perception(a, b, 'sight', mode),
                      hearingDistance: (a, b, volume) => perception(a, b, 'hearing', volume),
                      catchingThief: (witness, user, target) => {
                        const who = actor(witness)
                        check(
                          actor(user) === o.player &&
                            actor(target) === to &&
                            members.has(who.sourcePath) &&
                            !_self._p_pcTheftHook,
                          'actual nonreentrant theft Script invocation required',
                        )
                        _self._p_pcTheftHook = animationFreeze({ draft, actor: who, target: to, validate: selected })
                        try {
                          const result = invokeAuthorityPcTheftWitnessEvent(o.scripts, _self, draft)
                          observed.hooks.push({ witness: who.sourcePath, ...result })
                          return result.nativeReturn
                        } finally {
                          _self._p_pcTheftHook = null
                        }
                      },
                      isSleeping: id =>
                        originalCritterIsSleeping(actor(id), {
                          guard: body => draft.guard(body),
                          objectType: () => 16,
                          critterFlags: a => wordState(a).critterFlags,
                        }),
                      notifyAttack,
                      adjustReaction: missing('theft4C0DE0 reaction writer'),
                      hostilityThreshold: missing('theft4AAA60 reaction threshold'),
                      reaction: missing('theft4C0CC0 reaction'),
                      canAct: missing('theft45D790 action query'),
                      warningCallbackEnabled: missing('theft warning callback policy'),
                      warn: missing('theft414130 warning'),
                    },
                    o.player.sourcePath,
                    to.sourcePath,
                    failed,
                    mode,
                  )
                  selected()
                }
                const outcome = performOriginalLockpickSkill(
                  {
                    userId: o.player.sourcePath,
                    targetId: to.sourcePath,
                    itemId: null,
                    adjustment: request.adjustment,
                    flags: request.flags as 0 | 2 | 0x1000 | 0x1002,
                  },
                  {
                    guard: body => draft.guard(body),
                    processingMode: () => {
                      selected()
                      check(
                        _self._p_attackRangedEnvironment.profile === 'authoritative-server-no-legacy-peer-runtime-v1' &&
                          _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                        'actual PC item legacy peer policy required',
                      )
                      return _self._p_attackRangedEnvironment.multiplayerFlags
                    },
                    chance: () => skill().chance,
                    training: () => skill().training,
                    targetLocation: location,
                    targetType: () => source.typeId,
                    itemType: missing('unused NULL item type'),
                    userCritterFlags: () => words().critterFlags,
                    objectLight: light,
                    invertedVision: () =>
                      originalCritterHasInvertedVision(o.player.sourcePath, {
                        guard: body => draft.guard(body),
                        objectType: () => 15,
                        pcBackground: () => rawField(rawField(o.player, 'pc'), 'background') as number,
                        critterFlags2: () => words().critterFlags2,
                      }),
                    genericFlags: missing('unused NULL Generic flags'),
                    genericUsageBonus: missing('unused NULL Generic bonus'),
                    lockDifficulty: () => source.fields.difficulty.value | 0,
                    currentItemHitPoints: missing('skill14 tool HP'),
                    maximumItemHitPoints: missing('skill14 tool maximum HP'),
                    foldSpecial: (special, value) =>
                      readAuthorityResourceSourceSpecialFold(o.resources, o.player, special, value, draft).value,
                    roll: (minimum, maximum) => {
                      selected()
                      check(
                        draft.randomProfile() === 'original-lcg15-v1',
                        'actual skill14 saved original RNG required',
                      )
                      const value = draft.random(minimum, maximum)
                      trace.rolls.push(value)
                      return value
                    },
                    userType: () => 15,
                    useFate: choice => {
                      selected()
                      return performAuthorityOriginalSourcePcFate(owned.modifiers, o.player, choice, 'use', draft)
                        .nativeReturn
                    },
                    captureObject: id => {
                      selected()
                      check(
                        id === o.player.sourcePath || id === to.sourcePath,
                        'actual skill capture operand required',
                      )
                      return capture(id === o.player.sourcePath ? c.frame.self : c.frame.target)
                    },
                    locked: () => {
                      selected()
                      return source.lockable
                        ? originalObjectLockedFlags(readSourceObjectLockFlags(services.locks, to, draft), () =>
                            services.calendar.hour(),
                          )
                        : 0
                    },
                    setLocked: value => {
                      selected()
                      animationApply(pcItemSetLocked, services.locks, [to, value, draft])
                    },
                    setJammed: value => {
                      selected()
                      animationApply(pcItemSetJammed, services.locks, [to, value, draft])
                    },
                    alertWitnesses: notifyTheft,
                    isLocalPc: () => {
                      selected()
                      check(
                        _self.sourceCombatState(draft).nativeLocalPc === null,
                        'actual headless skill14 local PC policy required',
                      )
                      return 0
                    },
                    isLocalPcOrFollower: () => {
                      selected()
                      check(
                        _self.sourceCombatState(draft).nativeLocalPc === null,
                        'actual PC local/follower skill14 policy required',
                      )
                      return 0
                    },
                    hasResultCallback: missing('skill14 legacy result callback'),
                    resultCallback: missing('skill14 legacy result callback'),
                    sendResult: missing('skill14 legacy result packet'),
                  },
                )
                trace.skill = outcome
                selected()
                return outcome.nativeReturn
              } finally {
                services.dispose()
              }
            },
            assertionFailed: missing('item-use428E10 assertion'),
          })
          for (const row of offReads)
            check(draft.objectIsOff(row.id) === row.off, 'PC item consumed Off changed during callback')
          proof = animationApply(pcItemScriptCapture, o.scripts.engine, [draft]).proof
          const expected = ownership as { item: ItemEntity; found: 0 | 1; parent: AuthorityEntity | null } | null,
            review = () => {
              check(
                _self._p_options === o && _self._p_animationWork === w,
                'actual PC item-use ownership World lifetime required',
              )
              assertAuthorityRawPlanningData(raw)
              animationApply(pcItemScriptAssert, o.scripts.engine, [proof!, draft])
              if (expected) {
                const current = readInventoryNativePlanningItemParent(o.ownership, raw, expected.item, draft)
                check(
                  current.found === expected.found && current.parent === expected.parent,
                  'PC item-use tool parent changed after callback',
                )
              }
              assertAuthorityRawPlanningData(raw)
            },
            release = () => {
              if (retained) {
                retained = false
                disposeAuthorityRawPlanningData(raw)
                animationApply(pcItemScriptRelease, o.scripts.engine, [proof!])
                proof = undefined
              }
            }
          draft.enlist({
            rollbackBarrier: true,
            preflightApply: review,
            apply: review,
            preflightRollback: review,
            rollback: release,
            publish: release,
            discard: release,
          })
          retained = true
          trace.returned = result
          return result
        } finally {
          if (!retained) {
            disposeAuthorityRawPlanningData(raw)
            if (proof) animationApply(pcItemScriptRelease, o.scripts.engine, [proof])
          }
        }
      },
      moveBegin: c => motionStep(c, true),
      sceneryContext: c => movementGeometry(c, 'scenery'),
      classifyBlocker: c => movementGeometry(c, 'blocker'),
      recover: (c, _row) => {
        validate(c)
        for (const h of [c.frame.self, c.frame.target, c.frame.block, c.frame.scratch, c.frame.parent])
          if (h && (h.low || h.high)) {
            const pin = pins.find(pin => pin.handle.low === h.low && pin.handle.high === h.high)
            check(
              pin?.actor.deref() === animationApply(animationReferenceResolve, o.references, [h])?.entity,
              'PC item-use recovered operand changed',
            )
          }
        return 1
      },
      nearTarget: c => {
        const to = target(c),
          from = fact(c.frame.self),
          id = to.actor.sourcePath
        return originalAttackNearTarget({
          guard: body => draft.guard(body),
          sourceId: () => sourceId,
          targetId: () => id,
          rangeData: () => c.frame.rangeData,
          location: who => {
            check(who === sourceId || who === id, 'PC near-target operand differs')
            return who === sourceId ? from.location : to.fact.location
          },
          distance: (a, b) => {
            const dx = BigInt(a.low) - BigInt(b.low),
              dy = BigInt(a.high) - BigInt(b.high),
              x = dx < 0n ? -dx : dx,
              y = dy < 0n ? -dy : dy
            return x > y ? x : y
          },
          rotation: originalSpellRotationBetween,
          collision: () =>
            routes().queryAuthorityOriginalPcNearCollision(
              geometry(),
              _self,
              o.player,
              draft,
              c.frame.target,
              collisionFlags(c),
            ).blocked,
          assertionFailed: (_address, _line, expression) => fail('PC near-target assertion: ' + expression),
        })
      },
      needsGetUp: c => {
        validate(c)
        const fields = readOriginalSpellActorState(o.resources, o.player, draft)
        if (fields.objectFlags & 3) return 0
        return originalCurrentAidAnimation(peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)) === 7 ? 1 : 0
      },
      concealed: c => {
        validate(c)
        originalCurrentAidAnimation(peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft))
        return 0
      }, //426E80 reads the word, then returns0 for PC15.
      readPathFlags: c => {
        validate(c)
        return w.plan.readScratch(common.key).path.flags
      },
      planNearObject: c => {
        const to = target(c),
          from = fact(c.frame.self),
          id = to.actor.sourcePath,
          scratch = structuredClone(w.plan.readScratch(common.key)),
          path = scratch.path,
          result = originalMoveNearObjectPath({
            guard: body => draft.guard(body),
            sourceId: () => sourceId,
            targetId: () => id,
            assertionFailed: (_address, _line, expression) => fail('PC MoveNear assertion: ' + expression),
            legacyNetworkFlags: () => {
              check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual headless PC path policy required')
              return 0
            },
            clientPath: missing('client-owned path'),
            path: () => path,
            stackDepth: () => c.depth,
            targetFlags: () => to.fact.flags,
            frameRange: () => c.frame.rangeData,
            targetType: () => to.fact.type,
            setTargetOff: missing('temporary target Off'),
            clearTargetOff: missing('temporary target Off'),
            location: who => {
              check(who === sourceId || who === id, 'PC MoveNear LOCATION operand differs')
              return who === sourceId ? from.location : to.fact.location
            },
            initializePath: (actual, a, b, who) => {
              check(actual === path && who === sourceId, 'actual PC common path bank required')
              return initializeOriginalAttackPath(path, a, b)
            },
            setFrameTarget: at => {
              c.frame.targetTile = animationFreeze({ ...at })
            },
            frameTarget: () => c.frame.targetTile,
            slotFlags: () => c.state.flags,
            preparePath: (request, mode) => {
              check(
                mode === 1 && request.sourceId === sourceId && request.directions === path.directions,
                'actual PC mode1 path buffer required',
              )
              const prepared = _self.sourcePcPathParameters(o.player, request.flags, 1, draft)
              request.flags = prepared.flags
              return prepared.nativeReturn
            },
            findPath: request => {
              check(
                request.sourceId === sourceId && request.directions === path.directions,
                'actual PC path output buffer required',
              )
              const result = geometry().search(
                {
                  actor: c.frame.self,
                  from: [request.from.low, request.from.high],
                  target: [request.target.low, request.target.high],
                  flags: request.flags,
                  maximumSteps: request.maximumSteps,
                },
                { window: 0, count: 0, elapsed: 0 },
                { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 },
              )
              check(
                result.path.writtenDirections.length <= path.capacity,
                'PC native path output exceeds actual buffer',
              )
              for (let i = 0; i < result.path.writtenDirections.length; i++)
                path.directions[i] = result.path.writtenDirections[i]!
              request.partialCount = result.path.partialCount
              return result.path.count
            },
            isPc: who => {
              check(who === sourceId, 'actual PC path source required')
              return 1
            },
            stopAction: missing('NPC stop action'),
            replicatePath: missing('legacy path replication'),
          })
        stageScratch(scratch)
        return result
      },
      updateMoveTarget: c => {
        const to = target(c),
          scratch = structuredClone(w.plan.readScratch(common.key)),
          path = scratch.path,
          result = originalMoveTarget({
            guard: body => draft.guard(body),
            targetId: () => to.actor.sourcePath,
            location: id => {
              check(id === to.actor.sourcePath, 'actual PC moving-target operand required')
              return to.fact.location
            },
            frameTarget: () => c.frame.targetTile,
            path: () => path,
            cleanupMotion: missing('moving-target430FC0'),
            stackDepth: () => c.depth,
            frameField90: () => c.frame.word,
            setFrameField90: (index, value) => {
              check(index >= 0 && index < c.depth, 'actual PC approach parent frame required')
              c.state.frames[index]!.word = value
            },
            slotFlags: () => c.state.flags,
            setSlotFlags: value => {
              c.state.flags = value
            },
            legacyNetworkFlags: () => {
              check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual PC moving-target policy required')
              return 0
            },
          })
        stageScratch(scratch)
        return result
      },
      resetPathOnPop: (c, control) => {
        validate(c)
        const scratch = w.plan.readScratch(common.key),
          path = { ...scratch.path }
        if ((control & 0x01000000) === 0) path.maximumSteps = 0
        if (control & 0x02000000) path.flags = 1
        stageScratch({ ...scratch, path })
      },
      resetPathOnTerminate: c => {
        validate(c)
        const scratch = w.plan.readScratch(common.key)
        stageScratch({ ...scratch, path: { ...scratch.path, ownerDepth: -1, flags: scratch.path.flags | 1 } })
      },
      goalAdded: c => {
        validate(c)
        if (moving)
          check(isOriginalPcActionStack('pc-move', c.state.frames), 'PC location child requires its defining owner')
        else
          check(
            (c.depth === 1 && c.frame.goal === 8) ||
              (c.depth === 2 && c.frame.goal === 61) ||
              (c.depth === 3 && (c.frame.goal === 11 || c.frame.goal === 12 || c.frame.goal === 14)) ||
              (c.depth === 4 && c.state.frames[3]?.goal === 14 && (c.frame.goal === 11 || c.frame.goal === 12)),
            'PC child goal requires its defining owner',
          )
      },
      goalRemoved: c => validate(c),
      rawInterruptMode: () => {
        live()
        check(
          _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
          'actual PC interruption processing gate required',
        )
        return _self._p_attackProcessingGate.value
      },
      cancelAnimationEvents: () => {
        live()
        w.plan.cancelEvents(common.key)
      },
      freeSlot: id => {
        live()
        check(
          id === sourceId && payload.state.process?.phase === 'finish',
          'actual PC action logical retirement required',
        )
        if (external) {
          w.plan.release(common.key)
          w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(row => row !== payload))
          retired = true
        }
      },
      afterInterrupt: id => {
        live()
        check(
          id === sourceId && !retired && !payload.state.active && payload.state.process?.phase === 'post-interrupt',
          'actual PC item-use post-interrupt required',
        )
        w.plan.finishEvent(common.key)
        w.plan.release(common.key)
        w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(row => row !== payload))
        retired = true
        live()
        const actor = (who: string | null) => {
          live()
          check(who === sourceId, 'actual PC item-use post-interrupt actor required')
        }
        continueOriginalActorAfterInterrupt({
          guard: body => draft.guard(body),
          sourceId: () => sourceId,
          objectType: who => {
            actor(who)
            return readOriginalSpellActorState(o.resources, o.player, draft).type
          },
          localTurnActorEnabled: () => {
            live()
            check(
              _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1',
              'actual PC local-turn policy required',
            )
            return _self._p_impactPcPolicy.localTurnActorEnabled ? 1 : 0
          },
          combatMode: who => {
            actor(who)
            return (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) !== 0 ? 1 : 0
          },
          critterFlags2: who => {
            actor(who)
            return _self.sourceActorWords(o.resources, o.player, draft).critterFlags2
          },
          startFidget: who => {
            actor(who)
            let prepared: OriginalInitializedActorGoalData | null = null
            requestOriginalFidget(who, {
              guard: body => draft.guard(body),
              legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              objectType: id => {
                actor(id)
                return 15
              },
              assertionFailed: missing('post-movement idle type assertion'),
              canStart: (id, cost) => {
                actor(id)
                check(
                  cost === 0 && !_self._p_attackActionAccounting.active,
                  'actual zero-cost realtime post-movement idle required',
                )
                const state = readOriginalSpellActorState(o.resources, o.player, draft),
                  r = readAuthorityResourceActor(o.resources, o.player, draft),
                  words = _self.sourceActorWords(o.resources, o.player, draft)
                return originalCritterCanAct(o.player, {
                  guard: body => draft.guard(body),
                  objectFlags: () => state.objectFlags,
                  objectType: () => 15,
                  critterFlags: () => words.critterFlags,
                  spellFlags: () => words.spellFlags,
                  currentHp: () => r.hitPoints,
                  currentFatigue: () => r.fatiguePoints,
                })
              },
              isFidgeting: id => {
                actor(id)
                return Number(w.fidgetsAfter.some(cell => cell.actor.deref() === o.player && cell.state.active))
              },
              hasMainGoal: id => {
                actor(id)
                return Number(w.plan.cells(sourceId).length > 0)
              },
              currentAid: id => {
                actor(id)
                return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
              },
              artAnimation: originalCurrentAidAnimation,
              prepareGoal: (id, goal) => {
                actor(id)
                check(
                  goal === 2 && !prepared && w.plan.cells(sourceId).length === 0,
                  'actual retired movement idle constructor required',
                )
                return (prepared = initializeOriginalActorGoalData(payload.data.self, goal))
              },
              addGoal: data => {
                live()
                check(prepared && data === prepared, 'actual post-movement idle DATA required')
                return _self._p_registerFidget(w, o.player, prepared, draft)
              },
            })
          },
        })
      },
      budgetInterrupt: missing('item-use budget interruption'),
    }
  const process = payload.state.process,
    result = stepOriginalAttackGoalRun(
      payload.state,
      process?.animationMs ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  if (result.status === 'ended') {
    check(
      retired && !result.state.active && result.state.process === null,
      'PC item-use completion requires actual physical retirement',
    )
    live()
    closed = true
    return animationFreeze({ status: result.status, operation: result.operation })
  }
  check(
    !retired && (result.status === 'continued' || result.status === 'scheduled'),
    'actual live PC item-use continuation required',
  )
  if (result.status === 'scheduled') {
    check(!external, 'external cleanup cannot reschedule movement')
    w.plan.schedule(common.key, result.state.dueNative)
    w.plan.finishEvent(common.key)
  }
  const needed = [
      payload.data.self,
      ...Array.from({ length: 5 }, (_, i) => ({
        low: payload.data.knownWords[2 + i * 2]!,
        high: payload.data.knownWords[3 + i * 2]!,
      })),
      ...result.state.frames.flatMap(frame => [frame.self, frame.target, frame.block, frame.scratch, frame.parent]),
    ],
    after = animationFreeze({
      ...payload,
      state: result.state,
      pins: external
        ? external.before.pins
        : animationFreeze(
            pins.filter(pin =>
              needed.some(handle => handle && handle.low === pin.handle.low && handle.high === pin.handle.high),
            ),
          ),
    })
  _self._p_assertPcAction(after, w.plan.cells())
  w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(row => (row === payload ? after : row)))
  closed = true
  return animationFreeze({ status: result.status, operation: result.operation })
}
