import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  requestOriginalKnockdown,
  runOriginalKnockdownWornHooks,
  beginOriginalKnockdownAnimation,
  beginOriginalGetUpAnimation,
  originalKnockdownConscious,
  updateOriginalKnockdownAnimation,
  type OriginalKnockdownAnimationHost,
} from '../../combat/OriginalKnockdown'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthoritySourcePcDeathClaim,
  assertAuthoritySourcePcDeathWear,
} from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityResourceOriginalNpcDeath,
  readAuthorityResourceOriginalPcDeath,
  readAuthorityResourceOriginalPcDeathCheckpoint,
} from '../AuthorityResources'
import {
  readOriginalPcDeathCheckpoint,
  validateOriginalPcDeathDecayQueue,
  type OriginalPcDeathCheckpoint,
} from '../OriginalPcDeathCheckpoint'
import {
  peekAuthorityOriginalNativePcDeathAid,
} from '../AuthorityOriginalCurrentAid'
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
  readOriginalCombatMode,
} from '../../combat/OriginalCombatMode'
import {
  requestOriginalStun,
} from '../../combat/OriginalStun'
import {
  requestOriginalFidget,
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackInputs,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  interruptOriginalFidgetGoalRun,
} from '../OriginalFidgetGoalRun'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidArmor,
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackCleanup,
  originalAttackStandingWord,
} from '../../combat/OriginalAttackCleanup'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import {
  interruptAuthorityOriginalActorCriticalTurn,
  stageAuthorityOriginalActorKnockdown,
  acceptsAuthorityOriginalActorKnockdownRead,
} from '../AuthorityOriginalActorAnimation'
import {
  readOriginalNpcDeathCheckpoint,
  validateOriginalNpcDeathQueues,
  type OriginalNpcDeathCheckpoint,
} from '../OriginalNpcDeathCheckpoint'
import {
  assertAuthorityResourceNpcDeathCheckpoint,
} from '../AuthorityResources'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  assertAuthorityOriginalAttackNativeCanDispose,
} from '../AuthorityOriginalAttackNative'

import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
} from '../OriginalNpcCombatArtContent'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import {
  readInventoryNativePlanningHeld,
} from '../InventoryOwnership'
import type {
  ScriptTransactionDraft,
  ScriptCorpseDecayEvent,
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
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  patchOriginalStunGoalCycles,
  initializeOriginalActorGoalData,
  createOriginalAttackRequestFrame,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  interruptOriginalAttackGoalRun,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import {
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  assertAuthorityOriginalPcCombatStandPose,
} from '../AuthorityOriginalPcMotion'
import {
  readAuthorityResourceSourcePcConstitution,
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  stageAuthorityOriginalPcDeath,
  readAuthorityOriginalPcDeathAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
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
  pcDeathScriptSnapshot,
  type AnimationWork,
  type DeathCell,
  type NpcFidgetInterruption,
  type NpcKnockdownCell,
  type PcActionCell,
  type PcAttackCancellation,
} from './support'
import {
  attackNativeOwners,
  attackPresentationGroundRead,
  fidgetCapture,
  fidgetPeek,
  nativeMeleeDamageOwners,
  npcCorpseOwner,
  pcCorpseOwner,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_stagePcDeathWord(_self: AuthorityOriginalSpellWorld, 
  aid: number,
  draft: ScriptTransactionDraft,
  operation: 'select' | 'begin' | 'advance' | 'cleanup',
): void {
  const inv = _self._p_pcDeathInvocation,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv && inv.draft === draft && content && !_self._p_pcDeathAidClaim,
    'actual unreserved PC death word callback required',
  )
  const { work: w, cell: f, context: c, token } = inv
  _self._p_pcDeathContext(w, f, draft, c)
  if (!w.pcDeathPresentation.length) assertAuthorityOriginalPcCombatStandPose(_self._p_pcMotion!)
  const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
    expected =
      operation === 'select'
        ? ((beforeWord & ~0x7c7c0) | (c.data.knownWords[30]! << 6)) >>> 0
        : operation === 'begin'
          ? c.state.frameAid
          : operation === 'advance'
            ? ((beforeWord & ~0x7c000) | ((((beforeWord >>> 14) & 31) + 1) << 14)) >>> 0
            : ((beforeWord & ~0x7c000) |
                ((readOriginalPcDeathArt(content, beforeWord).framesPerRotation - 1) << 14)) >>>
              0
  check(aid === expected, 'actual PC death semantic current word required')
  readOriginalPcDeathArt(content, aid)
  const delta = readOriginalPcDeathDelta(content, aid)
  check(delta[0] === 0 && delta[1] === 0, 'PC death frame requires its actual physical offset writer')
  _self._p_pcDeathAidClaim = animationFreeze({
    operation,
    owner: owned.aid,
    token,
    work: w,
    cell: f,
    content,
    beforeWord,
    afterWord: aid,
    expectedWord: expected,
    draft,
  })
  try {
    check(stageAuthorityOriginalPcDeath(owned.aid, _self, token, draft), 'destroyed PC cannot install death ART')
  } finally {
    _self._p_pcDeathAidClaim = null
  }
  const actual = readAuthorityOriginalPcDeathAidWork(owned.aid, _self, draft),
    prior = w.pcDeathPresentation[0]
  check(
    actual &&
      actual.cell === f.key &&
      actual.afterWord === aid &&
      (!prior || (prior.cell === f.key && prior.afterWord === beforeWord)) &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length) &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcAttackPresentation.length &&
      !w.attackPresentation,
    'actual separate PC death presentation Work required',
  )
  w.pcDeathPresentation = animationFreeze([
    animationFreeze({
      beforeWord: prior?.beforeWord ?? beforeWord,
      afterWord: aid,
      cell: f.key as object,
      semantic: operation !== 'advance',
    }),
  ])
}

