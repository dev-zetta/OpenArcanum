import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  readAuthorityRawPlanningArray as planningRawArray,
  readAuthorityRawPlanningMap as planningRawMap,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from '../AuthorityRawPlanningData'
import Location from '../../../shared/Location'
import { combatRetreatPosture } from '../../../shared/ai/CombatRetreat'
import type AuthorityOriginalFollowerAi from '../AuthorityOriginalFollowerAi'
import type { OriginalFollowerAiTimerImage } from '../AuthorityOriginalFollowerAi'
import type Entity from '../../../shared/entity/Entity'
import Manager from '../../../shared/entity/Manager'
import { types as activityTypes } from 'node:util'
import type { StagedOriginalNpcCopy } from '../OriginalNpcCopyEcs'
import { authorityEntities, sameAuthorityWorld } from '../AuthorityWorldScope'
import {
  compileBehaviorTree,
  createTreeMemory,
  tickBehaviorTree,
  abortBehaviorTree,
  validateTreeMemory,
  clamp01,
  evaluateUtility,
  inverseLerp01,
  selectUtility,
  validateUtilitySelection,
  type BehaviorTreeMemory,
  type CompiledBehaviorTree,
  type UtilitySelection,
  type UtilityEvaluation,
  type BehaviorStatus,
} from '../../../shared/ai'
import {
  exactKeys,
  integer,
  validPosition,
  position,
  samePosition,
  type AuthorityMap,
  type AuthorityEntity,
  failure,
  type Outcome,
  type Position,
  type Transaction,
  type AuthorityTile,
  type AiDoorNavigation,
  type AiDoorTarget,
} from '../AuthorityTypes'
import { prepareOwnWrites, type GoldOwnershipUniverse } from '../InventoryOwnership'
import type InventoryOwnership from '../InventoryOwnership'
import AuthorityItemBirths, { type OriginalItemBirthSourceMember } from '../AuthorityItemBirths'
import AuthorityContainerBirths, {
  assertAuthorityContainerBirths,
  type OriginalContainerBirthSourceMember,
} from '../AuthorityContainerBirths'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  assertAuthorityBloodRestoreBindings,
  readAuthorityBloodReferenceMember,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileRestoreBindings,
  readAuthorityProjectileReferenceMember,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import { findAiDoorPath } from '../AiDoorPath'
import { hasTileLineOfSight } from '../../../shared/ai/LineOfSight'
import type { PartySnapshot, PartyMemberState } from '../PartyMembership'
import {
  createOriginalFollowerState,
  createOriginalFollowerGoal,
  originalFollowerDistance,
  originalFollowerActivationRange,
  originalFollowerNearRange,
  originalFollowerSeparationTarget,
  originalFollowerDirection,
  originalFollowerMode,
  originalFollowerNear,
  originalFollowerReusesSpread,
  originalFollowerRotation,
  validateOriginalFollowerState,
  cancelOriginalFollowerState,
  ORIGINAL_FOLLOW_INITIAL_GAME_MS,
  ORIGINAL_FOLLOW_RETRY_GAME_MS,
  type OriginalFollowerState,
  type OriginalFollowerOrder,
  type OriginalNearTraversal,
} from '../OriginalFollowerPolicy'
export type { OriginalFollowerOrder } from '../OriginalFollowerPolicy'
import {
  createOriginalLocomotionState,
  validateOriginalLocomotionProfile,
  validateOriginalLocomotionState,
  startOriginalLocomotion,
  stopOriginalLocomotion,
  finishOriginalLocomotion,
  advanceOriginalLocomotionFrame,
  originalLocomotionPose,
  originalLocomotionFrameDurationMs,
  originalLocomotionCurrentAid,
  originalLocomotionFrameAid,
  ORIGINAL_ART_DIRECTIONS,
  type OriginalLocomotionProfile,
  type OriginalDirection,
} from '../../../shared/ai/OriginalLocomotion'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PrepareAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import AuthorityAi from '../AuthorityAi'
import {
  BRAIN_KEYS,
  GAME_TIME_SCALE,
  ORIGINAL_PROBE_INTERRUPTED,
  clone,
  distance,
  invalid,
  key,
  patrolDwelling,
  sightingKey,
  trees,
  type Agent,
  type Brain,
  type CompanionOrder,
  type DynamicFollowerBinding,
  type Facts,
  type PlacementMap,
  type PreparedAiRestore,
  type Sighting,
} from './support'

const lastHitSensedAtMsByBrain = new WeakMap<object, number>()

