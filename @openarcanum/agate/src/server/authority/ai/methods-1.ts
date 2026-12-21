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
  evaluateUtility,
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
  GAME_TIME_SCALE,
  ORIGINAL_PROBE_INTERRUPTED,
  activityAdmissions,
  activityDocumentIdentity,
  activityFingerprint,
  activityReaders,
  captureActivityAllocation,
  captureAuthorityAiActivity,
  clone,
  distance,
  followerDialogueInterruptions,
  followerRotations,
  invalid,
  key,
  planningAdd,
  planningCheck,
  planningDescriptor,
  planningHas,
  planningIsProxy,
  planningKeys,
  planningLive,
  planningMapGet,
  planningOffsets,
  planningOffsetsCap,
  planningPrototype,
  planningSet,
  readAuthorityAiActivity,
  readOriginalFollowerDialogueInterruption,
  spatialFailureText,
  type Agent,
  type AuthorityAiActivity,
  type AuthorityAiActivityReading,
  type AuthorityAiPlanningOffsets,
  type Brain,
  type CompanionCandidate,
  type CompanionOrderKind,
  type DynamicFollowerBinding,
  type Facts,
  type OriginalFollowerDialogueInterruption,
  type PlacementMap,
  type PlacementSector,
  type PreparedFollowerBindings,
  type PreparedFollowerTransfer,
  type PreparedOriginalFollowerAiRequest,
  type PreparedOriginalFollowerRotation,
  type Profile,
} from './support'

export function _m_capturePlanningOffsets(_self: AuthorityAi, 
  expectedMap: AuthorityMap,
  actors: readonly WeakRef<AuthorityEntity>[],
): AuthorityAiPlanningOffsets {
  planningCheck(_self._p_planningMap !== null && _self._p_planningMap === expectedMap, 'another or disposed world owner')
  planningCheck(
    Array.isArray(actors) &&
      !planningIsProxy(actors) &&
      planningPrototype(actors) === Array.prototype &&
      planningKeys(actors).length === actors.length + 1 &&
      actors.length <= 65536,
    'bounded dense weak actor roster required',
  )
  const raw = planningRawCreate()
  try {
    planningCheck(
      planningRawOwn(raw, _self, 'map') === expectedMap && planningRawOwn(raw, _self, 'disposed') === false,
      'AI map/lifetime DATA changed',
    )
    const agents = planningRawOwn(raw, _self, 'agents')
    planningCheck(
      agents instanceof Map &&
        !planningIsProxy(agents) &&
        planningPrototype(agents) === Map.prototype &&
        planningRawField(raw, agents, 'get') === planningMapGet,
      'actual ordinary AI agent Map required',
    )
    planningRawMap(raw, agents)
    const rows: AuthorityAiPlanningOffsets['rows'][number][] = [],
      seen = new Set<AuthorityEntity>()
    for (let index = 0; index < actors.length; index++) {
      const cell = planningDescriptor(actors, String(index))
      planningCheck(cell && Object.hasOwn(cell, 'value'), 'own weak actor DATA required')
      const actor = planningLive(cell.value as WeakRef<AuthorityEntity>)
      planningCheck(
        actor && typeof actor === 'object' && !planningIsProxy(actor) && !planningHas.call(seen, actor),
        'live unique actor required',
      )
      planningAdd.call(seen, actor)
      const sourcePath = planningRawOwn(raw, actor, 'sourcePath')
      planningCheck(
        typeof sourcePath === 'string' &&
          sourcePath.length > 0 &&
          sourcePath.length <= 1024 &&
          planningRawOwn(raw, actor, 'map') === expectedMap,
        'actor source/world changed',
      )
      const agent = planningMapGet.call(agents, sourcePath) as Agent | undefined
      let offset: readonly [number, number] | null = null,
        currentAid: number | null = null
      if (agent !== undefined) {
        planningCheck(
          agent && typeof agent === 'object' && planningRawField(raw, agent, 'entity') === actor,
          'AI source key belongs to another actor',
        )
        const brain = planningRawField(raw, agent, 'brain')
        planningCheck(brain && typeof brain === 'object', 'AI brain DATA required')
        const follow = planningRawField(raw, brain, 'originalFollow')
        if (follow !== null && follow !== undefined) {
          planningCheck(typeof follow === 'object', 'AI originalFollow DATA required')
          const locomotion = planningRawField(raw, follow, 'locomotion')
          if (locomotion !== null && locomotion !== undefined) {
            planningCheck(typeof locomotion === 'object', 'AI locomotion DATA required')
            const source = planningRawField(raw, locomotion, 'screenOffset')
            if (source !== null && source !== undefined) {
              const pair = planningRawArray(raw, source)
              planningCheck(
                pair.length === 2 &&
                  typeof pair[0] === 'number' &&
                  Number.isInteger(pair[0]) &&
                  pair[0] >= -0x80000000 &&
                  pair[0] <= 0x7fffffff &&
                  typeof pair[1] === 'number' &&
                  Number.isInteger(pair[1]) &&
                  pair[1] >= -0x80000000 &&
                  pair[1] <= 0x7fffffff,
                'signed32 AI offset required',
              )
              offset = Object.freeze([pair[0], pair[1]]) as readonly [number, number]
            }
            const catalog = planningRawOwn(raw, _self, 'dynamicCatalog')
            planningCheck(
              catalog instanceof Map &&
                !planningIsProxy(catalog) &&
                planningPrototype(catalog) === Map.prototype &&
                planningRawField(raw, catalog, 'get') === planningMapGet,
              'actual follower catalog required',
            )
            planningRawMap(raw, catalog)
            const entry = planningMapGet.call(catalog, sourcePath),
              definition = entry && planningRawField(raw, entry, 'definition')
            planningCheck(
              definition &&
                planningRawField(raw, entry, 'entity') === actor &&
                planningRawField(raw, definition, 'policy') === 'original-follow-v1',
              'actual original follower definition required',
            )
            const profile = planningRawField(raw, definition, 'locomotion'),
              seed = planningRawField(raw, profile, 'standingAid')
            if (seed !== undefined) {
              const gait = planningRawField(raw, locomotion, 'mode'),
                facing = planningRawField(raw, locomotion, 'direction'),
                frame = planningRawField(raw, locomotion, 'frame')
              currentAid = originalLocomotionFrameAid(
                seed as number,
                gait as 'walk' | 'run' | null,
                facing as OriginalDirection,
                frame as number,
              )
              planningCheck(
                (((seed as number) >>> 24) & 7) === planningRawField(raw, profile, 'bodyType'),
                'source art/body mismatch',
              )
              if (gait !== null) {
                const clip = planningRawField(raw, planningRawField(raw, profile, 'clips'), gait as string),
                  rotations = planningRawArray(raw, planningRawField(raw, clip, 'motions')),
                  frames = planningRawArray(raw, rotations[facing as number])
                planningCheck((frame as number) < frames.length, 'source art frame exceeds admitted clip')
              }
            }
          }
        }
      }
      rows.push(Object.freeze({ actor: new WeakRef(actor), offset, currentAid }))
    }
    const cap = planningOffsetsCap(Object.freeze(rows))
    planningSet.call(planningOffsets, cap, {
      owner: new WeakRef(_self),
      map: new WeakRef(expectedMap),
      raw,
      caps: new WeakRef(_self._p_planningCaps),
    })
    planningAdd.call(_self._p_planningCaps, cap)
    return cap
  } catch (error) {
    planningRawDispose(raw)
    throw error
  }
}

