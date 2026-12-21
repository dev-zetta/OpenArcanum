import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  stageAuthorityOriginalActorStun,
  acceptsAuthorityOriginalActorStunRead,
} from '../AuthorityOriginalActorAnimation'
import {
  requestOriginalKnockdown,
  runOriginalKnockdownWornHooks,
  beginOriginalKnockdownAnimation,
  beginOriginalGetUpAnimation,
  originalKnockdownConscious,
  updateOriginalKnockdownAnimation,
  type OriginalKnockdownAnimationHost,
} from '../../combat/OriginalKnockdown'
import {
  readOriginalPcKnockdownArt,
  readOriginalPcKnockdownDelta,
} from '../OriginalPcMotionContent'
import {
  stageAuthorityOriginalPcKnockdown,
  readAuthorityOriginalPcKnockdownAidWork,
} from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthoritySourcePcDeathClaim,
} from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityResourceOriginalPcDeath,
} from '../AuthorityResources'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  requestOriginalStun,
  beginOriginalStunAnimation,
  updateOriginalStunAnimation,
  finishOriginalStunCycle,
  cleanupOriginalStunAnimation,
  type OriginalStunAnimationHost,
} from '../../combat/OriginalStun'
import {
  createOriginalStunGoalRun,
  stepOriginalStunGoalRun,
  ORIGINAL_STUN_RUN_TABLE,
  type OriginalStunGoalContext,
  type OriginalStunGoalHost,
} from '../OriginalStunGoalRun'
import {
  requestOriginalFidget,
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackInputs,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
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
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'

import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
} from '../OriginalNpcCombatArtContent'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import {
  readInventoryNativePlanningHeld,
} from '../InventoryOwnership'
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
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  patchOriginalStunGoalCycles,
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
  assertAuthorityOriginalPcCombatStandPose,
} from '../AuthorityOriginalPcMotion'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcConstitution,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid, {
  stageAuthorityOriginalPcStun,
  readAuthorityOriginalPcStunAidWork,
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
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakGet,
  check,
  npcAppend,
  type AnimationWork,
  type PcActionCell,
  type PcAttackCancellation,
  type StunCell,
} from './support'
import {
  attackPositionInvalidate,
  fidgetCapture,
  fidgetDestroyed,
  fidgetPeek,
  pcCombatExit,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_requestPcIncomingKnockdown(_self: AuthorityOriginalSpellWorld, 
  attacker: AuthorityEntity,
  context: OriginalCombatContext,
  draft: ScriptTransactionDraft,
  validate: () => void,
  worn: (slot: AuthorityOriginalSourceAttackWornSlot) => AuthorityEntity | null,
  itemSpell: (item: AuthorityEntity) => number,
): void {
  const { options: o, owned } = _self._p_scope(),
    w = _self._p_animationWork
  validate()
  check(
    w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      attacker !== o.player &&
      context.attackerId === attacker.sourcePath &&
      context.targetId === o.player.sourcePath &&
      (context.damageFlags & 0x80) !== 0 &&
      !_self._p_pcIncomingKnockdown,
    'actual incoming NPC knockdown damage required',
  )
  check(
    o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent,
    'actual realtime PC knockdown owners required',
  )
  const incoming = animationFreeze({ work: w, draft, attacker, context, validate }),
    event = w.plan.view().inFlight
  check(event, 'actual selected incoming damage event required')
  _self._p_pcIncomingKnockdown = incoming
  const live = () => {
      check(
        _self._p_pcIncomingKnockdown === incoming &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft,
        'incoming knockdown request expired',
      )
      validate()
      const current = w.plan.view().inFlight
      check(
        current &&
          current.eventId === event.eventId &&
          current.slot === event.slot &&
          current.generation === event.generation &&
          current.allocationSerial === event.allocationSerial,
        'incoming knockdown must retain its actual NPC event',
      )
    },
    same = (id: string) => {
      live()
      check(id === o.player.sourcePath, 'actual incoming knockdown player required')
    },
    self = animationApply(animationReferenceHandle, o.references, [o.player])
  try {
    check(
      self && animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
      'actual incoming PC Reference required',
    )
    const items = new Map<string, AuthorityEntity>()
    runOriginalKnockdownWornHooks(
      {
        guard: fn => draft.guard(fn),
        objectType: id => {
          live()
          check(id === attacker.sourcePath || id === o.player.sourcePath, 'actual knockdown worn actor required')
          return id === o.player.sourcePath ? 15 : 16
        },
        worn: (id, slot) => {
          live()
          if (id === attacker.sourcePath) {
            const item = worn(slot as AuthorityOriginalSourceAttackWornSlot)
            if (item) items.set(item.sourcePath, item)
            return item?.sourcePath ?? null
          }
          same(id)
          const raw = createAuthorityRawPlanningData()
          try {
            const held = readInventoryNativePlanningHeld(o.ownership, raw, o.player, draft)
            check(
              !held.items.some(item => item.invLocation === slot),
              'PC knockdown worn effect requires its actual item writer',
            )
            assertAuthorityRawPlanningData(raw)
            return null
          } finally {
            disposeAuthorityRawPlanningData(raw)
          }
        },
        itemEffect: (id, wearer, other, mask) => {
          live()
          const item = items.get(id)
          check(
            item && wearer === attacker.sourcePath && other === o.player.sourcePath && mask === 0x80000,
            'actual incoming attacker item trigger required',
          )
          //4CB800 ->4CB830:10000 in the first spell field returns before
          //lookup/RNG/casting, but still clears both trigger-source DWORDs.
          check(itemSpell(item) === 10000, 'knockdown item-trigger spell requires its original effect owner')
          w.combatAfter = animationFreeze({
            ..._self.sourceCombatState(draft),
            itemTriggerSourceLow: 0,
            itemTriggerSourceHigh: 0,
          })
        },
      },
      attacker.sourcePath,
      o.player.sourcePath,
    )
    const headers: OriginalActorGoalHeader[] = [
        ORIGINAL_FIDGET_GOAL_HEADER,
        ...([18, 19, 62, 63] as const).map(goal => {
          const h = readOriginalAttackGoalTable(goal).header
          return animationFreeze({
            goal,
            priority: h[1]!,
            header8: h[2]!,
            aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
          })
        }),
      ],
      slots = () => {
        live()
        return w.plan.cells(o.player.sourcePath).map(cell => {
          if (cell.lane === 'fidget') {
            const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
            check(f && f.actor.deref() === o.player, 'actual incoming PC fidget required')
            _self._p_assertFidget(f, w.plan.cells())
            return animationFreeze({
              slot: cell.slot,
              idSlot: cell.slot,
              flags: f.state.flags,
              goalDepth: 0,
              actor: self,
              rootGoal: 2,
              currentGoal: 2,
            })
          }
          const row = w.pcActionsAfter.find(row => row.common.key === cell.key)
          check(
            row &&
              (row.kind === 'attack' || row.kind === 'knockdown') &&
              row.state.active &&
              row.state.process === null &&
              row.state.frames.length === 1,
            'incoming knockdown reached a PC goal requiring its defining cleanup owner',
          )
          _self._p_assertPcAction(row, w.plan.cells())
          return animationFreeze({
            slot: cell.slot,
            idSlot: cell.slot,
            flags: row.state.flags,
            goalDepth: row.state.frames.length - 1,
            actor: self,
            rootGoal: row.state.frames[0]!.goal,
            currentGoal: row.state.frames.at(-1)!.goal,
          })
        })
      },
      interrupt = (priority: number, secondary: number, forced: 0 | 1) =>
        interruptOriginalActorGoalSlots(self, priority, secondary, forced, {
          guard: fn => draft.guard(fn),
          legacyNetworkFlags: () => {
            live()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          slots,
          interrupt: (slot, p) => {
            live()
            const actual = slots().find(row => row.slot === slot.slot),
              cell = w.plan.cells(o.player.sourcePath).find(cell => cell.slot === slot.slot)
            check(
              actual && cell && actual.flags === slot.flags && actual.currentGoal === slot.currentGoal,
              'actual incoming PC arbitration member required',
            )
            const result = decideOriginalActorGoalInterrupt(actual, p, 0, event.slot, headers)
            if (result.nativeReturn === 0) return 0
            if (result.action === 'keep-header8') return 1
            check(
              result.action === 'cancel-and-cleanup',
              'incoming NPC damage cannot mark an unrelated current PC callback',
            )
            if (cell.lane === 'fidget') {
              const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
              check(f, 'actual PC fidget cleanup required')
              _self._p_interruptPcFidget(w, f, draft)
            } else {
              const row = w.pcActionsAfter.find(row => row.common.key === cell.key)
              check(row, 'actual PC action cleanup required')
              _self._p_interruptPcAction(w, row, draft)
            }
            live()
            return 1
          },
        })
    let data: OriginalInitializedActorGoalData | null = null
    requestOriginalKnockdown(
      {
        guard: fn => draft.guard(fn),
        currentAid: id => {
          same(id)
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        },
        artAnimation: originalCurrentAidAnimation,
        dead: id => {
          same(id)
          return originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints)
        },
        interrupt: (id, priority) => {
          same(id)
          return interrupt(priority, 0, 0)
        },
        initialize: (id, goal) => {
          same(id)
          check(goal === 62 && !data, 'actual incoming62 initializer required')
          data = initializeOriginalActorGoalData(self, goal)
          const h = readOriginalAttackGoalTable(goal).header
          return interrupt(h[1]!, h[2]!, 1)
        },
        register: () => {
          live()
          check(data, 'actual incoming initialized62 DATA required')
          return _self._p_registerPcAction(w, o.player, data, draft) ? 1 : 0
        },
      },
      o.player.sourcePath,
    )
    live()
  } finally {
    _self._p_pcIncomingKnockdown = null
  }
}

export function _m__p_requestPcSelfKnockdown(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
  live: () => void,
  mark: (flags: number) => void,
  registered: (cell: PcActionCell | null) => void,
): void {
  const { options: o, owned } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation,
    claim = _self._p_pcSelfMeleeDamage
  check(
    claim &&
      claim.claimed &&
      claim.work === w &&
      claim.row === row &&
      claim.draft === draft &&
      inv?.context === c &&
      claim.releaseToken === inv.token &&
      (claim.context.damageFlags & 0x80) !== 0,
    'actual self-hit knockdown invocation required',
  )
  live()
  check(
    o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'actual realtime knockdown required',
  )
  const same = (id: string) => {
      live()
      check(id === o.player.sourcePath, 'actual player knockdown subject required')
    },
    self = row.data.self
  // Both original scans read the current inventory afresh. This first live
  // slice is the genuinely unworn player; equipped effects remain explicit.
  runOriginalKnockdownWornHooks(
    {
      guard: fn => draft.guard(fn),
      objectType: id => {
        same(id)
        return 15
      },
      worn: (id, slot) => {
        same(id)
        check(slot >= 1000 && slot <= 1008, 'actual worn slot required')
        const raw = createAuthorityRawPlanningData()
        try {
          const held = readInventoryNativePlanningHeld(o.ownership, raw, o.player, draft)
          check(
            !held.items.some(item => item.invLocation === slot),
            'knockdown worn item effect requires its defining owner',
          )
          assertAuthorityRawPlanningData(raw)
          return null
        } finally {
          disposeAuthorityRawPlanningData(raw)
        }
      },
      itemEffect: () => {
        check(false, 'unworn knockdown cannot issue an item effect')
      },
    },
    o.player.sourcePath,
    o.player.sourcePath,
  )
  const headers = ([18, 19, 62, 63] as const).map(goal => {
      const h = readOriginalAttackGoalTable(goal).header
      return animationFreeze({
        goal,
        priority: h[1]!,
        header8: h[2]!,
        aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
      })
    }),
    slots = () => {
      live()
      return w.plan.cells(o.player.sourcePath).map(cell => {
        check(
          cell.key === row.common.key && cell.lane === 'attack' && w.pcActionsAfter.includes(row),
          'self-hit interruption reached another PC goal owner',
        )
        _self._p_assertPcAction(row, w.plan.cells())
        check(c.frame === c.state.frames[c.depth] && c.frame.goal === 19, 'actual executing release frame required')
        return animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: c.state.flags,
          goalDepth: c.state.frames.length - 1,
          actor: self,
          rootGoal: c.state.frames[0]!.goal,
          currentGoal: c.frame.goal,
        })
      })
    },
    interrupt = (priority: number, secondary: number, forced: 0 | 1) =>
      interruptOriginalActorGoalSlots(self, priority, secondary, forced, {
        guard: fn => draft.guard(fn),
        legacyNetworkFlags: () => {
          live()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        slots,
        interrupt: (slot, p) => {
          live()
          const actual = slots().find(value => value.slot === slot.slot)
          check(
            actual && actual.flags === slot.flags && actual.currentGoal === slot.currentGoal,
            'actual current PC arbitration prefix required',
          )
          const event = w.plan.view().inFlight
          check(
            event &&
              event.slot === row.common.slot &&
              event.generation === row.common.generation &&
              event.allocationSerial === row.common.allocationSerial,
            'actual selected release slot required',
          )
          const result = decideOriginalActorGoalInterrupt(actual, p, 0, event.slot, headers)
          if (result.nativeReturn === 0) return 0
          if (result.action === 'keep-header8') return 1
          check(result.action === 'mark-current', 'self-hit must defer its own cleanup')
          mark(result.flags)
          live()
          return 1
        },
      })
  let data: OriginalInitializedActorGoalData | null = null,
    cell: PcActionCell | null = null
  const result = requestOriginalKnockdown(
    {
      guard: fn => draft.guard(fn),
      currentAid: id => {
        same(id)
        return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
      },
      artAnimation: originalCurrentAidAnimation,
      dead: id => {
        same(id)
        return originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints)
      },
      interrupt: (id, priority) => {
        same(id)
        return interrupt(priority, 0, 0)
      },
      initialize: (id, goal) => {
        same(id)
        check(goal === 62 && !data, 'actual once-only62 initializer required')
        data = initializeOriginalActorGoalData(self, goal)
        const table = readOriginalAttackGoalTable(goal)
        return interrupt(table.header[1]!, table.header[2]!, 1)
      },
      register: () => {
        live()
        check(data, 'actual initialized62 DATA required')
        cell = _self._p_registerPcAction(w, o.player, data, draft)
        registered(cell)
        return cell ? 1 : 0
      },
    },
    o.player.sourcePath,
  )
  check(result === 1 && cell, 'self-hit knockdown requires its registered actual continuation')
  live()
}

