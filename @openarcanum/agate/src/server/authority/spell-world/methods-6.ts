import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  resolveOriginalActorCrowding,
} from '../../combat/OriginalActorCrowding'
import {
  withAuthoritySourceDefenderInputs,
} from '../AuthoritySourceDefenderInputs'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcAttackArt,
  readOriginalPcAttackDelta,
} from '../OriginalPcMotionContent'
import {
  stageAuthorityOriginalPcStrike,
} from '../AuthorityOriginalCurrentAid'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE,
} from '../OriginalDamageAnimationGoal'
import {
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
} from '../../combat/OriginalAttackCallbacks'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  ORIGINAL_STUN_RUN_TABLE,
} from '../OriginalStunGoalRun'
import {
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  originalAttackNextCritterFrame,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
  originalCurrentAidSize,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackStandingWord,
} from '../../combat/OriginalAttackCleanup'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'

import {
  type OriginalActorGoalHandle,
  findOriginalActorCompatibleGoal,
  interruptOriginalActorGoalsOfType,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import {
  findOriginalActorDuplicateGoal,
  findOriginalActorHeader12ZeroGoal,
} from '../OriginalActorGoalRequestQueries'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  withAuthorityRawPlanningExecutionIdentities,
} from '../AuthorityRawPlanningData'
import {
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import {
  patchOriginalMovementGoalRequest,
  patchOriginalAttackGoalTarget,
  patchOriginalAttackGoalSound,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  requestOriginalNativeMove,
  prepareOriginalNativeRunTo,
  completeOriginalNativeRunTo,
  type OriginalNativeMoveLocation,
} from '../OriginalNativeMoveRequest'
import {
  readOriginalAttackGoalState,
  readOriginalAttackGoalTable,
  interruptOriginalAttackGoalRun,
  type OriginalAttackGoalState,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityOriginalCurrentAid, {
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  ORIGINAL_DEATH_RUN_TABLE,
} from '../OriginalDeathGoalRun'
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
  npcSize,
  type AnimationWork,
  type DamageCell,
  type FidgetCell,
  type PcActionCell,
  type PcAttackCancellation,
} from './support'
import {
  attackNativeMetadata,
  impactGroundRevision,
  pcAttackRequestGroundRows,
  pcCombatExit,
  sourcePcPlanningOwners,
} from '../AuthorityOriginalSpellWorld'

export function _m_requestPcMove(_self: AuthorityOriginalSpellWorld, 
  parent: AuthorityEntity,
  location: OriginalNativeMoveLocation,
  value: number,
  run: boolean,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(parent === o.player && typeof run === 'boolean', 'actual declared Source PC movement tuple required')
  if (pair) animationApply(attackNativeMetadata, _self, [pair.native])
  else if (run) _self._p_pcFatigueOwners(null)
  _self.sourcePcPlanningOwners(parent)
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    const w = _self._p_animationDraft(draft),
      live = () => {
        check(
          _self._p_animationWork === w && w.draft.deref() === draft && w.phase === 'preparing',
          'actual preparing PC move request required',
        )
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      },
      query = () => {
        live()
        return _self._p_pcGoalSlots(w, draft)
      },
      fresh = new Map<
        object,
        { data: OriginalInitializedActorGoalData; at?: OriginalNativeMoveLocation; value?: number }
      >(),
      compatible = new Map<object, OriginalAnimationCellKey>(),
      row = (key: object) => {
        const common = compatible.get(key),
          found = w.pcActionsAfter.find(row => row.common.key === common)
        check(
          found &&
            found.kind === 'pc-move' &&
            found.state.active &&
            (found.state.flags & 3) === 1 &&
            found.state.frames.length > 0,
          'actual compatible PC movement allocation required',
        )
        _self._p_assertPcAction(found, w.plan.cells())
        return found
      },
      replace = (before: PcActionCell, state: OriginalAttackGoalState) => {
        w.pcActionsAfter = animationFreeze(
          w.pcActionsAfter.map(row =>
            row === before ? animationFreeze({ ...row, state: readOriginalAttackGoalState(state) }) : row,
          ),
        )
      },
      host = {
        guard: <T>(body: () => T) => draft.guard(body),
        admit: (id: string) => {
          live()
          check(id === parent.sourcePath, 'actual PC move actor required')
          check(
            !_self._p_attackActionAccounting.active &&
              _self._p_sourceCombat.nativeLocalPc === null &&
              _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'active/local-turn movement requires its defining accounting owner',
          )
          const s = readOriginalSpellActorState(o.resources, parent, draft),
            r = readAuthorityResourceActor(o.resources, parent, draft),
            words = _self.sourceActorWords(o.resources, parent, draft)
          //4339A0's40DA20 accepts PC15, bypassing the NPC interlocutor read.
          check(s.type === 15, 'actual controlled PC type required')
          return originalCritterCanAct(parent, {
            guard: body => draft.guard(body),
            objectFlags: () => s.objectFlags,
            objectType: () => s.type,
            critterFlags: () => words.critterFlags,
            spellFlags: () => words.spellFlags,
            currentHp: () => r.hitPoints,
            currentFatigue: () => r.fatiguePoints,
          })
        },
        compatibleGoal: (id: string) => {
          check(id === parent.sourcePath, 'actual PC movement query actor required')
          const q = query(),
            h = readOriginalAttackGoalTable(4).header,
            headers = q.headers.filter(row => row.goal !== 4)
          headers.push(
            animationFreeze({
              goal: 4,
              priority: h[1]!,
              header8: h[2]!,
              aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
            }),
          )
          const slot = findOriginalActorCompatibleGoal(q.slots, q.handle, 4, headers)
          if (!slot) return null
          const found = w.pcActionsAfter.find(row => row.common.slot === slot.slot)
          check(found?.kind === 'pc-move', 'compatible movement requires its defining PC payload')
          const token = animationFreeze({})
          compatible.set(token, found.common.key)
          return token
        },
        goalLocation: (key: object) => {
          const at = row(key).state.frames[0]!.targetTile
          check(at, 'actual PC movement root LOCATION required')
          return at
        },
        retarget: (key: object, at: OriginalNativeMoveLocation) => {
          const before = row(key),
            state = structuredClone(before.state)
          state.frames[0]!.targetTile = animationFreeze({ ...at })
          replace(before, state)
          const s = w.plan.readScratch(before.common.key)
          w.plan.stageScratch(before.common.key, { ...s, path: { ...s.path, flags: (s.path.flags | 4) >>> 0 } })
        },
        enableExistingRunning: (key: object) => {
          const before = row(key)
          replace(before, { ...before.state, flags: (before.state.flags | 0x40) >>> 0 })
        },
        prepareGoal: (id: string, goal: 4 | 7) => {
          live()
          check(id === parent.sourcePath, 'actual initialized PC move actor required')
          const data = _self._p_preparePcActionGoal(w, parent, goal, draft)
          if (!data) return null
          const token = animationFreeze({})
          fresh.set(token, { data })
          return token
        },
        setGoalLocation: (token: object, at: OriginalNativeMoveLocation) => {
          live()
          const entry = fresh.get(token)
          check(entry, 'actual fresh PC movement request required')
          entry.at = at
        },
        setGoalValue: (token: object, n: number) => {
          live()
          const entry = fresh.get(token)
          check(entry && entry.data.goalType === 7, 'actual Walk7 request required')
          entry.value = n
        },
        addGoal: (token: object) => {
          live()
          const entry = fresh.get(token)
          check(entry?.at, 'actual completed PC move request DATA required')
          fresh.delete(token)
          const data = patchOriginalMovementGoalRequest(entry.data, entry.at, entry.value)
          return _self._p_registerPcAction(w, parent, data, draft) ? 1 : 0
        },
      }
    if (!run) return requestOriginalNativeMove(parent.sourcePath, location, value, host)
    const prepared = prepareOriginalNativeRunTo(parent.sourcePath, location, host)
    if (typeof prepared === 'number') return prepared
    const admitted = _self._p_arbitratePcAction(w, parent, 3, 0, 0, draft)
    return completeOriginalNativeRunTo(prepared, admitted, host.addGoal)
  })
}