export function _m_tick(_self: AuthorityAi, 
  nowMs: number,
  canRun: (id: string) => boolean,
  playerReserved: Position | null,
  playerRoute: readonly Position[] = [],
): boolean {
  if (
    !Array.isArray(playerRoute) ||
    !playerRoute.every(validPosition) ||
    (playerReserved !== null && !validPosition(playerReserved))
  )
    invalid('player route reservations')
  // The whole accepted player route has priority over new NPC steps. Protecting
  // only its next tile lets a faster follower occupy a later tile and stop it.
  const reservations = new Set(playerRoute.map(key))
  if (playerReserved) reservations.add(key(playerReserved))
  if (_self.disposed) return false
  if (!integer(nowMs) || nowMs < _self.clockMs) invalid('clock moved backwards')
  const clockAdvanced = nowMs > _self.clockMs,
    clockDelta = nowMs - _self.clockMs
  _self.clockMs = nowMs
  const isOverlandStreamed =
    (_self.map as unknown as { isOverlandStreamed?: () => boolean }).isOverlandStreamed?.() === true
  let activeLeaderPositions: Position[] | null = null
  if (isOverlandStreamed) {
    activeLeaderPositions = []
    for (const leader of _self.leaders.values()) {
      if (leader.map === _self.map) activeLeaderPositions.push(position(leader))
    }
  }
  let changed = false
  for (const agent of _self.agents.values()) {
    // Earlier tile/door callbacks can replace the agent registry while this
    // iterator still refers to the previous Map. Do not run obsolete goals
    // or combat/portal callbacks for one of its retired entries.
    if (_self.agents.get(agent.brain.id) !== agent) continue
    if (activeLeaderPositions && !_self.companion(agent)) {
      if (activeLeaderPositions.length === 0) continue
      let nearAnyLeader = false
      for (const lp of activeLeaderPositions) {
        if (distance(agent.brain.location, lp) <= 256) {
          nearAnyLeader = true
          break
        }
      }
      if (!nearAnyLeader) continue
    }
    const old = agent.brain,
      brain = clone(old),
      { profile, entity } = agent
    let doorActionProcessed = false
    const cancel = () => {
      brain.movement = null
      brain.pendingDoor = null
    }
    const context = {
      nowMs,
      facts: _self.facts(agent, brain, nowMs),
      host: {
        move: (): BehaviorStatus => {
          if (brain.selection?.intentId === 'original-follow')
            return _self.originalMove(agent, brain, nowMs, reservations, clockAdvanced, canRun, () => {
              doorActionProcessed = true
            })
          const patrolling = brain.selection?.intentId === 'patrol',
            following = brain.selection?.intentId === 'follow',
            fighting = brain.selection?.intentId === 'fight',
            investigating = brain.selection?.intentId === 'investigate' || fighting,
            leader = following ? _self.availableLeader(agent) : null
          if (_self.combat?.busy(brain.id)) {
            cancel()
            return 'running'
          }
          const leaderPosition = leader && position(leader),
            spacing = _self.companion(agent)?.followDistance ?? 1
          const target = following ? null : _self.target(agent, brain)
          if (following && (!leaderPosition || distance(brain.location, leaderPosition) <= spacing)) {
            cancel()
            return leaderPosition ? 'success' : 'failure'
          }
          if (
            target &&
            (patrolling
              ? _self.patrolArrived(agent, brain)
              : samePosition(brain.location, target) || (investigating && distance(brain.location, target) <= 1))
          ) {
            cancel()
            return 'success'
          }
          if (brain.movement) {
            const segment = brain.movement
            if (leaderPosition && distance(segment.to, leaderPosition) < spacing) {
              cancel()
              brain.blockedUntilMs = nowMs + profile.thinkGameMs
              agent.interruption = 'leader-approached'
              return 'failure'
            }
            if (_self.blocked(segment.to, brain.location, brain.id, reservations)) {
              cancel()
              brain.blockedUntilMs = nowMs + profile.thinkGameMs
              agent.interruption = 'route-blocked'
              return 'failure'
            }
            if (nowMs - segment.startedAtMs < profile.stepGameMs) return 'running'
            _self.recordMovement(entity, brain, segment.to, _self.brainOffset(entity, brain), 'npc-step')
            brain.location = [...segment.to]
            brain.movement = null
            if (following) brain.followSearchOffset = 0
            // Commit at most one tile per actor/tick; never catch up through a crowd.
            return leaderPosition
              ? distance(brain.location, leaderPosition) <= spacing
                ? 'success'
                : 'running'
              : target &&
                  (patrolling
                    ? _self.patrolArrived(agent, brain)
                    : samePosition(brain.location, target) ||
                      (investigating && distance(brain.location, target) <= 1))
                ? 'success'
                : 'running'
          }
          const path =
            target && !investigating
              ? _self.route(agent, brain.location, target, patrolling ? (profile.waypointArrivalRadius ?? 0) : 0)
              : []
          const next = leaderPosition
            ? _self.followStep(agent, brain, leaderPosition, reservations)
            : investigating && target
              ? _self.investigationStep(agent, brain, target, reservations)
              : path[1]
          if (
            !next ||
            path.length > 128 ||
            !validPosition(next) ||
            Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) !== 1 ||
            _self.planningBlocked(agent, brain, next, reservations) ||
            (patrolling && !!profile.waypointArrivalRadius && distance(next, profile.home) > profile.leash)
          ) {
            cancel()
            brain.blockedUntilMs = nowMs + profile.thinkGameMs
            agent.interruption = 'no-safe-route'
            return 'failure'
          }
          if (brain.pendingDoor) {
            const pending = brain.pendingDoor,
              live = _self.navigation?.doorAt(entity, ...pending.location)
            // Replan against fresh follow goals/knowledge before using an old door.
            if (
              !samePosition(next, pending.location) ||
              !live ||
              live.id !== pending.id ||
              !samePosition(live.location, pending.location) ||
              distance(brain.location, pending.location) !== 1 ||
              brain.selection?.intentId !== pending.intentId ||
              brain.selection.targetKey !== pending.targetKey
            ) {
              brain.pendingDoor = null
              agent.interruption = 'door-route-changed'
              return 'running'
            }
            // Same-clock interaction synchronization cannot execute a just-staged task.
            if (!clockAdvanced) return 'running'
            brain.pendingDoor = null
            doorActionProcessed = true
            const result = _self._p_openDoor(entity, live)
            if (result.code) {
              brain.blockedUntilMs = nowMs + profile.thinkGameMs
              agent.interruption = `door:${result.code}`
              return 'failure'
            }
            // Scripts may remove, disable or replace this NPC or its heartbeat.
            if (
              !_self.registeredAgent(agent) ||
              entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
              (entity.scriptOff ?? entity.base.flags.has('Off')) ||
              !canRun(brain.id)
            ) {
              cancel()
              agent.interruption = 'authority-gate'
              return 'failure'
            }
            return 'running'
          }
          if (_self.map.isTileBlocked(...next)) {
            const door = _self.navigation?.doorAt(entity, ...next)
            if (
              !door ||
              !brain.selection ||
              distance(brain.location, next) !== 1 ||
              !samePosition(door.location, next)
            ) {
              brain.blockedUntilMs = nowMs + profile.thinkGameMs
              agent.interruption = 'no-safe-door'
              return 'failure'
            }
            brain.pendingDoor = {
              ...clone(door),
              intentId: brain.selection.intentId,
              targetKey: brain.selection.targetKey,
            }
            return 'running'
          }
          brain.movement = { from: [...brain.location], to: [...next], startedAtMs: nowMs }
          return 'running'
        },
        strike: (): BehaviorStatus => {
          if (!profile.combat || !_self.facts(agent, brain, nowMs).fighting) return 'failure'
          if (_self.combat!.busy(brain.id)) return 'running'
          // Navigation is staged in this working brain until the end of the tick.
          // Resolve a strike only after that placement has actually committed.
          if (!samePosition(position(entity), brain.location)) return 'running'
          cancel()
          return _self.combat!.strike(brain.id, profile.combat.targetId) ? 'success' : 'failure'
        },
        cancel,
      },
    }
    const interrupt = (reason: string) => {
      if (brain.selection)
        abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, reason)
      brain.selection = null
      brain.memory = createTreeMemory()
      cancel()
      brain.nextThinkMs = nowMs
      agent.interruption = reason
    }
    try {
      if (
        brain.lastSeen &&
        (brain.lastSeen.expiresAtMs <= nowMs || !_self.perceptionTarget(agent, brain.lastSeen.targetId))
      ) {
        const reason = brain.lastSeen.expiresAtMs <= nowMs ? 'sighting-expired' : 'sighting-target-invalid'
        brain.lastSeen = null
        brain.visible = false
        if (brain.selection?.intentId === 'investigate') interrupt(reason)
      }
      const validActor =
        (!_self.dynamicCatalog.has(brain.id) || _self.dynamicBindings.get(brain.id)?.state === 'following') &&
        brain.fault === null &&
        _self.registeredAgent(agent) &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
        (!profile.combat || _self.combat?.available(brain.id)) &&
        (brain.order.kind !== 'follow' || _self.availableLeader(agent) !== null)
      const allowed = validActor && canRun(brain.id)
      if (!allowed) {
        if (brain.originalFollow) {
          if (!validActor) _self.cancelOriginalBrain(agent, brain)
          else if (brain.originalFollow.locomotion?.mode)
            brain.originalFollow.locomotion = {
              ...brain.originalFollow.locomotion,
              dueGameMs: brain.originalFollow.locomotion.dueGameMs! + clockDelta,
            }
        }
        if (brain.selection)
          abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'authority-gate')
        brain.selection = null
        brain.memory = createTreeMemory()
        cancel()
        brain.nextThinkMs = nowMs
        if (old.selection || old.movement || old.pendingDoor) agent.interruption = 'authority-gate'
      } else {
        if (brain.originalFollow) _self.prepareOriginalGoal(agent, brain, nowMs, canRun)
        const recentHitAt =
          profile.combat?.targetId !== undefined
            ? (_self.combat?.lastHostileHitAtMs?.(brain.id, profile.combat.targetId) ?? null)
            : null
        const prevHitSensedAt = lastHitSensedAtMsByBrain.get(brain) ?? -1
        const hitSinceLastSense =
          recentHitAt !== null &&
          recentHitAt <= nowMs &&
          recentHitAt > prevHitSensedAt &&
          (!brain.lastSeen || recentHitAt > brain.lastSeen.seenAtMs)
        if (profile.perception && brain.order.kind === 'patrol' && (nowMs >= brain.nextSenseMs || hitSinceLastSense)) {
          if (recentHitAt !== null) lastHitSensedAtMsByBrain.set(brain, recentHitAt)
          const oldKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null,
            oldVisible = brain.visible
          _self.sense(agent, brain, nowMs)
          const newKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null
          if (oldKey !== newKey || oldVisible !== brain.visible) brain.nextThinkMs = nowMs
        }
        const combatFacts = _self.facts(agent, brain, nowMs)
        if (
          combatFacts.fighting &&
          brain.selection &&
          (brain.selection.intentId === 'patrol' ||
            brain.selection.intentId === 'idle' ||
            brain.selection.intentId === 'investigate')
        )
          interrupt('combat-engaged')
        if (
          combatFacts.wounded &&
          (brain.selection?.intentId === 'patrol' ||
            brain.selection?.intentId === 'investigate' ||
            (brain.selection?.intentId === 'fight' && !combatFacts.fighting))
        )
          interrupt('combat-regroup')
        if (
          brain.selection?.intentId === 'investigate' &&
          (!combatFacts.investigation || !brain.lastSeen || brain.selection.targetKey !== sightingKey(brain.lastSeen))
        )
          interrupt('sighting-changed')
        if (brain.selection?.intentId === 'fight' && !combatFacts.fighting) interrupt('combat-sighting-lost')
        if (nowMs >= brain.nextThinkMs || brain.selection === null) {
          // Original waypoint reconsideration advances at most once, before
          // choosing a new goal. Do not collapse duplicate/overlapping points
          // or interrupt an authored dwell that is already in progress.
          if (
            profile.waypointArrivalRadius &&
            brain.order.kind === 'patrol' &&
            nowMs >= brain.blockedUntilMs &&
            distance(brain.location, profile.home) <= profile.leash &&
            (!brain.selection || ['patrol', 'idle'].includes(brain.selection.intentId)) &&
            !patrolDwelling(brain.memory) &&
            _self.patrolArrived(agent, brain)
          ) {
            if (brain.selection)
              abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'waypoint-arrived')
            brain.selection = null
            brain.memory = createTreeMemory()
            cancel()
            brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
          }
          const facts = _self.facts(agent, brain, nowMs),
            score = (value: number) => [{ id: 'priority', weight: 1, score: () => value }],
            leashSpan = Math.max(1, profile.leash),
            followGap = Math.max(1, _self.companion(agent)?.followDistance ?? 1)
          agent.evaluations = evaluateUtility<Facts, Position>(
            [
              {
                intentId: 'fight',
                targetKey: `enemy:${profile.combat?.targetId ?? 'unavailable'}`,
                target: brain.lastSeen?.position ?? brain.location,
                gates: [
                  {
                    id: 'observed-enemy',
                    reason: 'A visible active enemy within the post is required',
                    allows: f =>
                      f.order === 'patrol' &&
                      f.ready &&
                      f.fighting &&
                      f.distanceHome <= profile.leash &&
                      !f.returning,
                  },
                ],
                combiner: 'compensated-product',
                considerations: [
                  { id: 'combat-urgency', weight: 1, score: () => 0.92 },
                  {
                    id: 'within-leash-comfort',
                    weight: 1,
                    score: f => clamp01(0.88 + 0.1 * inverseLerp01(f.distanceHome, leashSpan, 0)),
                  },
                ],
              },
              {
                intentId: 'return-to-post',
                targetKey: key(profile.home),
                target: profile.home,
                gates: [
                  {
                    id: 'return-needed',
                    reason: 'A wounded, returning or out-of-leash guard must have a route back to its post',
                    allows: f =>
                      f.order === 'patrol' &&
                      f.ready &&
                      (f.distanceHome > profile.leash || (f.distanceHome > 0 && (f.returning || f.wounded))),
                  },
                ],
                considerations: [
                  {
                    id: 'leash-pressure',
                    weight: 2,
                    score: f => clamp01(0.93 + 0.07 * inverseLerp01(f.distanceHome, 0, leashSpan * 1.5)),
                  },
                  {
                    id: 'wound-urgency',
                    weight: 1,
                    score: f => (f.wounded ? 1 : f.returning ? 0.96 : 0.94),
                  },
                ],
              },
              {
                intentId: 'patrol',
                targetKey: key(profile.waypoints[brain.waypointIndex]),
                target: profile.waypoints[brain.waypointIndex],
                gates: [
                  {
                    id: 'within-post',
                    reason: 'Patrol order within post and ready navigation are required',
                    allows: f =>
                      f.order === 'patrol' &&
                      f.ready &&
                      f.distanceHome <= profile.leash &&
                      !f.returning &&
                      !f.wounded,
                  },
                ],
                considerations: [
                  {
                    id: 'patrol-comfort',
                    weight: 1,
                    score: f => clamp01(0.55 + 0.12 * inverseLerp01(f.distanceHome, leashSpan, 0)),
                  },
                ],
              },
              {
                intentId: 'follow',
                targetKey: `leader:${_self.companion(agent)?.ownerId ?? 'unavailable'}`,
                target: _self.availableLeader(agent) ? position(_self.availableLeader(agent)!) : brain.location,
                gates: [
                  {
                    id: 'leader-spacing',
                    reason: 'A follow order and a distant available leader are required',
                    allows: f =>
                      !_self.original(agent) &&
                      f.order === 'follow' &&
                      f.ready &&
                      f.leaderAvailable &&
                      f.distanceLeader > (_self.companion(agent)?.followDistance ?? 1),
                  },
                ],
                considerations: [
                  {
                    id: 'leader-separation',
                    weight: 1,
                    score: f => clamp01(0.84 + 0.14 * inverseLerp01(f.distanceLeader, followGap, followGap * 4)),
                  },
                ],
              },
              {
                intentId: 'original-follow',
                targetKey: `original-leader:${_self.companion(agent)?.ownerId ?? 'unavailable'}`,
                target: brain.location,
                gates: [
                  {
                    id: 'original-child',
                    reason: 'An acquired original follow/separation child is required',
                    allows: f =>
                      _self.original(agent) &&
                      f.order === 'follow' &&
                      f.ready &&
                      f.leaderAvailable &&
                      !!brain.originalFollow?.active &&
                      ['separate', 'approach'].includes(brain.originalFollow.active.phase),
                  },
                ],
                considerations: score(0.9),
              },
              {
                intentId: 'investigate',
                targetKey: brain.lastSeen ? sightingKey(brain.lastSeen) : 'sighting:unavailable',
                target: brain.lastSeen?.position ?? brain.location,
                gates: [
                  {
                    id: 'remembered-point',
                    reason: 'A lost, unconsumed sighting within the home leash and a patrol order are required',
                    allows: f =>
                      f.order === 'patrol' &&
                      f.ready &&
                      f.investigation &&
                      f.distanceHome <= profile.leash &&
                      !f.returning &&
                      !f.wounded,
                  },
                ],
                considerations: [
                  {
                    id: 'sighting-urgency',
                    weight: 1,
                    score: f => clamp01(0.8 + 0.08 * inverseLerp01(f.distanceHome, leashSpan, 0)),
                  },
                ],
              },
              { intentId: 'idle', targetKey: 'self', target: brain.location, considerations: score(0.05) },
            ],
            facts,
          )
          const decision = selectUtility(agent.evaluations, brain.selection, nowMs, {
            switchMargin: profile.switchMargin,
            minCommitmentMs: profile.minCommitGameMs,
          })
          if (decision.switched && brain.selection) {
            abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'intent-changed')
            brain.memory = createTreeMemory()
          }
          brain.selection = decision.selection
          brain.nextThinkMs = nowMs + profile.thinkGameMs
        }
        if (brain.selection) {
          const intent = brain.selection.intentId
          const result = tickBehaviorTree(agent.trees.get(intent)!, brain.memory, context, { nodeBudget: 32 })
          if (result.status !== 'running') {
            if (
              result.status === 'success' &&
              intent === 'patrol' &&
              !profile.waypointArrivalRadius &&
              samePosition(brain.location, profile.waypoints[brain.waypointIndex])
            )
              brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
            if (result.status === 'success' && intent === 'investigate' && brain.lastSeen)
              brain.consumedGeneration = brain.lastSeen.generation
            brain.selection = null
            brain.memory = createTreeMemory()
            cancel()
            brain.nextThinkMs = nowMs + profile.thinkGameMs
          }
        }
      }
      // A scripted door/combat callback may have committed a party transition
      // or stopped this exact brain. Its transaction wins over this older
      // working copy; never revive a canceled follow/Wait/door reservation.
      if (agent.brain !== old || _self.agents.get(brain.id) !== agent) {
        changed ||= old.movement !== null || !samePosition(old.location, agent.brain.location)
        continue
      }
      // A removed or pooled instance may now own different coordinates and
      // occupancy. Cancel its old brain without writing through the stale binding.
      const placed = !doorActionProcessed && _self.registeredAgent(agent)
      if (placed) _self.commitBrain(agent, old, brain, _self.placement(new Map([[brain.id, brain.location]])))
      else agent.brain = brain
      changed ||=
        (old.movement !== null && clockAdvanced) ||
        !samePosition(old.location, brain.location) ||
        JSON.stringify(old.movement) !== JSON.stringify(brain.movement) ||
        JSON.stringify(old.originalFollow?.locomotion) !== JSON.stringify(brain.originalFollow?.locomotion)
      // Tile Use follows committed placement. A tile callback may teleport,
      // dismiss or otherwise replace this brain; never write the older copy
      // back after it returns. A script fault leaves the completed move in
      // place and stops the current brain, while script effects roll back.
      if (
        placed &&
        !samePosition(old.location, brain.location) &&
        _self.onTileArrival &&
        _self.registeredAgent(agent)
      ) {
        try {
          changed = _self.onTileArrival(entity, [brain.location[0], brain.location[1]]) || changed
        } catch (error) {
          if (_self.agents.get(brain.id) === agent && agent.brain === brain) {
            const halted: Brain = {
              ...clone(brain),
              selection: null,
              memory: createTreeMemory(),
              movement: null,
              pendingDoor: null,
              fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096),
            }
            if (halted.originalFollow) _self.cancelOriginalBrain(agent, halted)
            try {
              _self.commitBrain(agent, brain, halted)
            } catch (cleanup) {
              if (agent.brain !== brain) throw cleanup
              // The arrival itself already committed. If its fault-stop
              // center operation fails, retain that accepted offset and halt
              // without replaying either the arrival hook or its frame.
              agent.brain = {
                ...halted,
                ...(brain.originalFollow
                  ? {
                      originalFollow: {
                        ...cancelOriginalFollowerState(brain.originalFollow),
                        locomotion: stopOriginalLocomotion(brain.originalFollow.locomotion!),
                      },
                    }
                  : {}),
                fault: `${halted.fault}; ${cleanup instanceof Error ? cleanup.message : String(cleanup)}`.slice(
                  0,
                  4096,
                ),
              }
            }
            agent.interruption = 'fault'
          }
          changed = true
          console.error(
            `AI tile script stopped for ${brain.id}:`,
            error instanceof Error ? error.message : String(error),
          )
        }
      }
    } catch (error) {
      if (error === ORIGINAL_PROBE_INTERRUPTED) {
        // An Unlock callback is already an authoritative transaction. Its
        // actor replacement, Off state or party/teleport transition wins.
        if (agent.brain === old && _self.agents.get(brain.id) === agent) {
          const transient =
            _self.registeredAgent(agent) &&
            !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) &&
            !(entity.scriptOff ?? entity.base.flags.has('Off'))
          const halted: Brain = {
            ...clone(old),
            selection: null,
            memory: createTreeMemory(),
            movement: null,
            pendingDoor: null,
            nextThinkMs: nowMs,
          }
          if (halted.originalFollow && !transient) _self.cancelOriginalBrain(agent, halted)
          if (_self.registeredAgent(agent)) _self.commitBrain(agent, old, halted)
          else agent.brain = halted
          agent.interruption = 'original-probe-gate'
        }
        changed = true
        continue
      }
      // Navigation progress lives in the working brain. Door actions commit in
      // the host transaction and skip placement; other faults discard staged
      // motion, release its reservation and stop this NPC safely.
      // A failed undo can intentionally retain the installed working brain.
      // commitBrain already stopped it at that accepted physical offset; do
      // not confuse that cleanup barrier with a successful reentrant change.
      if (
        typeof error === 'object' &&
        error !== null &&
        _self.retainedSpatialFailures.get(error) === agent.brain &&
        _self.agents.get(brain.id) === agent
      ) {
        _self.retainedSpatialFailures.delete(error)
        changed = true
        console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
        continue
      }
      // Successful undo restores the baseline. A callback replacement wins;
      // ordinary fault stopping must not retry the failed center journal.
      if (_self.agents.get(brain.id) !== agent || agent.brain !== old) {
        changed = true
        continue
      }
      const lastSeen = old.lastSeen && old.lastSeen.expiresAtMs > nowMs ? old.lastSeen : null
      agent.brain = {
        ...old,
        lastSeen,
        visible: !!lastSeen && old.visible,
        selection: null,
        memory: createTreeMemory(),
        movement: null,
        pendingDoor: null,
        ...(old.originalFollow
          ? {
              originalFollow: {
                ...cancelOriginalFollowerState(old.originalFollow),
                locomotion: stopOriginalLocomotion(old.originalFollow.locomotion!),
              },
            }
          : {}),
        fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096),
      }
      agent.interruption = 'fault'
      changed ||= old.movement !== null
      console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
    }
  }
  _self.revision++
  return changed
}