export function _m_captureActivity(_self: AuthorityAi, actor: AuthorityEntity): AuthorityAiActivity {
  const manager = _self.map.entityManager as unknown
  if (_self.disposed || !(manager instanceof Manager) || actor.map !== _self.map || actor.base.type !== 'Npc')
    invalid('current genuine AI actor world required')
  const lease = captureActivityAllocation.call(manager, actor as unknown as Entity),
    id = actor.id,
    sourcePath = actor.sourcePath,
    prototype = actor.base.prototype,
    canonical = manager.prototypes.get(String(prototype)),
    agent = _self.agents.get(sourcePath),
    boundProfile = actor.npc?.aiProfile,
    managed = !!agent,
    // Runtime-born allocations need not have loader documents. Only the
    // positive managed admission depends on that provenance; an unmanaged
    // observation proves absence plus the current registered allocation.
    source = managed ? activityDocumentIdentity.call(manager, actor as unknown as Entity) : null
  const admission = activityAdmissions.get(_self)?.get(actor)
  if (!canonical || (agent && (agent.entity !== actor || !_self.registeredAgent(agent) || !admission)))
    invalid('AI activity allocation/profile differs')
  if (
    !agent &&
    (boundProfile !== undefined || _self.reviewedBindings.has(sourcePath) || _self.dynamicCatalog.has(sourcePath))
  )
    invalid('unmanaged AI activity has a declared profile')
  if (agent) admission!()
  const owner = new WeakRef(_self),
    target = new WeakRef(actor),
    world = new WeakRef(_self.map),
    managerRef = new WeakRef(manager),
    registry = new WeakRef(manager.entities),
    canonicalRef = new WeakRef(canonical),
    base = new WeakRef(actor.base),
    npc = actor.npc && new WeakRef(actor.npc),
    critter = actor.critter && new WeakRef(actor.critter),
    visual = actor.visual && new WeakRef(actor.visual),
    spell = actor.spell && new WeakRef(actor.spell),
    entityPrototype = actor as unknown as Entity,
    alias = entityPrototype.prototype && new WeakRef(entityPrototype.prototype),
    basePrototype = Reflect.get(actor.base, '_prototype') as object | undefined,
    npcPrototype = actor.npc && (Reflect.get(actor.npc, '_prototype') as object | undefined),
    critterPrototype = actor.critter && (Reflect.get(actor.critter, '_prototype') as object | undefined),
    baseAlias = basePrototype && new WeakRef(basePrototype),
    npcAlias = npcPrototype && new WeakRef(npcPrototype),
    critterAlias = critterPrototype && new WeakRef(critterPrototype),
    agents = new WeakRef(_self.agents),
    selected = agent && new WeakRef(agent),
    brain = agent && new WeakRef(agent.brain),
    revision = _self.revision,
    clock = _self.clockMs,
    pose = position(actor),
    signature = activityFingerprint(agent ? [agent.profile, agent.brain] : null)
  const point = (p: Position): Readonly<Position> => Object.freeze([...p]) as unknown as Readonly<Position>
  const b = agent?.brain,
    p = agent?.profile
  const reading: AuthorityAiActivityReading = Object.freeze({
    managed: !!agent,
    clockMs: clock,
    location: point(pose),
    home: p ? point(p.home) : null,
    leash: p?.leash ?? null,
    combatTargetId: p?.combat?.targetId ?? null,
    movement: b?.movement
      ? Object.freeze({ from: point(b.movement.from), to: point(b.movement.to), startedAtMs: b.movement.startedAtMs })
      : null,
    pendingDoor: !!b?.pendingDoor,
    selection: b?.selection
      ? Object.freeze({
          intentId: b.selection.intentId,
          targetKey: b.selection.targetKey,
          target: point(AuthorityAi.prototype.target.call(_self, agent!, b)),
        })
      : null,
    order: b?.order.kind ?? null,
    visible: b?.visible ?? false,
    lastSeen: b?.lastSeen
      ? Object.freeze({
          targetId: b.lastSeen.targetId,
          position: point(b.lastSeen.position),
          seenAtMs: b.lastSeen.seenAtMs,
          expiresAtMs: b.lastSeen.expiresAtMs,
        })
      : null,
    fault: b?.fault ?? null,
    originalFollowActive: !!b?.originalFollow?.active,
  })
  const review = (): AuthorityAiActivityReading => {
    const live = owner.deref(),
      entity = target.deref(),
      map = world.deref(),
      manager = managerRef.deref()
    if (
      !live ||
      live.disposed ||
      !entity ||
      !map ||
      !manager ||
      live.map !== map ||
      map.entityManager !== (manager as unknown) ||
      manager.entities !== registry.deref() ||
      !lease.isCurrent() ||
      entity.id !== id ||
      entity.sourcePath !== sourcePath ||
      entity.map !== map ||
      entity.base !== base.deref() ||
      entity.npc !== npc?.deref() ||
      entity.critter !== critter?.deref() ||
      entity.visual !== visual?.deref() ||
      entity.spell !== spell?.deref() ||
      entity.base.type !== 'Npc' ||
      entity.base.prototype !== prototype ||
      entity.npc?.aiProfile !== boundProfile ||
      manager.prototypes.get(String(prototype)) !== canonicalRef.deref() ||
      (entity as unknown as Entity).prototype !== alias?.deref() ||
      Reflect.get(entity.base, '_prototype') !== baseAlias?.deref() ||
      (entity.npc && Reflect.get(entity.npc, '_prototype') !== npcAlias?.deref()) ||
      (entity.critter && Reflect.get(entity.critter, '_prototype') !== critterAlias?.deref()) ||
      (managed && activityDocumentIdentity.call(manager, entity as unknown as Entity) !== source) ||
      !samePosition(position(entity), pose) ||
      live.agents !== agents.deref() ||
      live.revision !== revision ||
      live.clockMs !== clock
    )
      invalid('AI activity receipt became stale')
    const current = live.agents.get(sourcePath)
    if (
      current !== selected?.deref() ||
      (current &&
        (current.entity !== entity || current.brain !== brain?.deref() || !live.registeredAgent(current))) ||
      activityFingerprint(current ? [current.profile, current.brain] : null) !== signature
    )
      invalid('AI activity state/profile changed')
    if (
      !current &&
      (entity.npc?.aiProfile !== undefined ||
        live.reviewedBindings.has(sourcePath) ||
        live.dynamicCatalog.has(sourcePath))
    )
      invalid('unmanaged AI activity acquired a profile')
    if (current) admission!()
    return reading
  }
  review()
  const receipt = Object.freeze({ profile: 'authority-ai-activity-v1' }) as AuthorityAiActivity
  activityReaders.set(receipt, {
    owner,
    read: review,
    originalFollowMainGoal: !!(b?.originalFollow?.active || b?.originalFollow?.pending),
  })
  return receipt
}

