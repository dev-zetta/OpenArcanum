// SPDX-License-Identifier: GPL-3.0-or-later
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
  readonly spellId: number // 0..79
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

const TIER_WP = [6, 9, 12, 15, 18] as const

type SpellSpec = readonly [string, number, boolean, number, SpellTargetKind, SpellEffectCategory, boolean?]

const COLLEGE_SPELLS_RAW: Readonly<
  Record<MagickCollegeId, readonly [SpellSpec, SpellSpec, SpellSpec, SpellSpec, SpellSpec]>
> = {
  conveyance: [
    ['Disarm', 10, false, 0, 'actor', 'debuff'],
    ['Unlocking Cantrip', 15, false, 0, 'portal', 'utility'],
    ['Unseen Force', 20, false, 0, 'actor', 'damage'],
    ['Spatial Distortion', 25, false, 0, 'tile', 'teleport'],
    ['Teleport', 50, false, 0, 'self', 'teleport'],
  ],
  divination: [
    ['Sense Alignment', 5, false, 0, 'actor', 'utility'],
    ['See Contents', 10, false, 0, 'portal', 'utility'],
    ['Read Aura', 15, false, 0, 'actor', 'utility'],
    ['Sense Hidden', 20, true, 2, 'self', 'utility'],
    ['Divine Magic', 25, false, 0, 'item', 'utility'],
  ],
  air: [
    ['Vitality of Air', 10, true, 1, 'actor', 'buff'],
    ['Poison Vapours', 15, false, 0, 'area', 'damage'],
    ['Call Winds', 20, false, 0, 'area', 'debuff'],
    ['Body of Air', 25, true, 3, 'self', 'buff'],
    ['Call Air Elemental', 40, true, 4, 'tile', 'summon'],
  ],
  earth: [
    ['Strength of Earth', 10, true, 1, 'actor', 'buff'],
    ['Stone Throw', 15, false, 0, 'actor', 'damage'],
    ['Wall of Stone', 20, true, 2, 'tile', 'utility'],
    ['Body of Stone', 25, true, 3, 'self', 'buff'],
    ['Call Earth Elemental', 40, true, 4, 'tile', 'summon'],
  ],
  fire: [
    ['Agility of Fire', 10, true, 1, 'actor', 'buff'],
    ['Wall of Fire', 15, true, 2, 'tile', 'damage'],
    ['Fireflash', 25, false, 0, 'area', 'damage'],
    ['Body of Fire', 25, true, 3, 'self', 'buff'],
    ['Call Fire Elemental', 40, true, 4, 'tile', 'summon'],
  ],
  water: [
    ['Purity of Water', 10, true, 1, 'actor', 'buff'],
    ['Call Fog', 15, true, 2, 'area', 'debuff'],
    ['Squall of Ice', 20, false, 0, 'area', 'damage'],
    ['Body of Water', 25, true, 3, 'self', 'buff'],
    ['Call Water Elemental', 40, true, 4, 'tile', 'summon'],
  ],
  force: [
    ['Shield of Protection', 10, true, 1, 'self', 'buff'],
    ['Jolt', 15, false, 0, 'area', 'damage'],
    ['Wall of Force', 20, true, 2, 'tile', 'utility'],
    ['Bolt of Lightning', 30, false, 0, 'actor', 'damage'],
    ['Disintegrate', 50, false, 0, 'actor', 'damage'],
  ],
  mental: [
    ['Charm', 15, true, 2, 'actor', 'control', false],
    ['Stun', 15, false, 0, 'actor', 'debuff'],
    ['Drain Will', 20, true, 2, 'actor', 'debuff'],
    ['Nightmare', 25, false, 0, 'area', 'debuff'],
    ['Dominate Will', 40, true, 4, 'actor', 'control', false],
  ],
  meta: [
    ['Dweomer Shield', 15, true, 2, 'actor', 'buff'],
    ['Disperse Magick', 20, false, 0, 'area', 'utility'],
    ['Bonds of Magic', 20, true, 2, 'actor', 'debuff'],
    ['Reflection Shield', 25, true, 3, 'self', 'buff'],
    ['Spell Shield', 35, true, 4, 'self', 'buff'],
  ],
  morph: [
    ['Hardened Hands', 10, true, 1, 'self', 'buff'],
    ['Weaken', 15, true, 2, 'actor', 'debuff'],
    ['Shrink', 20, true, 2, 'actor', 'debuff'],
    ['Flesh to Stone', 30, false, 0, 'actor', 'debuff'],
    ['Polymorph', 40, true, 4, 'actor', 'debuff', false],
  ],
  nature: [
    ['Charm Beast', 10, true, 1, 'actor', 'control', false],
    ['Entangle', 15, true, 2, 'area', 'debuff'],
    ['Control Beast', 20, true, 2, 'actor', 'control', false],
    ['Succour Beast', 30, true, 3, 'tile', 'summon'],
    ['Regenerate', 40, true, 4, 'actor', 'heal'],
  ],
  'necromantic-black': [
    ['Harm', 5, false, 0, 'actor', 'damage'],
    ['Conjure Spirit', 15, true, 2, 'corpse', 'utility'],
    ['Summon Undead', 25, true, 3, 'tile', 'summon'],
    ['Create Undead', 30, true, 3, 'corpse', 'summon'],
    ['Quench Life', 50, false, 0, 'actor', 'damage'],
  ],
  'necromantic-white': [
    ['Minor Healing', 5, false, 0, 'actor', 'heal'],
    ['Halt Poison', 10, false, 0, 'actor', 'heal'],
    ['Major Healing', 25, false, 0, 'actor', 'heal'],
    ['Sanctuary', 30, true, 3, 'self', 'buff'],
    ['Resurrect', 50, false, 0, 'corpse', 'resurrect'],
  ],
  phantasm: [
    ['Illuminate', 5, true, 1, 'self', 'utility'],
    ['Flash', 10, false, 0, 'area', 'debuff'],
    ['Blur Sight', 15, true, 2, 'self', 'buff'],
    ['Phantasmal Fiend', 25, true, 3, 'tile', 'summon'],
    ['Invisibility', 35, true, 4, 'self', 'buff'],
  ],
  summoning: [
    ['Plague of Insects', 15, true, 2, 'actor', 'damage'],
    ['Orcish Champion', 25, true, 3, 'tile', 'summon'],
    ['Guardian Ogre', 35, true, 4, 'tile', 'summon'],
    ['Hellgate', 45, true, 5, 'tile', 'summon'],
    ['Familiar', 50, true, 5, 'tile', 'summon'],
  ],
  temporal: [
    ['Magelock', 10, true, 1, 'portal', 'utility'],
    ['Congeal Time', 15, true, 2, 'area', 'debuff'],
    ['Hasten', 20, true, 2, 'actor', 'buff'],
    ['Stasis', 30, true, 3, 'actor', 'debuff'],
    ['Tempus Fugit', 50, true, 5, 'area', 'buff'],
  ],
}

