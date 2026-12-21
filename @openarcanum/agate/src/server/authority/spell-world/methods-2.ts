import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readAuthorityOriginalFollowerTurnActor,
} from '../AuthorityOriginalFollowerAi'
import {
  canOriginalDialogueExitCombat,
  isOriginalDialogueNpcFighting,
} from '../../dialogue/OriginalDialogueCombatExit'
import {
  prepareOriginalDialogueActors,
} from '../../dialogue/OriginalDialogueActors'
import {
  readOriginalConcealment,
} from '../../combat/OriginalConcealment'
import {
  authorityDialogueVicinity,
} from '../AuthorityDialogueVicinity'
import {
  readOriginalPcKnockdownArt,
} from '../OriginalPcMotionContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  stepOriginalActorRotation,
  cleanupOriginalActorRotation,
  planOriginalActorRotation,
} from '../OriginalActorRotation'
import {
  stageOriginalSpeechFacing,
} from '../OriginalSpeechFacing'
import {
  patchOriginalTurnGoalDirection,
} from '../OriginalActorGoalData'
import {
  stageAuthorityOriginalPcTurnRotation,
} from '../AuthorityOriginalPcMotion'
import type {
  OriginalRetreatPathResult,
} from '../OriginalRetreatPath'
import {
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  type OriginalNpcAgendaContext,
  type OriginalNpcAgendaHandle,
} from '../OriginalNpcAgenda'
import {
  readOriginalSocialNativeEquipmentFlags,
} from '../OriginalConversationState'
import {
  dispatchOriginalNpcAction,
  runOriginalNpcFightingAction,
  runOriginalNpcRetreatAction,
  tryOriginalNpcTacticalThrow,
  originalNpcRawBasicSkill,
} from '../OriginalNpcActionDispatch'
import {
  readOriginalSpellActorState,
  readOriginalSourceActorState,
} from '../OriginalSpellActorState'
import {
  readOriginalNpcThreatState,
} from '../../combat/OriginalNpcImpactReaction'
import {
  requestOriginalFidget,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalRecursiveFollowers,
} from '../OriginalPartyGroup'
import {
  captureAuthorityStaticReferenceRouteScope,
  assertAuthorityStaticReferenceRouteScope,
  queryAuthorityStaticReferenceRouteScopeRectangleRows,
  disposeAuthorityStaticReferenceRouteScope,
} from '../AuthorityStaticReferenceQueries'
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
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  originalCurrentAidAnimation,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import {
  type OriginalSourceCombatState,
  type OriginalSourceCombatWrite,
  type OriginalSourceActorWords,
} from '../OriginalSourceActorWords'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import {
  readAuthorityOriginalAttackPayloadStatus,
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  peekAuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'

import {
  readAuthorityOriginalActorAnimationHeader8Zero,
  requestAuthorityOriginalActorAnimationTurn,
  interruptAuthorityOriginalActorAnimation,
} from '../AuthorityOriginalActorAnimation'
import {
  requestOriginalTurn,
} from '../OriginalTurnRequest'
import {
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../../shared/entity/Manager'
import {
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  assertScriptFinalizingDraft,
} from '../../../shared/scripting/ScriptEngine'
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
  interruptOriginalAttackGoalRun,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import AuthorityOriginalPcMotion, {
  assertAuthoritySourceDialoguePcPose,
} from '../AuthorityOriginalPcMotion'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalCurrentAid,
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
  check,
  normalBaseFlagNames,
  npcCaptureLive,
  type AnimationWork,
  type AuthorityOriginalPcTurnMotionClaim,
  type NpcRegistrationCapturePin,
  type PcActionCell,
  type PcAttackCancellation,
} from './support'
import {
  attackNativeMetadata,
  attackWorldRequest,
  dialogueActorInterrupt,
  dialogueActorTurn,
  impactGroundRevision,
  impactReferenceRevision,
  impactReferenceRow,
  nativeActorEquipmentMaintain,
  nativeFightFocusRead,
  nativeRetreatPlan,
  nativeRunToRequest,
  reviewAuthorityOriginalActorAnimationActor,
  sourceActorWordsRead,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_canDialoguePlayerExitCombat(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  native: AuthorityOriginalAttackNative | null,
  sourceToken: object | null,
): 0 | 1 {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    player === o.player &&
      !_self._p_dialogueCombatExit &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved dialogue combat-exit World required',
  )
  return draft.guard(() => {
    _self._p_dialogueCombatExit = true
    _self._p_dialogueCombatExitObservation = null
    const combat = _self._p_sourceCombat,
      core = _self._p_animation,
      revision = _self._p_animationRevision,
      reactions = _self._p_npcReactions,
      trace = {
        profile: null as string | null,
        followers: [] as readonly string[],
        nearby: [] as readonly string[],
        focusReads: [] as Readonly<{ id: string; focus: string | null }>[],
        checks: [] as Readonly<{ id: string; operation: string; value: 0 | 1 }>[],
      },
      leases = new Set<readonly string[]>(),
      closes: (() => void)[] = [],
      reviews: (() => void)[] = [],
      members = new Map<string, NonNullable<ReturnType<AuthorityRuntimeReferences['allocationRow']>>>(),
      pins = new Map<string, NpcRegistrationCapturePin>(),
      social = new Map<string, OriginalSocialPlanningLeader>(),
      lives = new Map<string, ReturnType<typeof captureAuthorityResourcePlanningLife>>(),
      live = () => {
        const now = _self._p_scope()
        check(
          now.options === o &&
            now.owned === owned &&
            _self._p_sourceAttack === pair &&
            _self._p_animation === core &&
            !_self._p_restore &&
            !_self._p_animationRestore &&
            !_self._p_nativeAttackRestore &&
            !_self._p_transitioning,
          'dialogue combat-exit owner changed',
        )
      },
      same = (id: string) => {
        live()
        check(
          _self._p_dialogueCombatExit && id === player.sourcePath,
          'actual controlled dialogue combat-exit PC required',
        )
      },
      retain = (review: () => void, close: () => void) => {
        closes.push(close)
        reviews.push(review)
      },
      canonical = (id: string | null) => (id === player.id ? player.sourcePath : id),
      links = (id: string) => {
        live()
        const key = id === player.sourcePath ? player.id : id
        let cap = social.get(key)
        if (!cap) {
          cap = captureOriginalSocialCombatLinks(
            o.social,
            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            key,
          )
          const held = cap
          let open = true
          const close = () => {
            if (open) {
              open = false
              disposeOriginalSocialPlanningLeader(o.social, held)
            }
          }
          retain(() => {
            live()
            check(open, 'dialogue party read expired')
            readOriginalSocialCombatLinks(o.social, held, draft)
          }, close)
          social.set(key, held)
        }
        return readOriginalSocialCombatLinks(o.social, cap, draft)
      },
      npc = (id: string) => {
        live()
        const member = members.get(id)
        check(
          member?.actor &&
            member.row.active &&
            member.row.originKind === 'initial-source' &&
            member.row.type === 'Npc',
          'actual enumerated initial Source dialogue NPC required',
        )
        const now = animationApply(impactReferenceRow, o.references, [member.row.handle]) as ReturnType<
          AuthorityRuntimeReferences['allocationRow']
        >
        check(
          now?.actor === member.actor &&
            now.row.key === member.row.key &&
            now.row.incarnation === member.row.incarnation &&
            now.row.active,
          'dialogue NPC Reference changed',
        )
        return member.actor
      },
      pin = (who: AuthorityEntity) => {
        let held = pins.get(who.sourcePath)
        if (!held) {
          held = _self._p_npcCapturePin(who)
          const value = held
          let open = true
          const close = () => {
            if (open) {
              open = false
              try {
                disposeManagerPlanningAllocation(o.manager, value.allocation)
              } finally {
                disposeAuthorityRawPlanningData(value.raw)
              }
            }
          }
          retain(() => {
            live()
            check(open && npc(who.sourcePath) === who, 'dialogue NPC read expired')
            assertManagerPlanningAllocation(o.manager, value.allocation, who as unknown as Entity, o.manager.entities)
            assertAuthorityRawPlanningData(value.raw)
          }, close)
          pins.set(who.sourcePath, value)
        }
        return held
      },
      reaction = (who: AuthorityEntity) => {
        const w = _self._p_animationWork,
          state =
            w && w.draft.deref() === draft && ['preparing', 'sealed'].includes(w.phase)
              ? w.npcReactionAfter
              : _self._p_npcReactions
        return state.actors.find(row => row.id === who.sourcePath)
      },
      field = (id: string, key: 0x13 | 0x14f | 0xda | 0x14 | 0x118): number => {
        const who = npc(id)
        if (key === 0x118) {
          links(id)
          return readOriginalSocialCombatNpcFlags(o.social, social.get(id)!, draft).npcFlags
        }
        const bound = pair && who === pair.actor ? pair : null
        if (key === 0xda) {
          if (bound) return peekAuthorityOriginalAttackNativeActorState(bound.native, _self, who, draft).critterFlags
          const row = reaction(who)
          if (row) return row.critterFlags
        }
        if (bound || who === o.target) {
          const source = readOriginalSpellActorState(o.resources, who, draft)
          if (key === 0x13) return source.objectFlags
          if (key === 0x14f) return source.type
          if (key === 0x14)
            return bound
              ? peekAuthorityOriginalAttackNativeActorState(bound.native, _self, who, draft).spellFlags
              : source.spellFlags
        }
        const held = pin(who)
        if (key === 0x13) {
          const base = readAuthorityRawPlanningField(held.raw, who, 'base')
          return readAuthorityRawPlanningFlags(
            held.raw,
            readAuthorityRawPlanningField(held.raw, base, 'flags'),
            normalBaseFlagNames,
          )
        }
        return readOriginalNpcWitnessField(held.raw, who, key)
      },
      life = (who: AuthorityEntity) => {
        if (who === pair?.actor || who === o.target) return readAuthorityResourceActor(o.resources, who, draft)
        let held = lives.get(who.sourcePath)
        if (!held) {
          held = captureAuthorityResourcePlanningLife(o.resources, draft, [who])
          const captured = held
          let open = true
          const close = () => {
            if (open) {
              open = false
              discardAuthorityResourcePlanningLife(captured.proof, o.resources)
            }
          }
          retain(() => {
            live()
            check(open, 'dialogue NPC Resource read expired')
            assertAuthorityResourcePlanningLife(captured.proof, o.resources, draft)
          }, close)
          lives.set(who.sourcePath, captured)
        }
        const row = held.rows[0]
        check(row && row.status !== 'unavailable', 'dialogue NPC requires its actual Resource life owner')
        return row
      }
    let completed = false,
      released = false
    const closeAll = () => {
      if (released) return
      released = true
      const errors: unknown[] = []
      for (let i = closes.length - 1; i >= 0; i--)
        try {
          closes[i]!()
        } catch (error) {
          errors.push(error)
        }
      if (errors.length) throw new AggregateError(errors, 'Dialogue combat-exit read release failed')
    }
    try {
      const result = canOriginalDialogueExitCombat(
        {
          guard: body => draft.guard(body),
          combatMode: id => {
            same(id)
            return Number((_self.sourceActorWords(o.resources, player, draft).critterFlags & 0x40000) !== 0) as 0 | 1
          },
          canAct: id => {
            if (id === player.sourcePath) {
              same(id)
              const source = readOriginalSpellActorState(o.resources, player, draft),
                resources = readAuthorityResourceActor(o.resources, player, draft),
                words = _self.sourceActorWords(o.resources, player, draft)
              return originalCritterCanAct(player, {
                guard: body => draft.guard(body),
                objectFlags: () => source.objectFlags,
                objectType: () => source.type,
                critterFlags: () => words.critterFlags,
                spellFlags: () => words.spellFlags,
                currentHp: () => resources.hitPoints,
                currentFatigue: () => resources.fatiguePoints,
              })
            }
            const who = npc(id)
            const value = originalCritterCanAct(who, {
              guard: body => draft.guard(body),
              objectFlags: () => field(id, 0x13),
              objectType: () => field(id, 0x14f),
              critterFlags: () => field(id, 0xda),
              spellFlags: () => field(id, 0x14),
              currentHp: () => life(who).hitPoints,
              currentFatigue: () => {
                const row = life(who)
                if ('fatiguePoints' in row) return row.fatiguePoints
                return readAuthorityResourcePlanningSourcePerception(o.resources, lives.get(id)!.proof, draft, who)
                  .fatiguePoints
              },
            })
            trace.checks.push(animationFreeze({ id, operation: 'can-act', value }))
            return value
          },
          hasCompatibleGoal: (id, goal) => {
            same(id)
            check(goal === 19, 'actual dialogue goal19 query required')
            const query = _self._p_pcGoalSlots(_self._p_animationWork, draft),
              header = readOriginalAttackGoalTable(19).header,
              headers = query.headers.filter(row => row.goal !== 19)
            headers.push(
              animationFreeze({
                goal: 19,
                priority: header[1]!,
                header8: header[2]!,
                aliases: animationFreeze([header[5]!, header[6]!, header[7]!] as const),
              }),
            )
            return Number(!!findOriginalActorCompatibleGoal(query.slots, query.handle, 19, headers)) as 0 | 1
          },
          recursiveFollowers: id => {
            same(id)
            const followers = readOriginalRecursiveFollowers(
              {
                guard: body => draft.guard(body),
                directFollowers: anchor => links(anchor).followerIds.map(follower => canonical(follower)!),
                objectType: () => {
                  throw Error('unused follower TYPE')
                },
                pcGroup: () => {
                  throw Error('unused PC group')
                },
                effectiveLevel: () => {
                  throw Error('unused follower level')
                },
              },
              id,
            )
            trace.followers = followers
            leases.add(followers)
            return followers
          },
          nearbyNpcs: (id, mask) => {
            same(id)
            check(mask === 0x10000, 'actual NPC vicinity type mask required')
            const ports = require('../AuthorityServer') as typeof import('../AuthorityServer'),
              services = native
                ? ports.readAuthorityNativeDialogueVicinityServices(server, _self, native, player, draft)
                : ports.readAuthoritySourceDialogueVicinityServices(server, _self, player, draft, sourceToken!),
              scope = captureAuthorityStaticReferenceRouteScope(services.queries),
              ground = animationApply(impactGroundRevision, services.ground, []),
              references = animationApply(impactReferenceRevision, o.references, []),
              ids: string[] = []
            let open = true
            const close = () => {
                if (open) {
                  open = false
                  disposeAuthorityStaticReferenceRouteScope(services.queries, scope)
                }
              },
              review = () => {
                live()
                check(
                  open &&
                    animationApply(impactGroundRevision, services.ground, []) === ground &&
                    animationApply(impactReferenceRevision, o.references, []) === references,
                  'dialogue vicinity spatial prefix changed',
                )
                services.review()
                assertAuthorityStaticReferenceRouteScope(services.queries, scope)
              }
            retain(review, close)
            const at = readOriginalSpellActorState(o.resources, player, draft).location,
              query = authorityDialogueVicinity(o.map.id!, at, { width: o.map.width, height: o.map.height })
            trace.profile = query.profile
            for (const strip of query.strips)
              for (const row of queryAuthorityStaticReferenceRouteScopeRectangleRows(
                services.queries,
                scope,
                strip.first,
                strip.last,
                mask,
              )) {
                const member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                  AuthorityRuntimeReferences['allocationRow']
                >
                check(
                  member?.actor &&
                    member.row.active &&
                    member.row.key === row.key &&
                    member.row.incarnation === row.incarnation &&
                    row.executable &&
                    row.facts.type === 16,
                  'actual loaded dialogue NPC allocation required',
                )
                check(
                  !members.has(member.actor.sourcePath),
                  'dialogue vicinity contains a duplicated Source allocation',
                )
                members.set(member.actor.sourcePath, member)
                ids.push(member.actor.sourcePath)
              }
            review()
            const list = animationFreeze(ids)
            trace.nearby = list
            leases.add(list)
            return list
          },
          combatFocus: id => {
            const who = npc(id)
            pin(who)
            const source = originalSocialActor(o.catalog, who.sourcePath)
            check(
              source.role === 'source' &&
                source.type === 'Npc' &&
                source.mapId === o.map.id &&
                source.prototype === who.base.prototype,
              'actual dialogue NPC Source focus seed required',
            )
            // All runtime focus writers use this World ledger. Absence of an
            // override retains the captured real Source value, including a
            // non-null initial focus; it never implies a neutral NPC.
            const row = reaction(who),
              focus = canonical(row ? row.combatFocusId : originalSocialReference(source, 'NPC_COMBAT_FOCUS'))
            trace.focusReads.push(animationFreeze({ id, focus }))
            return focus
          },
          isFighting: id => {
            const value = isOriginalDialogueNpcFighting(
              {
                guard: body => draft.guard(body),
                intField: (_id, key) => {
                  check(key === 0xda || key === 0x118, 'actual Fighting-mode field required')
                  return field(id, key)
                },
              },
              id,
            )
            trace.checks.push(animationFreeze({ id, operation: 'fighting', value }))
            return value
          },
          sameObject: (left, right) => {
            live()
            return canonical(left) === canonical(right)
          },
          // Managed list snapshots have no native nodes. Their independent
          // read captures remain retained until transaction finalization.
          releaseList: list => {
            live()
            check(leases.delete(list), 'actual unreleased dialogue query list required')
          },
        },
        player.sourcePath,
      )
      check(leases.size === 0, 'dialogue query list lease leaked')
      // A reached vicinity may contain many real actors. Retain every read
      // fence in one participant, preserving the host's fixed32-participant
      // ceiling for the complete dialogue/stance/facing transaction.
      draft.enlist({
        preflightApply: () => {
          live()
          check(
            !released &&
              _self._p_sourceCombat === combat &&
              _self._p_npcReactions === reactions &&
              _self._p_animationRevision === revision,
            'dialogue combat-exit read prefix changed',
          )
          for (const review of reviews) review()
        },
        apply() {},
        rollback: closeAll,
        publish: closeAll,
        discard: closeAll,
      })
      _self._p_dialogueCombatExitObservation = animationFreeze({
        result,
        ...trace,
        focusReads: animationFreeze(trace.focusReads),
        checks: animationFreeze(trace.checks),
      })
      completed = true
      return result
    } finally {
      try {
        if (!completed) closeAll()
      } finally {
        _self._p_dialogueCombatExit = false
      }
    }
  })
}

export function _m_prepareSourceDialoguePlayerInterruption(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  speaker: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope()
  check(
    player === o.player &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual Source dialogue player owner required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, player, draft, (review, _npc, walking) =>
      _self._p_prepareSourcePlayerInterruption(player, draft, review, walking),
    ),
  )
}

