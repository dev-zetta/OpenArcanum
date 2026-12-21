import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readSourceDefenderArmor,
  type AuthoritySourceDefenderReadScope,
} from '../AuthoritySourceDefenderInputs'
// SPDX-License-Identifier: GPL-3.0-or-later
import type CharacterProgression from '../CharacterProgression'
import {
  readAuthorityResourceSourcePcDamageBonus,
} from '../AuthorityResources'
import {
  readOriginalPcAttackArt,
} from '../OriginalPcMotionContent'
import {
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  originalAttackTargetAlive,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackFinish,
  originalAttackAutoRepeat,
  selectOriginalAttackAid,
} from '../../combat/OriginalAttackCallbacks'
import {
  canContinueOriginalAttack,
} from '../../combat/OriginalAttackContinuation'
import {
  readOriginalSpellActorState,
  readOriginalSourceActorState,
} from '../OriginalSpellActorState'
import {
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  type AuthorityNativeNpcDamageApplication,
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import {
  foldOriginalResourceEffects,
} from '../../../shared/character/OriginalCritterResources'
import {
  requestOriginalFidget,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  disposeOriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
} from '../../combat/OriginalAttackAnimation'
import {
  originalAttackMoveFrameInterval,
} from '../../combat/OriginalAttackMoveTiming'
import {
  originalAttackNextTileInterrupt,
  type OriginalAttackNextTileHost,
} from '../../combat/OriginalAttackNextTile'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
} from '../../combat/OriginalSourceCombatSkill'
import {
  performOriginalDodge,
} from '../../combat/OriginalCombatSkill'
import {
  selectOriginalActorAnimation,
} from '../../combat/OriginalActorAnimationSelection'
import {
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../../combat/OriginalArmorClass'
import {
  readAuthorityResourceSourceSpecialFold,
} from '../AuthorityResources'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  originalWeaponDamageRange,
} from '../../combat/OriginalWeaponDamage'
import {
  startOriginalAttackWeaponEyeCandy,
} from '../../combat/OriginalAttackWeaponEffects'
import {
  originalActorSceneryArtRotation,
} from '../OriginalActorScenery'
import {
  originalAttackNextCritterFrame,
  originalAttackCleanupMovement,
  originalAttackContinueMovement,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
  originalCurrentAidSize,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackFaceTarget,
} from '../../combat/OriginalAttackFaceTarget'
import {
  originalAttackCleanup,
} from '../../combat/OriginalAttackCleanup'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from '../AuthorityOriginalNpcPlanningImage'
import {
  originalMoveTarget,
} from '../../combat/OriginalMoveNearPath'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
  originalAttackApproachSound,
  originalAttackUsesRangedWeapon,
} from '../../combat/OriginalAttackApproach'
import {
  originalAttackPlanApproach,
} from '../../combat/OriginalAttackPath'
import {
  initializeOriginalAttackPath,
} from '../../combat/OriginalAttackPathInitialization'
import {
  originalAttackProbePath,
} from '../../combat/OriginalAttackProbePath'
import {
  originalActorCollisionFlags,
} from '../OriginalActorCollision'
import type {
  AuthorityServer,
} from '../AuthorityServer'

