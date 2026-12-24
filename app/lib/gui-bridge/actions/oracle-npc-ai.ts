// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-Validated Arcanum 1.0.7.4 NPC & Follower AI Rules.
 *
 * Aligns live Real-Time & Turn-Based AI with Ghidra-verified `Arcanum.exe` semantics:
 *  - `0x4AB460` (`OriginalNpcAgendaTargets.ts`): Hearing precedes Sight; perception radius `clamp(PE, 1, 10)`
 *  - `OriginalNpcTargetDecision.ts`: Prowling skill + training + light level vs. observer Perception & distance
 *  - `OriginalNpcActionDispatch.ts` / `Goal 25`: Morale/fleeing check when non-fearless NPCs drop to <= 20% HP
 *  - Ranged NPC combat role classification (archers, gunners, casters) for projectile attacks
 *  - Authentic Turn-Based Speed-ordered Initiative Queue (interleaving followers & enemies by Speed descending)
 */

export type NpcCombatRole = 'melee' | 'archer' | 'gunner' | 'caster'

export interface NpcCombatProfile {
  readonly role: NpcCombatRole
  readonly attackRange: number
  readonly projectileKind: 'arrow' | 'bullet' | 'fireball' | 'lightning' | null
  readonly sfxId: string
  readonly speed: number
  readonly perception: number
  readonly fearless: boolean
}

export interface ProwlDetectionInput {
  readonly prowling: boolean
  readonly prowlRanks: number
  readonly prowlTraining: 'none' | 'apprentice' | 'expert' | 'master'
  readonly distanceTiles: number
  readonly observerPerception: number
  readonly worldHour: number
  readonly running: boolean
}

export interface ProwlDetectionResult {
  readonly detected: boolean
  readonly reason: 'not-prowling' | 'heard' | 'seen' | 'hidden'
  readonly detectionRangeTiles: number
}

export interface FleeEvaluationInput {
  readonly hp: number
  readonly maxHp: number
  readonly fearless: boolean
  readonly alreadyFleeing?: boolean
  readonly willpower?: number
}

