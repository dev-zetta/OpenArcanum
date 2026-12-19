// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as planningOwn,
  readAuthorityRawPlanningMap as planningMap,
  readAuthorityRawPlanningArray as planningArray,
  readAuthorityRawPlanningRecord as planningRecord,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { prepareExactWrites } from './InventoryOwnership'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { exactKeys, integer, failure, type Failure, type Transaction } from './AuthorityTypes'

/** Original ai_check_follow return identities. Admission has no side effects. */
export enum PartyAdmissionCode {
  Allowed = 0,
  AlignmentTooGood = 1,
  AlignmentTooBad = 2,
  Reaction = 3,
  ExistingLeader = 4,
  Capacity = 5,
  NoFollowers = 6,
  Level = 7,
}
export interface PartyAdmissionPacket {
  reactionThreshold: number
  tooGoodTolerance: number
  tooBadTolerance: number
  joinLevelOffset: number
}
/** These values come from reviewed authority services. This kernel does not
 * invent reaction, training, spell ownership, or raw/racial character stats. */
export interface PartySocialFacts {
  leaderCharisma: number
  leaderAlignment: number
  leaderLevel: number
  baseMaxFollowers: number
  persuasionTraining: number
  npcAlignment: number
  npcLevel: number
  reaction: number
  packet: PartyAdmissionPacket
  existingLeaderCharisma: number | null
  mindControlled: boolean
  controllerId: string | null
}
export interface PartyAdmissionInput extends PartySocialFacts {
  leaderId: string
  existingLeader: { id: string; pcLeaderId: string | null } | null
  forcedFollower: boolean
  countedFollowers: number
  ignoreCapacity: boolean
}

const i32 = (value: unknown): value is number => integer(value) && value >= -2147483648 && value <= 2147483647
const validId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 256 && !/[\x00-\x1f\x7f]/.test(value)
const gameTime = (value: unknown): value is number => integer(value) && value >= 0
function invalid(detail: string): never {
  throw new Error(`Invalid party ${detail}`)
}
function socialFacts(value: PartySocialFacts): void {
  if (
    !value ||
    ![
      value.leaderCharisma,
      value.leaderAlignment,
      value.leaderLevel,
      value.npcAlignment,
      value.npcLevel,
      value.reaction,
    ].every(i32) ||
    !integer(value.baseMaxFollowers) ||
    value.baseMaxFollowers < 0 ||
    value.baseMaxFollowers > 2147483646 ||
    !integer(value.persuasionTraining) ||
    value.persuasionTraining < 0 ||
    value.persuasionTraining > 3 ||
    (value.existingLeaderCharisma !== null && !i32(value.existingLeaderCharisma)) ||
    typeof value.mindControlled !== 'boolean' ||
    (value.controllerId !== null && !validId(value.controllerId)) ||
    !value.packet ||
    ![
      value.packet.reactionThreshold,
      value.packet.tooGoodTolerance,
      value.packet.tooBadTolerance,
      value.packet.joinLevelOffset,
    ].every(i32)
  )
    invalid('admission facts')
}
/** stat_max_followers includes one extra slot at Persuasion Expert and Master.
 * Its input explicitly excludes training, preventing accidental double counting. */
export function partyFollowerCapacity(baseMaxFollowers: number, persuasionTraining: number): number {
  if (
    !integer(baseMaxFollowers) ||
    baseMaxFollowers < 0 ||
    baseMaxFollowers > 2147483646 ||
    !integer(persuasionTraining) ||
    persuasionTraining < 0 ||
    persuasionTraining > 3
  )
    invalid('follower capacity')
  return baseMaxFollowers + (persuasionTraining >= 2 ? 1 : 0)
}
/** Verified original order: mind control, Master bypass to capacity, competing
 * leader, forced follower, reaction, alignment, level, then ordinary capacity.
 * Arithmetic in original signed INT32 comparisons wraps at the same boundary. */
export function checkPartyAdmission(input: PartyAdmissionInput): PartyAdmissionCode {
  socialFacts(input)
  if (
    !validId(input.leaderId) ||
    (input.existingLeader !== null &&
      (!validId(input.existingLeader.id) ||
        (input.existingLeader.pcLeaderId !== null && !validId(input.existingLeader.pcLeaderId)))) ||
    typeof input.forcedFollower !== 'boolean' ||
    typeof input.ignoreCapacity !== 'boolean' ||
    !integer(input.countedFollowers) ||
    input.countedFollowers < 0
  )
    invalid('admission input')
  if (
    input.mindControlled &&
    (input.controllerId === input.leaderId ||
      (input.controllerId === null && input.existingLeader !== null && input.existingLeader.pcLeaderId !== null))
  )
    return PartyAdmissionCode.Allowed
  if (input.persuasionTraining < 3) {
    if (input.existingLeader && input.existingLeader.id !== input.leaderId) {
      if (input.existingLeaderCharisma === null) invalid('existing leader charisma')
      if (input.leaderCharisma <= input.existingLeaderCharisma) return PartyAdmissionCode.ExistingLeader
    }
    if (input.forcedFollower) return PartyAdmissionCode.Allowed
    if (input.reaction <= input.packet.reactionThreshold) return PartyAdmissionCode.Reaction
    if (input.npcAlignment < input.leaderAlignment) {
      if (((input.leaderAlignment - input.npcAlignment) | 0) > input.packet.tooGoodTolerance)
        return PartyAdmissionCode.AlignmentTooGood
    } else if (((input.npcAlignment - input.leaderAlignment) | 0) > input.packet.tooBadTolerance)
      return PartyAdmissionCode.AlignmentTooBad
    if (input.npcLevel >= ((input.leaderLevel + input.packet.joinLevelOffset) | 0)) return PartyAdmissionCode.Level
  }
  if (!input.ignoreCapacity) {
    const maximum = partyFollowerCapacity(input.baseMaxFollowers, input.persuasionTraining)
    if (maximum === 0) return PartyAdmissionCode.NoFollowers
    if (input.countedFollowers >= maximum) return PartyAdmissionCode.Capacity
  }
  return PartyAdmissionCode.Allowed
}

