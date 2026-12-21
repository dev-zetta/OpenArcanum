// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { AuthorityEntity } from '../AuthorityTypes'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import type {
  AuthorityOriginalNpcEquipmentExpected,
  AuthorityOriginalNpcEquipmentPickupCompletion,
} from '../AuthorityOriginalNpcEquipment'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import Prototype from '../../../shared/entity/Prototype'
import Entity from '../../../shared/entity/Entity'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntityPlanningAllocationStamp,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership from '../InventoryOwnership'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from '../OriginalNotificationReferences'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidateRow,
} from '../AuthorityRuntimeReferences'
import type AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'
import {
  type OriginalNpcMotionRunResult,
  readAuthorityOriginalNpcRunMotionEffect,
  stageAuthorityOriginalNpcRunBegin,
  stageAuthorityOriginalNpcRunUpdate,
  stageAuthorityOriginalNpcRunMoveCleanup,
  stageAuthorityOriginalNpcRunRootCleanup,
  stageAuthorityOriginalNpcRunRotation,
  stageAuthorityOriginalNpcPickupFinish,
  readAuthorityOriginalNpcCurrentAid,
} from '../AuthorityOriginalNpcMotion'
import {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcRunInputs,
} from '../AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcPlannerInputs } from '../AuthorityOriginalNpcPlannerInputs'
import OriginalConversationState from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  captureAuthorityOriginalEmptyRegistrationClock,
  assertAuthorityOriginalEmptyRegistrationClock,
  type AuthorityOriginalEmptyRegistrationClock,
} from '../AuthorityOriginalSpellCasting'
import type AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerCheckpoint,
} from '../OriginalAnimationScheduler'
import {
  type AuthorityOriginalNpcRouteWorldOptions,
  reserveAuthorityOriginalNpcRouteRegistration,
  reserveAuthorityOriginalNpcRouteRegistrationPrefix,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  readAuthorityOriginalNpcRoutePickupNear as routePickupNear,
  readAuthorityOriginalNpcRouteCollision as routeCollision,
  readAuthorityOriginalNpcRouteCollisionBlocked as routeBlocked,
  readAuthorityOriginalNpcRouteAdjacent as routeAdjacent,
  readAuthorityOriginalNpcRouteTerrainBlocked as routeTerrain,
  readAuthorityOriginalNpcRouteFirstRestriction as routeRestriction,
  readAuthorityOriginalNpcRouteObjectRestricts as routeRestricts,
  readAuthorityOriginalNpcRouteFirstSpecialRestriction as routeSpecial,
  readAuthorityOriginalNpcRouteDestinationBlocked as routeDestination,
  readAuthorityOriginalNpcRouteSelectedObjectFlags as routeBaseFlags,
  assertAuthorityOriginalNpcRoutePlanningInstall as routePlanningInstall,
  planAuthorityOriginalNpcRouteNativePath as routeNativePath,
  tryAuthorityOriginalNpcRouteAdjacentNativePath as routeAdjacentNativePath,
  readAuthorityOriginalNpcRouteSelectedRunFacts as routeRunFacts,
  readAuthorityOriginalNpcRouteRunSceneryContext as routeSceneryContext,
  readAuthorityOriginalNpcRouteRunNextTileInterrupt as routeNextTileInterrupt,
  lookupAuthorityOriginalNpcRouteFootstep as routeFootstep,
  runAuthorityOriginalNpcRouteCenterEffects as routeCenter,
} from '../AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalSourceRegistrationQueuePrefix,
  assertAuthorityOriginalSourceRegistrationQueueWorld,
  assertAuthorityOriginalSourceRegistrationOperation,
  reviewAuthorityOriginalSourceRegistrationCurrentSupplier,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationOperation,
  assertAuthorityOriginalNpcRunQueueWorld,
  readAuthorityOriginalNpcRunQueueInitialState,
  readAuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunRegistrationEnabled,
  readAuthorityOriginalNpcRunCombatMode,
  readAuthorityOriginalNpcPickupCounter,
  appendAuthorityOriginalNpcRunRegistrationCaptures,
  accountAuthorityOriginalNpcRun,
  arbitrateAuthorityOriginalNpcRunPriority,
  presentAuthorityOriginalNpcRunMutedSound,
  readAuthorityOriginalNpcRunCasting,
  readAuthorityOriginalNpcRunActorPriority,
  assertAuthorityOriginalNpcRunSchedulerBinding,
  readAuthorityOriginalNpcRunSchedulerWork,
  readAuthorityOriginalNpcRunSchedulerClock as worldSchedulerClock,
  captureAuthorityOriginalNpcRunSchedulerRegistration,
  assertAuthorityOriginalNpcRunSchedulerRegistration,
  readAuthorityOriginalNpcRunSchedulerSnapshot,
  readAuthorityOriginalNpcRunSchedulerRestore,
} from '../AuthorityOriginalSpellWorld'
import {
  createOriginalQueuedRunState,
  validateOriginalRunScratch,
  validateOriginalQueuedRunState,
  requestOriginalQueuedRun,
  requestOriginalQueuedMoveNear,
  interruptOriginalQueuedRun,
  stepOriginalQueuedRun,
  type OriginalQueuedRunState,
  type OriginalRunContext,
  type OriginalRunNativePoint,
  type OriginalRunPath,
  type OriginalRunScratch,
  type OriginalQueuedRunHost,
} from '../OriginalQueuedRun'
import { findOriginalRunPath, type OriginalRunPlannerHost } from '../OriginalRunPlanner'
import type {
  AuthorityNpcPlanningBudgetReading,
  AuthorityNpcPlanningBudgetCheckpoint,
  OriginalNpcPlanningBudgetImage,
  OriginalNpcPlanningBudgetState,
} from '../AuthorityOriginalNpcPlanningBudget'
import { originalActorCollisionFlags } from '../OriginalActorCollision'
import { originalSpellRotationBetween } from '../OriginalSpellGeometry'
import AuthorityOriginalNpcRunQueue from '../AuthorityOriginalNpcRunQueue'
import {
  check,
  clock,
  coldPumpCell,
  fail,
  fromPair,
  frozen,
  handleFor,
  integer,
  interlocutor,
  inventorySpeedGrant,
  missing,
  owners,
  pair,
  pickupPinDelete,
  pickupPinGet,
  pickupSetClear,
  planningDeref,
  planningSetEach,
  planningSetHas,
  planningSetSize,
  planningWeakGet,
  point,
  proof,
  releaseInventorySpeedGrant,
  retired,
  same,
  sharedApply,
  signed,
  steps,
  sync,
  type AuthorityOriginalNpcPickupTarget,
  type AuthorityOriginalNpcRunOpcode,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunStep,
  type AuthorityOriginalNpcRunStepView,
  type PickupTargetPin,
  type PreparedAuthorityOriginalNpcRunQueue,
  type StepBinding,
  type Work,
} from './support'
import {
  equipmentReceipt,
  inventoryReceipt,
  pickupRequest,
  stepAssert,
} from '../AuthorityOriginalNpcRunQueue'

