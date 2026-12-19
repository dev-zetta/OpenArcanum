// SPDX-License-Identifier: GPL-3.0-or-later
import { prepareExactWrites } from './InventoryOwnership'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { exactKeys, integer, type Transaction } from './AuthorityTypes'

export type OriginalReactionActor =
  | { readonly id: string; readonly type: 'Pc' }
  | { readonly id: string; readonly type: 'Npc'; readonly baseReaction: number }
export interface OriginalReactionSlot {
  readonly pcId: string | null
  readonly level: number
  /** Original clock's second within the minute, not an age or cooldown. */
  readonly time: number
}
export interface OriginalReactionNpc {
  readonly id: string
  readonly slots: readonly OriginalReactionSlot[]
}
export interface OriginalReactionSnapshot {
  readonly version: 1
  readonly npcs: readonly OriginalReactionNpc[]
}
export type OriginalReactionEffects = 'identity' | 'unsupported'
/** The reviewed host supplies original tables and effective stats. Neither a
 * missing field nor an unknown effect is treated as a neutral modifier. The
 * supplied values must come from the same checked PC/NPC profile. */
export interface OriginalReactionFacts {
  readonly effectiveBeauty: number
  readonly beautyExtraordinary: boolean
  readonly beautyReactionModifier: number
  readonly pcReactionModifierEffects: OriginalReactionEffects
  readonly npcRaceIndex: number
  readonly pcRaceIndex: number
  readonly raceAdjustment: number
  readonly reputationAdjustment: number
  readonly npcAloof: boolean
  readonly npcMonstrous: boolean
  readonly hostile: boolean
  readonly mindControllerId: string | null
  readonly pcReactionEffects: OriginalReactionEffects
  /** Original flags1 clamps only the combined Beauty/race term to -49. */
  readonly flags: 0 | 1
}
export interface OriginalReactionClock {
  readonly clockMilliseconds: number
}
export interface OriginalReactionBeginFacts extends OriginalReactionClock {
  readonly forceGoodReaction: boolean
}
export interface OriginalReactionAdjustFacts extends OriginalReactionClock {
  readonly pcAdjustmentEffects: OriginalReactionEffects
  readonly mindControllerId: string | null
  readonly pcExtraordinaryCharisma: boolean
  /** Recursive NPC->NPC->PC ancestor, supplied by the party service. */
  readonly pcLeaderId: string | null
  readonly immediateLeaderId: string | null
}
/** OR these bits through the caller's same authority transaction. This ledger
 * owns meeting memory, not ECS flags or follower membership. */
export interface OriginalReactionFlagEffect {
  readonly kind: 'reaction-follower-flags'
  readonly npcId: string
  readonly npcFlagsOr: 65536
  readonly critterFlags2Or: 16777216
}
export interface PreparedOriginalReaction extends Transaction {
  readonly before: OriginalReactionSnapshot
  readonly candidate: OriginalReactionSnapshot
  readonly changed: boolean
  readonly effects: readonly OriginalReactionFlagEffect[]
}
export interface OriginalReactionAdjustment {
  readonly applied: boolean
  readonly retained: boolean
  readonly delta: number
}
/** Stage every RE/lifecycle operation in one draft. Reads see preceding staged
 * writes. Prepare once, then enlist that one participant with ScriptEngine;
 * the draft never applies changes or external effects independently. */
export interface OriginalReactionDraft {
  snapshot(): OriginalReactionSnapshot
  current(npcId: string): string | null
  met(npcId: string, pcId: string): boolean
  stored(npcId: string, pcId: string): number
  reaction(npcId: string, pcId: string, facts: OriginalReactionFacts): number
  begin(npcId: string, pcId: string, facts: OriginalReactionBeginFacts): void
  close(npcId: string, pcId: string, clock: OriginalReactionClock): boolean
  forget(npcId: string, pcId: string): boolean
  adjust(npcId: string, pcId: string, delta: number, facts: OriginalReactionAdjustFacts): OriginalReactionAdjustment
  effects(): readonly OriginalReactionFlagEffect[]
  prepare(): PreparedOriginalReaction
  /** Revoke an abandoned draft, for example after another participant faults. */
  discard(): void
}
export class OriginalReactionError extends Error {
  constructor(
    readonly code: 'INVALID_REACTION' | 'UNSUPPORTED_REACTION' | 'STALE_REACTION' | 'EXPIRED_REACTION_DRAFT',
    detail: string,
  ) {
    super(detail)
    this.name = 'OriginalReactionError'
  }
}
const validId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 256 && !/[\x00-\x1f\x7f]/.test(value)
const i32 = (value: unknown): value is number => integer(value) && value >= -2147483648 && value <= 2147483647
const u32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff
function invalid(detail: string): never {
  throw new OriginalReactionError('INVALID_REACTION', `Invalid original reaction ${detail}`)
}
function unsupported(detail: string): never {
  throw new OriginalReactionError('UNSUPPORTED_REACTION', `Unsupported original reaction ${detail}`)
}
/** Original 0x45AAE0 divides its unsigned clock DWORD, then takes modulo60.
 * The caller chooses/provides the authority clock explicitly; this projection
 * alone does not assert parity of the source engine's clock or pause behavior. */
