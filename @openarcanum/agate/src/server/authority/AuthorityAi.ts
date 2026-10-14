import Location from '../../shared/Location'
import { compileBehaviorTree, createTreeMemory, tickBehaviorTree, abortBehaviorTree, validateTreeMemory,
  evaluateUtility, selectUtility, validateUtilitySelection, type BehaviorTreeMemory, type CompiledBehaviorTree,
  type UtilitySelection, type UtilityEvaluation, type BehaviorStatus } from '../../shared/ai'
import { exactKeys, integer, validPosition, position, samePosition, type AuthorityMap, type AuthorityEntity,
  failure, type Outcome, type Position, type Transaction, type AuthorityTile } from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'

interface Profile {
  id: string; objectId: string; home: Position; waypoints: Position[]; stepGameMs: number;
  waypointWaitGameMs: number; thinkGameMs: number; leash: number; switchMargin: number; minCommitGameMs: number
  companion?: { ownerId: string; label: string; followDistance: number; commandRange: number }
}
export type CompanionOrderKind = 'patrol' | 'follow' | 'wait'
export type CompanionOrder = { kind: 'patrol' } | { kind: 'follow' | 'wait'; leaderId: string }
export interface CompanionCandidate {
  id: string; label: string; ownerId: string; order: CompanionOrderKind; location: Position;
  commandRange: number; available: boolean; reason: string | null
}
interface Segment { from: Position; to: Position; startedAtMs: number }
interface Brain {
  id: string; location: Position; waypointIndex: number; selection: UtilitySelection | null;
  memory: BehaviorTreeMemory; movement: Segment | null; nextThinkMs: number; blockedUntilMs: number; fault: string | null; order: CompanionOrder;
  /** Continue a bounded failed spacing search instead of permanently starving later goals. */
  followSearchOffset: number
}
export interface AuthorityAiSnapshot { version: 2; clockMs: number; brains: Brain[] }
export interface PreparedAiRestore extends Transaction { positions: ReadonlyMap<string, Position>; reservations: readonly Position[]; segments: readonly { id: string; from: Position; to: Position }[] }
interface Facts { returning: boolean; distanceHome: number; ready: boolean; order: CompanionOrderKind; leaderAvailable: boolean; distanceLeader: number }
interface TaskHost { move(): BehaviorStatus; cancel(): void }
type Tree = CompiledBehaviorTree<Facts, TaskHost>
interface Agent { entity: AuthorityEntity; profile: Profile; brain: Brain; trees: ReadonlyMap<string, Tree>; evaluations: UtilityEvaluation<Position>[]; interruption: string | null }
const GAME_TIME_SCALE = 8
const distance = (a: Position, b: Position) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
const key = (value: Position) => value.join(',')
const clone = <T>(value: T): T => structuredClone(value)
function invalid(message: string): never { throw new Error(`Invalid AI state: ${message}`) }
const PROFILE_KEYS = ['id', 'objectId', 'home', 'waypoints', 'stepGameMs', 'waypointWaitGameMs', 'thinkGameMs', 'leash', 'switchMargin', 'minCommitGameMs'] as const
const BRAIN_KEYS = ['id', 'location', 'waypointIndex', 'selection', 'memory', 'movement', 'nextThinkMs', 'blockedUntilMs', 'fault', 'order', 'followSearchOffset'] as const