export function _m_cancel(_self: AuthorityAi, objectId: string | undefined, reason: string): boolean {
  const agent = objectId && _self.agents.get(objectId)
  if (!agent) return false
  const before = agent.brain,
    brain = clone(before),
    moved = brain.movement !== null || !!brain.originalFollow?.locomotion?.mode
  if (brain.originalFollow && reason !== 'conversation') _self.cancelOriginalBrain(agent, brain)
  if (brain.selection)
    abortBehaviorTree(
      agent.trees.get(brain.selection.intentId)!,
      brain.memory,
      {
        nowMs: _self.clockMs,
        facts: _self.facts(agent, brain, _self.clockMs),
        host: {
          move: () => 'failure',
          strike: () => 'failure',
          cancel: () => {
            brain.movement = null
            brain.pendingDoor = null
          },
        },
      },
      reason,
    )
  brain.selection = null
  brain.memory = createTreeMemory()
  brain.movement = null
  brain.pendingDoor = null
  brain.nextThinkMs = _self.clockMs
  if (_self.registeredAgent(agent)) _self.commitBrain(agent, before, brain)
  else agent.brain = brain
  agent.interruption = reason
  _self.revision++
  return moved
}

export function _m_snapshots(_self: AuthorityAi) {
  return [..._self.agents.values()].map(agent => {
    const { brain, profile } = agent
    return {
      id: brain.id,
      location: [...brain.location],
      movement: brain.movement
        ? {
            mode: 'walk' as const,
            from: [...brain.movement.from],
            to: [...brain.movement.to],
            elapsedMs: Math.floor(Math.max(0, _self.clockMs - brain.movement.startedAtMs) / GAME_TIME_SCALE),
            durationMs: profile.stepGameMs / GAME_TIME_SCALE,
          }
        : null,
      sourcePose: brain.originalFollow
        ? originalLocomotionPose(brain.originalFollow.locomotion!, _self.clockMs, _self.originalProfile(agent))
        : null,
    }
  })
}

