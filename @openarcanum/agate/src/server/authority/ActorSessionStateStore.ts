// SPDX-License-Identifier: GPL-3.0-or-later
import type { BetaActorSnapshot } from '../../shared/AuthorityProtocol'
import type { TrainingTierName } from '../../shared/character/SkillTrainingAndSchemes'

export interface ActorInventoryItemRecord {
  id: string
  name: string
  category: string
  quantity: number
  condition: number
  maxCondition: number
  weight: number
  baseValue: number
  identified: boolean
}

export interface ActorMaintainedSpellRecord {
  instanceId?: string
  spellId: string
  targetId: string | null
  fatiguePerTick: number
}

export interface ActorSkillStateRecord {
  ranks: number
  training: TrainingTierName
}

export interface ActorSessionRecord {
  actorId: string
  name: string
  race: string
  gender: string
  portraitId: string
  /** Character age in years (original race default unless a hero chose one). */
  age: number
  backgroundId: string | null
  presetId: string | null
  /** True once a fresh actor accepted a pregenerated or newly created hero. */
  heroSelected: boolean
  /**
   * Offsets of the selected hero's effective attributes over the authoritative
   * World progression attributes at selection time (racial, gender and
   * background effects). Later World attribute purchases keep these offsets.
   */
  heroAttributeModifiers: Record<string, number>
  startingShopCompleted: boolean
  level: number
  experiencePoints: number
  unspentPoints: number
  gold: number
  hitPoints: number
  maxHitPoints: number
  fatiguePoints: number
  maxFatigue: number
  alive: boolean
  unconscious: boolean
  aptitude: number
  attributes: Record<string, number>
  skills: Record<string, ActorSkillStateRecord>
  autoLevelSchemeId: string | null
  fatePoints: number
  queuedFateAction: string | null
  awardedFateDeeds: string[]
  blessings: string[]
  curses: string[]
  reputations: string[]
  kills: number
  healedInjuries: string[]
  knownSpells: string[]
  maintainedSpells: ActorMaintainedSpellRecord[]
  identifiedItems: string[]
  disciplines: Record<string, number>
  knownSchematics: string[]
  prowling: boolean
  spottedTrapIds: string[]
  discoveredLocations: string[]
  rumors: string[]
  inventory: ActorInventoryItemRecord[]
  purchasedHpPoints?: number
  purchasedFatiguePoints?: number
  bonusMaxHp?: number
  bonusMaxFatigue?: number
  baselineAttributes?: Record<string, number>
  baselineSkills?: Record<string, number>
  respecCount?: number
}

export interface ActorSessionStoreCheckpoint {
  readonly format: 'openarcanum-actor-session-store'
  readonly version: 1
  readonly actors: readonly ActorSessionRecord[]
}

const DEFAULT_ATTRIBUTES: Readonly<Record<string, number>> = Object.freeze({
  strength: 8,
  constitution: 8,
  dexterity: 8,
  beauty: 8,
  intelligence: 8,
  willpower: 8,
  perception: 8,
  charisma: 8,
})

const ALL_SKILL_IDS = [
  'bow',
  'dodge',
  'melee',
  'throwing',
  'backstab',
  'pick-pocket',
  'prowling',
  'spot-trap',
  'gambling',
  'haggle',
  'heal',
  'persuasion',
  'repair',
  'firearms',
  'pick-locks',
  'disarm-traps',
] as const

const ALL_DISCIPLINE_IDS = [
  'herbology',
  'chemistry',
  'electric',
  'explosives',
  'gun-smithy',
  'mechanical',
  'smithy',
  'therapeutics',
] as const

const LEGACY_SKILL_KEY_MAP: Readonly<Record<string, string>> = Object.freeze({
  pickpocket: 'pick-pocket',
  spot_trap: 'spot-trap',
  pick_locks: 'pick-locks',
  disarm_traps: 'disarm-traps',
})

const LEGACY_DISCIPLINE_KEY_MAP: Readonly<Record<string, string>> = Object.freeze({
  gun_smithy: 'gun-smithy',
  electrical: 'electric',
})

function cloneItem(item: ActorInventoryItemRecord): ActorInventoryItemRecord {
  return { ...item }
}

function cloneActor(record: ActorSessionRecord): ActorSessionRecord {
  const skills: Record<string, ActorSkillStateRecord> = {}
  for (const [k, v] of Object.entries(record.skills)) skills[k] = { ranks: v.ranks, training: v.training }
  return {
    ...record,
    attributes: { ...record.attributes },
    heroAttributeModifiers: { ...record.heroAttributeModifiers },
    skills,
    awardedFateDeeds: [...record.awardedFateDeeds],
    blessings: [...record.blessings],
    curses: [...record.curses],
    reputations: [...record.reputations],
    healedInjuries: [...record.healedInjuries],
    knownSpells: [...record.knownSpells],
    maintainedSpells: record.maintainedSpells.map(s => ({ ...s })),
    identifiedItems: [...record.identifiedItems],
    disciplines: { ...record.disciplines },
    knownSchematics: [...record.knownSchematics],
    spottedTrapIds: [...record.spottedTrapIds],
    discoveredLocations: [...record.discoveredLocations],
    rumors: [...record.rumors],
    inventory: record.inventory.map(cloneItem),
    purchasedHpPoints: record.purchasedHpPoints ?? 0,
    purchasedFatiguePoints: record.purchasedFatiguePoints ?? 0,
    bonusMaxHp: record.bonusMaxHp ?? 0,
    bonusMaxFatigue: record.bonusMaxFatigue ?? 0,
    ...(record.baselineAttributes ? { baselineAttributes: { ...record.baselineAttributes } } : {}),
    ...(record.baselineSkills ? { baselineSkills: { ...record.baselineSkills } } : {}),
  }
}

