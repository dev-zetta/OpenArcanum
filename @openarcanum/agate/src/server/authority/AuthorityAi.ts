import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../shared/entity/OwnedRegistryGeneration'
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  readAuthorityRawPlanningArray as planningRawArray,
  readAuthorityRawPlanningMap as planningRawMap,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'
import Location from '../../shared/Location'
import { combatRetreatPosture } from '../../shared/ai/CombatRetreat'
import type AuthorityOriginalFollowerAi from './AuthorityOriginalFollowerAi'
import type { OriginalFollowerAiTimerImage } from './AuthorityOriginalFollowerAi'
import type Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { types as activityTypes } from 'node:util'
import type { StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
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
} from '../../shared/ai'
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
} from './AuthorityTypes'
import { prepareOwnWrites, type GoldOwnershipUniverse } from './InventoryOwnership'
import type InventoryOwnership from './InventoryOwnership'
import AuthorityItemBirths, { type OriginalItemBirthSourceMember } from './AuthorityItemBirths'
import AuthorityContainerBirths, {
  assertAuthorityContainerBirths,
  type OriginalContainerBirthSourceMember,
} from './AuthorityContainerBirths'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  assertAuthorityBloodRestoreBindings,
  readAuthorityBloodReferenceMember,
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import {
  assertAuthorityProjectileRestoreBindings,
  readAuthorityProjectileReferenceMember,
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'
import { findAiDoorPath } from './AiDoorPath'
import { hasTileLineOfSight } from '../../shared/ai/LineOfSight'
import type { PartySnapshot, PartyMemberState } from './PartyMembership'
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
} from './OriginalFollowerPolicy'
export type { OriginalFollowerOrder } from './OriginalFollowerPolicy'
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
} from '../../shared/ai/OriginalLocomotion'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PrepareAuthoritySpatialMoves,
} from './AuthoritySpatialOperations'
import {
  PROFILE_KEYS,
  activityAdmission,
  activityAdmissions,
  activityCapturers,
  bloodRegistries,
  checkContainerSourceService,
  checkItemSourceService,
  clone,
  containerRegistries,
  definitionKey,
  distance,
  followerDialogueInterruptions,
  followerRotations,
  generatedRegistries,
  invalid,
  itemRegistries,
  key,
  planningCheck,
  planningEach,
  planningGet,
  planningLive,
  planningMapGet,
  planningOffsets,
  projectileRegistries,
  releasePlanningOffsets,
  sorted,
  trees,
  type Agent,
  type AiCombatActions,
  type AiRestoreMetadata,
  type AuthorityAiPlanningOffsets,
  type AuthorityAiSnapshot,
  type AuthorityAiWorldSnapshot,
  type Brain,
  type CompanionOrderKind,
  type DynamicFollower,
  type DynamicFollowerBinding,
  type DynamicFollowerDefinition,
  type FollowerTransferRequest,
  type ManagedNpcPlacement,
  type OriginalFollowerDialogueInterruption,
  type OriginalFollowerServices,
  type PlacementMap,
  type PlacementSector,
  type PlanningOffsets,
  type PreparedFollowerTransferBatch,
  type PreparedOriginalFollowerRotation,
  type PreparedWorldAiRestore,
  type Profile,
  type ReviewedBloodAiRegistry,
  type ReviewedContainerAiRegistry,
  type ReviewedGeneratedAiRegistry,
  type ReviewedItemAiRegistry,
  type ReviewedProjectileAiRegistry,
  type WorldAiView,
} from './ai/support'
import {
  _m_capturePlanningOffsets as _capturePlanningOffsetsImpl,
  _m_captureActivity as _captureActivityImpl,
  _m_sense as _senseImpl,
  _m_profileBound as _profileBoundImpl,
  _m_companionCandidates as _companionCandidatesImpl,
  _m_issueOrder as _issueOrderImpl,
  _m_companion as _companionImpl,
  _m_originalNear as _originalNearImpl,
  _m_prepareOriginalGoal as _prepareOriginalGoalImpl,
  _m_readOriginalFollowerRuntime as _readOriginalFollowerRuntimeImpl,
  _m_prepareOriginalFollowerRuntimeRequest as _prepareOriginalFollowerRuntimeRequestImpl,
  _m_prepareOriginalFollowerDialogueInterruption as _prepareOriginalFollowerDialogueInterruptionImpl,
  _m_prepareOriginalFollowerRotation as _prepareOriginalFollowerRotationImpl,
  _m_initialOriginalState as _initialOriginalStateImpl,
  _m_recordMovement as _recordMovementImpl,
  _m_commitBrain as _commitBrainImpl,
  _m_originalChildPath as _originalChildPathImpl,
  _m_originalMove as _originalMoveImpl,
  _m_followersFromParty as _followersFromPartyImpl,
  _m_prepareFollowers as _prepareFollowersImpl,
  _m_bindingTransaction as _bindingTransactionImpl,
  _m_prepareFollowerTransfer as _prepareFollowerTransferImpl,
  _m_facts as _factsImpl,
  _m_blocked as _blockedImpl,
  _m_followStep as _followStepImpl,
  _m_investigationStep as _investigationStepImpl,
  _m_placement as _placementImpl,
} from './ai/methods-1'
import {
  _m_tick as _tickImpl,
  _m_cancel as _cancelImpl,
  _m_snapshots as _snapshotsImpl,
  _m_diagnostics as _diagnosticsImpl,
  _m_restoreCandidate as _restoreCandidateImpl,
  _m_prepareRestore as _prepareRestoreImpl,
  _m_validatePerception as _validatePerceptionImpl,
  _m_validateOrder as _validateOrderImpl,
} from './ai/methods-2'
export {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
  readAuthorityAiOriginalFollowMainGoal,
  readOriginalFollowerDialogueInterruption,
  reviewBloodAiRegistry,
  reviewContainerAiRegistry,
  reviewGeneratedAiRegistry,
  reviewItemAiRegistry,
  reviewProjectileAiRegistry,
  type AiCombatActions,
  type AiRestoreMetadata,
  type AuthorityAiActivity,
  type AuthorityAiActivityReading,
  type AuthorityAiPlanningOffsets,
  type AuthorityAiSnapshot,
  type AuthorityAiWorldSnapshot,
  type CompanionCandidate,
  type CompanionOrder,
  type CompanionOrderKind,
  type DynamicFollowerBinding,
  type DynamicFollowerDefinition,
  type FollowerTransferRequest,
  type FollowerTransferResult,
  type ManagedNpcPlacement,
  type OriginalFollowerDialogueInterruption,
  type OriginalFollowerServices,
  type PreparedAiRestore,
  type PreparedFollowerBindings,
  type PreparedFollowerTransfer,
  type PreparedFollowerTransferBatch,
  type PreparedOriginalFollowerAiRequest,
  type PreparedOriginalFollowerRotation,
  type PreparedWorldAiRestore,
  type ReviewedBloodAiRegistry,
  type ReviewedContainerAiRegistry,
  type ReviewedGeneratedAiRegistry,
  type ReviewedItemAiRegistry,
  type ReviewedProjectileAiRegistry,
} from './ai/support'

