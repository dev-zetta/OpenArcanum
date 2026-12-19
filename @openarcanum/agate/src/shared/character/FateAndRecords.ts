// SPDX-License-Identifier: GPL-3.0-or-later
import type { AttributeId } from './NeutralStats'
import type { CharacterSkillId } from './CharacterSkills'

export type FateActionKind =
  | 'critical-hit'
  | 'critical-success'
  | 'critical-miss'
  | 'critical-miss-avoid'
  | 'auto-dodge'
  | 'good-reaction'
  | 'reaction-boost'
  | 'heal-full'
  | 'heal'
  | 'identify'
  | 'pickpocket'
  | 'lockpick'
  | 'backstab'
  | 'disarm-trap'
  | 'prowl'
  | 'repair'
  | 'max-damage'

export interface BlessingOrCurseRecord {
  readonly id: string
  readonly name: string
  readonly kind: 'blessing' | 'curse'
  readonly bypassesResistance: boolean
  readonly attributeDeltas: Readonly<Partial<Record<AttributeId, number>>>
  readonly skillDeltas: Readonly<Partial<Record<CharacterSkillId, number>>>
  readonly grantedAt: string
}

export interface ReputationRecord {
  readonly id: string
  readonly title: string
  readonly reactionDelta: number
  readonly alignmentDelta: number
  readonly earnedAt: string
}

export interface InjuryRecord {
  readonly id: string
  readonly kind: 'scar' | 'crippled-arm' | 'crippled-leg' | 'head-trauma' | 'blinded'
  readonly penalty: Readonly<Partial<Record<AttributeId, number>>>
  readonly active: boolean
  readonly inflictedAt: string
  readonly healedAt: string | null
}

export interface ActorCharacterRecordsSnapshot {
  readonly actorId: string
  readonly fateAvailable: number
  readonly fateEarnedDeeds: readonly string[]
  readonly queuedFateAction: FateActionKind | null
  readonly blessingsAndCurses: readonly BlessingOrCurseRecord[]
  readonly reputations: readonly ReputationRecord[]
  readonly killsByPrototype: Readonly<Record<string, number>>
  readonly injuries: readonly InjuryRecord[]
}

/**
 * Multi-actor authoritative Fate Point & Character Record ledger (blessings,
 * curses, reputations, kills, persistent injury history). Every actor has an
 * isolated record partition keyed by actorId.
 */
export default class CharacterRecordsLedger {
  readonly #actors = new Map<
    string,
    {
      fateAvailable: number
      fateEarnedDeeds: Set<string>
      queuedFateAction: FateActionKind | null
      blessingsAndCurses: Map<string, BlessingOrCurseRecord>
      reputations: Map<string, ReputationRecord>
      killsByPrototype: Map<string, number>
      injuries: Map<string, InjuryRecord>
    }
  >()

  private ensure(actorId: string) {
    let row = this.#actors.get(actorId)
    if (!row) {
      row = {
        fateAvailable: 0,
        fateEarnedDeeds: new Set(),
        queuedFateAction: null,
        blessingsAndCurses: new Map(),
        reputations: new Map(),
        killsByPrototype: new Map(),
        injuries: new Map(),
      }
      this.#actors.set(actorId, row)
    }
    return row
  }

  /** Idempotent deed-based Fate Point award (never double-grants for the same deed). */
  awardFatePoint(actorId: string, deedId: string): boolean {
    if (!deedId) throw Object.assign(new Error('Fate deedId is required'), { code: 'INVALID_DEED' })
    const row = this.ensure(actorId)
    if (row.fateEarnedDeeds.has(deedId)) return false
    row.fateEarnedDeeds.add(deedId)
    row.fateAvailable += 1
    return true
  }

  queueFateAction(actorId: string, action: FateActionKind): void {
    const row = this.ensure(actorId)
    if (row.queuedFateAction !== null) {
      throw Object.assign(new Error('A Fate Point action is already queued'), { code: 'FATE_ALREADY_QUEUED' })
    }
    if (row.fateAvailable < 1) {
      throw Object.assign(new Error('No Fate Points available'), { code: 'NO_FATE_POINTS' })
    }
    row.fateAvailable -= 1
    row.queuedFateAction = action
  }

  cancelQueuedFateAction(actorId: string): FateActionKind | null {
    const row = this.ensure(actorId)
    const previous = row.queuedFateAction
    if (previous === null) return null
    row.queuedFateAction = null
    row.fateAvailable += 1
    return previous
  }

