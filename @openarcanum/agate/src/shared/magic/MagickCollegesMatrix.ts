// SPDX-License-Identifier: GPL-3.0-or-later
import { createLiveArrayProxy, getActiveExtendedRules } from '../editor/ExtendedModdableRulesCatalog'
import { evaluateAptitudeInterference, spellResistanceFromTargetAptitude } from './AptitudeAndInterference'

export const MAGICK_COLLEGES = Object.freeze([
  'conveyance',
  'divination',
  'air',
  'earth',
  'fire',
  'water',
  'force',
  'mental',
  'meta',
  'morph',
  'nature',
  'necromantic-black',
  'necromantic-white',
  'phantasm',
  'summoning',
  'temporal',
] as const)
export type MagickCollegeId = (typeof MAGICK_COLLEGES)[number]
export type SpellTargetKind = 'self' | 'actor' | 'tile' | 'area' | 'portal' | 'corpse' | 'item'
export type SpellEffectCategory =
  'damage' | 'heal' | 'buff' | 'debuff' | 'control' | 'summon' | 'utility' | 'teleport' | 'resurrect'

export interface CollegeSpellDefinition {
  readonly spellId: number // 0..79 (or custom mod spellId >= 80)
  readonly college: MagickCollegeId
  readonly tier: 1 | 2 | 3 | 4 | 5
  readonly name: string
  readonly willpowerRequired: number
  readonly fatigueCost: number
  readonly maintained: boolean
  readonly upkeepPerTick: number
  readonly targetKind: SpellTargetKind
  readonly effectCategory: SpellEffectCategory
  readonly multiplayerPlayerTargetAllowed: boolean
}

export const ALL_COLLEGE_SPELLS: readonly CollegeSpellDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().spellsList as readonly CollegeSpellDefinition[],
)

export function getCollegeSpell(spellId: number): CollegeSpellDefinition {
  const spell = getActiveExtendedRules().spellsById[spellId] as CollegeSpellDefinition | undefined
  if (!spell) throw Object.assign(new Error(`Unknown college spell ${spellId}`), { code: 'UNKNOWN_SPELL' })
  return spell
}

export interface MaintainedSpellInstance {
  readonly instanceId: string
  readonly casterActorId: string
  readonly spellId: number
  readonly targetId: string
  readonly upkeepPerTick: number
}

export interface CastSpellRequest {
  readonly casterActorId: string
  readonly spellId: number
  readonly casterWillpower: number
  readonly casterIntelligence: number
  readonly casterFatigue: number
  readonly casterAptitude: number
  readonly targetId: string
  readonly targetIsHumanPlayer: boolean
  readonly targetAptitude?: number
  readonly viaScroll?: boolean
  readonly roll0to99: number
}

export interface CastSpellOutcome {
  readonly ok: true
  readonly succeeded: boolean
  readonly reason?: 'TECH_INTERFERENCE_FIZZLE' | 'TARGET_RESISTED'
  readonly fatigueSpent: number
  readonly remainingFatigue: number
  readonly collapsedUnconscious: boolean
  readonly maintainedInstanceId: string | null
  readonly scrollConsumed: boolean
}

/**
 * Multi-actor authoritative Magick Casting, Maintained Spells, Item Mana, and
 * Identification manager (F25, F26, F27, F28).
 */
export default class MagickCastingEngine {
  readonly #knownSpells = new Map<string, Set<number>>()
  readonly #maintained = new Map<string, MaintainedSpellInstance[]>()
  readonly #identifiedItems = new Map<string, Set<string>>()
  readonly #itemMana = new Map<string, { current: number; max: number }>()
  #nextInstance = 1