export function createDefaultActorSessionRecord(actorId: string, name?: string): ActorSessionRecord {
  const skills: Record<string, ActorSkillStateRecord> = {}
  for (const id of ALL_SKILL_IDS) skills[id] = { ranks: 0, training: 'none' }
  const disciplines: Record<string, number> = {}
  for (const id of ALL_DISCIPLINE_IDS) disciplines[id] = 0
  return {
    actorId,
    name:
      name && name.trim().length > 0
        ? name.trim().slice(0, 40)
        : actorId === '0'
          ? 'Living One'
          : `Traveler ${actorId}`,
    race: 'human',
    gender: 'male',
    portraitId: 'HUM_M_01',
    age: 20,
    backgroundId: null,
    presetId: null,
    heroSelected: false,
    heroAttributeModifiers: {},
    startingShopCompleted: false,
    level: 1,
    experiencePoints: 0,
    unspentPoints: 5,
    gold: 400,
    hitPoints: 40,
    maxHitPoints: 40,
    fatiguePoints: 40,
    maxFatigue: 40,
    alive: true,
    unconscious: false,
    aptitude: 0,
    attributes: { ...DEFAULT_ATTRIBUTES },
    skills,
    autoLevelSchemeId: null,
    fatePoints: 0,
    queuedFateAction: null,
    awardedFateDeeds: [],
    blessings: [],
    curses: [],
    reputations: [],
    kills: 0,
    healedInjuries: [],
    knownSpells: [],
    maintainedSpells: [],
    identifiedItems: [],
    disciplines,
    knownSchematics: [],
    prowling: false,
    spottedTrapIds: [],
    discoveredLocations: ['loc:crash-site', 'loc:shrouded-hills'],
    rumors: [],
    inventory: [
      {
        id: `starter-suit-${actorId}`,
        name: 'Smoking Jacket',
        category: 'armor',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 20,
        baseValue: 50,
        identified: true,
      },
      {
        id: `starter-boots-${actorId}`,
        name: 'Boots',
        category: 'armor',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 10,
        baseValue: 15,
        identified: true,
      },
      {
        id: `starter-dagger-${actorId}`,
        name: 'Rusty Dagger',
        category: 'weapon',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 10,
        baseValue: 35,
        identified: true,
      },
      {
        id: `starter-salve-${actorId}`,
        name: 'Healing Salve',
        category: 'consumable',
        quantity: 2,
        condition: 100,
        maxCondition: 100,
        weight: 5,
        baseValue: 25,
        identified: true,
      },
    ],
  }
}

export class ActorSessionStateStore {
  readonly #actors = new Map<string, ActorSessionRecord>()

  ensureActor(actorId: string, name?: string): ActorSessionRecord {
    let existing = this.#actors.get(actorId)
    if (!existing) {
      existing = createDefaultActorSessionRecord(actorId, name)
      this.#actors.set(actorId, existing)
    } else if (
      name &&
      name.trim().length > 0 &&
      (existing.name === 'Living One' || existing.name.startsWith('Traveler '))
    ) {
      existing.name = name.trim().slice(0, 40)
    }
    return existing
  }

  get(actorId: string): ActorSessionRecord | undefined {
    return this.#actors.get(actorId)
  }

  has(actorId: string): boolean {
    return this.#actors.has(actorId)
  }