export function _m_pcMoveStatus(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft?: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual PC movement observer required')
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const w = _self._p_animationWork
  check(
    !w || (draft && w.draft.deref() === draft && w.phase === 'preparing'),
    'PC movement observation requires its current draft',
  )
  return animationFreeze(
    (w ? w.pcActionsAfter : _self._p_pcActions)
      .filter(row => row.kind === 'pc-move')
      .map(row => {
        _self._p_assertPcAction(row, w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!))
        return animationFreeze({
          cell: row.common,
          state: row.state,
          data: row.data,
          path: (w
            ? w.plan.readScratch(row.common.key)
            : readOriginalAnimationSchedulerView(_self._p_animation!).physicalScratch[row.common.slot]!
          ).path,
          executable: true as const,
        })
      }),
  )
}

export function _m__p_cancelPcMoveCell(_self: AuthorityOriginalSpellWorld, w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft): void {
  check(
    before.kind === 'pc-move' &&
      before.state.process === null &&
      !_self._p_pcMoveCancellation &&
      w.pcActionsAfter.includes(before),
    'actual noncurrent PC movement cleanup required',
  )
  const external: PcAttackCancellation = animationFreeze({ token: animationFreeze({}), work: w, draft, before })
  _self._p_pcMoveCancellation = external
  w.pcActionsAfter = animationFreeze(
    w.pcActionsAfter.map(row =>
      row === before
        ? animationFreeze({ ...row, state: interruptOriginalAttackGoalRun(row.state, w.plan.view().clockNative) })
        : row,
    ),
  )
  try {
    for (let count = 0; count < 48; count++) {
      const row = w.pcActionsAfter.find(row => row.common === before.common)
      check(row, 'actual PC move cleanup continuation required')
      const result = _self._p_stepPcItemUse(w, row, draft, external)
      if (result.status === 'ended') return
      check(result.status === 'continued', 'PC move cleanup cannot schedule another move')
    }
    check(false, 'PC movement cleanup exceeded its callback bound')
  } finally {
    _self._p_pcMoveCancellation = null
  }
}