import {
  traceAuthorityOriginalDefenderAttackRay,
} from '../AuthorityEditorSpellAdmissionWorld'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
} from '../OriginalAnimationScheduler'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  readOriginalAttackReleaseScope,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import {
  hasAuthorityOriginalPcMotionDraft,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcArmorClass,
  readAuthorityResourceSourceCombatSkillTerms,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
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
  animationReferenceResolve,
  animationWeakGet,
  check,
  npcAppend,
  type AnimationWork,
  type AuthorityOriginalDefenderRayScene,
  type PcActionCell,
  type PcAttackCancellation,
} from './support'
import {
  attackPositionInvalidate,
  impactReferenceRow,
  pcCombatModeStatus,
  pcStrikeServices,
  sourcePcPathParameters,
  sourcePcUnarmedAttackParameters,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_executePcStrike(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
  external: PcAttackCancellation | undefined,
  targetRead: AuthoritySourceDefenderReadScope | null,
) {
  const { options: o, owned } = _self._p_scope(),
    source = o.player,
    sourceId = source.sourcePath,
    content = _self._p_pcMotionContent
  check(!_self._p_pcStrikeInvocation && row.kind === 'attack' && content, 'actual nonreentrant PC strike required')
  const inv = {
    token: animationFreeze({}),
    work: w,
    cell: row,
    draft,
    context: null as OriginalAttackGoalContext | null,
    targetRead,
    operation: null as 'facing' | 'select' | 'begin' | 'advance' | 'standing' | 'cleanup' | null,
    ...(external ? { external } : {}),
  }
  _self._p_pcStrikeInvocation = inv
  let retired = false,
    externalFreed = false,
    pins = row.pins
  const readInputs = () => _self._p_sourcePcMeleeParameters(source, draft)
  let attackInputs: ReturnType<typeof readInputs> | undefined
  const live = () => {
      check(_self._p_pcStrikeInvocation === inv, 'PC strike invocation expired')
      if (!retired) {
        _self._p_assertPcStrikeExecution(source, draft)
        return
      }
      check(
        _self._p_animationWork === w &&
          w.draft.deref() === draft &&
          w.phase === 'preparing' &&
          !w.pcActionsAfter.includes(row) &&
          !w.plan.cells().some(cell => cell.key === row.common.key) &&
          w.plan.view().inFlight === null &&
          row.state.process?.phase === 'post-interrupt',
        'actual same-invocation retired PC strike required',
      )
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
      for (const pin of row.pins) {
        const actor = pin.actor.deref()
        check(
          actor && animationApply(animationReferenceResolve, o.references, [pin.handle])?.entity === actor,
          'retired PC strike operand Reference changed',
        )
        assertManagerPlanningAllocation(
          o.manager,
          (
            animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [pin.stamp]) as
              | { stamp: EntityPlanningAllocationStamp }
              | undefined
          )?.stamp ?? pin.stamp,
          actor as unknown as Entity,
          o.manager.entities,
        )
      }
    },
    missing =
      (operation: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original Source PC attack: ' + operation + ' requires its defining owner'), {
          code: 'UNSUPPORTED_SOURCE_PC_ATTACK',
          operation,
          actorId: sourceId,
          goal: inv.context?.frame.goal ?? row.state.frames.at(-1)?.goal,
          row: inv.context?.state.currentState ?? row.state.currentState,
        })
      },
    validate = (c: OriginalAttackGoalContext) => {
      live()
      const phase = c.state.process?.phase,
        depth =
          phase === 'forward-cleanup' || phase === 'reverse-cleanup'
            ? c.state.process!.cleanupIndex
            : c.state.frames.length - 1
      check(
        c.state.actorId === sourceId &&
          c.frame === c.state.frames[c.depth] &&
          c.depth === depth &&
          c.frame.self.low === row.data.self.low &&
          c.frame.self.high === row.data.self.high,
        'actual PC strike numeric context required',
      )
      inv.context = c
    },
    target =
      row.pins
        .find(pin => pin.handle.low === row.data.knownWords[4] && pin.handle.high === row.data.knownWords[5])
        ?.actor.deref() ?? null,
    entity = (id: string | null) => {
      live()
      check(
        id !== null && (id === sourceId || (target && id === target.sourcePath)),
        'actual PC strike operand required',
      )
      return id === sourceId ? source : target!
    },
    field = (id: string | null, key: number): number => {
      if (id !== null && id !== sourceId && id !== target?.sourcePath) {
        const current = inputs()
        check(current.weapon && current.weaponId === id, 'actual PC strike weapon required')
        if (key === 0x14f) return 5
        if (key === 0x70) return current.weapon.integers.WEAPON_FLAGS
        return missing('weapon field ' + key)()
      }
      const actor = entity(id)
      if (actor !== source) {
        check(targetRead?.actor() === actor, 'actual selected PC defender field scope required')
        return targetRead.intField(actor, key)
      }
      const state = readOriginalSpellActorState(o.resources, actor, draft),
        words = _self.sourceActorWords(o.resources, actor, draft)
      if (key === 1) return peekAuthorityOriginalCurrentAid(owned.aid, actor, draft)
      if (key === 0x13) return state.objectFlags
      if (key === 0x14f) return state.type
      if (key === 0x14) return words.spellFlags
      if (key === 0xda) return words.critterFlags
      if (key === 0xdb) return words.critterFlags2
      return missing('field ' + key.toString(16))()
    },
    location = (id: string | null) => {
      const actor = entity(id)
      if (actor === source) return readOriginalSpellActorState(o.resources, actor, draft).location
      check(targetRead?.actor() === actor, 'actual selected PC defender location scope required')
      return targetRead.location(actor)
    },
    inputs = () => {
      live()
      return (attackInputs ??= readInputs())
    },
    equipped = (id: string | null, slot: number) => {
      check(entity(id) === source && slot >= 1000 && slot <= 1008, 'actual PC worn-slot query required')
      return slot === 1004 ? inputs().weaponId : null
    },
    weaponRange = (weapon: string | null, id: string | null) => {
      const current = inputs()
      check(entity(id) === source && weapon === current.weaponId, 'actual PC melee range query required')
      return current.range
    },
    active = () =>
      originalCritterCanAct(source, {
        guard: body => draft.guard(body),
        objectFlags: () => field(sourceId, 0x13),
        objectType: () => field(sourceId, 0x14f),
        critterFlags: () => field(sourceId, 0xda),
        spellFlags: () => field(sourceId, 0x14),
        currentHp: () => readAuthorityResourceActor(o.resources, source, draft).hitPoints,
        currentFatigue: () => readAuthorityResourceActor(o.resources, source, draft).fatiguePoints,
      }),
    trace = (c: OriginalAttackGoalContext, id: string | null, at: Readonly<{ low: number; high: number }>) => {
      validate(c)
      check(
        id === sourceId &&
          target &&
          targetRead?.actor() === target &&
          !_self._p_defenderRay &&
          o.admission instanceof AuthorityEditorSpellAdmissionWorld &&
          w.pcStrikePresentation.length === 0,
        'actual committed PC ray operands required',
      )
      const actual = location(target.sourcePath)
      check(actual.low === at.low && actual.high === at.high, 'PC ray target location changed')
      for (const actor of [source, target]) {
        const p = location(actor.sourcePath)
        check(
          p.low === actor.base.location.y && p.high === actor.base.location.x,
          'PC ray Source and physical location differ',
        )
      }
      const services = w.pcStrikeServices
      check(services, 'actual PC ray Ground required')
      services.review()
      const grant = animationFreeze({}),
        scene: AuthorityOriginalDefenderRayScene = animationFreeze({
          actor: source,
          target,
          ground: services.ground,
          references: o.references,
          mapId: o.map.id!,
          targetLocation: animationFreeze({ ...actual }),
        })
      _self._p_defenderRay = animationFreeze({ grant, draft, scene, validate: () => validate(c) })
      try {
        const result = traceAuthorityOriginalDefenderAttackRay(o.admission, _self, grant, draft),
          blocker = result.blocker
        if (!blocker) return animationFreeze({ value: result.cost, objectId: null })
        const member = animationApply(impactReferenceRow, o.references, [blocker.handle]) as ReturnType<
          AuthorityRuntimeReferences['allocationRow']
        >
        check(member?.row.active && member.row.key === blocker.key, 'PC ray blocker Reference changed')
        return animationFreeze({ value: result.cost, objectId: member.actor?.sourcePath ?? blocker.key })
      } finally {
        _self._p_defenderRay = null
      }
    },
    word = (aid: number) => {
      check(Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff, 'actual PC ART word required')
      return aid
    },
    clip = (aid: number) => readOriginalPcAttackArt(content, word(aid)),
    install = (id: string | null, aid: number) => {
      check(entity(id) === source, 'actual PC strike writer required')
      if ((field(id, 0x13) & 1) === 0) _self._p_stagePcStrikeWord(word(aid), draft)
    },
    body = (c: OriginalAttackGoalContext, phase: 'begin' | 'advance' | 'standing') => {
      validate(c)
      check(
        c.frame.goal === 19 &&
          readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback ===
            (phase === 'begin' ? 0x432700 : phase === 'standing' ? 0x42bd40 : 0x432990),
        'actual PC attack body callback required',
      )
      inv.operation = phase
      try {
        if (phase === 'standing') {
          const argument = readOriginalAttackGoalTable(19).rows[c.state.currentState]!.argument
          check(argument === 0, 'actual PC standing row argument required')
          return selectOriginalActorAnimation({
            guard: fn => draft.guard(fn),
            sourceId: () => sourceId,
            animationArgument: () => argument,
            currentAid: id => {
              check(entity(id) === source, 'actual PC standing source required')
              return field(id, 1)
            },
            setArtAnimation: (aid, animation) => {
              check(animation === argument, 'actual PC standing selector required')
              const result = originalCurrentAidAnimationChange(word(aid), animation)
              check(!result.rangeExceeded, 'PC standing ART range diagnostics require their owner')
              return ((result.aid & ~15) | 1) >>> 0
            },
            setArtFrame: (aid, frame) => {
              check(frame === 0, 'actual PC standing zero frame required')
              return (word(aid) & ~0x7c000) >>> 0
            },
            artExists: aid => {
              readOriginalPcCombatStandArt(content, word(aid))
              return 0
            },
            installAid: install,
            writeFrameAnimationAid: aid => {
              validate(c)
              c.frame.animationAid = word(aid)
            },
            artInfo: aid => {
              const clip = readOriginalPcCombatStandArt(content, word(aid))
              return { status: 0, fps: clip.rawFps }
            },
            setFrameIntervalMs: value => {
              validate(c)
              check(
                Number.isInteger(value) && value >= 0 && value <= 0x7fffffff,
                'actual PC standing frame interval required',
              )
              c.state.frameIntervalMs = value
            },
            reportArtFailure: missing('42BD40 ART metadata'),
            assertionFailed: missing('42BD40 assertion'),
            debugBreak: missing('42BD40 debug break'),
          })
        }
        const setInterval = (value: number) => {
            validate(c)
            check(Number.isInteger(value) && value >= 0 && value <= 0x7fffffff, 'actual PC attack interval required')
            c.state.frameIntervalMs = value
          },
          same = (id: string | null) => check(entity(id) === source, 'actual PC attack source required'),
          setFrame = (aid: number, frame: number) => {
            word(aid)
            check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'actual PC attack frame required')
            return ((aid & ~0x7c000) | (frame << 14)) >>> 0
          },
          common = {
            guard: <T>(fn: () => T) => draft.guard(fn),
            sourceId: () => sourceId,
            frameTargetId: () => target?.sourcePath ?? null,
            intField: field,
            artInfo: (aid: number) => {
              const art = clip(aid)
              return { status: 0, fps: art.rawFps, frameCount: art.framesPerRotation, actionFrame: art.actionFrame }
            },
            frameIntervalMs: () => c.state.frameIntervalMs,
            setFrameIntervalMs: setInterval,
            adjustTiming: (id: string | null, mode: 0 | 1) => {
              same(id)
              check(mode === (phase === 'begin' ? 0 : 1), 'actual PC attack timing mode required')
              setInterval(
                originalAttackMoveFrameInterval({
                  guard: fn => draft.guard(fn),
                  clipFramesPerSecond: aid => clip(aid).rawFps,
                  artType: aid => word(aid) >>> 28,
                  actorSpellFlags: () => field(sourceId, 0x14),
                  bodyType: aid => (word(aid) >>> 24) & 7,
                  animation: originalCurrentAidAnimation,
                  creatureType: aid => word(aid) & 15,
                  effectiveSpeed: () => inputs().speed,
                  currentAid: () => field(sourceId, 1),
                }),
              )
            },
            equippedWeapon: equipped,
            weaponSpeed: (weapon: string | null, id: string | null) => {
              same(id)
              const current = inputs()
              check(weapon === current.weaponId, 'actual PC timing weapon required')
              return current.weaponSpeed
            },
            slotFlags: () => c.state.flags,
            setSlotFlags: (flags: number) => {
              validate(c)
              check(Number.isInteger(flags) && flags >= 0 && flags <= 0xffffffff, 'actual PC attack flags required')
              c.state.flags = flags
            },
            installAid: install,
            setArtFrame: setFrame,
            reportArtFailure: missing('ART metadata failure'),
            assertion: missing('native assertion'),
            debugBreak: missing('native debug break'),
          }
        if (phase === 'advance')
          return updateOriginalAttackAnimation({
            ...common,
            artFrame: aid => (word(aid) >>> 14) & 31,
            finishArt: aid => word(aid) >>> 28,
            combatMode: () => {
              inputs()
              return 0
            },
            artWeapon: aid => word(aid) & 15,
            weaponAmmoType: missing('repeat ammunition type'),
            ammoQuantity: missing('repeat ammunition count'),
            repeatAdmission: missing('repeat admission'),
            setArtRotation: withOriginalCritterAidRotation,
            rotationTo: (id, to) => {
              same(id)
              return originalSpellRotationBetween(location(id), location(to))
            },
            advanceArtFrame: id => {
              same(id)
              const before = field(id, 1),
                next = originalAttackNextCritterFrame(before, clip(before).framesPerRotation)
              if (next !== before) install(id, next)
            },
          })
        return beginOriginalAttackAnimation({
          ...common,
          animationArgument: () => {
            check(c.frame.animationAid !== undefined, 'actual PC frame48 required')
            return c.frame.animationAid
          },
          attackCost: (id, to) => {
            same(id)
            entity(to)
            return inputs().actionCost
          },
          debitActionPoints: (id, cost) => {
            same(id)
            check(cost === inputs().actionCost, 'actual PC attack cost required')
            return 1
          },
          resetGoalState: missing('44E2C0 goal reset'),
          has40D9F0: id => {
            same(id)
            check(_self.sourceCombatState(draft).nativeLocalPc === null, 'actual headless PC policy required')
            return 0
          },
          stage43D280: missing('43D280 NoBlock writer'),
          random: (min, max) => {
            validate(c)
            check(
              draft.randomProfile() === 'original-lcg15-v1' && min === 1 && max === 4,
              'actual PC voice RNG required',
            )
            return draft.random(min, max)
          },
          voice: (id, kind) => {
            same(id)
            return lookupOriginalActorSound(
              {
                guard: fn => draft.guard(fn),
                objectType: () => 15,
                currentPc: () => {
                  check(
                    _self.sourceCombatState(draft).nativeLocalPc === null,
                    'actual headless PC sound policy required',
                  )
                  return null
                },
                objectFlags: missing('PC local sound flags'),
                soundEffect: missing('PC sound effect'),
              },
              id!,
              kind,
            )
          },
          playVoice: (sound, enabled, id) => {
            same(id)
            const services = w.pcStrikeServices
            check(
              sound === 0xffffffff && enabled === 1 && services?.soundPresentation === 'server-muted-v1',
              'actual muted PC voice policy required',
            )
            services.review()
            return -1
          },
          notify4CBD40: (id, to) => {
            same(id)
            entity(to)
            notifyOriginalAttackEquipment(id, to, {
              guard: fn => draft.guard(fn),
              objectType: () => 15,
              setTriggerSource: who => {
                same(who)
                w.combatAfter = animationFreeze({
                  ...w.combatAfter,
                  itemTriggerSourceLow: row.data.self.low,
                  itemTriggerSourceHigh: row.data.self.high,
                })
              },
              equippedItem: equipped,
              notifyItem: id => {
                check(id === inputs().weaponId, 'actual script-free dagger notification required')
                return 1
              },
            })
          },
          stage4377C0: (first, id, obj, last) => {
            same(id)
            same(obj)
            check(first === null && last === 0, 'actual PC weapon eye-candy operands required')
            startOriginalAttackWeaponEyeCandy(id, obj, last, {
              guard: fn => draft.guard(fn),
              objectType: () => 15,
              equippedWeapon: equipped,
              basicPrototype: weapon => {
                const facts = inputs().weapon
                check(
                  facts && weapon === facts.objectId && facts.prototypeId === 6049,
                  'actual mundane dagger effect prototype required',
                )
                return facts.prototypeId - 20
              },
              currentAid: who => field(who, 1),
              artRotation: aid => (aid >>> 11) & 7,
              effect: (who, index, _rotation, component) => {
                same(who)
                check(index === 0 && component === 0, 'actual empty dagger effect entry required')
                return 0
              },
              assertion: missing('weapon eye-candy assertion'),
            })
          },
        })
      } finally {
        inv.operation = null
      }
    }
  const rangedTail = (c: OriginalAttackGoalContext) => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42a930,
        'actual PC ranged-tail query required',
      )
      return originalAttackIsRanged({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        assertionFailed: missing('42A930 assertion'),
        intField: field,
        selectedCombatWeapon: id => equipped(id, 1004),
        weaponRange,
      })
    },
    repeatAttack = (c: OriginalAttackGoalContext) => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x429760,
        'actual PC repeat query required',
      )
      return originalAttackAutoRepeat({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        targetId: () => target?.sourcePath ?? null,
        assertionFailed: missing('429760 assertion'),
        combatMode: id => Number((field(id, 0xda) & 0x40000) !== 0),
        isPc: id => Number(entity(id) === source),
        autoAttack: id => {
          check(
            entity(id) === source && _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1',
            'actual client-commanded PC attack policy required',
          )
          return Number(_self._p_impactPcPolicy.autoAttack)
        },
        intField: field,
        isDead: id =>
          Number(originalCritterIsDead(readAuthorityResourceActor(o.resources, entity(id), draft).hitPoints)),
        isBusted: missing('PC repeat destroyed target'),
        slotFlags: () => c.state.flags,
        turnBased: () => {
          inputs()
          return 0
        },
        setPathWordCE0: missing('PC automatic repeat path'),
        setSlotFlags: missing('PC automatic repeat flags'),
      })
    },
    cleanupRoot = (c: OriginalAttackGoalContext) => {
      validate(c)
      check(
        ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(
          c.state.process?.phase ?? '',
        ) && readOriginalAttackGoalTable(c.frame.goal).rows[14]?.callback === 0x42b090,
        'actual PC root cleanup required',
      )
      inv.operation = 'cleanup'
      try {
        return originalAttackCleanup({
          guard: fn => draft.guard(fn),
          processingMode: () => {
            validate(c)
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
              'actual PC cleanup processing gate required',
            )
            return _self._p_attackProcessingGate.value
          },
          legacyNetworkFlags: () => {
            validate(c)
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          sourceId: () => sourceId,
          slotFlags: () => c.state.flags,
          intField: field,
          concealed: id => ((field(id, 0xda) & 1) !== 0 ? 1 : 0),
          setCurrentAid: (id, aid) => install(id, ((aid & ~15) | ((field(id, 0xda) >>> 18) & 1)) >>> 0),
          setScreenOffset: (id, x, y) => {
            check(entity(id) === source && x === 0 && y === 0, 'actual PC cleanup centered offset required')
            if (field(id, 0x13) & 1) return
            check(
              (field(id, 0x13) & 0x200008) === 0 &&
                (field(id, 0x14) & 2) === 0 &&
                w.pcStrikePresentation.at(-1)?.cleanup,
              'PC cleanup position hooks require their defining owner',
            )
            animationApply(attackPositionInvalidate, o.overlayLights, [source, draft])
          },
          sendLegacyUpdate: missing('PC cleanup legacy packet'),
          assertionFailed: missing('42B090 assertion'),
        })
      } finally {
        inv.operation = null
      }
    }
  const rawInterruptMode = (id: string) => {
      live()
      check(
        id === sourceId && o.realtime === true && !_self._p_animationRestore,
        'actual realtime PC attack cleanup mode required',
      )
      return 0
    },
    cancelEvents = (id: string) => {
      live()
      check(
        id === sourceId && row.state.process?.phase === 'cancel-events',
        'actual selected PC attack event cancellation required',
      )
      w.plan.cancelEvents(row.common.key)
    },
    freeSlot = (id: string) => {
      live()
      //4294A0 false terminates before approach/strike and retains root18
      //through both cleanup passes. Its zero contribution may then retire.
      const rejectedRoot = row.state.frames.length === 1 && row.state.frames[0]!.goal === 18
      const shieldDeath =
        !_self._p_sourceAttack &&
        row.state.process?.origin === 'event' &&
        readAuthorityResourceActor(o.resources, source, draft).life === 'dead'
      check(
        id === sourceId &&
          row.state.process?.phase === 'finish' &&
          row.data.knownWords[0x1c] === 0 &&
          (external
            ? row.state.frames.every(frame => readOriginalAttackGoalTable(frame.goal).header[4] === 0)
            : row.state.frames.length === 0 ||
              ((row.state.flags & 3) === 3 &&
                row.state.process.reverseChecked &&
                row.state.process.cleanupIndex === -1 &&
                row.state.frames.every(frame => readOriginalAttackGoalTable(frame.goal).header[4] === 0) &&
                ((([6, 11, 12, 14].includes(row.state.frames.at(-1)!.goal) || rejectedRoot) &&
                  row.state.process.origin === 'event' &&
                  row.state.process.control === 0x90000000) ||
                  shieldDeath ||
                  w.pcActionsAfter.some(
                    cell =>
                      cell.kind === 'knockdown' &&
                      cell.data.goalType === 62 &&
                      cell.data.self.low === row.data.self.low &&
                      cell.data.self.high === row.data.self.high,
                  )))),
        'actual PC attack completed frame contributions required',
      )
      if (external) {
        check(!externalFreed, 'PC external free repeated')
        externalFreed = true
      }
    },
    afterInterrupt = (id: string) => {
      live()
      check(
        id === sourceId &&
          !retired &&
          !row.state.active &&
          row.state.frames.length === 0 &&
          row.state.process?.phase === 'post-interrupt',
        'actual captured PC attack retirement required',
      )
      w.plan.finishEvent(row.common.key)
      w.plan.release(row.common.key)
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
      retired = true
      live()
      let prepared: OriginalInitializedActorGoalData | null = null
      const same = (who: string | null) => {
        live()
        check(who === sourceId, 'actual retired PC attack actor required')
      }
      continueOriginalActorAfterInterrupt({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        objectType: id => {
          same(id)
          return field(id, 0x14f)
        },
        localTurnActorEnabled: () => {
          live()
          check(
            _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1',
            'actual PC post-action policy required',
          )
          return Number(_self._p_impactPcPolicy.localTurnActorEnabled)
        },
        combatMode: id => {
          same(id)
          return Number((field(id, 0xda) & 0x40000) !== 0)
        },
        critterFlags2: id => {
          same(id)
          return field(id, 0xdb)
        },
        startFidget: id => {
          same(id)
          requestOriginalFidget(id, {
            guard: fn => draft.guard(fn),
            legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            objectType: who => {
              same(who)
              return field(who, 0x14f)
            },
            assertionFailed: missing('post-strike idle assertion'),
            canStart: (who, cost) => {
              same(who)
              check(
                cost === 0 && !_self._p_attackActionAccounting.active,
                'actual zero-cost realtime post-strike idle required',
              )
              return active()
            },
            isFidgeting: who => {
              same(who)
              return Number(w.fidgetsAfter.some(cell => cell.actor.deref() === source && cell.state.active))
            },
            hasMainGoal: who => {
              same(who)
              return Number(w.plan.cells(sourceId).length > 0)
            },
            currentAid: who => {
              same(who)
              return field(who, 1)
            },
            artAnimation: originalCurrentAidAnimation,
            prepareGoal: (who, goal) => {
              same(who)
              check(
                goal === 2 && !prepared && w.plan.cells(sourceId).length === 0,
                'actual post-retirement PC idle constructor required',
              )
              return (prepared = initializeOriginalActorGoalData(row.data.self, goal))
            },
            addGoal: value => {
              live()
              check(prepared && value === prepared, 'actual post-strike PC idle DATA required')
              return _self._p_registerFidget(w, source, prepared, draft)
            },
          })
        },
      })
      live()
    }
  // Approach observations retain the genuine PC/Ground/Editor tuple until
  // commit or discard. A numeric path is never a movement capability.
  let approachImage: AuthorityOriginalNpcPlanningReservation | null = null
  const approachRoutes = () =>
    require('../AuthorityOriginalNpcPlanningImage') as typeof import('../AuthorityOriginalNpcPlanningImage')
  const approachCallback = (c: OriginalAttackGoalContext, address: number): void => {
    validate(c)
    check(
      !external &&
        c.state.process?.phase === 'callback' &&
        readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === address,
      'actual selected PC attack approach callback required',
    )
  }
  const approachGeometry = () => {
    live()
    if (approachImage) return approachImage
    check(
      _self._p_pcMotion && !hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft) && w.pcActionCaptures === null,
      'PC attack planning cannot adopt a pending movement or Reference capture',
    )
    const image = approachRoutes().captureAuthorityOriginalPcPlanningImage(_self, source, draft)
    let open = true
    const close = () => {
        if (open) {
          open = false
          image.dispose()
        }
      },
      review = () => {
        check(
          open &&
            _self._p_options === o &&
            _self._p_animationWork === w &&
            ['preparing', 'sealed', 'applied'].includes(w.phase),
          'PC attack planning World lifetime changed',
        )
        check(
          _self._p_pcMotion &&
            !hasAuthorityOriginalPcMotionDraft(_self._p_pcMotion, draft) &&
            w.pcStrikePresentation.length === 0,
          'PC attack planning requires committed physical artwork',
        )
        image.review()
      }
    try {
      review()
      // This is a read-only PC observation, with no outer-undo grant. Its
      // Engine candidate is reviewed before apply; undo releases it while
      // the defining World participant restores the actual path/frame.
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: review,
        apply: review,
        rollback: close,
        publish: close,
        discard: close,
      })
      approachImage = image
      return image
    } catch (error) {
      close()
      throw error
    }
  }
  const approachFacts = (c: OriginalAttackGoalContext) => {
    check(
      target &&
        targetRead?.actor() === target &&
        c.frame.target?.low === row.data.knownWords[4] &&
        c.frame.target.high === row.data.knownWords[5],
      'PC approach must retain its selected target',
    )
    const image = approachGeometry(),
      routes = approachRoutes(),
      [from, to] = routes.readAuthorityOriginalPcPlanningPair(
        image,
        _self,
        source,
        draft,
        c.frame.self,
        c.frame.target,
      )
    for (const [actor, fact] of [
      [source, from],
      [target, to],
    ] as const) {
      const actual = location(actor.sourcePath)
      check(
        fact.location.low === actual.low && fact.location.high === actual.high,
        'PC approach Source/physical LOCATION differs',
      )
    }
    return { image, from, to, id: target.sourcePath }
  }
  const retainApproachBlocker = (handle: Readonly<{ low: number; high: number }>) => {
    if (pins.some(pin => pin.handle.low === handle.low && pin.handle.high === handle.high)) return
    approachRoutes().readAuthorityOriginalPcPlanningFact(approachGeometry(), _self, source, draft, handle)
    const actor = animationApply(animationReferenceResolve, o.references, [handle])?.entity
    check(actor, 'PC attack blocker requires its actual allocated Reference')
    const pin = animationFreeze({
      actor: new WeakRef(actor),
      stamp: captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities),
      handle,
    })
    npcAppend(w.newPcActionPins, pin)
    pins = animationFreeze([...pins, pin])
  }
  const movementGeometry = (c: OriginalAttackGoalContext, kind: 'scenery' | 'blocker') => {
    approachCallback(c, kind === 'scenery' ? 0x427640 : 0x4272e0)
    check(c.frame.goal === 61, 'actual PC attack MoveNear geometry required')
    const path = w.plan.readScratch(row.common.key).path,
      image = approachGeometry()
    let direction: number
    if ((path.flags & 1) === 0) {
      check(
        Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
        'actual attack path byte index required',
      )
      const byte = path.directions[path.index]!
      check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual attack path byte required')
      direction = (byte << 24) >> 24
    } else {
      const fact = approachRoutes().readAuthorityOriginalPcPlanningFact(image, _self, source, draft, c.frame.self)
      check(fact.currentArt !== null, 'actual attack movement artwork required')
      direction = originalActorSceneryArtRotation(fact.currentArt)
    }
    const result = approachRoutes().queryAuthorityOriginalPcMovementGeometry(
      image,
      _self,
      source,
      draft,
      kind,
      direction,
    )
    if (result.matched) {
      if (result.target) retainApproachBlocker(result.target)
      c.frame.block = result.target
    }
    return result.matched
  }
  //4294F0 observes only truthiness from its private426500 path. Never write
  // this probe into the common movement bank or borrow an NPC allocation.
  const continuationProbe = (
    c: OriginalAttackGoalContext,
    who: string | null,
    to: Readonly<{ low: number; high: number }>,
    initial: import('../../combat/OriginalAttackContinuation').OriginalAttackContinuationPathInitializers,
    mode: 1,
  ) => {
    approachCallback(c, 0x4294a0)
    check(
      who === sourceId &&
        mode === 1 &&
        initial.field00 === 0 &&
        initial.fieldD0 === 0 &&
        initial.fieldD4 === 0 &&
        initial.fieldD8 === 0 &&
        initial.fieldE0 === 0 &&
        initial.fieldE4 === 0,
      'actual4294F0 initialized local PC probe required',
    )
    const image = approachGeometry(),
      fact = approachRoutes().readAuthorityOriginalPcPlanningFact(image, _self, source, draft, c.frame.self),
      same = (id: string | null) => check(id === sourceId, 'actual PC local-probe actor required')
    let step: import('../AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcProbeNext | null = null,
      origin: import('../AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcProbeOrigin | null = null
    return originalAttackProbePath({
      guard: fn => draft.guard(fn),
      sourceId: () => sourceId,
      targetLocation: () => to,
      flags: () => mode,
      location,
      intField: (id, key) => {
        same(id)
        return key === 3 ? fact.offset[0] : key === 4 ? fact.offset[1] : field(id, key)
      },
      canOpenDoors: id => {
        same(id)
        check(fact.type === 15, 'actual PC local-probe type required')
        return 1
      },
      isBiped: id => {
        same(id)
        check(fact.currentArt !== null && fact.currentArt >>> 28 === 2, 'actual PC local-probe Critter ART required')
        return 1
      },
      concealed: id => {
        same(id)
        return field(id, 0xda) & 1
      },
      effectiveSneak: missing('426560 concealed skill6'),
      nextLocation: (from, rotation) => {
        check(from.low === fact.location.low && from.high === fact.location.high, 'actual PC probe start required')
        step = approachRoutes().readAuthorityOriginalPcProbeNext(image, _self, source, draft)
        check(rotation === step.rotation, 'actual PC probe ART direction required')
        return step.next
      },
      pathCollisionFlags: originalActorCollisionFlags,
      terrainUnavailable: at => {
        check(
          step?.next && step.terrainBlocked !== null && at.low === step.next.low && at.high === step.next.high,
          'actual PC probe next terrain required',
        )
        return step.terrainBlocked
      },
      collides: (id, from, rotation, flags) => {
        same(id)
        check(
          step && from.low === fact.location.low && from.high === fact.location.high && rotation === step.rotation,
          'actual PC probe collision operands required',
        )
        const result = approachRoutes().queryAuthorityOriginalPcProbeCollision(image, _self, source, draft, flags)
        origin = result.origin
        return result.blocked
      },
      preparePath: (request, queryMode) => {
        check(queryMode === 1 && request.sourceId === sourceId, 'actual PC local mode1 path required')
        const prepared = animationApply(sourcePcPathParameters, _self, [
          source,
          request.flags,
          queryMode,
          draft,
        ]) as ReturnType<AuthorityOriginalSpellWorld['sourcePcPathParameters']>
        request.flags = prepared.flags
        return prepared.nativeReturn
      },
      findPath: request => {
        check(request.sourceId === sourceId, 'actual PC local-probe source required')
        const search = {
            actor: c.frame.self,
            from: [request.from.low, request.from.high] as const,
            target: [request.target.low, request.target.high] as const,
            flags: request.flags,
            maximumSteps: request.maximumSteps,
          },
          budget = { window: 0, count: 0, elapsed: 0 },
          policy = { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 }
        if (request.directionOffset === 1) check(origin, 'actual clear PC probe origin required')
        const result =
          request.directionOffset === 1
            ? approachRoutes().searchAuthorityOriginalPcOffsetProbe(
                image,
                _self,
                source,
                draft,
                origin!,
                search,
                budget,
                policy,
              )
            : image.search(search, budget, policy)
        check(
          result.path.writtenDirections.length + request.directionOffset <= 200,
          'PC private probe exceeded its managed output extent',
        )
        for (let index = 0; index < result.path.writtenDirections.length; index++)
          request.directions[index + request.directionOffset] = result.path.writtenDirections[index]!
        request.partialCount = result.path.partialCount
        return result.path.count
      },
      isPc: id => {
        same(id)
        return 1
      },
      stopAction: missing('NPC local-probe stop action'),
      assertionFailed: missing('426500 assertion'),
    })
  }
  const approachCallbacks: Pick<
    OriginalAttackGoalHost,
    | 'nearTarget'
    | 'planApproach'
    | 'pathPause'
    | 'approachSound'
    | 'usesRangedWeapon'
    | 'updateMoveTarget'
    | 'sceneryContext'
    | 'classifyBlocker'
    | 'moveBegin'
    | 'moveUpdate'
    | 'nextTileInterrupt'
    | 'cleanupMotion'
    | 'debitMotion'
  > = {
    moveBegin: c => _self._p_stepPcActionMotion(w, row, c, draft, true, false, validate),
    moveUpdate: c => _self._p_stepPcActionMotion(w, row, c, draft, false, false, validate),
    sceneryContext: c => movementGeometry(c, 'scenery'),
    classifyBlocker: c => movementGeometry(c, 'blocker'),
    updateMoveTarget: c => {
      approachCallback(c, 0x4254c0)
      check(c.frame.goal === 61, 'actual attack moving-target frame required')
      const { to, id } = approachFacts(c),
        scratch = structuredClone(w.plan.readScratch(row.common.key))
      const result = originalMoveTarget({
        guard: fn => draft.guard(fn),
        targetId: () => id,
        location: who => {
          check(who === id, 'actual attack moving target required')
          return to.location
        },
        frameTarget: () => c.frame.targetTile,
        path: () => scratch.path,
        stackDepth: () => c.depth,
        frameField90: () => c.frame.word,
        setFrameField90: (index, value) => {
          check(index >= 0 && index < c.depth, 'actual attack parent frame required')
          c.state.frames[index]!.word = value
        },
        slotFlags: () => c.state.flags,
        setSlotFlags: value => {
          c.state.flags = value
        },
        legacyNetworkFlags: () => {
          live()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        cleanupMotion: () =>
          originalAttackContinueMovement({
            guard: fn => draft.guard(fn),
            actorPresent: () => true,
            assertionFailed: missing('430FC0 assertion'),
            stackDepth: () => c.depth,
            slotFlags: () => c.state.flags,
            setSlotFlags: value => {
              c.state.flags = value
            },
            currentFatigue: () => readAuthorityResourceActor(o.resources, source, draft).fatiguePoints,
            currentAid: () => field(sourceId, 1),
            setWalkAnimation: (aid, animation) => {
              check(animation === 1, 'actual native Walk selector required')
              return ((aid & ~0x7c0) | (animation << 6)) >>> 0
            },
            setCurrentAid: missing('430FC0 exhausted-run word'),
            usesRunningFatigue: missing('PC running-fatigue owner'),
            counter: () => c.frame.word,
            setCounter: value => {
              c.frame.word = value
            },
            critterFlags: () => field(sourceId, 0xda),
            critterFlags2: () => field(sourceId, 0xdb),
            fatigueDamage: missing('PC movement fatigue'),
            setFatigueDamage: missing('PC movement fatigue setter'),
            spendEffort: cost => {
              check(
                (cost === 1 || cost === 2) &&
                  o.realtime === true &&
                  !_self._p_attackActionAccounting.active &&
                  _self._p_sourceCombat.nativeLocalPc === null,
                'actual realtime PC movement effort required',
              )
              return 1
            },
            setVerticalOffset: missing('PC movement vertical offset'),
            interrupt: missing('PC movement effort interruption'),
          }),
      })
      w.plan.stageScratch(row.common.key, scratch)
      return result
    },
    nextTileInterrupt: c => {
      approachCallback(c, 0x4270b0)
      check(c.frame.goal === 61, 'actual PC attack next-tile frame required')
      const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
        fact = (handle: Readonly<{ low: number; high: number }>) =>
          approachRoutes().readAuthorityOriginalPcPlanningFact(approachGeometry(), _self, source, draft, handle)
      const host: OriginalAttackNextTileHost<Readonly<{ low: number; high: number }>, object> = {
        guard: fn => draft.guard(fn),
        actorPresent: () => true,
        assertionFailed: missing('4270B0 assertion'),
        location: () => fact(c.frame.self).location,
        currentAid: () => field(sourceId, 1),
        pathFlags: () => w.plan.readScratch(row.common.key).path.flags,
        pathIndex: () => w.plan.readScratch(row.common.key).path.index,
        pathCount: () => w.plan.readScratch(row.common.key).path.count,
        pathByte: index => {
          const path = w.plan.readScratch(row.common.key).path
          check(
            Number.isInteger(index) && index >= 0 && index < path.directions.length,
            'actual attack next-tile byte index required',
          )
          const value = path.directions[index]!
          check(Number.isInteger(value) && value >= 0 && value <= 255, 'actual attack next-tile byte required')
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
          const rows = approachRoutes().queryAuthorityOriginalPcNextTileGround(
              approachGeometry(),
              _self,
              source,
              draft,
              at,
              mask,
            ),
            lease = animationFreeze({})
          leases.set(lease, rows)
          return lease
        },
        handles: lease => {
          const rows = leases.get(lease)
          check(rows, 'actual attack next-tile query borrow required')
          return rows
        },
        cleanupQuery: lease => {
          check(leases.delete(lease), 'attack next-tile query already released')
        },
        isDead: handle => {
          const value = fact(handle)
          check(
            (value.type === 15 || value.type === 16) && value.dead !== null,
            'actual attack next-tile creature required',
          )
          return value.dead ? 1 : 0
        },
        setBlocker: handle => {
          retainApproachBlocker(handle)
          c.frame.block = handle
        },
        slotFlags: () => c.state.flags,
        slot400Interrupt: missing('427110 slot400 terrain/collision'),
        objectRestricts: missing('427110 Trap restriction'),
        trapEligible: missing('427110 Trap eligibility'),
      }
      const result = originalAttackNextTileInterrupt(host)
      check(leases.size === 0, 'attack next-tile query leaked')
      return result
    },
    cleanupMotion: c => {
      validate(c)
      check(
        c.frame.goal === 61 &&
          ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(
            c.state.process?.phase ?? '',
          ),
        'actual attack430F20 cleanup required',
      )
      return originalAttackCleanupMovement({
        guard: fn => draft.guard(fn),
        actorPresent: () => true,
        assertionFailed: missing('430F20 assertion'),
        reportAnimationStatistics: missing('movement statistics'),
        slotFlags: () => c.state.flags,
        processingMode: () => {
          check(
            _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
            'actual PC movement processing policy required',
          )
          return _self._p_attackProcessingGate.value
        },
        currentAid: () => field(sourceId, 1),
        pathOwnerDepth: () => w.plan.readScratch(row.common.key).path.ownerDepth,
        stackDepth: () => c.depth,
        pathFlags: () => w.plan.readScratch(row.common.key).path.flags,
        setPathFlags: flags => {
          const scratch = w.plan.readScratch(row.common.key)
          w.plan.stageScratch(row.common.key, { ...scratch, path: { ...scratch.path, flags } })
        },
      })
    },
    debitMotion: c => {
      approachCallback(c, 0x433270)
      check(
        c.frame.goal === 61 &&
          _self._p_sourceCombat.nativeLocalPc === null &&
          !_self._p_impactPcPolicy.localTurnActorEnabled &&
          !_self._p_attackActionAccounting.active,
        'actual realtime PC motion debit4 required',
      )
      return 1
    },
    nearTarget: c => {
      approachCallback(c, 0x425130)
      const { image, from, to, id } = approachFacts(c),
        aid = field(sourceId, 1)
      check(aid >>> 28 === 2 && field(sourceId, 0x14f) === 15, 'actual PC biped near-collision actor required')
      return originalAttackNearTarget({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        targetId: () => id,
        rangeData: () => c.frame.rangeData,
        location: who => {
          check(who === sourceId || who === id, 'actual PC approach LOCATION operand required')
          return who === sourceId ? from.location : to.location
        },
        distance: (a, b) => {
          const x = BigInt(a.low) - BigInt(b.low),
            y = BigInt(a.high) - BigInt(b.high),
            ax = x < 0n ? -x : x,
            ay = y < 0n ? -y : y
          return ax > ay ? ax : ay
        },
        rotation: originalSpellRotationBetween,
        collision: () =>
          approachRoutes().queryAuthorityOriginalPcNearCollision(
            image,
            _self,
            source,
            draft,
            c.frame.target,
            field(sourceId, 0x14) & 0x20000 ? 3 : 0,
          ).blocked,
        assertionFailed: missing('425130 assertion'),
      })
    },
    planApproach: c => {
      approachCallback(c, 0x4280d0)
      const { image, from, to, id } = approachFacts(c),
        scratch = structuredClone(w.plan.readScratch(row.common.key)),
        path = scratch.path
      const result = originalAttackPlanApproach({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        targetId: () => id,
        assertionFailed: missing('4280D0 assertion'),
        legacyNetworkFlags: () => {
          live()
          check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual headless PC approach policy required')
          return 0
        },
        clientPath: missing('client-owned approach path'),
        path: () => path,
        stackDepth: () => c.depth,
        targetFlags: who => {
          check(who === id, 'actual PC approach target required')
          return to.flags
        },
        frameRange: () => c.frame.rangeData,
        slotFlags: () => c.state.flags,
        location: who => {
          check(who === sourceId || who === id, 'actual PC approach path LOCATION operand required')
          return who === sourceId ? from.location : to.location
        },
        initializePath: (actual, a, b, who) => {
          check(actual === path && who === sourceId, 'actual PC attack common path bank required')
          return initializeOriginalAttackPath(path, a, b)
        },
        setFrameTarget: at => {
          c.frame.targetTile = animationFreeze({ ...at })
        },
        frameTarget: () => c.frame.targetTile,
        preparePath: (request, mode) => {
          check(
            mode === 0 && request.sourceId === sourceId && request.directions === path.directions,
            'actual mode0 PC attack path buffer required',
          )
          const prepared = animationApply(sourcePcPathParameters, _self, [
            source,
            request.flags,
            mode,
            draft,
          ]) as ReturnType<AuthorityOriginalSpellWorld['sourcePcPathParameters']>
          request.flags = prepared.flags
          return prepared.nativeReturn
        },
        findPath: request => {
          check(
            request.sourceId === sourceId && request.directions === path.directions,
            'actual PC attack path output buffer required',
          )
          const result = image.search(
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
            'PC attack path output exceeds its actual buffer',
          )
          for (let i = 0; i < result.path.writtenDirections.length; i++)
            path.directions[i] = result.path.writtenDirections[i]!
          request.partialCount = result.path.partialCount
          return result.path.count
        },
        isPc: who => {
          check(who === sourceId, 'actual PC approach source required')
          return 1
        },
        stopAction: missing('NPC approach stop action'),
        replicatePath: missing('legacy approach replication'),
      })
      w.plan.stageScratch(row.common.key, scratch)
      return result
    },
    pathPause: c => {
      approachCallback(c, 0x4246d0)
      check(
        o.realtime === true && !_self._p_attackActionAccounting.active,
        'actual realtime PC path pause policy required',
      )
      return 1
    },
    approachSound: c => {
      approachCallback(c, 0x4296d0)
      return originalAttackApproachSound({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        assertionFailed: missing('4296D0 assertion'),
        soundId: () => c.frame.soundId,
        playSound: missing('approach sound presentation'),
        stackDepth: () => c.state.frames.length - 1,
        setFrameSound: (index, value) => {
          check(index >= 0 && index < c.state.frames.length, 'actual PC approach sound frame required')
          c.state.frames[index]!.soundId = value
        },
      })
    },
    usesRangedWeapon: c => {
      approachCallback(c, 0x429ad0)
      return originalAttackUsesRangedWeapon({
        guard: fn => draft.guard(fn),
        sourceId: () => sourceId,
        assertionFailed: missing('429AD0 assertion'),
        selectWeapon: id => equipped(id, 1004),
        weaponRange,
      })
    },
  }
  try {
    live()
    check(
      external || target === null || targetRead?.actor() === target,
      'PC strike execution requires its selected target owner',
    )
    _self._p_pcCombatOwners()
    const server = _self._p_pcCombatServer?.deref()
    check(server, 'actual installed PC strike Server required')
    const services = require('../AuthorityServer') as typeof import('../AuthorityServer')
    w.pcStrikeServices = external
      ? services.readAuthorityServerPcStrikeCleanupServices(server, _self, source, draft)
      : services.readAuthorityServerPcStrikeServices(server, _self, source, draft)
    const portalCallbacks = _self._p_pcActionPortalCallbacks(w, row, draft, validate, () => pins, approachGeometry),
      host: OriginalAttackGoalHost = {
        ...portalCallbacks,
        ..._self._p_pcActionVaultCallbacks(w, row, draft, validate),
        guard: fn => draft.guard(fn),
        validateActor: id => {
          live()
          check(id === sourceId, 'actual PC attack actor required')
        },
        validate,
        recover: c => {
          validate(c)
          _self._p_assertPcAction(row, w.plan.cells())
          for (const h of [c.frame.self, c.frame.target, c.frame.block, c.frame.scratch, c.frame.parent])
            if (h && (h.low || h.high))
              check(
                animationApply(animationReferenceResolve, o.references, [h])?.entity ===
                  pins.find(p => p.handle.low === h.low && p.handle.high === h.high)?.actor.deref(),
                'PC callback operand Reference changed',
              )
          return 1
        },
        targetValid: c => {
          validate(c)
          return originalAttackTargetAlive({
            guard: fn => draft.guard(fn),
            sourceId: () => target?.sourcePath ?? null,
            intField: field,
            isDead: id =>
              originalCritterIsDead(readAuthorityResourceActor(o.resources, entity(id), draft).hitPoints) ? 1 : 0,
          })
        },
        continuation: c => {
          validate(c)
          return originalAttackContinuation({
            guard: fn => draft.guard(fn),
            sourceId: () => sourceId,
            targetId: () => target?.sourcePath ?? null,
            queryContinuation: (from, to) =>
              canContinueOriginalAttack(from, to, {
                guard: fn => draft.guard(fn),
                assertionFailed: missing('4294F0 assertion'),
                sourceActive: () => active(),
                intField: field,
                isDead: id =>
                  originalCritterIsDead(readAuthorityResourceActor(o.resources, entity(id), draft).hitPoints) ? 1 : 0,
                location,
                obstruction: (id, at) => animationFreeze({ blockerId: trace(c, id, at).objectId }),
                probePath: (id, at, initial, mode) => continuationProbe(c, id, at, initial, mode),
              }),
            turnBased: () => {
              inputs()
              return 0
            },
            endTurn: missing('end turn'),
          })
        },
        needsGetUp: c => {
          validate(c)
          if (field(sourceId, 0x13) & 3) return 0
          return originalCurrentAidAnimation(field(sourceId, 1)) === 7 ? 1 : 0
        },
        concealed: c => {
          validate(c)
          check(field(sourceId, 0x14f) === 15, 'actual PC426E80 type required')
          return 0
        },
        inAttackRange: c => {
          validate(c)
          return admitOriginalAttackRange(sourceId, target?.sourcePath ?? null, {
            guard: fn => draft.guard(fn),
            intField: field,
            location,
            selectWeapon: id => equipped(id, 1004),
            weaponRange,
            distance: (from, to) => {
              const x = BigInt(from.low) - BigInt(to.low),
                y = BigInt(from.high) - BigInt(to.high),
                ax = x < 0n ? -x : x,
                ay = y < 0n ? -y : y
              return ax > ay ? ax : ay
            },
            obstruction: (id, at) => trace(c, id, at),
            assertion: missing('429960 assertion'),
            debugBreak: missing('429960 debug break'),
          })
        },
        faceTarget: c => {
          validate(c)
          inv.operation = 'facing'
          try {
            return originalAttackFaceTarget({
              guard: fn => draft.guard(fn),
              sourceId: () => sourceId,
              targetId: () => target?.sourcePath ?? null,
              assertionFailed: missing('42C0F0 assertion'),
              intField: field,
              location,
              direction: originalSpellRotationBetween,
              withRotation: withOriginalCritterAidRotation,
              artExists: aid => {
                readOriginalPcCombatStandArt(content, aid)
                return 0
              },
              installAid: install,
              storeFrameAid: aid => {
                validate(c)
                c.frame.animationAid = aid
              },
            })
          } finally {
            inv.operation = null
          }
        },
        selectAttack: c => {
          validate(c)
          inv.operation = 'select'
          try {
            return selectOriginalAttackAid({
              guard: fn => draft.guard(fn),
              sourceId: () => sourceId,
              targetId: () => target?.sourcePath ?? null,
              assertionFailed: missing('42B9C0 assertion'),
              activateCombat: id => {
                check(
                  entity(id) === source && (field(id, 0xda) & 0x40000) !== 0,
                  'PC strike requires its actual ready combat-mode owner',
                )
              },
              isPc: id => (entity(id) === source ? 1 : 0),
              pcLeader: id => {
                check(entity(id) === target && target, 'actual PC target leader query required')
                const cap = captureOriginalSocialCombatLinks(
                    o.social,
                    { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
                    draft,
                    target.sourcePath,
                  ),
                  before = readOriginalSocialCombatLinks(o.social, cap, draft)
                let open = true
                const close = () => {
                    if (open) {
                      open = false
                      disposeOriginalSocialPlanningLeader(o.social, cap)
                    }
                  },
                  review = () => {
                    check(
                      open && _self._p_animationWork === w && _self._p_options === o,
                      'PC strike target party view expired',
                    )
                    check(
                      JSON.stringify(readOriginalSocialCombatLinks(o.social, cap, draft)) === JSON.stringify(before),
                      'PC strike target party links changed',
                    )
                  }
                try {
                  check(before.pcLeaderId === null, 'target PC leader requires its own combat owner')
                  draft.enlist({
                    preflightApply: review,
                    apply() {},
                    rollback: close,
                    publish: close,
                    discard: close,
                  })
                  return null
                } catch (error) {
                  close()
                  throw error
                }
              },
              isDead: id =>
                originalCritterIsDead(readAuthorityResourceActor(o.resources, entity(id), draft).hitPoints) ? 1 : 0,
              intField: field,
              artAnimation: originalCurrentAidAnimation,
              equippedWeapon: equipped,
              artSize: originalCurrentAidSize,
              combatMode: id => Number((field(id, 0xda) & 0x40000) !== 0),
              setArtAnimation: (aid, animation) => {
                const result = originalCurrentAidAnimationChange(aid, animation)
                check(!result.rangeExceeded, 'actual PC animation selector required')
                return ((result.aid & ~15) | (inputs().weapon ? 2 : 1)) >>> 0
              },
              setArtFrame: aid => (aid & ~0x7c000) >>> 0,
              artExists: aid => {
                clip(aid)
                return 0
              },
              installAid: install,
              writeFrameAnimationAid: aid => {
                validate(c)
                c.frame.animationAid = aid
              },
              debugMissingArtHeader: missing('missing ART'),
              artType: aid => aid >>> 28,
              debugMissingArtNumber: missing('missing ART number'),
              artNumber: missing('missing ART number'),
              debugMissingArtSpecies: missing('missing ART species'),
              artSpecies: missing('missing ART species'),
              artWeapon: aid => aid & 15,
            })
          } finally {
            inv.operation = null
          }
        },
        beginAttack: c => body(c, 'begin'),
        updateAttack: c => body(c, 'advance'),
        release: c => _self._p_releasePcStrike(w, row, c, draft),
        rangedTail,
        standing: c => body(c, 'standing'),
        finish: c => {
          validate(c)
          return originalAttackFinish({
            guard: fn => draft.guard(fn),
            sourceId: () => sourceId,
            assertionFailed: missing('432D50 assertion'),
          })
        },
        repeatAttack,
        cleanupRoot: c =>
          c.frame.goal === 79 || (c.frame.goal === 18 && row.state.frames.some(frame => frame.goal === 79))
            ? _self._p_stepPcActionMotion(w, row, c, draft, false, true, validate)
            : cleanupRoot(c),
        nearTarget: approachCallbacks.nearTarget,
        atTargetLocation: c => {
          approachCallback(c, 0x424d90)
          check(c.frame.goal === 6, 'actual PC failure-goal LOCATION callback required')
          return originalAttackAtTargetLocation({
            guard: fn => draft.guard(fn),
            sourceId: () => sourceId,
            targetLocation: () => {
              const at = c.frame.targetTile
              if (at) return at
              const low = c.frame.nativeWords?.[12],
                high = c.frame.nativeWords?.[13]
              check(low !== undefined && high !== undefined, 'actual initialized PC failure LOCATION required')
              return animationFreeze({ low, high })
            },
            location: id => {
              check(entity(id) === source, 'actual PC failure LOCATION actor required')
              return location(id)
            },
            assertionFailed: missing('424D90 assertion'),
          })
        },
        pathPause: approachCallbacks.pathPause,
        readPathFlags: () => {
          live()
          return w.plan.readScratch(row.common.key).path.flags
        },
        planLocation: missing('42CA90 planning'),
        selectPathTurn: missing('42C610 turn'),
        turnUpdate: missing('42C570 turn update'),
        cleanupTurn: missing('42C650 turn cleanup'),
        updateLocationPath: missing('432D90 path'),
        planApproach: approachCallbacks.planApproach,
        approachSound: approachCallbacks.approachSound,
        usesRangedWeapon: approachCallbacks.usesRangedWeapon,
        updateApproachTarget: missing('425590 target'),
        updateMoveTarget: approachCallbacks.updateMoveTarget,
        nextTileInterrupt: approachCallbacks.nextTileInterrupt,
        moveUpdate: approachCallbacks.moveUpdate,
        sceneryContext: approachCallbacks.sceneryContext,
        classifyBlocker: approachCallbacks.classifyBlocker,
        blockerInteractable: portalCallbacks.blockerInteractable,
        moveBegin: approachCallbacks.moveBegin,
        debitMotion: approachCallbacks.debitMotion,
        interactionAllowed: portalCallbacks.interactionAllowed,
        cleanupMotion: approachCallbacks.cleanupMotion,
        legacyNetworkFlags: () => {
          inputs()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        randomDelayMs: (id, min, max) => {
          check(
            entity(id) === source && min === 0 && max === 300 && draft.randomProfile() === 'original-lcg15-v1',
            'actual PC schedule RNG required',
          )
          return draft.random(min, max)
        },
        resetPathOnPop: (c, control) => {
          validate(c)
          const scratch = w.plan.readScratch(row.common.key),
            path = { ...scratch.path }
          if ((control & 0x01000000) === 0) path.maximumSteps = 0
          if (control & 0x02000000) path.flags = 1
          w.plan.stageScratch(row.common.key, animationFreeze({ ...scratch, path: animationFreeze(path) }))
        },
        resetPathOnTerminate: c => {
          validate(c)
          check(c.state.process?.phase === 'terminate', 'actual PC attack path termination required')
          const scratch = w.plan.readScratch(row.common.key)
          w.plan.stageScratch(row.common.key, {
            ...scratch,
            path: { ...scratch.path, ownerDepth: -1, flags: (scratch.path.flags | 1) >>> 0 },
          })
        },
        goalAdded: c => {
          validate(c)
          check(readOriginalAttackGoalTable(c.frame.goal).header[4] === 0, 'PC attack contribution owner required')
        },
        goalRemoved: c => {
          validate(c)
          check(
            readOriginalAttackGoalTable(c.frame.goal).header[4] === 0,
            'PC attack contribution removal requires its owner',
          )
        },
        rawInterruptMode,
        cancelAnimationEvents: cancelEvents,
        freeSlot,
        afterInterrupt,
        budgetInterrupt: missing('callback budget'),
      }
    const process = row.state.process,
      result = stepOriginalAttackGoalRun(
        row.state,
        process?.animationMs ?? w.plan.view().clockNative,
        process?.scheduleBase ?? 'current',
        host,
      )
    if (result.status === 'ended') {
      if (external) {
        check(
          externalFreed &&
            !retired &&
            !result.state.active &&
            result.state.frames.length === 0 &&
            result.state.process === null,
          'PC external cleanup must finish its actual free',
        )
        w.plan.release(row.common.key)
        w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
        retired = true
      }
      check(
        retired && !result.state.active && result.state.frames.length === 0 && result.state.process === null,
        'PC attack requires its completed retirement and post-interrupt work',
      )
    } else {
      check(!retired, 'retired PC attack cannot retain a continuation')
      const scratch = w.plan.readScratch(row.common.key)
      if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
        w.plan.stageScratch(
          row.common.key,
          animationFreeze({ ...scratch, frameIntervalMs: result.state.frameIntervalMs }),
        )
      const next: PcActionCell = animationFreeze({ ...row, state: result.state, pins })
      _self._p_assertPcAction(next, w.plan.cells())
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(cell => (cell === row ? next : cell)))
      if (result.status === 'scheduled') {
        w.plan.schedule(row.common.key, result.state.dueNative)
        w.plan.finishEvent(row.common.key)
      }
    }
    return result
  } finally {
    _self._p_pcStrikeWordClaim = null
    _self._p_pcStrikeInvocation = null
  }
}

export function _m_pcCombatIntentionStatus(_self: AuthorityOriginalSpellWorld, 
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  admitNextAttack = true,
  selected?: AuthorityEntity,
) {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  const targetEntity = selected ?? o.target
  const enrollment = _self._p_actorRotationEnrollments.get(targetEntity.sourcePath)
  check(
    parent === o.player &&
      (pair
        ? targetEntity === o.target
        : enrollment?.kind === 'source-defender' && enrollment.actor === targetEntity) &&
      _self._p_animation &&
      !_self._p_animationRestore &&
      !_self._p_pcCombatIntention &&
      typeof admitNextAttack === 'boolean',
    'actual PC combat intention observer required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const work = _self._p_animationWork
  check(
    !work || (work.draft.deref() === draft && work.phase === 'preparing'),
    'finish Source transaction before combat intention inspection',
  )
  const live = () => {
      check(
        _self._p_pcCombatIntention === inv &&
          _self._p_sourceAttack === pair &&
          _self._p_options === o &&
          _self._p_animationWork === work,
        'PC combat intention expired',
      )
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
    },
    inv = animationFreeze({ actor: parent, draft, validate: live })
  _self._p_pcCombatIntention = inv
  try {
    return draft.guard(() => {
      live()
      const cells = work ? work.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!),
        rows = work ? work.pcActionsAfter : _self._p_pcActions,
        selfCells = cells.filter(cell => cell.subject === parent.sourcePath),
        attacks = rows.filter(row => row.kind === 'attack'),
        actor = readAuthorityResourceActor(o.resources, parent, draft),
        target = readAuthorityResourceActor(o.resources, targetEntity, draft)
      for (const row of rows) _self._p_assertPcAction(row, cells)
      const independent =
          attacks.length === 0 &&
          _self._p_pcActionGoalSlots(
            undefined,
            cells,
            work ? work.damageAfter : _self._p_damageCells,
            work ? work.fidgetsAfter : _self._p_fidgets,
          ) !== null,
        phase = attacks.length
          ? ('attacking' as const)
          : selfCells.some(cell => cell.lane !== 'fidget') && !independent
            ? ('busy' as const)
            : ('idle' as const),
        cancellable =
          attacks.length === 1 &&
          _self._p_pcActionGoalSlots(attacks[0], cells, work ? work.damageAfter : _self._p_damageCells) !== null &&
          attacks[0]!.state.active &&
          (attacks[0]!.state.flags & 0x8002) === 0 &&
          attacks[0]!.state.frames.length >= 1 &&
          attacks[0]!.state.process === null &&
          actor.life === 'conscious'
      let reason: string | undefined
      if (phase !== 'idle') reason = 'Wait until your current action finishes.'
      else if (actor.life !== 'conscious') reason = 'You cannot attack in your current condition.'
      else if (target.life !== 'conscious' || draft.objectIsOff(targetEntity.sourcePath))
        reason = 'This opponent cannot be attacked in its current condition.'
      else if (!admitNextAttack) reason = 'Refresh combat after this action.'
      else if (!animationApply(pcCombatModeStatus, _self, [parent, draft])?.enabled)
        reason = 'Enter combat stance before attacking.'
      else {
        const parameters = animationApply(sourcePcUnarmedAttackParameters, _self, [parent, draft]) as ReturnType<
          AuthorityOriginalSpellWorld['sourcePcUnarmedAttackParameters']
        >
        if (!parameters.canAct) reason = 'You cannot attack in your current condition.'
        // Attack18 owns range, obstruction and the original approach/failure
        // sequence. An intention queues that action; it does not grant a hit.
      }
      live()
      return animationFreeze({
        phase,
        canCancel: cancellable,
        canAttack: reason === undefined,
        ...(reason ? { reason } : {}),
        actor,
        target,
        targetEntity,
      })
    })
  } finally {
    _self._p_pcCombatIntention = null
  }
}

export function _m_pcAttackRequestStatus(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft?: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual PC attack observer required')
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const w = _self._p_animationWork
  check(
    !w || (draft && w.draft.deref() === draft && w.phase === 'preparing'),
    'pending PC attack needs its defining draft',
  )
  return animationFreeze(
    (w ? w.pcActionsAfter : _self._p_pcActions)
      .filter(row => row.kind === 'attack')
      .map(row => {
        _self._p_assertPcAction(row, w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!))
        return animationFreeze({
          slot: row.common.slot,
          generation: row.common.generation,
          allocationSerial: row.common.allocationSerial,
          actorId: row.common.subject,
          state: row.state,
          data: row.data,
          notifications: row.notifications,
          executable: true as const,
          persisted: row.state.process === null || row.state.process.origin === 'event',
        })
      }),
  )
}

export function _m_pcStrikeDamageClaim(_self: AuthorityOriginalSpellWorld, 
  coordinator: AuthorityNativeNpcDamage,
  context: OriginalCombatContext,
  prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_pcStrikeDamage,
    inv = _self._p_pcStrikeInvocation
  _self.assertPcStrikeServices(o.player, draft)
  check(
    claim &&
      inv?.context &&
      claim.draft === draft &&
      claim.coordinator === coordinator &&
      claim.context === context &&
      claim.prepared === prepared,
    'actual selected PC damage application required',
  )
  readOriginalAttackReleaseScope(inv.context)
  claim.validate()
  return animationFreeze({
    actor: o.target,
    attacker: o.player,
    resources: o.resources,
    critterFlags: claim.critterFlags,
    beforeSetters: () => {
      claim.validate()
      claim.beforeSetters()
    },
    readPcLeader: () => {
      claim.validate()
      return claim.readPcLeader()
    },
    afterSetters: (value: AuthorityNativeNpcDamageApplication) => {
      claim.validate()
      claim.afterSetters(value)
    },
  })
}

export function _m_pcStrikeExperienceClaim(_self: AuthorityOriginalSpellWorld, progression: CharacterProgression, token: object, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_pcStrikeExperience,
    damage = _self._p_pcStrikeDamage
  check(
    claim &&
      damage &&
      progression === o.progression &&
      claim.token === token &&
      claim.draft === draft &&
      damage.draft === draft &&
      !claim.consumed,
    'actual once-only PC damage experience invocation required',
  )
  claim.validate()
  damage.validate()
  _self.assertPcStrikeServices(o.player, draft)
  claim.consumed = true
  return animationFreeze({ targetId: o.target.sourcePath, credit: claim.credit, amount: claim.amount })
}

export function _m__p_releaseIndependentNpcMelee(_self: AuthorityOriginalSpellWorld, target: AuthorityEntity, draft: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope(),
    pc = o.player,
    enrollment = _self._p_actorRotationEnrollments.get(target.sourcePath)
  const server =
    enrollment?.kind === 'source-defender' && enrollment.actor === target ? enrollment.server.deref() : undefined
  if (!server)
    throw Object.assign(new Error('Selected NPC does not own independent melee impacts'), {
      code: 'UNSUPPORTED_SOURCE_PC_RELEASE',
      targetId: target.sourcePath,
    })
  _self.assertIndependentNpcMelee(target, draft)
  if (!server.hasIndependentNpcMelee(target)) return 1
  const source = readOriginalSourceActorState(o.resources, target, draft),
    vitals = source.resources
  if ((source.objectFlags & 0x400003) !== 0 || draft.objectIsOff(target.sourcePath) || vitals.life !== 'conscious')
    return 1
  const inputs = _self._p_sourcePcMeleeParameters(pc, draft)
  if (!inputs.canAct) return 1
  const weapon = inputs.weapon
  if (weapon) {
    const word = inputs.currentAid,
      art = readOriginalPcAttackArt(_self._p_pcMotionContent!, word)
    check(
      (word & 15) === 2 && ((word >>> 14) & 31) === art.actionFrame,
      'dagger damage requires its actual action frame',
    )
  }

  const defender = _self._p_pcStrikeInvocation?.targetRead
  check(defender?.actor() === target, 'Independent melee requires the selected NPC input owner')
  const worn = readSourceDefenderArmor(defender)
  const armor = readAuthorityResourceSourceNpcArmorClass(o.resources, target, draft)
  const defense = originalCritterArmorClass({
    guard: fn => draft.guard(fn),
    baseArmorClass: () => armor.base,
    worn: slot => worn.find(item => item.slot === slot)?.id ?? null,
    objectType: () => 7,
    armorAdjustment: id => worn.find(item => item.id === id)!.armorClass,
    // The defender reader applied the wearer's aptitude to each armor item.
    armorMagicAdjustment: id => worn.find(item => item.id === id)!.adjustedMagicArmorClass,
    adjustedMagicValue: (_id, value) => value,
    foldArmorEffects: value => foldOriginalResourceEffects(value, 10, armor.effects),
    effectiveArmorAdjustment: () => originalNpcArmorClassStat(armor),
  })
  const chance = inputs.melee.chance,
    hitBonus = weapon?.integers.WEAPON_BONUS_TO_HIT ?? 0
  const strengthPenalty = weapon ? 5 * Math.max(0, weapon.integers.WEAPON_MIN_STRENGTH - inputs.strength) : 0
  if (
    draft.random(1, 100) + Math.trunc((Math.trunc(defense / 2) * chance) / 100) + strengthPenalty - hitBonus >
    chance
  )
    return 1
  const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, target, 1, draft)
  check(
    defender.intArrayField(target, 0xdd, 1) === terms.packed,
    'Independent Dodge requires the selected NPC skill word',
  )
  const dodgeFacts = originalSourceCombatSkillFacts(terms, false)
  const dodge = performOriginalDodge(
    {
      guard: fn => draft.guard(fn),
      processingMode: () => _self._p_attackProcessingGate.value,
      chance: () => originalNpcCombatSkillChance(dodgeFacts),
      training: () => dodgeFacts.training,
      objectType: () => source.type,
      intField: (_id, field) => defender.intField(target, field),
      unconscious: () =>
        originalCritterIsUnconscious(target, {
          guard: fn => draft.guard(fn),
          objectType: () => source.type,
          critterFlags: () => defender.intField(target, 0xda),
          currentFatigue: () => vitals.fatiguePoints,
        }),
      foldSpecial: (_id, special, value) =>
        readAuthorityResourceSourceSpecialFold(o.resources, target, special, value, draft).value,
      roll: (min, max) => draft.random(min, max),
    },
    target.sourcePath,
  )
  if (!dodge.nativeReturn) return 1
  if (dodge.flags & 1) {
    server.stagePcStrikeDodge(_self, target, draft)
    // A critical dodge consumes the counterattack roll even at training 0.
    // The independent body does not yet own an outgoing counterattack.
    if (dodge.flags & 0x10) draft.random(1, 100)
    return 1
  }
  const bonus = readAuthorityResourceSourcePcDamageBonus(o.resources, pc, draft)
  const damage = (channel: 0 | 4) => {
    const unused = (): never => {
      throw Error('Independent melee reached an unsupported damage branch')
    }
    const range = originalWeaponDamageRange(
      {
        guard: fn => draft.guard(fn),
        intField: (id, field) => {
          check(weapon && id === weapon.objectId && field === 0x14f, 'actual dagger type required')
          return 5
        },
        intArrayField: (id, field, index) => {
          check(
            weapon && id === weapon.objectId && (field === 0x74 || field === 0x75 || field === 0x76),
            'actual dagger damage field required',
          )
          return (
            field === 0x74 ? weapon.damageLower : field === 0x75 ? weapon.damageUpper : weapon.magicDamageAdjustment
          ).nativeValues[index]!
        },
        damageBonus: () => bonus,
        meleeDamagePercent: () => 100,
        worn: () => null,
        hasNaturalAttacks: () => 0,
        naturalAttackDamage: unused,
        effectiveItemWeight: unused,
        adjustedMagicValue: (_id, _attacker, value) => {
          check(value === 0, 'dagger magic damage is unsupported')
          return 0
        },
      },
      inputs.weaponId,
      pc.sourcePath,
      channel,
      2,
      0,
    )
    return draft.random(range.minimum, range.maximum)
  }
  const route = (require('../AuthorityServer') as typeof import('../AuthorityServer')).applyAuthorityIndependentNpcMelee
  if (route(server, _self, pc, target, damage(0), damage(4), draft) && weapon) {
    // The weapon's empty item spell list clears the native trigger source.
    const work = _self._p_pcStrikeInvocation!.work
    work.combatAfter = animationFreeze({ ...work.combatAfter, itemTriggerSourceLow: 0, itemTriggerSourceHigh: 0 })
  }
  return 1
}

export function _m__p_assertPcStrikeTarget(_self: AuthorityOriginalSpellWorld, target: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation,
    c = inv?.context
  check(
    inv &&
      c &&
      inv.draft === draft &&
      inv.work === _self._p_animationWork &&
      c.frame.goal === 19 &&
      c.state.currentState === 7,
    'actual PC strike release required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const selected = animationApply(animationReferenceResolve, o.references, [c.frame.target])
  check(
    selected?.entity === target && target.map === o.map && c.frame.hitLocation !== -1,
    'PC strike release target changed',
  )
  readOriginalAttackReleaseScope(c)
}