export function _m_diagnostics(_self: AuthorityAi) {
  return [..._self.agents.values()].map(agent => ({
    id: agent.brain.id,
    intent: clone(agent.brain.selection),
    task: clone(agent.brain.memory),
    scores: clone(agent.evaluations),
    interruption: agent.interruption,
    fault: agent.brain.fault,
    lastSeen: clone(agent.brain.lastSeen),
    visible: agent.brain.visible,
    nextSenseMs: agent.brain.nextSenseMs,
    consumedGeneration: agent.brain.consumedGeneration,
  }))
}

export function _m_restoreCandidate(_self: AuthorityAi, 
  value: unknown,
  clockMs: number,
  candidateParty: PartySnapshot | undefined,
  agents: ReadonlyMap<string, Agent> = _self.agents,
  dynamicIds: Iterable<string> = _self.dynamicBindings.keys(),
  requireLive = true,
) {
  const dynamic = _self.dynamicCatalog.size > 0
  if (
    !exactKeys(value, [
      'version',
      'clockMs',
      'brains',
      ...(dynamic ? ['dynamicFollowers'] : []),
      ...(_self._p_followerRuntime ? ['followerTimers'] : []),
    ]) ||
    value.version !== _self.snapshotVersion() ||
    value.clockMs !== clockMs ||
    !integer(clockMs) ||
    clockMs < 0 ||
    !Array.isArray(value.brains) ||
    value.brains.length !== agents.size
  )
    invalid('checkpoint clock/catalog')
  const bindings = dynamic
    ? _self.followersFromParty(candidateParty!, dynamicIds)
    : new Map<string, DynamicFollowerBinding>()
  if (dynamic) {
    const raw = value as Record<string, unknown>
    if (
      !Array.isArray(raw.dynamicFollowers) ||
      raw.dynamicFollowers.some(row => !exactKeys(row, ['objectId', 'leaderId', 'state'])) ||
      JSON.stringify(
        raw.dynamicFollowers.map(row => ({ objectId: row.objectId, leaderId: row.leaderId, state: row.state })),
      ) !== JSON.stringify(_self.followerRows(bindings))
    )
      invalid('checkpoint dynamic follower catalog/membership')
  }
  const candidates = new Map<string, Brain>(),
    reservations: Position[] = []
  for (const raw of value.brains) {
    if (
      !raw ||
      typeof raw !== 'object' ||
      typeof (raw as Brain).id !== 'string' ||
      !agents.has((raw as Brain).id) ||
      !exactKeys(
        raw,
        _self.original(agents.get((raw as Brain).id)!) ? [...BRAIN_KEYS, 'originalFollow'] : BRAIN_KEYS,
      ) ||
      candidates.has(raw.id as string)
    )
      invalid('checkpoint brain identity')
    const id = raw.id as string,
      agent = agents.get(id)!,
      profile = agent.profile
    if (requireLive && !_self.registeredAgent(agent)) invalid('checkpoint NPC identity')
    if (
      !validPosition(raw.location) ||
      !_self.inBounds(raw.location) ||
      !integer(raw.waypointIndex) ||
      raw.waypointIndex < 0 ||
      raw.waypointIndex >= profile.waypoints.length ||
      ![raw.nextThinkMs, raw.blockedUntilMs].every(time => integer(time) && time >= 0 && time <= clockMs + 600000) ||
      !integer(raw.followSearchOffset) ||
      raw.followSearchOffset < 0 ||
      raw.followSearchOffset >= 4 * (_self.companion(agent, bindings)?.followDistance ?? 1) ||
      (raw.fault !== null && (typeof raw.fault !== 'string' || raw.fault.length > 4096))
    )
      invalid('checkpoint brain data')
    const order = _self.validateOrder(agent, raw.order, bindings),
      selection = validateUtilitySelection(raw.selection, clockMs)
    const binding = bindings.get(id)
    const originalFollow = _self.original(agent)
      ? validateOriginalFollowerState(raw.originalFollow, clockMs)
      : undefined
    if (originalFollow) {
      originalFollow.locomotion = validateOriginalLocomotionState(
        originalFollow.locomotion,
        clockMs,
        _self.originalProfile(agent),
      )
      const state = originalFollow.locomotion,
        goal = originalFollow.active
      if (
        (state.segmentTarget !== null &&
          (!goal?.steering ||
            !samePosition(state.segmentTarget as Position, goal.steering.to) ||
            state.direction !== goal.steering.direction ||
            state.mode !== goal.requestedMode)) ||
        (goal?.steering &&
          (state.segmentTarget === null ||
            !raw.location.every(
              (coordinate, axis) =>
                coordinate === goal.steering!.from[axis] || coordinate === goal.steering!.to[axis],
            ))) ||
        (goal?.path && !goal.steering && !samePosition(raw.location, goal.path[goal.pathIndex])) ||
        (state.mode !== null && (!goal || !['separate', 'approach'].includes(goal.phase))) ||
        (state.mode === null && goal?.steering)
      )
        invalid('checkpoint original locomotion/path')
    }
    if (!originalFollow && selection?.intentId === 'original-follow')
      invalid('checkpoint original intent on engine policy')
    if (
      originalFollow &&
      (raw.followSearchOffset !== 0 ||
        raw.movement !== null ||
        (binding?.state !== 'following' && (originalFollow.pending !== null || originalFollow.active !== null)) ||
        (originalFollow.pending && originalFollow.pending.leaderId !== binding?.leaderId) ||
        (originalFollow.active && originalFollow.active.leaderId !== binding?.leaderId) ||
        (selection && selection.intentId !== 'idle' && selection.intentId !== 'original-follow') ||
        (selection?.intentId === 'original-follow' &&
          (!originalFollow.active || !['separate', 'approach'].includes(originalFollow.active.phase))))
    )
      invalid('checkpoint original follower goal/binding')
    if (
      (binding &&
        (binding.state === 'unaffiliated'
          ? order.kind !== 'patrol'
          : order.kind !== (binding.state === 'following' ? 'follow' : 'wait'))) ||
      (binding &&
        binding.state !== 'following' &&
        (selection !== null || raw.movement !== null || raw.pendingDoor !== null))
    )
      invalid('checkpoint inactive dynamic follower')
    const perception = _self.validatePerception(agent, raw, clockMs)
    if (order.kind !== 'follow' && raw.followSearchOffset !== 0) invalid('checkpoint inactive follow search')
    const expectedTarget =
      selection?.intentId === 'idle'
        ? 'self'
        : selection?.intentId === 'original-follow'
          ? `original-leader:${_self.companion(agent, bindings)?.ownerId}`
          : selection?.intentId === 'follow'
            ? `leader:${_self.companion(agent, bindings)?.ownerId}`
            : selection?.intentId === 'fight'
              ? `enemy:${profile.combat?.targetId}`
              : selection?.intentId === 'investigate' && perception.lastSeen
                ? sightingKey(perception.lastSeen)
                : key(selection?.intentId === 'patrol' ? profile.waypoints[raw.waypointIndex] : profile.home)
    if (
      selection &&
      (!agent.trees.has(selection.intentId) ||
        selection.targetKey !== expectedTarget ||
        (selection.intentId === 'follow' || selection.intentId === 'original-follow'
          ? order.kind !== 'follow'
          : selection.intentId !== 'idle' && order.kind !== 'patrol'))
    )
      invalid('checkpoint intent target')
    if (
      selection?.intentId === 'investigate' &&
      (!perception.lastSeen ||
        perception.visible ||
        perception.lastSeen.generation <= perception.consumedGeneration ||
        distance(perception.lastSeen.position, profile.home) > profile.leash ||
        distance(raw.location, profile.home) > profile.leash)
    )
      invalid('checkpoint investigation')
    if (
      selection?.intentId === 'fight' &&
      (!profile.combat ||
        !perception.visible ||
        perception.lastSeen?.targetId !== profile.combat.targetId ||
        distance(perception.lastSeen.position, profile.home) > profile.leash ||
        distance(raw.location, profile.home) > profile.leash)
    )
      invalid('checkpoint combat intent')
    const memory = selection
      ? validateTreeMemory(agent.trees.get(selection.intentId)!, raw.memory, clockMs)
      : validateTreeMemory(agent.trees.get('idle')!, raw.memory, clockMs)
    if (!selection && Object.keys(memory.active).length) invalid('orphaned task progress')
    if (
      patrolDwelling(memory) &&
      !_self.patrolArrived(agent, { waypointIndex: raw.waypointIndex, location: raw.location })
    )
      invalid('checkpoint waypoint wait')
    if (raw.movement !== null) {
      const segment = raw.movement
      if (
        !exactKeys(segment, ['from', 'to', 'startedAtMs']) ||
        !validPosition(segment.from) ||
        !validPosition(segment.to) ||
        !_self.inBounds(segment.to) ||
        !samePosition(raw.location, segment.from) ||
        Math.max(Math.abs(segment.to[0] - segment.from[0]), Math.abs(segment.to[1] - segment.from[1])) !== 1 ||
        !integer(segment.startedAtMs) ||
        segment.startedAtMs < 0 ||
        segment.startedAtMs > clockMs ||
        clockMs - segment.startedAtMs >= profile.stepGameMs ||
        !selection ||
        !['return-to-post', 'patrol', 'follow', 'investigate', 'fight'].includes(selection.intentId) ||
        !Object.keys(memory.active).some(
          id =>
            id === 'return.move' ||
            id === 'patrol.move' ||
            id === 'follow.move' ||
            id === 'investigate.move' ||
            id === 'fight.move',
        ) ||
        ((selection.intentId === 'investigate' ||
          (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) &&
          distance(segment.to, profile.home) > profile.leash)
      )
        invalid('checkpoint movement')
      reservations.push([...segment.to])
    }
    if (raw.pendingDoor !== null) {
      const pending = raw.pendingDoor
      if (
        !_self.navigation ||
        !exactKeys(pending, ['id', 'location', 'intentId', 'targetKey']) ||
        typeof pending.id !== 'string' ||
        !pending.id.length ||
        pending.id.length > 1024 ||
        !validPosition(pending.location) ||
        !_self.inBounds(pending.location) ||
        !selection ||
        !['return-to-post', 'patrol', 'follow', 'original-follow', 'investigate', 'fight'].includes(
          selection.intentId,
        ) ||
        pending.intentId !== selection.intentId ||
        pending.targetKey !== selection.targetKey ||
        distance(raw.location, pending.location) !== 1 ||
        raw.movement !== null ||
        !Object.keys(memory.active).some(
          id =>
            id === 'return.move' ||
            id === 'patrol.move' ||
            id === 'follow.move' ||
            id === 'original-follow.move' ||
            id === 'investigate.move' ||
            id === 'fight.move',
        ) ||
        ((selection.intentId === 'investigate' ||
          (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) &&
          distance(pending.location, profile.home) > profile.leash)
      )
        invalid('checkpoint pending door')
    }
    if (
      raw.fault !== null &&
      (selection || raw.movement || raw.pendingDoor || originalFollow?.pending || originalFollow?.active)
    )
      invalid('faulted active brain')
    const candidate = clone({
      ...raw,
      selection,
      memory,
      order,
      ...perception,
      ...(originalFollow ? { originalFollow } : {}),
    }) as unknown as Brain
    for (const edge of _self.originalCrossings(agent, candidate)) {
      if (!_self.inBounds(edge.to)) invalid('checkpoint original crossing bounds')
      reservations.push([...edge.to])
    }
    candidates.set(id, candidate)
  }
  const positions = new Map([...candidates].map(([id, brain]) => [id, brain.location]))
  return { candidates, bindings, positions, reservations }
}

export function _m_prepareRestore(_self: AuthorityAi, 
  value: unknown,
  clockMs: number,
  candidateParty?: PartySnapshot,
  mode: 'local' | 'external' = 'local',
): PreparedAiRestore {
  if (_self._p_followerRuntime) invalid('follower timers require the complete world restore')
  if (mode !== 'local' && mode !== 'external') invalid('checkpoint placement mode')
  const { candidates, bindings, positions, reservations } = _self.restoreCandidate(value, clockMs, candidateParty)
  const placement = mode === 'local' ? _self.placement(positions) : { apply() {}, rollback() {} }
  const external = [...positions].map(([id, point]) => {
    const agent = _self.agents.get(id)!,
      entity = agent.entity
    return {
      id,
      point: [...point] as Position,
      agent,
      entity,
      entityId: entity.id,
      base: entity.base,
      prototype: entity.base.prototype,
      npc: entity.npc,
      critter: entity.critter,
    }
  })
  const old = _self.snapshot(),
    oldBindings = _self.dynamicBindings,
    expected = _self.revision
  let applied = false,
    appliedRevision = -1
  return {
    positions,
    reservations,
    movementOperations: Object.freeze([]),
    pendingDoors: [...candidates.values()].flatMap(brain =>
      brain.pendingDoor
        ? [{ id: brain.pendingDoor.id, location: [...brain.pendingDoor.location] as Position, actorId: brain.id }]
        : [],
    ),
    segments: [...candidates.values()].flatMap(brain =>
      (brain.movement ? [brain.movement] : _self.originalCrossings(_self.agents.get(brain.id)!, brain)).map(edge => ({
        id: brain.id,
        from: [...edge.from] as Position,
        to: [...edge.to] as Position,
      })),
    ),
    apply: () => {
      if (_self.disposed || applied || _self.revision !== expected) invalid('stale prepared AI restore')
      if (mode === 'external')
        for (const row of external) {
          const { entity } = row,
            tile = _self.map.getTile(...row.point),
            map = _self.map as PlacementMap
          if (
            _self.agents.get(row.id) !== row.agent ||
            !_self.registeredAgent(row.agent) ||
            entity.id !== row.entityId ||
            entity.base !== row.base ||
            entity.base.prototype !== row.prototype ||
            entity.npc !== row.npc ||
            entity.critter !== row.critter ||
            !samePosition(position(entity), row.point) ||
            !tile?.type ||
            (tile.Npc as Record<string, AuthorityEntity> | undefined)?.[row.entityId] !== entity
          )
            invalid('unplaced external AI restore')
          if (map.getSectorFromLocation !== undefined) {
            if (typeof map.getSectorFromLocation !== 'function') invalid('external AI restore sector registry')
            const sector = map.getSectorFromLocation(new Location(row.point))
            if (!sector || !(sector.entities instanceof Map) || sector.entities.get(row.entityId) !== entity)
              invalid('external AI restore sector membership')
          }
        }
      placement.apply()
      for (const [id, brain] of candidates) _self.agents.get(id)!.brain = clone(brain)
      _self.dynamicBindings = bindings
      _self.clockMs = clockMs
      _self.revision++
      appliedRevision = _self.revision
      applied = true
    },
    rollback: () => {
      if (!applied) return
      if (_self.disposed || _self.revision !== appliedRevision) invalid('superseded AI restore rollback')
      placement.rollback()
      for (const brain of old.brains) _self.agents.get(brain.id)!.brain = brain
      _self.dynamicBindings = oldBindings
      _self.clockMs = old.clockMs
      _self.revision++
      applied = false
    },
  }
}

export function _m_validatePerception(_self: AuthorityAi, 
  agent: Agent,
  raw: Record<string, unknown>,
  clockMs: number,
): Pick<Brain, 'lastSeen' | 'visible' | 'nextSenseMs' | 'consumedGeneration' | 'sightingGeneration'> {
  const profile = agent.profile.perception
  if (
    typeof raw.visible !== 'boolean' ||
    !integer(raw.nextSenseMs) ||
    raw.nextSenseMs < 0 ||
    raw.nextSenseMs > clockMs + (profile?.senseGameMs ?? 0) ||
    !integer(raw.consumedGeneration) ||
    raw.consumedGeneration < 0 ||
    !integer(raw.sightingGeneration) ||
    raw.sightingGeneration < raw.consumedGeneration
  )
    invalid('checkpoint perception counters')
  if (!profile) {
    if (
      raw.lastSeen !== null ||
      raw.visible ||
      raw.nextSenseMs !== 0 ||
      raw.consumedGeneration !== 0 ||
      raw.sightingGeneration !== 0
    )
      invalid('checkpoint absent perception')
    return { lastSeen: null, visible: false, nextSenseMs: 0, consumedGeneration: 0, sightingGeneration: 0 }
  }
  let lastSeen: Sighting | null = null
  if (raw.lastSeen !== null) {
    const seen = raw.lastSeen
    if (
      !exactKeys(seen, ['targetId', 'position', 'seenAtMs', 'expiresAtMs', 'generation']) ||
      typeof seen.targetId !== 'string' ||
      !profile.targetIds.includes(seen.targetId) ||
      !_self.registeredLeader(seen.targetId) ||
      !validPosition(seen.position) ||
      !_self.inBounds(seen.position) ||
      !integer(seen.seenAtMs) ||
      seen.seenAtMs < 0 ||
      seen.seenAtMs > clockMs ||
      !integer(seen.expiresAtMs) ||
      seen.expiresAtMs !== seen.seenAtMs + profile.lastSeenGameMs ||
      seen.expiresAtMs <= clockMs ||
      !integer(seen.generation) ||
      seen.generation < 1 ||
      seen.generation !== raw.sightingGeneration
    )
      invalid('checkpoint sighting')
    lastSeen = clone(seen) as unknown as Sighting
  } else if (raw.visible) invalid('checkpoint visible sighting')
  return {
    lastSeen,
    visible: raw.visible as boolean,
    nextSenseMs: raw.nextSenseMs as number,
    consumedGeneration: raw.consumedGeneration as number,
    sightingGeneration: raw.sightingGeneration as number,
  }
}

export function _m_validateOrder(_self: AuthorityAi, agent: Agent, value: unknown, bindings = _self.dynamicBindings): CompanionOrder {
  if (exactKeys(value, ['kind']) && value.kind === 'patrol') return { kind: 'patrol' }
  if (
    !exactKeys(value, ['kind', 'leaderId']) ||
    !['follow', 'wait'].includes(value.kind as string) ||
    typeof value.leaderId !== 'string' ||
    value.leaderId !== _self.companion(agent, bindings)?.ownerId ||
    !_self.registeredLeader(value.leaderId)
  )
    invalid('checkpoint companion order')
  return { kind: value.kind as 'follow' | 'wait', leaderId: value.leaderId }
}