export function _m__p_stepPcDeath(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent!
  let retired = false
  const missing = (name: string): never => {
      throw Object.assign(new Error('Original PC death: ' + name), { code: 'UNSUPPORTED_ORIGINAL_PC_DEATH' })
    },
    live = (c?: OriginalDeathGoalContext) => {
      if (!retired) _self._p_pcDeathContext(w, f, draft, c)
      else
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft &&
            w.deathsAfter.includes(f) &&
            !w.plan.cells().some(row => row.key === f.key) &&
            w.plan.view().inFlight === null,
          'actual PC death retirement required',
        )
    },
    current = () => {
      live()
      return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
    },
    same = (id: string | null) => {
      live()
      check(id === f.actorId, 'actual PC death callback actor required')
    },
    field = (key: number) => {
      live()
      const pair = _self._p_sourceAttack
      if (!pair) {
        _self._p_pcCombatOwners()
        if (key === 0x13) return readOriginalSpellActorState(o.resources, o.player, draft).objectFlags
        if (key === 0x21 || key === 0xfd) {
          const raw = createAuthorityRawPlanningData()
          try {
            if (key === 0xfd)
              return readAuthorityRawPlanningFlags(
                raw,
                readAuthorityRawPlanningField(raw, readAuthorityRawPlanningField(raw, o.player, 'pc'), 'flags'),
                projectOriginalFlags('PC_FLAGS', 0x3f),
              )
            const sound = readAuthorityRawPlanningField(raw, o.player.base, 'soundEffect')
            check(typeof sound === 'number' && Number.isInteger(sound), 'original PC sound field required')
            return sound
          } finally {
            disposeAuthorityRawPlanningData(raw)
          }
        }
        return missing('standalone death field ' + key)
      }
      return withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, read => {
        check(read.target() === o.player, 'actual Source PC death field target required')
        return read.intField(o.player, key)
      })
    },
    location = () => {
      live()
      const pose = draft.stationaryObjectPose(o.player.id)
      check(pose.mapId === o.map.id, 'actual PC death map required')
      return animationFreeze({ low: pose.location[1], high: pose.location[0] })
    },
    terrain = (at: Readonly<{ low: number; high: number }>, ignore: 0) => {
      live()
      const expected = location()
      check(
        at.low === expected.low && at.high === expected.high && ignore === 0,
        'actual PC death terrain operand required',
      )
      return readOriginalRouteTerrainBlocked(_self._p_bloodServices().terrain, o.map.id!, [at.high, at.low], ignore)
    },
    clip = (aid: number) => {
      live()
      const art = readOriginalPcDeathArt(content, aid)
      return animationFreeze({
        framesPerSecond: art.rawFps,
        frameCount: art.framesPerRotation,
        actionFrame: art.actionFrame,
      })
    },
    assertions = { assertion: () => missing('native assertion'), debugBreak: () => missing('native debug break') },
    invoke = (
      c: OriginalDeathGoalContext,
      operation: 'select' | 'begin' | 'update' | 'effects' | 'finish' | 'cleanup',
    ): number => {
      live(c)
      check(!_self._p_pcDeathInvocation, 'PC death callbacks are nonreentrant')
      const token = animationFreeze({})
      _self._p_pcDeathInvocation = animationFreeze({ token, work: w, cell: f, context: c, draft })
      try {
        if (operation === 'select')
          return selectOriginalDeathArt(
            {
              guard: fn => draft.guard(fn),
              ...assertions,
              requestedAnimation: () => c.data.knownWords[30]!,
              controlledPc: () => o.player.sourcePath,
              pcFlags: id => {
                same(id)
                return field(0xfd)
              },
              forceNormalDeath: () => _self._p_pcDeathPolicy.forceNormalDeath,
              leaveCombatMode: id => {
                same(id)
                check(
                  (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) === 0,
                  'death selection must complete actual combat exit',
                )
              },
              currentAid: id => {
                same(id)
                return current()
              },
              setAnimation: (aid, animation) => ((aid & ~0x7c0) | ((animation & 31) << 6)) >>> 0,
              setFrame: (aid, frame) => {
                check(frame === 0, 'actual selected death frame0 required')
                return (aid & ~0x7c000) >>> 0
              },
              artMissing: aid => {
                readOriginalPcDeathArt(content, aid)
                return 0
              },
              missingDeathArt: () => missing('uncaptured death ART fallback'),
              failedSelection: () => missing('death ART selection failure'),
              setCurrentAid: (id, aid) => {
                same(id)
                _self._p_stagePcDeathWord(aid, draft, 'select')
              },
              setFrameAid: aid => {
                check(aid === current(), 'actual selected death frame ART required')
                c.state.frameAid = aid
              },
            },
            f.actorId,
          )
        if (operation === 'begin' || operation === 'update') {
          const host: OriginalDeathAnimationHost = {
            guard: fn => draft.guard(fn),
            ...assertions,
            nullGoalWarning: () => missing('null goal warning'),
            objectType: id => {
              same(id)
              return 15
            },
            currentAid: id => {
              same(id)
              return current()
            },
            artAnimation: originalCurrentAidAnimation,
            artFrame: aid => (aid >>> 14) & 31,
            operandAid: () => c.state.frameAid,
            setFrame: (aid, frame) => {
              check(frame === 0, 'actual begin death frame0 required')
              return (aid & ~0x7c000) >>> 0
            },
            actorSound: (id, selector) => {
              same(id)
              return lookupOriginalActorSound(
                {
                  guard: fn => draft.guard(fn),
                  objectType: () => 15,
                  currentPc: () => _self.sourceCombatState(draft).nativeLocalPc,
                  objectFlags: () => field(0x13),
                  soundEffect: () => field(0x21),
                },
                id,
                selector,
              )
            },
            playSound: (_sound, volume, id) => {
              same(id)
              const pair = _self._p_sourceAttack,
                server = pair && npcCaptureLive(pair.server)
              check(
                volume === 1 &&
                  (pair
                    ? server && pair.readSoundPolicy(server, _self, pair.actor)
                    : _self._p_pcCombatOwners().soundPresentation) === 'server-muted-v1',
                'actual muted Source death audio required',
              )
              return -1
            },
            setCurrentAid: (id, aid) => {
              same(id)
              _self._p_stagePcDeathWord(aid, draft, 'begin')
            },
            clip,
            failedClip: () => missing('captured death clip lookup failed'),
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
              check(aid === current() && aid >>> 28 === 2, 'actual terminal death type query required')
            },
            incrementCurrentAid: id => {
              same(id)
              _self._p_stagePcDeathWord(
                ((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0,
                draft,
                'advance',
              )
            },
          }
          return operation === 'begin'
            ? beginOriginalDeathAnimation(host, f.actorId)
            : updateOriginalDeathAnimation(host, f.actorId)
        }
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
                field(0xfd)
                if (_self._p_pcDeathPolicy.forceNormalDeath !== 0) return
                const words = _self.sourceActorWords(o.resources, o.player, draft)
                if (
                  (words.critterFlags & 0x20000004) !== 0 ||
                  (words.critterFlags2 & 0x400) !== 0 ||
                  (words.spellFlags & 0x10000) !== 0
                )
                  return
                check(
                  _self._p_attackRangedEnvironment.multiplayerFlags === 0 && _self._p_pcDeathPolicy.staticBlood === 0,
                  'actual offline animated blood policy required',
                )
                const services = _self._p_bloodServices(),
                  at = location(),
                  handle = animationApply(animationReferenceHandle, o.references, [o.player])
                check(handle, 'actual PC blood Reference required')
                const ground = animationApply(attackPresentationGroundRead, services.ground, [handle])
                check(
                  ground.pose.location[0] === at.high && ground.pose.location[1] === at.low,
                  'actual PC blood location required',
                )
                check(!w.deathBloodOrigin, 'one actual blood constructor per death callback required')
                w.deathBloodOrigin = f
                const blood = createAuthorityBloodBirth(services.owner, 4028, o.map.id!, [at.high, at.low], draft)
                setAuthorityPendingBloodOffset(services.owner, blood, ground.facts.screenOffset, draft)
                //503F60's ignored armor read still uses the current actor ART.
                originalCurrentAidArmor(current())
                check(
                  _self.requestBloodAnimation(services.owner, blood, draft) === 1,
                  'failed blood goal registration requires its pending destruction owner',
                )
                check(
                  _self.requestBloodDecay(services.owner, blood, draft) === 1,
                  'actual new blood decay request required',
                )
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
                return Number(
                  originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints),
                )
              },
              applyObjectFlags: (id, mask) => {
                same(id)
                check(mask === 0x404, 'actual corpse404h required')
                _self._p_stagePcCorpse(w, f, draft)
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
              notifyLocalPcDeath: () => missing('local PC death module callback'),
              triggerVictimWornDeathEffects: (_killer, id) => {
                same(id)
                const pair = _self._p_sourceAttack,
                  server = pair ? npcCaptureLive(pair.server) : _self._p_pcCombatServer?.deref()
                check(server, 'actual death wear owner required')
                const coordinator = pair
                  ? pair.readDamageCoordinator(server, _self, pair.actor)
                  : server.readSourcePcFatigueCoordinator(_self, o.player)
                assertAuthoritySourcePcDeathWear(
                  coordinator,
                  o.resources,
                  o.player,
                  draft,
                  pair ? null : (server.sourcePcEquippedDagger(_self, draft)?.objectId ?? null),
                )
              },
            },
            f.actorId,
          )
        return cleanupOriginalDeathAnimation(
          {
            guard: fn => draft.guard(fn),
            ...assertions,
            slotFlags: () => c.state.flags,
            mapClearing: () => {
              live(c)
              check(_self._p_attackProcessingGate.value === 0, 'actual active death map required')
              return 0
            },
            currentAid: id => {
              same(id)
              return current()
            },
            clip,
            artFrame: aid => (aid >>> 14) & 31,
            setFrame: (aid, frame) => ((aid & ~0x7c000) | ((frame & 31) << 14)) >>> 0,
            setCurrentAid: (id, aid) => {
              same(id)
              _self._p_stagePcDeathWord(aid, draft, 'cleanup')
            },
            location: id => {
              same(id)
              return location()
            },
            terrainBlocked: terrain,
            destroyActor: () => missing('blocked-terrain PC destruction requires full Destroy2 owner'),
          },
          f.actorId,
        )
      } finally {
        _self._p_pcDeathInvocation = null
      }
    },
    host: OriginalDeathGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: id => {
        same(id)
      },
      validate: live,
      recover: (c, row) => {
        live(c)
        check(row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8), 'actual death operands required')
        return 1
      },
      selectDeathArt: c => invoke(c, 'select'),
      beginAnimation: c => invoke(c, 'begin'),
      updateAnimation: c => invoke(c, 'update'),
      applyDeathEffects: c => invoke(c, 'effects'),
      finishDeath: c => invoke(c, 'finish'),
      needsGetUp: c => {
        live(c)
        return Number(
          (readOriginalSpellActorState(o.resources, o.player, draft).objectFlags & 3) === 0 &&
            originalCurrentAidAnimation(current()) === 7,
        )
      },
      needsUnconceal: c => {
        live(c)
        return 0
      },
      debitAction: (c, cost) => {
        live(c)
        check(
          cost === 4 && !_self._p_impactPcPolicy.localTurnActorEnabled,
          'actual disabled local death accounting required',
        )
        return 1
      },
      cleanupRoot: (c, arg) => {
        check(arg === 1, 'actual death cleanup table operand required')
        return invoke(c, 'cleanup')
      },
      resetPathOnTerminate: c => {
        live(c)
        w.plan.resetDeathPathOnTerminate(f.common!.key)
      },
      rawInterruptMode: id => {
        same(id)
        check(_self._p_attackProcessingGate.value === 0, 'actual PC death processing policy required')
        return 0
      },
      cancelAnimationEvents: id => {
        same(id)
        w.plan.cancelEvents(f.common!.key)
      },
      freeSlot: id => {
        same(id)
      },
      afterInterrupt: id => {
        same(id)
        w.plan.finishEvent(f.common!.key)
        w.plan.release(f.common!.key)
        retired = true
        live()
        continueOriginalActorAfterInterrupt({
          guard: fn => draft.guard(fn),
          sourceId: () => f.actorId,
          objectType: () => 15,
          localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
          combatMode: () =>
            Number((_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) !== 0),
          critterFlags2: () => _self.sourceActorWords(o.resources, o.player, draft).critterFlags2,
          startFidget: who => {
            same(who)
            requestOriginalFidget(who, {
              guard: fn => draft.guard(fn),
              legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              objectType: () => 15,
              assertionFailed: () => missing('post-death idle assertion'),
              canStart: () => {
                const facts = readOriginalSpellActorState(o.resources, o.player, draft),
                  r = readAuthorityResourceActor(o.resources, o.player, draft)
                return originalCritterCanAct(o.player, {
                  guard: fn => draft.guard(fn),
                  objectFlags: () => facts.objectFlags,
                  objectType: () => 15,
                  critterFlags: () => _self.sourceActorWords(o.resources, o.player, draft).critterFlags,
                  spellFlags: () => facts.spellFlags,
                  currentHp: () => r.hitPoints,
                  currentFatigue: () => r.fatiguePoints,
                })
              },
              isFidgeting: () => Number(w.fidgetsAfter.some(row => row.actor.deref() === o.player)),
              hasMainGoal: () => Number(w.plan.cells(o.player.sourcePath).length > 0),
              currentAid: current,
              artAnimation: originalCurrentAidAnimation,
              prepareGoal: () => missing('post-death idle construction'),
              addGoal: () => missing('post-death idle registration'),
            })
          },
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
    'actual PC death continuation required',
  )
  if (result.status === 'ended')
    check(retired && !result.state.active && !result.state.process, 'actual PC death slot retirement required')
  else check(!retired, 'live PC death continuation retired its slot')
  w.deathsAfter = animationFreeze(
    w.deathsAfter.map(row => (row === f ? animationFreeze({ ...f, state: result.state }) : row)),
  )
  if (result.status === 'scheduled') {
    w.plan.schedule(f.common!.key, result.state.dueNative)
    w.plan.finishEvent(f.common!.key)
  }
  return animationFreeze({ status: result.status, operation: result.operation })
}

export function _m_sourcePcDeathStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  animationApply(attackNativeOwners, _self, [native])
  check(!_self._p_animationWork && !_self._p_animationRestore, 'PC death status requires completed commit')
  const cells = readOriginalAnimationSchedulerCells(_self._p_animation!)
  return animationFreeze(
    _self._p_deaths.map(f => {
      _self._p_assertPcDeath(f, cells)
      return animationFreeze({
        actorId: f.actorId,
        slot: f.common?.slot ?? null,
        generation: f.common?.generation ?? null,
        allocationSerial: f.common?.allocationSerial ?? null,
        state: f.state,
      })
    }),
  )
}