export function _m__p_slot400Flags(_self: AuthorityOriginalNpcRunQueue, work: Work): number {
  const o = _self._p_scope()
  _self._p_input(work)
  const facts = routeRunFacts(o.route, work.draft)
  check(facts.type === 16, 'actual selected source NPC required')
  let flags = (integer(facts.spellFlags) & 0x20000) !== 0 ? 3 : 0
  _self._p_reviewAi()
  if (signed(_self._p_ai!.packet.values[16]) === 0) flags |= 1
  //45F570 has an exact type2 Critter early true branch; no subtype/default.
  check(_self._p_aid(work) >>> 28 === 2, 'slot400 non-Critter requires actual native45F570 subtype authority')
  _self._p_reviewAi()
  _self._p_world(work.draft, 'live')
  return flags
}

export function _m__p_nextTile(_self: AuthorityOriginalNpcRunQueue, work: Work, c: OriginalRunContext): number {
  const o = _self._p_scope(),
    p = work.draft.stationaryObjectPose(o.actor.sourcePath)
  check(p.mapId === o.map.id, 'selected NPC left bound map')
  const result = routeNextTileInterrupt(
    o.route,
    {
      location: { low: p.location[1], high: p.location[0] },
      direction: _self._p_direction(work, c),
      pathFlags: c.state.path.flags,
      index: c.state.path.index,
      count: c.state.path.count,
      slotFlags: c.state.flags,
      slot400Flags: (c.state.flags & 0x400) !== 0 && (c.state.path.flags & 2) === 0 ? _self._p_slot400Flags(work) : null,
    },
    work.draft,
  )
  if (Object.hasOwn(result, 'blocker')) {
    check(result.blocker, 'actual nonnull near-end blocker write required')
    c.frame.blocker = _self._p_scriptId(result.blocker)
  }
  return result.interrupted
}