export function _m_requestPcAttack(_self: AuthorityOriginalSpellWorld, 
  parent: AuthorityEntity,
  target: AuthorityEntity | null,
  sound: number,
  draft: ScriptTransactionDraft,
): number {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual Source PC attack request actor required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(!_self._p_pcAttackRequestReservation && !_self._p_pcAttackRequestInvocation, 'PC attack request is nonreentrant')
  check(
    Number.isInteger(sound) && sound >= -0x80000000 && sound <= 0x7fffffff,
    'native signed PC attack sound required',
  )
  const token = animationFreeze({})
  _self._p_pcAttackRequestReservation = token
  try {
    return draft.guard(() => {
      _self._p_pcCombatOwners()
      const server = _self._p_pcCombatServer?.deref()
      check(server, 'actual PC request Server expired')
      // The selected NPC owns its Source identity. It supplies neither an
      // attacker Input/Native pair nor permission to execute damage.
      if (target !== null)
        withAuthoritySourceDefenderInputs(_self, server, target, draft, read => {
          check(read.actor() === target, 'actual selected PC request target required')
        })
      const inputs = _self._p_sourcePcMeleeParameters(parent, draft),
        w = _self._p_animationDraft(draft)
      check(
        !w.accepted &&
          !w.pcCombatCommand &&
          !w.pcCombatExit &&
          w.pcActionsAfter === w.pcActionsBefore &&
          w.adapters.attack === null &&
          w.adapters.spell === null &&
          w.adapters.turn === null &&
          npcSize(w.adapters.run) === 0,
        'separate actual PC request constructor required',
      )
      const self = animationApply(animationReferenceHandle, o.references, [parent]),
        to = target
          ? animationApply(animationReferenceHandle, o.references, [target])
          : animationFreeze({ low: 0, high: 0 })
      check(
        self &&
          to &&
          animationApply(animationReferenceResolve, o.references, [self])?.entity === parent &&
          (!target || animationApply(animationReferenceResolve, o.references, [to])?.entity === target),
        'actual PC attack request References required',
      )
      _self._p_pcAttackRequestInvocation = animationFreeze({ token, work: w, draft, actor: parent })
      const live = () => {
          check(
            _self._p_pcAttackRequestInvocation?.token === token &&
              _self._p_pcAttackRequestReservation === token &&
              _self._p_animationWork === w &&
              w.phase === 'preparing',
            'actual PC attack request invocation expired',
          )
          animationApply(animationAssertDraft, o.scripts.engine, [draft])
          check(
            animationApply(animationReferenceResolve, o.references, [self])?.entity === parent &&
              (!target || animationApply(animationReferenceResolve, o.references, [to])?.entity === target),
            'PC attack request Reference changed',
          )
        },
        same = (id: string | null) => {
          live()
          check(id === parent.sourcePath, 'actual PC request actor required')
        },
        missing =
          (name: string) =>
          (..._args: unknown[]): never => {
            live()
            throw Object.assign(new Error('Original PC attack request: ' + name + ' requires its defining owner'), {
              code: 'UNSUPPORTED_SOURCE_PC_ATTACK_REQUEST',
              operation: name,
            })
          }
      try {
        const services = (
          require('../AuthorityServer') as typeof import('../AuthorityServer')
        ).readAuthorityServerPcAttackRequestServices(server, _self, parent, draft)
        let data: OriginalInitializedActorGoalData | null = null,
          record: object | null = null,
          last: PcActionCell | null = null
        const requestCrowding = (id: string | null) => {
          same(id)
          services.review()
          const revision = animationApply(impactGroundRevision, services.ground, []) as number,
            location = readOriginalSpellActorState(o.resources, parent, draft).location
          check(
            location.low === parent.base.location.y && location.high === parent.base.location.x,
            'PC crowd Source/physical LOCATION differs',
          )
          const rows = animationApply(pcAttackRequestGroundRows, services.ground, [
              { mapId: o.map.id, location: [location.high, location.low] },
              0x18000,
              3,
            ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>,
            actual = (h: OriginalActorGoalHandle) => {
              live()
              check(
                animationApply(animationReferenceResolve, o.references, [h])?.entity === parent,
                'PC crowding requires the selected critter own state/movement services',
              )
            },
            header12 = () => {
              const q = _self._p_pcGoalSlots(w, draft),
                metadata = q.headers.map(({ goal }) => ({
                  goal,
                  header12:
                    goal === 31
                      ? ORIGINAL_DEATH_RUN_TABLE.header[3]!
                      : goal === 45
                        ? ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header[3]!
                        : goal === 57
                          ? ORIGINAL_STUN_RUN_TABLE.header[3]!
                          : readOriginalAttackGoalTable(goal as OriginalAttackGoalId).header[3]!,
                }))
              return Number(findOriginalActorHeader12ZeroGoal(q.slots, self, metadata) !== null)
            }
          resolveOriginalActorCrowding(self, {
            guard: body => draft.guard(body),
            sameTileCritters: () => rows.map(row => row.handle),
            isDead: h => {
              actual(h)
              return Number(originalCritterIsDead(readAuthorityResourceActor(o.resources, parent, draft).hitPoints))
            },
            hasHeader12ZeroGoal: h => {
              actual(h)
              return header12()
            },
            objectType: h => {
              actual(h)
              return readOriginalSpellActorState(o.resources, parent, draft).type
            },
            legacyNetworkFlags: () => {
              live()
              return _self._p_attackRangedEnvironment.multiplayerFlags
            },
            pleaseMove: missing('same-tile crowd movement'),
            assertionFailed: missing('crowd assertion'),
          })
          check(
            animationApply(impactGroundRevision, services.ground, []) === revision,
            'PC crowd Ground revision changed',
          )
          services.review()
          live()
        }
        const actual = (value: object) => {
            live()
            check(record === value && data, 'actual initialized PC18 request record required')
            return data
          },
          field = (id: string | null, key: number) => {
            if (inputs.weapon && id === inputs.weaponId) {
              live()
              if (key === 0x14f) return 5
              if (key === 0x70) return inputs.weapon.integers.WEAPON_FLAGS
              return missing('weapon field ' + key)()
            }
            same(id)
            const source = _self.sourceActorWords(o.resources, parent, draft)
            if (key === 0x14) return source.spellFlags
            if (key === 0xdb) return source.critterFlags2
            if (key === 0x14f) return readOriginalSpellActorState(o.resources, parent, draft).type
            return missing('field ' + key)()
          },
          preparation = prepareOriginalAttackGoalRequest(
            {
              guard: body => draft.guard(body),
              equippedWeapon: (id, slot) => {
                same(id)
                check(slot === 1004, 'actual PC weapon slot required')
                return inputs.weaponId
              },
              intField: field,
              attackCost: (id, _target) => {
                same(id)
                return inputs.actionCost
              },
              canStart: (id, cost) => {
                same(id)
                check(
                  cost === inputs.actionCost && o.realtime === true && !_self._p_attackActionAccounting.active,
                  'actual realtime PC cost admission required',
                )
                return inputs.canAct
              },
              prepareGoal: (id, goal) => {
                same(id)
                check(goal === 18 && !data && !record, 'actual one PC18 constructor required')
                data = _self._p_preparePcActionGoal(w, parent, 18, draft)
                record = data ? animationFreeze({}) : null
                return record
              },
              setGoalTarget: (value, id) => {
                actual(value)
                check(id === (target?.sourcePath ?? null), 'actual prepared PC victim required')
                data = patchOriginalAttackGoalTarget(data!, to)
              },
              goalConflicts: (id, value) => {
                same(id)
                const d = actual(value),
                  primary = w.pcActionsAfter.find(row => row.kind === 'attack'),
                  view = _self._p_pcActionGoalSlots(primary, w.plan.cells(), w.damageAfter, w.fidgetsAfter)
                check(view, 'PC duplicate query reached another primary action')
                const header = readOriginalAttackGoalTable(18).header
                return Number(
                  findOriginalActorDuplicateGoal(
                    view.slots,
                    self,
                    d,
                    [header[5]!, header[6]!, header[7]!],
                    (slot, index) => {
                      live()
                      const row = w.pcActionsAfter.find(row => row.common.slot === slot.slot)
                      check(
                        row && row === primary && row.kind === 'attack' && index >= 0 && index < 6,
                        'actual retained PC attack root operand required',
                      )
                      _self._p_assertPcAction(row, w.plan.cells())
                      const frame = row.state.frames[0]
                      check(frame, 'actual PC attack root frame required')
                      if (index < 5)
                        return (
                          [frame.self, frame.target, frame.block, frame.scratch, frame.parent][index] ??
                          animationFreeze({ low: 0, high: 0 })
                        )
                      const at = frame.targetTile ?? { low: row.data.knownWords[12]!, high: row.data.knownWords[13]! }
                      return animationFreeze({ ...at })
                    },
                  ) !== null,
                )
              },
              moveBlocker: id => {
                same(id)
                services.review()
                const revision = animationApply(impactGroundRevision, services.ground, []) as number,
                  location = parent.base.location,
                  rows = animationApply(pcAttackRequestGroundRows, services.ground, [
                    { mapId: o.map.id, location: [location.x, location.y] },
                    0x18000,
                    3,
                  ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
                let living = 0
                for (const row of rows) {
                  const r = animationApply(animationReferenceResolve, o.references, [row.handle])
                  check(r?.entity === parent, 'PC same-tile blocker requires its defining critter owner')
                  if (!originalCritterIsDead(readAuthorityResourceActor(o.resources, parent, draft).hitPoints))
                    living++
                }
                check(
                  living <= 1 && animationApply(impactGroundRevision, services.ground, []) === revision,
                  'PC blocker needs complete multi-critter negotiation',
                )
                services.review()
                live()
                return animationFreeze({ nativeReturn: 0, sourceId: parent.sourcePath, blockerId: null })
              },
              checkRemove: missing('throwing removal'),
              remove: missing('throwing removal'),
              throwGoal: missing('throwing request'),
              location: missing('throwing target'),
              pleaseMove: missing('same-tile move negotiation'),
              clearActorGoal: requestCrowding,
              assertionFailed: missing('request assertion'),
            },
            parent.sourcePath,
            target?.sourcePath ?? null,
            sound,
          )
        if (preparation.kind === 'completed') return preparation.value
        live()
        const interrupted = _self._p_arbitratePcAction(w, parent, 3, 0, 0, draft)
        return completeOriginalAttackGoalRequest(
          {
            guard: body => draft.guard(body),
            intField: field,
            setGoalSound: (value, selected) => {
              actual(value)
              check(selected === sound, 'actual PC request sound required')
              data = patchOriginalAttackGoalSound(data!, selected)
            },
            addGoal: value => {
              const d = actual(value)
              last = _self._p_registerPcAction(w, parent, d, draft)
              return last ? 1 : 0
            },
            alwaysRun: id => {
              same(id)
              check(
                _self.sourceCombatState(draft).nativeLocalPc === null,
                'actual headless PC request policy required',
              )
              return _self._p_pcActionPolicy.alwaysRun ? 1 : 0
            },
            enableLastGoalRunning: () => {
              live()
              check(last && w.pcActionsAfter.at(-1) === last, 'actual last-added PC attack required')
              const after = animationFreeze({
                ...last,
                state: readOriginalAttackGoalState({ ...last.state, flags: (last.state.flags | 0x40) >>> 0 }),
              })
              w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(row => (row === last ? after : row)))
              last = after
            },
            multiplayerFlags: missing('NPC run policy'),
            fatigueCurrent: missing('NPC run policy'),
            clearActorGoal: requestCrowding,
          },
          preparation,
          interrupted,
        )
      } finally {
        _self._p_pcAttackRequestInvocation = null
      }
    })
  } finally {
    _self._p_pcAttackRequestReservation = null
    _self._p_pcAttackRequestInvocation = null
  }
}

export function _m_assertPcAttackRequestServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    inv = _self._p_pcAttackRequestInvocation
  check(
    inv &&
      inv.actor === parent &&
      parent === o.player &&
      inv.draft === draft &&
      inv.token === _self._p_pcAttackRequestReservation &&
      inv.work === _self._p_animationWork &&
      inv.work.phase === 'preparing',
    'actual active PC attack request services required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
}

export function _m_assertPcStrikeServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation
  check(
    inv &&
      !inv.external &&
      parent === o.player &&
      inv.draft === draft &&
      inv.work === _self._p_animationWork &&
      inv.work.phase === 'preparing' &&
      inv.work.pcActionsAfter.includes(inv.cell),
    'actual selected PC strike services required',
  )
  const event = inv.work.plan.peekDue()
  check(
    event?.continuation &&
      event.key === inv.cell.common.key &&
      event.lane === 'attack' &&
      event.subject === parent.sourcePath,
    'actual selected PC strike event required',
  )
  _self._p_assertPcAction(inv.cell, inv.work.plan.cells())
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
}

export function _m__p_pcAttackCancellationContext(_self: AuthorityOriginalSpellWorld, 
  external: PcAttackCancellation,
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
): void {
  const before = external.before,
    event = w.plan.view().inFlight
  check(
    _self._p_pcAttackCancellation === external &&
      external.work === w &&
      external.draft === draft &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      !_self._p_animationRestore,
    'actual external PC attack cancellation required',
  )
  check(
    row.kind === 'attack' &&
      row.common === before.common &&
      row.data === before.data &&
      row.pins === before.pins &&
      row.notifications === before.notifications &&
      w.pcActionsAfter.some(current => current.common === before.common && current.pins === before.pins),
    'actual retained PC cancellation allocation required',
  )
  check(
    !event ||
      event.slot !== before.common.slot ||
      event.generation !== before.common.generation ||
      event.allocationSerial !== before.common.allocationSerial,
    'finish the selected PC event before external cancellation',
  )
  check(
    row.state.active &&
      row.state.frames.length === before.state.frames.length &&
      row.state.frames.every((frame, index) => frame.goal === before.state.frames[index]!.goal) &&
      row.state.process?.origin === 'external' &&
      ['cancel-events', 'reverse-cleanup', 'finish'].includes(row.state.process.phase),
    'actual external PC reverse-cleanup continuation required',
  )
  if (_self._p_pcIncomingKnockdown) {
    const incoming = _self._p_pcIncomingKnockdown
    check(incoming.work === w && incoming.draft === draft, 'actual incoming PC cleanup transaction required')
    incoming.validate()
  }
  animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
}

export function _m__p_pcActionGoalSlots(_self: AuthorityOriginalSpellWorld, 
  primary: PcActionCell | undefined,
  cells: readonly OriginalAnimationCellView[],
  damage: readonly DamageCell[],
  fidgets?: readonly FidgetCell[],
) {
  const { options: o } = _self._p_scope(),
    slots: OriginalActorGoalSlot[] = [],
    headers = new Map<number, OriginalActorGoalHeader>()
  if (primary) {
    check(primary.kind === 'attack', 'actual PC attack cancellation payload required')
    _self._p_assertPcAction(primary, cells)
    for (const frame of primary.state.frames) {
      const h = readOriginalAttackGoalTable(frame.goal).header
      headers.set(
        frame.goal,
        animationFreeze({
          goal: frame.goal,
          priority: h[1]!,
          header8: h[2]!,
          aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
        }),
      )
    }
  }
  for (const cell of cells) {
    if (cell.subject !== o.player.sourcePath) continue
    if (primary && cell.key === primary.common.key) {
      const state = primary.state
      slots.push(
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: state.flags,
          goalDepth: state.frames.length - 1,
          actor: primary.data.self,
          rootGoal: state.frames[0]?.goal ?? -1,
          currentGoal: state.frames.at(-1)?.goal ?? -1,
        }),
      )
      continue
    }
    if (cell.lane === 'fidget' && fidgets) {
      const idle = fidgets.find(row => row.common.key === cell.key)
      check(idle && idle.actor.deref() === o.player, 'actual PC idle arbitration owner required')
      _self._p_assertFidget(idle, cells)
      headers.set(2, ORIGINAL_FIDGET_GOAL_HEADER)
      slots.push(
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: idle.state.flags,
          goalDepth: idle.state.active ? 0 : -1,
          actor: idle.data.self,
          rootGoal: idle.state.active ? 2 : -1,
          currentGoal: idle.state.active ? 2 : -1,
        }),
      )
      continue
    }
    if (cell.lane !== 'damage') return null
    const effect = damage.find(row => row.common.key === cell.key)
    check(effect && effect.actor.deref() === o.player, 'actual independent PC foreground owner required')
    _self._p_assertDamageCell(effect, cells)
    const state = effect.state,
      h = ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header
    headers.set(
      45,
      animationFreeze({
        goal: 45,
        priority: h[1]!,
        header8: h[2]!,
        aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
      }),
    )
    slots.push(
      animationFreeze({
        slot: cell.slot,
        idSlot: cell.slot,
        flags: state.flags,
        goalDepth: state.rootPresent ? 0 : -1,
        actor: state.data.self,
        rootGoal: state.rootPresent ? 45 : -1,
        currentGoal: state.rootPresent ? 45 : -1,
      }),
    )
  }
  return { slots: animationFreeze(slots), headers: animationFreeze([...headers.values()]) }
}