  learnSpell(actorId: string, spellId: number, willpower: number, intelligence = 8, actorLevel?: number): void {
    const spell = getCollegeSpell(spellId)
    if (intelligence < 5) {
      throw Object.assign(new Error(`Cannot learn ${spell.name}: Intelligence must be at least 5`), {
        code: 'INSUFFICIENT_INTELLIGENCE',
      })
    }
    if (actorLevel !== undefined) {
      const minLevels = [1, 1, 5, 10, 15] as const
      const minLv = minLevels[spell.tier - 1] ?? 15
      if (actorLevel < minLv) {
        throw Object.assign(new Error(`${spell.name} requires Character Level ${minLv}`), {
          code: 'INSUFFICIENT_LEVEL',
        })
      }
    }
    if (willpower < spell.willpowerRequired) {
      throw Object.assign(new Error(`${spell.name} requires Willpower ${spell.willpowerRequired}`), {
        code: 'INSUFFICIENT_WILLPOWER',
      })
    }
    const known = this.#knownSpells.get(actorId) ?? new Set<number>()
    if (known.has(spellId))
      throw Object.assign(new Error(`${spell.name} is already learned`), { code: 'ALREADY_LEARNED' })
    if (spell.tier > 1) {
      const prevTierSpells = getActiveExtendedRules().spellsList.filter(
        s => s.college === spell.college && s.tier === spell.tier - 1,
      )
      const hasPrevTier =
        prevTierSpells.length > 0 ? prevTierSpells.some(s => known.has(s.spellId)) : known.has(spellId - 1)
      if (!hasPrevTier) {
        throw Object.assign(new Error(`Must learn tier ${spell.tier - 1} in ${spell.college} first`), {
          code: 'PREREQUISITE_SPELL_REQUIRED',
        })
      }
    }
    known.add(spellId)
    this.#knownSpells.set(actorId, known)
  }