export function _m__p_pcKnockdownContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
  c?: OriginalAttackGoalContext,
  external?: PcAttackCancellation,
): void {
  const { options: o } = _self._p_scope(),
    inv = _self._p_pcKnockdownInvocation
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      !_self._p_animationRestore &&
      row.kind === 'knockdown' &&
      w.pcActionsAfter.includes(row),
    'actual selected PC knockdown Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertPcAction(row, w.plan.cells())
  const event = w.plan.view().inFlight
  if (external) _self._p_pcKnockdownCancellationContext(external, w, row, draft)
  else
    check(
      event &&
        event.slot === row.common.slot &&
        event.generation === row.common.generation &&
        event.allocationSerial === row.common.allocationSerial,
      'actual selected PC knockdown event required',
    )
  check(
    _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      readAuthorityResourceActor(o.resources, o.player, draft).profile === 'original-pc64',
    'actual knockdown Source owners required',
  )
  if (c)
    check(
      inv?.context === c &&
        c.state.actorId === o.player.sourcePath &&
        c.frame === c.state.frames[c.depth] &&
        (c.frame.goal === 62 || c.frame.goal === 63) &&
        c.frame.self.low === row.data.self.low &&
        c.frame.self.high === row.data.self.high,
      'actual62/63 callback frame required',
    )
}

