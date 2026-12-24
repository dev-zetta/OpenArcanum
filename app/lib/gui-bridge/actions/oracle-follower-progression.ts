// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Follower Leveling, Auto-Level Schemes & Combat/Heal AI:
 * - Followers automatically level up with the hero (effLevel = max(baseLevel, heroLevel)),
 *   spending 1 CP per level (+1 bonus CP every 5th level) along their canonical scheme.
 * - Authentic follower schemes (Virgil White Necromantic/Melee, Sogg Heavy Melee,
 *   Magnus Smithy/Mechanical, Raven Bow/White Necromantic, Jayna Herbology/Therapeutics,
 *   Dog Pure Melee/Dodge, etc.).
 * - Authentic follower orders: `follow` (engage + heal), `back-off` (follow + heal, never attack),
 *   `wait` (hold position, no movement/attack).
 */

export type FollowerOrderKind = 'follow' | 'wait' | 'back-off'

export type FollowerProgressionStep =
  | { readonly kind: 'attr'; readonly key: string; readonly cap?: number }
  | { readonly kind: 'skill'; readonly key: string; readonly cap?: number }
  | { readonly kind: 'spell'; readonly name: string }

export interface FollowerProgressionResult {
  readonly level: number
  readonly spentPoints: number
  readonly attributes: Record<string, number>
  readonly skills: Record<string, number>
  readonly unlockedSpells: string[]
  readonly meleeDamageBonus: number
  readonly healSpellName: 'Minor Healing' | 'Major Healing' | null
  readonly healAmount: number
  readonly curesPoison: boolean
}

const FOLLOWER_SCHEMES: Readonly<Record<string, readonly FollowerProgressionStep[]>> = {
  virgil: [
    { kind: 'spell', name: 'Minor Healing' },
    { kind: 'skill', key: 'melee', cap: 5 },
    { kind: 'attr', key: 'dexterity', cap: 16 },
    { kind: 'skill', key: 'dodge', cap: 5 },
    { kind: 'spell', name: 'Halt Poison' },
    { kind: 'skill', key: 'pick_locks', cap: 4 },
    { kind: 'attr', key: 'constitution', cap: 14 },
    { kind: 'spell', name: 'Major Healing' },
    { kind: 'attr', key: 'willpower', cap: 18 },
    { kind: 'skill', key: 'heal', cap: 4 },
    { kind: 'spell', name: 'Resurrect' },
    { kind: 'attr', key: 'strength', cap: 14 },
  ],
  sogg: [
    { kind: 'attr', key: 'strength', cap: 20 },
    { kind: 'skill', key: 'melee', cap: 5 },
    { kind: 'attr', key: 'constitution', cap: 20 },
    { kind: 'skill', key: 'dodge', cap: 5 },
    { kind: 'attr', key: 'dexterity', cap: 16 },
  ],
  magnus: [
    { kind: 'attr', key: 'strength', cap: 18 },
    { kind: 'skill', key: 'melee', cap: 5 },
    { kind: 'attr', key: 'intelligence', cap: 16 },
    { kind: 'attr', key: 'constitution', cap: 18 },
    { kind: 'skill', key: 'dodge', cap: 5 },
    { kind: 'attr', key: 'dexterity', cap: 15 },
  ],
  jayna: [
    { kind: 'skill', key: 'heal', cap: 5 },
    { kind: 'attr', key: 'intelligence', cap: 18 },
    { kind: 'skill', key: 'dodge', cap: 4 },
    { kind: 'attr', key: 'dexterity', cap: 15 },
    { kind: 'skill', key: 'melee', cap: 4 },
  ],
  raven: [
    { kind: 'skill', key: 'bow', cap: 5 },
    { kind: 'attr', key: 'dexterity', cap: 20 },
    { kind: 'spell', name: 'Minor Healing' },
    { kind: 'skill', key: 'dodge', cap: 5 },
    { kind: 'spell', name: 'Major Healing' },
    { kind: 'attr', key: 'perception', cap: 18 },
    { kind: 'attr', key: 'willpower', cap: 18 },
  ],
  dog: [
    { kind: 'attr', key: 'dexterity', cap: 20 },
    { kind: 'skill', key: 'melee', cap: 5 },
    { kind: 'attr', key: 'strength', cap: 20 },
    { kind: 'skill', key: 'dodge', cap: 5 },
    { kind: 'attr', key: 'constitution', cap: 20 },
  ],
}

const DEFAULT_FOLLOWER_SCHEME: readonly FollowerProgressionStep[] = [
  { kind: 'skill', key: 'melee', cap: 5 },
  { kind: 'attr', key: 'dexterity', cap: 16 },
  { kind: 'skill', key: 'dodge', cap: 5 },
  { kind: 'attr', key: 'strength', cap: 16 },
  { kind: 'attr', key: 'constitution', cap: 16 },
]

function resolveSchemeKey(name: string): string {
  const l = name.toLowerCase()
  if (l.includes('virgil')) return 'virgil'
  if (l.includes('sogg') || l.includes('chukka') || l.includes('gar')) return 'sogg'
  if (l.includes('magnus') || l.includes('loghaire') || l.includes('thorvald')) return 'magnus'
  if (l.includes('jayna')) return 'jayna'
  if (l.includes('raven') || l.includes('dante') || l.includes('arronax')) return 'raven'
  if (l.includes('dog') || l.includes('worthless mutt')) return 'dog'
  return 'default'
}

/**
 * Computes total Character Points earned between `baseLevel` and `effLevel`
 * (Arcanum 1.0.7.4: 1 CP per level + 1 bonus CP on every 5th level).
 */