export const ALL_COLLEGE_SPELLS: readonly CollegeSpellDefinition[] = Object.freeze(
  MAGICK_COLLEGES.flatMap((college, collegeIndex) =>
    COLLEGE_SPELLS_RAW[college].map((spec, tierIdx) =>
      Object.freeze({
        spellId: collegeIndex * 5 + tierIdx,
        college,
        tier: (tierIdx + 1) as 1 | 2 | 3 | 4 | 5,
        name: spec[0],
        willpowerRequired: TIER_WP[tierIdx]!,
        fatigueCost: spec[1],
        maintained: spec[2],
        upkeepPerTick: spec[3],
        targetKind: spec[4],
        effectCategory: spec[5],
        multiplayerPlayerTargetAllowed: spec[6] ?? true,
      }),
    ),
  ),
)

export function getCollegeSpell(spellId: number): CollegeSpellDefinition {
  const spell = ALL_COLLEGE_SPELLS[spellId]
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

  learnSpell(actorId: string, spellId: number, willpower: number, intelligence = 8): void {
    const spell = getCollegeSpell(spellId)
    if (intelligence < 5) {
      throw Object.assign(new Error(`Cannot learn ${spell.name}: Intelligence must be at least 5`), {
        code: 'INSUFFICIENT_INTELLIGENCE',
      })
    }
    if (willpower < spell.willpowerRequired) {
      throw Object.assign(new Error(`${spell.name} requires Willpower ${spell.willpowerRequired}`), {
        code: 'INSUFFICIENT_WILLPOWER',
      })
    }
    const known = this.#knownSpells.get(actorId) ?? new Set<number>()
    if (known.has(spellId))
      throw Object.assign(new Error(`${spell.name} is already learned`), { code: 'ALREADY_LEARNED' })
    if (spell.tier > 1 && !known.has(spellId - 1)) {
      throw Object.assign(new Error(`Must learn tier ${spell.tier - 1} in ${spell.college} first`), {
        code: 'PREREQUISITE_SPELL_REQUIRED',
      })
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
    const collegeIdx = MAGICK_COLLEGES.indexOf(college)
    if (collegeIdx < 0) return false
    const baseId = collegeIdx * 5
    for (let t = 0; t < 5; t++) {
      if (!known.has(baseId + t)) return false
    }
    return true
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
    const effectiveUpkeep = mastered && spell.upkeepPerTick > 0
      ? Math.max(1, Math.floor(spell.upkeepPerTick / 2))
      : spell.upkeepPerTick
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