export default class AuthorityAi {
  _p_followerRuntime: AuthorityOriginalFollowerAi | null = null
  _p_doorActionActor: AuthorityEntity | null = null
  _p_planningMap: AuthorityMap | null = null
  _p_planningCaps = new Set<object>()
  agents = new Map<string, Agent>()
  clockMs = 0
  disposed = false
  revision = 0
  readonly dynamicCatalog = new Map<string, DynamicFollower>()
  dynamicBindings = new Map<string, DynamicFollowerBinding>()
  readonly leaders: ReadonlyMap<string, AuthorityEntity>
  readonly reviewedBindings: ReadonlyMap<string, string>
  readonly movementPlans = new WeakMap<Brain, AuthoritySpatialMove[]>()
  readonly retainedSpatialFailures = new WeakMap<object, Brain>()
  constructor(
    readonly map: AuthorityMap,
    rules: unknown,
    leaders: ReadonlyMap<string, AuthorityEntity> = new Map(),
    readonly isOpaque?: (x: number, y: number) => boolean,
    readonly navigation?: AiDoorNavigation,
    reviewedBindings: ReadonlyMap<string, string> = new Map(),
    readonly combat?: AiCombatActions,
    dynamicFollowers: readonly DynamicFollowerDefinition[] = [],
    readonly originalFollowerServices?: OriginalFollowerServices,
    readonly onTileArrival?: (entity: AuthorityEntity, location: readonly [number, number]) => boolean,
    readonly prepareMovement?: PrepareAuthoritySpatialMoves,
  ) {
    this.leaders = new Map(leaders)
    this.reviewedBindings = new Map(reviewedBindings)
    for (const [objectId, profileId] of this.reviewedBindings)
      if (typeof objectId !== 'string' || !objectId.length || typeof profileId !== 'string' || !profileId.length)
        invalid('reviewed profile binding')
    const objects = new Map(
      authorityEntities(map)
        .filter(entity => entity.sourcePath)
        .map(entity => [entity.sourcePath, entity]),
    )
    if (!Array.isArray(dynamicFollowers) || dynamicFollowers.length > 65536) invalid('dynamic follower catalog')
    for (const raw of dynamicFollowers) {
      const original = raw?.policy === 'original-follow-v1'
      if (
        !exactKeys(raw, [
          'objectId',
          'policy',
          'home',
          'label',
          original ? 'locomotion' : 'followDistance',
          'commandRange',
          'stepGameMs',
          'thinkGameMs',
          'switchMargin',
          'minCommitGameMs',
        ]) ||
        typeof raw.objectId !== 'string' ||
        !raw.objectId.length ||
        raw.objectId.length > 1024 ||
        this.dynamicCatalog.has(raw.objectId) ||
        typeof raw.policy !== 'string' ||
        !['engine-hybrid-follow-v1', 'original-follow-v1'].includes(raw.policy) ||
        !validPosition(raw.home) ||
        typeof raw.label !== 'string' ||
        !raw.label.trim() ||
        raw.label.length > 80 ||
        /[\x00-\x1f\x7f]/.test(raw.label) ||
        (original
          ? !originalFollowerServices || typeof originalFollowerServices.nearProbe !== 'function'
          : !integer((raw as { followDistance: number }).followDistance) ||
            (raw as { followDistance: number }).followDistance < 1 ||
            (raw as { followDistance: number }).followDistance > 3) ||
        !integer(raw.commandRange) ||
        raw.commandRange < 1 ||
        raw.commandRange > 32 ||
        ![raw.stepGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(
          value => integer(value) && value >= 0 && value <= 600000,
        ) ||
        (raw.stepGameMs as number) < 80 ||
        (raw.stepGameMs as number) % 8 !== 0 ||
        (raw.thinkGameMs as number) < 80 ||
        typeof raw.switchMargin !== 'number' ||
        !Number.isFinite(raw.switchMargin) ||
        raw.switchMargin < 0 ||
        raw.switchMargin > 1
      )
        invalid('dynamic follower definition')
      const entity = objects.get(raw.objectId)
      if (
        !entity ||
        entity.base.type !== 'Npc' ||
        !entity.npc ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        !samePosition(position(entity), raw.home)
      )
        invalid('dynamic follower source identity/home')
      const definition = Object.freeze({
        ...raw,
        ...(original
          ? { locomotion: validateOriginalLocomotionProfile((raw as { locomotion: unknown }).locomotion) }
          : {}),
        home: Object.freeze([...raw.home]) as unknown as Position,
      }) as DynamicFollowerDefinition
      this.dynamicCatalog.set(raw.objectId, { definition, entity, homeMap: entity.map })
    }
    if (rules === null) {
      if (
        this.reviewedBindings.size ||
        [...objects.values()].some(entity => entity.map === map && entity.npc?.aiProfile)
      )
        invalid('NPC opts into an absent profile catalog')
      rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: [] }
    }
    if (
      !exactKeys(rules, ['format', 'version', 'profiles']) ||
      rules.format !== 'openarcanum-ai-profiles' ||
      rules.version !== 1 ||
      !Array.isArray(rules.profiles) ||
      rules.profiles.length > 128
    )
      invalid('profile catalog')
    const ids = new Set<string>()
    for (const raw of rules.profiles) {
      const declaredObject =
        raw && typeof raw === 'object' && typeof raw.objectId === 'string' ? objects.get(raw.objectId) : null
      // The catalog is world-wide; each service owns only its map's NPCs.
      if (declaredObject && declaredObject.map !== map && sameAuthorityWorld(map, declaredObject.map)) continue
      const profileKeys = [
        ...PROFILE_KEYS,
        ...['companion', 'perception', 'combat', 'waypointArrivalRadius', 'initialWaypointIndex'].filter(
          field => raw && typeof raw === 'object' && Object.hasOwn(raw, field),
        ),
      ]
      if (
        !exactKeys(raw, profileKeys) ||
        typeof raw.id !== 'string' ||
        !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(raw.id) ||
        ids.has(raw.id) ||
        typeof raw.objectId !== 'string' ||
        this.agents.has(raw.objectId) ||
        !validPosition(raw.home) ||
        !Array.isArray(raw.waypoints) ||
        raw.waypoints.length < 1 ||
        raw.waypoints.length > 64 ||
        !raw.waypoints.every(validPosition) ||
        ![raw.stepGameMs, raw.waypointWaitGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(
          value => integer(value) && value >= 0 && value <= 600000,
        ) ||
        (raw.stepGameMs as number) % 8 !== 0 ||
        (raw.stepGameMs as number) < 80 ||
        (raw.thinkGameMs as number) < 80 ||
        !integer(raw.leash) ||
        raw.leash < 1 ||
        raw.leash > 32 ||
        typeof raw.switchMargin !== 'number' ||
        !Number.isFinite(raw.switchMargin) ||
        raw.switchMargin < 0 ||
        raw.switchMargin > 1
      )
        invalid('profile definition')
      const profile = clone(raw) as unknown as Profile,
        entity = objects.get(profile.objectId)
      if (
        (Object.hasOwn(raw, 'waypointArrivalRadius') &&
          (!integer(profile.waypointArrivalRadius) ||
            profile.waypointArrivalRadius < 0 ||
            profile.waypointArrivalRadius > 3)) ||
        (Object.hasOwn(raw, 'initialWaypointIndex') &&
          (!integer(profile.initialWaypointIndex) ||
            profile.initialWaypointIndex < 0 ||
            profile.initialWaypointIndex >= profile.waypoints.length))
      )
        invalid('waypoint arrival or initial index')
      if (Object.hasOwn(raw, 'companion')) {
        const companion = raw.companion
        if (
          !exactKeys(companion, ['ownerId', 'label', 'followDistance', 'commandRange']) ||
          typeof companion.ownerId !== 'string' ||
          !companion.ownerId.length ||
          companion.ownerId.length > 256 ||
          typeof companion.label !== 'string' ||
          !companion.label.trim() ||
          companion.label.length > 80 ||
          /[\x00-\x1f\x7f]/.test(companion.label) ||
          !integer(companion.followDistance) ||
          companion.followDistance < 1 ||
          companion.followDistance > 3 ||
          !integer(companion.commandRange) ||
          companion.commandRange < 1 ||
          companion.commandRange > 32 ||
          !this.registeredLeader(companion.ownerId)
        )
          invalid('companion definition')
      }
      if (Object.hasOwn(raw, 'perception')) {
        const perception = raw.perception
        if (
          !exactKeys(perception, ['targetIds', 'range', 'senseGameMs', 'lastSeenGameMs', 'investigateWaitGameMs']) ||
          !Array.isArray(perception.targetIds) ||
          perception.targetIds.length < 1 ||
          perception.targetIds.length > 8 ||
          perception.targetIds.some(
            id => typeof id !== 'string' || !id.length || id.length > 128 || !this.registeredLeader(id),
          ) ||
          new Set(perception.targetIds).size !== perception.targetIds.length ||
          !integer(perception.range) ||
          perception.range < 1 ||
          perception.range > 16 ||
          !integer(perception.senseGameMs) ||
          perception.senseGameMs < 80 ||
          perception.senseGameMs > 60000 ||
          !integer(perception.lastSeenGameMs) ||
          perception.lastSeenGameMs < 80 ||
          perception.lastSeenGameMs > 600000 ||
          !integer(perception.investigateWaitGameMs) ||
          perception.investigateWaitGameMs < 0 ||
          perception.investigateWaitGameMs > 600000 ||
          typeof isOpaque !== 'function'
        )
          invalid('perception definition or opacity provider')
      }
      if (Object.hasOwn(raw, 'combat')) {
        const policy = raw.combat
        const options = ['retreatAtHealthPercent', 'retaliateForGameMs'].filter(key => Object.hasOwn(policy ?? {}, key))
        if (
          !exactKeys(policy, ['targetId', ...options]) ||
          typeof policy.targetId !== 'string' ||
          !profile.perception?.targetIds.includes(policy.targetId) ||
          !this.combat?.available(profile.objectId)
        )
          invalid('combat capability or target')
        if (options.includes('retreatAtHealthPercent')) {
          const threshold = profile.combat?.retreatAtHealthPercent
          if (!integer(threshold) || threshold < 1 || threshold > 99 || typeof this.combat.healthPercent !== 'function')
            invalid('combat retreat threshold or health provider')
        }
        if (options.includes('retaliateForGameMs')) {
          const duration = profile.combat?.retaliateForGameMs
          if (
            !integer(duration) ||
            duration < 80 ||
            duration > 600000 ||
            typeof this.combat.lastHostileHitAtMs !== 'function'
          ) {
            invalid('combat retaliation duration or hostile impact provider')
          }
        }
      }
      if (
        !entity ||
        entity.map !== map ||
        entity.base.type !== 'Npc' ||
        !this.profileBound(entity, profile) ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        distance(position(entity), profile.home) > 32
      )
        invalid('profile object')
      for (const [index, target] of [profile.home, ...profile.waypoints].entries()) {
        const tile = map.getTile(...target)
        if (
          !this.inBounds(target) ||
          !tile?.type ||
          (tile.blocked && (index === 0 || !profile.waypointArrivalRadius)) ||
          distance(target, profile.home) > profile.leash
        )
          invalid('profile destination')
      }
      ids.add(profile.id)
      this.agents.set(profile.objectId, {
        entity,
        profile,
        trees: trees(profile),
        evaluations: [],
        interruption: null,
        brain: {
          id: profile.objectId,
          location: position(entity),
          waypointIndex: profile.initialWaypointIndex ?? 0,
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          nextThinkMs: 0,
          blockedUntilMs: 0,
          fault: null,
          order: { kind: 'patrol' },
          followSearchOffset: 0,
          lastSeen: null,
          visible: false,
          nextSenseMs: 0,
          consumedGeneration: 0,
          sightingGeneration: 0,
        },
      })
    }
    for (const [objectId, dynamic] of this.dynamicCatalog) {
      if (dynamic.entity.map !== map) continue
      this.dynamicBindings.set(objectId, Object.freeze({ objectId, leaderId: null, state: 'unaffiliated' }))
      if (!this.agents.has(objectId)) {
        if (dynamic.entity.npc?.aiProfile !== undefined) invalid('dynamic follower conflicts with unbound source AI')
        const definition = dynamic.definition,
          profile: Profile = {
            id: 'engine:dynamic-follower',
            objectId,
            home: [...definition.home],
            waypoints: [[...definition.home]],
            stepGameMs: definition.stepGameMs,
            waypointWaitGameMs: 0,
            thinkGameMs: definition.thinkGameMs,
            leash: 1,
            switchMargin: definition.switchMargin,
            minCommitGameMs: definition.minCommitGameMs,
          }
        this.agents.set(objectId, {
          entity: dynamic.entity,
          profile,
          trees: trees(profile),
          evaluations: [],
          interruption: null,
          brain: {
            id: objectId,
            location: position(dynamic.entity),
            waypointIndex: 0,
            selection: null,
            memory: createTreeMemory(),
            movement: null,
            pendingDoor: null,
            nextThinkMs: 0,
            blockedUntilMs: 0,
            fault: null,
            order: { kind: 'patrol' },
            followSearchOffset: 0,
            lastSeen: null,
            visible: false,
            nextSenseMs: 0,
            consumedGeneration: 0,
            sightingGeneration: 0,
            ...(definition.policy === 'original-follow-v1'
              ? { originalFollow: this.initialOriginalState(dynamic.entity) }
              : {}),
          },
        })
      }
      if (dynamic.definition.policy === 'original-follow-v1') this.originalSpread(this.agents.get(objectId)!)
      if (
        dynamic.definition.policy === 'original-follow-v1' &&
        this.agents.get(objectId)!.profile.id !== 'engine:dynamic-follower'
      )
        invalid('original follower conflicts with an authored profile')
    }
    for (const entity of objects.values())
      if (entity.map === map && entity.npc?.aiProfile && !this.agents.has(entity.sourcePath))
        invalid('unbound profile object')
    for (const [id, profileId] of this.reviewedBindings)
      if (this.agents.get(id)?.profile.id !== profileId) invalid('unbound reviewed profile')
    this.agents = new Map([...this.agents].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    const admissions = new WeakMap<AuthorityEntity, () => void>(),
      manager = map.entityManager as unknown
    if (manager instanceof Manager)
      for (const actor of new Set(
        [...this.agents.values()]
          .map(agent => agent.entity)
          .concat([...this.dynamicCatalog.values()].map(row => row.entity)),
      )) {
        admissions.set(actor, activityAdmission(manager, actor))
      }
    activityAdmissions.set(this, admissions)
    const owner = new WeakRef(this),
      capture = AuthorityAi.prototype.captureActivity
    activityCapturers.set(this, actor => {
      const live = owner.deref()
      if (!live) invalid('AI activity owner expired')
      return capture.call(live, actor)
    })
    this._p_planningMap = map
  }

  /** Read the accepted offset/art data paths without dispatching either live
   * method or any getter/provider. Server's genuine retained-map capsule is
   * still required to authenticate this owner and actual service absence. */
  capturePlanningOffsets(expectedMap: AuthorityMap, actors: readonly WeakRef<AuthorityEntity>[]) {
    return _capturePlanningOffsetsImpl(this, expectedMap, actors)
  }
  assertPlanningOffsets(cap: AuthorityAiPlanningOffsets, expectedMap: AuthorityMap): void {
    const state = planningGet.call(planningOffsets, cap) as PlanningOffsets | undefined
    planningCheck(
      state &&
        planningLive(state.owner) === this &&
        planningLive(state.map) === expectedMap &&
        this._p_planningMap === expectedMap,
      'foreign or expired AI offset image',
    )
    planningRawAssert(state.raw)
  }
  _p_releasePlanningOffsets(): void {
    planningEach.call(this._p_planningCaps, (cap: object) => releasePlanningOffsets(cap as AuthorityAiPlanningOffsets))
  }
  captureActivity(actor: AuthorityEntity) {
    return _captureActivityImpl(this, actor)
  }
  inBounds(value: Position) {
    return value[0] >= 0 && value[1] >= 0 && value[0] < this.map.width * 64 && value[1] < this.map.height * 64
  }
  registeredLeader(id: string): AuthorityEntity | null {
    const leader = this.leaders.get(id)
    return leader &&
      this.map.entityManager.entities.get(id) === leader &&
      leader.id === id &&
      leader.base.type === 'Pc' &&
      sameAuthorityWorld(this.map, leader.map)
      ? leader
      : null
  }
  availableLeader(agent: Agent): AuthorityEntity | null {
    const companion = this.companion(agent),
      leader = companion && this.registeredLeader(companion.ownerId)
    return leader &&
      leader.map === this.map &&
      !leader.base.flags.hasAny(['Inventory', 'Destroyed']) &&
      !(leader.scriptOff ?? leader.base.flags.has('Off'))
      ? leader
      : null
  }
  perceptionTarget(agent: Agent, id: string): AuthorityEntity | null {
    const target = agent.profile.perception?.targetIds.includes(id) && this.registeredLeader(id)
    return target &&
      target.map === this.map &&
      !target.base.flags.hasAny(['Inventory', 'Destroyed']) &&
      !(target.scriptOff ?? target.base.flags.has('Off')) &&
      (!agent.profile.combat || this.combat?.available(id))
      ? target
      : null
  }
  sense(agent: Agent, brain: Brain, nowMs: number) {
    return _senseImpl(this, agent, brain, nowMs)
  }
  profileBound(entity: AuthorityEntity, profile: Profile) {
    return _profileBoundImpl(this, entity, profile)
  }
  registeredAgent(agent: Agent): boolean {
    const entity = agent.entity
    return (
      !this.disposed &&
      this.map.entityManager.entities.get(entity.id) === entity &&
      entity.sourcePath === agent.brain.id &&
      entity.map === this.map &&
      entity.base.type === 'Npc' &&
      this.profileBound(entity, agent.profile)
    )
  }
  unavailableReason(agent: Agent): string | null {
    if (agent.brain.fault !== null) return 'The companion AI is halted'
    if (
      !this.registeredAgent(agent) ||
      agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))
    )
      return 'The companion is unavailable'
    if (!this.availableLeader(agent)) return 'The companion leader is unavailable'
    return null
  }
  companionCandidates(actorId: string) {
    return _companionCandidatesImpl(this, actorId)
  }
  /** The server validates role, fresh state, command range and script/dialogue gates first. */
  issueOrder(objectId: string, actorId: string, kind: CompanionOrderKind) {
    return _issueOrderImpl(this, objectId, actorId, kind)
  }
  companion(agent: Agent, bindings = this.dynamicBindings) {
    return _companionImpl(this, agent, bindings)
  }
  original(agent: Agent): boolean {
    return this.dynamicCatalog.get(agent.brain.id)?.definition.policy === 'original-follow-v1'
  }
  originalSpread(agent: Agent): boolean {
    const flags = (agent.entity.npc as { flags?: { has(flag: string): boolean } } | undefined)?.flags
    if (!flags || typeof flags.has !== 'function') invalid('original follower requires source NPC flags')
    return flags.has('AiSpreadOut')
  }
  snapshotVersion(): 4 | 5 | 6 | 7 {
    if (this._p_followerRuntime) return 7
    return [...this.dynamicCatalog.values()].some(row => row.definition.policy === 'original-follow-v1')
      ? 6
      : this.dynamicCatalog.size
        ? 5
        : 4
  }
  originalNear(agent: Agent, brain: Brain, leader: AuthorityEntity, canRun: (id: string) => boolean) {
    return _originalNearImpl(this, agent, brain, leader, canRun)
  }
  prepareOriginalGoal(agent: Agent, brain: Brain, nowMs: number, canRun: (id: string) => boolean) {
    return _prepareOriginalGoalImpl(this, agent, brain, nowMs, canRun)
  }
  /** The world follower runtime owns acquisition cadence. Animation and its
   * accepted child continue on normal ticks; no source goal is fabricated by
   * a timer or a snapshot reader. One genuine runtime may bind each service. */
  bindOriginalFollowerRuntime(owner: AuthorityOriginalFollowerAi): void {
    const { assertAuthorityOriginalFollowerAiBinding } =
      require('./AuthorityOriginalFollowerAi') as typeof import('./AuthorityOriginalFollowerAi')
    if (!this._p_planningMap || this._p_followerRuntime) invalid('follower runtime is already bound or disposed')
    assertAuthorityOriginalFollowerAiBinding(owner, this, this._p_planningMap)
    this._p_followerRuntime = owner
  }
  unbindOriginalFollowerRuntime(owner: AuthorityOriginalFollowerAi): void {
    if (this._p_followerRuntime !== owner) invalid('foreign follower runtime teardown')
    this._p_followerRuntime = null
  }
  readOriginalFollowerRuntime(owner: AuthorityOriginalFollowerAi, id: string) {
    return _readOriginalFollowerRuntimeImpl(this, owner, id)
  }
  /** Native4346A0 acquisition only. No Near probe, portal callback, frame or
   * movement occurs in this ScriptDraft. Its caller queries the real candidate
   * main goal after this request, and commits it with loyalty/timer effects. */
  prepareOriginalFollowerRuntimeRequest(owner: AuthorityOriginalFollowerAi, id: string, clockMs: number) {
    return _prepareOriginalFollowerRuntimeRequestImpl(this, owner, id, clockMs)
  }
  /** A draft-owned cleanup candidate for the actual accepted Follow task.
   * Preparation cannot mutate the live brain, portal or physical placement. */
  prepareOriginalFollowerDialogueInterruption(owner: AuthorityOriginalFollowerAi, id: string) {
    return _prepareOriginalFollowerDialogueInterruptionImpl(this, owner, id)
  }
  /** The genuine follower/native-turn adapter changes only the accepted idle
   * facing. The existing brain remains the single public pose/word source.
   * No movement, binding, clock, original Visual or position is replaced. */
  prepareOriginalFollowerRotation(owner: AuthorityOriginalFollowerAi, id: string, beforeWord: number, afterWord: number, interruption?: OriginalFollowerDialogueInterruption) {
    return _prepareOriginalFollowerRotationImpl(this, owner, id, beforeWord, afterWord, interruption)
  }
  initialOriginalState(entity: AuthorityEntity) {
    return _initialOriginalStateImpl(this, entity)
  }
  originalProfile(agent: Agent): OriginalLocomotionProfile {
    const definition = this.dynamicCatalog.get(agent.brain.id)?.definition
    if (!definition || definition.policy !== 'original-follow-v1') invalid('original follower locomotion catalog')
    return definition.locomotion
  }
  cancelOriginal(value: OriginalFollowerState, resetPose = false): OriginalFollowerState {
    return {
      ...cancelOriginalFollowerState(value),
      locomotion:
        resetPose || value.locomotion!.mode !== null
          ? finishOriginalLocomotion(value.locomotion!)
          : stopOriginalLocomotion(value.locomotion!),
    }
  }
  brainOffset(actor: AuthorityEntity, brain: Brain): readonly [number, number] {
    // Older owned AI adapters have no physical offset field. Their existing
    // modern zero policy is plan data only; an admitted source journal must
    // authenticate the real offset before applying any operation.
    return brain.originalFollow?.locomotion?.screenOffset ?? [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0]
  }
  recordMovement(actor: AuthorityEntity, brain: Brain, location: readonly [number, number], offset: readonly [number, number], reason: AuthoritySpatialMove['reason']) {
    return _recordMovementImpl(this, actor, brain, location, offset, reason)
  }
  finishOriginal(agent: Agent, brain: Brain): void {
    this.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
    brain.originalFollow!.locomotion = finishOriginalLocomotion(brain.originalFollow!.locomotion!)
  }
  cancelOriginalBrain(agent: Agent, brain: Brain, resetPose = false): void {
    if (resetPose || brain.originalFollow!.locomotion!.mode !== null)
      this.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
    brain.originalFollow = this.cancelOriginal(brain.originalFollow!, resetPose)
  }
  movementOperations(brains: Iterable<Brain>): readonly AuthoritySpatialMove[] {
    return Object.freeze([...brains].flatMap(brain => this.movementPlans.get(brain) ?? []))
  }
  /** Physical state and the source-offset reader become current before the
   * prepared link journal applies. Undo the journal while those same values
   * remain installed, then rewind the brain and occupancy. */
  commitBrain(agent: Agent, before: Brain, brain: Brain, placement?: Transaction) {
    return _commitBrainImpl(this, agent, before, brain, placement)
  }
  /** Only the next accepted native frame owns a crossing reservation. An ART
   * cycle average or a center-to-center segment would reserve the wrong tile. */
  originalCrossings(agent: Agent, brain: Brain): readonly { from: Position; to: Position }[] {
    const state = brain.originalFollow?.locomotion
    if (!state?.mode || state.segmentTarget === null) return []
    return advanceOriginalLocomotionFrame(
      state,
      brain.location,
      Math.max(this.clockMs, state.dueGameMs!),
      this.originalProfile(agent),
    ).transitions.map(row => ({ from: [...row.from] as Position, to: [...row.to] as Position }))
  }
  originalChildPath(agent: Agent, brain: Brain, leader: Position, reservations: ReadonlySet<string>) {
    return _originalChildPathImpl(this, agent, brain, leader, reservations)
  }
  originalMove(agent: Agent, brain: Brain, nowMs: number, reservations: ReadonlySet<string>, clockAdvanced: boolean, canRun: (id: string) => boolean, onDoorAction: () => void) {
    return _originalMoveImpl(this, agent, brain, nowMs, reservations, clockAdvanced, canRun, onDoorAction)
  }
  /** Pending navigation DATA precedes this synchronous action. Dialogue may
   * cancel the former; it cannot borrow an already executing Unlock/Use call. */
  _p_openDoor(actor: AuthorityEntity, target: AiDoorTarget): Outcome<{ opened: boolean }> {
    const previous = this._p_doorActionActor
    this._p_doorActionActor = actor
    try {
      return this.navigation!.ensureOpen(actor, target)
    } finally {
      this._p_doorActionActor = previous
    }
  }
  followerRows(bindings = this.dynamicBindings): readonly DynamicFollowerBinding[] {
    return Object.freeze(
      [...bindings.values()]
        .sort((a, b) => (a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0))
        .map(row => Object.freeze({ ...row })),
    )
  }
  followersFromParty(party: PartySnapshot, objectIds: Iterable<string> = this.dynamicBindings.keys()) {
    return _followersFromPartyImpl(this, party, objectIds)
  }
  /** PartyMembership has already validated the world candidate. This capability
   * additionally checks exact local source registrations/reciprocal membership.
   * It stages no placement, spawn, warp or original-home changes. */
  prepareFollowers(partyCandidate: PartySnapshot) {
    return _prepareFollowersImpl(this, partyCandidate)
  }
  bindingTransaction(bindings: Map<string, DynamicFollowerBinding>, brains: ReadonlyMap<string, Brain>) {
    return _bindingTransactionImpl(this, bindings, brains)
  }
  /** One-row compatibility wrapper; the batch owns all service revisions. */
  prepareFollowerTransfer(objectId: string, target: AuthorityAi, destination: Position, partyCandidate: PartySnapshot, clockMs: number) {
    return _prepareFollowerTransferImpl(this, objectId, target, destination, partyCandidate, clockMs)
  }
  /** Registry migration only. The world host must first commit the safe,
   * same-instance placement participant. This supports same-map relocation;
   * complete formation, party restore and client replication remain host work. */
  static prepareFollowerTransfers(
    requests: readonly FollowerTransferRequest[],
    partyCandidate: PartySnapshot,
    clockMs: number,
  ): PreparedFollowerTransferBatch {
    if (!Array.isArray(requests) || requests.length < 1 || requests.length > 65536 || !integer(clockMs) || clockMs < 0)
      invalid('follower transfer batch')
    const rows = requests
      .map(raw => {
        if (
          !exactKeys(raw, ['source', 'target', 'objectId', 'destination']) ||
          !(raw.source instanceof AuthorityAi) ||
          !(raw.target instanceof AuthorityAi) ||
          typeof raw.objectId !== 'string' ||
          !raw.objectId.length ||
          !validPosition(raw.destination)
        )
          invalid('follower transfer request')
        return {
          source: raw.source,
          target: raw.target,
          objectId: raw.objectId,
          destination: [...raw.destination] as Position,
        }
      })
      .sort((a, b) => (a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0))
    if (new Set(rows.map(row => row.objectId)).size !== rows.length) invalid('duplicate follower transfer identity')
    const services = [...new Set(rows.flatMap(row => [row.source, row.target]))],
      worldMap = rows[0]!.source.map
    const mapServices = new Map<AuthorityMap, AuthorityAi>()
    for (const service of services) {
      if (
        service.disposed ||
        !sameAuthorityWorld(worldMap, service.map) ||
        clockMs < service.clockMs ||
        clockMs > service.clockMs + 600000 ||
        !Number.isSafeInteger(service.revision + 2) ||
        (mapServices.has(service.map) && mapServices.get(service.map) !== service)
      )
        invalid('follower transfer world/services/clock')
      mapServices.set(service.map, service)
    }
    const states = services.map(service => ({
      service,
      revision: service.revision,
      clock: service.clockMs,
      agents: service.agents,
      bindings: service.dynamicBindings,
      catalog: service.dynamicCatalog,
      manager: service.map.entityManager,
      entities: service.map.entityManager.entities,
      world: service.map.authorityWorld,
      candidateAgents: new Map(service.agents),
      candidateBindings: new Map(service.dynamicBindings),
    }))
    const stateByService = new Map(states.map(state => [state.service, state]))
    const sector = (map: AuthorityMap, point: Position): PlacementSector | null => {
      const method = (map as PlacementMap).getSectorFromLocation
      if (method === undefined) return null
      if (typeof method !== 'function') invalid('follower transfer sector registry')
      const result = method.call(map, new Location(point))
      if (!result || !(result.entities instanceof Map)) invalid('follower transfer unloaded sector')
      return result
    }
    const plans = rows.map(row => {
      const { source, target, objectId, destination } = row,
        agent = source.agents.get(objectId)
      const dynamic = source.dynamicCatalog.get(objectId),
        targetDynamic = target.dynamicCatalog.get(objectId)
      if (
        !agent ||
        !dynamic ||
        !targetDynamic ||
        dynamic.entity !== targetDynamic.entity ||
        dynamic.homeMap !== targetDynamic.homeMap ||
        definitionKey(dynamic.definition) !== definitionKey(targetDynamic.definition) ||
        !source.registeredAgent(agent) ||
        dynamic.entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
        (source !== target && (target.agents.has(objectId) || target.dynamicBindings.has(objectId))) ||
        source.dynamicBindings.get(objectId)?.state !== 'following' ||
        agent.profile.id !== 'engine:dynamic-follower' ||
        !target.inBounds(destination)
      )
        invalid('follower transfer source/destination/policy')
      const binding = target.followersFromParty(partyCandidate, [objectId]).get(objectId)!
      if (binding.state !== 'following' || binding.leaderId !== source.dynamicBindings.get(objectId)!.leaderId)
        invalid('follower transfer party candidate')
      const entity = dynamic.entity,
        origin = position(entity),
        sourceTile = source.map.getTile(...origin),
        targetTile = target.map.getTile(...destination)
      if (
        !sourceTile?.type ||
        !targetTile ||
        (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity
      )
        invalid('follower transfer source occupancy')
      const sourceSector = sector(source.map, origin),
        targetSector = sector(target.map, destination)
      if (
        !!sourceSector !== !!targetSector ||
        (sourceSector && sourceSector.entities.get(entity.id) !== entity) ||
        (targetSector && targetSector !== sourceSector && targetSector.entities.has(entity.id))
      )
        invalid('follower transfer sector membership')
      const leader = target.registeredLeader(binding.leaderId!)
      if (!leader || source.registeredLeader(binding.leaderId!) !== leader) invalid('follower transfer leader identity')
      return {
        ...row,
        agent,
        originalAgent: agent,
        dynamic,
        targetDynamic,
        binding,
        entity,
        origin,
        sourceTile,
        targetTile,
        sourceSector,
        targetSector,
        leader,
        entityId: entity.id,
        base: entity.base,
        npc: entity.npc,
        critter: entity.critter,
        baseFlags: entity.base.flags,
        npcFlags: (entity.npc as { flags?: unknown } | undefined)?.flags,
        critterFlags: (entity.critter as { flags?: unknown } | undefined)?.flags,
        prototype: entity.base.prototype,
      }
    })
    const destinations = new Map<AuthorityMap, Set<string>>(),
      moving = new Set(plans.map(plan => plan.entity))
    const blocked = (map: AuthorityMap, point: Position): boolean => {
      const tile = map.getTile(...point)
      if (!tile?.type || tile.blocked) return true
      for (const type of ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container']) {
        const bucket = tile[type]
        if (bucket === undefined) continue
        if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket))
          invalid('follower transfer occupancy bucket')
        for (const entity of Object.values(bucket)) {
          if (moving.has(entity)) continue
          if (!entity?.base?.flags) invalid('follower transfer obstacle identity')
          if (
            (entity.scriptOff ?? entity.base.flags.has('Off')) ||
            entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
            entity.combatLife === 'dead'
          )
            continue
          if (entity.base.type === 'Portal' && typeof entity.portalOpen === 'boolean') {
            if (!entity.portalOpen) return true
            continue
          }
          if (!entity.base.flags.has('NoBlock')) return true
        }
      }
      return false
    }
    const reserved = (service: AuthorityAi, point: Position) =>
      [...service.agents.values()].some(
        agent => !moving.has(agent.entity) && !!agent.brain.movement && samePosition(agent.brain.movement.to, point),
      )
    for (const plan of plans) {
      const { source, target, objectId, destination, agent, binding } = plan
      if (!destinations.has(target.map)) destinations.set(target.map, new Set())
      if (destinations.get(target.map)!.has(key(destination))) invalid('duplicate follower transfer destination')
      destinations.get(target.map)!.add(key(destination))
      if (blocked(target.map, destination) || reserved(target, destination))
        invalid('follower transfer blocked destination')
      const state = stateByService.get(source)!
      state.candidateAgents.delete(objectId)
      state.candidateBindings.delete(objectId)
      const brain: Brain = {
        ...clone(agent.brain),
        location: [...destination],
        selection: null,
        memory: createTreeMemory(),
        movement: null,
        pendingDoor: null,
        nextThinkMs: clockMs,
        blockedUntilMs: 0,
        followSearchOffset: 0,
      }
      if (brain.originalFollow) target.cancelOriginalBrain(agent, brain, true)
      plan.agent = {
        ...agent,
        brain,
        evaluations: [],
        interruption: source === target ? 'world-relocation' : 'world-transfer',
      }
    }
    for (const plan of plans) {
      const state = stateByService.get(plan.target)!
      if (state.candidateAgents.has(plan.objectId) || state.candidateBindings.has(plan.objectId))
        invalid('follower transfer candidate ownership')
      state.candidateAgents.set(plan.objectId, plan.agent)
      state.candidateBindings.set(plan.objectId, plan.binding)
    }
    for (const state of states) {
      state.candidateAgents = new Map([...state.candidateAgents].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      state.candidateBindings = new Map([...state.candidateBindings].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    }
    const values: Parameters<typeof prepareOwnWrites>[0] = []
    for (const state of states)
      values.push(
        [state.service, 'agents', state.candidateAgents],
        [state.service, 'dynamicBindings', state.candidateBindings],
        [state.service, 'revision', state.revision + 1],
      )
    const writes = prepareOwnWrites(values)
    const identityValid = (plan: (typeof plans)[number]) => {
      const { entity } = plan
      return (
        entity.id === plan.entityId &&
        entity.sourcePath === plan.objectId &&
        entity.base === plan.base &&
        entity.base.type === 'Npc' &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory']) &&
        entity.base.prototype === plan.prototype &&
        entity.npc === plan.npc &&
        entity.critter === plan.critter &&
        entity.base.flags === plan.baseFlags &&
        (entity.npc as { flags?: unknown } | undefined)?.flags === plan.npcFlags &&
        (entity.critter as { flags?: unknown } | undefined)?.flags === plan.critterFlags &&
        plan.source.map.entityManager.entities.get(plan.entityId) === entity &&
        plan.target.registeredLeader(plan.binding.leaderId!) === plan.leader &&
        plan.source.agents.get(plan.objectId) === plan.originalAgent &&
        plan.target.profileBound(entity, plan.originalAgent.profile) &&
        plan.source.dynamicCatalog.get(plan.objectId) === plan.dynamic &&
        plan.target.dynamicCatalog.get(plan.objectId) === plan.targetDynamic
      )
    }
    const transfers = Object.freeze(
      plans.map(plan =>
        Object.freeze({
          objectId: plan.objectId,
          entityId: plan.entityId,
          sourceHome: Object.freeze([...plan.dynamic.definition.home]) as unknown as Readonly<Position>,
          sourceLocation: Object.freeze([...plan.origin]) as unknown as Readonly<Position>,
          destination: Object.freeze([...plan.destination]) as unknown as Readonly<Position>,
        }),
      ),
    )
    let applied = false
    return Object.freeze({
      transfers,
      movementOperations: Object.freeze(plans.flatMap(plan => plan.target.movementPlans.get(plan.agent.brain) ?? [])),
      apply: () => {
        if (
          applied ||
          states.some(
            state =>
              state.service.disposed ||
              state.service.revision !== state.revision ||
              state.service.clockMs !== state.clock ||
              state.service.agents !== state.agents ||
              state.service.dynamicBindings !== state.bindings ||
              state.service.dynamicCatalog !== state.catalog ||
              state.service.map.entityManager !== state.manager ||
              state.service.map.entityManager.entities !== state.entities ||
              state.service.map.authorityWorld !== state.world,
          )
        )
          invalid('stale prepared follower transfer batch')
        for (const plan of plans) {
          const { entity, target, destination, sourceTile, targetTile, sourceSector, targetSector } = plan
          if (
            !identityValid(plan) ||
            entity.map !== target.map ||
            !target.inBounds(destination) ||
            !samePosition(position(entity), destination) ||
            plan.source.map.getTile(...plan.origin) !== sourceTile ||
            target.map.getTile(...destination) !== targetTile ||
            (targetTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== entity ||
            blocked(target.map, destination) ||
            reserved(target, destination) ||
            (sourceTile !== targetTile &&
              (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== undefined) ||
            sector(target.map, destination) !== targetSector ||
            sector(plan.source.map, plan.origin) !== sourceSector ||
            (targetSector && targetSector.entities.get(plan.entityId) !== entity) ||
            (sourceSector && sourceSector !== targetSector && sourceSector.entities.has(plan.entityId))
          )
            invalid('stale or unplaced follower transfer batch')
        }
        // Preflight every service again before any registry or revision changes.
        prepareOwnWrites(values)
        writes.apply()
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (
          states.some(
            state =>
              state.service.disposed ||
              state.service.revision !== state.revision + 1 ||
              state.service.clockMs !== state.clock ||
              state.service.agents !== state.candidateAgents ||
              state.service.dynamicBindings !== state.candidateBindings,
          )
        )
          invalid('superseded follower transfer batch rollback')
        prepareOwnWrites(values)
        writes.rollback()
        for (const state of states) state.service.revision = state.revision + 2
        applied = false
      },
    })
  }
  facts(agent: Agent, brain: Brain, now: number) {
    return _factsImpl(this, agent, brain, now)
  }
  target(agent: Agent, brain: Brain): Position {
    return brain.selection?.intentId === 'return-to-post'
      ? agent.profile.home
      : brain.selection?.intentId === 'fight' && brain.lastSeen
        ? brain.lastSeen.position
        : brain.selection?.intentId === 'investigate' && brain.lastSeen
          ? brain.lastSeen.position
          : brain.selection?.intentId === 'patrol'
            ? agent.profile.waypoints[brain.waypointIndex]
            : brain.location
  }
  isReserved(target: Position, exceptId?: string, exceptIds?: ReadonlySet<string>): boolean {
    return [...this.agents.values()].some(
      agent =>
        agent.entity.sourcePath !== exceptId &&
        !exceptIds?.has(agent.entity.sourcePath) &&
        (agent.brain.movement
          ? samePosition(agent.brain.movement.to, target)
          : this.originalCrossings(agent, agent.brain).some(edge => samePosition(edge.to, target))),
    )
  }
  blocked(target: Position, origin: Position, id: string, playerReserved: ReadonlySet<string>) {
    return _blockedImpl(this, target, origin, id, playerReserved)
  }
  patrolArrived(agent: Agent, brain: Pick<Brain, 'waypointIndex' | 'location'>, at = brain.location): boolean {
    const target = agent.profile.waypoints[brain.waypointIndex]
    return (
      Math.max(Math.abs(at[0] - target[0]), Math.abs(at[1] - target[1])) <= (agent.profile.waypointArrivalRadius ?? 0)
    )
  }
  route(agent: Agent, origin: Position, target: Position, arrivalRadius = 0): Position[] {
    const withinLeash =
      arrivalRadius > 0
        ? (x: number, y: number) => distance([x, y], agent.profile.home) <= agent.profile.leash
        : undefined
    if (this.navigation) return this.navigation.findPath(agent.entity, origin, target, true, arrivalRadius, withinLeash)
    if (arrivalRadius > 0) return findAiDoorPath(this.map, origin, target, () => false, arrivalRadius, withinLeash)
    return this.map.pathFind.findPath(new Location(origin), new Location(target)).map(point => [point.x, point.y])
  }
  /** Reservations remain hard collision even when the host permits a closed
   * portal to appear in a plan. Opening never permits diagonal corner cutting. */
  planningBlocked(agent: Agent, brain: Brain, target: Position, playerReserved: ReadonlySet<string>): boolean {
    if (!this.blocked(target, brain.location, brain.id, playerReserved)) return false
    return (
      !this.navigation ||
      distance(target, brain.location) !== 1 ||
      !this.inBounds(target) ||
      this.isReserved(target, brain.id) ||
      playerReserved.has(key(target)) ||
      !this.navigation.canPlan(agent.entity, ...target)
    )
  }
  /** Spacing goals are transient. Stable intent identity is the leader ID, never its moving coordinates. */
  followStep(agent: Agent, brain: Brain, leader: Position, playerReserved: ReadonlySet<string>) {
    return _followStepImpl(this, agent, brain, leader, playerReserved)
  }
  /** Investigation navigates only to an observed point. Occupied points may be
   * inspected from a cardinal neighbor; no current hidden target pose is queried. */
  investigationStep(agent: Agent, brain: Brain, remembered: Position, playerReserved: ReadonlySet<string>) {
    return _investigationStepImpl(this, agent, brain, remembered, playerReserved)
  }
  /** Occupancy, sector membership and location writes commit together. The
   * headless authority has no renderer sector callbacks or legacy AI systems. */
  placement(states: ReadonlyMap<string, Position>) {
    return _placementImpl(this, states)
  }
  tick(nowMs: number, canRun: (id: string) => boolean, playerReserved: Position | null, playerRoute: readonly Position[] = []) {
    return _tickImpl(this, nowMs, canRun, playerReserved, playerRoute)
  }
  /** An interaction can stop its target immediately without ticking unrelated
   * NPCs or advancing time while serving a private dialogue read. */
  cancel(objectId: string | undefined, reason: string) {
    return _cancelImpl(this, objectId, reason)
  }
  /** Original tile-list sorting reads the accepted native offset, not the
   * immutable imported spawn offset. Never expose the mutable saved array. */
  originalScreenOffset(objectId: string): Position | null {
    const offset = this.agents.get(objectId)?.brain.originalFollow?.locomotion?.screenOffset
    return offset ? [...offset] : null
  }
  /** Read-only original art identity for the same accepted hybrid pose. No
   * loader Visual, current-word storage or Native animation owner is changed. */
  originalCurrentAid(objectId: string): number | null {
    const agent = planningMapGet.call(this.agents, objectId) as Agent | undefined,
      state = agent?.brain.originalFollow?.locomotion,
      definition = (planningMapGet.call(this.dynamicCatalog, objectId) as DynamicFollower | undefined)?.definition
    return state && definition?.policy === 'original-follow-v1'
      ? originalLocomotionCurrentAid(state, this.clockMs, definition.locomotion!)
      : null
  }
  snapshots() {
    return _snapshotsImpl(this)
  }
  diagnostics() {
    return _diagnosticsImpl(this)
  }
  snapshot(): AuthorityAiSnapshot {
    return {
      version: this.snapshotVersion(),
      clockMs: this.clockMs,
      brains: [...this.agents.values()].map(agent => clone(agent.brain)),
      ...(this.dynamicCatalog.size ? { dynamicFollowers: this.followerRows() } : {}),
      ...(this._p_followerRuntime ? { followerTimers: this._p_followerRuntime.snapshotForMap(this, this.map) } : {}),
    }
  }
  /** A world-wide catalog has one live owner per object, including dismissed or
   * waiting migrants. Authored agents remain local to their original service. */
  static worldView(services: ReadonlyMap<string, AuthorityAi>): WorldAiView {
    if (!(services instanceof Map) || services.size < 1 || services.size > 64) invalid('world AI services')
    const rows = [...sorted(services)].map(([mapId, service]) => ({ mapId, service }))
    const first = rows[0]!.service
    if (!(first instanceof AuthorityAi)) invalid('world AI service identity')
    const world = first.map.authorityWorld,
      manager = first.map.entityManager
    const maps = new Set<AuthorityMap>(),
      instances = new Set<AuthorityAi>()
    const dynamic = first.dynamicCatalog,
      agents = new Map<string, { service: AuthorityAi; agent: Agent }>()
    if (world ? !(world.maps instanceof Map) || world.maps.size !== rows.length : rows.length !== 1)
      invalid('world AI map coverage')
    for (const { mapId, service } of rows) {
      if (
        typeof mapId !== 'string' ||
        !mapId.length ||
        mapId.length > 1024 ||
        !(service instanceof AuthorityAi) ||
        service.disposed ||
        service.map.id !== mapId ||
        service.map.authorityWorld !== world ||
        service.map.entityManager !== manager ||
        maps.has(service.map) ||
        instances.has(service) ||
        (world && world.maps.get(mapId) !== service.map) ||
        !integer(service.clockMs) ||
        service.clockMs < 0 ||
        !integer(service.revision) ||
        service.revision < 0 ||
        service.dynamicCatalog.size !== dynamic.size
      )
        invalid('world AI map/service registry')
      maps.add(service.map)
      instances.add(service)
      for (const [id, expected] of dynamic) {
        const current = service.dynamicCatalog.get(id)
        if (
          !current ||
          current.entity !== expected.entity ||
          current.homeMap !== expected.homeMap ||
          definitionKey(current.definition) !== definitionKey(expected.definition)
        )
          invalid('world AI dynamic catalog mismatch')
      }
      for (const [id, agent] of service.agents) {
        const entity = agent.entity,
          point = position(entity),
          tile = service.map.getTile(...point)
        if (
          agents.has(id) ||
          id !== agent.brain.id ||
          id !== agent.profile.objectId ||
          !service.registeredAgent(agent) ||
          !validPosition(point) ||
          !samePosition(point, agent.brain.location) ||
          !service.inBounds(point) ||
          !tile?.type ||
          (tile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity
        )
          invalid('world AI agent partition/placement')
        const lookup = (service.map as PlacementMap).getSectorFromLocation
        if (lookup !== undefined) {
          if (typeof lookup !== 'function') invalid('world AI sector lookup')
          const sector = lookup.call(service.map, new Location(point))
          if (!sector || !(sector.entities instanceof Map) || sector.entities.get(entity.id) !== entity)
            invalid('world AI sector membership')
        }
        const binding = service.dynamicBindings.get(id)
        if (service.dynamicCatalog.has(id)) {
          if (
            !binding ||
            !exactKeys(binding, ['objectId', 'leaderId', 'state']) ||
            binding.objectId !== id ||
            !['unaffiliated', 'following', 'waiting'].includes(binding.state) ||
            (binding.state === 'unaffiliated'
              ? binding.leaderId !== null || agent.brain.order.kind !== 'patrol'
              : typeof binding.leaderId !== 'string' ||
                !service.registeredLeader(binding.leaderId) ||
                agent.brain.order.kind !== (binding.state === 'following' ? 'follow' : 'wait') ||
                (agent.brain.order as { leaderId?: string }).leaderId !== binding.leaderId)
          )
            invalid('world AI local dynamic membership')
        } else if (binding) invalid('world AI unexpected dynamic membership')
        agents.set(id, { service, agent })
      }
      if ([...service.dynamicBindings.keys()].some(id => !service.agents.has(id) || !service.dynamicCatalog.has(id)))
        invalid('world AI orphaned dynamic membership')
    }
    if (agents.size > 65536 || [...dynamic].some(([id, row]) => agents.get(id)?.agent.entity !== row.entity))
      invalid('world AI incomplete dynamic partition')
    return { rows, agents: sorted(agents), dynamic: sorted(dynamic) }
  }
  static snapshotWorld(services: ReadonlyMap<string, AuthorityAi>): AuthorityAiWorldSnapshot {
    const view = AuthorityAi.worldView(services)
    return { version: 2, maps: view.rows.map(({ mapId, service }) => ({ mapId, state: service.snapshot() })) }
  }
  static managedNpcPlacements(services: ReadonlyMap<string, AuthorityAi>): readonly ManagedNpcPlacement[] {
    const view = AuthorityAi.worldView(services)
    return Object.freeze(
      [...view.dynamic.keys()].map(id => {
        const { service, agent } = view.agents.get(id)!
        return Object.freeze({
          id,
          mapId: service.map.id!,
          location: Object.freeze([...agent.brain.location]) as unknown as Position,
        })
      }),
    )
  }
  /** Validate the complete saved partition before placement or live service
   * mutation. The host owns candidate collision and common PC/NPC placement. */
  static prepareWorldRestore(
    services: ReadonlyMap<string, AuthorityAi>,
    value: unknown,
    clockMs: number,
    partyCandidate?: PartySnapshot,
    registeredGold?: ReadonlyMap<string, AuthorityEntity>,
    generatedRegistry?: ReviewedGeneratedAiRegistry,
    itemRegistry?: ReviewedItemAiRegistry,
    containerRegistry?: ReviewedContainerAiRegistry,
    projectileRegistry?: ReviewedProjectileAiRegistry,
    bloodRegistry?: ReviewedBloodAiRegistry,
  ): PreparedWorldAiRestore {
    const view = AuthorityAi.worldView(services)
    if (
      !exactKeys(value, ['version', 'maps']) ||
      value.version !== 2 ||
      !Array.isArray(value.maps) ||
      value.maps.length !== view.rows.length ||
      !integer(clockMs) ||
      clockMs < 0
    )
      invalid('world AI checkpoint envelope')
    const states = new Map<string, unknown>()
    for (const row of value.maps) {
      if (
        !exactKeys(row, ['mapId', 'state']) ||
        typeof row.mapId !== 'string' ||
        !services.has(row.mapId) ||
        states.has(row.mapId)
      )
        invalid('world AI checkpoint map')
      states.set(row.mapId, clone(row.state))
    }
    return AuthorityAi.prepareWorldCandidate(
      services,
      view,
      states,
      partyCandidate,
      new Map(view.rows.map(({ mapId }) => [mapId, clockMs])),
      false,
      new Map(),
      registeredGold,
      generatedRegistry,
      itemRegistry,
      containerRegistry,
      projectileRegistry,
      bloodRegistry,
    )
  }
  /** A shared script draft can JO/WA/LV and teleport in the same transaction.
   * Rebind the final world partition once; preserve idle maps' clocks and every
   * untouched task. Relocation requires following in the final party candidate. */
  static prepareWorldFollowers(
    services: ReadonlyMap<string, AuthorityAi>,
    partyCandidate: PartySnapshot,
    clockMs: number,
    relocations: readonly ManagedNpcPlacement[] = [],
    orders: readonly OriginalFollowerOrder[] = [],
    rotations: readonly PreparedOriginalFollowerRotation[] = [],
    interruptions: readonly OriginalFollowerDialogueInterruption[] = [],
  ): PreparedWorldAiRestore {
    const view = AuthorityAi.worldView(services)
    const cleanups = new Map<string, NonNullable<ReturnType<typeof followerDialogueInterruptions.get>>>()
    if (!Array.isArray(interruptions) || activityTypes.isProxy(interruptions) || interruptions.length > 65536)
      invalid('follower dialogue cleanup batch')
    for (let i = 0; i < interruptions.length; i++) {
      const field = Object.getOwnPropertyDescriptor(interruptions, String(i)),
        row = field && Object.hasOwn(field, 'value') ? followerDialogueInterruptions.get(field.value) : undefined
      if (!row || cleanups.has(row.id) || view.agents.get(row.id)?.service !== row.service)
        invalid('genuine unique follower dialogue cleanup required')
      row.assertCurrent()
      cleanups.set(row.id, row)
    }
    const facing = new Map<string, NonNullable<ReturnType<typeof followerRotations.get>>>()
    if (!Array.isArray(rotations) || activityTypes.isProxy(rotations) || rotations.length > 65536)
      invalid('compound follower rotation batch')
    for (let i = 0; i < rotations.length; i++) {
      const field = Object.getOwnPropertyDescriptor(rotations, String(i)),
        row = field && Object.hasOwn(field, 'value') ? followerRotations.get(field.value) : undefined
      if (!row || facing.has(row.id) || view.agents.get(row.id)?.service !== row.service)
        invalid('genuine unique world follower rotation required')
      row.assertCurrent()
      facing.set(row.id, row)
    }
    if (
      !integer(clockMs) ||
      clockMs < 0 ||
      !Array.isArray(relocations) ||
      relocations.length > 65536 ||
      view.rows.some(({ service }) => clockMs < service.clockMs || clockMs > service.clockMs + 600000)
    )
      invalid('world follower transition clock/relocations')
    if (!Array.isArray(orders) || orders.length > 65536) invalid('original follower order batch')
    const sourceOrders = new Map<string, OriginalFollowerOrder[]>()
    for (const raw of orders) {
      if (
        !exactKeys(raw, ['id', 'kind', 'leaderId']) ||
        typeof raw.id !== 'string' ||
        !view.agents.has(raw.id) ||
        view.dynamic.get(raw.id)?.definition.policy !== 'original-follow-v1' ||
        raw.kind !== 'spread-out' ||
        (raw.leaderId !== null &&
          (typeof raw.leaderId !== 'string' || !raw.leaderId.length || raw.leaderId.length > 1024))
      )
        invalid('original follower order')
      if (!sourceOrders.has(raw.id)) sourceOrders.set(raw.id, [])
      sourceOrders.get(raw.id)!.push(Object.freeze({ id: raw.id, kind: 'spread-out', leaderId: raw.leaderId }))
    }
    const moves = new Map<string, ManagedNpcPlacement>()
    for (const raw of relocations) {
      if (
        !exactKeys(raw, ['id', 'mapId', 'location']) ||
        typeof raw.id !== 'string' ||
        !view.dynamic.has(raw.id) ||
        moves.has(raw.id) ||
        typeof raw.mapId !== 'string' ||
        !services.has(raw.mapId) ||
        !validPosition(raw.location)
      )
        invalid('world follower relocation')
      const source = view.agents.get(raw.id)!,
        target = services.get(raw.mapId)!
      if (
        source.agent.profile.id !== 'engine:dynamic-follower' ||
        !target.inBounds(raw.location) ||
        !target.map.getTile(...raw.location)?.type
      )
        invalid('world follower relocation policy/geometry')
      moves.set(
        raw.id,
        Object.freeze({
          id: raw.id,
          mapId: raw.mapId,
          location: Object.freeze([...raw.location]) as unknown as Position,
        }),
      )
    }
    const states = new Map<string, AuthorityAiSnapshot>(),
      seeds = new Map<string, Agent>(),
      movementOperations: AuthoritySpatialMove[] = []
    for (const { mapId, service } of view.rows)
      states.set(mapId, {
        version: service.snapshotVersion(),
        clockMs: service.clockMs,
        brains: [],
        ...(service.dynamicCatalog.size ? { dynamicFollowers: [] } : {}),
        ...(service._p_followerRuntime
          ? { followerTimers: service._p_followerRuntime.snapshotForMap(service, service.map) }
          : {}),
      })
    for (const [id, { service, agent }] of view.agents) {
      const move = moves.get(id),
        target = move ? services.get(move.mapId)! : service
      const binding = view.dynamic.has(id) ? target.followersFromParty(partyCandidate, [id]).get(id)! : undefined
      if (move && binding?.state !== 'following')
        invalid('world follower relocation requires final following membership')
      const previous = service.dynamicBindings.get(id),
        changed = !!binding && (binding.state !== previous?.state || binding.leaderId !== previous?.leaderId)
      const cleanup = cleanups.get(id)
      let candidate = cleanup
        ? { ...agent, brain: clone(cleanup.after), evaluations: [], interruption: 'conversation' }
        : agent
      if (changed || move) {
        const brain: Brain = {
          ...clone(candidate.brain),
          location: move ? [...move.location] : [...candidate.brain.location],
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          nextThinkMs: clockMs,
          blockedUntilMs: 0,
          followSearchOffset: 0,
          order:
            binding!.state === 'unaffiliated'
              ? { kind: 'patrol' }
              : { kind: binding!.state === 'following' ? 'follow' : 'wait', leaderId: binding!.leaderId! },
        }
        if (brain.originalFollow) target.cancelOriginalBrain(agent, brain, !!move)
        candidate = { ...agent, brain, evaluations: [], interruption: move ? 'world-transfer' : 'party-transition' }
      }
      for (const order of sourceOrders.get(id) ?? []) {
        if (candidate === agent) candidate = { ...agent, brain: clone(agent.brain) }
        const source = candidate.brain.originalFollow!
        if (!Number.isSafeInteger(source.nextRequestId + 1)) invalid('original follower request overflow')
        const requestId = source.nextRequestId++
        if (move || binding?.state !== 'following') {
          target.cancelOriginalBrain(candidate, candidate.brain, !!move)
          candidate.brain.originalFollow!.lastOutcome = 'cancelled'
          continue
        }
        const leader = order.leaderId ? target.registeredLeader(order.leaderId) : null
        const unavailable =
          candidate.brain.fault !== null ||
          candidate.entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) ||
          (candidate.entity.scriptOff ?? candidate.entity.base.flags.has('Off')) ||
          target.combat?.busy(id)
        if (!leader || binding.leaderId !== order.leaderId || unavailable) {
          source.lastOutcome = 'schedule-failed'
          continue
        }
        if (
          originalFollowerReusesSpread(
            source,
            originalFollowerDistance(candidate.brain.location, position(leader)),
            order.leaderId,
          )
        ) {
          source.lastOutcome = 'reused'
          continue
        }
        source.pending = {
          requestId,
          leaderId: order.leaderId,
          eligibleAtMs: clockMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS,
        }
        source.active = null
        source.lastOutcome = 'queued'
        source.locomotion = stopOriginalLocomotion(source.locomotion!)
        candidate.brain.selection = null
        candidate.brain.memory = createTreeMemory()
        candidate.brain.movement = null
        candidate.brain.pendingDoor = null
        candidate.brain.nextThinkMs = clockMs
        candidate.brain.blockedUntilMs = 0
        candidate.evaluations = []
        candidate.interruption = 'original-spread-request'
      }
      const rotation = facing.get(id)
      if (rotation) {
        // Fold the actual native setter into the final Party brain, rather
        // than applying a stale second brain replacement after Party commits.
        const source = candidate.brain.originalFollow,
          locomotion = source?.locomotion
        if (
          move ||
          sourceOrders.has(id) ||
          !locomotion ||
          source.active ||
          source.pending ||
          locomotion.mode !== null ||
          candidate.brain.movement ||
          candidate.brain.pendingDoor ||
          candidate.brain.fault ||
          originalLocomotionCurrentAid(
            (cleanup?.after ?? agent.brain).originalFollow!.locomotion!,
            service.clockMs,
            service.originalProfile(agent),
          ) !== rotation.beforeWord
        )
          invalid('compound follower rotation requires an unchanged idle pose')
        if (candidate === agent) candidate = { ...agent, brain: clone(agent.brain) }
        candidate.brain.originalFollow!.locomotion = {
          ...locomotion,
          direction: ((rotation.afterWord >>> 11) & 7) as OriginalDirection,
        }
      }
      seeds.set(id, candidate)
      if (candidate !== agent) movementOperations.push(...(target.movementPlans.get(candidate.brain) ?? []))
      const state = states.get(target.map.id!)!
      state.brains.push(candidate.brain)
      if (binding) (state.dynamicFollowers as DynamicFollowerBinding[]).push(binding)
    }
    const prepared = AuthorityAi.prepareWorldCandidate(
      services,
      view,
      states,
      partyCandidate,
      new Map(view.rows.map(({ mapId, service }) => [mapId, service.clockMs])),
      true,
      seeds,
    )
    return Object.freeze({ ...prepared, movementOperations: Object.freeze(movementOperations) })
  }
  static prepareWorldCandidate(
    services: ReadonlyMap<string, AuthorityAi>,
    view: WorldAiView,
    states: ReadonlyMap<string, unknown>,
    partyCandidate: PartySnapshot | undefined,
    clocks: ReadonlyMap<string, number>,
    preserve: boolean,
    seeds: ReadonlyMap<string, Agent> = new Map(),
    registeredGold?: ReadonlyMap<string, AuthorityEntity>,
    generatedRegistry?: ReviewedGeneratedAiRegistry,
    itemRegistry?: ReviewedItemAiRegistry,
    containerRegistry?: ReviewedContainerAiRegistry,
    projectileRegistry?: ReviewedProjectileAiRegistry,
    bloodRegistry?: ReviewedBloodAiRegistry,
  ): PreparedWorldAiRestore {
    const registryManager = view.rows[0].service.map.entityManager,
      originalRegistry = registryManager.entities
    const generated = generatedRegistry && generatedRegistries.get(generatedRegistry),
      items = itemRegistry && itemRegistries.get(itemRegistry),
      containers = containerRegistry && containerRegistries.get(containerRegistry),
      projectiles = projectileRegistry && projectileRegistries.get(projectileRegistry),
      bloods = bloodRegistry && bloodRegistries.get(bloodRegistry)
    if (
      generatedRegistry &&
      (!generated ||
        generatedRegistry.entityRegistry !== generated.registry ||
        (registeredGold && registeredGold !== (generated.registry as unknown)))
    )
      invalid('unreviewed or mismatched generated registry capability')
    if (
      itemRegistry &&
      (!items ||
        itemRegistry.entityRegistry !== items.registry ||
        (registeredGold && registeredGold !== (items.registry as unknown)) ||
        (generated && generated.registry !== items.registry))
    )
      invalid('unreviewed or mismatched item registry capability')
    if (
      containerRegistry &&
      (!containers ||
        containerRegistry.entityRegistry !== containers.registry ||
        (registeredGold && registeredGold !== (containers.registry as unknown)) ||
        (generated && generated.registry !== containers.registry) ||
        (items && items.registry !== containers.registry))
    )
      invalid('unreviewed or mismatched Container registry capability')
    if (
      projectileRegistry &&
      (!projectiles ||
        projectileRegistry.entityRegistry !== projectiles.registry ||
        projectiles.manager !== registryManager ||
        (registeredGold && registeredGold !== (projectiles.registry as unknown)) ||
        (generated && generated.registry !== projectiles.registry) ||
        (items && items.registry !== projectiles.registry) ||
        (containers && containers.registry !== projectiles.registry))
    )
      invalid('unreviewed or mismatched projectile registry capability')
    if (
      bloodRegistry &&
      (!bloods ||
        bloodRegistry.entityRegistry !== bloods.registry ||
        bloods.manager !== registryManager ||
        (registeredGold && registeredGold !== (bloods.registry as unknown)) ||
        (generated && generated.registry !== bloods.registry) ||
        (items && items.registry !== bloods.registry) ||
        (containers && containers.registry !== bloods.registry) ||
        (projectiles && projectiles.registry !== bloods.registry))
    )
      invalid('unreviewed or mismatched blood registry capability')
    const pendingRegistry =
      ((generated?.registry ??
        items?.registry ??
        containers?.registry ??
        projectiles?.registry ??
        bloods?.registry) as unknown as ReadonlyMap<string, AuthorityEntity> | undefined) ?? registeredGold
    const original = [...originalRegistry],
      next = pendingRegistry ? [...pendingRegistry] : original,
      reviewedIds = new Set([
        ...(generated?.members.map(row => row.id) ?? []),
        ...(items?.members.map(row => row.id) ?? []),
        ...(containers?.members.map(row => row.id) ?? []),
        ...(projectiles?.members.map(row => row.id) ?? []),
        ...(bloods?.members.map(row => row.id) ?? []),
      ])
    const checkRegistry = () => {
      if (!pendingRegistry) return
      if (
        (!(pendingRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(pendingRegistry) === null) ||
        next.length < original.length ||
        originalRegistry.size !== original.length ||
        [...originalRegistry].some(
          ([id, entity], index) => original[index]?.[0] !== id || original[index]?.[1] !== entity,
        ) ||
        pendingRegistry.size !== next.length ||
        [...pendingRegistry].some(([id, entity], index) => next[index]?.[0] !== id || next[index]?.[1] !== entity) ||
        original.some(([id, entity], index) => next[index]?.[0] !== id || next[index]?.[1] !== entity) ||
        next
          .slice(original.length)
          .some(
            ([id, entity]) =>
              originalRegistry.has(id) ||
              !entity ||
              !entity.base ||
              !entity.map ||
              entity.id !== id ||
              entity.sourcePath !== id ||
              !sameAuthorityWorld(view.rows[0].service.map, entity.map) ||
              (!reviewedIds.has(id) && (entity.base.type !== 'Gold' || entity.base.prototype !== 9076)),
          )
      )
        invalid(
          generated
            ? 'world AI pending generated registry'
            : containers
              ? 'world AI pending Container registry'
              : 'world AI pending Gold registry',
        )
      if (generated) {
        if (
          next.length !== generated.entries.length ||
          next.some(
            ([id, entity], index) =>
              generated.entries[index]?.[0] !== id || generated.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('generated capability registry changed')
        for (const member of generated.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('generated registry member changed')
        for (const row of generated.graphs)
          if (
            row.graph.objects.length !== row.objects.length ||
            row.graph.objects.some((entity, index) => entity !== row.objects[index])
          )
            invalid('generated registry graph changed')
      }
      if (items) {
        if (
          next.length !== items.entries.length ||
          next.some(
            ([id, entity], index) =>
              items.entries[index]?.[0] !== id || items.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('item capability registry changed')
        for (const member of items.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('item registry member changed')
      }
      if (containers) {
        if (
          next.length !== containers.entries.length ||
          next.some(
            ([id, entity], index) =>
              containers.entries[index]?.[0] !== id || containers.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('Container capability registry changed')
        for (const member of containers.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('Container registry member changed')
      }
      if (projectiles) {
        if (
          next.length !== projectiles.entries.length ||
          next.some(
            ([id, entity], index) =>
              projectiles.entries[index]?.[0] !== id || projectiles.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('projectile capability registry changed')
        for (const member of projectiles.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('projectile registry member changed')
      }
      if (bloods) {
        if (
          next.length !== bloods.entries.length ||
          next.some(
            ([id, entity], index) =>
              bloods.entries[index]?.[0] !== id || bloods.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('blood capability registry changed')
        for (const member of bloods.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('blood registry member changed')
      }
    }
    const checkGenerated = () => {
      checkRegistry()
      for (const row of generated?.graphs ?? []) {
        const result: unknown = row.lineage(generated!.registry)
        if (result !== undefined) {
          if (
            result &&
            (typeof result === 'object' || typeof result === 'function') &&
            typeof (result as { then?: unknown }).then === 'function'
          )
            void Promise.resolve(result).catch(() => {})
          invalid('generated lineage validation must complete synchronously')
        }
      }
      if (items) {
        checkItemSourceService(items.service)
        items.service.assertSourceRegistry(items.universe, items.registry)
        for (const member of items.members) member.source.assertCurrent()
        checkItemSourceService(items.service)
        items.service.assertSourceRegistry(items.universe, items.registry)
      }
      if (containers) {
        checkContainerSourceService(containers.service, containers.ownership)
        containers.service.assertSourceRegistry(containers.universe, containers.registry)
        for (const member of containers.members) member.source.assertCurrent()
        checkContainerSourceService(containers.service, containers.ownership)
        containers.service.assertSourceRegistry(containers.universe, containers.registry)
      }
      if (projectiles) {
        assertAuthorityProjectileRestoreBindings(
          projectiles.owner,
          projectiles.restore,
          projectiles.manager,
          projectiles.registry,
        )
        for (const member of projectiles.members) member.source.assertCurrent()
        assertAuthorityProjectileRestoreBindings(
          projectiles.owner,
          projectiles.restore,
          projectiles.manager,
          projectiles.registry,
        )
      }
      if (bloods) {
        assertAuthorityBloodRestoreBindings(bloods.owner, bloods.restore, bloods.manager, bloods.registry)
        for (const member of bloods.members) member.source.assertCurrent()
        assertAuthorityBloodRestoreBindings(bloods.owner, bloods.restore, bloods.manager, bloods.registry)
      }
      checkRegistry()
    }
    checkGenerated()
    const assigned = new Set<string>(),
      byMap = new Map<string, AiRestoreMetadata>()
    const plans = view.rows.map(({ mapId, service }) => {
      const state = states.get(mapId)
      if (!state || typeof state !== 'object' || !Array.isArray((state as AuthorityAiSnapshot).brains))
        invalid('world AI checkpoint state')
      const owned = new Map<string, Agent>()
      for (const raw of (state as AuthorityAiSnapshot).brains) {
        if (!raw || typeof raw.id !== 'string' || assigned.has(raw.id) || !view.agents.has(raw.id))
          invalid('world AI checkpoint brain partition')
        const source = view.agents.get(raw.id)!
        if (
          source.service !== service &&
          (!view.dynamic.has(raw.id) || source.agent.profile.id !== 'engine:dynamic-follower')
        )
          invalid('world AI authored brain migration')
        if (!service.profileBound(source.agent.entity, source.agent.profile))
          invalid('world AI candidate profile binding')
        assigned.add(raw.id)
        owned.set(raw.id, seeds.get(raw.id) ?? source.agent)
      }
      const validated = service.restoreCandidate(
        state,
        clocks.get(mapId)!,
        partyCandidate,
        owned,
        [...owned.keys()].filter(id => view.dynamic.has(id)),
        false,
      )
      let candidateAgents = sorted(
        [...validated.candidates].map(([id, brain]) => {
          const seed = owned.get(id)!,
            original = view.agents.get(id)!.agent
          return [
            id,
            preserve && seed === original
              ? original
              : { ...seed, brain, evaluations: [], interruption: preserve ? seed.interruption : 'checkpoint-restore' },
          ] as const
        }),
      )
      let candidateBindings = sorted(validated.bindings)
      if (
        preserve &&
        candidateAgents.size === service.agents.size &&
        [...candidateAgents].every(([id, agent]) => service.agents.get(id) === agent)
      )
        candidateAgents = service.agents
      if (
        preserve &&
        JSON.stringify(service.followerRows(candidateBindings)) === JSON.stringify(service.followerRows())
      )
        candidateBindings = service.dynamicBindings
      const metadata: AiRestoreMetadata = Object.freeze({
        positions: new Map(
          [...sorted(validated.positions)].map(([id, point]) => [id, Object.freeze([...point]) as unknown as Position]),
        ),
        screenOffsets: new Map(
          [...validated.candidates].map(([id, brain]) => [
            id,
            Object.freeze([...service.brainOffset(owned.get(id)!.entity, brain)]) as readonly [number, number],
          ]),
        ),
        originalPoses: new Map(
          [...validated.candidates]
            .filter(([, brain]) => brain.originalFollow)
            .map(([id, brain]) => [
              id,
              Object.freeze({
                currentAid: originalLocomotionCurrentAid(
                  brain.originalFollow!.locomotion!,
                  clocks.get(mapId)!,
                  service.originalProfile(owned.get(id)!),
                ),
                mainGoal: !!(brain.originalFollow!.active || brain.originalFollow!.pending),
              }),
            ]),
        ),
        reservations: Object.freeze(
          validated.reservations.map(point => Object.freeze([...point]) as unknown as Position),
        ),
        segments: Object.freeze(
          [...validated.candidates.values()].flatMap(brain => {
            const steps = brain.movement ? [brain.movement] : service.originalCrossings(owned.get(brain.id)!, brain)
            return steps.map(edge =>
              Object.freeze({
                id: brain.id,
                from: Object.freeze([...edge.from]) as unknown as Position,
                to: Object.freeze([...edge.to]) as unknown as Position,
              }),
            )
          }),
        ),
        pendingDoors: Object.freeze(
          [...validated.candidates.values()].flatMap(brain =>
            brain.pendingDoor
              ? [
                  Object.freeze({
                    id: brain.pendingDoor.id,
                    location: Object.freeze([...brain.pendingDoor.location]) as unknown as Position,
                    actorId: brain.id,
                  }),
                ]
              : [],
          ),
        ),
      })
      byMap.set(mapId, metadata)
      const changed =
        candidateAgents !== service.agents ||
        candidateBindings !== service.dynamicBindings ||
        clocks.get(mapId) !== service.clockMs
      if (!Number.isSafeInteger(service.revision + 2)) invalid('world AI revision overflow')
      return {
        mapId,
        service,
        agents: service.agents,
        bindings: service.dynamicBindings,
        revision: service.revision,
        clock: service.clockMs,
        candidateAgents,
        candidateBindings,
        candidateClock: clocks.get(mapId)!,
        changed,
      }
    })
    if (assigned.size !== view.agents.size) invalid('world AI omitted brain/dynamic identity')
    const dynamicPlacements = Object.freeze(
      [...view.dynamic.keys()].map(id => {
        const owner = plans.find(plan => plan.candidateAgents.has(id))!
        return Object.freeze({
          id,
          mapId: owner.mapId,
          location: Object.freeze([...owner.candidateAgents.get(id)!.brain.location]) as unknown as Position,
        })
      }),
    )
    // Capture immutable ECS/service identities. The host may change only poses,
    // tile buckets and sector Maps before apply; no registry is edited eagerly.
    const fields: { object: object; key: PropertyKey; value: unknown; descriptor: PropertyDescriptor | undefined }[] =
      []
    const capture = (object: object, keys: readonly PropertyKey[]) => {
      for (const key of keys)
        fields.push({
          object,
          key,
          value: (object as Record<PropertyKey, unknown>)[key],
          descriptor: Object.getOwnPropertyDescriptor(object, key),
        })
    }
    const maps: { value: ReadonlyMap<unknown, unknown>; entries: readonly (readonly [unknown, unknown])[] }[] = []
    const captureMap = (value: ReadonlyMap<unknown, unknown>) => maps.push({ value, entries: [...value] })
    captureMap(services)
    captureMap(originalRegistry)
    if (pendingRegistry) captureMap(pendingRegistry)
    const agentStates = [...view.agents].map(([id, { service, agent }]) => ({
      id,
      service,
      agent,
      brain: agent.brain,
      contents: JSON.stringify(agent.brain),
      profile: JSON.stringify(agent.profile),
      entity: agent.entity,
      source: service.map,
      origin: position(agent.entity),
      location: agent.entity.base.location,
    }))
    const agentStateById = new Map(agentStates.map(row => [row.id, row]))
    for (const { service } of view.rows) {
      capture(service, ['map', 'dynamicCatalog', 'leaders', 'reviewedBindings', 'disposed', 'originalFollowerServices'])
      if (service.originalFollowerServices) capture(service.originalFollowerServices, ['nearProbe'])
      capture(service.map, [
        'id',
        'width',
        'height',
        'entityManager',
        'authorityWorld',
        'getTile',
        'getSectorFromLocation',
      ])
      capture(service.map.entityManager, ['entities'])
      captureMap(service.dynamicCatalog)
      captureMap(service.leaders)
      captureMap(service.reviewedBindings)
      if (service.map.authorityWorld) {
        capture(service.map.authorityWorld, ['maps'])
        captureMap(service.map.authorityWorld.maps)
      }
      for (const dynamic of service.dynamicCatalog.values()) {
        capture(dynamic, ['definition', 'entity', 'homeMap'])
      }
    }
    for (const row of agentStates) {
      const entity = row.entity
      capture(row.agent, ['entity', 'profile', 'trees', 'brain', 'evaluations', 'interruption'])
      capture(entity, ['id', 'sourcePath', 'base', 'npc', 'critter'])
      capture(entity.base, ['type', 'prototype', 'flags', 'location'])
      if (entity.npc) capture(entity.npc, ['aiProfile', 'flags'])
      if (entity.critter) capture(entity.critter, ['flags'])
    }
    const leaders = new Map<string, AuthorityEntity>()
    for (const plan of plans)
      for (const binding of plan.candidateBindings.values())
        if (binding.leaderId) {
          const leader = plan.service.registeredLeader(binding.leaderId)
          if (!leader || (leaders.has(binding.leaderId) && leaders.get(binding.leaderId) !== leader))
            invalid('world AI leader identity')
          leaders.set(binding.leaderId, leader)
        }
    for (const leader of leaders.values()) {
      capture(leader, ['id', 'sourcePath', 'base', 'critter'])
      capture(leader.base, ['type', 'prototype', 'flags'])
    }
    const sectorAt = (map: AuthorityMap, point: Position): PlacementSector | null => {
      const lookup = (map as PlacementMap).getSectorFromLocation
      if (lookup === undefined) return null
      if (typeof lookup !== 'function') invalid('world AI sector registry')
      const sector = lookup.call(map, new Location(point))
      if (!sector || !(sector.entities instanceof Map)) invalid('world AI unloaded sector')
      return sector
    }
    const placements = plans.flatMap(plan =>
      [...plan.candidateAgents].map(([id, agent]) => {
        const old = agentStateById.get(id)!,
          point = [...agent.brain.location] as Position
        const sourceTile = old.source.getTile(...old.origin),
          targetTile = plan.service.map.getTile(...point)
        if (!sourceTile?.type || !targetTile?.type || !plan.service.inBounds(point))
          invalid('world AI candidate loaded placement')
        capture(sourceTile, ['type'])
        capture(targetTile, ['type'])
        const sourceSector = sectorAt(old.source, old.origin),
          targetSector = sectorAt(plan.service.map, point)
        if (!!sourceSector !== !!targetSector) invalid('world AI mixed sector registries')
        return {
          ...old,
          target: plan.service,
          point,
          sourceTile,
          targetTile,
          sourceSector,
          targetSector,
          candidate: agent,
        }
      }),
    )
    const values: Parameters<typeof prepareOwnWrites>[0] = []
    for (const plan of plans)
      if (plan.changed)
        values.push(
          [plan.service, 'agents', plan.candidateAgents],
          [plan.service, 'dynamicBindings', plan.candidateBindings],
          [plan.service, 'clockMs', plan.candidateClock],
          [plan.service, 'revision', plan.revision + 1],
        )
    const transaction = prepareOwnWrites(values)
    const stateFields = plans.flatMap(plan =>
      (['agents', 'dynamicBindings', 'clockMs', 'revision'] as const).map(key => ({
        plan,
        key,
        previous: Object.getOwnPropertyDescriptor(plan.service, key),
        value:
          key === 'agents'
            ? plan.agents
            : key === 'dynamicBindings'
              ? plan.bindings
              : key === 'clockMs'
                ? plan.clock
                : plan.revision,
        next:
          key === 'agents'
            ? plan.candidateAgents
            : key === 'dynamicBindings'
              ? plan.candidateBindings
              : key === 'clockMs'
                ? plan.candidateClock
                : plan.revision + 1,
      })),
    )
    const descriptorEqual = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
      a === undefined || b === undefined
        ? a === b
        : a.value === b.value &&
          a.get === b.get &&
          a.set === b.set &&
          a.writable === b.writable &&
          a.enumerable === b.enumerable &&
          a.configurable === b.configurable
    const mapEqual = (value: ReadonlyMap<unknown, unknown>, expected: readonly (readonly [unknown, unknown])[]) => {
      const actual = [...value]
      return (
        actual.length === expected.length &&
        actual.every(([key, entry], index) => key === expected[index][0] && entry === expected[index][1])
      )
    }
    const beforeMaps = plans.flatMap(plan => [
      { value: plan.agents, entries: [...plan.agents] },
      { value: plan.bindings, entries: [...plan.bindings] },
    ])
    const afterMaps = plans.flatMap(plan => [
      { value: plan.candidateAgents, entries: [...plan.candidateAgents] },
      { value: plan.candidateBindings, entries: [...plan.candidateBindings] },
    ])
    const afterBrains = plans.flatMap(plan =>
      [...plan.candidateAgents.values()].map(agent => ({
        agent,
        brain: agent.brain,
        contents: JSON.stringify(agent.brain),
        evaluations: agent.evaluations,
        interruption: agent.interruption,
      })),
    )
    const preflight = (after: boolean) => {
      checkGenerated()
      for (const field of fields) {
        const candidateRegistry = pendingRegistry && field.object === registryManager && field.key === 'entities'
        const value = candidateRegistry ? pendingRegistry : field.value
        const ownedProperty = candidateRegistry && readOwnedRegistryProperty(field.object, field.key)
        const descriptor =
          candidateRegistry && field.descriptor && !ownedProperty ? { ...field.descriptor, value } : field.descriptor
        if (
          (field.object as Record<PropertyKey, unknown>)[field.key] !== value ||
          !descriptorEqual(Object.getOwnPropertyDescriptor(field.object, field.key), descriptor)
        )
          invalid('stale world AI instance identity')
      }
      for (const field of stateFields) {
        const expected =
          after && field.plan.changed
            ? { value: field.next, writable: true, configurable: true, enumerable: field.previous?.enumerable ?? true }
            : field.previous
        if (!descriptorEqual(Object.getOwnPropertyDescriptor(field.plan.service, field.key), expected))
          invalid('stale world AI service descriptor')
      }
      for (const plan of plans)
        if (
          plan.service.disposed ||
          plan.service.revision !== (after && plan.changed ? plan.revision + 1 : plan.revision) ||
          plan.service.clockMs !== (after ? plan.candidateClock : plan.clock) ||
          plan.service.agents !== (after ? plan.candidateAgents : plan.agents) ||
          plan.service.dynamicBindings !== (after ? plan.candidateBindings : plan.bindings)
        )
          invalid(after ? 'superseded world AI rollback' : 'stale world AI candidate')
      for (const row of [...maps, ...beforeMaps, ...(after ? afterMaps : [])])
        if (!mapEqual(row.value, row.entries)) invalid('stale world AI registry contents')
      for (const row of agentStates)
        if (
          row.agent.brain !== row.brain ||
          JSON.stringify(row.agent.brain) !== row.contents ||
          JSON.stringify(row.agent.profile) !== row.profile
        )
          invalid('stale world AI source brain/profile')
      if (after)
        for (const row of afterBrains)
          if (
            row.agent.brain !== row.brain ||
            JSON.stringify(row.agent.brain) !== row.contents ||
            row.agent.evaluations !== row.evaluations ||
            row.agent.interruption !== row.interruption
          )
            invalid('superseded world AI brain rollback')
      for (const row of placements) {
        const entity = row.entity,
          map = row.target.map
        if (
          map.entityManager.entities.get(entity.id) !== entity ||
          entity.map !== map ||
          entity.base.location !== row.location ||
          !samePosition(position(entity), row.point) ||
          row.source.getTile(...row.origin) !== row.sourceTile ||
          map.getTile(...row.point) !== row.targetTile ||
          !row.targetTile.type ||
          (row.targetTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity ||
          (row.sourceTile !== row.targetTile &&
            (row.sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== undefined) ||
          sectorAt(row.source, row.origin) !== row.sourceSector ||
          sectorAt(map, row.point) !== row.targetSector ||
          (row.targetSector && row.targetSector.entities.get(entity.id) !== entity) ||
          (row.sourceSector && row.sourceSector !== row.targetSector && row.sourceSector.entities.has(entity.id))
        )
          invalid('unplaced world AI candidate')
      }
      for (const plan of plans)
        for (const binding of plan.candidateBindings.values())
          if (binding.leaderId && plan.service.registeredLeader(binding.leaderId) !== leaders.get(binding.leaderId))
            invalid('stale world AI leader')
      // Inventory/ECS proxy descriptors can be locked after preparation. Validate
      // all writable service fields together before the first registry change.
      prepareOwnWrites(values)
    }
    const owners = new Set(
      view.rows
        .map(row => row.service._p_followerRuntime)
        .filter((owner): owner is AuthorityOriginalFollowerAi => owner !== null),
    )
    if (owners.size > 1) invalid('world follower runtime partition differs')
    const timerRestore = !preserve && owners.size ? [...owners][0]!.prepareRestore(states, clocks) : undefined
    let applied = false,
      finished = false
    return Object.freeze({
      byMap,
      dynamicPlacements,
      movementOperations: Object.freeze([]),
      apply: () => {
        if (applied || finished) invalid('stale/replayed world AI transaction')
        preflight(false)
        transaction.apply()
        applied = true
        try {
          timerRestore?.apply()
        } catch (error) {
          transaction.rollback()
          applied = false
          finished = true
          throw error
        }
      },
      rollback: () => {
        if (!applied) return
        preflight(true)
        timerRestore?.rollback()
        transaction.rollback()
        for (const plan of plans) if (plan.changed) plan.service.revision = plan.revision + 2
        applied = false
        finished = true
      },
    })
  }
  restoreCandidate(value: unknown, clockMs: number, candidateParty: PartySnapshot | undefined, agents: ReadonlyMap<string, Agent> = this.agents, dynamicIds: Iterable<string> = this.dynamicBindings.keys(), requireLive = true) {
    return _restoreCandidateImpl(this, value, clockMs, candidateParty, agents, dynamicIds, requireLive)
  }
  prepareRestore(value: unknown, clockMs: number, candidateParty?: PartySnapshot, mode: 'local' | 'external' = 'local') {
    return _prepareRestoreImpl(this, value, clockMs, candidateParty, mode)
  }
  validatePerception(agent: Agent, raw: Record<string, unknown>, clockMs: number) {
    return _validatePerceptionImpl(this, agent, raw, clockMs)
  }
  validateOrder(agent: Agent, value: unknown, bindings = this.dynamicBindings) {
    return _validateOrderImpl(this, agent, value, bindings)
  }
  dispose() {
    this._p_releasePlanningOffsets()
    this._p_planningMap = null
    this.disposed = true
    this.revision++
    this.agents.clear()
    this.dynamicBindings.clear()
  }
}

export const capturePlanningAi = AuthorityAi.prototype.capturePlanningOffsets,
  assertPlanningAi = AuthorityAi.prototype.assertPlanningOffsets
export function captureAuthorityAiPlanningOffsets(
  owner: AuthorityAi,
  expectedMap: AuthorityMap,
  actors: readonly WeakRef<AuthorityEntity>[],
): AuthorityAiPlanningOffsets {
  return capturePlanningAi.call(owner, expectedMap, actors)
}
export function assertAuthorityAiPlanningOffsets(
  cap: AuthorityAiPlanningOffsets,
  owner: AuthorityAi,
  expectedMap: AuthorityMap,
): void {
  assertPlanningAi.call(owner, cap, expectedMap)
}
