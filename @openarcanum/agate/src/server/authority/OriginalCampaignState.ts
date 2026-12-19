// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  freshOriginalNewspaperQueue,
  readOriginalNewspaperQueue,
  queueOriginalNewspaper,
  rotateOriginalNewspaper,
  type OriginalNewspaperQueueSnapshot,
} from './OriginalNewspaperQueue'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { OriginalDateTime } from './OriginalCalendar'
import type { OriginalCampaignDefinition } from '../dialogue/OriginalCampaignContent'
import { prepareExactWrites } from './InventoryOwnership'

export interface OriginalQuestRecord extends OriginalDateTime {
  readonly id: number
  readonly state: number
  /** The original fourth DWORD is retained even when it is not interpreted. */
  readonly padding: number
  /** Modern bookkeeping records the outer state4 award before native coercion. */
  readonly rewarded: boolean
}
export interface OriginalRumorRecord extends OriginalDateTime {
  readonly id: number
}
export interface OriginalCampaignPlayer {
  readonly id: string
  readonly alignment: number
  readonly skills: readonly number[]
  readonly quests: readonly OriginalQuestRecord[]
  readonly rumors: readonly OriginalRumorRecord[]
  readonly areas: readonly { readonly id: number; readonly flags: number }[]
}
export interface OriginalCampaignSnapshot {
  readonly version: 2
  readonly contentIdentity: string
  readonly storyState: number
  readonly newspaperQueue: OriginalNewspaperQueueSnapshot
  /** Native reset initializes every module quest to2. Only overrides save. */
  readonly globalQuests: readonly { readonly id: number; readonly state: 4 | 6 }[]
  readonly players: readonly OriginalCampaignPlayer[]
}
export interface OriginalCampaignSkillPointRestoreOptions {
  /** Already validated canonical progression candidates, never a second point
   * grant. Every bound player must appear exactly once. */
  readonly skillPoints: readonly { readonly playerId: string; readonly points: readonly number[] }[]
}
export type OriginalCampaignNotification = Readonly<
  | { kind: 'quest'; playerId: string; questId: number; completed: boolean }
  | { kind: 'area'; playerId: string; areaId: number }
>
export interface OriginalCampaignHost {
  /** Captured world time, not a wall-clock timestamp. */
  dateTime(draft: ScriptTransactionDraft): OriginalDateTime
  /** XP uses source definitions and reviewed difficulty/effect/death rules. */
  awardQuestExperience(
    playerId: string,
    questId: number,
    amount: number,
    rewardedIds: readonly number[],
    draft: ScriptTransactionDraft,
  ): void
  /** Apply native stat19 bounds and return the actual staged alignment. */
  adjustAlignment(playerId: string, before: number, delta: number, draft: ScriptTransactionDraft): number
  reaction(npcId: string, playerId: string, draft: ScriptTransactionDraft): number
  adjustReaction(npcId: string, playerId: string, delta: number, draft: ScriptTransactionDraft): void
  effectiveBasicSkill(playerId: string, skillId: number, packed: number, draft: ScriptTransactionDraft): number
  /** Prove/stage original Educator and follower propagation after a tier write. */
  trainingChanged(playerId: string, skillId: number, draft: ScriptTransactionDraft): void
  notify(notification: OriginalCampaignNotification, draft: ScriptTransactionDraft): void
}
type Mutable<T> = T extends readonly (infer U)[]
  ? Mutable<U>[]
  : T extends object
    ? { -readonly [K in keyof T]: Mutable<T[K]> }
    : T
interface Pending {
  readonly before: OriginalCampaignSnapshot
  readonly generation: number
  readonly value: Mutable<OriginalCampaignSnapshot>
  prepared?: PreparedScriptParticipant
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  record(v) && Reflect.ownKeys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k))
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const i32 = (v: unknown): v is number => integer(v) && v >= -0x80000000 && v <= 0x7fffffff
const alignment = (v: unknown): v is number => integer(v) && v >= -1000 && v <= 1000
const u32 = (v: unknown): v is number => integer(v) && v >= 0 && v <= 0xffffffff
const id = (v: unknown): v is string =>
  typeof v === 'string' &&
  !!v &&
  v.length <= 256 &&
  !/[\x00-\x1f\x7f]/.test(v) &&
  !['__proto__', 'constructor', 'prototype'].includes(v)
