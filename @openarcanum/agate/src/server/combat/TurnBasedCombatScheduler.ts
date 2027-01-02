// SPDX-License-Identifier: GPL-3.0-or-later

export type CombatMode = 'real-time' | 'turn-based' | 'fast-turn-based'

export interface TurnCombatant {
  readonly actorId: string
  readonly speed: number
  readonly dexterity: number
  readonly isPlayer: boolean
  ap: number
  readonly maxAp: number
  fatigue: number
  readonly maxFatigue: number
  conscious: boolean
  alive: boolean
}

export interface TurnActionCostResult {
  readonly ok: true
  readonly apSpent: number
  readonly fatigueOverreach: number
  readonly remainingAp: number
  readonly remainingFatigue: number
  readonly collapsedUnconscious: boolean
}

export interface TurnSchedulerSnapshot {
  readonly mode: CombatMode
  readonly active: boolean
  readonly round: number
  readonly activeActorId: string | null
  readonly turnStartedAtMs: number
  readonly turnTimeoutMs: number | null
  readonly order: readonly {
    readonly actorId: string
    readonly ap: number
    readonly maxAp: number
    readonly fatigue: number
    readonly conscious: boolean
    readonly alive: boolean
  }[]
}

/**
 * Authoritative Turn-Based & Fast Turn-Based combat scheduler (Phase B3, F21).
 * Fast Turn-Based changes presentation pacing only — AP math, fatigue
 * overreach, and initiative order are strictly identical. In multiplayer
 * encounters, optional turnTimeoutMs prevents disconnected/idle players from
 * stalling the encounter.
 */
export default class TurnBasedCombatScheduler {
  #mode: CombatMode
  readonly #allowTurnBased: boolean
  readonly #turnTimeoutMs: number | null
  #active = false
  #round = 0
  #turnIndex = 0
  #turnStartedAtMs = 0
  #combatants: TurnCombatant[] = []

  constructor(
    options: {
      readonly initialMode?: CombatMode
      readonly allowTurnBased?: boolean
      readonly turnTimeoutMs?: number | null
    } = {},
  ) {
    this.#allowTurnBased = options.allowTurnBased ?? true
    this.#mode = options.initialMode ?? 'real-time'
    if (this.#mode !== 'real-time' && !this.#allowTurnBased) {
      throw Object.assign(new Error('Turn-based combat is disabled by host policy'), { code: 'TURN_BASED_DISABLED' })
    }
    this.#turnTimeoutMs = options.turnTimeoutMs ?? null
  }

  get mode(): CombatMode {
    return this.#mode
  }
  get active(): boolean {
    return this.#active
  }
  get round(): number {
    return this.#round
  }

  setMode(mode: CombatMode): void {
    if (mode !== 'real-time' && !this.#allowTurnBased) {
      throw Object.assign(new Error('Turn-based combat is disabled by host policy'), { code: 'TURN_BASED_DISABLED' })
    }
    this.#mode = mode
    if (mode === 'real-time') this.endEncounter()
  }

  startEncounter(
    participants: readonly {
      readonly actorId: string
      readonly speed: number
      readonly dexterity: number
      readonly isPlayer: boolean
      readonly fatigue: number
      readonly maxFatigue: number
      readonly conscious?: boolean
      readonly alive?: boolean
    }[],
    nowMs = Date.now(),
  ): void {
    if (this.#mode === 'real-time') {
      throw Object.assign(new Error('Cannot start a turn-based encounter while in real-time mode'), {
        code: 'NOT_TURN_BASED',
      })
    }
    if (!participants.length) {
      throw Object.assign(new Error('At least one combatant is required'), { code: 'EMPTY_ENCOUNTER' })
    }
    this.#combatants = participants
      .map(p => {
        const maxAp = Math.max(1, Math.trunc(p.speed))
        return {
          actorId: p.actorId,
          speed: p.speed,
          dexterity: p.dexterity,
          isPlayer: p.isPlayer,
          ap: maxAp,
          maxAp,
          fatigue: Math.max(0, Math.trunc(p.fatigue)),
          maxFatigue: Math.max(1, Math.trunc(p.maxFatigue)),
          conscious: p.conscious ?? true,
          alive: p.alive ?? true,
        }
      })
      .sort((a, b) => b.speed - a.speed || b.dexterity - a.dexterity || a.actorId.localeCompare(b.actorId))
    this.#active = true
    this.#round = 1
    this.#turnIndex = 0
    this.#turnStartedAtMs = nowMs
    this.#advanceToNextEligible(nowMs)
  }

  endEncounter(): void {
    this.#active = false
    this.#round = 0
    this.#turnIndex = 0
    this.#combatants = []
  }