export function _m_sourcePcKnockdownAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const transfer = _self._p_pcProneTransition
  if (transfer) {
    const { options: o, owned } = _self._p_scope(),
      w = transfer.work,
      inv = _self._p_pcKnockdownInvocation,
      content = _self._p_pcMotionContent
    check(
      transfer.token === token &&
        transfer.draft === draft &&
        owner === owned.aid &&
        content &&
        _self._p_animationWork === w &&
        w.phase === 'preparing' &&
        w.draft.deref() === draft,
      'actual prone-body transfer required',
    )
    if (transfer.mode === 'prone')
      check(
        inv?.work === w &&
          inv.cell === transfer.row &&
          transfer.row.state.frames.length === 0 &&
          transfer.row.state.process?.phase === 'post-interrupt' &&
          transfer.row.data.goalType === 62 &&
          _self._p_pcRetainsProneLife(draft),
        'actual completed unconscious or vetoed FallDown required',
      )
    else {
      const wake = _self._p_pcRecoveryWake
      check(
        wake?.work === w &&
          wake.draft === draft &&
          w.pcActionsAfter.includes(transfer.row) &&
          transfer.row.data.goalType === 63 &&
          transfer.previousCell === wake.bodyCell &&
          (wake.prone || (wake.fall && wake.retired)) &&
          !w.plan.cells().some(row => row.key === transfer.previousCell),
        'actual initialized wake GetUp and retired prior owner required',
      )
      wake.review()
    }
    const c = transfer.row.common
    return animationFreeze({
      operation: transfer.mode,
      actor: o.player,
      content,
      cell: c.key as object,
      beforeWord: transfer.word,
      afterWord: transfer.word,
      expectedWord: transfer.word,
      origin: animationFreeze({
        slot: c.slot,
        generation: c.generation,
        allocationSerial: c.allocationSerial,
        lane: 'knockdown' as const,
        subject: o.player.sourcePath,
      }),
      previousCell: transfer.previousCell,
      combatExit: null,
    })
  }
  const inv = _self._p_pcKnockdownInvocation,
    q = _self._p_pcKnockdownAidClaim,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv?.context &&
      q &&
      content &&
      q.owner === owner &&
      owned.aid === owner &&
      inv.token === token &&
      q.token === token &&
      inv.draft === draft &&
      inv.operation,
    'actual transient PC knockdown word claim required',
  )
  _self._p_pcKnockdownContext(inv.work, inv.cell, draft, inv.context, inv.external)
  const c = inv.context,
    callback = readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback
  check(
    inv.operation === 'cleanup'
      ? ['pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(c.state.process?.phase ?? '') &&
          c.frame.goal === 63
      : c.state.process?.phase === 'callback' &&
          (inv.operation === 'advance' ? callback === 0x42cc80 : callback === 0x42e4b0 || callback === 0x42e590),
    'actual knockdown callback word phase required',
  )
  const combatExit =
    inv.operation === 'cleanup' && _self._p_pcDeathCleanup?.before.common.key === inv.cell.common.key
      ? inv.work.pcCombatExit
      : null
  if (combatExit) {
    const death = _self._p_pcDefaultDeath
    check(
      death && death.draft === draft && death.native === combatExit.native && inv.external,
      'actual default-death GetUp exit cleanup required',
    )
    readAuthoritySourcePcDeathClaim(death.coordinator, _self, death.native, death.token, draft)
  }
  return animationFreeze({
    operation: inv.operation,
    actor: o.player,
    content,
    cell: inv.cell.common.key as object,
    beforeWord: q.beforeWord,
    afterWord: q.afterWord,
    expectedWord: q.expectedWord,
    origin: undefined,
    previousCell: undefined,
    combatExit,
  })
}

export function _m__p_transferPcProneWord(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
  mode: 'prone' | 'handoff',
  previousCell: object | null = null,
): void {
  const { options: o, owned } = _self._p_scope(),
    word = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
    token = animationFreeze({})
  check(!_self._p_pcProneTransition && originalCurrentAidAnimation(word) === 7, 'actual FallDown body transfer required')
  const clip = readOriginalPcKnockdownArt(_self._p_pcMotionContent!, word)
  if (mode === 'prone') check(((word >>> 14) & 31) === clip.framesPerRotation - 1, 'completed FallDown body required')
  _self._p_pcProneTransition = animationFreeze({ token, work: w, row, draft, word, mode, previousCell })
  try {
    check(stageAuthorityOriginalPcKnockdown(owned.aid, _self, token, draft), 'actual prone body must remain live')
  } finally {
    _self._p_pcProneTransition = null
  }
  w.pcKnockdownPresentation = animationFreeze([
    animationFreeze({ beforeWord: word, afterWord: word, cell: row.common.key as object, semantic: false }),
  ])
  _self._p_retainPcKnockdownServices(w, draft)
}

export function _m__p_pcRetainsProneLife(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
  const { options: o } = _self._p_scope(),
    r = readAuthorityResourceActor(o.resources, o.player, draft)
  if (r.life === 'unconscious')
    return (
      require('../AuthorityResources') as typeof import('../AuthorityResources')
    ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft)
  return (
    r.life === 'dead' &&
    r.fatiguePoints < 1 &&
    readAuthorityResourceOriginalPcDeath(o.resources, o.player, draft).outcome === 'vetoed'
  )
}

export function _m__p_stagePcKnockdownWord(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft): void {
  const inv = _self._p_pcKnockdownInvocation,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv?.context && inv.operation && content && inv.draft === draft && !_self._p_pcKnockdownAidClaim,
    'actual unreserved knockdown writer required',
  )
  const { work: w, cell: row, context: c, operation } = inv
  _self._p_pcKnockdownContext(w, row, draft, c, inv.external)
  const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
    expectedWord =
      operation === 'cleanup'
        ? originalAttackStandingWord(beforeWord, 0)
        : operation === 'begin'
          ? (originalCurrentAidAnimationChange(beforeWord, c.frame.goal === 62 ? 7 : 8).aid & ~0x7c000) >>> 0
          : ((beforeWord & ~0x7c000) | ((((beforeWord >>> 14) & 31) + 1) << 14)) >>> 0
  check(aid === expectedWord, 'actual derived PC knockdown word required')
  if (operation !== 'cleanup') {
    const delta = readOriginalPcKnockdownDelta(content, aid)
    readOriginalPcKnockdownArt(content, aid)
    check(delta[0] === 0 && delta[1] === 0, 'nonzero knockdown motion needs its physical offset writer')
  } else if (aid & 1) readOriginalPcCombatStandArt(content, aid)
  else readOriginalPcUnarmedStandArt(content, aid)
  const q = animationFreeze({ owner: owned.aid, token: inv.token, beforeWord, afterWord: aid, expectedWord })
  _self._p_pcKnockdownAidClaim = q
  try {
    check(
      stageAuthorityOriginalPcKnockdown(owned.aid, _self, inv.token, draft),
      'destroyed PC cannot install knockdown artwork',
    )
  } finally {
    _self._p_pcKnockdownAidClaim = null
  }
  const actual = readAuthorityOriginalPcKnockdownAidWork(owned.aid, _self, draft),
    prior = w.pcKnockdownPresentation[0]
  check(
    actual &&
      actual.cell === row.common.key &&
      actual.afterWord === aid &&
      (!prior || (prior.cell === row.common.key && prior.afterWord === beforeWord)) &&
      !w.pcStrikePresentation.length &&
      !w.pcStunPresentation.length &&
      !w.pcDeathPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !w.pcAttackPresentation.length &&
      !w.attackPresentation,
    'actual separate knockdown presentation Work required',
  )
  w.pcKnockdownPresentation = animationFreeze([
    animationFreeze({
      beforeWord: prior?.beforeWord ?? beforeWord,
      afterWord: aid,
      cell: row.common.key as object,
      semantic: operation !== 'advance',
      ...(operation === 'cleanup' ? { cleanup: true } : {}),
    }),
  ])
  _self._p_retainPcKnockdownServices(w, draft)
}