export function _m__p_prepareSourcePlayerInterruption(_self: AuthorityOriginalSpellWorld, 
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  review: () => void,
  walking: (token: object) => void,
): 0 | 1 {
  check(!_self._p_dialogueWalking && _self._p_pcMotion, 'actual unreserved Source walking interruption required')
  const invocation = { token: Object.freeze({}), owner: _self._p_pcMotion, draft, review }
  _self._p_dialogueWalking = invocation
  try {
    review()
    walking(invocation.token)
    review()
  } finally {
    _self._p_dialogueWalking = null
  }
  assertAuthoritySourceDialoguePcPose(_self._p_pcMotion, _self, draft)
  const result = _self._p_prepareDialoguePlayerInterruption(player, draft)
  review()
  return result
}

export function _m_sourceDialogueWalkingClaim(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalPcMotion, token: object, draft: ScriptTransactionDraft) {
  const invocation = _self._p_dialogueWalking,
    { options: o, owned } = _self._p_scope()
  check(
    invocation &&
      invocation.owner === owner &&
      owner === _self._p_pcMotion &&
      invocation.token === token &&
      invocation.draft === draft,
    'actual transient dialogue walking invocation required',
  )
  const review = () => {
    check(
      _self._p_dialogueWalking === invocation &&
        _self._p_scope().options === o &&
        _self._p_scope().owned === owned &&
        _self._p_pcMotion === owner,
      'dialogue walking invocation expired',
    )
    invocation.review()
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
  }
  review()
  return animationFreeze({
    bindings: animationFreeze({
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      references: o.references,
      currentAid: owned.aid,
    }),
    review,
  })
}