  knownSpells(actorId: string): readonly number[] {
    return Object.freeze([...(this.#knownSpells.get(actorId) ?? [])].sort((a, b) => a - b))
  }

  maintainedSpells(actorId: string): readonly MaintainedSpellInstance[] {
    return Object.freeze([...(this.#maintained.get(actorId) ?? [])])
  }

  /**
   * Authentic Arcanum 1.0.7.4 College Mastery: learning all 5 spells in a college
   * halves the initial fatigue cost and ongoing upkeep of every spell in that college.
   */
  isCollegeMastered(actorId: string, college: MagickCollegeId): boolean {
    const known = this.#knownSpells.get(actorId)
    if (!known || known.size < 5) return false
    const collegeSpells = getActiveExtendedRules().spellsList.filter(s => s.college === college)
    if (collegeSpells.length < 5) return false
    return collegeSpells.every(s => known.has(s.spellId))
  }

  castSpell(req: CastSpellRequest): CastSpellOutcome {
    const spell = getCollegeSpell(req.spellId)
    if (!req.viaScroll && !this.#knownSpells.get(req.casterActorId)?.has(req.spellId)) {
      throw Object.assign(new Error(`Actor ${req.casterActorId} does not know ${spell.name}`), {
        code: 'SPELL_NOT_KNOWN',
      })
    }
    if (req.targetIsHumanPlayer && !spell.multiplayerPlayerTargetAllowed) {
      throw Object.assign(new Error(`${spell.name} cannot target another player character in multiplayer`), {
        code: 'PLAYER_TARGET_FORBIDDEN',
      })
    }
    const mastered = !req.viaScroll && this.isCollegeMastered(req.casterActorId, spell.college)
    const fatigueCost = req.viaScroll
      ? 0
      : mastered
        ? Math.max(1, Math.floor(spell.fatigueCost / 2))
        : spell.fatigueCost
    const effectiveUpkeep =
      mastered && spell.upkeepPerTick > 0 ? Math.max(1, Math.floor(spell.upkeepPerTick / 2)) : spell.upkeepPerTick
    if (req.casterFatigue < fatigueCost) {
      throw Object.assign(new Error(`Insufficient fatigue (${req.casterFatigue}) for ${spell.name} (${fatigueCost})`), {
        code: 'INSUFFICIENT_FATIGUE',
      })
    }
    const maxSlots = Math.max(0, Math.floor(req.casterIntelligence / 4))
    const active = this.#maintained.get(req.casterActorId) ?? []
    if (spell.maintained && active.length >= maxSlots) {
      throw Object.assign(new Error(`Maintained spell limit (${maxSlots}) reached`), {
        code: 'MAINTAINED_LIMIT_REACHED',
      })
    }

    const remainingFatigue = req.casterFatigue - fatigueCost
    const collapsedUnconscious = remainingFatigue <= 0
    const interference = evaluateAptitudeInterference(req.casterAptitude)
    const tierFizzleBonus = interference.spellCriticalFailurePercent > 0 ? (spell.tier - 1) * 4 : 0
    const effectiveFizzlePct = Math.min(95, interference.spellCriticalFailurePercent + tierFizzleBonus)
    // Failed cast still pays fatigue cost & consumes scroll.
    if (req.roll0to99 < effectiveFizzlePct) {
      if (collapsedUnconscious) this.dropAllMaintained(req.casterActorId)
      return Object.freeze({
        ok: true,
        succeeded: false,
        reason: 'TECH_INTERFERENCE_FIZZLE',
        fatigueSpent: fatigueCost,
        remainingFatigue,
        collapsedUnconscious,
        maintainedInstanceId: null,
        scrollConsumed: Boolean(req.viaScroll),
      })
    }
    const resist = req.targetAptitude !== undefined ? spellResistanceFromTargetAptitude(req.targetAptitude) : 0
    if (spell.effectCategory !== 'buff' && spell.effectCategory !== 'utility' && req.roll0to99 < resist) {
      if (collapsedUnconscious) this.dropAllMaintained(req.casterActorId)
      return Object.freeze({
        ok: true,
        succeeded: false,
        reason: 'TARGET_RESISTED',
        fatigueSpent: fatigueCost,
        remainingFatigue,
        collapsedUnconscious,
        maintainedInstanceId: null,
        scrollConsumed: Boolean(req.viaScroll),
      })
    }

    let maintainedInstanceId: string | null = null
    if (spell.maintained && !collapsedUnconscious) {
      maintainedInstanceId = `spell-${this.#nextInstance++}`
      active.push(
        Object.freeze({
          instanceId: maintainedInstanceId,
          casterActorId: req.casterActorId,
          spellId: req.spellId,
          targetId: req.targetId,
          upkeepPerTick: effectiveUpkeep,
        }),
      )
      this.#maintained.set(req.casterActorId, active)
    } else if (collapsedUnconscious) {
      this.dropAllMaintained(req.casterActorId)
    }

    return Object.freeze({
      ok: true,
      succeeded: true,
      fatigueSpent: fatigueCost,
      remainingFatigue,
      collapsedUnconscious,
      maintainedInstanceId,
      scrollConsumed: Boolean(req.viaScroll),
    })
  }

  cancelMaintained(actorId: string, instanceId: string): boolean {
    const list = this.#maintained.get(actorId)
    if (!list) return false
    const idx = list.findIndex(item => item.instanceId === instanceId || String(item.spellId) === instanceId)
    if (idx < 0) return false
    list.splice(idx, 1)
    return true
  }

  /** Automatically drops all maintained spells on unconsciousness or death. */
  dropAllMaintained(actorId: string): number {
    const count = this.#maintained.get(actorId)?.length ?? 0
    this.#maintained.set(actorId, [])
    return count
  }

  tickMaintainedUpkeep(
    actorId: string,
    currentFatigue: number,
  ): { readonly remainingFatigue: number; readonly droppedDueToExhaustion: boolean } {
    const list = this.#maintained.get(actorId) ?? []
    const upkeep = list.reduce((sum, item) => sum + item.upkeepPerTick, 0)
    if (upkeep <= 0) return Object.freeze({ remainingFatigue: currentFatigue, droppedDueToExhaustion: false })
    const remaining = Math.max(0, currentFatigue - upkeep)
    if (remaining <= 0) {
      this.dropAllMaintained(actorId)
      return Object.freeze({ remainingFatigue: 0, droppedDueToExhaustion: true })
    }
    return Object.freeze({ remainingFatigue: remaining, droppedDueToExhaustion: false })
  }

  /** Item Identification (F27): hidden magickal properties stay concealed until identified per actor. */
  identifyItem(actorId: string, itemId: string): void {
    const set = this.#identifiedItems.get(actorId) ?? new Set<string>()
    set.add(itemId)
    this.#identifiedItems.set(actorId, set)
  }

  isItemIdentified(actorId: string, itemId: string): boolean {
    return this.#identifiedItems.get(actorId)?.has(itemId) ?? false
  }

  registerItemMana(itemId: string, current: number, max: number): void {
    this.#itemMana.set(itemId, { current: Math.max(0, Math.min(max, current)), max: Math.max(1, max) })
  }

  consumeItemMana(itemId: string, amount: number): number {
    const pool = this.#itemMana.get(itemId)
    if (!pool || pool.current < amount) {
      throw Object.assign(new Error(`Item ${itemId} lacks ${amount} mana`), { code: 'INSUFFICIENT_ITEM_MANA' })
    }
    pool.current -= amount
    return pool.current
  }

  rechargeItemMana(itemId: string, amount: number): number {
    const pool = this.#itemMana.get(itemId)
    if (!pool) return 0
    pool.current = Math.min(pool.max, pool.current + Math.max(0, amount))
    return pool.current
  }
}