  consumeQueuedFateAction(actorId: string, expectedAction: FateActionKind): boolean {
    const row = this.ensure(actorId)
    if (row.queuedFateAction !== expectedAction) return false
    row.queuedFateAction = null
    return true
  }

  grantBlessingOrCurse(
    actorId: string,
    record: Omit<BlessingOrCurseRecord, 'grantedAt'>,
    now = new Date().toISOString(),
  ): void {
    const row = this.ensure(actorId)
    row.blessingsAndCurses.set(record.id, Object.freeze({ ...record, grantedAt: now }))
  }

  removeBlessingOrCurse(actorId: string, id: string): boolean {
    return this.ensure(actorId).blessingsAndCurses.delete(id)
  }

  addReputation(actorId: string, rep: Omit<ReputationRecord, 'earnedAt'>, now = new Date().toISOString()): boolean {
    const row = this.ensure(actorId)
    if (row.reputations.has(rep.id)) return false
    row.reputations.set(rep.id, Object.freeze({ ...rep, earnedAt: now }))
    return true
  }

  recordKill(actorId: string, prototypeKey: string): number {
    const row = this.ensure(actorId)
    const next = (row.killsByPrototype.get(prototypeKey) ?? 0) + 1
    row.killsByPrototype.set(prototypeKey, next)
    return next
  }

  inflictInjury(
    actorId: string,
    id: string,
    kind: InjuryRecord['kind'],
    penalty: Readonly<Partial<Record<AttributeId, number>>>,
    now = new Date().toISOString(),
  ): void {
    const row = this.ensure(actorId)
    row.injuries.set(
      id,
      Object.freeze({
        id,
        kind,
        penalty: Object.freeze({ ...penalty }),
        active: true,
        inflictedAt: now,
        healedAt: null,
      }),
    )
  }

  /** Healing clears active penalty while permanently retaining the injury history entry. */
  healInjury(actorId: string, id: string, now = new Date().toISOString()): boolean {
    const row = this.ensure(actorId)
    const existing = row.injuries.get(id)
    if (!existing || !existing.active) return false
    row.injuries.set(id, Object.freeze({ ...existing, active: false, healedAt: now }))
    return true
  }

  effectiveAttributeModifiers(actorId: string): Readonly<Partial<Record<AttributeId, number>>> {
    const row = this.ensure(actorId)
    const totals: Partial<Record<AttributeId, number>> = {}
    for (const bc of row.blessingsAndCurses.values()) {
      for (const [k, v] of Object.entries(bc.attributeDeltas)) {
        const key = k as AttributeId
        totals[key] = (totals[key] ?? 0) + (v ?? 0)
      }
    }
    for (const inj of row.injuries.values()) {
      if (!inj.active) continue
      for (const [k, v] of Object.entries(inj.penalty)) {
        const key = k as AttributeId
        totals[key] = (totals[key] ?? 0) + (v ?? 0)
      }
    }
    return Object.freeze(totals)
  }

  snapshotActor(actorId: string): ActorCharacterRecordsSnapshot {
    const row = this.ensure(actorId)
    return Object.freeze({
      actorId,
      fateAvailable: row.fateAvailable,
      fateEarnedDeeds: Object.freeze([...row.fateEarnedDeeds].sort()),
      queuedFateAction: row.queuedFateAction,
      blessingsAndCurses: Object.freeze([...row.blessingsAndCurses.values()]),
      reputations: Object.freeze([...row.reputations.values()]),
      killsByPrototype: Object.freeze(Object.fromEntries([...row.killsByPrototype.entries()].sort())),
      injuries: Object.freeze([...row.injuries.values()]),
    })
  }

  snapshotAll(): readonly ActorCharacterRecordsSnapshot[] {
    return Object.freeze([...this.#actors.keys()].sort().map(id => this.snapshotActor(id)))
  }

  restoreAll(snapshots: readonly ActorCharacterRecordsSnapshot[]): void {
    this.#actors.clear()
    for (const snap of snapshots) {
      this.#actors.set(snap.actorId, {
        fateAvailable: snap.fateAvailable,
        fateEarnedDeeds: new Set(snap.fateEarnedDeeds),
        queuedFateAction: snap.queuedFateAction,
        blessingsAndCurses: new Map(snap.blessingsAndCurses.map(row => [row.id, Object.freeze({ ...row })])),
        reputations: new Map(snap.reputations.map(row => [row.id, Object.freeze({ ...row })])),
        killsByPrototype: new Map(Object.entries(snap.killsByPrototype)),
        injuries: new Map(snap.injuries.map(row => [row.id, Object.freeze({ ...row })])),
      })
    }
  }
}