export function _m_sourceDialoguePcMotionOwners(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalPcMotion, draft?: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(
    owner === _self._p_pcMotion &&
      _self._p_pcMotionInputs &&
      _self._p_pcMotionContent &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore,
    'actual loaded Source dialogue motion owners required',
  )
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const w = _self._p_animationWork,
    command = draft && w?.draft.deref() === draft && w.phase === 'preparing' ? w.pcCombatCommand : null,
    combatCommand = command && !command.enabled && w!.pcCombatCommandPresentation.length === 2 ? command.token : null
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    currentAid: owned.aid,
    pcInputs: _self._p_pcMotionInputs,
    combatCommand,
  })
}

export function _m_requestSourceDialoguePlayerTurn(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  speaker: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope()
  check(
    player === o.player &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual Source dialogue facing owner required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, player, draft, review => {
      const result = _self._p_requestDialoguePlayerTurn(player, speaker, draft)
      review()
      return result
    }),
  )
}

export function _m_prepareNativeDialoguePlayerInterruption(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      player === o.player &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue player tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  return _self._p_prepareDialoguePlayerInterruption(player, draft)
}

export function _m__p_prepareDialoguePlayerInterruption(_self: AuthorityOriginalSpellWorld, player: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o, owned } = _self._p_scope()
  return draft.guard(() => {
    const core = _self._p_animation,
      revision = _self._p_animationRevision,
      existing = _self._p_animationWork
    check(
      core &&
        o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual realtime offline player animation registry required',
    )
    check(
      !existing || (existing.draft.deref() === draft && existing.phase === 'preparing'),
      'dialogue player requires the current preparing animation draft',
    )
    const live = () => {
      const now = _self._p_scope()
      check(
        now.options === o &&
          now.owned === owned &&
          _self._p_animation === core &&
          !_self._p_animationRestore &&
          !_self._p_nativeAttackRestore,
        'dialogue player owner changed',
      )
    }
    if (
      !(existing ? existing.plan.cells() : readOriginalAnimationSchedulerCells(core)).some(
        cell => cell.subject === player.sourcePath,
      )
    ) {
      draft.enlist({
        preflightApply: () => {
          live()
          check(_self._p_animationRevision === revision, 'empty dialogue player registry prefix changed')
        },
        apply() {},
        rollback() {},
      })
      return 1
    }
    const work = _self._p_animationDraft(draft),
      query = () => {
        live()
        return _self._p_pcGoalSlots(work, draft)
      },
      initial = query()
    return interruptOriginalActorGoalSlots(initial.handle, 3, 0, 1, {
      guard: body => draft.guard(body),
      slots: () => query().slots,
      interrupt: (slot, priority) => {
        const current = query(),
          actual = current.slots.find(row => row.slot === slot.slot),
          cell = work.plan.cells(player.sourcePath).find(row => row.slot === slot.slot)
        check(
          actual &&
            cell &&
            actual.flags === slot.flags &&
            actual.goalDepth === slot.goalDepth &&
            actual.rootGoal === slot.rootGoal &&
            actual.currentGoal === slot.currentGoal,
          'dialogue player physical slot changed',
        )
        const decision = decideOriginalActorGoalInterrupt(
          actual,
          priority,
          0,
          work.plan.view().inFlight?.slot ?? -1,
          current.headers,
        )
        if (decision.nativeReturn === 0 || decision.action === 'keep-header8') return decision.nativeReturn
        check(
          decision.action === 'cancel-and-cleanup',
          'dialogue player current-slot interruption requires its defining continuation owner',
        )
        const action = work.pcActionsAfter.find(row => row.common.key === cell.key)
        if (action) {
          if (action.kind === 'pc-move') _self._p_cancelPcMoveCell(work, action, draft)
          else if (action.kind === 'pc-turn') _self._p_cancelPcTurnCell(work, action, draft)
          else {
            check(
              action.kind === 'attack',
              'dialogue player interruption requires its defining ' + action.kind + ' cleanup owner',
            )
            _self._p_cancelPcAttackCell(work, action, draft)
          }
        } else if (cell.lane === 'fidget') {
          const idle = _self._p_findFidget(work.fidgetsAfter, cell.key)
          check(idle && idle.actor.deref() === player, 'actual dialogue player idle allocation required')
          _self._p_interruptPcFidget(work, idle, draft)
        } else check(false, 'dialogue player interruption requires its defining ' + cell.lane + ' cleanup owner')
        live()
        check(
          !work.plan.cells(player.sourcePath).some(row => row.key === cell.key),
          'dialogue player interruption retained its allocation',
        )
        return 1
      },
    })
  })
}

export function _m_requestNativeDialoguePlayerTurn(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  speaker: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      player === o.player &&
      speaker === o.target &&
      _self._p_pcMotion &&
      _self._p_pcMotionContent &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native player dialogue-facing tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  return _self._p_requestDialoguePlayerTurn(player, speaker, draft)
}

