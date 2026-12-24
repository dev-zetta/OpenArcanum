// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 NPC Hostility, Attitude, Faction & Reputation rules:
 * - Derived from Ghidra-analyzed `Arcanum.exe` functions:
 *   - `0x4AB0B0` (20-tile hostile scan & target acquisition)
 *   - `0x45D110` (PC ancestry, faction & reputation alliance)
 *   - `0x4AE3A0` (protection categories: self, leader, party/faction, guard origin socialClass=5)
 *   - `0x4AF260` / `0x4AF470` (sight & hearing perception)
 * - Evaluates whether an NPC attacks on sight based on:
 *   1. KillOnSight flag / server hostile state / innate predator or monster prototype
 *   2. Direct provocation (player attacked the NPC)
 *   3. Town guard (`socialClass === '5'`) or same-faction witness response to assault/crime
 *   4. Dynamic NPC Attitude / Reaction dropping into `Hate` (`< 20`) from Beauty, Formal Attire,
 *      Race, Good/Evil Alignment clash, and Reputation deltas
 */
import { computeOracleNpcReaction } from './oracle-social-economy'

export type HostilityReason =
  | 'none'
  | 'server-hostile'
  | 'kill-on-sight'
  | 'provoked'
  | 'guard-witness'
  | 'innate-monster'
  | 'hate-reaction'

export interface NpcHostilityInput {
  readonly name: string
  readonly serverHostile?: boolean
  readonly isFollower?: boolean
  readonly isCharmed?: boolean
  readonly killOnSight?: boolean
  readonly kosOverride?: boolean
  readonly provoked?: boolean
  readonly reactionBase?: number
  readonly npcAlignment?: number
  readonly npcRace?: string
  readonly npcFaction?: string | number
  readonly npcOrigin?: string | number
  readonly npcSocialClass?: string | number
  readonly alertedOrigins?: ReadonlySet<string>
  readonly alertedFactions?: ReadonlySet<string>
  readonly pcBeauty?: number
  readonly pcWearingFormalAttire?: boolean
  readonly pcAlignment?: number
  readonly pcRace?: string
  readonly pcReputationDelta?: number
  readonly pcWantedCrimePenalty?: number
}

export interface NpcHostilityResult {
  readonly hostile: boolean
  readonly reason: HostilityReason
  readonly effectiveReaction: number
}

const PEACEFUL_ANIMAL_RE = /\b(sheep|cow|pig|chicken|worthless mutt|dog|horse|donkey|cat)\b/i
const INNATE_HOSTILE_RE =
  /\b(wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|warven|beast|demon|elemental|bandit|thief|ogre guard|orc bandit|lich|golem|aegis|kraka|hellhound|wyvern|seething|blight|plague)\b/i

export function evaluateOracleNpcHostility(input: NpcHostilityInput): NpcHostilityResult {
  if (input.isFollower || input.isCharmed || input.kosOverride) {
    return { hostile: false, reason: 'none', effectiveReaction: 75 }
  }

  const baseReaction = typeof input.reactionBase === 'number' && Number.isFinite(input.reactionBase) ? input.reactionBase : 50
  const socialClassStr = input.npcSocialClass !== undefined && input.npcSocialClass !== null ? String(input.npcSocialClass).trim() : ''
  const isGuard = socialClassStr === '5' || /\bguard\b/i.test(input.name)
  const crimePenalty = isGuard && (input.pcWantedCrimePenalty ?? 0) > 0 ? -(input.pcWantedCrimePenalty ?? 0) : 0

  const reactionEval = computeOracleNpcReaction({
    baseReaction,
    beauty: input.pcBeauty ?? 8,
    wearingFormalAttire: input.pcWearingFormalAttire ?? false,
    pcAlignment: input.pcAlignment ?? 0,
    npcAlignment: input.npcAlignment ?? 0,
    pcRace: input.pcRace,
    npcRace: input.npcRace,
    reputationDelta: (input.pcReputationDelta ?? 0) + crimePenalty,
  })

  if (input.serverHostile) {
    return { hostile: true, reason: 'server-hostile', effectiveReaction: Math.min(10, reactionEval.reaction) }
  }
  if (input.provoked) {
    return { hostile: true, reason: 'provoked', effectiveReaction: 1 }
  }
  if (input.killOnSight) {
    return { hostile: true, reason: 'kill-on-sight', effectiveReaction: Math.min(10, reactionEval.reaction) }
  }

  const origin = input.npcOrigin !== undefined && input.npcOrigin !== null ? String(input.npcOrigin).trim() : ''
  const faction = input.npcFaction !== undefined && input.npcFaction !== null ? String(input.npcFaction).trim() : ''
  if (
    (isGuard && origin && origin !== '0' && input.alertedOrigins?.has(origin)) ||
    (faction && faction !== '0' && input.alertedFactions?.has(faction))
  ) {
    return { hostile: true, reason: 'guard-witness', effectiveReaction: 5 }
  }

  const isPeacefulAnimal = PEACEFUL_ANIMAL_RE.test(input.name)
  if (!isPeacefulAnimal && (baseReaction <= 0 || INNATE_HOSTILE_RE.test(input.name))) {
    return { hostile: true, reason: 'innate-monster', effectiveReaction: Math.min(10, reactionEval.reaction) }
  }

  // Original Arcanum 1.0.7.4 rule: NPC whose effective Reaction drops into Hate (< 20)
  // turns hostile and attacks on sight.
  if (!isPeacefulAnimal && reactionEval.reaction < 20) {
    return { hostile: true, reason: 'hate-reaction', effectiveReaction: reactionEval.reaction }
  }

  return { hostile: false, reason: 'none', effectiveReaction: reactionEval.reaction }
}

/**
 * Computes the next tile step for a hostile NPC pursuing a target smoothly across isometric tiles.
 */
export function computePursuitStepTile(
  fromTile: readonly [number, number],
  targetTile: readonly [number, number],
  stepTiles = 1,
): readonly [number, number] {
  const dx = targetTile[0] - fromTile[0]
  const dy = targetTile[1] - fromTile[1]
  const dist = Math.hypot(dx, dy)
  if (dist <= 1.2) return fromTile
  const move = Math.min(stepTiles, Math.max(1, Math.floor(dist - 1)))
  const nx = Math.round(fromTile[0] + (dx / dist) * move)
  const ny = Math.round(fromTile[1] + (dy / dist) * move)
  return [nx, ny]
}