export function _m_sense(_self: AuthorityAi, agent: Agent, brain: Brain, nowMs: number): void {
  const perception = agent.profile.perception!
  let observation: { targetId: string; position: Position } | null = null
  for (const targetId of perception.targetIds) {
    const target = _self.perceptionTarget(agent, targetId)
    if (!target) continue
    const targetPosition = position(target)
    if (
      validPosition(targetPosition) &&
      _self.inBounds(targetPosition) &&
      distance(brain.location, targetPosition) <= perception.range &&
      hasTileLineOfSight(brain.location, targetPosition, _self.isOpaque!)
    ) {
      observation = { targetId, position: targetPosition }
      break
    }
  }
  brain.nextSenseMs = nowMs + perception.senseGameMs
  brain.visible = observation !== null
  if (!observation) return
  const unchanged =
    brain.lastSeen?.targetId === observation.targetId && samePosition(brain.lastSeen.position, observation.position)
  if (!unchanged) {
    if (!Number.isSafeInteger(brain.sightingGeneration + 1)) invalid('sighting generation overflow')
    brain.sightingGeneration++
  }
  brain.lastSeen = {
    ...observation,
    seenAtMs: nowMs,
    expiresAtMs: nowMs + perception.lastSeenGameMs,
    generation: brain.sightingGeneration,
  }
}

export function _m_profileBound(_self: AuthorityAi, entity: AuthorityEntity, profile: Profile): boolean {
  const dynamic = _self.dynamicCatalog.get(profile.objectId)
  if (profile.id === 'engine:dynamic-follower')
    return !!dynamic && dynamic.entity === entity && !!entity.npc && entity.npc.aiProfile === undefined
  const component = entity.npc?.aiProfile,
    reviewed = _self.reviewedBindings.get(profile.objectId)
  return (
    !!entity.npc &&
    (component === profile.id || reviewed === profile.id) &&
    (component === undefined || component === profile.id) &&
    (reviewed === undefined || reviewed === profile.id)
  )
}

export function _m_companionCandidates(_self: AuthorityAi, actorId: string): CompanionCandidate[] {
  return [..._self.agents.values()]
    .filter(
      agent =>
        _self.companion(agent)?.ownerId === actorId &&
        (!_self.dynamicCatalog.has(agent.brain.id) || _self.dynamicBindings.get(agent.brain.id)?.state === 'following'),
    )
    .map(agent => {
      const companion = _self.companion(agent)!,
        reason =
          _self.unavailableReason(agent) ??
          (_self.dynamicCatalog.has(agent.brain.id) ? 'Speak to this follower to give orders' : null)
      return {
        id: agent.brain.id,
        label: companion.label,
        ownerId: companion.ownerId,
        order: agent.brain.order.kind,
        location: [...agent.brain.location],
        commandRange: companion.commandRange,
        available: reason === null,
        reason,
      }
    })
}

export function _m_issueOrder(_self: AuthorityAi, objectId: string, actorId: string, kind: CompanionOrderKind): Outcome<{ changed: boolean }> {
  const agent = _self.agents.get(objectId),
    companion = agent && _self.companion(agent)
  if (!agent || !companion) return failure('UNKNOWN_COMPANION', 'This NPC does not accept companion orders')
  if (companion.ownerId !== actorId) return failure('FORBIDDEN', "Only this companion's leader can give orders")
  if (_self.dynamicCatalog.has(objectId))
    return failure('PARTY_TRANSITION_REQUIRED', 'Speak to this follower to give orders')
  if (!['patrol', 'follow', 'wait'].includes(kind)) return failure('INVALID_COMMAND', 'Unknown companion order')
  const reason = _self.unavailableReason(agent)
  if (reason) return failure('COMPANION_UNAVAILABLE', reason)
  if (agent.brain.order.kind === kind) return { changed: false }
  _self.cancel(objectId, `order:${kind}`)
  const brain = clone(agent.brain)
  brain.order = kind === 'patrol' ? { kind: 'patrol' } : { kind, leaderId: actorId }
  brain.blockedUntilMs = 0
  brain.nextThinkMs = _self.clockMs
  brain.followSearchOffset = 0
  if (agent.profile.perception && kind === 'patrol') brain.nextSenseMs = _self.clockMs
  agent.brain = brain
  _self.revision++
  return { changed: true }
}

export function _m_companion(_self: AuthorityAi, agent: Agent, bindings = _self.dynamicBindings): Profile['companion'] {
  const dynamic = _self.dynamicCatalog.get(agent.brain.id)
  if (!dynamic) return agent.profile.companion
  const binding = bindings.get(agent.brain.id)
  return binding?.leaderId
    ? {
        ownerId: binding.leaderId,
        label: dynamic.definition.label,
        followDistance:
          dynamic.definition.policy === 'original-follow-v1'
            ? originalFollowerNearRange(_self.originalSpread(agent))
            : dynamic.definition.followDistance,
        commandRange: dynamic.definition.commandRange,
      }
    : undefined
}

export function _m_originalNear(_self: AuthorityAi, agent: Agent, brain: Brain, leader: AuthorityEntity, canRun: (id: string) => boolean): boolean {
  const range = brain.originalFollow?.active?.nearRange
  if (range !== 2 && range !== 5) return false
  const target = position(leader),
    separation = originalFollowerDistance(brain.location, target)
  if (separation > range) return false
  const before = agent.brain,
    beforeLocation = position(agent.entity)
  const probe = _self.originalFollowerServices!.nearProbe(
    agent.entity,
    leader,
    originalFollowerDirection(brain.location, target),
    brain.location,
  )
  if (
    agent.brain !== before ||
    !_self.registeredAgent(agent) ||
    !samePosition(position(agent.entity), beforeLocation) ||
    agent.entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) ||
    (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off')) ||
    !canRun(brain.id)
  )
    throw ORIGINAL_PROBE_INTERRUPTED
  if (
    !probe ||
    typeof probe.targetBlocked !== 'boolean' ||
    !integer(probe.cost) ||
    probe.cost < 0 ||
    typeof probe.blockerPresent !== 'boolean' ||
    !integer(probe.blockerType) ||
    probe.blockerType < -1 ||
    probe.blockerType > 17
  )
    invalid('original follower Near probe')
  return originalFollowerNear(separation, range, probe)
}

export function _m_prepareOriginalGoal(_self: AuthorityAi, agent: Agent, brain: Brain, nowMs: number, canRun: (id: string) => boolean): void {
  const source = brain.originalFollow!,
    leader = _self.availableLeader(agent)
  if (!leader) return
  if (source.pending) {
    if (nowMs < source.pending.eligibleAtMs) return
    if (source.pending.leaderId !== leader.id) {
      source.pending = null
      source.lastOutcome = 'schedule-failed'
    } else {
      source.active = createOriginalFollowerGoal('spread-out', leader.id, source.pending.requestId)
      source.pending = null
      brain.nextThinkMs = nowMs
    }
  }
  if (
    !_self._p_followerRuntime &&
    !source.active &&
    !source.pending &&
    originalFollowerDistance(brain.location, position(leader)) >
      originalFollowerActivationRange(_self.originalSpread(agent))
  ) {
    source.active = createOriginalFollowerGoal('follow', leader.id)
    source.active.retryAtMs = nowMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS
    brain.nextThinkMs = nowMs
  }
  const goal = source.active
  if (!goal) return
  if (goal.leaderId !== leader.id) {
    Object.assign(source, cancelOriginalFollowerState(source))
    return
  }
  if (goal.phase === 'near-wait') {
    if (nowMs < goal.retryAtMs) return
    goal.phase = 'initialize'
    goal.nearRange = null
    goal.retryAtMs = 0
  }
  if (goal.phase !== 'initialize' || nowMs < goal.retryAtMs) return
  goal.retryAtMs = 0
  goal.nearRange = originalFollowerNearRange(_self.originalSpread(agent))
  goal.searchOffset = 0
  const separation = originalFollowerDistance(brain.location, position(leader))
  if (goal.kind === 'spread-out' && separation < (goal.nearRange === 5 ? 3 : 1)) {
    goal.phase = 'separate'
    goal.target = originalFollowerSeparationTarget(position(leader), brain.location, goal.nearRange)
    goal.requestedMode = 'walk'
  } else if (_self.originalNear(agent, brain, leader, canRun)) {
    goal.phase = 'near-wait'
    goal.retryAtMs = nowMs + ORIGINAL_FOLLOW_RETRY_GAME_MS
  } else {
    goal.phase = 'approach'
    goal.requestedMode = originalFollowerMode(separation, goal.nearRange)
  }
  brain.nextThinkMs = nowMs
}