export function _m__p_requestDialoguePlayerTurn(_self: AuthorityOriginalSpellWorld, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  return draft.guard(() => {
    check(
      o.realtime === true &&
        !_self._p_attackActionAccounting.active &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual realtime offline player rotation mode required',
    )
    const source = readOriginalSpellActorState(o.resources, player, draft),
      target = readOriginalSourceActorState(o.resources, speaker, draft),
      direction = originalSpellRotationBetween(source.location, target.location)
    let work: AnimationWork | null = null,
      registered = false
    const request = requestOriginalTurn<OriginalInitializedActorGoalData>(player.sourcePath, direction, {
      guard: body => draft.guard(body),
      rotation: () => (peekAuthorityOriginalCurrentAid(owned.aid, player, draft) >>> 11) & 7,
      admitTurn: () => {
        const resources = readAuthorityResourceActor(o.resources, player, draft),
          words = _self.sourceActorWords(o.resources, player, draft)
        return originalCritterCanAct(player, {
          guard: body => draft.guard(body),
          objectFlags: () => source.objectFlags,
          objectType: () => source.type,
          critterFlags: () => words.critterFlags,
          spellFlags: () => words.spellFlags,
          currentHp: () => resources.hitPoints,
          currentFatigue: () => resources.fatiguePoints,
        })
      },
      combatMode: () => 0,
      isActiveActor: () => {
        throw Error('Native dialogue PC turn requires its actual realtime mode')
      },
      hasHeader8ZeroGoal: () => {
        const q = _self._p_pcGoalSlots(work ?? _self._p_animationWork, draft)
        return Number(!!findOriginalActorHeader8ZeroGoal(q.slots, q.handle, q.headers))
      },
      prepareTurn: (_id, requested) => {
        const currentWork = _self._p_animationDraft(draft)
        work = currentWork
        const query = () => _self._p_pcGoalSlots(currentWork, draft),
          q = query()
        const admitted = interruptOriginalActorGoalSlots(q.handle, 2, 0, 1, {
          guard: body => draft.guard(body),
          slots: () => query().slots,
          interrupt: (slot, priority) => {
            const current = query(),
              actual = current.slots.find(row => row.slot === slot.slot)
            check(
              actual && actual.flags === slot.flags && actual.currentGoal === slot.currentGoal,
              'PC turn constructor slot changed',
            )
            const decision = decideOriginalActorGoalInterrupt(
              actual,
              priority,
              0,
              currentWork.plan.view().inFlight?.slot ?? -1,
              current.headers,
            )
            check(decision.action === 'keep-header8', 'PC turn constructor requires completed primary interruption')
            return decision.nativeReturn
          },
        })
        return admitted === 0
          ? null
          : patchOriginalTurnGoalDirection(initializeOriginalActorGoalData(q.handle, 53), requested)
      },
      registerTurn: (_id, data) => {
        check(work, 'actual preparing PC turn constructor required')
        registered = !!_self._p_registerPcAction(work, player, data, draft)
        return registered ? 1 : 0
      },
    })
    const status =
      request.status === 'admission-blocked'
        ? 'inactive'
        : request.status === 'existing-header8-zero-goal'
          ? 'blocked-by-main'
          : request.status === 'priority-refused'
            ? 'interruption-refused'
            : request.status === 'registration-refused'
              ? 'capacity-refused'
              : request.status
    return animationFreeze({ nativeReturn: request.nativeReturn, status, direction, registered })
  })
}

export function _m_prepareSourceDialogueActors(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  player: AuthorityEntity,
  speaker: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope()
  check(
    player === o.player &&
      !_self._p_dialogueActors &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual Source dialogue actor preparation required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, player, draft, (review, _npc, walking) => {
      _self._p_dialogueActors = true
      try {
        prepareOriginalDialogueActors({
          guard: body => draft.guard(body),
          interruptPlayer: () => _self._p_prepareSourcePlayerInterruption(player, draft, review, walking),
          queuePlayerFacing: () => {
            review()
            _self._p_requestDialoguePlayerTurn(player, speaker, draft)
          },
          concealed: role => {
            review()
            const actor = role === 'player' ? player : speaker,
              state = readOriginalSourceActorState(o.resources, actor, draft)
            return readOriginalConcealment(
              {
                guard: body => draft.guard(body),
                intField: (_id, key) => {
                  review()
                  check(key === 0x14f || key === 0xda, 'actual concealment field required')
                  return key === 0x14f ? state.type : state.critterFlags
                },
              },
              actor.sourcePath,
            )
          },
          clearGroupConcealment: role => {
            throw Object.assign(
              Error(
                'Original Source dialogue ' +
                  role +
                  ' concealment requires its defining actor/follower flag, ART, interruption and idle owners',
              ),
              { code: 'UNSUPPORTED_SOURCE_DIALOGUE_CONCEALMENT' },
            )
          },
        })
        review()
      } finally {
        _self._p_dialogueActors = false
      }
    }),
  )
}

export function _m_prepareSourceDialogueSpeechFacing(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    owner = _self._p_actorAnimation
  check(
    listener === o.player &&
      owner &&
      !_self._p_dialogueSpeech &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual Source dialogue speech owner required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() =>
    _self._p_sourceDialogueScope(server, _self, speaker, listener, draft, review => {
      _self._p_dialogueSpeech = true
      try {
        const row = _self._p_actorRotationEnrollments.get(speaker.sourcePath)
        check(
          row?.actor === speaker && row.kind !== 'native-impact',
          'Source dialogue speaker needs its genuine independent ART/pose enrollment',
        )
        const actual = reviewAuthorityOriginalActorAnimationActor(_self, owner, speaker.sourcePath, draft),
          main = () => {
            review()
            const follower =
              row.kind === 'follower'
                ? readAuthorityOriginalFollowerTurnActor(row.owner, _self, speaker.sourcePath, draft)
                : null
            check(!follower || follower.actor === speaker, 'actual Source follower speech actor required')
            return (
              !!follower?.mainGoal || readAuthorityOriginalActorAnimationHeader8Zero(owner, speaker.sourcePath, draft)
            )
          }
        check(actual.actor === speaker, 'Source speech allocation changed')
        stageOriginalSpeechFacing(
          {
            guard: body => draft.guard(body),
            isDead: () =>
              originalCritterIsDead(readOriginalSourceActorState(o.resources, speaker, draft).resources.hitPoints),
            hasMainGoal: main,
            interrupt: (_actor, p, secondary, forced) => {
              review()
              return interruptAuthorityOriginalActorAnimation(owner, speaker.sourcePath, p, secondary, forced, draft)
            },
            rotationBetween: () => {
              review()
              return originalSpellRotationBetween(
                readOriginalSourceActorState(o.resources, speaker, draft).location,
                readOriginalSourceActorState(o.resources, listener, draft).location,
              )
            },
            requestTurn: (_actor, rotation) => {
              review()
              return requestAuthorityOriginalActorAnimationTurn(owner, speaker.sourcePath, rotation, draft)
            },
          },
          speaker,
          listener,
        )
        review()
      } finally {
        _self._p_dialogueSpeech = false
      }
    }),
  )
}

export function _m_prepareNativeDialogueActors(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  speaker: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      player === o.player &&
      speaker === o.target &&
      !_self._p_dialogueActors &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue actor tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  draft.guard(() => {
    _self._p_dialogueActors = true
    const core = _self._p_animation,
      revision = _self._p_animationRevision,
      combat = _self._p_sourceCombat,
      reactions = _self._p_npcReactions,
      review = () => {
        const now = _self._p_scope()
        check(
          now.options === o &&
            now.owned === owned &&
            _self._p_sourceAttack === pair &&
            _self._p_animation === core &&
            _self._p_animationRevision === revision &&
            _self._p_sourceCombat === combat &&
            _self._p_npcReactions === reactions &&
            !_self._p_restore &&
            !_self._p_animationRestore &&
            !_self._p_nativeAttackRestore &&
            !_self._p_transitioning,
          'Native dialogue actor prefix changed',
        )
      },
      live = () => {
        check(_self._p_dialogueActors, 'Native dialogue actor invocation expired')
        review()
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      }
    try {
      prepareOriginalDialogueActors({
        guard: body => draft.guard(body),
        interruptPlayer: (priority, secondary, forced) => {
          live()
          check(priority === 3 && secondary === 0 && forced === 1, 'actual dialogue interruption required')
          return animationApply(dialogueActorInterrupt, _self, [server, native, player, draft])
        },
        queuePlayerFacing: () => {
          live()
          animationApply(dialogueActorTurn, _self, [server, native, player, speaker, draft])
        },
        concealed: role => {
          live()
          const actor = role === 'player' ? player : speaker
          return readOriginalConcealment(
            {
              guard: body => draft.guard(body),
              intField: (id, key) => {
                live()
                check(
                  id === actor.sourcePath && (key === 0x14f || key === 0xda),
                  'actual dialogue concealment read required',
                )
                if (actor === player) {
                  const facts = readOriginalSpellActorState(o.resources, player, draft)
                  return key === 0x14f
                    ? facts.type
                    : (
                        animationApply(sourceActorWordsRead, _self, [
                          o.resources,
                          player,
                          draft,
                        ]) as OriginalSourceActorWords
                      ).critterFlags
                }
                return withAuthorityOriginalSourceAttackInputs(
                  pair.inputs,
                  draft,
                  read => {
                    check(
                      read.target() === speaker && read.actor() === pair.actor,
                      'actual dialogue speaker Input pair required',
                    )
                    return read.intField(speaker, key)
                  },
                  speaker,
                )
              },
            },
            actor.sourcePath,
          )
        },
        clearGroupConcealment: role => {
          live()
          throw Object.assign(
            new Error(
              'Original Source dialogue ' +
                role +
                ' concealment requires its defining actor/follower flag, ART, interruption and idle owners',
            ),
            { code: 'UNSUPPORTED_SOURCE_DIALOGUE_CONCEALMENT' },
          )
        },
      })
      live()
      draft.enlist({ preflightApply: review, apply() {}, rollback() {} })
    } finally {
      _self._p_dialogueActors = false
    }
  })
}