export function _m_cancelPcAttack(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o } = _self._p_scope()
  check(
    parent === o.player && _self._p_pcMotion && _self._p_pcMotionContent && o.realtime === true,
    'actual Source PC attack cancellation owner required',
  )
  _self._p_pcCombatOwners()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(!_self._p_pcAttackCancellation && !_self._p_pcStrikeInvocation, 'PC attack cancellation is nonreentrant')
  return draft.guard(() => {
    const w = _self._p_animationDraft(draft),
      rows = w.pcActionsAfter.filter(row => row.kind === 'attack')
    check(
      !w.accepted &&
        !w.pcCombatCommand &&
        !w.pcCombatExit &&
        w.pcActionsAfter === w.pcActionsBefore &&
        w.adapters.attack === null &&
        w.adapters.spell === null &&
        w.adapters.turn === null &&
        npcSize(w.adapters.run) === 0,
      'separate PC cancellation command required',
    )
    if (rows.length === 0) return 0
    check(rows.length === 1, 'one actual PC attack required')
    const before = rows[0]!
    _self._p_assertPcAction(before, w.plan.cells())
    const population = _self._p_pcActionGoalSlots(before, w.plan.cells(), w.damageAfter)
    check(population, 'PC cancellation requires its attack and independently owned foreground effects')
    const event = w.plan.view().inFlight
    if (
      before.state.process !== null ||
      (event &&
        event.slot === before.common.slot &&
        event.generation === before.common.generation &&
        event.allocationSerial === before.common.allocationSerial)
    )
      throw Object.assign(new Error('Finish the accepted PC animation event before cancelling its attack'), {
        code: 'SOURCE_PC_ATTACK_BUSY',
      })
    check(
      (before.state.flags & 0x8002) === 0,
      'detached or already interrupted PC attack requires its defining owner',
    )
    check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline PC cancellation policy required')
    const self = before.data.self,
      headers = population.headers,
      damageBefore = w.damageAfter,
      slots = () => {
        const view = _self._p_pcActionGoalSlots(
          w.pcActionsAfter.find(row => row.kind === 'attack'),
          w.plan.cells(),
          w.damageAfter,
        )
        check(view, 'PC cancellation population changed')
        return view.slots
      }
    const result = interruptOriginalActorGoalsOfType(self, before.state.frames[0]!.goal, -1, headers, {
      guard: body => draft.guard(body),
      slots,
      interrupt: (slot, priority) => {
        const current = w.pcActionsAfter.find(row => row.common.slot === slot.slot),
          actual = slots().find(row => row.slot === slot.slot)
        check(
          current === before && actual && actual.flags === slot.flags && actual.currentGoal === slot.currentGoal,
          'actual PC cancellation slot changed',
        )
        const decision = decideOriginalActorGoalInterrupt(
          actual,
          priority,
          0,
          w.plan.view().inFlight?.slot ?? -1,
          headers,
        )
        check(
          decision.nativeReturn === 1 && decision.action === 'cancel-and-cleanup',
          'actual noncurrent PC reverse cleanup required',
        )
        _self._p_cancelPcAttackCell(w, before, draft)
        return 1
      },
    })
    check(
      result === 1 && !w.pcActionsAfter.some(row => row.common === before.common) && w.damageAfter === damageBefore,
      'complete PC-only attack cancellation must retain independent foreground effects',
    )
    return 1
  })
}