export function _m__p_host(_self: AuthorityOriginalNpcRunQueue, work: Work, requestKind: 'run' | 'move-near' = 'run'): OriginalQueuedRunHost {
  const o = _self._p_scope(),
    requireActor = (id: string) => check(id === o.actor.sourcePath, 'foreign native mover'),
    unsupported = (leaf: string): never => missing(leaf)
  return {
    ...(work.afterTarget ? { pickup: _self._p_pickupHost(work) } : {}),
    guard: <T>(body: () => T) => work.draft.guard(body),
    validateActor: id => {
      requireActor(id)
      _self._p_input(work)
    },
    executionFlags: () => _self._p_policy(work).executionFlags,
    mode: () => _self._p_policy(work).mode,
    rawCleanupMode: () => _self._p_policy(work).rawCleanupMode,
    rawInterruptMode: () => _self._p_policy(work).rawInterruptMode,
    admitRun: id => {
      requireActor(id)
      const flags = routeBaseFlags(o.route, work.draft),
        r = _self._p_input(work)
      _self._p_emptyFlags(work)
      if (flags & 3 || r.life !== 'conscious') return 0
      //45D790 also rejects Spell10000; its Source Input proof is empty.
      _self._p_emptyFlags(work)
      if (interlocutor.call(o.social, id, work.draft) !== null) return 0
      //44E830 ignores flags2 current cells. Native admission is tested first;
      // this one-payload Source owner must not retarget an ineligible cell or
      // invent the second payload required by that still-unsupported lifetime.
      if (requestKind === 'move-near' && work.after.active)
        check((work.after.flags & 2) === 0, 'marked current goal7 request needs a second native payload owner')
      return 1
    },
    interruptPriority: (id, priority, secondary, forced) => {
      requireActor(id)
      return arbitrateAuthorityOriginalNpcRunPriority(o.world, _self, o, id, priority, secondary, forced, work.draft)
    },
    ...(work.scheduler
      ? {
          acquireRunSlot: (id: string) => {
            requireActor(id)
            check(
              work.operation === 'request' && !work.after.active && work.cell === null,
              'fresh common Run allocation required',
            )
            const scheduler = work.scheduler!
            const cell = scheduler.allocate(id)
            if (!cell) return null
            check(cell.lane === 'run' && cell.subject === id, 'foreign common Run allocation')
            work.cell = cell
            // The actual common allocator resets ownerDepth/maxSteps in this
            // physical cell. Never carry Queue's last actor-local path across it.
            const scratch = validateOriginalRunScratch(scheduler.readScratch(cell.key))
            check(
              scratch.path.ownerDepth === -1 && scratch.path.maximumSteps === 0,
              'native common allocation scratch reset differs',
            )
            return createOriginalQueuedRunState(id, scratch.path, scratch.frameIntervalMs, scratch.extraTarget)
          },
        }
      : {}),
    encumbrance: id => {
      requireActor(id)
      return _self._p_movementInput(work).encumbrance
    },
    location: id => {
      requireActor(id)
      const p = work.draft.stationaryObjectPose(id)
      check(p.mapId === o.map.id, 'mover left bound map')
      return point({ low: p.location[1], high: p.location[0] })
    },
    prone: () => {
      const facts = routeRunFacts(o.route, work.draft)
      if (facts.baseFlags & 3) return 0
      check(facts.type === 16, 'actual selected NPC required')
      return Number(((_self._p_aid(work) >>> 6) & 31) === 7)
    },
    concealedNonPc: () => {
      const facts = routeRunFacts(o.route, work.draft)
      check(facts.type === 16, 'actual selected NPC required')
      return Number(((_self._p_aid(work) >>> 6) & 31) === 5)
    },
    isPc: id => {
      requireActor(id)
      _self._p_input(work)
      check(o.actor.base.type === 'Npc', 'selected source NPC required')
      return 0
    },
    rotation: id => {
      requireActor(id)
      return (_self._p_aid(work) >>> 11) & 7
    },
    routeLimit: (context, from, target) => _self._p_routeLimit(context, from, target),
    pathFlags: (_id, initial, second) => {
      requireActor(_id)
      return _self._p_pathFlags(work, initial, second)
    },
    findRoute: (id, from, target, flags, maximum) => {
      requireActor(id)
      return _self._p_findRoute(work, from, target, flags, maximum)
    },
    stopAction: id => {
      requireActor(id)
      _self._p_account(work, 'stop', 0)
    },
    rotate: (context, cleanup) => _self._p_physical(work, context, cleanup ? '0042C650' : '0042C440'),
    nextTileInterrupt: context => _self._p_nextTile(work, context),
    sceneryContext: (context, direction) => {
      _self._p_aid(work)
      const p = work.draft.stationaryObjectPose(o.actor.sourcePath)
      check(p.mapId === o.map.id, 'selected NPC left bound map')
      const result = routeSceneryContext(o.route, { low: p.location[1], high: p.location[0] }, direction, work.draft)
      return Object.freeze({ matched: result.matched, target: result.target ? _self._p_scriptId(result.target) : null })
    },
    classifyBlocker: (context, direction) => {
      const at = work.draft.stationaryObjectPose(o.actor.sourcePath),
        result = routeCollision(
          o.route,
          { location: { low: at.location[1], high: at.location[0] }, rotation: direction, flags: 5 },
          work.draft,
        )
      if (result.blocker) check(result.blockerClass !== null, 'native blocker class scratch is indeterminate')
      return Object.freeze({
        target: result.blocker ? _self._p_scriptId(result.blocker) : null,
        classification: result.blockerClass ?? 0,
      })
    },
    blockerInteractable: () => unsupported('4284F0 actual blocker profile predicate'),
    interactionAllowed: () => unsupported('4288A0 current humanoid/4AEB70 blocker permission'),
    moveBegin: context => _self._p_physical(work, context, '0042E9B0'),
    moveUpdate: context => _self._p_physical(work, context, '004305D0'),
    runCost: context => _self._p_runCost(work, context),
    discardedStandWord: (id, context) => {
      requireActor(id)
      _self._p_physical(work, context, '00430F20')
    },
    cleanupRoot: context => _self._p_physical(work, context, '0042B090'),
    defaultDelayMs: () => {
      const p = _self._p_policy(work)
      check(p.defaultDelayMs !== null, 'reached native default-delay policy is unbound')
      return p.defaultDelayMs
    },
    randomDelayMs: (a, b) => {
      check(work.draft.randomProfile() === 'original-lcg15-v1', 'actual original saved RNG required')
      return work.draft.random(a, b)
    },
    goalAdded: context => {
      check(
        context.depth >= 0 && context.depth < 8 && context.state.frames[context.depth] === context.frame,
        'actual native frame addition required',
      )
      _self._p_world(work.draft, 'live')
    },
    goalRemoved: context => {
      check(
        context.depth >= 0 && context.state.frames[context.depth] === context.frame,
        'actual native frame removal required',
      )
      _self._p_world(work.draft, 'live')
    },
    cancelAnimationEvents: id => _self._p_cancelEvents(work, id),
    freeSlot: id => _self._p_freeSlot(work, id),
    afterInterrupt: () => {
      _self._p_emptyFlags(work)
      const facts = routeRunFacts(o.route, work.draft)
      check(facts.type === 16, 'actual selected NPC required')
      if ((facts.critterFlags & 0x40000) === 0 && (facts.critterFlags2 & 2) === 0) return
      unsupported('4B4320 reached editor-global/conceal435BD0 owner')
    },
    budgetInterrupt: context => _self._p_budgetInterrupt(work, context),
  }
}

export function _m__p_routeLimit(_self: AuthorityOriginalNpcRunQueue, c: OriginalRunContext, from: OriginalRunNativePoint, target: OriginalRunNativePoint): number {
  const p = c.state.path,
    capacity = integer(p.capacity, 1, 4096),
    distance = Math.max(Math.abs(from.low - target.low), Math.abs(from.high - target.high))
  let maximum = signed(p.maximumSteps),
    limit = signed(p.maximumLimit)
  if (maximum < 0) maximum = 0
  if (maximum === 0) {
    maximum = distance * 4 + 5
    if (limit > capacity) limit = capacity
  } else {
    maximum += 5
    if (limit < maximum) {
      if (limit < 1) {
        limit = Math.min(capacity, distance * 4 + 5)
        if (limit < maximum) {
          if (limit < 1) limit = capacity
          else maximum = limit
        }
      } else maximum = limit
    }
  }
  p.maximumSteps = Math.min(capacity, integer(maximum, 0, 0x7fffffff))
  p.maximumLimit = integer(limit, 0, capacity)
  return p.maximumSteps
}