export function _m_prepareNativeDialogueSpeechFacing(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      speaker === o.target &&
      listener === o.player &&
      owner &&
      !_self._p_dialogueSpeech &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_nativeAttackRestore &&
      !_self._p_transitioning,
    'actual unreserved Native dialogue speech tuple required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeMetadata, _self, [native])
  draft.guard(() => {
    _self._p_dialogueSpeech = true
    const core = _self._p_animation,
      revision = _self._p_animationRevision,
      reactions = _self._p_npcReactions,
      review = () => {
        const now = _self._p_scope()
        check(
          now.options === o &&
            now.owned === owned &&
            _self._p_sourceAttack === pair &&
            _self._p_actorAnimation === owner &&
            _self._p_animation === core &&
            _self._p_animationRevision === revision &&
            _self._p_npcReactions === reactions &&
            !_self._p_restore &&
            !_self._p_animationRestore &&
            !_self._p_nativeAttackRestore &&
            !_self._p_transitioning,
          'Native dialogue speech owner prefix changed',
        )
      },
      live = () => {
        check(_self._p_dialogueSpeech, 'Native dialogue speech invocation expired')
        review()
        animationApply(animationAssertDraft, o.scripts.engine, [draft])
      },
      read = <T>(who: AuthorityEntity, body: (scope: AuthorityOriginalSourceAttackReadScope) => T): T => {
        live()
        check(who === speaker || who === listener, 'actual dialogue speech operand required')
        const result = withAuthorityOriginalSourceAttackInputs(
          pair.inputs,
          draft,
          scope => {
            check(scope.actor() === pair.actor && scope.target() === who, 'actual speech operand Input role required')
            return body(scope)
          },
          who,
        )
        live()
        return result
      }
    try {
      stageOriginalSpeechFacing(
        {
          guard: body => draft.guard(body),
          isDead: who => originalCritterIsDead(read(who, scope => scope.resources(who).hitPoints)),
          hasMainGoal: () => readAuthorityOriginalActorAnimationHeader8Zero(owner, speaker.sourcePath, draft),
          interrupt: (_actor, priority, secondary, forced) => {
            const result = interruptAuthorityOriginalActorAnimation(
              owner,
              speaker.sourcePath,
              priority,
              secondary,
              forced,
              draft,
            )
            live()
            return result
          },
          rotationBetween: (from, to) =>
            originalSpellRotationBetween(
              read(from, scope => scope.location(from)),
              read(to, scope => scope.location(to)),
            ),
          requestTurn: (_actor, requested) => {
            const result = requestAuthorityOriginalActorAnimationTurn(owner, speaker.sourcePath, requested, draft)
            live()
            return result
          },
        },
        speaker,
        listener,
      )
      live()
      draft.enlist({ preflightApply: review, apply() {}, rollback() {} })
    } finally {
      _self._p_dialogueSpeech = false
    }
  })
}

export function _m_sourcePcTurnMotionClaim(_self: AuthorityOriginalSpellWorld, 
  motion: AuthorityOriginalPcMotion,
  token: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcTurnMotionClaim {
  const { options: o, owned } = _self._p_scope(),
    inv = _self._p_pcTurnInvocation,
    claim = _self._p_pcTurnWord
  check(
    inv &&
      claim &&
      motion === _self._p_pcMotion &&
      token === inv.token &&
      token === claim.token &&
      draft === inv.draft &&
      inv.context,
    'actual transient PC turn word invocation required',
  )
  const review = () => {
    check(
      _self._p_pcTurnInvocation === inv && _self._p_pcTurnWord === claim && _self._p_pcMotion === motion,
      'PC turn motion claim expired',
    )
    _self._p_pcTurnContext(inv.work, inv.cell, draft, inv.context!, inv.external)
  }
  review()
  return animationFreeze({
    bindings: animationFreeze({
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      references: o.references,
      currentAid: owned.aid,
    }),
    beforeWord: claim.beforeWord,
    afterWord: claim.afterWord,
    direction: claim.direction,
    review,
  })
}

export function _m__p_pcTurnContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  draft: ScriptTransactionDraft,
  c: OriginalAttackGoalContext,
  external?: PcAttackCancellation,
): void {
  const inv = _self._p_pcTurnInvocation,
    event = w.plan.view().inFlight
  check(
    inv &&
      inv.work === w &&
      inv.cell === row &&
      inv.draft === draft &&
      _self._p_animationWork === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      row.kind === 'pc-turn' &&
      w.pcActionsAfter.includes(row),
    'actual PC turn callback lifetime required',
  )
  if (external)
    check(
      _self._p_pcTurnCancellation === external &&
        inv.external === external &&
        external.before.common === row.common &&
        (!event ||
          event.slot !== row.common.slot ||
          event.generation !== row.common.generation ||
          event.allocationSerial !== row.common.allocationSerial),
      'actual noncurrent PC turn cleanup required',
    )
  else
    check(
      event &&
        event.slot === row.common.slot &&
        event.generation === row.common.generation &&
        event.allocationSerial === row.common.allocationSerial,
      'actual selected PC turn event required',
    )
  check(
    c.frame === c.state.frames[c.depth] &&
      c.frame.goal === 53 &&
      c.frame.turnDirection === row.data.knownWords[30] &&
      c.frame.self.low === row.data.self.low &&
      c.frame.self.high === row.data.self.high,
    'actual initialized PC53 frame required',
  )
  _self._p_assertPcAction(row, w.plan.cells())
  animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
}