export function _m__p_cancelPcAttackCell(_self: AuthorityOriginalSpellWorld, w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft): void {
  check(
    _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      before.kind === 'attack' &&
      w.pcActionsAfter.includes(before) &&
      before.state.process === null &&
      !_self._p_pcAttackCancellation &&
      !_self._p_pcStrikeInvocation,
    'actual noncurrent PC attack cleanup required',
  )
  _self._p_assertPcAction(before, w.plan.cells())
  const event = w.plan.view().inFlight
  check(
    !event ||
      event.slot !== before.common.slot ||
      event.generation !== before.common.generation ||
      event.allocationSerial !== before.common.allocationSerial,
    'finish the selected PC event before external cleanup',
  )
  const external: PcAttackCancellation = animationFreeze({ token: animationFreeze({}), work: w, draft, before })
  _self._p_pcAttackCancellation = external
  w.pcActionsAfter = animationFreeze(
    w.pcActionsAfter.map(row =>
      row === before
        ? animationFreeze({ ...row, state: interruptOriginalAttackGoalRun(row.state, w.plan.view().clockNative) })
        : row,
    ),
  )
  try {
    for (let count = 0; count < 16; count++) {
      const row = w.pcActionsAfter.find(row => row.common === before.common)
      check(row, 'actual PC external cleanup continuation missing')
      const step = _self._p_stepPcStrike(w, row, draft, external)
      if (step.status === 'ended') return
      check(step.status === 'continued', 'external PC cleanup cannot schedule another attack')
    }
    check(false, 'PC external cleanup exceeded its callback bound')
  } finally {
    _self._p_pcAttackCancellation = null
  }
}