export interface PartyActorDefinition {
  readonly id: string
  readonly type: 'Pc' | 'Npc'
}
export type PartyMemberState = 'unaffiliated' | 'following' | 'waiting'
export interface PartyMember {
  readonly id: string
  readonly leaderId: string | null
  readonly state: PartyMemberState
  readonly forcedFollower: boolean
  readonly jilted: boolean
  readonly waitDeadlineGameMs: number | null
}
export interface PartyLeader {
  readonly id: string
  readonly followers: readonly string[]
}
export interface PartySnapshot {
  readonly version: 1
  readonly leaders: readonly PartyLeader[]
  readonly members: readonly PartyMember[]
}
/** JO/UW with a nonzero argument preflights social/level restrictions while
 * ignoring capacity, then uses the original forced follow operation. Direct
 * force bypasses admission altogether. These are deliberately separate modes. */
export type PartyJoinMode = 'normal' | 'dialogue-ignore-capacity' | 'force'
export interface PartyWaitFacts {
  readonly nowGameMs: number
  readonly npcWaitIndex: number
  readonly leaderExtraordinaryCharisma: boolean
  readonly persuasionTraining: number
  readonly mindControlled: boolean
}
export interface PartyDismissFacts {
  readonly leaderExtraordinaryCharisma: boolean
  readonly resolvedMindControl: boolean
}
export interface PartyJiltFacts {
  readonly nowGameMs: number
  readonly leaderCharisma: number
  readonly racialCharismaMaximum: number
}
export type PartyOperation =
  | {
      readonly kind: 'join'
      readonly npcId: string
      readonly leaderId: string
      readonly mode: 'force'
      readonly facts?: never
    }
  | {
      readonly kind: 'join'
      readonly npcId: string
      readonly leaderId: string
      readonly mode: 'normal' | 'dialogue-ignore-capacity'
      readonly facts: PartySocialFacts
    }
  | { readonly kind: 'unwait'; readonly npcId: string; readonly mode: 'force'; readonly facts?: never }
  | {
      readonly kind: 'unwait'
      readonly npcId: string
      readonly mode: 'normal' | 'dialogue-ignore-capacity'
      readonly facts: PartySocialFacts
    }
  | { readonly kind: 'wait'; readonly npcId: string; readonly facts: PartyWaitFacts }
  | { readonly kind: 'dismiss'; readonly npcId: string; readonly force: true; readonly facts?: never }
  | { readonly kind: 'dismiss'; readonly npcId: string; readonly force: false; readonly facts: PartyDismissFacts }
  /** Voluntary native noncombat departure sets Jilted without the waiting
   * timeout's reaction penalty. The caller owns admission and animation gates. */
  | { readonly kind: 'depart'; readonly npcId: string; readonly facts: PartyDismissFacts }
  | { readonly kind: 'jilt'; readonly npcId: string; readonly facts: PartyJiltFacts }