export function _m__p_findRoute(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  from: OriginalRunNativePoint,
  target: OriginalRunNativePoint,
  flags: number,
  maximumSteps: number,
) {
  const o = _self._p_scope(),
    mover = handleFor.call(o.references, o.actor)
  check(mover, 'actual mover handle required')
  readAuthorityOriginalNpcPlannerInputs(o.planner, work.draft)
  const policy = _self._p_policy(work),
    request = { actor: mover, from: pair(from), target: pair(target), flags, maximumSteps },
    adjacentPath = routeAdjacentNativePath(o.route, request, work.draft)
  if (adjacentPath) {
    check(_self._p_pending === work && work.phase === 'preparing', 'Queue changed during adjacent native planning')
    work.partial = adjacentPath.partialCount
    return Object.freeze({ count: adjacentPath.count, writtenDirections: adjacentPath.writtenDirections })
  }
  const budgetReading = work.scheduler?.captureSearchBudget(),
    atomic = routeNativePath(
      o.route,
      request,
      budgetReading?.value ?? work.budget,
      { npcSearchCountLimit: policy.npcSearchCountLimit, npcSearchElapsedLimit: policy.npcSearchElapsedLimit },
      work.draft,
    )
  if (atomic) {
    check(_self._p_pending === work && work.phase === 'preparing', 'Queue changed during atomic planning')
    const nextBudget = { ...atomic.budget, initialized: atomic.budget.initialized ?? atomic.budget.window !== 0 }
    if (budgetReading) work.scheduler!.replaceSearchBudget(budgetReading, nextBudget)
    else work.budget = nextBudget
    work.partial = atomic.path.partialCount
    return Object.freeze({ count: atomic.path.count, writtenDirections: atomic.path.writtenDirections })
  }
  const nullHandle = Object.freeze({ low: 0, high: 0 }),
    adjacent = (p: readonly [number, number], d: number) => routeAdjacent(o.route, fromPair(p), d, work.draft),
    restriction = (p: readonly [number, number]) => routeRestriction(o.route, fromPair(p), work.draft) ?? nullHandle,
    special = (p: readonly [number, number]) => routeSpecial(o.route, fromPair(p), work.draft) ?? nullHandle
  const common = {
    collisionFlags: originalActorCollisionFlags,
    terrainBlocked: (p: readonly [number, number], ignore: boolean) =>
      routeTerrain(o.route, fromPair(p), ignore ? 1 : 0, work.draft),
    restrictionObject: restriction,
    objectRestricts: (_a: OriginalObjectHandle, h: OriginalObjectHandle) => routeRestricts(o.route, h, work.draft),
    specialRestriction: special,
  }
  const host: OriginalRunPlannerHost = {
    greedy: {
      ...common,
      directionToward: (a, b) => originalSpellRotationBetween(fromPair(a), fromPair(b)),
      adjacent: (p, d) => {
        const r = adjacent(p, d)
        check(r, 'greedy native adjacent outside Source coverage')
        return pair(r)
      },
      collision: (_a, p, d, f) => routeBlocked(o.route, { location: fromPair(p), rotation: d, flags: f }, work.draft),
    },
    weighted: {
      ...common,
      beginSearch: () => _self._p_beginSearch(work),
      adjacent: (p, d) => {
        const r = adjacent(p, d)
        return r ? pair(r) : null
      },
      collision: (_a, p, d, f) => {
        const r = routeCollision(o.route, { location: fromPair(p), rotation: d, flags: f }, work.draft)
        if (r.blocker && (d & 1) !== 0)
          check(r.blockerClass !== null, 'native blocker class scratch is indeterminate')
        return {
          status: r.status,
          blocker: r.blocker ?? nullHandle,
          classification: r.blockerClass ?? 0,
          softPenalty: r.softPenalty,
        }
      },
      lightValue: () => missing('4D9240 actual source light numeric query'),
    },
    destinationBlocked: p => Number(routeDestination(o.route, fromPair(p), work.draft)),
  }
  const result = findOriginalRunPath(
    { actor: mover, from: pair(from), target: pair(target), flags, maximumSteps },
    host,
  )
  work.partial = result.partialCount
  return Object.freeze({ count: result.count, writtenDirections: result.writtenDirections })
}

export function _m__p_beginSearch(_self: AuthorityOriginalNpcRunQueue, work: Work): Readonly<{ admitted: boolean; finish?: () => void }> {
  if (work.scheduler) return work.scheduler.beginSearchBudget()
  const policy = _self._p_policy(work),
    b = work.budget,
    t = clock()
  if (!b.initialized || ((t - b.window) | 0) > 999) {
    b.window = t
    b.initialized = true
    b.count = 0
    b.elapsed = 0
  }
  if (b.count > policy.npcSearchCountLimit || b.elapsed > policy.npcSearchElapsedLimit)
    return Object.freeze({ admitted: false })
  b.count = (b.count + 1) | 0
  const start = clock()
  let complete = false
  return Object.freeze({
    admitted: true,
    finish: () => {
      check(!complete && _self._p_pending === work && work.phase === 'preparing', 'search clock receipt expired')
      complete = true
      if (start !== 0) b.elapsed = (b.elapsed + ((clock() - start) | 0)) | 0
    },
  })
}