export function _m__p_stepPcKnockdown(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
  external?: PcAttackCancellation,
) {
  _self._p_pcKnockdownContext(w, row, draft, undefined, external)
  const { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent!,
    id = o.player.sourcePath
  check(!_self._p_pcKnockdownInvocation, 'PC knockdown callbacks are nonreentrant')
  const inv = {
    token: animationFreeze({}),
    work: w,
    cell: row,
    draft,
    context: null as OriginalAttackGoalContext | null,
    operation: null as 'begin' | 'advance' | 'cleanup' | null,
    ...(external ? { external } : {}),
  }
  _self._p_pcKnockdownInvocation = inv
  let retired = false
  const live = () => {
      check(_self._p_pcKnockdownInvocation === inv, 'PC knockdown invocation expired')
      if (!retired) _self._p_pcKnockdownContext(w, row, draft, undefined, external)
      else {
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft &&
            !w.pcActionsAfter.includes(row) &&
            !w.plan.cells().some(cell => cell.key === row.common.key) &&
            (external || w.plan.view().inFlight === null),
          'actual knockdown retirement required',
        )
        if (external) {
          check(_self._p_pcKnockdownCancellation === external, 'actual knockdown retirement required')
          _self._p_reviewPcActionInterruption(w, external.before, draft)
        }
      }
    },
    same = (who: string | null) => {
      live()
      check(who === id, 'actual PC knockdown actor required')
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original PC knockdown: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_PC_KNOCKDOWN',
          operation: name,
        })
      },
    validate = (c: OriginalAttackGoalContext) => {
      inv.context = c
      live()
      _self._p_pcKnockdownContext(w, row, draft, c, inv.external)
    },
    current = () => {
      live()
      return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
    },
    words = () => {
      live()
      return _self.sourceActorWords(o.resources, o.player, draft)
    },
    resources = () => {
      live()
      return readAuthorityResourceActor(o.resources, o.player, draft)
    },
    state = () => {
      live()
      return readOriginalSpellActorState(o.resources, o.player, draft)
    },
    field = (who: string | null, key: number) => {
      same(who)
      if (key === 1) return current()
      if (key === 0x13) return state().objectFlags
      if (key === 0x14f) return state().type
      if (key === 0x14) return words().spellFlags
      if (key === 0xda) return words().critterFlags
      if (key === 0xdb) return words().critterFlags2
      return missing('field ' + key.toString(16))()
    },
    animation = (c: OriginalAttackGoalContext, operation: 'begin' | 'advance' | 'conscious') => {
      validate(c)
      inv.operation = operation === 'conscious' ? null : operation
      const host: OriginalKnockdownAnimationHost = {
        guard: fn => draft.guard(fn),
        assertion: missing('native assertion'),
        debugBreak: missing('debug break'),
        nullAnimationWarning: missing('NULL animation'),
        currentAid: who => {
          same(who)
          return current()
        },
        setAnimation: (aid, number) => {
          check(aid === current(), 'actual current knockdown word required')
          const next = originalCurrentAidAnimationChange(aid, number)
          check(!next.rangeExceeded, 'knockdown ART range exceeded')
          return next.aid
        },
        setFrame: (aid, frame) => {
          check(frame === 0, 'actual frame0 required')
          return (aid & ~0x7c000) >>> 0
        },
        setCurrentAid: (who, aid) => {
          same(who)
          _self._p_stagePcKnockdownWord(aid, draft)
        },
        setFrameAid: aid => {
          validate(c)
          check(aid === current(), 'actual installed knockdown frame48 required')
          c.frame.animationAid = aid
        },
        clip: aid => {
          validate(c)
          const clip = readOriginalPcKnockdownArt(content, aid)
          return animationFreeze({
            framesPerSecond: clip.rawFps,
            frameCount: clip.framesPerRotation,
            actionFrame: clip.actionFrame,
          })
        },
        failedClip: missing('verified ART lookup'),
        setFrameInterval: value => {
          validate(c)
          c.state.frameIntervalMs = value
        },
        slotFlags: () => c.state.flags,
        setSlotFlags: value => {
          validate(c)
          c.state.flags = value
        },
        canAct: who => {
          same(who)
          const r = resources(),
            s = state()
          return (
            originalCritterCanAct(o.player, {
              guard: fn => draft.guard(fn),
              objectFlags: () => s.objectFlags,
              objectType: () => s.type,
              critterFlags: () => words().critterFlags,
              spellFlags: () => words().spellFlags,
              currentHp: () => r.hitPoints,
              currentFatigue: () => r.fatiguePoints,
            }) !== 0
          )
        },
        unconscious: who => {
          same(who)
          return originalCritterIsUnconscious(o.player, {
            guard: fn => draft.guard(fn),
            objectType: () => state().type,
            critterFlags: () => words().critterFlags,
            currentFatigue: () => resources().fatiguePoints,
          })
        },
        turnBased: () => {
          live()
          check(o.realtime === true && !_self._p_attackActionAccounting.active, 'actual realtime GetUp required')
          return false
        },
        activeTurnActor: missing('turn actor'),
        debitAction: missing('turn AP5'),
        spellFlags: who => {
          same(who)
          return words().spellFlags
        },
        objectType: who => {
          same(who)
          return state().type
        },
        critterFlags: who => {
          same(who)
          return words().critterFlags
        },
        critterFlags2: who => {
          same(who)
          return words().critterFlags2
        },
        artAnimation: originalCurrentAidAnimation,
        artFrame: aid => (aid >>> 14) & 31,
        lastFrameQuery: aid => {
          check(aid === current() && aid >>> 28 === 2, 'actual last-frame ART type query required')
        },
        incrementCurrentAid: who => {
          same(who)
          _self._p_stagePcKnockdownWord(((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0, draft)
        },
      }
      try {
        return operation === 'conscious'
          ? originalKnockdownConscious(host, id)
          : operation === 'advance'
            ? updateOriginalKnockdownAnimation(host, id)
            : c.frame.goal === 62
              ? beginOriginalKnockdownAnimation(host, id)
              : beginOriginalGetUpAnimation(host, id)
      } finally {
        inv.operation = null
      }
    },
    cleanup = (c: OriginalAttackGoalContext) => {
      validate(c)
      check(c.frame.goal === 63, 'actual GetUp cleanup required')
      inv.operation = 'cleanup'
      try {
        return originalAttackCleanup({
          guard: fn => draft.guard(fn),
          processingMode: () => _self._p_attackProcessingGate.value,
          legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          sourceId: () => id,
          slotFlags: () => c.state.flags,
          intField: field,
          concealed: who => ((field(who, 0xda) & 1) !== 0 ? 1 : 0),
          setCurrentAid: (who, aid) => {
            same(who)
            _self._p_stagePcKnockdownWord(aid, draft)
          },
          setScreenOffset: (who, x, y) => {
            same(who)
            check(
              x === 0 &&
                y === 0 &&
                (field(who, 0x13) & 0x200009) === 0 &&
                (field(who, 0x14) & 2) === 0 &&
                w.pcKnockdownPresentation[0]?.cleanup,
              'actual centered GetUp cleanup required',
            )
            animationApply(attackPositionInvalidate, o.overlayLights, [o.player, draft])
          },
          sendLegacyUpdate: missing('cleanup packet'),
          assertionFailed: missing('cleanup assertion'),
        })
      } finally {
        inv.operation = null
      }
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
        'actual inactive realtime action accounting required',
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
    resetPathOnPop: (c, control) => {
      validate(c)
      const scratch = w.plan.readScratch(row.common.key),
        path = { ...scratch.path }
      if ((control & 0x01000000) === 0) path.maximumSteps = 0
      if (control & 0x02000000) path.flags = 1
      w.plan.stageKnockdownScratch(row.common.key, animationFreeze({ ...scratch, path: animationFreeze(path) }))
    },
    resetPathOnTerminate: c => {
      validate(c)
      const scratch = w.plan.readScratch(row.common.key)
      w.plan.stageKnockdownScratch(
        row.common.key,
        animationFreeze({ ...scratch, path: animationFreeze({ ...scratch.path, maximumSteps: 0 }) }),
      )
    },
    goalAdded: c => {
      validate(c)
      check(readOriginalAttackGoalTable(c.frame.goal).header[4] === 0, 'actual zero knockdown contribution required')
    },
    goalRemoved: c => {
      validate(c)
      check(
        readOriginalAttackGoalTable(c.frame.goal).header[4] === 0,
        'actual zero knockdown contribution removal required',
      )
    },
    rawInterruptMode: who => {
      same(who)
      return _self._p_attackProcessingGate.value
    },
    cancelAnimationEvents: who => {
      same(who)
      w.plan.cancelEvents(row.common.key)
    },
    freeSlot: same,
    afterInterrupt: who => {
      same(who)
      check(
        !row.state.active && row.state.frames.length === 0 && row.state.process?.phase === 'post-interrupt',
        'actual knockdown retirement required',
      )
      if (_self._p_pcRetainsProneLife(draft) && row.data.goalType === 62 && originalCurrentAidAnimation(current()) === 7)
        _self._p_transferPcProneWord(w, row, draft, 'prone')
      w.plan.finishEvent(row.common.key)
      w.plan.release(row.common.key)
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
      retired = true
      live()
      continueOriginalActorAfterInterrupt({
        guard: fn => draft.guard(fn),
        sourceId: () => id,
        objectType: () => 15,
        localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
        combatMode: () => Number((words().critterFlags & 0x40000) !== 0),
        critterFlags2: () => words().critterFlags2,
        startFidget: who => {
          same(who)
          let data: OriginalInitializedActorGoalData | null = null
          requestOriginalFidget(who, {
            guard: fn => draft.guard(fn),
            legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            objectType: () => 15,
            assertionFailed: missing('post-GetUp idle assertion'),
            canStart: () => {
              const r = resources(),
                s = state()
              return originalCritterCanAct(o.player, {
                guard: fn => draft.guard(fn),
                objectFlags: () => s.objectFlags,
                objectType: () => s.type,
                critterFlags: () => words().critterFlags,
                spellFlags: () => words().spellFlags,
                currentHp: () => r.hitPoints,
                currentFatigue: () => r.fatiguePoints,
              })
            },
            isFidgeting: () =>
              Number(w.fidgetsAfter.some(cell => cell.actor.deref() === o.player && cell.state.active)),
            hasMainGoal: () => Number(w.plan.cells(id).length > 0),
            currentAid: current,
            artAnimation: originalCurrentAidAnimation,
            prepareGoal: (_who, goal) => {
              live()
              check(goal === 2 && !data, 'actual post-GetUp idle initializer required')
              return (data = initializeOriginalActorGoalData(row.data.self, goal))
            },
            addGoal: value => {
              live()
              check(data && value === data, 'actual initialized post-GetUp idle DATA required')
              return _self._p_registerFidget(w, o.player, data, draft)
            },
          })
        },
      })
    },
    budgetInterrupt: missing('callback budget'),
  }
  try {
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
          !retired && !result.state.active && result.state.frames.length === 0 && result.state.process === null,
          'actual external knockdown completion required',
        )
        w.plan.release(row.common.key)
        w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
        retired = true
        live()
      }
      check(
        retired && !result.state.active && result.state.frames.length === 0 && result.state.process === null,
        'actual completed GetUp retirement required',
      )
    } else {
      check(!retired, 'retired knockdown cannot continue')
      const scratch = w.plan.readScratch(row.common.key)
      if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
        w.plan.stageKnockdownScratch(
          row.common.key,
          animationFreeze({ ...scratch, frameIntervalMs: result.state.frameIntervalMs }),
        )
      const next: PcActionCell = animationFreeze({ ...row, state: result.state })
      _self._p_assertPcAction(next, w.plan.cells())
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(cell => (cell === row ? next : cell)))
      if (result.status === 'scheduled') {
        w.plan.schedule(row.common.key, result.state.dueNative)
        w.plan.finishEvent(row.common.key)
      }
    }
    return result
  } finally {
    _self._p_pcKnockdownAidClaim = null
    _self._p_pcKnockdownInvocation = null
  }
}