export function _m_sourcePcDeathCheckpoint(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null): OriginalPcDeathCheckpoint {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  if (native) animationApply(attackNativeOwners, _self, [native])
  else _self.assertStandalonePcDeathCheckpointable()
  check((pair?.native ?? null) === native, 'actual Source PC death checkpoint owner required')
  const quiescent = () => {
    check(
      !_self._p_animationWork &&
        !_self._p_animationRestore &&
        !_self._p_animationDraining &&
        !_self._p_animationFailure &&
        !_self._p_preparing &&
        !_self._p_restore &&
        !_self._p_transitioning &&
        !_self._p_loadingPcMotion,
      'finish Source transaction before death capture',
    )
    if (native) assertAuthorityOriginalAttackNativeCanDispose(native)
  }
  quiescent()
  return _self._p_read(() => {
    quiescent()
    const deaths = _self._p_deaths,
      revision = _self._p_animationRevision,
      core = _self._p_animation!,
      cells = readOriginalAnimationSchedulerCells(core),
      resources = readAuthorityResourceOriginalPcDeathCheckpoint(o.resources, o.player),
      result = resources.result,
      scripts = animationApply(pcDeathScriptSnapshot, o.scripts.engine, []) as ReturnType<ScriptEngine['snapshot']>,
      pc = peekAuthorityOriginalNativePcDeathAid(owned.aid, _self, native),
      flat = o.player.base.flags.has('Flat'),
      noBlock = o.player.base.flags.has('NoBlock')
    check(resources.clockMs <= scripts.clockMs, 'PC death Resource clock cannot exceed its Script clock')
    check(flat === noBlock, 'PC corpse flags must be installed together')
    check(
      result.outcome === 'vetoed' ? deaths.length === 0 : deaths.length === 1,
      'PC death must retain exactly its kernel payload',
    )
    const f = deaths[0]
    if (f) _self._p_assertPcDeath(f, cells)
    check(pc.deathCell === null || (f && pc.deathCell === f.key), 'PC death AID lost its actual payload binding')
    if (pc.deathCell !== null) {
      check(_self._p_pcMotionContent, 'PC death ART content required')
      readOriginalPcDeathArt(_self._p_pcMotionContent, pc.word)
    }
    const saved = readOriginalPcDeathCheckpoint({
      version: 3,
      profile: 'original-source-pc-death-checkpoint-v3',
      actorId: o.player.sourcePath,
      playerId: o.player.id,
      clockMs: scripts.clockMs,
      healthDamage: resources.healthDamage,
      healthSequence: resources.healthSequence,
      healthDamageAtDeath: resources.healthDamageAtDeath,
      maxHitPointsAtDeath: resources.maxHitPointsAtDeath,
      maxHitPoints: resources.maxHitPoints,
      lowFatigue: resources.lowFatigue,
      fallOrigin: f?.fallOrigin ?? null,
      result,
      currentAid: pc.word,
      aidRevision: pc.revision,
      aidBound: pc.deathCell !== null,
      corpseApplied: flat,
      goal: f
        ? {
            cell:
              f.state.active || f.state.process
                ? {
                    slot: f.common!.slot,
                    generation: f.common!.generation,
                    allocationSerial: f.common!.allocationSerial,
                    lane: f.common!.lane,
                    subject: f.common!.subject,
                  }
                : null,
            state: f.state,
            initialData: f.data,
            initialDueNative: f.dueNative,
            notifications: f.notifications,
          }
        : null,
    })
    const events = scripts.scheduled
      .filter(row => row.event?.kind === 'original-corpse-decay' && row.event.holderId === o.player.id)
      .map(row => ({ dueMs: row.dueMs, event: row.event as Readonly<ScriptCorpseDecayEvent> }))
    validateOriginalPcDeathDecayQueue(
      saved.result,
      o.player.id,
      events,
      clock => {
        const calendar = _self._p_bloodServices().calendar
        check(calendar, 'actual PC death Calendar required')
        const at = readOriginalCalendarDateTimeAtElapsed(calendar, clock)
        return { seconds: originalItemDecayGameSeconds(at), second: Math.floor((at.milliseconds >>> 0) / 1000) % 60 }
      },
      _self.pcCorpseOwner()?.consumed() ?? false,
    )
    quiescent()
    const after = peekAuthorityOriginalNativePcDeathAid(owned.aid, _self, native)
    check(
      _self._p_sourceAttack === pair &&
        _self._p_deaths === deaths &&
        _self._p_animation === core &&
        _self._p_animationRevision === revision &&
        after.word === pc.word &&
        after.revision === pc.revision &&
        after.deathCell === pc.deathCell,
      'PC death changed during capture',
    )
    check(
      o.player.base.flags.has('Flat') === flat &&
        o.player.base.flags.has('NoBlock') === noBlock &&
        readAuthorityResourceOriginalPcDeath(o.resources, o.player) === result,
      'PC death owners changed during capture',
    )
    const closed = readAuthorityResourceOriginalPcDeathCheckpoint(o.resources, o.player)
    check(
      closed.clockMs === resources.clockMs &&
        closed.healthDamage === resources.healthDamage &&
        closed.healthSequence === resources.healthSequence,
      'PC death Resource row changed during capture',
    )
    return saved
  })
}