export function _m__p_physical(_self: AuthorityOriginalNpcRunQueue, work: Work, context: OriginalRunContext, opcode: AuthorityOriginalNpcRunOpcode): number {
  const chain = work.cleanup
  if (opcode === '0042BD40')
    check(
      work.operation === 'step' &&
        !chain &&
        context.depth > 0 &&
        context.state.frames[0]?.goal === 15 &&
        context.frame.goal === 16 &&
        context.state.frames[context.depth] === context.frame &&
        context.state.currentState === 1 &&
        context.state.process?.origin === 'event' &&
        context.state.process.phase === 'callback',
      '42BD40 requires actual root15/child16:1 event row with native literal0',
    )
  check(
    _self._p_pending === work && work.phase === 'preparing' && !_self._p_callback,
    'actual physical callback requires its current private Work',
  )
  if (chain)
    check(
      work.operation === 'priority-interrupt' &&
        !work.cleanupComplete &&
        work.steps.size < chain.depth &&
        context.state.process?.origin === 'external' &&
        context.state.process.phase === 'reverse-cleanup' &&
        ['00430F20', '0042B090', '0042C650'].includes(opcode),
      'only actual ordered reverse-cleanup leaves may chain',
    )
  else check(work.steps.size === 0, 'one actual physical callback per native boundary')
  _self._p_live(work.draft)
  const o = _self._p_scope(),
    flags = _self._p_emptyFlags(work),
    step = Object.freeze({}) as AuthorityOriginalNpcRunStep,
    binding: StepBinding = {
      owner: new WeakRef(_self),
      work: work.token,
      draft: new WeakRef(work.draft),
      step,
      cleanupChain: chain?.token ?? null,
      context,
      opcode,
      spellFlags: flags.spellFlags,
      executing: true,
    }
  steps.set(step, binding)
  work.steps.add(step)
  _self._p_callback = binding
  try {
    const result = sync(
      opcode === '0042E9B0'
        ? stageAuthorityOriginalNpcRunBegin(o.motion, step, work.draft)
        : opcode === '004305D0'
          ? stageAuthorityOriginalNpcRunUpdate(o.motion, step, work.draft)
          : opcode === '00430F20'
            ? stageAuthorityOriginalNpcRunMoveCleanup(o.motion, step, work.draft)
            : opcode === '0042B090'
              ? stageAuthorityOriginalNpcRunRootCleanup(o.motion, step, work.draft)
              : opcode === '0042BD40'
                ? stageAuthorityOriginalNpcPickupFinish(o.motion, step, work.draft)
                : stageAuthorityOriginalNpcRunRotation(o.motion, step, work.draft, opcode === '0042C650'),
    )
    _self._p_installMotionResult(context, result)
    _self._p_world(work.draft, 'live')
    return result.nativeReturn
  } finally {
    binding.executing = false
    if (_self._p_callback === binding) _self._p_callback = null
  }
}

export function _m__p_installMotionResult(_self: AuthorityOriginalNpcRunQueue, c: OriginalRunContext, r: OriginalNpcMotionRunResult): void {
  check(
    r && typeof r === 'object' && !types.isProxy(r) && [0, 1].includes(r.nativeReturn),
    'genuine synchronous Motion result required',
  )
  c.state.flags = integer(r.slotFlags)
  c.state.path.flags = integer(r.pathFlags)
  c.state.path.index = integer(r.pathIndex, 0, c.state.path.capacity)
  c.state.extraTarget = r.extraTarget === null ? null : point(r.extraTarget)
  c.state.frameIntervalMs = integer(r.frameIntervalMs)
  c.frame.runCounter = signed(r.runCounter)
  integer(r.currentAid)
  if (Object.hasOwn(r, 'originalWord')) {
    check(c.frame === c.state.frames[c.depth], 'native frame superseded')
    c.frame.originalWord = integer(r.originalWord)
  }
  if (Object.hasOwn(r, 'word')) c.frame.word = integer(r.word)
}

export function _m_assertStep(_self: AuthorityOriginalNpcRunQueue, 
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
): void {
  const o = _self._p_scope(),
    w = _self._p_pending
  check(
    o.motion === motion &&
      b.draft.deref() === draft &&
      w &&
      w.token === b.work &&
      w.draft === draft &&
      sharedApply(planningSetHas, w.steps, [b.step]) &&
      sharedApply(planningWeakGet, steps, [b.step]) === b,
    'native step belongs to another owner/candidate',
  )
  if (b.cleanupChain !== null)
    check(
      w.cleanup?.token === b.cleanupChain &&
        w.steps.size >= 1 &&
        w.steps.size <= w.cleanup.depth &&
        (phase === 'live' || w.cleanupComplete),
      'reverse-cleanup step lost its complete actual chain',
    )
  else check(w.steps.size === 1 && !w.cleanup, 'ordinary physical step cannot join a cleanup chain')
  if (phase === 'live')
    check(w.phase === 'preparing' || w.phase === 'sealed', 'native step is no longer preparing/sealed')
  else if (phase === 'sealed') check(w.phase === 'sealed' || w.phase === 'applied', 'native step is not sealed')
  else if (phase === 'applied') check(w.phase === 'applied', 'native step was not installed')
  else fail('native step is terminal')
  _self._p_world(draft, w.phase === 'preparing' ? 'live' : w.phase)
}

export function _m__p_reviewExecutingStep(_self: AuthorityOriginalNpcRunQueue, 
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): OriginalRunContext {
  stepAssert.call(_self, b, motion, draft, 'live')
  check(b.executing && _self._p_callback === b, 'native step read outside its reached callback')
  _self._p_live(draft)
  const c = b.context
  check(c.state.process && c.state.frames[c.depth] === c.frame, 'actual native process/current frame required')
  return c
}