export function _m__p_requestNpcPcStrikeStun(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  pcRow: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
  context: OriginalCombatContext,
  validate: () => void,
  read: AuthorityOriginalSourceAttackReadScope,
): number | undefined {
  const { options: o } = _self._p_scope(),
    pc = _self._p_pcStrikeInvocation,
    damage = _self._p_pcStrikeDamage,
    actor = o.target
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
      (context.damageFlags & 0x40) !== 0 &&
      context.attackerId === o.player.sourcePath &&
      context.targetId === actor.sourcePath,
    'actual outgoing PC critical stun required',
  )
  const before = _self.sourceActorWords(o.resources, actor, draft).critterFlags
  if ((before & 0x20) !== 0 || (context.damageFlags & 0x180) !== 0) return undefined
  check(
    o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      !_self._p_npcCriticalRequest,
    'actual realtime NPC stun request required',
  )
  const request = animationFreeze({
    kind: 'stun' as const,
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
      validate()
      check(
        _self._p_npcCriticalRequest === request &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft &&
          _self._p_pcStrikeDamage === damage,
        'NPC stun request expired',
      )
    },
    same = (id: string) => {
      live()
      check(id === actor.sourcePath, 'actual NPC stun recipient required')
    }
  try {
    //4CBB80 scans only the victim, unlike knockdown's two ordered scans.
    for (let slot = 1000; slot <= 1008; slot++) {
      live()
      const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
      if (item) {
        check(read.intField(item, 100) === 10000, 'NPC stun worn spell requires its original caster')
        w.combatAfter = animationFreeze({
          ..._self.sourceCombatState(draft),
          itemTriggerSourceLow: 0,
          itemTriggerSourceHigh: 0,
        })
      }
    }
    const q = _self._p_defenderGoalSlots(w, actor)
    let data: OriginalInitializedActorGoalData | null = null
    const accepted = requestOriginalStun(
      {
        guard: fn => draft.guard(fn),
        active: id => {
          same(id)
          const r = read.resources(actor)
          return (
            originalCritterCanAct(actor, {
              guard: fn => draft.guard(fn),
              objectFlags: () => read.intField(actor, 0x13),
              objectType: () => 16,
              critterFlags: () => before,
              spellFlags: () => read.intField(actor, 0x14),
              currentHp: () => r.hitPoints,
              currentFatigue: () => r.fatiguePoints,
            }) !== 0
          )
        },
        interrupt: (id, priority) => {
          same(id)
          return _self._p_interruptNpcCriticalGoals(w, priority, 0, 0)
        },
        initialize: (id, goal) => {
          same(id)
          check(goal === 57 && !data, 'once-only NPC stun57 constructor required')
          data = initializeOriginalActorGoalData(q.handle, 57)
          const h = ORIGINAL_STUN_RUN_TABLE.header
          return _self._p_interruptNpcCriticalGoals(w, h[1]!, h[2]!, 1)
        },
        activateCombat: id => {
          same(id)
          check(
            (_self.sourceActorWords(o.resources, actor, draft).critterFlags & 0x40000) !== 0,
            'NPC stun combat entry requires its actual mode owner',
          )
        },
        endTurn: id => {
          same(id)
          check(!_self._p_impactPcPolicy.localTurnActorEnabled, 'NPC stun active turn needs its defining owner')
        },
        constitution: id => {
          same(id)
          return readAuthorityResourceSourceNpcConstitution(o.resources, actor, draft)
        },
        setCycles: value => {
          live()
          check(data, 'initialized NPC stun DATA required')
          data = patchOriginalStunGoalCycles(data, value)
        },
        register: () => {
          live()
          check(data, 'actual completed NPC stun DATA required')
          return _self._p_registerNpcStun(w, data, draft, read)
        },
      },
      actor.sourcePath,
    )
    live()
    return accepted ? (before | 0x20) >>> 0 : (before & ~0x20) >>> 0
  } finally {
    _self._p_npcCriticalRequest = null
  }
}