export function _m_readOriginalFollowerRuntime(_self: AuthorityAi, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
): Readonly<{ actor: AuthorityEntity; state: PartyMemberState; leaderId: string | null; mainGoal: boolean }> {
  const { assertAuthorityOriginalFollowerAiBinding } =
    require('../AuthorityOriginalFollowerAi') as typeof import('../AuthorityOriginalFollowerAi')
  if (!_self._p_planningMap || _self._p_followerRuntime !== owner || _self.disposed)
    invalid('foreign or disposed follower runtime')
  assertAuthorityOriginalFollowerAiBinding(owner, _self, _self._p_planningMap)
  const agent = _self.agents.get(id),
    binding = _self.dynamicBindings.get(id),
    definition = _self.dynamicCatalog.get(id)
  if (
    !agent ||
    !binding ||
    !definition ||
    definition.entity !== agent.entity ||
    definition.definition.policy !== 'original-follow-v1' ||
    agent.profile.id !== 'engine:dynamic-follower' ||
    !_self.registeredAgent(agent) ||
    !agent.brain.originalFollow
  )
    invalid('current original follower allocation required')
  return Object.freeze({
    actor: agent.entity,
    state: binding.state,
    leaderId: binding.leaderId,
    mainGoal: !!(agent.brain.originalFollow.active || agent.brain.originalFollow.pending),
  })
}

export function _m_prepareOriginalFollowerRuntimeRequest(_self: AuthorityAi, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
  clockMs: number,
): PreparedOriginalFollowerAiRequest {
  const view = _self.readOriginalFollowerRuntime(owner, id),
    agent = _self.agents.get(id)!,
    before = agent.brain,
    binding = _self.dynamicBindings.get(id)!,
    leader = _self.availableLeader(agent),
    generation = _self.revision
  if (
    view.state !== 'following' ||
    !leader ||
    !integer(clockMs) ||
    clockMs !== _self.clockMs ||
    before.fault !== null ||
    before.movement ||
    (!view.mainGoal && before.pendingDoor) ||
    agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
    (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))
  )
    invalid('follower request requires its available current runtime')
  let after = before
  if (
    !view.mainGoal &&
    originalFollowerDistance(before.location, position(leader)) >
      originalFollowerActivationRange(_self.originalSpread(agent))
  ) {
    after = clone(before)
    after.originalFollow!.active = createOriginalFollowerGoal('follow', leader.id)
    after.originalFollow!.active!.retryAtMs = clockMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS
    after.nextThinkMs = clockMs
    after.selection = null
    after.memory = createTreeMemory()
  }
  const changed = after !== before,
    mainGoal = !!(after.originalFollow!.active || after.originalFollow!.pending)
  let applied = false,
    closed = false
  const current = (expected: Brain) => {
    _self.readOriginalFollowerRuntime(owner, id)
    if (
      _self.revision !== generation ||
      _self.agents.get(id) !== agent ||
      agent.brain !== expected ||
      _self.dynamicBindings.get(id) !== binding ||
      _self.clockMs !== clockMs ||
      _self.availableLeader(agent) !== leader ||
      !samePosition(position(agent.entity), expected.location)
    )
      invalid('superseded follower request')
  }
  return Object.freeze({
    actor: agent.entity,
    leader,
    mainGoal,
    changed,
    apply: () => {
      if (closed || applied) invalid('replayed follower request')
      current(before)
      if (changed) agent.brain = after
      applied = true
    },
    rollback: () => {
      if (!applied) return
      if (changed) {
        current(after)
        agent.brain = before
      }
      applied = false
      closed = true
    },
    publish: () => {
      closed = true
    },
    discard: () => {
      closed = true
    },
  })
}

export function _m_prepareOriginalFollowerDialogueInterruption(_self: AuthorityAi, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
): OriginalFollowerDialogueInterruption {
  const view = _self.readOriginalFollowerRuntime(owner, id),
    agent = _self.agents.get(id)!,
    before = agent.brain,
    receipt = captureAuthorityAiActivity(_self, view.actor),
    activity = readAuthorityAiActivity(receipt, _self)
  if (!view.mainGoal || activity.movement || activity.combatTargetId || activity.fault)
    invalid('follower dialogue requires its genuine peaceful Follow goal')
  if (before.pendingDoor) {
    const pending = before.pendingDoor,
      goal = before.originalFollow!.active,
      selection = before.selection,
      next = goal?.path?.[goal.pathIndex + 1]
    if (_self._p_doorActionActor !== null) invalid('follower dialogue cannot interrupt an in-flight door action')
    if (
      !goal ||
      goal.steering ||
      !next ||
      !samePosition(next, pending.location) ||
      Math.abs(before.location[0] - next[0]) + Math.abs(before.location[1] - next[1]) !== 1 ||
      selection?.intentId !== 'original-follow' ||
      pending.intentId !== selection.intentId ||
      pending.targetKey !== selection.targetKey ||
      !Object.hasOwn(before.memory.active, 'original-follow.move')
    )
      invalid('follower dialogue requires its actual waiting door child')
  }
  const after = clone(before)
  //430F20 restores Stand/frame0; it does not center or relocate the actor.
  //This hybrid owner cancels its actual accepted child/path and keeps the
  //last committed physical offset, rather than inventing a common slot.
  after.originalFollow = {
    ...cancelOriginalFollowerState(before.originalFollow!),
    locomotion: stopOriginalLocomotion(before.originalFollow!.locomotion!),
  }
  after.selection = null
  after.memory = createTreeMemory()
  after.movement = null
  after.pendingDoor = null
  after.nextThinkMs = _self.clockMs
  after.blockedUntilMs = 0
  const word = originalLocomotionCurrentAid(
    after.originalFollow!.locomotion!,
    _self.clockMs,
    _self.originalProfile(agent),
  )
  if (word === null) invalid('follower dialogue cleanup requires its actual source AID')
  const cap = Object.freeze({}) as OriginalFollowerDialogueInterruption
  followerDialogueInterruptions.set(
    cap,
    Object.freeze({
      service: _self,
      id,
      before,
      after,
      word,
      assertCurrent: () => {
        const current = _self.readOriginalFollowerRuntime(owner, id)
        readAuthorityAiActivity(receipt, _self)
        if (
          current.actor !== view.actor ||
          agent.brain !== before ||
          (before.pendingDoor && _self._p_doorActionActor !== null)
        )
          invalid('stale follower dialogue cleanup')
      },
    }),
  )
  return cap
}