export function _m_readStep(_self: AuthorityOriginalNpcRunQueue, 
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcRunStepView {
  const c = _self._p_reviewExecutingStep(b, motion, draft)
  return Object.freeze({
    ...frozen(
      structuredClone({
        actorId: c.state.actorId,
        depth: c.depth,
        slotFlags: c.state.flags,
        spellFlags: b.spellFlags,
        path: c.state.path,
        frame: c.frame,
        extraTarget: c.state.extraTarget,
        frameIntervalMs: c.state.frameIntervalMs,
        process: c.state.process!,
      }),
    ),
    cleanupChain: b.cleanupChain,
  })
}

export function _m_adjacent(_self: AuthorityOriginalNpcRunQueue, 
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  at: OriginalRunNativePoint,
  direction: number,
): OriginalRunNativePoint | null {
  _self._p_reviewExecutingStep(b, motion, draft)
  const o = _self._p_scope(),
    r = routeAdjacent(o.route, point(at), integer(direction, 0, 7), draft)
  _self._p_live(draft)
  return r === null ? null : point(r)
}

export function _m_effort(_self: AuthorityOriginalNpcRunQueue, 
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  cost: number,
  kind: 'begin' | 'center' | 'crossing',
): 1 {
  const context = _self._p_reviewExecutingStep(b, motion, draft),
    work = _self._p_pending!
  check(cost === 1 || cost === 2, 'native realtime effort cost required')
  check(['begin', 'center', 'crossing'].includes(kind), 'actual effort kind required')
  const expected = context.depth > 0 && (context.state.flags & 0x40) !== 0 ? 1 : 2
  check(cost === expected, 'physical effort cost disagrees with actual native slot')
  if (kind === 'crossing') return _self._p_runCost(work, b.context)
  return _self._p_account(work, 'admit', cost)
}

export function _m_effect(_self: AuthorityOriginalNpcRunQueue, 
  step: AuthorityOriginalNpcRunStep,
  b: StepBinding,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  kind: 'center' | 'footstep' | 'slip',
  at?: OriginalRunNativePoint,
): Readonly<{ trapped: boolean; slipped: boolean }> | void {
  _self._p_reviewExecutingStep(b, motion, draft)
  const claim = readAuthorityOriginalNpcRunMotionEffect(motion, step, draft, kind)
  check(
    claim.kind === kind && (!at || same(point(at), point(claim.location))),
    'effect requires exact actual private Motion Work claim',
  )
  const o = _self._p_scope()
  if (kind === 'center') {
    const result = routeCenter(o.route, claim.location, draft)
    _self._p_world(draft, 'live')
    return result
  }
  if (kind === 'footstep') {
    const soundId = routeFootstep(o.route, { location: claim.location, currentAid: claim.currentAid }, draft)
    // Numeric lookup (including saved RNG) precedes explicit headless playback.
    presentAuthorityOriginalNpcRunMutedSound(o.world, _self, o, draft, soundId)
    _self._p_world(draft, 'live')
    return
  }
  return missing('435A90 actual native slip/fall owner')
}

export function _m_prepareFinalizedWorld(_self: AuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcRunQueue | undefined {
  check(
    !_self._p_checkpointRestore && !_self._p_busy && !_self._p_callback,
    'finish native callback before common preparation',
  )
  const work = _self._p_drafts.get(draft)
  if (!work) return undefined
  check(_self._p_pending === work && work.phase === 'preparing', 'native Queue finalizer replay')
  _self._p_review(work, 'live')
  work.phase = 'sealed'
  if (work.operation === 'read') return undefined
  const receipt = AuthorityOriginalNpcRunQueue._p_receipt(new WeakRef(_self), work.token, true)
  if (work.operation === 'equipment-flags') work.equipmentReceipt = receipt
  if (work.operation === 'inventory-flags') work.inventoryReceipt = receipt
  if (work.operation === 'request' || work.pickupRequest) work.controlReceipt = receipt
  if (work.pickupEffect) work.pickupEffectReceipt = receipt
  return receipt
}

export function _m__p_reviewEquipment(_self: AuthorityOriginalNpcRunQueue, work: Work): void {
  const saved = work.equipment,
    owner = saved && sharedApply(planningDeref, saved.owner, [])
  check(saved && owner, 'equipment Queue owner expired')
  _self._p_equipmentOwner(owner as AuthorityOriginalNpcEquipment, saved.expected)
  const b = work.before,
    a = saved.notified
  check(
    b.active &&
      (b.flags & 3) === 1 &&
      a.active &&
      a.flags === (b.flags | 0x80) >>> 0 &&
      a.actorId === b.actorId &&
      a.currentState === b.currentState &&
      a.frames === b.frames &&
      a.path === b.path &&
      a.extraTarget === b.extraTarget &&
      a.frameIntervalMs === b.frameIntervalMs &&
      a.dueAnimationMs === b.dueAnimationMs &&
      a.process === b.process,
    'equipment notification prefix acquired an unrelated effect',
  )
  const pickup = work.pickupRequest && (work.operation === 'priority-interrupt' || work.operation === 'request')
  check(
    work.operation === 'equipment-flags' || work.operation === 'request' || pickup,
    'equipment metadata crossed a different native boundary',
  )
  if (work.operation !== 'equipment-flags') {
    //436FA0 notified the OLD common allocation. Real synchronous reverse
    //cleanup frees that slot; a fresh44D730 goal15 starts at native flags1.
    //The maintenance/Social effects remain in this same actual transaction.
    if (pickup && work.cleanupComplete)
      check(
        work.cleanup &&
          (work.after.active ? work.after.frames[0]?.goal === 15 : !work.after.process && work.cell === null),
        'equipment notification may retire only through completed genuine pickup cleanup',
      )
    else
      check(
        work.after.active && (work.after.flags & 0x80) !== 0,
        'request lost its preceding native equipment notification',
      )
  }
}

export function _m__p_review(_self: AuthorityOriginalNpcRunQueue, work: Work, phase: AuthorityOriginalNpcRunQueuePhase): void {
  check(_self._p_pending === work && _self._p_drafts.get(work.draft) === work, 'native queue prefix was superseded')
  check(
    _self._p_state === (phase === 'applied' ? work.after : work.before) &&
      _self._p_slotGeneration === (phase === 'applied' ? work.generation : work.beforeGeneration) &&
      _self._p_pump === (phase === 'applied' ? work.pump : work.beforePump) &&
      _self._p_sharedCell === (phase === 'applied' ? work.cell : work.beforeCell) &&
      _self._p_retainedTarget === (phase === 'applied' ? work.afterTarget : work.beforeTarget),
    'installed Queue prefix/generation/pump/allocation differs',
  )
  _self._p_reviewPump(work.after, work.pump, work.generation)
  _self._p_reviewPump(work.before, work.beforePump, work.beforeGeneration)
  _self._p_world(work.draft, phase)
  _self._p_ownedFrames(work.before, work.beforeTarget)
  _self._p_ownedFrames(work.after, work.afterTarget)
  if (work.equipment) _self._p_reviewEquipment(work)
  _self._p_reviewPickupEffect(work)
  if (work.operation === 'equipment-flags') {
    check(work.after === work.equipment!.notified, 'equipment metadata prefix changed')
    const b = work.before,
      a = work.after
    check(
      b.active &&
        (b.flags & 3) === 1 &&
        a.active &&
        a.flags === (b.flags | 0x80) >>> 0 &&
        a.actorId === b.actorId &&
        a.currentState === b.currentState &&
        a.frames === b.frames &&
        a.path === b.path &&
        a.extraTarget === b.extraTarget &&
        a.frameIntervalMs === b.frameIntervalMs &&
        a.dueAnimationMs === b.dueAnimationMs &&
        a.process === b.process &&
        work.budget === work.beforeBudget &&
        work.pump === work.beforePump &&
        work.cell === work.beforeCell &&
        work.generation === work.beforeGeneration &&
        work.partial === work.beforePartial &&
        !work.scheduler &&
        sharedApply(planningSetSize, work.steps, []) === 0 &&
        (phase === 'applied' ? work.started : phase === 'undone' || !work.started),
      'equipment flag Work acquired an unrelated effect',
    )
    readAuthorityOriginalNpcRunActorPriority(_self._p_scope().world, _self, _self._p_scope(), work.draft, phase)
  }
  if (work.operation === 'inventory-flags') {
    const saved = work.inventory,
      o = _self._p_scope()
    check(saved && work.after === saved.notified, 'inventory notification prefix changed')
    check(sharedApply(planningSetSize, saved.grants, []) > 0, 'inventory notification lost its actual grant')
    sharedApply(planningSetEach, saved.grants, [
      (grant: AuthorityOriginalInventorySpeedGrant) => inventorySpeedGrant(grant, o.world, o.actor, work.draft),
    ])
    const b = work.before,
      a = work.after
    check(
      b.active &&
        (b.flags & 3) === 1 &&
        a.active &&
        a.flags === (b.flags | 0x80) >>> 0 &&
        a.actorId === b.actorId &&
        a.currentState === b.currentState &&
        a.frames === b.frames &&
        a.path === b.path &&
        a.extraTarget === b.extraTarget &&
        a.frameIntervalMs === b.frameIntervalMs &&
        a.dueAnimationMs === b.dueAnimationMs &&
        a.process === b.process &&
        work.budget === work.beforeBudget &&
        work.pump === work.beforePump &&
        work.cell === work.beforeCell &&
        work.generation === work.beforeGeneration &&
        work.partial === work.beforePartial &&
        !work.scheduler &&
        !work.equipment &&
        sharedApply(planningSetSize, work.steps, []) === 0 &&
        (phase === 'applied' ? work.started : phase === 'undone' || !work.started),
      'inventory notification acquired an unrelated native effect',
    )
    readAuthorityOriginalNpcRunActorPriority(o.world, _self, o, work.draft, phase)
  }
  // Preparation caps grant no execution after sealing. Keep passive phases
  // native-only; the real World CAP join owns Reference table membership.
  sharedApply(planningSetEach, work.pickupTargets, [
    (cap: AuthorityOriginalNpcPickupTarget) => _self._p_reviewPickupTargetData(work, cap),
  ])
  if (work.operation === 'read') {
    check(
      work.after === work.before &&
        work.budget === work.beforeBudget &&
        work.pump === work.beforePump &&
        work.cell === work.beforeCell &&
        work.generation === work.beforeGeneration &&
        work.partial === work.beforePartial &&
        !work.scheduler &&
        !work.started &&
        sharedApply(planningSetSize, work.steps, []) === 0,
      'readonly priority Work acquired effects',
    )
    readAuthorityOriginalNpcRunActorPriority(_self._p_scope().world, _self, _self._p_scope(), work.draft, phase)
  }
}

export function _m__p_phase(_self: AuthorityOriginalNpcRunQueue, 
  token: object,
  common: boolean,
  op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
): void {
  check(!_self._p_busy && !_self._p_callback, 'Queue phase is nonreentrant')
  _self._p_busy = true
  try {
    const w = _self._p_pending
    check(w && w.token === token, 'Queue receipt expired')
    if (w.operation === 'read') {
      check(!common, 'readonly priority has no common mutation participant')
      if (op === 'preflightApply' || op === 'apply') {
        check(w.phase === 'sealed', 'Queue common finalizer was omitted')
        _self._p_review(w, 'sealed')
        if (op === 'apply') {
          w.receiptApplied = true
          w.phase = 'applied'
        }
        return
      }
      if (op === 'preflightRollback') {
        _self._p_review(
          w,
          w.phase === 'applied'
            ? 'applied'
            : w.phase === 'undone'
              ? 'undone'
              : w.phase === 'sealed'
                ? 'sealed'
                : 'live',
        )
        return
      }
      if (op === 'rollback') {
        check(w.phase !== 'undone', 'readonly Queue undo replay')
        _self._p_review(w, w.phase === 'applied' ? 'applied' : w.phase === 'sealed' ? 'sealed' : 'live')
        w.phase = 'undone'
        return
      }
      if (op === 'publish') {
        check(w.phase === 'applied', 'readonly priority was not applied')
        _self._p_review(w, 'applied')
        _self._p_world(w.draft, 'published')
        _self._p_release(w)
        return
      }
      if (op === 'rollbackComplete') {
        check(w.phase === 'undone', 'readonly Queue tail requires actual undo')
        _self._p_review(w, 'undone')
        _self._p_release(w)
        return
      }
      check(w.phase !== 'applied', 'undo readonly priority before release')
      _self._p_review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
      _self._p_release(w)
      return
    }
    if (!common) {
      if (op === 'preflightApply' || op === 'apply') {
        check(w.phase === 'sealed', 'Queue common finalizer was omitted')
        _self._p_review(w, 'sealed')
        if (op === 'apply') w.receiptApplied = true
        return
      }
      if (op === 'preflightRollback') {
        _self._p_review(
          w,
          w.phase === 'applied'
            ? 'applied'
            : w.phase === 'undone'
              ? 'undone'
              : w.phase === 'sealed'
                ? 'sealed'
                : 'live',
        )
        return
      }
      if (op === 'rollback') {
        check(w.phase !== 'applied', 'undo common Queue state first')
        _self._p_review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
        return
      }
      if (op === 'publish') {
        check(w.phase === 'applied', 'Queue common state was not installed')
        _self._p_review(w, 'applied')
        return
      }
      check(op === 'discard', 'abandonment guard has no explicit rollback tail')
      check(w.phase !== 'applied', 'undo Queue before abandonment release')
      _self._p_review(w, w.phase === 'undone' ? 'undone' : w.phase === 'sealed' ? 'sealed' : 'live')
      _self._p_release(w)
      return
    }
    if (op === 'preflightApply' || op === 'apply') {
      check(w.phase === 'sealed', 'Queue common phase replay')
      _self._p_review(w, 'sealed')
      if (op === 'apply') {
        check(w.receiptApplied, 'Queue requires its genuine enlisted guard')
        w.started = true
        _self._p_state = w.after
        _self._p_slotGeneration = w.generation
        _self._p_pump = w.pump
        _self._p_sharedCell = w.cell
        if (!w.scheduler) _self._p_budget = w.budget
        _self._p_partial = w.partial
        _self._p_retainedTarget = w.afterTarget
        w.phase = 'applied'
      }
      return
    }
    if (op === 'preflightRollback') {
      _self._p_review(
        w,
        w.phase === 'applied'
          ? 'applied'
          : w.phase === 'undone'
            ? 'undone'
            : w.phase === 'sealed'
              ? 'sealed'
              : 'live',
      )
      return
    }
    if (op === 'rollback') {
      check(w.phase === 'sealed' || w.phase === 'applied', 'Queue undo replay')
      if (w.phase === 'applied') {
        _self._p_review(w, 'applied')
        _self._p_state = w.before
        _self._p_slotGeneration = w.beforeGeneration
        _self._p_pump = w.beforePump
        _self._p_sharedCell = w.beforeCell
        if (!w.scheduler) _self._p_budget = w.beforeBudget
        _self._p_partial = w.beforePartial
        _self._p_retainedTarget = w.beforeTarget
      }
      w.phase = 'undone'
      return
    }
    if (op === 'publish') {
      check(w.phase === 'applied', 'Queue was not installed')
      _self._p_review(w, 'applied')
      _self._p_world(w.draft, 'published')
      _self._p_release(w)
      return
    }
    if (op === 'rollbackComplete') {
      check(w.phase === 'undone', 'Queue tail requires actual undo')
      _self._p_review(w, 'undone')
      _self._p_release(w)
      return
    }
    check(w.phase !== 'applied', 'undo Queue before common release')
    if (w.phase === 'undone') return // outer tail or enlisted discard owns final rewind proof
    _self._p_review(w, w.phase === 'sealed' ? 'sealed' : 'live')
    _self._p_release(w)
  } finally {
    _self._p_busy = false
  }
}

export function _m__p_release(_self: AuthorityOriginalNpcRunQueue, work: Work): void {
  if (work.inventory) {
    const o = _self._p_options
    check(o, 'inventory grant Queue disposed before release')
    sharedApply(planningSetEach, work.inventory.grants, [
      (grant: AuthorityOriginalInventorySpeedGrant) =>
        releaseInventorySpeedGrant(grant, o.world, o.actor, work.draft, work.token),
    ])
    sharedApply(pickupSetClear, work.inventory.grants, [])
    work.inventory = null
    work.inventoryReceipt = null
  }
  work.pickupEffect = null
  work.pickupEffectReceipt = null
  const disposed = work.phase === 'applied' ? work.beforeTarget : work.afterTarget
  if (disposed && disposed !== _self._p_retainedTarget) _self._p_disposeRetainedTarget(disposed)
  sharedApply(planningSetEach, work.pickupTargets, [
    (cap: AuthorityOriginalNpcPickupTarget) => {
      const pin = sharedApply(pickupPinGet, _self._p_pickupTargetPins, [cap]) as PickupTargetPin | undefined
      if (pin) {
        disposeManagerPlanningAllocation(_self._p_scope().manager, pin.allocation)
        disposeAuthorityRawPlanningData(pin.raw)
        sharedApply(pickupPinDelete, _self._p_pickupTargetPins, [cap])
      }
    },
  ])
  sharedApply(pickupSetClear, work.pickupTargets, [])
  retired.add(work.token)
  for (const token of work.steps) steps.delete(token)
  work.steps.clear()
  _self._p_drafts.delete(work.draft)
  if (_self._p_pending === work) _self._p_pending = null
}

export function _m_dispose(_self: AuthorityOriginalNpcRunQueue): void {
  check(
    !_self._p_checkpointRestore && !_self._p_registration && !_self._p_busy && !_self._p_callback && !_self._p_pending,
    'finish Queue/outer rollback before disposal',
  )
  _self._p_disposeRetainedTarget(_self._p_retainedTarget)
  _self._p_retainedTarget = null
  owners.delete(_self)
  _self._p_motionCapsule = null
  _self._p_options = null
  _self._p_state = null
  _self._p_slotGeneration = 0
  _self._p_pump = coldPumpCell()
  _self._p_sharedCell = null
  _self._p_sharedGrant = null
  _self._p_ai = null
  _self._p_pickupEquipment = null
  _self._p_budget = { window: 0, initialized: false, count: 0, elapsed: 0 }
  _self._p_partial = 0
}