export function _m__p_stepPcTurn(_self: AuthorityOriginalSpellWorld, w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) {
  const { options: o, owned } = _self._p_scope()
  check(
    !_self._p_pcTurnInvocation && !_self._p_pcTurnWord && row.kind === 'pc-turn' && _self._p_pcMotionContent && _self._p_pcMotion,
    'actual unreserved PC turn owner required',
  )
  const inv = {
    token: animationFreeze({}),
    work: w,
    cell: row,
    draft,
    context: null as OriginalAttackGoalContext | null,
    cleanup: false,
    ...(external ? { external } : {}),
  }
  _self._p_pcTurnInvocation = inv
  let cancelled =
      !!row.state.process && ['reverse-cleanup', 'finish', 'post-interrupt'].includes(row.state.process.phase),
    freed = row.state.process?.phase === 'post-interrupt',
    retired = false
  const validate = (c: OriginalAttackGoalContext) => {
      inv.context = c
      _self._p_pcTurnContext(w, row, draft, c, external)
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        throw new Error('Original PC turn requires its defining ' + name + ' owner')
      },
    rotate = (c: OriginalAttackGoalContext, cleanup: boolean) => {
      validate(c)
      inv.cleanup = cleanup
      const current = () => peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
        words = () => _self.sourceActorWords(o.resources, o.player, draft)
      return (cleanup ? cleanupOriginalActorRotation : stepOriginalActorRotation)(
        {
          guard: body => draft.guard(body),
          spellFlags: () => words().spellFlags,
          objectType: () => 15,
          critterFlags: () => words().critterFlags,
          currentAid: current,
          combatMode: () => {
            check(!_self._p_attackActionAccounting.active, 'actual realtime PC turn mode required')
            return 0
          },
          isActiveActor: missing('turn actor'),
          rotationMode: () => {
            check(
              o.realtime === true && !_self._p_attackActionAccounting.active,
              'actual realtime4B8040 prefix required',
            )
            return 0
          },
          withRotation: withOriginalCritterAidRotation,
          validateArt: aid => {
            ;(aid & 1 ? readOriginalPcCombatStandArt : readOriginalPcUnarmedStandArt)(_self._p_pcMotionContent!, aid)
            return 0
          },
          setCurrentAid: (_id, aid) => {
            validate(c)
            const beforeWord = current(),
              plan = planOriginalActorRotation(
                (beforeWord >>> 11) & 7,
                c.frame.turnDirection!,
                cleanup ? 'cleanup' : 'ordinary',
              )
            check(
              plan.next !== null &&
                aid === withOriginalCritterAidRotation(beforeWord, plan.next) &&
                (beforeWord & 0x7c7c0) === 0,
              'actual standing PC rotation transformation required',
            )
            const claim = animationFreeze({ token: inv.token, beforeWord, afterWord: aid, direction: plan.next })
            _self._p_pcTurnWord = claim
            try {
              check(
                stageAuthorityOriginalPcTurnRotation(_self._p_pcMotion!, _self, inv.token, draft) === 1,
                'destroyed PC cannot rotate',
              )
            } finally {
              _self._p_pcTurnWord = null
            }
          },
          storeGoalAid: aid => {
            validate(c)
            c.frame.word = aid
          },
        },
        o.player.sourcePath,
        c.frame.turnDirection!,
      ).nativeReturn
    },
    host: OriginalAttackGoalHost = {
      guard: body => draft.guard(body),
      validateActor: id => {
        check(id === o.player.sourcePath, 'actual PC turn actor required')
      },
      validate,
      recover: () => 1,
      turnUpdate: c => rotate(c, false),
      cleanupTurn: c => rotate(c, true),
      rawInterruptMode: () => 0,
      goalAdded: () => {},
      goalRemoved: () => {},
      cancelAnimationEvents: id => {
        check(id === o.player.sourcePath && !cancelled, 'once-only PC turn event cancellation required')
        w.plan.cancelEvents(row.common.key)
        cancelled = true
      },
      freeSlot: id => {
        check(id === o.player.sourcePath && cancelled && !freed, 'actual PC turn free after cancellation required')
        freed = true
      },
      resetPathOnPop: (c, control) => {
        validate(c)
        const before = w.plan.readScratch(row.common.key),
          path = { ...before.path }
        if ((control & 0x01000000) === 0) path.maximumSteps = 0
        if (control & 0x02000000) path.flags = 1
        w.plan.stageScratch(row.common.key, animationFreeze({ ...before, path: animationFreeze(path) }))
      },
      afterInterrupt: id => {
        check(
          id === o.player.sourcePath &&
            freed &&
            cancelled &&
            !retired &&
            row.state.process?.phase === 'post-interrupt' &&
            !row.state.active,
          'actual PC turn post-interrupt completion required',
        )
        w.plan.finishEvent(row.common.key)
        w.plan.release(row.common.key)
        w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
        retired = true
        let data: OriginalInitializedActorGoalData | null = null
        const words = () => _self.sourceActorWords(o.resources, o.player, draft),
          query = (kind: 'fidget' | 'main') => {
            const q = _self._p_pcGoalSlots(w, draft)
            return Number(
              !!(kind === 'fidget'
                ? findOriginalActorCompatibleGoal(q.slots, q.handle, 2, q.headers)
                : findOriginalActorHeader8ZeroGoal(q.slots, q.handle, q.headers)),
            )
          }
        continueOriginalActorAfterInterrupt({
          guard: body => draft.guard(body),
          sourceId: () => id,
          objectType: () => 15,
          localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
          combatMode: () => Number((words().critterFlags & 0x40000) !== 0),
          critterFlags2: () => words().critterFlags2,
          startFidget: () =>
            requestOriginalFidget(id, {
              guard: body => draft.guard(body),
              legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              objectType: () => 15,
              assertionFailed: missing('PC idle type'),
              canStart: (_id, cost) => {
                check(cost === 0, 'actual zero-cost PC post-turn idle required')
                const state = readOriginalSpellActorState(o.resources, o.player, draft),
                  r = readAuthorityResourceActor(o.resources, o.player, draft)
                return originalCritterCanAct(o.player, {
                  guard: body => draft.guard(body),
                  objectFlags: () => state.objectFlags,
                  objectType: () => 15,
                  critterFlags: () => words().critterFlags,
                  spellFlags: () => words().spellFlags,
                  currentHp: () => r.hitPoints,
                  currentFatigue: () => r.fatiguePoints,
                })
              },
              isFidgeting: () => query('fidget'),
              hasMainGoal: () => query('main'),
              currentAid: () => peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
              artAnimation: originalCurrentAidAnimation,
              prepareGoal: (_id, goal) => {
                check(goal === 2 && !data, 'once-only PC post-turn idle constructor required')
                const q = _self._p_pcGoalSlots(w, draft)
                return (data = initializeOriginalActorGoalData(q.handle, 2))
              },
              addGoal: goal => {
                check(goal === data && data, 'actual PC post-turn idle DATA required')
                return _self._p_registerFidget(w, o.player, data, draft)
              },
            }),
        })
      },
      budgetInterrupt: missing('callback budget'),
      targetValid: missing('targetValid'),
      continuation: missing('continuation'),
      needsGetUp: missing('needsGetUp'),
      concealed: missing('concealed'),
      inAttackRange: missing('inAttackRange'),
      nearTarget: missing('nearTarget'),
      atTargetLocation: missing('atTargetLocation'),
      pathPause: missing('pathPause'),
      readPathFlags: missing('readPathFlags'),
      planLocation: missing('planLocation'),
      selectPathTurn: missing('selectPathTurn'),
      updateLocationPath: missing('updateLocationPath'),
      planApproach: missing('planApproach'),
      approachSound: missing('approachSound'),
      usesRangedWeapon: missing('usesRangedWeapon'),
      updateApproachTarget: missing('updateApproachTarget'),
      updateMoveTarget: missing('updateMoveTarget'),
      nextTileInterrupt: missing('nextTileInterrupt'),
      moveUpdate: missing('moveUpdate'),
      sceneryContext: missing('sceneryContext'),
      classifyBlocker: missing('classifyBlocker'),
      blockerInteractable: missing('blockerInteractable'),
      moveBegin: missing('moveBegin'),
      debitMotion: missing('debitMotion'),
      interactionAllowed: missing('interactionAllowed'),
      cleanupMotion: missing('cleanupMotion'),
      legacyNetworkFlags: missing('legacyNetworkFlags'),
      randomDelayMs: missing('randomDelayMs'),
      updateAttack: missing('updateAttack'),
      faceTarget: missing('faceTarget'),
      selectAttack: missing('selectAttack'),
      beginAttack: missing('beginAttack'),
      release: missing('release'),
      rangedTail: missing('rangedTail'),
      standing: missing('standing'),
      finish: missing('finish'),
      repeatAttack: missing('repeatAttack'),
      cleanupRoot: missing('cleanupRoot'),
      resetPathOnTerminate: missing('resetPathOnTerminate'),
    }
  try {
    const p = row.state.process,
      result = stepOriginalAttackGoalRun(
        row.state,
        p?.animationMs ?? w.plan.view().clockNative,
        p?.scheduleBase ?? 'current',
        host,
      )
    if (result.status === 'scheduled') {
      w.plan.schedule(row.common.key, result.state.dueNative)
      if (!external) w.plan.finishEvent(row.common.key)
    }
    if (result.status === 'ended') {
      check(freed && cancelled, 'PC turn retirement must cancel and free')
      if (!retired) {
        check(external, 'PC turn event must complete its post-interrupt tail')
        w.plan.release(row.common.key)
        w.pcActionsAfter = animationFreeze(w.pcActionsAfter.filter(cell => cell !== row))
      }
    } else {
      const next = animationFreeze({ ...row, state: result.state })
      _self._p_assertPcAction(next, w.plan.cells())
      w.pcActionsAfter = animationFreeze(w.pcActionsAfter.map(cell => (cell === row ? next : cell)))
    }
    return result
  } finally {
    _self._p_pcTurnWord = null
    _self._p_pcTurnInvocation = null
  }
}

