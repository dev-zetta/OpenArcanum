// SPDX-License-Identifier: GPL-3.0-or-later

export type QuestStatus = 'mentioned' | 'accepted' | 'completed' | 'botched' | 'failed'

export interface ActiveNpcConversation {
  readonly conversationId: string
  readonly npcId: string
  readonly speakerActorId: string
  readonly speakerIntelligence: number
  readonly observers: Set<string>
  readonly startedAtMs: number
  pendingVote: {
    readonly branchId: string
    readonly options: readonly string[]
    readonly eligibleVoters: readonly string[]
    readonly votes: Map<string, string>
    readonly deadlineMs: number
  } | null
}

export interface QuestRecord {
  readonly questId: string
  readonly title: string
  readonly status: QuestStatus
  readonly rewardClaimed: boolean
  readonly updatedDay: number
  readonly updatedHour: number
  readonly completedByActorId: string | null
}

export interface CampaignEndingState {
  readonly ended: boolean
  readonly endingId: string | null
  readonly outcome: 'victory' | 'defeat' | 'alternate' | null
  readonly epilogueSlides: readonly string[]
  readonly triggeredAt: string | null
}

/**
 * Multi-player Co-op Dialogue, Shared World Quests, Per-Actor Rumors,
 * Optional Major-Branch Voting & Campaign Ending Coordinator (F31, F32, F41).
 */