export function _m__p_registerNpcStun(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  data: OriginalInitializedActorGoalData,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
): 0 | 1 {
  const { options: o } = _self._p_scope(),
    actor = o.target,
    request = _self._p_npcCriticalRequest,
    enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
  check(
    request?.kind === 'stun' &&
      request.work === w &&
      request.draft === draft &&
      request.actor === actor &&
      request.read === read &&
      data.goalType === 57 &&
      data.knownWords[38] !== undefined,
    'actual NPC stun constructor required',
  )
  check(
    enrollment?.kind === 'native-impact' &&
      isOriginalNpcCombatArtContent(enrollment.content) &&
      !w.stunsAfter.some(row => row.actor.deref() === actor),
    'actual exclusive catalog-backed NPC stun required',
  )
  request.validate()
  check(
    animationApply(animationReferenceResolve, o.references, [data.self])?.entity === actor,
    'actual NPC stun self required',
  )
  if (animationApply(fidgetDestroyed, o.references, [data.self])) return 0
  readOriginalNpcCombatArtClip(
    enrollment.content,
    (originalCurrentAidAnimationChange(read.intField(actor, 1) >>> 0, 23).aid & ~0x7c000) >>> 0,
  )
  const remaining = _self._p_defenderGoalSlots(w, actor)
  for (const row of remaining.slots)
    if ((row.flags & 3) === 1 && row.goalDepth >= 0) {
      const h = remaining.headers.find(h => h.goal === row.rootGoal)
      check(h && h.header8 !== 0, 'NPC stun must finish primary cleanup before registration')
    }
  const key = w.plan.allocate('stun', actor.sourcePath)
  if (!key) return 0
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
    const notifications = animationFreeze(
      Array.from({ length: 5 }, (_, i) =>
        animationApply(fidgetCapture, o.references, [
          animationFreeze({ low: data.knownWords[2 + i * 2]!, high: data.knownWords[3 + i * 2]! }),
        ]),
      ),
    )
    const state = createOriginalStunGoalRun(
        actor.sourcePath,
        data,
        w.plan.view().clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      cell: StunCell = animationFreeze({
        state,
        common: w.plan.cell(key),
        actor: new WeakRef(actor),
        actorId: actor.sourcePath,
        stamp,
        data,
        notifications,
        dueNative: state.dueNative,
      })
    _self._p_assertNpcStun(cell, w.plan.cells())
    w.plan.schedule(key, state.dueNative)
    npcAppend(w.newStuns, cell)
    w.stunsAfter = animationFreeze([...w.stunsAfter, cell])
    stamp = undefined
    return 1
  } catch (error) {
    if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
    throw error
  }
}

export function _m__p_assertNpcStun(_self: AuthorityOriginalSpellWorld, f: StunCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(row => row.key === f.common.key)
  check(
    actor === o.target &&
      actor !== o.player &&
      f.actorId === actor.sourcePath &&
      f.state.actorId === f.actorId &&
      cell &&
      cell.lane === 'stun' &&
      cell.subject === f.actorId &&
      cell.slot === f.common.slot &&
      cell.generation === f.common.generation &&
      cell.allocationSerial === f.common.allocationSerial,
    'actual NPC stun/common allocation required',
  )
  check(
    (f.state.process === null || f.state.process.origin === 'event') &&
      f.data.goalType === 57 &&
      f.state.data.goalType === 57 &&
      f.state.data.self.low === f.data.self.low &&
      f.state.data.self.high === f.data.self.high &&
      f.notifications.length === 5,
    'actual NPC stun operands required',
  )
  for (const k of [4, 6, 8, 10])
    check(f.data.knownWords[k] === 0 && f.data.knownWords[k + 1] === 0, 'NPC stun extra operands must remain null')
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
    'NPC stun actor Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const h = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      saved = f.notifications[i]!,
      actual = animationApply(fidgetPeek, o.references, [h]) as OriginalNotificationWrites
    check(saved.currentHandle.low === h.low && saved.currentHandle.high === h.high, 'NPC stun notification changed')
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(saved.knownBytes).length &&
        keys.every(k => actual.knownBytes[Number(k)] === saved.knownBytes[Number(k)]),
      'NPC stun notification Source changed',
    )
  }
}

export function _m__p_npcStunContext(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft, c?: OriginalStunGoalContext): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      !_self._p_animationRestore &&
      w.stunsAfter.includes(f),
    'actual NPC stun Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertNpcStun(f, w.plan.cells())
  const event = w.plan.view().inFlight
  check(
    event &&
      event.slot === f.common.slot &&
      event.generation === f.common.generation &&
      event.allocationSerial === f.common.allocationSerial,
    'actual selected NPC stun event required',
  )
  if (c)
    check(
      c.state.actorId === o.target.sourcePath &&
        c.data === c.state.data &&
        c.data.goalType === 57 &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high,
      'actual NPC stun callback required',
    )
}

export function _m_readNpcStunWordClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) {
  const q = _self._p_defenderStunWord,
    inv = _self._p_npcStunInvocation
  check(
    q &&
      inv &&
      q.owner === owner &&
      owner === _self._p_actorAnimation &&
      q.grant === grant &&
      q.draft === draft &&
      inv.draft === draft &&
      inv.work === q.work,
    'actual NPC stun word claim required',
  )
  q.validate()
  return animationFreeze({
    actor: q.actor,
    word: q.word,
    ...(q.screenOffset ? { screenOffset: q.screenOffset } : {}),
  })
}