export function _m_sourcePcStrikeAidClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation,
    claim = _self._p_pcStrikeWordClaim
  _self._p_assertPcStrikeExecution(o.player, draft)
  check(
    inv &&
      claim &&
      owned.aid === owner &&
      claim.owner === owner &&
      token === inv.token &&
      token === claim.token &&
      inv.context &&
      inv.operation,
    'actual transient PC strike word invocation required',
  )
  const c = inv.context,
    callback = readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback
  const phase = c.state.process?.phase,
    depth =
      phase === 'forward-cleanup' || phase === 'reverse-cleanup'
        ? c.state.process!.cleanupIndex
        : c.state.frames.length - 1
  check(c.state.frames[c.depth] === c.frame && c.depth === depth, 'actual selected PC strike frame required')
  if (inv.operation === 'cleanup')
    check(
      ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(phase ?? '') &&
        readOriginalAttackGoalTable(c.frame.goal).rows[14]?.callback === 0x42b090,
      'actual selected PC attack cleanup required',
    )
  else
    check(
      phase === 'callback' &&
        c.frame.goal === 19 &&
        callback ===
          ({ facing: 0x42c0f0, select: 0x42b9c0, begin: 0x432700, advance: 0x432990, standing: 0x42bd40 } as const)[
            inv.operation
          ],
      'actual selected PC strike callback required',
    )
  return animationFreeze({
    ...claim,
    actor: o.player,
    content: _self._p_pcMotionContent!,
    cell: inv.cell.common.key,
    operation: inv.operation,
  })
}