export function _m__p_cancelPcTurnCell(_self: AuthorityOriginalSpellWorld, w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft): void {
  check(
    row.kind === 'pc-turn' && row.state.process === null && !_self._p_pcTurnCancellation,
    'actual noncurrent PC turn interruption required',
  )
  const external = animationFreeze({ token: animationFreeze({}), work: w, draft, before: row })
  _self._p_pcTurnCancellation = external
  w.pcActionsAfter = animationFreeze(
    w.pcActionsAfter.map(cell =>
      cell === row
        ? animationFreeze({ ...row, state: interruptOriginalAttackGoalRun(row.state, w.plan.view().clockNative) })
        : cell,
    ),
  )
  try {
    for (let n = 0; n < 16; n++) {
      const current = w.pcActionsAfter.find(cell => cell.common === row.common)
      check(current, 'actual PC turn cleanup continuation required')
      if (_self._p_stepPcTurn(w, current, draft, external).status === 'ended') return
    }
    check(false, 'PC turn cleanup callback bound exceeded')
  } finally {
    _self._p_pcTurnCancellation = null
  }
}

export function _m_nativeFightFocus(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  draft?: ScriptTransactionDraft,
): boolean {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    pair &&
      pair.native === native &&
      npcCaptureLive(pair.server) === server &&
      !_self._p_nativeAttackRestore &&
      !_self._p_nativeAttackRestorePreparing &&
      !_self._p_restore &&
      !_self._p_animationRestore &&
      !_self._p_transitioning,
    'actual unreserved Native retaliation tuple required',
  )
  animationApply(attackNativeMetadata, _self, [native])
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(
    !w ||
      w.phase === 'applied' ||
      (draft && w.draft.deref() === draft && (w.phase === 'preparing' || w.phase === 'sealed')),
    'Native retaliation observation requires the current draft or committed state',
  )
  const reactions = draft && w?.draft.deref() === draft ? w.npcReactionAfter : _self._p_npcReactions,
    current = reactions.actors.find(row => row.id === pair.actor.sourcePath)
  if (!current) return false
  const words = peekAuthorityOriginalAttackNativeActorState(native, _self, pair.actor, draft),
    flags = readOriginalSocialNativeEquipmentFlags(o.social, _self, pair.actor, draft),
    state = readOriginalNpcThreatState(
      {
        guard: body => (draft ? draft.guard(body) : body()),
        intField: (_id, key) => (key === 0xda ? words.critterFlags : flags),
        objectField: (_id, key) => (key === 0xe6 ? current.fleeingFromId : current.combatFocusId),
      },
      pair.actor.sourcePath,
    )
  return state.mode === 1 && (state.focus === o.player.id || state.focus === o.player.sourcePath)
}

export function _m_requestNativeRetaliation(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): boolean {
  if (!animationApply(nativeFightFocusRead, _self, [server, native, draft])) return false
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack!
  check(
    !_self._p_nativeRetaliation &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'exclusive realtime Native retaliation required',
  )
  const status = readAuthorityOriginalAttackPayloadStatus(pair.payload)
  if (status.pending || (status.active && status.rootGoal !== 7 && status.rootGoal !== 2)) return false
  const live = () => {
      check(
        _self._p_nativeRetaliation === invocation && animationApply(nativeFightFocusRead, _self, [server, native, draft]),
        'Native retaliation focus or owner changed',
      )
    },
    invocation = {
      server,
      native,
      draft,
      actor: pair.actor,
      validate: live,
      flag: null as {
        before: number
        after: number
        operation: 'equipment-all' | 'equipment-weapon' | 'tactical-throw' | 'retreat-start' | 'retreat-clear'
      } | null,
    },
    flags = () => {
      live()
      return readOriginalSocialNativeEquipmentFlags(o.social, _self, pair.actor, draft)
    },
    writeFlags = (
      after: number,
      operation: 'equipment-all' | 'equipment-weapon' | 'tactical-throw' | 'retreat-start' | 'retreat-clear',
    ) => {
      const before = flags(),
        mask =
          operation === 'equipment-all'
            ? 0xc0
            : operation === 'equipment-weapon'
              ? 0x80
              : operation === 'retreat-clear'
                ? 0x10000000
                : 0x40000000,
        expected = operation === 'retreat-start' ? (before | 0x50000000) >>> 0 : (before & ~mask) >>> 0
      check(!invocation.flag && after === expected, 'exact Native retaliation flag operation required')
      invocation.flag = { before, after, operation }
      try {
        stageOriginalSocialNpcWitnessFlags(o.social, _self, pair.actor, draft)
      } finally {
        invocation.flag = null
      }
      check(flags() === after, 'Native retaliation flag clear must be visible in the same draft')
    },
    read = <T>(body: (scope: AuthorityOriginalSourceAttackReadScope) => T): T => {
      live()
      return withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, scope => {
        check(
          scope.actor() === pair.actor && scope.target() === o.player,
          'actual Native retaliation Source pair required',
        )
        return body(scope)
      })
    },
    missing = (operation: string): never => {
      throw Object.assign(new Error('Native retaliation requires ' + operation), {
        code: 'UNSUPPORTED_SOURCE_NATIVE_RETALIATION',
        operation,
      })
    }
  _self._p_nativeRetaliation = invocation
  try {
    const dirty = flags(),
      kind = (dirty & 0x40) !== 0 ? 'all' : (dirty & 0x80) !== 0 ? 'weapon' : null
    if (kind) {
      animationApply(nativeActorEquipmentMaintain, _self, [native, kind, o.player, draft])
      writeFlags(
        (flags() & ~(kind === 'all' ? 0xc0 : 0x80)) >>> 0,
        kind === 'all' ? 'equipment-all' : 'equipment-weapon',
      )
    }
    const self = animationApply(animationReferenceHandle, o.references, [pair.actor]),
      target = animationApply(animationReferenceHandle, o.references, [o.player])
    check(self && target, 'actual initialized retaliation References required')
    let requested = false
    const context: OriginalNpcAgendaContext = {
        actor: self,
        target,
        state: 1,
        action: 0,
        spell: 10000,
        category: -1,
        item: null,
        leader: null,
        targetMode: -1,
      },
      actor = (who: OriginalNpcAgendaHandle) => {
        live()
        check(who.low === self.low && who.high === self.high, 'actual retaliation actor Reference required')
      },
      focus = (who: OriginalNpcAgendaHandle | null) => {
        live()
        check(
          who && who.low === target.low && who.high === target.high,
          'actual retaliation focus Reference required',
        )
      },
      packet = (who: OriginalNpcAgendaHandle) => {
        actor(who)
        return read(scope => {
          assertOriginalSocialCatalog(o.catalog)
          const id = scope.intField(pair.actor, 0x11a),
            row = o.catalog.aiPackets.rows.find(row => row.id === id)
          check(row && row.values.length === 17, 'actual retaliation AI packet required')
          return row.values
        })
      },
      npcFlags = (who: OriginalNpcAgendaHandle) => {
        actor(who)
        return flags()
      },
      distance = (who: OriginalNpcAgendaHandle, to: OriginalNpcAgendaHandle | null) => {
        actor(who)
        focus(to)
        return read(scope => {
          const a = scope.location(pair.actor),
            b = scope.location(o.player)
          return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
        })
      },
      retreat = (state: OriginalNpcAgendaContext) =>
        runOriginalNpcRetreatAction(
          {
            guard: body => draft.guard(body),
            packet,
            npcFlags,
            distance,
            setNpcFlags: (who, value) => {
              actor(who)
              writeFlags(value, 'retreat-clear')
            },
            location: who => {
              if (who && who.low === self.low && who.high === self.high) {
                actor(who)
                return read(scope => scope.location(pair.actor))
              }
              focus(who)
              return read(scope => scope.location(o.player))
            },
            findPath: request => {
              actor(request.actor)
              const positions = read(scope => ({
                from: scope.location(pair.actor),
                target: scope.location(o.player),
              }))
              check(
                request.flags === 0x800 &&
                  request.maximumSteps === 100 &&
                  request.from[0] === positions.from.low &&
                  request.from[1] === positions.from.high &&
                  request.target[0] === positions.target.low &&
                  request.target[1] === positions.target.high,
                'actual4AC7B0 Source retreat packet required',
              )
              return animationApply(nativeRetreatPlan, _self, [
                native,
                o.player,
                request.retreatDistance,
                draft,
              ]) as OriginalRetreatPathResult
            },
            requestMove: (who, location) => {
              actor(who)
              const result = animationApply(nativeRunToRequest, _self, [native, location, draft]) as number
              requested = result !== 0
              return result
            },
          },
          state,
        ),
      tactical = (state: OriginalNpcAgendaContext, distance: bigint) =>
        tryOriginalNpcTacticalThrow(
          {
            guard: body => draft.guard(body),
            npcFlags,
            setNpcFlags: (who, value) => {
              actor(who)
              writeFlags(value, 'tactical-throw')
            },
            throwingInvestment: who => {
              actor(who)
              return read(scope =>
                originalNpcRawBasicSkill(
                  {
                    objectType: a => scope.intField(a, 0x14f),
                    skillWord: (a, index) => scope.intArrayField(a, 0xdd, index),
                  },
                  pair.actor,
                  3,
                ),
              )
            },
            findThrowItem: () => missing('462760 tactical throw item selection'),
            throwRadius: () => missing('466230 tactical throw radius'),
            targetLocation: () => missing('tactical throw location'),
            pathBlocker: () => missing('4ADE00 tactical throw path'),
            withNearbyActors: () => missing('tactical throw nearby list'),
            dead: () => missing('tactical throw health'),
            blocksThrow: () => missing('4AE3A0 tactical throw predicate'),
            throwAt: () => missing('434F80 tactical throw goal'),
          },
          state,
          distance,
        )
    dispatchOriginalNpcAction(
      {
        guard: body => draft.guard(body),
        turnBased: () => false,
        activeActor: () => missing('active-turn actor'),
        npcFlags,
        retreat,
        spell: () => missing('spell action'),
        actionTwo: () => missing('action2'),
        item: () => missing('item action'),
        idle: () => missing('idle action'),
        fleeing: () => missing('flee action'),
        surrendered: () => missing('surrender action'),
        fighting: state =>
          runOriginalNpcFightingAction(
            {
              guard: body => draft.guard(body),
              packet,
              npcFlags,
              setNpcFlags: (who, value) => {
                actor(who)
                writeFlags(value, 'retreat-start')
              },
              distance,
              random: (minimum, maximum) => {
                live()
                check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved retaliation RNG required')
                return draft.random(minimum, maximum)
              },
              retreat,
              tacticalThrow: tactical,
              requestAttack: (who, to, sound) => {
                actor(who)
                focus(to)
                const result = animationApply(attackWorldRequest, _self, [native, o.player, sound, draft]) as number
                requested = result === 1
                return result
              },
            },
            state,
          ),
      },
      context,
    )
    live()
    return requested
  } finally {
    _self._p_nativeRetaliation = null
  }
}