  list(): readonly ActorSessionRecord[] {
    return [...this.#actors.values()]
  }

  delete(actorId: string): boolean {
    return this.#actors.delete(actorId)
  }

  clear(): void {
    this.#actors.clear()
  }

  snapshotFor(actorId: string): BetaActorSnapshot {
    const record = cloneActor(this.ensureActor(actorId))
    return Object.freeze({
      actorId: record.actorId,
      name: record.name,
      race: record.race,
      gender: record.gender,
      portraitId: record.portraitId,
      age: record.age,
      backgroundId: record.backgroundId,
      presetId: record.presetId,
      heroSelected: record.heroSelected,
      startingShopCompleted: record.startingShopCompleted,
      level: record.level,
      experiencePoints: record.experiencePoints,
      unspentPoints: record.unspentPoints,
      gold: record.gold,
      hitPoints: record.hitPoints,
      maxHitPoints: record.maxHitPoints,
      fatiguePoints: record.fatiguePoints,
      maxFatigue: record.maxFatigue,
      alive: record.alive,
      unconscious: record.unconscious,
      aptitude: record.aptitude,
      attributes: Object.freeze(record.attributes),
      skills: Object.freeze(record.skills),
      autoLevelSchemeId: record.autoLevelSchemeId,
      fatePoints: record.fatePoints,
      queuedFateAction: record.queuedFateAction,
      blessings: Object.freeze(record.blessings),
      curses: Object.freeze(record.curses),
      reputations: Object.freeze(record.reputations),
      kills: record.kills,
      healedInjuries: Object.freeze(record.healedInjuries),
      knownSpells: Object.freeze(record.knownSpells),
      maintainedSpells: Object.freeze(record.maintainedSpells),
      identifiedItems: Object.freeze(record.identifiedItems),
      disciplines: Object.freeze(record.disciplines),
      knownSchematics: Object.freeze(record.knownSchematics),
      prowling: record.prowling,
      spottedTrapIds: Object.freeze(record.spottedTrapIds),
      discoveredLocations: Object.freeze(record.discoveredLocations),
      rumors: Object.freeze(record.rumors),
      inventory: Object.freeze(record.inventory),
    })
  }

  toCheckpoint(): ActorSessionStoreCheckpoint {
    const actors = [...this.#actors.values()].sort((a, b) => a.actorId.localeCompare(b.actorId)).map(cloneActor)
    return {
      format: 'openarcanum-actor-session-store',
      version: 1,
      actors,
    }
  }

  /**
   * Restores from checkpoint payload. Gracefully accepts undefined/null for
   * backward-compatible migration of pre-v51 Alpha / Beta.1 checkpoints.
   */
  fromCheckpoint(input: unknown): void {
    this.#actors.clear()
    if (!input || typeof input !== 'object') return
    const raw = input as Partial<ActorSessionStoreCheckpoint>
    if (raw.format !== 'openarcanum-actor-session-store' || raw.version !== 1 || !Array.isArray(raw.actors)) {
      throw new Error('Invalid actor session store checkpoint')
    }
    for (const entry of raw.actors) {
      if (!entry || typeof entry !== 'object' || typeof entry.actorId !== 'string' || !entry.actorId) {
        throw new Error('Invalid actor record in checkpoint')
      }
      const base = createDefaultActorSessionRecord(
        entry.actorId,
        typeof entry.name === 'string' ? entry.name : undefined,
      )
      // Hero identity fields are optional so checkpoints written before hero
      // carry-over (no age/heroSelected/heroAttributeModifiers) still load.
      const optional = entry as Partial<ActorSessionRecord>
      if (
        optional.age !== undefined &&
        (!Number.isSafeInteger(optional.age) || optional.age < 1 || optional.age > 1000)
      ) {
        throw new Error('Invalid actor age in checkpoint')
      }
      if (optional.heroSelected !== undefined && typeof optional.heroSelected !== 'boolean') {
        throw new Error('Invalid actor hero selection in checkpoint')
      }
      const modifiers = optional.heroAttributeModifiers
      if (
        modifiers !== undefined &&
        (!modifiers ||
          typeof modifiers !== 'object' ||
          Array.isArray(modifiers) ||
          Object.entries(modifiers).some(
            ([key, value]) => !(key in DEFAULT_ATTRIBUTES) || !Number.isSafeInteger(value) || Math.abs(value) > 30,
          ))
      ) {
        throw new Error('Invalid actor hero attribute modifiers in checkpoint')
      }
      const normSkills: Record<string, ActorSkillStateRecord> = { ...base.skills }
      for (const [rawKey, val] of Object.entries(entry.skills ?? {})) {
        const key = LEGACY_SKILL_KEY_MAP[rawKey] ?? rawKey
        if (val && typeof val === 'object') {
          const vRec = val as Partial<ActorSkillStateRecord>
          normSkills[key] = {
            ranks: Math.max(normSkills[key]?.ranks ?? 0, typeof vRec.ranks === 'number' ? vRec.ranks : 0),
            training: vRec.training ?? normSkills[key]?.training ?? 'none',
          }
        }
      }
      const normDisciplines: Record<string, number> = { ...base.disciplines }
      for (const [rawKey, val] of Object.entries(entry.disciplines ?? {})) {
        const key = LEGACY_DISCIPLINE_KEY_MAP[rawKey] ?? rawKey
        if (typeof val === 'number') {
          normDisciplines[key] = Math.max(normDisciplines[key] ?? 0, val)
        }
      }
      const merged: ActorSessionRecord = {
        ...base,
        ...cloneActor({
          ...base,
          ...entry,
          age: optional.age ?? base.age,
          heroSelected: optional.heroSelected ?? base.heroSelected,
          heroAttributeModifiers: { ...(modifiers ?? {}) },
          attributes: { ...base.attributes, ...(entry.attributes ?? {}) },
          skills: normSkills,
          disciplines: normDisciplines,
        }),
      }
      this.#actors.set(merged.actorId, merged)
    }
  }
}