export function _m_prepareOriginalFollowerRotation(_self: AuthorityAi, 
  owner: AuthorityOriginalFollowerAi,
  id: string,
  beforeWord: number,
  afterWord: number,
  interruption?: OriginalFollowerDialogueInterruption,
): PreparedOriginalFollowerRotation {
  ;(
    require('../AuthorityOriginalFollowerAi') as typeof import('../AuthorityOriginalFollowerAi')
  ).assertAuthorityOriginalFollowerRotationClaim(owner, _self, id, beforeWord, afterWord)
  const view = _self.readOriginalFollowerRuntime(owner, id),
    agent = _self.agents.get(id)!,
    before = agent.brain,
    binding = _self.dynamicBindings.get(id),
    revision = _self.revision,
    cleanup = interruption ? followerDialogueInterruptions.get(interruption) : undefined
  if (interruption) readOriginalFollowerDialogueInterruption(interruption, _self, id)
  const base = cleanup?.after ?? before,
    locomotion = base.originalFollow!.locomotion
  if (
    (!cleanup && view.mainGoal) ||
    base.movement ||
    base.pendingDoor ||
    !locomotion ||
    locomotion.mode !== null ||
    base.fault ||
    beforeWord !== (cleanup?.word ?? _self.originalCurrentAid(id)) ||
    !Number.isInteger(afterWord) ||
    afterWord < 0 ||
    afterWord > 0xffffffff ||
    (beforeWord & ~0x3800) >>> 0 !== (afterWord & ~0x3800) >>> 0
  )
    invalid('idle follower rotation prefix')
  if (!Number.isSafeInteger(revision + 2)) invalid('follower rotation revision overflow')
  const after = clone(base)
  after.originalFollow!.locomotion = { ...locomotion, direction: ((afterWord >>> 11) & 7) as OriginalDirection }
  let phase: 'prepared' | 'applied' | 'undone' | 'closed' = 'prepared',
    appliedRevision = -1
  const current = (brain: Brain, expected: number) => {
    _self.readOriginalFollowerRuntime(owner, id)
    if (
      _self.agents.get(id) !== agent ||
      agent.brain !== brain ||
      _self.dynamicBindings.get(id) !== binding ||
      _self.revision !== expected ||
      !samePosition(position(view.actor), brain.location)
    )
      invalid('stale follower rotation')
  }
  const prepared = Object.freeze({
    apply: () => {
      if (phase !== 'prepared' || cleanup) invalid('follower rotation requires its compound cleanup owner')
      current(before, revision)
      agent.brain = after
      _self.revision++
      appliedRevision = _self.revision
      phase = 'applied'
    },
    rollback: () => {
      if (phase === 'prepared' || phase === 'undone') return
      if (phase !== 'applied') invalid('closed follower rotation rollback')
      current(after, appliedRevision)
      agent.brain = before
      _self.revision++
      phase = 'undone'
    },
    publish: () => {
      if (phase !== 'applied') invalid('unapplied follower rotation publication')
      current(after, appliedRevision)
      phase = 'closed'
    },
    discard: () => {
      if (phase === 'closed') return
      if (phase === 'applied') invalid('undo follower rotation before discard')
      phase = 'closed'
    },
  })
  followerRotations.set(
    prepared,
    Object.freeze({
      service: _self,
      id,
      beforeWord,
      afterWord,
      assertCurrent: () => {
        if (phase !== 'prepared') invalid('closed or applied compound follower rotation')
        current(before, revision)
      },
    }),
  )
  return prepared
}

export function _m_initialOriginalState(_self: AuthorityAi, entity: AuthorityEntity): OriginalFollowerState {
  const visual = entity.visual?.getCurrent(),
    stage = visual?.stage
  const direction =
    entity.visual === undefined
      ? 3
      : typeof stage === 'string'
        ? ORIGINAL_ART_DIRECTIONS.indexOf(stage as (typeof ORIGINAL_ART_DIRECTIONS)[number])
        : -1
  if (direction < 0 || direction > 7) invalid('original follower initial ART direction')
  const offset = entity.base.offset === undefined ? [0, 0] : [entity.base.offset?.x, entity.base.offset?.y]
  if (!offset.every(value => integer(value) && value >= -2147483648 && value <= 2147483647))
    invalid('original follower initial screen offset')
  return {
    ...createOriginalFollowerState(),
    locomotion: createOriginalLocomotionState(direction as OriginalDirection, offset as Position),
  }
}

export function _m_recordMovement(_self: AuthorityAi, 
  actor: AuthorityEntity,
  brain: Brain,
  location: readonly [number, number],
  offset: readonly [number, number],
  reason: AuthoritySpatialMove['reason'],
): void {
  let operations = _self.movementPlans.get(brain)
  if (!operations) {
    operations = []
    _self.movementPlans.set(brain, operations)
  }
  operations.push(
    copyAuthoritySpatialMove({
      actor,
      from: { map: _self.map, location: brain.location, offset: _self.brainOffset(actor, brain) },
      to: { map: _self.map, location, offset },
      reason,
    }),
  )
}

export function _m_commitBrain(_self: AuthorityAi, agent: Agent, before: Brain, brain: Brain, placement?: Transaction): void {
  const operations = _self.movementOperations([brain])
  _self.movementPlans.delete(brain)
  const pending = operations.length ? _self.prepareMovement?.(operations) : undefined
  let physicalApplied = false,
    brainApplied = false,
    journalStarted = false,
    journalApplied = false
  const current = () => {
    if (
      _self.disposed ||
      _self.agents.get(before.id) !== agent ||
      agent.brain !== before ||
      !_self.registeredAgent(agent)
    )
      invalid('stale spatial brain commit')
  }
  try {
    current()
    pending?.preflightApply()
    current()
    placement?.apply()
    physicalApplied = !!placement
    agent.brain = brain
    brainApplied = true
    if (pending) {
      journalStarted = true
      pending.apply()
      journalApplied = true
    }
  } catch (error) {
    let failure = error,
      cleanupFailed = false
    try {
      if (journalStarted) {
        if (journalApplied) pending!.preflightRollback()
        pending!.rollback()
      }
      if (brainApplied) {
        if (agent.brain !== brain) invalid('spatial brain rollback was superseded')
        agent.brain = before
      }
      if (physicalApplied) placement!.rollback()
    } catch (cleanup) {
      cleanupFailed = true
      failure = new AggregateError([error, cleanup], 'AI spatial commit and rollback failed')
    }
    try {
      pending?.discard()
    } catch (cleanup) {
      cleanupFailed = true
      failure = new AggregateError([failure, cleanup], 'AI spatial failure cleanup failed')
    }
    if (cleanupFailed && brainApplied && agent.brain === brain && _self.agents.get(brain.id) === agent) {
      // The failed undo is a physical barrier. Keep its accepted pose/offset
      // and stop this exact installed brain without requesting another move.
      // A genuinely superseding callback brain remains its owner's state.
      const halted: Brain = {
        ...brain,
        selection: null,
        memory: createTreeMemory(),
        movement: null,
        pendingDoor: null,
        ...(brain.originalFollow
          ? {
              originalFollow: {
                ...cancelOriginalFollowerState(brain.originalFollow),
                locomotion: stopOriginalLocomotion(brain.originalFollow.locomotion!),
              },
            }
          : {}),
        fault: spatialFailureText(failure),
      }
      agent.brain = halted
      agent.interruption = 'fault'
      _self.retainedSpatialFailures.set(failure as AggregateError, halted)
    }
    throw failure
  }
  if (pending) {
    // The commit already owns physical state. Delivery/cleanup faults cannot
    // turn it back into an uncommitted route or replay its move operations.
    try {
      pending.publish()
    } catch (error) {
      console.error('AI spatial publication failed:', error instanceof Error ? error.message : String(error))
    }
    try {
      pending.discard()
    } catch (error) {
      console.error('AI spatial cleanup failed:', error instanceof Error ? error.message : String(error))
    }
  }
}