export interface PartyReactionEffect {
  readonly kind: 'reaction'
  readonly npcId: string
  readonly leaderId: string
  readonly delta: number
}
export interface PreparedPartyTransition extends Transaction {
  readonly code?: undefined
  readonly message?: undefined
  readonly admissionCode?: undefined
  readonly before: PartySnapshot
  readonly candidate: PartySnapshot
  readonly changed: boolean
  /** Apply these through the caller's same authority transaction. */
  readonly effects: readonly PartyReactionEffect[]
}
export interface PartyFailure extends Failure {
  readonly admissionCode?: PartyAdmissionCode
}
export type PartyPreparation = PreparedPartyTransition | PartyFailure
export interface PartyMembershipDraft {
  snapshot(): PartySnapshot
  member(id: string): PartyMember | null
  leaderId(id: string): string | null
  pcLeaderId(id: string): string | null
  isJilted(id: string): boolean
  activeFollowers(id: string): readonly string[]
  countedFollowers(id: string): number
  operate(operation: PartyOperation): PartyFailure | null
  readonly effects: readonly PartyReactionEffect[]
  prepare(): PreparedPartyTransition
}
type MutableMember = { -readonly [K in keyof PartyMember]: PartyMember[K] }
interface Draft {
  leaders: Map<string, string[]>
  members: Map<string, MutableMember>
}
/** Genuine Party owner/facade only. This capsule supplies no Party operation. */
export interface PartyPlanningLeader {
  readonly profile: 'party-planning-leader-v1'
  readonly version: 1
}
export interface PartyPlanningLeaderValues {
  readonly candidatePcLeaderId: string | null
  readonly committedPcLeaderId: string | null
  readonly phase: 'unsealed' | 'prepared' | 'applied' | 'undone'
}
interface PartyPlanningCurrent {
  actors: ReadonlyMap<string, 'Pc' | 'Npc'>
  ids: readonly string[]
  npcIds: readonly string[]
  state: PartySnapshot
  generation: number
}
interface PartyPlanningDraftRecord {
  readonly before: PartySnapshot
  readonly generation: number
  readonly pending: Draft
  phase: PartyPlanningLeaderValues['phase']
  failed: boolean
  after?: PartySnapshot
}
interface PartyPlanningLeaderWork {
  readonly raw: AuthorityRawPlanningData
  readonly before: WeakRef<PartySnapshot>
  readonly generation: number
  readonly draft: WeakRef<PartyMembershipDraft> | null
  readonly pending: WeakRef<PartyPlanningDraftRecord> | null
  readonly id: string
  readonly candidatePcLeaderId: string | null
}
const partyPlanningWeakGet = WeakMap.prototype.get,
  partyPlanningWeakSet = WeakMap.prototype.set,
  partyPlanningWeakDelete = WeakMap.prototype.delete,
  partyPlanningDeref = WeakRef.prototype.deref,
  partyPlanningDescriptor = Object.getOwnPropertyDescriptor,
  partyPlanningPrototype = Object.getPrototypeOf,
  partyPlanningHasOwn = Object.hasOwn,
  partyPlanningFreeze = Object.freeze,
  partyPlanningMapGet = Map.prototype.get,
  partyPlanningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function partyPlanningFail(detail: string): never {
  throw new Error('Invalid party planning ' + detail)
}
function partyPlanningCheck(value: unknown, detail: string): asserts value {
  if (!value) partyPlanningFail(detail)
}
function partyPlanningData(input: object, key: PropertyKey): unknown {
  partyPlanningCheck(!types.isProxy(input), 'Proxy DATA refused')
  const d = partyPlanningDescriptor(input, key)
  partyPlanningCheck(d && partyPlanningHasOwn(d, 'value'), 'own DATA required')
  return d.value
}
function partyPlanningMember(raw: AuthorityRawPlanningData, row: unknown): void {
  partyPlanningCheck(row && typeof row === 'object' && !types.isProxy(row), 'member DATA required')
  const fields = planningRecord(raw, row)
  partyPlanningCheck(fields.length === 6, 'member fields changed')
  const id = planningOwn(raw, row, 'id'),
    leader = planningOwn(raw, row, 'leaderId'),
    state = planningOwn(raw, row, 'state'),
    forced = planningOwn(raw, row, 'forcedFollower'),
    jilted = planningOwn(raw, row, 'jilted'),
    wait = planningOwn(raw, row, 'waitDeadlineGameMs')
  partyPlanningCheck(
    typeof id === 'string' &&
      (leader === null || typeof leader === 'string') &&
      (state === 'unaffiliated' || state === 'following' || state === 'waiting') &&
      typeof forced === 'boolean' &&
      typeof jilted === 'boolean' &&
      (wait === null || (typeof wait === 'number' && wait >= 0 && wait % 1 === 0)),
    'primitive member required',
  )
}
function partyPlanningSnapshot(raw: AuthorityRawPlanningData, value: PartySnapshot): void {
  partyPlanningCheck(planningOwn(raw, value, 'version') === 1, 'snapshot version')
  const leaders = planningArray(raw, planningOwn(raw, value, 'leaders')),
    members = planningArray(raw, planningOwn(raw, value, 'members'))
  for (let i = 0; i < leaders.length; i++) {
    const row = leaders[i]
    partyPlanningCheck(row && typeof row === 'object' && typeof planningOwn(raw, row, 'id') === 'string', 'leader DATA')
    const ids = planningArray(raw, planningOwn(raw, row, 'followers'))
    for (let j = 0; j < ids.length; j++) partyPlanningCheck(typeof ids[j] === 'string', 'follower identity')
  }
  for (let i = 0; i < members.length; i++) partyPlanningMember(raw, members[i])
}
/** Exact native owned state only: no ordinary member/snapshot/pcLeader callback. */
function partyPlanningAncestor(
  actors: ReadonlyMap<string, 'Pc' | 'Npc'>,
  snapshot: PartySnapshot | Draft,
  id: string,
  pending = false,
): string | null {
  const current = (memberId: string): string | null => {
    if (!pending) {
      const rows = partyPlanningData(snapshot, 'members') as readonly PartyMember[],
        count = partyPlanningData(rows, 'length') as number
      for (let i = 0; i < count; i++) {
        const row = partyPlanningData(rows, String(i)) as PartyMember
        if (partyPlanningData(row, 'id') === memberId) return partyPlanningData(row, 'leaderId') as string | null
      }
      return null
    }
    const row = partyPlanningMapGet.call((snapshot as Draft).members, memberId) as MutableMember | undefined
    return row ? (partyPlanningData(row, 'leaderId') as string | null) : null
  }
  let leader = current(id),
    remaining = pending
      ? (partyPlanningMapSize.call((snapshot as Draft).members) as number)
      : (partyPlanningData(partyPlanningData(snapshot, 'members') as object, 'length') as number)
  while (leader !== null) {
    partyPlanningCheck(remaining-- > 0, 'membership cycle')
    if (partyPlanningMapGet.call(actors, leader) === 'Pc') return leader
    leader = current(leader)
  }
  return null
}
const WAIT_DURATIONS_GAME_MS: readonly number[] = Object.freeze([0, 900000, 7200000, 86400000, 604800000, 2592000000])

/** A world-owned identity ledger. Membership changes only replace immutable
 * snapshots; they never replace NPC objects, move actors, or touch ECS flags.
 * The caller stages those effects with this transition and rolls both back. */
export default class PartyMembership {
  private actors: ReadonlyMap<string, 'Pc' | 'Npc'>
  private ids: readonly string[]
  private npcIds: readonly string[]
  private state: PartySnapshot
  private generation = 0
  private readonly fixedActors: readonly PartyActorDefinition[]
  #planningCurrent!: PartyPlanningCurrent
  #planningDrafts = new WeakMap<PartyMembershipDraft, PartyPlanningDraftRecord>()
  #planningLeaders = new WeakMap<PartyPlanningLeader, PartyPlanningLeaderWork>()