export function computeFollowerEarnedPoints(baseLevel: number, heroLevel: number): number {
  const start = Math.max(1, Math.trunc(baseLevel))
  const end = Math.max(start, Math.trunc(heroLevel))
  let pts = 0
  for (let lv = start + 1; lv <= end; lv++) {
    pts += lv % 5 === 0 ? 2 : 1
  }
  return pts
}

/**
 * Applies a follower's canonical Arcanum Auto-Level Scheme up to `max(baseLevel, heroLevel)`.
 */
export function computeOracleFollowerProgression(input: {
  readonly name: string
  readonly baseLevel: number
  readonly heroLevel: number
  readonly baseAttributes: Readonly<Record<string, number>>
  readonly baseSkills?: Readonly<Record<string, number>>
}): FollowerProgressionResult {
  const start = Math.max(1, Math.trunc(input.baseLevel))
  const level = Math.max(start, Math.trunc(input.heroLevel))
  const points = computeFollowerEarnedPoints(start, level)
  const schemeKey = resolveSchemeKey(input.name)
  const scheme = FOLLOWER_SCHEMES[schemeKey] ?? DEFAULT_FOLLOWER_SCHEME

  const attributes: Record<string, number> = { ...input.baseAttributes }
  const skills: Record<string, number> = { ...(input.baseSkills ?? {}) }
  const unlockedSpells: string[] = schemeKey === 'virgil' || schemeKey === 'raven' ? ['Minor Healing'] : []

  let spentPoints = 0
  let cursor = 0
  for (let p = 0; p < points; p++) {
    let applied = false
    for (let tries = 0; tries < scheme.length; tries++) {
      const step = scheme[(cursor + tries) % scheme.length]!
      if (step.kind === 'attr') {
        const cur = attributes[step.key] ?? 8
        const cap = step.cap ?? 20
        if (cur < cap) {
          attributes[step.key] = cur + 1
          spentPoints++
          cursor = (cursor + tries + 1) % scheme.length
          applied = true
          break
        }
      } else if (step.kind === 'skill') {
        const cur = skills[step.key] ?? 0
        const cap = step.cap ?? 5
        if (cur < cap) {
          skills[step.key] = cur + 1
          spentPoints++
          cursor = (cursor + tries + 1) % scheme.length
          applied = true
          break
        }
      } else if (step.kind === 'spell') {
        if (!unlockedSpells.includes(step.name)) {
          unlockedSpells.push(step.name)
          spentPoints++
          cursor = (cursor + tries + 1) % scheme.length
          applied = true
          break
        }
      }
    }
    if (!applied) break
  }

  const str = attributes.strength ?? 8
  const meleeRanks = skills.melee ?? 0
  const meleeDamageBonus = Math.max(0, Math.floor((str - 8) / 2)) + meleeRanks * 2

  const isHealer = schemeKey === 'virgil' || schemeKey === 'raven' || schemeKey === 'jayna'
  const hasMajor = unlockedSpells.includes('Major Healing') || (schemeKey === 'jayna' && level >= 5)
  const healSpellName = isHealer ? (hasMajor ? 'Major Healing' : 'Minor Healing') : null
  const healAmount = !isHealer ? 0 : hasMajor ? 18 + Math.min(12, level) : 8 + Math.min(6, Math.floor(level / 2))
  const curesPoison = unlockedSpells.includes('Halt Poison') || hasMajor

  return {
    level,
    spentPoints,
    attributes,
    skills,
    unlockedSpells,
    meleeDamageBonus,
    healSpellName,
    healAmount,
    curesPoison,
  }
}

export function shouldFollowerAttack(order: FollowerOrderKind | undefined): boolean {
  return order !== 'wait' && order !== 'back-off'
}

export function shouldFollowerHeal(order: FollowerOrderKind | undefined): boolean {
  return order !== 'wait'
}

/**
 * Original Arcanum 1.0.7.4 Follower Skill Substitution (Manual p. 72):
 * If an active follower (not ordered to `wait`) has a higher rank in `pick_locks`,
 * `disarm_traps`, or `heal` than the hero, the follower automatically performs the attempt.
 */
export function resolveFollowerSkillSubstitution(input: {
  readonly skillKey: 'pick_locks' | 'disarm_traps' | 'heal'
  readonly heroRanks: number
  readonly heroLevel: number
  readonly followers: readonly { readonly name: string; readonly order?: FollowerOrderKind; readonly baseLevel?: number }[]
}): { readonly delegated: boolean; readonly followerName: string | null; readonly effectiveRanks: number; readonly bonusRanks: number } {
  let bestName: string | null = null
  let bestRanks = Math.max(0, Math.trunc(input.heroRanks))
  for (const f of input.followers) {
    if (f.order === 'wait') continue
    const prog = computeOracleFollowerProgression({
      name: f.name,
      baseLevel: f.baseLevel ?? 1,
      heroLevel: input.heroLevel,
      baseAttributes: { strength: 8, dexterity: 9, constitution: 8, intelligence: 8, willpower: 9 },
    })
    const fRanks = prog.skills[input.skillKey] ?? 0
    if (fRanks > bestRanks) {
      bestRanks = fRanks
      bestName = f.name
    }
  }
  return {
    delegated: bestName !== null,
    followerName: bestName,
    effectiveRanks: bestRanks,
    bonusRanks: Math.max(0, bestRanks - Math.max(0, Math.trunc(input.heroRanks))),
  }
}