export function _m__p_stagePcStrikeWord(_self: AuthorityOriginalSpellWorld, aid: number, draft: ScriptTransactionDraft): void {
  const { options: o, owned } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation,
    content = _self._p_pcMotionContent
  check(
    inv && content && inv.draft === draft && inv.context && inv.operation && !_self._p_pcStrikeWordClaim,
    'actual unreserved PC strike install required',
  )
  _self._p_assertPcStrikeExecution(o.player, draft)
  const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
    c = inv.context,
    target = inv.cell.pins
      .find(pin => pin.handle.low === c.frame.target.low && pin.handle.high === c.frame.target.high)
      ?.actor.deref()
  check(
    inv.operation === 'cleanup' || (target && inv.targetRead?.actor() === target),
    'actual retained PC strike target required',
  )
  let expectedWord: number
  if (inv.operation === 'facing') {
    check(target, 'actual PC facing target required')
    expectedWord = withOriginalCritterAidRotation(
      beforeWord,
      originalSpellRotationBetween(
        readOriginalSpellActorState(o.resources, o.player, draft).location,
        inv.targetRead!.location(target),
      ),
    )
  } else if (inv.operation === 'select') {
    check(target, 'actual PC attack selection target required')
    const targetAid = inv.targetRead!.intField(target, 1) >>> 0,
      targetAnimation = originalCurrentAidAnimation(targetAid),
      flags = inv.targetRead!.intField(target, 0x13) >>> 0,
      animation =
        flags & 0x80 || (targetAnimation >= 7 && targetAnimation <= 11) || originalCurrentAidSize(targetAid) === 0
          ? 21
          : 20
    expectedWord =
      ((beforeWord & ~0x7c7cf) |
        (animation << 6) |
        (_self._p_sourcePcMeleeParameters(o.player, draft).weapon ? 2 : 1)) >>>
      0
  } else if (inv.operation === 'cleanup') {
    const flags = _self.sourceActorWords(o.resources, o.player, draft).critterFlags
    check((flags & 1) === 0, 'concealed PC cleanup requires its original animation content')
    expectedWord = ((originalAttackStandingWord(beforeWord, 0) & ~15) | ((flags >>> 18) & 1)) >>> 0
  } else if (inv.operation === 'standing') {
    const changed = originalCurrentAidAnimationChange(beforeWord, 0)
    check(
      !changed.rangeExceeded && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.argument === 0,
      'actual PC standing animation argument required',
    )
    expectedWord = ((changed.aid & ~0x7c00f) | 1) >>> 0
  } else if (inv.operation === 'begin') {
    check(c.frame.animationAid !== undefined, 'actual PC frame48 required')
    expectedWord = c.frame.animationAid === 0xffffffff ? (beforeWord & ~0x7c000) >>> 0 : c.frame.animationAid
  } else {
    const art = readOriginalPcAttackArt(content, beforeWord)
    expectedWord = originalAttackNextCritterFrame(beforeWord, art.framesPerRotation)
    const delta = readOriginalPcAttackDelta(content, expectedWord)
    check(delta[0] === 0 && delta[1] === 0, '43F7F0 PC nonzero frame motion requires its offset writer')
  }
  const leaving =
    inv.operation === 'cleanup' &&
    !_self._p_sourceAttack &&
    readAuthorityResourceActor(o.resources, o.player, draft).life === 'dead'
  check(
    aid === expectedWord &&
      ((beforeWord & 15) === 1 || (beforeWord & 15) === 2) &&
      (leaving || (_self.sourceActorWords(o.resources, o.player, draft).critterFlags & 0x40000) !== 0),
    'PC strike must install its actual ready melee transformation',
  )
  if (originalCurrentAidAnimation(aid) === 0)
    (aid & 1 ? readOriginalPcCombatStandArt : readOriginalPcUnarmedStandArt)(content, aid)
  else readOriginalPcAttackArt(content, aid)
  const claim = animationFreeze({ owner: owned.aid, token: inv.token, beforeWord, afterWord: aid, expectedWord })
  _self._p_pcStrikeWordClaim = claim
  const facing = inv.operation === 'facing' && beforeWord !== aid
  try {
    if (facing) _self._p_pcMotion!.stageSourceStrikeFacing(_self, inv.token, draft)
    check(
      stageAuthorityOriginalPcStrike(owned.aid, _self, inv.token, draft),
      'destroyed PC cannot install strike artwork',
    )
  } finally {
    _self._p_pcStrikeWordClaim = null
  }
  inv.work.pcStrikePresentation = animationFreeze([
    ...inv.work.pcStrikePresentation,
    animationFreeze({
      beforeWord,
      afterWord: aid,
      cell: inv.cell.common.key,
      semantic: inv.operation !== 'advance',
      ...(inv.operation === 'cleanup' ? { cleanup: true } : {}),
      ...(facing ? { facing } : {}),
    }),
  ])
}

export function _m__p_stepPcStrike(_self: AuthorityOriginalSpellWorld, w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) {
  // Match the Native callback's synchronous identity scope. Each recipe
  // still rereads all mutable DATA on every review; only genuine WeakRef
  // targets are kept until this callback returns or throws, before any yield.
  return withAuthorityRawPlanningExecutionIdentities(() => {
    // Keep the selected defender's live reader within this synchronous
    // callback. It authenticates current fields without granting that NPC
    // a Native attacker, animation writer or damage coordinator.
    if (external) return _self._p_executePcStrike(w, row, draft, external, null)
    const target =
      row.pins
        .find(pin => pin.handle.low === row.data.knownWords[4] && pin.handle.high === row.data.knownWords[5])
        ?.actor.deref() ?? null
    if (!target) return _self._p_executePcStrike(w, row, draft, undefined, null)
    _self._p_pcCombatOwners()
    const server = _self._p_pcCombatServer?.deref()
    check(server, 'actual selected-strike Server expired')
    return withAuthoritySourceDefenderInputs(_self, server, target, draft, read =>
      _self._p_executePcStrike(w, row, draft, undefined, read),
    )
  })
}