export function _m_sourceNpcDeathCheckpoint(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): OriginalNpcDeathCheckpoint | null {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o } = _self._p_scope()
  const quiescent = () =>
    check(
      !_self._p_animationWork &&
        !_self._p_animationRestore &&
        !_self._p_nativeAttackRestore &&
        !_self._p_animationDraining &&
        !_self._p_animationFailure &&
        !_self._p_preparing &&
        !_self._p_restore &&
        !_self._p_transitioning,
      'finish Source transaction before NPC death capture',
    )
  quiescent()
  return _self._p_read(() => {
    const death = _self._p_npcDeath,
      resource = readAuthorityResourceOriginalNpcDeath(o.resources, o.target)
    if (!death) {
      check(resource === null, 'NPC death Resource lost its World owner')
      return null
    }
    check(resource && resource.result === death.result, 'NPC death capture lost its Resource join')
    assertAuthorityResourceNpcDeathCheckpoint(o.resources, o.target, death.result)
    const enrollment = _self._p_actorRotationEnrollments.get(death.actorId),
      owner = _self._p_actorAnimation
    check(
      enrollment?.kind === 'native-impact' &&
        enrollment.actor === o.target &&
        isOriginalNpcCombatArtContent(enrollment.content) &&
        owner,
      'actual NPC death Source enrollment required',
    )
    const scripts = animationApply(pcDeathScriptSnapshot, o.scripts.engine, []) as ReturnType<
        ScriptEngine['snapshot']
      >,
      f = death.goal,
      pose = owner.readPose(o.target),
      cells = readOriginalAnimationSchedulerCells(_self._p_animation!)
    check(pose && resource.clockMs <= scripts.clockMs, 'NPC death Resource/body clock differs')
    if (f) _self._p_assertNpcDeath(f, cells)
    if (death.corpseApplied)
      check(
        o.target.base.flags.has('Flat') && o.target.base.flags.has('NoBlock'),
        'NPC corpse flags lost their actual death owner',
      )
    const saved = readOriginalNpcDeathCheckpoint({
      version: 2,
      profile: 'original-source-npc-death-checkpoint-v2',
      actorId: death.actorId,
      killerId: death.killerId,
      contentIdentity: enrollment.content.identity,
      sourceAid: enrollment.content.sourceAid,
      prototypeId: o.target.base.prototype,
      currentAid: pose.currentAid,
      clockMs: scripts.clockMs,
      healthDamage: resource.healthDamage,
      healthSequence: resource.healthSequence,
      healthDamageAtDeath: resource.healthDamageAtDeath,
      maxHitPointsAtDeath: resource.maxHitPointsAtDeath,
      maxHitPoints: resource.maxHitPoints,
      result: death.result,
      corpseApplied: death.corpseApplied,
      focusRequests: death.focusRequests.map(row => ({
        scheduledAtSeconds: row.scheduledAtSeconds,
        dueMs: row.dueMs,
      })),
      goal: f
        ? {
            cell:
              f.state.active || f.state.process
                ? {
                    slot: f.common!.slot,
                    generation: f.common!.generation,
                    allocationSerial: f.common!.allocationSerial,
                    lane: f.common!.lane,
                    subject: f.common!.subject,
                  }
                : null,
            state: f.state,
            initialData: f.data,
            initialDueNative: f.dueNative,
            notifications: f.notifications,
          }
        : null,
    })
    validateOriginalNpcDeathQueues(
      saved,
      scripts.scheduled.flatMap(row =>
        row.event?.kind === 'original-corpse-decay' && row.event.holderId === death.actorId
          ? [{ dueMs: row.dueMs, event: row.event }]
          : [],
      ),
      scripts.scheduled.flatMap(row =>
        row.event?.kind === 'original-combat-focus' ? [{ dueMs: row.dueMs, event: row.event }] : [],
      ),
      clock => {
        const at = readOriginalCalendarDateTimeAtElapsed(_self._p_npcDeathCalendar(), clock)
        return { seconds: originalItemDecayGameSeconds(at), second: Math.floor((at.milliseconds >>> 0) / 1000) % 60 }
      },
      _self.npcCorpseOwner()?.consumed() ?? false,
    )
    quiescent()
    check(
      _self._p_npcDeath === death &&
        owner.readPose(o.target)?.currentAid === pose.currentAid &&
        readAuthorityResourceOriginalNpcDeath(o.resources, o.target)?.result === death.result,
      'NPC death changed during capture',
    )
    return saved
  })
}