export function _m_acceptsNpcStunWordRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  check(
    _self._p_sourceAttack?.inputs === inputs && _self._p_options?.target === actor,
    'actual NPC stun Input tuple required',
  )
  const w = _self._p_animationWork,
    owner = _self._p_actorAnimation
  return !!(
    owner &&
    w &&
    w.phase === 'preparing' &&
    w.draft.deref() === draft &&
    acceptsAuthorityOriginalActorStunRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m__p_stepNpcStun(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft) {
  _self._p_npcStunContext(w, f, draft)
  const { options: o } = _self._p_scope(),
    actor = o.target,
    pair = _self._p_sourceAttack!,
    owner = _self._p_actorAnimation!,
    enrollment = _self._p_actorRotationEnrollments.get(f.actorId)
  check(
    enrollment?.kind === 'native-impact' && isOriginalNpcCombatArtContent(enrollment.content),
    'actual NPC stun content required',
  )
  const content = enrollment.content
  let retired = false,
    reading: AuthorityOriginalSourceAttackReadScope | null = null
  const live = (c?: OriginalStunGoalContext) => {
      if (!retired) _self._p_npcStunContext(w, f, draft, c)
      else
        check(
          _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft &&
            !w.stunsAfter.some(row => row.common.key === f.common.key) &&
            !w.plan.cells().some(row => row.key === f.common.key) &&
            w.plan.view().inFlight === null,
          'actual NPC stun retirement required',
        )
    },
    same = (id: string | null) => {
      live()
      check(id === f.actorId, 'actual NPC stun actor required')
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original NPC stun: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_STUN',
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
          check(read.target() === actor, 'actual NPC stun Source target required')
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
    flags = () => {
      live()
      return _self.sourceActorWords(o.resources, actor, draft).critterFlags
    },
    setFlags = (value: number) => {
      live()
      check(
        Number.isInteger(value) &&
          value >= 0 &&
          value <= 0xffffffff &&
          (value ^ flags()) === 0x20 &&
          (value & 0x20) === 0,
        'NPC stun may only clear its owned flag',
      )
      w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, f.actorId, { critterFlags: value })
    },
    write = (
      c: OriginalStunGoalContext,
      operation: 'begin' | 'advance' | 'cleanup',
      word: number,
      offset?: readonly [number, number],
    ) => {
      live(c)
      check(
        !_self._p_defenderStunWord && _self._p_npcStunInvocation?.context === c,
        'actual NPC stun writer invocation required',
      )
      check(
        operation === 'cleanup'
          ? ['forward-cleanup', 'reverse-cleanup'].includes(c.state.process?.phase ?? '')
          : c.state.process?.phase === 'callback' && c.state.currentState === (operation === 'begin' ? 4 : 1),
        'actual NPC stun callback phase required',
      )
      withRead(read => {
        const before = read.intField(actor, 1) >>> 0,
          expected =
            operation === 'begin'
              ? (originalCurrentAidAnimationChange(before, 23).aid & ~0x7c000) >>> 0
              : operation === 'advance'
                ? ((before & ~0x7c000) | ((((before >>> 14) & 31) + 1) << 14)) >>> 0
                : originalAttackStandingWord(before, (flags() & 1) !== 0 ? 5 : 0)
        check(word === (offset ? before : expected), 'NPC stun word differs from its original transformation')
        const clip = readOriginalNpcCombatArtClip(content, word),
          delta = clip.motions[(word >>> 11) & 7]?.[(word >>> 14) & 31]
        check(delta && delta[0] === 0 && delta[1] === 0, 'NPC stun motion needs its physical offset owner')
        if (offset)
          check(
            operation === 'cleanup' &&
              offset[0] === 0 &&
              offset[1] === 0 &&
              (read.intField(actor, 0x13) & 0x200008) === 0,
            'actual NPC stun centered cleanup required',
          )
        const grant = animationFreeze({})
        _self._p_defenderStunWord = animationFreeze({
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
          stageAuthorityOriginalActorStun(owner, _self, grant, draft)
        } finally {
          _self._p_defenderStunWord = null
        }
      })
    },
    body = (c: OriginalStunGoalContext, operation: 'begin' | 'update' | 'cleanup') => {
      live(c)
      check(!_self._p_npcStunInvocation, 'NPC stun callbacks are nonreentrant')
      _self._p_npcStunInvocation = { work: w, cell: f, context: c, draft, operation }
      try {
        if (operation === 'cleanup')
          return cleanupOriginalStunAnimation(
            {
              guard: fn => draft.guard(fn),
              mapClearing: () => {
                live(c)
                check(_self._p_attackProcessingGate.value === 0, 'actual active map required')
                return false
              },
              multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              assertion: missing('cleanup assertion'),
              debugBreak: missing('cleanup break'),
              slotFlags: () => c.state.flags,
              objectType: id => {
                same(id)
                return 16
              },
              currentAid: id => {
                same(id)
                return current()
              },
              concealed: id => {
                same(id)
                return (flags() & 1) !== 0
              },
              setIdleAnimation: (aid, animation) => {
                check(aid === current(), 'actual current NPC stun cleanup word required')
                return originalCurrentAidAnimationChange(aid, animation).aid
              },
              setFrame: (aid, frame) => {
                check(frame === 0, 'actual frame0 required')
                return (aid & ~0x7c000) >>> 0
              },
              setCurrentAid: (id, aid) => {
                same(id)
                write(c, 'cleanup', aid)
              },
              resetScreenOffset: (id, x, y) => {
                same(id)
                write(c, 'cleanup', current(), animationFreeze([x, y]) as readonly [number, number])
              },
              critterFlags: id => {
                same(id)
                return flags()
              },
              setCritterFlags: (id, value) => {
                same(id)
                setFlags(value)
              },
              notifyRemote: missing('legacy cleanup packet'),
            },
            f.actorId,
          )
        const host: OriginalStunAnimationHost = {
          guard: fn => draft.guard(fn),
          assertion: missing('animation assertion'),
          debugBreak: missing('animation break'),
          currentAid: id => {
            same(id)
            return current()
          },
          setAnimation: (aid, animation) => {
            check(aid === current() && animation === 23, 'actual Stunned selector required')
            return originalCurrentAidAnimationChange(aid, animation).aid
          },
          setFrame: (aid, frame) => {
            check(frame === 0, 'actual frame0 required')
            return (aid & ~0x7c000) >>> 0
          },
          setCurrentAid: (id, aid) => {
            same(id)
            write(c, 'begin', aid)
          },
          spellFlags: id => {
            same(id)
            return withRead(read => read.intField(actor, 0x14))
          },
          objectType: id => {
            same(id)
            return 16
          },
          critterFlags: id => {
            same(id)
            return flags()
          },
          artAnimation: originalCurrentAidAnimation,
          artFrame: aid => (aid >>> 14) & 31,
          clip: aid => {
            check(aid === current(), 'actual current NPC stun clip required')
            const clip = readOriginalNpcCombatArtClip(content, aid)
            return animationFreeze({
              framesPerSecond: clip.rawFps,
              frameCount: clip.framesPerRotation,
              actionFrame: clip.actionFrame,
            })
          },
          setFrameInterval: ms => {
            live(c)
            w.plan.stageStunFrameInterval(f.common.key, ms)
            c.state.frameIntervalMs = ms
          },
          slotFlags: () => c.state.flags,
          setSlotFlags: value => {
            c.state.flags = value
          },
          failedClip: missing('captured Stunned lookup'),
          lastFrameQuery: aid => {
            check(aid === current() && [2, 13].includes(aid >>> 28), 'actual terminal NPC stun frame required')
          },
          incrementCurrentAid: id => {
            same(id)
            write(c, 'advance', ((current() & ~0x7c000) | ((((current() >>> 14) & 31) + 1) << 14)) >>> 0)
          },
        }
        return operation === 'begin'
          ? beginOriginalStunAnimation(host, f.actorId)
          : updateOriginalStunAnimation(host, f.actorId)
      } finally {
        _self._p_npcStunInvocation = null
        _self._p_defenderStunWord = null
      }
    },
    host: OriginalStunGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: same,
      validate: live,
      recover: (c, row) => {
        live(c)
        check(row.params[0] === 0 && (row.params[1] === -1 || row.params[1] === 8), 'actual stun operands required')
        return 1
      },
      beginAnimation: c => body(c, 'begin'),
      updateAnimation: c => body(c, 'update'),
      needsGetUp: c => {
        live(c)
        return withRead(read =>
          (read.intField(actor, 0x13) & 3) === 0 && originalCurrentAidAnimation(current()) === 7 ? 1 : 0,
        )
      },
      needsUnconceal: c => {
        live(c)
        check((flags() & 1) === 0, 'NPC stun unconceal child needs its defining owner')
        return 0
      },
      finishCycle: c =>
        finishOriginalStunCycle(
          {
            guard: fn => draft.guard(fn),
            assertion: missing('cycle assertion'),
            debugBreak: missing('cycle break'),
            multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            turnBased: () => {
              live(c)
              check(o.realtime === true && !_self._p_attackActionAccounting.active, 'actual realtime NPC stun required')
              return false
            },
            cycles: () => c.state.cycles,
            setCycles: value => {
              c.state.cycles = value
            },
            critterFlags: id => {
              same(id)
              return flags()
            },
            setCritterFlags: (id, value) => {
              same(id)
              setFlags(value)
            },
          },
          f.actorId,
        ),
      debitAction: (c, cost) => {
        live(c)
        check(
          cost === 4 && !_self._p_impactPcPolicy.localTurnActorEnabled,
          'actual inactive realtime AP accounting required',
        )
        return 1
      },
      cleanupRoot: (c, arg) => {
        check(arg === 1, 'actual stun cleanup argument required')
        return body(c, 'cleanup')
      },
      resetPathOnTerminate: c => {
        live(c)
        w.plan.resetStunPathOnTerminate(f.common.key)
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
          !retired && !f.state.active && f.state.process?.phase === 'post-interrupt',
          'actual NPC stun post-interrupt required',
        )
        w.plan.finishEvent(f.common.key)
        w.plan.release(f.common.key)
        w.stunsAfter = animationFreeze(w.stunsAfter.filter(row => row !== f))
        retired = true
        live()
        withRead(read => _self._p_afterNpcAnimationInterrupt(w, actor, read, draft, () => live(), missing))
      },
      budgetInterrupt: missing('callback budget'),
    }
  const process = f.state.process,
    result = stepOriginalStunGoalRun(
      f.state,
      process?.animationNative ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  if (result.status === 'ended')
    check(retired && !result.state.active && result.state.process === null, 'NPC stun completion needs retirement')
  else {
    check(!retired, 'retired NPC stun cannot continue')
    const next = animationFreeze({ ...f, state: result.state })
    _self._p_assertNpcStun(next, w.plan.cells())
    w.stunsAfter = animationFreeze(w.stunsAfter.map(row => (row === f ? next : row)))
    if (result.status === 'scheduled') {
      w.plan.schedule(f.common.key, result.state.dueNative)
      w.plan.finishEvent(f.common.key)
    }
  }
  return animationFreeze({ status: result.status, operation: result.operation })
}

export function _m__p_registerPcStun(_self: AuthorityOriginalSpellWorld, w: AnimationWork, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    content &&
      data.goalType === 57 &&
      data.knownWords[38] !== undefined &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing',
    'actual initialized PC stun57 registration required',
  )
  check(
    animationApply(animationReferenceResolve, o.references, [data.self])?.entity === o.player,
    'actual initialized PC stun self required',
  )
  if (animationApply(fidgetDestroyed, o.references, [data.self])) return 0
  readOriginalPcStunArt(
    content,
    ((peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, o.player, draft) & ~0x7c7c0) | (23 << 6)) >>> 0,
  )
  check(
    w.plan.cells(o.player.sourcePath).length === 0,
    'complete actual prior PC goal interruption before stun registration',
  )
  const key = w.plan.allocate('stun', o.player.sourcePath)
  if (!key) return 0
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    stamp = captureManagerPlanningAllocation(o.manager, o.player as unknown as Entity, o.manager.entities)
    const notifications: OriginalNotificationWrites[] = []
    for (let i = 0; i < 5; i++) {
      const low = data.knownWords[2 + i * 2],
        high = data.knownWords[3 + i * 2]
      check(low !== undefined && high !== undefined, 'stun notification initialized handle required')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const state = createOriginalStunGoalRun(
        o.player.sourcePath,
        data,
        w.plan.view().clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      cell: StunCell = animationFreeze({
        state,
        common: w.plan.cell(key),
        actor: new WeakRef(o.player),
        actorId: o.player.sourcePath,
        stamp,
        data,
        notifications: animationFreeze(notifications),
        dueNative: state.dueNative,
      })
    _self._p_assertPcStun(cell, w.plan.cells())
    w.plan.schedule(key, state.dueNative)
    npcAppend(w.newStuns, cell)
    stamp = undefined
    w.stunsAfter = animationFreeze([...w.stunsAfter, cell])
    return 1
  } catch (error) {
    if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
    throw error
  }
}