export function originalReactionClockSecond(clockMilliseconds: number): number {
  if (!u32(clockMilliseconds)) invalid('clock DWORD')
  return Math.floor(clockMilliseconds / 1000) % 60
}
type MutableSlot = { -readonly [K in keyof OriginalReactionSlot]: OriginalReactionSlot[K] }
type Memory = Map<string, MutableSlot[]>

/** One immutable memory ledger per world, keyed by stable object IDs. Original
 * source arrays absent on a new NPC represent ten null/zero slots. Slot0 is
 * temporary and slots1..9 are persistent; their order is semantically relevant.
 * The authority serializes dialogue ownership before begin/close: original
 * begin overwrites slot0 and close is not itself a session authorization check. */
export default class OriginalReaction {
  private actors: ReadonlyMap<string, OriginalReactionActor>
  private npcIds: readonly string[]
  private state: OriginalReactionSnapshot
  private generation = 0
  private readonly fixedActors: readonly OriginalReactionActor[]

  constructor(actors: readonly OriginalReactionActor[], initial?: unknown) {
    if (!Array.isArray(actors) || !actors.length || actors.length > 65536) invalid('actor registry')
    const registry = new Map<string, OriginalReactionActor>()
    for (const actor of actors) {
      if (
        !actor ||
        !validId(actor.id) ||
        registry.has(actor.id) ||
        (actor.type === 'Pc'
          ? !exactKeys(actor, ['id', 'type'])
          : actor.type !== 'Npc' || !exactKeys(actor, ['id', 'type', 'baseReaction']) || !i32(actor.baseReaction))
      )
        invalid('actor registry')
      registry.set(actor.id, Object.freeze({ ...actor }))
    }
    this.actors = registry
    this.fixedActors = Object.freeze(actors.map(actor => Object.freeze({ ...actor })))
    this.npcIds = Object.freeze(
      [...registry.values()]
        .filter(actor => actor.type === 'Npc')
        .map(actor => actor.id)
        .sort(),
    )
    this.state = this.readSnapshot(
      initial === undefined
        ? {
            version: 1,
            npcs: this.npcIds.map(id => ({
              id,
              slots: Array.from({ length: 10 }, () => ({ pcId: null, level: 0, time: 0 })),
            })),
          }
        : initial,
    )
  }
  /** Complete additional NPC universe; source baselines are explicit and
   * existing fixed actors retain their meeting memory and base reaction. */
  prepareActorUniverse(
    additional: readonly OriginalReactionActor[],
    value?: unknown,
  ): PreparedOriginalReaction & PreparedScriptParticipant {
    if (!Array.isArray(additional) || additional.length + this.fixedActors.length > 65536)
      invalid('additional actor registry')
    const actors = new Map(this.fixedActors.map(actor => [actor.id, actor] as const))
    for (const actor of additional) {
      if (
        !exactKeys(actor, ['id', 'type', 'baseReaction']) ||
        !validId(actor.id) ||
        actor.type !== 'Npc' ||
        !i32(actor.baseReaction) ||
        actors.has(actor.id)
      )
        invalid('additional actor registry')
      actors.set(actor.id, Object.freeze({ id: actor.id, type: 'Npc' as const, baseReaction: actor.baseReaction }))
    }
    const npcIds = Object.freeze(
        [...actors.values()]
          .filter(actor => actor.type === 'Npc')
          .map(actor => actor.id)
          .sort(),
      ),
      before = this.state
    const candidate = this.readSnapshot(
      value ?? {
        version: 1,
        npcs: npcIds.map(
          id =>
            before.npcs.find(row => row.id === id) ?? {
              id,
              slots: Array.from({ length: 10 }, () => ({ pcId: null, level: 0, time: 0 })),
            },
        ),
      },
      actors,
      npcIds,
    )
    const generation = this.generation
    const writes = prepareExactWrites(
      [
        [this, 'actors', actors],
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
  snapshot(): OriginalReactionSnapshot {
    return this.state
  }
  current(npcId: string): string | null {
    return this.npc(this.memory(this.state), npcId)[0]!.pcId
  }
  met(npcId: string, pcId: string): boolean {
    return this.isMet(this.memory(this.state), npcId, pcId)
  }
  stored(npcId: string, pcId: string): number {
    return this.storedIn(this.memory(this.state), npcId, pcId)
  }
  reaction(npcId: string, pcId: string, facts: OriginalReactionFacts): number {
    return this.compute(this.memory(this.state), npcId, pcId, facts)
  }
  prepareRestore(value: unknown): PreparedOriginalReaction {
    return this.transition(this.readSnapshot(value), [])
  }

  draft(): OriginalReactionDraft {
    const before = this.state,
      generation = this.generation,
      memory = this.memory(before),
      effects: OriginalReactionFlagEffect[] = []
    let active = true,
      failed = false,
      fault: unknown
    const operation = <T>(action: () => T): T => {
      if (!active)
        throw new OriginalReactionError('EXPIRED_REACTION_DRAFT', 'Original reaction draft is no longer active')
      if (failed) throw fault
      try {
        if (this.state !== before || this.generation !== generation)
          throw new OriginalReactionError('STALE_REACTION', 'Original reaction world changed during preparation')
        return action()
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    }
    const candidate = () =>
      this.readSnapshot({ version: 1, npcs: this.npcIds.map(id => ({ id, slots: memory.get(id)! })) })
    return Object.freeze({
      snapshot: () => operation(candidate),
      current: (npcId: string) => operation(() => this.npc(memory, npcId)[0]!.pcId),
      met: (npcId: string, pcId: string) => operation(() => this.isMet(memory, npcId, pcId)),
      stored: (npcId: string, pcId: string) => operation(() => this.storedIn(memory, npcId, pcId)),
      reaction: (npcId: string, pcId: string, facts: OriginalReactionFacts) =>
        operation(() => this.compute(memory, npcId, pcId, facts)),
      begin: (npcId: string, pcId: string, facts: OriginalReactionBeginFacts) =>
        operation(() => {
          const time = this.time(facts)
          if (typeof facts.forceGoodReaction !== 'boolean') invalid('force-good-reaction fact')
          if (!this.pair(npcId, pcId)) return
          const level = this.storedIn(memory, npcId, pcId)
          this.npc(memory, npcId)[0] = { pcId, level: facts.forceGoodReaction && level < 100 ? 100 : level, time }
        }),
      close: (npcId: string, pcId: string, clock: OriginalReactionClock) =>
        operation(() => {
          const time = this.time(clock)
          if (!this.pair(npcId, pcId)) return false
          const level = this.storedIn(memory, npcId, pcId)
          this.npc(memory, npcId)[0] = { pcId: null, level, time }
          return this.retain(memory, npcId, pcId, level, time)
        }),
      forget: (npcId: string, pcId: string) =>
        operation(() => {
          if (!this.pair(npcId, pcId)) return false
          const slot = this.npc(memory, npcId).find((row, index) => index > 0 && row.pcId === pcId)
          if (!slot) return false
          slot.pcId = null
          return true
        }),
      adjust: (npcId: string, pcId: string, delta: number, facts: OriginalReactionAdjustFacts) =>
        operation(() => {
          const time = this.time(facts)
          if (
            !i32(delta) ||
            !facts ||
            typeof facts.pcExtraordinaryCharisma !== 'boolean' ||
            !this.effectKind(facts.pcAdjustmentEffects)
          )
            invalid('adjustment facts')
          this.controller(facts.mindControllerId)
          this.leader(facts.pcLeaderId, true)
          this.leader(facts.immediateLeaderId, false)
          if (
            !this.pair(npcId, pcId) ||
            delta === 0 ||
            facts.mindControllerId === pcId ||
            (delta < 0 && facts.pcExtraordinaryCharisma && facts.pcLeaderId === pcId)
          )
            return Object.freeze({ applied: false, retained: false, delta: 0 })
          if (facts.pcAdjustmentEffects !== 'identity') unsupported('PC adjustment effects')
          const level = (this.storedIn(memory, npcId, pcId) + delta) | 0
          const retained = this.retain(memory, npcId, pcId, level, time)
          if (delta < 0 && facts.immediateLeaderId === pcId)
            effects.push(
              Object.freeze({ kind: 'reaction-follower-flags', npcId, npcFlagsOr: 65536, critterFlags2Or: 16777216 }),
            )
          return Object.freeze({ applied: true, retained, delta })
        }),
      effects: () => operation(() => Object.freeze([...effects])),
      prepare: () =>
        operation(() => {
          const prepared = this.transition(candidate(), effects)
          active = false
          return prepared
        }),
      discard: () => {
        active = false
      },
    })
  }
  private actor(id: string): OriginalReactionActor {
    if (!validId(id) || !this.actors.has(id)) invalid('actor identity')
    return this.actors.get(id)!
  }
  private pair(npcId: string, pcId: string): boolean {
    return this.actor(npcId).type === 'Npc' && this.actor(pcId).type === 'Pc'
  }
  private npc(memory: Memory, id: string): MutableSlot[] {
    if (this.actor(id).type !== 'Npc') invalid('NPC identity')
    return memory.get(id)!
  }
  private controller(id: unknown): void {
    this.leader(id, false)
  }
  private leader(id: unknown, pcOnly: boolean): void {
    if (id === null) return
    if (!validId(id) || !this.actors.has(id) || (pcOnly && this.actors.get(id)!.type !== 'Pc'))
      invalid('controller/leader identity')
  }
  private time(clock: OriginalReactionClock): number {
    if (!clock) invalid('clock facts')
    return originalReactionClockSecond(clock.clockMilliseconds)
  }
  private effectKind(value: unknown): value is OriginalReactionEffects {
    return value === 'identity' || value === 'unsupported'
  }
  private memory(state: OriginalReactionSnapshot): Memory {
    return new Map(state.npcs.map(row => [row.id, row.slots.map(slot => ({ ...slot }))]))
  }
  private storedIn(memory: Memory, npcId: string, pcId: string): number {
    if (!this.pair(npcId, pcId)) invalid('stored-reaction pair')
    const actor = this.actors.get(npcId)! as Extract<OriginalReactionActor, { type: 'Npc' }>
    return this.npc(memory, npcId).find(row => row.pcId === pcId)?.level ?? actor.baseReaction
  }
  private isMet(memory: Memory, npcId: string, pcId: string): boolean {
    this.actor(npcId)
    this.actor(pcId)
    if (npcId === pcId) return true
    return this.pair(npcId, pcId) && this.npc(memory, npcId).some((row, index) => index > 0 && row.pcId === pcId)
  }
  private compute(memory: Memory, npcId: string, pcId: string, facts: OriginalReactionFacts): number {
    this.actor(npcId)
    this.actor(pcId)
    if (
      !facts ||
      ![facts.effectiveBeauty, facts.beautyReactionModifier, facts.raceAdjustment, facts.reputationAdjustment].every(
        i32,
      ) ||
      !integer(facts.npcRaceIndex) ||
      facts.npcRaceIndex < 0 ||
      facts.npcRaceIndex > 10 ||
      !integer(facts.pcRaceIndex) ||
      facts.pcRaceIndex < 0 ||
      facts.pcRaceIndex > 7 ||
      ![facts.beautyExtraordinary, facts.npcAloof, facts.npcMonstrous, facts.hostile].every(
        value => typeof value === 'boolean',
      ) ||
      !this.effectKind(facts.pcReactionEffects) ||
      !this.effectKind(facts.pcReactionModifierEffects) ||
      (facts.flags !== 0 && facts.flags !== 1)
    )
      invalid('read facts')
    this.controller(facts.mindControllerId)
    // Original hostility precedes type/effect/beauty checks and controller floor.
    if (facts.hostile) return 0
    if (!this.pair(npcId, pcId)) return 50
    let situational = 0
    if (!facts.npcAloof && !facts.npcMonstrous) {
      if (
        facts.beautyExtraordinary ||
        facts.effectiveBeauty < 1 ||
        facts.effectiveBeauty >= 20 ||
        facts.pcReactionModifierEffects !== 'identity'
      )
        unsupported('Beauty/derived-stat effects')
      if (facts.beautyReactionModifier < -65 || facts.beautyReactionModifier > 200) invalid('Beauty reaction modifier')
      situational = (facts.beautyReactionModifier + facts.raceAdjustment) | 0
      if (facts.flags === 1 && situational < -49) situational = -49
    }
    const computed = (this.storedIn(memory, npcId, pcId) + ((situational + facts.reputationAdjustment) | 0)) | 0
    if (facts.pcReactionEffects !== 'identity') unsupported('PC reaction effects')
    return computed < 50 && facts.mindControllerId === pcId ? 50 : computed
  }
  /** Original 0x4C1360: existing first, first free1..9, then strictly weakest
   * absolute signed INT32 distance from50. Timestamps never rank retention. */
  private retain(memory: Memory, npcId: string, pcId: string, level: number, time: number): boolean {
    const slots = this.npc(memory, npcId)
    let index = slots.findIndex(row => row.pcId === pcId)
    if (index < 0) index = slots.findIndex((row, offset) => offset > 0 && row.pcId === null)
    if (index < 0) {
      const incoming = this.strength(level)
      let weakest: number | undefined
      for (let offset = 1; offset < 10; offset++) {
        const strength = this.strength(slots[offset]!.level)
        if (strength < incoming && (weakest === undefined || strength < weakest)) {
          index = offset
          weakest = strength
        }
      }
    }
    if (index < 0) return false
    slots[index] = { pcId, level, time }
    return true
  }
  private strength(level: number): number {
    // Original compares the level to50 before subtraction. In particular,
    // extreme negative levels may wrap to negative strengths; Math.abs and
    // testing the sign of an already-wrapped subtraction are not equivalent.
    return level > 50 ? (level - 50) | 0 : (50 - level) | 0
  }
  private transition(
    candidate: OriginalReactionSnapshot,
    effects: readonly OriginalReactionFlagEffect[],
  ): PreparedOriginalReaction {
    const before = this.state,
      generation = this.generation,
      changed = JSON.stringify(before) !== JSON.stringify(candidate),
      after = changed ? candidate : before
    let applied = false,
      appliedGeneration = -1
    return Object.freeze({
      before,
      candidate: after,
      changed,
      effects: Object.freeze([...effects]),
      apply: () => {
        if (applied || this.state !== before || this.generation !== generation)
          throw new OriginalReactionError('STALE_REACTION', 'Stale prepared original reaction transition')
        this.state = after
        this.generation++
        appliedGeneration = this.generation
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (this.state !== after || this.generation !== appliedGeneration)
          throw new OriginalReactionError(
            'STALE_REACTION',
            'Cannot roll back a superseded original reaction transition',
          )
        this.state = before
        this.generation++
        applied = false
      },
    })
  }
  private readSnapshot(value: unknown, actors = this.actors, npcIds = this.npcIds): OriginalReactionSnapshot {
    if (
      !exactKeys(value, ['version', 'npcs']) ||
      value.version !== 1 ||
      !Array.isArray(value.npcs) ||
      value.npcs.length !== npcIds.length
    )
      invalid('checkpoint')
    const npcs: OriginalReactionNpc[] = []
    for (let index = 0; index < value.npcs.length; index++) {
      const row: unknown = value.npcs[index]
      if (
        !exactKeys(row, ['id', 'slots']) ||
        row.id !== npcIds[index] ||
        !Array.isArray(row.slots) ||
        row.slots.length !== 10
      )
        invalid('checkpoint NPC/slot count')
      const slots: OriginalReactionSlot[] = [],
        persistent = new Set<string>()
      for (let offset = 0; offset < 10; offset++) {
        const slot: unknown = row.slots[offset]
        if (
          !exactKeys(slot, ['pcId', 'level', 'time']) ||
          !i32(slot.level) ||
          !integer(slot.time) ||
          slot.time < 0 ||
          slot.time >= 60 ||
          (slot.pcId !== null && (!validId(slot.pcId) || actors.get(slot.pcId)?.type !== 'Pc'))
        )
          invalid('checkpoint slot')
        if (offset > 0 && slot.pcId !== null) {
          if (persistent.has(slot.pcId)) invalid('checkpoint duplicate persistent PC')
          persistent.add(slot.pcId)
        }
        slots.push(Object.freeze({ pcId: slot.pcId as string | null, level: slot.level, time: slot.time }))
      }
      npcs.push(Object.freeze({ id: row.id, slots: Object.freeze(slots) }))
    }
    return Object.freeze({ version: 1, npcs: Object.freeze(npcs) })
  }
}