function trees(profile: Profile): ReadonlyMap<string, Tree> {
  const movement = (id: string) => ({ kind: 'action' as const, id,
    tick: ({ host }: { host: TaskHost }) => ({ status: host.move() }),
    abort: ({ host }: { host: TaskHost }) => host.cancel() })
  return new Map<string, Tree>([
    ['return-to-post', compileBehaviorTree<Facts, TaskHost>(movement('return.move'))],
    ['follow', compileBehaviorTree<Facts, TaskHost>(movement('follow.move'))],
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
  private readonly leaders: ReadonlyMap<string, AuthorityEntity>
  constructor(private readonly map: AuthorityMap, rules: unknown, leaders: ReadonlyMap<string, AuthorityEntity> = new Map()) {
    this.leaders = new Map(leaders)
    const objects = new Map([...map.entityManager.entities.values()].filter(entity => entity.sourcePath).map(entity => [entity.sourcePath, entity]))
    if (rules === null) {
      if ([...objects.values()].some(entity => entity.npc?.aiProfile)) invalid('NPC opts into an absent profile catalog')
      return
    }
    if (!exactKeys(rules, ['format', 'version', 'profiles']) || rules.format !== 'openarcanum-ai-profiles' || rules.version !== 1 ||
      !Array.isArray(rules.profiles) || rules.profiles.length > 128) invalid('profile catalog')
    const ids = new Set<string>()
    for (const raw of rules.profiles) {
      const profileKeys = raw && typeof raw === 'object' && Object.hasOwn(raw, 'companion') ? [...PROFILE_KEYS, 'companion'] as const : PROFILE_KEYS
      if (!exactKeys(raw, profileKeys) || typeof raw.id !== 'string' || !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(raw.id) ||
        ids.has(raw.id) || typeof raw.objectId !== 'string' || this.agents.has(raw.objectId) || !validPosition(raw.home) ||
        !Array.isArray(raw.waypoints) || raw.waypoints.length < 1 || raw.waypoints.length > 64 || !raw.waypoints.every(validPosition) ||
        ![raw.stepGameMs, raw.waypointWaitGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(value => integer(value) && value >= 0 && value <= 600000) ||
        ((raw.stepGameMs as number) % 8) !== 0 || (raw.stepGameMs as number) < 80 || (raw.thinkGameMs as number) < 80 || !integer(raw.leash) || raw.leash < 1 || raw.leash > 32 ||
        typeof raw.switchMargin !== 'number' || !Number.isFinite(raw.switchMargin) || raw.switchMargin < 0 || raw.switchMargin > 1) invalid('profile definition')
      const profile = clone(raw) as unknown as Profile, entity = objects.get(profile.objectId)
      if (Object.hasOwn(raw, 'companion')) {
        const companion = raw.companion
        if (!exactKeys(companion, ['ownerId', 'label', 'followDistance', 'commandRange']) ||
          typeof companion.ownerId !== 'string' || !companion.ownerId.length || companion.ownerId.length > 256 ||
          typeof companion.label !== 'string' || !companion.label.trim() || companion.label.length > 80 || /[\x00-\x1f\x7f]/.test(companion.label) ||
          !integer(companion.followDistance) || companion.followDistance < 1 || companion.followDistance > 3 ||
          !integer(companion.commandRange) || companion.commandRange < 1 || companion.commandRange > 32 ||
          !this.registeredLeader(companion.ownerId)) invalid('companion definition')
      }
      if (!entity || entity.map !== map || entity.base.type !== 'Npc' || entity.npc?.aiProfile !== profile.id ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) || distance(position(entity), profile.home) > 32) invalid('profile object')
      for (const target of [profile.home, ...profile.waypoints]) {
        const tile = map.getTile(...target)
        if (!this.inBounds(target) || !tile?.type || tile.blocked || distance(target, profile.home) > profile.leash) invalid('profile destination')
      }
      ids.add(profile.id)
      this.agents.set(profile.objectId, { entity, profile, trees: trees(profile), evaluations: [], interruption: null,
        brain: { id: profile.objectId, location: position(entity), waypointIndex: 0, selection: null, memory: createTreeMemory(),
          movement: null, nextThinkMs: 0, blockedUntilMs: 0, fault: null, order: { kind: 'patrol' }, followSearchOffset: 0 } })
    }
    for (const entity of objects.values()) if (entity.npc?.aiProfile && !this.agents.has(entity.sourcePath)) invalid('unbound profile object')
    this.agents = new Map([...this.agents].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  }
  private inBounds(value: Position) { return value[0] >= 0 && value[1] >= 0 && value[0] < this.map.width * 64 && value[1] < this.map.height * 64 }
  private registeredLeader(id: string): AuthorityEntity | null {
    const leader = this.leaders.get(id)
    return leader && this.map.entityManager.entities.get(id) === leader && leader.id === id &&
      leader.base.type === 'Pc' && leader.map === this.map ? leader : null
  }
  private availableLeader(agent: Agent): AuthorityEntity | null {
    const leader = agent.profile.companion && this.registeredLeader(agent.profile.companion.ownerId)
    return leader && !leader.base.flags.hasAny(['Inventory', 'Destroyed']) && !(leader.scriptOff ?? leader.base.flags.has('Off')) ? leader : null
  }
  private registeredAgent(agent: Agent): boolean {
    const entity = agent.entity
    return !this.disposed && this.map.entityManager.entities.get(entity.id) === entity && entity.sourcePath === agent.brain.id &&
      entity.map === this.map && entity.base.type === 'Npc' && entity.npc?.aiProfile === agent.profile.id
  }
  private unavailableReason(agent: Agent): string | null {
    if (agent.brain.fault !== null) return 'The companion AI is halted'
    if (!this.registeredAgent(agent) || agent.entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))) return 'The companion is unavailable'
    if (!this.availableLeader(agent)) return 'The companion leader is unavailable'
    return null
  }
  companionCandidates(actorId: string): CompanionCandidate[] {
    return [...this.agents.values()].filter(agent => agent.profile.companion?.ownerId === actorId).map(agent => {
      const companion = agent.profile.companion!, reason = this.unavailableReason(agent)
      return { id: agent.brain.id, label: companion.label, ownerId: companion.ownerId, order: agent.brain.order.kind,
        location: [...agent.brain.location], commandRange: companion.commandRange, available: reason === null, reason }
    })
  }
  /** The server validates role, fresh state, command range and script/dialogue gates first. */
  issueOrder(objectId: string, actorId: string, kind: CompanionOrderKind): Outcome<{ changed: boolean }> {
    const agent = this.agents.get(objectId), companion = agent?.profile.companion
    if (!agent || !companion) return failure('UNKNOWN_COMPANION', 'This NPC does not accept companion orders')
    if (companion.ownerId !== actorId) return failure('FORBIDDEN', 'Only this companion\'s leader can give orders')
    if (!['patrol', 'follow', 'wait'].includes(kind)) return failure('INVALID_COMMAND', 'Unknown companion order')
    const reason = this.unavailableReason(agent)
    if (reason) return failure('COMPANION_UNAVAILABLE', reason)
    if (agent.brain.order.kind === kind) return { changed: false }
    this.cancel(objectId, `order:${kind}`)
    const brain = clone(agent.brain)
    brain.order = kind === 'patrol' ? { kind: 'patrol' } : { kind, leaderId: actorId }
    brain.blockedUntilMs = 0; brain.nextThinkMs = this.clockMs; brain.followSearchOffset = 0
    agent.brain = brain
    return { changed: true }
  }
  private facts(agent: Agent, brain: Brain, now: number): Facts {
    const leader = this.availableLeader(agent)
    return { returning: brain.selection?.intentId === 'return-to-post', distanceHome: distance(brain.location, agent.profile.home), ready: now >= brain.blockedUntilMs,
      order: brain.order.kind, leaderAvailable: leader !== null, distanceLeader: leader ? distance(brain.location, position(leader)) : Number.MAX_SAFE_INTEGER }
  }
  private target(agent: Agent, brain: Brain): Position {
    return brain.selection?.intentId === 'return-to-post' ? agent.profile.home :
      brain.selection?.intentId === 'patrol' ? agent.profile.waypoints[brain.waypointIndex] : brain.location
  }
  isReserved(target: Position, exceptId?: string): boolean {
    return [...this.agents.values()].some(agent => agent.entity.sourcePath !== exceptId && !!agent.brain.movement && samePosition(agent.brain.movement.to, target))
  }
  private blocked(target: Position, origin: Position, id: string, playerReserved: Position | null): boolean {
    if (!this.inBounds(target) || this.map.isTileBlocked(...target) || this.isReserved(target, id) || (playerReserved && samePosition(target, playerReserved))) return true
    // A diagonal must not cut through either orthogonal obstacle/reservation.
    if (target[0] !== origin[0] && target[1] !== origin[1]) {
      return [[origin[0], target[1]], [target[0], origin[1]]].some(point => this.map.isTileBlocked(point[0], point[1]) || this.isReserved(point as Position, id) || (playerReserved && samePosition(point as Position, playerReserved)))
    }
    return false
  }
  /** Spacing goals are transient. Stable intent identity is the leader ID, never its moving coordinates. */
  private followStep(agent: Agent, brain: Brain, leader: Position, playerReserved: Position | null): Position | null {
    const spacing = agent.profile.companion!.followDistance, goals: Position[] = []
    for (let x = -spacing; x <= spacing; x++) {
      for (let y = -spacing; y <= spacing; y++) {
        if (Math.abs(x) + Math.abs(y) !== spacing) continue
        const goal: Position = [leader[0] + x, leader[1] + y]
        if (this.inBounds(goal) && !this.map.isTileBlocked(...goal) && !this.isReserved(goal, brain.id) &&
          !(playerReserved && samePosition(goal, playerReserved))) goals.push(goal)
      }
    }
    goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
    const start = goals.length ? brain.followSearchOffset % goals.length : 0, limit = Math.min(8, goals.length)
    for (let attempt = 0; attempt < limit; attempt++) {
      const goal = goals[(start + attempt) % goals.length]
      const path = this.map.pathFind.findPath(new Location(brain.location), new Location(goal))
      const next = path[1] && [path[1].x, path[1].y] as Position
      if (next && path.length <= 128 && validPosition(next) &&
        Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
        distance(next, leader) >= spacing && !this.blocked(next, brain.location, brain.id, playerReserved)) {
        brain.followSearchOffset = 0; return next
      }
    }
    brain.followSearchOffset = goals.length ? (start + limit) % goals.length : 0
    return null
  }
  /** Occupancy and location writes are preflighted and committed together. The
   * headless authority has no renderer sector callbacks or legacy AI systems. */
  private placement(states: ReadonlyMap<string, Position>): Transaction {
    const buckets = new Map<AuthorityTile, Record<string, AuthorityEntity>>()
    const writes: Parameters<typeof prepareOwnWrites>[0] = []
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
      if (samePosition(origin, target)) continue
      const sourceTile = this.map.getTile(...origin), targetTile = this.map.getTile(...target)
      if (!sourceTile || !targetTile || bucket(sourceTile)[entity.id] !== entity) invalid('NPC source occupancy')
      delete bucket(sourceTile)[entity.id]
      bucket(targetTile)[entity.id] = entity
      writes.push([entity.base.location, 'x', target[0]], [entity.base.location, 'y', target[1]])
    }
    for (const [tile, values] of buckets) writes.push([tile, 'Npc', values])
    return prepareOwnWrites(writes)
  }
  tick(nowMs: number, canRun: (id: string) => boolean, playerReserved: Position | null): boolean {
    if (this.disposed) return false
    if (!integer(nowMs) || nowMs < this.clockMs) invalid('clock moved backwards')
    const clockAdvanced = nowMs > this.clockMs
    this.clockMs = nowMs
    let changed = false
    for (const agent of this.agents.values()) {
      const old = agent.brain, brain = clone(old), { profile, entity } = agent
      const cancel = () => { brain.movement = null }
      const context = { nowMs, facts: this.facts(agent, brain, nowMs), host: { move: (): BehaviorStatus => {
        const following = brain.selection?.intentId === 'follow', leader = following ? this.availableLeader(agent) : null
        const leaderPosition = leader && position(leader), spacing = profile.companion?.followDistance ?? 1
        const target = following ? null : this.target(agent, brain)
        if (following && (!leaderPosition || distance(brain.location, leaderPosition) <= spacing)) {
          cancel(); return leaderPosition ? 'success' : 'failure'
        }
        if (target && samePosition(brain.location, target)) { cancel(); return 'success' }
        if (brain.movement) {
          const segment = brain.movement
          if (leaderPosition && distance(segment.to, leaderPosition) < spacing) {
            cancel(); brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'leader-approached'; return 'failure'
          }
          if (this.blocked(segment.to, brain.location, brain.id, playerReserved)) {
            cancel(); brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'route-blocked'; return 'failure'
          }
          if (nowMs - segment.startedAtMs < profile.stepGameMs) return 'running'
          brain.location = [...segment.to]; brain.movement = null
          if (following) brain.followSearchOffset = 0
          // Commit at most one tile per actor/tick; never catch up through a crowd.
          return leaderPosition ? (distance(brain.location, leaderPosition) <= spacing ? 'success' : 'running') :
            target && samePosition(brain.location, target) ? 'success' : 'running'
        }
        const path = target ? this.map.pathFind.findPath(new Location(brain.location), new Location(target)) : []
        const next = leaderPosition ? this.followStep(agent, brain, leaderPosition, playerReserved) : path[1] && [path[1].x, path[1].y] as Position
        if (!next || path.length > 128 || Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) !== 1 || this.blocked(next, brain.location, brain.id, playerReserved)) {
          brain.blockedUntilMs = nowMs + profile.thinkGameMs; agent.interruption = 'no-safe-route'; return 'failure'
        }
        brain.movement = { from: [...brain.location], to: next, startedAtMs: nowMs }; return 'running'
      }, cancel } }
      try {
        const allowed = brain.fault === null && this.registeredAgent(agent) && !entity.base.flags.hasAny(['Destroyed', 'Inventory']) &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')) && canRun(brain.id) &&
          (brain.order.kind !== 'follow' || this.availableLeader(agent) !== null)
        if (!allowed) {
          if (brain.selection) abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'authority-gate')
          brain.selection = null; brain.memory = createTreeMemory(); cancel(); brain.nextThinkMs = nowMs
          if (old.selection || old.movement) agent.interruption = 'authority-gate'
        } else {
          if (nowMs >= brain.nextThinkMs || brain.selection === null) {
            const facts = this.facts(agent, brain, nowMs), score = (value: number) => [{ id: 'priority', weight: 1, score: () => value }]
            agent.evaluations = evaluateUtility<Facts, Position>([
              { intentId: 'return-to-post', targetKey: key(profile.home), target: profile.home,
                gates: [{ id: 'outside-post', reason: 'Patrol order and an outside post are required', allows: f => f.order === 'patrol' && f.ready && (f.distanceHome > profile.leash || (f.returning && f.distanceHome > 0)) }], considerations: score(0.95) },
              { intentId: 'patrol', targetKey: key(profile.waypoints[brain.waypointIndex]), target: profile.waypoints[brain.waypointIndex],
                gates: [{ id: 'within-post', reason: 'Patrol order within post and ready navigation are required', allows: f => f.order === 'patrol' && f.ready && f.distanceHome <= profile.leash && !f.returning }], considerations: score(0.6) },
              { intentId: 'follow', targetKey: `leader:${profile.companion?.ownerId ?? 'unavailable'}`, target: this.availableLeader(agent) ? position(this.availableLeader(agent)!) : brain.location,
                gates: [{ id: 'leader-spacing', reason: 'A follow order and a distant available leader are required', allows: f => f.order === 'follow' && f.ready && f.leaderAvailable && f.distanceLeader > (profile.companion?.followDistance ?? 1) }], considerations: score(0.9) },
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
              if (result.status === 'success' && intent === 'patrol' && samePosition(brain.location, profile.waypoints[brain.waypointIndex])) brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
              brain.selection = null; brain.memory = createTreeMemory(); cancel(); brain.nextThinkMs = nowMs + profile.thinkGameMs
            }
          }
        }
        // A removed or pooled instance may now own different coordinates and
        // occupancy. Cancel its old brain without writing through the stale binding.
        if (this.registeredAgent(agent)) this.placement(new Map([[brain.id, brain.location]])).apply()
        agent.brain = brain
        changed ||= (old.movement !== null && clockAdvanced) || !samePosition(old.location, brain.location) || JSON.stringify(old.movement) !== JSON.stringify(brain.movement)
      } catch (error) {
        // Task callbacks only modify the working brain. A fault discards all
        // staged effects, releases its reservation and stops this NPC safely.
        agent.brain = { ...old, selection: null, memory: createTreeMemory(), movement: null,
          fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096) }
        agent.interruption = 'fault'; changed ||= old.movement !== null
        console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
      }
    }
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
        move: () => 'failure', cancel: () => { brain.movement = null },
      } }, reason)
    brain.selection = null; brain.memory = createTreeMemory(); brain.movement = null; brain.nextThinkMs = this.clockMs
    agent.brain = brain; agent.interruption = reason
    return moved
  }
  snapshots() {
    return [...this.agents.values()].map(({ brain, profile }) => ({ id: brain.id, location: [...brain.location],
      movement: brain.movement ? { from: [...brain.movement.from], to: [...brain.movement.to],
        elapsedMs: Math.floor(Math.max(0, this.clockMs - brain.movement.startedAtMs) / GAME_TIME_SCALE), durationMs: profile.stepGameMs / GAME_TIME_SCALE } : null }))
  }
  diagnostics() { return [...this.agents.values()].map(agent => ({ id: agent.brain.id, intent: clone(agent.brain.selection),
    task: clone(agent.brain.memory), scores: clone(agent.evaluations), interruption: agent.interruption, fault: agent.brain.fault })) }
  snapshot(): AuthorityAiSnapshot { return { version: 2, clockMs: this.clockMs, brains: [...this.agents.values()].map(agent => clone(agent.brain)) } }
  prepareRestore(value: unknown, clockMs: number): PreparedAiRestore {
    if (!exactKeys(value, ['version', 'clockMs', 'brains']) || value.version !== 2 || value.clockMs !== clockMs || !integer(clockMs) || clockMs < 0 ||
      !Array.isArray(value.brains) || value.brains.length !== this.agents.size) invalid('checkpoint clock/catalog')
    const candidates = new Map<string, Brain>(), reservations: Position[] = []
    for (const raw of value.brains) {
      if (!exactKeys(raw, BRAIN_KEYS) || typeof raw.id !== 'string' || !this.agents.has(raw.id) || candidates.has(raw.id)) invalid('checkpoint brain identity')
      const agent = this.agents.get(raw.id)!, profile = agent.profile
      if (!this.registeredAgent(agent)) invalid('checkpoint NPC identity')
      if (!validPosition(raw.location) || !this.inBounds(raw.location) || !integer(raw.waypointIndex) || raw.waypointIndex < 0 || raw.waypointIndex >= profile.waypoints.length ||
        ![raw.nextThinkMs, raw.blockedUntilMs].every(time => integer(time) && time >= 0 && time <= clockMs + 600000) ||
        !integer(raw.followSearchOffset) || raw.followSearchOffset < 0 || raw.followSearchOffset >= 4 * (profile.companion?.followDistance ?? 1) ||
        (raw.fault !== null && (typeof raw.fault !== 'string' || raw.fault.length > 4096))) invalid('checkpoint brain data')
      const order = this.validateOrder(agent, raw.order), selection = validateUtilitySelection(raw.selection, clockMs)
      if (order.kind !== 'follow' && raw.followSearchOffset !== 0) invalid('checkpoint inactive follow search')
      const expectedTarget = selection?.intentId === 'idle' ? 'self' : selection?.intentId === 'follow' ? `leader:${profile.companion?.ownerId}` :
        key(selection?.intentId === 'patrol' ? profile.waypoints[raw.waypointIndex] : profile.home)
      if (selection && (!agent.trees.has(selection.intentId) || selection.targetKey !== expectedTarget ||
        (selection.intentId === 'follow' ? order.kind !== 'follow' : selection.intentId !== 'idle' && order.kind !== 'patrol'))) invalid('checkpoint intent target')
      const memory = selection ? validateTreeMemory(agent.trees.get(selection.intentId)!, raw.memory, clockMs) : validateTreeMemory(agent.trees.get('idle')!, raw.memory, clockMs)
      if (!selection && Object.keys(memory.active).length) invalid('orphaned task progress')
      if (raw.movement !== null) {
        const segment = raw.movement
        if (!exactKeys(segment, ['from', 'to', 'startedAtMs']) || !validPosition(segment.from) || !validPosition(segment.to) || !this.inBounds(segment.to) ||
          !samePosition(raw.location, segment.from) || Math.max(Math.abs(segment.to[0] - segment.from[0]), Math.abs(segment.to[1] - segment.from[1])) !== 1 ||
          !integer(segment.startedAtMs) || segment.startedAtMs < 0 || segment.startedAtMs > clockMs || clockMs - segment.startedAtMs >= profile.stepGameMs ||
          !selection || !['return-to-post', 'patrol', 'follow'].includes(selection.intentId) ||
          !Object.keys(memory.active).some(id => id === 'return.move' || id === 'patrol.move' || id === 'follow.move')) invalid('checkpoint movement')
        reservations.push([...segment.to])
      }
      if (raw.fault !== null && (selection || raw.movement)) invalid('faulted active brain')
      candidates.set(raw.id, clone({ ...raw, selection, memory, order }) as unknown as Brain)
    }
    const positions = new Map([...candidates].map(([id, brain]) => [id, brain.location]))
    const placement = this.placement(positions), old = this.snapshot()
    return { positions, reservations, segments: [...candidates.values()].flatMap(brain => brain.movement ? [{ id: brain.id, from: [...brain.movement.from] as Position, to: [...brain.movement.to] as Position }] : []),
      apply: () => { placement.apply(); for (const [id, brain] of candidates) this.agents.get(id)!.brain = clone(brain); this.clockMs = clockMs },
      rollback: () => { placement.rollback(); for (const brain of old.brains) this.agents.get(brain.id)!.brain = brain; this.clockMs = old.clockMs },
    }
  }
  private validateOrder(agent: Agent, value: unknown): CompanionOrder {
    if (exactKeys(value, ['kind']) && value.kind === 'patrol') return { kind: 'patrol' }
    if (!exactKeys(value, ['kind', 'leaderId']) || !['follow', 'wait'].includes(value.kind as string) || typeof value.leaderId !== 'string' ||
      value.leaderId !== agent.profile.companion?.ownerId || !this.registeredLeader(value.leaderId)) invalid('checkpoint companion order')
    return { kind: value.kind as 'follow' | 'wait', leaderId: value.leaderId }
  }
  dispose() { this.disposed = true; this.agents.clear() }
}