  constructor(actors: readonly PartyActorDefinition[], initial?: unknown) {
    if (!Array.isArray(actors) || !actors.length || actors.length > 65536) invalid('actor registry')
    const registry = new Map<string, 'Pc' | 'Npc'>()
    for (const actor of actors) {
      if (
        !exactKeys(actor, ['id', 'type']) ||
        !validId(actor.id) ||
        (actor.type !== 'Pc' && actor.type !== 'Npc') ||
        registry.has(actor.id)
      )
        invalid('actor registry')
      registry.set(actor.id, actor.type)
    }
    this.actors = registry
    this.fixedActors = Object.freeze(actors.map(actor => Object.freeze({ ...actor })))
    this.ids = Object.freeze([...registry.keys()].sort())
    this.npcIds = Object.freeze(this.ids.filter(id => registry.get(id) === 'Npc'))
    this.state = this.readSnapshot(
      initial ?? {
        version: 1,
        leaders: this.ids.map(id => ({ id, followers: [] })),
        members: this.npcIds.map(id => ({
          id,
          leaderId: null,
          state: 'unaffiliated',
          forcedFollower: false,
          jilted: false,
          waitDeadlineGameMs: null,
        })),
      },
    )
    this.#planningRefresh()
  }
  /** Complete additional NPC universe. Fixed actors and their state survive;
   * callers supply source baselines for inactive generated rows on restore. */
  prepareActorUniverse(
    additional: readonly PartyActorDefinition[],
    value?: unknown,
  ): PreparedPartyTransition & PreparedScriptParticipant {
    if (!Array.isArray(additional) || additional.length + this.fixedActors.length > 65536)
      invalid('additional actor registry')
    const actors = new Map(this.fixedActors.map(actor => [actor.id, actor.type] as const))
    for (const actor of additional) {
      if (!exactKeys(actor, ['id', 'type']) || !validId(actor.id) || actor.type !== 'Npc' || actors.has(actor.id))
        invalid('additional actor registry')
      actors.set(actor.id, 'Npc')
    }
    const ids = Object.freeze([...actors.keys()].sort()),
      npcIds = Object.freeze(ids.filter(id => actors.get(id) === 'Npc')),
      before = this.state
    const candidate = this.readSnapshot(
      value ?? {
        version: 1,
        leaders: ids.map(id => before.leaders.find(row => row.id === id) ?? { id, followers: [] }),
        members: npcIds.map(
          id =>
            before.members.find(row => row.id === id) ?? {
              id,
              leaderId: null,
              state: 'unaffiliated',
              forcedFollower: false,
              jilted: false,
              waitDeadlineGameMs: null,
            },
        ),
      },
      actors,
      ids,
      npcIds,
    )
    const generation = this.generation
    const writes = prepareExactWrites(
      [
        [this, 'actors', actors],
        [this, 'ids', ids],
        [this, 'npcIds', npcIds],
        [this, 'state', candidate],
        [this, 'generation', generation + 1],
      ],
      () => {},
      () => {},
    )
    let applied = false,
      finished = false,
      published = false
    const preflightRollback = () => {
      if (published) invalid('published actor universe')
      if (applied) writes.preflight(true)
    }
    return Object.freeze({
      before,
      candidate,
      changed: JSON.stringify(before) !== JSON.stringify(candidate),
      effects: Object.freeze([]),
      apply: () => {
        if (applied || finished) invalid('replayed actor universe')
        try {
          writes.preflight(false)
          writes.apply()
          this.#planningRefresh()
          applied = true
        } catch (error) {
          finished = true
          throw error
        }
      },
      preflightRollback,
      rollback: () => {
        preflightRollback()
        if (applied) {
          writes.rollback()
          this.generation = generation + 2
          this.#planningRefresh()
          applied = false
        }
        finished = true
      },
      discard: () => {
        if (applied) invalid('unreverted actor universe')
        finished = true
      },
      publish: () => {
        if (!applied || finished) invalid('uncommitted actor universe')
        writes.preflight(true)
        published = true
        finished = true
      },
    })
  }
  snapshot(): PartySnapshot {
    return this.state
  }
  member(npcId: string): PartyMember | null {
    return this.state.members.find(row => row.id === npcId) ?? null
  }
  leaderId(npcId: string): string | null {
    return this.member(npcId)?.leaderId ?? null
  }
  /** Unlike the raw immediate leader used by SCR, admission may resolve a PC
   * ancestor through an NPC leader chain (original critter_pc_leader_get). */
  pcLeaderId(npcId: string): string | null {
    return this.pcAncestor(this.mutable(this.state), this.leaderId(npcId))
  }
  isJilted(npcId: string): boolean {
    return this.member(npcId)?.jilted ?? false
  }
  activeFollowers(leaderId: string): readonly string[] {
    return this.state.leaders.find(row => row.id === leaderId)?.followers ?? Object.freeze([])
  }
  countedFollowers(leaderId: string): number {
    return this.activeFollowers(leaderId).filter(id => !this.member(id)!.forcedFollower).length
  }
  /** Scheduler queries use game time. Pausing/scaling remain in the world clock. */
  dueWaits(nowGameMs: number): readonly string[] {
    if (!gameTime(nowGameMs)) invalid('game time')
    return Object.freeze(
      this.state.members
        .filter(
          row => row.state === 'waiting' && row.waitDeadlineGameMs !== null && row.waitDeadlineGameMs <= nowGameMs,
        )
        .sort((a, b) => a.waitDeadlineGameMs! - b.waitDeadlineGameMs! || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(row => row.id),
    )
  }
  admission(npcId: string, leaderId: string, facts: PartySocialFacts, ignoreCapacity = false): PartyAdmissionCode {
    const draft = this.mutable(this.state),
      member = draft.members.get(npcId)
    if (!member || !this.actors.has(leaderId) || npcId === leaderId) invalid('admission identities')
    return this.admit(draft, member, leaderId, facts, ignoreCapacity)
  }
  prepareJoin(npcId: string, leaderId: string, facts: PartySocialFacts): PartyPreparation {
    return this.prepareBatch([{ kind: 'join', npcId, leaderId, mode: 'normal', facts }])
  }
  prepareWait(npcId: string, facts: PartyWaitFacts): PartyPreparation {
    return this.prepareBatch([{ kind: 'wait', npcId, facts }])
  }
  prepareUnwait(npcId: string, facts: PartySocialFacts): PartyPreparation {
    return this.prepareBatch([{ kind: 'unwait', npcId, mode: 'normal', facts }])
  }
  prepareDismiss(npcId: string, facts: PartyDismissFacts): PartyPreparation {
    return this.prepareBatch([{ kind: 'dismiss', npcId, force: false, facts }])
  }
  prepareJilt(npcId: string, facts: PartyJiltFacts): PartyPreparation {
    return this.prepareBatch([{ kind: 'jilt', npcId, facts }])
  }
  /** Validation is complete before any prepared restore can become visible. */
  prepareRestore(value: unknown): PreparedPartyTransition {
    return this.transition(this.readSnapshot(value), [])
  }
  /** Multiple DLG operations and nested SCR predicates see the same pending
   * membership. The caller enlists prepare() once in its script transaction. */
  draft(): PartyMembershipDraft {
    const before = this.state,
      generation = this.generation,
      pending = this.mutable(before),
      effects: PartyReactionEffect[] = []
    let open = true,
      count = 0,
      fault: unknown,
      failed = false
    const planning: PartyPlanningDraftRecord = { before, generation, pending, phase: 'unsealed', failed: false }
    const check = () => {
      if (!open) invalid('expired draft')
      if (failed) throw fault
      if (this.state !== before || this.generation !== generation) invalid('stale draft')
    }
    const snapshot = () => {
      check()
      return this.readSnapshot({
        version: 1,
        leaders: this.ids.map(id => ({ id, followers: pending.leaders.get(id)! })),
        members: this.npcIds.map(id => pending.members.get(id)!),
      })
    }
    const member = (id: string): PartyMember | null => snapshot().members.find(row => row.id === id) ?? null
    const followers = (id: string): readonly string[] =>
      snapshot().leaders.find(row => row.id === id)?.followers ?? Object.freeze([])
    const api: PartyMembershipDraft = Object.freeze({
      snapshot,
      member,
      leaderId: (id: string) => member(id)?.leaderId ?? null,
      pcLeaderId: (id: string) => {
        check()
        return this.pcAncestor(pending, member(id)?.leaderId ?? null)
      },
      isJilted: (id: string) => member(id)?.jilted ?? false,
      activeFollowers: followers,
      countedFollowers: (id: string) => followers(id).filter(id => !member(id)!.forcedFollower).length,
      get effects() {
        check()
        return Object.freeze([...effects])
      },
      operate: (operation: PartyOperation) => {
        check()
        try {
          if (++count > 256) invalid('draft operation budget')
          return this.operation(pending, operation, effects)
        } catch (error) {
          failed = true
          planning.failed = true
          fault = error
          throw error
        }
      },
      prepare: () => {
        const candidate = snapshot()
        open = false
        const prepared = this.transition(candidate, effects, before, generation, planning)
        planning.after = prepared.candidate
        planning.phase = 'prepared'
        return prepared
      },
    })
    partyPlanningWeakSet.call(this.#planningDrafts, api, planning)
    return api
  }
  prepareBatch(operations: readonly PartyOperation[]): PartyPreparation {
    if (!Array.isArray(operations) || operations.length > 256) invalid('operation batch')
    const draft = this.mutable(this.state),
      effects: PartyReactionEffect[] = []
    for (const operation of operations) {
      const rejected = this.operation(draft, operation, effects)
      if (rejected) return rejected
    }
    const candidate = this.readSnapshot({
      version: 1,
      leaders: this.ids.map(id => ({ id, followers: draft.leaders.get(id)! })),
      members: this.npcIds.map(id => draft.members.get(id)!),
    })
    return this.transition(candidate, effects)
  }
  private mutable(snapshot: PartySnapshot): Draft {
    return {
      leaders: new Map(snapshot.leaders.map(row => [row.id, [...row.followers]])),
      members: new Map(snapshot.members.map(row => [row.id, { ...row }])),
    }
  }
  private admit(
    draft: Draft,
    member: MutableMember,
    leaderId: string,
    facts: PartySocialFacts,
    ignoreCapacity: boolean,
  ): PartyAdmissionCode {
    return checkPartyAdmission({
      ...facts,
      leaderId,
      existingLeader:
        member.leaderId === null ? null : { id: member.leaderId, pcLeaderId: this.pcAncestor(draft, member.leaderId) },
      forcedFollower: member.forcedFollower,
      countedFollowers: draft.leaders.get(leaderId)!.filter(id => !draft.members.get(id)!.forcedFollower).length,
      ignoreCapacity,
    })
  }
  private pcAncestor(draft: Draft, leaderId: string | null): string | null {
    const visited = new Set<string>()
    let id = leaderId
    while (id !== null) {
      if (visited.has(id)) invalid('membership cycle')
      visited.add(id)
      if (this.actors.get(id) === 'Pc') return id
      id = draft.members.get(id)?.leaderId ?? null
    }
    return null
  }
  private refusal(code: PartyAdmissionCode): PartyFailure {
    return {
      code: 'PARTY_ADMISSION_REFUSED',
      admissionCode: code,
      message: `Original follower admission refused (${code})`,
    }
  }
  private detach(draft: Draft, member: MutableMember): void {
    if (member.state === 'following') {
      const followers = draft.leaders.get(member.leaderId!)!,
        index = followers.indexOf(member.id)
      if (index < 0) invalid('reciprocal membership')
      followers.splice(index, 1)
    }
    member.leaderId = null
    member.state = 'unaffiliated'
    member.forcedFollower = false
    member.waitDeadlineGameMs = null
  }
  private operation(draft: Draft, operation: PartyOperation, effects: PartyReactionEffect[]): PartyFailure | null {
    if (!operation || !validId(operation.npcId)) invalid('operation identity')
    const member = draft.members.get(operation.npcId)
    if (!member) return failure('UNKNOWN_PARTY_NPC', 'Party changes require a registered NPC identity')
    if (operation.kind === 'join' || operation.kind === 'unwait') {
      if (!['normal', 'dialogue-ignore-capacity', 'force'].includes(operation.mode)) invalid('join mode')
      if (operation.kind === 'unwait' && member.state !== 'waiting')
        return failure('NOT_WAITING', 'The NPC has no suspended party membership')
      const leaderId = operation.kind === 'join' ? operation.leaderId : member.leaderId!
      if (!this.actors.has(leaderId) || leaderId === member.id)
        return failure('UNKNOWN_PARTY_LEADER', 'Party changes require a distinct registered leader')
      const visited = new Set([member.id])
      let ancestor: string | null = leaderId
      while (ancestor !== null) {
        if (visited.has(ancestor)) invalid('membership cycle')
        visited.add(ancestor)
        ancestor = draft.members.get(ancestor)?.leaderId ?? null
      }
      if (operation.mode !== 'force') {
        const code = this.admit(draft, member, leaderId, operation.facts, operation.mode === 'dialogue-ignore-capacity')
        if (code !== PartyAdmissionCode.Allowed) return this.refusal(code)
      }
      // Existing membership is forcibly disbanded first, clearing the old
      // forced flag. An unaffiliated imported forced flag survives normal join.
      const priorForced = member.leaderId === null && member.forcedFollower
      this.detach(draft, member)
      member.leaderId = leaderId
      member.state = 'following'
      member.jilted = false
      member.forcedFollower = priorForced || operation.mode !== 'normal'
      draft.leaders.get(leaderId)!.push(member.id)
    } else if (operation.kind === 'wait') {
      const facts = operation.facts
      if (
        !gameTime(facts.nowGameMs) ||
        !integer(facts.npcWaitIndex) ||
        facts.npcWaitIndex < 0 ||
        facts.npcWaitIndex > 2147483646 ||
        !integer(facts.persuasionTraining) ||
        facts.persuasionTraining < 0 ||
        facts.persuasionTraining > 3 ||
        typeof facts.leaderExtraordinaryCharisma !== 'boolean' ||
        typeof facts.mindControlled !== 'boolean'
      )
        invalid('waiting facts')
      if (member.state === 'waiting') return null
      if (member.state !== 'following') return failure('NOT_FOLLOWING', 'Waiting requires an active party member')
      const leaderId = member.leaderId!,
        index = facts.npcWaitIndex + (facts.persuasionTraining > 0 ? 1 : 0)
      const duration =
        !facts.leaderExtraordinaryCharisma && !facts.mindControlled && index < WAIT_DURATIONS_GAME_MS.length
          ? WAIT_DURATIONS_GAME_MS[index]
          : null
      const deadline = duration === null ? null : facts.nowGameMs + duration
      if (deadline !== null && !gameTime(deadline)) invalid('wait deadline')
      this.detach(draft, member)
      member.leaderId = leaderId
      member.state = 'waiting'
      member.waitDeadlineGameMs = deadline
    } else if (operation.kind === 'dismiss' || operation.kind === 'depart') {
      const force = operation.kind === 'dismiss' && operation.force
      if (typeof force !== 'boolean') invalid('dismiss mode')
      if (
        !force &&
        (!operation.facts ||
          typeof operation.facts.leaderExtraordinaryCharisma !== 'boolean' ||
          typeof operation.facts.resolvedMindControl !== 'boolean')
      )
        invalid('dismiss facts')
      if (member.leaderId !== null) {
        if (!force && (operation.facts!.leaderExtraordinaryCharisma || operation.facts!.resolvedMindControl))
          return failure('PARTY_LOYALTY', 'The NPC cannot voluntarily leave this leader')
        this.detach(draft, member)
      }
      if (operation.kind === 'depart') member.jilted = true
    } else if (operation.kind === 'jilt') {
      const facts = operation.facts
      if (!gameTime(facts.nowGameMs) || !i32(facts.leaderCharisma) || !i32(facts.racialCharismaMaximum))
        invalid('jilt facts')
      if (member.state !== 'waiting') return null // An unwaited/dismissed NPC cancels its saved event.
      if (member.waitDeadlineGameMs === null || facts.nowGameMs < member.waitDeadlineGameMs)
        return failure('WAIT_NOT_DUE', 'The NPC wait deadline has not elapsed in game time')
      const leaderId = member.leaderId!,
        delta = (((facts.leaderCharisma - facts.racialCharismaMaximum) | 0) * 2) | 0
      this.detach(draft, member)
      member.jilted = true
      effects.push(Object.freeze({ kind: 'reaction', npcId: member.id, leaderId, delta }))
    } else invalid('operation kind')
    return null
  }
  private transition(
    candidate: PartySnapshot,
    effects: readonly PartyReactionEffect[],
    before = this.state,
    generation = this.generation,
    planning?: PartyPlanningDraftRecord,
  ): PreparedPartyTransition {
    const changed = JSON.stringify(before) !== JSON.stringify(candidate)
    const after = changed ? candidate : before
    let applied = false,
      appliedGeneration = -1
    return Object.freeze({
      before,
      candidate: after,
      changed,
      effects: Object.freeze([...effects]),
      apply: () => {
        if (applied || this.state !== before || this.generation !== generation)
          throw new Error('Stale prepared party transition')
        this.state = after
        this.generation++
        this.#planningRefresh()
        appliedGeneration = this.generation
        applied = true
        if (planning) planning.phase = 'applied'
      },
      rollback: () => {
        if (!applied) return
        if (this.state !== after || this.generation !== appliedGeneration)
          throw new Error('Cannot roll back a superseded party transition')
        this.state = before
        this.generation++
        this.#planningRefresh()
        applied = false
        if (planning) planning.phase = 'undone'
      },
    })
  }
  #planningRefresh(): void {
    this.#planningCurrent = {
      actors: this.actors,
      ids: this.ids,
      npcIds: this.npcIds,
      state: this.state,
      generation: this.generation,
    }
  }
  #planningLive(): PartyPlanningCurrent {
    const current = this.#planningCurrent
    partyPlanningCheck(
      current &&
        partyPlanningPrototype(this) === PartyMembership.prototype &&
        partyPlanningData(this, 'actors') === current.actors &&
        partyPlanningData(this, 'ids') === current.ids &&
        partyPlanningData(this, 'npcIds') === current.npcIds &&
        partyPlanningData(this, 'state') === current.state &&
        partyPlanningData(this, 'generation') === current.generation,
      'owner state was replaced',
    )
    return current
  }
  capturePlanningLeader(id: string, draft: PartyMembershipDraft | null): PartyPlanningLeader {
    return this.#capturePlanningLinks(id, draft, false)
  }
  /** Native follower/direct-leader reads also admit the controlled PC. The
   * regular NPC leader-planning entry retains its narrower contract. */
  capturePlanningCombatLinks(id: string, draft: PartyMembershipDraft | null): PartyPlanningLeader {
    return this.#capturePlanningLinks(id, draft, true)
  }
  #capturePlanningLinks(id: string, draft: PartyMembershipDraft | null, combat: boolean): PartyPlanningLeader {
    const current = this.#planningLive(),
      raw = createAuthorityRawPlanningData()
    try {
      const type = typeof id === 'string' ? partyPlanningMapGet.call(current.actors, id) : undefined
      partyPlanningCheck(
        type === 'Npc' || (combat && type === 'Pc'),
        combat ? 'registered critter required' : 'registered NPC required',
      )
      for (const key of ['actors', 'ids', 'npcIds', 'fixedActors']) planningOwn(raw, this, key)
      const actors = planningMap(raw, current.actors)
      for (let i = 0; i < actors.length; i++)
        partyPlanningCheck(
          typeof actors[i]![0] === 'string' && (actors[i]![1] === 'Pc' || actors[i]![1] === 'Npc'),
          'primitive actor registry',
        )
      planningArray(raw, current.ids)
      planningArray(raw, current.npcIds)
      partyPlanningSnapshot(raw, current.state)
      const pending = draft
        ? (partyPlanningWeakGet.call(this.#planningDrafts, draft) as PartyPlanningDraftRecord | undefined)
        : undefined
      partyPlanningCheck(
        !draft ||
          (pending &&
            pending.before === current.state &&
            pending.generation === current.generation &&
            !pending.failed &&
            pending.phase === 'unsealed'),
        'foreign/expired Party draft',
      )
      if (pending) {
        const leaders = planningMap(raw, pending.pending.leaders),
          members = planningMap(raw, pending.pending.members)
        for (let i = 0; i < leaders.length; i++) {
          partyPlanningCheck(typeof leaders[i]![0] === 'string', 'pending leader id')
          const ids = planningArray(raw, leaders[i]![1])
          for (let j = 0; j < ids.length; j++) partyPlanningCheck(typeof ids[j] === 'string', 'pending follower id')
        }
        for (let i = 0; i < members.length; i++) {
          partyPlanningCheck(typeof members[i]![0] === 'string', 'pending member id')
          partyPlanningMember(raw, members[i]![1])
        }
      }
      const candidatePcLeaderId = partyPlanningAncestor(
          current.actors,
          pending?.pending ?? current.state,
          id,
          !!pending,
        ),
        cap: PartyPlanningLeader = partyPlanningFreeze({ profile: 'party-planning-leader-v1', version: 1 })
      partyPlanningWeakSet.call(this.#planningLeaders, cap, {
        raw,
        before: new WeakRef(current.state),
        generation: current.generation,
        draft: draft ? new WeakRef(draft) : null,
        pending: pending ? new WeakRef(pending) : null,
        id,
        candidatePcLeaderId,
      })
      partyPlanningRead.call(this, cap)
      return cap
    } catch (error) {
      disposeAuthorityRawPlanningData(raw)
      throw error
    }
  }
  readPlanningLeader(cap: PartyPlanningLeader): PartyPlanningLeaderValues {
    const work =
      cap && typeof cap === 'object'
        ? (partyPlanningWeakGet.call(this.#planningLeaders, cap) as PartyPlanningLeaderWork | undefined)
        : undefined
    partyPlanningCheck(work, 'foreign/disposed leader capsule')
    assertAuthorityRawPlanningData(work.raw)
    const current = this.#planningLive(),
      before = partyPlanningDeref.call(work.before)
    let phase: PartyPlanningLeaderValues['phase'] = 'unsealed'
    if (work.pending) {
      const pending = partyPlanningDeref.call(work.pending) as PartyPlanningDraftRecord | undefined,
        draft = work.draft && partyPlanningDeref.call(work.draft)
      partyPlanningCheck(
        pending &&
          draft &&
          partyPlanningWeakGet.call(this.#planningDrafts, draft) === pending &&
          !pending.failed &&
          pending.before === before &&
          pending.generation === work.generation,
        'Party draft expired',
      )
      phase = pending.phase
      partyPlanningCheck(
        phase === 'applied'
          ? current.state === pending.after && current.generation === work.generation + 1
          : current.state === before && current.generation === work.generation + (phase === 'undone' ? 2 : 0),
        'Party transition was superseded',
      )
      partyPlanningCheck(
        partyPlanningAncestor(current.actors, pending.pending, work.id, true) === work.candidatePcLeaderId,
        'pending leader changed',
      )
    } else
      partyPlanningCheck(current.state === before && current.generation === work.generation, 'committed Party changed')
    return partyPlanningFreeze({
      candidatePcLeaderId: work.candidatePcLeaderId,
      committedPcLeaderId: partyPlanningAncestor(current.actors, current.state, work.id),
      phase,
    })
  }
  readPlanningCombatLinks(
    cap: PartyPlanningLeader,
  ): Readonly<{ leaderId: string | null; pcLeaderId: string | null; followerIds: readonly string[] }> {
    const reading = partyPlanningRead.call(this, cap),
      work = partyPlanningWeakGet.call(this.#planningLeaders, cap) as PartyPlanningLeaderWork,
      pending = work.pending ? (partyPlanningDeref.call(work.pending) as PartyPlanningDraftRecord) : undefined,
      current = this.#planningLive()
    let followers: readonly string[] | undefined,
      leaderId: string | null = null
    if (pending) {
      followers = partyPlanningMapGet.call(pending.pending.leaders, work.id) as readonly string[] | undefined
      const member = partyPlanningMapGet.call(pending.pending.members, work.id) as MutableMember | undefined
      if (member) leaderId = partyPlanningData(member, 'leaderId') as string | null
    } else {
      const leaders = partyPlanningData(current.state, 'leaders') as readonly PartyLeader[],
        members = partyPlanningData(current.state, 'members') as readonly PartyMember[]
      for (let i = 0; i < leaders.length; i++) {
        const row = partyPlanningData(leaders, String(i)) as PartyLeader
        if (partyPlanningData(row, 'id') === work.id)
          followers = partyPlanningData(row, 'followers') as readonly string[]
      }
      for (let i = 0; i < members.length; i++) {
        const row = partyPlanningData(members, String(i)) as PartyMember
        if (partyPlanningData(row, 'id') === work.id) leaderId = partyPlanningData(row, 'leaderId') as string | null
      }
    }
    partyPlanningCheck(followers, 'native follower list owner absent')
    const copy: string[] = []
    for (let i = 0; i < followers.length; i++)
      Object.defineProperty(copy, i, { value: partyPlanningData(followers, String(i)), enumerable: true })
    return partyPlanningFreeze({
      leaderId,
      pcLeaderId: reading.candidatePcLeaderId,
      followerIds: partyPlanningFreeze(copy),
    })
  }
  disposePlanningLeader(cap: PartyPlanningLeader): void {
    const work =
      cap && typeof cap === 'object'
        ? (partyPlanningWeakGet.call(this.#planningLeaders, cap) as PartyPlanningLeaderWork | undefined)
        : undefined
    if (!work) return
    disposeAuthorityRawPlanningData(work.raw)
    partyPlanningWeakDelete.call(this.#planningLeaders, cap)
  }
  private readSnapshot(value: unknown, actors = this.actors, ids = this.ids, npcIds = this.npcIds): PartySnapshot {
    if (
      !exactKeys(value, ['version', 'leaders', 'members']) ||
      value.version !== 1 ||
      !Array.isArray(value.leaders) ||
      !Array.isArray(value.members) ||
      value.leaders.length !== ids.length ||
      value.members.length !== npcIds.length
    )
      invalid('checkpoint')
    const leaders: PartyLeader[] = [],
      members: PartyMember[] = [],
      following = new Map<string, string>()
    for (let index = 0; index < value.leaders.length; index++) {
      const row: unknown = value.leaders[index]
      if (
        !exactKeys(row, ['id', 'followers']) ||
        row.id !== ids[index] ||
        !Array.isArray(row.followers) ||
        row.followers.length > npcIds.length
      )
        invalid('checkpoint leader')
      const followers: string[] = []
      for (const id of row.followers) {
        if (!validId(id) || actors.get(id) !== 'Npc' || id === row.id || following.has(id))
          invalid('checkpoint follower')
        following.set(id, row.id)
        followers.push(id)
      }
      leaders.push(Object.freeze({ id: row.id, followers: Object.freeze(followers) }))
    }
    for (let index = 0; index < value.members.length; index++) {
      const row: unknown = value.members[index]
      if (
        !exactKeys(row, ['id', 'leaderId', 'state', 'forcedFollower', 'jilted', 'waitDeadlineGameMs']) ||
        row.id !== npcIds[index] ||
        (row.leaderId !== null && (!validId(row.leaderId) || !actors.has(row.leaderId) || row.leaderId === row.id)) ||
        !['unaffiliated', 'following', 'waiting'].includes(row.state as string) ||
        typeof row.forcedFollower !== 'boolean' ||
        typeof row.jilted !== 'boolean' ||
        (row.waitDeadlineGameMs !== null && !gameTime(row.waitDeadlineGameMs))
      )
        invalid('checkpoint member')
      if (
        row.state === 'following'
          ? row.leaderId === null ||
            following.get(row.id) !== row.leaderId ||
            row.waitDeadlineGameMs !== null ||
            row.jilted
          : following.has(row.id)
      )
        invalid('checkpoint reciprocal membership')
      if (row.state === 'waiting' && (row.leaderId === null || row.forcedFollower || row.jilted))
        invalid('checkpoint suspended membership')
      if (row.state === 'unaffiliated' && (row.leaderId !== null || row.waitDeadlineGameMs !== null))
        invalid('checkpoint unaffiliated member')
      members.push(
        Object.freeze({
          id: row.id,
          leaderId: row.leaderId as string | null,
          state: row.state as PartyMemberState,
          forcedFollower: row.forcedFollower,
          jilted: row.jilted,
          waitDeadlineGameMs: row.waitDeadlineGameMs as number | null,
        }),
      )
    }
    const byId = new Map(members.map(row => [row.id, row])),
      complete = new Set<string>()
    for (const member of members) {
      const path = new Set<string>()
      let id: string | null = member.id
      while (id !== null && !complete.has(id)) {
        if (path.has(id)) invalid('checkpoint membership cycle')
        path.add(id)
        id = byId.get(id)?.leaderId ?? null
      }
      for (const visited of path) complete.add(visited)
    }
    return Object.freeze({ version: 1, leaders: Object.freeze(leaders), members: Object.freeze(members) })
  }
}

const partyPlanningCapture = PartyMembership.prototype.capturePlanningLeader,
  partyPlanningRead = PartyMembership.prototype.readPlanningLeader,
  partyPlanningDispose = PartyMembership.prototype.disposePlanningLeader
export function capturePartyPlanningLeader(
  owner: PartyMembership,
  id: string,
  draft: PartyMembershipDraft | null,
): PartyPlanningLeader {
  return partyPlanningCapture.call(owner, id, draft)
}
export function readPartyPlanningLeader(owner: PartyMembership, cap: PartyPlanningLeader): PartyPlanningLeaderValues {
  return partyPlanningRead.call(owner, cap)
}
export function disposePartyPlanningLeader(owner: PartyMembership, cap: PartyPlanningLeader): void {
  partyPlanningDispose.call(owner, cap)
}
const partyCombatCapture = PartyMembership.prototype.capturePlanningCombatLinks,
  partyCombatRead = PartyMembership.prototype.readPlanningCombatLinks
export function capturePartyPlanningCombatLinks(
  owner: PartyMembership,
  id: string,
  draft: PartyMembershipDraft | null,
): PartyPlanningLeader {
  return partyCombatCapture.call(owner, id, draft)
}
export function readPartyPlanningCombatLinks(
  owner: PartyMembership,
  cap: PartyPlanningLeader,
): ReturnType<PartyMembership['readPlanningCombatLinks']> {
  return partyCombatRead.call(owner, cap)
}