export default class CoopDialogueAndQuestCoordinator {
  readonly #activeByNpc = new Map<string, ActiveNpcConversation>()
  readonly #quests = new Map<string, QuestRecord>()
  readonly #rumorsByActor = new Map<
    string,
    Map<string, { readonly id: string; readonly text: string; readonly learnedDay: number }>
  >()
  #ending: CampaignEndingState = Object.freeze({
    ended: false,
    endingId: null,
    outcome: null,
    epilogueSlides: Object.freeze([]),
    triggeredAt: null,
  })
  #nextConvId = 1

  openConversation(options: {
    readonly npcId: string
    readonly speakerActorId: string
    readonly speakerIntelligence: number
    readonly nearbyObserverActorIds?: readonly string[]
    readonly nowMs?: number
  }): ActiveNpcConversation {
    const existing = this.#activeByNpc.get(options.npcId)
    if (existing) {
      throw Object.assign(new Error(`NPC ${options.npcId} is currently conversing with ${existing.speakerActorId}`), {
        code: 'NPC_BUSY',
      })
    }
    const observers = new Set<string>(
      (options.nearbyObserverActorIds ?? []).filter(id => id !== options.speakerActorId),
    )
    const conv: ActiveNpcConversation = {
      conversationId: `conv-${this.#nextConvId++}`,
      npcId: options.npcId,
      speakerActorId: options.speakerActorId,
      speakerIntelligence: options.speakerIntelligence,
      observers,
      startedAtMs: options.nowMs ?? Date.now(),
      pendingVote: null,
    }
    this.#activeByNpc.set(options.npcId, conv)
    return conv
  }

  /** Low-Intelligence Arcanum dialogue mode triggers when speaker INT <= 4. */
  isLowIntelligenceSpeaker(npcId: string): boolean {
    const conv = this.#activeByNpc.get(npcId)
    return Boolean(conv && conv.speakerIntelligence <= 4)
  }

  assertCanReply(npcId: string, actorId: string): ActiveNpcConversation {
    const conv = this.#activeByNpc.get(npcId)
    if (!conv) throw Object.assign(new Error('No active conversation with that NPC'), { code: 'NO_CONVERSATION' })
    if (conv.speakerActorId !== actorId) {
      throw Object.assign(new Error('Only the active speaker may select dialogue replies'), {
        code: 'OBSERVER_CANNOT_REPLY',
      })
    }
    return conv
  }

  closeConversation(npcId: string, actorId?: string): boolean {
    const conv = this.#activeByNpc.get(npcId)
    if (!conv) return false
    if (actorId && conv.speakerActorId !== actorId) {
      throw Object.assign(new Error('Only the active speaker may close the conversation'), { code: 'FORBIDDEN' })
    }
    return this.#activeByNpc.delete(npcId)
  }

  /** Automatically releases any NPC locked by a disconnected or incapacitated speaker. */
  releaseConversationsForActor(actorId: string): number {
    let released = 0
    for (const [npcId, conv] of [...this.#activeByNpc.entries()]) {
      if (conv.speakerActorId === actorId) {
        this.#activeByNpc.delete(npcId)
        released += 1
      } else {
        conv.observers.delete(actorId)
      }
    }
    return released
  }

  startMajorBranchVote(options: {
    readonly npcId: string
    readonly speakerActorId: string
    readonly branchId: string
    readonly choices: readonly string[]
    readonly timeoutMs: number
    readonly nowMs?: number
  }): void {
    const conv = this.assertCanReply(options.npcId, options.speakerActorId)
    if (options.choices.length < 2)
      throw Object.assign(new Error('Branch vote requires at least 2 choices'), { code: 'INVALID_VOTE' })
    const eligible = [conv.speakerActorId, ...conv.observers]
    conv.pendingVote = {
      branchId: options.branchId,
      options: Object.freeze([...options.choices]),
      eligibleVoters: Object.freeze(eligible),
      votes: new Map(),
      deadlineMs: (options.nowMs ?? Date.now()) + Math.max(1000, options.timeoutMs),
    }
  }

  castBranchVote(
    npcId: string,
    actorId: string,
    choiceId: string,
    nowMs = Date.now(),
  ): { readonly resolved: boolean; readonly winningChoice: string | null } {
    const conv = this.#activeByNpc.get(npcId)
    if (!conv?.pendingVote) throw Object.assign(new Error('No active branch vote'), { code: 'NO_ACTIVE_VOTE' })
    const vote = conv.pendingVote
    if (!vote.eligibleVoters.includes(actorId))
      throw Object.assign(new Error('Actor is not eligible to vote'), { code: 'FORBIDDEN' })
    if (!vote.options.includes(choiceId))
      throw Object.assign(new Error('Invalid branch vote choice'), { code: 'INVALID_VOTE' })
    vote.votes.set(actorId, choiceId)

    const allVoted = vote.eligibleVoters.every(id => vote.votes.has(id))
    if (!allVoted && nowMs < vote.deadlineMs) {
      return Object.freeze({ resolved: false, winningChoice: null })
    }
    const tally = new Map<string, number>()
    for (const c of vote.votes.values()) tally.set(c, (tally.get(c) ?? 0) + 1)
    let winner = vote.votes.get(conv.speakerActorId) ?? vote.options[0]!
    let bestCount = tally.get(winner) ?? 0
    for (const [choice, count] of tally.entries()) {
      if (count > bestCount) {
        winner = choice
        bestCount = count
      }
    }
    conv.pendingVote = null
    return Object.freeze({ resolved: true, winningChoice: winner })
  }

  /**
   * Shared world quest state transitions with atomic once-only reward commit.
   */
  setQuestStatus(options: {
    readonly questId: string
    readonly title: string
    readonly status: QuestStatus
    readonly actorId: string
    readonly day: number
    readonly hour: number
  }): { readonly record: QuestRecord; readonly grantRewardNow: boolean } {
    if (this.#ending.ended) {
      throw Object.assign(new Error('Campaign has already reached a terminal ending'), { code: 'CAMPAIGN_ENDED' })
    }
    const existing = this.#quests.get(options.questId)
    const alreadyRewarded = existing?.rewardClaimed ?? false
    const grantRewardNow = options.status === 'completed' && !alreadyRewarded
    const next: QuestRecord = Object.freeze({
      questId: options.questId,
      title: options.title,
      status: options.status,
      rewardClaimed: alreadyRewarded || grantRewardNow,
      updatedDay: options.day,
      updatedHour: options.hour,
      completedByActorId:
        options.status === 'completed'
          ? (existing?.completedByActorId ?? options.actorId)
          : (existing?.completedByActorId ?? null),
    })
    this.#quests.set(options.questId, next)
    return Object.freeze({ record: next, grantRewardNow })
  }

  questLog(): readonly QuestRecord[] {
    return Object.freeze([...this.#quests.values()])
  }

  learnRumor(actorId: string, rumorId: string, text: string, day: number): boolean {
    const map = this.#rumorsByActor.get(actorId) ?? new Map()
    if (map.has(rumorId)) return false
    map.set(rumorId, Object.freeze({ id: rumorId, text, learnedDay: day }))
    this.#rumorsByActor.set(actorId, map)
    return true
  }

  rumorsForActor(
    actorId: string,
  ): readonly { readonly id: string; readonly text: string; readonly learnedDay: number }[] {
    return Object.freeze([...(this.#rumorsByActor.get(actorId)?.values() ?? [])])
  }

  triggerCampaignEnding(
    endingId: string,
    outcome: 'victory' | 'defeat' | 'alternate',
    epilogueSlides: readonly string[],
    now = new Date().toISOString(),
  ): CampaignEndingState {
    if (this.#ending.ended) return this.#ending
    this.#ending = Object.freeze({
      ended: true,
      endingId,
      outcome,
      epilogueSlides: Object.freeze([...epilogueSlides]),
      triggeredAt: now,
    })
    return this.#ending
  }

  get endingState(): CampaignEndingState {
    return this.#ending
  }
}
