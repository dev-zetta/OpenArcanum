import Location from '../../shared/Location'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
import { compileBehaviorTree, createTreeMemory, tickBehaviorTree, abortBehaviorTree, validateTreeMemory,
  evaluateUtility, selectUtility, validateUtilitySelection, type BehaviorTreeMemory, type CompiledBehaviorTree,
  type UtilitySelection, type UtilityEvaluation, type BehaviorStatus } from '../../shared/ai'
import { exactKeys, integer, validPosition, position, samePosition, type AuthorityMap, type AuthorityEntity,
  failure, type Outcome, type Position, type Transaction, type AuthorityTile, type AiDoorNavigation, type AiDoorTarget } from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'
import { findAiDoorPath } from './AiDoorPath'
import { hasTileLineOfSight } from '../../shared/ai/LineOfSight'
import type { PartySnapshot, PartyMemberState } from './PartyMembership'

interface PerceptionProfile { targetIds: string[]; range: number; senseGameMs: number; lastSeenGameMs: number; investigateWaitGameMs: number }
interface Sighting { targetId: string; position: Position; seenAtMs: number; expiresAtMs: number; generation: number }

interface Profile {
  id: string; objectId: string; home: Position; waypoints: Position[]; stepGameMs: number;
  waypointWaitGameMs: number; thinkGameMs: number; leash: number; switchMargin: number; minCommitGameMs: number
  waypointArrivalRadius?: number; initialWaypointIndex?: number
  companion?: { ownerId: string; label: string; followDistance: number; commandRange: number }
  perception?: PerceptionProfile
  combat?: { targetId: string }
}
export interface AiCombatActions {
  available(id: string): boolean
  busy(id: string): boolean
  strike(id: string, targetId: string): boolean
}
export type CompanionOrderKind = 'patrol' | 'follow' | 'wait'
export type CompanionOrder = { kind: 'patrol' } | { kind: 'follow' | 'wait'; leaderId: string }
export interface CompanionCandidate {
  id: string; label: string; ownerId: string; order: CompanionOrderKind; location: Position;
  commandRange: number; available: boolean; reason: string | null
}
interface PendingDoor extends AiDoorTarget { intentId: string; targetKey: string }
interface Segment { from: Position; to: Position; startedAtMs: number }
interface Brain {
  id: string; location: Position; waypointIndex: number; selection: UtilitySelection | null;
  memory: BehaviorTreeMemory; movement: Segment | null; pendingDoor: PendingDoor | null; nextThinkMs: number; blockedUntilMs: number; fault: string | null; order: CompanionOrder;
  /** Continue a bounded failed spacing search instead of permanently starving later goals. */
  followSearchOffset: number
  lastSeen: Sighting | null; visible: boolean; nextSenseMs: number; consumedGeneration: number; sightingGeneration: number
}
/** Explicit engine policy, not a claim of original AI packet/nav timing parity. */
export interface DynamicFollowerDefinition {
  readonly objectId: string
  readonly policy: 'engine-hybrid-follow-v1'
  readonly home: Position
  readonly label: string
  readonly followDistance: number
  readonly commandRange: number
  readonly stepGameMs: number
  readonly thinkGameMs: number
  readonly switchMargin: number
  readonly minCommitGameMs: number
}
export interface DynamicFollowerBinding { readonly objectId: string; readonly leaderId: string | null; readonly state: PartyMemberState }
export interface AuthorityAiSnapshot { version: 4 | 5; clockMs: number; brains: Brain[]; dynamicFollowers?: readonly DynamicFollowerBinding[] }
export interface PreparedFollowerBindings extends Transaction {
  readonly before: readonly DynamicFollowerBinding[]
  readonly candidate: readonly DynamicFollowerBinding[]
  readonly changed: boolean
}
export interface PreparedFollowerTransfer extends Transaction {
  readonly objectId: string
  readonly entityId: string
  readonly sourceHome: Readonly<Position>
  readonly destination: Readonly<Position>
}
export interface FollowerTransferRequest {
  readonly source: AuthorityAi
  readonly target: AuthorityAi
  readonly objectId: string
  readonly destination: Readonly<Position>
}
export interface FollowerTransferResult {
  readonly objectId: string
  readonly entityId: string
  readonly sourceHome: Readonly<Position>
  readonly sourceLocation: Readonly<Position>
  readonly destination: Readonly<Position>
}
export interface PreparedFollowerTransferBatch extends Transaction { readonly transfers: readonly FollowerTransferResult[] }
interface DynamicFollower { readonly definition: DynamicFollowerDefinition; readonly entity: AuthorityEntity; readonly homeMap: AuthorityMap }
export interface PreparedAiRestore extends Transaction { positions: ReadonlyMap<string, Position>; reservations: readonly Position[]; segments: readonly { id: string; from: Position; to: Position }[]; pendingDoors: readonly { id: string; location: Position; actorId: string }[] }
interface Facts { returning: boolean; distanceHome: number; ready: boolean; order: CompanionOrderKind; leaderAvailable: boolean; distanceLeader: number; investigation: boolean; fighting: boolean }
interface TaskHost { move(): BehaviorStatus; strike(): BehaviorStatus; cancel(): void }
type Tree = CompiledBehaviorTree<Facts, TaskHost>
interface Agent { entity: AuthorityEntity; profile: Profile; brain: Brain; trees: ReadonlyMap<string, Tree>; evaluations: UtilityEvaluation<Position>[]; interruption: string | null }
interface PlacementSector { entities: Map<string, AuthorityEntity> }
interface PlacementMap extends AuthorityMap { getSectorFromLocation?(location: Location): PlacementSector | null | undefined }
const GAME_TIME_SCALE = 8
const distance = (a: Position, b: Position) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
const key = (value: Position) => value.join(',')
const clone = <T>(value: T): T => structuredClone(value)
function invalid(message: string): never { throw new Error(`Invalid AI state: ${message}`) }
const PROFILE_KEYS = ['id', 'objectId', 'home', 'waypoints', 'stepGameMs', 'waypointWaitGameMs', 'thinkGameMs', 'leash', 'switchMargin', 'minCommitGameMs'] as const
const BRAIN_KEYS = ['id', 'location', 'waypointIndex', 'selection', 'memory', 'movement', 'pendingDoor', 'nextThinkMs', 'blockedUntilMs', 'fault', 'order', 'followSearchOffset',
  'lastSeen', 'visible', 'nextSenseMs', 'consumedGeneration', 'sightingGeneration'] as const
function patrolDwelling(memory: BehaviorTreeMemory): boolean {
  const visit = memory.active['patrol.visit']
  return !!memory.active['patrol.wait'] || (visit?.kind === 'sequence' && visit.cursor === 1)
}
const sightingKey = (sighting: Sighting) => `sighting:${sighting.targetId}:${sighting.generation}`

function trees(profile: Profile): ReadonlyMap<string, Tree> {
  const movement = (id: string) => ({ kind: 'action' as const, id,
    tick: ({ host }: { host: TaskHost }) => ({ status: host.move() }),
    abort: ({ host }: { host: TaskHost }) => host.cancel() })
  return new Map<string, Tree>([
    ['return-to-post', compileBehaviorTree<Facts, TaskHost>(movement('return.move'))],
    ['follow', compileBehaviorTree<Facts, TaskHost>(movement('follow.move'))],
    ['fight', compileBehaviorTree<Facts, TaskHost>({ kind: 'sequence', id: 'fight', children: [movement('fight.move'),
      { kind: 'action', id: 'fight.strike', tick: ({ host }) => ({ status: host.strike() }) }] })],
    ['investigate', compileBehaviorTree<Facts, TaskHost>({ kind: 'sequence', id: 'investigate', children: [
      movement('investigate.move'), { kind: 'wait', id: 'investigate.inspect', durationMs: profile.perception?.investigateWaitGameMs ?? 0 },
    ] })],
    ['patrol', compileBehaviorTree<Facts, TaskHost>({ kind: 'selector', id: 'patrol', children: [
      { kind: 'sequence', id: 'patrol.visit', children: [movement('patrol.move'),
        { kind: 'wait', id: 'patrol.wait', durationMs: profile.waypointWaitGameMs }] },
      { kind: 'wait', id: 'patrol.retry', durationMs: profile.thinkGameMs },
    ] })],
    ['idle', compileBehaviorTree<Facts, TaskHost>({ kind: 'wait', id: 'idle.wait', durationMs: profile.thinkGameMs })],
  ])
}

/** Opt-in, server-owned autonomy. Utility chooses the intent; trees execute it through
 * bounded navigation tasks. No legacy ECS AI, wall clock, client decisions or random ties. */