export function _m_originalChildPath(_self: AuthorityAi, 
  agent: Agent,
  brain: Brain,
  leader: Position,
  reservations: ReadonlySet<string>,
): Position[] | null {
  const goal = brain.originalFollow!.active!,
    goals: Position[] = []
  if (goal.phase === 'separate') goals.push([...goal.target!])
  else {
    const range = goal.nearRange!
    for (let x = -range; x <= range; x++)
      for (let y = -range; y <= range; y++) {
        if (x || y) goals.push([leader[0] + x, leader[1] + y])
      }
    goals.sort(
      (a, b) =>
        originalFollowerDistance(brain.location, a) - originalFollowerDistance(brain.location, b) ||
        originalFollowerDistance(a, leader) - originalFollowerDistance(b, leader) ||
        a[0] - b[0] ||
        a[1] - b[1],
    )
  }
  const start = goals.length ? goal.searchOffset % goals.length : 0,
    limit = Math.min(8, goals.length)
  for (let attempt = 0; attempt < limit; attempt++) {
    const target = goals[(start + attempt) % goals.length]
    if (
      !_self.inBounds(target) ||
      _self.map.isTileBlocked(...target) ||
      _self.isReserved(target, brain.id) ||
      reservations.has(key(target))
    )
      continue
    const path = _self.route(agent, brain.location, target)
    if (
      path.length < 2 ||
      path.length > 128 ||
      !path.every(validPosition) ||
      !samePosition(path[0], brain.location) ||
      !samePosition(path[path.length - 1], target) ||
      path.some(
        (point, index) =>
          !_self.inBounds(point) || (index > 0 && originalFollowerDistance(path[index - 1], point) !== 1),
      ) ||
      _self.planningBlocked(agent, brain, path[1], reservations)
    )
      continue
    goal.searchOffset = 0
    return path.map(point => [...point])
  }
  goal.searchOffset = goals.length ? (start + limit) % goals.length : 0
  return null
}