const date = (v: unknown): v is OriginalDateTime =>
  record(v) && u32(v.days) && u32(v.milliseconds) && v.milliseconds <= 86400000
function fail(detail: string): never {
  throw Object.assign(new Error(`Original campaign: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CAMPAIGN' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(frozen)
    Object.freeze(value)
  }
  return value
}
function synchronous<T>(action: () => T): T {
  const value = action()
  if (
    value &&
    ['object', 'function'].includes(typeof value) &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('host operation must finish synchronously')
  }
  return value
}
function effect(action: () => unknown): void {
  check(synchronous(action) === undefined, 'host effect must return no value')
}
function skillPoints(value: unknown): readonly number[] {
  if (value && !types.isProxy(value) && types.isPromise(value))
    void Promise.prototype.then.call(value, undefined, () => {})
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length === 12 &&
      Reflect.ownKeys(value).length === 13,
    'twelve canonical basic-skill point counts required',
  )
  return Object.freeze(
    Array.from({ length: 12 }, (_, index) => {
      const field = Object.getOwnPropertyDescriptor(value, String(index))
      check(
        field && Object.hasOwn(field, 'value') && integer(field.value) && field.value >= 0 && field.value <= 63,
        'canonical basic-skill points must be own six-bit counts',
      )
      return field.value as number
    }),
  )
}
const questValue = (state: number): number => (state & 0x100 ? 6 : state)
const questState = (row: OriginalQuestRecord | undefined): number => (row ? questValue(row.state) : 0)
const ascending = <T extends { readonly id: number }>(rows: readonly T[]): boolean =>
  rows.every((row, index) => index === 0 || row.id > rows[index - 1]!.id)

/** World-owned original state. It distinguishes personal sparse PC records
 * from shared module quest state, and stages every effect in one ScriptDraft.
 * No dialogue text, source assets or executable functions are saved. */
export default class OriginalCampaignState {
  readonly definition: OriginalCampaignDefinition
  private state: OriginalCampaignSnapshot
  private generation = 0
  private pending = new WeakMap<ScriptTransactionDraft, Pending>()
  private readonly pointReaders = new Map<string, (draft?: ScriptTransactionDraft) => readonly number[]>()
  private readonly frozenPlayers = new WeakMap<
    OriginalCampaignPlayer,
    { counts: readonly number[] | null; result: OriginalCampaignPlayer }
  >()
  private readingPoints = false
  private disposed = false
  constructor(definition: OriginalCampaignDefinition) {
    check(
      definition &&
        /^[a-f0-9]{64}$/.test(definition.contentIdentity) &&
        definition.statePolicy === 'world-module-shared-v1' &&
        [0, 1, 2].includes(definition.difficulty) &&
        definition.storyState === 0 &&
        definition.players.length > 0 &&
        definition.players.length <= 256,
      'invalid source definition',
    )
    check(
      definition.quests.length > 0 &&
        definition.quests.length <= 1000 &&
        ascending(definition.quests) &&
        definition.quests.every(
          q =>
            integer(q.id) &&
            q.id >= 1000 &&
            q.id < 2000 &&
            integer(q.experience) &&
            q.experience >= 0 &&
            q.experience <= 0x7fffffff &&
            i32(q.alignmentAdjustment),
        ),
      'invalid quest definitions',
    )
    check(
      new Set(definition.players.map(p => p.id)).size === definition.players.length &&
        definition.players.every(
          p => id(p.id) && alignment(p.alignment) && p.skills.length === 12 && p.skills.every(u32),
        ),
      'invalid controlled characters',
    )
    check(
      new Set(definition.rumorIds).size === definition.rumorIds.length &&
        definition.rumorIds.every(n => integer(n) && n >= 1000 && n <= 0x7fffffff),
      'invalid rumor definitions',
    )
    check(
      ascending(definition.areas) &&
        definition.areas.every(
          a => integer(a.id) && a.id >= 0 && a.id <= 0x7fffffff && integer(a.flags) && a.flags >= 0 && a.flags <= 255,
        ),
      'invalid area definitions',
    )
    this.definition = frozen(structuredClone(definition))
    this.state = frozen({
      version: 2,
      newspaperQueue: freshOriginalNewspaperQueue(),
      contentIdentity: definition.contentIdentity,
      storyState: definition.storyState,
      globalQuests: [],
      players: [...definition.players]
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(p => ({
          id: p.id,
          alignment: p.alignment,
          skills: [...p.skills],
          quests: [],
          rumors: [],
          areas: definition.areas.map(a => ({ ...a })),
        })),
    })
  }
  private live(): void {
    check(!this.disposed && !this.readingPoints, 'campaign is disposed or skill-point reader reentered')
  }
  /** Progression owns the low six bits. Campaign state owns training and the
   * remaining original packed bits. Bind once against the source baseline. */
  bindSkillPoints(playerId: string, read: (draft?: ScriptTransactionDraft) => readonly number[]): void {
    this.live()
    const initial = this.definition.players.find(player => player.id === playerId)
    check(initial && !this.pointReaders.has(playerId), 'unknown or already-bound skill-point player')
    check(
      typeof read === 'function' &&
        !types.isProxy(read) &&
        !types.isAsyncFunction(read) &&
        !types.isGeneratorFunction(read),
      'synchronous canonical skill-point reader required',
    )
    const points = this.readPoints(read)
    check(
      points.every((point, index) => point === (initial.skills[index]! & 0x3f)),
      'canonical skill-point baseline differs from source',
    )
    this.pointReaders.set(playerId, read)
    this.generation++
  }
  private readPoints(
    read: (draft?: ScriptTransactionDraft) => readonly number[],
    draft?: ScriptTransactionDraft,
  ): readonly number[] {
    this.live()
    this.readingPoints = true
    let result: readonly number[]
    try {
      result = skillPoints(read(draft))
    } finally {
      this.readingPoints = false
    }
    this.live()
    return result
  }
  private currentPoints(draft?: ScriptTransactionDraft): ReadonlyMap<string, readonly number[]> {
    const rows = new Map<string, readonly number[]>()
    for (const [playerId, read] of this.pointReaders) rows.set(playerId, this.readPoints(read, draft))
    return rows
  }
  private projected(
    value: OriginalCampaignSnapshot,
    points: ReadonlyMap<string, readonly number[]>,
  ): OriginalCampaignSnapshot {
    if (!points.size) return value
    return frozen({
      ...value,
      players: value.players.map(player => {
        const counts = points.get(player.id)
        return counts
          ? { ...player, skills: player.skills.map((packed, index) => ((packed & ~0x3f) | counts[index]!) >>> 0) }
          : player
      }),
    })
  }
  /** Strip duplicated checkpoint low bits after validation. They are a saved
   * consistency witness; installing them never changes canonical progression. */
  private internal(value: OriginalCampaignSnapshot): OriginalCampaignSnapshot {
    if (!this.pointReaders.size) return value
    return frozen({
      ...value,
      players: value.players.map(player => {
        if (!this.pointReaders.has(player.id)) return player
        const initial = this.definition.players.find(row => row.id === player.id)!
        return {
          ...player,
          skills: player.skills.map((packed, index) => ((packed & ~0x3f) | (initial.skills[index]! & 0x3f)) >>> 0),
        }
      }),
    })
  }
  snapshot(): OriginalCampaignSnapshot {
    this.live()
    return this.projected(this.state, this.currentPoints())
  }
  newspaperQueue(draft?: ScriptTransactionDraft): OriginalNewspaperQueueSnapshot {
    return readOriginalNewspaperQueue(this.value(draft).newspaperQueue)
  }
  queueNewspaper(articleId: number, priority: boolean, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const pending = this.candidate(draft),
        queued = queueOriginalNewspaper(pending.value.newspaperQueue, articleId, priority)
      pending.value.newspaperQueue = { version: 1, count: queued.count, slots: [...queued.slots] }
    })
  }
  publishNewspaper(genericArticle: number | undefined, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const pending = this.candidate(draft),
        next = rotateOriginalNewspaper(pending.value.newspaperQueue, genericArticle)
      pending.value.newspaperQueue = { version: 1, count: next.count, slots: [...next.slots] }
    })
  }
  storyState(draft?: ScriptTransactionDraft): number {
    return this.value(draft).storyState
  }
  private rawPlayer(id: string, draft?: ScriptTransactionDraft): OriginalCampaignPlayer {
    return this.value(draft).players.find(p => p.id === id) ?? fail('unregistered character')
  }
  player(id: string, draft?: ScriptTransactionDraft): OriginalCampaignPlayer {
    const player = this.rawPlayer(id, draft),
      read = this.pointReaders.get(id)
    const counts = read ? this.readPoints(read, draft) : null
    if (Object.isFrozen(player)) {
      const cached = this.frozenPlayers.get(player)
      if (
        cached &&
        (cached.counts === null
          ? counts === null
          : counts !== null && cached.counts.length === counts.length && cached.counts.every((v, i) => v === counts[i]))
      ) {
        return cached.result
      }
      const result = frozen(
        structuredClone(
          counts
            ? { ...player, skills: player.skills.map((packed, index) => ((packed & ~0x3f) | counts[index]!) >>> 0) }
            : player,
        ),
      )
      this.frozenPlayers.set(player, { counts: counts ? [...counts] : null, result })
      return result
    }
    return frozen(
      structuredClone(
        counts
          ? { ...player, skills: player.skills.map((packed, index) => ((packed & ~0x3f) | counts[index]!) >>> 0) }
          : player,
      ),
    )
  }
  questStates(playerId: string, draft?: ScriptTransactionDraft): Readonly<Record<number, number>> {
    const records = new Map(this.rawPlayer(playerId, draft).quests.map(q => [q.id, q]))
    return Object.freeze(Object.fromEntries(this.definition.quests.map(q => [q.id, questState(records.get(q.id))])))
  }
  questState(playerId: string | null, questId: number, draft?: ScriptTransactionDraft): number {
    this.quest(questId)
    return playerId === null
      ? (this.value(draft).globalQuests.find(q => q.id === questId)?.state ?? 2)
      : questState(this.rawPlayer(playerId, draft).quests.find(q => q.id === questId))
  }
  rewardedQuestIds(playerId: string, draft?: ScriptTransactionDraft): readonly number[] {
    return Object.freeze(
      this.rawPlayer(playerId, draft)
        .quests.filter(q => q.rewarded)
        .map(q => q.id),
    )
  }
  skillTraining(playerId: string, skillId: number, draft?: ScriptTransactionDraft): number {
    this.skill(skillId)
    return (this.player(playerId, draft).skills[skillId]! >>> 6) & 3
  }
  knowsRumor(playerId: string, rumorId: number, draft?: ScriptTransactionDraft): boolean {
    this.rumor(rumorId)
    const row = this.rawPlayer(playerId, draft).rumors.find(r => r.id === rumorId)
    return !!row && !!(row.days || row.milliseconds)
  }
  areaKnown(playerId: string, areaId: number, draft?: ScriptTransactionDraft): boolean {
    return !!(this.area(this.rawPlayer(playerId, draft), areaId).flags & 1)
  }
  advanceStory(value: number, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      check(i32(value), 'invalid story state')
      const pending = this.candidate(draft)
      pending.value.storyState = Math.max(pending.value.storyState, value)
    })
  }
  advanceQuest(
    playerId: string,
    questId: number,
    requested: number,
    giverId: string | null,
    draft: ScriptTransactionDraft,
    host: OriginalCampaignHost,
  ): Readonly<{ changed: boolean; state: number }> {
    return draft.guard(() => {
      const definition = this.quest(questId)
      check(
        integer(requested) && requested >= 0 && requested <= 6 && (giverId === null || id(giverId)),
        'invalid quest transition',
      )
      const pending = this.candidate(draft),
        pc = this.mutablePlayer(pending, playerId),
        previous = pc.quests.find(q => q.id === questId),
        old = questState(previous)
      if ([4, 5, 6].includes(old) || requested <= old) return Object.freeze({ changed: false, state: old })
      const row = previous ?? { id: questId, days: 0, milliseconds: 0, state: 0, padding: 0, rewarded: false }
      if (!previous) {
        pc.quests.push(row)
        pc.quests.sort((a, b) => a.id - b.id)
      }
      // Original4C4D20 awards before4C4E60 can turn completion into5 or6.
      if (requested === 4) {
        check(!row.rewarded, 'quest reward repeated')
        row.rewarded = true
        effect(() =>
          host.awardQuestExperience(
            playerId,
            questId,
            definition.experience,
            this.rewardedQuestIds(playerId, draft),
            draft,
          ),
        )
      }
      const global = pending.value.globalQuests.find(q => q.id === questId)?.state ?? 2
      let applied = requested
      if (global === 2) {
        if (requested === 4 || requested === 5 || requested === 6) {
          pending.value.globalQuests.push({ id: questId, state: requested === 6 ? 6 : 4 })
          pending.value.globalQuests.sort((a, b) => a.id - b.id)
        }
      } else applied = global === 4 ? 5 : 6
      const now = synchronous(() => host.dateTime(draft))
      check(date(now), 'invalid quest DateTime')
      row.state = applied === 6 ? row.state | 0x100 : applied
      row.days = now.days
      row.milliseconds = now.milliseconds
      if (applied === 4) {
        const staged = synchronous(() =>
          host.adjustAlignment(playerId, pc.alignment, definition.alignmentAdjustment, draft),
        )
        check(alignment(staged), 'invalid staged alignment')
        pc.alignment = staged
      }
      if (giverId !== null) {
        if (applied === 2) {
          const reaction = synchronous(() => host.reaction(giverId, playerId, draft))
          check(i32(reaction), 'invalid quest-giver reaction')
          if (reaction < 41) {
            const delta = 41 - reaction
            check(i32(delta), 'quest reaction overflow')
            effect(() => host.adjustReaction(giverId, playerId, delta, draft))
          }
        } else if (applied === 4) effect(() => host.adjustReaction(giverId, playerId, 10, draft))
      }
      if ((row.state & ~0x100) !== 0)
        effect(() => host.notify({ kind: 'quest', playerId, questId, completed: applied === 4 }, draft))
      return Object.freeze({ changed: true, state: questState(row) })
    })
  }
  learnRumor(
    playerId: string,
    rumorId: number,
    draft: ScriptTransactionDraft,
    host: Pick<OriginalCampaignHost, 'dateTime'>,
  ): void {
    draft.guard(() => {
      this.rumor(rumorId)
      // Native captures time before checking whether the rumor is already known.
      const now = synchronous(() => host.dateTime(draft))
      check(date(now), 'invalid rumor DateTime')
      const pc = this.mutablePlayer(this.candidate(draft), playerId),
        previous = pc.rumors.find(r => r.id === rumorId)
      if (previous && (previous.days || previous.milliseconds)) return
      if (previous) {
        previous.days = now.days
        previous.milliseconds = now.milliseconds
      } else {
        pc.rumors.push({ id: rumorId, days: now.days, milliseconds: now.milliseconds })
        pc.rumors.sort((a, b) => a.id - b.id)
      }
    })
  }
  revealArea(
    playerId: string,
    areaId: number,
    draft: ScriptTransactionDraft,
    host: Pick<OriginalCampaignHost, 'notify'>,
  ): void {
    draft.guard(() => {
      const pc = this.mutablePlayer(this.candidate(draft), playerId),
        area = pc.areas.find(a => a.id === areaId)
      check(area, 'unknown area')
      if (area.flags & 1) return
      area.flags |= 1
      effect(() => host.notify({ kind: 'area', playerId, areaId }, draft))
    })
  }
  train(
    playerId: string,
    skillId: number,
    requested: number,
    draft: ScriptTransactionDraft,
    host: Pick<OriginalCampaignHost, 'effectiveBasicSkill' | 'trainingChanged'>,
  ): number {
    return draft.guard(() => {
      this.skill(skillId)
      check(integer(requested) && requested >= 0 && requested <= 3, 'invalid training tier')
      const pc = this.mutablePlayer(this.candidate(draft), playerId),
        packed = this.player(playerId, draft).skills[skillId]!,
        old = (packed >>> 6) & 3
      if (requested > old && requested !== old + 1) return old
      const effective = synchronous(() => host.effectiveBasicSkill(playerId, skillId, packed, draft))
      check(integer(effective) && effective >= 0 && effective <= 20, 'invalid effective basic skill')
      if (effective < [0, 1, 9, 18][requested]!) return old
      pc.skills[skillId] = ((pc.skills[skillId]! & ~0xc0) | (requested << 6)) >>> 0
      effect(() => host.trainingChanged(playerId, skillId, draft))
      return requested
    })
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    this.live()
    const pending = this.pending.get(draft)
    if (!pending) return
    check(
      !pending.prepared && this.state === pending.before && this.generation === pending.generation,
      'superseded campaign draft',
    )
    const points = this.currentPoints(draft),
      projected = this.projected(pending.value, points)
    const candidate = this.internal(this.readCheckpoint(projected, undefined, points)),
      generation = this.generation
    const writes = prepareExactWrites(
      [
        [this, 'state', candidate],
        [this, 'generation', generation + 1],
      ],
      () => this.live(),
      () => this.live(),
    )
    let applied = false
    pending.prepared = {
      apply: () => {
        writes.apply()
        applied = true
      },
      preflightRollback: () => {
        if (applied) writes.preflight(true)
      },
      rollback: () => {
        if (applied) {
          writes.rollback()
          this.generation = generation + 2
          applied = false
        }
      },
    }
  }
  prepareRestore(
    value: unknown,
    at?: OriginalDateTime,
    options?: OriginalCampaignSkillPointRestoreOptions,
  ): PreparedScriptParticipant {
    this.live()
    const points = this.restorePoints(options),
      candidate = this.internal(this.readCheckpoint(value, at, points)),
      generation = this.generation
    const reviewPoints = () => {
      this.live()
      for (const [playerId, expected] of points) {
        const actual = this.readPoints(this.pointReaders.get(playerId)!)
        check(
          actual.every((point, index) => point === expected[index]),
          'campaign restore differs from installed canonical skill points',
        )
      }
    }
    const writes = prepareExactWrites(
      [
        [this, 'state', candidate],
        [this, 'generation', generation + 1],
      ],
      () => this.live(),
      () => this.live(),
    )
    let applied = false,
      finished = false
    return {
      apply: () => {
        check(!applied && !finished, 'replayed campaign restore')
        try {
          reviewPoints()
          writes.apply()
          applied = true
        } catch (error) {
          finished = true
          throw error
        }
      },
      preflightRollback: () => {
        if (applied) {
          reviewPoints()
          writes.preflight(true)
        }
      },
      rollback: () => {
        if (applied) {
          reviewPoints()
          writes.rollback()
          this.generation = generation + 2
          applied = false
        }
        finished = true
      },
    }
  }
  private restorePoints(options?: OriginalCampaignSkillPointRestoreOptions): ReadonlyMap<string, readonly number[]> {
    this.live()
    if (options === undefined) return this.currentPoints()
    check(
      options && !types.isProxy(options) && exact(options, ['skillPoints']),
      'exact skill-point restore options required',
    )
    const descriptor = Object.getOwnPropertyDescriptor(options, 'skillPoints')
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'skill-point restore options must be own data')
    const values: unknown = descriptor.value
    check(
      values &&
        typeof values === 'object' &&
        !types.isProxy(values) &&
        Array.isArray(values) &&
        Object.getPrototypeOf(values) === Array.prototype &&
        values.length === this.pointReaders.size &&
        Reflect.ownKeys(values).length === values.length + 1,
      'complete canonical skill-point restore candidates required',
    )
    const points = new Map<string, readonly number[]>()
    for (let index = 0; index < values.length; index++) {
      const field = Object.getOwnPropertyDescriptor(values, String(index))
      check(
        field &&
          Object.hasOwn(field, 'value') &&
          field.value &&
          !types.isProxy(field.value) &&
          exact(field.value, ['playerId', 'points']),
        'own skill-point restore candidate required',
      )
      const player = Object.getOwnPropertyDescriptor(field.value, 'playerId'),
        counts = Object.getOwnPropertyDescriptor(field.value, 'points')
      check(
        player &&
          counts &&
          Object.hasOwn(player, 'value') &&
          Object.hasOwn(counts, 'value') &&
          typeof player.value === 'string' &&
          this.pointReaders.has(player.value) &&
          !points.has(player.value),
        'unknown or repeated canonical skill-point candidate',
      )
      points.set(player.value, skillPoints(counts.value))
    }
    return points
  }
  validateCheckpoint(
    value: unknown,
    at?: OriginalDateTime,
    options?: OriginalCampaignSkillPointRestoreOptions,
  ): OriginalCampaignSnapshot {
    this.live()
    return this.readCheckpoint(value, at, this.restorePoints(options))
  }
  private readCheckpoint(
    value: unknown,
    at: OriginalDateTime | undefined,
    points: ReadonlyMap<string, readonly number[]>,
  ): OriginalCampaignSnapshot {
    check(at === undefined || date(at), 'invalid checkpoint calendar')
    const notFuture = (time: OriginalDateTime): boolean =>
      at === undefined ||
      BigInt(time.days) * 86400000n + BigInt(time.milliseconds) <= BigInt(at.days) * 86400000n + BigInt(at.milliseconds)
    check(
      exact(value, ['version', 'contentIdentity', 'storyState', 'globalQuests', 'players', 'newspaperQueue']) &&
        value.version === 2 &&
        value.contentIdentity === this.definition.contentIdentity &&
        integer(value.storyState) &&
        value.storyState >= this.definition.storyState &&
        value.storyState <= 0x7fffffff &&
        Array.isArray(value.globalQuests) &&
        Array.isArray(value.players),
      'invalid campaign checkpoint',
    )
    const newspaper = Object.getOwnPropertyDescriptor(value, 'newspaperQueue')
    check(newspaper && Object.hasOwn(newspaper, 'value'), 'newspaper queue must be own DATA')
    readOriginalNewspaperQueue(newspaper.value)
    const globals = value.globalQuests as OriginalCampaignSnapshot['globalQuests']
    check(globals.length <= 1000 && ascending(globals), 'invalid global quest order')
    for (const row of globals) {
      check(exact(row, ['id', 'state']) && (row.state === 4 || row.state === 6), 'invalid module quest state')
      this.quest(row.id)
    }
    const baseline = this.definition.players.map(p => p.id).sort(),
      players = value.players as OriginalCampaignSnapshot['players']
    check(players.length === baseline.length, 'invalid character count')
    for (const [index, pc] of players.entries()) {
      check(
        exact(pc, ['id', 'alignment', 'skills', 'quests', 'rumors', 'areas']) &&
          pc.id === baseline[index] &&
          alignment(pc.alignment) &&
          Array.isArray(pc.skills) &&
          pc.skills.length === 12 &&
          pc.skills.every(u32) &&
          Array.isArray(pc.quests) &&
          pc.quests.length <= 1000 &&
          ascending(pc.quests) &&
          Array.isArray(pc.rumors) &&
          pc.rumors.length <= this.definition.rumorIds.length &&
          ascending(pc.rumors) &&
          Array.isArray(pc.areas) &&
          pc.areas.length === this.definition.areas.length,
        'invalid character state',
      )
      const initial = this.definition.players.find(player => player.id === pc.id)!
      const canonical = points.get(pc.id)
      check(
        pc.skills.every(
          (packed, slot) =>
            ((packed ^ initial.skills[slot]!) & ~(canonical ? 0xff : 0xc0)) === 0 &&
            (!canonical || (packed & 0x3f) === canonical[slot]),
        ),
        'unreviewed skill-point or packed flag mutation',
      )
      for (const q of pc.quests) {
        this.quest(q.id)
        check(
          exact(q, ['id', 'days', 'milliseconds', 'state', 'padding', 'rewarded']) &&
            date(q) &&
            notFuture(q) &&
            integer(q.state) &&
            ((q.state >= 0 && q.state <= 5) || (q.state >= 0x100 && q.state <= 0x105)) &&
            u32(q.padding) &&
            typeof q.rewarded === 'boolean' &&
            (!q.rewarded || [4, 5, 6].includes(questValue(q.state))),
          'invalid personal quest record',
        )
        check(q.state !== 4 || q.rewarded, 'completion lacks its original award receipt')
        check(!(q.state & 0x100) || (q.state & ~0x100) <= 3, 'botched record retains an unreachable terminal state')
        const global = globals.find(row => row.id === q.id)?.state ?? 2
        check(![4, 5].includes(questValue(q.state)) || global === 4, 'personal/global quest disagreement')
        check(questValue(q.state) !== 6 || global === 6, 'personal/global botched quest disagreement')
      }
      for (const rumor of pc.rumors) {
        this.rumor(rumor.id)
        check(exact(rumor, ['id', 'days', 'milliseconds']) && date(rumor) && notFuture(rumor), 'invalid rumor record')
      }
      for (const [offset, area] of pc.areas.entries()) {
        const initial = this.definition.areas[offset]!
        check(
          exact(area, ['id', 'flags']) &&
            area.id === initial.id &&
            integer(area.flags) &&
            area.flags >= 0 &&
            area.flags <= 255 &&
            ((area.flags ^ initial.flags) & ~1) === 0 &&
            (area.flags & initial.flags) === initial.flags,
          'invalid area flags',
        )
      }
    }
    return frozen(structuredClone(value)) as unknown as OriginalCampaignSnapshot
  }
  private value(draft?: ScriptTransactionDraft): OriginalCampaignSnapshot {
    this.live()
    return draft ? (this.pending.get(draft)?.value ?? this.state) : this.state
  }
  private candidate(draft: ScriptTransactionDraft): Pending {
    this.live()
    let pending = this.pending.get(draft)
    if (!pending) {
      const current: Pending = {
        before: this.state,
        generation: this.generation,
        value: structuredClone(this.state) as Mutable<OriginalCampaignSnapshot>,
      }
      pending = current
      this.pending.set(draft, current)
      draft.enlist({
        apply: () => {
          check(
            current.prepared && this.state === current.before && this.generation === current.generation,
            'unsealed or superseded campaign draft',
          )
          current.prepared.apply()
        },
        preflightRollback: () => current.prepared?.preflightRollback?.(),
        rollback: () => current.prepared?.rollback(),
      })
    }
    check(!pending.prepared, 'sealed campaign draft')
    return pending
  }
  private mutablePlayer(pending: Pending, id: string): Mutable<OriginalCampaignPlayer> {
    return pending.value.players.find(p => p.id === id) ?? fail('unregistered character')
  }
  private quest(id: unknown): OriginalCampaignDefinition['quests'][number] {
    return this.definition.quests.find(q => q.id === id) ?? fail('unknown quest')
  }
  private rumor(id: unknown): void {
    check(integer(id) && this.definition.rumorIds.includes(id), 'unknown rumor')
  }
  private skill(id: unknown): asserts id is number {
    check(integer(id) && id >= 0 && id < 12, 'unknown basic skill')
  }
  private area(player: OriginalCampaignPlayer, id: number) {
    return player.areas.find(a => a.id === id) ?? fail('unknown area')
  }
  dispose(): void {
    this.disposed = true
    this.generation++
    this.pointReaders.clear()
    this.pending = new WeakMap()
  }
}