export default class AuthorityAi {
  private agents = new Map<string, Agent>()
  private clockMs = 0
  private disposed = false
  private revision = 0
  private readonly dynamicCatalog = new Map<string, DynamicFollower>()
  private dynamicBindings = new Map<string, DynamicFollowerBinding>()
  private readonly leaders: ReadonlyMap<string, AuthorityEntity>
  private readonly reviewedBindings: ReadonlyMap<string, string>
  constructor(private readonly map: AuthorityMap, rules: unknown, leaders: ReadonlyMap<string, AuthorityEntity> = new Map(),
    private readonly isOpaque?: (x: number, y: number) => boolean, private readonly navigation?: AiDoorNavigation, reviewedBindings: ReadonlyMap<string, string> = new Map(),
    private readonly combat?: AiCombatActions, dynamicFollowers: readonly DynamicFollowerDefinition[] = []) {
    this.leaders = new Map(leaders)
    this.reviewedBindings = new Map(reviewedBindings)
    for (const [objectId, profileId] of this.reviewedBindings) if (typeof objectId !== 'string' || !objectId.length ||
      typeof profileId !== 'string' || !profileId.length) invalid('reviewed profile binding')
    const objects = new Map(authorityEntities(map).filter(entity => entity.sourcePath).map(entity => [entity.sourcePath, entity]))
    if (!Array.isArray(dynamicFollowers) || dynamicFollowers.length > 65536) invalid('dynamic follower catalog')
    for (const raw of dynamicFollowers) {
      if (!exactKeys(raw, ['objectId', 'policy', 'home', 'label', 'followDistance', 'commandRange', 'stepGameMs', 'thinkGameMs', 'switchMargin', 'minCommitGameMs']) ||
        typeof raw.objectId !== 'string' || !raw.objectId.length || raw.objectId.length > 1024 || this.dynamicCatalog.has(raw.objectId) ||
        raw.policy !== 'engine-hybrid-follow-v1' || !validPosition(raw.home) || typeof raw.label !== 'string' || !raw.label.trim() || raw.label.length > 80 || /[\x00-\x1f\x7f]/.test(raw.label) ||
        !integer(raw.followDistance) || raw.followDistance < 1 || raw.followDistance > 3 || !integer(raw.commandRange) || raw.commandRange < 1 || raw.commandRange > 32 ||
        ![raw.stepGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(value => integer(value) && value >= 0 && value <= 600000) ||
        (raw.stepGameMs as number) < 80 || (raw.stepGameMs as number) % 8 !== 0 || (raw.thinkGameMs as number) < 80 || typeof raw.switchMargin !== 'number' || !Number.isFinite(raw.switchMargin) || raw.switchMargin < 0 || raw.switchMargin > 1) invalid('dynamic follower definition')
      const entity = objects.get(raw.objectId)
      if (!entity || entity.base.type !== 'Npc' || !entity.npc || entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        !samePosition(position(entity), raw.home)) invalid('dynamic follower source identity/home')
      const definition = Object.freeze({ ...raw, home: Object.freeze([...raw.home]) as unknown as Position }) as DynamicFollowerDefinition
      this.dynamicCatalog.set(raw.objectId, { definition, entity, homeMap: entity.map })
    }
    if (rules === null) {
      if (this.reviewedBindings.size || [...objects.values()].some(entity => entity.map === map && entity.npc?.aiProfile)) invalid('NPC opts into an absent profile catalog')
      rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: [] }
    }
    if (!exactKeys(rules, ['format', 'version', 'profiles']) || rules.format !== 'openarcanum-ai-profiles' || rules.version !== 1 ||
      !Array.isArray(rules.profiles) || rules.profiles.length > 128) invalid('profile catalog')
    const ids = new Set<string>()
    for (const raw of rules.profiles) {
      const declaredObject = raw && typeof raw === 'object' && typeof raw.objectId === 'string' ? objects.get(raw.objectId) : null
      // The catalog is world-wide; each service owns only its map's NPCs.
      if (declaredObject && declaredObject.map !== map && sameAuthorityWorld(map, declaredObject.map)) continue
      const profileKeys = [...PROFILE_KEYS, ...['companion', 'perception', 'combat', 'waypointArrivalRadius', 'initialWaypointIndex'].filter(field => raw && typeof raw === 'object' && Object.hasOwn(raw, field))]
      if (!exactKeys(raw, profileKeys) || typeof raw.id !== 'string' || !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(raw.id) ||
        ids.has(raw.id) || typeof raw.objectId !== 'string' || this.agents.has(raw.objectId) || !validPosition(raw.home) ||
        !Array.isArray(raw.waypoints) || raw.waypoints.length < 1 || raw.waypoints.length > 64 || !raw.waypoints.every(validPosition) ||
        ![raw.stepGameMs, raw.waypointWaitGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(value => integer(value) && value >= 0 && value <= 600000) ||
        ((raw.stepGameMs as number) % 8) !== 0 || (raw.stepGameMs as number) < 80 || (raw.thinkGameMs as number) < 80 || !integer(raw.leash) || raw.leash < 1 || raw.leash > 32 ||
        typeof raw.switchMargin !== 'number' || !Number.isFinite(raw.switchMargin) || raw.switchMargin < 0 || raw.switchMargin > 1) invalid('profile definition')
      const profile = clone(raw) as unknown as Profile, entity = objects.get(profile.objectId)
      if ((Object.hasOwn(raw, 'waypointArrivalRadius') && (!integer(profile.waypointArrivalRadius) || profile.waypointArrivalRadius < 0 || profile.waypointArrivalRadius > 3)) ||
        (Object.hasOwn(raw, 'initialWaypointIndex') && (!integer(profile.initialWaypointIndex) || profile.initialWaypointIndex < 0 || profile.initialWaypointIndex >= profile.waypoints.length))) invalid('waypoint arrival or initial index')
      if (Object.hasOwn(raw, 'companion')) {
        const companion = raw.companion
        if (!exactKeys(companion, ['ownerId', 'label', 'followDistance', 'commandRange']) ||
          typeof companion.ownerId !== 'string' || !companion.ownerId.length || companion.ownerId.length > 256 ||
          typeof companion.label !== 'string' || !companion.label.trim() || companion.label.length > 80 || /[\x00-\x1f\x7f]/.test(companion.label) ||
          !integer(companion.followDistance) || companion.followDistance < 1 || companion.followDistance > 3 ||
          !integer(companion.commandRange) || companion.commandRange < 1 || companion.commandRange > 32 ||
          !this.registeredLeader(companion.ownerId)) invalid('companion definition')
      }
      if (Object.hasOwn(raw, 'perception')) {
        const perception = raw.perception
        if (!exactKeys(perception, ['targetIds', 'range', 'senseGameMs', 'lastSeenGameMs', 'investigateWaitGameMs']) ||
          !Array.isArray(perception.targetIds) || perception.targetIds.length < 1 || perception.targetIds.length > 8 ||
          perception.targetIds.some(id => typeof id !== 'string' || !id.length || id.length > 128 || !this.registeredLeader(id)) ||
          new Set(perception.targetIds).size !== perception.targetIds.length ||
          !integer(perception.range) || perception.range < 1 || perception.range > 16 ||
          !integer(perception.senseGameMs) || perception.senseGameMs < 80 || perception.senseGameMs > 60000 ||
          !integer(perception.lastSeenGameMs) || perception.lastSeenGameMs < 80 || perception.lastSeenGameMs > 600000 ||
          !integer(perception.investigateWaitGameMs) || perception.investigateWaitGameMs < 0 || perception.investigateWaitGameMs > 600000 ||
          typeof isOpaque !== 'function') invalid('perception definition or opacity provider')
      }
      if (Object.hasOwn(raw, 'combat') && (!exactKeys(raw.combat, ['targetId']) || typeof raw.combat.targetId !== 'string' ||
        !profile.perception?.targetIds.includes(raw.combat.targetId) || !this.combat || !this.combat.available(profile.objectId))) invalid('combat capability or target')
      if (!entity || entity.map !== map || entity.base.type !== 'Npc' || !this.profileBound(entity, profile) ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) || distance(position(entity), profile.home) > 32) invalid('profile object')
      for (const [index, target] of [profile.home, ...profile.waypoints].entries()) {
        const tile = map.getTile(...target)
        if (!this.inBounds(target) || !tile?.type || (tile.blocked && (index === 0 || !profile.waypointArrivalRadius)) || distance(target, profile.home) > profile.leash) invalid('profile destination')
      }
      ids.add(profile.id)
      this.agents.set(profile.objectId, { entity, profile, trees: trees(profile), evaluations: [], interruption: null,
        brain: { id: profile.objectId, location: position(entity), waypointIndex: profile.initialWaypointIndex ?? 0, selection: null, memory: createTreeMemory(),
          movement: null, pendingDoor: null, nextThinkMs: 0, blockedUntilMs: 0, fault: null, order: { kind: 'patrol' }, followSearchOffset: 0,
          lastSeen: null, visible: false, nextSenseMs: 0, consumedGeneration: 0, sightingGeneration: 0 } })
    }
    for (const [objectId, dynamic] of this.dynamicCatalog) {
      if (dynamic.entity.map !== map) continue
      this.dynamicBindings.set(objectId, Object.freeze({ objectId, leaderId: null, state: 'unaffiliated' }))
      if (!this.agents.has(objectId)) {
        if (dynamic.entity.npc?.aiProfile !== undefined) invalid('dynamic follower conflicts with unbound source AI')
        const definition = dynamic.definition, profile: Profile = { id: 'engine:dynamic-follower', objectId, home: [...definition.home],
          waypoints: [[...definition.home]], stepGameMs: definition.stepGameMs, waypointWaitGameMs: 0,
          thinkGameMs: definition.thinkGameMs, leash: 1, switchMargin: definition.switchMargin, minCommitGameMs: definition.minCommitGameMs }
        this.agents.set(objectId, { entity: dynamic.entity, profile, trees: trees(profile), evaluations: [], interruption: null,
          brain: { id: objectId, location: position(dynamic.entity), waypointIndex: 0, selection: null, memory: createTreeMemory(), movement: null,
            pendingDoor: null, nextThinkMs: 0, blockedUntilMs: 0, fault: null, order: { kind: 'patrol' }, followSearchOffset: 0,
            lastSeen: null, visible: false, nextSenseMs: 0, consumedGeneration: 0, sightingGeneration: 0 } })
      }
    }
    for (const entity of objects.values()) if (entity.map === map && entity.npc?.aiProfile && !this.agents.has(entity.sourcePath)) invalid('unbound profile object')
    for (const [id, profileId] of this.reviewedBindings) if (this.agents.get(id)?.profile.id !== profileId) invalid('unbound reviewed profile')
    this.agents = new Map([...this.agents].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  }
  private inBounds(value: Position) { return value[0] >= 0 && value[1] >= 0 && value[0] < this.map.width * 64 && value[1] < this.map.height * 64 }
  private registeredLeader(id: string): AuthorityEntity | null {
    const leader = this.leaders.get(id)
    return leader && this.map.entityManager.entities.get(id) === leader && leader.id === id &&
      leader.base.type === 'Pc' && sameAuthorityWorld(this.map, leader.map) ? leader : null
  }
  private availableLeader(agent: Agent): AuthorityEntity | null {
    const companion = this.companion(agent), leader = companion && this.registeredLeader(companion.ownerId)
    return leader && leader.map === this.map && !leader.base.flags.hasAny(['Inventory', 'Destroyed']) && !(leader.scriptOff ?? leader.base.flags.has('Off')) ? leader : null
  }
  private perceptionTarget(agent: Agent, id: string): AuthorityEntity | null {
    const target = agent.profile.perception?.targetIds.includes(id) && this.registeredLeader(id)
    return target && target.map === this.map && !target.base.flags.hasAny(['Inventory', 'Destroyed']) && !(target.scriptOff ?? target.base.flags.has('Off')) &&
      (!agent.profile.combat || this.combat?.available(id)) ? target : null
  }
  private sense(agent: Agent, brain: Brain, nowMs: number): void {
    const perception = agent.profile.perception!
    let observation: { targetId: string; position: Position } | null = null
    for (const targetId of perception.targetIds) {
      const target = this.perceptionTarget(agent, targetId)
      if (!target) continue
      const targetPosition = position(target)
      if (validPosition(targetPosition) && this.inBounds(targetPosition) && distance(brain.location, targetPosition) <= perception.range &&
        hasTileLineOfSight(brain.location, targetPosition, this.isOpaque!)) {
        observation = { targetId, position: targetPosition }; break
      }
    }
    brain.nextSenseMs = nowMs + perception.senseGameMs
    brain.visible = observation !== null
    if (!observation) return
    const unchanged = brain.lastSeen?.targetId === observation.targetId && samePosition(brain.lastSeen.position, observation.position)
    if (!unchanged) {
      if (!Number.isSafeInteger(brain.sightingGeneration + 1)) invalid('sighting generation overflow')
      brain.sightingGeneration++
    }
    brain.lastSeen = { ...observation, seenAtMs: nowMs, expiresAtMs: nowMs + perception.lastSeenGameMs,
      generation: brain.sightingGeneration }
  }
  private profileBound(entity: AuthorityEntity, profile: Profile): boolean {
    const dynamic = this.dynamicCatalog.get(profile.objectId)
    if (profile.id === 'engine:dynamic-follower') return !!dynamic && dynamic.entity === entity && !!entity.npc && entity.npc.aiProfile === undefined
    const component = entity.npc?.aiProfile, reviewed = this.reviewedBindings.get(profile.objectId)
    return !!entity.npc && (component === profile.id || reviewed === profile.id) &&
      (component === undefined || component === profile.id) && (reviewed === undefined || reviewed === profile.id)
  }
  private registeredAgent(agent: Agent): boolean {
    const entity = agent.entity
    return !this.disposed && this.map.entityManager.entities.get(entity.id) === entity && entity.sourcePath === agent.brain.id &&
      entity.map === this.map && entity.base.type === 'Npc' && this.profileBound(entity, agent.profile)
  }
  private unavailableReason(agent: Agent): string | null {
    if (agent.brain.fault !== null) return 'The companion AI is halted'
    if (!this.registeredAgent(agent) || agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))) return 'The companion is unavailable'
    if (!this.availableLeader(agent)) return 'The companion leader is unavailable'
    return null
  }
  companionCandidates(actorId: string): CompanionCandidate[] {
    return [...this.agents.values()].filter(agent => this.companion(agent)?.ownerId === actorId &&
      (!this.dynamicCatalog.has(agent.brain.id) || this.dynamicBindings.get(agent.brain.id)?.state === 'following')).map(agent => {
      const companion = this.companion(agent)!, reason = this.unavailableReason(agent) ?? (this.dynamicCatalog.has(agent.brain.id) ? 'Speak to this follower to give orders' : null)
      return { id: agent.brain.id, label: companion.label, ownerId: companion.ownerId, order: agent.brain.order.kind,
        location: [...agent.brain.location], commandRange: companion.commandRange, available: reason === null, reason }
    })
  }
  /** The server validates role, fresh state, command range and script/dialogue gates first. */
  issueOrder(objectId: string, actorId: string, kind: CompanionOrderKind): Outcome<{ changed: boolean }> {
    const agent = this.agents.get(objectId), companion = agent && this.companion(agent)
    if (!agent || !companion) return failure('UNKNOWN_COMPANION', 'This NPC does not accept companion orders')
    if (companion.ownerId !== actorId) return failure('FORBIDDEN', 'Only this companion\'s leader can give orders')
    if (this.dynamicCatalog.has(objectId)) return failure('PARTY_TRANSITION_REQUIRED', 'Speak to this follower to give orders')
    if (!['patrol', 'follow', 'wait'].includes(kind)) return failure('INVALID_COMMAND', 'Unknown companion order')
    const reason = this.unavailableReason(agent)
    if (reason) return failure('COMPANION_UNAVAILABLE', reason)
    if (agent.brain.order.kind === kind) return { changed: false }
    this.cancel(objectId, `order:${kind}`)
    const brain = clone(agent.brain)
    brain.order = kind === 'patrol' ? { kind: 'patrol' } : { kind, leaderId: actorId }
    brain.blockedUntilMs = 0; brain.nextThinkMs = this.clockMs; brain.followSearchOffset = 0
    if (agent.profile.perception && kind === 'patrol') brain.nextSenseMs = this.clockMs
    agent.brain = brain
    this.revision++
    return { changed: true }
  }
  private companion(agent: Agent, bindings = this.dynamicBindings): Profile['companion'] {
    const dynamic = this.dynamicCatalog.get(agent.brain.id)
    if (!dynamic) return agent.profile.companion
    const binding = bindings.get(agent.brain.id)
    return binding?.leaderId ? { ownerId: binding.leaderId, label: dynamic.definition.label,
      followDistance: dynamic.definition.followDistance, commandRange: dynamic.definition.commandRange } : undefined
  }
  private followerRows(bindings = this.dynamicBindings): readonly DynamicFollowerBinding[] {
    return Object.freeze([...bindings.values()].sort((a, b) => a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0)
      .map(row => Object.freeze({ ...row })))
  }
  private followersFromParty(party: PartySnapshot, objectIds: Iterable<string> = this.dynamicBindings.keys()): Map<string, DynamicFollowerBinding> {
    if (!party || party.version !== 1 || !Array.isArray(party.members) || !Array.isArray(party.leaders) ||
      new Set(party.members.map(row => row.id)).size !== party.members.length || new Set(party.leaders.map(row => row.id)).size !== party.leaders.length) invalid('dynamic party candidate')
    const result = new Map<string, DynamicFollowerBinding>()
    for (const objectId of objectIds) {
      const member = party.members.find(row => row.id === objectId)
      if (!member || !['unaffiliated', 'following', 'waiting'].includes(member.state) || typeof member.jilted !== 'boolean' ||
        (member.state === 'unaffiliated' ? member.leaderId !== null : typeof member.leaderId !== 'string' || !this.registeredLeader(member.leaderId) || member.jilted)) invalid('dynamic party membership')
      const occurrences = party.leaders.flatMap(row => {
        if (!Array.isArray(row.followers) || new Set(row.followers).size !== row.followers.length) invalid('dynamic reciprocal follower array')
        return row.followers.includes(objectId) ? [row.id] : []
      })
      if (member.state === 'following' ? occurrences.length !== 1 || occurrences[0] !== member.leaderId : occurrences.length !== 0) invalid('dynamic reciprocal party membership')
      result.set(objectId, Object.freeze({ objectId, leaderId: member.leaderId, state: member.state }))
    }
    return result
  }
  /** PartyMembership has already validated the world candidate. This capability
   * additionally checks exact local source registrations/reciprocal membership.
   * It stages no placement, spawn, warp or original-home changes. */
  prepareFollowers(partyCandidate: PartySnapshot): PreparedFollowerBindings {
    if (this.disposed) invalid('disposed follower authority')
    const bindings = this.followersFromParty(partyCandidate), before = this.followerRows(), candidate = this.followerRows(bindings)
    const changed = JSON.stringify(before) !== JSON.stringify(candidate), brains = new Map<string, Brain>()
    for (const [id, binding] of bindings) {
      const oldBinding = this.dynamicBindings.get(id)!, agent = this.agents.get(id)!
      if (!this.registeredAgent(agent)) invalid('dynamic follower live source identity')
      if (binding.state === oldBinding.state && binding.leaderId === oldBinding.leaderId) continue
      brains.set(id, { ...clone(agent.brain), selection: null, memory: createTreeMemory(), movement: null, pendingDoor: null,
        order: binding.state === 'unaffiliated' ? { kind: 'patrol' } : { kind: binding.state === 'following' ? 'follow' : 'wait', leaderId: binding.leaderId! },
        blockedUntilMs: 0, nextThinkMs: this.clockMs, followSearchOffset: 0 })
    }
    const transaction = this.bindingTransaction(bindings, brains)
    return Object.freeze({ before, candidate, changed, ...transaction })
  }
  private bindingTransaction(bindings: Map<string, DynamicFollowerBinding>, brains: ReadonlyMap<string, Brain>): Transaction {
    const expected = this.revision, oldBindings = this.dynamicBindings, oldBrains = new Map([...brains.keys()].map(id => [id, this.agents.get(id)!.brain]))
    const oldInterruptions = new Map([...brains.keys()].map(id => [id, this.agents.get(id)!.interruption]))
    let applied = false, appliedRevision = -1
    return {
      apply: () => {
        if (this.disposed || applied || this.revision !== expected || this.dynamicBindings !== oldBindings ||
          [...brains.keys()].some(id => !this.agents.has(id) || !this.registeredAgent(this.agents.get(id)!))) invalid('stale prepared follower transition')
        this.dynamicBindings = bindings
        for (const [id, brain] of brains) { this.agents.get(id)!.brain = clone(brain); this.agents.get(id)!.interruption = 'party-transition' }
        this.revision++; appliedRevision = this.revision; applied = true
      },
      rollback: () => {
        if (!applied) return
        if (this.disposed || this.revision !== appliedRevision || this.dynamicBindings !== bindings) invalid('superseded follower rollback')
        this.dynamicBindings = oldBindings
        for (const [id, brain] of oldBrains) { this.agents.get(id)!.brain = brain; this.agents.get(id)!.interruption = oldInterruptions.get(id)! }
        this.revision++; applied = false
      },
    }
  }
  /** One-row compatibility wrapper; the batch owns all service revisions. */
  prepareFollowerTransfer(objectId: string, target: AuthorityAi, destination: Position, partyCandidate: PartySnapshot, clockMs: number): PreparedFollowerTransfer {
    const batch = AuthorityAi.prepareFollowerTransfers([{ source: this, target, objectId, destination }], partyCandidate, clockMs), row = batch.transfers[0]!
    return Object.freeze({ objectId: row.objectId, entityId: row.entityId, sourceHome: row.sourceHome, destination: row.destination,
      apply: () => batch.apply(), rollback: () => batch.rollback() })
  }
  /** Registry migration only. The world host must first commit the safe,
   * same-instance placement participant. This supports same-map relocation;
   * complete formation, party restore and client replication remain host work. */
  static prepareFollowerTransfers(requests: readonly FollowerTransferRequest[], partyCandidate: PartySnapshot, clockMs: number): PreparedFollowerTransferBatch {
    if (!Array.isArray(requests) || requests.length < 1 || requests.length > 65536 || !integer(clockMs) || clockMs < 0) invalid('follower transfer batch')
    const rows = requests.map(raw => {
      if (!exactKeys(raw, ['source', 'target', 'objectId', 'destination']) || !(raw.source instanceof AuthorityAi) || !(raw.target instanceof AuthorityAi) ||
        typeof raw.objectId !== 'string' || !raw.objectId.length || !validPosition(raw.destination)) invalid('follower transfer request')
      return { source: raw.source, target: raw.target, objectId: raw.objectId, destination: [...raw.destination] as Position }
    }).sort((a, b) => a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0)
    if (new Set(rows.map(row => row.objectId)).size !== rows.length) invalid('duplicate follower transfer identity')
    const services = [...new Set(rows.flatMap(row => [row.source, row.target]))], worldMap = rows[0]!.source.map
    const mapServices = new Map<AuthorityMap, AuthorityAi>()
    for (const service of services) {
      if (service.disposed || !sameAuthorityWorld(worldMap, service.map) || clockMs < service.clockMs || clockMs > service.clockMs + 600000 ||
        !Number.isSafeInteger(service.revision + 2) || (mapServices.has(service.map) && mapServices.get(service.map) !== service)) invalid('follower transfer world/services/clock')
      mapServices.set(service.map, service)
    }
    const states = services.map(service => ({ service, revision: service.revision, clock: service.clockMs,
      agents: service.agents, bindings: service.dynamicBindings, catalog: service.dynamicCatalog,
      manager: service.map.entityManager, entities: service.map.entityManager.entities, world: service.map.authorityWorld,
      candidateAgents: new Map(service.agents), candidateBindings: new Map(service.dynamicBindings) }))
    const stateByService = new Map(states.map(state => [state.service, state]))
    const sector = (map: AuthorityMap, point: Position): PlacementSector | null => {
      const method = (map as PlacementMap).getSectorFromLocation
      if (method === undefined) return null
      if (typeof method !== 'function') invalid('follower transfer sector registry')
      const result = method.call(map, new Location(point))
      if (!result || !(result.entities instanceof Map)) invalid('follower transfer unloaded sector')
      return result
    }
    const definitionKey = (definition: DynamicFollowerDefinition) => JSON.stringify([definition.objectId, definition.policy, definition.home,
      definition.label, definition.followDistance, definition.commandRange, definition.stepGameMs, definition.thinkGameMs, definition.switchMargin, definition.minCommitGameMs])
    const plans = rows.map(row => {
      const { source, target, objectId, destination } = row, agent = source.agents.get(objectId)
      const dynamic = source.dynamicCatalog.get(objectId), targetDynamic = target.dynamicCatalog.get(objectId)
      if (!agent || !dynamic || !targetDynamic || dynamic.entity !== targetDynamic.entity || dynamic.homeMap !== targetDynamic.homeMap ||
        definitionKey(dynamic.definition) !== definitionKey(targetDynamic.definition) || !source.registeredAgent(agent) || dynamic.entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
        (source !== target && (target.agents.has(objectId) || target.dynamicBindings.has(objectId))) ||
        source.dynamicBindings.get(objectId)?.state !== 'following' || agent.profile.id !== 'engine:dynamic-follower' || !target.inBounds(destination)) invalid('follower transfer source/destination/policy')
      const binding = target.followersFromParty(partyCandidate, [objectId]).get(objectId)!
      if (binding.state !== 'following' || binding.leaderId !== source.dynamicBindings.get(objectId)!.leaderId) invalid('follower transfer party candidate')
      const entity = dynamic.entity, origin = position(entity), sourceTile = source.map.getTile(...origin), targetTile = target.map.getTile(...destination)
      if (!sourceTile?.type || !targetTile || (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity) invalid('follower transfer source occupancy')
      const sourceSector = sector(source.map, origin), targetSector = sector(target.map, destination)
      if (!!sourceSector !== !!targetSector || sourceSector && sourceSector.entities.get(entity.id) !== entity ||
        targetSector && targetSector !== sourceSector && targetSector.entities.has(entity.id)) invalid('follower transfer sector membership')
      const leader = target.registeredLeader(binding.leaderId!)
      if (!leader || source.registeredLeader(binding.leaderId!) !== leader) invalid('follower transfer leader identity')
      return { ...row, agent, originalAgent: agent, dynamic, targetDynamic, binding, entity, origin, sourceTile, targetTile, sourceSector, targetSector, leader,
        entityId: entity.id, base: entity.base, npc: entity.npc, critter: entity.critter, baseFlags: entity.base.flags,
        npcFlags: (entity.npc as { flags?: unknown } | undefined)?.flags, critterFlags: (entity.critter as { flags?: unknown } | undefined)?.flags,
        prototype: entity.base.prototype }
    })
    const destinations = new Map<AuthorityMap, Set<string>>(), moving = new Set(plans.map(plan => plan.entity))
    const blocked = (map: AuthorityMap, point: Position): boolean => {
      const tile = map.getTile(...point)
      if (!tile?.type || tile.blocked) return true
      for (const type of ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container']) {
        const bucket = tile[type]
        if (bucket === undefined) continue
        if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) invalid('follower transfer occupancy bucket')
        for (const entity of Object.values(bucket)) {
          if (moving.has(entity)) continue
          if (!entity?.base?.flags) invalid('follower transfer obstacle identity')
          if ((entity.scriptOff ?? entity.base.flags.has('Off')) || entity.base.flags.hasAny(['Inventory', 'Destroyed']) || entity.combatLife === 'dead') continue
          if (entity.base.type === 'Portal' && typeof entity.portalOpen === 'boolean') { if (!entity.portalOpen) return true; continue }
          if (!entity.base.flags.has('NoBlock')) return true
        }
      }
      return false
    }
    const reserved = (service: AuthorityAi, point: Position) => [...service.agents.values()].some(agent => !moving.has(agent.entity) &&
      !!agent.brain.movement && samePosition(agent.brain.movement.to, point))
    for (const plan of plans) {
      const { source, target, objectId, destination, agent, binding } = plan
      if (!destinations.has(target.map)) destinations.set(target.map, new Set())
      if (destinations.get(target.map)!.has(key(destination))) invalid('duplicate follower transfer destination')
      destinations.get(target.map)!.add(key(destination))
      if (blocked(target.map, destination) || reserved(target, destination)) invalid('follower transfer blocked destination')
      const state = stateByService.get(source)!; state.candidateAgents.delete(objectId); state.candidateBindings.delete(objectId)
      const brain: Brain = { ...clone(agent.brain), location: [...destination], selection: null, memory: createTreeMemory(), movement: null, pendingDoor: null,
        nextThinkMs: clockMs, blockedUntilMs: 0, followSearchOffset: 0 }
      plan.agent = { ...agent, brain, evaluations: [], interruption: source === target ? 'world-relocation' : 'world-transfer' }
    }
    for (const plan of plans) {
      const state = stateByService.get(plan.target)!
      if (state.candidateAgents.has(plan.objectId) || state.candidateBindings.has(plan.objectId)) invalid('follower transfer candidate ownership')
      state.candidateAgents.set(plan.objectId, plan.agent); state.candidateBindings.set(plan.objectId, plan.binding)
    }
    for (const state of states) {
      state.candidateAgents = new Map([...state.candidateAgents].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
      state.candidateBindings = new Map([...state.candidateBindings].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
    }
    const values: Parameters<typeof prepareOwnWrites>[0] = []
    for (const state of states) values.push([state.service, 'agents', state.candidateAgents],
      [state.service, 'dynamicBindings', state.candidateBindings], [state.service, 'revision', state.revision + 1])
    const writes = prepareOwnWrites(values)
    const identityValid = (plan: typeof plans[number]) => {
      const { entity } = plan
      return entity.id === plan.entityId && entity.sourcePath === plan.objectId && entity.base === plan.base && entity.base.type === 'Npc' && !entity.base.flags.hasAny(['Destroyed', 'Inventory']) &&
        entity.base.prototype === plan.prototype && entity.npc === plan.npc && entity.critter === plan.critter && entity.base.flags === plan.baseFlags &&
        (entity.npc as { flags?: unknown } | undefined)?.flags === plan.npcFlags && (entity.critter as { flags?: unknown } | undefined)?.flags === plan.critterFlags &&
        plan.source.map.entityManager.entities.get(plan.entityId) === entity && plan.target.registeredLeader(plan.binding.leaderId!) === plan.leader &&
        plan.source.agents.get(plan.objectId) === plan.originalAgent && plan.target.profileBound(entity, plan.originalAgent.profile) &&
        plan.source.dynamicCatalog.get(plan.objectId) === plan.dynamic && plan.target.dynamicCatalog.get(plan.objectId) === plan.targetDynamic
    }
    const transfers = Object.freeze(plans.map(plan => Object.freeze({ objectId: plan.objectId, entityId: plan.entityId,
      sourceHome: Object.freeze([...plan.dynamic.definition.home]) as unknown as Readonly<Position>,
      sourceLocation: Object.freeze([...plan.origin]) as unknown as Readonly<Position>, destination: Object.freeze([...plan.destination]) as unknown as Readonly<Position> })))
    let applied = false
    return Object.freeze({ transfers,
      apply: () => {
        if (applied || states.some(state => state.service.disposed || state.service.revision !== state.revision || state.service.clockMs !== state.clock ||
          state.service.agents !== state.agents || state.service.dynamicBindings !== state.bindings || state.service.dynamicCatalog !== state.catalog ||
          state.service.map.entityManager !== state.manager || state.service.map.entityManager.entities !== state.entities || state.service.map.authorityWorld !== state.world)) invalid('stale prepared follower transfer batch')
        for (const plan of plans) {
          const { entity, target, destination, sourceTile, targetTile, sourceSector, targetSector } = plan
          if (!identityValid(plan) || entity.map !== target.map || !target.inBounds(destination) || !samePosition(position(entity), destination) ||
            plan.source.map.getTile(...plan.origin) !== sourceTile || target.map.getTile(...destination) !== targetTile ||
            (targetTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== entity || blocked(target.map, destination) || reserved(target, destination) ||
            (sourceTile !== targetTile && (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== undefined) ||
            sector(target.map, destination) !== targetSector || sector(plan.source.map, plan.origin) !== sourceSector ||
            (targetSector && targetSector.entities.get(plan.entityId) !== entity) || (sourceSector && sourceSector !== targetSector && sourceSector.entities.has(plan.entityId))) invalid('stale or unplaced follower transfer batch')
        }
        // Preflight every service again before any registry or revision changes.
        prepareOwnWrites(values)
        writes.apply(); applied = true
      },
      rollback: () => {
        if (!applied) return
        if (states.some(state => state.service.disposed || state.service.revision !== state.revision + 1 || state.service.clockMs !== state.clock ||
          state.service.agents !== state.candidateAgents || state.service.dynamicBindings !== state.candidateBindings)) invalid('superseded follower transfer batch rollback')
        prepareOwnWrites(values)
        writes.rollback()
        for (const state of states) state.service.revision = state.revision + 2
        applied = false
      } })
  }
  private facts(agent: Agent, brain: Brain, now: number): Facts {
    const leader = this.availableLeader(agent)
    return { returning: brain.selection?.intentId === 'return-to-post', distanceHome: distance(brain.location, agent.profile.home), ready: now >= brain.blockedUntilMs,
      order: brain.order.kind, leaderAvailable: leader !== null, distanceLeader: leader ? distance(brain.location, position(leader)) : Number.MAX_SAFE_INTEGER,
      fighting: !!agent.profile.combat && brain.visible && brain.lastSeen?.targetId === agent.profile.combat.targetId &&
        brain.lastSeen.expiresAtMs > now && distance(brain.lastSeen.position, agent.profile.home) <= agent.profile.leash &&
        this.combat?.available(brain.id) === true && this.combat.available(agent.profile.combat.targetId),
      investigation: !!brain.lastSeen && !brain.visible && brain.lastSeen.expiresAtMs > now && brain.lastSeen.generation > brain.consumedGeneration &&
        distance(brain.lastSeen.position, agent.profile.home) <= agent.profile.leash }
  }
  private target(agent: Agent, brain: Brain): Position {
    return brain.selection?.intentId === 'return-to-post' ? agent.profile.home :
      brain.selection?.intentId === 'fight' && brain.lastSeen ? brain.lastSeen.position :
      brain.selection?.intentId === 'investigate' && brain.lastSeen ? brain.lastSeen.position :
      brain.selection?.intentId === 'patrol' ? agent.profile.waypoints[brain.waypointIndex] : brain.location
  }
  isReserved(target: Position, exceptId?: string): boolean {
    return [...this.agents.values()].some(agent => agent.entity.sourcePath !== exceptId && !!agent.brain.movement && samePosition(agent.brain.movement.to, target))
  }
  private blocked(target: Position, origin: Position, id: string, playerReserved: ReadonlySet<string>): boolean {
    if (!this.inBounds(target) || this.map.isTileBlocked(...target) || this.isReserved(target, id) || playerReserved.has(key(target))) return true
    // A diagonal must not cut through either orthogonal obstacle/reservation.
    if (target[0] !== origin[0] && target[1] !== origin[1]) {
      return [[origin[0], target[1]], [target[0], origin[1]]].some(point => this.map.isTileBlocked(point[0], point[1]) || this.isReserved(point as Position, id) || playerReserved.has(key(point as Position)))
    }
    return false
  }
  private patrolArrived(agent: Agent, brain: Pick<Brain, 'waypointIndex' | 'location'>, at = brain.location): boolean {
    const target = agent.profile.waypoints[brain.waypointIndex]
    return Math.max(Math.abs(at[0] - target[0]), Math.abs(at[1] - target[1])) <= (agent.profile.waypointArrivalRadius ?? 0)
  }
  private route(agent: Agent, origin: Position, target: Position, arrivalRadius = 0): Position[] {
    const withinLeash = arrivalRadius > 0 ? (x: number, y: number) => distance([x, y], agent.profile.home) <= agent.profile.leash : undefined
    if (this.navigation) return this.navigation.findPath(agent.entity, origin, target, true, arrivalRadius, withinLeash)
    if (arrivalRadius > 0) return findAiDoorPath(this.map, origin, target, () => false, arrivalRadius, withinLeash)
    return this.map.pathFind.findPath(new Location(origin), new Location(target)).map(point => [point.x, point.y])
  }
  /** Reservations remain hard collision even when the host permits a closed
   * portal to appear in a plan. Opening never permits diagonal corner cutting. */
  private planningBlocked(agent: Agent, brain: Brain, target: Position, playerReserved: ReadonlySet<string>): boolean {
    if (!this.blocked(target, brain.location, brain.id, playerReserved)) return false
    return !this.navigation || distance(target, brain.location) !== 1 || !this.inBounds(target) ||
      this.isReserved(target, brain.id) || playerReserved.has(key(target)) ||
      !this.navigation.canPlan(agent.entity, ...target)
  }
  /** Spacing goals are transient. Stable intent identity is the leader ID, never its moving coordinates. */
  private followStep(agent: Agent, brain: Brain, leader: Position, playerReserved: ReadonlySet<string>): Position | null {
    const spacing = this.companion(agent)!.followDistance, goals: Position[] = []
    for (let x = -spacing; x <= spacing; x++) {
      for (let y = -spacing; y <= spacing; y++) {
        if (Math.abs(x) + Math.abs(y) !== spacing) continue
        const goal: Position = [leader[0] + x, leader[1] + y]
        if (this.inBounds(goal) && !this.map.isTileBlocked(...goal) && !this.isReserved(goal, brain.id) &&
          !playerReserved.has(key(goal))) goals.push(goal)
      }
    }
    goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
    const start = goals.length ? brain.followSearchOffset % goals.length : 0, limit = Math.min(8, goals.length)
    for (let attempt = 0; attempt < limit; attempt++) {
      const goal = goals[(start + attempt) % goals.length]
      const path = this.route(agent, brain.location, goal)
      const next = path[1]
      if (next && path.length <= 128 && validPosition(next) &&
        Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
        distance(next, leader) >= spacing && !this.planningBlocked(agent, brain, next, playerReserved)) {
        brain.followSearchOffset = 0; return next
      }
    }
    brain.followSearchOffset = goals.length ? (start + limit) % goals.length : 0
    return null
  }
  /** Investigation navigates only to an observed point. Occupied points may be
   * inspected from a cardinal neighbor; no current hidden target pose is queried. */
  private investigationStep(agent: Agent, brain: Brain, remembered: Position, playerReserved: ReadonlySet<string>): Position | null {
    const goals: Position[] = [[...remembered], [remembered[0] - 1, remembered[1]], [remembered[0], remembered[1] - 1],
      [remembered[0], remembered[1] + 1], [remembered[0] + 1, remembered[1]]]
    goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
    for (const goal of goals) {
      if (!this.inBounds(goal) || distance(goal, agent.profile.home) > agent.profile.leash || this.map.isTileBlocked(...goal) ||
        this.isReserved(goal, brain.id) || playerReserved.has(key(goal))) continue
      const path = this.route(agent, brain.location, goal), next = path[1]
      if (next && path.length <= 128 && validPosition(next) && distance(next, agent.profile.home) <= agent.profile.leash &&
        Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
        !this.planningBlocked(agent, brain, next, playerReserved)) return next
    }
    return null
  }
  /** Occupancy, sector membership and location writes commit together. The
   * headless authority has no renderer sector callbacks or legacy AI systems. */
  private placement(states: ReadonlyMap<string, Position>): Transaction {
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
        if (current !== undefined && (typeof current !== 'object' || Array.isArray(current))) invalid('NPC occupancy bucket')
        buckets.set(tile, { ...current as Record<string, AuthorityEntity> | undefined })
      }
      return buckets.get(tile)!
    }
    for (const [id, target] of states) {
      const entity = this.agents.get(id)!.entity, origin = position(entity)
      const map = this.map as PlacementMap
      if (map.getSectorFromLocation !== undefined) {
        if (typeof map.getSectorFromLocation !== 'function') invalid('NPC sector registry')
        const sourceSector = map.getSectorFromLocation(new Location(origin)), targetSector = map.getSectorFromLocation(new Location(target))
        if (!sourceSector || !targetSector || !(sourceSector.entities instanceof Map) || !(targetSector.entities instanceof Map) ||
          sourceSector.entities.get(entity.id) !== entity) invalid('NPC source sector membership')
        if (sourceSector !== targetSector) {
          if (targetSector.entities.has(entity.id)) invalid('NPC destination sector membership')
          sectorEntities(sourceSector).delete(entity.id)
          sectorEntities(targetSector).set(entity.id, entity)
        }
      }
      if (samePosition(origin, target)) continue
      const sourceTile = this.map.getTile(...origin), targetTile = this.map.getTile(...target)
      if (!sourceTile || !targetTile || bucket(sourceTile)[entity.id] !== entity) invalid('NPC source occupancy')
      delete bucket(sourceTile)[entity.id]
      bucket(targetTile)[entity.id] = entity
      writes.push([entity.base.location, 'x', target[0]], [entity.base.location, 'y', target[1]])
    }
    for (const [tile, values] of buckets) writes.push([tile, 'Npc', values])
    for (const [sector, entities] of sectors) writes.push([sector, 'entities', entities])
    return prepareOwnWrites(writes)
  }
  tick(nowMs: number, canRun: (id: string) => boolean, playerReserved: Position | null, playerRoute: readonly Position[] = []): boolean {
    if (!Array.isArray(playerRoute) || !playerRoute.every(validPosition) || (playerReserved !== null && !validPosition(playerReserved))) invalid('player route reservations')
    // The whole accepted player route has priority over new NPC steps. Protecting
    // only its next tile lets a faster follower occupy a later tile and stop it.
    const reservations = new Set(playerRoute.map(key))
    if (playerReserved) reservations.add(key(playerReserved))
    if (this.disposed) return false
    if (!integer(nowMs) || nowMs < this.clockMs) invalid('clock moved backwards')
    const clockAdvanced = nowMs > this.clockMs
    this.clockMs = nowMs
    let changed = false
    for (const agent of this.agents.values()) {
      const old = agent.brain, brain = clone(old), { profile, entity } = agent
      let doorActionProcessed = false
      const cancel = () => { brain.movement = null; brain.pendingDoor = null }
      const context = { nowMs, facts: this.facts(agent, brain, nowMs), host: { move: (): BehaviorStatus => {
        const patrolling = brain.selection?.intentId === 'patrol', following = brain.selection?.intentId === 'follow', fighting = brain.selection?.intentId === 'fight', investigating = brain.selection?.intentId === 'investigate' || fighting, leader = following ? this.availableLeader(agent) : null
        if (this.combat?.busy(brain.id)) { cancel(); return 'running' }
        const leaderPosition = leader && position(leader), spacing = this.companion(agent)?.followDistance ?? 1
        const target = following ? null : this.target(agent, brain)
        if (following && (!leaderPosition || distance(brain.location, leaderPosition) <= spacing)) {
          cancel(); return leaderPosition ? 'success' : 'failure'
        }
        if (target && (patrolling ? this.patrolArrived(agent, brain) : samePosition(brain.location, target) || (investigating && distance(brain.location, target) <= 1))) { cancel(); return 'success' }
        if (brain.movement) {
          const segment = brain.movement
          if (leaderPosition && distance(segment.to, leaderPosition) < spacing) {
            cancel(); brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'leader-approached'; return 'failure'
          }
          if (this.blocked(segment.to, brain.location, brain.id, reservations)) {
            cancel(); brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'route-blocked'; return 'failure'
          }
          if (nowMs - segment.startedAtMs < profile.stepGameMs) return 'running'
          brain.location = [...segment.to]; brain.movement = null
          if (following) brain.followSearchOffset = 0
          // Commit at most one tile per actor/tick; never catch up through a crowd.
          return leaderPosition ? (distance(brain.location, leaderPosition) <= spacing ? 'success' : 'running') :
            target && (patrolling ? this.patrolArrived(agent, brain) : samePosition(brain.location, target) || (investigating && distance(brain.location, target) <= 1)) ? 'success' : 'running'
        }
        const path = target && !investigating ? this.route(agent, brain.location, target, patrolling ? profile.waypointArrivalRadius ?? 0 : 0) : []
        const next = leaderPosition ? this.followStep(agent, brain, leaderPosition, reservations) :
          investigating && target ? this.investigationStep(agent, brain, target, reservations) : path[1]
        if (!next || path.length > 128 || !validPosition(next) || Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) !== 1 ||
          this.planningBlocked(agent, brain, next, reservations) || (patrolling && !!profile.waypointArrivalRadius && distance(next, profile.home) > profile.leash)) {
          cancel(); brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'no-safe-route'; return 'failure'
        }
        if (brain.pendingDoor) {
          const pending = brain.pendingDoor, live = this.navigation?.doorAt(entity, ...pending.location)
          // Replan against fresh follow goals/knowledge before using an old door.
          if (!samePosition(next, pending.location) || !live || live.id !== pending.id || !samePosition(live.location, pending.location) ||
            distance(brain.location, pending.location) !== 1 || brain.selection?.intentId !== pending.intentId || brain.selection.targetKey !== pending.targetKey) {
            brain.pendingDoor = null; agent.interruption = 'door-route-changed'; return 'running'
          }
          // Same-clock interaction synchronization cannot execute a just-staged task.
          if (!clockAdvanced) return 'running'
          brain.pendingDoor = null; doorActionProcessed = true
          const result = this.navigation!.ensureOpen(entity, live)
          if (result.code) {
            brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = `door:${result.code}`; return 'failure'
          }
          // Scripts may remove, disable or replace this NPC or its heartbeat.
          if (!this.registeredAgent(agent) || entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
            (entity.scriptOff ?? entity.base.flags.has('Off')) || !canRun(brain.id)) {
            cancel(); agent.interruption = 'authority-gate'; return 'failure'
          }
          return 'running'
        }
        if (this.map.isTileBlocked(...next)) {
          const door = this.navigation?.doorAt(entity, ...next)
          if (!door || !brain.selection || distance(brain.location, next) !== 1 || !samePosition(door.location, next)) {
            brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'no-safe-door'; return 'failure'
          }
          brain.pendingDoor = { ...clone(door), intentId: brain.selection.intentId, targetKey: brain.selection.targetKey }
          return 'running'
        }
        brain.movement = { from: [...brain.location], to: [...next], startedAtMs: nowMs }; return 'running'
      }, strike: (): BehaviorStatus => {
        if (!profile.combat || !this.facts(agent, brain, nowMs).fighting) return 'failure'
        if (this.combat!.busy(brain.id)) return 'running'
        // Navigation is staged in this working brain until the end of the tick.
        // Resolve a strike only after that placement has actually committed.
        if (!samePosition(position(entity), brain.location)) return 'running'
        cancel()
        return this.combat!.strike(brain.id, profile.combat.targetId) ? 'success' : 'failure'
      }, cancel } }
      const interrupt = (reason: string) => {
        if (brain.selection) abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, reason)
        brain.selection = null; brain.memory = createTreeMemory(); cancel(); brain.nextThinkMs = nowMs
        agent.interruption = reason
      }
      try {
        if (brain.lastSeen && (brain.lastSeen.expiresAtMs <= nowMs || !this.perceptionTarget(agent, brain.lastSeen.targetId))) {
          const reason = brain.lastSeen.expiresAtMs <= nowMs ? 'sighting-expired' : 'sighting-target-invalid'
          brain.lastSeen = null; brain.visible = false
          if (brain.selection?.intentId === 'investigate') interrupt(reason)
        }
        const allowed = (!this.dynamicCatalog.has(brain.id) || this.dynamicBindings.get(brain.id)?.state === 'following') &&
          brain.fault === null && this.registeredAgent(agent) && !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')) && canRun(brain.id) && (!profile.combat || this.combat?.available(brain.id)) &&
          (brain.order.kind !== 'follow' || this.availableLeader(agent) !== null)
        if (!allowed) {
          if (brain.selection) abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'authority-gate')
          brain.selection = null; brain.memory = createTreeMemory(); cancel(); brain.nextThinkMs = nowMs
          if (old.selection || old.movement || old.pendingDoor) agent.interruption = 'authority-gate'
        } else {
          if (profile.perception && brain.order.kind === 'patrol' && nowMs >= brain.nextSenseMs) {
            const oldKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null, oldVisible = brain.visible
            this.sense(agent, brain, nowMs)
            const newKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null
            if (oldKey !== newKey || oldVisible !== brain.visible) brain.nextThinkMs = nowMs
          }
          if (brain.selection?.intentId === 'investigate' && (!this.facts(agent, brain, nowMs).investigation ||
            !brain.lastSeen || brain.selection.targetKey !== sightingKey(brain.lastSeen))) interrupt('sighting-changed')
          if (brain.selection?.intentId === 'fight' && !this.facts(agent, brain, nowMs).fighting) interrupt('combat-sighting-lost')
          if (nowMs >= brain.nextThinkMs || brain.selection === null) {
            // Original waypoint reconsideration advances at most once, before
            // choosing a new goal. Do not collapse duplicate/overlapping points
            // or interrupt an authored dwell that is already in progress.
            if (profile.waypointArrivalRadius && brain.order.kind === 'patrol' && nowMs >= brain.blockedUntilMs && distance(brain.location, profile.home) <= profile.leash &&
              (!brain.selection || ['patrol', 'idle'].includes(brain.selection.intentId)) &&
              !patrolDwelling(brain.memory) && this.patrolArrived(agent, brain)) {
              if (brain.selection) abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'waypoint-arrived')
              brain.selection = null; brain.memory = createTreeMemory(); cancel()
              brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
            }
            const facts = this.facts(agent, brain, nowMs), score = (value: number) => [{ id: 'priority', weight: 1, score: () => value }]
            agent.evaluations = evaluateUtility<Facts, Position>([
              { intentId: 'fight', targetKey: `enemy:${profile.combat?.targetId ?? 'unavailable'}`, target: brain.lastSeen?.position ?? brain.location,
                gates: [{ id: 'observed-enemy', reason: 'A visible active enemy within the post is required', allows: f => f.order === 'patrol' && f.ready && f.fighting && f.distanceHome <= profile.leash && !f.returning }], considerations: score(0.92) },
              { intentId: 'return-to-post', targetKey: key(profile.home), target: profile.home,
                gates: [{ id: 'outside-post', reason: 'Patrol order and an outside post are required', allows: f => f.order === 'patrol' && f.ready && (f.distanceHome > profile.leash || (f.returning && f.distanceHome > 0)) }], considerations: score(0.95) },
              { intentId: 'patrol', targetKey: key(profile.waypoints[brain.waypointIndex]), target: profile.waypoints[brain.waypointIndex],
                gates: [{ id: 'within-post', reason: 'Patrol order within post and ready navigation are required', allows: f => f.order === 'patrol' && f.ready && f.distanceHome <= profile.leash && !f.returning }], considerations: score(0.6) },
              { intentId: 'follow', targetKey: `leader:${this.companion(agent)?.ownerId ?? 'unavailable'}`, target: this.availableLeader(agent) ? position(this.availableLeader(agent)!) : brain.location,
                gates: [{ id: 'leader-spacing', reason: 'A follow order and a distant available leader are required', allows: f => f.order === 'follow' && f.ready && f.leaderAvailable && f.distanceLeader > (this.companion(agent)?.followDistance ?? 1) }], considerations: score(0.9) },
              { intentId: 'investigate', targetKey: brain.lastSeen ? sightingKey(brain.lastSeen) : 'sighting:unavailable', target: brain.lastSeen?.position ?? brain.location,
                gates: [{ id: 'remembered-point', reason: 'A lost, unconsumed sighting within the home leash and a patrol order are required',
                  allows: f => f.order === 'patrol' && f.ready && f.investigation && f.distanceHome <= profile.leash && !f.returning }], considerations: score(0.85) },
              { intentId: 'idle', targetKey: 'self', target: brain.location, considerations: score(0.05) },
            ], facts)
            const decision = selectUtility(agent.evaluations, brain.selection, nowMs, { switchMargin: profile.switchMargin, minCommitmentMs: profile.minCommitGameMs })
            if (decision.switched && brain.selection) { abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'intent-changed'); brain.memory = createTreeMemory() }
            brain.selection = decision.selection; brain.nextThinkMs = nowMs + profile.thinkGameMs
          }
          if (brain.selection) {
            const intent = brain.selection.intentId
            const result = tickBehaviorTree(agent.trees.get(intent)!, brain.memory, context, { nodeBudget: 32 })
            if (result.status !== 'running') {
              if (result.status === 'success' && intent === 'patrol' && !profile.waypointArrivalRadius && samePosition(brain.location, profile.waypoints[brain.waypointIndex])) brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
              if (result.status === 'success' && intent === 'investigate' && brain.lastSeen) brain.consumedGeneration = brain.lastSeen.generation
              brain.selection = null; brain.memory = createTreeMemory(); cancel(); brain.nextThinkMs = nowMs + profile.thinkGameMs
            }
          }
        }
        // A scripted door/combat callback may have committed a party transition
        // or stopped this exact brain. Its transaction wins over this older
        // working copy; never revive a canceled follow/Wait/door reservation.
        if (agent.brain !== old || this.agents.get(brain.id) !== agent) {
          changed ||= old.movement !== null || !samePosition(old.location, agent.brain.location)
          continue
        }
        // A removed or pooled instance may now own different coordinates and
        // occupancy. Cancel its old brain without writing through the stale binding.
        if (!doorActionProcessed && this.registeredAgent(agent)) this.placement(new Map([[brain.id, brain.location]])).apply()
        agent.brain = brain
        changed ||= (old.movement !== null && clockAdvanced) || !samePosition(old.location, brain.location) || JSON.stringify(old.movement) !== JSON.stringify(brain.movement)
      } catch (error) {
        // Navigation progress lives in the working brain. Door actions commit in
        // the host transaction and skip placement; other faults discard staged
        // motion, release its reservation and stop this NPC safely.
        const lastSeen = old.lastSeen && old.lastSeen.expiresAtMs > nowMs ? old.lastSeen : null
        agent.brain = { ...old, lastSeen, visible: !!lastSeen && old.visible, selection: null, memory: createTreeMemory(), movement: null, pendingDoor: null,
          fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096) }
        agent.interruption = 'fault'; changed ||= old.movement !== null
        console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
      }
    }
    this.revision++
    return changed
  }
  /** An interaction can stop its target immediately without ticking unrelated
   * NPCs or advancing time while serving a private dialogue read. */
  cancel(objectId: string | undefined, reason: string): boolean {
    const agent = objectId && this.agents.get(objectId)
    if (!agent) return false
    const brain = clone(agent.brain), moved = brain.movement !== null
    if (brain.selection) abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory,
      { nowMs: this.clockMs, facts: this.facts(agent, brain, this.clockMs), host: {
        move: () => 'failure', strike: () => 'failure', cancel: () => { brain.movement = null; brain.pendingDoor = null },
      } }, reason)
    brain.selection = null; brain.memory = createTreeMemory(); brain.movement = null; brain.pendingDoor = null; brain.nextThinkMs = this.clockMs
    agent.brain = brain; agent.interruption = reason
    this.revision++
    return moved
  }
  snapshots() {
    return [...this.agents.values()].map(({ brain, profile }) => ({ id: brain.id, location: [...brain.location],
      movement: brain.movement ? { from: [...brain.movement.from], to: [...brain.movement.to],
        elapsedMs: Math.floor(Math.max(0, this.clockMs - brain.movement.startedAtMs) / GAME_TIME_SCALE), durationMs: profile.stepGameMs / GAME_TIME_SCALE } : null }))
  }
  diagnostics() { return [...this.agents.values()].map(agent => ({ id: agent.brain.id, intent: clone(agent.brain.selection),
    task: clone(agent.brain.memory), scores: clone(agent.evaluations), interruption: agent.interruption, fault: agent.brain.fault,
    lastSeen: clone(agent.brain.lastSeen), visible: agent.brain.visible, nextSenseMs: agent.brain.nextSenseMs, consumedGeneration: agent.brain.consumedGeneration })) }
  snapshot(): AuthorityAiSnapshot { return { version: this.dynamicCatalog.size ? 5 : 4, clockMs: this.clockMs, brains: [...this.agents.values()].map(agent => clone(agent.brain)),
    ...(this.dynamicCatalog.size ? { dynamicFollowers: this.followerRows() } : {}) } }
  prepareRestore(value: unknown, clockMs: number, candidateParty?: PartySnapshot, mode: 'local' | 'external' = 'local'): PreparedAiRestore {
    if (mode !== 'local' && mode !== 'external') invalid('checkpoint placement mode')
    const dynamic = this.dynamicCatalog.size > 0
    if (!exactKeys(value, dynamic ? ['version', 'clockMs', 'brains', 'dynamicFollowers'] : ['version', 'clockMs', 'brains']) ||
      value.version !== (dynamic ? 5 : 4) || value.clockMs !== clockMs || !integer(clockMs) || clockMs < 0 ||
      !Array.isArray(value.brains) || value.brains.length !== this.agents.size) invalid('checkpoint clock/catalog')
    const bindings = dynamic ? this.followersFromParty(candidateParty!) : new Map<string, DynamicFollowerBinding>()
    if (dynamic) {
      const raw = value as Record<string, unknown>
      if (!Array.isArray(raw.dynamicFollowers) || raw.dynamicFollowers.some(row => !exactKeys(row, ['objectId', 'leaderId', 'state'])) ||
        JSON.stringify(raw.dynamicFollowers.map(row => ({ objectId: row.objectId, leaderId: row.leaderId, state: row.state }))) !==
        JSON.stringify(this.followerRows(bindings))) invalid('checkpoint dynamic follower catalog/membership')
    }
    const candidates = new Map<string, Brain>(), reservations: Position[] = []
    for (const raw of value.brains) {
      if (!exactKeys(raw, BRAIN_KEYS) || typeof raw.id !== 'string' || !this.agents.has(raw.id) || candidates.has(raw.id)) invalid('checkpoint brain identity')
      const agent = this.agents.get(raw.id)!, profile = agent.profile
      if (!this.registeredAgent(agent)) invalid('checkpoint NPC identity')
      if (!validPosition(raw.location) || !this.inBounds(raw.location) || !integer(raw.waypointIndex) || raw.waypointIndex < 0 || raw.waypointIndex >= profile.waypoints.length ||
        ![raw.nextThinkMs, raw.blockedUntilMs].every(time => integer(time) && time >= 0 && time <= clockMs + 600000) ||
        !integer(raw.followSearchOffset) || raw.followSearchOffset < 0 || raw.followSearchOffset >= 4 * (this.companion(agent, bindings)?.followDistance ?? 1) ||
        (raw.fault !== null && (typeof raw.fault !== 'string' || raw.fault.length > 4096))) invalid('checkpoint brain data')
      const order = this.validateOrder(agent, raw.order, bindings), selection = validateUtilitySelection(raw.selection, clockMs)
      const binding = bindings.get(raw.id)
      if (binding && (binding.state === 'unaffiliated' ? order.kind !== 'patrol' :
        order.kind !== (binding.state === 'following' ? 'follow' : 'wait')) ||
        (binding && binding.state !== 'following' && (selection !== null || raw.movement !== null || raw.pendingDoor !== null))) invalid('checkpoint inactive dynamic follower')
      const perception = this.validatePerception(agent, raw, clockMs)
      if (order.kind !== 'follow' && raw.followSearchOffset !== 0) invalid('checkpoint inactive follow search')
      const expectedTarget = selection?.intentId === 'idle' ? 'self' : selection?.intentId === 'follow' ? `leader:${this.companion(agent, bindings)?.ownerId}` :
        selection?.intentId === 'fight' ? `enemy:${profile.combat?.targetId}` :
        selection?.intentId === 'investigate' && perception.lastSeen ? sightingKey(perception.lastSeen) :
        key(selection?.intentId === 'patrol' ? profile.waypoints[raw.waypointIndex] : profile.home)
      if (selection && (!agent.trees.has(selection.intentId) || selection.targetKey !== expectedTarget ||
        (selection.intentId === 'follow' ? order.kind !== 'follow' : selection.intentId !== 'idle' && order.kind !== 'patrol'))) invalid('checkpoint intent target')
      if (selection?.intentId === 'investigate' && (!perception.lastSeen || perception.visible || perception.lastSeen.generation <= perception.consumedGeneration ||
        distance(perception.lastSeen.position, profile.home) > profile.leash || distance(raw.location, profile.home) > profile.leash)) invalid('checkpoint investigation')
      if (selection?.intentId === 'fight' && (!profile.combat || !perception.visible || perception.lastSeen?.targetId !== profile.combat.targetId ||
        distance(perception.lastSeen.position, profile.home) > profile.leash || distance(raw.location, profile.home) > profile.leash)) invalid('checkpoint combat intent')
      const memory = selection ? validateTreeMemory(agent.trees.get(selection.intentId)!, raw.memory, clockMs) : validateTreeMemory(agent.trees.get('idle')!, raw.memory, clockMs)
      if (!selection && Object.keys(memory.active).length) invalid('orphaned task progress')
      if (patrolDwelling(memory) && !this.patrolArrived(agent, { waypointIndex: raw.waypointIndex, location: raw.location })) invalid('checkpoint waypoint wait')
      if (raw.movement !== null) {
        const segment = raw.movement
        if (!exactKeys(segment, ['from', 'to', 'startedAtMs']) || !validPosition(segment.from) || !validPosition(segment.to) || !this.inBounds(segment.to) ||
          !samePosition(raw.location, segment.from) || Math.max(Math.abs(segment.to[0] - segment.from[0]), Math.abs(segment.to[1] - segment.from[1])) !== 1 ||
          !integer(segment.startedAtMs) || segment.startedAtMs < 0 || segment.startedAtMs > clockMs || clockMs - segment.startedAtMs >= profile.stepGameMs ||
          !selection || !['return-to-post', 'patrol', 'follow', 'investigate', 'fight'].includes(selection.intentId) ||
          !Object.keys(memory.active).some(id => id === 'return.move' || id === 'patrol.move' || id === 'follow.move' || id === 'investigate.move' || id === 'fight.move') ||
          ((selection.intentId === 'investigate' || (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) && distance(segment.to, profile.home) > profile.leash)) invalid('checkpoint movement')
        reservations.push([...segment.to])
      }
      if (raw.pendingDoor !== null) {
        const pending = raw.pendingDoor
        if (!this.navigation || !exactKeys(pending, ['id', 'location', 'intentId', 'targetKey']) ||
          typeof pending.id !== 'string' || !pending.id.length || pending.id.length > 1024 || !validPosition(pending.location) || !this.inBounds(pending.location) ||
          !selection || !['return-to-post', 'patrol', 'follow', 'investigate', 'fight'].includes(selection.intentId) ||
          pending.intentId !== selection.intentId || pending.targetKey !== selection.targetKey || distance(raw.location, pending.location) !== 1 || raw.movement !== null ||
          !Object.keys(memory.active).some(id => id === 'return.move' || id === 'patrol.move' || id === 'follow.move' || id === 'investigate.move' || id === 'fight.move') ||
          ((selection.intentId === 'investigate' || (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) && distance(pending.location, profile.home) > profile.leash)) invalid('checkpoint pending door')
      }
      if (raw.fault !== null && (selection || raw.movement || raw.pendingDoor)) invalid('faulted active brain')
      candidates.set(raw.id, clone({ ...raw, selection, memory, order, ...perception }) as unknown as Brain)
    }
    const positions = new Map([...candidates].map(([id, brain]) => [id, brain.location]))
    const placement = mode === 'local' ? this.placement(positions) : { apply() {}, rollback() {} }
    const external = [...positions].map(([id, point]) => {
      const agent = this.agents.get(id)!, entity = agent.entity
      return { id, point: [...point] as Position, agent, entity, entityId: entity.id, base: entity.base, prototype: entity.base.prototype, npc: entity.npc, critter: entity.critter }
    })
    const old = this.snapshot(), oldBindings = this.dynamicBindings, expected = this.revision
    let applied = false, appliedRevision = -1
    return { positions, reservations, pendingDoors: [...candidates.values()].flatMap(brain => brain.pendingDoor ? [{ id: brain.pendingDoor.id, location: [...brain.pendingDoor.location] as Position, actorId: brain.id }] : []), segments: [...candidates.values()].flatMap(brain => brain.movement ? [{ id: brain.id, from: [...brain.movement.from] as Position, to: [...brain.movement.to] as Position }] : []),
      apply: () => {
        if (this.disposed || applied || this.revision !== expected) invalid('stale prepared AI restore')
        if (mode === 'external') for (const row of external) {
          const { entity } = row, tile = this.map.getTile(...row.point), map = this.map as PlacementMap
          if (this.agents.get(row.id) !== row.agent || !this.registeredAgent(row.agent) || entity.id !== row.entityId || entity.base !== row.base ||
            entity.base.prototype !== row.prototype || entity.npc !== row.npc || entity.critter !== row.critter || !samePosition(position(entity), row.point) ||
            !tile?.type || (tile.Npc as Record<string, AuthorityEntity> | undefined)?.[row.entityId] !== entity) invalid('unplaced external AI restore')
          if (map.getSectorFromLocation !== undefined) {
            if (typeof map.getSectorFromLocation !== 'function') invalid('external AI restore sector registry')
            const sector = map.getSectorFromLocation(new Location(row.point))
            if (!sector || !(sector.entities instanceof Map) || sector.entities.get(row.entityId) !== entity) invalid('external AI restore sector membership')
          }
        }
        placement.apply(); for (const [id, brain] of candidates) this.agents.get(id)!.brain = clone(brain)
        this.dynamicBindings = bindings; this.clockMs = clockMs; this.revision++; appliedRevision = this.revision; applied = true
      },
      rollback: () => {
        if (!applied) return
        if (this.disposed || this.revision !== appliedRevision) invalid('superseded AI restore rollback')
        placement.rollback(); for (const brain of old.brains) this.agents.get(brain.id)!.brain = brain
        this.dynamicBindings = oldBindings; this.clockMs = old.clockMs; this.revision++; applied = false
      },
    }
  }
  private validatePerception(agent: Agent, raw: Record<string, unknown>, clockMs: number): Pick<Brain, 'lastSeen' | 'visible' | 'nextSenseMs' | 'consumedGeneration' | 'sightingGeneration'> {
    const profile = agent.profile.perception
    if (typeof raw.visible !== 'boolean' || !integer(raw.nextSenseMs) || raw.nextSenseMs < 0 || raw.nextSenseMs > clockMs + (profile?.senseGameMs ?? 0) ||
      !integer(raw.consumedGeneration) || raw.consumedGeneration < 0 || !integer(raw.sightingGeneration) || raw.sightingGeneration < raw.consumedGeneration) invalid('checkpoint perception counters')
    if (!profile) {
      if (raw.lastSeen !== null || raw.visible || raw.nextSenseMs !== 0 || raw.consumedGeneration !== 0 || raw.sightingGeneration !== 0) invalid('checkpoint absent perception')
      return { lastSeen: null, visible: false, nextSenseMs: 0, consumedGeneration: 0, sightingGeneration: 0 }
    }
    let lastSeen: Sighting | null = null
    if (raw.lastSeen !== null) {
      const seen = raw.lastSeen
      if (!exactKeys(seen, ['targetId', 'position', 'seenAtMs', 'expiresAtMs', 'generation']) || typeof seen.targetId !== 'string' ||
        !profile.targetIds.includes(seen.targetId) || !this.registeredLeader(seen.targetId) || !validPosition(seen.position) || !this.inBounds(seen.position) ||
        !integer(seen.seenAtMs) || seen.seenAtMs < 0 || seen.seenAtMs > clockMs || !integer(seen.expiresAtMs) || seen.expiresAtMs !== seen.seenAtMs + profile.lastSeenGameMs ||
        seen.expiresAtMs <= clockMs || !integer(seen.generation) || seen.generation < 1 || seen.generation !== raw.sightingGeneration) invalid('checkpoint sighting')
      lastSeen = clone(seen) as unknown as Sighting
    } else if (raw.visible) invalid('checkpoint visible sighting')
    return { lastSeen, visible: raw.visible as boolean, nextSenseMs: raw.nextSenseMs as number,
      consumedGeneration: raw.consumedGeneration as number, sightingGeneration: raw.sightingGeneration as number }
  }
  private validateOrder(agent: Agent, value: unknown, bindings = this.dynamicBindings): CompanionOrder {
    if (exactKeys(value, ['kind']) && value.kind === 'patrol') return { kind: 'patrol' }
    if (!exactKeys(value, ['kind', 'leaderId']) || !['follow', 'wait'].includes(value.kind as string) || typeof value.leaderId !== 'string' ||
      value.leaderId !== this.companion(agent, bindings)?.ownerId || !this.registeredLeader(value.leaderId)) invalid('checkpoint companion order')
    return { kind: value.kind as 'follow' | 'wait', leaderId: value.leaderId }
  }
  dispose() { this.disposed = true; this.revision++; this.agents.clear(); this.dynamicBindings.clear() }
}