export function _m_sourceCombatState(_self: AuthorityOriginalSpellWorld, draft?: ScriptTransactionDraft): OriginalSourceCombatState {
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  if (draft !== undefined) {
    let active = false
    try {
      animationApply(animationAssertDraft, o.scripts.engine, [draft])
      active = true
    } catch {}
    if (!active) assertScriptFinalizingDraft(o.scripts.engine, draft)
    if (w && w.draft.deref() === draft && (w.phase === 'preparing' || w.phase === 'sealed')) {
      check(_self._p_sourceCombat === w.combatBefore, 'Source combat candidate prefix changed')
      return w.combatAfter
    }
  }
  return _self._p_sourceCombat
}

export function _m_stageSourceCombat(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  field: OriginalSourceCombatWrite,
  value: number,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row && row.native === native && w && w.draft.deref() === draft && w.phase === 'preparing' && w.adapters.attack,
    'actual selected Source combat Work required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
    const reading = readAuthorityOriginalAttackCallback(token, native, _self, draft)
    // This is a borrowed view of the Native invocation. Its caller owns
    // close(); closing it here would revoke the still-executing callback.
    const itemTrigger = field === 'itemTriggerSourceLow' || field === 'itemTriggerSourceHigh'
    check(
      reading.port === (itemTrigger ? 'beginAttack' : 'selectAttack') &&
        reading.actor === row.actor &&
        reading.target,
      'Source combat writes require their actual selected callback and actor/target pair',
    )
    // Both equipment notification and the attacker's combat music belong to
    // this actual invocation. Global music storage does not become PC-only
    // merely because the original first playable target was the local PC.
    // The already authenticated PC pair keeps its established read set.
    // Additional NPC music roles borrow the real active target view, as
    // equipment notification already does for either target family.
    if (itemTrigger || reading.target !== o.player)
      withAuthorityOriginalSourceAttackActiveInputs(row.inputs, _self, draft, scope =>
        check(
          scope.actor() === row.actor && scope.target() === reading.target,
          'actual selected combat-write inputs required',
        ),
      )
    if (field === 'pcCritterFlags')
      check(reading.target === o.player, 'Source PC combat flags require their actual actor/PC pair')
    check(Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'native combat DWORD required')
    const before = _self.sourceCombatState(draft)
    if (itemTrigger) w.combatAfter = animationFreeze({ ...before, [field]: value })
    else if (field === 'pcCritterFlags') {
      check((value & ~0x40000) === 0, 'only verified PC combat-mode bit is writable')
      w.combatAfter = animationFreeze({ ...before, pcCritterFlags: value })
    } else if (field === 'musicActive') {
      check(value === 1, 'only reached combat music start is implemented')
      w.combatAfter = animationFreeze({ ...before, musicActive: 1 })
    } else if (field === 'musicResume0' || field === 'musicResume1') {
      const resume: [number, number] = [before.musicResume[0], before.musicResume[1]]
      resume[field === 'musicResume0' ? 0 : 1] = value
      w.combatAfter = animationFreeze({ ...before, musicResume: animationFreeze(resume) })
    } else {
      check(field === 'trackHandle' || field === 'loopHandle', 'known Source combat state field required')
      w.combatAfter = animationFreeze({ ...before, [field]: value })
    }
    assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
    check(
      _self._p_animationWork === w &&
        _self._p_sourceAttack === row &&
        _self._p_options === o &&
        _self._p_sourceCombat === w.combatBefore,
      'Source combat state owner changed',
    )
  })
}

export function _m__p_pcCombatEntryBody(_self: AuthorityOriginalSpellWorld, w: AnimationWork, aid: number): object | null {
  if (originalCurrentAidAnimation(aid) !== 8) return null
  const rows = w.pcActionsAfter.filter(row => row.kind === 'knockdown')
  const row = rows[0]
  check(
    rows.length === 1 &&
      row &&
      row.state.frames.length === 1 &&
      row.state.frames[0]!.goal === 63 &&
      w.pcActionsBefore.includes(row),
    'combat entry requires the unchanged actual GetUp allocation',
  )
  _self._p_assertPcAction(row, w.plan.cells())
  return row.common.key
}

export function _m_sourceAttackPcCombatArt(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  aid: number,
  draft: ScriptTransactionDraft,
): ReturnType<typeof readOriginalPcCombatStandArt> {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack,
    w = _self._p_animationWork,
    content = _self._p_pcMotionContent
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      content,
    'actual selected Source Work and captured PC content required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const reading = readAuthorityOriginalAttackCallback(token, native, _self, draft)
  check(
    reading.port === 'selectAttack' &&
      reading.actor === row.actor &&
      reading.target === o.player &&
      _self.sourceCombatState(draft).pcCritterFlags === 0x40000,
    'actual PC combat-mode invocation required',
  )
  assertOriginalPcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    currentAid: owned.aid,
  })
  const current = readAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
  check(
    Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid === ((current & ~15) | 1) >>> 0,
    'PC combat ART must preserve its actual current body and animation',
  )
  const clip = _self._p_pcCombatEntryBody(w, aid)
    ? readOriginalPcKnockdownArt(content, aid)
    : readOriginalPcCombatStandArt(content, aid)
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  check(
    _self._p_pcMotionContent === content &&
      _self._p_animationWork === w &&
      _self._p_sourceAttack === row &&
      _self._p_options === o,
    'PC combat content owner changed',
  )
  return clip
}

export function _m_sourcePcAidWriteClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): Readonly<{
  actor: AuthorityEntity
  content: OriginalPcMotionContent
  beforeWord: number
  afterWord: number
  knockdownCell: object | null
}> {
  const claim = _self._p_pcCombatAidClaim,
    row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    claim &&
      row &&
      claim.owner === owner &&
      claim.native === native &&
      row.native === native &&
      claim.callback === token &&
      claim.draft === draft &&
      claim.work === w &&
      w?.phase === 'preparing',
    'actual transient PC combat writer claim required',
  )
  const { options: o, owned } = _self._p_scope()
  check(
    owned.aid === owner && _self._p_pcMotionContent === claim.content && row.actor === claim.actor,
    'PC combat writer claim lost its exact owners',
  )
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  check(
    _self.sourceCombatState(draft).pcCritterFlags === 0x40000 &&
      peekAuthorityOriginalCurrentAid(owner, o.player, draft) === claim.beforeWord,
    'PC combat writer claim prefix changed',
  )
  return animationFreeze({
    actor: claim.actor,
    content: claim.content,
    beforeWord: claim.beforeWord,
    afterWord: claim.afterWord,
    knockdownCell: _self._p_pcCombatEntryBody(w, claim.afterWord),
  })
}