export function _m__p_assertPcStun(_self: AuthorityOriginalSpellWorld, f: StunCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = f.actor.deref(),
    cell = cells.find(row => row.key === f.common.key)
  check(
    actor === o.player &&
      f.actorId === o.player.sourcePath &&
      f.state.actorId === f.actorId &&
      cell &&
      cell.lane === 'stun' &&
      cell.subject === f.actorId &&
      cell.slot === f.common.slot &&
      cell.generation === f.common.generation &&
      cell.allocationSerial === f.common.allocationSerial,
    'actual PC stun/common allocation required',
  )
  check(
    f.data.goalType === 57 &&
      f.state.data.goalType === 57 &&
      f.state.data.self.low === f.data.self.low &&
      f.state.data.self.high === f.data.self.high &&
      f.notifications.length === 5,
    'actual PC stun operands required',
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
    'PC stun actor Reference changed',
  )
  for (let i = 0; i < 5; i++) {
    const handle = animationFreeze({ low: f.data.knownWords[2 + i * 2]!, high: f.data.knownWords[3 + i * 2]! }),
      saved = f.notifications[i]!,
      actual = animationApply(fidgetPeek, o.references, [handle]) as OriginalNotificationWrites
    check(
      saved.currentHandle.low === handle.low && saved.currentHandle.high === handle.high,
      'PC stun notification handle changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(saved.knownBytes).length &&
        keys.every(key => actual.knownBytes[Number(key)] === saved.knownBytes[Number(key)]),
      'PC stun notification Source changed',
    )
  }
}

export function _m__p_pcStunContext(_self: AuthorityOriginalSpellWorld, w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft, c?: OriginalStunGoalContext): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      !_self._p_animationRestore &&
      w.stunsAfter.includes(f),
    'actual selected PC stun Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertPcStun(f, w.plan.cells())
  const e = w.plan.view().inFlight
  check(
    e &&
      e.slot === f.common.slot &&
      e.generation === f.common.generation &&
      e.allocationSerial === f.common.allocationSerial,
    'actual selected PC stun event required',
  )
  check(
    _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      readAuthorityResourceActor(o.resources, o.player, draft).profile === 'original-pc64',
    'actual PC stun Source owners required',
  )
  if (c)
    check(
      c.data === c.state.data &&
        c.data.goalType === 57 &&
        c.state.actorId === f.actorId &&
        c.data.self.low === f.data.self.low &&
        c.data.self.high === f.data.self.high,
      'actual PC stun callback operands required',
    )
}

export function _m_sourcePcStunAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const q = _self._p_pcStunAidClaim,
    inv = _self._p_pcStunInvocation,
    { options: o, owned } = _self._p_scope()
  check(
    q &&
      inv &&
      q.owner === owner &&
      owned.aid === owner &&
      q.token === token &&
      inv.token === token &&
      q.draft === draft &&
      inv.draft === draft &&
      q.work === inv.work &&
      q.cell === inv.cell,
    'actual transient PC stun word claim required',
  )
  _self._p_pcStunContext(q.work, q.cell, draft, inv.context)
  const c = inv.context
  check(
    q.operation === 'cleanup'
      ? c.state.process?.phase === 'forward-cleanup' || c.state.process?.phase === 'reverse-cleanup'
      : c.state.process?.phase === 'callback' && c.state.currentState === (q.operation === 'begin' ? 4 : 1),
    'actual PC stun word callback required',
  )
  check(q.content === _self._p_pcMotionContent, 'actual captured PC stun content required')
  return animationFreeze({
    operation: q.operation,
    actor: o.player,
    content: q.content,
    cell: q.cell.common.key as object,
    beforeWord: q.beforeWord,
    afterWord: q.afterWord,
  })
}

export function _m__p_stagePcStunWord(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft, operation: 'begin' | 'advance' | 'cleanup'): void {
  const inv = _self._p_pcStunInvocation,
    { options: o, owned } = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(
    inv && inv.draft === draft && content && !_self._p_pcStunAidClaim,
    'actual unreserved PC stun word callback required',
  )
  const { work: w, cell: f, context: c, token } = inv
  _self._p_pcStunContext(w, f, draft, c)
  if (!w.pcDeathPresentation.length && !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length))
    assertAuthorityOriginalPcCombatStandPose(_self._p_pcMotion!)
  const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
    expected =
      operation === 'cleanup'
        ? (beforeWord & ~0x7c7c0) >>> 0
        : operation === 'begin'
          ? ((beforeWord & ~0x7c7c0) | (23 << 6)) >>> 0
          : ((beforeWord & ~0x7c000) | ((((beforeWord >>> 14) & 31) + 1) << 14)) >>> 0
  check(aid === expected, 'actual PC stun semantic current word required')
  if (operation !== 'cleanup') {
    readOriginalPcStunArt(content, aid)
    const delta = readOriginalPcStunDelta(content, aid)
    check(delta[0] === 0 && delta[1] === 0, 'PC stun frame needs its actual physical offset writer')
  }
  _self._p_pcStunAidClaim = animationFreeze({
    operation,
    owner: owned.aid,
    token,
    work: w,
    cell: f,
    content,
    beforeWord,
    afterWord: aid,
    draft,
  })
  try {
    check(stageAuthorityOriginalPcStun(owned.aid, _self, token, draft), 'destroyed PC cannot install stun ART')
  } finally {
    _self._p_pcStunAidClaim = null
  }
  const actual = readAuthorityOriginalPcStunAidWork(owned.aid, _self, draft),
    prior = w.pcStunPresentation[0]
  check(
    actual &&
      actual.cell === f.common.key &&
      actual.afterWord === aid &&
      (!prior || (prior.cell === f.common.key && prior.afterWord === beforeWord)) &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcAttackPresentation.length &&
      !w.attackPresentation,
    'actual separate PC stun presentation Work required',
  )
  w.pcStunPresentation = animationFreeze([
    animationFreeze({
      beforeWord: prior?.beforeWord ?? beforeWord,
      afterWord: aid,
      cell: f.common.key as object,
      semantic: operation !== 'advance',
      ...(operation === 'cleanup' ? { cleanup: true } : {}),
    }),
  ])
}