export function _m_applyPcMeleeStun(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: import('../AuthoritySourcePcScriptDamage').default,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const actual = animationApply(nativeMeleeDamageOwners, _self, [native, coordinator, token, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['nativeMeleeDamageOwners']
    >,
    { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      actual.player === o.player &&
      (actual.context.damageFlags & 0x40) !== 0,
    'actual reached melee stun40 application required',
  )
  check(
    o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'PC stun requires its actual realtime authority',
  )
  let flags = _self.sourceActorWords(o.resources, o.player, draft).critterFlags
  if ((flags & 0x20) !== 0 || (actual.context.damageFlags & 0x180) !== 0) return
  const raw = createAuthorityRawPlanningData()
  try {
    const held = readInventoryNativePlanningHeld(o.ownership, raw, o.player, draft)
    for (let slot = 1000; slot <= 1008; slot++)
      check(
        !held.items.some(row => row.invLocation === slot),
        'critical stun worn effect requires its actual item owner',
      )
    assertAuthorityRawPlanningData(raw)
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
  const self = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    self && animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
    'actual PC stun Reference required',
  )
  let data: OriginalInitializedActorGoalData | null = null
  const live = () => {
      check(
        _self._p_animationWork === w && w.phase === 'preparing' && w.draft.deref() === draft && _self._p_options === o,
        'actual PC stun request lifetime required',
      )
      animationApply(nativeMeleeDamageOwners, _self, [native, coordinator, token, draft])
      check(
        animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
        'PC stun request Reference changed',
      )
    },
    same = (id: string) => {
      live()
      check(id === o.player.sourcePath, 'actual PC stun request actor required')
    }
  const accepted = requestOriginalStun(
    {
      guard: body => draft.guard(body),
      active: id => {
        same(id)
        const state = readOriginalSpellActorState(o.resources, o.player, draft),
          resources = readAuthorityResourceActor(o.resources, o.player, draft)
        return (
          originalCritterCanAct(o.player, {
            guard: body => draft.guard(body),
            objectFlags: () => state.objectFlags,
            objectType: () => 15,
            critterFlags: () => flags,
            spellFlags: () => state.spellFlags,
            currentHp: () => resources.hitPoints,
            currentFatigue: () => resources.fatiguePoints,
          }) !== 0
        )
      },
      interrupt: (id, priority) => {
        same(id)
        check(priority === 4, 'actual critical stun priority4 required')
        const slots = () =>
          w.plan.cells(o.player.sourcePath).map(cell => {
            check(cell.lane === 'fidget', 'PC stun interruption reached another defining owner')
            const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
            check(f && f.actor.deref() === o.player, 'actual PC idle interruption payload required')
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
        return interruptOriginalActorGoalSlots(self, priority, 0, 0, {
          guard: body => draft.guard(body),
          legacyNetworkFlags: () => {
            live()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          slots,
          interrupt: (slot, p) => {
            live()
            const f = w.fidgetsAfter.find(row => row.common.slot === slot.slot && row.actor.deref() === o.player)
            check(f, 'actual PC idle arbitration member required')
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
      initialize: (id, goal) => {
        same(id)
        check(goal === 57 && !data, 'once-only initialized PC stun57 required')
        data = initializeOriginalActorGoalData(self, 57)
        return 1
      },
      activateCombat: id => {
        same(id)
        check(
          readOriginalCombatMode(id, {
            guard: body => draft.guard(body),
            intField: (_who, key) =>
              key === 0x14f ? 15 : _self.sourceActorWords(o.resources, o.player, draft).critterFlags,
          }) !== 0,
          'PC stun combat entry requires its actual mode owner',
        )
      },
      endTurn: id => {
        same(id)
        check(_self._p_impactPcPolicy.localTurnActorEnabled === false, 'active PC end-turn requires its defining owner')
      },
      constitution: id => {
        same(id)
        return readAuthorityResourceSourcePcConstitution(o.resources, o.player, 'current', draft)
      },
      setCycles: value => {
        live()
        check(data, 'initialized PC stun packet required')
        data = patchOriginalStunGoalCycles(data, value)
      },
      register: () => {
        live()
        check(data, 'actual completed PC stun57 packet required')
        return _self._p_registerPcStun(w, data, draft)
      },
    },
    o.player.sourcePath,
  )
  live()
  flags = accepted ? (flags | 0x20) >>> 0 : (flags & ~0x20) >>> 0
  w.combatAfter = animationFreeze({ ...w.combatAfter, pcCritterFlags: flags })
}

export function _m__p_pcKnockdownCancellationContext(_self: AuthorityOriginalSpellWorld, 
  external: PcAttackCancellation,
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
): void {
  const incoming = _self._p_pcIncomingKnockdown,
    event = w.plan.view().inFlight,
    before = external.before
  check(
    _self._p_pcKnockdownCancellation === external &&
      external.work === w &&
      external.draft === draft &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing',
    'actual knockdown cleanup required',
  )
  check(
    row.kind === 'knockdown' &&
      row.common === before.common &&
      row.data === before.data &&
      row.pins === before.pins &&
      row.notifications === before.notifications &&
      w.pcActionsAfter.some(cell => cell.common === before.common && cell.pins === before.pins),
    'actual retained knockdown cleanup allocation required',
  )
  check(
    (!event ||
      event.slot !== before.common.slot ||
      event.generation !== before.common.generation ||
      event.allocationSerial !== before.common.allocationSerial) &&
      row.state.active &&
      row.state.frames.length === 1 &&
      row.state.process?.origin === 'external' &&
      ['cancel-events', 'reverse-cleanup', 'finish'].includes(row.state.process.phase),
    'actual noncurrent knockdown cleanup required',
  )
  if (incoming) check(event, 'incoming damage must retain its selected NPC event')
  _self._p_reviewPcActionInterruption(w, before, draft)
  animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
}

export function _m__p_reviewPcActionInterruption(_self: AuthorityOriginalSpellWorld, w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft): void {
  const incoming = _self._p_pcIncomingKnockdown,
    wake = _self._p_pcRecoveryWake,
    fatigue = _self._p_pcFatigueCleanup,
    death = _self._p_pcDeathCleanup
  if (incoming) {
    check(incoming.work === w && incoming.draft === draft, 'actual incoming PC cleanup required')
    incoming.validate()
    return
  }
  if (death) {
    const inv = _self._p_pcDefaultDeath
    check(
      inv &&
        inv.draft === draft &&
        death.work === w &&
        death.draft === draft &&
        death.before === before &&
        before.kind === 'knockdown' &&
        (before.data.goalType === 62 || before.data.goalType === 63),
      'actual default-death knockdown cleanup required',
    )
    readAuthoritySourcePcDeathClaim(inv.coordinator, _self, inv.native, inv.token, draft)
    return
  }
  if (fatigue) {
    check(
      fatigue.work === w && fatigue.draft === draft && fatigue.before === before && before.kind === 'knockdown',
      'actual fatigue knockdown cleanup required',
    )
    fatigue.review()
    return
  }
  check(
    wake?.work === w &&
      wake.draft === draft &&
      wake.fall === before &&
      wake.bodyCell === before.common.key &&
      !wake.prone &&
      before.kind === 'knockdown' &&
      before.data.goalType === 62,
    'actual recovery FallDown cleanup required',
  )
  wake.review()
}

export function _m__p_interruptPcAction(_self: AuthorityOriginalSpellWorld, w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft): void {
  const incoming = _self._p_pcIncomingKnockdown
  if (before.kind === 'pc-turn') {
    check(incoming && incoming.work === w && incoming.draft === draft, 'actual incoming PC turn cleanup required')
    incoming.validate()
    _self._p_cancelPcTurnCell(w, before, draft)
    return
  }
  check(
    (before.kind === 'attack' || before.kind === 'knockdown') &&
      before.state.process === null &&
      !_self._p_pcStrikeInvocation &&
      !_self._p_pcAttackCancellation &&
      !_self._p_pcKnockdownInvocation &&
      !_self._p_pcKnockdownCancellation,
    'actual noncurrent player action interruption required',
  )
  _self._p_reviewPcActionInterruption(w, before, draft)
  _self._p_assertPcAction(before, w.plan.cells())
  const external: PcAttackCancellation = animationFreeze({ token: animationFreeze({}), work: w, draft, before }),
    kind = before.kind
  if (kind === 'attack') _self._p_pcAttackCancellation = external
  else _self._p_pcKnockdownCancellation = external
  w.pcActionsAfter = animationFreeze(
    w.pcActionsAfter.map(row =>
      row === before
        ? animationFreeze({ ...row, state: interruptOriginalAttackGoalRun(row.state, w.plan.view().clockNative) })
        : row,
    ),
  )
  try {
    for (let count = 0; count < 16; count++) {
      _self._p_reviewPcActionInterruption(w, before, draft)
      const row = w.pcActionsAfter.find(row => row.common === before.common)
      check(row, 'actual PC cleanup continuation missing')
      const result =
        kind === 'attack'
          ? _self._p_stepPcStrike(w, row, draft, external)
          : _self._p_stepPcKnockdown(w, row, draft, external)
      if (result.status === 'ended') {
        check(!w.pcActionsAfter.some(row => row.common === before.common), 'cleanup retained its old allocation')
        const wake = _self._p_pcRecoveryWake
        if (wake?.fall === before) {
          check(!wake.retired, 'recovery cannot retire FallDown twice')
          wake.retired = true
        }
        return
      }
      check(result.status === 'continued', 'incoming cleanup cannot schedule a suspended PC event')
    }
    check(false, 'incoming PC cleanup exceeded its native callback bound')
  } finally {
    if (kind === 'attack') _self._p_pcAttackCancellation = null
    else _self._p_pcKnockdownCancellation = null
  }
}

export function _m__p_assertNpcKnockdown(_self: AuthorityOriginalSpellWorld, f: NpcKnockdownCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(row => row.key === f.common.key)
  check(
    actor === o.target && actor !== o.player && f.actorId === actor.sourcePath && f.state.actorId === f.actorId,
    'actual defender knockdown actor required',
  )
  check(
    cell &&
      cell.lane === 'knockdown' &&
      cell.subject === f.actorId &&
      cell.slot === f.common.slot &&
      cell.generation === f.common.generation &&
      cell.allocationSerial === f.common.allocationSerial,
    'actual NPC knockdown/common allocation required',
  )
  check(
    (f.state.process === null || f.state.process.origin === 'event') &&
      f.data.goalType === 62 &&
      ((f.state.active && f.state.frames.length === 1) ||
        (f.state.frames.length === 0 &&
          (f.state.flags & 2) !== 0 &&
          f.state.process?.origin === 'event' &&
          ['cancel-events', 'reverse-cleanup', 'finish'].includes(f.state.process.phase)) ||
        (!f.state.active &&
          f.state.flags === 0 &&
          f.state.frames.length === 0 &&
          f.state.process?.phase === 'post-interrupt' &&
          f.state.process.origin === 'event')) &&
      f.state.frames.every(
        frame =>
          (frame.goal === 62 || frame.goal === 63) &&
          frame.self.low === f.data.self.low &&
          frame.self.high === f.data.self.high &&
          frame.target.low === 0 &&
          frame.target.high === 0 &&
          frame.block === null &&
          frame.scratch === null &&
          frame.parent === null,
      ) &&
      f.notifications.length === 5,
    'actual self-only NPC62/63 operands required',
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
    'NPC knockdown self Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const h = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      saved = f.notifications[i]!,
      actual = animationApply(fidgetPeek, o.references, [h]) as OriginalNotificationWrites
    check(
      saved.currentHandle.low === h.low && saved.currentHandle.high === h.high,
      'NPC knockdown notification handle changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(saved.knownBytes).length &&
        keys.every(k => actual.knownBytes[Number(k)] === saved.knownBytes[Number(k)]),
      'NPC knockdown notification Source changed',
    )
  }
}

export function _m__p_interruptNpcCriticalGoals(_self: AuthorityOriginalSpellWorld, w: AnimationWork, priority: number, header8: number, forced: 0 | 1): number {
  const request = _self._p_npcCriticalRequest,
    { options: o } = _self._p_scope(),
    draft = w.draft.deref(),
    event = w.plan.view().inFlight
  check(
    request &&
      draft &&
      request.work === w &&
      request.draft === draft &&
      request.actor === o.target &&
      event &&
      _self._p_pcStrikeDamage?.context === request.context,
    'actual selected NPC critical arbitration required',
  )
  const { actor, read } = request,
    live = () => {
      request.validate()
      check(
        _self._p_npcCriticalRequest === request &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft,
        'NPC critical interruption expired',
      )
      const now = w.plan.view().inFlight
      check(
        now &&
          now.eventId === event.eventId &&
          now.slot === event.slot &&
          now.generation === event.generation &&
          now.allocationSerial === event.allocationSerial,
        'NPC cleanup changed its enclosing PC release',
      )
    },
    q = _self._p_defenderGoalSlots(w, actor)
  return interruptOriginalActorGoalSlots(q.handle, priority, header8, forced, {
    guard: fn => draft.guard(fn),
    legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
    slots: () => {
      live()
      return _self._p_defenderGoalSlots(w, actor).slots
    },
    interrupt: (slot, p) => {
      live()
      const current = _self._p_defenderGoalSlots(w, actor),
        actual = current.slots.find(row => row.slot === slot.slot),
        cell = w.plan.cells(actor.sourcePath).find(row => row.slot === slot.slot)
      check(
        actual &&
          cell &&
          actual.flags === slot.flags &&
          actual.goalDepth === slot.goalDepth &&
          actual.rootGoal === slot.rootGoal &&
          actual.currentGoal === slot.currentGoal,
        'actual current NPC critical arbitration member required',
      )
      const decision = decideOriginalActorGoalInterrupt(actual, p, 0, event.slot, current.headers)
      if (decision.nativeReturn === 0 || decision.action === 'keep-header8') return decision.nativeReturn
      check(decision.action === 'cancel-and-cleanup', 'NPC critical interruption needs noncurrent defining cleanup')
      if (cell.lane === 'turn') {
        const owner = _self._p_actorAnimation
        check(
          owner &&
            header8 === 0 &&
            !_self._p_pcStrikeRecipientFacing &&
            !_self._p_npcCriticalTurnInterrupt &&
            current.slots.filter(row => row.rootGoal === 53).length === 1,
          'actual sole noncurrent critical turn required',
        )
        // Keep goal53's own interpreter, word lease and event conservation.
        // The enclosing PC critical request grants only this recipient read.
        const claim = { owner, actor, draft, work: w, read, validate: live }
        _self._p_pcStrikeRecipientFacing = claim
        const grant = animationFreeze({})
        _self._p_npcCriticalTurnInterrupt = animationFreeze({
          grant,
          owner,
          actor,
          key: cell.key,
          priority: p,
          draft,
          work: w,
          validate: live,
        })
        try {
          const result = interruptAuthorityOriginalActorCriticalTurn(owner, _self, grant, draft)
          live()
          check(
            result === decision.nativeReturn && !w.plan.cells(actor.sourcePath).some(row => row.key === cell.key),
            'critical turn did not retire its actual allocation',
          )
          return result
        } finally {
          _self._p_pcStrikeRecipientFacing = null
          _self._p_npcCriticalTurnInterrupt = null
        }
      }
      if (cell.lane === 'attack') {
        const before = w.npcAttacksAfter.find(row => row.common.key === cell.key)
        check(before && before.state.process === null, 'actual quiescent NPC attack required')
        const state = interruptOriginalAttackGoalRun(before.state, w.plan.view().clockNative)
        check(state.flags === decision.flags, 'actual NPC attack interruption flags required')
        w.npcAttacksAfter = animationFreeze(
          w.npcAttacksAfter.map(row => (row === before ? animationFreeze({ ...before, state }) : row)),
        )
        for (let n = 0; n < 256; n++) {
          live()
          const row = w.npcAttacksAfter.find(row => row.common.key === cell.key)
          check(row && row.pins === before.pins, 'actual retained NPC attack allocation required')
          const result = _self._p_stepNpcAttack(w, row, draft, {
            kind: 'critical',
            token: request.token,
            read,
            validate: live,
          })
          live()
          if (result.status === 'ended') {
            check(
              !w.npcAttacksAfter.some(row => row.common.key === cell.key),
              'completed NPC attack retained its payload',
            )
            return 1
          }
          check(result.status === 'continued', 'external critical attack cleanup cannot schedule')
        }
        check(false, 'NPC critical attack cleanup exceeded its state bound')
      }
      check(cell.lane === 'fidget', 'NPC critical interruption needs the defining ' + cell.lane + ' cleanup owner')
      const before = _self._p_findFidget(w.fidgetsAfter, cell.key)
      check(
        before && before.actor.deref() === actor && before.state.process === null,
        'actual quiescent NPC fidget required',
      )
      const state = interruptOriginalFidgetGoalRun(before.state, w.plan.view().clockNative)
      check(state.flags === decision.flags, 'actual NPC fidget interruption flags required')
      w.fidgetsAfter = animationFreeze(
        w.fidgetsAfter.map(row => (row === before ? animationFreeze({ ...before, state }) : row)),
      )
      const external: NpcFidgetInterruption = animationFreeze({
        kind: request.kind,
        token: request.token,
        read,
        key: before.common.key,
        stamp: before.stamp,
        validate: live,
      })
      for (let n = 0; n < 128; n++) {
        const row = _self._p_findFidget(w.fidgetsAfter, cell.key)
        if (!row) {
          live()
          return 1
        }
        const result = _self._p_stepNpcFidget(w, row, draft, external)
        check(result.status !== 'scheduled', 'external fidget cleanup cannot schedule')
      }
      check(false, 'NPC critical fidget cleanup exceeded its state bound')
    },
  })
}

export function _m__p_requestNpcPcStrikeKnockdown(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  pcRow: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
  context: OriginalCombatContext,
  validate: () => void,
  read: AuthorityOriginalSourceAttackReadScope,
  worn: (id: string, slot: number) => AuthorityEntity | null,
): void {
  const { options: o } = _self._p_scope(),
    pc = _self._p_pcStrikeInvocation,
    damage = _self._p_pcStrikeDamage,
    actor = o.target,
    owner = _self._p_actorAnimation,
    enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  validate()
  check(
    pc &&
      pc.cell === pcRow &&
      pc.context === c &&
      pc.work === w &&
      pc.draft === draft &&
      c.frame.goal === 19 &&
      c.state.currentState === 7 &&
      damage?.context === context &&
      damage.draft === draft &&
      (context.damageFlags & 0x80) !== 0 &&
      context.attackerId === o.player.sourcePath &&
      context.targetId === actor.sourcePath,
    'actual outgoing PC critical knockdown required',
  )
  check(
    owner &&
      enrollment?.kind === 'native-impact' &&
      isOriginalNpcCombatArtContent(enrollment.content) &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      !_self._p_npcCriticalRequest,
    'actual realtime NPC knockdown owners required',
  )
  const content = enrollment.content,
    event = w.plan.view().inFlight
  check(
    event &&
      event.slot === pcRow.common.slot &&
      event.generation === pcRow.common.generation &&
      event.allocationSerial === pcRow.common.allocationSerial,
    'actual PC release event required',
  )
  const request = animationFreeze({
    kind: 'knockdown' as const,
    token: animationFreeze({}),
    work: w,
    draft,
    actor,
    read,
    context,
    validate,
  })
  _self._p_npcCriticalRequest = request
  const live = () => {
      check(
        _self._p_npcCriticalRequest === request &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft &&
          _self._p_pcStrikeInvocation === pc &&
          pc.context === c &&
          _self._p_pcStrikeDamage === damage,
        'NPC knockdown request expired',
      )
      validate()
      const now = w.plan.view().inFlight
      check(
        now &&
          now.eventId === event.eventId &&
          now.slot === event.slot &&
          now.generation === event.generation &&
          now.allocationSerial === event.allocationSerial,
        'NPC knockdown changed the enclosing PC event',
      )
    },
    same = (id: string) => {
      live()
      check(id === actor.sourcePath, 'actual NPC knockdown recipient required')
    }
  try {
    const items = new Map<string, AuthorityEntity>()
    runOriginalKnockdownWornHooks(
      {
        guard: fn => draft.guard(fn),
        objectType: id => {
          live()
          check(id === actor.sourcePath || id === o.player.sourcePath, 'actual critical worn actor required')
          return id === actor.sourcePath ? 16 : 15
        },
        worn: (id, slot) => {
          live()
          const item = worn(id, slot)
          if (item) items.set(item.sourcePath, item)
          return item?.sourcePath ?? null
        },
        itemEffect: (id, wearer, other, mask) => {
          live()
          const item = items.get(id)
          check(
            item &&
              ((wearer === actor.sourcePath && other === o.player.sourcePath && mask === 0x8000000) ||
                (wearer === o.player.sourcePath && other === actor.sourcePath && mask === 0x80000)),
            'actual ordered knockdown worn trigger required',
          )
          check(read.intField(item, 100) === 10000, 'NPC knockdown worn spell requires its original caster')
          w.combatAfter = animationFreeze({
            ..._self.sourceCombatState(draft),
            itemTriggerSourceLow: 0,
            itemTriggerSourceHigh: 0,
          })
        },
      },
      o.player.sourcePath,
      actor.sourcePath,
    )
    const q = _self._p_defenderGoalSlots(w, actor),
      interrupt = (priority: number, header8: number, forced: 0 | 1) =>
        _self._p_interruptNpcCriticalGoals(w, priority, header8, forced)
    let data: OriginalInitializedActorGoalData | null = null
    requestOriginalKnockdown(
      {
        guard: fn => draft.guard(fn),
        currentAid: id => {
          same(id)
          return read.intField(actor, 1) >>> 0
        },
        artAnimation: originalCurrentAidAnimation,
        dead: id => {
          same(id)
          return originalCritterIsDead(read.resources(actor).hitPoints)
        },
        interrupt: (id, priority) => {
          same(id)
          return interrupt(priority, 0, 0)
        },
        initialize: (id, goal) => {
          same(id)
          check(goal === 62 && !data, 'once-only original NPC62 initializer required')
          data = initializeOriginalActorGoalData(q.handle, goal)
          const h = readOriginalAttackGoalTable(goal).header
          return interrupt(h[1]!, h[2]!, 1)
        },
        register: () => {
          live()
          check(data && !w.npcKnockdownAfter, 'actual initialized exclusive NPC knockdown required')
          const word = read.intField(actor, 1) >>> 0
          for (const animation of [7, 8])
            readOriginalNpcCombatArtClip(
              content,
              (originalCurrentAidAnimationChange(word, animation).aid & ~0x7c000) >>> 0,
            )
          const key = w.plan.allocate('knockdown', actor.sourcePath)
          if (!key) return 0
          let stamp: EntityPlanningAllocationStamp | undefined
          try {
            stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
            const notifications = animationFreeze(
              Array.from({ length: 5 }, (_, i) =>
                animationApply(fidgetCapture, o.references, [
                  animationFreeze({ low: data!.knownWords[2 + i * 2]!, high: data!.knownWords[3 + i * 2]! }),
                ]),
              ),
            )
            const state = createOriginalAttackGoalRun(
                actor.sourcePath,
                createOriginalAttackRequestFrame(data),
                w.plan.view().clockNative,
                w.plan.readScratch(key).frameIntervalMs,
              ),
              row: NpcKnockdownCell = animationFreeze({
                state,
                common: w.plan.cell(key),
                actor: new WeakRef(actor),
                actorId: actor.sourcePath,
                stamp,
                data,
                notifications,
                dueNative: state.dueNative,
              })
            _self._p_assertNpcKnockdown(row, w.plan.cells())
            w.plan.schedule(key, state.dueNative)
            npcAppend(w.newNpcKnockdowns, row)
            w.npcKnockdownAfter = row
            stamp = undefined
            return 1
          } catch (error) {
            if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
            throw error
          }
        },
      },
      actor.sourcePath,
    )
    live()
  } finally {
    _self._p_npcCriticalRequest = null
  }
}

export function _m__p_npcKnockdownContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  f: NpcKnockdownCell,
  draft: ScriptTransactionDraft,
  c?: OriginalAttackGoalContext,
): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      !_self._p_animationRestore &&
      w.npcKnockdownAfter === f,
    'actual selected NPC knockdown Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertNpcKnockdown(f, w.plan.cells())
  const event = w.plan.view().inFlight
  check(
    event &&
      event.slot === f.common.slot &&
      event.generation === f.common.generation &&
      event.allocationSerial === f.common.allocationSerial,
    'actual selected NPC knockdown event required',
  )
  if (c)
    check(
      c.state.actorId === f.actorId &&
        c.frame === c.state.frames[c.depth] &&
        (c.frame.goal === 62 || c.frame.goal === 63) &&
        c.frame.self.low === f.data.self.low &&
        c.frame.self.high === f.data.self.high,
      'actual NPC62/63 callback required',
    )
}

export function _m_readNpcKnockdownWordClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number; screenOffset?: readonly [number, number] }> {
  const claim = _self._p_defenderKnockdownWord,
    inv = _self._p_npcKnockdownInvocation
  check(
    claim &&
      inv &&
      owner === _self._p_actorAnimation &&
      claim.owner === owner &&
      claim.grant === grant &&
      claim.draft === draft &&
      inv.work === claim.work &&
      inv.draft === draft &&
      inv.context &&
      inv.operation,
    'actual NPC knockdown word claim required',
  )
  claim.validate()
  check(_self._p_defenderKnockdownWord === claim, 'NPC knockdown word claim changed')
  return animationFreeze({
    actor: claim.actor,
    word: claim.word,
    ...(claim.screenOffset ? { screenOffset: claim.screenOffset } : {}),
  })
}

export function _m_acceptsNpcKnockdownWordRead(_self: AuthorityOriginalSpellWorld, 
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
    'actual NPC knockdown Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorKnockdownRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m__p_stepNpcKnockdown(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: NpcKnockdownCell, draft: ScriptTransactionDraft) {
  _self._p_npcKnockdownContext(w, f, draft)
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack!,
    actor = o.target,
    owner = _self._p_actorAnimation!,
    enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
  check(
    enrollment?.kind === 'native-impact' &&
      isOriginalNpcCombatArtContent(enrollment.content) &&
      !_self._p_npcKnockdownInvocation,
    'actual nonreentrant NPC knockdown content required',
  )
  const content = enrollment.content,
    inv = {
      work: w,
      cell: f,
      draft,
      context: null as OriginalAttackGoalContext | null,
      operation: null as 'begin' | 'advance' | 'cleanup' | null,
    }
  _self._p_npcKnockdownInvocation = inv
  let retired = false,
    reading: AuthorityOriginalSourceAttackReadScope | null = null
  const live = (c?: OriginalAttackGoalContext) => {
      check(_self._p_npcKnockdownInvocation === inv, 'NPC knockdown invocation expired')
      if (!retired) _self._p_npcKnockdownContext(w, f, draft, c)
      else
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft &&
            !w.npcKnockdownAfter &&
            !w.plan.cells().some(row => row.key === f.common.key) &&
            w.plan.view().inFlight === null,
          'actual NPC knockdown retirement required',
        )
    },
    same = (id: string | null) => {
      live()
      check(id === f.actorId, 'actual NPC knockdown actor required')
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original NPC knockdown: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_KNOCKDOWN',
          operation: name,
        })
      },
    withRead = <T>(fn: (read: AuthorityOriginalSourceAttackReadScope) => T): T => {
      live()
      if (reading) return fn(reading)
      return withAuthorityOriginalSourceAttackInputs(
        pair.inputs,
        draft,
        read => {
          check(read.target() === actor, 'actual NPC knockdown Source target required')
          reading = read
          try {
            return fn(read)
          } finally {
            reading = null
          }
        },
        actor,
      )
    },
    current = () => withRead(read => read.intField(actor, 1) >>> 0),
    validate = (c: OriginalAttackGoalContext) => {
      inv.context = c
      live(c)
    },
    field = (id: string | null, key: number) => {
      same(id)
      return withRead(read => read.intField(actor, key))
    },
    write = (c: OriginalAttackGoalContext, word: number, offset?: readonly [number, number]) => {
      validate(c)
      check(inv.operation && !_self._p_defenderKnockdownWord, 'actual unreserved NPC knockdown writer required')
      const operation = inv.operation,
        callback = readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback
      check(
        operation === 'cleanup'
          ? c.frame.goal === 63 &&
              ['pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(c.state.process?.phase ?? '')
          : c.state.process?.phase === 'callback' &&
              (operation === 'advance' ? callback === 0x42cc80 : callback === 0x42e4b0 || callback === 0x42e590),
        'actual original NPC knockdown write phase required',
      )
      withRead(read => {
        const before = read.intField(actor, 1) >>> 0,
          expected =
            operation === 'cleanup'
              ? originalAttackStandingWord(before, (read.intField(actor, 0xda) & 1) !== 0 ? 5 : 0)
              : operation === 'begin'
                ? (originalCurrentAidAnimationChange(before, c.frame.goal === 62 ? 7 : 8).aid & ~0x7c000) >>> 0
                : ((before & ~0x7c000) | ((((before >>> 14) & 31) + 1) << 14)) >>> 0
        check(word === (offset ? before : expected), 'NPC knockdown word differs from original transformation')
        const clip = readOriginalNpcCombatArtClip(content, word),
          delta = clip.motions[(word >>> 11) & 7]?.[(word >>> 14) & 31]
        check(delta && delta[0] === 0 && delta[1] === 0, 'NPC knockdown motion needs its physical offset owner')
        if (offset)
          check(
            operation === 'cleanup' &&
              offset[0] === 0 &&
              offset[1] === 0 &&
              (read.intField(actor, 0x13) & 0x200009) === 0 &&
              (read.intField(actor, 0x14) & 2) === 0,
            'actual centered NPC GetUp cleanup required',
          )
        const grant = animationFreeze({})
        _self._p_defenderKnockdownWord = animationFreeze({
          grant,
          owner,
          actor,
          word,
          ...(offset ? { screenOffset: offset } : {}),
          draft,
          read,
          work: w,
          validate: () => live(c),
        })
        try {
          stageAuthorityOriginalActorKnockdown(owner, _self, grant, draft)
        } finally {
          _self._p_defenderKnockdownWord = null
        }
      })
    },
    animation = (c: OriginalAttackGoalContext, operation: 'begin' | 'advance' | 'conscious') => {
      validate(c)
      inv.operation = operation === 'conscious' ? null : operation
      const host: OriginalKnockdownAnimationHost = {
        guard: fn => draft.guard(fn),
        assertion: missing('native assertion'),
        debugBreak: missing('native debug break'),
        nullAnimationWarning: missing('NULL animation'),
        currentAid: id => {
          same(id)
          return current()
        },
        setAnimation: (aid, number) => {
          check(aid === current(), 'actual current NPC knockdown word required')
          const result = originalCurrentAidAnimationChange(aid, number)
          check(!result.rangeExceeded, 'NPC knockdown animation range exceeded')
          return result.aid
        },
        setFrame: (aid, frame) => {
          check(frame === 0, 'actual frame0 required')
          return (aid & ~0x7c000) >>> 0
        },
        setCurrentAid: (id, aid) => {
          same(id)
          write(c, aid)
        },
        setFrameAid: aid => {
          check(aid === current(), 'actual installed NPC frame48 required')
          c.frame.animationAid = aid
        },
        clip: aid => {
          const clip = readOriginalNpcCombatArtClip(content, aid)
          return animationFreeze({
            framesPerSecond: clip.rawFps,
            frameCount: clip.framesPerRotation,
            actionFrame: clip.actionFrame,
          })
        },
        failedClip: missing('captured ART lookup'),
        setFrameInterval: ms => {
          validate(c)
          c.state.frameIntervalMs = ms
        },
        slotFlags: () => c.state.flags,
        setSlotFlags: flags => {
          validate(c)
          c.state.flags = flags
        },
        canAct: id => {
          same(id)
          return withRead(read => {
            const r = read.resources(actor)
            return (
              originalCritterCanAct(actor, {
                guard: fn => draft.guard(fn),
                objectFlags: () => read.intField(actor, 0x13),
                objectType: () => 16,
                critterFlags: () => read.intField(actor, 0xda),
                spellFlags: () => read.intField(actor, 0x14),
                currentHp: () => r.hitPoints,
                currentFatigue: () => r.fatiguePoints,
              }) !== 0
            )
          })
        },
        unconscious: id => {
          same(id)
          return withRead(read =>
            originalCritterIsUnconscious(actor, {
              guard: fn => draft.guard(fn),
              objectType: () => 16,
              critterFlags: () => read.intField(actor, 0xda),
              currentFatigue: () => read.resources(actor).fatiguePoints,
            }),
          )
        },
        turnBased: () => {
          live()
          check(o.realtime === true && !_self._p_attackActionAccounting.active, 'actual realtime NPC recovery required')
          return false
        },
        activeTurnActor: missing('turn actor'),
        debitAction: missing('turn AP5'),
        spellFlags: id => field(id, 0x14),
        objectType: id => field(id, 0x14f),
        critterFlags: id => field(id, 0xda),
        critterFlags2: id => field(id, 0xdb),
        artAnimation: originalCurrentAidAnimation,
        artFrame: aid => (aid >>> 14) & 31,
        lastFrameQuery: aid => {
          check(aid === current() && [2, 13].includes(aid >>> 28), 'actual last NPC frame query required')
        },
        incrementCurrentAid: id => {
          same(id)
          write(c, ((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0)
        },
      }
      try {
        return operation === 'conscious'
          ? originalKnockdownConscious(host, f.actorId)
          : operation === 'advance'
            ? updateOriginalKnockdownAnimation(host, f.actorId)
            : c.frame.goal === 62
              ? beginOriginalKnockdownAnimation(host, f.actorId)
              : beginOriginalGetUpAnimation(host, f.actorId)
      } finally {
        inv.operation = null
      }
    },
    cleanup = (c: OriginalAttackGoalContext) => {
      validate(c)
      check(c.frame.goal === 63, 'actual NPC GetUp cleanup required')
      inv.operation = 'cleanup'
      try {
        return originalAttackCleanup({
          guard: fn => draft.guard(fn),
          processingMode: () => _self._p_attackProcessingGate.value,
          legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          sourceId: () => f.actorId,
          slotFlags: () => c.state.flags,
          intField: field,
          concealed: id => ((field(id, 0xda) & 1) !== 0 ? 1 : 0),
          setCurrentAid: (id, aid) => {
            same(id)
            write(c, aid)
          },
          setScreenOffset: (id, x, y) => {
            same(id)
            write(c, current(), animationFreeze([x, y]) as readonly [number, number])
          },
          sendLegacyUpdate: missing('cleanup legacy update'),
          assertionFailed: missing('cleanup assertion'),
        })
      } finally {
        inv.operation = null
      }
    },
    scratch = (c: OriginalAttackGoalContext, control?: number) => {
      validate(c)
      const old = w.plan.readScratch(f.common.key),
        path = { ...old.path }
      if (control === undefined || (control & 0x01000000) === 0) path.maximumSteps = 0
      if (control !== undefined && (control & 0x02000000) !== 0) path.flags = 1
      w.plan.stageKnockdownScratch(f.common.key, animationFreeze({ ...old, path: animationFreeze(path) }))
    }
  const host: OriginalAttackGoalHost = {
    guard: fn => draft.guard(fn),
    validateActor: same,
    validate,
    recover: c => {
      validate(c)
      return 1
    },
    beginKnockdown: c => animation(c, 'begin'),
    beginGetUp: c => animation(c, 'begin'),
    updateKnockdownAnimation: c => animation(c, 'advance'),
    knockdownConscious: c => animation(c, 'conscious'),
    debitGetUp: (c, cost) => {
      validate(c)
      check(
        cost === 4 && o.realtime === true && !_self._p_impactPcPolicy.localTurnActorEnabled,
        'actual inactive NPC realtime AP accounting required',
      )
      return 1
    },
    cleanupRoot: cleanup,
    targetValid: missing('target'),
    continuation: missing('continuation'),
    needsGetUp: missing('needsGetUp'),
    concealed: missing('concealed'),
    inAttackRange: missing('range'),
    nearTarget: missing('near target'),
    atTargetLocation: missing('target location'),
    pathPause: missing('path pause'),
    readPathFlags: missing('path flags'),
    planLocation: missing('plan location'),
    selectPathTurn: missing('path turn'),
    turnUpdate: missing('turn update'),
    cleanupTurn: missing('turn cleanup'),
    updateLocationPath: missing('path update'),
    planApproach: missing('approach'),
    approachSound: missing('approach sound'),
    usesRangedWeapon: missing('ranged'),
    updateApproachTarget: missing('approach target'),
    updateMoveTarget: missing('move target'),
    nextTileInterrupt: missing('next tile'),
    moveUpdate: missing('move update'),
    sceneryContext: missing('scenery'),
    classifyBlocker: missing('blocker'),
    blockerInteractable: missing('blocker interaction'),
    moveBegin: missing('move begin'),
    debitMotion: missing('motion debit'),
    interactionAllowed: missing('interaction'),
    cleanupMotion: missing('motion cleanup'),
    legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
    randomDelayMs: missing('random delay'),
    updateAttack: missing('attack update'),
    faceTarget: missing('facing'),
    selectAttack: missing('selection'),
    beginAttack: missing('attack begin'),
    release: missing('release'),
    rangedTail: missing('ranged tail'),
    standing: missing('standing'),
    finish: missing('finish'),
    repeatAttack: missing('repeat'),
    resetPathOnPop: (c, control) => scratch(c, control),
    resetPathOnTerminate: c => scratch(c),
    goalAdded: c => {
      validate(c)
      check(
        readOriginalAttackGoalTable(c.frame.goal).header[4] === 0,
        'actual zero NPC knockdown contribution required',
      )
    },
    goalRemoved: c => {
      validate(c)
      check(
        readOriginalAttackGoalTable(c.frame.goal).header[4] === 0,
        'actual zero NPC knockdown contribution removal required',
      )
    },
    rawInterruptMode: id => {
      same(id)
      return _self._p_attackProcessingGate.value
    },
    cancelAnimationEvents: id => {
      same(id)
      w.plan.cancelEvents(f.common.key)
    },
    freeSlot: same,
    afterInterrupt: id => {
      same(id)
      check(
        !retired && inv.context?.state.active === false && inv.context?.state.process?.phase === 'post-interrupt',
        'actual NPC GetUp retirement required',
      )
      w.plan.finishEvent(f.common.key)
      w.plan.release(f.common.key)
      w.npcKnockdownAfter = null
      retired = true
      live()
      withRead(read => _self._p_afterNpcAnimationInterrupt(w, actor, read, draft, () => live(), missing))
    },
    budgetInterrupt: missing('callback budget'),
  }
  try {
    const process = f.state.process,
      result = stepOriginalAttackGoalRun(
        f.state,
        process?.animationMs ?? w.plan.view().clockNative,
        process?.scheduleBase ?? 'current',
        host,
      )
    if (result.status === 'ended')
      check(
        retired && !result.state.active && result.state.frames.length === 0 && result.state.process === null,
        'actual completed NPC recovery retirement required',
      )
    else {
      check(!retired, 'retired NPC recovery cannot continue')
      const scratch = w.plan.readScratch(f.common.key)
      if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
        w.plan.stageKnockdownScratch(
          f.common.key,
          animationFreeze({ ...scratch, frameIntervalMs: result.state.frameIntervalMs }),
        )
      const next: NpcKnockdownCell = animationFreeze({ ...f, state: result.state })
      _self._p_assertNpcKnockdown(next, w.plan.cells())
      w.npcKnockdownAfter = next
      if (result.status === 'scheduled') {
        w.plan.schedule(f.common.key, result.state.dueNative)
        w.plan.finishEvent(f.common.key)
      }
    }
    return result
  } finally {
    _self._p_defenderKnockdownWord = null
    _self._p_npcKnockdownInvocation = null
  }
}

export function _m__p_releaseNpcKnockdowns(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published: boolean): void {
  const candidates = published
      ? [...(w.npcKnockdownBefore ? [w.npcKnockdownBefore] : []), ...w.newNpcKnockdowns]
      : w.newNpcKnockdowns,
    seen = new Set<EntityPlanningAllocationStamp>()
  for (const row of candidates)
    if (!seen.has(row.stamp) && (!published || row.stamp !== w.npcKnockdownAfter?.stamp)) {
      seen.add(row.stamp)
      _self._p_disposeActorPlanningAllocation(row)
    }
  w.newNpcKnockdowns.length = 0
}