export function _m_originalMove(_self: AuthorityAi, 
  agent: Agent,
  brain: Brain,
  nowMs: number,
  reservations: ReadonlySet<string>,
  clockAdvanced: boolean,
  canRun: (id: string) => boolean,
  onDoorAction: () => void,
): BehaviorStatus {
  const source = brain.originalFollow!,
    goal = source.active,
    leader = _self.availableLeader(agent)
  if (!goal || !leader || goal.leaderId !== leader.id || !['separate', 'approach'].includes(goal.phase))
    return 'failure'
  const profile = _self.originalProfile(agent)
  if (_self.combat?.busy(brain.id)) return 'running'
  if (nowMs < brain.blockedUntilMs) return 'running'
  if (!goal.path) {
    // MoveNear's parent is reconsidered after its movement child ends, never
    // on a logical tile crossing inside that child.
    if (goal.phase === 'approach' && goal.recheckNear && _self.originalNear(agent, brain, leader, canRun)) {
      source.active = null
      source.lastOutcome = 'completed'
      _self.finishOriginal(agent, brain)
      return 'success'
    }
    const path = _self.originalChildPath(agent, brain, position(leader), reservations)
    if (!path) {
      source.active = null
      source.lastOutcome = 'path-failed'
      source.locomotion = stopOriginalLocomotion(source.locomotion!)
      brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
      agent.interruption = 'original-no-safe-route'
      return 'failure'
    }
    goal.path = path
    goal.recheckNear = false
    goal.pathIndex = 0
    goal.pathLeader = position(leader)
  }
  const next = goal.path[goal.pathIndex + 1]
  if (!goal.steering) {
    if (!samePosition(brain.location, goal.path[goal.pathIndex])) invalid('original child path origin')
    if (_self.planningBlocked(agent, brain, next, reservations)) {
      source.active = null
      source.lastOutcome = 'path-failed'
      source.locomotion = stopOriginalLocomotion(source.locomotion!)
      brain.pendingDoor = null
      brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
      agent.interruption = 'original-route-blocked'
      return 'failure'
    }
    if (brain.pendingDoor) {
      const pending = brain.pendingDoor,
        live = _self.navigation?.doorAt(agent.entity, ...pending.location)
      if (
        !live ||
        live.id !== pending.id ||
        !samePosition(live.location, next) ||
        distance(brain.location, next) !== 1 ||
        pending.intentId !== brain.selection?.intentId ||
        pending.targetKey !== brain.selection?.targetKey
      ) {
        brain.pendingDoor = null
        return 'running'
      }
      if (!clockAdvanced) return 'running'
      brain.pendingDoor = null
      onDoorAction()
      const result = _self._p_openDoor(agent.entity, live)
      if (result.code) {
        source.active = null
        source.lastOutcome = 'path-failed'
        brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
        return 'failure'
      }
      if (
        !_self.registeredAgent(agent) ||
        agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
        (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off')) ||
        !canRun(brain.id)
      )
        return 'running'
      return 'running'
    }
    if (_self.map.isTileBlocked(...next)) {
      const door = _self.navigation?.doorAt(agent.entity, ...next)
      if (!door || !brain.selection || distance(brain.location, next) !== 1 || !samePosition(door.location, next))
        return 'failure'
      brain.pendingDoor = { ...clone(door), intentId: brain.selection.intentId, targetKey: brain.selection.targetKey }
      return 'running'
    }
    const direction = originalFollowerRotation(originalFollowerDirection(brain.location, next)) as OriginalDirection
    goal.steering = { from: [...brain.location], to: [...next], direction }
    const previous = source.locomotion!
    if (previous.mode !== null && previous.direction !== direction)
      _self.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
    source.locomotion = startOriginalLocomotion(previous, goal.requestedMode, direction, nowMs, profile, next)
  }
  const candidate = advanceOriginalLocomotionFrame(source.locomotion!, brain.location, nowMs, profile)
  if (!candidate.advanced) return 'running'
  for (const edge of candidate.transitions) {
    if (
      !edge.to.every(
        (coordinate, axis) =>
          coordinate >= Math.min(goal.steering!.from[axis], goal.steering!.to[axis]) &&
          coordinate <= Math.max(goal.steering!.from[axis], goal.steering!.to[axis]),
      ) ||
      originalFollowerDistance(edge.to as Position, goal.steering.to) >
        originalFollowerDistance(edge.from as Position, goal.steering.to) ||
      _self.blocked(edge.to as Position, edge.from as Position, brain.id, reservations)
    ) {
      // Yield without accepting frame motion. The next attempt starts from
      // the same accepted offset; no clipping through a new blocker.
      source.locomotion = {
        ...source.locomotion!,
        dueGameMs: nowMs + originalLocomotionFrameDurationMs(profile, goal.requestedMode) * GAME_TIME_SCALE,
      }
      brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
      agent.interruption = 'original-crossing-blocked'
      return 'running'
    }
  }
  _self.recordMovement(agent.entity, brain, candidate.location, candidate.state.screenOffset, 'original-frame')
  source.locomotion = candidate.state
  brain.location = [...candidate.location]
  if (!candidate.segmentCompleted) return 'running'
  if (!samePosition(brain.location, goal.steering.to)) invalid('original path center mismatch')
  goal.steering = null
  goal.pathIndex++
  if (goal.pathIndex < goal.path.length - 1) return 'running'
  goal.path = null
  goal.pathIndex = 0
  goal.pathLeader = null
  goal.recheckNear = goal.phase === 'approach'
  if (goal.phase === 'separate') {
    // MoveAway's terminal action90000000 ends its whole animation stack.
    source.active = null
    source.lastOutcome = 'completed'
    _self.finishOriginal(agent, brain)
    return 'success'
  }
  // The outer near child now runs on the next invocation, after the logical
  // placement is committed. Its captured range/gait survive SC meanwhile.
  return 'running'
}

export function _m_followersFromParty(_self: AuthorityAi, 
  party: PartySnapshot,
  objectIds: Iterable<string> = _self.dynamicBindings.keys(),
): Map<string, DynamicFollowerBinding> {
  if (
    !party ||
    party.version !== 1 ||
    !Array.isArray(party.members) ||
    !Array.isArray(party.leaders) ||
    new Set(party.members.map(row => row.id)).size !== party.members.length ||
    new Set(party.leaders.map(row => row.id)).size !== party.leaders.length
  )
    invalid('dynamic party candidate')
  const result = new Map<string, DynamicFollowerBinding>()
  for (const objectId of objectIds) {
    const member = party.members.find(row => row.id === objectId)
    if (
      !member ||
      !['unaffiliated', 'following', 'waiting'].includes(member.state) ||
      typeof member.jilted !== 'boolean' ||
      (member.state === 'unaffiliated'
        ? member.leaderId !== null
        : typeof member.leaderId !== 'string' || !_self.registeredLeader(member.leaderId) || member.jilted)
    )
      invalid('dynamic party membership')
    const occurrences = party.leaders.flatMap(row => {
      if (!Array.isArray(row.followers) || new Set(row.followers).size !== row.followers.length)
        invalid('dynamic reciprocal follower array')
      return row.followers.includes(objectId) ? [row.id] : []
    })
    if (
      member.state === 'following'
        ? occurrences.length !== 1 || occurrences[0] !== member.leaderId
        : occurrences.length !== 0
    )
      invalid('dynamic reciprocal party membership')
    result.set(objectId, Object.freeze({ objectId, leaderId: member.leaderId, state: member.state }))
  }
  return result
}

export function _m_prepareFollowers(_self: AuthorityAi, partyCandidate: PartySnapshot): PreparedFollowerBindings {
  if (_self.disposed) invalid('disposed follower authority')
  const bindings = _self.followersFromParty(partyCandidate),
    before = _self.followerRows(),
    candidate = _self.followerRows(bindings)
  const changed = JSON.stringify(before) !== JSON.stringify(candidate),
    brains = new Map<string, Brain>()
  for (const [id, binding] of bindings) {
    const oldBinding = _self.dynamicBindings.get(id)!,
      agent = _self.agents.get(id)!
    if (!_self.registeredAgent(agent)) invalid('dynamic follower live source identity')
    if (binding.state === oldBinding.state && binding.leaderId === oldBinding.leaderId) continue
    const brain: Brain = {
      ...clone(agent.brain),
      selection: null,
      memory: createTreeMemory(),
      movement: null,
      pendingDoor: null,
      order:
        binding.state === 'unaffiliated'
          ? { kind: 'patrol' }
          : { kind: binding.state === 'following' ? 'follow' : 'wait', leaderId: binding.leaderId! },
      blockedUntilMs: 0,
      nextThinkMs: _self.clockMs,
      followSearchOffset: 0,
    }
    if (brain.originalFollow) _self.cancelOriginalBrain(agent, brain)
    brains.set(id, brain)
  }
  const transaction = _self.bindingTransaction(bindings, brains)
  return Object.freeze({ before, candidate, changed, ...transaction })
}

export function _m_bindingTransaction(_self: AuthorityAi, 
  bindings: Map<string, DynamicFollowerBinding>,
  brains: ReadonlyMap<string, Brain>,
): Transaction & { readonly movementOperations: readonly AuthoritySpatialMove[] } {
  const expected = _self.revision,
    oldBindings = _self.dynamicBindings,
    oldBrains = new Map([...brains.keys()].map(id => [id, _self.agents.get(id)!.brain]))
  const oldInterruptions = new Map([...brains.keys()].map(id => [id, _self.agents.get(id)!.interruption]))
  let applied = false,
    appliedRevision = -1
  return {
    movementOperations: _self.movementOperations(brains.values()),
    apply: () => {
      if (
        _self.disposed ||
        applied ||
        _self.revision !== expected ||
        _self.dynamicBindings !== oldBindings ||
        [...brains.keys()].some(id => !_self.agents.has(id) || !_self.registeredAgent(_self.agents.get(id)!))
      )
        invalid('stale prepared follower transition')
      _self.dynamicBindings = bindings
      for (const [id, brain] of brains) {
        _self.agents.get(id)!.brain = clone(brain)
        _self.agents.get(id)!.interruption = 'party-transition'
      }
      _self.revision++
      appliedRevision = _self.revision
      applied = true
    },
    rollback: () => {
      if (!applied) return
      if (_self.disposed || _self.revision !== appliedRevision || _self.dynamicBindings !== bindings)
        invalid('superseded follower rollback')
      _self.dynamicBindings = oldBindings
      for (const [id, brain] of oldBrains) {
        _self.agents.get(id)!.brain = brain
        _self.agents.get(id)!.interruption = oldInterruptions.get(id)!
      }
      _self.revision++
      applied = false
    },
  }
}

export function _m_prepareFollowerTransfer(_self: AuthorityAi, 
  objectId: string,
  target: AuthorityAi,
  destination: Position,
  partyCandidate: PartySnapshot,
  clockMs: number,
): PreparedFollowerTransfer {
  const batch = AuthorityAi.prepareFollowerTransfers(
      [{ source: _self, target, objectId, destination }],
      partyCandidate,
      clockMs,
    ),
    row = batch.transfers[0]!
  return Object.freeze({
    objectId: row.objectId,
    entityId: row.entityId,
    sourceHome: row.sourceHome,
    destination: row.destination,
    movementOperations: batch.movementOperations,
    apply: () => batch.apply(),
    rollback: () => batch.rollback(),
  })
}

export function _m_facts(_self: AuthorityAi, agent: Agent, brain: Brain, now: number): Facts {
  const { home, leash, combat } = agent.profile
  const leader = _self.availableLeader(agent),
    distanceHome = distance(brain.location, home)
  const threshold = combat?.retreatAtHealthPercent
  const healthPercent =
    threshold !== undefined && brain.order.kind === 'patrol' && _self.registeredAgent(agent)
      ? (_self.combat?.healthPercent?.(brain.id) ?? null)
      : null
  const seen = brain.lastSeen
  let mayEngage = true
  if (combat?.retaliateForGameMs !== undefined) {
    const impact = _self.combat?.lastHostileHitAtMs?.(brain.id, combat.targetId) ?? null
    mayEngage = impact !== null && impact <= now && now - impact < combat.retaliateForGameMs
  }
  let fighting =
    mayEngage &&
    !!combat &&
    brain.visible &&
    seen?.targetId === combat.targetId &&
    seen.expiresAtMs > now &&
    distance(seen.position, home) <= leash &&
    _self.combat?.available(brain.id) === true &&
    _self.combat.available(combat.targetId)
  // A wounded defender can stand its ground, but a stale sighting cannot lure it away.
  const reachableEnemy =
    fighting && distanceHome === 0 && distance(brain.location, seen!.position) === 1
      ? _self.perceptionTarget(agent, combat!.targetId)
      : null
  const posture = combatRetreatPosture(
    healthPercent,
    threshold,
    distanceHome === 0,
    !!reachableEnemy && samePosition(position(reachableEnemy), seen!.position),
  )
  const wounded = posture !== 'advance'
  fighting &&= !wounded || posture === 'defend-post'
  return {
    returning: brain.selection?.intentId === 'return-to-post',
    distanceHome,
    ready: now >= brain.blockedUntilMs,
    wounded,
    fighting,
    order: brain.order.kind,
    leaderAvailable: leader !== null,
    distanceLeader: leader ? distance(brain.location, position(leader)) : Number.MAX_SAFE_INTEGER,
    investigation:
      !!seen &&
      (mayEngage || seen.targetId !== combat?.targetId) &&
      !brain.visible &&
      seen.expiresAtMs > now &&
      seen.generation > brain.consumedGeneration &&
      distance(seen.position, home) <= leash,
  }
}

export function _m_blocked(_self: AuthorityAi, target: Position, origin: Position, id: string, playerReserved: ReadonlySet<string>): boolean {
  if (
    !_self.inBounds(target) ||
    _self.map.isTileBlocked(...target) ||
    _self.isReserved(target, id) ||
    playerReserved.has(key(target))
  )
    return true
  // A diagonal must not cut through either orthogonal obstacle/reservation.
  if (target[0] !== origin[0] && target[1] !== origin[1]) {
    return [
      [origin[0], target[1]],
      [target[0], origin[1]],
    ].some(
      point =>
        _self.map.isTileBlocked(point[0], point[1]) ||
        _self.isReserved(point as Position, id) ||
        playerReserved.has(key(point as Position)),
    )
  }
  return false
}

export function _m_followStep(_self: AuthorityAi, 
  agent: Agent,
  brain: Brain,
  leader: Position,
  playerReserved: ReadonlySet<string>,
): Position | null {
  const spacing = _self.companion(agent)!.followDistance,
    goals: Position[] = []
  for (let x = -spacing; x <= spacing; x++) {
    for (let y = -spacing; y <= spacing; y++) {
      if (Math.abs(x) + Math.abs(y) !== spacing) continue
      const goal: Position = [leader[0] + x, leader[1] + y]
      if (
        _self.inBounds(goal) &&
        !_self.map.isTileBlocked(...goal) &&
        !_self.isReserved(goal, brain.id) &&
        !playerReserved.has(key(goal))
      )
        goals.push(goal)
    }
  }
  goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
  const start = goals.length ? brain.followSearchOffset % goals.length : 0,
    limit = Math.min(8, goals.length)
  for (let attempt = 0; attempt < limit; attempt++) {
    const goal = goals[(start + attempt) % goals.length]
    const path = _self.route(agent, brain.location, goal)
    const next = path[1]
    if (
      next &&
      path.length <= 128 &&
      validPosition(next) &&
      Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
      distance(next, leader) >= spacing &&
      !_self.planningBlocked(agent, brain, next, playerReserved)
    ) {
      brain.followSearchOffset = 0
      return next
    }
  }
  brain.followSearchOffset = goals.length ? (start + limit) % goals.length : 0
  return null
}

export function _m_investigationStep(_self: AuthorityAi, 
  agent: Agent,
  brain: Brain,
  remembered: Position,
  playerReserved: ReadonlySet<string>,
): Position | null {
  const goals: Position[] = [
    [...remembered],
    [remembered[0] - 1, remembered[1]],
    [remembered[0], remembered[1] - 1],
    [remembered[0], remembered[1] + 1],
    [remembered[0] + 1, remembered[1]],
  ]
  goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
  for (const goal of goals) {
    if (
      !_self.inBounds(goal) ||
      distance(goal, agent.profile.home) > agent.profile.leash ||
      _self.map.isTileBlocked(...goal) ||
      _self.isReserved(goal, brain.id) ||
      playerReserved.has(key(goal))
    )
      continue
    const path = _self.route(agent, brain.location, goal),
      next = path[1]
    if (
      next &&
      path.length <= 128 &&
      validPosition(next) &&
      distance(next, agent.profile.home) <= agent.profile.leash &&
      Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
      !_self.planningBlocked(agent, brain, next, playerReserved)
    )
      return next
  }
  return null
}

export function _m_placement(_self: AuthorityAi, states: ReadonlyMap<string, Position>): Transaction {
  const buckets = new Map<AuthorityTile, Record<string, AuthorityEntity>>()
  const sectors = new Map<PlacementSector, Map<string, AuthorityEntity>>()
  const writes: Parameters<typeof prepareOwnWrites>[0] = []
  const sectorEntities = (sector: PlacementSector) => {
    if (!sectors.has(sector)) sectors.set(sector, new Map(sector.entities))
    return sectors.get(sector)!
  }
  const bucket = (tile: AuthorityTile) => {
    if (!buckets.has(tile)) {
      const current = tile.Npc
      if (current !== undefined && (typeof current !== 'object' || Array.isArray(current)))
        invalid('NPC occupancy bucket')
      buckets.set(tile, { ...(current as Record<string, AuthorityEntity> | undefined) })
    }
    return buckets.get(tile)!
  }
  for (const [id, target] of states) {
    const entity = _self.agents.get(id)!.entity,
      origin = position(entity)
    const map = _self.map as PlacementMap
    if (map.getSectorFromLocation !== undefined) {
      if (typeof map.getSectorFromLocation !== 'function') invalid('NPC sector registry')
      const sourceSector = map.getSectorFromLocation(new Location(origin)),
        targetSector = map.getSectorFromLocation(new Location(target))
      if (
        !sourceSector ||
        !targetSector ||
        !(sourceSector.entities instanceof Map) ||
        !(targetSector.entities instanceof Map) ||
        sourceSector.entities.get(entity.id) !== entity
      )
        invalid('NPC source sector membership')
      if (sourceSector !== targetSector) {
        if (targetSector.entities.has(entity.id)) invalid('NPC destination sector membership')
        sectorEntities(sourceSector).delete(entity.id)
        sectorEntities(targetSector).set(entity.id, entity)
      }
    }
    if (samePosition(origin, target)) continue
    const sourceTile = _self.map.getTile(...origin),
      targetTile = _self.map.getTile(...target)
    if (!sourceTile || !targetTile || bucket(sourceTile)[entity.id] !== entity) invalid('NPC source occupancy')
    delete bucket(sourceTile)[entity.id]
    bucket(targetTile)[entity.id] = entity
    writes.push([entity.base.location, 'x', target[0]], [entity.base.location, 'y', target[1]])
  }
  for (const [tile, values] of buckets) writes.push([tile, 'Npc', values])
  for (const [sector, entities] of sectors) writes.push([sector, 'entities', entities])
  return prepareOwnWrites(writes)
}