  activeActor(): TurnCombatant | null {
    if (!this.#active || !this.#combatants.length) return null
    return this.#combatants[this.#turnIndex] ?? null
  }

  /**
   * Spends AP for the active actor, allowing fatigue overreach when AP is short
   * (up to available fatigue). Reaching 0 fatigue collapses the actor unconscious.
   */
  spendAction(actorId: string, apCost: number, allowOverreach = true): TurnActionCostResult {
    if (!this.#active)
      throw Object.assign(new Error('No turn-based encounter is active'), { code: 'NO_ACTIVE_ENCOUNTER' })
    if (!Number.isSafeInteger(apCost) || apCost < 1)
      throw Object.assign(new Error('Action AP cost must be >= 1'), { code: 'INVALID_AP_COST' })
    const current = this.activeActor()
    if (!current || current.actorId !== actorId) {
      throw Object.assign(new Error(`It is not ${actorId}'s turn`), { code: 'NOT_YOUR_TURN' })
    }
    if (!current.alive || !current.conscious) {
      throw Object.assign(new Error('Incapacitated actor cannot act'), { code: 'ACTOR_INCAPACITATED' })
    }
    if (current.ap >= apCost) {
      current.ap -= apCost
      return Object.freeze({
        ok: true,
        apSpent: apCost,
        fatigueOverreach: 0,
        remainingAp: current.ap,
        remainingFatigue: current.fatigue,
        collapsedUnconscious: false,
      })
    }
    const shortfall = apCost - current.ap
    if (!allowOverreach || current.fatigue < shortfall) {
      throw Object.assign(
        new Error(`Insufficient AP (${current.ap}) and fatigue (${current.fatigue}) for ${apCost} AP action`),
        { code: 'INSUFFICIENT_AP' },
      )
    }
    const apSpent = current.ap
    current.ap = 0
    current.fatigue -= shortfall
    const collapsedUnconscious = current.fatigue <= 0
    if (collapsedUnconscious) current.conscious = false
    return Object.freeze({
      ok: true,
      apSpent,
      fatigueOverreach: shortfall,
      remainingAp: 0,
      remainingFatigue: current.fatigue,
      collapsedUnconscious,
    })
  }

  refundAction(actorId: string, apRefund: number, fatigueRefund = 0): void {
    if (!this.#active) return
    const current = this.activeActor()
    if (!current || current.actorId !== actorId) return
    if (Number.isSafeInteger(apRefund) && apRefund > 0) {
      current.ap = Math.min(current.maxAp, current.ap + apRefund)
    }
    if (Number.isSafeInteger(fatigueRefund) && fatigueRefund > 0) {
      current.fatigue = Math.min(current.maxFatigue, current.fatigue + fatigueRefund)
      if (current.fatigue > 0 && current.alive) current.conscious = true
    }
  }

  endTurn(actorId: string, nowMs = Date.now()): string | null {
    if (!this.#active)
      throw Object.assign(new Error('No turn-based encounter is active'), { code: 'NO_ACTIVE_ENCOUNTER' })
    const current = this.activeActor()
    if (!current || current.actorId !== actorId) {
      throw Object.assign(new Error(`It is not ${actorId}'s turn`), { code: 'NOT_YOUR_TURN' })
    }
    this.#stepTurn(nowMs)
    return this.activeActor()?.actorId ?? null
  }

  /** Enforces multiplayer turn timeout without stalling other players. */
  tickTimeout(nowMs: number): boolean {
    if (!this.#active || this.#turnTimeoutMs === null) return false
    if (nowMs - this.#turnStartedAtMs < this.#turnTimeoutMs) return false
    this.#stepTurn(nowMs)
    return true
  }

  markActorLife(actorId: string, alive: boolean, conscious: boolean): void {
    const actor = this.#combatants.find(c => c.actorId === actorId)
    if (!actor) return
    actor.alive = alive
    actor.conscious = alive && conscious
  }

  #stepTurn(nowMs: number): void {
    this.#turnIndex += 1
    if (this.#turnIndex >= this.#combatants.length) {
      this.#turnIndex = 0
      this.#round += 1
      for (const c of this.#combatants) {
        if (c.alive && c.conscious) c.ap = c.maxAp
      }
    }
    this.#turnStartedAtMs = nowMs
    this.#advanceToNextEligible(nowMs)
  }

  #advanceToNextEligible(nowMs: number): void {
    for (let i = 0; i < this.#combatants.length; i++) {
      const current = this.#combatants[this.#turnIndex]
      if (current && current.alive && current.conscious) {
        this.#turnStartedAtMs = nowMs
        return
      }
      this.#turnIndex += 1
      if (this.#turnIndex >= this.#combatants.length) {
        this.#turnIndex = 0
        this.#round += 1
        for (const c of this.#combatants) {
          if (c.alive && c.conscious) c.ap = c.maxAp
        }
      }
    }
    this.endEncounter()
  }

  snapshot(): TurnSchedulerSnapshot {
    return Object.freeze({
      mode: this.#mode,
      active: this.#active,
      round: this.#round,
      activeActorId: this.activeActor()?.actorId ?? null,
      turnStartedAtMs: this.#turnStartedAtMs,
      turnTimeoutMs: this.#turnTimeoutMs,
      order: Object.freeze(
        this.#combatants.map(c =>
          Object.freeze({
            actorId: c.actorId,
            ap: c.ap,
            maxAp: c.maxAp,
            fatigue: c.fatigue,
            conscious: c.conscious,
            alive: c.alive,
          }),
        ),
      ),
    })
  }
}