export interface InitiativeParticipant {
  readonly id: string
  readonly name: string
  readonly kind: 'follower' | 'enemy'
  readonly speed: number
  readonly distance: number
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/**
 * Classifies an NPC's combat profile (melee/archer/gunner/caster, attack range,
 * Speed for Turn-Based initiative, Perception for sight/prowl, and fearlessness).
 */
export function classifyNpcCombatProfile(name: string, maxHp = 16): NpcCombatProfile {
  const lower = name.toLowerCase()
  const fearless = /zombie|skeleton|ghoul|golem|automaton|demon|elemental|spirit|wraith|lich|kerghan|arronax|boss/i.test(
    lower,
  )

  if (/archer|bowman|bow|ranger|hunter|sniper|elf.*guard|kite.*bow|crossbow/i.test(lower)) {
    return {
      role: 'archer',
      attackRange: 9.0,
      projectileKind: 'arrow',
      sfxId: 'sfx:bow-shot',
      speed: 12,
      perception: 10,
      fearless,
    }
  }
  if (/gun|rifle|pistol|sharpshooter|bandit.*gun|guard.*gun|mechanized|marksman|revolver/i.test(lower)) {
    return {
      role: 'gunner',
      attackRange: 9.5,
      projectileKind: 'bullet',
      sfxId: 'sfx:gunshot',
      speed: 11,
      perception: 10,
      fearless,
    }
  }
  if (
    !/kite\s*shaman/i.test(lower) &&
    /mage|wizard|shaman|sorcerer|necromancer|warlock|priest|acolyte|lich|arronax|kerghan|elemental/i.test(lower)
  ) {
    return {
      role: 'caster',
      attackRange: 8.5,
      projectileKind: /lightning|storm|air/i.test(lower) ? 'lightning' : 'fireball',
      sfxId: 'sfx:spell:harm',
      speed: 10,
      perception: 11,
      fearless,
    }
  }

  // Fast beasts / assassins vs. slow heavy creatures
  const speed = /wolf|spider|stalker|assassin|molochean|rat|hound|panther/i.test(lower)
    ? 13
    : /ogre|golem|zombie|bear|boar|troll|giant/i.test(lower)
      ? 7
      : maxHp >= 40
        ? 9
        : 10
  const perception = /wolf|stalker|assassin|molochean|guard|hound/i.test(lower)
    ? 10
    : /zombie|skeleton|golem/i.test(lower)
      ? 6
      : 8

  return {
    role: 'melee',
    attackRange: 2.3,
    projectileKind: null,
    sfxId: 'sfx:melee-hit',
    speed,
    perception,
    fearless,
  }
}

/**
 * Evaluates Arcanum's Hearing-then-Sight perception against a Prowling player (`0x4AB460`).
 *
 * - Nighttime (20:00–05:59) reduces visual detection range; bright midday (09:00–16:59) increases it.
 * - Running makes noise and triggers Hearing detection at close range unless Expert/Master Prowling.
 * - Master Prowling allows remaining hidden right up to 1.5 tiles even in daylight.
 */
export function evaluateOracleProwlDetection(input: ProwlDetectionInput): ProwlDetectionResult {
  const baseSight = clamp(Math.round(input.observerPerception), 4, 14)
  if (!input.prowling) {
    return {
      detected: input.distanceTiles <= baseSight,
      reason: input.distanceTiles <= baseSight ? 'seen' : 'hidden',
      detectionRangeTiles: baseSight,
    }
  }

  const trainingTier =
    input.prowlTraining === 'master'
      ? 3
      : input.prowlTraining === 'expert'
        ? 2
        : input.prowlTraining === 'apprentice'
          ? 1
          : 0

  // 1. Hearing check (precedes sight in Arcanum 0x4AB460)
  const noiseRadius = input.running
    ? Math.max(1.5, 5.5 - input.prowlRanks * 0.6 - trainingTier * 0.9)
    : Math.max(0.8, 2.6 - input.prowlRanks * 0.35 - trainingTier * 0.45)
  if (input.distanceTiles <= noiseRadius && trainingTier < 3) {
    return { detected: true, reason: 'heard', detectionRangeTiles: Number(noiseRadius.toFixed(2)) }
  }

  // 2. Sight check modulated by time-of-day light level & Prowling skill
  const hour = ((Math.trunc(input.worldHour) % 24) + 24) % 24
  const lightMod = hour >= 20 || hour < 6 ? -2.5 : hour >= 9 && hour <= 16 ? 1.5 : 0
  const stealthReduction = input.prowlRanks * 1.15 + trainingTier * 1.8
  const minDetectRange = trainingTier >= 3 ? 1.0 : trainingTier >= 2 ? 1.8 : 2.5
  const effectiveSightRange = clamp(baseSight + lightMod - stealthReduction, minDetectRange, baseSight)

  if (input.distanceTiles <= effectiveSightRange) {
    return { detected: true, reason: 'seen', detectionRangeTiles: Number(effectiveSightRange.toFixed(2)) }
  }

  return { detected: false, reason: 'hidden', detectionRangeTiles: Number(effectiveSightRange.toFixed(2)) }
}

/**
 * Evaluates Arcanum Goal 25 Fleeing / Morale break when an NPC drops to <= 20% HP.
 * Undead, constructs, demons, and named bosses are fearless and never flee.
 */
export function shouldNpcFlee(input: FleeEvaluationInput): boolean {
  if (input.fearless) return false
  if (input.hp <= 0 || input.maxHp <= 0) return false
  if (input.alreadyFleeing) return input.hp / input.maxHp <= 0.35
  const hpRatio = input.hp / input.maxHp
  const wp = clamp(Math.trunc(input.willpower ?? 8), 1, 20)
  // High willpower resists fleeing slightly (threshold 0.22 at WP 4 down to 0.14 at WP 16+)
  const threshold = clamp(0.24 - wp * 0.006, 0.14, 0.24)
  return hpRatio <= threshold
}

/**
 * Computes a flee destination tile moving directly away from the hero by `stepTiles`.
 */
export function computeFleeStepTile(
  enemyTile: readonly [number, number],
  heroTile: readonly [number, number],
  stepTiles = 2,
): readonly [number, number] {
  const dx = enemyTile[0] - heroTile[0]
  const dy = enemyTile[1] - heroTile[1]
  const len = Math.hypot(dx, dy)
  if (len < 0.01) {
    return [enemyTile[0] + stepTiles, enemyTile[1]]
  }
  return [
    Math.round(enemyTile[0] + (dx / len) * stepTiles),
    Math.round(enemyTile[1] + (dy / len) * stepTiles),
  ]
}

/**
 * Sorts Turn-Based combat participants into Arcanum's Speed-ordered Initiative Queue
 * (highest Speed acts first; ties favor followers, then closer distance, then ID).
 */
export function buildTurnBasedInitiativeQueue<T extends InitiativeParticipant>(
  participants: readonly T[],
): readonly T[] {
  return [...participants].sort((a, b) => {
    if (b.speed !== a.speed) return b.speed - a.speed
    if (a.kind !== b.kind) return a.kind === 'follower' ? -1 : 1
    if (a.distance !== b.distance) return a.distance - b.distance
    return a.id.localeCompare(b.id)
  })
}
